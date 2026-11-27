// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render } from '@testing-library/react'
import { makeTranslate } from '@deepseek-ai/dsh-client-test-runtime'
import type { SessionProjectionSnapshot, SessionSummary } from '@deepseek-ai/dsh-api-session-controller/client'
import { SessionId, SessionSeq } from '@deepseek-ai/dsh-session/types'
import { AgentMessageTimeline } from '../src/client/AgentMessageTimeline.tsx'
import { en } from '../src/client/locales.ts'

afterEach(cleanup)

const root = SessionId('root')
const child = SessionId('child')
const grandchild = SessionId('grandchild')
const external = SessionId('external')
const unrelated = SessionId('unrelated')

function projection(values: SessionProjectionSnapshot['values']): SessionProjectionSnapshot {
  return { values, state: 'ready', error: null }
}

const leadSummary: SessionSummary = { id: root, displayTitle: 'Lead', running: false, retainedBy: {}, blank: false, updatedAt: 0 }
const projections: Record<SessionId, SessionProjectionSnapshot> = {
  [root]: projection({
    subagentCatalog: [
      { id: child, createdAt: 0, mode: 'continuable', label: 'Review', name: 'reviewer' },
      { id: external, createdAt: 0, mode: 'external', name: 'outside' },
    ],
  }),
  [child]: projection({
    subagentCatalog: [{ id: grandchild, createdAt: 0, mode: 'continuable', label: 'Check', name: 'checker' }],
    subagentMessages: [{ seq: SessionSeq(4), time: 2_000, senderSessionId: root, senderName: 'lead', text: 'Review please' }],
  }),
  [grandchild]: projection({
    subagentMessages: [{ seq: SessionSeq(2), time: 1_000, senderSessionId: child, senderName: '', text: 'Checked' }],
  }),
  [external]: projection({
    subagentMessages: [{ seq: SessionSeq(1), time: 500, senderSessionId: child, senderName: '', text: 'Not local' }],
  }),
  [unrelated]: projection({
    subagentMessages: [{ seq: SessionSeq(1), time: 100, senderSessionId: child, senderName: '', text: 'Another tree' }],
  }),
}

describe('Agent message timeline', () => {
  it('merges only the current local tree, resolves names, sorts, and opens the recipient', () => {
    const openSession = vi.fn()
    const closeCatalog = vi.fn()
    const view = render(<AgentMessageTimeline
      rootSessionId={root} projections={projections} summaries={{ [root]: leadSummary }}
      openSession={openSession} closeCatalog={closeCatalog} t={makeTranslate(en)}
    />)
    expect(view.getByText('Agent messages')).toBeDefined()
    const rows = view.getAllByRole('button')
    expect(rows).toHaveLength(2)
    expect(rows[0]!.textContent).toContain('reviewer')
    expect(rows[0]!.textContent).toContain('checker')
    expect(rows[0]!.textContent).toContain('Checked')
    expect(rows[1]!.textContent).toContain('lead')
    expect(rows[1]!.textContent).toContain('Review please')
    expect(view.queryByText('Not local')).toBeNull()
    expect(view.queryByText('Another tree')).toBeNull()
    fireEvent.click(rows[0]!)
    expect(openSession).toHaveBeenCalledExactlyOnceWith(grandchild)
    expect(closeCatalog).toHaveBeenCalledOnce()
  })

  it('stays hidden when the tree has no Agent messages', () => {
    const view = render(<AgentMessageTimeline
      rootSessionId={root} projections={{ [root]: projection({}) }} summaries={{}}
      openSession={vi.fn()} closeCatalog={vi.fn()} t={makeTranslate(en)}
    />)
    expect(view.container.childNodes).toHaveLength(0)
  })
})
