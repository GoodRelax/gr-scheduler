// File: t-433-a-plain-wheel-past-the-ends.test: Table T-433 (FR-016) spec-only case on the shipped build: where a plain wheel (MK-1) lands past the top and the bottom (OPQ-1, provisional).

import { expect, test, type Page } from '@playwright/test'

import { VIEWPORT, enableAgentApi, figureBox, launch, openByDrop, settle } from '../use-case/uc-harness'
import { rowIdOf, taskGroupsDocument } from './w3-t1-stage'

test.use({ viewport: VIEWPORT })
test.setTimeout(180_000)

/** @purity non-pure */
async function wheel(page: Page, notches: number, deltaY: number): Promise<void> {
  await page.mouse.move(VIEWPORT.width / 2, VIEWPORT.height / 2)
  for (let one = 0; one < notches; one += 1) await page.mouse.wheel(0, deltaY)
  await settle(page)
}

/** @purity non-pure */
async function firstBandTop(page: Page): Promise<number | null> {
  return (await figureBox(page, `task-group-${rowIdOf(0)}-band`))?.y ?? null
}

// Spec: IMPS-1504
test('IMPS-1504: past the top the view stops on the first task group; past the bottom further wheels leave the view where it is', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-03-01T09:00:00'))
  await launch(page)
  await enableAgentApi(page)
  await openByDrop(page, 't-433-rows.json', taskGroupsDocument({ rows: 80 }))
  const top = await firstBandTop(page)
  expect(top, 'premise: the document opens on its first task group').not.toBeNull()
  await wheel(page, 4, 300)
  expect(await firstBandTop(page), 'premise: the wheel moved the view down').not.toBe(top)
  await wheel(page, 30, -300)
  expect(await firstBandTop(page), 'past the top: the first task group stands at the top').toBe(top)
  await wheel(page, 120, 300)
  const bottom = await page.evaluate(() => [...document.querySelectorAll('[data-figure^="task-group-"][data-figure$="-band"]')].map((one) => one.getAttribute('data-figure')).join(' '))
  const lastY = (await figureBox(page, `task-group-${rowIdOf(79)}-band`))?.y ?? null
  expect(lastY, 'premise: the wheel reached the last task group').not.toBeNull()
  await wheel(page, 20, 300)
  expect((await figureBox(page, `task-group-${rowIdOf(79)}-band`))?.y ?? null, 'past the bottom: the view stays').toBe(lastY)
  expect(await page.evaluate(() => [...document.querySelectorAll('[data-figure^="task-group-"][data-figure$="-band"]')].map((one) => one.getAttribute('data-figure')).join(' '))).toBe(bottom)
})
