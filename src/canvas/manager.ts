import { Notice } from 'obsidian';
import type { KeymapEventHandler, Scope } from 'obsidian';
import type CanvasEnhancerPlugin from '../main';
import {
  CanvasBounds,
  CanvasEdgeLike,
  CanvasInteractionLayer,
  CanvasLike,
  CanvasMenuLike,
  CanvasNodeLike,
  CanvasViewLike,
  isEdge,
  isGroupNode,
  isNode,
} from '../types';
import {
  EdgeStylePatch,
  NodeStylePatch,
  applyEdgeStyle,
  applyNodeStyle,
  clearEdgeEnhancerStyle,
  clearEdgeStyleAttrs,
  clearNodeEnhancerStyle,
  clearNodeStyleAttrs,
  setEdgeStyle,
  setNodeStyle,
} from './style';
import { ALIGN_ACTIONS, executeAlignAction, normalizeShortcutSequence } from './align';
import { AlignActionId } from '../types';
import { CanvasMinimap } from './minimap';
import { CanvasSearchPanel } from './search';
import {
  extendedMinZoom,
  fitZoomForCanvas,
  fitZoomForBounds,
  HARD_MIN_ZOOM,
  NATIVE_MIN_ZOOM,
  needsNativeZoomBypass,
} from './zoom';

type AnyFn = (...args: unknown[]) => unknown;

interface PatchableProto {
  [key: string]: unknown;
  render?: AnyFn;
  moveAndResize?: AnyFn;
  onResizePointerdown?: AnyFn;
}

export interface CanvasState {
  canvas: CanvasLike;
  minimap?: CanvasMinimap | null;
  search?: CanvasSearchPanel | null;
  selNodeIds: Set<string>;
  selEdgeIds: Set<string>;
  origUpdateSelection: AnyFn;
  origRequestFrame: AnyFn;
  origAddEdge?: AnyFn | null;
  origZoomBy?: AnyFn | null;
  origZoomToBbox?: AnyFn | null;
  extendedZoomBypass: boolean;
  wheelTarget?: EventTarget | null;
  wheelHandler?: ((ev: Event) => void) | null;
  pointerTarget?: EventTarget | null;
  pointerHandler?: ((ev: Event) => void) | null;
  groupKeyScope?: Scope | null;
  groupKeyHandler?: KeymapEventHandler | null;
}

interface PatchedMethod {
  proto: PatchableProto;
  name: string;
  orig: AnyFn;
}

export class CanvasManager {
  private plugin: CanvasEnhancerPlugin;
  private states = new WeakMap<CanvasLike, CanvasState>();
  private attached = new Set<CanvasLike>();
  private patched = new WeakSet<object>();
  private patchedMethods: PatchedMethod[] = [];
  private errorCount = 0;
  private nodeProtoReady = false;
  private edgeProtoReady = false;
  private circleResizeSessions = new WeakMap<
    CanvasNodeLike,
    { startX: number; startY: number; startW: number; startH: number; key: string; active: boolean }
  >();
  private alignKeyBuffer = '';
  private alignKeyTimer: number | null = null;
  private alignKeyPending: AlignActionId | null = null;

  constructor(plugin: CanvasEnhancerPlugin) {
    this.plugin = plugin;
  }

  /* ----------------------------- 挂载 / 卸载 ----------------------------- */

  hasState(canvas: CanvasLike): boolean {
    return this.states.has(canvas);
  }

  getState(canvas: CanvasLike): CanvasState | null {
    return this.states.get(canvas) ?? null;
  }

  ensureAttached(canvas: CanvasLike): void {
    if (!canvas) return;
    if (!this.states.has(canvas)) this.attachCanvas(canvas);
  }

  syncCanvases(): void {
    const leaves = this.plugin.app.workspace.getLeavesOfType('canvas');
    const live = new Set<CanvasLike>();
    for (const leaf of leaves) {
      const view = leaf.view as unknown as CanvasViewLike;
      if (view?.canvas) {
        live.add(view.canvas);
        this.attachCanvas(view.canvas);
      }
    }
    // 清理已经关闭的白板视图
    for (const canvas of Array.from(this.attached)) {
      if (!live.has(canvas)) this.detachCanvas(canvas);
    }
  }

  attachCanvas(canvas: CanvasLike): void {
    if (!canvas || this.states.has(canvas)) return;

    const state: CanvasState = {
      canvas,
      minimap: null,
      search: null,
      selNodeIds: new Set(),
      selEdgeIds: new Set(),
      origUpdateSelection: canvas.updateSelection.bind(canvas) as unknown as AnyFn,
      origRequestFrame: canvas.requestFrame.bind(canvas) as unknown as AnyFn,
      origAddEdge: null,
      origZoomBy: null,
      origZoomToBbox: null,
      extendedZoomBypass: false,
      wheelTarget: null,
      wheelHandler: null,
      pointerTarget: null,
      pointerHandler: null,
      groupKeyScope: null,
      groupKeyHandler: null,
    };
    this.states.set(canvas, state);
    this.attached.add(canvas);

    // eslint-disable-next-line @typescript-eslint/no-this-alias -- Native callbacks need their dynamic this while also calling the manager.
    const manager = this;

    // 清理可能残留的旧版注入 DOM（例如重载插件时留下的旧菜单按钮/面板）
    try {
      const menuEl = canvas.menu?.menuEl;
      menuEl
        ?.querySelectorAll(':scope > .ce-menu-group, :scope > .ce-panel')
        .forEach((el) => el.remove());
      const layerEl = canvas.nodeInteractionLayer?.interactionEl;
      layerEl
        ?.querySelectorAll(':scope > svg.ce-shape-resize-overlay')
        .forEach((el) => el.remove());
    } catch {
      /* ignore */
    }

    // 每次选择变化都刷新装饰
    const originalUpdate = state.origUpdateSelection;
    canvas.updateSelection = function (this: CanvasLike, cb: () => void, ...rest: unknown[]) {
      const result = originalUpdate.call(this, cb, ...rest);
      try {
        manager.refreshCanvas(canvas);
      } catch (err) {
        manager.reportError(err);
      }
      return result;
    };

    // 帧调度前确保节点/边原型已被 patch（用于空画布创建首个节点/边的情况）
    const originalFrame = state.origRequestFrame;
    canvas.requestFrame = function (this: CanvasLike, t?: number) {
      try {
        manager.ensurePrototypes(canvas);
      } catch (err) {
        manager.reportError(err);
      }
      try {
        const state = manager.states.get(canvas);
        // 原生帧在 screenshotting 为真时会跳过 zoom 的 [-4, 1] 截断。
        // 仅在插件主动启用的超范围缩小期间保持该标志，回到原生范围后恢复。
        if (state?.extendedZoomBypass) canvas.screenshotting = true;
      } catch (err) {
        manager.reportError(err);
      }
      const result = originalFrame.call(this, t);
      try {
        const state = manager.states.get(canvas);
        state?.minimap?.requestCanvasUpdate();
      } catch (err) {
        manager.reportError(err);
      }
      try {
        const state = manager.states.get(canvas);
        state?.search?.onCanvasFrame();
        // 新建/重新打开的 Canvas 视图可能稍后才创建自己的 key scope，渲染帧上补做同步。
        if (state) manager.syncGroupKeyScope(canvas, state);
      } catch (err) {
        manager.reportError(err);
      }
      return result;
    };

    // 从有颜色的节点拖出新连线时，继承源节点颜色
    const originalAddEdge = canvas.addEdge?.bind(canvas);
    if (typeof originalAddEdge === 'function') {
      state.origAddEdge = originalAddEdge as unknown as AnyFn;
      canvas.addEdge = function (this: CanvasLike, edge: CanvasEdgeLike) {
        try {
          manager.maybeInheritEdgeColor(canvas, edge);
        } catch (err) {
          manager.reportError(err);
        }
        return originalAddEdge.call(this, edge);
      };
    }

    this.patchExtendedZoom(canvas, state);

    // 滚轮缩放：在视图容器捕获阶段监听，早于画布自身的 wheel 处理
    const wheelTarget: HTMLElement | null =
      (canvas.view && canvas.view.containerEl) || canvas.wrapperEl?.parentElement || null;
    if (wheelTarget) {
      const wheelHandler = (ev: Event) => {
        try {
          this.handleWheel(canvas, ev as WheelEvent);
        } catch (err) {
          this.reportError(err);
        }
      };
      wheelTarget.addEventListener('wheel', wheelHandler, { capture: true, passive: false });
      state.wheelTarget = wheelTarget;
      state.wheelHandler = wheelHandler;

      // Alt + 点击移动节点：同样在捕获阶段拦截，避免触发原生的空白处点击取消选择
      const pointerHandler = (ev: Event) => {
        try {
          this.handleAltClickPointerDown(canvas, ev as PointerEvent);
        } catch (err) {
          this.reportError(err);
        }
      };
      wheelTarget.addEventListener('pointerdown', pointerHandler, { capture: true });
      state.pointerTarget = wheelTarget;
      state.pointerHandler = pointerHandler;
    }

    this.ensurePrototypes(canvas);
    this.patchMenu(canvas);
    this.patchInteractionLayer(canvas);
    this.refreshCanvas(canvas);
    // 挂载时视图可能尚未初始化完 scope；下一轮事件循环再确认一次视图级快捷键已注册。
    window.setTimeout(() => {
      if (this.states.get(canvas) !== state) return;
      try {
        this.syncGroupKeyScope(canvas, state);
      } catch (err) {
        this.reportError(err);
      }
    }, 0);
  }

  private findBaseNodeProto(node: CanvasNodeLike): PatchableProto | null {
    let proto = Object.getPrototypeOf(node) as PatchableProto | null;
    while (proto) {
      const hasMoveTo = Object.prototype.hasOwnProperty.call(proto, 'moveTo');
      const hasRender = Object.prototype.hasOwnProperty.call(proto, 'render');
      if (hasMoveTo && hasRender) return proto;
      proto = Object.getPrototypeOf(proto) as PatchableProto | null;
    }
    return null;
  }

  private ensurePrototypes(canvas: CanvasLike): void {
    if (!canvas) return;
    try {
      if (!this.nodeProtoReady && canvas.nodes && canvas.nodes.size > 0) {
        const node = canvas.nodes.values().next().value;
        const baseProto = node ? this.findBaseNodeProto(node) : null;
        if (baseProto) {
          if (!this.patched.has(baseProto)) this.patchNodeProto(baseProto);
          this.nodeProtoReady = true;
        }
      }
      if (!this.edgeProtoReady && canvas.edges && canvas.edges.size > 0) {
        const edge = canvas.edges.values().next().value;
        const proto = edge ? (Object.getPrototypeOf(edge) as PatchableProto | null) : null;
        if (proto && typeof proto.render === 'function') {
          if (!this.patched.has(proto)) this.patchEdgeProto(proto);
          this.edgeProtoReady = true;
        }
      }
    } catch (err) {
      this.reportError(err);
    }
  }

  private patchNodeProto(proto: PatchableProto): void {
    const orig = proto.render as AnyFn;
    // eslint-disable-next-line @typescript-eslint/no-this-alias -- Native callbacks need their dynamic this while also calling the manager.
    const manager = this;
    this.patched.add(proto);
    proto.render = function (this: CanvasNodeLike, ...args: unknown[]) {
      const result = orig.apply(this, args);
      try {
        manager.applyNode(this);
      } catch (err) {
        manager.reportError(err);
      }
      return result;
    };
    this.patchedMethods.push({ proto, name: 'render', orig });

    // 正圆形节点：移动/缩放时始终保持正方形外框，确保显示为正圆且连线端点落在圆周上
    if (typeof proto.moveAndResize === 'function') {
      const origMoveResize = proto.moveAndResize;
      proto.moveAndResize = (function (
        this: CanvasNodeLike,
        rect: { x: number; y: number; width: number; height: number },
        ...args: unknown[]
      ) {
        let next = rect;
        try {
          if (rect && this.nodeEl?.getAttribute('data-ce-shape') === 'circle') {
            next = manager.enforceCircleRect(this, rect);
          }
        } catch (err) {
          manager.reportError(err);
        }
        return origMoveResize.call(this, next, ...args);
      }) as unknown as AnyFn;
      this.patchedMethods.push({ proto, name: 'moveAndResize', orig: origMoveResize });
    }

    // 记录圆形节点开始缩放时的原始尺寸，用于稳定判断缩放主导方向
    if (typeof proto.onResizePointerdown === 'function') {
      const origResizeDown = proto.onResizePointerdown;
      proto.onResizePointerdown = function (this: CanvasNodeLike, ...args: unknown[]) {
        try {
          const key = typeof args[1] === 'string' ? args[1] : '';
          if (this.nodeEl?.getAttribute('data-ce-shape') === 'circle' && key) {
            const session = {
              startX: this.x,
              startY: this.y,
              startW: this.width,
              startH: this.height,
              key,
              active: true,
            };
            manager.circleResizeSessions.set(this, session);
            const clear = () => {
              session.active = false;
            };
            const win = this.nodeEl?.win || window;
            try {
              win.addEventListener('pointerup', clear, { once: true, capture: true });
              win.addEventListener('pointercancel', clear, { once: true, capture: true });
            } catch {
              /* ignore */
            }
          }
        } catch (err) {
          manager.reportError(err);
        }
        return origResizeDown.apply(this, args);
      };
      this.patchedMethods.push({ proto, name: 'onResizePointerdown', orig: origResizeDown });
    }
  }

  private enforceCircleRect(
    node: CanvasNodeLike,
    rect: { x: number; y: number; width: number; height: number },
  ): { x: number; y: number; width: number; height: number } {
    const w = Math.max(1, Number(rect.width) || 1);
    const h = Math.max(1, Number(rect.height) || 1);
    if (Math.abs(w - h) < 0.5) return rect;
    const oldX = node.x;
    const oldY = node.y;
    const oldW = node.width;
    const oldH = node.height;
    let side: number;
    const session = this.circleResizeSessions.get(node);
    if (session && session.active) {
      const key = session.key;
      if (key === 'left' || key === 'right') side = w;
      else if (key === 'top' || key === 'bottom') side = h;
      else side = Math.max(w, h);
      side = Math.max(1, Math.round(side));
      const startRight = session.startX + session.startW;
      const startBottom = session.startY + session.startH;
      let x: number;
      let y: number;
      if (key === 'left' || key === 'topleft' || key === 'bottomleft') {
        x = startRight - side;
      } else if (key === 'right' || key === 'topright' || key === 'bottomright') {
        x = session.startX;
      } else {
        x = session.startX + session.startW / 2 - side / 2;
      }
      if (key === 'top' || key === 'topleft' || key === 'topright') {
        y = startBottom - side;
      } else if (key === 'bottom' || key === 'bottomleft' || key === 'bottomright') {
        y = session.startY;
      } else {
        y = session.startY + session.startH / 2 - side / 2;
      }
      return { ...rect, x: Math.round(x), y: Math.round(y), width: side, height: side };
    }
    // 兜底（非单一拖拽句柄场景，如多选整体缩放）：以原中心对齐、取较大边为直径
    side = Math.max(1, Math.round(Math.max(w, h)));
    const fallbackX = oldX + oldW / 2 - side / 2;
    const fallbackY = oldY + oldH / 2 - side / 2;
    return {
      ...rect,
      x: Math.round(fallbackX),
      y: Math.round(fallbackY),
      width: side,
      height: side,
    };
  }

  private patchEdgeProto(proto: PatchableProto): void {
    const orig = proto.render as AnyFn;
    // eslint-disable-next-line @typescript-eslint/no-this-alias -- Native callbacks need their dynamic this while also calling the manager.
    const manager = this;
    this.patched.add(proto);
    proto.render = function (this: CanvasEdgeLike, ...args: unknown[]) {
      const result = orig.apply(this, args);
      try {
        manager.applyEdge(this);
      } catch (err) {
        manager.reportError(err);
      }
      return result;
    };
    this.patchedMethods.push({ proto, name: 'render', orig });
  }

  private patchInteractionLayer(canvas: CanvasLike): void {
    const layer = canvas.nodeInteractionLayer;
    if (!layer) return;
    const proto = Object.getPrototypeOf(layer) as PatchableProto | null;
    if (!proto || typeof proto.render !== 'function' || this.patched.has(proto)) return;
    const orig = proto.render;
    // eslint-disable-next-line @typescript-eslint/no-this-alias -- Native callbacks need their dynamic this while also calling the manager.
    const manager = this;
    this.patched.add(proto);
    proto.render = function (this: CanvasInteractionLayer, ...args: unknown[]) {
      const result = orig.apply(this, args);
      try {
        manager.decorateShapeResizeOverlay(this);
      } catch (err) {
        manager.reportError(err);
      }
      return result;
    };
    this.patchedMethods.push({ proto, name: 'render', orig });
    this.decorateShapeResizeOverlay(layer);
  }

  private shapeResizePath(shape: string, w: number, h: number): string {
    if (shape === 'circle') {
      const rx = w / 2;
      const ry = h / 2;
      return `M ${w / 2} 0 A ${rx} ${ry} 0 1 1 ${w / 2} ${h} A ${rx} ${ry} 0 1 1 ${w / 2} 0 Z`;
    }
    if (shape === 'diamond') {
      return `M ${w / 2} 0 L ${w} ${h / 2} L ${w / 2} ${h} L 0 ${h / 2} Z`;
    }
    return `M ${w * 0.25} 0 L ${w * 0.75} 0 L ${w} ${h / 2} L ${w * 0.75} ${h} L ${w * 0.25} ${h} L 0 ${h / 2} Z`;
  }

  private getResizeKeyFromEvent(
    layer: CanvasInteractionLayer,
    ev: PointerEvent,
  ): { key: string; cursor: string } | null {
    const el: HTMLElement | undefined = layer?.interactionEl;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const dx = ev.clientX - (rect.left + rect.width / 2);
    const dy = ev.clientY - (rect.top + rect.height / 2);
    const angle = Math.atan2(dy, dx);
    const oct = ((Math.round(angle / (Math.PI / 4)) % 8) + 8) % 8;
    switch (oct) {
      case 0:
        return { key: 'right', cursor: 'ew-resize' };
      case 1:
        return { key: 'bottomright', cursor: 'nwse-resize' };
      case 2:
        return { key: 'bottom', cursor: 'ns-resize' };
      case 3:
        return { key: 'bottomleft', cursor: 'nesw-resize' };
      case 4:
        return { key: 'left', cursor: 'ew-resize' };
      case 5:
        return { key: 'topleft', cursor: 'nwse-resize' };
      case 6:
        return { key: 'top', cursor: 'ns-resize' };
      default:
        return { key: 'topright', cursor: 'nesw-resize' };
    }
  }

  /**
   * 为圆形 / 菱形 / 六边形节点在图形可见轮廓上增加缩放手柄命中区域：
   * 悬停/拖动色彩边缘线即可像原生矩形节点一样缩放，而不是只能点包围盒。
   */
  private decorateShapeResizeOverlay(layer: CanvasInteractionLayer): void {
    const el = layer?.interactionEl;
    if (!el) return;
    const target = layer.target;
    const shape = target?.nodeEl?.getAttribute('data-ce-shape');
    const supported =
      !!target &&
      target.nodeEl &&
      (shape === 'circle' || shape === 'diamond' || shape === 'hexagon') &&
      !target.canvas?.readonly;
    let svg = el.querySelector<SVGSVGElement>(':scope > svg.ce-shape-resize-overlay');
    if (!supported) {
      svg?.remove();
      return;
    }
    // eslint-disable-next-line @typescript-eslint/no-this-alias -- Native callbacks need their dynamic this while also calling the manager.
    const manager = this;
    if (!svg) {
      svg = activeDocument.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.classList.add('ce-shape-resize-overlay');
      svg.setAttribute('preserveAspectRatio', 'none');
      svg.setAttribute('aria-hidden', 'true');
      const path = activeDocument.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.classList.add('ce-shape-resize-hit');
      svg.appendChild(path);
      // 放在最前面，保证原生连接圆点 / 包围盒缩放手柄（后面的兄弟节点）仍然优先接收事件
      el.insertBefore(svg, el.firstChild);

      const updateCursor = (ev: PointerEvent) => {
        const info = manager.getResizeKeyFromEvent(layer, ev);
        if (info) path.style.cursor = info.cursor;
      };
      path.addEventListener('pointermove', updateCursor);
      path.addEventListener('pointerenter', updateCursor);
      path.addEventListener('pointerdown', (ev) => {
        const node = layer.target;
        if (!node) return;
        const info = manager.getResizeKeyFromEvent(layer, ev);
        if (!info) return;
        manager.startShapeResize(layer, node, ev, info.key);
      });
      path.addEventListener('click', (ev) => {
        const node = layer.target;
        if (!node) return;
        ev.stopPropagation();
        node.onClick?.(ev);
      });
    }
    const w = Math.max(1, target.width);
    const h = Math.max(1, target.height);
    const d = this.shapeResizePath(shape, w, h);
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    const path = svg.querySelector('path');
    if (path) path.setAttribute('d', d);
  }

  /**
   * 从形状可见边缘线开始缩放：使用相对拖拽起点的增量计算新尺寸，
   * 避免原生句柄按指针绝对坐标计算导致一按下就跳变。
   */
  private startShapeResize(
    layer: CanvasInteractionLayer,
    node: CanvasNodeLike,
    ev: PointerEvent,
    key: string,
  ): void {
    const canvas = (node.canvas || layer?.canvas);
    if (!canvas || typeof canvas.posFromEvt !== 'function') return;
    const startPointer = canvas.posFromEvt(ev);
    if (!startPointer) return;
    ev.preventDefault();
    ev.stopPropagation();

    const startX = node.x;
    const startY = node.y;
    const startW = node.width;
    const startH = node.height;
    const startRight = startX + startW;
    const startBottom = startY + startH;
    const session = { startX, startY, startW, startH, key, active: true };
    this.circleResizeSessions.set(node, session);

    try {
      canvas.selectOnly?.(node);
    } catch {
      /* ignore */
    }
    const win = node.nodeEl?.win || window;
    node.nodeEl?.classList.add('is-dragging');

    const minDim = Math.max(
      1,
      Number(canvas.config?.minContainerDimension) || 20,
    );
    const snapOn = !!canvas.options?.snapToGrid;
    const spacingRaw = canvas.gridSpacing;
    const spacing = typeof spacingRaw === 'number' && spacingRaw > 0 ? spacingRaw : 20;
    let moved = false;

    const onMove = (e: PointerEvent) => {
      if (typeof canvas.posFromEvt !== 'function') return;
      const p = canvas.posFromEvt(e);
      if (!p) return;
      const dx = p.x - startPointer.x;
      const dy = p.y - startPointer.y;
      let left = startX;
      let top = startY;
      let right = startRight;
      let bottom = startBottom;
      if (key.includes('left')) left = startX + dx;
      else if (key.includes('right')) right = startRight + dx;
      if (key.includes('top')) top = startY + dy;
      else if (key.includes('bottom')) bottom = startBottom + dy;
      if (snapOn) {
        if (left !== startX) left = Math.round(left / spacing) * spacing;
        if (right !== startRight) right = Math.round(right / spacing) * spacing;
        if (top !== startY) top = Math.round(top / spacing) * spacing;
        if (bottom !== startBottom) bottom = Math.round(bottom / spacing) * spacing;
      }
      if (right - left < minDim) {
        if (left !== startX) left = right - minDim;
        else if (right !== startRight) right = left + minDim;
      }
      if (bottom - top < minDim) {
        if (top !== startY) top = bottom - minDim;
        else if (bottom !== startBottom) bottom = top + minDim;
      }
      const rect = {
        x: Math.round(left),
        y: Math.round(top),
        width: Math.max(1, Math.round(right - left)),
        height: Math.max(1, Math.round(bottom - top)),
      };
      if (
        rect.x !== node.x ||
        rect.y !== node.y ||
        rect.width !== node.width ||
        rect.height !== node.height
      ) {
        if (typeof node.moveAndResize === 'function') {
          node.moveAndResize(rect);
          moved = true;
        }
      }
    };

    const cleanupListeners = () => {
      win.removeEventListener('pointermove', onMove, true);
      win.removeEventListener('pointerup', onUp, true);
      win.removeEventListener('pointercancel', onCancel, true);
    };
    const onUp = () => {
      session.active = false;
      cleanupListeners();
      node.nodeEl?.classList.remove('is-dragging');
      if (moved) {
        try {
          canvas.requestFrame?.();
          canvas.requestSave();
        } catch {
          /* ignore */
        }
      }
    };
    const onCancel = () => {
      session.active = false;
      cleanupListeners();
      node.nodeEl?.classList.remove('is-dragging');
      if (moved && typeof node.moveAndResize === 'function') {
        try {
          node.moveAndResize({ x: startX, y: startY, width: startW, height: startH });
          canvas.requestSave();
        } catch {
          /* ignore */
        }
      }
    };
    win.addEventListener('pointermove', onMove, true);
    win.addEventListener('pointerup', onUp, true);
    win.addEventListener('pointercancel', onCancel, true);
  }

  private patchMenu(canvas: CanvasLike): void {
    const menu: CanvasMenuLike | undefined = canvas.menu;
    if (!menu) return;
    const proto = Object.getPrototypeOf(menu) as PatchableProto | null;
    if (!proto || typeof proto.render !== 'function' || this.patched.has(proto)) return;
    const orig = proto.render;
    // eslint-disable-next-line @typescript-eslint/no-this-alias -- Native callbacks need their dynamic this while also calling the manager.
    const manager = this;
    this.patched.add(proto);
    proto.render = (function (this: CanvasMenuLike, rendered?: boolean) {
      const result = orig.call(this, rendered);
      try {
        manager.plugin.ui?.onMenuRender(this, rendered);
      } catch (err) {
        manager.reportError(err);
      }
      return result;
    }) as unknown as AnyFn;
    this.patchedMethods.push({ proto, name: 'render', orig });
  }

  destroy(): void {
    this.resetAlignSequence();
    for (const { proto, name, orig } of this.patchedMethods) {
      try {
        proto[name] = orig;
      } catch {
        /* ignore */
      }
    }
    this.patchedMethods = [];
    this.plugin.ui?.closeAllPanels();
    for (const canvas of Array.from(this.attached)) {
      this.detachCanvas(canvas);
    }
    this.states = new WeakMap();
    this.patched = new WeakSet();
    this.nodeProtoReady = false;
    this.edgeProtoReady = false;
  }

  private detachCanvas(canvas: CanvasLike): void {
    const state = this.states.get(canvas);
    if (!state) return;
    try {
      state.minimap?.destroy();
    } catch {
      /* ignore */
    }
    state.minimap = null;
    try {
      state.search?.destroy();
    } catch {
      /* ignore */
    }
    state.search = null;
    this.unregisterGroupKeyScope(state);
    if (state.wheelTarget && state.wheelHandler) {
      try {
        state.wheelTarget.removeEventListener('wheel', state.wheelHandler, true);
      } catch {
        /* ignore */
      }
    }
    if (state.origAddEdge) {
      try {
        canvas.addEdge = state.origAddEdge;
      } catch {
        /* ignore */
      }
    }
    const wasExtendedZoom = state.extendedZoomBypass;
    try {
      if (state.origZoomBy) canvas.zoomBy = state.origZoomBy;
      if (state.origZoomToBbox) canvas.zoomToBbox = state.origZoomToBbox;
      if (wasExtendedZoom) {
        state.extendedZoomBypass = false;
        canvas.screenshotting = false;
        canvas.tZoom = NATIVE_MIN_ZOOM;
        canvas.zoomCenter = null;
        canvas.markViewportChanged?.();
      }
    } catch {
      /* ignore */
    }
    if (state.pointerTarget && state.pointerHandler) {
      try {
        state.pointerTarget.removeEventListener('pointerdown', state.pointerHandler, true);
      } catch {
        /* ignore */
      }
    }
    // 移除插件注入到原生弹出菜单中的按钮和面板，避免禁用/重载后残留旧行为
    try {
      const menuEl = canvas.menu?.menuEl;
      menuEl
        ?.querySelectorAll(':scope > .ce-menu-group, :scope > .ce-panel')
        .forEach((el) => el.remove());
      const layerEl = canvas.nodeInteractionLayer?.interactionEl;
      layerEl
        ?.querySelectorAll(':scope > svg.ce-shape-resize-overlay')
        .forEach((el) => el.remove());
    } catch {
      /* ignore */
    }
    try {
      canvas.updateSelection = state.origUpdateSelection;
      canvas.requestFrame = state.origRequestFrame;
    } catch {
      /* ignore */
    }
    if (wasExtendedZoom) {
      try {
        canvas.requestFrame?.();
      } catch {
        /* ignore */
      }
    }
    try {
      canvas.wrapperEl.classList.remove('ce-edge-highlight');
      canvas.wrapperEl.style.removeProperty('--ce-edge-dim');
      for (const node of canvas.nodes.values()) {
        clearNodeStyleAttrs(node);
      }
      for (const edge of canvas.edges.values()) {
        clearEdgeStyleAttrs(edge);
        for (const el of [
          edge.lineGroupEl,
          edge.lineEndGroupEl,
          edge.labelElement?.wrapperEl,
        ]) {
          el?.classList.remove('ce-edge-connected', 'ce-edge-selected');
        }
      }
    } catch {
      /* ignore */
    }
    this.states.delete(canvas);
    this.attached.delete(canvas);
  }

  /* ----------------------- 越过原生缩放下限 ----------------------- */

  private getZoomTarget(canvas: CanvasLike): number {
    if (typeof canvas.tZoom === 'number' && Number.isFinite(canvas.tZoom)) return canvas.tZoom;
    if (typeof canvas.zoom === 'number' && Number.isFinite(canvas.zoom)) return canvas.zoom;
    return 0;
  }

  /**
   * Obsidian 的原生渲染帧会把目标 zoom 截断在 [-4, 1]；只有其内部
   * screenshotting 分支会跳过截断。这里仅在当前目标确实低于 -4 时启用，
   * 回到原生范围后立刻撤销，不影响正常上限或原生截图流程。
   */
  private setExtendedZoomBypass(
    canvas: CanvasLike,
    state: CanvasState,
    enabled: boolean,
  ): void {
    if (enabled && this.plugin.settings.enableExtendedZoomOut) {
      state.extendedZoomBypass = true;
      canvas.screenshotting = true;
    } else if (state.extendedZoomBypass) {
      state.extendedZoomBypass = false;
      canvas.screenshotting = false;
    }
  }

  private disableExtendedZoom(canvas: CanvasLike, state: CanvasState): void {
    const wasActive = state.extendedZoomBypass;
    this.setExtendedZoomBypass(canvas, state, false);
    if (!wasActive) return;
    if (this.getZoomTarget(canvas) >= NATIVE_MIN_ZOOM) return;
    canvas.tZoom = NATIVE_MIN_ZOOM;
    canvas.zoomCenter = null;
    canvas.markViewportChanged?.();
    canvas.requestFrame?.();
  }

  private patchExtendedZoom(canvas: CanvasLike, state: CanvasState): void {
    // eslint-disable-next-line @typescript-eslint/no-this-alias -- Native callbacks need their dynamic this while also calling the manager.
    const manager = this;

    const origZoomBy = canvas.zoomBy?.bind(canvas);
    if (typeof origZoomBy === 'function') {
      state.origZoomBy = origZoomBy as unknown as AnyFn;
      canvas.zoomBy = function (this: CanvasLike, delta: number, center?: { x: number; y: number }) {
        let applied = delta;
        try {
          if (manager.plugin.settings.enableExtendedZoomOut && Number.isFinite(delta)) {
            const base = manager.getZoomTarget(this);
            const requested = base + delta;
            const floor = extendedMinZoom(fitZoomForCanvas(this));
            const target = Math.max(requested, floor);
            applied = target - base;
            manager.setExtendedZoomBypass(this, state, needsNativeZoomBypass(target));
          } else {
            manager.setExtendedZoomBypass(this, state, false);
          }
        } catch (err) {
          manager.reportError(err);
        }
        return origZoomBy.call(this, applied, center);
      };
    }

    const origZoomToBbox = canvas.zoomToBbox?.bind(canvas);
    if (typeof origZoomToBbox === 'function') {
      state.origZoomToBbox = origZoomToBbox as unknown as AnyFn;
      canvas.zoomToBbox = function (this: CanvasLike, bbox: CanvasBounds): void {
        let extendedTarget: number | null = null;
        if (manager.plugin.settings.enableExtendedZoomOut) {
          try {
            const fit = fitZoomForBounds(this.canvasRect, bbox);
            if (fit !== null && needsNativeZoomBypass(fit)) {
              extendedTarget = Math.max(fit, HARD_MIN_ZOOM);
            }
          } catch (err) {
            manager.reportError(err);
          }
        }

        if (extendedTarget === null) {
          const result = origZoomToBbox.call(this, bbox);
          try {
            const target = manager.getZoomTarget(this);
            manager.setExtendedZoomBypass(this, state, needsNativeZoomBypass(target));
          } catch (err) {
            manager.reportError(err);
          }
          return result;
        }

        // 原生 zoomToBbox 会把适配比例截到 -4；让它完成居中，再把目标改回真实适配比例。
        manager.setExtendedZoomBypass(this, state, true);
        const result = origZoomToBbox.call(this, bbox);
        try {
          this.tZoom = extendedTarget;
          this.screenshotting = true;
        } catch (err) {
          manager.reportError(err);
        }
        return result;
      };
    }
  }

  /* ----------------------------- 滚轮缩放 ----------------------------- */

  /* ----------------------------- 对齐快捷键 ----------------------------- */

  handleAlignShortcutKeyDown(ev: KeyboardEvent): void {
    if (!this.plugin.settings.enableAlignShortcuts) return;
    if (ev.defaultPrevented || ev.isComposing) return;
    if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
    if (ev.repeat) return;
    if (ev.key.length !== 1) return;
    const key = ev.key.toLowerCase();
    if (!key.trim()) return;

    if (this.isEditableEventTarget(ev.target)) return;
    const canvas = this.getActiveCanvas();
    if (!canvas) return;

    const shortcuts = this.getNormalizedAlignShortcuts();
    if (!shortcuts.length) {
      this.resetAlignSequence();
      return;
    }

    const evaluate = (buffer: string) => {
      const exact = shortcuts.find((s) => s.seq === buffer);
      const hasLonger = shortcuts.some(
        (s) => s.seq.length > buffer.length && s.seq.startsWith(buffer),
      );
      return { exact, hasLonger, any: !!exact || hasLonger };
    };

    const next = this.alignKeyBuffer + key;
    let result = evaluate(next);
    if (result.any) {
      this.alignKeyBuffer = next;
      ev.preventDefault();
      ev.stopPropagation();
      if (result.exact && !result.hasLonger) {
        const action = result.exact.action;
        this.resetAlignSequence();
        this.runAlignShortcut(canvas, action);
      } else {
        const pending =
          result.exact && result.hasLonger ? result.exact.action : null;
        this.scheduleAlignReset(1000, pending);
      }
      return;
    }

    // 当前缓冲无法继续匹配时，尝试把本次按键作为新序列的起点
    result = evaluate(key);
    if (result.any) {
      this.alignKeyBuffer = key;
      ev.preventDefault();
      ev.stopPropagation();
      if (result.exact && !result.hasLonger) {
        const action = result.exact.action;
        this.resetAlignSequence();
        this.runAlignShortcut(canvas, action);
      } else {
        const pending =
          result.exact && result.hasLonger ? result.exact.action : null;
        this.scheduleAlignReset(1000, pending);
      }
      return;
    }
    this.resetAlignSequence();
  }

  private isEditableEventTarget(target: EventTarget | null): boolean {
    const el = target as Element | null;
    const doc = el?.ownerDocument || activeDocument;
    const active = (doc.activeElement || null);
    const check = (node: Element | null): boolean => {
      if (!node || typeof node.closest !== 'function') return false;
      return !!node.closest(
        'input, textarea, select, [contenteditable="true"], [contenteditable=""], .cm-editor, .modal, .suggestion-container, .prompt',
      );
    };
    return check(el) || check(active);
  }

  private getNormalizedAlignShortcuts(): Array<{ seq: string; action: AlignActionId }> {
    const map = this.plugin.settings.alignShortcuts || ({} as Record<AlignActionId, string>);
    const list: Array<{ seq: string; action: AlignActionId }> = [];
    for (const action of ALIGN_ACTIONS) {
      const seq = normalizeShortcutSequence(map[action.id] || '');
      if (seq) list.push({ seq, action: action.id });
    }
    return list;
  }

  private scheduleAlignReset(delay: number, pending: AlignActionId | null): void {
    this.clearAlignTimer();
    this.alignKeyPending = pending;
    this.alignKeyTimer = window.setTimeout(() => {
      const pendingAction = this.alignKeyPending;
      this.alignKeyTimer = null;
      this.alignKeyBuffer = '';
      this.alignKeyPending = null;
      if (pendingAction) {
        const canvas = this.getActiveCanvas();
        if (canvas) this.runAlignShortcut(canvas, pendingAction);
      }
    }, delay);
  }

  private clearAlignTimer(): void {
    if (this.alignKeyTimer !== null) {
      window.clearTimeout(this.alignKeyTimer);
      this.alignKeyTimer = null;
    }
  }

  private resetAlignSequence(): void {
    this.clearAlignTimer();
    this.alignKeyBuffer = '';
    this.alignKeyPending = null;
  }

  private runAlignShortcut(canvas: CanvasLike, action: AlignActionId): void {
    try {
      const result = executeAlignAction(canvas, action);
      if (!result.ok && result.reason) new Notice(result.reason);
    } catch (err) {
      this.reportError(err);
    }
  }

  private handleAltClickPointerDown(canvas: CanvasLike, ev: PointerEvent): void {
    if (!this.plugin.settings.enableAltClickMove) return;
    if (!ev.altKey || ev.button !== 0) return;
    if (ev.ctrlKey || ev.metaKey || ev.shiftKey) return;
    if (ev.defaultPrevented) return;
    if (canvas.readonly || canvas.isDragging || canvas.isHoldingSpace) return;
    if (ev.pointerType && ev.pointerType !== 'mouse' && ev.pointerType !== 'pen') return;

    const target = ev.target as Node | null;
    if (!target || !canvas.wrapperEl.contains(target)) return;
    const el = (target.nodeType === 1 ? target : target.parentElement) as Element | null;
    if (!el) return;

    // 只允许在画布空白区域触发（分组背景空白也可），排除节点、边、菜单、控制条等交互元素
    if (el !== canvas.wrapperEl) {
      const blocked = el.closest(
        '.canvas-card-menu, .canvas-controls, .canvas-menu-container, .canvas-menu, ' +
          '.canvas-node-interaction-layer, .canvas-edges, .canvas-node:not(.canvas-node-group), ' +
          '.canvas-path-label-wrapper, .canvas-group-label, .canvas-subgroup-label, ' +
          'button, input, textarea, select, a, [contenteditable="true"]',
      );
      if (blocked) return;
    }

    const nodes = this.selectedNodes(canvas).filter((n) => canvas.nodes.get(n.id) === n);
    if (!nodes.length) return;
    const pos =
      typeof canvas.posFromEvt === 'function' ? canvas.posFromEvt(ev) : null;
    if (!pos || !isFinite(pos.x) || !isFinite(pos.y)) return;

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const n of nodes) {
      minX = Math.min(minX, n.x);
      minY = Math.min(minY, n.y);
      maxX = Math.max(maxX, n.x + n.width);
      maxY = Math.max(maxY, n.y + n.height);
    }
    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;
    const dx = pos.x - centerX;
    const dy = pos.y - centerY;

    // 拦截事件，保留当前选择状态，避免原生空白处点击取消选择
    ev.preventDefault();
    ev.stopPropagation();

    let moved = false;
    for (const n of nodes) {
      const nx = Math.round(n.x + dx);
      const ny = Math.round(n.y + dy);
      if (nx !== n.x || ny !== n.y) {
        n.moveTo({ x: nx, y: ny });
        moved = true;
      }
    }
    if (moved) {
      if (typeof canvas.requestFrame === 'function') canvas.requestFrame();
      canvas.requestSave();
    }
  }

  private maybeInheritEdgeColor(canvas: CanvasLike, edge: CanvasEdgeLike): void {
    if (!this.plugin.settings.inheritEdgeColor) return;
    if (!edge || !edge.from || !edge.to) return;
    // 已经存在的边（粘贴、导入等）不处理
    if (canvas.edges.has(edge.id)) return;
    const fromNode = edge.from.node;
    if (!fromNode || !fromNode.color) return;
    // 源节点必须是画布中的真实节点，而不是占位节点
    if (canvas.nodes.get(fromNode.id) !== fromNode) return;
    const toNode = edge.to.node;
    // 目标是真实节点时说明不是拖拽创建中的临时边（粘贴/导入的边两端都是真实节点）
    if (toNode && canvas.nodes.get(toNode.id) === toNode) return;
    if (edge.color) return;
    try {
      if (typeof edge.setColor === 'function') {
        edge.setColor(fromNode.color);
      } else {
        edge.color = fromNode.color;
      }
    } catch (err) {
      this.reportError(err);
    }
  }

  private handleWheel(canvas: CanvasLike, ev: WheelEvent): void {
    if (!this.plugin.settings.enableWheelZoom) return;
    if (ev.defaultPrevented) return;
    // 保留 Ctrl/Cmd 缩放（含触控板捏合）、Shift 水平平移、Alt 等其他原生操作
    if (ev.ctrlKey || ev.metaKey || ev.shiftKey || ev.altKey) return;
    if (canvas.isDragging || canvas.isHoldingSpace) return;

    let deltaX = ev.deltaX || 0;
    let deltaY = ev.deltaY || 0;
    if (deltaY === 0) return;
    // 以横向滚动为主的事件交给原生水平平移
    if (Math.abs(deltaX) > Math.abs(deltaY) * 2) return;

    // 只处理画布内部的事件
    const target = ev.target as Node | null;
    if (target && !canvas.wrapperEl.contains(target) && target !== canvas.wrapperEl) return;

    // 鼠标位于可滚动内容区域（如长文档/PDF 节点）内且还能滚动时，交由原生滚动内容
    if (this.isWheelOverScrollable(canvas, ev)) return;

    if (ev.deltaMode === 1) {
      deltaX *= 40;
      deltaY *= 40;
    } else if (ev.deltaMode === 2) {
      deltaX *= 800;
      deltaY *= 800;
    }

    let delta = -deltaY / 300;
    if (this.plugin.settings.wheelZoomInvert) delta = -delta;
    delta = Math.max(-1.5, Math.min(1.5, delta));
    if (!delta) return;

    // 阻止继续传播，画布自身 onWheel 会因 defaultPrevented 而跳过，避免同时平移
    ev.preventDefault();
    ev.stopPropagation();

    const center =
      typeof canvas.domPosFromEvt === 'function' ? canvas.domPosFromEvt(ev) : undefined;
    if (typeof canvas.zoomBy === 'function') {
      canvas.zoomBy(delta, center);
      canvas.pauseAnimation = Date.now() + 200;
    }
  }

  private isWheelOverScrollable(canvas: CanvasLike, ev: WheelEvent): boolean {
    let el = ev.target as HTMLElement | null;
    const wrapper = canvas.wrapperEl;
    let guard = 0;
    while (el && el !== wrapper && guard < 40) {
      guard++;
      if (el.nodeType === 1) {
        try {
          const style = getComputedStyle(el);
          const oy = style.overflowY;
          const ox = style.overflowX;
          const scrollableY =
            (oy === 'auto' || oy === 'scroll' || oy === 'overlay') &&
            el.scrollHeight > el.clientHeight + 1;
          if (scrollableY) {
            const canDown = ev.deltaY > 0 && el.scrollTop + el.clientHeight < el.scrollHeight - 1;
            const canUp = ev.deltaY < 0 && el.scrollTop > 1;
            if (canDown || canUp) return true;
          }
          const scrollableX =
            (ox === 'auto' || ox === 'scroll' || ox === 'overlay') &&
            el.scrollWidth > el.clientWidth + 1;
          if (scrollableX && Math.abs(ev.deltaX) > Math.abs(ev.deltaY)) {
            const canRight = ev.deltaX > 0 && el.scrollLeft + el.clientWidth < el.scrollWidth - 1;
            const canLeft = ev.deltaX < 0 && el.scrollLeft > 1;
            if (canRight || canLeft) return true;
          }
        } catch {
          /* ignore */
        }
      }
      el = el.parentElement;
    }
    return false;
  }

  private reportError(err: unknown): void {
    if (this.errorCount < 5) {
      this.errorCount++;
      console.error('[Canvas Enhancer]', err);
    }
  }

  /* ----------------------------- 样式刷新 ----------------------------- */

  private syncMinimap(canvas: CanvasLike, state: CanvasState): void {
    const enabled = !!this.plugin.settings.enableMinimap;
    if (!enabled) {
      if (state.minimap) {
        try {
          state.minimap.destroy();
        } catch (err) {
          this.reportError(err);
        }
        state.minimap = null;
      }
      return;
    }
    if (state.minimap) return;
    try {
      state.minimap = new CanvasMinimap(this.plugin, canvas);
    } catch (err) {
      state.minimap = null;
      this.reportError(err);
    }
  }

  private syncSearch(canvas: CanvasLike, state: CanvasState): void {
    const enabled = !!this.plugin.settings.enableCanvasSearch;
    if (!enabled) {
      if (state.search) {
        try {
          state.search.destroy();
        } catch (err) {
          this.reportError(err);
        }
        state.search = null;
      }
      return;
    }
    if (state.search) return;
    try {
      state.search = new CanvasSearchPanel(this.plugin, canvas);
    } catch (err) {
      state.search = null;
      this.reportError(err);
    }
  }

  /**
   * Ctrl/Cmd+G 属于白板视图级快捷键。
   * Obsidian 的全局命令（图谱的 graph:open 默认也占用 Mod+G）在窗口根作用域中先于插件
   * 的 window 监听处理，因此必须注册到 Canvas 视图自己的 scope（位于根作用域之前）。
   * 仅在功能启用时注册；关闭功能或卸载/切换视图时立刻注销，原生全局快捷键完全恢复。
   */
  private syncGroupKeyScope(canvas: CanvasLike, state: CanvasState): void {
    const enabled = !!this.plugin.settings.enableQuickGroup;
    const scope = canvas.view?.scope;
    if (!enabled || !scope || typeof scope.register !== 'function') {
      this.unregisterGroupKeyScope(state);
      return;
    }
    if (state.groupKeyHandler && state.groupKeyScope === scope) return;
    this.unregisterGroupKeyScope(state);
    try {
      state.groupKeyScope = scope;
      state.groupKeyHandler = scope.register(['Mod'], 'G', (ev: KeyboardEvent) => {
        if (state.groupKeyScope !== scope) return undefined;
        return this.handleGroupScopeKey(canvas, ev);
      });
    } catch (err) {
      state.groupKeyScope = null;
      state.groupKeyHandler = null;
      this.reportError(err);
    }
  }

  private unregisterGroupKeyScope(state: CanvasState): void {
    if (state.groupKeyScope && state.groupKeyHandler) {
      try {
        state.groupKeyScope.unregister(state.groupKeyHandler);
      } catch {
        /* ignore */
      }
    }
    state.groupKeyScope = null;
    state.groupKeyHandler = null;
  }

  private handleGroupScopeKey(canvas: CanvasLike, ev: KeyboardEvent): false | undefined {
    if (!this.plugin.settings.enableQuickGroup) return undefined;
    if (ev.isComposing || this.isEditableEventTarget(ev.target)) return undefined;
    // 返回 false 会让 Obsidian 的 Keymap 阻止事件继续传到全局图谱快捷键。
    // 长按重复事件同样拦下，但只有第一次按键会创建分组。
    if (ev.repeat) return false;
    this.groupSelection(canvas);
    return false;
  }

  refreshAll(): void {
    this.syncCanvases();
    for (const canvas of Array.from(this.attached)) {
      try {
        this.refreshCanvas(canvas);
      } catch (err) {
        this.reportError(err);
      }
    }
  }

  private applySettingsVars(canvas: CanvasLike): void {
    const s = this.plugin.settings;
    canvas.wrapperEl.style.setProperty('--ce-edge-dim', String(s.edgeHighlightOpacity));
  }

  refreshCanvas(canvas: CanvasLike): void {
    const state = this.states.get(canvas);
    if (!state) return;
    if (this.plugin.settings.enableExtendedZoomOut) {
      const target = this.getZoomTarget(canvas);
      this.setExtendedZoomBypass(canvas, state, needsNativeZoomBypass(target));
    } else if (state.extendedZoomBypass) {
      this.disableExtendedZoom(canvas, state);
    }
    this.syncMinimap(canvas, state);
    this.syncSearch(canvas, state);
    this.syncGroupKeyScope(canvas, state);
    this.applySettingsVars(canvas);

    state.selNodeIds.clear();
    state.selEdgeIds.clear();
    for (const el of canvas.selection) {
      if (isEdge(el)) state.selEdgeIds.add(el.id);
      else if (isNode(el)) state.selNodeIds.add(el.id);
    }

    const settings = this.plugin.settings;
    const highlightOn = settings.enableEdgeHighlight && state.selNodeIds.size > 0;
    canvas.wrapperEl.classList.toggle('ce-edge-highlight', highlightOn);

    for (const node of canvas.nodes.values()) {
      this.applyNode(node);
    }
    for (const edge of canvas.edges.values()) {
      this.applyEdge(edge, state);
    }
    state.minimap?.requestCanvasUpdate();
  }

  applyNode(node: CanvasNodeLike): void {
    const settings = this.plugin.settings;
    if (settings.enableNodeStyles) applyNodeStyle(node);
    else clearNodeStyleAttrs(node);
  }

  applyEdge(edge: CanvasEdgeLike, state?: CanvasState | null): void {
    const st = state ?? this.states.get(edge.canvas) ?? null;
    const settings = this.plugin.settings;
    if (settings.enableEdgeStyles) applyEdgeStyle(edge);
    else clearEdgeStyleAttrs(edge);

    const targets: Array<Element | null | undefined> = [
      edge.lineGroupEl,
      edge.lineEndGroupEl,
      edge.labelElement?.wrapperEl,
    ];
    if (!st) return;
    const highlightOn = settings.enableEdgeHighlight && st.selNodeIds.size > 0;
    const connected =
      highlightOn &&
      (st.selNodeIds.has(edge.from.node.id) || st.selNodeIds.has(edge.to.node.id));
    const selected = st.selEdgeIds.has(edge.id);
    for (const el of targets) {
      if (!el) continue;
      el.classList.toggle('ce-edge-connected', connected);
      el.classList.toggle('ce-edge-selected', selected);
    }
  }

  /* ----------------------------- 选择工具 ----------------------------- */

  selectedNodes(canvas: CanvasLike): CanvasNodeLike[] {
    const out: CanvasNodeLike[] = [];
    for (const el of canvas.selection) if (isNode(el)) out.push(el);
    return out;
  }

  selectedEdges(canvas: CanvasLike): CanvasEdgeLike[] {
    const out: CanvasEdgeLike[] = [];
    for (const el of canvas.selection) if (isEdge(el)) out.push(el);
    return out;
  }

  getActiveCanvas(): CanvasLike | null {
    const view = this.plugin.app.workspace.getMostRecentLeaf()?.view as unknown as
      | CanvasViewLike
      | undefined;
    if (view && typeof view.getViewType === 'function' && view.getViewType() === 'canvas' && view.canvas) {
      return view.canvas;
    }
    return null;
  }

  /**
   * 白板搜索的全局快捷键：Ctrl/Cmd+F 打开并聚焦，F3 / Shift+F3 前后跳转。
   * 返回 true 表示事件已被搜索面板消费，调用方不再执行 Esc 聚焦退出/对齐键序。
   */
  handleSearchShortcut(ev: KeyboardEvent): boolean {
    if (!this.plugin.settings.enableCanvasSearch) return false;
    const canvas = this.getActiveCanvas();
    if (!canvas) return false;
    const search = this.states.get(canvas)?.search;
    if (!search) return false;
    const inPanel = search.containsTarget(ev.target);
    const editable = this.isEditableEventTarget(ev.target);
    const key = ev.key.toLowerCase();
    const mod = ev.ctrlKey || ev.metaKey;
    const consume = (): void => {
      ev.preventDefault();
      ev.stopPropagation();
      if (typeof ev.stopImmediatePropagation === 'function') ev.stopImmediatePropagation();
    };

    if (mod && !ev.altKey && !ev.shiftKey && key === 'f') {
      if (!inPanel && editable) return false;
      consume();
      search.showAndFocus();
      return true;
    }
    if (!search.isOpen()) return false;
    if (!inPanel && editable) return false;

    if (ev.key === 'F3' && !mod && !ev.altKey) {
      consume();
      if (ev.shiftKey) search.previous();
      else search.next();
      return true;
    }
    if (ev.key === 'Escape') {
      consume();
      search.hide();
      return true;
    }
    return false;
  }

  /**
   * Ctrl/Cmd+G 快速分组的 window 层兜底（视图级 scope 不可用时）：
   * 只在白板为活动视图、未编辑文字/输入时接管快捷键。
   * 返回 true 表示事件已消费（即使尚未选择内容，也由插件给出提示，不打开图谱）。
   */
  handleGroupShortcut(ev: KeyboardEvent): boolean {
    if (!this.plugin.settings.enableQuickGroup) return false;
    if (ev.defaultPrevented || ev.isComposing) return false;
    if (!(ev.ctrlKey || ev.metaKey) || ev.altKey || ev.shiftKey) return false;
    if (ev.key.toLowerCase() !== 'g') return false;
    const canvas = this.getActiveCanvas();
    if (!canvas) return false;
    if (this.isEditableEventTarget(ev.target)) return false;

    ev.preventDefault();
    ev.stopPropagation();
    if (typeof ev.stopImmediatePropagation === 'function') ev.stopImmediatePropagation();
    if (ev.repeat) return true;
    this.groupSelection(canvas);
    return true;
  }

  /* ----------------------------- 样式操作 ----------------------------- */

  applyNodeStylePatch(canvas: CanvasLike, nodes: CanvasNodeLike[], patch: NodeStylePatch): void {
    this.ensureAttached(canvas);
    if (canvas.readonly) {
      new Notice('白板处于只读模式，无法修改样式');
      return;
    }
    if (!this.plugin.settings.enableNodeStyles) return;
    const valid = nodes.filter((n) => canvas.nodes.has(n.id));
    if (!valid.length) return;
    setNodeStyle(valid, patch);
    // 应用正圆形时自动把非正方形节点调整为正方形（以原中心为基准）
    if (patch.shape === 'circle') {
      for (const node of valid) {
        if (isGroupNode(node)) continue;
        if (node.width === node.height) continue;
        const side = Math.max(node.width, node.height);
        const cx = node.x + node.width / 2;
        const cy = node.y + node.height / 2;
        if (typeof node.moveAndResize === 'function') {
          node.moveAndResize({
            x: Math.round(cx - side / 2),
            y: Math.round(cy - side / 2),
            width: side,
            height: side,
          });
        }
      }
    }
    canvas.requestSave();
  }

  applyEdgeStylePatch(canvas: CanvasLike, edges: CanvasEdgeLike[], patch: EdgeStylePatch): void {
    this.ensureAttached(canvas);
    if (canvas.readonly) {
      new Notice('白板处于只读模式，无法修改样式');
      return;
    }
    if (!this.plugin.settings.enableEdgeStyles) return;
    const valid = edges.filter((e) => canvas.edges.has(e.id));
    if (!valid.length) return;
    setEdgeStyle(valid, patch);
    canvas.requestSave();
  }

  clearStyles(canvas: CanvasLike): void {
    this.ensureAttached(canvas);
    if (canvas.readonly) {
      new Notice('白板处于只读模式，无法修改样式');
      return;
    }
    const nodes = this.selectedNodes(canvas);
    const edges = this.selectedEdges(canvas);
    if (!nodes.length && !edges.length) return;
    clearNodeEnhancerStyle(nodes);
    clearEdgeEnhancerStyle(edges);
    this.refreshCanvas(canvas);
    canvas.requestSave();
    new Notice('已重置所选元素的增强样式');
  }

  /* ----------------------------- 交互操作 ----------------------------- */

  /**
   * 与原生右键菜单的「创建分组」一致：
   * 取所选内容包围盒的并集，四周各扩 40px，再交给原生 createGroupNode。
   * 原生方法负责生成 id、置底、保存/撤销历史、选中新分组并聚焦标签以直接命名。
   */
  groupSelection(canvas: CanvasLike): boolean {
    this.ensureAttached(canvas);
    if (canvas.readonly) {
      new Notice('白板处于只读模式，无法创建分组');
      return false;
    }
    const selection = Array.from(canvas.selection);
    if (!selection.length) {
      new Notice('请先选择要分组的节点');
      return false;
    }

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    let measured = 0;
    for (const el of selection) {
      // 只接受当前画布仍有效的选中项，忽略残留/占位对象。
      if (isNode(el)) {
        if (canvas.nodes.get(el.id) !== el) continue;
      } else if (isEdge(el)) {
        if (canvas.edges.get(el.id) !== el) continue;
      } else {
        continue;
      }
      let box: CanvasBounds | undefined;
      try {
        box = typeof el.getBBox === 'function' ? el.getBBox() : undefined;
      } catch {
        box = undefined;
      }
      if (!box && isNode(el)) {
        box = {
          minX: el.x,
          minY: el.y,
          maxX: el.x + el.width,
          maxY: el.y + el.height,
        };
      }
      if (!box) continue;
      const { minX: x1, minY: y1, maxX: x2, maxY: y2 } = box;
      if (![x1, y1, x2, y2].every((v) => typeof v === 'number' && Number.isFinite(v))) continue;
      minX = Math.min(minX, x1);
      minY = Math.min(minY, y1);
      maxX = Math.max(maxX, x2);
      maxY = Math.max(maxY, y2);
      measured++;
    }
    if (!measured) {
      new Notice('所选内容无法创建分组');
      return false;
    }
    if (typeof canvas.createGroupNode !== 'function') {
      new Notice('当前 Obsidian 版本不支持创建分组');
      return false;
    }

    const padding = 40;
    const rect = {
      x: minX - padding,
      y: minY - padding,
      width: maxX - minX + padding * 2,
      height: maxY - minY + padding * 2,
    };
    try {
      const group = canvas.createGroupNode({ pos: rect, size: rect });
      if (!group) {
        new Notice('创建分组失败');
        return false;
      }
      return true;
    } catch (err) {
      this.reportError(err);
      new Notice('创建分组失败，请查看控制台');
      return false;
    }
  }

  reverseEdges(canvas: CanvasLike): void {
    this.ensureAttached(canvas);
    if (canvas.readonly) {
      new Notice('白板处于只读模式，无法修改边');
      return;
    }
    const edges = this.selectedEdges(canvas);
    if (!edges.length) {
      new Notice('请先选择一条或多条边');
      return;
    }
    for (const edge of edges) {
      const from = edge.from;
      const to = edge.to;
      // 交换两端节点与连接边，同时保留 fromEnd / toEnd（这样箭头会镜像到另一端）
      const data = edge.getData();
      edge.setData({
        ...data,
        fromNode: to.node.id,
        fromSide: to.side,
        toNode: from.node.id,
        toSide: from.side,
      });
      this.applyEdge(edge);
    }
    canvas.requestFrame();
    canvas.requestSave();
    new Notice(`已翻转 ${edges.length} 条边的方向`);
  }

  selectConnectedNodes(canvas: CanvasLike): void {
    this.ensureAttached(canvas);
    const selection = canvas.selection;
    const startNodes = new Set<CanvasNodeLike>();
    const selNodes = this.selectedNodes(canvas);
    if (selNodes.length) {
      for (const n of selNodes) startNodes.add(n);
    } else {
      for (const e of this.selectedEdges(canvas)) {
        startNodes.add(e.from.node);
        startNodes.add(e.to.node);
      }
    }
    if (!startNodes.size) {
      new Notice('请先选择节点或边');
      return;
    }
    const additions = new Set<CanvasNodeLike>();
    for (const edge of canvas.edges.values()) {
      const from = edge.from.node;
      const to = edge.to.node;
      if (startNodes.has(from) && !selection.has(to)) additions.add(to);
      if (startNodes.has(to) && !selection.has(from)) additions.add(from);
    }
    if (!additions.size) {
      new Notice('没有其他相连节点');
      return;
    }
    canvas.updateSelection(() => {
      for (const node of additions) selection.add(node);
    });
    new Notice(`已添加 ${additions.size} 个相连节点`);
  }

  tidySelection(canvas: CanvasLike): void {
    this.ensureAttached(canvas);
    if (canvas.readonly) {
      new Notice('白板处于只读模式，无法移动节点');
      return;
    }
    const allSelected = this.selectedNodes(canvas);
    const nodes = allSelected.filter((n) => !isGroupNode(n));
    if (nodes.length < 2) {
      new Notice('请选择至少两个非分组节点');
      return;
    }
    const settings = this.plugin.settings;
    const gap = Math.max(0, settings.tidyGap);
    const colsAuto = Math.ceil(Math.sqrt(nodes.length));
    const cols =
      settings.tidyColumns > 0 ? Math.min(settings.tidyColumns, nodes.length) : colsAuto;

    const minX = Math.min(...nodes.map((n) => n.x));
    const minY = Math.min(...nodes.map((n) => n.y));
    const cellW = Math.max(...nodes.map((n) => n.width));
    const cellH = Math.max(...nodes.map((n) => n.height));
    const sorted = [...nodes].sort((a, b) => a.y - b.y || a.x - b.x);

    sorted.forEach((node, index) => {
      const col = index % cols;
      const row = Math.floor(index / cols);
      const x = Math.round(minX + col * (cellW + gap));
      const y = Math.round(minY + row * (cellH + gap));
      if (node.x !== x || node.y !== y) node.moveTo({ x, y });
    });
    canvas.requestSave();
    new Notice(`已按 ${cols} 列网格排列 ${nodes.length} 个节点`);
  }
}
