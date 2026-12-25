/**
 * 导出时的选区展开（纯几何，不依赖 DOM / Obsidian）。
 *
 * Obsidian 用鼠标点选分组时，原生 selection 通常只包含这个分组节点本身。
 * 超清导出若只按 selection 原样保留节点，就会把分组里的卡片当成“未选中”
 * 隐藏掉，结果只剩一个空框。导出分组时应将其几何范围内的全部成员一起带入。
 */

export interface ExportNodeGeometry {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** 与原生包含判断一致的半像素容差，避免浮点边界把刚好贴边的成员排除。 */
export const GROUP_MEMBER_TOLERANCE = 0.5;

function valid(node: ExportNodeGeometry): boolean {
  return [node.x, node.y, node.width, node.height].every(Number.isFinite);
}

/** inner 是否完整位于 outer 内（分组框边界上的成员也算）。 */
export function nodeInsideGroup(
  inner: ExportNodeGeometry,
  outer: ExportNodeGeometry,
  tolerance = GROUP_MEMBER_TOLERANCE,
): boolean {
  if (!valid(inner) || !valid(outer)) return false;
  return (
    inner.x >= outer.x - tolerance &&
    inner.y >= outer.y - tolerance &&
    inner.x + inner.width <= outer.x + outer.width + tolerance &&
    inner.y + inner.height <= outer.y + outer.height + tolerance
  );
}

/**
 * 返回本次导出实际应保留并渲染的节点：
 * - 所有普通选中节点；
 * - 所有选中的分组节点本身；
 * - 位于任一选中分组内的全部节点（嵌套的子分组及其成员也会被几何包含）。
 *
 * 未选中的外层分组不会因选中了里面的某个子节点而被反向带入。
 * 返回的是原节点对象引用；顺序为选中节点在前，其余被带入的成员在后。
 */
export function expandExportSelection<T extends ExportNodeGeometry>(
  allNodes: Iterable<T>,
  selectedNodes: Iterable<T>,
  isGroup: (node: T) => boolean,
  tolerance = GROUP_MEMBER_TOLERANCE,
): T[] {
  const result = new Set<T>();
  const groups: T[] = [];
  for (const node of selectedNodes) {
    if (!valid(node)) continue;
    result.add(node);
    if (isGroup(node)) groups.push(node);
  }
  if (!groups.length) return Array.from(result);
  for (const node of allNodes) {
    if (!valid(node) || result.has(node)) continue;
    if (groups.some((group) => nodeInsideGroup(node, group, tolerance))) result.add(node);
  }
  return Array.from(result);
}
