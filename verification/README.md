# 本机验证材料

从本目录运行。Chrome、Node.js 和 Git 需已安装。宿主对照额外使用 Python 和当前机器 G 盘中的原宿主源码、快照。

- `node registry-check.mjs` 检查登记和批量更新。
- `node browser-checks.mjs new-components-check.html 375` 检查新组件。
- `node existing-components-check.mjs 375` 检查既有组件和模拟上传。
- `node prepare-integration.mjs` 生成隔离宿主替代副本。
- `node integration-server.mjs before 375` 与 `node integration-server.mjs after 375` 进行宿主对照。第二个参数可改为 980。
- 四份 JSON 是上次宿主对照结果。公开行情样本只含单条报价的测试所需字段。
- `history/extract-baselines.mjs` 为首次抽取的历史脚本，保留作参考。日常测试使用现有组件文件。

登记、浏览器和通用组件检查随仓库提供。宿主候选、宿主脚本、报价样本和结果仅用于本机对照。新克隆不含这些宿主材料，也能直接运行前述三项通用检查。Chrome 路径可通过 `CHROME_PATH` 指定。
