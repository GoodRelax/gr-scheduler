// Tables T-683, T-680, T-390 and T-391 on the shipped build: the help, an armed entrance, the Resource List and a Ctrl drag copy.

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

test.describe('T-390 / T-391 -- the Resource List and the paste store', () => {
  // Spec: IMPS-280, IMPS-284, RO-7, IMPS-2060
  // Why: CR-895 -- the author sees one table with the columns of T-371; the panes of IMPS-2060 are parts of it.
  test('IMPS-280: the Resource List window shows one table with the columns of table T-371, each row once per pane, level and aligned', async ({ page }) => {
    test.setTimeout(120_000)
    await launch(page)
    await openByDrop(page, 'list.json', DOCUMENT)
    await press(page, 'IC-62')
    await settle(page)
    const LIST = '[data-role="Resource List"]'
    const columns = specTable('T-371').rows.map((one) => one.id)
    expect(columns, 'premise: T-371 orders RQ-1, RQ-3, RQ-2, RQ-4, RQ-5').toEqual(['RQ-1', 'RQ-3', 'RQ-2', 'RQ-4', 'RQ-5'])
    await expect(page.locator(`${LIST} [data-table-box]`), 'exactly one table box').toHaveCount(1)
    await expect(page.locator(`${LIST} [data-icon="IC-118"], ${LIST} [data-icon="IC-119"]`), 'no switch between tables (SV-1 is not carried over)').toHaveCount(0)
    const read = (): Promise<{ readonly headings: { readonly column: string; readonly pane: string; readonly left: number; readonly width: number }[]; readonly lines: { readonly at: string; readonly pane: string; readonly top: number; readonly height: number; readonly cells: { readonly left: number; readonly width: number }[] }[] }> =>
      page.evaluate((list: string) => {
        const paneOf = (one: Element): string => one.closest('[data-table-pane]:not([data-table-pane="heading"]):not([data-table-pane="rows"])')?.getAttribute('data-table-pane') ?? ''
        const headings = [...document.querySelectorAll(`${list} [data-table-box] thead th`)].map((one) => {
          const r = one.getBoundingClientRect()
          return { column: one.getAttribute('data-column') ?? '', pane: paneOf(one), left: r.left, width: r.width }
        })
        const lines = [...document.querySelectorAll(`${list} [data-table-box] tbody tr[data-row-at]`)].map((one) => {
          const r = one.getBoundingClientRect()
          const cells = [...one.children].map((cell) => ({ left: cell.getBoundingClientRect().left, width: cell.getBoundingClientRect().width }))
          return { at: one.getAttribute('data-row-at') ?? '', pane: paneOf(one), top: r.top, height: r.height, cells }
        })
        return { headings, lines }
      }, LIST)
    const before = await read()
    expect(before.headings.map((one) => one.column), 'one heading cell per row of T-371, in its order, each once').toEqual(columns)
    expect(before.headings.filter((one) => one.pane === 'corner').map((one) => one.column), 'RO-7: the fixed region heads RQ-1, RQ-3 and RQ-2').toEqual(['RQ-1', 'RQ-3', 'RQ-2'])
    const listed = await page.evaluate((list: string) => [...document.querySelectorAll(`${list} [data-table-pane="fixedRows"] tbody tr[data-row-at]`)].map((one) => one.textContent ?? ''), LIST)
    expect(listed.some((one) => one.includes('Anna')), 'premise: Anna is listed').toBe(true)
    for (const pane of ['fixedRows', 'restRows']) {
      const ats = before.lines.filter((one) => one.pane === pane).map((one) => Number(one.at))
      expect(ats, `${pane}: each listed row once, in the list's order`).toEqual(ats.map((_one, at) => at))
    }
    expect(before.lines.filter((one) => one.pane === 'fixedRows').map((one) => one.at)).toEqual(before.lines.filter((one) => one.pane === 'restRows').map((one) => one.at))
    // Spec: IMPS-2060
    for (const fixed of before.lines.filter((one) => one.pane === 'fixedRows')) {
      const rest = before.lines.find((one) => one.pane === 'restRows' && one.at === fixed.at)
      expect(Math.abs((rest?.top ?? NaN) - fixed.top), `row ${fixed.at}: the same top in both regions`).toBeLessThanOrEqual(0.5)
      expect(Math.abs((rest?.height ?? NaN) - fixed.height), `row ${fixed.at}: the same height in both regions`).toBeLessThanOrEqual(0.5)
    }
    await page.evaluate((list: string) => {
      const box = document.querySelector(`${list} [data-table-box]`)
      if (box !== null) box.scrollLeft = box.scrollWidth
    }, LIST)
    await settle(page)
    const after = await read()
    const cellsOf = (row: string, pane: string): readonly { readonly left: number; readonly width: number }[] => after.lines.find((one) => one.pane === pane && one.at === row)?.cells ?? []
    for (const row of new Set(after.lines.map((one) => one.at))) {
      const cells = [...cellsOf(row, 'fixedRows'), ...cellsOf(row, 'restRows')]
      expect(cells.length, `row ${row}: one cell per column`).toBe(columns.length)
      after.headings.forEach((heading, at) => {
        expect(Math.abs((cells[at]?.left ?? NaN) - heading.left), `${heading.column}: the same left in the heading and row ${row}`).toBeLessThanOrEqual(0.5)
        expect(Math.abs((cells[at]?.width ?? NaN) - heading.width), `${heading.column}: the same width in the heading and row ${row}`).toBeLessThanOrEqual(0.5)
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
