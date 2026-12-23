import {
  AlignActionId,
  CanvasLike,
  CanvasNodeLike,
  isGroupNode,
  isNode,
} from '../types';

export interface AlignActionInfo {
  id: AlignActionId;
  label: string;
}

export const ALIGN_ACTIONS: AlignActionInfo[] = [
  { id: 'left', label: '左对齐' },
  { id: 'right', label: '右对齐' },
  { id: 'top', label: '顶端对齐' },
  { id: 'bottom', label: '底端对齐' },
  // 居中方向以界面上看到的排列方向为准：
  // 水平居中 = 各节点中心落在同一条水平线上（对齐中心 Y）；垂直居中同理（对齐中心 X）。
  { id: 'horizontalCenter', label: '水平居中' },
  { id: 'verticalCenter', label: '垂直居中' },
  { id: 'distributeHorizontal', label: '横向分布' },
  { id: 'distributeVertical', label: '纵向分布' },
  { id: 'arrangeHorizontal', label: '按行排列' },
  { id: 'arrangeVertical', label: '按列排列' },
  { id: 'arrangeGrid', label: '按网格排列' },
  { id: 'justifyHorizontal', label: '水平拉伸对齐' },
  { id: 'justifyVertical', label: '纵向拉伸对齐' },
];

/** 规范化快捷键序列：移除空白并转小写（例如 "4 4" → "44"，"Q" → "q"） */
export function normalizeShortcutSequence(value: string | null | undefined): string {
  return String(value ?? '').replace(/\s+/g, '').toLowerCase();
}

/**
 * v0.4.0 及以前沿用了原生术语，设置文件里的 center / middle 分别对应当前界面上的
 * 水平居中 / 垂直居中。升级时按键序列跟着界面标签迁移，用户无需重新填写。
 */
const LEGACY_ALIGN_SHORTCUT_IDS: Record<string, AlignActionId> = {
  center: 'horizontalCenter',
  middle: 'verticalCenter',
};

export function migrateLegacyAlignShortcuts(raw: Record<string, unknown>): {
  shortcuts: Record<string, unknown>;
  changed: boolean;
} {
  const shortcuts = { ...raw };
  let changed = false;
  for (const [legacyId, actionId] of Object.entries(LEGACY_ALIGN_SHORTCUT_IDS)) {
    if (!Object.prototype.hasOwnProperty.call(shortcuts, legacyId)) continue;
    if (!Object.prototype.hasOwnProperty.call(shortcuts, actionId)) {
      shortcuts[actionId] = shortcuts[legacyId];
    }
    delete shortcuts[legacyId];
    changed = true;
  }
  return { shortcuts, changed };
}

interface BBox {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export interface AlignResult {
  ok: boolean;
  reason?: string;
}

function bboxOfNodes(nodes: CanvasNodeLike[]): BBox {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const node of nodes) {
    minX = Math.min(minX, node.x);
    minY = Math.min(minY, node.y);
    maxX = Math.max(maxX, node.x + node.width);
    maxY = Math.max(maxY, node.y + node.height);
  }
  return { minX, minY, maxX, maxY };
}

interface AlignContext {
  nodes: CanvasNodeLike[];
  bbox: BBox;
}

function getAlignContext(canvas: CanvasLike): AlignContext | null {
  const selected: CanvasNodeLike[] = [];
  for (const el of canvas.selection) {
    if (isNode(el) && canvas.nodes.get(el.id) === el) selected.push(el);
  }
  if (!selected.length) return null;

  // 单独选中一个分组时，对齐分组内部的子节点（与原生行为一致）
  if (selected.length === 1 && isGroupNode(selected[0])) {
    const group = selected[0];
    const gbox = bboxOfNodes([group]);
    let targets: CanvasNodeLike[] = [];
    if (typeof canvas.getContainingNodes === 'function') {
      try {
        targets = canvas
          .getContainingNodes(gbox)
          .filter((n) => n && n !== group && isNode(n) && canvas.nodes.get(n.id) === n);
      } catch {
        targets = [];
      }
    }
    if (targets.length >= 1) {
      return {
        nodes: targets,
        bbox: {
          minX: gbox.minX + 20,
          minY: gbox.minY + 20,
          maxX: gbox.maxX - 20,
          maxY: gbox.maxY - 20,
        },
      };
    }
    return null;
  }

  if (selected.length < 2) return null;
  return { nodes: selected, bbox: bboxOfNodes(selected) };
}

function moveNode(node: CanvasNodeLike, x: number, y: number): boolean {
  const nx = Math.round(x);
  const ny = Math.round(y);
  if (node.x === nx && node.y === ny) return false;
  node.moveTo({ x: nx, y: ny });
  return true;
}

function resizeNode(
  node: CanvasNodeLike,
  x: number,
  y: number,
  width: number,
  height: number,
): boolean {
  const rect = {
    x: Math.round(x),
    y: Math.round(y),
    width: Math.max(1, Math.round(width)),
    height: Math.max(1, Math.round(height)),
  };
  if (
    node.x === rect.x &&
    node.y === rect.y &&
    node.width === rect.width &&
    node.height === rect.height
  ) {
    return false;
  }
  if (typeof node.moveAndResize === 'function') {
    node.moveAndResize(rect);
  } else {
    node.moveTo({ x: rect.x, y: rect.y });
  }
  return true;
}

function groupRows(nodes: CanvasNodeLike[]): CanvasNodeLike[][] {
  const sorted = [...nodes].sort((a, b) => a.y - b.y);
  const rows: CanvasNodeLike[][] = [];
  let lastBottom = -Infinity;
  for (const node of sorted) {
    if (rows.length > 0 && node.y < lastBottom) {
      rows[rows.length - 1].push(node);
      const bottom = node.y + node.height;
      if (bottom < lastBottom) lastBottom = bottom;
    } else {
      rows.push([node]);
      lastBottom = node.y + node.height;
    }
  }
  for (const row of rows) row.sort((a, b) => a.x - b.x);
  return rows;
}

export function executeAlignAction(canvas: CanvasLike, action: AlignActionId): AlignResult {
  if (canvas.readonly) return { ok: false, reason: '白板处于只读模式，无法对齐节点' };
  const context = getAlignContext(canvas);
  if (!context) return { ok: false, reason: '请先选择至少两个节点' };
  const { nodes, bbox } = context;
  if (nodes.length < 1) return { ok: false, reason: '请先选择至少两个节点' };

  let changed = false;

  switch (action) {
    case 'left':
      for (const n of nodes) changed = moveNode(n, bbox.minX, n.y) || changed;
      break;
    case 'right':
      for (const n of nodes) changed = moveNode(n, bbox.maxX - n.width, n.y) || changed;
      break;
    case 'verticalCenter':
      // 垂直居中：各节点的水平中心落在同一条垂直线上，只移动 X。
      for (const n of nodes) {
        changed = moveNode(n, (bbox.minX + bbox.maxX - n.width) / 2, n.y) || changed;
      }
      break;
    case 'top':
      for (const n of nodes) changed = moveNode(n, n.x, bbox.minY) || changed;
      break;
    case 'bottom':
      for (const n of nodes) changed = moveNode(n, n.x, bbox.maxY - n.height) || changed;
      break;
    case 'horizontalCenter':
      // 水平居中：各节点的垂直中心落在同一条水平线上，只移动 Y。
      for (const n of nodes) {
        changed = moveNode(n, n.x, (bbox.minY + bbox.maxY - n.height) / 2) || changed;
      }
      break;
    case 'distributeHorizontal': {
      if (nodes.length <= 1) break;
      const list = [...nodes].sort((a, b) => (a.x !== b.x ? a.x - b.x : a.y - b.y));
      const totalWidth = list.reduce((sum, n) => sum + n.width, 0);
      const gap = (bbox.maxX - bbox.minX - totalWidth) / (list.length - 1);
      for (let i = 1; i < list.length - 1; i++) {
        const prev = list[i - 1];
        const cur = list[i];
        changed = moveNode(cur, prev.x + prev.width + gap, cur.y) || changed;
      }
      break;
    }
    case 'distributeVertical': {
      if (nodes.length <= 1) break;
      const list = [...nodes].sort((a, b) => (a.y !== b.y ? a.y - b.y : a.x - b.x));
      const totalHeight = list.reduce((sum, n) => sum + n.height, 0);
      const gap = (bbox.maxY - bbox.minY - totalHeight) / (list.length - 1);
      for (let i = 1; i < list.length - 1; i++) {
        const prev = list[i - 1];
        const cur = list[i];
        changed = moveNode(cur, cur.x, prev.y + prev.height + gap) || changed;
      }
      break;
    }
    case 'justifyHorizontal': {
      const width = bbox.maxX - bbox.minX;
      for (const n of nodes) {
        changed = resizeNode(n, bbox.minX, n.y, width, n.height) || changed;
      }
      break;
    }
    case 'justifyVertical': {
      const height = bbox.maxY - bbox.minY;
      for (const n of nodes) {
        changed = resizeNode(n, n.x, bbox.minY, n.width, height) || changed;
      }
      break;
    }
    case 'arrangeHorizontal':
    case 'arrangeVertical':
    case 'arrangeGrid': {
      if (nodes.length <= 1) break;
      const rows = groupRows(nodes);
      const flat = rows.flat();
      const spacingRaw = (canvas as any).gridSpacing;
      const spacing =
        typeof spacingRaw === 'number' && spacingRaw > 0 ? spacingRaw : 20;
      if (action === 'arrangeHorizontal') {
        let prev = flat[0];
        for (let i = 1; i < flat.length; i++) {
          const cur = flat[i];
          changed = moveNode(cur, prev.x + prev.width + spacing, prev.y) || changed;
          prev = cur;
        }
      } else if (action === 'arrangeVertical') {
        let prev = flat[0];
        for (let i = 1; i < flat.length; i++) {
          const cur = flat[i];
          changed = moveNode(cur, prev.x, prev.y + prev.height + spacing) || changed;
          prev = cur;
        }
      } else {
        let y = bbox.minY;
        for (const row of rows) {
          changed = moveNode(row[0], bbox.minX, y) || changed;
          let rowHeight = row[0].height;
          for (let i = 1; i < row.length; i++) {
            const prev = row[i - 1];
            const cur = row[i];
            changed = moveNode(cur, prev.x + prev.width + spacing, y) || changed;
            rowHeight = Math.max(rowHeight, cur.height);
          }
          y += rowHeight + spacing;
        }
      }
      break;
    }
  }

  if (changed) {
    try {
      canvas.requestFrame?.();
    } catch {
      /* ignore */
    }
    canvas.requestSave();
  }
  return { ok: true };
}
