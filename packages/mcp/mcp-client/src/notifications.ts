/** Build durable, explicitly attributed model input from an MCP notification. */

import { boundContextSummary, createUserMessage } from '@deepseek-ai/dsh-llm'
import type { ContentBlock, UserMessage } from '@deepseek-ai/dsh-llm'
import type { McpNotificationMessageSource } from './types.ts'

/** Input for one consumer-admitted MCP notification. */
export interface McpNotificationMessageInput {
  /** Configured local server name. */
  readonly serverName: string
  /** Original MCP notification method. */
  readonly method: string
  /** Consumer-written one-line account shown on the collapsed trigger card. */
  readonly summary: string
  /** Exact content the consumer admits to the model. */
  readonly content: readonly ContentBlock[]
}

/**
 * Create a non-human-attributed message without enqueueing it or waking an Agent.
 * The consumer owns filtering, deduplication, and the subsequent `followup` or `inject` decision.
 * @param input - server attribution, summary, and model-facing content.
 * @returns an immutable user-role message whose source identifies an MCP notification.
 */
export function createMcpNotificationMessage(input: McpNotificationMessageInput): UserMessage {
  const source: McpNotificationMessageSource = {
    kind: 'mcp-notification',
    form: 'notice',
    serverName: input.serverName,
    method: input.method,
    summary: boundContextSummary(input.summary),
  }
  return createUserMessage({ content: input.content, source })
}
