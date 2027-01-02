// File: press-a2-annotations.test: Press (prebeta 2026-12): ledger rows at jissoku-machi pressed on the shipped build dist/index.html. Spec-only.
import { expect, test, type Page } from '@playwright/test'
import { VIEWPORT, launch, pressRowControl, press, settle } from '../../use-case/uc-harness'
import { cancelRelayDialog } from '../relay-dialog'
import { heldDocumentOf } from '../../fixtures/grs-json-file-document'

test.describe.configure({ mode: 'serial', timeout: 180_000 })

const SUBPIXEL = 0.5
const WIDE = 'a2000000-0000-4000-8000-00000000c722'
const NOTE = 'a2000000-0000-4000-8000-00000000c015'

let page: Page

type Api = {
  readDocument(): { scheduleData: { commentBoxes?: { id: string; text?: string | null }[]; highlightBoxes?: { id: string }[]; taskGroups: { id: string; parentTaskGroupId?: string }[] } }
  readStamp(): unknown
  applyCommands(input: unknown): { isAccepted: boolean; refusal?: unknown }
}
const agent = async (): Promise<void> => {
  if ((await page.evaluate(() => typeof (window as unknown as { grSchedulerAgentApi?: unknown }).grSchedulerAgentApi)) === 'object') return
  await press(page, 'IC-20')
  await cancelRelayDialog(page)
  await expect.poll(() => page.evaluate(() => typeof (window as unknown as { grSchedulerAgentApi?: unknown }).grSchedulerAgentApi)).toBe('object')
}
const readDocument = async (): Promise<ReturnType<Api['readDocument']>> => {
  await agent()
  return heldDocumentOf(await page.evaluate(() => (window as unknown as { grSchedulerAgentApi: Api }).grSchedulerAgentApi.readDocument()))
}
const apply = async (commands: unknown[]): Promise<void> => {
  await agent()
  const outcome = await page.evaluate((given: unknown[]) => {
    const api = (window as unknown as { grSchedulerAgentApi: Api }).grSchedulerAgentApi
    return api.applyCommands({ expectedStamp: api.readStamp(), commands: given })
  }, commands)
  expect(outcome.isAccepted, `premise: the commands are accepted (${JSON.stringify(outcome.refusal ?? null)})`).toBe(true)
  await settle(page)
}
type Rect = { x: number; y: number; right: number; bottom: number; w: number; h: number }
const lanes = (): Promise<Rect> =>
  page.evaluate(() => {
    const svg = document.querySelector('[data-role="Schedule Canvas"] svg') as SVGSVGElement
    const r = (svg.querySelector('[data-figure="ruler-ground"]') as Element).getBoundingClientRect()
    const clip = svg.querySelector('clipPath[id^="grs-ground-clip"] rect') as Element
    const m = svg.getScreenCTM() as DOMMatrix
    const c = { bottom: m.d * (Number(clip.getAttribute('y')) + Number(clip.getAttribute('height'))) + m.f }
    return { x: r.x, y: r.bottom, right: r.right, bottom: c.bottom, w: r.width, h: c.bottom - r.bottom }
  })
const boxShapeOf = (figure: string): Promise<Rect | null> =>
  page.evaluate((f: string) => {
    const e = document.querySelector(`[data-figure="${f}"]`)
    if (!e) return null
    const shape = e.tagName.toLowerCase() === 'rect' ? e : e.querySelector('rect')
    const r = (shape ?? e).getBoundingClientRect()
    return { x: r.x, y: r.y, right: r.right, bottom: r.bottom, w: r.width, h: r.height }
  }, figure)

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage({ viewport: VIEWPORT, locale: 'en-US' })
  await launch(page)
})
test.afterAll(async () => {
  await page.close()
})

let placed = ''

// Spec: AR-5, IC-35, FR-019
test('DFC-2132: IC-35 armed, a click on an empty spot of the schedule places one comment box there', async () => {
  const before = (await readDocument()).scheduleData.commentBoxes?.length ?? 0
  await press(page, 'IC-35')
  const area = await lanes()
  const spot = await page.evaluate((a: Rect) => {
    for (let y = a.y + a.h * 0.4; y < a.bottom - 20; y += 11) {
      for (let x = a.x + a.w * 0.4; x < a.right - 40; x += 13) {
        const stack = (px: number, py: number): string[] => document.elementsFromPoint(px, py).map((one) => one.closest('[data-figure]')?.getAttribute('data-figure') ?? '')
        let clear = true
        for (const [dx, dy] of [[-30, -30], [30, -30], [-30, 30], [30, 30], [0, 0]]) {
          if (stack(x + (dx ?? 0), y + (dy ?? 0)).some((name) => /^task-\d|^dep-|^comment-|^box-|^status-line|^progress-line/.test(name))) clear = false
        }
        if (clear) return { x, y, name: stack(x, y).find((one) => one !== '') ?? '' }
      }
    }
    return null
  }, area)
  expect(spot, 'premise: an empty spot is on the screen').not.toBeNull()
  if (spot === null) return
  await page.mouse.click(spot.x, spot.y)
  await settle(page)
  await page.keyboard.press('Escape')
  await settle(page)
  const boxes = (await readDocument()).scheduleData.commentBoxes ?? []
  test.info().annotations.push({ type: 'measured', description: `IC-35 then a click at (${spot.x.toFixed(0)}, ${spot.y.toFixed(0)}) over "${spot.name || 'ground'}": comment boxes ${before} -> ${boxes.length}` })
  expect(boxes.length, 'AR-5: one comment box is placed').toBe(before + 1)
  placed = boxes[boxes.length - 1]?.id ?? ''
})

// Spec: IMPS-1029, IMPS-1030, FR-097
test('DFC-722: an empty comment box is at least as wide and as high as its letters', async () => {
  expect(placed, 'premise: DFC-2132 placed an empty box').not.toBe('')
  const doc = await readDocument()
  const empty = doc.scheduleData.commentBoxes?.find((one) => one.id === placed)
  expect(empty?.text ?? null, 'premise: the placed box has no text').toBeFalsy()
  const group = doc.scheduleData.taskGroups[Math.floor(doc.scheduleData.taskGroups.length / 2)]?.id ?? ''
  await apply([
    { type: 'createCommentBox', commentBoxId: WIDE, leaderTarget: { type: 'freePoint', dateTime: '2027-02-15T12:00:00', taskGroupId: group, taskGroupTopOffsetPercent: 50 } },
    { type: 'editCommentBox', commentBoxId: WIDE, set: { text: 'W' } },
  ])
  const letters = await page.evaluate((f: string) => {
    const t = document.querySelector(`text[data-figure^="comment-${f}"], [data-figure^="comment-${f}"] text`) as SVGTextElement | null
    if (!t) return NaN
    const m = t.getScreenCTM()
    return parseFloat(getComputedStyle(t).fontSize) * (m ? Math.hypot(m.a, m.b) : 1)
  }, WIDE)
  const box = await boxShapeOf(`comment-${placed}`)
  test.info().annotations.push({ type: 'measured', description: `empty box ${box ? `${box.w.toFixed(2)} x ${box.h.toFixed(2)}` : 'not drawn'} px; the letters of a box with the same default size are ${letters.toFixed(2)} px` })
  expect(Number.isFinite(letters), 'premise: the letters of a text box are read').toBe(true)
  expect(box, 'premise: the empty box is drawn').not.toBeNull()
  if (box === null) return
  expect(box.w, 'IMPS-1029: width').toBeGreaterThanOrEqual(letters - SUBPIXEL)
  expect(box.h, 'IMPS-1029: height').toBeGreaterThanOrEqual(letters - SUBPIXEL)
})

// Spec: IMPS-842, FR-019
test('DFC-1015: hiding the bottom row of a highlight box shrinks the box to the rows still on the screen', async () => {
  await launch(page)
  const doc = await readDocument()
  const parents = new Set(doc.scheduleData.taskGroups.map((one) => one.parentTaskGroupId).filter((one) => one !== undefined))
  const drawn = await page.evaluate(() =>
    [...document.querySelectorAll('[data-figure^="task-group-"][data-figure$="-band"]')]
      .map((one) => ({ id: (one.getAttribute('data-figure') ?? '').slice(11, -5), top: one.getBoundingClientRect().top, bottom: one.getBoundingClientRect().bottom }))
      .sort((a, b) => a.top - b.top),
  )
  const area = await lanes()
  const visible = drawn.filter((one) => one.top >= area.y && one.bottom <= area.bottom - 40)
  let at = -1
  for (let i = 2; i < visible.length; i++) if (!parents.has(visible[i]!.id) && visible[i]!.id !== visible[i - 1]!.id) at = i
  expect(at, 'premise: three drawn rows, the last one without children').toBeGreaterThan(1)
  const first = visible[at - 2]!
  const middle = visible[at - 1]!
  const last = visible[at]!
  await apply([{ type: 'createHighlightBox', highlightBoxId: NOTE, firstDay: '2027-01-04', lastDay: '2027-03-26', firstTaskGroupId: first.id, lastTaskGroupId: last.id }])
  const before = await boxShapeOf(`box-${NOTE}`)
  await pressRowControl(page, last.id, 'IC-59')
  const after = await boxShapeOf(`box-${NOTE}`)
  const middleNow = await page.evaluate((id: string) => document.querySelector(`[data-figure="task-group-${id}-band"]`)?.getBoundingClientRect().bottom ?? NaN, middle.id)
  test.info().annotations.push({ type: 'measured', description: `box over rows ${first.id.slice(0, 8)}..${last.id.slice(0, 8)}: height ${before?.h.toFixed(1)} px (bottom ${before?.bottom.toFixed(1)}); the bottom row stored away with IC-59: height ${after?.h.toFixed(1)} px (bottom ${after?.bottom.toFixed(1)}), the row above it ends at ${middleNow.toFixed(1)}` })
  expect(before, 'premise: the box is drawn').not.toBeNull()
  expect(after, 'the box is still drawn over the rows on the screen').not.toBeNull()
  if (before === null || after === null) return
  expect(after.h, 'IMPS-842: the box shrinks, it does not grow').toBeLessThan(before.h)
  expect(after.bottom, 'IMPS-842: it ends with the rows still on the screen').toBeLessThanOrEqual(middleNow + 2)
})
