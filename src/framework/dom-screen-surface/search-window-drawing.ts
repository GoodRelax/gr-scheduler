// File: DomScreenSurface: the three table windows (Search Window, Delay Diagnosis Report, Resource List): title row, word field, table and the report's fix rows.
// @unit      UF-182  (docs/spec/05-07-design.md, table T-075)
// @component DomScreenSurface, layer Framework (table T-062)
// @purity    non-pure

import {
  statusGlyphSvg,
  windowBoxOf,
  windowNormalBoxOf,
  type CommandItem,
  type ScreenPart,
  type SearchWindowView,
  type VisibilityKey,
  type WindowName,
} from '../../adapter/screen-renderer/screen-renderer'
import type { ScreenRect } from '../../entity/layout-engine/screen-regions/screen-regions'
import {
  NOT_STORED_RE_DIAGNOSE_WEIGHT,
  NOT_STORED_SEARCH_WINDOW_FONT_SIZES,
  NOT_STORED_SEARCH_WINDOW_SIZES,
  PAINT,
  anchoredEntry,
  boxStyle,
  entranceOuterHeightPx,
  made,
  part,
} from './dom-screen-surface'
import { windowTitleRowElement, type PlacedWindow, type PointAsked } from './window-frame-drawing'
import { CELL_RULE_PX, rowPxGuessOf, rowWindowOf, rowsShownAtOpen, type RowsShown } from './table-row-window'
import {
  filterLinesKeeper,
  filterSearchKeeper,
  searchFilterMenuElement,
  withPressedWindowFilter,
  type FilterMenuPlace,
} from './table-filter-menu-drawing'
import { FIELD_ROW_ATTRIBUTE } from './field-editing'
import type { FixCell, ReportView } from './delay-fix-cells-drawing'
import {
  SEARCH_WORD_FIELD_ATTRIBUTE,
  type HeldTable,
  type ListedRows,
  listedRowsOf,
  type TableRowsKeeper,
  placeDrawnPanel,
  typedWordWatch,
  filterChangeWatch,
  WINDOW_FOCUS,
  panelPlacedOf,
  tableKeyOf,
  redrawInPlace,
  drawnUnlessHeld,
  drawnWithRowRevealed,
  tableWindowPartAt,
} from './table-window-reading'
export { SEARCH_WORD_FIELD_ATTRIBUTE, filterChangeWatch, typedWordWatch, tableKeyOf } from './table-window-reading'
import {
  columnWidthPx,
  widthOf,
  searchTableElement,
  unmeasuredSizing,
  rowsPlaced,
  isTablePinned,
  panesWritten,
  rowsRewritten,
  measureDefaultColumnWidths,
  measuredWidthFloor,
} from './table-window-grid-drawing'
export { measuredWidthFloor, unmeasuredSizing, columnWidthPx, searchTableElement } from './table-window-grid-drawing'

export { searchFilterMenuElement }

export type SearchColumnView = SearchWindowView['columns'][number]

type SearchRowView = SearchWindowView['rows'][number]

export interface DrawnRow {
  readonly cells: readonly string[]
  readonly progressGlyph?: SearchRowView['glyph']
  readonly glyph?: SearchRowView['glyph']
  readonly isShown?: boolean
  readonly target?: SearchRowView['target']
  readonly key?: VisibilityKey
  readonly chosenEntry?: CommandItem | null
  readonly fix?: FixCell | null
  readonly isCurrent?: boolean
}

type FixFooter = NonNullable<ReportView['fixFooter']>

interface EntryPlace {
  readonly fontPx: number
  readonly anchors: Map<string, HTMLElement>
  readonly role: string
}

export type TableWindowView = Omit<SearchWindowView, 'table' | 'rows'> & {
  readonly rows: readonly DrawnRow[]
  readonly chosenAt?: number
  readonly toolEntries?: readonly CommandItem[]
  readonly summary?: readonly { readonly text: string; readonly glyph?: SearchRowView['glyph'] }[]
  readonly tabEntries?: readonly CommandItem[]
  readonly tabCounts?: { readonly [entry: string]: number }
  readonly walkEntries?: readonly CommandItem[]
  readonly walkCounter?: string
  readonly fixFooter?: FixFooter | null
  readonly dateWidthSample?: FixCell
  readonly fixTable?: 'proposals' | 'log' | null
  readonly rowRevealed?: { readonly at: number; readonly count: number } | null
}

export interface TableWindowIdentity {
  readonly window: WindowName
  readonly role: string
  readonly visibilityColumn: string
}

export type DrawnTable = Pick<TableWindowView, 'columns' | 'rows' | 'jumpAt' | 'glyphAt' | 'showAt' | 'showHeading' | 'chosenAt' | 'fixTable' | 'dateWidthSample'>

const SEARCH_WINDOW_ROLE = 'Search Window'

const SEARCH_WINDOW_IDENTITY: TableWindowIdentity = { window: 'searchWindow', role: SEARCH_WINDOW_ROLE, visibilityColumn: 'SQ-10' }

const TOOL_LINE_STYLE = 'display:flex;align-items:center;flex:none;'

const SUMMARY_LINE_STYLE = 'flex:none;display:flex;flex-wrap:wrap;column-gap:1.5em;padding:0.25em 0.5em;'

const SUMMARY_ITEM_STYLE = 'white-space:nowrap;'

export const SEARCH_WORD_ROW = 'SV-2'

export const SEARCH_JUMP_TASK_ATTRIBUTE = 'data-search-task'

export const SEARCH_JUMP_COMMENT_BOX_ATTRIBUTE = 'data-search-comment-box'

export const SEARCH_JUMP_RELATED_ATTRIBUTE = 'data-search-related'

export const SEARCH_JUMP_PROPERTY_ROW_ATTRIBUTE = 'data-search-property-row-to-open'

export const TABLE_BOX_ATTRIBUTE = 'data-table-box'

export const FIX_TABLE_ROLES = { proposals: 'Delay Fix Proposals', log: 'Delay Fix Log' } as const

const DELAY_FIX_FOOTER_ROLE = 'Delay Fix Footer'

const DELAY_FIX_TELLING_ROLE = 'Delay Fix Telling'

const FIX_LINE_STYLE = 'flex:none;display:flex;flex-wrap:wrap;align-items:center;gap:0.25em 0.5em;padding:0.25em 0.5em;'

export const UID_JOIN = ','

export const FIX_COLUMN_WIDTH_ROWS: { readonly [column: string]: keyof typeof NOT_STORED_SEARCH_WINDOW_SIZES } = {
  'FM-4': 'S-481',
  'FM-5': 'S-478',
}

export const COLUMN_ATTRIBUTE = 'data-column'

export const SHOWN_ALL_ATTRIBUTE = 'data-search-shown-all'

export const VISIBILITY_COLUMNS: readonly string[] = ['SQ-10', 'DT-8', 'RQ-1']

export const NO_BORDER_ATTRIBUTE = 'data-no-border'

// Trap: PAINT is read at a call, never at load; dom-screen-surface.ts imports this file, so it is not set yet then.
/** @purity pure */
export function windowStyle(): string {
  return (
    'box-sizing:border-box;display:flex;flex-direction:column;overflow:hidden;pointer-events:auto;' +
    `background:${PAINT.ground};color:${PAINT.ink};box-shadow:0 0.5em 1.5em ${PAINT.shadow};`
  )
}

const WORD_FIELD_STYLE = 'flex:none;box-sizing:border-box;width:100%;'
const WORD_BESIDE_TOOLS_STYLE = 'flex:1 1 0;min-width:0;'

export const TABLE_BOX_STYLE = 'flex:1;overflow:auto;'

export const TABLE_STYLE = 'border-collapse:collapse;table-layout:fixed;'

export const HEADING_WORD_STYLE = 'flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;'

export const HEADING_LINE_STYLE = 'display:flex;align-items:center;'

const GLYPH_STYLE = 'display:inline-block;width:1em;height:1em;vertical-align:-0.125em;margin-right:0.25em;'

export const CELL_PADDING_EM = 0.25

/** @purity pure */
export function cellStyle(): string {
  return `border:${CELL_RULE_PX}px solid ${PAINT.rule};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:0 ${CELL_PADDING_EM}em;`
}

// Spec: IMPS-2060
// Why: no cell is fixed by the host; the panes are (tablePaneStyle), so a scroll re-places no single cell.
/** @purity pure */
export function headerCellStyle(isBordered: boolean): string {
  const clear = isBordered ? `padding-right:calc(${CELL_PADDING_EM}em + ${NOT_STORED_SEARCH_WINDOW_SIZES['S-465']}px);` : ''
  return `${cellStyle()}${clear}font-weight:normal;background:${PAINT.panel};cursor:pointer;`
}

export const TABLE_PANE_ATTRIBUTE = 'data-table-pane'

export const UNPINNED_TABLE_ATTRIBUTE = 'data-table-unpinned'

export const ROW_AT_ATTRIBUTE = 'data-row-at'

// Spec: IMPS-2060
// Why: the corner is the fixed-column part of the heading pane, so it stays at the top and at the left.
export const TABLE_PANES = {
  heading: 'heading',
  corner: 'corner',
  headingRest: 'headingRest',
  rows: 'rows',
  fixedRows: 'fixedRows',
  restRows: 'restRows',
} as const

export type TablePane = (typeof TABLE_PANES)[keyof typeof TABLE_PANES]

// Spec: IMPS-2060, SV-6, RO-7, RW-10
// Why: the heading pane stands over the rows pane and the fixed-column panes over the rest, front to back.
/** @purity pure */
export function tablePaneStyle(pane: TablePane, widthPx: number, heightPx: number): string {
  switch (pane) {
    case 'heading':
      return `position:sticky;top:0;z-index:3;display:flex;width:max-content;background:${PAINT.panel};`
    case 'corner':
      return `position:sticky;left:0;z-index:1;flex:none;width:${widthPx}px;background:${PAINT.panel};`
    case 'headingRest':
      return `flex:none;width:${widthPx}px;`
    case 'rows':
      return `position:relative;display:flex;width:max-content;height:${heightPx}px;`
    case 'fixedRows':
      return `position:sticky;left:0;z-index:1;flex:none;width:${widthPx}px;height:100%;background:${PAINT.ground};`
    case 'restRows':
      return `position:relative;flex:none;width:${widthPx}px;height:100%;`
  }
}

export const FIXED_COLUMN_ATTRIBUTE = 'data-fixed-column'

export const FILTERED_ATTRIBUTE = 'data-filtered-column'

// Spec: SQ-1, DT-4, SJ-1, S-503
/** @purity pure */
export function jumpCellStyle(): string {
  return `cursor:pointer;color:${PAINT.link};text-decoration:underline;`
}

export interface ColumnSizing {
  readonly floor: number
  readonly measured: ReadonlyMap<string, number>
}

// Spec: SQ-5, DT-1, RW-4, FR-133
// Trap: innerHTML only for statusGlyphSvg's markup, which carries numbers and row ids, never a document's text.
/** @purity non-pure */
export function glyphElement(host: Document, glyph: SearchRowView['glyph']): HTMLElement {
  const box = made(host, 'span', GLYPH_STYLE)
  box.setAttribute('aria-hidden', 'true')
  if (glyph !== null) box.innerHTML = statusGlyphSvg(glyph)
  return box
}

type SizeRatio = { readonly width: number; readonly height: number }

// Spec: SV-9, SV-12, SV-13
/** @purity pure */
export function searchWindowBoxOf(view: TableWindowView, defaultRatio: SizeRatio): ScreenRect {
  return windowBoxOf(view.shown, searchWindowPlaceOf(view, defaultRatio), view.canvas, entranceOuterHeightPx())
}

/** @purity pure */
export function searchWindowPlaceOf(view: TableWindowView, defaultRatio: SizeRatio): ScreenRect {
  const canvas = view.canvas
  const size = { width: canvas.width * defaultRatio.width, height: canvas.height * defaultRatio.height }
  const defaultBox = { x: canvas.x, y: canvas.y + canvas.height - size.height, ...size }
  return windowNormalBoxOf(view, defaultBox, canvas)
}

// Spec: SV-16, T-333
// Trap: a step is a key's place in sizes; sizes not written in table T-333's order pick the wrong size.
/** @purity pure */
export function searchWindowFontPxOf(textSizeStep: number, sizes: { readonly [row: string]: number }): number {
  const fontPx = Object.values(sizes)[textSizeStep]
  if (fontPx === undefined) throw new RangeError(`table T-333 holds no step ${textSizeStep}`)
  return fontPx
}

// Spec: SV-2, SV-16
/** @purity non-pure */
export function wordFieldElement(host: Document, word: string, fontPx: number): HTMLElement {
  const field = made(host, 'input', WORD_FIELD_STYLE + `font-size:${fontPx}px;`) as HTMLInputElement
  field.setAttribute('type', 'search')
  field.setAttribute(SEARCH_WORD_FIELD_ATTRIBUTE, 'true')
  field.setAttribute(FIELD_ROW_ATTRIBUTE, SEARCH_WORD_ROW)
  field.value = word
  return field
}

// Spec: RW-4
/** @purity non-pure */
function summaryItemElement(host: Document, one: NonNullable<TableWindowView['summary']>[number]): HTMLElement {
  const item = made(host, 'span', SUMMARY_ITEM_STYLE)
  if (one.glyph === undefined) item.textContent = one.text
  else item.replaceChildren(glyphElement(host, one.glyph), one.text)
  return item
}

// Spec: RW-3, RW-4, RO-3
/** @purity non-pure */
function aboveTableElements(host: Document, view: TableWindowView, fontPx: number, anchors: Map<string, HTMLElement>, role: string): readonly HTMLElement[] {
  const tools = (view.toolEntries ?? []).map((item) => toolEntry(host, item, { fontPx, anchors, role }))
  const word = wordFieldElement(host, view.word, fontPx)
  if (tools.length > 0) word.setAttribute('style', (word.getAttribute('style') ?? '') + WORD_BESIDE_TOOLS_STYLE)
  const line = made(host, 'div', TOOL_LINE_STYLE)
  line.replaceChildren(...tools, word, ...walkElements(host, view, anchors, role))
  const tabs = fixTabsElements(host, view, { fontPx, anchors, role })
  if (view.diagnosisNotice !== undefined) {
    const notice = made(host, 'div', SUMMARY_LINE_STYLE + `font-size:${fontPx}px;white-space:nowrap;overflow:hidden;`)
    notice.textContent = view.diagnosisNotice
    return [tools.length === 0 ? word : line, notice]
  }
  if (view.summary === undefined || view.summary.length === 0) return [tools.length === 0 ? word : line, ...tabs]
  const summary = made(host, 'div', SUMMARY_LINE_STYLE + `font-size:${fontPx}px;`)
  summary.replaceChildren(...view.summary.map((one) => summaryItemElement(host, one)))
  return [line, ...tabs, summary]
}

// Spec: RW-11, RW-12, IC-154, IC-155, IC-156, IC-157, IC-158, IC-166
// Why: these entries carry words (the count, RW-11), so the word is drawn beside the picture, from its left (RW-12).
/** @purity non-pure */
function wordedEntry(host: Document, item: CommandItem, anchors: Map<string, HTMLElement>, role: string, count?: number): HTMLElement {
  const entry = anchoredEntry(host, item, anchors, role)
  entry.append(count === undefined ? item.label : `${item.label} (${count})`)
  entry.setAttribute('style', (entry.getAttribute('style') ?? '') + 'width:auto;flex:none;padding:0 0.5em;white-space:nowrap;justify-content:flex-start;')
  return entry
}

// Spec: RW-3, IC-168, S-429, S-623
/** @purity non-pure */
function toolEntry(host: Document, item: CommandItem, at: EntryPlace): HTMLElement {
  if (item.isLabelShown !== true) return anchoredEntry(host, item, at.anchors, at.role)
  const entry = wordedEntry(host, item, at.anchors, at.role)
  const weight = item.isLabelBold === true ? `font-weight:${NOT_STORED_RE_DIAGNOSE_WEIGHT['S-623']};` : ''
  entry.setAttribute('style', (entry.getAttribute('style') ?? '') + `font-size:${at.fontPx}px;${weight}`)
  return entry
}

// Spec: RW-11, RW-12, RW-17, RW-20
/** @purity non-pure */
function fixTabsElements(host: Document, view: TableWindowView, at: EntryPlace): readonly HTMLElement[] {
  if (view.tabEntries === undefined) return []
  const tabs = made(host, 'div', FIX_LINE_STYLE + `font-size:${at.fontPx}px;`)
  tabs.replaceChildren(...view.tabEntries.map((item) => wordedEntry(host, item, at.anchors, at.role, view.tabCounts?.[item.icon])))
  const actions = view.fixFooter
  if (!actions) return [tabs]
  const band = part(host, 'div', DELAY_FIX_FOOTER_ROLE, `flex:none;display:flex;flex-direction:column;font-size:${at.fontPx}px;`)
  const divider = made(host, 'span', 'height:1em;border-left:1px solid currentColor;flex:none;')
  divider.setAttribute('aria-hidden', 'true')
  tabs.append(divider)
  if (actions.count !== '') {
    const count = made(host, 'span', 'white-space:nowrap;flex:none;')
    count.textContent = actions.count
    tabs.append(count)
  }
  for (const item of actions.entries) tabs.append(wordedEntry(host, item, at.anchors, at.role))
  band.append(tabs)
  if (actions.telling !== null) {
    const telling = part(host, 'div', DELAY_FIX_TELLING_ROLE, 'white-space:normal;overflow-wrap:anywhere;padding:0 0.5em;')
    telling.textContent = actions.telling
    band.append(telling)
  }
  return [band]
}

// Spec: RW-14, IC-159, IC-160
/** @purity non-pure */
function walkElements(host: Document, view: TableWindowView, anchors: Map<string, HTMLElement>, role: string): readonly HTMLElement[] {
  if (view.walkEntries === undefined) return []
  const counter = made(host, 'span', 'flex:none;white-space:nowrap;padding:0 0.5em;')
  counter.textContent = view.walkCounter ?? ''
  return [...view.walkEntries.map((item) => anchoredEntry(host, item, anchors, role)), counter]
}

// Spec: U-64, U-66, FR-134, FR-151, T-330, T-346
/** @purity non-pure */
export function searchWindowElement(
  host: Document,
  view: TableWindowView,
  placed: { readonly box: ScreenRect; readonly fontPx: number; readonly sizing?: ColumnSizing; readonly rows?: RowsShown; readonly isPinned?: boolean },
  anchors: Map<string, HTMLElement>,
  role: string = SEARCH_WINDOW_ROLE,
): HTMLElement {
  const panel = part(host, 'div', role, boxStyle(placed.box) + windowStyle())
  const entries = { before: view.tableEntries, titled: view.titleEntries }
  const title = windowTitleRowElement(host, view.heading, entries, anchors, role, placed.fontPx)
  if (view.shown === 'minimized') {
    panel.replaceChildren(title)
    return panel
  }
  const menu = view.filterMenu === null ? [] : [searchFilterMenuElement(host, view.filterMenu, placed.fontPx, anchors, placed.box.height)]
  const rows = placed.rows ?? rowsShownAtOpen(view.rows.length, placed.box.height, rowPxGuessOf(placed.fontPx))
  const table = searchTableElement(host, view, placed.fontPx, placed.sizing ?? unmeasuredSizing(placed.fontPx), rows, placed.isPinned)
  panel.replaceChildren(title, ...aboveTableElements(host, view, placed.fontPx, anchors, role), ...menu, table)
  return panel
}

/** @purity semi-pure-mutable */
export function tableBoxIn(window: Element): Element | null {
  return window.querySelector(`[${TABLE_BOX_ATTRIBUTE}]`) ?? window.lastElementChild
}

// Spec: SV-7, IMPS-2061
// Why: read off the drawn window before the redraw writes; the new table box opens where the old one was sent (SV-20),
// so the heading cell stands where it stood.
/** @purity semi-pure-mutable */
export function filterMenuPlaceIn(window: Element | null, column: string): FilterMenuPlace | null {
  const tableBox = window === null ? null : tableBoxIn(window)
  const cell = window?.querySelector(`thead th[${COLUMN_ATTRIBUTE}="${column}"]`) ?? null
  if (window === null || tableBox === null || cell === null || typeof cell.getBoundingClientRect !== 'function') return null
  const frame = window.getBoundingClientRect()
  const shown = tableBox.getBoundingClientRect()
  const heading = cell.getBoundingClientRect()
  return {
    frameLeft: frame.left,
    frameTop: frame.top,
    shownLeft: shown.left,
    shownRight: shown.right,
    shownBottom: shown.bottom,
    headingLeft: heading.left,
    headingBottom: heading.bottom,
    headingWidth: heading.width,
  }
}

// Spec: SV-2
/** @purity non-pure */
export function focusSearchWordIn(panel: HTMLElement): boolean {
  const field = panel.querySelector<HTMLInputElement>(`[${SEARCH_WORD_FIELD_ATTRIBUTE}]`)
  if (field === null) return false
  // Why: no scroll into view: a scroll asks the host to lay the window out at once (IMPS-2061).
  field.focus({ preventScroll: true })
  field.select()
  return true
}

export type PanelDraw = (panel: TableWindowView | null | undefined, isChanged: boolean, anchorsOf: () => Map<string, HTMLElement>) => void

// Spec: IMPS-2059, IMPS-2061
/** @purity semi-pure-mutable */
function tableRowsReadIn(drawnBox: HTMLElement): ReadonlyMap<number, number> {
  const read = new Map<number, number>()
  for (const line of drawnBox.querySelectorAll<HTMLElement>('tbody tr')) {
    const at = Number(line.getAttribute(ROW_AT_ATTRIBUTE))
    read.set(at, Math.max(read.get(at) ?? 0, Math.ceil(line.getBoundingClientRect().height)))
  }
  return read
}

// Why: the three tables of the report window, and no other window's, are the DT and FM columns (T-347, T-374).
/** @purity pure */
export function isReportColumn(column: string): boolean {
  return column.startsWith('DT-') || column.startsWith('FM-')
}

// Spec: SV-20, RW-10, IMPS-691
/** @purity pure */
export function canPinFixedColumns(clientWidthPx: number, fixedWidthPx: number, minRestWidthPx: number): boolean {
  return clientWidthPx - fixedWidthPx >= minRestWidthPx
}

// Spec: SV-20
// Why: null is a table whose pinned columns never let go (the comment boxes, the resources).
/** @purity pure */
export function minRestWidthPxOf(columns: readonly { readonly column: string }[]): number | null {
  if (columns.some((one) => one.column === 'SQ-10')) return NOT_STORED_SEARCH_WINDOW_SIZES['S-467']
  return columns.some((one) => isReportColumn(one.column)) ? NOT_STORED_SEARCH_WINDOW_SIZES['S-476'] : null
}

type PinnedTable = Pick<HeldTable, 'table' | 'sizing'> & { readonly box: HTMLElement }

// Spec: SV-20, RW-10, IMPS-691, IMPS-2061
// Why: a resize of the window redraws no table, so the drawn box itself is watched; its width is read only in the observer's
// call, when the layout is settled, and is kept for a column width. A host with no observer reads it on drawing.
/** @purity non-pure */
function tablePinningWatch(onPinned: (isPinned: boolean) => void) {
  let pinned: PinnedTable | null = null
  let clientWidthPx = 0
  let isColumnBorderHeld = false
  /** @purity non-pure */
  const decide = (): void => {
    const minRestWidthPx = pinned === null ? null : minRestWidthPxOf(pinned.table.columns)
    if (isColumnBorderHeld || pinned === null || minRestWidthPx === null || !clientWidthPx) return
    const { table, sizing } = pinned
    const fixedWidths = table.columns.filter((column) => column.isFixed).map((column) => columnWidthPx(column, sizing))
    onPinned(canPinFixedColumns(clientWidthPx, widthOf(fixedWidths), minRestWidthPx))
  }
  /** @purity non-pure */
  const measure = (): void => {
    if (pinned === null) return
    clientWidthPx = pinned.box.clientWidth
    decide()
  }
  const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure)
  /** @purity non-pure */
  const forget = (): void => {
    observer?.disconnect()
    pinned = null
    clientWidthPx = 0
  }
  return {
    forget,
    /** @purity non-pure */
    watch(next: PinnedTable): void {
      forget()
      if (minRestWidthPxOf(next.table.columns) === null) return
      pinned = next
      if (observer === null) measure()
      else observer.observe(next.box)
    },
    /** @purity non-pure */
    keepWidths(table: DrawnTable, sizing: ColumnSizing): void {
      if (pinned === null) return
      pinned = { ...pinned, table, sizing }
      decide()
    },
    // Spec: SV-18, SV-20
    // Why: a change of pinning builds every drawn row again; a pull back and forth over the limit would do so at each frame.
    /** @purity non-pure */
    noteColumnBorderHeld(isHeld: boolean): void {
      if (isHeld === isColumnBorderHeld) return
      isColumnBorderHeld = isHeld
      decide()
    },
  }
}

// Spec: SV-18, SV-20
// Why: told after the drawing of the release, so the pinning is settled once, on the widths the release left.
/** @purity non-pure */
export function pinningHeldWhile(isHeldNow: (() => boolean) | undefined, painters: readonly { readonly noteColumnBorderHeld: (isHeld: boolean) => void }[]): (draw: () => void) => void {
  return /** @purity non-pure */ (draw) => {
    const isHeld = isHeldNow?.() ?? false
    if (isHeld) for (const painter of painters) painter.noteColumnBorderHeld(true)
    draw()
    if (!isHeld) for (const painter of painters) painter.noteColumnBorderHeld(false)
  }
}

interface KeptPlace {
  readonly isPinned: boolean
  readonly leftPx: number
}

// Spec: SV-20
// Why: a redraw makes a new box; the same table keeps its pinning and the place the person sent it to, another starts at its left.
/** @purity semi-pure-mutable */
function keptPlaceOf(box: HTMLElement | null, held: HeldTable | null, table: DrawnTable): KeptPlace {
  const isSameTable = held !== null && held.table.fixTable === table.fixTable
    && held.table.columns.map((one) => one.column).join() === table.columns.map((one) => one.column).join()
  return box !== null && isSameTable ? { isPinned: isTablePinned(box), leftPx: box.scrollLeft || 0 } : { isPinned: true, leftPx: 0 }
}

// Spec: IMPS-2059, IMPS-2060
/** @purity non-pure */
function heldRowsWritten(host: Document, box: HTMLElement | null, held: HeldTable | null, isKept: boolean): void {
  if (box === null) return
  if (isKept && held !== null) rowsPlaced(box, held.shown)
  else if (held !== null) WINDOW_FOCUS.rowsKeepingFocus(host, box, () => rowsRewritten(host, box, held.table, held.sizing, held.shown))
}

// Spec: SV-20, IMPS-2060
/** @purity non-pure */
function heldPanesPinned(host: Document, box: HTMLElement | null, held: HeldTable | null, isPinned: boolean): void {
  if (box === null || held === null || isPinned === isTablePinned(box)) return
  WINDOW_FOCUS.rowsKeepingFocus(host, box, () => panesWritten(host, box, held, isPinned))
}

// Spec: IMPS-2059, IMPS-2055, RW-19, SV-20
// Why: a scroll tells the shell, so the part under a still pointer is read again at the next paint.
/** @purity non-pure */
export function tableRowsKeeper(host: Document, onRowsMoved: () => void) {
  let rowPxFor = ''
  let box: HTMLElement | null = null
  let held: HeldTable | null = null
  const pinning = tablePinningWatch((isPinned) => heldPanesPinned(host, box, held, isPinned))
  const lines = rowWindowOf({
    /** @purity non-pure */
    write: (shown, isKept) => {
      if (held !== null) held = { ...held, shown }
      heldRowsWritten(host, box, held, isKept)
    },
    keepsRows: true,
    rowsReadIn: tableRowsReadIn,
    /** @purity non-pure */
    abovePxIn: (drawnBox) => drawnBox.querySelector(`[${TABLE_PANE_ATTRIBUTE}="${TABLE_PANES.heading}"]`)?.getBoundingClientRect().height ?? 0,
    unreadViewPx: null,
    onMoved: onRowsMoved,
  })

  return {
    // Spec: IMPS-2059
    // Why: a new box opens at its top; until the first read, the window's box stands for the view.
    /** @purity non-pure */
    shownFor(table: DrawnTable, fontPx: number, boxHeightPx: number): RowsShown {
      const key = `${fontPx}|${table.fixTable ?? ''}`
      const guessPx = key === rowPxFor ? null : rowPxGuessOf(fontPx)
      rowPxFor = key
      return lines.openShown(table.rows.length, boxHeightPx, guessPx)
    },
    /** @purity semi-pure-mutable */
    keptFor: (table: DrawnTable): KeptPlace => keptPlaceOf(box, held, table),
    /** @purity non-pure */
    hold(drawnBox: HTMLElement, table: HeldTable, leftPx = 0): void {
      box = drawnBox
      held = table
      if (leftPx > 0) drawnBox.scrollLeft = leftPx
      pinning.watch({ box: drawnBox, table: table.table, sizing: table.sizing })
      lines.hold(drawnBox, table.table.rows.length, table.shown)
    },
    /** @purity non-pure */
    keepWidths(table: DrawnTable, sizing: ColumnSizing): void {
      if (held !== null) held = { ...held, table, sizing }
      pinning.keepWidths(table, sizing)
    },
    noteColumnBorderHeld: pinning.noteColumnBorderHeld,
    reveal: lines.reveal,
    /** @purity semi-pure-mutable */
    listed: (): ListedRows | null => (held === null ? null : listedRowsOf(held.table)),
    /** @purity non-pure */
    forget(): void {
      pinning.forget()
      box = null
      held = null
      rowPxFor = ''
      lines.forget()
    },
  }
}

// Spec: SV-18, RW-9, S-425
// Why: measured on opening, on a step (IC-127) or a language change, never per frame (JDG-1810).
/** @purity non-pure */
function tableSizingKeeper(host: Document, layer: Element) {
  let measuredFor = ''
  let measured: ReadonlyMap<string, number> | null = null
  let floorDrawn = 0
  return {
    /** @purity non-pure */
    sizingOf(panel: TableWindowView, fontPx: number): ColumnSizing {
      const key = JSON.stringify([fontPx, panel.dateWidthSample?.dateNote, panel.columns.map((column) => [column.column, column.heading])])
      if (panel.shown !== 'minimized' && (measured === null || key !== measuredFor)) {
        measuredFor = key
        measured = measureDefaultColumnWidths(host, layer, panel, fontPx)
      }
      floorDrawn = measuredWidthFloor(fontPx)
      return { floor: floorDrawn, measured: measured ?? new Map() }
    },
    /** @purity semi-pure-mutable */
    floorDrawn: (): number => floorDrawn,
    /** @purity non-pure */
    forget(): void {
      measured = null
    },
  }
}

interface PanelKeepers {
  readonly rows: TableRowsKeeper
  readonly filterLines: ReturnType<typeof filterLinesKeeper>
  readonly keepFilterSearch: ReturnType<typeof filterSearchKeeper>
  readonly anchors: Map<string, HTMLElement>
  readonly role: string
}

// Spec: IMPS-2059, IMPS-2061
// Why: the filter's place is read from the window still drawn, before any write (IMPS-2061).
/** @purity non-pure */
function drawnAnew(host: Document, layer: HTMLElement, panel: TableWindowView, placed: { readonly box: ScreenRect; readonly fontPx: number; readonly sizing: ColumnSizing }, keepers: PanelKeepers): void {
  const menuPlace = panel.filterMenu === null ? null : filterMenuPlaceIn(layer.firstElementChild as HTMLElement | null, panel.filterMenu.column)
  const shown = keepers.rows.shownFor(panel, placed.fontPx, placed.box.height)
  const kept = keepers.rows.keptFor(panel)
  const drawn = searchWindowElement(host, panel, { ...placed, rows: shown, isPinned: kept.isPinned }, keepers.anchors, keepers.role)
  keepers.filterLines.hold(drawn, panel.filterMenu, placed.fontPx)
  placeDrawnPanel(layer, drawn, panel, keepers.keepFilterSearch, menuPlace)
  const tableBox = panel.shown === 'minimized' ? null : drawn.querySelector<HTMLElement>(`[${TABLE_BOX_ATTRIBUTE}]`)
  if (tableBox === null) return keepers.rows.forget()
  keepers.rows.hold(tableBox, { table: panel, fontPx: placed.fontPx, sizing: placed.sizing, shown }, kept.leftPx)
}

// Spec: FR-151, SV-5, SV-9, SV-16, SV-18, IF-9
// Trap: the table alone when nothing else moved; a rebuilt word field loses the caret and the typed word.
/** @purity non-pure */
export function searchWindowPainter(host: Document, layer: HTMLElement, onWordTyped: () => void, identity = SEARCH_WINDOW_IDENTITY, onRowsMoved: () => void = () => undefined, isEnterTaken = (): boolean => false) {
  let frameDrawn = ''
  let tableDrawn = ''
  let placed: PlacedWindow | null = null
  const rows = tableRowsKeeper(host, onRowsMoved)
  const filterLines = filterLinesKeeper(host, (list, writeLines) => WINDOW_FOCUS.rowsKeepingFocus(host, list, writeLines))
  const typedWord = typedWordWatch(layer, onWordTyped)
  const keepFilterSearch = filterSearchKeeper(layer, filterLines.narrow)
  const textEntry = WINDOW_FOCUS.textEntryKeeper(host, layer)
  const filterChanges = filterChangeWatch(layer, onWordTyped, identity.visibilityColumn, () => rows.listed(), { host, isEnterTaken })
  const sizes = tableSizingKeeper(host, layer)

  /** @purity non-pure */
  const draw: PanelDraw = (panel, isChanged, anchorsOf) => void (isChanged && WINDOW_FOCUS.drawnKeepingFocus(host, layer, () => drawPanel(panel, anchorsOf)))

  /** @purity non-pure */
  function drawPanel(panel: TableWindowView | null | undefined, anchorsOf: () => Map<string, HTMLElement>): void {
    placed = panel === null || panel === undefined ? null : panelPlacedOf(panel, identity.window)
    if (panel === null || panel === undefined || placed === null) {
      frameDrawn = ''
      for (const keeper of [sizes, rows, filterLines]) keeper.forget()
      layer.replaceChildren()
      return
    }
    const fontPx = searchWindowFontPxOf(panel.textSizeStep, NOT_STORED_SEARCH_WINDOW_FONT_SIZES)
    const sizing = sizes.sizingOf(panel, fontPx)
    // Why: not the word: only typing changes it, and the typed field already holds it.
    const frameKey = JSON.stringify({ ...panel, rows: [], columns: [], at: null, size: null, canvas: null, word: null, rowRevealed: null })
    const tableKey = tableKeyOf(panel, fontPx, [...sizing.measured])
    const drawnPanel = layer.firstElementChild as HTMLElement | null
    const isTableKept = tableKey === tableDrawn
    tableDrawn = tableKey
    if (frameKey === frameDrawn && panel.shown !== 'minimized' && drawnPanel !== null) {
      redrawInPlace(host, drawnPanel, panel, placed.box, { fontPx, sizing, isKept: isTableKept, rows })
      return
    }
    frameDrawn = frameKey
    drawnAnew(host, layer, panel, { box: placed.box, fontPx, sizing }, { rows, filterLines, keepFilterSearch, anchors: anchorsOf(), role: identity.role })
  }

  return {
    draw: drawnWithRowRevealed(drawnUnlessHeld(draw, filterChanges.isDrawHeld, filterChanges.closeDate), rows.reveal),
    takeWord: typedWord.takeTypedWord,
    noteColumnBorderHeld: rows.noteColumnBorderHeld,
    ...filterChanges,
    answerAt: (asked: PointAsked): ScreenPart | null =>
      withPressedWindowFilter(tableWindowPartAt(layer.firstElementChild, placed, asked, identity.role, sizes.floorDrawn()), asked.first, layer, filterLines.listed),
    focusWord: (): boolean => focusSearchWordIn(layer),
    noteTextEntryFocus: textEntry.noteTextEntryFocus,
    takeBackTextEntry: (): boolean => filterChanges.takeBackDate() || textEntry.takeBackTextEntry(),
  }
}
