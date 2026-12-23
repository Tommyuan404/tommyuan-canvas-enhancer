import { Plugin } from 'obsidian';
import { CanvasManager } from './canvas/manager';
import { registerCommands } from './features/commands';
import { registerSelectionMenu } from './features/selection-menu';
import { HighResExporter } from './features/high-res-export';
import { normalizeSettingsLanguage } from './i18n/settings';
import { normalizeToolbarOrder } from './toolbar-order';
import { CanvasEnhancerSettingTab, DEFAULT_SETTINGS } from './settings';
import { CanvasEnhancerSettings } from './types';
import { PopupMenuUI } from './ui/popup';
import { parseColorList } from './utils/colors';
import {
  ALIGN_ACTIONS,
  migrateLegacyAlignShortcuts,
  normalizeShortcutSequence,
} from './canvas/align';

export default class CanvasEnhancerPlugin extends Plugin {
  settings!: CanvasEnhancerSettings;
  manager!: CanvasManager;
  ui!: PopupMenuUI;
  highResExporter!: HighResExporter;

  async onload(): Promise<void> {
    await this.loadSettings();

    this.manager = new CanvasManager(this);
    this.ui = new PopupMenuUI(this);
    this.highResExporter = new HighResExporter(this);

    this.addSettingTab(new CanvasEnhancerSettingTab(this.app, this));

    // 白板视图可能是动态创建/打开的，持续同步挂载
    this.registerEvent(this.app.workspace.on('layout-change', () => this.manager.syncCanvases()));
    this.registerEvent(this.app.workspace.on('active-leaf-change', () => this.manager.syncCanvases()));
    this.registerEvent(this.app.workspace.on('file-open', () => this.manager.syncCanvases()));

    if (this.app.workspace.layoutReady) {
      this.manager.syncCanvases();
    } else {
      this.app.workspace.onLayoutReady(() => this.manager.syncCanvases());
    }

    registerCommands(this);
    registerSelectionMenu(this);

    // 捕获阶段处理：白板搜索与快速分组快捷键、对齐按键序列。
    this.registerDomEvent(
      window,
      'keydown',
      (ev: KeyboardEvent) => {
        if (this.manager.handleSearchShortcut(ev)) return;
        if (this.manager.handleGroupShortcut(ev)) return;
        this.manager.handleAlignShortcutKeyDown(ev);
      },
      true,
    );
  }

  onunload(): void {
    this.manager?.destroy();
  }

  async loadSettings(): Promise<void> {
    const loaded = ((await this.loadData()) || {}) as Record<string, unknown>;
    // v0.4.0 移除了聚焦模式：清理旧版 data.json 中遗留的两个设置字段。
    let removedLegacyFocusSettings = false;
    for (const key of ['enableFocusMode', 'focusOpacity']) {
      if (Object.prototype.hasOwnProperty.call(loaded, key)) {
        delete loaded[key];
        removedLegacyFocusSettings = true;
      }
    }
    this.settings = Object.assign({}, DEFAULT_SETTINGS, loaded);
    this.settings.language = normalizeSettingsLanguage(this.settings.language);
    this.settings.toolbarOrder = normalizeToolbarOrder(this.settings.toolbarOrder);
    this.settings.customColors = parseColorList(this.settings.customColors);
    const rawShortcuts =
      loaded.alignShortcuts &&
      typeof loaded.alignShortcuts === 'object' &&
      !Array.isArray(loaded.alignShortcuts)
        ? (loaded.alignShortcuts as Record<string, unknown>)
        : {};
    const migrated = migrateLegacyAlignShortcuts(rawShortcuts);
    const shortcuts = Object.assign(
      {},
      DEFAULT_SETTINGS.alignShortcuts,
      migrated.shortcuts,
    ) as Record<string, string>;
    for (const action of ALIGN_ACTIONS) {
      shortcuts[action.id] = normalizeShortcutSequence(shortcuts[action.id] || '');
    }
    this.settings.alignShortcuts = shortcuts;
    if (removedLegacyFocusSettings || migrated.changed) await this.saveData(this.settings);
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
    this.manager?.refreshAll();
  }
}
