import { App, PluginSettingTab, Setting } from 'obsidian';
import type { SettingDefinitionItem } from 'obsidian';
import type CanvasEnhancerPlugin from './main';
import { CanvasEnhancerSettings } from './types';
import { DEFAULT_CUSTOM_COLORS, parseColorList } from './utils/colors';
import { ALIGN_ACTIONS, normalizeShortcutSequence } from './canvas/align';
import { normalizeExportFolder } from './features/high-res-export';

const DEFAULT_ALIGN_SHORTCUTS = Object.fromEntries(
  ALIGN_ACTIONS.map((action) => [action.id, '']),
) as CanvasEnhancerSettings['alignShortcuts'];

export const DEFAULT_SETTINGS: CanvasEnhancerSettings = {
  enableNodeStyles: true,
  enableEdgeStyles: true,
  enableMinimap: true,
  enableCanvasSearch: true,
  searchNoteContent: true,
  searchEdgeLabels: true,
  searchGroupLabels: true,
  searchLinks: true,
  enableEdgeHighlight: true,
  edgeHighlightOpacity: 0.35,
  enableFlipEdges: true,
  enableSelectConnected: true,
  enableTidy: true,
  enableQuickGroup: true,
  tidyGap: 40,
  tidyColumns: 0,
  enableWheelZoom: true,
  wheelZoomInvert: false,
  enableExtendedZoomOut: true,
  hdExportFolder: '',
  hdExportFileName: 'Pasted image {yyyyMMddHHmmss}',
  inheritEdgeColor: true,
  enableAltClickMove: true,
  enableCustomColors: true,
  customColors: [...DEFAULT_CUSTOM_COLORS],
  enableAlignShortcuts: true,
  alignShortcuts: { ...DEFAULT_ALIGN_SHORTCUTS },
};

export class CanvasEnhancerSettingTab extends PluginSettingTab {
  plugin: CanvasEnhancerPlugin;

  constructor(app: App, plugin: CanvasEnhancerPlugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  /**
   * The tab still uses its custom imperative layout. Returning an empty
   * definition list lets Obsidian render that layout as the supported fallback.
   */
  getSettingDefinitions(): SettingDefinitionItem[] {
    return [];
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();
    new Setting(containerEl).setName('Canvas Enhancer 设置').setHeading();

    const settings = this.plugin.settings;
    const save = async () => {
      await this.plugin.saveSettings();
    };

    /* ---------------- 样式 ---------------- */
    new Setting(containerEl).setName('样式增强').setHeading();

    new Setting(containerEl)
      .setName('节点样式')
      .setDesc('在选中节点时提供形状（正圆形、菱形、六边形）、边框样式（虚线、点线、无边框）与边框粗细。样式保存在 .canvas 文件的 enhancer 字段中。')
      .addToggle((toggle) =>
        toggle.setValue(settings.enableNodeStyles).onChange(async (value) => {
          settings.enableNodeStyles = value;
          await save();
        }),
      );

    new Setting(containerEl)
      .setName('边样式')
      .setDesc('在选中边时提供线条样式（虚线、波浪线、流动虚线）与粗细。')
      .addToggle((toggle) =>
        toggle.setValue(settings.enableEdgeStyles).onChange(async (value) => {
          settings.enableEdgeStyles = value;
          await save();
        }),
      );

    new Setting(containerEl)
      .setName('连线继承节点颜色')
      .setDesc('从有颜色的节点拖出连线时，自动把新连线设置为与该节点相同的颜色（只影响新拖出的连线，不会修改已有连线）。')
      .addToggle((toggle) =>
        toggle.setValue(settings.inheritEdgeColor).onChange(async (value) => {
          settings.inheritEdgeColor = value;
          await save();
        }),
      );

    new Setting(containerEl)
      .setName('扩充画布颜色选择器')
      .setDesc('在原生颜色面板中追加自定义颜色色块（选中节点或连线时点击「设置颜色」即可看到更多颜色）。')
      .addToggle((toggle) =>
        toggle.setValue(settings.enableCustomColors).onChange(async (value) => {
          settings.enableCustomColors = value;
          await save();
        }),
      );

    new Setting(containerEl)
      .setName('自定义颜色列表')
      .setDesc('每行一个十六进制颜色（支持 #RRGGBB 或 #RGB），也支持逗号 / 空格分隔；修改后重新打开颜色面板即可生效。')
      .addTextArea((text) => {
        text
          .setPlaceholder('#ff6b6b\n#4dabf7\n#845ef7')
          .setValue(settings.customColors.join('\n'))
          .onChange(async (value) => {
            settings.customColors = parseColorList(value);
            await save();
          });
        text.inputEl.rows = 6;
        text.inputEl.addClass('ce-colors-textarea');
      });

    new Setting(containerEl)
      .setName('关联边高亮')
      .setDesc('选中节点时高亮与其相连的边，并弱化其他边。')
      .addToggle((toggle) =>
        toggle.setValue(settings.enableEdgeHighlight).onChange(async (value) => {
          settings.enableEdgeHighlight = value;
          await save();
        }),
      );

    new Setting(containerEl)
      .setName('关联边弱化程度')
      .setDesc('值越小，非关联边越淡。')
      .addSlider((slider) =>
        slider
          .setLimits(0.1, 0.8, 0.05)
          .setValue(settings.edgeHighlightOpacity)
          .onChange(async (value) => {
            settings.edgeHighlightOpacity = value;
            await save();
          }),
      );

    /* ---------------- 操作 ---------------- */
    new Setting(containerEl).setName('操作增强').setHeading();

    new Setting(containerEl)
      .setName('Ctrl+G 快速分组')
      .setDesc('在白板中选中节点后按 Ctrl+G（macOS 也可用 Cmd+G），立即将所选内容创建为原生分组（四周各留出 40px）并进入命名状态。仅在白板为当前活动视图且未在输入框、弹窗或节点文字编辑中生效；启用后，白板内按 Ctrl+G 优先创建分组，而不是打开图谱视图。关闭本项可恢复原生快捷键。')
      .addToggle((toggle) =>
        toggle.setValue(settings.enableQuickGroup).onChange(async (value) => {
          settings.enableQuickGroup = value;
          await save();
        }),
      );

    new Setting(containerEl)
      .setName('翻转边方向')
      .setDesc('选中边后可从弹出菜单、右键菜单或命令面板翻转边的方向。')
      .addToggle((toggle) =>
        toggle.setValue(settings.enableFlipEdges).onChange(async (value) => {
          settings.enableFlipEdges = value;
          await save();
        }),
      );

    new Setting(containerEl)
      .setName('选择相连节点')
      .setDesc('选择与当前所选节点直接相连的节点（可重复执行以逐层扩展）。')
      .addToggle((toggle) =>
        toggle.setValue(settings.enableSelectConnected).onChange(async (value) => {
          settings.enableSelectConnected = value;
          await save();
        }),
      );

    new Setting(containerEl)
      .setName('网格整理')
      .setDesc('把所选节点按网格重新排列，保留原有大小。')
      .addToggle((toggle) =>
        toggle.setValue(settings.enableTidy).onChange(async (value) => {
          settings.enableTidy = value;
          await save();
        }),
      );

    new Setting(containerEl)
      .setName('网格间距')
      .setDesc('网格整理时节点之间的间距（像素）。')
      .addSlider((slider) =>
        slider
          .setLimits(0, 160, 10)
          .setValue(settings.tidyGap)
          .onChange(async (value) => {
            settings.tidyGap = value;
            await save();
          }),
      );

    new Setting(containerEl)
      .setName('网格列数')
      .setDesc('0 表示自动（按节点数量取平方根向上取整）；大于 0 时使用固定列数。')
      .addSlider((slider) =>
        slider
          .setLimits(0, 10, 1)
          .setValue(settings.tidyColumns)
          .onChange(async (value) => {
            settings.tidyColumns = value;
            await save();
          }),
      );

    new Setting(containerEl)
      .setName('Alt + 点击移动节点')
      .setDesc('选中节点后，按住 Alt 并点击画布空白处，所选节点会移动到点击位置（单个节点以中心对齐点击点；多选时整体移动并保持相对位置）。原有鼠标拖动移动节点的方式保持不变。')
      .addToggle((toggle) =>
        toggle.setValue(settings.enableAltClickMove).onChange(async (value) => {
          settings.enableAltClickMove = value;
          await save();
        }),
      );

    /* ---------------- 小地图 ---------------- */
    new Setting(containerEl).setName('小地图').setHeading();

    new Setting(containerEl)
      .setName('小地图')
      .setDesc('在白板右下角显示整个白板的缩略图和当前视野框。点击地图可跳转到对应位置，拖动视野框可平移白板，也可直接拖动到视野框外跳转；悬停地图右上角可点击收起按钮，折叠为右下角的地图按钮。开关关闭后同时移除小地图和地图按钮。')
      .addToggle((toggle) =>
        toggle.setValue(settings.enableMinimap).onChange(async (value) => {
          settings.enableMinimap = value;
          await save();
        }),
      );

    /* ---------------- 白板搜索 ---------------- */
    new Setting(containerEl).setName('白板搜索').setHeading();

    new Setting(containerEl)
      .setName('白板内精确搜索')
      .setDesc('在白板中按 Ctrl/Cmd + F（也可点击右下角控制栏的搜索图标）打开搜索框。默认按字面量匹配并统计每一处出现，支持区分大小写、全词与正则表达式。输入时不会移动视野：命中先全部用高饱和鲜红标在右下角小地图上（包括屏幕外和尚未渲染的卡片），画布上命中的卡片、连线与标签带加粗的鲜红脉冲闪烁描边，当前可见的文字以亮红底深色字高亮；按下「下一处」或 Enter 后才开始逐处跳转。点击搜索框右下方的「范围」可选择是否搜索 Markdown 笔记正文、连线标签、分组标签和网页链接/标题。')
      .addToggle((toggle) =>
        toggle.setValue(settings.enableCanvasSearch).onChange(async (value) => {
          settings.enableCanvasSearch = value;
          await save();
        }),
      );

    /* ---------------- 滚轮缩放 ---------------- */
    new Setting(containerEl).setName('滚轮缩放').setHeading();

    new Setting(containerEl)
      .setName('滚轮缩放画布')
      .setDesc('在画布上滚动鼠标滚轮时直接放大 / 缩小画布（以鼠标位置为中心），而不是上下平移画布。Ctrl/Cmd + 滚轮和触控板捏合保持原生缩放；Shift + 滚轮保持原生水平平移；鼠标位于可滚动的内容区域内时仍优先滚动内容。')
      .addToggle((toggle) =>
        toggle.setValue(settings.enableWheelZoom).onChange(async (value) => {
          settings.enableWheelZoom = value;
          await save();
        }),
      );

    new Setting(containerEl)
      .setName('反转滚轮缩放方向')
      .setDesc('关闭时向上滚动放大、向下滚动缩小；开启后方向相反。')
      .addToggle((toggle) =>
        toggle.setValue(settings.wheelZoomInvert).onChange(async (value) => {
          settings.wheelZoomInvert = value;
          await save();
        }),
      );

    new Setting(containerEl)
      .setName('继续缩小查看全局')
      .setDesc('原生白板最远只能缩到 6.25%。开启后，滚轮、缩放减号以及「缩放至适合」可继续越过原生的最远缩小限制，最多再留出覆盖整张白板所需的余量；不会修改任何卡片或连线。关闭后恢复原生缩放范围。')
      .addToggle((toggle) =>
        toggle.setValue(settings.enableExtendedZoomOut).onChange(async (value) => {
          settings.enableExtendedZoomOut = value;
          await save();
        }),
      );

    /* ---------------- 高清导出 ---------------- */
    new Setting(containerEl).setName('高清导出').setHeading();

    new Setting(containerEl)
      .setName('高清导出文件夹')
      .setDesc('填写当前 Obsidian 仓库内的相对文件夹，例如「附件/白板高清导出」。设置后，高清导出的 PNG 会直接保存到该文件夹，不再弹出保存对话框；文件夹不存在会自动创建，同名文件自动编号，不会覆盖旧图。留空则每次导出时自行选择保存位置。')
      .addText((text) => {
        text
          .setPlaceholder('例如：附件/白板高清导出（留空则每次选择）')
          .setValue(settings.hdExportFolder || '')
          .onChange(async (value) => {
            settings.hdExportFolder = normalizeExportFolder(value);
            await save();
          });
        text.inputEl.addClass('ce-export-folder-input');
      });

    new Setting(containerEl)
      .setName('高清导出文件命名')
      .setDesc('设置导出 PNG 的文件名模板，不用填写 .png 扩展名。默认「Pasted image {yyyyMMddHHmmss}」会生成类似「Pasted image 20261219153045.png」的文件。可用占位符：{yyyyMMddHHmmss} 导出时的年月日时分秒；也可单独使用 {yyyy}、{MM}、{dd}、{HH}、{mm}、{ss}，以及 {name}（原白板名）。例如「白板 {name} {yyyy-MM-dd HH.mm.ss}」。留空则使用「原白板名-高清」。Windows 文件名不允许的字符会自动替换为下划线。')
      .addText((text) => {
        text
          .setPlaceholder('Pasted image {yyyyMMddHHmmss}')
          .setValue(settings.hdExportFileName ?? '')
          .onChange(async (value) => {
            settings.hdExportFileName = value;
            await save();
          });
        text.inputEl.addClass('ce-export-name-input');
      });

    /* ---------------- 对齐快捷键 ---------------- */
    new Setting(containerEl).setName('对齐快捷键').setHeading();

    new Setting(containerEl)
      .setName('启用对齐快捷键')
      .setDesc('选中节点后，通过自定义按键序列快速执行对齐 / 排列 / 分布 / 拉伸操作。')
      .addToggle((toggle) =>
        toggle.setValue(settings.enableAlignShortcuts).onChange(async (value) => {
          settings.enableAlignShortcuts = value;
          await save();
        }),
      );

    containerEl.createEl('p', {
      cls: 'setting-item-description ce-align-shortcuts-tip',
      text: '在下方为每个对齐操作填写按键序列：例如填 44 表示在白板中连按两次 4 键（1 秒内）；填 q 表示按一次 q 键。在输入框、命令面板或编辑节点文字时不会触发。留空表示不设置。',
    });

    for (const action of ALIGN_ACTIONS) {
      new Setting(containerEl)
        .setName(action.label)
        .addText((text) => {
          text
            .setPlaceholder('未设置')
            .setValue(settings.alignShortcuts[action.id] || '')
            .onChange(async (value) => {
              settings.alignShortcuts[action.id] = normalizeShortcutSequence(value);
              await save();
            });
          text.inputEl.addClass('ce-shortcut-input');
        });
    }
  }
}
