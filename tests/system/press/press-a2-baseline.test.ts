// File: press-a2-baseline.test: Press (prebeta 2026-12): ledger rows at jissoku-machi pressed on the shipped build dist/index.html. Spec-only.
import { expect, test, type Page } from '@playwright/test'
import { bare, specTable } from '../../contract/spec-table'
import { VIEWPORT, launch, openByDrop, openThroughIc1, press, readSample, settle } from '../../use-case/uc-harness'
import { rowOf } from '../sws-case'
import { cancelRelayDialog } from '../relay-dialog'
import { grsJsonFileOf, heldDocumentOf } from '../../fixtures/grs-json-file-document'

test.describe.configure({ mode: 'serial', timeout: 180_000 })

const SUBPIXEL = 0.5
const OUTLINES = '[data-role="Schedule Canvas"] svg [data-figure$="-baseline"]'

let page: Page
let startup = ''

const agent = async (): Promise<void> => {
  if ((await page.evaluate(() => typeof (window as unknown as { grSchedulerAgentApi?: unknown }).grSchedulerAgentApi)) === 'object') return
  await press(page, 'IC-20')
  await cancelRelayDialog(page)
  await expect.poll(() => page.evaluate(() => typeof (window as unknown as { grSchedulerAgentApi?: unknown }).grSchedulerAgentApi)).toBe('object')
}

type Pair = { uid: string; outline: Edges; plan: Edges | null }
type Edges = { left: number; right: number; top: number; bottom: number }
// Why: the geometry box (no stroke) of both figures, in screen px, so the outline and the bar compare edge to edge.
const pairs = (): Promise<Pair[]> =>
  page.evaluate((selector: string) => {
    const edges = (e: Element): { left: number; right: number; top: number; bottom: number } => {
      const g = e as SVGGraphicsElement
      const b = g.getBBox()
      const m = g.getScreenCTM() as DOMMatrix
      return { left: m.a * b.x + m.e, right: m.a * (b.x + b.width) + m.e, top: m.d * b.y + m.f, bottom: m.d * (b.y + b.height) + m.f }
    }
    return [...document.querySelectorAll(selector)].map((one) => {
      const uid = /^task-(\d+)-baseline$/.exec(one.getAttribute('data-figure') ?? '')?.[1] ?? ''
      const plan = document.querySelector(`[data-figure="task-${uid}-plan"]`)
      return { uid, outline: edges(one), plan: plan ? edges(plan) : null }
    })
  }, OUTLINES)

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage({ viewport: VIEWPORT, locale: 'en-US' })
  await launch(page)
  await agent()
  startup = await page.evaluate(() => JSON.stringify((window as unknown as { grSchedulerAgentApi: { readDocument(): unknown } }).grSchedulerAgentApi.readDocument()))
})
test.afterAll(async () => {
  await page.close()
})

// Spec: IC-4, OP-15, FR-015
test('DFC-1142: IC-4 with no baseline asks for the file and then draws the baseline; pressed again it hides and shows it', async () => {
  const before = await page.locator(OUTLINES).count()
  await page.evaluate((text: string) => {
    ;(window as unknown as { __grsNextOpen: unknown }).__grsNextOpen = { name: 'press-a2-baseline.json', text }
  }, startup)
  await press(page, 'IC-4')
  if (await page.locator('[data-role="Confirmation Message"] [data-confirmation-answer="proceed"]').count()) {
    await page.click('[data-role="Confirmation Message"] [data-confirmation-answer="proceed"]')
    await settle(page)
  }
  const shown = await page.locator(OUTLINES).count()
  await press(page, 'IC-4')
  const hidden = await page.locator(OUTLINES).count()
  await press(page, 'IC-4')
  const again = await page.locator(OUTLINES).count()
  test.info().annotations.push({ type: 'measured', description: `outlines: before ${before}; IC-4 with no baseline (file handed to the picker) ${shown}; IC-4 again ${hidden}; and again ${again}` })
  expect(before, 'premise: no baseline at start').toBe(0)
  expect(shown, 'OP-15: the chosen file is drawn as the baseline').toBeGreaterThan(0)
  expect(hidden, 'IC-4 hides the overlay').toBe(0)
  expect(again, 'IC-4 shows it again').toBe(shown)
})

// Spec: FR-015, BL-1, BL-2, BL-3
test('DFC-1014: every drawn task matched in the baseline gets a grey dashed outline at its plan bar', async () => {
  const found = await pairs()
  const style = await page.evaluate((selector: string) => {
    const e = document.querySelector(selector) as Element
    const shape = (e.matches('path, rect, polygon, polyline') ? e : e.querySelector('path, rect, polygon, polyline')) as Element
    const s = getComputedStyle(shape)
    return { stroke: s.stroke, dash: s.strokeDasharray, fill: s.fill, fillOpacity: s.fillOpacity }
  }, OUTLINES)
  const grey = await page.evaluate((css: string) => {
    const probe = document.createElement('div')
    probe.style.color = css
    document.body.append(probe)
    const out = getComputedStyle(probe).color
    probe.remove()
    return out
  }, bare(rowOf(specTable('T-236'), 'S-148').by['\u660e\u308b\u3044\u30c6\u30fc\u30de'] ?? ''))
  const plans = await page.evaluate(() => document.querySelectorAll('[data-role="Schedule Canvas"] svg [data-figure$="-plan"]').length)
  const off = found.filter((one) => one.plan === null || Math.abs(one.outline.left - one.plan.left) > SUBPIXEL || Math.abs(one.outline.right - one.plan.right) > SUBPIXEL)
  test.info().annotations.push({ type: 'measured', description: `${found.length} outlines for ${plans} drawn plan bars; stroke ${style.stroke} (S-443 = S-148 ${grey}), dash "${style.dash}", fill ${style.fill}/${style.fillOpacity}; outlines off their bar's left/right edge: ${off.length}${off.length ? ' e.g. ' + JSON.stringify(off[0]) : ''}` })
  expect(found.length, 'BL-1: one outline per drawn plan bar').toBe(plans)
  expect(style.stroke, 'BL-3: S-443').toBe(grey)
  expect(style.dash === 'none' || style.dash === '', 'BL-3: dashed').toBe(false)
  expect(style.fill === 'none' || Number(style.fillOpacity) === 0, 'BL-3: not filled').toBe(true)
  expect(off.length, 'BL-2: same start/finish, same left and right edge as the plan bar').toBe(0)
})

// Spec: BL-1, BL-2, S-227
test('DFC-1223: with the plan bars hidden the outlines stay, each over the height its plan bar takes', async () => {
  const shown = await pairs()
  await press(page, 'IC-8')
  const hidden = await pairs()
  const plansLeft = await page.evaluate(() => document.querySelectorAll('[data-role="Schedule Canvas"] svg [data-figure$="-plan"]').length)
  await press(page, 'IC-8')
  const byUid = new Map(shown.map((one) => [one.uid, one]))
  const moved = hidden.filter((one) => {
    const was = byUid.get(one.uid)
    return was === undefined || Math.abs(was.outline.top - one.outline.top) > SUBPIXEL || Math.abs(was.outline.bottom - one.outline.bottom) > SUBPIXEL
  })
  const offBar = shown.filter((one) => one.plan !== null && (Math.abs(one.outline.top - one.plan.top) > SUBPIXEL || Math.abs(one.outline.bottom - one.plan.bottom) > SUBPIXEL))
  test.info().annotations.push({ type: 'measured', description: `plan bars shown: ${shown.length} outlines, ${offBar.length} off their bar's height; IC-8 hid the bars (${plansLeft} plan figures left): ${hidden.length} outlines, ${moved.length} moved vertically` })
  expect(plansLeft, 'premise: IC-8 hides the plan bars').toBe(0)
  expect(hidden.length, 'BL-1: S-227 does not stop the outlines').toBe(shown.length)
  expect(offBar.length, 'BL-2: the outline takes its plan bar height').toBe(0)
  expect(moved.length, 'BL-2: with S-227 false the outline keeps the height the plan bar would take').toBe(0)
})

// Spec: BL-2, RV-1, RV-6, FR-158
test('DFC-2765: in a document with times shown, a 4-hour baseline outline stands where its 4-hour plan bar stands', async () => {
  const d = heldDocumentOf(JSON.parse(readSample('Three-Year Product Plan.json'))) as { scheduleData: Record<string, any>; documentSettings: Record<string, any> }
  const group = d.scheduleData['taskGroups'][0]
  d.scheduleData['taskGroups'] = [{ id: group.id, name: group.name, siblingIndex: 0, style: { color: { type: 'theme' } } }]
  d.scheduleData['tasks'] = [
    { uid: 1, name: 'Four hours', start: '2026-04-07T09:00:00', finish: '2026-04-07T13:00:00', milestone: false, siblingIndex: 0, grs: { taskGroupId: group.id, style: { taskShape: 'rectangle', fill: { color: { type: 'theme' }, opacityPercent: 100 }, stroke: { color: { type: 'theme' }, opacityPercent: 100, widthPx: 1 } } } },
    { uid: 2, name: 'A day and a half', start: '2026-04-08T13:00:00', finish: '2026-04-09T17:00:00', milestone: false, siblingIndex: 1, grs: { taskGroupId: group.id, style: { taskShape: 'rectangle', fill: { color: { type: 'theme' }, opacityPercent: 100 }, stroke: { color: { type: 'theme' }, opacityPercent: 100, widthPx: 1 } } } },
  ]
  delete d.scheduleData['resources']
  delete d.scheduleData['assignments']
  d.scheduleData['highestIssuedUid'] = 10
  d.documentSettings = { ...d.documentSettings, isTimeOfDayVisible: true, dayWidthPx: 240, scrollPosition: { type: 'fixed', leftEdgeDay: '2026-04-06', leftEdgeDayOffsetPercent: 0, topEdgeTaskGroupId: group.id, topEdgeTaskGroupOffsetPercent: 0 } }
  const text = JSON.stringify(grsJsonFileOf(d))
  await openByDrop(page, 'press-a2-timed.json', text)
  await openThroughIc1(page, 'press-a2-timed-baseline.json', text, 'IC-73')
  if ((await page.locator(OUTLINES).count()) === 0) await press(page, 'IC-4')
  const found = await pairs()
  test.info().annotations.push({ type: 'measured', description: found.map((one) => `task ${one.uid}: outline ${one.outline.left.toFixed(2)}..${one.outline.right.toFixed(2)}, plan ${one.plan ? `${one.plan.left.toFixed(2)}..${one.plan.right.toFixed(2)}` : 'none'}`).join('; ') || 'no outline' })
  expect(found.length, 'premise: both outlines are drawn').toBe(2)
  for (const one of found) {
    expect(one.plan, `premise: task ${one.uid} plan bar drawn`).not.toBeNull()
    if (one.plan === null) continue
    expect(Math.abs(one.outline.left - one.plan.left), `BL-2: task ${one.uid} left edge`).toBeLessThanOrEqual(SUBPIXEL)
    expect(Math.abs(one.outline.right - one.plan.right), `BL-2: task ${one.uid} right edge`).toBeLessThanOrEqual(SUBPIXEL)
  }
})
