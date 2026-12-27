// File: t-431-the-press-order-holds-on-the-drawing-only.test: Table T-431 (FR-016) spec-only cases on the shipped build: the T-023a order (here PTD-1, the Ctrl drag pan) applies on the schedule drawing only.

import { expect, test, type Page } from '@playwright/test'

import { VIEWPORT, elementBox, figureBox } from '../use-case/uc-harness'
import { documentWithTask, opened, pull } from './manual-scenarios-stage'

test.use({ viewport: VIEWPORT })
test.setTimeout(180_000)

/** @purity non-pure */
async function firstTickX(page: Page): Promise<{ name: string; x: number }> {
  return page.evaluate(() => {
    const tick = document.querySelector('[data-figure*="-tick-"]')
    return { name: tick?.getAttribute('data-figure') ?? '', x: tick?.getBoundingClientRect().x ?? NaN }
  })
}

/** @purity non-pure */
async function ctrlPull(page: Page, from: { x: number; y: number }, dx: number): Promise<void> {
  await page.keyboard.down('Control')
  await pull(page, from, { x: from.x + dx, y: from.y })
  await page.keyboard.up('Control')
}

// Spec: IMPS-1491
test('IMPS-1491: a Ctrl drag pans on the Task Group Lanes but not on the Time Ruler or the Task Group Panel', async ({ page }) => {
  await opened(page)
  const uid = await documentWithTask(page, 'Basic design')
  const plan = (await figureBox(page, `task-${uid}-plan`))!
  const first = await firstTickX(page)
  await ctrlPull(page, { x: plan.x + plan.w + 300, y: plan.y + 300 }, 200)
  const before = await firstTickX(page)
  expect(before, 'premise: the same drag on the Task Group Lanes pans').not.toEqual(first)
  const ruler = (await figureBox(page, 'ruler-ground'))!
  const panel = (await elementBox(page, '[data-role="Task Group Panel"]'))!
  await ctrlPull(page, { x: ruler.x + 600, y: ruler.y + ruler.h / 2 }, 200)
  await ctrlPull(page, { x: panel.x + panel.w / 2, y: panel.y + 400 }, 100)
  expect(await firstTickX(page), 'neither the Time Ruler nor the Task Group Panel pans').toEqual(before)
})
