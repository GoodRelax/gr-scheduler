// File: t-434-the-grab-order-on-the-shipped-build.test: Table T-434 (FR-016) spec-only cases on the shipped build: which T-023d row answers a press where two of them overlap.

import { expect, test, type Page } from '@playwright/test'

import { bare, specTable } from '../contract/spec-table'
import { VIEWPORT, figureBox, nextPaint, press, readDocument, settle, type Box } from '../use-case/uc-harness'
import { rowOf } from './sws-case'
import { applied, documentWithTask, opened, pull, topGroupId, type Point } from './manual-scenarios-stage'

test.use({ viewport: VIEWPORT })
test.setTimeout(180_000)

const BOX = 'ab000000-0000-4000-8000-000000000001'

// Spec: S-439
const S_439_MS = Number(/\d+/.exec(bare(rowOf(specTable('T-212'), 'S-439').by['\u5024'] ?? ''))?.[0] ?? '')
const HINT_ALLOWANCE_MS = 1_000
// Spec: S-230
const S_230_PX = Number(/\d+/.exec(bare(rowOf(specTable('T-206'), 'S-230').by['\u65e2\u5b9a'] ?? ''))?.[0] ?? '')

interface Scene {
  readonly long: number
  readonly short: number
  readonly later: number
  readonly group: string
}

// Why: a long task (Dec 7..18) under a highlight box (Dec 9..12) and a deadline on Dec 11, off the box's top-edge midpoint grab (HB-11), and a one-day task (Dec 22) whose name runs to its right; 30 px a day.
/** @purity non-pure */
async function scene(page: Page, deadline = '2026-12-11T17:00:00'): Promise<Scene> {
  await opened(page)
  const long = await documentWithTask(page, 'Basic design')
  const group = await topGroupId(page)
  const made = await applied(page, [{ type: 'createTask', taskShape: 'rectangle', start: '2026-12-22T08:00:00', finish: '2026-12-22T17:00:00', taskGroupId: group }], 'a one-day task')
  const short = made.createdUids![0]!
  await applied(page, [{ type: 'editTask', taskUid: short, set: { name: 'Integration test' } }], 'the one-day task is named')
  const later = (await applied(page, [{ type: 'createTask', taskShape: 'rectangle', start: '2026-12-29T08:00:00', finish: '2026-12-31T17:00:00', taskGroupId: group }], 'a later task')).createdUids![0]!
  await applied(page, [{ type: 'editTask', taskUid: long, set: { deadline } }], 'the long task has a deadline')
  await applied(page, [{ type: 'createHighlightBox', highlightBoxId: BOX, firstDay: '2026-12-09', lastDay: '2026-12-12', firstTaskGroupId: group, lastTaskGroupId: group }], 'a highlight box')
  await applied(page, [{ type: 'editDocumentSettings', set: { dayWidthPx: 30 } }], 'a day is 30 px wide')
  await page.evaluate((uid) => (window as any).grSchedulerAgentApi.focusTask(uid), long)
  // Why: IC-7 puts the Command Palette away, so it covers nothing on the right of the lanes.
  await press(page, 'IC-7')
  return { long, short, later, group }
}

const centerOf = (box: Box): Point => ({ x: box.x + box.w / 2, y: box.y + box.h / 2 })

// Spec: HB-11, GR-14
const offTheTopMidpoint = (at: Point, frame: Box): boolean =>
  Math.abs(at.x - (frame.x + frame.w / 2)) > S_230_PX || Math.abs(at.y - frame.y) > S_230_PX

/** @purity non-pure */
async function boxOf(page: Page, figure: string): Promise<Box> {
  const box = await figureBox(page, figure)
  expect(box, `premise: ${figure} is drawn`).not.toBeNull()
  return box!
}

/** @purity non-pure */
async function taskOf(page: Page, uid: number): Promise<Record<string, any>> {
  return (await readDocument(page)).scheduleData.tasks.find((one) => Number(one['uid']) === uid)!
}

/** @purity non-pure */
async function boxDaysOf(page: Page): Promise<string> {
  const box = ((await readDocument(page)).scheduleData.highlightBoxes ?? []).find((one) => one['id'] === BOX)!
  return `${String(box['firstDay'])}..${String(box['lastDay'])}`
}

/** @purity non-pure */
async function linksOf(page: Page): Promise<number> {
  return (await readDocument(page)).scheduleData.tasks.reduce((sum, one) => sum + ((one['predecessorLinks'] as unknown[] | undefined)?.length ?? 0), 0)
}

/** @purity non-pure */
async function hintAnchors(page: Page): Promise<string[]> {
  return page.evaluate(() => [...document.querySelectorAll('[data-role="Tooltip"] [data-anchor]')].map((one) => one.getAttribute('data-anchor') ?? ''))
}

/** @purity non-pure */
async function restAt(page: Page, at: Point): Promise<string[]> {
  await page.mouse.move(at.x - 40, at.y + 200)
  await nextPaint(page)
  await page.mouse.move(at.x, at.y)
  // Why: EZ-6 (a task hint stands S-439 after the pointer stops) -- elapsed time is what this case tests: a hint
  // that comes ends the wait, and a place with no hint is read once S-439 and its allowance have passed.
  await page
    .waitForFunction(() => document.querySelector('[data-role="Tooltip"] [data-anchor]') !== null, undefined, { timeout: S_439_MS + HINT_ALLOWANCE_MS })
    .catch(() => undefined)
  return hintAnchors(page)
}

// Spec: IMPS-1520
test('IMPS-1520: on the highlight box frame over a task, GR-14 is listed before GR-23 and moves the box, not the task', async ({ page }) => {
  const { long } = await scene(page)
  const frame = await boxOf(page, `box-${BOX}`)
  const plan = await boxOf(page, `task-${long}-plan`)
  expect(frame.x > plan.x && frame.x < plan.x + plan.w, 'premise: the left frame line lies over the plan').toBe(true)
  const start = (await taskOf(page, long))['start']
  const days = await boxDaysOf(page)
  await pull(page, { x: frame.x, y: plan.y + plan.h / 2 }, { x: frame.x + 60, y: plan.y + plan.h / 2 })
  expect({ task: (await taskOf(page, long))['start'], boxMoved: (await boxDaysOf(page)) !== days }).toEqual({ task: start, boxMoved: true })
})

// Spec: IMPS-1523, IMPS-1524
test('IMPS-1523 / IMPS-1524: a press, a double press and a drag on the deadline mark or on a name label establish nothing', async ({ page }) => {
  const { long, short } = await scene(page, '2026-12-28T17:00:00')
  const mark = centerOf(await boxOf(page, `task-${long}-deadline`))
  const label = await boxOf(page, `task-${short}-label`)
  const shortPlan = await boxOf(page, `task-${short}-plan`)
  expect(label.x, 'premise: the one-day name runs to the right of its bar').toBeGreaterThan(shortPlan.x + shortPlan.w)
  const onLabel = { x: label.x + label.w - 4, y: label.y + label.h / 2 }
  const before = JSON.stringify((await readDocument(page)).scheduleData)
  for (const at of [mark, onLabel]) {
    await pull(page, at, { x: at.x + 90, y: at.y })
    await page.mouse.click(at.x, at.y)
    await settle(page)
    await page.mouse.dblclick(at.x, at.y)
    await settle(page)
    await page.keyboard.press('Escape')
    await page.keyboard.press('Escape')
    await settle(page)
  }
  expect(JSON.stringify((await readDocument(page)).scheduleData)).toBe(before)
})

// Spec: IMPS-1525
test('IMPS-1525: a drag that starts on the deadline mark over the bar reaches the bar below and moves the task', async ({ page }) => {
  const { long } = await scene(page)
  const mark = centerOf(await boxOf(page, `task-${long}-deadline`))
  const plan = await boxOf(page, `task-${long}-plan`)
  expect(mark.y > plan.y && mark.y < plan.y + plan.h, 'premise: the mark stands over the plan').toBe(true)
  expect(offTheTopMidpoint(mark, await boxOf(page, `box-${BOX}`)), 'premise: GR-14 has no grab point under the mark').toBe(true)
  const start = String((await taskOf(page, long))['start'])
  await pull(page, mark, { x: mark.x + 60, y: mark.y })
  expect(String((await taskOf(page, long))['start'])).not.toBe(start)
})

// Spec: IMPS-1526
test('IMPS-1526: a resting pointer gets the hint of the first T-023d row with a point there, and none when that row has no hint', async ({ page }) => {
  const { long } = await scene(page)
  const plan = await boxOf(page, `task-${long}-plan`)
  const frame = await boxOf(page, `box-${BOX}`)
  const onBar = await restAt(page, { x: plan.x + 20, y: plan.y + plan.h / 2 })
  expect(onBar.length, 'control: the bar alone gives its EZ-6 hint').toBe(1)
  const markCenter = centerOf(await boxOf(page, `task-${long}-deadline`))
  expect(offTheTopMidpoint(markCenter, frame), 'premise: GR-14 has no grab point under the mark').toBe(true)
  const onMark = await restAt(page, markCenter)
  expect(onMark.length, 'GR-26 comes before GR-23: one hint').toBe(1)
  expect(onMark[0], 'GR-26 answers with its own hint, not the bar hint').not.toBe(onBar[0])
  expect(await restAt(page, { x: frame.x, y: plan.y + plan.h / 2 }), 'GR-14 comes first and has no hint').toEqual([])
})

// Spec: IMPS-1528
test('IMPS-1528: with the dependency tool armed, a drag from a name label links that task', async ({ page }) => {
  const { long, short, later } = await scene(page)
  const longPlan = await boxOf(page, `task-${long}-plan`)
  const label = await boxOf(page, `task-${short}-label`)
  const target = await boxOf(page, `task-${later}-plan`)
  await press(page, 'IC-7')
  await press(page, 'IC-61')
  const links = await linksOf(page)
  await pull(page, { x: longPlan.x + longPlan.w - 20, y: longPlan.y + longPlan.h / 2 }, { x: target.x + 10, y: target.y + target.h / 2 })
  expect(await linksOf(page), 'control: a drag from a bar links').toBe(links + 1)
  await pull(page, { x: label.x + label.w - 4, y: label.y + label.h / 2 }, { x: target.x + 10, y: target.y + target.h / 2 })
  expect(await linksOf(page)).toBe(links + 2)
})

// Spec: IMPS-1529
test('IMPS-1529: with the dependency tool armed, a drag from a deadline mark on empty ground links nothing', async ({ page }) => {
  const { long, short } = await scene(page, '2026-12-28T17:00:00')
  const mark = centerOf(await boxOf(page, `task-${long}-deadline`))
  const target = await boxOf(page, `task-${short}-plan`)
  await press(page, 'IC-7')
  await press(page, 'IC-61')
  const links = await linksOf(page)
  await pull(page, mark, centerOf(target))
  expect(await linksOf(page)).toBe(links)
})
