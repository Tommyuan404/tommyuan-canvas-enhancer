# Tommyuan Canvas Enhancer

Enhance Obsidian Canvas with richer node and edge styles, practical layout tools, a collapsible minimap, precise in-canvas search, and quick grouping.

The plugin works locally inside Obsidian. Its on-screen controls are currently in Simplified Chinese.

## Features

### Node and edge styling

- Give selected nodes a circle, diamond, or hexagon shape.
- Apply dashed, dotted, or borderless outlines and adjust border thickness.
- Style edges with dashed, wavy, or animated flowing lines and adjust their thickness.
- Inherit a colored node's color when dragging a new edge from it.
- Add your own palette to Obsidian's native color picker.

### Layout and connections

- Tidy selected nodes into a grid without changing their sizes. Grid spacing and column count are configurable.
- Flip the direction of selected edges from the popup menu, context menu, or command palette.
- Select directly connected nodes, then repeat to expand the selection one layer at a time.
- Hold `Alt` and click empty canvas space to move selected nodes to that position.
- Select nodes and press `Ctrl+G` or `Cmd+G` to wrap them in a native group with 40 px padding and start naming it.

### Highlighting and navigation

- Highlight edges connected to the selected node and dim unrelated edges. The dimming strength is adjustable.
- Show a collapsible minimap of the whole canvas in the bottom-right corner. Click or drag it to move around the canvas.
- Scroll the mouse wheel to zoom around the pointer instead of panning vertically. This is optional and its direction can be reversed.
- Zoom out beyond Obsidian Canvas's native minimum when you need a full overview of a large board.

### In-canvas search

- Press `Ctrl+F` or `Cmd+F` while a canvas is active, or use the search button in the minimap controls.
- Search uses literal matching by default and reports the number of occurrences. Case-sensitive, whole-word, and regular-expression modes are available.
- Matches are marked on the minimap, including matches outside the viewport, and highlighted directly on the canvas.
- Move through matches with `Enter` or the next-match control.
- Choose which content to search: text on cards, Markdown note bodies, edge labels, group labels, and links.

### High-resolution PNG export

- Export selected canvas content as a high-resolution PNG at up to 2x scale. Extremely large selections automatically use a lower scale that fits within a single 8192 x 8192 PNG.
- Optionally save exports directly to a folder inside the current vault.
- Configure file names with date and time placeholders such as `{yyyyMMddHHmmss}`, or include the original canvas name with `{name}`. Existing files are never overwritten; duplicate names receive a number.

### Custom alignment shortcuts

- Assign your own key sequences to alignment, arrangement, distribution, and stretching actions for selected nodes.
- Each feature has its own toggle in the plugin settings, so you can keep only the tools you want. In particular, quick grouping can be disabled to restore Obsidian's normal `Ctrl+G` behavior inside a canvas.

## Installation

### From Obsidian Community plugins

Once the plugin is published in the community directory:

1. Open **Settings → Community plugins** in Obsidian.
2. Select **Browse** and search for **Tommyuan Canvas Enhancer**.
3. Select **Install**, then **Enable**.

### Manual installation

1. Download `main.js`, `manifest.json`, and `styles.css` from the matching GitHub Release.
2. Create this folder inside your vault:

   ```text
   <your-vault>/.obsidian/plugins/tommyuan-canvas-enhancer/
   ```

3. Put the three files in that folder.
4. Reload Obsidian, then enable **Tommyuan Canvas Enhancer** under **Settings → Community plugins**.

## Usage

Open any Canvas board. The plugin adds controls to the native selection menu for nodes and edges. All major features can be enabled or disabled under **Settings → Community plugins → Tommyuan Canvas Enhancer**.

| Action | How |
|---|---|
| Style a node or edge | Select it, then use the enhanced controls in the floating selection menu or native context menu. |
| Tidy selected nodes | Select two or more nodes and run the tidy action. |
| Highlight connected edges | Select a node. |
| Toggle the minimap | Use the map button at the bottom-right of the canvas, or change its visibility in settings. |
| Search the canvas | Press `Ctrl+F` / `Cmd+F`, or select the search icon near the minimap. |
| Quickly group selected nodes | Press `Ctrl+G` / `Cmd+G`. |
| Move selected nodes to a point | Hold `Alt` and click empty canvas space. |
| Export as high-resolution PNG | Select the content to export and run **Export selected nodes as PNG** from the command palette or canvas menu. |

Keyboard shortcuts that conflict with an input field or an open dialog are ignored, so normal typing is not interrupted.

## Data and privacy

- The plugin runs locally and does not require an account or transmit vault content.
- Plugin settings are stored by Obsidian in the vault's plugin data.
- Custom node and edge styles are stored in the `.canvas` file in an `enhancer` field. As with any plugin that extends Obsidian's file format, keep normal backups and avoid opening the same board simultaneously with tools that may discard unknown fields.

## Development

Requirements: Node.js and npm.

```sh
npm install
npm run lint
npm run typecheck
npm run build
```

`npm run build` bundles `src/main.ts` into `main.js` at the project root. Use `npm run dev` to rebuild while editing. Release assets are `main.js`, `manifest.json`, and `styles.css`.

## License

[MIT](LICENSE)

---

## 中文说明

作者：Tommyuan

**Tommyuan Canvas Enhancer** 是一个增强 Obsidian 原生白板的插件，目前界面为简体中文，所有处理都在本地完成。

主要功能：

- **节点与连线样式**：节点可设圆形、菱形、六边形，边框可设虚线、点线、无边框及粗细；连线可设虚线、波浪线、流动虚线和粗细；新拖出的连线可继承起点节点的颜色；可扩充原生颜色选择器。
- **布局与连接**：所选节点可网格整理；可翻转连线方向、选择相连节点并逐层扩展；`Alt` + 点击空白处可移动所选节点；`Ctrl+G` / `Cmd+G` 可快速把所选节点创建为原生分组。
- **高亮与导航**：选中节点时高亮关联连线；右下角可折叠小地图；可用滚轮以鼠标位置为中心缩放，并可突破原生的最远缩小限制查看整张白板。
- **白板内精确搜索**：在白板中按 `Ctrl+F` / `Cmd+F` 打开，默认按字面量匹配并统计数量，支持区分大小写、全词和正则表达式；可搜索卡片文字、Markdown 正文、连线标签、分组标签与链接，并在小地图和画布上标记命中位置。
- **高清 PNG 导出**：将所选内容以最高 2 倍倍率导出为 PNG，超大选区会自动降低倍率；可指定仓库内保存文件夹及带日期、时间、白板名称占位符的文件名，不覆盖旧文件。
- **自定义对齐快捷键**：可自行设置按键序列，快速执行对齐、排列、分布和拉伸。

安装方式：上架后可在 Obsidian 的 **设置 → 第三方插件 → 浏览** 中搜索 **Tommyuan Canvas Enhancer**；也可以从 GitHub Release 下载 `main.js`、`manifest.json`、`styles.css`，放到库的 `.obsidian/plugins/tommyuan-canvas-enhancer/` 文件夹后启用。

本项目采用 [MIT 许可证](LICENSE)。
