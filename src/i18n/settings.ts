import type {
  AlignActionId,
  DomainModeDisplay,
  RightSidebarControlId,
  SettingsLanguage,
  ToolbarActionId,
} from '../types';
import type { HdExportQuality } from '../features/high-res-export-plan';

export type ResolvedLanguage = Exclude<SettingsLanguage, 'auto'>;

interface SettingCopy {
  name: string;
  desc: string;
}

export interface OutlineColorCopy {
  name: string;
  desc: string;
  all: SettingCopy;
  nodes: SettingCopy;
  groups: SettingCopy;
  edges: SettingCopy;
  groupLabel: SettingCopy;
  allPlaceholder: string;
  nativePlaceholder: string;
  inheritPlaceholder: string;
  invalidFormat: string;
  pickColor: string;
}

export interface SettingsText {
  title: string;
  homeTab: string;
  canvasEnhancements: string;
  toggleOn: string;
  toggleOff: string;
  language: SettingCopy & { options: Record<SettingsLanguage, string> };
  toolbarOrderHeading: string;
  toolbarOrderDesc: string;
  toolbarOrderItems: Record<ToolbarActionId, string>;
  toolbarMoveUp: string;
  toolbarMoveDown: string;
  toolbarOrderReset: string;
  styleEnhancements: string;
  canvasFont: SettingCopy;
  canvasFontDefaultOption: string;
  canvasFontImport: string;
  canvasFontImportTooltip: string;
  canvasFontImporting: string;
  canvasFontOpenFolder: string;
  canvasFontOpenFolderTooltip: string;
  canvasFontStatusEmpty: string;
  canvasFontStatusCount: string;
  canvasFontStatusUnavailable: string;
  nodeBackground: SettingCopy;
  nodeBackgroundStrength: SettingCopy;
  nodeStyles: SettingCopy;
  edgeStyles: SettingCopy;
  inheritEdgeColor: SettingCopy;
  inheritEdgeTargetColor: SettingCopy;
  extendedColorPicker: SettingCopy;
  customColors: SettingCopy;
  outlineColorsHeading: string;
  outlineColorsMaster: SettingCopy;
  outlineDarkColors: OutlineColorCopy;
  outlineLightColors: OutlineColorCopy;
  currentCanvasEdgeTools: {
    name: string;
    desc: string;
    resetName: string;
    resetDesc: string;
    resetButton: string;
    customName: string;
    customDesc: string;
    chooseColor: string;
    statusReset: string;
    statusResetUnchanged: string;
    statusCustom: string;
    statusCustomUnchanged: string;
    statusPartial: string;
    statusFailed: string;
    noCanvas: string;
    readonly: string;
    noEdges: string;
  };
  actionEnhancements: string;
  quickGroup: SettingCopy;
  customGroupPadding: SettingCopy;
  ignoreEdgesWhenGrouping: SettingCopy;
  groupPadding: SettingCopy;
  blankGroupName: SettingCopy;
  groupFrameRename: SettingCopy;
  splitNode: SettingCopy;
  mergeNode: SettingCopy;
  groupLock: SettingCopy;
  flipEdges: SettingCopy;
  selectConnectedNodes: SettingCopy;
  tidyGrid: SettingCopy;
  gridSpacing: SettingCopy;
  gridColumns: SettingCopy;
  altClickMove: SettingCopy;
  altClickJoinLockedGroup: SettingCopy;
  connectionSnapEnhance: SettingCopy;
  marqueeSelectEdges: SettingCopy;
  minimapHeading: string;
  minimap: SettingCopy;
  canvasSearchHeading: string;
  canvasSearch: SettingCopy;
  canvasControlsHeading: string;
  sidebarAddControls: SettingCopy;
  rightSidebarCustomization: SettingCopy;
  rightSidebarItems: Record<RightSidebarControlId, string>;
  rightSidebarHide: string;
  rightSidebarShow: string;
  rightSidebarHiddenTag: string;
  rightSidebarReset: string;
  autoFitNoteNodes: SettingCopy;
  wheelZoomHeading: string;
  wheelZoom: SettingCopy;
  invertWheelZoom: SettingCopy;
  extendedZoomOut: SettingCopy;
  zoomIndicator: SettingCopy;
  escOverview: SettingCopy;
  domainModeHeading: string;
  domainMode: SettingCopy;
  domainModeDisplay: SettingCopy & { options: Record<DomainModeDisplay, string> };
  domainModeOriginalGroup: SettingCopy;
  domainModeCoexistGroup: SettingCopy;
  domainModeCommonGroup: SettingCopy;
  domainModeCoexistOpacity: SettingCopy;
  domainModeKeepNativeLabels: SettingCopy;
  domainModeAnimateFade: SettingCopy;
  domainModeFollowGroupColor: SettingCopy;
  domainModeThreshold: SettingCopy;
  domainModeMaxFontSize: SettingCopy;
  highResExportHeading: string;
  highResExportFolder: SettingCopy;
  highResExportFolderPlaceholder: string;
  highResExportFileName: SettingCopy;
  highResExportQuality: SettingCopy & { options: Record<HdExportQuality, string> };
  alignmentShortcuts: {
    heading: string;
    dragSnap: SettingCopy;
    enable: SettingCopy;
    groupAware: SettingCopy;
    tip: string;
    unset: string;
    actions: Record<AlignActionId, string>;
  };
}

/** 将设置中保存的语言规范化为受支持的值；未知值回退为跟随 Obsidian。 */
export function normalizeSettingsLanguage(value: unknown): SettingsLanguage {
  return value === 'zh' || value === 'en' || value === 'auto' ? value : 'auto';
}

/**
 * 解析实际显示语言。跟随 Obsidian 时，所有中文区域（zh、zh-CN、zh-TW 等）
 * 使用简体中文文案，其余语言回退到英文。
 */
export function resolveSettingsLanguage(
  preference: SettingsLanguage,
  appLanguage: string,
): ResolvedLanguage {
  if (preference !== 'auto') return preference;
  return appLanguage.trim().toLowerCase().startsWith('zh') ? 'zh' : 'en';
}

export const SETTINGS_TEXT: Record<ResolvedLanguage, SettingsText> = {
  zh: {
    title: 'Tommyuan Canvas Enhancer 设置',
    homeTab: '首页',
    canvasEnhancements: '白板增强',
    toggleOn: '开启',
    toggleOff: '关闭',
    language: {
      name: '界面语言',
      desc: '设置页面的显示语言。',
      options: {
        auto: '跟随 Obsidian',
        zh: '简体中文',
        en: 'English',
      },
    },
    toolbarOrderHeading: '插件工具栏按钮排序',
    toolbarOrderDesc: '仅调整本插件添加的按钮。拖动左侧手柄或点击右侧箭头排序，更改自动保存。',
    toolbarOrderItems: {
      groupLock: '锁定分组／解锁分组',
      nodeStyles: '增强样式',
      edgeFlip: '翻转边方向',
      splitNode: '拆分节点',
      mergeNode: '合并节点',
      exportPng: '高清导出所选节点为 PNG',
    },
    toolbarMoveUp: '上移',
    toolbarMoveDown: '下移',
    toolbarOrderReset: '恢复默认顺序',
    styleEnhancements: '样式增强',
    canvasFont: {
      name: '白板统一字体',
      desc: '统一白板内文字的字体，选中后立即生效。字体文件放在插件的 fonts 文件夹。',
    },
    canvasFontDefaultOption: 'Obsidian 默认字体',
    canvasFontImport: '导入字体',
    canvasFontImportTooltip: '选择 .ttf、.otf、.woff 或 .woff2 字体文件，导入并立即应用。',
    canvasFontImporting: '导入中…',
    canvasFontOpenFolder: '打开字体文件夹',
    canvasFontOpenFolderTooltip: '打开插件目录下的 fonts 文件夹。',
    canvasFontStatusEmpty: 'fonts 文件夹为空 · 支持 .ttf / .otf / .woff / .woff2',
    canvasFontStatusCount: '已找到 {count} 款字体 · 打开下拉框查看最新列表',
    canvasFontStatusUnavailable: '当前环境无法访问字体文件夹（仅桌面版支持）',
    nodeBackground: {
      name: '节点底色加深',
      desc: '加深普通节点的背景，让文字更清晰；不改文字、分组或连线。',
    },
    nodeBackgroundStrength: {
      name: '节点底色加深强度（0–100）',
      desc: '数值越大底色越浓，0 为原生、100 最强；默认 70。',
    },
    nodeStyles: {
      name: '节点样式',
      desc: '选中节点后可设置形状、边框样式与粗细，随白板保存。',
    },
    edgeStyles: {
      name: '边样式',
      desc: '选中连线后可设置线条样式与粗细。',
    },
    inheritEdgeColor: {
      name: '连线继承节点颜色',
      desc: '从彩色节点拖出新连线时，自动继承起点节点的颜色；不改已有连线。与「连线继承出口节点颜色」互斥，开启其中一项会自动关闭另一项。',
    },
    inheritEdgeTargetColor: {
      name: '连线继承出口节点颜色',
      desc: '从节点拖出新连线并连接到有颜色的终点（出口）节点时，自动继承终点节点的颜色，起点颜色不参与；终点未设色时保持默认。不改已有连线。与「连线继承节点颜色」互斥，开启其中一项会自动关闭另一项。',
    },
    extendedColorPicker: {
      name: '扩充画布颜色选择器',
      desc: '在原生颜色面板中追加自定义色块。',
    },
    customColors: {
      name: '自定义颜色列表',
      desc: '每行一个十六进制颜色，也支持逗号或空格分隔；重新打开颜色面板后生效。',
    },
    outlineColorsHeading: '默认颜色自定义',
    outlineColorsMaster: {
      name: '节点边框、分组边框、连线与箭头：修改默认色',
      desc: '开启后可按深色、浅色主题分别修改未设色元素的默认颜色；已设色元素与自身样式不变。关闭即恢复原生，已填颜色会保留。',
    },
    outlineDarkColors: {
      name: '深色主题',
      desc: '开启后应用下方深色主题颜色；建议选择比画布背景更亮的颜色。',
      all: {
        name: '节点边框、分组边框、连线与箭头：统一默认色',
        desc: '留空不使用统一色；填写后作为节点边框、分组边框和连线箭头的公共默认色。',
      },
      nodes: {
        name: '节点边框：单独默认色',
        desc: '留空跟随统一色。仅作用于未设色节点，已设色节点和无边框节点保持原样。',
      },
      groups: {
        name: '分组边框：单独默认色',
        desc: '留空跟随统一色。仅改变未设色分组的外框颜色。',
      },
      edges: {
        name: '连线与箭头：单独默认色',
        desc: '留空跟随统一色。仅作用于未设色连线与箭头，搜索高亮优先。',
      },
      groupLabel: {
        name: '分组左上角标签背景：单独默认色',
        desc: '独立于统一色，留空使用原生背景。填写后自动配黑或白文字；仅作用于未设色分组。',
      },
      allPlaceholder: '留空 = 不使用统一色',
      nativePlaceholder: '留空 = 原生默认色',
      inheritPlaceholder: '跟随统一色 {color}',
      invalidFormat: '格式应为 #RGB 或 #RRGGBB',
      pickColor: '打开颜色盘',
    },
    outlineLightColors: {
      name: '浅色主题',
      desc: '开启后应用下方浅色主题颜色；默认统一色为纯黑 #000000。',
      all: {
        name: '节点边框、分组边框、连线与箭头：统一默认色',
        desc: '留空不使用统一色；填写后作为节点边框、分组边框和连线箭头的公共默认色。',
      },
      nodes: {
        name: '节点边框：单独默认色',
        desc: '留空跟随统一色。仅作用于未设色节点，已设色节点和无边框节点保持原样。',
      },
      groups: {
        name: '分组边框：单独默认色',
        desc: '留空跟随统一色。仅改变未设色分组的外框颜色。',
      },
      edges: {
        name: '连线与箭头：单独默认色',
        desc: '留空跟随统一色。仅作用于未设色连线与箭头，搜索高亮优先。',
      },
      groupLabel: {
        name: '分组左上角标签背景：单独默认色',
        desc: '独立于统一色，留空使用原生背景。填写后自动配黑或白文字；仅作用于未设色分组。',
      },
      allPlaceholder: '留空 = 不使用统一色',
      nativePlaceholder: '留空 = 原生默认色',
      inheritPlaceholder: '跟随统一色 {color}',
      invalidFormat: '格式应为 #RGB 或 #RRGGBB',
      pickColor: '打开颜色盘',
    },
    currentCanvasEdgeTools: {
      name: '现有白板连线批量改色',
      desc: '开启后可重置或统一修改当前白板所有连线的实际颜色；会写入白板，可用撤销恢复。',
      resetName: '重置所有连线为默认色',
      resetDesc: '清除每条连线的自定义颜色，恢复原生默认色。',
      resetButton: '重置为默认色',
      customName: '统一改为自定义颜色',
      customDesc: '选择颜色后，所有连线立即改为该颜色；颜色盘选完自动关闭。',
      chooseColor: '选择颜色',
      statusReset: '已将 {count} 条连线重置为默认色。',
      statusResetUnchanged: '所有连线已经是默认色。',
      statusCustom: '已将 {count} 条连线统一改为 {color}。',
      statusCustomUnchanged: '所有连线已经是 {color}。',
      statusPartial: '已修改 {changed} 条连线，另有 {failed} 条修改失败。',
      statusFailed: '修改失败，请重试。',
      noCanvas: '请先打开一个白板。',
      readonly: '当前白板为只读，无法修改颜色。',
      noEdges: '当前白板没有连线。',
    },
    actionEnhancements: '操作增强',
    quickGroup: {
      name: 'Ctrl+G 快速分组',
      desc: '在白板中选中节点后按 Ctrl+G（macOS 为 Cmd+G）创建并命名分组；编辑文字或弹窗中不触发。',
    },
    customGroupPadding: {
      name: '自定义新建分组留白',
      desc: '开启后，快捷分组与原生「创建分组」共用下方留白；关闭时快捷分组固定 40px，手动分组恢复原生。',
    },
    ignoreEdgesWhenGrouping: {
      name: '创建分组时忽略所选连线',
      desc: '同时选中节点和连线时，只按节点计算分组范围，连线保持原样。',
    },
    groupPadding: {
      name: '新建分组边缘留白',
      desc: '新建分组外框到内容的四周距离（px）；仅在自定义留白开启时生效。',
    },
    blankGroupName: {
      name: '新建分组名称留空',
      desc: '新建分组时不预填「未命名组」，直接进入空白命名状态；不影响已有分组。',
    },
    groupFrameRename: {
      name: '双击分组边框重命名',
      desc: '双击分组边框即可编辑名称，无需先选中分组；只读模式下不生效。',
    },
    splitNode: {
      name: '拆分节点',
      desc: '将选中的单个文本节点按行、空行或 --- 拆分为多个独立文本节点。',
    },
    mergeNode: {
      name: '合并节点',
      desc: '按从上到下的顺序合并文本节点：相邻用单换行，间隔用空行；沿用最上方节点的样式。',
    },
    groupLock: {
      name: '锁定分组成员',
      desc: '锁定成员的组合关系并让分组边框实时跟随成员；可同时框选或多选一个／多个分组批量锁定，混合选择只锁未锁的，全部已锁时一次全部解锁。',
    },
    flipEdges: {
      name: '翻转边方向',
      desc: '翻转所选连线的方向，可从弹出菜单、右键菜单或命令面板执行。',
    },
    selectConnectedNodes: {
      name: '选择相连节点',
      desc: '选择与当前节点直接相连的节点；重复执行可逐层扩展。',
    },
    tidyGrid: {
      name: '网格整理',
      desc: '将所选节点按网格排列，保留原有大小。',
    },
    gridSpacing: {
      name: '网格间距',
      desc: '网格整理时节点之间的间距（px）。',
    },
    gridColumns: {
      name: '网格列数',
      desc: '0 为自动列数；大于 0 时使用固定列数。',
    },
    altClickMove: {
      name: 'Alt + 点击移动节点',
      desc: '选中节点后，按住 Alt 点击白板空白处，将所选节点移动到点击位置。',
    },
    altClickJoinLockedGroup: {
      name: 'Alt + 点击并入／拉出锁定分组',
      desc: '用 Alt + 点击移动节点或分组时，按落点自动校核成员关系：落在已锁定分组边框内，就把本次移动的节点、分组及随行成员并入并按原留白贴合边框；从已锁定分组中移出并落在原边框之外，就把本次移动的内容从原分组拉出，原边框按剩余成员重新贴合；落到另一个锁定分组内则直接转过去。无需解锁再重新锁定；选中已锁定的整个分组移动时，不会拆散它自己的内部成员。最后一个成员被拉出后，空分组留在原位并自动解除锁定。只影响 Alt + 点击，普通拖动、原生添加或快捷键对齐不会改变成员关系。需同时开启「Alt + 点击移动节点」和「锁定分组成员」。',
    },
    connectionSnapEnhance: {
      name: '连线时增强节点吸附范围',
      desc: '拖动连线或端点时，目标吸附范围扩大为原来的 3 倍；不影响节点吸附或已有连线。',
    },
    marqueeSelectEdges: {
      name: '框选时同时选中碰到的连线',
      desc: '框选时同时选中实际碰到的可见连线（含曲线、箭头和标签）；按住 Shift 可加选或减选。关闭后只框选节点。',
    },
    minimapHeading: '小地图',
    minimap: {
      name: '显示小地图',
      desc: '在右下角显示白板缩略图与当前视野，可点击跳转、拖动平移或收起；关闭后地图按钮也一并隐藏。',
    },
    canvasSearchHeading: '白板搜索',
    canvasSearch: {
      name: '白板内精确搜索',
      desc: '按 Ctrl/Cmd+F 打开搜索，支持区分大小写、全词与正则。命中会高亮在画布和小地图上，按 Enter 逐处跳转。',
    },
    canvasControlsHeading: '白板右侧控制栏',
    sidebarAddControls: {
      name: '把添加按钮移到右侧栏',
      desc: '将底部的「添加卡片」「添加笔记」「添加媒体文件」移入右侧控制栏，可统一排序和隐藏。',
    },
    rightSidebarCustomization: {
      name: '自定义右侧控制栏',
      desc: '拖动或点击箭头调整按钮顺序，点击眼睛可单独隐藏；隐藏项保留位置，可随时恢复。关闭后恢复原生完整控制栏。',
    },
    rightSidebarItems: {
      canvasSettings: '白板设定',
      addCard: '添加卡片',
      addNote: '添加笔记',
      addMedia: '添加媒体文件',
      undo: '撤销',
      redo: '重做',
      search: '在面板中搜索',
      zoomIn: '放大',
      zoomReset: '重置缩放',
      zoomToFit: '总览全局',
      zoomOut: '缩小',
      help: '帮助',
    },
    rightSidebarHide: '隐藏',
    rightSidebarShow: '显示',
    rightSidebarHiddenTag: '已隐藏',
    rightSidebarReset: '恢复默认布局',
    autoFitNoteNodes: {
      name: '添加笔记时自动完整显示',
      desc: '新增的 Markdown 笔记卡片按编辑器行宽展开，并自动适配到完整高度，避免截断和内部滚动。',
    },
    wheelZoomHeading: '滚轮缩放',
    wheelZoom: {
      name: '滚轮缩放画布',
      desc: '在画布上滚动滚轮直接缩放（以鼠标为中心）而不是上下平移；可滚动内容区域仍优先滚动内容。',
    },
    invertWheelZoom: {
      name: '反转滚轮缩放方向',
      desc: '开启后，向上滚动缩小、向下滚动放大；关闭时相反。',
    },
    extendedZoomOut: {
      name: '继续缩小查看全局',
      desc: '允许滚轮、缩小按钮和缩放至适合突破原生 6.25% 的最远缩小限制，以便查看整张白板。',
    },
    zoomIndicator: {
      name: '左下角显示缩放倍率',
      desc: '在白板左下角实时显示当前缩放百分比；仅作显示，不拦截鼠标操作。',
    },
    escOverview: {
      name: '按 Esc 回到全局视野',
      desc: '未选中任何元素时，按 Esc 按当前全部内容重新适配窗口；编辑、弹窗或选中状态仍优先响应原生 Esc。',
    },
    domainModeHeading: '领域模式',
    domainMode: {
      name: '领域模式（缩远看结构，放大看内容）',
      desc: '缩小后以分组大标题展示结构：模式 A 隐藏分组内容与内部连线，模式 B 让标题与内容随缩放渐变。只改显示，不改白板数据。',
    },
    domainModeDisplay: {
      name: '领域模式显示方式',
      desc: '模式 A 用居中大标题替代分组内容；模式 B 在显示大标题的同时保留分组内容，并随缩放渐变。',
      options: {
        original: '模式 A：大标题独显',
        coexist: '模式 B：共存渐显',
      },
    },
    domainModeCoexistOpacity: {
      name: '模式 B：内容起始透明度',
      desc: '缩小到阈值时，分组内容的起始透明度（10%–100%，默认 50%）；放大时逐渐恢复到 100%。',
    },
    domainModeOriginalGroup: {
      name: '仅模式 A 生效',
      desc: '仅在「模式 A：大标题独显」时生效，切换模式后保留但不生效。',
    },
    domainModeCoexistGroup: {
      name: '仅模式 B 生效',
      desc: '仅在「模式 B：共存渐显」时生效，切换模式后保留但不生效。',
    },
    domainModeCommonGroup: {
      name: '两种模式共用',
      desc: '以下选项在两种模式下都生效。',
    },
    domainModeKeepNativeLabels: {
      name: '同时显示原生分组左上角标题',
      desc: '显示居中大标题时，同时保留原生左上角分组标签；关闭后只显示居中标题，画面更简洁。',
    },
    domainModeAnimateFade: {
      name: '模式 A：交叉淡化动画',
      desc: '进入模式 A 时，大标题淡入、分组内容淡出；退出时反向恢复。',
    },
    domainModeFollowGroupColor: {
      name: '大标题颜色跟随分组颜色',
      desc: '开启后，已设色分组的居中大标题使用该分组颜色；未设色分组仍使用主题文字色。',
    },
    domainModeThreshold: {
      name: '缩到多小开始显示大标题',
      desc: '画布缩小到该百分比及以下时显示居中大标题；数值越大越早出现。模式 B 会从此处渐变到 100% 原生视图。',
    },
    domainModeMaxFontSize: {
      name: '居中大标题字号上限（px）',
      desc: '居中大标题在屏幕上的最大字号，默认 32 px；标题过长或分组过小时会自动缩小。',
    },
    highResExportHeading: '高清导出',
    highResExportFolder: {
      name: '高清导出文件夹',
      desc: '填写仓库内的相对文件夹后，导出会自动保存到该位置；留空则每次选择保存位置。',
    },
    highResExportFolderPlaceholder: '例如：附件/白板高清导出（留空则每次选择）',
    highResExportFileName: {
      name: '高清导出文件命名',
      desc: '导出 PNG 的文件名模板，不含 .png。可用 {name}、{yyyyMMddHHmmss} 及 {yyyy}/{MM}/{dd}/{HH}/{mm}/{ss}；留空使用「原白板名-高清」。',
    },
    highResExportQuality: {
      name: '超清导出质量',
      desc: '自动会优先使用最高 400% 的单张导出，过大时生成一张总览加多张超清分幅。也可固定倍率，倍率越高越清晰、文件也越大。',
      options: {
        auto: '自动（推荐）',
        '1': '100%（原始大小）',
        '1.25': '125%',
        '1.5': '150%（高清）',
        '1.75': '175%',
        '2': '200%（超清）',
        '3': '300%（极致）',
        '4': '400%（极限）',
      },
    },
    alignmentShortcuts: {
      heading: '对齐快捷键',
      dragSnap: {
        name: '鼠标拖动时智能吸附对齐',
        desc: '用鼠标拖动节点或分组时，自动吸附到附近其他节点、分组边框（包括所在的外层分组）的左／中／右、上／中／下对齐参考线；松手后保持对齐位置。命中正中央的中心线时显示当前较深的紫色强调线，其余边缘对齐线沿用原生 Obsidian 白板吸附线的颜色和透明度。组内元素优先吸附外层分组边框中心，拖动分组时内部成员保持整体随行与锁定留白。只影响鼠标拖动，不需要点击对齐快捷键；关闭后恢复完全自由拖动。',
      },
      enable: {
        name: '启用对齐快捷键',
        desc: '选中节点后，用自定义按键快速对齐、排列、分布或拉伸。',
      },
      groupAware: {
        name: '优化分组对齐',
        desc: '对齐、分布或按行／列／网格排列时，把所选分组（包括已锁定成员的分组）当作一个整体：移动分组边框的同时，内部全部成员跟随同样的位移，保持组内布局与锁定留白不变，避免分组与节点、分组与分组对不齐。水平居中／垂直居中支持半像素坐标，奇数与偶数尺寸的节点、分组边框中心也能完全重合。关闭后恢复原有逐元素移动行为；仅影响移动类操作，不改变拉伸对齐。',
      },
      tip: '每个操作可填按键序列：例如 44 表示 1 秒内连按两次 4，q 表示按一次 q；留空表示不设置。输入文字或打开弹窗时不触发。',
      unset: '未设置',
      actions: {
        left: '左对齐',
        right: '右对齐',
        top: '顶端对齐',
        bottom: '底端对齐',
        horizontalCenter: '水平居中',
        verticalCenter: '垂直居中',
        distributeHorizontal: '横向分布',
        distributeVertical: '纵向分布',
        arrangeHorizontal: '按行排列',
        arrangeVertical: '按列排列',
        arrangeGrid: '按网格排列',
        justifyHorizontal: '水平拉伸对齐',
        justifyVertical: '纵向拉伸对齐',
      },
    },
  },
  en: {
    title: 'Tommyuan Canvas Enhancer settings',
    homeTab: 'Home',
    canvasEnhancements: 'Canvas enhancements',
    toggleOn: 'On',
    toggleOff: 'Off',
    language: {
      name: 'Interface language',
      desc: 'Choose the display language for this settings page.',
      options: {
        auto: 'Follow Obsidian',
        zh: '简体中文',
        en: 'English',
      },
    },
    toolbarOrderHeading: 'Plugin toolbar button order',
    toolbarOrderDesc: 'Only buttons added by this plugin are affected. Drag the handle or use the arrows to reorder; changes save automatically.',
    toolbarOrderItems: {
      groupLock: 'Lock / unlock group',
      nodeStyles: 'Enhanced styles',
      edgeFlip: 'Reverse edge direction',
      splitNode: 'Split node',
      mergeNode: 'Merge nodes',
      exportPng: 'Export selected nodes as PNG',
    },
    toolbarMoveUp: 'Move up',
    toolbarMoveDown: 'Move down',
    toolbarOrderReset: 'Reset to default order',
    styleEnhancements: 'Style enhancements',
    canvasFont: {
      name: 'Unified canvas font',
      desc: 'Use one font for all canvas text, applied as soon as you choose it. Font files live in the plugin’s fonts folder.',
    },
    canvasFontDefaultOption: 'Obsidian default font',
    canvasFontImport: 'Import font',
    canvasFontImportTooltip: 'Choose a .ttf, .otf, .woff, or .woff2 file to import and apply immediately.',
    canvasFontImporting: 'Importing…',
    canvasFontOpenFolder: 'Open fonts folder',
    canvasFontOpenFolderTooltip: 'Open the fonts folder inside the plugin directory.',
    canvasFontStatusEmpty: 'fonts folder is empty · supports .ttf / .otf / .woff / .woff2',
    canvasFontStatusCount: '{count} font(s) found · open the drop-down for the latest list',
    canvasFontStatusUnavailable: 'The fonts folder is unavailable here (desktop only)',
    nodeBackground: {
      name: 'Deepen node backgrounds',
      desc: 'Deepens ordinary node backgrounds so text is easier to read. Text, groups, and edges are untouched.',
    },
    nodeBackgroundStrength: {
      name: 'Node background strength (0–100)',
      desc: 'Higher values deepen the background; 0 is native and 100 is strongest. Default 70.',
    },
    nodeStyles: {
      name: 'Node styles',
      desc: 'Set shape, border style, and thickness on selected nodes; saved with the canvas.',
    },
    edgeStyles: {
      name: 'Edge styles',
      desc: 'Set line style and thickness on selected edges.',
    },
    inheritEdgeColor: {
      name: 'Inherit node color for edges',
      desc: 'New edges dragged from a colored node inherit the source node\'s color. Existing edges are untouched. Mutually exclusive with "Edges inherit exit node color": turning on either one turns off the other.',
    },
    inheritEdgeTargetColor: {
      name: 'Edges inherit exit node color',
      desc: 'New edges dragged onto a colored destination (exit) node inherit that node\'s color instead of the source color. If the destination is uncolored, the edge stays at its default color. Existing edges are untouched. Mutually exclusive with "Inherit node color for edges": turning on either one turns off the other.',
    },
    extendedColorPicker: {
      name: 'Extended canvas color picker',
      desc: 'Add custom color swatches to the native color picker.',
    },
    customColors: {
      name: 'Custom color list',
      desc: 'One hexadecimal color per line; commas and spaces also work. Reopen the color picker to apply changes.',
    },
    outlineColorsHeading: 'Default color customization',
    outlineColorsMaster: {
      name: 'Node borders, group borders, and edges with arrowheads: customize default colors',
      desc: 'Customize default colors for uncolored elements separately for dark and light themes. Colored elements and existing styles stay unchanged. Turn off to restore native colors; entered values are kept.',
    },
    outlineDarkColors: {
      name: 'Dark theme',
      desc: 'Apply the dark-theme colors below when on. On dark backgrounds, prefer colors brighter than the canvas.',
      all: {
        name: 'Node borders, group borders, and edges with arrowheads: shared default color',
        desc: 'Leave blank for no shared color. A valid color becomes the common default for node borders, group borders, and edges with arrowheads.',
      },
      nodes: {
        name: 'Node borders: individual default color',
        desc: 'Blank follows the shared color. Applies only to uncolored nodes; colored and borderless nodes stay unchanged.',
      },
      groups: {
        name: 'Group borders: individual default color',
        desc: 'Blank follows the shared color. Only the outer border of uncolored groups changes.',
      },
      edges: {
        name: 'Edges and arrowheads: individual default color',
        desc: 'Blank follows the shared color. Applies only to uncolored edges and arrowheads; search highlighting takes priority.',
      },
      groupLabel: {
        name: 'Top-left group label background: individual color',
        desc: 'Independent of the shared color; blank keeps the native background. When set, label text automatically turns black or white. Applies to uncolored groups only.',
      },
      allPlaceholder: 'Blank = no shared color',
      nativePlaceholder: 'Blank = native default',
      inheritPlaceholder: 'Follow shared {color}',
      invalidFormat: 'Use #RGB or #RRGGBB',
      pickColor: 'Open color picker',
    },
    outlineLightColors: {
      name: 'Light theme',
      desc: 'Apply the light-theme colors below when on. The default shared color is pure black #000000.',
      all: {
        name: 'Node borders, group borders, and edges with arrowheads: shared default color',
        desc: 'Leave blank for no shared color. A valid color becomes the common default for node borders, group borders, and edges with arrowheads.',
      },
      nodes: {
        name: 'Node borders: individual default color',
        desc: 'Blank follows the shared color. Applies only to uncolored nodes; colored and borderless nodes stay unchanged.',
      },
      groups: {
        name: 'Group borders: individual default color',
        desc: 'Blank follows the shared color. Only the outer border of uncolored groups changes.',
      },
      edges: {
        name: 'Edges and arrowheads: individual default color',
        desc: 'Blank follows the shared color. Applies only to uncolored edges and arrowheads; search highlighting takes priority.',
      },
      groupLabel: {
        name: 'Top-left group label background: individual color',
        desc: 'Independent of the shared color; blank keeps the native background. When set, label text automatically turns black or white. Applies to uncolored groups only.',
      },
      allPlaceholder: 'Blank = no shared color',
      nativePlaceholder: 'Blank = native default',
      inheritPlaceholder: 'Follow shared {color}',
      invalidFormat: 'Use #RGB or #RRGGBB',
      pickColor: 'Open color picker',
    },
    currentCanvasEdgeTools: {
      name: 'Bulk-recolor edges in the current canvas',
      desc: 'When on, reset or replace the actual colors of every edge in the current canvas. This writes canvas data and can be undone.',
      resetName: 'Reset all edges to the default color',
      resetDesc: 'Clears every edge’s custom color and restores the native default.',
      resetButton: 'Reset to default',
      customName: 'Set all edges to one custom color',
      customDesc: 'After you choose a color, every edge changes to it immediately and the color picker closes.',
      chooseColor: 'Choose color',
      statusReset: 'Reset {count} edge(s) to the default color.',
      statusResetUnchanged: 'All edges already use the default color.',
      statusCustom: 'Changed {count} edge(s) to {color}.',
      statusCustomUnchanged: 'All edges already use {color}.',
      statusPartial: 'Changed {changed} edge(s); {failed} could not be changed.',
      statusFailed: 'Couldn’t change the edge colors. Please try again.',
      noCanvas: 'Open a canvas first.',
      readonly: 'This canvas is read-only; colors cannot be changed.',
      noEdges: 'This canvas has no edges.',
    },
    actionEnhancements: 'Action enhancements',
    quickGroup: {
      name: 'Quick group with Ctrl+G',
      desc: 'Select nodes on a canvas and press Ctrl+G (Cmd+G on macOS) to create and name a group. Ignored while typing or in dialogs.',
    },
    customGroupPadding: {
      name: 'Custom padding for new groups',
      desc: 'When on, quick grouping and native Create group share the padding below. When off, quick grouping uses a fixed 40 px and manual grouping returns to native padding.',
    },
    ignoreEdgesWhenGrouping: {
      name: 'Ignore selected edges when creating groups',
      desc: 'When nodes and edges are selected together, compute the group from nodes only. Edges stay unchanged.',
    },
    groupPadding: {
      name: 'Padding around new groups',
      desc: 'Distance in pixels from the selection to the new group border. Used only while custom padding is on.',
    },
    blankGroupName: {
      name: 'Leave the name of new groups blank',
      desc: 'New groups start with an empty name instead of “Untitled group”, ready for typing. Existing groups are untouched.',
    },
    groupFrameRename: {
      name: 'Double-click a group frame to rename',
      desc: 'Double-click a group border to edit its name without selecting it first. Disabled in read-only mode.',
    },
    splitNode: {
      name: 'Split node',
      desc: 'Split one selected text node into separate text nodes by line, blank line, or a --- delimiter.',
    },
    mergeNode: {
      name: 'Merge nodes',
      desc: 'Merge text nodes from top to bottom: adjacent nodes use single line breaks, separated nodes use blank lines. The top node’s style is kept.',
    },
    groupLock: {
      name: 'Lock group members',
      desc: 'Lock group membership with a live fitted frame. Marquee- or multi-select one or more groups to lock every unlocked one; already locked groups stay unchanged. When all selected groups are locked, unlock them all.',
    },
    flipEdges: {
      name: 'Reverse edge direction',
      desc: 'Flip selected edges from the pop-up menu, context menu, or command palette.',
    },
    selectConnectedNodes: {
      name: 'Select connected nodes',
      desc: 'Select nodes directly connected to the current selection; repeat to expand one layer at a time.',
    },
    tidyGrid: {
      name: 'Tidy into a grid',
      desc: 'Rearrange selected nodes into a grid while keeping their sizes.',
    },
    gridSpacing: {
      name: 'Grid spacing',
      desc: 'Gap between nodes in pixels when tidying into a grid.',
    },
    gridColumns: {
      name: 'Grid columns',
      desc: '0 chooses columns automatically; values above 0 set a fixed column count.',
    },
    altClickMove: {
      name: 'Alt-click to move nodes',
      desc: 'With nodes selected, hold Alt and click an empty canvas spot to move the selection there.',
    },
    altClickJoinLockedGroup: {
      name: 'Alt-click to join or pull out of locked groups',
      desc: 'Alt-click movement now updates locked membership from the destination. Drop inside a locked frame to add the moved nodes, groups, and carried members to that lock and refit it with its original padding. Drop outside when moving content out of a locked group to remove those moved items from the source lock and refit the frame around the remaining members. Dropping into another locked group transfers them directly. No unlocking or relocking is needed. Moving an entire locked group keeps its own members together. When the last member leaves, the empty group stays where it was and is unlocked automatically. Only Alt-click is affected; ordinary drags, native additions, and alignment shortcuts leave membership unchanged. Requires both Alt-click to move nodes and Group membership lock.',
    },
    connectionSnapEnhance: {
      name: 'Stronger node snapping while connecting edges',
      desc: 'Triples the target snap range when dragging a new edge or reconnecting an endpoint. Node snapping and existing edges are unaffected.',
    },
    marqueeSelectEdges: {
      name: 'Include intersecting edges in marquee selection',
      desc: 'Marquee selection also picks visible edges it actually touches, including curves, arrowheads, and labels. Hold Shift to add or remove; turn off for native node-only selection.',
    },
    minimapHeading: 'Minimap',
    minimap: {
      name: 'Show minimap',
      desc: 'Shows a canvas thumbnail and current viewport at the bottom right. Click to jump, drag to pan, or collapse it; turning this off removes its button too.',
    },
    canvasSearchHeading: 'Canvas search',
    canvasSearch: {
      name: 'Precise in-canvas search',
      desc: 'Press Ctrl/Cmd+F to search, with case-sensitive, whole-word, and regex options. Matches are highlighted on the canvas and minimap; press Enter to jump between them.',
    },
    canvasControlsHeading: 'Canvas right-side controls',
    sidebarAddControls: {
      name: 'Move Add buttons to the right-side controls',
      desc: 'Move Add card, Add note, and Add media from the bottom bar into the right-side controls so they can be reordered and hidden together.',
    },
    rightSidebarCustomization: {
      name: 'Customize the right-side controls',
      desc: 'Drag or use the arrows to reorder; click an eye to hide or show one control. Hidden controls keep their place. Turn off to restore the full native toolbar.',
    },
    rightSidebarItems: {
      canvasSettings: 'Canvas settings',
      addCard: 'Add card',
      addNote: 'Add note',
      addMedia: 'Add media file',
      undo: 'Undo',
      redo: 'Redo',
      search: 'Search in panel',
      zoomIn: 'Zoom in',
      zoomReset: 'Reset zoom',
      zoomToFit: 'Zoom to fit',
      zoomOut: 'Zoom out',
      help: 'Help',
    },
    rightSidebarHide: 'Hide',
    rightSidebarShow: 'Show',
    rightSidebarHiddenTag: 'Hidden',
    rightSidebarReset: 'Reset to default layout',
    autoFitNoteNodes: {
      name: 'Show new notes in full when adding them',
      desc: 'New Markdown note cards expand to the editor line width and fit their full height, avoiding clipping and inner scrolling.',
    },
    wheelZoomHeading: 'Wheel zoom',
    wheelZoom: {
      name: 'Zoom the canvas with the mouse wheel',
      desc: 'Scroll over a canvas to zoom around the pointer instead of panning vertically. Scrollable content still takes priority inside cards.',
    },
    invertWheelZoom: {
      name: 'Invert wheel zoom direction',
      desc: 'When on, scrolling up zooms out and scrolling down zooms in; off is the reverse.',
    },
    extendedZoomOut: {
      name: 'Zoom out further for a full overview',
      desc: 'Let the wheel, zoom-out button, and Zoom to fit go beyond the native 6.25% minimum to show the entire canvas.',
    },
    zoomIndicator: {
      name: 'Show zoom percentage in the bottom-left corner',
      desc: 'Shows the current zoom percentage in real time at the bottom left. Display only; it never intercepts the pointer.',
    },
    escOverview: {
      name: 'Press Esc to return to the global view',
      desc: 'With nothing selected, Esc re-fits the window to all current content. Editing, dialogs, and active selections keep their native Esc behavior first.',
    },
    domainModeHeading: 'Domain mode',
    domainMode: {
      name: 'Domain mode (structure when zoomed out, content when zoomed in)',
      desc: 'Below the zoom threshold, labeled groups appear as large centered titles to reveal structure. Mode A hides grouped content and internal edges; Mode B crossfades titles and content with zoom. Display only; canvas data is never changed.',
    },
    domainModeDisplay: {
      name: 'Domain mode display',
      desc: 'Mode A replaces grouped content with large centered titles. Mode B keeps the content visible and blends titles and content as you zoom.',
      options: {
        original: 'Mode A — Large titles only',
        coexist: 'Mode B — Coexist fade',
      },
    },
    domainModeCoexistOpacity: {
      name: 'Mode B: starting opacity of group content',
      desc: 'Starting opacity of grouped content at the zoom threshold (10%–100%, default 50%). It rises to 100% as you zoom in.',
    },
    domainModeOriginalGroup: {
      name: 'Applies only to Mode A',
      desc: 'Takes effect only in Mode A — Large titles only. Values are kept when you switch modes.',
    },
    domainModeCoexistGroup: {
      name: 'Applies only to Mode B',
      desc: 'Takes effect only in Mode B — Coexist fade. Values are kept when you switch modes.',
    },
    domainModeCommonGroup: {
      name: 'Shared by both modes',
      desc: 'These options apply in both modes.',
    },
    domainModeKeepNativeLabels: {
      name: 'Also show native top-left group titles',
      desc: 'Keeps the native top-left group labels visible alongside centered titles. Turn off for a cleaner view with centered titles only.',
    },
    domainModeAnimateFade: {
      name: 'Mode A: crossfade animation',
      desc: 'Titles fade in while grouped content fades out when entering Mode A; reversing when leaving.',
    },
    domainModeFollowGroupColor: {
      name: 'Match title color to the group color',
      desc: 'When on, centered titles of colored groups use their group color. Uncolored groups keep the theme text color.',
    },
    domainModeThreshold: {
      name: 'Zoom threshold for large titles',
      desc: 'Centered titles appear at or below this zoom percentage; higher values trigger earlier. Mode B blends from here up to the native view at 100%.',
    },
    domainModeMaxFontSize: {
      name: 'Maximum group title font size (px)',
      desc: 'Upper limit for centered titles on screen, default 32 px. Long titles or small groups shrink automatically to fit.',
    },
    highResExportHeading: 'High-resolution export',
    highResExportFolder: {
      name: 'High-resolution export folder',
      desc: 'A vault-relative folder for PNG exports. When set, files save there automatically; when blank, choose a location each time.',
    },
    highResExportFolderPlaceholder: 'e.g. Attachments/Canvas Exports (blank to choose each time)',
    highResExportFileName: {
      name: 'High-resolution export file name',
      desc: 'File name template for PNG exports, without .png. Placeholders: {name}, {yyyyMMddHHmmss}, {yyyy}, {MM}, {dd}, {HH}, {mm}, {ss}. Blank uses the canvas name followed by -高清.',
    },
    highResExportQuality: {
      name: 'Ultra-high-resolution quality',
      desc: 'Auto uses the highest single-image scale up to 400%, or one overview plus ultra-HD detail panels for oversized selections. A pinned scale keeps that exact zoom and may produce more, larger files.',
      options: {
        auto: 'Auto (recommended)',
        '1': '100% (original size)',
        '1.25': '125%',
        '1.5': '150% (high definition)',
        '1.75': '175%',
        '2': '200% (ultra high definition)',
        '3': '300% (extreme)',
        '4': '400% (maximum)',
      },
    },
    alignmentShortcuts: {
      heading: 'Alignment shortcuts',
      dragSnap: {
        name: 'Smart alignment snapping while dragging',
        desc: 'When you drag a node or group with the mouse, it automatically snaps to nearby left/center/right and top/middle/bottom alignment guides of other nodes and group frames (including the enclosing outer group). The snapped position is kept when released. A center-line match (horizontal or vertical centering) uses the current deeper purple emphasis; edge alignment guides keep the color and opacity of Obsidian Canvas native snap guides. Items inside a group prefer the center of their outer group frame, and dragging a group keeps its members and lock padding together. This works directly during mouse drag and does not require alignment shortcuts; turn it off for completely free dragging.',
      },
      enable: {
        name: 'Enable alignment shortcuts',
        desc: 'Use custom key sequences to align, arrange, distribute, or stretch selected nodes.',
      },
      groupAware: {
        name: 'Optimize group alignment',
        desc: 'When aligning, distributing, or arranging in rows, columns, or a grid, treat each selected group (including groups with locked membership) as one rigid unit: its frame and every contained member move by the same offset, preserving internal layout and lock padding. This prevents nodes misaligning with groups or groups misaligning with each other. Horizontal and vertical centering uses half-pixel coordinates when needed, so nodes and group frames of odd or even sizes can share the exact same center. Turn off to restore the previous per-element movement. Only movement actions are affected; stretch actions are unchanged.',
      },
      tip: 'Enter a key sequence per action: 44 means press 4 twice within one second, and q means press q once. Blank means no shortcut. Typing in inputs or open dialogs suppresses shortcuts.',
      unset: 'Not set',
      actions: {
        left: 'Align left',
        right: 'Align right',
        top: 'Align top',
        bottom: 'Align bottom',
        horizontalCenter: 'Center horizontally (align center X)',
        verticalCenter: 'Center vertically (align center Y)',
        distributeHorizontal: 'Distribute horizontally',
        distributeVertical: 'Distribute vertically',
        arrangeHorizontal: 'Arrange in a row',
        arrangeVertical: 'Arrange in a column',
        arrangeGrid: 'Arrange in a grid',
        justifyHorizontal: 'Stretch horizontally',
        justifyVertical: 'Stretch vertically',
      },
    },
  },
};
