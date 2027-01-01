// File: cr-980-the-delay-report-window-on-the-shipped-build.test: CR-980 on the shipped build: where the fixed columns let go, where the fix entries wrap, and the tooltips of clipped cells (RW-10, RW-12, T-347, T-374).

import { expect, test, type Browser, type Page } from '@playwright/test'
import { CLEARING_UP_MS, launchReferenceBrowser, nextPaint } from './live-app'
import { openDocument, openStage, pressEntrance, settle, type Stage } from './cr-570-tree-state-stage'
import { bare, specTable } from '../contract/spec-table'
import { rowOf } from './sws-case'
import { taskGroupsDocument } from './w3-t1-stage'

const REPORT = `[data-role="${bare(rowOf(specTable('T-103'), 'U-66').cells[0] ?? '')}"]`
const TABLE_BOX = `${REPORT} [data-table-box]`
// Why: an icon's tooltip names its icon in data-anchor; the tooltip of a report cell names none.
const CELL_TOOLTIP = '[role="tooltip"]:not([data-anchor])'
const DIAGNOSE = 'IC-107'
const SHOW_PROPOSALS = 'IC-155'
// Spec: S-476
const KEPT_ROOM_PX = 190

type Language = 'ja' | 'en'

interface Box {
  readonly x: number
  readonly y: number
  readonly right: number
  readonly bottom: number
}

let browser: Browser | null = null

test.beforeAll(async () => {
  browser = await launchReferenceBrowser()
})

test.afterAll(async () => {
  test.setTimeout(CLEARING_UP_MS)
  await browser?.close()
})

// Why: 1 and 2 give a date to choose (FA-24), 3 to 5 a loop of three lines to choose from (FA-1).
/** @purity pure */
function planText(): string {
  const plan = JSON.parse(taskGroupsDocument({ rows: 5 })) as { scheduleData: { project: Record<string, unknown>; tasks: Record<string, unknown>[] } }
  plan.scheduleData.project['statusDate'] = '2027-05-31T17:00:00'
  const given: readonly { readonly days: readonly [string, string]; readonly started?: string; readonly after?: number }[] = [
    { days: ['2027-05-10', '2027-05-14'], started: '2027-05-10' },
    { days: ['2027-05-17', '2027-05-21'], started: '2027-05-28', after: 1 },
    { days: ['2027-06-10', '2027-06-11'], after: 5 },
    { days: ['2027-06-14', '2027-06-15'], after: 3 },
    { days: ['2027-06-16', '2027-06-17'], after: 4 },
  ]
  given.forEach(({ days, started, after }, at) => {
    const task = plan.scheduleData.tasks[at] as Record<string, unknown>
    task['name'] = `Integration test of the screens and the exchange files of release number ${at + 1}`
    task['start'] = `${days[0]}T08:00:00`
    task['finish'] = `${days[1]}T17:00:00`
    if (started !== undefined) Object.assign(task, { actualStart: `${started}T08:00:00`, actualStop: `${started}T17:00:00` })
    if (after !== undefined) task['predecessorLinks'] = [{ predecessorUid: after, type: 1 }]
  })
  return JSON.stringify(plan)
}

/** @purity non-pure */
async function onReport(language: Language, isOnProposals: boolean, run: (page: Page) => Promise<void>): Promise<void> {
  if (browser === null) throw new Error('no browser')
  const stage: Stage = await openStage(browser, language === 'ja' ? 'ja-JP' : 'en-US')
  try {
    await openDocument(stage.page, 'cr-980.json', planText())
    expect(await pressEntrance(stage.page, DIAGNOSE), 'IC-107 is on the screen').toBe(true)
    if (isOnProposals) expect(await pressEntrance(stage.page, SHOW_PROPOSALS), 'IC-155 is on the screen').toBe(true)
    await run(stage.page)
  } finally {
    await stage.close()
  }
}

/** @purity semi-pure-mutable */
async function boxOf(page: Page, selector: string): Promise<Box> {
  return page.evaluate((asked: string) => {
    const box = document.querySelector(asked)?.getBoundingClientRect()
    if (box === undefined) throw new Error(`${asked} is not on the screen`)
    return { x: box.x, y: box.y, right: box.right, bottom: box.bottom }
  }, selector)
}

/** @purity non-pure */
async function drag(page: Page, from: { x: number; y: number }, byX: number): Promise<void> {
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(from.x + byX, from.y, { steps: 6 })
  await page.mouse.up()
  await settle(page)
}

/** @purity non-pure */
async function resizeWindowTo(page: Page, widthPx: number): Promise<void> {
  const box = await boxOf(page, REPORT)
  await drag(page, { x: box.right - 1, y: (box.y + box.bottom) / 2 }, widthPx - (box.right - box.x))
}

interface Column {
  readonly column: string
  readonly isFixed: boolean
  readonly x: number
  readonly right: number
}

interface TableView {
  readonly clientWidth: number
  readonly right: number
  readonly columns: readonly Column[]
}

/** @purity semi-pure-mutable */
async function readTable(page: Page): Promise<TableView> {
  return page.evaluate(
    ([report, asked]: readonly string[]) => {
      const box = document.querySelector<HTMLElement>(asked ?? '')
      if (box === null) throw new Error('the report shows no table')
      const columns = [...document.querySelectorAll(`${report} thead th`)].map((cell) => {
        const { x, right } = cell.getBoundingClientRect()
        return { column: cell.getAttribute('data-column') ?? '', isFixed: cell.hasAttribute('data-fixed-column'), x, right }
      })
      return { clientWidth: box.clientWidth, right: box.getBoundingClientRect().x + box.clientLeft + box.clientWidth, columns }
    },
    [REPORT, TABLE_BOX],
  )
}

/** @purity pure */
function roomOf(table: TableView): number {
  return table.clientWidth - table.columns.filter((one) => one.isFixed).reduce((sum, one) => sum + one.right - one.x, 0)
}

/** @purity non-pure */
async function resizeToRoom(page: Page, roomPx: number): Promise<void> {
  const box = await boxOf(page, REPORT)
  await resizeWindowTo(page, box.right - box.x + roomPx - roomOf(await readTable(page)))
  expect(roomOf(await readTable(page)), 'premise: the room right of the fixed columns').toBe(roomPx)
}

/** @purity non-pure */
async function sendToRightEnd(page: Page): Promise<{ readonly moved: readonly string[]; readonly scrolled: number; readonly pastRightPx: number }> {
  const scrollTo = (left: number): Promise<number> =>
    page.evaluate(([asked, at]: readonly [string, number]) => {
      const box = document.querySelector<HTMLElement>(asked)
      if (box === null) throw new Error('the report shows no table')
      box.scrollLeft = at
      return box.scrollLeft
    }, [TABLE_BOX, left] as const)
  await scrollTo(0)
  await settle(page)
  const before = await readTable(page)
  const scrolled = await scrollTo(1e6)
  await settle(page)
  const after = await readTable(page)
  await scrollTo(0)
  await settle(page)
  const moved = after.columns.filter((one, at) => one.isFixed && Math.abs(one.x - (before.columns[at]?.x ?? 0)) > 1).map((one) => one.column)
  return { moved, scrolled, pastRightPx: (after.columns.at(-1)?.right ?? 0) - after.right }
}

test.describe('CR-980 SCN-781: the fixed columns let go only while less than S-476 is left', () => {
  for (const isOnProposals of [false, true]) {
    const name = isOnProposals ? 'the proposals' : 'the diagnosis'
    const last = isOnProposals ? 'FM-5' : 'DT-4'

    test(`${name}: by the window's edge, and by the border of ${last}`, async () => {
      await onReport('ja', isOnProposals, async (page) => {
        const fixed = (await readTable(page)).columns.filter((one) => one.isFixed).map((one) => one.column)
        expect(fixed.at(-1)).toBe(last)
        const expectEnd = async (moved: readonly string[], how: string): Promise<void> => {
          const end = await sendToRightEnd(page)
          expect(end.scrolled, 'premise: the table is wider than the window').toBeGreaterThan(50)
          expect(end.moved, how).toEqual(moved)
          expect(end.pastRightPx, `${how}: the right end of the last column is inside`).toBeLessThanOrEqual(1)
        }
        await resizeToRoom(page, KEPT_ROOM_PX - 1)
        await expectEnd(fixed, 'the window leaves 189 px')
        await resizeToRoom(page, KEPT_ROOM_PX)
        await expectEnd([], 'the window leaves 190 px')
        const widenLast = async (byX: number): Promise<void> => {
          const border = (await readTable(page)).columns.find((one) => one.column === last)?.right ?? 0
          const heading = await boxOf(page, `${REPORT} thead th[data-column="${last}"]`)
          await drag(page, { x: border - 1, y: (heading.y + heading.bottom) / 2 }, byX)
        }
        await widenLast(1)
        expect(roomOf(await readTable(page)), 'premise: the border took one pixel').toBe(KEPT_ROOM_PX - 1)
        await expectEnd(fixed, 'the border leaves 189 px')
        await widenLast(-1)
        expect(roomOf(await readTable(page)), 'premise: the border gave the pixel back').toBe(KEPT_ROOM_PX)
        await expectEnd([], 'the border leaves 190 px')
      })
    })
  }
})

// Spec: RW-12
const FIX_ENTRIES = ['separator', 'count', 'IC-166', 'IC-157', 'IC-158']

interface Item {
  readonly name: string
  readonly line: number
  readonly x: number
  readonly right: number
  readonly isCut: boolean
}

/** @purity semi-pure-mutable */
async function readFixEntries(page: Page): Promise<readonly Item[]> {
  return page.evaluate(() => {
    const row = document.querySelector('[data-icon="IC-155"]')?.parentElement
    if (!row) throw new Error('the proposals show no entries')
    const lineOf = (one: Element): number => {
      const box = one.getBoundingClientRect()
      return box.y + box.height / 2
    }
    const first = lineOf(document.querySelector('[data-icon="IC-155"]')!)
    return [...row.children].map((one) => {
      const box = one.getBoundingClientRect()
      const isSeparator = one.getAttribute('aria-hidden') === 'true'
      return {
        name: one.getAttribute('data-icon') ?? (isSeparator ? 'separator' : 'count'),
        line: lineOf(one) - first > box.height / 2 + 1 ? 2 : 1,
        x: box.x,
        right: box.right,
        isCut: !isSeparator && one.scrollWidth > one.clientWidth + 1 && getComputedStyle(one).overflowX !== 'visible',
      }
    })
  })
}

test.describe('CR-980 SCN-779: the fix entries stand right of IC-155 and wrap only when they do not fit', () => {
  const WRAPPED: Readonly<Record<Language, readonly (readonly [number, readonly string[]])[]>> = {
    ja: [[960, []], [640, []], [360, ['IC-157', 'IC-158']]],
    en: [[960, []], [640, ['IC-158']], [360, ['IC-157', 'IC-158']]],
  }

  for (const language of ['ja', 'en'] as const) {
    test(`${language}: 960, 640 and 360 px`, async () => {
      await onReport(language, true, async (page) => {
        for (const [widthPx, wrapped] of WRAPPED[language]) {
          await resizeWindowTo(page, widthPx)
          const report = await boxOf(page, REPORT)
          expect(Math.round(report.right - report.x), 'premise: the window is as wide as asked').toBe(widthPx)
          const entries = await readFixEntries(page)
          expect(entries.map((one) => one.name)).toEqual(['IC-154', 'IC-155', ...FIX_ENTRIES])
          expect(entries.filter((one) => one.line === 2).map((one) => one.name), `${widthPx} px`).toEqual(wrapped)
          expect(entries.filter((one) => one.isCut || one.x < report.x || one.right > report.right).map((one) => one.name), `${widthPx} px: nothing is cut`).toEqual([])
          const table = await boxOf(page, TABLE_BOX)
          expect(report.bottom - table.bottom, 'no strip below the table').toBeLessThanOrEqual(2)
        }
      })
    })
  }
})

const cellOf = (row: string, column: string): string => `${REPORT} tr[data-row-at="${row}"] [data-report-cell="${column}"]`

/** @purity non-pure */
async function rowWith(page: Page, inner: string): Promise<string> {
  const at = await page.locator(`${REPORT} tbody tr:has(${inner})`).first().getAttribute('data-row-at')
  if (at === null) throw new Error(`no row holds ${inner}`)
  return at
}

/** @purity non-pure */
async function pointAt(page: Page, selector: string): Promise<void> {
  const box = await boxOf(page, selector)
  await page.mouse.move((box.x + box.right) / 2, (box.y + box.bottom) / 2)
}

test.describe('CR-980: the full text of a clipped cell', () => {
  test('SCN-775 / SCN-790: the pointer shows the reason, and Esc hides it until the pointer enters another cell', async () => {
    await onReport('en', false, async (page) => {
      const tooltip = page.locator(CELL_TOOLTIP)
      await resizeWindowTo(page, 1700)
      const reason = (await page.locator(cellOf('0', 'DT-7')).textContent()) ?? ''
      await pointAt(page, cellOf('0', 'DT-7'))
      await expect(tooltip).toHaveText(reason)
      await page.keyboard.press('Escape')
      await expect(tooltip).toHaveCount(0)
      await expect(page.locator(REPORT), 'Esc closes the tooltip, not the window').toBeVisible()
      await page.waitForTimeout(600)
      await expect(tooltip, 'it stays hidden under a still pointer').toHaveCount(0)
      await pointAt(page, cellOf('1', 'DT-7'))
      await expect(tooltip).toHaveText((await page.locator(cellOf('1', 'DT-7')).textContent()) ?? '')
      await pointAt(page, `${REPORT} [data-search-word]`)
      await expect(tooltip).toHaveCount(0)
    })
  })

  test('SCN-778 / SCN-792: Tab into a row shows its reason, and Tab out of the row hides it', async () => {
    await onReport('en', false, async (page) => {
      const tooltip = page.locator(CELL_TOOLTIP)
      // Why: a Tab that scrolls the headings reports the scroll one frame later; a person's next Tab comes after it.
      const press = async (key: string): Promise<void> => {
        await page.keyboard.press(key)
        await nextPaint(page)
      }
      const focusedRow = (): Promise<string | null> => page.evaluate(() => document.activeElement?.closest('[data-row-at]')?.getAttribute('data-row-at') ?? null)
      await page.locator(`${REPORT} [data-search-word]`).focus()
      for (let pressed = 0; pressed < 40 && (await focusedRow()) === null; pressed += 1) await press('Tab')
      expect(await focusedRow(), 'Tab reaches the first row').toBe('0')
      await expect(tooltip).toHaveText((await page.locator(cellOf('0', 'DT-7')).textContent()) ?? '')
      for (let pressed = 0; pressed < 10 && (await focusedRow()) !== null; pressed += 1) await press('Shift+Tab')
      expect(await focusedRow(), 'Shift+Tab leaves the rows').toBeNull()
      await expect(tooltip).toHaveCount(0)
    })
  })

  test('SCN-777: a chosen dependency cut by its select is read in full', async () => {
    await onReport('en', true, async (page) => {
      await resizeWindowTo(page, 1600)
      const row = await rowWith(page, 'select')
      const chosen = `${cellOf(row, 'FM-8')} select`
      await page.locator(chosen).selectOption({ index: 1 })
      await settle(page)
      const label = await page.locator(chosen).evaluate((list) => (list as HTMLSelectElement).selectedOptions[0]?.textContent ?? '')
      expect(label.length, 'premise: a long choice').toBeGreaterThan(40)
      await page.locator(chosen).scrollIntoViewIfNeeded()
      await settle(page)
      await pointAt(page, chosen)
      await expect(page.locator(CELL_TOOLTIP)).toHaveText(label)
    })
  })

  for (const language of ['ja', 'en'] as const) {
    test(`SCN-782: ${language}, the date field and its word stand whole in the cell, and the date is not said twice`, async () => {
      await onReport(language, true, async (page) => {
        const row = await rowWith(page, 'input[type="date"]')
        const seen = await page.locator(cellOf(row, 'FM-8')).evaluate((cell) => {
          const range = document.createRange()
          range.selectNodeContents(cell)
          const field = cell.querySelector<HTMLInputElement>('input[type="date"]')!
          return { said: cell.textContent, value: field.value, isFieldFirst: field.getBoundingClientRect().x < range.getBoundingClientRect().right - field.getBoundingClientRect().width, pastRightPx: range.getBoundingClientRect().right - cell.getBoundingClientRect().right, isCut: cell.scrollWidth > cell.clientWidth }
        })
        expect(seen.value).toBe('2027-05-28')
        expect(seen.said?.trim()).toBe(language === 'ja' ? '候補' : 'Suggested')
        expect(seen).toMatchObject({ isFieldFirst: true, isCut: false })
        expect(seen.pastRightPx).toBeLessThanOrEqual(0)
      })
    })
  }
})
