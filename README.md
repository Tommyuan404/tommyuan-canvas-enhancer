# Tommyuan Canvas Enhancer

## 中文说明

作者：Tommyuan

当前版本：**v0.32.1**（最低 Obsidian 1.16.2）

**Tommyuan Canvas Enhancer** 是一个增强 Obsidian 原生白板的插件，所有处理都在本地完成。插件设置页面支持简体中文和英文：默认跟随 Obsidian 的界面语言，也可在设置页最顶部的「界面语言」中手动切换；其余操作界面目前仍为简体中文。

主要功能：

- **白板统一自定义字体（桌面版）**：设置 → 样式增强 → 白板统一字体。文本卡片、Markdown 笔记卡片及属性区、文件／图片标签、原生分组标题、领域模式大标题、连线标签和编辑输入区统一使用选定字体；数学公式保留专用数学字体。字体文件放在插件目录的 `fonts` 文件夹，支持 `.ttf`、`.otf`、`.woff`、`.woff2`，单个最大 80MB；可点「导入字体」复制并立即应用，也可点「打开字体文件夹」直接管理文件。下拉框实时扫描文件夹，只列 Obsidian 默认字体与文件夹中实际存在的受支持字体；重载后保持选择。只改显示，不写白板文件。
- **节点底色加深**：设置 → 样式增强 → 节点底色加深，独立开关，强度 0–100 可拖动滑块或输入数字。暗色主题下未设色节点随强度向纯黑加深，彩色节点保留各自色相并加深；亮色主题使用更实的浅底。只影响普通节点卡片底部背景，不改白板背景、分组、连线、文字或形状，关闭后恢复原生并保留数值。
- **Esc 回到最新全局视野**：什么都没选、也没在编辑时按 `Esc`，按此刻的全部内容重新适配并居中；后来新增、移动、改过大小的节点也算。有选中项、正在编辑、搜索框或菜单打开时，先保留原生 `Esc` 行为。只改变视野，不保存或撤销白板内容。设置 → 滚轮缩放 → 按 Esc 回到全局视野。
- **添加按钮移至白板右侧栏**：把底部中间的「添加卡片、添加笔记、添加媒体文件」整体移到白板右侧竖排控制栏底部，合成一个原生样式的大项，图标仍为 16×16px，点击与拖拽行为保持原生。可在设置 → 白板增强 → 白板右侧控制栏关闭。
- **白板右侧控制栏自定义**：排序与单独隐藏全部 12 个控件（白板设定、添加卡片、添加笔记、添加媒体文件、撤销、重做、在面板中搜索、放大、重置缩放、总览全局、缩小、帮助）。拖动手柄或上下箭头排序；眼睛按钮逐项隐藏／恢复，隐藏项仍留在列表；支持恢复默认布局。关闭总开关恢复原生全部按钮和原顺序。
- **拖入笔记自动展示全貌**：桌面版从白板右侧添加或拖入 Markdown 笔记时，新建的默认大小卡片自动展开为整篇可见，不再限制在 400×400。宽度以 Obsidian「设置 → 编辑器 → 显示的限制行宽」为准，内部正文栏固定为同一行宽，换行位置与真正打开原笔记时一致，高度按完整排版测量。只调整之后新建的默认大小 Markdown 笔记，不改已有节点、原笔记、图片、PDF 或 Canvas；可关闭。
- **分组创建与命名细化**：创建分组时可忽略误选的连线，只按节点计算范围；新建分组名称默认留空；名称提交及加载旧白板时自动清理首尾空白，保留名称中间空格；`Ctrl/Cmd+G` 与原生右键创建分组共用可调留白。全部可用原生撤销／重做。
- **节点与连线样式**：节点可设圆形、菱形、六边形，边框可设虚线、点线、无边框及粗细；连线可设虚线、波浪线、流动虚线和粗细；新拖出的连线可继承节点颜色：原有「连线继承节点颜色」继承起点（来源）节点的颜色，新增「连线继承出口节点颜色」则继承终点（出口）节点的颜色，两者互斥、不能同时开启；可扩充原生颜色选择器；还可分别自定义深色、浅色主题下未设色节点边框、分组边框、连线与箭头以及分组左上角标签背景的默认颜色（默认关闭，见下方「默认颜色自定义」）。
- **默认颜色自定义（深色／浅色主题各自自定义）**：设置 → 首页 → 默认颜色自定义。最上方是总开关「节点边框、分组边框、连线与箭头：修改默认色」，默认关闭；下面分「深色主题」「浅色主题」两个独立开关，也默认关闭。每个主题打开后依次显示「统一默认色」「节点边框」「分组边框」「分组左上角标签背景」「连线与箭头」；其中节点边框、分组边框、连线与箭头三类可跟随统一色或单独覆盖，「分组左上角标签背景」是独立一项：它只改未设色分组左上角显示名称的小底块背景，不参与统一默认色，留空保持原生；填写后自动按背景亮度在黑字或白字中选择对比度更高的一种。已设色分组保持自己的标签颜色，领域模式中央大标题不受影响。优先级固定为 **单独颜色 > 统一颜色 > 原生默认色**：单独框留空时跟随统一色，统一色也留空时使用原生默认色；单独框填写后，该类优先使用自己的颜色。颜色填空只接受不透明十六进制颜色 `#RGB` 或 `#RRGGBB`，填写完成后的输入框显示与保存值统一规范为小写六位；输入时会自动忽略空格等空白并即时清理，缺少 `#` 时会在颜色填写完整后立即补上，例如 `# CD5C5C` 和 `CD5C5C` 最终都会整理为 `#cd5c5c` 并正常生效；逐字输入尚未写满时不会提前显示错误，只有非法字符或位数过多才标红；非空但无效时不会生效，输入框会标红，离开输入框后恢复上一次有效值；留空或清空表示不使用该级颜色。输入框左侧的小色块可点击打开系统原生颜色盘，选定后自动写回输入框并立即生效；色块仍以实线、虚线、斜纹区分单独颜色、跟随统一色和原生默认色。浅色主题的统一默认色预填纯黑 `#000000`，因此打开总开关和「浅色主题」即可得到纯黑默认轮廓；深色主题颜色默认全空，需要自行填写，建议选比画布背景更亮的颜色，过暗仍可能看不清。颜色只作用于未手动设色的普通节点（含圆形、菱形、六边形默认轮廓）、未设色分组和未设色连线箭头；已设色元素、无边框节点、虚线／点线／波浪线／流动线、边框与线条粗细、搜索红色高亮、选中时的原生加粗、透明度及领域模式显示／隐藏规则均保持原样。只改显示，不写白板数据；关闭总开关或对应主题开关立即恢复原生，已填颜色保留。旧的「浅色主题默认轮廓纯黑」设置会自动迁移为总开关开启、浅色主题开启、浅色统一色 `#000000`。
- **现有白板连线批量改色**：设置 → 首页 → 现有白板连线批量改色（位于「默认颜色自定义」下方的独立分组卡片，不再与默认颜色共用同一个大栏）。该大栏开关下方始终以缩进子项显示两个操作（带左侧归属竖线）：把当前白板全部连线的实际颜色重置为 Obsidian 原生默认色，或统一改为所选自定义色；大栏关闭时两个子项保持可见但变灰禁用，开启后可操作。自定义色通过「选择颜色」打开系统颜色盘，选定后立即改色并自动关闭颜色盘，界面只保留按钮与结果提示。只处理当前白板，不写入插件的默认色配置；会写入该白板，整批改动可用一次原生撤销恢复；只读白板不执行。
- **布局与连接**：所选节点可网格整理；可翻转连线方向、选择相连节点并逐层扩展；`Alt` + 点击空白处可移动所选节点或分组，开启「Alt + 点击并入／拉出锁定分组」时，落点在现有已锁定分组内会自动并入，从锁定分组移到原边框外会自动拉出，落到另一个锁定分组则直接转移；`Ctrl+G` / `Cmd+G` 可快速把所选节点创建为原生分组。新建分组边距默认四周各 40px，可在「操作增强 → 自定义新建分组留白」中开关，并用滑块或右侧输入框把数值自定义为 0–200px 的整数；开启时键盘快速分组与手动右键「创建分组」使用完全相同的数值，关闭后快速分组回到默认 40px、手动创建回到原生留白。连线时可将目标节点吸附范围增强为原来的 3 倍，缩得很小时仍保证约 12 屏幕像素的有效吸附半径（默认开启，可在「操作增强 → 连线时增强节点吸附范围」关闭）。
- **新建分组名称留空**：开启后（默认开启），用 `Ctrl+G` / `Cmd+G` 快速分组，或用 Obsidian 原生「创建分组」（右键菜单等）新建分组时，分组名称不再先填入并全选「未命名组」，而是一开始就完全空白，同时仍会立即进入命名状态，可以直接输入；若不想命名，直接点击别处或按回车，分组会保持真正的无名称，不留下任何文字。关闭后恢复原生行为，先显示默认的「未命名组」。只影响新建分组的那一刻，不改动已有分组；留空的新分组不会把「未命名组」写入白板数据，一次撤销即可完整撤回这次新建。可在 **设置 → 第三方插件 → Tommyuan Canvas Enhancer → 操作增强 → 新建分组名称留空** 中关闭。
- **双击分组边框重命名**：默认开启。不必先选中分组再寻找并点击分组名称文字：直接双击分组的边框轮廓（边框线附近，向内约 10px、向外约 6px 都算命中），就会自动选中并聚焦该分组，打开原生命名输入框并全选原有名称，直接输入新名称即可替换，按回车或点击别处保存。无论分组当前是否已选中、原本有没有名称都适用；双击分组内部的卡片、连线、分组名称文字、工具栏按钮或其他控件仍按各自原生方式处理，只读白板不生效。可在 **设置 → 第三方插件 → Tommyuan Canvas Enhancer → 操作增强 → 双击分组边框重命名** 中开关；不会移动或缩放分组，也不改动其它白板数据。
- **小地图与导航**：右下角可折叠小地图；可用滚轮以鼠标位置为中心缩放，并可突破原生的最远缩小限制查看整张白板。
- **左下角缩放倍率**：每个白板视图左下角实时显示当前缩放百分比，滚轮、按钮、快捷键、缩放动画与「缩放至适合」都会同步更新；只是只读浮层，不拦截鼠标、不参与缩放。可在 **设置 → 第三方插件 → Tommyuan Canvas Enhancer → 滚轮缩放 → 左下角显示缩放倍率** 中关闭（默认开启）。
- **领域模式（缩远看分组结构，放大看内容）**：开启后（默认开启），缩小画布到设定阈值以内时，按 Obsidian 原生「创建分组」的标题阅读结构：所有有标题的分组——无论最外层还是任意嵌套内层——都在同一时刻以大字居中显示在各自范围的中央，同时暂时隐藏最外层分组内的卡片内容，以及两端节点都被隐藏且归属于同一个分组的内部连线与其标签，不再出现只连着同一分组内隐藏卡片的悬空线或内部注释。只要连线至少有一端仍连接着未分组、可见的节点——例如从外部总主题进入某个分组领域，或两个尚未收进分组的节点之间的连接——或者两端虽然都被隐藏却分属不同分组（例如跨越两个分组的连线），无论它是什么颜色、是否设色、有没有标签，线身、箭头和已有标签都会保留，方便看清不同主题、分组与支线之间的宏观关系；去留与颜色、标签无关，只看两端节点的分组归属与可见性。嵌套时，只要某个共同的外层分组同时包含两端节点，这条连线仍算该分组内部的连线；只有不存在任何同时包含两端的共同分组时，才算跨分组连线并保留。未命名分组不产生标题，普通文件／文本节点自身也不会成为领域标题。一个阈值统一控制全部层级：只要缩放不超过它，外层和内层大标题同时出现；放大超过它，全部一起收起并立即完全恢复原生画布，先前隐藏的内部连线与标签也随之恢复，没有单独的内层阈值或分段切换。可在 **设置 → 第三方插件 → Tommyuan Canvas Enhancer → 领域模式** 中调节开关、“缩到多小开始显示大标题”（%）、是否同时显示原生左上角分组标题与“居中大标题最大有多大（像素）”。「同时显示原生分组左上角标题」默认开启：原生彩色小标签（包括外层与各层嵌套子分组）与居中大标题并存，方便辨认颜色和完整层级，代价是每个显示大标题的分组都会同时出现左上角小标签与中央大标题两个同名标题；关闭后只保留居中标题，左上角原生标签隐藏。所有居中大标题始终单行显示，不换行；标题太长或分组范围太小会自动缩小字号来放进分组内。设色分组的大标题会沿用对应分组自己的颜色——预设色与自定义色都取当前主题实际解析出的原生分组颜色；未设色分组保持主题默认文字色。进入或退出领域模式采用同一时长的交叉淡化：进入时居中大标题透明度从 0% 渐增到 100%，分组内的卡片内容、内部连线与注释从 100% 渐减到 0%，两边刚好交叉；退出时两者反向变化，快速来回缩放也会从当前透明度接续。领域模式设置里有两个独立开关：「模式A 大标题独显：交叉淡化动画（标题淡入、分组内容淡出）」和「大标题颜色跟随分组颜色」，默认均关闭，需要手动打开；打开动画后进入／退出才播放交叉淡化，关闭时即时切换；打开颜色跟随后设色大标题才使用分组原生颜色，关闭时所有大标题统一使用主题默认正文文字色。只改变显示，不改动任何分组、卡片或连线数据。
- **领域模式 · 模式B 共存渐显（可随时切换模式A／模式B）**：领域模式设置里新增「领域模式显示方式」，两套实现都保留在插件中。选「模式A 大标题独显」时完全沿用之前的逻辑；选「模式B 共存渐显」时，缩到设定阈值及更远，居中大标题以 **100%** 显示，同时分组内的卡片、内部连线及标签仍以可调的起始透明度（默认 **50%**，范围 10%–100%）可见。从阈值逐渐放大到 100% 的过程中，大标题连续从 **100% 淡到 0%**，分组内容同时从起始透明度连续升到 **100%**，到 100% 缩放时完全恢复原生画布；往回缩小则平滑反向。内容起始透明度可在「模式B 共存渐显：内容起始透明度」中用滑块或右侧数字输入框调整，自动保存并即时生效。跨分组连线、分组外连线及外部卡片保持正常显示；原生左上角小标签继续由原有独立开关控制。模式B 完全跟随缩放实时插值，不使用模式A 的定时交叉淡化；只改显示，不改白板数据。设置页按作用范围以普通文字标题分组、不使用彩色卡片或徽标，顺序固定为：领域模式总开关 → 领域模式显示方式 → 两种模式共用（大标题颜色跟随、保留原生小标签、缩放阈值和最大字号）→ 仅模式A（大标题独显）生效（只含交叉淡化动画）→ 仅模式B（共存渐显）生效（只含内容起始透明度滑块与输入框）。两套专属设置始终可见、可预先调整，切换显示方式不会丢失或重置。
- **白板内精确搜索**：在白板中按 `Ctrl+F` / `Cmd+F` 打开，默认按字面量匹配并统计数量，支持区分大小写、全词和正则表达式；可搜索卡片文字、Markdown 正文、连线标签、分组标签与链接，并在小地图和画布上标记命中位置。
- **超清 PNG 导出（自动分幅，无范围上限）**：选区放得进单张 PNG 时，在安全画布预算内自动追求最高清晰度，最高 **400%** 原生渲染；选区超大时不再报「所选范围太大」，也不再为了塞进一张图而把整板压成模糊缩略图，而是自动输出 **1 张完整全景总览 + 多张按内容自适应分幅的超清细节图**。每幅细节默认会尽量采用 150%–200%（至少原生 100%），只包围自己的内容，不浪费大片空白像素，也不会把卡片从中间切开。可在设置中固定 100%–400% 的导出倍率，进度提示可随时取消并清理半成品。支持指定仓库内保存文件夹及带日期、时间、白板名称占位符的文件名；单张同名自动编号，分幅保存在新建的专属子文件夹，均不覆盖旧图。
- **框选连线（批量改色 / 删除）**：在空白处按住鼠标拖出选框时，除了原生节点，边框碰到或框住的可见连线也会被选中，不必再一根一根点击。按实际可见几何判断：弯曲连线用真实曲线而非外接矩形，波浪样式用可见波形，按实际线宽容错，并包含箭头与标签；Shift 框选沿用原生切换规则。选中后可像原生多选一样用浮动工具栏一次性改颜色或按 Delete 删除。可在 **设置 → 第三方插件 → Tommyuan Canvas Enhancer → 操作增强 → 框选时同时选中碰到的连线** 中关闭。
- **自定义对齐快捷键**：可自行设置按键序列，快速执行对齐、排列、分布和拉伸。新增「优化分组对齐」开关（默认开启）：对齐、分布或排列时把所选分组作为一个整体，移动分组边框的同时内部全部成员跟随同一位移，锁定分组继续保持原有留白，避免「节点与分组」或「分组与分组」对不齐；关闭可恢复原有逐元素移动行为。
- **插件工具栏按钮排序**：设置页顶部「界面语言」下方新增排序界面，可拖动行左侧手柄或点击上下箭头，仅调整本插件追加的按钮顺序，默认依次为「锁定／解锁分组、增强样式、翻转边方向、拆分节点、合并节点、高清导出 PNG」。顺序自动保存，重开或重载后仍保留，也可一键恢复默认；按钮仍按当前选择与功能开关自动显示或隐藏，Obsidian 原生按钮的位置和顺序完全不变。
- **锁定分组成员（分组边框实时跟随）**：选中分组后点击工具栏锁按钮，分组右上角会出现锁角标，按钮变为解锁图标。锁定后仍可自由选择并移动、缩放组内任意成员；分组边框会跟随全部锁定成员的当前范围实时变化，向外拖时边框立即扩大，向内收时同步收紧，始终保留锁定时四周的留白并把每个成员包含在内，不会等到松手才更新。移动整个分组时锁定成员仍一起随行，不会被重叠分组误拉走；普通拖动、原生复制或新增的节点不会自动改变成员关系，解锁即恢复原生按位置包含（如需明确把节点或分组并入、拉出或转移，可使用下方开关）。旧版只有成员列表的锁记录无需重新锁定，会自动按当前分组几何推导并保留留白。支持直接框选或按住 Shift 多选一个／多个分组（即使同时选中组内节点或连线）后批量操作：只要选中的分组里还有未锁的，就只锁定未锁分组、已锁分组保持原样；全部已锁时一次全部解锁。多个分组无论嵌套或部分重叠都全部参与，各自独立记录自己的成员并分别跟随。可在 **设置 → 第三方插件 → Tommyuan Canvas Enhancer → 操作增强 → 锁定分组成员** 中启用或停用；停用不会删除已有锁数据。锁定、解锁与成员移动支持原生撤销 / 重做并随白板保存。
- **Alt + 点击并入／拉出锁定分组（默认开启）**：位置在 **设置 → 操作增强 → Alt + 点击移动节点** 下方，同一个开关同时管理移入和拉出，以 `Alt` + 点击的落点为判断依据。**移入**：落点在现有已锁定分组内部时，在完成原有移动的同时，把本次移动的普通节点、分组本身以及随行成员一并加入目标成员名单；旧成员全部保留，已属于目标的成员不重复，目标保持原有留白并按全部新旧成员重新贴合边框。**拉出**：选中已锁定分组中的成员，按住 `Alt` 点击原边框之外，本次移动的节点、所选分组及其随行成员会从原锁定分组的成员名单中移除，原边框只围绕剩余成员按原留白收紧，不再追着被拉出的内容扩大；落点仍在原边框内时保持成员关系，只正常移动并按全部成员重新贴合。**直接转移**：从 A 锁定分组拉出并落到 B 锁定分组内，会同时从 A 移除并加入 B，无需先拉出再并入。移入或拉出的分组若自身已锁定，它自己的锁、内部成员和留白始终保留，可作为嵌套锁定分组整体移动；整个锁定分组一起被移动时不会拆散它自己的内部成员。若最后一个成员也被拉出，空分组留在本次操作前的位置与尺寸并自动解除锁定、移除锁角标，不留下空锁。交叠的多个锁只从落点已不在其原范围内的锁中移除；复制产生的失效锁不参与。原生撤销／重做可恢复位置、边框、成员名单与自动解锁前的锁。关掉此开关仍可正常用 `Alt` + 点击自由移动，但不会改变任何成员关系；需同时开启「Alt + 点击移动节点」和「锁定分组成员」。只影响 `Alt` + 点击，普通鼠标拖动、原生添加和快捷键对齐不会自动并入或拉出。
- **拆分节点**：选中单个原生文本卡片，点击浮动工具栏的拆分图标，在弹出的小面板中选择以每行、以空行或以独立成行的分隔符（`---`）拆分。不会创建分组；拆分结果在原位置下方依次排列，每个节点的宽度不小于新建文本节点的默认宽度（250 px），高度自动适应内容。
- **合并节点**：选中两个或更多原生文本卡片，点击合并图标，选择「合并后，贴着合」（单换行连接）或「合并后，隔着合」（空行连接）。节点按从上到下的顺序合并，结果沿用最上方节点的位置、颜色与样式，宽度取所选节点中的最大值（不小于默认宽度）。
- 拆分与合并可分别在 **设置 → 第三方插件 → Tommyuan Canvas Enhancer → 操作增强** 中关闭，可使用 Obsidian 原生撤销 / 重做恢复操作。目前仅支持原生文本节点。

安装方式：可在 Obsidian 的 **设置 → 第三方插件 → 浏览** 中搜索 **Tommyuan Canvas Enhancer** 安装；也可以从 GitHub Release 下载 `main.js`、`manifest.json`、`styles.css`，放到库的 `.obsidian/plugins/tommyuan-canvas-enhancer/` 文件夹后启用。

本项目采用 [MIT 许可证](LICENSE)。

## 更新日志

这里按本地发布日期记录每个日期新增的功能。

### 2026-12-29 · v0.32.1

- **修复社区目录警告「Build output does not match the released main.js artifact」**：原因是 Windows 工作区部分源码保留了 CRLF，而仓库与社区目录在 Linux 上按 LF 检出；esbuild 的内联 source map 会保留输入源码的换行，导致同一份源码在本地与审核环境生成的 `main.js` 字节不一致。已把受影响的源码恢复为仓库要求的 LF，并让构建脚本在打包前统一把输入源码的 CRLF／CR 归一化为 LF，之后 Windows 本地无论源码换行如何，产物都保持一致。无功能行为变化，v0.32.0 的全部功能与修复均保留。
- **可复现发布**：新增 `.github/workflows/release.yml`，在 Ubuntu 上按已提交的 `package-lock.json` 用 `npm ci` 安装锁定依赖，通过类型检查、lint、82 项测试后构建，并把同一份 CI 产物作为 `main.js`、`manifest.json`、`styles.css` 发布到 GitHub Release 并上传留存工件。`v0.32.1` 由该工作流直接构建和上传；发布后重新触发 Obsidian 社区目录扫描验证警告清除。

### 2026-12-29 · v0.32.0

- **Alt + 点击也能把节点或分组从锁定分组中拉出**：沿用 v0.31.0 的同一个开关，设置项更名为「Alt + 点击并入／拉出锁定分组」，仍默认开启、沿用原保存值，无需重新设置。选中锁定成员后用 `Alt` + 点击原锁定边框之外，就会在移动的同时把它从该锁定分组的成员名单中移除；原分组只保留剩余成员，并按自己的原留白重新收紧边框，不再跟着被拉出的内容扩大。落点仍在原锁定边框内则保持成员关系；从 A 锁定分组直接落到 B 锁定分组内时，会从 A 移除并加入 B，一次完成转移。
- **节点、未锁分组和已锁分组都可拉出**：普通成员单独拉出；未锁定分组连同受其随行的成员一起拉出；已锁定分组连同自己的成员一起拉出时，它自己的锁和留白保持不变，可作为独立的锁定分组留在外面。反过来把整个已锁定分组一起移动（即使仍在自己的锁里）也不会拆散它自己的内部成员；若它同时是更外层锁定分组的成员，则可以从外层拉出或转入另一个锁定分组。交叠的多个锁按同一个落点判断，只从落点已不在其原边框内的锁中移除。
- **拉空自动解锁并保留原位**：最后一个成员也被拉出后，空分组留在本次操作前的位置与尺寸，自动解除锁定并移除锁角标与持久化字段，不会留下跟着空节点飞走的空锁。原生撤销会恢复被拉出的成员、原成员名单、锁角标与原边框；重做恢复拉出后的结果，自动解锁前也可完整撤销／重做。关闭开关后 `Alt` + 点击仍只移动，原边框继续跟随全部成员，不改变成员关系。
- **演示文件实测**：在演示副本中选中锁定分组内右下方的卡片，用真实鼠标 `Alt` + 点击原边框右侧空白：卡片由 `(-80,460)` 移到 `(106,165)`，成员名单由 3 个变为 2 个，原边框从 `830×620` 自动收紧为 `580×380`，四边实测留白仍各为 `40px`，锁角标保留并写入白板；原生撤销、重做后位置、边框和名单均与对应状态一致。再把剩余两个成员一起拉出：两节点移到 `(-239,44)` 与 `(11,284)`，空分组留在当时的 `(-620,-60,580,380)`，锁记录、角标与锁定样式全部移除并持久化；撤销能恢复两成员锁定，重做再次清空。另实测把成员移到原边框内的另一位置，3 个成员仍全部保留，边框按新范围收紧为 `815×380`。
- **嵌套分组与直接转移实测**：在独立测试白板中，把外层锁定组内的一个已锁定嵌套分组连同两名子成员 `Alt` + 点击拉到组外：外层成员只剩「留守节点」，边框由 `900×440` 收紧为 `240×120`、留白 `30px` 不变；被拉出的嵌套分组保留自己的 `s1`、`s2` 成员和 `20px` 留白。撤销后再把它直接 `Alt` + 点击移入右侧另一个锁定分组：外层同样只剩留守节点；嵌套分组自身仍锁定；接收方成员由两名原成员变为再加嵌套分组及两名子成员，边框由 `600×500` 扩为 `605×500`、四周留白仍各 `30px`，并写入白板。关闭开关后同样移动到组外，实测卡片位置改变但成员仍为 3 个，原边框自动扩展为 `1016×380` 继续包住它。类型检查、lint（0 errors / 0 warnings）与 82 项自动测试通过。

### 2026-12-29 · v0.31.0

- **新功能：Alt + 点击并入锁定分组（开关，默认开启）**：设置 → 操作增强 → Alt + 点击移动节点下方新增「Alt + 点击并入锁定分组」。用 `Alt` + 点击把所选节点或分组移入现有已锁定分组时，它会在原有移动完成后自动成为该锁定分组的成员，不再需要先解锁、把内容拖进去、再重新锁定。移入的普通节点保留，目标旧成员也全部保留；本身已是成员的节点不会被重复写入。即使这次点击取整后坐标没变（例如节点原本已在边框内但不是成员），明确的 `Alt` + 点击仍可完成并入。
- **保持原留白并重新贴合边框**：每个接收锁定分组用它自己的留白值，把全部新旧成员的包围盒重新贴合为边框。若新内容仍在原范围内，边框保持原样；若超出，则只按需要向外扩展，成员四周仍回到该分组原本的留白。已有失效引用（例如复制粘贴后仍指向远处旧节点的锁记录）不会参与并入，避免把内容拖进错位边框。
- **支持节点和整个分组**：选中未锁定分组时，分组本身与随它一起移动的全部成员都会并入；选中已锁定分组时，它保留自己的锁、成员和留白，连同内部成员一起成为目标分组内的嵌套成员。之后用鼠标拖动目标锁定分组，已验证新并入的普通成员、嵌套锁定分组及其内部成员全部同步位移。仅在落点位于目标锁定边框内、且目标本身不是本次移动内容时触发；可同时并入多个相交且有效的锁定分组，不删除移入内容在其他分组中的既有身份。
- **关闭开关**：仍能正常使用 `Alt` + 点击移动，但只改变位置，不更改任何锁定成员或锁定边框。普通鼠标拖动、原生添加或快捷键对齐仍不会自动并入。需同时开启「Alt + 点击移动节点」与「锁定分组成员」。
- **演示文件实测**：在演示文件的临时副本中，用真实鼠标选中「但是」，按住 `Alt` 点击「移动前」锁定分组内部。松手后「但是」从 `(-297,383)` 移动到 `(-61,84)`，成为该锁定分组的成员，旧成员「水水水水水水」「顶顶顶顶顶顶顶顶顶顶」全部保留；边框由 `637×339` 自动扩为 `669×344`，四边实测留白均为 `40px`，位置与成员名单写入白板。原生撤销恢复原位、旧边框与旧成员名单；重做完整恢复新位置、新边框与新成员名单。独立测试白板继续验证：移入未锁定的两成员分组后，目标边框由 `800×500` 扩为 `800×586`，成员为原两名加移入的分组及两名子成员，四边仍各留 `40px`；把一个已有独立锁的嵌套分组移入另一锁定分组后，目标由 `700×450` 扩为 `705×450`、留白 `20px` 不变，源分组仍保持自己的锁与 `30px` 留白。再以真实鼠标拖动外层目标，外层边框、原成员、嵌套锁定分组及其成员共六个对象全部同步位移 `(+200,+96)`。关闭新开关后实测同样移动不会再改变目标成员名单与边框。类型检查、lint（0 errors / 0 warnings）与 73 项自动测试通过。

### 2026-12-29 · v0.30.1

- **区分中心线与普通边缘参考线的颜色深度**：鼠标拖动吸附命中正中央的中心线时（水平居中的竖向中心线、垂直居中的横向中心线），继续使用插件当前较深的紫色强调线：`#a855f7`、不透明度 `100%`、带轻微紫色描边。其余左／右／上／下边缘对齐线改用原生 Obsidian Canvas 吸附线的样式：`var(--color-accent)`、不透明度 `60%`、线条 `1px`，不再使用更深的自定义紫色或额外描边。
- **对齐值不变**：只调整参考线的视觉区分，所有吸附坐标、外层分组优先、分组整体随行与开关行为均与 v0.30.0 相同。
- **验证**：确认 Obsidian 1.16.2 原生 `.canvas-snaps` 规则为 `opacity:.6`、线宽 `1px`、颜色 `var(--color-accent)`；插件中心线规则保持 `#a855f7` 实色，边缘线使用原生强调色与 `0.6` 透明度。类型检查、lint（0 errors / 0 warnings）与 65 项自动测试通过。

### 2026-12-29 · v0.30.0

- **新功能：鼠标拖动时智能吸附对齐（开关，默认开启）**：设置 → 对齐快捷键 → 鼠标拖动时智能吸附对齐。直接用鼠标拖动节点或分组时，自动吸附到附近其他节点和分组边框的左／中／右、上／中／下同语义对齐线；命中时显示参考线，松手后保持吸附位置并正常保存。不需要先选择对象再按对齐快捷键。
- **外层分组优先**：当被拖动内容位于某个未锁定的外层分组边框内部时，优先吸附该外层分组的中心线，方便把节点或内层分组直接拖到外层分组的水平中心、垂直中心。吸附半径按屏幕约 8px 换算，随缩放自动调整。吸附只发生在移动结束时仍处于阈值内的轴；远离参考线时自由移动。
- **分组整体随行**：拖动分组时，主分组边框吸附产生的同一位移会一并应用到本次原生拖动的全部随行成员，保持组内布局与锁定留白。只处理平移拖动，不干扰缩放、连线拖拽、框选或快捷键对齐。关闭开关恢复原生自由拖动。
- **实测**：在 Obsidian 1.16.2 的当前演示副本中，用真实鼠标把第一组的圆形节点拖到外层中心附近，松手后自动落在 `x=-285, y=465`，中心 `(-160,590)` 与外层「第一组」边框中心完全重合并写入白板；再用鼠标拖动内部锁定分组，自动落在 `x=-485, y=-40`，边框中心同为 `(-160,590)`，四个成员全部同步位移 `(-165,-40)`，四周留白仍各为 `40px`。紫色竖向／横向参考线的位置与两条中心线一致，松手后自动隐藏。类型检查、lint（0 errors / 0 warnings）与 65 项自动测试通过。

### 2026-12-29 · v0.29.0

- **纠正「水平居中／垂直居中」的方向**：现在按对象实际移动方向命名。**水平居中**是左右居中，只沿 X 移动，让各对象的中心 X 相等；**垂直居中**是上下居中，只沿 Y 移动，让各对象的中心 Y 相等。你已配置的 `456`（水平居中）和 `789`（垂直居中）按键无需重填。
- **组内节点与内层分组相对外层分组边框居中**：开启「优化分组对齐」且所选对象全部位于同一个未锁定的外层分组内时，水平／垂直居中会以该外层分组边框的中心线为基准，不再只取所选对象的包围盒中点。外层分组保持不动，内层锁定分组及其成员整体移动，普通节点独立移动；若内层是奇数尺寸的锁定边框，节点使用半像素坐标与其精确共心。
- **演示文件实测**：第一组中选中圆形节点与锁定分组，水平居中后两者中心 X 与外层边框中心同为 `-255`（原本分别为 `-635`、`-35`、外层 `-255`）；垂直居中后三者中心 Y 同为 `670`。第二组中选中文本节点与锁定分组，水平居中后节点中心 X 为 `1415.5`、分组边框中心 X 为 `1415.5`，外层边框中心为 `1415`（锁定边框宽 `705` 为奇数，最多相差 `0.5px`）；垂直居中后节点、分组边框与外层边框中心 Y 同为 `2390`。两组的节点均精确落在对应锁定分组边框的几何中心线上。
- **验证**：类型检查、lint（0 errors / 0 warnings）与 61 项自动测试通过。

### 2026-12-29 · v0.28.0

- **真正精确的居中：支持半像素坐标**：开启「优化分组对齐」后，水平居中／垂直居中不再把目标坐标强制取整。普通节点与未锁定分组可以落在 `0.5px` 位置，例如高度为奇数 `255` 的锁定分组边框与高度为偶数 `250` 的节点居中时，节点落在 `y=132.5`，两者中心同为 `257.5`，误差为 **0**，不再有 `0.5px` 的奇偶舍入差。锁定分组边框仍保持整数坐标与原有留白，其成员作为整体按整数位移跟随；普通节点之间的居中同样适用。Obsidian 原生会保存、渲染半像素坐标；插件会在撤销／重做后从历史快照、以及重新打开文件时从原始白板数据恢复被原生取整的半像素位置。关闭「优化分组对齐」仍恢复旧的整数像素行为。
- **验证**：在 Obsidian 1.16.2 独立白板中实测普通节点与奇数尺寸锁定分组边框：水平居中（左右，中心 X）后两者中心 X 同为 `357.5`，再垂直居中（上下，中心 Y）后中心 Y 同为 `257.5`；节点保存为 `x=232.5, y=132.5`，锁定分组仍为整数坐标、成员四周留白 `35px` 不变，关闭后重新打开文件仍恢复为半像素坐标并精确居中。撤销完整恢复原位，重做后半像素坐标、渲染与磁盘保存均恢复且中心仍精确相等；重新打开后再执行对齐仍把原先居中的普通节点作为独立节点移动。类型检查、lint（0 errors / 0 warnings）与 60 项自动测试通过（含“居中的普通节点落入锁定分组边框后仍是独立成员”的回归测试）。

### 2026-12-29 · v0.27.2

- **修复：嵌套锁定分组未随外层分组对齐移动**：v0.27.0 的对齐逻辑沿用了为保护锁定成员而过滤过的成员列表；当一个未锁定的外层分组里嵌着锁定分组时（如演示白板中标签「1」的外层分组），对齐外层分组只移动了外框和旁边的圆形节点，内部的锁定分组、四张卡片都留在原地。现在对齐时改用完整的原生几何包含结果：外层分组的边框、普通节点、嵌套的未锁定／已锁定分组及其全部后代都会按同一整数位移整体移动，组内相对位置和锁定留白保持不变。
- **验证**：用演示文件副本实测「1」「2」两个外层分组右对齐：分组「1」外框从 `x=-2180` 移到 `-604`，其中嵌套锁定分组从 `-1600` 移到 `-24`、四张卡片全部同步 `+1576`，圆形节点从 `-2140` 移到 `-564`；两个外层分组右缘同为 `910`，外层与内层的相对间距、锁定分组留白均保持原值。左对齐时未锁定的分组「2」也带着嵌套分组、四张卡片和圆形节点整体移动。类型检查、lint（0 errors / 0 warnings）与 58 项自动测试通过，新增回归测试覆盖该嵌套锁定场景。

### 2026-12-29 · v0.27.1

- **调整设置页顺序**：在「对齐快捷键」页中，将「优化分组对齐」开关移到「启用对齐快捷键」开关上方，让「启用对齐快捷键」与其下方逐项设置的对齐按键序列保持相邻成组，便于理解功能归属。功能、默认值与快捷键配置均不变。

### 2026-12-29 · v0.27.0

- **新功能：优化分组对齐（开关）**：位于 **设置 → 对齐快捷键 → 优化分组对齐**，默认开启。对齐、分布或按行／列／网格排列所选内容时，每个分组（无论是否锁定）都作为一个整体参与计算：分组的边框位置和尺寸就是对齐基准，移动边框时其内部全部成员同步平移相同整数距离，保持组内布局和锁定分组原有留白不变。解决只移动分组外框、成员留在原地，随后锁定边框回弹或脱离成员而造成的对不齐。
- **适用场景**：支持「普通节点 + 分组」「分组 + 分组」，也支持同时选中分组及其成员或嵌套分组；已被外层分组带着移动的成员不会重复移动。左／右／上／下对齐、水平／垂直居中、横向／纵向分布、按行／按列／网格排列均生效；拉伸对齐保持原有行为。关闭开关即恢复旧的逐元素移动行为，整次对齐仍可用一步原生撤销／重做恢复。
- **验证**：类型检查、lint（0 errors / 0 warnings）与 57 项自动测试通过；在 Obsidian 1.16.2 的独立临时白板中实测演示用的锁定分组 + 圆形节点右对齐（分组边框与节点右缘同为 790，四个成员同步 +325 且留白仍为 35）、垂直居中与一步撤销／重做；实测两个分组一锁一未锁时的右对齐、左对齐、底端对齐，以及关闭开关后恢复仅移动外框的旧行为。测试白板已清理，运行无报错。

### 2026-12-29 · v0.26.0

- **新功能：连线继承出口节点颜色**：在 **设置 → 样式增强 → 连线继承出口节点颜色** 开启后，从任意节点拖出新连线并连接到有颜色的终点（出口）节点时，连线自动继承**最终终点节点**的颜色，起点颜色不参与。例如红色起点分别连向蓝、紫、绿三个出口节点，三条新连线分别是蓝、紫、绿，而不是都跟随红色起点；即使起点本身有色、拖拽途中经过其他彩色节点，也以松手时最终落点的颜色为准。
- **终点未设色保持默认**：开启新功能后，终点节点没有颜色时，新连线保持原生默认无色，不会回退继承起点颜色；拖拽途中经过彩色节点留下的原生预览色也会被清除，不写入白板。只对新建连线生效，已有连线不会因节点后来改色而自动改色。
- **两个继承开关互斥**：开启「连线继承出口节点颜色」会自动关闭原有的「连线继承节点颜色」，反之亦然；关闭其中一项不会自动开启另一项，两项也可以同时保持关闭。设置页按钮状态与保存的设置立即同步。
- **验证**：类型检查、lint（0 errors / 0 warnings）与 50 项自动测试通过；在 Obsidian 1.16.2 的独立临时白板中实测红起点→蓝／紫／绿出口、无色起点→有色出口、途经绿色出口后落在无色出口（连线保持无色且不写入颜色）、途经绿色出口后落在紫色出口（最终为紫色）、切换回原有起点继承后仍为红色，以及单步撤销／重做；测试白板已清理，运行无报错。

### 2026-12-28 · v0.25.0

- **批量锁定／解锁分组**：现在可以直接框选或按住 Shift 多选一个或多个分组，即使同时选中了分组边框、组内节点和连线，也能识别选择中的全部分组并在工具栏、右键菜单或命令面板一次操作，不再要求只能单选一个分组。
- **混合状态智能处理**：只要选中的分组里还有未锁的，按钮显示「锁定分组」，只锁定未锁分组，已锁分组的成员与留白保持不变；全部已锁时按钮显示「解锁分组」，一次全部解锁。
- **嵌套或部分重叠全体参与**：不再只保留最外层或限制为一个分组。每个新锁按自己当前包围盒独立记录成员与留白，可以共享节点；移动共享成员时，相关锁定分组各自动态跟随。整批新增的锁保存于同一个原生撤销步骤，可一次撤销或重做。
- **验证**：类型检查、lint（0 errors / 0 warnings）与 44 项自动测试通过；在 Obsidian 1.16.2 的独立临时白板中实测单个／多个、混合状态、嵌套、部分重叠、动态跟随与撤销／重做，运行无报错。

### 2026-12-28 · v0.24.0

- **锁定分组边框动态跟随成员**：任意成员被单独拖动或改变大小时，锁定分组的边框随每次移动实时重新计算：包围全部成员的当前范围，向外立即伸展，向内同步收紧，并始终保留锁定时四周的留白；无需松手或重新锁定。移动整个分组时成员继续整体随行，位置关系不变。
- **兼容旧锁并保留撤销**：旧版只记录成员的锁会在首次需要时按当前几何推导留白；新锁定会保存留白值。移动结束后成员与跟随后的分组一起写入白板，一次撤销同时恢复两者，重做也保持贴合。

### 2026-12-28 · v0.23.2

- **修复右侧栏重复的「在白板中搜索」按钮**：搜索按钮实际位于 `canvas-controls` 内，重建前的残留清理现在按真实父级移除旧的搜索按钮分组，只保留当前搜索面板对应的一个入口与一个面板。
- **右侧控制栏自动恢复**：若插件热重载时旧实例未完整还原，导致原生「添加卡片／笔记／媒体」按钮不在原位，接管器会先把原生按钮放回并清理旧分组，再按当前设置重新接管；无需重启 Obsidian，正常卸载与功能行为不变。

### 2026-12-28 · v0.23.1

- **清除社区审核 `:has` Warnings**：默认颜色色块的键盘焦点提示、现有白板批量改色的「选择颜色」按钮焦点提示，均由 `:has(...)` 改为标准 `:focus-within`，避免选择器失效范围扩大带来的性能警告。
- 功能、设置与 v0.23.0 相同；类型检查、lint（0 errors / 0 warnings）、34 项测试及 Obsidian 运行验证通过。

### 2026-12-28 · v0.23.0

- **全新设置页**：改为与 Claudian 一致的顶部标签分组、圆角卡片和中性输入控件；八个标签依次为「首页、样式增强、操作增强、白板增强、滚轮缩放、领域模式、高清导出、对齐快捷键」。所有布尔开关统一为分段式「关闭｜开启」，全部功能说明与提示精简并同步中英文。
- **默认颜色自定义**：替换原先仅浅色纯黑的四个开关。深色、浅色主题各自独立开关，每个主题支持统一默认色及节点边框、分组边框、分组左上角标签背景、连线与箭头单独默认色；优先级为单独颜色 > 统一颜色 > 原生默认色。只作用于未设色元素，只改显示、不改白板数据。
- **颜色选择更顺手**：每个颜色框左侧色块可点击打开系统原生颜色盘，选色后自动写回并立即生效；手动输入支持空格自动清理、缺少 `#` 自动补全、六位完成后立即规范为小写 `#rrggbb`，未输完时不会提前报错。
- **分组左上角标签背景**：可为未设色分组的名称小底块单独设色，留空保持原生；填写后按背景亮度自动选择黑字或白字，已设色分组和领域模式大标题不受影响；重命名输入状态保留原生编辑外观。
- **现有白板连线批量改色**：首页新增独立分组卡片，大栏开关下以缩进子项提供「重置所有连线为默认色」和「统一改为自定义颜色」；关闭时子项可见但变灰禁用。自定义色选完即应用并关闭颜色盘，只改当前白板真实连线颜色，整批改动可一次撤销恢复。
- **移除关联边高亮**：删除该功能及旧设置，选中节点后不再压暗无关的默认连线；启动时自动清理旧键，保留其余配置。
- **兼容与验证**：保持节点/连线样式、字体、底色、领域模式、小地图、搜索、高清导出等原有能力；类型检查、lint、34 项自动测试与 Obsidian 1.16.2 实机交互验证通过。

### 2026-12-27 · v0.22.2

- **构建验证可复现**：正式 `main.js` 改由干净 Linux 环境（Node 24、`npm ci`、`npm run build`）从已提交源码与锁文件构建，与社区审核器逐字节一致；新增 `.gitattributes` 固定 LF 行尾，避免 Windows 本地内嵌 Source Map 的换行差异影响构建指纹。
- 功能、设置与 v0.22.1 相同；v0.22.1 已清除样式、DOM、设置 API、字体选择器的全部源码警告，本版完成最后的构建一致性校验。

### 2026-12-27 · v0.22.1

- **社区审核 Warnings 清零**：移除样式中的全部 `!important`，改用更明确的变量、选择器优先级与原生层叠规则；不再依赖 CSS `clip-path`，菱形／六边形及形状选择图标改由 SVG 填充与描边绘制。
- **DOM 辅助方法规范化**：所有界面节点改用 Obsidian 的 `createDiv`、`createSpan`、`createEl`、`createSvg` 创建，不使用原生 `document.createElement`。
- **设置页改用声明式入口**：通过 `getSettingDefinitions()` 的 `render` 定义承载原有完整设置界面，移除已弃用的 `display()` 重写。
- **字体与数学公式**：统一字体排除 `.MathJax` 类及其子树，不再使用未知的 `mjx-container` 类型选择器；数学公式继续使用 MathJax 专用字形。
- **保持原有行为**：节点形状、底色、自定义字体、领域模式、笔记行宽、右侧栏与工具按钮在真实 Obsidian 中逐项核对计算样式；类型检查、Lint、22 项自动测试和生产构建通过。

### 2026-12-27 · v0.22.0

- **拖入笔记按真实 Obsidian 笔记的行宽排版**：以「设置 → 编辑器 → 显示的限制行宽」（`--file-line-width`，当前 700px）为唯一标准，不再按每篇内容计算最大宽度。自动适配的新卡片外框为 753px，内部正文栏固定为 700px 并居中，换行位置与原笔记一致，整篇高度完整可见且无内部滚动。卡片保存当时行宽标记，重载后仍恢复；只调整之后新建的默认大小 Markdown 笔记，可关闭恢复原生 400×400。
- **Esc 回到最新全局视野（v0.18.0）**：无选中、非编辑、无搜索框／菜单／对话框时，按 Esc 适配当前全部内容；其余情况保留原生优先级。
- **白板右侧控制栏（v0.19.0–v0.20.0）**：三个添加按钮移入白板右侧竖排栏底部并保持原生操作；全部 12 个控件可拖动或上下箭头排序，也可用眼睛按钮单独隐藏／恢复，支持恢复默认布局与总开关。
- **白板统一自定义字体（v0.16.0，桌面版）**：真实 `fonts` 文件夹 + 实时下拉扫描 + 导入字体 + 打开字体文件夹；支持 `.ttf`、`.otf`、`.woff`、`.woff2`，单文件最大 80MB；只列默认字体和文件夹字体，重载保持。
- **节点底色加深（v0.17.0–v0.17.1）**：强度 0–100 滑块和数字输入；暗色未设色节点向纯黑线性加深，彩色节点保留色相并加深，亮色主题自适应；只改普通节点卡片底部背景。
- **分组创建忽略误选连线、组名自动清理首尾空白（v0.15.0）**：仅按选中节点计算分组范围；名称提交及旧白板加载时清理首尾 Unicode 空白，名称内部空格保留。
- **v0.13.0–v0.14.1 已在上一公开版包含**：超清 PNG 导出最高 400% 与自动分幅、框选连线批量改色／删除、选中分组导出携带全部成员。

### 2026-12-26 · v0.16.0（本机开发版，现已并入 v0.22.0）

- 白板统一字体支持本地字体文件夹、导入、打开文件夹与实时状态提示；随后细化为只显示 Obsidian 默认字体和 `fonts` 文件夹里的受支持字体。

### 2026-12-26 · v0.15.0（本机开发版，现已并入 v0.22.0）

- 创建分组时忽略误选连线；分组名称自动清理首尾空白，并补齐已有旧名称。

### 2026-12-26 · v0.14.1

#### 修复：只选中分组导出时仅剩下分组空框

- **原因**：Obsidian 点选分组时原生 selection 通常只包含分组节点本身，分组里的卡片只是它的视觉成员，并不会自动进入 selection。旧导出器把“未在 selection 中”的节点全部隐藏，于是分组内的文字、图片等成员也被隐藏，最终只剩分组外框和标签。
- **修复**：导出前把选区展开为「原生选中节点 + 每个选中分组的全部几何成员」。成员判定复用原生分组包含规则（完整位于分组边界内，含半像素边界容差）；嵌套子分组及其内部的卡片、文件节点、图片节点都会一起带入，同一节点只保留一次。分组内部两端都在选区内的连线照常保留；分组外的连线与卡片仍不会出现在单组导出中。
- **不会反向带入**：只选中分组里的某张普通卡片时，仍只导出该卡片，不会擅自带上未选中的外层分组或同组其他卡片；选中分组外的其他节点时，两类内容都会保留。仅调整导出时的临时渲染集合，不修改白板数据、原生选中项或分组归属。

### 2026-12-26 · v0.14.0

#### 框选连线：批量改色、批量删除不必再逐根点

- **原生拖框补上连线**：Obsidian 原生从空白处拖框只把矩形交给节点空间索引，连线永远不会进入选择集合。本版接管原生拖框的同一套流程（保留自动平移、Shift 切换、Mod 拖框创建等原生行为），在写入选择集合前补入与选框相碰的可见连线。单独点击或拖拽节点、连线的方式完全不变。
- **按真正画出来的线碰撞**：优先读取每条连线当前显示的 SVG path。弯曲连线用三次贝塞尔自适应细分后的真实几何与矩形相交判断，不拿整条线的外接矩形充数，因此在弯线弧外的空白里框选不会误选整条线；插件的波浪样式直接使用当前可见的波形路径，虚线与流动样式按路径几何判断，命中容差取实际描边宽度的一半。碰到两端箭头标记（以曲线端点为中心覆盖箭头范围）或连线标签的矩形也算碰到该连线。
- **只选看得见的连线**：只处理当前已渲染且可见的连线；领域模式收起的内部连线、隐藏标签不会在不可见时被误选。若拖框同时罩住节点，原生节点照常选中，形成节点 + 连线的混合多选；Shift 框选时，原有选中项保留、碰到原有选中项切换取消、碰到其他连线则加入，和原生对称差规则一致。
- **直接复用原生批量操作**：实测框选两条黄色弯曲线后，Obsidian 浮动工具栏只显示与多选有关的原生按钮；点击调色板选择薄荷绿，两条线一起变为同一颜色；按 Delete 两条线同时移除；原生撤销可精确恢复颜色与连线，磁盘白板文件哈希与操作前一致。设置 → 操作增强新增「框选时同时选中碰到的连线」开关（默认开启），关闭后完全恢复原生只框选节点。

### 2026-12-26 · v0.13.0

#### 超清 PNG 导出重做：400% 单张 + 超大选区自动分幅

- **单张画质上限大幅提高**：单张 PNG 的安全预算由 8192 单边 / 约 6700 万像素提高到 **16384 单边 / 约 1.34 亿像素**；小选区自动取预算内最高倍率，最高按 **400%** 原生渲染（原来最高 200%）。仍放得下的中等选区会连续取最高可用倍率，不再只能从少数固定档位里挑。
- **彻底移除「所选范围太大」失败路径**：即使选中的是整个超长白板、包围盒远超单张上限，也会成功导出。系统先按内容把选区自适应聚成多个细节幅面，优先沿卡片之间最宽的空白处拆分：每张只覆盖自己的内容和 200px 留白，不把整张白板的大片空白都变成像素，也不会把卡片从中间切断；若单个节点本身大到超过单张预算，则沿世界坐标无缝切片，保证完整覆盖。
- **分幅仍保持高清**：固定倍率时严格按所选倍率分幅；「自动」会从 200% → 100% 中挑选预计总像素和张数都舒适的最高倍率，本机测试的 648 节点超长白板自动采用 **150%** 细节 + 全景。每个细节幅面都单独原生渲染，逐幅编码、逐幅写入磁盘，内存只需容纳当前一幅。无论多大，最低仍以原生 **100%** 输出细节，不会为了凑一张图而降成低清。
- **全景导航 + 导出清单**：分幅时同一新文件夹内先写 `00-全景总览.png`，用一张完整预览保留全局结构；`01-超清细节.png`、`02-超清细节.png`… 按从上到下、从左到右排列；`导出信息.json` 记录每个文件对应的世界坐标、像素尺寸、倍率与瓦片数，便于后续拼合或定位。文件保存在设置的目标文件夹下的同名前缀专属子目录，同名自动加编号，不覆盖旧导出。
- **质量可选、可取消**：设置 → 高清导出新增「超清导出质量」：自动（默认）、100%、125%、150%、175%、200%、300%、400%。导出中提示实时进度，可点击「取消导出」；取消或失败会清理本次新建的半成品文件夹。另修正导出到低倍率时插件的领域模式浮层/透明度可能进入截图的问题：导出期间强制显示白板原始内容，完成或取消后自动恢复原视图。

### 2026-12-24 · v0.12.0

#### 领域模式新增「模式B 共存渐显」

- **两种显示方式并存，原有代码保留**：领域模式设置顶部新增「领域模式显示方式」下拉框，可选「模式A 大标题独显」或「模式B 共存渐显」。模式A 继续使用隐藏分组内容、保留跨分组与外部分组连线以及可选定时交叉淡化逻辑；模式B 使用独立的同步函数与样式类，不改动原有分支，可随时在下拉框切换对比。插件代码默认仍为模式A、起始透明度默认 50%，可在设置中自由切换与调整，选择会自动保存。
- **设置页按模式和顺序清晰分区**：不使用任何带颜色标识的卡片、色条或徽标，只用普通文字小节标题与说明区分。顺序固定为：（1）领域模式总开关「领域模式（缩远看分组结构，放大看内容）」→（2）「领域模式显示方式」下拉框 →（3）「两种模式共用」：大标题颜色跟随分组颜色、同时显示原生分组左上角标题、缩到多小开始显示大标题、居中大标题最大有多大（像素）→（4）「仅模式A（大标题独显）生效」：只放模式A 大标题独显：交叉淡化动画（标题淡入、分组内容淡出）→（5）「仅模式B（共存渐显）生效」：只放「模式B 共存渐显：内容起始透明度」滑块＋数字输入框。两套专属设置均保持可见、可预先调整，切换显示方式不会重置另一模式的设置。
- **模式B 共存渐显的缩放联动规则**：设「缩到多小开始显示大标题」阈值为 T（当前为 35%）。缩放 ≤ T 及更远时，所有已命名分组的居中大标题保持 **100%**，分组内卡片、内部连线及标签保持设定的起始透明度（默认 50%）。从 T 往放大方向滚动到 100% 时，按 `进度 = (当前缩放 − T) / (1 − T)` 连续插值：大标题透明度 `100% → 0%`，分组内容透明度同时从起始值线性升到 `100%`；达到 100% 缩放立即清理浮层并恢复完全原生画布。往回缩小同一公式自动反向，因此拖滚轮、按钮缩放、缩放至适合都能实时跟随，无计时器、无突然跳变。以默认 50% 起始、T=35% 为例：50% 缩放时标题约 76.9%、内容约 61.5%；75% 时约 38.5% / 80.8%；90% 时约 15.4% / 92.3%；100% 时标题消失、内容 100%。
- **内容起始透明度可调**：新增「模式B 共存渐显：内容起始透明度」，滑块＋右侧数字输入框，默认 50%，范围 10%–100%，步进 1%，自动取整并限制范围，修改即时保存并立即更新画面。大标题起始透明度固定 100%。此设置只在模式B 生效，切回模式A 后忽略但保留数值。
- **作用范围**：只让已命名分组（最外层及嵌套内层）范围内的普通卡片与两端同属该分组的内部连线、箭头及标签渐显；分组边框保持原有样式。跨分组连线、至少一端在分组外的连线、外部卡片不参与变淡，保持原生 100%。模式B 只改透明度，不给内容加 `pointer-events: none`，仍可正常查看和交互；原生左上角小标签继续由「同时显示原生分组左上角标题」开关决定。全部为只读样式与浮层，不写入任何白板数据。

#### 双击分组边框重命名

- **独立开关「双击分组边框重命名」**：「操作增强」中新增独立开关，默认开启。在白板中直接双击分组的外框轮廓即可立即进入该分组的原生命名编辑：自动选中并聚焦这个分组，显示名称输入框并全选旧名称，可直接输入新名称替换，按回车或点击别处保存。不需要先选中分组，也不需要手动点击分组名称文字；已有名称的分组和留空的无名称分组都能这样改名。
- **只命中分组自身边框**：按分组外框在屏幕上的位置判断，边框线上以及向内约 **10px**、向外约 **6px** 的范围内算作命中；即使分组未选中（原生边框不接收指针事件）或已选中（边框铺有缩放 / 连线热区）都能稳定触发。分组内部的卡片、连线、分组名称文字本身、工具栏按钮和其它控件保持各自原生行为；只读模式不触发。只进入 Obsidian 原生命名编辑，不移动、不缩放分组，不改变成员关系或其它白板数据。关闭该开关即恢复原样，也可用原生撤销 / 重做恢复名称更改。

#### 新建分组留白：独立开关与自定义数值

- **独立开关「自定义新建分组留白」**：「操作增强」中新增独立开关，默认开启。开启后，`Ctrl+G` / `Cmd+G` 快速分组与白板原生右键菜单的「创建分组」都把所选节点 / 连线包围盒的并集交给同一套测量逻辑，四周统一留出下方设定的同一数值（默认 **40px**），因此键盘与手动点击创建出的分组坐标、宽高及四边留白完全相同。该开关独立于「Ctrl+G 快速分组」：即使关闭快捷键，只要此开关开启，手动「创建分组」仍会使用自定义留白。关闭后不再使用自定义数值：快速分组回到插件原有固定 40px，手动「创建分组」恢复 Obsidian 原生约 20px 留白。只改变新建分组时的外框尺寸，不移动、不缩放所选内容，也不改动已有分组；「新建分组名称留空」等独立开关照常生效。
- **「新建分组边缘留白」滑块 + 数字输入框**：可拖动滑块调整，也可直接在右侧数字输入框填写数值，按回车或点击别处生效；默认 40，范围 0–200px，步进 1px，自动取整并限制到边界，超出范围会调整到最近边界。滑块与输入框实时同步，修改自动保存并立即用于之后新建的分组；输入任意数值（例如 0、55、83 或 200）时，键盘与手动两种方式都会严格使用同一个数。该数值仅在「自定义新建分组留白」开启时生效，关闭开关不会丢失已保存的数值，重新开启后继续沿用。

#### 新建分组名称留空

- **新建分组名称留空**：「操作增强」中新增独立开关「新建分组名称留空」，默认开启。开启后，无论是 `Ctrl+G` / `Cmd+G` 快速分组，还是 Obsidian 原生右键菜单等入口的「创建分组」，新建的分组一开始都不再显示或预填「未命名组」，名称直接为空，同时保留原生的立即命名体验：光标就在空白的命名输入框里，可直接输入名称。不输入任何文字就离开编辑，分组保持真正的无名称，原生左上角标签与领域模式大标题都不会出现；保存到 `.canvas` 时也不会写入 `label` 字段。关闭开关后恢复原生行为：先填入并全选默认的「未命名组」。该开关只控制新建分组时的初始名称，不会改写任何已有分组；用插件创建留空分组后，单次原生撤销即可完整撤回整个新分组。

#### 领域模式：保留跨分组连线、交叉淡化与标题跟随颜色

- **领域模式独立开关**：「模式A 大标题独显：交叉淡化动画（标题淡入、分组内容淡出）」与「大标题颜色跟随分组颜色」两个独立开关默认均关闭；手动打开后才分别启用模式A 的交叉淡化与两种模式共用的大标题颜色跟随，关闭动画时进入／退出立即切换，关闭颜色跟随时所有大标题统一使用主题默认正文文字色。
- **交叉淡化**：进入领域模式时，大标题透明度由 0% 渐渐升到 100%，同时分组内的卡片内容、仅属于内部的连线与注释由 100% 渐渐降到 0%，两边同一时长、同一缓动、刚好交叉；放大退出时反向变化。淡出未结束时重新进入会从当前透明度接续，不跳变。
- **只看分组归属，不看颜色**：连线的去留与颜色、标签完全无关。只有两端节点都被隐藏且归属于同一个分组时，才视为分组内部的连线并连同标签一并收起；两端虽都被隐藏但分属不同分组时，这条跨分组连线保留，继续表达分组领域之间的关系。只要至少有一端仍是未分组、可见的节点，例如从分组外总主题指向分组内主题的线、两个分组外节点之间的线，同样保留线身、箭头和已有标签。嵌套时，只要两端的共同外层分组同时包含它们，就仍算该外层分组内部的连线并收起；只有不存在任何共同分组时才按跨分组连线保留。退出领域模式后自动恢复完全原生显示，不修改任何白板数据。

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

Enhance Obsidian Canvas with richer node and edge styles, including mutually exclusive edge inheritance from a source node's or an exit (destination) node's color; two freely selectable Domain modes (Mode A — Large titles only, and Mode B — Coexist fade, where grouped content stays visible and crossfades with the titles as you zoom); double-click a group frame to rename it; unified adjustable padding for keyboard and manual group creation; blank new-group names by default; a live zoom percentage indicator; stronger edge-connection snapping; text splitting and merging; locked group membership; practical layout tools; a collapsible minimap; precise in-canvas search; marquee edge selection for batch recoloring and deletion; high-resolution PNG export; and customizable plugin toolbar order.

The plugin works locally inside Obsidian. Its settings page supports English and Simplified Chinese: it follows Obsidian's interface language by default, and you can change it from **Language** at the top of the settings page. Other on-screen controls are currently in Simplified Chinese.

## Features

### Node and edge styling

- Give selected nodes a circle, diamond, or hexagon shape.
- Apply dashed, dotted, or borderless outlines and adjust border thickness.
- Style edges with dashed, wavy, or animated flowing lines and adjust their thickness.
- Inherit a colored node's color when dragging a new edge from it.
- **Inherit the exit node's color (new, mutually exclusive)**: under **Settings → Style enhancements → Edges inherit exit node color**, new edges inherit the color of the destination (exit) node they finally connect to, ignoring the source color. A red node connected to blue, purple, and green exits produces blue, purple, and green edges. If the final exit is uncolored, the edge stays at its native default and any preview color picked up while passing over other colored nodes is cleared. Only new edges are affected. Turning this on automatically turns off the original source-color option, and vice versa; either or both may be off.
- Add your own palette to Obsidian's native color picker.
- Customize the default colors of uncolored node borders, group borders, and edges with arrowheads separately for dark and light themes. A master switch and separate dark/light switches are all off by default. Each theme offers an optional shared default color plus individual colors for nodes, groups, and edges; precedence is **individual color > shared color > native default**. Each theme also has an independent **top-left group label background** color: it only changes the small background behind the name of uncolored groups, does not follow the shared color, stays native when blank, and automatically chooses higher-contrast pure black or pure white label text. Colored groups keep their own label colors, and Domain-mode centered titles are unaffected. Only opaque `#RGB` or `#RRGGBB` hex values are accepted. Once entry is complete, both the field and the saved value are normalized to lowercase six-digit hex. Whitespace is ignored and removed as you type, and a missing `#` is added as soon as the color is complete, so `# CD5C5C` and `CD5C5C` both end up as `#cd5c5c` and apply normally. Unfinished prefixes do not show an error while you type; only invalid characters or too many digits are marked. Invalid text never takes effect, and leaving a field blank clears that override. Click the small swatch beside a text field to open the native color picker; the chosen color is written back to the field and applied immediately. Swatches still use solid, dashed, and hatched styles for custom, inherited, and native colors. The light theme prefills shared `#000000`; dark-theme colors start blank and should be chosen brighter than the canvas background. Colored elements, borderless nodes, border and line styles, thickness, search-hit highlighting, native selection thickening, opacity, and Domain-mode show/hide rules remain unchanged. This is display-only and never writes canvas data; turning a switch off restores native colors while keeping the entered values.
- **Bulk-recolor edges in the current canvas**: under Settings → Home, **Bulk-recolor edges in the current canvas** is its own group card below Default color customization rather than sharing that card. Two actions are always shown as indented child rows beneath its switch, with a left guide line showing their parent. While that switch is off, both child rows stay visible but are dimmed and disabled; turn it on to use them. They reset every edge in the current canvas to Obsidian’s native default color, or set every edge to one custom color. **Choose color** opens the system color picker; after you confirm a color, all edges change immediately and the picker closes, leaving only the button and a result message. This changes actual edge colors in the current canvas (not the plugin’s default-color settings), is written to the canvas file, and the whole batch can be undone as one native undo step. Read-only canvases are not modified.

### Layout and connections

- Tidy selected nodes into a grid without changing their sizes. Grid spacing and column count are configurable.
- Flip the direction of selected edges from the popup menu, context menu, or command palette.
- Select directly connected nodes, then repeat to expand the selection one layer at a time.
- Hold `Alt` and click empty canvas space to move selected nodes to that position. With **Settings → Action enhancements → Alt-click to join or pull out of locked groups** enabled (the default), one switch handles both directions according to the drop point. **Join:** dropping inside an existing locked group adds the moved ordinary nodes, the moved group itself, and every member carried with it to that lock; old members stay, existing members are not duplicated, and the target keeps its padding while refitting around all members. **Pull out:** with members of a locked group selected, `Alt`-clicking outside its original frame removes the moved nodes, chosen groups, and their carried members from that lock; the source refits around the remaining members with its original padding instead of following what left. A drop inside the original frame keeps membership. **Transfer:** dropping from locked group A directly into locked group B removes from A and adopts into B in one step. No unlocking or relocking is needed. A moved group that is itself locked keeps its own lock, internal members, and padding and travels as a nested locked group; moving an entire locked group never breaks apart its own children. When the final member is pulled out, the empty group stays at its current position and size and is automatically unlocked. Overlapping locks release only where the drop point is outside their original frame. Native undo/redo restores positions, frames, membership, and pre-unlock locks. Turn the switch off to keep free Alt-click movement without changing any membership. Requires both **Alt-click to move nodes** and **Lock group members**.
- Select nodes and press `Ctrl+G` or `Cmd+G` to wrap them in a native group and start naming it. Under **Action enhancements → Custom padding for new groups**, enabled by default, you can switch the custom padding on or off and set its value from 0 to 200 px with a slider or by typing a whole number into the box beside it (default 40 px). While enabled, quick grouping and Obsidian’s native context-menu **Create group** action use exactly the same value around the selection’s bounding box, so both routes produce identical group edges and spacing. The switch works independently of the quick-group shortcut: even with the shortcut off, manual group creation still uses the custom padding while the switch is on. Turning custom padding off restores the plugin’s fixed 40 px default for quick grouping and Obsidian’s native padding for manual group creation.
- Double-click a group’s frame outline to rename it right away, without selecting the group first or hunting for its name text. On a canvas with **Action enhancements → Double-click a group frame to rename** enabled (the default), a double-click on or within roughly 10 px inside or 6 px outside the frame selects the group, opens its native name editor, and selects the existing name so you can type a replacement immediately; press Enter or click elsewhere to save. This works for named and unnamed groups, selected or not. Double-clicking cards inside the group, edges, the group’s own name text, toolbar buttons, or other controls keeps its normal behavior, and read-only canvases are unaffected. The feature only enters the native editor and never moves or resizes a group. Turn the switch off to restore native behavior.
- New groups start with a completely blank name instead of the native “Untitled group” placeholder. This works for quick grouping and for Obsidian’s native **Create group** action. The blank naming box is focused immediately, so you can type right away; leave it empty and the group stays truly unnamed, with no text shown or saved. One undo removes the whole new group. Enabled by default under **Settings → Community plugins → Tommyuan Canvas Enhancer → Action enhancements → Leave the name of new groups blank**; turn it off to restore the native behavior of filling in and selecting “Untitled group”. Existing group names are never changed.
- While dragging a new edge from a node or reconnecting an existing edge endpoint, target-node snapping can be tripled, with an effective radius of at least about 12 screen pixels when zoomed far out (enabled by default under **Action enhancements → Stronger node snapping while connecting edges**). It only affects edge-drag target snapping; moving-node snapping and grid alignment stay native.

### Locking group membership

- Select a group and click the lock button on the canvas toolbar to lock which nodes belong to that group. A small lock badge appears at the group’s top-right corner, and the toolbar button changes to an unlock icon.
- This locks the **combination**, not positions: individual nodes can still be rearranged. Moving the locked group brings all of its current members along with it, including ones adopted later through Alt-click, even if one was moved outside the group rectangle.
- If groups overlap, a locked group keeps its own members and never pulls in nodes owned by another locked group. Dragging any group respects membership locked on either side, so mixing groups cannot steal protected nodes.
- Before locking, a group behaves natively and accepts nodes placed inside it. After locking, ordinary drags, native additions, and shortcuts do not change its membership. Only explicit `Alt`-click movement updates membership when **Action enhancements → Alt-click to join or pull out of locked groups** is enabled (default): drop inside a locked frame to join it, drop outside to pull a member out, or drop into another locked group to transfer it. Each affected group keeps its own padding and refits around its final members; an emptied group stays where it was and unlocks automatically. Native undo/redo restores the previous state. Unlocking manually restores native geometric grouping.
- Disable or re-enable the feature under **Settings → Community plugins → Tommyuan Canvas Enhancer → Action enhancements → Lock group members**. Existing locks are kept while the feature is disabled and take effect again when re-enabled. Locking is an undoable, persistent change to the canvas.

### Splitting and merging text nodes

- **Split node** appears when exactly one native text card is selected. Clicking the split icon opens a small panel with three mouse-selectable choices: split by every line, split at blank lines, or split at standalone `---` lines. No groups are created.
- Split results are independent text cards stacked directly below the original card. Each card is at least as wide as Obsidian's default new text card (250 px), grows for longer lines, and is tall enough for its wrapped text.
- **Merge nodes** appears when two or more native text cards are selected. Its panel offers **贴着合** (join with single line breaks) and **隔着合** (join with a blank line between cards).
- Nodes are read from top to bottom. The merged card stays at the top card's position, uses the widest selected card's width (at least the default width), and keeps the top card's color and style.
- Both features can be disabled independently under **Settings → Community plugins → Tommyuan Canvas Enhancer → Action enhancements**. They can also be opened from the command palette, and the operations can be undone and redone with Obsidian's native history.

### Minimap and navigation

- Show a collapsible minimap of the whole canvas in the bottom-right corner. Click or drag it to move around the canvas.
- Scroll the mouse wheel to zoom around the pointer instead of panning vertically. This is optional and its direction can be reversed.
- Zoom out beyond Obsidian Canvas's native minimum when you need a full overview of a large board.
- Each canvas view shows its live zoom percentage in a compact read-only badge at the bottom-left corner. Wheel zooming, buttons, shortcuts, animations, and Zoom to fit all update it in real time without intercepting pointer input. Disable it under **Settings → Community plugins → Tommyuan Canvas Enhancer → Wheel zoom → Show zoom percentage in the bottom-left corner** (enabled by default).

### Domain mode

- Zoomed-out group structure, zoomed-in content. Domain mode works on the titles of native Obsidian groups (the ones created with **Create group**), not on file or text cards. When the canvas zoom is at or below the configured threshold, every labeled group is represented by a large title centered in its own group range; card contents inside the outermost groups, along with internal connections whose two endpoint nodes are both hidden and belong to the same group and their labels, are temporarily hidden, leaving the structural regions and their titles. Whether a connection stays visible depends only on group ownership and visibility, never on color or labels. It stays visible if at least one endpoint is still a visible, ungrouped node — for example, an external overall theme pointing into a grouped domain, or a connection between two nodes outside groups — or if both endpoints are hidden but belong to different groups, expressing a cross-group relationship. For nested groups, an edge counts as internal and hides if any shared hiding group — including a common outer group — contains both endpoints. An edge is kept as cross-group only when no group contains both hidden endpoints. Two independent switches under Domain mode control these effects: “Crossfade animation” and “Match title color to the group color,” both disabled by default and turned on separately here. When color matching is on, a colored group’s centered title uses that group’s own resolved native color while uncolored groups keep the theme’s default text color; turning it off makes all titles use the theme’s default body text color. Entering or leaving Domain mode with crossfade on uses an equal-duration transition: centered titles rise from 0% to 100% opacity while hidden grouped cards and internal edges fade from 100% to 0%, and the two reverse on exit. Zoom back past the threshold to restore the cards and the previously hidden connections and labels together. Unnamed groups produce no title, and file or text cards never become domain titles themselves.
- One threshold governs every nesting level. At or below the configured zoom, the outermost and all nested inner group titles are displayed at the same time; zoom past it and every centered title disappears together as the fully native canvas returns. There is no separate inner threshold and no staged hand-off from outer titles to inner titles.
- Titles counteract canvas zoom so they stay legible while zoomed out, and never exceed the configured on-screen maximum font size. Every centered title always stays on a single line and never wraps; long titles or small ranges automatically shrink to fit inside the group.
- **Also show native top-left group titles** is enabled by default: native colored top-left labels, including the outermost group and nested child groups at every depth, coexist with the centered titles. This makes group colors and the full hierarchy easy to read at a glance; the trade-off is that every labeled group showing a large centered title appears twice, once in its native top-left pill and once at the center. Turn this option off to keep only the centered titles and hide all native top-left labels while Domain mode is active.
- Configure the feature under **Settings → Community plugins → Tommyuan Canvas Enhancer → Domain mode**: toggle it on or off, separately enable the crossfade animation and title color matching, choose whether native top-left group titles stay visible alongside centered titles, set the zoom threshold (%) for entering Domain mode, and set the maximum group-title font size in pixels. It is enabled by default, is display-only, and never modifies groups, cards, edges, or any other canvas data.
- **Mode B — Coexist fade**: choose it under **Domain mode → Domain mode display**. Both implementations are kept: **Mode A — Large titles only** behaves exactly as before, while **Mode B — Coexist fade** keeps grouped content visible alongside the large titles. At or below the title threshold, titles stay at 100% opacity and cards, internal connections, and labels inside labeled groups stay at a configurable starting opacity (default 50%, range 10%–100%). Zooming in from the threshold to 100% linearly crossfades titles from 100% down to 0% while grouped content rises from its starting opacity to 100%; zooming back out reverses the same curve. At 100% zoom the overlay is removed and the fully native canvas returns. Tune the content starting opacity with the slider or numeric box under **Mode B — Coexist fade: starting opacity of group content**; it saves immediately. Cross-group connections, external connections, and cards outside groups remain at full opacity; native top-left labels keep their existing independent switch. Mode B follows zoom in real time and does not use Mode A’s timed crossfade. Both modes only change the display; canvas data is never changed. On the settings page the options are separated by plain text section headings with no colored cards, stripes, or badges, in this fixed order: (1) the Domain mode master switch → (2) Domain mode display → (3) **Shared by both modes**: title color matching, native top-left labels, zoom threshold, and maximum title font size → (4) **Only applies to Mode A — Large titles only**: only Crossfade animation → (5) **Only applies to Mode B — Coexist fade**: only the Mode B content starting-opacity slider and numeric box. Both mode-specific groups remain visible and editable in advance, and switching modes never resets the other mode’s settings.



### In-canvas search

- Press `Ctrl+F` or `Cmd+F` while a canvas is active, or use the search button in the minimap controls.
- Search uses literal matching by default and reports the number of occurrences. Case-sensitive, whole-word, and regular-expression modes are available.
- Matches are marked on the minimap, including matches outside the viewport, and highlighted directly on the canvas.
- Move through matches with `Enter` or the next-match control.
- Choose which content to search: text on cards, Markdown note bodies, edge labels, group labels, and links.

### Marquee selection of edges

- Dragging a selection rectangle on empty canvas now selects visible edges that the rectangle intersects, in addition to the nodes Obsidian normally selects. Curved connectors collide along their real Bezier curves rather than their axis-aligned bounding boxes, so empty space inside a bow does not falsely select the edge. Wavy styles use the visible wave path, stroke thickness sets the hit tolerance, and arrowheads and edge labels count as part of the connector.
- Only rendered, visible edges participate, so connectors hidden by Domain mode are not picked up behind the scenes. Dragging over both cards and connectors produces the native mixed selection. Hold Shift to toggle intersecting edges with the same additive/subtractive rules as native node marquee selection.
- Selected edges work with Obsidian’s native batch controls: recolor several connectors at once from the palette, or press Delete to remove them together. Undo restores colors and deleted edges; the enhancement never changes canvas data by itself. Turn it off under Settings → Action enhancements → Include intersecting edges in marquee selection (enabled by default).

### High-resolution PNG export

- Export selected canvas content as an ultra-high-resolution PNG rendered natively at up to **400%**. The single-image budget is now 16384 px per side and about 134 megapixels; auto mode uses the highest crisp scale that fits.
- **No selection is too large.** When a single PNG cannot hold the selection at native resolution or higher, the exporter no longer fails or forces a blurry downscale. It writes one complete overview plus multiple content-aware ultra-HD detail panels into a new dedicated subfolder. Panels are grouped along the widest whitespace between cards, so sparse giant boards do not waste billions of pixels on blank space and cards are not cut in half. An oversized individual node is sliced seamlessly across panels if necessary.
- Detail panels in auto mode prefer 150%–200% when the estimated workload is comfortable, and always fall back to native 100% rather than going lower. Pin 100%, 125%, 150%, 175%, 200%, 300%, or 400% under Settings → High-resolution export → Ultra-high-resolution quality if you prefer predictable output.
- Each panel is rendered, encoded, and written separately to keep memory bounded. Progress is shown live and can be cancelled; partial output from a cancelled or failed export is cleaned up. A `导出信息.json` manifest records each panel's world rectangle, pixel size, scale, and tile count. Existing files are never overwritten; duplicate names receive a number.
- Optionally save exports directly to a folder inside the current vault. Configure file names with date and time placeholders such as `{yyyyMMddHHmmss}`, or include the original canvas name with `{name}`.
- Original whiteboard content is shown during export even if Domain mode is active at low zoom; the viewport, selection, and Domain presentation are restored afterwards.
- **Selecting a group exports its contents.** Native selection of a group usually contains only the frame node. The exporter now expands each selected group to include every card, file/image node, and nested group geometrically contained inside it, along with edges whose endpoints are both included. Selecting a single ordinary card inside a group still exports only that card; no canvas data is changed.

### Custom alignment shortcuts

- Assign your own key sequences to alignment, arrangement, distribution, and stretching actions for selected nodes.
- **Optimize group alignment** (on by default under **Settings → Alignment shortcuts → Optimize group alignment**): when aligning, distributing, or arranging a selection that includes groups, each group is treated as one rigid unit. Its frame and every contained member move by the same integer offset, so the internal layout and any locked-group padding stay unchanged. This fixes misalignment when aligning a node with a group or two groups with each other. Nested selected groups and selected members already carried by an outer group are not moved twice. Movement actions (including distribution and row/column/grid arrangement) are covered; stretch actions are unchanged. Turn the switch off to restore the previous per-element movement.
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
