# 交接修正复审报告（0.1.3 候选）

2026-11-28 JST · 状态：**待用户确认**

## 结论

**有条件通过。**

- 上一份[复审报告](HANDOFF_REVIEW_2026-11-28.md)的 H1–H3、M1–M6 和用户确认的 M1、M2、L4 已落实，复验步骤 1–5 通过。
- 修正中引入 1 个中级别回归（N1：排队图片超时被报成超限）。另有 2 个低级别问题。
- 条件：提交代码或接入宿主前修复 N1。修复前，[修复自审报告](HANDOFF_FIX_SELF_REVIEW_2026-11-28.md)中“无新问题、无遗留问题”的结论不成立。

结论范围为总仓候选和隔离宿主替代验证。没有切换正式宿主，没有部署。

## 对象与基线

- 对象：当前工作区的修复结果，六个组件 0.1.3，翻牌卡 0.1.2。
- Git：`main` / `ffd6d3ac3dddc18ca074f523ff7e778ab9ee805d`，改动均未提交。
- 交付包 `archives/webcomponents-0.1.3.zip`：SHA-256 `E90D7A272331A43884E9C3D304CBEE7C18C387050C87C43640EA0DF55DC3F625`。27 个文件与审核时工作区一致，无缺漏，不含本机登记表。本报告在打包之后生成，不在包内。
- 对照依据：上一份复审报告的发现、用户确认记录和修改说明，`AGENTS.md`、`docs/API.md`、`docs/MIGRATION.md`，修复自审报告。
- 下列文件的完整 SHA-256 与修复自审报告所列一致：

| 文件 | SHA-256（前 16 位） |
| --- | --- |
| components/flip-card.js | 592c0987dbc94abf |
| components/photo-upload.js | 0949c5a3d519076d |
| components/sector-heatmap.js | 994310104d7719ad |
| components/stock-observation-row.js | f852a38078293ad3 |
| components/txt-upload.js | e9e4eb5d43578c42 |
| components/valuation-axis.js | 61970f5700c3e26f |
| components/wipe-slider.js | aa28ffa9ae31102b |
| tools/components.mjs | e584d099431d6e2c |
| catalog.json | d35935839d47b21f |

## 审核方式与实际命令

单轮差异阅读和临时副本实测（Windows、Node 24、无界面 Chrome）。主会话完成，未用子代理。

| 复验步骤 | 命令或检查 | 结果摘要 |
| --- | --- | --- |
| 1 | 核对 `catalog.json` | 六个组件 0.1.3，翻牌卡 0.1.2 |
| 2 | `git diff --check`、`node --check`（组件、工具、验证脚本） | 通过 |
| 2 | `node tools/components.mjs update --dry-run` | `pendingMigration: 12`、`failed: 0` |
| 3 | 可见文件建临时仓库，`core.autocrlf=true` 提交并克隆 | 组件源 CR 数为 0；验证目录只含 6 个通用文件 |
| 3 | 在该克隆中跑 `registry-check.mjs` | 14 项通过 |
| 3 | 同一克隆中跑新组件、抽取组件检查（375 / 980） | 各 26 项、各 35 项通过 |
| 3 | `prepare-integration.mjs` | 成功；派生文件注册 `peband-valuation-axis` |
| 3 | `integration-server.mjs before / after 375 / 980` | 28 / 31 项通过；19 组结果相同，126 行，过期现价与涨跌 121 / 121；候选结果与保存的 JSON 一致 |
| 3 | `WEBCOMPONENTS_DROP_STALE=1` 负对照 | 退出码 1，失败项“StockCheck 现价和涨跌过期标记一致” |
| 3 | myapp 热力图资源测试（候选副本，原版测试与改后测试） | 各 1/1 通过 |
| 4 | 主站 5 个上传测试文件（临时副本） | 原版 23/23；换新模块、测试不改 21/23（仅 2 条旧文案断言）；改 2 条断言后 23/23 |
| 5 | 定向浏览器探测；个股行重新截图；查看四张双主题截图 | 见下两节 |

未执行：生产附件写入、受控线上页面、真实融资余额、物理触屏、myapp 全量测试。宿主上传区截图沿用修复方生成的文件，本次以套件内两套主题的样式比较复验，未重新截取带队列的画面。

## 原发现复验

| 编号 | 结果 | 本次证据 |
| --- | --- | --- |
| H1 | 通过 | 121 / 121；重新截图可见涨跌列红框；负对照能失败 |
| H2 | 通过 | 主站测试见步骤 4；迁移文档列出四个调用方 |
| H3 | 通过 | 强制 CRLF 签出、旧 CRLF 指纹、手改保护、缺失恢复均通过 |
| M1 | 通过（附 N2） | 双主题截图与替换前一致，失败提示多出状态码，上传行约下移 3px；网址框回车未提交表单；表单 `inert` 时 `paste` 返回 false；挂载前配置、克隆节点只生成一次结构 |
| M2 | 通过 | 字符串价格、`NaN`、对象偏离、异常标记和图表均渲染 7 列，各记 1 个对应字段；空值不记日志 |
| M3 | 通过（附 N3） | 迁移说明已写明分别导入；热力图内嵌估值对照通过 |
| M4 | 部分通过 | 实例定位、队列单次记录、派生元素名通过；错误码分类见 N1 |
| M5 | 通过 | 先赋值后挂载、先挂载后赋值、坏 JSON，经三次改宽度和重新挂载，均 1 条日志、1 次事件；赋正确数据后恢复 |
| M6 | 通过 | 比较对象改为渲染结果，两宽度复现一致 |
| L1、L3、L5、L6、L8、S1 | 通过 | 文档、登记检查、全新克隆、交付包和预演数量 |
| L2 | 通过 | 四个边缘测点偏差不超过 1px，键盘、鼠标、模拟触屏通过 |
| L4 | 通过 | “暂无数据”“年初至今（YTD）”已恢复，接受项保持 |
| L7 | 通过 | 修复自审含基线、命令和文件哈希 |

## 新发现

### N1（中）排队图片超时被报成“超过 20 张上限”

- 证据：`components/photo-upload.js:3-7` 的 `uploadFailure` 用 `item.attempts===0` 判定 `PHOTO_LIMIT`。0.1.2 的条件还要求错误文字以“最多”开头，本次删掉了该条件。
- 实测：选 3 张图，第 1 张未返回时触发 20 秒批次超时。第 2、3 张记录为 `code: PHOTO_LIMIT`、`message: 传输超时`。控件派发的 `component-error` 同样是 `PHOTO_LIMIT`。
- 影响：队列串行，网络慢时容易出现；日志和事件把超时指向数量上限，宿主按错误码处理时会判断错误。
- 建议：在 `start()` 生成条目时记 `limit: index >= available`，错误码改按该标记判断。
- 验收：上述场景三项均为 `PHOTO_UPLOAD_FAILED`；超过 20 张的项仍为 `PHOTO_LIMIT`。在 `existing-components-check.html` 现有超时用例中补错误码断言。
- 未被测出的原因：现有断言只覆盖真正超限时的 `PHOTO_LIMIT`。

### N2（低）宿主无法再隐藏或改变两个上传控件的显示方式

- 证据：`photo-upload.js` 与 `txt-upload.js` 的 `#initialize` 写入行内样式 `display:block`。实测设置 `hidden`、添加 `display:none` 类后仍为 `block`；宿主预设的行内 `display:grid` 被覆盖。
- 影响：与 M1“样式由宿主控制”相反。当前候选宿主未隐藏这两个元素，现有对照不受影响。
- 建议：删掉行内赋值，改为向页面插入一次零优先级样式 `:where(photo-upload:not([hidden])){display:block}`，TXT 同样处理。
- 验收：`hidden` 与宿主类能隐藏控件，默认仍为块级。

### N3（低）主站资源测试的改动没有写进迁移步骤

- 证据：副作用导入的检查只改在本机候选副本（`prepare-integration.mjs` 改写正则）。myapp 原测试对候选副本也通过，因为它只匹配 `from './x.js'`。`MIGRATION.md` 未要求同步改测试。
- 影响：正式接入后，漏登记副作用导入的文件时原测试发现不了。
- 建议：在 MIGRATION 热力图一条中写明接入时同步放宽该测试的匹配。

## 最简化设计意见

- 本次修正保持单文件组件和原有结构，没有新增依赖，范围合适。
- 可选删减：`stock-observation-row.js` 新增的跨窗口节点判断（`ownerDocument.defaultView.Node`）不在复审项和接口文档中。临时副本改回 `instanceof Node` 后，抽取组件检查 35 项和 980 宽度宿主对照 31 项仍通过。若没有跨 iframe 传图的实际需要，可以改回。

## 建议处理顺序

1. 修 N1 并补断言。
2. 顺带处理 N2、N3。
3. `photo-upload`（及改到的 `txt-upload`）升版本，重新打包，重跑步骤 2–4。

## 本次改动与清理

- 项目内新增：本报告，以及 `verification/review-recheck-2026-11-28/` 中的探测页和运行脚本（本机忽略目录）。脚本依赖相对路径，复跑时放到 `verification/` 副本根层。
- 组件、工具、既有文档、登记表、验证材料和归档在审核前后做 SHA-256 比对，79 个文件一致。
- 测试在会话临时目录副本中运行，宿主项目只读取。本地模拟服务和浏览器随脚本退出。
- 未提交、未推送、未部署。
