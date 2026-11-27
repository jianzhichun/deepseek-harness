/** Recorded Turn triggers and compact manual-continuation receipts. */
import { useId, useState, type ComponentType } from 'react'
import {
  IconAgentPresetOutlineRegular, IconClockOutlineRegular, IconBranchOutlineRegular,
  IconChevronDownOutlineRegular, IconContextInjectionOutlineRegular, IconCordisPluginOutlineRegular,
  IconGoalOutlineRegular, IconGlobeOutlineRegular, IconPaperPlaneOutlineRegular, IconQueueOutlineRegular,
  IconUsersOutlineRegular, IconPlayOutlineRegular, IconLinkOutlineRegular, type IconProps,
} from '@deepseek-ai/dsh-client-ui-primitives'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import type { InjectFace } from '@deepseek-ai/dsh-client-ui-slots'
import type { ChatNodeViewProps } from '../contract/slots.ts'
import { formatMessageClock } from './message-chrome.ts'
import { NoticeBody } from './ContextBody.tsx'
import { turnTriggerDetails, turnTriggerSender, type TurnTriggerIcon } from './turn-trigger.ts'
import css from './TurnTriggerNodeView.module.css'

const TRIGGER_ICONS: Record<TurnTriggerIcon, ComponentType<IconProps>> = {
  continue: IconPlayOutlineRegular,
  request: IconContextInjectionOutlineRegular,
  goal: IconGoalOutlineRegular,
  agent: IconPaperPlaneOutlineRegular,
  team: IconAgentPresetOutlineRegular,
  subagent: IconUsersOutlineRegular,
  github: IconBranchOutlineRegular,
  webhook: IconGlobeOutlineRegular,
  schedule: IconClockOutlineRegular,
  job: IconQueueOutlineRegular,
  plugin: IconCordisPluginOutlineRegular,
}

/** Navigation supplied by the Chat registration, not by the presentation component. */
export interface TurnTriggerInjected {
  /** Open a known sender Session without changing this card's disclosure. */
  openSender(senderId: SessionId): void
}

interface SenderView {
  readonly id: SessionId
  readonly name: string
  readonly canOpen: boolean
}

type TurnTriggerNodeViewProps = Pick<ChatNodeViewProps<'turn-trigger'>, 'node' | 't'> & {
  readonly sender?: SenderView
  readonly openSender?: TurnTriggerInjected['openSender']
}

/** Render recorded trigger attribution above the whole-Turn disclosure. */
export function TurnTriggerNodeView({ node, t, sender, openSender }: TurnTriggerNodeViewProps) {
  const [open, setOpen] = useState(false)
  const bodyId = useId()
  const details = turnTriggerDetails(node.data)
  const TriggerIcon = TRIGGER_ICONS[details.icon]
  if (details.compact) return (
    <div className={css.continuation} data-generation-continuation>
      <span className={css.icon} aria-hidden><TriggerIcon size={14} /></span>
      <span>{t(details.title)}</span>
    </div>
  )
  const date = new Date(node.data.time)
  const time = formatMessageClock(node.data.time, t)
  const senderLabel = sender === undefined ? '' : t('message.context.relay.from', { session: sender.name })
  return (
    <section className={css.root} data-turn-trigger>
      <div className={css.mainRow}>
        <button className={css.header} type="button" aria-expanded={open} aria-controls={bodyId} onClick={() => { setOpen(!open) }}>
          <span className={css.icon} aria-hidden><TriggerIcon size={14} /></span>
          <span className={css.heading}>
            <span className={css.titleLine}>
              <span className={css.title}>{t(details.title)}</span>
              {details.sourceLabel !== undefined && <span className={css.source}>{details.sourceLabel}</span>}
            </span>
            {details.summary !== undefined && <span className={css.summary}>{details.summary}</span>}
          </span>
          <time className={css.time} dateTime={date.toISOString()}>{time}</time>
          <IconChevronDownOutlineRegular size={12} className={open ? css.openChevron : css.chevron} />
        </button>
        {sender !== undefined && (sender.canOpen && openSender !== undefined ? (
          <button className={`${css.sender} ${css.senderAction}`} type="button" onClick={() => { openSender(sender.id) }}>
            <span>{senderLabel}</span>
            <span className={css.senderIcon} aria-hidden><IconLinkOutlineRegular size={12} /></span>
          </button>
        ) : <span className={css.sender}>{senderLabel}</span>)}
      </div>
      {open && <div id={bodyId} className={css.body}>
        <p className={css.explanation}>{t('message.trigger.explanation')}</p>
        <div className={css.content}><NoticeBody content={node.data.content} source={node.data.source} t={t} /></div>
      </div>}
    </section>
  )
}

type TurnTriggerNodeEntryProps = Pick<ChatNodeViewProps<'turn-trigger'>, 'node' | 't' | 'useSessions'>
  & InjectFace<TurnTriggerInjected>

/** Resolve sender identity from reactive Session metadata, preserving names recorded in new messages. */
export function TurnTriggerNodeEntry({ node, t, useSessions, openSender }: TurnTriggerNodeEntryProps) {
  const sender = turnTriggerSender(node.data.source)
  const id = sender?.id
  const recordedName = sender?.name
  const name = useSessions((state) => {
    if (id === undefined) return ''
    if (recordedName !== undefined) return recordedName
    for (const projection of Object.values(state.projectionsBySession)) {
      const entry = projection.values.subagentCatalog?.find(candidate => candidate.id === id)
      if (entry !== undefined) return ('name' in entry ? entry.name : undefined) ?? entry.label ?? state.byId[id]?.displayTitle ?? id
    }
    return state.byId[id]?.displayTitle ?? id
  })
  const canOpen = useSessions((state) => {
    if (id === undefined) return false
    if (state.byId[id] !== undefined) return true
    return Object.values(state.projectionsBySession).some(projection =>
      projection.values.subagentCatalog?.some(entry => entry.id === id && entry.mode !== 'external'))
  })
  return <TurnTriggerNodeView node={node} t={t} {...sender === undefined ? {} : {
    sender: { id: sender.id, name, canOpen }, openSender,
  }} />
}
