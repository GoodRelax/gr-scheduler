// Press (prebeta 2026-12): ledger rows at jissoku-machi pressed on the shipped build dist/index.html. Spec-only.

import { expect, test, type Page } from '@playwright/test'
import { VIEWPORT, dayAxis, launch, openByDrop, readSample, settle } from '../../use-case/uc-harness'
import { bare, specTable, unbroken } from '../../contract/spec-table'
import { cancelRelayConnectionDialog } from '../relay-connection-dialog'
import { scrollTableBox, tableBoxScroll } from '../table-window-rows'

test.describe.configure({ mode: 'serial', timeout: 180_000 })

const roleOf = (id: string): string => `[data-role="${bare(specTable('T-103').rows.find((one) => one.id === id)?.cells[0] ?? '')}"]`
const P = roleOf('U-64')
const REPORT = roleOf('U-66')
const RING = '[data-role="Jump Landing Ring"]'
const RIPPLE = '[data-role="Jump Ripple"]'
const cellOf = (table: string, id: string, heading: string): string =>
  unbroken(specTable(table).rows.find((one) => one.id === id)?.by[heading] ?? '')
const numberOf = (table: string, id: string, heading: string): number => Number(/(\d+(?:\.\d+)?)/.exec(cellOf(table, id, heading))?.[1] ?? 'NaN')
const S_428 = numberOf('T-206', 'S-428', '\u65e2\u5b9a')
const S_554 = numberOf('T-206', 'S-554', '\u65e2\u5b9a')
const NOTE = 'cc000000-0000-4000-8000-0000000c2411'
const SNAPPED = 'cc000000-0000-4000-8000-0000000c2968'

let page: Page

interface Area {
  readonly left: number
  readonly middleX: number
  readonly width: number
  readonly top: number
  readonly height: number
}

interface Box {
  readonly x: number
  readonly y: number
  readonly right: number
  readonly bottom: number
  readonly width: number
  readonly height: number
}

const boxOf = (selector: string): Promise<Box | null> =>
  page.evaluate((wanted: string) => {
    const element = document.querySelector(wanted)
    if (element === null || element.getClientRects().length === 0) return null
    const r = element.getBoundingClientRect()
    return { x: r.x, y: r.y, right: r.right, bottom: r.bottom, width: r.width, height: r.height }
  }, selector)

// Why: the Task Group Lanes is read off the drawing -- the ruler ground spans its width and ends at its top, and the
// ground clip spans its height.
const laneArea = (): Promise<Area> =>
  page.evaluate(() => {
    const svg = document.querySelector('[data-role="Schedule Canvas"] svg')
    const ruler = svg?.querySelector('[data-figure="ruler-ground"]')
    const clip = svg?.querySelector('clipPath rect')
    if (ruler === null || ruler === undefined || clip === null || clip === undefined) throw new Error('no ruler ground or ground clip')
    const r = ruler.getBoundingClientRect()
    const scale = r.width / Number(ruler.getAttribute('width'))
    return { left: r.x, middleX: r.x + r.width / 2, width: r.width, top: r.bottom, height: Number(clip.getAttribute('height')) * scale }
  })

// Why: the ripple lasts S-557 x S-558, so it is looked for right after the release, before any settling wait.
const pressAndSeeRipple = async (x: number, y: number): Promise<number> => {
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.up()
  const seen = await page.waitForSelector(RIPPLE, { state: 'attached', timeout: 900 }).then(() => 1).catch(() => 0)
  await settle(page)
  return seen
}

const enableAgentApi = async (): Promise<void> => {
  if ((await page.evaluate(() => typeof (window as unknown as { grSchedulerAgentApi?: unknown }).grSchedulerAgentApi)) === 'object') return
  await page.click('[data-icon="IC-20"]')
  await cancelRelayConnectionDialog(page)
  await expect.poll(() => page.evaluate(() => typeof (window as unknown as { grSchedulerAgentApi?: unknown }).grSchedulerAgentApi)).toBe('object')
  await settle(page)
}

type Task = { uid: number; name?: string; start: string; finish: string; milestone?: boolean; parentTaskUid?: number; actualStart?: string; grs?: { taskGroupId?: string } }
type Doc = { scheduleData: { tasks: Task[]; taskGroups: { id: string }[] }; documentSettings: Record<string, unknown> }
const readDocument = (): Promise<Doc> => page.evaluate(() => (window as unknown as { grSchedulerAgentApi: { readDocument(): Doc } }).grSchedulerAgentApi.readDocument())

const apply = async (commands: unknown[]): Promise<void> => {
  const outcome = await page.evaluate((given: unknown[]) => {
    const api = (window as unknown as { grSchedulerAgentApi: { readStamp(): unknown; applyCommands(input: unknown): { isAccepted: boolean; refusal?: unknown } } }).grSchedulerAgentApi
    return api.applyCommands({ expectedStamp: api.readStamp(), commands: given })
  }, commands)
  expect(outcome.isAccepted, `premise: the commands are accepted (${JSON.stringify(outcome.refusal ?? null)})`).toBe(true)
  await settle(page)
}

const openPanel = async (): Promise<void> => {
  if ((await page.locator(`${P} tbody`).count()) === 0) {
    await page.keyboard.press('Control+f')
    await settle(page)
  }
  await expect(page.locator(`${P} tbody tr`).first()).toBeVisible()
}

// Why: a row far down the table is scrolled into the table box before the press, as the wheel would.
const pressRowCell = async (window: string, row: string, column: string): Promise<number> => {
  const scroll = await tableBoxScroll(page, window)
  for (let top = 0; (await page.locator(`${window} ${row}`).count()) === 0 && top < scroll.height; top += Math.max(1, scroll.view)) await scrollTableBox(page, window, top)
  const at = await page.evaluate(
    (asked: { window: string; row: string; column: string }) => {
      const heads = Array.from(document.querySelectorAll(`${asked.window} thead th`))
      const index = heads.findIndex((one) => one.getAttribute('data-column') === asked.column)
      // Why: CR-892 (IMPS-2060) draws a row as one line in each pane; the lines with one data-row-at are one row.
      const rowAt = document.querySelector(`${asked.window} ${asked.row}`)?.closest('tr')?.getAttribute('data-row-at') ?? ''
      const lines = Array.from(document.querySelectorAll(`${asked.window} tbody tr[data-row-at="${rowAt}"]`))
      const target = lines.flatMap((one) => Array.from(one.children))[index] as HTMLElement | undefined
      if (target === undefined) return null
      target.scrollIntoView({ block: 'center' })
      const r = target.getBoundingClientRect()
      return { x: r.x + Math.min(r.width / 2, 30), y: r.y + r.height / 2 }
    },
    { window, row, column },
  )
  if (at === null) throw new Error(`no ${column} cell for ${row}`)
  await settle(page)
  return pressAndSeeRipple(at.x, at.y)
}

const dayWidth = async (): Promise<number> => {
  const axis = await dayAxis(page)
  return axis.xOf(1) - axis.xOf(0)
}

// Why: SJ-6 counts the date, or the occupancy drawn left of it (T-038), so the leftmost of the task's figures is read.
const leftmostOf = (uid: string): Promise<number> =>
  page.evaluate((wanted: string) => {
    const lefts = Array.from(document.querySelectorAll(`[data-role="Schedule Canvas"] svg [data-figure^="task-${wanted}-"]`))
      .filter((one) => /-(plan|label|marker)$/.test(one.getAttribute('data-figure') ?? ''))
      .map((one) => one.getBoundingClientRect().x)
    return Math.min(...lefts)
  }, uid)

const isoDay = (stamp: string): string => stamp.slice(0, 10).replace(/-/g, '/')

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage({ viewport: VIEWPORT, locale: 'ja-JP' })
  await launch(page)
  await enableAgentApi()
})
test.afterAll(async () => {
  await page.close()
})

// Spec: SJ-5, SJ-6, SJ-10, S-554
test('DFC-2317: a jump from the search table lands the task across the middle and at S-554 down, with a ring and a ripple', async () => {
  await openPanel()
  // Why: CR-892 (IMPS-2059) draws only the rows near the view; the lower half of the table is drawn once the box is scrolled down.
  await scrollTableBox(page, P, Number.MAX_SAFE_INTEGER)
  const pick = await page.evaluate((asked: string) => {
    const heads = Array.from(document.querySelectorAll(`${asked} thead th`)).map((one) => one.getAttribute('data-column') ?? '')
    const lines = Array.from(document.querySelectorAll(`${asked} tbody tr`))
    const rows = [...new Set(lines.map((one) => one.getAttribute('data-row-at')))].map((rowAt) => lines.filter((one) => one.getAttribute('data-row-at') === rowAt))
    const drawn = new Set(Array.from(document.querySelectorAll('[data-role="Schedule Canvas"] svg [data-figure$="-plan"]')).map((one) => one.getAttribute('data-figure')))
    for (const row of rows.slice(Math.floor(rows.length / 2))) {
      const cells = row.flatMap((one) => Array.from(one.children)).map((one) => (one.textContent ?? '').trim())
      const uid = row.map((one) => one.querySelector('[data-search-task]')).find((one) => one !== null)?.getAttribute('data-search-task') ?? ''
      const span = (Date.parse(cells[heads.indexOf('SQ-4')]!.replace(/\//g, '-')) - Date.parse(cells[heads.indexOf('SQ-3')]!.replace(/\//g, '-'))) / 86400000
      if (span >= 3 && span <= 20 && !drawn.has(`task-${uid}-plan`)) return uid
    }
    return ''
  }, P)
  expect(pick, 'premise: an undrawn short task in the lower half of the table').not.toBe('')
  const zoomBefore = await dayWidth()
  const ripple = await pressRowCell(P, `[data-search-task="${pick}"]`, 'SQ-1')
  const area = await laneArea()
  const plan = await boxOf(`[data-figure="task-${pick}-plan"]`)
  const rings = await page.locator(RING).count()
  const zoomAfter = await dayWidth()
  const wantedY = area.top + area.height * S_554
  test.info().annotations.push({
    type: 'measured',
    description: `task ${pick}: plan middle (${plan === null ? '-' : ((plan.x + plan.right) / 2).toFixed(1)}, ${plan === null ? '-' : ((plan.y + plan.bottom) / 2).toFixed(1)}) against lanes middle ${area.middleX.toFixed(1)} and S-554 line ${wantedY.toFixed(1)}; rings ${rings}; ripple seen ${ripple}; day width ${zoomBefore.toFixed(2)} -> ${zoomAfter.toFixed(2)}`,
  })
  expect(plan).not.toBeNull()
  if (plan === null) return
  expect(Math.abs((plan.x + plan.right) / 2 - area.middleX)).toBeLessThanOrEqual(1)
  expect(Math.abs((plan.y + plan.bottom) / 2 - wantedY)).toBeLessThanOrEqual(1)
  expect(rings).toBe(1)
  expect(ripple).toBe(1)
  expect(zoomAfter).toBeCloseTo(zoomBefore, 3)
})

// Spec: SJ-6, S-428
test('DFC-1770: a jump to a task wider than the lanes puts its left end (date or left occupancy) S-428 inside the left edge', async () => {
  const ripple = await pressRowCell(P, '[data-search-task="1"]', 'SQ-1')
  const area = await laneArea()
  const plan = await boxOf('[data-figure="task-1-plan"]')
  const lefts = await page.evaluate(() => {
    return Array.from(document.querySelectorAll('[data-role="Schedule Canvas"] svg [data-figure^="task-1-"]'))
      .filter((one) => /-(plan|label|marker)$/.test(one.getAttribute('data-figure') ?? ''))
      .map((one) => ({ name: one.getAttribute('data-figure') ?? '', x: one.getBoundingClientRect().x }))
  })
  expect(plan).not.toBeNull()
  if (plan === null) return
  const leftmost = Math.min(...lefts.map((one) => one.x))
  test.info().annotations.push({
    type: 'measured',
    description: `task 1 plan width ${plan.width.toFixed(1)} vs lanes ${area.width.toFixed(1)} - 2 x S-428 ${S_428}; lanes left ${area.left.toFixed(1)}; ${lefts.map((one) => `${one.name} x ${one.x.toFixed(1)}`).join(', ')}; leftmost - lanes left = ${(leftmost - area.left).toFixed(1)}; ripple ${ripple}`,
  })
  expect(plan.width, 'premise: the task is wider than the lanes less two S-428').toBeGreaterThan(area.width - 2 * S_428)
  expect(Math.abs(leftmost - (area.left + S_428))).toBeLessThanOrEqual(1)
})

// Spec: SJ-6, SQ-9
test('DFC-2411: a jump to a dated comment box puts the box middle at the lanes middle, also zoomed in', async () => {
  const doc = await readDocument()
  const group = doc.scheduleData.taskGroups[Math.floor(doc.scheduleData.taskGroups.length / 2)]?.id ?? ''
  await apply([
    { type: 'createCommentBox', commentBoxId: NOTE, leaderTarget: { type: 'freePoint', dateTime: '2028-02-14T12:00:00', taskGroupId: group, taskGroupTopOffsetPercent: 50 } },
    { type: 'editCommentBox', commentBoxId: NOTE, set: { text: 'PRESSNOTE C2411' } },
  ])
  const results: string[] = []
  for (const zoomIns of [0, 2]) {
    for (let i = 0; i < zoomIns; i++) {
      await page.click('[data-icon="IC-13"]')
      await settle(page)
    }
    await openPanel()
    await page.click(`${P} [data-icon="IC-119"]`)
    await settle(page)
    const row = page.locator(`${P} tbody tr`, { hasText: 'PRESSNOTE C2411' }).first()
    const cell = await row.boundingBox()
    if (cell === null) throw new Error('the comment box row is not listed')
    const heads = await page.evaluate((asked: string) => Array.from(document.querySelectorAll(`${asked} thead th`)).map((one) => one.getAttribute('data-column') ?? ''), P)
    const textCell = page.locator(`${P} tbody tr[data-row-at="${(await row.getAttribute('data-row-at')) ?? ''}"] td`).nth(heads.indexOf('SQ-7'))
    const at = await textCell.boundingBox()
    if (at === null) throw new Error('no SQ-7 cell')
    await pressAndSeeRipple(at.x + Math.min(at.width / 2, 30), at.y + at.height / 2)
    const area = await laneArea()
    const box = await boxOf(`[data-figure="comment-${NOTE}"]`)
    const width = await dayWidth()
    results.push(`zoom-ins ${zoomIns} (day ${width.toFixed(2)}px): box middle ${box === null ? '-' : ((box.x + box.right) / 2).toFixed(2)} vs lanes ${area.middleX.toFixed(2)}`)
    expect(box).not.toBeNull()
    if (box !== null) expect(Math.abs((box.x + box.right) / 2 - area.middleX), `zoom-ins ${zoomIns}`).toBeLessThanOrEqual(1)
  }
  test.info().annotations.push({ type: 'measured', description: results.join('; ') })
})

// Spec: SQ-9, FR-019, SJ-6
test('DFC-2968: a snapped comment box is searched at the date where its tip is drawn, and follows the task when it moves', async () => {
  await launch(page)
  await enableAgentApi()
  const doc = await readDocument()
  const parents = new Set(doc.scheduleData.tasks.map((one) => one.parentTaskUid).filter((one) => one !== undefined))
  const task = doc.scheduleData.tasks.find((one) => !one.milestone && !parents.has(one.uid) && one.actualStart === undefined && one.start.startsWith('2028'))
  if (task === undefined) throw new Error('premise: a leaf task not started')
  await page.evaluate((uid: number) => (window as unknown as { grSchedulerAgentApi: { focusTask(uid: number): unknown } }).grSchedulerAgentApi.focusTask(uid), task.uid)
  await settle(page)
  const drawnPlan = await boxOf(`[data-figure="task-${task.uid}-plan"]`)
  if (drawnPlan === null) throw new Error('the task is not drawn')
  await apply([
    {
      type: 'createCommentBox',
      commentBoxId: SNAPPED,
      leaderTarget: { type: 'task', taskUid: task.uid, snapPart: 'planBar', snapPoint: 'topLeftCorner' },
    },
    { type: 'editCommentBox', commentBoxId: SNAPPED, set: { text: 'PRESSNOTE C2968' } },
  ])
  const sq9 = async (): Promise<string> => {
    await openPanel()
    if ((await page.getAttribute(`${P} [data-icon="IC-119"]`, 'data-pressed')) !== 'true') {
      await page.click(`${P} [data-icon="IC-119"]`)
      await settle(page)
    }
    const heads = await page.evaluate((asked: string) => Array.from(document.querySelectorAll(`${asked} thead th`)).map((one) => one.getAttribute('data-column') ?? ''), P)
    const rowAt = (await page.locator(`${P} tbody tr`, { hasText: 'PRESSNOTE C2968' }).first().getAttribute('data-row-at')) ?? ''
    return (await page.locator(`${P} tbody tr[data-row-at="${rowAt}"] td`).nth(heads.indexOf('SQ-9')).innerText()).trim()
  }
  const before = await sq9()
  // Why: the task is moved by one week through the document commands; what is pressed here is the search table that follows it.
  const week = (stamp: string): string => new Date(Date.parse(`${stamp}Z`) + 7 * 86400000).toISOString().slice(0, 19)
  await apply([{ type: 'editTask', taskUid: task.uid, set: { start: week(task.start), finish: week(task.finish) } }])
  const movedStart = (await readDocument()).scheduleData.tasks.find((one) => one.uid === task.uid)?.start ?? ''
  const after = await sq9()
  test.info().annotations.push({ type: 'measured', description: `task ${task.uid} start ${task.start} -> ${movedStart}; SQ-9 before "${before}", after the move "${after}"` })
  expect(before).toBe(isoDay(task.start))
  expect(movedStart.slice(0, 10), 'premise: the task moved').not.toBe(task.start.slice(0, 10))
  expect(after).toBe(isoDay(movedStart))
})

// Spec: SJ-5, SJ-6, SJ-10, OP-10, FR-134
test('DFC-2412: the first jump after opening the large sample (from the diagnosis report) lands like the second, ring shown, zoom kept', async () => {
  await launch(page)
  await openByDrop(page, 'sample-large-erp-program.ja.xml', readSample('sample-large-erp-program.ja.xml'))
  const zoomBefore = await dayWidth()
  await page.click('[data-icon="IC-107"]')
  await settle(page)
  await expect(page.locator(`${REPORT} tbody tr`).first()).toBeVisible()
  const target = await page.evaluate((asked: string) => {
    const heads = Array.from(document.querySelectorAll(`${asked} thead th`)).map((one) => one.getAttribute('data-column') ?? '')
    const row = Array.from(document.querySelectorAll(`${asked} tbody tr[data-row-at="0"]`))
    const cell = row.flatMap((one) => Array.from(one.children))[heads.indexOf('DT-4')]
    const uid = row.map((one) => one.querySelector('[data-search-task]')).find((one) => one !== null)?.getAttribute('data-search-task') ?? cell?.getAttribute('data-search-task') ?? ''
    const r = cell?.getBoundingClientRect()
    return r === undefined ? null : { uid, x: r.x + Math.min(r.width / 2, 30), y: r.y + r.height / 2 }
  }, REPORT)
  if (target === null) throw new Error('no first report row')
  const ripple = await pressAndSeeRipple(target.x, target.y)
  await enableAgentApi()
  const chosen = await page.evaluate(() => {
    const api = (window as unknown as { grSchedulerAgentApi: { readSelection(): { items?: { kind: string; uid?: number }[] } } }).grSchedulerAgentApi
    return String((api.readSelection().items ?? []).find((one) => one.kind === 'task')?.uid ?? '')
  })
  const uid = target.uid !== '' ? target.uid : chosen
  const area = await laneArea()
  const plan = await boxOf(`[data-figure="task-${uid}-plan"]`)
  const ring = await boxOf(RING)
  const zoomAfter = await dayWidth()
  const wantedY = area.top + area.height * S_554
  const isWide = plan !== null && plan.width > area.width - 2 * S_428
  test.info().annotations.push({
    type: 'measured',
    description: `first report row task ${uid}: plan ${JSON.stringify(plan)}, lanes middle ${area.middleX.toFixed(1)}, S-554 line ${wantedY.toFixed(1)} (lanes ${area.top.toFixed(0)}+${area.height.toFixed(0)}), wide ${String(isWide)}; ring ${JSON.stringify(ring)}; ripple ${ripple}; day width ${zoomBefore.toFixed(3)} -> ${zoomAfter.toFixed(3)}`,
  })
  expect(plan, 'the target is drawn on the screen').not.toBeNull()
  if (plan === null) return
  if (isWide) expect(Math.abs((await leftmostOf(uid)) - (area.left + S_428))).toBeLessThanOrEqual(1)
  else expect(Math.abs((plan.x + plan.right) / 2 - area.middleX)).toBeLessThanOrEqual(1)
  expect(Math.abs((plan.y + plan.bottom) / 2 - wantedY)).toBeLessThanOrEqual(1)
  expect(ring, 'the ring is on the screen').not.toBeNull()
  if (ring !== null) {
    expect(ring.y).toBeGreaterThanOrEqual(area.top - 1)
    expect(ring.bottom).toBeLessThanOrEqual(area.top + area.height + 1)
  }
  expect(ripple).toBe(1)
  expect(zoomAfter).toBeCloseTo(zoomBefore, 3)
})
