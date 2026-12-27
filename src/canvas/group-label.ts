/**
 * 分组名称规范化：只清理最前与最后的空白，保留名称内部的所有空格、换行和标点。
 *
 * JavaScript 的 trim 同时识别普通半角空格、全角空格 U+3000、不换行空格 U+00A0、
 * 制表符、换行与 BOM 等 Unicode 空白；contenteditable 在行首产生的 NBSP 也能清理。
 */
export function trimGroupLabelWhitespace(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

/** 编辑提交后是否需要把分组名称写回。 */
export function groupLabelNeedsTrimming(value: unknown): boolean {
  return typeof value === 'string' && value !== value.trim();
}
