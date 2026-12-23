import type { ToolbarActionId } from './types';

/** 插件追加按钮的默认从左到右顺序。原生按钮始终位于插件按钮组之前，不在此列表中。 */
export const DEFAULT_TOOLBAR_ORDER: readonly ToolbarActionId[] = [
  'groupLock',
  'nodeStyles',
  'edgeFlip',
  'splitNode',
  'mergeNode',
  'exportPng',
];

function isToolbarActionId(value: unknown): value is ToolbarActionId {
  return typeof value === 'string' && (DEFAULT_TOOLBAR_ORDER as readonly string[]).includes(value);
}

/**
 * 清理持久化顺序：去重、忽略未知项，并把未来版本新增的按钮按默认顺序补在末尾。
 * 返回新数组，绝不修改传入值或默认常量。
 */
export function normalizeToolbarOrder(value: unknown): ToolbarActionId[] {
  const result: ToolbarActionId[] = [];
  const seen = new Set<ToolbarActionId>();
  if (Array.isArray(value)) {
    for (const item of value) {
      if (!isToolbarActionId(item) || seen.has(item)) continue;
      seen.add(item);
      result.push(item);
    }
  }
  for (const id of DEFAULT_TOOLBAR_ORDER) {
    if (seen.has(id)) continue;
    seen.add(id);
    result.push(id);
  }
  return result;
}

/** 把 actionId 移动到规定的最终下标（越界会夹紧到有效范围）。 */
export function moveToolbarAction(
  order: readonly ToolbarActionId[],
  actionId: ToolbarActionId,
  targetIndex: number,
): ToolbarActionId[] {
  const result = normalizeToolbarOrder(order);
  const from = result.indexOf(actionId);
  if (from < 0 || !Number.isFinite(targetIndex)) return result;
  const to = Math.max(0, Math.min(result.length - 1, Math.trunc(targetIndex)));
  if (from === to) return result;
  const [moved] = result.splice(from, 1);
  result.splice(to, 0, moved);
  return result;
}
