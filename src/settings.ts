import { App, getLanguage, PluginSettingTab, Setting, setIcon } from 'obsidian';
import type { SettingDefinitionItem, SliderComponent } from 'obsidian';
import type CanvasEnhancerPlugin from './main';
import { CanvasEnhancerSettings, ToolbarActionId } from './types';
import { DEFAULT_CUSTOM_COLORS, parseColorList } from './utils/colors';
import { ALIGN_ACTIONS, normalizeShortcutSequence } from './canvas/align';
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
   * The tab still uses its custom imperative layout. Returning an empty
   * definition list lets Obsidian render that layout as the supported fallback.
   */
  getSettingDefinitions(): SettingDefinitionItem[] {
    return [];
  }

  display(): void {
    const { containerEl } = this;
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
}
