import {
  CanvasEdgeLike,
  CanvasNodeLike,
  EdgeLine,
  EdgeLineWidth,
  EnhancerEdgeStyle,
  EnhancerNodeStyle,
  NodeBorder,
  NodeBorderWidth,
  NodeShape,
  STYLE_KEY,
  edgeTargetElements,
  isGroupNode,
} from '../types';

const SUPPORTED_SHAPES = new Set<string>(['circle', 'diamond', 'hexagon']);
const SUPPORTED_EDGE_LINES = new Set<string>(['dashed', 'flow', 'wave']);

interface WaveCacheEntry {
  nativeD: string;
  waveD: string;
}
const edgeWaveCache = new WeakMap<object, WaveCacheEntry>();

const WAVE_AMPLITUDE = 14;
const WAVE_LENGTH = 26;

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function buildWavePath(pathEl: SVGPathElement, totalLength: number): string {
  const cycles = Math.max(1, Math.round(totalLength / WAVE_LENGTH));
  const count = Math.max(12, Math.min(500, Math.ceil(totalLength / 3)));
  const points: Array<[number, number]> = [];
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    const s = totalLength * t;
    const p = pathEl.getPointAtLength(s);
    const eps = Math.min(1, totalLength / 200);
    const a = pathEl.getPointAtLength(Math.max(0, s - eps));
    const b = pathEl.getPointAtLength(Math.min(totalLength, s + eps));
    let tx = b.x - a.x;
    let ty = b.y - a.y;
    const tl = Math.hypot(tx, ty);
    if (tl < 1e-6) {
      tx = 1;
      ty = 0;
    } else {
      tx /= tl;
      ty /= tl;
    }
    const nx = -ty;
    const ny = tx;
    // 两端包络为 0，保证起点/终点和切线方向不变（箭头不受影响）
    const envelope = Math.sin(Math.PI * t);
    const wave = Math.sin(2 * Math.PI * cycles * t);
    const offset = WAVE_AMPLITUDE * envelope * wave;
    points.push([round2(p.x + nx * offset), round2(p.y + ny * offset)]);
  }
  return 'M' + points.map(([x, y]) => `${x},${y}`).join(' L');
}

function updateEdgeWave(edge: CanvasEdgeLike, line: string | undefined): void {
  const display = edge.lineGroupEl?.querySelector(
    ':scope > .canvas-display-path',
  ) as SVGPathElement | null;
  const interaction = edge.lineGroupEl?.querySelector(
    ':scope > .canvas-interaction-path',
  ) as SVGPathElement | null;
  if (!display) return;
  const cache = edgeWaveCache.get(edge);
  if (line !== 'wave') {
    if (cache) {
      if (display.getAttribute('d') === cache.waveD) display.setAttribute('d', cache.nativeD);
      if (interaction && interaction.getAttribute('d') === cache.waveD) {
        interaction.setAttribute('d', cache.nativeD);
      }
      edgeWaveCache.delete(edge);
    }
    return;
  }
  const currentD = display.getAttribute('d') || '';
  if (cache && currentD === cache.waveD) {
    if (interaction && interaction.getAttribute('d') !== cache.waveD) {
      interaction.setAttribute('d', cache.waveD);
    }
    return;
  }
  if (!currentD) return;
  let waveD = '';
  try {
    const len = display.getTotalLength();
    if (len > 1) waveD = buildWavePath(display, len);
  } catch {
    waveD = '';
  }
  if (!waveD) return;
  display.setAttribute('d', waveD);
  if (interaction) interaction.setAttribute('d', waveD);
  edgeWaveCache.set(edge, { nativeD: currentD, waveD });
}

export interface NodeStylePatch {
  shape?: NodeShape | 'default' | null;
  border?: NodeBorder | null;
  width?: NodeBorderWidth | null;
}

export interface EdgeStylePatch {
  line?: EdgeLine | null;
  width?: EdgeLineWidth | null;
}

export function getNodeStyle(node: CanvasNodeLike): EnhancerNodeStyle {
  const raw = node.unknownData?.[STYLE_KEY];
  return raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw) : {};
}

export function getEdgeStyle(edge: CanvasEdgeLike): EnhancerEdgeStyle {
  const raw = edge.unknownData?.[STYLE_KEY];
  return raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw) : {};
}

export function hasStyle(el: { unknownData?: Record<string, unknown> }): boolean {
  const raw = el.unknownData?.[STYLE_KEY];
  return !!raw && typeof raw === 'object' && Object.keys(raw).length > 0;
}

function setAttr(el: Element | null | undefined, name: string, value: string | undefined): void {
  if (!el) return;
  if (value === undefined || value === null || value === '') el.removeAttribute(name);
  else el.setAttribute(name, value);
}

function writeStyle(
  holder: { unknownData?: Record<string, unknown> },
  style: EnhancerNodeStyle | EnhancerEdgeStyle,
): void {
  if (!holder.unknownData) holder.unknownData = {};
  if (Object.keys(style).length === 0) delete holder.unknownData[STYLE_KEY];
  else holder.unknownData[STYLE_KEY] = style;
}

function resolveShape(node: CanvasNodeLike): NodeShape | undefined {
  if (isGroupNode(node)) return undefined;
  const shape = getNodeStyle(node).shape;
  if (!shape || shape === 'default') return undefined;
  // 旧版本保存的已移除形状（round / pill / ellipse / parallelogram）按默认矩形显示
  return SUPPORTED_SHAPES.has(shape) ? (shape) : undefined;
}

function ensureShapeOutline(nodeEl: HTMLElement): SVGSVGElement {
  let svg = nodeEl.querySelector<SVGSVGElement>(':scope > svg.ce-shape-outline');
  if (!svg) {
    svg = createSvg('svg');
    svg.classList.add('ce-shape-outline');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('preserveAspectRatio', 'none');
    const polygon = createSvg('polygon');
    svg.appendChild(polygon);
    nodeEl.appendChild(svg);
  }
  return svg;
}

function ensureShapeFill(nodeEl: HTMLElement): SVGSVGElement {
  let svg = nodeEl.querySelector<SVGSVGElement>(':scope > svg.ce-shape-fill');
  if (!svg) {
    svg = createSvg('svg');
    svg.classList.add('ce-shape-fill');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('preserveAspectRatio', 'none');
    const polygon = createSvg('polygon');
    svg.appendChild(polygon);
    nodeEl.insertBefore(svg, nodeEl.firstChild);
  }
  return svg;
}

function polygonPoints(shape: string, width: number, height: number): string {
  const w = Math.max(1, width);
  const h = Math.max(1, height);
  const i = 1.2;
  if (shape === 'diamond') {
    return `${w / 2},${i} ${w - i},${h / 2} ${w / 2},${h - i} ${i},${h / 2}`;
  }
  // hexagon
  const a = w * 0.25;
  const b = w * 0.75;
  return `${a + i * 0.5},${i} ${b - i * 0.5},${i} ${w - i},${h / 2} ${b - i * 0.5},${h - i} ${a + i * 0.5},${h - i} ${i},${h / 2}`;
}

export function applyNodeStyle(node: CanvasNodeLike): void {
  const el = node.nodeEl;
  if (!el) return;
  const style = getNodeStyle(node);
  const shape = resolveShape(node);
  const border = style.border && style.border !== 'solid' ? style.border : undefined;
  const width = style.width || undefined;
  const isPolygon = shape === 'diamond' || shape === 'hexagon';

  // 多边形不再用受限的 CSS 几何裁切，而由下方 SVG 填充层绘制。
  // 先暂时撤下形状标记，读取原生容器在当前主题、节点颜色和底色设置下的真实颜色，
  // 再交给下方 SVG 填充与描边层；读取发生在同一任务内，不会出现可见闪烁。
  let shapeFillColor = '';
  let shapeBorderColor = '';
  if (isPolygon) {
    el.removeAttribute('data-ce-shape');
    try {
      const computed = getComputedStyle(node.containerEl);
      shapeFillColor = computed.backgroundColor;
      shapeBorderColor = computed.borderTopColor;
    } catch {
      /* ignore */
    }
  }

  setAttr(el, 'data-ce-shape', shape);
  setAttr(el, 'data-ce-border', border);
  setAttr(el, 'data-ce-width', width);

  if (isPolygon) {
    const svg = ensureShapeOutline(el);
    const fillSvg = ensureShapeFill(el);
    const viewBox = `0 0 ${Math.max(1, Math.round(node.width))} ${Math.max(1, Math.round(node.height))}`;
    const points = polygonPoints(shape, node.width, node.height);
    svg.setAttribute('viewBox', viewBox);
    fillSvg.setAttribute('viewBox', viewBox);
    svg.querySelector('polygon')?.setAttribute('points', points);
    fillSvg.querySelector('polygon')?.setAttribute('points', points);
    if (shapeFillColor && shapeFillColor !== 'transparent' && shapeFillColor !== 'rgba(0, 0, 0, 0)') {
      el.style.setProperty('--ce-shape-fill-color', shapeFillColor);
    } else {
      el.style.removeProperty('--ce-shape-fill-color');
    }
    if (shapeBorderColor && shapeBorderColor !== 'transparent' && shapeBorderColor !== 'rgba(0, 0, 0, 0)') {
      el.style.setProperty('--ce-shape-border-color', shapeBorderColor);
    } else {
      el.style.removeProperty('--ce-shape-border-color');
    }
  } else {
    el.querySelector(':scope > svg.ce-shape-outline')?.remove();
    el.querySelector(':scope > svg.ce-shape-fill')?.remove();
    el.style.removeProperty('--ce-shape-fill-color');
    el.style.removeProperty('--ce-shape-border-color');
  }
}

export function clearNodeStyleAttrs(node: CanvasNodeLike): void {
  const el = node.nodeEl;
  if (!el) return;
  el.removeAttribute('data-ce-shape');
  el.removeAttribute('data-ce-border');
  el.removeAttribute('data-ce-width');
  el.style.removeProperty('--ce-shape-fill-color');
  el.style.removeProperty('--ce-shape-border-color');
  el.querySelector(':scope > svg.ce-shape-outline')?.remove();
  el.querySelector(':scope > svg.ce-shape-fill')?.remove();
}

export function applyEdgeStyle(edge: CanvasEdgeLike): void {
  const style = getEdgeStyle(edge);
  // 旧版本保存的已移除线条样式（dotted 等）按默认实线显示
  const line =
    style.line && style.line !== 'solid' && SUPPORTED_EDGE_LINES.has(style.line)
      ? style.line
      : undefined;
  const width = style.width || undefined;
  for (const el of edgeTargetElements(edge)) {
    setAttr(el, 'data-ce-line', line);
    setAttr(el, 'data-ce-width', width);
  }
  updateEdgeWave(edge, line);
}

export function clearEdgeStyleAttrs(edge: CanvasEdgeLike): void {
  for (const el of edgeTargetElements(edge)) {
    el.removeAttribute('data-ce-line');
    el.removeAttribute('data-ce-width');
  }
  updateEdgeWave(edge, undefined);
}

export function setNodeStyle(nodes: CanvasNodeLike[], patch: NodeStylePatch): void {
  for (const node of nodes) {
    const cur: EnhancerNodeStyle = { ...getNodeStyle(node) };
    if (patch.shape !== undefined) {
      if (isGroupNode(node)) {
        // 分组节点不支持自定义形状
      } else if (patch.shape === null || patch.shape === 'default') {
        delete cur.shape;
      } else {
        cur.shape = patch.shape;
      }
    }
    if (patch.border !== undefined) {
      if (patch.border === null || patch.border === 'solid') delete cur.border;
      else cur.border = patch.border;
    }
    if (patch.width !== undefined) {
      if (patch.width === null) delete cur.width;
      else cur.width = patch.width;
    }
    writeStyle(node, cur);
    applyNodeStyle(node);
  }
}

export function setEdgeStyle(edges: CanvasEdgeLike[], patch: EdgeStylePatch): void {
  for (const edge of edges) {
    const cur: EnhancerEdgeStyle = { ...getEdgeStyle(edge) };
    if (patch.line !== undefined) {
      if (patch.line === null || patch.line === 'solid') delete cur.line;
      else cur.line = patch.line;
    }
    if (patch.width !== undefined) {
      if (patch.width === null) delete cur.width;
      else cur.width = patch.width;
    }
    writeStyle(edge, cur);
    applyEdgeStyle(edge);
  }
}

export function clearNodeEnhancerStyle(nodes: CanvasNodeLike[]): void {
  for (const node of nodes) {
    if (node.unknownData) delete node.unknownData[STYLE_KEY];
    applyNodeStyle(node);
  }
}

export function clearEdgeEnhancerStyle(edges: CanvasEdgeLike[]): void {
  for (const edge of edges) {
    if (edge.unknownData) delete edge.unknownData[STYLE_KEY];
    applyEdgeStyle(edge);
  }
}
