# WebComponents 复审交接

## 0.1.4 复审修正

按[复审意见](docs/reviews/HANDOFF_FIX_REVIEW_2026-11-28.md)修正图片超时错误码、上传控件显示样式及主站热力图迁移测试说明。图片和 TXT 上传组件升为 0.1.4。本机预演有 12 条待迁移。当前候选为 `archives/webcomponents-0.1.4.zip`，实测结果见[本轮自审](docs/reviews/HANDOFF_FIX_RECHECK_SELF_REVIEW_2026-11-28.md)。

## 历史交接（0.1.3）

本轮修正对应[交接复审意见](docs/reviews/HANDOFF_REVIEW_2026-11-28.md)。六个有改动的组件升为 0.1.3，翻牌卡沿用 0.1.2。逐项修正、最终证据与自审轮次见[复审修正自审报告](docs/reviews/HANDOFF_FIX_SELF_REVIEW_2026-11-28.md)。本机预演有 12 条待迁移，两个 PE Band V2 派生文件由原生成器维护。该轮候选包为 `archives/webcomponents-0.1.3.zip`。本机登记和宿主验证资料未打包。

## 历史交接（0.1.2）

更新于 2026-11-28（JST）。本地项目根目录为 `G:\selftool\WebComponents`。复审对象是当前工作区的 **0.1.2**，包括工作区尚未提交的改动。项目远端为 [cj2cf99/webcomponents](https://github.com/cj2cf99/webcomponents)，`main` 上最后一次已回读核对的提交为 `ffd6d3ac3dddc18ca074f523ff7e778ab9ee805d`，对应 0.1.1。

## 实现范围

| 来源 | 组件 | 复审重点 |
| --- | --- | --- |
| 新开发 | `wipe-slider`、`flip-card` | 图片与视频四种搭配、尺寸参数、裁切边界、懒加载、拖动与键盘操作。翻牌支持点击、键盘及宿主事件。 |
| HeatMap | `sector-heatmap` | JP/US 日周月数据、日期切换、板块深链、历史、内嵌估值及宽窄触屏入口。 |
| 鱼与熊掌 | `photo-upload`、`txt-upload` | 图片文件、粘贴、HTTPS 网址、上传队列及引用移除。TXT 须先保存资源，失败后按同一记录、同一提交编号重试。 |
| StockCheck | `stock-observation-row`、`valuation-axis` | 七列表格行和估值轴独立使用。保留原排序、详情和信用买残事件，以及四档标签、区间、点值、现价和旧三段兼容。PE Band V2 继续由原生成器派生。 |

0.1.2 的实现变更是让七个组件默认用 `console.error('[组件名]', detail)` 输出错误，宿主无需先注册监听器。原有异常与事件接口仍可用。请核对至少能从日志定位操作、错误码和原因，并检查适用的字段、左右侧、文件名或 HTTP 状态。具体调用方式见 [组件接口](docs/API.md)。

## 验证证据与局限

- [第二次自审报告](docs/reviews/REQUIREMENTS_INTERFACE_SELF_REVIEW_2026-11-28_2.md) 对应 0.1.1。四轮自审后通过，最后连续两轮无新问题、无遗留问题。
- [宿主替代验证报告](docs/reviews/HOST_REPLACEMENT_REVIEW_2026-11-28.md) 对应 0.1.2。Chrome 在 980 和 375 像素视口均通过原版 20 项、替代版 22 项。每个宽度有 15 组可比较结果，均一致。搬迁后从新目录重跑，组件检查分别通过 25、26 项，登记工具通过 10 项，窄屏宿主替代版通过 22 项。
- 宿主对照用实际 HeatMap、StockCheck 本地快照及一条只读公开 SNDK 报价。上传使用本地模拟服务，已验证图片 413 和 TXT 503 的控制台输出。生产附件写入、受控线上页面、真实融资余额及物理触屏尚未验证。信用买残已验证到原请求入口。
- 已补登记 14 个既有位置，均为 `legacy`、待正式切换引用。仅在 `verification/integration-candidate/` 中替换过宿主。项目和主站的正式文件尚未切换。本机登记表和复审夹具已设为 Git 忽略。0.1.2 未提交、未推送、未部署。

## 复审入口及命令

先看 `AGENTS.md`、[接口](docs/API.md)、[宿主迁移说明](docs/MIGRATION.md) 和两份验证报告。待审改动看 `git diff`，新建报告和本交接文件从 `git status` 单独核对。

```powershell
Set-Location 'G:\selftool\WebComponents'
git status --short --branch --ignored
git diff --check
node tools/components.mjs update --dry-run

Set-Location verification
node registry-check.mjs
node browser-checks.mjs new-components-check.html 375
node existing-components-check.mjs 375
node prepare-integration.mjs
node integration-server.mjs before 375
node integration-server.mjs after 375
```

预演应报告 `pendingMigration: 14`、`failed: 0`。浏览器命令可把宽度改为 980。环境使用 Windows、Node.js 24、Chrome 和 Python。宿主夹具依赖当前机器的 `G:\component\HeatMap`、`G:\stockcheck` 及 `G:\selftool\resourceforlater`。之前的四份对照结果放在 `verification/integration-*.json`。模拟服务及测试目录由脚本自行清理。

总仓交付包在 `archives/webcomponents-0.1.2.zip`，SHA-256 为 `9F3943D30095B7B8ED83EC3B2845AEE0E401C8841CBAC23B3E7DDD6A67D0C398`。复审完成后的宿主接入、正式更新和部署按各项目确认流程办理。
