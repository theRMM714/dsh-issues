# 测试

> 定位：dsh-issues 的自动化测试与验证说明；验证要求见 [rules/testing.md](../rules/testing.md)。

## 范围

- `*.test.mjs`：用 Node 内置测试（`node --test tests/`）验证 Host 侧纯逻辑（存储校验、议题服务、RPC 校验与权限、Host 全局读工具注册与执行、预设写工具/委派/提示词）与客户端注册（标签页、引导卡片、面板槽位、`@` 候选映射与纯文本插入）。需要 DSH 服务的部分用最小替身或在安装后的 DSH 中做端到端验证，不在单测里伪造整套 DSH。
- 端到端验证（安装 bundle、预设、工具、委派、`@`、面板）按 [rules/testing.md](../rules/testing.md) 的清单在运行中的 DSH 上执行，结果记录在交付汇报中。

## 运行

```sh
node --test tests/
```

## 约定

- 测试不触碰真实用户 profile、工作区目录或凭据；临时数据放系统临时目录或 `.tmp/`，测试结束清理。
- 只钉可观察行为（工具输入/输出、RPC 返回、存储内容），不测内部私有函数。
- 不引入测试框架；需要新增依赖时按 `rules/code.md` 说明理由。
