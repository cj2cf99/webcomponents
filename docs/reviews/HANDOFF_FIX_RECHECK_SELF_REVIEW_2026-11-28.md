# 0.1.4 交接复审修正与自审

2026-11-28 JST · 状态：待用户确认

## 对象、范围与基线

用户原话为“这是复审意见，修改并自审”。本轮处理[交接修正复审](HANDOFF_FIX_REVIEW_2026-11-28.md)的 N1–N3，沿用[原始需求和接口](REQUIREMENTS_INTERFACE_SELF_REVIEW_2026-11-28.md)、[已确认的普通 DOM、异常值降级及读屏决定](HANDOFF_REVIEW_2026-11-28.md)和[0.1.3 候选记录](HANDOFF_FIX_SELF_REVIEW_2026-11-28.md)。Git 基线为 `main` 的 `ffd6d3ac3dddc18ca074f523ff7e778ab9ee805d` 及含未提交改动的 0.1.3 工作区。实地读回旧候选 ZIP 的 SHA-256 为 `e90d7a272331a43884e9c3d304cbee7c18c387050c87c43640ea0df55dc3f625`。

核对总仓规则、API、迁移、`G:/selftool/resourceforlater/docs/FRAMEWORK_PREFERENCES.md`、`G:/selftool/resourceforlater/docs/DESIGN.md` 界面约定与备忘录索引、`G:/cloudflare/myapp/docs/design/heatmap/README.md` 中静态资源接入约定。沿用前轮记录的全局和来源设计参考。串行批次截止、普通 DOM 单文件接入和主站资源白名单沿用既有设计。

## 发现、修正与证据

| 编号 | 级别 | 证据、影响与处置 |
| --- | --- | --- |
| N1 | 中 | 0.1.3 使用零尝试次数推断超限，未上行的超时图片也被归类为 `PHOTO_LIMIT`。改由入队时的容量拒绝标记决定。复审探测中一张上传中、两张待传均为 `PHOTO_UPLOAD_FAILED`，原因为“传输超时”，尝试次数为 1、0、0；控件层报告两个失败事件和两条日志。20 张上限的拒绝项仍为 `PHOTO_LIMIT`。 |
| N2 | 低 | 两个上传控件的行内 `display:block` 会覆盖宿主显隐和布局。改为每文档一次的零特异性默认样式，带 `hidden` 时退出默认规则。两个宽度分别验证图片及 TXT 默认块级、`hidden`、宿主隐藏类和挂载前行内 `display:grid`。 |
| N3 | 低 | 主站现有资源测试只扫描 `from` 导入，遗漏副作用导入。迁移说明补齐测试文件、匹配改法和验收步骤。候选静态测试通过，在副本移除 `sector-heatmap.js` 路由时按预期失败。 |
| R1-1 | 低 | 自审发现 `start` 的通知回调若追加一批，首批可能已在回调期间处理完毕，随后按 `item.done` 再次记录并安排移除。容量拒绝专用分支改为只看 `item.limit`，真实上传的失败统一由 `finish` 处理。同步模拟请求验证两张失败图各记一次。 |

独立版本仅调整 `photo-upload` 和 `txt-upload` 至 0.1.4。保留现有个股行节点判断，涉及跨窗口的节点仍可传入。历史复审和历史 ZIP 保留。登记预演为 12 项待迁移、0 项失败。

## 逐轮自审

| 轮次 | Bug、缺漏和边界 | 流程 | 需求及确认设计 | 合规与最简 | 有收益的优化 | 发现、修正、验证及遗留 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 核对活动项、未开始项、容量拒绝和通知回调追加 | 查每项最终失败的日志与移除安排，验证两种上传控件样式初始化 | 对照明确错误、宿主控制样式和 myapp 接入要求 | 保留两个单文件入口和原队列 | 入队判断同时供初始状态和错误分类使用 | 发现 R1-1 并修复；持续回归新增定向断言，375 / 980 均通过。无遗留，连续达标 0。 |
| 2 | 复跑复审方探测、双宽度浏览器及 myapp 队列 | 复查队列超时收敛、宿主替代、静态资源正负对照及登记预演 | 核对三项发现及先存后传、原编号重试和日志去重 | 宿主只读取，候选放忽略目录；回读版本和历史包 | 审查默认样式每文档只挂一次 | 双宽度各 26 / 46 项，宿主 19 组一致，主站队列 23/23，资源测试正负对照均符合预期。无新问题、无遗留，连续达标 1。 |
| 3 | 核对 ZIP 完整性、文件哈希和独立解包通用回归 | 验证交接入口、排除本机文件，回读登记预演 | 对照 N1–N3 逐项核对归档源码、接口和迁移步骤 | 检查版本独立登记、历史归档和临时目录 | 从无登记和宿主快照的副本运行回归 | 29 个文件完整且与工作区逐字节一致。从独立解包副本验证登记 14 项，两个宽度的新组件各 26 项、抽取组件各 46 项。无新问题、无遗留，连续达标 2。 |

## 实际命令与结果

| 命令或检查 | 结果 |
| --- | --- |
| `git diff --check`、`node --check`（7 组件、工具、验证脚本） | 通过。Git 对普通文档提示将来按本机配置签出为 CRLF。 |
| `node tools/components.mjs update --dry-run` | `{"done":0,"unchanged":0,"pendingMigration":12,"planned":0,"failed":0}` |
| `node verification/registry-check.mjs` | 14 项通过，包括 CRLF 签出、旧指纹、手改保护及缺失恢复。 |
| `node browser-checks.mjs new-components-check.html 375` / `980`、`node existing-components-check.mjs 375` / `980` | 新组件各 26 项，抽取组件各 46 项。Chrome 通过本机模拟服务运行。 |
| `node probe2-run.mjs` | 复跑复审方探测，3 个直接超时日志均为 `PHOTO_UPLOAD_FAILED`，控件两条事件同码；隐藏为 `none`，预设布局为 `grid`。 |
| `node verification/prepare-integration.mjs`、`node integration-server.mjs before / after 375 / 980`、`node verification/review-recheck-2026-11-28/compare-fixed.mjs` | 生成隔离副本与 PE Band V2。双宽度原版各 28 项、候选各 31 项通过，均 19 组一致，126 行个股，过期现价／涨跌 121／121。 |
| `node --test verification/integration-candidate/myapp/tests/heatmap-assets-registered.test.mjs` | 正对照 1/1。负对照 `python -X utf8 verification/review-recheck-2026-11-28/route-negative.py` 确认移除新路由时测试退出码 1，并指出副作用导入文件未登记。 |
| `python -X utf8 verification/review-2026-11-28/myapp-uploads.py` | 主站五个上传测试文件，原版和换入队列的候选副本均 23/23；候选沿用上轮确认的两条网络文案断言。 |
| 打包和独立解包回归 | `python -X utf8 verification/review-recheck-2026-11-28/package-fixed.py extract` 生成并回读 29 个文件，排除本机登记、宿主验证材料和历史包。独立解包后登记 14 项、375 / 980 像素的新组件各 26 项、抽取组件各 46 项通过。清理解包目录后重打包，逐字节回读通过。 |

生产附件写入、受控线上页面、真实融资余额、物理触屏及 myapp 全量测试未执行。双主题对照沿用宿主套件对真实渲染样式的比较。本轮没有重新拍截图。

## 被测候选文件 SHA-256

| 文件 | SHA-256 |
| --- | --- |
| `components/flip-card.js` | `592c0987dbc94abfdd6b0bb90c045d484db8a64ae999a7fbe190ae5b6eb52bfe` |
| `components/photo-upload.js` | `92ae3b61310eb386d5419ba6898eb439d23268987927a6e2ea9213d69385a4d4` |
| `components/sector-heatmap.js` | `994310104d7719ad66c9197719c8f7849827ad90a4faf99a9d584fff24baf7bb` |
| `components/stock-observation-row.js` | `f852a38078293ad355453d296666e73cb22fa7425e320cfb028aa623426aecde` |
| `components/txt-upload.js` | `a30c67e8cc469b510eebbddd942e6c49a4df67cdaa4b8f87f25eba3659ad2825` |
| `components/valuation-axis.js` | `61970f5700c3e26f1cc0e13d6eacbc1c4ece8ab91adcab3303ff527ed4e94569` |
| `components/wipe-slider.js` | `aa28ffa9ae31102b6acbe932d8515547b4766a07fe98f2d383b62dff4ad45579` |
| `tools/components.mjs` | `e584d099431d6e2c785122ad386b2c83040328a40d25db7cd461d9bb9f65274e` |
| `catalog.json` | `970a132667f747f6cb1fff0e77d2976d6ebdfcfc45b4793a2c8b46ac9437483d` |
| `verification/existing-components-check.html` | `ed5c7cc7e7b633060f63a604f20b21717aec90b8576a2fe95cea9e272742988a` |

## 改动与清理

修改两个上传组件、目录版本、API、迁移和交接文档及通用验证；生成新归档和本报告。隔离宿主和验证结果存本机忽略目录；临时探测副本、归档解包目录、临时测试仓和 Chrome 配置在验证后清理。宿主源码只读取。未提交、未推送、未部署。

## 结论

**自审通过**。三轮复核，最后两轮连续无新问题、无遗留问题。范围为 WebComponents 0.1.4 候选和隔离宿主验证。

