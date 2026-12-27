import { CanvasBounds, CanvasLike } from '../types';
import { boundsOfCanvas } from './zoom';

/** 判断一次键盘事件是否为不带任何修饰键、非长按重复的单独 Esc。 */
export function isEscOverviewKeyEvent(ev: {
  key: string;
  repeat: boolean;
  isComposing: boolean;
  defaultPrevented: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
}): boolean {
  return (
    ev.key === 'Escape' &&
    !ev.defaultPrevented &&
    !ev.isComposing &&
    !ev.repeat &&
    !ev.ctrlKey &&
    !ev.metaKey &&
    !ev.altKey &&
    !ev.shiftKey
  );
}

export interface OverviewFitTarget {
  nodes: CanvasLike['nodes'];
  zoomToFit?(): void;
  zoomToBbox?(bbox: CanvasBounds): void;
}

/**
 * 按「此刻」的全部节点重新适配视野，而不是恢复打开文件时的旧坐标。
 * 优先调用 Obsidian 原生 zoomToFit（内部会实时收集所有节点的包围盒，再交给
 * 本插件已包装的 zoomToBbox，因此扩展缩小范围同样生效）；
 * 若未来版本没有该方法，则用同一批实时节点计算包围盒后调用 zoomToBbox。
 * 返回 true 表示已触发适配，false 表示画布为空或没有可用的缩放方法。
 */
export function returnToCanvasOverview(canvas: OverviewFitTarget): boolean {
  if (canvas.nodes.size === 0) return false;
  if (typeof canvas.zoomToFit === 'function') {
    canvas.zoomToFit();
    return true;
  }
  const bounds = boundsOfCanvas(canvas as CanvasLike);
  if (!bounds || typeof canvas.zoomToBbox !== 'function') return false;
  canvas.zoomToBbox(bounds);
  return true;
}
