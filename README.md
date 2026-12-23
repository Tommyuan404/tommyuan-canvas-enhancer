# Tommyuan Canvas Enhancer

Enhance Obsidian Canvas with richer node and edge styles, text splitting and merging, locked group membership, practical layout tools, a collapsible minimap, precise in-canvas search, high-resolution PNG export, and customizable plugin toolbar order.

The plugin works locally inside Obsidian. Its settings page supports English and Simplified Chinese: it follows Obsidian's interface language by default, and you can change it from **Language** at the top of the settings page. Other on-screen controls are currently in Simplified Chinese.

## 更新日志 / Changelog

这里按本地发布日期记录每个日期新增的功能。 New features are recorded below by their local release date.

### 2026-12-24 · v0.9.0

- **设置页语言切换 / Bilingual settings**：设置页最顶部新增「界面语言」，可选择跟随 Obsidian、简体中文或 English；切换后立即生效并保存，所有设置项和新增功能的说明都提供中英文。 / Added a **Language** selector at the very top of the settings page with Follow Obsidian, Simplified Chinese, and English options. The choice applies immediately, is saved, and all settings plus new feature toggles include English and Chinese copy.
- **拆分节点 / Split node**：选中单个原生文本节点后，可从弹出面板选择按每行、按空行或按分隔符（`---`）拆分。不创建分组；片段从原位置向下排列，宽度不小于默认新建文本节点宽度，高度自动适应内容。 / Split one native text card by every line, by blank lines, or by standalone `---` lines from a mouse-selectable panel. No groups are created, fragments stack downward, each is at least the default new-node width, and heights fit the content.
- **合并节点 / Merge nodes**：选中两个或更多原生文本节点后，可选择「合并后，贴着合」（单换行连接）或「合并后，隔着合」（空行连接）。按从上到下的顺序合并，沿用最上方节点的位置、颜色和样式，宽度取所选最大值。 / Merge two or more native text cards from top to bottom, either tightly with single line breaks or spaced with blank lines. The result keeps the top node's position, color, and style, and uses the widest selected width.
- **分组成员锁定 / Lock group membership**：选中分组后点击工具栏锁按钮，即可固定成员组合；分组右上角显示锁角标，按钮变为解锁。锁定的是成员关系而不是位置：成员仍可单独移动，移动分组时锁定的成员会一起移动；分组重叠时不会把其他锁定分组的成员误拉走。未锁定时仍按原生方式向内添加节点，解锁即恢复原生行为。锁定记录随白板保存并支持撤销／重做。 / Lock or unlock group membership from the Canvas toolbar. This locks the member combination, not positions, so members can still be moved individually but stay with their group and cannot be stolen when groups overlap. Unlocked groups keep native behavior and accept nodes by position; locks persist in the `.canvas` file and support undo/redo.
- **插件工具栏按钮排序 / Custom plugin toolbar order**：设置页顶部语言选项下方可拖动或使用上下箭头调整本插件追加的按钮顺序，默认顺序为「锁定／解锁分组、增强样式、翻转边方向、拆分节点、合并节点、高清导出 PNG」。顺序自动保存并支持恢复默认；Obsidian 原生按钮完全不动。 / Reorder only the six buttons added by Canvas Enhancer by dragging or using up/down arrows. Changes save automatically, persist across reloads, and can be reset to default; Obsidian's native toolbar buttons are never moved or modified.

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

### Locking group membership

- Select a group and click the lock button on the canvas toolbar to lock which nodes belong to that group. A small lock badge appears at the group’s top-right corner, and the toolbar button changes to an unlock icon.
- This locks the **combination**, not positions: individual nodes can still be rearranged. Moving the locked group brings all members captured at lock time along with it, even if one was moved outside the group rectangle.
- If groups overlap, a locked group keeps its own members and never pulls in nodes owned by another locked group. Dragging any group respects membership locked on either side, so mixing groups cannot steal protected nodes.
- Before locking, a group behaves natively and accepts nodes placed inside it. After locking, its membership is fixed: newly placed nodes are not absorbed until you unlock it. Unlocking restores native geometric grouping.
- Disable or re-enable the feature under **Settings → Community plugins → Tommyuan Canvas Enhancer → Action enhancements → Lock group members**. Existing locks are kept while the feature is disabled and take effect again when re-enabled. Locking is an undoable, persistent change to the canvas.

### Splitting and merging text nodes

- **Split node** appears when exactly one native text card is selected. Clicking the split icon opens a small panel with three mouse-selectable choices: split by every line, split at blank lines, or split at standalone `---` lines. No groups are created.
- Split results are independent text cards stacked directly below the original card. Each card is at least as wide as Obsidian's default new text card (250 px), grows for longer lines, and is tall enough for its wrapped text.
- **Merge nodes** appears when two or more native text cards are selected. Its panel offers **贴着合** (join with single line breaks) and **隔着合** (join with a blank line between cards).
- Nodes are read from top to bottom. The merged card stays at the top card's position, uses the widest selected card's width (at least the default width), and keeps the top card's color and style.
- Both features can be disabled independently under **Settings → Community plugins → Tommyuan Canvas Enhancer → Action enhancements**. They can also be opened from the command palette, and the operations can be undone and redone with Obsidian's native history.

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

### Settings language

- Switch the plugin settings page between English and Simplified Chinese from the **Language** dropdown at the very top.
- **Follow Obsidian** is the default. It uses Simplified Chinese when Obsidian is set to a Chinese language and English for all other interface languages.
- The language choice is saved with your plugin settings. Your existing feature settings are preserved when you switch languages.

### Custom toolbar button order

- Reorder only the buttons added by Canvas Enhancer from the **Plugin toolbar button order** section at the top of the plugin settings, directly below Language.
- Drag a row by its handle, or use the up and down arrow buttons. The order is saved immediately and restored after reopening or reloading the plugin.
- The buttons still appear or hide automatically according to the current selection and feature switches. **Reset to default order** restores the original plugin arrangement.
- Obsidian’s native toolbar buttons are never moved or modified; the plugin’s buttons always remain in their own group after the native buttons.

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
| Lock or unlock a group’s membership | Select the group and click the lock / unlock button on the canvas toolbar. |
| Split a text card | Select one text card, click the split icon, then choose how to split it. |
| Merge text cards | Select two or more text cards, click the merge icon, then choose how to join them. |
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

**Tommyuan Canvas Enhancer** 是一个增强 Obsidian 原生白板的插件，所有处理都在本地完成。插件设置页面支持简体中文和英文：默认跟随 Obsidian 的界面语言，也可在设置页最顶部的「界面语言」中手动切换；其余操作界面目前仍为简体中文。

主要功能：

- **节点与连线样式**：节点可设圆形、菱形、六边形，边框可设虚线、点线、无边框及粗细；连线可设虚线、波浪线、流动虚线和粗细；新拖出的连线可继承起点节点的颜色；可扩充原生颜色选择器。
- **布局与连接**：所选节点可网格整理；可翻转连线方向、选择相连节点并逐层扩展；`Alt` + 点击空白处可移动所选节点；`Ctrl+G` / `Cmd+G` 可快速把所选节点创建为原生分组。
- **高亮与导航**：选中节点时高亮关联连线；右下角可折叠小地图；可用滚轮以鼠标位置为中心缩放，并可突破原生的最远缩小限制查看整张白板。
- **白板内精确搜索**：在白板中按 `Ctrl+F` / `Cmd+F` 打开，默认按字面量匹配并统计数量，支持区分大小写、全词和正则表达式；可搜索卡片文字、Markdown 正文、连线标签、分组标签与链接，并在小地图和画布上标记命中位置。
- **高清 PNG 导出**：将所选内容以最高 2 倍倍率导出为 PNG，超大选区会自动降低倍率；可指定仓库内保存文件夹及带日期、时间、白板名称占位符的文件名，不覆盖旧文件。
- **自定义对齐快捷键**：可自行设置按键序列，快速执行对齐、排列、分布和拉伸。
- **插件工具栏按钮排序**：设置页顶部「界面语言」下方新增排序界面，可拖动行左侧手柄或点击上下箭头，仅调整本插件追加的按钮顺序，默认依次为「锁定／解锁分组、增强样式、翻转边方向、拆分节点、合并节点、高清导出 PNG」。顺序自动保存，重开或重载后仍保留，也可一键恢复默认；按钮仍按当前选择与功能开关自动显示或隐藏，Obsidian 原生按钮的位置和顺序完全不变。
- **锁定分组成员**：选中分组后点击工具栏锁按钮，分组右上角会出现锁角标，按钮变为解锁图标。锁定的是组合关系而非位置：成员仍可单独移动，移动分组时锁定的成员会一起移动；多个分组重叠时，无论拖动哪一方，都不会把已受保护的成员误拉走。未锁定时仍可通过位置添加节点，锁定后新增节点不再自动纳入，解锁即恢复原生行为。可在 **设置 → 第三方插件 → Tommyuan Canvas Enhancer → 操作增强 → 锁定分组成员** 中启用或停用；停用不会删除已有锁数据。锁定、解锁支持撤销 / 重做并随白板保存。
- **拆分节点**：选中单个原生文本卡片，点击浮动工具栏的拆分图标，在弹出的小面板中选择以每行、以空行或以独立成行的分隔符（`---`）拆分。不会创建分组；拆分结果在原位置下方依次排列，每个节点的宽度不小于新建文本节点的默认宽度（250 px），高度自动适应内容。
- **合并节点**：选中两个或更多原生文本卡片，点击合并图标，选择「合并后，贴着合」（单换行连接）或「合并后，隔着合」（空行连接）。节点按从上到下的顺序合并，结果沿用最上方节点的位置、颜色与样式，宽度取所选节点中的最大值（不小于默认宽度）。
- 拆分与合并可分别在 **设置 → 第三方插件 → Tommyuan Canvas Enhancer → 操作增强** 中关闭，可使用 Obsidian 原生撤销 / 重做恢复操作。目前仅支持原生文本节点。

安装方式：上架后可在 Obsidian 的 **设置 → 第三方插件 → 浏览** 中搜索 **Tommyuan Canvas Enhancer**；也可以从 GitHub Release 下载 `main.js`、`manifest.json`、`styles.css`，放到库的 `.obsidian/plugins/tommyuan-canvas-enhancer/` 文件夹后启用。

本项目采用 [MIT 许可证](LICENSE)。
