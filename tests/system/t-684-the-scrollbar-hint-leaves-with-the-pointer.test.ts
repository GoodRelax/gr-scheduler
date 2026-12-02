// Table T-684 (FR-037) spec-only case on the shipped build: the faster-way hint stands only while the pointer is on a scrollbar.

import { expect, test, type Page } from '@playwright/test'

import { VIEWPORT, elementBox, launch } from '../use-case/uc-harness'

test.use({ viewport: VIEWPORT })
test.setTimeout(120_000)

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
  // Why: a resting pointer elsewhere is given longer than any hint wait, so a hint shown all the time would be standing.
  await page.waitForTimeout(1500)
  expect(await scrollbarHints(page), 'the hint is not shown all the time').toBe(0)
  await page.mouse.move(bar.x + bar.w / 2, bar.y + bar.h / 2)
  await expect.poll(() => scrollbarHints(page), { timeout: 10_000 }).toBe(1)
  await page.mouse.move(lanes.x, lanes.y)
  await expect.poll(() => scrollbarHints(page), { timeout: 10_000 }).toBe(0)
})
