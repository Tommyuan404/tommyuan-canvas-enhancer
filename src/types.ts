import type { Scope, TFile } from 'obsidian';
import type { HdExportQuality } from './features/high-res-export-plan';

export type NodeShape =
  | 'default'
  | 'circle'
  | 'diamond'
  | 'hexagon';

export type NodeBorder = 'solid' | 'dashed' | 'dotted' | 'none';

/** 节点边框粗细：不存值 = 细（原生 1px） */
export type NodeBorderWidth = 'medium' | 'bold' | 'extra';

export type EdgeLine = 'solid' | 'dashed' | 'flow' | 'wave';

/** 设置页面语言：auto 跟随 Obsidian，其余为手动指定 */
export type SettingsLanguage = 'auto' | 'zh' | 'en';

/** 领域模式的显示方式：原有“大标题独显”或实验性“标题与内容共存渐显”。 */
export type DomainModeDisplay = 'original' | 'coexist';

/** 本插件追加到白板浮动工具栏的按钮标识（原生按钮不参与排序）。 */
export type ToolbarActionId =
  | 'groupLock'
  | 'nodeStyles'
  | 'edgeFlip'
  | 'splitNode'
  | 'mergeNode'
  | 'exportPng';

/** 白板右侧竖排控制栏中可排序、可单独隐藏的控件。 */
export type RightSidebarControlId =
  | 'canvasSettings'
  | 'addCard'
  | 'addNote'
  | 'addMedia'
  | 'undo'
  | 'redo'
  | 'search'
  | 'zoomIn'
  | 'zoomReset'
  | 'zoomToFit'
  | 'zoomOut'
  | 'help';

export type AlignActionId =
  | 'left'
  | 'horizontalCenter'
  | 'right'
  | 'top'
  | 'verticalCenter'
  | 'bottom'
  | 'arrangeHorizontal'
  | 'arrangeVertical'
  | 'arrangeGrid'
  | 'distributeHorizontal'
  | 'distributeVertical'
  | 'justifyHorizontal'
  | 'justifyVertical';

/** 边线粗细：不存值 = 标准（原生 2px * zoomMultiplier） */
export type EdgeLineWidth = 'thin' | 'bold' | 'extra';

export interface EnhancerNodeStyle {
  shape?: NodeShape;
  border?: NodeBorder;
  width?: NodeBorderWidth;
}

export interface EnhancerEdgeStyle {
  line?: EdgeLine;
  width?: EdgeLineWidth;
}

/** 写入 node/edge unknownData 的键名，可随 .canvas 文件持久化 */
export const STYLE_KEY = 'enhancer';

export interface CanvasEnhancerSettings {
  /** 设置页面显示语言；auto 跟随 Obsidian 界面语言，不支持的语言回退到英文 */
  language: SettingsLanguage;
  /** 插件工具栏按钮从左到右的顺序；不影响 Obsidian 原生按钮 */
  toolbarOrder: ToolbarActionId[];
  /** 整个白板内文字统一使用的 CSS font-family；空字符串保留 Obsidian 默认字体 */
  canvasFontFamily: string;
  /** 从插件目录 fonts 文件夹选中的字体文件名；空字符串表示未选择文件夹字体 */
  canvasFontFile: string;
  /** 是否加深普通节点的底部背景色（默认开启；不影响白板背景、分组外框或连线） */
  enableNodeBackground: boolean;
  /** 节点底色加深强度（0–100 整数）：0 保持原生，越大底色越浓；关闭开关时保留该值 */
  nodeBackgroundStrength: number;
  enableNodeStyles: boolean;
  enableEdgeStyles: boolean;
  /** 在白板右下角显示可折叠的小地图 */
  enableMinimap: boolean;
  /** 在白板内按 Ctrl/Cmd + F 精确搜索文字 */
  enableCanvasSearch: boolean;
  /** 搜索范围：Markdown 文件节点正文、连线标签、分组标签、网页链接 */
  searchNoteContent: boolean;
  searchEdgeLabels: boolean;
  searchGroupLabels: boolean;
  searchLinks: boolean;
  enableFlipEdges: boolean;
  enableSelectConnected: boolean;
  enableTidy: boolean;
  /** 在白板内按 Ctrl/Cmd + G 将所选内容创建为原生分组 */
  enableQuickGroup: boolean;
  /** 新建分组时是否使用下方自定义的统一留白数值（键盘快速分组与手动创建共用，默认 true） */
  enableCustomGroupPadding: boolean;
  /** 选区同时有节点和连线时，创建分组只按节点计算范围、忽略误选的连线（默认 true） */
  ignoreEdgesWhenGrouping: boolean;
  /** 新建分组时，所选内容包围盒四周留出的画布距离（px，0–200，默认 40） */
  groupPadding: number;
  /** 新建分组时名称保持完全空白，不预填原生「未命名组」（默认 true） */
  enableBlankGroupName: boolean;
  /** 双击分组边框即可进入原生分组命名编辑（默认 true） */
  enableGroupFrameRename: boolean;
  /** 在选中单个文本节点时提供拆分节点功能 */
  enableSplitNode: boolean;
  /** 在选中多个文本节点时提供合并节点功能 */
  enableMergeNode: boolean;
  /** 允许在画布工具栏锁定分组：固定成员组合，而不是锁定位置 */
  enableGroupLock: boolean;
  tidyGap: number;
  /** 0 表示自动 */
  tidyColumns: number;
  /** 普通鼠标滚轮直接缩放画布 */
  enableWheelZoom: boolean;
  /** 反转滚轮缩放方向 */
  wheelZoomInvert: boolean;
  /** 允许越过原生的最远缩小限制，缩到足以看见整张白板 */
  enableExtendedZoomOut: boolean;
  /** 在白板视图左下角实时显示当前画布的缩放百分比 */
  enableZoomIndicator: boolean;
  /** 在白板中按 Esc 把当前全部内容重新适配到窗口，回到最新全局视野 */
  enableEscOverview: boolean;
  /** 把白板底部中间的原生添加卡片、笔记、媒体按钮移到右侧竖排控制栏底部 */
  enableSidebarAddControls: boolean;
  /** 启用白板右侧控制栏的自定义排序与单独隐藏 */
  enableRightSidebarCustomization: boolean;
  /** 通过「添加笔记」新建 Markdown 笔记节点时，自动把节点宽高扩展到能完整显示整篇笔记 */
  enableAutoFitNoteNodes: boolean;
  /** 白板右侧控制栏的全部控件顺序（隐藏的控件仍保留位置，重新显示时回到该位置） */
  rightSidebarOrder: RightSidebarControlId[];
  /** 白板右侧控制栏中被隐藏的控件 */
  rightSidebarHidden: RightSidebarControlId[];
  /** 领域模式：缩远时把原生分组标题居中显示在各自范围中央，放大后恢复原生画布 */
  enableDomainMode: boolean;
  /** 领域模式显示方式：original 保持原有行为；coexist 为共存渐显实验模式 */
  domainModeDisplay: DomainModeDisplay;
  /** 共存渐显模式下，缩到阈值及更远时分组内容的起始透明度（百分比，10–100，默认 50） */
  domainModeCoexistOpacity: number;
  /** 进入领域模式的缩放阈值（百分比，1–100）：当前缩放不高于该值时切换 */
  domainModeThreshold: number;
  /** 领域模式显示居中大标题时，是否同时保留原生彩色左上角分组标签（默认 true） */
  domainModeKeepNativeLabels: boolean;
  /** 进入 / 退出领域模式时是否播放大标题与分组内容的交叉淡化动画（默认 false，需在设置中开启） */
  domainModeAnimateFade: boolean;
  /** 设色分组的居中大标题是否跟随该分组的原生颜色（默认 false；开启后跟随，关闭统一用主题默认文字色） */
  domainModeFollowGroupColor: boolean;
  /** 分组大标题在屏幕上的目标字号上限（px），实际字号还会自动适配分组范围 */
  domainModeMaxFontSize: number;
  /** 高清导出 PNG 的仓库内目标文件夹；留空表示每次使用系统保存对话框 */
  hdExportFolder: string;
  /** 高清导出 PNG 的文件名模板；不含 .png 扩展名 */
  hdExportFileName: string;
  /** 超清导出质量：auto 自动追求最高倍率，超大选区自动分幅；其余为固定倍率 */
  hdExportQuality: HdExportQuality;
  /** 从有颜色的节点拖出连线时继承节点颜色 */
  inheritEdgeColor: boolean;
  /** 从节点拖出连线并连接到有颜色的终点（出口）节点时继承终点颜色；与 inheritEdgeColor 互斥 */
  inheritEdgeTargetColor: boolean;
  /** 自定义默认轮廓颜色总开关（默认 false）；只影响显示，不写入画布数据 */
  enableOutlineColorCustomization: boolean;
  /** 是否在深色主题应用自定义默认轮廓颜色（默认 false） */
  enableDarkOutlineColors: boolean;
  /** 深色主题：三类元素共用的统一默认色；空字符串表示未设置 */
  darkOutlineColorAll: string;
  /** 深色主题：节点边框单独默认色，优先级高于统一色；空字符串表示跟随统一色或原生 */
  darkOutlineColorNodes: string;
  /** 深色主题：分组边框单独默认色，优先级高于统一色 */
  darkOutlineColorGroups: string;
  /** 深色主题：连线与箭头单独默认色，优先级高于统一色 */
  darkOutlineColorEdges: string;
  /** 深色主题：未设色分组左上角标签的背景色；空字符串使用原生背景，不参与统一色 */
  darkGroupLabelBackground: string;
  /** 是否在浅色主题应用自定义默认轮廓颜色（默认 false） */
  enableLightOutlineColors: boolean;
  /** 浅色主题：三类元素共用的统一默认色；默认 #000000 */
  lightOutlineColorAll: string;
  /** 浅色主题：节点边框单独默认色，优先级高于统一色 */
  lightOutlineColorNodes: string;
  /** 浅色主题：分组边框单独默认色，优先级高于统一色 */
  lightOutlineColorGroups: string;
  /** 浅色主题：连线与箭头单独默认色，优先级高于统一色 */
  lightOutlineColorEdges: string;
  /** 浅色主题：未设色分组左上角标签的背景色；空字符串使用原生背景，不参与统一色 */
  lightGroupLabelBackground: string;
  /** 在空白处拖框时，除原生节点外也选中与框相碰的可见连线（默认 true） */
  enableMarqueeSelectEdges: boolean;
  /** 选中节点后按住 Alt 点击画布空白处，将所选节点移动到点击位置 */
  enableAltClickMove: boolean;
  /**
   * Alt+点击移动时按落点校核锁定成员关系（默认 true）：落入已锁定分组则并入，从原锁定分组移出到
   * 边框外则拉出（落到另一个锁定分组时直接转移）。沿用旧属性名以兼容已保存的设置。
   */
  enableAltClickJoinLockedGroup: boolean;
  /** 从节点拖出连线或拖动已有连线端点时，扩大目标节点的吸附范围 */
  enableEnhancedConnectionSnap: boolean;
  /** 在划布原生颜色面板中追加自定义颜色 */
  enableCustomColors: boolean;
  /** 自定义颜色列表（#rrggbb） */
  customColors: string[];
  /** 启用节点对齐快捷键 */
  enableAlignShortcuts: boolean;
  /** 鼠标拖动节点／分组时自动吸附对齐参考线（默认开启） */
  enableDragAlignSnap: boolean;
  /** 优化分组对齐：多选中含分组时把分组边框与内部全部成员作为一个整体平移；关闭恢复旧行为（默认开启） */
  enableGroupAwareAlign: boolean;
  /** 对齐动作 → 按键序列（例如 44 表示连续按两次 4） */
  alignShortcuts: Record<AlignActionId, string>;
}

/* ------------------------------------------------------------------ */
/* Obsidian 白板运行时内部类型（未公开 API，仅描述我们用到的部分）        */
/* ------------------------------------------------------------------ */

export type CanvasRecord = Record<string, unknown>;

export interface CanvasInteractionLayer {
  interactionEl?: HTMLElement;
  render?: (...args: unknown[]) => unknown;
  target?: CanvasNodeLike;
  canvas?: CanvasLike;
}

export interface CanvasNodeLike {
  id: string;
  type?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  color?: string;
  unknownData: CanvasRecord;
  nodeEl: HTMLElement;
  containerEl: HTMLElement;
  contentEl: HTMLElement;
  labelEl?: HTMLElement;
  text?: string;
  label?: string;
  url?: string;
  filePath?: string;
  file?: TFile | null;
  /** 原生节点是否正处于文字编辑状态。 */
  isEditing?: boolean;
  canvas: CanvasLike;
  getData(): CanvasRecord;
  setData(data: CanvasRecord): void;
  setText?(text: string): void;
  /** 原生分组节点：更新标签并标记为待保存 */
  setLabel?(label: string): void;
  /** 原生分组节点：显示标签元素、设为可编辑并聚焦 */
  focusLabel?(): void;
  /** 原生分组节点：结束标签编辑并把输入内容写回标签 */
  blurLabel?(): void;
  moveTo(pos: { x: number; y: number }): void;
  moveAndResize?(rect: { x: number; y: number; width: number; height: number }): void;
  attach?(): void;
  render(): void;
  select(): void;
  deselect(): void;
  startEditing?(): void;
  getBBox?(): CanvasBounds;
  onClick?(ev: MouseEvent): void;
  setColor?(color: string): void;
}

export interface CanvasEdgeLike {
  id: string;
  from: { node: CanvasNodeLike; side: string; end: string };
  to: { node: CanvasNodeLike; side: string; end: string };
  color?: string;
  label?: string;
  unknownData: CanvasRecord;
  lineGroupEl?: SVGElement | null;
  lineEndGroupEl?: SVGElement | null;
  labelElement?: { wrapperEl?: HTMLElement | null } | null;
  path?: { interaction?: SVGPathElement | null; display?: SVGPathElement | null } | null;
  /** 原生记录的贝塞尔控制点与路径（世界坐标）；用于精确框选碰撞。 */
  bezier?: {
    from?: { x: number; y: number };
    to?: { x: number; y: number };
    path?: string;
  } | null;
  /** 起止端点的箭头等标记对象；存在时进行端点命中扩展。 */
  fromLineEnd?: { type?: string } | null;
  toLineEnd?: { type?: string } | null;
  canvas: CanvasLike;
  getData(): CanvasRecord;
  setData(data: CanvasRecord): void;
  render(): void;
  updatePath(): void;
  select(): void;
  deselect(): void;
  getBBox?(): CanvasBounds;
  setColor?(color: string): void;
}

export type CanvasElement = CanvasNodeLike | CanvasEdgeLike;

export interface CanvasBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export interface CanvasViewLike {
  contentEl: HTMLElement;
  containerEl?: HTMLElement;
  canvas?: CanvasLike;
  file?: { path?: string; name?: string; basename?: string } | null;
  /** 视图级快捷键作用域：优先于窗口根作用域中的全局命令快捷键 */
  scope?: Scope;
  getViewType?(): string;
}

export interface CanvasMenuLike {
  canvas: CanvasLike;
  containerEl: HTMLElement;
  menuEl: HTMLElement;
  render(rendered?: boolean): void;
}

export interface CanvasLike {
  nodes: Map<string, CanvasNodeLike>;
  edges: Map<string, CanvasEdgeLike>;
  selection: Set<CanvasElement>;
  wrapperEl: HTMLElement;
  canvasEl: HTMLElement;
  canvasControlsEl?: HTMLElement;
  menu: CanvasMenuLike;
  readonly: boolean;
  view: CanvasViewLike;
  updateSelection(cb: () => void, ...rest: unknown[]): unknown;
  requestFrame(t?: number): unknown;
  /** 原生内部：标记节点已移动，下一帧重新渲染并重新建立索引。 */
  markMoved?(node: CanvasNodeLike): void;
  /** 原生内部：把元素标为待重绘／待保存。 */
  markDirty?(el: CanvasElement): unknown;
  /** 相机当前缩放（log2）及线性缩放倍率 */
  zoom?: number;
  scale?: number;
  x?: number;
  y?: number;
  tx?: number;
  ty?: number;
  viewportChanged?: boolean;
  onResize?(): void;
  deselectAll?(): void;
  select?(el: CanvasElement): void;
  selectAll?(selection?: Set<CanvasElement>): unknown;
  setDragging?(dragging: boolean): unknown;
  /** 原生框选入口：在空白处按下左键后由原生拖拽框架回调。 */
  handleDragToSelect?(ev: PointerEvent, additive: boolean, originalSelection: Set<CanvasElement>): unknown;
  getIntersectingNodes?(bbox: CanvasBounds): CanvasNodeLike[];
  canvasRect?: DOMRect & { cx?: number; cy?: number };
  /** 原生 Canvas 内部方法：立即设置相机中心与 log2 缩放 */
  setViewport?(x: number, y: number, zoom: number): void;
  /** 屏幕坐标（clientX/clientY）→ 画布坐标 */
  posFromClient?(pos: { x: number; y: number }): { x: number; y: number };
  /** 原生 Canvas 内部方法：将指定画布坐标移动到视口中央，保持缩放比例 */
  panTo?(x: number, y: number): void;
  /** 原生 Canvas 内部方法：当前视口对应的画布坐标范围 */
  getViewportBBox?(): CanvasBounds;
  requestSave(pushHistory?: boolean): void;
  /** 原生内部：载入／替换整个白板数据（打开其他文件或重新载入时调用）。 */
  setData?(data: Record<string, unknown>): void;
  undo?(): unknown;
  redo?(): unknown;
  zoomToSelection(): void;
  zoomBy?(delta: number, center?: { x: number; y: number }): void;
  zoomToBbox?(bbox: CanvasBounds): void;
  /** 原生「缩放至适合」：实时收集当前全部节点并适配到窗口。 */
  zoomToFit?(): void;
  zoomCenter?: { x: number; y: number } | null;
  tZoom?: number;
  screenshotting?: boolean;
  markViewportChanged?(): void;
  domPosFromEvt?(ev: MouseEvent): { x: number; y: number };
  posFromEvt?(ev: MouseEvent): { x: number; y: number };
  addEdge?(edge: CanvasEdgeLike): void;
  /** 原生 Canvas 内部方法：按默认尺寸创建文本节点；save/focus 设为 false 时不保存、不进入编辑 */
  createTextNode?(options: {
    pos: { x: number; y: number };
    size?: { width: number; height: number };
    position?: string;
    text?: string;
    save?: boolean;
    focus?: boolean;
  }): CanvasNodeLike;
  /** 原生 Canvas 内部方法：创建文件节点；「添加笔记」选中 Markdown 后即通过它落成卡片。 */
  createFileNode?(options: {
    pos: { x: number; y: number };
    size?: { width: number; height: number };
    position?: string;
    file: TFile;
    subpath?: string;
    save?: boolean;
    focus?: boolean;
  }): CanvasNodeLike;
  /** 原生 Canvas 内部方法：移除节点及连接到它的边 */
  removeNode?(node: CanvasNodeLike): void;
  /** 原生 Canvas 内部方法：创建分组节点，默认会保存、选中新分组并聚焦标签编辑 */
  createGroupNode?(options: {
    pos: { x: number; y: number; width: number; height: number };
    size?: { x: number; y: number; width: number; height: number };
    label?: string;
    save?: boolean;
    focus?: boolean;
  }): CanvasNodeLike;
  getContainingNodes?(bbox: CanvasBounds): CanvasNodeLike[];
  gridSpacing?: number;
  pauseAnimation?: number;
  isHoldingSpace?: boolean;
  isDragging?: boolean;
  nodeInteractionLayer?: CanvasInteractionLayer | null;
  selectOnly?(el: CanvasNodeLike): void;
  config?: {
    minContainerDimension?: number;
    defaultTextNodeDimensions?: { width: number; height: number };
    defaultFileNodeDimensions?: { width: number; height: number };
    /** 原生目标吸附距离（画布坐标）；拖出 / 改接连线时读取，拖动节点时用于 snapDistance。 */
    objectSnapDistance?: number;
  };
  options?: { snapToGrid?: boolean };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function hasNodeEnd(value: unknown): boolean {
  return isRecord(value) && isRecord(value.node);
}

export function isEdge(el: unknown): el is CanvasEdgeLike {
  return isRecord(el) && hasNodeEnd(el.from) && hasNodeEnd(el.to);
}

export function isNode(el: unknown): el is CanvasNodeLike {
  return isRecord(el) && !isEdge(el) && !!el.nodeEl && typeof el.moveTo === 'function';
}

export function isGroupNode(node: CanvasNodeLike): boolean {
  return !!node.nodeEl?.classList.contains('canvas-node-group');
}

export function edgeTargetElements(edge: CanvasEdgeLike): Element[] {
  const els: Array<Element | null | undefined> = [
    edge.lineGroupEl,
    edge.lineEndGroupEl,
    edge.labelElement?.wrapperEl,
  ];
  return els.filter((el): el is Element => !!el);
}
