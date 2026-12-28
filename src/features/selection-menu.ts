import type { EventRef, Menu } from 'obsidian';
import type CanvasEnhancerPlugin from '../main';
import { CanvasLike, isEdge, isNode } from '../types';
import { hasStyle } from '../canvas/style';

export function registerSelectionMenu(plugin: CanvasEnhancerPlugin): void {
  interface CanvasWorkspaceEvents {
    on(name: 'canvas:selection-menu', callback: (menu: Menu, canvas: CanvasLike) => void): EventRef;
  }
  const handler = (menu: Menu, canvas: CanvasLike) => {
    try {
      const mgr = plugin.manager;
      mgr.ensureAttached(canvas);
      const settings = plugin.settings;

      const selNodes = [];
      const selEdges = [];
      for (const el of canvas.selection) {
        if (isEdge(el)) selEdges.push(el);
        else if (isNode(el)) selNodes.push(el);
      }
      if (!selNodes.length && !selEdges.length) return;

      const add = (
        title: string,
        icon: string,
        onClick: (evt?: MouseEvent | KeyboardEvent) => void,
      ) => {
        menu.addItem((item) => {
          item.setTitle(title).setSection('selection').setIcon(icon).onClick(onClick);
        });
      };

      const lockAction =
        settings.enableGroupLock && !canvas.readonly ? mgr.getGroupLockAction(canvas) : null;
      if (lockAction) {
        const locked = lockAction.mode === 'unlock';
        add(locked ? '解锁分组' : '锁定分组', locked ? 'lucide-lock-open' : 'lucide-lock', () => {
          mgr.toggleGroupLock(canvas);
        });
      }

      if (settings.enableFlipEdges && !canvas.readonly && selEdges.length > 0) {
        add('翻转边方向', 'lucide-flip-horizontal-2', () => mgr.reverseEdges(canvas));
      }

      if (settings.enableSelectConnected) {
        add('选择相连节点', 'lucide-git-branch', () => mgr.selectConnectedNodes(canvas));
      }

      if (settings.enableTidy && !canvas.readonly && selNodes.length >= 2) {
        add('网格排列所选节点', 'lucide-layout-grid', () => mgr.tidySelection(canvas));
      }

      if (settings.enableSplitNode && !canvas.readonly && mgr.getSplitTarget(canvas)) {
        add('拆分节点', 'lucide-split', (evt) =>
          plugin.ui.openNodeOpsMenu(canvas, 'split', evt),
        );
      }

      if (
        settings.enableMergeNode &&
        !canvas.readonly &&
        mgr.getMergeTargets(canvas).length >= 2
      ) {
        add('合并节点', 'lucide-merge', (evt) =>
          plugin.ui.openNodeOpsMenu(canvas, 'merge', evt),
        );
      }

      if (!canvas.readonly) {
        const hasAnyStyle = [...selNodes, ...selEdges].some((el) => hasStyle(el));
        if (hasAnyStyle) {
          add('重置增强样式', 'lucide-eraser', () => mgr.clearStyles(canvas));
        }
      }

      if (selNodes.length > 0) {
        add('高清导出所选节点为 PNG', 'lucide-image-down', () => {
          void plugin.highResExporter.exportSelection(canvas);
        });
      }
    } catch (err) {
    console.error('[tommyuan-canvas-enhancer] selection menu', err);
    }
  };

  const workspace = plugin.app.workspace as unknown as CanvasWorkspaceEvents;
  plugin.registerEvent(workspace.on('canvas:selection-menu', handler));
}
