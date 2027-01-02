// File: t-427-the-fix-proposal-columns-on-the-shipped-build.test: T-427 on the shipped build: the columns of the fix proposals table -- default widths, the FM-1 width, its right edge and floor, and the header, filter and border build of RW-9 / RW-10

import { expect, test, type Browser, type Page } from '@playwright/test'
import { specTable } from '../contract/spec-table'
import { CLEARING_UP_MS, launchReferenceBrowser } from './live-app'
import { dragBorder, headingColumns, pressSelector, widthsOf, withReport, type Stage } from './cr-721-stage'

const PROPOSALS = '[data-role="Delay Fix Proposals"]'
const SHOW_PROPOSALS = 'IC-155'
const TOLERANCE = 1

const pxOf = (id: string): number => {
  const row = specTable('T-206').rows.find((one) => one.id === id)
  const found = /(\d+(?:\.\d+)?)\s*px/.exec(Object.values(row?.by ?? {}).join(' '))
  if (found === null) throw new Error(`T-206 ${id} names no px value`)
  return Number(found[1])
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
async function withProposals(): Promise<Stage> {
  if (browser === null) throw new Error('no browser')
  const stage = await withReport(browser)
  await pressSelector(stage.page, `[data-icon="${SHOW_PROPOSALS}"]`)
  await expect(stage.page.locator(`${PROPOSALS} tbody tr`).first()).toBeVisible()
  return stage
}

interface HeadingParts {
  readonly cell: { readonly left: number; readonly right: number; readonly width: number }
  readonly box: { readonly left: number; readonly right: number }
  readonly word: { readonly left: number; readonly right: number; readonly isCut: boolean }
  readonly fontPx: number
}

/** @purity semi-pure-mutable */
async function fixHeading(page: Page): Promise<HeadingParts> {
  return page.evaluate((selector: string) => {
    const cell = document.querySelector(`${selector} thead th[data-column="FM-1"]`) as HTMLElement
    const box = cell.querySelector('input[type="checkbox"]') as HTMLElement
    const word = cell.querySelector('span') as HTMLElement
    const c = cell.getBoundingClientRect()
    const b = box.getBoundingClientRect()
    const w = word.getBoundingClientRect()
    return {
      cell: { left: c.left, right: c.right, width: c.width },
      box: { left: b.left, right: b.right },
      word: { left: w.left, right: w.right, isCut: word.scrollWidth > word.clientWidth + 0.5 },
      fontPx: Number.parseFloat(getComputedStyle(cell).fontSize),
    }
  }, PROPOSALS)
}

test.describe('T-427 the fix proposals columns', () => {
  test.setTimeout(240_000)

  // Spec: IMPS-687
  test('FM-4 opens at S-481 and FM-5 at S-478', async () => {
    const stage = await withProposals()
    try {
      const widths = await widthsOf(stage.page, PROPOSALS)
      expect(Math.abs((widths['FM-4'] ?? 0) - pxOf('S-481'))).toBeLessThanOrEqual(TOLERANCE)
      expect(Math.abs((widths['FM-5'] ?? 0) - pxOf('S-478'))).toBeLessThanOrEqual(TOLERANCE)
    } finally {
      await stage.close()
    }
  })

  // Spec: IMPS-688
  test('FM-1 opens just wide enough for the heading box and word, neither cut', async () => {
    const stage = await withProposals()
    try {
      const heading = await fixHeading(stage.page)
      expect(heading.word.isCut, 'the heading word is not cut').toBe(false)
      expect(heading.box.left).toBeGreaterThanOrEqual(heading.cell.left - TOLERANCE)
      expect(heading.word.right).toBeLessThanOrEqual(heading.cell.right + TOLERANCE)
      const content = heading.word.right - heading.box.left
      expect(heading.cell.width - content, 'no more than the 0.25em paddings and the rule around the content').toBeLessThanOrEqual(0.5 * heading.fontPx + 2)
    } finally {
      await stage.close()
    }
  })

  // Spec: IMPS-689
  test('FM-1 has a right edge: a drag of 40 px widens it by 40 px', async () => {
    const stage = await withProposals()
    try {
      const drag = await dragBorder(stage.page, PROPOSALS, 'FM-1', 40)
      expect(Math.abs(drag.after - drag.start - 40)).toBeLessThanOrEqual(TOLERANCE)
    } finally {
      await stage.close()
    }
  })

  // Spec: IMPS-690
  test('a drag far to the left stops FM-1 at the same floor S-425 as the other columns', async () => {
    const stage = await withProposals()
    try {
      const other = await dragBorder(stage.page, PROPOSALS, 'FM-6', -900)
      const fix = await dragBorder(stage.page, PROPOSALS, 'FM-1', -900)
      expect(other.after, 'premise: the other column stopped above nothing').toBeGreaterThan(0)
      expect(Math.abs(fix.after - other.after)).toBeLessThanOrEqual(TOLERANCE)
    } finally {
      await stage.close()
    }
  })

  // Spec: IMPS-686
  test('as RW-9 / RW-10: a filter entrance on every column but FM-1, a border drag moves one column, the heading row stays on top', async () => {
    const stage = await withProposals()
    try {
      const page = stage.page
      const columns = (await headingColumns(page, PROPOSALS)).map((one) => one.column)
      for (const column of columns) {
        const count = await page.locator(`${PROPOSALS} thead th[data-column="${column}"] [data-icon="IC-122"]`).count()
        expect(count, column).toBe(column === 'FM-1' ? 0 : 1)
      }
      const drag = await dragBorder(page, PROPOSALS, 'FM-6', 40)
      expect(Math.abs(drag.after - drag.start - 40)).toBeLessThanOrEqual(TOLERANCE)
      expect(drag.othersAfter).toEqual(drag.others)
      const sticky = await page.evaluate((selector: string) => {
        // Why: CR-892 (IMPS-2060) keeps the heading on top by its pane; no cell is sticky.
        const positionOf = (cell: Element | null): string => (cell === null ? '' : getComputedStyle(cell.closest('[data-table-pane="heading"]') ?? cell).position)
        return { fix: positionOf(document.querySelector(`${selector} thead th`)), report: positionOf(document.querySelector('[data-role="Delay Diagnosis Report"] [data-table-box] thead th')) }
      }, PROPOSALS)
      expect(sticky.fix).toBe('sticky')
    } finally {
      await stage.close()
    }
  })
})
