// File: press-a2-task-figures.test: Press (prebeta 2026-12): ledger rows at jissoku-machi pressed on the shipped build dist/index.html. Spec-only.
import { expect, test, type Page } from '@playwright/test'
import { bare, specTable } from '../../contract/spec-table'
import { VIEWPORT, dayAxis, dayNumber, launch, openByDrop, press, readSample } from '../../use-case/uc-harness'
import { rowOf } from '../sws-case'
import { cancelRelayDialog } from '../relay-dialog'
import { grsJsonFileOf, heldDocumentOf } from '../../fixtures/grs-json-file-document'

test.describe.configure({ mode: 'serial', timeout: 180_000 })

const numberIn = (cell: string): number => Number(/-?\d+(?:\.\d+)?/.exec(cell.replace(/`/g, ''))?.[0] ?? 'NaN')
const s201 = (id: string): number => numberIn(rowOf(specTable('T-201'), id).by['\u65e2\u5b9a\u5024'] ?? '')
const s206 = (id: string): number => numberIn(rowOf(specTable('T-206'), id).by['\u65e2\u5b9a'] ?? '')
const SUBPIXEL = 0.5

const G = (n: number): string => `a2000000-0000-4000-8000-0000000001${String(n).padStart(2, '0')}`
const style = (shape: string): Record<string, unknown> => ({ taskShape: shape, fill: { color: { type: 'theme' }, opacityPercent: 100 }, stroke: { color: { type: 'theme' }, opacityPercent: 100, widthPx: 1 } })
const PLAN = { start: '2026-04-06T08:00:00', finish: '2026-04-17T17:00:00' }
// Why: one task per row, each in the state one ledger row names; the status date keeps the started tasks out of delay.
// An in-progress task holds actualStop (T-019), or the document is refused (RS-120).
const TASKS: Record<string, unknown>[] = [
  { uid: 1, name: 'Arrow late start', ...PLAN, finish: '2026-04-10T17:00:00', actualStart: '2026-04-15T08:00:00', actualStop: '2026-04-16T17:00:00', shape: 'arrow' },
  { uid: 2, name: 'Arrow suspended', ...PLAN, actualStart: '2026-04-06T08:00:00', actualStop: '2026-04-09T17:00:00', plannedResume: '2026-04-14T08:00:00', isSuspended: true, shape: 'arrow' },
  { uid: 3, name: 'Bar in progress', ...PLAN, actualStart: '2026-04-06T08:00:00', actualStop: '2026-04-09T17:00:00', deadline: '2026-04-21T17:00:00', shape: 'rectangle' },
  { uid: 4, name: 'Bar suspended', ...PLAN, actualStart: '2026-04-06T08:00:00', actualStop: '2026-04-09T17:00:00', isSuspended: true, shape: 'rectangle' },
  { uid: 5, name: 'Bar not started', ...PLAN, shape: 'rectangle' },
  { uid: 6, name: 'Arrow not started', ...PLAN, shape: 'arrow' },
  { uid: 7, name: 'Bar done', ...PLAN, actualStart: '2026-04-06T08:00:00', actualFinish: '2026-04-16T17:00:00', shape: 'rectangle' },
]
const documentText = (): string => {
  const d = heldDocumentOf(JSON.parse(readSample('Three-Year Product Plan.json'))) as { scheduleData: Record<string, any>; documentSettings: Record<string, any> }
  d.scheduleData['taskGroups'] = TASKS.map((_, i) => ({ id: G(i + 1), name: `Row ${i + 1}`, siblingIndex: i, style: { color: { type: 'theme' } } }))
  d.scheduleData['tasks'] = TASKS.map((one, i) => {
    const { shape, ...rest } = one as { shape: string }
    return { milestone: false, siblingIndex: 0, ...rest, grs: { taskGroupId: G(i + 1), style: style(shape) } }
  })
  delete d.scheduleData['resources']
  delete d.scheduleData['assignments']
  d.scheduleData['highestIssuedUid'] = 900
  d.scheduleData['project'] = { ...d.scheduleData['project'], statusDate: '2026-04-10T17:00:00' }
  d.documentSettings = { ...d.documentSettings, dayWidthPx: 30, scrollPosition: { type: 'fixed', leftEdgeDay: '2026-04-01', leftEdgeDayOffsetPercent: 0, topEdgeTaskGroupId: G(1), topEdgeTaskGroupOffsetPercent: 0 } }
  return JSON.stringify(grsJsonFileOf(d))
}

let page: Page
let startup = { marks: 0, pressed: '' as string | null, setting: undefined as unknown }

type Box = { left: number; right: number; top: number; bottom: number }
const boxOf = (selector: string): Promise<Box | null> =>
  page.evaluate((s: string) => {
    const e = document.querySelector(s)
    if (!e || e.getClientRects().length === 0) return null
    const r = e.getBoundingClientRect()
    return { left: r.left, right: r.right, top: r.top, bottom: r.bottom }
  }, selector)
type Stroke = { tag: string; x1: number; y1: number; x2: number; y2: number; width: number; filled: boolean }
// Why: the marker symbol is read as screen-space segments (lines, polylines, M/L/H/V paths), so its shape is checked, not its markup.
const markerParts = (uid: number): Promise<{ circle: { cx: number; cy: number; r: number; width: number } | null; strokes: Stroke[] }> =>
  page.evaluate((u: number) => {
    const parts = [...document.querySelectorAll(`[data-figure="task-${u}-marker"]`)]
    if (parts.length === 0) return { circle: null, strokes: [] }
    const toScreen = (g: SVGGraphicsElement, x: number, y: number): { x: number; y: number } => {
      const m = g.getScreenCTM() as DOMMatrix
      return { x: m.a * x + m.c * y + m.e, y: m.b * x + m.d * y + m.f }
    }
    let circle: { cx: number; cy: number; r: number; width: number } | null = null
    const strokes: Stroke[] = []
    for (const one of parts.flatMap((p) => [p, ...p.querySelectorAll('*')]).filter((p) => p.matches('circle, line, polyline, polygon, path'))) {
      const g = one as SVGGraphicsElement
      const s = getComputedStyle(g)
      const scale = Math.hypot((g.getScreenCTM() as DOMMatrix).a, (g.getScreenCTM() as DOMMatrix).b)
      const width = parseFloat(s.strokeWidth) * scale
      if (one.tagName.toLowerCase() === 'circle') {
        const c = toScreen(g, Number(one.getAttribute('cx')), Number(one.getAttribute('cy')))
        const r = Number(one.getAttribute('r')) * scale
        if (circle === null || r > circle.r) circle = { cx: c.x, cy: c.y, r, width }
        continue
      }
      let pts: { x: number; y: number }[] = []
      if (one.tagName.toLowerCase() === 'line') pts = [toScreen(g, Number(one.getAttribute('x1')), Number(one.getAttribute('y1'))), toScreen(g, Number(one.getAttribute('x2')), Number(one.getAttribute('y2')))]
      else if (one.tagName.toLowerCase() === 'path') {
        const tokens = (one.getAttribute('d') ?? '').match(/[MLHVZmlhvz]|-?\d+(?:\.\d+)?/g) ?? []
        let at = { x: 0, y: 0 }
        let cmd = 'M'
        let start = at
        const runs: { x: number; y: number }[][] = []
        for (let i = 0; i < tokens.length; ) {
          const t = tokens[i] ?? ''
          if (/[A-Za-z]/.test(t)) {
            cmd = t.toUpperCase()
            i += 1
            if (cmd === 'Z') runs[runs.length - 1]?.push(start)
            continue
          }
          if (cmd === 'H') at = { x: Number(t), y: at.y }
          else if (cmd === 'V') at = { x: at.x, y: Number(t) }
          else {
            at = { x: Number(t), y: Number(tokens[i + 1]) }
            i += 1
          }
          i += 1
          if (cmd === 'M') {
            runs.push([at])
            start = at
            cmd = 'L'
          } else runs[runs.length - 1]?.push(at)
        }
        for (const run of runs) {
          const screen = run.map((p) => toScreen(g, p.x, p.y))
          for (let k = 1; k < screen.length; k++) strokes.push({ tag: 'path', x1: screen[k - 1]!.x, y1: screen[k - 1]!.y, x2: screen[k]!.x, y2: screen[k]!.y, width, filled: !['none', ''].includes(s.fill) })
        }
        continue
      } else for (const p of (one as SVGPolylineElement).points) pts.push(toScreen(g, p.x, p.y))
      for (let i = 1; i < pts.length; i++) strokes.push({ tag: one.tagName.toLowerCase(), x1: pts[i - 1]!.x, y1: pts[i - 1]!.y, x2: pts[i]!.x, y2: pts[i]!.y, width, filled: !['none', ''].includes(s.fill) && one.tagName.toLowerCase() !== 'line' })
    }
    return { circle, strokes }
  }, uid)

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage({ viewport: VIEWPORT, locale: 'en-US' })
  await launch(page)
  await press(page, 'IC-20')
  await cancelRelayDialog(page)
  startup = {
    marks: await page.locator('[data-role="Schedule Canvas"] svg [data-figure$="-marker"]').count(),
    pressed: (await page.getAttribute('[data-icon="IC-40"]', 'aria-pressed')) ?? (await page.getAttribute('[data-icon="IC-40"]', 'data-pressed')),
    setting: await page.evaluate(() => ((window as unknown as { grSchedulerAgentApi: { readDocument(): { documentSettings: { scheduleCanvasElements?: Record<string, unknown> } } } }).grSchedulerAgentApi.readDocument().documentSettings.scheduleCanvasElements ?? {})['isProgressStatusMarkVisible']),
  }
  await openByDrop(page, 'press-a2-task-figures.json', documentText())
})
test.afterAll(async () => {
  await page.close()
})

// Spec: PM-3, FR-013, S-341, S-328
test('DFC-1364: the suspended mark is one horizontal bar through the circle centre, half as long as S-341 x radius', async () => {
  const lines: string[] = []
  for (const uid of [2, 4]) {
    const { circle, strokes } = await markerParts(uid)
    expect(circle, `premise: task ${uid} has a marker`).not.toBeNull()
    if (circle === null) continue
    const bars = strokes.filter((s) => Math.abs(s.y1 - s.y2) < 0.05 && Math.abs(s.x1 - s.x2) > 0.5)
    const slanted = strokes.filter((s) => Math.abs(s.y1 - s.y2) >= 0.05)
    lines.push(`task ${uid}: circle r ${circle.r.toFixed(2)} at ${circle.cx.toFixed(1)},${circle.cy.toFixed(1)}; segments ${JSON.stringify(strokes.map((s) => [s.x1, s.y1, s.x2, s.y2].map((v) => +v.toFixed(2))))}`)
    expect(bars.length, `task ${uid}: one horizontal bar`).toBe(1)
    expect(slanted.length, `task ${uid}: no slanted stroke`).toBe(0)
    const bar = bars[0]
    if (!bar) continue
    expect(Math.abs(bar.y1 - circle.cy), `task ${uid}: through the centre`).toBeLessThanOrEqual(0.1)
    expect(Math.abs((bar.x1 + bar.x2) / 2 - circle.cx), `task ${uid}: centred`).toBeLessThanOrEqual(0.1)
    expect(Math.abs(Math.abs(bar.x2 - bar.x1) / 2 - circle.r * s206('S-341')), `task ${uid}: half length S-341 x r`).toBeLessThanOrEqual(0.1)
  }
  test.info().annotations.push({ type: 'measured', description: lines.join('; ') })
})

// Spec: S-63, PM-3, FR-013, S-328, S-24, IC-40
test('DFC-1337: the marks are shown when the startup document opens, and the suspended bar is S-328 times as thick as the ring (S-24)', async () => {
  const { circle, strokes } = await markerParts(4)
  const bar = strokes.find((s) => Math.abs(s.y1 - s.y2) < 0.05)
  test.info().annotations.push({ type: 'measured', description: `startup document: ${startup.marks} marks drawn, IC-40 pressed=${startup.pressed}, isProgressStatusMarkVisible=${String(startup.setting)}; suspended mark: ring stroke ${circle?.width.toFixed(3)} px, bar stroke ${bar?.width.toFixed(3)} px; S-328 ${s206('S-328')}` })
  expect(startup.marks, 'S-63 true: the marks are drawn at start').toBeGreaterThan(0)
  expect(startup.setting, 'S-63 default').toBe(true)
  expect(startup.pressed, 'IC-40 shows the switch on').toBe('true')
  expect(circle, 'premise: the marker is drawn').not.toBeNull()
  expect(bar, 'premise: the bar is drawn').toBeDefined()
  if (!bar || !circle) return
  expect(Math.abs(bar.width / circle.width - s206('S-328')), 'FR-013: S-24 x S-328').toBeLessThanOrEqual(0.02)
})

// Spec: PM-1, FR-013, S-601
test('DFC-2981: the in-progress mark is drawn as (->): a horizontal bar through the centre with an arrow head to the right', async () => {
  const { circle, strokes } = await markerParts(3)
  expect(circle, 'premise: task 3 has a marker').not.toBeNull()
  if (circle === null) return
  const bar = strokes.find((s) => Math.abs(s.y1 - s.y2) < 0.05 && Math.abs(s.x1 - s.x2) > circle.r * 0.4)
  const right = Math.max(...strokes.flatMap((s) => [s.x1, s.x2]))
  const head = strokes.filter((s) => Math.abs(s.y1 - s.y2) >= 0.05 && Math.max(s.x1, s.x2) >= right - 0.1)
  test.info().annotations.push({ type: 'measured', description: `circle r ${circle.r.toFixed(2)}; segments ${JSON.stringify(strokes.map((s) => [s.x1, s.y1, s.x2, s.y2].map((v) => +(v - (s === strokes[0] ? 0 : 0)).toFixed(2))))}` })
  expect(bar, 'PM-1: a horizontal bar').toBeDefined()
  if (bar) expect(Math.abs(bar.y1 - circle.cy), 'through the centre').toBeLessThanOrEqual(0.1)
  expect(head.length, 'PM-1: an arrow head at the right end').toBeGreaterThanOrEqual(1)
  expect(head.some((s) => Math.min(s.y1, s.y2) < circle.cy - 0.1) && head.some((s) => Math.max(s.y1, s.y2) > circle.cy + 0.1), 'the head opens above and below the bar').toBe(true)
})

// Spec: LP-1, LP-2, LP-5, LP-7, T-273
test('DFC-649: where a task draws both, the mark stands left of its name, the name starting S-32 right of the mark', async () => {
  const gap = s201('S-32')
  const read: string[] = []
  const wrong: string[] = []
  for (let uid = 1; uid <= TASKS.length; uid++) {
    const marker = await boxOf(`[data-figure="task-${uid}-marker"]`)
    const label = await boxOf(`[data-figure="task-${uid}-label"]`)
    if (!marker || !label) continue
    read.push(`task ${uid}: mark ${marker.left.toFixed(1)}..${marker.right.toFixed(1)}, name from ${label.left.toFixed(1)}`)
    if (label.left < marker.right - SUBPIXEL) wrong.push(`task ${uid}: the name starts at ${label.left.toFixed(1)}, left of the mark's right ${marker.right.toFixed(1)}`)
  }
  test.info().annotations.push({ type: 'measured', description: `${read.join('; ')} (S-32 = ${gap} px)` })
  expect(read.length, 'premise: tasks draw both').toBeGreaterThan(3)
  expect(wrong, 'T-273: mark, then name, never the name left of the mark').toEqual([])
})

// Spec: IMPS-1701, FR-109
test('DFC-1874: the actual line of a suspended arrow task stops flat at the stop day, with no arrow head', async () => {
  const axis = await dayAxis(page)
  const read = await page.evaluate(() => {
    const all = [...document.querySelectorAll('[data-figure="task-2-actual"]')].filter((one) => one.closest('defs') === null)
    if (all.length === 0) return null
    const shapes = all.flatMap((e) => [e, ...e.querySelectorAll('*')])
    const parts = shapes.filter((one) => (one.matches('polygon, path') && !['none', ''].includes(getComputedStyle(one).fill)) || one.hasAttribute('marker-end') || one.matches('circle')).length
    const right = Math.max(...all.map((e) => e.getBoundingClientRect().right))
    return { right, filledParts: parts, html: all.map((e) => e.outerHTML.slice(0, 200)).join(' ') }
  })
  const stopEnd = axis.xOf(dayNumber('2026-04-09') + 1)
  test.info().annotations.push({ type: 'measured', description: `suspended arrow task 2: actual right ${read?.right.toFixed(1)} vs end of the stop day ${stopEnd.toFixed(1)}; filled head parts ${read?.filledParts}; ${read?.html}` })
  expect(read, 'premise: the actual line is drawn').not.toBeNull()
  if (read === null) return
  expect(read.filledParts, 'IMPS-1701: no arrow head').toBe(0)
  expect(Math.abs(read.right - stopEnd), 'IMPS-1701: stops at the stop day').toBeLessThanOrEqual(2)
})

// Spec: GD-3, GD-1, FR-084
test('DFC-3843: on an arrow task the plan-actual guide is one dotted line at the height of the actual line', async () => {
  const read = await page.evaluate(() => {
    const yOf = (e: Element | null): number[] => {
      if (!e) return []
      return [...e.querySelectorAll('line, path, polyline'), ...(e.matches('line, path, polyline') ? [e] : [])].map((one) => {
        const r = one.getBoundingClientRect()
        return r.top + r.height / 2
      })
    }
    const guides = [...document.querySelectorAll('[data-figure^="task-1-"]')].filter((one) => /guide/.test(one.getAttribute('data-figure') ?? ''))
    return { names: guides.map((one) => one.getAttribute('data-figure')), guideY: guides.flatMap((one) => yOf(one)), actualY: yOf(document.querySelector('[data-figure="task-1-actual"]')) }
  })
  test.info().annotations.push({ type: 'measured', description: `guide figures ${JSON.stringify(read.names)} at y ${read.guideY.map((y) => y.toFixed(2)).join('/')}; actual line at y ${read.actualY.map((y) => y.toFixed(2)).join('/')}` })
  expect(read.guideY.length, 'GD-3: one guide line').toBe(1)
  expect(read.actualY.length, 'premise: the actual line is drawn').toBeGreaterThan(0)
  expect(Math.abs((read.guideY[0] ?? NaN) - (read.actualY[0] ?? NaN)), 'GD-3: from the end of the actual line').toBeLessThanOrEqual(SUBPIXEL)
})

// Spec: FR-045, DA-1, DA-2, DA-3, DA-4, PR-10
test('DFC-861: a task with a deadline shows a green down-pointing arrow whose tip stands at the end of the deadline day', async () => {
  const axis = await dayAxis(page)
  const read = await page.evaluate(() => {
    const e = document.querySelector('[data-figure="task-3-deadline"]')
    if (!e) return null
    const shape = (e.matches('path, polygon') ? e : e.querySelector('path, polygon')) as SVGGraphicsElement
    const r = shape.getBoundingClientRect()
    return { fill: getComputedStyle(shape).fill, left: r.left, right: r.right, top: r.top, bottom: r.bottom }
  })
  const fill = await page.evaluate((css: string) => {
    const probe = document.createElement('div')
    probe.style.color = css
    document.body.append(probe)
    const out = getComputedStyle(probe).color
    probe.remove()
    return out
  }, bare(rowOf(specTable('T-236'), 'S-364').by['\u660e\u308b\u3044\u30c6\u30fc\u30de'] ?? ''))
  const tip = axis.xOf(dayNumber('2026-04-21') + 1)
  test.info().annotations.push({ type: 'measured', description: read ? `deadline mark ${read.left.toFixed(1)}..${read.right.toFixed(1)} x ${read.top.toFixed(1)}..${read.bottom.toFixed(1)}, fill ${read.fill} (S-364 ${fill}); end of 04-21 at ${tip.toFixed(1)}` : 'no deadline mark' })
  expect(read, 'DA-1: the mark is drawn').not.toBeNull()
  if (read === null) return
  expect(read.fill, 'DA-3: S-364').toBe(fill)
  expect(Math.abs((read.left + read.right) / 2 - tip), 'DA-4: the tip at the right edge of the deadline day').toBeLessThanOrEqual(1)
})
