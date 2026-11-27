---
description: "记录持久化类型更改及其兼容性确认。"
kind: persistence-change
---

# 2026-11-27-agent-notification-attribution

[English](2026-11-27-agent-notification-attribution.md) | 中文

## 概述

为已记录消息增加可选的 Agent 发送者路径与 MCP 通知来源。

## 目录

- [声明](#declaration)
- [兼容性](#compatibility)
- [验证](#verification)
- [开发备注](#dev-note)

<a id="declaration"></a>
## 声明

```yaml persistence-change
schemaVersion: 1
id: 2026-11-27-agent-notification-attribution
baseline: false
changes:
  - root: "event:agent/inbox/spliced"
    previous: "2026-10-27-retry-control-input"
    after: "3c0a852c9ef4d8a653590e66c4df375898c0ebd0f09861a29c06ed7878cbd867"
    decision: same-version
  - root: "event:developer/message"
    previous: "2026-10-27-retry-control-input"
    after: "732f9400bf744984e3ee96085669c689058f601322973d25ecfc6b4ca2d28a58"
    decision: same-version
  - root: "event:session/title-llm-request"
    previous: "2026-10-27-retry-control-input"
    after: "bd3b6e898605235fabfab0e479d0151c3b7e6ccc729eeff45550cdbc2b2e2c7c"
    decision: same-version
  - root: "event:user/message"
    previous: "2026-10-27-retry-control-input"
    after: "7aa47c2931bfc5c8492d16e923e7df3421d687e2b3ce229715cabc03c3c07358"
    decision: same-version
```

<a id="compatibility"></a>
## 兼容性

已有记录在两个读取方向上仍然有效。新读取方在 senderName 缺失时回退到目录或 Session 身份；旧读取方遇到未知的 mcp-notification kind 时按不透明上下文处理。role 与模型可见正文不变。两种来源本身都不会唤醒轮次，senderName 缺失也不意味着人类作者。

<a id="verification"></a>
## 验证

pnpm exec vitest run packages/subagent/subagent/tests/message-projection.spec.ts packages/subagent/subagent/tests/continuation-messages.spec.ts packages/mcp/mcp-client/tests/notifications.spec.ts：20 项通过。pnpm run test:gui：13,646 项通过、2 项跳过。pnpm run test:web:built apps/web/tests/agent-notification-ux.e2e.ts：1 项真实 Chromium 测试通过。pnpm run build:check：两个聚合检查均通过。

<a id="dev-note"></a>
## 开发备注

无。
