// File: cr-664-the-color-rows-line-up-with-the-other-fields.test: CR-664 / CR-689 / CR-915 (FR-006, CV-9): the color rows of the properties panel -- name beside the first tier, its width per IMPS-33, swept live.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { expect, test, type Browser, type Page } from '@playwright/test'
import { bare, specTable, unbroken } from '../contract/spec-table'
import { settledReading } from './after-paint'
import { CLEARING_UP_MS, launchReferenceBrowser, readSettledDrawnSvg, screenOf, taskBodyPoint } from './live-app'
import { rowOf } from './sws-case'

const REQUIREMENTS = unbroken(readRepoFile(join(process.cwd(), 'docs', 'spec', '01-04-requirements.md'), 'utf8'))

const FR_006_RIGHT_ALIGNED = '`GRS` は、項目名を値の欄の左に置くこと。 | FR-006 |\n| IMPS-32 | 項目名の寄せ | `GRS` は、項目名を右詰めにすること。'
const FR_006_SAME_EDGES = '`GRS` は、色の行（入力の型が `色` の行）の項目名を、色の欄の 1 段目の左に置くこと（表 T-017b の `CV-9`）。'
const IMPS_34_TIERS = '| IMPS-34 | 色の欄の 2 つの段の始まり | `GRS` は、色の欄の 2 つの段を、値の欄の左端から始めること。'
const IMPS_33_SHARE = '`GRS` は、色の行の項目名の欄の幅を、行の幅（縦のスクロールバーを除くパネルの中身の幅）の `_assets/tbl-settings.md` の 表 T-206 の `S-189a` の割合とすること。'
const IMPS_33_ROOM = 'ただし、行の幅から色の欄の 1 段目の幅と `S-190` を引いた幅が `S-189a` の割合の幅より狭いとき、`GRS` は、色の行の項目名の欄の幅を、引いた幅とすること'
const CV_9_TWO_ROWS = '`GRS` は、色の欄を見本の 2 段だけとすること（項目名は `FR-006` の `IMPS-33` のとおり 1 段目の左に置く）。'

const roleOf = (id: string): string =>
  `[data-role="${bare(specTable('T-103').rows.find((one) => one.id === id)?.by['確定名（英）'] ?? '')}"]`
const PROPERTIES_PANEL = roleOf('U-25')
const PANEL_DIVIDER = roleOf('U-24')

const COLOR_FORM = '色'
const COLOR_ROWS = specTable('T-016')
  .rows.filter((row) => bare(row.by['入力の型'] ?? '') === COLOR_FORM && bare(row.by['対象'] ?? '') === 'Task')
  .map((row) => row.id)

const settingOf = (id: string): number => {
  const found = /(\d+(?:\.\d+)?)/.exec(bare(specTable('T-206').rows.find((one) => one.id === id)?.by['既定'] ?? ''))
  if (found === null) throw new Error(`table T-206 row ${id} states no number`)
  return Number(found[1])
}
const S_248 = settingOf('S-248')
const S_189 = settingOf('S-189')
const S_189A = settingOf('S-189a')
const S_190 = settingOf('S-190')
// Spec: CV-9, S-338, S-186, S-191
const TIER_COLUMNS = settingOf('S-338') + 2
const FIRST_TIER = TIER_COLUMNS * settingOf('S-186') + (TIER_COLUMNS - 1) * settingOf('S-191')

const SCREEN = screenOf(rowOf(specTable('T-025'), 'MC-6'))

// Why: sub-pixel layout rounds differently per row; one pixel is the line the eye cannot tell apart.
const SAME_EDGE_PX = 1

interface Field {
  readonly row: string
  readonly nameRight: number
  readonly nameBottom: number
  readonly valueLeft: number
  readonly valueTop: number
  readonly valueRight: number
  readonly lineLeft: number
  readonly lineWidth: number
  readonly nameWidth: number
}

let browser: Browser | null = null

// Spec: T-103, T-016, T-206, T-025
test.beforeAll(async () => {
  browser = await launchReferenceBrowser()
})

// Spec: T-103, T-016, T-206, T-025
test.afterAll(async () => {
  test.setTimeout(CLEARING_UP_MS)
  await browser?.close()
})

/** @purity semi-pure-mutable */
async function fieldsOf(page: Page): Promise<Field[]> {
  return page.evaluate((panel: string) => {
    const out: Field[] = []
    const root = document.querySelector(panel)
    for (const line of Array.from(root?.querySelectorAll('[data-field-row][data-editable]') ?? [])) {
      const name = line.firstElementChild
      const value = line.children[1]
      if (name === null || value === undefined) continue
      const range = document.createRange()
      range.selectNodeContents(name)
      const words = Array.from(range.getClientRects()).filter((one) => one.width > 0)
      const boxes = [value, ...Array.from(value.querySelectorAll('*'))]
        .map((one) => one.getBoundingClientRect())
        .filter((one) => one.width > 0 && one.height > 0)
      if (words.length === 0 || boxes.length === 0) continue
      out.push({
        row: line.getAttribute('data-field-row') ?? '',
        nameRight: Math.max(...words.map((one) => one.right)),
        nameBottom: Math.max(...words.map((one) => one.bottom)),
        valueLeft: Math.min(...boxes.map((one) => one.left)),
        valueTop: Math.min(...boxes.map((one) => one.top)),
        valueRight: Math.max(...boxes.map((one) => one.right)),
        lineLeft: line.getBoundingClientRect().left,
        lineWidth: line.getBoundingClientRect().width,
        nameWidth: name.getBoundingClientRect().width,
      })
    }
    return out
  }, PROPERTIES_PANEL)
}

/** @purity pure */
function mostCommon(values: readonly number[]): number {
  const counted = new Map<number, number>()
  for (const one of values) counted.set(Math.round(one), (counted.get(Math.round(one)) ?? 0) + 1)
  return [...counted.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]?.[0] ?? Number.NaN
}

/** @purity non-pure */
async function openOnATask(page: Page): Promise<void> {
  await page.goto('/')
  await readSettledDrawnSvg(page)
  const target = await taskBodyPoint(page)
  expect(target, 'premise: a task plan wide enough to double-click is drawn').not.toBeNull()
  if (target === null) return
  await page.mouse.dblclick(target.x, target.y)
  await page.waitForSelector(`${PROPERTIES_PANEL} [data-field-row="${COLOR_ROWS[0] ?? ''}"]`)
  await settledReading(page, () => fieldsOf(page))
}

/** @purity semi-pure-mutable */
async function panelWidthOf(page: Page): Promise<number> {
  return page.evaluate((panel: string) => document.querySelector(panel)?.getBoundingClientRect().width ?? 0, PROPERTIES_PANEL)
}

// Why: the divider nearest the panel's left edge is the one FR-052 lets the author drag.
/** @purity non-pure */
async function narrowToTheFloor(page: Page): Promise<void> {
  const at = await page.evaluate(
    ({ panel, divider }: { panel: string; divider: string }) => {
      const left = document.querySelector(panel)?.getBoundingClientRect().left ?? Number.NaN
      let best: { x: number; y: number; off: number } | null = null
      for (const band of Array.from(document.querySelectorAll(divider))) {
        const box = band.getBoundingClientRect()
        if (box.width <= 0 || box.height <= 0) continue
        const x = box.left + box.width / 2
        const off = Math.abs(x - left)
        if (best === null || off < best.off) best = { x, y: box.top + box.height / 2, off }
      }
      return best
    },
    { panel: PROPERTIES_PANEL, divider: PANEL_DIVIDER },
  )
  expect(at, 'premise: a Panel Divider stands at the panel edge').not.toBeNull()
  if (at === null) return
  await page.mouse.move(at.x, at.y)
  await page.mouse.down()
  await page.mouse.move(SCREEN.width - 2, at.y, { steps: 16 })
  await page.mouse.up()
  await settledReading(page, () => fieldsOf(page))
}

/** @purity non-pure */
function expectTheColorRowsLineUp(fields: readonly Field[], where: string): void {
  const others = fields.filter((one) => !COLOR_ROWS.includes(one.row))
  expect(others.length, `premise (${where}): the panel draws rows other than the color rows`).toBeGreaterThan(2)
  const nameEdge = mostCommon(others.map((one) => one.nameRight))
  const valueEdge = mostCommon(others.map((one) => one.valueLeft))
  expect(valueEdge, `${where}: ${FR_006_RIGHT_ALIGNED}`).toBeGreaterThan(nameEdge)
  for (const other of others) {
    expect(Math.abs(other.nameWidth - (other.lineWidth * S_189) / 100), `${other.row} (${where}): IMPS-33 leaves the other rows at S-189`)
      .toBeLessThanOrEqual(SAME_EDGE_PX)
  }
  for (const row of COLOR_ROWS) {
    const field = fields.find((one) => one.row === row)
    expect(field, `premise (${where}): the panel draws the color row ${row}`).toBeDefined()
    if (field === undefined) continue
    expect(field.nameBottom, `${row} (${where}): ${FR_006_SAME_EDGES} -- the name stands beside the first row, not above`).toBeGreaterThan(
      field.valueTop + SAME_EDGE_PX,
    )
    const width = Math.max(0, Math.min((field.lineWidth * S_189A) / 100, field.lineWidth - FIRST_TIER - S_190))
    expect(Math.abs(field.nameWidth - width), `${row} (${where}): ${IMPS_33_SHARE} ${IMPS_33_ROOM} -- ${JSON.stringify(field)}`)
      .toBeLessThanOrEqual(SAME_EDGE_PX)
    expect(Math.abs(field.valueLeft - (field.lineLeft + field.nameWidth + S_190)), `${row} (${where}): ${IMPS_34_TIERS}`)
      .toBeLessThanOrEqual(SAME_EDGE_PX)
    expect(field.valueRight, `${row} (${where}): S-603 -- the right entrance stays inside the row`).toBeLessThanOrEqual(
      field.lineLeft + field.lineWidth + SAME_EDGE_PX,
    )
  }
}

interface SwatchRows {
  readonly row: string
  readonly tops: number
}

// Why: the grid is the element holding the transparent entry (CV-9, CR-689); its cells' tops count its rows.
/** @purity semi-pure-mutable */
async function swatchRowsOf(page: Page): Promise<SwatchRows[]> {
  return page.evaluate(
    ({ panel, rows }: { panel: string; rows: readonly string[] }) => {
      const out: SwatchRows[] = []
      for (const row of rows) {
        const entry = document.querySelector(`${panel} [data-field-row="${row}"][data-color-choice="transparent"]`)
        const grid = entry?.parentElement
        if (grid === null || grid === undefined) continue
        const kids = Array.from(grid.children)
          .map((one) => one.getBoundingClientRect())
          .filter((one) => one.width > 0 && one.height > 0)
        out.push({ row, tops: new Set(kids.map((one) => Math.round(one.top))).size })
      }
      return out
    },
    { panel: PROPERTIES_PANEL, rows: COLOR_ROWS },
  )
}

// Spec: FR-006, S-248
test('FR-006 still says what the cases press', () => {
  for (const said of [FR_006_RIGHT_ALIGNED, FR_006_SAME_EDGES, IMPS_33_SHARE, IMPS_33_ROOM, IMPS_34_TIERS, CV_9_TWO_ROWS]) {
    expect(REQUIREMENTS, said).toContain(unbroken(said))
  }
  expect(COLOR_ROWS.length, 'premise: table T-016 holds color rows for a Task').toBeGreaterThan(0)
  expect(S_248).toBeGreaterThan(0)
})

for (const scheme of ['light', 'dark'] as const) {
  test(`FR-006 「${FR_006_SAME_EDGES}」 (${scheme} theme, default width and S-248)`, async ({ baseURL }) => {
    test.setTimeout(180_000)
    if (baseURL === undefined) throw new Error('playwright.config.ts declares no baseURL for the running application')
    if (browser === null) throw new Error('the reference browser was not opened')
    const context = await browser.newContext({ baseURL, viewport: SCREEN, colorScheme: scheme })
    const page = await context.newPage()
    try {
      await openOnATask(page)
      expectTheColorRowsLineUp(await fieldsOf(page), `${scheme}, default width ${await panelWidthOf(page)}px`)

      await narrowToTheFloor(page)
      const width = await panelWidthOf(page)
      expect(Math.abs(width - S_248), `premise: the drag stopped at S-248 (${S_248}px); the panel is ${width}px`).toBeLessThanOrEqual(2)
      expectTheColorRowsLineUp(await fieldsOf(page), `${scheme}, S-248 width ${width}px`)

      const grids = await swatchRowsOf(page)
      expect(grids.length, 'premise: every color row draws its grid').toBe(COLOR_ROWS.length)
      for (const grid of grids) expect(grid.tops, `${grid.row}: ${CV_9_TWO_ROWS} -- ${JSON.stringify(grid)}`).toBe(2)
    } finally {
      await context.close()
    }
  })
}
