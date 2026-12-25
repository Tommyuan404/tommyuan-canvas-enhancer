import { Notice } from 'obsidian';
import type CanvasEnhancerPlugin from '../main';
import { CanvasLike, CanvasNodeLike, isEdge, isGroupNode, isNode } from '../types';
import { expandExportSelection } from './group-export-selection';
import {
  HD_EXPORT_AUTO_TILE_PANEL_BUDGET,
  HD_EXPORT_AUTO_TILE_PIXEL_BUDGET,
  HD_EXPORT_AUTO_TILE_SCALES,
  HD_EXPORT_MAX_PIXELS,
  HD_EXPORT_MAX_SIDE,
  HD_EXPORT_MAX_UPSCALE,
  HD_EXPORT_PADDING,
  chooseAutoSinglePlan,
  chooseHighResExportPlan,
  normalizeHdExportQuality,
  planHdExport,
  type HdExportQuality,
  type HighResExportPlan,
  type HighResRegion,
} from './high-res-export-plan';

// 保留原有导出入口，方便设置页、命令或外部脚本继续引用这些常量。
export {
  HD_EXPORT_AUTO_TILE_PANEL_BUDGET,
  HD_EXPORT_AUTO_TILE_PIXEL_BUDGET,
  HD_EXPORT_AUTO_TILE_SCALES,
  HD_EXPORT_MAX_PIXELS,
  HD_EXPORT_MAX_SIDE,
  HD_EXPORT_MAX_UPSCALE,
  HD_EXPORT_PADDING,
  chooseAutoSinglePlan,
  chooseHighResExportPlan,
  normalizeHdExportQuality,
};
export type { HdExportQuality, HighResExportPlan, HighResRegion };

export interface HighResExportResult {
  mode: 'single' | 'tiled';
  /** 单张时为 PNG 的路径；分幅时为输出文件夹。 */
  path: string;
  /** 单张为实际像素；分幅时为把细节倍率套到整个选区后的理论像素。 */
  width: number;
  height: number;
  scale: number;
  tiles: number;
  files: string[];
  directory?: string;
  overview?: { file: string; width: number; height: number; scale: number; tiles: number };
  panels?: Array<{
    file: string;
    region: HighResRegion;
    width: number;
    height: number;
    scale: number;
    tiles: number;
  }>;
}

export interface ResolvedExportFolder {
  relative: string;
  absolutePath: string;
}

interface FsPromisesLike {
  writeFile(path: string, data: Uint8Array): Promise<void>;
  mkdir(path: string, options: { recursive: boolean }): Promise<string | undefined>;
  stat(path: string): Promise<{ isDirectory(): boolean }>;
  rm?(path: string, options?: { recursive?: boolean; force?: boolean }): Promise<void>;
}

interface NodeFsLike {
  existsSync?(path: string): boolean;
  promises?: FsPromisesLike;
}

interface WebContentsLike {
  capturePage(rect: { x: number; y: number; width: number; height: number }): Promise<{
    toPNG(): Uint8Array;
  }>;
  getZoomLevel?(): number;
}

interface SaveDialogResult {
  canceled?: boolean;
  filePath?: string;
}

interface OpenDialogResult {
  canceled?: boolean;
  filePaths?: string[];
}

interface ElectronDialogLike {
  showSaveDialog(options: Record<string, unknown>): Promise<SaveDialogResult>;
  showOpenDialog?(options: Record<string, unknown>): Promise<OpenDialogResult>;
}

interface ElectronRemoteLike {
  getCurrentWebContents?(): WebContentsLike | null | undefined;
  dialog?: ElectronDialogLike;
  shell?: { showItemInFolder?(path: string): void };
}

interface ElectronWindow {
  electron?: { remote?: ElectronRemoteLike };
  require?(moduleName: string): unknown;
  nextFrame?(): void | Promise<void>;
  requestIdleCallback?(callback: () => void, options?: { timeout: number }): number;
  requestAnimationFrame?(callback: FrameRequestCallback): number;
  devicePixelRatio: number;
}

interface VaultWithBasePath {
  adapter?: { getBasePath?(): string };
}

class ExportCancelledError extends Error {
  constructor() {
    super('已取消超清导出');
    this.name = 'ExportCancelledError';
  }
}

function vaultBasePath(vault: unknown): string {
  const adapter = (vault as VaultWithBasePath | null | undefined)?.adapter;
  return typeof adapter?.getBasePath === 'function' ? adapter.getBasePath() : '';
}

/** 规范化设置中填写的仓库内相对文件夹：反斜杠转正斜杠，去掉首尾及重复斜杠。 */
export function normalizeExportFolder(value: unknown): string {
  const raw =
    typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean'
      ? String(value)
      : '';
  return raw
    .trim()
    .replace(/\\/g, '/')
    .replace(/\/+/g, '/')
    .replace(/^\/+|\/+$/g, '');
}

export function resolveVaultExportFolder(
  vaultBasePath: string,
  configuredFolder: string,
):
  | ({ ok: true } & ResolvedExportFolder)
  | { ok: false; error: string } {
  const relative = normalizeExportFolder(configuredFolder);
  if (/^[A-Za-z]:/.test(relative) || relative.includes(':')) {
    return {
      ok: false,
      error: '高清导出文件夹请填写当前 Obsidian 仓库内的相对路径，不要填写 C:\\ 等绝对路径。',
    };
  }
  if (relative.split('/').some((part) => part === '..' || part === '.')) {
    return { ok: false, error: '高清导出文件夹不能包含 "." 或 ".." 路径片段。' };
  }
  const base = String(vaultBasePath || '').replace(/[\\/]+$/, '');
  if (!relative || !base) {
    return { ok: false, error: '当前 Obsidian 仓库没有可用的本地文件夹。' };
  }
  const separator = base.includes('\\') ? '\\' : '/';
  return {
    ok: true,
    relative,
    absolutePath: `${base}${separator}${relative.split('/').join(separator)}`,
  };
}

export function boundsOfSelectedNodes(nodes: CanvasNodeLike[]): HighResRegion | null {
  if (!nodes.length) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const node of nodes) {
    if (![node.x, node.y, node.width, node.height].every(Number.isFinite)) continue;
    minX = Math.min(minX, node.x);
    minY = Math.min(minY, node.y);
    maxX = Math.max(maxX, node.x + node.width);
    maxY = Math.max(maxY, node.y + node.height);
  }
  if (!Number.isFinite(minX)) return null;
  return {
    x: Math.floor(minX - HD_EXPORT_PADDING),
    y: Math.floor(minY - HD_EXPORT_PADDING),
    width: Math.ceil(maxX - minX + HD_EXPORT_PADDING * 2),
    height: Math.ceil(maxY - minY + HD_EXPORT_PADDING * 2),
  };
}

function nextFrame(win: ElectronWindow): Promise<void> {
  try {
    if (typeof win.nextFrame === 'function') return Promise.resolve(win.nextFrame());
  } catch {
    /* fall through */
  }
  return new Promise((resolve) => {
    if (typeof win.requestAnimationFrame === 'function') {
      win.requestAnimationFrame(() => resolve());
    } else {
      window.requestAnimationFrame(() => resolve());
    }
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function idle(win: ElectronWindow): Promise<void> {
  return new Promise((resolve) => {
    if (typeof win.requestIdleCallback === 'function') {
      win.requestIdleCallback(() => resolve(), { timeout: 100 });
    } else {
      window.setTimeout(resolve, 0);
    }
  });
}

function canvasBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('无法编码 PNG 图片，可能是图片过大导致内存不足'));
    }, 'image/png');
  });
}

function splitFilePath(filePath: string): { parent: string; name: string } {
  const normalized = String(filePath || '').replace(/[\\/]+$/, '');
  const index = Math.max(normalized.lastIndexOf('\\'), normalized.lastIndexOf('/'));
  if (index < 0) return { parent: '', name: normalized };
  return {
    parent: normalized.slice(0, index + 1),
    name: normalized.slice(index + 1),
  };
}

function joinPath(parent: string, name: string): string {
  const separator = parent.includes('\\') || !parent.includes('/') && /^[A-Za-z]:/.test(parent) ? '\\' : '/';
  if (!parent) return name;
  return /[\\/]$/.test(parent) ? `${parent}${name}` : `${parent}${separator}${name}`;
}

function defaultSavePath(canvas: CanvasLike, vault: unknown, fileName: string): string {
  const file = canvas.view?.file;
  const base = vaultBasePath(vault);
  if (base && file?.path) {
    const root = String(base).replace(/[\\/]+$/, '');
    const separator = root.includes('\\') ? '\\' : '/';
    const parts = String(file.path).split(/[\\/]/);
    parts.pop();
    const directory = parts.join(separator);
    return `${root}${separator}${directory ? `${directory}${separator}` : ''}${fileName}`;
  }
  return fileName;
}

function exportFileBaseName(canvas: CanvasLike): string {
  const file = canvas.view?.file;
  const raw = String(file?.basename || file?.name || '').replace(/\.canvas$/i, '');
  return raw.replace(/[\\/:*?"<>|]/g, '_').trim() || '白板';
}

/**
 * 按模板生成不含扩展名的文件名。时间占位符使用导出时的本地时间。
 * 未识别的占位符原样保留；Windows 不允许的字符替换为下划线。
 */
export function renderExportFileStem(
  template: string,
  date: Date,
  canvasName: string,
): string {
  const fallback = `${canvasName || '白板'}-高清`;
  let text = String(template ?? '').trim() || fallback;
  const pad = (value: number, length = 2) => String(value).padStart(length, '0');
  const stamp = `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
  const tokens: Record<string, string> = {
    yyyyMMddHHmmss: stamp,
    yyyy: String(date.getFullYear()),
    MM: pad(date.getMonth() + 1),
    dd: pad(date.getDate()),
    HH: pad(date.getHours()),
    mm: pad(date.getMinutes()),
    ss: pad(date.getSeconds()),
    name: canvasName || '白板',
  };
  text = text.replace(/\{([^{}]+)\}/g, (whole, inner: string) => {
    const expanded = inner.replace(/yyyyMMddHHmmss|yyyy|MM|dd|HH|mm|ss|name/g, (key) => tokens[key]);
    const leftover = inner.replace(/yyyyMMddHHmmss|yyyy|MM|dd|HH|mm|ss|name/g, '');
    // 含未知英文单词的 {...} 视为普通文字，不部分替换。
    return /[A-Za-z]/.test(leftover) ? whole : expanded;
  });
  text = text.replace(/\.png$/i, '');
  text = text.replace(/[\\/:*?"<>|]/g, '_');
  text = Array.from(text, (ch) => (ch.charCodeAt(0) <= 31 ? '_' : ch)).join('');
  text = text.trim().replace(/[. ]+$/g, '');
  return text || fallback;
}

function availableExportPath(
  folder: string,
  fileStem: string,
  nodeFs: NodeFsLike,
): string {
  const separator = folder.includes('\\') ? '\\' : '/';
  for (let index = 1; index <= 9999; index++) {
    const suffix = index === 1 ? '' : `-${index}`;
    const candidate = `${folder}${separator}${fileStem}${suffix}.png`;
    let exists = false;
    try {
      exists = !!nodeFs.existsSync?.(candidate);
    } catch {
      exists = false;
    }
    if (!exists) return candidate;
  }
  throw new Error('目标文件夹中同名的高清图片过多，请清理后再导出');
}

function availableExportDirectory(parent: string, folderName: string, nodeFs: NodeFsLike): string {
  for (let index = 1; index <= 9999; index++) {
    const suffix = index === 1 ? '' : `-${index}`;
    const candidate = joinPath(parent, `${folderName}${suffix}`);
    let exists = false;
    try {
      exists = !!nodeFs.existsSync?.(candidate);
    } catch {
      exists = false;
    }
    if (!exists) return candidate;
  }
  throw new Error('目标文件夹中同名的超清分幅过多，请清理后再导出');
}

function scaleLabel(scale: number): string {
  return `${Number((scale * 100).toFixed(1))}%`;
}

interface RenderJob {
  kind: 'single' | 'overview' | 'detail';
  plan: HighResExportPlan;
  filePath: string;
  renderedTiles?: number;
}

/**
 * 超清导出器。
 *
 * - 单张：在 16384 单边、约 1.34 亿像素的安全预算内自动追求最高倍率，最高 400%。
 * - 超大选区：不再抛「所选范围太大」。按内容自适应分幅，每幅都按高倍率原生渲染，
 *   并另存一张完整全景；逐幅编码、逐幅写入磁盘，内存只占用当前一幅。
 */
export class HighResExporter {
  private busy = false;

  constructor(private plugin: CanvasEnhancerPlugin) {}

  async exportSelection(
    canvas: CanvasLike,
    savePath?: string,
    qualityOverride?: HdExportQuality,
  ): Promise<HighResExportResult | null> {
    if (this.busy) {
      new Notice('已有超清导出正在进行，请稍候');
      return null;
    }
    this.busy = true;
    let progress: Notice | null = null;
    let cancelRequested = false;
    let cancelButton: HTMLButtonElement | null = null;
    let createdDirectory = '';
    let createdSingleFile = '';
    let nodeFs: NodeFsLike | undefined;

    try {
      const wrapper = canvas.wrapperEl as HTMLDivElement & {
        win?: ElectronWindow;
        doc?: Document;
      };
      const win: ElectronWindow = wrapper.win || window;
      const doc: Document = wrapper.doc || activeDocument;
      const remote =
        win.electron?.remote || (window as unknown as ElectronWindow).electron?.remote;
      const webContents = remote?.getCurrentWebContents?.();
      nodeFs = (
        (window as unknown as ElectronWindow).require?.('original-fs') ||
        win.require?.('original-fs')
      ) as NodeFsLike | undefined;
      if (!remote?.dialog?.showSaveDialog || !webContents?.capturePage) {
        new Notice('超清导出仅支持桌面版 Obsidian');
        return null;
      }
      if (!nodeFs?.promises?.writeFile) {
        new Notice('当前环境无法写入本地文件，超清导出不可用');
        return null;
      }

      const selectedNodes = Array.from(canvas.selection).filter(isNode);
      if (!selectedNodes.length) {
        new Notice('请先选中要超清导出的节点（卡片）');
        return null;
      }
      // 原生点选分组时 selection 里通常只有分组节点本身。导出必须把分组内的
      // 成员一起带入，否则下面隐藏“未选中节点”时会把子卡片全部藏掉，只剩空框。
      const exportNodes = expandExportSelection(
        canvas.nodes.values(),
        selectedNodes,
        (node) => isGroupNode(node) || node.getData?.().type === 'group',
      );
      if (!exportNodes.length) {
        new Notice('所选节点没有可导出的有效范围');
        return null;
      }
      const region = boundsOfSelectedNodes(exportNodes);
      if (!region) {
        new Notice('所选节点没有可导出的有效范围');
        return null;
      }

      let windowZoom = 0;
      try {
        windowZoom = Number(webContents.getZoomLevel?.()) || 0;
      } catch {
        windowZoom = 0;
      }
      const zoomFactor = Math.pow(1.2, windowZoom);
      const devicePixelRatio = Number(win.devicePixelRatio) || 1;
      const ratio = Math.round((devicePixelRatio / zoomFactor) * 1e5) / 1e5;
      const quality =
        qualityOverride !== undefined
          ? normalizeHdExportQuality(qualityOverride)
          : normalizeHdExportQuality(this.plugin.settings.hdExportQuality);
      const selectionPlan = planHdExport(region, exportNodes, quality, ratio);
      if (!selectionPlan) {
        new Notice('所选节点没有可导出的有效范围');
        return null;
      }

      const fileStem = renderExportFileStem(
        this.plugin.settings.hdExportFileName,
        new Date(),
        exportFileBaseName(canvas),
      );
      const fileName = `${fileStem}.png`;
      const configuredFolder = normalizeExportFolder(this.plugin.settings.hdExportFolder);
      let outputPath: string | undefined = savePath;
      let directory = '';

      if (selectionPlan.mode === 'single') {
        if (!outputPath) {
          if (configuredFolder) {
            const basePath = vaultBasePath(this.plugin.app.vault);
            const resolved = resolveVaultExportFolder(basePath, configuredFolder);
            if (!resolved.ok) throw new Error(resolved.error);
            let exists = false;
            try {
              exists = !!nodeFs.existsSync?.(resolved.absolutePath);
            } catch {
              exists = false;
            }
            if (!exists) {
              await nodeFs.promises.mkdir(resolved.absolutePath, { recursive: true });
            } else {
              const stat = await nodeFs.promises.stat(resolved.absolutePath);
              if (!stat.isDirectory()) {
                throw new Error(`设置的高清导出路径不是文件夹：${resolved.relative}`);
              }
            }
            outputPath = availableExportPath(resolved.absolutePath, fileStem, nodeFs);
            createdSingleFile = outputPath;
          } else {
            const dialogResult = await remote.dialog.showSaveDialog({
              title: '超清导出所选节点为 PNG',
              defaultPath: defaultSavePath(canvas, this.plugin.app.vault, fileName),
              filters: [{ name: 'PNG 图片', extensions: ['png'] }],
              properties: ['showOverwriteConfirmation'],
            });
            if (dialogResult.canceled || !dialogResult.filePath) return null;
            outputPath = dialogResult.filePath;
          }
        }
        if (!/\.png$/i.test(outputPath)) outputPath += '.png';
      } else {
        // 分幅导出：在目标位置新建一个专属文件夹，绝不覆盖旧图，也不污染同级文件。
        if (outputPath) {
          const base = savePath as string;
          if (/\.png$/i.test(base)) {
            const trimmed = base.replace(/\.png$/i, '');
            const parts = splitFilePath(trimmed);
            directory = availableExportDirectory(parts.parent, parts.name, nodeFs);
          } else {
            const parts = splitFilePath(base);
            directory = availableExportDirectory(parts.parent, parts.name, nodeFs);
          }
        } else if (configuredFolder) {
          const basePath = vaultBasePath(this.plugin.app.vault);
          const resolved = resolveVaultExportFolder(basePath, configuredFolder);
          if (!resolved.ok) throw new Error(resolved.error);
          let exists = false;
          try {
            exists = !!nodeFs.existsSync?.(resolved.absolutePath);
          } catch {
            exists = false;
          }
          if (!exists) {
            await nodeFs.promises.mkdir(resolved.absolutePath, { recursive: true });
          } else {
            const stat = await nodeFs.promises.stat(resolved.absolutePath);
            if (!stat.isDirectory()) {
              throw new Error(`设置的高清导出路径不是文件夹：${resolved.relative}`);
            }
          }
          directory = availableExportDirectory(resolved.absolutePath, fileStem, nodeFs);
        } else {
          const defaultFile = defaultSavePath(canvas, this.plugin.app.vault, fileName);
          const defaultParent = splitFilePath(defaultFile).parent;
          if (remote.dialog.showOpenDialog) {
            const opened = await remote.dialog.showOpenDialog({
              title: '选择「超清分幅」文件夹的保存位置',
              defaultPath: defaultParent || undefined,
              properties: ['openDirectory', 'createDirectory'],
            });
            if (opened.canceled || !opened.filePaths?.length) return null;
            directory = availableExportDirectory(opened.filePaths[0], fileStem, nodeFs);
          } else {
            const dialogResult = await remote.dialog.showSaveDialog({
              title: '选择超清分幅的位置（会自动创建同名文件夹）',
              defaultPath: defaultFile.replace(/\.png$/i, ''),
              properties: ['showOverwriteConfirmation'],
            });
            if (dialogResult.canceled || !dialogResult.filePath) return null;
            const parts = splitFilePath(dialogResult.filePath.replace(/\.png$/i, ''));
            directory = availableExportDirectory(parts.parent, parts.name, nodeFs);
          }
        }
        createdDirectory = directory;
        await nodeFs.promises.mkdir(directory, { recursive: true });
      }

      const separator = directory.includes('\\') ? '\\' : '/';
      const jobs: RenderJob[] = [];
      if (selectionPlan.mode === 'single' && selectionPlan.single) {
        jobs.push({ kind: 'single', plan: selectionPlan.single, filePath: outputPath as string });
      } else {
        if (selectionPlan.overview) {
          jobs.push({
            kind: 'overview',
            plan: selectionPlan.overview,
            filePath: `${directory}${separator}00-全景总览.png`,
          });
        }
        const digits = Math.max(2, String(selectionPlan.panels.length).length);
        selectionPlan.panels.forEach((panel, index) => {
          jobs.push({
            kind: 'detail',
            plan: panel,
            filePath: `${directory}${separator}${String(index + 1).padStart(digits, '0')}-超清细节.png`,
          });
        });
      }
      if (!jobs.length) throw new Error('没有可生成的导出画面');

      progress = new Notice('正在准备超清导出…', 0);
      const updateProgress = (text: string): void => {
        if (!progress) return;
        try {
          progress.setMessage(text);
          if (cancelButton && !cancelButton.isConnected) progress.messageEl.appendChild(cancelButton);
        } catch {
          /* 进度提示失败不应中断导出 */
        }
      };
      try {
        cancelButton = progress.messageEl.createEl('button', {
          text: '取消导出',
          attr: { type: 'button' },
        });
        cancelButton.classList.add('ce-hd-reveal-button', 'ce-hd-cancel-button');
        cancelButton.addEventListener('click', (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          cancelRequested = true;
          if (cancelButton) {
            cancelButton.textContent = '正在取消…';
            cancelButton.disabled = true;
          }
        });
      } catch {
        cancelButton = null;
      }
      if (selectionPlan.mode === 'single' && selectionPlan.single) {
        updateProgress(
          `正在生成超清 PNG（${selectionPlan.single.width.toLocaleString()} × ${selectionPlan.single.height.toLocaleString()} px，${scaleLabel(selectionPlan.scale)}）…\n保存到：${outputPath}`,
        );
      } else {
        updateProgress(
          `正在生成超清分幅（${selectionPlan.panels.length} 张细节 + ${selectionPlan.overview ? '1 张全景' : '无全景'}；细节 ${scaleLabel(selectionPlan.scale)}）…\n保存到：${directory}`,
        );
      }

      const selectedSet = new Set<CanvasNodeLike>(exportNodes);
      const originalSelection = Array.from(canvas.selection);
      const wrapperStyle = wrapper.getAttribute('style');
      const originalParent = wrapper.parentNode as Node | null;
      const originalNextSibling = wrapper.nextSibling as Node | null;
      const previousScreenshotting = !!canvas.screenshotting;
      const previousViewport = {
        x: Number(canvas.x) || 0,
        y: Number(canvas.y) || 0,
        zoom: Number(canvas.zoom) || 0,
      };
      const hidden: Element[] = [];
      const hide = (el: Element | null | undefined) => {
        if (!el) return;
        hidden.push(el);
        el.classList.add('ce-hd-hidden');
      };
      let objectUrl = '';
      let captureCanvas: HTMLCanvasElement | null = null;
      let movedOut = false;
      let renderedTiles = 0;

      try {
        canvas.deselectAll?.();
        wrapper.classList.add('is-screenshotting');
        wrapper.classList.add('ce-hd-exporting');
        doc.body.appendChild(wrapper);
        movedOut = true;
        canvas.screenshotting = true;

        // 只保留所选节点及其内部连线，避免其他卡片进入镜头或在边缘被截断。
        for (const node of canvas.nodes.values()) {
          if (!selectedSet.has(node)) hide(node.nodeEl);
        }
        for (const edge of canvas.edges.values()) {
          const keep = selectedSet.has(edge.from.node) && selectedSet.has(edge.to.node);
          if (keep) continue;
          for (const el of [
            edge.lineGroupEl,
            edge.lineEndGroupEl,
            edge.labelElement?.wrapperEl,
          ]) {
            hide(el);
          }
        }

        const margin = 5 / zoomFactor;
        wrapper.setCssProps({ '--ce-hd-margin': `${margin}px` });
        canvas.onResize?.();

        const rect = wrapper.getBoundingClientRect();
        const physicalX = Math.ceil(rect.x * zoomFactor + 1);
        const physicalY = Math.ceil(rect.y * zoomFactor + 1);
        const tileWidth = Math.floor(rect.width * zoomFactor) - 2;
        const tileHeight = Math.floor(rect.height * zoomFactor) - 2;
        if (tileWidth <= 0 || tileHeight <= 0) throw new Error('白板视口尺寸无效');
        const captureRect = {
          x: physicalX,
          y: physicalY,
          width: tileWidth,
          height: tileHeight,
        };

        // 用真实视口重新计算每幅所需瓦片数，仅用于准确的进度显示。
        for (const job of jobs) {
          const p = job.plan;
          const worldTileW = tileWidth / p.scale;
          const worldTileH = tileHeight / p.scale;
          p.cols = Math.max(1, Math.ceil(p.region.width / worldTileW - 1e-9));
          p.rows = Math.max(1, Math.ceil(p.region.height / worldTileH - 1e-9));
          p.tiles = p.cols * p.rows;
          job.renderedTiles = p.tiles;
        }
        const totalTiles = jobs.reduce((sum, job) => sum + (job.renderedTiles || 0), 0);

        for (let jobIndex = 0; jobIndex < jobs.length; jobIndex++) {
          if (cancelRequested) throw new ExportCancelledError();
          const job = jobs[jobIndex];
          const p = job.plan;
          const worldTileW = tileWidth / p.scale;
          const worldTileH = tileHeight / p.scale;
          const startX = p.region.x + worldTileW / 2;
          const startY = p.region.y + worldTileH / 2;
          const label =
            job.kind === 'single'
              ? '正在生成超清 PNG'
              : job.kind === 'overview'
                ? '正在生成全景总览'
                : `正在生成超清细节 ${jobIndex + (jobs[0]?.kind === 'overview' ? 0 : 1)} / ${selectionPlan.panels.length}`;

          captureCanvas = createEl('canvas');
          captureCanvas.width = p.width;
          captureCanvas.height = p.height;
          const ctx = captureCanvas.getContext('2d');
          if (!ctx) throw new Error('无法创建高清图片画布');

          // 与 Obsidian 原生导出相同的摄像机换算：世界→屏幕倍率 = 2^zoom。
          const cameraZoom = Math.log2(p.scale / zoomFactor);
          canvas.zoom = canvas.tZoom = cameraZoom;
          canvas.x = canvas.tx = startX;
          canvas.y = canvas.ty = startY;
          canvas.zoomCenter = null;
          canvas.viewportChanged = true;
          canvas.requestFrame?.();
          await sleep(350);

          for (let row = 0; row < p.rows; row++) {
            for (let col = 0; col < p.cols; col++) {
              if (cancelRequested) throw new ExportCancelledError();
              canvas.x = canvas.tx = startX + col * worldTileW;
              canvas.y = canvas.ty = startY + row * worldTileH;
              canvas.zoomCenter = null;
              canvas.viewportChanged = true;
              canvas.requestFrame?.();
              await sleep(100);
              await nextFrame(win);
              await idle(win);
              if (cancelRequested) throw new ExportCancelledError();

              const nativeImage = await webContents.capturePage(captureRect);
              if (cancelRequested) throw new ExportCancelledError();
              const pngBytes = nativeImage.toPNG();
              const blob = new Blob([Uint8Array.from(pngBytes)], { type: 'image/png' });
              objectUrl = URL.createObjectURL(blob);
              const tileImage = createEl('img');
              tileImage.src = objectUrl;
              try {
                await new Promise<void>((resolve, reject) => {
                  tileImage.onload = () => resolve();
                  tileImage.onerror = () => reject(new Error('无法读取导出的瓦片图像'));
                });
                // 每块截图都包含一张完整的原生瓦片。只有最右列 / 最下行可能超出
                // 当前画面的目标尺寸：这时必须裁剪源图的多余部分，绝不能把整块
                // 瓦片压进较小的目标矩形，否则该区域会被压扁、文字变细。
                const destTileW = tileWidth * ratio;
                const destTileH = tileHeight * ratio;
                const dx0 = Math.round(col * destTileW);
                const dy0 = Math.round(row * destTileH);
                const dx1 = Math.min(p.width, Math.round((col + 1) * destTileW));
                const dy1 = Math.min(p.height, Math.round((row + 1) * destTileH));
                const destW = dx1 - dx0;
                const destH = dy1 - dy0;
                if (destW > 0 && destH > 0) {
                  const srcW = (tileImage.naturalWidth * destW) / destTileW;
                  const srcH = (tileImage.naturalHeight * destH) / destTileH;
                  ctx.drawImage(tileImage, 0, 0, srcW, srcH, dx0, dy0, destW, destH);
                }
              } finally {
                tileImage.src = '';
                URL.revokeObjectURL(objectUrl);
                objectUrl = '';
              }
              renderedTiles++;
              updateProgress(
                `${label}… 像素进度 ${renderedTiles.toLocaleString()} / ${totalTiles.toLocaleString()} 块\n${p.width.toLocaleString()} × ${p.height.toLocaleString()} px · ${scaleLabel(p.scale)}${jobs.length > 1 ? ` · 画面 ${jobIndex + 1} / ${jobs.length}` : ''}\n保存到：${selectionPlan.mode === 'single' ? outputPath : directory}\n需要停止可点下方按钮；已完成的导出文件会在取消后清理`,
              );
            }
          }

          updateProgress(
            `正在编码第 ${jobIndex + 1} / ${jobs.length} 张 PNG（${p.width.toLocaleString()} × ${p.height.toLocaleString()} px）…\n保存到：${selectionPlan.mode === 'single' ? outputPath : directory}`,
          );
          const output = await canvasBlob(captureCanvas);
          if (cancelRequested) throw new ExportCancelledError();
          await nodeFs.promises.writeFile(job.filePath, new Uint8Array(await output.arrayBuffer()));
          try {
            captureCanvas.width = 0;
            captureCanvas.height = 0;
          } catch {
            /* ignore */
          }
          captureCanvas = null;
        }

        const detailJobs = jobs.filter((job) => job.kind === 'detail');
        const overviewJob = jobs.find((job) => job.kind === 'overview');
        if (selectionPlan.mode === 'tiled') {
          const manifest = {
            format: 'tommyuan-canvas-enhancer/hd-tiles',
            version: 1,
            createdAt: new Date().toISOString(),
            canvas: exportFileBaseName(canvas),
            mode: 'tiled',
            worldRegion: region,
            pixelRatio: ratio,
            detailScale: selectionPlan.scale,
            outputDensity: Math.round(selectionPlan.scale * ratio * 1e5) / 1e5,
            overview: overviewJob
              ? {
                  file: splitFilePath(overviewJob.filePath).name,
                  region: overviewJob.plan.region,
                  width: overviewJob.plan.width,
                  height: overviewJob.plan.height,
                  scale: overviewJob.plan.scale,
                  tiles: overviewJob.renderedTiles,
                }
              : null,
            panels: detailJobs.map((job) => ({
              file: splitFilePath(job.filePath).name,
              region: job.plan.region,
              width: job.plan.width,
              height: job.plan.height,
              scale: job.plan.scale,
              tiles: job.renderedTiles,
            })),
          };
          await nodeFs.promises.writeFile(
            `${directory}${separator}导出信息.json`,
            new TextEncoder().encode(JSON.stringify(manifest, null, 2)),
          );
        }

        const files = jobs.filter((job) => job.kind !== 'detail' || selectionPlan.mode === 'tiled');
        let result: HighResExportResult;
        if (selectionPlan.mode === 'single' && selectionPlan.single) {
          const p = selectionPlan.single;
          result = {
            mode: 'single',
            path: outputPath as string,
            width: p.width,
            height: p.height,
            scale: p.scale,
            tiles: renderedTiles,
            files: [outputPath as string],
          };
          const savedNotice = new Notice(
            `超清 PNG 已保存：${p.width.toLocaleString()} × ${p.height.toLocaleString()} px，${scaleLabel(p.scale)} 清晰度${scaleLabel(p.scale) === '100%' ? '' : '（原生渲染）'}\n${outputPath}`,
            20000,
          );
          try {
            const revealButton = savedNotice.messageEl.createEl('button', {
              text: '打开所在文件夹',
              attr: { type: 'button' },
            });
            revealButton.classList.add('ce-hd-reveal-button');
            revealButton.addEventListener('click', (ev) => {
              ev.preventDefault();
              ev.stopPropagation();
              remote.shell?.showItemInFolder?.(outputPath as string);
            });
          } catch {
            /* 路径本身已在提示中显示 */
          }
        } else {
          const detailFiles = detailJobs.map((job) => job.filePath);
          const savedFiles = files.map((job) => job.filePath);
          result = {
            mode: 'tiled',
            path: directory,
            directory,
            width: Math.ceil(region.width * selectionPlan.scale * ratio),
            height: Math.ceil(region.height * selectionPlan.scale * ratio),
            scale: selectionPlan.scale,
            tiles: renderedTiles,
            files: savedFiles,
            overview: overviewJob
              ? {
                  file: overviewJob.filePath,
                  width: overviewJob.plan.width,
                  height: overviewJob.plan.height,
                  scale: overviewJob.plan.scale,
                  tiles: overviewJob.renderedTiles || 0,
                }
              : undefined,
            panels: detailJobs.map((job, index) => ({
              file: detailFiles[index],
              region: job.plan.region,
              width: job.plan.width,
              height: job.plan.height,
              scale: job.plan.scale,
              tiles: job.renderedTiles || 0,
            })),
          };
          const savedNotice = new Notice(
            `超清分幅已保存：${detailJobs.length} 张超清细节图（原生 ${scaleLabel(selectionPlan.scale)} 渲染）${overviewJob ? ' + 1 张全景总览' : ''}，共 ${(selectionPlan.totalPanelPixels / 1_000_000).toFixed(0)} 百万像素\n${directory}`,
            30000,
          );
          try {
            const revealButton = savedNotice.messageEl.createEl('button', {
              text: '打开所在文件夹',
              attr: { type: 'button' },
            });
            revealButton.classList.add('ce-hd-reveal-button');
            revealButton.addEventListener('click', (ev) => {
              ev.preventDefault();
              ev.stopPropagation();
              remote.shell?.showItemInFolder?.(savedFiles[0] || directory);
            });
          } catch {
            /* 路径本身已在提示中显示 */
          }
        }
        if (selectionPlan.mode === 'single') createdSingleFile = '';
        return result;
      } finally {
        if (objectUrl) {
          try {
            URL.revokeObjectURL(objectUrl);
          } catch {
            /* ignore */
          }
        }
        if (captureCanvas) {
          try {
            captureCanvas.width = 0;
            captureCanvas.height = 0;
          } catch {
            /* ignore */
          }
        }
        captureCanvas = null;
        for (let i = hidden.length - 1; i >= 0; i--) {
          try {
            hidden[i].classList.remove('ce-hd-hidden');
          } catch {
            /* ignore */
          }
        }
        try {
          wrapper.classList.remove('is-screenshotting');
          wrapper.classList.remove('ce-hd-exporting');
          if (originalParent) {
            const before =
              originalNextSibling && originalNextSibling.parentNode === originalParent
                ? originalNextSibling
                : null;
            originalParent.insertBefore(wrapper, before);
          }
          if (wrapperStyle === null) wrapper.removeAttribute('style');
          else wrapper.setAttribute('style', wrapperStyle);
        } catch {
          /* ignore */
        }
        try {
          canvas.screenshotting = previousScreenshotting;
          canvas.zoomCenter = null;
          canvas.onResize?.();
          canvas.setViewport?.(previousViewport.x, previousViewport.y, previousViewport.zoom);
          canvas.viewportChanged = true;
          canvas.requestFrame?.();
        } catch {
          /* ignore */
        }
        try {
          canvas.deselectAll?.();
          for (const el of originalSelection) {
            if (isNode(el) && canvas.nodes.get(el.id) === el) canvas.select?.(el);
            else if (isEdge(el) && canvas.edges.get(el.id) === el) canvas.select?.(el);
          }
        } catch {
          /* ignore */
        }
        if (movedOut) {
          try {
            await nextFrame(win);
            await sleep(50);
          } catch {
            /* ignore */
          }
        }
      }
    } catch (err) {
      if (err instanceof ExportCancelledError) {
        new Notice('已取消超清导出，本次生成的半成品已清理', 5000);
      } else {
        const message = err instanceof Error ? err.message : String(err);
        console.error('[tommyuan-canvas-enhancer] high-resolution export', err);
        new Notice(`超清导出失败：${message}`, 8000);
      }
      try {
        if (createdDirectory && nodeFs?.promises?.rm) {
          await nodeFs.promises.rm(createdDirectory, { recursive: true, force: true });
        } else if (createdSingleFile && nodeFs?.promises?.rm) {
          await nodeFs.promises.rm(createdSingleFile, { force: true });
        }
      } catch {
        /* 清理失败不遮盖原始错误 */
      }
      return null;
    } finally {
      // 取消保存对话框、未选择节点等提前返回也必须释放锁，否则后续会误报“正在导出”。
      progress?.hide();
      this.busy = false;
    }
  }
}
