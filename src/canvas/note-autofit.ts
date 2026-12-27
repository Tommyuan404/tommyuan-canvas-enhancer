import type { TFile } from 'obsidian';
import { CanvasLike, CanvasNodeLike } from '../types';

/** Obsidian 未提供 --file-line-width 时的编辑器默认可读行宽（px）。 */
export const FALLBACK_OBSIDIAN_LINE_WIDTH = 700;
/**
 * 编辑器行宽 → Canvas 笔记卡片外框宽度的固定差值。
 * 当前 Obsidian：限制行宽 700px 时，Canvas 中与真正笔记换行一致的卡片外框为 753px。
 */
export const NOTE_CARD_WIDTH_OVER_LINE_WIDTH = 53;
/** 极长单行 / 巨表的保护上限；正常编辑器行宽（约 700–1000px）远低于它。 */
export const MAX_AUTO_FIT_NOTE_WIDTH = 12000;
const MAX_AUTO_FIT_NOTE_HEIGHT = 50000;
export const MIN_AUTO_FIT_NOTE_HEIGHT = 80;
const HEIGHT_SAFETY_ALLOWANCE = 3;
const FALLBACK_FILE_NODE_SIZE = { width: 400, height: 400 };
const LOADED_PREVIEW_TIMEOUT_MS = 4500;
const REFLOW_TIMEOUT_MS = 1400;
/** 保存到 Canvas 节点 unknownData 的标记：该笔记卡片按此编辑器行宽约束正文列。 */
export const READABLE_NOTE_WIDTH_DATA_KEY = 'ceNoteEditorLineWidth';
const READABLE_NOTE_WIDTH_CLASS = 'ce-note-editor-line-width';
const READABLE_NOTE_WIDTH_CSS_VAR = '--ce-note-editor-line-width';

export function isMarkdownNoteFile(file: TFile | null | undefined): boolean {
  if (!file) return false;
  return (file.extension || '').toLowerCase() === 'md' || /\.md$/i.test(file.path || '');
}

/** 读取 Obsidian 设置页「编辑器 → 限制行宽」对应的 --file-line-width（px）。 */
export function parseObsidianLineWidth(value: string | number | null | undefined): number {
  if (typeof value === 'number') {
    return Number.isFinite(value) && value > 0 ? value : FALLBACK_OBSIDIAN_LINE_WIDTH;
  }
  if (typeof value === 'string') {
    const match = /(-?\d+(?:\.\d+)?)\s*px/i.exec(value);
    if (match) {
      const parsed = Number.parseFloat(match[1]);
      if (Number.isFinite(parsed) && parsed > 0) return parsed;
    }
  }
  return FALLBACK_OBSIDIAN_LINE_WIDTH;
}

/**
 * 以 Obsidian 编辑器的限制行宽为唯一宽度标准，换算 Canvas 笔记卡片外框宽度。
 * 不再使用 max-content 之类的内容固有宽度：卡片正文必须按真实笔记的栏宽换行，
 * 所以同一限制行宽下所有新笔记使用同一卡片宽度，换行位置才与真正 Obsidian 笔记一致。
 */
export function computeReadableNoteCardWidth(
  lineWidth: string | number | null | undefined,
  baseWidth: number,
): number {
  const editorLineWidth = parseObsidianLineWidth(lineWidth);
  const base =
    Number.isFinite(baseWidth) && baseWidth > 0 ? baseWidth : FALLBACK_FILE_NODE_SIZE.width;
  return Math.min(
    MAX_AUTO_FIT_NOTE_WIDTH,
    Math.max(base, Math.ceil(editorLineWidth + NOTE_CARD_WIDTH_OVER_LINE_WIDTH)),
  );
}

/** 在该真实栏宽下 Preview 的完整滚动高度 → 新节点高度（含少量取整余量）。 */
export function computeAutoFitNoteHeight(fullScrollHeight: number): number | null {
  if (!Number.isFinite(fullScrollHeight) || fullScrollHeight <= 0) return null;
  return Math.min(
    MAX_AUTO_FIT_NOTE_HEIGHT,
    Math.max(MIN_AUTO_FIT_NOTE_HEIGHT, Math.ceil(fullScrollHeight + HEIGHT_SAFETY_ALLOWANCE)),
  );
}

/**
 * 节点重载 / 重新渲染时恢复正文列约束：
 * 外框仍保持自动适配后的宽度（700px 行宽 → 753px 卡片），但内部 sizer 固定为真正编辑器的
 * 限制行宽，居中排版，从而换行位置与在 Obsidian 中打开该笔记完全一致。
 */
export function applyStoredReadableNoteWidth(node: CanvasNodeLike): void {
  const el = node.nodeEl;
  if (!el) return;
  const stored = node.unknownData?.[READABLE_NOTE_WIDTH_DATA_KEY];
  const width = typeof stored === 'number' && Number.isFinite(stored) && stored > 0 ? stored : null;
  if (width === null) {
    el.classList.remove(READABLE_NOTE_WIDTH_CLASS);
    el.setCssProps?.({ [READABLE_NOTE_WIDTH_CSS_VAR]: '' });
    return;
  }
  el.classList.add(READABLE_NOTE_WIDTH_CLASS);
  el.setCssProps?.({ [READABLE_NOTE_WIDTH_CSS_VAR]: `${width}px` });
}

/**
 * 「添加笔记」拖入 / 新建 Markdown 笔记节点后的全貌适配器。
 *
 * 宽度标准：Obsidian 设置页编辑器的限制行宽（当前为 --file-line-width: 700px）。
 * 1. 等原生 Markdown 预览渲染完成，读取 Canvas 实际继承的限制行宽。
 * 2. 按真实笔记的栏宽换算卡片外框宽度并真实 resize 新节点，让 Obsidian 按这个宽度重新排版。
 *    实测限制行宽 700px → 节点外框 753px，与参考画布「现在需要你修改成这样」的 753px 一致。
 * 3. 读取该宽度下 Preview 的完整 scrollHeight。更新后的《备忘录》完整内容高 3917px，
 *    加 3px 取整余量 → 节点高 3920px，与参考目标 753×3920 完全一致。
 * 4. 若异步媒体/字体使内容高度继续明显增加，再校正一次节点高度。
 */
export class CanvasNoteAutoFit {
  private readonly canvas: CanvasLike;
  private readonly win: Window;
  private readonly isEnabled: () => boolean;
  private readonly onError?: (err: unknown) => void;
  private readonly scheduled = new WeakSet<CanvasNodeLike>();
  private epoch = 0;
  private disposed = false;

  constructor(canvas: CanvasLike, isEnabled: () => boolean, onError?: (err: unknown) => void) {
    this.canvas = canvas;
    this.win = canvas.wrapperEl.ownerDocument.defaultView ?? window;
    this.isEnabled = isEnabled;
    this.onError = onError;
  }

  /** 安排一个刚由原生 createFileNode 创建的节点。finalize 总会调用一次，用于最终保存。 */
  schedule(node: CanvasNodeLike, finalize: () => void): void {
    if (this.disposed || !this.isEnabled() || !this.isEligibleNode(node)) {
      finalize();
      return;
    }
    if (this.scheduled.has(node)) {
      finalize();
      return;
    }
    this.scheduled.add(node);
    const epoch = this.epoch;
    void this.fit(node, epoch)
      .catch((err: unknown) => {
        this.onError?.(err);
      })
      .finally(finalize);
  }

  /** 取消尚未完成的测量；已完成节点保持不变，挂起任务在安全检查点退出并由 finalize 保存。 */
  cancelPending(): void {
    this.epoch++;
  }

  destroy(): void {
    this.disposed = true;
    this.epoch++;
  }

  private isEligibleNode(node: CanvasNodeLike): boolean {
    if (!node || !isMarkdownNoteFile(node.file)) return false;
    const defaults = this.canvas.config?.defaultFileNodeDimensions ?? FALLBACK_FILE_NODE_SIZE;
    return (
      Math.abs(node.width - defaults.width) <= 1 &&
      Math.abs(node.height - defaults.height) <= 1
    );
  }

  private isActive(node: CanvasNodeLike, epoch: number): boolean {
    return (
      !this.disposed &&
      epoch === this.epoch &&
      this.isEnabled() &&
      this.canvas.nodes.get(node.id) === node
    );
  }

  private previewOf(node: CanvasNodeLike): HTMLElement | null {
    return node.contentEl?.querySelector<HTMLElement>('.markdown-preview-view') ?? null;
  }

  private readEditorLineWidth(): string {
    return this.win.getComputedStyle(this.canvas.wrapperEl).getPropertyValue('--file-line-width');
  }

  private async fit(node: CanvasNodeLike, epoch: number): Promise<void> {
    const initialWidth = node.width;
    const initialHeight = node.height;
    const initialPreview = await this.waitForLoadedPreview(node, epoch);
    if (!initialPreview || !this.isActive(node, epoch)) return;
    const initialPreviewWidth = initialPreview.clientWidth;
    const editorLineWidth = parseObsidianLineWidth(this.readEditorLineWidth());
    const targetWidth = computeReadableNoteCardWidth(editorLineWidth, initialWidth);
    if (!this.isActive(node, epoch) || node.width !== initialWidth || node.height !== initialHeight) {
      return;
    }

    let styled = false;
    let completed = false;
    try {
      if (targetWidth !== initialWidth) {
        node.moveAndResize?.({
          x: node.x,
          y: node.y,
          width: targetWidth,
          height: initialHeight,
        });
        this.canvas.requestFrame?.();
        const reflowed = await this.waitFor(
          () => {
            const preview = this.previewOf(node);
            return (
              node.width === targetWidth &&
              !!preview &&
              preview.clientWidth > 0 &&
              preview.clientWidth !== initialPreviewWidth
            );
          },
          node,
          epoch,
          REFLOW_TIMEOUT_MS,
        );
        if (!reflowed) return;
      }
      // Obsidian 重新渲染节点时可能重写 nodeEl.className，因此在真实宽度落定后再挂行宽约束。
      this.applyEditorWidthStyle(node, editorLineWidth);
      styled = true;
      const columnReady = await this.waitFor(
        () => {
          const sizer = this.previewOf(node)?.querySelector<HTMLElement>('.markdown-preview-sizer');
          return Math.abs((sizer?.clientWidth ?? 0) - editorLineWidth) <= 1;
        },
        node,
        epoch,
        400,
      );
      if (!columnReady) return;
      if (!this.isActive(node, epoch) || node.width !== targetWidth || node.height !== initialHeight) {
        return;
      }

      const fullHeight = await this.waitForStableScrollHeight(node, epoch, REFLOW_TIMEOUT_MS);
      if (fullHeight === null) return;
      const targetHeight = computeAutoFitNoteHeight(fullHeight);
      if (targetHeight === null) return;
      if (!this.isActive(node, epoch) || node.width !== targetWidth || node.height !== initialHeight) {
        return;
      }

      node.moveAndResize?.({ x: node.x, y: node.y, width: targetWidth, height: targetHeight });
      this.canvas.requestFrame?.();
      // 高度 resize 会触发异步重绘并清除类名；等最终高度的渲染真正落到 DOM 后再套用列宽约束。
      const heightApplied = await this.waitFor(
        () => {
          const preview = this.previewOf(node);
          return (
            node.height === targetHeight &&
            !!preview &&
            preview.clientHeight >= targetHeight - 6
          );
        },
        node,
        epoch,
        900,
      );
      if (!heightApplied) return;
      this.applyEditorWidthStyle(node, editorLineWidth);

      // 带异步媒体 / 字体的笔记若在真实高度落定后内容明显变高，再校正一次；1px 取整波动不追。
      const settledHeight = await this.waitForStableScrollHeight(node, epoch, 500);
      if (settledHeight === null) return;
      const correctedHeight = computeAutoFitNoteHeight(settledHeight);
      if (
        correctedHeight !== null &&
        Math.abs(node.width - targetWidth) <= 1 &&
        Math.abs(node.height - targetHeight) <= 1 &&
        correctedHeight > targetHeight + 1
      ) {
        node.moveAndResize?.({
          x: node.x,
          y: node.y,
          width: targetWidth,
          height: correctedHeight,
        });
        this.canvas.requestFrame?.();
        await this.waitFor(
          () => {
            const preview = this.previewOf(node);
            return (
              node.height === correctedHeight &&
              !!preview &&
              preview.clientHeight >= correctedHeight - 6
            );
          },
          node,
          epoch,
          900,
        );
        this.applyEditorWidthStyle(node, editorLineWidth);
      }
      // 再确认一次列宽约束已生效，随后才写入持久化标记。
      this.applyEditorWidthStyle(node, editorLineWidth);
      // 把行宽标准随节点一起持久化；重开白板或插件重载后由 applyStoredReadableNoteWidth 恢复。
      if (!node.unknownData) node.unknownData = {};
      node.unknownData[READABLE_NOTE_WIDTH_DATA_KEY] = editorLineWidth;
      completed = true;
    } finally {
      if (styled && !completed) this.clearEditorWidthStyle(node);
    }
  }

  private applyEditorWidthStyle(node: CanvasNodeLike, width: number): void {
    const el = node.nodeEl;
    if (!el) return;
    el.classList.add(READABLE_NOTE_WIDTH_CLASS);
    el.setCssProps?.({ [READABLE_NOTE_WIDTH_CSS_VAR]: `${width}px` });
  }

  private clearEditorWidthStyle(node: CanvasNodeLike): void {
    const el = node.nodeEl;
    if (!el) return;
    el.classList.remove(READABLE_NOTE_WIDTH_CLASS);
    el.setCssProps?.({ [READABLE_NOTE_WIDTH_CSS_VAR]: '' });
  }

  private async waitForLoadedPreview(
    node: CanvasNodeLike,
    epoch: number,
  ): Promise<HTMLElement | null> {
    const started = Date.now();
    while (this.isActive(node, epoch) && Date.now() - started <= LOADED_PREVIEW_TIMEOUT_MS) {
      const preview = this.previewOf(node);
      // contentEl 本身就是原生 .canvas-node-content.markdown-embed，加载类直接挂在它上面。
      const embed = node.contentEl?.classList.contains('markdown-embed')
        ? node.contentEl
        : node.contentEl?.querySelector('.canvas-node-content.markdown-embed');
      if (
        preview &&
        preview.isConnected &&
        preview.clientWidth > 0 &&
        preview.scrollHeight > 0 &&
        !!embed &&
        embed.classList.contains('is-loaded')
      ) {
        const stable = await this.sampleStableScrollHeight(node, epoch, 3, 1200);
        if (stable !== null) return this.previewOf(node);
      }
      await this.sleep(32);
    }
    return null;
  }

  private async waitForStableScrollHeight(
    node: CanvasNodeLike,
    epoch: number,
    timeoutMs: number,
  ): Promise<number | null> {
    return this.sampleStableScrollHeight(node, epoch, 2, timeoutMs);
  }

  private async sampleStableScrollHeight(
    node: CanvasNodeLike,
    epoch: number,
    requiredSamples: number,
    timeoutMs: number,
  ): Promise<number | null> {
    const started = Date.now();
    let last = -1;
    let same = 0;
    let latest: number | null = null;
    while (this.isActive(node, epoch) && Date.now() - started <= timeoutMs) {
      const preview = this.previewOf(node);
      const height = preview && preview.clientWidth > 0 ? preview.scrollHeight : 0;
      if (height > 0) {
        latest = height;
        if (height === last) same++;
        else {
          last = height;
          same = 1;
        }
        if (same >= requiredSamples) return height;
      }
      await this.sleep(36);
    }
    return this.isActive(node, epoch) ? latest : null;
  }

  private async waitFor(
    predicate: () => boolean,
    node: CanvasNodeLike,
    epoch: number,
    timeoutMs: number,
  ): Promise<boolean> {
    const started = Date.now();
    while (this.isActive(node, epoch) && Date.now() - started <= timeoutMs) {
      if (predicate()) return true;
      await this.sleep(24);
    }
    return false;
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => this.win.setTimeout(resolve, ms));
  }
}
