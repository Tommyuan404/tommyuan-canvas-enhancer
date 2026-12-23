/** 拆分节点的三种方式：逐行、按空行分段、按独立的分隔线（---）分段。 */
export type SplitMode = 'line' | 'blank-line' | 'delimiter';

/** 合并节点的两种方式：贴着合（单换行连接）与隔着合（空行连接）。 */
export type MergeMode = 'tight' | 'spaced';

export const TEXT_DELIMITER = '---';

export function normalizeLineEndings(text: string): string {
  return String(text ?? '').replace(/\r\n?/g, '\n');
}

function isBlankLine(line: string): boolean {
  return line.trim().length === 0;
}

function trimBlankEdgeLines(lines: string[]): string[] {
  let start = 0;
  let end = lines.length;
  while (start < end && isBlankLine(lines[start])) start++;
  while (end > start && isBlankLine(lines[end - 1])) end--;
  return lines.slice(start, end);
}

/**
 * 把节点文本拆成若干非空片段。
 * - line：每个非空行一个片段；纯空行忽略。
 * - blank-line：一个或多个空行作为分隔，片段内保留原有的单换行。
 * - delimiter：独立成行的 --- 作为分隔；片段内保留空行，去掉首尾空行。
 */
export function splitText(text: string, mode: SplitMode): string[] {
  const lines = normalizeLineEndings(text).split('\n');

  if (mode === 'line') {
    return lines.filter((line) => !isBlankLine(line));
  }

  if (mode === 'blank-line') {
    const blocks: string[][] = [];
    let current: string[] = [];
    for (const line of lines) {
      if (isBlankLine(line)) {
        if (current.length) {
          blocks.push(current);
          current = [];
        }
      } else {
        current.push(line);
      }
    }
    if (current.length) blocks.push(current);
    return blocks.map((block) => block.join('\n'));
  }

  const delimiter = TEXT_DELIMITER;
  const blocks: string[][] = [];
  let current: string[] = [];
  for (const line of lines) {
    if (line.trim() === delimiter) {
      blocks.push(current);
      current = [];
    } else {
      current.push(line);
    }
  }
  blocks.push(current);
  return blocks
    .map(trimBlankEdgeLines)
    .filter((block) => block.length > 0)
    .map((block) => block.join('\n'));
}

/** 按选择顺序无关的阅读顺序合并文本：从上到下，同一高度从左到右。 */
export function sortNodesForMerge<T extends { x: number; y: number; id?: string }>(nodes: T[]): T[] {
  return [...nodes].sort(
    (a, b) =>
      a.y - b.y ||
      a.x - b.x ||
      String(a.id ?? '').localeCompare(String(b.id ?? '')),
  );
}

export function mergeTexts(texts: string[], mode: MergeMode): string {
  const normalized = texts.map((text) => normalizeLineEndings(String(text ?? '')));
  return normalized.join(mode === 'tight' ? '\n' : '\n\n');
}
