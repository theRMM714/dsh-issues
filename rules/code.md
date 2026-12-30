# 代码、注释与文档约束

> 定位：修改项目时必须遵守的路径、分层、依赖、注释与文档硬约束。

## 一、路径与临时材料

- 仓库内引用用相对仓库根的路径，不写盘符、用户目录或机器绝对路径。
- 代码中拼接路径用 `node:path` API，不把 `/` 或 `\` 写进字符串再拼。
- 临时脚本、日志、探针放仓库根 `.tmp/`，用完即删。

## 二、插件分层

- 一个 npm 包一个 bundle，三块职责分离：
  - **Host 插件**（`index.js` 与 `src/host/**`）：打开存储域、提供 `issues` 服务、注册 `/dsh-issues` RPC 与全局只读工具 `issues_get`、`issues_list`；唯一接触存储与 DSH Host 服务的部分。
  - **预设插件**（`preset.js` 与 `src/preset/**`）：只注册议题写工具 `issues_create`、`issues_update`、委派工具与提示词段；通过 `ctx.issues` 服务读写，不直接打开存储域。Host 与预设共用的参数校验、文本输出与格式化放在 `src/shared/**`。
  - **客户端**（`client.js`）：浏览器模块工厂单文件；只通过 `/dsh-issues` RPC 取数，不直接持久化。
- 读取工具 `issues_get`、`issues_list` 由 Host 插件全局注册，所有继承 Host 工具且未被预设 allow/restrict 屏蔽的预设可见；写入工具 `issues_create`、`issues_update` 只在 `issues` 预设中注册，执行者子代理只读。
- 运行时只使用 DSH 的公开服务（`ctx.*`）与本包源码，不在运行时导入 `@deepseek-ai/*` 内部包；运行时零 npm 依赖，确需引入依赖先说明理由并在 `package.json` 声明。
- 不使用构建步骤：Host / 预设为可直接运行的 ESM；`client.js` 用 `window.__ModuleLoader__.load` 工厂格式，只 `require('react')`。
- 不在 `document.body` 追加 DOM、不替换应用根；样式用 `--dsw-alias-*` 主题变量，不写死颜色。

## 三、数据与安全

- 议题与设置只存于插件自己的 `storageDomain`（域 `dsh_issues`）；不写用户仓库文件。
- RPC 只接受 owner 身份；请求参数逐项校验；错误返回稳定 code 与可读 message。
- 不把凭据、令牌或完整会话内容写进日志与存储。

## 四、注释与提示词

- 注释只写当前约束与非显然的原因；不复述代码，不写变更历史。
- 工具 description 与参数说明遵守 tool-design：描述行为与返回，不写实现；参数规则写在参数上；同一事实只说一次。
- 模型可见文本（工具、提示词）用英文，与 DSH 内置工具一致；界面文案走 locale 字典（en/zh）。

## 五、文档

- 长期文档只写当前状态；一个事实只有一处权威；改行为或契约时同次同步 `docs/`、`README.md` 与相关规则。
- 未实现的内容不写成当前能力；限制与已知缺口写在 `docs/product.md` 或 `docs/design.md`。
- 文档引用用相对仓库根路径；术语见 `rules/conventions.md`。

## 路由

- 文档与术语：[conventions.md](conventions.md)
- 测试与验证：[testing.md](testing.md)
- 常驻规则：[../AGENTS.md](../AGENTS.md)
