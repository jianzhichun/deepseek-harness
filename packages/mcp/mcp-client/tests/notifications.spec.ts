import { describe, expect, it } from 'vitest'
import { CONTEXT_SUMMARY_MAX_CHARS } from '@deepseek-ai/dsh-llm'
import { createMcpNotificationMessage } from '../src/notifications.ts'

describe('MCP notification messages', () => {
  it('attributes model input to the server notification without enqueueing it', () => {
    const message = createMcpNotificationMessage({
      serverName: 'reviews', method: 'notifications/reviews/changed', summary: 'Review requested',
      content: [{ type: 'text', text: 'Review the latest changes.' }],
    })
    expect(message.role).toBe('user')
    expect(message.source).toEqual({
      kind: 'mcp-notification', form: 'notice', serverName: 'reviews',
      method: 'notifications/reviews/changed', summary: 'Review requested',
    })
    expect(message.content).toEqual([{ type: 'text', text: 'Review the latest changes.' }])
  })

  it('bounds the visible summary while preserving the complete model-facing body', () => {
    const body = 'x'.repeat(CONTEXT_SUMMARY_MAX_CHARS * 2)
    const message = createMcpNotificationMessage({
      serverName: 'reviews', method: 'notifications/reviews/changed', summary: body,
      content: [{ type: 'text', text: body }],
    })
    expect(message.source).toMatchObject({ summary: `${'x'.repeat(CONTEXT_SUMMARY_MAX_CHARS - 1)}…` })
    expect(message.content[0]).toEqual({ type: 'text', text: body })
  })
})
