export type EdgeColorInheritanceMode = 'none' | 'source' | 'target';

export interface EdgeColorInheritanceSettings {
  inheritEdgeColor?: boolean;
  inheritEdgeTargetColor?: boolean;
}

/**
 * 解析新连线颜色继承模式。
 * 两个开关互斥；若旧数据异常地同时为真，以「继承出口（终点）节点颜色」为准。
 */
export function resolveEdgeColorInheritanceMode(
  settings: EdgeColorInheritanceSettings | null | undefined,
): EdgeColorInheritanceMode {
  if (settings?.inheritEdgeTargetColor === true) return 'target';
  if (settings?.inheritEdgeColor === true) return 'source';
  return 'none';
}

/**
 * 根据模式选择唯一参与继承的端点颜色：
 * - source：只读起点（fromNode）颜色；
 * - target：只读终点 / 出口（toNode）颜色，起点颜色完全不参与；
 * - none：不着色。
 * 返回空字符串表示不写入颜色（保持原生默认，或清除原生拖拽预览留下的颜色）。
 */
export function resolveInheritedEdgeColor(
  mode: EdgeColorInheritanceMode,
  endpoints: { from?: unknown; to?: unknown },
): string {
  const pick = mode === 'source' ? endpoints.from : mode === 'target' ? endpoints.to : undefined;
  return typeof pick === 'string' ? pick.trim() : '';
}

/**
 * 更新一个互斥开关：开启某一模式会关闭另一模式；关闭当前模式不会自动开启另一模式。
 * 返回另一开关是否被本次操作关闭，供设置界面同步按钮状态。
 */
export function setEdgeColorInheritanceEnabled(
  settings: EdgeColorInheritanceSettings,
  mode: Exclude<EdgeColorInheritanceMode, 'none'>,
  enabled: boolean,
): boolean {
  if (mode === 'source') {
    settings.inheritEdgeColor = enabled;
    if (!enabled || settings.inheritEdgeTargetColor !== true) return false;
    settings.inheritEdgeTargetColor = false;
    return true;
  }
  settings.inheritEdgeTargetColor = enabled;
  if (!enabled || settings.inheritEdgeColor !== true) return false;
  settings.inheritEdgeColor = false;
  return true;
}
