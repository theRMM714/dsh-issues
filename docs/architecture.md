# 架构

> 定位：dsh-issues 作为 DSH bundle 的实现结构、数据模型、RPC 接口与使用的扩展点。行为见 [product.md](product.md)，取舍见 [design.md](design.md)。

## 运行时基准

- DeepSeek Harness 0.4.0-rc.2（Desktop / Web）。实现只使用 DSH 的公开服务与客户端扩展点，不依赖运行时导入 `@deepseek-ai/*` 内部包。
- 议题存储依赖 Host 组合中的 `@deepseek-ai/dsh-storage`、`@deepseek-ai/dsh-storage-json`、`@deepseek-ai/dsh-storage-domain`（DSH 桌面/Web 组合已包含）；工作区解析依赖 `workspaceRegistry`；预设与委派依赖 `agentPresets`、`subagents`（spawn 提供方）。
- bundle 运行时零 npm 依赖：存储记录的校验器由插件自带（实现 storageDomain 需要的 `.parse()` 契约，并附带 `.safeParse()`），RPC 与工具参数用手写校验，客户端只 `require('react')`。

## 包结构

```text
dsh-issues/
├── package.json            # bundle 清单：exports、dsh.bundle.patch、dsh.client
├── cordis.patch.yml        # Host 行 + preset-issues 预设声明
├── index.js                # Host 插件入口（apply）
├── preset.js               # 预设插件入口：议题写工具 + subagent 委派 + 提示词
├── client.js               # Web 客户端模块（单个工厂文件）
├── src/host/*.js           # 存储域、issues 服务、/dsh-issues RPC、全局读工具
├── src/preset/*.js         # 写工具、委派与提示词文本
├── src/shared/*.js         # Host 与预设共用的参数校验与文本输出辅助
├── locale/en.json|zh.json  # 插件标题与描述
└── icon.svg                # 插件与引导卡片图标
```

- Host 插件提供 `ctx.issues` 服务：唯一接触存储域与工作区/预设服务的部分；注册 `/dsh-issues` RPC，并以 `tools` 注入注册全局只读工具 `issues_get`、`issues_list`。
- 预设插件注册写工具 `issues_create`、`issues_update`、`subagent` 与提示词；通过 `ctx.issues` 服务与 `ctx.subagents` 启动委派，不直接打开存储域。读工具随 Host 行全局可见，不在预设中重复注册。
- 客户端只通过 `connection.rpc.call('/dsh-issues', method, payload, signal)` 与 Host 交互。

## 存储

- 存储域 `dsh_issues`（DSH 域 / 表名只允许 `[a-z][a-z0-9_]*`，不能含连字符），版本 1，默认 `single` 布局，后端由 DSH 的 `storageDomain` 路由决定（默认 json）。
- 表 `issues`：键为议题 id（`ISS-<n>`），值为议题记录：

```json
{
  "id": "ISS-1",
  "workspaceId": "<workspace id>",
  "title": "…",
  "topic": "…",
  "plan": "…",
  "worklog": "…",
  "status": "open",
  "revision": 1,
  "createdAt": 0,
  "updatedAt": 0
}
```

- 表 `counters`：键为 `issues`，值为 `{ "next": 2 }`，全局分配 `ISS-<n>`。所有写操作经服务内的串行队列执行；删除不回退计数器，id 不复用。
- `issues` 表支持按键删除：`ctx.issues.deleteIssue(sessionId, id, revision?)` 校验工作区归属与可选修订号后删除记录；面板删除成功返回 `{ id }`。
- `worklog` 是文本字段（0-20000 字符）。读取缺少 `worklog` 的既有记录时按空字符串处理；新写入总是包含该字段。
- 表 `settings`：键 `executorPreset`，值为 `{ "value": "standard" }`。默认 `standard`。
- 读取时用 `workspaceRegistry.resolveBySession(sessionId)` 过滤当前工作区的议题；会话没有工作区时拒绝。

## `/dsh-issues` RPC

所有方法要求 `peer.principal.kind === 'owner'`，返回 `{ ok: true, value }` 或 `{ ok: false, error: { code, message } }`。

| 方法 | 参数 | 返回 |
| --- | --- | --- |
| `snapshot` | `{ sessionId }` | `{ workspace, issues, settings: { executorPreset }, presets }` |
| `createIssue` | `{ sessionId, title, topic, plan?, worklog?, status? }` | 新议题；id 与 revision 由服务分配 |
| `updateIssue` | `{ sessionId, id, patch, revision? }` | 更新后的议题；修订号冲突返回 `issues/conflict` |
| `deleteIssue` | `{ sessionId, id, revision? }` | `{ id }`；修订号冲突返回 `issues/conflict` |
| `setExecutorPreset` | `{ preset }` | `{ executorPreset }` |
| `candidates` | `{ sessionId, query }` | `[{ id, title, status }]`；按会话当前工作区过滤，未绑定工作区时为空数组 |

- `snapshot` 按会话解析工作区后读取；`presets` 为 `ctx.agentPresets.list()` 中排除 `issues` 与加载失败项的可用预设（id、名称、说明）。
- `createIssue` 与工具共用 `ctx.issues.createIssue`；`title`、`topic` 必填，`plan`、`worklog` 可省略，`status` 默认为 `open`。
- `updateIssue` 的 `patch` 可含 `title`、`topic`、`plan`、`worklog`、`status`；`deleteIssue` 与 `updateIssue` 对不存在或不在当前工作区的 id 返回 `issues/not-found`。
- `candidates` 不判断会话预设：任意能解析出工作区的会话都返回当前工作区议题，按 `query` 匹配 id 或标题，按更新时间倒序最多 10 条；未绑定工作区时返回空数组。

## 客户端面板

- `client.js` 在 `sidebar.right.pane.tab` 的 `dsh-issues` 槽位渲染 `IssuesPanel`；面板加载时调用 `snapshot`。
- 一级菜单头部渲染“新建议题”按钮：点击进入空白表单（标题、议题、方案、工作记录、状态）；提交调用 `createIssue`，成功后写入本地快照、进入新议题详情并提示“议题已创建。”。
- 一级菜单只渲染执行者预设设置与当前工作区议题列表；列表行右侧 × 进入行内确认，确认后调用 `deleteIssue` 并携带当前 revision，成功后从本地快照移除该行并显示“议题已删除。”，冲突时提示刷新列表。
- 点击议题行进入详情视图；表单字段为标题、议题、方案、工作记录、状态；保存调用 `updateIssue` 并携带当前 revision；“返回列表”只切换视图，不改变数据。
- 面板打开时处于一级菜单；刷新或重新加载后仍留在当前详情（议题已不存在时回到一级菜单）。面板标签页与 `@` 候选在所有 Web 会话可用；读工具随 Host 全局可见，写工具只属于 `issues` 预设会话。

## 预设 `issues`

- 在 `cordis.patch.yml` 中插入 `@deepseek-ai/dsh-agent-preset` 行（Loader 行 id `preset-issues`，`config.id: issues`，名称“议题模式”）。
- `config.plugins` 是标准预设插件列表的副本，做三处修改：
  1. persona 前缀改为议题讨论助手；
  2. 删除内置 `tool-subagent`（spawn）与 `tool-subagent-fork`；
  3. 追加 `dsh-issues/preset` 行（注册写工具 `issues_create`/`issues_update`、`subagent` 与提示词段）；`issues_get`/`issues_list` 由 Host 行 `dsh-issues` 全局注册，不在此行重复。
- 标准预设的完整列表来自安装中的 `@deepseek-ai/dsh-web-app/presets/standard.patch.yml`；升级 DSH 后按该文件人工对照同步。

## 扩展点

- **工具**：Host 插件用 `ctx.tools.register(definition)` 全局注册读工具，预设插件同样注册写工具与 `subagent`；定义是普通对象形式的 `ToolDefinition`（`parameters` 与 `output.schema` 为 DSH 支持的 JSON Schema 子集；`execute` 自行校验参数）。
- **委派**：`ctx.subagents.startActivation({ provider: 'spawn', agentPreset, parent, prompt, label, name, signal, delivery: 'parent', maxDepth })`；完成通知、并发与清理由运行时负责。输出 `{ kind: 'activation', name }` 并带同样的 `presentationMeta`，复用子代理界面。
- **提示词**：`ctx.systemPrompt.section({ name: 'issues:workflow', order, text })`。
- **客户端右栏**：`ctx.sidebarRightTabs.register({ id, kind: 'issues', title, guide: [...] })` 与 `sidebar.right.pane.tab` 槽位（key 为 `dsh-issues`）。
- **`@` 候选**：`ctx.inputTriggers.registerSource({ trigger: '@', name: 'issues', candidates, onPick })`；选中返回纯文本 `@issue:<id>`。

## 数据流

- agent 工具 → `ctx.issues.create/update` → `storageDomain` 写链 → 面板下次刷新 / RPC 快照可见。
- agent 读工具 → `ctx.issues.getIssue/listIssues` → 当前工作区议题；写工具只在 `issues` 预设可见。
- 面板新建 → `/dsh-issues` `createIssue` → `ctx.issues.createIssue` → 分配 id 并写入 `issues` 表；新议题随后与其他议题一样可编辑、删除。
- 面板编辑 → `/dsh-issues` `updateIssue`（含 `worklog`）→ `ctx.issues.updateIssue` → 带修订号校验。
- 面板删除 → `/dsh-issues` `deleteIssue` → `ctx.issues.deleteIssue` → 删除 `issues` 表记录（带修订号校验），列表移除该行。
- 面板设置 → `setExecutorPreset` → `ctx.issues.setExecutorPreset` → 下次 `subagent` 调用读取生效。
- 委派：主 agent 调用 `subagent` → 预设插件读取 `executorPreset` → `ctx.subagents.startActivation` → 子代理按执行者预设运行 → 完成通知回到主 agent。
