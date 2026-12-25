/**
 * 超清导出的纯计算部分：不接触 DOM / Electron，便于单独测试。
 *
 * 两条路线：
 * 1. 单张 PNG：在安全画布预算内尽量提高倍率（最高 400%）。
 * 2. 超清分幅：选区大到单张放不下时，按内容聚成多个自适应画面，每幅都保留
 *    100% 以上的原生细节；另生成一张完整全景用于导航。范围不再有上限。
 */

export type HdExportQuality = 'auto' | '1' | '1.25' | '1.5' | '1.75' | '2' | '3' | '4';

export const HD_EXPORT_QUALITY_VALUES: readonly HdExportQuality[] = [
  'auto',
  '1',
  '1.25',
  '1.5',
  '1.75',
  '2',
  '3',
  '4',
];

export const DEFAULT_HD_EXPORT_QUALITY: HdExportQuality = 'auto';

/** 单张 PNG 的画布预算。实测 Chromium 可稳定创建并编码该尺寸的 2D 画布。 */
export const HD_EXPORT_MAX_SIDE = 16384;
export const HD_EXPORT_MAX_PIXELS = 16384 * 8192;
/** 小选区最高按 400% 渲染。 */
export const HD_EXPORT_MAX_UPSCALE = 4;
/** 每张导出画面的安全预算；与单张 PNG 共用。 */
export const HD_EXPORT_PANEL_LIMITS: HighResLimits = {
  maxSide: HD_EXPORT_MAX_SIDE,
  maxPixels: HD_EXPORT_MAX_PIXELS,
};
/** 每个节点外侧预留的世界坐标边距，容下连线弯折、箭头与描边。 */
export const HD_EXPORT_PADDING = 200;

/**
 * 自动分幅时尝试的细节倍率（从高到低）。只有预计总像素与张数都在舒适区内
 * 才采用较高倍率；无论预算如何，最后都会以原生 100% 分幅，不会因范围大而失败。
 */
export const HD_EXPORT_AUTO_TILE_SCALES = [2, 1.75, 1.5, 1.25, 1] as const;
export const HD_EXPORT_AUTO_TILE_PIXEL_BUDGET = 2_100_000_000;
export const HD_EXPORT_AUTO_TILE_PANEL_BUDGET = 160;

export interface HighResRegion {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface HighResNodeRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface HighResLimits {
  maxSide: number;
  maxPixels: number;
}

export interface HighResExportPlan {
  region: HighResRegion;
  /** 输出 CSS 像素 / 世界像素（相对当前窗口缩放归一化）。 */
  scale: number;
  /** 当前屏幕的物理像素系数，沿用 Obsidian 原生导出的换算。 */
  pixelRatio: number;
  width: number;
  height: number;
  cols: number;
  rows: number;
  tiles: number;
}

export interface HdExportSelection {
  mode: 'single' | 'tiled';
  region: HighResRegion;
  pixelRatio: number;
  /** 单张时的倍率；分幅时是细节图的倍率。 */
  scale: number;
  single: HighResExportPlan | null;
  overview: HighResExportPlan | null;
  panels: HighResExportPlan[];
  totalPanelPixels: number;
}

export function normalizeHdExportQuality(value: unknown): HdExportQuality {
  const raw = typeof value === 'string' || typeof value === 'number' ? String(value).trim().toLowerCase() : '';
  return (HD_EXPORT_QUALITY_VALUES as readonly string[]).includes(raw)
    ? (raw as HdExportQuality)
    : DEFAULT_HD_EXPORT_QUALITY;
}

function normalizeRatio(value: number): number {
  return Number.isFinite(value) && value > 0 ? value : 1;
}

function dimensionsFor(
  region: HighResRegion,
  scale: number,
  ratio: number,
): { width: number; height: number } {
  return {
    width: Math.max(1, Math.ceil(region.width * scale * ratio - 1e-9)),
    height: Math.max(1, Math.ceil(region.height * scale * ratio - 1e-9)),
  };
}

function withinLimits(width: number, height: number, limits: HighResLimits): boolean {
  return (
    width > 0 &&
    height > 0 &&
    width <= limits.maxSide &&
    height <= limits.maxSide &&
    width * height <= limits.maxPixels
  );
}

function makePlan(
  region: HighResRegion,
  scale: number,
  ratio: number,
  limits: HighResLimits,
  tileWidth: number,
  tileHeight: number,
): HighResExportPlan | null {
  if (!(scale > 0) || !Number.isFinite(scale)) return null;
  const { width, height } = dimensionsFor(region, scale, ratio);
  if (!withinLimits(width, height, limits)) return null;
  const cols = Math.max(1, Math.ceil((region.width * scale) / Math.max(1, tileWidth) - 1e-9));
  const rows = Math.max(1, Math.ceil((region.height * scale) / Math.max(1, tileHeight) - 1e-9));
  return { region, scale, pixelRatio: ratio, width, height, cols, rows, tiles: cols * rows };
}

/** 在给定预算内单张能采用的最高倍率（不设 1× 下限）。 */
export function maximumSingleScale(
  region: HighResRegion,
  ratio = 1,
  limits: HighResLimits = HD_EXPORT_PANEL_LIMITS,
  maxScale = HD_EXPORT_MAX_UPSCALE,
): number {
  const r = normalizeRatio(ratio);
  const width = Math.max(1e-9, region.width);
  const height = Math.max(1e-9, region.height);
  const sideLimit = limits.maxSide / (Math.max(width, height) * r);
  const areaLimit = Math.sqrt(limits.maxPixels / (width * height * r * r));
  return Math.max(0, Math.min(maxScale, sideLimit, areaLimit));
}

function stableScale(ideal: number): number {
  if (!(ideal > 0) || !Number.isFinite(ideal)) return 0;
  const factor = ideal >= 1 ? 100 : ideal >= 0.01 ? 1000 : ideal >= 0.0001 ? 1e6 : 1e9;
  return Math.floor(ideal * factor + 1e-9) / factor;
}

/**
 * 自动单张方案：取预算内最高的舒适倍率，向下取到 0.01。
 * 只有至少达到原生 100% 才返回单张方案；更小的倍率只用于全景导航图。
 */
export function chooseAutoSinglePlan(
  region: HighResRegion,
  ratio = 1,
  limits: HighResLimits = HD_EXPORT_PANEL_LIMITS,
  tileWidth = 1600,
  tileHeight = 900,
): HighResExportPlan | null {
  const r = normalizeRatio(ratio);
  const ideal = maximumSingleScale(region, r, limits, HD_EXPORT_MAX_UPSCALE);
  let scale = stableScale(ideal);
  if (scale < 1) return null;
  let plan = makePlan(region, scale, r, limits, tileWidth, tileHeight);
  // 浮点边界保护：若取整后的宽高仍超出，极小幅回退后重试。
  for (let i = 0; !plan && i < 20; i++) {
    scale = Math.max(1, Math.round((scale - 0.01) * 100) / 100);
    plan = makePlan(region, scale, r, limits, tileWidth, tileHeight);
  }
  return plan;
}

/**
 * 固定倍率时的单张方案；装不下返回 null，由调用者改用超清分幅。
 * quality='auto' 时等同于 chooseAutoSinglePlan。
 */
export function chooseRequestedSinglePlan(
  region: HighResRegion,
  quality: HdExportQuality,
  ratio = 1,
  limits: HighResLimits = HD_EXPORT_PANEL_LIMITS,
  tileWidth = 1600,
  tileHeight = 900,
): HighResExportPlan | null {
  if (quality === 'auto') {
    return chooseAutoSinglePlan(region, ratio, limits, tileWidth, tileHeight);
  }
  return makePlan(region, Number(quality), normalizeRatio(ratio), limits, tileWidth, tileHeight);
}

/**
 * 完整全景：不设 1× 下限，自动取预算内最高倍率，只用于超大选区的导航。
 * 极端大的选区仍可得到一张小而完整的预览。
 */
export function chooseOverviewPlan(
  region: HighResRegion,
  ratio = 1,
  limits: HighResLimits = HD_EXPORT_PANEL_LIMITS,
  tileWidth = 1600,
  tileHeight = 900,
): HighResExportPlan | null {
  const r = normalizeRatio(ratio);
  const ideal = maximumSingleScale(region, r, limits, HD_EXPORT_MAX_UPSCALE);
  let scale = stableScale(ideal);
  if (!(scale > 0)) return null;
  let plan = makePlan(region, scale, r, limits, tileWidth, tileHeight);
  for (let i = 0; !plan && i < 20; i++) {
    scale = stableScale(scale * 0.95);
    plan = makePlan(region, scale, r, limits, tileWidth, tileHeight);
  }
  return plan;
}

function validRect(rect: HighResNodeRect): boolean {
  return (
    Number.isFinite(rect.x) &&
    Number.isFinite(rect.y) &&
    Number.isFinite(rect.width) &&
    Number.isFinite(rect.height) &&
    rect.width > 0 &&
    rect.height > 0
  );
}

function regionOfRects(rects: HighResNodeRect[]): HighResRegion {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const rect of rects) {
    minX = Math.min(minX, rect.x);
    minY = Math.min(minY, rect.y);
    maxX = Math.max(maxX, rect.x + rect.width);
    maxY = Math.max(maxY, rect.y + rect.height);
  }
  return {
    x: Math.floor(minX - HD_EXPORT_PADDING),
    y: Math.floor(minY - HD_EXPORT_PADDING),
    width: Math.ceil(maxX - minX + HD_EXPORT_PADDING * 2),
    height: Math.ceil(maxY - minY + HD_EXPORT_PADDING * 2),
  };
}

function fitsRegion(
  region: HighResRegion,
  scale: number,
  ratio: number,
  limits: HighResLimits,
): boolean {
  const { width, height } = dimensionsFor(region, scale, ratio);
  return withinLimits(width, height, limits);
}

function byStart(a: HighResNodeRect, b: HighResNodeRect, axis: 'x' | 'y'): number {
  return axis === 'x' ? a.x - b.x || a.y - b.y : a.y - b.y || a.x - b.x;
}

/** 找到按某轴排序后最宽的空白间隙；没有正间隙时 gap ≤ 0。 */
function widestGap(
  rects: HighResNodeRect[],
  axis: 'x' | 'y',
): { sorted: HighResNodeRect[]; gap: number; splitAfter: number } {
  const sorted = [...rects].sort((a, b) => byStart(a, b, axis));
  let reached = -Infinity;
  let bestGap = -Infinity;
  let splitAfter = -1;
  for (let i = 0; i < sorted.length - 1; i++) {
    const current = sorted[i];
    reached = Math.max(reached, axis === 'x' ? current.x + current.width : current.y + current.height);
    const next = sorted[i + 1];
    const nextStart = axis === 'x' ? next.x : next.y;
    const gap = nextStart - reached;
    if (gap > bestGap) {
      bestGap = gap;
      splitAfter = i;
    }
  }
  return { sorted, gap: bestGap, splitAfter };
}

/**
 * 单个节点本身就超出预算（例如被拉得极大的图片）时，按世界坐标递归对半切成
 * 能放下的连续片段；所有片段拼起来仍完整覆盖该节点，不留空白。
 */
function sliceOversizedRegion(
  region: HighResRegion,
  scale: number,
  ratio: number,
  limits: HighResLimits,
): HighResRegion[] {
  if (fitsRegion(region, scale, ratio, limits)) return [region];
  if (region.width >= region.height && region.width > 1) {
    const left = Math.floor(region.width / 2);
    return [
      ...sliceOversizedRegion({ ...region, width: left }, scale, ratio, limits),
      ...sliceOversizedRegion(
        { ...region, x: region.x + left, width: region.width - left },
        scale,
        ratio,
        limits,
      ),
    ];
  }
  if (region.height > 1) {
    const top = Math.floor(region.height / 2);
    return [
      ...sliceOversizedRegion({ ...region, height: top }, scale, ratio, limits),
      ...sliceOversizedRegion(
        { ...region, y: region.y + top, height: region.height - top },
        scale,
        ratio,
        limits,
      ),
    ];
  }
  return [region];
}

interface NodeGroup {
  rects: HighResNodeRect[];
  region: HighResRegion;
}

/**
 * 按内容把选区拆成若干可读的细节幅面。
 *
 * 与把整个包围盒切成等大网格不同：先优先沿节点之间最宽的空白处分开，每一组
 * 只包围自己的内容（外加 200px 边距），因此稀疏的长白板不会为大片空白生成
 * 几十亿个无用像素，也不会把卡片从中间切断。每个幅面都在单张安全预算内。
 */
export function buildAdaptivePanels(
  nodes: HighResNodeRect[],
  scale: number,
  ratio = 1,
  limits: HighResLimits = HD_EXPORT_PANEL_LIMITS,
  tileWidth = 1600,
  tileHeight = 900,
): HighResExportPlan[] {
  const r = normalizeRatio(ratio);
  const rects = nodes.filter(validRect);
  if (!rects.length || !(scale > 0)) return [];
  const root: NodeGroup = { rects, region: regionOfRects(rects) };
  const stack: NodeGroup[] = [root];
  const regions: HighResRegion[] = [];

  while (stack.length) {
    const group = stack.pop() as NodeGroup;
    if (fitsRegion(group.region, scale, r, limits)) {
      regions.push(group.region);
      continue;
    }
    if (group.rects.length === 1) {
      regions.push(...sliceOversizedRegion(group.region, scale, r, limits));
      continue;
    }
    const gapX = widestGap(group.rects, 'x');
    const gapY = widestGap(group.rects, 'y');
    let axis: 'x' | 'y';
    if (gapX.gap <= 0 && gapY.gap <= 0) {
      axis = group.region.width >= group.region.height ? 'x' : 'y';
    } else {
      axis = gapX.gap >= gapY.gap ? 'x' : 'y';
    }
    const chosen = axis === 'x' ? gapX : gapY;
    let left: HighResNodeRect[];
    let right: HighResNodeRect[];
    if (chosen.gap > 0 && chosen.splitAfter >= 0) {
      left = chosen.sorted.slice(0, chosen.splitAfter + 1);
      right = chosen.sorted.slice(chosen.splitAfter + 1);
    } else {
      const half = Math.floor(chosen.sorted.length / 2);
      left = chosen.sorted.slice(0, half);
      right = chosen.sorted.slice(half);
    }
    if (!left.length || !right.length) {
      regions.push(...sliceOversizedRegion(group.region, scale, r, limits));
      continue;
    }
    // 先压右半再压左半，使弹出顺序为从上到下、从左到右。
    stack.push({ rects: right, region: regionOfRects(right) });
    stack.push({ rects: left, region: regionOfRects(left) });
  }

  const plans = regions
    .map((region) => makePlan(region, scale, r, limits, tileWidth, tileHeight))
    .filter((plan): plan is HighResExportPlan => !!plan);
  // 按阅读顺序排序：先上后下，同一水平带内从左到右。
  plans.sort(
    (a, b) =>
      a.region.y - b.region.y ||
      a.region.x - b.region.x ||
      a.region.height - b.region.height,
  );
  return plans;
}

function totalPixels(plans: HighResExportPlan[]): number {
  return plans.reduce((sum, plan) => sum + plan.width * plan.height, 0);
}

/**
 * 为超大选区选择分幅细节倍率。
 * - 固定倍率：严格按用户选择，不再降级。
 * - auto：从高到低尝试 200% → 100%，在预计张数与总像素都舒适的前提下取最高。
 *   最差也返回 100% 分幅；此处永不返回 null（除非选区本身无效）。
 */
export function chooseDetailPlans(
  nodes: HighResNodeRect[],
  quality: HdExportQuality,
  ratio = 1,
  limits: HighResLimits = HD_EXPORT_PANEL_LIMITS,
  tileWidth = 1600,
  tileHeight = 900,
): { scale: number; panels: HighResExportPlan[]; totalPanelPixels: number } | null {
  const r = normalizeRatio(ratio);
  if (quality !== 'auto') {
    const scale = Number(quality);
    const panels = buildAdaptivePanels(nodes, scale, r, limits, tileWidth, tileHeight);
    return panels.length ? { scale, panels, totalPanelPixels: totalPixels(panels) } : null;
  }
  let fallback: ReturnType<typeof chooseDetailPlans> = null;
  for (const scale of HD_EXPORT_AUTO_TILE_SCALES) {
    const panels = buildAdaptivePanels(nodes, scale, r, limits, tileWidth, tileHeight);
    if (!panels.length) continue;
    const pixels = totalPixels(panels);
    const choice = { scale, panels, totalPanelPixels: pixels };
    if (scale === 1) fallback = choice;
    if (
      pixels <= HD_EXPORT_AUTO_TILE_PIXEL_BUDGET &&
      panels.length <= HD_EXPORT_AUTO_TILE_PANEL_BUDGET
    ) {
      return choice;
    }
  }
  return fallback;
}

/** 一次算出完整导出方案。region 为带外边距的选区包围盒。 */
export function planHdExport(
  region: HighResRegion,
  nodes: HighResNodeRect[],
  quality: HdExportQuality,
  ratio = 1,
): HdExportSelection | null {
  const r = normalizeRatio(ratio);
  if (!(region.width > 0) || !(region.height > 0)) return null;
  const single = chooseRequestedSinglePlan(region, quality, r);
  if (single) {
    return {
      mode: 'single',
      region,
      pixelRatio: r,
      scale: single.scale,
      single,
      overview: null,
      panels: [],
      totalPanelPixels: single.width * single.height,
    };
  }
  const details = chooseDetailPlans(nodes, quality, r);
  if (!details || !details.panels.length) return null;
  const overview = chooseOverviewPlan(region, r);
  return {
    mode: 'tiled',
    region,
    pixelRatio: r,
    scale: details.scale,
    single: null,
    overview,
    panels: details.panels,
    totalPanelPixels: details.totalPanelPixels,
  };
}

/** 兼容旧调用：返回当前预算下自动选择的最高单张方案。 */
export function chooseHighResExportPlan(
  region: HighResRegion,
  ratio = 1,
  tileWidth = 1600,
  tileHeight = 900,
): HighResExportPlan | null {
  return chooseAutoSinglePlan(region, ratio, HD_EXPORT_PANEL_LIMITS, tileWidth, tileHeight);
}
