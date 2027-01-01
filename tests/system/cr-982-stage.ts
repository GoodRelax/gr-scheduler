// File: cr-982-stage: CR-982 on the shipped build: the stage the keyed-date cases press (open the report with a dated proposal, reach the two kinds of date entry, type).

import { expect, type Browser, type Page } from '@playwright/test'
import { openDocument, openStage, pressEntrance, settle, type Stage } from './cr-570-tree-state-stage'
import { readDocumentOf, taskGroupsDocument } from './w3-t1-stage'

export const DIAGNOSE = 'IC-107'
export const SHOW_PROPOSALS = 'IC-155'
export const OVERWRITE_AND_FIX = 'IC-157'
export const PROPOSALS = '[data-role="Delay Fix Proposals"]'
export const FIX_DATE = `${PROPOSALS} input[data-delay-fix-part="date"]`
export const START_FILTER = '[data-role="Delay Diagnosis Report"] [data-search-filter-column="DT-5"]'
export const SINCE = '[data-search-filter-menu] input[data-search-filter-bound="since"]'

// Why: the stage's browser speaks en-US, whose date entry reads month, day, year.
export const TYPED = '06022027'
export const TYPED_DAY = '2027-06-02'

// Why: a task planned before the status date with no actual start has one proposal, a suggested actual start.
/** @purity pure */
export function lateDocument(rows = 1): string {
  const base = JSON.parse(taskGroupsDocument({ rows, parentTaskOf: {} })) as { scheduleData: { project: { statusDate?: string }; tasks: Record<string, unknown>[] } }
  base.scheduleData.project.statusDate = '2027-06-10T17:00:00'
  Object.assign(base.scheduleData.tasks[0] ?? {}, { start: '2027-05-31T08:00:00', finish: '2027-06-18T17:00:00' })
  return JSON.stringify(base)
}

/** @purity non-pure */
export async function reportOpened(browser: Browser | null, rows?: number): Promise<Stage> {
  if (browser === null) throw new Error('no browser')
  const opened = await openStage(browser)
  await openDocument(opened.page, 'cr-982.json', lateDocument(rows))
  expect(await pressEntrance(opened.page, DIAGNOSE), 'IC-107 is on the screen').toBe(true)
  return opened
}

/** @purity semi-pure-mutable */
export async function actualStart(page: Page): Promise<string | undefined> {
  return ((await readDocumentOf(page)).scheduleData.tasks as { actualStart?: string }[])[0]?.actualStart?.slice(0, 10)
}

/** @purity non-pure */
export async function pressKey(page: Page, key: string): Promise<void> {
  await page.keyboard.press(key)
  await settle(page)
}

export const REPORT = '[data-role="Delay Diagnosis Report"]'

/** @purity semi-pure-mutable */
export async function titleBarPoint(page: Page): Promise<{ x: number; y: number }> {
  const box = await page.locator(REPORT).first().boundingBox()
  if (box === null) throw new Error('the report is not drawn')
  return { x: box.x + box.width / 2, y: box.y + 9 }
}

export type Opening = (page: Page) => Promise<void>

/** @purity non-pure */
export const openFixDate: Opening = async (page) => {
  await pressEntrance(page, SHOW_PROPOSALS)
  await page.locator(FIX_DATE).first().click({ position: { x: 12, y: 8 } })
}

/** @purity non-pure */
export const openBound: Opening = async (page) => {
  await page.locator(START_FILTER).first().click()
  await settle(page)
  await page.locator(SINCE).first().click({ position: { x: 12, y: 8 } })
}

/** @purity non-pure */
export async function typeWhole(page: Page, digits = TYPED): Promise<void> {
  for (const digit of digits) await pressKey(page, digit)
}

// Why: the three parts of a date, cleared from the first to the last as a person clears them.
/** @purity non-pure */
export async function emptyByParts(page: Page): Promise<void> {
  for (const key of ['Delete', 'ArrowRight', 'Delete', 'ArrowRight', 'Delete']) await pressKey(page, key)
}
