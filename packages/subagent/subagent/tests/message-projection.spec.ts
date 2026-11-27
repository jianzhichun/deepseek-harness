import { describe, expect, it } from 'vitest'
import { Context } from '@deepseek-ai/cordis'
import type { Agent } from '@deepseek-ai/dsh-agent'
import { createUserMessage } from '@deepseek-ai/dsh-llm'
import SessionStore, { SessionLogOffset, SessionId } from '@deepseek-ai/dsh-session'
import SessionProjectionRegistry from '@deepseek-ai/dsh-session-projection'
import { createAgentMessage } from '../src/continuation-messages.ts'
import { subagentMessageProjectionDefinition } from '../src/projection.ts'

const sender = { id: SessionId('sender') } as Agent

function agentMessage(text: string) {
  return createAgentMessage(sender, 'reviewer/checker', [{ type: 'text', text }])
}

describe('subagent message projection', () => {
  it('retains the body and sender without treating human input as collaboration', async () => {
    const ctx = new Context()
    try {
      await ctx.plugin(SessionStore)
      await ctx.plugin(SessionProjectionRegistry)
      await ctx.sessionProjections.register(subagentMessageProjectionDefinition)
      const session = ctx.sessions.create(SessionId('target'))
      session.append('user/message', agentMessage('Ready.'), { surfaceOp: 'append' })
      session.append('user/message', createUserMessage({ source: { kind: 'user' }, content: [{ type: 'text', text: 'Human' }] }), { surfaceOp: 'append' })
      expect(ctx.sessionProjections.snapshot(session).values.subagentMessages).toEqual([
        { seq: 0, time: expect.any(Number), senderSessionId: 'sender', senderName: 'reviewer/checker', text: 'Ready.' },
      ])
      expect(ctx.sessionProjections.summaryKeys().has('subagentMessages')).toBe(false)
      const initial = subagentMessageProjectionDefinition.init()
      const human = session.snapshotEvents()[1]!
      expect(subagentMessageProjectionDefinition.apply(initial, human)).toBe(initial)
    } finally {
      await ctx.fiber.dispose()
    }
  })

  it('matches full replay when a checkpoint is restored with a message suffix', async () => {
    const ctx = new Context()
    try {
      await ctx.plugin(SessionStore)
      await ctx.plugin(SessionProjectionRegistry)
      await ctx.sessionProjections.register(subagentMessageProjectionDefinition)
      const session = ctx.sessions.create(SessionId('target'))
      const first = session.append('user/message', agentMessage('First'), { surfaceOp: 'append' })
      const human = session.append('user/message', createUserMessage({ source: { kind: 'user' }, content: [{ type: 'text', text: 'Human' }] }), { surfaceOp: 'append' })
      const checkpoint = ctx.sessionProjections.checkpoint(session)
      const suffix = session.append('user/message', agentMessage('Second'), { surfaceOp: 'append' })
      const restored = ctx.sessionProjections.restore(
        checkpoint, [suffix], SessionLogOffset(suffix.seq), session.header, SessionLogOffset(0),
      )
      const full = ctx.sessionProjections.restore({}, [first, human, suffix], SessionLogOffset(0), session.header, SessionLogOffset(0))
      expect(restored).toEqual(full)
      expect(restored.snapshot.values.subagentMessages?.map(message => message.text)).toEqual(['First', 'Second'])
    } finally {
      await ctx.fiber.dispose()
    }
  })
})
