# Git 与发布约定

> 定位：分支、提交、推送与 PR 的硬约定；合并权始终在用户。远程仓库：[theRMM714/dsh-issues](https://github.com/theRMM714/dsh-issues)，默认分支 `main`。

## 一、分支与 PR

- 启用 Git 后，`main` 是唯一长期分支；不得直接向 `main` 提交或 push；一切经任务分支，合并由用户进行。
- 任务分支从最新 `main` 切出，命名 `task/<简述>`，`<简述>` 只用 ASCII 小写字母、数字与 `-`；合并后删除。
- **不要求先建 Draft PR 再写代码。** 需要 PR 时推送任务分支并按需创建，PR 正文说明目标、范围、验收标准与验证结果。
- 一个任务一个分支 / PR；agent 不自行合并、不自行发布。

## 二、提交规范

- 约定式提交，格式：

```text
<类型>(<范围>): <简要描述>

<详细说明（可选）>
```

- 类型对照：

| 类型 | 含义 |
| --- | --- |
| feat | 新功能 |
| fix | 修复 Bug |
| docs | 文档变更 |
| style | 代码格式 |
| refactor | 重构 |
| perf | 性能优化 |
| test | 测试 |
| chore | 构建 / 工具 |

- 一个可独立验收的行为或契约变化为一个提交；代码、测试与文档同提交。
- 提交信息用简体中文描述，类型与范围用英文。

## 三、提交与推送前检查

- 用 `git status` 与 `git diff` 确认：没有意外跟踪文件或无关修改；不覆盖、删除或提交用户已有且不属于本次范围的修改。
- 推送前检查并脱敏：代码、文档、注释与提交不含密钥、凭据、用户个人信息或机器路径。
- 不推送 `.tmp/`、依赖目录与构建产物；禁止 force-push 到共享分支。

## 四、手动发布

- 发布由用户在 GitHub 仓库的 **Actions** 页选择 **Release** 工作流，点击 **Run workflow** 手动触发；不随 push 或 tag 自动发布，且只允许从 `main` 运行。
- 触发时选择 `bump`：`patch`（默认）、`minor` 或 `major`。目标 tag `v<version>` 已存在时工作流失败，不递增版本。
- 一次发布产生：递增 `package.json` 版本并提交到 `main`（`chore(release): v<version>`）、annotated tag `v<version>`、GitHub Release（正文含“支持版本”，DSH 范围读取 `engines.dsh`）与 `npm pack` 生成的 `dsh-issues-<version>.tgz` 资产。
- 工作流使用内置 `GITHUB_TOKEN`，需要 `contents: write`；不执行 npm publish，`private: true` 保持不变。
- 若启用 `main` 分支保护，需放行 GitHub Actions，否则推送版本提交与 tag 会失败。

## 检查

- 分支命名、提交格式与推送前脱敏 → 评审判断（无强制机器门禁）。

## 路由

- 修改类受理：[change.md](change.md)
- 常驻规则：[../AGENTS.md](../AGENTS.md)
