import { CanvasLike, RightSidebarControlId } from '../types';
import {
  normalizeRightSidebarHidden,
  normalizeRightSidebarOrder,
} from '../right-sidebar-order';

const WRAPPER_RELOCATED_CLASS = 'ce-sidebar-add-controls-moved';
const ADD_GROUP_CLASS = 'ce-canvas-add-controls';
const MOVED_ADD_ITEM_CLASS = 'canvas-control-item ce-canvas-add-item';
const MOVED_ADD_MARKER_CLASS = 'ce-canvas-add-item';
const CUSTOM_GROUP_CLASS = 'canvas-control-group mod-raised ce-right-sidebar-custom-group';
const CUSTOM_GROUP_MARKER_CLASS = 'ce-right-sidebar-custom-group';
const HIDDEN_ITEM_CLASS = 'ce-right-control-hidden';
const SOURCE_GROUP_HIDDEN_CLASS = 'ce-right-control-source-hidden';
const NATIVE_CARD_MENU_SELECTOR = ':scope > .canvas-card-menu';
const NATIVE_ADD_BUTTON_CLASS = 'canvas-card-menu-button';
const NATIVE_ADD_BUTTON_MODIFIER_CLASS = 'mod-draggable';
const NATIVE_ADD_BUTTON_TOOLTIP_POSITION = 'top';
const SEARCH_GROUP_MARKER_CLASS = 'ce-search-control';

export interface RightSidebarControlsOptions {
  /** 是否把底部三个原生添加按钮迁入右侧控制栏。 */
  relocateAddButtons: boolean;
  /** 是否按 order / hidden 自定义右侧控制栏。 */
  customize: boolean;
  order: readonly RightSidebarControlId[];
  hidden: readonly RightSidebarControlId[];
}

export function rightSidebarControlsSignature(
  options: RightSidebarControlsOptions,
  searchEnabled: boolean,
): string {
  return JSON.stringify([
    options.relocateAddButtons,
    options.customize,
    options.order,
    options.hidden,
    searchEnabled,
  ]);
}

interface RelocatedAddButton {
  el: HTMLElement;
  originalNextSibling: Node | null;
  originalClassName: string;
  originalTooltipPosition: string | null;
}

interface MovedControl {
  id: RightSidebarControlId;
  el: HTMLElement;
  originalParent: HTMLElement;
  originalNextSibling: Node | null;
  /** 搜索按钮的原生外层分组整体移动，避免破坏 CanvasSearchPanel 的销毁逻辑。 */
  atomicWrapper: boolean;
  moved: boolean;
}

interface NativeControlRefs {
  quickSettingsButton?: { el?: HTMLElement };
  undoButton?: { el?: HTMLElement };
  redoButton?: { el?: HTMLElement };
}

const ICON_CONTROL_IDS: Readonly<Record<string, RightSidebarControlId>> = {
  'lucide-settings': 'canvasSettings',
  'lucide-lock': 'canvasSettings',
  'lucide-plus': 'zoomIn',
  'lucide-rotate-cw': 'zoomReset',
  'lucide-rotate-ccw': 'zoomReset',
  'lucide-maximize': 'zoomToFit',
  'lucide-maximize-2': 'zoomToFit',
  'lucide-minus': 'zoomOut',
  'lucide-undo-2': 'undo',
  'lucide-undo': 'undo',
  'lucide-redo-2': 'redo',
  'lucide-redo': 'redo',
  'lucide-help-circle': 'help',
  'lucide-circle-help': 'help',
  'lucide-sticky-note': 'addCard',
  'lucide-file-text': 'addNote',
  'lucide-file-image': 'addMedia',
};

function controlIdByIcon(el: HTMLElement): RightSidebarControlId | null {
  const svg = el.querySelector<SVGElement>(':scope > svg');
  if (!svg) return null;
  for (const cls of Array.from(svg.classList)) {
    const id = ICON_CONTROL_IDS[cls];
    if (id) return id;
  }
  return null;
}

/**
 * 原生控制项所在的组（按 Obsidian 1.16.2 的顺序）以及组内原生顺序。
 * 仅用于清理旧实例遗留的 DOM，让新的接管器可以从完整的原生 DOM 重新开始。
 */
const NATIVE_GROUP_ORDERS: readonly (readonly RightSidebarControlId[])[] = [
  ['canvasSettings'],
  ['zoomIn', 'zoomReset', 'zoomToFit', 'zoomOut'],
  ['undo', 'redo'],
  ['help'],
];

function nativeGroupIndex(id: RightSidebarControlId): number {
  return NATIVE_GROUP_ORDERS.findIndex((ids) => ids.includes(id));
}

function isElement(node: Node): node is HTMLElement {
  return node.nodeType === 1;
}

/**
 * 清理上一次插件实例没有来得及还原的右侧栏 DOM。
 *
 * 正常卸载会由 CanvasRightSidebarControls.destroy 完整还原，不进入这里的处理。
 * 但热重载期间若旧实例已丢失，原生添加按钮会留在插件分组里，原生控件也仍被隐藏；
 * 此时新的接管器既找不到三个原生添加按钮，也无法重新排序。先按原生结构放回节点，
 * 再继续正常的接管流程，就能自动恢复，不必依赖重启 Obsidian。
 */
function restoreStaleRightSidebarArtifacts(
  wrapperEl: HTMLElement,
  controlsEl: HTMLElement,
  nativeMenu: HTMLElement | null,
): void {
  const hasArtifacts =
    wrapperEl.classList.contains(WRAPPER_RELOCATED_CLASS) ||
    !!controlsEl.querySelector(
      `.${HIDDEN_ITEM_CLASS}, .${SOURCE_GROUP_HIDDEN_CLASS}, .${CUSTOM_GROUP_MARKER_CLASS}, .${ADD_GROUP_CLASS}, .${MOVED_ADD_MARKER_CLASS}`,
    );
  if (!hasArtifacts) return;

  // 1. 把迁走的三个原生添加按钮放回底部菜单，恢复原生类名与 tooltip 方向。
  const movedAddButtons = Array.from(
    wrapperEl.querySelectorAll<HTMLElement>(`.${MOVED_ADD_MARKER_CLASS}`),
  );
  if (movedAddButtons.length > 0 && nativeMenu) {
    for (const el of movedAddButtons) {
      el.classList.remove('canvas-control-item', MOVED_ADD_MARKER_CLASS);
      el.classList.add(NATIVE_ADD_BUTTON_CLASS, NATIVE_ADD_BUTTON_MODIFIER_CLASS);
      el.setAttribute('data-tooltip-position', NATIVE_ADD_BUTTON_TOOLTIP_POSITION);
    }
    const existing = Array.from(nativeMenu.children)
      .filter(isElement)
      .filter((el) => el.classList.contains(NATIVE_ADD_BUTTON_CLASS));
    const rankOf = (el: HTMLElement): number => {
      const id = controlIdByIcon(el);
      return id ? ['addCard', 'addNote', 'addMedia'].indexOf(id) : -1;
    };
    const ordered = [...existing, ...movedAddButtons].sort((a, b) => {
      const ar = rankOf(a);
      const br = rankOf(b);
      return (ar < 0 ? Number.MAX_SAFE_INTEGER : ar) - (br < 0 ? Number.MAX_SAFE_INTEGER : br);
    });
    for (const el of ordered) nativeMenu.appendChild(el);
  }

  // 2. 把旧自定义分组里的原生控件放回各自的原生分组，保持组内原生顺序。
  const childElements = Array.from(controlsEl.children).filter(isElement);
  const customGroups = childElements.filter((el) =>
    el.classList.contains(CUSTOM_GROUP_MARKER_CLASS),
  );
  const nativeGroups = childElements.filter(
    (el) =>
      el.classList.contains('canvas-control-group') &&
      !el.classList.contains(CUSTOM_GROUP_MARKER_CLASS) &&
      !el.classList.contains(ADD_GROUP_CLASS) &&
      !el.classList.contains(SEARCH_GROUP_MARKER_CLASS),
  );

  for (const group of customGroups) {
    const displaced = Array.from(group.children)
      .filter(isElement)
      .filter(
        (el) =>
          el.classList.contains('canvas-control-item') &&
          !el.classList.contains('ce-search-toggle'),
      );
    for (const item of displaced) {
      const id = controlIdByIcon(item);
      if (!id) continue;
      const groupIndex = nativeGroupIndex(id);
      const target = nativeGroups[groupIndex];
      if (!target) continue;
      const order = NATIVE_GROUP_ORDERS[groupIndex];
      const rank = order.indexOf(id);
      const next = Array.from(target.children).find((sibling) => {
        if (!isElement(sibling) || !sibling.classList.contains('canvas-control-item')) {
          return false;
        }
        const siblingId = controlIdByIcon(sibling);
        return siblingId !== null && order.indexOf(siblingId) > rank;
      });
      target.insertBefore(item, next ?? null);
    }
    if (!group.querySelector('.canvas-control-item')) group.remove();
  }

  // 3. 撤下旧实例的隐藏类并移除其空容器；搜索按钮由 CanvasSearchPanel 自行重建。
  for (const group of nativeGroups) group.classList.remove(SOURCE_GROUP_HIDDEN_CLASS);
  controlsEl
    .querySelectorAll<HTMLElement>(`.${HIDDEN_ITEM_CLASS}`)
    .forEach((el) => el.classList.remove(HIDDEN_ITEM_CLASS));
  for (const el of childElements) {
    if (el.classList.contains(ADD_GROUP_CLASS)) el.remove();
  }
  wrapperEl.classList.remove(WRAPPER_RELOCATED_CLASS);
}

/**
 * 每个白板右侧控制栏的统一接管器。
 *
 * 1. relocateAddButtons：把底部三个原生按钮（含各自原生事件监听）移入右侧栏，放进
 *    `.canvas-group.mod-raised` 大项；图标继承原生 canvas-control-item 的 16px 尺寸。
 * 2. customize：按设置里的顺序与隐藏集合重排右侧控件。原生按钮及插件添加按钮都直接复用
 *    原 DOM 节点，撤销/重做、白板设定、添加卡片、拖到创建等原生行为不变；搜索按钮连同
 *    自己的原生外层分组整体移动。相邻且来自同一原生分组的可见按钮合并为一个大项，所以
 *    默认布局形成「白板设定｜添加卡片/笔记/媒体｜撤销/重做｜在面板中搜索」四组。
 * 3. destroy：逆序恢复每个按钮的原父节点、原顺序、原类名、原 tooltip 方向，再移除插件分组。
 */
export class CanvasRightSidebarControls {
  readonly signature: string;
  private readonly options: RightSidebarControlsOptions;
  private readonly wrapperEl: HTMLElement;
  private readonly controlsEl: HTMLElement;
  private readonly nativeMenu: HTMLElement | null;
  private readonly relocated: RelocatedAddButton[] = [];
  private addGroupEl: HTMLElement | null = null;
  private items: MovedControl[] = [];
  private sourceGroups = new Set<HTMLElement>();
  private customGroups: HTMLElement[] = [];
  private customizationApplied = false;
  private destroyed = false;

  constructor(canvas: CanvasLike, options: RightSidebarControlsOptions, searchEnabled: boolean) {
    this.options = {
      relocateAddButtons: options.relocateAddButtons,
      customize: options.customize,
      order: normalizeRightSidebarOrder(options.order),
      hidden: normalizeRightSidebarHidden(options.hidden),
    };
    this.signature = rightSidebarControlsSignature(this.options, searchEnabled);
    this.wrapperEl = canvas.wrapperEl;
    if (!this.wrapperEl) throw new Error('Canvas wrapper is unavailable');
    const controlsEl = canvas.canvasControlsEl;
    if (!controlsEl) throw new Error('Canvas controls are unavailable');
    this.controlsEl = controlsEl;
    this.nativeMenu = this.wrapperEl.querySelector<HTMLElement>(NATIVE_CARD_MENU_SELECTOR);
    restoreStaleRightSidebarArtifacts(this.wrapperEl, this.controlsEl, this.nativeMenu);
    try {
      if (this.options.relocateAddButtons) this.relocateNativeAddButtons();
      if (this.options.customize) this.applyCustomization(canvas);
    } catch (err) {
      this.restore();
      this.destroyed = true;
      throw err;
    }
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.restore();
  }

  /* -------------------------- 迁入右侧栏的原生添加按钮 -------------------------- */

  private relocateNativeAddButtons(): void {
    const menu = this.nativeMenu;
    if (!menu) throw new Error('Native canvas card menu is unavailable');
    const buttons = Array.from(menu.children).filter((el): el is HTMLElement =>
      el.classList.contains(NATIVE_ADD_BUTTON_CLASS),
    );
    if (buttons.length !== 3) {
      throw new Error(`Expected 3 native canvas add buttons, found ${buttons.length}`);
    }
    const group = this.controlsEl.createDiv({
      cls: `canvas-control-group mod-raised ${ADD_GROUP_CLASS}`,
    });
    this.addGroupEl = group;
    for (const el of buttons) {
      this.relocated.push({
        el,
        originalNextSibling: el.nextSibling,
        originalClassName: el.className,
        originalTooltipPosition: el.getAttribute('data-tooltip-position'),
      });
      el.className = MOVED_ADD_ITEM_CLASS;
      el.setAttribute('data-tooltip-position', 'left');
      group.appendChild(el);
    }
    this.controlsEl.appendChild(group);
    this.wrapperEl.classList.add(WRAPPER_RELOCATED_CLASS);
  }

  /* ------------------------------ 自定义顺序与隐藏 ------------------------------ */

  private applyCustomization(canvas: CanvasLike): void {
    this.items = this.collectKnownControls(canvas);
    if (this.items.length === 0) return;
    this.customizationApplied = true;
    const hidden = new Set<RightSidebarControlId>(this.options.hidden);
    const byId = new Map<RightSidebarControlId, MovedControl>();
    for (const item of this.items) {
      byId.set(item.id, item);
      item.el.classList.toggle(HIDDEN_ITEM_CLASS, hidden.has(item.id));
    }

    let currentRunOwner: HTMLElement | null = null;
    let currentRunEl: HTMLElement | null = null;
    for (const id of this.options.order) {
      if (hidden.has(id)) continue;
      const item = byId.get(id);
      if (!item || !item.el.isConnected) continue;
      if (item.atomicWrapper) {
        // 搜索控件连同自己的原生分组整体放在指定位置，不作为普通按钮塞入别组。
        this.controlsEl.appendChild(item.el);
        currentRunOwner = null;
        currentRunEl = null;
        continue;
      }
      if (currentRunOwner !== item.originalParent || !currentRunEl) {
        const wrapper = this.controlsEl.createDiv({ cls: CUSTOM_GROUP_CLASS });
        if (item.originalParent === this.addGroupEl) {
          wrapper.classList.add('ce-right-sidebar-add-run');
        }
        this.controlsEl.appendChild(wrapper);
        this.customGroups.push(wrapper);
        currentRunOwner = item.originalParent;
        currentRunEl = wrapper;
      }
      currentRunEl.appendChild(item.el);
      item.moved = true;
    }

    // 原始原生分组保留在 DOM 中供 Obsidian 内部引用，但已迁空的或只含隐藏项的组不占布局。
    for (const group of Array.from(this.sourceGroups)) {
      group.classList.add(SOURCE_GROUP_HIDDEN_CLASS);
    }
  }

  private collectKnownControls(canvas: CanvasLike): MovedControl[] {
    const items: MovedControl[] = [];
    const seen = new Set<RightSidebarControlId>();
    const add = (
      id: RightSidebarControlId | null,
      el: HTMLElement,
      originalParent: HTMLElement,
      atomicWrapper = false,
    ): void => {
      if (!id || seen.has(id)) return;
      seen.add(id);
      items.push({
        id,
        el,
        originalParent,
        originalNextSibling: el.nextSibling,
        atomicWrapper,
        moved: false,
      });
    };

    // 撤销/重做与设置按钮在只读时图标会变化，优先使用原生组件引用识别。
    const refs = canvas as unknown as NativeControlRefs;
    const byElement = new Map<HTMLElement, RightSidebarControlId>();
    if (refs.quickSettingsButton?.el) byElement.set(refs.quickSettingsButton.el, 'canvasSettings');
    if (refs.undoButton?.el) byElement.set(refs.undoButton.el, 'undo');
    if (refs.redoButton?.el) byElement.set(refs.redoButton.el, 'redo');

    for (const childNode of Array.from(this.controlsEl.children)) {
      if (childNode.nodeType !== 1) continue;
      const group = childNode as HTMLElement;
      if (!group.classList.contains('canvas-control-group')) continue;
      if (group === this.addGroupEl || group.classList.contains('ce-search-control')) continue;
      if (group.classList.contains('ce-right-sidebar-custom-group')) continue;
      let hasKnown = false;
      for (const child of Array.from(group.children)) {
        if (child.nodeType !== 1 || !child.classList.contains('canvas-control-item')) continue;
        const itemEl = child as HTMLElement;
        const id = byElement.get(itemEl) ?? controlIdByIcon(itemEl);
        if (!id) continue;
        add(id, itemEl, group);
        hasKnown = true;
      }
      if (hasKnown) this.sourceGroups.add(group);
    }

    if (this.addGroupEl) {
      for (const child of Array.from(this.addGroupEl.children)) {
        if (child.nodeType !== 1) continue;
        add(controlIdByIcon(child as HTMLElement), child as HTMLElement, this.addGroupEl);
      }
      this.sourceGroups.add(this.addGroupEl);
    }

    const searchNode = Array.from(this.controlsEl.children).find(
      (el) =>
        el.classList.contains('canvas-control-group') &&
        el.classList.contains('ce-search-control') &&
        !!el.querySelector('.ce-search-toggle'),
    );
    if (searchNode) add('search', searchNode as HTMLElement, this.controlsEl, true);
    return items;
  }

  /* ---------------------------------- 还原 ---------------------------------- */

  private restore(): void {
    if (this.customizationApplied) this.restoreCustomization();
    if (this.addGroupEl || this.relocated.length > 0) this.restoreRelocation();
  }

  private restoreCustomization(): void {
    let search: MovedControl | null = null;
    for (let i = this.items.length - 1; i >= 0; i--) {
      const item = this.items[i];
      item.el.classList.remove(HIDDEN_ITEM_CLASS);
      if (item.atomicWrapper) {
        search = item;
        continue;
      }
      if (item.moved && item.originalParent) {
        try {
          const anchor =
            item.originalNextSibling?.parentNode === item.originalParent
              ? item.originalNextSibling
              : null;
          item.originalParent.insertBefore(item.el, anchor);
        } catch {
          /* 原生分组若已被销毁则无需恢复 */
        }
      }
    }
    for (const group of this.customGroups) group.remove();
    this.customGroups = [];
    for (const group of Array.from(this.sourceGroups)) {
      group.classList.remove(SOURCE_GROUP_HIDDEN_CLASS);
    }
    if (search && search.el.isConnected) {
      try {
        const anchor =
          search.originalNextSibling?.parentNode === this.controlsEl
            ? search.originalNextSibling
            : null;
        this.controlsEl.insertBefore(search.el, anchor);
      } catch {
        /* ignore */
      }
    }
    this.items = [];
    this.sourceGroups = new Set();
    this.customizationApplied = false;
  }

  private restoreRelocation(): void {
    for (let i = this.relocated.length - 1; i >= 0; i--) {
      const item = this.relocated[i];
      try {
        const parent = this.nativeMenu;
        if (parent) {
          const anchor =
            item.originalNextSibling?.parentNode === parent ? item.originalNextSibling : null;
          parent.insertBefore(item.el, anchor);
        }
        item.el.className = item.originalClassName;
        if (item.originalTooltipPosition === null) {
          item.el.removeAttribute('data-tooltip-position');
        } else {
          item.el.setAttribute('data-tooltip-position', item.originalTooltipPosition);
        }
      } catch {
        /* ignore */
      }
    }
    this.relocated.length = 0;
    this.addGroupEl?.remove();
    this.addGroupEl = null;
    this.wrapperEl.classList.remove(WRAPPER_RELOCATED_CLASS);
  }
}
