// File: press-a3-time-snap.test: Press (prebeta 2026-12): A3 ledger rows on where a release lands with the time of day shown, pressed on the shipped build. Spec-only.
import { expect, test, type Page } from '@playwright/test'
import { VIEWPORT, answerConfirmation, enableAgentApi, figureBox, launch, press, readDocument, settle, type Box } from '../../use-case/uc-harness'

test.describe.configure({ mode: 'default' })

type Point = { x: number; y: number }
type Outcome = { isAccepted: boolean; refusal?: { reason: string }; createdUids?: number[] }

const LOWER = 'a3f00000-0000-4000-8000-000000000002'
// Why: 375 px a day is well past the hour tier of the ruler (FR-103 SG-2); 30 px a day is the day tier.
const HOUR_TIER_DAY_PX = 375
const DAY_TIER_DAY_PX = 30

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
const frame = (): Promise<void> => page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))))
const boxOf = async (figure: string): Promise<Box> => {
  const box = await figureBox(page, figure)
  expect(box, `premise: ${figure} is drawn`).not.toBeNull()
  return box!
}
const pull = async (from: Point, to: Point, modifiers: Array<'Control' | 'Shift'> = [], steps = 8): Promise<void> => {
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
// Why: a point of the bar body where the plan itself is topmost -- clear of its ends, its label and its marker.
const bodyPoint = async (uid: number): Promise<Point> => {
  const plan = await boxOf(`task-${uid}-plan`)
  const found = await page.evaluate(
    ({ uid, plan }) => {
      for (const share of [0.8, 0.7, 0.6, 0.9, 0.5, 0.4]) {
        for (const dy of [0.5, 0.3, 0.7]) {
          const x = plan.x + plan.w * share
          const y = plan.y + plan.h * dy
          if (document.elementFromPoint(x, y)?.getAttribute('data-figure') === `task-${uid}-plan`) return { x, y }
        }
      }
      return null
    },
    { uid, plan },
  )
  expect(found, `premise: a point of task ${uid} body is uncovered`).not.toBeNull()
  return found!
}
const taskOf = async (uid: number): Promise<Record<string, any>> => (await readDocument(page)).scheduleData.tasks.find((t) => t['uid'] === uid) ?? {}
const minuteOf = (text: string): number => Date.parse(`${text.slice(0, 16)}:00Z`) / 60000
const dayOfText = (text: string): number => Math.floor(minuteOf(text) / 1440)

// Why: the hour ticks carry their minute in the figure key, so x and time come from one drawing.
const hourAxis = async (): Promise<{ xOf: (minute: number) => number; minuteAt: (x: number) => number }> => {
  const ticks = await page.evaluate(() =>
    [...document.querySelectorAll('[data-figure^="ruler-hour-tick-"]')].map((e) => ({ minute: Number((e.getAttribute('data-figure') ?? '').split('-tick-')[1]), x: e.getBoundingClientRect().x })).sort((a, b) => a.minute - b.minute),
  )
  expect(ticks.length, 'premise: the ruler shows the hour tier').toBeGreaterThan(2)
  const a = ticks[0]!
  const b = ticks[ticks.length - 1]!
  const perMinute = (b.x - a.x) / (b.minute - a.minute)
  return { xOf: (minute) => a.x + (minute - a.minute) * perMinute, minuteAt: (x) => a.minute + (x - a.x) / perMinute }
}

const fresh = async (dayWidthPx: number, timeShown: boolean): Promise<string> => {
  await page.keyboard.press('Escape')
  await press(page, 'IC-98')
  if ((await page.locator('[data-role="Confirmation Message"]').count()) > 0) await answerConfirmation(page, 'proceed')
  let group = String((await readDocument(page)).scheduleData.taskGroups[0]?.['id'] ?? '')
  if (group === '') {
    group = 'a3f00000-0000-4000-8000-000000000001'
    await applied([{ type: 'createTaskGroup', id: group, name: 'Lane', siblingIndex: 0 }], 'a task group')
  }
  await applied([{ type: 'createTaskGroup', id: LOWER, name: 'Lower', siblingIndex: 1 }, { type: 'editDocumentSettings', set: { dayWidthPx, isTimeOfDayVisible: timeShown, scrollPosition: { type: 'fixed', leftEdgeDay: '2026-11-30', leftEdgeDayOffsetPercent: 0, topEdgeTaskGroupId: group, topEdgeTaskGroupOffsetPercent: 0 } } }], `${dayWidthPx} px a day, time shown ${timeShown}`)
  return group
}
const makeTask = async (group: string, start: string, finish: string): Promise<number> => {
  const uid = (await applied([{ type: 'createTask', taskShape: 'rectangle', start, finish, taskGroupId: group }], 'a task')).createdUids![0]!
  await applied([{ type: 'editTask', taskUid: uid, set: { name: 'Timed' } }], 'the task is named')
  await page.evaluate((uid) => (window as any).grSchedulerAgentApi.focusTask(uid), uid)
  await settle(page)
  return uid
}

test.beforeAll(async ({ browser }) => {
  test.setTimeout(120_000)
  page = await browser.newPage({ viewport: VIEWPORT })
  page.on('dialog', (dialog) => void dialog.dismiss())
  await launch(page)
  await enableAgentApi(page)
})
test.afterAll(async () => {
  await page.close()
})

// Spec: FR-103, SG-1, T-378
test('DFC-2456: with the time shown at the day tier, a start released in the right half of a day column lands on the next day and a finish on that day; without the time the column decides', async () => {
  test.setTimeout(120_000)
  const results: string[] = []
  const run = async (timeShown: boolean): Promise<{ startRight: number; startLeft: number; finishRight: number; column: number; finishColumn: number }> => {
    const group = await fresh(DAY_TIER_DAY_PX, timeShown)
    const uid = await makeTask(group, '2026-12-07T08:00:00', '2026-12-11T17:00:00')
    let plan = await boxOf(`task-${uid}-plan`)
    // Why: the axis is read off the drawn bar itself; with the time shown the bar starts at 08:00 and ends at 17:00
    // (or covers whole days when the time is hidden), so x and time come from one drawing.
    const from = minuteOf(timeShown ? '2026-12-07T08:00' : '2026-12-07T00:00')
    const to = minuteOf(timeShown ? '2026-12-11T17:00' : '2026-12-12T00:00')
    const perMinute = plan.w / (to - from)
    const plan0 = plan
    const axis = { xOf: (day: number): number => plan0.x + (day * 1440 - from) * perMinute, dayOf: (x: number): number => (from + (x - plan0.x) / perMinute) / 1440 }
    const column = Math.floor(axis.dayOf(plan.x)) - 3
    const y = plan.y + plan.h / 2
    await pull({ x: plan.x - 4, y }, { x: axis.xOf(column + 0.8), y })
    const startRight = dayOfText(String((await taskOf(uid))['start']))
    plan = await boxOf(`task-${uid}-plan`)
    await pull({ x: plan.x - 4, y }, { x: axis.xOf(column - 1 + 0.2), y })
    const startLeft = dayOfText(String((await taskOf(uid))['start']))
    plan = await boxOf(`task-${uid}-plan`)
    const finishColumn = Math.floor(axis.dayOf(plan.x + plan.w)) + 3
    await pull({ x: plan.x + plan.w + 4, y }, { x: axis.xOf(finishColumn + 0.8), y })
    const finishRight = dayOfText(String((await taskOf(uid))['finish']))
    results.push(`time shown ${timeShown}: start released at 0.8 of day ${column} -> day ${startRight}; at 0.2 of day ${column - 1} -> day ${startLeft}; finish released at 0.8 of day ${finishColumn} -> day ${finishRight}`)
    return { startRight, startLeft, finishRight, column, finishColumn }
  }
  const shown = await run(true)
  const hidden = await run(false)
  test.info().annotations.push({ type: 'measured', description: results.join('; ') })
  expect(shown.startRight, 'time shown: the start in the right half reads the next day boundary').toBe(shown.column + 1)
  expect(shown.startLeft, 'time shown: the start in the left half reads that day').toBe(shown.column - 1)
  expect(shown.finishRight, 'time shown: the finish in the right half ends on that day').toBe(shown.finishColumn)
  expect(hidden.startRight, 'time hidden: the column decides').toBe(hidden.column)
  expect(hidden.finishRight, 'time hidden: the column decides').toBe(hidden.finishColumn)
})

// Spec: CY-5, PTD-7, FR-103, JDG-2085
test('DFC-2482: with the time shown at the day tier, a Ctrl drag copy lands on the day the same body move lands on', async () => {
  const group = await fresh(DAY_TIER_DAY_PX, true)
  const uid = await makeTask(group, '2026-12-07T08:00:00', '2026-12-11T17:00:00')
  const results: string[] = []
  const moves: number[] = []
  const copies: number[] = []
  for (const dx of [42, 50, 58, 66]) {
    const at = await bodyPoint(uid)
    const source = String((await taskOf(uid))['start'])
    await page.mouse.click(at.x, at.y)
    await settle(page)
    await pull(at, { x: at.x + dx, y: at.y })
    const moved = String((await taskOf(uid))['start'])
    await page.keyboard.press('Control+z')
    await settle(page)
    const known = new Set((await readDocument(page)).scheduleData.tasks.map((t) => t['uid']))
    await page.mouse.click(at.x, at.y)
    await settle(page)
    await pull(at, { x: at.x + dx, y: at.y }, ['Control'])
    const copy = (await readDocument(page)).scheduleData.tasks.find((t) => !known.has(t['uid']))
    const copied = String(copy?.['start'] ?? '')
    if (copy !== undefined) {
      await page.keyboard.press('Control+z')
      await settle(page)
    }
    moves.push(dayOfText(moved) - dayOfText(source))
    copies.push(copy === undefined ? NaN : dayOfText(copied) - dayOfText(source))
    results.push(`dx ${dx}: move ${source} -> ${moved}; copy starts ${copied || 'none'}`)
  }
  test.info().annotations.push({ type: 'measured', description: results.join('; ') })
  expect(copies, 'the copy lands where the move lands').toEqual(moves)
})

// Spec: FR-103, T-378, GO-9, GA-5
test('DFC-2572: with the time shown at the hour tier, the marker of a not-started task released mid-day writes the actual end at the snapped instant, not at the day', async () => {
  const group = await fresh(HOUR_TIER_DAY_PX, true)
  const uid = await makeTask(group, '2026-12-07T08:00:00', '2026-12-07T17:00:00')
  const axis = await hourAxis()
  const marker = await boxOf(`task-${uid}-marker`)
  const from = { x: marker.x + marker.w * 0.75, y: marker.y + marker.h / 2 }
  const released = minuteOf('2026-12-07T13:08')
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  const to = axis.xOf(released)
  for (let i = 1; i <= 20; i += 1) {
    await page.mouse.move(from.x + ((to - from.x) * i) / 20, from.y)
    await frame()
  }
  await page.mouse.up()
  await settle(page)
  const task = await taskOf(uid)
  const end = String(task['actualStop'] ?? task['actualFinish'] ?? '')
  test.info().annotations.push({ type: 'measured', description: `marker pulled to 13:08 at the hour tier: actualStart ${String(task['actualStart'])}, end of the actual ${end}` })
  expect(end, 'premise: the actual is written').not.toBe('')
  expect(minuteOf(end) % 15, 'the end is an instant snapped to the unit of T-378').toBe(0)
  expect(Math.abs(minuteOf(end) - released), 'the end is the released instant snapped').toBeLessThanOrEqual(7.5)
})

// Spec: MK-16, FR-107, SG-2
test('DFC-2702: at the hour tier a Shift body drag moves the task to another row and keeps its start and finish to the minute', async () => {
  const group = await fresh(HOUR_TIER_DAY_PX, true)
  const uid = await makeTask(group, '2026-12-07T09:00:00', '2026-12-07T15:00:00')
  const rowStep = (await boxOf(`task-group-${LOWER}-band`)).y - (await boxOf(`task-group-${group}-band`)).y
  const at = await bodyPoint(uid)
  const before = await taskOf(uid)
  await pull(at, { x: at.x + 70, y: at.y + rowStep }, ['Shift'])
  const after = await taskOf(uid)
  test.info().annotations.push({ type: 'measured', description: `Shift drag 70 px right and one row down at ${HOUR_TIER_DAY_PX} px a day: ${String(before['start'])}..${String(before['finish'])} -> ${String(after['start'])}..${String(after['finish'])}, row ${String(after['grs']?.['taskGroupId']) === LOWER ? 'second' : 'first'}` })
  expect(after['grs']?.['taskGroupId'], 'the row moves').toBe(LOWER)
  expect(`${String(after['start'])}..${String(after['finish'])}`, 'the start and finish are kept').toBe(`${String(before['start'])}..${String(before['finish'])}`)
})

// Spec: FR-046, CU-3, T-378, SG-2
test('DFC-3549: at the hour tier the status line drags in 15-minute steps and the guide cursor label reads 15-minute instants', async () => {
  const group = await fresh(HOUR_TIER_DAY_PX, true)
  const uid = await makeTask(group, '2026-12-07T09:00:00', '2026-12-07T15:00:00')
  await applied([{ type: 'editProject', set: { statusDate: '2026-12-07T12:00:00' } }], 'a status date')
  await page.evaluate((uid) => (window as any).grSchedulerAgentApi.focusTask(uid), uid)
  await settle(page)
  const axis = await hourAxis()
  const line = await boxOf('status-line')
  const lower = await boxOf(`task-group-${LOWER}-band`)
  const from = { x: line.x + line.w / 2, y: lower.y + lower.h / 2 }
  const released = minuteOf('2026-12-07T13:38')
  await pull(from, { x: axis.xOf(released), y: from.y }, [], 12)
  const statusDate = String((await readDocument(page)).scheduleData.project['statusDate'] ?? '')
  const lineAfter = await boxOf('status-line')
  await press(page, 'IC-48')
  await page.mouse.move(axis.xOf(minuteOf('2026-12-07T10:08')), lower.y + lower.h / 2)
  await settle(page)
  const label = await page.evaluate(() => [...document.querySelectorAll('div')].filter((one) => one.children.length === 0 && /^\d{4}\/\d{2}\/\d{2} \(.+\) \d{1,2}:\d{2}$/.test((one.textContent ?? '').trim()) && one.getBoundingClientRect().width > 0).map((one) => (one.textContent ?? '').trim()))
  await page.mouse.move(VIEWPORT.width / 2, 14)
  await press(page, 'IC-48')
  test.info().annotations.push({ type: 'measured', description: `status line dragged to 13:38: statusDate ${statusDate}, line at x ${(lineAfter.x + lineAfter.w / 2).toFixed(1)} (13:45 at ${axis.xOf(minuteOf('2026-12-07T13:45')).toFixed(1)}); guide label at 10:08: ${label.join(' / ') || 'none'}` })
  expect(statusDate.slice(0, 16), 'FR-046: the release is read in 15 minutes').toBe('2026-12-07T13:45')
  expect(Math.abs(lineAfter.x + lineAfter.w / 2 - axis.xOf(minuteOf(statusDate))), 'the line stands at the statusDate instant').toBeLessThan(1.5)
  expect(label.some((one) => /10:15$/.test(one)), 'CU-3: the label reads the instant snapped to 15 minutes').toBe(true)
})
