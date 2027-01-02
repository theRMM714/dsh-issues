# dsh-issues

DeepSeek Harness 插件：给 agent 一套议题工具，记录用户与 agent 讨论确定的议题、方案和执行状态。议题与工作区绑定、跨会话共享；右侧有议题面板；可以用 `@` 提及议题；内置“议题模式”预设，让主 agent 只讨论，把执行交给用户配置的执行者预设的子代理。

GitHub：[theRMM714/dsh-issues](https://github.com/theRMM714/dsh-issues) · 许可证：[MIT](LICENSE)

> 当前状态：v0.1.0；行为边界见 [docs/product.md](docs/product.md)。

## 功能

- **议题工具**：`issues_get`、`issues_list` 由 Host 插件全局注册，所有继承 Host 工具且未被预设 allow/restrict 屏蔽的预设可见（内置 `chat` 预设的 allow 只有 `web_search`/`web_fetch`，因此不可见；`ptc` 作为程序绑定可见）；`issues_create`、`issues_update` 只在 `issues` 预设中可见。
- **议题面板**：右栏“议题”标签页与引导页卡片；一级菜单只展示执行者预设、执行者模型与当前工作区议题列表（列表行右侧 × 可删除）；头部“新建议题”按钮可填写表单直接创建；点击议题进入详情页，查看并编辑标题、议题、方案与状态；工作记录按条折叠展示，可逐条添加、编辑、删除，可“返回列表”。
- **工作区级跨会话存储**：议题与插件设置保存在 DSH 的插件存储域，不写入用户仓库目录。
- **`@` 提及**：在任意绑定工作区的会话中输入 `@` 出现当前工作区议题候选，选中插入 `@issue:<id>`；agent 可用 `issues_get` 读取（若其预设可见该工具）。
- **议题预设**：复制标准预设并加入议题写工具与工作记录增改删工具、讨论式提示词与 `subagent` 委派；主 agent 通过 `subagent` 把执行委派给子代理，子代理只读议题、不更新议题。
- **执行者预设可配置**：在议题面板设置中选择子代理使用的预设（默认 `standard`，排除 `issues` 以防递归）。
- **执行者模型与思考强度可配置**：在议题面板设置中选择子代理使用的模型与思考强度（只能选模型支持的档位）；默认“同议题 agent”，即沿用主 agent 当前的模型。

## 安装

### 从 GitHub 安装（推荐）

前提：DSH 0.4.0-rc.2（`engines.dsh` 为 `^0.4.0-rc.2`），网络能访问 GitHub，且 DSH 插件管理器所需的 Git 与 pnpm 可用。

1. 打开 DSH 的 **插件** 页，点击 **添加插件**。
2. 在安装对话框的包名输入框填入 `github:theRMM714/dsh-issues`（或完整的 `https://github.com/theRMM714/dsh-issues`），按提示确认安装。DSH 会拉取仓库、安装组合包并校验其声明。
3. 安装完成后按提示启用 **dsh-issues**（显示名 **Issues / 议题**）；若只显示安装完成，回到插件列表启用它。
4. 安装或启用后重启一次 DSH（出现 `restart-required` 时必须重启），确保预设行及其工具与客户端都已加载。重启后在插件页确认 **Issues / 议题** 已启用，且新会话的预设列表出现 **议题模式**。

也可以在终端使用 DSH 命令行（`dsh` 命令在你的环境中可用时；把 `desktop` 换成实际 profile 名，例如 `web`）：

```bash
dsh plugin --profile desktop add github:theRMM714/dsh-issues
```

命令由 DSH 安装并尝试启用声明的组合包；若未自动启用，打开插件页启用 **dsh-issues**，并同样重启一次 DSH。

- 默认安装仓库默认分支（当前为 `main`）的最新代码。需要固定时可在地址后追加 `#<ref>`，例如 `github:theRMM714/dsh-issues#<完整提交号>`（也支持分支或标签）。
- 升级：在插件页移除后重新安装，或安装时改用新的 ref。
- 安装源镜像只影响 npm 依赖；GitHub 仓库本身仍需要能访问 GitHub。

### 从本地目录安装（开发）

在 **插件** 页的 **添加插件** 对话框填入本目录的绝对路径，即可把本地目录加入 profile。开发调试时，Host、客户端和预设工具/提示词的改动通过重载组合或重启 DSH 生效（预设工具与提示词必须重启后才会更新）。

bundle 会注册：

- Host 行 `dsh-issues`（`ctx.issues` 服务、全局 `issues_get`/`issues_list` 读工具与 `/dsh-issues` RPC）；
- 预设行 `preset-issues`（预设 id `issues`，显示名“议题模式”；写工具 `issues_create`/`issues_update`/`issues_worklog_add`/`issues_worklog_edit`/`issues_worklog_delete`、`subagent` 与提示词）；
- Web 客户端模块（右栏面板、引导卡片、`@` 候选）。

首次使用需在议题面板主菜单确认执行者预设。DSH 运行时基准为 0.4.0-rc.2。

## 使用

1. 新建会话，预设选择“议题模式”。
2. 与 agent 讨论议题；agent 记录议题、方案与状态，并把做过的事逐条追加到工作记录。
3. 需要执行时，agent 调用 `subagent`；子代理使用设置中的执行者预设与模型（未设置模型时沿用主 agent 当前的模型），按任务给出的议题 id 用 `issues_get` 读取最新内容，只读不改议题。
4. 右栏打开“议题”标签页：一级菜单设置执行者预设、执行者模型，新建/浏览/删除议题；点击议题进入详情查看、编辑并保存，工作记录按条增改删；在输入框用 `@` 引用议题。

## 开发

- 仓库自身文档：[docs/README.md](docs/README.md)（产品、架构、设计决策）与 [rules/](rules/)（受理、代码、测试、Git、文档约定）。
- 依赖与清单见 `package.json`；无构建步骤：Host / 预设为 ESM，`client.js` 为浏览器模块工厂单文件。
- 测试：`node --test tests/`；端到端验证在运行中的 DSH 中进行，清单见 [rules/testing.md](rules/testing.md)。

## 文档

| 文档 | 内容 |
| --- | --- |
| [AGENTS.md](AGENTS.md) | 全仓常驻规则与路由 |
| [docs/product.md](docs/product.md) | 产品行为、旅程与边界 |
| [docs/architecture.md](docs/architecture.md) | 结构、数据模型、RPC 与扩展点 |
| [docs/design.md](docs/design.md) | 设计决策与取舍 |
| [rules/code.md](rules/code.md) | 代码与注释约束 |
| [rules/testing.md](rules/testing.md) | 测试与验证 |
| [rules/git.md](rules/git.md) | Git 约定 |

## 许可证

MIT，详见 [LICENSE](LICENSE)。
