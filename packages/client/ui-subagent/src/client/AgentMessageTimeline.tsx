/** Chronological Agent-to-Agent messages collected from the currently displayed tree. */
import { useMemo } from 'react'
import type { SessionProjectionSnapshot, SessionSummary } from '@deepseek-ai/dsh-api-session-controller/client'
import type { SessionId, SessionSeq } from '@deepseek-ai/dsh-session/types'
import type { TranslateNS } from '@deepseek-ai/dsh-client-ui-slots'
import type { NS } from './locales.ts'
import css from './AgentMessageTimeline.module.css'

interface AgentMessageTimelineProps {
  readonly rootSessionId: SessionId
  readonly projections: Readonly<Record<SessionId, SessionProjectionSnapshot>>
  readonly summaries: Readonly<Record<SessionId, SessionSummary>>
  readonly openSession: (sessionId: SessionId) => void
  readonly closeCatalog: () => void
  readonly t: TranslateNS<typeof NS>
}

interface TimelineRow {
  readonly key: string
  readonly targetId: SessionId
  readonly senderId: SessionId
  readonly senderName: string
  readonly seq: SessionSeq
  readonly time: number
  readonly text: string
}

/** Resolve a recorded name before consulting catalog and Session-title fallbacks. */
function displayName(
  id: SessionId,
  recorded: string,
  projections: AgentMessageTimelineProps['projections'],
  summaries: AgentMessageTimelineProps['summaries'],
): string {
  if (recorded !== '') return recorded
  for (const projection of Object.values(projections)) {
    const entry = projection.values.subagentCatalog?.find(candidate => candidate.id === id)
    if (entry !== undefined) return ('name' in entry ? entry.name : undefined) ?? entry.label ?? summaries[id]?.displayTitle ?? id
  }
  return summaries[id]?.displayTitle ?? id
}

/** Render messages only from catalogs reachable from this panel's root. */
export function AgentMessageTimeline({ rootSessionId, projections, summaries, openSession, closeCatalog, t }: AgentMessageTimelineProps) {
  const rows = useMemo<readonly TimelineRow[]>(() => {
    const members = new Set<SessionId>([rootSessionId])
    const pending = [rootSessionId]
    for (const parent of pending) {
      for (const entry of projections[parent]?.values.subagentCatalog ?? []) {
        if (entry.mode === 'external' || members.has(entry.id)) continue
        members.add(entry.id)
        pending.push(entry.id)
      }
    }
    return [...members].flatMap<TimelineRow>(targetId =>
      (projections[targetId]?.values.subagentMessages ?? []).map(message => ({
        key: `${targetId}:${message.seq}`, targetId, senderId: message.senderSessionId,
        senderName: message.senderName, seq: message.seq, time: message.time, text: message.text,
      })),
    ).sort((left, right) => left.time - right.time || left.targetId.localeCompare(right.targetId) || left.seq - right.seq)
  }, [projections, rootSessionId])
  if (rows.length === 0) return null
  const clock = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' })
  return (
    <section className={css.root} aria-label={t('timeline.title')} data-agent-message-timeline>
      <h3 className={css.title}>{t('timeline.title')}</h3>
      <div className={css.rows}>
        {rows.map(row => (
          <button
            className={css.row}
            key={row.key}
            type="button"
            onClick={() => { openSession(row.targetId); closeCatalog() }}
          >
            <span className={css.route}>
              <span>{displayName(row.senderId, row.senderName, projections, summaries)}</span>
              <span aria-hidden>→</span>
              <span>{displayName(row.targetId, '', projections, summaries)}</span>
            </span>
            <span className={css.body}>{row.text}</span>
            <time className={css.time} dateTime={new Date(row.time).toISOString()}>{clock.format(row.time)}</time>
          </button>
        ))}
      </div>
    </section>
  )
}
