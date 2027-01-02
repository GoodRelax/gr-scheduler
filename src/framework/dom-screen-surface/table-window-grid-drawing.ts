// File: DomScreenSurface: builds the table of a table window: the frame of the fixed header and columns, the header cells, the body rows and the measured default widths of the columns.
// @unit      UF-275   (docs/spec/05-07-design.md, table T-075)
// @component DomScreenSurface, layer Framework (table T-062)
// @purity    non-pure

import type { CommandItem, SearchWindowView, VisibilityKey } from '../../adapter/screen-renderer/screen-renderer'
import {
  NOT_STORED_SEARCH_WINDOW_SIZES,
  PAINT,
  SEARCH_COLUMN_WIDTH_ROWS,
  commandEntry,
  entranceOuterWidthPx,
  made,
  part,
} from './dom-screen-surface'
import { CELL_RULE_PX, rowPxGuessOf, rowsShownAtOpen, type RowsShown } from './table-row-window'
import { SEARCH_FILTER_COLUMN_ATTRIBUTE, VISIBILITY_KEY_ATTRIBUTE } from './table-filter-menu-drawing'
import { fixControlOf } from './delay-fix-cells-drawing'
import {
  CELL_PADDING_EM,
  type ColumnSizing,
  type SearchColumnView,
  FIX_COLUMN_WIDTH_ROWS,
  VISIBILITY_COLUMNS,
  cellStyle,
  glyphElement,
  type DrawnTable,
  headerCellStyle,
  COLUMN_ATTRIBUTE,
  FIXED_COLUMN_ATTRIBUTE,
  FILTERED_ATTRIBUTE,
  HEADING_LINE_STYLE,
  NO_BORDER_ATTRIBUTE,
  HEADING_WORD_STYLE,
  SHOWN_ALL_ATTRIBUTE,
  type DrawnRow,
  SEARCH_JUMP_TASK_ATTRIBUTE,
  SEARCH_JUMP_RELATED_ATTRIBUTE,
  UID_JOIN,
  SEARCH_JUMP_PROPERTY_ROW_ATTRIBUTE,
  ROW_AT_ATTRIBUTE,
  jumpCellStyle,
  SEARCH_JUMP_COMMENT_BOX_ATTRIBUTE,
  TABLE_STYLE,
  TABLE_BOX_STYLE,
  FIX_TABLE_ROLES,
  TABLE_BOX_ATTRIBUTE,
  TABLE_PANES,
  type TablePane,
  UNPINNED_TABLE_ATTRIBUTE,
  tablePaneStyle,
  TABLE_PANE_ATTRIBUTE,
  isReportColumn,
} from './search-window-drawing'
import { type HeldTable } from './table-window-reading'

// Spec: S-425, SV-18, IC-122, SV-7, S-465, IMPS-690
/** @purity pure */
export function measuredWidthFloor(fontPx: number): number {
  return Math.ceil(entranceOuterWidthPx() + CELL_PADDING_EM * 2 * fontPx + NOT_STORED_SEARCH_WINDOW_SIZES['S-465'] + CELL_RULE_PX)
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
  return NOT_STORED_SEARCH_WINDOW_SIZES[row]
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

/** @purity non-pure */
function sampleLineElement(host: Document, ...content: readonly (Node | string)[]): HTMLElement {
  const line = made(host, 'tr', '')
  const cell = made(host, 'td', cellStyle())
  cell.replaceChildren(...content)
  line.append(cell)
  return line
}

// Spec: SV-18, RW-9, SV-17, IMPS-2063
// Why: one line for each different text; equal texts lay out equally wide, so the set of texts is what counts.
/** @purity non-pure */
function measureTableElement(host: Document, column: SearchColumnView, hasGlyph: boolean, fontPx: number): HTMLElement {
  const table = made(host, 'table', MEASURE_TABLE_STYLE + `font-size:${fontPx}px;`)
  const head = made(host, 'tr', '')
  head.replaceChildren(headerCellElement(host, column, null, unmeasuredSizing(fontPx)))
  const lines = [...new Set(column.widthSamples ?? [])].map(
    /** @purity non-pure */
    (text) => (hasGlyph ? sampleLineElement(host, glyphElement(host, null), text) : sampleLineElement(host, text)),
  )
  table.replaceChildren(head, ...lines)
  return table
}

// Spec: SV-18, RW-9
// Trap: a host with no layout reads 0; such a width is dropped, and the column falls back to the floor.
/** @purity non-pure */
export function measureDefaultColumnWidths(host: Document, layer: Element, table: DrawnTable, fontPx: number): ReadonlyMap<string, number> {
  const measured = table.columns.flatMap((column, at) => (column.widthSamples === null ? [] : [{ column, at }]))
  if (measured.length === 0) return new Map()
  const box = made(host, 'div', MEASURE_BOX_STYLE)
  const sheets = measured.map(
    /** @purity non-pure */
    ({ column, at }) => {
      const sheet = measureTableElement(host, column, at === table.glyphAt || column.column === 'DT-11' || column.column === 'SQ-5', fontPx)
      if (column.column !== 'FM-8' || !table.dateWidthSample) return sheet
      const control = fixControlOf(host, table.dateWidthSample, column.column)
      if (control) sheet.append(sampleLineElement(host, control))
      return sheet
    },
  )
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
  showHeading: SearchWindowView['showHeading'] | null,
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
function shownBoxElement(host: Document, showHeading: SearchWindowView['showHeading'] | undefined): HTMLInputElement {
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
  if (typeof target.propertyRowToOpen === 'string') cell.setAttribute(SEARCH_JUMP_PROPERTY_ROW_ATTRIBUTE, target.propertyRowToOpen)
}

// Spec: SV-19, RW-21
/** @purity non-pure */
function markTooltipCell(cell: HTMLElement, column: string | undefined): void {
  if (column !== undefined && (isReportColumn(column) || column.startsWith('SQ-'))) cell.setAttribute('data-table-cell', column)
}

// Spec: SJ-1, SV-17, SQ-1, SQ-5, SQ-15, DT-1, DT-4, IMPS-2059, IMPS-2060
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
    markTooltipCell(cell, line.columns[at]?.column)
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
  if (at.at === places.glyphAt && row.glyph != null) cell.replaceChildren(glyphElement(host, row.glyph ?? null), text)
  else if (at.column === 'DT-11' || at.column === 'SQ-5') cell.replaceChildren(glyphElement(host, row.progressGlyph ?? null), text)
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
export function visibilityKeyOfRow(row: DrawnRow): VisibilityKey | null {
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
  readonly pinnedCount: number
  readonly places: DrawnPlaces
}

// Spec: SV-6, SV-20, RO-7, RW-10
/** @purity pure */
function pinnedCountOf(view: DrawnTable, isPinned: boolean): number {
  if (!isPinned) return view.showAt === 0 ? 1 : 0
  const fixedCount = view.columns.findIndex((column) => !column.isFixed)
  return fixedCount < 0 ? view.columns.length : fixedCount
}

// Spec: SV-6, SV-20, RO-7, RW-10, SV-18
/** @purity pure */
function tableShapeOf(view: DrawnTable, sizing: ColumnSizing, isPinned: boolean): TableShape {
  const widths = view.columns.map((column) => columnWidthPx(column, sizing))
  const places = { jumpAt: view.jumpAt ?? 0, glyphAt: view.glyphAt ?? null, showAt: view.showAt ?? null, chosenAt: view.chosenAt ?? null }
  return { widths, pinnedCount: pinnedCountOf(view, isPinned), places }
}

/** @purity pure */
export function widthOf(widths: readonly number[]): number {
  return widths.reduce((sum, one) => sum + one, 0)
}

// Spec: IMPS-2060
/** @purity pure */
function paneSpansOf(shape: TableShape, count: number): readonly { readonly isFixed: boolean; readonly from: number; readonly to: number }[] {
  return [
    { isFixed: true, from: 0, to: shape.pinnedCount },
    { isFixed: false, from: shape.pinnedCount, to: count },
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
  isPinned = true,
): HTMLElement {
  const box = view.fixTable === undefined || view.fixTable === null ? made(host, 'div', TABLE_BOX_STYLE) : part(host, 'div', FIX_TABLE_ROLES[view.fixTable], TABLE_BOX_STYLE)
  box.setAttribute(TABLE_BOX_ATTRIBUTE, 'true')
  panesWritten(host, box, { table: view, fontPx, sizing, shown }, isPinned)
  return box
}

// Spec: SV-20
/** @purity semi-pure-mutable */
export function isTablePinned(box: Element): boolean {
  return !box.hasAttribute(UNPINNED_TABLE_ATTRIBUTE)
}

// Spec: SV-6, SV-20, IMPS-2059, IMPS-2060
/** @purity non-pure */
export function panesWritten(host: Document, box: Element, held: HeldTable, isPinned: boolean): void {
  const { table: view, fontPx, sizing, shown } = held
  if (isPinned) box.removeAttribute(UNPINNED_TABLE_ATTRIBUTE)
  else box.setAttribute(UNPINNED_TABLE_ATTRIBUTE, 'true')
  const shape = tableShapeOf(view, sizing, isPinned)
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
}

/** @purity non-pure */
function tablePane(host: Document, pane: TablePane, widthPx: number, heightPx: number): HTMLElement {
  const drawn = made(host, 'div', tablePaneStyle(pane, widthPx, heightPx))
  drawn.setAttribute(TABLE_PANE_ATTRIBUTE, pane)
  return drawn
}

// Spec: IMPS-2059, IMPS-2060
/** @purity non-pure */
export function rowsRewritten(host: Document, box: Element, view: DrawnTable, sizing: ColumnSizing, shown: RowsShown): void {
  const shape = tableShapeOf(view, sizing, isTablePinned(box))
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
export function rowsPlaced(box: Element, shown: RowsShown): void {
  for (const line of rowsPanePlaced(box, shown)?.querySelectorAll<HTMLElement>('tbody tr') ?? []) {
    const readPx = shown.heights[Number(line.getAttribute(ROW_AT_ATTRIBUTE)) - shown.first] ?? 0
    if (readPx > 0 && line.style.height !== `${readPx}px`) line.style.height = `${readPx}px`
  }
}
