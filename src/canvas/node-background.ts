/**
 * 节点底色加深：用户强度 0–100。
 * 彩色节点映射到最高 40% 的节点色混合比例；暗色主题的未设色节点直接按强度向纯黑混合。
 */
export const NODE_BACKGROUND_DEFAULT_STRENGTH = 70;
export const NODE_BACKGROUND_MIN_STRENGTH = 0;
export const NODE_BACKGROUND_MAX_STRENGTH = 100;
/**
 * 强度 100 时，把节点色与主题背景按 40% : 60% 混合成不透明底色。
 * 不直接使用 100% 原始高亮色，是为了在加深底色的同时保留可读的文字对比度。
 */
export const NODE_BACKGROUND_MAX_TINT_PERCENT = 40;

/** 归一化节点底色强度：支持数字或可转数字的字符串，取整并限制在 0–100。 */
export function normalizeNodeBackgroundStrength(value: unknown): number {
  if (typeof value !== 'number' && typeof value !== 'string') {
    return NODE_BACKGROUND_DEFAULT_STRENGTH;
  }
  if (typeof value === 'string' && value.trim() === '') {
    return NODE_BACKGROUND_DEFAULT_STRENGTH;
  }
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return NODE_BACKGROUND_DEFAULT_STRENGTH;
  return Math.min(
    NODE_BACKGROUND_MAX_STRENGTH,
    Math.max(NODE_BACKGROUND_MIN_STRENGTH, Math.round(numeric)),
  );
}

/** 当前强度对应的节点色混合百分比；0 表示不增强，100 对应最高 40%。 */
export function nodeBackgroundTintPercent(strength: unknown): number {
  const normalized = normalizeNodeBackgroundStrength(strength);
  return (normalized * NODE_BACKGROUND_MAX_TINT_PERCENT) / NODE_BACKGROUND_MAX_STRENGTH;
}

/**
 * 暗色主题下未设色节点向纯黑 #000000 混合的比例。
 * 与用户强度一一对应：0 保留原生主题底色，70 为 70% 纯黑，100 为 100% 纯黑。
 * 彩色节点不使用此比例，仍采用 nodeBackgroundTintPercent 的彩色增强映射。
 */
export function nodeBackgroundBlackMixPercent(strength: unknown): number {
  return normalizeNodeBackgroundStrength(strength);
}

/** 只有开关开启且强度大于 0 才修改节点背景；其他情况保持原生渲染。 */
export function isNodeBackgroundBoostActive(enabled: unknown, strength: unknown): boolean {
  return enabled !== false && normalizeNodeBackgroundStrength(strength) > 0;
}
