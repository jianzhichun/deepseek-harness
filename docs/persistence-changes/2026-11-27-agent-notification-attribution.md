---
description: "Records a persistence type transition and its compatibility acknowledgement."
kind: persistence-change
---

# 2026-11-27-agent-notification-attribution

English | [中文](2026-11-27-agent-notification-attribution.zh.md)

## Summary

Adds optional Agent sender paths and the MCP notification source to recorded messages.

## Table of Contents

- [Declaration](#declaration)
- [Compatibility](#compatibility)
- [Verification](#verification)
- [Dev Note](#dev-note)

<a id="declaration"></a>
## Declaration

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
## Compatibility

Existing records remain valid in both reader directions. New readers fall back to catalog or Session identity when senderName is absent. Older readers fall through an unknown mcp-notification kind as opaque context; role and model-facing content are unchanged. Neither source wakes a Turn by itself, and missing senderName never implies human authorship.

<a id="verification"></a>
## Verification

pnpm exec vitest run packages/subagent/subagent/tests/message-projection.spec.ts packages/subagent/subagent/tests/continuation-messages.spec.ts packages/mcp/mcp-client/tests/notifications.spec.ts: 20 tests passed. pnpm run test:gui: 13,646 passed and 2 skipped. pnpm run test:web:built apps/web/tests/agent-notification-ux.e2e.ts: 1 real Chromium test passed. pnpm run build:check: both aggregate checks passed.

<a id="dev-note"></a>
## Dev Note

None.
