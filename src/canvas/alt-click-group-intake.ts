import type { GroupLockData } from './group-lock';

export interface AltClickIntakePoint {
  x: number;
  y: number;
}

export interface AltClickIntakeTarget {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  lock: GroupLockData;
  /**
   * 现存成员是否都还在自己的边框内。复制粘贴留下的旧锁可能仍引用远处的原节点，
   * 这种失效组不参与并入，避免把新内容拖进一个已经错位的边框。
   */
  eligible?: boolean;
}

export interface AltClickIntakePlan {
  targetId: string;
  /** 并入后的完整成员 id（旧成员保留，新成员去重）。 */
  memberIds: string[];
  /** 本次真正新增的成员 id。 */
  addedIds: string[];
}

export interface AltClickDetachPlan {
  targetId: string;
  /** 移出后仍留在目标分组中的成员 id；为空表示最后一个成员也已移出。 */
  memberIds: string[];
  /** 本次从目标锁记录中移除的成员 id。 */
  removedIds: string[];
}

function validRect(target: AltClickIntakeTarget): boolean {
  return (
    [target.x, target.y, target.width, target.height].every(
      (value) => typeof value === 'number' && Number.isFinite(value),
    ) &&
    target.width > 0 &&
    target.height > 0
  );
}

/**
 * 规划一次 Alt+点击移动结束后，要把哪些移动内容并入哪些已锁定分组。
 *
 * - 只处理落点在锁定边框内的现存锁定分组，边缘算在内；
 * - 本次一起移动的分组自身不能成为接收目标；其他同时被移动的分组即使原先在落点处，
 *   也不再作为静止的容器；
 * - 移动的选择整体并入：普通节点、被移动的分组本身以及随它一起移动的成员都保留；
 * - 已属于目标的成员不重复添加；仅移动内部既有成员时不改写锁记录；
 * - 可以同时并入多个相交的锁定分组，不删除移动内容在其他分组中的既有成员身份。
 *
 * 函数只计算成员关系；边框、留白、持久化以及撤销由管理器按现有锁定规则处理。
 */
export function planAltClickLockedGroupIntake(
  targets: readonly AltClickIntakeTarget[],
  destination: AltClickIntakePoint,
  movedIds: readonly string[],
): AltClickIntakePlan[] {
  if (
    !destination ||
    !Number.isFinite(destination.x) ||
    !Number.isFinite(destination.y)
  ) {
    return [];
  }
  const movingIds: string[] = [];
  const movingSet = new Set<string>();
  for (const id of movedIds) {
    if (typeof id !== 'string' || !id || movingSet.has(id)) continue;
    movingSet.add(id);
    movingIds.push(id);
  }
  if (movingIds.length === 0) return [];

  const plans: AltClickIntakePlan[] = [];
  for (const target of targets) {
    if (!target || typeof target.id !== 'string' || !target.id) continue;
    if (!target.lock || movingSet.has(target.id) || target.eligible === false) continue;
    if (!validRect(target)) continue;
    const inside =
      destination.x >= target.x &&
      destination.x <= target.x + target.width &&
      destination.y >= target.y &&
      destination.y <= target.y + target.height;
    if (!inside) continue;

    const memberIds: string[] = [];
    const seen = new Set<string>();
    for (const id of target.lock.members) {
      if (typeof id !== 'string' || !id || id === target.id || seen.has(id)) continue;
      seen.add(id);
      memberIds.push(id);
    }
    const addedIds: string[] = [];
    for (const id of movingIds) {
      if (id === target.id || seen.has(id)) continue;
      seen.add(id);
      memberIds.push(id);
      addedIds.push(id);
    }
    if (addedIds.length === 0) continue;
    plans.push({ targetId: target.id, memberIds, addedIds });
  }
  return plans;
}

/**
 * 规划一次 Alt+点击移动结束后，要把哪些移动内容从哪些已锁定分组中拉出。
 *
 * - 只处理移动前有效、且自身没有随本次操作一起被移动的锁定分组；
 * - 落点仍在该分组移动前的边框内：不算拉出，保持原成员关系（即使点击只挪了一点）；
 * - 落点已在边框外：把本次一起移动的内容从成员名单中移除。选中的已锁定分组自身
 *   被整体移动时，不会把自己的内部成员从自己的锁里移除；但若它同时是更外层锁定
 *   分组的成员，则可以从外层拉出；
 * - 一个普通成员若同时属于多个重叠的锁，只从落点不在其范围内的那些锁中移除；
 *   落在另一个锁定分组内时，由并入规划把它加入新分组，实现直接转移；
 * - 全部成员都被拉出时返回空 memberIds，由管理器解除这个空分组的锁。
 *
 * 调用方需传入移动开始前的锁快照，否则成员移动时原分组边框已同步扩展，无法判断落点
 * 是在原边框之外。
 */
export function planAltClickLockedGroupDetach(
  targets: readonly AltClickIntakeTarget[],
  destination: AltClickIntakePoint,
  movedIds: readonly string[],
): AltClickDetachPlan[] {
  if (
    !destination ||
    !Number.isFinite(destination.x) ||
    !Number.isFinite(destination.y)
  ) {
    return [];
  }
  const movingSet = new Set<string>();
  for (const id of movedIds) {
    if (typeof id === 'string' && id) movingSet.add(id);
  }
  if (movingSet.size === 0) return [];

  const plans: AltClickDetachPlan[] = [];
  for (const target of targets) {
    if (!target || typeof target.id !== 'string' || !target.id) continue;
    if (!target.lock || movingSet.has(target.id) || target.eligible === false) continue;
    if (!validRect(target)) continue;
    const inside =
      destination.x >= target.x &&
      destination.x <= target.x + target.width &&
      destination.y >= target.y &&
      destination.y <= target.y + target.height;
    if (inside) continue;

    const memberIds: string[] = [];
    const removedIds: string[] = [];
    const removedSet = new Set<string>();
    for (const id of target.lock.members) {
      if (typeof id !== 'string' || !id || id === target.id) continue;
      if (movingSet.has(id)) {
        if (!removedSet.has(id)) {
          removedSet.add(id);
          removedIds.push(id);
        }
        continue;
      }
      if (!memberIds.includes(id)) memberIds.push(id);
    }
    if (removedIds.length === 0) continue;
    plans.push({ targetId: target.id, memberIds, removedIds });
  }
  return plans;
}
