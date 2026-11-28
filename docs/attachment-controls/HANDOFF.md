# 四页附件控件原型交接

2026-11-29 JST · 待用户审核

## 需求与决定

> 把这几个界面的控件区整理下，现在太乱了，统一控件就要有统一的样子

> 网址用弹出式的，平时基本用不上

对象是随手记、我也是胡适、鱼与熊掌、日记编辑器的表单附件区。第一版对照了工具栏和分行展示。收到第二条指示后，当前原型只保留统一工具栏，网址输入改为点击「图片网址」后弹出。

图片和 TXT 仍按独立控件设计。我也是胡适显示图片入口，其他三页保留附加 TXT。附件操作移到统一区域，分类和标签保留在表单字段区。按钮使用主站皮肤，窄屏换行。

## 变更范围与基线

WebComponents 工作区基线为 `main` 的 `722dff395593139666d7a61a10c119009fc5898b`。本轮新增需求、设计和本机原型。标准组件正式文件及版本、宿主源码和生产发布均未改动。文件选择与网址添加在原型中只生成本地示例状态。

| 文件 | 审核内容 |
| --- | --- |
| [REQUIREMENTS.md](REQUIREMENTS.md) | 用户原话、四页范围及验收条件 |
| [DESIGN.md](DESIGN.md) | 工具栏、弹窗、宿主职责与主站样式依据 |
| [attachment-controls-preview.html](../../verification/attachment-controls-preview.html) | 当前交互原型，四页可切换。网址字段首次唤起时生成 |
| [run.mjs](../../verification/attachment-toolbar-prototype/run.mjs) | 以主站真实 `shell()`、样式和脚本提供仅本机访问的原型 |
| [check.js](../../verification/attachment-toolbar-prototype/check.js) | 浏览器验收断言 |

原型和验证脚本位于 Git 忽略的 `verification/`，审核时应读取当前工作区。单独克隆组件库不会带出这三个文件。主站素材从 `G:/cloudflare/myapp` 读取。

## 复现

在本机 Windows 使用 Node.js 和 Chrome。Chrome 若未安装在默认路径，可设置 `CHROME_PATH`。

```powershell
Set-Location 'G:\selftool\WebComponents\verification'
node attachment-toolbar-prototype/run.mjs
```

原型服务会在浏览器检查结束后关闭。手动查看时运行 `node attachment-toolbar-prototype/run.mjs serve`，打开终端打印的 `/diaries` URL。可通过页内选择器切换四类表单，也可访问同端口的 `/records/`、`/records/hu-shi/` 和 `/resources/`。使用主站顶部主题按钮切换雅致与赛博。

## 实测与审核重点

- 980、375 像素各通过 13 项。覆盖真实主站外壳与皮肤、首屏仅出现网址入口、打开后聚焦、非法网址提示、取消后返回原焦点且日记外层仍开、回车添加示例附件、四页的 TXT 显示范围、真实赛博主题切换和窄屏无横向溢出。
- 自动化在日记路由切换四页的原型内容，并用外层原生对话框验证嵌套弹窗。实际生产宿主的事件链、Esc、点击遮罩关闭、真实上传及 TXT 保存和重试仍需在正式接入时验证。
- 审核重点为工具栏的统一程度、按钮文字和排列、网址弹窗的操作路径、日记窄弹窗的可用性，以及四页是否只展示已有的附件能力。

## 被测文件 SHA-256

| 文件 | SHA-256 |
| --- | --- |
| `REQUIREMENTS.md` | `ed5964b682901a76c69b285c8bca31cceb989463bd0b1810efddafc0c541b007` |
| `DESIGN.md` | `6776d6a0913eebd0b61a13362f1c5422a91dd3971a3aa78c1d804f914510d3a8` |
| `attachment-controls-preview.html` | `0fe4e44776c06c5e133c4c2ee8c116e0200b7dd95530d5a7f7554570b5025aeb` |
| `run.mjs` | `062608a6f7fee12eb1363d2607f2065694cb64cf28fdd8fb061df60bf94866f0` |
| `check.js` | `83dbd2e2dfa42086a5803a0952fc08717ed4ea81f19c979bdc26c0ed7aaea561` |

## 2026-11-29 审核后更新

审核结论为不通过，见[审核报告](../reviews/ATTACHMENT_CONTROLS_DESIGN_REVIEW_2026-11-29.md)。用户确认按建议落点修订，内容追加在需求和设计末尾。原型、验收脚本和源码未改，原型仍是审核时版本。上表中 `REQUIREMENTS.md`、`DESIGN.md` 的哈希对应修订前内容。

## 2026-11-29 原型更新

当前原型在 [prototype/](prototype/index.html)，取代上文 `verification/` 中的三个文件。读取主站真实页面和样式，在内存中替换附件区。

```powershell
Set-Location 'G:\selftool\WebComponents'
node docs/attachment-controls/prototype/serve.mjs
```

打开 `http://127.0.0.1:8795/`。验收命令 `node docs/attachment-controls/prototype/check.mjs`，最终 514 项通过。结果与遗留见[原型复核](../reviews/ATTACHMENT_CONTROLS_PROTOTYPE_REVIEW_2026-11-29.md)。

按钮样式已确认为主站默认收起，常显候选已删除，验收最终 507 项通过。

用户确认两项既有缺陷（日记取消选文件触发关闭、触屏按钮名竖排）一起修。修法见设计末节，原型验收最终 514 项通过。组件和主站尚未修改。

## 2026-11-29 开发完成（主站未接入）

结果、遗留和下一步见[开发复核](../reviews/ATTACHMENT_CONTROLS_DEVELOPMENT_REVIEW_2026-11-29.md)，花园登记清单草案见 [GARDEN_DRAFT.md](GARDEN_DRAFT.md)。子项目真实代码预览：

```powershell
Set-Location 'G:\selftool\WebComponents'
node docs/attachment-controls/acceptance/serve.mjs
```

打印四个页面地址（端口 8796），数据在内存中，上传与 TXT 为模拟。验收命令 `node docs/attachment-controls/acceptance/check.mjs`（约数分钟）。旧原型保留作确认记录；其预览依赖主站未接入前的内容。

## 2026-11-29 主站已接入（未部署）

发布工作树 `G:/cloudflare/.release-attachment-controls-20261129`，发布审核记录在其 `myapp/RELEASE_REVIEW.md` 末节。预览已接入内容：

```powershell
Set-Location 'G:\selftool\WebComponents'
$env:MYAPP_ROOT='G:/cloudflare/.release-attachment-controls-20261129/myapp'; node docs/attachment-controls/acceptance/serve.mjs
```

## 2026-11-29 已发布并登记

生产版本 `c5c419de`，花园批次 `attachment-controls-20261129` 已完成。待用户线上截图确认。详情见[开发复核末节](../reviews/ATTACHMENT_CONTROLS_DEVELOPMENT_REVIEW_2026-11-29.md)。主目录 `G:/cloudflare/myapp` 已同步，预览已接入内容直接运行 `node docs/attachment-controls/acceptance/serve.mjs`。发布工作树的 `node_modules` 是指向主目录依赖的链接，删除工作树前先解除。
