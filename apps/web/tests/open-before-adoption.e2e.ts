/** A Session-selection listener opens a page before the runtime adopts that Session's right-sidebar store. */
import { mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { expect, it, onTestFinished } from 'vitest'
import { launchWebScaffold, watchConsole } from './scaffold.ts'
import { connectFreshWorkspace, newEnglishPage } from './support.ts'

declare global {
  interface Window {
    __openBeforeAdoption?: {
      calls: number
      error: string | null
      active(): { kind: string } | undefined
      expanded(): boolean
    }
  }
}

const fixture = fileURLToPath(new URL('./fixtures/open-before-adoption/package.json', import.meta.url))
const screenshots = fileURLToPath(new URL('../../../.artifacts/screenshots/open-before-adoption', import.meta.url))

it('opens the selected Session page before its store is adopted', async () => {
  const scaffold = await launchWebScaffold({
    extraOverlayPath: fileURLToPath(new URL('./fixtures/open-before-adoption/cordis.patch.yml', import.meta.url)),
    extraInstallAnchors: [fixture],
  })
  onTestFinished(() => scaffold.close())
  const browser = await chromium.launch()
  onTestFinished(() => browser.close())
  const page = await newEnglishPage(browser)
  const tripwire = watchConsole(page)
  await page.goto(scaffold.authenticatedUrl, { waitUntil: 'load' })
  await connectFreshWorkspace(page, scaffold.workspaceCwd)
  await expect.poll(() => page.evaluate(() => window.__openBeforeAdoption?.calls ?? 0)).toBe(1)
  expect(await page.evaluate(() => window.__openBeforeAdoption?.error)).toBeNull()
  await expect.poll(() => page.evaluate(() => window.__openBeforeAdoption?.active()?.kind)).toBe('guide')
  expect(await page.evaluate(() => window.__openBeforeAdoption?.expanded())).toBe(true)
  expect(await page.locator('[data-sidebar-right-open]').count()).toBe(1)
  await mkdir(screenshots, { recursive: true })
  await page.screenshot({ path: join(screenshots, 'opened.png'), fullPage: true })
  expect(tripwire.pageErrors).toEqual([])
  expect(tripwire.warnings).toEqual([])
}, 120_000)
