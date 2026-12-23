import type { AlignActionId, SettingsLanguage, ToolbarActionId } from '../types';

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
  nodeStyles: SettingCopy;
  edgeStyles: SettingCopy;
  inheritEdgeColor: SettingCopy;
  extendedColorPicker: SettingCopy;
  customColors: SettingCopy;
  highlightConnectedEdges: SettingCopy;
  unrelatedEdgeDimming: SettingCopy;
  actionEnhancements: string;
  quickGroup: SettingCopy;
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
  minimapHeading: string;
  minimap: SettingCopy;
  canvasSearchHeading: string;
  canvasSearch: SettingCopy;
  wheelZoomHeading: string;
  wheelZoom: SettingCopy;
  invertWheelZoom: SettingCopy;
  extendedZoomOut: SettingCopy;
  zoomIndicator: SettingCopy;
  domainModeHeading: string;
  domainMode: SettingCopy;
  domainModeKeepNativeLabels: SettingCopy;
  domainModeThreshold: SettingCopy;
  domainModeMaxFontSize: SettingCopy;
  highResExportHeading: string;
  highResExportFolder: SettingCopy;
  highResExportFolderPlaceholder: string;
  highResExportFileName: SettingCopy;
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
    title: 'Canvas Enhancer 设置',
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
      desc: '在白板中选中节点后按 Ctrl+G（macOS 也可用 Cmd+G），立即将所选内容创建为原生分组（四周各留出 40px）并进入命名状态。仅在白板为当前活动视图且未在输入框、弹窗或节点文字编辑中生效；启用后，白板内按 Ctrl+G 优先创建分组，而不是打开图谱视图。关闭本项可恢复原生快捷键。',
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
    domainModeHeading: '领域模式',
    domainMode: {
      name: '领域模式（缩远看分组结构，放大看内容）',
      desc: '缩小画布时，按 Obsidian 原生「创建分组」的标题来阅读结构：当画布缩放比例不超过设定阈值时，所有有标题的原生分组——不管是第几层、有没有嵌套在内——都同时把标题以大字居中显示在各自范围的中央，并暂时隐藏最外层分组内的卡片内容、所有连线（含线身与箭头）及连线标签，方便缩远只看整体结构。阈值只此一个，统一控制外层与所有内层：缩到阈值以内大家一起出现，放大超过阈值大家一起收起并立即完全恢复原生画布，不会出现“先只显示外层、放大后才换成内层”的分段切换。未命名的分组不产生标题；普通文件节点、文本节点自身不会成为领域标题。原生彩色左上角分组标签是否与居中大标题同时显示，由下方选项控制。只改变显示方式，不会修改任何分组、卡片或连线数据。',
    },
    domainModeKeepNativeLabels: {
      name: '同时显示原生分组左上角标题',
      desc: '默认开启：领域模式显示居中大标题时，同时保留 Obsidian 原生彩色左上角分组标签（包括外层与各层嵌套子分组），便于同时辨认分组颜色与完整层级。代价是：每个正在显示大标题的分组都会在左上角和中央各出现一次同名标题。关闭后只保留居中大标题，所有原生左上角分组标签暂时隐藏，画面更简洁。',
    },
    domainModeThreshold: {
      name: '缩到多小开始显示大标题',
      desc: '控制画布缩小到什么程度，才开始把分组标题变成居中大字。这里填的是画布的缩放百分比：数字越小，代表画布要缩得越小。比如填 50%，就是把画布缩到一半或更小时显示大标题，重新放大超过 50% 就马上恢复原样；填 30% 要缩得更小才出现；填 80% 稍微缩一点就会出现。这个数值统一控制所有层级：只要不超过它，最外层和所有嵌套内层分组的大标题同时显示；一超过，全部一起收起，没有单独的“内层阈值”。可以拖动滑块，也可以直接在滑块右边的输入框填写数字：填完按回车或点别处生效，超出 1%–100% 会自动调整到边界并取整。',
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
    title: 'Canvas Enhancer Settings',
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
      desc: 'Select nodes on a canvas and press Ctrl+G (or Cmd+G on macOS) to wrap them in a native group with 40 px of padding on every side and start naming it. This only works when the canvas is the active view and focus is not in an input, a dialog, or node text editing. While enabled, Ctrl+G on a canvas creates a group instead of opening the graph view. Turn this off to restore the native shortcut.',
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
    domainModeHeading: 'Domain mode',
    domainMode: {
      name: 'Domain mode (group structure when zoomed out, content when zoomed in)',
      desc: 'When you zoom out, read the canvas through the titles of native Obsidian groups: whenever the canvas zoom is at or below the configured threshold, every labeled native group — outermost or nested at any depth — simultaneously shows its title in large type at the center of its own range. Card contents inside the outermost groups, along with all canvas connections (lines and arrowheads) and edge labels, are temporarily hidden so only the overall structure stands out. That single threshold governs every level: zoom to or below it and all outer and inner titles appear together; zoom past it and all of them disappear together as the fully native canvas returns immediately. There is no separate inner threshold and no staged “outer first, inner later” switching. Unnamed groups produce no title, and file or text cards never become domain titles themselves. Whether the native colored top-left group labels stay visible alongside the centered titles is controlled by the option below. This is display-only and never changes groups, cards, or edges.',
    },
    domainModeKeepNativeLabels: {
      name: 'Also show native top-left group titles',
      desc: 'Enabled by default: while Domain mode shows centered titles, the native colored top-left group labels remain visible too, including the outermost group and nested child groups at every depth. This keeps color cues and the full hierarchy visible at a glance. The trade-off is that every labeled group showing a large centered title appears twice: once in its native top-left pill and once at the center. Turn this off to keep only the centered titles and temporarily hide every native top-left group label for a cleaner view.',
    },
    domainModeThreshold: {
      name: 'Zoom threshold for entering Domain mode',
      desc: 'Domain mode is active whenever the current canvas zoom is at or below this percentage. For example, 50% means centered group titles appear at half zoom or further out, and the fully native canvas returns as soon as you zoom past 50%. Lower values wait until you are further out; higher values switch earlier. This single value governs every nesting level: at or below it, the outermost and all nested inner group titles appear together; above it, all disappear together. There is no separate threshold for inner groups. Drag the slider or type a number directly into the box to its right; press Enter or click elsewhere to apply. Values outside 1%–100% are rounded and clamped to the range.',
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
