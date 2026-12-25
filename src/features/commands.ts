import type CanvasEnhancerPlugin from '../main';
import { CanvasEnhancerSettings, CanvasLike } from '../types';

type BoolFeature =
  | 'enableNodeStyles'
  | 'enableEdgeStyles'
  | 'enableEdgeHighlight'
  | 'enableFlipEdges'
  | 'enableSelectConnected'
  | 'enableTidy'
  | 'enableQuickGroup'
  | 'enableSplitNode'
  | 'enableMergeNode';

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
    id: 'toggle-group-lock',
    name: '锁定或解锁所选分组',
    checkCallback: (checking: boolean) => {
      if (!plugin.settings.enableGroupLock) return false;
      const canvas = plugin.manager.getActiveCanvas();
      if (!canvas || canvas.readonly || !plugin.manager.getGroupLockTarget(canvas)) return false;
      if (!checking) plugin.manager.toggleGroupLock(canvas);
      return true;
    },
  });

  plugin.addCommand({
    id: 'split-node',
    name: '拆分节点',
    checkCallback: (checking: boolean) => {
      if (!plugin.settings.enableSplitNode) return false;
      const canvas = plugin.manager.getActiveCanvas();
      if (!canvas || canvas.readonly || !plugin.manager.getSplitTarget(canvas)) return false;
      if (!checking) plugin.ui.openNodeOpsMenu(canvas, 'split');
      return true;
    },
  });

  plugin.addCommand({
    id: 'merge-nodes',
    name: '合并节点',
    checkCallback: (checking: boolean) => {
      if (!plugin.settings.enableMergeNode) return false;
      const canvas = plugin.manager.getActiveCanvas();
      if (!canvas || canvas.readonly || plugin.manager.getMergeTargets(canvas).length < 2) {
        return false;
      }
      if (!checking) plugin.ui.openNodeOpsMenu(canvas, 'merge');
      return true;
    },
  });

  plugin.addCommand({
    id: 'export-selection-hd',
    name: '超清导出所选节点为 PNG（最高 4 倍，超大选区自动分幅）',
    checkCallback: (checking: boolean) => {
      const canvas = plugin.manager.getActiveCanvas();
      if (!canvas) return false;
      if (!checking) void plugin.highResExporter.exportSelection(canvas);
      return true;
    },
  });
}
