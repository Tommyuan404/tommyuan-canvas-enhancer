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

export interface SettingsText {
  title: string;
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
  extendedColorPicker: SettingCopy;
  customColors: SettingCopy;
  highlightConnectedEdges: SettingCopy;
  unrelatedEdgeDimming: SettingCopy;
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
    enable: SettingCopy;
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
    language: {
      name: '界面语言',
      desc: '选择设置页面的显示语言。「跟随 Obsidian」会自动使用 Obsidian 的界面语言；目前支持简体中文和英文。',
      options: {
        auto: '跟随 Obsidian',
        zh: '简体中文',
        en: 'English',
      },
    },
    toolbarOrderHeading: '插件工具栏按钮排序',
    toolbarOrderDesc: '拖动左侧手柄，或点击右侧的上下箭头，调整本插件追加到白板浮动工具栏的按钮顺序。只调整插件按钮，不改动 Obsidian 原生按钮的位置；按钮仍会根据当前选择与功能开关自动显示或隐藏。更改会自动保存。',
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
      desc: '为整个白板里的文字统一选择一款字体，选中后立即应用。字体文件放在本插件的 fonts 文件夹；点开下拉框会实时重新扫描，也可以直接增删其中的文件。',
    },
    canvasFontDefaultOption: 'Obsidian 默认字体',
    canvasFontImport: '导入字体',
    canvasFontImportTooltip: '从本机选择 .ttf、.otf、.woff 或 .woff2 字体文件，复制到插件的 fonts 文件夹并立即应用到整个白板。',
    canvasFontImporting: '导入中…',
    canvasFontOpenFolder: '打开字体文件夹',
    canvasFontOpenFolderTooltip: '在系统文件管理器中打开插件目录下的 fonts 文件夹，可随时复制、删除或重命名字体文件。',
    canvasFontStatusEmpty: 'fonts 文件夹为空 · 支持 .ttf / .otf / .woff / .woff2',
    canvasFontStatusCount: 'fonts 文件夹中已找到 {count} 款字体 · 点击下拉框查看最新列表',
    canvasFontStatusUnavailable: '当前环境无法访问字体文件夹（仅桌面版支持）',
    nodeBackground: {
      name: '节点底色加深',
      desc: '默认开启。加强文本、笔记、文件、图片、链接等普通节点自身的底部背景色，让文字背后更厚实、更容易看清。暗色主题下，未设色节点按强度向纯黑加深，彩色节点保留自己的色相并加深为更浓的深色；亮色主题仍使用适配浅底深字的方案。不改白板背景、分组外框、连线或文字颜色；关闭立即恢复原生底色，并保留已调强度。',
    },
    nodeBackgroundStrength: {
      name: '节点底色加深强度（0–100）',
      desc: '类似调节底色的不透明度：数值越大，文字背后的底色越浓、越厚实；0 保持原生不增强，100 为最高档。暗色主题的未设色节点按强度向纯黑混合：70 为 70% 纯黑，100 为纯黑；彩色节点仍保留原色相，最高按 40% 比例加深。拖动滑块或直接输入数字，按回车或点击别处生效；自动取整、限制在 0–100 并立即保存，所有已打开的白板同步更新。默认 70；若亮色节点显得过艳，可适当调低。',
    },
    nodeStyles: {
      name: '节点样式',
      desc: '在选中节点时提供形状（正圆形、菱形、六边形）、边框样式（虚线、点线、无边框）与边框粗细。样式保存在 .canvas 文件的 enhancer 字段中。',
    },
    edgeStyles: {
      name: '边样式',
      desc: '在选中边时提供线条样式（虚线、波浪线、流动虚线）与粗细。',
    },
    inheritEdgeColor: {
      name: '连线继承节点颜色',
      desc: '从有颜色的节点拖出连线时，自动把新连线设置为与该节点相同的颜色（只影响新拖出的连线，不会修改已有连线）。',
    },
    extendedColorPicker: {
      name: '扩充画布颜色选择器',
      desc: '在原生颜色面板中追加自定义颜色色块（选中节点或连线时点击「设置颜色」即可看到更多颜色）。',
    },
    customColors: {
      name: '自定义颜色列表',
      desc: '每行一个十六进制颜色（支持 #RRGGBB 或 #RGB），也支持逗号 / 空格分隔；修改后重新打开颜色面板即可生效。',
    },
    highlightConnectedEdges: {
      name: '关联边高亮',
      desc: '选中节点时高亮与其相连的边，并弱化其他边。',
    },
    unrelatedEdgeDimming: {
      name: '关联边弱化程度',
      desc: '值越小，非关联边越淡。',
    },
    actionEnhancements: '操作增强',
    quickGroup: {
      name: 'Ctrl+G 快速分组',
      desc: '在白板中选中节点后按 Ctrl+G（macOS 也可用 Cmd+G），立即将所选内容创建为原生分组并进入命名状态。分组边距由下方「自定义新建分组留白」的开启状态与数值决定：默认四周各留 40px，开启自定义后键盘快速分组与手动原生「创建分组」共用那里设定的同一数值。仅在白板为当前活动视图且未在输入框、弹窗或节点文字编辑中生效；启用后，白板内按 Ctrl+G 优先创建分组，而不是打开图谱视图。关闭本项可恢复原生快捷键，不影响「新建分组名称留空」与自定义留白。',
    },
    customGroupPadding: {
      name: '自定义新建分组留白',
      desc: '默认开启。开启后，无论用 Ctrl+G / Cmd+G 快速分组，还是通过白板原生右键菜单的「创建分组」手动创建，所选内容包围盒四周都会统一留出下方设定的同一数值（默认 40px），所以键盘与手动点击创建出的分组边缘距离完全一致。关闭后不再使用自定义数值：快速分组恢复插件默认的固定 40px 留白，手动「创建分组」恢复 Obsidian 原生留白。本开关独立于「Ctrl+G 快速分组」：即使关闭快捷键，只要这里仍开启，手动「创建分组」也会使用下方数值。只改变新建分组时的外框尺寸，不移动或缩放所选内容，也不改动已有分组。',
    },
    ignoreEdgesWhenGrouping: {
      name: '创建分组时忽略所选连线',
      desc: '默认开启。当你同时选中了节点和连线（例如框选节点时不可避免地误选了一根或多根连线），无论用 Ctrl+G / Cmd+G 快速分组，还是用白板原生右键菜单的「创建分组」，都只按选中的节点计算分组范围和创建分组；所选连线不参与包围盒，不会因为弯线伸到远处或绕到旁边就把分组撑得很大或带偏位置。连线本身不会被删除、改色或改变连接关系，仍保持原样。只选中连线、没有任何选中节点时，沿用原来的连线分组兜底行为。关闭本开关后恢复插件之前的行为：所选连线的范围也会计入分组包围盒。',
    },
    groupPadding: {
      name: '新建分组边缘留白',
      desc: '新建分组时，所选内容包围盒四周到分组外框的距离，单位像素（px）。默认 40，允许范围 0–200。可以拖动滑块，也可以直接在右侧输入框填写数字：填完按回车或点击别处生效，自动取整，超出范围会调整到最近的边界。该数值仅在「自定义新建分组留白」开启时生效，键盘快速分组与手动「创建分组」共用同一个数。',
    },
    blankGroupName: {
      name: '新建分组名称留空',
      desc: '默认开启。通过 Ctrl+G 快速分组，或使用白板原生的「创建分组」新建分组时，名称不再预先填入并全选「未命名组」，一开始就是完全空白，同时仍会立即进入命名状态，可以直接输入想要的名称。若不想命名，直接点击别处或按回车，分组会保持真正的无名称，不会留下「未命名组」或任何文字。关闭后恢复 Obsidian 原生行为：新建分组先显示默认的「未命名组」。只影响新建分组的那一刻，不会修改任何已有分组的名称。',
    },
    groupFrameRename: {
      name: '双击分组边框重命名',
      desc: '默认开启。在白板中直接双击分组的边框轮廓（边框线附近，向内约 10px、向外约 6px 都算命中），即可立即进入该分组的原生命名编辑：自动选中并聚焦这个分组，显示名称输入框并全选原有名称，直接输入新名称即可替换，按回车或点击别处保存。不需要先选中分组，也不需要再寻找或手动点击分组名称文字；已有名称和无名称的分组都可以这样修改。只对分组自身的外框生效，双击分组内部的卡片、连线、分组名称文字、工具栏按钮或其他控件仍按各自原生方式处理；只读模式不生效。关闭后恢复 Obsidian 原生行为，不改动任何分组的位置、大小或白板数据。',
    },
    splitNode: {
      name: '拆分节点',
      desc: '选中单个文本节点后，可按每行、按空行或按分隔符（---）拆分成多个独立的文本节点，不会创建分组。拆分后的节点在原位置向下依次排列，宽度不小于新建节点的默认宽度。',
    },
    mergeNode: {
      name: '合并节点',
      desc: '选中两个或更多文本节点后，可按从上到下的顺序合并：贴着合用单换行连接，隔着合用空行连接。合并后的节点沿用最上方节点的位置、颜色与样式。',
    },
    groupLock: {
      name: '锁定分组成员',
      desc: '启用后，选中一个分组即可点击画布工具栏的锁按钮固定成员组合。锁定的不是位置：移动分组时，锁定时包含的成员会一起移动；其他分组重叠时不会把受保护的成员拉走。未锁定时仍按原生方式随位置吸纳节点，也可以继续向内添加节点；解锁后恢复原生行为。',
    },
    flipEdges: {
      name: '翻转边方向',
      desc: '选中边后可从弹出菜单、右键菜单或命令面板翻转边的方向。',
    },
    selectConnectedNodes: {
      name: '选择相连节点',
      desc: '选择与当前所选节点直接相连的节点（可重复执行以逐层扩展）。',
    },
    tidyGrid: {
      name: '网格整理',
      desc: '把所选节点按网格重新排列，保留原有大小。',
    },
    gridSpacing: {
      name: '网格间距',
      desc: '网格整理时节点之间的间距（像素）。',
    },
    gridColumns: {
      name: '网格列数',
      desc: '0 表示自动（按节点数量取平方根向上取整）；大于 0 时使用固定列数。',
    },
    altClickMove: {
      name: 'Alt + 点击移动节点',
      desc: '选中节点后，按住 Alt 并点击画布空白处，所选节点会移动到点击位置（单个节点以中心对齐点击点；多选时整体移动并保持相对位置）。原有鼠标拖动移动节点的方式保持不变。',
    },
    connectionSnapEnhance: {
      name: '连线时增强节点吸附范围',
      desc: '开启后（默认开启），从节点的连接点拖出新连线，或拖动已有连线的端点改接到别的节点时，目标节点的吸附范围扩大到原来的 3 倍：原生需要靠近目标节点的连接点约 15 个画布单位，增强后约 45 个，更容易吸附到想连接的节点。如果画布缩得很小，还会保证距离目标连接点约 12 个屏幕像素以内都能吸附，避免范围跟着画布缩得几乎点不中。只影响拖动连线时的目标吸附，不改变拖动节点时的对象吸附、网格对齐、已有连线的位置或任何白板数据。关闭后恢复原生范围。',
    },
    marqueeSelectEdges: {
      name: '框选时同时选中碰到的连线',
      desc: '开启后（默认开启），在白板空白处按住鼠标左键拖出框选矩形时，除了 Obsidian 原生会选中的节点，边框碰到或框住的可见连线也会一起选中，不必再一根一根点击。判断依据是屏幕上真正画出的线：弯曲连线按实际曲线、波浪样式按可见波形、粗细按实际线宽，并包含箭头与连线标签；不会因为框经过弯线外的空白就误选整条线。按住 Shift 框选时沿用原生切换规则，对碰到的连线加选或减选。选中后可直接用原生方式批量改颜色或按 Delete 删除。只扩展拖框选择的结果，不修改任何白板数据，也不改变单独点击连线、点击节点或拖动节点。关闭后完全恢复原生只框选节点的行为。',
    },
    minimapHeading: '小地图',
    minimap: {
      name: '小地图',
      desc: '在白板右下角显示整个白板的缩略图和当前视野框。点击地图可跳转到对应位置，拖动视野框可平移白板，也可直接拖动到视野框外跳转；悬停地图右上角可点击收起按钮，折叠为右下角的地图按钮。开关关闭后同时移除小地图和地图按钮。',
    },
    canvasSearchHeading: '白板搜索',
    canvasSearch: {
      name: '白板内精确搜索',
      desc: '在白板中按 Ctrl/Cmd + F（也可点击右下角控制栏的搜索图标）打开搜索框。默认按字面量匹配并统计每一处出现，支持区分大小写、全词与正则表达式。输入时不会移动视野：命中先全部用高饱和鲜红标在右下角小地图上（包括屏幕外和尚未渲染的卡片），画布上命中的卡片、连线与标签带加粗的鲜红脉冲闪烁描边，当前可见的文字以亮红底深色字高亮；按下「下一处」或 Enter 后才开始逐处跳转。点击搜索框右下方的「范围」可选择是否搜索 Markdown 笔记正文、连线标签、分组标签和网页链接/标题。',
    },
    canvasControlsHeading: '白板右侧控制栏',
    sidebarAddControls: {
      name: '把添加卡片、添加笔记、添加媒体文件移到右侧栏',
      desc: '开启后（默认开启），白板底部正中原生的「添加卡片」「添加笔记」「添加媒体文件」三个按钮会从底部移除并整体搬入画布右侧竖排控制栏，三个按钮仍合在一个带阴影边框的原生样式控制组里，就像撤销与重做共用一个大项。按钮和图标直接继承右侧栏原生样式，大小与旁边的其他图标完全一致（16px 图标、32px 点击区域）。位置由下方「右侧栏自定义」决定：默认排序把它们排在白板设定之后、撤销与重做之前；若关闭右侧栏自定义，则它们追加在右侧原生控件的最下方。移动的是原生按钮本身：单击添加卡片仍在当前视野中央创建，添加笔记、添加媒体文件仍打开各自的原生面板，按住拖到画布仍在落点创建；导出截图时也会随右侧控制栏一起隐藏。关闭本开关后三个按钮立即回到原生底部位置，不再参与右侧栏排序。',
    },
    rightSidebarCustomization: {
      name: '右侧栏自定义（排序 + 单独隐藏按钮）',
      desc: '开启后（默认开启），由下方列表接管白板右侧竖排控制栏：拖动每行左侧的手柄，或点击上下箭头调整顺序；点击每行右侧的眼睛按钮即可隐藏或重新显示这一个按钮，隐藏项会变暗并标记「已隐藏」，但位置仍保留，重新显示时回到原来的位置。默认只保留并依次显示：白板设定、添加卡片、添加笔记、添加媒体文件、撤销、重做、在面板中搜索；原生的放大、重置缩放、总览全局、缩小、帮助默认隐藏，全部可用眼睛按钮随时恢复。相邻且原本属于同一大项的可见按钮仍合成一个大项（例如添加三按钮、撤销与重做），并沿用右侧原生 16px 图标。搜索按钮需开启「白板内精确搜索」，添加三按钮需开启上一项迁移开关。关闭本自定义开关后恢复原生右侧控制栏的全部按钮与原顺序；添加按钮是否留在右侧由上一开关单独决定。',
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
      name: '拖入笔记时自动展示全貌（完整宽度和高度）',
      desc: '开启后（默认开启），从右侧栏的「添加笔记」点击或按住拖入白板并选中一篇 Markdown 笔记时，新建的笔记卡片不再固定为只露出局部的 400×400 小正方形，而是自动扩展到这篇笔记的完整全貌。新卡片以 Obsidian 设置页「编辑器」的限制行宽为唯一宽度标准：插件读取 Obsidian 的 --file-line-width（当前为 700px），换算成 Canvas 笔记卡片外框宽度（当前为 753px）。同一行宽设置下所有新笔记都用同一宽度，不再按每篇内容自行计算宽度；正文栏宽与真正 Obsidian 笔记一致，所以自动换行和每一行的转行位置也一致。等原生预览按该宽度完成排版后，再读取整篇内容的完整高度（更新后的《备忘录》为 3917px），把节点高度设为刚好容纳全文（3920px），从首行到最后一行全部可见。最终卡片内部没有纵向截断，也不需要在卡片里滚动找内容；以后在 Obsidian 设置里更改限制行宽，之后新建的笔记会按新标准取宽。笔记原有的标题、段落、表格、列表、图片等 Obsidian 原生预览样式保持不变。只调整这一次新建的默认大小 Markdown 笔记节点，不会改动已有节点、原始笔记文件、图片 / PDF 或 Canvas 文件；对带异步媒体或字体的内容会自动再校正一次高度。关闭本开关后，添加笔记恢复原生固定 400×400 方形卡片。',
    },
    wheelZoomHeading: '滚轮缩放',
    wheelZoom: {
      name: '滚轮缩放画布',
      desc: '在画布上滚动鼠标滚轮时直接放大 / 缩小画布（以鼠标位置为中心），而不是上下平移画布。Ctrl/Cmd + 滚轮和触控板捏合保持原生缩放；Shift + 滚轮保持原生水平平移；鼠标位于可滚动的内容区域内时仍优先滚动内容。',
    },
    invertWheelZoom: {
      name: '反转滚轮缩放方向',
      desc: '关闭时向上滚动放大、向下滚动缩小；开启后方向相反。',
    },
    extendedZoomOut: {
      name: '继续缩小查看全局',
      desc: '原生白板最远只能缩到 6.25%。开启后，滚轮、缩放减号以及「缩放至适合」可继续越过原生的最远缩小限制，最多再留出覆盖整张白板所需的余量；不会修改任何卡片或连线。关闭后恢复原生缩放范围。',
    },
    zoomIndicator: {
      name: '左下角显示缩放倍率',
      desc: '开启后（默认开启），在每个白板视图的左下角实时显示当前画布的缩放百分比，例如 19.8%、100%、6.25%。拖动滚轮、点击缩放按钮、使用快捷键、缩放动画以及「缩放至适合」时读数都会同步变化；只是只读浮层，不拦截鼠标、不参与缩放计算，也不会改动白板内容。关闭后隐藏。',
    },
    escOverview: {
      name: '按 Esc 回到全局视野',
      desc: '开启后（默认开启），当画布上没有任何选中的节点或连线时，按 Esc 会按此刻的全部内容重新适配窗口，立即回到最新的全局视野。每次按 Esc 都实时重新计算，所以后来新增、移动或调整大小的节点也会包含在内，并不会回到打开文件时的旧位置或旧缩放。只改变视野的缩放和居中位置，不修改、不保存、也不撤销任何节点、连线或文字。原生 Esc 的原有用途全部保留：正在卡片、分组名称或输入框中编辑时先退出编辑；搜索框、菜单或对话框打开时先关闭它们；有选中项时先取消选中，不移动视野，等没有选中项后再按 Esc 才回到全局视野。关闭本开关后恢复原生 Esc。',
    },
    domainModeHeading: '领域模式',
    domainMode: {
      name: '领域模式（缩远看分组结构，放大看内容）',
      desc: '【模式A 大标题独显的说明；若在下方选择「模式B 共存渐显」，分组内容不会隐藏，而是按新规则与标题共存渐变。】缩小画布时，按 Obsidian 原生「创建分组」的标题来阅读结构：当画布缩放比例不超过设定阈值时，所有有标题的原生分组——不管是第几层、有没有嵌套在内——都同时把标题以大字居中显示在各自范围的中央，并暂时隐藏最外层分组内的卡片内容，以及两端节点都被隐藏、且同属于至少一个分组（自身分组或共同的嵌套外层分组）的内部连线与其标签，方便缩远看整体结构。只要连线至少有一端仍连接着未分组、可见的节点（例如从外部总主题指向某个分组领域，或两个未分组节点之间），或者两端虽然都被隐藏，但不存在任何同时包含它们的分组（例如两个互不包含的分组之间的跨分组连线），无论颜色与有无标签，线身、箭头和已有标签都会保留，方便看清不同主题、分组与支线之间的宏观关系。阈值只此一个，统一控制外层与所有内层：缩到阈值以内大家一起出现，放大超过阈值大家一起收起并立即完全恢复原生画布，不会出现“先只显示外层、放大后才换成内层”的分段切换。未命名的分组不产生标题；普通文件节点、文本节点自身不会成为领域标题。原生彩色左上角分组标签是否与居中大标题同时显示、是否播放大标题与分组内容的交叉淡化动画、大标题是否跟随分组颜色，分别由下方选项控制。启用「大标题颜色跟随分组颜色」时，设色分组的居中大标题沿用该分组自己的颜色（预设色号与自定义色都按当前主题解析）；未设色分组或关闭该开关后，统一使用主题默认正文文字色。启用「交叉淡化动画」时，进入领域模式后居中大标题透明度由 0% 渐渐增加到 100%，分组内的卡片内容、内部连线及注释由 100% 渐渐减少到 0%，两边同长同缓动、刚好交叉；退出时反向恢复；关闭后立即切换。只改变显示方式，不会修改任何分组、卡片或连线数据。',
    },
    domainModeDisplay: {
      name: '领域模式显示方式',
      desc: '两套效果都保留在插件中，可随时在这里切换对比。「模式A 大标题独显」保持之前的效果：缩到阈值以内后居中大标题保持 100%，分组内的卡片、内部连线及标签最终完全隐藏，只突出标题与分组结构。「模式B 共存渐显」则让标题与内容并存：缩到阈值及更远时，大标题以 100% 显示，同时分组内的卡片、内部连线及标签仍以设定的起始透明度可见；从阈值往放大方向滚动时，大标题连续从 100% 渐变到 0%，分组内容同时从起始透明度连续渐变到 100%，到 100% 缩放时完全恢复原生画布；往回缩小则整个过程平滑反向。模式B 不播放模式A 的定时交叉淡化，完全跟随缩放实时变化。两种模式只改变显示，不修改白板数据。',
      options: {
        original: '模式A 大标题独显',
        coexist: '模式B 共存渐显',
      },
    },
    domainModeCoexistOpacity: {
      name: '模式B 共存渐显：内容起始透明度',
      desc: '仅在显示方式选择「模式B 共存渐显」时生效。控制缩到「缩到多小开始显示大标题」阈值及更远时，分组内卡片、内部连线及标签的起始透明度。默认 50%，允许范围 10%–100%。随着放大，内容会从这个值连续渐变到 100%，大标题同时从 100% 渐变到 0%。可以拖动滑块，也可以直接在右侧输入框填写数字，按回车或点击别处生效，自动取整并限制范围；修改自动保存并立即生效。设为 100% 时远处内容也完全清晰，设为较小的值则内容更淡、大标题更突出。',
    },
    domainModeOriginalGroup: {
      name: '仅模式A（大标题独显）生效',
      desc: '以下设置只在「领域模式显示方式」选择「模式A 大标题独显」时参与显示。切到「模式B 共存渐显」后，这里的设置会原样保留但不生效。',
    },
    domainModeCoexistGroup: {
      name: '仅模式B（共存渐显）生效',
      desc: '以下设置只在「领域模式显示方式」选择「模式B 共存渐显」时参与显示。切回「模式A 大标题独显」后，这里的数值会原样保留但不生效。',
    },
    domainModeCommonGroup: {
      name: '两种模式共用',
      desc: '以下设置在「模式A 大标题独显」与「模式B 共存渐显」中都生效；切换显示方式不会丢失或重置这些选项。',
    },
    domainModeKeepNativeLabels: {
      name: '同时显示原生分组左上角标题',
      desc: '默认开启：领域模式显示居中大标题时，同时保留 Obsidian 原生彩色左上角分组标签（包括外层与各层嵌套子分组），便于同时辨认分组颜色与完整层级。代价是：每个正在显示大标题的分组都会在左上角和中央各出现一次同名标题。关闭后只保留居中大标题，所有原生左上角分组标签暂时隐藏，画面更简洁。',
    },
    domainModeAnimateFade: {
      name: '模式A 大标题独显：交叉淡化动画（标题淡入、分组内容淡出）',
      desc: '仅对「模式A 大标题独显」生效；「模式B 共存渐显」完全跟随缩放连续变化，不使用这里的定时动画。默认关闭，需要在这里手动打开。开启后进入模式A 时，居中大标题透明度从 0% 渐渐增加到 100%，同时分组内的卡片内容、内部连线及注释从 100% 渐渐减少到 0%，两边同长同缓动、刚好交叉；放大退出时反向恢复。关闭后大标题与分组内容立即切换，不播放透明度过渡。',
    },
    domainModeFollowGroupColor: {
      name: '大标题颜色跟随分组颜色',
      desc: '默认关闭，需要在这里手动打开。开启后居中大标题会沿用所在分组自己的原生颜色（预设色号与自定义色均按当前主题解析），不再是统一白色；未设色分组使用主题默认文字色。关闭后所有大标题统一使用当前主题的默认正文文字色。',
    },
    domainModeThreshold: {
      name: '缩到多小开始显示大标题',
      desc: '控制画布缩小到什么程度，才开始把分组标题变成居中大字。这里填的是画布的缩放百分比：数字越小，代表画布要缩得越小。比如填 50%，就是把画布缩到一半或更小时显示大标题，重新放大超过 50% 就马上恢复原样；填 30% 要缩得更小才出现；填 80% 稍微缩一点就会出现。这个数值统一控制所有层级：只要不超过它，最外层和所有嵌套内层分组的大标题同时显示；一超过，全部一起收起，没有单独的“内层阈值”。可以拖动滑块，也可以直接在滑块右边的输入框填写数字：填完按回车或点别处生效，超出 1%–100% 会自动调整到边界并取整。在模式A 中，这个阈值就是切回原生画布的边界。在模式B 共存渐显中，这个阈值表示大标题达到 100% 且分组内容处于起始透明度的缩放点；从该阈值继续放大到 100% 的区间内，大标题逐渐淡到 0%，内容逐渐恢复到 100%，因此模式B 要到 100% 缩放才完全回到原生画布。',
    },
    domainModeMaxFontSize: {
      name: '居中大标题最大有多大（像素）',
      desc: '控制居中显示的大标题在屏幕上最大有多大，单位是像素（px），默认 32 px。可以理解为“大字的尺寸上限”：数字越大，字越大，填 16 大约就是最高 16 像素，填 32 比它大一倍。可以拖动滑块，也可以直接在滑块右边的输入框填写数字：填完按回车或点别处生效，超出 16–128 会自动调整到边界并取整。它和画布本身的缩放互相抵消，所以缩远时字不会跟着变得看不见。所有分组大标题都固定显示成一行，不会换行；标题太长，或者分组框太窄、太矮时，字会自动缩小来放进框里，所以实际显示可能比这个上限小，这是正常的。',
    },
    highResExportHeading: '高清导出',
    highResExportFolder: {
      name: '高清导出文件夹',
      desc: '填写当前 Obsidian 仓库内的相对文件夹，例如「附件/白板高清导出」。设置后，高清导出的 PNG 会直接保存到该文件夹，不再弹出保存对话框；文件夹不存在会自动创建，同名文件自动编号，不会覆盖旧图。留空则每次导出时自行选择保存位置。',
    },
    highResExportFolderPlaceholder: '例如：附件/白板高清导出（留空则每次选择）',
    highResExportFileName: {
      name: '高清导出文件命名',
      desc: '设置导出 PNG 的文件名模板，不用填写 .png 扩展名。默认「Pasted image {yyyyMMddHHmmss}」会生成类似「Pasted image 20261219153045.png」的文件。可用占位符：{yyyyMMddHHmmss} 导出时的年月日时分秒；也可单独使用 {yyyy}、{MM}、{dd}、{HH}、{mm}、{ss}，以及 {name}（原白板名）。例如「白板 {name} {yyyy-MM-dd HH.mm.ss}」。留空则使用「原白板名-高清」。Windows 文件名不允许的字符会自动替换为下划线。',
    },
    highResExportQuality: {
      name: '超清导出质量',
      desc: '自动（推荐）：选区能装进单张 PNG 时，自动采用最高 400% 的超清倍率；选区太大时不再报错或压成模糊小图，而是自动输出「1 张全景总览 + 多张按内容自适应分幅的超清细节图」，细节也会在不拖垮电脑的前提下尽量采用 150%–200% 倍率。也可以固定倍率：100% 保持原始文字大小，倍率越高越清晰；固定倍率下超大选区一律按该倍率分幅，文件会更多、更大，导出也更久。分幅保存在目标位置下的专属子文件夹中，不会覆盖旧图。',
      options: {
        auto: '自动（推荐：尽量超清，超大自动分幅）',
        '1': '100%（原始大小）',
        '1.25': '125%',
        '1.5': '150%（高清）',
        '1.75': '175%',
        '2': '200%（超清）',
        '3': '300%（极致）',
        '4': '400%（极限，小选区）',
      },
    },
    alignmentShortcuts: {
      heading: '对齐快捷键',
      enable: {
        name: '启用对齐快捷键',
        desc: '选中节点后，通过自定义按键序列快速执行对齐 / 排列 / 分布 / 拉伸操作。',
      },
      tip: '在下方为每个对齐操作填写按键序列：例如填 44 表示在白板中连按两次 4 键（1 秒内）；填 q 表示按一次 q 键。在输入框、命令面板或编辑节点文字时不会触发。留空表示不设置。',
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
    title: 'Tommyuan Canvas Enhancer Settings',
    language: {
      name: 'Language',
      desc: "Choose the display language for this settings page. When set to Follow Obsidian, the page uses Obsidian's interface language. Simplified Chinese and English are supported.",
      options: {
        auto: 'Follow Obsidian',
        zh: '简体中文',
        en: 'English',
      },
    },
    toolbarOrderHeading: 'Plugin toolbar button order',
    toolbarOrderDesc: "Drag the handle on the left, or use the up and down arrows on the right, to reorder the buttons this plugin adds to the Canvas floating toolbar. Only plugin buttons are affected; Obsidian's native buttons stay in place. Buttons still appear or hide automatically based on the current selection and feature switches. Changes are saved automatically.",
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
      desc: 'Choose one font for all canvas text; it applies as soon as you pick it. The drop-down rescans this plugin’s fonts folder every time it opens, so you can add or remove font files there directly.',
    },
    canvasFontDefaultOption: 'Obsidian default font',
    canvasFontImport: 'Import font',
    canvasFontImportTooltip: 'Choose a .ttf, .otf, .woff, or .woff2 font file from this device, copy it into the plugin’s fonts folder, and apply it to the whole canvas immediately.',
    canvasFontImporting: 'Importing…',
    canvasFontOpenFolder: 'Open fonts folder',
    canvasFontOpenFolderTooltip: 'Open the fonts folder inside this plugin’s directory in your system file manager, where you can copy, delete, or rename font files at any time.',
    canvasFontStatusEmpty: 'fonts folder is empty · supports .ttf / .otf / .woff / .woff2',
    canvasFontStatusCount: '{count} font(s) found in the fonts folder · click the drop-down for the latest list',
    canvasFontStatusUnavailable: 'The fonts folder is unavailable in this environment (desktop only)',
    nodeBackground: {
      name: 'Deepen node backgrounds',
      desc: 'Enabled by default. Deepens the bottom background of ordinary text, note, file, image, and link cards so text is easier to read. In dark themes, uncolored nodes move toward pure black as strength rises, while colored nodes keep their hue as richer dark colors. Light themes keep the adaptive pale-tint treatment for dark text. The canvas background, group frames, edges, and text colors are untouched. Turn off to restore native backgrounds while keeping your strength value.',
    },
    nodeBackgroundStrength: {
      name: 'Node background strength (0–100)',
      desc: 'Works like increasing the opacity of the color behind the text: higher values make the background deeper and more substantial; 0 keeps the native background, and 100 is the strongest boost. In dark themes, uncolored nodes blend toward pure black in proportion to strength: 70 means 70% pure black, and 100 is pure black. Colored nodes keep their hue and use up to a 40% deep tint. Drag the slider or type a number, then press Enter or click elsewhere to apply. Values are rounded, clamped to 0–100, saved automatically, and applied to every open canvas immediately. Default 70; lower it if bright node colors feel harsh.',
    },
    nodeStyles: {
      name: 'Node styles',
      desc: 'When nodes are selected, choose a shape (circle, diamond, or hexagon), a border style (dashed, dotted, or none), and border thickness. Styles are saved in the enhancer field of the .canvas file.',
    },
    edgeStyles: {
      name: 'Edge styles',
      desc: 'When edges are selected, choose a line style (dashed, wavy, or animated dashes) and thickness.',
    },
    inheritEdgeColor: {
      name: 'Inherit node color for edges',
      desc: "When you drag a new edge from a colored node, the edge automatically takes on that node's color. This only affects new edges and never changes existing ones.",
    },
    extendedColorPicker: {
      name: 'Extended canvas color picker',
      desc: 'Adds custom color swatches to the native color picker. Select a node or edge and open its color settings to see the extra colors.',
    },
    customColors: {
      name: 'Custom color list',
      desc: 'Enter one hexadecimal color per line (#RRGGBB or #RGB). Commas and spaces also work. Reopen the color picker after editing for the changes to take effect.',
    },
    highlightConnectedEdges: {
      name: 'Highlight connected edges',
      desc: 'Highlights edges connected to the selected node and dims all other edges.',
    },
    unrelatedEdgeDimming: {
      name: 'Unrelated edge dimming',
      desc: 'Lower values make unrelated edges fainter.',
    },
    actionEnhancements: 'Action enhancements',
    quickGroup: {
      name: 'Quick group with Ctrl+G',
      desc: 'Select nodes on a canvas and press Ctrl+G (or Cmd+G on macOS) to wrap them in a native group and start naming it. The gap around the selection is controlled by Custom padding for new groups below: it is 40 px on every side by default, and when custom padding is on, quick grouping and Canvas’s native context-menu Create group action share the value configured there. This only works when the canvas is the active view and focus is not in an input, a dialog, or node text editing. While enabled, Ctrl+G on a canvas creates a group instead of opening the graph view. Turn this off to restore the native shortcut without affecting blank new-group names or custom padding.',
    },
    customGroupPadding: {
      name: 'Custom padding for new groups',
      desc: 'Enabled by default. When on, groups created with Ctrl+G quick grouping and groups created manually through Canvas’s native context-menu Create group action both leave the same configurable gap around the selection’s bounding box (40 px by default), so keyboard-created and manually created groups have identical spacing around their contents. When off, the custom value is ignored: quick grouping returns to the plugin’s fixed 40 px default, and manual Create group returns to Obsidian’s native padding. This switch is independent of Ctrl+G quick grouping: even if the shortcut is off, manual group creation still uses the value below while this option remains on. It only changes the new group’s outer rectangle; selected content and existing groups are never moved, resized, or modified.',
    },
    ignoreEdgesWhenGrouping: {
      name: 'Ignore selected edges when creating groups',
      desc: 'Enabled by default. When both nodes and edges are selected—for example, when a marquee unavoidably catches one or more connectors while selecting cards—both Ctrl+G / Cmd+G quick grouping and Canvas’s native context-menu Create group compute the new group only from the selected nodes. Selected edges no longer contribute to the bounding box, so a curved connector reaching far away or off to the side cannot inflate or offset the group. The edges themselves stay untouched: they are not deleted, recolored, or reconnected. If only edges are selected and no nodes are selected, the previous edge-grouping fallback remains available. Turn this off to restore the earlier plugin behavior where selected edges also count toward the group bounds.',
    },
    groupPadding: {
      name: 'Padding around new groups',
      desc: 'The distance in pixels between the selection’s bounding box and the outer edges of a new group. Default 40, allowed range 0–200. Drag the slider, or type a number directly into the box on the right: press Enter or click elsewhere to apply. Values are rounded to whole pixels and clamped to the nearest allowed boundary. This number is used only while Custom padding for new groups is enabled, and quick grouping and manual Create group share the same value.',
    },
    blankGroupName: {
      name: 'Leave the name of new groups blank',
      desc: 'Enabled by default. When you create a group with Ctrl+G quick grouping or with Obsidian’s native Create group action, the name no longer starts as “Untitled group” filled in and selected. It starts completely empty while still entering naming mode right away, so you can type the name you want immediately. If you do not want to name it, click elsewhere or press Enter and the group stays truly unnamed, with no “Untitled group” or any other text left behind. Turn this off to restore Obsidian’s native behavior, where new groups start with “Untitled group”. This only affects the moment a group is created and never changes the names of existing groups.',
    },
    groupFrameRename: {
      name: 'Double-click a group frame to rename',
      desc: 'Enabled by default. Double-click a group’s outline directly on a canvas to enter that group’s native rename editor immediately: the group is selected and focused, its name box appears with the existing name selected, and you can type a replacement right away. Press Enter or click elsewhere to save. You do not need to select the group first or find and click its name text. The hit area accepts clicks on the border line and roughly 10 px inside or 6 px outside it. The shortcut only applies to a group’s own outer frame; double-clicking cards inside the group, edges, the group name text itself, toolbar buttons, or other controls keeps its normal behavior. Read-only canvases are unaffected. Turning this off restores Obsidian’s native behavior. It never moves or resizes a group and does not modify other canvas data.',
    },
    splitNode: {
      name: 'Split node',
      desc: 'Select a single text node to split it into separate text nodes by line, by blank line, or by a --- delimiter line. No groups are created. The new nodes are stacked downward from the original position, and each is at least as wide as a new text node.',
    },
    mergeNode: {
      name: 'Merge nodes',
      desc: 'Select two or more text nodes to merge them from top to bottom. Tight joins them with single line breaks; Spaced joins them with blank lines. The merged node keeps the top node’s position, color, and style.',
    },
    groupLock: {
      name: 'Lock group members',
      desc: 'When enabled, select a group and click the lock button on the canvas toolbar to fix its membership. This locks the combination, not positions: moving the group brings its captured members along, and overlapping groups cannot pull those members away. While unlocked, a group still accepts nodes by position as usual; unlock it to restore native behavior.',
    },
    flipEdges: {
      name: 'Reverse edge direction',
      desc: 'Flip the direction of selected edges from the pop-up menu, right-click menu, or command palette.',
    },
    selectConnectedNodes: {
      name: 'Select connected nodes',
      desc: 'Select nodes directly connected to the current selection. Run it again to expand the selection one layer at a time.',
    },
    tidyGrid: {
      name: 'Tidy into a grid',
      desc: 'Rearrange selected nodes into a grid while keeping their original sizes.',
    },
    gridSpacing: {
      name: 'Grid spacing',
      desc: 'The gap between nodes, in pixels, when tidying them into a grid.',
    },
    gridColumns: {
      name: 'Grid columns',
      desc: '0 uses automatic columns (the square root of the node count, rounded up). Values above 0 set a fixed number of columns.',
    },
    altClickMove: {
      name: 'Alt-click to move nodes',
      desc: 'With nodes selected, hold Alt and click an empty spot on the canvas to move the selection there. A single node is centered on the click point; multiple nodes move together and keep their relative positions. Dragging nodes with the mouse continues to work as before.',
    },
    connectionSnapEnhance: {
      name: 'Stronger node snapping while connecting edges',
      desc: 'Enabled by default. When you drag a new edge from a node connection point or drag an existing edge endpoint to reconnect it, the target snap range triples: instead of needing to get within about 15 canvas units of a target connection point like the native behavior, about 45 canvas units will snap. When the canvas is zoomed far out, snapping also stays effective within about 12 screen pixels of a target connection point so the enhanced range never shrinks to an almost impossible target. This only affects target snapping while dragging an edge. Moving-node object snapping, grid alignment, existing edge positions, and all canvas data are untouched. Turn it off to restore the native range.',
    },
    marqueeSelectEdges: {
      name: 'Include intersecting edges in marquee selection',
      desc: 'Enabled by default. When you drag a selection rectangle on empty canvas, visible edges that the rectangle crosses or touches are selected along with the nodes Obsidian normally selects, so you no longer have to click every connector individually. Collision follows what is actually drawn: curved connectors use their real curves, wavy edges use their visible wave, stroke thickness is respected, and arrowheads and edge labels also count. Passing through empty space inside a curve’s bounding box does not falsely select it. Hold Shift while dragging to toggle intersecting edges with the native additive/subtractive behavior. Selected edges can then be recolored or deleted with the native controls in one go. This only extends the drag-selection result: no canvas data is changed, and clicking or dragging individual nodes and edges works as before. Turn it off to restore native node-only marquee selection.',
    },
    minimapHeading: 'Minimap',
    minimap: {
      name: 'Minimap',
      desc: 'Shows a thumbnail of the entire canvas and the current viewport in the bottom-right corner. Click the map to jump to a location, drag the viewport to pan the canvas, or drag outside the viewport to jump there. Hover over the top-right corner of the map and click the collapse button to fold it into a map button in the bottom-right corner. Turning this off removes both the minimap and its button.',
    },
    canvasSearchHeading: 'Canvas search',
    canvasSearch: {
      name: 'Precise in-canvas search',
      desc: 'Press Ctrl/Cmd + F in a canvas (or click the search icon in the bottom-right controls) to open the search box. By default, it matches literal text and counts every occurrence, with options for case-sensitive, whole-word, and regular-expression matching. Typing does not move the viewport: all matches are first marked in vivid red on the bottom-right minimap, including off-screen cards and cards not yet rendered. Matching cards, edges, and labels on the canvas get a thick, bright-red pulsing outline, and visible matched text is highlighted with a bright red background and dark lettering. Use Next or press Enter to start jumping between matches one by one. Click Scope at the bottom right of the search box to choose whether to search Markdown note bodies, edge labels, group labels, and web links or titles.',
    },
    canvasControlsHeading: 'Canvas right-side controls',
    sidebarAddControls: {
      name: 'Move Add card, Add note, and Add media to the right-side controls',
      desc: 'Enabled by default. The three native creation buttons at the bottom center of a canvas — Add card, Add note, and Add media file — are removed from the bottom and moved together into the vertical controls on the right side. All three share one raised, bordered native-style control group, just like Undo and Redo share one group. The buttons and icons inherit the native right-side styles, so their size matches the neighboring icons exactly (16 px icons in 32 px hit areas). Their position is decided by Customize the right-side controls below: the default layout places them after Canvas settings and before Undo/Redo; with customization turned off they are appended at the very bottom of the native right-side controls. The original native buttons themselves are moved: clicking still creates a card at the center of the view or opens the native note/media pickers, and dragging onto the canvas still creates at the drop point. They also hide with the right-side controls during exports and screenshots. Turn this switch off to return all three buttons to their original bottom-center position immediately; they then no longer take part in right-side ordering.',
    },
    rightSidebarCustomization: {
      name: 'Customize the right-side controls (reorder + hide individual buttons)',
      desc: 'Enabled by default. When on, the list below controls the vertical toolbar on the right side of every canvas. Drag the handle on the left of a row, or click the up and down arrows, to reorder it. Click the eye button on the right of any row to hide or show that single control; hidden rows are dimmed and marked Hidden, but keep their place so they return to the same slot when shown again. By default only these controls are kept, in this order: Canvas settings, Add card, Add note, Add media file, Undo, Redo, and Search in panel. The native Zoom in, Reset zoom, Zoom to fit, Zoom out, and Help controls are hidden by default and can all be restored with their eye buttons. Adjacent visible buttons that originally shared one native group still share one raised group (for example the three Add buttons, and Undo with Redo) and keep their native 16 px icons. Search requires Precise in-canvas search to be enabled; the three Add buttons require the relocation switch above. Turn this customization switch off to restore every native right-side control in its original order; the switch above still decides separately whether the Add buttons stay on the right.',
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
      name: 'Show the whole note when adding or dragging it in (full width and height)',
      desc: 'Enabled by default. When you click Add note in the right-side controls or drag that button onto the canvas and choose a Markdown note, the new note card is no longer left as a 400×400 square that only reveals a small part of it. The new card uses Obsidian’s readable line width from Settings → Editor as its only width standard: the plugin reads Obsidian’s --file-line-width (currently 700 px) and converts it to a Canvas note-card outer width (currently 753 px). Every newly added note uses that same width instead of guessing a width from its own content; its text column and wrapping match a real Obsidian note line for line. Once the native preview has reflowed at that width, the plugin reads the complete content height (3917 px for the updated memo) and sets the node height so everything fits (3920 px) from the first line to the last. If you change the editor line-width setting later, notes added afterwards follow the new standard. The finished card has no vertical clipping and needs no internal scrolling to find content; the note’s native headings, paragraphs, tables, lists, images, and other preview styling are unchanged. Only the newly created default-sized Markdown note node is adjusted; existing nodes, the original note file, images, PDFs, and Canvas files are untouched. Content with asynchronous media or fonts gets one extra height correction. Turn this off to restore the native fixed 400×400 square note card.',
    },
    wheelZoomHeading: 'Wheel zoom',
    wheelZoom: {
      name: 'Zoom the canvas with the mouse wheel',
      desc: "Scroll the mouse wheel over a canvas to zoom in or out around the pointer instead of panning vertically. Ctrl/Cmd + wheel and trackpad pinch keep Obsidian's native zoom, and Shift + wheel keeps native horizontal panning. When the pointer is over a scrollable content area, scrolling that content still takes priority.",
    },
    invertWheelZoom: {
      name: 'Invert wheel zoom direction',
      desc: 'When off, scrolling up zooms in and scrolling down zooms out. When on, the direction is reversed.',
    },
    extendedZoomOut: {
      name: 'Zoom out further for a full overview',
      desc: "Obsidian Canvas normally stops zooming out at 6.25%. When enabled, the mouse wheel, the zoom-out button, and Zoom to fit can go beyond that native minimum, leaving just enough extra room to see the entire canvas. No cards or edges are modified. Turn this off to restore the native zoom limit.",
    },
    zoomIndicator: {
      name: 'Show zoom percentage in the bottom-left corner',
      desc: 'Enabled by default. Each canvas view shows its current zoom percentage in real time at the bottom-left corner, for example 19.8%, 100%, or 6.25%. The reading follows mouse-wheel zooming, zoom buttons, shortcuts, zoom animations, and Zoom to fit. It is a read-only overlay: it never intercepts the pointer, never affects zoom calculations, and never modifies canvas content. Turn this off to hide it.',
    },
    escOverview: {
      name: 'Press Esc to return to the global view',
      desc: 'Enabled by default. When nothing is selected on the canvas, pressing Esc re-fits the window to all of its current contents and returns you to the latest full overview. The fit is recalculated every time, so nodes added, moved, or resized later are included; it never returns to a stale position or zoom from when the file was opened. Only the viewport zoom and centering change: no nodes, edges, or text are edited, saved, or undone. Every native use of Esc still comes first: while editing a card, group name, or input it exits editing; an open search box, menu, or dialog closes first; when nodes or edges are selected it only cancels the selection and does not move the view. Once nothing is selected, the next Esc returns to the global view. Turn this off to restore native Esc.',
    },
    domainModeHeading: 'Domain mode',
    domainMode: {
      name: 'Domain mode (group structure when zoomed out, content when zoomed in)',
      desc: '[Notes for Mode A — Large titles only. If Mode B — Coexist fade is selected below, grouped content no longer hides; it stays visible and crossfades with the titles as described there.] When you zoom out, read the canvas through the titles of native Obsidian groups: whenever the canvas zoom is at or below the configured threshold, every labeled native group — outermost or nested at any depth — simultaneously shows its title in large type at the center of its own range. Card contents inside the outermost groups, along with internal connections whose two endpoint nodes are both hidden and belong to the same group and their labels, are temporarily hidden so the overall structure stands out. Any connection with at least one still-visible, ungrouped endpoint — for example, an external overall theme pointing into a grouped domain, or a connection between two ungrouped nodes — or whose two hidden endpoints belong to different groups (a cross-group connection, with no shared group containing both endpoints) keeps its line, arrowheads, and existing label regardless of color or whether it has a label, so high-level relationships between themes, groups, and branches stay visible. That single threshold governs every level: zoom to or below it and all outer and inner titles appear together; zoom past it and all of them disappear together as the fully native canvas returns immediately. There is no separate inner threshold and no staged “outer first, inner later” switching. Unnamed groups produce no title, and file or text cards never become domain titles themselves. Whether the native colored top-left group labels stay visible alongside the centered titles, whether the centered-title crossfade plays, and whether titles follow their group colors are each controlled by the switches below. With “Match title color to the group color” on, a colored group’s centered title inherits that group’s own native color (preset and custom colors resolved for the current theme); uncolored groups or turning that switch off use the theme’s default body text color. With “Crossfade animation” on, entering Domain mode gradually raises centered titles from 0% to 100% opacity while cards inside the groups, their internal connections, and annotations fall from 100% to 0% over the same duration and easing; leaving reverses both. Turning it off switches instantly. This is display-only and never changes groups, cards, or edges.',
    },
    domainModeDisplay: {
      name: 'Domain mode display',
      desc: 'Both effects are kept in the plugin so you can switch between them here at any time and compare. “Mode A — Large titles only” preserves the previous behavior: at or below the threshold, centered titles stay at 100% while cards, internal connections, and labels inside the groups ultimately hide completely, leaving only titles and group structure. “Mode B — Coexist fade” keeps titles and grouped content visible together: at or below the threshold, large titles show at 100% while cards, internal connections, and labels inside groups remain visible at the configured starting opacity. As you zoom in from the threshold toward 100%, titles fade continuously from 100% to 0% while grouped content rises continuously from its starting opacity to 100%; at 100% zoom the fully native canvas is restored. Zooming back out reverses the whole transition smoothly. Mode B does not use Mode A’s timed crossfade; it follows zoom in real time. Both modes only change the display; canvas data is never modified.',
      options: {
        original: 'Mode A — Large titles only',
        coexist: 'Mode B — Coexist fade',
      },
    },
    domainModeCoexistOpacity: {
      name: 'Mode B — Coexist fade: starting opacity of group content',
      desc: 'Only used when Domain mode display is set to “Mode B — Coexist fade”. Controls the starting opacity of cards, internal connections, and labels inside groups at or below the large-title threshold. Default 50%, allowed range 10%–100%. As you zoom in, grouped content fades continuously from this value to 100% while centered titles fade from 100% to 0%. Drag the slider or type a number directly into the box on the right; press Enter or click elsewhere to apply. Values are rounded to whole percentages, clamped to the allowed range, saved automatically, and applied immediately. At 100% content stays fully clear even when far out; lower values make content subtler and titles more prominent.',
    },
    domainModeOriginalGroup: {
      name: 'Only applies to Mode A — Large titles only',
      desc: 'These settings take effect only when Domain mode display is set to “Mode A — Large titles only”. If you switch to “Mode B — Coexist fade”, they are kept unchanged but no longer affect the display.',
    },
    domainModeCoexistGroup: {
      name: 'Only applies to Mode B — Coexist fade',
      desc: 'These settings take effect only when Domain mode display is set to “Mode B — Coexist fade”. If you switch back to “Mode A — Large titles only”, the value here is kept but no longer affects the display.',
    },
    domainModeCommonGroup: {
      name: 'Shared by both modes',
      desc: 'These settings apply in both Mode A — Large titles only and Mode B — Coexist fade. Switching the display mode never loses or resets them.',
    },
    domainModeKeepNativeLabels: {
      name: 'Also show native top-left group titles',
      desc: 'Enabled by default: while Domain mode shows centered titles, the native colored top-left group labels remain visible too, including the outermost group and nested child groups at every depth. This keeps color cues and the full hierarchy visible at a glance. The trade-off is that every labeled group showing a large centered title appears twice: once in its native top-left pill and once at the center. Turn this off to keep only the centered titles and temporarily hide every native top-left group label for a cleaner view.',
    },
    domainModeAnimateFade: {
      name: 'Mode A — Large titles only: Crossfade animation (titles fade in, grouped content fades out)',
      desc: 'Only applies to “Mode A — Large titles only”. “Mode B — Coexist fade” changes continuously with zoom and does not use this timed animation. Off by default; turn it on here when you want it. Once enabled, entering Mode A raises centered titles from 0% to 100% opacity while card contents inside the groups, their internal connections, and annotations fall from 100% to 0% opacity over the same duration and easing, crossing each other; zooming back out past the threshold reverses the transition. When off, titles and grouped content switch instantly with no opacity transition.',
    },
    domainModeFollowGroupColor: {
      name: 'Match title color to the group color',
      desc: 'Off by default; turn it on here when you want it. Once enabled, each centered title uses its own group’s native color (preset and custom colors are resolved for the current theme) instead of a uniform white; uncolored groups use the theme’s default text color. When off, every title uses the theme’s default body text color.',
    },
    domainModeThreshold: {
      name: 'Zoom threshold for entering Domain mode',
      desc: 'Domain mode is active whenever the current canvas zoom is at or below this percentage. For example, 50% means centered group titles appear at half zoom or further out, and the fully native canvas returns as soon as you zoom past 50%. Lower values wait until you are further out; higher values switch earlier. This single value governs every nesting level: at or below it, the outermost and all nested inner group titles appear together; above it, all disappear together. There is no separate threshold for inner groups. Drag the slider or type a number directly into the box to its right; press Enter or click elsewhere to apply. Values outside 1%–100% are rounded and clamped to the range. In Mode A, this threshold is the boundary where the fully native canvas returns. In Mode B — Coexist fade, this threshold is the zoom at which large titles are at 100% and grouped content sits at its starting opacity. From there up to 100% zoom, titles fade continuously to 0% while content rises to 100%, so Mode B returns to the fully native canvas at 100% zoom.',
    },
    domainModeMaxFontSize: {
      name: 'Maximum group title font size',
      desc: 'The target upper limit for the on-screen size of group titles in pixels (default 32 px). In Domain mode the title counteracts canvas zoom so its on-screen size never exceeds this value. Drag the slider or type a number directly into the box to its right; press Enter or click elsewhere to apply. Values outside 16–128 are rounded and clamped to the range. Every group title always stays on a single line and never wraps. When a title is long or the group range is too narrow or too short, the font automatically shrinks so the title fits inside the group, so the actual on-screen size may be smaller than this limit. Raise this for larger titles, or lower it to make long titles smaller.',
    },
    highResExportHeading: 'High-resolution export',
    highResExportFolder: {
      name: 'High-resolution export folder',
      desc: 'Enter a folder relative to the current Obsidian vault, for example, Attachments/Canvas Exports. High-resolution PNG exports will be saved directly to that folder without opening a save dialog. Missing folders are created automatically, and duplicate names are numbered so existing images are never overwritten. Leave blank to choose a location each time you export.',
    },
    highResExportFolderPlaceholder: 'e.g. Attachments/Canvas Exports (leave blank to choose each time)',
    highResExportFileName: {
      name: 'High-resolution export file name',
      desc: 'Set the file name template for exported PNGs. Do not include the .png extension. The default, Pasted image {yyyyMMddHHmmss}, produces names such as Pasted image 20261219153045.png. Available placeholders: {yyyyMMddHHmmss} for the full date and time of export; {yyyy}, {MM}, {dd}, {HH}, {mm}, and {ss} for individual parts; and {name} for the original canvas name. For example, Canvas {name} {yyyy-MM-dd HH.mm.ss}. Leave blank to use the canvas name followed by -高清 (for example, My Canvas-高清). Characters that are not allowed in Windows file names are replaced with underscores.',
    },
    highResExportQuality: {
      name: 'Ultra-high-resolution quality',
      desc: 'Auto (recommended): when the selection fits in one PNG, the exporter automatically uses the highest crisp scale up to 400%. When it is too large, it no longer fails or shrinks the whole board into an unreadable thumbnail. Instead it writes one full overview plus content-aware ultra-HD detail panels, preferring 150%–200% while keeping the workload comfortable. You can also pin a scale: 100% keeps original text size, and higher scales are sharper. With a pinned scale, oversized selections are always split at that exact scale, producing more and larger files and taking longer. Panels are saved in a dedicated subfolder and never overwrite older exports.',
      options: {
        auto: 'Auto (recommended: best quality, tile when needed)',
        '1': '100% (original size)',
        '1.25': '125%',
        '1.5': '150% (high definition)',
        '1.75': '175%',
        '2': '200% (ultra high definition)',
        '3': '300% (extreme)',
        '4': '400% (maximum, small selections)',
      },
    },
    alignmentShortcuts: {
      heading: 'Alignment shortcuts',
      enable: {
        name: 'Enable alignment shortcuts',
        desc: 'Use custom key sequences to quickly align, arrange, distribute, or stretch selected nodes.',
      },
      tip: 'Enter a key sequence for each alignment action below. For example, 44 means press 4 twice in a row on a canvas (within one second), and q means press q once. Sequences do not trigger while typing in an input, using the command palette, or editing node text. Leave a field blank for no shortcut.',
      unset: 'Not set',
      actions: {
        left: 'Align left',
        right: 'Align right',
        top: 'Align top',
        bottom: 'Align bottom',
        horizontalCenter: 'Align centers on a horizontal line',
        verticalCenter: 'Align centers on a vertical line',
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
