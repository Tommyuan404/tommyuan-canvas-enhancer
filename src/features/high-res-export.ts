import { Notice } from 'obsidian';
import type CanvasEnhancerPlugin from '../main';
import { CanvasLike, CanvasNodeLike, isEdge, isNode } from '../types';

/** 单张导出图的安全上限：8192 × 8192，约 6710 万像素。 */
export const HD_EXPORT_MAX_SIDE = 8192;
export const HD_EXPORT_MAX_PIXELS = HD_EXPORT_MAX_SIDE * HD_EXPORT_MAX_SIDE;
/** 留出足够边距，避免弯曲连线、箭头或形状描边碰到图片边界。 */
export const HD_EXPORT_PADDING = 200;
/** 从超清到够用，自动选择能完整放进单张 PNG 的最高倍率。 */
export const HD_EXPORT_SCALES = [2, 1.5, 1, 0.75, 0.5] as const;

export interface HighResRegion {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface HighResExportPlan {
  region: HighResRegion;
  scale: number;
  pixelRatio: number;
  width: number;
  height: number;
  cols: number;
  rows: number;
  tiles: number;
}

export interface HighResExportResult {
  path: string;
  width: number;
  height: number;
  scale: number;
  tiles: number;
}

export interface ResolvedExportFolder {
  relative: string;
  absolutePath: string;
}

interface FsPromisesLike {
  writeFile(path: string, data: Uint8Array): Promise<void>;
  mkdir(path: string, options: { recursive: boolean }): Promise<string | undefined>;
  stat(path: string): Promise<{ isDirectory(): boolean }>;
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

interface ElectronRemoteLike {
  getCurrentWebContents?(): WebContentsLike | null | undefined;
  dialog?: {
    showSaveDialog(options: Record<string, unknown>): Promise<SaveDialogResult>;
  };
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

/** l 为原生导出使用的物理像素换算系数（devicePixelRatio / 窗口缩放）。 */
export function chooseHighResExportPlan(
  region: HighResRegion,
  ratio = 1,
  tileWidth = 1600,
  tileHeight = 900,
): HighResExportPlan | null {
  const pixelRatio = Number.isFinite(ratio) && ratio > 0 ? ratio : 1;
  for (const scale of HD_EXPORT_SCALES) {
    const width = Math.ceil(region.width * scale * pixelRatio);
    const height = Math.ceil(region.height * scale * pixelRatio);
    if (width > HD_EXPORT_MAX_SIDE || height > HD_EXPORT_MAX_SIDE) continue;
    if (width * height > HD_EXPORT_MAX_PIXELS) continue;
    // 瓦片世界尺寸与原生算法一致：屏幕物理像素 / 目标倍率。
    const cols = Math.max(1, Math.ceil((region.width * scale) / Math.max(1, tileWidth)));
    const rows = Math.max(1, Math.ceil((region.height * scale) / Math.max(1, tileHeight)));
    return {
      region,
      scale,
      pixelRatio,
      width,
      height,
      cols,
      rows,
      tiles: cols * rows,
    };
  }
  return null;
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
      else reject(new Error('无法编码 PNG 图片'));
    }, 'image/png');
  });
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

/**
 * 将所选节点（以及两端均在选区内的连线）渲染成一张清晰 PNG。
 * 原生整板导出受 16284px 单边硬上限限制；这里允许选择要分享的区域，
 * 优先按 200% 渲染，必要时逐级降到仍能放进单张安全尺寸的最高倍率。
 */
export class HighResExporter {
  private busy = false;

  constructor(private plugin: CanvasEnhancerPlugin) {}

  async exportSelection(canvas: CanvasLike, savePath?: string): Promise<HighResExportResult | null> {
    if (this.busy) {
      new Notice('已有高清导出正在进行，请稍候');
      return null;
    }
    this.busy = true;
    let progress: Notice | null = null;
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
      const nodeFs = (
        (window as unknown as ElectronWindow).require?.('original-fs') ||
        win.require?.('original-fs')
      ) as NodeFsLike | undefined;
      if (!remote?.dialog?.showSaveDialog || !webContents?.capturePage) {
        new Notice('高清导出仅支持桌面版 Obsidian');
        return null;
      }
      if (!nodeFs?.promises?.writeFile) {
        new Notice('当前环境无法写入本地文件，高清导出不可用');
        return null;
      }

      const selectedNodes = Array.from(canvas.selection).filter(isNode);
      if (!selectedNodes.length) {
        new Notice('请先选中要高清导出的节点（卡片）');
        return null;
      }
      const region = boundsOfSelectedNodes(selectedNodes);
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
      // 先按 100% 世界尺寸估算瓦片；具体瓦片数会在测出真实视口后更新。
      const probe = chooseHighResExportPlan(region, ratio);
      if (!probe) {
        new Notice(
          '所选范围太大，无法放进一张清晰 PNG。请减少选择范围，建议一次选相邻的几张卡片再导出。',
          8000,
        );
        return null;
      }

      const fileStem = renderExportFileStem(
        this.plugin.settings.hdExportFileName,
        new Date(),
        exportFileBaseName(canvas),
      );
      const fileName = `${fileStem}.png`;
      let outputPath = savePath;
      if (!outputPath) {
        const configuredFolder = normalizeExportFolder(this.plugin.settings.hdExportFolder);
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
          outputPath = availableExportPath(
            resolved.absolutePath,
            fileStem,
            nodeFs,
          );
        } else {
          const dialogResult = await remote.dialog.showSaveDialog({
            title: '高清导出所选节点为 PNG',
            defaultPath: defaultSavePath(canvas, this.plugin.app.vault, fileName),
            filters: [{ name: 'PNG 图片', extensions: ['png'] }],
            properties: ['showOverwriteConfirmation'],
          });
          if (dialogResult.canceled || !dialogResult.filePath) return null;
          outputPath = dialogResult.filePath;
        }
      }
      if (!/\.png$/i.test(outputPath)) outputPath += '.png';

      progress = new Notice(
        `正在生成高清 PNG（最多 ${probe.width} × ${probe.height} px）…\n保存到：${outputPath}`,
        0,
      );

      const selectedSet = new Set<CanvasNodeLike>(selectedNodes);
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

        const plan = chooseHighResExportPlan(region, ratio, tileWidth, tileHeight);
        if (!plan) throw new Error('所选范围过大，无法放进单张清晰 PNG');
        const captureRect = {
          x: physicalX,
          y: physicalY,
          width: tileWidth,
          height: tileHeight,
        };

        // 与原生导出相同的摄像机倍率：m/a，其中 a 为窗口缩放系数。
        const cameraZoom = Math.log2(plan.scale / zoomFactor);
        captureCanvas = doc.createElement('canvas');
        captureCanvas.width = plan.width;
        captureCanvas.height = plan.height;
        const ctx = captureCanvas.getContext('2d');
        if (!ctx) throw new Error('无法创建高清图片画布');

        canvas.zoom = canvas.tZoom = cameraZoom;
        canvas.viewportChanged = true;
        canvas.requestFrame?.();
        await sleep(350);

        // 瓦片的世界尺寸：屏幕上的物理瓦片宽高除以目标倍率。
        const worldTileW = tileWidth / plan.scale;
        const worldTileH = tileHeight / plan.scale;
        const cols = Math.max(1, Math.ceil(region.width / worldTileW));
        const rows = Math.max(1, Math.ceil(region.height / worldTileH));
        const startX = region.x + worldTileW / 2;
        const startY = region.y + worldTileH / 2;
        const total = cols * rows;
        let done = 0;

        for (let row = 0; row < rows; row++) {
          for (let col = 0; col < cols; col++) {
            canvas.x = canvas.tx = startX + col * worldTileW;
            canvas.y = canvas.ty = startY + row * worldTileH;
            canvas.zoomCenter = null;
            canvas.viewportChanged = true;
            canvas.requestFrame?.();
            await sleep(100);
            await nextFrame(win);
            await idle(win);

            const nativeImage = await webContents.capturePage(captureRect);
            const pngBytes = nativeImage.toPNG();
            const blob = new Blob([Uint8Array.from(pngBytes)], { type: 'image/png' });
            objectUrl = URL.createObjectURL(blob);
            const tileImage = doc.createElement('img');
            tileImage.src = objectUrl;
            try {
              await new Promise<void>((resolve, reject) => {
                tileImage.onload = () => resolve();
                tileImage.onerror = () => reject(new Error('无法读取导出的瓦片图像'));
              });
              const dstW = Math.max(1, Math.round(tileWidth * ratio));
              const dstH = Math.max(1, Math.round(tileHeight * ratio));
              ctx.drawImage(tileImage, col * dstW, row * dstH, dstW, dstH);
            } finally {
              tileImage.src = '';
              URL.revokeObjectURL(objectUrl);
              objectUrl = '';
            }
            done++;
            progress?.setMessage(
              `正在生成高清 PNG… ${done} / ${total} 块\n保存到：${outputPath}`,
            );
          }
        }

        progress?.setMessage(`正在编码 PNG…\n保存到：${outputPath}`);
        const output = await canvasBlob(captureCanvas);
        await nodeFs.promises.writeFile(outputPath, new Uint8Array(await output.arrayBuffer()));

        const result: HighResExportResult = {
          path: outputPath,
          width: plan.width,
          height: plan.height,
          scale: plan.scale,
          tiles: total,
        };
        const savedNotice = new Notice(
          `高清 PNG 已保存：${plan.width.toLocaleString()} × ${plan.height.toLocaleString()} px，${Math.round(plan.scale * 100)}% 清晰度\n${outputPath}`,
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
            remote.shell?.showItemInFolder?.(outputPath);
          });
        } catch {
          /* 路径本身已在提示中显示 */
        }
        return result;
      } finally {
        if (objectUrl) {
          try {
            URL.revokeObjectURL(objectUrl);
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
      const message = err instanceof Error ? err.message : String(err);
      console.error('[Canvas Enhancer] high-resolution export', err);
      new Notice(`高清导出失败：${message}`, 8000);
      return null;
    } finally {
      // 取消保存对话框、未选择节点等提前返回也必须释放锁，否则后续会误报“正在导出”。
      progress?.hide();
      this.busy = false;
    }
  }
}
