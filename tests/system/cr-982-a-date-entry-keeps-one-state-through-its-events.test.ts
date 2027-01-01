// File: cr-982-a-date-entry-keeps-one-state-through-its-events.test: CR-982 on the shipped build: SCN-877 to SCN-880 -- a date of a table window emptied, taken back, undone, closed under, and typed in the Japanese order (IN-4, IN-6, FM-8, SV-7).

import { expect, test, type Browser, type Page } from '@playwright/test'
import { pressEntrance, settle } from './cr-570-tree-state-stage'
import {
  FIX_DATE, OVERWRITE_AND_FIX, REPORT, SINCE, TYPED, TYPED_DAY,
  actualStart, emptyByParts, openBound, openFixDate, pressKey, reportOpened, typeWhole,
} from './cr-982-stage'
import { CLEARING_UP_MS, launchReferenceBrowser } from './live-app'

const CLOSE = `${REPORT} [data-icon="IC-52"]`
const ROWS = `${REPORT} tbody tr`
const TASKS = 4

// Why: the browser's own language orders the parts of a date: month first in English, year first in Japanese.
const ORDERS = [['en', TYPED], ['ja', '20270602']] as const

// Why: a 0 typed into an empty entry is no value yet, and the browser still answers that the entry is empty.
const DAYS_FROM_ZERO = [['en', '01152027', '2027-01-15'], ['en', '01022027', '2027-01-02'], ['en-GB', '02062027', '2027-06-02']] as const

const browsers = new Map<string, Browser>()

test.beforeAll(async () => {
  for (const language of ['en', 'en-GB', 'ja'] as const) browsers.set(language, await launchReferenceBrowser(language))
})

test.afterAll(async () => {
  test.setTimeout(CLEARING_UP_MS)
  for (const browser of browsers.values()) await browser.close()
})

/** @purity non-pure */
async function inStage(language: string, rows: number, steps: (page: Page) => Promise<void>): Promise<void> {
  const { page, close } = await reportOpened(browsers.get(language) ?? null, rows)
  try {
    await steps(page)
  } finally {
    await close()
  }
}

// Spec: IN-6, IMPS-664
for (const [language, digits] of ORDERS) {
  for (const isTicked of [false, true]) {
    test(`SCN-877 UC-015: a fix date emptied and typed anew puts the new day into the schedule (${language}, ${isTicked ? 'ticked' : 'unticked'})`, async () => {
      await inStage(language, 1, async (page) => {
        await openFixDate(page)
        if (isTicked) {
          await typeWhole(page, digits)
          await pressKey(page, 'Enter')
          await page.locator(FIX_DATE).first().click({ position: { x: 12, y: 8 } })
        }
        await emptyByParts(page)
        await typeWhole(page, digits)
        await pressKey(page, 'Enter')
        expect(await page.locator(FIX_DATE).first().inputValue()).toBe(TYPED_DAY)
        expect(await pressEntrance(page, OVERWRITE_AND_FIX)).toBe(true)
        await expect.poll(() => actualStart(page)).toBe(TYPED_DAY)
      })
    })
  }

  // Spec: SV-7, S-119, S-120
  test(`SCN-880 UC-015: eight digits typed straight on are the day of a bound, and take the place of the day that stood (${language})`, async () => {
    await inStage(language, TASKS, async (page) => {
      await openBound(page)
      for (const typed of [digits, digits.replace('2027', '2026')]) {
        await page.locator(SINCE).first().click({ position: { x: 12, y: 8 } })
        await typeWhole(page, typed)
        await pressKey(page, 'Enter')
        expect(await page.locator(SINCE).first().inputValue()).toBe(typed === digits ? TYPED_DAY : TYPED_DAY.replace('2027', '2026'))
      }
    })
  })
}

// Spec: IN-6, SV-7
for (const [language, digits, day] of DAYS_FROM_ZERO) {
  test(`SCN-880 UC-015: a day whose digits begin with 0 is taken whole by an empty bound (${language}, ${digits})`, async () => {
    await inStage(language, TASKS, async (page) => {
      await openBound(page)
      await typeWhole(page, digits)
      await pressKey(page, 'Enter')
      expect(await page.locator(SINCE).first().inputValue()).toBe(day)
    })
  })
}

// Spec: IN-4, UN-20
for (const [name, between, isStanding] of [['taken by Enter stays', null, true], ['undone stays undone', 'Control+z', false]] as const) {
  test(`SCN-878 UC-015: Esc after a bound: the day ${name}`, async () => {
    await inStage('en', TASKS, async (page) => {
      const before = await page.locator(ROWS).count()
      await openBound(page)
      await typeWhole(page)
      await pressKey(page, 'Enter')
      if (between !== null) await pressKey(page, between)
      const taken = await page.locator(ROWS).count()
      expect(taken < before).toBe(isStanding)
      await pressKey(page, 'Escape')
      expect([await page.locator(SINCE).first().inputValue(), await page.locator(ROWS).count()]).toEqual([isStanding ? TYPED_DAY : '', taken])
    })
  })
}

/** @purity non-pure */
async function framesAskedByMoves(page: Page): Promise<number> {
  await page.evaluate(() => {
    const held = window as unknown as { asked: number }
    const ask = window.requestAnimationFrame.bind(window)
    held.asked = 0
    window.requestAnimationFrame = (run) => ((held.asked += 1), ask(run))
  })
  for (let step = 0; step < 20; step += 1) await page.mouse.move(1200 + step, 700)
  return page.evaluate(() => (window as unknown as { asked: number }).asked)
}

// Spec: IN-6, NFR-010
test('SCN-879 UC-015: the report closed right after a day is typed leaves nothing that asks for a frame', async () => {
  await inStage('en', 1, async (page) => {
    await openFixDate(page)
    await typeWhole(page)
    await page.locator(CLOSE).first().click()
    await settle(page)
    expect(await page.locator(CLOSE).count()).toBe(0)
    await page.mouse.move(1199, 700)
    await settle(page)
    expect(await framesAskedByMoves(page)).toBe(0)
  })
})
