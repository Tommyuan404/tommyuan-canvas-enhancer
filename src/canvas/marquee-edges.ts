import { CanvasEdgeLike, CanvasLike } from '../types';

/**
 * 框选连线：原生拖框只把矩形交给 nodeIndex，因此只能选中节点。
 * 这里按「实际画出来的线」补上连线碰撞：
 * - 曲线用真正的三次贝塞尔几何判断，不用整条线的外接矩形，避免在弯线外的空白误选；
 * - 波浪等自定义样式直接读取 display path 当前的 d，和屏幕看到的线一致；
 * - 命中范围包含可见描边宽度、两端箭头与连线标签；
 * - 仅扩展原生框选的选择集合，不改动任何节点 / 连线的坐标、颜色或保存数据。
 */

export interface MarqueeRect {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export interface PathPoint {
  x: number;
  y: number;
}

export interface PolylineGeometry {
  subpaths: PathPoint[][];
  bounds: MarqueeRect;
}

interface EdgeGeometryCache {
  d: string;
  geometry: PolylineGeometry | null;
}

/** 贝塞尔自适应离散化允许的最大弦高误差（画布世界坐标）。 */
const CURVE_FLATNESS_TOLERANCE = 0.3;
const CURVE_MAX_SUBDIVISION_DEPTH = 16;
const CURVE_MAX_POINTS = 16_000;
/** display path 无法解析时的 DOM 采样步长（世界坐标）。 */
const DOM_SAMPLE_STEP = 2;
const DOM_SAMPLE_MAX_COUNT = 10_000;
/** 原生箭头从曲线终点再向前伸出约 7，半宽约 6.5；以终点为圆心的小圆完整覆盖它。 */
export const ARROW_HIT_RADIUS = 9;
const MIN_STROKE_HIT_RADIUS = 0.75;
const MAX_STROKE_HIT_RADIUS = 64;
const FALLBACK_STROKE_HIT_RADIUS = 2.6;

const edgeGeometryCache = new WeakMap<object, EdgeGeometryCache>();

function isCommandToken(token: string): boolean {
  return /^[A-Za-z]$/.test(token);
}

function isFlatEnough(p0: PathPoint, p1: PathPoint, p2: PathPoint, p3: PathPoint): boolean {
  const dx = p3.x - p0.x;
  const dy = p3.y - p0.y;
  const length = Math.hypot(dx, dy);
  if (length < 1e-9) {
    return Math.max(Math.hypot(p1.x - p0.x, p1.y - p0.y), Math.hypot(p2.x - p0.x, p2.y - p0.y)) <= CURVE_FLATNESS_TOLERANCE;
  }
  const d1 = Math.abs((p1.x - p0.x) * dy - (p1.y - p0.y) * dx) / length;
  const d2 = Math.abs((p2.x - p0.x) * dy - (p2.y - p0.y) * dx) / length;
  return Math.max(d1, d2) <= CURVE_FLATNESS_TOLERANCE;
}

function midpoint(a: PathPoint, b: PathPoint): PathPoint {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

/** 自适应把三次贝塞尔压成折线：平直段只产生一个点，急弯自动细分。 */
function flattenCubic(
  out: PathPoint[],
  p0: PathPoint,
  p1: PathPoint,
  p2: PathPoint,
  p3: PathPoint,
  depth = 0,
): void {
  if (out.length >= CURVE_MAX_POINTS) return;
  if (depth >= CURVE_MAX_SUBDIVISION_DEPTH || isFlatEnough(p0, p1, p2, p3)) {
    out.push({ x: p3.x, y: p3.y });
    return;
  }
  const p01 = midpoint(p0, p1);
  const p12 = midpoint(p1, p2);
  const p23 = midpoint(p2, p3);
  const p012 = midpoint(p01, p12);
  const p123 = midpoint(p12, p23);
  const mid = midpoint(p012, p123);
  flattenCubic(out, p0, p01, p012, mid, depth + 1);
  flattenCubic(out, mid, p123, p23, p3, depth + 1);
}

function boundsOfPoints(subpaths: PathPoint[][]): MarqueeRect | null {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const subpath of subpaths) {
    for (const point of subpath) {
      minX = Math.min(minX, point.x);
      minY = Math.min(minY, point.y);
      maxX = Math.max(maxX, point.x);
      maxY = Math.max(maxY, point.y);
    }
  }
  if (!Number.isFinite(minX)) return null;
  return { minX, minY, maxX, maxY };
}

/**
 * 把 SVG path 的 d 解析成世界坐标折线。
 * Obsidian 原生显示路径使用 M / L / C（开头会带一小段直线）；
 * 插件的波浪样式输出 M / L。这里同时兼容常见绝对 / 相对命令，
 * 遇到无法识别的命令返回 null，由运行时改用 SVG getPointAtLength 采样。
 */
export function parseSvgPathToPolylines(d: string): PolylineGeometry | null {
  const tokens = String(d || '').match(
    /[A-Za-z]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g,
  );
  if (!tokens || !tokens.length) return null;
  let index = 0;
  let command = '';
  let current: PathPoint = { x: 0, y: 0 };
  let subpathStart: PathPoint = { x: 0, y: 0 };
  let active: PathPoint[] | null = null;
  let previousCommand = '';
  let lastCubicControl: PathPoint | null = null;
  let lastQuadControl: PathPoint | null = null;
  const subpaths: PathPoint[][] = [];

  const hasNumber = (): boolean =>
    index < tokens.length && !isCommandToken(tokens[index]);
  const number = (): number | null => {
    if (!hasNumber()) return null;
    const value = Number(tokens[index++]);
    return Number.isFinite(value) ? value : null;
  };
  const pointFrom = (x: number | null, y: number | null, relative: boolean): PathPoint | null => {
    if (x === null || y === null) return null;
    return relative ? { x: current.x + x, y: current.y + y } : { x, y };
  };
  const activePoints = (): PathPoint[] | null => {
    if (active) return active;
    active = [{ x: current.x, y: current.y }];
    subpaths.push(active);
    return active;
  };

  while (index < tokens.length) {
    if (isCommandToken(tokens[index])) {
      command = tokens[index++];
    } else if (!command) {
      return null;
    }
    const upper = command.toUpperCase();
    const relative = command !== upper;

    if (upper === 'M') {
      const next = pointFrom(number(), number(), relative);
      if (!next) return null;
      current = next;
      subpathStart = next;
      active = [next];
      subpaths.push(active);
      previousCommand = 'M';
      lastCubicControl = null;
      lastQuadControl = null;
      // M 后连续出现的坐标对按 L 处理。
      command = relative ? 'l' : 'L';
      continue;
    }
    if (upper === 'Z') {
      if (!active) return null;
      active.push({ x: subpathStart.x, y: subpathStart.y });
      current = { x: subpathStart.x, y: subpathStart.y };
      active = null;
      previousCommand = 'Z';
      lastCubicControl = null;
      lastQuadControl = null;
      continue;
    }
    if (upper === 'L') {
      const next = pointFrom(number(), number(), relative);
      const points = activePoints();
      if (!next || !points) return null;
      points.push(next);
      current = next;
      previousCommand = 'L';
      lastCubicControl = null;
      lastQuadControl = null;
      continue;
    }
    if (upper === 'H' || upper === 'V') {
      const value = number();
      if (value === null) return null;
      const next =
        upper === 'H'
          ? { x: relative ? current.x + value : value, y: current.y }
          : { x: current.x, y: relative ? current.y + value : value };
      const points = activePoints();
      if (!points) return null;
      points.push(next);
      current = next;
      previousCommand = upper;
      lastCubicControl = null;
      lastQuadControl = null;
      continue;
    }
    if (upper === 'C' || upper === 'S') {
      const points = activePoints();
      if (!points) return null;
      let c1: PathPoint;
      let c2: PathPoint;
      let end: PathPoint;
      if (upper === 'C') {
        const first = pointFrom(number(), number(), relative);
        const second = pointFrom(number(), number(), relative);
        const third = pointFrom(number(), number(), relative);
        if (!first || !second || !third) return null;
        c1 = first;
        c2 = second;
        end = third;
      } else {
        c1 =
          lastCubicControl && (previousCommand === 'C' || previousCommand === 'S')
            ? { x: current.x * 2 - lastCubicControl.x, y: current.y * 2 - lastCubicControl.y }
            : { ...current };
        const second = pointFrom(number(), number(), relative);
        const third = pointFrom(number(), number(), relative);
        if (!second || !third) return null;
        c2 = second;
        end = third;
      }
      flattenCubic(points, { ...current }, c1, c2, end);
      current = end;
      lastCubicControl = c2;
      lastQuadControl = null;
      previousCommand = upper;
      continue;
    }
    if (upper === 'Q' || upper === 'T') {
      const points = activePoints();
      if (!points) return null;
      let control: PathPoint;
      let end: PathPoint;
      if (upper === 'Q') {
        const q = pointFrom(number(), number(), relative);
        const finish = pointFrom(number(), number(), relative);
        if (!q || !finish) return null;
        control = q;
        end = finish;
      } else {
        control =
          lastQuadControl && (previousCommand === 'Q' || previousCommand === 'T')
            ? { x: current.x * 2 - lastQuadControl.x, y: current.y * 2 - lastQuadControl.y }
            : { ...current };
        const finish = pointFrom(number(), number(), relative);
        if (!finish) return null;
        end = finish;
      }
      // 二次贝塞尔升阶为三次，共用自适应细分。
      const c1 = {
        x: current.x + ((control.x - current.x) * 2) / 3,
        y: current.y + ((control.y - current.y) * 2) / 3,
      };
      const c2 = {
        x: end.x + ((control.x - end.x) * 2) / 3,
        y: end.y + ((control.y - end.y) * 2) / 3,
      };
      flattenCubic(points, { ...current }, c1, c2, end);
      current = end;
      lastQuadControl = control;
      lastCubicControl = null;
      previousCommand = upper;
      continue;
    }
    // 圆弧等未用到的命令交给 DOM 采样兜底。
    return null;
  }

  const bounds = boundsOfPoints(subpaths);
  return bounds ? { subpaths, bounds } : null;
}

function expandRect(rect: MarqueeRect, amount: number): MarqueeRect {
  return {
    minX: rect.minX - amount,
    minY: rect.minY - amount,
    maxX: rect.maxX + amount,
    maxY: rect.maxY + amount,
  };
}

function rectsOverlap(a: MarqueeRect, b: MarqueeRect): boolean {
  return a.minX <= b.maxX && a.maxX >= b.minX && a.minY <= b.maxY && a.maxY >= b.minY;
}

function pointInRect(point: PathPoint, rect: MarqueeRect): boolean {
  return (
    point.x >= rect.minX &&
    point.x <= rect.maxX &&
    point.y >= rect.minY &&
    point.y <= rect.maxY
  );
}

/** Liang–Barsky：判断线段与轴对齐矩形是否有任意交点（含边界与零长度线段）。 */
export function segmentIntersectsRect(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  rect: MarqueeRect,
): boolean {
  if (pointInRect({ x: x0, y: y0 }, rect) || pointInRect({ x: x1, y: y1 }, rect)) return true;
  const dx = x1 - x0;
  const dy = y1 - y0;
  let t0 = 0;
  let t1 = 1;
  const clip = (p: number, q: number): boolean => {
    if (Math.abs(p) < 1e-12) return q >= 0;
    const ratio = q / p;
    if (p < 0) {
      if (ratio > t1) return false;
      if (ratio > t0) t0 = ratio;
    } else {
      if (ratio < t0) return false;
      if (ratio < t1) t1 = ratio;
    }
    return true;
  };
  return (
    clip(-dx, x0 - rect.minX) &&
    clip(dx, rect.maxX - x0) &&
    clip(-dy, y0 - rect.minY) &&
    clip(dy, rect.maxY - y0) &&
    t0 <= t1
  );
}

/** 折线几何与矩形是否相交；rect 应已包含描边等命中容差。 */
export function geometryIntersectsRect(
  geometry: PolylineGeometry,
  rect: MarqueeRect,
): boolean {
  if (!rectsOverlap(geometry.bounds, rect)) return false;
  for (const subpath of geometry.subpaths) {
    if (subpath.length === 1) {
      if (pointInRect(subpath[0], rect)) return true;
      continue;
    }
    for (let i = 1; i < subpath.length; i++) {
      const a = subpath[i - 1];
      const b = subpath[i];
      if (segmentIntersectsRect(a.x, a.y, b.x, b.y, rect)) return true;
    }
  }
  return false;
}

/** 圆与矩形是否相交（用于箭头命中）。 */
export function circleIntersectsRect(
  center: PathPoint,
  radius: number,
  rect: MarqueeRect,
): boolean {
  const dx = Math.max(rect.minX - center.x, 0, center.x - rect.maxX);
  const dy = Math.max(rect.minY - center.y, 0, center.y - rect.maxY);
  return dx * dx + dy * dy <= radius * radius;
}

/** 从已渲染的 SVG display path 采样；仅作为解析器遇到未知命令时的兜底。 */
function sampleDisplayPath(display: SVGPathElement): PolylineGeometry | null {
  try {
    if (typeof display.getTotalLength !== 'function' || typeof display.getPointAtLength !== 'function') {
      return null;
    }
    const total = display.getTotalLength();
    if (!Number.isFinite(total) || total < 0) return null;
    const count = Math.max(1, Math.min(DOM_SAMPLE_MAX_COUNT, Math.ceil(total / DOM_SAMPLE_STEP)));
    const points: PathPoint[] = [];
    for (let i = 0; i <= count; i++) {
      const p = display.getPointAtLength(total * (i / count));
      if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) return null;
      points.push({ x: p.x, y: p.y });
    }
    const bounds = boundsOfPoints([points]);
    return bounds ? { subpaths: [points], bounds } : null;
  } catch {
    return null;
  }
}

function edgeGeometry(edge: CanvasEdgeLike): PolylineGeometry | null {
  const display = edge.path?.display ?? null;
  let d = '';
  try {
    d = display?.getAttribute('d') || edge.bezier?.path || '';
  } catch {
    d = edge.bezier?.path || '';
  }
  if (!d) return null;
  const cached = edgeGeometryCache.get(edge);
  if (cached && cached.d === d) return cached.geometry;
  let geometry = parseSvgPathToPolylines(d);
  if (!geometry && display) geometry = sampleDisplayPath(display);
  edgeGeometryCache.set(edge, { d, geometry });
  return geometry;
}

function styleHidesElement(el: Element): boolean {
  try {
    if (typeof getComputedStyle !== 'function') return false;
    const style = getComputedStyle(el);
    return (
      style.display === 'none' ||
      style.visibility === 'hidden' ||
      Number(style.opacity) === 0
    );
  } catch {
    return false;
  }
}

/** 可见的已渲染连线才参与框选；领域模式收起的内部边、隐藏标签都不应被误选。 */
function edgeIsVisible(canvas: CanvasLike, edge: CanvasEdgeLike): boolean {
  const group = edge.lineGroupEl as Element | null | undefined;
  if (!group || !group.isConnected) return false;
  const wrapper = canvas.wrapperEl;
  if (wrapper?.classList.contains('ce-domain-active') && !group.classList.contains('ce-domain-edge-kept')) {
    return false;
  }
  let el: Element | null = group;
  while (el && el !== wrapper) {
    if (styleHidesElement(el)) return false;
    el = el.parentElement;
  }
  return true;
}

function strokeHitRadius(edge: CanvasEdgeLike): number {
  const display = edge.path?.display;
  if (display) {
    try {
      if (typeof getComputedStyle === 'function') {
        const width = Number.parseFloat(getComputedStyle(display).strokeWidth);
        if (Number.isFinite(width) && width > 0) {
          return Math.min(MAX_STROKE_HIT_RADIUS, Math.max(MIN_STROKE_HIT_RADIUS, width / 2));
        }
      }
    } catch {
      /* fall through */
    }
  }
  return FALLBACK_STROKE_HIT_RADIUS;
}

function labelHitRect(canvas: CanvasLike, edge: CanvasEdgeLike): MarqueeRect | null {
  if (!edge.label) return null;
  const wrapper = edge.labelElement?.wrapperEl;
  if (!wrapper || !wrapper.isConnected || styleHidesElement(wrapper)) return null;
  try {
    const box = wrapper.getBoundingClientRect();
    if (!(box.width > 0 && box.height > 0)) return null;
    if (typeof canvas.posFromClient !== 'function') return null;
    const topLeft = canvas.posFromClient({ x: box.left, y: box.top });
    const bottomRight = canvas.posFromClient({ x: box.right, y: box.bottom });
    if (![topLeft.x, topLeft.y, bottomRight.x, bottomRight.y].every(Number.isFinite)) return null;
    return {
      minX: Math.min(topLeft.x, bottomRight.x),
      minY: Math.min(topLeft.y, bottomRight.y),
      maxX: Math.max(topLeft.x, bottomRight.x),
      maxY: Math.max(topLeft.y, bottomRight.y),
    };
  } catch {
    return null;
  }
}

function edgeHasEndpointMarker(edge: CanvasEdgeLike, end: 'from' | 'to'): boolean {
  const marker = end === 'from' ? edge.fromLineEnd : edge.toLineEnd;
  return !!marker || edge[end]?.end === 'arrow';
}

function markerCenter(edge: CanvasEdgeLike, geometry: PolylineGeometry | null, end: 'from' | 'to'): PathPoint | null {
  const fromBezier = end === 'from' ? edge.bezier?.from : edge.bezier?.to;
  if (fromBezier && Number.isFinite(fromBezier.x) && Number.isFinite(fromBezier.y)) {
    return { x: fromBezier.x, y: fromBezier.y };
  }
  if (!geometry) return null;
  for (const subpath of geometry.subpaths) {
    if (!subpath.length) continue;
    return end === 'from' ? subpath[0] : subpath[subpath.length - 1];
  }
  return null;
}

/**
 * 找出与框选矩形相碰、且当前可见的全部连线。
 * rect 为画布世界坐标；返回的 CanvasEdgeLike 可直接加入 canvas.selection。
 */
export function collectMarqueeEdges(canvas: CanvasLike, rect: MarqueeRect): CanvasEdgeLike[] {
  const hits: CanvasEdgeLike[] = [];
  if (![rect.minX, rect.minY, rect.maxX, rect.maxY].every(Number.isFinite)) return hits;
  for (const edge of canvas.edges.values()) {
    try {
      if (!edgeIsVisible(canvas, edge)) continue;
      let hit = false;
      let geometry: PolylineGeometry | null = null;
      if (edge.path?.display || (edge as { bezier?: CanvasEdgeLike['bezier'] }).bezier?.path) {
        geometry = edgeGeometry(edge);
      }
      if (geometry) {
        const radius = strokeHitRadius(edge);
        if (geometryIntersectsRect(geometry, expandRect(rect, radius))) hit = true;
      }
      if (!hit && edgeHasEndpointMarker(edge, 'from')) {
        const center = markerCenter(edge, geometry, 'from');
        if (center && circleIntersectsRect(center, ARROW_HIT_RADIUS, rect)) hit = true;
      }
      if (!hit && edgeHasEndpointMarker(edge, 'to')) {
        const center = markerCenter(edge, geometry, 'to');
        if (center && circleIntersectsRect(center, ARROW_HIT_RADIUS, rect)) hit = true;
      }
      if (!hit) {
        const label = labelHitRect(canvas, edge);
        if (label && rectsOverlap(label, rect)) hit = true;
      }
      if (hit) hits.push(edge);
    } catch {
      /* 单条连线的瞬时几何异常不影响其余连线与原生节点框选 */
    }
  }
  return hits;
}
