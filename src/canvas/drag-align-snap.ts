export interface SnapRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface DragSnapCandidate extends SnapRect {
  id: string;
  /** 正在拖动的内容位于该候选分组内部（或就是它的子元素）；优先吸附到这个外层边框。 */
  ancestor?: boolean;
}

export interface DragSnapResult {
  /** 应用到所有随行节点上的整数世界坐标修正量。 */
  dx: number;
  dy: number;
  /** 命中的对齐参考线（世界坐标）；未吸附该轴时为 undefined。 */
  guideX?: number;
  guideY?: number;
  /** 命中的是中心线还是边缘线：中心线使用当前强调色深度，边缘线沿用原生画布吸附线的颜色深度。 */
  guideXKind?: 'center' | 'edge';
  guideYKind?: 'center' | 'edge';
}

interface AxisSnap {
  delta: number;
  line: number;
  score: number;
  kind: 'center' | 'edge';
}

function axisLines(rect: SnapRect, axis: 'x' | 'y'): [number, number, number] {
  const start = axis === 'x' ? rect.x : rect.y;
  const size = axis === 'x' ? rect.width : rect.height;
  return [start, start + size / 2, start + size];
}

function bestAxisSnap(
  moving: SnapRect,
  candidates: DragSnapCandidate[],
  axis: 'x' | 'y',
  threshold: number,
): AxisSnap | null {
  const movingLines = axisLines(moving, axis);
  let best: AxisSnap | null = null;
  for (const candidate of candidates) {
    const targetLines = axisLines(candidate, axis);
    // 只把同语义的线配对：左对齐左、中心对齐中心、右对齐右（Y 轴同理）。
    for (let lineIndex = 0; lineIndex < movingLines.length; lineIndex++) {
      const delta = targetLines[lineIndex] - movingLines[lineIndex];
      const distance = Math.abs(delta);
      if (distance > threshold + 0.0001) continue;
      const kind: 'center' | 'edge' = lineIndex === 1 ? 'center' : 'edge';
      let score = distance;
      if (candidate.ancestor) {
        // 外层分组边框优先于普通邻近节点；中心线比边缘线更符合“在组内居中”的意图。
        score -= threshold * (kind === 'center' ? 0.4 : 0.15);
      }
      if (!best || score < best.score) {
        best = { delta, line: targetLines[lineIndex], score, kind };
      }
    }
  }
  return best;
}

/**
 * 鼠标拖动时的智能对齐吸附：
 * 比较被拖对象的左／中／右（上／中／下）三条线与所有候选对象的三条线，
 * 在屏幕阈值内选取最近的一条（外层分组优先），X/Y 两轴独立吸附。
 */
export function resolveDragAlignmentSnap(
  moving: SnapRect,
  candidates: DragSnapCandidate[],
  thresholdWorld: number,
): DragSnapResult {
  if (!(thresholdWorld > 0) || !Number.isFinite(thresholdWorld) || candidates.length === 0) {
    return { dx: 0, dy: 0 };
  }
  const snapX = bestAxisSnap(moving, candidates, 'x', thresholdWorld);
  const snapY = bestAxisSnap(moving, candidates, 'y', thresholdWorld);
  return {
    dx: snapX ? Math.round(snapX.delta) : 0,
    dy: snapY ? Math.round(snapY.delta) : 0,
    guideX: snapX ? snapX.line : undefined,
    guideY: snapY ? snapY.line : undefined,
    guideXKind: snapX?.kind,
    guideYKind: snapY?.kind,
  };
}
