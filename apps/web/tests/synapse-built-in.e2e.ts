/** The shipped Web profile includes Synapse and opens its real canvas without a plugin install. */
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { expect, it } from 'vitest'
import { withDefaultWeb } from '../../cli/tests/profiles/web/tests/default-web-process.ts'
import { watchConsole } from './scaffold.ts'
import { connectFreshWorkspace, newEnglishPage } from './support.ts'

it('opens the built-in Synapse session map and returns to the native conversation', async (test) => {
  await withDefaultWeb(test, async ({ url, root }) => {
    const browser = await chromium.launch({ timeout: test.task.timeout })
    test.onTestFinished(() => browser.close())
    const page = await newEnglishPage(browser)
    page.setDefaultTimeout(test.task.timeout)
    const tripwire = watchConsole(page)
    await page.goto(url, { waitUntil: 'load' })

    const mapButton = page.locator('.dsh-synapse-switch [data-view="map"]')
    await mapButton.waitFor({ state: 'visible' })
    const previewContinue = page.getByRole('button', { name: 'Continue', exact: true })
    if (await previewContinue.count()) await previewContinue.click()
    await connectFreshWorkspace(page, root)
    expect(await mapButton.textContent()).toBe('会话地图')
    try {
      await mapButton.click({ timeout: 10_000 })
    } catch (error) {
      await page.screenshot({ path: join(tmpdir(), 'synapse-click-failure.png'), fullPage: true })
      console.error('Synapse click target:', await mapButton.evaluate((element) => {
        const rect = element.getBoundingClientRect()
        const hit = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2)
        return { rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height }, hit: hit?.outerHTML.slice(0, 500) }
      }))
      throw error
    }
    expect(await mapButton.getAttribute('aria-pressed')).toBe('true')
    const overlay = page.locator('.dsh-synapse-overlay')
    await overlay.waitFor({ state: 'visible' })
    const frame = page.frameLocator('.dsh-synapse-overlay iframe')
    try {
      await frame.getByText('暂未同步会话', { exact: true }).waitFor({ state: 'visible', timeout: 15_000 })
    } catch (error) {
      const body = await frame.locator('body').innerText().catch(() => '<unavailable>')
      console.error('Synapse iframe body:', body.slice(0, 4000))
      console.error('Synapse browser diagnostics:', JSON.stringify(tripwire))
      await page.screenshot({ path: join(tmpdir(), 'synapse-built-in-failure.png'), fullPage: true })
      throw error
    }
    await page.getByText('Unable to create default workspace. Use Choose workspace to select a folder.', { exact: true })
      .waitFor({ state: 'hidden', timeout: 15_000 })
    await page.screenshot({ path: join(tmpdir(), 'synapse-built-in-map.png'), fullPage: true })

    await page.setViewportSize({ width: 390, height: 800 })
    await expect.poll(() => mapButton.evaluate((element) => {
      const rect = element.getBoundingClientRect()
      return rect.left >= 0 && rect.right <= window.innerWidth && rect.top >= 0 && rect.bottom <= window.innerHeight
    })).toBe(true)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)

    const dialogButton = page.locator('.dsh-synapse-switch [data-view="dialog"]')
    await dialogButton.click()
    expect(await overlay.isHidden()).toBe(true)
    expect(await dialogButton.getAttribute('aria-pressed')).toBe('true')
    expect(tripwire.pageErrors).toEqual([])
    expect(tripwire.warnings).toEqual([])
  })
}, 120_000)
