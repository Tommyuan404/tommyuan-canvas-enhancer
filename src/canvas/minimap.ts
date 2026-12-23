/**
 * 白板右下角的可折叠小地图。
 *
 * 行为与数据结构参考 Canvas Plus（MIT License）：
 * https://github.com/jsmorabito/obsidian-canvas-plus
 * Copyright (c) 2026 John Morabito
 * 完整的第三方许可说明见仓库根目录的 THIRD_PARTY_NOTICES.md。
 *
 * 这里仅保留 Canvas Enhancer 所需的缩略图、视野框与点击/拖动导航；
 * 节点颜色、分组、选中高亮均读取原生 Canvas 的当前状态，不写入 .canvas 文件。
 */
import { EventRef, setIcon } from 'obsidian';
import type CanvasEnhancerPlugin from '../main';
import {
  CanvasBounds,
  CanvasLike,
  CanvasNodeLike,
  isGroupNode,
} from '../types';

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** 画布坐标 → 小地图像素：map = canvas * scale + dx / dy。 */
interface MapTransform {
  scale: number;
  dx: number;
  dy: number;
}

interface Palette {
  node: string;
  accent: string;
  /** 原生 Canvas 的六种预设色，节点里存的是 '1'…'6'。 */
  colors: Record<string, string>;
  supportsColor: (css: string) => boolean;
}

/** 搜索结果在小地图上的只读概览标记（由 CanvasSearchPanel 提供）。 */
export interface MinimapSearchMarker {
  kind: 'box' | 'point';
  /** box：节点左上角；point：命中标签中心。均为画布坐标。 */
  x: number;
  y: number;
  width: number;
  height: number;
  /** 该元素内命中的处数，用于角标。 */
  count: number;
  active: boolean;
}

interface MiniNode {
  node: CanvasNodeLike;
  box: Box;
  color: string;
  group: boolean;
  selected: boolean;
}

const OPEN_KEY = 'tommyuan-canvas-enhancer-minimap-open';
const PAD_PX = 8;
const DRAW_INTERVAL_MS = 50;
/** 极小的节点在缩略图上至少保留一个可见小点。 */
const MIN_NODE_PX = 2;
const validColors = new Map<string, boolean>();

/** 把 Observable 的原生事件与 Canvas 内部对象封装在一个视图级实例中。 */
export class CanvasMinimap {
  private el: HTMLElement;
  private showBtn: HTMLElement;
  private mapEl: HTMLCanvasElement;
  /** 只用于让浏览器把 CSS 颜色变量解析成 Canvas 2D 能用的颜色字符串。 */
  private probe: HTMLElement;
  private open: boolean;
  /** 搜索期间临时展开小地图；不修改用户记住的展开/收起偏好。 */
  private searchReveal = false;
  private searchMarkers: MinimapSearchMarker[] = [];
  private searchMarkerKey = '';
  private destroyed = false;
  private palette: Palette | null = null;
  /** 当前帧实际绘制的映射；用于把指针位置换算成画布坐标。 */
  private transform: MapTransform | null = null;
  /** 拖动期间冻结映射，避免地图在指针下面不断重新缩放。 */
  private frozen: MapTransform | null = null;
  private drawTimer = 0;
  private frameRequest = 0;
  /** 节点图层缓存：仅移动视野框时无需重画全部节点。 */
  private layer: { el: HTMLCanvasElement; key: string } | null = null;
  private lastDraw = 0;
  private endDrag: (() => void) | null = null;
  private resizeObserver: ResizeObserver;
  private cssRef: EventRef;

  constructor(
    private plugin: CanvasEnhancerPlugin,
    private canvas: CanvasLike,
  ) {
    const contentEl = canvas.view?.contentEl;
    if (!contentEl) throw new Error('Canvas view contentEl is unavailable');
    // 清理旧版本/异常中断可能遗留的悬浮层，保证重载或重新启用后只有一份小地图。
    contentEl
      .querySelectorAll(':scope > .ce-minimap, :scope > .ce-minimap-show')
      .forEach((el) => el.remove());
    contentEl.classList.remove('ce-minimap-open');

    this.open = this.loadOpenState();
    this.el = contentEl.createDiv({ cls: 'ce-minimap' });
    this.mapEl = this.el.createEl('canvas', {
      cls: 'ce-minimap-map',
      attr: { 'aria-label': '白板小地图' },
    });
    this.probe = this.el.createDiv({ cls: 'ce-minimap-probe', attr: { 'aria-hidden': 'true' } });

    const hide = this.el.createEl('button', {
      cls: 'clickable-icon ce-minimap-hide',
      attr: {
        type: 'button',
        'aria-label': '收起小地图',
        'data-tooltip-position': 'top',
      },
    });
    setIcon(hide, 'minimize-2');
    hide.addEventListener('click', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      this.setOpen(false);
    });

    this.mapEl.addEventListener('pointerdown', (ev) => this.onPointerDown(ev));
    this.shieldFromCanvas(this.el);

    this.showBtn = this.createShowButton(contentEl);

    this.resizeObserver = new ResizeObserver(() => this.draw());
    this.resizeObserver.observe(this.mapEl);

    // 主题/配色变化时丢弃调色板缓存与节点图层缓存。
    this.cssRef = this.plugin.app.workspace.on('css-change', () => {
      if (this.destroyed) return;
      this.palette = null;
      this.layer = null;
      this.draw();
    });

    this.applyOpenState();
  }

  private get win(): Window {
    return this.el.ownerDocument.defaultView ?? window;
  }

  private get doc(): Document {
    return this.el.ownerDocument;
  }

  private loadOpenState(): boolean {
    try {
      const stored = this.plugin.app.loadLocalStorage(OPEN_KEY) as string | null;
      if (stored === 'closed') return false;
    } catch {
      /* 本地存储不可用时使用默认展开 */
    }
    return true;
  }

  private saveOpenState(open: boolean): void {
    try {
      this.plugin.app.saveLocalStorage(OPEN_KEY, open ? 'open' : 'closed');
    } catch {
      /* 仅影响下次打开时的展开状态，不影响当前使用 */
    }
  }

  private createShowButton(parent: HTMLElement): HTMLElement {
    const group = parent.createDiv({ cls: 'canvas-control-group ce-minimap-show' });
    const item = group.createDiv({
      cls: 'canvas-control-item',
      attr: {
        role: 'button',
        tabindex: '0',
        'aria-label': '展开小地图',
        'aria-expanded': 'false',
        'data-tooltip-position': 'right',
      },
    });
    setIcon(item, 'map');
    const open = (ev?: Event): void => {
      ev?.preventDefault();
      ev?.stopPropagation();
      this.setOpen(true);
    };
    item.addEventListener('click', open);
    item.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter' || ev.key === ' ') open(ev);
    });
    this.shieldFromCanvas(group);
    return group;
  }

  /** 阻止小地图上的指针/滚轮事件穿透到下面的原生画布。 */
  private shieldFromCanvas(el: HTMLElement): void {
    for (const type of ['pointerdown', 'wheel'] as const) {
      el.addEventListener(type, (ev) => ev.stopPropagation());
    }
  }

  destroy(): void {
    if (this.destroyed) return;
    this.endDrag?.();
    this.destroyed = true;
    if (this.drawTimer) this.win.clearTimeout(this.drawTimer);
    if (this.frameRequest) this.win.cancelAnimationFrame(this.frameRequest);
    this.drawTimer = 0;
    this.frameRequest = 0;
    this.resizeObserver.disconnect();
    try {
      this.plugin.app.workspace.offref(this.cssRef);
    } catch {
      /* ignore */
    }
    this.canvas.view?.contentEl?.classList.remove('ce-minimap-open');
    this.el.remove();
    this.showBtn.remove();
    this.layer = null;
  }

  private setOpen(open: boolean): void {
    if (this.destroyed) return;
    this.open = open;
    // 用户主动操作地图显隐时，以用户选择为准。
    this.searchReveal = false;
    this.saveOpenState(open);
    this.applyOpenState();
  }

  private isVisible(): boolean {
    return this.open || this.searchReveal;
  }

  /**
   * 搜索时在地图上显示所有命中位置。
   *
   * 标记只存在内存中；传入空数组即可恢复普通小地图。如果用户原本把小地图
   * 折叠或靠搜索临时展开，搜索清除后会回到原来的显隐状态。
   */
  setSearchMarkers(markers: MinimapSearchMarker[]): void {
    if (this.destroyed) return;
    const clean = markers
      .filter((m) =>
        [m.x, m.y, m.width, m.height, m.count].every((v) => typeof v === 'number' && Number.isFinite(v)),
      )
      .map((m) => ({
        kind: m.kind,
        x: m.x,
        y: m.y,
        width: m.width,
        height: m.height,
        count: Math.max(1, Math.round(m.count)),
        active: !!m.active,
      }));
    const key = JSON.stringify(clean);
    if (key === this.searchMarkerKey) return;
    this.searchMarkerKey = key;
    this.searchMarkers = clean;
    const hasMarkers = clean.length > 0;
    const wasVisible = this.isVisible();
    this.searchReveal = hasMarkers;
    const visible = this.isVisible();
    const total = clean.reduce((sum, m) => sum + m.count, 0);
    this.mapEl.setAttribute(
      'aria-label',
      hasMarkers ? `白板小地图：标出 ${total} 处搜索匹配` : '白板小地图',
    );
    if (visible !== wasVisible) this.applyOpenState();
    else if (visible) this.requestCanvasUpdate();
  }

  private applyOpenState(): void {
    const visible = this.isVisible();
    this.el.toggle(visible);
    this.showBtn.toggle(!visible);
    this.showBtn
      .querySelector<HTMLElement>('.canvas-control-item')
      ?.setAttribute('aria-expanded', String(visible));
    this.canvas.view?.contentEl?.classList.toggle('ce-minimap-open', visible);
    if (visible) this.requestCanvasUpdate();
    this.draw();
  }

  /** 供 CanvasManager 在原生 requestFrame 或选择变化后调用。 */
  requestCanvasUpdate(): void {
    if (!this.isVisible() || this.destroyed || this.frameRequest) return;
    this.frameRequest = this.win.requestAnimationFrame(() => {
      this.frameRequest = 0;
      if (this.isVisible() && !this.destroyed) this.drawSoon();
    });
  }

  private drawSoon(): void {
    if (this.drawTimer) return;
    const wait = DRAW_INTERVAL_MS - (Date.now() - this.lastDraw);
    if (wait <= 0) {
      this.draw();
      return;
    }
    this.drawTimer = this.win.setTimeout(() => {
      this.drawTimer = 0;
      if (!this.destroyed && this.isVisible()) this.draw();
    }, wait);
  }

  /**
   * 从主题的 CSS 变量解析颜色。Canvas 2D 不直接理解 var(...)，
   * 所以先赋给隐藏探针元素，再读取其计算后的颜色。
   */
  private readPalette(): Palette {
    const win = this.win;
    const style = win.getComputedStyle(this.el);
    const raw = (name: string): string => style.getPropertyValue(name).trim();
    const cssApi = (win as unknown as { CSS?: typeof CSS }).CSS ?? CSS;
    const supportsColor = (css: string): boolean => {
      try {
        if (!css) return false;
        return cssApi && typeof cssApi.supports === 'function'
          ? !!cssApi.supports('color', css)
          : false;
      } catch {
        return false;
      }
    };
    const resolve = (css: string): string | null => {
      if (!supportsColor(css)) return null;
      this.probe.style.color = css;
      return win.getComputedStyle(this.probe).color;
    };
    const node = resolve(raw('--text-faint')) ?? resolve(raw('--text-muted')) ?? 'gray';
    const accent = resolve(raw('--interactive-accent')) ?? resolve(raw('--color-accent')) ?? node;
    const colors: Record<string, string> = {};
    for (let i = 1; i <= 6; i++) {
      const value = raw(`--canvas-color-${i}`);
      colors[String(i)] = resolve(`rgb(${value})`) ?? resolve(value) ?? node;
    }
    return { node, accent, colors, supportsColor };
  }

  private nodeColor(node: CanvasNodeLike, palette: Palette): string {
    let color: unknown = node.color;
    if (typeof color !== 'string' || color === '') {
      try {
        color = node.getData?.()?.color;
      } catch {
        color = undefined;
      }
    }
    if (typeof color !== 'string' || color === '') return palette.node;
    const preset = palette.colors[color];
    if (preset) return preset;
    let valid = validColors.get(color);
    if (valid === undefined) {
      valid = palette.supportsColor(color);
      validColors.set(color, valid);
    }
    return valid ? color : palette.node;
  }

  private collectNodes(palette: Palette): MiniNode[] {
    const canvas = this.canvas;
    const selection = canvas.selection ?? new Set<object>();
    const items: MiniNode[] = [];
    for (const node of canvas.nodes?.values() ?? []) {
      const { x, y, width, height } = node;
      if (![x, y, width, height].every((v) => typeof v === 'number' && Number.isFinite(v))) continue;
      if (width < 0 || height < 0) continue;
      let group = isGroupNode(node);
      if (!group) {
        try {
          group = node.getData?.()?.type === 'group';
        } catch {
          /* 使用已有的 DOM 判定 */
        }
      }
      items.push({
        node,
        box: { x, y, width, height },
        color: this.nodeColor(node, palette),
        group,
        selected: selection.has(node),
      });
    }
    // 分组先画，组内卡片覆盖其上，与白板里的视觉层次一致。
    items.sort((a, b) => Number(b.group) - Number(a.group));
    return items;
  }

  private draw(): void {
    this.lastDraw = Date.now();
    const canvas = this.canvas;
    if (!this.isVisible() || this.destroyed || !canvas || !this.el.isConnected) return;
    const width = this.mapEl.clientWidth;
    const height = this.mapEl.clientHeight;
    if (width <= 0 || height <= 0) return;

    const ratio = this.win.devicePixelRatio || 1;
    const pixelWidth = Math.round(width * ratio);
    const pixelHeight = Math.round(height * ratio);
    if (this.mapEl.width !== pixelWidth || this.mapEl.height !== pixelHeight) {
      this.mapEl.width = pixelWidth;
      this.mapEl.height = pixelHeight;
    }

    const ctx = this.mapEl.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.imageSmoothingEnabled = true;

    const viewport = this.readViewport();
    const bounds = this.mapBounds(canvas, viewport);
    if (!bounds) return;

    const t = this.frozen ?? this.fitTransform(bounds, width, height, PAD_PX);
    this.transform = t;
    this.palette ??= this.readPalette();
    const palette = this.palette;
    const items = this.collectNodes(palette);

    const w = this.mapEl.width;
    const h = this.mapEl.height;
    const key = this.layerKey(items, t, w, h);
    if (!this.layer || this.layer.key !== key || this.layer.el.width !== w || this.layer.el.height !== h) {
      const layerEl = this.layer?.el ?? this.doc.createElement('canvas');
      // 给 width/height 赋值会同时重置位图与上下文状态，相当于清空旧图层。
      layerEl.width = w;
      layerEl.height = h;
      const layerCtx = layerEl.getContext('2d');
      if (!layerCtx) return;
      layerCtx.setTransform(ratio, 0, 0, ratio, 0, 0);
      this.drawNodes(layerCtx, items, t, palette);
      this.layer = { el: layerEl, key };
    }

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.drawImage(this.layer.el, 0, 0);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    this.drawViewport(ctx, t, palette, viewport);
    this.drawSearchMarkers(ctx, t);
  }

  private mapBounds(canvas: CanvasLike, viewport: CanvasBounds | null): CanvasBounds | null {
    let out: CanvasBounds | null = viewport && this.validBounds(viewport) ? { ...viewport } : null;
    for (const node of canvas.nodes?.values() ?? []) {
      const { x, y, width, height } = node;
      if (![x, y, width, height].every((v) => typeof v === 'number' && Number.isFinite(v))) continue;
      if (width < 0 || height < 0) continue;
      out = out
        ? {
            minX: Math.min(out.minX, x),
            minY: Math.min(out.minY, y),
            maxX: Math.max(out.maxX, x + width),
            maxY: Math.max(out.maxY, y + height),
          }
        : { minX: x, minY: y, maxX: x + width, maxY: y + height };
    }
    return out;
  }

  private validBounds(b: CanvasBounds): boolean {
    return [b.minX, b.minY, b.maxX, b.maxY].every((v) => typeof v === 'number' && Number.isFinite(v));
  }

  /**
   * 新标签页刚创建时，Obsidian 可能先渲染一次菜单，此时白板视口尚未初始化，
   * 原生的 getViewportBBox() 会抛错。小地图只把这一帧当作“暂无视野框”，
   * 待原生帧回调到来后再正常绘制；拖动时若仍取不到视野则按框外点击处理。
   */
  private readViewport(): CanvasBounds | null {
    try {
      const viewport = this.canvas.getViewportBBox?.();
      return viewport && this.validBounds(viewport) ? viewport : null;
    } catch {
      return null;
    }
  }

  /** 把全部节点与当前视野一起装进小地图并居中，返回坐标映射。 */
  private fitTransform(bounds: CanvasBounds, width: number, height: number, pad: number): MapTransform {
    const bw = Math.max(1, bounds.maxX - bounds.minX);
    const bh = Math.max(1, bounds.maxY - bounds.minY);
    const availableW = Math.max(1, width - 2 * pad);
    const availableH = Math.max(1, height - 2 * pad);
    const scale = Math.min(availableW / bw, availableH / bh);
    return {
      scale,
      dx: (width - bw * scale) / 2 - bounds.minX * scale,
      dy: (height - bh * scale) / 2 - bounds.minY * scale,
    };
  }

  private layerKey(items: MiniNode[], t: MapTransform, w: number, h: number): string {
    const parts: Array<string | number> = [w, h, t.scale, t.dx, t.dy];
    for (const { box, color, group, selected } of items) {
      parts.push(box.x, box.y, box.width, box.height, color, group ? 1 : 0, selected ? 1 : 0);
    }
    return parts.join('|');
  }

  /** 只画节点层；ctx 已按照设备像素比缩放。 */
  private drawNodes(ctx: CanvasRenderingContext2D, items: MiniNode[], t: MapTransform, palette: Palette): void {
    ctx.lineWidth = 1;
    for (const { box, color, group, selected } of items) {
      const x = box.x * t.scale + t.dx;
      const y = box.y * t.scale + t.dy;
      const w = Math.max(MIN_NODE_PX, box.width * t.scale);
      const h = Math.max(MIN_NODE_PX, box.height * t.scale);
      ctx.fillStyle = color;
      ctx.strokeStyle = selected ? palette.accent : color;
      if (group) {
        ctx.globalAlpha = 0.12;
        ctx.fillRect(x, y, w, h);
        ctx.globalAlpha = 0.6;
        ctx.strokeRect(x + 0.5, y + 0.5, Math.max(0, w - 1), Math.max(0, h - 1));
      } else {
        ctx.globalAlpha = 0.55;
        ctx.fillRect(x, y, w, h);
      }
      if (selected) {
        ctx.globalAlpha = 1;
        ctx.strokeStyle = palette.accent;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x - 0.5, y - 0.5, w + 1, h + 1);
        ctx.lineWidth = 1;
      }
    }
    ctx.globalAlpha = 1;
  }

  /** 画当前视口对应的半透明强调框。 */
  private drawViewport(
    ctx: CanvasRenderingContext2D,
    t: MapTransform,
    palette: Palette,
    viewport: CanvasBounds | null,
  ): void {
    if (viewport && this.validBounds(viewport)) {
      const x = viewport.minX * t.scale + t.dx;
      const y = viewport.minY * t.scale + t.dy;
      const w = Math.max(1, (viewport.maxX - viewport.minX) * t.scale);
      const h = Math.max(1, (viewport.maxY - viewport.minY) * t.scale);
      ctx.fillStyle = palette.accent;
      ctx.strokeStyle = palette.accent;
      ctx.globalAlpha = 0.1;
      ctx.fillRect(x, y, w, h);
      ctx.globalAlpha = 1;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x, y, w, h);
    }
    ctx.globalAlpha = 1;
  }

  private markerBadgeRadius(ctx: CanvasRenderingContext2D, label: string): number {
    ctx.font = '600 9px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    return Math.max(6.2, (ctx.measureText(label).width + 5) / 2);
  }

  private drawMarkerBadge(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    label: string,
    color: string,
    halo: string,
    mapWidth: number,
    mapHeight: number,
  ): void {
    const radius = this.markerBadgeRadius(ctx, label);
    const x = Math.max(radius + 1, Math.min(mapWidth - radius - 1, cx));
    const y = Math.max(radius + 1, Math.min(mapHeight - radius - 1, cy));
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(x, y, radius + 1.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff7f8';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x, y + 0.3);
  }

  /**
   * 搜索概览层：在所有命中元素上画高对比度的红色框/点，当前项用更粗、更亮的红。
   * 该层不进入节点图层缓存，因此输入时标记可以即时增减，而无需重画节点层。
   */
  private drawSearchMarkers(ctx: CanvasRenderingContext2D, t: MapTransform): void {
    if (!this.searchMarkers.length) return;
    const mapWidth = this.mapEl.clientWidth;
    const mapHeight = this.mapEl.clientHeight;
    const halo = 'rgba(24, 8, 12, 0.9)';
    const idle = '#fb464c';
    const active = '#ff1744';
    ctx.save();
    ctx.globalAlpha = 1;
    ctx.lineJoin = 'round';

    // 命中较少的节点先画，当前项最后画，避免被其他标记遮住。
    const ordered = [...this.searchMarkers].sort((a, b) => Number(a.active) - Number(b.active));
    for (const marker of ordered) {
      const color = marker.active ? active : idle;
      if (marker.kind === 'box') {
        const x = marker.x * t.scale + t.dx;
        const y = marker.y * t.scale + t.dy;
        const w = Math.max(MIN_NODE_PX, marker.width * t.scale);
        const h = Math.max(MIN_NODE_PX, marker.height * t.scale);
        const pad = marker.active ? 3 : 2.4;
        const rx = x - pad;
        const ry = y - pad;
        const rw = Math.max(4, w + pad * 2);
        const rh = Math.max(4, h + pad * 2);
        ctx.fillStyle = marker.active ? 'rgba(255, 23, 68, 0.32)' : 'rgba(251, 70, 76, 0.18)';
        ctx.fillRect(rx, ry, rw, rh);
        ctx.strokeStyle = halo;
        ctx.lineWidth = marker.active ? 4.8 : 3.8;
        ctx.strokeRect(rx, ry, rw, rh);
        ctx.strokeStyle = color;
        ctx.lineWidth = marker.active ? 2.4 : 1.6;
        ctx.strokeRect(rx, ry, rw, rh);
        if (marker.count > 1) {
          const label = marker.count > 99 ? '99+' : String(marker.count);
          this.drawMarkerBadge(ctx, rx + rw - 1, ry + 1, label, color, halo, mapWidth, mapHeight);
        }
      } else {
        const x = marker.x * t.scale + t.dx;
        const y = marker.y * t.scale + t.dy;
        const radius = marker.active ? 4.5 : 3.7;
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(x, y, radius + 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();
        if (marker.count > 1) {
          const label = marker.count > 99 ? '99+' : String(marker.count);
          this.drawMarkerBadge(ctx, x + 8, y - 8, label, color, halo, mapWidth, mapHeight);
        }
      }
    }
    ctx.restore();
  }

  private pointAt(ev: PointerEvent, t: MapTransform): { x: number; y: number } {
    const rect = this.mapEl.getBoundingClientRect();
    return {
      x: (ev.clientX - rect.left - t.dx) / t.scale,
      y: (ev.clientY - rect.top - t.dy) / t.scale,
    };
  }

  /**
   * 点击/拖动导航：
   * - 按在视野框内：以按住点为抓取点拖动视野框；
   * - 按在框外：把按住点对应的画布位置移到屏幕中央并继续拖动；
   * - 拖动时冻结比例，保证指针下的地图内容不漂移。
   */
  private onPointerDown(e: PointerEvent): void {
    const canvas = this.canvas;
    if (this.destroyed || e.button !== 0 || typeof canvas.panTo !== 'function') return;
    if (!this.transform) this.draw();
    const t = this.transform;
    if (!t) return;
    e.preventDefault();
    e.stopPropagation();
    this.endDrag?.();

    const at = this.pointAt(e, t);
    const vp = this.readViewport();
    const inside = !!vp && at.x >= vp.minX && at.x <= vp.maxX && at.y >= vp.minY && at.y <= vp.maxY;
    // 抓住视野框内某点时，保持该点在框内的相对位置不变。
    const offset =
      inside && vp
        ? { x: (vp.minX + vp.maxX) / 2 - at.x, y: (vp.minY + vp.maxY) / 2 - at.y }
        : { x: 0, y: 0 };

    const pan = (ev: PointerEvent): void => {
      if (this.destroyed) return;
      const p = this.pointAt(ev, t);
      canvas.panTo?.(p.x + offset.x, p.y + offset.y);
    };

    this.frozen = t;
    this.mapEl.classList.add('is-dragging');
    pan(e);

    const doc = this.doc;
    const stopTracking = this.trackPointer(doc, e.pointerId, {
      move: pan,
      up: () => end(),
      cancel: () => end(),
    });
    const end = (): void => {
      stopTracking();
      if (this.endDrag === end) this.endDrag = null;
      this.frozen = null;
      this.mapEl.classList.remove('is-dragging');
      if (!this.destroyed) this.draw();
    };
    this.endDrag = end;
  }

  /** 在文档捕获阶段追踪同一指针，直到释放/取消；其他手指或触控笔事件不会干扰。 */
  private trackPointer(
    doc: Document,
    pointerId: number,
    session: { move?: (ev: PointerEvent) => void; up: () => void; cancel: () => void },
  ): () => void {
    const own = (fn: (ev: PointerEvent) => void) => (ev: PointerEvent): void => {
      if (ev.pointerId === pointerId) fn(ev);
    };
    const move = own((ev) => session.move?.(ev));
    const up = own(() => session.up());
    const cancel = own(() => session.cancel());
    doc.addEventListener('pointermove', move, true);
    doc.addEventListener('pointerup', up, true);
    doc.addEventListener('pointercancel', cancel, true);
    return () => {
      doc.removeEventListener('pointermove', move, true);
      doc.removeEventListener('pointerup', up, true);
      doc.removeEventListener('pointercancel', cancel, true);
    };
  }
}
