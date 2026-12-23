import { App, getLanguage, PluginSettingTab, Setting, setIcon } from 'obsidian';
import type { SettingDefinitionItem } from 'obsidian';
import type CanvasEnhancerPlugin from './main';
import { CanvasEnhancerSettings, ToolbarActionId } from './types';
import { DEFAULT_CUSTOM_COLORS, parseColorList } from './utils/colors';
import { ALIGN_ACTIONS, normalizeShortcutSequence } from './canvas/align';
import { normalizeExportFolder } from './features/high-res-export';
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
  enableSplitNode: true,
  enableMergeNode: true,
  enableGroupLock: true,
  tidyGap: 40,
  tidyColumns: 0,
  enableWheelZoom: true,
  wheelZoomInvert: false,
  enableExtendedZoomOut: true,
  hdExportFolder: '',
  hdExportFileName: 'Pasted image {yyyyMMddHHmmss}',
  inheritEdgeColor: true,
  enableAltClickMove: true,
  enableCustomColors: true,
  customColors: [...DEFAULT_CUSTOM_COLORS],
  enableAlignShortcuts: true,
  alignShortcuts: { ...DEFAULT_ALIGN_SHORTCUTS },
};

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
        console.error('[Canvas Enhancer] toolbar order', err);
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
