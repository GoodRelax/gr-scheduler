// Shared mechanics of the @manual scenarios pressed on the shipped build (docs/spec/08-10-test.md section 8.1, SCN-64..SCN-81).

import { expect, type Page } from '@playwright/test'

import { bare, specTable } from '../contract/spec-table'
import { answerConfirmation, figureBox, enableAgentApi, launch, press, readDocument, settle, type Box } from '../use-case/uc-harness'
import { rowOf } from './sws-case'

export type Point = { x: number; y: number }
export type Outcome = { isAccepted: boolean; refusal?: { reason: string }; createdUids?: number[] }

export const PINNED_NOW = new Date('2026-12-03T09:00:00')
export const REPORT = `[data-role="${bare(rowOf(specTable('T-103'), 'U-66').cells[0] ?? '')}"]`
export const PANEL = '[data-role="Properties Panel"]'
export const TREE = '[data-role="Task Group Title Tree"]'
export const BASIC_DESIGN = '\u57fa\u672c\u8a2d\u8a08'
export const SUZUKI = '\u9234\u6728'

export const middle = (box: Box): Point => ({ x: box.x + box.w / 2, y: box.y + box.h / 2 })

/** @purity non-pure */
export async function opened(page: Page): Promise<void> {
  await page.clock.setFixedTime(PINNED_NOW)
  await launch(page)
  await enableAgentApi(page)
}

/** @purity non-pure */
export async function frame(page: Page): Promise<void> {
  await page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))))
}

/** @purity non-pure */
export async function pressAt(page: Page, at: Point): Promise<void> {
  await page.mouse.move(at.x, at.y)
  await page.mouse.down()
  await page.mouse.up()
  await settle(page)
}

/** @purity non-pure */
export async function pull(page: Page, from: Point, to: Point, steps = 8): Promise<void> {
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  for (let i = 1; i <= steps; i += 1) await page.mouse.move(from.x + ((to.x - from.x) * i) / steps, from.y + ((to.y - from.y) * i) / steps)
  await page.mouse.up()
  await settle(page)
}

/** @purity non-pure */
export async function apply(page: Page, commands: unknown[]): Promise<Outcome> {
  return page.evaluate((commands) => {
    const api = (window as any).grSchedulerAgentApi
    return api.applyCommands({ expectedStamp: api.readStamp(), commands })
  }, commands)
}

/** @purity non-pure */
export async function applied(page: Page, commands: unknown[], what: string): Promise<Outcome> {
  const outcome = await apply(page, commands)
  expect(outcome.isAccepted, `premise: ${what} (${JSON.stringify(outcome.refusal ?? null)})`).toBe(true)
  await settle(page)
  return outcome
}

/** @purity non-pure */
export async function newDocument(page: Page): Promise<void> {
  await press(page, 'IC-98')
  if ((await page.locator('[data-role="Confirmation"]').count()) > 0) await answerConfirmation(page, 'proceed')
}

/** @purity non-pure */
export async function isArmed(page: Page, id: string): Promise<boolean> {
  return (await page.getAttribute(`[data-icon="${id}"]`, 'data-armed')) === 'true'
}

/** @purity non-pure */
export async function topGroupId(page: Page): Promise<string> {
  const groups = (await readDocument(page)).scheduleData.taskGroups
  if (groups.length > 0) return groups[0]!['id'] as string
  const id = '5c0e0000-0000-4000-8000-000000000001'
  await applied(page, [{ type: 'createTaskGroup', id, name: 'Lane', siblingIndex: 0 }], 'a task group is made')
  return id
}

// Why: a new document with one named task, zoomed so the bar is wide, and brought into view.
/** @purity non-pure */
export async function documentWithTask(page: Page, name: string): Promise<number> {
  await newDocument(page)
  const groupId = await topGroupId(page)
  await applied(page, [{ type: 'editDocumentSettings', set: { dayWidthPx: 30 } }], 'the day is 30 px wide')
  const made = await applied(page, [{ type: 'createTask', taskShape: 'rectangle', start: '2026-12-07T08:00:00', finish: '2026-12-18T17:00:00', taskGroupId: groupId }], 'the task is made')
  const uid = made.createdUids![0]!
  await applied(page, [{ type: 'editTask', taskUid: uid, set: { name } }], 'the task is named')
  await page.evaluate((uid) => (window as any).grSchedulerAgentApi.focusTask(uid), uid)
  await settle(page)
  return uid
}

/** @purity non-pure */
export async function placeCommentBox(page: Page, at: Point, text: string): Promise<string> {
  const before = new Set(((await readDocument(page)).scheduleData.commentBoxes ?? []).map((one) => one['id'] as string))
  if (!(await isArmed(page, 'IC-35'))) await press(page, 'IC-35')
  await pressAt(page, at)
  await page.keyboard.type(text)
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  await settle(page)
  const made = ((await readDocument(page)).scheduleData.commentBoxes ?? []).find((one) => !before.has(one['id'] as string))
  expect(made, 'premise: a comment box is placed').toBeDefined()
  return made!['id'] as string
}

/** @purity non-pure */
export async function selectedIds(page: Page): Promise<string[]> {
  return page.evaluate(() => (window as any).grSchedulerAgentApi.readSelection().items.map((one: { id: string }) => one.id))
}

/** @purity non-pure */
export async function freeBandPoint(page: Page, from: Point, size: Point): Promise<Point | null> {
  return page.evaluate(
    ({ from, size }) => {
      const isBand = (x: number, y: number): boolean => /-band$/.test(document.elementFromPoint(x, y)?.getAttribute('data-figure') ?? '')
      for (let y = from.y; y < 900; y += 10) for (let x = from.x; x < 1300; x += 10) if (isBand(x, y) && isBand(x + size.x, y + size.y)) return { x, y }
      return null
    },
    { from, size },
  )
}

/** @purity non-pure */
export async function markerShapes(page: Page, selector: string): Promise<string[]> {
  return page.evaluate((selector) => {
    return [...document.querySelectorAll(selector)].map((e) => {
      if (e.tagName === 'line') return e.getAttribute('y1') === e.getAttribute('y2') ? 'bar' : 'stroke'
      if (e.tagName === 'path') return /^M [\d.]+ [\d.]+ H [\d.]+ M .* L .* L /.test(e.getAttribute('d') ?? '') ? 'arrow' : 'path'
      if (e.tagName === 'polyline') return (e.getAttribute('points') ?? '').trim().split(/\s+/).length === 3 ? 'check' : 'polyline'
      return e.tagName
    })
  }, selector)
}

/** @purity non-pure */
export async function panelLook(page: Page): Promise<{ width: number; showing: string | null; sideScrolls: number }> {
  return page.evaluate((selector) => {
    const panel = document.querySelector(selector) as HTMLElement
    const r = panel.getBoundingClientRect()
    const sideScrolls = [panel, ...panel.querySelectorAll('*')].filter(
      (one) => one.scrollWidth > one.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(one).overflowX),
    ).length
    return { width: r.width, showing: panel.getAttribute('data-showing'), sideScrolls }
  }, PANEL)
}

/** @purity non-pure */
export async function entryWidths(page: Page): Promise<Record<string, { width: number; type: string }>> {
  return page.evaluate((selector) => {
    const out: Record<string, { width: number; type: string }> = {}
    for (const one of document.querySelectorAll(`${selector} input[data-field-row]`)) {
      const row = one.getAttribute('data-field-row') ?? ''
      if (['PR-4', 'PR-5', 'PR-6'].includes(row)) out[row] = { width: one.getBoundingClientRect().width, type: (one as HTMLInputElement).type }
    }
    return out
  }, PANEL)
}

/** @purity non-pure */
export async function leaderTipNear(page: Page, id: string, corner: Point): Promise<number> {
  const leader = (await figureBox(page, `comment-${id}-leader`))!
  const ends = [
    { x: leader.x, y: leader.y },
    { x: leader.x + leader.w, y: leader.y },
    { x: leader.x, y: leader.y + leader.h },
    { x: leader.x + leader.w, y: leader.y + leader.h },
  ]
  return Math.min(...ends.map((one) => Math.hypot(one.x - corner.x, one.y - corner.y)))
}

/** @purity non-pure */
export async function cursorAt(page: Page, at: Point): Promise<string> {
  await page.mouse.move(at.x, at.y)
  await frame(page)
  return page.evaluate(({ x, y }) => {
    for (let e: Element | null = document.elementFromPoint(x, y); e !== null; e = e.parentElement) {
      const shape = getComputedStyle(e).cursor
      if (shape !== 'auto') return shape
    }
    return 'auto'
  }, at)
}

/** @purity non-pure */
export async function marks(page: Page): Promise<string> {
  return page.evaluate(() => [...document.querySelectorAll('[data-figure$="-marker"]')].map((e) => e.outerHTML).join('\n'))
}

/** @purity non-pure */
export async function isDiagnosePressed(page: Page): Promise<boolean> {
  return (await page.locator('[data-icon="IC-107"]').first().getAttribute('data-pressed')) === 'true'
}
