// File: press-a7-zoom-and-fit.test: Press (prebeta 2026-12): A7 ledger rows on the vertical zoom, the display scale and the fit, pressed on the shipped build. Spec-only.
import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { specTable } from '../../contract/spec-table'
import { rowOf } from '../sws-case'
import { VIEWPORT, dayAxis, enableAgentApi, launch, nextPaint, openByDrop, readDocument, readSample, settle, type GrsDocument } from '../../use-case/uc-harness'

test.describe.configure({ mode: 'serial' })

const CANVAS_SVG = '[data-role="Schedule Canvas"] svg'
const PANEL = '[data-role="Task Group Panel"]'
const ROW = '[data-role="Task Group Title Tree"] [data-group-id]'
const FIT = rowOf(specTable('T-109'), 'IC-10').id
const SHRINK = rowOf(specTable('T-109'), 'IC-14').id
const ENLARGE = rowOf(specTable('T-109'), 'IC-15').id
const DISPLAY_SCALE_DOWN = rowOf(specTable('T-109'), 'IC-104').id
const DISPLAY_SCALE_UP = rowOf(specTable('T-109'), 'IC-105').id

const WORDS = JSON.parse(readFileSync(join(process.cwd(), 'docs', 'spec', '_source', 'display-words.json'), 'utf8')) as {
  scaleEcho: { end: string; text: { ja: string; en: string } }[]
}
const endWords = (end: 'min' | 'max'): string[] => {
  const found = WORDS.scaleEcho.find((one) => one.end === end)
  return found === undefined ? [] : [found.text.ja.trim(), found.text.en.trim()]
}

// Spec: S-36, S-38, S-236
const settingNumber = (table: string, id: string): number => {
  const cell = rowOf(specTable(table), id).cells.find((one, i) => i > 0 && /^[\d.]+(\s*\S+)?$/.test(one.trim()) && Number.isFinite(Number.parseFloat(one)))
  return Number.parseFloat(cell ?? '')
}

type VerticalZoom = { ratio: number; automaticallyShownDepth?: number }
type Box = { x: number; y: number; right: number; bottom: number; width: number; height: number }

let page: Page
let template: GrsDocument

const verticalZoomOf = async (): Promise<VerticalZoom> => ((await readDocument(page)).documentSettings['verticalZoom'] ?? { ratio: 1 }) as VerticalZoom
const drawnSvg = (): Promise<string> => page.evaluate((s) => document.querySelector(s)?.outerHTML ?? '', CANVAS_SVG)
const scaleMessage = (): Promise<string> => page.evaluate(() => document.querySelector('[data-scale-message]')?.textContent ?? '')

const boxOf = (selector: string): Promise<Box | null> =>
  page.evaluate((s) => {
    const r = document.querySelector(s)?.getBoundingClientRect()
    return r === undefined ? null : { x: r.x, y: r.y, right: r.right, bottom: r.bottom, width: r.width, height: r.height }
  }, selector)

const pressEntrance = async (icon: string): Promise<void> => {
  const box = await boxOf(`[data-icon="${icon}"]`)
  if (box === null) throw new Error(`${icon} is not on the screen`)
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.up()
  await settle(page)
}

// Spec: FR-051, U-50
// Why: the Task Group Lanes are read off the vertical scrollbar beside them.
const lanesOf = (): Promise<{ top: number; bottom: number; left: number; right: number }> =>
  page.evaluate(({ panel }) => {
    const down = Array.from(document.querySelectorAll('[data-role="Scrollbars"]')).map((one) => one.getBoundingClientRect()).filter((r) => r.height > r.width)
    const p = document.querySelector(panel)?.getBoundingClientRect()
    const bar = down[0]
    if (bar === undefined || p === undefined) throw new Error('no vertical scrollbar or panel')
    return { top: bar.top, bottom: bar.bottom, left: p.right, right: bar.left }
  }, { panel: PANEL })

const drawnRows = (): Promise<{ id: string; depth: number; top: number; bottom: number }[]> =>
  page.evaluate((row) =>
    Array.from(document.querySelectorAll(row)).map((one) => {
      const r = one.getBoundingClientRect()
      return { id: one.getAttribute('data-group-id') ?? '', depth: Number(one.getAttribute('data-depth')), top: r.top, bottom: r.bottom }
    }), ROW)

const bandHeights = (): Promise<number[]> =>
  page.evaluate((svg) => Array.from(document.querySelectorAll(`${svg} [data-figure^="task-group-"][data-figure$="-band"]`)).map((one) => one.getBoundingClientRect().height), CANVAS_SVG)

const nameFonts = (): Promise<number[]> =>
  page.evaluate((svg) =>
    Array.from(document.querySelectorAll(`${svg} [data-figure$="-label"]`))
      .filter((one) => /^task-\d+-label$/.test(one.getAttribute('data-figure') ?? ''))
      .map((one) => {
        const text = one.tagName.toLowerCase() === 'text' ? one : one.querySelector('text')
        return text === null ? Number.NaN : Number.parseFloat(getComputedStyle(text).fontSize)
      })
      .filter((n) => Number.isFinite(n)), CANVAS_SVG)

type Step = { before: VerticalZoom; after: VerticalZoom; pictureChanged: boolean; message: string }

// Spec: ZE-1, ZE-2, ZE-3, ZE-5, ZE-6
// Why: one way is pressed until the vertical zoom stops changing.
const sweep = async (icon: string, limit = 80): Promise<Step[]> => {
  const steps: Step[] = []
  for (let i = 0; i < limit; i += 1) {
    const before = await verticalZoomOf()
    const svg = await drawnSvg()
    await pressEntrance(icon)
    const message = await scaleMessage()
    const after = await verticalZoomOf()
    steps.push({ before, after, pictureChanged: (await drawnSvg()) !== svg, message })
    if (JSON.stringify(before) === JSON.stringify(after)) return steps
  }
  throw new Error(`${icon} never reached an end in ${limit} presses`)
}

const documentWith = (taskGroups: Record<string, unknown>[], tasks: Record<string, unknown>[], settings: Record<string, unknown> = {}): string => {
  const { resources: _r, assignments: _a, ...scheduleData } = template.scheduleData
  const { scrollPosition: _s, ...documentSettings } = template.documentSettings as Record<string, unknown>
  return JSON.stringify({
    grsJsonVersion: (template as unknown as { grsJsonVersion: string }).grsJsonVersion,
    documentStamp: template.documentStamp,
    documentSettings: { ...documentSettings, ...settings },
    scheduleData: { ...scheduleData, highestIssuedUid: 5000, tasks, taskGroups },
  })
}

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage({ viewport: VIEWPORT })
  await launch(page)
  await enableAgentApi(page)
  template = await readDocument(page)
})
test.afterAll(async () => {
  await page.close()
})

let shrinkSteps: Step[] = []
let enlargeSteps: Step[] = []
let deepestDrawn = 0

// Spec: FR-016, ZE-1, ZE-2, ZE-4, ZE-5
test('DFC-647: each vertical shrink changes the picture until the end; at the end it writes nothing and shows the percentage with the min word', async () => {
  test.setTimeout(400_000)
  shrinkSteps = await sweep(SHRINK)
  const moving = shrinkSteps.slice(0, -1)
  const end = shrinkSteps[shrinkSteps.length - 1]
  const silent = moving.filter((step) => !step.pictureChanged)
  test.info().annotations.push({
    type: 'measured',
    description: `${moving.length} shrinks moved ${JSON.stringify(shrinkSteps[0]?.before)} to ${JSON.stringify(end?.after)}; ${silent.length} of them left the picture unchanged; the press at the end wrote ${JSON.stringify(end?.before) !== JSON.stringify(end?.after)} and showed "${end?.message}"`,
  })
  expect(moving.length, 'premise: the startup document could be shrunk').toBeGreaterThan(0)
  expect(silent.map((step) => `${JSON.stringify(step.before)} -> ${JSON.stringify(step.after)}`), 'every written shrink changes the picture').toEqual([])
  expect(end?.pictureChanged, 'the press at the end leaves the picture').toBe(false)
  expect(end?.message ?? '', 'the message shows the vertical zoom in percent').toMatch(/\d+\s*%/)
  expect(endWords('min').some((word) => (end?.message ?? '').includes(word)), `the message "${end?.message}" carries the min word`).toBe(true)
})

// Spec: FR-016, ZE-3, ZE-5, ZE-6, FR-018
test('DFC-1010: from the shrinking end each vertical enlarge changes the picture until the end, and the end shows the max word', async () => {
  test.setTimeout(400_000)
  enlargeSteps = []
  for (let i = 0; i < 80; i += 1) {
    const before = await verticalZoomOf()
    const svg = await drawnSvg()
    await pressEntrance(ENLARGE)
    const message = await scaleMessage()
    const after = await verticalZoomOf()
    deepestDrawn = Math.max(deepestDrawn, ...(await drawnRows()).map((row) => row.depth))
    enlargeSteps.push({ before, after, pictureChanged: (await drawnSvg()) !== svg, message })
    if (JSON.stringify(before) === JSON.stringify(after)) break
  }
  const moving = enlargeSteps.slice(0, -1)
  const end = enlargeSteps[enlargeSteps.length - 1]
  const silent = moving.filter((step) => !step.pictureChanged)
  test.info().annotations.push({
    type: 'measured',
    description: `${moving.length} enlarges moved ${JSON.stringify(enlargeSteps[0]?.before)} to ${JSON.stringify(end?.after)}; ${silent.length} left the picture unchanged; the end showed "${end?.message}"`,
  })
  expect(JSON.stringify(end?.before), 'premise: the enlarges reached an end').toBe(JSON.stringify(end?.after))
  expect(silent.map((step) => `${JSON.stringify(step.before)} -> ${JSON.stringify(step.after)}`), 'every written enlarge changes the picture (ZE-6)').toEqual([])
  expect(endWords('max').some((word) => (end?.message ?? '').includes(word)), `the message "${end?.message}" carries the max word`).toBe(true)
})

// Spec: FR-018, FR-016, S-87, S-88, S-125, TD-4
test('DFC-642: with the vertical zoom enlarged to its end, the startup document draws its depth-5 task groups', async () => {
  test.setTimeout(300_000)
  const zoom = await verticalZoomOf()
  // Why: the panel holds only the task groups inside the window, so the depth-5 ones are looked for by scrolling down.
  const lanes = await lanesOf()
  await page.mouse.move((lanes.left + lanes.right) / 2, (lanes.top + lanes.bottom) / 2)
  let scrolls = 0
  let last = ''
  for (let up = 0; up < 60; up += 1) {
    const before = (await drawnRows()).map((row) => row.id).join(',')
    await page.mouse.wheel(0, -1200)
    await settle(page)
    deepestDrawn = Math.max(deepestDrawn, ...(await drawnRows()).map((row) => row.depth))
    if ((await drawnRows()).map((row) => row.id).join(',') === before) break
  }
  for (; scrolls < 60 && deepestDrawn < 5; scrolls += 1) {
    await page.mouse.wheel(0, 600)
    await settle(page)
    const rows = await drawnRows()
    deepestDrawn = Math.max(deepestDrawn, ...rows.map((row) => row.depth))
    const seen = rows.map((row) => row.id).join(',')
    if (seen === last) break
    last = seen
  }
  test.info().annotations.push({
    type: 'measured',
    description: `vertical zoom at the enlarging end ${JSON.stringify(zoom)}; deepest drawn depth ${deepestDrawn} (seen during the enlarges, at the top of the panel and over ${scrolls} wheel scrolls down)`,
  })
  // Why: the startup document holds task groups of depth 5, and S-125 allows depth 5.
  expect(deepestDrawn, 'the vertical zoom alone draws depth 5').toBeGreaterThanOrEqual(5)
})

// Why: one task group of ten stacked tasks and a quiet one below it; the stacked band is the tallest band, it is on
// the screen, and on a low window its band reaches the Task Group Lanes before the names reach the text ceiling.
const stackedDocument = (settings: Record<string, unknown> = {}, isViewFixed = true): string => {
  const style = (template.scheduleData.tasks[0]?.['grs'] as { style: unknown }).style
  const crowded = '5c7a7000-0000-4000-8000-000000000628'
  const quiet = '5c7a7000-0000-4000-8000-000000000629'
  const tasks: Record<string, unknown>[] = Array.from({ length: 10 }, (_x, i) => ({
    uid: i + 1,
    name: `Stacked ${i + 1}`,
    start: `2026-03-${String(2 + (i % 3)).padStart(2, '0')}T08:00:00`,
    finish: `2026-03-${String(12 + (i % 5)).padStart(2, '0')}T17:00:00`,
    milestone: false,
    percentComplete: 0,
    siblingIndex: i,
    grs: { style, taskGroupId: crowded },
  }))
  tasks.push({ uid: 30, name: 'Alone', start: '2026-03-02T08:00:00', finish: '2026-03-06T17:00:00', milestone: false, percentComplete: 0, siblingIndex: 10, grs: { style, taskGroupId: quiet } })
  const groups = [{ id: crowded, name: 'Crowded', siblingIndex: 0, style: { color: { type: 'theme' } } }, { id: quiet, name: 'Quiet', siblingIndex: 1, style: { color: { type: 'theme' } } }]
  // Why: a fixed view, so the screen is drawn at the saved day width rather than at the fit's (OP-10).
  const view = { dayWidthPx: 24, scrollPosition: { type: 'fixed', leftEdgeDay: '2026-02-23', leftEdgeDayOffsetPercent: 0, topEdgeTaskGroupId: crowded, topEdgeTaskGroupOffsetPercent: 0 } }
  return documentWith(groups, tasks, isViewFixed ? { ...view, ...settings } : settings)
}

// Why: four top task groups, each over three children, each over two grandchildren, one task apiece: forty task
// groups whose depths 1 to 3 fit some windows and not others.
const treeDocument = (): string => {
  const style = (template.scheduleData.tasks[0]?.['grs'] as { style: unknown }).style
  const groups: Record<string, unknown>[] = []
  const tasks: Record<string, unknown>[] = []
  const add = (id: string, name: string, parent: string | null, sibling: number): void => {
    groups.push({ id, name, siblingIndex: sibling, style: { color: { type: 'theme' } }, ...(parent === null ? {} : { parentTaskGroupId: parent }) })
    const uid = tasks.length + 1
    tasks.push({ uid, name: `Work ${uid}`, start: `2026-03-${String(2 + (uid % 4) * 7).padStart(2, '0')}T08:00:00`, finish: `2026-03-${String(4 + (uid % 4) * 7).padStart(2, '0')}T17:00:00`, milestone: false, percentComplete: 0, siblingIndex: uid, grs: { style, taskGroupId: id } })
  }
  const idOf = (a: number, b: number, c: number): string => `5c7a7000-0000-4000-8000-${String(900000 + a * 100 + b * 10 + c).padStart(12, '0')}`
  for (let a = 1; a <= 4; a += 1) {
    add(idOf(a, 0, 0), `Top ${a}`, null, a - 1)
    for (let b = 1; b <= 3; b += 1) {
      add(idOf(a, b, 0), `Mid ${a}.${b}`, idOf(a, 0, 0), b - 1)
      for (let c = 1; c <= 2; c += 1) add(idOf(a, b, c), `Leaf ${a}.${b}.${c}`, idOf(a, b, 0), c - 1)
    }
  }
  return documentWith(groups, tasks)
}

let erpOpened = false
const openErp = async (): Promise<void> => {
  if (erpOpened) return
  await page.setViewportSize(VIEWPORT)
  await openByDrop(page, 'sample-large-erp-program.ja.xml', readSample('sample-large-erp-program.ja.xml'))
  erpOpened = true
}

// Spec: OP-10, FR-055, ZE-1, ZE-2
test('DFC-1009: right after opening, one vertical shrink draws no task group that was not drawn and no deeper one', async () => {
  test.setTimeout(300_000)
  await page.setViewportSize(VIEWPORT)
  await openByDrop(page, 'press-a7-1009.json', treeDocument())
  erpOpened = false
  const before = await drawnRows()
  const zoomBefore = await verticalZoomOf()
  await pressEntrance(SHRINK)
  const after = await drawnRows()
  const ids = new Set(before.map((row) => row.id))
  const added = after.filter((row) => !ids.has(row.id))
  test.info().annotations.push({
    type: 'measured',
    description: `opened at ${JSON.stringify(zoomBefore)} drawing ${before.length} task groups (deepest ${Math.max(...before.map((r) => r.depth))}); after one IC-14 ${JSON.stringify(await verticalZoomOf())} drawing ${after.length} (deepest ${Math.max(...after.map((r) => r.depth))}), ${added.length} newly drawn`,
  })
  expect(Math.max(...before.map((r) => r.depth)), 'premise: the opening draws more than depth 1').toBeGreaterThan(1)
  expect(added.map((row) => `${row.id} depth ${row.depth}`), 'a shrink draws no task group the opening did not').toEqual([])
  expect(Math.max(...after.map((r) => r.depth))).toBeLessThanOrEqual(Math.max(...before.map((r) => r.depth)))
})

// Spec: FR-039, PI-35, DS-1
test('DFC-622: display scale steps keep the task group at the vertical middle of the Task Group Lanes, and the date at the horizontal middle', async () => {
  test.setTimeout(300_000)
  await openErp()
  await pressEntrance(ENLARGE)
  await pressEntrance(ENLARGE)
  const lanes0 = await lanesOf()
  await page.mouse.move((lanes0.left + lanes0.right) / 2, (lanes0.top + lanes0.bottom) / 2)
  for (let i = 0; i < 4; i += 1) {
    await page.mouse.wheel(0, 300)
    await settle(page)
  }
  const read = async (): Promise<{ id: string; share: number; day: number; perDay: number }> => {
    const lanes = await lanesOf()
    const cy = (lanes.top + lanes.bottom) / 2
    const cx = (lanes.left + lanes.right) / 2
    const row = (await drawnRows()).find((one) => one.top <= cy && cy < one.bottom)
    const axis = await dayAxis(page)
    return { id: row?.id ?? '', share: row === undefined ? Number.NaN : (cy - row.top) / (row.bottom - row.top), day: axis.dayOf(cx), perDay: axis.xOf(1) - axis.xOf(0) }
  }
  const readings = [await read()]
  const presses = [DISPLAY_SCALE_UP, DISPLAY_SCALE_UP, DISPLAY_SCALE_DOWN, DISPLAY_SCALE_DOWN, DISPLAY_SCALE_DOWN, DISPLAY_SCALE_DOWN, DISPLAY_SCALE_UP, DISPLAY_SCALE_UP]
  const scales: number[] = [Number((await readDocument(page)).documentSettings['displayScaleRatio'])]
  for (const icon of presses) {
    await page.mouse.move(VIEWPORT.width / 2, 14)
    await nextPaint(page)
    await pressEntrance(icon)
    readings.push(await read())
    scales.push(Number((await readDocument(page)).documentSettings['displayScaleRatio']))
  }
  test.info().annotations.push({
    type: 'measured',
    description: readings.map((r, i) => `scale ${scales[i]}: row ${r.id.slice(0, 8)} share ${r.share.toFixed(3)} day ${r.day.toFixed(3)}`).join('; '),
  })
  expect(new Set(scales).size, 'premise: the display scale moved').toBeGreaterThan(2)
  const first = readings[0]
  expect(first?.id, 'premise: a task group stands at the middle').not.toBe('')
  for (const [i, r] of readings.entries()) {
    expect(r.id, `scale ${scales[i]}: the same task group at the vertical middle`).toBe(first?.id)
    expect(Math.abs(r.share - (first?.share ?? 0)), `scale ${scales[i]}: the same place inside it`).toBeLessThan(0.05)
    expect(Math.abs(r.day - (first?.day ?? 0)) * r.perDay, `scale ${scales[i]}: the same date at the horizontal middle (px)`).toBeLessThan(2)
  }
  await pressEntrance(FIT)
})

// Spec: FR-055, IMPS-808, IMPS-809, LF-16, HF-19, T-068
test('DFC-621, DFC-972, DFC-792: after the fit, on windows from 1080 to 420 px, the drawn task groups and the buttons of the last one fit in the Task Group Lanes', async () => {
  test.setTimeout(400_000)
  await page.setViewportSize(VIEWPORT)
  await openByDrop(page, 'press-a7-fit.json', treeDocument())
  erpOpened = false
  const seen: string[] = []
  const depths: number[] = []
  for (const height of [1080, 900, 760, 640, 520, 420]) {
    await page.setViewportSize({ width: VIEWPORT.width, height })
    await settle(page)
    await pressEntrance(FIT)
    const rows = await drawnRows()
    const lanes = await lanesOf()
    const last = rows.reduce((a, b) => (b.bottom > a.bottom ? b : a), rows[0] ?? { id: '', depth: 0, top: 0, bottom: 0 })
    const deepest = Math.max(...rows.map((r) => r.depth))
    // Why: a task group's buttons are drawn while the pointer is on its name (HF-6); their lattice is what LF-16 keeps room for.
    const name = await boxOf(`[data-role="Task Group Title Tree"] [data-group-id="${last.id}"] > span`)
    if (name !== null) await page.mouse.move(name.x + 3, Math.min(name.y + 3, lanes.bottom - 2))
    await nextPaint(page)
    const lattice = await page.evaluate((id) => {
      const row = document.querySelector(`[data-role="Task Group Title Tree"] [data-group-id="${id}"]`)
      return Math.max(...Array.from(row?.querySelectorAll('[data-task-group-control-ground], [data-row-folding-grid], [data-icon]') ?? []).map((one) => one.getBoundingClientRect().bottom))
    }, last.id)
    depths.push(deepest)
    seen.push(`${height}px: depth ${deepest}, ${rows.length} task groups, last bottom ${last.bottom.toFixed(1)}, buttons bottom ${lattice.toFixed(1)}, lanes bottom ${lanes.bottom.toFixed(1)}, zoom ${JSON.stringify(await verticalZoomOf())}`)
    expect(rows.length, `${height}: premise: task groups are drawn`).toBeGreaterThan(0)
    if (deepest > 1) {
      expect(last.bottom, `${height}: the last task group is inside the lanes`).toBeLessThanOrEqual(lanes.bottom + 0.5)
      expect(lattice, `${height}: the last task group's buttons are inside the lanes (LF-16)`).toBeLessThanOrEqual(lanes.bottom + 0.5)
    }
  }
  await page.setViewportSize(VIEWPORT)
  await settle(page)
  test.info().annotations.push({ type: 'measured', description: seen.join('; ') })
  expect(depths.filter((d) => d > 1).length, 'premise: some windows fit more than depth 1').toBeGreaterThan(0)
  expect(new Set(depths).size, 'premise: the windows fit different depths').toBeGreaterThan(1)
})

// Spec: FR-016, BC-1, BC-3, BC-4, BC-5, S-238, S-239, S-36, S-38, S-236
test('DFC-628: on a 400 px window a document of ten stacked tasks in one task group stops the vertical enlarge at one zoom from any start', async () => {
  test.setTimeout(400_000)
  await page.setViewportSize({ width: VIEWPORT.width, height: 400 })
  await openByDrop(page, 'press-a7-628.json', stackedDocument())
  erpOpened = false
  await sweep(SHRINK)
  const fromBottom = (await sweep(ENLARGE)).slice(-1)[0]?.after
  await pressEntrance(SHRINK)
  await pressEntrance(SHRINK)
  await pressEntrance(SHRINK)
  const middle = await verticalZoomOf()
  const fromMiddle = (await sweep(ENLARGE)).slice(-1)[0]?.after
  const half = 1 + ((fromBottom?.ratio ?? 1) - 1) / 2
  await openByDrop(page, 'press-a7-628b.json', stackedDocument({ verticalZoom: { ratio: half, automaticallyShownDepth: 4 } }))
  const opened = await verticalZoomOf()
  const fromOpened = (await sweep(ENLARGE)).slice(-1)[0]?.after
  const message = await scaleMessage()
  const lanes = await lanesOf()
  const tallest = Math.max(...(await bandHeights()))
  const fonts = await nameFonts()
  const textCeiling = settingNumber('T-201', 'S-36') * settingNumber('T-201', 'S-38') * settingNumber('T-206', 'S-236')
  await page.setViewportSize(VIEWPORT)
  await settle(page)
  test.info().annotations.push({
    type: 'measured',
    description: `window 1920x400, fixed view: from the shrinking end stopped at ${JSON.stringify(fromBottom)}; from ${JSON.stringify(middle)} at ${JSON.stringify(fromMiddle)}; opened at ${JSON.stringify(opened)} stopped at ${JSON.stringify(fromOpened)}; message "${message}"; at the stop tallest band ${tallest.toFixed(2)}px, lanes ${(lanes.bottom - lanes.top).toFixed(2)}px, task name fonts max ${Math.max(...fonts).toFixed(2)}px against the text ceiling ${textCeiling.toFixed(2)}px`,
  })
  expect(fromBottom?.ratio ?? 0, 'premise: the enlarge moved the vertical zoom').toBeGreaterThan(1)
  expect(Math.max(...fonts), 'premise: the text ceiling did not stop it, so the band side did').toBeLessThan(textCeiling - 0.02)
  expect(Math.abs((fromMiddle?.ratio ?? 0) - (fromBottom?.ratio ?? 0)), 'the stop from the middle is the stop from the end').toBeLessThanOrEqual(1e-6)
  expect(Math.abs((fromOpened?.ratio ?? 0) - (fromBottom?.ratio ?? 0)), 'the stop from an opened middle zoom is the same').toBeLessThanOrEqual(1e-6)
})

// Spec: MK-4, ZE-3, IMPS-1484
// Why: the zoom keeps the point under the pointer, so from the lanes middle the grown band leaves the top and is cut.
const altWheelToTheEnd = async (deltaY: number, limit = 80): Promise<VerticalZoom> => {
  const lanes = await lanesOf()
  await page.mouse.move((lanes.left + lanes.right) / 2, lanes.top + 1)
  let before = await verticalZoomOf()
  for (let i = 0; i < limit; i += 1) {
    await page.keyboard.down('Alt')
    await page.mouse.wheel(0, deltaY)
    await page.keyboard.up('Alt')
    await settle(page)
    const after = await verticalZoomOf()
    if (JSON.stringify(after) === JSON.stringify(before)) return after
    before = after
  }
  throw new Error(`the Alt wheel ${deltaY} never reached an end in ${limit} turns`)
}

// Spec: FR-016, BC-2, BC-5, S-36, S-38, S-236
test('DFC-374: on a 340 px window with a fixed view, the Alt wheel enlarge stops where the tallest band reaches the Task Group Lanes, below the text ceiling', async () => {
  test.setTimeout(400_000)
  const textCeiling = settingNumber('T-201', 'S-36') * settingNumber('T-201', 'S-38') * settingNumber('T-206', 'S-236')
  await page.setViewportSize({ width: VIEWPORT.width, height: 340 })
  await openByDrop(page, 'press-a7-374.json', stackedDocument())
  const atOne = Math.max(...(await bandHeights()))
  await altWheelToTheEnd(120)
  const stopped = await altWheelToTheEnd(-120)
  const lanes = await lanesOf()
  const tallest = Math.max(...(await bandHeights()))
  const fonts = await nameFonts()
  const message = await scaleMessage()
  await page.setViewportSize(VIEWPORT)
  await settle(page)
  test.info().annotations.push({
    type: 'measured',
    description: `window 1920x340, ten stacked tasks, fixed view at 24 px a day: tallest band ${atOne.toFixed(2)}px as opened; stopped at ${JSON.stringify(stopped)}, message "${message}"; Task Group Lanes ${(lanes.bottom - lanes.top).toFixed(2)}px; tallest band ${tallest.toFixed(2)}px; task name fonts max ${Math.max(...fonts).toFixed(2)}px against the text ceiling ${textCeiling.toFixed(2)}px`,
  })
  expect(Number.isFinite(textCeiling), 'premise: S-36, S-38 and S-236 state numbers').toBe(true)
  expect(atOne, 'premise: the stacked band is lower than the lanes as opened').toBeLessThan(lanes.bottom - lanes.top)
  expect(fonts.length, 'premise: task names are drawn').toBeGreaterThan(0)
  expect(Math.max(...fonts), 'the stop is below the text ceiling').toBeLessThan(textCeiling - 0.02)
  expect(tallest, 'at the stop the tallest band reaches the Task Group Lanes (BC-2, BC-5)').toBeGreaterThanOrEqual(lanes.bottom - lanes.top - 0.5)
  expect(tallest, 'and stops there rather than going on').toBeLessThan((lanes.bottom - lanes.top) * 1.05)
})

// Spec: FR-016, BC-2, BC-5, OP-10, S-77
test('DFC-374 probe: on a 340 px window in the fit view, the Alt wheel enlarge stops where the tallest band reaches the Task Group Lanes', async () => {
  test.setTimeout(400_000)
  await page.setViewportSize({ width: VIEWPORT.width, height: 340 })
  await openByDrop(page, 'press-a7-374b.json', stackedDocument({}, false))
  const stopped = await altWheelToTheEnd(-120)
  const lanes = await lanesOf()
  const tallest = Math.max(...(await bandHeights()))
  const saved = (await readDocument(page)).documentSettings['dayWidthPx']
  const axis = await dayAxis(page)
  await page.setViewportSize(VIEWPORT)
  await settle(page)
  test.info().annotations.push({ type: 'measured', description: `fit view: stopped at ${JSON.stringify(stopped)}; lanes ${(lanes.bottom - lanes.top).toFixed(2)}px; tallest band ${tallest.toFixed(2)}px; saved dayWidthPx ${saved}; drawn day width ${(axis.xOf(1) - axis.xOf(0)).toFixed(3)}px` })
  expect(tallest).toBeGreaterThanOrEqual(lanes.bottom - lanes.top - 0.5)
})
