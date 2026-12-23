/**
 * 白板内精确搜索的纯文本/DOM 辅助逻辑。
 *
 * 搜索索引以白板元素的原始文字为准；这里只负责把空白归一化、编译查询并找出
 * 每一处出现位置。DOM 部分用于把原始匹配映射到当前已渲染的文字，从而用
 * CSS Custom Highlight API 标出命中的字词，而不是只给整张卡片描边。
 */
import type { CanvasEdgeLike, CanvasNodeLike } from '../types';

export type SearchDomTarget = 'content' | 'label' | 'edge-label';

/** 归一化文本的每个字符对应原文的 [start, end) 区间。 */
export interface NormalizedText {
  text: string;
  starts: number[];
  ends: number[];
}

export interface SearchField {
  id: string;
  /** 结果预览里显示的来源名称，例如“笔记正文”。 */
  label: string;
  text: string;
  /** 能映射到元素 DOM 的字段才设置；网页地址本身通常没有可见文字。 */
  domTarget?: SearchDomTarget;
  normalized?: NormalizedText;
}

export interface SearchDocument {
  key: string;
  id: string;
  kind: 'node' | 'edge';
  type: string;
  typeLabel: string;
  title: string;
  order: number;
  fields: SearchField[];
  node?: CanvasNodeLike;
  edge?: CanvasEdgeLike;
}

export interface SearchOptions {
  caseSensitive: boolean;
  wholeWord: boolean;
  regex: boolean;
}

export interface CompiledQuery {
  raw: string;
  literal: boolean;
  pattern: string;
  flags: string;
  regex: RegExp;
}

export type CompileResult =
  | { ok: true; query: CompiledQuery }
  | { ok: false; empty: true }
  | { ok: false; empty?: false; error: string };

export interface SearchResult {
  document: SearchDocument;
  field: SearchField;
  /** 归一化文本里的区间（含尾部不含头部）。 */
  normalizedStart: number;
  normalizedEnd: number;
  /** 原始字段里的区间，可用于复制或核对实际命中的原文。 */
  rawStart: number;
  rawEnd: number;
  /** 同一字段里第几处可见匹配；用于选中正确的 DOM 高亮范围。 */
  domOrdinal: number;
}

export interface SearchOutcome {
  results: SearchResult[];
  truncated: boolean;
}

const WHITESPACE = /\s/;
/** 全词边界只针对 ASCII 单词；中文等连续文本仍按普通子串匹配。 */
const WORD_CHAR = /[A-Za-z0-9_]/;

/**
 * 把任意连续空白（换行、缩进、多个空格）折叠成一个空格并去掉首尾空白，
 * 同时保留每个归一化字符到原文的位置映射。
 */
export function normalizeWithMap(input: string): NormalizedText {
  const chars: string[] = [];
  const starts: number[] = [];
  const ends: number[] = [];
  let pendingStart = -1;
  let pendingEnd = -1;

  const flushSpace = (): void => {
    if (pendingStart >= 0 && chars.length > 0) {
      chars.push(' ');
      starts.push(pendingStart);
      ends.push(pendingEnd);
    }
    pendingStart = -1;
    pendingEnd = -1;
  };

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (WHITESPACE.test(ch)) {
      if (pendingStart < 0) pendingStart = i;
      pendingEnd = i + 1;
      continue;
    }
    flushSpace();
    chars.push(ch);
    starts.push(i);
    ends.push(i + 1);
  }
  return { text: chars.join(''), starts, ends };
}

export function normalizeQueryWhitespace(input: string): string {
  return normalizeWithMap(input).text;
}

/**
 * 把 Canvas 文本卡片 / Markdown 笔记正文转换为读者实际能看到的文字。
 *
 * 搜索不应该命中隐藏的 Markdown 链接地址、粗体星号、frontmatter 分隔符之类的
 * 排版源码；但行内代码、代码块和裸网址里的字符会按原样保留。这里覆盖常用
 * Obsidian Flavored Markdown，而非完整 CommonMark 实现，目的是让索引与
 * Canvas 的可见文字保持同一语义，并支持查询跨越 **粗体**、*斜体* 等边界。
 */
export function markdownToPlainText(markdown: string): string {
  const OPEN = '\uE000';
  const CLOSE = '\uE001';
  const ESCAPED_PIPE = '\uE002';
  const stored: string[] = [];
  const protect = (value: string): string => {
    const id = stored.length;
    stored.push(value);
    return `${OPEN}${id}${CLOSE}`;
  };

  let source = markdown.replace(/\r\n?/g, '\n');
  source = source.replace(/<!--[\s\S]*?-->/g, '').replace(/%%[\s\S]*?%%/g, '');
  source = source.replace(/\\\|/g, ESCAPED_PIPE);
  const lines = source.split('\n');
  const out: string[] = [];

  for (let i = 0; i < lines.length; ) {
    const fence = /^\s{0,3}(`{3,}|~{3,})(.*)$/.exec(lines[i]);
    if (fence) {
      const marker = fence[1][0];
      const length = fence[1].length;
      const close = new RegExp(`^\\s{0,3}${marker}{${length},}\\s*$`);
      const inner: string[] = [];
      i++;
      while (i < lines.length && !close.test(lines[i])) inner.push(lines[i++]);
      if (i < lines.length) i++;
      out.push(protect(inner.join('\n')));
      continue;
    }

    let line = lines[i++];
    if (/^\s{0,3}([-*_])(?:\s*[-*_]){2,}\s*$/.test(line)) continue;
    if (/^\s{0,3}\[[^\]\n]+\]:\s+\S+/.test(line) && !/^\s{0,3}\[\^/.test(line)) continue;
    if (/^\s*\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(line)) continue;

    line = line.replace(/^\s{0,3}#{1,6}(?:[ \t]+|$)/, '');
    line = line.replace(/^\s{0,3}(?:>\s?)+/, '');
    line = line.replace(/^\[![^\]]+\][+-]?\s*/, '');
    line = line.replace(/^\s{0,3}\[\^[^\]]+\]:\s*/, '');
    line = line.replace(
      /^(\s*)([-+*]|\d+[.)])\s+(?:\[[ xX]\]\s+)?/,
      (_match, indent: string, marker: string) =>
        /^\d/.test(marker) ? `${indent}${marker} ` : indent,
    );
    // GFM 表格：列分隔符本身不可见，转成空格让相邻单元格不粘连。
    // 只处理整行管道表格，避免误伤正文里的 [[目标|别名]]。
    if (/^\s*\|.*\|\s*$/.test(line)) line = line.replace(/\|/g, ' ');
    out.push(line);
  }
  let text = out.join('\n').replace(new RegExp(ESCAPED_PIPE, 'g'), '|');

  // 行内代码与数学公式中的符号属于可见内容，先原样保护起来。
  text = text.replace(/(`+)([\s\S]*?)\1/g, (match, ticks: string, inner: string) => {
    if (!inner.length) return protect('');
    const trimmed =
      inner.length > 1 && inner.startsWith(' ') && inner.endsWith(' ') && inner.trim().length
        ? inner.slice(1, -1)
        : inner;
    return protect(trimmed);
  });
  text = text.replace(/\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$/g, (_match, block?: string, inline?: string) =>
    protect((block ?? inline ?? '').trim()),
  );
  text = text.replace(/<(https?:\/\/[^>\s]+)>/g, (_match, url: string) => protect(url));
  text = text.replace(
    /https?:\/\/[^\s<>()[\]{}"'，。；：！？、）】》]+/g,
    (url) => protect(url),
  );

  // 图片不显示链接地址/替代文字；链接只显示标签，自动隐藏目标地址。
  text = text.replace(/!\[[^\]\n]*\]\([^)\n]*\)/g, '');
  text = text.replace(/!\[[^\]\n]*\]\[[^\]\n]*\]/g, '');
  text = text.replace(/!?\[\[([^\]\n]+)\]\]/g, (_match, inner: string) => {
    const parts = inner.split('|');
    return (parts.length > 1 ? parts.slice(1).join('|') : inner).trim();
  });
  text = text.replace(/\[([^\]\n]+)\]\([^)\n]*\)/g, '$1');
  text = text.replace(/\[([^\]\n]+)\]\[[^\]\n]*\]/g, '$1');
  text = text.replace(/\[\^([^\]\n]+)\]/g, '');
  text = text.replace(/<br\s*\/?>/gi, '\n');
  text = text.replace(/<\/?[A-Za-z][^>\n]*>/g, '');

  // 成对的强调标记不显示；单独的 *、_ 等普通字符保留。
  for (let pass = 0; pass < 2; pass++) {
    text = text.replace(/\*\*\*(?=\S)([^*\n]*?\S)\*\*\*/g, '$1');
    text = text.replace(/\*\*(?=\S)([^*\n]*?\S)\*\*/g, '$1');
    text = text.replace(/\*(?=\S)([^*\n]*?\S)\*/g, '$1');
    text = text.replace(/(^|[^A-Za-z0-9_])___(?=\S)([^_\n]*?\S)___(?![A-Za-z0-9_])/gm, '$1$2');
    text = text.replace(/(^|[^A-Za-z0-9_])__(?=\S)([^_\n]*?\S)__(?![A-Za-z0-9_])/gm, '$1$2');
    text = text.replace(/(^|[^A-Za-z0-9_])_(?=\S)([^_\n]*?\S)_(?![A-Za-z0-9_])/gm, '$1$2');
    text = text.replace(/~~(?=\S)([^~\n]*?\S)~~/g, '$1');
    text = text.replace(/==(?=\S)([^=\n]*?\S)==/g, '$1');
  }
  text = text.replace(/\\([\\`*{}[\]()#+\-.!_>~|])/g, '$1');

  // 还原保护片段。多次还原可处理极少数“代码内容里恰好有另一个占位符”的情况。
  for (let pass = 0; pass < 2 && text.includes(OPEN); pass++) {
    text = text.replace(new RegExp(`${OPEN}(\\d+)${CLOSE}`, 'g'), (match, id: string) => {
      const value = stored[Number(id)];
      return value === undefined ? match : value;
    });
  }
  return text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&');
}

function escapeRegExp(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function compileQuery(input: string, options: SearchOptions): CompileResult {
  if (!input.length) return { ok: false, empty: true };
  const flags = `g${options.caseSensitive ? '' : 'i'}u`;

  if (options.regex) {
    try {
      return {
        ok: true,
        query: {
          raw: input,
          literal: false,
          pattern: input,
          flags,
          regex: new RegExp(input, flags),
        },
      };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  }

  const literal = normalizeWithMap(input).text;
  if (!literal) return { ok: false, empty: true };
  let pattern = escapeRegExp(literal);
  if (options.wholeWord) {
    const first = String.fromCodePoint(literal.codePointAt(0) as number);
    const last = String.fromCodePoint(literal.codePointAt(literal.length - 1) as number);
    if (WORD_CHAR.test(first)) pattern = `(?<![A-Za-z0-9_])${pattern}`;
    if (WORD_CHAR.test(last)) pattern = `${pattern}(?![A-Za-z0-9_])`;
  }
  try {
    return {
      ok: true,
      query: {
        raw: input,
        literal: true,
        pattern,
        flags,
        regex: new RegExp(pattern, flags),
      },
    };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

function freshRegex(query: CompiledQuery): RegExp {
  return new RegExp(query.pattern, query.flags);
}

/** 查找所有非重叠的出现位置。空匹配（如正则里的 `a*`）会被忽略。 */
export function findMatches(
  documents: SearchDocument[],
  query: CompiledQuery,
  maxResults = 10000,
): SearchOutcome {
  const results: SearchResult[] = [];
  const regex = freshRegex(query);
  let truncated = false;

  outer: for (const document of documents) {
    for (const field of document.fields) {
      if (!field.text) continue;
      const normalized = (field.normalized ??= normalizeWithMap(field.text));
      if (!normalized.text) continue;
      regex.lastIndex = 0;
      let domOrdinal = 0;

      while (true) {
        const match = regex.exec(normalized.text);
        if (!match) break;
        if (!match[0].length) {
          const codePoint = normalized.text.codePointAt(regex.lastIndex);
          regex.lastIndex += codePoint !== undefined && codePoint > 0xffff ? 2 : 1;
          if (regex.lastIndex > normalized.text.length) break;
          continue;
        }
        if (results.length >= maxResults) {
          truncated = true;
          break outer;
        }
        const normalizedStart = match.index;
        const normalizedEnd = normalizedStart + match[0].length;
        results.push({
          document,
          field,
          normalizedStart,
          normalizedEnd,
          rawStart: normalized.starts[normalizedStart],
          rawEnd: normalized.ends[normalizedEnd - 1],
          domOrdinal,
        });
        if (field.domTarget) domOrdinal++;
      }
    }
  }
  return { results, truncated };
}

export interface PreviewParts {
  before: string;
  match: string;
  after: string;
}

/** 当前项附近的上下文，用于搜索框下方的单行预览。 */
export function previewFor(result: SearchResult, radius = 48): PreviewParts {
  const normalized = result.field.normalized ?? normalizeWithMap(result.field.text);
  return previewFromText(normalized.text, result.normalizedStart, result.normalizedEnd, radius);
}

/** 从一段已归一化的文字截取单行上下文。 */
export function previewFromText(
  text: string,
  start: number,
  end: number,
  radius = 48,
): PreviewParts {
  const left = Math.max(0, start - radius);
  const right = Math.min(text.length, end + radius);
  return {
    before: `${left > 0 ? '…' : ''}${text.slice(left, start)}`,
    match: text.slice(start, Math.min(end, start + 180)),
    after: `${text.slice(end, right)}${right < text.length ? '…' : ''}`,
  };
}

/* -------------------------------------------------------------------------- */
/* DOM 可见文字映射                                                            */
/* -------------------------------------------------------------------------- */

interface DomUnit {
  node: Text | null;
  start: number;
  end: number;
}

export interface NormalizedDomText {
  text: string;
  units: DomUnit[];
}

function isHidden(el: Element): boolean {
  const anyEl = el as any;
  if (typeof anyEl.checkVisibility === 'function') {
    try {
      if (
        !anyEl.checkVisibility({
          checkVisibilityCSS: true,
          checkOpacity: false,
          visibilityProperty: true,
        })
      ) {
        return true;
      }
    } catch {
      /* 旧版 Electron 没有这些选项时退回后续判断。 */
    }
  }
  const win = el.ownerDocument.defaultView;
  if (!win) return true;
  const style = win.getComputedStyle(el);
  return style.display === 'none' || style.visibility === 'hidden';
}

function rangeRects(node: Text): DOMRect[] {
  const range = node.ownerDocument.createRange();
  range.selectNodeContents(node);
  return Array.from(range.getClientRects()).filter((r) => r.width > 0.01 && r.height > 0.01);
}

/**
 * 生成与 `innerText` 阅读顺序相近的归一化文字。
 *
 * - 跳过 `display:none` 的原始 frontmatter、被折叠内容等不可见文本；
 * - 忽略纯换行的文本节点，而根据实际排版几何在跨行/跨块处补一个虚拟空格；
 * - 行内加粗、斜体、代码等被 DOM 拆成多个文本节点时仍保持连续，
 *   所以查询可以跨越这些格式边界，并在多个文本节点上建立 Range。
 */
export function buildNormalizedDomText(
  root: HTMLElement | null | undefined,
  excludeSelector?: string,
): NormalizedDomText {
  if (!root || !root.isConnected) return { text: '', units: [] };
  const doc = root.ownerDocument;
  const chars: string[] = [];
  const units: DomUnit[] = [];
  const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let previousLastRect: DOMRect | null = null;
  let node: Node | null;

  const appendSpace = (textNode: Text, start: number, end: number): void => {
    if (!chars.length || chars[chars.length - 1] === ' ') return;
    chars.push(' ');
    units.push({ node: textNode, start, end });
  };

  while ((node = walker.nextNode())) {
    const textNode = node as Text;
    const value = textNode.nodeValue ?? '';
    if (!value || !value.trim()) continue;
    const parent = textNode.parentElement;
    if (!parent) continue;
    if (parent.closest('script, style, noscript, template')) continue;
    if (excludeSelector) {
      const excluded = parent.closest(excludeSelector);
      if (excluded && (excluded === root || root.contains(excluded))) continue;
    }
    if (isHidden(parent)) continue;
    const rects = rangeRects(textNode);
    if (!rects.length) continue;
    const firstRect = rects[0];
    const lastRect = rects[rects.length - 1];

    // 相邻块/换行之间往往没有真实空白节点（例如 Markdown 标题接着段落），
    // 根据屏幕矩形补一个不可见的词间空格，范围高亮可以跨过它。
    if (
      chars.length > 0 &&
      chars[chars.length - 1] !== ' ' &&
      previousLastRect &&
      firstRect.top >= previousLastRect.bottom - 0.5
    ) {
      chars.push(' ');
      units.push({ node: null, start: 0, end: 0 });
    }

    let pendingStart = -1;
    let pendingEnd = -1;
    const flushPending = (): void => {
      if (pendingStart >= 0) appendSpace(textNode, pendingStart, pendingEnd);
      pendingStart = -1;
      pendingEnd = -1;
    };
    for (let i = 0; i < value.length; i++) {
      const ch = value[i];
      if (WHITESPACE.test(ch)) {
        if (pendingStart < 0) pendingStart = i;
        pendingEnd = i + 1;
        continue;
      }
      flushPending();
      chars.push(ch);
      units.push({ node: textNode, start: i, end: i + 1 });
    }
    flushPending();
    previousLastRect = lastRect;
  }

  while (chars.length && chars[chars.length - 1] === ' ') {
    chars.pop();
    units.pop();
  }
  return { text: chars.join(''), units };
}

export interface DomRangeMatch {
  range: Range;
  /** 命中在归一化渲染文字里的区间。 */
  start: number;
  end: number;
}

/** 在已渲染文字里找出与原始搜索相同的查询，并生成可交给 CSS.highlights 的 Range。 */
export function findDomMatches(model: NormalizedDomText, query: CompiledQuery): DomRangeMatch[] {
  if (!model.text) return [];
  const regex = freshRegex(query);
  const ranges: DomRangeMatch[] = [];
  const doc = model.units.find((u) => u.node)?.node?.ownerDocument;
  if (!doc) return ranges;
  while (true) {
    const match = regex.exec(model.text);
    if (!match) break;
    if (!match[0].length) {
      const codePoint = model.text.codePointAt(regex.lastIndex);
      regex.lastIndex += codePoint !== undefined && codePoint > 0xffff ? 2 : 1;
      if (regex.lastIndex > model.text.length) break;
      continue;
    }
    const start = match.index;
    const end = start + match[0].length;
    let first: DomUnit | null = null;
    let last: DomUnit | null = null;
    for (let i = start; i < end && i < model.units.length; i++) {
      const unit = model.units[i];
      if (!unit.node) continue;
      if (!first) first = unit;
      last = unit;
    }
    if (!first || !last) continue;
    try {
      const range = doc.createRange();
      range.setStart(first.node as Text, first.start);
      range.setEnd(last.node as Text, last.end);
      ranges.push({ range, start, end });
    } catch {
      /* 渲染替换了文本节点时跳过这一个范围；下一帧会重建。 */
    }
  }
  return ranges;
}

export function findDomRanges(model: NormalizedDomText, query: CompiledQuery): Range[] {
  return findDomMatches(model, query).map((match) => match.range);
}
