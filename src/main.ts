import { Plugin } from 'obsidian';
import { CanvasManager } from './canvas/manager';
import { registerCommands } from './features/commands';
import { registerSelectionMenu } from './features/selection-menu';
import { HighResExporter } from './features/high-res-export';
import { normalizeHdExportQuality } from './features/high-res-export-plan';
import { normalizeSettingsLanguage } from './i18n/settings';
import { normalizeToolbarOrder } from './toolbar-order';
import { CanvasEnhancerSettingTab, DEFAULT_SETTINGS } from './settings';
import { CanvasEnhancerSettings } from './types';
import { PopupMenuUI } from './ui/popup';
import { parseColorList } from './utils/colors';
import {
  normalizeDomainModeCoexistOpacity,
  normalizeDomainModeDisplay,
  normalizeDomainModeMaxFont,
  normalizeDomainModeThreshold,
} from './canvas/domain-mode';
import { normalizeGroupPadding } from './canvas/group-padding';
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

    // 领域模式的标题适配字号取决于实际字体度量：样式、主题或字体就绪后重新测量一次。
    const refreshDomainFits = () => {
      try {
        this.manager?.invalidateDomainFits();
      } catch {
        /* ignore */
      }
    };
    this.registerEvent(this.app.workspace.on('css-change', refreshDomainFits));
    activeDocument.fonts?.ready.then(refreshDomainFits).catch(() => undefined);
    window.setTimeout(refreshDomainFits, 250);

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
    // 清理已移除的旧设置：v0.4.0 的聚焦模式，以及领域模式重做前针对卡片标题的首行回退选项。
    let removedLegacySettings = false;
    for (const key of ['enableFocusMode', 'focusOpacity', 'domainModePlainTextFallback']) {
      if (Object.prototype.hasOwnProperty.call(loaded, key)) {
        delete loaded[key];
        removedLegacySettings = true;
      }
    }
    this.settings = Object.assign({}, DEFAULT_SETTINGS, loaded);
    this.settings.language = normalizeSettingsLanguage(this.settings.language);
    this.settings.toolbarOrder = normalizeToolbarOrder(this.settings.toolbarOrder);
    this.settings.customColors = parseColorList(this.settings.customColors);
    this.settings.enableZoomIndicator = this.settings.enableZoomIndicator !== false;
    this.settings.enableEnhancedConnectionSnap = this.settings.enableEnhancedConnectionSnap !== false;
    this.settings.enableDomainMode = this.settings.enableDomainMode !== false;
    this.settings.domainModeDisplay = normalizeDomainModeDisplay(this.settings.domainModeDisplay);
    this.settings.domainModeCoexistOpacity = normalizeDomainModeCoexistOpacity(
      this.settings.domainModeCoexistOpacity,
    );
    this.settings.domainModeKeepNativeLabels = this.settings.domainModeKeepNativeLabels !== false;
    this.settings.domainModeAnimateFade = this.settings.domainModeAnimateFade !== false;
    this.settings.domainModeFollowGroupColor = this.settings.domainModeFollowGroupColor !== false;
    this.settings.enableBlankGroupName = this.settings.enableBlankGroupName !== false;
    this.settings.enableCustomGroupPadding = this.settings.enableCustomGroupPadding !== false;
    this.settings.groupPadding = normalizeGroupPadding(this.settings.groupPadding);
    this.settings.enableGroupFrameRename = this.settings.enableGroupFrameRename !== false;
    this.settings.domainModeThreshold = normalizeDomainModeThreshold(
      this.settings.domainModeThreshold,
    );
    this.settings.domainModeMaxFontSize = normalizeDomainModeMaxFont(
      this.settings.domainModeMaxFontSize,
    );
    this.settings.hdExportQuality = normalizeHdExportQuality(this.settings.hdExportQuality);
    this.settings.enableMarqueeSelectEdges = this.settings.enableMarqueeSelectEdges !== false;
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
    if (removedLegacySettings || migrated.changed) await this.saveData(this.settings);
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
    this.manager?.refreshAll();
  }
}
