// File: press-ax-colours-and-notes.test: Press (prebeta 2026-12): ledger rows at jissoku-machi pressed on the shipped build dist/index.html. Spec-only.

import { expect, test, type Page } from '@playwright/test'
import { bare, specTable } from '../../contract/spec-table'
import { VIEWPORT, launch, press, readDocument, settle } from '../../use-case/uc-harness'
import { cancelRelayConnectionDialog } from '../relay-connection-dialog'

test.describe.configure({ mode: 'serial', timeout: 180_000 })

const LIGHT = '\u660e\u308b\u3044\u30c6\u30fc\u30de'
const DEFAULT = '\u65e2\u5b9a'
const cellOf = (table: string, id: string, heading: string): string => {
  const row = specTable(table).rows.find((one) => one.id === id)
  if (row === undefined) throw new Error(`table ${table} has no row ${id}`)
  return bare(row.by[heading] ?? '')
}
const numberOf = (cell: string): number => Number(/-?\d+(?:\.\d+)?/.exec(cell.replace(/`/g, ''))?.[0] ?? 'NaN')

// Spec: T-236, S-520, S-521, S-522, S-523, S-524, S-369, S-374
type Hsl = { s: number; l: number }
const hslOf = (id: string): Hsl => {
  const found = /hsl\(H\s+(\d+(?:\.\d+)?)%\s+(\d+(?:\.\d+)?)%\)/.exec(cellOf('T-236', id, LIGHT))
  if (found === null) throw new Error(`T-236 ${id} has no hue-following light value`)
  return { s: Number(found[1]), l: Number(found[2]) }
}
const hexOf = (id: string): string => /#[0-9a-f]{6}/i.exec(cellOf('T-236', id, LIGHT))?.[0] ?? ''
const PLAN_FILL = hslOf('S-155')
const PLAN_LINE = hslOf('S-156')
const ACTUAL_FILL = hslOf('S-157')
const GROUND_HEX = hexOf('S-146')
const TEXT_HEX = hexOf('S-147')
const K_STEP = numberOf(cellOf('T-206', 'S-520', DEFAULT))
const K_MAX = numberOf(cellOf('T-206', 'S-521', DEFAULT))
const RATIO_PLAN_FILL = numberOf(cellOf('T-206', 'S-522', DEFAULT))
const RATIO_PLAN_LINE = numberOf(cellOf('T-206', 'S-523', DEFAULT))
const RATIO_ACTUAL = numberOf(cellOf('T-206', 'S-524', DEFAULT))
const S_369 = numberOf(cellOf('T-217', 'S-369', DEFAULT))
const S_374 = numberOf(cellOf('T-217', 'S-374', DEFAULT))
// Spec: T-305
const HUE_OF: Record<string, number> = Object.fromEntries(
  specTable('T-305').rows.map((one) => [bare(one.cells[0] ?? '').replace(/'/g, ''), numberOf(one.cells[1] ?? '')]),
)

type Rgb = [number, number, number]
const rgbOfHsl = (h: number, s: number, l: number): Rgb => {
  const sat = s / 100
  const light = l / 100
  const c = (1 - Math.abs(2 * light - 1)) * sat
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1))
  const m = light - c / 2
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x]
  return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)]
}
const rgbOfHex = (hex: string): Rgb => {
  const n = Number.parseInt(hex.replace('#', ''), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
const rgbOfCss = (css: string): Rgb | null => {
  const found = /rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/.exec(css)
  return found === null ? null : [Number(found[1]), Number(found[2]), Number(found[3])]
}
// Spec: CF-6
const luminance = ([r, g, b]: Rgb): number => {
  const lin = (v: number): number => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
}
const contrast = (a: Rgb, b: Rgb): number => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number]
  return (hi + 0.05) / (lo + 0.05)
}
const hueOfRgb = ([r, g, b]: Rgb): { h: number; s: number } => {
  const [rr, gg, bb] = [r / 255, g / 255, b / 255]
  const max = Math.max(rr, gg, bb)
  const min = Math.min(rr, gg, bb)
  const d = max - min
  const l = (max + min) / 2
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1))
  let h = 0
  if (d !== 0) h = max === rr ? 60 * (((gg - bb) / d) % 6) : max === gg ? 60 * ((bb - rr) / d + 2) : 60 * ((rr - gg) / d + 4)
  return { h: (h + 360) % 360, s: s * 100 }
}
const hueGap = (a: number, b: number): number => Math.min(Math.abs(a - b), 360 - Math.abs(a - b))

// Spec: FR-041, CF-2, CF-3
const solvedLight = (hue: number): { k: number; planFill: Rgb; planLine: Rgb; actual: Rgb } => {
  const ground = rgbOfHsl(0, 0, 100)
  const shifted = (base: Hsl, ratio: number, k: number): Rgb => {
    const l = Math.round(Math.min(100, Math.max(0, base.l - k * ratio)) * 10) / 10
    return rgbOfHsl(hue, base.s, l)
  }
  const at = (k: number): { k: number; planFill: Rgb; planLine: Rgb; actual: Rgb } => ({
    k,
    planFill: shifted(PLAN_FILL, RATIO_PLAN_FILL, k),
    planLine: shifted(PLAN_LINE, RATIO_PLAN_LINE, k),
    actual: shifted(ACTUAL_FILL, RATIO_ACTUAL, k),
  })
  for (let k = 0; k <= K_MAX; k += K_STEP) {
    const one = at(k)
    if (contrast(one.actual, one.planFill) >= 3 && contrast(one.planLine, ground) >= 3 && contrast(one.planFill, ground) >= 1.3) return one
  }
  return at(K_MAX)
}

let page: Page

// Why: IC-20 toggles, so it is pressed only while the Agent API is off.
const enableAgentApi = async (_page?: Page): Promise<void> => {
  if ((await page.evaluate(() => typeof (window as unknown as { grSchedulerAgentApi?: unknown }).grSchedulerAgentApi)) === 'object') return
  await page.click('[data-icon="IC-20"]')
  await cancelRelayConnectionDialog(page)
  await expect.poll(() => page.evaluate(() => typeof (window as unknown as { grSchedulerAgentApi?: unknown }).grSchedulerAgentApi)).toBe('object')
  await settle(page)
}

type Api = { readStamp(): unknown; applyCommands(request: unknown): { isAccepted: boolean; refusal?: { reason: string } } }
const apply = (commands: unknown[]): Promise<{ isAccepted: boolean; refusal?: { reason: string } }> =>
  page.evaluate((given) => {
    const api = (window as unknown as { grSchedulerAgentApi: Api }).grSchedulerAgentApi
    return api.applyCommands({ expectedStamp: api.readStamp(), commands: given })
  }, commands)
const setHue = async (name: string): Promise<void> => {
  const answer = await apply([{ type: 'editDocumentSettings', set: { themeHue: name } }])
  expect(answer.isAccepted, `premise: the Agent API sets themeHue ${name}`).toBe(true)
  await settle(page)
}

// Why: a plain task whose plan and actual are both drawn carries the three hue-following bar colours.
const barColours = (): Promise<{ uid: string; planFill: string; planLine: string; actual: string } | null> =>
  page.evaluate(() => {
    const shapeOf = (figure: Element): Element => (figure.tagName.toLowerCase() === 'g' ? figure.querySelector('rect, path, polygon') ?? figure : figure)
    for (const plan of Array.from(document.querySelectorAll('[data-role="Schedule Canvas"] svg [data-figure$="-plan"]'))) {
      const uid = /^task-(\d+)-plan$/.exec(plan.getAttribute('data-figure') ?? '')?.[1]
      if (uid === undefined) continue
      const actual = document.querySelector(`[data-role="Schedule Canvas"] svg [data-figure="task-${uid}-actual"]`)
      if (actual === null) continue
      const p = getComputedStyle(shapeOf(plan))
      const a = getComputedStyle(shapeOf(actual))
      if (![p.fill, p.stroke, a.fill].every((one) => /^rgb/.test(one))) continue
      return { uid, planFill: p.fill, planLine: p.stroke, actual: a.fill }
    }
    return null
  })

// Why: an unreplaced hue placeholder leaves the text "hsl(H" in an attribute or a style sheet, where the browser drops it.
const placeholdersLeft = (): Promise<string[]> =>
  page.evaluate(() => {
    const found: string[] = []
    const holds = (text: string | null): boolean => text !== null && /hsla?\(\s*H\b/.test(text)
    for (const sheet of Array.from(document.querySelectorAll('style'))) if (holds(sheet.textContent)) found.push('style sheet')
    for (const one of Array.from(document.querySelectorAll('*'))) {
      for (const name of ['style', 'fill', 'stroke', 'stop-color', 'color', 'flood-color']) {
        if (holds(one.getAttribute(name))) found.push(`${one.tagName.toLowerCase()}[${one.getAttribute('data-figure') ?? one.getAttribute('data-role') ?? ''}] ${name}`)
      }
    }
    return found
  })

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage({ viewport: VIEWPORT, locale: 'ja-JP', colorScheme: 'light' })
  await launch(page)
  await enableAgentApi(page)
})
test.afterAll(async () => {
  await page.close()
})

// Spec: FR-041, T-236, T-305, CF-2
test('DFC-754: at the hues red, blue and purple every bar colour follows the theme hue and no hue placeholder is left unreplaced', async () => {
  const report: string[] = []
  const names = ['red', 'blue', 'purple']
  for (const name of names) {
    await setHue(name)
    const colours = await barColours()
    expect(colours, `premise: a task with plan and actual is drawn at ${name}`).not.toBeNull()
    const left = await placeholdersLeft()
    const hues = [colours!.planFill, colours!.planLine, colours!.actual].map((css) => hueOfRgb(rgbOfCss(css) ?? [0, 0, 0]))
    report.push(`${name} (${HUE_OF[name]}): task ${colours!.uid} plan ${colours!.planFill} / line ${colours!.planLine} / actual ${colours!.actual} -> hues ${hues.map((one) => one.h.toFixed(1) + '@' + one.s.toFixed(0) + '%').join(' ')}; placeholders left ${left.length}`)
    expect(left, `${name}: no colour keeps its H`).toEqual([])
    for (const one of hues) {
      expect(one.s, `${name}: the colour is not grey or white`).toBeGreaterThan(10)
      expect(hueGap(one.h, HUE_OF[name]!), `${name}: hue follows ${HUE_OF[name]}`).toBeLessThanOrEqual(3)
    }
  }
  await setHue('blue')
  test.info().annotations.push({ type: 'measured', description: report.join('; ') })
})

// Spec: FR-041, CF-2, CF-3, CF-6, CT-3, CT-4, CT-5, NFR-007
test('DFC-865: at yellow-green (95) the light bar colours are the per-hue solve -- the plan outline reads 3:1 on the ground -- and at blue (214) they are the table values', async () => {
  const report: string[] = []
  const ground = rgbOfHex(GROUND_HEX)
  for (const name of ['yellowGreen', 'blue']) {
    await setHue(name)
    const colours = await barColours()
    expect(colours, `premise: a task with plan and actual is drawn at ${name}`).not.toBeNull()
    const drawn = { planFill: rgbOfCss(colours!.planFill)!, planLine: rgbOfCss(colours!.planLine)!, actual: rgbOfCss(colours!.actual)! }
    const solved = solvedLight(HUE_OF[name]!)
    report.push(
      `${name} (${HUE_OF[name]}): solved k=${solved.k} -> plan ${solved.planFill} line ${solved.planLine} actual ${solved.actual}; drawn ${drawn.planFill} / ${drawn.planLine} / ${drawn.actual}; ` +
        `CT-3 ${contrast(drawn.actual, drawn.planFill).toFixed(2)} CT-4 ${contrast(drawn.planLine, ground).toFixed(2)} CT-5 ${contrast(drawn.planFill, ground).toFixed(2)}`,
    )
    for (const key of ['planFill', 'planLine', 'actual'] as const) {
      for (let i = 0; i < 3; i++) expect(Math.abs(drawn[key][i]! - solved[key][i]!), `${name} ${key} channel ${i}`).toBeLessThanOrEqual(1)
    }
    expect(contrast(drawn.planLine, ground), `${name}: CT-4 plan outline on the ground`).toBeGreaterThanOrEqual(3)
    expect(contrast(drawn.actual, drawn.planFill), `${name}: CT-3 actual on plan`).toBeGreaterThanOrEqual(3)
    expect(contrast(drawn.planFill, ground), `${name}: CT-5 plan fill on the ground`).toBeGreaterThanOrEqual(1.3)
    if (name === 'blue') expect(solved.k, 'premise of the row: at 214 the table values already meet CT-3..CT-5 (k = 0)').toBe(0)
    if (name === 'yellowGreen') expect(solved.k, 'premise of the row: at 95 the table values break CT-4, so the solve darkens').toBeGreaterThan(0)
  }
  test.info().annotations.push({ type: 'measured', description: report.join('; ') })
})

type Point = { x: number; y: number }
const pressAt = async (at: Point): Promise<void> => {
  await page.mouse.move(at.x, at.y)
  await page.mouse.down()
  await page.mouse.up()
  await settle(page)
}
const isArmed = async (id: string): Promise<boolean> => (await page.getAttribute(`[data-icon="${id}"]`, 'data-armed')) === 'true'
// Why: a press inside a bar's grab margin (no DOM element) grabs the bar, and the sample bars move with the day.
// Three single points once fell 2 px right of a bar end; the whole pressed neighborhood must be bare band.
const freeBandPoint = (): Promise<Point | null> =>
  page.evaluate(() => {
    const isBand = (x: number, y: number): boolean => /-band$/.test(document.elementFromPoint(x, y)?.getAttribute('data-figure') ?? '')
    const isClear = (x: number, y: number): boolean => {
      for (let dy = -40; dy <= 90; dy += 10) for (let dx = -60; dx <= 150; dx += 10) if (!isBand(x + dx, y + dy)) return false
      return true
    }
    for (let y = 300; y < 900; y += 10) for (let x = 400; x < 1300; x += 10) if (isClear(x, y)) return { x, y }
    return null
  })
// Why: the stroke width a figure is drawn with, read off the figure itself or its first shape.
const strokeWidthsOf = (prefix: string): Promise<Array<{ figure: string; width: string; fill: string }>> =>
  page.evaluate((p) => {
    return Array.from(document.querySelectorAll(`[data-figure^="${p}"]`)).map((one) => {
      const style = getComputedStyle(one)
      return { figure: one.getAttribute('data-figure') ?? '', width: style.strokeWidth, fill: style.fill }
    })
  }, prefix)

// Spec: FR-019, IMPS-852, IMPS-853, S-374, S-146, S-147, CM-46
test('DFC-870 DFC-871: a placed comment box writes S-374; its frame and leader are drawn S-374 wide, its body filled S-146 and its words in S-147 (light)', async () => {
  const free = await freeBandPoint()
  expect(free, 'premise: an empty band to place a comment box on').not.toBeNull()
  if (!(await isArmed('IC-35'))) await press(page, 'IC-35')
  await pressAt(free!)
  await page.keyboard.type('PressAx')
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
  await settle(page)
  await page.keyboard.press('Escape')
  await settle(page)
  const comments = (await readDocument(page)).scheduleData.commentBoxes ?? []
  expect(comments.length, 'premise: one comment box is placed').toBe(1)
  const comment = comments[0]!
  const id = String(comment['id'])
  const figures = await strokeWidthsOf(`comment-${id}`)
  const body = figures.find((one) => one.figure === `comment-${id}`)
  const leader = figures.find((one) => one.figure === `comment-${id}-leader`)
  const words = await page.evaluate((cid) => {
    const holder = document.querySelector(`[data-figure="comment-${cid}"]`)
    const scope = holder?.closest('g') ?? holder?.parentElement ?? null
    const text = Array.from(scope?.querySelectorAll('text, tspan, div, span') ?? []).find((one) => (one.textContent ?? '').includes('PressAx'))
    if (text === undefined) return null
    const style = getComputedStyle(text)
    return text instanceof SVGElement ? style.fill : style.color
  }, id)
  const stored = comment['style']?.stroke?.widthPx
  test.info().annotations.push({
    type: 'measured',
    description: `S-374 ${S_374}; stored stroke.widthPx ${String(stored)}; figures ${JSON.stringify(figures)}; words ${String(words)}; S-146 ${GROUND_HEX} S-147 ${TEXT_HEX}`,
  })
  expect(stored).toBe(S_374)
  expect(body, 'premise: the body is drawn').toBeDefined()
  expect(leader, 'premise: the leader is drawn').toBeDefined()
  expect(Number.parseFloat(body!.width)).toBe(S_374)
  expect(Number.parseFloat(leader!.width)).toBe(S_374)
  expect(rgbOfCss(body!.fill), 'DFC-871: the body is filled with S-146').toEqual(rgbOfHex(GROUND_HEX))
  expect(rgbOfCss(words ?? ''), 'DFC-871: the words are drawn in S-147').toEqual(rgbOfHex(TEXT_HEX))
})

// Spec: FR-019, IMPS-844, S-369, PR-23
test('DFC-867: a placed highlight box writes the S-369 stroke width and its frame is drawn that wide', async () => {
  const free = await freeBandPoint()
  expect(free, 'premise: an empty band to draw a highlight box on').not.toBeNull()
  if (!(await isArmed('IC-36'))) await press(page, 'IC-36')
  await page.mouse.move(free!.x, free!.y)
  await page.mouse.down()
  await page.mouse.move(free!.x + 60, free!.y + 30)
  await page.mouse.move(free!.x + 120, free!.y + 60)
  await page.mouse.up()
  await settle(page)
  await page.keyboard.press('Escape')
  await settle(page)
  const boxes = (await readDocument(page)).scheduleData.highlightBoxes ?? []
  expect(boxes.length, 'premise: one highlight box is placed').toBe(1)
  const box = boxes[0]!
  const frame = await page.evaluate((id) => {
    const element = document.querySelector(`[data-figure="box-${id}"]`)
    return element === null ? null : { attribute: element.getAttribute('stroke-width'), computed: getComputedStyle(element).strokeWidth }
  }, String(box['id']))
  const stored = box['style']?.stroke?.widthPx
  test.info().annotations.push({ type: 'measured', description: `S-369 default ${S_369}; stored style.stroke.widthPx ${String(stored)}; frame box-${String(box['id'])} stroke-width attribute ${frame?.attribute} computed ${frame?.computed}` })
  expect(stored).toBe(S_369)
  expect(frame).not.toBeNull()
  expect(Number.parseFloat(frame!.computed)).toBe(S_369)
})

// Spec: FR-042, AT-59, DS-13, S-234, S-76, MH-1
test('DFC-1003: a task group minimum height is drawn times the display scale ratio and not times the vertical zoom', async () => {
  const target = await page.evaluate(() => {
    for (const band of Array.from(document.querySelectorAll('[data-figure^="task-group-"][data-figure$="-band"]'))) {
      const r = band.getBoundingClientRect()
      if (r.y > 150 && r.y < 500 && r.height > 0) return { id: (band.getAttribute('data-figure') ?? '').slice(11, -5), height: r.height }
    }
    return null
  })
  expect(target, 'premise: a task group band is drawn near the top').not.toBeNull()
  const minHeight = Math.max(240, Math.ceil(target!.height * 4))
  const set = await apply([{ type: 'editTaskGroup', taskGroupId: target!.id, set: { minHeightPx: minHeight } }])
  expect(set.isAccepted, `premise: the minimum height is written (${JSON.stringify(set.refusal ?? null)})`).toBe(true)
  await settle(page)
  const bandHeight = (): Promise<number> =>
    page.evaluate((id) => document.querySelector(`[data-figure="task-group-${id}-band"]`)?.getBoundingClientRect().height ?? Number.NaN, target!.id)
  const readings: Array<{ scale: number; zoom: number; band: number }> = []
  for (const [scale, zoom] of [[1, 1], [1.5, 1], [1.5, 2], [0.75, 2]] as const) {
    const answer = await apply([{ type: 'editDocumentSettings', set: { displayScaleRatio: scale } }])
    expect(answer.isAccepted, `premise: the scale ${scale} is set (${JSON.stringify(answer.refusal ?? null)})`).toBe(true)
    // Why: Agent API 2.0.0 moves the vertical ratio by verticalZoomTo (CM-119), sent alone in its batch, not by editDocumentSettings.
    const zoomed = await apply([{ type: 'verticalZoomTo', targetRatio: zoom }])
    expect(zoomed.isAccepted, `premise: the zoom ${zoom} is set (${JSON.stringify(zoomed.refusal ?? null)})`).toBe(true)
    await settle(page)
    readings.push({ scale, zoom, band: await bandHeight() })
  }
  test.info().annotations.push({ type: 'measured', description: `task group ${target!.id} natural band ${target!.height.toFixed(1)} px, minHeightPx ${minHeight}; ${readings.map((one) => `scale ${one.scale} zoom ${one.zoom}: band ${one.band.toFixed(1)} px (expected ${(minHeight * one.scale).toFixed(1)})`).join('; ')}` })
  for (const one of readings) expect(Math.abs(one.band - minHeight * one.scale), `scale ${one.scale} zoom ${one.zoom}`).toBeLessThanOrEqual(1)
})
