// File: t-353-tv-4-what-the-schedule-filter-keeps-drawn.test: Table T-353 row TV-4 (FR-151) spec-only case on the shipped build: the Schedule Filter keeps highlight boxes, the status line and comment boxes drawn.

import { expect, test, type Page } from '@playwright/test'

import { bare, specTable } from '../contract/spec-table'
import { VIEWPORT, settle } from '../use-case/uc-harness'
import { applied, documentWithTask, opened, topGroupId } from './manual-scenarios-stage'
import { rowOf } from './sws-case'

test.use({ viewport: VIEWPORT, locale: 'ja-JP', channel: 'msedge' })
test.describe.configure({ timeout: 180_000 })

const SEARCH = `[data-role="${bare(rowOf(specTable('T-103'), 'U-64').by['確定名（英）'] ?? '')}"]`
const FILTER = rowOf(specTable('T-109'), 'IC-143').id
const BOX = 'ab000000-0000-4000-8000-000000000353'
const NOTE = 'cc000000-0000-4000-8000-000000000353'

/** @purity non-pure */
async function figures(page: Page): Promise<string[]> {
  return page.evaluate(() => [...document.querySelectorAll('[data-figure]')].map((one) => one.getAttribute('data-figure') ?? ''))
}

// Spec: TV-4
test('with only one task checked and filtered, the highlight box, the status line and the comment box of its drawn task group stay drawn', async ({ page }) => {
  await opened(page)
  const kept = await documentWithTask(page, 'Basic design')
  const group = await topGroupId(page)
  const made = await applied(page, [{ type: 'createTask', taskShape: 'rectangle', start: '2026-12-08T08:00:00', finish: '2026-12-11T17:00:00', taskGroupId: group }], 'a second task')
  const dropped = made.createdUids![0]!
  await applied(page, [{ type: 'editTask', taskUid: dropped, set: { name: 'Integration test' } }], 'it is named')
  await applied(page, [{ type: 'createHighlightBox', highlightBoxId: BOX, firstDay: '2026-12-09', lastDay: '2026-12-12', firstTaskGroupId: group, lastTaskGroupId: group }], 'a highlight box')
  await applied(page, [{ type: 'createCommentBox', commentBoxId: NOTE, leaderTarget: { type: 'freePoint', dateTime: '2026-12-11T12:00:00', taskGroupId: group, taskGroupTopOffsetPercent: 50 } }], 'a comment box')
  await applied(page, [{ type: 'editProject', set: { statusDate: '2026-12-10T17:00:00' } }], 'a status date')
  await page.evaluate((uid) => (window as any).grSchedulerAgentApi.focusTask(uid), kept)
  await settle(page)
  const ofBox = (all: string[]): string[] => all.filter((one) => one.includes(BOX))
  const ofNote = (all: string[]): string[] => all.filter((one) => one.includes(NOTE))
  const before = await figures(page)
  expect(before, 'premise: the second task is drawn').toContain(`task-${dropped}-plan`)
  expect(ofBox(before).length, 'premise: the highlight box is drawn').toBeGreaterThan(0)
  expect(ofNote(before).length, 'premise: the comment box is drawn').toBeGreaterThan(0)
  expect(before, 'premise: the status line is drawn').toContain('status-line')

  await page.keyboard.press('Control+f')
  await settle(page)
  await page.keyboard.type('Basic')
  await settle(page)
  await page.click(`${SEARCH} [data-search-shown-all]`)
  await settle(page)
  await page.click(`${SEARCH} [data-icon="${FILTER}"]`)
  await settle(page)

  const after = await figures(page)
  expect(after, 'premise: the unchecked task is no longer drawn').not.toContain(`task-${dropped}-plan`)
  expect(after, 'premise: the checked task is drawn').toContain(`task-${kept}-plan`)
  expect(ofBox(after), 'the highlight box stays').toEqual(ofBox(before))
  expect(after, 'the status line stays').toContain('status-line')
  expect(ofNote(after), 'the comment box on the drawn task group stays').toEqual(ofNote(before))
})
