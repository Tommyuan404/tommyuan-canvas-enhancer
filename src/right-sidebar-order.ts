import type { RightSidebarControlId } from './types';

/**
 * 右侧控制栏默认顺序：前七项是默认可见的白板设定、添加卡片、添加笔记、添加媒体文件、撤销、重做、
 * 在面板中搜索；后五项默认隐藏，仍保留在列表中，可随时用眼睛按钮重新显示或调整位置。
 */
export const DEFAULT_RIGHT_SIDEBAR_ORDER: readonly RightSidebarControlId[] = [
  'canvasSettings',
  'addCard',
  'addNote',
  'addMedia',
  'undo',
  'redo',
  'search',
  'zoomIn',
  'zoomReset',
  'zoomToFit',
  'zoomOut',
  'help',
];

export const RIGHT_SIDEBAR_CONTROL_IDS: readonly RightSidebarControlId[] = [
  ...DEFAULT_RIGHT_SIDEBAR_ORDER,
];

/** 默认只保留上述七个按钮，原生放大/缩放组与帮助默认隐藏。 */
export const DEFAULT_RIGHT_SIDEBAR_HIDDEN: readonly RightSidebarControlId[] = [
  'zoomIn',
  'zoomReset',
  'zoomToFit',
  'zoomOut',
  'help',
];

function isRightSidebarControlId(value: unknown): value is RightSidebarControlId {
  return (
    typeof value === 'string' &&
    (RIGHT_SIDEBAR_CONTROL_IDS as readonly string[]).includes(value)
  );
}

/** 去重并忽略未知项，把缺失的控件按默认顺序补在末尾；不修改传入值。 */
export function normalizeRightSidebarOrder(value: unknown): RightSidebarControlId[] {
  const result: RightSidebarControlId[] = [];
  const seen = new Set<RightSidebarControlId>();
  if (Array.isArray(value)) {
    for (const item of value) {
      if (!isRightSidebarControlId(item) || seen.has(item)) continue;
      seen.add(item);
      result.push(item);
    }
  }
  for (const id of DEFAULT_RIGHT_SIDEBAR_ORDER) {
    if (seen.has(id)) continue;
    seen.add(id);
    result.push(id);
  }
  return result;
}

/** 隐藏集合只接受已知控件；缺失或格式错误时回到默认隐藏集合，空数组表示全部显示。 */
export function normalizeRightSidebarHidden(value: unknown): RightSidebarControlId[] {
  if (!Array.isArray(value)) return [...DEFAULT_RIGHT_SIDEBAR_HIDDEN];
  const seen = new Set<RightSidebarControlId>();
  for (const item of value) {
    if (isRightSidebarControlId(item)) seen.add(item);
  }
  return RIGHT_SIDEBAR_CONTROL_IDS.filter((id) => seen.has(id));
}

/** 把控件移动到目标下标；越界会夹紧到有效范围。隐藏项也参与排序。 */
export function moveRightSidebarControl(
  order: readonly RightSidebarControlId[],
  controlId: RightSidebarControlId,
  targetIndex: number,
): RightSidebarControlId[] {
  const result = normalizeRightSidebarOrder(order);
  const from = result.indexOf(controlId);
  if (from < 0 || !Number.isFinite(targetIndex)) return result;
  const to = Math.max(0, Math.min(result.length - 1, Math.trunc(targetIndex)));
  if (from === to) return result;
  const [moved] = result.splice(from, 1);
  result.splice(to, 0, moved);
  return result;
}

/** 在顺序列表中切换某个控件的隐藏状态；返回规范化后的隐藏集合。 */
export function toggleRightSidebarHidden(
  hidden: readonly RightSidebarControlId[],
  controlId: RightSidebarControlId,
): RightSidebarControlId[] {
  const next = new Set(normalizeRightSidebarHidden(hidden));
  if (next.has(controlId)) next.delete(controlId);
  else next.add(controlId);
  return RIGHT_SIDEBAR_CONTROL_IDS.filter((id) => next.has(id));
}

/** 当前顺序与隐藏集合是否都等于出厂默认。 */
export function isDefaultRightSidebarLayout(
  order: readonly RightSidebarControlId[],
  hidden: readonly RightSidebarControlId[],
): boolean {
  const normalizedOrder = normalizeRightSidebarOrder(order);
  const normalizedHidden = normalizeRightSidebarHidden(hidden);
  return (
    normalizedOrder.length === DEFAULT_RIGHT_SIDEBAR_ORDER.length &&
    normalizedOrder.every((id, index) => id === DEFAULT_RIGHT_SIDEBAR_ORDER[index]) &&
    normalizedHidden.length === DEFAULT_RIGHT_SIDEBAR_HIDDEN.length &&
    DEFAULT_RIGHT_SIDEBAR_HIDDEN.every((id) => normalizedHidden.includes(id))
  );
}
