import type CanvasEnhancerPlugin from '../main';
import { CanvasEnhancerSettings, CanvasLike } from '../types';

type BoolFeature =
  | 'enableNodeStyles'
  | 'enableEdgeStyles'
  | 'enableEdgeHighlight'
  | 'enableFlipEdges'
  | 'enableSelectConnected'
  | 'enableTidy'
  | 'enableQuickGroup';

export function registerCommands(plugin: CanvasEnhancerPlugin): void {
  const register = (
    id: string,
    name: string,
    feature: BoolFeature | null,
    run: (canvas: CanvasLike) => void,
  ): void => {
    plugin.addCommand({
      id,
      name,
      checkCallback: (checking: boolean) => {
        if (feature && !plugin.settings[feature as keyof CanvasEnhancerSettings]) return false;
        const canvas = plugin.manager.getActiveCanvas();
        if (!canvas) return false;
        if (!checking) run(canvas);
        return true;
      },
    });
  };

  register('reverse-edges', '翻转所选边的方向', 'enableFlipEdges', (canvas) =>
    plugin.manager.reverseEdges(canvas),
  );

  register('select-connected-nodes', '选择与所选节点相连的节点', 'enableSelectConnected', (canvas) =>
    plugin.manager.selectConnectedNodes(canvas),
  );

  register('tidy-selection', '网格排列所选节点', 'enableTidy', (canvas) =>
    plugin.manager.tidySelection(canvas),
  );

  register('create-group-from-selection', '将所选内容创建为分组', 'enableQuickGroup', (canvas) =>
    plugin.manager.groupSelection(canvas),
  );

  register('clear-enhancer-styles', '重置所选元素的增强样式', null, (canvas) =>
    plugin.manager.clearStyles(canvas),
  );

  plugin.addCommand({
    id: 'export-selection-hd',
    name: '高清导出所选节点为 PNG（最高 2 倍）',
    checkCallback: (checking: boolean) => {
      const canvas = plugin.manager.getActiveCanvas();
      if (!canvas) return false;
      if (!checking) void plugin.highResExporter.exportSelection(canvas);
      return true;
    },
  });
}
