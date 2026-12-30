# 设计决策

> 定位：dsh-issues 的关键决策、理由与被否决的选项；实现变化时同步更新。

## 1. 议题按工作区存于 DSH 存储域

- 采用 `ctx.storageDomain` 的 `dsh_issues` 域（域/表名不能含连字符），记录带 `workspaceId`；通过 `ctx.workspaceRegistry.resolveBySession(sessionId)` 定位工作区。
- 理由：跨会话、重启保留；不污染用户仓库。被否决：写进工作区目录（会改用户目录，要处理多根环境与并发）。
- 已知代价：删除后重建同一目录的工作区会得到新 id，旧议题成为孤儿；v1 只展示存在的工作区对应议题，不做自动迁移。
- 会话不属于任何工作区时返回明确错误，不按目录回退。

## 2. “只讨论、执行交子代理”用提示词约束

- 保留标准预设的完整工具集，只增加议题工具与提示词规则；不硬性移除执行工具。
- 理由：用户选择软约束；实现简单，不妨碍 agent 读代码或验证。

## 3. 议题预设复制标准预设

- DSH 预设没有继承 / `extends`；新预设 `issues` 复制标准预设的插件列表，替换 persona，替换委派工具，追加议题预设插件行。
- 不覆盖 `preset-standard`：否则所有标准会话都会得到议题工具。
- 风险：DSH 升级改动标准预设时需人工对照同步（对照源：安装中的 `@deepseek-ai/dsh-web-app/presets/standard.patch.yml`）。

## 4. 执行者预设由用户配置，用自定义 `subagent` 工具实现

- 内置 `dsh-tool-subagent` 的 `agentPreset` 是预设声明里的静态值；DSH Web 只能只读查看预设，不能在界面中改，因此不用它来承载“用户可选执行者预设”。
- `dsh-issues/preset` 注册同名 `subagent` 工具（spawn），每次调用读取插件设置 `executorPreset`，调用 `ctx.subagents.startActivation({ provider: 'spawn', agentPreset, parent, prompt, delivery: 'parent', … })`。
- 默认 `standard`；设置存于存储域 `settings` 表的单个全局键，跨工作区共享，由面板设置区修改；调用时校验预设存在且不等于 `issues`，防止递归。
- 从议题预设删除 `subagent_fork`：fork 不支持独立预设，会继承父方 `issues` 预设并带上议题工具。
- 运行时负责完成通知、并发与清理；输出与内置委派工具一致（`{ kind: 'activation', name }` + `presentationMeta`），以复用子代理界面。
- 不向模型暴露 `agent_preset` 参数：执行者由用户决定。

## 5. `@` 候选只在议题会话出现，插入纯文本引用

- 客户端把 sessionId 交给 Host 的 `candidates` RPC；Host 用在线 agent 的 `composedPreset`（首轮开始前也有效）或会话记录的 preset 判断，只有 `issues` 预设才返回当前工作区议题。
- 选中插入文本 `@issue:<id>`；提示词告诉 agent 看到该标记时调用 `issues_get`。不做 Host 侧上下文注入（后续可选）。
- 理由：实现简单、行为可预测；符合用户选择。

## 6. 面板两级导航、新建、编辑与删除

- 右栏标签页 `issues` + 引导页卡片；一级菜单只保留执行者预设与议题列表，点击议题进入详情/编辑，详情页有“返回列表”。
- 理由：设置、浏览与编辑分开，窄栏更清爽；不在列表中直接展开编辑表单。面板内提供“新建议题”入口，用户不必等 agent 就能记录议题。
- 创建入口是一级菜单头部的“新建议题”按钮，进入空白创建表单；提交走 `createIssue` RPC，与 agent 工具共用 `ctx.issues.createIssue`（同一个串行队列与 id 分配），成功后进入新议题详情。
- 详情/创建表单对比已保存内容计算 dirty；存在未保存修改时，“返回列表”以及详情中的“刷新”“重新加载”先显示“放弃修改 / 继续编辑”确认条，不直接丢弃；保存过程中禁用输入字段，避免保存响应覆盖期间输入。
- 删除由列表行内 × 触发，先做行内确认再调用 `deleteIssue`；带 `revision` 乐观并发，RPC 仅 owner。不向 agent 暴露删除工具，避免模型误删。
- 编辑走 `/dsh-issues` RPC，与工具共用 `ctx.issues` 服务；更新带 `revision` 乐观并发；RPC 仅 owner。
- 执行者预设的设置同样通过 RPC 存入存储域，不依赖编辑插件 Config 或 `cordis.patch.yml`。

## 7. agent 自己维护执行状态

- 子代理完成后由运行时通知主 agent；主 agent 根据结果调用 `issues_update`；不自动把子代理运行与议题关联。

## 8. 议题模型与工具面

- 状态：`open`（讨论中）、`planned`（方案已定）、`in_progress`（执行中）、`done`（已完成）、`dropped`（已放弃）。
- 字段：标题、议题（`topic`）、方案（`plan`）、工作记录（`worklog`）、状态、`revision` 与时间戳。工作记录为纯文本，与 `plan` 分开：`plan` 记已确定的方案，`worklog` 记实际做过、改动或验证过的事实；提示词要求 agent 保留旧记录并追加新条目，用户可在详情表单编辑。
- 工具：`issues_create`、`issues_list`、`issues_get`、`issues_update`、`subagent`。
- 创建与更新在工具和面板两侧都可用，共用 `ctx.issues` 服务；id 由同一计数器分配。
- 删除不在工具面内，只由面板发起；删除不可撤销且 id 不复用。
- 议题 id 为 `ISS-<n>`，全局递增，由 Host 服务串行队列分配。

## 非目标（v1）

- 不做议题依赖、优先级、评论流或富文本；工作记录是议题内的纯文本字段，不做结构化条目或独立表。
- 不在非议题会话提供 `@` 候选或议题工具。
- 不自动同步标准预设的未来变更。
- 不做多平台自动化测试。
- 不做 Host 侧议题上下文注入。
