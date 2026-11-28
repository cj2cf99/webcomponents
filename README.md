# WebComponents

个人项目复用的原生网页组件。模块和登记工具均可本地使用，运行组件无需框架。

| 组件 | 入口 |
| --- | --- |
| Wipe 对比滑块 | `wipe-slider.js` |
| 问答翻牌卡 | `flip-card.js` |
| 板块热力图 | `sector-heatmap.js` |
| 图片上传 | `photo-upload.js` |
| TXT 上传 | `txt-upload.js` |
| 个股观察标准行 | `stock-observation-row.js` |
| 四情景估值图 | `valuation-axis.js` |

调用参数和事件见[组件接口](docs/API.md)。现有宿主见[登记和迁移](docs/MIGRATION.md)。

## 登记和同步组件

在仓库根目录使用 Node.js 22 或更新版本执行命令。目标文件所在目录应已存在。安装成功后由宿主页面导入目标文件，内容和尺寸从宿主传入。

```powershell
node tools/components.mjs install wipe-slider --project 'G:/example/project' --target 'public/wipe-slider.js'
node tools/components.mjs list
node tools/components.mjs update --dry-run
node tools/components.mjs update wipe-slider
```

更新读取 `catalog.json` 中的当前组件版本，逐项同步已托管文件。组件源缺失和宿主目标缺失会分别报告，手改冲突附实际和预期哈希。托管文件仅改变 LF 或 CRLF 时视为同一内容。宿主文件缺失可用原 `install` 命令恢复。传错选项时命令报错退出。版本变更时同步更新组件文件和目录版本号。登记操作请串行运行。登记文件 `registrations.local.json` 携带本机路径，应保留在本机。

既有代码通过 `register-existing` 建立来源登记。迁移成功后可以用 `unregister <登记编号>` 移除对应的旧登记，宿主文件由原项目管理。

[通用回归检查](verification/README.md)可直接在仓库副本运行。交付 ZIP 排除本机登记、宿主验证资料和历史打包目录。
