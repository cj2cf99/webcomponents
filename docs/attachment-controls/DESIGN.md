# 附件工具栏设计

2026-11-29 JST · 待确认实际页面原型

## 依据

- 查阅 `G:/selftool/resourceforlater/docs/FRAMEWORK_PREFERENCES.md` 的视觉、主站皮肤、原型加载和接入约定。
- 查阅 `G:/cloudflare/myapp/docs/design/records/design.md`、`G:/cloudflare/myapp/docs/design/resources/design.md`、`G:/cloudflare/myapp/docs/design/README.md` 中的日记章节、`G:/selftool/diary-attachments/README.md` 和总仓 `docs/API.md`、`docs/MIGRATION.md`。随手记资料和鱼与熊掌设计为现有文件、粘贴、网址和队列行为的依据。独立全局或总仓开发设计备忘录按既有索引未定位。

## 布局和交互

表单填写字段之后统一排列「添加图片」「图片网址」「附加 TXT」，粘贴提示紧跟图片操作组。我也是胡适使用前两项。按钮交给主站皮肤。窄页面按容器宽度换行。附件文件名、缩略图和队列按状态出现，空态收起，上传进度和失败原因就近呈现。

用原生对话框显示网址页，窄屏与宽屏共用同一结构。打开时聚焦图片直链输入，回车或「添加图片」确认合法的 HTTPS 输入。取消、Esc 或点击外部可关闭，焦点回到网址入口。日记原有编辑对话框保持打开。网址弹窗内粘贴遵循输入框文本行为，宿主既有图片粘贴按编辑区作用域处理。可输入 HTTPS 直链后创建任务，队列负责跨站读取、大小检查、重试和错误反馈。

标准控件先在总仓验证。各来源子项目的表单继续维护自身保存时序、预览开关、TXT 管理和业务接口。原型用主站真实外壳、主题样式和按钮皮肤，以本机模拟交互验证。首屏显示工具栏，弹窗内容首次唤起时生成，附件状态仅在有内容时展示。原型使用示例附件，不调用生产服务。

## 2026-11-29 审核后修订（与上文冲突处以本节为准）

状态：落点已由用户确认（「按建议方案」）。其余条目按[审核报告](../reviews/ATTACHMENT_CONTROLS_DESIGN_REVIEW_2026-11-29.md)的建议写入，待确认。上文保留为审核时版本。

### 落点（已确认）

总仓只提供网址弹窗函数和统一结构。随手记、胡适页、日记保留各自的队列、预览、命名和 TXT 保存逻辑，不迁移到标准元素。不改 API、数据库、KV，不新增模块文件。

| 位置 | 改动 | 对应发现 |
| --- | --- | --- |
| `components/photo-upload.js` 0.1.5 → 0.1.6 | 新增导出 `askPhotoURL(container)`；元素的常驻网址框换成「图片网址」按钮，调用该函数后沿用 `addUrl`；按钮改「添加图片」 | F-01 |
| `components/txt-upload.js` 0.1.4 → 0.1.5 | 原生文件框隐藏，改为「附加 TXT」按钮、已选文件名和移除（调用 `reset()`）；`uploadSelected`、事件和重试不变 | F-01 |
| `catalog.json`、`docs/API.md` | 登记版本，更新接口与结构说明 | F-09 |
| 主站 `theme.css` | `.attach-*`、`.photo-url-dialog` 样式只写这一处 | F-04 |
| 主站 `theme.js` | 图标规则：「网址」归 `link`，「TXT」归 `draft` | F-03 |

### 网址弹窗

`askPhotoURL(container)` 返回 `Promise<string|null>`。

- 每次打开时在 `container` 内生成原生 `dialog`，关闭后移除。随手记须放在编辑区内（内嵌模式隐藏编辑区以外内容），日记放在编辑对话框内。
- 不嵌套 `form`；按钮为 `type="button"`；输入框用 `type="text" inputmode="url"`，不触发外层表单校验。
- 打开聚焦输入框。回车确认，输入法组合中忽略；Esc、取消、点击外部返回 `null`。按下和松开都在弹窗外才算点击外部。焦点回到入口。
- 在弹窗内校验：`blob:` 给专门提示；仅收不含账号密码的 HTTPS；不合格时保留输入并显示原因。弹窗带一行短提示：跨站读取受限时请复制图片后粘贴。
- 弹窗的 `keydown`、`paste` 阻止冒泡，保留默认行为（F-05）。随手记 `app.js` 的内嵌 Esc 判断改为「存在任意打开的对话框则放过」（F-02）。
- 返回后宿主按原有规则复查保存中、锁定和编辑框状态，再取文件名并入队。各页命名方式不变。

### 统一结构

```html
<div class="attach-bar">
  <div class="attach-photo"><button type="button">添加图片</button><button type="button">图片网址</button><small class="attach-hint">Ctrl+V 粘贴</small></div>
  <div class="attach-txt"><button type="button">附加 TXT</button><input type="file" accept=".txt" hidden><span class="attach-name"></span></div>
</div>
<div class="attach-photos"></div>
<ul class="attach-queue" aria-live="polite"></ul>
```

- 按钮只写纯文字，图标和收起效果交给主站（F-03）。提示紧跟图片操作组（F-12）。
- 缩略图、队列用同一套类名表达上传中、重试、失败、成功，内容仍由各页现有逻辑渲染（F-04）。
- 容器用 `minmax(0,1fr)`，动作组可收缩换行，删除原型里的 `flex: 0 0 auto`（F-06）。
- 鱼与熊掌的两个元素放进同一 `.attach-bar` 容器，用 `display:contents` 加 `order` 排成同一行，缩略图和队列占整行。须先在原型验证。

### 各页保留项（F-07）

| 页面 | 放置与保留 | 文件 |
| --- | --- | --- |
| 随手记 | 工具栏移出分类行；说明小字并入弹窗；保存中禁用入口；内嵌 dirty / busy 通知 | `index.html`、`app.js`、`style.css` |
| 胡适页 | 仍在折叠区内，首次展开才生成；无 TXT；三类各自队列；锁定禁用；「展开附件」放图片组后 | `hu-shi/app.js`、`style.css` |
| 日记 | 「展开图片」放图片组后、有图才显示；「管理 TXT 附件」放 TXT 组后；TXT 失败提示不变 | `diary-editor.html`、`diary-media.js`、`app.css` |
| 鱼与熊掌 | 随两个元素更新；保存中 `inert` 与 TXT 重试不变 | `index.html`、`page.css` |

随手记、胡适页、日记继续只接受 JPG / PNG / WebP / GIF。

### 实施顺序与验证

1. 原型按本节修订：真实日记对话框结构与 `app.css`、各页样式、缩略图和上传中 / 失败 / 成功状态；验收比较卡片和弹窗自身滚动宽度，覆盖 375 / 980、两种主题、鼠标与触屏。用户确认后开发。
2. `recordanyting`、`diary-attachments` 先对齐主站现行附件代码，含旧队列副本换为标准模块（F-08）。
3. 按 `docs/MIGRATION.md` 注销发布工作树和旧 `legacy` 登记，对主站正式路径 `install`（F-09）。
4. 总仓改组件并验证，再改来源子项目，最后接入主站。
5. 更新 `tests/records-photo-uploads.test.mjs`、`scripts/verify-diary-editor.mjs`、`verify-records-serial-worker.mjs`、`verify-txt-views*.mjs`（现检查原生文件框可见及其样式）。实测内嵌 Esc、弹窗内粘贴与 Ctrl+Enter、真实上传、TXT 保存与重试。
6. 主站接入前确认花园登记清单；发布另行确认。回退按组件旧版本和宿主提交还原，无数据变更。

查阅补充：主站 `docs/design/records/hu-shi.md`、`hu-shi-requirements.md`（保留折叠区与手机登记优先）、`docs/design/ui-redesign/MOTION_STANDARD.md`（收起保留图标和首字）。

### 待确认

- 弹窗「取消」「添加图片」是否常显全名。未确认前沿用主站默认收起。
- 确认工具栏布局；「点击外部关闭」是否保留。
- F-10（日记取消选文件触发关闭对话框）是否随本次修复。确认前不列入改动。

### 复核补充

- 两个元素保留现有类名（`.photo-choose`、`.photo-files`、`.row`、`.photos`、`.rm`、`.queue`、`.qi`），在对应节点上追加 `attach-*` 类，不改名。
- `<txt-upload>` 的移除按钮在上传中禁用；移除后发出 `txt-selection-change`，`name` 为 `null`。
- 总仓检查 `verification/existing-components-check.html` 随两个元素同步更新并运行。
- 本次对照基线：总仓 `722dff3`，主站 `3a14fb7`，`resourceforlater` `0a743c2`，`diary-attachments` `29750d4`，`recordanyting` `dab8c69`（F-13）。
- 原型与脚本目前在 Git 忽略目录。修订原型时移到 `docs/attachment-controls/prototype/`（F-13）。

## 2026-11-29 原型修订补充

原型见 `prototype/`，复核见[原型复核](../reviews/ATTACHMENT_CONTROLS_PROTOTYPE_REVIEW_2026-11-29.md)。相对上节增加：

- TXT 已选文件名与移除按钮包在 `.attach-file` 内，一起换行和隐藏。
- 队列条目结构：`.attach-item[data-state]`，内含 `.attach-item-name`、`.attach-item-status`、`.attach-progress > i`。
- 缩略图 `.attach-thumb`，移除统一为右上角「×」（胡适页、日记原为「移除」文字按钮），读屏名称保留「移除图片 n」。
- 附件区和弹窗按钮名固定单行，避免触屏对话框里竖排。
- 随手记附件区不加上分隔线。

待确认增加：工具栏与弹窗按钮用主站默认收起还是常显全名；触屏下主站原有按钮竖排是否一并修。

2026-11-29 已确认：工具栏与弹窗按钮沿用主站默认收起。上文「是否常显全名」两处待确认项已关闭，原型中的常显候选已删除。

## 2026-11-29 范围增加：两项既有缺陷（已确认）

| 缺陷 | 成因 | 修法 | 主站文件 |
| --- | --- | --- | --- |
| 日记取消选文件触发关闭（F-10） | 文件输入框的 `cancel` 冒泡到对话框监听 | 监听开头判断 `event.target === event.currentTarget`，否则返回。同一循环覆盖提醒编辑框 | `src/client/app/main.js` |
| 触屏按钮名竖排 | `theme.js` 量按钮名宽度时文字已换行，把一个字宽记为按钮宽 | 测量前临时设 `white-space: nowrap`，量完移除。触屏长名称仍按原样式换行 | `src/client/shell/theme.js` |

第二项在模拟触屏下的日记和随手记原有页面都能复现，修在公共外壳，影响全站带皮肤的按钮。上节「按钮名固定单行」的附件区样式补丁由此撤销。开发时除附件相关测试外，运行主站 `tests/theme-icons.test.mjs`、`scripts/verify-compact-action-groups.mjs`、`verify-button-breathe.mjs`。`diary-attachments` 子项目没有这两个文件，直接在主站修改。

原「待确认」中的 F-10 和触屏竖排两项关闭。

## 2026-11-29 开发记录

按本设计完成组件和来源子项目开发，见[开发复核](../reviews/ATTACHMENT_CONTROLS_DEVELOPMENT_REVIEW_2026-11-29.md)。实现中增加：`build.mjs` 不再从主站复制图片模块；主站改动由 `acceptance/integration.mjs` 生成，含来源清单指纹和两个浏览器脚本更新；`.attach-file[hidden]` 全局隐藏。
