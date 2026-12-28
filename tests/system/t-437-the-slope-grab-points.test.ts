// File: t-437-the-slope-grab-points.test: Table T-437 (FR-016) spec-only cases on the shipped build: a slope grab point has no drag threshold, and a release on its own day writes nothing.

import { expect, test, type Page } from '@playwright/test'

import { VIEWPORT, figureBox, readDocument, settle } from '../use-case/uc-harness'
import { applied, documentWithTask, opened } from './manual-scenarios-stage'

test.use({ viewport: VIEWPORT })
test.setTimeout(180_000)

/** @purity non-pure */
async function selectedFinishSlopeHandle(page: Page, uid: number): Promise<{ x: number; y: number }> {
  const plan = (await figureBox(page, `task-${uid}-plan`))!
  await page.mouse.click(plan.x + plan.w / 2, plan.y + plan.h / 2)
  await settle(page)
  const handles = await page.evaluate(
    (uid) =>
      [...document.querySelectorAll(`[data-figure="task-${uid}-slope-handle"]`)].map((one) => {
        const r = one.getBoundingClientRect()
        return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
      }),
    uid,
  )
  expect(handles.length, 'premise: the selected task shows its two slope grab points').toBe(2)
  // Why: GA-8 stands on the bottom edge of the plan (T-012a point 2), so the lower point is the finish-slope one.
  return handles.reduce((low, one) => (one.y > low.y ? one : low))
}

/** @purity non-pure */
async function finishSlopeOf(page: Page, uid: number): Promise<unknown> {
  return (await readDocument(page)).scheduleData.tasks.find((one) => Number(one['uid']) === uid)?.['grs']?.['finishSlopeElapsedMinutes']
}

/** @purity non-pure */
async function pressMoveRelease(page: Page, from: { x: number; y: number }, dx: number): Promise<void> {
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  for (let step = 1; step <= Math.abs(dx); step += 1) await page.mouse.move(from.x + Math.sign(dx) * step, from.y)
  await page.mouse.up()
  await settle(page)
}

// Spec: IMPS-1588
test('IMPS-1588: releasing an unset finish-slope point on the day it stood on writes no finish-slope', async ({ page }) => {
  await opened(page)
  const uid = await documentWithTask(page, 'Basic design')
  await applied(page, [{ type: 'editDocumentSettings', set: { dayWidthPx: 30 } }], 'a day is 30 px wide')
  await page.evaluate((uid) => (window as any).grSchedulerAgentApi.focusTask(uid), uid)
  await settle(page)
  expect(await finishSlopeOf(page, uid), 'premise: the finish-slope is unset').toBeUndefined()
  const handle = await selectedFinishSlopeHandle(page, uid)
  await pressMoveRelease(page, handle, 0)
  expect(await finishSlopeOf(page, uid), 'a press and release in place').toBeUndefined()
  await pressMoveRelease(page, await selectedFinishSlopeHandle(page, uid), -3)
  expect(await finishSlopeOf(page, uid), 'a release 3 px in, still on the same day').toBeUndefined()
  await pressMoveRelease(page, await selectedFinishSlopeHandle(page, uid), -60)
  expect(await finishSlopeOf(page, uid), 'control: the same grab pulled two days in writes 2880').toBe(2880)
})

// Spec: IMPS-1587
test('IMPS-1587: a finish-slope point pulled less than the S-208 distance still moves by the days it crossed', async ({ page }) => {
  await opened(page)
  const uid = await documentWithTask(page, 'Basic design')
  await applied(page, [{ type: 'editDocumentSettings', set: { dayWidthPx: 8 } }], 'a day is 8 px wide')
  await page.evaluate((uid) => (window as any).grSchedulerAgentApi.focusTask(uid), uid)
  await settle(page)
  expect(await finishSlopeOf(page, uid), 'premise: the finish-slope is unset').toBeUndefined()
  const handle = await selectedFinishSlopeHandle(page, uid)
  await pressMoveRelease(page, handle, -7)
  expect(await finishSlopeOf(page, uid), 'premise: 7 px, past S-208, at 8 px a day writes 1 day').toBe(1440)
  await pressMoveRelease(page, await selectedFinishSlopeHandle(page, uid), -5)
  // Why: 5 px more is 1.5 days in, which rounds to 2 days; a threshold of S-208 (6 px) would make it a press, and IMPS-1588 would keep 1440.
  expect(await finishSlopeOf(page, uid)).toBe(2880)
})

// Spec: IMPS-1585, IMPS-1586, SCN-201
test('SCN-201: with the time of day hidden, the finish-slope point of a 540 minute task goes from the limit to 0 and back', async ({ page }) => {
  await opened(page)
  const uid = await documentWithTask(page, 'Basic design')
  await applied(page, [
    { type: 'editDocumentSettings', set: { dayWidthPx: 300, isTimeOfDayVisible: false } },
    { type: 'editTask', taskUid: uid, set: { start: '2026-12-07T08:00:00', finish: '2026-12-07T17:00:00', grs: { finishSlopeElapsedMinutes: 540 } } },
  ], 'a 540 minute task whose finish-slope takes all of it')
  await page.evaluate((uid) => (window as any).grSchedulerAgentApi.focusTask(uid), uid)
  await settle(page)
  const { w } = (await figureBox(page, `task-${uid}-plan`))!
  await pressMoveRelease(page, await selectedFinishSlopeHandle(page, uid), 1)
  expect(await finishSlopeOf(page, uid), 'one pixel off the press keeps the length').toBe(540)
  await pressMoveRelease(page, await selectedFinishSlopeHandle(page, uid), Math.round(w))
  expect(await finishSlopeOf(page, uid), 'pulled to the right end').toBe(0)
  await pressMoveRelease(page, await selectedFinishSlopeHandle(page, uid), -Math.round(w))
  expect(await finishSlopeOf(page, uid), 'pulled back to the left end').toBe(540)
})
