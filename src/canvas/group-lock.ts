import { CanvasBounds, CanvasNodeLike, isGroupNode } from '../types';

/** 持久化在分组节点 unknownData（即 .canvas 节点顶层）里的锁定信息。 */
export const GROUP_LOCK_KEY = 'enhancerGroupLock';

export interface GroupLockData {
  version: 1;
  /** 锁定时属于该分组的节点 id；分组的组合关系不再随几何重叠情况变化。 */
  members: string[];
  /**
   * 锁定时分组边框相对成员包围盒的留白。锁定分组的边框会持续贴合成员，
   * 并始终保持这份留白；旧版锁记录没有此字段，由管理器从当时几何推导一次。
   */
  padding?: number;
}

export interface CanvasRectLike {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** 读取分组的锁定成员；未锁定或数据无效时返回 null。 */
export function readGroupLock(group: CanvasNodeLike): GroupLockData | null {
  if (!group || !isGroupNode(group)) return null;
  const raw = group.unknownData?.[GROUP_LOCK_KEY];
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const members = (raw as { members?: unknown }).members;
  if (!Array.isArray(members)) return null;
  const ids = Array.from(
    new Set(members.filter((id): id is string => typeof id === 'string' && id !== group.id)),
  );
  const rawPadding = (raw as { padding?: unknown }).padding;
  const padding =
    typeof rawPadding === 'number' && Number.isFinite(rawPadding) && rawPadding >= 0
      ? rawPadding
      : undefined;
  return padding === undefined
    ? { version: 1, members: ids }
    : { version: 1, members: ids, padding };
}

/** 写入或清除分组锁；memberIds 为 null 表示解锁并彻底移除持久化字段。 */
export function writeGroupLock(
  group: CanvasNodeLike,
  memberIds: string[] | null,
  padding?: number,
): void {
  if (!group || !isGroupNode(group)) return;
  if (memberIds === null) {
    delete group.unknownData[GROUP_LOCK_KEY];
    return;
  }
  const members = Array.from(
    new Set(memberIds.filter((id) => typeof id === 'string' && id !== group.id)),
  ).sort();
  const data: GroupLockData = { version: 1, members };
  if (typeof padding === 'number' && Number.isFinite(padding) && padding >= 0) {
    data.padding = Math.round(padding * 1000) / 1000;
  }
  group.unknownData[GROUP_LOCK_KEY] = data;
}

export interface GroupLockBatchState {
  /** lock：至少一个分组未锁，只锁定未锁的；unlock：全部已锁，全部解锁。 */
  mode: 'lock' | 'unlock';
  targets: CanvasNodeLike[];
  locked: CanvasNodeLike[];
  unlocked: CanvasNodeLike[];
}

/**
 * 计算一次批量锁定按钮动作。所有选中的分组都参与，不因嵌套或重叠排除任何分组：
 * - 只要还有未锁分组：执行锁定，只处理未锁分组，已锁分组保持原样（混合状态不降级为解锁）；
 * - 全部目标都已锁：执行解锁，一次解锁全部目标。
 */
export function resolveGroupLockBatchState(
  groups: readonly CanvasNodeLike[],
): GroupLockBatchState | null {
  const targets = Array.from(new Set(groups.filter((group) => isGroupNode(group))));
  if (targets.length === 0) return null;
  const locked: CanvasNodeLike[] = [];
  const unlocked: CanvasNodeLike[] = [];
  for (const group of targets) {
    if (readGroupLock(group)) locked.push(group);
    else unlocked.push(group);
  }
  return {
    mode: unlocked.length > 0 ? 'lock' : 'unlock',
    targets,
    locked,
    unlocked,
  };
}

function finiteRect(node: CanvasNodeLike): CanvasBounds | null {
  const { x, y, width, height } = node;
  if (![x, y, width, height].every((value) => typeof value === 'number' && Number.isFinite(value))) {
    return null;
  }
  return { minX: x, minY: y, maxX: x + width, maxY: y + height };
}

/** 这些节点当前实际占用的整体包围盒；没有任何有效节点时返回 null。 */
export function memberHullBounds(members: readonly CanvasNodeLike[]): CanvasBounds | null {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let count = 0;
  for (const node of members) {
    const box = finiteRect(node);
    if (!box) continue;
    minX = Math.min(minX, box.minX);
    minY = Math.min(minY, box.minY);
    maxX = Math.max(maxX, box.maxX);
    maxY = Math.max(maxY, box.maxY);
    count++;
  }
  return count > 0 ? { minX, minY, maxX, maxY } : null;
}

/**
 * 从锁定前的分组几何提取边框留白：
 * - 所有成员都在组内时，取四边留白的最小值，保持紧凑且对称的跟随边距；
 * - 旧记录中的成员已经在组外（升级前遗留）或没有成员时，使用调用方提供的默认留白。
 */
export function deriveGroupLockPadding(
  group: Pick<CanvasNodeLike, 'x' | 'y' | 'width' | 'height'>,
  members: readonly CanvasNodeLike[],
  fallback: number,
): number {
  const safeFallback =
    typeof fallback === 'number' && Number.isFinite(fallback) ? Math.max(0, fallback) : 0;
  const hull = memberHullBounds(members);
  if (!hull) return safeFallback;
  const gaps = [
    hull.minX - group.x,
    hull.minY - group.y,
    group.x + group.width - hull.maxX,
    group.y + group.height - hull.maxY,
  ];
  if (!gaps.every((gap) => Number.isFinite(gap))) return safeFallback;
  const tightest = Math.min(...gaps);
  if (tightest < -0.001) return safeFallback;
  return Math.round(Math.max(0, tightest) * 1000) / 1000;
}

/**
 * 锁定分组跟随成员时的目标矩形：始终是全部现存成员的并集包围盒，四边加上锁定时保存的留白。
 * 成员向外移动时扩大，向内移动时同步收紧；成员全部不存在时返回 null（保持分组原样）。
 */
export function lockedGroupBoundsForMembers(
  members: readonly CanvasNodeLike[],
  padding: number,
): CanvasRectLike | null {
  const hull = memberHullBounds(members);
  if (!hull) return null;
  const gap =
    typeof padding === 'number' && Number.isFinite(padding) ? Math.max(0, padding) : 0;
  const left = Math.floor(hull.minX - gap);
  const top = Math.floor(hull.minY - gap);
  const right = Math.ceil(hull.maxX + gap);
  const bottom = Math.ceil(hull.maxY + gap);
  return {
    x: left,
    y: top,
    width: Math.max(1, right - left),
    height: Math.max(1, bottom - top),
  };
}

/** 所有已锁定分组自身及其成员 id，这些节点不会被其他（未锁定）分组顺带拖走。 */
export function collectProtectedNodeIds(
  locks: ReadonlyMap<string, ReadonlySet<string>>,
): Set<string> {
  const protectedIds = new Set<string>();
  for (const [groupId, memberIds] of locks) {
    protectedIds.add(groupId);
    for (const id of memberIds) protectedIds.add(id);
  }
  return protectedIds;
}

/**
 * 计算拖动某个分组时原生应一并移动的节点集合。
 * - 已锁定的分组：只包含它自己与锁定时记录的成员（无论成员当前在何处，也不拉入新混入的节点）。
 * - 未锁定的分组：沿用原生几何包含结果，但排除其他锁定分组及其受保护成员。
 * 未启用锁或没有任何锁时，调用方应直接返回原生结果；此函数也可安全处理空锁表。
 */
export function resolveGroupDragMembers(
  group: CanvasNodeLike,
  nativeContained: CanvasNodeLike[],
  locks: ReadonlyMap<string, ReadonlySet<string>>,
  allNodes: ReadonlyMap<string, CanvasNodeLike>,
): CanvasNodeLike[] {
  const ownMembers = locks.get(group.id);
  if (ownMembers) {
    const result: CanvasNodeLike[] = [group];
    const seen = new Set<string>([group.id]);
    for (const id of ownMembers) {
      const node = allNodes.get(id);
      if (node && !seen.has(id)) {
        result.push(node);
        seen.add(id);
      }
    }
    return result;
  }
  if (!locks.size) return nativeContained;
  const protectedIds = collectProtectedNodeIds(locks);
  return nativeContained.filter((node) => !protectedIds.has(node.id));
}
