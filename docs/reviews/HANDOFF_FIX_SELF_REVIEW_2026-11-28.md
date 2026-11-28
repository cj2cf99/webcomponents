# 交接复审修正与自审

2026-11-28 JST · 状态：待用户确认

## 对象、范围与基线

本次原话为“这是复审意见，修改并自审”。按[交接复审报告](HANDOFF_REVIEW_2026-11-28.md)的 H1–H3、M1–M6、L1–L8 和派生文件登记建议执行。M1、M2、L4 依该报告的用户确认。原始要求和后续决定见[需求接口自审](REQUIREMENTS_INTERFACE_SELF_REVIEW_2026-11-28.md)、[0.1.2 交接](../../HANDOFF.md)及[原宿主验证](HOST_REPLACEMENT_REVIEW_2026-11-28.md)。基线是 `main` 的 `ffd6d3ac3dddc18ca074f523ff7e778ab9ee805d` 及复审记录的未提交 0.1.2 工作区。候选的六个改动组件升为 0.1.3，翻牌卡沿用既有的 0.1.2。

查阅总仓规则、API、迁移和既有审核，核对全局规则 `C:/Users/Public/UNIFIED_RULES.md` 与 `G:/selftool/resourceforlater/docs/FRAMEWORK_PREFERENCES.md`。来源与主站核对依据为 `G:/selftool/resourceforlater/docs/DESIGN.md`、`G:/cloudflare/myapp/docs/design/resources/design.md`、`G:/cloudflare/myapp/docs/design/heatmap/README.md`、`G:/component/HeatMap/docs/README.md` 及同目录的《开发记录》、`G:/stockcheck/docs/README.md` 和同目录的 `STOCK_PERIOD_RETURNS_DESIGN_HANDOFF_20261106.md`、`PEBAND_V2_REQUIREMENTS_AND_DESIGN.md`。按这些约定复用主站皮肤、上传协议、股价展示和派生链。查项目规则、文档索引及备忘录文件名后，未找到另外独立命名的总仓或全局开发设计备忘录。子项目和主站以上述既有设计和实现记录为依据。

## 复审发现的处置

| 编号 | 级别 | 影响、修正与验证 |
| --- | --- | --- |
| H1 | 高 | 行情过期时现价与涨跌容器都带状态类。两个宽度的原版和候选各显示 121 / 121；在隔离服务中去掉加入涨跌过期类的代码，测试按预期失败。 |
| H2 | 高 | 图片队列可在无 DOM 的 Node 环境导入。主站四个调用方已列入迁移文档。主站五个测试文件原版与候选均为 23 通过；候选副本同步了两条有意更新的网络失败文案断言。 |
| H3 | 高 | `.gitattributes` 固定组件为 LF。托管比对接受 CRLF，兼容旧登记的 CRLF 指纹，既有来源的 `sourceHash` 仍按原字节计算。临时 Git 签出、旧指纹、手改保护和中断续跑均通过。 |
| M1 | 中 | 图片与 TXT 输出普通 DOM 并沿用原类名。雅致、赛博截图复现按钮皮肤、粘贴提示、缩略图角标和队列配色。浏览器还核对了动效、禁用、粘贴、普通回车和 Ctrl+Enter 以及 TXT 原编号重试。桌面截图中候选上传行约下移 3px，HTTP 失败提示附带状态码。 |
| M2 | 中 | 非有限数值按缺失显示，每个异常字段附标的编号记录。无效标记忽略，图表参数无效时显示“暂无估值图”，遵循已确认的必填项抛错边界。三行输入中的中间坏行不会截断下方行，缺编号仍抛错。 |
| M3 | 中 | 热力图候选显式导入两个独立组件。myapp 隔离副本也登记新文件并保留原估值路由，静态资源检查通过，覆盖副作用导入。HeatMap 原宿主和候选都渲染板块详情内嵌估值图。 |
| M4 | 中 | 个股、估值和热图错误补实例定位；上传队列记录终态失败和上限拒绝，每项一次，控件使用原错误事件。独立队列验证 HTTP 413、三次尝试、容量拒绝。PE Band V2 候选用真实元素名记录错误。 |
| M5 | 中 | 同次估值赋值仅记录和派发一次错误，宽度变化跳过错误状态。坏数据挂载后连续三次改宽度复现 1 条日志和 1 次事件；再赋值可再次报错。图片预览按引用去重；V2 继续由原生成器派生。 |
| M6 | 中 | 对照采集热力图渲染色块与文字、样式和布局，比较 126 行七列文本、状态类、提示、读屏文字和可比较的估值标记及涨跌芯片配色。按确认仅归一个股代码间距及偏离百分数的零值符号、负号字形。两宽度各 19 组结果一致。 |
| L1 | 低 | API 补充全页粘贴先检查 `defaultPrevented`。组件内粘贴冒泡到页面时只产生一条上传。 |
| L2 | 低 | 透明滑块手柄改为 1px。两宽度四个靠边测点偏差均不超过 1px，方向键、鼠标拖动和 Chrome 模拟触屏通过。 |
| L3 | 低 | 显式 `install` 可恢复缺失托管文件，`update` 仍诊断已安装目标缺失。两条路径均由登记测试执行。 |
| L4 | 低 | 恢复“涨跌幅暂无数据”和“年初至今（YTD）”。缺失仍显示“—”。提示及读屏文本逐行对照一致。 |
| L5 | 低 | 删除 Wipe 示例的重复日志，当前交接和报告均使用 `verification/integration-candidate/`。 |
| L6 | 低 | 通用登记、浏览器、组件检查由仓库维护。候选、宿主脚本、样本和结果继续忽略。 |
| L7 | 低 | 本次复验保留发现编号、级别、命令证据、基线和文件哈希。 |
| L8 | 低 | 新候选包用仓库可交付文件清单生成，排除本机登记和对照材料；旧 ZIP 保留供历史复审。 |
| S1 | 低 | 通过工具注销两个 PE Band V2 生成物的既有登记。其余 12 条保留待迁移，整页入口将在各宿主迁移后处理。 |

## 逐轮自审

| 轮次 | Bug、缺漏与边界 | 流程 | 原始要求与已确认设计 | 合规与最简化 | 范围内优化 | 发现、修正、验证、遗留 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 查行情降级、过期状态、错误挂载、终态上传和恢复安装 | 检查 Ctrl+Enter、粘贴去重、先存后附加以及 Git 换行签出 | 对照普通 DOM、标的提示、独立模块和默认具体错误 | 检查单文件安装及既有来源指纹 | 将宿主对照落到实际渲染 | **R1-1（中）** 源码对照发现缺失和零涨跌文字前景色有偏差，恢复原宿主颜色和涨跌格式。**R1-2（低）** 首轮验证缺真值层对照、快捷键及挂载前配置，补回归和过期负对照。**R1-3（低）** 修正估值图重挂载应保留已解析数据的门槛。相关浏览器验证通过。连续达标 0，下一轮复核主站迁移路径。 |
| 2 | 复跑两个宽度、独立队列和生成器后读回派生元素错误 | 复查实际模块相对导入和主站路径 | 独立估值和热图入口与主站显式资源表相符 | 候选仅留在本机验证目录 | 复用主站静态资源检查 | **R2-1（中）** 热力图隔离对照最初仅覆盖来源宿主。补 myapp 资源表候选，在原测试副本加入副作用 import 检查，1/1 通过。目视核对 4 张双主题前后截图。当前无遗留，连续达标 0。 |
| 3 | 复核 19 组真实结果、两列过期数及负对照 | 复跑上传队列和登记预演、复核 TXT 原编号 | 核对六组件升版和两种主题的必要交互 | 宿主正式路径和数据库均无写入，派生登记移除 | 复核保留单文件结构与现有回归脚本 | 比较器通过，主站队列原版和候选各 23/23，预演 12 待迁移、0 失败。无新问题、无遗留，连续达标 1。 |
| 4 | 核对归档中被测组件与工作区字节一致，独立归档跑通用回归 | 查验归档不依赖本机登记或宿主夹具，复核现有宿主对照 | 回读原始交接和用户决定，核对六组件版本与可交付范围 | 清点忽略项、审核记录以及临时副本清理 | 检查可移植入口是否已覆盖复审所需 | 归档 27 个文件逐字节核对，通过 ZIP 完整性检查；解包后登记 14 项、新组件两个宽度各 26 项、抽取组件各 35 项通过。无新问题、无遗留，连续达标 2。 |

## 执行命令和结果

| 命令 | 实测摘要 |
| --- | --- |
| `git diff --check`、`node --check` | Git 差异检查及 7 个组件、工具和验证脚本语法检查通过。普通文档出现 Git CRLF 提示。 |
| `node tools/components.mjs update --dry-run` | `{"done":0,"unchanged":0,"pendingMigration":12,"planned":0,"failed":0}` |
| `node verification/registry-check.mjs` | 14 项通过，包括 `core.autocrlf=true` 强制重新签出、旧 CRLF 指纹和缺失恢复。 |
| `node browser-checks.mjs new-components-check.html 375` / `980` | 各 26 项。 |
| `node existing-components-check.mjs 375` / `980` | 各 35 项。 |
| `node verification/prepare-integration.mjs` | “隔离宿主替换完成，含由原生成器派生的 PE Band V2”。 |
| `node --test verification/integration-candidate/myapp/tests/heatmap-assets-registered.test.mjs` | `tests 1 / pass 1 / fail 0`，原 myapp 静态测试的隔离副本。 |
| `node integration-server.mjs before/after 375/980`、`node review-2026-11-28/compare-fixed.mjs` | 每宽度原版 28 项、候选 31 项。每宽度 19 组相同，126 行，过期现价和涨跌各 121 行。 |
| `WEBCOMPONENTS_DROP_STALE=1` 时运行 `node integration-server.mjs after 375` | 退出码 1，首个对应失败为“StockCheck 现价和涨跌过期标记一致”。变异仅存在于模拟服务响应。 |
| 用本机截图脚本调用 `node integration-server.mjs before/after 980` | 雅致、赛博各一组前后截图，位于 `verification/review-2026-11-28/` 的 `{before,after}-{ink,cyber}-form.png`。 |
| `python -X utf8 verification/review-2026-11-28/myapp-uploads.py` | 隔离副本用 `node --test` 跑五个上传测试文件，原版及换模块后均 `tests 23 / pass 23 / fail 0`。 |
| 归档回读与独立解包回归 | `python -X utf8 verification/review-2026-11-28/package-fixed.py extract` 生成并回读 27 个文件；独立解包后登记 14 项通过，375 / 980 像素两套浏览器测试分别各 26、35 项通过。 |

实测环境为 Windows、Node 24.22.1、Git 2.56.0.windows.4、Chrome 158.0.8127.88。初次在默认沙盒启动浏览器遇到 DevTools 启动限制，诊断时本地端口返回 `EACCES`。随后用已授权的无界面 Chrome 和仅监听本机的模拟服务完成实测。宿主交互证据来自隔离副本。生产附件写入、受控线上页面、真实融资余额、物理触屏和 myapp 全量测试未执行，属于各宿主正式接入及发布阶段。融资余额已验证触发原请求入口。此轮自审的替代验证范围为原宿主本地快照、模拟接口和 Chrome 模拟触屏。

## 候选文件 SHA-256

| 文件 | SHA-256 |
| --- | --- |
| `components/flip-card.js` | `592c0987dbc94abfdd6b0bb90c045d484db8a64ae999a7fbe190ae5b6eb52bfe` |
| `components/photo-upload.js` | `0949c5a3d519076d4e34478e50850560e1da95db5ee862bfe2544e86c4a4c941` |
| `components/sector-heatmap.js` | `994310104d7719ad66c9197719c8f7849827ad90a4faf99a9d584fff24baf7bb` |
| `components/stock-observation-row.js` | `f852a38078293ad355453d296666e73cb22fa7425e320cfb028aa623426aecde` |
| `components/txt-upload.js` | `e9e4eb5d43578c42e0577a79082f14c2e5184bde0c580f300de64e0a55d279a3` |
| `components/valuation-axis.js` | `61970f5700c3e26f1cc0e13d6eacbc1c4ece8ab91adcab3303ff527ed4e94569` |
| `components/wipe-slider.js` | `aa28ffa9ae31102b6acbe932d8515547b4766a07fe98f2d383b62dff4ad45579` |
| `tools/components.mjs` | `e584d099431d6e2c785122ad386b2c83040328a40d25db7cd461d9bb9f65274e` |
| `catalog.json` | `d35935839d47b21f5c5327af4bb09fceaf24f541e2a2ed733be48e447ff7b6d6` |

## 改动与清理

总仓改动为六个组件、同步工具、版本表、文档、通用验证、归档及本机登记。宿主源码只读取，候选样本、截图及命令留痕在本机忽略目录。保留此前的原始交接、复审意见与归档。临时上传测试副本和 Chrome 配置由相应脚本清理，独立解包目录验证后清理。未提交、未推送、未部署。

## 结论

**自审通过**。四轮复核，最后连续两轮无新问题、无遗留问题。结论适用于总仓候选及所列隔离宿主替代验证，正式宿主接入仍按各项目流程办理。

