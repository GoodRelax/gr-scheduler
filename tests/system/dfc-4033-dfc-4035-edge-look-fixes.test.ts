// File: dfc-4033-dfc-4035-edge-look-fixes.test: DFC-4033 and DFC-4035 on the shipped build: a chosen entrance keeps its fill on hover; Esc takes a closed window's hint away.

import { expect, test, type Page } from '@playwright/test'

import { VIEWPORT, launch, nextPaint, settle } from '../use-case/uc-harness'

test.use({ viewport: VIEWPORT })
test.setTimeout(120_000)

const SEARCH_WINDOW = '[data-role="Search Window"]'
const REPORT_WINDOW = '[data-role="Delay Diagnosis Report"]'
const HINTS = '[data-role="Tooltip"] [data-anchor]'
// Why: longer than any hint wait of table T-212 (S-124, S-439) and than a frame, so a hint that stays has stayed.
const HINT_GONE_MS = 3_000

interface EntryLook {
  readonly ground: string
  readonly ink: string
}

/** @purity semi-pure-mutable */
async function lookOf(page: Page, selector: string): Promise<EntryLook> {
  return page.evaluate((one: string) => {
    const entry = document.querySelector(one)
    if (entry === null) throw new Error(`no ${one} is drawn`)
    const style = getComputedStyle(entry)
    return { ground: style.backgroundColor, ink: style.color }
  }, selector)
}

/** @purity non-pure */
async function pointAt(page: Page, selector: string): Promise<void> {
  const box = await page.locator(selector).boundingBox()
  expect(box, `premise: ${selector} is drawn`).not.toBeNull()
  if (box === null) return
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await nextPaint(page)
}

/** @purity non-pure */
async function openSearchWindow(page: Page): Promise<void> {
  await page.mouse.move(VIEWPORT.width / 2, 14)
  await page.click('[data-icon="IC-117"]')
  await page.waitForSelector(SEARCH_WINDOW)
  await settle(page)
}

// Spec: EN-6, IMPS-1117, IMPS-1118, SV-3, RW-11
test('DFC-4033: the chosen table entrance keeps its fill and its knocked-out glyph under the pointer', async ({ page }) => {
  await launch(page)
  await openSearchWindow(page)
  const searchChosen = `${SEARCH_WINDOW} [data-icon="IC-118"]`
  const searchAtRest = await lookOf(page, searchChosen)
  expect(searchAtRest.ground, 'premise: the shown table entrance is filled (EN-6), not the panel ground').not.toBe(searchAtRest.ink)
  await pointAt(page, searchChosen)
  expect(await lookOf(page, searchChosen), 'the Search Window entrance of the shown table').toEqual(searchAtRest)

  await page.mouse.move(VIEWPORT.width / 2, 14)
  await page.click('[data-icon="IC-107"]')
  await page.waitForSelector(`${REPORT_WINDOW} [data-icon="IC-154"]`)
  await settle(page)
  const reportChosen = `${REPORT_WINDOW} [data-icon="IC-154"]`
  const reportAtRest = await lookOf(page, reportChosen)
  await pointAt(page, reportChosen)
  expect(await lookOf(page, reportChosen), 'the report window entrance of the shown table').toEqual(reportAtRest)
})

// Spec: IN-3, SV-14, EZ-2
test('DFC-4035: closing the Search Window with Esc takes the hint of its entrance away while the pointer stays', async ({ page }) => {
  await launch(page)
  await openSearchWindow(page)
  const entrance = `${SEARCH_WINDOW} [data-icon="IC-127"]`
  await pointAt(page, entrance)
  await expect.poll(() => page.locator(HINTS).count(), { timeout: 10_000 }).toBe(1)
  // Why: the first Esc may be spent by the word field's own rung (SV-14, CR-874); the next reaches the window.
  for (let at = 0; at < 2 && (await page.locator(SEARCH_WINDOW).count()) > 0; at++) {
    await page.keyboard.press('Escape')
    await settle(page)
  }
  expect(await page.locator(SEARCH_WINDOW).count(), 'premise: Esc closed the Search Window').toBe(0)
  await expect.poll(() => page.locator(HINTS).count(), { timeout: HINT_GONE_MS }).toBe(0)
})
