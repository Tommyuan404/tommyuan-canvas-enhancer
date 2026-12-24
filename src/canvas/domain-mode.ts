import { CanvasNodeLike, DomainModeDisplay } from '../types';

/** 领域模式：默认值与可调范围。 */
export const DOMAIN_MODE_DEFAULT_THRESHOLD = 50;
export const DOMAIN_MODE_MIN_THRESHOLD = 1;
export const DOMAIN_MODE_MAX_THRESHOLD = 100;
export const DOMAIN_MODE_DEFAULT_MAX_FONT = 32;
export const DOMAIN_MODE_MIN_MAX_FONT = 16;
export const DOMAIN_MODE_MAX_MAX_FONT = 128;
export const DOMAIN_MODE_DEFAULT_COEXIST_OPACITY = 50;
export const DOMAIN_MODE_MIN_COEXIST_OPACITY = 10;
export const DOMAIN_MODE_MAX_COEXIST_OPACITY = 100;

function clampNumber(value: unknown, fallback: number, min: number, max: number): number {
  if (value === null || value === undefined || value === '' || typeof value === 'boolean') {
    return fallback;
  }
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, Math.round(num)));
}

/** 领域模式触发阈值：画布缩放百分比（1–100），归一化为整数。 */
export function normalizeDomainModeThreshold(value: unknown): number {
  return clampNumber(
    value,
    DOMAIN_MODE_DEFAULT_THRESHOLD,
    DOMAIN_MODE_MIN_THRESHOLD,
    DOMAIN_MODE_MAX_THRESHOLD,
  );
}

/** 领域模式显示方式：未知值回退到原有“大标题独显”，保持旧行为不变。 */
export function normalizeDomainModeDisplay(value: unknown): DomainModeDisplay {
  return value === 'coexist' ? 'coexist' : 'original';
}

/** 共存渐显模式下分组内容的起始透明度（百分比，10–100），归一化为整数。 */
export function normalizeDomainModeCoexistOpacity(value: unknown): number {
  return clampNumber(
    value,
    DOMAIN_MODE_DEFAULT_COEXIST_OPACITY,
    DOMAIN_MODE_MIN_COEXIST_OPACITY,
    DOMAIN_MODE_MAX_COEXIST_OPACITY,
  );
}

/** 领域标题的屏幕目标字号上限（px），归一化为整数。 */
export function normalizeDomainModeMaxFont(value: unknown): number {
  return clampNumber(
    value,
    DOMAIN_MODE_DEFAULT_MAX_FONT,
    DOMAIN_MODE_MIN_MAX_FONT,
    DOMAIN_MODE_MAX_MAX_FONT,
  );
}

/** 带标题的原生分组在嵌套树中的一个节点。 */
export interface DomainGroupNode {
  id: string;
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
  area: number;
  /** 原生分组解析后的显示色；null 表示未设色，沿用主题默认文字色。 */
  color: string | null;
  parent: DomainGroupNode | null;
  children: DomainGroupNode[];
  depth: number;
}

/** 读取原生分组的标题文本；未命名或纯空白返回 null。 */
export function readDomainGroupLabel(group: CanvasNodeLike): string | null {
  let raw = '';
  try {
    const data = group.getData();
    if (typeof data.label === 'string') raw = data.label;
  } catch {
    /* ignore */
  }
  if (!raw && typeof group.label === 'string') raw = group.label;
  const label = raw.replace(/\s+/g, ' ').trim();
  return label || null;
}

function containsGroup(parent: DomainGroupNode, child: DomainGroupNode): boolean {
  const tolerance = 0.5;
  if (!(parent.area > child.area + tolerance)) return false;
  return (
    child.x >= parent.x - tolerance &&
    child.y >= parent.y - tolerance &&
    child.x + child.width <= parent.x + parent.width + tolerance &&
    child.y + child.height <= parent.y + parent.height + tolerance
  );
}

/**
 * 按几何包含关系构建“有标题分组”的嵌套树。
 * 只有完全位于另一个带标题分组范围内的分组才是其子级；直接父级取包含它的最小分组。
 * 未命名分组不参与标题层级，因此不会挡住其中带标题的子分组成为最外层。
 */
export function buildDomainGroupTree(groups: DomainGroupNode[]): DomainGroupNode[] {
  const byAreaDescending = (a: DomainGroupNode, b: DomainGroupNode): number =>
    b.area - a.area || a.id.localeCompare(b.id);

  for (const group of groups) {
    group.parent = null;
    group.children = [];
    group.depth = 0;
  }

  for (const child of groups) {
    let parent: DomainGroupNode | null = null;
    for (const candidate of groups) {
      if (candidate === child || !containsGroup(candidate, child)) continue;
      if (!parent || candidate.area < parent.area) parent = candidate;
    }
    if (parent) {
      child.parent = parent;
      parent.children.push(child);
    }
  }

  const roots: DomainGroupNode[] = [];
  const visit = (group: DomainGroupNode, depth: number): void => {
    group.depth = depth;
    group.children.sort(byAreaDescending);
    for (const child of group.children) visit(child, depth + 1);
  };
  for (const group of [...groups].sort(byAreaDescending)) {
    if (!group.parent) {
      roots.push(group);
      visit(group, 0);
    }
  }
  return roots;
}
