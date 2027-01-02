// File: cr-980-the-delay-report-window-on-the-shipped-build.test: CR-980 on the shipped build: where the fixed columns let go, where the fix entries wrap, and the tooltips of clipped cells (RW-10, RW-12, T-347, T-374).

import { expect, test, type Browser, type Locator, type Page } from '@playwright/test'
import { CLEARING_UP_MS, launchReferenceBrowser, nextPaint } from './live-app'
import { keyOf, openDocument, openStage, pressEntrance, settle, type Stage } from './cr-570-tree-state-stage'
import { bare, specTable } from '../contract/spec-table'
import { rowOf } from './sws-case'
import { taskGroupsDocument } from './w3-t1-stage'

const REPORT = `[data-role="${bare(rowOf(specTable('T-103'), 'U-66').cells[0] ?? '')}"]`
const SEARCH = `[data-role="${bare(rowOf(specTable('T-103'), 'U-64').cells[0] ?? '')}"]`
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

// Why: 1 and 2 give a date to choose (FA-24), 3 to 5 a loop of three lines to choose from (FA-1); each pair after them is like 1 and 2.
/** @purity pure */
function planText(pairs: number): string {
  const plan = JSON.parse(taskGroupsDocument({ rows: 5 + pairs * 2 })) as { scheduleData: { project: Record<string, unknown>; tasks: Record<string, unknown>[] } }
  plan.scheduleData.project['statusDate'] = '2027-05-31T17:00:00'
  const given: readonly { readonly days: readonly [string, string]; readonly started?: string; readonly after?: number }[] = [
    { days: ['2027-05-10', '2027-05-14'], started: '2027-05-10' },
    { days: ['2027-05-17', '2027-05-21'], started: '2027-05-28', after: 1 },
    { days: ['2027-06-10', '2027-06-11'], after: 5 },
    { days: ['2027-06-14', '2027-06-15'], after: 3 },
    { days: ['2027-06-16', '2027-06-17'], after: 4 },
    ...Array.from({ length: pairs }, (_one, pair) => [
      { days: ['2027-05-10', '2027-05-14'] as const, started: '2027-05-10' },
      { days: ['2027-05-17', '2027-05-21'] as const, started: '2027-05-28', after: 6 + pair * 2 },
    ]).flat(),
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
async function onReport(language: Language, isOnProposals: boolean, run: (page: Page) => Promise<void>, pairs = 0): Promise<void> {
  if (browser === null) throw new Error('no browser')
  const stage: Stage = await openStage(browser, language === 'ja' ? 'ja-JP' : 'en-US')
  try {
    await openDocument(stage.page, 'cr-980.json', planText(pairs))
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
async function resizeWindowTo(page: Page, widthPx: number, surface = REPORT): Promise<void> {
  const box = await boxOf(page, surface)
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
async function readTable(page: Page, surface = REPORT): Promise<TableView> {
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
    [surface, surface + ' [data-table-box]'],
  )
}

/** @purity pure */
function roomOf(table: TableView): number {
  return table.clientWidth - table.columns.filter((one) => one.isFixed).reduce((sum, one) => sum + one.right - one.x, 0)
}

/** @purity non-pure */
async function resizeToRoom(page: Page, roomPx: number, surface = REPORT): Promise<void> {
  const box = await boxOf(page, surface)
  await resizeWindowTo(page, box.right - box.x + roomPx - roomOf(await readTable(page, surface)), surface)
  expect(roomOf(await readTable(page, surface)), 'premise: the room right of the fixed columns').toBe(roomPx)
}

/** @purity non-pure */
async function sendToRightEnd(page: Page, surface = REPORT): Promise<{ readonly moved: readonly string[]; readonly scrolled: number; readonly pastRightPx: number }> {
  const scrollTo = (left: number): Promise<number> =>
    page.evaluate(([asked, at]: readonly [string, number]) => {
      const box = document.querySelector<HTMLElement>(asked)
      if (box === null) throw new Error('the report shows no table')
      box.scrollLeft = at
      return box.scrollLeft
    }, [surface + ' [data-table-box]', left] as const)
  await scrollTo(0)
  await settle(page)
  const before = await readTable(page, surface)
  const scrolled = await scrollTo(1e6)
  await settle(page)
  const after = await readTable(page, surface)
  await scrollTo(0)
  await settle(page)
  const moved = after.columns.filter((one, at) => one.isFixed && Math.abs(one.x - (before.columns[at]?.x ?? 0)) > 1).map((one) => one.column)
  return { moved, scrolled, pastRightPx: (after.columns.at(-1)?.right ?? 0) - after.right }
}

/** @purity non-pure */
async function widenColumn(page: Page, surface: string, column: string, byX: number): Promise<void> {
  const heading = await boxOf(page, `${surface} thead th[data-column="${column}"]`)
  await drag(page, { x: heading.right - 1, y: (heading.y + heading.bottom) / 2 }, byX)
}

const CLEAR_OF_EDGE_PX = 6

// Why: the panes of the table each draw a part of a row, so the row's place joins its fix type and its check.
/** @purity semi-pure-mutable */
async function readFixCheck(page: Page): Promise<Locator> {
  const fixType = page.locator(`${TABLE_BOX} [data-table-cell="FM-3"]`, { hasText: /^(Suggested Date|日付の候補)$/ }).first()
  const row = await fixType.evaluate((cell) => cell.closest('[data-row-at]')?.getAttribute('data-row-at'))
  return page.locator(`${TABLE_BOX} [data-row-at="${row}"] [data-table-cell="FM-1"] input[type="checkbox"]`)
}

// Spec: FM-10, IC-157, IC-156
/** @purity non-pure */
async function fixOneAndShowLog(page: Page): Promise<void> {
  await (await readFixCheck(page)).click()
  await settle(page)
  expect(await pressEntrance(page, 'IC-157'), 'IC-157 applies the checked fix').toBe(true)
  expect(await pressEntrance(page, 'IC-156'), 'IC-156 shows the fix log').toBe(true)
}

test.describe('SCN-781 SCN-830 SCN-839 fixed columns at the width threshold', () => {
  for (const [name, surface, last, checkbox] of [
    ['search', SEARCH, 'SQ-1', 'SQ-10'],
    ['diagnosis', REPORT, 'DT-4', 'DT-8'],
    ['proposals', REPORT, 'FM-5', 'FM-1'],
    ['log', REPORT, 'FM-5', null],
  ] as const) {
    test(`${name}: by the window's edge, and by the border of ${last}`, async () => {
      await onReport('ja', name === 'proposals' || name === 'log', async (page) => {
        if (name === 'log') await fixOneAndShowLog(page)
        if (surface === SEARCH) {
          await page.keyboard.press(keyOf('SK-24'))
          await settle(page)
        }
        // Why: the log has one column past the fixed ones, as wide as the threshold, so it scrolls only once that column is wider.
        if (name === 'log') {
          await resizeToRoom(page, KEPT_ROOM_PX, surface)
          await widenColumn(page, surface, 'FM-6', 100)
        }
        const fixed = (await readTable(page, surface)).columns.filter((one) => one.isFixed).map((one) => one.column)
        const released = fixed.filter((column) => column !== checkbox)
        expect(fixed[0] === checkbox).toBe(checkbox !== null)
        expect(fixed.at(-1)).toBe(last)
        const expectEnd = async (moved: readonly string[], how: string): Promise<void> => {
          const end = await sendToRightEnd(page, surface)
          expect(end.scrolled, 'premise: the table is wider than the window').toBeGreaterThan(50)
          expect(end.moved, how).toEqual(moved)
          expect(end.pastRightPx, `${how}: the right end of the last column is inside`).toBeLessThanOrEqual(1)
        }
        await resizeToRoom(page, KEPT_ROOM_PX - 1, surface)
        await expectEnd(released, 'the window leaves 189 px')
        await resizeToRoom(page, KEPT_ROOM_PX, surface)
        await expectEnd([], 'the window leaves 190 px')
        await widenColumn(page, surface, last, 1)
        expect(roomOf(await readTable(page, surface)), 'premise: the border took one pixel').toBe(KEPT_ROOM_PX - 1)
        await expectEnd(released, 'the border leaves 189 px')
        await widenColumn(page, surface, last, -1)
        expect(roomOf(await readTable(page, surface)), 'premise: the border gave the pixel back').toBe(KEPT_ROOM_PX)
        await expectEnd([], 'the border leaves 190 px')
      })
    })
  }
})

// Why: a check draws the table again, so a handle taken before it reads a table off the screen, where every offset is 0;
// the table on the screen is looked up at each look, before and after each paint.
/** @purity non-pure */
async function watchScrollLeft(page: Page): Promise<() => Promise<readonly number[]>> {
  await page.evaluate((selector: string) => {
    const watched = window as unknown as { __scrollLefts: number[] }
    watched.__scrollLefts = []
    const look = (): void => void watched.__scrollLefts.push(document.querySelector(selector)?.scrollLeft ?? -1)
    const eachFrame = (): void => {
      look()
      setTimeout(look)
      requestAnimationFrame(eachFrame)
    }
    eachFrame()
  }, TABLE_BOX)
  return () => page.evaluate(() => (window as unknown as { __scrollLefts: number[] }).__scrollLefts)
}

// Spec: SV-20
// Why: a row that still asks for a choice takes no check (FM-1), so the row with a suggested date is pressed.
test('SCN-843 the fix checkbox stays usable after scrolling right', async () => {
  await onReport('en', true, async (page) => {
    const check = await readFixCheck(page)
    const wasChecked = await check.isChecked()
    const left = await page.locator(TABLE_BOX).evaluate((node) => {
      node.scrollLeft = node.scrollWidth
      return node.scrollLeft
    })
    expect(left).toBeGreaterThan(0)
    await settle(page)
    const tabs = page.locator('[data-icon="IC-155"]').locator('..')
    const countBefore = await tabs.innerText()
    const scrollLefts = await watchScrollLeft(page)
    await check.click()
    await expect(tabs, 'premise: the check is counted, so the window is drawn again').not.toHaveText(countBefore, { useInnerText: true })
    await settle(page)
    await expect(check).toBeChecked({ checked: !wasChecked })
    const seen = await scrollLefts()
    expect(seen.length, 'premise: the table was watched').toBeGreaterThan(2)
    expect([...new Set(seen)], 'the table on the screen never moves sideways').toEqual([left])
  })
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
    // Why: 600 px lies between the widths the Windows and the Linux faces need, so both wrap the same entry.
    en: [[960, []], [600, ['IC-158']], [360, ['IC-157', 'IC-158']]],
  }

  for (const language of ['ja', 'en'] as const) {
    test(`${language}: ${WRAPPED[language].map(([widthPx]) => widthPx).join(', ')} px`, async () => {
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

const cellOf = (row: string, column: string): string => `${REPORT} tr[data-row-at="${row}"] [data-table-cell="${column}"]`

/** @purity non-pure */
async function rowWith(page: Page, inner: string): Promise<string> {
  const at = await page.locator(`${REPORT} tbody tr:has(${inner})`).first().getAttribute('data-row-at')
  if (at === null) throw new Error(`no row holds ${inner}`)
  return at
}

/** @purity semi-pure-mutable */
async function focusedRow(page: Page): Promise<string | null> {
  return page.evaluate(() => document.activeElement?.closest('[data-row-at]')?.getAttribute('data-row-at') ?? null)
}

/** @purity non-pure */
async function pointAt(page: Page, selector: string): Promise<void> {
  const box = await boxOf(page, selector)
  await page.mouse.move((box.x + box.right) / 2, (box.y + box.bottom) / 2)
}

// Spec: SV-19
test('SCN-831 SCN-832 SCN-841 clipped task, group and comment text in the search window', async () => {
  if (browser === null) throw new Error('no browser')
  const stage = await openStage(browser, 'en-US')
  const { page } = stage
  try {
    const plan = JSON.parse(taskGroupsDocument({ rows: 2, milestoneUids: [1] }))
    const longName = 'Acceptance tests for the integrated release of the planning and reporting screens'
    const groupName = 'Product development and integration testing for the regional planning offices and their suppliers'
    const comment = 'Review the schedule and confirm availability with each regional planning office before submission'
    const schedule = plan.scheduleData
    schedule.tasks[0].name = longName
    schedule.tasks[1].name = 'Short'
    schedule.taskGroups[0].name = groupName
    schedule.commentBoxes = [{
      id: '98500000-0000-4000-8000-000000000001',
      text: comment,
      leaderTarget: { type: 'freePoint', taskGroupId: schedule.taskGroups[0].id, dateTime: schedule.tasks[0].start, taskGroupTopOffsetPercent: 50 },
      bodyOffsetPx: { dx: 20, dy: 10 },
      style: { fill: { color: { type: 'theme' }, opacityPercent: 100 }, font: { color: { type: 'theme' }, sizePx: 12 } },
    }]
    await openDocument(page, 'search.json', JSON.stringify(plan))
    await page.keyboard.press(keyOf('SK-24'))
    await settle(page)
    await resizeToRoom(page, KEPT_ROOM_PX, SEARCH)
    const tooltip = page.locator(CELL_TOOLTIP)
    const cells = (column: string) => page.locator(SEARCH + ' tbody [data-table-cell="' + column + '"]')
    await cells('SQ-1').nth(1).hover()
    await page.waitForTimeout(600)
    await expect(tooltip).toHaveCount(0)
    await cells('SQ-1').first().hover()
    await expect(tooltip).toHaveText(longName)
    await page.mouse.move(0, 0)
    await page.locator(SEARCH + ' [data-search-word]').focus()
    const firstCheck = cells('SQ-10').first().locator('input')
    for (let count = 0; count < 40 && !await firstCheck.evaluate((node) => document.activeElement === node); count += 1) {
      await page.keyboard.press('Tab')
      await nextPaint(page)
    }
    await expect(firstCheck).toBeFocused()
    await expect(tooltip).toHaveText(longName)
    await page.keyboard.press('Shift+Tab')
    await page.locator(SEARCH + ' [data-table-box]').evaluate((box) => { box.scrollLeft = box.scrollWidth })
    await settle(page)
    const groupCell = cells('SQ-6').first()
    // Why: the pinned columns cover the left part of the cell, so the pointer goes to its right end.
    await groupCell.hover({ position: { x: ((await groupCell.boundingBox())?.width ?? 0) - CLEAR_OF_EDGE_PX, y: CLEAR_OF_EDGE_PX } })
    await expect(tooltip).toHaveText(groupName)
    expect(await pressEntrance(page, 'IC-119')).toBe(true)
    await cells('SQ-7').first().hover()
    await expect(tooltip).toHaveText(comment)
  } finally {
    await stage.close()
  }
})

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

  // Why: 960 px keeps the fixed columns, 500 px lets them go; on both, the headings before the rows scroll the table sideways.
  for (const widthPx of [960, 500]) {
    test(`SCN-778 / SCN-792: ${widthPx} px, every row Tab enters shows its clipped reason while the table scrolls, and Tab out hides it`, async () => {
      test.setTimeout(120_000)
      await onReport('en', false, async (page) => {
        await resizeWindowTo(page, widthPx)
        await pointAt(page, TABLE_BOX)
        await page.locator(`${REPORT} [data-search-word]`).focus()
        const seen: { row: string | null; isShown: boolean; isClipped: boolean; top: number }[] = []
        const look = (): Promise<{ row: string | null; isShown: boolean; isClipped: boolean; top: number }> =>
          page.evaluate(([report, table, tooltip]: readonly string[]) => {
            const row = document.activeElement?.closest('[data-row-at]')?.getAttribute('data-row-at') ?? null
            const cell = document.querySelector(`${report} tr[data-row-at="${row}"] [data-table-cell="DT-7"]`)
            return { row, isShown: document.querySelector(tooltip ?? '')?.textContent === cell?.textContent, isClipped: cell !== null && cell.scrollWidth > cell.clientWidth, top: document.querySelector(table ?? '')?.scrollTop ?? 0 }
          }, [REPORT, TABLE_BOX, CELL_TOOLTIP])
        const press = async (key: string): Promise<void> => {
          await page.keyboard.press(key)
          for (let frame = 0; frame < 3; frame += 1) await nextPaint(page)
        }
        for (let pressed = 0; pressed < 110; pressed += 1) {
          await press('Tab')
          const now = await look()
          // Why: once in the rows no Tab may leave them, or the rows written again by the scroll dropped the focus.
          if (now.row !== null || seen.length > 0) seen.push(now)
        }
        expect(seen.length, 'premise: Tab walks down the rows').toBeGreaterThan(80)
        expect(new Set(seen.map((one) => one.top)).size, 'premise: the focus scrolls the table down more than once').toBeGreaterThan(3)
        expect(seen.map((one) => Number(one.row)), 'Tab enters each row in turn').toEqual(seen.map((_one, at) => at))
        expect(seen.filter((one) => one.isClipped).length, 'premise: most rows clip their reason').toBeGreaterThan(50)
        expect(seen.filter((one) => one.isShown !== one.isClipped).map((one) => one.row), 'rows whose clipped reason is not shown, or whose whole reason is').toEqual([])
        await page.mouse.wheel(0, 30)
        await expect(page.locator(CELL_TOOLTIP), 'the wheel hides the text').toHaveCount(0)
        await page.locator(`${REPORT} [data-search-word]`).focus()
        await expect(page.locator(CELL_TOOLTIP)).toHaveCount(0)
      }, 60)
    })
  }

  test('SCN-792: Shift+Tab out of the first row hides its reason', async () => {
    await onReport('en', false, async (page) => {
      const tooltip = page.locator(CELL_TOOLTIP)
      await page.locator(`${REPORT} [data-search-word]`).focus()
      for (let pressed = 0; pressed < 40 && (await focusedRow(page)) === null; pressed += 1) await page.keyboard.press('Tab')
      await expect(tooltip).toHaveText((await page.locator(cellOf('0', 'DT-7')).textContent()) ?? '')
      await page.keyboard.press('Shift+Tab')
      expect(await focusedRow(page), 'Shift+Tab leaves the rows').toBeNull()
      await expect(tooltip).toHaveCount(0)
    })
  })

  test('the box that Space checked keeps the focus, and the next Tab goes to the next row', async () => {
    await onReport('en', false, async (page) => {
      await page.locator(`${REPORT} [data-search-word]`).focus()
      for (let pressed = 0; pressed < 40 && (await focusedRow(page)) !== '1'; pressed += 1) await page.keyboard.press('Tab')
      const box = page.locator(`${REPORT} tr[data-row-at="1"] [data-visibility-key]`)
      const before = await box.isChecked()
      await page.keyboard.press('Space')
      await settle(page)
      expect(await box.isChecked(), 'premise: Space turned the box').toBe(!before)
      expect(await focusedRow(page)).toBe('1')
      await page.keyboard.press('Tab')
      expect(await focusedRow(page)).toBe('2')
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
