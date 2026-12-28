import type { CanvasEnhancerSettings } from '../types';

export const OUTLINE_THEMES = ['dark', 'light'] as const;
export type OutlineTheme = (typeof OUTLINE_THEMES)[number];

export const OUTLINE_CATEGORIES = ['nodes', 'groups', 'edges'] as const;
export type OutlineCategory = (typeof OUTLINE_CATEGORIES)[number];

export interface OutlineThemeColors {
  active: boolean;
  nodes: string;
  groups: string;
  edges: string;
}

export interface OutlineColorPlan {
  /** 需要挂到白板 wrapper 上的类名。 */
  classes: string[];
  /** 当前生效的 CSS 自定义属性及其规范化后的十六进制颜色。 */
  variables: Record<string, string>;
}

export interface OutlineGroupLabelColors {
  background: string;
  text: string;
}

const OUTLINE_MASTER_CLASS = 'ce-outline-color-custom';
const OUTLINE_THEME_CLASSES: Record<OutlineTheme, string> = {
  dark: 'ce-outline-custom-dark',
  light: 'ce-outline-custom-light',
};
const OUTLINE_CATEGORY_CLASSES: Record<OutlineTheme, Record<OutlineCategory, string>> = {
  dark: {
    nodes: 'ce-outline-custom-dark-nodes',
    groups: 'ce-outline-custom-dark-groups',
    edges: 'ce-outline-custom-dark-edges',
  },
  light: {
    nodes: 'ce-outline-custom-light-nodes',
    groups: 'ce-outline-custom-light-groups',
    edges: 'ce-outline-custom-light-edges',
  },
};
const OUTLINE_THEME_VARIABLES: Record<OutlineTheme, Record<OutlineCategory, string>> = {
  dark: {
    nodes: '--ce-outline-dark-nodes-color',
    groups: '--ce-outline-dark-groups-color',
    edges: '--ce-outline-dark-edges-color',
  },
  light: {
    nodes: '--ce-outline-light-nodes-color',
    groups: '--ce-outline-light-groups-color',
    edges: '--ce-outline-light-edges-color',
  },
};
const OUTLINE_GROUP_LABEL_CLASSES: Record<OutlineTheme, string> = {
  dark: 'ce-outline-custom-dark-group-label',
  light: 'ce-outline-custom-light-group-label',
};
const OUTLINE_GROUP_LABEL_VARIABLES: Record<
  OutlineTheme,
  { background: string; text: string }
> = {
  dark: {
    background: '--ce-outline-dark-group-label-bg',
    text: '--ce-outline-dark-group-label-text',
  },
  light: {
    background: '--ce-outline-light-group-label-bg',
    text: '--ce-outline-light-group-label-text',
  },
};

export const OUTLINE_CLASS_NAMES = [
  OUTLINE_MASTER_CLASS,
  OUTLINE_THEME_CLASSES.dark,
  OUTLINE_CATEGORY_CLASSES.dark.nodes,
  OUTLINE_CATEGORY_CLASSES.dark.groups,
  OUTLINE_CATEGORY_CLASSES.dark.edges,
  OUTLINE_GROUP_LABEL_CLASSES.dark,
  OUTLINE_THEME_CLASSES.light,
  OUTLINE_CATEGORY_CLASSES.light.nodes,
  OUTLINE_CATEGORY_CLASSES.light.groups,
  OUTLINE_CATEGORY_CLASSES.light.edges,
  OUTLINE_GROUP_LABEL_CLASSES.light,
] as const;

export const OUTLINE_VARIABLE_NAMES = [
  OUTLINE_THEME_VARIABLES.dark.nodes,
  OUTLINE_THEME_VARIABLES.dark.groups,
  OUTLINE_THEME_VARIABLES.dark.edges,
  OUTLINE_GROUP_LABEL_VARIABLES.dark.background,
  OUTLINE_GROUP_LABEL_VARIABLES.dark.text,
  OUTLINE_THEME_VARIABLES.light.nodes,
  OUTLINE_THEME_VARIABLES.light.groups,
  OUTLINE_THEME_VARIABLES.light.edges,
  OUTLINE_GROUP_LABEL_VARIABLES.light.background,
  OUTLINE_GROUP_LABEL_VARIABLES.light.text,
] as const;

/**
 * 清理颜色输入中的空白字符但保留字母大小写，供输入框实时回写使用。
 * 例如 "# CD5C5C" → "#CD5C5C"；是否为合法颜色仍由 normalizeHexColor 判断。
 */
export function compactHexColorInput(value: string): string {
  return value.replace(/\s+/g, '');
}

function readHexDigits(value: unknown): string {
  if (typeof value !== 'string') return '';
  let hex = compactHexColorInput(value);
  if (hex.startsWith('#')) hex = hex.slice(1);
  if (/^[0-9a-f]{3}$/i.test(hex)) {
    hex = hex
      .split('')
      .map((ch) => ch + ch)
      .join('');
  }
  return /^[0-9a-f]{6}$/i.test(hex) ? hex : '';
}

/**
 * 判断输入是否仍可能是尚未写完的颜色（可带 #，目前只有 0–5 位十六进制数字）。
 * 用于在正常逐字输入期间不显示错误，等用户写满六位再统一规范化。
 */
export function isIncompleteHexColorInput(value: string): boolean {
  let hex = compactHexColorInput(value);
  if (hex.startsWith('#')) hex = hex.slice(1);
  return /^[0-9a-f]{0,5}$/i.test(hex) && !hex.includes('#');
}

/**
 * 规范化自定义轮廓色：只接受不透明的十六进制颜色（可省略 #，支持 3 位简写）。
 * 输入中的空白字符会被忽略，因此 "# CD5C5C" 与 "#CD5C5C" 等价；结果统一为小写六位。
 * 空值或无效值返回空字符串，表示不覆盖、继续回退到下一级默认色。
 */
export function normalizeHexColor(value: unknown): string {
  const hex = readHexDigits(value);
  return hex ? `#${hex.toLowerCase()}` : '';
}

/**
 * 为自定义标签背景选择对比度更高的文字色：黑或白。
 * 以 WCAG 相对亮度判定：亮度高于约 0.179 时黑字对比度更高，否则白字更高。
 */
export function outlineLabelTextColor(background: unknown): string {
  const hex = normalizeHexColor(background);
  if (!hex) return '';
  const channel = (offset: number): number => {
    const srgb = Number.parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
  };
  const luminance = 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
  return luminance > 0.1791287847 ? '#000000' : '#ffffff';
}

interface OutlineThemeFields {
  enabled: boolean;
  all: string;
  nodes: string;
  groups: string;
  edges: string;
  groupLabelBackground: string;
}

function readThemeFields(
  settings: CanvasEnhancerSettings,
  theme: OutlineTheme,
): OutlineThemeFields {
  if (theme === 'dark') {
    return {
      enabled: settings.enableDarkOutlineColors === true,
      all: settings.darkOutlineColorAll,
      nodes: settings.darkOutlineColorNodes,
      groups: settings.darkOutlineColorGroups,
      edges: settings.darkOutlineColorEdges,
      groupLabelBackground: settings.darkGroupLabelBackground,
    };
  }
  return {
    enabled: settings.enableLightOutlineColors === true,
    all: settings.lightOutlineColorAll,
    nodes: settings.lightOutlineColorNodes,
    groups: settings.lightOutlineColorGroups,
    edges: settings.lightOutlineColorEdges,
    groupLabelBackground: settings.lightGroupLabelBackground,
  };
}

/**
 * 解析某个主题下三类元素最终使用的默认颜色。
 * 优先级固定为：单独颜色 > 统一颜色 > 空字符串（交给原生默认色）。
 */
export function resolveOutlineThemeColors(
  settings: CanvasEnhancerSettings,
  theme: OutlineTheme,
): OutlineThemeColors {
  const fields = readThemeFields(settings, theme);
  if (settings.enableOutlineColorCustomization !== true || !fields.enabled) {
    return { active: false, nodes: '', groups: '', edges: '' };
  }
  const shared = normalizeHexColor(fields.all);
  const pick = (raw: string): string => normalizeHexColor(raw) || shared;
  return {
    active: true,
    nodes: pick(fields.nodes),
    groups: pick(fields.groups),
    edges: pick(fields.edges),
  };
}

/**
 * 解析分组左上角原生小标签的背景色与自动文字色。
 * 独立于统一默认色；只有未设色分组的标签会用到，留空表示继续使用原生样式。
 */
export function resolveOutlineGroupLabelColors(
  settings: CanvasEnhancerSettings,
  theme: OutlineTheme,
): OutlineGroupLabelColors {
  const fields = readThemeFields(settings, theme);
  if (settings.enableOutlineColorCustomization !== true || !fields.enabled) {
    return { background: '', text: '' };
  }
  const background = normalizeHexColor(fields.groupLabelBackground);
  if (!background) return { background: '', text: '' };
  return { background, text: outlineLabelTextColor(background) };
}

/** 把设置解析成白板 wrapper 所需的类名和 CSS 变量；关闭的开关不产生任何输出。 */
export function resolveOutlineColorPlan(settings: CanvasEnhancerSettings): OutlineColorPlan {
  const plan: OutlineColorPlan = { classes: [], variables: {} };
  if (settings.enableOutlineColorCustomization !== true) return plan;

  plan.classes.push(OUTLINE_MASTER_CLASS);
  for (const theme of OUTLINE_THEMES) {
    const colors = resolveOutlineThemeColors(settings, theme);
    if (!colors.active) continue;
    plan.classes.push(OUTLINE_THEME_CLASSES[theme]);
    for (const category of OUTLINE_CATEGORIES) {
      const color = colors[category];
      if (!color) continue;
      plan.classes.push(OUTLINE_CATEGORY_CLASSES[theme][category]);
      plan.variables[OUTLINE_THEME_VARIABLES[theme][category]] = color;
    }
    const groupLabel = resolveOutlineGroupLabelColors(settings, theme);
    if (groupLabel.background) {
      plan.classes.push(OUTLINE_GROUP_LABEL_CLASSES[theme]);
      plan.variables[OUTLINE_GROUP_LABEL_VARIABLES[theme].background] = groupLabel.background;
      plan.variables[OUTLINE_GROUP_LABEL_VARIABLES[theme].text] = groupLabel.text;
    }
  }
  return plan;
}
