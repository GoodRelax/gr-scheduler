// File: cr-903-the-scrollbar-thickness-follows-the-environment.test: CR-903 on the shipped build: SCN-136 / IMPS-2084 -- the Scrollbars thickness follows the environment's default after startup.

import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

import { chromium, expect, test, type Browser, type Page } from '@playwright/test'
import { specTable } from '../contract/spec-table'
import { CLEARING_UP_MS, nextPaint, screenOf } from './live-app'
import { rowOf } from './sws-case'

const SHIPPED_BUILD = join(process.cwd(), 'dist', 'index.html')
const REFERENCE_CHANNEL = 'msedge'
const SCREEN = screenOf(rowOf(specTable('T-025'), 'MC-6'))

// Spec: S-205
const S_205 = ((): number => {
  const found = /\d+(?:\.\d+)?/.exec((rowOf(specTable('T-206'), 'S-205').cells[1] ?? '').replace(/`/g, ''))
  if (found === null) throw new Error('table T-206 row S-205 states no number')
  return Number(found[0])
})()

// Why: a page style that thickens every scrollbar stands in for the browser zoom of SCN-136, which Playwright cannot press;
// IMPS-2084 follows the probe's box whatever thickens it, so one cause exercises the one watch.
const THICK_BAR_PX = 40
const THICK_BAR_STYLE = `::-webkit-scrollbar{width:${THICK_BAR_PX}px;height:${THICK_BAR_PX}px}`
const SUBPIXEL = 0.5

let browser: Browser | null = null

// Why: Playwright hides scrollbars by default, which makes the environment's default 0.
test.beforeAll(async () => {
  if (!existsSync(SHIPPED_BUILD)) throw new Error('build the shipped app first (dist/index.html)')
  browser = await chromium.launch({ channel: REFERENCE_CHANNEL, ignoreDefaultArgs: ['--hide-scrollbars'] })
})

test.afterAll(async () => {
  test.setTimeout(CLEARING_UP_MS)
  await browser?.close()
})

/** @purity non-pure */
async function opened(): Promise<Page> {
  if (browser === null) throw new Error('the browser did not start')
  const page = await browser.newPage({ viewport: SCREEN })
  await page.goto(pathToFileURL(SHIPPED_BUILD).href)
  await nextPaint(page)
  return page
}

// Spec: IMPS-1762, IMPS-1763
// Why: the thickness a page opened now would settle: half the environment's default, never under S-205, read off a probe of the case's own.
/** @purity non-pure */
async function thicknessOpenedNow(page: Page): Promise<number> {
  const environmentDefault = await page.evaluate(() => {
    const probe = Object.assign(document.createElement('div'), { style: 'position:fixed;visibility:hidden;overflow:scroll;width:100px;height:100px' })
    document.body.append(probe)
    const width = probe.offsetWidth - probe.clientWidth
    probe.remove()
    return width
  })
  return Math.max(environmentDefault / 2, S_205)
}

// Spec: U-21, IMPS-2084
/** @purity semi-pure-mutable */
async function verticalTrackWidth(page: Page): Promise<number> {
  return page.evaluate(() => {
    const widths = [...document.querySelectorAll('[data-role="Scrollbars"]')].map((one) => one.getBoundingClientRect())
    return widths.find((one) => one.height > one.width)?.width ?? Number.NaN
  })
}

test.describe('SCN-136 / IMPS-2084 -- the Scrollbars thickness follows the environment default', () => {
  test('a thicker environment scrollbar after startup gives the thickness a page opened with it gives', async () => {
    const page = await opened()
    const startWidth = await verticalTrackWidth(page)
    expect(Math.abs(startWidth - (await thicknessOpenedNow(page)))).toBeLessThan(SUBPIXEL)

    // Step: the environment's scrollbar thickens while the document stays open
    const thick = await page.addStyleTag({ content: THICK_BAR_STYLE })
    const thickWidth = await thicknessOpenedNow(page)
    expect(Math.abs(thickWidth - startWidth)).toBeGreaterThan(SUBPIXEL)
    await expect.poll(async () => Math.abs((await verticalTrackWidth(page)) - thickWidth)).toBeLessThan(SUBPIXEL)

    // Step: and thins back
    await thick.evaluate((one) => (one as Element).remove())
    await expect.poll(async () => Math.abs((await verticalTrackWidth(page)) - startWidth)).toBeLessThan(SUBPIXEL)
    await page.close()
  })
})
