import { Menu, setIcon } from 'obsidian';
import type CanvasEnhancerPlugin from '../main';
import { ALIGN_ACTIONS } from '../canvas/align';
import type { MergeMode, SplitMode } from '../canvas/text-ops';
import { getEdgeStyle, getNodeStyle, hasStyle } from '../canvas/style';
import type { GroupLockBatchState } from '../canvas/group-lock';
import { normalizeToolbarOrder } from '../toolbar-order';
import {
  CanvasElement,
  CanvasLike,
  CanvasMenuLike,
  EdgeLine,
  EdgeLineWidth,
  NodeBorder,
  NodeBorderWidth,
  NodeShape,
  isGroupNode,
} from '../types';
import { parseColorList } from '../utils/colors';

interface SwatchOption {
  value: string | undefined;
  label: string;
  icon: string;
}

type NodeOpsKind = 'split' | 'merge';

interface NodeOpsAction {
  label: string;
  run: () => Promise<boolean>;
}

const SHAPE_OPTIONS: SwatchOption[] = [
  { value: undefined, label: '默认矩形', icon: 'ce-shape-default' },
  { value: 'circle', label: '正圆形', icon: 'ce-shape-circle' },
  { value: 'diamond', label: '菱形', icon: 'ce-shape-diamond' },
  { value: 'hexagon', label: '六边形', icon: 'ce-shape-hexagon' },
];

const BORDER_OPTIONS: SwatchOption[] = [
  { value: undefined, label: '实线（默认）', icon: 'ce-border-solid' },
  { value: 'dashed', label: '虚线', icon: 'ce-border-dashed' },
  { value: 'dotted', label: '点线', icon: 'ce-border-dotted' },
  { value: 'none', label: '无边框', icon: 'ce-border-none' },
];

const NODE_WIDTH_OPTIONS: SwatchOption[] = [
  { value: undefined, label: '细（默认）', icon: 'ce-width-thin' },
  { value: 'medium', label: '中', icon: 'ce-width-medium' },
  { value: 'bold', label: '粗', icon: 'ce-width-bold' },
  { value: 'extra', label: '特粗', icon: 'ce-width-extra' },
];

const EDGE_LINE_OPTIONS: SwatchOption[] = [
  { value: undefined, label: '实线（默认）', icon: 'ce-line-solid' },
  { value: 'dashed', label: '虚线', icon: 'ce-line-dashed' },
  { value: 'wave', label: '波浪线', icon: 'ce-line-wave' },
  { value: 'flow', label: '流动虚线', icon: 'ce-line-flow' },
];

const EDGE_WIDTH_OPTIONS: SwatchOption[] = [
  { value: 'thin', label: '细', icon: 'ce-width-thin' },
  { value: undefined, label: '标准（默认）', icon: 'ce-width-medium' },
  { value: 'bold', label: '粗', icon: 'ce-width-bold' },
  { value: 'extra', label: '特粗', icon: 'ce-width-extra' },
];

/** 若全部值相同返回该值（undefined 表示默认值），否则返回 null 表示混合状态 */
function commonValue(values: Array<string | undefined>): string | undefined | null {
  if (!values.length) return undefined;
  const first = values[0];
  return values.every((v) => v === first) ? first : null;
}

export class PopupMenuUI {
  private plugin: CanvasEnhancerPlugin;
  private currentPanel: HTMLElement | null = null;
  private currentAnchor: HTMLElement | null = null;
  private outsideHandler: ((ev: PointerEvent) => void) | null = null;
  private outsideTimer: number | null = null;
  private colorPickerHooks = new WeakSet<HTMLElement>();
  private alignMenuHooks = new WeakSet<HTMLElement>();

  constructor(plugin: CanvasEnhancerPlugin) {
    this.plugin = plugin;
  }

  /* ------------------------- 原生弹出菜单注入 ------------------------- */

  onMenuRender(menu: CanvasMenuLike, rendered?: boolean): void {
    const canvas = menu.canvas;
    const mgr = this.plugin.manager;
    if (!mgr.hasState(canvas)) mgr.ensureAttached(canvas);

    if (!menu.containerEl.isConnected || !canvas.selection || canvas.selection.size === 0) {
      this.closeStylePanel();
      return;
    }

    // 原生菜单增强：颜色面板扩展 + 对齐菜单排序
    this.hookNativeColorPicker(menu, canvas);
    this.hookNativeAlignMenu(menu);

    const existing = menu.menuEl.querySelector(':scope > .ce-menu-group');
    // 非结构化重绘（如平移缩放）时保留已注入的按钮
    if (!rendered && existing) return;

    this.closeStylePanel();
    existing?.remove();

    const settings = this.plugin.settings;
    const selNodes = mgr.selectedNodes(canvas);
    const selEdges = mgr.selectedEdges(canvas);
    const groupLockAction =
      settings.enableGroupLock && !canvas.readonly ? mgr.getGroupLockAction(canvas) : null;
    const showSplit =
      settings.enableSplitNode && !canvas.readonly && !!mgr.getSplitTarget(canvas);
    const showMerge =
      settings.enableMergeNode &&
      !canvas.readonly &&
      mgr.getMergeTargets(canvas).length >= 2;

    const showStyle =
      !canvas.readonly &&
      ((settings.enableNodeStyles && selNodes.length > 0) ||
        (settings.enableEdgeStyles && selEdges.length > 0));
    const showFlip = settings.enableFlipEdges && !canvas.readonly && selEdges.length > 0;
    const showHighResExport = selNodes.length > 0;
    if (
      !groupLockAction &&
      !showStyle &&
      !showFlip &&
      !showSplit &&
      !showMerge &&
      !showHighResExport
    ) {
      return;
    }

    const group = menu.menuEl.createDiv({ cls: 'ce-menu-group' });

    if (groupLockAction) {
      const locked = groupLockAction.mode === 'unlock';
      const btn = this.createMenuButton(
        group,
        locked ? '解锁分组' : '锁定分组',
        locked ? 'lucide-lock-open' : 'lucide-lock',
      );
      btn.dataset.toolbarAction = 'groupLock';
      btn.addClass('ce-group-lock-btn');
      btn.classList.toggle('is-active', locked);
      btn.setAttribute('aria-pressed', String(locked));
      btn.addEventListener('click', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        mgr.toggleGroupLock(canvas);
        this.updateGroupLockButton(btn, mgr.getGroupLockAction(canvas));
      });
    }

    if (showStyle) {
      const btn = this.createMenuButton(group, '增强样式', 'lucide-shapes');
      btn.dataset.toolbarAction = 'nodeStyles';
      btn.addEventListener('click', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        this.toggleStylePanel(menu, btn, canvas);
      });
    }

    if (showFlip) {
      const btn = this.createMenuButton(group, '翻转边方向', 'lucide-flip-horizontal-2');
      btn.dataset.toolbarAction = 'edgeFlip';
      btn.addEventListener('click', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        this.closeStylePanel();
        mgr.reverseEdges(canvas);
      });
    }

    if (showSplit) {
      const btn = this.createMenuButton(group, '拆分节点', 'lucide-split');
      btn.dataset.toolbarAction = 'splitNode';
      btn.addClass('ce-split-node-btn');
      btn.addEventListener('click', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        this.toggleNodeOpsPanel(menu, btn, canvas, 'split');
      });
    }

    if (showMerge) {
      const btn = this.createMenuButton(group, '合并节点', 'lucide-merge');
      btn.dataset.toolbarAction = 'mergeNode';
      btn.addClass('ce-merge-node-btn');
      btn.addEventListener('click', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        this.toggleNodeOpsPanel(menu, btn, canvas, 'merge');
      });
    }

    if (showHighResExport) {
      const btn = this.createMenuButton(
        group,
        '高清导出所选节点为 PNG',
        'lucide-image-down',
      );
      btn.dataset.toolbarAction = 'exportPng';
      btn.addClass('ce-export-hd-btn');
      btn.addEventListener('click', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        this.closeStylePanel();
        void this.plugin.highResExporter.exportSelection(canvas);
      });
    }

    // 只在插件自己的按钮组内部重排；Obsidian 原生按钮的 DOM 和顺序完全不触碰。
    for (const actionId of normalizeToolbarOrder(settings.toolbarOrder)) {
      const button = group.querySelector<HTMLElement>(
        `:scope > [data-toolbar-action="${actionId}"]`,
      );
      if (button) group.appendChild(button);
    }
  }

  private createMenuButton(parent: HTMLElement, label: string, icon: string): HTMLButtonElement {
    const btn = parent.createEl('button', {
      cls: 'clickable-icon ce-menu-btn',
      attr: {
        type: 'button',
        'aria-label': label,
        'data-tooltip-position': 'top',
      },
    });
    setIcon(btn, icon);
    return btn;
  }

  private updateGroupLockButton(btn: HTMLButtonElement, action: GroupLockBatchState | null): void {
    if (!action) return;
    const locked = action.mode === 'unlock';
    btn.classList.toggle('is-active', locked);
    btn.setAttribute('aria-label', locked ? '解锁分组' : '锁定分组');
    btn.setAttribute('aria-pressed', String(locked));
    setIcon(btn, locked ? 'lucide-lock-open' : 'lucide-lock');
  }

  /** 撤销/重做后由 CanvasManager 调用，使仍显示在工具栏上的锁按钮与持久化状态一致。 */
  syncGroupLockButton(canvas: CanvasLike): void {
    const btn = canvas.menu?.menuEl?.querySelector<HTMLButtonElement>(':scope > .ce-menu-group > .ce-group-lock-btn');
    if (!btn) return;
    this.updateGroupLockButton(btn, this.plugin.manager.getGroupLockAction(canvas));
  }

  /* ------------------------- 原生颜色面板增强 ------------------------- */

  private hookNativeColorPicker(menu: CanvasMenuLike, canvas: CanvasLike): void {
    const paletteBtn = Array.from(
      menu.menuEl.querySelectorAll(':scope > button'),
    ).find((btn) => btn.querySelector('svg.lucide-palette')) as HTMLElement | undefined;
    if (!paletteBtn) return;
    if (this.colorPickerHooks.has(paletteBtn)) return;
    this.colorPickerHooks.add(paletteBtn);
    paletteBtn.addEventListener('click', () => {
      try {
        this.augmentColorSubmenu(menu, paletteBtn, canvas);
      } catch (err) {
      console.error('[tommyuan-canvas-enhancer] color picker', err);
      }
    });
  }

  private augmentColorSubmenu(
    menu: CanvasMenuLike,
    paletteBtn: HTMLElement,
    canvas: CanvasLike,
  ): void {
    const settings = this.plugin.settings;
    if (!settings.enableCustomColors) return;
    const colors = parseColorList(settings.customColors);
    if (!colors.length) return;
    const submenu = menu.menuEl.querySelector<HTMLElement>(
      ':scope > .canvas-submenu:not(.ce-panel)',
    );
    if (!submenu) return;
    if (submenu.querySelector(':scope > .ce-extra-palette')) return;
    const selection = Array.from(canvas.selection);
    if (!selection.length) return;

    submenu.classList.add('ce-color-submenu');
    const wrap = submenu.createDiv({ cls: 'ce-extra-palette' });
    const current = this.getCommonSelectionColor(selection);
    for (const color of colors) {
      const isActive = !!current && current.toLowerCase() === color.toLowerCase();
      const item = wrap.createDiv({
        cls: 'canvas-color-picker-item ce-extra-color' + (isActive ? ' is-active' : ''),
        attr: {
          'aria-label': color,
          'data-tooltip-position': 'top',
          'data-color': color,
        },
      });
      item.style.setProperty('--canvas-color', color);
      item.addEventListener('click', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        this.applyColorToSelection(canvas, color);
        // 通过再次触发原生调色板按钮，让原生逻辑收起子菜单并清理内部状态
        try {
          paletteBtn.click();
        } catch {
          /* ignore */
        }
      });
    }
  }

  private getCommonSelectionColor(selection: CanvasElement[]): string {
    let common: string | null = null;
    for (const el of selection) {
      const color = (el.color ?? '').trim();
      if (common === null) common = color;
      else if (common.toLowerCase() !== color.toLowerCase()) return '';
    }
    return common || '';
  }

  private applyColorToSelection(canvas: CanvasLike, color: string): void {
    for (const el of Array.from(canvas.selection)) {
      try {
        if (typeof el.setColor === 'function') {
          el.setColor(color);
        } else {
          el.color = color;
        }
      } catch (err) {
      console.error('[tommyuan-canvas-enhancer] apply color', err);
      }
    }
    try {
      canvas.requestFrame();
      canvas.requestSave();
    } catch {
      /* ignore */
    }
  }

  /* ------------------------- 原生对齐菜单排序 ------------------------- */

  private readonly nativeAlignIconMap: Record<string, string> = {
    'lucide-align-start-vertical': 'left',
    'lucide-align-end-vertical': 'right',
    'lucide-align-start-horizontal': 'top',
    'lucide-align-end-horizontal': 'bottom',
    // 原生按“移动方向”命名图标，插件按排列后的方向命名居中动作：
    // 横向中线图标的原生处理器只改 Y，对应水平居中；纵向中线图标只改 X，对应垂直居中。
    'lucide-align-center-horizontal': 'horizontalCenter',
    'lucide-align-center-vertical': 'verticalCenter',
    'distribute-space-horizontal': 'distributeHorizontal',
    'distribute-space-vertical': 'distributeVertical',
    'stack-horizontal': 'arrangeHorizontal',
    'stack-vertical': 'arrangeVertical',
    'lucide-layout-grid': 'arrangeGrid',
    'stretch-horizontal': 'justifyHorizontal',
    'stretch-vertical': 'justifyVertical',
  };

  private readonly nativeAlignOrder: string[][] = [
    ['left', 'right', 'top', 'bottom'],
    ['horizontalCenter', 'verticalCenter'],
    ['distributeHorizontal', 'distributeVertical'],
    ['arrangeHorizontal', 'arrangeVertical', 'arrangeGrid'],
    ['justifyHorizontal', 'justifyVertical'],
  ];

  private hookNativeAlignMenu(menu: CanvasMenuLike): void {
    const alignBtn = Array.from(
      menu.menuEl.querySelectorAll(':scope > button'),
    ).find((btn) => btn.querySelector('svg.lucide-align-start-vertical')) as
      | HTMLElement
      | undefined;
    if (!alignBtn) return;
    if (this.alignMenuHooks.has(alignBtn)) return;
    this.alignMenuHooks.add(alignBtn);
    alignBtn.addEventListener('click', () => {
      try {
        this.reorderNativeAlignMenu();
      } catch (err) {
      console.error('[tommyuan-canvas-enhancer] align menu order', err);
      }
    });
  }

  private reorderNativeAlignMenu(): void {
    const menus = Array.from(activeDocument.querySelectorAll<HTMLElement>('.menu')).filter(
      (m) =>
        m.querySelector('.menu-item[data-section="align-h"]') &&
        m.querySelector('.menu-item[data-section="align-v"]'),
    );
    const menuEl = menus[menus.length - 1];
    if (!menuEl) return;
    if (menuEl.dataset.ceAlignReordered === '1') return;
    const scroll = menuEl.querySelector<HTMLElement>('.menu-scroll');
    if (!scroll) return;
    const allItems = Array.from(scroll.querySelectorAll<HTMLElement>('.menu-item'));
    const byAction = new Map<string, HTMLElement>();
    for (const item of allItems) {
      const svg = item.querySelector('svg');
      if (!svg) continue;
      for (const [iconClass, action] of Object.entries(this.nativeAlignIconMap)) {
        if (svg.classList.contains(iconClass)) {
          byAction.set(action, item);
          break;
        }
      }
    }
    if (!byAction.size) return;

    // 原生项的文字与图标方向不一致：把两个居中项的标题对调到与图标、实际效果一致。
    for (const actionId of ['horizontalCenter', 'verticalCenter'] as const) {
      const item = byAction.get(actionId);
      const label = ALIGN_ACTIONS.find((action) => action.id === actionId)?.label;
      const titleEl = item?.querySelector('.menu-item-title');
      if (item && label && titleEl) {
        titleEl.textContent = label;
        item.setAttribute('aria-label', label);
      }
    }

    const used = new Set<HTMLElement>();
    const createGroup = () => {
      const g = createDiv();
      g.className = 'menu-group';
      return g;
    };
    const createSeparator = () => {
      const sep = createDiv();
      sep.className = 'menu-separator';
      return sep;
    };

    scroll.replaceChildren();
    let firstGroup = true;
    for (const groupActions of this.nativeAlignOrder) {
      const items: HTMLElement[] = [];
      for (const action of groupActions) {
        const item = byAction.get(action);
        if (item && !used.has(item)) {
          items.push(item);
          used.add(item);
        }
      }
      if (!items.length) continue;
      if (!firstGroup) scroll.appendChild(createSeparator());
      const group = createGroup();
      for (const item of items) group.appendChild(item);
      scroll.appendChild(group);
      firstGroup = false;
    }
    // 保留可能未被识别的菜单项（兼容不同 Obsidian 版本）
    const remaining = allItems.filter((el) => !used.has(el));
    if (remaining.length) {
      if (!firstGroup) scroll.appendChild(createSeparator());
      const group = createGroup();
      for (const item of remaining) group.appendChild(item);
      scroll.appendChild(group);
    }
    menuEl.dataset.ceAlignReordered = '1';
  }

  /* ---------------------------- 样式面板 ---------------------------- */

  private toggleStylePanel(menu: CanvasMenuLike, anchor: HTMLElement, canvas: CanvasLike): void {
    if (this.currentPanel && this.currentAnchor === anchor) {
      this.closeStylePanel();
      return;
    }
    this.closeStylePanel();
    anchor.classList.add('is-active');

    const panel = menu.menuEl.createDiv({ cls: 'canvas-submenu ce-panel' });
    this.currentPanel = panel;
    this.currentAnchor = anchor;

    const rerender = () => {
      if (!panel.isConnected) return;
      panel.empty();
      this.buildPanelContent(panel, canvas, rerender);
    };
    rerender();

    this.installOutsideClose(panel, anchor);
  }

  private installOutsideClose(panel: HTMLElement, anchor: HTMLElement): void {
    this.outsideTimer = window.setTimeout(() => {
      const handler = (ev: PointerEvent) => {
        if (!panel.isConnected) {
          this.closeStylePanel();
          return;
        }
        const target = ev.target as Node | null;
        if (target && (panel.contains(target) || anchor.contains(target))) return;
        this.closeStylePanel();
      };
      this.outsideHandler = handler;
      activeDocument.addEventListener('pointerdown', handler, true);
    }, 0);
  }

  /* -------------------------- 拆分 / 合并面板 -------------------------- */

  private getNodeOpsActions(canvas: CanvasLike, kind: NodeOpsKind): NodeOpsAction[] {
    const mgr = this.plugin.manager;
    if (kind === 'split') {
      const modes: Array<{ mode: SplitMode; label: string }> = [
        { mode: 'line', label: '以每行来拆分' },
        { mode: 'blank-line', label: '以空行来拆分' },
        { mode: 'delimiter', label: '以分隔符（---）来拆分' },
      ];
      return modes.map(({ mode, label }) => ({
        label,
        run: () => mgr.splitNode(canvas, mode),
      }));
    }
    const modes: Array<{ mode: MergeMode; label: string }> = [
      { mode: 'tight', label: '合并后，贴着合' },
      { mode: 'spaced', label: '合并后，隔着合' },
    ];
    return modes.map(({ mode, label }) => ({
      label,
      run: () => mgr.mergeNodes(canvas, mode),
    }));
  }

  private runNodeOpsAction(action: NodeOpsAction): void {
    void action.run().catch((err: unknown) => {
      console.error('[tommyuan-canvas-enhancer] node operation', err);
    });
  }

  /** 工具栏按钮下方的小面板：只展示当前功能的选项，点击任一项立即执行。 */
  private toggleNodeOpsPanel(
    menu: CanvasMenuLike,
    anchor: HTMLElement,
    canvas: CanvasLike,
    kind: NodeOpsKind,
  ): void {
    if (this.currentPanel && this.currentAnchor === anchor) {
      this.closeStylePanel();
      return;
    }
    this.closeStylePanel();
    anchor.classList.add('is-active');

    const panel = menu.menuEl.createDiv({
      cls: 'canvas-submenu ce-panel ce-node-ops-panel',
    });
    this.currentPanel = panel;
    this.currentAnchor = anchor;

    const section = panel.createDiv({ cls: 'ce-panel-section' });
    section.createDiv({
      cls: 'ce-panel-title ce-node-ops-title',
      text: kind === 'split' ? '拆分节点' : '合并节点',
    });
    const list = section.createDiv({ cls: 'ce-node-ops-options' });
    for (const action of this.getNodeOpsActions(canvas, kind)) {
      const btn = list.createEl('button', {
        cls: 'ce-node-op-btn',
        text: action.label,
        attr: { type: 'button' },
      });
      btn.addEventListener('click', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        this.closeStylePanel();
        this.runNodeOpsAction(action);
      });
    }
    this.installOutsideClose(panel, anchor);
  }

  /** 右键菜单选中功能后，用原生 Obsidian 菜单在鼠标位置展示同一组选项。 */
  openNodeOpsMenu(
    canvas: CanvasLike,
    kind: NodeOpsKind,
    evt?: MouseEvent | KeyboardEvent,
  ): void {
    const actions = this.getNodeOpsActions(canvas, kind);
    const menu = new Menu();
    menu.addItem((item) => {
      item.setTitle(kind === 'split' ? '拆分节点' : '合并节点').setIsLabel(true);
    });
    for (const action of actions) {
      menu.addItem((item) => {
        item.setTitle(action.label).onClick(() => {
          this.runNodeOpsAction(action);
        });
      });
    }
    const mouse = evt as MouseEvent | undefined;
    const hasPosition =
      mouse &&
      typeof mouse.clientX === 'number' &&
      typeof mouse.clientY === 'number' &&
      (mouse.clientX !== 0 || mouse.clientY !== 0);
    const canvasRect = canvas.wrapperEl.getBoundingClientRect();
    const x = hasPosition ? mouse.clientX : canvasRect.left + canvasRect.width / 2;
    const y = hasPosition ? mouse.clientY : canvasRect.top + canvasRect.height / 2;
    // 等原生右键菜单先处理完此次点击并关闭，再弹出选项。
    window.setTimeout(() => {
      menu.showAtPosition({ x, y });
    }, 0);
  }

  closeStylePanel(): void {
    if (this.outsideTimer !== null) {
      window.clearTimeout(this.outsideTimer);
      this.outsideTimer = null;
    }
    if (this.outsideHandler) {
      activeDocument.removeEventListener('pointerdown', this.outsideHandler, true);
      this.outsideHandler = null;
    }
    this.currentPanel?.remove();
    this.currentAnchor?.classList.remove('is-active');
    this.currentPanel = null;
    this.currentAnchor = null;
  }

  closeAllPanels(): void {
    this.closeStylePanel();
  }

  private buildPanelContent(
    panel: HTMLElement,
    canvas: CanvasLike,
    rerender: () => void,
  ): void {
    const mgr = this.plugin.manager;
    const settings = this.plugin.settings;
    const selNodes = mgr.selectedNodes(canvas);
    const selEdges = mgr.selectedEdges(canvas);

    if (settings.enableNodeStyles && selNodes.length > 0) {
      const section = panel.createDiv({ cls: 'ce-panel-section' });
      section.createDiv({ cls: 'ce-panel-title', text: '节点样式' });

      const shapeTargets = selNodes.filter((n) => !isGroupNode(n));
      if (shapeTargets.length > 0) {
        const current = commonValue(shapeTargets.map((n) => getNodeStyle(n).shape));
        this.addSwatchRow(section, '形状', SHAPE_OPTIONS, current, (value) => {
          mgr.applyNodeStylePatch(canvas, shapeTargets, {
            shape: (value as NodeShape | undefined) ?? null,
          });
          rerender();
        });
      }

      const borderCurrent = commonValue(selNodes.map((n) => getNodeStyle(n).border));
      this.addSwatchRow(section, '边框', BORDER_OPTIONS, borderCurrent, (value) => {
        mgr.applyNodeStylePatch(canvas, selNodes, {
          border: (value as NodeBorder | undefined) ?? null,
        });
        rerender();
      });

      const widthCurrent = commonValue(selNodes.map((n) => getNodeStyle(n).width));
      this.addSwatchRow(section, '粗细', NODE_WIDTH_OPTIONS, widthCurrent, (value) => {
        mgr.applyNodeStylePatch(canvas, selNodes, {
          width: (value as NodeBorderWidth | undefined) ?? null,
        });
        rerender();
      });

      if (selNodes.some((n) => hasStyle(n))) {
        const footer = section.createDiv({ cls: 'ce-panel-footer' });
        const resetBtn = footer.createEl('button', {
          cls: 'ce-reset-btn',
          text: '重置节点样式',
          attr: { type: 'button' },
        });
        resetBtn.addEventListener('click', (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          mgr.applyNodeStylePatch(canvas, selNodes, {
            shape: null,
            border: null,
            width: null,
          });
          rerender();
        });
      }
    }

    if (settings.enableEdgeStyles && selEdges.length > 0) {
      const section = panel.createDiv({ cls: 'ce-panel-section' });
      section.createDiv({ cls: 'ce-panel-title', text: '边样式' });

      const lineCurrent = commonValue(selEdges.map((e) => getEdgeStyle(e).line));
      this.addSwatchRow(section, '线条', EDGE_LINE_OPTIONS, lineCurrent, (value) => {
        mgr.applyEdgeStylePatch(canvas, selEdges, {
          line: (value as EdgeLine | undefined) ?? null,
        });
        rerender();
      });

      const widthCurrent = commonValue(selEdges.map((e) => getEdgeStyle(e).width));
      this.addSwatchRow(section, '粗细', EDGE_WIDTH_OPTIONS, widthCurrent, (value) => {
        mgr.applyEdgeStylePatch(canvas, selEdges, {
          width: (value as EdgeLineWidth | undefined) ?? null,
        });
        rerender();
      });

      if (selEdges.some((e) => hasStyle(e))) {
        const footer = section.createDiv({ cls: 'ce-panel-footer' });
        const resetBtn = footer.createEl('button', {
          cls: 'ce-reset-btn',
          text: '重置边样式',
          attr: { type: 'button' },
        });
        resetBtn.addEventListener('click', (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          mgr.applyEdgeStylePatch(canvas, selEdges, { line: null, width: null });
          rerender();
        });
      }
    }
  }

  private addSwatchRow(
    section: HTMLElement,
    label: string,
    options: SwatchOption[],
    activeValue: string | undefined | null,
    onSelect: (value: string | undefined) => void,
  ): void {
    const row = section.createDiv({ cls: 'ce-swatch-row' });
    row.createSpan({ cls: 'ce-swatch-label', text: label });
    for (const option of options) {
      const active = activeValue === option.value;
      const btn = row.createEl('button', {
        cls: 'ce-swatch' + (active ? ' is-active' : ''),
        attr: {
          type: 'button',
          'aria-label': option.label,
          'data-tooltip-position': 'top',
        },
      });
      if (option.icon === 'ce-shape-hexagon') {
        const svg = createSvg('svg');
        svg.classList.add('ce-swatch-icon', 'ce-shape-hexagon');
        svg.setAttribute('viewBox', '0 0 16 14');
        svg.setAttribute('aria-hidden', 'true');
        const polygon = createSvg('polygon');
        polygon.setAttribute('points', '4,0.75 12,0.75 15.25,7 12,13.25 4,13.25 0.75,7');
        svg.appendChild(polygon);
        btn.appendChild(svg);
      } else {
        btn.createDiv({ cls: 'ce-swatch-icon ' + option.icon });
      }
      btn.addEventListener('click', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        const next =
          activeValue === option.value && option.value !== undefined ? undefined : option.value;
        onSelect(next);
      });
    }
  }
}
