import { CanvasBounds, CanvasLike } from '../types';

/** Obsidian 1.15.x 原生 Canvas 的缩放范围（log2）：2^-4（6.25%）到 2^1（200%）。 */
export const NATIVE_MIN_ZOOM = -4;
export const NATIVE_MAX_ZOOM = 1;

/** 原生 zoomToBbox / zoomToFit 在内容四周保留 10% 边距。 */
const NATIVE_FIT_PADDING = 0.1;

/** 超范围缩小最多到 2^-16；同时给整张白板的适配比例留出额外余量。 */
export const HARD_MIN_ZOOM = -16;
export const EXTRA_FIT_HEADROOM = 0.75;

export function boundsOfCanvas(canvas: CanvasLike): CanvasBounds | null {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const node of canvas.nodes.values()) {
    if (!node || !Number.isFinite(node.x) || !Number.isFinite(node.y)) continue;
    if (!Number.isFinite(node.width) || !Number.isFinite(node.height)) continue;
    minX = Math.min(minX, node.x);
    minY = Math.min(minY, node.y);
    maxX = Math.max(maxX, node.x + node.width);
    maxY = Math.max(maxY, node.y + node.height);
  }
  if (!Number.isFinite(minX) || !Number.isFinite(minY)) return null;
  return { minX, minY, maxX, maxY };
}

/**
 * 与原生 zoomToBbox 使用同一适配公式，但返回未经过原生 -4 下限截断的结果。
 * 返回 null 表示当前视口或包围盒还不可用。
 */
export function fitZoomForBounds(
  canvasRect: { width: number; height: number } | undefined | null,
  bounds: CanvasBounds | null | undefined,
): number | null {
  if (!canvasRect || !bounds) return null;
  const width = Number(canvasRect.width);
  const height = Number(canvasRect.height);
  const contentWidth = bounds.maxX - bounds.minX;
  const contentHeight = bounds.maxY - bounds.minY;
  if (!(width > 0 && height > 0 && contentWidth > 0 && contentHeight > 0)) return null;
  const scale = Math.min(
    width / (contentWidth * (1 + NATIVE_FIT_PADDING)),
    height / (contentHeight * (1 + NATIVE_FIT_PADDING)),
  );
  if (!(scale > 0) || !Number.isFinite(scale)) return null;
  return Math.min(Math.log2(scale), NATIVE_MAX_ZOOM);
}

export function fitZoomForCanvas(canvas: CanvasLike): number | null {
  return fitZoomForBounds(canvas.canvasRect, boundsOfCanvas(canvas));
}

/**
 * 扩展缩小的下限：至少允许原生下限；白板大到原生下限仍装不下时，
 * 再向下留 0.75 档的余量，避免刚好卡在只能勉强看完的边缘。
 */
export function extendedMinZoom(fitZoom: number | null): number {
  if (fitZoom === null || !Number.isFinite(fitZoom)) return NATIVE_MIN_ZOOM;
  return Math.max(
    HARD_MIN_ZOOM,
    Math.min(NATIVE_MIN_ZOOM, fitZoom - EXTRA_FIT_HEADROOM),
  );
}

export function needsNativeZoomBypass(targetZoom: number): boolean {
  return Number.isFinite(targetZoom) && targetZoom < NATIVE_MIN_ZOOM;
}

/**
 * 把画布线性缩放倍率格式化为左下角显示的百分比。
 * 大于等于 100% 取整；10%–99.9% 保留至多 1 位小数；1%–9.99% 保留至多 2 位；
 * 更小的扩展缩小范围保留 3–4 位，避免显示成 0%。多余的尾随 0 会省略。
 */
export function formatZoomPercentage(scale: number | null | undefined): string {
  if (typeof scale !== 'number' || !Number.isFinite(scale) || scale <= 0) return '--';
  const percent = scale * 100;
  const decimals = percent >= 100 ? 0 : percent >= 10 ? 1 : percent >= 1 ? 2 : percent >= 0.01 ? 3 : 4;
  return `${Number(percent.toFixed(decimals))}%`;
}
