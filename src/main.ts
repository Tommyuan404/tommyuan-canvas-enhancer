import { Plugin } from 'obsidian';
import { CanvasManager } from './canvas/manager';
import { registerCommands } from './features/commands';
import { registerSelectionMenu } from './features/selection-menu';
import { HighResExporter } from './features/high-res-export';
import { normalizeHdExportQuality } from './features/high-res-export-plan';
import { normalizeSettingsLanguage } from './i18n/settings';
import { normalizeToolbarOrder } from './toolbar-order';
import {
  normalizeRightSidebarHidden,
  normalizeRightSidebarOrder,
} from './right-sidebar-order';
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
import { normalizeCanvasFontFamily } from './canvas/canvas-font';
import { normalizeNodeBackgroundStrength } from './canvas/node-background';
import { normalizeHexColor } from './canvas/outline-colors';
import {
  CanvasFontLibrary,
  buildImportedFontAlias,
  normalizeCanvasFontFile,
  quoteCssFontFamily,
} from './canvas/canvas-font-library';
import { normalizeGroupPadding } from './canvas/group-padding';
import {
  ALIGN_ACTIONS,
  migrateLegacyAlignShortcuts,
  normalizeShortcutSequence,
} from './canvas/align';

export default class CanvasEnhancerPlugin extends Plugin {
  settings!: CanvasEnhancerSettings;
  manager!: CanvasManager;
  fontLibrary!: CanvasFontLibrary;
  ui!: PopupMenuUI;
  highResExporter!: HighResExporter;

  async onload(): Promise<void> {
    await this.loadSettings();
    this.fontLibrary = new CanvasFontLibrary(this);
    await this.fontLibrary.restore();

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
        if (this.manager.handleEscOverviewShortcut(ev)) return;
        if (this.manager.handleGroupShortcut(ev)) return;
        this.manager.handleAlignShortcutKeyDown(ev);
      },
      true,
    );
  }

  onunload(): void {
    this.manager?.destroy();
    this.fontLibrary?.dispose();
  }

  async loadSettings(): Promise<void> {
    const loaded = ((await this.loadData()) || {}) as Record<string, unknown>;
    // 清理已移除的旧设置：v0.4.0 的聚焦模式、领域模式重做前的标题回退选项、已移除的关联边高亮。
    let removedLegacySettings = false;
    for (const key of [
      'enableFocusMode',
      'focusOpacity',
      'domainModePlainTextFallback',
      'enableEdgeHighlight',
      'edgeHighlightOpacity',
    ]) {
      if (Object.prototype.hasOwnProperty.call(loaded, key)) {
        delete loaded[key];
        removedLegacySettings = true;
      }
    }
    // 上一版的「浅色主题默认轮廓纯黑」四个开关迁移到新的深浅双主题自定义颜色：
    // 主开关开启时映射为浅色主题自定义 #000000；旧分项关闭的类别映射为单独留空（保持原生）。
    const legacyOutlineKeys = [
      'enableLightOutlineBlack',
      'lightOutlineBlackNodes',
      'lightOutlineBlackGroups',
      'lightOutlineBlackEdges',
    ];
    const hasLegacyOutline = legacyOutlineKeys.some((key) =>
      Object.prototype.hasOwnProperty.call(loaded, key),
    );
    const hasNewOutlineSettings = [
      'enableOutlineColorCustomization',
      'enableDarkOutlineColors',
      'enableLightOutlineColors',
      'lightOutlineColorAll',
    ].some((key) => Object.prototype.hasOwnProperty.call(loaded, key));
    const legacyOutline = hasLegacyOutline
      ? {
          master: loaded.enableLightOutlineBlack === true,
          nodes: loaded.lightOutlineBlackNodes !== false,
          groups: loaded.lightOutlineBlackGroups !== false,
          edges: loaded.lightOutlineBlackEdges !== false,
        }
      : null;
    if (hasLegacyOutline) {
      for (const key of legacyOutlineKeys) delete loaded[key];
      removedLegacySettings = true;
    }
    this.settings = Object.assign({}, DEFAULT_SETTINGS, loaded);
    this.settings.language = normalizeSettingsLanguage(this.settings.language);
    this.settings.toolbarOrder = normalizeToolbarOrder(this.settings.toolbarOrder);
    // 字体只允许来自插件 fonts 文件夹。旧版手动填写的系统/通用字体族（例如 fangsong）
    // 不再作为隐藏候选项保留；没有选中文件夹文件时统一回到 Obsidian 原生字体并写回设置。
    const savedCanvasFontFamily = normalizeCanvasFontFamily(this.settings.canvasFontFamily);
    const savedCanvasFontFile = normalizeCanvasFontFile(this.settings.canvasFontFile);
    const expectedCanvasFontFamily = savedCanvasFontFile
      ? normalizeCanvasFontFamily(quoteCssFontFamily(buildImportedFontAlias(savedCanvasFontFile)))
      : '';
    const canvasFontSettingsChanged = savedCanvasFontFamily !== expectedCanvasFontFamily;
    this.settings.canvasFontFamily = expectedCanvasFontFamily;
    this.settings.canvasFontFile = savedCanvasFontFile;
    this.settings.customColors = parseColorList(this.settings.customColors);
    this.settings.enableOutlineColorCustomization =
      this.settings.enableOutlineColorCustomization === true;
    this.settings.enableDarkOutlineColors = this.settings.enableDarkOutlineColors === true;
    this.settings.enableLightOutlineColors = this.settings.enableLightOutlineColors === true;
    this.settings.darkOutlineColorAll = normalizeHexColor(this.settings.darkOutlineColorAll);
    this.settings.darkOutlineColorNodes = normalizeHexColor(this.settings.darkOutlineColorNodes);
    this.settings.darkOutlineColorGroups = normalizeHexColor(this.settings.darkOutlineColorGroups);
    this.settings.darkOutlineColorEdges = normalizeHexColor(this.settings.darkOutlineColorEdges);
    this.settings.darkGroupLabelBackground = normalizeHexColor(
      this.settings.darkGroupLabelBackground,
    );
    this.settings.lightOutlineColorAll = normalizeHexColor(this.settings.lightOutlineColorAll);
    this.settings.lightOutlineColorNodes = normalizeHexColor(this.settings.lightOutlineColorNodes);
    this.settings.lightOutlineColorGroups = normalizeHexColor(
      this.settings.lightOutlineColorGroups,
    );
    this.settings.lightOutlineColorEdges = normalizeHexColor(this.settings.lightOutlineColorEdges);
    this.settings.lightGroupLabelBackground = normalizeHexColor(
      this.settings.lightGroupLabelBackground,
    );
    if (legacyOutline && !hasNewOutlineSettings && legacyOutline.master) {
      this.settings.enableOutlineColorCustomization = true;
      this.settings.enableLightOutlineColors = true;
      if (legacyOutline.nodes && legacyOutline.groups && legacyOutline.edges) {
        this.settings.lightOutlineColorAll = '#000000';
        this.settings.lightOutlineColorNodes = '';
        this.settings.lightOutlineColorGroups = '';
        this.settings.lightOutlineColorEdges = '';
      } else {
        this.settings.lightOutlineColorAll = '';
        this.settings.lightOutlineColorNodes = legacyOutline.nodes ? '#000000' : '';
        this.settings.lightOutlineColorGroups = legacyOutline.groups ? '#000000' : '';
        this.settings.lightOutlineColorEdges = legacyOutline.edges ? '#000000' : '';
      }
    }
    this.settings.enableNodeBackground = this.settings.enableNodeBackground !== false;
    this.settings.nodeBackgroundStrength = normalizeNodeBackgroundStrength(
      this.settings.nodeBackgroundStrength,
    );
    this.settings.enableZoomIndicator = this.settings.enableZoomIndicator !== false;
    this.settings.enableEscOverview = this.settings.enableEscOverview !== false;
    this.settings.enableSidebarAddControls = this.settings.enableSidebarAddControls !== false;
    this.settings.enableRightSidebarCustomization =
      this.settings.enableRightSidebarCustomization !== false;
    this.settings.enableAutoFitNoteNodes = this.settings.enableAutoFitNoteNodes !== false;
    this.settings.rightSidebarOrder = normalizeRightSidebarOrder(this.settings.rightSidebarOrder);
    this.settings.rightSidebarHidden = normalizeRightSidebarHidden(this.settings.rightSidebarHidden);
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
    // 连线颜色继承：旧功能默认开启；新功能默认关闭。两者互斥，若旧数据同时为真以新功能为准。
    this.settings.inheritEdgeColor = this.settings.inheritEdgeColor === true;
    this.settings.inheritEdgeTargetColor = this.settings.inheritEdgeTargetColor === true;
    if (this.settings.inheritEdgeTargetColor) this.settings.inheritEdgeColor = false;
    this.settings.enableMarqueeSelectEdges = this.settings.enableMarqueeSelectEdges !== false;
    this.settings.ignoreEdgesWhenGrouping = this.settings.ignoreEdgesWhenGrouping !== false;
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
    if (removedLegacySettings || migrated.changed || canvasFontSettingsChanged) {
      await this.saveData(this.settings);
    }
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
    this.manager?.refreshAll();
    // 字体切换后，领域模式居中标题的字形宽度会变化。先按新字体重测适配字号；
    // 若字体通过 @font-face 异步加载，就绪后再重测一次。
    this.manager?.invalidateDomainFits();
    activeDocument.fonts?.ready
      .then(() => this.manager?.invalidateDomainFits())
      .catch(() => undefined);
  }
}
