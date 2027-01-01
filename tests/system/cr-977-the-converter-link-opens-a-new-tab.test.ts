// File: cr-977-the-converter-link-opens-a-new-tab.test: CR-977 on the shipped build over file://: the link of RS-91 opens the converter page in a new tab and leaves GRS where it is (SCN-752).

import { expect, test, type Browser } from '@playwright/test'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { bare, specTable } from '../contract/spec-table'
import { CONVERTER_ADDRESS } from '../fixtures/download-address'
import { readRepoFile } from '../spec-files'
import { CLEARING_UP_MS, launchReferenceBrowser, readSettledDrawnSvg, screenOf } from './live-app'
import { rowOf } from './sws-case'

const SHIPPED_PAGE = pathToFileURL(join(process.cwd(), 'dist', 'index.html')).href
const ALPHA_DOCUMENT = readRepoFile(join(process.cwd(), 'tests', 'fixtures', 'alpha', 'sample-small-website-renewal.ja.json'), 'utf8')
const BASE_SCREEN = screenOf(rowOf(specTable('T-025'), 'MC-6'))
const OPEN_ENTRANCE = rowOf(specTable('T-109'), 'IC-1').id
const PROJECT_TITLE = `[data-role="${bare(rowOf(specTable('T-103'), 'U-27').cells[0] ?? '')}"]`
const MOST_TABS = 60

let browser: Browser | null = null

test.beforeAll(async () => {
  browser = await launchReferenceBrowser()
})

test.afterAll(async () => {
  test.setTimeout(CLEARING_UP_MS)
  await browser?.close()
})

// Spec: IMPS-2380, RS-91, S-638, CN-6
for (const way of ['a click', 'Tab and Enter'] as const) {
  test(`SCN-752 -- ${way} on the link of RS-91 opens the converter page in a new tab, and GRS keeps its schedule`, async () => {
    if (browser === null) throw new Error('the reference browser did not start')
    const context = await browser.newContext({ viewport: BASE_SCREEN })
    try {
      // Why: the published page is answered here, so the case needs no network.
      await context.route(CONVERTER_ADDRESS, (route) => route.fulfill({ contentType: 'text/html', body: '<title>converter</title>' }))
      const page = await context.newPage()
      // Why: a real file chooser cannot be answered from a test, so the page is handed one that answers with the alpha document.
      await page.addInitScript((text: string) => {
        const file = new File([text], 'old.json', { type: 'application/json' })
        const handle = { kind: 'file', name: file.name, getFile: async () => file, queryPermission: async () => 'granted', requestPermission: async () => 'granted' }
        ;(window as unknown as Record<string, unknown>)['showOpenFilePicker'] = async () => [handle]
      }, ALPHA_DOCUMENT)
      await page.goto(SHIPPED_PAGE)
      await readSettledDrawnSvg(page)
      const title = await page.locator(PROJECT_TITLE).first().textContent()
      await page.locator(`[data-icon="${OPEN_ENTRANCE}"]`).first().click()
      const link = page.locator(`a[href="${CONVERTER_ADDRESS}"]`)
      await expect(link).toBeVisible()

      const opening = context.waitForEvent('page', { timeout: 10_000 })
      if (way === 'a click') await link.click()
      else {
        for (let pressed = 0; pressed < MOST_TABS; pressed += 1) {
          if (await link.evaluate((one) => one === document.activeElement)) break
          await page.keyboard.press('Tab')
        }
        await expect(link).toBeFocused()
        await page.keyboard.press('Enter')
      }
      const opened = await opening
      await opened.waitForLoadState()

      expect(opened.url()).toBe(CONVERTER_ADDRESS)
      expect(await opened.evaluate(() => ({ hasOpener: window.opener !== null, referrer: document.referrer }))).toEqual({ hasOpener: false, referrer: '' })
      expect(context.pages()).toHaveLength(2)
      expect(page.url()).toBe(SHIPPED_PAGE)
      expect(await page.locator(PROJECT_TITLE).first().textContent()).toBe(title)
    } finally {
      await context.close()
    }
  })
}
