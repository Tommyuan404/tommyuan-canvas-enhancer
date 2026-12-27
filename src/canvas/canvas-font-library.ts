import type CanvasEnhancerPlugin from '../main';

/**
 * 白板自定义字体库（桌面版）：
 * - 字体就是插件目录下 fonts 文件夹里的普通 .ttf / .otf / .woff / .woff2 文件。
 * - 用户可直接往该文件夹添加、替换或删除字体；设置页每次展开下拉框时重新扫描。
 * - 通过浏览器原生 FontFace 从文件读取字形，只在插件启用期间注册到白板所在文档。
 *   不写入系统字体目录，不修改白板文件，也不上传网络。
 */

/** 文件选择器允许的类型，也是 fonts 文件夹中可被识别的类型。 */
export const IMPORTED_FONT_FILE_ACCEPT = '.ttf,.otf,.woff,.woff2';
export const SUPPORTED_IMPORTED_FONT_EXTENSIONS = ['ttf', 'otf', 'woff', 'woff2'] as const;
export const FONT_FOLDER_NAME = 'fonts';
/** 通过按钮导入的单个字体文件大小上限。 */
export const MAX_IMPORTED_FONT_FILE_BYTES = 80 * 1024 * 1024;
/** 导入后写入 font-family 的别名的最大文本长度（不含引号）。 */
export const MAX_IMPORTED_FONT_ALIAS_LENGTH = 100;
const IMPORTED_FONT_ALIAS_PREFIX = 'CE Imported Font - ';

export interface FontLibraryRecord {
  /** 同时也是 fonts 文件夹里的文件名。 */
  id: string;
  alias: string;
  fileName: string;
  bytes: ArrayBuffer;
}

export type ImportedFontFailureCode =
  | 'unsupported-extension'
  | 'too-large'
  | 'empty'
  | 'read-failed'
  | 'invalid-font'
  | 'storage-failed';

export type ImportedFontResult =
  | { ok: true; alias: string; fileName: string }
  | { ok: false; code: ImportedFontFailureCode };

function cleanImportText(value: unknown): string {
  if (typeof value !== 'string') return '';
  let output = '';
  for (const ch of value) {
    const code = ch.charCodeAt(0);
    output += code <= 0x1f || code === 0x7f ? ' ' : ch;
  }
  return output.trim();
}

function baseFileName(fileName: string): string {
  const parts = cleanImportText(fileName).split(/[\\/]/);
  return parts[parts.length - 1]?.trim() || '';
}

/** 取小写扩展名（不含点）；无扩展名或只有扩展名的文件名返回空字符串。 */
export function importedFontExtension(fileName: unknown): string {
  const base = baseFileName(typeof fileName === 'string' ? fileName : '');
  const dot = base.lastIndexOf('.');
  if (dot <= 0 || dot === base.length - 1) return '';
  const extension = base.slice(dot + 1);
  return /^[A-Za-z0-9]+$/.test(extension) ? extension.toLowerCase() : '';
}

export function isSupportedImportedFontFileName(fileName: unknown): boolean {
  return (SUPPORTED_IMPORTED_FONT_EXTENSIONS as readonly string[]).includes(
    importedFontExtension(fileName),
  );
}

/** 用于提示信息或文件名的纯文件名，不包含路径或控制字符。 */
export function importedFontDisplayName(fileName: unknown): string {
  return baseFileName(typeof fileName === 'string' ? fileName : '') || 'font';
}

/** 设置中保存的字体文件名：只允许 fonts 文件夹中的单纯文件名，拒绝路径和无效扩展名。 */
export function normalizeCanvasFontFile(value: unknown): string {
  const name = baseFileName(typeof value === 'string' ? value : '');
  return isSupportedImportedFontFileName(name) ? name : '';
}

/** 把字体文件名去掉扩展名并压缩空白，作为下拉选项的可读名称。 */
export function importedFontOptionLabel(fileName: unknown): string {
  const name = importedFontDisplayName(fileName);
  const extension = importedFontExtension(name);
  return extension ? name.slice(0, -(extension.length + 1)) : name;
}

/**
 * 由文件名生成仅在插件内部使用的字体族别名。
 * 加固定前缀，避免把文件夹字体误认为系统字体或 CSS 通用族名。
 */
export function buildImportedFontAlias(fileName: unknown): string {
  // 保留扩展名，使 Folder.ttf 与 Folder.otf 这类同名不同格式的字体仍各有独立别名。
  let stem = baseFileName(typeof fileName === 'string' ? fileName : '');
  if (/^\.[A-Za-z0-9]+$/.test(stem)) stem = 'Font';
  stem = stem.replace(/\s+/g, ' ').trim();
  const maxStemLength = MAX_IMPORTED_FONT_ALIAS_LENGTH - IMPORTED_FONT_ALIAS_PREFIX.length;
  if (stem.length > maxStemLength) stem = Array.from(stem).slice(0, maxStemLength).join('').trim();
  return `${IMPORTED_FONT_ALIAS_PREFIX}${stem || 'Font'}`;
}

/** 把字体族别名安全地写成 CSS font-family 字符串。 */
export function quoteCssFontFamily(familyName: string): string {
  let escaped = '';
  for (const ch of familyName) {
    const code = ch.charCodeAt(0);
    if (ch === '\\' || ch === '"') escaped += `\\${ch}`;
    else if (code === 0x0a || code === 0x0d || code === 0x0c) escaped += ' ';
    else if (code === 0) escaped += '\ufffd';
    else escaped += ch;
  }
  return `"${escaped}"`;
}

/** 把文件名拆为可读主体与带点的扩展名（保留原大小写）。 */
export function splitFontFileName(fileName: string): { stem: string; extension: string } {
  const name = importedFontDisplayName(fileName);
  const dot = name.lastIndexOf('.');
  if (dot <= 0) return { stem: name, extension: '' };
  return { stem: name.slice(0, dot), extension: name.slice(dot) };
}

/**
 * 计算导入到 fonts 文件夹时应使用的文件名。
 * 不覆盖任何已有文件：重名时依次使用「名称 (2).ttf」「名称 (3).ttf」等。
 */
export function availableFontFileName(desiredName: unknown, existingNames: readonly string[]): string {
  const desired = importedFontDisplayName(desiredName);
  const { stem, extension } = splitFontFileName(desired);
  const existing = new Set(existingNames.map((name) => name.toLowerCase()));
  let candidate = `${stem}${extension}`;
  let index = 2;
  while (existing.has(candidate.toLowerCase())) {
    candidate = `${stem} (${index})${extension}`;
    index++;
  }
  return candidate;
}

interface FontFileSystemLike {
  existsSync(path: string): boolean;
  mkdirSync(path: string, options?: { recursive?: boolean }): unknown;
  readdirSync(path: string): string[];
  readFileSync(path: string): Uint8Array;
  writeFileSync(path: string, data: Uint8Array, options?: { flag?: string }): void;
}

/** Electron 主窗口的 original-fs；普通浏览器 / 移动端没有该模块，自动禁用文件夹功能。 */
function resolveFontFileSystem(): FontFileSystemLike | null {
  const runtime = window as unknown as { require?: (name: string) => unknown };
  if (typeof runtime.require !== 'function') return null;
  for (const moduleName of ['original-fs', 'fs']) {
    try {
      const candidate = runtime.require(moduleName) as Partial<FontFileSystemLike> | null;
      if (
        candidate &&
        typeof candidate.existsSync === 'function' &&
        typeof candidate.mkdirSync === 'function' &&
        typeof candidate.readdirSync === 'function' &&
        typeof candidate.readFileSync === 'function' &&
        typeof candidate.writeFileSync === 'function'
      ) {
        return candidate as FontFileSystemLike;
      }
    } catch {
      /* 尝试下一个模块名 */
    }
  }
  return null;
}

/** Node Buffer / TypedArray → 独立的 ArrayBuffer，避免共享底层内存池。 */
function toOwnedArrayBuffer(source: Uint8Array): ArrayBuffer {
  const copied = new Uint8Array(source.byteLength);
  copied.set(source);
  return copied.buffer;
}

function isAlreadyExistsError(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    (err as { code?: unknown }).code === 'EEXIST'
  );
}

interface RegisteredFont {
  id: string;
  face: FontFace;
}

/** Electron 的 FontFaceSet 支持增删已加载字体；补齐当前 TypeScript DOM 类型声明。 */
type MutableFontFaceSet = FontFaceSet & {
  add(face: FontFace): unknown;
  delete(face: FontFace): boolean;
};

function removeDocumentFont(doc: Document, face: FontFace): void {
  try {
    (doc.fonts as MutableFontFaceSet).delete(face);
  } catch {
    /* ignore */
  }
}

function addDocumentFont(doc: Document, face: FontFace): void {
  (doc.fonts as MutableFontFaceSet).add(face);
}

export class CanvasFontLibrary {
  private record: FontLibraryRecord | null = null;
  private registered = new Map<Document, RegisteredFont>();
  private pending = new WeakMap<Document, { id: string; promise: Promise<void> }>();
  private disposed = false;
  private fontDirectory: string | null = null;
  private storageReady = false;

  constructor(private plugin: CanvasEnhancerPlugin) {}

  /** fonts 文件夹的绝对路径；只在桌面版可解析。 */
  get directoryPath(): string | null {
    this.initializeStorage();
    return this.fontDirectory;
  }

  /** 当前实际加载的字体；尚未选择文件夹字体时为 null。 */
  get importedFontInfo(): { alias: string; fileName: string } | null {
    return this.record ? { alias: this.record.alias, fileName: this.record.fileName } : null;
  }

  private resolveFontDirectory(): string | null {
    try {
      const adapter = this.plugin.app.vault.adapter as unknown as { getBasePath?(): string };
      const basePath = adapter.getBasePath?.();
      const manifestDir = (this.plugin.manifest as unknown as { dir?: string }).dir;
      if (!basePath || !manifestDir) return null;
      const isAbsolute = /^[A-Za-z]:[\\/]/.test(manifestDir) || manifestDir.startsWith('/');
      let pluginDirectory: string;
      if (isAbsolute) {
        pluginDirectory = manifestDir;
      } else {
        const baseSeparator = basePath.includes('\\') ? '\\' : '/';
        const relativeDir = manifestDir.replace(/^[\\/]+/, '').replace(/[\\/]+/g, baseSeparator);
        pluginDirectory = `${basePath.replace(/[\\/]+$/, '')}${baseSeparator}${relativeDir}`;
      }
      const separator = pluginDirectory.includes('\\') ? '\\' : '/';
      return `${pluginDirectory.replace(/[\\/]+$/, '')}${separator}${FONT_FOLDER_NAME}`;
    } catch {
      return null;
    }
  }

  /** 取得桌面文件系统并确保 fonts 文件夹真实存在。 */
  private initializeStorage(): FontFileSystemLike | null {
    if (!this.fontDirectory) this.fontDirectory = this.resolveFontDirectory();
    if (!this.fontDirectory) return null;
    const fs = resolveFontFileSystem();
    if (!fs) return null;
    try {
      if (!fs.existsSync(this.fontDirectory) || !this.storageReady) {
        fs.mkdirSync(this.fontDirectory, { recursive: true });
      }
      this.storageReady = true;
      return fs;
    } catch (err) {
      console.error('[tommyuan-canvas-enhancer] prepare fonts folder', err);
      return null;
    }
  }

  private filePath(fileName: string): string | null {
    const fs = this.initializeStorage();
    const dir = this.fontDirectory;
    const safeName = normalizeCanvasFontFile(fileName);
    if (!fs || !dir || !safeName) return null;
    const separator = dir.includes('\\') ? '\\' : '/';
    return `${dir}${separator}${safeName}`;
  }

  /**
   * 每次调用都重新读取文件夹。返回排序后的受支持字体文件名；
   * 文件夹暂时不可用（例如移动端）返回 null，空文件夹返回 []。
   */
  listFontFiles(): string[] | null {
    const fs = this.initializeStorage();
    const dir = this.fontDirectory;
    if (!fs || !dir) return null;
    try {
      return fs
        .readdirSync(dir)
        .filter((name) => isSupportedImportedFontFileName(name))
        .sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));
    } catch (err) {
      console.error('[tommyuan-canvas-enhancer] list fonts folder', err);
      return null;
    }
  }

  /**
   * 用系统文件管理器打开 fonts 文件夹。优先调用 Electron shell.openPath；
   * 若该接口缺失则退回 showItemInFolder，在父目录中定位 fonts 文件夹。
   */
  async openDirectory(): Promise<{ ok: boolean; error?: string }> {
    const fs = this.initializeStorage();
    const dir = this.fontDirectory;
    if (!fs || !dir) return { ok: false, error: 'fonts folder is unavailable' };
    interface ElectronShellLike {
      openPath?(path: string): Promise<string> | string;
      showItemInFolder?(path: string): void;
    }
    interface ElectronRuntimeLike {
      shell?: ElectronShellLike;
      remote?: { shell?: ElectronShellLike };
      electron?: { remote?: { shell?: ElectronShellLike } };
    }
    const runtime = window as unknown as {
      require?: (name: string) => unknown;
      electron?: { remote?: { shell?: ElectronShellLike } };
    };
    let shell: ElectronShellLike | undefined;
    try {
      if (typeof runtime.require === 'function') {
        const electron = runtime.require('electron') as ElectronRuntimeLike | null;
        shell = electron?.shell ?? electron?.remote?.shell;
      }
    } catch {
      /* 尝试其他 Electron 入口 */
    }
    if (!shell?.openPath && !shell?.showItemInFolder) {
      shell = runtime.electron?.remote?.shell ?? shell;
    }
    try {
      if (typeof shell?.openPath === 'function') {
        const error = await Promise.resolve(shell.openPath(dir));
        if (!error) return { ok: true };
        return { ok: false, error };
      }
      if (typeof shell?.showItemInFolder === 'function') {
        shell.showItemInFolder(dir);
        return { ok: true };
      }
    } catch (err) {
      return { ok: false, error: String(err) };
    }
    return { ok: false, error: 'system file manager is unavailable' };
  }

  /**
   * 插件启动时调用：确保 fonts 文件夹存在，并恢复设置里选中的字体文件。
   * 若文件已被手动删除或损坏，会清除失效选择并恢复 Obsidian 原生字体。
   */
  async restore(): Promise<void> {
    this.disposed = false;
    const files = this.listFontFiles();
    if (files === null) return;
    const selected = normalizeCanvasFontFile(this.plugin.settings.canvasFontFile);
    if (!selected) return;
    const result = await this.activateFile(selected, activeDocument);
    if (!result.ok) {
      console.warn('[tommyuan-canvas-enhancer] selected font unavailable', result.code);
      this.plugin.settings.canvasFontFile = '';
      this.plugin.settings.canvasFontFamily = '';
      try {
        await this.plugin.saveSettings();
      } catch (err) {
        console.error('[tommyuan-canvas-enhancer] clear unavailable font selection', err);
      }
    }
  }

  /**
   * 校验、复制并立即激活一个通过按钮选择的字体文件。
   * 先校验字形，再以不覆盖模式写入 fonts 文件夹；任何一步失败都不会替换当前字体。
   */
  async importFile(file: File, targetDocument: Document = activeDocument): Promise<ImportedFontResult> {
    const originalName = importedFontDisplayName(file.name);
    if (!isSupportedImportedFontFileName(originalName)) return { ok: false, code: 'unsupported-extension' };
    if (file.size <= 0) return { ok: false, code: 'empty' };
    if (file.size > MAX_IMPORTED_FONT_FILE_BYTES) return { ok: false, code: 'too-large' };

    const fs = this.initializeStorage();
    const dir = this.fontDirectory;
    if (!fs || !dir) return { ok: false, code: 'storage-failed' };

    let bytes: ArrayBuffer;
    try {
      bytes = await file.arrayBuffer();
    } catch {
      return { ok: false, code: 'read-failed' };
    }
    if (bytes.byteLength <= 0) return { ok: false, code: 'empty' };
    if (bytes.byteLength > MAX_IMPORTED_FONT_FILE_BYTES) return { ok: false, code: 'too-large' };

    const existing = this.listFontFiles();
    if (existing === null) return { ok: false, code: 'storage-failed' };
    let storedName = availableFontFileName(originalName, existing);
    let alias = buildImportedFontAlias(storedName);
    const win = targetDocument.defaultView ?? window;
    try {
      const probe = new win.FontFace(alias, bytes.slice(0));
      await probe.load();
    } catch {
      return { ok: false, code: 'invalid-font' };
    }

    const separator = dir.includes('\\') ? '\\' : '/';
    let written = false;
    for (let attempt = 0; attempt < 100 && !written; attempt++) {
      try {
        fs.writeFileSync(`${dir}${separator}${storedName}`, new Uint8Array(bytes), { flag: 'wx' });
        written = true;
      } catch (err) {
        if (isAlreadyExistsError(err)) {
          existing.push(storedName);
          storedName = availableFontFileName(originalName, existing);
          alias = buildImportedFontAlias(storedName);
          continue;
        }
        console.error('[tommyuan-canvas-enhancer] write font file', err);
        return { ok: false, code: 'storage-failed' };
      }
    }
    if (!written) return { ok: false, code: 'storage-failed' };

    const record: FontLibraryRecord = {
      id: storedName,
      alias,
      fileName: storedName,
      bytes,
    };
    this.replaceActiveRecord(record);
    try {
      await this.ensureForDocument(targetDocument);
    } catch (err) {
      console.error('[tommyuan-canvas-enhancer] activate folder font', err);
      return { ok: false, code: 'invalid-font' };
    }
    return { ok: true, alias, fileName: storedName };
  }

  /** 从 fonts 文件夹读取并激活用户在下拉框选择（或上次保存）的字体。 */
  async activateFile(fileName: string, targetDocument: Document = activeDocument): Promise<ImportedFontResult> {
    const safeName = normalizeCanvasFontFile(fileName);
    if (!safeName) return { ok: false, code: 'unsupported-extension' };
    const fs = this.initializeStorage();
    const path = this.filePath(safeName);
    if (!fs || !path) return { ok: false, code: 'storage-failed' };

    let source: Uint8Array;
    try {
      source = fs.readFileSync(path);
    } catch {
      return { ok: false, code: 'read-failed' };
    }
    if (source.byteLength <= 0) return { ok: false, code: 'empty' };
    if (source.byteLength > MAX_IMPORTED_FONT_FILE_BYTES) return { ok: false, code: 'too-large' };
    const bytes = toOwnedArrayBuffer(source);
    const alias = buildImportedFontAlias(safeName);
    const win = targetDocument.defaultView ?? window;
    try {
      const probe = new win.FontFace(alias, bytes.slice(0));
      await probe.load();
    } catch {
      return { ok: false, code: 'invalid-font' };
    }

    const record: FontLibraryRecord = { id: safeName, alias, fileName: safeName, bytes };
    this.replaceActiveRecord(record);
    try {
      await this.ensureForDocument(targetDocument);
    } catch (err) {
      console.error('[tommyuan-canvas-enhancer] activate folder font', err);
      return { ok: false, code: 'invalid-font' };
    }
    return { ok: true, alias, fileName: safeName };
  }

  /** 把当前字体注册到某个文档的 FontFaceSet；同一个文档和字体只加载一次。 */
  ensureForDocument(doc: Document): Promise<void> {
    const record = this.record;
    if (!record || this.disposed) return Promise.resolve();
    if (this.registered.get(doc)?.id === record.id) return Promise.resolve();
    const pending = this.pending.get(doc);
    if (pending?.id === record.id) return pending.promise;

    const win = doc.defaultView;
    if (!win) return Promise.resolve();
    const promise = (async (): Promise<void> => {
      const face = new win.FontFace(record.alias, record.bytes.slice(0));
      await face.load();
      // 加载期间可能又选择了新字体或插件已卸载，过期的加载结果不再注册。
      if (this.disposed || this.record?.id !== record.id) return;
      const previous = this.registered.get(doc);
      if (previous) removeDocumentFont(doc, previous.face);
      addDocumentFont(doc, face);
      this.registered.set(doc, { id: record.id, face });
    })();
    this.pending.set(doc, { id: record.id, promise });
    void promise
      .finally(() => {
        if (this.pending.get(doc)?.promise === promise) this.pending.delete(doc);
      })
      .catch(() => undefined);
    return promise;
  }

  private replaceActiveRecord(record: FontLibraryRecord | null): void {
    for (const [doc, entry] of Array.from(this.registered)) {
      removeDocumentFont(doc, entry.face);
    }
    this.registered.clear();
    this.pending = new WeakMap<Document, { id: string; promise: Promise<void> }>();
    this.record = record;
  }

  /** 停止使用当前字体并从所有文档注销。不会删除 fonts 文件夹里的任何文件。 */
  deactivate(): void {
    this.replaceActiveRecord(null);
  }

  dispose(): void {
    this.disposed = true;
    this.deactivate();
    this.storageReady = false;
  }
}
