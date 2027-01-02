// File: press-a7-pin-and-scroll.test: Press (prebeta 2026-12): A7 ledger rows on the pinned band, the search jump and the wheel scroll, pressed on the shipped build. Spec-only.
import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { bare, specTable } from '../../contract/spec-table'
import { rowOf } from '../sws-case'
import { VIEWPORT, drag, enableAgentApi, launch, nextPaint, openByDrop, readDocument, settle, type GrsDocument } from '../../use-case/uc-harness'
import { grsJsonFileOf } from '../../fixtures/grs-json-file-document'

test.describe.configure({ mode: 'serial' })

const CANVAS_SVG = '[data-role="Schedule Canvas"] svg'
const PANEL = '[data-role="Task Group Panel"]'
const ROW = '[data-role="Task Group Title Tree"] [data-group-id]'
const PROPERTIES = '[data-role="Properties Panel"]'
const SEARCH_WINDOW = `[data-role="${bare(rowOf(specTable('T-103'), 'U-64').cells[0] ?? '')}"]`
const HOLIDAY_WINDOW = `[data-role="${bare(rowOf(specTable('T-103'), 'U-65').cells[0] ?? '')}"]`
const HOLIDAY_SETTINGS = rowOf(specTable('T-109'), 'IC-132').id
const DISPLAY_SCALE_DOWN = rowOf(specTable('T-109'), 'IC-104').id

// Spec: S-514, S-516
const settingNumber = (id: string): number => Number.parseFloat(rowOf(specTable('T-206'), id).cells.find((one, i) => i > 0 && /^[\d.]+\s*(px)?$/.test(one.trim())) ?? '')

// Spec: T-036
const keyOf = (id: string): string =>
  (rowOf(specTable('T-036'), id).cells[1] ?? '')
    .replace(/`|\*/g, '')
    .trim()
    .split(/\s*\uff0b\s*/)
    .map((part) => (part === 'Ctrl' ? 'Control' : part.length === 1 ? part.toLowerCase() : part))
    .join('+')

const WORDS = JSON.parse(readFileSync(join(process.cwd(), 'docs', 'spec', '_source', 'display-words.json'), 'utf8')) as {
  reasons: { specTableRowId: string; text: { ja: string; en: string } }[]
}
const toldReason = async (page: Page, id: string): Promise<boolean> => {
  const said = await page.evaluate(() => Array.from(document.querySelectorAll('[data-role="Notification Area"]')).map((one) => one.textContent ?? '').join(' | '))
  const found = WORDS.reasons.find((one) => one.specTableRowId === id)
  if (found === undefined) throw new Error(`no words for ${id}`)
  return [found.text.ja, found.text.en].some((words) => said.includes(words))
}

type Box = { x: number; y: number; right: number; bottom: number; width: number; height: number }

let page: Page
let template: GrsDocument

const boxOf = (selector: string): Promise<Box | null> =>
  page.evaluate((s) => {
    const r = document.querySelector(s)?.getBoundingClientRect()
    return r === undefined ? null : { x: r.x, y: r.y, right: r.right, bottom: r.bottom, width: r.width, height: r.height }
  }, selector)

const lanesOf = (): Promise<{ top: number; bottom: number; left: number; right: number }> =>
  page.evaluate(({ panel }) => {
    const down = Array.from(document.querySelectorAll('[data-role="Scrollbars"]')).map((one) => one.getBoundingClientRect()).filter((r) => r.height > r.width)
    const p = document.querySelector(panel)?.getBoundingClientRect()
    const bar = down[0]
    if (bar === undefined || p === undefined) throw new Error('no vertical scrollbar or panel')
    return { top: bar.top, bottom: bar.bottom, left: p.right, right: bar.left }
  }, { panel: PANEL })

const rowTops = (): Promise<Record<string, number>> =>
  page.evaluate((row) => Object.fromEntries(Array.from(document.querySelectorAll(row)).map((one) => [one.getAttribute('data-group-id') ?? '', one.getBoundingClientRect().top])), ROW)

// Why: ruler ticks carry their day number since 1970-01-01, so the left edge of the lanes reads as a day.
const leftDay = async (): Promise<number> => {
  const lanes = await lanesOf()
  return page.evaluate((x) => {
    const ticks = Array.from(document.querySelectorAll('[data-figure*="-tick-"]'))
      .map((e) => ({ day: Number((e.getAttribute('data-figure') ?? '').split('-tick-')[1]), x: e.getBoundingClientRect().x }))
      .filter((t) => Number.isFinite(t.day))
      .sort((a, b) => a.day - b.day)
    const a = ticks[0]
    const b = ticks[ticks.length - 1]
    if (a === undefined || b === undefined || a === b) return Number.NaN
    return a.day + ((x - a.x) * (b.day - a.day)) / (b.x - a.x)
  }, lanes.left)
}

const tickXs = (): Promise<Record<string, number>> =>
  page.evaluate(() => Object.fromEntries(Array.from(document.querySelectorAll('[data-figure*="-tick-"]')).map((e) => [e.getAttribute('data-figure') ?? '', e.getBoundingClientRect().x])))

const documentWith = (taskGroups: Record<string, unknown>[], tasks: Record<string, unknown>[], settings: Record<string, unknown> = {}, edit?: (scheduleData: Record<string, any>) => void): string => {
  const { resources: _r, assignments: _a, ...scheduleData } = template.scheduleData
  const { scrollPosition: _s, ...documentSettings } = template.documentSettings as Record<string, unknown>
  const data: Record<string, any> = JSON.parse(JSON.stringify({ ...scheduleData, highestIssuedUid: 5000, tasks, taskGroups }))
  edit?.(data)
  return JSON.stringify(grsJsonFileOf({
    grsJsonVersion: (template as unknown as { grsJsonVersion: string }).grsJsonVersion,
    documentStamp: template.documentStamp,
    documentSettings: { ...documentSettings, ...settings },
    scheduleData: data,
  }))
}
const STYLE = (): Record<string, unknown> => (template.scheduleData.tasks[0]?.['grs'] as { style: Record<string, unknown> }).style
const groupId = (n: number): string => `5c7a7000-0000-4000-8000-${String(n).padStart(12, '0')}`
const theme = { color: { type: 'theme' } }
const taskOn = (uid: number, taskGroupId: string, start: string, finish: string, name = `Task ${uid}`): Record<string, unknown> => ({
  uid,
  name,
  start: `${start}T08:00:00`,
  finish: `${finish}T17:00:00`,
  milestone: false,
  siblingIndex: uid,
  grs: { style: STYLE(), taskGroupId },
})
const fixedView = (leftEdgeDay: string, top: string): Record<string, unknown> => ({
  scrollPosition: { type: 'fixed', leftEdgeDay, leftEdgeDayOffsetPercent: 0, topEdgeTaskGroupId: top, topEdgeTaskGroupOffsetPercent: 0 },
})

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage({ viewport: VIEWPORT })
  await launch(page)
  await enableAgentApi(page)
  template = await readDocument(page)
})
test.afterAll(async () => {
  await page.close()
})

// Spec: FR-098, EL-1, S-78, MK-13
test('DFC-1222: a double click in the pinned band over a task scrolled under it answers no hidden task and opens no name edit', async () => {
  test.setTimeout(180_000)
  const pinned = groupId(1)
  const groups: Record<string, unknown>[] = [{ id: pinned, name: 'Pinned', siblingIndex: 0, style: theme }]
  const tasks: Record<string, unknown>[] = [taskOn(1, pinned, '2026-03-02', '2026-03-04')]
  for (let n = 0; n < 30; n += 1) {
    groups.push({ id: groupId(10 + n), name: `Row ${n}`, siblingIndex: n + 1, style: theme })
    tasks.push(n === 0 ? taskOn(777, groupId(10), '2026-03-16', '2026-04-24') : taskOn(100 + n, groupId(10 + n), '2026-03-02', '2026-03-06'))
  }
  await openByDrop(page, 'press-a7-1222.json', documentWith(groups, tasks, { pinnedTaskGroupIds: [pinned], dayWidthPx: 24, ...fixedView('2026-02-23', pinned) }))
  const band = await boxOf(`${ROW}[data-group-id="${pinned}"]`)
  if (band === null) throw new Error('the pinned task group is not drawn')
  const lanes = await lanesOf()
  await page.mouse.move((lanes.left + lanes.right) / 2, lanes.bottom - 40)
  let hidden = await boxOf(`${CANVAS_SVG} [data-figure="task-777-plan"]`)
  for (let i = 0; i < 40 && hidden !== null && hidden.y + hidden.height / 2 > band.bottom - 2; i += 1) {
    await page.mouse.wheel(0, 8)
    await settle(page)
    hidden = await boxOf(`${CANVAS_SVG} [data-figure="task-777-plan"]`)
  }
  if (hidden === null) throw new Error('task 777 has no plan figure')
  const top = Math.max(band.y, hidden.y) + 1
  const bottom = Math.min(band.bottom, hidden.bottom) - 1
  const spot = { x: hidden.x + hidden.width * 0.7, y: (top + bottom) / 2 }
  const under = await page.evaluate((p) => document.elementFromPoint(p.x, p.y)?.closest('[data-figure]')?.getAttribute('data-figure') ?? '', spot)
  await page.mouse.dblclick(spot.x, spot.y)
  await settle(page)
  const selection = JSON.stringify(await page.evaluate(() => (window as any).grSchedulerAgentApi.readSelection()))
  const editing = await page.evaluate(() => {
    const active = document.activeElement
    return active !== null && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || (active as HTMLElement).isContentEditable) ? `${active.tagName} ${(active as HTMLInputElement).value ?? ''}` : ''
  })
  const panelShowing = await page.evaluate((p) => document.querySelector(p)?.getAttribute('data-showing') ?? null, PROPERTIES)
  test.info().annotations.push({
    type: 'measured',
    description: `band ${band.y.toFixed(1)}..${band.bottom.toFixed(1)}; task 777 plan under it at ${hidden.y.toFixed(1)}..${hidden.bottom.toFixed(1)}; double click at (${spot.x.toFixed(1)}, ${spot.y.toFixed(1)}) on "${under}"; selection ${selection.slice(0, 160)}; focused editor "${editing}"; properties panel showing ${panelShowing}`,
  })
  expect(top, 'premise: the task is under the band').toBeLessThan(bottom)
  expect(under.startsWith('task-1-'), 'premise: the point is not on the pinned task').toBe(false)
  expect(selection.includes('777'), 'the hidden task is not chosen').toBe(false)
  expect(editing.includes('Task 777'), 'no name edit of the hidden task opens').toBe(false)
  await page.keyboard.press('Escape')
  await settle(page)
})

// Spec: T-332, SJ-6, SJ-7, SJ-8, RS-66, FR-098
test('DFC-1282: a search jump to a task on a pinned task group drawn in the band tells nothing and moves only sideways; one to a pinned task group left out of the band tells RS-66', async () => {
  test.setTimeout(300_000)
  const p1 = groupId(201)
  const p2 = groupId(202)
  const groups: Record<string, unknown>[] = [
    { id: p1, name: 'Pinned one', siblingIndex: 0, style: theme },
    { id: p2, name: 'Pinned two', siblingIndex: 1, style: theme },
  ]
  // Why: ten overlapping tasks on each pinned task group make the band tall, so the window that leaves no room below
  // it is still tall enough for the search window to show its rows.
  const stack = (first: number, id: string, from: string, to: string): Record<string, unknown>[] => Array.from({ length: 10 }, (_x, i) => taskOn(first + i, id, from, to))
  const tasks: Record<string, unknown>[] = [taskOn(901, p1, '2026-03-02', '2026-03-06', 'Far pinned task'), ...stack(910, p1, '2026-03-02', '2026-03-06'), ...stack(930, p2, '2026-07-06', '2026-07-08')]
  for (let n = 0; n < 20; n += 1) {
    groups.push({ id: groupId(300 + n), name: `Row ${n}`, siblingIndex: n + 2, style: theme })
    tasks.push(taskOn(400 + n, groupId(300 + n), '2026-07-06', '2026-07-10'))
  }
  const settings = { pinnedTaskGroupIds: [p1, p2], dayWidthPx: 24, ...fixedView('2026-06-29', p1) }
  await page.setViewportSize(VIEWPORT)
  await openByDrop(page, 'press-a7-1282.json', documentWith(groups, tasks, settings))
  // Why: the window is cut so the lanes under the band keep half a task group's height: no room below the pins.
  const band = await page.evaluate((row) => Math.max(...Array.from(document.querySelectorAll(`${row}[data-pinned="true"]`)).map((one) => one.getBoundingClientRect().bottom)), ROW)
  const rowHeight = (await boxOf(`${ROW}[data-group-id="${groupId(300)}"]`))?.height ?? 40
  const lanes = await lanesOf()
  const height = Math.round(band + rowHeight / 2 + (VIEWPORT.height - lanes.bottom))
  await page.setViewportSize({ width: VIEWPORT.width, height })
  await settle(page)
  const lanesLow = await lanesOf()
  const bandLow = await page.evaluate((row) => Math.max(...Array.from(document.querySelectorAll(`${row}[data-pinned="true"]`)).map((one) => one.getBoundingClientRect().bottom)), ROW)
  const jumpTo = async (word: string, uid: number): Promise<void> => {
    await page.keyboard.press(keyOf('SK-24'))
    await settle(page)
    await page.locator(`${SEARCH_WINDOW} input[data-search-word]`).fill(word)
    await settle(page)
    const cell = await boxOf(`${SEARCH_WINDOW} [data-search-task="${uid}"]`)
    if (cell === null) {
      const said = await page.evaluate((w) => ({ open: document.querySelector(w) !== null, word: (document.querySelector(`${w} input[data-search-word]`) as HTMLInputElement | null)?.value ?? null, rows: document.querySelectorAll(`${w} [data-search-task]`).length }), SEARCH_WINDOW)
      throw new Error(`the search lists no task ${uid} for ${word}: ${JSON.stringify(said)}`)
    }
    await page.mouse.move(cell.x + Math.min(cell.width / 2, 40), cell.y + cell.height / 2)
    await page.mouse.down()
    await page.mouse.up()
    await settle(page)
  }
  const topsBefore = await rowTops()
  const dayBefore = await leftDay()
  await jumpTo('Far pinned task', 901)
  const topsAfter = await rowTops()
  const dayAfter = await leftDay()
  const bar = await boxOf(`${CANVAS_SVG} [data-figure="task-901-plan"]`)
  const toldInBand = await toldReason(page, 'RS-66')
  const chosenInBand = JSON.stringify(await page.evaluate(() => (window as any).grSchedulerAgentApi.readSelection()))
  // Step: the search window is closed by its own close entrance before the next document is dropped.
  const close = await boxOf(`${SEARCH_WINDOW} [data-icon="IC-52"]`)
  if (close !== null) {
    await page.mouse.click(close.x + close.width / 2, close.y + close.height / 2)
    await settle(page)
  }
  // Step: five pinned task groups (S-127) on the same low window, so the last ones are left out of the band.
  const many = Array.from({ length: 5 }, (_x, i) => groupId(500 + i))
  const groups2: Record<string, unknown>[] = many.map((id, i) => ({ id, name: `Pin ${i}`, siblingIndex: i, style: theme }))
  const tasks2: Record<string, unknown>[] = many.map((id, i) => taskOn(600 + i, id, '2026-07-06', '2026-07-08', i === 4 ? 'Last pinned task' : `Pin task ${i}`))
  tasks2[4] = taskOn(604, many[4] ?? '', '2026-03-02', '2026-03-06', 'Last pinned task')
  tasks2.push(...stack(810, many[0] ?? '', '2026-07-06', '2026-07-08'), ...stack(830, many[1] ?? '', '2026-07-06', '2026-07-08'))
  groups2.push({ id: groupId(700), name: 'Plain', siblingIndex: 5, style: theme })
  tasks2.push(taskOn(701, groupId(700), '2026-07-06', '2026-07-08'))
  await openByDrop(page, 'press-a7-1282b.json', documentWith(groups2, tasks2, { pinnedTaskGroupIds: many, dayWidthPx: 24, ...fixedView('2026-06-29', many[0] ?? '') }))
  expect((await readDocument(page)).scheduleData.tasks.some((t) => t['uid'] === 604), 'premise: the five-pin document is open').toBe(true)
  const lastDrawn = (await page.locator(`${ROW}[data-group-id="${many[4]}"]`).count()) > 0
  const tops2 = await rowTops()
  const day2 = await leftDay()
  await jumpTo('Last pinned task', 604)
  const toldLeftOut = await toldReason(page, 'RS-66')
  const chosenLeftOut = JSON.stringify(await page.evaluate(() => (window as any).grSchedulerAgentApi.readSelection()))
  const lastDrawnAfter = (await page.locator(`${ROW}[data-group-id="${many[4]}"]`).count()) > 0
  const barAfter = await boxOf(`${CANVAS_SVG} [data-figure="task-604-plan"]`)
  const tops2After = await rowTops()
  const day2After = await leftDay()
  await page.keyboard.press('Escape')
  await page.setViewportSize(VIEWPORT)
  await settle(page)
  const moved = Object.keys(topsBefore).filter((id) => topsAfter[id] !== undefined && Math.abs((topsAfter[id] ?? 0) - (topsBefore[id] ?? 0)) > 0.5)
  test.info().annotations.push({
    type: 'measured',
    description: `window ${height}px: band bottom ${bandLow.toFixed(1)}, lanes bottom ${lanesLow.bottom.toFixed(1)}, task group height ${rowHeight.toFixed(1)}; jump to the pinned task: RS-66 told ${toldInBand}, ${moved.length} rows moved vertically, left day ${dayBefore.toFixed(2)} -> ${dayAfter.toFixed(2)}, bar middle ${bar === null ? 'none' : (bar.x + bar.width / 2).toFixed(1)} against lanes middle ${((lanesLow.left + lanesLow.right) / 2).toFixed(1)}, selection ${chosenInBand.slice(0, 80)}; five pins: last pinned drawn ${lastDrawn}, RS-66 told ${toldLeftOut}, left day ${day2.toFixed(2)} -> ${day2After.toFixed(2)}, rows moved ${JSON.stringify(tops2) !== JSON.stringify(tops2After)}, selection ${chosenLeftOut.slice(0, 80)}, the fifth pin drawn after the jump ${lastDrawnAfter}, task 604 bar ${barAfter === null ? 'not drawn' : `at x ${barAfter.x.toFixed(1)} y ${barAfter.y.toFixed(1)}`}`,
  })
  expect(lanesLow.bottom - bandLow, 'premise: less room under the band than one task group').toBeLessThan(rowHeight)
  expect(chosenInBand.includes('901'), 'premise: the press on the search row jumped (SJ-4 chose the task)').toBe(true)
  expect(toldInBand, 'SJ-7: no RS-66 for a pinned task group drawn in the band').toBe(false)
  expect(moved, 'SJ-7: SJ-5 is not done, nothing moves vertically').toEqual([])
  expect(dayAfter, 'SJ-6: the view moved sideways to the task').toBeLessThan(dayBefore - 30)
  expect(Math.abs((bar?.x ?? 0) + (bar?.width ?? 0) / 2 - (lanesLow.left + lanesLow.right) / 2), 'SJ-6: the bar middle is the lanes middle, within half a day').toBeLessThan(12)
  expect(lastDrawn, 'premise: the fifth pinned task group is left out of the band').toBe(false)
  expect(toldLeftOut, 'SJ-8: RS-66 for a pinned task group not drawn').toBe(true)
  expect(Math.abs(day2After - day2), 'SJ-8: nothing moves sideways').toBeLessThan(0.01)
  expect(JSON.stringify(tops2After), 'SJ-8: nothing moves vertically').toBe(JSON.stringify(tops2))
})

// Spec: MK-5, T-023
test('DFC-615: Ctrl + Shift + wheel scrolls sideways only; the task groups keep their vertical places, at the default and a smaller display scale', async () => {
  test.setTimeout(300_000)
  const groups: Record<string, unknown>[] = []
  const tasks: Record<string, unknown>[] = []
  for (let n = 0; n < 60; n += 1) {
    groups.push({ id: groupId(1000 + n), name: `Row ${n}`, siblingIndex: n, style: theme })
    tasks.push(taskOn(2000 + n, groupId(1000 + n), '2026-03-02', '2026-03-13'))
  }
  await openByDrop(page, 'press-a7-615.json', documentWith(groups, tasks, { dayWidthPx: 24, ...fixedView('2026-02-23', groupId(1000)) }))
  const seen: string[] = []
  const bad: string[] = []
  for (const pass of ['default', 'smaller']) {
    if (pass === 'smaller') {
      await page.mouse.move(VIEWPORT.width / 2, 14)
      await nextPaint(page)
      const at = await boxOf(`[data-icon="${DISPLAY_SCALE_DOWN}"]`)
      for (let i = 0; i < 2 && at !== null; i += 1) {
        await page.mouse.click(at.x + at.width / 2, at.y + at.height / 2)
        await settle(page)
      }
    }
    const lanes = await lanesOf()
    await page.mouse.move((lanes.left + lanes.right) / 2, (lanes.top + lanes.bottom) / 2)
    for (let i = 0; i < 3; i += 1) {
      await page.mouse.wheel(0, 170)
      await settle(page)
    }
    const start = await rowTops()
    const day0 = await leftDay()
    let days = 0
    for (const deltaY of [100, 100, 100, 100, -100, -100, -100, -100, -100, -100, 100, 100]) {
      await page.keyboard.down('Control')
      await page.keyboard.down('Shift')
      await page.mouse.wheel(0, deltaY)
      await page.keyboard.up('Shift')
      await page.keyboard.up('Control')
      await settle(page)
      const now = await rowTops()
      const drift = Object.keys(start).filter((id) => now[id] === undefined || Math.abs((now[id] ?? 0) - (start[id] ?? 0)) > 0.01)
      if (drift.length > 0) bad.push(`${pass} after ${deltaY}: ${drift.length} rows moved`)
      days = Math.max(days, Math.abs((await leftDay()) - day0))
    }
    seen.push(`${pass} scale ${(await readDocument(page)).documentSettings['displayScaleRatio']}: ${Object.keys(start).length} rows watched over 12 notches, widest day move ${days.toFixed(2)}`)
    expect(days, `${pass}: premise: the notches moved the dates`).toBeGreaterThan(0.5)
  }
  test.info().annotations.push({ type: 'measured', description: `${seen.join('; ')}; vertical moves: ${bad.length === 0 ? 'none' : bad.join(', ')}` })
  expect(bad).toEqual([])
})

// Spec: IMPS-1515, IMPS-1517, IMPS-1519, S-514, S-516, RR-3, MK-5
test('DFC-1060: a wheel reported in lines counts one line as S-514 both on the schedule and on the Holiday Settings list', async () => {
  test.setTimeout(180_000)
  const linePx = settingNumber('S-514')
  const notchLines = settingNumber('S-516')
  const days = Array.from({ length: 40 }, (_x, i) => {
    const day = new Date(Date.UTC(2027, 0, 4 + i * 7)).toISOString().slice(0, 10)
    return { name: `Day off ${String(i + 1).padStart(2, '0')} with a long name for the list`, fromDate: `${day}T00:00:00`, toDate: `${day}T23:59:00`, dayWorking: false, type: 1 }
  })
  await openByDrop(page, 'press-a7-1060.json', documentWith([{ id: groupId(3000), name: 'Lane', siblingIndex: 0, style: theme }], [taskOn(3001, groupId(3000), '2026-12-07', '2026-12-11')], { dayWidthPx: 24, ...fixedView('2026-11-30', groupId(3000)) }, (data) => {
    ;(data['calendars'] as Record<string, unknown>[])[0]!['exceptions'] = days
  }))
  const lanes = await lanesOf()
  const at = { x: (lanes.left + lanes.right) / 2, y: (lanes.top + lanes.bottom) / 2 }
  await page.mouse.move(at.x, at.y)
  const ticks = await tickXs()
  await page.evaluate((p) => {
    const target = document.elementFromPoint(p.x, p.y) ?? document.body
    target.dispatchEvent(new WheelEvent('wheel', { deltaY: p.lines, deltaMode: 1, ctrlKey: true, shiftKey: true, clientX: p.x, clientY: p.y, bubbles: true, cancelable: true }))
  }, { ...at, lines: notchLines })
  await settle(page)
  const after = await tickXs()
  const shifts = Object.keys(ticks).filter((k) => after[k] !== undefined).map((k) => (after[k] ?? 0) - (ticks[k] ?? 0))
  const scheduleShift = shifts.length === 0 ? Number.NaN : Math.abs(shifts[0] ?? 0)
  // Step: the Holiday Settings window, narrowed by its edge so its list is wider than the window.
  await page.mouse.move(VIEWPORT.width / 2, 14)
  await nextPaint(page)
  const entry = await boxOf(`[data-icon="${HOLIDAY_SETTINGS}"]`)
  if (entry === null) throw new Error('IC-132 is not on the screen')
  await page.mouse.click(entry.x + entry.width / 2, entry.y + entry.height / 2)
  await settle(page)
  const frame = await boxOf(HOLIDAY_WINDOW)
  if (frame === null) throw new Error('the Holiday Settings window did not open')
  await drag(page, { x: frame.right - 2, y: frame.y + frame.height / 2 }, { x: frame.right - 352, y: frame.y + frame.height / 2 })
  const list = await page.evaluate((w) => {
    const one = Array.from(document.querySelector(w)?.querySelectorAll('*') ?? []).find((e) => e.scrollWidth > e.clientWidth + 150 && /auto|scroll/.test(getComputedStyle(e).overflowX))
    if (one === undefined) return null
    one.setAttribute('data-press-a7-list', '')
    const r = one.getBoundingClientRect()
    return { x: r.x + r.width / 2, y: r.y + r.height / 2, room: one.scrollWidth - one.clientWidth }
  }, HOLIDAY_WINDOW)
  if (list === null) throw new Error('the Holiday Settings list is not wider than its window')
  await page.mouse.move(list.x, list.y)
  const listShift = await page.evaluate((p) => {
    const scroller = document.querySelector('[data-press-a7-list]') as HTMLElement
    const before = scroller.scrollLeft
    const target = document.elementFromPoint(p.x, p.y) ?? document.body
    target.dispatchEvent(new WheelEvent('wheel', { deltaY: p.lines, deltaMode: 1, ctrlKey: true, shiftKey: true, clientX: p.x, clientY: p.y, bubbles: true, cancelable: true }))
    return new Promise<number>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done(scroller.scrollLeft - before))))
  }, { ...list, lines: notchLines })
  await page.keyboard.press('Escape')
  await settle(page)
  test.info().annotations.push({
    type: 'measured',
    description: `one notch reported as ${notchLines} lines (deltaMode 1): the schedule moved ${scheduleShift.toFixed(2)}px, the Holiday Settings list moved ${listShift.toFixed(2)}px (room ${list.room}px); S-514 ${linePx}px x ${notchLines} = ${linePx * notchLines}px`,
  })
  expect(Number.isFinite(linePx) && Number.isFinite(notchLines), 'premise: S-514 and S-516 state numbers').toBe(true)
  expect(scheduleShift).toBeCloseTo(linePx * notchLines, 0)
  expect(listShift).toBeCloseTo(linePx * notchLines, 0)
})
