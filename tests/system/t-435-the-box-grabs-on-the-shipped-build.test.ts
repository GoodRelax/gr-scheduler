// File: t-435-the-box-grabs-on-the-shipped-build.test: Table T-435 (FR-016) spec-only cases on the shipped build: the grab points of a highlight box and the leader tip of a comment box.

import { expect, test, type Page } from '@playwright/test'

import { specTable } from '../contract/spec-table'

import { VIEWPORT, figureBox, press, readDocument, settle, type Box } from '../use-case/uc-harness'
import { applied, documentWithTask, opened, pull, topGroupId, type Point } from './manual-scenarios-stage'

test.use({ viewport: VIEWPORT })
test.setTimeout(180_000)

// Spec: S-373
const S_373 = Number(/\d+/.exec(specTable('T-206').rows.find((one) => one.id === 'S-373')?.cells[1] ?? '')?.[0] ?? 'NaN')

const FIRST = 'ab000000-0000-4000-8000-000000000001'
const SECOND = 'ab000000-0000-4000-8000-000000000002'
const NOTE = 'cc000000-0000-4000-8000-000000000001'
const LOWER = 'dd000000-0000-4000-8000-000000000001'

// Why: a long task (Dec 7..18) with a comment box tip on its bar, and a second task group below it holding two highlight boxes (Dec 21..24, Dec 28..31); 30 px a day.
/** @purity non-pure */
async function scene(page: Page): Promise<{ long: number; group: string }> {
  await opened(page)
  const long = await documentWithTask(page, 'Basic design')
  const group = await topGroupId(page)
  await applied(page, [{ type: 'createTaskGroup', id: LOWER, name: 'Lower', siblingIndex: 1 }], 'a second task group')
  await applied(page, [{ type: 'createHighlightBox', highlightBoxId: FIRST, firstDay: '2026-12-21', lastDay: '2026-12-24', firstTaskGroupId: LOWER, lastTaskGroupId: LOWER }], 'the first box')
  await applied(page, [{ type: 'createHighlightBox', highlightBoxId: SECOND, firstDay: '2026-12-28', lastDay: '2026-12-31', firstTaskGroupId: LOWER, lastTaskGroupId: LOWER }], 'the second box')
  await applied(page, [{ type: 'createCommentBox', commentBoxId: NOTE, leaderTarget: { type: 'freePoint', dateTime: '2026-12-11T12:00:00', taskGroupId: group, taskGroupTopOffsetPercent: 50 } }], 'a comment box')
  await applied(page, [{ type: 'editDocumentSettings', set: { dayWidthPx: 30 } }], 'a day is 30 px wide')
  await page.evaluate((uid) => (window as any).grSchedulerAgentApi.focusTask(uid), long)
  // Why: IC-7 puts the Command Palette away, so it covers nothing on the right of the lanes.
  await press(page, 'IC-7')
  return { long, group }
}

/** @purity non-pure */
async function boxOf(page: Page, figure: string): Promise<Box> {
  const box = await figureBox(page, figure)
  expect(box, `premise: ${figure} is drawn`).not.toBeNull()
  return box!
}

/** @purity non-pure */
async function boxesOf(page: Page): Promise<Record<string, string>> {
  return Object.fromEntries(
    ((await readDocument(page)).scheduleData.highlightBoxes ?? []).map((one) => [String(one['id']), `${String(one['firstDay'])}..${String(one['lastDay'])}`]),
  )
}

/** @purity non-pure */
async function selectFrame(page: Page, id: string, shift = false): Promise<void> {
  const frame = await boxOf(page, `box-${id}`)
  if (shift) await page.keyboard.down('Shift')
  await page.mouse.click(frame.x, frame.y + frame.h / 2)
  if (shift) await page.keyboard.up('Shift')
  await settle(page)
}

/** @purity non-pure */
async function grabSquares(page: Page, id: string): Promise<Box[]> {
  return page.evaluate((id) => {
    return [...document.querySelectorAll(`[data-figure^="box-${id}-grab"]`)].map((one) => {
      const r = one.getBoundingClientRect()
      return { x: r.x, y: r.y, w: r.width, h: r.height }
    })
  }, id)
}

const rightBottomOf = (box: Box): Point => ({ x: box.x + box.w, y: box.y + box.h })

// Spec: IMPS-1551
test('IMPS-1551: a comment box tip standing on a bar answers with the same reach and moves, not the bar', async ({ page }) => {
  const { long } = await scene(page)
  const plan = await boxOf(page, `task-${long}-plan`)
  const leader = await boxOf(page, `comment-${NOTE}-leader`)
  const tip = { x: leader.x, y: leader.y + leader.h }
  expect(tip.x > plan.x && tip.x < plan.x + plan.w && tip.y > plan.y && tip.y < plan.y + plan.h, 'premise: the tip stands on the bar').toBe(true)
  const start = (await readDocument(page)).scheduleData.tasks.find((one) => Number(one['uid']) === long)!['start']
  const target = JSON.stringify(((await readDocument(page)).scheduleData.commentBoxes ?? [])[0]?.['leaderTarget'])
  await pull(page, { x: tip.x + 4, y: tip.y - 3 }, { x: tip.x + 94, y: tip.y - 3 })
  const after = await readDocument(page)
  expect({
    taskStart: after.scheduleData.tasks.find((one) => Number(one['uid']) === long)!['start'],
    tipMoved: JSON.stringify((after.scheduleData.commentBoxes ?? [])[0]?.['leaderTarget']) !== target,
  }).toEqual({ taskStart: start, tipMoved: true })
})

// Spec: IMPS-1564
test('IMPS-1564: the grab points are drawn at S-372 and answer within S-230 at every zoom and display scale', async ({ page }) => {
  const { long } = await scene(page)
  const sizes: string[] = []
  // Why: Agent API 2.0.0 moves the vertical ratio by verticalZoomTo (CM-119), sent alone in its batch, not by editDocumentSettings.
  for (const { verticalRatio, ...set } of [{ dayWidthPx: 30, displayScaleRatio: 1 }, { dayWidthPx: 60, displayScaleRatio: 1, verticalRatio: 2 }, { dayWidthPx: 30, displayScaleRatio: 2 }]) {
    await applied(page, [{ type: 'editDocumentSettings', set }], 'the zoom changes')
    if (verticalRatio !== undefined) await applied(page, [{ type: 'verticalZoomTo', targetRatio: verticalRatio }], 'the vertical zoom changes')
    await page.evaluate((uid) => (window as any).grSchedulerAgentApi.focusTask(uid), long)
    await settle(page)
    await selectFrame(page, FIRST)
    sizes.push([...new Set((await grabSquares(page, FIRST)).map((one) => `${Math.round(one.w)}x${Math.round(one.h)}`))].join(' '))
    const corner = await boxOf(page, `box-${FIRST}`)
    const days = (await boxesOf(page))[FIRST]
    await pull(page, { x: corner.x - 5, y: corner.y - 5 }, { x: corner.x - 5 - 90 * set.displayScaleRatio, y: corner.y - 5 })
    expect((await boxesOf(page))[FIRST], `a press 5 px off the corner grabs it at ${JSON.stringify(set)}; ${JSON.stringify({ corner, squares: await grabSquares(page, FIRST) })}`).not.toBe(days)
  }
  expect(sizes.every((one) => one === sizes[0]) && sizes[0] !== '', sizes.join(' | ')).toBe(true)
})

// Spec: IMPS-1568
test('IMPS-1568: the grab points lie on top of the SL-8 dashed frame, which still runs round the box', async ({ page }) => {
  await scene(page)
  await selectFrame(page, FIRST)
  const frame = await boxOf(page, `box-${FIRST}`)
  const found = await page.evaluate((id) => {
    const dashed = [...document.querySelectorAll('[data-figure]')].filter((one) => (one.getAttribute('stroke-dasharray') ?? 'none') !== 'none')
    const squares = [...document.querySelectorAll(`[data-figure^="box-${id}-grab"]`)]
    const top = squares.map((one) => {
      const r = one.getBoundingClientRect()
      const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
      return hit === one ? true : `${one.getAttribute('data-figure')} under ${hit?.getAttribute('data-figure') ?? hit?.tagName}`
    })
    return { dashed: dashed.map((one) => { const r = one.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height } }), top }
  }, FIRST)
  // Why: HB-10 / HB-11 drop the middle points of a side shorter than S-373; this box is one band high.
  const sides = (frame.h >= S_373 ? 2 : 0) + (frame.w >= S_373 ? 2 : 0)
  expect(found.top.length, 'premise: the corners and the middle points HB-10 / HB-11 keep').toBe(4 + sides)
  expect(found.top.filter((one) => one !== true), 'each grab point is on top').toEqual([])
  const encloses = found.dashed.some((one) => one.x <= frame.x && one.y <= frame.y && one.x + one.w >= frame.x + frame.w && one.y + one.h >= frame.y + frame.h)
  expect(encloses, 'an SL-8 dashed frame runs round the box').toBe(true)
})

/** @purity non-pure */
async function chooseBoth(page: Page): Promise<void> {
  await selectFrame(page, FIRST)
  await selectFrame(page, SECOND, true)
  const chosen = await page.evaluate(() => (window as any).grSchedulerAgentApi.readSelection().selectedItems.length)
  expect(chosen, 'premise: Shift chose both boxes').toBe(2)
}

// Spec: IMPS-1570
test('IMPS-1570: with two boxes chosen, a grab point changes its own box only', async ({ page }) => {
  await scene(page)
  await chooseBoth(page)
  const before = await boxesOf(page)
  const corner = rightBottomOf(await boxOf(page, `box-${FIRST}`))
  await pull(page, { x: corner.x, y: corner.y }, { x: corner.x + 60, y: corner.y })
  const resized = await boxesOf(page)
  expect({ first: resized[FIRST] !== before[FIRST], second: resized[SECOND] }).toEqual({ first: true, second: before[SECOND] })
})

// Spec: IMPS-1571
test('IMPS-1571: one undo takes back one whole release of a grab point', async ({ page }) => {
  await scene(page)
  await selectFrame(page, FIRST)
  const before = await boxesOf(page)
  const corner = rightBottomOf(await boxOf(page, `box-${FIRST}`))
  await pull(page, corner, { x: corner.x + 90, y: corner.y }, 12)
  expect((await boxesOf(page))[FIRST], 'premise: the release resized the box').not.toBe(before[FIRST])
  await page.keyboard.press('Control+z')
  await settle(page)
  expect(await boxesOf(page)).toEqual(before)
})
