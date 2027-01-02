// File: press-a3-chart-drag.test: Press (prebeta 2026-12): A3 ledger rows on dragging, pressing and choosing in the schedule drawing, pressed on the shipped build. Spec-only.
import { expect, test, type Page } from '@playwright/test'
import { specTable } from '../../contract/spec-table'
import { shownCursorAt } from '../live-app'
import { VIEWPORT, answerConfirmation, dayAxis, dayNumber, enableAgentApi, figureBox, launch, openByDrop, press, readDocument, settle, type Box } from '../../use-case/uc-harness'
import { grsJsonFileOf } from '../../fixtures/grs-json-file-document'

// Spec: S-584
const firstNumberOf = (table: string, id: string): number => Number((specTable(table).rows.find((one) => one.id === id)?.cells.find((cell) => /^[\d.]+$/.test(cell.trim().replace(/`/g, ''))) ?? 'NaN').replace(/`/g, ''))
const S_584 = firstNumberOf('T-201', 'S-584')

test.describe.configure({ mode: 'default' })

type Point = { x: number; y: number }
type Outcome = { isAccepted: boolean; refusal?: { reason: string }; createdUids?: number[] }

const LOWER = 'a3d00000-0000-4000-8000-000000000002'
const THIRD = 'a3d00000-0000-4000-8000-000000000003'
const BOX = 'a3d00000-0000-4000-8000-0000000000b1'
const NOTE = 'a3d00000-0000-4000-8000-0000000000c1'

let page: Page

const apply = (commands: unknown[]): Promise<Outcome> =>
  page.evaluate((commands) => {
    const api = (window as any).grSchedulerAgentApi
    return api.applyCommands({ expectedStamp: api.readStamp(), commands })
  }, commands)

const applied = async (commands: unknown[], what: string): Promise<Outcome> => {
  const outcome = await apply(commands)
  expect(outcome.isAccepted, `premise: ${what} (${JSON.stringify(outcome.refusal ?? null)})`).toBe(true)
  await settle(page)
  return outcome
}

const cursorAt = async (at: Point): Promise<string> => {
  await page.mouse.move(at.x, at.y)
  await frame()
  return shownCursorAt(page, at)
}
const frame = (): Promise<void> => page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))))

const boxOf = async (figure: string): Promise<Box> => {
  const box = await figureBox(page, figure)
  expect(box, `premise: ${figure} is drawn`).not.toBeNull()
  return box!
}

const pull = async (from: Point, to: Point, modifiers: Array<'Control' | 'Shift' | 'Alt'> = [], steps = 8): Promise<void> => {
  // Why: a press right after a click on the same spot is a double-click (MK-13), not the start of a drag.
  await page.waitForTimeout(700)
  for (const key of modifiers) await page.keyboard.down(key)
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  for (let i = 1; i <= steps; i += 1) await page.mouse.move(from.x + ((to.x - from.x) * i) / steps, from.y + ((to.y - from.y) * i) / steps)
  await frame()
  await page.mouse.up()
  for (const key of modifiers) await page.keyboard.up(key)
  await settle(page)
}

const click = async (at: Point, modifiers: Array<'Shift'> = []): Promise<void> => {
  for (const key of modifiers) await page.keyboard.down(key)
  await page.mouse.click(at.x, at.y)
  for (const key of modifiers) await page.keyboard.up(key)
  await settle(page)
}

const taskOf = async (uid: number): Promise<Record<string, any>> => (await readDocument(page)).scheduleData.tasks.find((t) => t['uid'] === uid) ?? {}
const selectionUids = (): Promise<string[]> => page.evaluate(() => (window as any).grSchedulerAgentApi.readSelection().selectedItems.map((one: { taskUid?: number; commentBoxId?: string; highlightBoxId?: string }) => String(one.taskUid ?? one.commentBoxId ?? one.highlightBoxId)))
const notifications = (): Promise<string> => page.evaluate(() => Array.from(document.querySelectorAll('[data-role="Notification Area"]')).map((one) => (one.textContent ?? '').trim()).join(' | '))
const isArmed = async (id: string): Promise<boolean> => (await page.getAttribute(`[data-icon="${id}"]`, 'data-armed')) === 'true'

// Why: every case starts from a new document with three task groups, 30 px a day, so no earlier press carries over.
const fresh = async (): Promise<string> => {
  await page.keyboard.press('Escape')
  await press(page, 'IC-98')
  if ((await page.locator('[data-role="Confirmation Message"]').count()) > 0) await answerConfirmation(page, 'proceed')
  let group = String((await readDocument(page)).scheduleData.taskGroups[0]?.['id'] ?? '')
  if (group === '') {
    group = 'a3d00000-0000-4000-8000-000000000001'
    await applied([{ type: 'createTaskGroup', id: group, name: 'Lane', siblingIndex: 0 }], 'a task group')
  }
  await applied([{ type: 'createTaskGroup', id: LOWER, name: 'Lower', siblingIndex: 1 }, { type: 'createTaskGroup', id: THIRD, name: 'Third', siblingIndex: 2 }], 'two more task groups')
  await applied([{ type: 'editDocumentSettings', set: { dayWidthPx: 30, scrollPosition: { type: 'fixed', leftEdgeDay: '2026-11-30', leftEdgeDayOffsetPercent: 0, topEdgeTaskGroupId: group, topEdgeTaskGroupOffsetPercent: 0 } } }], 'a day is 30 px wide')
  return group
}

const makeTask = async (group: string, start: string, finish: string, name: string): Promise<number> => {
  const uid = (await applied([{ type: 'createTask', taskShape: 'rectangle', start, finish, taskGroupId: group }], `task ${name}`)).createdUids![0]!
  await applied([{ type: 'editTask', taskUid: uid, set: { name } }], `task ${name} is named`)
  return uid
}

const focus = async (uid: number): Promise<void> => {
  await page.evaluate((uid) => (window as any).grSchedulerAgentApi.focusTask(uid), uid)
  await settle(page)
}

const bandBox = (group: string): Promise<Box> => boxOf(`task-group-${group}-band`)

// Why: a point of the bar body where the plan itself is topmost -- clear of its ends, its label and its marker.
// Spec: WM-15
// Why: the four points EDGE_CLEARANCE_PX off the point must lie on the plan too, so the point is clear of its outline:
// on a finish-slope's slanted side the stroke answers elementFromPoint, but a press there is not on the body (no grab).
// Trap: 80 % / 50 % of a 10-day task with a 4-day finish-slope lies on that side; the watermark covered it until WM-15.
const EDGE_CLEARANCE_PX = 3
const bodyPoint = async (uid: number): Promise<Point> => {
  const plan = await boxOf(`task-${uid}-plan`)
  const found = await page.evaluate(
    ({ uid, plan, clear }) => {
      const isPlan = (x: number, y: number): boolean => document.elementFromPoint(x, y)?.getAttribute('data-figure') === `task-${uid}-plan`
      // Why: a neighbour only has to lie on the plan, not on top -- the name label may cover it.
      const onPlan = (x: number, y: number): boolean => document.elementsFromPoint(x, y).some((one) => one.getAttribute('data-figure') === `task-${uid}-plan`)
      for (const share of [0.8, 0.7, 0.6, 0.9, 0.5, 0.4]) {
        for (const dy of [0.5, 0.3, 0.7]) {
          const x = plan.x + plan.w * share
          const y = plan.y + plan.h * dy
          if (isPlan(x, y) && onPlan(x - clear, y) && onPlan(x + clear, y) && onPlan(x, y - clear) && onPlan(x, y + clear)) return { x, y }
        }
      }
      return null
    },
    { uid, plan, clear: EDGE_CLEARANCE_PX },
  )
  expect(found, `premise: a point of task ${uid} body is uncovered`).not.toBeNull()
  return found!
}

const emptyPointIn = (band: Box, fromX: number): Promise<Point | null> =>
  page.evaluate(
    ({ band, fromX }) => {
      const isBand = (x: number, y: number): boolean => {
      const top = document.elementFromPoint(x, y)
      if (top === null || top.closest('[data-role="Schedule Canvas"]') === null) return false
      const figure = top.closest('[data-figure]')?.getAttribute('data-figure') ?? ''
      return figure === '' || /^task-group-.*-(band|rule)$/.test(figure)
    }
      for (let x = fromX; x < fromX + 600; x += 10) for (let y = band.y + 3; y < band.y + band.h - 3; y += 3) if (isBand(x, y) && isBand(x + 6, y) && isBand(x - 6, y)) return { x, y }
      return null
    },
    { band, fromX },
  )

test.beforeAll(async ({ browser }) => {
  test.setTimeout(120_000)
  page = await browser.newPage({ viewport: VIEWPORT })
  await launch(page)
  await enableAgentApi(page)
})
test.afterAll(async () => {
  await page.close()
})

// Spec: FR-043, DM-3, TC-6
test('DFC-624: a task drawn with the armed rectangle shows its faint dummy hold (opacity at most 0.4)', async () => {
  const group = await fresh()
  const anchor = await makeTask(group, '2026-12-01T08:00:00', '2026-12-02T17:00:00', 'Anchor')
  await focus(anchor)
  const lower = await bandBox(LOWER)
  const from = await emptyPointIn(lower, 700)
  expect(from, 'premise: empty ground in the second task group').not.toBeNull()
  const known = new Set((await readDocument(page)).scheduleData.tasks.map((t) => t['uid']))
  await press(page, 'IC-23')
  await pull(from!, { x: from!.x + 150, y: from!.y })
  await page.keyboard.type('Drawn')
  await page.keyboard.press('Enter')
  await page.keyboard.press('Escape')
  await settle(page)
  const made = (await readDocument(page)).scheduleData.tasks.find((t) => !known.has(t['uid']))
  expect(made, 'premise: the drag made a task').toBeDefined()
  const dummy = await page.evaluate((uid) => {
    const all = [...document.querySelectorAll(`[data-figure^="task-${uid}-dumm"]`)]
    return all.map((one) => {
      let opacity = 1
      for (let e: Element | null = one; e !== null && e.tagName.toLowerCase() !== 'svg'; e = e.parentElement) opacity *= Number(getComputedStyle(e).opacity)
      const own = (e: Element, name: string): number => Number(e.getAttribute(name) ?? getComputedStyle(e).getPropertyValue(name) ?? '1') || 1
      const r = one.getBoundingClientRect()
      return { figure: one.getAttribute('data-figure'), opacity, fillOpacity: own(one, 'fill-opacity'), strokeOpacity: own(one, 'stroke-opacity'), w: r.width, h: r.height }
    })
  }, made!['uid'])
  test.info().annotations.push({ type: 'measured', description: `made task ${String(made!['uid'])}: dummy figures ${JSON.stringify(dummy)}` })
  expect(dummy.length, 'the new task draws its dummy hold').toBeGreaterThan(0)
  const faint = dummy.some((d) => d.w > 0 && d.h > 0 && d.opacity * Math.max(d.fillOpacity, d.strokeOpacity) <= 0.4)
  expect(faint, 'the dummy is drawn faint (opacity at most 0.4)').toBe(true)
})

// Spec: FR-001, TC-10
test('DFC-626: with a milestone armed, a press on clear ground places the milestone at the pressed day', async () => {
  const group = await fresh()
  const anchor = await makeTask(group, '2026-12-01T08:00:00', '2026-12-02T17:00:00', 'Anchor')
  await focus(anchor)
  const axis = await dayAxis(page)
  const at = await emptyPointIn(await bandBox(LOWER), 1100)
  expect(at, 'premise: clear ground').not.toBeNull()
  const known = new Set((await readDocument(page)).scheduleData.tasks.map((t) => t['uid']))
  await press(page, 'IC-27')
  await click(at!)
  await page.keyboard.press('Enter')
  await page.keyboard.press('Escape')
  await settle(page)
  const made = (await readDocument(page)).scheduleData.tasks.find((t) => !known.has(t['uid']))
  const shape = made === undefined ? null : await figureBox(page, `task-${String(made['uid'])}-plan`)
  test.info().annotations.push({ type: 'measured', description: `pressed (${at!.x}, ${at!.y}) on day ${Math.floor(axis.dayOf(at!.x))}: made ${made === undefined ? 'nothing' : `milestone ${String(made['milestone'])} start ${String(made['start'])} (day ${dayNumber(String(made['start']))}), shape ${shape === null ? 'none' : `x ${shape.x.toFixed(1)} w ${shape.w.toFixed(1)} h ${shape.h.toFixed(1)}`}`}` })
  expect(made, 'a milestone is placed').toBeDefined()
  expect(made!['milestone']).toBe(true)
  expect(dayNumber(String(made!['start'])), 'on the pressed day').toBe(Math.floor(axis.dayOf(at!.x)))
  expect(shape, 'the milestone is drawn').not.toBeNull()
  expect(Math.abs(shape!.x + shape!.w / 2 - at!.x), 'drawn near the press').toBeLessThan(40)
})

// Spec: FR-109, LP-1, LP-2, S-584, TY-3, TY-6, GA-18
test('DFC-653: the marker of a started task stands where table T-273 puts it, and a press on its drawn shape takes the marker, not the plan', async () => {
  const group = await fresh()
  const uid = await makeTask(group, '2026-12-07T08:00:00', '2026-12-18T17:00:00', 'Running')
  await focus(uid)
  // Why: the task is set going as a user does -- its marker pulled right puts an actual (PE-8, GO-9).
  const first = await boxOf(`task-${uid}-marker`)
  await pull({ x: first.x + first.w * 0.75, y: first.y + first.h / 2 }, { x: first.x + first.w * 0.75 + 100, y: first.y + first.h / 2 }, [], 20)
  const actual = await boxOf(`task-${uid}-actual`)
  const marker = await boxOf(`task-${uid}-marker`)
  const label = await boxOf(`task-${uid}-label`)
  const ratio = Number((await readDocument(page)).documentSettings['displayScaleRatio'] ?? 1)
  const fits = label.x + label.w <= actual.x + actual.w
  const wanted = (fits ? actual.x : actual.x + actual.w) + S_584 * ratio
  const plan = await boxOf(`task-${uid}-plan`)
  const markerShape = await cursorAt({ x: marker.x + marker.w / 2, y: marker.y + marker.h / 2 })
  const bodyShape = await cursorAt(await bodyPoint(uid))
  const before = await taskOf(uid)
  await click({ x: marker.x + marker.w / 2, y: marker.y + marker.h / 2 })
  const after = await taskOf(uid)
  await page.keyboard.press('Control+z')
  await settle(page)
  test.info().annotations.push({ type: 'measured', description: `actual ${actual.x.toFixed(2)}..${(actual.x + actual.w).toFixed(2)}, label right ${(label.x + label.w).toFixed(2)} (${fits ? 'LP-1, inside' : 'LP-2, outside'}), marker left ${marker.x.toFixed(2)}, wanted ${wanted.toFixed(2)} (S-584 ${S_584} x ratio ${ratio}); plan ${plan.x.toFixed(1)}..${(plan.x + plan.w).toFixed(1)}; cursor over the marker ${markerShape.slice(0, 40)}, over the plan body ${bodyShape.slice(0, 40)}; press on the marker: plan ${String(before['start'])}..${String(before['finish'])} -> ${String(after['start'])}..${String(after['finish'])}, document ${JSON.stringify(after) === JSON.stringify(before) ? 'unchanged' : 'changed'}` })
  expect(Math.abs(marker.x - wanted), 'T-273: the marker stands S-584 from the edge of its row').toBeLessThan(0.75)
  expect(markerShape, 'the marker answers, not the plan body under it').not.toBe(bodyShape)
  expect(`${String(after['start'])}..${String(after['finish'])}`, 'the plan does not move').toBe(`${String(before['start'])}..${String(before['finish'])}`)
  expect(JSON.stringify(after), 'the press on the marker steps the progress').not.toBe(JSON.stringify(before))
})

// Spec: SL-2, SL-7, PE-1, JDG-233
test('DFC-664: dragging one of two chosen tasks down one row moves both one row, keeps their dates, and both stay chosen', async () => {
  const group = await fresh()
  const one = await makeTask(group, '2026-12-07T08:00:00', '2026-12-11T17:00:00', 'One')
  const two = await makeTask(group, '2026-12-14T08:00:00', '2026-12-18T17:00:00', 'Two')
  await focus(one)
  await click(await bodyPoint(one))
  await click(await bodyPoint(two), ['Shift'])
  const chosen = await selectionUids()
  const from = await bodyPoint(one)
  const lower = await bandBox(LOWER)
  const top = await bandBox(group)
  await pull(from, { x: from.x, y: from.y + (lower.y - top.y) })
  const doc = await readDocument(page)
  const t1 = doc.scheduleData.tasks.find((t) => t['uid'] === one)!
  const t2 = doc.scheduleData.tasks.find((t) => t['uid'] === two)!
  const after = await selectionUids()
  test.info().annotations.push({ type: 'measured', description: `chosen before ${chosen.join(',')}; dragged ${(lower.y - top.y).toFixed(1)} px down: one on ${String(t1['grs']['taskGroupId']).slice(-4)} ${String(t1['start'])}, two on ${String(t2['grs']['taskGroupId']).slice(-4)} ${String(t2['start'])}; chosen after ${after.join(',')}` })
  expect(chosen.sort(), 'premise: both are chosen').toEqual([String(one), String(two)].sort())
  expect(t1['grs']['taskGroupId'], 'the grabbed task moves one row').toBe(LOWER)
  expect(t2['grs']['taskGroupId'], 'the other chosen task moves the same rows').toBe(LOWER)
  expect(String(t1['start']).slice(0, 10)).toBe('2026-12-07')
  expect(String(t2['start']).slice(0, 10)).toBe('2026-12-14')
  expect(after.sort(), 'both stay chosen').toEqual([String(one), String(two)].sort())
})

// Spec: GA-18, WS-2, T-280
test('DFC-708: a press and release on the progress marker advances the progress one step, with no refusal', async () => {
  const group = await fresh()
  const uid = await makeTask(group, '2026-12-07T08:00:00', '2026-12-18T17:00:00', 'Waiting')
  await focus(uid)
  const marker = await boxOf(`task-${uid}-marker`)
  const before = await taskOf(uid)
  const told = await notifications()
  await click({ x: marker.x + marker.w * 0.75, y: marker.y + marker.h / 2 })
  const after = await taskOf(uid)
  const toldAfter = await notifications()
  test.info().annotations.push({ type: 'measured', description: `marker press: actualStart ${String(before['actualStart'])} -> ${String(after['actualStart'])}, actualFinish ${String(before['actualFinish'])} -> ${String(after['actualFinish'])}; notifications "${told}" -> "${toldAfter}"` })
  expect(before['actualStart'], 'premise: not started').toBeUndefined()
  expect(after['actualStart'], 'the press advanced the progress (started)').toBeDefined()
  expect(toldAfter, 'no refusal is told').toBe(told)
})

// Spec: SL-8, T-240
test('DFC-947: with the plan hidden, a task with no actual chosen by the marquee is framed round its dummy', async () => {
  const group = await fresh()
  const uid = await makeTask(group, '2026-12-07T08:00:00', '2026-12-11T17:00:00', 'Dummy only')
  await focus(uid)
  await press(page, 'IC-8')
  const dummy = await page.evaluate((uid) => {
    const one = document.querySelector(`[data-figure^="task-${uid}-dumm"]`)
    const r = one?.getBoundingClientRect()
    return r === undefined ? null : { x: r.x, y: r.y, w: r.width, h: r.height }
  }, uid)
  expect(dummy, 'premise: the dummy is drawn with the plan hidden').not.toBeNull()
  const band = await bandBox(group)
  const from = { x: dummy!.x - 60, y: band.y + 2 }
  await pull(from, { x: dummy!.x + dummy!.w + 60, y: band.y + band.h - 2 })
  const chosen = await selectionUids()
  const frameBox = await figureBox(page, `task-${uid}-frame`)
  await press(page, 'IC-8')
  test.info().annotations.push({ type: 'measured', description: `dummy ${JSON.stringify(dummy)}; marquee from (${from.x.toFixed(0)}, ${from.y.toFixed(0)}); chosen ${chosen.join(',')}; frame ${JSON.stringify(frameBox)}` })
  expect(chosen, 'premise: the marquee chose the task').toContain(String(uid))
  expect(frameBox, 'SL-8: the chosen task is framed').not.toBeNull()
  expect(frameBox!.x).toBeLessThanOrEqual(dummy!.x + 0.5)
  expect(frameBox!.y).toBeLessThanOrEqual(dummy!.y + 0.5)
  expect(frameBox!.x + frameBox!.w).toBeGreaterThanOrEqual(dummy!.x + dummy!.w - 0.5)
  expect(frameBox!.y + frameBox!.h).toBeGreaterThanOrEqual(dummy!.y + dummy!.h - 0.5)
})

const slopeHandles = (uid: number): Promise<Point[]> =>
  page.evaluate((uid) => [...document.querySelectorAll(`[data-figure="task-${uid}-slope-handle"]`)].map((one) => { const r = one.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } }), uid)

// Spec: FD-6, IV-12, GA-7, GA-8, FR-016
test('DFC-1051: with a 4-day finish-slope on a 10-day task, the start-slope point pulled far right stops at 6 days and is written without a refusal', async () => {
  const group = await fresh()
  // Why: FD-6 counts elapsed minutes from start to finish: midnight to midnight ten days apart is 10 x 1440 = 14400,
  // and a 4-day finish-slope (5760) leaves 8640 (6 days) for the start-slope.
  const [from, to] = ['2026-12-07T00:00:00', '2026-12-17T00:00:00']
  const span = (Date.parse(`${to}Z`) - Date.parse(`${from}Z`)) / 60_000
  const finishSlope = 4 * 1440
  const uid = await makeTask(group, from, to, 'Sloped')
  await applied([{ type: 'editTask', taskUid: uid, set: { grs: { finishSlopeElapsedMinutes: finishSlope } } }], 'a 4-day finish-slope')
  await focus(uid)
  await click(await bodyPoint(uid))
  const handles = await slopeHandles(uid)
  expect(handles.length, 'premise: the chosen task shows two slope points').toBe(2)
  // Why: GA-7 stands on the top edge of the plan, GA-8 on the bottom edge.
  const startSlope = handles.reduce((high, one) => (one.y < high.y ? one : high))
  const told = await notifications()
  await pull(startSlope, { x: startSlope.x + 420, y: startSlope.y }, [], 12)
  const after = await taskOf(uid)
  const toldAfter = await notifications()
  test.info().annotations.push({ type: 'measured', description: `start-slope point at (${startSlope.x.toFixed(1)}, ${startSlope.y.toFixed(1)}) pulled 420 px right: startSlope ${String(after['grs']?.['startSlopeElapsedMinutes'])}, finishSlope ${String(after['grs']?.['finishSlopeElapsedMinutes'])}; notifications "${told}" -> "${toldAfter}"` })
  expect(after['grs']?.['startSlopeElapsedMinutes'], 'the start-slope stops at the span less the finish-slope').toBe(span - finishSlope)
  expect(after['grs']?.['finishSlopeElapsedMinutes'], 'the finish-slope is kept').toBe(finishSlope)
  expect(toldAfter, 'IV-12 refuses nothing').toBe(told)
})

// Spec: MK-16, PTD-3, PTD-7, CY-1, CY-5, FR-107
test('DFC-1990: Shift drag moves the task to another row keeping its dates; Ctrl+Shift drag copies it there keeping the dates; a plain drag still shifts the dates', async () => {
  const group = await fresh()
  const uid = await makeTask(group, '2026-12-07T08:00:00', '2026-12-11T17:00:00', 'Mover')
  await focus(uid)
  await click(await bodyPoint(uid))
  const rowStep = (await bandBox(LOWER)).y - (await bandBox(group)).y
  let from = await bodyPoint(uid)
  await pull(from, { x: from.x + 95, y: from.y + rowStep }, ['Shift'])
  const shifted = await taskOf(uid)
  const known = new Set((await readDocument(page)).scheduleData.tasks.map((t) => t['uid']))
  from = await bodyPoint(uid)
  await pull(from, { x: from.x + 95, y: from.y + rowStep }, ['Control', 'Shift'])
  const copy = (await readDocument(page)).scheduleData.tasks.find((t) => !known.has(t['uid']))
  await click(await bodyPoint(uid))
  from = await bodyPoint(uid)
  await pull(from, { x: from.x + 95, y: from.y })
  const plain = await taskOf(uid)
  test.info().annotations.push({ type: 'measured', description: `Shift drag (+95 px, one row down): ${String(shifted['start'])}..${String(shifted['finish'])} on ${String(shifted['grs']?.['taskGroupId']).slice(-4)}; Ctrl+Shift drag: copy ${copy === undefined ? 'none' : `${String(copy['start'])}..${String(copy['finish'])} on ${String(copy['grs']?.['taskGroupId']).slice(-4)}, actualStart ${String(copy['actualStart'])}`}; plain drag +95 px: ${String(plain['start'])}` })
  expect(shifted['grs']?.['taskGroupId'], 'Shift drag moves the row').toBe(LOWER)
  expect(`${String(shifted['start'])}..${String(shifted['finish'])}`, 'Shift drag keeps the dates').toBe('2026-12-07T08:00:00..2026-12-11T17:00:00')
  expect(copy, 'Ctrl+Shift drag makes a copy').toBeDefined()
  expect(`${String(copy!['start'])}..${String(copy!['finish'])}`, 'the copy keeps the dates').toBe('2026-12-07T08:00:00..2026-12-11T17:00:00')
  expect(copy!['grs']?.['taskGroupId'], 'the copy stands a row below').toBe(THIRD)
  expect(copy!['actualStart'], 'the copy is not started').toBeUndefined()
  expect(String(plain['start']).slice(0, 10), 'a plain drag shifts the dates').not.toBe('2026-12-07')
})

// Spec: FR-107, SL-1, SL-7, FR-031
test('DFC-2030: a body drag of a chosen task moves the chosen highlight box and comment box the same days and rows; with Shift, the same rows and no days', async () => {
  const group = await fresh()
  const uid = await makeTask(group, '2026-12-07T08:00:00', '2026-12-09T17:00:00', 'With boxes')
  await applied([{ type: 'createHighlightBox', highlightBoxId: BOX, firstDay: '2026-12-14', lastDay: '2026-12-16', firstTaskGroupId: group, lastTaskGroupId: group }], 'a highlight box')
  await applied([{ type: 'createCommentBox', commentBoxId: NOTE, leaderTarget: { type: 'freePoint', dateTime: '2026-12-21T12:00:00', taskGroupId: group, taskGroupTopOffsetPercent: 50 } }], 'a comment box')
  // Why: the body stands off its tip, so a press on the body is not taken by the tip (S-292).
  await applied([{ type: 'editCommentBox', commentBoxId: NOTE, set: { bodyOffsetPx: { dx: 40, dy: 40 } } }], 'the body stands off the tip')
  await focus(uid)
  const read = async (): Promise<string> => {
    const doc = await readDocument(page)
    const box = (doc.scheduleData.highlightBoxes ?? []).find((b) => b['id'] === BOX) ?? {}
    const note = (doc.scheduleData.commentBoxes ?? []).find((c) => c['id'] === NOTE) ?? {}
    const task = doc.scheduleData.tasks.find((t) => t['uid'] === uid) ?? {}
    const at = (id: unknown): string => (id === group ? 'row1' : id === LOWER ? 'row2' : id === THIRD ? 'row3' : String(id))
    return `task ${String(task['start']).slice(0, 10)} ${at(task['grs']?.['taskGroupId'])}; box ${String(box['firstDay']).slice(0, 10)}..${String(box['lastDay']).slice(0, 10)} ${at(box['firstTaskGroupId'])}..${at(box['lastTaskGroupId'])}; note ${String(note['leaderTarget']?.['dateTime']).slice(0, 10)} ${at(note['leaderTarget']?.['taskGroupId'])}`
  }
  // Why: the three presses are spaced past the double-click time, so no two of them read as one double-click (MK-13).
  const chooseAll = async (): Promise<string[]> => {
    await page.keyboard.press('Escape')
    await click(await bodyPoint(uid))
    await page.waitForTimeout(700)
    const frameBox = await boxOf(`box-${BOX}`)
    await click({ x: frameBox.x, y: frameBox.y + frameBox.h / 2 }, ['Shift'])
    await page.waitForTimeout(700)
    const note = await boxOf(`comment-${NOTE}`)
    await click({ x: note.x + note.w / 2, y: note.y + note.h / 2 }, ['Shift'])
    return selectionUids()
  }
  const rowStep = (await bandBox(LOWER)).y - (await bandBox(group)).y
  const start = await read()
  const chosen = await chooseAll()
  let from = await bodyPoint(uid)
  await pull(from, { x: from.x + 90, y: from.y + rowStep })
  const plain = await read()
  await page.keyboard.press('Control+z')
  await settle(page)
  const undone = await read()
  const chosenAgain = await chooseAll()
  from = await bodyPoint(uid)
  await pull(from, { x: from.x + 90, y: from.y + rowStep }, ['Shift'])
  const shifted = await read()
  test.info().annotations.push({ type: 'measured', description: `chosen ${chosen.join(',')}; start: ${start} || plain drag +90 px, one row: ${plain} || after one undo: ${undone} || chosen ${chosenAgain.length}; Shift drag: ${shifted}` })
  expect(chosen.length, 'premise: the task, the box and the note are chosen').toBe(3)
  expect(plain).toBe(`task 2026-12-10 row2; box 2026-12-17..2026-12-19 row2..row2; note 2026-12-24 row2`)
  expect(undone, 'FR-031: one undo takes the whole drag back').toBe(start)
  expect(chosenAgain.length, 'premise: the three are chosen again').toBe(3)
  expect(shifted).toBe(`task 2026-12-07 row2; box 2026-12-14..2026-12-16 row2..row2; note 2026-12-21 row2`)
})

// Spec: SL-3, FR-098, EL-1
test('DFC-2160: a marquee over the pinned band does not choose a task whose bar has gone under the band', async () => {
  test.setTimeout(120_000)
  const group = await fresh()
  const groups: string[] = [group, LOWER, THIRD]
  const commands: unknown[] = []
  for (let n = 4; n <= 70; n += 1) {
    const id = `a3d00000-0000-4000-8000-000000000${String(n).padStart(3, '0')}`
    groups.push(id)
    commands.push({ type: 'createTaskGroup', id, name: `Row ${n}`, siblingIndex: n })
  }
  await applied(commands, 'more task groups')
  const uids = (await applied(groups.map((id) => ({ type: 'createTask', taskShape: 'rectangle', start: '2026-12-07T08:00:00', finish: '2026-12-11T17:00:00', taskGroupId: id })), 'a bar on every row')).createdUids!
  await applied([{ type: 'pinTaskGroup', taskGroupId: group }], 'the first task group is pinned')
  await focus(uids[0]!)
  const pinned = await bandBox(group)
  let hidden: { uid: number; box: Box } | null = null
  for (let turn = 0; turn < 40 && hidden === null; turn += 1) {
    await page.mouse.move(1000, 600)
    await page.mouse.wheel(0, 60)
    await settle(page)
    const band = await bandBox(group)
    for (const uid of uids.slice(1)) {
      const plan = await figureBox(page, `task-${uid}-plan`)
      if (plan !== null && plan.y > band.y + 1 && plan.y + plan.h < band.y + band.h - 1) hidden = { uid, box: plan }
    }
  }
  expect(hidden, 'premise: a bar of a lower row went under the pinned band').not.toBeNull()
  const band = await bandBox(group)
  const pinnedPlan = await boxOf(`task-${uids[0]}-plan`)
  const left = Math.max(pinnedPlan.x + pinnedPlan.w + 10, hidden!.box.x - 40)
  await pull({ x: left, y: band.y + 1 }, { x: hidden!.box.x + hidden!.box.w + 40, y: band.y + band.h - 1 })
  const chosen = await selectionUids()
  test.info().annotations.push({ type: 'measured', description: `pinned band y ${band.y.toFixed(1)}..${(band.y + band.h).toFixed(1)} (before scrolling ${pinned.y.toFixed(1)}); task ${hidden!.uid} plan under the band at y ${hidden!.box.y.toFixed(1)}; marquee over the band from x ${left.toFixed(0)}: chosen ${chosen.join(',') || 'nothing'}` })
  expect(chosen, 'the task under the band is not chosen').not.toContain(String(hidden!.uid))
})

// Spec: IF-1, UF-32, PI-19, ZO-6
test('DFC-2302: while a marquee is held only an overlay holding ZO-6 changes; the picture beneath stays the same element; the release leaves the choice', async () => {
  const group = await fresh()
  const uid = await makeTask(group, '2026-12-07T08:00:00', '2026-12-11T17:00:00', 'Inside')
  await focus(uid)
  const plan = await boxOf(`task-${uid}-plan`)
  const band = await bandBox(group)
  const mark = (): Promise<void> =>
    page.evaluate(() => {
      const canvas = document.querySelector('[data-role="Schedule Canvas"]')!
      ;(canvas.querySelector('svg') as unknown as { pressA3: boolean }).pressA3 = true
      ;(canvas.querySelector('svg [data-figure$="-plan"]') as unknown as { pressA3: boolean }).pressA3 = true
    })
  const read = (): Promise<string> =>
    page.evaluate(() => {
      const canvas = document.querySelector('[data-role="Schedule Canvas"]')!
      const beneath = canvas.querySelector('svg') as unknown as { pressA3?: boolean }
      const last = canvas.lastElementChild
      const zo = [...(last?.querySelectorAll('[data-zo]') ?? [])].map((one) => one.getAttribute('data-zo'))
      const bar = canvas.querySelector('svg [data-figure$="-plan"]') as unknown as { pressA3?: boolean } | null
      return `${beneath.pressA3 === true ? 'same' : 'replaced'} picture, ${bar?.pressA3 === true ? 'same' : 'replaced'} bar|${last === (beneath as unknown as Element) ? 'no overlay' : `overlay ${zo.join('+')} ${getComputedStyle(last as Element).pointerEvents}`}`
    })
  // Why: the first marquee runs over empty lanes below the rows, so nothing it covers changes the picture beneath;
  // the picture is marked once the marquee is under way, after the press itself has been drawn.
  const from = { x: plan.x - 60, y: band.y + 200 }
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(from.x + 20, from.y + 10)
  await frame()
  await mark()
  const held: string[] = []
  for (let i = 1; i <= 6; i += 1) {
    await page.mouse.move(from.x + 20 + i * 40, from.y + 10 + i * 20)
    await frame()
    held.push(await read())
  }
  await page.mouse.up()
  await settle(page)
  // Why: the second marquee encloses the whole bar (SL-3), from below the row up to just under the ruler.
  await pull({ x: plan.x - 60, y: band.y + band.h + 30 }, { x: plan.x + plan.w + 40, y: band.y + 0.25 })
  const afterRelease = await page.evaluate(() => {
    const canvas = document.querySelector('[data-role="Schedule Canvas"]')!
    return canvas.lastElementChild === canvas.querySelector('svg') || canvas.lastElementChild?.querySelectorAll('[data-zo="ZO-6"]').length === 0 ? 'no marquee' : 'marquee left'
  })
  const chosen = await selectionUids()
  test.info().annotations.push({ type: 'measured', description: `held frames: ${held.join(', ')}; after release ${afterRelease}, chosen ${chosen.join(',')}` })
  for (const one of held) expect(one).toBe('same picture, same bar|overlay ZO-6 none')
  expect(afterRelease).toBe('no marquee')
  expect(chosen).toContain(String(uid))
})

// Spec: MK-1, OP-10, TD-4
test('DFC-2410: in a document with no view place, a plain wheel keeps the drawn scale and draws no task group that was not drawn', async () => {
  test.setTimeout(120_000)
  const group = await fresh()
  const commands: unknown[] = []
  const parents: string[] = [group, LOWER, THIRD]
  for (const [p, parent] of parents.entries()) {
    for (let n = 0; n < 4; n += 1) commands.push({ type: 'createTaskGroup', id: `a3d00000-0000-4000-8000-0000000002${p}${n}`, name: `Child ${p}.${n}`, parentTaskGroupId: parent, siblingIndex: n })
  }
  await applied(commands, 'children under each task group')
  for (const [p] of parents.entries()) for (let n = 0; n < 4; n += 1) await makeTask(`a3d00000-0000-4000-8000-0000000002${p}${n}`, `2026-12-${String(7 + n).padStart(2, '0')}T08:00:00`, `2026-12-${String(9 + n).padStart(2, '0')}T17:00:00`, `Work ${p}.${n}`)
  // Why: the Agent API cannot clear the view place, so the same document is opened again without it (OP-10).
  const held = (await readDocument(page)) as unknown as { documentSettings: Record<string, unknown> }
  delete held.documentSettings['scrollPosition']
  await openByDrop(page, 'press-a3-2410.json', JSON.stringify(grsJsonFileOf(held)))
  const readView = async (): Promise<{ perDay: number; rows: string[] }> => {
    const ticks = await page.evaluate(() =>
      [...document.querySelectorAll('[data-figure*="-tick-"]')].map((e) => ({ day: Number((e.getAttribute('data-figure') ?? '').split('-tick-')[1]), x: e.getBoundingClientRect().x })).filter((t) => Number.isFinite(t.day)).sort((a, b) => a.day - b.day),
    )
    const perDay = ticks.length < 2 ? NaN : (ticks[ticks.length - 1]!.x - ticks[0]!.x) / (ticks[ticks.length - 1]!.day - ticks[0]!.day)
    const rows = await page.evaluate(() => [...document.querySelectorAll('[data-role="Task Group Title Tree"] [data-group-id]')].map((e) => e.getAttribute('data-group-id') ?? ''))
    return { perDay, rows }
  }
  const before = await readView()
  const settings = JSON.stringify((await readDocument(page)).documentSettings['scrollPosition'] ?? null)
  await page.mouse.move(1000, 500)
  await page.mouse.wheel(0, 100)
  await settle(page)
  const after = await readView()
  const appeared = after.rows.filter((one) => !before.rows.includes(one))
  test.info().annotations.push({ type: 'measured', description: `scrollPosition before ${settings}; px per day ${before.perDay.toFixed(3)} -> ${after.perDay.toFixed(3)}; drawn task groups ${before.rows.length} -> ${after.rows.length}, newly drawn ${appeared.length}` })
  expect(settings, 'premise: the document holds no view place').toBe('null')
  expect(Math.abs(after.perDay - before.perDay), 'MK-1: the wheel keeps the drawn scale').toBeLessThan(0.01)
  expect(appeared, 'no task group that was not drawn is drawn by the scroll').toEqual([])
})

// Spec: PE-8, GO-9
test('DFC-2980: the marker of a not-started task pulled 66 px in 1 px steps writes the actual on release', async () => {
  const group = await fresh()
  const uid = await makeTask(group, '2026-12-07T08:00:00', '2026-12-18T17:00:00', 'Pulled')
  await focus(uid)
  const axis = await dayAxis(page)
  const marker = await boxOf(`task-${uid}-marker`)
  const from = { x: marker.x + marker.w * 0.75, y: marker.y + marker.h / 2 }
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  let missing = 0
  for (let step = 1; step <= 66; step += 1) {
    await page.mouse.move(from.x + step, from.y)
    await frame()
    if (step > 6 && (await page.locator(`[data-figure="task-${uid}-actual"]`).count()) === 0) missing += 1
  }
  await page.mouse.up()
  await settle(page)
  const task = await taskOf(uid)
  const last = String(task['actualFinish'] ?? task['actualStop'] ?? '')
  test.info().annotations.push({ type: 'measured', description: `pulled 66 px: frames without the pulled actual after 6 px ${missing}; actualStart ${String(task['actualStart'])}, last day ${last} (released on day ${Math.floor(axis.dayOf(from.x + 66))})` })
  expect(missing, 'the held picture draws the pulled actual on every move').toBe(0)
  expect(String(task['actualStart']).slice(0, 10), 'GO-9: actualStart is the plan start').toBe('2026-12-07')
  expect(last, 'GO-9: the last day of the actual is written').not.toBe('')
  expect(Math.abs(dayNumber(last) - axis.dayOf(from.x + 66)), 'on the released day').toBeLessThanOrEqual(1)
})

// Spec: PE-3, PE-11, S-208, T-270
test('DFC-3479: a press and release in place on the plan ends and their outside margins, and on the slope points, writes nothing and chooses the task', async () => {
  const group = await fresh()
  const uid = await makeTask(group, '2026-12-07T08:00:00', '2026-12-11T17:00:00', 'Steady')
  await focus(uid)
  const plan = await boxOf(`task-${uid}-plan`)
  const y = plan.y + plan.h / 2
  const start = JSON.stringify(await taskOf(uid))
  const points: Point[] = []
  for (const dx of [-3, -1, 0, 1, 3]) points.push({ x: plan.x + dx, y }, { x: plan.x + plan.w + dx, y })
  const changed: string[] = []
  for (const p of points) {
    await click(p)
    if (JSON.stringify(await taskOf(uid)) !== start) changed.push(`(${p.x.toFixed(1)})`)
    await page.mouse.dblclick(p.x, p.y)
    await settle(page)
    await page.keyboard.press('Escape')
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
    if (JSON.stringify(await taskOf(uid)) !== start) changed.push(`dbl(${p.x.toFixed(1)})`)
  }
  await click(await bodyPoint(uid))
  for (const h of await slopeHandles(uid)) {
    await click(h)
    if (JSON.stringify(await taskOf(uid)) !== start) changed.push(`slope(${h.x.toFixed(1)}, ${h.y.toFixed(1)})`)
  }
  await click({ x: plan.x + plan.w + 2, y })
  const chosen = await selectionUids()
  test.info().annotations.push({ type: 'measured', description: `${points.length} points at the plan ends -3..+3 px, pressed and double-pressed, and the slope points: changed at ${changed.join(' ') || 'none'}; chosen after a press 2 px outside the end ${chosen.join(',')}` })
  expect(changed, 'nothing is written').toEqual([])
  expect(chosen, 'the press chooses the task').toContain(String(uid))
})

// Spec: IMPS-1491, IMPS-1528, IMPS-1587
test('DFC-3847: a Ctrl drag pans on the lanes only; the dependency tool links from a name label off the bar; a slope point pulled less than S-208 still moves by the days crossed', async () => {
  test.setTimeout(120_000)
  const group = await fresh()
  const one = await makeTask(group, '2026-12-07T08:00:00', '2026-12-08T17:00:00', 'A name wider than its bar')
  const two = await makeTask(LOWER, '2026-12-14T08:00:00', '2026-12-18T17:00:00', 'Second')
  await focus(one)
  const firstTick = (): Promise<number> => page.evaluate(() => document.querySelector('[data-figure*="-tick-"]')?.getBoundingClientRect().x ?? NaN)
  const ruler = await boxOf('ruler-ground')
  const panel = (await page.locator('[data-role="Task Group Panel"]').boundingBox())!
  const tick0 = await firstTick()
  await pull({ x: ruler.x + 600, y: ruler.y + ruler.h / 2 }, { x: ruler.x + 800, y: ruler.y + ruler.h / 2 }, ['Control'])
  await pull({ x: panel.x + panel.width / 2, y: panel.y + 400 }, { x: panel.x + panel.width / 2 + 100, y: panel.y + 400 }, ['Control'])
  const tick1 = await firstTick()
  const lane = await emptyPointIn(await bandBox(THIRD), 900)
  await pull(lane!, { x: lane!.x + 200, y: lane!.y }, ['Control'])
  const tick2 = await firstTick()
  await focus(one)
  const plan = await boxOf(`task-${one}-plan`)
  const label = await boxOf(`task-${one}-label`)
  const off = { x: Math.max(label.x + label.w - 4, plan.x + plan.w + 6), y: label.y + label.h / 2 }
  const target = await bodyPoint(two)
  await press(page, 'IC-61')
  await pull(off, target)
  const linked = ((await taskOf(two))['predecessorLinks'] ?? []) as unknown[]
  await page.keyboard.press('Escape')
  await settle(page)
  if (await isArmed('IC-61')) await press(page, 'IC-61')
  await applied([{ type: 'editDocumentSettings', set: { dayWidthPx: 8 } }], 'a day is 8 px wide')
  await focus(two)
  await click(await bodyPoint(two))
  const lowOf = async (): Promise<Point> => (await slopeHandles(two)).reduce((low, h) => (h.y > low.y ? h : low))
  const step = async (dx: number): Promise<void> => {
    const from = await lowOf()
    await page.mouse.move(from.x, from.y)
    await page.mouse.down()
    for (let i = 1; i <= Math.abs(dx); i += 1) await page.mouse.move(from.x + Math.sign(dx) * i, from.y)
    await page.mouse.up()
    await settle(page)
  }
  await step(-7)
  const afterSeven = (await taskOf(two))['grs']?.['finishSlopeElapsedMinutes']
  await step(-5)
  const afterFive = (await taskOf(two))['grs']?.['finishSlopeElapsedMinutes']
  test.info().annotations.push({ type: 'measured', description: `first tick x ${tick0.toFixed(1)}; after Ctrl drags on the Time Ruler and the Task Group Panel ${tick1.toFixed(1)}; after a Ctrl drag on the lanes ${tick2.toFixed(1)}; dependency tool from the label off the bar (${off.x.toFixed(1)}, ${off.y.toFixed(1)}) to the second task: predecessorLinks ${JSON.stringify(linked)}; finish-slope at 8 px a day: after 7 px ${String(afterSeven)}, after 5 px more ${String(afterFive)}` })
  expect(tick1, 'IMPS-1491: no pan from the Time Ruler or the Task Group Panel').toBe(tick0)
  expect(tick2, 'premise: the lanes pan').not.toBe(tick1)
  expect(linked.length, 'IMPS-1528: the label counts as the task for the dependency tool').toBe(1)
  expect(afterSeven, 'premise: 7 px writes one day').toBe(1440)
  expect(afterFive, 'IMPS-1587: 5 px more (1.5 days in) writes 2 days').toBe(2880)
})

// Spec: FR-135, SL-1, PTL-11, IMPS-1400, IMPS-695, PK-17
test('DFC-1852: armed with IC-142 a child dragged onto a parent is bound; IC-141 draws its arrow, which a press chooses and Delete unbinds; a milestone is not taken as the parent', async () => {
  test.setTimeout(120_000)
  const group = await fresh()
  const parent = await makeTask(group, '2026-12-07T08:00:00', '2026-12-18T17:00:00', 'Parent')
  const child = await makeTask(LOWER, '2026-12-08T08:00:00', '2026-12-11T17:00:00', 'Child')
  const stone = (await applied([{ type: 'createTask', milestoneShape: 'diamond', start: '2026-12-15T08:00:00', finish: '2026-12-15T08:00:00', taskGroupId: THIRD }], 'a milestone')).createdUids![0]!
  await focus(parent)
  const parentOf = async (uid: number): Promise<unknown> => (await taskOf(uid))['parentTaskUid']
  await click(await bodyPoint(child))
  await press(page, 'IC-142')
  const armedShape = await cursorAt({ x: 1300, y: 600 })
  await pull(await bodyPoint(child), await bodyPoint(parent), [], 10)
  const bound = await parentOf(child)
  if (await isArmed('IC-142')) await press(page, 'IC-142')
  const before = new Set(await page.evaluate(() => [...document.querySelectorAll('[data-figure]')].map((e) => e.getAttribute('data-figure') ?? '')))
  if ((await page.getAttribute('[data-icon="IC-141"]', 'data-pressed')) !== 'true') await press(page, 'IC-141')
  const arrows = await page.evaluate((known) => [...document.querySelectorAll('[data-figure]')].map((e) => e.getAttribute('data-figure') ?? '').filter((name) => !known.includes(name)), [...before])
  const arrowName = arrows.find((name) => name.includes(String(child))) ?? arrows[0] ?? ''
  const on = await page.evaluate((name) => {
    const all = [...document.querySelectorAll(`[data-figure="${name}"]`)]
    const last = all[all.length - 1] ?? null
    const path = (last !== null && 'getTotalLength' in last ? last : last?.querySelector('path, line, polyline')) as SVGGeometryElement | null
    if (path === null || path === undefined) return null
    const matrix = path.getScreenCTM()!
    const p = path.getPointAtLength(path.getTotalLength() * 0.5)
    return { x: matrix.a * p.x + matrix.c * p.y + matrix.e, y: matrix.b * p.x + matrix.d * p.y + matrix.f }
  }, arrowName)
  let chosen: string[] = []
  if (on !== null) {
    await click(on)
    chosen = await page.evaluate(() => (window as any).grSchedulerAgentApi.readSelection().selectedItems.map((one: unknown) => JSON.stringify(one)))
    await page.keyboard.press('Delete')
    await settle(page)
  }
  const unbound = await parentOf(child)
  await press(page, 'IC-141')
  const beforeStone = await parentOf(child)
  await click(await bodyPoint(child))
  await press(page, 'IC-142')
  const stoneBox = await boxOf(`task-${stone}-plan`)
  await pull(await bodyPoint(child), { x: stoneBox.x + stoneBox.w / 2, y: stoneBox.y + stoneBox.h / 2 }, [], 10)
  const ontoStone = await parentOf(child)
  const told = await notifications()
  if (await isArmed('IC-142')) await press(page, 'IC-142')
  test.info().annotations.push({ type: 'measured', description: `IC-142 armed canvas cursor ${armedShape.slice(0, 30)}; child dragged onto the parent: parentTaskUid ${String(bound)}; IC-141 drew ${arrows.join(', ') || 'nothing'}; press on ${arrowName} at ${JSON.stringify(on)} chose ${chosen.join(' ')}; after Delete parentTaskUid ${String(unbound)}; dragged onto the milestone: parentTaskUid ${String(beforeStone)} -> ${String(ontoStone)}, notifications "${told}"` })
  expect(armedShape, 'PK-17 is a drawn shape').toContain('url(')
  expect(bound, 'IMPS-1400: the drag binds the child').toBe(parent)
  expect(arrowName, 'IC-141 draws the arrow').not.toBe('')
  expect(chosen.length, 'SL-1: a press chooses the solid arrow').toBe(1)
  expect(unbound, 'PTL-11: Delete unbinds the child').toBeUndefined()
  expect(ontoStone, 'IMPS-695: a milestone is not taken as the parent').toBe(beforeStone)
})
