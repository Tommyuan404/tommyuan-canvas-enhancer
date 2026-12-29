import { App, getLanguage, Notice, PluginSettingTab, Setting, setIcon } from 'obsidian';
import type { ButtonComponent, DropdownComponent, SettingDefinitionItem, SliderComponent } from 'obsidian';
import type CanvasEnhancerPlugin from './main';
import { CanvasEnhancerSettings, RightSidebarControlId, ToolbarActionId } from './types';
import { DEFAULT_CUSTOM_COLORS, parseColorList } from './utils/colors';
import { ALIGN_ACTIONS, normalizeShortcutSequence } from './canvas/align';
import { normalizeCanvasFontFamily } from './canvas/canvas-font';
import {
  NODE_BACKGROUND_DEFAULT_STRENGTH,
  NODE_BACKGROUND_MAX_STRENGTH,
  NODE_BACKGROUND_MIN_STRENGTH,
  normalizeNodeBackgroundStrength,
} from './canvas/node-background';
import {
  IMPORTED_FONT_FILE_ACCEPT,
  MAX_IMPORTED_FONT_FILE_BYTES,
  normalizeCanvasFontFile,
  quoteCssFontFamily,
} from './canvas/canvas-font-library';
import type { ImportedFontFailureCode } from './canvas/canvas-font-library';
import {
  DOMAIN_MODE_DEFAULT_COEXIST_OPACITY,
  DOMAIN_MODE_DEFAULT_MAX_FONT,
  DOMAIN_MODE_DEFAULT_THRESHOLD,
  DOMAIN_MODE_MAX_COEXIST_OPACITY,
  DOMAIN_MODE_MAX_MAX_FONT,
  DOMAIN_MODE_MAX_THRESHOLD,
  DOMAIN_MODE_MIN_COEXIST_OPACITY,
  DOMAIN_MODE_MIN_MAX_FONT,
  DOMAIN_MODE_MIN_THRESHOLD,
  normalizeDomainModeCoexistOpacity,
  normalizeDomainModeDisplay,
  normalizeDomainModeMaxFont,
  normalizeDomainModeThreshold,
} from './canvas/domain-mode';
import {
  DEFAULT_GROUP_PADDING,
  MAX_GROUP_PADDING,
  MIN_GROUP_PADDING,
  normalizeGroupPadding,
} from './canvas/group-padding';
import { normalizeExportFolder } from './features/high-res-export';
import {
  DEFAULT_HD_EXPORT_QUALITY,
  HD_EXPORT_QUALITY_VALUES,
  normalizeHdExportQuality,
} from './features/high-res-export-plan';
import {
  DEFAULT_TOOLBAR_ORDER,
  moveToolbarAction,
  normalizeToolbarOrder,
} from './toolbar-order';
import {
  DEFAULT_RIGHT_SIDEBAR_HIDDEN,
  DEFAULT_RIGHT_SIDEBAR_ORDER,
  isDefaultRightSidebarLayout,
  moveRightSidebarControl,
  normalizeRightSidebarHidden,
  normalizeRightSidebarOrder,
  toggleRightSidebarHidden,
} from './right-sidebar-order';
import {
  normalizeSettingsLanguage,
  resolveSettingsLanguage,
  SETTINGS_TEXT,
} from './i18n/settings';
import type { OutlineColorCopy } from './i18n/settings';
import {
  setEdgeColorInheritanceEnabled,
} from './canvas/edge-color-inheritance';
import {
  compactHexColorInput,
  isIncompleteHexColorInput,
  normalizeHexColor,
} from './canvas/outline-colors';
import type { OutlineTheme } from './canvas/outline-colors';

const DEFAULT_ALIGN_SHORTCUTS = Object.fromEntries(
  ALIGN_ACTIONS.map((action) => [action.id, '']),
) as CanvasEnhancerSettings['alignShortcuts'];

type OutlineThemeToggleKey = 'enableDarkOutlineColors' | 'enableLightOutlineColors';
type OutlineColorSettingKey =
  | 'darkOutlineColorAll'
  | 'darkOutlineColorNodes'
  | 'darkOutlineColorGroups'
  | 'darkOutlineColorEdges'
  | 'darkGroupLabelBackground'
  | 'lightOutlineColorAll'
  | 'lightOutlineColorNodes'
  | 'lightOutlineColorGroups'
  | 'lightOutlineColorEdges'
  | 'lightGroupLabelBackground';
type OutlineColorCategory = 'all' | 'nodes' | 'groups' | 'edges' | 'groupLabel';

interface OutlineColorInputControl {
  theme: OutlineTheme;
  category: OutlineColorCategory;
  key: OutlineColorSettingKey;
  enabledKey: OutlineThemeToggleKey;
  copy: OutlineColorCopy;
  rowEl: HTMLElement;
  inputEl: HTMLInputElement;
  swatchEl: HTMLSpanElement;
  pickerEl: HTMLInputElement;
  statusEl: HTMLSpanElement;
}

/** 刷新单个轮廓色输入框：可用状态、占位提示与左侧预览色块都只反映已保存的有效值。 */
function refreshOutlineColorInput(
  settings: CanvasEnhancerSettings,
  control: OutlineColorInputControl,
): void {
  const editable =
    settings.enableOutlineColorCustomization === true && settings[control.enabledKey] === true;
  control.inputEl.disabled = !editable;
  control.pickerEl.disabled = !editable;
  control.rowEl.classList.toggle('is-disabled', !editable);

  const stored = normalizeHexColor(settings[control.key]);
  const shared = normalizeHexColor(
    control.theme === 'dark' ? settings.darkOutlineColorAll : settings.lightOutlineColorAll,
  );
  // 统一色只服务节点边框 / 分组边框 / 连线；标签背景是独立项，不继承统一色。
  const effective =
    control.category === 'all' || control.category === 'groupLabel' ? stored : stored || shared;
  control.swatchEl.dataset.state = stored ? 'custom' : effective ? 'inherited' : 'native';
  control.swatchEl.style.setProperty('--ce-outline-swatch-color', effective || 'transparent');
  control.swatchEl.title = effective;
  // 原生颜色控件必须持有合法的六位颜色；未设色时以对应主题的原生轮廓色作为打开时的起点。
  control.pickerEl.value =
    effective || (control.theme === 'dark' ? '#7e7e7e' : '#c0c0c0');
  control.pickerEl.title = effective
    ? `${control.copy.pickColor} · ${effective}`
    : control.copy.pickColor;

  if (control.category === 'all') {
    control.inputEl.placeholder = control.copy.allPlaceholder;
  } else if (control.category === 'groupLabel') {
    control.inputEl.placeholder = control.copy.nativePlaceholder;
  } else {
    control.inputEl.placeholder = shared
      ? control.copy.inheritPlaceholder.replace('{color}', shared)
      : control.copy.nativePlaceholder;
  }
}

export const DEFAULT_SETTINGS: CanvasEnhancerSettings = {
  language: 'auto',
  toolbarOrder: [...DEFAULT_TOOLBAR_ORDER],
  canvasFontFamily: '',
  canvasFontFile: '',
  enableNodeBackground: true,
  nodeBackgroundStrength: NODE_BACKGROUND_DEFAULT_STRENGTH,
  enableNodeStyles: true,
  enableEdgeStyles: true,
  enableMinimap: true,
  enableCanvasSearch: true,
  searchNoteContent: true,
  searchEdgeLabels: true,
  searchGroupLabels: true,
  searchLinks: true,
  enableFlipEdges: true,
  enableSelectConnected: true,
  enableTidy: true,
  enableQuickGroup: true,
  enableCustomGroupPadding: true,
  ignoreEdgesWhenGrouping: true,
  groupPadding: DEFAULT_GROUP_PADDING,
  enableBlankGroupName: true,
  enableGroupFrameRename: true,
  enableSplitNode: true,
  enableMergeNode: true,
  enableGroupLock: true,
  tidyGap: 40,
  tidyColumns: 0,
  enableWheelZoom: true,
  wheelZoomInvert: false,
  enableExtendedZoomOut: true,
  enableZoomIndicator: true,
  enableEscOverview: true,
  enableSidebarAddControls: true,
  enableRightSidebarCustomization: true,
  enableAutoFitNoteNodes: true,
  rightSidebarOrder: [...DEFAULT_RIGHT_SIDEBAR_ORDER],
  rightSidebarHidden: [...DEFAULT_RIGHT_SIDEBAR_HIDDEN],
  enableDomainMode: true,
  domainModeDisplay: 'original',
  domainModeCoexistOpacity: DOMAIN_MODE_DEFAULT_COEXIST_OPACITY,
  domainModeThreshold: DOMAIN_MODE_DEFAULT_THRESHOLD,
  domainModeKeepNativeLabels: true,
  domainModeAnimateFade: false,
  domainModeFollowGroupColor: false,
  domainModeMaxFontSize: DOMAIN_MODE_DEFAULT_MAX_FONT,
  hdExportFolder: '',
  hdExportFileName: 'Pasted image {yyyyMMddHHmmss}',
  hdExportQuality: DEFAULT_HD_EXPORT_QUALITY,
  inheritEdgeColor: true,
  inheritEdgeTargetColor: false,
  enableOutlineColorCustomization: false,
  enableDarkOutlineColors: false,
  darkOutlineColorAll: '',
  darkOutlineColorNodes: '',
  darkOutlineColorGroups: '',
  darkOutlineColorEdges: '',
  darkGroupLabelBackground: '',
  enableLightOutlineColors: false,
  lightOutlineColorAll: '#000000',
  lightOutlineColorNodes: '',
  lightOutlineColorGroups: '',
  lightOutlineColorEdges: '',
  lightGroupLabelBackground: '',
  enableMarqueeSelectEdges: true,
  enableAltClickMove: true,
  enableAltClickJoinLockedGroup: true,
  enableEnhancedConnectionSnap: true,
  enableCustomColors: true,
  customColors: [...DEFAULT_CUSTOM_COLORS],
  enableAlignShortcuts: true,
  enableDragAlignSnap: true,
  enableGroupAwareAlign: true,
  alignShortcuts: { ...DEFAULT_ALIGN_SHORTCUTS },
};

interface DomainNumberInputOptions {
  inputEl: HTMLInputElement;
  min: number;
  max: number;
  ariaLabel: string;
  getSlider: () => SliderComponent | null;
  getValue: () => number;
  setValue: (value: number) => void;
  normalize: (value: unknown) => number;
  save: () => Promise<void>;
}

/**
 * 把紧跟滑块右侧的输入框绑定为可直接填写的数值框：
 * 回车或失去焦点时提交，自动取整并限制到允许范围，同时把滑块移到对应位置并保存。
 */
function bindDomainNumberInput(options: DomainNumberInputOptions): void {
  const { inputEl, normalize, getSlider, getValue } = options;
  inputEl.type = 'number';
  inputEl.min = String(options.min);
  inputEl.max = String(options.max);
  inputEl.step = '1';
  inputEl.inputMode = 'numeric';
  inputEl.addClass('ce-domain-number-input');
  inputEl.setAttribute('aria-label', options.ariaLabel);
  inputEl.value = String(normalize(getValue()));

  inputEl.addEventListener('focus', () => inputEl.select());
  inputEl.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      inputEl.blur();
    }
  });
  inputEl.addEventListener('change', () => {
    const raw = inputEl.value.trim();
    const parsed = raw === '' ? Number.NaN : Number(raw);
    if (!Number.isFinite(parsed)) {
      inputEl.value = String(normalize(getValue()));
      return;
    }
    const next = normalize(parsed);
    inputEl.value = String(next);
    getSlider()?.setValue(next);
    if (next === getValue()) return;
    options.setValue(next);
    void options.save().catch((err: unknown) => {
      console.error('[tommyuan-canvas-enhancer] domain mode number input', err);
    });
  });
}

const SETTINGS_TAB_IDS = [
  'home',
  'style',
  'action',
  'canvas',
  'wheelZoom',
  'domainMode',
  'export',
  'align',
] as const;
type SettingsTabId = (typeof SETTINGS_TAB_IDS)[number];

interface SegmentedSwitchOptions {
  value: boolean;
  onLabel: string;
  offLabel: string;
  ariaLabel: string;
  onChange: (value: boolean) => void | Promise<void>;
}

interface SegmentedSwitchControl {
  /** 仅同步界面显示，不再次触发 onChange（用于互斥开关联动）。 */
  setValue(value: boolean): void;
}

/** 用「关闭 / 开启」分段按钮取代原生滑动开关，状态通过 aria-pressed 表示。 */
function addSegmentedSwitch(setting: Setting, options: SegmentedSwitchOptions): SegmentedSwitchControl {
  setting.settingEl.addClass('ce-setting-switch-row');
  const groupEl = setting.controlEl.createDiv({
    cls: 'ce-setting-switch',
    attr: { role: 'group', 'aria-label': options.ariaLabel },
  });
  const offEl = groupEl.createEl('button', {
    cls: 'ce-setting-switch-option ce-setting-switch-option--off',
    text: options.offLabel,
    attr: { type: 'button', 'aria-pressed': String(!options.value) },
  });
  const onEl = groupEl.createEl('button', {
    cls: 'ce-setting-switch-option ce-setting-switch-option--on',
    text: options.onLabel,
    attr: { type: 'button', 'aria-pressed': String(options.value) },
  });
  let current = options.value;
  const reflect = (): void => {
    offEl.setAttribute('aria-pressed', String(!current));
    onEl.setAttribute('aria-pressed', String(current));
  };
  const commit = (next: boolean): void => {
    if (next === current) return;
    current = next;
    reflect();
    void Promise.resolve(options.onChange(next)).catch((err: unknown) => {
      console.error('[tommyuan-canvas-enhancer] setting switch', err);
    });
  };
  offEl.addEventListener('click', () => commit(false));
  onEl.addEventListener('click', () => commit(true));
  groupEl.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      const next = !current;
      commit(next);
      (next ? onEl : offEl).focus();
    }
  });
  return {
    setValue(next: boolean): void {
      if (next === current) return;
      current = next;
      reflect();
    },
  };
}

export class CanvasEnhancerSettingTab extends PluginSettingTab {
  plugin: CanvasEnhancerPlugin;
  private activeSettingsTab: SettingsTabId = 'home';
  /** 仅控制「现有白板连线批量改色」工具的展开状态，不写入插件设置。 */
  private currentCanvasEdgeToolsExpanded = false;

  constructor(app: App, plugin: CanvasEnhancerPlugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  /**
   * Present the custom layout through the declarative settings API.
   * The single render definition is replaced with the plugin's full control
   * groups, so no deprecated display() override is needed on Obsidian 1.13+.
   */
  getSettingDefinitions(): SettingDefinitionItem[] {
    return [
      {
        name: this.plugin.manifest.name,
        searchable: false,
        render: (setting) => {
          setting.settingEl.addClass('ce-settings-imperative');
          this.renderSettings(setting.settingEl);
        },
      },
    ];
  }

  private renderSettings(containerEl: HTMLElement): void {
    containerEl.empty();

    const settings = this.plugin.settings;
    const language = resolveSettingsLanguage(settings.language, getLanguage());
    const t = SETTINGS_TEXT[language];
    const save = async () => {
      await this.plugin.saveSettings();
    };

    const shellEl = containerEl.createDiv({ cls: 'ce-settings-shell ce-settings-fields' });
    const tabsEl = shellEl.createDiv({
      cls: 'ce-settings-tabs',
      attr: { role: 'tablist', 'aria-label': t.title },
    });
    const panelsEl = shellEl.createDiv({ cls: 'ce-settings-panels' });
    const tabLabels: Record<SettingsTabId, string> = {
      home: t.homeTab,
      style: t.styleEnhancements,
      action: t.actionEnhancements,
      canvas: t.canvasEnhancements,
      wheelZoom: t.wheelZoomHeading,
      domainMode: t.domainModeHeading,
      export: t.highResExportHeading,
      align: t.alignmentShortcuts.heading,
    };
    const tabButtons = {} as Record<SettingsTabId, HTMLButtonElement>;
    const panelEls = {} as Record<SettingsTabId, HTMLElement>;

    for (const id of SETTINGS_TAB_IDS) {
      tabButtons[id] = tabsEl.createEl('button', {
        cls: 'ce-settings-tab',
        text: tabLabels[id],
        attr: {
          type: 'button',
          role: 'tab',
          id: `ce-settings-tab-${id}`,
          'aria-controls': `ce-settings-panel-${id}`,
        },
      });
      panelEls[id] = panelsEl.createEl('section', {
        cls: 'ce-settings-panel',
        attr: {
          role: 'tabpanel',
          id: `ce-settings-panel-${id}`,
          'aria-labelledby': `ce-settings-tab-${id}`,
        },
      });
    }

    const activateTab = (id: SettingsTabId, moveFocus = false): void => {
      this.activeSettingsTab = id;
      for (const item of SETTINGS_TAB_IDS) {
        const active = item === id;
        const button = tabButtons[item];
        const panel = panelEls[item];
        button.classList.toggle('is-active', active);
        button.setAttribute('aria-selected', String(active));
        button.tabIndex = active ? 0 : -1;
        panel.classList.toggle('is-active', active);
        panel.hidden = !active;
      }
      if (moveFocus) tabButtons[id].focus();
    };

    for (const id of SETTINGS_TAB_IDS) {
      const button = tabButtons[id];
      button.addEventListener('click', () => activateTab(id));
      button.addEventListener('keydown', (event) => {
        const index = SETTINGS_TAB_IDS.indexOf(id);
        let target: SettingsTabId | null = null;
        if (event.key === 'ArrowRight') {
          target = SETTINGS_TAB_IDS[(index + 1) % SETTINGS_TAB_IDS.length];
        } else if (event.key === 'ArrowLeft') {
          target = SETTINGS_TAB_IDS[(index - 1 + SETTINGS_TAB_IDS.length) % SETTINGS_TAB_IDS.length];
        } else if (event.key === 'Home') {
          target = SETTINGS_TAB_IDS[0];
        } else if (event.key === 'End') {
          target = SETTINGS_TAB_IDS[SETTINGS_TAB_IDS.length - 1];
        }
        if (!target) return;
        event.preventDefault();
        activateTab(target, true);
      });
    }

    const addGroup = (
      parent: HTMLElement,
      title?: string,
      desc?: string,
    ): { rootEl: HTMLElement; bodyEl: HTMLElement } => {
      const rootEl = parent.createDiv({ cls: 'ce-settings-group' });
      if (title) {
        const headingEl = rootEl.createDiv({ cls: 'ce-settings-group-heading' });
        headingEl.createDiv({
          cls: 'ce-settings-group-title',
          text: title,
          attr: { role: 'heading', 'aria-level': '2' },
        });
        if (desc) headingEl.createDiv({ cls: 'ce-settings-group-desc', text: desc });
      }
      const bodyEl = rootEl.createDiv({ cls: 'ce-settings-group-body' });
      return { rootEl, bodyEl };
    };

    const addSwitch = (
      parent: HTMLElement,
      name: string,
      desc: string,
      value: boolean,
      onChange: (value: boolean) => void | Promise<void>,
      cls?: string,
    ): SegmentedSwitchControl => {
      const setting = new Setting(parent).setName(name).setDesc(desc);
      if (cls) setting.setClass(cls);
      return addSegmentedSwitch(setting, {
        value,
        onLabel: t.toggleOn,
        offLabel: t.toggleOff,
        ariaLabel: name,
        onChange,
      });
    };

    /* ============================== 首页 ============================== */
    const homePanel = panelEls.home;

    {
      const { bodyEl } = addGroup(homePanel);
      new Setting(bodyEl)
        .setName(t.language.name)
        .setDesc(t.language.desc)
        .addDropdown((dropdown) =>
          dropdown
            .addOption('auto', t.language.options.auto)
            .addOption('zh', t.language.options.zh)
            .addOption('en', t.language.options.en)
            .setValue(settings.language)
            .onChange(async (value) => {
              settings.language = normalizeSettingsLanguage(value);
              await save();
              this.update();
            }),
        );
    }

    /* ---------------- 默认颜色自定义 ---------------- */
    const outlineBodyEl = addGroup(homePanel, t.outlineColorsHeading).bodyEl;
    const outlineControls: OutlineColorInputControl[] = [];
    const refreshOutlineControls = (): void => {
      for (const control of outlineControls) refreshOutlineColorInput(settings, control);
    };
    const saveOutlineColors = (): void => {
      refreshOutlineControls();
      void save().catch((err: unknown) => {
        console.error('[tommyuan-canvas-enhancer] outline colors', err);
      });
    };
    const applyOutlineInput = (control: OutlineColorInputControl, raw: string): void => {
      // 输入时实时忽略空白并回写到输入框，例如 "# CD5C5C" 会自动整理为 "#CD5C5C"。
      const trimmed = compactHexColorInput(raw);
      if (control.inputEl.value !== trimmed) control.inputEl.value = trimmed;
      control.rowEl.classList.remove('is-invalid');
      control.statusEl.textContent = '';
      control.inputEl.removeAttribute('aria-invalid');

      if (trimmed === '') {
        if (settings[control.key] !== '') {
          settings[control.key] = '';
          saveOutlineColors();
        } else {
          refreshOutlineControls();
        }
        return;
      }
      const normalized = normalizeHexColor(trimmed);
      if (!normalized) {
        // 正常逐字输入时，尚未写满的颜色（如 "#"、"# CD5"、"CD5C"）先不报错；
        // 只有出现非法字符或位数过多才标红，避免用户还没输入完就看到错误提示。
        if (isIncompleteHexColorInput(trimmed)) return;
        control.rowEl.classList.add('is-invalid');
        control.statusEl.textContent = control.copy.invalidFormat;
        control.inputEl.setAttribute('aria-invalid', 'true');
        return;
      }
      // 六位颜色一旦填满就立即统一为规范小写；三位简写先只补 #，避免打断继续输入六位。
      const digits = trimmed.startsWith('#') ? trimmed.slice(1) : trimmed;
      const nextDisplay = digits.length === 6
        ? normalized
        : trimmed.startsWith('#')
          ? trimmed
          : `#${trimmed}`;
      if (control.inputEl.value !== nextDisplay) control.inputEl.value = nextDisplay;
      if (settings[control.key] !== normalized) {
        settings[control.key] = normalized;
        saveOutlineColors();
      } else {
        refreshOutlineControls();
      }
    };
    const finalizeOutlineInput = (control: OutlineColorInputControl): void => {
      const raw = compactHexColorInput(control.inputEl.value);
      control.rowEl.classList.remove('is-invalid');
      control.statusEl.textContent = '';
      control.inputEl.removeAttribute('aria-invalid');

      const normalized = normalizeHexColor(raw);
      if (normalized) {
        // 失焦或回车提交后，输入框与保存值都统一为规范小写六位（三位简写也会补全）。
        control.inputEl.value = normalized;
        if (settings[control.key] !== normalized) {
          settings[control.key] = normalized;
          saveOutlineColors();
        } else {
          refreshOutlineControls();
        }
        return;
      }
      // 空值合法，表示清除；非空但无效时恢复为上一次保存的有效值，绝不写入无效颜色。
      control.inputEl.value = raw === '' ? '' : normalizeHexColor(settings[control.key]);
      refreshOutlineControls();
    };
    const applyPickedOutlineColor = (control: OutlineColorInputControl, raw: string): void => {
      const normalized = normalizeHexColor(raw);
      if (!normalized) return;
      control.rowEl.classList.remove('is-invalid');
      control.statusEl.textContent = '';
      control.inputEl.removeAttribute('aria-invalid');
      control.inputEl.value = normalized;
      if (settings[control.key] !== normalized) {
        settings[control.key] = normalized;
        saveOutlineColors();
      } else {
        refreshOutlineControls();
      }
    };
    const addOutlineColorRow = (
      theme: OutlineTheme,
      enabledKey: OutlineThemeToggleKey,
      copy: OutlineColorCopy,
      category: OutlineColorCategory,
      name: string,
      desc: string,
      key: OutlineColorSettingKey,
    ): void => {
      const setting = new Setting(outlineBodyEl)
        .setName(name)
        .setDesc(desc)
        .setClass(
          `ce-outline-color-row ce-outline-${theme}-color-row ce-outline-${theme}-${category}-row`,
        );
      setting.addText((text) => {
        const inputEl = text.inputEl;
        inputEl.type = 'text';
        inputEl.autocomplete = 'off';
        inputEl.spellcheck = false;
        // 允许先输入或粘贴带空格的颜色，实时清理后再按七位上限校验。
        inputEl.maxLength = 32;
        inputEl.addClass('ce-outline-color-input');
        inputEl.setAttribute('aria-label', name);
        text.setValue(normalizeHexColor(settings[key]));

        const swatchEl = setting.controlEl.createSpan({ cls: 'ce-outline-color-swatch' });
        const pickerEl = swatchEl.createEl('input', {
          cls: 'ce-outline-color-picker',
          attr: { type: 'color' },
        });
        pickerEl.setAttribute('aria-label', `${copy.pickColor} · ${name}`);
        setting.controlEl.insertBefore(swatchEl, inputEl);
        const statusEl = setting.controlEl.createSpan({ cls: 'ce-outline-color-status' });
        const control: OutlineColorInputControl = {
          theme,
          category,
          key,
          enabledKey,
          copy,
          rowEl: setting.settingEl,
          inputEl,
          swatchEl,
          pickerEl,
          statusEl,
        };
        outlineControls.push(control);

        pickerEl.addEventListener('input', () => applyPickedOutlineColor(control, pickerEl.value));
        pickerEl.addEventListener('change', () => applyPickedOutlineColor(control, pickerEl.value));
        text.onChange((value) => applyOutlineInput(control, value));
        inputEl.addEventListener('blur', () => finalizeOutlineInput(control));
        inputEl.addEventListener('keydown', (event) => {
          if (event.key === 'Enter') {
            event.preventDefault();
            inputEl.blur();
          }
        });
      });
    };
    const addOutlineTheme = (theme: OutlineTheme, copy: OutlineColorCopy): void => {
      const enabledKey: OutlineThemeToggleKey =
        theme === 'dark' ? 'enableDarkOutlineColors' : 'enableLightOutlineColors';
      addSwitch(
        outlineBodyEl,
        copy.name,
        copy.desc,
        settings[enabledKey] === true,
        (value) => {
          settings[enabledKey] = value;
          saveOutlineColors();
        },
        `ce-outline-theme-row ce-outline-${theme}-theme-row`,
      );

      const keys: Record<OutlineColorCategory, OutlineColorSettingKey> =
        theme === 'dark'
          ? {
              all: 'darkOutlineColorAll',
              nodes: 'darkOutlineColorNodes',
              groups: 'darkOutlineColorGroups',
              edges: 'darkOutlineColorEdges',
              groupLabel: 'darkGroupLabelBackground',
            }
          : {
              all: 'lightOutlineColorAll',
              nodes: 'lightOutlineColorNodes',
              groups: 'lightOutlineColorGroups',
              edges: 'lightOutlineColorEdges',
              groupLabel: 'lightGroupLabelBackground',
            };
      addOutlineColorRow(theme, enabledKey, copy, 'all', copy.all.name, copy.all.desc, keys.all);
      addOutlineColorRow(
        theme,
        enabledKey,
        copy,
        'nodes',
        copy.nodes.name,
        copy.nodes.desc,
        keys.nodes,
      );
      addOutlineColorRow(
        theme,
        enabledKey,
        copy,
        'groups',
        copy.groups.name,
        copy.groups.desc,
        keys.groups,
      );
      addOutlineColorRow(
        theme,
        enabledKey,
        copy,
        'groupLabel',
        copy.groupLabel.name,
        copy.groupLabel.desc,
        keys.groupLabel,
      );
      addOutlineColorRow(
        theme,
        enabledKey,
        copy,
        'edges',
        copy.edges.name,
        copy.edges.desc,
        keys.edges,
      );
    };

    addSwitch(
      outlineBodyEl,
      t.outlineColorsMaster.name,
      t.outlineColorsMaster.desc,
      settings.enableOutlineColorCustomization === true,
      (value) => {
        settings.enableOutlineColorCustomization = value;
        saveOutlineColors();
      },
      'ce-outline-master-row',
    );
    addOutlineTheme('dark', t.outlineDarkColors);
    addOutlineTheme('light', t.outlineLightColors);
    refreshOutlineControls();

    /* ---------------- 现有白板连线批量改色 ---------------- */
    const edgeTools = t.currentCanvasEdgeTools;
    // 独立分组卡片：与上方「默认颜色自定义」分开，不再共用同一个大栏。
    const edgeToolsBodyEl = addGroup(homePanel).bodyEl;
    addSwitch(
      edgeToolsBodyEl,
      edgeTools.name,
      edgeTools.desc,
      this.currentCanvasEdgeToolsExpanded,
      (value) => {
        this.currentCanvasEdgeToolsExpanded = value;
        refreshEdgeTools();
      },
      'ce-current-canvas-edge-tools-toggle',
    );

    const resetEdgesSetting = new Setting(edgeToolsBodyEl)
      .setClass('ce-current-canvas-edge-action ce-current-canvas-edge-reset')
      .setName(edgeTools.resetName)
      .setDesc(edgeTools.resetDesc);
    const resetEdgesButton = resetEdgesSetting.controlEl.createEl('button', {
      cls: 'ce-current-canvas-edge-button ce-current-canvas-edge-reset-button',
      text: edgeTools.resetButton,
      attr: { type: 'button' },
    });

    const customEdgesSetting = new Setting(edgeToolsBodyEl)
      .setClass('ce-current-canvas-edge-action ce-current-canvas-edge-custom')
      .setName(edgeTools.customName)
      .setDesc(edgeTools.customDesc);
    const edgeColorTriggerEl = customEdgesSetting.controlEl.createDiv({
      cls: 'ce-current-canvas-edge-color-trigger',
    });
    const chooseEdgeColorButton = edgeColorTriggerEl.createEl('button', {
      cls: 'ce-current-canvas-edge-button ce-current-canvas-edge-color-button',
      text: edgeTools.chooseColor,
      attr: { type: 'button', tabindex: '-1', 'aria-hidden': 'true' },
    });
    const edgeColorPickerEl = edgeColorTriggerEl.createEl('input', {
      cls: 'ce-current-canvas-edge-color-picker',
      attr: { type: 'color' },
    });
    edgeColorPickerEl.setAttribute('aria-label', edgeTools.chooseColor);
    edgeColorPickerEl.value =
      normalizeHexColor(settings.darkOutlineColorEdges) ||
      normalizeHexColor(settings.lightOutlineColorEdges) ||
      normalizeHexColor(settings.customColors[0]) ||
      '#ff6b6b';

    const edgeToolsStatusEl = edgeToolsBodyEl.createDiv({
      cls: 'ce-current-canvas-edge-status',
      attr: { role: 'status', 'aria-live': 'polite' },
    });
    const setEdgeToolsStatus = (text: string, state = 'info'): void => {
      edgeToolsStatusEl.textContent = text;
      edgeToolsStatusEl.dataset.state = state;
      edgeToolsStatusEl.hidden = !text;
    };
    const getEdgeToolsBlockReason = (
      canvas: ReturnType<CanvasEnhancerPlugin['manager']['getActiveCanvas']>,
    ): string => {
      if (!canvas) return edgeTools.noCanvas;
      if (canvas.readonly) return edgeTools.readonly;
      if (canvas.edges.size === 0) return edgeTools.noEdges;
      return '';
    };
    const refreshEdgeTools = (): void => {
      const expanded = this.currentCanvasEdgeToolsExpanded;
      // 两个操作始终显示；大栏关闭时仅变灰禁用，和颜色子项关闭时保持一致。
      resetEdgesSetting.settingEl.hidden = false;
      customEdgesSetting.settingEl.hidden = false;
      if (!expanded) {
        resetEdgesButton.disabled = true;
        chooseEdgeColorButton.disabled = true;
        edgeColorPickerEl.disabled = true;
        edgeColorTriggerEl.classList.add('is-disabled');
        resetEdgesSetting.settingEl.addClass('is-disabled');
        customEdgesSetting.settingEl.addClass('is-disabled');
        setEdgeToolsStatus('');
        return;
      }
      resetEdgesSetting.settingEl.removeClass('is-disabled');
      customEdgesSetting.settingEl.removeClass('is-disabled');
      const reason = getEdgeToolsBlockReason(this.plugin.manager.getActiveCanvas());
      const disabled = reason !== '';
      resetEdgesButton.disabled = disabled;
      chooseEdgeColorButton.disabled = disabled;
      edgeColorPickerEl.disabled = disabled;
      edgeColorTriggerEl.classList.toggle('is-disabled', disabled);
      setEdgeToolsStatus(reason, reason ? 'warning' : '');
    };

    resetEdgesButton.addEventListener('click', () => {
      const canvas = this.plugin.manager.getActiveCanvas();
      const reason = getEdgeToolsBlockReason(canvas);
      if (!canvas || reason) {
        setEdgeToolsStatus(reason || edgeTools.noCanvas, 'warning');
        return;
      }
      const result = this.plugin.manager.recolorAllEdges(canvas, null);
      if (result.changed > 0 && result.failed > 0) {
        setEdgeToolsStatus(
          edgeTools.statusPartial
            .replace('{changed}', String(result.changed))
            .replace('{failed}', String(result.failed)),
          'warning',
        );
        return;
      }
      if (result.failed > 0) {
        setEdgeToolsStatus(edgeTools.statusFailed, 'warning');
        return;
      }
      if (!result.applied) {
        setEdgeToolsStatus(result.readonly ? edgeTools.readonly : edgeTools.noCanvas, 'warning');
        return;
      }
      if (result.changed > 0) {
        setEdgeToolsStatus(edgeTools.statusReset.replace('{count}', String(result.changed)), 'success');
      } else {
        setEdgeToolsStatus(edgeTools.statusResetUnchanged, 'info');
      }
    });

    edgeColorPickerEl.addEventListener('change', () => {
      const color = normalizeHexColor(edgeColorPickerEl.value);
      if (!color) return;
      const canvas = this.plugin.manager.getActiveCanvas();
      const reason = getEdgeToolsBlockReason(canvas);
      if (!canvas || reason) {
        setEdgeToolsStatus(reason || edgeTools.noCanvas, 'warning');
        return;
      }
      const result = this.plugin.manager.recolorAllEdges(canvas, color);
      edgeColorPickerEl.value = color;
      if (result.changed > 0 && result.failed > 0) {
        setEdgeToolsStatus(
          edgeTools.statusPartial
            .replace('{changed}', String(result.changed))
            .replace('{failed}', String(result.failed)),
          'warning',
        );
        return;
      }
      if (result.failed > 0) {
        setEdgeToolsStatus(edgeTools.statusFailed, 'warning');
        return;
      }
      if (!result.applied) {
        setEdgeToolsStatus(result.readonly ? edgeTools.readonly : edgeTools.noCanvas, 'warning');
        return;
      }
      if (result.changed > 0) {
        setEdgeToolsStatus(
          edgeTools.statusCustom.replace('{count}', String(result.changed)).replace('{color}', color),
          'success',
        );
      } else {
        setEdgeToolsStatus(edgeTools.statusCustomUnchanged.replace('{color}', color), 'info');
      }
    });

    refreshEdgeTools();

    /* ---------------- 小地图 ---------------- */
    const minimapBodyEl = addGroup(homePanel, t.minimapHeading).bodyEl;
    addSwitch(
      minimapBodyEl,
      t.minimap.name,
      t.minimap.desc,
      settings.enableMinimap,
      async (value) => {
        settings.enableMinimap = value;
        await save();
      },
    );

    /* ---------------- 插件工具栏按钮排序 ---------------- */
    const toolbarBodyEl = addGroup(homePanel, t.toolbarOrderHeading).bodyEl;
    toolbarBodyEl.createEl('p', {
      cls: 'setting-item-description ce-toolbar-order-desc',
      text: t.toolbarOrderDesc,
    });
    const orderPanelEl = toolbarBodyEl.createDiv({
      cls: 'ce-order-panel ce-toolbar-order-panel',
    });
    const orderListEl = orderPanelEl.createDiv({
      cls: 'ce-toolbar-order-list',
      attr: { role: 'list' },
    });
    const footerEl = orderPanelEl.createDiv({ cls: 'ce-toolbar-order-footer' });
    const resetButton = footerEl.createEl('button', {
      cls: 'ce-toolbar-order-reset',
      text: t.toolbarOrderReset,
      attr: { type: 'button' },
    });
    let draggedToolbarId: ToolbarActionId | null = null;

    const updateToolbarOrder = (next: readonly ToolbarActionId[]): void => {
      settings.toolbarOrder = normalizeToolbarOrder(next);
      renderToolbarOrder();
      void save().catch((err: unknown) => {
        console.error('[tommyuan-canvas-enhancer] toolbar order', err);
      });
    };

    function renderToolbarOrder(): void {
      orderListEl.empty();
      const order = normalizeToolbarOrder(settings.toolbarOrder);
      resetButton.disabled = order.every((id, index) => id === DEFAULT_TOOLBAR_ORDER[index]);

      order.forEach((actionId, index) => {
        const label = t.toolbarOrderItems[actionId];
        const item = orderListEl.createDiv({
          cls: 'ce-toolbar-order-item',
          attr: {
            role: 'listitem',
            draggable: 'true',
            'data-toolbar-action': actionId,
          },
        });
        const handle = item.createSpan({
          cls: 'ce-toolbar-order-handle',
          attr: { 'aria-hidden': 'true' },
        });
        setIcon(handle, 'lucide-grip-vertical');
        item.createSpan({ cls: 'ce-toolbar-order-label', text: label });
        const controls = item.createDiv({ cls: 'ce-toolbar-order-controls' });
        const up = controls.createEl('button', {
          cls: 'clickable-icon ce-toolbar-order-btn ce-toolbar-order-up',
          attr: {
            type: 'button',
            'aria-label': `${t.toolbarMoveUp} — ${label}`,
            'data-tooltip-position': 'top',
          },
        });
        setIcon(up, 'lucide-arrow-up');
        up.disabled = index === 0;
        up.addEventListener('click', (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          if (index > 0) updateToolbarOrder(moveToolbarAction(order, actionId, index - 1));
        });
        const down = controls.createEl('button', {
          cls: 'clickable-icon ce-toolbar-order-btn ce-toolbar-order-down',
          attr: {
            type: 'button',
            'aria-label': `${t.toolbarMoveDown} — ${label}`,
            'data-tooltip-position': 'top',
          },
        });
        setIcon(down, 'lucide-arrow-down');
        down.disabled = index === order.length - 1;
        down.addEventListener('click', (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          if (index < order.length - 1) {
            updateToolbarOrder(moveToolbarAction(order, actionId, index + 1));
          }
        });

        item.addEventListener('dragstart', (ev) => {
          draggedToolbarId = actionId;
          item.classList.add('is-dragging');
          if (ev.dataTransfer) {
            ev.dataTransfer.effectAllowed = 'move';
            ev.dataTransfer.setData('text/plain', actionId);
          }
        });
        item.addEventListener('dragend', () => {
          draggedToolbarId = null;
          item.classList.remove('is-dragging');
          orderListEl
            .querySelectorAll('.is-drag-over')
            .forEach((el) => el.classList.remove('is-drag-over'));
        });
        item.addEventListener('dragover', (ev) => {
          if (!draggedToolbarId || draggedToolbarId === actionId) return;
          ev.preventDefault();
          if (ev.dataTransfer) ev.dataTransfer.dropEffect = 'move';
          item.classList.add('is-drag-over');
        });
        item.addEventListener('dragleave', () => item.classList.remove('is-drag-over'));
        item.addEventListener('drop', (ev) => {
          ev.preventDefault();
          const raw = draggedToolbarId ?? ev.dataTransfer?.getData('text/plain') ?? '';
          const sourceId = order.find((id) => id === raw);
          draggedToolbarId = null;
          if (!sourceId || sourceId === actionId) {
            item.classList.remove('is-drag-over');
            return;
          }
          updateToolbarOrder(moveToolbarAction(order, sourceId, index));
        });
      });
    }

    resetButton.addEventListener('click', () => {
      updateToolbarOrder(DEFAULT_TOOLBAR_ORDER);
    });
    renderToolbarOrder();

    /* ============================== 样式增强 ============================== */
    const styleBodyEl = addGroup(panelEls.style).bodyEl;

    let canvasFontSelectEl: HTMLSelectElement | null = null;
    const canvasFontSetting = new Setting(styleBodyEl)
      .setClass('ce-canvas-font-setting')
      .setName(t.canvasFont.name)
      .setDesc(t.canvasFont.desc)
      .addDropdown((dropdown) => {
        canvasFontSelectEl = dropdown.selectEl;
        dropdown.selectEl.addClass('ce-canvas-font-select');
        this.bindCanvasFontDropdown(dropdown);
      })
      .addButton((button) => {
        button
          .setClass('ce-canvas-font-import')
          .setButtonText(t.canvasFontImport)
          .setTooltip(t.canvasFontImportTooltip)
          .onClick(() => {
            this.pickImportedFontFile(button, (fileName) => {
              if (canvasFontSelectEl) this.populateCanvasFontDropdown(canvasFontSelectEl, fileName);
            });
          });
      })
      .addButton((button) => {
        button
          .setClass('ce-canvas-font-open-folder')
          .setButtonText(t.canvasFontOpenFolder)
          .setTooltip(t.canvasFontOpenFolderTooltip)
          .onClick(() => {
            void this.openCanvasFontFolder();
          });
      });
    // 卡片底部一行实时状态：文件夹为空 / 已找到多少款字体 / 当前环境不可用。
    canvasFontSetting.settingEl.createDiv({
      cls: 'ce-canvas-font-folder-status',
      attr: { 'aria-live': 'polite' },
    });
    if (canvasFontSelectEl) this.populateCanvasFontDropdown(canvasFontSelectEl);

    addSwitch(
      styleBodyEl,
      t.nodeBackground.name,
      t.nodeBackground.desc,
      settings.enableNodeBackground,
      async (value) => {
        settings.enableNodeBackground = value;
        await save();
      },
      'ce-node-bg-toggle-setting',
    );

    let nodeBackgroundSlider: SliderComponent | null = null;
    let nodeBackgroundNumberInput: HTMLInputElement | null = null;
    const nodeBackgroundStrengthSetting = new Setting(styleBodyEl)
      .setClass('ce-node-bg-strength-setting')
      .setName(t.nodeBackgroundStrength.name)
      .setDesc(t.nodeBackgroundStrength.desc)
      .addSlider((slider) => {
        nodeBackgroundSlider = slider;
        slider
          .setLimits(NODE_BACKGROUND_MIN_STRENGTH, NODE_BACKGROUND_MAX_STRENGTH, 1)
          .setValue(normalizeNodeBackgroundStrength(settings.nodeBackgroundStrength))
          .onChange(async (value) => {
            settings.nodeBackgroundStrength = normalizeNodeBackgroundStrength(value);
            if (nodeBackgroundNumberInput) {
              nodeBackgroundNumberInput.value = String(settings.nodeBackgroundStrength);
            }
            await save();
          });
      })
      .addText((text) => {
        nodeBackgroundNumberInput = text.inputEl;
        bindDomainNumberInput({
          inputEl: text.inputEl,
          min: NODE_BACKGROUND_MIN_STRENGTH,
          max: NODE_BACKGROUND_MAX_STRENGTH,
          ariaLabel: t.nodeBackgroundStrength.name,
          getSlider: () => nodeBackgroundSlider,
          getValue: () => settings.nodeBackgroundStrength,
          setValue: (value) => {
            settings.nodeBackgroundStrength = value;
          },
          normalize: normalizeNodeBackgroundStrength,
          save,
        });
      });
    nodeBackgroundStrengthSetting.controlEl.addClass('ce-domain-setting-control');
    nodeBackgroundStrengthSetting.controlEl.createSpan({
      cls: 'ce-domain-setting-unit',
      text: '%',
    });

    addSwitch(styleBodyEl, t.nodeStyles.name, t.nodeStyles.desc, settings.enableNodeStyles, async (value) => {
      settings.enableNodeStyles = value;
      await save();
    });

    addSwitch(styleBodyEl, t.edgeStyles.name, t.edgeStyles.desc, settings.enableEdgeStyles, async (value) => {
      settings.enableEdgeStyles = value;
      await save();
    });

    let inheritEdgeColorSwitch: SegmentedSwitchControl | undefined;
    let inheritEdgeTargetColorSwitch: SegmentedSwitchControl | undefined;
    inheritEdgeColorSwitch = addSwitch(
      styleBodyEl,
      t.inheritEdgeColor.name,
      t.inheritEdgeColor.desc,
      settings.inheritEdgeColor,
      async (value) => {
        if (setEdgeColorInheritanceEnabled(settings, 'source', value)) {
          inheritEdgeTargetColorSwitch?.setValue(false);
        }
        await save();
      },
    );
    inheritEdgeTargetColorSwitch = addSwitch(
      styleBodyEl,
      t.inheritEdgeTargetColor.name,
      t.inheritEdgeTargetColor.desc,
      settings.inheritEdgeTargetColor,
      async (value) => {
        if (setEdgeColorInheritanceEnabled(settings, 'target', value)) {
          inheritEdgeColorSwitch?.setValue(false);
        }
        await save();
      },
    );

    addSwitch(
      styleBodyEl,
      t.extendedColorPicker.name,
      t.extendedColorPicker.desc,
      settings.enableCustomColors,
      async (value) => {
        settings.enableCustomColors = value;
        await save();
      },
    );

    new Setting(styleBodyEl)
      .setClass('ce-setting-stacked')
      .setName(t.customColors.name)
      .setDesc(t.customColors.desc)
      .addTextArea((text) => {
        text
          .setPlaceholder('#ff6b6b\n#4dabf7\n#845ef7')
          .setValue(settings.customColors.join('\n'))
          .onChange(async (value) => {
            settings.customColors = parseColorList(value);
            await save();
          });
        text.inputEl.rows = 6;
        text.inputEl.addClass('ce-colors-textarea');
      });

    /* ============================== 操作增强 ============================== */
    const actionBodyEl = addGroup(panelEls.action).bodyEl;

    addSwitch(actionBodyEl, t.quickGroup.name, t.quickGroup.desc, settings.enableQuickGroup, async (value) => {
      settings.enableQuickGroup = value;
      await save();
    });

    addSwitch(
      actionBodyEl,
      t.customGroupPadding.name,
      t.customGroupPadding.desc,
      settings.enableCustomGroupPadding !== false,
      async (value) => {
        settings.enableCustomGroupPadding = value;
        await save();
      },
    );

    addSwitch(
      actionBodyEl,
      t.ignoreEdgesWhenGrouping.name,
      t.ignoreEdgesWhenGrouping.desc,
      settings.ignoreEdgesWhenGrouping !== false,
      async (value) => {
        settings.ignoreEdgesWhenGrouping = value;
        await save();
      },
    );

    let groupPaddingSlider: SliderComponent | null = null;
    let groupPaddingNumberInput: HTMLInputElement | null = null;
    const groupPaddingSetting = new Setting(actionBodyEl)
      .setName(t.groupPadding.name)
      .setDesc(t.groupPadding.desc)
      .addSlider((slider) => {
        groupPaddingSlider = slider;
        slider
          .setLimits(MIN_GROUP_PADDING, MAX_GROUP_PADDING, 1)
          .setValue(normalizeGroupPadding(settings.groupPadding))
          .onChange(async (value) => {
            settings.groupPadding = normalizeGroupPadding(value);
            if (groupPaddingNumberInput) {
              groupPaddingNumberInput.value = String(settings.groupPadding);
            }
            await save();
          });
      })
      .addText((text) => {
        groupPaddingNumberInput = text.inputEl;
        bindDomainNumberInput({
          inputEl: text.inputEl,
          min: MIN_GROUP_PADDING,
          max: MAX_GROUP_PADDING,
          ariaLabel: t.groupPadding.name,
          getSlider: () => groupPaddingSlider,
          getValue: () => settings.groupPadding,
          setValue: (value) => {
            settings.groupPadding = value;
          },
          normalize: normalizeGroupPadding,
          save,
        });
      });
    groupPaddingSetting.controlEl.addClass('ce-domain-setting-control');
    groupPaddingSetting.controlEl.createSpan({
      cls: 'ce-domain-setting-unit',
      text: 'px',
    });

    addSwitch(
      actionBodyEl,
      t.blankGroupName.name,
      t.blankGroupName.desc,
      settings.enableBlankGroupName !== false,
      async (value) => {
        settings.enableBlankGroupName = value;
        await save();
      },
    );

    addSwitch(
      actionBodyEl,
      t.groupFrameRename.name,
      t.groupFrameRename.desc,
      settings.enableGroupFrameRename !== false,
      async (value) => {
        settings.enableGroupFrameRename = value;
        await save();
      },
    );

    addSwitch(actionBodyEl, t.splitNode.name, t.splitNode.desc, settings.enableSplitNode, async (value) => {
      settings.enableSplitNode = value;
      await save();
    });

    addSwitch(actionBodyEl, t.mergeNode.name, t.mergeNode.desc, settings.enableMergeNode, async (value) => {
      settings.enableMergeNode = value;
      await save();
    });

    addSwitch(actionBodyEl, t.groupLock.name, t.groupLock.desc, settings.enableGroupLock, async (value) => {
      settings.enableGroupLock = value;
      await save();
    });

    addSwitch(actionBodyEl, t.flipEdges.name, t.flipEdges.desc, settings.enableFlipEdges, async (value) => {
      settings.enableFlipEdges = value;
      await save();
    });

    addSwitch(
      actionBodyEl,
      t.selectConnectedNodes.name,
      t.selectConnectedNodes.desc,
      settings.enableSelectConnected,
      async (value) => {
        settings.enableSelectConnected = value;
        await save();
      },
    );

    addSwitch(actionBodyEl, t.tidyGrid.name, t.tidyGrid.desc, settings.enableTidy, async (value) => {
      settings.enableTidy = value;
      await save();
    });

    new Setting(actionBodyEl)
      .setName(t.gridSpacing.name)
      .setDesc(t.gridSpacing.desc)
      .addSlider((slider) =>
        slider
          .setLimits(0, 160, 10)
          .setValue(settings.tidyGap)
          .onChange(async (value) => {
            settings.tidyGap = value;
            await save();
          }),
      );

    new Setting(actionBodyEl)
      .setName(t.gridColumns.name)
      .setDesc(t.gridColumns.desc)
      .addSlider((slider) =>
        slider
          .setLimits(0, 10, 1)
          .setValue(settings.tidyColumns)
          .onChange(async (value) => {
            settings.tidyColumns = value;
            await save();
          }),
      );

    addSwitch(
      actionBodyEl,
      t.altClickMove.name,
      t.altClickMove.desc,
      settings.enableAltClickMove,
      async (value) => {
        settings.enableAltClickMove = value;
        await save();
      },
    );

    addSwitch(
      actionBodyEl,
      t.altClickJoinLockedGroup.name,
      t.altClickJoinLockedGroup.desc,
      settings.enableAltClickJoinLockedGroup !== false,
      async (value) => {
        settings.enableAltClickJoinLockedGroup = value;
        await save();
      },
    );

    addSwitch(
      actionBodyEl,
      t.connectionSnapEnhance.name,
      t.connectionSnapEnhance.desc,
      settings.enableEnhancedConnectionSnap !== false,
      async (value) => {
        settings.enableEnhancedConnectionSnap = value;
        await save();
      },
    );

    addSwitch(
      actionBodyEl,
      t.marqueeSelectEdges.name,
      t.marqueeSelectEdges.desc,
      settings.enableMarqueeSelectEdges !== false,
      async (value) => {
        settings.enableMarqueeSelectEdges = value;
        await save();
      },
    );

    /* ============================== 白板增强 ============================== */
    const searchBodyEl = addGroup(panelEls.canvas).bodyEl;
    addSwitch(
      searchBodyEl,
      t.canvasSearch.name,
      t.canvasSearch.desc,
      settings.enableCanvasSearch,
      async (value) => {
        settings.enableCanvasSearch = value;
        await save();
      },
    );

    /* ---------------- 白板右侧控制栏 ---------------- */
    const rightBodyEl = addGroup(panelEls.canvas, t.canvasControlsHeading).bodyEl;

    addSwitch(
      rightBodyEl,
      t.sidebarAddControls.name,
      t.sidebarAddControls.desc,
      settings.enableSidebarAddControls !== false,
      async (value) => {
        settings.enableSidebarAddControls = value;
        await save();
      },
    );

    addSwitch(
      rightBodyEl,
      t.rightSidebarCustomization.name,
      t.rightSidebarCustomization.desc,
      settings.enableRightSidebarCustomization !== false,
      async (value) => {
        settings.enableRightSidebarCustomization = value;
        renderRightSidebarOrder();
        await save();
      },
    );

    const rightSidebarPanelEl = rightBodyEl.createDiv({
      cls: 'ce-order-panel ce-right-sidebar-order-panel',
    });
    const rightSidebarListEl = rightSidebarPanelEl.createDiv({
      cls: 'ce-toolbar-order-list ce-right-sidebar-order-list',
      attr: { role: 'list', 'aria-label': t.rightSidebarCustomization.name },
    });
    const rightSidebarFooterEl = rightSidebarPanelEl.createDiv({
      cls: 'ce-toolbar-order-footer ce-right-sidebar-order-footer',
    });
    const rightSidebarResetButton = rightSidebarFooterEl.createEl('button', {
      cls: 'ce-toolbar-order-reset ce-right-sidebar-order-reset',
      text: t.rightSidebarReset,
      attr: { type: 'button' },
    });
    let draggedRightSidebarId: RightSidebarControlId | null = null;

    const updateRightSidebarLayout = (
      nextOrder: readonly RightSidebarControlId[],
      nextHidden: readonly RightSidebarControlId[],
    ): void => {
      settings.rightSidebarOrder = normalizeRightSidebarOrder(nextOrder);
      settings.rightSidebarHidden = normalizeRightSidebarHidden(nextHidden);
      renderRightSidebarOrder();
      void save().catch((err: unknown) => {
        console.error('[tommyuan-canvas-enhancer] right sidebar controls', err);
      });
    };

    function renderRightSidebarOrder(): void {
      rightSidebarListEl.empty();
      const enabled = settings.enableRightSidebarCustomization !== false;
      const order = normalizeRightSidebarOrder(settings.rightSidebarOrder);
      const hidden = normalizeRightSidebarHidden(settings.rightSidebarHidden);
      const hiddenSet = new Set<RightSidebarControlId>(hidden);
      rightSidebarListEl.classList.toggle('is-disabled', !enabled);
      rightSidebarListEl.setAttribute('aria-disabled', String(!enabled));
      rightSidebarResetButton.disabled = !enabled || isDefaultRightSidebarLayout(order, hidden);

      order.forEach((controlId, index) => {
        const label = t.rightSidebarItems[controlId];
        const isHidden = hiddenSet.has(controlId);
        const item = rightSidebarListEl.createDiv({
          cls:
            'ce-toolbar-order-item ce-right-sidebar-order-item' +
            (isHidden ? ' is-hidden' : '') +
            (enabled ? '' : ' is-customization-off'),
          attr: {
            role: 'listitem',
            draggable: enabled ? 'true' : 'false',
            'data-right-sidebar-control': controlId,
            'data-hidden': isHidden ? 'true' : 'false',
          },
        });
        const handle = item.createSpan({
          cls: 'ce-toolbar-order-handle ce-right-sidebar-order-handle',
          attr: { 'aria-hidden': 'true' },
        });
        setIcon(handle, 'lucide-grip-vertical');
        item.createSpan({ cls: 'ce-toolbar-order-label', text: label });
        if (isHidden) {
          item.createSpan({
            cls: 'ce-right-sidebar-hidden-tag',
            text: t.rightSidebarHiddenTag,
          });
        }
        const controls = item.createDiv({
          cls: 'ce-toolbar-order-controls ce-right-sidebar-order-controls',
        });

        const up = controls.createEl('button', {
          cls: 'clickable-icon ce-toolbar-order-btn ce-toolbar-order-up',
          attr: {
            type: 'button',
            'aria-label': `${t.toolbarMoveUp} — ${label}`,
            'data-tooltip-position': 'top',
          },
        });
        setIcon(up, 'lucide-arrow-up');
        up.disabled = !enabled || index === 0;
        up.addEventListener('click', (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          if (!enabled || index <= 0) return;
          updateRightSidebarLayout(moveRightSidebarControl(order, controlId, index - 1), hidden);
        });

        const down = controls.createEl('button', {
          cls: 'clickable-icon ce-toolbar-order-btn ce-toolbar-order-down',
          attr: {
            type: 'button',
            'aria-label': `${t.toolbarMoveDown} — ${label}`,
            'data-tooltip-position': 'top',
          },
        });
        setIcon(down, 'lucide-arrow-down');
        down.disabled = !enabled || index === order.length - 1;
        down.addEventListener('click', (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          if (!enabled || index >= order.length - 1) return;
          updateRightSidebarLayout(moveRightSidebarControl(order, controlId, index + 1), hidden);
        });

        const visibility = controls.createEl('button', {
          cls:
            'clickable-icon ce-toolbar-order-btn ce-right-sidebar-visibility' +
            (isHidden ? ' is-hidden' : ''),
          attr: {
            type: 'button',
            'aria-label': `${isHidden ? t.rightSidebarShow : t.rightSidebarHide} — ${label}`,
            'aria-pressed': String(isHidden),
            'data-tooltip-position': 'top',
          },
        });
        setIcon(visibility, isHidden ? 'lucide-eye-off' : 'lucide-eye');
        visibility.disabled = !enabled;
        visibility.addEventListener('click', (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          if (!enabled) return;
          updateRightSidebarLayout(order, toggleRightSidebarHidden(hidden, controlId));
        });

        item.addEventListener('dragstart', (ev) => {
          if (!enabled) {
            ev.preventDefault();
            return;
          }
          draggedRightSidebarId = controlId;
          item.classList.add('is-dragging');
          if (ev.dataTransfer) {
            ev.dataTransfer.effectAllowed = 'move';
            ev.dataTransfer.setData('text/plain', controlId);
          }
        });
        item.addEventListener('dragend', () => {
          draggedRightSidebarId = null;
          item.classList.remove('is-dragging');
          rightSidebarListEl
            .querySelectorAll('.is-drag-over')
            .forEach((el) => el.classList.remove('is-drag-over'));
        });
        item.addEventListener('dragover', (ev) => {
          if (!enabled || !draggedRightSidebarId || draggedRightSidebarId === controlId) return;
          ev.preventDefault();
          if (ev.dataTransfer) ev.dataTransfer.dropEffect = 'move';
          item.classList.add('is-drag-over');
        });
        item.addEventListener('dragleave', () => item.classList.remove('is-drag-over'));
        item.addEventListener('drop', (ev) => {
          ev.preventDefault();
          if (!enabled) return;
          const raw = draggedRightSidebarId ?? ev.dataTransfer?.getData('text/plain') ?? '';
          const sourceId = order.find((id) => id === raw);
          draggedRightSidebarId = null;
          if (!sourceId || sourceId === controlId) {
            item.classList.remove('is-drag-over');
            return;
          }
          updateRightSidebarLayout(moveRightSidebarControl(order, sourceId, index), hidden);
        });
      });
    }

    rightSidebarResetButton.addEventListener('click', () => {
      if (settings.enableRightSidebarCustomization === false) return;
      updateRightSidebarLayout(DEFAULT_RIGHT_SIDEBAR_ORDER, DEFAULT_RIGHT_SIDEBAR_HIDDEN);
    });
    renderRightSidebarOrder();

    addSwitch(
      rightBodyEl,
      t.autoFitNoteNodes.name,
      t.autoFitNoteNodes.desc,
      settings.enableAutoFitNoteNodes !== false,
      async (value) => {
        settings.enableAutoFitNoteNodes = value;
        await save();
      },
    );

    /* ============================== 滚轮缩放 ============================== */
    const wheelBodyEl = addGroup(panelEls.wheelZoom).bodyEl;

    addSwitch(wheelBodyEl, t.wheelZoom.name, t.wheelZoom.desc, settings.enableWheelZoom, async (value) => {
      settings.enableWheelZoom = value;
      await save();
    });

    addSwitch(
      wheelBodyEl,
      t.invertWheelZoom.name,
      t.invertWheelZoom.desc,
      settings.wheelZoomInvert,
      async (value) => {
        settings.wheelZoomInvert = value;
        await save();
      },
    );

    addSwitch(
      wheelBodyEl,
      t.extendedZoomOut.name,
      t.extendedZoomOut.desc,
      settings.enableExtendedZoomOut,
      async (value) => {
        settings.enableExtendedZoomOut = value;
        await save();
      },
    );

    addSwitch(
      wheelBodyEl,
      t.zoomIndicator.name,
      t.zoomIndicator.desc,
      settings.enableZoomIndicator !== false,
      async (value) => {
        settings.enableZoomIndicator = value;
        await save();
      },
    );

    addSwitch(
      wheelBodyEl,
      t.escOverview.name,
      t.escOverview.desc,
      settings.enableEscOverview !== false,
      async (value) => {
        settings.enableEscOverview = value;
        await save();
      },
    );

    /* ============================== 领域模式 ============================== */
    const domainBodyEl = addGroup(panelEls.domainMode).bodyEl;

    addSwitch(
      domainBodyEl,
      t.domainMode.name,
      t.domainMode.desc,
      settings.enableDomainMode,
      async (value) => {
        settings.enableDomainMode = value;
        await save();
      },
    );

    new Setting(domainBodyEl)
      .setName(t.domainModeDisplay.name)
      .setDesc(t.domainModeDisplay.desc)
      .addDropdown((dropdown) =>
        dropdown
          .addOption('original', t.domainModeDisplay.options.original)
          .addOption('coexist', t.domainModeDisplay.options.coexist)
          .setValue(normalizeDomainModeDisplay(settings.domainModeDisplay))
          .onChange(async (value) => {
            settings.domainModeDisplay = normalizeDomainModeDisplay(value);
            await save();
          }),
      );

    // 显示顺序固定为：两种模式共用 → 仅模式A（大标题独显）生效 → 仅模式B（共存渐显）生效。
    const commonModeBodyEl = addGroup(
      panelEls.domainMode,
      t.domainModeCommonGroup.name,
      t.domainModeCommonGroup.desc,
    ).bodyEl;
    const modeABodyEl = addGroup(
      panelEls.domainMode,
      t.domainModeOriginalGroup.name,
      t.domainModeOriginalGroup.desc,
    ).bodyEl;
    const modeBBodyEl = addGroup(
      panelEls.domainMode,
      t.domainModeCoexistGroup.name,
      t.domainModeCoexistGroup.desc,
    ).bodyEl;

    let coexistOpacitySlider: SliderComponent | null = null;
    let coexistOpacityNumberInput: HTMLInputElement | null = null;
    const coexistOpacitySetting = new Setting(modeBBodyEl)
      .setName(t.domainModeCoexistOpacity.name)
      .setDesc(t.domainModeCoexistOpacity.desc)
      .addSlider((slider) => {
        coexistOpacitySlider = slider;
        slider
          .setLimits(
            DOMAIN_MODE_MIN_COEXIST_OPACITY,
            DOMAIN_MODE_MAX_COEXIST_OPACITY,
            1,
          )
          .setValue(normalizeDomainModeCoexistOpacity(settings.domainModeCoexistOpacity))
          .onChange(async (value) => {
            settings.domainModeCoexistOpacity = normalizeDomainModeCoexistOpacity(value);
            if (coexistOpacityNumberInput) {
              coexistOpacityNumberInput.value = String(settings.domainModeCoexistOpacity);
            }
            await save();
          });
      })
      .addText((text) => {
        coexistOpacityNumberInput = text.inputEl;
        bindDomainNumberInput({
          inputEl: text.inputEl,
          min: DOMAIN_MODE_MIN_COEXIST_OPACITY,
          max: DOMAIN_MODE_MAX_COEXIST_OPACITY,
          ariaLabel: t.domainModeCoexistOpacity.name,
          getSlider: () => coexistOpacitySlider,
          getValue: () => settings.domainModeCoexistOpacity,
          setValue: (value) => {
            settings.domainModeCoexistOpacity = value;
          },
          normalize: normalizeDomainModeCoexistOpacity,
          save,
        });
      });
    coexistOpacitySetting.controlEl.addClass('ce-domain-setting-control');
    coexistOpacitySetting.controlEl.createSpan({
      cls: 'ce-domain-setting-unit',
      text: '%',
    });

    addSwitch(
      modeABodyEl,
      t.domainModeAnimateFade.name,
      t.domainModeAnimateFade.desc,
      settings.domainModeAnimateFade !== false,
      async (value) => {
        settings.domainModeAnimateFade = value;
        await save();
      },
    );

    addSwitch(
      commonModeBodyEl,
      t.domainModeFollowGroupColor.name,
      t.domainModeFollowGroupColor.desc,
      settings.domainModeFollowGroupColor !== false,
      async (value) => {
        settings.domainModeFollowGroupColor = value;
        await save();
      },
    );

    addSwitch(
      commonModeBodyEl,
      t.domainModeKeepNativeLabels.name,
      t.domainModeKeepNativeLabels.desc,
      settings.domainModeKeepNativeLabels !== false,
      async (value) => {
        settings.domainModeKeepNativeLabels = value;
        await save();
      },
    );

    let thresholdSlider: SliderComponent | null = null;
    let thresholdNumberInput: HTMLInputElement | null = null;
    const thresholdSetting = new Setting(commonModeBodyEl)
      .setName(t.domainModeThreshold.name)
      .setDesc(t.domainModeThreshold.desc)
      .addSlider((slider) => {
        thresholdSlider = slider;
        slider
          .setLimits(DOMAIN_MODE_MIN_THRESHOLD, DOMAIN_MODE_MAX_THRESHOLD, 1)
          .setValue(normalizeDomainModeThreshold(settings.domainModeThreshold))
          .onChange(async (value) => {
            settings.domainModeThreshold = normalizeDomainModeThreshold(value);
            if (thresholdNumberInput) {
              thresholdNumberInput.value = String(settings.domainModeThreshold);
            }
            await save();
          });
      })
      .addText((text) => {
        thresholdNumberInput = text.inputEl;
        bindDomainNumberInput({
          inputEl: text.inputEl,
          min: DOMAIN_MODE_MIN_THRESHOLD,
          max: DOMAIN_MODE_MAX_THRESHOLD,
          ariaLabel: t.domainModeThreshold.name,
          getSlider: () => thresholdSlider,
          getValue: () => settings.domainModeThreshold,
          setValue: (value) => {
            settings.domainModeThreshold = value;
          },
          normalize: normalizeDomainModeThreshold,
          save,
        });
      });
    thresholdSetting.controlEl.addClass('ce-domain-setting-control');
    thresholdSetting.controlEl.createSpan({
      cls: 'ce-domain-setting-unit',
      text: '%',
    });

    let maxFontSlider: SliderComponent | null = null;
    let maxFontNumberInput: HTMLInputElement | null = null;
    const maxFontSetting = new Setting(commonModeBodyEl)
      .setName(t.domainModeMaxFontSize.name)
      .setDesc(t.domainModeMaxFontSize.desc)
      .addSlider((slider) => {
        maxFontSlider = slider;
        slider
          .setLimits(DOMAIN_MODE_MIN_MAX_FONT, DOMAIN_MODE_MAX_MAX_FONT, 1)
          .setValue(normalizeDomainModeMaxFont(settings.domainModeMaxFontSize))
          .onChange(async (value) => {
            settings.domainModeMaxFontSize = normalizeDomainModeMaxFont(value);
            if (maxFontNumberInput) {
              maxFontNumberInput.value = String(settings.domainModeMaxFontSize);
            }
            await save();
          });
      })
      .addText((text) => {
        maxFontNumberInput = text.inputEl;
        bindDomainNumberInput({
          inputEl: text.inputEl,
          min: DOMAIN_MODE_MIN_MAX_FONT,
          max: DOMAIN_MODE_MAX_MAX_FONT,
          ariaLabel: t.domainModeMaxFontSize.name,
          getSlider: () => maxFontSlider,
          getValue: () => settings.domainModeMaxFontSize,
          setValue: (value) => {
            settings.domainModeMaxFontSize = value;
          },
          normalize: normalizeDomainModeMaxFont,
          save,
        });
      });
    maxFontSetting.controlEl.addClass('ce-domain-setting-control');
    maxFontSetting.controlEl.createSpan({
      cls: 'ce-domain-setting-unit',
      text: 'px',
    });

    /* ============================== 高清导出 ============================== */
    const exportBodyEl = addGroup(panelEls.export).bodyEl;

    new Setting(exportBodyEl)
      .setName(t.highResExportFolder.name)
      .setDesc(t.highResExportFolder.desc)
      .addText((text) => {
        text
          .setPlaceholder(t.highResExportFolderPlaceholder)
          .setValue(settings.hdExportFolder || '')
          .onChange(async (value) => {
            settings.hdExportFolder = normalizeExportFolder(value);
            await save();
          });
        text.inputEl.addClass('ce-export-folder-input');
      });

    new Setting(exportBodyEl)
      .setName(t.highResExportFileName.name)
      .setDesc(t.highResExportFileName.desc)
      .addText((text) => {
        text
          .setPlaceholder('Pasted image {yyyyMMddHHmmss}')
          .setValue(settings.hdExportFileName ?? '')
          .onChange(async (value) => {
            settings.hdExportFileName = value;
            await save();
          });
        text.inputEl.addClass('ce-export-name-input');
      });

    new Setting(exportBodyEl)
      .setName(t.highResExportQuality.name)
      .setDesc(t.highResExportQuality.desc)
      .addDropdown((dropdown) => {
        for (const quality of HD_EXPORT_QUALITY_VALUES) {
          dropdown.addOption(quality, t.highResExportQuality.options[quality]);
        }
        dropdown
          .setValue(normalizeHdExportQuality(settings.hdExportQuality))
          .onChange(async (value) => {
            settings.hdExportQuality = normalizeHdExportQuality(value);
            await save();
          });
      });

    /* ============================== 对齐快捷键 ============================== */
    const alignBodyEl = addGroup(panelEls.align).bodyEl;

    addSwitch(
      alignBodyEl,
      t.alignmentShortcuts.dragSnap.name,
      t.alignmentShortcuts.dragSnap.desc,
      settings.enableDragAlignSnap !== false,
      async (value) => {
        settings.enableDragAlignSnap = value;
        await save();
      },
    );

    addSwitch(
      alignBodyEl,
      t.alignmentShortcuts.groupAware.name,
      t.alignmentShortcuts.groupAware.desc,
      settings.enableGroupAwareAlign !== false,
      async (value) => {
        settings.enableGroupAwareAlign = value;
        await save();
      },
    );

    addSwitch(
      alignBodyEl,
      t.alignmentShortcuts.enable.name,
      t.alignmentShortcuts.enable.desc,
      settings.enableAlignShortcuts,
      async (value) => {
        settings.enableAlignShortcuts = value;
        await save();
      },
    );

    alignBodyEl.createEl('p', {
      cls: 'setting-item-description ce-align-shortcuts-tip',
      text: t.alignmentShortcuts.tip,
    });

    for (const action of ALIGN_ACTIONS) {
      new Setting(alignBodyEl)
        .setName(t.alignmentShortcuts.actions[action.id])
        .addText((text) => {
          text
            .setPlaceholder(t.alignmentShortcuts.unset)
            .setValue(settings.alignShortcuts[action.id] || '')
            .onChange(async (value) => {
              settings.alignShortcuts[action.id] = normalizeShortcutSequence(value);
              await save();
            });
          text.inputEl.addClass('ce-shortcut-input');
        });
    }

    activateTab(this.activeSettingsTab);
  }

  private fontUiIsEnglish(): boolean {
    return resolveSettingsLanguage(this.plugin.settings.language, getLanguage()) === 'en';
  }

  private fontFailureNotice(code: ImportedFontFailureCode, english: boolean): string {
    const maxMb = Math.round(MAX_IMPORTED_FONT_FILE_BYTES / (1024 * 1024));
    const errors: Record<ImportedFontFailureCode, string> = english
      ? {
          'unsupported-extension': 'Please choose a .ttf, .otf, .woff, or .woff2 font file.',
          'too-large': `This font file is larger than ${maxMb} MB and cannot be used.`,
          empty: 'This font file is empty and cannot be used.',
          'read-failed': 'The selected font file could not be read. It may have been moved or deleted.',
          'invalid-font': 'This font could not be recognized. It may be damaged or unsupported.',
          'storage-failed': 'The plugin could not write to its fonts folder. Check file permissions and try again.',
        }
      : {
          'unsupported-extension': '请选择 .ttf、.otf、.woff 或 .woff2 格式的字体文件。',
          'too-large': `这个字体文件超过 ${maxMb} MB，无法使用。`,
          empty: '这个字体文件是空的，无法使用。',
          'read-failed': '无法读取所选字体文件，它可能已被移动或删除。',
          'invalid-font': '无法识别这个字体文件，它可能已损坏或不受支持。',
          'storage-failed': '插件无法写入自己的 fonts 文件夹，请检查该文件夹的读写权限后重试。',
        };
    return errors[code];
  }

  /**
   * 绑定字体下拉框：每次鼠标按下、键盘聚焦或按键展开前都先同步磁盘列表，
   * 因此用户在插件 fonts 文件夹里新增、重命名或删除文件后无需重载插件。
   */
  private bindCanvasFontDropdown(dropdown: DropdownComponent): void {
    const select = dropdown.selectEl;
    dropdown.onChange((value) => {
      void this.changeCanvasFontSelection(value, select);
    });
    const refresh = () => {
      if (!select.disabled) this.populateCanvasFontDropdown(select);
    };
    select.addEventListener('pointerdown', refresh);
    select.addEventListener('focus', refresh);
    select.addEventListener('keydown', (ev) => {
      if (['ArrowDown', 'ArrowUp', ' ', 'Enter', 'Home', 'End'].includes(ev.key)) refresh();
    });
  }

  /**
   * 根据插件 fonts 文件夹当前真实内容重建下拉选项。
   * 若正在使用的字体文件已被手动删除，会注销已加载字形并恢复原生字体、保存设置。
   */
  private populateCanvasFontDropdown(select: HTMLSelectElement, preferredValue?: string): void {
    const settings = this.plugin.settings;
    const english = this.fontUiIsEnglish();
    const copy = SETTINGS_TEXT[english ? 'en' : 'zh'];
    const files = this.plugin.fontLibrary.listFontFiles();
    const addOption = (value: string, label: string) => {
      const option = select.createEl('option');
      option.value = value;
      option.textContent = label;
    };
    const status = select
      .closest('.ce-canvas-font-setting')
      ?.querySelector<HTMLElement>('.ce-canvas-font-folder-status');
    const setStatus = (text: string, state: 'empty' | 'available' | 'unavailable') => {
      if (!status) return;
      status.textContent = text;
      status.dataset.state = state;
    };
    select.replaceChildren();
    addOption('', copy.canvasFontDefaultOption);
    const folder = this.plugin.fontLibrary.directoryPath;
    if (folder) select.title = english ? `Font folder: ${folder}` : `字体文件夹：${folder}`;
    if (files === null) {
      setStatus(copy.canvasFontStatusUnavailable, 'unavailable');
      select.value = '';
      return;
    }
    if (files.length === 0) setStatus(copy.canvasFontStatusEmpty, 'empty');
    else {
      setStatus(
        copy.canvasFontStatusCount.replace('{count}', String(files.length)),
        'available',
      );
    }

    let selected = normalizeCanvasFontFile(settings.canvasFontFile);
    if (selected && !files.includes(selected)) {
      const missingName = selected;
      this.plugin.fontLibrary.deactivate();
      settings.canvasFontFile = '';
      settings.canvasFontFamily = '';
      selected = '';
      void this.plugin.saveSettings().catch((err: unknown) => {
        console.error('[tommyuan-canvas-enhancer] clear missing font selection', err);
      });
      new Notice(
        english
          ? `“${missingName}” was not found in the fonts folder. Restored the default font.`
          : `「${missingName}」已不在 fonts 文件夹中，已恢复 Obsidian 默认字体。`,
      );
    }

    for (const fileName of files) addOption(fileName, fileName);

    if (preferredValue && files.includes(preferredValue)) select.value = preferredValue;
    else if (selected) select.value = selected;
    else select.value = '';
  }

  /** 下拉选择变化：只允许 Obsidian 默认字体或 fonts 文件夹里真实存在的字体文件。 */
  private async changeCanvasFontSelection(value: string, select: HTMLSelectElement): Promise<void> {
    const settings = this.plugin.settings;
    const english = this.fontUiIsEnglish();
    if (value === '') {
      this.plugin.fontLibrary.deactivate();
      settings.canvasFontFile = '';
      settings.canvasFontFamily = '';
      await this.plugin.saveSettings();
      this.populateCanvasFontDropdown(select);
      return;
    }
    const files = this.plugin.fontLibrary.listFontFiles();
    if (!files?.includes(value)) {
      new Notice(
        english
          ? 'That font file is no longer in the fonts folder. The list has been refreshed.'
          : '该字体文件已不在 fonts 文件夹中，下拉列表已刷新。',
      );
      this.populateCanvasFontDropdown(select);
      return;
    }
    select.disabled = true;
    try {
      const result = await this.plugin.fontLibrary.activateFile(
        value,
        this.containerEl.ownerDocument,
      );
      if (!result.ok) {
        new Notice(this.fontFailureNotice(result.code, english));
        return;
      }
      settings.canvasFontFile = result.fileName;
      settings.canvasFontFamily = normalizeCanvasFontFamily(quoteCssFontFamily(result.alias));
      await this.plugin.saveSettings();
    } catch (err) {
      console.error('[tommyuan-canvas-enhancer] select folder font', err);
      new Notice(english ? 'An unexpected error occurred while loading that font.' : '加载该字体时发生意外错误，请重试。');
    } finally {
      select.disabled = false;
      if (select.isConnected) this.populateCanvasFontDropdown(select);
    }
  }

  /** 在系统文件管理器中打开插件目录下的 fonts 文件夹。 */
  private async openCanvasFontFolder(): Promise<void> {
    const english = this.fontUiIsEnglish();
    try {
      const result = await this.plugin.fontLibrary.openDirectory();
      if (!result.ok) {
        console.error('[tommyuan-canvas-enhancer] open fonts folder', result.error);
        new Notice(
          english
            ? 'Could not open the fonts folder automatically. Hover over the font drop-down to see its full path.'
            : '无法自动打开 fonts 文件夹。可将鼠标停在下方的字体下拉框上查看完整路径，再手动打开。',
        );
      }
    } catch (err) {
      console.error('[tommyuan-canvas-enhancer] open fonts folder', err);
      new Notice(
        english
          ? 'Could not open the fonts folder automatically. Hover over the font drop-down to see its full path.'
          : '无法自动打开 fonts 文件夹。可将鼠标停在下方的字体下拉框上查看完整路径，再手动打开。',
      );
    }
  }

  /** 打开系统文件选择器；选定字体后才开始读取，取消不会改变当前字体。 */
  private pickImportedFontFile(button: ButtonComponent, onImported: (fileName: string) => void): void {
    const input = this.containerEl.ownerDocument.body.createEl('input', {
      cls: 'ce-canvas-font-file-input',
      attr: {
        type: 'file',
        accept: IMPORTED_FONT_FILE_ACCEPT,
        'aria-hidden': 'true',
      },
    });
    const cleanup = () => input.remove();
    input.addEventListener(
      'change',
      () => {
        const file = input.files?.[0];
        cleanup();
        if (file) void this.importCanvasFontFile(file, button, onImported);
      },
      { once: true },
    );
    input.addEventListener('cancel', cleanup, { once: true });
    input.click();
  }

  /** 校验文件 → 复制到插件 fonts 文件夹 → 刷新下拉框并立即应用。 */
  private async importCanvasFontFile(
    file: File,
    button: ButtonComponent,
    onImported: (fileName: string) => void,
  ): Promise<void> {
    const english = this.fontUiIsEnglish();
    const copy = SETTINGS_TEXT[english ? 'en' : 'zh'];
    button.setDisabled(true);
    button.setButtonText(copy.canvasFontImporting);
    try {
      const result = await this.plugin.fontLibrary.importFile(
        file,
        this.containerEl.ownerDocument,
      );
      if (!result.ok) {
        new Notice(this.fontFailureNotice(result.code, english));
        return;
      }
      this.plugin.settings.canvasFontFile = result.fileName;
      this.plugin.settings.canvasFontFamily = normalizeCanvasFontFamily(quoteCssFontFamily(result.alias));
      onImported(result.fileName);
      await this.plugin.saveSettings();
      new Notice(
        english
          ? `Imported “${result.fileName}” into the plugin’s fonts folder and applied it to the canvas.`
          : `已导入「${result.fileName}」，字体已存入插件的 fonts 文件夹并立即应用到白板。`,
      );
    } catch (err) {
      console.error('[tommyuan-canvas-enhancer] import canvas font', err);
      new Notice(english ? 'An unexpected error occurred while importing the font.' : '导入字体时发生意外错误，请重试。');
    } finally {
      button.setDisabled(false);
      button.setButtonText(copy.canvasFontImport);
    }
  }
}
