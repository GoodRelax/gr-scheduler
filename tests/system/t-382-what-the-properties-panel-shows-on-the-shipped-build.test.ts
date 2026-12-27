// File: t-382-what-the-properties-panel-shows-on-the-shipped-build.test: FR-072 table T-382 on the shipped build: the pressed state of the settings entrance, the field gaps and the folding groups, read from the spec alone.

import { expect, test, type Browser, type Page } from '@playwright/test'
import { CLEARING_UP_MS, launchReferenceBrowser } from './live-app'
import { pressEntrance, settle } from './cr-570-tree-state-stage'
import { OPEN_SETTINGS, PROPERTIES, openSample, openTaskPanel } from './t-383-stage'

let browser: Browser | null = null

test.beforeAll(async () => {
  browser = await launchReferenceBrowser()
})

test.afterAll(async () => {
  test.setTimeout(CLEARING_UP_MS)
  await browser?.close()
})

const need = (): Browser => {
  if (browser === null) throw new Error('no browser')
  return browser
}

/** @purity semi-pure-mutable */
async function settingsPressed(page: Page): Promise<string | null> {
  return page.evaluate((icon: string) => document.querySelector(`[data-icon="${icon}"]`)?.getAttribute('data-pressed') ?? null, OPEN_SETTINGS)
}

/** @purity semi-pure-mutable */
async function selectionCount(page: Page): Promise<number> {
  return page.evaluate(() => {
    const api = (window as unknown as { grSchedulerAgentApi: { readSelection(): unknown } }).grSchedulerAgentApi
    const held = api.readSelection() as Record<string, unknown>
    return Object.values(held).reduce<number>((sum, one) => sum + (Array.isArray(one) ? one.length : 0), 0)
  })
}

// Why: a press on the bare ground of a task group lane drops the selection; the pressed state is read before and after.
/** @purity non-pure */
async function dropTheSelection(page: Page): Promise<void> {
  const spot = await page.evaluate(() => {
    for (const band of Array.from(document.querySelectorAll('[data-role="Schedule Canvas"] svg rect[data-figure$="-band"]')).reverse()) {
      const box = band.getBoundingClientRect()
      const y = box.top + box.height / 2
      for (let x = box.right - 60; x > box.left; x -= 25) {
        if (y > window.innerHeight - 40) break
        if (document.elementFromPoint(x, y) === band) return { x, y }
      }
    }
    return null
  })
  expect(spot, 'premise: some bare ground is on the screen').not.toBeNull()
  if (spot === null) return
  await page.mouse.click(spot.x, spot.y)
  await settle(page)
}

/** @purity semi-pure-mutable */
async function fieldGaps(page: Page): Promise<number[]> {
  return page.evaluate((panel: string) => {
    const rows = Array.from(document.querySelectorAll(`${panel} [data-field-row][data-editable]`))
    const gaps: number[] = []
    for (const row of rows) {
      const next = row.nextElementSibling
      if (next === null || !next.matches('[data-field-row][data-editable]')) continue
      gaps.push(Math.round((next.getBoundingClientRect().top - row.getBoundingClientRect().bottom) * 100) / 100)
    }
    return gaps
  }, PROPERTIES)
}

test.describe('T-382 what the Properties Panel shows', () => {
  test.setTimeout(180_000)

  // Spec: IMPS-103
  test('IMPS-103 the pressed state says settings or selection, and a dropped selection does not change it', async () => {
    const stage = await openSample(need())
    try {
      await openTaskPanel(stage.page)
      expect(await settingsPressed(stage.page), 'the selection is shown: not pressed').toBe('false')
      expect(await selectionCount(stage.page), 'premise: a task is selected').toBeGreaterThan(0)
      await dropTheSelection(stage.page)
      expect(await selectionCount(stage.page), 'premise: the selection is dropped').toBe(0)
      expect(await settingsPressed(stage.page), 'still not pressed after the selection is dropped').toBe('false')
      await openTaskPanel(stage.page)
      expect(await pressEntrance(stage.page, OPEN_SETTINGS), 'IC-17 is on the screen').toBe(true)
      expect(await settingsPressed(stage.page), 'the settings are shown: pressed').toBe('true')
      await dropTheSelection(stage.page)
      expect(await stage.page.$(`${PROPERTIES}[data-showing="documentSettings"]`), 'premise: the settings are still shown').not.toBeNull()
      expect(await settingsPressed(stage.page), 'still pressed after the selection is dropped').toBe('true')
    } finally {
      await stage.close()
    }
  })

  // Spec: IMPS-105
  test('IMPS-105 the gap between settings fields equals the gap between item rows', async () => {
    const stage = await openSample(need())
    try {
      await openTaskPanel(stage.page)
      const items = await fieldGaps(stage.page)
      expect(await pressEntrance(stage.page, OPEN_SETTINGS), 'IC-17 is on the screen').toBe(true)
      await stage.page.waitForSelector(`${PROPERTIES}[data-showing="documentSettings"]`)
      const settings = await fieldGaps(stage.page)
      expect(items.length, 'premise: item rows follow each other').toBeGreaterThan(3)
      expect(settings.length, 'premise: settings fields follow each other').toBeGreaterThan(3)
      const gap = items[0] ?? NaN
      for (const one of items) expect(one, 'premise: one item gap').toBeCloseTo(gap, 1)
      for (const one of settings) expect(one, 'the settings gap is the item gap').toBeCloseTo(gap, 1)
    } finally {
      await stage.close()
    }
  })

  // Spec: IMPS-109
  test('IMPS-109 pressing a group heading folds the group', async () => {
    const stage = await openSample(need())
    try {
      expect(await pressEntrance(stage.page, OPEN_SETTINGS), 'IC-17 is on the screen').toBe(true)
      const groups = await stage.page.$$eval(`${PROPERTIES} details[data-read-only-group]`, (all) => all.map((one) => one.getAttribute('data-read-only-group') ?? ''))
      expect(groups.length, 'premise: the read-only groups are drawn').toBeGreaterThan(0)
      for (const group of groups) {
        const heading = stage.page.locator(`${PROPERTIES} details[data-read-only-group="${group}"] > summary`)
        await heading.scrollIntoViewIfNeeded()
        expect(await heading.evaluate((one) => (one.parentElement as HTMLDetailsElement).open), `premise: ${group} starts open`).toBe(true)
        await heading.click()
        await settle(stage.page)
        expect(await heading.evaluate((one) => (one.parentElement as HTMLDetailsElement).open), `${group} is folded`).toBe(false)
      }
    } finally {
      await stage.close()
    }
  })
})
