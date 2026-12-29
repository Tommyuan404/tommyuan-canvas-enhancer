import {
  AlignActionId,
  CanvasLike,
  CanvasNodeLike,
  isGroupNode,
  isNode,
} from '../types';
import { readGroupLock } from './group-lock';

export interface AlignActionInfo {
  id: AlignActionId;
  label: string;
}

export const ALIGN_ACTIONS: AlignActionInfo[] = [
  { id: 'left', label: '左对齐' },
  { id: 'right', label: '右对齐' },
  { id: 'top', label: '顶端对齐' },
  { id: 'bottom', label: '底端对齐' },
  // 居中方向按对象移动的方向命名：
  // 水平居中 = 左右居中（对齐中心 X）；垂直居中 = 上下居中（对齐中心 Y）。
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
  /** 是否有且仅选中了一个分组；此时 nodes 是待对齐的组内成员，而不是一次多选。 */
  insideSingleGroup?: boolean;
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
        insideSingleGroup: true,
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

interface MoveContext {
  /** 开启分组整体对齐时允许半像素坐标，让奇偶尺寸不同的节点与分组边框也能精确共线。 */
  precise: boolean;
  /** 直接写入非整数坐标后通知管理器（例如让锁定分组重新贴合被单独移动的成员）。 */
  notify?: (node: CanvasNodeLike) => void;
}

function quantizeCoordinate(value: number, precise: boolean): number {
  return precise ? Math.round(value * 2) / 2 : Math.round(value);
}

function moveNode(node: CanvasNodeLike, x: number, y: number, context: MoveContext): boolean {
  const nx = quantizeCoordinate(x, context.precise);
  const ny = quantizeCoordinate(y, context.precise);
  if (node.x === nx && node.y === ny) return false;
  if (Number.isInteger(nx) && Number.isInteger(ny)) {
    node.moveTo({ x: nx, y: ny });
    return true;
  }
  // 原生 moveTo 会把坐标取整；半像素居中必须直接写入坐标并通知画布重绘／保存。
  node.x = nx;
  node.y = ny;
  const canvas = node.canvas;
  try {
    canvas?.markMoved?.(node);
    canvas?.markDirty?.(node);
    canvas?.requestFrame?.();
    context.notify?.(node);
  } catch {
    /* ignore */
  }
  return true;
}

export interface AlignOptions {
  /**
   * 分组整体对齐：多选中包含分组时，把分组与其内部成员当作一个整体平移，
   * 分组的边框位置和尺寸参与对齐计算。关闭时保持原有逐元素行为。
   */
  groupAware?: boolean;
  /**
   * 可选：读取分组的完整内部成员。管理器传入原生几何包含结果，
   * 这样外层的未锁定分组也能带上其中嵌套的锁定分组（及其成员）一起移动。
   */
  resolveGroupMembers?: (group: CanvasNodeLike) => CanvasNodeLike[];
  /** 节点坐标发生半像素变化后的可选通知（用于锁定分组同步贴合）。 */
  onNodeMoved?: (node: CanvasNodeLike) => void;
}

interface AlignUnit {
  node: CanvasNodeLike;
  /** 随该分组一起平移的成员（不含分组自身）；普通节点的成员数组为空。 */
  members: CanvasNodeLike[];
}

function nodeArea(node: CanvasNodeLike): number {
  const width = Number.isFinite(node.width) ? Math.max(0, node.width) : 0;
  const height = Number.isFinite(node.height) ? Math.max(0, node.height) : 0;
  return width * height;
}

function isLockedGroupNode(node: CanvasNodeLike): boolean {
  return isGroupNode(node) && readGroupLock(node) !== null;
}

/** 锁定分组的边框由成员几何推导，只能落在整数坐标；其中心的小数部分由宽高奇偶决定。 */
function lockedCenterParity(node: CanvasNodeLike, axis: 'x' | 'y'): number {
  const size = axis === 'x' ? node.width : node.height;
  return Math.abs(size % 2) > 0.0001 ? 0.5 : 0;
}

/**
 * 精确居中的公共中心线：
 * - 普通节点与未锁定分组可以落在半像素上，取包围盒中心即可；
 * - 若选中了锁定分组，中心线必须符合其边框整数坐标的奇偶格点（整数或半整数）。
 *   只有一个／同奇偶的锁定分组时可以做到所有单元中心完全相等；奇偶冲突时取最近的半像素。
 */
function resolveCenterLine(
  units: AlignUnit[],
  bbox: BBox,
  axis: 'x' | 'y',
  preferredCenter?: number,
): number {
  const min = axis === 'x' ? bbox.minX : bbox.minY;
  const max = axis === 'x' ? bbox.maxX : bbox.maxY;
  const rawCenter =
    typeof preferredCenter === 'number' && Number.isFinite(preferredCenter)
      ? preferredCenter
      : (min + max) / 2;
  const desired = Math.round(rawCenter * 2) / 2;
  const locked = units.filter((unit) => isLockedGroupNode(unit.node));
  if (locked.length === 0) return desired;
  const parity = lockedCenterParity(locked[0].node, axis);
  const compatible = locked.every((unit) => lockedCenterParity(unit.node, axis) === parity);
  if (!compatible) return desired;
  return Math.round(desired - parity) + parity;
}

function rectContainsRect(outer: CanvasNodeLike, inner: CanvasNodeLike): boolean {
  const eps = 0.001;
  return (
    inner.x >= outer.x - eps &&
    inner.y >= outer.y - eps &&
    inner.x + inner.width <= outer.x + outer.width + eps &&
    inner.y + inner.height <= outer.y + outer.height + eps
  );
}

/**
 * 若选中的全部对齐单元都位于同一个未锁定外层分组内（且该外层分组本身未被选中），
 * 返回最内层的这个容器分组。水平／垂直居中会以它的边框中心为基准，
 * 让组内的节点与内层分组一起相对外层分组边框居中，而不是只对齐到彼此的包围盒中点。
 */
function findAlignContainer(canvas: CanvasLike, units: AlignUnit[]): CanvasNodeLike | null {
  if (units.length === 0) return null;
  const involvedIds = new Set<string>();
  for (const unit of units) {
    involvedIds.add(unit.node.id);
    for (const member of unit.members) involvedIds.add(member.id);
  }
  let best: CanvasNodeLike | null = null;
  let bestArea = Infinity;
  for (const node of canvas.nodes.values()) {
    if (!isGroupNode(node) || involvedIds.has(node.id) || isLockedGroupNode(node)) continue;
    if (!units.every((unit) => rectContainsRect(node, unit.node))) continue;
    const area = nodeArea(node);
    if (area < bestArea) {
      best = node;
      bestArea = area;
    }
  }
  return best;
}

/** 读取分组当前包含的全部可移动节点（含嵌套分组及其成员）。 */
function collectGroupMembers(
  canvas: CanvasLike,
  group: CanvasNodeLike,
  resolver?: (group: CanvasNodeLike) => CanvasNodeLike[],
): CanvasNodeLike[] {
  const bbox = group.getBBox?.() ?? {
    minX: group.x,
    minY: group.y,
    maxX: group.x + group.width,
    maxY: group.y + group.height,
  };
  let contained: CanvasNodeLike[] = [];
  try {
    if (resolver) {
      contained = resolver(group) ?? [];
    } else if (typeof canvas.getContainingNodes === 'function') {
      contained = canvas.getContainingNodes(bbox) ?? [];
    }
  } catch {
    return [];
  }
  const seen = new Set<string>([group.id]);
  const members: CanvasNodeLike[] = [];
  for (const node of contained) {
    if (!node || seen.has(node.id)) continue;
    if (canvas.nodes.get(node.id) !== node || !isNode(node)) continue;
    seen.add(node.id);
    members.push(node);
  }
  return members;
}

/**
 * 把选择拆成互相独立的对齐单元。开启分组整体对齐时：
 * - 每个选中的分组是一个整体，包含其当前全部内部成员（锁定分组严格按锁记录）；
 * - 已随外层分组移动的嵌套分组或组内节点不再单独处理，避免同一节点被移动两次。
 */
function buildAlignUnits(
  canvas: CanvasLike,
  selected: CanvasNodeLike[],
  groupAware: boolean,
  resolveGroupMembers?: (group: CanvasNodeLike) => CanvasNodeLike[],
): AlignUnit[] {
  if (!groupAware) return selected.map((node) => ({ node, members: [] }));
  // 面积大的容器先处理：嵌套时外层分组拥有内部成员；同面积保持原选择顺序。
  const ordered = [...selected].sort((a, b) => nodeArea(b) - nodeArea(a));
  const claimed = new Set<string>();
  const units: AlignUnit[] = [];
  for (const node of ordered) {
    if (claimed.has(node.id)) continue;
    const members = isGroupNode(node)
      ? collectGroupMembers(canvas, node, resolveGroupMembers).filter(
          (member) => !claimed.has(member.id),
        )
      : [];
    units.push({ node, members });
    claimed.add(node.id);
    for (const member of members) claimed.add(member.id);
  }
  return units;
}

/** 把一个对齐单元整体平移相同位移，返回是否有任意节点实际移动。 */
function moveUnitBy(
  unit: AlignUnit,
  dx: number,
  dy: number,
  context: MoveContext,
): boolean {
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return false;
  // 锁定分组的边框会被成员几何重新吸附到整数坐标，因此对它只取整数位移；
  // 其余单元在精确模式下可以取半像素，保证奇偶尺寸不同的中心线完全重合。
  const moveX = isLockedGroupNode(unit.node)
    ? Math.round(dx)
    : quantizeCoordinate(dx, context.precise);
  const moveY = isLockedGroupNode(unit.node)
    ? Math.round(dy)
    : quantizeCoordinate(dy, context.precise);
  if (moveX === 0 && moveY === 0) return false;
  let changed = false;
  // 先移动分组边框，再移动成员；锁定分组会随成员移动自动重新贴合，最终保持原有留白。
  if (moveNode(unit.node, unit.node.x + moveX, unit.node.y + moveY, context)) changed = true;
  for (const member of unit.members) {
    if (moveNode(member, member.x + moveX, member.y + moveY, context)) changed = true;
  }
  return changed;
}

/** 将单元锚点（分组为边框，普通节点为自身）移到目标位置，成员按相同位移跟随。 */
function moveUnitTo(
  unit: AlignUnit,
  targetX: number,
  targetY: number,
  context: MoveContext,
): boolean {
  return moveUnitBy(
    unit,
    targetX - unit.node.x,
    targetY - unit.node.y,
    context,
  );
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

export function executeAlignAction(
  canvas: CanvasLike,
  action: AlignActionId,
  options: AlignOptions = {},
): AlignResult {
  if (canvas.readonly) return { ok: false, reason: '白板处于只读模式，无法对齐节点' };
  const context = getAlignContext(canvas);
  if (!context) return { ok: false, reason: '请先选择至少两个节点' };
  const { nodes, bbox } = context;
  if (nodes.length < 1) return { ok: false, reason: '请先选择至少两个节点' };
  const groupAware = options.groupAware === true && context.insideSingleGroup !== true;
  const units = buildAlignUnits(canvas, nodes, groupAware, options.resolveGroupMembers);
  const moveContext: MoveContext = { precise: groupAware, notify: options.onNodeMoved };
  const alignContainer = groupAware ? findAlignContainer(canvas, units) : null;
  const preferredCenterX = alignContainer ? alignContainer.x + alignContainer.width / 2 : undefined;
  const preferredCenterY = alignContainer ? alignContainer.y + alignContainer.height / 2 : undefined;

  let changed = false;

  switch (action) {
    case 'left':
      for (const unit of units) {
        changed = moveUnitTo(unit, bbox.minX, unit.node.y, moveContext) || changed;
      }
      break;
    case 'right':
      for (const unit of units) {
        changed =
          moveUnitTo(unit, bbox.maxX - unit.node.width, unit.node.y, moveContext) || changed;
      }
      break;
    case 'horizontalCenter':
      // 水平居中（左右）：各节点的水平中心落在同一条垂直线上，只移动 X。
      {
        const centerX = resolveCenterLine(units, bbox, 'x', preferredCenterX);
        for (const unit of units) {
          const targetX = centerX - unit.node.width / 2;
          changed = moveUnitTo(unit, targetX, unit.node.y, moveContext) || changed;
        }
      }
      break;
    case 'top':
      for (const unit of units) {
        changed = moveUnitTo(unit, unit.node.x, bbox.minY, moveContext) || changed;
      }
      break;
    case 'bottom':
      for (const unit of units) {
        changed =
          moveUnitTo(unit, unit.node.x, bbox.maxY - unit.node.height, moveContext) || changed;
      }
      break;
    case 'verticalCenter':
      // 垂直居中（上下）：各节点的垂直中心落在同一条水平线上，只移动 Y。
      {
        const centerY = resolveCenterLine(units, bbox, 'y', preferredCenterY);
        for (const unit of units) {
          const targetY = centerY - unit.node.height / 2;
          changed = moveUnitTo(unit, unit.node.x, targetY, moveContext) || changed;
        }
      }
      break;
    case 'distributeHorizontal': {
      if (units.length <= 1) break;
      const list = [...units].sort((a, b) =>
        a.node.x !== b.node.x ? a.node.x - b.node.x : a.node.y - b.node.y,
      );
      const totalWidth = list.reduce((sum, unit) => sum + unit.node.width, 0);
      const gap = (bbox.maxX - bbox.minX - totalWidth) / (list.length - 1);
      for (let i = 1; i < list.length - 1; i++) {
        const prev = list[i - 1];
        const cur = list[i];
        const targetX = prev.node.x + prev.node.width + gap;
        changed = moveUnitTo(cur, targetX, cur.node.y, moveContext) || changed;
      }
      break;
    }
    case 'distributeVertical': {
      if (units.length <= 1) break;
      const list = [...units].sort((a, b) =>
        a.node.y !== b.node.y ? a.node.y - b.node.y : a.node.x - b.node.x,
      );
      const totalHeight = list.reduce((sum, unit) => sum + unit.node.height, 0);
      const gap = (bbox.maxY - bbox.minY - totalHeight) / (list.length - 1);
      for (let i = 1; i < list.length - 1; i++) {
        const prev = list[i - 1];
        const cur = list[i];
        const targetY = prev.node.y + prev.node.height + gap;
        changed = moveUnitTo(cur, cur.node.x, targetY, moveContext) || changed;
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
      if (units.length <= 1) break;
      const unitByNode = new Map(units.map((unit) => [unit.node, unit]));
      const rows = groupRows(units.map((unit) => unit.node)).map((row) =>
        row.map((node) => unitByNode.get(node) as AlignUnit),
      );
      const flat = rows.flat();
      const spacingRaw = canvas.gridSpacing;
      const spacing =
        typeof spacingRaw === 'number' && spacingRaw > 0 ? spacingRaw : 20;
      if (action === 'arrangeHorizontal') {
        let prev = flat[0];
        for (let i = 1; i < flat.length; i++) {
          const cur = flat[i];
          changed =
            moveUnitTo(cur, prev.node.x + prev.node.width + spacing, prev.node.y, moveContext) ||
            changed;
          prev = cur;
        }
      } else if (action === 'arrangeVertical') {
        let prev = flat[0];
        for (let i = 1; i < flat.length; i++) {
          const cur = flat[i];
          changed =
            moveUnitTo(cur, prev.node.x, prev.node.y + prev.node.height + spacing, moveContext) ||
            changed;
          prev = cur;
        }
      } else {
        let y = bbox.minY;
        for (const row of rows) {
          changed = moveUnitTo(row[0], bbox.minX, y, moveContext) || changed;
          let rowHeight = row[0].node.height;
          for (let i = 1; i < row.length; i++) {
            const prev = row[i - 1];
            const cur = row[i];
            changed =
              moveUnitTo(cur, prev.node.x + prev.node.width + spacing, y, moveContext) || changed;
            rowHeight = Math.max(rowHeight, cur.node.height);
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
