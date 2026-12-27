// File: press-a2-rows-and-links.test: Press (prebeta 2026-12): ledger rows at jissoku-machi pressed on the shipped build dist/index.html. Spec-only.
import { expect, test, type Page } from '@playwright/test'
import { specTable } from '../../contract/spec-table'
import { VIEWPORT, launch, openByDrop, readSample, settle } from '../../use-case/uc-harness'
import { rowOf } from '../sws-case'
import { cancelRelayConnectionDialog } from '../relay-connection-dialog'

test.describe.configure({ mode: 'serial', timeout: 240_000 })

const numberIn = (cell: string): number => Number(/-?\d+(?:\.\d+)?/.exec(cell.replace(/`/g, ''))?.[0] ?? 'NaN')
const s201 = (id: string): number => numberIn(rowOf(specTable('T-201'), id).by['\u65e2\u5b9a\u5024'] ?? '')
const s206 = (id: string): number => numberIn(rowOf(specTable('T-206'), id).by['\u65e2\u5b9a'] ?? '')
const SUBPIXEL = 0.5

const G = (n: number): string => `a2000000-0000-4000-8000-0000000000${String(n).padStart(2, '0')}`
type Group = { n: number; parent?: number; showMode?: string }
type Task = { uid: number; group: number; start: string; finish: string; links?: number[]; actualStart?: string }
const SAMPLE = JSON.parse(readSample('Three-Year Product Plan.json')) as { scheduleData: Record<string, any>; documentSettings: Record<string, any> }
const documentOf = (groups: Group[], tasks: Task[], settings: Record<string, unknown> = {}): string => {
  const d = JSON.parse(JSON.stringify(SAMPLE)) as typeof SAMPLE
  const siblings = new Map<string, number>()
  d.scheduleData['taskGroups'] = groups.map((g) => {
    const key = String(g.parent ?? 0)
    const index = siblings.get(key) ?? 0
    siblings.set(key, index + 1)
    return { id: G(g.n), name: `Row ${g.n}`, siblingIndex: index, style: { color: { type: 'theme' } }, ...(g.parent ? { parentTaskGroupId: G(g.parent) } : {}), ...(g.showMode ? { showMode: g.showMode } : {}) }
  })
  d.scheduleData['tasks'] = tasks.map((t, i) => ({
    uid: t.uid,
    name: `Task ${t.uid}`,
    start: t.start,
    finish: t.finish,
    milestone: false,
    siblingIndex: i,
    ...(t.actualStart ? { actualStart: t.actualStart, percentComplete: 10 } : {}),
    ...(t.links ? { predecessorLinks: t.links.map((p) => ({ predecessorUid: p, type: 1, linkLag: 0, lagFormat: 7 })) } : {}),
    grs: { taskGroupId: G(t.group), style: { taskShape: 'rectangle', fill: { color: { type: 'theme' }, opacityPercent: 100 }, stroke: { color: { type: 'theme' }, opacityPercent: 100, widthPx: 1 } } },
  }))
  delete d.scheduleData['resources']
  delete d.scheduleData['assignments']
  d.scheduleData['highestIssuedUid'] = 900
  d.documentSettings = { ...d.documentSettings, dayWidthPx: 24, verticalZoom: { ratio: 1, automaticallyShownDepth: 4 }, ...settings }
  return JSON.stringify(d)
}

let page: Page
let opened = 0
const open = async (groups: Group[], tasks: Task[], settings: Record<string, unknown> = {}): Promise<void> => {
  opened += 1
  await openByDrop(page, `press-a2-rows-${opened}.json`, documentOf(groups, tasks, settings))
}

type Rect = { x: number; y: number; right: number; bottom: number }
const lanes = (): Promise<Rect> =>
  page.evaluate(() => {
    const svg = document.querySelector('[data-role="Schedule Canvas"] svg') as SVGSVGElement
    const r = (svg.querySelector('[data-figure="ruler-ground"]') as Element).getBoundingClientRect()
    const clip = svg.querySelector('clipPath[id^="grs-ground-clip"] rect') as Element
    const m = svg.getScreenCTM() as DOMMatrix
    const c = { bottom: m.d * (Number(clip.getAttribute('y')) + Number(clip.getAttribute('height'))) + m.f }
    return { x: r.x, y: r.bottom, right: r.right, bottom: c.bottom }
  })
const rectOf = (selector: string): Promise<Rect | null> =>
  page.evaluate((s: string) => {
    const e = document.querySelector(s)
    if (!e || e.getClientRects().length === 0) return null
    const r = e.getBoundingClientRect()
    return { x: r.x, y: r.y, right: r.right, bottom: r.bottom }
  }, selector)

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage({ viewport: VIEWPORT, locale: 'en-US' })
  await launch(page)
})
test.afterAll(async () => {
  await page.close()
})

// Spec: VG-1, VG-2, VG-7, LF-2
test('DFC-645: the gap from the lowest stack of one row to the top stack of the next is the same gap as between two stacks of one row', async () => {
  await open(
    [{ n: 1 }, { n: 2 }],
    [
      { uid: 1, group: 1, start: '2026-04-06T08:00:00', finish: '2026-04-17T17:00:00' },
      { uid: 2, group: 1, start: '2026-04-08T08:00:00', finish: '2026-04-21T17:00:00' },
      { uid: 3, group: 2, start: '2026-04-07T08:00:00', finish: '2026-04-16T17:00:00' },
    ],
    { scrollPosition: { type: 'fixed', leftEdgeDay: '2026-04-01', leftEdgeDayOffsetPercent: 0, topEdgeTaskGroupId: G(1), topEdgeTaskGroupOffsetPercent: 0 } },
  )
  const plans = await page.evaluate(() =>
    [1, 2, 3].map((uid) => {
      const e = document.querySelector(`[data-figure="task-${uid}-plan"]`) as SVGGraphicsElement | null
      if (!e) return null
      const r = e.getBoundingClientRect()
      return { uid, top: r.top, bottom: r.bottom }
    }),
  )
  expect(plans.every((one) => one !== null), 'premise: the three plan bars are drawn').toBe(true)
  const [a, b, c] = plans as { uid: number; top: number; bottom: number }[]
  const upper = (a!.top < b!.top ? a : b)!
  const lower = (a!.top < b!.top ? b : a)!
  const within = lower.top - upper.bottom
  const across = c!.top - lower.bottom
  // Spec: S-11, S-18, S-236
  const vg2 = s201('S-11') * 2 + s201('S-18') * s206('S-236')
  test.info().annotations.push({ type: 'measured', description: `two stacks of row 1: gap ${within.toFixed(2)} px; lowest stack of row 1 to row 2: ${across.toFixed(2)} px; VG-2 = S-11 + S-18 x S-236 + S-11 = ${vg2} px` })
  expect(within, 'premise: the two overlapping tasks stand in two stacks').toBeGreaterThan(0)
  expect(across, 'VG-1: the gap across rows is the gap within a row').toBeGreaterThanOrEqual(within - SUBPIXEL)
  expect(across, 'VG-7: at least the VG-2 size').toBeGreaterThanOrEqual(vg2 - SUBPIXEL)
})

// Spec: LF-2, SWS-2
test('DFC-840: a row with no task is as high as a row with one rectangle task in one stack', async () => {
  await open(
    [{ n: 1 }, { n: 2 }, { n: 3 }],
    [{ uid: 1, group: 2, start: '2026-04-06T08:00:00', finish: '2026-04-17T17:00:00' }],
    { scrollPosition: { type: 'fixed', leftEdgeDay: '2026-04-01', leftEdgeDayOffsetPercent: 0, topEdgeTaskGroupId: G(1), topEdgeTaskGroupOffsetPercent: 0 } },
  )
  const empty = await rectOf(`[data-figure="task-group-${G(1)}-band"]`)
  const one = await rectOf(`[data-figure="task-group-${G(2)}-band"]`)
  const emptyLast = await rectOf(`[data-figure="task-group-${G(3)}-band"]`)
  expect(empty !== null && one !== null && emptyLast !== null, 'premise: the three bands are drawn').toBe(true)
  const h = (r: Rect | null): number => (r ? r.bottom - r.y : NaN)
  test.info().annotations.push({ type: 'measured', description: `band heights: empty row ${h(empty).toFixed(3)} px, one rectangle task ${h(one).toFixed(3)} px, empty last row ${h(emptyLast).toFixed(3)} px` })
  expect(Math.abs(h(empty) - h(one)), 'LF-2: an empty row takes one rectangle stack and its VG-2 gap').toBeLessThanOrEqual(SUBPIXEL)
  expect(Math.abs(h(emptyLast) - h(one))).toBeLessThanOrEqual(SUBPIXEL)
})

const dotsOf = (figure: string): Promise<{ cx: number; cy: number; r: number }[]> =>
  page.evaluate((f: string) =>
    [...document.querySelectorAll(`circle[data-figure="${f}"]`)].map((one) => {
      const r = one.getBoundingClientRect()
      return { cx: r.x + r.width / 2, cy: r.y + r.height / 2, r: r.width / 2 }
    }), figure)

// Spec: EL-20, TD-2, TD-3, EL-2
test('DFC-1231: a pinned row under a folded parent, or itself stored away, is still drawn, so its link end stands at its own task', async () => {
  const results: string[] = []
  for (const variant of ['folded parent', 'stored away'] as const) {
    const groups: Group[] = variant === 'folded parent' ? [{ n: 1, showMode: 'hiddenUntilZoomIn' }, { n: 2, parent: 1 }, { n: 3 }] : [{ n: 1 }, { n: 2, parent: 1, showMode: 'hidden' }, { n: 3 }]
    await open(groups, [
      { uid: 1, group: 2, start: '2026-04-06T08:00:00', finish: '2026-04-10T17:00:00' },
      { uid: 2, group: 3, start: '2026-04-15T08:00:00', finish: '2026-04-24T17:00:00', links: [1] },
    ], { pinnedTaskGroupIds: [G(2)], scrollPosition: { type: 'fixed', leftEdgeDay: '2026-04-01', leftEdgeDayOffsetPercent: 0, topEdgeTaskGroupId: G(3), topEdgeTaskGroupOffsetPercent: 0 } })
    const plan = await rectOf('[data-figure="task-1-plan"]')
    const band = await rectOf(`[data-figure="task-group-${G(2)}-band"]`)
    const line = await rectOf('polyline[data-figure="dep-1-2"][marker-end]')
    const dots = await dotsOf('dep-1-2')
    results.push(`${variant}: pinned row band ${band ? `${band.y.toFixed(1)}..${band.bottom.toFixed(1)}` : 'none'}, task 1 plan ${plan ? `${plan.x.toFixed(1)},${plan.y.toFixed(1)}` : 'none'}, line ${line ? `${line.x.toFixed(1)}..${line.right.toFixed(1)} y ${line.y.toFixed(1)}..${line.bottom.toFixed(1)}` : 'none'}, continuation dots ${dots.length}`)
    expect(band, `${variant}: TD-2/TD-3 draw the pinned row`).not.toBeNull()
    expect(plan, `${variant}: its task is drawn`).not.toBeNull()
    expect(line, `${variant}: the link is drawn`).not.toBeNull()
    expect(dots.length, `${variant}: both ends are visible ends, no continuation mark`).toBe(0)
    if (plan && line) expect(line.y, `${variant}: the line reaches the pinned task's own bar`).toBeLessThanOrEqual(plan.bottom + SUBPIXEL)
  }
  test.info().annotations.push({ type: 'measured', description: results.join('; ') })
})

// Spec: EL-9, EL-20, LM-23
test('DFC-1460: the continuation dots of a link to a stored-away row at the head of the tree are not painted outside the Task Group Lanes (LM-23)', async () => {
  const results: string[] = []
  const counts: { scale: number; paintedOutside: number; dots: number }[] = []
  for (const scale of [0.67, 1, 2]) {
    await open([{ n: 1, showMode: 'hidden' }, { n: 2 }, { n: 3 }], [
      { uid: 1, group: 1, start: '2026-04-06T08:00:00', finish: '2026-04-10T17:00:00' },
      { uid: 2, group: 2, start: '2026-04-15T08:00:00', finish: '2026-04-24T17:00:00', links: [1] },
    ], { displayScaleRatio: scale, scrollPosition: { type: 'fixed', leftEdgeDay: '2026-04-01', leftEdgeDayOffsetPercent: 0, topEdgeTaskGroupId: G(2), topEdgeTaskGroupOffsetPercent: 0 } })
    const area = await lanes()
    const dots = await page.evaluate(() =>
      [...document.querySelectorAll('circle[data-figure="dep-1-2"]')].map((one) => {
        const r = one.getBoundingClientRect()
        return { top: r.top, bottom: r.bottom, painted: document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === one }
      }),
    )
    const paintedOutside = dots.filter((d) => (d.top + d.bottom) / 2 < area.y && d.painted)
    results.push(`scale ${scale}: lanes top ${area.y.toFixed(2)}; dots ${dots.map((d) => `${d.top.toFixed(2)}..${d.bottom.toFixed(2)}${d.painted ? ' painted' : ' not painted'}`).join(' / ') || 'none'}`)
    counts.push({ scale, paintedOutside: paintedOutside.length, dots: dots.length })
  }
  test.info().annotations.push({ type: 'measured', description: `${results.join('; ')} -- the ledger's expected value (dots inside the Row Area) was replaced by the known limit LM-23 (CR-703): dots past the lanes are not drawn and do not answer` })
  for (const c of counts) {
    expect(c.dots, `premise (scale ${c.scale}): the continuation mark is made`).toBeGreaterThan(0)
    expect(c.paintedOutside, `scale ${c.scale}: EL-9 / LM-23: no dot is painted outside the lanes`).toBe(0)
  }
})

let landed: { name: string; far: string } | null = null

// Spec: EL-11, EL-12, EL-16
test('DFC-1230: on the startup document (no stored view place), pressing a continuation mark sends the view to the far end', async () => {
  await launch(page)
  const area = await lanes()
  const pick = await page.evaluate((a: Rect) => {
    const inLanes = (uid: string): boolean => {
      const p = document.querySelector(`[data-figure="task-${uid}-plan"]`)
      if (!p) return false
      const r = p.getBoundingClientRect()
      return r.right > a.x && r.x < a.right && r.bottom > a.y && r.y < a.bottom
    }
    const names = [...new Set([...document.querySelectorAll('circle[data-figure^="dep-"]')].map((c) => c.getAttribute('data-figure') ?? ''))]
    for (const name of names) {
      const m = /^dep-(\d+)-(\d+)$/.exec(name)
      if (!m) continue
      const dots = [...document.querySelectorAll(`circle[data-figure="${name}"]`)].map((c) => c.getBoundingClientRect()).filter((r) => r.width > 0 && r.x > a.x + 20 && r.right < a.right - 20 && r.y > a.y + 20 && r.bottom < a.bottom - 20)
      if (dots.length === 0) continue
      const [p, s] = [m[1] ?? '', m[2] ?? '']
      const far = inLanes(p) && !inLanes(s) ? s : !inLanes(p) && inLanes(s) ? p : null
      if (far === null) continue
      const dot = dots[Math.floor(dots.length / 2)] as DOMRect
      const x = dot.x + dot.width / 2
      const y = dot.y + dot.height / 2
      if (document.elementFromPoint(x, y)?.closest('[data-figure]')?.getAttribute('data-figure') !== name) continue
      return { name, far, x, y }
    }
    return null
  }, area)
  expect(pick, 'premise: a continuation mark whose far end is off the lanes is on the screen').not.toBeNull()
  if (pick === null) return
  await page.mouse.move(pick.x, pick.y)
  await page.mouse.down()
  await page.mouse.up()
  await settle(page)
  const plan = await rectOf(`[data-figure="task-${pick.far}-plan"]`)
  const after = await lanes()
  test.info().annotations.push({ type: 'measured', description: `pressed the mark of ${pick.name} at (${pick.x.toFixed(1)}, ${pick.y.toFixed(1)}); far end task ${pick.far} plan after: ${plan ? `x ${plan.x.toFixed(1)}..${plan.right.toFixed(1)} y ${plan.y.toFixed(1)}..${plan.bottom.toFixed(1)}` : 'not drawn'}; lanes x ${after.x.toFixed(1)}..${after.right.toFixed(1)} y ${after.y.toFixed(1)}..${after.bottom.toFixed(1)}` })
  expect(plan, 'EL-11/EL-12: the far end is drawn').not.toBeNull()
  if (plan === null) return
  expect(plan.right > after.x && plan.x < after.right && plan.bottom > after.y && plan.y < after.bottom, 'EL-11/EL-12: the far end is inside the lanes').toBe(true)
  landed = { name: pick.name, far: pick.far }
})

// Spec: EL-19, GA-19, PE-12
test('DFC-2303: the line carrying the landing mark answers a press on its drawn route', async () => {
  expect(landed, 'premise: DFC-1230 left a landing mark on a line').not.toBeNull()
  if (landed === null) return
  const name = landed.name
  const area = await lanes()
  const point = await page.evaluate(({ figure, a }: { figure: string; a: Rect }) => {
    const lines = [...document.querySelectorAll(`polyline[data-figure="${figure}"]`)].filter((one) => getComputedStyle(one).stroke !== 'rgb(255, 255, 255)')
    const ends = lines.flatMap((one) => {
      const g = one as SVGGeometryElement
      const length = g.getTotalLength ? g.getTotalLength() : 0
      const m = g.getScreenCTM()
      if (!m || length === 0) return []
      const out: { x: number; y: number }[] = []
      for (let i = 1; i < length; i += 1) {
        const p = g.getPointAtLength(i)
        out.push({ x: m.a * p.x + m.c * p.y + m.e, y: m.b * p.x + m.d * p.y + m.f })
      }
      return out
    })
    const [, pred, succ] = /^dep-(\d+)-(\d+)$/.exec(figure) ?? []
    const shapes = [...document.querySelectorAll(`[data-figure^="task-${pred}-"], [data-figure^="task-${succ}-"]`)].map((one) => one.getBoundingClientRect()).filter((r) => r.width > 0)
    const clearance = (p: { x: number; y: number }): number => Math.min(Infinity, ...shapes.map((r) => Math.max(r.left - p.x, p.x - r.right, r.top - p.y, p.y - r.bottom)))
    let best: { x: number; y: number } | null = null
    for (const p of ends) {
      if (p.x < a.x + 4 || p.x > a.right - 4 || p.y < a.y + 4 || p.y > a.bottom - 4) continue
      const hit = document.elementFromPoint(p.x, p.y)?.closest('[data-figure]')?.getAttribute('data-figure')
      if (hit === figure && (best === null || clearance(p) > clearance(best))) best = p
    }
    return best
  }, { figure: name, a: area })
  expect(point, 'premise: a point of the drawn route is on the screen').not.toBeNull()
  if (point === null) return
  await page.mouse.move(point.x, point.y)
  await page.mouse.down()
  await page.mouse.up()
  await settle(page)
  await page.click('[data-icon="IC-20"]').catch(() => undefined)
  await cancelRelayConnectionDialog(page)
  await settle(page)
  const selection = await page.evaluate(() => JSON.stringify((window as unknown as { grSchedulerAgentApi?: { readSelection(): unknown } }).grSchedulerAgentApi?.readSelection() ?? null))
  const [, p, s] = /^dep-(\d+)-(\d+)$/.exec(name) ?? []
  test.info().annotations.push({ type: 'measured', description: `pressed ${name} on its drawn route at (${point.x.toFixed(1)}, ${point.y.toFixed(1)}); selection ${selection}` })
  expect(selection, 'GA-19: the press selects the line').toMatch(/dependency/)
  expect(selection, `GA-19: the line into task ${s} (from ${p})`).toContain(`"successorUid":${s}`)
})
