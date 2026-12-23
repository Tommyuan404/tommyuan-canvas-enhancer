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

      const add = (title: string, icon: string, onClick: () => void) => {
        menu.addItem((item) => {
          item.setTitle(title).setSection('selection').setIcon(icon).onClick(onClick);
        });
      };

      if (settings.enableFlipEdges && !canvas.readonly && selEdges.length > 0) {
        add('翻转边方向', 'lucide-flip-horizontal-2', () => mgr.reverseEdges(canvas));
      }

      if (settings.enableSelectConnected) {
        add('选择相连节点', 'lucide-git-branch', () => mgr.selectConnectedNodes(canvas));
      }

      if (settings.enableTidy && !canvas.readonly && selNodes.length >= 2) {
        add('网格排列所选节点', 'lucide-layout-grid', () => mgr.tidySelection(canvas));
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
      console.error('[Canvas Enhancer] selection menu', err);
    }
  };

  const workspace = plugin.app.workspace as unknown as CanvasWorkspaceEvents;
  plugin.registerEvent(workspace.on('canvas:selection-menu', handler));
}
