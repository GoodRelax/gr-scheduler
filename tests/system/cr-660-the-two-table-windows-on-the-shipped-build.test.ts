// File: cr-660-the-two-table-windows-on-the-shipped-build.test: CR-660 on the shipped build: column order and fixed columns, the filter's search field and how it closes, status glyphs, the link color, default widths and grips (T-330, T-331, T-346, T-347).

import { expect, test, type Browser, type Page } from '@playwright/test'
import { readRepoFile } from '../spec-files'
import { join } from 'node:path'
import { bare, specTable, unbroken } from '../contract/spec-table'
import { CLEARING_UP_MS, launchReferenceBrowser, nextPaint, readSettledDrawnSvg } from './live-app'
import { ERP_SAMPLE, keyOf, openDocument, openStage, settle, type Stage } from './cr-570-tree-state-stage'
import { rowOf } from './sws-case'

const SV_7_CONTROLS_STAY = '`GRS` は、操作の段を、値の一覧を縦に送ってもフィルターの一番上に固定すること'
const SV_7_MARKS_KEPT = '`GRS` は、フィルターの中の検索欄に打った語で、値ごとのチェックを変えないこと'
const SV_7_LISTED_ONLY = '`IC-125` か `IC-126` を押したとき、`GRS` は、一覧にいま出ている項目のチェックだけを変えること（検索で一覧に出ていない項目のチェックは変えない）。'
const SV_7_HEADING_WORD = '見出しのセルのうち、列の境目の掴み代（表 T-023d の `GR-28`）の帯の外の、見出しの語と、語と `IC-122` の間と左右と上下の詰めを押したとき、`GRS` は、`IC-122` を押したものとして同じに答えること'
const SV_7_CLOSE = 'フィルターが開いている間、開いているフィルターの列の `IC-122` をもう一度押したとき・`Esc`（`SV-14`）を押したとき・フィルターの箱の外を押したとき、`GRS` は、フィルターを閉じること。'
const SV_7_OUTSIDE = 'フィルターの箱の外を押してフィルターを閉じたとき、`GRS` は、押下を押した先（`Task Group Lanes` のタスク・ほかの窓・`App Header`・フィルターを開いた窓のほかの所）にも渡すこと'
const SV_7_DROPDOWN = '`GRS` は、フィルターを、押した列の見出しのセルの下に、表の上に重ねるドロップダウンとして開くこと'
const SV_6_FIXED = '`GRS` は、横の向きで、タスクの表では `SQ-1` まで（表 T-331 の並びで 表示・診断結果・進捗ステータス・予実期間比・タスク種別・タスク の 6 列）、コメントボックスの表では `SQ-7` までを左に固定すること（表 T-257 の `RR-4` と同じ形）。'
const RW_10_FIXED = '横は `DT-8`・`DT-1`・`DT-11`・`DT-3`・`DT-9`・`DT-4`（表示・診断結果・進捗ステータス・予実期間比・タスク種別・タスク —— 表 T-347 の並びで左の 6 列）を左に固定し'
const RW_10_UNFIXED =
  '`GRS` は、狭い窓での横の固定を、`FR-151` の 表 T-330 の `SV-20` に従わせること。'
const SV_18_MEASURED =
  '`GRS` は、中身の字の幅が決まる列（診断結果・進捗ステータス・予実期間比・タスク種別・日付 —— `SQ-15`・`SQ-5`・`SQ-11`・`SQ-14`・`SQ-3`・`SQ-4`・`SQ-12`・`SQ-13`・`SQ-9`）の既定の幅を、幅を測るときの言語（`FR-038`）と字の段（`SV-16`）で、見出し（語と `IC-122`）も値も省略記号で切らない最小の幅にすること。'
const SV_18_WIDTH_ROWS = '`SQ-1` 〜 `SQ-9` は `S-466` 〜 `S-474`、`SQ-11` 〜 `SQ-13` は `S-500` 〜 `S-502`（どちらも並べた順）、`SQ-14` は `S-595`'
const RW_9_MEASURED = '`GRS` は、中身の字の幅が決まる列（`DT-1`・`DT-11`・`DT-3`・`DT-9`・`DT-5`・`DT-6`・`DT-10`）の既定の幅を、`SV-18` と同じ規則で測ること'
const RW_9_WIDTH_ROWS = '`GRS` は、列の既定の幅を `_assets/tbl-settings.md` の 表 T-206 の `S-475` 〜 `S-481`（`DT-1` 〜 `DT-7` の順）と `S-596`（`DT-9`）とすること'
const SV_18_FOLLOW = '境目を握っている間、`GRS` は、列の幅をポインターに追従させること'
const SV_18_OTHERS = '見出し行の列の右の境目（表 T-023d の `GR-28`）を握って左右へ引いたとき、`GRS` は、境目の左の列の幅だけを変えること（ほかの列の幅は変えない）。見出し行の列の右の境目を握って左右へ引いたとき、`GRS` は、境目より右の列を、変えた幅の分だけ動かすこと。'
const SV_11_EDGE = '利用者が縁と角（表 T-023d の `GR-25`）のどれかを握っている間、`GRS` は、ウィンドウの大きさをポインターに追従させること'
const SQ_5_DRAW = '表 T-347 の `DT-11` の窓の書き方と同じ（表 T-774 の `RM-8` 〜 `RM-12` の印と語）'
const SQ_5_GLYPHS = '表 T-774 の `RM-8` 〜 `RM-12` の印と語'
const SQ_5_WORDS = '表 T-347 の `DT-11` の窓の書き方と同じ'
const SQ_5_DIAGNOSIS_ONLY = '表 T-347 の `DT-11` と同じ —— 表 T-019a の `PS-1` 〜 `PS-5` だけを出し、遅れ（`PM-4`）と診断の状態（表 T-315）は `SQ-15` が出す。'
const DT_1_GLYPHS = '先頭に 表 T-774 の印を表の字の大きさ（1 字ぶんの正方形）で描き、続けて語を書く。'
const DT_1_COLORS = '印の色は、`DG-1` 〜 `DG-4` は `FR-133` と同じ色、疑義と記載漏れは語の字と同じ色'
const RW_4_GLYPHS = '診断結果ごとに印（`DT-1` の窓の印と同じ —— 表 T-774）'
const SQ_1_LINK = '`GRS` は、`SQ-1` の字を `_assets/tbl-settings.md` の 表 T-236 の `S-503` の色で描くこと。`GRS` は、`SQ-1` の字に下線を引くこと'
const DT_4_LINK = '`SQ-1` と同じ（`S-503` の色と下線を含む）。'
const U_32_NOT_THE_BOX =
  '⛔ `Schedule Canvas` の範囲を、`data-role` に `Schedule Canvas` を持つ要素の箱から読んではならない（MUST NOT）'

const REQUIREMENTS = unbroken(readRepoFile(join(process.cwd(), 'docs', 'spec', '01-04-requirements.md'), 'utf8'))
const cellOf = (table: string, id: string, heading: string): string => unbroken(rowOf(specTable(table), id).by[heading] ?? '')

const T_103 = specTable('T-103')
const roleOf = (id: string): string => `[data-role="${bare(rowOf(T_103, id).cells[0] ?? '')}"]`
const PANEL = roleOf('U-64')
const REPORT = roleOf('U-66')
const APP_HEADER = roleOf('U-31')
const DIAGNOSE = rowOf(specTable('T-109'), 'IC-107').id
const TEXT_SIZE = rowOf(specTable('T-109'), 'IC-127').id
const OPEN_SEARCH = keyOf('SK-24')
const STEPS = specTable('T-333').rows.length

const TASK_COLUMNS = specTable('T-331').rows.filter((row) => row.by['表'] === 'タスク').map((row) => row.id)
const REPORT_COLUMNS = specTable('T-347').rows.map((row) => row.id)
const idsIn = (clause: string): readonly string[] => [...clause.matchAll(/`([A-Z]+-\d+)`/g)].map((one) => one[1] ?? '')
// Why: the measured columns are the ones SV-18 / RW-9 name, kept to the table each window holds (SQ-9 is the comment box's).
const MEASURED_TASK_COLUMNS = idsIn(SV_18_MEASURED).filter((id) => TASK_COLUMNS.includes(id))
const MEASURED_REPORT_COLUMNS = idsIn(RW_9_MEASURED).filter((id) => REPORT_COLUMNS.includes(id))

// Spec: SV-18, RW-9
const WIDTH_ROW: Readonly<Record<string, string>> = {
  ...Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => [`SQ-${n}`, `S-${465 + n}`])),
  ...Object.fromEntries([11, 12, 13].map((n) => [`SQ-${n}`, `S-${489 + n}`])),
  'SQ-14': 'S-595',
  ...Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map((n) => [`DT-${n}`, `S-${474 + n}`])),
  'DT-9': 'S-596',
  'SQ-10': 'S-496',
  'DT-8': 'S-496',
}

// Spec: RW-9, SV-18, SQ-15, DT-10, DT-11, T-206
const MEASURED_ONLY: ReadonlySet<string> = new Set(['DT-10', 'DT-11', 'SQ-15'])

// Why: room for the scroll bar and the window's edges, so the narrowed window stays on the fixed side of RW-10.
const SCROLL_BAR_AND_EDGES_PX = 40

/** @purity pure */
function settingPx(column: string): number | null {
  if (MEASURED_ONLY.has(column)) return null
  const row = WIDTH_ROW[column]
  if (row === undefined) throw new Error(`SV-18 / RW-9 name no T-206 row for ${column}`)
  const said = cellOf('T-206', row, '既定')
  if (said.startsWith('測る')) return null
  const px = /^(\d+)px/.exec(said)
  if (px === null) throw new Error(`T-206 holds no px default for ${column}: ${said}`)
  return Number(px[1])
}

/** @purity pure */
function rgbOf(hex: string): string {
  const n = Number.parseInt(hex.replace('#', ''), 16)
  return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`
}

const LINK = { light: rgbOf(bare(cellOf('T-236', 'S-503', '明るいテーマ'))), dark: rgbOf(bare(cellOf('T-236', 'S-503', '暗いテーマ'))) }

const WORDS = JSON.parse(readRepoFile(join(process.cwd(), 'docs', 'spec', '_source', 'display-words.json'), 'utf8')) as {
  readonly progressStatuses: readonly { readonly specTableRowId: string; readonly text: { readonly ja: string; readonly en: string } }[]
  readonly delayReportStatuses: readonly { readonly specTableRowId: string; readonly text: { readonly ja: string; readonly en: string } }[]
  readonly searchWindow: readonly { readonly part?: string; readonly text: { readonly ja: string; readonly en: string } }[]
}
// Why: the screen speaks the browser's language, so a word is looked up in both languages.
const STATE_WORD = new Map(WORDS.progressStatuses.flatMap((one) => [[one.text.ja, one.specTableRowId] as const, [one.text.en, one.specTableRowId] as const]))
const REPORT_STATUS = new Map(WORDS.delayReportStatuses.flatMap((one) => [[one.text.ja, one.specTableRowId] as const, [one.text.en, one.specTableRowId] as const]))

// Spec: SQ-5, T-019a, T-315
const MARKER_ROWS = specTable('T-315').rows.map((row) => row.id)
const MARKER_WORD = new Map([...REPORT_STATUS].filter(([, row]) => MARKER_ROWS.includes(row)))
const sq5ValueOf = (word: string): string | undefined => STATE_WORD.get(word)

// Spec: SQ-5, T-019a, T-315, T-021
const GLYPH_ROW_OF: Readonly<Record<string, string>> = {
  'PS-1': 'PM-1a',
  'PS-5': 'PM-1',
  'PS-2': 'PM-2',
  'PS-3': 'PM-3',
  'PS-4': 'PM-3',
}
// Spec: SQ-5
const DIAGNOSIS_ONLY = [...REPORT_STATUS.values()]

interface Box {
  readonly x: number
  readonly y: number
  readonly right: number
  readonly bottom: number
  readonly width: number
  readonly height: number
}

interface Mark {
  readonly value: string
  readonly label: string
  readonly checked: boolean
  readonly listed: boolean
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
async function stageWith(scheme: 'light' | 'dark' = 'light'): Promise<Stage> {
  if (browser === null) throw new Error('no browser')
  const stage = await openStage(browser)
  if (scheme === 'dark') {
    await stage.page.emulateMedia({ colorScheme: 'dark' })
    await stage.page.reload()
    await readSettledDrawnSvg(stage.page)
  }
  await openDocument(stage.page, 'sample-large-erp-program.ja.xml', ERP_SAMPLE)
  return stage
}

/** @purity non-pure */
async function withSearch(scheme: 'light' | 'dark' = 'light'): Promise<Stage> {
  const stage = await stageWith(scheme)
  await stage.page.keyboard.press(OPEN_SEARCH)
  await settle(stage.page)
  await expect(stage.page.locator(`${PANEL} tbody tr`).first()).toBeVisible()
  return stage
}

/** @purity non-pure */
async function withReport(scheme: 'light' | 'dark' = 'light'): Promise<Stage> {
  const stage = await stageWith(scheme)
  await pressSelector(stage.page, `[data-icon="${DIAGNOSE}"]`)
  await expect(stage.page.locator(`${REPORT} tbody tr`).first()).toBeVisible()
  return stage
}

/** @purity semi-pure-mutable */
async function boxOf(page: Page, selector: string): Promise<Box | null> {
  return page.evaluate((wanted: string) => {
    const box = document.querySelector(wanted)?.getBoundingClientRect()
    return box === undefined ? null : { x: box.x, y: box.y, right: box.right, bottom: box.bottom, width: box.width, height: box.height }
  }, selector)
}

// Why: the range starts at the App Header's lower edge; the element with the role spans the window.
// Spec: U-32
/** @purity semi-pure-mutable */
async function scheduleCanvasRange(page: Page): Promise<Box> {
  const header = await boxOf(page, APP_HEADER)
  const view = page.viewportSize()
  if (header === null || view === null) throw new Error(`${U_32_NOT_THE_BOX} -- ${APP_HEADER} is not on the screen`)
  const height = view.height - header.bottom
  return { x: 0, y: header.bottom, right: view.width, bottom: view.height, width: view.width, height }
}

/** @purity non-pure */
async function pressAt(page: Page, x: number, y: number): Promise<void> {
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.up()
  await settle(page)
}

/** @purity non-pure */
async function pressSelector(page: Page, selector: string): Promise<void> {
  const box = await boxOf(page, selector)
  expect(box, `${selector} is on the screen`).not.toBeNull()
  if (box !== null) await pressAt(page, box.x + box.width / 2, box.y + box.height / 2)
}

/** @purity semi-pure-mutable */
async function headingColumns(page: Page, window: string): Promise<{ readonly column: string; readonly box: Box }[]> {
  return page.evaluate((asked: string) => {
    return Array.from(document.querySelectorAll(`${asked} thead th`)).map((cell) => {
      const r = cell.getBoundingClientRect()
      return { column: cell.getAttribute('data-column') ?? '', box: { x: r.x, y: r.y, right: r.right, bottom: r.bottom, width: r.width, height: r.height } }
    })
  }, window)
}

// Why: the table box is the nearest scrolled ancestor of the table; scrolling it sideways is SV-6's case.
/** @purity non-pure */
async function scrollTableSideways(page: Page, window: string, by: number): Promise<number> {
  return page.evaluate(
    (asked: { window: string; by: number }) => {
      // Why: CR-892 (IMPS-2060) puts the tables in panes inside the table box; the box is what scrolls.
      let box = document.querySelector<HTMLElement>(`${asked.window} [data-table-box]`)
      while (box !== null && box.scrollWidth <= box.clientWidth) box = box.parentElement
      if (box === null) return 0
      box.scrollLeft = asked.by
      return box.scrollLeft
    },
    { window, by },
  )
}

/** @purity non-pure */
async function narrowWindow(page: Page, window: string, width: number): Promise<void> {
  const box = await boxOf(page, window)
  if (box === null) throw new Error(`${window} is not on the screen`)
  await page.mouse.move(box.right - 1, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(box.x + width, box.y + box.height / 2, { steps: 6 })
  await page.mouse.up()
  await settle(page)
}

/** @purity non-pure */
async function openFilter(page: Page, window: string, column: string): Promise<void> {
  await pressSelector(page, `${window} thead th[data-column="${column}"] [data-icon="IC-122"]`)
}

/** @purity semi-pure-mutable */
async function menuCount(page: Page, window: string): Promise<number> {
  return page.evaluate((asked: string) => {
    const window = document.querySelector(asked)
    return window === null ? -1 : window.querySelectorAll('[data-search-filter-menu]').length
  }, window)
}

/** @purity semi-pure-mutable */
async function marksOf(page: Page, window: string): Promise<readonly Mark[]> {
  return page.evaluate((asked: string) => {
    // Why: the open filter's marks only, not the SQ-10 boxes of the table rows.
    return Array.from(document.querySelectorAll<HTMLInputElement>(`${asked} [data-search-filter-menu] input[type="checkbox"]`)).map((mark) => ({
      value: mark.getAttribute('data-search-filter-value') ?? '',
      label: (mark.closest('label')?.textContent ?? '').trim(),
      checked: mark.checked,
      listed: mark.getClientRects().length > 0,
    }))
  }, window)
}

// Why: the search field is the one text input of the open filter (the check boxes and dates are not text).
const FILTER_FIELD = 'input:not([type="checkbox"]):not([type="date"])'

/** @purity semi-pure-mutable */
async function filterFieldOf(page: Page, window: string): Promise<Box | null> {
  return page.evaluate(
    (asked: { window: string; field: string }) => {
      const field = document.querySelector(`${asked.window} [data-search-filter-menu]`)?.querySelector(asked.field)
      const r = field?.getBoundingClientRect()
      return r === undefined ? null : { x: r.x, y: r.y, right: r.right, bottom: r.bottom, width: r.width, height: r.height }
    },
    { window, field: FILTER_FIELD },
  )
}

/** @purity non-pure */
async function typeInFilter(page: Page, window: string, word: string): Promise<void> {
  const field = await filterFieldOf(page, window)
  expect(field, 'SV-7: the open value filter holds a search field').not.toBeNull()
  if (field === null) return
  await pressAt(page, field.x + field.width / 2, field.y + field.height / 2)
  await page.keyboard.type(word)
  await settle(page)
}

/** @purity non-pure */
async function clearFilterWord(page: Page, window: string): Promise<void> {
  const field = await filterFieldOf(page, window)
  if (field === null) return
  await pressAt(page, field.x + field.width / 2, field.y + field.height / 2)
  await page.keyboard.press('Control+A')
  await page.keyboard.press('Backspace')
  await settle(page)
}

const folded = (text: string): string => text.normalize('NFKC').toLowerCase()

const NARROWING_WORD = 'UAT'

const isHit = (one: Mark): boolean => folded(one.label).includes(folded(NARROWING_WORD))

// Why: opens the SQ-1 filter, unticks one value the word will not list, types the word; returns the marks before typing.
/** @purity non-pure */
async function narrowedByWord(page: Page): Promise<readonly Mark[]> {
  await openFilter(page, PANEL, 'SQ-1')
  const fresh = await marksOf(page, PANEL)
  expect(fresh.length, 'premise: the name filter lists many values').toBeGreaterThan(10)
  expect(fresh.filter(isHit).length, `premise: some names hold ${NARROWING_WORD}`).toBeGreaterThan(0)
  expect(fresh.filter(isHit).length, `premise: not every name holds ${NARROWING_WORD}`).toBeLessThan(fresh.length)
  const other = fresh.find((one) => !isHit(one))
  await pressSelector(page, `${PANEL} input[type="checkbox"][data-search-filter-value="${other?.value ?? ''}"]`)
  const before = await marksOf(page, PANEL)
  await typeInFilter(page, PANEL, NARROWING_WORD)
  return before
}

/** @purity semi-pure-mutable */
async function glyphCells(page: Page, window: string, column: string): Promise<{ readonly word: string; readonly glyph: string | null; readonly glyphPx: number; readonly fontPx: number; readonly textLeft: number }[]> {
  return page.evaluate(
    (asked: { window: string; column: string }) => {
      const heads = Array.from(document.querySelectorAll(`${asked.window} thead th`))
      const at = heads.findIndex((one) => one.getAttribute('data-column') === asked.column)
      const lines = Array.from(document.querySelectorAll(`${asked.window} tbody tr`))
      const rows = [...new Set(lines.map((one) => one.getAttribute('data-row-at')))].map((rowAt) =>
        lines.filter((one) => one.getAttribute('data-row-at') === rowAt).flatMap((one) => Array.from(one.children)))
      return rows.map((row) => {
        const cell = row[at] as HTMLElement
        const svg = cell.querySelector('svg')
        const text = Array.from(cell.childNodes).find((one) => one.nodeType === Node.TEXT_NODE)
        const range = document.createRange()
        if (text !== undefined) range.selectNodeContents(text)
        return {
          word: (text?.textContent ?? '').trim(),
          glyph: svg === null ? null : svg.innerHTML.replace(/ data-figure="[^"]*"/g, ''),
          glyphPx: svg === null ? 0 : svg.getBoundingClientRect().width,
          fontPx: Number.parseFloat(getComputedStyle(cell).fontSize),
          textLeft: text === undefined ? -1 : range.getBoundingClientRect().left - cell.getBoundingClientRect().left,
        }
      })
    },
    { window, column },
  )
}

/** @purity semi-pure-mutable */
async function linkCells(page: Page, window: string, column: string): Promise<{ readonly color: string; readonly line: string }[]> {
  return page.evaluate(
    (asked: { window: string; column: string }) => {
      const heads = Array.from(document.querySelectorAll(`${asked.window} thead th`))
      const at = heads.findIndex((one) => one.getAttribute('data-column') === asked.column)
      const lines = Array.from(document.querySelectorAll(`${asked.window} tbody tr`))
      const rows = [...new Set(lines.map((one) => one.getAttribute('data-row-at')))].map((rowAt) =>
        lines.filter((one) => one.getAttribute('data-row-at') === rowAt).flatMap((one) => Array.from(one.children)))
      return rows.slice(0, 20).map((row) => {
        const style = getComputedStyle(row[at] as Element)
        return { color: style.color, line: style.textDecorationLine }
      })
    },
    { window, column },
  )
}

/** @purity semi-pure-mutable */
async function clippedCells(page: Page, window: string, columns: readonly string[]): Promise<readonly string[]> {
  return page.evaluate(
    (asked: { window: string; columns: readonly string[] }) => {
      const heads = Array.from(document.querySelectorAll(`${asked.window} thead th`))
      const lines = Array.from(document.querySelectorAll(`${asked.window} tbody tr`))
      const rows = [...new Set(lines.map((one) => one.getAttribute('data-row-at')))].map((rowAt) =>
        lines.filter((one) => one.getAttribute('data-row-at') === rowAt).flatMap((one) => Array.from(one.children)))
      const out: string[] = []
      for (const column of asked.columns) {
        const at = heads.findIndex((one) => one.getAttribute('data-column') === column)
        const head = heads[at]
        const word = head?.querySelector('span')
        if (word !== null && word !== undefined && word.scrollWidth > word.clientWidth) out.push(`${column} heading "${word.textContent ?? ''}"`)
        for (const row of rows) {
          const cell = row[at] as HTMLElement | undefined
          if (cell !== undefined && cell.scrollWidth > cell.clientWidth) out.push(`${column} "${cell.textContent ?? ''}"`)
        }
      }
      return out
    },
    { window, columns },
  )
}

/** @purity non-pure */
async function dragBorder(page: Page, window: string, column: string, dx: number): Promise<{ readonly start: number; readonly held: number; readonly after: number; readonly others: readonly number[]; readonly othersAfter: readonly number[] }> {
  const before = await headingColumns(page, window)
  const cell = before.find((one) => one.column === column)
  if (cell === undefined) throw new Error(`${window} draws no ${column} heading`)
  const from = { x: cell.box.right - 1, y: cell.box.y + cell.box.height / 2 }
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(from.x + dx / 2, from.y, { steps: 4 })
  await page.mouse.move(from.x + dx, from.y, { steps: 4 })
  await nextPaint(page)
  const held = (await headingColumns(page, window)).find((one) => one.column === column)?.box.width ?? 0
  await page.mouse.up()
  await settle(page)
  const after = await headingColumns(page, window)
  return {
    start: cell.box.width,
    held,
    after: after.find((one) => one.column === column)?.box.width ?? 0,
    others: before.filter((one) => one.column !== column).map((one) => Math.round(one.box.width)),
    othersAfter: after.filter((one) => one.column !== column).map((one) => Math.round(one.box.width)),
  }
}

test.describe('CR-660 -- the clauses these cases are driven by', () => {
  test('SV-6, SV-7, SV-11, SV-18, RW-4, RW-9, RW-10, SQ-1, SQ-5, DT-1 and DT-4 still read this way', () => {
    for (const clause of [SV_7_CONTROLS_STAY, SV_7_MARKS_KEPT, SV_7_LISTED_ONLY, SV_7_HEADING_WORD, SV_7_CLOSE, SV_7_OUTSIDE, SV_7_DROPDOWN]) {
      expect(cellOf('T-330', 'SV-7', '定め')).toContain(clause)
    }
    expect(cellOf('T-330', 'SV-6', '定め')).toContain(SV_6_FIXED)
    expect(cellOf('T-346', 'RW-10', '定め')).toContain(RW_10_FIXED)
    expect(cellOf('T-346', 'RW-10', '定め')).toContain(RW_10_UNFIXED)
    for (const clause of [SV_18_MEASURED, SV_18_WIDTH_ROWS, SV_18_FOLLOW, SV_18_OTHERS]) expect(cellOf('T-330', 'SV-18', '定め')).toContain(clause)
    for (const clause of [RW_9_MEASURED, RW_9_WIDTH_ROWS]) expect(cellOf('T-346', 'RW-9', '定め')).toContain(clause)
    expect(REQUIREMENTS).toContain(SV_11_EDGE)
    for (const clause of [SQ_5_DRAW, SQ_5_GLYPHS, SQ_5_WORDS]) expect(cellOf('T-331', 'SQ-5', '書き方')).toContain(clause)
    expect(cellOf('T-331', 'SQ-5', '値')).toContain(SQ_5_DIAGNOSIS_ONLY)
    for (const clause of [DT_1_GLYPHS, DT_1_COLORS]) expect(cellOf('T-347', 'DT-1', '書き方')).toContain(clause)
    expect(MARKER_ROWS, 'SQ-5: the four T-315 rows').toEqual(['DG-1', 'DG-2', 'DG-3', 'DG-4'])
    expect(cellOf('T-346', 'RW-4', '定め')).toContain(RW_4_GLYPHS)
    expect(cellOf('T-331', 'SQ-1', '書き方')).toContain(SQ_1_LINK)
    expect(cellOf('T-347', 'DT-4', '書き方')).toContain(DT_4_LINK)
    expect(LINK.light).toMatch(/^rgb\(/)
    expect(LINK.dark).toMatch(/^rgb\(/)
  })
})

test.describe('T-331 / T-347 / SV-6 / RW-10 -- column order and the fixed columns (area 1)', () => {
  test.setTimeout(150_000)

  test('SCN-830 a narrow search table pins only the checkbox', async () => {
    const stage = await withSearch()
    try {
      const page = stage.page
      const before = await headingColumns(page, PANEL)
      expect(before.map((one) => one.column)).toEqual(TASK_COLUMNS)
      await narrowWindow(page, PANEL, 500)
      const start = await headingColumns(page, PANEL)
      const moved = await scrollTableSideways(page, PANEL, 200)
      expect(moved, 'premise: the table is wider than the panel and scrolls sideways').toBeGreaterThan(50)
      await settle(page)
      const after = await headingColumns(page, PANEL)
      const fixedCount = TASK_COLUMNS.indexOf('SQ-10') + 1
      after.forEach((one, at) => {
        const shift = (start[at]?.box.x ?? 0) - one.box.x
        if (at < fixedCount) expect(Math.abs(shift), `${one.column} is fixed (SV-6)`).toBeLessThanOrEqual(1)
        else expect(Math.abs(shift - moved), `${one.column} scrolls under the fixed columns`).toBeLessThanOrEqual(1)
      })
    } finally {
      await stage.close()
    }
  })

  test('T-347 / RW-10: the report heads its columns in T-347 order, and DT-8, DT-1, DT-11, DT-3, DT-9, DT-4 stay while the rest scroll', async () => {
    const stage = await withReport()
    try {
      const page = stage.page
      const heads = await headingColumns(page, REPORT)
      expect(heads.map((one) => one.column)).toEqual(REPORT_COLUMNS)
      const fixedCount = REPORT_COLUMNS.indexOf('DT-4') + 1
      // Why: RW-10 keeps the six columns only while the rest of the window still holds S-476, so the window is narrowed to just over that width.
      const fixedWidth = heads.slice(0, fixedCount).reduce((sum, one) => sum + one.box.width, 0)
      await narrowWindow(page, REPORT, Math.round(fixedWidth + (settingPx('DT-2') ?? 0) + SCROLL_BAR_AND_EDGES_PX))
      const start = await headingColumns(page, REPORT)
      const moved = await scrollTableSideways(page, REPORT, 200)
      expect(moved, 'premise: the report table scrolls sideways').toBeGreaterThan(50)
      await settle(page)
      const after = await headingColumns(page, REPORT)
      after.forEach((one, at) => {
        const shift = (start[at]?.box.x ?? 0) - one.box.x
        if (at < fixedCount) expect(Math.abs(shift), `${one.column} is fixed (RW-10)`).toBeLessThanOrEqual(1)
        else expect(Math.abs(shift - moved), `${one.column} scrolls under the fixed columns`).toBeLessThanOrEqual(1)
      })
    } finally {
      await stage.close()
    }
  })

  test('SCN-781 a 500px report pins only the checkbox', async () => {
    const stage = await withReport()
    try {
      const page = stage.page
      await narrowWindow(page, REPORT, 500)
      const start = await headingColumns(page, REPORT)
      const moved = await scrollTableSideways(page, REPORT, 200)
      expect(moved, 'premise: the report table scrolls sideways').toBeGreaterThan(50)
      await settle(page)
      const after = await headingColumns(page, REPORT)
      after.forEach((one, at) => {
        const travel = one.column === 'DT-8' ? 0 : moved
        expect(Math.abs((start[at]?.box.x ?? 0) - one.box.x - travel), one.column).toBeLessThanOrEqual(1)
      })
    } finally {
      await stage.close()
    }
  })
})

test.describe('T-330 SV-7 -- the search field of a value filter (area 2)', () => {
  test.setTimeout(150_000)

  test(`SV-7 「${SV_7_MARKS_KEPT}」 -- typing narrows the list and leaves every mark`, async () => {
    const stage = await withSearch()
    try {
      const page = stage.page
      const before = await narrowedByWord(page)
      const narrowed = await marksOf(page, PANEL)
      // Why: CR-892 (IMPS-2064) draws only the listed values; a value the word does not list is drawn again when the word is gone.
      // Why: the list draws only the values in its view, which the notice line (SV-21) shortens; narrowing brings up values not drawn before.
      const drawnBefore = new Set(before.map((one) => one.value))
      expect(narrowed.every((one) => isHit(one) && one.checked), `SV-7 / SV-4: only values that hold ${NARROWING_WORD} are listed, each still checked`).toBe(true)
      expect(narrowed.filter((one) => drawnBefore.has(one.value)).map((one) => one.value), `SV-7 / SV-4: the values that hold ${NARROWING_WORD} are listed`).toEqual(before.filter(isHit).map((one) => one.value))
      await clearFilterWord(page, PANEL)
      const cleared = await marksOf(page, PANEL)
      expect(cleared.map((one) => [one.value, one.checked]), SV_7_MARKS_KEPT).toEqual(before.map((one) => [one.value, one.checked]))
    } finally {
      await stage.close()
    }
  })

  test(`SV-7 「${SV_7_LISTED_ONLY}」 -- IC-126 pressed on a narrowed list`, async () => {
    const stage = await withSearch()
    try {
      const page = stage.page
      const before = await narrowedByWord(page)
      await pressSelector(page, `${PANEL} [data-icon="IC-126"]`)
      const listedAfter = await marksOf(page, PANEL)
      await clearFilterWord(page, PANEL)
      const hidden = [...listedAfter, ...(await marksOf(page, PANEL)).filter((one) => !isHit(one))]
      const wasChecked = (one: Mark): boolean | undefined => before.find((mark) => mark.value === one.value)?.checked
      const stillTicked = hidden.filter((one) => isHit(one) && one.checked).map((one) => one.label)
      const changed = hidden.filter((one) => !isHit(one) && one.checked !== wasChecked(one)).map((one) => one.label)
      const shape = `${hidden.filter(isHit).length} listed, ${hidden.filter((one) => !isHit(one)).length} unlisted, ${hidden.filter((one) => one.listed).length} shown after IC-126`
      expect(stillTicked, `IC-126 unticks every listed value (${shape})`).toEqual([])
      expect(changed, `IC-126 leaves every unlisted value as it was (${shape})`).toEqual([])
    } finally {
      await stage.close()
    }
  })

  test(`SV-7 「${SV_7_CONTROLS_STAY}」`, async () => {
    const stage = await withSearch()
    try {
      const page = stage.page
      await openFilter(page, PANEL, 'SQ-1')
      const field = await filterFieldOf(page, PANEL)
      const showAll = await boxOf(page, `${PANEL} [data-icon="IC-125"]`)
      const firstLine = await boxOf(page, `${PANEL} input[type="checkbox"]`)
      expect(field, 'the search field').not.toBeNull()
      expect(showAll, 'IC-125').not.toBeNull()
      if (field === null || showAll === null || firstLine === null) return
      expect(field.bottom, 'the search field is above the value list').toBeLessThanOrEqual(firstLine.y + 1)
      expect(showAll.bottom, 'IC-125 is above the value list').toBeLessThanOrEqual(firstLine.y + 1)
      await page.mouse.move(firstLine.x + 20, firstLine.y + 40)
      await page.mouse.wheel(0, 400)
      await settle(page)
      const firstAfter = await boxOf(page, `${PANEL} input[type="checkbox"]`)
      expect((firstAfter?.y ?? 0) < firstLine.y - 20, 'premise: the value list scrolled').toBe(true)
      expect(await filterFieldOf(page, PANEL), 'the search field did not move').toEqual(field)
      expect(await boxOf(page, `${PANEL} [data-icon="IC-125"]`), 'IC-125 did not move').toEqual(showAll)
    } finally {
      await stage.close()
    }
  })

  test(`SV-7 「${SV_7_DROPDOWN}」 -- the filter opens under its heading cell`, async () => {
    const stage = await withSearch()
    try {
      const page = stage.page
      await openFilter(page, PANEL, 'SQ-11')
      const head = (await headingColumns(page, PANEL)).find((one) => one.column === 'SQ-11')
      const showAll = await boxOf(page, `${PANEL} [data-icon="IC-125"]`)
      expect(head).toBeDefined()
      expect(showAll).not.toBeNull()
      if (head === undefined || showAll === null) return
      expect(showAll.y, 'the filter starts below the heading row').toBeGreaterThanOrEqual(head.box.bottom - 1)
      expect(showAll.x, 'the filter starts at the heading cell').toBeGreaterThanOrEqual(head.box.x - 1)
    } finally {
      await stage.close()
    }
  })
})

test.describe('T-330 SV-7 -- how the open filter closes (area 3)', () => {
  test.setTimeout(150_000)

  test(`SV-7 「${SV_7_CLOSE}」 -- the same IC-122 pressed again closes it`, async () => {
    const stage = await withSearch()
    try {
      const page = stage.page
      await openFilter(page, PANEL, 'SQ-2')
      expect(await menuCount(page, PANEL)).toBe(1)
      await openFilter(page, PANEL, 'SQ-2')
      expect(await menuCount(page, PANEL)).toBe(0)
    } finally {
      await stage.close()
    }
  })

  test(`SV-7 「${SV_7_HEADING_WORD}」 -- the heading word of the open column closes it too`, async () => {
    const stage = await withSearch()
    try {
      const page = stage.page
      await openFilter(page, PANEL, 'SQ-5')
      expect(await menuCount(page, PANEL)).toBe(1)
      const word = await boxOf(page, `${PANEL} thead th[data-column="SQ-5"] span`)
      expect(word).not.toBeNull()
      if (word === null) return
      await pressAt(page, word.x + Math.min(10, word.width / 2), word.y + word.height / 2)
      expect(await menuCount(page, PANEL)).toBe(0)
    } finally {
      await stage.close()
    }
  })

  test(`SV-7 「${SV_7_CLOSE}」 -- a press outside closes the filter, and Esc closes it before the panel (SV-14)`, async () => {
    const stage = await withSearch()
    try {
      const page = stage.page
      await openFilter(page, PANEL, 'SQ-2')
      const canvas = await scheduleCanvasRange(page)
      const panel = await boxOf(page, PANEL)
      if (panel === null) throw new Error('premise: the panel is on the screen')
      // Step: press the schedule outside the panel, above its top edge
      await pressAt(page, canvas.right - 60, Math.max(canvas.y + 30, panel.y - 30))
      expect(await menuCount(page, PANEL), SV_7_CLOSE).toBe(0)
      await openFilter(page, PANEL, 'SQ-2')
      expect(await menuCount(page, PANEL)).toBe(1)
      // Step: SV-2 left the focus in the word field, so the first Esc only leaves the field (IN-4, CR-874)
      await page.keyboard.press('Escape')
      await settle(page)
      expect(await menuCount(page, PANEL), 'IN-4: the first Esc leaves the field and keeps the filter').toBe(1)
      expect(await page.evaluate((asked: string) => {
        const active = document.activeElement
        return document.querySelector(asked)?.contains(active) === true && !(active instanceof HTMLInputElement)
      }, PANEL), 'IN-4: the focus left the field for the panel').toBe(true)
      await page.keyboard.press('Escape')
      await settle(page)
      expect(await menuCount(page, PANEL), 'SV-14: Esc closes the filter').toBe(0)
      expect(await boxOf(page, PANEL), 'SV-14: the panel stays for the next Esc').not.toBeNull()
    } finally {
      await stage.close()
    }
  })

  test('SV-7 on the report: IC-122 pressed again closes, and so does a press outside', async () => {
    const stage = await withReport()
    try {
      const page = stage.page
      await openFilter(page, REPORT, 'DT-3')
      expect(await menuCount(page, REPORT)).toBe(1)
      const canvas = await scheduleCanvasRange(page)
      const report = await boxOf(page, REPORT)
      if (report === null) throw new Error('premise: the report is on the screen')
      await pressAt(page, canvas.right - 60, Math.max(canvas.y + 30, report.y - 30))
      expect(await menuCount(page, REPORT), SV_7_CLOSE).toBe(0)
      await openFilter(page, REPORT, 'DT-3')
      expect(await menuCount(page, REPORT)).toBe(1)
      await openFilter(page, REPORT, 'DT-3')
      expect(await menuCount(page, REPORT)).toBe(0)
    } finally {
      await stage.close()
    }
  })
})

test.describe('T-331 SQ-5 / T-347 DT-1 / T-346 RW-4 -- the status glyph (area 4)', () => {
  test.setTimeout(180_000)

  test(`SQ-5 「${SQ_5_GLYPHS}」 「${SQ_5_WORDS}」 -- without the diagnosis: one glyph per glyph row, one character square, before the word`, async () => {
    const stage = await withSearch()
    try {
      const cells = await glyphCells(stage.page, PANEL, 'SQ-5')
      const byGlyphRow = new Map<string, Set<string>>()
      for (const cell of cells) {
        const value = sq5ValueOf(cell.word)
        expect(value, `the SQ-5 word ${cell.word} is a T-019a progress word`).toBeDefined()
        expect(DIAGNOSIS_ONLY, `${cell.word}: ${SQ_5_DIAGNOSIS_ONLY}`).not.toContain(value)
        expect(cell.glyph, `${cell.word} draws a glyph`).not.toBeNull()
        expect(Math.abs(cell.glyphPx - cell.fontPx), `${cell.word}: the glyph is one character wide`).toBeLessThanOrEqual(0.5)
        const row = GLYPH_ROW_OF[value ?? ''] ?? ''
        byGlyphRow.set(row, (byGlyphRow.get(row) ?? new Set()).add(cell.glyph ?? ''))
      }
      expect(byGlyphRow.size, 'premise: the sample holds tasks of at least three glyph rows').toBeGreaterThanOrEqual(3)
      for (const [row, glyphs] of byGlyphRow) expect(glyphs.size, `${row} is drawn one way`).toBe(1)
      const distinct = new Set([...byGlyphRow.values()].map((one) => [...one][0]))
      expect(distinct.size, 'each glyph row draws its own picture').toBe(byGlyphRow.size)
    } finally {
      await stage.close()
    }
  })

  test(`DT-1 「${DT_1_GLYPHS}」, and RW-4 「${RW_4_GLYPHS}」`, async () => {
    const stage = await withReport()
    try {
      const page = stage.page
      const cells = await glyphCells(page, REPORT, 'DT-1')
      expect(cells.length, 'premise: the report lists rows').toBeGreaterThan(0)
      const lefts = new Set(cells.map((one) => Math.round(one.textLeft)))
      expect(lefts.size, 'every status word starts at the same place').toBe(1)
      const byStatus = new Map<string, Set<string | null>>()
      for (const cell of cells) {
        const status = REPORT_STATUS.get(cell.word)
        expect(status, `the DT-1 word ${cell.word} is a report status`).toBeDefined()
        byStatus.set(status ?? '', (byStatus.get(status ?? '') ?? new Set()).add(cell.glyph))
        expect(cell.glyph, `${cell.word} draws its T-774 picture`).not.toBeNull()
        expect(Math.abs(cell.glyphPx - cell.fontPx), `${cell.word}: one character wide`).toBeLessThanOrEqual(0.5)
      }
      for (const [status, glyphs] of byStatus) {
        expect(glyphs.size, `${status} is drawn one way`).toBe(1)
      }
      expect(new Set([...byStatus.values()].map((one) => [...one][0])).size, 'each diagnosis draws its own picture').toBe(byStatus.size)
      const summary = await page.evaluate((report: string) => {
        let line = document.querySelector(`${report} [data-table-box]`)?.previousElementSibling ?? null
        while (line !== null && line.querySelector('svg') === null) line = line.previousElementSibling
        return Array.from(line?.children ?? []).map((item) => ({
          text: (item.textContent ?? '').trim(),
          glyph: item.querySelector('svg')?.innerHTML.replace(/ data-figure="[^"]*"/g, '') ?? null,
        }))
      }, REPORT)
      for (const [status, glyphs] of byStatus) {
        const words = [...REPORT_STATUS.entries()].filter(([, row]) => row === status).map(([said]) => said)
        const word = words.join(' / ')
        const item = summary.find((one) => words.some((said) => one.text.startsWith(said) && /^[:：\s0-9]/.test(one.text.slice(said.length))))
        expect(item, `RW-4: the summary holds ${word}`).toBeDefined()
        expect(item?.glyph ?? null, `RW-4: ${word} carries the table's glyph`).toBe([...glyphs][0] ?? null)
      }
    } finally {
      await stage.close()
    }
  })

  // Spec: IMPS-2402, SV-21
  test('SCN-838 a press on a task name after the diagnosis raises no notice', async () => {
    const stage = await withReport()
    try {
      const page = stage.page
      const notice = WORDS.searchWindow.find((one) => one.part === 'diagnosisOutdated')?.text
      if (notice === undefined) throw new Error('the dictionary holds no diagnosisOutdated')
      await page.keyboard.press(OPEN_SEARCH)
      await settle(page)
      await page.locator(`${PANEL} tr[data-row-at="0"] [data-search-task]`).first().click()
      await settle(page)
      await expect(page.locator(PANEL)).not.toContainText(notice.ja)
      await expect(page.locator(PANEL)).not.toContainText(notice.en)
    } finally {
      await stage.close()
    }
  })

  test('SCN-820 SQ-15 and DT-1 draw the same diagnosis marks', async () => {
    const stage = await withReport()
    try {
      const page = stage.page
      const report = await glyphCells(page, REPORT, 'DT-1')
      const reportGlyph = new Map<string, string | null>()
      for (const one of report) {
        const row = MARKER_WORD.get(one.word)
        if (row !== undefined) reportGlyph.set(row, one.glyph)
      }
      expect(reportGlyph.get('DG-2'), 'premise: the sample has a bottleneck').toBeDefined()
      await page.keyboard.press(OPEN_SEARCH)
      await settle(page)
      const search = await glyphCells(page, PANEL, 'SQ-15')
      const marked = search.filter((one) => MARKER_WORD.has(one.word))
      expect(marked.length, 'premise: the search table names a T-315 value').toBeGreaterThan(0)
      const compared = new Set<string>()
      for (const one of marked) {
        const row = MARKER_WORD.get(one.word) ?? ''
        const want = reportGlyph.get(row)
        if (want === undefined) continue
        compared.add(row)
        expect(one.glyph, `${one.word} (${row}) draws the report's ${row} glyph`).toBe(want)
      }
      expect([...compared], 'premise: a bottleneck row is compared').toContain('DG-2')
      const distinct = new Set([...compared].map((row) => reportGlyph.get(row)))
      expect(distinct.size, `each compared T-315 row draws its own picture (${[...compared].join(', ')})`).toBe(compared.size)
    } finally {
      await stage.close()
    }
  })

  for (const scheme of ['light', 'dark'] as const) {
    test(`SQ-1 「${SQ_1_LINK}」 and DT-4 (${scheme} theme)`, async () => {
      const stage = await withReport(scheme)
      try {
        const page = stage.page
        await page.keyboard.press(OPEN_SEARCH)
        await settle(page)
        for (const [window, column] of [
          [PANEL, 'SQ-1'],
          [REPORT, 'DT-4'],
        ] as const) {
          const cells = await linkCells(page, window, column)
          expect(cells.length, `premise: ${column} has cells`).toBeGreaterThan(0)
          for (const cell of cells) {
            expect(cell.color, `${column} in S-503 (${scheme})`).toBe(LINK[scheme])
            expect(cell.line, `${column} underlined`).toContain('underline')
          }
        }
      } finally {
        await stage.close()
      }
    })
  }
})

test.describe('T-330 SV-18 / T-346 RW-9 -- default widths and the grips (areas 5 and 6)', () => {
  test.setTimeout(180_000)

  test('SV-18: each tasks table column T-206 sizes starts at its T-206 width', async () => {
    const stage = await withSearch()
    try {
      for (const one of await headingColumns(stage.page, PANEL)) {
        const px = settingPx(one.column)
        if (px !== null) expect(Math.abs(one.box.width - px), `${one.column} -> ${WIDTH_ROW[one.column]}`).toBeLessThanOrEqual(1)
      }
    } finally {
      await stage.close()
    }
  })

  test('RW-9: each report column T-206 sizes starts at its T-206 width', async () => {
    const stage = await withReport()
    try {
      for (const one of await headingColumns(stage.page, REPORT)) {
        const px = settingPx(one.column)
        if (px !== null) expect(Math.abs(one.box.width - px), `${one.column} -> ${WIDTH_ROW[one.column]}`).toBeLessThanOrEqual(1)
      }
    } finally {
      await stage.close()
    }
  })

  test(`SV-18 / RW-9 「${RW_9_MEASURED}」 -- no measured column clips its heading or its values at any text step`, async () => {
    const stage = await withReport()
    try {
      const page = stage.page
      await page.keyboard.press(OPEN_SEARCH)
      await settle(page)
      for (let step = 0; step < STEPS; step += 1) {
        expect(await clippedCells(page, PANEL, MEASURED_TASK_COLUMNS), `search table, text step ${step}`).toEqual([])
        expect(await clippedCells(page, REPORT, MEASURED_REPORT_COLUMNS), `report table, text step ${step}`).toEqual([])
        await pressSelector(page, `${PANEL} [data-icon="${TEXT_SIZE}"]`)
      }
    } finally {
      await stage.close()
    }
  })

  test(`SV-18 「${SV_18_FOLLOW}」 -- the SQ-11 border widens SQ-11 alone`, async () => {
    const stage = await withSearch()
    try {
      const drag = await dragBorder(stage.page, PANEL, 'SQ-11', 40)
      expect(Math.abs(drag.held - drag.start - 40), 'the width follows while held').toBeLessThanOrEqual(1)
      expect(Math.abs(drag.after - drag.start - 40), 'the width settles where it was let go').toBeLessThanOrEqual(1)
      expect(drag.othersAfter, SV_18_OTHERS).toEqual(drag.others)
    } finally {
      await stage.close()
    }
  })

  test(`RW-9 「${SV_18_FOLLOW}」 -- the DT-1 border narrows DT-1 alone`, async () => {
    const stage = await withReport()
    try {
      const drag = await dragBorder(stage.page, REPORT, 'DT-1', -30)
      expect(Math.abs(drag.held - drag.start + 30), 'the width follows while held').toBeLessThanOrEqual(1)
      expect(Math.abs(drag.after - drag.start + 30), 'the width settles where it was let go').toBeLessThanOrEqual(1)
      expect(drag.othersAfter, SV_18_OTHERS).toEqual(drag.others)
    } finally {
      await stage.close()
    }
  })

  test(`SV-11 「${SV_11_EDGE}」 -- the report's right edge narrows the window`, async () => {
    const stage = await withReport()
    try {
      const page = stage.page
      const start = await boxOf(page, REPORT)
      if (start === null) throw new Error('premise: the report is on the screen')
      const from = { x: start.right - 1, y: start.y + start.height / 2 }
      await page.mouse.move(from.x, from.y)
      await page.mouse.down()
      await page.mouse.move(from.x - 60, from.y, { steps: 6 })
      await nextPaint(page)
      const held = await boxOf(page, REPORT)
      await page.mouse.up()
      await settle(page)
      const after = await boxOf(page, REPORT)
      expect(Math.abs((held?.width ?? 0) - start.width + 60), 'the size follows while held').toBeLessThanOrEqual(1)
      expect(Math.abs((after?.width ?? 0) - start.width + 60), 'the size settles where it was let go').toBeLessThanOrEqual(1)
    } finally {
      await stage.close()
    }
  })
})
