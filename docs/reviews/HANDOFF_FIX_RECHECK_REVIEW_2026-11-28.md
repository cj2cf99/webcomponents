# 0.1.4 修正核查报告

2026-11-28 JST · 状态：**待用户确认**

## 结论

**通过。**

- 上一份[修正复审报告](HANDOFF_FIX_REVIEW_2026-11-28.md)的 N1、N2、N3 均已修复，通过条件（修复 N1）满足。
- 修复方自审发现的 R1-1（通知回调追加图片时重复记录）也已核实修复。
- 复验步骤 2–4 全部通过。没有新的需修复问题，另有 1 条提示（O1）。
- [本轮自审报告](HANDOFF_FIX_RECHECK_SELF_REVIEW_2026-11-28.md)所列数量与哈希复现一致。

结论范围为总仓 0.1.4 候选和隔离宿主替代验证。正式宿主接入与发布按各项目流程办理。

## 对象与基线

- 对象：当前工作区。`photo-upload`、`txt-upload` 为 0.1.4，`flip-card` 0.1.2，其余四个 0.1.3。
- Git：`main` / `ffd6d3ac3dddc18ca074f523ff7e778ab9ee805d`，改动均未提交。
- 交付包 `archives/webcomponents-0.1.4.zip`：SHA-256 `A89AB954324D1841577BFFB22BD7E77AF000FFD78EDD3CC90228C6379F38ACB8`。29 个文件与审核时工作区一致，无缺漏，不含本机登记和宿主材料。本报告在打包之后生成，不在包内。历史包保留。
- 与上次复审相比改动的文件：两个上传组件、`catalog.json`、`docs/API.md`、`docs/MIGRATION.md`、`HANDOFF.md`、`verification/existing-components-check.html`。

| 文件 | SHA-256（前 16 位） |
| --- | --- |
| components/photo-upload.js | 92ae3b61310eb386 |
| components/txt-upload.js | a30c67e8cc469b51 |
| catalog.json | 970a132667f747f6 |

其余五个组件和 `tools/components.mjs` 与上次复审时一致。

## 审核方式与实际命令

单轮差异阅读和临时副本实测（Windows、Node 24、无界面 Chrome）。主会话完成，未用子代理。

| 步骤 | 命令或检查 | 结果摘要 |
| --- | --- | --- |
| 2 | `git diff --check`、`node --check` | 通过 |
| 2 | `node tools/components.mjs update --dry-run` | `pendingMigration: 12`、`failed: 0` |
| 3 | `core.autocrlf=true` 全新克隆 | 组件源 CR 数为 0 |
| 3 | 克隆中 `registry-check.mjs` | 14 项通过 |
| 3 | 克隆中新组件、抽取组件检查（375 / 980） | 各 26 项、各 46 项通过 |
| 3 | `prepare-integration.mjs`、`integration-server.mjs before / after 375 / 980` | 28 / 31 项通过；19 组相同，126 行，过期现价与涨跌 121 / 121 |
| 3 | `WEBCOMPONENTS_DROP_STALE=1` 负对照 | 按预期退出码 1 |
| 3 | myapp 热力图资源测试正对照、`route-negative.py` | 1/1 通过；移除路由后按预期失败 |
| 4 | 主站 5 个上传测试文件（临时副本） | 原版 23/23；测试不改 21/23（仅 2 条旧文案断言）；改断言后 23/23 |
| 验收 | 复跑上次探测页 | 见下表 |
| 验收 | 临时副本中分别撤销四处修正后跑抽取组件检查 | 四次均失败于对应断言，新增回归有效 |
| 验收 | 超限与超时混合、重复挂载、宿主样式、Shadow DOM、跨文档探测 | 见下表与 O1 |

未执行：生产附件写入、受控线上页面、真实融资余额、物理触屏、myapp 全量测试。本次未重新截图，上传区外观依靠宿主套件在两套主题下的样式比较。

## 逐项核查

| 编号 | 结果 | 证据 |
| --- | --- | --- |
| N1 | 通过 | 3 张图超时，均为 `PHOTO_UPLOAD_FAILED`，尝试次数 1、0、0；控件事件同码。已有 18 张时选 4 张并超时：超限的 2 张为 `PHOTO_LIMIT`，另 2 张为 `PHOTO_UPLOAD_FAILED`，各记一次，队列清空 |
| N2 | 通过 | 默认块级；`hidden`、宿主隐藏类生效；宿主行内 `grid` 与元素选择器样式能覆盖默认值；重复挂载只插入一次样式；移入另一文档后该文档补插样式。主站资源页的内容安全策略允许内联样式 |
| N3 | 通过 | `MIGRATION.md` 写明测试文件、匹配改法和验收步骤；负对照能指出未登记的副作用导入 |
| R1-1 | 通过 | 撤销该修正时“只记录一次终态失败”断言失败 |

## 提示

**O1（不要求修改）** 宿主若把这两个控件放进自己的 Shadow DOM，页面级默认样式进不去，控件显示为行内。实测 `display: inline`。这是上次复审建议的零优先级样式写法带来的限制；当前宿主都放在普通页面中。日后出现这种接入时，由该宿主补一句 `display:block` 即可。

上次列出的可选删减（个股行跨窗口节点判断），修复方决定保留，不作为发现项。

## 本次改动与清理

- 项目内新增：本报告，以及 `verification/review-recheck-2026-11-28/probe3.html`（本机忽略目录）。该探测页依赖相对路径，复跑时放到 `verification/` 副本根层。
- 其余被审文件审核前后 SHA-256 一致。
- 测试在会话临时目录副本中运行，宿主项目只读取。本地模拟服务和浏览器随脚本退出。
- 未提交、未推送、未部署。
