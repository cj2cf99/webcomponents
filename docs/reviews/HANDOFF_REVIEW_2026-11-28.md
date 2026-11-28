# 交接复审报告（0.1.2 工作区）

2026-11-28 JST · 状态：**M1、M2、L4 的处理方向已经用户确认，修改由用户进行**（见文末“用户确认记录”与“修改说明”）

## 结论

**不通过**（按“标准组件可替代原宿主并维持原功能”这一目标）。

- 交接中的版本、哈希和测试数量均复现一致。
- 0.1.2 的默认控制台日志可以保留，但有遗漏和重复（M4、M5）。
- 宿主接入前有 3 个高级别问题：个股行丢失过期标记、上传模块替换后主站测试失败、换行符使更新同步误报手改。
- 当前没有切换任何宿主、没有部署，线上不受影响。

通过条件：修复 H1–H3，处理 M3，对 M1、M2 作出取舍，补上渲染层对照后复验。

## 对象、范围与基线

- 对象：`HANDOFF.md`（与 `G:\chat\2026-11-28\zhe\outputs\HANDOFF.md` 逐字节一致）所指的当前工作区 0.1.2，含未提交改动。
- Git：`main` / `ffd6d3ac3dddc18ca074f523ff7e778ab9ee805d`，`git ls-remote origin` 读回相同。
- 交付包 `archives/webcomponents-0.1.2.zip`：SHA-256 `9F3943D3…C398` 与交接一致，完整性通过，18 个文件与工作区逐字节一致。
- 工作区文件 SHA-256（前 16 位）：

| 文件 | SHA-256 |
| --- | --- |
| components/flip-card.js | 592c0987dbc94abf |
| components/photo-upload.js | 872f8621505814d3 |
| components/sector-heatmap.js | 64923101ce57cda0 |
| components/stock-observation-row.js | 4ab04bfb69776f4e |
| components/txt-upload.js | e2991a78942dc9d4 |
| components/valuation-axis.js | b3aab00d5c4723e5 |
| components/wipe-slider.js | 602142d9d9f8f4ff |
| tools/components.mjs | d54661f5b4394cf8 |

- 对照依据：`docs/reviews/REQUIREMENTS_INTERFACE_SELF_REVIEW_2026-11-28.md` 中的原话、`AGENTS.md`、`docs/API.md`、`docs/MIGRATION.md`、两份既有报告、`G:\selftool\resourceforlater\docs\FRAMEWORK_PREFERENCES.md`、本机四个宿主的现有源码。

## 审核方式与实际命令

单轮代码阅读、原宿主源码比对、临时副本实测（Windows、Node 24.22.1、无界面 Chrome）。主会话完成，未用子代理。本次不是“自审”多轮流程。

| 命令或检查 | 结果摘要 |
| --- | --- |
| `git diff --check`、`node --check`（7 组件及工具） | 通过 |
| `node registry-check.mjs` | 10 项通过 |
| `node browser-checks.mjs new-components-check.html 375 / 980` | 各 25 项通过 |
| `node existing-components-check.mjs 375 / 980` | 各 26 项通过 |
| `node prepare-integration.mjs` | 成功；生成物与现有 `integration-candidate/` 一致 |
| `node integration-server.mjs before / after 375 / 980` | 20 / 22 项通过；15 组无差异，与保存的 JSON 一致 |
| `node tools/components.mjs update --dry-run` | `pendingMigration: 14`、`failed: 0` |
| 探测：126 行个股渲染、热力图渲染逐项对照 | 见 H1、M6、L4 |
| 探测：临时 Git 仓库 `core.autocrlf=true` 安装后重新签出 | `TARGET_MODIFIED`，见 H3 |
| 探测：主站 5 个上传测试文件（临时副本） | 原版 23/23；直接换为组件 0/5 文件；加 DOM 桩 21/23，见 H2 |
| 探测：浏览器定向用例与截图 | 见 M1、M2、M4、M5、L1、L2 |

未执行：生产附件写入、受控线上页面、真实融资余额数据、物理触屏、赛博主题下的视觉对照、myapp 全量测试（只跑了上传相关 5 个文件）。

## 发现清单

### 高

**H1 个股行丢失“涨跌过期”标记**
- 证据：原 `stockcheck/web/app.js` 的 `chgCell` 在 `.chg3` 上加 `quote-stale`；`components/stock-observation-row.js:93` 只给现价加。同一快照 126 行中，原版 121 行涨跌列带红框，替代版 0 行。
- 影响：过期涨跌看起来与新数据一样，属于看盘判断信息丢失。
- 建议：第 99 行创建 `chg3` 后，`quote.stale` 时同样加 `quote-stale`。一行改动。

**H2 图片上传组件不能直接替换现有队列模块**
- 证据：`components/photo-upload.js:108` 顶层 `class … extends HTMLElement`，Node 中导入即 `ReferenceError`。主站 `records-*.test.mjs` 5 个文件原版 23/23 通过，换成组件后全部加载失败；补 DOM 桩后仍有 2 项失败（期望“传输失败”，实际“图片上传网络请求失败”）。
- 补充：同一队列在主站有随手记、胡适页、鱼与熊掌、日记图片 4 处调用，`docs/MIGRATION.md` 只列了两类。
- 建议：仅在存在 `HTMLElement` 时定义和注册元素（几行）。错误文案变化是有意改进，迁移时同步改 2 项断言，并在 MIGRATION 写明全部调用方。

**H3 换行符转换使托管文件被判为手改**
- 证据：本机 Git `core.autocrlf=true`，组件源现为 LF，仓库无 `.gitattributes`。安装到临时 Git 仓库、提交、删除后签出，文件变 CRLF；`update` 与重新 `install` 均报 `TARGET_MODIFIED`。克隆总仓库时组件源也会变 CRLF，已登记目标会整批显示需更新。resourceforlater、HeatMap、myapp 的相关路径没有 `-text` 保护（StockCheck 有）。
- 影响：直接破坏“登记后自动遍历更新”这一首要需求。
- 建议：总仓库加 `.gitattributes`（`components/*.js text eol=lf`）；工具对托管目标比对哈希前把 CRLF 归一为 LF。既有来源的 `sourceHash` 维持原算法。

### 中

**M1 上传区替换后外观与提示明显退化（需用户取舍）**
- 证据：截图 `verification/review-2026-11-28/before-form.png` 与 `after-form.png`。主站按钮皮肤进不了 Shadow DOM，四个带 Shadow DOM 的新旧组件（图片、TXT、Wipe、翻牌）均无 `part`；图片区丢失 Ctrl+V 提示、彩色进度条、成功失败配色、缩略图角标删除键和弹入动效。
- 依据：全局 UI 规则（好看、有动效、紧凑）、框架偏好 6.1（按钮沿用主站皮肤）。
- 建议：图片和 TXT 两个组件改为普通 DOM 并沿用原类名（`.photos/.ph/.queue/.qi`），宿主样式直接生效，代码最少。备选是保留 Shadow DOM，补 `part`、提示、进度与状态样式，代码更多。

**M2 一条异常数值会中断整张表（需用户取舍）**
- 证据：`stock-observation-row.js:68-72` 对非有限数值抛错。3 行数据第 2 行为字符串时只渲染 1 行；原页面对非数字显示“—”。替代代码先清空表体再逐行追加，且无 `try`。
- 建议：展示型数值按缺失处理并 `console.error`，只对缺 `id/code/name` 抛错。

**M3 热力图迁移后内嵌估值图会静默消失**
- 证据：原 `components.js` 内含 `import './valuation-axis.js'`；新 `sector-heatmap.js` 不含（实测单独导入后 `valuation-axis` 未注册）。对照夹具用拼接模块补上，`MIGRATION.md` 未提。
- 建议：保持两组件独立，在 MIGRATION 写明宿主需分别导入两者，并为 myapp 的资源路由登记新文件。

**M4 日志定位仍有缺口**
- 个股行、估值图、热力图日志只有 `code/operation/field/message`，126 行中无法判断是哪个标的、哪个周期。建议带上 `id`、`title`、`period/market`。
- `createPhotoUploads` 最终失败（HTTP 413）时 `console.error` 为 0 次，而主站 4 处调用走的正是这条路径。建议在队列 `finish` 记录一次，元素层不再重复记。
- PE Band V2 派生文件的错误仍标为 `valuation-axis`。建议用 `this.localName`。

**M5 同一错误重复输出**
- 估值图：赋坏数据后挂载输出 2 次；再改 3 次宽度累计 5 次日志、4 次事件（`valuation-axis.js:36-52`）。
- 图片预览函数失败：每次重绘都重新输出。
- 建议：同一份数据只报一次；错误状态下宽度变化不重绘。

**M6 宿主对照的结论超出证据**
- “日、周、月板块一致”比较的是宿主传入的 `.data`，两版输入相同，组件渲染错了也不会失败。本次补比渲染后的色块与文字：三个周期一致。
- “126 行标的结果一致”实际只比了标的名称与顺序，单元格只比 SNDK 一行，并抹平了负号差异；未比类名、提示与视觉，所以漏掉 H1、M1。
- 本快照 126 行都至少有一个周期缺涨跌值，宿主层对涨跌配色的覆盖有限。
- 建议：套件改为逐行比较单元格文字、状态类名和提示文字，更新报告措辞。

### 低

| 编号 | 描述与证据 | 建议 |
| --- | --- | --- |
| L1 | 宿主页面级 `paste` 若不查 `defaultPrevented`，组件内粘贴会上传两次（实测调用 2 次）；`API.md` 未说明 | 接口文档加一句 |
| L2 | Wipe 分界线与指针有偏差：宽 320px 时指针 8/16/304/312px 对应分界 0/8.4/311.6/320px（原生滑块手柄宽度所致） | 把透明滑块手柄宽度设为约 1px，再测拖动与触屏 |
| L3 | 托管文件被删后 `install` 拒绝，只能先 `unregister`；README 只在迁移场景提到该命令 | 让显式 `install` 重写缺失文件 |
| L4 | 个股行细节变化：`+0.0%` 变 `0.0%`、负号字符变化、读屏文字“暂无数据”变“—”、“YTD”省略、代码与名称间多一个空格 | 恢复“暂无数据”和“YTD”，其余确认即可 |
| L5 | 宿主报告仍写 `work/integration-candidate/`（现在 `verification/`）；`API.md` 的 Wipe 示例再 `console.error` 一次，与默认日志重复 | 更正文档 |
| L6 | `verification/` 只靠本机 `.git/info/exclude` 忽略，通用回归脚本不随仓库保存，换机即丢 | 通用检查入库，宿主夹具与样本继续忽略 |
| L7 | 宿主替代报告缺发现编号与级别、正式结论、被测文件哈希，不满足审核报告要求 | 下次复验时补齐 |
| L8 | 交付包含 `registrations.local.json`（本机目录），与 `AGENTS.md`“保留在本机”不一致 | 打包时排除 |

## 最简化设计意见

**保持现状（合适）**：原生模块、无框架无构建、每组件单文件、本机 JSON 登记、按文件哈希同步。单人自用够用。

**可删减或收敛**
1. 登记表 14 条中 2 条是生成物 `peband-valuation-axis.js`，永远不会被 `install` 覆盖，会让待迁移数无法归零。建议注销，在 MIGRATION 记为“由生成器派生”。
2. 指向整个 `app.js` 的 4 条（TXT、个股行）本质是迁移备忘，切换完成即注销。既有来源机制是补登记需求所要，现阶段不删。
3. 日志统一为“每个错误只在一个位置记一次、带实例标识”。不引入共享错误模块，否则破坏单文件安装。
4. 个股行接口只补 H1 所需能力。宿主适配里的复核徽标等可以继续后置处理，暂不加通用插槽。

**不建议新增**：TypeScript、打包、依赖管理、版本协商、数据库、自动调度。

**可选优化（有收益再做）**
- 图片队列和缩略图改为按项更新，现在每次进度事件整列重建，进度条无法做过渡动画，读屏也会反复播报（原宿主同样整列重建，不算回归）。
- 组件源内容变了而版本号没变时，工具给一条提示。

## 建议处理顺序

1. H1、H3、H2。
2. M3、M4、M5、L1、L5、L8。
3. 用户决定 M1、M2、L4 后实施。
4. 按 M6 加强对照，升版本复验，再进入各项目的接入确认。

## 本次改动与清理

- 项目内新增：本报告，以及 `verification/review-2026-11-28/`（探测脚本和 4 张截图，本机忽略目录）。脚本依赖相对路径，复跑时放到 `verification/` 副本根层。
- 组件、工具、目录清单、登记表和保存的 4 份对照 JSON 共 14 个文件，审核前后 SHA-256 一致。
- 测试在会话临时目录的副本中运行。宿主项目只读取；Python 生成步骤关闭了字节码写入。本地模拟服务和浏览器进程随脚本退出。
- 未提交、未推送、未部署。

## 用户确认记录（2026-11-28 JST）

用户原话：“m1,2，l4按你的意见改，记录你的审核意见。我去修改。”

| 项 | 确认内容 |
| --- | --- |
| M1 | 图片和 TXT 组件改为普通 DOM，沿用原类名，让宿主样式直接生效 |
| M2 | 异常数值显示“—”并记日志，只有缺编号、代码或名称时抛错 |
| L4 | 恢复“暂无数据”和“YTD”，其余细节变化接受 |

- 其余发现按审核意见记录，未逐项单独确认。结论仍为**不通过**，待修改后复验。
- 修改由用户进行。本次只更新本报告，未改组件、工具、测试或其他文档。

## 修改说明

行号以本报告基线的工作区文件为准。

### 已确认项

**M1 图片、TXT 组件改普通 DOM**（`components/photo-upload.js`、`components/txt-upload.js`；Wipe、翻牌保持 Shadow DOM）

沿用的原结构（出自 `resourceforlater/public/resources/`）：

| 区域 | 原结构与类名 |
| --- | --- |
| 缩略图 | `div.photos > span.ph > img + a.rm[href="#"][aria-label="移除图片 N"]` |
| 操作行 | `div.row > button`“上传图片”、隐藏文件框、`span.lbl`“或 `<kbd>Ctrl</kbd>+<kbd>V</kbd>` 粘贴”、`input.grow`（占位“HTTPS 图片网址，回车获取”，`aria-label="图片网址"`） |
| 队列 | `div.queue > div.qi`（完成加 `ok`，失败加 `bad`）`> span`名称 `+ span`状态 `+ span.bar > i[style="width:N%"]` |
| TXT | `div.row > label.lbl`“附加 TXT” `+ input[type=file][accept=".txt"]` |

实现时注意：

- 自定义元素的构造函数里不能添加子节点（`createElement` 会报错）。改为首次需要时生成：`connectedCallback`、`configure`、公开方法共用一个只执行一次的生成函数。
- `label` 若用 `for/id`，编号须按实例区分；用 `label` 包住输入框可省掉编号。
- 元素默认是行内元素，需要 `display:block`。`:host` 样式随 Shadow DOM 一起失效。
- 移除键沿用 `a.rm` 并阻止默认跳转。主站 `theme.js` 会给动态插入的 `button` 套皮肤，`ul/li` 还会进入列表裁行逻辑，所以按原 `div/span` 结构。
- 保留“未配置前禁用”和宿主 `form.inert` 期间不可操作。若继续用 `fieldset`，要清掉默认边框和内边距。
- 粘贴监听从 `shadowRoot` 改到元素自身，继续调用 `preventDefault`。
- 输入框会进入宿主 `<form>`：确认网址框回车不提交表单，`Ctrl+Enter` 行为与原页面一致。
- 非主站宿主将没有样式。确有需要时再用 `:where()` 补低优先级默认样式（本次不要求）。
- `verification/existing-components-check.html` 和 `integration-suite.js` 里对这两个组件的 `shadowRoot` 查询要同步改。`docs/API.md` 写明样式由宿主提供及上述类名。

验收：`resources` 页在雅致、赛博两套主题下与替换前截图对照；按钮有主站皮肤，有 Ctrl+V 提示、进度条、成功失败配色、角标删除键和弹入动效；上传、粘贴、网址、移除、禁用保存、TXT 原编号重试仍通过。

**M2 异常数值降级**（`components/stock-observation-row.js:68-72`）

- `quote.price`、`quote.returns.*`、`deviation.base/bull` 非有限数值时按缺失处理：显示“—”，配色和读屏文字按缺失。字符串数字不做转换，与原页面一致。
- 每个异常字段 `console.error` 一次，带 `id`、`field`、`code`。归一为 `null` 要放在格式化和配色计算之前。
- 缺 `id`、`code`、`name` 继续抛 `INVALID_STOCK_ROW`。
- 审核方补充解释（未单独确认）：按“只有这三项抛错”，`flags` 非数组时忽略并记日志，`chart` 类型不对时显示“暂无估值图”并记日志。
- 同步改 `docs/API.md`。

验收：3 行数据中间一行含异常值时渲染 3 行，异常处为“—”，日志能定位到该标的和字段；缺 `id` 仍抛错。

**L4 文字细节**（同文件 `:103-105`）

- 缺失时读屏与提示文字为“日/周/月涨跌幅暂无数据”“年初至今（YTD）涨跌幅暂无数据”。
- 有值时年度项也用“年初至今（YTD）涨跌幅 …”。可见色块仍显示“—”。
- 接受不改：`0.0%`、负号字符“−”、代码与名称间的空格。

### 其余审核意见

| 项 | 位置 | 改法与注意 | 验收 |
| --- | --- | --- | --- |
| H1 | `stock-observation-row.js:99` | `quote.stale` 时给 `.chg3` 也加 `quote-stale`。宿主样式是红框，组件自带样式是半透明 | 同一快照现价与涨跌标记数一致（121 / 121） |
| H2 | `photo-upload.js:108-228` | 无 `HTMLElement` 时不定义、不注册元素；队列函数可单独导入。迁移时改主站 2 项文案断言，`MIGRATION.md` 列全 4 处调用方 | 主站 5 个上传测试文件 23/23 |
| H3 | `.gitattributes`、`tools/components.mjs:12,118-147,207` | 加 `components/*.js text eol=lf`；托管目标和组件源比对前把 CRLF 归一为 LF，含写后校验和 `install` 判断；`legacy` 的 `sourceHash` 算法不变 | 登记检查增加 CRLF 签出用例，`update` 为“无需变更” |
| M3 | `MIGRATION.md` | 写明热力图宿主要分别导入 `sector-heatmap.js` 和 `valuation-axis.js`；myapp 路由登记新文件 | 迁移后板块详情内嵌图可见 |
| M4 | 个股行、估值图、热力图、上传队列 | 日志带 `id` / `title` / `period`、`market`。队列最终失败时记一次，带 `code`、`fileName`、`status`、`attempts`；超过 20 张的拒绝项不经过 `finish`，要在 `start` 里记；元素层对上传失败只发事件。派生估值图用 `this.localName` | HTTP 413 直接调用队列时有且只有 1 条日志；V2 错误标为自身名称 |
| M5 | `valuation-axis.js:36-53`、图片预览 | 同一份数据只记一次、只发一次事件，重新赋值后复位；错误状态下改宽度不重绘；预览失败按图片引用去重。生成器依赖的类名、注册行、`asOf` 两行、`ticks` 行和 `#eligibleReferences` 行保持原样（部分替换没有断言，改了会静默失效） | 坏数据挂载加三次改宽度只有 1 条日志、1 次事件；`prepare-integration.mjs` 成功且派生文件注册 `peband-valuation-axis` |
| M6 | `integration-suite.js` | 比较热力图渲染结果；逐行比较个股单元格文字、状态类名、提示和读屏文字；只对 L4 接受项做归一化；上传区加截图对照。结论写进新报告，旧报告保留 | 人为去掉过期类名时对照会失败 |
| L1 | `API.md` | 宿主页面级 `paste` 须先检查 `event.defaultPrevented` | 文档可见 |
| L2 | `wipe-slider.js:56` | 去掉原生外观，把手柄宽度设为约 1px（含 `-webkit-`、`-moz-`）。此改法未实测 | 指针与分界偏差不超过 1px，键盘、拖动、触屏模拟通过 |
| L3 | `components.mjs:132` | 显式 `install` 时重写缺失的托管文件，`update` 仍报缺失 | 删除后 `install` 成功 |
| L5 | `API.md`、验证说明 | 删去 Wipe 示例里重复的 `console.error`；新报告使用 `verification/integration-candidate/` 路径 | 文档一致 |
| L6 | `.git/info/exclude`、`.gitignore` | 通用回归脚本入库，宿主夹具、行情样本和结果继续忽略 | 新克隆可跑通用检查 |
| L7 | 下一份复验报告 | 含发现编号与级别、结论、被测文件哈希 | 符合审核报告要求 |
| L8 | 打包步骤 | 交付包排除 `registrations.local.json` | 包内无该文件 |
| 可删减 | 本机登记表 | 注销 2 条 `peband-valuation-axis.js` 登记，在 `MIGRATION.md` 记为生成物 | 预演待迁移 12 条 |

### 改完后的复验

1. 改过的组件在 `catalog.json` 升版本。
2. `git diff --check`、`node --check`、`node tools/components.mjs update --dry-run`。
3. `verification/` 下重跑登记检查、两个宽度的组件检查、`prepare-integration.mjs` 和前后对照。
4. 主站上传测试在临时副本中用新模块跑一遍。
5. 浏览器确认 H1、M1、M2、M5 的验收项。
