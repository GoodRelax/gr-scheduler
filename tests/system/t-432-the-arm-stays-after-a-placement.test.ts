// File: t-432-the-arm-stays-after-a-placement.test: Table T-432 (FR-016) spec-only case on the shipped build: an armed shape stays armed after it has placed a task.

import { expect, test } from '@playwright/test'

import { VIEWPORT, figureBox, press, readDocument } from '../use-case/uc-harness'
import { documentWithTask, isArmed, opened, pull } from './manual-scenarios-stage'

test.use({ viewport: VIEWPORT })
test.setTimeout(180_000)

// Spec: IMPS-1497
test('IMPS-1497: with the rectangle armed, two drags on empty ground place two tasks and the arm still stands', async ({ page }) => {
  await opened(page)
  const uid = await documentWithTask(page, 'Basic design')
  const plan = (await figureBox(page, `task-${uid}-plan`))!
  await press(page, 'IC-23')
  expect(await isArmed(page, 'IC-23'), 'premise: IC-23 armed the rectangle').toBe(true)
  const count = async () => (await readDocument(page)).scheduleData.tasks.length
  const before = await count()
  for (const placed of [1, 2]) {
    // Why: left of the bar, in the same band, where nothing else is drawn: since CR-944 (OP-21) the 30 px day the stage
    // writes is drawn, so the bar is wide and the Command Palette covers the band 400 px right of it.
    const from = { x: plan.x - placed * 200 - 90, y: plan.y + plan.h / 2 }
    await pull(page, from, { x: from.x + 90, y: from.y })
    expect(await count(), `drag ${placed} placed a task`).toBe(before + placed)
    expect(await isArmed(page, 'IC-23'), `after drag ${placed} the arm stands`).toBe(true)
  }
})
