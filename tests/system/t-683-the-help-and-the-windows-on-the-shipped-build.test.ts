// File: t-683-the-help-and-the-windows-on-the-shipped-build.test: Tables T-683, T-680, T-390 and T-391 on the shipped build: the help, an armed entrance, the Resource List and a Ctrl drag copy.

import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { bare, specTable } from '../contract/spec-table'
import { drag, enableAgentApi, figureBox, launch, openByDrop, press, readDocument, settle, VIEWPORT } from '../use-case/uc-harness'
import { documentOf } from './t-258-stage'

test.use({ viewport: VIEWPORT })

const HELP = '[data-role="Help Window"]'
const roster = JSON.parse(readFileSync(join(process.cwd(), 'src', 'adapter', 'screen-renderer', 'help-roster.json'), 'utf8')) as { entries: unknown[] }
const numberOf = (table: string, id: string): number =>
  Number(/\d+(?:\.\d+)?/.exec(bare(specTable(table).rows.find((one) => one.id === id)?.cells[1] ?? ''))?.[0] ?? NaN)
// Spec: S-201, S-202, S-214, S-147
const HELP_SHARE = numberOf('T-206', 'S-201')
const HELP_COLUMNS = numberOf('T-206', 'S-202')
const GROUND_PERCENT = numberOf('T-206', 'S-214')
const INK = (/#([0-9a-f]{6})/i.exec(specTable('T-236').rows.find((one) => one.id === 'S-147')?.cells.join(' ') ?? '')?.[1] ?? '').toLowerCase()
const INK_RGB = [0, 2, 4].map((at) => parseInt(INK.slice(at, at + 2), 16)).join(', ')

const DOCUMENT = documentOf(
  [{ n: 1, name: 'Row A' }, { n: 2, name: 'Row B' }],
  [
    { uid: 1, name: 'Key', group: 1 },
    { uid: 2, name: 'Drag', group: 2, start: '2026-01-12T08:00:00', finish: '2026-01-16T17:00:00' },
  ],
  { resources: [{ uid: 41, name: 'Anna', type: 1, isCostResource: false }] },
)

const centerOf = async (page: Page, figure: string): Promise<{ x: number; y: number }> => {
  const box = await figureBox(page, figure)
  if (box === null) throw new Error(`${figure} is not drawn`)
  return { x: box.x + box.w / 2, y: box.y + box.h / 2 }
}

const helpReading = async (page: Page) =>
  page.evaluate((selector) => {
    const help = document.querySelector(selector) as Element
    const header = document.querySelector('[data-role="App Header"]')?.getBoundingClientRect()
    const box = help.getBoundingClientRect()
    return {
      share: box.width / window.innerWidth,
      heightShare: box.height / (window.innerHeight - (header?.height ?? 0)),
      columns: new Set([...help.querySelectorAll('[data-help-column]')].map((one) => one.getAttribute('data-help-column'))).size,
    }
  }, HELP)

test.describe('T-683 -- the help is laid out by count and share, not by pixels', () => {
  // Spec: IMPS-1172
  test('IMPS-1172: on two screen sizes the help keeps S-202 columns and the S-201 share of the area below the App Header', async ({ page }) => {
    test.setTimeout(120_000)
    expect(HELP_COLUMNS, 'premise: S-202 reads').toBeGreaterThan(1)
    expect(HELP_SHARE, 'premise: S-201 reads').toBeGreaterThan(0)
    await launch(page)
    await press(page, 'IC-22')
    const wide = await helpReading(page)
    await page.setViewportSize({ width: 1280, height: 800 })
    await settle(page)
    const narrow = await helpReading(page)
    for (const reading of [wide, narrow]) {
      expect(reading.columns).toBe(HELP_COLUMNS)
      expect(reading.share).toBeCloseTo(HELP_SHARE, 2)
      expect(reading.heightShare).toBeCloseTo(HELP_SHARE, 2)
    }
  })

  // Spec: IMPS-1175
  test('IMPS-1175: an item with neither a key nor a mouse operation keeps an empty assignment place', async ({ page }) => {
    test.setTimeout(120_000)
    const bare_ = (roster.entries as unknown as { kind: string; table: string; row: string; keys: unknown; press: unknown }[]).filter(
      (one) => one.kind === 'item' && one.keys === null && one.press === null,
    )
    expect(bare_.length, 'premise: the roster has such items').toBeGreaterThan(0)
    await launch(page)
    await press(page, 'IC-22')
    const places = await page.evaluate(
      ({ selector, rows }) =>
        rows.map(({ table, row }) => {
          const item = document.querySelector(`${selector} [data-table="${table}"][data-row="${row}"]`)
          const spans = item === null ? [] : [...item.children]
          return { row, count: spans.length, last: spans.length === 3 ? (spans[2]?.textContent ?? null) : null }
        }),
      { selector: HELP, rows: bare_.map(({ table, row }) => ({ table, row })) },
    )
    for (const place of places) expect(place, place.row).toEqual({ row: place.row, count: 3, last: '' })
  })
})

test.describe('T-680 -- the ground under an armed entrance', () => {
  // Spec: IMPS-1117
  test('IMPS-1117: while the pointer rests on an armed entrance a ground of S-147 at S-214 lies under it, and it goes when the pointer leaves', async ({ page }) => {
    test.setTimeout(120_000)
    expect(INK_RGB, 'premise: S-147 reads').toMatch(/^\d+, \d+, \d+$/)
    await launch(page)
    const entrance = page.locator('[data-icon="IC-27"]').first()
    await entrance.click()
    await settle(page)
    await expect(entrance, 'premise: the entrance is armed').toHaveAttribute('data-armed', 'true')
    // Why: the ground may be read as rgba() or as color(srgb ... / a); both are turned into 0..255 channels and an alpha.
    const groundsOf = () =>
      page.evaluate(({ ink, alpha }) => {
        const wanted = ink.split(', ').map(Number)
        const colors = (said: string): number[][] => [
          ...[...said.matchAll(/rgba\((\d+), (\d+), (\d+), ([\d.]+)\)/g)].map((one) => [1, 2, 3, 4].map((at) => Number(one[at]))),
          ...[...said.matchAll(/color\(srgb ([\d.]+) ([\d.]+) ([\d.]+) \/ ([\d.]+)\)/g)].map((one) => [...[1, 2, 3].map((at) => Number(one[at]) * 255), Number(one[4])]),
        ]
        const found: string[] = []
        for (const one of document.querySelectorAll('body *')) {
          for (const pseudo of [null, '::before', '::after']) {
            const style = getComputedStyle(one, pseudo)
            const said = [style.backgroundColor, style.backgroundImage, style.boxShadow, style.outlineColor].join(' ')
            const hit = colors(said).some((one_) => one_.slice(0, 3).every((value, at) => Math.abs(value - (wanted[at] ?? -9)) < 1.5) && Math.abs((one_[3] ?? 0) - alpha) < 0.005)
            if (hit) found.push(`${one.tagName}${pseudo ?? ''}`)
          }
        }
        return found
      }, { ink: INK_RGB, alpha: GROUND_PERCENT / 100 })
    await entrance.hover()
    await settle(page)
    expect(await groundsOf(), `a ground of S-147 at ${GROUND_PERCENT}%`).not.toEqual([])
    await page.mouse.move(VIEWPORT.width / 2, VIEWPORT.height / 2)
    await settle(page)
    expect(await groundsOf()).toEqual([])
  })
})

const LIST = '[data-role="Resource List"]'
const LIST_COLUMNS = specTable('T-371').rows.map((one) => one.id)

type Placed = { readonly left: number; readonly top: number; readonly width: number; readonly height: number }
type ListReading = {
  readonly panes: Readonly<Record<string, Placed>>
  readonly headingRows: Readonly<Record<string, Placed>>
  readonly headings: readonly (Placed & { readonly column: string; readonly pane: string })[]
  readonly lines: readonly (Placed & { readonly at: string; readonly pane: string; readonly cells: readonly Placed[] })[]
  readonly overflowPx: number
}

const listReading = (page: Page): Promise<ListReading> =>
  page.evaluate((list: string) => {
    const placed = (one: Element): Placed => {
      const r = one.getBoundingClientRect()
      return { left: r.left, top: r.top, width: r.width, height: r.height }
    }
    const paneOf = (one: Element): string => one.closest('[data-table-pane]:not([data-table-pane="heading"]):not([data-table-pane="rows"])')?.getAttribute('data-table-pane') ?? ''
    const box = document.querySelector(`${list} [data-table-box]`)
    const panes: Record<string, Placed> = {}
    const headingRows: Record<string, Placed> = {}
    for (const pane of document.querySelectorAll(`${list} [data-table-box] [data-table-pane]`)) {
      const name = pane.getAttribute('data-table-pane') ?? ''
      const table = pane.querySelector('table')
      panes[name] = placed(table ?? pane)
      const heading = pane.querySelector('thead tr')
      if (heading !== null) headingRows[name] = placed(heading)
    }
    const headings = [...document.querySelectorAll(`${list} [data-table-box] thead th`)].map((one) => ({ ...placed(one), column: one.getAttribute('data-column') ?? '', pane: paneOf(one) }))
    const lines = [...document.querySelectorAll(`${list} [data-table-box] tbody tr[data-row-at]`)].map((one) => ({ ...placed(one), at: one.getAttribute('data-row-at') ?? '', pane: paneOf(one), cells: [...one.children].map(placed) }))
    return { panes, headingRows, headings, lines, overflowPx: box === null ? 0 : box.scrollWidth - box.clientWidth }
  }, LIST)

// Spec: IMPS-280, IMPS-2060
// Why: CR-895 section 5 -- the Resource List of the t-683 document, opened by IC-62.
const listOpened = async (page: Page): Promise<void> => {
  await launch(page)
  await openByDrop(page, 'list.json', DOCUMENT)
  await press(page, 'IC-62')
  await settle(page)
}

const near = (a: number | undefined, b: number | undefined): number => Math.abs((a ?? NaN) - (b ?? NaN))

test.describe('T-390 / T-391 -- the Resource List and the paste store', () => {
  // Spec: IMPS-280, RO-7, RO-5
  // Why: CR-895 -- the author sees one table with the columns of T-371; the panes of IMPS-2060 are parts of it.
  test('IMPS-280: the Resource List window shows one table with the columns of table T-371', async ({ page }) => {
    test.setTimeout(120_000)
    expect(LIST_COLUMNS, 'premise: T-371 orders RQ-1, RQ-3, RQ-2, RQ-4, RQ-5').toEqual(['RQ-1', 'RQ-3', 'RQ-2', 'RQ-4', 'RQ-5'])
    await listOpened(page)
    await expect(page.locator(`${LIST} [data-table-box]`), 'exactly one table box').toHaveCount(1)
    await expect(page.locator(`${LIST} [data-icon="IC-118"], ${LIST} [data-icon="IC-119"]`), 'no switch between tables (SV-1 is not carried over)').toHaveCount(0)
    const shown = await listReading(page)
    const heads = shown.headings.filter((one) => one.pane === 'corner' || one.pane === 'headingRest')
    expect([...heads].sort((a, b) => a.left - b.left).map((one) => one.column), 'the heading cells, left to right, are T-371 in its order, each once').toEqual(LIST_COLUMNS)
    expect(shown.headings.filter((one) => one.pane === 'corner').map((one) => one.column), 'RO-7: the corner region heads RQ-1, RQ-3 and RQ-2').toEqual(['RQ-1', 'RQ-3', 'RQ-2'])
    const listed = await page.evaluate((list: string) => [...document.querySelectorAll(`${list} [data-table-pane="fixedRows"] tbody tr[data-row-at]`)].map((one) => one.textContent ?? ''), LIST)
    expect(listed.some((one) => one.includes('Anna')), 'premise: Anna is listed').toBe(true)
    expect(listed.length, 'RO-5: Anna and the unassigned row are both made').toBe(2)
    for (const pane of ['fixedRows', 'restRows']) {
      const ats = shown.lines.filter((one) => one.pane === pane).map((one) => Number(one.at))
      expect(ats, `${pane}: each drawn row once, in the list's order`).toEqual(ats.map((_one, at) => at))
    }
    expect(shown.lines.filter((one) => one.pane === 'fixedRows').map((one) => one.at)).toEqual(shown.lines.filter((one) => one.pane === 'restRows').map((one) => one.at))
  })

  // Spec: IMPS-2060
  test('IMPS-2060: the heading row and each row stand level across the regions', async ({ page }) => {
    test.setTimeout(120_000)
    await listOpened(page)
    const shown = await listReading(page)
    const corner = shown.headingRows['corner']
    const rest = shown.headingRows['headingRest']
    expect(corner, 'premise: the corner region holds a heading row').toBeDefined()
    expect(rest, 'premise: the heading region holds a heading row').toBeDefined()
    expect(near(rest?.top, corner?.top), 'the heading row: the same top in the corner and the heading region').toBeLessThanOrEqual(0.5)
    expect(near(rest?.height, corner?.height), 'the heading row: the same height in the corner and the heading region').toBeLessThanOrEqual(0.5)
    const fixedLines = shown.lines.filter((one) => one.pane === 'fixedRows')
    expect(fixedLines.length, 'premise: rows are drawn').toBeGreaterThan(0)
    for (const fixed of fixedLines) {
      const line = shown.lines.find((one) => one.pane === 'restRows' && one.at === fixed.at)
      expect(near(line?.top, fixed.top), `row ${fixed.at}: the same top in both regions`).toBeLessThanOrEqual(0.5)
      expect(near(line?.height, fixed.height), `row ${fixed.at}: the same height in both regions`).toBeLessThanOrEqual(0.5)
    }
  })

  // Spec: IMPS-2060, T-335
  // Why: CR-895 section 5 -- the window edge is pulled in (T-335) so the columns run past it; a wider document would not widen them (RO-9, SV-17).
  test('IMPS-2060: a sideways scroll moves the heading region and the rest region and keeps every column aligned', async ({ page }) => {
    test.setTimeout(120_000)
    await listOpened(page)
    const win = await page.locator(LIST).boundingBox()
    if (win === null) throw new Error('the Resource List window is not drawn')
    const opened = await listReading(page)
    const fixedRight = Math.max(...opened.headings.filter((one) => one.pane === 'corner').map((one) => one.left + one.width))
    const edge = { x: win.x + win.width - 2, y: win.y + win.height / 2 }
    // Why: the last column may give up its spare width first, so the edge is pulled to just right of the corner.
    await drag(page, edge, { x: fixedRight + 80, y: edge.y })
    const before = await listReading(page)
    expect(before.overflowPx, 'premise: the window is narrower than the total width of its columns').toBeGreaterThan(20)
    await page.evaluate((list: string) => {
      const box = document.querySelector(`${list} [data-table-box]`)
      if (box !== null) box.scrollLeft = box.scrollWidth
    }, LIST)
    await settle(page)
    const after = await listReading(page)
    const moved = (pane: string): number => (before.panes[pane]?.left ?? NaN) - (after.panes[pane]?.left ?? NaN)
    expect(moved('restRows'), 'premise: the rest region has moved to the left').toBeGreaterThan(20)
    expect(Math.abs(moved('headingRest') - moved('restRows')), 'the heading region has moved to the left by the same amount').toBeLessThanOrEqual(0.5)
    expect(Math.abs(moved('corner')), 'the corner region has not moved').toBeLessThanOrEqual(0.5)
    expect(Math.abs(moved('fixedRows')), 'the fixed-column region has not moved').toBeLessThanOrEqual(0.5)
    const cellsOf = (row: string, pane: string): readonly Placed[] => after.lines.find((one) => one.pane === pane && one.at === row)?.cells ?? []
    const heads = after.headings.filter((one) => one.pane === 'corner' || one.pane === 'headingRest')
    expect(heads.map((one) => one.column), 'premise: every heading cell is read').toEqual(LIST_COLUMNS)
    for (const row of new Set(after.lines.map((one) => one.at))) {
      const cells = [...cellsOf(row, 'fixedRows'), ...cellsOf(row, 'restRows')]
      expect(cells.length, `row ${row}: one cell per column`).toBe(LIST_COLUMNS.length)
      heads.forEach((heading, at) => {
        expect(near(cells[at]?.left, heading.left), `${heading.column}: the same left in the heading and row ${row}`).toBeLessThanOrEqual(0.5)
        expect(near(cells[at]?.width, heading.width), `${heading.column}: the same width in the heading and row ${row}`).toBeLessThanOrEqual(0.5)
      })
    }
  })

  // Spec: IMPS-306
  test('IMPS-306: a Ctrl drag copy leaves what SK-4 copied as the thing a paste brings', async ({ page }) => {
    test.setTimeout(120_000)
    await launch(page)
    await enableAgentApi(page)
    await openByDrop(page, 'paste.json', DOCUMENT)
    const named = async (name: string): Promise<number> => (await readDocument(page)).scheduleData.tasks.filter((one) => one['name'] === name).length
    const keyTask = await centerOf(page, 'task-1-plan')
    await page.mouse.click(keyTask.x, keyTask.y)
    await page.keyboard.press('Control+c')
    // Why: the press opened the properties panel (MK-13); Esc puts it away and then spends the selection (IN-4).
    await page.keyboard.press('Escape')
    await page.keyboard.press('Escape')
    await settle(page)
    const dragTask = await centerOf(page, 'task-2-plan')
    await page.mouse.click(dragTask.x, dragTask.y)
    await settle(page)
    await drag(page, dragTask, { x: dragTask.x + 120, y: dragTask.y }, ['Control'])
    expect(await named('Drag'), 'premise: the Ctrl drag made a copy').toBe(2)
    await page.keyboard.press('Control+v')
    await settle(page)
    expect(await named('Key')).toBe(2)
    expect(await named('Drag')).toBe(2)
  })
})
