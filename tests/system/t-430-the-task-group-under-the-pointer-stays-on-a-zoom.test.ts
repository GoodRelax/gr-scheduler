// File: t-430-the-task-group-under-the-pointer-stays-on-a-zoom.test: Table T-430 (FR-016) spec-only case on the shipped build: a wheel zoom keeps the task group under the pointer on the vertical axis.

import { expect, test, type Page } from '@playwright/test'

import { VIEWPORT, bandAt, enableAgentApi, figureBox, launch, openByDrop, settle } from '../use-case/uc-harness'
import { rowIdOf, taskGroupsDocument } from './w3-t1-stage'

test.use({ viewport: VIEWPORT })
test.setTimeout(180_000)

/** @purity non-pure */
async function wheelHeld(page: Page, key: 'Control' | 'Alt', deltaY: number): Promise<void> {
  await page.keyboard.down(key)
  await page.mouse.wheel(0, deltaY)
  await page.keyboard.up(key)
  await settle(page)
}

// Spec: IMPS-1484
test('IMPS-1484: Ctrl + wheel and Alt + wheel keep the grabbed task group under the pointer', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-03-01T09:00:00'))
  await launch(page)
  await enableAgentApi(page)
  await openByDrop(page, 't-430-rows.json', taskGroupsDocument({ rows: 14 }))
  const held = rowIdOf(6)
  const band = (await figureBox(page, `task-group-${held}-band`))!
  const at = { x: band.x + 400, y: band.y + band.h * 0.7 }
  expect(await bandAt(page, at.y), 'premise: the pointer is over the held task group').toBe(held)
  await page.mouse.move(at.x, at.y)
  const seen: string[] = []
  for (const [key, deltaY] of [['Control', -100], ['Control', -100], ['Alt', -100], ['Alt', -100], ['Control', 100], ['Alt', 100]] as const) {
    await wheelHeld(page, key, deltaY)
    seen.push(`${key} ${deltaY}: ${await bandAt(page, at.y)}`)
  }
  expect(seen).toEqual(seen.map((one) => one.replace(/: .*$/, `: ${held}`)))
})
