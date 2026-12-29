import { Notice, setIcon } from 'obsidian';
import type { KeymapEventHandler, Scope } from 'obsidian';
import type CanvasEnhancerPlugin from '../main';
import {
  CanvasBounds,
  CanvasElement,
  CanvasEdgeLike,
  CanvasInteractionLayer,
  CanvasLike,
  CanvasMenuLike,
  CanvasNodeLike,
  CanvasRecord,
  CanvasViewLike,
  isEdge,
  isGroupNode,
  isNode,
} from '../types';
import {
  EdgeStylePatch,
  NodeStylePatch,
  applyEdgeStyle,
  applyNodeStyle,
  clearEdgeEnhancerStyle,
  clearEdgeStyleAttrs,
  clearNodeEnhancerStyle,
  clearNodeStyleAttrs,
  setEdgeStyle,
  setNodeStyle,
} from './style';
import { ALIGN_ACTIONS, executeAlignAction, normalizeShortcutSequence } from './align';
import { normalizeCanvasFontFamily } from './canvas-font';
import {
  isNodeBackgroundBoostActive,
  nodeBackgroundBlackMixPercent,
  nodeBackgroundTintPercent,
  normalizeNodeBackgroundStrength,
} from './node-background';
import { AlignActionId } from '../types';
import {
  deriveGroupLockPadding,
  lockedGroupBoundsForMembers,
  readGroupLock,
  resolveGroupLockBatchState,
  resolveGroupDragMembers,
  writeGroupLock,
} from './group-lock';
import {
  AltClickIntakePlan,
  AltClickIntakeTarget,
  planAltClickLockedGroupDetach,
  planAltClickLockedGroupIntake,
} from './alt-click-group-intake';
import {
  MergeMode,
  SplitMode,
  mergeTexts,
  normalizeLineEndings,
  sortNodesForMerge,
  splitText,
} from './text-ops';
import { CanvasMinimap } from './minimap';
import { CanvasSearchPanel, removeCanvasSearchArtifacts } from './search';
import {
  CanvasRightSidebarControls,
  rightSidebarControlsSignature,
} from './right-sidebar-controls';
import {
  applyStoredReadableNoteWidth,
  CanvasNoteAutoFit,
  isMarkdownNoteFile,
} from './note-autofit';
import {
  DomainGroupNode,
  buildDomainGroupTree,
  normalizeDomainModeCoexistOpacity,
  normalizeDomainModeDisplay,
  normalizeDomainModeMaxFont,
  normalizeDomainModeThreshold,
  readDomainGroupLabel,
} from './domain-mode';
import {
  DEFAULT_GROUP_PADDING,
  normalizeGroupPadding,
} from './group-padding';
import {
  extendedMinZoom,
  fitZoomForCanvas,
  fitZoomForBounds,
  formatZoomPercentage,
  HARD_MIN_ZOOM,
  NATIVE_MIN_ZOOM,
  needsNativeZoomBypass,
} from './zoom';
import { isEscOverviewKeyEvent, returnToCanvasOverview } from './overview';
import { collectMarqueeEdges, MarqueeRect } from './marquee-edges';
import {
  groupLabelNeedsTrimming,
  trimGroupLabelWhitespace,
} from './group-label';
import {
  normalizeHexColor,
  OUTLINE_CLASS_NAMES,
  OUTLINE_VARIABLE_NAMES,
  resolveOutlineColorPlan,
} from './outline-colors';
import {
  resolveEdgeColorInheritanceMode,
  resolveInheritedEdgeColor,
} from './edge-color-inheritance';
import {
  DragSnapCandidate,
  resolveDragAlignmentSnap,
} from './drag-align-snap';

type AnyFn = (...args: unknown[]) => unknown;

/** Obsidian 文本节点的默认宽度为 250、高度为 60；均从 canvas.config 读取，以下仅为回退值。 */
const FALLBACK_TEXT_NODE_WIDTH = 250;
const FALLBACK_TEXT_NODE_HEIGHT = 60;
/** 文本节点宽度减去内部 markdown 预览宽度后的固定横向留白（左右内边距与边框）。 */
const FALLBACK_TEXT_NODE_HORIZONTAL_CHROME = 46;
/** 拆分出的卡片采用紧凑高度；合并后的卡片保留原生单行节点的上下留白。 */
const SPLIT_VERTICAL_CHROME = 13;
const MERGE_VERTICAL_CHROME = 34;
const SPLIT_HEIGHT_ROUNDING = 5;
const TEXT_LINE_HEIGHT_FALLBACK = 24;
/** 连线时目标节点吸附范围的增强倍数（原生 objectSnapDistance 默认 15）。 */
const CONNECTION_SNAP_ENHANCED_MULTIPLIER = 3;
/** 缩得很小时仍保证的最小屏幕吸附半径（px），避免增强范围随画布一起缩到几乎点不中。 */
const CONNECTION_SNAP_MIN_SCREEN_RADIUS = 12;
/** 关闭「自定义新建分组留白」时，右键手动创建分组仍保持原生约 20px 的留白。 */
const NATIVE_MANUAL_GROUP_PADDING = 20;
/** 领域模式激活期间，标在仍需保留的连线及其标签上的类名；同一隐藏分组内部的连线则收起。 */
const DOMAIN_KEPT_EDGE_CLASS = 'ce-domain-edge-kept';
/** 领域大标题淡入与分组内容淡出共用的交叉淡化时长（毫秒）。 */
const DOMAIN_MODE_FADE_DURATION_MS = 450;
/** 共存渐显实验模式：跟随内容一起改变透明度的节点 / 内部连线标记类。 */
const DOMAIN_COEXIST_CONTENT_CLASS = 'ce-domain-coexist-content';
/** 绕过原生 createGroupNode 的「未命名组」默认值所用的零宽占位；创建返回后立即清空。 */
const BLANK_GROUP_LABEL_PROBE = '\u200b';
/** 双击分组边框重命名：轮廓线向内 / 向外各允许多少屏幕像素的命中容差。 */
const GROUP_FRAME_RENAME_INSIDE_TOLERANCE_PX = 10;
const GROUP_FRAME_RENAME_OUTSIDE_TOLERANCE_PX = 6;
/** 鼠标拖动时智能对齐的屏幕吸附半径（CSS 像素）。 */
const DRAG_ALIGN_SNAP_SCREEN_PX = 8;

/** 一条连线对应的 DOM：线身与箭头分组、连线标签浮层。 */
function edgeDisplayElements(edge: CanvasEdgeLike): Array<Element | null | undefined> {
  return [edge.lineGroupEl, edge.lineEndGroupEl, edge.labelElement?.wrapperEl];
}

const SPLIT_MODE_LABELS: Record<SplitMode, string> = {
  line: '每行',
  'blank-line': '空行',
  delimiter: '分隔符（---）',
};

const SPLIT_EMPTY_MESSAGES: Record<SplitMode, string> = {
  line: '该节点没有可拆分的多行内容',
  'blank-line': '该节点没有可用空行分隔的内容',
  delimiter: '该节点没有找到独立成行的分隔符（---）',
};

interface TextNodeSize {
  width: number;
  height: number;
}

interface CanvasHistoryRecordLike {
  id?: unknown;
  x?: unknown;
  y?: unknown;
}

interface CanvasHistoryLike {
  current?: unknown;
  data?: Record<number, { nodes?: CanvasHistoryRecordLike[] } | undefined>;
}

interface DragAlignSession {
  primaryId: string | null;
  movingIds: Set<string> | null;
  offset: { dx: number; dy: number };
  disabled: boolean;
}

interface PatchableProto {
  [key: string]: unknown;
  render?: AnyFn;
  moveAndResize?: AnyFn;
  onResizePointerdown?: AnyFn;
}

export interface CanvasState {
  canvas: CanvasLike;
  minimap?: CanvasMinimap | null;
  search?: CanvasSearchPanel | null;
  rightSidebarControls?: CanvasRightSidebarControls | null;
  noteAutoFit?: CanvasNoteAutoFit | null;
  origUpdateSelection: AnyFn;
  origRequestFrame: AnyFn;
  origAddEdge?: AnyFn | null;
  origCreateGroupNode?: AnyFn | null;
  origCreateFileNode?: AnyFn | null;
  origGetContainingNodes?: AnyFn | null;
  origUndo?: AnyFn | null;
  origRedo?: AnyFn | null;
  origSetData?: AnyFn | null;
  origZoomBy?: AnyFn | null;
  origZoomToBbox?: AnyFn | null;
  origObjectSnapDistance?: number | null;
  connectionSnapPatched?: boolean;
  /** 框选连线：原生 handleDragToSelect / selectAll / setDragging 的可恢复引用。 */
  origHandleDragToSelect?: AnyFn | null;
  origSelectAll?: AnyFn | null;
  origSetDragging?: AnyFn | null;
  origMarqueeGetIntersectingNodes?: AnyFn | null;
  /** 正在进行的原生空白处拖框；仅在鼠标按住拖框期间存在。 */
  marqueeEdgeDrag?: MarqueeEdgeDragState | null;
  /** 出口节点颜色继承：本次拖拽新建、等待落到最终终点后再着色的临时连线。 */
  pendingTargetEdgeColors?: CanvasEdgeLike[];
  /** 鼠标拖动节点／分组期间的智能对齐会话。 */
  dragAlignSession?: DragAlignSession | null;
  /** 拖动对齐时显示命中参考线的浮层。 */
  dragAlignGuideEl?: HTMLElement | null;
  extendedZoomBypass: boolean;
  wheelTarget?: EventTarget | null;
  wheelHandler?: ((ev: Event) => void) | null;
  pointerTarget?: EventTarget | null;
  pointerHandler?: ((ev: Event) => void) | null;
  groupRenameTarget?: EventTarget | null;
  groupRenameHandler?: ((ev: Event) => void) | null;
  groupKeyScope?: Scope | null;
  groupKeyHandler?: KeymapEventHandler | null;
  /** 领域模式激活期间的低频刷新定时器（捕获分组标题 / 几何变化）。 */
  domainWatchTimer?: number | null;
  /** 居中的分组标题浮层（直接放在 canvasEl 中，位于所有卡片之上并随画布坐标变换）。 */
  domainLayer?: HTMLElement | null;
  domainTitles?: Map<string, DomainTitleEntry>;
  domainActive?: boolean;
  /** 已退出领域模式、正在播放标题淡出 / 内容淡入时的清理定时器。 */
  domainReleaseTimer?: number | null;
  /** 左下角实时缩放倍率读数。 */
  zoomIndicatorEl?: HTMLElement | null;
  zoomIndicatorText?: string;
  zoomIndicatorRaf?: number | null;
}

interface DomainTitleEntry {
  el: HTMLElement;
  textEl: HTMLElement;
  label: string;
  width: number;
  height: number;
  /** 标题完整放入分组区域时可用的最大画布字号（px）；null 表示尚未测量。 */
  fit: number | null;
}

interface PatchedMethod {
  proto: PatchableProto;
  name: string;
  orig: AnyFn;
}

interface MarqueeEdgeDragState {
  additive: boolean;
  /** 原生按下鼠标前保存的选择集合；Shift 减选与取消框选都按它切换 / 恢复。 */
  originalSelection: Set<CanvasElement>;
  /** 原生拖框回调最近一次交给 nodeIndex 的世界坐标矩形。 */
  rect: MarqueeRect | null;
}

export class CanvasManager {
  private plugin: CanvasEnhancerPlugin;
  private states = new WeakMap<CanvasLike, CanvasState>();
  private attached = new Set<CanvasLike>();
  private patched = new WeakSet<object>();
  private patchedMethods: PatchedMethod[] = [];
  private errorCount = 0;
  private nodeProtoReady = false;
  private edgeProtoReady = false;
  private groupLabelProtoReady = false;
  private circleResizeSessions = new WeakMap<
    CanvasNodeLike,
    { startX: number; startY: number; startW: number; startH: number; key: string; active: boolean }
  >();
  private alignKeyBuffer = '';
  private alignKeyTimer: number | null = null;
  private alignKeyPending: AlignActionId | null = null;
  private groupLockSignatures = new WeakMap<CanvasLike, string>();
  /** 旧版锁记录没有保存 padding 时，在本会话内缓存首次推导值。 */
  private groupLockPaddings = new WeakMap<CanvasNodeLike, number>();
  /** 标记由插件快捷分组自己发起的 createGroupNode 调用，避免重复改写其矩形。 */
  private pluginGroupOptions = new WeakSet<object>();

  constructor(plugin: CanvasEnhancerPlugin) {
    this.plugin = plugin;
  }

  /* ----------------------------- 挂载 / 卸载 ----------------------------- */

  hasState(canvas: CanvasLike): boolean {
    return this.states.has(canvas);
  }

  getState(canvas: CanvasLike): CanvasState | null {
    return this.states.get(canvas) ?? null;
  }

  ensureAttached(canvas: CanvasLike): void {
    if (!canvas) return;
    if (!this.states.has(canvas)) this.attachCanvas(canvas);
  }

  syncCanvases(): void {
    const leaves = this.plugin.app.workspace.getLeavesOfType('canvas');
    const live = new Set<CanvasLike>();
    for (const leaf of leaves) {
      const view = leaf.view as unknown as CanvasViewLike;
      if (view?.canvas) {
        live.add(view.canvas);
        this.attachCanvas(view.canvas);
      }
    }
    // 清理已经关闭的白板视图
    for (const canvas of Array.from(this.attached)) {
      if (!live.has(canvas)) this.detachCanvas(canvas);
    }
  }

  attachCanvas(canvas: CanvasLike): void {
    if (!canvas || this.states.has(canvas)) return;

    const state: CanvasState = {
      canvas,
      minimap: null,
      search: null,
      rightSidebarControls: null,
      noteAutoFit: null,
      origUpdateSelection: canvas.updateSelection.bind(canvas) as unknown as AnyFn,
      origRequestFrame: canvas.requestFrame.bind(canvas) as unknown as AnyFn,
      origAddEdge: null,
      origCreateGroupNode: null,
      origCreateFileNode: null,
      origGetContainingNodes: null,
      origUndo: null,
      origRedo: null,
      origSetData: null,
      origZoomBy: null,
      origZoomToBbox: null,
      origObjectSnapDistance: null,
      connectionSnapPatched: false,
      origHandleDragToSelect: null,
      origSelectAll: null,
      origSetDragging: null,
      origMarqueeGetIntersectingNodes: null,
      marqueeEdgeDrag: null,
      pendingTargetEdgeColors: [],
      dragAlignSession: null,
      dragAlignGuideEl: null,
      extendedZoomBypass: false,
      wheelTarget: null,
      wheelHandler: null,
      pointerTarget: null,
      pointerHandler: null,
      groupRenameTarget: null,
      groupRenameHandler: null,
      groupKeyScope: null,
      groupKeyHandler: null,
      domainWatchTimer: null,
      domainLayer: null,
      domainTitles: new Map(),
      domainActive: false,
      domainReleaseTimer: null,
      zoomIndicatorEl: null,
      zoomIndicatorText: '',
      zoomIndicatorRaf: null,
    };
    this.states.set(canvas, state);
    this.attached.add(canvas);

    // eslint-disable-next-line @typescript-eslint/no-this-alias -- Native callbacks need their dynamic this while also calling the manager.
    const manager = this;

    // 清理可能残留的旧版注入 DOM（例如重载插件时留下的旧菜单按钮/面板）
    try {
      const menuEl = canvas.menu?.menuEl;
      menuEl
        ?.querySelectorAll(':scope > .ce-menu-group, :scope > .ce-panel')
        .forEach((el) => el.remove());
      const layerEl = canvas.nodeInteractionLayer?.interactionEl;
      layerEl
        ?.querySelectorAll(':scope > svg.ce-shape-resize-overlay')
        .forEach((el) => el.remove());
    } catch {
      /* ignore */
    }

    // 每次选择变化都刷新装饰
    const originalUpdate = state.origUpdateSelection;
    canvas.updateSelection = function (this: CanvasLike, cb: () => void, ...rest: unknown[]) {
      const result = originalUpdate.call(this, cb, ...rest);
      try {
        manager.refreshCanvas(canvas);
      } catch (err) {
        manager.reportError(err);
      }
      return result;
    };

    // 帧调度前确保节点/边原型已被 patch（用于空画布创建首个节点/边的情况）
    const originalFrame = state.origRequestFrame;
    canvas.requestFrame = function (this: CanvasLike, t?: number) {
      try {
        manager.ensurePrototypes(canvas);
      } catch (err) {
        manager.reportError(err);
      }
      try {
        const state = manager.states.get(canvas);
        // 原生帧在 screenshotting 为真时会跳过 zoom 的 [-4, 1] 截断。
        // 仅在插件主动启用的超范围缩小期间保持该标志，回到原生范围后恢复。
        if (state?.extendedZoomBypass) canvas.screenshotting = true;
      } catch (err) {
        manager.reportError(err);
      }
      const result = originalFrame.call(this, t);
      try {
        const state = manager.states.get(canvas);
        state?.minimap?.requestCanvasUpdate();
      } catch (err) {
        manager.reportError(err);
      }
      try {
        const state = manager.states.get(canvas);
        state?.search?.onCanvasFrame();
        // 新建视图首次挂载时原生可能还没创建右侧控制栏；每帧补做同步，控件就绪后立即创建
        // 搜索按钮并应用添加按钮迁移 / 右侧栏排序隐藏。
        if (state) {
          manager.syncSearch(canvas, state);
          manager.syncRightSidebarControls(canvas, state);
        }
        // 新建/重新打开的 Canvas 视图可能稍后才创建自己的 key scope，渲染帧上补做同步。
        if (state) manager.syncGroupKeyScope(canvas, state);
      } catch (err) {
        manager.reportError(err);
      }
      try {
        manager.syncGroupLockDecorations(canvas);
      } catch (err) {
        manager.reportError(err);
      }
      try {
        manager.syncDomainMode(canvas);
      } catch (err) {
        manager.reportError(err);
      }
      try {
        manager.syncZoomIndicator(canvas);
      } catch (err) {
        manager.reportError(err);
      }
      try {
        manager.scheduleZoomIndicatorSync(canvas);
      } catch (err) {
        manager.reportError(err);
      }
      return result;
    };

    // 新连线颜色继承：起点模式在创建时着色；出口（终点）模式在拖拽结束时按最终终点着色。
    const originalAddEdge = canvas.addEdge?.bind(canvas);
    if (typeof originalAddEdge === 'function') {
      state.origAddEdge = originalAddEdge as unknown as AnyFn;
      canvas.addEdge = function (this: CanvasLike, edge: CanvasEdgeLike) {
        try {
          manager.maybeInheritEdgeColor(canvas, edge);
        } catch (err) {
          manager.reportError(err);
        }
        return originalAddEdge.call(this, edge);
      };
    }

    // 包装原生 createGroupNode：先把右键菜单手动分组的留白对齐键盘快速分组，
    // 再处理默认留空名称：原生会先填入「未命名组」并全选，开启开关时用不可见占位
    // 绕过默认值，待原生完成选中 / 渲染 / 聚焦后同步清空，再由插件补发一次保存，
    // 使撤销历史直接记录空白名称而不是占位或默认文字。
    const originalCreateGroupNode = canvas.createGroupNode?.bind(canvas);
    if (typeof originalCreateGroupNode === 'function') {
      state.origCreateGroupNode = originalCreateGroupNode as unknown as AnyFn;
      canvas.createGroupNode = function (
        this: CanvasLike,
        options: Parameters<NonNullable<CanvasLike['createGroupNode']>>[0],
      ): CanvasNodeLike {
        const plainOptions = options ?? {};
        let groupOptions = plainOptions;
        try {
          // 原生右键「创建分组」自己只留 20px；键盘快速分组留 40px，两者一致。
          if (manager.shouldRewriteNativeGroupRect(plainOptions)) {
            const rect = manager.measureGroupSelectionRect(
              this,
              manager.resolveNativeGroupPadding(),
            );
            if (rect) groupOptions = { ...plainOptions, pos: rect, size: rect };
          }
        } catch (err) {
          manager.reportError(err);
        }
        const blankName =
          manager.plugin.settings.enableBlankGroupName !== false && !groupOptions.label;
        if (!blankName) return originalCreateGroupNode.call(this, groupOptions);
        const shouldSave = groupOptions.save !== false;
        const group = originalCreateGroupNode.call(this, {
          ...groupOptions,
          label: BLANK_GROUP_LABEL_PROBE,
          save: false,
        });
        try {
          manager.finishBlankGroupName(this, group);
          if (shouldSave) this.requestSave();
        } catch (err) {
          manager.reportError(err);
        }
        return group;
      };
    }

    // 添加笔记：原生 createFileNode 只生成默认 400×400 的方形节点。
    // 开启全貌适配开关时，新建默认大小的 Markdown 笔记节点会在原生预览渲染后，
    // 按整篇内容的自然宽度和完整高度自动调整；保存延后到尺寸落定，保证一次历史记录。
    const originalCreateFileNode = canvas.createFileNode?.bind(canvas);
    if (typeof originalCreateFileNode === 'function') {
      state.origCreateFileNode = originalCreateFileNode as unknown as AnyFn;
      canvas.createFileNode = function (
        this: CanvasLike,
        options: Parameters<NonNullable<CanvasLike['createFileNode']>>[0],
      ): CanvasNodeLike {
        const tryAutoFit = manager.shouldAutoFitNewFileNode(this, options);
        const node = originalCreateFileNode.call(
          this,
          tryAutoFit ? { ...options, save: false } : options,
        );
        if (!tryAutoFit) return node;
        let finalized = false;
        const finalize = (): void => {
          if (finalized) return;
          finalized = true;
          try {
            this.requestSave();
          } catch (err) {
            manager.reportError(err);
          }
        };
        try {
          const current = manager.states.get(this);
          if (!current) {
            finalize();
            return node;
          }
          if (!current.noteAutoFit) {
            current.noteAutoFit = new CanvasNoteAutoFit(
              this,
              () => manager.plugin.settings.enableAutoFitNoteNodes !== false,
              (err) => manager.reportError(err),
            );
          }
          current.noteAutoFit.schedule(node, finalize);
        } catch (err) {
          manager.reportError(err);
          finalize();
        }
        return node;
      };
    }

    // 分组锁定：原生拖动时用 getContainingNodes(group.getBBox()) 收集随行节点。
    // 在这里过滤重叠产生的错误归属，锁定的成员由本插件控制，其余情况保持原生行为。
    const originalGetContainingNodes = canvas.getContainingNodes?.bind(canvas);
    if (typeof originalGetContainingNodes === 'function') {
      state.origGetContainingNodes = originalGetContainingNodes as unknown as AnyFn;
      canvas.getContainingNodes = function (this: CanvasLike, bbox: CanvasBounds) {
        const result = originalGetContainingNodes(bbox);
        try {
          return manager.resolveLockedGroupContainment(canvas, bbox, result);
        } catch (err) {
          manager.reportError(err);
          return result;
        }
      };
    }

    // 原生撤销/重做会恢复分组上的持久化锁定字段；同步角标和工具栏锁图标。
    for (const name of ['undo', 'redo'] as const) {
      const original = canvas[name]?.bind(canvas);
      if (typeof original !== 'function') continue;
      const invoke: AnyFn = original;
      if (name === 'undo') state.origUndo = invoke;
      else state.origRedo = invoke;
      canvas[name] = function (this: CanvasLike, ...args: unknown[]) {
        const result = invoke.call(this, ...args);
        try {
          manager.refreshAfterHistoryChange(canvas);
        } catch (err) {
          manager.reportError(err);
        }
        return result;
      };
    }

    // 打开／切换白板时原生会用取整后的节点重建画布；载入完成后立即从原始数据补回半像素坐标。
    const originalSetData = canvas.setData?.bind(canvas);
    if (typeof originalSetData === 'function') {
      state.origSetData = originalSetData as unknown as AnyFn;
      canvas.setData = function (this: CanvasLike, data: Record<string, unknown>) {
        const result = originalSetData.call(this, data);
        try {
          manager.restorePersistedSubpixelPositions(canvas);
        } catch (err) {
          manager.reportError(err);
        }
        return result;
      };
    }

    this.patchExtendedZoom(canvas, state);
    this.patchConnectionSnap(canvas, state);
    this.patchMarqueeEdgeSelection(canvas, state);

    // 滚轮缩放：在视图容器捕获阶段监听，早于画布自身的 wheel 处理
    const wheelTarget: HTMLElement | null =
      (canvas.view && canvas.view.containerEl) || canvas.wrapperEl?.parentElement || null;
    if (wheelTarget) {
      const wheelHandler = (ev: Event) => {
        try {
          this.handleWheel(canvas, ev as WheelEvent);
        } catch (err) {
          this.reportError(err);
        }
      };
      wheelTarget.addEventListener('wheel', wheelHandler, { capture: true, passive: false });
      state.wheelTarget = wheelTarget;
      state.wheelHandler = wheelHandler;

      // Alt + 点击移动节点：同样在捕获阶段拦截，避免触发原生的空白处点击取消选择
      const pointerHandler = (ev: Event) => {
        try {
          this.handleAltClickPointerDown(canvas, ev as PointerEvent);
        } catch (err) {
          this.reportError(err);
        }
      };
      wheelTarget.addEventListener('pointerdown', pointerHandler, { capture: true });
      state.pointerTarget = wheelTarget;
      state.pointerHandler = pointerHandler;

      // 双击分组边框重命名：在捕获阶段先按屏幕几何命中分组轮廓，再进入原生标签编辑。
      const groupRenameHandler = (ev: Event) => {
        try {
          this.handleGroupFrameDoubleClick(canvas, ev as MouseEvent);
        } catch (err) {
          this.reportError(err);
        }
      };
      wheelTarget.addEventListener('dblclick', groupRenameHandler, { capture: true });
      state.groupRenameTarget = wheelTarget;
      state.groupRenameHandler = groupRenameHandler;
    }

    this.ensurePrototypes(canvas);
    this.patchMenu(canvas);
    this.patchInteractionLayer(canvas);
    this.refreshCanvas(canvas);
    this.schedulePersistedSubpixelRestore(canvas, state);
    // 挂载时视图可能尚未初始化完 scope；下一轮事件循环再确认一次视图级快捷键已注册。
    window.setTimeout(() => {
      if (this.states.get(canvas) !== state) return;
      try {
        this.syncGroupKeyScope(canvas, state);
      } catch (err) {
        this.reportError(err);
      }
    }, 0);
  }

  private findBaseNodeProto(node: CanvasNodeLike): PatchableProto | null {
    let proto = Object.getPrototypeOf(node) as PatchableProto | null;
    while (proto) {
      const hasMoveTo = Object.prototype.hasOwnProperty.call(proto, 'moveTo');
      const hasRender = Object.prototype.hasOwnProperty.call(proto, 'render');
      if (hasMoveTo && hasRender) return proto;
      proto = Object.getPrototypeOf(proto) as PatchableProto | null;
    }
    return null;
  }

  private ensurePrototypes(canvas: CanvasLike): void {
    if (!canvas) return;
    try {
      if (!this.nodeProtoReady && canvas.nodes && canvas.nodes.size > 0) {
        const node = canvas.nodes.values().next().value;
        const baseProto = node ? this.findBaseNodeProto(node) : null;
        if (baseProto) {
          if (!this.patched.has(baseProto)) this.patchNodeProto(baseProto);
          this.nodeProtoReady = true;
        }
      }
      if (!this.groupLabelProtoReady && canvas.nodes && canvas.nodes.size > 0) {
        for (const node of canvas.nodes.values()) {
          if (!isGroupNode(node)) continue;
          const proto = Object.getPrototypeOf(node) as PatchableProto | null;
          if (!proto || typeof proto.blurLabel !== 'function') continue;
          if (!this.patched.has(proto)) this.patchGroupLabelProto(proto);
          this.groupLabelProtoReady = true;
          break;
        }
      }
      if (!this.edgeProtoReady && canvas.edges && canvas.edges.size > 0) {
        const edge = canvas.edges.values().next().value;
        const proto = edge ? (Object.getPrototypeOf(edge) as PatchableProto | null) : null;
        if (proto && typeof proto.render === 'function') {
          if (!this.patched.has(proto)) this.patchEdgeProto(proto);
          this.edgeProtoReady = true;
        }
      }
    } catch (err) {
      this.reportError(err);
    }
  }

  /**
   * 原生 selection 右键菜单的「创建分组」回调固定以 { pos: rect, size: rect } 调用
   * canvas.createGroupNode，且两者引用同一个对象；插件自己的快速分组会在 WeakSet 中标记，
   * 不参与改写。其他显式传入尺寸、保存或聚焦选项的调用仍保持原样。
   * 开启「自定义新建分组留白」或「创建分组时忽略所选连线」时改写；两者均关闭则
   * 完全交给原生矩形。与 Ctrl+G 快速分组开关相互独立。
   */
  private shouldRewriteNativeGroupRect(
    options: Parameters<NonNullable<CanvasLike['createGroupNode']>>[0],
  ): boolean {
    return (
      !this.pluginGroupOptions.has(options) &&
      options.pos === options.size &&
      options.label === undefined &&
      options.save === undefined &&
      options.focus === undefined &&
      (this.plugin.settings.enableCustomGroupPadding !== false ||
        this.plugin.settings.ignoreEdgesWhenGrouping !== false)
    );
  }

  /** 右键手动创建分组时的留白：自定义开启取设置值，否则保持原生约 20px。 */
  private resolveNativeGroupPadding(): number {
    return this.plugin.settings.enableCustomGroupPadding !== false
      ? this.resolveGroupPadding()
      : NATIVE_MANUAL_GROUP_PADDING;
  }

  /**
   * 当前键盘快速分组应使用的留白：开启自定义留白时取设置值（默认 40，范围 0–200）；
   * 关闭自定义时回到插件原有固定 40。手动「创建分组」只在开启自定义时改用该值，
   * 否则保持 Obsidian 原生留白。
   */
  private resolveGroupPadding(): number {
    const settings = this.plugin.settings;
    return settings.enableCustomGroupPadding !== false
      ? normalizeGroupPadding(settings.groupPadding)
      : DEFAULT_GROUP_PADDING;
  }

  /**
   * 测量所选内容的包围盒并留出统一分组边距；键盘快捷分组与原生右键手动分组
   * 都调用这一处，确保两条入口得到完全相同的坐标与尺寸。
   *
   * 默认开启「创建分组时忽略所选连线」：只要选区里有节点，就只用这些节点计算
   * 范围，误选的连线无论伸多远都不会撑大分组或带偏位置。只有在没有选中任何
   * 节点时，才沿用原生把边的包围盒也计入的兜底行为。
   */
  private measureGroupSelectionRect(canvas: CanvasLike, padding: number): {
    x: number;
    y: number;
    width: number;
    height: number;
  } | null {
    const selection = Array.from(canvas.selection);
    if (!selection.length) return null;
    const ignoreEdges =
      this.plugin.settings.ignoreEdgesWhenGrouping !== false &&
      selection.some((el) => isNode(el) && canvas.nodes.get(el.id) === el);
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    let measured = 0;
    for (const el of selection) {
      // 只接受当前画布仍有效的选中项，忽略残留/占位对象。
      if (isNode(el)) {
        if (canvas.nodes.get(el.id) !== el) continue;
      } else if (isEdge(el)) {
        if (ignoreEdges) continue;
        if (canvas.edges.get(el.id) !== el) continue;
      } else {
        continue;
      }
      let box: CanvasBounds | undefined;
      try {
        box = typeof el.getBBox === 'function' ? el.getBBox() : undefined;
      } catch {
        box = undefined;
      }
      if (!box && isNode(el)) {
        box = {
          minX: el.x,
          minY: el.y,
          maxX: el.x + el.width,
          maxY: el.y + el.height,
        };
      }
      if (!box) continue;
      const { minX: x1, minY: y1, maxX: x2, maxY: y2 } = box;
      if (![x1, y1, x2, y2].every((v) => typeof v === 'number' && Number.isFinite(v))) continue;
      minX = Math.min(minX, x1);
      minY = Math.min(minY, y1);
      maxX = Math.max(maxX, x2);
      maxY = Math.max(maxY, y2);
      measured++;
    }
    if (!measured) return null;
    const gap = normalizeGroupPadding(padding);
    return {
      x: minX - gap,
      y: minY - gap,
      width: maxX - minX + gap * 2,
      height: maxY - minY + gap * 2,
    };
  }

  /**
   * 把刚创建、仍处于命名状态的分组从零宽占位改为真正的空白名称。
   * 只清理由 createGroupNode 包装器传入的占位，不碰调用方明确指定的名称。
   */
  private finishBlankGroupName(canvas: CanvasLike, group: CanvasNodeLike): void {
    if (!group || group.label !== BLANK_GROUP_LABEL_PROBE) return;
    if (typeof group.setLabel === 'function') group.setLabel('');
    else group.label = '';
    try {
      group.labelEl?.setText('');
    } catch {
      if (group.labelEl) group.labelEl.textContent = '';
    }
    try {
      // 仍在编辑时原生 render 会保留已清空的输入框；未聚焦（focus: false）时则隐藏空标签。
      group.render?.();
    } catch {
      /* ignore */
    }
    try {
      // 原生同步流程里可能已按占位文字生成过领域大标题 / 样式标记，立即按空白名称重算。
      this.refreshCanvas(canvas);
    } catch {
      /* ignore */
    }
  }

  /* ----------------------- 分组名称首尾空格清理 ----------------------- */

  /**
   * 原生分组标签在 blurLabel() 时把 contenteditable 文本写入 group.label 并保存。
   * 在这里先规范化正在编辑的 DOM 文本，再让原生流程保存；随后再校验一次内存中的
   * label，兼容不同 Obsidian 版本读取文本的细节。只改首尾空白，不改中间内容。
   */
  private patchGroupLabelProto(proto: PatchableProto): void {
    const origBlurLabel = proto.blurLabel as AnyFn;
    // eslint-disable-next-line @typescript-eslint/no-this-alias -- Native prototype callbacks need a stable manager reference.
    const manager = this;
    this.patched.add(proto);
    proto.blurLabel = function (this: CanvasNodeLike, ...args: unknown[]) {
      manager.trimEditingGroupLabelDom(this);
      const result = origBlurLabel.apply(this, args);
      try {
        const current = typeof this.label === 'string' ? this.label : '';
        if (groupLabelNeedsTrimming(current)) {
          const normalized = trimGroupLabelWhitespace(current);
          if (typeof this.setLabel === 'function') this.setLabel(normalized);
          else this.label = normalized;
          this.labelEl?.setText(normalized);
          this.canvas?.requestSave?.();
        }
      } catch (err) {
        manager.reportError(err);
      }
      return result;
    };
    this.patchedMethods.push({ proto, name: 'blurLabel', orig: origBlurLabel });
  }

  /** 提交前把正在编辑的分组标签文本的首尾空白清掉，保留名称内部的所有字符。 */
  private trimEditingGroupLabelDom(group: CanvasNodeLike): void {
    try {
      const labelEl = group.labelEl;
      if (!labelEl) return;
      const raw =
        typeof labelEl.getText === 'function'
          ? labelEl.getText()
          : (labelEl.textContent ?? '');
      if (!groupLabelNeedsTrimming(raw)) return;
      const normalized = trimGroupLabelWhitespace(raw);
      if (typeof labelEl.setText === 'function') labelEl.setText(normalized);
      else labelEl.textContent = normalized;
    } catch (err) {
      this.reportError(err);
    }
  }

  /**
   * 自动清理画布上已经存在的分组名称：旧版本保存的名称或从其他设备同步来的
   * 首尾空白（常见为不换行空格 NBSP）在插件挂载 / 刷新时统一修剪并保存。
   * 正在编辑的标签不打断输入，等本次 blur 提交时再由上面的提交钩子处理。
   */
  private normalizeExistingGroupLabels(canvas: CanvasLike): void {
    let changed = 0;
    try {
      for (const group of canvas.nodes.values()) {
        if (!isGroupNode(group) || typeof group.label !== 'string') continue;
        if (!groupLabelNeedsTrimming(group.label)) continue;
        const labelEl = group.labelEl;
        if (
          labelEl &&
          (labelEl.getAttribute('contenteditable') === 'true' || labelEl.isActiveElement?.())
        ) {
          continue;
        }
        const normalized = trimGroupLabelWhitespace(group.label);
        if (typeof group.setLabel === 'function') group.setLabel(normalized);
        else group.label = normalized;
        try {
          if (labelEl) {
            if (typeof labelEl.setText === 'function') labelEl.setText(normalized);
            else labelEl.textContent = normalized;
          }
          group.render?.();
        } catch (err) {
          this.reportError(err);
        }
        changed++;
      }
      if (changed > 0) {
        canvas.requestSave();
      }
    } catch (err) {
      this.reportError(err);
    }
  }

  private patchNodeProto(proto: PatchableProto): void {
    const orig = proto.render as AnyFn;
    // eslint-disable-next-line @typescript-eslint/no-this-alias -- Native callbacks need their dynamic this while also calling the manager.
    const manager = this;
    this.patched.add(proto);
    proto.render = function (this: CanvasNodeLike, ...args: unknown[]) {
      const result = orig.apply(this, args);
      try {
        manager.applyNode(this);
      } catch (err) {
        manager.reportError(err);
      }
      return result;
    };
    this.patchedMethods.push({ proto, name: 'render', orig });

    // 正圆形节点：移动/缩放时始终保持正方形外框，确保显示为正圆且连线端点落在圆周上
    if (typeof proto.moveAndResize === 'function') {
      const origMoveResize = proto.moveAndResize;
      proto.moveAndResize = (function (
        this: CanvasNodeLike,
        rect: { x: number; y: number; width: number; height: number },
        ...args: unknown[]
      ) {
        let next = rect;
        try {
          if (rect && this.nodeEl?.getAttribute('data-ce-shape') === 'circle') {
            next = manager.enforceCircleRect(this, rect);
          }
        } catch (err) {
          manager.reportError(err);
        }
        try {
          next = manager.applyDragAlignmentSnap(this, next);
        } catch (err) {
          manager.reportError(err);
        }
        const result = origMoveResize.call(this, next, ...args);
        try {
          manager.onNodeGeometryChanged(this);
        } catch (err) {
          manager.reportError(err);
        }
        return result;
      }) as unknown as AnyFn;
      this.patchedMethods.push({ proto, name: 'moveAndResize', orig: origMoveResize });
    }

    // 记录圆形节点开始缩放时的原始尺寸，用于稳定判断缩放主导方向
    if (typeof proto.onResizePointerdown === 'function') {
      const origResizeDown = proto.onResizePointerdown;
      proto.onResizePointerdown = function (this: CanvasNodeLike, ...args: unknown[]) {
        try {
          const key = typeof args[1] === 'string' ? args[1] : '';
          if (this.nodeEl?.getAttribute('data-ce-shape') === 'circle' && key) {
            const session = {
              startX: this.x,
              startY: this.y,
              startW: this.width,
              startH: this.height,
              key,
              active: true,
            };
            manager.circleResizeSessions.set(this, session);
            const clear = () => {
              session.active = false;
            };
            const win = this.nodeEl?.win || window;
            try {
              win.addEventListener('pointerup', clear, { once: true, capture: true });
              win.addEventListener('pointercancel', clear, { once: true, capture: true });
            } catch {
              /* ignore */
            }
          }
        } catch (err) {
          manager.reportError(err);
        }
        return origResizeDown.apply(this, args);
      };
      this.patchedMethods.push({ proto, name: 'onResizePointerdown', orig: origResizeDown });
    }
  }

  private enforceCircleRect(
    node: CanvasNodeLike,
    rect: { x: number; y: number; width: number; height: number },
  ): { x: number; y: number; width: number; height: number } {
    const w = Math.max(1, Number(rect.width) || 1);
    const h = Math.max(1, Number(rect.height) || 1);
    if (Math.abs(w - h) < 0.5) return rect;
    const oldX = node.x;
    const oldY = node.y;
    const oldW = node.width;
    const oldH = node.height;
    let side: number;
    const session = this.circleResizeSessions.get(node);
    if (session && session.active) {
      const key = session.key;
      if (key === 'left' || key === 'right') side = w;
      else if (key === 'top' || key === 'bottom') side = h;
      else side = Math.max(w, h);
      side = Math.max(1, Math.round(side));
      const startRight = session.startX + session.startW;
      const startBottom = session.startY + session.startH;
      let x: number;
      let y: number;
      if (key === 'left' || key === 'topleft' || key === 'bottomleft') {
        x = startRight - side;
      } else if (key === 'right' || key === 'topright' || key === 'bottomright') {
        x = session.startX;
      } else {
        x = session.startX + session.startW / 2 - side / 2;
      }
      if (key === 'top' || key === 'topleft' || key === 'topright') {
        y = startBottom - side;
      } else if (key === 'bottom' || key === 'bottomleft' || key === 'bottomright') {
        y = session.startY;
      } else {
        y = session.startY + session.startH / 2 - side / 2;
      }
      return { ...rect, x: Math.round(x), y: Math.round(y), width: side, height: side };
    }
    // 兜底（非单一拖拽句柄场景，如多选整体缩放）：以原中心对齐、取较大边为直径
    side = Math.max(1, Math.round(Math.max(w, h)));
    const fallbackX = oldX + oldW / 2 - side / 2;
    const fallbackY = oldY + oldH / 2 - side / 2;
    return {
      ...rect,
      x: Math.round(fallbackX),
      y: Math.round(fallbackY),
      width: side,
      height: side,
    };
  }

  private patchEdgeProto(proto: PatchableProto): void {
    const orig = proto.render as AnyFn;
    // eslint-disable-next-line @typescript-eslint/no-this-alias -- Native callbacks need their dynamic this while also calling the manager.
    const manager = this;
    this.patched.add(proto);
    proto.render = function (this: CanvasEdgeLike, ...args: unknown[]) {
      const result = orig.apply(this, args);
      try {
        manager.applyEdge(this);
      } catch (err) {
        manager.reportError(err);
      }
      return result;
    };
    this.patchedMethods.push({ proto, name: 'render', orig });
  }

  private patchInteractionLayer(canvas: CanvasLike): void {
    const layer = canvas.nodeInteractionLayer;
    if (!layer) return;
    const proto = Object.getPrototypeOf(layer) as PatchableProto | null;
    if (!proto || typeof proto.render !== 'function' || this.patched.has(proto)) return;
    const orig = proto.render;
    // eslint-disable-next-line @typescript-eslint/no-this-alias -- Native callbacks need their dynamic this while also calling the manager.
    const manager = this;
    this.patched.add(proto);
    proto.render = function (this: CanvasInteractionLayer, ...args: unknown[]) {
      const result = orig.apply(this, args);
      try {
        manager.decorateShapeResizeOverlay(this);
      } catch (err) {
        manager.reportError(err);
      }
      return result;
    };
    this.patchedMethods.push({ proto, name: 'render', orig });
    this.decorateShapeResizeOverlay(layer);
  }

  private shapeResizePath(shape: string, w: number, h: number): string {
    if (shape === 'circle') {
      const rx = w / 2;
      const ry = h / 2;
      return `M ${w / 2} 0 A ${rx} ${ry} 0 1 1 ${w / 2} ${h} A ${rx} ${ry} 0 1 1 ${w / 2} 0 Z`;
    }
    if (shape === 'diamond') {
      return `M ${w / 2} 0 L ${w} ${h / 2} L ${w / 2} ${h} L 0 ${h / 2} Z`;
    }
    return `M ${w * 0.25} 0 L ${w * 0.75} 0 L ${w} ${h / 2} L ${w * 0.75} ${h} L ${w * 0.25} ${h} L 0 ${h / 2} Z`;
  }

  private getResizeKeyFromEvent(
    layer: CanvasInteractionLayer,
    ev: PointerEvent,
  ): { key: string; cursor: string } | null {
    const el: HTMLElement | undefined = layer?.interactionEl;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const dx = ev.clientX - (rect.left + rect.width / 2);
    const dy = ev.clientY - (rect.top + rect.height / 2);
    const angle = Math.atan2(dy, dx);
    const oct = ((Math.round(angle / (Math.PI / 4)) % 8) + 8) % 8;
    switch (oct) {
      case 0:
        return { key: 'right', cursor: 'ew-resize' };
      case 1:
        return { key: 'bottomright', cursor: 'nwse-resize' };
      case 2:
        return { key: 'bottom', cursor: 'ns-resize' };
      case 3:
        return { key: 'bottomleft', cursor: 'nesw-resize' };
      case 4:
        return { key: 'left', cursor: 'ew-resize' };
      case 5:
        return { key: 'topleft', cursor: 'nwse-resize' };
      case 6:
        return { key: 'top', cursor: 'ns-resize' };
      default:
        return { key: 'topright', cursor: 'nesw-resize' };
    }
  }

  /**
   * 为圆形 / 菱形 / 六边形节点在图形可见轮廓上增加缩放手柄命中区域：
   * 悬停/拖动色彩边缘线即可像原生矩形节点一样缩放，而不是只能点包围盒。
   */
  private decorateShapeResizeOverlay(layer: CanvasInteractionLayer): void {
    const el = layer?.interactionEl;
    if (!el) return;
    const target = layer.target;
    const shape = target?.nodeEl?.getAttribute('data-ce-shape');
    const supported =
      !!target &&
      target.nodeEl &&
      (shape === 'circle' || shape === 'diamond' || shape === 'hexagon') &&
      !target.canvas?.readonly;
    let svg = el.querySelector<SVGSVGElement>(':scope > svg.ce-shape-resize-overlay');
    if (!supported) {
      svg?.remove();
      return;
    }
    // eslint-disable-next-line @typescript-eslint/no-this-alias -- Native callbacks need their dynamic this while also calling the manager.
    const manager = this;
    if (!svg) {
      svg = createSvg('svg');
      svg.classList.add('ce-shape-resize-overlay');
      svg.setAttribute('preserveAspectRatio', 'none');
      svg.setAttribute('aria-hidden', 'true');
      const path = createSvg('path');
      path.classList.add('ce-shape-resize-hit');
      svg.appendChild(path);
      // 放在最前面，保证原生连接圆点 / 包围盒缩放手柄（后面的兄弟节点）仍然优先接收事件
      el.insertBefore(svg, el.firstChild);

      const updateCursor = (ev: PointerEvent) => {
        const info = manager.getResizeKeyFromEvent(layer, ev);
        if (info) path.style.cursor = info.cursor;
      };
      path.addEventListener('pointermove', updateCursor);
      path.addEventListener('pointerenter', updateCursor);
      path.addEventListener('pointerdown', (ev) => {
        const node = layer.target;
        if (!node) return;
        const info = manager.getResizeKeyFromEvent(layer, ev);
        if (!info) return;
        manager.startShapeResize(layer, node, ev, info.key);
      });
      path.addEventListener('click', (ev) => {
        const node = layer.target;
        if (!node) return;
        ev.stopPropagation();
        node.onClick?.(ev);
      });
    }
    const w = Math.max(1, target.width);
    const h = Math.max(1, target.height);
    const d = this.shapeResizePath(shape, w, h);
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    const path = svg.querySelector('path');
    if (path) path.setAttribute('d', d);
  }

  /**
   * 从形状可见边缘线开始缩放：使用相对拖拽起点的增量计算新尺寸，
   * 避免原生句柄按指针绝对坐标计算导致一按下就跳变。
   */
  private startShapeResize(
    layer: CanvasInteractionLayer,
    node: CanvasNodeLike,
    ev: PointerEvent,
    key: string,
  ): void {
    const canvas = (node.canvas || layer?.canvas);
    if (!canvas || typeof canvas.posFromEvt !== 'function') return;
    const startPointer = canvas.posFromEvt(ev);
    if (!startPointer) return;
    ev.preventDefault();
    ev.stopPropagation();

    const startX = node.x;
    const startY = node.y;
    const startW = node.width;
    const startH = node.height;
    const startRight = startX + startW;
    const startBottom = startY + startH;
    const session = { startX, startY, startW, startH, key, active: true };
    this.circleResizeSessions.set(node, session);

    try {
      canvas.selectOnly?.(node);
    } catch {
      /* ignore */
    }
    const win = node.nodeEl?.win || window;
    node.nodeEl?.classList.add('is-dragging');

    const minDim = Math.max(
      1,
      Number(canvas.config?.minContainerDimension) || 20,
    );
    const snapOn = !!canvas.options?.snapToGrid;
    const spacingRaw = canvas.gridSpacing;
    const spacing = typeof spacingRaw === 'number' && spacingRaw > 0 ? spacingRaw : 20;
    let moved = false;

    const onMove = (e: PointerEvent) => {
      if (typeof canvas.posFromEvt !== 'function') return;
      const p = canvas.posFromEvt(e);
      if (!p) return;
      const dx = p.x - startPointer.x;
      const dy = p.y - startPointer.y;
      let left = startX;
      let top = startY;
      let right = startRight;
      let bottom = startBottom;
      if (key.includes('left')) left = startX + dx;
      else if (key.includes('right')) right = startRight + dx;
      if (key.includes('top')) top = startY + dy;
      else if (key.includes('bottom')) bottom = startBottom + dy;
      if (snapOn) {
        if (left !== startX) left = Math.round(left / spacing) * spacing;
        if (right !== startRight) right = Math.round(right / spacing) * spacing;
        if (top !== startY) top = Math.round(top / spacing) * spacing;
        if (bottom !== startBottom) bottom = Math.round(bottom / spacing) * spacing;
      }
      if (right - left < minDim) {
        if (left !== startX) left = right - minDim;
        else if (right !== startRight) right = left + minDim;
      }
      if (bottom - top < minDim) {
        if (top !== startY) top = bottom - minDim;
        else if (bottom !== startBottom) bottom = top + minDim;
      }
      const rect = {
        x: Math.round(left),
        y: Math.round(top),
        width: Math.max(1, Math.round(right - left)),
        height: Math.max(1, Math.round(bottom - top)),
      };
      if (
        rect.x !== node.x ||
        rect.y !== node.y ||
        rect.width !== node.width ||
        rect.height !== node.height
      ) {
        if (typeof node.moveAndResize === 'function') {
          node.moveAndResize(rect);
          moved = true;
        }
      }
    };

    const cleanupListeners = () => {
      win.removeEventListener('pointermove', onMove, true);
      win.removeEventListener('pointerup', onUp, true);
      win.removeEventListener('pointercancel', onCancel, true);
    };
    const onUp = () => {
      session.active = false;
      cleanupListeners();
      node.nodeEl?.classList.remove('is-dragging');
      if (moved) {
        try {
          canvas.requestFrame?.();
          canvas.requestSave();
        } catch {
          /* ignore */
        }
      }
    };
    const onCancel = () => {
      session.active = false;
      cleanupListeners();
      node.nodeEl?.classList.remove('is-dragging');
      if (moved && typeof node.moveAndResize === 'function') {
        try {
          node.moveAndResize({ x: startX, y: startY, width: startW, height: startH });
          canvas.requestSave();
        } catch {
          /* ignore */
        }
      }
    };
    win.addEventListener('pointermove', onMove, true);
    win.addEventListener('pointerup', onUp, true);
    win.addEventListener('pointercancel', onCancel, true);
  }

  private patchMenu(canvas: CanvasLike): void {
    const menu: CanvasMenuLike | undefined = canvas.menu;
    if (!menu) return;
    const proto = Object.getPrototypeOf(menu) as PatchableProto | null;
    if (!proto || typeof proto.render !== 'function' || this.patched.has(proto)) return;
    const orig = proto.render;
    // eslint-disable-next-line @typescript-eslint/no-this-alias -- Native callbacks need their dynamic this while also calling the manager.
    const manager = this;
    this.patched.add(proto);
    proto.render = (function (this: CanvasMenuLike, rendered?: boolean) {
      const result = orig.call(this, rendered);
      try {
        manager.plugin.ui?.onMenuRender(this, rendered);
      } catch (err) {
        manager.reportError(err);
      }
      return result;
    }) as unknown as AnyFn;
    this.patchedMethods.push({ proto, name: 'render', orig });
  }

  destroy(): void {
    this.resetAlignSequence();
    for (const { proto, name, orig } of this.patchedMethods) {
      try {
        proto[name] = orig;
      } catch {
        /* ignore */
      }
    }
    this.patchedMethods = [];
    this.plugin.ui?.closeAllPanels();
    for (const canvas of Array.from(this.attached)) {
      this.detachCanvas(canvas);
    }
    this.states = new WeakMap();
    this.patched = new WeakSet();
    this.nodeProtoReady = false;
    this.edgeProtoReady = false;
    this.groupLabelProtoReady = false;
  }

  private detachCanvas(canvas: CanvasLike): void {
    const state = this.states.get(canvas);
    if (!state) return;
    try {
      state.minimap?.destroy();
    } catch {
      /* ignore */
    }
    state.minimap = null;
    try {
      state.search?.destroy();
    } catch {
      /* ignore */
    }
    state.search = null;
    try {
      state.rightSidebarControls?.destroy();
    } catch {
      /* ignore */
    }
    state.rightSidebarControls = null;
    try {
      state.noteAutoFit?.destroy();
    } catch {
      /* ignore */
    }
    state.noteAutoFit = null;
    this.unregisterGroupKeyScope(state);
    if (state.domainWatchTimer !== null && state.domainWatchTimer !== undefined) {
      window.clearInterval(state.domainWatchTimer);
      state.domainWatchTimer = null;
    }
    if (state.wheelTarget && state.wheelHandler) {
      try {
        state.wheelTarget.removeEventListener('wheel', state.wheelHandler, true);
      } catch {
        /* ignore */
      }
    }
    if (state.groupRenameTarget && state.groupRenameHandler) {
      try {
        state.groupRenameTarget.removeEventListener('dblclick', state.groupRenameHandler, true);
      } catch {
        /* ignore */
      }
    }
    state.marqueeEdgeDrag = null;
    state.pendingTargetEdgeColors = [];
    state.dragAlignSession = null;
    try {
      state.dragAlignGuideEl?.remove();
    } catch {
      /* ignore */
    }
    state.dragAlignGuideEl = null;
    if (state.origHandleDragToSelect) {
      try {
        canvas.handleDragToSelect = state.origHandleDragToSelect;
      } catch {
        /* ignore */
      }
    }
    if (state.origSelectAll) {
      try {
        canvas.selectAll = state.origSelectAll;
      } catch {
        /* ignore */
      }
    }
    if (state.origSetDragging) {
      try {
        canvas.setDragging = state.origSetDragging;
      } catch {
        /* ignore */
      }
    }
    if (state.origMarqueeGetIntersectingNodes) {
      try {
        canvas.getIntersectingNodes = state.origMarqueeGetIntersectingNodes as (
          bbox: CanvasBounds,
        ) => CanvasNodeLike[];
      } catch {
        /* ignore */
      }
    }
    if (state.origAddEdge) {
      try {
        canvas.addEdge = state.origAddEdge;
      } catch {
        /* ignore */
      }
    }
    if (state.origCreateGroupNode) {
      try {
        canvas.createGroupNode = state.origCreateGroupNode as unknown as CanvasLike['createGroupNode'];
      } catch {
        /* ignore */
      }
    }
    if (state.origCreateFileNode) {
      try {
        canvas.createFileNode = state.origCreateFileNode as unknown as CanvasLike['createFileNode'];
      } catch {
        /* ignore */
      }
    }
    if (state.origGetContainingNodes) {
      try {
        canvas.getContainingNodes = state.origGetContainingNodes as unknown as (
          bbox: CanvasBounds,
        ) => CanvasNodeLike[];
      } catch {
        /* ignore */
      }
    }
    if (state.origUndo) {
      try {
        canvas.undo = state.origUndo;
      } catch {
        /* ignore */
      }
    }
    if (state.origRedo) {
      try {
        canvas.redo = state.origRedo;
      } catch {
        /* ignore */
      }
    }
    if (state.origSetData) {
      try {
        canvas.setData = state.origSetData;
      } catch {
        /* ignore */
      }
    }
    const wasExtendedZoom = state.extendedZoomBypass;
    try {
      if (state.origZoomBy) canvas.zoomBy = state.origZoomBy;
      if (state.origZoomToBbox) canvas.zoomToBbox = state.origZoomToBbox;
      if (wasExtendedZoom) {
        state.extendedZoomBypass = false;
        canvas.screenshotting = false;
        canvas.tZoom = NATIVE_MIN_ZOOM;
        canvas.zoomCenter = null;
        canvas.markViewportChanged?.();
      }
    } catch {
      /* ignore */
    }
    if (state.connectionSnapPatched && canvas.config) {
      try {
        Object.defineProperty(canvas.config, 'objectSnapDistance', {
          configurable: true,
          enumerable: true,
          writable: true,
          value: state.origObjectSnapDistance ?? 15,
        });
      } catch {
        /* ignore */
      }
      state.connectionSnapPatched = false;
    }
    if (state.pointerTarget && state.pointerHandler) {
      try {
        state.pointerTarget.removeEventListener('pointerdown', state.pointerHandler, true);
      } catch {
        /* ignore */
      }
    }
    // 移除插件注入到原生弹出菜单中的按钮和面板，避免禁用/重载后残留旧行为
    try {
      const menuEl = canvas.menu?.menuEl;
      menuEl
        ?.querySelectorAll(':scope > .ce-menu-group, :scope > .ce-panel')
        .forEach((el) => el.remove());
      const layerEl = canvas.nodeInteractionLayer?.interactionEl;
      layerEl
        ?.querySelectorAll(':scope > svg.ce-shape-resize-overlay')
        .forEach((el) => el.remove());
    } catch {
      /* ignore */
    }
    try {
      canvas.updateSelection = state.origUpdateSelection;
      canvas.requestFrame = state.origRequestFrame;
    } catch {
      /* ignore */
    }
    if (wasExtendedZoom) {
      try {
        canvas.requestFrame?.();
      } catch {
        /* ignore */
      }
    }
    try {
      if (state.zoomIndicatorRaf !== null && state.zoomIndicatorRaf !== undefined) {
        window.cancelAnimationFrame(state.zoomIndicatorRaf);
        state.zoomIndicatorRaf = null;
      }
      state.zoomIndicatorEl?.remove();
      state.zoomIndicatorEl = null;
      state.zoomIndicatorText = '';
      this.cleanupDomainMarkup(canvas, state);
      canvas.wrapperEl.classList.remove(
        'ce-canvas-custom-font',
        'ce-node-bg-boost',
        ...OUTLINE_CLASS_NAMES,
      );
      for (const name of OUTLINE_VARIABLE_NAMES) canvas.wrapperEl.style.removeProperty(name);
      canvas.wrapperEl.style.removeProperty('--ce-canvas-font-family');
      canvas.wrapperEl.style.removeProperty('--ce-node-bg-mix');
      canvas.wrapperEl.style.removeProperty('--ce-node-bg-black-mix');
      for (const node of canvas.nodes.values()) {
        clearNodeStyleAttrs(node);
        if (isGroupNode(node)) {
          node.nodeEl?.classList.remove('ce-group-locked');
          node.nodeEl?.querySelector(':scope > .ce-group-lock-badge')?.remove();
        }
      }
      for (const edge of canvas.edges.values()) {
        clearEdgeStyleAttrs(edge);
      }
    } catch {
      /* ignore */
    }
    this.states.delete(canvas);
    this.attached.delete(canvas);
    this.groupLockSignatures.delete(canvas);
  }

  /* ----------------------- 增强连线目标吸附 ----------------------- */

  /**
   * 原生拖出连线 / 拖动已有连线端点时，会在 canvasEl 上添加 is-connecting，
   * 并在每次指针移动时读取 config.objectSnapDistance 作为目标节点的吸附半径。
   * 这里把它改成“仅在连线期间生效”的动态值：普通状态与拖动节点时仍返回原生数值，
   * 所以不会改变节点移动的对象吸附、网格对齐或其他配置。
   */
  private patchConnectionSnap(canvas: CanvasLike, state: CanvasState): void {
    const config = canvas.config;
    if (!config || typeof config.objectSnapDistance !== 'number') return;
    const original = config.objectSnapDistance;
    state.origObjectSnapDistance = original;
    // eslint-disable-next-line @typescript-eslint/no-this-alias -- Native config accessors need a stable manager reference.
    const manager = this;
    try {
      Object.defineProperty(config, 'objectSnapDistance', {
        configurable: true,
        enumerable: true,
        get: () => {
          const base = state.origObjectSnapDistance ?? original;
          try {
            if (manager.plugin.settings.enableEnhancedConnectionSnap === false) return base;
            if (!canvas.canvasEl?.classList.contains('is-connecting')) return base;
            const enhanced = base * CONNECTION_SNAP_ENHANCED_MULTIPLIER;
            const scale = manager.getRenderedScale(canvas);
            if (scale === null) return enhanced;
            return Math.max(enhanced, CONNECTION_SNAP_MIN_SCREEN_RADIUS / scale);
          } catch {
            return base;
          }
        },
        set: (value: number) => {
          if (typeof value === 'number' && Number.isFinite(value) && value >= 0) {
            state.origObjectSnapDistance = value;
          }
        },
      });
      state.connectionSnapPatched = true;
    } catch (err) {
      this.reportError(err);
    }
  }

  /* ----------------------- 框选时同时选中碰到的连线 ----------------------- */

  /**
   * 原生 handleDragToSelect 每次指针移动都只调用 getIntersectingNodes(rect)，
   * 再把结果交给 selectAll；因此连线永远不会进入拖框选择集合。
   * 这里保留原生整套拖框（包括自动平移、Shift 切换、Mod 拖框创建等），只做三处薄包装：
   * 1. 记录原生本次拖框传给空间索引的世界坐标矩形；
   * 2. 在 selectAll 写入 selection 前，补入与矩形相碰的可见连线；
   * 3. 拖框结束时清空临时状态。关闭开关时全部原样透传。
   */
  private patchMarqueeEdgeSelection(canvas: CanvasLike, state: CanvasState): void {
    const origHandleDrag = canvas.handleDragToSelect?.bind(canvas);
    const origSelectAll = canvas.selectAll?.bind(canvas);
    const origSetDragging = canvas.setDragging?.bind(canvas);
    const origGetNodes = canvas.getIntersectingNodes?.bind(canvas);
    if (
      typeof origHandleDrag !== 'function' ||
      typeof origSelectAll !== 'function' ||
      typeof origSetDragging !== 'function' ||
      typeof origGetNodes !== 'function'
    ) {
      return;
    }
    state.origHandleDragToSelect = origHandleDrag as unknown as AnyFn;
    state.origSelectAll = origSelectAll as unknown as AnyFn;
    state.origSetDragging = origSetDragging as unknown as AnyFn;
    state.origMarqueeGetIntersectingNodes = origGetNodes as unknown as AnyFn;
    // eslint-disable-next-line @typescript-eslint/no-this-alias -- Native callbacks need a stable manager reference.
    const manager = this;

    canvas.handleDragToSelect = function (
      this: CanvasLike,
      ev: PointerEvent,
      additive: boolean,
      originalSelection: Set<CanvasElement>,
    ) {
      const current = manager.states.get(this);
      if (current) {
        current.marqueeEdgeDrag =
          manager.plugin.settings.enableMarqueeSelectEdges !== false
            ? {
                additive: !!additive,
                originalSelection:
                  originalSelection instanceof Set ? originalSelection : new Set(this.selection),
                rect: null,
              }
            : null;
      }
      try {
        return origHandleDrag.call(this, ev, additive, originalSelection);
      } catch (err) {
        if (current) current.marqueeEdgeDrag = null;
        throw err;
      }
    };

    canvas.getIntersectingNodes = function (
      this: CanvasLike,
      bbox: CanvasBounds,
    ): CanvasNodeLike[] {
      const nodes = origGetNodes(bbox);
      try {
        const drag = manager.states.get(this)?.marqueeEdgeDrag;
        if (drag && bbox) {
          drag.rect = {
            minX: bbox.minX,
            minY: bbox.minY,
            maxX: bbox.maxX,
            maxY: bbox.maxY,
          };
        }
      } catch (err) {
        manager.reportError(err);
      }
      return nodes;
    };

    canvas.selectAll = function (
      this: CanvasLike,
      selection?: Set<CanvasElement>,
      ...rest: unknown[]
    ) {
      const drag = manager.states.get(this)?.marqueeEdgeDrag;
      let finalSelection = selection;
      try {
        if (
          drag &&
          drag.rect &&
          selection instanceof Set &&
          // 原生取消拖框时会把最初的 selection 原样传回；此时只恢复，不叠加连线。
          selection !== drag.originalSelection &&
          manager.plugin.settings.enableMarqueeSelectEdges !== false
        ) {
          const next = new Set<CanvasElement>(selection);
          if (drag.additive) {
            // Shift 框选与原生的对称差语义一致：未碰到的原有选中项保留，碰到则切换。
            for (const element of drag.originalSelection) {
              if (isEdge(element) && this.edges.get(element.id) === element) next.add(element);
            }
          }
          for (const edge of collectMarqueeEdges(this, drag.rect)) {
            if (drag.additive && drag.originalSelection.has(edge)) next.delete(edge);
            else next.add(edge);
          }
          finalSelection = next;
        }
      } catch (err) {
        manager.reportError(err);
        finalSelection = selection;
      }
      return (origSelectAll as unknown as AnyFn).call(this, finalSelection, ...rest);
    };

    canvas.setDragging = function (this: CanvasLike, dragging: boolean) {
      const result = origSetDragging.call(this, dragging);
      const current = manager.states.get(this);
      if (dragging) {
        if (current) manager.beginDragAlignSession(this, current);
      } else {
        if (current) manager.endDragAlignSession(current);
        if (current?.marqueeEdgeDrag) current.marqueeEdgeDrag = null;
        // 先于原生拖拽结束后的 requestSave / 历史记录写入最终继承色，避免多出一次可撤销步骤。
        manager.finalizePendingTargetEdgeColors(this);
      }
      return result;
    };
  }

  /** 仅接管开启开关后新建的、默认大小的 Markdown 笔记文件节点（添加笔记的点击与拖入）。 */
  private shouldAutoFitNewFileNode(
    canvas: CanvasLike,
    options: Parameters<NonNullable<CanvasLike['createFileNode']>>[0],
  ): boolean {
    try {
      if (this.plugin.settings.enableAutoFitNoteNodes === false) return false;
      if (!options || options.save === false) return false;
      if (!isMarkdownNoteFile(options.file)) return false;
      if (!options.size) return true;
      const defaults = canvas.config?.defaultFileNodeDimensions ?? { width: 400, height: 400 };
      return (
        Math.abs(options.size.width - defaults.width) <= 1 &&
        Math.abs(options.size.height - defaults.height) <= 1
      );
    } catch {
      return false;
    }
  }

  /* ----------------------- 越过原生缩放下限 ----------------------- */

  private getZoomTarget(canvas: CanvasLike): number {
    if (typeof canvas.tZoom === 'number' && Number.isFinite(canvas.tZoom)) return canvas.tZoom;
    if (typeof canvas.zoom === 'number' && Number.isFinite(canvas.zoom)) return canvas.zoom;
    return 0;
  }

  /**
   * Obsidian 的原生渲染帧会把目标 zoom 截断在 [-4, 1]；只有其内部
   * screenshotting 分支会跳过截断。这里仅在当前目标确实低于 -4 时启用，
   * 回到原生范围后立刻撤销，不影响正常上限或原生截图流程。
   */
  private setExtendedZoomBypass(
    canvas: CanvasLike,
    state: CanvasState,
    enabled: boolean,
  ): void {
    if (enabled && this.plugin.settings.enableExtendedZoomOut) {
      state.extendedZoomBypass = true;
      canvas.screenshotting = true;
    } else if (state.extendedZoomBypass) {
      state.extendedZoomBypass = false;
      canvas.screenshotting = false;
    }
  }

  private disableExtendedZoom(canvas: CanvasLike, state: CanvasState): void {
    const wasActive = state.extendedZoomBypass;
    this.setExtendedZoomBypass(canvas, state, false);
    if (!wasActive) return;
    if (this.getZoomTarget(canvas) >= NATIVE_MIN_ZOOM) return;
    canvas.tZoom = NATIVE_MIN_ZOOM;
    canvas.zoomCenter = null;
    canvas.markViewportChanged?.();
    canvas.requestFrame?.();
  }

  private patchExtendedZoom(canvas: CanvasLike, state: CanvasState): void {
    // eslint-disable-next-line @typescript-eslint/no-this-alias -- Native callbacks need their dynamic this while also calling the manager.
    const manager = this;

    const origZoomBy = canvas.zoomBy?.bind(canvas);
    if (typeof origZoomBy === 'function') {
      state.origZoomBy = origZoomBy as unknown as AnyFn;
      canvas.zoomBy = function (this: CanvasLike, delta: number, center?: { x: number; y: number }) {
        let applied = delta;
        try {
          if (manager.plugin.settings.enableExtendedZoomOut && Number.isFinite(delta)) {
            const base = manager.getZoomTarget(this);
            const requested = base + delta;
            const floor = extendedMinZoom(fitZoomForCanvas(this));
            const target = Math.max(requested, floor);
            applied = target - base;
            manager.setExtendedZoomBypass(this, state, needsNativeZoomBypass(target));
          } else {
            manager.setExtendedZoomBypass(this, state, false);
          }
        } catch (err) {
          manager.reportError(err);
        }
        return origZoomBy.call(this, applied, center);
      };
    }

    const origZoomToBbox = canvas.zoomToBbox?.bind(canvas);
    if (typeof origZoomToBbox === 'function') {
      state.origZoomToBbox = origZoomToBbox as unknown as AnyFn;
      canvas.zoomToBbox = function (this: CanvasLike, bbox: CanvasBounds): void {
        let extendedTarget: number | null = null;
        if (manager.plugin.settings.enableExtendedZoomOut) {
          try {
            const fit = fitZoomForBounds(this.canvasRect, bbox);
            if (fit !== null && needsNativeZoomBypass(fit)) {
              extendedTarget = Math.max(fit, HARD_MIN_ZOOM);
            }
          } catch (err) {
            manager.reportError(err);
          }
        }

        if (extendedTarget === null) {
          const result = origZoomToBbox.call(this, bbox);
          try {
            const target = manager.getZoomTarget(this);
            manager.setExtendedZoomBypass(this, state, needsNativeZoomBypass(target));
          } catch (err) {
            manager.reportError(err);
          }
          return result;
        }

        // 原生 zoomToBbox 会把适配比例截到 -4；让它完成居中，再把目标改回真实适配比例。
        manager.setExtendedZoomBypass(this, state, true);
        const result = origZoomToBbox.call(this, bbox);
        try {
          this.tZoom = extendedTarget;
          this.screenshotting = true;
        } catch (err) {
          manager.reportError(err);
        }
        return result;
      };
    }
  }

  /* ----------------------------- 滚轮缩放 ----------------------------- */

  /* ------------------------- 鼠标拖动智能对齐吸附 ------------------------- */

  private beginDragAlignSession(canvas: CanvasLike, state: CanvasState): void {
    state.dragAlignSession = null;
    this.hideDragAlignGuides(state);
    if (this.plugin.settings.enableDragAlignSnap === false) return;
    state.dragAlignSession = {
      primaryId: null,
      movingIds: null,
      offset: { dx: 0, dy: 0 },
      disabled: false,
    };
  }

  private endDragAlignSession(state: CanvasState): void {
    state.dragAlignSession = null;
    this.hideDragAlignGuides(state);
  }

  private hideDragAlignGuides(state: CanvasState): void {
    const layer = state.dragAlignGuideEl;
    if (!layer) return;
    layer.classList.remove('is-visible');
    while (layer.firstChild) layer.removeChild(layer.firstChild);
  }

  private updateDragAlignGuides(
    canvas: CanvasLike,
    state: CanvasState,
    guideX?: number,
    guideXKind: 'center' | 'edge' = 'edge',
    guideY?: number,
    guideYKind: 'center' | 'edge' = 'edge',
  ): void {
    if (guideX === undefined && guideY === undefined) {
      this.hideDragAlignGuides(state);
      return;
    }
    let layer = state.dragAlignGuideEl;
    if (!layer) {
      layer = canvas.wrapperEl.createDiv({ cls: 'ce-drag-align-guides' });
      state.dragAlignGuideEl = layer;
    }
    layer.classList.add('is-visible');
    while (layer.firstChild) layer.removeChild(layer.firstChild);
    const scale =
      typeof canvas.scale === 'number' && canvas.scale > 0
        ? canvas.scale
        : Math.pow(2, typeof canvas.zoom === 'number' ? canvas.zoom : 0);
    const centerX = typeof canvas.x === 'number' ? canvas.x : 0;
    const centerY = typeof canvas.y === 'number' ? canvas.y : 0;
    const width = canvas.wrapperEl.clientWidth;
    const height = canvas.wrapperEl.clientHeight;
    if (guideX !== undefined) {
      const tone = guideXKind === 'center' ? 'is-center' : 'is-edge';
      const line = layer.createDiv({
        cls: `ce-drag-align-guide ce-drag-align-guide-x ${tone}`,
      });
      line.setCssProps({
        left: `${Math.round(width / 2 + (guideX - centerX) * scale)}px`,
      });
    }
    if (guideY !== undefined) {
      const tone = guideYKind === 'center' ? 'is-center' : 'is-edge';
      const line = layer.createDiv({
        cls: `ce-drag-align-guide ce-drag-align-guide-y ${tone}`,
      });
      line.setCssProps({
        top: `${Math.round(height / 2 + (guideY - centerY) * scale)}px`,
      });
    }
  }

  /**
   * 原生鼠标拖动每一帧会对主拖动对象及随行成员依次调用 moveAndResize。
   * 这里只改写入给原生的候选矩形：主对象根据参考线求吸附偏移，同一帧的随行成员
   * 复用同一偏移，因此分组仍保持整体与锁定留白。结束时原生照常保存这一次拖动。
   */
  private applyDragAlignmentSnap(
    node: CanvasNodeLike,
    rect: { x: number; y: number; width: number; height: number },
  ): { x: number; y: number; width: number; height: number } {
    const canvas = node.canvas;
    const state = canvas ? this.states.get(canvas) : null;
    const session = state?.dragAlignSession;
    if (!canvas || !state || !session || session.disabled) return rect;

    if (!session.primaryId) {
      // 尺寸变化说明这是缩放而不是平移；缩放不参与对齐吸附。
      if (
        Math.abs(rect.width - node.width) > 0.001 ||
        Math.abs(rect.height - node.height) > 0.001
      ) {
        session.disabled = true;
        this.hideDragAlignGuides(state);
        return rect;
      }
      session.primaryId = node.id;
      const movingIds = new Set<string>([node.id]);
      const addGroupContents = (group: CanvasNodeLike): void => {
        if (!isGroupNode(group)) return;
        try {
          const box = group.getBBox?.() ?? {
            minX: group.x,
            minY: group.y,
            maxX: group.x + group.width,
            maxY: group.y + group.height,
          };
          for (const member of canvas.getContainingNodes?.(box) ?? []) {
            if (member && canvas.nodes.get(member.id) === member && isNode(member)) {
              movingIds.add(member.id);
            }
          }
        } catch {
          /* ignore */
        }
      };
      for (const element of canvas.selection) {
        if (!isNode(element) || canvas.nodes.get(element.id) !== element) continue;
        movingIds.add(element.id);
        addGroupContents(element);
      }
      addGroupContents(node);
      session.movingIds = movingIds;
    }

    if (session.primaryId !== node.id) {
      const { dx, dy } = session.offset;
      return dx === 0 && dy === 0 ? rect : { ...rect, x: rect.x + dx, y: rect.y + dy };
    }

    if (
      Math.abs(rect.width - node.width) > 0.001 ||
      Math.abs(rect.height - node.height) > 0.001
    ) {
      session.disabled = true;
      session.offset = { dx: 0, dy: 0 };
      this.hideDragAlignGuides(state);
      return rect;
    }

    const movingIds = session.movingIds ?? new Set<string>([node.id]);
    const raw = { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
    const eps = 0.001;
    const candidates: DragSnapCandidate[] = [];
    for (const other of canvas.nodes.values()) {
      if (!other || movingIds.has(other.id) || other.id === node.id) continue;
      if (![other.x, other.y, other.width, other.height].every((v) => Number.isFinite(v))) continue;
      const candidate: DragSnapCandidate = {
        id: other.id,
        x: other.x,
        y: other.y,
        width: other.width,
        height: other.height,
      };
      if (
        isGroupNode(other) &&
        readGroupLock(other) === null &&
        raw.x >= other.x - eps &&
        raw.y >= other.y - eps &&
        raw.x + raw.width <= other.x + other.width + eps &&
        raw.y + raw.height <= other.y + other.height + eps
      ) {
        candidate.ancestor = true;
      }
      candidates.push(candidate);
    }
    const scale =
      typeof canvas.scale === 'number' && canvas.scale > 0
        ? canvas.scale
        : Math.pow(2, typeof canvas.zoom === 'number' ? canvas.zoom : 0);
    const snap = resolveDragAlignmentSnap(raw, candidates, DRAG_ALIGN_SNAP_SCREEN_PX / scale);
    session.offset = { dx: snap.dx, dy: snap.dy };
    this.updateDragAlignGuides(
      canvas,
      state,
      snap.guideX,
      snap.guideXKind,
      snap.guideY,
      snap.guideYKind,
    );
    if (snap.dx === 0 && snap.dy === 0) return rect;
    return { ...rect, x: rect.x + snap.dx, y: rect.y + snap.dy };
  }

  /* ----------------------------- 对齐快捷键 ----------------------------- */

  handleAlignShortcutKeyDown(ev: KeyboardEvent): void {
    if (!this.plugin.settings.enableAlignShortcuts) return;
    if (ev.defaultPrevented || ev.isComposing) return;
    if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
    if (ev.repeat) return;
    if (ev.key.length !== 1) return;
    const key = ev.key.toLowerCase();
    if (!key.trim()) return;

    if (this.isEditableEventTarget(ev.target)) return;
    const canvas = this.getActiveCanvas();
    if (!canvas) return;

    const shortcuts = this.getNormalizedAlignShortcuts();
    if (!shortcuts.length) {
      this.resetAlignSequence();
      return;
    }

    const evaluate = (buffer: string) => {
      const exact = shortcuts.find((s) => s.seq === buffer);
      const hasLonger = shortcuts.some(
        (s) => s.seq.length > buffer.length && s.seq.startsWith(buffer),
      );
      return { exact, hasLonger, any: !!exact || hasLonger };
    };

    const next = this.alignKeyBuffer + key;
    let result = evaluate(next);
    if (result.any) {
      this.alignKeyBuffer = next;
      ev.preventDefault();
      ev.stopPropagation();
      if (result.exact && !result.hasLonger) {
        const action = result.exact.action;
        this.resetAlignSequence();
        this.runAlignShortcut(canvas, action);
      } else {
        const pending =
          result.exact && result.hasLonger ? result.exact.action : null;
        this.scheduleAlignReset(1000, pending);
      }
      return;
    }

    // 当前缓冲无法继续匹配时，尝试把本次按键作为新序列的起点
    result = evaluate(key);
    if (result.any) {
      this.alignKeyBuffer = key;
      ev.preventDefault();
      ev.stopPropagation();
      if (result.exact && !result.hasLonger) {
        const action = result.exact.action;
        this.resetAlignSequence();
        this.runAlignShortcut(canvas, action);
      } else {
        const pending =
          result.exact && result.hasLonger ? result.exact.action : null;
        this.scheduleAlignReset(1000, pending);
      }
      return;
    }
    this.resetAlignSequence();
  }

  private isEditableEventTarget(target: EventTarget | null): boolean {
    const el = target as Element | null;
    const doc = el?.ownerDocument || activeDocument;
    const active = (doc.activeElement || null);
    const check = (node: Element | null): boolean => {
      if (!node || typeof node.closest !== 'function') return false;
      return !!node.closest(
        'input, textarea, select, [contenteditable="true"], [contenteditable=""], .cm-editor, .modal, .suggestion-container, .prompt',
      );
    };
    return check(el) || check(active);
  }

  private getNormalizedAlignShortcuts(): Array<{ seq: string; action: AlignActionId }> {
    const map = this.plugin.settings.alignShortcuts || ({} as Record<AlignActionId, string>);
    const list: Array<{ seq: string; action: AlignActionId }> = [];
    for (const action of ALIGN_ACTIONS) {
      const seq = normalizeShortcutSequence(map[action.id] || '');
      if (seq) list.push({ seq, action: action.id });
    }
    return list;
  }

  private scheduleAlignReset(delay: number, pending: AlignActionId | null): void {
    this.clearAlignTimer();
    this.alignKeyPending = pending;
    this.alignKeyTimer = window.setTimeout(() => {
      const pendingAction = this.alignKeyPending;
      this.alignKeyTimer = null;
      this.alignKeyBuffer = '';
      this.alignKeyPending = null;
      if (pendingAction) {
        const canvas = this.getActiveCanvas();
        if (canvas) this.runAlignShortcut(canvas, pendingAction);
      }
    }, delay);
  }

  private clearAlignTimer(): void {
    if (this.alignKeyTimer !== null) {
      window.clearTimeout(this.alignKeyTimer);
      this.alignKeyTimer = null;
    }
  }

  private resetAlignSequence(): void {
    this.clearAlignTimer();
    this.alignKeyBuffer = '';
    this.alignKeyPending = null;
  }

  private runAlignShortcut(canvas: CanvasLike, action: AlignActionId): void {
    try {
      const result = executeAlignAction(canvas, action, {
        groupAware: this.plugin.settings.enableGroupAwareAlign !== false,
        resolveGroupMembers: (group) => this.resolveAlignGroupMembers(canvas, group),
        onNodeMoved: (node) => this.onNodeGeometryChanged(node),
      });
      if (!result.ok && result.reason) new Notice(result.reason);
    } catch (err) {
      this.reportError(err);
    }
  }

  /**
   * 对齐时读取分组的完整内部成员。不能直接用包装后的 canvas.getContainingNodes：
   * 它为保护锁定分组成员，会把未锁定外层分组内的嵌套锁定分组及成员过滤掉，
   * 导致移动外层分组时只有普通节点跟随、整块锁定子分组留在原地。
   * 这里对分组整体对齐统一使用原生几何包含结果（含嵌套分组及其全部后代）。
   */
  private resolveAlignGroupMembers(canvas: CanvasLike, group: CanvasNodeLike): CanvasNodeLike[] {
    const state = this.states.get(canvas);
    // 锁定分组的成员只认锁记录。精确居中后普通节点可能落在分组边框内部，
    // 但它不是锁定成员，后续对齐仍须作为独立的普通节点参与，不能被分组“吞掉”。
    const lock = this.plugin.settings.enableGroupLock !== false ? readGroupLock(group) : null;
    if (lock) {
      const lockedMembers: CanvasNodeLike[] = [];
      for (const id of lock.members) {
        const member = canvas.nodes.get(id);
        if (member && isNode(member)) lockedMembers.push(member);
      }
      return lockedMembers;
    }
    const bbox = group.getBBox?.() ?? {
      minX: group.x,
      minY: group.y,
      maxX: group.x + group.width,
      maxY: group.y + group.height,
    };
    let contained: CanvasNodeLike[] = [];
    try {
      if (state?.origGetContainingNodes) {
        contained = (state.origGetContainingNodes(bbox) as CanvasNodeLike[]) ?? [];
      } else if (typeof canvas.getContainingNodes === 'function') {
        contained = canvas.getContainingNodes(bbox) ?? [];
      }
    } catch {
      contained = [];
    }
    const seen = new Set<string>([group.id]);
    const members: CanvasNodeLike[] = [];
    for (const node of contained) {
      if (!node || seen.has(node.id)) continue;
      if (canvas.nodes.get(node.id) !== node || !isNode(node)) continue;
      seen.add(node.id);
      members.push(node);
    }
    return members;
  }

  /* ----------------------- 双击分组边框重命名 ----------------------- */

  /**
   * 双击分组外框轮廓时直接进入原生分组命名编辑。
   * 未选中的分组原生 pointer-events 为 none，选中的分组边框又铺有缩放 / 连线热区，
   * 因此不能只凭 event.target，需要按分组屏幕矩形做几何命中，再在捕获阶段拦住原生双击。
   */
  private handleGroupFrameDoubleClick(canvas: CanvasLike, ev: MouseEvent): void {
    if (this.plugin.settings.enableGroupFrameRename === false) return;
    if (ev.defaultPrevented || ev.button !== 0) return;
    if (canvas.readonly || canvas.isDragging || canvas.isHoldingSpace) return;
    if (!Number.isFinite(ev.clientX) || !Number.isFinite(ev.clientY)) return;
    const target = ev.target as Node | null;
    if (!target) return;
    const el = (target.nodeType === 1 ? target : target.parentElement) as Element | null;
    if (!el || !canvas.wrapperEl.contains(el)) return;
    const group = this.findGroupFrameRenameTarget(canvas, el, ev.clientX, ev.clientY);
    if (!group) return;
    ev.preventDefault();
    ev.stopPropagation();
    ev.stopImmediatePropagation();
    this.beginGroupFrameRename(canvas, group);
  }

  /** 判断指针位置属于哪个分组的外框；卡片、名称文字与其它控件不参与命中。 */
  private findGroupFrameRenameTarget(
    canvas: CanvasLike,
    el: Element,
    clientX: number,
    clientY: number,
  ): CanvasNodeLike | null {
    // 双击已有名称文字：交给原生标签编辑 / 选词，不重新全选。
    if (el.closest('.canvas-group-label, .canvas-subgroup-label')) return null;
    if (
      el.closest(
        '.canvas-card-menu, .canvas-controls, .canvas-menu-container, .canvas-menu, ' +
          '.canvas-path-label-wrapper, button, input, textarea, select, a, ' +
          '[contenteditable="true"], [contenteditable=""]',
      )
    ) {
      return null;
    }

    // 选中的分组自身可接收指针事件：只认这个分组的节点 DOM。
    const ownerEl = el.closest('.canvas-node-group');
    if (ownerEl) {
      for (const node of canvas.nodes.values()) {
        if (node.nodeEl !== ownerEl || !isGroupNode(node)) continue;
        return this.groupFrameHitDistance(node.nodeEl, clientX, clientY) === null ? null : node;
      }
      return null;
    }

    // 边框上的原生缩放条 / 连线热区位于交互层，层目标必须恰好是分组节点。
    if (el.closest('.canvas-node-resizer')) {
      const layerTarget = canvas.nodeInteractionLayer?.target;
      if (
        !layerTarget ||
        canvas.nodes.get(layerTarget.id) !== layerTarget ||
        !isGroupNode(layerTarget) ||
        !layerTarget.nodeEl?.isConnected
      ) {
        return null;
      }
      return this.groupFrameHitDistance(layerTarget.nodeEl, clientX, clientY) === null
        ? null
        : layerTarget;
    }

    // 未选中的分组轮廓由画布空白层收到事件：按屏幕几何找到最近的分组外框。
    if (el !== canvas.wrapperEl && el !== canvas.canvasEl) return null;
    let best: { node: CanvasNodeLike; distance: number; zIndex: number } | null = null;
    for (const node of canvas.nodes.values()) {
      if (canvas.nodes.get(node.id) !== node || !isGroupNode(node)) continue;
      const host = node.nodeEl;
      if (!host?.isConnected) continue;
      const distance = this.groupFrameHitDistance(host, clientX, clientY);
      if (distance === null) continue;
      const zIndex = Number.parseFloat(host.style.zIndex) || 0;
      if (
        !best ||
        distance < best.distance - 1e-6 ||
        (Math.abs(distance - best.distance) <= 1e-6 && zIndex > best.zIndex)
      ) {
        best = { node, distance, zIndex };
      }
    }
    return best?.node ?? null;
  }

  /**
   * 点到分组屏幕矩形的边缘距离（px）；不在边框容差范围内返回 null。
   * 矩形内按到最近边的距离计，矩形外按到矩形轮廓的欧氏距离计。
   */
  private groupFrameHitDistance(host: HTMLElement, clientX: number, clientY: number): number | null {
    const rect = host.getBoundingClientRect();
    if (!(rect.width > 0 && rect.height > 0)) return null;
    const insideX = clientX >= rect.left && clientX <= rect.right;
    const insideY = clientY >= rect.top && clientY <= rect.bottom;
    if (insideX && insideY) {
      const distance = Math.min(
        clientX - rect.left,
        rect.right - clientX,
        clientY - rect.top,
        rect.bottom - clientY,
      );
      return distance <= GROUP_FRAME_RENAME_INSIDE_TOLERANCE_PX ? distance : null;
    }
    const outsideX =
      clientX < rect.left ? rect.left - clientX : clientX > rect.right ? clientX - rect.right : 0;
    const outsideY =
      clientY < rect.top ? rect.top - clientY : clientY > rect.bottom ? clientY - rect.bottom : 0;
    const distance = Math.hypot(outsideX, outsideY);
    return distance <= GROUP_FRAME_RENAME_OUTSIDE_TOLERANCE_PX ? distance : null;
  }

  /** 进入分组原生命名编辑：自动选中、必要时缩放到位、显示并聚焦标签且全选旧名称。 */
  private beginGroupFrameRename(canvas: CanvasLike, group: CanvasNodeLike): void {
    try {
      if (typeof group.startEditing === 'function') {
        group.startEditing();
      } else {
        canvas.selectOnly?.(group);
        group.focusLabel?.();
      }
      canvas.requestFrame?.();
    } catch (err) {
      this.reportError(err);
    }
  }

  private handleAltClickPointerDown(canvas: CanvasLike, ev: PointerEvent): void {
    if (!this.plugin.settings.enableAltClickMove) return;
    if (!ev.altKey || ev.button !== 0) return;
    if (ev.ctrlKey || ev.metaKey || ev.shiftKey) return;
    if (ev.defaultPrevented) return;
    if (canvas.readonly || canvas.isDragging || canvas.isHoldingSpace) return;
    if (ev.pointerType && ev.pointerType !== 'mouse' && ev.pointerType !== 'pen') return;

    const target = ev.target as Node | null;
    if (!target || !canvas.wrapperEl.contains(target)) return;
    const el = (target.nodeType === 1 ? target : target.parentElement) as Element | null;
    if (!el) return;

    // 只允许在画布空白区域触发（分组背景空白也可），排除节点、边、菜单、控制条等交互元素
    if (el !== canvas.wrapperEl) {
      const blocked = el.closest(
        '.canvas-card-menu, .canvas-controls, .canvas-menu-container, .canvas-menu, ' +
          '.canvas-node-interaction-layer, .canvas-edges, .canvas-node:not(.canvas-node-group), ' +
          '.canvas-path-label-wrapper, .canvas-group-label, .canvas-subgroup-label, ' +
          'button, input, textarea, select, a, [contenteditable="true"]',
      );
      if (blocked) return;
    }

    const selected = this.selectedNodes(canvas).filter((n) => canvas.nodes.get(n.id) === n);
    if (!selected.length) return;
    const pos =
      typeof canvas.posFromEvt === 'function' ? canvas.posFromEvt(ev) : null;
    if (!pos || !isFinite(pos.x) || !isFinite(pos.y)) return;

    // 分组不能只移动边框：与原生拖动一致，同时带上分组当前包含的节点（含嵌套分组）。
    // 走 canvas.getContainingNodes 还能沿用分组锁定的成员解析规则。
    const nodes: CanvasNodeLike[] = [];
    const seen = new Set<string>();
    const addNode = (node: CanvasNodeLike | undefined): void => {
      if (!node || seen.has(node.id) || canvas.nodes.get(node.id) !== node) return;
      seen.add(node.id);
      nodes.push(node);
    };
    for (const node of selected) {
      addNode(node);
      if (!isGroupNode(node)) continue;
      try {
        const bbox = node.getBBox?.() ?? {
          minX: node.x,
          minY: node.y,
          maxX: node.x + node.width,
          maxY: node.y + node.height,
        };
        const contained = canvas.getContainingNodes?.(bbox) ?? [];
        for (const member of contained) addNode(member);
      } catch (err) {
        this.reportError(err);
      }
    }

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const n of selected) {
      minX = Math.min(minX, n.x);
      minY = Math.min(minY, n.y);
      maxX = Math.max(maxX, n.x + n.width);
      maxY = Math.max(maxY, n.y + n.height);
    }
    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;
    const dx = pos.x - centerX;
    const dy = pos.y - centerY;

    // 拦截事件，保留当前选择状态，避免原生空白处点击取消选择
    ev.preventDefault();
    ev.stopPropagation();

    // 成员一经移动，原锁定分组的边框就会原生同步扩展；必须先记录移动前的有效锁与几何，
    // 之后才能根据落点是否还在原边框内，判断本次是留在组内、拉出还是转入另一个锁。
    const lockTargets = this.captureAltClickLockTargets(canvas);

    let moved = false;
    for (const n of nodes) {
      const nx = Math.round(n.x + dx);
      const ny = Math.round(n.y + dy);
      if (nx !== n.x || ny !== n.y) {
        n.moveTo({ x: nx, y: ny });
        moved = true;
      }
    }
    let membershipChanged = false;
    try {
      // 即使取整后坐标没变（例如节点已位于锁定边框内但还不是成员），这次 Alt+点击仍会明确校核成员关系。
      membershipChanged = this.reconcileAltClickedLockedGroups(
        canvas,
        nodes,
        pos,
        lockTargets,
      );
    } catch (err) {
      this.reportError(err);
    }
    if (moved || membershipChanged) {
      if (typeof canvas.requestFrame === 'function') canvas.requestFrame();
      canvas.requestSave();
    }
  }

  /**
   * 在 Alt+点击移动前拍摄有效锁定分组的原始边框、成员和留白。
   * 复制粘贴产生、仍引用远处原节点的失效锁标记为不可用，既不作为接收方也不从中拉出成员。
   */
  private captureAltClickLockTargets(canvas: CanvasLike): AltClickIntakeTarget[] {
    if (this.plugin.settings.enableAltClickJoinLockedGroup === false) return [];
    if (!this.plugin.settings.enableGroupLock) return [];
    const tolerance = 0.001;
    const targets: AltClickIntakeTarget[] = [];
    for (const group of canvas.nodes.values()) {
      if (!isGroupNode(group)) continue;
      const lock = readGroupLock(group);
      if (!lock) continue;
      // 动态锁定边框始终包住现有成员；落在远处的旧引用说明这是失效锁（如复制分组后未重写 ids），
      // 不把它当作接收新内容的容器，也不趁机改写它的成员。
      let eligible = true;
      for (const id of lock.members) {
        const member = canvas.nodes.get(id);
        if (!member) continue;
        if (
          member.x < group.x - tolerance ||
          member.y < group.y - tolerance ||
          member.x + member.width > group.x + group.width + tolerance ||
          member.y + member.height > group.y + group.height + tolerance
        ) {
          eligible = false;
          break;
        }
      }
      targets.push({
        id: group.id,
        x: group.x,
        y: group.y,
        width: group.width,
        height: group.height,
        lock: { ...lock, members: [...lock.members] },
        eligible,
      });
    }
    return targets;
  }

  /**
   * Alt+点击移动完成后校核移动内容与锁定分组的成员关系：
   * - 落点在锁定分组的原始边框内：并入缺失的移动内容（含分组和随行成员）；
   * - 落点在某个原本包含这些内容的锁定边框外：把它们从该分组拉出；
   * - 从 A 直接落到 B：同一轮里先从 A 移除，再加入 B；
   * - 普通拖动、原生添加和快捷键对齐不经过这里，仍不会自动改变成员关系。
   */
  private reconcileAltClickedLockedGroups(
    canvas: CanvasLike,
    movedNodes: readonly CanvasNodeLike[],
    destination: { x: number; y: number },
    targets: readonly AltClickIntakeTarget[],
  ): boolean {
    if (this.plugin.settings.enableAltClickJoinLockedGroup === false) return false;
    if (!this.plugin.settings.enableGroupLock) return false;
    if (!movedNodes.length || !targets.length) return false;
    const movedIds = movedNodes.map((node) => node.id);
    const detachPlans = planAltClickLockedGroupDetach(targets, destination, movedIds);
    const intakePlans = planAltClickLockedGroupIntake(targets, destination, movedIds);
    let changed = false;
    const snapshotById = new Map(targets.map((target) => [target.id, target]));

    for (const plan of detachPlans) {
      const group = canvas.nodes.get(plan.targetId);
      if (!group || !isGroupNode(group)) continue;
      const previousLock = readGroupLock(group);
      if (!previousLock) continue;
      const existingMembers: CanvasNodeLike[] = [];
      for (const id of previousLock.members) {
        const member = canvas.nodes.get(id);
        if (member) existingMembers.push(member);
      }
      const padding = this.resolveGroupLockPadding(group, previousLock, existingMembers);
      const members: CanvasNodeLike[] = [];
      for (const id of plan.memberIds) {
        const member = canvas.nodes.get(id);
        if (member) members.push(member);
      }
      const bounds = lockedGroupBoundsForMembers(members, padding);
      if (!bounds) {
        // 最后一个成员也被拉出：分组留在原位并自动解除锁定，不留下无法贴合成员的空锁。
        const original = snapshotById.get(plan.targetId);
        writeGroupLock(group, null);
        this.groupLockPaddings.delete(group);
        if (original) {
          const geometryChanged =
            group.x !== original.x ||
            group.y !== original.y ||
            group.width !== original.width ||
            group.height !== original.height;
          if (geometryChanged) {
            group.x = original.x;
            group.y = original.y;
            group.width = original.width;
            group.height = original.height;
            if (typeof canvas.markMoved === 'function') {
              canvas.markMoved(group);
            } else {
              group.render?.();
              canvas.requestFrame?.();
            }
          }
        }
        canvas.markDirty?.(group);
        this.syncGroupLockDecorations(canvas);
        this.syncLockedGroupsContaining(canvas, group, new Set<string>());
        changed = true;
        continue;
      }
      writeGroupLock(group, plan.memberIds, padding);
      this.groupLockPaddings.set(group, padding);
      const geometryChanged =
        group.x !== bounds.x ||
        group.y !== bounds.y ||
        group.width !== bounds.width ||
        group.height !== bounds.height;
      if (geometryChanged) {
        group.x = bounds.x;
        group.y = bounds.y;
        group.width = bounds.width;
        group.height = bounds.height;
        if (typeof canvas.markMoved === 'function') {
          canvas.markMoved(group);
        } else {
          group.render?.();
          canvas.requestFrame?.();
        }
      }
      // 成员列表写在 unknownData 里，需要标脏才会随本次 Alt+点击一起保存并进入历史记录。
      canvas.markDirty?.(group);
      changed = true;
      // 若这个锁定分组本身还是更外层锁定分组的成员，外层边框也按剩余内容继续贴合。
      this.syncLockedGroupsContaining(canvas, group, new Set<string>());
    }

    for (const plan of intakePlans) {
      this.adoptAltClickLockIntake(canvas, plan);
      changed = true;
    }
    return changed;
  }

  /** 把已规划的新增成员写入一个原始锁定分组，并保持该分组自己的留白重新贴合边框。 */
  private adoptAltClickLockIntake(canvas: CanvasLike, plan: AltClickIntakePlan): void {
    const group = canvas.nodes.get(plan.targetId);
    if (!group || !isGroupNode(group)) return;
    const previousLock = readGroupLock(group);
    if (!previousLock) return;
    const existingMembers: CanvasNodeLike[] = [];
    for (const id of previousLock.members) {
      const member = canvas.nodes.get(id);
      if (member) existingMembers.push(member);
    }
    const padding = this.resolveGroupLockPadding(group, previousLock, existingMembers);
    writeGroupLock(group, plan.memberIds, padding);
    this.groupLockPaddings.set(group, padding);

    const members: CanvasNodeLike[] = [];
    for (const id of plan.memberIds) {
      const member = canvas.nodes.get(id);
      if (member) members.push(member);
    }
    const bounds = lockedGroupBoundsForMembers(members, padding);
    if (!bounds) return;
    const geometryChanged =
      group.x !== bounds.x ||
      group.y !== bounds.y ||
      group.width !== bounds.width ||
      group.height !== bounds.height;
    if (geometryChanged) {
      group.x = bounds.x;
      group.y = bounds.y;
      group.width = bounds.width;
      group.height = bounds.height;
      if (typeof canvas.markMoved === 'function') {
        canvas.markMoved(group);
      } else {
        group.render?.();
        canvas.requestFrame?.();
      }
    }
    canvas.markDirty?.(group);
    // 若这个锁定分组本身还是更外层锁定分组的成员，外层边框也按同一份留白继续包住它。
    this.syncLockedGroupsContaining(canvas, group, new Set<string>());
  }

  private maybeInheritEdgeColor(canvas: CanvasLike, edge: CanvasEdgeLike): void {
    const mode = resolveEdgeColorInheritanceMode(this.plugin.settings);
    if (mode === 'none') return;
    if (!edge || !edge.from || !edge.to) return;
    // 已经存在的边（粘贴、导入等）不处理
    if (canvas.edges.has(edge.id)) return;
    const fromNode = edge.from.node;
    if (!fromNode) return;
    // 源节点必须是画布中的真实节点，而不是占位节点
    if (canvas.nodes.get(fromNode.id) !== fromNode) return;
    const toNode = edge.to.node;
    // 目标是真实节点时说明不是拖拽创建中的临时边（粘贴/导入的边两端都是真实节点）
    if (toNode && canvas.nodes.get(toNode.id) === toNode) return;
    if (edge.color) return;

    if (mode === 'source') {
      const color = resolveInheritedEdgeColor(mode, { from: fromNode.color });
      if (!color) return;
      this.applyInheritedEdgeColor(edge, color);
      return;
    }

    // 出口（终点）模式：拖拽开始时终点还是临时占位节点，且悬停途经其他节点时
    // 原生会不断改写 edge.to 并留下预览色。必须等拖拽结束，再按最终终点统一着色 / 清除预览色。
    const state = this.states.get(canvas);
    const pending = state?.pendingTargetEdgeColors;
    if (pending && !pending.includes(edge)) pending.push(edge);
  }

  /** 把连线颜色写为指定值；空字符串表示恢复原生未设色。 */
  private applyInheritedEdgeColor(edge: CanvasEdgeLike, color: string): void {
    try {
      if (typeof edge.setColor === 'function') {
        edge.setColor(color);
      } else {
        edge.color = color;
        edge.canvas?.requestFrame?.();
      }
    } catch (err) {
      this.reportError(err);
    }
  }

  /**
   * 原生结束连线拖拽（canvas.setDragging(false)）时调用，且早于原生本次创建的保存与历史记录。
   * 此时 edge.to.node 已是最终落点：有颜色就继承终点色，未设色则清掉途经节点留下的预览色。
   */
  private finalizePendingTargetEdgeColors(canvas: CanvasLike): void {
    const state = this.states.get(canvas);
    const pending = state?.pendingTargetEdgeColors;
    if (!pending || pending.length === 0) return;
    const edges = pending.splice(0);
    if (resolveEdgeColorInheritanceMode(this.plugin.settings) !== 'target') return;
    for (const edge of edges) {
      try {
        if (canvas.edges.get(edge.id) !== edge) continue;
        const toNode = edge.to?.node;
        const targetIsReal = !!toNode && canvas.nodes.get(toNode.id) === toNode;
        const desired = resolveInheritedEdgeColor('target', {
          to: targetIsReal ? toNode.color : '',
        });
        const current = resolveInheritedEdgeColor('source', { from: edge.color });
        if (current === desired) continue;
        this.applyInheritedEdgeColor(edge, desired);
      } catch (err) {
        this.reportError(err);
      }
    }
  }

  private handleWheel(canvas: CanvasLike, ev: WheelEvent): void {
    if (!this.plugin.settings.enableWheelZoom) return;
    if (ev.defaultPrevented) return;
    // 保留 Ctrl/Cmd 缩放（含触控板捏合）、Shift 水平平移、Alt 等其他原生操作
    if (ev.ctrlKey || ev.metaKey || ev.shiftKey || ev.altKey) return;
    if (canvas.isDragging || canvas.isHoldingSpace) return;

    let deltaX = ev.deltaX || 0;
    let deltaY = ev.deltaY || 0;
    if (deltaY === 0) return;
    // 以横向滚动为主的事件交给原生水平平移
    if (Math.abs(deltaX) > Math.abs(deltaY) * 2) return;

    // 只处理画布内部的事件
    const target = ev.target as Node | null;
    if (target && !canvas.wrapperEl.contains(target) && target !== canvas.wrapperEl) return;

    // 鼠标位于可滚动内容区域（如长文档/PDF 节点）内且还能滚动时，交由原生滚动内容
    if (this.isWheelOverScrollable(canvas, ev)) return;

    if (ev.deltaMode === 1) {
      deltaX *= 40;
      deltaY *= 40;
    } else if (ev.deltaMode === 2) {
      deltaX *= 800;
      deltaY *= 800;
    }

    let delta = -deltaY / 300;
    if (this.plugin.settings.wheelZoomInvert) delta = -delta;
    delta = Math.max(-1.5, Math.min(1.5, delta));
    if (!delta) return;

    // 阻止继续传播，画布自身 onWheel 会因 defaultPrevented 而跳过，避免同时平移
    ev.preventDefault();
    ev.stopPropagation();

    const center =
      typeof canvas.domPosFromEvt === 'function' ? canvas.domPosFromEvt(ev) : undefined;
    if (typeof canvas.zoomBy === 'function') {
      canvas.zoomBy(delta, center);
      canvas.pauseAnimation = Date.now() + 200;
    }
  }

  private isWheelOverScrollable(canvas: CanvasLike, ev: WheelEvent): boolean {
    let el = ev.target as HTMLElement | null;
    const wrapper = canvas.wrapperEl;
    let guard = 0;
    while (el && el !== wrapper && guard < 40) {
      guard++;
      if (el.nodeType === 1) {
        try {
          const style = getComputedStyle(el);
          const oy = style.overflowY;
          const ox = style.overflowX;
          const scrollableY =
            (oy === 'auto' || oy === 'scroll' || oy === 'overlay') &&
            el.scrollHeight > el.clientHeight + 1;
          if (scrollableY) {
            const canDown = ev.deltaY > 0 && el.scrollTop + el.clientHeight < el.scrollHeight - 1;
            const canUp = ev.deltaY < 0 && el.scrollTop > 1;
            if (canDown || canUp) return true;
          }
          const scrollableX =
            (ox === 'auto' || ox === 'scroll' || ox === 'overlay') &&
            el.scrollWidth > el.clientWidth + 1;
          if (scrollableX && Math.abs(ev.deltaX) > Math.abs(ev.deltaY)) {
            const canRight = ev.deltaX > 0 && el.scrollLeft + el.clientWidth < el.scrollWidth - 1;
            const canLeft = ev.deltaX < 0 && el.scrollLeft > 1;
            if (canRight || canLeft) return true;
          }
        } catch {
          /* ignore */
        }
      }
      el = el.parentElement;
    }
    return false;
  }

  private reportError(err: unknown): void {
    if (this.errorCount < 5) {
      this.errorCount++;
      console.error('[tommyuan-canvas-enhancer]', err);
    }
  }

  /* ----------------------------- 样式刷新 ----------------------------- */

  private syncMinimap(canvas: CanvasLike, state: CanvasState): void {
    const enabled = !!this.plugin.settings.enableMinimap;
    if (!enabled) {
      if (state.minimap) {
        try {
          state.minimap.destroy();
        } catch (err) {
          this.reportError(err);
        }
        state.minimap = null;
      }
      return;
    }
    if (state.minimap) return;
    try {
      state.minimap = new CanvasMinimap(this.plugin, canvas);
    } catch (err) {
      state.minimap = null;
      this.reportError(err);
    }
  }

  private syncSearch(canvas: CanvasLike, state: CanvasState): void {
    const enabled = !!this.plugin.settings.enableCanvasSearch;
    if (!enabled) {
      if (state.search) {
        try {
          state.search.destroy();
        } catch (err) {
          this.reportError(err);
        }
        state.search = null;
      }
      // 即使旧实例已丢失，也不让残留的搜索按钮继续占位。
      try {
        removeCanvasSearchArtifacts(canvas);
      } catch (err) {
        this.reportError(err);
      }
      return;
    }
    if (state.search) return;
    // 搜索按钮属于右侧控制栏；新建白板首次挂载时等原生控件就绪后再创建，避免落到临时父节点。
    if (!canvas.canvasControlsEl) return;
    try {
      state.search = new CanvasSearchPanel(this.plugin, canvas);
    } catch (err) {
      state.search = null;
      this.reportError(err);
    }
  }

  private syncRightSidebarControls(canvas: CanvasLike, state: CanvasState): void {
    const settings = this.plugin.settings;
    const relocateAddButtons = settings.enableSidebarAddControls !== false;
    const customize = settings.enableRightSidebarCustomization !== false;
    const signature = rightSidebarControlsSignature(
      {
        relocateAddButtons,
        customize,
        order: settings.rightSidebarOrder,
        hidden: settings.rightSidebarHidden,
      },
      settings.enableCanvasSearch !== false,
    );
    if (state.rightSidebarControls?.signature === signature) return;
    if (state.rightSidebarControls) {
      try {
        state.rightSidebarControls.destroy();
      } catch (err) {
        this.reportError(err);
      }
      state.rightSidebarControls = null;
    }
    if (!relocateAddButtons && !customize) return;
    // 新打开的 Canvas 在构造完成前会先触发一次挂载刷新，此时 controls 尚未赋值，等下一帧即可。
    if (!canvas.canvasControlsEl) return;
    try {
      state.rightSidebarControls = new CanvasRightSidebarControls(
        canvas,
        {
          relocateAddButtons,
          customize,
          order: settings.rightSidebarOrder,
          hidden: settings.rightSidebarHidden,
        },
        settings.enableCanvasSearch !== false,
      );
    } catch (err) {
      state.rightSidebarControls = null;
      this.reportError(err);
    }
  }

  /**
   * Ctrl/Cmd+G 属于白板视图级快捷键。
   * Obsidian 的全局命令（图谱的 graph:open 默认也占用 Mod+G）在窗口根作用域中先于插件
   * 的 window 监听处理，因此必须注册到 Canvas 视图自己的 scope（位于根作用域之前）。
   * 仅在功能启用时注册；关闭功能或卸载/切换视图时立刻注销，原生全局快捷键完全恢复。
   */
  private syncGroupKeyScope(canvas: CanvasLike, state: CanvasState): void {
    const enabled = !!this.plugin.settings.enableQuickGroup;
    const scope = canvas.view?.scope;
    if (!enabled || !scope || typeof scope.register !== 'function') {
      this.unregisterGroupKeyScope(state);
      return;
    }
    if (state.groupKeyHandler && state.groupKeyScope === scope) return;
    this.unregisterGroupKeyScope(state);
    try {
      state.groupKeyScope = scope;
      state.groupKeyHandler = scope.register(['Mod'], 'G', (ev: KeyboardEvent) => {
        if (state.groupKeyScope !== scope) return undefined;
        return this.handleGroupScopeKey(canvas, ev);
      });
    } catch (err) {
      state.groupKeyScope = null;
      state.groupKeyHandler = null;
      this.reportError(err);
    }
  }

  private unregisterGroupKeyScope(state: CanvasState): void {
    if (state.groupKeyScope && state.groupKeyHandler) {
      try {
        state.groupKeyScope.unregister(state.groupKeyHandler);
      } catch {
        /* ignore */
      }
    }
    state.groupKeyScope = null;
    state.groupKeyHandler = null;
  }

  private handleGroupScopeKey(canvas: CanvasLike, ev: KeyboardEvent): false | undefined {
    if (!this.plugin.settings.enableQuickGroup) return undefined;
    if (ev.isComposing || this.isEditableEventTarget(ev.target)) return undefined;
    // 返回 false 会让 Obsidian 的 Keymap 阻止事件继续传到全局图谱快捷键。
    // 长按重复事件同样拦下，但只有第一次按键会创建分组。
    if (ev.repeat) return false;
    this.groupSelection(canvas);
    return false;
  }

  refreshAll(): void {
    this.syncCanvases();
    for (const canvas of Array.from(this.attached)) {
      try {
        this.refreshCanvas(canvas);
      } catch (err) {
        this.reportError(err);
      }
    }
  }

  private applySettingsVars(canvas: CanvasLike): void {
    const s = this.plugin.settings;
    // 自定义默认轮廓色：总开关、主题开关与颜色继承只决定 wrapper 类名和主题 CSS 变量，实际作用范围由 CSS 控制。
    const outlinePlan = resolveOutlineColorPlan(s);
    for (const cls of OUTLINE_CLASS_NAMES) {
      canvas.wrapperEl.classList.toggle(cls, outlinePlan.classes.includes(cls));
    }
    for (const name of OUTLINE_VARIABLE_NAMES) {
      const color = outlinePlan.variables[name];
      if (color) canvas.wrapperEl.style.setProperty(name, color);
      else canvas.wrapperEl.style.removeProperty(name);
    }
    // 节点底色加深：强度 0 或开关关闭时撤下类名与变量，完全沿用原生底色。
    const bgStrength = normalizeNodeBackgroundStrength(s.nodeBackgroundStrength);
    const bgBoostActive = isNodeBackgroundBoostActive(s.enableNodeBackground, bgStrength);
    canvas.wrapperEl.classList.toggle('ce-node-bg-boost', bgBoostActive);
    if (bgBoostActive) {
      canvas.wrapperEl.style.setProperty(
        '--ce-node-bg-mix',
        `${nodeBackgroundTintPercent(bgStrength)}%`,
      );
      canvas.wrapperEl.style.setProperty(
        '--ce-node-bg-black-mix',
        `${nodeBackgroundBlackMixPercent(bgStrength)}%`,
      );
    } else {
      canvas.wrapperEl.style.removeProperty('--ce-node-bg-mix');
      canvas.wrapperEl.style.removeProperty('--ce-node-bg-black-mix');
    }
    // 白板统一字体：通过当前白板 wrapper 上的类名和变量限定作用范围。
    // 留空时不带类名、不保留变量，原生字体与其它白板完全不受影响。
    const fontFamily = normalizeCanvasFontFamily(s.canvasFontFamily);
    canvas.wrapperEl.classList.toggle('ce-canvas-custom-font', fontFamily !== '');
    if (fontFamily) canvas.wrapperEl.style.setProperty('--ce-canvas-font-family', fontFamily);
    else canvas.wrapperEl.style.removeProperty('--ce-canvas-font-family');
    // 已导入的字体按文档注册为 FontFace：主窗口、弹窗画布都可使用，且仅在插件启用期间有效。
    const doc = canvas.wrapperEl?.ownerDocument;
    if (doc) {
      void this.plugin.fontLibrary?.ensureForDocument(doc).catch((err: unknown) => {
        this.reportError(err);
      });
    }
  }

  refreshCanvas(canvas: CanvasLike): void {
    const state = this.states.get(canvas);
    if (!state) return;
    if (this.plugin.settings.enableAutoFitNoteNodes === false && state.noteAutoFit) {
      try {
        state.noteAutoFit.destroy();
      } catch (err) {
        this.reportError(err);
      }
      state.noteAutoFit = null;
    }
    if (this.plugin.settings.enableExtendedZoomOut) {
      const target = this.getZoomTarget(canvas);
      this.setExtendedZoomBypass(canvas, state, needsNativeZoomBypass(target));
    } else if (state.extendedZoomBypass) {
      this.disableExtendedZoom(canvas, state);
    }
    this.syncMinimap(canvas, state);
    this.syncSearch(canvas, state);
    this.syncRightSidebarControls(canvas, state);
    this.syncGroupKeyScope(canvas, state);
    this.applySettingsVars(canvas);
    this.normalizeExistingGroupLabels(canvas);
    this.syncGroupLockDecorations(canvas);
    this.syncZoomIndicator(canvas);

    for (const node of canvas.nodes.values()) {
      this.applyNode(node);
    }
    this.syncDomainMode(canvas);
    for (const edge of canvas.edges.values()) {
      this.applyEdge(edge);
    }
    state.minimap?.requestCanvasUpdate();
  }

  applyNode(node: CanvasNodeLike): void {
    const settings = this.plugin.settings;
    if (settings.enableNodeStyles) applyNodeStyle(node);
    else clearNodeStyleAttrs(node);
    // 自动适配过的笔记：恢复编辑器行宽约束，外框保持自动宽度，正文按真实 Obsidian 行宽换行。
    applyStoredReadableNoteWidth(node);
  }

  applyEdge(edge: CanvasEdgeLike): void {
    const settings = this.plugin.settings;
    if (settings.enableEdgeStyles) applyEdgeStyle(edge);
    else clearEdgeStyleAttrs(edge);
  }

  /* ----------------------------- 领域模式 ----------------------------- */

  private ensureDomainLayer(canvas: CanvasLike, state: CanvasState): HTMLElement {
    let layer = state.domainLayer ?? null;
    if (layer && layer.parentElement === canvas.canvasEl) return layer;
    layer?.remove();
    layer = canvas.canvasEl.createDiv({
      cls: 'ce-domain-layer',
      attr: { 'aria-hidden': 'true' },
    });
    state.domainLayer = layer;
    state.domainTitles?.clear();
    return layer;
  }

  private ensureDomainTitle(
    layer: HTMLElement,
    state: CanvasState,
    group: DomainGroupNode,
  ): DomainTitleEntry {
    const titles: Map<string, DomainTitleEntry> =
      state.domainTitles ?? (state.domainTitles = new Map<string, DomainTitleEntry>());
    let entry = titles.get(group.id);
    if (!entry) {
      const el = layer.createDiv({ cls: 'ce-domain-group-title' });
      const textEl = el.createSpan({
        cls: 'ce-domain-group-title-text',
        text: group.label,
      });
      entry = {
        el,
        textEl,
        label: group.label,
        width: group.width,
        height: group.height,
        fit: null,
      };
      titles.set(group.id, entry);
    } else {
      if (entry.label !== group.label) {
        entry.label = group.label;
        entry.textEl.textContent = group.label;
        entry.fit = null;
      }
      if (entry.width !== group.width || entry.height !== group.height) {
        entry.width = group.width;
        entry.height = group.height;
        entry.fit = null;
      }
    }
    entry.el.style.transform = `translate(${group.x}px, ${group.y}px)`;
    entry.el.style.width = `${group.width}px`;
    entry.el.style.height = `${group.height}px`;
    if (group.color) entry.el.style.setProperty('--ce-domain-title-color', group.color);
    else entry.el.style.removeProperty('--ce-domain-title-color');
    if (entry.fit === null) entry.el.style.removeProperty('--ce-domain-fit-size');
    else entry.el.style.setProperty('--ce-domain-fit-size', `${entry.fit}px`);
    return entry;
  }

  /** 二分测量分组标题以单行完整放入其区域时的最大画布字号，并按标题、尺寸缓存。 */
  private measureDomainTitleFit(entry: DomainTitleEntry): boolean {
    const textEl = entry.textEl;
    const view = entry.el.ownerDocument.defaultView;
    if (view) {
      const style = view.getComputedStyle(entry.el);
      // 样式表尚未生效或标题当前不可见时不缓存，下一帧 / 下一次定时检查再测。
      if (style.display !== 'flex' || style.position !== 'absolute') return false;
    }
    const textStyle = view?.getComputedStyle(textEl);
    if (textStyle && textStyle.whiteSpace !== 'nowrap') return false;
    const maxHeight = entry.height * 0.86;
    const maxWidth = entry.width * 0.88;
    let low = 1;
    // 只受分组自身宽高约束，不设固定像素上限；否则超大的外层分组会被误判为只能放固定大小的字。
    let high = Math.max(1, Math.floor(Math.min(entry.width, entry.height)));
    textEl.style.fontSize = `${high}px`;
    if (textEl.offsetHeight === 0 || textEl.offsetWidth === 0) {
      textEl.style.removeProperty('font-size');
      return false;
    }

    let best = 1;
    while (low <= high) {
      const mid = Math.floor((low + high) / 2);
      textEl.style.fontSize = `${mid}px`;
      const fits =
        textEl.offsetHeight <= maxHeight + 0.5 && textEl.offsetWidth <= maxWidth + 1;
      if (fits) {
        best = mid;
        low = mid + 1;
      } else {
        high = mid - 1;
      }
    }
    textEl.style.removeProperty('font-size');
    entry.fit = best;
    entry.el.style.setProperty('--ce-domain-fit-size', `${best}px`);
    return true;
  }

  private nodeInsideDomainGroup(node: CanvasNodeLike, group: DomainGroupNode): boolean {
    const tolerance = 0.5;
    return (
      node.x >= group.x - tolerance &&
      node.y >= group.y - tolerance &&
      node.x + node.width <= group.x + group.width + tolerance &&
      node.y + node.height <= group.y + group.height + tolerance
    );
  }

  /**
   * 读取分组实际用于原生边框与标签的颜色，让大标题跟随分组颜色。
   * 优先取原生节点上已解析的 --canvas-color（预设色号会随主题换算成真实颜色）；
   * 未设色返回 null，由 CSS 回退到主题默认文字色。
   */
  private readDomainGroupColor(node: CanvasNodeLike): string | null {
    let raw = '';
    try {
      const value = node.getData().color;
      if (typeof value === 'string') raw = value.trim();
    } catch {
      /* ignore */
    }
    if (!raw && typeof node.color === 'string') raw = node.color.trim();
    if (!raw) return null;
    const host = node.nodeEl;
    const view = host?.ownerDocument?.defaultView;
    if (host && view) {
      try {
        const resolved = view.getComputedStyle(host).getPropertyValue('--canvas-color').trim();
        if (resolved) return resolved;
      } catch {
        /* ignore */
      }
    }
    return raw.startsWith('#') ? raw : null;
  }

  /**
   * 领域模式只按分组归属决定连线去留，与颜色、标签完全无关：
   * - 两端节点都被隐藏，且同属于某个分组（含共同的隐藏外层分组）：这是分组内部的连线，收起线身、箭头与标签；
   * - 两端节点虽都被隐藏，但分属不同分组：这是跨分组关系，保留；
   * - 至少一端节点仍然可见：保留它的线身、箭头与已有标签。
   */
  private markDomainKeptEdges(
    canvas: CanvasLike,
    hiddenNodeGroups: ReadonlyMap<string, ReadonlySet<string>>,
  ): void {
    try {
      for (const edge of canvas.edges.values()) {
        const fromId = edge.from?.node?.id;
        const toId = edge.to?.node?.id;
        const fromGroups = fromId ? hiddenNodeGroups.get(fromId) : undefined;
        const toGroups = toId ? hiddenNodeGroups.get(toId) : undefined;
        // 两端都被隐藏，且共同属于至少一个分组（自身分组或共同的嵌套外层），才算分组内部连线。
        // 两个互不包含的分组之间的连线没有共同分组，属于跨分组关系，仍保留。
        let hide = false;
        if (fromGroups && toGroups) {
          for (const groupId of fromGroups) {
            if (toGroups.has(groupId)) {
              hide = true;
              break;
            }
          }
        }
        for (const el of edgeDisplayElements(edge)) {
          el?.classList.toggle(DOMAIN_KEPT_EDGE_CLASS, !hide);
        }
      }
    } catch {
      /* 单条连线的原生 DOM 缺失不应影响领域模式其余部分 */
    }
  }

  /** 移除标题浮层、原生节点上的领域模式类名与缩放变量，恢复完全原生的显示。 */
  private cleanupDomainMarkup(canvas: CanvasLike, state: CanvasState): void {
    if (!state.domainActive && !state.domainLayer && state.domainReleaseTimer == null) return;
    if (state.domainReleaseTimer != null) {
      window.clearTimeout(state.domainReleaseTimer);
      state.domainReleaseTimer = null;
    }
    state.domainLayer?.remove();
    state.domainLayer = null;
    state.domainTitles?.clear();
    state.domainActive = false;
    canvas.wrapperEl?.classList.remove(
      'ce-domain-active',
      'ce-domain-hide-native-labels',
      'ce-domain-animating',
      'ce-domain-coexist-active',
    );
    canvas.wrapperEl?.style.removeProperty('--ce-domain-fade-duration');
    canvas.wrapperEl?.style.removeProperty('--ce-domain-coexist-title-opacity');
    canvas.wrapperEl?.style.removeProperty('--ce-domain-coexist-content-opacity');
    try {
      for (const node of canvas.nodes.values()) {
        node.nodeEl?.classList.remove(
          'ce-domain-managed',
          'ce-domain-content-hidden',
          DOMAIN_COEXIST_CONTENT_CLASS,
        );
      }
      for (const edge of canvas.edges.values()) {
        for (const el of edgeDisplayElements(edge)) {
          el?.classList.remove(DOMAIN_KEPT_EDGE_CLASS, DOMAIN_COEXIST_CONTENT_CLASS);
        }
      }
    } catch {
      /* ignore */
    }
  }

  /**
   * 开始退出领域模式：立即撤下目标状态，让标题从当前透明度淡向 0%、内容与内部连线淡回 100%。
   * 浮层与记录类保留到淡化结束再清理，期间若重新进入可直接从当前透明度接续。
   */
  private releaseDomainMode(canvas: CanvasLike, state: CanvasState): void {
    if (this.plugin.settings.domainModeAnimateFade === false) {
      this.cleanupDomainMarkup(canvas, state);
      return;
    }
    if (state.domainReleaseTimer != null) return;
    const wrapper = canvas.wrapperEl;
    if (!wrapper) {
      this.cleanupDomainMarkup(canvas, state);
      return;
    }
    state.domainActive = false;
    wrapper.classList.remove('ce-domain-active', 'ce-domain-hide-native-labels');
    if (state.domainTitles) {
      for (const entry of state.domainTitles.values()) entry.el.classList.remove('is-visible');
    }
    const win = wrapper.ownerDocument?.defaultView ?? window;
    state.domainReleaseTimer = win.setTimeout(() => {
      if (this.states.get(canvas) !== state) return;
      state.domainReleaseTimer = null;
      if (state.domainActive) return;
      this.cleanupDomainMarkup(canvas, state);
    }, DOMAIN_MODE_FADE_DURATION_MS);
  }

  /** 重新测量分组标题的适配字号：主题、字体或样式表在挂载后变化时调用。 */
  invalidateDomainFits(): void {
    for (const canvas of Array.from(this.attached)) {
      const state = this.states.get(canvas);
      if (!state?.domainActive || !state.domainTitles) continue;
      let changed = false;
      for (const entry of state.domainTitles.values()) {
        entry.fit = null;
        entry.el.style.removeProperty('--ce-domain-fit-size');
        changed = true;
      }
      if (changed) {
        try {
          canvas.requestFrame?.();
        } catch {
          /* ignore */
        }
      }
    }
  }

  /** 领域模式激活期间低频重新同步，捕获分组标题编辑、移动与缩放。 */
  private startDomainWatch(canvas: CanvasLike): void {
    const canvasState = this.states.get(canvas);
    if (!canvasState || canvasState.domainWatchTimer !== null) return;
    // eslint-disable-next-line @typescript-eslint/no-this-alias -- Timer callbacks need a stable manager reference.
    const manager = this;
    const win = canvas.wrapperEl?.ownerDocument?.defaultView ?? window;
    const timer = win.setInterval(() => {
      if (manager.states.get(canvas) !== canvasState) {
        win.clearInterval(timer);
        return;
      }
      if (
        !canvas.wrapperEl?.classList.contains('ce-domain-active') &&
        !canvas.wrapperEl?.classList.contains('ce-domain-coexist-active')
      ) {
        return;
      }
      try {
        manager.syncDomainMode(canvas);
      } catch (err) {
        manager.reportError(err);
      }
    }, 200);
    canvasState.domainWatchTimer = timer;
  }

  private stopDomainWatch(canvas: CanvasLike): void {
    const canvasState = this.states.get(canvas);
    if (!canvasState || canvasState.domainWatchTimer === null) return;
    window.clearInterval(canvasState.domainWatchTimer);
    canvasState.domainWatchTimer = null;
  }

  private getRenderedScale(canvas: CanvasLike): number | null {
    if (typeof canvas.scale === 'number' && Number.isFinite(canvas.scale) && canvas.scale > 0) {
      return canvas.scale;
    }
    if (typeof canvas.zoom === 'number' && Number.isFinite(canvas.zoom)) {
      return Math.pow(2, canvas.zoom);
    }
    return null;
  }

  /**
   * 领域模式：缩到阈值以内时，所有有标题的原生分组（最外层与任意嵌套内层）同时把标题居中显示
   * 在各自范围中央；放大超过同一个阈值后全部撤下，立即完全恢复原生画布。
   * 所有处理都是临时浮层，不改动任何节点数据。
   */
  private syncDomainMode(canvas: CanvasLike): void {
    const state = this.states.get(canvas);
    const wrapper = canvas.wrapperEl;
    if (!state || !wrapper) return;
    // 超清导出期间临时移除了领域模式的标题浮层与透明度，保证导出的始终是
    // 白板原始内容，而不是某个缩放档位下的领域视图。导出结束后下一帧自动恢复。
    if (wrapper.classList.contains('ce-hd-exporting')) {
      this.stopDomainWatch(canvas);
      if (
        state.domainActive ||
        state.domainLayer ||
        state.domainReleaseTimer != null ||
        wrapper.classList.contains('ce-domain-active') ||
        wrapper.classList.contains('ce-domain-coexist-active')
      ) {
        this.cleanupDomainMarkup(canvas, state);
      }
      return;
    }
    const settings = this.plugin.settings;
    if (normalizeDomainModeDisplay(settings.domainModeDisplay) === 'coexist') {
      this.syncDomainCoexistMode(canvas, state, wrapper);
      return;
    }
    // 从实验模式切回原有模式：立即清掉实验标记，再按原有逻辑重新进入。
    if (wrapper.classList.contains('ce-domain-coexist-active')) {
      this.cleanupDomainMarkup(canvas, state);
    }
    const scale = this.getRenderedScale(canvas);
    const threshold = normalizeDomainModeThreshold(settings.domainModeThreshold) / 100;
    const active =
      !!settings.enableDomainMode && scale !== null && scale <= threshold + 1e-9;
    if (!active || scale === null) {
      this.stopDomainWatch(canvas);
      if (state.domainActive || state.domainLayer) this.releaseDomainMode(canvas, state);
      return;
    }

    const wasActive = state.domainActive === true;
    if (state.domainReleaseTimer != null) {
      window.clearTimeout(state.domainReleaseTimer);
      state.domainReleaseTimer = null;
    }
    const fadeDuration =
      settings.domainModeAnimateFade === false ? 0 : DOMAIN_MODE_FADE_DURATION_MS;
    wrapper.style.setProperty('--ce-domain-fade-duration', `${fadeDuration}ms`);
    wrapper.classList.add('ce-domain-animating', 'ce-domain-active');
    wrapper.classList.toggle(
      'ce-domain-hide-native-labels',
      settings.domainModeKeepNativeLabels === false,
    );
    state.domainActive = true;
    this.startDomainWatch(canvas);
    const layer = this.ensureDomainLayer(canvas, state);
    const maxFont = normalizeDomainModeMaxFont(settings.domainModeMaxFontSize);
    const desired = maxFont / scale;
    layer.style.setProperty('--ce-domain-desired-font', `${desired.toFixed(2)}px`);

    const groups: DomainGroupNode[] = [];
    for (const node of canvas.nodes.values()) {
      if (!isGroupNode(node)) continue;
      const label = readDomainGroupLabel(node);
      if (!label) continue;
      const width = Math.max(0, Number(node.width) || 0);
      const height = Math.max(0, Number(node.height) || 0);
      if (!(width > 0 && height > 0)) continue;
      groups.push({
        id: node.id,
        label,
        x: node.x,
        y: node.y,
        width,
        height,
        area: width * height,
        color: settings.domainModeFollowGroupColor !== false ? this.readDomainGroupColor(node) : null,
        parent: null,
        children: [],
        depth: 0,
      });
    }
    const roots = buildDomainGroupTree(groups);
    const labeledIds = new Set(groups.map((group) => group.id));
    const hiddenNodeGroups = new Map<string, Set<string>>();

    // 标记有标题的分组用于居中标题；是否同时保留原生彩色左上角标签由设置决定。
    // 最外层领域内的普通卡片内容暂时隐藏，只保留结构区域；记录其 ID 供连线端判定。
    for (const node of canvas.nodes.values()) {
      const host = node.nodeEl;
      if (!host) continue;
      if (isGroupNode(node)) {
        host.classList.remove('ce-domain-content-hidden');
        host.classList.toggle('ce-domain-managed', labeledIds.has(node.id));
      } else {
        host.classList.remove('ce-domain-managed');
        let inside = false;
        for (const root of roots) {
          if (this.nodeInsideDomainGroup(node, root)) {
            inside = true;
            break;
          }
        }
        host.classList.toggle('ce-domain-content-hidden', inside);
        if (inside) {
          // 记录包含该节点的全部已命名分组；嵌套时同时保留最内层与共同外层成员关系。
          const memberships = new Set<string>();
          for (const group of groups) {
            if (this.nodeInsideDomainGroup(node, group)) memberships.add(group.id);
          }
          if (memberships.size > 0) hiddenNodeGroups.set(node.id, memberships);
        }
      }
    }
    this.markDomainKeptEdges(canvas, hiddenNodeGroups);

    const titles: Map<string, DomainTitleEntry> =
      state.domainTitles ?? (state.domainTitles = new Map<string, DomainTitleEntry>());
    for (const [id, entry] of Array.from(titles.entries())) {
      if (labeledIds.has(id)) continue;
      entry.el.remove();
      titles.delete(id);
    }
    const knownTitleCount = titles.size;
    for (const group of groups) this.ensureDomainTitle(layer, state, group);
    // 首次进入或正在淡出时重新进入：先让新标题以 opacity:0 完成一次样式计算，再加 is-visible 触发淡入。
    if (!wasActive || titles.size > knownTitleCount) void layer.offsetWidth;
    for (const group of groups) titles.get(group.id)?.el.classList.add('is-visible');
    // 同一个缩放阈值统一控制全部层级：进入领域模式后，外层与所有嵌套内层分组的大标题同时显示。
    for (const group of groups) {
      const entry = titles.get(group.id);
      if (!entry) continue;
      if (entry.fit === null) this.measureDomainTitleFit(entry);
    }
  }

  /* ----------------------- 左下角缩放倍率 ----------------------- */

  /**
   * 共存渐显（实验模式）：与原有 syncDomainMode 完全分开，不改动原有模式的隐藏逻辑。
   * - 缩放不高于阈值：居中标题 100%，分组内容（卡片、内部连线及标签）保持设置的起始透明度；
   * - 从阈值放大到 100%：按缩放进度连续插值，标题 100% → 0%，内容起始透明度 → 100%；
   * - 达到 100% 或关闭 / 切回原有模式：立即清理所有实验标记，恢复原生画布；
   * - 往回缩小：同一公式自动反向；全部为只读样式与浮层，不写入任何白板数据。
   */
  private syncDomainCoexistMode(
    canvas: CanvasLike,
    state: CanvasState,
    wrapper: HTMLElement,
  ): void {
    const settings = this.plugin.settings;
    const scale = this.getRenderedScale(canvas);
    const threshold = normalizeDomainModeThreshold(settings.domainModeThreshold) / 100;
    const active = !!settings.enableDomainMode && scale !== null && scale < 1 - 1e-9;
    if (!active || scale === null) {
      this.stopDomainWatch(canvas);
      if (
        state.domainActive ||
        state.domainLayer ||
        wrapper.classList.contains('ce-domain-coexist-active')
      ) {
        this.cleanupDomainMarkup(canvas, state);
      }
      return;
    }

    // 从原有模式（含其退出淡化）切到实验模式时，先完整清除原有模式的隐藏 / 过渡状态。
    if (wrapper.classList.contains('ce-domain-active') || state.domainReleaseTimer != null) {
      this.cleanupDomainMarkup(canvas, state);
    }

    const startOpacity = normalizeDomainModeCoexistOpacity(settings.domainModeCoexistOpacity) / 100;
    const fadeSpan = 1 - threshold;
    const progress =
      fadeSpan > 1e-6 ? Math.min(1, Math.max(0, (scale - threshold) / fadeSpan)) : 0;
    const titleOpacity = 1 - progress;
    const contentOpacity = startOpacity + (1 - startOpacity) * progress;
    wrapper.style.setProperty('--ce-domain-coexist-title-opacity', titleOpacity.toFixed(4));
    wrapper.style.setProperty('--ce-domain-coexist-content-opacity', contentOpacity.toFixed(4));
    wrapper.classList.remove('ce-domain-active', 'ce-domain-animating');
    wrapper.classList.add('ce-domain-coexist-active');
    wrapper.classList.toggle(
      'ce-domain-hide-native-labels',
      settings.domainModeKeepNativeLabels === false,
    );
    state.domainActive = true;
    this.startDomainWatch(canvas);

    const layer = this.ensureDomainLayer(canvas, state);
    const maxFont = normalizeDomainModeMaxFont(settings.domainModeMaxFontSize);
    const desired = maxFont / scale;
    layer.style.setProperty('--ce-domain-desired-font', `${desired.toFixed(2)}px`);

    const groups: DomainGroupNode[] = [];
    for (const node of canvas.nodes.values()) {
      if (!isGroupNode(node)) continue;
      const label = readDomainGroupLabel(node);
      if (!label) continue;
      const width = Math.max(0, Number(node.width) || 0);
      const height = Math.max(0, Number(node.height) || 0);
      if (!(width > 0 && height > 0)) continue;
      groups.push({
        id: node.id,
        label,
        x: node.x,
        y: node.y,
        width,
        height,
        area: width * height,
        color: settings.domainModeFollowGroupColor !== false ? this.readDomainGroupColor(node) : null,
        parent: null,
        children: [],
        depth: 0,
      });
    }
    const roots = buildDomainGroupTree(groups);
    const labeledIds = new Set(groups.map((group) => group.id));

    // 分组内的普通卡片保留可见与可交互，只加透明度标记；记录所属分组供内部连线判定。
    const fadedNodeGroups = new Map<string, Set<string>>();
    for (const node of canvas.nodes.values()) {
      const host = node.nodeEl;
      if (!host) continue;
      if (isGroupNode(node)) {
        host.classList.remove('ce-domain-content-hidden', DOMAIN_COEXIST_CONTENT_CLASS);
        host.classList.toggle('ce-domain-managed', labeledIds.has(node.id));
        continue;
      }
      host.classList.remove('ce-domain-managed', 'ce-domain-content-hidden');
      let inside = false;
      for (const root of roots) {
        if (this.nodeInsideDomainGroup(node, root)) {
          inside = true;
          break;
        }
      }
      host.classList.toggle(DOMAIN_COEXIST_CONTENT_CLASS, inside);
      if (inside) {
        const memberships = new Set<string>();
        for (const group of groups) {
          if (this.nodeInsideDomainGroup(node, group)) memberships.add(group.id);
        }
        if (memberships.size > 0) fadedNodeGroups.set(node.id, memberships);
      }
    }

    // 只有两端节点同属至少一个已命名分组的内部连线 / 标签跟随内容渐变；跨分组与外部连线保持原生。
    try {
      for (const edge of canvas.edges.values()) {
        const fromGroups = fadedNodeGroups.get(edge.from?.node?.id ?? '');
        const toGroups = fadedNodeGroups.get(edge.to?.node?.id ?? '');
        let internal = false;
        if (fromGroups && toGroups) {
          for (const groupId of fromGroups) {
            if (toGroups.has(groupId)) {
              internal = true;
              break;
            }
          }
        }
        for (const el of edgeDisplayElements(edge)) {
          if (!el) continue;
          el.classList.remove(DOMAIN_KEPT_EDGE_CLASS);
          el.classList.toggle(DOMAIN_COEXIST_CONTENT_CLASS, internal);
        }
      }
    } catch {
      /* 单条连线的原生 DOM 缺失不应影响实验模式其余部分 */
    }

    const titles: Map<string, DomainTitleEntry> =
      state.domainTitles ?? (state.domainTitles = new Map<string, DomainTitleEntry>());
    for (const [id, entry] of Array.from(titles.entries())) {
      if (labeledIds.has(id)) continue;
      entry.el.remove();
      titles.delete(id);
    }
    for (const group of groups) this.ensureDomainTitle(layer, state, group);
    for (const group of groups) {
      const entry = titles.get(group.id);
      if (!entry) continue;
      if (entry.fit === null) this.measureDomainTitleFit(entry);
    }
  }

  /**
   * 原生缩放动画在 requestFrame 的下一帧回调里才写入最终缩放值，
   * 因此额外排一次帧后同步，确保动画停止时读数精确落在最终倍率而不是上一帧。
   */
  private scheduleZoomIndicatorSync(canvas: CanvasLike): void {
    const state = this.states.get(canvas);
    if (!state || state.zoomIndicatorRaf !== null) return;
    const win = canvas.wrapperEl?.ownerDocument?.defaultView ?? window;
    state.zoomIndicatorRaf = win.requestAnimationFrame(() => {
      state.zoomIndicatorRaf = null;
      if (this.states.get(canvas) !== state) return;
      try {
        this.syncZoomIndicator(canvas);
      } catch (err) {
        this.reportError(err);
      }
    });
  }

  /**
   * 在白板视图左下角同步当前渲染缩放倍率。
   * 直接读取每帧的 canvas.scale（缺失时回退到 2^zoom），因此滚轮、按钮、快捷键、
   * 缩放动画与“缩放至适合”都会实时更新；读数只是浮层，不参与任何缩放计算。
   */
  private syncZoomIndicator(canvas: CanvasLike): void {
    const state = this.states.get(canvas);
    if (!state) return;
    const enabled = this.plugin.settings.enableZoomIndicator !== false;
    let el = state.zoomIndicatorEl ?? null;
    if (!enabled) {
      el?.remove();
      state.zoomIndicatorEl = null;
      state.zoomIndicatorText = '';
      return;
    }
    const host = canvas.view?.contentEl ?? canvas.wrapperEl;
    if (!host) return;
    if (!el || !el.isConnected || el.parentElement !== host) {
      el?.remove();
      el = host.createDiv({
        cls: 'ce-zoom-indicator',
        attr: { 'aria-label': '当前画布缩放倍率' },
      });
      state.zoomIndicatorEl = el;
      state.zoomIndicatorText = '';
    }
    const text = formatZoomPercentage(this.getRenderedScale(canvas));
    if (state.zoomIndicatorText !== text) {
      el.textContent = text;
      state.zoomIndicatorText = text;
    }
  }

  /* ----------------------------- 选择工具 ----------------------------- */

  selectedNodes(canvas: CanvasLike): CanvasNodeLike[] {
    const out: CanvasNodeLike[] = [];
    for (const el of canvas.selection) if (isNode(el)) out.push(el);
    return out;
  }

  selectedEdges(canvas: CanvasLike): CanvasEdgeLike[] {
    const out: CanvasEdgeLike[] = [];
    for (const el of canvas.selection) if (isEdge(el)) out.push(el);
    return out;
  }

  private isLiveTextNode(canvas: CanvasLike, node: CanvasNodeLike): boolean {
    if (!node || canvas.nodes.get(node.id) !== node || isGroupNode(node)) return false;
    try {
      return node.getData().type === 'text' && typeof node.text === 'string';
    } catch {
      return false;
    }
  }

  /** 当前选择恰好是一个文本节点时返回它，否则返回 null（拆分入口据此显示）。 */
  getSplitTarget(canvas: CanvasLike): CanvasNodeLike | null {
    const nodes = this.selectedNodes(canvas);
    if (nodes.length !== 1) return null;
    const target = nodes[0];
    if (!this.isLiveTextNode(canvas, target) || !target.text) return null;
    return target;
  }

  /** 当前选择全部是文本节点且至少两个时返回它们（尚未排序），否则返回空数组。 */
  getMergeTargets(canvas: CanvasLike): CanvasNodeLike[] {
    const nodes = this.selectedNodes(canvas);
    if (nodes.length < 2 || !nodes.every((node) => this.isLiveTextNode(canvas, node))) {
      return [];
    }
    return nodes;
  }

  /* ----------------------- 分组锁定（锁定成员组合） ----------------------- */

  /**
   * 任意节点经原生 moveTo / resize / moveAndResize 改变几何后调用。
   * 若它是某个锁定分组的成员，立即把该分组的边框重新贴合全部成员的当前包围盒；
   * 分组本身被拖动时只移动其位置，不改写成员关系，成员的移动会自然保持同样的留白。
   */
  private onNodeGeometryChanged(moved: CanvasNodeLike): void {
    if (!this.plugin.settings.enableGroupLock) return;
    const canvas = moved?.canvas;
    if (!canvas || !this.states.has(canvas) || canvas.nodes.get(moved.id) !== moved) return;
    this.syncLockedGroupsContaining(canvas, moved, new Set<string>());
  }

  private syncLockedGroupsContaining(
    canvas: CanvasLike,
    changed: CanvasNodeLike,
    visited: Set<string>,
  ): void {
    if (visited.has(changed.id)) return;
    visited.add(changed.id);
    for (const group of canvas.nodes.values()) {
      if (group === changed || !isGroupNode(group)) continue;
      const lock = readGroupLock(group);
      if (!lock || !lock.members.includes(changed.id)) continue;
      const members: CanvasNodeLike[] = [];
      for (const id of lock.members) {
        const member = canvas.nodes.get(id);
        if (member) members.push(member);
      }
      const padding = this.resolveGroupLockPadding(group, lock, members);
      const target = lockedGroupBoundsForMembers(members, padding);
      if (!target) continue;
      if (
        group.x === target.x &&
        group.y === target.y &&
        group.width === target.width &&
        group.height === target.height
      ) {
        continue;
      }
      group.x = target.x;
      group.y = target.y;
      group.width = target.width;
      group.height = target.height;
      if (typeof canvas.markMoved === 'function') {
        canvas.markMoved(group);
      } else {
        try {
          group.render?.();
          canvas.requestFrame?.();
        } catch {
          /* ignore */
        }
      }
      // 理论上嵌套锁定分组已由锁定入口排除；这里仍向上传播，兼容历史数据或外部写入的锁。
      this.syncLockedGroupsContaining(canvas, group, visited);
    }
  }

  private resolveGroupLockPadding(
    group: CanvasNodeLike,
    lock: NonNullable<ReturnType<typeof readGroupLock>>,
    members: readonly CanvasNodeLike[],
  ): number {
    if (typeof lock.padding === 'number') return lock.padding;
    const cached = this.groupLockPaddings.get(group);
    if (cached !== undefined) return cached;
    const derived = deriveGroupLockPadding(group, members, this.resolveGroupPadding());
    this.groupLockPaddings.set(group, derived);
    return derived;
  }

  private getActiveGroupLocks(canvas: CanvasLike): Map<string, ReadonlySet<string>> {
    const locks = new Map<string, ReadonlySet<string>>();
    if (!this.plugin.settings.enableGroupLock) return locks;
    for (const node of canvas.nodes.values()) {
      if (!isGroupNode(node)) continue;
      const lock = readGroupLock(node);
      if (lock) locks.set(node.id, new Set(lock.members));
    }
    return locks;
  }

  private boundsEqual(a: CanvasBounds, b: CanvasBounds): boolean {
    const tolerance = 0.001;
    return (
      Math.abs(a.minX - b.minX) <= tolerance &&
      Math.abs(a.minY - b.minY) <= tolerance &&
      Math.abs(a.maxX - b.maxX) <= tolerance &&
      Math.abs(a.maxY - b.maxY) <= tolerance
    );
  }

  /**
   * 由 getContainingNodes 的包裹层调用。原生拖分组时会传入该分组的包围盒，
   * 这里只接管“目标恰好是某个分组”的查询，其余查询原样返回。
   */
  private resolveLockedGroupContainment(
    canvas: CanvasLike,
    bbox: CanvasBounds,
    nativeContained: CanvasNodeLike[],
  ): CanvasNodeLike[] {
    if (!this.plugin.settings.enableGroupLock) return nativeContained;
    const locks = this.getActiveGroupLocks(canvas);
    if (!locks.size) return nativeContained;

    let target: CanvasNodeLike | null = null;
    for (const node of canvas.nodes.values()) {
      if (!isGroupNode(node)) continue;
      const box = node.getBBox?.() ?? {
        minX: node.x,
        minY: node.y,
        maxX: node.x + node.width,
        maxY: node.y + node.height,
      };
      if (this.boundsEqual(box, bbox)) {
        target = node;
        break;
      }
    }
    if (!target) return nativeContained;
    return resolveGroupDragMembers(target, nativeContained, locks, canvas.nodes);
  }

  /** 同步分组的锁定样式与角标；同一画布状态未变时不做 DOM 写入。 */
  private syncGroupLockDecorations(canvas: CanvasLike): void {
    const enabled = this.plugin.settings.enableGroupLock;
    const lockedIds: string[] = [];
    for (const node of canvas.nodes.values()) {
      if (!isGroupNode(node) || !node.nodeEl) continue;
      if (enabled && readGroupLock(node)) lockedIds.push(node.id);
    }
    lockedIds.sort();
    const signature = lockedIds.join('|');
    if (this.groupLockSignatures.get(canvas) === signature) return;
    this.groupLockSignatures.set(canvas, signature);

    const lockedSet = new Set(lockedIds);
    for (const node of canvas.nodes.values()) {
      if (!isGroupNode(node) || !node.nodeEl) continue;
      const locked = lockedSet.has(node.id);
      node.nodeEl.classList.toggle('ce-group-locked', locked);
      let badge = node.nodeEl.querySelector<HTMLElement>(':scope > .ce-group-lock-badge');
      if (locked && !badge) {
        badge = node.nodeEl.createDiv({
          cls: 'ce-group-lock-badge',
          attr: {
            'aria-label': '已锁定分组组合',
            'data-tooltip-position': 'bottom',
          },
        });
        setIcon(badge, 'lucide-lock');
      } else if (!locked && badge) {
        badge.remove();
      }
    }
  }

  /** 撤销/重做后刷新锁角标及已显示的工具栏按钮；下一轮事件循环再兜底一次异步恢复。 */
  private refreshAfterHistoryChange(canvas: CanvasLike): void {
    const refresh = (): void => {
      if (!this.states.has(canvas)) return;
      try {
        this.restoreSubpixelHistoryPositions(canvas);
      } catch (err) {
        this.reportError(err);
      }
      try {
        this.syncGroupLockDecorations(canvas);
      } catch (err) {
        this.reportError(err);
      }
      this.plugin.ui?.syncGroupLockButton(canvas);
      canvas.requestFrame?.();
    };
    refresh();
    window.setTimeout(refresh, 0);
  }

  /**
   * 原生撤销／重做会把节点坐标取整，导致精确居中的半像素位置在重做后丢失。
   * 历史快照本身保留了我们写入的半像素值：恢复后把快照中的非整数坐标补回运行时节点，
   * 并用不追加历史记录的方式保存，保证撤销／重做后仍然真正对齐。
   */
  private restoreSubpixelHistoryPositions(canvas: CanvasLike): void {
    const history = (canvas as unknown as { history?: CanvasHistoryLike }).history;
    if (!history || typeof history.current !== 'number') return;
    const snapshot = history.data?.[history.current];
    if (!snapshot || !Array.isArray(snapshot.nodes)) return;
    this.applySubpixelCoordinates(canvas, snapshot.nodes, true);
  }

  /**
   * Obsidian 打开文件时会把非整数节点坐标取整，但 canvas.data 中仍保留原始小数。
   * 挂载到白板后按原始数据补回半像素位置，让重新打开的白板继续保持精确居中。
   */
  private restorePersistedSubpixelPositions(canvas: CanvasLike): void {
    const raw = (canvas as unknown as { data?: { nodes?: CanvasHistoryRecordLike[] } }).data;
    if (!raw || !Array.isArray(raw.nodes)) return;
    if (raw.nodes.length === 0) return;
    this.applySubpixelCoordinates(canvas, raw.nodes, false);
  }

  /** 原生加载可能在插件挂载之后才用取整坐标覆盖节点；文件打开后的短时间内多重试几次补回。 */
  private schedulePersistedSubpixelRestore(canvas: CanvasLike, state: CanvasState): void {
    for (const delay of [0, 60, 200, 500]) {
      window.setTimeout(() => {
        if (this.states.get(canvas) !== state) return;
        try {
          this.restorePersistedSubpixelPositions(canvas);
        } catch (err) {
          this.reportError(err);
        }
      }, delay);
    }
  }

  private applySubpixelCoordinates(
    canvas: CanvasLike,
    records: CanvasHistoryRecordLike[],
    save: boolean,
  ): void {
    const restored: CanvasNodeLike[] = [];
    for (const record of records) {
      if (!record || typeof record.id !== 'string') continue;
      const x = record.x;
      const y = record.y;
      if (typeof x !== 'number' || typeof y !== 'number') continue;
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
      if (Number.isInteger(x) && Number.isInteger(y)) continue;
      const node = canvas.nodes.get(record.id);
      if (!node || (node.x === x && node.y === y)) continue;
      node.x = x;
      node.y = y;
      restored.push(node);
    }
    if (restored.length === 0) return;
    try {
      canvas.requestFrame?.();
      for (const node of restored) {
        canvas.markMoved?.(node);
        canvas.markDirty?.(node);
        this.onNodeGeometryChanged(node);
      }
      if (save) canvas.requestSave(false);
    } catch (err) {
      this.reportError(err);
    }
  }

  /** 当前选择中的全部分组（忽略同时选中的普通节点与连线），按选择顺序去重返回。 */
  getGroupLockTargets(canvas: CanvasLike): CanvasNodeLike[] {
    const targets: CanvasNodeLike[] = [];
    const seen = new Set<string>();
    for (const el of canvas.selection) {
      if (!isNode(el) || seen.has(el.id)) continue;
      if (canvas.nodes.get(el.id) !== el || !isGroupNode(el)) continue;
      seen.add(el.id);
      targets.push(el);
    }
    return targets;
  }

  /** 工具栏、右键菜单与命令共用的批量按钮状态；没有选中分组时返回 null。 */
  getGroupLockAction(canvas: CanvasLike): ReturnType<typeof resolveGroupLockBatchState> {
    return resolveGroupLockBatchState(this.getGroupLockTargets(canvas));
  }

  isGroupLocked(group: CanvasNodeLike): boolean {
    return readGroupLock(group) !== null;
  }

  /**
   * 批量锁定/解锁当前选择中的全部分组：
   * - 只要还有未锁分组：分别为每个未锁分组记录其几何范围内的节点与留白，已锁分组不变；
   * - 全部目标已锁：移除全部目标的锁记录。
   * 选中的分组无论嵌套或重叠都全部参与；每个新锁独立记录自己的成员范围。
   * 锁定后成员可自由移动或缩放，边框会实时贴合全部成员；拖动分组时成员仍固定随行。
   */
  toggleGroupLock(canvas: CanvasLike): boolean {
    this.ensureAttached(canvas);
    if (!this.plugin.settings.enableGroupLock) return false;
    if (canvas.readonly) {
      new Notice('白板处于只读模式，无法修改分组锁定');
      return false;
    }
    const action = this.getGroupLockAction(canvas);
    if (!action) {
      new Notice('请先选中要锁定或解锁的分组');
      return false;
    }

    if (action.mode === 'unlock') {
      for (const group of action.targets) {
        writeGroupLock(group, null);
        this.groupLockPaddings.delete(group);
      }
      this.syncGroupLockDecorations(canvas);
      canvas.requestFrame();
      canvas.requestSave();
      new Notice(
        action.targets.length === 1
          ? '已解锁分组，可继续向内添加节点'
          : `已解锁 ${action.targets.length} 个分组，可继续向内添加节点`,
      );
      return true;
    }

    const state = this.states.get(canvas);
    let totalMembers = 0;
    for (const group of action.unlocked) {
      const box = group.getBBox?.() ?? {
        minX: group.x,
        minY: group.y,
        maxX: group.x + group.width,
        maxY: group.y + group.height,
      };
      let nativeContained: CanvasNodeLike[] = [];
      try {
        if (state?.origGetContainingNodes) {
          nativeContained = state.origGetContainingNodes(box) as CanvasNodeLike[];
        } else if (typeof canvas.getContainingNodes === 'function') {
          nativeContained = canvas.getContainingNodes(box);
        }
      } catch {
        nativeContained = [];
      }
      // 每个新锁都独立保存自己当前的几何成员；嵌套或部分重叠的分组可以各自包含同一节点，
      // 拖动其中任意一个时，其他锁定分组会通过动态贴合继续包住共享成员。
      const byId = new Map<string, CanvasNodeLike>();
      for (const node of nativeContained) {
        if (node === group || canvas.nodes.get(node.id) !== node) continue;
        byId.set(node.id, node);
      }
      const memberNodes = Array.from(byId.values());
      const members = memberNodes.map((node) => node.id);
      const padding = deriveGroupLockPadding(group, memberNodes, this.resolveGroupPadding());
      writeGroupLock(group, members, padding);
      this.groupLockPaddings.set(group, padding);
      totalMembers += members.length;
    }
    this.syncGroupLockDecorations(canvas);
    canvas.requestFrame();
    canvas.requestSave();
    if (action.targets.length === 1) {
      new Notice(`已锁定分组组合（${totalMembers} 个节点）`);
    } else if (action.locked.length > 0) {
      new Notice(
        `已锁定 ${action.unlocked.length} 个未锁分组（共 ${totalMembers} 个节点），其余 ${action.locked.length} 个已锁分组保持不变`,
      );
    } else {
      new Notice(`已锁定 ${action.unlocked.length} 个分组（共 ${totalMembers} 个节点）`);
    }
    return true;
  }

  getActiveCanvas(): CanvasLike | null {
    const view = this.plugin.app.workspace.getMostRecentLeaf()?.view as unknown as
      | CanvasViewLike
      | undefined;
    if (view && typeof view.getViewType === 'function' && view.getViewType() === 'canvas' && view.canvas) {
      return view.canvas;
    }
    return null;
  }

  /**
   * Esc 回到最新全局视野：按此刻画布上的全部节点重新适配窗口。
   * 每次触发都重新计算，所以后来新增或移动的节点也会纳入；不读取打开文件时的旧视口，
   * 只改变缩放和居中位置，不修改节点、连线、文字，也不写入或撤销白板内容。
   * 仅在画布没有任何选中项时接管：有选中项时返回 false，让原生 Esc 先取消选中；
   * 正在卡片、分组名或输入框里编辑时让原生 Esc 先退出编辑；搜索框打开时由搜索快捷键先消费；
   * 弹出菜单 / 对话框打开时也不触发。触发后不拦截原生 Esc。
   */
  handleEscOverviewShortcut(ev: KeyboardEvent): boolean {
    if (this.plugin.settings.enableEscOverview === false) return false;
    if (!isEscOverviewKeyEvent(ev)) return false;
    if (this.isEditableEventTarget(ev.target)) return false;
    const canvas = this.getActiveCanvas();
    if (!canvas || canvas.isDragging || canvas.isHoldingSpace) return false;
    const doc = canvas.wrapperEl?.ownerDocument || activeDocument;
    const active = doc.activeElement;
    if (!active) return false;
    // 画布空白处或刚退出编辑时焦点可能回到 body；侧栏按钮、其它输入框等聚焦时不接管。
    const focusOnBlankPage = active === doc.body || active === doc.documentElement;
    if (!focusOnBlankPage && active !== canvas.wrapperEl && !canvas.wrapperEl.contains(active)) {
      return false;
    }
    // 画布内嵌的 Markdown 编辑器在独立 iframe 中获得焦点；那里仍属于编辑状态，交给原生 Esc。
    if (active.tagName === 'IFRAME') return false;
    if (this.isCanvasEditing(canvas)) return false;
    // 原生 Esc 的第一优先级是取消选中：本次只交给原生处理，下一次没有选中项时再回到全局视野。
    if (canvas.selection.size > 0) return false;
    if (this.hasOpenOverlay(doc)) return false;
    try {
      return returnToCanvasOverview(canvas);
    } catch (err) {
      this.reportError(err);
      return false;
    }
  }

  /** 只要还有卡片保留原生编辑状态，就继续把 Esc 交给编辑器。 */
  private isCanvasEditing(canvas: CanvasLike): boolean {
    for (const node of canvas.nodes.values()) {
      if (node?.isEditing === true || node?.nodeEl?.classList.contains('is-editing')) return true;
    }
    return false;
  }

  /** 菜单、对话框、命令面板、自动补全或悬浮预览打开时，Esc 优先留给它们关闭。 */
  private hasOpenOverlay(doc: Document): boolean {
    const candidates = doc.querySelectorAll<HTMLElement>(
      '.menu, .modal-container, .prompt, .suggestion-container, .popover',
    );
    const view = doc.defaultView;
    for (const el of Array.from(candidates)) {
      if (el.classList.contains('is-collapsed')) continue;
      const style = view?.getComputedStyle(el);
      if (style && (style.display === 'none' || style.visibility === 'hidden')) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) return true;
    }
    return false;
  }

  /**
   * 白板搜索的全局快捷键：Ctrl/Cmd+F 打开并聚焦，F3 / Shift+F3 前后跳转。
   * 返回 true 表示事件已被搜索面板消费，调用方不再执行 Esc 聚焦退出/对齐键序。
   */
  handleSearchShortcut(ev: KeyboardEvent): boolean {
    if (!this.plugin.settings.enableCanvasSearch) return false;
    const canvas = this.getActiveCanvas();
    if (!canvas) return false;
    const search = this.states.get(canvas)?.search;
    if (!search) return false;
    const inPanel = search.containsTarget(ev.target);
    const editable = this.isEditableEventTarget(ev.target);
    const key = ev.key.toLowerCase();
    const mod = ev.ctrlKey || ev.metaKey;
    const consume = (): void => {
      ev.preventDefault();
      ev.stopPropagation();
      if (typeof ev.stopImmediatePropagation === 'function') ev.stopImmediatePropagation();
    };

    if (mod && !ev.altKey && !ev.shiftKey && key === 'f') {
      if (!inPanel && editable) return false;
      consume();
      search.showAndFocus();
      return true;
    }
    if (!search.isOpen()) return false;
    if (!inPanel && editable) return false;

    if (ev.key === 'F3' && !mod && !ev.altKey) {
      consume();
      if (ev.shiftKey) search.previous();
      else search.next();
      return true;
    }
    if (ev.key === 'Escape') {
      consume();
      search.hide();
      return true;
    }
    return false;
  }

  /**
   * Ctrl/Cmd+G 快速分组的 window 层兜底（视图级 scope 不可用时）：
   * 只在白板为活动视图、未编辑文字/输入时接管快捷键。
   * 返回 true 表示事件已消费（即使尚未选择内容，也由插件给出提示，不打开图谱）。
   */
  handleGroupShortcut(ev: KeyboardEvent): boolean {
    if (!this.plugin.settings.enableQuickGroup) return false;
    if (ev.defaultPrevented || ev.isComposing) return false;
    if (!(ev.ctrlKey || ev.metaKey) || ev.altKey || ev.shiftKey) return false;
    if (ev.key.toLowerCase() !== 'g') return false;
    const canvas = this.getActiveCanvas();
    if (!canvas) return false;
    if (this.isEditableEventTarget(ev.target)) return false;

    ev.preventDefault();
    ev.stopPropagation();
    if (typeof ev.stopImmediatePropagation === 'function') ev.stopImmediatePropagation();
    if (ev.repeat) return true;
    this.groupSelection(canvas);
    return true;
  }

  /* ----------------------------- 样式操作 ----------------------------- */

  applyNodeStylePatch(canvas: CanvasLike, nodes: CanvasNodeLike[], patch: NodeStylePatch): void {
    this.ensureAttached(canvas);
    if (canvas.readonly) {
      new Notice('白板处于只读模式，无法修改样式');
      return;
    }
    if (!this.plugin.settings.enableNodeStyles) return;
    const valid = nodes.filter((n) => canvas.nodes.has(n.id));
    if (!valid.length) return;
    setNodeStyle(valid, patch);
    // 应用正圆形时自动把非正方形节点调整为正方形（以原中心为基准）
    if (patch.shape === 'circle') {
      for (const node of valid) {
        if (isGroupNode(node)) continue;
        if (node.width === node.height) continue;
        const side = Math.max(node.width, node.height);
        const cx = node.x + node.width / 2;
        const cy = node.y + node.height / 2;
        if (typeof node.moveAndResize === 'function') {
          node.moveAndResize({
            x: Math.round(cx - side / 2),
            y: Math.round(cy - side / 2),
            width: side,
            height: side,
          });
        }
      }
    }
    canvas.requestSave();
  }

  applyEdgeStylePatch(canvas: CanvasLike, edges: CanvasEdgeLike[], patch: EdgeStylePatch): void {
    this.ensureAttached(canvas);
    if (canvas.readonly) {
      new Notice('白板处于只读模式，无法修改样式');
      return;
    }
    if (!this.plugin.settings.enableEdgeStyles) return;
    const valid = edges.filter((e) => canvas.edges.has(e.id));
    if (!valid.length) return;
    setEdgeStyle(valid, patch);
    canvas.requestSave();
  }

  /**
   * 批量修改当前白板全部连线的实际颜色。color 为 null 时清除颜色、恢复原生默认色。
   * 所有连线改完后只保存一次，让整批改动成为可一次撤销的原生历史步骤。
   */
  recolorAllEdges(
    canvas: CanvasLike,
    color: string | null,
  ): {
    total: number;
    changed: number;
    failed: number;
    color: string;
    applied: boolean;
    readonly: boolean;
  } {
    this.ensureAttached(canvas);
    const total = canvas.edges.size;
    const nextColor = color === null ? '' : normalizeHexColor(color);
    if (color !== null && !nextColor) {
      return { total, changed: 0, failed: 0, color: '', applied: false, readonly: canvas.readonly };
    }
    if (canvas.readonly) {
      return { total, changed: 0, failed: 0, color: nextColor, applied: false, readonly: true };
    }
    let changed = 0;
    let failed = 0;
    for (const edge of canvas.edges.values()) {
      const current = typeof edge.color === 'string' ? edge.color : '';
      if (current === nextColor) continue;
      try {
        if (typeof edge.setColor === 'function') {
          edge.setColor(nextColor);
        } else {
          edge.color = nextColor;
          edge.render();
        }
        changed++;
      } catch (err) {
        failed++;
        this.reportError(err);
      }
    }
    if (changed > 0) {
      canvas.requestFrame();
      canvas.requestSave();
    }
    return {
      total,
      changed,
      failed,
      color: nextColor,
      applied: failed === 0 || changed > 0,
      readonly: false,
    };
  }

  clearStyles(canvas: CanvasLike): void {
    this.ensureAttached(canvas);
    if (canvas.readonly) {
      new Notice('白板处于只读模式，无法修改样式');
      return;
    }
    const nodes = this.selectedNodes(canvas);
    const edges = this.selectedEdges(canvas);
    if (!nodes.length && !edges.length) return;
    clearNodeEnhancerStyle(nodes);
    clearEdgeEnhancerStyle(edges);
    this.refreshCanvas(canvas);
    canvas.requestSave();
    new Notice('已重置所选元素的增强样式');
  }

  /* ------------------------ 拆分 / 合并节点 ------------------------ */

  private getDefaultTextNodeSize(canvas: CanvasLike): TextNodeSize {
    const configured = canvas.config?.defaultTextNodeDimensions;
    const width =
      typeof configured?.width === 'number' && configured.width > 0
        ? configured.width
        : FALLBACK_TEXT_NODE_WIDTH;
    const height =
      typeof configured?.height === 'number' && configured.height > 0
        ? configured.height
        : FALLBACK_TEXT_NODE_HEIGHT;
    return { width, height };
  }

  /**
   * 文本节点的内边距和边框不随内容变化。优先从当前节点实测，主题/版本变化时也不易失效。
   */
  private getTextHorizontalChrome(node: CanvasNodeLike): number {
    const sizer = node.nodeEl?.querySelector<HTMLElement>('.markdown-preview-sizer');
    const innerWidth = sizer?.scrollWidth ?? 0;
    if (node.width > 0 && innerWidth > 0) {
      const chrome = node.width - innerWidth;
      if (chrome >= 0 && chrome <= 100) return chrome;
    }
    return FALLBACK_TEXT_NODE_HORIZONTAL_CHROME;
  }

  /**
   * 用 Canvas 文本节点实际渲染字体测量单行自然宽度。
   * 测量元素挂在文档 body（画布变换之外），缩放画布不会影响结果。
   */
  private measureMaxLineWidth(node: CanvasNodeLike, text: string): number {
    const preview = node.nodeEl?.querySelector<HTMLElement>('.markdown-preview-view');
    const doc = node.nodeEl?.ownerDocument ?? activeDocument;
    const win = doc.defaultView;
    if (!preview || !win || !doc.body) return 0;
    const style = win.getComputedStyle(preview);
    const probe = doc.body.createSpan({ cls: 'ce-text-measure-probe' });
    probe.style.font = style.font;
    probe.style.fontFamily = style.fontFamily;
    probe.style.fontSize = style.fontSize;
    probe.style.fontWeight = style.fontWeight;
    probe.style.fontStyle = style.fontStyle;
    probe.style.lineHeight = style.lineHeight;
    probe.style.letterSpacing = style.letterSpacing;
    try {
      let widest = 0;
      for (const line of normalizeLineEndings(text).split('\n')) {
        probe.textContent = line.length ? line : ' ';
        widest = Math.max(widest, probe.getBoundingClientRect().width);
      }
      return widest;
    } finally {
      probe.remove();
    }
  }

  private readRenderedContentHeight(node: CanvasNodeLike): number {
    const sizer = node.nodeEl?.querySelector<HTMLElement>('.markdown-preview-sizer');
    const height = sizer?.scrollHeight ?? 0;
    return Number.isFinite(height) && height > 0 ? height : 0;
  }

  /** DOM 不可用时的保守回退：按全角约 16px、半角约 8px 估算换行行数。 */
  private estimateContentHeight(text: string, width: number, horizontalChrome: number): number {
    const innerWidth = Math.max(1, width - horizontalChrome);
    let total = 0;
    for (const line of normalizeLineEndings(text).split('\n')) {
      if (!line.trim()) {
        total += TEXT_LINE_HEIGHT_FALLBACK * 0.67;
        continue;
      }
      let estimatedWidth = 0;
      for (const char of Array.from(line)) {
        estimatedWidth += (char.codePointAt(0) ?? 0) > 0xff ? 16 : 8;
      }
      const rows = Math.max(1, Math.ceil(estimatedWidth / innerWidth));
      total += rows * TEXT_LINE_HEIGHT_FALLBACK;
    }
    return Math.ceil(total);
  }

  private async waitForLayoutFrame(node: CanvasNodeLike): Promise<void> {
    const win = node.nodeEl?.ownerDocument?.defaultView ?? window;
    await new Promise<void>((resolve) => {
      let finished = false;
      let frames = 0;
      const finish = (): void => {
        if (finished) return;
        finished = true;
        resolve();
      };
      const tick = (): void => {
        if (finished) return;
        frames++;
        if (frames >= 2) finish();
        else win.requestAnimationFrame(tick);
      };
      try {
        // 修改已有节点的文本/宽度后，Obsidian 第一帧可能仍处于排版过渡态。
        // 等两个动画帧可读到稳定的自然高度（新节点同样适用）。
        win.requestAnimationFrame(tick);
      } catch {
        /* 使用下方定时器回退 */
      }
      win.setTimeout(finish, 200);
    });
  }

  /**
   * 创建原生文本节点但不单独入历史，不进入编辑；复制原节点的颜色和扩展样式。
   * 调用方在整批节点完成尺寸计算后统一 requestSave，形成一次可撤销的操作。
   */
  private createTextFragment(
    canvas: CanvasLike,
    rect: { x: number; y: number; width: number; height: number },
    text: string,
    templateData: CanvasRecord,
  ): CanvasNodeLike {
    if (typeof canvas.createTextNode !== 'function') {
      throw new Error('Canvas.createTextNode is unavailable');
    }
    const node = canvas.createTextNode({
      pos: { x: rect.x, y: rect.y },
      size: { width: rect.width, height: rect.height },
      text,
      save: false,
      focus: false,
    });

    const reserved = new Set(['id', 'type', 'text', 'x', 'y', 'width', 'height', 'color']);
    const extras: CanvasRecord = {};
    for (const [key, value] of Object.entries(templateData)) {
      if (!reserved.has(key)) extras[key] = value;
    }
    node.unknownData = { ...(node.unknownData ?? {}), ...extras };
    if (typeof templateData.color === 'string' && templateData.color) {
      node.color = templateData.color;
    }

    node.attach?.();
    node.render();
    return node;
  }

  /**
   * 拆分选中的单个文本节点。
   * 原节点直接作为第一个片段（保留自身 id、颜色、样式和以它为端点的连线），
   * 其余片段用原生 createTextNode 创建，随后依次向下排列。
   * 不创建任何分组。
   */
  async splitNode(canvas: CanvasLike, mode: SplitMode): Promise<boolean> {
    this.ensureAttached(canvas);
    if (!this.plugin.settings.enableSplitNode) return false;
    if (canvas.readonly) {
      new Notice('白板处于只读模式，无法拆分节点');
      return false;
    }
    const source = this.getSplitTarget(canvas);
    if (!source) {
      new Notice('请先选中一个要拆分的文本节点');
      return false;
    }

    const originalText = typeof source.text === 'string' ? source.text : '';
    const pieces = splitText(originalText, mode);
    if (pieces.length < 2) {
      new Notice(SPLIT_EMPTY_MESSAGES[mode]);
      return false;
    }
    if (
      typeof canvas.createTextNode !== 'function' ||
      typeof canvas.removeNode !== 'function' ||
      typeof source.moveAndResize !== 'function' ||
      typeof source.setText !== 'function'
    ) {
      new Notice('当前 Obsidian 版本不支持拆分节点');
      return false;
    }

    const defaults = this.getDefaultTextNodeSize(canvas);
    const originalRect = {
      x: source.x,
      y: source.y,
      width: source.width,
      height: source.height,
    };
    const templateData = source.getData();
    const horizontalChrome = this.getTextHorizontalChrome(source);
    const widths = pieces.map((piece) => {
      const needed = Math.ceil(this.measureMaxLineWidth(source, piece) + horizontalChrome);
      const fitted = Math.max(
        defaults.width,
        Math.min(originalRect.width, needed || defaults.width),
      );
      return Math.round(fitted);
    });

    const created: CanvasNodeLike[] = [];
    try {
      source.setText(pieces[0]);
      source.moveAndResize({
        x: originalRect.x,
        y: originalRect.y,
        width: widths[0],
        height: defaults.height,
      });
      let provisionalY = originalRect.y + defaults.height;
      for (let index = 1; index < pieces.length; index++) {
        const fragment = this.createTextFragment(
          canvas,
          {
            x: originalRect.x,
            y: provisionalY,
            width: widths[index],
            height: defaults.height,
          },
          pieces[index],
          templateData,
        );
        created.push(fragment);
        provisionalY += defaults.height;
      }

      // 等一帧让 Obsidian 用最终宽度完成文本排版，再读取自然内容高度。
      await this.waitForLayoutFrame(source);
      const fragments = [source, ...created];
      const heights = fragments.map((node, index) => {
        const naturalHeight =
          this.readRenderedContentHeight(node) ||
          this.estimateContentHeight(pieces[index], widths[index], horizontalChrome);
        const compact =
          Math.floor((naturalHeight + SPLIT_VERTICAL_CHROME) / SPLIT_HEIGHT_ROUNDING) *
          SPLIT_HEIGHT_ROUNDING;
        return Math.max(defaults.height, compact);
      });

      let y = originalRect.y;
      fragments.forEach((node, index) => {
        node.moveAndResize?.({
          x: originalRect.x,
          y,
          width: widths[index],
          height: heights[index],
        });
        y += heights[index];
      });

      canvas.updateSelection(() => {
        for (const node of created) canvas.selection.add(node);
      });
      canvas.requestSave();
      canvas.requestFrame();
      new Notice(`已按${SPLIT_MODE_LABELS[mode]}拆分为 ${pieces.length} 个节点`);
      return true;
    } catch (err) {
      for (const node of created.reverse()) {
        try {
          if (canvas.nodes.get(node.id) === node) canvas.removeNode?.(node);
        } catch {
          /* 清理失败时继续还原原节点 */
        }
      }
      try {
        source.setText?.(originalText);
        source.moveAndResize?.(originalRect);
        source.render();
        canvas.requestFrame();
      } catch {
        /* ignore */
      }
      this.reportError(err);
      new Notice('拆分节点失败，请查看控制台');
      return false;
    }
  }

  /**
   * 合并选中的多个文本节点。最上方的节点直接扩展为合并结果（保留颜色、样式与选中状态），
   * 其余被选节点合并完成后移除。宽度取参与节点中的最大宽度，不小于原生默认宽度。
   */
  async mergeNodes(canvas: CanvasLike, mode: MergeMode): Promise<boolean> {
    this.ensureAttached(canvas);
    if (!this.plugin.settings.enableMergeNode) return false;
    if (canvas.readonly) {
      new Notice('白板处于只读模式，无法合并节点');
      return false;
    }
    const targets = sortNodesForMerge(this.getMergeTargets(canvas));
    if (targets.length < 2) {
      new Notice('请先选中至少两个文本节点');
      return false;
    }
    const kept = targets[0];
    if (
      typeof canvas.removeNode !== 'function' ||
      typeof kept.moveAndResize !== 'function' ||
      typeof kept.setText !== 'function'
    ) {
      new Notice('当前 Obsidian 版本不支持合并节点');
      return false;
    }

    const defaults = this.getDefaultTextNodeSize(canvas);
    const original = {
      text: typeof kept.text === 'string' ? kept.text : '',
      x: kept.x,
      y: kept.y,
      width: kept.width,
      height: kept.height,
    };
    const mergedText = mergeTexts(
      targets.map((node) => (typeof node.text === 'string' ? node.text : '')),
      mode,
    );
    const width = Math.max(
      defaults.width,
      ...targets.map((node) => Math.round(Number(node.width) || 0)),
    );
    const horizontalChrome = this.getTextHorizontalChrome(kept);

    try {
      kept.setText(mergedText);
      kept.moveAndResize({
        x: original.x,
        y: original.y,
        width,
        height: defaults.height,
      });
      await this.waitForLayoutFrame(kept);
      const naturalHeight =
        this.readRenderedContentHeight(kept) ||
        this.estimateContentHeight(mergedText, width, horizontalChrome);
      const height = Math.max(
        defaults.height,
        Math.ceil(naturalHeight + MERGE_VERTICAL_CHROME),
      );
      kept.moveAndResize({ x: original.x, y: original.y, width, height });

      for (const node of targets.slice(1)) {
        if (canvas.nodes.get(node.id) === node) canvas.removeNode(node);
      }
      canvas.updateSelection(() => {
        canvas.selection.add(kept);
      });
      canvas.requestSave();
      canvas.requestFrame();
      new Notice(`已合并 ${targets.length} 个节点（${mode === 'tight' ? '贴着合' : '隔着合'}）`);
      return true;
    } catch (err) {
      try {
        kept.setText?.(original.text);
        kept.moveAndResize?.({
          x: original.x,
          y: original.y,
          width: original.width,
          height: original.height,
        });
        kept.render();
        canvas.requestFrame();
      } catch {
        /* ignore */
      }
      this.reportError(err);
      new Notice('合并节点失败，请查看控制台');
      return false;
    }
  }

  /* ----------------------------- 交互操作 ----------------------------- */

  /**
   * 取所选内容包围盒的并集，四周留出当前分组留白（自定义开启时取设置值，
   * 否则为插件默认 40px），再交给原生 createGroupNode；开启自定义留白时，
   * 原生右键菜单的手动「创建分组」也经包装器改成同一留白值。
   * 默认忽略误选的连线：选区里只要有节点，分组范围就只由节点决定。
   * 原生方法负责生成 id、置底、保存/撤销历史、选中新分组并聚焦标签以直接命名。
   */
  groupSelection(canvas: CanvasLike): boolean {
    this.ensureAttached(canvas);
    if (canvas.readonly) {
      new Notice('白板处于只读模式，无法创建分组');
      return false;
    }
    const selection = Array.from(canvas.selection);
    if (!selection.length) {
      new Notice('请先选择要分组的节点');
      return false;
    }
    if (typeof canvas.createGroupNode !== 'function') {
      new Notice('当前 Obsidian 版本不支持创建分组');
      return false;
    }
    const rect = this.measureGroupSelectionRect(canvas, this.resolveGroupPadding());
    if (!rect) {
      new Notice('所选内容无法创建分组');
      return false;
    }
    try {
      const options = { pos: rect, size: rect };
      this.pluginGroupOptions.add(options);
      const group = canvas.createGroupNode(options);
      if (!group) {
        new Notice('创建分组失败');
        return false;
      }
      return true;
    } catch (err) {
      this.reportError(err);
      new Notice('创建分组失败，请查看控制台');
      return false;
    }
  }

  reverseEdges(canvas: CanvasLike): void {
    this.ensureAttached(canvas);
    if (canvas.readonly) {
      new Notice('白板处于只读模式，无法修改边');
      return;
    }
    const edges = this.selectedEdges(canvas);
    if (!edges.length) {
      new Notice('请先选择一条或多条边');
      return;
    }
    for (const edge of edges) {
      const from = edge.from;
      const to = edge.to;
      // 交换两端节点与连接边，同时保留 fromEnd / toEnd（这样箭头会镜像到另一端）
      const data = edge.getData();
      edge.setData({
        ...data,
        fromNode: to.node.id,
        fromSide: to.side,
        toNode: from.node.id,
        toSide: from.side,
      });
      this.applyEdge(edge);
    }
    canvas.requestFrame();
    canvas.requestSave();
    new Notice(`已翻转 ${edges.length} 条边的方向`);
  }

  selectConnectedNodes(canvas: CanvasLike): void {
    this.ensureAttached(canvas);
    const selection = canvas.selection;
    const startNodes = new Set<CanvasNodeLike>();
    const selNodes = this.selectedNodes(canvas);
    if (selNodes.length) {
      for (const n of selNodes) startNodes.add(n);
    } else {
      for (const e of this.selectedEdges(canvas)) {
        startNodes.add(e.from.node);
        startNodes.add(e.to.node);
      }
    }
    if (!startNodes.size) {
      new Notice('请先选择节点或边');
      return;
    }
    const additions = new Set<CanvasNodeLike>();
    for (const edge of canvas.edges.values()) {
      const from = edge.from.node;
      const to = edge.to.node;
      if (startNodes.has(from) && !selection.has(to)) additions.add(to);
      if (startNodes.has(to) && !selection.has(from)) additions.add(from);
    }
    if (!additions.size) {
      new Notice('没有其他相连节点');
      return;
    }
    canvas.updateSelection(() => {
      for (const node of additions) selection.add(node);
    });
    new Notice(`已添加 ${additions.size} 个相连节点`);
  }

  tidySelection(canvas: CanvasLike): void {
    this.ensureAttached(canvas);
    if (canvas.readonly) {
      new Notice('白板处于只读模式，无法移动节点');
      return;
    }
    const allSelected = this.selectedNodes(canvas);
    const nodes = allSelected.filter((n) => !isGroupNode(n));
    if (nodes.length < 2) {
      new Notice('请选择至少两个非分组节点');
      return;
    }
    const settings = this.plugin.settings;
    const gap = Math.max(0, settings.tidyGap);
    const colsAuto = Math.ceil(Math.sqrt(nodes.length));
    const cols =
      settings.tidyColumns > 0 ? Math.min(settings.tidyColumns, nodes.length) : colsAuto;

    const minX = Math.min(...nodes.map((n) => n.x));
    const minY = Math.min(...nodes.map((n) => n.y));
    const cellW = Math.max(...nodes.map((n) => n.width));
    const cellH = Math.max(...nodes.map((n) => n.height));
    const sorted = [...nodes].sort((a, b) => a.y - b.y || a.x - b.x);

    sorted.forEach((node, index) => {
      const col = index % cols;
      const row = Math.floor(index / cols);
      const x = Math.round(minX + col * (cellW + gap));
      const y = Math.round(minY + row * (cellH + gap));
      if (node.x !== x || node.y !== y) node.moveTo({ x, y });
    });
    canvas.requestSave();
    new Notice(`已按 ${cols} 列网格排列 ${nodes.length} 个节点`);
  }
}
