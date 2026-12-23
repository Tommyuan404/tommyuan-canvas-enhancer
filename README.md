# Tommyuan Canvas Enhancer

## 中文说明

作者：Tommyuan

**Tommyuan Canvas Enhancer** 是一个增强 Obsidian 原生白板的插件，所有处理都在本地完成。插件设置页面支持简体中文和英文：默认跟随 Obsidian 的界面语言，也可在设置页最顶部的「界面语言」中手动切换；其余操作界面目前仍为简体中文。

主要功能：

- **节点与连线样式**：节点可设圆形、菱形、六边形，边框可设虚线、点线、无边框及粗细；连线可设虚线、波浪线、流动虚线和粗细；新拖出的连线可继承起点节点的颜色；可扩充原生颜色选择器。
- **布局与连接**：所选节点可网格整理；可翻转连线方向、选择相连节点并逐层扩展；`Alt` + 点击空白处可移动所选节点；`Ctrl+G` / `Cmd+G` 可快速把所选节点创建为原生分组；连线时可将目标节点吸附范围增强为原来的 3 倍，缩得很小时仍保证约 12 屏幕像素的有效吸附半径（默认开启，可在「操作增强 → 连线时增强节点吸附范围」关闭）。
- **高亮与导航**：选中节点时高亮关联连线；右下角可折叠小地图；可用滚轮以鼠标位置为中心缩放，并可突破原生的最远缩小限制查看整张白板。
- **左下角缩放倍率**：每个白板视图左下角实时显示当前缩放百分比，滚轮、按钮、快捷键、缩放动画与「缩放至适合」都会同步更新；只是只读浮层，不拦截鼠标、不参与缩放。可在 **设置 → 第三方插件 → Tommyuan Canvas Enhancer → 滚轮缩放 → 左下角显示缩放倍率** 中关闭（默认开启）。
- **领域模式（缩远看分组结构，放大看内容）**：开启后（默认开启），缩小画布到设定阈值以内时，按 Obsidian 原生「创建分组」的标题阅读结构：所有有标题的分组——无论最外层还是任意嵌套内层——都在同一时刻以大字居中显示在各自范围的中央，同时暂时隐藏最外层分组内的卡片内容、所有连线（含线身与箭头）及连线标签，不再出现悬空的连线注释；未命名分组不产生标题，普通文件／文本节点自身也不会成为领域标题。一个阈值统一控制全部层级：只要缩放不超过它，外层和内层大标题同时出现；放大超过它，全部一起收起并立即完全恢复原生画布，连线和标签也随之恢复，没有单独的内层阈值或分段切换。可在 **设置 → 第三方插件 → Tommyuan Canvas Enhancer → 领域模式** 中调节开关、“缩到多小开始显示大标题”（%）、是否同时显示原生左上角分组标题与“居中大标题最大有多大（像素）”。「同时显示原生分组左上角标题」默认开启：原生彩色小标签（包括外层与各层嵌套子分组）与居中大标题并存，方便辨认颜色和完整层级，代价是每个显示大标题的分组都会同时出现左上角小标签与中央大标题两个同名标题；关闭后只保留居中标题，左上角原生标签隐藏。所有居中大标题始终单行显示、不换行；标题太长或分组范围太小会自动缩小字号来放进分组内。只改变显示，不改动任何分组、卡片或连线数据。
- **白板内精确搜索**：在白板中按 `Ctrl+F` / `Cmd+F` 打开，默认按字面量匹配并统计数量，支持区分大小写、全词和正则表达式；可搜索卡片文字、Markdown 正文、连线标签、分组标签与链接，并在小地图和画布上标记命中位置。
- **高清 PNG 导出**：将所选内容以最高 2 倍倍率导出为 PNG，超大选区会自动降低倍率；可指定仓库内保存文件夹及带日期、时间、白板名称占位符的文件名，不覆盖旧文件。
- **自定义对齐快捷键**：可自行设置按键序列，快速执行对齐、排列、分布和拉伸。
- **插件工具栏按钮排序**：设置页顶部「界面语言」下方新增排序界面，可拖动行左侧手柄或点击上下箭头，仅调整本插件追加的按钮顺序，默认依次为「锁定／解锁分组、增强样式、翻转边方向、拆分节点、合并节点、高清导出 PNG」。顺序自动保存，重开或重载后仍保留，也可一键恢复默认；按钮仍按当前选择与功能开关自动显示或隐藏，Obsidian 原生按钮的位置和顺序完全不变。
- **锁定分组成员**：选中分组后点击工具栏锁按钮，分组右上角会出现锁角标，按钮变为解锁图标。锁定的是组合关系而非位置：成员仍可单独移动，移动分组时锁定的成员会一起移动；多个分组重叠时，无论拖动哪一方，都不会把已受保护的成员误拉走。未锁定时仍可通过位置添加节点，锁定后新增节点不再自动纳入，解锁即恢复原生行为。可在 **设置 → 第三方插件 → Tommyuan Canvas Enhancer → 操作增强 → 锁定分组成员** 中启用或停用；停用不会删除已有锁数据。锁定、解锁支持撤销 / 重做并随白板保存。
- **拆分节点**：选中单个原生文本卡片，点击浮动工具栏的拆分图标，在弹出的小面板中选择以每行、以空行或以独立成行的分隔符（`---`）拆分。不会创建分组；拆分结果在原位置下方依次排列，每个节点的宽度不小于新建文本节点的默认宽度（250 px），高度自动适应内容。
- **合并节点**：选中两个或更多原生文本卡片，点击合并图标，选择「合并后，贴着合」（单换行连接）或「合并后，隔着合」（空行连接）。节点按从上到下的顺序合并，结果沿用最上方节点的位置、颜色与样式，宽度取所选节点中的最大值（不小于默认宽度）。
- 拆分与合并可分别在 **设置 → 第三方插件 → Tommyuan Canvas Enhancer → 操作增强** 中关闭，可使用 Obsidian 原生撤销 / 重做恢复操作。目前仅支持原生文本节点。

安装方式：可在 Obsidian 的 **设置 → 第三方插件 → 浏览** 中搜索 **Tommyuan Canvas Enhancer** 安装；也可以从 GitHub Release 下载 `main.js`、`manifest.json`、`styles.css`，放到库的 `.obsidian/plugins/tommyuan-canvas-enhancer/` 文件夹后启用。

本项目采用 [MIT 许可证](LICENSE)。

## 更新日志

这里按本地发布日期记录每个日期新增的功能。

### 2026-12-24 · v0.11.1

- **领域模式修复**：缩到阈值以内时，连线、箭头与连线注释（标签）现在会和普通卡片内容一起隐藏，只留下分组结构区域与居中大标题，不再出现没有卡片对应的悬空注释；放大超过阈值或退出领域模式后，连线与标签立即按原生方式完整恢复。只改变显示，不改动白板数据。

### 2026-12-24 · v0.11.0

- **连线时增强节点吸附范围**：从节点连接点拖出新连线，或拖动已有连线端点改接其他节点时，目标吸附范围扩大到原生的 3 倍（原生约 15 → 增强后约 45 个画布单位）；画布缩得很小时仍保证约 12 个屏幕像素的有效吸附半径，不会跟着画布缩到几乎点不中。只影响拖动连线时的目标吸附，不改变拖动节点时的对象吸附、网格对齐、已有连线或任何白板数据。默认开启，可在「操作增强 → 连线时增强节点吸附范围」关闭。
- **设置与文档**：设置页和 README 同步补充连线吸附增强的开关、作用范围与中英文说明。

### 2026-12-24 · v0.10.0

- **领域模式（缩远看分组结构）**：缩到设定阈值以内时，原生「创建分组」的标题以大字居中显示在各自范围中央，并暂时隐藏最外层分组内的卡片内容；外层与任意嵌套内层使用同一个阈值，同时出现、同时收起，放大超过阈值立即完全恢复原生画布。未命名分组与普通文件／文本节点不参与。支持同时保留原生彩色左上角分组标题；居中大标题始终单行、过长自动缩小，极小分组也不再溢出边界。
- **左下角实时缩放倍率**：每个白板视图左下角显示当前缩放百分比，滚轮、按钮、快捷键、缩放动画与「缩放至适合」实时同步，扩展缩小范围也能精确显示；只读浮层，不拦截鼠标、不改数据。可在「滚轮缩放」设置中关闭。
- **领域模式设置**：提供「缩到多小开始显示大标题」「居中大标题最大有多大（像素）」「同时显示原生分组左上角标题」等选项；数值项同时支持拖动滑块和直接在右侧输入框填写数字，自动取整、限制范围并保存。
- **Alt 点击移动分组修复**：只选中分组时不再只移动外框，会带上分组当前包含的嵌套分组与文本节点一起移动，并继续遵守分组成员锁定规则。
- **文档更新**：中英文 README 补充领域模式、缩放倍率与设置说明。

### 2026-12-24 · v0.9.0

- **设置页语言切换**：设置页最顶部新增「界面语言」，可选择跟随 Obsidian、简体中文或 English；切换后立即生效并保存，所有设置项和新增功能的说明都提供中英文。
- **拆分节点**：选中单个原生文本节点后，可从弹出面板选择按每行、按空行或按分隔符（`---`）拆分。不创建分组；片段从原位置向下排列，宽度不小于默认新建文本节点宽度，高度自动适应内容。
- **合并节点**：选中两个或更多原生文本节点后，可选择「合并后，贴着合」（单换行连接）或「合并后，隔着合」（空行连接）。按从上到下的顺序合并，沿用最上方节点的位置、颜色和样式，宽度取所选最大值。
- **分组成员锁定**：选中分组后点击工具栏锁按钮，即可固定成员组合；分组右上角显示锁角标，按钮变为解锁。锁定的是成员关系而不是位置：成员仍可单独移动，移动分组时锁定的成员会一起移动；分组重叠时不会把其他锁定分组的成员误拉走。未锁定时仍按原生方式向内添加节点，解锁即恢复原生行为。锁定记录随白板保存并支持撤销／重做。
- **插件工具栏按钮排序**：设置页顶部语言选项下方可拖动或使用上下箭头调整本插件追加的按钮顺序，默认顺序为「锁定／解锁分组、增强样式、翻转边方向、拆分节点、合并节点、高清导出 PNG」。顺序自动保存并支持恢复默认；Obsidian 原生按钮完全不动。

---

## About

Enhance Obsidian Canvas with richer node and edge styles, a semantic Domain mode that centers nested group titles when zoomed out, a live zoom percentage indicator, stronger edge-connection snapping, text splitting and merging, locked group membership, practical layout tools, a collapsible minimap, precise in-canvas search, high-resolution PNG export, and customizable plugin toolbar order.

The plugin works locally inside Obsidian. Its settings page supports English and Simplified Chinese: it follows Obsidian's interface language by default, and you can change it from **Language** at the top of the settings page. Other on-screen controls are currently in Simplified Chinese.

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
- While dragging a new edge from a node or reconnecting an existing edge endpoint, target-node snapping can be tripled, with an effective radius of at least about 12 screen pixels when zoomed far out (enabled by default under **Action enhancements → Stronger node snapping while connecting edges**). It only affects edge-drag target snapping; moving-node snapping and grid alignment stay native.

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
- Each canvas view shows its live zoom percentage in a compact read-only badge at the bottom-left corner. Wheel zooming, buttons, shortcuts, animations, and Zoom to fit all update it in real time without intercepting pointer input. Disable it under **Settings → Community plugins → Tommyuan Canvas Enhancer → Wheel zoom → Show zoom percentage in the bottom-left corner** (enabled by default).

### Domain mode

- Zoomed-out group structure, zoomed-in content. Domain mode works on the titles of native Obsidian groups (the ones created with **Create group**), not on file or text cards. When the canvas zoom is at or below the configured threshold, every labeled group is represented by a large title centered in its own group range; card contents inside the outermost groups, along with all connections (lines and arrowheads) and edge labels, are temporarily hidden, leaving the structural regions and their titles. Zoom back past the threshold to restore the cards, connections, and labels together. Unnamed groups produce no title, and file or text cards never become domain titles themselves.
- One threshold governs every nesting level. At or below the configured zoom, the outermost and all nested inner group titles are displayed at the same time; zoom past it and every centered title disappears together as the fully native canvas returns. There is no separate inner threshold and no staged hand-off from outer titles to inner titles.
- Titles counteract canvas zoom so they stay legible while zoomed out, and never exceed the configured on-screen maximum font size. Every centered title always stays on a single line and never wraps; long titles or small ranges automatically shrink to fit inside the group.
- **Also show native top-left group titles** is enabled by default: native colored top-left labels, including the outermost group and nested child groups at every depth, coexist with the centered titles. This makes group colors and the full hierarchy easy to read at a glance; the trade-off is that every labeled group showing a large centered title appears twice, once in its native top-left pill and once at the center. Turn this option off to keep only the centered titles and hide all native top-left labels while Domain mode is active.
- Configure the feature under **Settings → Community plugins → Tommyuan Canvas Enhancer → Domain mode**: toggle it on or off, choose whether native top-left group titles stay visible alongside centered titles, set the zoom threshold (%) for entering Domain mode, and set the maximum group-title font size in pixels. It is enabled by default, is display-only, and never modifies groups, cards, edges, or any other canvas data.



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
| See group structure when zoomed out | Zoom out to the Domain mode threshold: outermost and all nested inner group titles appear centered at the same time. Zoom back past the threshold to restore the native canvas. Adjust the threshold and maximum group-title font size in Domain mode settings. |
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
