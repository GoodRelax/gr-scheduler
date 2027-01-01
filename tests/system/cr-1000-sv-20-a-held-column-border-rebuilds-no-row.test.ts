// File: cr-1000-sv-20-a-held-column-border-rebuilds-no-row.test: CR-1000 on the shipped build: a GR-28 pull over the SV-20 limit and back adds no element to the table, and the release settles the pinned columns once.

import { expect, test, type Browser, type Page } from '@playwright/test'
import { CLEARING_UP_MS, launchReferenceBrowser } from './live-app'
import { PANEL, cellOf, settle, withSearch } from './cr-721-stage'

const SV_20_HELD = '列の境目（表 T-023d の `GR-28`）を握っている間、`GRS` は、横に固定する列を変えないこと'
const PULLED = 'SQ-15'
const LIMIT_PX = 190
const PULLS = 10

interface Reading {
  readonly width: number
  readonly borderX: number
  readonly y: number
  readonly pinnedColumns: number
  readonly restPx: number
  readonly rowsAdded: number
}

let browser: Browser | null = null

test.beforeAll(async () => {
  browser = await launchReferenceBrowser()
})

test.afterAll(async () => {
  test.setTimeout(CLEARING_UP_MS)
  await browser?.close()
})

/** @purity non-pure */
async function countAddedRows(page: Page): Promise<void> {
  await page.evaluate((panel: string) => {
    const counted = window as unknown as { __rowsAdded: number }
    counted.__rowsAdded = 0
    const rowsIn = (node: Node): number => (node instanceof Element ? node.querySelectorAll('tr').length + (node.tagName === 'TR' ? 1 : 0) : 0)
    new MutationObserver((records) => {
      for (const record of records) for (const node of record.addedNodes) counted.__rowsAdded += rowsIn(node)
    }).observe(document.querySelector(`${panel} [data-table-box]`) as Element, { childList: true, subtree: true })
  }, PANEL)
}

// Why: read inside a frame callback, after the frame that drew the last input.
/** @purity semi-pure-mutable */
async function readAfterFrame(page: Page): Promise<Reading> {
  return page.evaluate(
    (asked: { panel: string; column: string }) =>
      new Promise<Reading>((done) =>
        requestAnimationFrame(() => requestAnimationFrame(() => {
          const box = document.querySelector(`${asked.panel} [data-table-box]`) as HTMLElement
          const cell = (box.querySelector(`thead th[data-column="${asked.column}"]`) as Element).getBoundingClientRect()
          const pinned = Array.from(box.querySelectorAll('[data-table-pane="corner"] th'))
          done({
            width: cell.width,
            borderX: cell.right - 1,
            y: (cell.top + cell.bottom) / 2,
            pinnedColumns: pinned.length,
            restPx: box.clientWidth - pinned.reduce((sum, one) => sum + one.getBoundingClientRect().width, 0),
            rowsAdded: (window as unknown as { __rowsAdded?: number }).__rowsAdded ?? 0,
          })
        })),
      ),
    { panel: PANEL, column: PULLED },
  )
}

test('T-330 SV-20 still says the pinned columns wait while a column border is held, word for word', () => {
  expect(cellOf('T-330', 'SV-20', '定め')).toContain(SV_20_HELD)
})

test('SCN-950 SCN-951 SCN-952 a pull over the limit and back rebuilds no row; the release settles the pinning, Esc leaves it', async () => {
  test.setTimeout(120_000)
  if (browser === null) throw new Error('no browser')
  const stage = await withSearch(browser)
  try {
    const page = stage.page
    const opened = await readAfterFrame(page)
    expect(opened.pinnedColumns, 'premise: the window opens with the six columns pinned').toBe(6)
    const pullPx = Math.ceil(opened.restPx - LIMIT_PX) + 20
    await countAddedRows(page)

    await page.mouse.move(opened.borderX, opened.y)
    await page.mouse.down()
    for (let pull = 0; pull < PULLS; pull += 1) {
      await page.mouse.move(opened.borderX + pullPx, opened.y)
      const wide = await readAfterFrame(page)
      expect(Math.abs(wide.width - opened.width - pullPx), 'SV-18: the width follows the pointer').toBeLessThanOrEqual(1)
      expect(wide.pinnedColumns, SV_20_HELD).toBe(6)
      await page.mouse.move(opened.borderX, opened.y)
      await readAfterFrame(page)
    }
    expect((await readAfterFrame(page)).rowsAdded, 'no row is built while the border is held').toBe(0)

    await page.mouse.move(opened.borderX + pullPx, opened.y)
    await page.keyboard.press('Escape')
    await page.mouse.up()
    await settle(page)
    const aborted = await readAfterFrame(page)
    expect([aborted.width, aborted.pinnedColumns, aborted.rowsAdded], 'SCN-952').toEqual([opened.width, 6, 0])

    await page.mouse.move(opened.borderX, opened.y)
    await page.mouse.down()
    await page.mouse.move(opened.borderX + pullPx, opened.y)
    await readAfterFrame(page)
    await page.mouse.up()
    await settle(page)
    const released = await readAfterFrame(page)
    expect(Math.abs(released.width - opened.width - pullPx), 'SCN-951: the width at the release').toBeLessThanOrEqual(1)
    expect(released.pinnedColumns, 'SCN-951: the checkbox column alone').toBe(1)
  } finally {
    await stage.close()
  }
})
