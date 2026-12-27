// File: t-684-the-scrollbar-hint-leaves-with-the-pointer.test: Table T-684 (FR-037) spec-only case on the shipped build: the faster-way hint stands only while the pointer is on a scrollbar.

import { expect, test, type Page } from '@playwright/test'

import { bare, specTable } from '../contract/spec-table'
import { VIEWPORT, elementBox, launch } from '../use-case/uc-harness'
import { rowOf } from './sws-case'

test.use({ viewport: VIEWPORT })
test.setTimeout(120_000)

// Spec: S-124, S-439
const hintWaitMs = (id: string): number => Number(/\d+/.exec(bare(rowOf(specTable('T-212'), id).by['\u5024'] ?? ''))?.[0] ?? '')
const LONGEST_HINT_WAIT_MS = Math.max(hintWaitMs('S-124'), hintWaitMs('S-439'))
const HINT_ALLOWANCE_MS = 1_000

/** @purity non-pure */
async function scrollbarHints(page: Page): Promise<number> {
  return page.locator('[data-role="Tooltip"] [data-anchor^="scrollbar"]').count()
}

// Spec: IMPS-1182
test('IMPS-1182: the scrollbar hint is not standing before the pointer comes, and goes when the pointer leaves', async ({ page }) => {
  await launch(page)
  const bar = (await elementBox(page, '[data-role="Scrollbars"][data-axis="vertical"]'))!
  const lanes = { x: VIEWPORT.width / 2, y: VIEWPORT.height / 2 }
  await page.mouse.move(lanes.x, lanes.y)
  // Why: S-124 and S-439 (a resting pointer elsewhere is given longer than any hint wait) -- elapsed time is what
  // this case tests: a hint shown all the time would be standing by then.
  await page.waitForTimeout(LONGEST_HINT_WAIT_MS + HINT_ALLOWANCE_MS)
  expect(await scrollbarHints(page), 'the hint is not shown all the time').toBe(0)
  await page.mouse.move(bar.x + bar.w / 2, bar.y + bar.h / 2)
  await expect.poll(() => scrollbarHints(page), { timeout: 10_000 }).toBe(1)
  await page.mouse.move(lanes.x, lanes.y)
  await expect.poll(() => scrollbarHints(page), { timeout: 10_000 }).toBe(0)
})
