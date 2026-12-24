/** 新建分组：键盘快速分组与手动「创建分组」共用的留白数值。 */
export const DEFAULT_GROUP_PADDING = 40;
export const MIN_GROUP_PADDING = 0;
export const MAX_GROUP_PADDING = 200;

/** 新建分组边缘留白（px，0–200），归一化为整数。 */
export function normalizeGroupPadding(value: unknown): number {
  if (value === null || value === undefined || value === '' || typeof value === 'boolean') {
    return DEFAULT_GROUP_PADDING;
  }
  const num = Number(value);
  if (!Number.isFinite(num)) return DEFAULT_GROUP_PADDING;
  return Math.min(MAX_GROUP_PADDING, Math.max(MIN_GROUP_PADDING, Math.round(num)));
}
