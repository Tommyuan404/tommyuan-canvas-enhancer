/** 白板统一字体的 CSS font-family 最长保留长度，避免设置里写入异常巨大的值。 */
export const MAX_CANVAS_FONT_FAMILY_LENGTH = 512;

/**
 * 规范化白板自定义字体的 CSS font-family 值。
 * 空白表示保留 Obsidian 的原生字体；保留字体名内部的空格、引号、逗号与 Unicode 字符，
 * 只去掉首尾空白，并把换行、制表符等控制字符转为普通空格。
 */
export function normalizeCanvasFontFamily(value: unknown): string {
  if (typeof value !== 'string') return '';
  let withoutControls = '';
  for (const ch of value) {
    const code = ch.charCodeAt(0);
    withoutControls += code <= 0x1f || code === 0x7f ? ' ' : ch;
  }
  const cleaned = withoutControls.trim();
  if (cleaned.length <= MAX_CANVAS_FONT_FAMILY_LENGTH) return cleaned;
  return cleaned.slice(0, MAX_CANVAS_FONT_FAMILY_LENGTH).trim();
}
