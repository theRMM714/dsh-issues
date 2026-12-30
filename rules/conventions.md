# 文档与术语约定

> 定位：文档分层、同步义务、术语与引用格式的唯一细则。

## 一、文档分层

- `README.md`：项目介绍、安装、使用与开发入口。
- `docs/README.md`：文档索引。
- `docs/product.md`：产品行为、用户旅程与边界。
- `docs/architecture.md`：实现结构、数据模型、RPC 与扩展点。
- `docs/design.md`：关键设计决策、理由与被否决的选项。
- `rules/`：工作方法（受理、代码、测试、Git、文档）。
- 同一事实只在一处写权威，其它位置链接或指代。

## 二、同步义务

| 改了什么 | 同次检查 |
| --- | --- |
| 工具名 / 参数 / 状态枚举 | `docs/product.md`、`docs/architecture.md`、`docs/design.md`、提示词、locale、`README.md` |
| 存储结构或 RPC 方法 | `docs/architecture.md`、`docs/design.md`、`docs/product.md` |
| 预设插件列表或委派行为 | `docs/architecture.md`、`docs/design.md`、`docs/product.md` |
| 新增 / 删除 / 改名文档 | `AGENTS.md` 文档路由表、`docs/README.md` 索引、所有引用 |
| 依赖、安装方式或开发命令 | `README.md`、`tests/README.md` |

## 三、术语

| 概念 | 用 | 不用 |
| --- | --- | --- |
| 本插件记录、讨论与跟踪的实体 | 议题（issue） | 任务、工单、ticket（指代本插件实体时） |
| DSH 的 agent 组合 | 预设（preset） | 模式（泛指时写“预设”） |
| 本插件内置的预设 | 议题预设（`issues`） | 议题模式（除显示名外） |
| 子代理使用的预设 | 执行者预设（executor preset） | 子代理模式、worker 预设 |
| 被委派执行任务的 agent | 子代理（subagent） | 子 agent、执行者（“执行者”只用于执行者预设） |
| DSH 的项目分组 | 工作区（workspace） | 项目、目录（除非确指文件系统目录） |

## 四、引用格式

- 引用用“文件 + 标题”或相对仓库根的路径链接，不写深层节号。
- 文档只写当前状态，不写变更历史；历史归 Git。
- 未实现或未验证的内容写成限制或待办，不写成当前能力。
