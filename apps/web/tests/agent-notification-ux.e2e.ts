/** Real Session events drive notification cards and the Agent collaboration timeline without external models. */
import { mkdir, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { expect, it, onTestFinished } from 'vitest'
import type {} from '@deepseek-ai/dsh-subagent'
import type { Agent } from '@deepseek-ai/dsh-agent'
import { createAssistantMessage, type UserMessage } from '@deepseek-ai/dsh-llm'
import { createMcpNotificationMessage } from '@deepseek-ai/dsh-mcp-client'
import { createAgentMessage } from '@deepseek-ai/dsh-subagent/src/continuation-messages.ts'
import { launchWebScaffold, watchConsole } from './scaffold.ts'
import { connectFreshWorkspace, newEnglishPage } from './support.ts'

const CHILD_PROMPT = 'Explain event sourcing in one sentence.'

/** Append one complete non-human-triggered Turn through the real Session event log. */
async function appendTriggerTurn(
  scaffold: Awaited<ReturnType<typeof launchWebScaffold>>,
  agent: Agent, turn: number, message: UserMessage, answer: string,
) {
  const session = agent.session
  session.append('agent/inbox/spliced', { target: 'next-turn', start: 0, inserted: [message] })
  session.append('turn/start', { turn })
  session.append('agent/inbox/spliced', { target: 'next-turn', start: 0, removedCount: 1, inserted: [] })
  session.append('step/start', { turn, step: 1 })
  session.append('user/message', message, { surfaceOp: 'append' })
  session.append('assistant/message', {
    stream: [], turn, step: 1,
    message: createAssistantMessage({ content: [{ type: 'text', text: answer }], source: { provider: 'fixture', model: 'fixture' } }),
  }, { surfaceOp: 'append' })
  session.append('step/end', { turn, step: 1 })
  session.append('turn/end', { turn, reason: { kind: 'completed' } })
  await scaffold.ctx.sessions.flush(session)
}

it('renders notification cards and navigable Agent messages from real Session projections', async () => {
  const scaffold = await launchWebScaffold({})
  onTestFinished(() => scaffold.close())
  const browser = await chromium.launch()
  onTestFinished(() => browser.close())
  const page = await newEnglishPage(browser)
  const tripwire = watchConsole(page)
  const captureFailure = async (): Promise<void> => {
    const evidence = process.env.TMPDIR ?? tmpdir()
    await mkdir(evidence, { recursive: true })
    await page.screenshot({ path: join(evidence, 'agent-notification-navigation-failure.png'), fullPage: true })
    await writeFile(join(evidence, 'agent-notification-navigation-failure.json'), JSON.stringify({
      url: page.url(), body: await page.locator('body').innerText(), tripwire,
    }, null, 2))
  }
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto(scaffold.authenticatedUrl, { waitUntil: 'load' })
  await connectFreshWorkspace(page, scaffold.workspaceCwd)
  const parent = scaffold.ctx.agents.list().find(agent => agent.session.header.origin !== 'subagent')
  if (parent === undefined) throw new Error('workspace has no root Agent')

  const started = await scaffold.ctx.subagents.startActivation({
    provider: 'spawn', label: 'Review changes', name: 'reviewer', delivery: 'caller',
    prompt: [{ type: 'text', text: CHILD_PROMPT }], parent, signal: new AbortController().signal,
  })
  const childId = started.childId
  await started.result

  await appendTriggerTurn(scaffold, parent, 1, createMcpNotificationMessage({
    serverName: 'reviews', method: 'notifications/reviews/changed', summary: 'Build failed on main',
    content: [{ type: 'text', text: 'The latest build failed. Open the review for details.' }],
  }), 'Notification handled.')
  await appendTriggerTurn(scaffold, parent, 2, createAgentMessage(
    { id: childId } as Agent, 'reviewer', [{ type: 'text', text: 'Review is ready.' }],
  ), 'Agent reply handled.')

  const cards = page.locator('[data-turn-trigger]')
  await expect.poll(() => cards.count()).toBe(2)
  const mcp = cards.filter({ hasText: 'Server notification received' })
  expect(await mcp.textContent()).toContain('reviews')
  expect(await mcp.textContent()).toContain('Build failed on main')
  await mcp.getByRole('button').click()
  await page.getByText('The latest build failed. Open the review for details.', { exact: true }).waitFor()
  const agentCard = cards.filter({ hasText: 'Task message received' })
  expect(await agentCard.textContent()).toContain('reviewer')

  const evidence = process.env.TMPDIR ?? tmpdir()
  await mkdir(evidence, { recursive: true })
  await page.screenshot({ path: join(evidence, 'agent-notifications-light.png'), fullPage: true })
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.setViewportSize({ width: 390, height: 800 })
  await page.getByRole('button', { name: '1 subagent', exact: true }).click()
  const timeline = page.locator('[data-agent-message-timeline]')
  await timeline.waitFor()
  expect(await timeline.textContent()).toContain('Review is ready.')
  expect(await timeline.textContent()).toContain('reviewer')
  await page.screenshot({ path: join(evidence, 'agent-timeline-dark-390.png'), fullPage: true })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  await page.keyboard.press('Escape')
  await agentCard.getByRole('button', { name: /From session reviewer/ }).click()
  try {
    await page.getByText('Review changes', { exact: true }).first().waitFor()
  } catch (error) {
    await captureFailure()
    throw error
  }
  expect(tripwire.pageErrors).toEqual([])
  expect(tripwire.warnings).toEqual([])
}, 120_000)
