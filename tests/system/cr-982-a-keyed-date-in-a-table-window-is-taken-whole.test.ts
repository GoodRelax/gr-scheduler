// File: cr-982-a-keyed-date-in-a-table-window-is-taken-whole.test: CR-982 on the shipped build: SCN-790 / SCN-791 -- a day typed digit by digit into a fix proposal or a date filter of a table window is the day that is used (IN-6, FM-8, SV-7).

import { expect, test, type Browser, type Page } from '@playwright/test'
import { openDocument, openStage, pressEntrance, settle, type Stage } from './cr-570-tree-state-stage'
import { CLEARING_UP_MS, launchReferenceBrowser } from './live-app'
import { readDocumentOf, taskGroupsDocument } from './w3-t1-stage'

const DIAGNOSE = 'IC-107'
const SHOW_PROPOSALS = 'IC-155'
const OVERWRITE_AND_FIX = 'IC-157'
const PROPOSALS = '[data-role="Delay Fix Proposals"]'
const FIX_DATE = `${PROPOSALS} input[data-delay-fix-part="date"]`
const START_FILTER = '[data-role="Delay Diagnosis Report"] [data-search-filter-column="DT-5"]'
const SINCE = '[data-search-filter-menu] input[data-search-filter-bound="since"]'

// Why: the stage's browser speaks en-US, whose date entry reads month, day, year.
const TYPED = '06022027'
const TYPED_DAY = '2027-06-02'

let browser: Browser | null = null

test.beforeAll(async () => {
  browser = await launchReferenceBrowser()
})

test.afterAll(async () => {
  test.setTimeout(CLEARING_UP_MS)
  await browser?.close()
})

// Why: a task planned before the status date with no actual start has one proposal, a suggested actual start.
/** @purity pure */
function lateDocument(): string {
  const base = JSON.parse(taskGroupsDocument({ rows: 1, parentTaskOf: {} })) as { scheduleData: { project: { statusDate?: string }; tasks: Record<string, unknown>[] } }
  base.scheduleData.project.statusDate = '2027-06-10T17:00:00'
  Object.assign(base.scheduleData.tasks[0] ?? {}, { start: '2027-05-31T08:00:00', finish: '2027-06-18T17:00:00' })
  return JSON.stringify(base)
}

/** @purity non-pure */
async function reportOpened(): Promise<Stage> {
  if (browser === null) throw new Error('no browser')
  const opened = await openStage(browser)
  await openDocument(opened.page, 'cr-982.json', lateDocument())
  expect(await pressEntrance(opened.page, DIAGNOSE), 'IC-107 is on the screen').toBe(true)
  return opened
}

/** @purity non-pure */
async function typeDay(page: Page, selector: string): Promise<void> {
  const entry = page.locator(selector).first()
  await entry.click({ position: { x: 12, y: 8 } })
  for (const digit of TYPED) {
    await page.keyboard.press(digit)
    await settle(page)
  }
}

/** @purity semi-pure-mutable */
async function actualStart(page: Page): Promise<string | undefined> {
  return ((await readDocumentOf(page)).scheduleData.tasks as { actualStart?: string }[])[0]?.actualStart?.slice(0, 10)
}

test('SCN-790 UC-015: a day typed into a fix proposal and then Overwrite and Fix put that very day into the schedule @UC-015.OK', async () => {
  const { page, close } = await reportOpened()
  try {
    await pressEntrance(page, SHOW_PROPOSALS)
    await typeDay(page, FIX_DATE)
    expect(await page.locator(FIX_DATE).first().inputValue()).toBe(TYPED_DAY)
    expect(await pressEntrance(page, OVERWRITE_AND_FIX)).toBe(true)
    await expect.poll(() => actualStart(page)).toBe(TYPED_DAY)
  } finally {
    await close()
  }
})

test('SCN-790 UC-015: Esc takes a typed day back and leaves the window open', async () => {
  const { page, close } = await reportOpened()
  try {
    await pressEntrance(page, SHOW_PROPOSALS)
    const before = await page.locator(FIX_DATE).first().inputValue()
    await typeDay(page, FIX_DATE)
    await page.keyboard.press('Escape')
    await settle(page)
    expect(await page.locator(FIX_DATE).first().inputValue()).toBe(before)
    expect(await actualStart(page)).toBeUndefined()
  } finally {
    await close()
  }
})

test('SCN-791 UC-015: a day typed into a bound of a date filter stays as typed', async () => {
  const { page, close } = await reportOpened()
  try {
    await page.locator(START_FILTER).first().click()
    await settle(page)
    await typeDay(page, SINCE)
    await page.keyboard.press('Enter')
    await settle(page)
    expect(await page.locator(SINCE).first().inputValue()).toBe(TYPED_DAY)
  } finally {
    await close()
  }
})

test('SCN-791 UC-015: a day typed into a bound stays when the press that leaves it closes the filter', async () => {
  const { page, close } = await reportOpened()
  try {
    await page.locator(START_FILTER).first().click()
    await settle(page)
    await typeDay(page, SINCE)
    await page.locator('[data-role="Delay Diagnosis Report"] [data-search-word]').first().click()
    await settle(page)
    expect(await page.locator(SINCE).count(), 'the press outside closed the filter').toBe(0)
    await page.locator(START_FILTER).first().click()
    await settle(page)
    expect(await page.locator(SINCE).first().inputValue()).toBe(TYPED_DAY)
  } finally {
    await close()
  }
})

test('SCN-792 UC-015: Delete in the date of a fix proposal deletes no selected task', async () => {
  const { page, close } = await reportOpened()
  try {
    const count = async (): Promise<number> => (await readDocumentOf(page)).scheduleData.tasks.length
    const before = await count()
    await page.keyboard.press('Control+a')
    await pressEntrance(page, SHOW_PROPOSALS)
    await page.locator(FIX_DATE).first().click({ position: { x: 12, y: 8 } })
    await page.keyboard.press('Delete')
    await settle(page)
    expect(await page.locator('[data-confirmation-answer]').count(), 'nothing asks about a deletion').toBe(0)
    expect(await count()).toBe(before)
  } finally {
    await close()
  }
})
