/**
 * 白板内精确搜索面板。
 *
 * 与只做模糊匹配、按整张卡片计数的方案不同，这里把每次出现都作为独立结果：
 * - 默认按字面量搜索（空白折叠，跨软换行也能匹配），可选区分大小写、全词、正则；
 * - 计数到每一处文字，而不是“命中的卡片数”；
 * - 用 CSS Custom Highlight API 在原卡片/标签中高亮命中的字词；
 * - 定位时把视野移到具体命中的位置，必要时先放大以恢复 Canvas 的文字渲染。
 *
 * 所有内容都直接读取当前白板的实时状态；搜索、高亮和相机移动都不会写入 .canvas。
 */
import { EventRef, Menu, setIcon, TFile } from 'obsidian';
import type CanvasEnhancerPlugin from '../main';
import {
  CanvasEdgeLike,
  CanvasLike,
  CanvasNodeLike,
  isGroupNode,
} from '../types';
import {
  CompiledQuery,
  PreviewParts,
  SearchDocument,
  SearchField,
  SearchOptions,
  SearchResult,
  buildNormalizedDomText,
  compileQuery,
  findDomMatches,
  findMatches,
  markdownToPlainText,
  normalizeQueryWhitespace,
  previewFromText,
  previewFor,
} from './search-engine';
import type { CanvasMinimap, MinimapSearchMarker } from './minimap';

const MAX_RESULTS = 10000;
const SEARCH_DEBOUNCE_MS = 90;
const HIGHLIGHT_REFRESH_MS = 55;
/** 低于该倍率时 Canvas 可能停用文字渲染；定位结果时至少恢复到这一倍率。 */
const READABLE_SCALE = 0.82;
const READABLE_ZOOM = Math.log2(READABLE_SCALE);
const HIGHLIGHT_ALL = 'ce-search-matches';
const HIGHLIGHT_CURRENT = 'ce-search-current';
const NOTE_DOM_EXCLUDES =
  '.inline-title, .metadata-container, .frontmatter, .mod-header, .mod-footer';

interface HighlightLike {
  add(range: AbstractRange): void;
}

interface HighlightRegistryLike {
  set(name: string, highlight: HighlightLike): void;
  delete(name: string): void;
}

interface HighlightsWindow {
  CSS?: { highlights?: HighlightRegistryLike };
  Highlight?: new () => HighlightLike;
}

type ScopeSetting =
  | 'searchNoteContent'
  | 'searchEdgeLabels'
  | 'searchGroupLabels'
  | 'searchLinks';

/**
 * YAML frontmatter 是笔记元数据，不是 Canvas 笔记卡片正文的可见文字。
 * 去掉它可避免把 `title:`、`tags: []` 这类源码当成正文命中；文件名另行搜索。
 */
function stripFrontmatter(raw: string): string {
  const text = raw.charCodeAt(0) === 0xfeff ? raw.slice(1) : raw;
  if (!/^---[ \t]*(?:\r?\n|$)/.test(text)) return text;
  const match = /^---[ \t]*\r?\n[\s\S]*?\r?\n(?:---|\.\.\.)[ \t]*(?=\r?\n|$)/.exec(text);
  if (!match) return text;
  return text.slice(match[0].length).replace(/^\r?\n/, '');
}

function shortTitle(text: string, fallback: string): string {
  const normalized = normalizeQueryWhitespace(text);
  if (!normalized) return fallback;
  return normalized.length > 44 ? `${normalized.slice(0, 44)}…` : normalized;
}

/**
 * 清除当前白板上旧的搜索面板与搜索按钮分组。
 *
 * 搜索按钮实际位于 canvas-controls 内，而不是 contentEl 的直接子节点；按实际父级清理，
 * 才能覆盖旧插件实例遗留的按钮分组，也便于重复调用时只保留一个搜索入口。
 */
export function removeCanvasSearchArtifacts(canvas: CanvasLike): void {
  const contentEl = canvas.view?.contentEl;
  if (!contentEl) return;
  contentEl
    .querySelectorAll(':scope > .ce-search-panel')
    .forEach((el) => el.remove());
  const controlsRoot = canvas.canvasControlsEl ?? contentEl;
  controlsRoot
    .querySelectorAll(':scope > .canvas-control-group.ce-search-control')
    .forEach((el) => el.remove());
}

export class CanvasSearchPanel {
  private plugin: CanvasEnhancerPlugin;
  private canvas: CanvasLike;
  private win: Window;
  private doc: Document;
  private el!: HTMLDivElement;
  private inputEl!: HTMLInputElement;
  private clearBtn!: HTMLButtonElement;
  private prevBtn!: HTMLButtonElement;
  private nextBtn!: HTMLButtonElement;
  private closeBtn!: HTMLButtonElement;
  private caseBtn!: HTMLButtonElement;
  private wholeBtn!: HTMLButtonElement;
  private regexBtn!: HTMLButtonElement;
  private scopeBtn!: HTMLButtonElement;
  private countEl!: HTMLDivElement;
  private previewEl!: HTMLDivElement;
  private toggleGroup!: HTMLDivElement;
  private toggleBtn!: HTMLDivElement;

  private open = false;
  private destroyed = false;
  private composing = false;
  private caseSensitive = false;
  private wholeWord = false;
  private regexMode = false;
  private query: CompiledQuery | null = null;
  private queryError = '';
  private results: SearchResult[] = [];
  private truncated = false;
  private activeIndex = -1;
  private busy = false;
  private pendingNavigation: 'next' | 'previous' | null = null;
  private searchToken = 0;
  private revealToken = 0;
  private searchTimer = 0;
  private highlightTimer = 0;
  private searching = false;
  private activeDomRange: Range | null = null;
  /** 当前项若已渲染，就用去掉 Markdown 标记后的可见上下文做预览。 */
  private activeDomPreview: PreviewParts | null = null;
  private decoratedNodes = new Set<CanvasNodeLike>();
  private decoratedEdges = new Set<CanvasEdgeLike>();
  private minimapRef: CanvasMinimap | null = null;
  private minimapMarkerKey = '';
  private lastSignature = '';
  private referencedPaths = new Set<string>();
  private mutationObserver: MutationObserver | null = null;
  private modifyRef: EventRef | null = null;

  constructor(plugin: CanvasEnhancerPlugin, canvas: CanvasLike) {
    this.plugin = plugin;
    this.canvas = canvas;
    const contentEl = canvas.view?.contentEl;
    if (!contentEl) throw new Error('Canvas view contentEl is unavailable');
    this.win = contentEl.ownerDocument.defaultView ?? window;
    this.doc = contentEl.ownerDocument;

    // 防止旧实例残留；正常卸载时 destroy 会完成同样的清理。
    removeCanvasSearchArtifacts(this.canvas);

    this.buildPanel(contentEl);
    this.buildToggleButton(contentEl);
    this.bindEvents();

    try {
      this.modifyRef = this.plugin.app.vault.on('modify', (file) => {
        if (!this.open || this.destroyed) return;
        if (this.referencedPaths.has(file.path)) {
          this.scheduleSearch(SEARCH_DEBOUNCE_MS, true);
        }
      });
    } catch {
      this.modifyRef = null;
    }

    this.updatePressedStates();
    this.updateScopeLabel();
    this.updateButtons();
    this.updateStatus();
  }

  /* ----------------------------- DOM / 生命周期 ----------------------------- */

  private createIconButton(
    parent: HTMLElement,
    cls: string,
    icon: string,
    label: string,
    title: string,
  ): HTMLButtonElement {
    const btn = parent.createEl('button', {
      cls: `ce-search-icon-btn ${cls}`,
      attr: { type: 'button', 'aria-label': label, title },
    });
    setIcon(btn, icon);
    return btn;
  }

  private buildPanel(contentEl: HTMLElement): void {
    this.el = contentEl.createDiv({
      cls: 'ce-search-panel',
      attr: {
        role: 'search',
        'aria-label': '在白板中搜索',
        'aria-hidden': 'true',
      },
    });
    const main = this.el.createDiv({ cls: 'ce-search-main' });
    const leading = main.createSpan({ cls: 'ce-search-leading', attr: { 'aria-hidden': 'true' } });
    setIcon(leading, 'search');

    this.inputEl = main.createEl('input', {
      cls: 'ce-search-input',
      attr: {
        type: 'text',
        placeholder: '在白板中搜索…',
        'aria-label': '搜索白板中的文字',
        autocomplete: 'off',
        autocapitalize: 'off',
        spellcheck: 'false',
      },
    });
    this.inputEl.spellcheck = false;

    this.clearBtn = this.createIconButton(
      main,
      'ce-search-clear',
      'x',
      '清除搜索',
      '清除搜索',
    );
    this.prevBtn = this.createIconButton(
      main,
      'ce-search-prev',
      'chevron-up',
      '上一处匹配',
      '上一处（Shift+Enter / Shift+F3）',
    );
    this.nextBtn = this.createIconButton(
      main,
      'ce-search-next',
      'chevron-down',
      '下一处匹配',
      '下一处（Enter / F3）',
    );
    this.closeBtn = this.createIconButton(
      main,
      'ce-search-close',
      'x',
      '关闭白板搜索',
      '关闭（Esc）',
    );

    const meta = this.el.createDiv({ cls: 'ce-search-meta' });
    const options = meta.createDiv({
      cls: 'ce-search-options',
      attr: { role: 'group', 'aria-label': '匹配选项' },
    });
    this.caseBtn = options.createEl('button', {
      cls: 'ce-search-option',
      text: 'Aa',
      attr: { type: 'button', 'aria-pressed': 'false', title: '区分大小写', 'aria-label': '区分大小写' },
    });
    this.wholeBtn = options.createEl('button', {
      cls: 'ce-search-option',
      text: '全词',
      attr: { type: 'button', 'aria-pressed': 'false', title: '仅匹配完整单词', 'aria-label': '全词匹配' },
    });
    this.regexBtn = options.createEl('button', {
      cls: 'ce-search-option',
      text: '.*',
      attr: { type: 'button', 'aria-pressed': 'false', title: '正则表达式', 'aria-label': '正则表达式搜索' },
    });
    this.scopeBtn = meta.createEl('button', {
      cls: 'ce-search-scope',
      text: '范围',
      attr: {
        type: 'button',
        'aria-haspopup': 'menu',
        'aria-label': '选择搜索范围',
        title: '选择要搜索的内容范围',
      },
    });
    meta.createDiv({ cls: 'ce-search-spacer' });
    this.countEl = meta.createDiv({
      cls: 'ce-search-count',
      attr: { role: 'status', 'aria-live': 'polite' },
    });
    this.previewEl = this.el.createDiv({ cls: 'ce-search-preview' });
  }

  private buildToggleButton(contentEl: HTMLElement): void {
    const parent = (this.canvas.canvasControlsEl) ?? contentEl;
    this.toggleGroup = parent.createDiv({ cls: 'canvas-control-group ce-search-control' });
    this.toggleBtn = this.toggleGroup.createDiv({
      cls: 'canvas-control-item ce-search-toggle',
      attr: {
        role: 'button',
        tabindex: '0',
        'aria-label': '在白板中搜索（Ctrl/Cmd+F）',
        'aria-expanded': 'false',
        'data-tooltip-position': 'left',
      },
    });
    setIcon(this.toggleBtn, 'search');
    const activate = (ev: Event): void => {
      ev.preventDefault();
      ev.stopPropagation();
      if (this.open) this.hide();
      else this.showAndFocus();
    };
    this.toggleBtn.addEventListener('click', activate);
    this.toggleBtn.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter' || ev.key === ' ') activate(ev);
    });
    for (const type of ['pointerdown', 'mousedown', 'wheel'] as const) {
      this.toggleGroup.addEventListener(type, (ev) => ev.stopPropagation());
    }
  }

  private bindEvents(): void {
    // 面板在 contentEl 内、原生 canvas-wrapper 之外的覆盖层；阻止指针/滚轮穿透。
    for (const type of ['pointerdown', 'mousedown', 'click', 'dblclick', 'contextmenu', 'wheel'] as const) {
      this.el.addEventListener(type, (ev) => ev.stopPropagation());
    }

    this.inputEl.addEventListener('compositionstart', () => {
      this.composing = true;
    });
    this.inputEl.addEventListener('compositionend', () => {
      this.composing = false;
      this.onQueryChanged();
    });
    this.inputEl.addEventListener('input', () => {
      if (!this.composing) this.onQueryChanged();
    });
    this.inputEl.addEventListener('keydown', (ev) => {
      if (ev.isComposing) return;
      if (ev.key === 'Enter') {
        ev.preventDefault();
        ev.stopPropagation();
        if (ev.shiftKey) this.previous();
        else this.next();
      } else if (ev.key === 'Escape') {
        ev.preventDefault();
        ev.stopPropagation();
        this.hide();
      }
    });

    this.clearBtn.addEventListener('click', () => {
      this.inputEl.value = '';
      this.onQueryChanged();
      this.inputEl.focus({ preventScroll: true });
    });
    this.prevBtn.addEventListener('click', () => this.previous());
    this.nextBtn.addEventListener('click', () => this.next());
    this.closeBtn.addEventListener('click', () => this.hide());

    const toggleOption = (which: 'case' | 'whole' | 'regex'): void => {
      if (which === 'case') this.caseSensitive = !this.caseSensitive;
      else if (which === 'whole') this.wholeWord = !this.wholeWord;
      else this.regexMode = !this.regexMode;
      this.updatePressedStates();
      this.onQueryChanged();
      this.inputEl.focus({ preventScroll: true });
    };
    this.caseBtn.addEventListener('click', () => toggleOption('case'));
    this.wholeBtn.addEventListener('click', () => toggleOption('whole'));
    this.regexBtn.addEventListener('click', () => toggleOption('regex'));
    this.scopeBtn.addEventListener('click', (ev) => this.showScopeMenu(ev));

    try {
      this.mutationObserver = new MutationObserver(() => {
        if (this.open) this.queueHighlightRefresh();
      });
      this.mutationObserver.observe(this.canvas.wrapperEl, {
        childList: true,
        subtree: true,
        characterData: true,
      });
    } catch {
      this.mutationObserver = null;
    }
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.open = false;
    this.searchToken++;
    this.revealToken++;
    if (this.searchTimer) this.win.clearTimeout(this.searchTimer);
    if (this.highlightTimer) this.win.clearTimeout(this.highlightTimer);
    this.searchTimer = 0;
    this.highlightTimer = 0;
    this.searching = false;
    this.busy = false;
    this.mutationObserver?.disconnect();
    this.mutationObserver = null;
    if (this.modifyRef) {
      try {
        this.plugin.app.vault.offref(this.modifyRef);
      } catch {
        /* ignore */
      }
      this.modifyRef = null;
    }
    this.clearPaint();
    this.clearDecorations();
    this.updateMinimapMarkers(true);
    this.el.remove();
    this.toggleGroup.remove();
    this.results = [];
    this.decoratedNodes.clear();
    this.decoratedEdges.clear();
  }

  containsTarget(target: EventTarget | null): boolean {
    if (!(target instanceof Node)) return false;
    return target === this.el || this.el.contains(target);
  }

  isOpen(): boolean {
    return this.open && !this.destroyed;
  }

  showAndFocus(): void {
    if (this.destroyed) return;
    if (!this.open) {
      this.open = true;
      this.el.classList.add('is-open');
      this.el.setAttribute('aria-hidden', 'false');
      this.toggleBtn.classList.add('is-active');
      this.toggleBtn.setAttribute('aria-expanded', 'true');
    }
    this.inputEl.focus({ preventScroll: true });
    this.inputEl.select();
    if (this.inputEl.value) {
      // 重新打开时刷新索引；保留当前查询和已定位的位置（如有）。
      this.scheduleSearch(0, this.activeIndex >= 0);
    }
  }

  hide(): void {
    if (this.destroyed || !this.open) return;
    this.open = false;
    this.searchToken++;
    this.revealToken++;
    if (this.searchTimer) this.win.clearTimeout(this.searchTimer);
    if (this.highlightTimer) this.win.clearTimeout(this.highlightTimer);
    this.searchTimer = 0;
    this.highlightTimer = 0;
    this.pendingNavigation = null;
    this.activeIndex = -1;
    this.searching = false;
    this.busy = false;
    this.el.classList.remove('is-open');
    this.el.setAttribute('aria-hidden', 'true');
    this.toggleBtn.classList.remove('is-active');
    this.toggleBtn.setAttribute('aria-expanded', 'false');
    this.clearPaint();
    this.clearDecorations();
    this.updateMinimapMarkers(true);
    this.updateStatus();
    this.updatePreview();
    this.inputEl.blur();
    try {
      this.canvas.wrapperEl?.focus({ preventScroll: true });
    } catch {
      /* ignore */
    }
  }

  /* ----------------------------- 查询 / 索引 ----------------------------- */

  private currentOptions(): SearchOptions {
    return {
      caseSensitive: this.caseSensitive,
      wholeWord: this.wholeWord,
      regex: this.regexMode,
    };
  }

  private updatePressedStates(): void {
    const set = (btn: HTMLButtonElement, on: boolean): void => {
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', String(on));
    };
    set(this.caseBtn, this.caseSensitive);
    set(this.wholeBtn, this.wholeWord);
    set(this.regexBtn, this.regexMode);
    this.wholeBtn.classList.toggle('is-muted', this.regexMode);
    this.wholeBtn.title = this.regexMode ? '正则模式由表达式自行控制词边界' : '仅匹配完整单词';
  }

  private updateButtons(): void {
    const has = this.results.length > 0 && !!this.query;
    this.prevBtn.disabled = !has;
    this.nextBtn.disabled = !has;
    this.clearBtn.classList.toggle('is-visible', this.inputEl.value.length > 0);
  }

  private updateStatus(): void {
    this.el.classList.toggle('is-error', !!this.queryError);
    if (this.queryError) {
      this.countEl.textContent = '正则表达式无效';
      this.countEl.title = this.queryError;
      return;
    }
    this.countEl.removeAttribute('title');
    if (!this.inputEl.value || !this.query) {
      this.countEl.textContent = this.busy ? '正在搜索…' : '';
      return;
    }
    if (this.busy) {
      this.countEl.textContent = '正在搜索…';
      return;
    }
    const count = this.results.length;
    if (!count) {
      this.countEl.textContent = '没有匹配';
      return;
    }
    const items = new Set(this.results.map((r) => r.document.key)).size;
    const number = this.truncated ? `${MAX_RESULTS}+` : String(count);
    if (this.activeIndex >= 0 && this.activeIndex < count) {
      this.countEl.textContent = `第 ${this.activeIndex + 1} / ${number} 处 · ${items} 个元素`;
    } else {
      this.countEl.textContent = `${number} 处匹配 · ${items} 个元素`;
    }
  }

  private updatePreview(): void {
    this.previewEl.replaceChildren();
    if (this.queryError) {
      const text = createSpan();
      text.className = 'ce-search-error-text';
      text.textContent = `正则表达式无效：${this.queryError}`;
      this.previewEl.append(text);
      this.previewEl.classList.add('is-visible');
      return;
    }
    const result =
      this.activeIndex >= 0 && this.activeIndex < this.results.length
        ? this.results[this.activeIndex]
        : null;
    if (!result) {
      this.previewEl.classList.remove('is-visible');
      if (this.query && !this.busy && this.results.length) {
        const hint = createSpan();
        hint.className = 'ce-search-overview-hint';
        const hasMinimap = !!this.plugin.manager.getState(this.canvas)?.minimap;
        hint.textContent = hasMinimap
          ? '右下角小地图已标出所有命中位置；按 Enter 或点击 › 开始逐处定位。'
          : '按 Enter 或点击 › 开始逐处定位。';
        this.previewEl.append(hint);
        this.previewEl.classList.add('is-visible');
      }
      return;
    }
    const parts = this.activeDomPreview ?? previewFor(result);
    const source = createSpan();
    source.className = 'ce-search-preview-source';
    const document = result.document;
    const withTitle = document.type === 'file' || document.type === 'link';
    source.textContent = `${document.typeLabel}${withTitle ? ` · ${document.title}` : ''} · ${result.field.label}`;
    source.title = `${result.document.typeLabel} · ${result.field.label}`;
    const body = createSpan();
    body.className = 'ce-search-preview-text';
    const before = createSpan();
    before.textContent = parts.before;
    const mark = createEl('mark');
    mark.textContent = parts.match;
    const after = createSpan();
    after.textContent = parts.after;
    body.append(before, mark, after);
    this.previewEl.append(source, body);
    this.previewEl.classList.add('is-visible');
  }

  private onQueryChanged(): void {
    if (this.destroyed) return;
    this.searchToken++;
    if (this.searchTimer) this.win.clearTimeout(this.searchTimer);
    this.searchTimer = 0;
    this.pendingNavigation = null;
    this.activeIndex = -1;
    this.revealToken++;
    this.queryError = '';
    this.clearBtn.classList.toggle('is-visible', this.inputEl.value.length > 0);
    if (!this.inputEl.value) {
      this.query = null;
      this.results = [];
      this.truncated = false;
      this.busy = false;
      this.searching = false;
      this.clearPaint();
      this.clearDecorations();
      this.updateMinimapMarkers(true);
      this.updateButtons();
      this.updateStatus();
      this.updatePreview();
      return;
    }
    this.busy = true;
    this.updateStatus();
    this.updatePreview();
    this.scheduleSearch(SEARCH_DEBOUNCE_MS, false);
  }

  private scheduleSearch(delay: number, preserveActive: boolean): void {
    if (this.destroyed || !this.open) return;
    if (this.searchTimer) this.win.clearTimeout(this.searchTimer);
    this.searchTimer = this.win.setTimeout(() => {
      this.searchTimer = 0;
      void this.runSearch(preserveActive);
    }, delay);
  }

  private async runSearch(preserveActive: boolean): Promise<void> {
    if (this.destroyed || !this.open) return;
    const token = ++this.searchToken;
    const raw = this.inputEl.value;
    if (!raw) {
      this.busy = false;
      this.searching = false;
      this.updateStatus();
      return;
    }
    const previous = preserveActive ? this.results[this.activeIndex] : null;
    const previousIdentity = previous
      ? `${previous.document.key}\u001f${previous.field.id}\u001f${previous.rawStart}`
      : null;
    const compiled = compileQuery(raw, this.currentOptions());
    if (!compiled.ok) {
      if (token !== this.searchToken) return;
      this.busy = false;
      this.searching = false;
      this.query = null;
      this.results = [];
      this.truncated = false;
      this.queryError = compiled.empty ? '' : compiled.error;
      this.activeIndex = -1;
      this.clearPaint();
      this.clearDecorations();
      this.updateMinimapMarkers(true);
      this.updateButtons();
      this.updateStatus();
      this.updatePreview();
      return;
    }

    this.busy = true;
    this.searching = true;
    this.queryError = '';
    this.updateStatus();
    let documents: SearchDocument[];
    try {
      documents = await this.collectDocuments();
    } catch (err) {
      if (token !== this.searchToken) return;
      this.busy = false;
      this.searching = false;
      this.query = null;
      this.results = [];
      this.truncated = false;
      this.activeIndex = -1;
      this.clearPaint();
      this.clearDecorations();
      this.updateMinimapMarkers(true);
      this.updateButtons();
      this.queryError = err instanceof Error ? err.message : String(err);
      this.updateStatus();
      this.updatePreview();
      return;
    }
    if (token !== this.searchToken || this.destroyed || !this.open) return;
    this.searching = false;
    this.busy = false;
    this.query = compiled.query;
    const outcome = findMatches(documents, compiled.query, MAX_RESULTS);
    this.results = outcome.results;
    this.truncated = outcome.truncated;
    this.lastSignature = this.computeSignature();
    this.activeIndex = -1;
    if (previousIdentity) {
      const idx = this.results.findIndex(
        (r) => `${r.document.key}\u001f${r.field.id}\u001f${r.rawStart}` === previousIdentity,
      );
      if (idx >= 0) this.activeIndex = idx;
    }
    this.updateButtons();
    this.updateStatus();
    this.updatePreview();
    this.refreshHighlights();

    const pending = this.pendingNavigation;
    this.pendingNavigation = null;
    if (pending && this.results.length) {
      if (pending === 'next') this.next();
      else this.previous();
    }
  }

  private computeSignature(): string {
    const parts: string[] = [];
    for (const node of this.canvas.nodes?.values() ?? []) {
      parts.push(
        node.id,
        typeof node.text === 'string' ? node.text : '',
        typeof node.label === 'string' ? node.label : '',
        typeof node.url === 'string' ? node.url : '',
        typeof node.filePath === 'string' ? node.filePath : '',
        typeof node.file?.path === 'string' ? node.file.path : '',
      );
    }
    for (const edge of this.canvas.edges?.values() ?? []) {
      parts.push(edge.id, typeof edge.label === 'string' ? edge.label : '');
    }
    return parts.join('\u001e');
  }

  /** 供 CanvasManager 在原生 requestFrame 包装中调用。 */
  onCanvasFrame(): void {
    if (!this.open || this.destroyed) return;
    this.queueHighlightRefresh();
  }

  /** 卡片文字或连线标签被编辑后，自动更新当前查询的结果。 */
  private checkForDataChanges(): void {
    if (!this.open || this.destroyed || this.searching) return;
    const signature = this.computeSignature();
    if (this.lastSignature && signature !== this.lastSignature) {
      this.lastSignature = signature;
      if (this.query) this.scheduleSearch(140, true);
    }
  }

  private queueHighlightRefresh(): void {
    if (!this.open || this.destroyed || this.highlightTimer) return;
    this.highlightTimer = this.win.setTimeout(() => {
      this.highlightTimer = 0;
      if (this.open && !this.destroyed) {
        this.refreshHighlights();
        this.checkForDataChanges();
      }
    }, HIGHLIGHT_REFRESH_MS);
  }

  private async collectDocuments(): Promise<SearchDocument[]> {
    const settings = this.plugin.settings;
    const canvas = this.canvas;
    const nodes = Array.from(canvas.nodes?.values() ?? []).sort(
      (a, b) => a.y - b.y || a.x - b.x || a.id.localeCompare(b.id),
    );
    this.referencedPaths = new Set<string>();
    let order = 0;

    const nodeDocs = await Promise.all(
      nodes.map(async (node): Promise<SearchDocument | null> => {
        let data: Record<string, unknown> = {};
        try {
          data = node.getData?.() ?? {};
        } catch {
          data = {};
        }
        const type = isGroupNode(node) ? 'group' : typeof data.type === 'string' ? data.type : '';
        const fields: SearchField[] = [];
        let title = '';
        let typeLabel = '节点';

        if (type === 'text') {
          const text =
            typeof node.text === 'string'
              ? node.text
              : typeof data.text === 'string'
                ? data.text
                : '';
          const visibleText = markdownToPlainText(text);
          if (visibleText.trim()) {
            fields.push({ id: 'text', label: '文本节点', text: visibleText, domTarget: 'content' });
            title = shortTitle(visibleText, '文本节点');
          }
          typeLabel = '文本节点';
        } else if (type === 'file') {
          const path =
            typeof node.filePath === 'string'
              ? node.filePath
              : typeof data.file === 'string'
                ? data.file
                : '';
          const file = node.file ?? null;
          const basename =
            file?.basename ?? (path.split('/').pop() ?? path).replace(/\.[^.]+$/, '');
          if (basename) {
            fields.push({ id: 'filename', label: '文件名', text: basename, domTarget: 'label' });
          }
          title = basename || path || '文件卡片';
          typeLabel = '文件节点';
          const isMarkdown = file?.extension === 'md' || /\.md$/i.test(path);
          if (settings.searchNoteContent && isMarkdown) {
            try {
              const target = file ?? this.plugin.app.vault.getAbstractFileByPath(path);
              if (target && typeof target.path === 'string' && target instanceof TFile) {
                const raw = await this.plugin.app.vault.cachedRead(target);
                this.referencedPaths.add(target.path);
                const body = markdownToPlainText(stripFrontmatter(raw));
                if (body.trim()) {
                  fields.push({ id: 'content', label: '笔记正文', text: body, domTarget: 'content' });
                }
              }
            } catch {
              /* 缺失/不可读的嵌入文件仍可搜索文件名。 */
            }
          }
        } else if (type === 'group') {
          const label =
            typeof node.label === 'string'
              ? node.label
              : typeof data.label === 'string'
                ? data.label
                : '';
          if (settings.searchGroupLabels && label) {
            fields.push({ id: 'label', label: '分组标签', text: label, domTarget: 'label' });
            title = shortTitle(label, '分组');
          }
          typeLabel = '分组';
        } else if (type === 'link') {
          const url =
            typeof node.url === 'string'
              ? node.url
              : typeof data.url === 'string'
                ? data.url
                : '';
          let linkTitle = '';
          try {
            linkTitle = (node.labelEl?.innerText ?? '').trim();
          } catch {
            linkTitle = '';
          }
          title = linkTitle || url || '链接卡片';
          typeLabel = '链接节点';
          if (settings.searchLinks) {
            if (linkTitle && url && normalizeQueryWhitespace(linkTitle) === normalizeQueryWhitespace(url)) {
              fields.push({ id: 'url', label: '链接地址', text: url, domTarget: 'label' });
            } else {
              if (linkTitle) {
                fields.push({ id: 'title', label: '网页标题', text: linkTitle, domTarget: 'label' });
              }
              if (url) {
                fields.push({
                  id: 'url',
                  label: '链接地址',
                  text: url,
                  domTarget: linkTitle ? undefined : 'label',
                });
              }
            }
          }
        }

        if (!fields.length) return null;
        return {
          key: `node:${node.id}`,
          id: node.id,
          kind: 'node',
          type,
          typeLabel,
          title,
          order: order++,
          fields,
          node,
        };
      }),
    );
    const documents = nodeDocs.filter((d): d is SearchDocument => !!d);

    if (settings.searchEdgeLabels) {
      const edges = Array.from(canvas.edges?.values() ?? []);
      const edgeEntries: Array<{ edge: CanvasEdgeLike; label: string; x: number; y: number }> = [];
      for (const edge of edges) {
        const label = typeof edge.label === 'string' ? edge.label : '';
        if (!label) continue;
        let x = 0;
        let y = 0;
        try {
          const bbox = edge.getBBox?.();
          if (bbox) {
            x = (bbox.minX + bbox.maxX) / 2;
            y = (bbox.minY + bbox.maxY) / 2;
          }
        } catch {
          /* 仅影响同排结果的顺序 */
        }
        edgeEntries.push({ edge, label, x, y });
      }
      edgeEntries.sort((a, b) => a.y - b.y || a.x - b.x || a.edge.id.localeCompare(b.edge.id));
      for (const { edge, label } of edgeEntries) {
        documents.push({
          key: `edge:${edge.id}`,
          id: edge.id,
          kind: 'edge',
          type: 'edge',
          typeLabel: '连线',
          title: shortTitle(label, '连线'),
          order: order++,
          fields: [
            { id: 'label', label: '连线标签', text: label, domTarget: 'edge-label' },
          ],
          edge,
        });
      }
    }
    return documents;
  }

  /* ----------------------------- 结果导航 ----------------------------- */

  next(): void {
    if (!this.open || this.destroyed) return;
    if (!this.results.length) {
      if (this.inputEl.value) {
        if (this.searchTimer) this.win.clearTimeout(this.searchTimer);
        this.searchTimer = 0;
        this.pendingNavigation = 'next';
        void this.runSearch(false);
      }
      return;
    }
    const index = this.activeIndex < 0 ? 0 : (this.activeIndex + 1) % this.results.length;
    this.goTo(index);
  }

  previous(): void {
    if (!this.open || this.destroyed) return;
    if (!this.results.length) {
      if (this.inputEl.value) {
        if (this.searchTimer) this.win.clearTimeout(this.searchTimer);
        this.searchTimer = 0;
        this.pendingNavigation = 'previous';
        void this.runSearch(false);
      }
      return;
    }
    const index =
      this.activeIndex < 0
        ? this.results.length - 1
        : (this.activeIndex - 1 + this.results.length) % this.results.length;
    this.goTo(index);
  }

  private goTo(index: number): void {
    if (index < 0 || index >= this.results.length) return;
    this.activeIndex = index;
    this.updateStatus();
    this.refreshHighlights();
    this.updatePreview();
    const token = ++this.revealToken;
    this.revealResult(this.results[index], token);
  }

  private getDomRoot(result: SearchResult): HTMLElement | null {
    const target = result.field.domTarget;
    if (!target) return null;
    if (result.document.kind === 'edge') {
      return target === 'edge-label'
        ? result.document.edge?.labelElement?.wrapperEl ?? null
        : null;
    }
    const node = result.document.node;
    if (!node) return null;
    if (target === 'content') return node.contentEl ?? null;
    if (target === 'label') return node.labelEl ?? null;
    return null;
  }

  private pause(ms: number, token: number): void {
    this.win.setTimeout(() => {
      if (token === this.revealToken && this.open && !this.destroyed) {
        this.finishReveal(token, 0);
      }
    }, ms);
  }

  private revealResult(result: SearchResult, token: number): void {
    const canvas = this.canvas;
    const zoom = typeof canvas.zoom === 'number' ? canvas.zoom : Math.log2(canvas.scale ?? 1);
    const readable = zoom >= READABLE_ZOOM - 0.02;
    const range = this.activeDomRange;
    const node = result.document.node;

    if (range && readable) {
      if (node) this.scrollRangeIntoView(node, range);
      if (this.centerRange(range)) return;
    }

    let cx: number | null = null;
    let cy: number | null = null;
    if (node) {
      cx = node.x + node.width / 2;
      cy = node.y + node.height / 2;
    } else if (result.document.edge) {
      try {
        const bbox = result.document.edge.getBBox?.();
        if (bbox) {
          cx = (bbox.minX + bbox.maxX) / 2;
          cy = (bbox.minY + bbox.maxY) / 2;
        }
      } catch {
        cx = null;
      }
    }
    if (cx === null || cy === null || !Number.isFinite(cx) || !Number.isFinite(cy)) return;

    // 先恢复可读倍率并居中到所属元素，等待 Canvas 重新挂载卡片 DOM。
    const targetZoom = Math.max(zoom, READABLE_ZOOM);
    try {
      if (typeof canvas.setViewport === 'function') canvas.setViewport(cx, cy, targetZoom);
      else canvas.panTo?.(cx, cy);
      canvas.requestFrame?.();
    } catch {
      return;
    }
    this.pause(48, token);
  }

  private finishReveal(token: number, attempt: number): void {
    if (token !== this.revealToken || !this.open || this.destroyed) return;
    const result = this.results[this.activeIndex];
    if (!result) return;
    this.refreshHighlights();
    const range = this.activeDomRange;
    const node = result.document.node;
    if (range) {
      if (node) this.scrollRangeIntoView(node, range);
      if (this.centerRange(range)) return;
    }
    // 虚拟化渲染/标题加载可能需要再多一两帧；有限重试，避免定时器泄漏。
    if (attempt < 6) {
      this.win.setTimeout(() => {
        if (token === this.revealToken && this.open && !this.destroyed) {
          this.finishReveal(token, attempt + 1);
        }
      }, 45);
    }
  }

  /** 在节点的内部滚动容器里把命中文字滚到可见区域（若有溢出）。 */
  private scrollRangeIntoView(node: CanvasNodeLike, range: Range): void {
    let container =
      range.startContainer.nodeType === Node.ELEMENT_NODE
        ? (range.startContainer as Element)
        : range.startContainer.parentElement;
    while (container && container !== node.nodeEl && node.nodeEl?.contains(container)) {
      const overflowY = container.scrollHeight > container.clientHeight + 1;
      const overflowX = container.scrollWidth > container.clientWidth + 1;
      if (overflowY || overflowX) {
        const rr = range.getBoundingClientRect();
        const er = container.getBoundingClientRect();
        if (rr.width > 0 || rr.height > 0) {
          if (overflowY && container.clientHeight > 0) {
            const scaleY = er.height / container.clientHeight || 1;
            const pad = Math.min(30, er.height * 0.2);
            if (rr.top < er.top + pad) {
              container.scrollTop -= (er.top + pad - rr.top) / scaleY;
            } else if (rr.bottom > er.bottom - pad) {
              container.scrollTop += (rr.bottom - er.bottom + pad) / scaleY;
            }
          }
          if (overflowX && container.clientWidth > 0) {
            const scaleX = er.width / container.clientWidth || 1;
            const pad = Math.min(24, er.width * 0.15);
            if (rr.left < er.left + pad) {
              container.scrollLeft -= (er.left + pad - rr.left) / scaleX;
            } else if (rr.right > er.right - pad) {
              container.scrollLeft += (rr.right - er.right + pad) / scaleX;
            }
          }
        }
      }
      container = container.parentElement;
    }
  }

  /** 用渲染后的命中文字中心精确定位相机，而不是只按节点中心。 */
  private centerRange(range: Range): boolean {
    const rect = range.getBoundingClientRect();
    if ((!rect.width && !rect.height) || !this.canvas.posFromClient) return false;
    try {
      const point = this.canvas.posFromClient({
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2,
      });
      if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.y)) return false;
      this.canvas.panTo?.(point.x, point.y);
      return true;
    } catch {
      return false;
    }
  }

  /* ----------------------------- 高亮与装饰 ----------------------------- */

  private refreshHighlights(): void {
    if (this.destroyed || !this.open) {
      this.clearPaint();
      this.clearDecorations();
      this.updateMinimapMarkers(true);
      return;
    }
    this.clearPaint();
    const highlightWindow = this.win as unknown as HighlightsWindow;
    const css = highlightWindow.CSS;
    const HighlightCtor = highlightWindow.Highlight;
    const query = this.query;
    let activeRange: Range | null = null;
    let activePreview: PreviewParts | null = null;
    const allRanges: Range[] = [];

    if (query && this.results.length) {
      const active = this.activeIndex >= 0 ? this.results[this.activeIndex] : null;
      interface Group {
        root: HTMLElement;
        target: string;
        results: SearchResult[];
      }
      const groups = new Map<string, Group>();
      for (const result of this.results) {
        const target = result.field.domTarget;
        if (!target) continue;
        const root = this.getDomRoot(result);
        if (!root || !root.isConnected) continue;
        const key = `${result.document.key}|${target}`;
        let group = groups.get(key);
        if (!group) {
          group = { root, target, results: [] };
          groups.set(key, group);
        }
        group.results.push(result);
      }
      for (const group of groups.values()) {
        const model = buildNormalizedDomText(
          group.root,
          group.target === 'content' ? NOTE_DOM_EXCLUDES : undefined,
        );
        const matches = findDomMatches(model, query);
        if (!matches.length) continue;
        for (const result of group.results) {
          const found = matches[result.domOrdinal];
          if (!found) continue;
          if (active === result) {
            activeRange = found.range;
            activePreview = previewFromText(model.text, found.start, found.end);
          } else {
            allRanges.push(found.range);
          }
        }
      }
    }
    this.activeDomRange = activeRange;
    this.activeDomPreview = activePreview;
    if (css?.highlights && HighlightCtor) {
      try {
        if (allRanges.length) {
          const paint = new HighlightCtor();
          for (const range of allRanges) paint.add(range);
          css.highlights.set(HIGHLIGHT_ALL, paint);
        }
        if (activeRange) {
          const paint = new HighlightCtor();
          paint.add(activeRange);
          css.highlights.set(HIGHLIGHT_CURRENT, paint);
        }
      } catch {
        /* 某些旧版 Electron 不支持 Custom Highlight，仍保留整节点描边。 */
      }
    }
    this.updateDecorations();
    this.updateMinimapMarkers();
    if (this.activeIndex >= 0) this.updatePreview();
  }

  private paintNames(): string[] {
    return [HIGHLIGHT_ALL, HIGHLIGHT_CURRENT];
  }

  private clearPaint(): void {
    this.activeDomRange = null;
    this.activeDomPreview = null;
    const css = (this.win as unknown as HighlightsWindow).CSS;
    try {
      for (const name of this.paintNames()) css?.highlights?.delete(name);
    } catch {
      /* ignore */
    }
  }

  private edgeTargets(edge: CanvasEdgeLike): Array<HTMLElement | SVGElement | null | undefined> {
    return [edge.lineGroupEl, edge.lineEndGroupEl, edge.labelElement?.wrapperEl];
  }

  private clearDecorations(): void {
    for (const node of this.decoratedNodes) {
      node.nodeEl?.classList.remove('ce-search-hit', 'ce-search-active');
    }
    for (const edge of this.decoratedEdges) {
      for (const el of this.edgeTargets(edge)) {
        el?.classList.remove('ce-search-hit', 'ce-search-active');
      }
    }
    this.decoratedNodes.clear();
    this.decoratedEdges.clear();
  }

  private updateDecorations(): void {
    this.clearDecorations();
    if (!this.open || !this.query || !this.results.length) return;
    const activeDoc = this.activeIndex >= 0 ? this.results[this.activeIndex]?.document : null;
    const seen = new Set<string>();
    for (const result of this.results) {
      const document = result.document;
      if (seen.has(document.key)) continue;
      seen.add(document.key);
      const active = activeDoc === document;
      if (document.kind === 'edge') {
        const edge = document.edge;
        if (!edge) continue;
        this.decoratedEdges.add(edge);
        for (const el of this.edgeTargets(edge)) {
          el?.classList.add('ce-search-hit');
          if (active) el?.classList.add('ce-search-active');
        }
      } else {
        const node = document.node;
        if (!node?.nodeEl) continue;
        this.decoratedNodes.add(node);
        node.nodeEl.classList.add('ce-search-hit');
        if (active) node.nodeEl.classList.add('ce-search-active');
      }
    }
  }

  /* ----------------------------- 全局命中概览 ----------------------------- */

  private labelMarkerPoint(
    root: HTMLElement | null | undefined,
  ): { x: number; y: number } | null {
    if (!root?.isConnected || typeof this.canvas.posFromClient !== 'function') return null;
    const rect = root.getBoundingClientRect();
    if (!rect.width && !rect.height) return null;
    try {
      const point = this.canvas.posFromClient({
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2,
      });
      return Number.isFinite(point?.x) && Number.isFinite(point?.y) ? point : null;
    } catch {
      return null;
    }
  }

  private buildMinimapMarkers(): MinimapSearchMarker[] {
    const activeDoc =
      this.activeIndex >= 0 ? this.results[this.activeIndex]?.document ?? null : null;
    const grouped = new Map<
      string,
      { document: SearchDocument; count: number }
    >();
    for (const result of this.results) {
      const doc = result.document;
      const entry = grouped.get(doc.key);
      if (entry) entry.count++;
      else grouped.set(doc.key, { document: doc, count: 1 });
    }

    const markers: MinimapSearchMarker[] = [];
    for (const { document: doc, count } of grouped.values()) {
      const active = activeDoc?.key === doc.key;
      if (doc.kind === 'edge') {
        const edge = doc.edge;
        if (!edge) continue;
        let point = this.labelMarkerPoint(edge.labelElement?.wrapperEl ?? null);
        if (!point) {
          try {
            const bbox = edge.getBBox?.();
            if (bbox) {
              point = { x: (bbox.minX + bbox.maxX) / 2, y: (bbox.minY + bbox.maxY) / 2 };
            }
          } catch {
            point = null;
          }
        }
        if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.y)) continue;
        markers.push({
          kind: 'point',
          x: point.x,
          y: point.y,
          width: 0,
          height: 0,
          count,
          active,
        });
        continue;
      }

      const node = doc.node;
      if (!node) continue;
      if (doc.type === 'group') {
        // 分组标签位于分组框左上方；用真实标签中心，避免把整个大分组描成命中范围。
        let point = this.labelMarkerPoint(node.labelEl ?? null);
        if (!point) {
          point = { x: node.x + Math.min(node.width / 2, 72), y: node.y + 18 };
        }
        markers.push({
          kind: 'point',
          x: point.x,
          y: point.y,
          width: 0,
          height: 0,
          count,
          active,
        });
      } else if (
        [node.x, node.y, node.width, node.height].every(
          (v) => typeof v === 'number' && Number.isFinite(v),
        )
      ) {
        markers.push({
          kind: 'box',
          x: node.x,
          y: node.y,
          width: node.width,
          height: node.height,
          count,
          active,
        });
      }
    }
    return markers;
  }

  /**
   * 把全部命中（包括尚未挂载/在视野外的卡片）交给小地图画成全局概览。
   * 输入阶段 activeIndex 为 -1，因此全部为普通红色；按“下一处”后当前项才用更醒目的红。
   */
  private updateMinimapMarkers(clear = false): void {
    const minimap = this.plugin.manager.getState(this.canvas)?.minimap ?? null;
    if (!minimap) {
      this.minimapRef = null;
      this.minimapMarkerKey = '';
      return;
    }
    if (minimap !== this.minimapRef) {
      this.minimapRef = minimap;
      this.minimapMarkerKey = '';
    }
    if (clear || !this.open || !this.query || !this.results.length) {
      if (clear || this.minimapMarkerKey !== '') {
        minimap.setSearchMarkers([]);
        this.minimapMarkerKey = '';
      }
      return;
    }
    const markers = this.buildMinimapMarkers();
    const key = JSON.stringify(markers);
    if (key === this.minimapMarkerKey) return;
    this.minimapMarkerKey = key;
    minimap.setSearchMarkers(markers);
  }

  /* ----------------------------- 范围菜单 ----------------------------- */

  private showScopeMenu(ev: MouseEvent): void {
    const menu = new Menu();
    const settings = this.plugin.settings;
    const add = (title: string, key: ScopeSetting): void => {
      menu.addItem((item) => {
        item
          .setTitle(title)
          .setChecked(!!settings[key])
          .onClick(async () => {
            settings[key] = !settings[key];
            try {
              await this.plugin.saveSettings();
            } catch (err) {
      console.error('[tommyuan-canvas-enhancer] save search scope', err);
            }
            this.updateScopeLabel();
            this.onQueryChanged();
          });
      });
    };
    add('Markdown 笔记正文', 'searchNoteContent');
    add('连线标签', 'searchEdgeLabels');
    add('分组标签', 'searchGroupLabels');
    add('网页链接与标题', 'searchLinks');
    menu.showAtMouseEvent(ev);
  }

  private updateScopeLabel(): void {
    const s = this.plugin.settings;
    const enabled = [
      s.searchNoteContent,
      s.searchEdgeLabels,
      s.searchGroupLabels,
      s.searchLinks,
    ].filter(Boolean).length;
    this.scopeBtn.textContent = enabled === 4 ? '范围：全部' : `范围：${enabled + 1} 类`;
    this.scopeBtn.title = `当前范围：文本节点、文件名${s.searchNoteContent ? '、笔记正文' : ''}${s.searchEdgeLabels ? '、连线标签' : ''}${s.searchGroupLabels ? '、分组标签' : ''}${s.searchLinks ? '、网页链接与标题' : ''}`;
  }
}
