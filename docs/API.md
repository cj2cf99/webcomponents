# 标准组件接口

## 加载和错误

默认以浏览器模块导入。调用前先加载对应文件。新组件通过 `element.configure(options)` 配置。无效参数抛出附带 `code`、`component`、`operation`、`field` 的 Error。异步可恢复错误通过 `component-error` 发出，`detail` 包含稳定错误码、可读原因和可定位字段。TXT 上传由宿主调用异步方法并接收异常。

组件错误默认用 `console.error('[组件名]', detail)` 输出到浏览器控制台，无需添加监听器。可按组件名筛选，或展开对象查看 `code`、`operation`、`message`，以及可用的字段、媒体侧、HTTP 状态等定位信息。

## Wipe 对比滑块

```js
import './components/wipe-slider.js'
const wipe = document.createElement('wipe-slider')
wipe.configure({
  left: {type: 'image', src: '/media/before.jpg', alt: '改造前'},
  right: {type: 'video', src: '/media/after.mp4', poster: '/media/after.jpg'},
  width: 'min(100%, 720px)',
  aspectRatio: '16 / 9',
  position: 45,
})
document.body.append(wipe)
```

`left`、`right` 各自接受 `image` 或 `video`，均需 `src`。图片需 `alt`。视频可传 `poster`。视频默认静音并暂停，按钮同时控制两侧可播放的视频。拖动或键盘调整的是裁切可见比例。用户提交比例后发出 `wipe-change`，`detail.position` 介于 0 和 100。

`width` 默认 `100%`，`aspectRatio` 默认 `16 / 9`，显式 `height` 优先控制高度。默认 `position: 50`、`fit: 'contain'`、`loading: 'lazy'`。另支持 `cover`、`eager`。组件错误提供 `side`、`mediaType`、`source`、可用的 `mediaErrorCode` 或浏览器异常名称。两路普通播放使用各自的播放器。

## 问答翻牌卡

```js
import './components/flip-card.js'
const card = document.createElement('flip-card')
card.configure({question: '问题', answer: '解答', width: 'min(100%, 28rem)'})
document.body.append(card)
card.dispatchEvent(new CustomEvent('flip-card-request', {detail: {face: 'back'}}))
```

问题和解答使用非空纯文本，支持换行。尺寸参数与 Wipe 滑块相同。`initialFace` 默认 `front`，也接受 `back`。点击卡面或键盘激活可翻面。宿主通过 `flip-card-request` 传入 `front`、`back` 或 `toggle`。只有面实际改变时才发出 `flip-card-change`，其 `detail` 包含 `face` 和 `source`（`user` 或 `request`）。非法事件给出 `INVALID_FLIP_REQUEST` 并保留当前面。

## 板块热力图

导入 `sector-heatmap.js`，继续使用 `<sector-heatmap>` 和 `.data`。也可调用 `configure(data)` 获得同步校验错误。传入 `{period, sectors}`。周期接受 `daily`、`weekly`、`monthly`。每项包含唯一 `id`、`name`、可选 `weight`、`returnPct`、`status` 与 `missingReason`。保留既有 `title`、`market`、`height`、`listMode`、日期/期权重说明字段及 `periodOptions`、`selectedPeriod`。缺涨跌幅时显示 N/A，零值按实际展示。既有宿主可继续监听 `sector-select` 和 `period-select`。宿主负责取数、路由和行情报告口径。热力图错误附 `period` 与 `market`。

## 图片上传

导入 `photo-upload.js`，使用 `<photo-upload>` 和 `configure({endpoint, images, previewUrl})`。`endpoint` 为同源地址，`images` 是已有图片引用数组，`previewUrl` 把引用转成宿主可访问的预览地址。宿主可调用 `addFiles(files)`、`addUrl(url)` 或 `paste(clipboardData)`。组件提供图片文件、HTTPS 直链和聚焦区域内粘贴。宿主页面级 `paste` 监听须先检查 `event.defaultPrevented`，再调用 `paste`，避免重复上传。

图片控件渲染到普通 DOM，样式由宿主提供。组件自有元素类名带 `photo-` 前缀（`.photo-choose`、`.photo-url-open`、`.photo-files`），避免与宿主样式撞名。可沿用 `.row`、`.lbl`、`.photos > .ph > img + a.rm`、`.queue > .qi`（完成为 `.ok`，失败为 `.bad`）及 `.qi .bar > i`。

按钮只含纯文字，图标和收起效果由宿主决定。网址输入在点击「图片网址」后弹出。

### 网址弹窗

自行管理队列的宿主可导入 `askPhotoURL(container)`。它在 `container` 内打开原生对话框，返回 `Promise<string|null>`：确认返回不含账号密码的 HTTPS 地址，取消、Esc 或点击弹窗外返回 `null`，焦点回到打开前的元素。回车确认，输入法组合中忽略。弹窗阻止 `keydown` 和 `paste` 冒泡。返回后由宿主复查保存中、锁定等状态，再命名并入队。样式类名为 `.photo-url-dialog`、`.photo-url-body`、`.photo-url-actions`。在 `document` 上拦截 Esc 的宿主须在有打开对话框时放过。

### 统一附件结构

`<photo-upload>`、`<txt-upload>` 与自建附件区共用以下类名，样式由宿主写一份。

| 类名 | 用途 |
| --- | --- |
| `.attach-bar` | 工具栏容器 |
| `.attach-photo`、`.attach-txt`、`.attach-hint` | 图片操作组、TXT 操作组、粘贴提示 |
| `.attach-file > .attach-name + .attach-remove` | 已选 TXT 文件名与移除 |
| `.attach-photos > .attach-thumb` | 已添加图片，移除按钮为 `.attach-remove` |
| `.attach-queue > .attach-item[data-state]` | 队列条目，状态为 `upload`、`retry`、`failed`、`done` |
| `.attach-item-name`、`.attach-item-status`、`.attach-progress > i` | 条目名称、状态和进度 |

宿主给 `.attach-file` 设置 `display` 时，须同时保留 `[hidden]` 隐藏规则。两个元素排进同一行时，宿主把它们放进 `.attach-bar`，设 `display: contents`，用 `order` 让缩略图、队列和 TXT 状态各占整行。

传输沿用串行队列、最多 20 张、每批 20 秒和既有三次尝试机制。XHR 发送文件原始内容，设置 `Content-Type` 与 `X-Photo-Name`，服务返回 `{url, name?}`。监听 `photo-change` 读取 `detail.images`，监听 `photo-queue-change` 读取 `detail.pending`。删除预览只从数组移除引用。失败事件包含文件名、步骤、尝试次数、可用的 HTTP 状态及原因。队列模块仍导出 `createPhotoUploads`、`clipboardPhotos` 和 `fetchPhotoURL`。旧宿主直接调用 `createPhotoUploads` 时可继续沿用 `/api/records/photos` 默认地址。该队列模块能直接在 Node.js 导入。最终失败每项记录一次，控件另发 `component-error`。超出 20 张的拒绝项为 `PHOTO_LIMIT`；批次到期时，正在传输及尚未开始的图片均为 `PHOTO_UPLOAD_FAILED`，原因为“传输超时”。

## TXT 上传

TXT 控件渲染到普通 DOM：`.row.attach-txt` 内为「附加 TXT」按钮（`.txt-choose`）、隐藏的文件框、已选文件名和移除按钮（`.txt-clear`），样式由宿主提供。选择或移除文件时发出 `txt-selection-change`，`detail.name` 为文件名或 `null`。上传中三个控件均禁用。

导入 `txt-upload.js`，使用 `<txt-upload>` 和 `configure({endpoint: recordId => '/api/resources/' + encodeURIComponent(recordId) + '/txt'})`。用户选择文件后，宿主先保存业务记录，再等待 `uploadSelected(recordId)`。未选择文件时返回 `null`。附件请求用 `multipart/form-data` 发送 `file`、`uploadId`，成功读取 `{id, name, url}`。同一文件、记录和入口重试沿用原提交编号。宿主收到错误时保留已保存的记录和附件选择，重试针对原记录。完成或切换业务记录时可调用 `reset()`。服务端继续负责文本编码、权限、持久化与幂等验证。

## 个股观察标准行

导入 `stock-observation-row.js`，可先运行 `installStockObservationStyles()` 加载作用域样式。调用 `createStockObservationRow(data, {chart})` 得到原生 `<tr>`，插入宿主 `<tbody>`。列标题可读取 `stockObservationColumns`。参数如下。

```js
const row = createStockObservationRow({
  id: 'US:DEMO', code: 'DEMO', name: '示例股票', model: 'FCFF DCF',
  holdingStatus: '观察名单', flags: [],
  quote: {price: 85.36, currency: 'USD', returns: {day: 15.96, week: 7.72, month: -40.67, ytd: null}},
  deviation: {base: -89.6, bull: -95.7},
  marginLabel: '查看美股整体融资余额',
}, {chart: axisElement})
tbody.append(row)
```

`returns`、`deviation` 输入百分数，缺项使用 null 或省略，0 是有效值。报价可附 `asOf`、`stale`、`statusLabel` 和 `returnNotes`，带时区的时点在界面按 JST 展示。图表是宿主提供的 DOM 节点。点击标的和信用买残分别发出 `stock-detail-request`、`stock-margin-request`，参数为 `{id}`。筛选、排序、指标计算和弹窗取数由宿主控制。

`id`、`code`、`name` 必须为非空文本。异常报价、涨跌、偏离、标记或图表按缺失处理并记录标的编号及字段。过期状态同时应用于现价和涨跌。

## 四情景估值图

导入 `valuation-axis.js`，保留 `<valuation-axis>`、`.data` 和 `data-axis`，可作为经典脚本或模块使用。`data` 接受方法、币种、现价、版本与时间，以及 `scenarios`。键为 `bear`、`base`、`bull`、`extreme_bull`，每项使用 `{lower, point, upper}`，均可按原业务语义缺省。组件沿用独立线性轴、上下界端帽、点值标记和现价虚线。区间能重叠，点值缺区间时显示区间待补。可通过 `compact`、`tall` 适配表格或独立图。

调用方负责传入同币种现价、已算定的区间和原方法标签。旧三段仍由原项目的旧图适配器处理。StockCheck 的 PE Band V2 仍由它自己的生成器派生，热力图沿用共用估值图。参数无效回报如 `INVALID_VALUATION_DATA · scenarios.base.point`。估值错误附 `title` 并按实际元素名输出。每次赋值产生的同一错误仅记录和派发一次。
