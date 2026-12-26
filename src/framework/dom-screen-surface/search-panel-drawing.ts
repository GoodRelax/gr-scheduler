// File: DomScreenSurface: the three table windows (Search Window, Delay Diagnosis Report, Resource List): title row, word field, table and the report's fix rows.
// @unit      UF-182  (docs/spec/05-07-design.md, table T-075)
// @component DomScreenSurface, layer Framework (table T-062)
// @purity    non-pure

import {
  UNASSIGNED_ROW_KEY,
  statusGlyphSvg,
  windowBoxOf,
  windowNormalBoxOf,
  type CommandItem,
  type ScreenPart,
  type SearchFilterChange,
  type SearchPanelView,
  type VisibilityKey,
  type WindowName,
} from '../../adapter/screen-renderer/screen-renderer'
import type { ScreenRect } from '../../entity/layout-engine/screen-regions/screen-regions'
import {
  NOT_STORED_RE_DIAGNOSE_WEIGHT,
  NOT_STORED_SEARCH_PANEL_FONT_SIZES,
  NOT_STORED_SEARCH_PANEL_SIZES,
  PAINT,
  SEARCH_COLUMN_WIDTH_ROWS,
  anchoredEntry,
  boxStyle,
  commandEntry,
  entranceOuterHeightPx,
  entranceOuterWidthPx,
  made,
  part,
} from './dom-screen-surface'
import {
  windowFocusOf,
  windowPartAt,
  windowPartOf,
  windowTitleRowElement,
  type PlacedWindow,
  type PointAsked,
} from './window-frame-drawing'
import { CELL_RULE_PX, rowPxGuessOf, rowWindowOf, rowsShownAtOpen, type RowsShown } from './table-row-window'
import {
  ENTRY_ICON_ATTRIBUTE,
  FILTER_ENTRY,
  SEARCH_FILTER_BOUND_ATTRIBUTE,
  SEARCH_FILTER_COLUMN_ATTRIBUTE,
  SEARCH_FILTER_SEARCH_ATTRIBUTE,
  SEARCH_FILTER_VALUE_ATTRIBUTE,
  filterColumnAbove,
  filterLinesKeeper,
  filterMenuPlacedAfterDraw,
  filterSearchKeeper,
  searchFilterMenuElement,
  withPressedWindowFilter,
  type FilterMenuPlace,
} from './table-filter-menu-drawing'
import { FIELD_ROW_ATTRIBUTE } from './field-editing'
import {
  DELAY_FIX_KEY_ATTRIBUTE,
  DELAY_FIX_PART_ATTRIBUTE,
  FIX_CHECK_COLUMN,
  fixControlOf,
  fixPickOf,
  refuseTick,
  unchosenListOfTick,
  type FixCell,
  type ReportView,
} from './delay-fix-cells-drawing'

export { searchFilterMenuElement }

type SearchColumnView = SearchPanelView['columns'][number]

type SearchRowView = SearchPanelView['rows'][number]

export interface DrawnRow {
  readonly cells: readonly string[]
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

export type TableWindowView = Omit<SearchPanelView, 'table' | 'rows'> & {
  readonly rows: readonly DrawnRow[]
  readonly chosenAt?: number
  readonly toolEntries?: readonly CommandItem[]
  readonly summary?: readonly { readonly text: string; readonly glyph?: SearchRowView['glyph'] }[]
  readonly tabEntries?: readonly CommandItem[]
  readonly tabCounts?: { readonly [entry: string]: number }
  readonly walkEntries?: readonly CommandItem[]
  readonly walkCounter?: string
  readonly fixFooter?: FixFooter | null
  readonly fixTable?: 'proposals' | 'log' | null
  readonly rowRevealed?: { readonly at: number; readonly count: number } | null
}

export interface TableWindowIdentity {
  readonly window: WindowName
  readonly role: string
  readonly visibilityColumn: string
}

export type DrawnTable = Pick<TableWindowView, 'columns' | 'rows' | 'jumpAt' | 'glyphAt' | 'showAt' | 'showHeading' | 'chosenAt' | 'fixTable'>

const SEARCH_PANEL_ROLE = 'Search Window'

const SEARCH_PANEL_IDENTITY: TableWindowIdentity = { window: 'searchPanel', role: SEARCH_PANEL_ROLE, visibilityColumn: 'SQ-10' }

const TOOL_LINE_STYLE = 'display:flex;align-items:center;flex:none;'

const SUMMARY_LINE_STYLE = 'flex:none;display:flex;flex-wrap:wrap;column-gap:1.5em;padding:0.25em 0.5em;'

const SUMMARY_ITEM_STYLE = 'white-space:nowrap;'

export const SEARCH_WORD_FIELD_ATTRIBUTE = 'data-search-word'

export const SEARCH_WORD_ROW = 'SV-2'

export const SEARCH_JUMP_TASK_ATTRIBUTE = 'data-search-task'

export const SEARCH_JUMP_COMMENT_BOX_ATTRIBUTE = 'data-search-comment-box'

const SEARCH_JUMP_RELATED_ATTRIBUTE = 'data-search-related'

const SEARCH_JUMP_OPEN_FIELD_ATTRIBUTE = 'data-search-open-field'

const TABLE_BOX_ATTRIBUTE = 'data-table-box'

const FIX_TABLE_ROLES = { proposals: 'Delay Fix Proposals', log: 'Delay Fix Log' } as const

const DELAY_FIX_FOOTER_ROLE = 'Delay Fix Footer'

const DELAY_FIX_NOTICE_ROLE = 'Delay Fix Notice'

// Why: the entries line wraps between items as RW-4's summary does; the RW-17 notice takes its own line under it (RW-12).
const FIX_FOOTER_STYLE = 'flex:none;display:flex;flex-direction:column;row-gap:0.25em;padding:0.25em 0.5em;'

const FIX_FOOTER_LINE_STYLE = 'display:flex;flex-wrap:wrap;align-items:center;column-gap:0.5em;row-gap:0.25em;'

const FIX_LINE_STYLE = 'flex:none;display:flex;align-items:center;column-gap:0.5em;padding:0.25em 0.5em;'

const UID_JOIN = ','

const FIX_COLUMN_WIDTH_ROWS: { readonly [column: string]: keyof typeof NOT_STORED_SEARCH_PANEL_SIZES } = {
  'FM-4': 'S-481',
  'FM-5': 'S-478',
}

const COLUMN_ATTRIBUTE = 'data-column'

const VISIBILITY_KEY_ATTRIBUTE = 'data-visibility-key'

const SHOWN_ALL_ATTRIBUTE = 'data-search-shown-all'

const VISIBILITY_COLUMNS: readonly string[] = ['SQ-10', 'DT-8', 'RQ-1']

const NO_BORDER_ATTRIBUTE = 'data-no-border'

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

const TABLE_BOX_STYLE = 'flex:1;overflow:auto;'

const TABLE_STYLE = 'border-collapse:collapse;table-layout:fixed;'

const HEADING_WORD_STYLE = 'flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;'

const HEADING_LINE_STYLE = 'display:flex;align-items:center;'

const GLYPH_STYLE = 'display:inline-block;width:1em;height:1em;vertical-align:-0.125em;margin-right:0.25em;'

const CELL_PADDING_EM = 0.25

/** @purity pure */
function cellStyle(): string {
  return `border:${CELL_RULE_PX}px solid ${PAINT.rule};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:0 ${CELL_PADDING_EM}em;`
}

// Spec: IMPS-2060
// Why: no cell is fixed by the host; the panes are (tablePaneStyle), so a scroll re-places no single cell.
/** @purity pure */
function headerCellStyle(isBordered: boolean): string {
  const clear = isBordered ? `padding-right:calc(${CELL_PADDING_EM}em + ${NOT_STORED_SEARCH_PANEL_SIZES['S-465']}px);` : ''
  return `${cellStyle()}${clear}font-weight:normal;background:${PAINT.panel};cursor:pointer;`
}

const TABLE_PANE_ATTRIBUTE = 'data-table-pane'

const ROW_AT_ATTRIBUTE = 'data-row-at'

// Spec: IMPS-2060
// Why: the corner is the fixed-column part of the heading pane, so it stays at the top and at the left.
const TABLE_PANES = {
  heading: 'heading',
  corner: 'corner',
  headingRest: 'headingRest',
  rows: 'rows',
  fixedRows: 'fixedRows',
  restRows: 'restRows',
} as const

type TablePane = (typeof TABLE_PANES)[keyof typeof TABLE_PANES]

// Spec: IMPS-2060, SV-6, RO-7, RW-10
// Why: the heading pane stands over the rows pane and the fixed-column panes over the rest, front to back.
/** @purity pure */
function tablePaneStyle(pane: TablePane, widthPx: number, heightPx: number): string {
  switch (pane) {
    case 'heading':
      return `position:sticky;top:0;z-index:2;display:flex;width:max-content;background:${PAINT.panel};`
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

const FIXED_COLUMN_ATTRIBUTE = 'data-fixed-column'

const FILTERED_ATTRIBUTE = 'data-filtered-column'

// Spec: SQ-1, DT-4, SJ-1, S-503
/** @purity pure */
function jumpCellStyle(): string {
  return `cursor:pointer;color:${PAINT.link};text-decoration:underline;`
}

type SearchJumpCell = NonNullable<ScreenPart['searchJumpTarget']>

export interface ColumnSizing {
  readonly floor: number
  readonly measured: ReadonlyMap<string, number>
}

// Spec: S-425, SV-18, IC-122, SV-7, S-465, IMPS-690
/** @purity pure */
export function measuredWidthFloor(fontPx: number): number {
  return Math.ceil(entranceOuterWidthPx() + CELL_PADDING_EM * 2 * fontPx + NOT_STORED_SEARCH_PANEL_SIZES['S-465'] + CELL_RULE_PX)
}

/** @purity pure */
export function unmeasuredSizing(fontPx: number): ColumnSizing {
  return { floor: measuredWidthFloor(fontPx), measured: new Map() }
}

// Spec: IMPS-687
/** @purity pure */
function tableRowWidthPx(column: SearchColumnView): number {
  const row = SEARCH_COLUMN_WIDTH_ROWS[column.column] ?? FIX_COLUMN_WIDTH_ROWS[column.column]
  if (row === undefined) throw new RangeError(`table T-206 holds no default width for column ${column.column}`)
  return NOT_STORED_SEARCH_PANEL_SIZES[row]
}

// Spec: SV-18, RW-9, S-425, S-496
// Why: the Visibility column keeps its fixed S-496 and has no border to pull, so the floor is not laid on it.
/** @purity pure */
export function columnWidthPx(column: SearchColumnView, sizing: ColumnSizing): number {
  if (VISIBILITY_COLUMNS.includes(column.column)) return column.width ?? tableRowWidthPx(column)
  const byDefault = column.widthSamples === null ? tableRowWidthPx(column) : (sizing.measured.get(column.column) ?? sizing.floor)
  return Math.max(column.width ?? byDefault, sizing.floor)
}

const MEASURE_BOX_STYLE = 'position:fixed;left:0;top:0;width:max-content;visibility:hidden;pointer-events:none;'

const MEASURE_TABLE_STYLE = 'border-collapse:collapse;table-layout:auto;'

// Spec: SV-18, RW-9, SV-17, IMPS-2063
// Why: one line for each different text; equal texts lay out equally wide, so the set of texts is what counts.
/** @purity non-pure */
function measureTableElement(host: Document, column: SearchColumnView, hasGlyph: boolean, fontPx: number): HTMLElement {
  const table = made(host, 'table', MEASURE_TABLE_STYLE + `font-size:${fontPx}px;`)
  const head = made(host, 'tr', '')
  head.replaceChildren(headerCellElement(host, column, null, unmeasuredSizing(fontPx)))
  const lines = [...new Set(column.widthSamples ?? [])].map(/** @purity non-pure */ (text) => {
    const line = made(host, 'tr', '')
    const cell = made(host, 'td', cellStyle())
    if (hasGlyph) cell.replaceChildren(glyphElement(host, null), text)
    else cell.textContent = text
    line.append(cell)
    return line
  })
  table.replaceChildren(head, ...lines)
  return table
}

// Spec: SV-18, RW-9
// Trap: a host with no layout reads 0; such a width is dropped, and the column falls back to the floor.
/** @purity non-pure */
function measureDefaultColumnWidths(host: Document, layer: Element, table: DrawnTable, fontPx: number): ReadonlyMap<string, number> {
  const measured = table.columns.flatMap((column, at) => (column.widthSamples === null ? [] : [{ column, at }]))
  if (measured.length === 0) return new Map()
  const box = made(host, 'div', MEASURE_BOX_STYLE)
  const sheets = measured.map(({ column, at }) => measureTableElement(host, column, at === table.glyphAt, fontPx))
  box.replaceChildren(...sheets)
  layer.append(box)
  const widths = measured.flatMap(/** @purity semi-pure-mutable */ ({ column }, at) => {
    const heading = sheets[at]?.querySelector('th') ?? null
    const width = heading === null || typeof heading.getBoundingClientRect !== 'function' ? 0 : heading.getBoundingClientRect().width
    return width > 0 ? [[column.column, Math.ceil(width)] as const] : []
  })
  box.remove()
  return new Map(widths)
}

// Spec: SQ-5, DT-1, RW-4, FR-133
// Trap: innerHTML only for statusGlyphSvg's markup, which carries numbers and row ids, never a document's text.
/** @purity non-pure */
function glyphElement(host: Document, glyph: SearchRowView['glyph']): HTMLElement {
  const box = made(host, 'span', GLYPH_STYLE)
  box.setAttribute('aria-hidden', 'true')
  if (glyph !== null) box.innerHTML = statusGlyphSvg(glyph)
  return box
}

type SizeRatio = { readonly width: number; readonly height: number }

// Spec: SV-9, SV-12, SV-13
/** @purity pure */
export function searchPanelBoxOf(view: TableWindowView, defaultRatio: SizeRatio): ScreenRect {
  return windowBoxOf(view.shown, searchPanelPlaceOf(view, defaultRatio), view.canvas, entranceOuterHeightPx())
}

/** @purity pure */
function searchPanelPlaceOf(view: TableWindowView, defaultRatio: SizeRatio): ScreenRect {
  const canvas = view.canvas
  const size = { width: canvas.width * defaultRatio.width, height: canvas.height * defaultRatio.height }
  const defaultBox = { x: canvas.x, y: canvas.y + canvas.height - size.height, ...size }
  return windowNormalBoxOf(view, defaultBox, canvas)
}

// Spec: SJ-1
/** @purity semi-pure-mutable */
function searchJumpFrom(start: Element, layer: Element): SearchJumpCell | null {
  for (let node: Element | null = start; node !== null && node !== layer; node = node.parentElement) {
    const task = node.getAttribute(SEARCH_JUMP_TASK_ATTRIBUTE)
    if (task !== null) return { kind: 'task', taskUid: Number(task), ...fixLandingFrom(node) }
    const box = node.getAttribute(SEARCH_JUMP_COMMENT_BOX_ATTRIBUTE)
    if (box !== null) return { kind: 'commentBox', commentBoxId: box }
  }
  return null
}

/** @purity semi-pure-mutable */
function fixLandingFrom(node: Element): { readonly relatedTaskUids?: readonly number[]; readonly openField?: string } {
  const related = node.getAttribute(SEARCH_JUMP_RELATED_ATTRIBUTE)
  const field = node.getAttribute(SEARCH_JUMP_OPEN_FIELD_ATTRIBUTE)
  return {
    ...(related === null || related === '' ? {} : { relatedTaskUids: related.split(UID_JOIN).map(Number) }),
    ...(field === null ? {} : { openField: field }),
  }
}

// Spec: SV-16, T-333
// Trap: a step is a key's place in sizes; sizes not written in table T-333's order pick the wrong size.
/** @purity pure */
export function searchPanelFontPxOf(textSizeStep: number, sizes: { readonly [row: string]: number }): number {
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

// Spec: SV-7, S-183, S-146
/** @purity pure */
function filteredHeadingStyle(): string {
  return `background:${PAINT.filteredHeading};color:${PAINT.ground};`
}

/** @purity pure */
function filteredEntryStyle(): string {
  return `background:transparent;color:${PAINT.ground};border-color:${PAINT.ground};`
}

// Spec: SV-7, SV-18, FR-106, IMPS-1635, IMPS-1636
/** @purity non-pure */
function headerCellElement(
  host: Document,
  column: SearchColumnView,
  showHeading: SearchPanelView['showHeading'] | null,
  sizing: ColumnSizing,
): HTMLElement {
  const isBordered = showHeading === null
  const cell = made(host, 'th', headerCellStyle(isBordered) + (column.isFiltered ? filteredHeadingStyle() : ''))
  cell.setAttribute(COLUMN_ATTRIBUTE, column.column)
  cell.setAttribute('data-width', String(columnWidthPx(column, sizing)))
  if (column.isFixed) cell.setAttribute(FIXED_COLUMN_ATTRIBUTE, 'true')
  if (column.isFiltered) cell.setAttribute(FILTERED_ATTRIBUTE, 'true')
  const line = made(host, 'div', HEADING_LINE_STYLE)
  const filter = commandEntry(host, column.filterEntry)
  if (column.isFiltered) filter.setAttribute('style', (filter.getAttribute('style') ?? '') + filteredEntryStyle())
  filter.setAttribute(SEARCH_FILTER_COLUMN_ATTRIBUTE, column.column)
  if (showHeading !== null && VISIBILITY_COLUMNS.includes(column.column)) {
    cell.setAttribute(NO_BORDER_ATTRIBUTE, 'true')
    cell.setAttribute('title', column.heading)
    line.replaceChildren(shownBoxElement(host, showHeading))
    cell.replaceChildren(line)
    return cell
  }
  const heading = made(host, 'span', HEADING_WORD_STYLE)
  heading.textContent = column.heading
  // Why: FM-1 keeps its word beside the box and its border, so the column name stays readable (T-374).
  line.replaceChildren(...(showHeading === null ? [heading, filter] : [shownBoxElement(host, showHeading), heading]))
  cell.replaceChildren(line)
  return cell
}

// Spec: SQ-10
// Why: checked while any row of the table is checked, listed or not (JDG-2826); never half.
/** @purity non-pure */
function shownBoxElement(host: Document, showHeading: SearchPanelView['showHeading'] | undefined): HTMLInputElement {
  const box = made(host, 'input', 'margin:0;flex:none;') as HTMLInputElement
  box.setAttribute('type', 'checkbox')
  box.setAttribute(SHOWN_ALL_ATTRIBUTE, 'true')
  box.checked = showHeading === 'checked'
  return box
}

// Spec: SQ-10, DT-8, RQ-1
/** @purity non-pure */
function shownRowBox(host: Document, key: VisibilityKey, isShown: boolean): HTMLInputElement {
  const box = made(host, 'input', 'margin:0;') as HTMLInputElement
  box.setAttribute('type', 'checkbox')
  box.setAttribute(VISIBILITY_KEY_ATTRIBUTE, String(key))
  box.checked = isShown
  if (isShown) box.setAttribute('checked', '')
  return box
}

// Spec: SJ-1, RW-13
/** @purity non-pure */
function markJumpCell(cell: HTMLElement, target: Extract<NonNullable<DrawnRow['target']>, { readonly kind: 'task' }>): void {
  cell.setAttribute(SEARCH_JUMP_TASK_ATTRIBUTE, String(target.taskUid))
  if ((target.relatedTaskUids ?? []).length > 0) cell.setAttribute(SEARCH_JUMP_RELATED_ATTRIBUTE, (target.relatedTaskUids ?? []).join(UID_JOIN))
  if (typeof target.openField === 'string') cell.setAttribute(SEARCH_JUMP_OPEN_FIELD_ATTRIBUTE, target.openField)
}

// Spec: SJ-1, SV-17, SQ-1, SQ-5, DT-1, DT-4, IMPS-2059, IMPS-2060
// Why: a row is two lines, one per pane; once read, both take the taller one's height, so they stand level.
/** @purity non-pure */
function bodyRowElement(host: Document, row: DrawnRow, places: DrawnPlaces, line: RowLine): HTMLElement {
  const isCurrent = row.fix?.isCurrent === true || row.isCurrent === true
  const drawn = made(host, 'tr', '')
  // Why: written as a property, as rowsPlaced writes it, so a row drawn anew and a row placed read the same.
  if (line.heightPx > 0) drawn.style.height = `${line.heightPx}px`
  const key = visibilityKeyOfRow(row)
  drawn.setAttribute(ROW_AT_ATTRIBUTE, String(line.at))
  if (typeof row.key === 'number') drawn.setAttribute('data-uid', String(row.key))
  for (let at = line.from; at < line.to; at += 1) {
    const text = row.cells[at] ?? ''
    const isJump = at === places.jumpAt && row.target !== undefined
    const cell = made(host, 'td', cellStyle() + (isJump ? jumpCellStyle() : '') + (isCurrent ? currentRowFrameOf(at, line.columns.length) : ''))
    fillBodyCell(host, cell, { row, text, at, key, column: line.columns[at]?.column }, places)
    if (line.columns[at]?.isFixed === true) cell.setAttribute(FIXED_COLUMN_ATTRIBUTE, 'true')
    if (isJump && row.target?.kind === 'task') markJumpCell(cell, row.target)
    if (isJump && row.target?.kind === 'commentBox') cell.setAttribute(SEARCH_JUMP_COMMENT_BOX_ATTRIBUTE, row.target.commentBoxId)
    drawn.append(cell)
  }
  return drawn
}

interface RowLine {
  readonly at: number
  readonly from: number
  readonly to: number
  readonly heightPx: number
  readonly columns: readonly SearchColumnView[]
}

// Spec: RW-14, RW-19
// Why: the frame is drawn on the cells, so no frame line stands where the two panes meet.
/** @purity pure */
function currentRowFrameOf(at: number, count: number): string {
  const ink = PAINT.pinned
  const sides = [`inset 0 2px 0 ${ink}`, `inset 0 -2px 0 ${ink}`, ...(at === 0 ? [`inset 2px 0 0 ${ink}`] : []), ...(at === count - 1 ? [`inset -2px 0 0 ${ink}`] : [])]
  return `box-shadow:${sides.join(',')};`
}

// Why: a fix row's own control wins over the Visibility box, so FM-1 shows the fix check (SQ-10, FM-1, FM-8).
/** @purity non-pure */
function fillBodyCell(
  host: Document,
  cell: HTMLElement,
  at: { readonly row: DrawnRow; readonly text: string; readonly at: number; readonly key: VisibilityKey | null; readonly column: string | undefined },
  places: DrawnPlaces,
): void {
  const { row, text, key } = at
  const fixControl = fixControlOf(host, row.fix, at.column)
  if (at.at === places.glyphAt) cell.replaceChildren(glyphElement(host, row.glyph ?? null), text)
  else if (at.at === places.showAt && key !== null && (row.fix ?? null) === null) cell.replaceChildren(shownRowBox(host, key, row.isShown === true))
  else if (at.at === places.chosenAt) cell.replaceChildren(...chosenEntryOf(host, row.chosenEntry))
  else if (fixControl !== null) cell.replaceChildren(fixControl)
  else cell.textContent = text
}

interface DrawnPlaces {
  readonly jumpAt: number
  readonly glyphAt: number | null
  readonly showAt: number | null
  readonly chosenAt: number | null
}

/** @purity pure */
function visibilityKeyOfRow(row: DrawnRow): VisibilityKey | null {
  if (row.key !== undefined) return row.key
  return row.target?.kind === 'task' ? row.target.taskUid : null
}

// Spec: RQ-3, RO-5, IC-67, IC-68
/** @purity non-pure */
function chosenEntryOf(host: Document, entry: CommandItem | null | undefined): readonly HTMLElement[] {
  return entry === null || entry === undefined ? [] : [commandEntry(host, entry)]
}

interface TableShape {
  readonly widths: readonly number[]
  readonly fixedCount: number
  readonly places: DrawnPlaces
}

// Spec: SV-6, RO-7, RW-10, SV-18
/** @purity pure */
function tableShapeOf(view: DrawnTable, sizing: ColumnSizing): TableShape {
  const widths = view.columns.map((column) => columnWidthPx(column, sizing))
  const fixedCount = view.columns.findIndex((column) => !column.isFixed)
  const places = { jumpAt: view.jumpAt ?? 0, glyphAt: view.glyphAt ?? null, showAt: view.showAt ?? null, chosenAt: view.chosenAt ?? null }
  return { widths, fixedCount: fixedCount < 0 ? view.columns.length : fixedCount, places }
}

/** @purity pure */
function widthOf(widths: readonly number[]): number {
  return widths.reduce((sum, one) => sum + one, 0)
}

// Spec: IMPS-2060
// Why: the fixed columns and the rest, each pane with its own table; a side with no column draws no pane.
/** @purity pure */
function paneSpansOf(shape: TableShape, count: number): readonly { readonly isFixed: boolean; readonly from: number; readonly to: number }[] {
  return [
    { isFixed: true, from: 0, to: shape.fixedCount },
    { isFixed: false, from: shape.fixedCount, to: count },
  ].filter((one) => one.to > one.from)
}

// Spec: SV-17, SV-18
/** @purity non-pure */
function paneTableElement(host: Document, widths: readonly number[], fontPx: number, place: string): HTMLElement {
  const table = made(host, 'table', TABLE_STYLE + `width:${widthOf(widths)}px;font-size:${fontPx}px;${place}`)
  const columns = made(host, 'colgroup', '')
  columns.replaceChildren(...widths.map((one) => made(host, 'col', `width:${one}px;`)))
  table.append(columns)
  return table
}

/** @purity pure */
function bodyTablePlace(topPx: number): string {
  return `position:absolute;left:0;top:${topPx}px;`
}

// Spec: IMPS-2059
/** @purity non-pure */
function bodyLinesWritten(host: Document, body: Element, view: DrawnTable, shape: TableShape, span: { readonly from: number; readonly to: number }, shown: RowsShown): void {
  const lines: HTMLElement[] = []
  for (let at = shown.first; at < shown.last; at += 1) {
    const row = view.rows[at]
    if (row !== undefined) lines.push(bodyRowElement(host, row, shape.places, { at, ...span, heightPx: shown.heights[at - shown.first] ?? 0, columns: view.columns }))
  }
  body.replaceChildren(...lines)
}

// Spec: SV-6, SV-16, SV-17, SV-18, T-331, IMPS-2059, IMPS-2060
// Why: the rows pane keeps the height of every row, drawn or not, so the scrollbar measures the whole table.
/** @purity non-pure */
export function searchTableElement(
  host: Document,
  view: DrawnTable,
  fontPx: number,
  sizing: ColumnSizing = unmeasuredSizing(fontPx),
  shown: RowsShown = rowsShownAtOpen(view.rows.length, Number.POSITIVE_INFINITY, rowPxGuessOf(fontPx)),
): HTMLElement {
  const box = view.fixTable === undefined || view.fixTable === null ? made(host, 'div', TABLE_BOX_STYLE) : part(host, 'div', FIX_TABLE_ROLES[view.fixTable], TABLE_BOX_STYLE)
  box.setAttribute(TABLE_BOX_ATTRIBUTE, 'true')
  const shape = tableShapeOf(view, sizing)
  const spans = paneSpansOf(shape, view.columns.length)
  const heading = tablePane(host, TABLE_PANES.heading, 0, 0)
  heading.replaceChildren(...spans.map(/** @purity non-pure */ (span) => {
    const widths = shape.widths.slice(span.from, span.to)
    const pane = tablePane(host, span.isFixed ? TABLE_PANES.corner : TABLE_PANES.headingRest, widthOf(widths), 0)
    const table = paneTableElement(host, widths, fontPx, 'height:100%;')
    const head = made(host, 'thead', '')
    const headings = made(host, 'tr', '')
    headings.replaceChildren(...view.columns.slice(span.from, span.to).map(/** @purity non-pure */ (column, at) =>
      headerCellElement(host, column, at + span.from === shape.places.showAt ? (view.showHeading ?? 'empty') : null, sizing)))
    head.append(headings)
    table.append(head)
    pane.append(table)
    return pane
  }))
  const rows = tablePane(host, TABLE_PANES.rows, 0, shown.wholePx)
  rows.replaceChildren(...spans.map(/** @purity non-pure */ (span) => {
    const widths = shape.widths.slice(span.from, span.to)
    const pane = tablePane(host, span.isFixed ? TABLE_PANES.fixedRows : TABLE_PANES.restRows, widthOf(widths), 0)
    const table = paneTableElement(host, widths, fontPx, bodyTablePlace(shown.topPx))
    const body = made(host, 'tbody', '')
    bodyLinesWritten(host, body, view, shape, span, shown)
    table.append(body)
    pane.append(table)
    return pane
  }))
  box.replaceChildren(heading, rows)
  return box
}

/** @purity non-pure */
function tablePane(host: Document, pane: TablePane, widthPx: number, heightPx: number): HTMLElement {
  const drawn = made(host, 'div', tablePaneStyle(pane, widthPx, heightPx))
  drawn.setAttribute(TABLE_PANE_ATTRIBUTE, pane)
  return drawn
}

// Spec: IMPS-2059, IMPS-2060
// Why: the scroll and the read heights move only the drawn rows and their place; the heading and the box stay.
/** @purity non-pure */
function rowsRewritten(host: Document, box: Element, view: DrawnTable, sizing: ColumnSizing, shown: RowsShown): void {
  const shape = tableShapeOf(view, sizing)
  const rows = rowsPanePlaced(box, shown)
  for (const span of rows === null ? [] : paneSpansOf(shape, view.columns.length)) {
    const pane = rows?.querySelector(`[${TABLE_PANE_ATTRIBUTE}="${span.isFixed ? TABLE_PANES.fixedRows : TABLE_PANES.restRows}"]`)
    const body = pane?.querySelector('tbody') ?? null
    if (body !== null) bodyLinesWritten(host, body, view, shape, span, shown)
  }
}

// Spec: IMPS-2059
/** @purity non-pure */
function rowsPanePlaced(box: Element, shown: RowsShown): HTMLElement | null {
  const rows = box.querySelector<HTMLElement>(`[${TABLE_PANE_ATTRIBUTE}="${TABLE_PANES.rows}"]`)
  if (rows === null) return null
  rows.style.height = `${shown.wholePx}px`
  for (const table of rows.querySelectorAll<HTMLElement>('table')) table.style.top = `${shown.topPx}px`
  return rows
}

// Spec: IMPS-2059
/** @purity non-pure */
function rowsPlaced(box: Element, shown: RowsShown): void {
  for (const line of rowsPanePlaced(box, shown)?.querySelectorAll<HTMLElement>('tbody tr') ?? []) {
    const readPx = shown.heights[Number(line.getAttribute(ROW_AT_ATTRIBUTE)) - shown.first] ?? 0
    if (readPx > 0 && line.style.height !== `${readPx}px`) line.style.height = `${readPx}px`
  }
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
  entry.setAttribute('style', (entry.getAttribute('style') ?? '') + 'width:auto;padding:0 0.5em;white-space:nowrap;justify-content:flex-start;')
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

// Spec: RW-11
/** @purity non-pure */
function fixTabsElements(host: Document, view: TableWindowView, at: EntryPlace): readonly HTMLElement[] {
  if (view.tabEntries === undefined) return []
  const tabs = made(host, 'div', FIX_LINE_STYLE + `font-size:${at.fontPx}px;`)
  tabs.replaceChildren(...view.tabEntries.map((item) => wordedEntry(host, item, at.anchors, at.role, view.tabCounts?.[item.icon])))
  return [tabs]
}

// Spec: RW-14, IC-159, IC-160
/** @purity non-pure */
function walkElements(host: Document, view: TableWindowView, anchors: Map<string, HTMLElement>, role: string): readonly HTMLElement[] {
  if (view.walkEntries === undefined) return []
  const counter = made(host, 'span', 'flex:none;white-space:nowrap;padding:0 0.5em;')
  counter.textContent = view.walkCounter ?? ''
  return [...view.walkEntries.map((item) => anchoredEntry(host, item, anchors, role)), counter]
}

// Spec: RW-12, RW-17, IC-166, IC-157, IC-158
/** @purity non-pure */
function fixFooterElements(host: Document, footer: FixFooter | null | undefined, at: EntryPlace): readonly HTMLElement[] {
  if (footer === undefined || footer === null) return []
  const band = part(host, 'div', DELAY_FIX_FOOTER_ROLE, FIX_FOOTER_STYLE + `font-size:${at.fontPx}px;`)
  const count = made(host, 'span', 'white-space:nowrap;')
  count.textContent = footer.count
  const line = made(host, 'div', FIX_FOOTER_LINE_STYLE)
  line.replaceChildren(count, ...footer.entries.map((item) => wordedEntry(host, item, at.anchors, at.role)))
  if (footer.notice === null) {
    band.replaceChildren(line)
    return [band]
  }
  const notice = part(host, 'div', DELAY_FIX_NOTICE_ROLE, '')
  notice.textContent = footer.notice
  band.replaceChildren(line, notice)
  return [band]
}

// Spec: U-64, U-66, FR-134, FR-151, T-330, T-346
/** @purity non-pure */
export function searchPanelElement(
  host: Document,
  view: TableWindowView,
  placed: { readonly box: ScreenRect; readonly fontPx: number; readonly sizing?: ColumnSizing; readonly rows?: RowsShown },
  anchors: Map<string, HTMLElement>,
  role: string = SEARCH_PANEL_ROLE,
): HTMLElement {
  const panel = part(host, 'div', role, boxStyle(placed.box) + windowStyle())
  const entries = { before: view.tableEntries, titled: view.titleEntries }
  const title = windowTitleRowElement(host, view.heading, entries, anchors, role, placed.fontPx)
  if (view.shown === 'minimized') {
    panel.replaceChildren(title)
    return panel
  }
  const menu = view.filterMenu === null ? [] : [searchFilterMenuElement(host, view.filterMenu, placed.fontPx, anchors, placed.box.height)]
  // Trap: redrawInPlace finds the table by its data-table-box mark; the fix footer (RW-12) stands under it.
  const rows = placed.rows ?? rowsShownAtOpen(view.rows.length, placed.box.height, rowPxGuessOf(placed.fontPx))
  const table = searchTableElement(host, view, placed.fontPx, placed.sizing ?? unmeasuredSizing(placed.fontPx), rows)
  const footer = fixFooterElements(host, view.fixFooter, { fontPx: placed.fontPx, anchors, role })
  panel.replaceChildren(title, ...aboveTableElements(host, view, placed.fontPx, anchors, role), ...menu, table, ...footer)
  return panel
}

// Spec: RW-12
/** @purity semi-pure-mutable */
export function tableBoxIn(window: Element): Element | null {
  return window.querySelector(`[${TABLE_BOX_ATTRIBUTE}]`) ?? window.lastElementChild
}

// Spec: SV-7, IMPS-2061
// Why: read off the drawn window before the redraw writes; the new table box opens scrolled to its start, so a cell
// that scrolls with the rest stands where it stood plus how far the old box was scrolled.
/** @purity semi-pure-mutable */
export function filterMenuPlaceIn(window: Element | null, column: string): FilterMenuPlace | null {
  const tableBox = window === null ? null : tableBoxIn(window)
  const cell = window?.querySelector(`thead th[${COLUMN_ATTRIBUTE}="${column}"]`) ?? null
  if (window === null || tableBox === null || cell === null || typeof cell.getBoundingClientRect !== 'function') return null
  const frame = window.getBoundingClientRect()
  const shown = tableBox.getBoundingClientRect()
  const heading = cell.getBoundingClientRect()
  const scrolled = cell.hasAttribute(FIXED_COLUMN_ATTRIBUTE) ? 0 : ((tableBox as Partial<HTMLElement>).scrollLeft ?? 0)
  return {
    frameLeft: frame.left,
    frameTop: frame.top,
    shownLeft: shown.left,
    shownRight: shown.right,
    shownBottom: shown.bottom,
    headingLeft: heading.left + scrolled,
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

type PanelDraw = (panel: TableWindowView | null | undefined, isChanged: boolean, anchorsOf: () => Map<string, HTMLElement>) => void

// Spec: RW-19
/** @purity non-pure */
function drawnWithRowRevealed(draw: PanelDraw, reveal: (at: number) => void): PanelDraw {
  let revealedCount: number | null = null
  return /** @purity non-pure */ (panel, isChanged, anchorsOf) => {
    draw(panel, isChanged, anchorsOf)
    const revealed = panel?.rowRevealed ?? null
    if (revealed === null || revealed.count === revealedCount || panel?.shown === 'minimized') return
    revealedCount = revealed.count
    reveal(revealed.at)
  }
}

// Spec: SV-9, SV-12, SV-13
/** @purity pure */
function panelPlacedOf(panel: TableWindowView, window: WindowName): PlacedWindow {
  const ratio = { width: NOT_STORED_SEARCH_PANEL_SIZES['S-421'], height: NOT_STORED_SEARCH_PANEL_SIZES['S-422'] }
  const place = searchPanelPlaceOf(panel, ratio)
  return { window, shown: panel.shown, place, box: searchPanelBoxOf(panel, ratio), range: panel.canvas }
}

// Spec: SV-18
/** @purity semi-pure-mutable */
function shownRightOf(tableBox: Element): number {
  const shown = tableBox.getBoundingClientRect()
  const inner = tableBox as Partial<HTMLElement>
  if (typeof inner.clientWidth !== 'number' || inner.clientWidth <= 0) return shown.right
  return Math.min(shown.right, shown.left + (inner.clientLeft ?? 0) + inner.clientWidth)
}

// Spec: GR-28, SV-18, RW-9, IMPS-689
// Why: on the heading row only, within S-465 of a column's right border; an entrance and GR-24 / GR-25 answer first.
/** @purity semi-pure-mutable */
function columnBorderAt(window: Element, placed: PlacedWindow, asked: PointAsked, widthFloor: number): NonNullable<ScreenPart['windowGrab']> | null {
  const head = window.querySelector('thead')
  const tableBox = tableBoxIn(window)
  if (head === null || tableBox === null || typeof head.getBoundingClientRect !== 'function') return null
  const row = head.getBoundingClientRect()
  if (asked.y < row.top || asked.y > row.bottom) return null
  const reach = NOT_STORED_SEARCH_PANEL_SIZES['S-465']
  const shownRight = shownRightOf(tableBox)
  for (const cell of window.querySelectorAll('thead th')) {
    if (cell.getAttribute(NO_BORDER_ATTRIBUTE) !== null) continue
    const drawn = cell.getBoundingClientRect()
    if (Math.abs(asked.x - drawn.right) > reach || drawn.right > shownRight + reach || asked.x > shownRight) continue
    const column = cell.getAttribute(COLUMN_ATTRIBUTE) ?? ''
    const widthAtPress = Number(cell.getAttribute('data-width'))
    const widthCeiling = Math.max(shownRight - drawn.left, widthFloor)
    return { window: placed.window, region: 'columnBorder', column, widthAtPress, widthFloor, widthCeiling }
  }
  return null
}

// Spec: SV-7, IF-9
/** @purity semi-pure-mutable */
function headingColumnOf(start: Element, window: Element): string | null {
  for (let node: Element | null = start; node !== null && node !== window; node = node.parentElement) {
    if (node.tagName === 'TH') return node.getAttribute(COLUMN_ATTRIBUTE)
  }
  return null
}

// Spec: IF-9, GR-24, GR-25, GR-28, SJ-1, SV-7, T-023d
// Why: the heading word of a column answers as that column's IC-122 (SV-7), below the border band.
/** @purity semi-pure-mutable */
function tableWindowPartAt(
  window: Element | null,
  placed: PlacedWindow | null,
  asked: PointAsked,
  role: string,
  widthFloor: number,
): ScreenPart | null {
  const answer = windowPartAt(window, placed, asked, windowPartOf(role))
  const first = asked.first
  if (window === null || placed === null || answer === null || answer.entry !== null || first === null || !window.contains(first)) return answer
  if (answer.windowGrab !== undefined) return answer
  const border = columnBorderAt(window, placed, asked, widthFloor)
  if (border !== null) return { ...answer, windowGrab: border }
  if (first.getAttribute(SHOWN_ALL_ATTRIBUTE) !== null || first.getAttribute(VISIBILITY_KEY_ATTRIBUTE) !== null) return answer
  const column = headingColumnOf(first, window)
  if (column !== null) return { ...answer, entry: FILTER_ENTRY, searchFilterColumn: column }
  return { ...answer, searchJumpTarget: searchJumpFrom(first, window) }
}

// Spec: SV-5, SV-10, SV-11, SV-18, IMPS-2062
// Why: the same rows in the same order keep the drawn table (widths alone are written); other rows build it again.
/** @purity non-pure */
function redrawInPlace(
  host: Document,
  drawnPanel: HTMLElement,
  panel: DrawnTable,
  box: ScreenRect,
  table: { readonly fontPx: number; readonly sizing: ColumnSizing; readonly isKept: boolean; readonly rows: TableRowsKeeper },
): void {
  drawnPanel.setAttribute('style', boxStyle(box) + windowStyle())
  const drawnTable = tableBoxIn(drawnPanel)
  if (drawnTable === null) return
  if (table.isKept) {
    columnWidthsRewrittenInPlace(drawnTable, panel.columns.map((column) => columnWidthPx(column, table.sizing)))
    table.rows.keepSizing(table.sizing)
    return
  }
  const shown = table.rows.shownFor(panel, table.fontPx, box.height)
  const redrawn = searchTableElement(host, panel, table.fontPx, table.sizing, shown)
  drawnTable.replaceWith(redrawn)
  table.rows.hold(redrawn, { table: panel, fontPx: table.fontPx, sizing: table.sizing, shown })
}

// Spec: SV-18, SV-6, MC-8, IMPS-2060
// Why: a width moves no row; each pane takes the widths of its own columns, and the heading cells keep theirs.
/** @purity non-pure */
function columnWidthsRewrittenInPlace(tableBox: Element, widths: readonly number[]): void {
  const headings = [...tableBox.querySelectorAll('thead th')]
  const changed = widths.flatMap((width, at) => (Number(headings[at]?.getAttribute('data-width')) === width ? [] : [at]))
  if (changed.length === 0 || headings.length !== widths.length) return
  for (const at of changed) headings[at]?.setAttribute('data-width', String(widths[at]))
  const fixedCount = headings.filter((cell) => cell.hasAttribute(FIXED_COLUMN_ATTRIBUTE)).length
  for (const pane of tableBox.querySelectorAll<HTMLElement>(`[${TABLE_PANE_ATTRIBUTE}]`)) {
    const name = pane.getAttribute(TABLE_PANE_ATTRIBUTE)
    if (name === TABLE_PANES.heading || name === TABLE_PANES.rows) continue
    const isFixed = name === TABLE_PANES.corner || name === TABLE_PANES.fixedRows
    const own = isFixed ? widths.slice(0, fixedCount) : widths.slice(fixedCount)
    const table = pane.querySelector<HTMLElement>('table')
    pane.style.width = `${widthOf(own)}px`
    if (table === null) continue
    table.style.width = `${widthOf(own)}px`
    const columns = table.querySelectorAll('col')
    own.forEach(/** @purity non-pure */ (width, at) => columns[at]?.setAttribute('style', `width:${width}px;`))
  }
}

// Spec: SV-7, IF-9
/** @purity semi-pure-mutable */
function filterChangeOf(control: HTMLInputElement | null, layer: Element, visibilityColumn: string, listedOf: () => ListedRows | null): SearchFilterChange | null {
  if (control === null || typeof control.getAttribute !== 'function') return null
  const pick = fixPickOf(control)
  if (pick !== null) return pick
  const shown = shownChangeOf(control, layer, visibilityColumn, listedOf)
  if (shown !== null) return shown
  const column = filterColumnAbove(control.parentElement, layer, false)
  if (column === null) return null
  const value = control.getAttribute(SEARCH_FILTER_VALUE_ATTRIBUTE)
  if (value !== null) return { kind: 'value', column, value, isShown: control.checked }
  const bound = control.getAttribute(SEARCH_FILTER_BOUND_ATTRIBUTE)
  if (bound !== 'since' && bound !== 'until') return null
  return { kind: 'bound', column, bound, day: control.value === '' ? null : control.value }
}

/** @purity pure */
function visibilityKeyFrom(written: string): VisibilityKey {
  return written === UNASSIGNED_ROW_KEY ? UNASSIGNED_ROW_KEY : Number(written)
}

// Spec: SQ-10, DT-8, RQ-1, TV-2, IMPS-2059
// Why: the heading's box names every listed row, so a check leaves the rows not listed; its clear takes every row (SQ-10).
// The listed rows come from the drawn table's rows, drawn or not; the boxes in the window are only the drawn ones.
/** @purity semi-pure-mutable */
function shownChangeOf(control: HTMLInputElement, layer: Element, column: string, listedOf: () => ListedRows | null): SearchFilterChange | null {
  const one = control.getAttribute(VISIBILITY_KEY_ATTRIBUTE)
  if (one !== null) return { kind: 'shown', column, keys: [visibilityKeyFrom(one)], isShown: control.checked }
  if (control.getAttribute(SHOWN_ALL_ATTRIBUTE) === null) return null
  const known = listedOf()
  const listed = known?.keys ?? [...layer.querySelectorAll(`[${VISIBILITY_KEY_ATTRIBUTE}]`)].map((box) => visibilityKeyFrom(box.getAttribute(VISIBILITY_KEY_ATTRIBUTE) ?? ''))
  const fixKeys = known?.fixKeys ?? [...layer.querySelectorAll(`[${DELAY_FIX_PART_ATTRIBUTE}="check"]`)].map((box) => box.getAttribute(DELAY_FIX_KEY_ATTRIBUTE) ?? '')
  return { kind: 'shown', column, keys: listed, isShown: control.checked, isHeading: true, fixKeys }
}

interface ListedRows {
  readonly keys: readonly VisibilityKey[]
  readonly fixKeys: readonly string[]
}

// Spec: SQ-10, DT-8, RQ-1, FM-1, IMPS-2059
// Why: the rows that would carry a Visibility box or a fix check if every row were drawn (fillBodyCell's choice).
/** @purity pure */
function listedRowsOf(table: DrawnTable): ListedRows {
  const showAt = table.showAt ?? null
  const hasCheck = table.columns.some((column) => column.column === FIX_CHECK_COLUMN)
  const unfixed = showAt === null ? [] : table.rows.filter((row) => (row.fix ?? null) === null)
  const keys = unfixed.flatMap((row) => visibilityKeyOfRow(row) ?? [])
  const fixKeys = hasCheck ? table.rows.flatMap((row) => (row.fix === null || row.fix === undefined || row.fix.check === 'none' ? [] : [row.fix.key])) : []
  return { keys, fixKeys }
}

// Why: input, the one event T-078 lets this layer hear; a check mark or a whole date is settled (IF-9, SV-7).
/** @purity non-pure */
export function filterChangeWatch(
  layer: HTMLElement,
  onChanged: () => void,
  visibilityColumn: string,
  listedOf: () => ListedRows | null = () => null,
): { readonly takeFilterChanges: () => readonly SearchFilterChange[] } {
  let changes: readonly SearchFilterChange[] = []
  layer.addEventListener('input', /** @purity non-pure */ (event: Event) => {
    const unchosen = unchosenListOfTick(event.target as HTMLInputElement | null, layer)
    if (unchosen !== null) return refuseTick(event.target as HTMLInputElement, unchosen)
    const change = filterChangeOf(event.target as HTMLInputElement | null, layer, visibilityColumn, listedOf)
    if (change === null) return
    changes = [...changes, change]
    onChanged()
  })
  /** @purity non-pure */
  const takeFilterChanges = (): readonly SearchFilterChange[] => {
    const taken = changes
    changes = []
    return taken
  }
  return { takeFilterChanges }
}

const FOCUS_MARKS: readonly string[] = [
  SEARCH_WORD_FIELD_ATTRIBUTE,
  SEARCH_FILTER_SEARCH_ATTRIBUTE,
  SEARCH_FILTER_VALUE_ATTRIBUTE,
  SEARCH_FILTER_BOUND_ATTRIBUTE,
  ENTRY_ICON_ATTRIBUTE,
  SEARCH_FILTER_COLUMN_ATTRIBUTE,
  DELAY_FIX_KEY_ATTRIBUTE,
  DELAY_FIX_PART_ATTRIBUTE,
]

const WINDOW_FOCUS = windowFocusOf(FOCUS_MARKS, SEARCH_WORD_FIELD_ATTRIBUTE)

// Spec: SV-2, SV-5, IF-9
/** @purity non-pure */
export function typedWordWatch(layer: HTMLElement, onWordTyped: () => void): { readonly takeTypedWord: () => string | null } {
  let typed: string | null = null
  let isComposing = false
  /** @purity non-pure */
  const wordFieldOf = (event: Event): HTMLInputElement | null => {
    const field = event.target as HTMLInputElement | null
    if (field === null || typeof field.getAttribute !== 'function' || field.getAttribute(SEARCH_WORD_FIELD_ATTRIBUTE) === null) return null
    return field
  }
  // Why: a letter still being converted is not yet a word; sending it redraws the field and drops the composition (DFC-3302).
  layer.addEventListener('compositionstart', /** @purity non-pure */ (event: Event) => {
    if (wordFieldOf(event) !== null) isComposing = true
  })
  layer.addEventListener('compositionend', /** @purity non-pure */ (event: Event) => {
    const field = wordFieldOf(event)
    if (field === null) return
    isComposing = false
    typed = field.value
    onWordTyped()
  })
  layer.addEventListener('input', /** @purity non-pure */ (event: Event) => {
    const field = wordFieldOf(event)
    if (field === null) return
    if (isComposing || (event as { readonly isComposing?: unknown }).isComposing === true) return
    typed = field.value
    onWordTyped()
  })
  /** @purity non-pure */
  const takeTypedWord = (): string | null => {
    const word = typed
    typed = null
    return word
  }
  return { takeTypedWord }
}

// Spec: SV-7, SV-18
/** @purity pure */
export function tableKeyOf(table: DrawnTable, fontPx: number, filterMenu: unknown): string {
  return JSON.stringify([table.rows, table.columns.map((column) => ({ ...column, width: null })), fontPx, filterMenu])
}

// Spec: SV-6, SV-7, SV-9, IMPS-2061
// Trap: the typed filter word goes back before the filter is placed; it narrows the list the placing measures.
/** @purity non-pure */
function placeDrawnPanel(
  layer: HTMLElement,
  drawn: HTMLElement,
  panel: TableWindowView,
  keepFilterSearch: (menu: TableWindowView['filterMenu']) => void,
  menuPlace: FilterMenuPlace | null,
): void {
  layer.replaceChildren(drawn)
  keepFilterSearch(panel.filterMenu)
  filterMenuPlacedAfterDraw(drawn, panel.filterMenu, menuPlace, filterMenuPlaceIn)
}

interface HeldTable {
  readonly table: DrawnTable
  readonly fontPx: number
  readonly sizing: ColumnSizing
  readonly shown: RowsShown
}

type TableRowsKeeper = ReturnType<typeof tableRowsKeeper>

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

// Spec: IMPS-2059, IMPS-2055, RW-19
// Why: a scroll tells the shell, so the part under a still pointer is read again at the next paint.
/** @purity non-pure */
function tableRowsKeeper(host: Document, onRowsMoved: () => void) {
  let rowPxFor = ''
  let box: HTMLElement | null = null
  let held: HeldTable | null = null
  const lines = rowWindowOf({
    /** @purity non-pure */
    write: (shown, isKept) => {
      if (box !== null && isKept) rowsPlaced(box, shown)
      else if (box !== null && held !== null) rowsRewritten(host, box, held.table, held.sizing, shown)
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
    /** @purity non-pure */
    hold(drawnBox: HTMLElement, table: HeldTable): void {
      box = drawnBox
      held = table
      lines.hold(drawnBox, table.table.rows.length, table.shown)
    },
    /** @purity non-pure */
    keepSizing(sizing: ColumnSizing): void {
      if (held !== null) held = { ...held, sizing }
    },
    reveal: lines.reveal,
    /** @purity semi-pure-mutable */
    listed: (): ListedRows | null => (held === null ? null : listedRowsOf(held.table)),
    /** @purity non-pure */
    forget(): void {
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
      const key = JSON.stringify([fontPx, panel.columns.map((column) => [column.column, column.heading])])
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
  const drawn = searchPanelElement(host, panel, { ...placed, rows: shown }, keepers.anchors, keepers.role)
  keepers.filterLines.hold(drawn, panel.filterMenu, placed.fontPx)
  placeDrawnPanel(layer, drawn, panel, keepers.keepFilterSearch, menuPlace)
  const tableBox = panel.shown === 'minimized' ? null : drawn.querySelector<HTMLElement>(`[${TABLE_BOX_ATTRIBUTE}]`)
  if (tableBox === null) keepers.rows.forget()
  else keepers.rows.hold(tableBox, { table: panel, fontPx: placed.fontPx, sizing: placed.sizing, shown })
}

// Spec: FR-151, SV-5, SV-9, SV-16, SV-18, IF-9
// Trap: the table alone when nothing else moved; a rebuilt word field loses the caret and the typed word.
/** @purity non-pure */
export function searchPanelPainter(host: Document, layer: HTMLElement, onWordTyped: () => void, identity = SEARCH_PANEL_IDENTITY, onRowsMoved: () => void = () => undefined) {
  let frameDrawn = ''
  let tableDrawn = ''
  let placed: PlacedWindow | null = null
  const rows = tableRowsKeeper(host, onRowsMoved)
  const filterLines = filterLinesKeeper(host)
  const typedWord = typedWordWatch(layer, onWordTyped)
  const filterChanges = filterChangeWatch(layer, onWordTyped, identity.visibilityColumn, () => rows.listed())
  const keepFilterSearch = filterSearchKeeper(layer, filterLines.narrow)
  const textEntry = WINDOW_FOCUS.textEntryKeeper(host, layer)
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
    const fontPx = searchPanelFontPxOf(panel.textSizeStep, NOT_STORED_SEARCH_PANEL_FONT_SIZES)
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
    draw: drawnWithRowRevealed(draw, rows.reveal),
    takeWord: typedWord.takeTypedWord,
    takeFilterChanges: filterChanges.takeFilterChanges,
    answerAt: (asked: PointAsked): ScreenPart | null =>
      withPressedWindowFilter(tableWindowPartAt(layer.firstElementChild, placed, asked, identity.role, sizes.floorDrawn()), asked.first, layer, filterLines.listed),
    focusWord: (): boolean => focusSearchWordIn(layer),
    noteTextEntryFocus: textEntry.noteTextEntryFocus,
    takeBackTextEntry: textEntry.takeBackTextEntry,
  }
}
