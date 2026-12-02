// Table T-448 (FR-052) spec-only case on the shipped build: the widest task group panel accepted depends on the Properties Panel too.

import { expect, test, type Page } from '@playwright/test'

import { bare, specTable } from '../contract/spec-table'
import { VIEWPORT, press, readDocument } from '../use-case/uc-harness'
import { PANEL, apply, opened } from './manual-scenarios-stage'
import { rowOf } from './sws-case'

test.use({ viewport: VIEWPORT, locale: 'ja-JP', channel: 'msedge' })
test.describe.configure({ timeout: 240_000 })

const TASK_GROUP_PANEL = `[data-role="${bare(rowOf(specTable('T-103'), 'U-22').by['確定名（英）'] ?? '')}"]`
const SETTINGS_FACE = rowOf(specTable('T-109'), 'IC-17').id
const CLOSE = rowOf(specTable('T-109'), 'IC-52').id

/** @purity non-pure */
async function widthOf(page: Page, selector: string): Promise<number> {
  return page.evaluate((wanted) => document.querySelector(wanted)?.getBoundingClientRect().width ?? 0, selector)
}

/** @purity non-pure */
async function isTaken(page: Page, width: number): Promise<boolean> {
  return (await apply(page, [{ type: 'editDocumentSettings', set: { taskGroupPanelWidthPx: width } }])).isAccepted
}

// Why: the widest whole px the CM-111 accepts, found by halving; each accepted try is written and then superseded.
/** @purity non-pure */
async function widestTaken(page: Page): Promise<number> {
  let low = Number((await readDocument(page)).documentSettings['taskGroupPanelWidthPx'])
  expect(await isTaken(page, low), 'premise: the current width is accepted').toBe(true)
  let high = low
  while (await isTaken(page, high)) high *= 2
  while (high - low > 1) {
    const middle = Math.floor((low + high) / 2)
    if (await isTaken(page, middle)) low = middle
    else high = middle
  }
  return low
}

// Spec: IMPS-1780
test('the same task group panel width is accepted with the Properties Panel closed and refused with it open', async ({ page }) => {
  test.fail(true, 'DFC-3849: with the Properties Panel open, CM-111 still takes the width the closed panel allows; the two panels overlap and the lanes are 0 px')
  await opened(page)
  const start = Number((await readDocument(page)).documentSettings['taskGroupPanelWidthPx'])
  const drawnPerStored = (await widthOf(page, TASK_GROUP_PANEL)) / start
  const closed = await widestTaken(page)
  expect(await isTaken(page, start), 'premise: back to the start width').toBe(true)
  await press(page, SETTINGS_FACE)
  const panel = await widthOf(page, PANEL)
  expect(panel, 'premise: the Properties Panel is open').toBeGreaterThan(0)
  const open = await widestTaken(page)
  expect(open, 'the open Properties Panel narrows what the task group panel may take').toBeLessThan(closed)
  expect(Math.abs((closed - open) * drawnPerStored - panel), 'by the drawn width of the Properties Panel').toBeLessThanOrEqual(2 * drawnPerStored + 1)
  expect(await isTaken(page, closed), 'the width taken with the panel closed is refused with it open').toBe(false)
  await press(page, CLOSE, PANEL)
  expect(await isTaken(page, closed), 'and taken again once the panel is closed').toBe(true)
})
