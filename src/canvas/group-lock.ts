import { CanvasNodeLike, isGroupNode } from '../types';

/** 持久化在分组节点 unknownData（即 .canvas 节点顶层）里的锁定信息。 */
export const GROUP_LOCK_KEY = 'enhancerGroupLock';

export interface GroupLockData {
  version: 1;
  /** 锁定时属于该分组的节点 id；分组的组合关系不再随几何重叠情况变化。 */
  members: string[];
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
  return { version: 1, members: ids };
}

/** 写入或清除分组锁；memberIds 为 null 表示解锁并彻底移除持久化字段。 */
export function writeGroupLock(group: CanvasNodeLike, memberIds: string[] | null): void {
  if (!group || !isGroupNode(group)) return;
  if (memberIds === null) {
    delete group.unknownData[GROUP_LOCK_KEY];
    return;
  }
  const members = Array.from(
    new Set(memberIds.filter((id) => typeof id === 'string' && id !== group.id)),
  ).sort();
  const data: GroupLockData = { version: 1, members };
  group.unknownData[GROUP_LOCK_KEY] = data;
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
