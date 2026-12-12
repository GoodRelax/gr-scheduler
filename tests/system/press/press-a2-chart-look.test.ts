// Press (prebeta 2026-12): ledger rows at jissoku-machi pressed on the shipped build dist/index.html. Spec-only.
import { expect, test, type Page } from '@playwright/test'
import { bare, specTable } from '../../contract/spec-table'
import { VIEWPORT, bandAt, dayAxis, dayNumber, launch, press, settle } from '../../use-case/uc-harness'
import { rowOf } from '../sws-case'
import { cancelRelayConnectionDialog } from '../relay-connection-dialog'

test.describe.configure({ mode: 'serial', timeout: 180_000 })

const LIGHT = '\u660e\u308b\u3044\u30c6\u30fc\u30de'
const DARK = '\u6697\u3044\u30c6\u30fc\u30de'
const DEFAULT_201 = '\u65e2\u5b9a\u5024'
const DEFAULT_206 = '\u65e2\u5b9a'
const T236 = specTable('T-236')
const numberIn = (cell: string): number => Number(/-?\d+(?:\.\d+)?/.exec(cell.replace(/`/g, ''))?.[0] ?? 'NaN')
const s201 = (id: string): number => numberIn(rowOf(specTable('T-201'), id).by[DEFAULT_201] ?? '')
const s206 = (id: string): number => numberIn(rowOf(specTable('T-206'), id).by[DEFAULT_206] ?? '')
const s205 = (id: string): number => numberIn(bare(rowOf(specTable('T-205'), id).cells[1] ?? ''))
const hueOf = (name: string): number => Number(bare(specTable('T-305').rows.find((one) => bare(one.cells[0] ?? '').replace(/'/g, '') === name)?.cells[1] ?? 'NaN'))
// Why: a T-236 cell that names another row inherits that row; `H` is the document hue.
const colourOf = (id: string, theme: 'light' | 'dark', hue: number): string => {
  const cell = rowOf(T236, id).by[theme === 'light' ? LIGHT : DARK] ?? ''
  const inherited = /^`(S-\d+)`/.exec(cell.trim())
  if (inherited && !/^`(#|hsl|rgb)/.test(cell.trim())) return colourOf(inherited[1] ?? '', theme, hue)
  return bare(cell).replace(/\bH\b/g, String(hue))
}

const DRAW_RATIO = s206('S-236')
const SUBPIXEL_PX = 0.5

let page: Page
let hue = 214

type Rgba = [number, number, number, number]
// Why: the page itself turns any CSS colour (hex, hsl, rgba) into rgb()/rgba(), so a spec value and a drawn value compare.
const rgbaOf = (css: string): Promise<Rgba> =>
  page.evaluate((value: string) => {
    const probe = document.createElement('div')
    probe.style.color = value
    document.body.append(probe)
    const out = getComputedStyle(probe).color
    probe.remove()
    const n = (out.match(/[\d.]+/g) ?? []).map(Number)
    return [n[0] ?? NaN, n[1] ?? NaN, n[2] ?? NaN, n[3] ?? 1] as [number, number, number, number]
  }, css)
const sameColour = (a: Rgba, b: Rgba): boolean => a.every((v, i) => Math.abs(v - (b[i] ?? NaN)) <= (i === 3 ? 0.01 : 1.5))
const luminance = (c: Rgba): number => {
  const lin = (v: number): number => {
    const s = v / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2])
}
const contrast = (a: Rgba, b: Rgba): number => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p)
  return ((x ?? 0) + 0.05) / ((y ?? 0) + 0.05)
}
const fmt = (c: Rgba): string => `rgba(${c.map((v) => +v.toFixed(2)).join(',')})`

const agent = async (): Promise<void> => {
  if ((await page.evaluate(() => typeof (window as unknown as { grSchedulerAgentApi?: unknown }).grSchedulerAgentApi)) === 'object') return
  await press(page, 'IC-20')
  await cancelRelayConnectionDialog(page)
  await expect.poll(() => page.evaluate(() => typeof (window as unknown as { grSchedulerAgentApi?: unknown }).grSchedulerAgentApi)).toBe('object')
}
type Task = { uid: number; name?: string; start: string; finish: string; milestone?: boolean; actualStart?: string; actualFinish?: string; stop?: string; resume?: string; resumeValid?: boolean; percentComplete?: number; deadline?: string; parentTaskUid?: number; grs?: { taskGroupId?: string; style?: { taskShape?: string } } }
type Doc = { scheduleData: { tasks: Task[]; taskGroups: { id: string; name: string }[]; project: { statusDate?: string } }; documentSettings: Record<string, unknown> }
const readDocument = async (): Promise<Doc> => {
  await agent()
  return page.evaluate(() => (window as unknown as { grSchedulerAgentApi: { readDocument(): Doc } }).grSchedulerAgentApi.readDocument())
}
const apply = async (commands: unknown[]): Promise<void> => {
  await agent()
  const outcome = await page.evaluate((given: unknown[]) => {
    const api = (window as unknown as { grSchedulerAgentApi: { readStamp(): unknown; applyCommands(input: unknown): { isAccepted: boolean; refusal?: unknown } } }).grSchedulerAgentApi
    return api.applyCommands({ expectedStamp: api.readStamp(), commands: given })
  }, commands)
  expect(outcome.isAccepted, `premise: the commands are accepted (${JSON.stringify(outcome.refusal ?? null)})`).toBe(true)
  await settle(page)
}

type Rect = { x: number; y: number; w: number; h: number; right: number; bottom: number }
const lanes = (): Promise<Rect> =>
  page.evaluate(() => {
    const svg = document.querySelector('[data-role="Schedule Canvas"] svg') as SVGSVGElement
    const ruler = svg.querySelector('[data-figure="ruler-ground"]') as SVGGraphicsElement
    const clip = svg.querySelector('clipPath[id^="grs-ground-clip"] rect') as Element
    const r = ruler.getBoundingClientRect()
    const m = svg.getScreenCTM() as DOMMatrix
    const c = { bottom: m.d * (Number(clip.getAttribute('y')) + Number(clip.getAttribute('height'))) + m.f }
    return { x: r.x, y: r.bottom, w: r.width, h: c.bottom - r.bottom, right: r.right, bottom: c.bottom }
  })

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage({ viewport: VIEWPORT, locale: 'en-US', colorScheme: 'light' })
  await launch(page)
  const doc = await readDocument()
  hue = typeof doc.documentSettings['themeHue'] === 'number' ? (doc.documentSettings['themeHue'] as number) : hueOf(String(doc.documentSettings['themeHue']))
})
test.afterAll(async () => {
  await page.close()
})

// Spec: S-34, S-169, FR-002, ZO-17
test('DFC-1326 DFC-1750: the name label halo is the font size x S-34 wide, drawn under the letters', async () => {
  const halo = s201('S-34')
  const labels = await page.evaluate(() =>
    // Why: ZO-17 draws each label's halo as its own text (data-figure ending -halo) in a layer beneath the glyphs.
    [...document.querySelectorAll('[data-role="Schedule Canvas"] svg [data-figure$="-label-halo"]')].slice(0, 40).map((one) => {
      const name = one.getAttribute('data-figure') ?? ''
      const glyphs = document.querySelector(`[data-role="Schedule Canvas"] svg [data-figure="${name.replace(/-halo$/, '')}"]`)
      const style = getComputedStyle(one)
      const isBeneath = glyphs !== null && (one.compareDocumentPosition(glyphs) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0
      return { name, font: parseFloat(style.fontSize), stroke: parseFloat(style.strokeWidth), isBeneath, order: glyphs === null ? '' : getComputedStyle(glyphs).stroke }
    }),
  )
  expect(labels.length, 'premise: name labels are drawn').toBeGreaterThan(0)
  for (const one of labels) {
    expect(Math.abs(one.stroke - one.font * halo), `${one.name}: halo ${one.stroke} vs font ${one.font} x ${halo}`).toBeLessThanOrEqual(0.02)
    expect(one.isBeneath, `${one.name}: the halo is under the letters`).toBe(true)
  }
  test.info().annotations.push({ type: 'measured', description: `${labels.length} name labels: font ${[...new Set(labels.map((l) => l.font))].join('/')} px, halo stroke ${[...new Set(labels.map((l) => +l.stroke.toFixed(3)))].join('/')} px (S-34 ${halo} -> want font x ${halo}), glyph stroke ${[...new Set(labels.map((l) => l.order))].join('/')}` })
})

// Spec: S-163, S-159, S-160, S-195, FR-041
test('DFC-1327: the status line is S-163 teal, the dependency lines S-159 brown, the progress line S-160 orange, the guide cursor S-195 magenta', async () => {
  const strokeOf = (selector: string): Promise<string | null> =>
    page.evaluate((s: string) => {
      const e = document.querySelector(s)
      if (!e) return null
      const painted = [e, ...e.querySelectorAll('*')].map((one) => getComputedStyle(one).stroke).find((v) => v && v !== 'none')
      return painted ?? null
    }, selector)
  await press(page, 'IC-39')
  await page.mouse.move(VIEWPORT.width / 2, VIEWPORT.height / 2)
  await press(page, 'IC-48')
  const area = await lanes()
  await page.mouse.move(area.x + area.w / 2, area.y + area.h / 2)
  await settle(page)
  const read = {
    status: await strokeOf('[data-figure="status-line"]'),
    dependency: await strokeOf('polyline[data-figure^="dep-"][marker-end]'),
    progress: await strokeOf('[data-figure="progress-line"]'),
    cursor: await strokeOf('[data-figure="guide-cursor-vertical"]'),
  }
  const want = { status: 'S-163', dependency: 'S-159', progress: 'S-160', cursor: 'S-195' } as const
  const lines: string[] = []
  for (const [key, id] of Object.entries(want) as [keyof typeof want, string][]) {
    const drawn = read[key]
    expect(drawn, `premise: the ${key} line is drawn`).not.toBeNull()
    const a = await rgbaOf(drawn ?? '')
    const b = await rgbaOf(colourOf(id, 'light', hue))
    lines.push(`${key} ${fmt(a)} vs ${id} ${fmt(b)}`)
    expect(sameColour(a, b), `${key}: ${fmt(a)} is ${id} ${fmt(b)}`).toBe(true)
  }
  await press(page, 'IC-48')
  await press(page, 'IC-39')
  test.info().annotations.push({ type: 'measured', description: lines.join('; ') })
})

// Spec: S-159, S-19, S-300, SWS-3
test('DFC-2131: the drawn arrow head of a dependency line has S-300 as its base and S-19 as its length (4 x 4 px at scale 100)', async () => {
  const heads = await page.evaluate(() => {
    const out: { name: string; base: number; length: number }[] = []
    for (const line of [...document.querySelectorAll('[data-role="Schedule Canvas"] svg polyline[data-figure^="dep-"][marker-end]')].slice(0, 40)) {
      const id = /url\(#([^)]+)\)/.exec(line.getAttribute('marker-end') ?? '')?.[1] ?? ''
      const marker = document.getElementById(id)
      const shape = marker?.querySelector('path, polygon')
      if (!marker || !shape) continue
      const view = (marker.getAttribute('viewBox') ?? '0 0 1 1').split(/[ ,]+/).map(Number)
      const unit = marker.getAttribute('markerUnits') === 'strokeWidth' ? parseFloat(getComputedStyle(line).strokeWidth) : 1
      const sx = (Number(marker.getAttribute('markerWidth')) / (view[2] ?? 1)) * unit
      const sy = (Number(marker.getAttribute('markerHeight')) / (view[3] ?? 1)) * unit
      const m = (line as SVGGraphicsElement).getScreenCTM() as DOMMatrix
      const scale = Math.hypot(m.a, m.b)
      const n = (shape.getAttribute('d') ?? shape.getAttribute('points') ?? '').match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? []
      const pts: { x: number; y: number }[] = []
      for (let i = 0; i + 1 < n.length; i += 2) pts.push({ x: (n[i] ?? 0) * sx * scale, y: (n[i + 1] ?? 0) * sy * scale })
      if (pts.length !== 3) continue
      const xs = pts.map((p) => p.x)
      const ys = pts.map((p) => p.y)
      out.push({ name: line.getAttribute('data-figure') ?? '', base: Math.max(...ys) - Math.min(...ys), length: Math.max(...xs) - Math.min(...xs) })
    }
    return out
  })
  const baseCell = rowOf(specTable('T-201'), 'S-300').by[DEFAULT_201] ?? ''
  const base = (/S-19/.test(baseCell) ? s201('S-19') : numberIn(baseCell)) * DRAW_RATIO
  const length = s201('S-19') * DRAW_RATIO
  test.info().annotations.push({ type: 'measured', description: `${heads.length} arrow heads: base ${[...new Set(heads.map((h) => h.base.toFixed(2)))].join('/')} px, length ${[...new Set(heads.map((h) => h.length.toFixed(2)))].join('/')} px; S-300 ${base} px, S-19 ${length} px (x ${DRAW_RATIO})` })
  expect(heads.length, 'premise: arrow heads are drawn').toBeGreaterThan(0)
  for (const h of heads) {
    expect(Math.abs(h.base - base), `${h.name}: base S-300`).toBeLessThanOrEqual(0.05)
    expect(Math.abs(h.length - length), `${h.name}: length S-19`).toBeLessThanOrEqual(0.05)
  }
})

// Spec: ZO-16, ZO-3, ZO-5, ZO-9, FR-110
test('DFC-2035: the progress line is drawn in front of the marks and the labels, behind the comment boxes', async () => {
  await press(page, 'IC-39')
  const order = await page.evaluate(() => {
    const all = [...document.querySelectorAll('[data-role="Schedule Canvas"] svg [data-figure]')]
    const names = all.map((one) => one.getAttribute('data-figure') ?? '')
    const at = names.indexOf('progress-line')
    const last = (re: RegExp): number => names.reduce((found, name, i) => (re.test(name) ? i : found), -1)
    const first = (re: RegExp): number => names.findIndex((name) => re.test(name))
    return { at, lastMarker: last(/^task-\d+-marker/), lastLabel: last(/^task-\d+-.*label$/), firstComment: first(/^comment-/), total: names.length }
  })
  await press(page, 'IC-39')
  test.info().annotations.push({ type: 'measured', description: `document order of ${order.total} figures: progress line at ${order.at}; last mark ${order.lastMarker}; last label ${order.lastLabel}; first comment box ${order.firstComment}` })
  expect(order.at, 'premise: the progress line is drawn').toBeGreaterThanOrEqual(0)
  expect(order.at, 'ZO-16: in front of the marks (ZO-3)').toBeGreaterThan(order.lastMarker)
  expect(order.at, 'ZO-16: in front of the labels (ZO-5)').toBeGreaterThan(order.lastLabel)
  if (order.firstComment >= 0) expect(order.at, 'ZO-16: behind the comment boxes (ZO-9)').toBeLessThan(order.firstComment)
})

// Spec: EP-9, U-24, U-18, S-149
test('DFC-2068: the panel divider is one line as thick as the group grid lines, in S-149', async () => {
  const read = await page.evaluate(() => {
    const band = document.querySelector('[data-role="Panel Divider"][data-panel="taskGroupPanel"]')
    if (band === null) return null
    const around = band.getBoundingClientRect()
    const lines = [...document.querySelectorAll('div')]
      .filter((one) => one !== band && !band.contains(one) && !one.contains(band))
      .map((one) => ({ box: one.getBoundingClientRect(), color: getComputedStyle(one).backgroundColor }))
      .filter(({ box, color }) => color !== 'rgba(0, 0, 0, 0)' && box.width > 0 && box.width < around.width && box.left >= around.left - 0.5 && box.right <= around.right + 0.5 && box.height >= around.height * 0.5)
      .map(({ box, color }) => ({ width: box.width, color }))
    const rules = [...document.querySelectorAll('[data-role="Schedule Canvas"] svg [data-figure$="-rule"]')].map((one) => {
      const m = (one as SVGGraphicsElement).getScreenCTM()
      return parseFloat(getComputedStyle(one).strokeWidth) * (m ? Math.hypot(m.c, m.d) : 1)
    })
    return { lines, rules }
  })
  const want = await rgbaOf(colourOf('S-149', 'light', hue))
  expect(read, 'premise: the panel divider is on the screen').not.toBeNull()
  if (read === null) return
  test.info().annotations.push({ type: 'measured', description: `divider lines ${JSON.stringify(read.lines)}; S-149 ${fmt(want)}; group grid line widths ${[...new Set(read.rules.map((w) => w.toFixed(2)))].join('/')} px` })
  expect(read.lines, 'EP-9: one line').toHaveLength(1)
  const line = read.lines[0]!
  expect(sameColour(await rgbaOf(line.color), want), 'EP-9: S-149').toBe(true)
  expect(read.rules.length, 'premise: group grid lines are drawn').toBeGreaterThan(0)
  for (const w of read.rules) expect(Math.abs(line.width - w), 'EP-9: as thick as the group grid lines').toBeLessThanOrEqual(0.1)
})

type Label = { name: string; text: string; x: number; right: number; y: number; font: number }
const rulerLabels = (): Promise<Label[]> =>
  page.evaluate(() =>
    [...document.querySelectorAll('[data-role="Schedule Canvas"] svg [data-figure^="ruler-"][data-figure*="label"]')]
      .filter((one) => (one.textContent ?? '').trim() !== '' && one.getClientRects().length > 0)
      .map((one) => {
        const r = one.getBoundingClientRect()
        const t = (one.tagName.toLowerCase() === 'text' ? one : one.querySelector('text')) as SVGTextElement | null
        const m = t?.getScreenCTM()
        return { name: one.getAttribute('data-figure') ?? '', text: (one.textContent ?? '').trim(), x: r.left, right: r.right, y: Math.round(r.top + r.height / 2), font: t ? parseFloat(getComputedStyle(t).fontSize) * (m ? Math.hypot(m.a, m.b) : 1) : NaN }
      }),
  )
const overlapsIn = (labels: Label[]): string[] => {
  const rows = new Map<number, Label[]>()
  for (const one of labels) {
    const key = [...rows.keys()].find((y) => Math.abs(y - one.y) <= 2) ?? one.y
    rows.set(key, [...(rows.get(key) ?? []), one])
  }
  const out: string[] = []
  for (const row of rows.values()) {
    row.sort((a, b) => a.x - b.x)
    for (let i = 1; i < row.length; i++) if (row[i]!.x < row[i - 1]!.right - 0.5) out.push(`"${row[i - 1]!.text}" ${row[i - 1]!.x.toFixed(1)}..${row[i - 1]!.right.toFixed(1)} / "${row[i]!.text}" ${row[i]!.x.toFixed(1)}..${row[i]!.right.toFixed(1)}`)
  }
  return out
}
const rowsOf = (labels: Label[]): number => {
  const ys: number[] = []
  for (const one of labels) if (!ys.some((y) => Math.abs(y - one.y) <= 2)) ys.push(one.y)
  return ys.length
}

// Spec: IMPS-707, LF-19, FR-017
test('DFC-2350: no two labels of one ruler row overlap, at the start and at every zoom step out and in', async () => {
  const seen: string[] = []
  const bad: string[] = []
  const check = async (step: string): Promise<void> => {
    const labels = await rulerLabels()
    const found = overlapsIn(labels)
    seen.push(`${step}: ${labels.length} labels, ${found.length} overlaps`)
    bad.push(...found.map((one) => `${step}: ${one}`))
  }
  await check('start')
  for (let i = 1; i <= 6; i++) {
    await press(page, 'IC-12')
    await check(`out ${i}`)
  }
  for (let i = 1; i <= 12; i++) {
    await press(page, 'IC-13')
    await check(`in ${i}`)
  }
  test.info().annotations.push({ type: 'measured', description: `${seen.join('; ')}${bad.length ? ' | overlaps: ' + bad.slice(0, 4).join(' ; ') : ''}` })
  expect(bad, 'LF-19: two labels of one row never overlap').toEqual([])
})

// Spec: IMPS-701, IMPS-706, S-83, TM-1, TM-2
test('DFC-1140: wherever the month labels fit (px per day over font/12 at least S-83), the ruler prints the month row', async () => {
  const s83 = s205('S-83')
  const steps: string[] = []
  const wrong: string[] = []
  for (let i = 0; i <= 45; i++) {
    const axis = await dayAxis(page)
    const pxPerDay = axis.xOf(1) - axis.xOf(0)
    const labels = await rulerLabels()
    const font = Math.max(...labels.map((one) => one.font).filter((f) => Number.isFinite(f)))
    const judged = pxPerDay / (font / 12)
    const rows = rowsOf(labels)
    steps.push(`${pxPerDay.toFixed(3)} px/day, font ${font.toFixed(2)}, judged ${judged.toFixed(3)} -> ${rows} rows`)
    if (judged >= s83 && rows < 2) wrong.push(`${judged.toFixed(3)} >= ${s83} but ${rows} row`)
    if (judged < s83 && rows !== 1) wrong.push(`${judged.toFixed(3)} < ${s83} but ${rows} rows`)
    if (rows === 1 && judged < s83 / 2) break
    await press(page, 'IC-12')
  }
  test.info().annotations.push({ type: 'measured', description: `S-83 ${s83}; ${steps.join('; ')}` })
  expect(wrong, 'IMPS-701/IMPS-706: the month row comes exactly where S-83 lets it fit').toEqual([])
  await launch(page)
})

const strokeWidthOf = (selector: string): Promise<number> =>
  page.evaluate((s: string) => {
    const shapes = [...document.querySelectorAll(s)].flatMap((e) => [e, ...e.querySelectorAll('*')]).filter((one) => getComputedStyle(one).stroke !== 'none' && one.closest('defs') === null) as SVGGraphicsElement[]
    if (shapes.length === 0) return NaN
    return Math.max(...shapes.map((shape) => {
      const m = shape.getScreenCTM()
      return parseFloat(getComputedStyle(shape).strokeWidth) * (m ? Math.hypot(m.a, m.b) : 1)
    }))
  }, selector)

// Spec: SL-8, S-438, S-333, CU-1
test('DFC-1432: the selected status line is S-438 thick, the unselected one S-333', async () => {
  const before = await strokeWidthOf('[data-figure="status-line"]')
  const at = await page.evaluate(() => {
    const e = document.querySelector('[data-figure="status-line"]')
    if (!e) return null
    const r = e.getBoundingClientRect()
    for (let y = r.top + r.height * 0.3; y < r.bottom; y += 7) {
      const x = r.left + r.width / 2
      const names = document.elementsFromPoint(x, y).map((one) => one.closest('[data-figure]')?.getAttribute('data-figure') ?? '')
      if (names[0] === 'status-line' && !names.some((n) => /^task-\d|^dep-|^comment-|^box-/.test(n))) return { x, y }
    }
    return null
  })
  expect(at, 'premise: a free point of the status line is on the screen').not.toBeNull()
  if (at === null) return
  await page.mouse.move(at.x, at.y)
  await page.mouse.down()
  await page.mouse.up()
  await settle(page)
  const selected = await strokeWidthOf('[data-figure="status-line"]')
  const selection = await page.evaluate(() => JSON.stringify((window as unknown as { grSchedulerAgentApi?: { readSelection(): unknown } }).grSchedulerAgentApi?.readSelection() ?? null))
  const lines = await page.evaluate(() => [...document.querySelectorAll('[data-figure="status-line"]')].map((one) => one.outerHTML.slice(0, 160)).join(' '))
  await page.keyboard.press('Escape')
  await settle(page)
  const s438 = s206('S-438')
  const s333 = s206('S-333')
  test.info().annotations.push({ type: 'measured', description: `status line ${before.toFixed(2)} px; pressed at (${at.x.toFixed(0)}, ${at.y.toFixed(0)}): ${selected.toFixed(2)} px, selection ${selection}, drawn ${lines}; S-333 ${s333} px, S-438 ${s438} px` })
  expect(Math.abs(before - s333), 'CU-1: S-333').toBeLessThanOrEqual(0.05)
  expect(Math.abs(selected - s438), 'SL-8: S-438, not S-333 x S-178').toBeLessThanOrEqual(0.05)
})


// Why: most bars carry their actual over the middle, so a press on the plan or the actual of the same task both pick it.
const taskPoint = (): Promise<{ x: number; y: number; uid: string } | null> =>
  page.evaluate(() => {
    for (const p of document.querySelectorAll('[data-role="Schedule Canvas"] svg [data-figure$="-plan"]')) {
      const uid = /^task-(\d+)-plan$/.exec(p.getAttribute('data-figure') ?? '')?.[1] ?? ''
      const r = p.getBoundingClientRect()
      const left = Math.max(r.x, 220)
      const right = Math.min(r.right, 1400)
      if (uid === '' || right - left < 30 || r.height < 6 || r.y < 150 || r.bottom > 950) continue
      const x = (left + right) / 2
      const y = r.y + r.height / 2
      const top = document.elementFromPoint(x, y)?.getAttribute('data-figure') ?? ''
      if (top === `task-${uid}-plan` || top === `task-${uid}-actual`) return { x, y, uid }
    }
    return null
  })

// Spec: S-527, S-528, FR-075
const fadeColours = async (): Promise<{ fill: Rgba; stroke: Rgba; plan: Rgba; ground: Rgba; uid: string } | null> => {
  const at = await taskPoint()
  if (at === null) return null
  await page.mouse.move(at.x, at.y)
  await page.mouse.down()
  await page.mouse.up()
  await settle(page)
  const read = await page.evaluate((uid: string) => {
    const handle = document.querySelector(`[data-figure="task-${uid}-fade-handle"]`)
    const shape = (handle?.matches('rect, path, polygon') ? handle : handle?.querySelector('rect, path, polygon')) as Element | null
    const plan = document.querySelector(`[data-figure="task-${uid}-plan"]`) as Element
    const planShape = [plan, ...plan.querySelectorAll('*')].find((one) => getComputedStyle(one).stroke !== 'none') as Element
    return shape ? { fill: getComputedStyle(shape).fill, stroke: getComputedStyle(shape).stroke, plan: getComputedStyle(planShape).stroke } : null
  }, at.uid)
  await page.keyboard.press('Escape')
  await settle(page)
  if (read === null) return null
  return { fill: await rgbaOf(read.fill), stroke: await rgbaOf(read.stroke), plan: await rgbaOf(read.plan), ground: await groundColour(), uid: at.uid }
}

test('DFC-729: the fade handles are filled with the ground S-146 and edged with the plan outline S-156, in the light and the dark theme', async () => {
  const lines: string[] = []
  for (const dark of [false, true]) {
    await setDark(dark)
    const read = await fadeColours()
    expect(read, 'premise: a selected task shows its fade handles').not.toBeNull()
    if (read === null) continue
    lines.push(`${dark ? 'dark' : 'light'} task ${read.uid}: handle fill ${fmt(read.fill)} (ground ${fmt(read.ground)}), handle edge ${fmt(read.stroke)} (its plan outline ${fmt(read.plan)})`)
    expect(sameColour(read.fill, read.ground), `${dark ? 'dark' : 'light'}: S-527 = S-146`).toBe(true)
    expect(sameColour(read.stroke, read.plan), `${dark ? 'dark' : 'light'}: S-528 = S-156`).toBe(true)
  }
  await setDark(false)
  test.info().annotations.push({ type: 'measured', description: lines.join('; ') })
})

const zoomToDayStage = async (): Promise<number> => {
  for (let i = 0; i < 20; i++) {
    const axis = await dayAxis(page)
    const perDay = axis.xOf(1) - axis.xOf(0)
    const labels = await rulerLabels()
    if (rowsOf(labels) >= 3 && perDay >= s205('S-85')) return perDay
    await press(page, 'IC-13')
  }
  const axis = await dayAxis(page)
  return axis.xOf(1) - axis.xOf(0)
}
const inShade = (points: { x: number; y: number }[]): Promise<boolean[]> =>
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

// Spec: OD-1, OD-2, OD-3, OD-5, S-450
test('DFC-1359: the non-working days are shaded in S-450 -- weekends and exception days in the day stage, only the exception days in the week stage', async () => {
  const doc = await readDocument()
  const calendars = (doc.scheduleData as unknown as { calendars?: { weekDays?: { dayType: number; dayWorking?: boolean }[]; exceptions?: { fromDate: string; toDate: string; dayWorking?: boolean; type?: number }[] }[] }).calendars ?? []
  const restDays = (calendars[0]?.weekDays ?? [{ dayType: 1, dayWorking: false }, { dayType: 7, dayWorking: false }]).filter((one) => one.dayWorking === false).map((one) => one.dayType - 1)
  const oneOff = (calendars[0]?.exceptions ?? []).filter((one) => one.type === undefined || one.type === 1 || one.type === 9)
  const exceptions = oneOff.filter((one) => !one.dayWorking)
  const working = oneOff.filter((one) => one.dayWorking)
  const fill = await page.evaluate(() => {
    const e = document.querySelector('[data-figure="non-working-days"]')
    return e ? getComputedStyle(e.matches('path, rect, polygon') ? e : (e.querySelector('path, rect, polygon') as Element)).fill : null
  })
  const want = await rgbaOf(colourOf('S-450', 'light', hue))
  expect(fill, 'premise: the shading is drawn').not.toBeNull()
  const area = await lanes()
  const y = area.y + area.h / 2
  const visibleDays = async (): Promise<number[]> => {
    const axis = await dayAxis(page)
    const first = Math.ceil(axis.dayOf(area.x + 4))
    const last = Math.floor(axis.dayOf(area.right - 4)) - 1
    return Array.from({ length: Math.max(0, last - first + 1) }, (_, i) => first + i)
  }
  const isException = (day: number): boolean => exceptions.some((one) => day >= dayNumber(one.fromDate) && day <= dayNumber(one.toDate))
  const isWeekend = (day: number): boolean => restDays.includes(new Date(day * 86_400_000).getUTCDay()) && !working.some((one) => day >= dayNumber(one.fromDate) && day <= dayNumber(one.toDate))
  const judge = async (stage: string, painted: (day: number) => boolean): Promise<string[]> => {
    const axis = await dayAxis(page)
    const days = await visibleDays()
    const inside = await inShade(days.map((d) => ({ x: axis.xOf(d + 0.5), y })))
    return days.filter((d, i) => inside[i] !== painted(d)).map((d) => `${stage} ${new Date(d * 86_400_000).toISOString().slice(0, 10)} shaded=${inside[days.indexOf(d)]}`)
  }
  const weekWrong = await judge('week stage', isException)
  const perDay = await zoomToDayStage()
  const dayWrong = await judge('day stage', (d) => isWeekend(d) || isException(d))
  test.info().annotations.push({ type: 'measured', description: `shading fill ${fill} (S-450 ${fmt(want)}); start (week stage): ${weekWrong.length} days off; zoomed in to ${perDay.toFixed(2)} px/day (day stage): ${dayWrong.length} days off${[...weekWrong, ...dayWrong].length ? ' e.g. ' + [...weekWrong, ...dayWrong].slice(0, 4).join(', ') : ''}` })
  expect(sameColour(await rgbaOf(fill ?? ''), want), 'OD-5: S-450').toBe(true)
  expect(weekWrong, 'OD-2: the week stage shades only the exception days').toEqual([])
  expect(dayWrong, 'OD-1/OD-2: the day stage shades weekends and exception days').toEqual([])
})

// Spec: RV-6, RV-1, DA-4
test('DFC-2094: a plan bar covers its finish day column -- its right edge is the left edge of the day after finish, as the actual bar does', async () => {
  const axis = await dayAxis(page)
  const doc = await readDocument()
  const area = await lanes()
  const bars = await page.evaluate((a: { x: number; right: number }) =>
    [...document.querySelectorAll('[data-role="Schedule Canvas"] svg [data-figure$="-plan"], [data-role="Schedule Canvas"] svg [data-figure$="-actual"]')].flatMap((one) => {
      const g = one as SVGGraphicsElement
      const b = g.getBBox()
      const m = g.getScreenCTM()
      if (!m) return []
      const left = m.a * b.x + m.e
      const right = m.a * (b.x + b.width) + m.e
      if (left < a.x + 2 || right > a.right - 2) return []
      return [{ name: one.getAttribute('data-figure') ?? '', left, right }]
    }), area)
  const byUid = new Map(doc.scheduleData.tasks.map((one) => [String(one.uid), one]))
  const checked: string[] = []
  const wrong: string[] = []
  for (const bar of bars) {
    const [, uid, part] = /^task-(\d+)-(plan|actual)$/.exec(bar.name) ?? []
    const task = byUid.get(uid ?? '')
    if (!task || task.milestone || task.grs?.style?.taskShape !== 'rectangle') continue
    const from = part === 'plan' ? task.start : task.actualStart
    const to = part === 'plan' ? task.finish : (task.actualFinish ?? task.stop)
    if (!from || !to) continue
    const wantLeft = axis.xOf(dayNumber(from))
    const wantRight = axis.xOf(dayNumber(to) + 1)
    checked.push(bar.name)
    if (Math.abs(bar.left - wantLeft) > 1 || Math.abs(bar.right - wantRight) > 1) wrong.push(`${bar.name} ${from.slice(0, 10)}..${to.slice(0, 10)}: ${bar.left.toFixed(1)}..${bar.right.toFixed(1)} want ${wantLeft.toFixed(1)}..${wantRight.toFixed(1)}`)
  }
  test.info().annotations.push({ type: 'measured', description: `${(axis.xOf(1) - axis.xOf(0)).toFixed(2)} px/day; ${checked.length} whole rectangle bars checked (${checked.filter((n) => n.endsWith('plan')).length} plan, ${checked.filter((n) => n.endsWith('actual')).length} actual); off: ${wrong.length}${wrong.length ? ' e.g. ' + wrong.slice(0, 3).join('; ') : ''}` })
  expect(checked.filter((n) => n.endsWith('plan')).length, 'premise: whole plan bars are on the screen').toBeGreaterThan(0)
  expect(wrong, 'RV-6 / RV-1: the bar runs from the start column to the end of the finish column').toEqual([])
})

// Why: the page ground S-146 is read where it is painted -- the first opaque ground from the canvas outward.
const groundColour = async (): Promise<Rgba> =>
  rgbaOf(
    await page.evaluate(() => {
      const canvas = document.querySelector('[data-role="Schedule Canvas"]') as Element
      for (const one of [canvas, canvas.querySelector('svg'), ...(function* up(e: Element | null): Generator<Element> { for (let p = e?.parentElement ?? null; p; p = p.parentElement) yield p })(canvas)]) {
        if (!one) continue
        const c = getComputedStyle(one).backgroundColor
        if (c !== 'rgba(0, 0, 0, 0)' && c !== 'transparent') return c
      }
      return getComputedStyle(document.querySelector('[data-figure="ruler-ground"]') as Element).fill
    }),
  )
const isDark = async (): Promise<boolean> => luminance(await groundColour()) < 0.2
// Spec: IC-16, S-72
const setDark = async (dark: boolean): Promise<void> => {
  for (let i = 0; i < 3 && (await isDark()) !== dark; i++) await press(page, 'IC-16')
  expect(await isDark(), `premise: the ${dark ? 'dark' : 'light'} theme is on`).toBe(dark)
}
const isMonochrome = async (): Promise<boolean> => (await readDocument()).documentSettings['isThemeMonochrome'] === true
const setMonochrome = async (on: boolean): Promise<void> => {
  if ((await isMonochrome()) !== on) await press(page, 'IC-100')
  expect(await isMonochrome(), `premise: monochrome ${on}`).toBe(on)
}
const grey = (c: Rgba): boolean => Math.max(c[0], c[1], c[2]) - Math.min(c[0], c[1], c[2]) <= 2

// Spec: IMPS-168, FR-041, S-146, S-149, S-150
test('DFC-1052: in monochrome the page ground, the panels and the rules turn grey on the screen as well, light and dark', async () => {
  const lines: string[] = []
  for (const dark of [false, true]) {
    await setDark(dark)
    await setMonochrome(true)
    const read = await page.evaluate(() => {
      const bg = (s: string): string | null => {
        const e = document.querySelector(s)
        return e ? getComputedStyle(e).backgroundColor : null
      }
      const svgGround = document.querySelector('[data-role="Schedule Canvas"] svg [data-figure="ruler-ground"]')
      return {
        canvas: bg('[data-role="Schedule Canvas"]'),
        body: getComputedStyle(document.body).backgroundColor,
        panel: bg('[data-role="Task Group Panel"]'),
        palette: bg('[data-role="Command Palette"]'),
        header: bg('[data-role="App Header"]'),
        ruler: svgGround ? getComputedStyle(svgGround).fill : null,
      }
    })
    for (const [part, css] of Object.entries(read)) {
      if (css === null || css === 'rgba(0, 0, 0, 0)' || css === 'none') continue
      const c = await rgbaOf(css)
      lines.push(`${dark ? 'dark' : 'light'} ${part} ${fmt(c)}`)
      expect(grey(c), `${dark ? 'dark' : 'light'} monochrome: ${part} ${css} is grey`).toBe(true)
    }
    await setMonochrome(false)
  }
  await setDark(false)
  test.info().annotations.push({ type: 'measured', description: lines.join('; ') })
})

// Spec: CT-5, CF-3, FR-041
test('DFC-728: dark theme -- the plan fill stands at least CT-5 (1.3 : 1) off the page ground, for every theme hue', async () => {
  await setDark(true)
  const ratio = numberIn(rowOf(specTable('T-017a'), 'CT-5').cells[0]?.split('\u2267')[1] ?? '')
  const hues = specTable('T-305').rows.map((one) => bare(one.cells[0] ?? '').replace(/'/g, ''))
  const results: string[] = []
  const low: string[] = []
  for (const name of hues) {
    await apply([{ type: 'editDocumentSettings', set: { themeHue: name } }])
    const fill = await page.evaluate(() => {
      const plans = [...document.querySelectorAll('[data-role="Schedule Canvas"] svg [data-figure$="-plan"]')]
      const shape = plans.map((p) => [p, ...p.querySelectorAll('*')].find((one) => !['none', ''].includes(getComputedStyle(one).fill))).find((one) => one !== undefined)
      return shape ? getComputedStyle(shape).fill : null
    })
    const c = await rgbaOf(fill ?? '')
    const g = await groundColour()
    const r = contrast(c, g)
    results.push(`${name} ${r.toFixed(2)}`)
    if (!(r >= ratio)) low.push(`${name}: plan ${fmt(c)} on ground ${fmt(g)} = ${r.toFixed(3)}`)
  }
  await apply([{ type: 'editDocumentSettings', set: { themeHue: hues[0] } }])
  await setDark(false)
  test.info().annotations.push({ type: 'measured', description: `dark theme, plan fill : page ground per hue (CT-5 >= ${ratio}): ${results.join(', ')}` })
  expect(low, 'CT-5 against the page ground').toEqual([])
})

// Spec: NFR-007, S-312, IMPS-168
test('DFC-1220: dark monochrome -- the frame of a comment box with no line colour (S-312) keeps 3 : 1 against the ground', async () => {
  const area = await lanes()
  const axis = await dayAxis(page)
  const when = new Date(Math.round(axis.dayOf(area.x + area.w * 0.6)) * 86_400_000).toISOString().slice(0, 10)
  const group = (await bandAt(page, area.y + area.h * 0.5)) ?? ''
  const id = 'a2000000-0000-4000-8000-0000000c1220'
  await apply([
    { type: 'createCommentBox', commentBoxId: id, leaderTarget: { type: 'freePoint', dateTime: `${when}T12:00:00`, taskGroupId: group, taskGroupTopOffsetPercent: 50 } },
    { type: 'editCommentBox', commentBoxId: id, set: { text: 'PRESS A2 1220' } },
  ])
  const results: string[] = []
  for (const mono of [false, true]) {
    await setDark(true)
    await setMonochrome(mono)
    const frame = await page.evaluate((f: string) => {
      const e = document.querySelector(`[data-figure="comment-${f}"]`)
      if (!e) return null
      const shape = [e, ...e.querySelectorAll('*')].find((one) => !['none', ''].includes(getComputedStyle(one).stroke))
      return shape ? getComputedStyle(shape).stroke : null
    }, id)
    const c = await rgbaOf(frame ?? '')
    const g = await groundColour()
    results.push(`${mono ? 'monochrome' : 'colour'}: frame ${fmt(c)} on ground ${fmt(g)} = ${contrast(c, g).toFixed(2)}`)
    expect(frame, 'premise: the comment box frame is drawn').not.toBeNull()
    expect(contrast(c, g), `NFR-007 (${mono ? 'monochrome' : 'colour'}): 3 : 1`).toBeGreaterThanOrEqual(3)
  }
  await setMonochrome(false)
  await setDark(false)
  test.info().annotations.push({ type: 'measured', description: `dark theme, S-312 dark ${colourOf('S-312', 'dark', hue)}: ${results.join('; ')}` })
})

const RING = '[data-role="Jump Landing Ring"]'
type Ring = { stroke: Rgba; width: number; rx: number; ring: { l: number; t: number; r: number; b: number }; plan: { l: number; t: number; r: number; b: number }; uid: string; before: number; ripple: string | null }
// Spec: SJ-10, FR-151
const jump = async (): Promise<Ring | null> => {
  if ((await page.locator('[data-role="Search Window"] tbody tr').count()) === 0) {
    await page.mouse.move(VIEWPORT.width / 2, VIEWPORT.height / 2)
    await page.keyboard.press('Control+f')
    await settle(page)
  }
  const at = await page.evaluate(() => {
    const w = document.querySelector('[data-role="Search Window"]') as Element
    const heads = [...w.querySelectorAll('thead th')].map((one) => one.getAttribute('data-column') ?? '')
    for (const row of [...w.querySelectorAll('tbody tr')].slice(3)) {
      const uid = row.querySelector('[data-search-task]')?.getAttribute('data-search-task') ?? ''
      if (uid === '') continue
      const cell = row.children[heads.indexOf('SQ-1')] as HTMLElement | undefined
      if (!cell) continue
      cell.scrollIntoView({ block: 'center' })
      const r = cell.getBoundingClientRect()
      return { uid, x: r.x + Math.min(r.width / 2, 30), y: r.y + r.height / 2 }
    }
    return null
  })
  if (at === null) return null
  await page.mouse.move(at.x, at.y)
  await page.mouse.down()
  await page.mouse.up()
  const ripple = await page
    .waitForFunction(() => {
      const e = document.querySelector('[data-role="Jump Landing Ripple"], [data-role="Jump Ripple"]')
      if (!e) return null
      const s = getComputedStyle(e)
      return [s.borderTopColor, s.outlineColor, s.boxShadow, s.backgroundColor].join(' | ')
    }, undefined, { timeout: 900 })
    .then((h) => h.jsonValue() as Promise<string>)
    .catch(() => null)
  await settle(page)
  const read = await page.evaluate(({ ring, uid }: { ring: string; uid: string }) => {
    const e = document.querySelector(ring) as SVGGraphicsElement | null
    const plan = document.querySelector(`[data-figure="task-${uid}-plan"]`) as SVGGraphicsElement | null
    if (!e || !plan) return null
    const box = (g: SVGGraphicsElement): { l: number; t: number; r: number; b: number } => {
      const b = g.getBBox()
      const m = g.getScreenCTM() as DOMMatrix
      return { l: m.a * b.x + m.e, t: m.d * b.y + m.f, r: m.a * (b.x + b.width) + m.e, b: m.d * (b.y + b.height) + m.f }
    }
    const m = e.getScreenCTM() as DOMMatrix
    const s = getComputedStyle(e)
    const names = [...document.querySelectorAll('[data-role="Schedule Canvas"] svg [data-figure], [data-role="Schedule Canvas"] svg ' + ring)].map((one) => (one.matches(ring) ? 'RING' : one.getAttribute('data-figure') ?? ''))
    const at = names.indexOf('RING')
    const before = names.slice(at + 1).filter((n) => n === `task-${uid}-marker` || /^task-\d+-.*label$/.test(n)).length
    return { stroke: s.stroke, width: parseFloat(s.strokeWidth) * Math.hypot(m.a, m.b), rx: parseFloat(e.getAttribute('rx') ?? s.rx ?? '0') * Math.hypot(m.a, m.b), ring: box(e), plan: box(plan), before }
  }, { ring: RING, uid: at.uid })
  if (read === null) return null
  return { ...read, stroke: await rgbaOf(read.stroke), uid: at.uid, ripple }
}

// Spec: SJ-10, S-587, S-588, S-555, S-556, ZO-8
test('DFC-2605: the jump landing ring is rose S-587, rounded S-588, S-556 thick, hugging the plan shape (S-555) behind the marks and labels', async () => {
  const ring = await jump()
  expect(ring, 'premise: a jump from the search table draws the ring').not.toBeNull()
  if (ring === null) return
  const want = await rgbaOf(colourOf('S-587', 'light', hue))
  const out = s206('S-555') + s206('S-556') / 2
  test.info().annotations.push({ type: 'measured', description: `task ${ring.uid}: ring stroke ${fmt(ring.stroke)} (S-587 ${fmt(want)}), width ${ring.width.toFixed(2)} (S-556 ${s206('S-556')}), corner ${ring.rx.toFixed(2)} (S-588 ${s206('S-588')}); ring ${JSON.stringify(ring.ring)} vs plan ${JSON.stringify(ring.plan)} (stroke centre ${out} px out); marks and labels drawn after the ring: ${ring.before}; ripple ${ring.ripple}` })
  expect(sameColour(ring.stroke, want), 'S-587').toBe(true)
  expect(Math.abs(ring.width - s206('S-556')), 'S-556').toBeLessThanOrEqual(0.05)
  expect(Math.abs(ring.rx - s206('S-588')), 'S-588').toBeLessThanOrEqual(0.05)
  expect(Math.abs(ring.plan.l - out - ring.ring.l), 'S-555: left').toBeLessThanOrEqual(SUBPIXEL_PX)
  expect(Math.abs(ring.plan.r + out - ring.ring.r), 'S-555: right').toBeLessThanOrEqual(SUBPIXEL_PX)
  expect(Math.abs(ring.plan.t - out - ring.ring.t), 'S-555: top').toBeLessThanOrEqual(SUBPIXEL_PX)
  expect(Math.abs(ring.plan.b + out - ring.ring.b), 'S-555: bottom').toBeLessThanOrEqual(SUBPIXEL_PX)
  expect(ring.before, 'ZO-8: the marks and labels are drawn over the ring').toBeGreaterThan(0)
})

// Spec: S-587, SJ-10
test('DFC-2680: dark theme -- the jump landing ring is the dark S-587', async () => {
  await setDark(true)
  const ring = await jump()
  await setDark(false)
  expect(ring, 'premise: the ring is drawn').not.toBeNull()
  if (ring === null) return
  const want = await rgbaOf(colourOf('S-587', 'dark', hue))
  test.info().annotations.push({ type: 'measured', description: `dark theme: ring stroke ${fmt(ring.stroke)}; S-587 dark ${colourOf('S-587', 'dark', hue)} = ${fmt(want)}` })
  expect(sameColour(ring.stroke, want), 'S-587 dark').toBe(true)
})

// Spec: CF-1, IMPS-158, IMPS-169, SL-8
test('DFC-2162: the screen frame and the schedule drawing paint S-151 with one value -- hues 140, 95, 50 light and 250 dark', async () => {
  const lines: string[] = []
  const wrong: string[] = []
  for (const [name, dark] of [['green', false], ['yellowGreen', false], ['yellow', false], ['indigo', true]] as const) {
    await setDark(dark)
    await apply([{ type: 'editDocumentSettings', set: { themeHue: name } }])
    await press(page, 'IC-17')
    const swatch = await page.evaluate((n: string) => {
      const e = document.querySelector(`[data-role="Properties Panel"] button[data-color-choice="${n}"]`)
      return e ? getComputedStyle(e).backgroundColor : null
    }, name)
    await press(page, 'IC-52', '[data-role="Properties Panel"]')
    const at = await taskPoint()
    expect(at, 'premise: a task body to select').not.toBeNull()
    await page.mouse.click(at!.x, at!.y)
    await settle(page)
    const frame = await page.evaluate(() => {
      const e = [...document.querySelectorAll('[data-role="Schedule Canvas"] svg [stroke-dasharray]')].find((one) => one.closest('defs') === null && !/-(guide|resume|baseline)$/.test(one.getAttribute('data-figure') ?? ''))
      return e ? getComputedStyle(e).stroke : null
    })
    await page.keyboard.press('Escape')
    await settle(page)
    expect(swatch, `premise (${name}): the theme swatch is drawn`).not.toBeNull()
    expect(frame, `premise (${name}): the selection frame is drawn`).not.toBeNull()
    const a = await rgbaOf(swatch ?? '')
    const b = await rgbaOf(frame ?? '')
    lines.push(`${name} ${dark ? 'dark' : 'light'}: swatch ${fmt(a)}, selection frame ${fmt(b)}`)
    if (!sameColour(a, b)) wrong.push(name)
  }
  await apply([{ type: 'editDocumentSettings', set: { themeHue: 'blue' } }])
  await setDark(false)
  test.info().annotations.push({ type: 'measured', description: lines.join('; ') })
  expect(wrong, 'CF-1 / IMPS-169: one solved S-151 on the screen frame and in the drawing').toEqual([])
})
