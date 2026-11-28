# 既有项目接入登记

目录里的七个组件都可以独立安装。既有组件的初始状态登记为 `legacy`。这能核对现有路径、来源哈希和待迁移数量。宿主正式改为引用独立组件文件后，该文件才能按组件版本安全覆盖。登记资料只保存在本机。

| 组件 | 已核对的接入位置 | 迁移时保留 |
| --- | --- | --- |
| 板块热力图 | HeatMap 及 myapp 对应客户端 | `.data`、日周月选项、触屏定位、两类事件和主站修复过的提示定位 |
| 图片上传 | 鱼与熊掌子项目及 myapp 随手记、胡适页、鱼与熊掌、日记图片四处共用队列 | 页面粘贴、20 张上限、串行重试、存储接口和移除引用 |
| TXT 上传 | 鱼与熊掌子项目及 myapp 表单 | 先保存资源后附加、失败后续传原记录、同一提交编号防重 |
| 个股观察行 | StockCheck 和 myapp 对应发布源码 | 原生七列表格、详情与信用买残回调、排序和业务计算由宿主处理 |
| 四情景估值图 | StockCheck、HeatMap 和各自的 myapp 副本 | 四档轴、原模型标签、缺值、旧三段适配和 V2 生成规则 |

正式迁移时用 `install` 放入独立组件模块。宿主按本项目构建流程完成替换、集成验证，替换成功后可删除相应旧登记。myapp 接入、发布及生成物替换按原项目流程办理。

- 热力图入口分别导入 `sector-heatmap.js` 和 `valuation-axis.js`。myapp 接入时，`src/features/heatmap/routes.js` 的静态资源表登记 `sector-heatmap.js`，并保留现有的 `valuation-axis.js` 路由。同步更新 `tests/heatmap-assets-registered.test.mjs`，将相对导入前缀从 `from\s+` 改为 `(?:from|import)\s+`，覆盖 `import './sector-heatmap.js'` 这类副作用导入。运行该测试，再打开板块详情检查内嵌估值图。
- 图片与 TXT 控件使用宿主样式，迁移时保留表单禁用态、两套主题及原有全页快捷键。若只换图片队列模块，更新 `records-photo-uploads.test.mjs` 中两条网络失败文案断言为“图片上传网络请求失败”。页面级粘贴监听按接口文档检查 `defaultPrevented`。
- PE Band V2 的两个 `peband-valuation-axis.js` 为生成物。替换估值源后用原生成器重建，确认生成文件注册 `peband-valuation-axis`。仅登记生成器的源组件目标。
- TXT 与个股行若登记在整个 `app.js`，切换引用并完成验收后注销该旧入口。

## 已完成的接入

- 2026-11-28 板块热力图与四情景估值图：HeatMap 子项目（提交 8ed4a4e）和主站（提交 119ac22，生产版本 `e4a2eb05`）已改用 0.1.3 标准组件，`components.js` 保留为只做导入和转出的页面入口。主站本机登记暂指向发布工作树 `G:/cloudflare/.release-heatmap-std-20261128`；`G:/cloudflare/myapp` 更新到该提交后，注销那两条工作树登记和两条旧 `legacy` 登记，再用 `install` 登记正式路径。
- 遗留：主站 `src/client/heatmap/tooltip-position.js` 已不被页面使用；非法行业数据时组件保留上一张图且页面无提示，下个组件版本处理。
- 2026-11-29 个股观察标准行与估值图（StockCheck 与主站）、图片与 TXT 控件（鱼与熊掌与主站）完成接入，主站生产版本 `5a21b265`（提交 017442e）。主站随手记、胡适页、日记图片、鱼与熊掌共用的 `records/photo-uploads.js` 换为标准模块。`photo-upload` 0.1.5 将内部类名改为 `photo-` 前缀，修正与宿主 `.url` 样式撞名。
- 待办：`G:/selftool/recordanyting` 和 `G:/selftool/diary-attachments` 仍持有旧队列副本，下次同步主站前改用标准模块。主站本机登记仍指向发布工作树；`G:/cloudflare/myapp` 更新到 017442e 之后，注销工作树登记和旧 `legacy` 登记，再对正式路径执行 `install`。

## 附件控件统一（2026-11-29）

- 主站图片与 TXT 登记已改指 `G:/cloudflare/myapp` 正式路径；发布工作树和旧 `legacy` 登记已注销。
- `recordanyting`（随手记、胡适页）和 `diary-attachments` 的旧队列副本已换为标准模块并登记，上面的对应待办完成。
- `photo-upload` 0.1.6、`txt-upload` 0.1.5 已装在三个来源子项目和 `G:/cloudflare/myapp`，2026-11-29 提交并部署（主站 be16a82，生产版本 `c5c419de`）。发布工作树 `.release-attachment-controls-20261129` 未做组件登记。
- 热力图、个股行和估值图在 `G:/cloudflare/myapp` 下仍是旧 `legacy` 登记，本次未处理。
