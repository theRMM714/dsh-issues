# AGENTS.md

> 全仓常驻规则：只放始终生效的约束、请求分类路由与文档路由；方法细则在 `rules/`，项目说明在 `docs/`。

## 一、效力与优先级

- 本文件全仓生效。
- 与其它文档冲突：以本文件为准，并向用户指出。
- 与用户要求冲突：先说明冲突和影响，用户明确确认后才执行。
- 不隐瞒不确定性：能取证先调查（优先运行中的 DSH、`cordis_inspect` 与已安装源码），证据不足且影响结果时直接问用户。
- 解决问题要根治、可维护；不用临时方案，不为旧实现保留兼容层。

## 二、项目不变量

- 使用简体中文交流；代码标识符、工具名与 DSH API 名称保持英文。
- GREEN FIELD：开发期只维护最新唯一实现；不引入版本迁移、兼容层或历史包袱，不擅自规划版本号。
- 运行时基准：DeepSeek Harness 0.4.0-rc.2（Desktop/Web）。DSH 事实以当前运行安装的文档、源码与 `cordis_inspect` 为准，不凭记忆。
- 跨平台：默认同时支持 Windows、macOS、Linux；用 `node:path` 等路径 API，不写死分隔符。
- 插件以 DSH bundle 形态存在，可从本地目录或 GitHub 安装；不修改 DSH 安装目录；仓库、代码、文档与提交不含用户个人信息或机器绝对路径。
- 不擅自引入运行时依赖、构建步骤或发布流程；确需引入先说明理由并获得同意。

## 三、请求分类（路由）

| 类型 | 判据 | 处理 |
| --- | --- | --- |
| 咨询或审查 | 只调查、解释、总结、评审，不改项目 | 直接取证回答，不改文件（`rules/consult.md`） |
| 修改类 | 新功能、重构，或改变行为、契约、结构、依赖、数据 | 先给方案，用户同意后实施（`rules/change.md`） |

- 混合请求按风险更高的类别处理；范围外问题另行说明，不混入本次修改。

## 四、文档路由

| 工作内容 | 门户 |
| --- | --- |
| 项目介绍、安装与使用 | [README.md](README.md) |
| 产品行为、用户旅程与边界 | [docs/product.md](docs/product.md) |
| 架构、数据模型与扩展点 | [docs/architecture.md](docs/architecture.md) |
| 关键设计决策与取舍 | [docs/design.md](docs/design.md) |
| 咨询与审查受理 | [rules/consult.md](rules/consult.md) |
| 修改类受理 | [rules/change.md](rules/change.md) |
| 代码、注释、依赖与文档约束 | [rules/code.md](rules/code.md) |
| 测试与验证 | [rules/testing.md](rules/testing.md) |
| Git、提交与发布 | [rules/git.md](rules/git.md) |
| 文档写法与术语 | [rules/conventions.md](rules/conventions.md) |

- 新增根 `*.md` 必须进本表；临时材料一律放仓库根 `.tmp/`（gitignore 忽略，用完即删）。
