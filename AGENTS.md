# WebComponents 项目规则

- 新增和更新统一从本仓库维护。每项发布物在 `catalog.json` 登记独立版本。
- 新项目接入组件时，必须用 `tools/components.mjs install` 登记实际安装文件。多个实例共享文件时登记一次。组件更新时先核对 `update --dry-run`，再遍历已托管目标。
- 既有宿主入口用 `register-existing` 补登记。迁移时先安装到独立模块路径，验证接入，再根据实际使用情况维护旧登记。
- 调用参数、业务资料、接口地址、权限、提交和发布由宿主项目维护。登记表 `registrations.local.json` 包含本机目录，保留在本机。
