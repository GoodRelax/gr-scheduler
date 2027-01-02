// File: press-a2-time-axis.test: Press (prebeta 2026-12): ledger rows at jissoku-machi pressed on the shipped build dist/index.html. Spec-only.
import { expect, test, type Page } from '@playwright/test'
import { bare, specTable } from '../../contract/spec-table'
import { VIEWPORT, dayAxis, dayNumber, launch, openByDrop, readSample, settle } from '../../use-case/uc-harness'
import { rowOf } from '../sws-case'
import { grsJsonFileOf, heldDocumentOf } from '../../fixtures/grs-json-file-document'

test.describe.configure({ mode: 'serial', timeout: 240_000 })

const numberIn = (cell: string): number => Number(/-?\d+(?:\.\d+)?/.exec(cell.replace(/`/g, ''))?.[0] ?? 'NaN')
const s201 = (id: string): number => numberIn(rowOf(specTable('T-201'), id).by['\u65e2\u5b9a\u5024'] ?? '')
const s206 = (id: string): number => numberIn(rowOf(specTable('T-206'), id).by['\u65e2\u5b9a'] ?? '')
const s209 = (id: string): string => bare(rowOf(specTable('T-209'), id).cells[1] ?? '')
const HOUR_MS = 3_600_000
const DAY_MS = 86_400_000

// Spec: S-580
const WORKING_SPANS = s209('S-580')
  .split(',')
  .map((span) => span.trim().split('-').map((t) => Number(t.split(':')[0]) + Number(t.split(':')[1]) / 60) as [number, number])

const GROUP = 'a2000000-0000-4000-8000-000000000001'
const GROUP_B = 'a2000000-0000-4000-8000-000000000002'
type Task = { uid: number; name: string; start: string; finish: string; actualStart?: string; actualFinish?: string; percentComplete?: number; milestone?: boolean; group?: string }
const STYLE = { taskShape: 'rectangle', fill: { color: { type: 'theme' }, opacityPercent: 100 }, stroke: { color: { type: 'theme' }, opacityPercent: 100, widthPx: 1 } }
const SAMPLE = heldDocumentOf(JSON.parse(readSample('Three-Year Product Plan.json'))) as { scheduleData: Record<string, any>; documentSettings: Record<string, any> }

const documentOf = (tasks: Task[], settings: Record<string, unknown>, leftEdgeDay: string, calendars?: unknown): string => {
  const d = JSON.parse(JSON.stringify(SAMPLE)) as typeof SAMPLE
  d.scheduleData['taskGroups'] = [
    { id: GROUP, name: 'Row A', siblingIndex: 0, style: { color: { type: 'theme' } } },
    { id: GROUP_B, name: 'Row B', siblingIndex: 1, style: { color: { type: 'theme' } } },
  ]
  d.scheduleData['tasks'] = tasks.map((one, i) => {
    const { group, ...rest } = one
    return { milestone: false, siblingIndex: i, ...rest, grs: { taskGroupId: group ?? GROUP, style: STYLE } }
  })
  delete d.scheduleData['resources']
  delete d.scheduleData['assignments']
  d.scheduleData['highestIssuedUid'] = 900
  if (calendars !== undefined) d.scheduleData['calendars'] = calendars
  d.scheduleData['project'] = { ...d.scheduleData['project'], statusDate: '2026-04-07T12:00:00' }
  d.documentSettings = {
    ...d.documentSettings,
    ...settings,
    scrollPosition: { type: 'fixed', leftEdgeDay, leftEdgeDayOffsetPercent: 0, topEdgeTaskGroupId: GROUP, topEdgeTaskGroupOffsetPercent: 0 },
  }
  return JSON.stringify(grsJsonFileOf(d))
}

let page: Page
let opened = 0
const open = async (tasks: Task[], settings: Record<string, unknown>, leftEdgeDay: string, calendars?: unknown): Promise<void> => {
  opened += 1
  await openByDrop(page, `press-a2-time-${opened}.json`, documentOf(tasks, settings, leftEdgeDay, calendars))
}

type Lanes = { x: number; y: number; right: number; bottom: number }
const lanes = (): Promise<Lanes> =>
  page.evaluate(() => {
    const svg = document.querySelector('[data-role="Schedule Canvas"] svg') as SVGSVGElement
    const r = (svg.querySelector('[data-figure="ruler-ground"]') as Element).getBoundingClientRect()
    const clip = svg.querySelector('clipPath[id^="grs-ground-clip"] rect') as Element
    const m = svg.getScreenCTM() as DOMMatrix
    const c = { bottom: m.d * (Number(clip.getAttribute('y')) + Number(clip.getAttribute('height'))) + m.f }
    return { x: r.x, y: r.bottom, right: r.right, bottom: c.bottom }
  })

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage({ viewport: VIEWPORT, locale: 'en-US' })
  await launch(page)
})
test.afterAll(async () => {
  await page.close()
})

// Why: hour ticks carry their minute number since 1970-01-01 (the day ticks carry the day number), so they give the time axis.
const timeAxis = async (): Promise<{ xOf: (ms: number) => number; msOf: (x: number) => number }> => {
  const ticks = await page.evaluate(() =>
    [...document.querySelectorAll('[data-figure^="ruler-hour-tick-"]')]
      .map((e) => ({ hour: Number((e.getAttribute('data-figure') ?? '').slice('ruler-hour-tick-'.length)) / 60, x: e.getBoundingClientRect().x }))
      .filter((t) => Number.isFinite(t.hour)),
  )
  if (ticks.length >= 2) {
    ticks.sort((a, b) => a.hour - b.hour)
    const a = ticks[0]!
    const b = ticks[ticks.length - 1]!
    const perHour = (b.x - a.x) / (b.hour - a.hour)
    return { xOf: (ms) => a.x + (ms / HOUR_MS - a.hour) * perHour, msOf: (x) => (a.hour + (x - a.x) / perHour) * HOUR_MS }
  }
  const days = await dayAxis(page)
  return { xOf: (ms) => days.xOf(ms / DAY_MS), msOf: (x) => days.dayOf(x) * DAY_MS }
}
const shaded = (points: { x: number; y: number }[]): Promise<boolean[]> =>
  page.evaluate((given: { x: number; y: number }[]) => {
    const shade = document.querySelector('[data-figure="non-working-days"]') as SVGGraphicsElement | null
    if (!shade) return given.map(() => false)
    const m = shade.getScreenCTM() as DOMMatrix
    const boxes: { left: number; right: number; top: number; bottom: number }[] = []
    for (const run of (shade.getAttribute('d') ?? '').split(/(?=M)/)) {
      const xs: number[] = []
      const ys: number[] = []
      for (const [, cmd, a, b] of run.matchAll(/([MHVL])\s*(-?[\d.]+)(?:[ ,]+(-?[\d.]+))?/g)) {
        if (cmd === 'H') xs.push(Number(a))
        else if (cmd === 'V') ys.push(Number(a))
        else {
          xs.push(Number(a))
          ys.push(Number(b))
        }
      }
      if (xs.length && ys.length) boxes.push({ left: m.a * Math.min(...xs) + m.e, right: m.a * Math.max(...xs) + m.e, top: m.d * Math.min(...ys) + m.f, bottom: m.d * Math.max(...ys) + m.f })
    }
    return given.map((p) => boxes.some((r) => p.x > r.left && p.x < r.right && p.y > r.top && p.y < r.bottom))
  }, points)
const isWorkingHour = (ms: number): boolean => {
  const d = new Date(ms)
  if ([0, 6].includes(d.getUTCDay())) return false
  const h = d.getUTCHours() + d.getUTCMinutes() / 60
  return WORKING_SPANS.some(([from, to]) => h >= from && h < to)
}
const TIMED: Task[] = [
  { uid: 1, name: 'Timed A', start: '2026-04-06T09:00:00', finish: '2026-04-06T13:00:00' },
  { uid: 2, name: 'Timed B', start: '2026-04-07T10:00:00', finish: '2026-04-08T15:00:00', group: GROUP_B },
]

// Spec: OD-1, OD-2, OD-6, FR-054
test('DFC-2467: in the hour stage the shading covers every hour outside the working hours, whatever the day width and the scroll', async () => {
  const results: string[] = []
  const wrong: string[] = []
  for (const [width, left] of [[600, '2026-04-06'], [750, '2026-04-06'], [900, '2026-04-06'], [1000, '2026-04-06'], [432, '2026-04-10']] as const) {
    const scale = width > 900 ? 2 : 1
    await open(TIMED, { isTimeOfDayVisible: true, dayWidthPx: width / scale, displayScaleRatio: scale }, left)
    const axis = await timeAxis()
    const area = await lanes()
    const y = (area.y + area.bottom) / 2
    const from = Math.ceil(axis.msOf(area.x + 2) / HOUR_MS)
    const to = Math.floor(axis.msOf(area.right - 2) / HOUR_MS)
    const hours = Array.from({ length: Math.max(0, to - from) }, (_, i) => (from + i + 0.5) * HOUR_MS)
    const inside = await shaded(hours.map((ms) => ({ x: axis.xOf(ms), y })))
    const off = hours.filter((ms, i) => inside[i] === isWorkingHour(ms))
    results.push(`${width} px/day from ${left}: ${hours.length} hours, ${off.length} off`)
    wrong.push(...off.slice(0, 3).map((ms) => `${width}: ${new Date(ms).toISOString().slice(0, 16)} shaded=${!isWorkingHour(ms) ? 'no' : 'yes'}`))
  }
  test.info().annotations.push({ type: 'measured', description: `${results.join('; ')}${wrong.length ? ' | ' + wrong.join(', ') : ''}` })
  expect(wrong, 'OD-1/OD-2: every hour outside the working hours, and only those, is shaded').toEqual([])
})

// Spec: OD-1, OD-2, FR-054
test('DFC-2468: without times, in the day stage the weekend is shaded at every day width, scrolled to a Friday', async () => {
  const results: string[] = []
  const wrong: string[] = []
  for (const width of [328, 450, 600, 765]) {
    await open(TIMED, { isTimeOfDayVisible: false, dayWidthPx: width }, '2026-04-10')
    const axis = await dayAxis(page)
    const area = await lanes()
    const y = (area.y + area.bottom) / 2
    const days = ['2026-04-10', '2026-04-11', '2026-04-12', '2026-04-13'].map(dayNumber).filter((d) => axis.xOf(d + 0.5) > area.x && axis.xOf(d + 0.5) < area.right)
    const inside = await shaded(days.map((d) => ({ x: axis.xOf(d + 0.5), y })))
    const want = days.map((d) => [0, 6].includes(new Date(d * DAY_MS).getUTCDay()))
    results.push(`${width} px/day: ${days.map((d, i) => `${new Date(d * DAY_MS).toISOString().slice(5, 10)}=${inside[i] ? 'shaded' : 'clear'}`).join(' ')}`)
    days.forEach((d, i) => {
      if (inside[i] !== want[i]) wrong.push(`${width}: ${new Date(d * DAY_MS).toISOString().slice(0, 10)}`)
    })
    expect(days.filter((_, i) => want[i]).length, `premise (${width}): a weekend day is on the screen`).toBeGreaterThan(0)
  }
  test.info().annotations.push({ type: 'measured', description: results.join('; ') })
  expect(wrong, 'OD-1: the weekend and only the weekend is shaded').toEqual([])
})

type HourLabel = { hour: number; x: number; right: number; y: number; font: number }
const hourLabels = (): Promise<HourLabel[]> =>
  page.evaluate(() =>
    [...document.querySelectorAll('[data-figure^="ruler-hour-label-"]')]
      .filter((e) => e.getClientRects().length > 0 && /^\d{1,2}$/.test((e.textContent ?? '').trim()))
      .map((e) => {
        const r = e.getBoundingClientRect()
        const t = (e.tagName.toLowerCase() === 'text' ? e : e.querySelector('text')) as SVGTextElement | null
        const m = t?.getScreenCTM()
        return { hour: Number((e.textContent ?? '').trim()), x: r.left, right: r.right, y: r.top, font: t ? parseFloat(getComputedStyle(t).fontSize) * (m ? Math.hypot(m.a, m.b) : 1) : NaN }
      })
      .sort((a, b) => a.x - b.x),
  )
// Spec: IMPS-712, S-83, S-30, S-135
const expectedStep = (perHour: number, font: number): number => {
  const need = 2 * font * s201('S-30') + s201('S-135')
  return [1, 2, 3].find((step) => step * perHour >= need) ?? 3
}

// Spec: IMPS-712, TM-5, RR-2
test('DFC-3848: hour numbers are thinned to the finest of 1, 2 or 3 hours that fits two digits; the holiday list scrolls under a heading row that stays', async () => {
  const results: string[] = []
  const wrong: string[] = []
  for (const width of [340, 360, 380, 450]) {
    await open(TIMED, { isTimeOfDayVisible: true, dayWidthPx: width }, '2026-04-06')
    const labels = await hourLabels()
    const axis = await timeAxis()
    const perHour = axis.xOf(HOUR_MS) - axis.xOf(0)
    const font = Math.max(...labels.map((l) => l.font))
    const steps = [...new Set(labels.slice(1).map((l, i) => (l.hour - labels[i]!.hour + 24) % 24))]
    const want = expectedStep(perHour, font)
    results.push(`${width} px/day (${perHour.toFixed(2)} px/h, font ${font.toFixed(2)}, two digits need ${(2 * font * s201('S-30') + s201('S-135')).toFixed(2)}): steps ${steps.join('/')} want ${want}`)
    if (steps.length !== 1 || steps[0] !== want) wrong.push(`${width}: ${steps.join('/')} want ${want}`)
  }
  const calendar = {
    uid: 1,
    name: 'Standard',
    isBaseCalendar: true,
    weekDays: [1, 2, 3, 4, 5, 6, 7].map((dayType) => ({ dayType, dayWorking: dayType !== 1 && dayType !== 7 })),
    exceptions: Array.from({ length: 40 }, (_, i) => {
      const day = new Date(Date.parse('2026-05-04T00:00:00Z') + i * 7 * DAY_MS).toISOString().slice(0, 10)
      return { name: `Closed ${i + 1}`, fromDate: `${day}T00:00:00`, toDate: `${day}T23:59:00`, dayWorking: false, type: 1 }
    }),
  }
  await open(TIMED, { isTimeOfDayVisible: false, dayWidthPx: 20 }, '2026-04-06', [calendar])
  await page.mouse.move(VIEWPORT.width / 2, 14)
  await page.click('[data-icon="IC-132"]')
  await page.waitForSelector('[data-role="Holiday Settings"] [data-holiday-list]')
  await settle(page)
  const tops = (): Promise<{ head: number; row: number; scrolled: number }> =>
    page.evaluate(() => {
      const list = document.querySelector('[data-role="Holiday Settings"] [data-holiday-list]') as HTMLElement
      const grid = list.firstElementChild as HTMLElement
      const cells = [...grid.children] as HTMLElement[]
      const columns = getComputedStyle(grid).gridTemplateColumns.split(' ').length
      return { head: cells[0]?.getBoundingClientRect().top ?? NaN, row: cells[columns * 3]?.getBoundingClientRect().top ?? NaN, scrolled: list.scrollTop }
    })
  const before = await tops()
  const box = await page.locator('[data-role="Holiday Settings"] [data-holiday-list]').boundingBox()
  await page.mouse.move((box?.x ?? 0) + (box?.width ?? 0) / 2, (box?.y ?? 0) + (box?.height ?? 0) / 2)
  await page.mouse.wheel(0, 300)
  await settle(page)
  const after = await tops()
  await page.click('[data-role="Holiday Settings"] [data-icon="IC-52"]')
  await settle(page)
  results.push(`holiday settings, 40 exception rows, wheel over the list: list scrollTop ${before.scrolled} -> ${after.scrolled}; heading row top ${before.head.toFixed(1)} -> ${after.head.toFixed(1)}; third row top ${before.row.toFixed(1)} -> ${after.row.toFixed(1)}`)
  test.info().annotations.push({ type: 'measured', description: results.join('; ') })
  expect(wrong, 'IMPS-712').toEqual([])
  expect(after.row, 'premise: the rows were scrolled').toBeLessThan(before.row - 10)
  expect(Math.abs(after.head - before.head), 'RR-2: the heading row stays').toBeLessThanOrEqual(0.5)
})

// Spec: TM-5, FR-017
test('DFC-2457: thinned hour numbers stand on the multiples of the step counted from hour 0', async () => {
  const results: string[] = []
  const wrong: string[] = []
  for (const width of [320, 345]) {
    await open(TIMED, { isTimeOfDayVisible: true, dayWidthPx: width }, '2026-04-06')
    const labels = await hourLabels()
    const steps = [...new Set(labels.slice(1).map((l, i) => (l.hour - labels[i]!.hour + 24) % 24))]
    const step = steps[0] ?? 1
    const off = labels.filter((l) => l.hour % step !== 0)
    results.push(`${width} px/day: step ${steps.join('/')}, hours ${labels.slice(0, 10).map((l) => l.hour).join(',')}`)
    if (off.length) wrong.push(`${width}: ${off.map((l) => l.hour).join(',')}`)
  }
  test.info().annotations.push({ type: 'measured', description: results.join('; ') })
  expect(results.some((r) => /step [23]/.test(r)), 'premise: a width thins the numbers').toBe(true)
  expect(wrong, 'TM-5: 0, 2, 4 ... or 0, 3, 6 ...').toEqual([])
})

// Spec: IMPS-715, T-376, FR-017
test('DFC-2515: with times shown, the left blank of the hour row carries the time zone abbreviation, right-aligned', async () => {
  await open(TIMED, { isTimeOfDayVisible: true, dayWidthPx: 400 }, '2026-04-06')
  const zone = specTable('T-376').rows.find((one) => bare(one.cells[0] ?? '') === 'UTC+00:00')
  const abbreviation = bare(zone?.cells[3] ?? '')
  const read = await page.evaluate((word: string) => {
    const panel = document.querySelector('[data-role="Task Group Panel"]')?.getBoundingClientRect()
    const hours = [...document.querySelectorAll('[data-figure^="ruler-hour-label-"]')].map((e) => e.getBoundingClientRect())
    const hit = [...document.querySelectorAll('body *')]
      .filter((e) => e.children.length === 0 && (e.textContent ?? '').trim() === word)
      .map((e) => {
        const range = document.createRange()
        range.selectNodeContents(e)
        return range.getBoundingClientRect()
      })
    return { panel: panel ? { left: panel.left, right: panel.right, top: panel.top } : null, hourRow: hours[0] ? { top: hours[0].top, bottom: hours[0].bottom } : null, hit: hit.map((r) => ({ left: r.left, right: r.right, top: r.top, bottom: r.bottom })) }
  }, abbreviation)
  test.info().annotations.push({ type: 'measured', description: `abbreviation of UTC+00:00 in T-376: ${abbreviation}; found ${JSON.stringify(read.hit)}; panel ${JSON.stringify(read.panel)}; hour row ${JSON.stringify(read.hourRow)}` })
  expect(abbreviation, 'premise: T-376 names the abbreviation').not.toBe('')
  expect(read.panel, 'premise: the task group panel is on the screen').not.toBeNull()
  expect(read.hourRow, 'premise: the hour row is printed').not.toBeNull()
  const inBlank = read.hit.filter((r) => read.panel && read.hourRow && r.left >= read.panel.left - 1 && r.right <= read.panel.right + 1 && r.top < read.hourRow.bottom && r.bottom > read.hourRow.top)
  expect(inBlank.length, 'IMPS-715: the abbreviation stands in the blank left of the hour row').toBe(1)
  expect(read.panel!.right - inBlank[0]!.right, 'IMPS-715: right-aligned').toBeLessThanOrEqual(12)
})

// Spec: DM-3, DM-1, S-585, FR-158
test('DFC-2524: with times shown, the dummy actual of a timed task stands at the planned start time and is one hour (S-585) or the mark wide', async () => {
  await open([{ uid: 1, name: 'Not started', start: '2026-04-07T10:00:00', finish: '2026-04-07T16:00:00' }], { isTimeOfDayVisible: true, dayWidthPx: 400 }, '2026-04-06')
  const axis = await timeAxis()
  const dummy = await page.evaluate(() => {
    const e = document.querySelector('[data-figure="task-1-dummies"]')
    if (!e) return null
    const r = e.getBoundingClientRect()
    return { left: r.left, right: r.right }
  })
  const plan = await page.evaluate(() => document.querySelector('[data-figure="task-1-plan"]')?.getBoundingClientRect().left ?? NaN)
  const start = Date.parse('2026-04-07T10:00:00Z')
  const hourWide = axis.xOf(start + s206('S-585') * 60_000) - axis.xOf(start)
  test.info().annotations.push({ type: 'measured', description: `dummy ${dummy ? `${dummy.left.toFixed(2)}..${dummy.right.toFixed(2)} (${(dummy.right - dummy.left).toFixed(2)} px)` : 'not drawn'}; 10:00 at ${axis.xOf(start).toFixed(2)}, plan left ${plan.toFixed(2)}; S-585 (${s206('S-585')} min) = ${hourWide.toFixed(2)} px` })
  expect(dummy, 'premise: the dummy is drawn').not.toBeNull()
  if (dummy === null) return
  expect(Math.abs(dummy.left - axis.xOf(start)), 'DM-1: at the planned start time, not at 0:00').toBeLessThanOrEqual(1)
  expect(dummy.right - dummy.left, 'DM-3: at least the S-585 width').toBeGreaterThanOrEqual(hourWide - 1)
})

// Spec: RV-1, RV-6, FR-054
test('DFC-2450: without times, a bar whose end is written at 00:00:00 ends at the right edge of the day before', async () => {
  await open([{ uid: 1, name: 'Ends at midnight', start: '2026-04-06T08:00:00', finish: '2026-04-09T00:00:00', actualStart: '2026-04-06T08:00:00', actualFinish: '2026-04-09T00:00:00' }], { isTimeOfDayVisible: false, dayWidthPx: 40 }, '2026-04-01')
  const axis = await dayAxis(page)
  const read = await page.evaluate(() =>
    ['plan', 'actual'].map((part) => {
      const g = document.querySelector(`[data-figure="task-1-${part}"]`) as SVGGraphicsElement | null
      if (!g) return null
      const b = g.getBBox()
      const m = g.getScreenCTM() as DOMMatrix
      return { part, left: m.a * b.x + m.e, right: m.a * (b.x + b.width) + m.e }
    }),
  )
  const wantRight = axis.xOf(dayNumber('2026-04-09'))
  test.info().annotations.push({ type: 'measured', description: `${read.map((r) => (r ? `${r.part} ${r.left.toFixed(1)}..${r.right.toFixed(1)}` : 'missing')).join('; ')}; the end side day of 04-09T00:00 is 04-08, whose right edge is ${wantRight.toFixed(1)} (04-09 right edge ${axis.xOf(dayNumber('2026-04-10')).toFixed(1)})` })
  for (const r of read) {
    expect(r, 'premise: the bar is drawn').not.toBeNull()
    if (r) expect(Math.abs(r.right - wantRight), `RV-1/RV-6: ${r.part} ends at the right edge of 04-08`).toBeLessThanOrEqual(1)
  }
})

// Spec: ND-5, ND-4, TL-10, IC-103
test('DFC-1871 DFC-2036: dates on the name labels carry no year in a one-year document and a four-digit year (yyyy/m/d) in a document over two years', async () => {
  const results: string[] = []
  for (const twoYears of [false, true]) {
    await open([
      { uid: 1, name: 'First', start: '2026-06-03T08:00:00', finish: '2026-06-09T17:00:00' },
      { uid: 2, name: 'Second', start: twoYears ? '2027-01-05T08:00:00' : '2026-11-05T08:00:00', finish: twoYears ? '2027-01-08T17:00:00' : '2026-11-09T17:00:00', group: GROUP_B },
    ], { isTimeOfDayVisible: false, dayWidthPx: 3 }, '2026-05-20')
    if (!(await page.evaluate(() => (document.querySelector('[data-figure="task-1-label"]')?.textContent ?? '').includes('/')))) {
      await page.mouse.move(VIEWPORT.width / 2, 14)
      await page.click('[data-icon="IC-103"]')
      await settle(page)
    }
    const text = await page.evaluate(() => document.querySelector('[data-figure="task-1-label"]')?.textContent ?? '')
    results.push(`${twoYears ? 'two years' : 'one year'}: "${text}"`)
    if (twoYears) {
      expect(text, 'ND-5: yyyy/m/d, month and day not zero-filled').toContain('2026/6/3 - 2026/6/9')
    } else {
      expect(text, 'ND-5/ND-4: m/d without the year').toContain('6/3 - 6/9')
      expect(text).not.toMatch(/\d{2,4}\/6\/3/)
    }
  }
  test.info().annotations.push({ type: 'measured', description: results.join('; ') })
})

// Spec: OP-10, FR-016, MK-2
test('DFC-2113: a document with folded rows and no view place, drawn fitted, takes its first Ctrl+wheel step from the zoom it drew', async () => {
  const measure = async (folded: boolean): Promise<{ drawn: number; first: number; second: number }> => {
    const tasks: Task[] = [
      { uid: 1, name: 'Shown', start: '2026-04-06T08:00:00', finish: '2026-04-30T17:00:00' },
      { uid: 2, name: 'Under a fold', start: '2026-07-20T08:00:00', finish: '2026-07-24T17:00:00', group: 'a2000000-0000-4000-8000-000000000003' },
    ]
    const d = heldDocumentOf(JSON.parse(documentOf(tasks, { isTimeOfDayVisible: false }, '2026-04-06'))) as typeof SAMPLE
    delete d.documentSettings['scrollPosition']
    delete d.documentSettings['verticalZoom']
    d.scheduleData['taskGroups'] = [
      { id: GROUP, name: 'Row A', siblingIndex: 0, style: { color: { type: 'theme' } } },
      { id: GROUP_B, name: 'Row B', siblingIndex: 1, style: { color: { type: 'theme' } }, ...(folded ? { showMode: 'hiddenUntilZoomIn' } : {}) },
      { id: 'a2000000-0000-4000-8000-000000000003', name: 'Row C', siblingIndex: 0, parentTaskGroupId: GROUP_B, style: { color: { type: 'theme' } } },
    ]
    opened += 1
    await openByDrop(page, `press-a2-fit-${opened}.json`, JSON.stringify(grsJsonFileOf(d)))
    const width = async (): Promise<number> => {
      const axis = await dayAxis(page)
      return axis.xOf(1) - axis.xOf(0)
    }
    const area = await lanes()
    const drawn = await width()
    const notch = async (): Promise<number> => {
      await page.mouse.move((area.x + area.right) / 2, (area.y + area.bottom) / 2)
      await page.keyboard.down('Control')
      await page.mouse.wheel(0, -100)
      await page.keyboard.up('Control')
      await settle(page)
      return width()
    }
    const first = await notch()
    const second = await notch()
    return { drawn: +drawn.toFixed(4), first: +first.toFixed(4), second: +second.toFixed(4) }
  }
  const plain = await measure(false)
  const folded = await measure(true)
  test.info().annotations.push({ type: 'measured', description: `day width in px, drawn fitted -> after one Ctrl+wheel notch -> after a second notch: no folded row ${plain.drawn} -> ${plain.first} -> ${plain.second}; a folded row ${folded.drawn} -> ${folded.first} -> ${folded.second}` })
  const step = plain.second / plain.first
  expect(step, 'premise: a notch zooms in').toBeGreaterThan(1)
  expect(Math.abs(plain.first / plain.drawn - step), 'premise: with no folded row the first notch is one step from the drawn zoom').toBeLessThanOrEqual(0.02)
  expect(Math.abs(folded.first / folded.drawn - step), 'OP-10: with a folded row too, the first notch is one step from the drawn zoom').toBeLessThanOrEqual(0.02)
})

// Spec: FR-054, AT-82, AT-79, OD-1, PR-5
test('DFC-1964: a repeating exception day neither shades the chart nor takes days out of the working-day count', async () => {
  const calendar = {
    uid: 1,
    name: 'Standard',
    isBaseCalendar: true,
    weekDays: [1, 2, 3, 4, 5, 6, 7].map((dayType) => ({ dayType, dayWorking: dayType !== 1 && dayType !== 7 })),
    exceptions: [{ name: 'Yearly day', fromDate: '2020-04-08T00:00:00', toDate: '2030-04-08T23:59:00', dayWorking: false, type: 2 }],
  }
  await open([{ uid: 1, name: 'Done in one week', start: '2026-04-06T08:00:00', finish: '2026-04-10T17:00:00', actualStart: '2026-04-06T08:00:00', actualFinish: '2026-04-10T17:00:00' }], { isTimeOfDayVisible: false, dayWidthPx: 40 }, '2026-04-01', [calendar])
  const axis = await dayAxis(page)
  const area = await lanes()
  const days = ['2026-04-07', '2026-04-08', '2026-04-09', '2026-04-11'].map(dayNumber)
  const inside = await shaded(days.map((d) => ({ x: axis.xOf(d + 0.5), y: (area.y + area.bottom) / 2 })))
  const plan = await page.evaluate(() => {
    const e = document.querySelector('[data-figure="task-1-plan"]')
    if (!e) return null
    const r = e.getBoundingClientRect()
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
  })
  expect(plan, 'premise: the task is drawn').not.toBeNull()
  await page.mouse.dblclick(plan!.x, plan!.y)
  await page.waitForSelector('[data-role="Properties Panel"][data-showing="selection"] input[data-field-row="PR-5"]', { timeout: 5000 }).catch(() => undefined)
  await settle(page)
  const length = await page.evaluate(() => (document.querySelector('input[data-field-row="PR-5"]') as HTMLInputElement | null)?.value ?? null)
  await page.keyboard.press('Escape')
  await settle(page)
  test.info().annotations.push({ type: 'measured', description: `exception type 2 (repeating) 2020-04-08..2030-04-08: shaded 04-07 ${inside[0]}, 04-08 ${inside[1]}, 04-09 ${inside[2]}, Saturday 04-11 ${inside[3]}; actual length (PR-5) of Mon 04-06 08:00 .. Fri 04-10 17:00 = "${length}"` })
  expect(inside, 'OD-1: the repeating day is not shaded, the Saturday is').toEqual([false, false, false, true])
  expect(length, 'FR-054: the repeating day is no holiday in the count -- five working days').toBe('5')
})
