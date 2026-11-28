# 附件控件统一：开发复核

2026-11-29 JST · 状态：**待用户确认**

## 结论

**有条件通过**（开发阶段）。组件和三个来源子项目已完成并通过检测。主站尚未接入，须先确认[花园登记清单](../attachment-controls/GARDEN_DRAFT.md)。真实上传、TXT 实际存储、实体手机和线上效果未验证。

## 范围与基线

- 依据：需求（含后续决定「按建议方案」「默认收起」「一起修」「开始开发」）、设计及原型复核。
- Git HEAD：总仓 `722dff3`，主站 `3a14fb7`，`recordanyting` `dab8c69`，`diary-attachments` `29750d4`，`resourceforlater` `0a743c2`。全部改动未提交。
- `recordanyting`、`diary-attachments` 开发前已有未提交改动；改前副本在 `verification/attachment-dev-20261129/backup/`。
- 方式：主会话读差异复核，自动化测试和无界面 Chrome 实测，查看截图。

## 改动

| 位置 | 内容 |
| --- | --- |
| 总仓 | `photo-upload` 0.1.6（`askPhotoURL`、网址按钮、统一类名）；`txt-upload` 0.1.5（按钮、已选文件名、移除）；API、版本目录、组件检查 |
| 登记表 | 主站图片与 TXT 改指正式路径（内容当时未变）；注销发布工作树与旧 `legacy` 四条；三处子项目旧队列副本换为标准模块并登记。原表备份在上述 backup 目录 |
| `recordanyting` | 先对齐主站现行脚本、登记区和队列测试，再接入随手记与胡适页新附件区；内嵌 Esc 判断修改 |
| `diary-attachments` | 接入新附件区与网址弹窗，移除旧样式 |
| `resourceforlater` | 两个元素放入同一工具栏；`build.mjs` 不再从主站复制图片模块 |
| 主站接入脚本 | `integration.mjs` 生成 16 个主站文件和来源清单指纹，含两项缺陷修复、图标规则、附件样式和两个浏览器脚本更新；默认只预演 |

## 实际执行

| 检查 | 结果 |
| --- | --- |
| 改前基线：组件检查、登记检查、子项目测试 | 通过（子项目 31 / 3 / 14） |
| `existing-components-check.mjs` 980、375（最终） | 各 62 项通过 |
| `registry-check.mjs`、`new-components-check` | 通过 |
| 子项目 `node --test`（最终） | 39 / 3 / 14 全部通过 |
| `resourceforlater` `scripts/check.mjs` | 通过 |
| `acceptance/check.mjs`（子项目真实前端、主站真实 Worker 与内存库，上传与 TXT 模拟） | 首次因命令时限中止；第二次 211 通过 5 失败；最终 216 通过 0 失败 |
| 主站临时副本 `tests/*.test.mjs`：现状 | 845 / 845 |
| 同上：套用集成后 | 首次 844 / 845，补来源清单指纹后 845 / 845 |
| 集成副本 `verify-diary-editor`、`verify-compact-action-groups`、`verify-button-breathe` | 通过（现状副本同样通过） |
| 集成副本 `verify-records-serial-worker` | 长路径临时目录下建库报错（现状副本相同）；短路径漏拷目录时超时；补齐后通过 |
| `components.mjs update --dry-run` | 13 无需变更，主站图片与 TXT 2 项拟更新，4 项他组件待迁移，0 失败 |
| 主站工作区 | `src`、`public`、`tests`、`scripts`、`integrations` 无本次改动（仅原有无关改动） |

主站测试与四个浏览器脚本运行之后，`attach.css` 又改了一条隐藏规则；其后只重跑了验收、组件检查和子项目测试。

## 分轮发现与修正

| 轮次 | 编号 | 发现 | 处理 |
| --- | --- | --- | --- |
| 1 | D-01 | 鱼与熊掌构建脚本会用主站旧模块覆盖标准组件 | 删除该复制步骤，更新 README |
| 1 | D-02 | 胡适页展开时多调用一次按钮状态同步 | 删除 |
| 1 | D-03 | 验收模拟返回的胡适页图片名不符合后端校验，保存 400 | 改验收模拟（非产品缺陷） |
| 1 | D-04 | 主站来源清单指纹测试会失败 | 集成脚本同步更新清单 |
| 1 | D-05 | 两个主站浏览器脚本仍用旧控件 ID | 集成脚本更新并在副本运行 |
| 2 | D-06 | 已选 TXT 胶囊的隐藏规则只在工具栏内生效 | 样式增加全局隐藏规则，API 注明 |
| 3 | — | 最终回归未发现新问题 | — |

需求对照：网址入口常态不占行，弹窗支持回车、取消、Esc 并还焦点；四页结构一致；TXT 只在原三页；各页命名、队列、TXT 重试沿用现状（验收核对同记录同提交编号）；胡适页仍折叠懒生成。没有新增主站模块、接口、数据库或 KV。

## 遗留与差异

| 项 | 说明 |
| --- | --- |
| 随手记保存中的缩略图移除 | 沿用现状仍可点，原型里是禁用。本次提交内容在点击保存时已确定 |
| 胡适页收起时链接文字 | 沿用现状显示文件名，原型示意为「图片 n」 |
| 子项目单独打开 | 附件样式只写主站 `theme.css`，子项目页面单独运行时没有这套样式 |
| `verify-txt-views-electron.mjs` | 改前已引用不存在的控件，本机依赖里没有 Electron；未更新、未运行 |
| 触屏长按钮名换行 | 沿用原样式，未单独测试 |
| 未验证 | 真实图库上传、TXT 实际写入、实体手机与软键盘、线上页面 |

## 下一步（须另行确认）

1. 确认花园登记清单并读取线上数据核对。
2. 在主站运行 `node docs/attachment-controls/acceptance/integration.mjs --write`（总仓目录执行），再 `node tools/components.mjs update photo-upload`、`update txt-upload` 补记版本。
3. 主站跑 `npm test`、`npm run check` 和上述浏览器脚本，更新主站设计文档。
4. 写 `RELEASE_REVIEW.md` 后请求部署确认。

## 被测文件 SHA-256

| 文件 | SHA-256 |
| --- | --- |
| `WebComponents/components/photo-upload.js` | `7e9d5ef9ca57a8c5c0e8d7b66fcdafaaac2205d3e306eb860d72a994d57f7a15` |
| `WebComponents/components/txt-upload.js` | `720d8a7379354aaed95226a098a8565f46d84d5ff86bedd41007e43e9ab606a4` |
| `WebComponents/docs/attachment-controls/prototype/attach.css` | `532a564a61ca816866655559b539e81dfa16b918dd7e6a19bb91fa1a98b3c369` |
| `WebComponents/docs/attachment-controls/acceptance/integration.mjs` | `a0fe3c8235e6ffb1c96d36853d3f100231a63be103260999c21d2787f5235d86` |
| `WebComponents/docs/attachment-controls/acceptance/serve.mjs` | `0664cfd908bc7578bd4b488c635f1ae81fec78409166e69c8043b7f876941424` |
| `WebComponents/docs/attachment-controls/acceptance/check.mjs` | `c2c9fb7639a92b88ee139308f02f7f0e616055e5c757f9cb4d007180b52ee5f4` |
| `recordanyting/public/app.js` | `e0b52b7a6f1b5b38aacfe69ff9604ec765bb31f576c65ace1ae69c6b640ea743` |
| `recordanyting/public/index.html` | `cf2715e3e9e1617313a4d8b636153e32aefe6886b9f655905c88558b74253732` |
| `recordanyting/public/style.css` | `baff2c0f63ae9377fff6c85d826b183005a402103e3c2aa0434395be89bced95` |
| `recordanyting/public/records/hu-shi/app.js` | `45c9a63fb965e9ad5f14d4ea2b0f58a1525164830891b400402ec00460d22fc4` |
| `recordanyting/public/records/hu-shi/style.css` | `e2aad4b64feeeee343bf01d20e668b15d6b1d817d5e17b5142917f4da559a67f` |
| `recordanyting/tests/photo-uploads.test.mjs` | `6c7fe5e2fb8c7f60c44ab0a49c10a80c446983e7b7488e8f88dae94367fd00d2` |
| `recordanyting/tests/photo-url.test.mjs` | `6c7def1c9f3b034efd9c466cff909f68fdbca7a8587701f7c0320533eb06bb97` |
| `diary-attachments/src/client/app/diary-media.js` | `1dea3095d2ff3714b952fa25aa85ccdd73fda659b2931875b1cce333cb8c827f` |
| `diary-attachments/src/client/styles/app.css` | `0d00b876a7ee06997aeb0e3227a0249e4b6fb03e6726b0f3f02fa91e2c73f024` |
| `diary-attachments/src/pages/components/diary-editor.html` | `e1cea156e56ea63a0eb6006b50344792c256bdf0b72bfcf7c931f7282ada93fb` |
| `resourceforlater/public/resources/index.html` | `6ca539f3c53990652c56765b7b56be0243c7c24f32985724c59aa28426fed38d` |
| `resourceforlater/src/page.html` | `6ac1c10aa5fd27e845b6080369e484273f2c045873ec31232a8c4e749f6ac62f` |
| `resourceforlater/scripts/build.mjs` | `aa111fbce1efc4f54cd58e6a39fa34e8364477b4d0b3ada51c4b8f09a6a8c290` |
| `resourceforlater/README.md` | `cba814d9d3b81e7d8b9d1ae73e1290e8cae6dea2c87905f4439530e15dccdc81` |

## 清理

临时主站副本和浏览器临时目录已删除（删除前先解除依赖目录链接，主站 `node_modules` 条目数不变）。截图在 `verification/attachment-dev-20261129/acceptance/`。未提交、未推送、未部署。

## 主站接入复核（2026-11-29）

用户对「花园清单确认无误，开始接入主站吗？（不含部署）」答复「确认并接入」。

| 检查 | 结果 |
| --- | --- |
| 接入脚本写入 `G:/cloudflare/myapp` | 16 个文件和来源清单指纹；另有的 12 个他人未提交文件内容哈希写入前后一致 |
| 组件登记补记 | 主站 `photo-upload` 0.1.6、`txt-upload` 0.1.5 |
| 主目录测试、dry-run | 845/845；成功 |
| 主目录四个浏览器脚本 | 全部通过 |
| 独立发布工作树（`origin/main` c7a7a29 加同样改动） | 17 个运行与测试脚本类文件与主目录一致 |
| 发布工作树测试 | 844/844（主目录多出的 1 项来自他人未提交改动） |
| 发布工作树 dry-run | 首次缺地图几何文件失败；按脚本提示补齐后 566 个几何文件检查通过，dry-run 成功 |
| 发布工作树浏览器验收 | 216 项通过 |
| 本地 workerd 初始化（随手记、胡适页、日记） | 通过，未启动持续服务 |
| 线上只读 | 结构同步通过；花园修订 241，版本与清单一致；线上版本 `5a21b265`，无写入 |

本轮产品代码未发现新问题。过程中自行处理：发布工作树缺依赖链接和几何文件；测试改写的一份语言报告文件已在发布工作树还原。主目录设计索引增加 `docs/design/attachment-controls.md`。发布记录在发布工作树根目录 `RELEASE_REVIEW.md`；主目录的同名文件含他人未提交内容，本次未改。

仍未验证：真实图库上传、TXT 实际写入、实体手机、线上页面。上文「下一步」第 1 至 3 项已完成，剩部署确认。

## 部署与登记（2026-11-29）

- 用户答复「确认部署」。04:17 JST 生产版本 `c5c419de-f3f6-498b-bfa3-d104ec556c32`，100% 流量，上传 8 个静态文件，绑定 43 个无差异，匿名访问页面与脚本均 302 到 Access。恢复版本 `5a21b265`。
- 提交并推送：主站 be16a82（发布）、9727ac8（登记回执）；`webcomponents` 58ea16d；`resourceforlater` d7cc5e7；`recordanything` a6e5ccd；`diary-attachments-source` 39258c0。两个记录类子项目的提交树在临时目录测试 39 / 3 通过。
- 花园登记完成，回执见[清单](../attachment-controls/GARDEN_DRAFT.md)。
- 待办：线上页面效果由用户截图确认。`recordanyting`、`diary-attachments` 本地检出落后远端，另有未提交的无关改动（随手记列表 TXT 链接及其查询、文件选择按钮样式等），未提交也未丢弃。
