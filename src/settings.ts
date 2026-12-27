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

const DEFAULT_ALIGN_SHORTCUTS = Object.fromEntries(
  ALIGN_ACTIONS.map((action) => [action.id, '']),
) as CanvasEnhancerSettings['alignShortcuts'];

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
  enableEdgeHighlight: true,
  edgeHighlightOpacity: 0.35,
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
  enableMarqueeSelectEdges: true,
  enableAltClickMove: true,
  enableEnhancedConnectionSnap: true,
  enableCustomColors: true,
  customColors: [...DEFAULT_CUSTOM_COLORS],
  enableAlignShortcuts: true,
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

export class CanvasEnhancerSettingTab extends PluginSettingTab {
  plugin: CanvasEnhancerPlugin;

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
    new Setting(containerEl).setName(t.title).setHeading();

    /* ---------------- 语言 ---------------- */
    new Setting(containerEl)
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

    /* ---------------- 插件工具栏按钮排序 ---------------- */
    new Setting(containerEl).setName(t.toolbarOrderHeading).setHeading();
    containerEl.createEl('p', {
      cls: 'setting-item-description ce-toolbar-order-desc',
      text: t.toolbarOrderDesc,
    });
    const orderListEl = containerEl.createDiv({
      cls: 'ce-toolbar-order-list',
      attr: { role: 'list' },
    });
    const footerEl = containerEl.createDiv({ cls: 'ce-toolbar-order-footer' });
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

    /* ---------------- 样式 ---------------- */
    new Setting(containerEl).setName(t.styleEnhancements).setHeading();

    let canvasFontSelectEl: HTMLSelectElement | null = null;
    const canvasFontSetting = new Setting(containerEl)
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

    new Setting(containerEl)
      .setClass('ce-node-bg-toggle-setting')
      .setName(t.nodeBackground.name)
      .setDesc(t.nodeBackground.desc)
      .addToggle((toggle) =>
        toggle.setValue(settings.enableNodeBackground).onChange(async (value) => {
          settings.enableNodeBackground = value;
          await save();
        }),
      );

    let nodeBackgroundSlider: SliderComponent | null = null;
    let nodeBackgroundNumberInput: HTMLInputElement | null = null;
    const nodeBackgroundStrengthSetting = new Setting(containerEl)
      .setClass('ce-node-bg-strength-setting')
      .setName(t.nodeBackgroundStrength.name)
      .setDesc(t.nodeBackgroundStrength.desc)
      .addSlider((slider) => {
        nodeBackgroundSlider = slider;
        slider
          .setLimits(
            NODE_BACKGROUND_MIN_STRENGTH,
            NODE_BACKGROUND_MAX_STRENGTH,
            1,
          )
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

    new Setting(containerEl)
      .setName(t.nodeStyles.name)
      .setDesc(t.nodeStyles.desc)
      .addToggle((toggle) =>
        toggle.setValue(settings.enableNodeStyles).onChange(async (value) => {
          settings.enableNodeStyles = value;
          await save();
        }),
      );

    new Setting(containerEl)
      .setName(t.edgeStyles.name)
      .setDesc(t.edgeStyles.desc)
      .addToggle((toggle) =>
        toggle.setValue(settings.enableEdgeStyles).onChange(async (value) => {
          settings.enableEdgeStyles = value;
          await save();
        }),
      );

    new Setting(containerEl)
      .setName(t.inheritEdgeColor.name)
      .setDesc(t.inheritEdgeColor.desc)
      .addToggle((toggle) =>
        toggle.setValue(settings.inheritEdgeColor).onChange(async (value) => {
          settings.inheritEdgeColor = value;
          await save();
        }),
      );

    new Setting(containerEl)
      .setName(t.extendedColorPicker.name)
      .setDesc(t.extendedColorPicker.desc)
      .addToggle((toggle) =>
        toggle.setValue(settings.enableCustomColors).onChange(async (value) => {
          settings.enableCustomColors = value;
          await save();
        }),
      );

    new Setting(containerEl)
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

    new Setting(containerEl)
      .setName(t.highlightConnectedEdges.name)
      .setDesc(t.highlightConnectedEdges.desc)
      .addToggle((toggle) =>
        toggle.setValue(settings.enableEdgeHighlight).onChange(async (value) => {
          settings.enableEdgeHighlight = value;
          await save();
        }),
      );

    new Setting(containerEl)
      .setName(t.unrelatedEdgeDimming.name)
      .setDesc(t.unrelatedEdgeDimming.desc)
      .addSlider((slider) =>
        slider
          .setLimits(0.1, 0.8, 0.05)
          .setValue(settings.edgeHighlightOpacity)
          .onChange(async (value) => {
            settings.edgeHighlightOpacity = value;
            await save();
          }),
      );

    /* ---------------- 操作 ---------------- */
    new Setting(containerEl).setName(t.actionEnhancements).setHeading();

    new Setting(containerEl)
      .setName(t.quickGroup.name)
      .setDesc(t.quickGroup.desc)
      .addToggle((toggle) =>
        toggle.setValue(settings.enableQuickGroup).onChange(async (value) => {
          settings.enableQuickGroup = value;
          await save();
        }),
      );

    new Setting(containerEl)
      .setName(t.customGroupPadding.name)
      .setDesc(t.customGroupPadding.desc)
      .addToggle((toggle) =>
        toggle.setValue(settings.enableCustomGroupPadding !== false).onChange(async (value) => {
          settings.enableCustomGroupPadding = value;
          await save();
        }),
      );

    new Setting(containerEl)
      .setName(t.ignoreEdgesWhenGrouping.name)
      .setDesc(t.ignoreEdgesWhenGrouping.desc)
      .addToggle((toggle) =>
        toggle.setValue(settings.ignoreEdgesWhenGrouping !== false).onChange(async (value) => {
          settings.ignoreEdgesWhenGrouping = value;
          await save();
        }),
      );

    let groupPaddingSlider: SliderComponent | null = null;
    let groupPaddingNumberInput: HTMLInputElement | null = null;
    const groupPaddingSetting = new Setting(containerEl)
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

    new Setting(containerEl)
      .setName(t.blankGroupName.name)
      .setDesc(t.blankGroupName.desc)
      .addToggle((toggle) =>
        toggle.setValue(settings.enableBlankGroupName !== false).onChange(async (value) => {
          settings.enableBlankGroupName = value;
          await save();
        }),
      );

    new Setting(containerEl)
      .setName(t.groupFrameRename.name)
      .setDesc(t.groupFrameRename.desc)
      .addToggle((toggle) =>
        toggle.setValue(settings.enableGroupFrameRename !== false).onChange(async (value) => {
          settings.enableGroupFrameRename = value;
          await save();
        }),
      );

    new Setting(containerEl)
      .setName(t.splitNode.name)
      .setDesc(t.splitNode.desc)
      .addToggle((toggle) =>
        toggle.setValue(settings.enableSplitNode).onChange(async (value) => {
          settings.enableSplitNode = value;
          await save();
        }),
      );

    new Setting(containerEl)
      .setName(t.mergeNode.name)
      .setDesc(t.mergeNode.desc)
      .addToggle((toggle) =>
        toggle.setValue(settings.enableMergeNode).onChange(async (value) => {
          settings.enableMergeNode = value;
          await save();
        }),
      );

    new Setting(containerEl)
      .setName(t.groupLock.name)
      .setDesc(t.groupLock.desc)
      .addToggle((toggle) =>
        toggle.setValue(settings.enableGroupLock).onChange(async (value) => {
          settings.enableGroupLock = value;
          await save();
        }),
      );

    new Setting(containerEl)
      .setName(t.flipEdges.name)
      .setDesc(t.flipEdges.desc)
      .addToggle((toggle) =>
        toggle.setValue(settings.enableFlipEdges).onChange(async (value) => {
          settings.enableFlipEdges = value;
          await save();
        }),
      );

    new Setting(containerEl)
      .setName(t.selectConnectedNodes.name)
      .setDesc(t.selectConnectedNodes.desc)
      .addToggle((toggle) =>
        toggle.setValue(settings.enableSelectConnected).onChange(async (value) => {
          settings.enableSelectConnected = value;
          await save();
        }),
      );

    new Setting(containerEl)
      .setName(t.tidyGrid.name)
      .setDesc(t.tidyGrid.desc)
      .addToggle((toggle) =>
        toggle.setValue(settings.enableTidy).onChange(async (value) => {
          settings.enableTidy = value;
          await save();
        }),
      );

    new Setting(containerEl)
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

    new Setting(containerEl)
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

    new Setting(containerEl)
      .setName(t.altClickMove.name)
      .setDesc(t.altClickMove.desc)
      .addToggle((toggle) =>
        toggle.setValue(settings.enableAltClickMove).onChange(async (value) => {
          settings.enableAltClickMove = value;
          await save();
        }),
      );

    new Setting(containerEl)
      .setName(t.connectionSnapEnhance.name)
      .setDesc(t.connectionSnapEnhance.desc)
      .addToggle((toggle) =>
        toggle.setValue(settings.enableEnhancedConnectionSnap !== false).onChange(async (value) => {
          settings.enableEnhancedConnectionSnap = value;
          await save();
        }),
      );

    new Setting(containerEl)
      .setName(t.marqueeSelectEdges.name)
      .setDesc(t.marqueeSelectEdges.desc)
      .addToggle((toggle) =>
        toggle.setValue(settings.enableMarqueeSelectEdges !== false).onChange(async (value) => {
          settings.enableMarqueeSelectEdges = value;
          await save();
        }),
      );

    /* ---------------- 小地图 ---------------- */
    new Setting(containerEl).setName(t.minimapHeading).setHeading();

    new Setting(containerEl)
      .setName(t.minimap.name)
      .setDesc(t.minimap.desc)
      .addToggle((toggle) =>
        toggle.setValue(settings.enableMinimap).onChange(async (value) => {
          settings.enableMinimap = value;
          await save();
        }),
      );

    /* ---------------- 白板搜索 ---------------- */
    new Setting(containerEl).setName(t.canvasSearchHeading).setHeading();

    new Setting(containerEl)
      .setName(t.canvasSearch.name)
      .setDesc(t.canvasSearch.desc)
      .addToggle((toggle) =>
        toggle.setValue(settings.enableCanvasSearch).onChange(async (value) => {
          settings.enableCanvasSearch = value;
          await save();
        }),
      );

    /* ---------------- 白板右侧控制栏 ---------------- */
    new Setting(containerEl).setName(t.canvasControlsHeading).setHeading();

    new Setting(containerEl)
      .setName(t.sidebarAddControls.name)
      .setDesc(t.sidebarAddControls.desc)
      .addToggle((toggle) =>
        toggle.setValue(settings.enableSidebarAddControls !== false).onChange(async (value) => {
          settings.enableSidebarAddControls = value;
          await save();
        }),
      );

    new Setting(containerEl)
      .setName(t.rightSidebarCustomization.name)
      .setDesc(t.rightSidebarCustomization.desc)
      .addToggle((toggle) =>
        toggle.setValue(settings.enableRightSidebarCustomization !== false).onChange(async (value) => {
          settings.enableRightSidebarCustomization = value;
          renderRightSidebarOrder();
          await save();
        }),
      );

    new Setting(containerEl)
      .setName(t.autoFitNoteNodes.name)
      .setDesc(t.autoFitNoteNodes.desc)
      .addToggle((toggle) =>
        toggle.setValue(settings.enableAutoFitNoteNodes !== false).onChange(async (value) => {
          settings.enableAutoFitNoteNodes = value;
          await save();
        }),
      );

    const rightSidebarListEl = containerEl.createDiv({
      cls: 'ce-toolbar-order-list ce-right-sidebar-order-list',
      attr: { role: 'list', 'aria-label': t.rightSidebarCustomization.name },
    });
    const rightSidebarFooterEl = containerEl.createDiv({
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

    /* ---------------- 滚轮缩放 ---------------- */
    new Setting(containerEl).setName(t.wheelZoomHeading).setHeading();

    new Setting(containerEl)
      .setName(t.wheelZoom.name)
      .setDesc(t.wheelZoom.desc)
      .addToggle((toggle) =>
        toggle.setValue(settings.enableWheelZoom).onChange(async (value) => {
          settings.enableWheelZoom = value;
          await save();
        }),
      );

    new Setting(containerEl)
      .setName(t.invertWheelZoom.name)
      .setDesc(t.invertWheelZoom.desc)
      .addToggle((toggle) =>
        toggle.setValue(settings.wheelZoomInvert).onChange(async (value) => {
          settings.wheelZoomInvert = value;
          await save();
        }),
      );

    new Setting(containerEl)
      .setName(t.extendedZoomOut.name)
      .setDesc(t.extendedZoomOut.desc)
      .addToggle((toggle) =>
        toggle.setValue(settings.enableExtendedZoomOut).onChange(async (value) => {
          settings.enableExtendedZoomOut = value;
          await save();
        }),
      );

    new Setting(containerEl)
      .setName(t.zoomIndicator.name)
      .setDesc(t.zoomIndicator.desc)
      .addToggle((toggle) =>
        toggle.setValue(settings.enableZoomIndicator !== false).onChange(async (value) => {
          settings.enableZoomIndicator = value;
          await save();
        }),
      );

    new Setting(containerEl)
      .setName(t.escOverview.name)
      .setDesc(t.escOverview.desc)
      .addToggle((toggle) =>
        toggle.setValue(settings.enableEscOverview !== false).onChange(async (value) => {
          settings.enableEscOverview = value;
          await save();
        }),
      );

    /* ---------------- 领域模式 ---------------- */
    new Setting(containerEl).setName(t.domainModeHeading).setHeading();

    new Setting(containerEl)
      .setName(t.domainMode.name)
      .setDesc(t.domainMode.desc)
      .addToggle((toggle) =>
        toggle.setValue(settings.enableDomainMode).onChange(async (value) => {
          settings.enableDomainMode = value;
          await save();
        }),
      );

    new Setting(containerEl)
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

    // 领域模式设置分组：使用普通标题小节而非彩色卡片。
    // 显示顺序固定为：两种模式共用 → 仅模式A（大标题独显）生效 → 仅模式B（共存渐显）生效。
    const addDomainModeGroup = (copy: { name: string; desc: string }): HTMLDivElement => {
      const group = containerEl.createDiv({ cls: 'ce-domain-mode-group' });
      new Setting(group).setName(copy.name).setHeading();
      group.createEl('p', { cls: 'setting-item-description ce-domain-mode-group-desc', text: copy.desc });
      return group;
    };
    const commonModeGroup = addDomainModeGroup(t.domainModeCommonGroup);
    const modeAGroup = addDomainModeGroup(t.domainModeOriginalGroup);
    const modeBGroup = addDomainModeGroup(t.domainModeCoexistGroup);

    let coexistOpacitySlider: SliderComponent | null = null;
    let coexistOpacityNumberInput: HTMLInputElement | null = null;
    const coexistOpacitySetting = new Setting(modeBGroup)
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

    new Setting(modeAGroup)
      .setName(t.domainModeAnimateFade.name)
      .setDesc(t.domainModeAnimateFade.desc)
      .addToggle((toggle) =>
        toggle.setValue(settings.domainModeAnimateFade !== false).onChange(async (value) => {
          settings.domainModeAnimateFade = value;
          await save();
        }),
      );

    new Setting(commonModeGroup)
      .setName(t.domainModeFollowGroupColor.name)
      .setDesc(t.domainModeFollowGroupColor.desc)
      .addToggle((toggle) =>
        toggle.setValue(settings.domainModeFollowGroupColor !== false).onChange(async (value) => {
          settings.domainModeFollowGroupColor = value;
          await save();
        }),
      );

    new Setting(commonModeGroup)
      .setName(t.domainModeKeepNativeLabels.name)
      .setDesc(t.domainModeKeepNativeLabels.desc)
      .addToggle((toggle) =>
        toggle.setValue(settings.domainModeKeepNativeLabels !== false).onChange(async (value) => {
          settings.domainModeKeepNativeLabels = value;
          await save();
        }),
      );

    let thresholdSlider: SliderComponent | null = null;
    let thresholdNumberInput: HTMLInputElement | null = null;
    const thresholdSetting = new Setting(commonModeGroup)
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
    const maxFontSetting = new Setting(commonModeGroup)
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

    /* ---------------- 高清导出 ---------------- */
    new Setting(containerEl).setName(t.highResExportHeading).setHeading();

    new Setting(containerEl)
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

    new Setting(containerEl)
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

    new Setting(containerEl)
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

    /* ---------------- 对齐快捷键 ---------------- */
    new Setting(containerEl).setName(t.alignmentShortcuts.heading).setHeading();

    new Setting(containerEl)
      .setName(t.alignmentShortcuts.enable.name)
      .setDesc(t.alignmentShortcuts.enable.desc)
      .addToggle((toggle) =>
        toggle.setValue(settings.enableAlignShortcuts).onChange(async (value) => {
          settings.enableAlignShortcuts = value;
          await save();
        }),
      );

    containerEl.createEl('p', {
      cls: 'setting-item-description ce-align-shortcuts-tip',
      text: t.alignmentShortcuts.tip,
    });

    for (const action of ALIGN_ACTIONS) {
      new Setting(containerEl)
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
