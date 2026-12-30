# Tommyuan Canvas Enhancer

[中文说明](#中文说明) · [English](#english)

## 中文说明

作者：Tommyuan · 当前版本：**v0.32.1**（最低 Obsidian 1.16.2）

**Tommyuan Canvas Enhancer** 让 Obsidian 白板更清晰、更好看、更顺手：**缩远看结构，放大看内容**；样式、分组、布局、搜索与导出也一并增强。插件完全在本地运行，每个功能都可以在 **设置 → 第三方插件 → Tommyuan Canvas Enhancer** 中单独开关。

### 主要功能

- **领域模式：缩远看结构，放大看内容**
  缩小白板时，各个已命名分组变成居中的大标题，让你一眼看清整张白板的结构；放大后立即恢复原生画布。可选 **模式 A：大标题独显**（暂时隐藏组内卡片与内部连线，只看分组结构）或 **模式 B：共存渐显**（保留组内内容，标题与内容随缩放平滑淡入淡出）。触发缩放比例、标题最大字号、是否同时显示原生分组标签、标题是否跟随分组颜色都可以调整。

- **超清 PNG 导出：最高 400%，再大也能导**
  把所选内容渲染成最高 **400%** 的超清 PNG。选区太大也不会报错或把整板压成模糊缩略图：自动输出 **1 张全景总览 + 多张按内容分幅的高清细节图**。可固定 100%–400% 的导出倍率，实时查看进度并随时取消，也可指定保存文件夹和文件名格式。选中分组时，会自动连同组内全部内容一起导出。

- **白板样式：让节点与连线更好看**
  节点可设为圆形、菱形或六边形；边框可选虚线、点线、无边框并调整粗细；连线可选虚线、波浪线、流动虚线并调整粗细。可扩充原生颜色选择器，为深色 / 浅色主题分别自定义节点边框、分组边框、连线与箭头、分组左上角标签背景的默认颜色；还可加深节点底色、为整个白板统一自定义字体（桌面版）。新拖出的连线可以继承起点节点或终点（出口）节点的颜色，两种继承方式二选一。

- **对齐与布局：整理白板更省力**
  用鼠标拖动节点或分组时，会自动吸附到附近对象的左 / 中 / 右、上 / 中 / 下对齐线，并显示参考线。执行对齐、分布或排列时，分组边框与组内全部成员作为一个整体移动，节点与分组都能精确对齐。另有网格整理、翻转连线方向、逐层选择相连节点，以及可自定义按键序列的对齐快捷键。

- **分组工具：创建、命名、锁定都更顺手**
  按 `Ctrl+G` / `Cmd+G` 快速把所选节点创建为分组，可自定义新建分组四周的留白（0–200 px，默认 40 px），新建分组的名称默认留空，创建时还会忽略误选的连线；双击分组边框即可直接重命名。**锁定分组成员**后，成员仍可自由移动和缩放，分组边框会实时跟随并保留原有留白；按住 `Alt` 点击，可把节点或分组**并入、拉出或转移**到不同的锁定分组，支持框选或按住 Shift 批量锁定 / 解锁。

- **文本卡片：一键拆分与合并**
  选中一张原生文本卡片，可按每行、空行或独立成行的 `---` 拆成多张；选中两张及以上原生文本卡片，可按从上到下的顺序合并为一张，并选择用单换行或空行连接。

- **搜索与导航：大板也能快速定位**
  按 `Ctrl+F` / `Cmd+F` 在白板内精确搜索卡片文字、Markdown 正文、连线与分组标签及链接，支持区分大小写、全词和正则表达式，命中位置会在小地图与画布上同步高亮。另有可折叠小地图、滚轮以鼠标位置为中心缩放、突破原生最远缩小限制查看整张白板、左下角实时缩放倍率、按 `Esc` 回到最新全局视野，以及连线时增强目标节点吸附范围。

- **框选连线：批量改色、批量删除**
  在空白处拖出选框时，除了原生节点，碰到或框住的可见连线也会被选中，可以像多选一样一次改色或按 `Delete` 批量删除，不必逐根点击。设置中也可以把当前白板的全部连线一键重置为原生默认色，或统一改为自定义颜色。

- **界面自定义：按你的习惯来**
  可把「添加卡片、添加笔记、添加媒体文件」按钮移到白板右侧控制栏，重排或隐藏右侧栏的全部 12 个控件；也可以调整插件工具栏按钮的顺序。桌面版从右侧添加或拖入 Markdown 笔记时，新卡片会自动按 Obsidian 的笔记行宽完整展开全文。

设置页支持 **简体中文 / English**，默认跟随 Obsidian 的界面语言；其余操作界面目前仍为简体中文。

**安装**：在 Obsidian 的 **设置 → 第三方插件 → 浏览** 中搜索 **Tommyuan Canvas Enhancer** 安装并启用；也可以从 GitHub Release 下载 `main.js`、`manifest.json`、`styles.css`，放入库的 `.obsidian/plugins/tommyuan-canvas-enhancer/` 文件夹后启用。

本项目采用 [MIT 许可证](LICENSE)。

## 更新日志

按版本记录主要变化，最新在前。

- **v0.32.1**（2026-12-29）修复社区审核的构建一致性警告；发布改为 GitHub Actions 自动构建，功能不变。
- **v0.32.0**（2026-12-29）`Alt` + 点击可把节点、未锁分组或已锁分组从锁定分组中拉出，也可直接转入另一个锁定分组；原分组自动收紧边框，成员全部拉出后自动解锁并留在原位。
- **v0.31.0**（2026-12-29）新增 `Alt` + 点击并入锁定分组：移入的节点或整个分组自动成为目标分组的成员，目标保持原有留白并重新贴合边框。
- **v0.30.1**（2026-12-29）拖动吸附时，中心对齐线使用更醒目的紫色，普通边缘参考线沿用原生样式；吸附位置不变。
- **v0.30.0**（2026-12-29）新增鼠标拖动智能吸附对齐：拖动节点或分组时自动吸附到附近对象的对齐线，显示参考线并保持吸附位置；拖动分组时成员整体随行。
- **v0.29.0**（2026-12-29）修正水平居中与垂直居中的方向；开启「优化分组对齐」时，组内对象以所在的未锁定外层分组中心为基准居中。
- **v0.28.0**（2026-12-29）居中对齐支持半像素坐标，节点与奇数尺寸的锁定分组也能精确共心，撤销、重做和重开后仍然保持。
- **v0.27.2**（2026-12-29）修复嵌套锁定分组未随外层分组一起对齐移动的问题。
- **v0.27.1**（2026-12-29）调整设置页顺序：「优化分组对齐」移到「启用对齐快捷键」上方，功能不变。
- **v0.27.0**（2026-12-29）新增「优化分组对齐」：对齐、分布或排列时，分组边框与其全部成员作为一个整体移动，保持组内布局与锁定留白。
- **v0.26.0**（2026-12-29）新增「连线继承出口节点颜色」：新连线继承终点节点的颜色；与原有的「连线继承节点颜色」互斥，只能开启其一。
- **v0.25.0**（2026-12-28）锁定分组支持框选或按住 Shift 批量操作：即使同时选中节点和连线，也能一次锁定或解锁多个分组，嵌套与重叠分组均可处理。
- **v0.24.0**（2026-12-28）锁定分组的边框实时跟随成员：成员移动或缩放时，边框立即向外扩展或向内收紧，并始终保留锁定时的留白。
- **v0.23.2**（2026-12-28）修复右侧栏重复的搜索按钮；插件热重载后自动恢复右侧控制栏。
- **v0.23.1**（2026-12-28）清理社区审核的样式警告，功能不变。
- **v0.23.0**（2026-12-28）全新设置页：八个标签分区，操作更清晰；默认颜色支持深色 / 浅色主题分别自定义，可用系统色盘选色；新增当前白板连线批量改色与重置；移除关联边高亮。
- **v0.22.2**（2026-12-27）改由干净的 Linux 环境构建发布包，确保与社区审核一致；功能不变。
- **v0.22.1**（2026-12-27）清理社区审核的源码警告，改用 Obsidian 界面 API 与声明式设置，功能不变。
- **v0.22.0**（2026-12-27）整合此前开发版的全部功能：白板统一自定义字体（桌面版）、节点底色加深、`Esc` 回到最新全局视野、白板右侧控制栏自定义、拖入 Markdown 笔记自动完整显示；创建分组时可忽略误选连线，并自动清理组名首尾空白。
- **v0.14.1**（2026-12-26）修复只选中分组导出时只剩空框的问题：现在会自动带上组内全部卡片、图片与嵌套分组。
- **v0.14.0**（2026-12-26）新增框选连线：框选时同时选中碰到的可见连线，可批量改色或删除；按真实曲线判断，按住 Shift 可切换选中。
- **v0.13.0**（2026-12-26）超清 PNG 导出升级：单张最高 400%；超大选区自动输出一张全景总览加多张高清细节图，并支持固定倍率、实时进度、取消与导出清单。
- **v0.12.0**（2026-12-24）领域模式新增「模式 B：共存渐显」，可调内容起始透明度；新增双击分组边框重命名；新建分组可自定义留白（0–200 px），名称默认留空；领域模式可保留跨分组连线，新增交叉淡化动画与标题跟随分组颜色开关（默认关闭）。
- **v0.11.1**（2026-12-24）修复领域模式：缩小后连线、箭头与标签会和卡片内容一起隐藏，放大后完整恢复。
- **v0.11.0**（2026-12-24）连线时的目标节点吸附范围扩大到原来的 3 倍，缩小时仍保持约 12 屏幕像素的有效范围。
- **v0.10.0**（2026-12-24）新增领域模式：缩远时以居中大标题展示各分组结构，放大恢复内容；新增左下角实时缩放倍率；修复 `Alt` + 点击移动分组时未带上组内成员的问题。
- **v0.9.0**（2026-12-24）设置页支持简体中文、English 或跟随 Obsidian；新增拆分节点、合并节点、锁定分组成员与插件工具栏按钮排序。

## English

**Tommyuan Canvas Enhancer** makes Obsidian Canvas clearer, better looking, and easier to work with: **see the structure when zoomed out, see the content when zoomed in**, with extra styling, grouping, layout, search, and export tools. Everything runs locally, and every feature can be switched on or off under **Settings → Community plugins → Tommyuan Canvas Enhancer**.

### Features

- **Domain mode — structure when zoomed out, content when zoomed in.**
  Zoom out and every named group becomes a large centered title, giving you the structure of the whole board at a glance. Zoom back in and the native canvas returns. Choose **Mode A — Large titles only**, which temporarily hides grouped cards and internal connections, or **Mode B — Coexist fade**, which keeps grouped content visible while titles and content fade smoothly as you zoom. You can tune the zoom threshold, maximum title size, native top-left group labels, and whether titles match their group colors.

- **Ultra-high-resolution PNG export — up to 400%, no selection too large.**
  Export selected content as a crisp PNG rendered natively at up to **400%**. Oversized selections no longer fail or turn into blurry thumbnails: the exporter writes **one complete overview plus multiple content-aware detail panels**. Pin a scale from 100% to 400%, watch live progress, cancel at any time, and choose the export folder and file name pattern. Selecting a group automatically exports everything inside it.

- **Canvas styling that fits your taste.**
  Give nodes a circular, diamond, or hexagonal shape; style borders as dashed, dotted, or borderless and adjust thickness; style edges as dashed, wavy, or animated flowing lines and adjust thickness. Extend the native color picker, set separate default colors for node borders, group borders, edges and arrowheads, and top-left group-label backgrounds in dark and light themes, deepen node backgrounds, and apply one custom font across the canvas (desktop). New edges can inherit the color of either their source node or their destination (exit) node — the two options are mutually exclusive.

- **Smart alignment and layout — tidy boards with less effort.**
  Drag a node or group with the mouse and it snaps to nearby left / center / right and top / middle / bottom alignment lines, with guides shown. When aligning, distributing, or arranging, each group frame moves as one unit with all of its members, so nodes and groups line up precisely. Also includes grid tidying, reversing edge direction, selecting connected nodes layer by layer, and custom key sequences for alignment shortcuts.

- **Better groups — create, name, and lock with ease.**
  Press `Ctrl+G` / `Cmd+G` to wrap selected nodes in a group. You can customize the padding around new groups (0–200 px, default 40 px), new groups start with a blank name, selected edges are ignored when creating a group, and double-clicking a group frame renames it right away. **Lock group membership** to keep members together: they can still be moved and resized freely while the group frame follows in real time and keeps its padding. Hold `Alt` and click to **join, pull out of, or transfer** nodes and groups between locked groups; marquee or Shift-select multiple groups to lock or unlock them in batches.

- **Split and merge text cards in one click.**
  Select one native text card to split it by every line, by blank lines, or at standalone `---` lines. Select two or more native text cards to merge them from top to bottom, joined with single line breaks or with a blank line between them.

- **Search and navigation — find anything on a large board.**
  Press `Ctrl+F` / `Cmd+F` to search card text, Markdown note bodies, edge and group labels, and links directly on the canvas. Case-sensitive, whole-word, and regular-expression search are supported, and matches are highlighted on both the minimap and the canvas. Also includes a collapsible minimap, mouse-wheel zoom centered on the pointer, zooming out further than native for a full overview, a live zoom percentage at the bottom-left, `Esc` to return to the latest global view, and stronger target-node snapping while connecting edges.

- **Marquee-select edges for batch recoloring and deletion.**
  Drag a selection rectangle on empty canvas and the visible edges it touches are selected alongside the native nodes, so you can recolor or press `Delete` to remove many connectors at once. From settings you can also reset every edge on the current canvas to its native default color or recolor them all with one custom color.

- **Make the interface yours.**
  Move the Add card, Add note, and Add media buttons to the right-side control bar, and reorder or hide any of its 12 controls. You can also rearrange the plugin's own toolbar buttons. On desktop, newly added or dropped Markdown notes open fully expanded at your Obsidian note line width.

The settings page supports **English and Simplified Chinese**, following Obsidian's interface language by default. Other on-screen controls are currently in Simplified Chinese.

### Installation

**From Obsidian Community plugins**

1. Open **Settings → Community plugins** in Obsidian.
2. Select **Browse** and search for **Tommyuan Canvas Enhancer**.
3. Select **Install**, then **Enable**.

**Manual installation**

1. Download `main.js`, `manifest.json`, and `styles.css` from the matching GitHub Release.
2. Create this folder inside your vault:

   ```text
   <your-vault>/.obsidian/plugins/tommyuan-canvas-enhancer/
   ```

3. Put the three files in that folder.
4. Reload Obsidian, then enable **Tommyuan Canvas Enhancer** under **Settings → Community plugins**.

### Data and privacy

- The plugin runs locally and does not require an account or transmit vault content.
- Plugin settings are stored by Obsidian in the vault's plugin data.
- Custom node and edge styles are stored in the `.canvas` file in an `enhancer` field. As with any plugin that extends Obsidian's file format, keep normal backups and avoid opening the same board simultaneously with tools that may discard unknown fields.

### Development

Requirements: Node.js and npm.

```sh
npm install
npm run lint
npm run typecheck
npm run build
```

`npm run build` bundles `src/main.ts` into `main.js` at the project root. Use `npm run dev` to rebuild while editing. Release assets are `main.js`, `manifest.json`, and `styles.css`.

### License

[MIT](LICENSE)
