// File: cr-982-a-keyed-date-in-a-table-window-is-taken-whole.test: CR-982 on the shipped build: SCN-790 / SCN-791 -- a day typed digit by digit into a fix proposal or a date filter of a table window is the day that is used (IN-6, FM-8, SV-7).

import { expect, test, type Browser, type Page } from '@playwright/test'
import { openDocument, openStage, pressEntrance, settle, type Stage } from './cr-570-tree-state-stage'
import { CLEARING_UP_MS, barPointOf, launchReferenceBrowser } from './live-app'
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
function lateDocument(rows = 1): string {
  const base = JSON.parse(taskGroupsDocument({ rows, parentTaskOf: {} })) as { scheduleData: { project: { statusDate?: string }; tasks: Record<string, unknown>[] } }
  base.scheduleData.project.statusDate = '2027-06-10T17:00:00'
  Object.assign(base.scheduleData.tasks[0] ?? {}, { start: '2027-05-31T08:00:00', finish: '2027-06-18T17:00:00' })
  return JSON.stringify(base)
}

/** @purity non-pure */
async function reportOpened(rows?: number): Promise<Stage> {
  if (browser === null) throw new Error('no browser')
  const opened = await openStage(browser)
  await openDocument(opened.page, 'cr-982.json', lateDocument(rows))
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

const QUESTION = '[data-confirmation-answer]'
const PALETTE = '[data-role="Command Palette"]'
const TASKS = 4

/** @purity semi-pure-mutable */
async function taskCount(page: Page): Promise<number> {
  return (await readDocumentOf(page)).scheduleData.tasks.length
}

/** @purity non-pure */
async function pressTask(page: Page, uid: number): Promise<void> {
  const at = await barPointOf(page, [uid])
  if (at === null) throw new Error(`no bar of task ${String(uid)} can be pressed`)
  await page.mouse.click(at.x, at.y)
  await settle(page)
}

/** @purity non-pure */
async function pressKey(page: Page, key: string): Promise<void> {
  await page.keyboard.press(key)
  await settle(page)
}

/** @purity semi-pure-mutable */
async function isPaletteShown(page: Page): Promise<boolean> {
  return page.locator(PALETTE).first().isVisible()
}

const REPORT = '[data-role="Delay Diagnosis Report"]'

/** @purity semi-pure-mutable */
async function titleBarPoint(page: Page): Promise<{ x: number; y: number }> {
  const box = await page.locator(REPORT).first().boundingBox()
  if (box === null) throw new Error('the report is not drawn')
  return { x: box.x + box.width / 2, y: box.y + 9 }
}

/** @purity non-pure */
async function pressTitleBar(page: Page): Promise<void> {
  const at = await titleBarPoint(page)
  await page.mouse.click(at.x, at.y)
  await settle(page)
}

interface KeysAnswered {
  readonly pasted: number
  readonly deleted: number
  readonly isPaletteMoved: boolean
  readonly isNewDocumentAsked: boolean
}

// Why: n comes last: it puts a question over the page.
/** @purity non-pure */
async function keysAnswered(page: Page): Promise<KeysAnswered> {
  const before = await taskCount(page)
  await pressKey(page, 'Control+c')
  await pressKey(page, 'Control+v')
  const pasted = await taskCount(page)
  const wasShown = await isPaletteShown(page)
  await pressKey(page, 'p')
  const isPaletteMoved = (await isPaletteShown(page)) !== wasShown
  await pressKey(page, 'Delete')
  const deleted = await taskCount(page)
  await pressKey(page, 'n')
  return { pasted: pasted - before, deleted: pasted - deleted, isPaletteMoved, isNewDocumentAsked: (await page.locator(QUESTION).count()) > 0 }
}

const TAKEN_BY_THE_FIELD: KeysAnswered = { pasted: 0, deleted: 0, isPaletteMoved: false, isNewDocumentAsked: false }
const TAKEN_BY_THE_SCHEDULE: KeysAnswered = { pasted: 1, deleted: 1, isPaletteMoved: true, isNewDocumentAsked: true }

type Opening = (page: Page) => Promise<void>

/** @purity non-pure */
const openFixDate: Opening = async (page) => {
  await pressEntrance(page, SHOW_PROPOSALS)
  await page.locator(FIX_DATE).first().click({ position: { x: 12, y: 8 } })
}

/** @purity non-pure */
const openBound: Opening = async (page) => {
  await page.locator(START_FILTER).first().click()
  await settle(page)
  await page.locator(SINCE).first().click({ position: { x: 12, y: 8 } })
}

/** @purity semi-pure-mutable */
async function isInADate(page: Page): Promise<boolean> {
  return page.evaluate(() => (document.activeElement as HTMLInputElement | null)?.type === 'date')
}

/** @purity non-pure */
async function typeWhole(page: Page): Promise<void> {
  for (const digit of TYPED) await pressKey(page, digit)
}

// Spec: IN-5a, IN-6, FM-8, SV-7
for (const [name, open] of [['the date of a fix proposal', openFixDate], ['a bound of a date filter', openBound]] as const) {
  const rows: readonly (readonly [string, (page: Page) => Promise<void>, KeysAnswered])[] = [
    ['while the focus is in the field', async () => undefined, TAKEN_BY_THE_FIELD],
    ['after a day is typed', typeWhole, TAKEN_BY_THE_FIELD],
    ['after Esc has left the field', async (page) => (await pressKey(page, 'Escape'), expect(await isInADate(page)).toBe(false)), TAKEN_BY_THE_SCHEDULE],
    ['after a day is typed and the title bar of the window is pressed', async (page) => (await typeWhole(page), await pressTitleBar(page), expect(await isInADate(page)).toBe(false)), TAKEN_BY_THE_SCHEDULE],
    ['after a task is pressed', (page) => pressTask(page, 2), TAKEN_BY_THE_SCHEDULE],
    ['after a day is typed and a task is pressed', async (page) => (await typeWhole(page), await pressTask(page, 2)), TAKEN_BY_THE_SCHEDULE],
  ]
  for (const [place, go, answered] of rows) {
    test(`SCN-793 UC-015: ${name}: the keys ${place}`, async () => {
      const { page, close } = await reportOpened(TASKS)
      try {
        await pressTask(page, 3)
        await open(page)
        await go(page)
        expect(await keysAnswered(page)).toEqual(answered)
      } finally {
        await close()
      }
    })
  }
}

test('SCN-794 UC-015: a bound emptied part by part is taken as empty by the key that clears the last part', async () => {
  const { page, close } = await reportOpened(TASKS)
  try {
    const rows = page.locator('[data-role="Delay Diagnosis Report"] tbody tr')
    const before = await rows.count()
    await openBound(page)
    await typeWhole(page)
    await pressKey(page, 'Enter')
    expect(await rows.count(), 'the filter leaves rows out').toBeLessThan(before)
    await page.locator(SINCE).first().click({ position: { x: 12, y: 8 } })
    for (const key of ['Delete', 'ArrowRight', 'Delete', 'ArrowRight']) await pressKey(page, key)
    expect(await rows.count(), 'a part still stands').toBeLessThan(before)
    await pressKey(page, 'Delete')
    expect(await rows.count()).toBe(before)
  } finally {
    await close()
  }
})

test('SCN-795 UC-015: a fix date emptied after Enter shows the proposed day, unticked, and fixes nothing', async () => {
  const { page, close } = await reportOpened()
  try {
    const tick = page.locator(`${PROPOSALS} input[data-delay-fix-part="check"]`).first()
    const date = page.locator(FIX_DATE).first()
    await pressEntrance(page, SHOW_PROPOSALS)
    const proposed = await date.inputValue()
    for (const isTyped of [true, false]) {
      await date.click({ position: { x: 12, y: 8 } })
      if (isTyped) await typeWhole(page)
      if (isTyped) await pressKey(page, 'Enter')
      expect(await tick.isChecked()).toBe(isTyped)
      await date.click({ position: { x: 12, y: 8 } })
      for (const key of ['Delete', 'ArrowRight', 'Delete', 'ArrowRight', 'Delete']) await pressKey(page, key)
      expect([await date.inputValue(), await tick.isChecked()]).toEqual([proposed, false])
    }
  } finally {
    await close()
  }
})

test('SCN-796 UC-015: the window follows the pointer that drags its title bar right after a day is typed (WB-8)', async () => {
  const { page, close } = await reportOpened()
  try {
    await openFixDate(page)
    await typeWhole(page)
    const from = await titleBarPoint(page)
    await page.mouse.move(from.x, from.y)
    await page.mouse.down()
    await page.mouse.move(from.x + 120, from.y - 90, { steps: 4 })
    await settle(page)
    const held = await titleBarPoint(page)
    await page.mouse.up()
    await settle(page)
    expect([held, await titleBarPoint(page)]).toEqual([{ x: from.x + 120, y: from.y - 90 }, { x: from.x + 120, y: from.y - 90 }])
    expect(await page.locator(FIX_DATE).first().inputValue()).toBe(TYPED_DAY)
  } finally {
    await close()
  }
})
