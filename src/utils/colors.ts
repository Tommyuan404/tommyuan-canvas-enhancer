/** 默认追加到画布颜色面板中的扩展颜色（Material / Open Color 风格） */
export const DEFAULT_CUSTOM_COLORS: string[] = [
  '#ff6b6b',
  '#ff922b',
  '#fcc419',
  '#94d82d',
  '#20c997',
  '#22b8cf',
  '#4dabf7',
  '#5c7cfa',
  '#845ef7',
  '#e64980',
  '#f783ac',
  '#868e96',
];

/**
 * 解析颜色列表：支持数组或字符串（每行 / 逗号 / 分号 / 空格分隔），
 * 接受 #RGB 与 #RRGGBB，统一转为小写 6 位十六进制并去重。
 */
export function parseColorList(input: string | string[] | null | undefined): string[] {
  const tokens = Array.isArray(input)
    ? input
    : String(input ?? '').split(/[\s,;，；]+/);
  const result: string[] = [];
  const seen = new Set<string>();
  for (const raw of tokens) {
    let hex = String(raw).trim();
    if (!hex) continue;
    if (hex.startsWith('#')) hex = hex.slice(1);
    if (!/^(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(hex)) continue;
    if (hex.length === 3) {
      hex = hex
        .split('')
        .map((c) => c + c)
        .join('');
    }
    const normalized = '#' + hex.toLowerCase();
    if (seen.has(normalized)) continue;
    seen.add(normalized);
    result.push(normalized);
  }
  return result;
}
