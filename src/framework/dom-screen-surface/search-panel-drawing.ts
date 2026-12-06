// File: DomScreenSurface: the three table windows (Search Window, Delay Diagnosis Report, Resource List): title row, word field, table and the report's fix rows.
// @unit      UF-182  (docs/spec/05-07-design.md, table T-075)
// @component DomScreenSurface, layer Framework (table T-062)
// @purity    non-pure

import {
  UNASSIGNED_ROW_KEY,
  dateEntryWidthOf,
  isFilterValueListed,
  statusGlyphSvg,
  windowBoxOf,
  windowNormalBoxOf,
  type CommandItem,
  type ScreenPart,
  type ScreenView,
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
  windowPartAt,
  windowPartOf,
  windowTitleRowElement,
  type PlacedWindow,
  type PointAsked,
} from './window-frame-drawing'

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

// Why: read off the published report view, so no further name leaves ScreenRenderer (T-064).
type ReportView = NonNullable<ScreenView['delayDiagnosticsReport']>
type FixCell = NonNullable<Extract<ReportView['rows'][number], { readonly status: null }>['fix']>
type FixFooter = NonNullable<ReportView['fixFooter']>

interface EntryPlace {
  readonly fontPx: number
  readonly anchors: Map<string, HTMLElement>
  readonly role: string
}

type SearchFilterMenuView = NonNullable<SearchPanelView['filterMenu']>

type SearchFilterValueView = Extract<SearchFilterMenuView, { kind: 'values' }>['values'][number]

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

const FIELD_ROW_ATTRIBUTE = 'data-field-row'

export const SEARCH_FILTER_ROW = 'SV-7'

export const SEARCH_FILTER_COLUMN_ATTRIBUTE = 'data-search-filter-column'

export const SEARCH_FILTER_VALUE_ATTRIBUTE = 'data-search-filter-value'

export const SEARCH_FILTER_BOUND_ATTRIBUTE = 'data-search-filter-bound'

export const SEARCH_FILTER_SEARCH_ATTRIBUTE = 'data-search-filter-search'

const FILTER_LABEL_ATTRIBUTE = 'data-search-filter-label'

const FILTER_LIST_ATTRIBUTE = 'data-search-filter-list'

export const SEARCH_JUMP_TASK_ATTRIBUTE = 'data-search-task'

export const SEARCH_JUMP_COMMENT_BOX_ATTRIBUTE = 'data-search-comment-box'

const SEARCH_JUMP_RELATED_ATTRIBUTE = 'data-search-related'

const SEARCH_JUMP_OPEN_FIELD_ATTRIBUTE = 'data-search-open-field'

const DELAY_FIX_KEY_ATTRIBUTE = 'data-delay-fix-key'

const DELAY_FIX_PART_ATTRIBUTE = 'data-delay-fix-part'

const TABLE_BOX_ATTRIBUTE = 'data-table-box'

const FIX_TABLE_ROLES = { proposals: 'Delay Fix Proposals', log: 'Delay Fix Log' } as const

const DELAY_FIX_FOOTER_ROLE = 'Delay Fix Footer'

const DELAY_FIX_NOTICE_ROLE = 'Delay Fix Notice'

// Why: the entries line wraps between items as RW-4's summary does; the RW-17 notice takes its own line under it (RW-12).
const FIX_FOOTER_STYLE = 'flex:none;display:flex;flex-direction:column;row-gap:0.25em;padding:0.25em 0.5em;'

const FIX_FOOTER_LINE_STYLE = 'display:flex;flex-wrap:wrap;align-items:center;column-gap:0.5em;row-gap:0.25em;'

const FIX_LINE_STYLE = 'flex:none;display:flex;align-items:center;column-gap:0.5em;padding:0.25em 0.5em;'

const FIX_CHECK_COLUMN = 'FM-1'

const FIX_AFTER_COLUMN = 'FM-8'

const UID_JOIN = ','

const FIX_COLUMN_WIDTH_ROWS: { readonly [column: string]: keyof typeof NOT_STORED_SEARCH_PANEL_SIZES } = {
  'FM-4': 'S-481',
  'FM-5': 'S-478',
}

const ENTRY_ICON_ATTRIBUTE = 'data-icon'

const COLUMN_ATTRIBUTE = 'data-column'

const FILTER_MENU_ATTRIBUTE = 'data-search-filter-menu'

const VISIBILITY_KEY_ATTRIBUTE = 'data-visibility-key'

const SHOWN_ALL_ATTRIBUTE = 'data-search-shown-all'

const VISIBILITY_COLUMNS: readonly string[] = ['SQ-10', 'DT-8', 'RQ-1']

const NO_BORDER_ATTRIBUTE = 'data-no-border'

const FILTER_ENTRY = 'IC-122'

const LISTED_ENTRIES: readonly string[] = ['IC-125', 'IC-126']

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

// Spec: SV-7
/** @purity pure */
function filterMenuStyle(): string {
  return (
    'position:absolute;z-index:4;box-sizing:border-box;overflow:hidden;display:flex;flex-direction:column;' +
    `background:${PAINT.ground};border:1px solid ${PAINT.rule};box-shadow:0 0.25em 0.75em ${PAINT.shadow};`
  )
}

const FILTER_LINE_STYLE = 'display:flex;align-items:center;white-space:nowrap;'

const FILTER_CONTROLS_STYLE = 'flex:none;display:flex;flex-direction:column;'

const FILTER_LIST_STYLE = 'flex:1 1 auto;min-height:0;overflow:auto;'

const FILTER_SEARCH_STYLE = 'box-sizing:border-box;width:100%;'

const FILTER_BOUND_WORD_STYLE = 'margin-right:0.25em;'

const GLYPH_STYLE = 'display:inline-block;width:1em;height:1em;vertical-align:-0.125em;margin-right:0.25em;'

const CELL_PADDING_EM = 0.25

const CELL_RULE_PX = 1

/** @purity pure */
function cellStyle(): string {
  return `border:${CELL_RULE_PX}px solid ${PAINT.rule};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:0 ${CELL_PADDING_EM}em;`
}

// Why: front to back; unstacked sticky cells paint in tree order, so a fixed body cell would cover the header.
const TABLE_CELL_STACK = ['fixedHeaderCell', 'headerCell', 'fixedBodyCell'] as const

/** @purity pure */
function stackStyle(cell: (typeof TABLE_CELL_STACK)[number]): string {
  return `z-index:${TABLE_CELL_STACK.length - TABLE_CELL_STACK.indexOf(cell)};`
}

// Trap: left:0 until pinFixedColumns measures the drawn columns; a guessed width is no row's value (S-425).
/** @purity pure */
function fixedColumnStyle(): string {
  return `position:sticky;left:0;background:${PAINT.ground};`
}

/** @purity pure */
function headerCellStyle(isFixed: boolean, isBordered: boolean): string {
  const fixed = isFixed ? fixedColumnStyle() : ''
  const stack = stackStyle(isFixed ? 'fixedHeaderCell' : 'headerCell')
  const clear = isBordered ? `padding-right:calc(${CELL_PADDING_EM}em + ${NOT_STORED_SEARCH_PANEL_SIZES['S-465']}px);` : ''
  return `${cellStyle()}${fixed}${clear}font-weight:normal;position:sticky;top:0;background:${PAINT.panel};${stack}cursor:pointer;`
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

// Spec: SV-18, RW-9, SV-17
/** @purity non-pure */
function measureTableElement(host: Document, column: SearchColumnView, hasGlyph: boolean, fontPx: number): HTMLElement {
  const table = made(host, 'table', MEASURE_TABLE_STYLE + `font-size:${fontPx}px;`)
  const head = made(host, 'tr', '')
  head.replaceChildren(headerCellElement(host, column, null, unmeasuredSizing(fontPx)))
  const lines = (column.widthSamples ?? []).map(/** @purity non-pure */ (text) => {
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
  const cell = made(host, 'th', headerCellStyle(column.isFixed, isBordered) + (column.isFiltered ? filteredHeadingStyle() : ''))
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

/** @purity non-pure */
function filterControl(host: Document, type: string, fontPx: number): HTMLInputElement {
  const control = made(host, 'input', `font-size:${fontPx}px;`) as HTMLInputElement
  control.setAttribute('type', type)
  control.setAttribute(FIELD_ROW_ATTRIBUTE, SEARCH_FILTER_ROW)
  return control
}

// Spec: SV-7
/** @purity non-pure */
function filterValueLine(host: Document, shown: SearchFilterValueView, fontPx: number): HTMLElement {
  const line = made(host, 'label', FILTER_LINE_STYLE + `font-size:${fontPx}px;`)
  line.setAttribute(FILTER_LABEL_ATTRIBUTE, shown.label)
  const mark = filterControl(host, 'checkbox', fontPx)
  mark.setAttribute(SEARCH_FILTER_VALUE_ATTRIBUTE, shown.value)
  mark.checked = shown.isShown
  if (shown.isShown) mark.setAttribute('checked', '')
  const label = made(host, 'span', '')
  label.textContent = shown.label
  line.replaceChildren(mark, label)
  return line
}

// Spec: SV-7, IMPS-48
// Why: one line per bound, the word on its left, so which input starts the range reads at a glance.
/** @purity non-pure */
function filterDateFields(host: Document, menu: Extract<SearchFilterMenuView, { kind: 'dates' }>, fontPx: number): HTMLElement {
  const lines = made(host, 'div', '')
  const bounds = [
    ['since', menu.from, menu.fromWord],
    ['until', menu.to, menu.toWord],
  ] as const
  lines.replaceChildren(
    ...bounds.map(/** @purity non-pure */ ([bound, day, word]) => {
      const line = made(host, 'label', FILTER_LINE_STYLE + `font-size:${fontPx}px;`)
      const label = made(host, 'span', FILTER_BOUND_WORD_STYLE)
      label.textContent = word
      const field = filterControl(host, 'date', fontPx)
      field.style.minWidth = `${dateEntryWidthOf(false)}em`
      field.setAttribute(SEARCH_FILTER_BOUND_ATTRIBUTE, bound)
      field.value = day ?? ''
      line.replaceChildren(label, field)
      return line
    }),
  )
  return lines
}

// Spec: SV-7
/** @purity non-pure */
export function searchFilterMenuElement(
  host: Document,
  menu: SearchFilterMenuView,
  fontPx: number,
  anchors: Map<string, HTMLElement>,
): HTMLElement {
  const box = made(host, 'div', filterMenuStyle())
  box.setAttribute(SEARCH_FILTER_COLUMN_ATTRIBUTE, menu.column)
  box.setAttribute(FILTER_MENU_ATTRIBUTE, 'true')
  const entries = made(host, 'div', FILTER_LINE_STYLE)
  entries.replaceChildren(...menu.entries.map((item: CommandItem) => anchoredEntry(host, item, anchors)))
  const controls = made(host, 'div', FILTER_CONTROLS_STYLE)
  const list = made(host, 'div', FILTER_LIST_STYLE)
  list.setAttribute(FILTER_LIST_ATTRIBUTE, 'true')
  if (menu.kind === 'dates') {
    controls.replaceChildren(entries)
    list.replaceChildren(filterDateFields(host, menu, fontPx))
  } else {
    controls.replaceChildren(filterSearchField(host, menu.searchHint, fontPx), entries)
    list.replaceChildren(...menu.values.map((shown) => filterValueLine(host, shown, fontPx)))
  }
  box.replaceChildren(controls, list)
  return box
}

// Spec: SV-7
/** @purity non-pure */
function filterSearchField(host: Document, hint: string, fontPx: number): HTMLElement {
  const field = made(host, 'input', FILTER_SEARCH_STYLE + `font-size:${fontPx}px;`) as HTMLInputElement
  field.setAttribute('type', 'search')
  field.setAttribute('placeholder', hint)
  field.setAttribute(SEARCH_FILTER_SEARCH_ATTRIBUTE, 'true')
  field.setAttribute(FIELD_ROW_ATTRIBUTE, SEARCH_FILTER_ROW)
  return field
}

// Spec: SV-7
/** @purity non-pure */
function narrowFilterList(layer: Element, typed: string): void {
  for (const line of layer.querySelectorAll<HTMLElement>(`[${FILTER_LABEL_ATTRIBUTE}]`)) {
    line.style.display = isFilterValueListed(line.getAttribute(FILTER_LABEL_ATTRIBUTE) ?? '', typed) ? '' : 'none'
  }
}

// Spec: SV-7, IF-9, IC-125, IC-126
/** @purity semi-pure-mutable */
function listedFilterValues(layer: Element): readonly string[] | null {
  const field = layer.querySelector<HTMLInputElement>(`[${SEARCH_FILTER_SEARCH_ATTRIBUTE}]`)
  if (field === null || field.value === '') return null
  const marks = [...layer.querySelectorAll<HTMLInputElement>(`[${SEARCH_FILTER_VALUE_ATTRIBUTE}]`)]
  return marks.filter((mark) => mark.parentElement?.style.display !== 'none').map((mark) => mark.getAttribute(SEARCH_FILTER_VALUE_ATTRIBUTE) ?? '')
}

// Spec: SV-7, IF-9
/** @purity semi-pure-mutable */
function withListedValues(answer: ScreenPart, layer: Element): ScreenPart {
  if (answer.entry === null || !LISTED_ENTRIES.includes(answer.entry)) return answer
  return { ...answer, searchFilterListed: listedFilterValues(layer) }
}

// Spec: SJ-1, RW-13
/** @purity non-pure */
function markJumpCell(cell: HTMLElement, target: Extract<NonNullable<DrawnRow['target']>, { readonly kind: 'task' }>): void {
  cell.setAttribute(SEARCH_JUMP_TASK_ATTRIBUTE, String(target.taskUid))
  if ((target.relatedTaskUids ?? []).length > 0) cell.setAttribute(SEARCH_JUMP_RELATED_ATTRIBUTE, (target.relatedTaskUids ?? []).join(UID_JOIN))
  if (typeof target.openField === 'string') cell.setAttribute(SEARCH_JUMP_OPEN_FIELD_ATTRIBUTE, target.openField)
}

/** @purity non-pure */
function fixInput(host: Document, tag: string, fix: FixCell, fixPart: string): HTMLInputElement {
  const control = made(host, tag, 'margin:0;max-width:100%;font:inherit;') as HTMLInputElement
  control.setAttribute(DELAY_FIX_KEY_ATTRIBUTE, fix.key)
  control.setAttribute(DELAY_FIX_PART_ATTRIBUTE, fixPart)
  return control
}

/** @purity non-pure */
function fixCheckElement(host: Document, fix: FixCell): HTMLElement | null {
  if (fix.check === 'none') return null
  const box = fixInput(host, 'input', fix, 'check')
  box.setAttribute('type', 'checkbox')
  box.checked = fix.check === 'on' || fix.check === 'held'
  box.disabled = fix.check === 'disabled' || fix.check === 'held'
  return box
}

// Spec: FM-8, T-373, IMPS-48
/** @purity non-pure */
function fixAfterElement(host: Document, fix: FixCell): HTMLElement | null {
  if (fix.choices !== null) {
    const list = fixInput(host, 'select', fix, 'choice')
    const blank = host.createElement('option')
    blank.setAttribute('value', '')
    blank.textContent = fix.blankChoice
    const options = fix.choices.map(/** @purity non-pure */ (choice) => {
      const option = host.createElement('option')
      option.setAttribute('value', choice.key)
      option.textContent = choice.label
      if (choice.isChosen) option.setAttribute('selected', '')
      return option
    })
    list.replaceChildren(blank, ...options)
    return list
  }
  if (fix.date === null) return null
  const field = fixInput(host, 'input', fix, 'date')
  field.setAttribute('type', 'date')
  field.style.minWidth = `${dateEntryWidthOf(false)}em`
  field.value = fix.date.slice(0, 10)
  if (fix.dateNote === null || fix.dateNote === '') return field
  const held = made(host, 'span', 'white-space:nowrap;')
  held.replaceChildren(field, ` ${fix.dateNote}`)
  return held
}

// Spec: FM-1, FM-8, RW-16
/** @purity non-pure */
function fixControlOf(host: Document, fix: DrawnRow['fix'], column: string | undefined): HTMLElement | null {
  if (fix === null || fix === undefined) return null
  if (column === FIX_CHECK_COLUMN) return fixCheckElement(host, fix)
  return column === FIX_AFTER_COLUMN ? fixAfterElement(host, fix) : null
}

// Spec: SJ-1, SV-17, SQ-1, SQ-5, DT-1, DT-4
/** @purity non-pure */
function bodyRowElement(host: Document, row: DrawnRow, columns: readonly SearchColumnView[], places: DrawnPlaces): HTMLElement {
  const isCurrent = row.fix?.isCurrent === true || row.isCurrent === true
  const line = made(host, 'tr', isCurrent ? `outline:2px solid ${PAINT.pinned};outline-offset:-2px;` : '')
  const key = visibilityKeyOfRow(row)
  if (typeof row.key === 'number') line.setAttribute('data-uid', String(row.key))
  row.cells.forEach(/** @purity non-pure */ (text, at) => {
    const isJump = at === places.jumpAt && row.target !== undefined
    const isFixed = columns[at]?.isFixed === true
    const fixed = isFixed ? fixedColumnStyle() + stackStyle('fixedBodyCell') : ''
    const cell = made(host, 'td', cellStyle() + fixed + (isJump ? jumpCellStyle() : ''))
    fillBodyCell(host, cell, { row, text, at, key, column: columns[at]?.column }, places)
    if (isFixed) cell.setAttribute(FIXED_COLUMN_ATTRIBUTE, 'true')
    if (isJump && row.target?.kind === 'task') markJumpCell(cell, row.target)
    if (isJump && row.target?.kind === 'commentBox') cell.setAttribute(SEARCH_JUMP_COMMENT_BOX_ATTRIBUTE, row.target.commentBoxId)
    line.append(cell)
  })
  return line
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

// Spec: SV-6, SV-16, SV-17, SV-18, T-331
/** @purity non-pure */
export function searchTableElement(host: Document, view: DrawnTable, fontPx: number, sizing: ColumnSizing = unmeasuredSizing(fontPx)): HTMLElement {
  const box = view.fixTable === undefined || view.fixTable === null ? made(host, 'div', TABLE_BOX_STYLE) : part(host, 'div', FIX_TABLE_ROLES[view.fixTable], TABLE_BOX_STYLE)
  box.setAttribute(TABLE_BOX_ATTRIBUTE, 'true')
  const widths = view.columns.map((column) => columnWidthPx(column, sizing))
  const width = widths.reduce((sum, one) => sum + one, 0)
  const table = made(host, 'table', TABLE_STYLE + `width:${width}px;font-size:${fontPx}px;`)
  const columns = made(host, 'colgroup', '')
  columns.replaceChildren(...widths.map((one) => made(host, 'col', `width:${one}px;`)))
  const head = made(host, 'thead', '')
  const headings = made(host, 'tr', '')
  const showAt = view.showAt ?? null
  headings.replaceChildren(...view.columns.map((column, at) => headerCellElement(host, column, at === showAt ? (view.showHeading ?? 'empty') : null, sizing)))
  head.append(headings)
  const body = made(host, 'tbody', '')
  const places = { jumpAt: view.jumpAt ?? 0, glyphAt: view.glyphAt ?? null, showAt, chosenAt: view.chosenAt ?? null }
  body.replaceChildren(...view.rows.map((row) => bodyRowElement(host, row, view.columns, places)))
  table.replaceChildren(columns, head, body)
  box.append(table)
  return box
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
  placed: { readonly box: ScreenRect; readonly fontPx: number; readonly sizing?: ColumnSizing },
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
  const menu = view.filterMenu === null ? [] : [searchFilterMenuElement(host, view.filterMenu, placed.fontPx, anchors)]
  // Trap: redrawInPlace finds the table by its data-table-box mark; the fix footer (RW-12) stands under it.
  const table = searchTableElement(host, view, placed.fontPx, placed.sizing ?? unmeasuredSizing(placed.fontPx))
  const footer = fixFooterElements(host, view.fixFooter, { fontPx: placed.fontPx, anchors, role })
  panel.replaceChildren(title, ...aboveTableElements(host, view, placed.fontPx, anchors, role), ...menu, table, ...footer)
  return panel
}

// Spec: SV-7
// Why: under the pressed heading cell, at least its width, pushed back inside the visible table box (JDG-1096 Q16).
/** @purity non-pure */
function placeFilterMenu(window: HTMLElement): void {
  const menu = window.querySelector<HTMLElement>(`[${FILTER_MENU_ATTRIBUTE}]`)
  const tableBox = tableBoxIn(window)
  const column = menu?.getAttribute(SEARCH_FILTER_COLUMN_ATTRIBUTE) ?? null
  const cell = column === null ? null : window.querySelector(`thead th[${COLUMN_ATTRIBUTE}="${column}"]`)
  if (menu === null || tableBox === null || cell === null || typeof cell.getBoundingClientRect !== 'function') return
  const frame = window.getBoundingClientRect()
  const shown = tableBox.getBoundingClientRect()
  const heading = cell.getBoundingClientRect()
  menu.style.minWidth = `${heading.width}px`
  menu.style.maxHeight = `${Math.max(0, shown.bottom - heading.bottom)}px`
  const right = Math.min(heading.left + menu.getBoundingClientRect().width, shown.right)
  const left = Math.max(shown.left, right - menu.getBoundingClientRect().width)
  menu.style.left = `${left - frame.left}px`
  menu.style.top = `${heading.bottom - frame.top}px`
}

// Spec: SV-6
/** @purity non-pure */
export function pinFixedColumns(tableBox: Element): void {
  let reached = 0
  const lefts = [...tableBox.querySelectorAll('thead th')].map(/** @purity non-pure */ (cell) => {
    const left = reached
    reached += Number(cell.getAttribute('data-width'))
    return cell.hasAttribute(FIXED_COLUMN_ATTRIBUTE) ? `${left}px` : null
  })
  for (const line of tableBox.querySelectorAll('tr')) {
    lefts.forEach(/** @purity non-pure */ (left, at) => {
      const cell = line.children[at] as HTMLElement | undefined
      if (left !== null && cell !== undefined && cell.style.left !== left) cell.style.left = left
    })
  }
}

// Spec: RW-12
/** @purity semi-pure-mutable */
function tableBoxIn(window: Element): Element | null {
  return window.querySelector(`[${TABLE_BOX_ATTRIBUTE}]`) ?? window.lastElementChild
}

// Spec: SV-2
/** @purity non-pure */
export function focusSearchWordIn(panel: HTMLElement): boolean {
  const field = panel.querySelector<HTMLInputElement>(`[${SEARCH_WORD_FIELD_ATTRIBUTE}]`)
  if (field === null) return false
  field.focus()
  field.select()
  return true
}

// Spec: RW-19, RW-10
// Why: under the heading row, which stays on top of the scrolled rows.
/** @purity non-pure */
function rowScrolledIntoView(window: Element | null, at: number): void {
  const box = window === null ? null : (tableBoxIn(window) as HTMLElement | null)
  const line = box?.querySelectorAll('tbody tr')[at]
  if (box == null || line === undefined) return
  const shown = box.getBoundingClientRect()
  const row = line.getBoundingClientRect()
  const top = shown.top + box.clientTop + (box.querySelector('thead')?.getBoundingClientRect().height ?? 0)
  const bottom = shown.top + box.clientTop + box.clientHeight
  if (row.top < top) box.scrollTop -= top - row.top
  else if (row.bottom > bottom) box.scrollTop += row.bottom - bottom
}

type PanelDraw = (panel: TableWindowView | null | undefined, isChanged: boolean, anchorsOf: () => Map<string, HTMLElement>) => void

// Spec: RW-19
/** @purity non-pure */
function drawnWithRowRevealed(layer: HTMLElement, draw: PanelDraw): PanelDraw {
  let revealedCount: number | null = null
  return /** @purity non-pure */ (panel, isChanged, anchorsOf) => {
    draw(panel, isChanged, anchorsOf)
    const revealed = panel?.rowRevealed ?? null
    if (revealed === null || revealed.count === revealedCount || panel?.shown === 'minimized') return
    revealedCount = revealed.count
    rowScrolledIntoView(layer.firstElementChild, revealed.at)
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

// Spec: SV-5, SV-10, SV-11, SV-18
/** @purity non-pure */
function redrawInPlace(
  host: Document,
  drawnPanel: HTMLElement,
  panel: DrawnTable,
  box: ScreenRect,
  table: { readonly fontPx: number; readonly sizing: ColumnSizing; readonly isKept: boolean },
): void {
  drawnPanel.setAttribute('style', boxStyle(box) + windowStyle())
  const drawnTable = tableBoxIn(drawnPanel)
  if (drawnTable === null) return
  if (table.isKept) {
    columnWidthsRewrittenInPlace(drawnTable, panel.columns.map((column) => columnWidthPx(column, table.sizing)), table.fontPx)
    return
  }
  const redrawn = searchTableElement(host, panel, table.fontPx, table.sizing)
  drawnTable.replaceWith(redrawn)
  pinFixedColumns(redrawn)
}

// Spec: SV-18, SV-6, MC-8
// Why: a width moves no row; the fixed lefts move only when a fixed column stands right of a changed one.
/** @purity non-pure */
function columnWidthsRewrittenInPlace(tableBox: Element, widths: readonly number[], fontPx: number): void {
  const headings = [...tableBox.querySelectorAll('thead th')]
  const changed = widths.flatMap((width, at) => (Number(headings[at]?.getAttribute('data-width')) === width ? [] : [at]))
  const table = tableBox.querySelector('table')
  if (changed.length === 0 || table === null || headings.length !== widths.length) return
  const columns = tableBox.querySelectorAll('col')
  for (const at of changed) {
    columns[at]?.setAttribute('style', `width:${widths[at]}px;`)
    headings[at]?.setAttribute('data-width', String(widths[at]))
  }
  table.setAttribute('style', TABLE_STYLE + `width:${widths.reduce((sum, one) => sum + one, 0)}px;font-size:${fontPx}px;`)
  const firstChanged = changed[0] ?? widths.length
  if (headings.some((cell, at) => at > firstChanged && cell.hasAttribute(FIXED_COLUMN_ATTRIBUTE))) pinFixedColumns(tableBox)
}

// Why: the heading's IC-122 and the drawn filter both name their column; isEntryWanted tells them apart (SV-7).
/** @purity semi-pure-mutable */
function filterColumnAbove(start: Element | null, layer: Element, isEntryWanted: boolean): string | null {
  for (let node: Element | null = start; node !== null && node !== layer; node = node.parentElement) {
    const column = node.getAttribute(SEARCH_FILTER_COLUMN_ATTRIBUTE)
    const isEntry = node.getAttribute(ENTRY_ICON_ATTRIBUTE) === FILTER_ENTRY
    if (column !== null && isEntry === isEntryWanted) return column
  }
  return null
}

// Spec: IF-9, SV-7, IC-122, IC-125, IC-126
/** @purity semi-pure-mutable */
function withPressedWindowFilter(answer: ScreenPart | null, first: Element | null, layer: Element): ScreenPart | null {
  if (answer === null || first === null || !layer.contains(first)) return answer
  const column = filterColumnAbove(first, layer, true)
  const listed = withListedValues(answer, layer)
  const inMenu = filterColumnAbove(first, layer, false) === null ? listed : { ...listed, isInFilterMenu: true }
  return column === null ? inMenu : { ...inMenu, searchFilterColumn: column }
}

// Spec: SV-7, IF-9
/** @purity semi-pure-mutable */
function filterChangeOf(control: HTMLInputElement | null, layer: Element, visibilityColumn: string): SearchFilterChange | null {
  if (control === null || typeof control.getAttribute !== 'function') return null
  const pick = fixPickOf(control)
  if (pick !== null) return pick
  const shown = shownChangeOf(control, layer, visibilityColumn)
  if (shown !== null) return shown
  const column = filterColumnAbove(control.parentElement, layer, false)
  if (column === null) return null
  const value = control.getAttribute(SEARCH_FILTER_VALUE_ATTRIBUTE)
  if (value !== null) return { kind: 'value', column, value, isShown: control.checked }
  const bound = control.getAttribute(SEARCH_FILTER_BOUND_ATTRIBUTE)
  if (bound !== 'since' && bound !== 'until') return null
  return { kind: 'bound', column, bound, day: control.value === '' ? null : control.value }
}

// Spec: RW-16, FM-1, FM-8
/** @purity semi-pure-mutable */
function fixPickOf(control: HTMLInputElement): SearchFilterChange | null {
  const key = control.getAttribute(DELAY_FIX_KEY_ATTRIBUTE)
  const fixPart = control.getAttribute(DELAY_FIX_PART_ATTRIBUTE)
  if (key === null || (fixPart !== 'check' && fixPart !== 'choice' && fixPart !== 'date')) return null
  const value = fixPart === 'check' ? (control.checked ? '\u2713' : '') : control.value
  return { kind: 'fixPick', column: fixPart === 'check' ? FIX_CHECK_COLUMN : FIX_AFTER_COLUMN, key, part: fixPart, value }
}

// Spec: FM-1, FM-8
// Why: a tick whose row has no choice made yet is refused; this names that row's list, or null when the tick stands.
/** @purity semi-pure-mutable */
function unchosenListOfTick(control: HTMLInputElement | null, layer: Element): HTMLSelectElement | null {
  if (control === null || typeof control.getAttribute !== 'function' || control.getAttribute(DELAY_FIX_PART_ATTRIBUTE) !== 'check') return null
  const key = control.getAttribute(DELAY_FIX_KEY_ATTRIBUTE)
  const list = [...layer.querySelectorAll<HTMLSelectElement>(`[${DELAY_FIX_KEY_ATTRIBUTE}]`)]
    .find((one) => one.getAttribute(DELAY_FIX_KEY_ATTRIBUTE) === key && one.getAttribute(DELAY_FIX_PART_ATTRIBUTE) === 'choice')
  return list === undefined || isChoiceMade(list) ? null : list
}

// Spec: FM-1, FM-8
// Trap: the host flipped the box before this listener, so a refused tick is put back; showPicker may be absent or throw.
/** @purity non-pure */
function refuseTick(control: HTMLInputElement, list: HTMLSelectElement): void {
  control.checked = false
  list.focus()
  try {
    ;(list as { showPicker?: () => void }).showPicker?.()
  } catch {
    // Why: a host that refuses to open the picker (no user activation) leaves the list focused; the person opens it.
  }
}

/** @purity semi-pure-mutable */
function isChoiceMade(list: HTMLSelectElement): boolean {
  if (typeof list.value === 'string' && list.value !== '') return true
  return [...list.querySelectorAll('option')].some((one) => one.getAttribute('selected') !== null && one.getAttribute('value') !== '')
}

/** @purity pure */
function visibilityKeyFrom(written: string): VisibilityKey {
  return written === UNASSIGNED_ROW_KEY ? UNASSIGNED_ROW_KEY : Number(written)
}

// Spec: SQ-10, DT-8, RQ-1, TV-2
// Why: the heading's box names every listed row, so a check leaves the rows not listed; its clear takes every row (SQ-10).
/** @purity semi-pure-mutable */
function shownChangeOf(control: HTMLInputElement, layer: Element, column: string): SearchFilterChange | null {
  const one = control.getAttribute(VISIBILITY_KEY_ATTRIBUTE)
  if (one !== null) return { kind: 'shown', column, keys: [visibilityKeyFrom(one)], isShown: control.checked }
  if (control.getAttribute(SHOWN_ALL_ATTRIBUTE) === null) return null
  const listed = [...layer.querySelectorAll(`[${VISIBILITY_KEY_ATTRIBUTE}]`)].map((box) => visibilityKeyFrom(box.getAttribute(VISIBILITY_KEY_ATTRIBUTE) ?? ''))
  const fixKeys = [...layer.querySelectorAll(`[${DELAY_FIX_PART_ATTRIBUTE}="check"]`)].map((box) => box.getAttribute(DELAY_FIX_KEY_ATTRIBUTE) ?? '')
  return { kind: 'shown', column, keys: listed, isShown: control.checked, isHeading: true, fixKeys }
}

// Why: input, the one event T-078 lets this layer hear; a check mark or a whole date is settled (IF-9, SV-7).
/** @purity non-pure */
export function filterChangeWatch(layer: HTMLElement, onChanged: () => void, visibilityColumn: string): { readonly takeFilterChanges: () => readonly SearchFilterChange[] } {
  let changes: readonly SearchFilterChange[] = []
  layer.addEventListener('input', /** @purity non-pure */ (event: Event) => {
    const unchosen = unchosenListOfTick(event.target as HTMLInputElement | null, layer)
    if (unchosen !== null) return refuseTick(event.target as HTMLInputElement, unchosen)
    const change = filterChangeOf(event.target as HTMLInputElement | null, layer, visibilityColumn)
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

type FocusMark = readonly (readonly [string, string | null])[]

// Why: the window itself holds the focus after an Esc has left its text field (IN-4, CR-874).
const WINDOW_FOCUS_MARK: FocusMark = [['window', 'true']]

// Spec: IN-4, SV-14
/** @purity semi-pure-mutable */
function focusMarkIn(host: Document, layer: Element): FocusMark | null {
  const active = (host as Partial<Document>).activeElement ?? null
  if (active === null || !isInside(layer, active)) return null
  if (active === layer.firstElementChild) return WINDOW_FOCUS_MARK
  return FOCUS_MARKS.map((name) => [name, active.getAttribute(name)] as const)
}

/** @purity pure */
function isSameFocusMark(one: FocusMark, other: FocusMark | null): boolean {
  return other !== null && one.length === other.length && one.every(([name, value], at) => other[at]?.[0] === name && other[at]?.[1] === value)
}

// Spec: IN-4
// Why: the window root takes the focus without a ring; it is no control, only the holder of the field (CR-874).
/** @purity non-pure */
function focusWindowRoot(layer: Element): void {
  const root = layer.firstElementChild as HTMLElement | null
  if (root === null || typeof root.focus !== 'function') return
  root.tabIndex = -1
  root.style.outline = 'none'
  root.focus({ preventScroll: true })
}

// Why: a redraw drops the focused control; focus goes back inside, so IN-4 still reads the panel (JDG-633).
/** @purity non-pure */
function focusKeptIn(host: Document, layer: Element, mark: FocusMark | null): void {
  if (mark === null || isInside(layer, (host as Partial<Document>).activeElement ?? null)) return
  focusTwinIn(layer, mark)
}

/** @purity non-pure */
function focusTwinIn(layer: Element, mark: FocusMark): void {
  if (mark === WINDOW_FOCUS_MARK) return focusWindowRoot(layer)
  const controls = [...layer.querySelectorAll<HTMLElement>('input, button, select')]
  const twin = controls.find((node) => mark.every(([name, value]) => node.getAttribute(name) === value))
  const target = twin ?? layer.querySelector<HTMLElement>(`[${SEARCH_WORD_FIELD_ATTRIBUTE}]`)
  target?.focus()
}

// Spec: IN-4, SV-14
/** @purity non-pure */
function drawnKeepingFocus(host: Document, layer: Element, drawIt: () => void): void {
  const mark = (layer.firstElementChild ?? null) === null ? null : focusMarkIn(host, layer)
  drawIt()
  focusKeptIn(host, layer, mark)
}

// Spec: SV-7, IF-9
/** @purity non-pure */
function filterSearchKeeper(layer: HTMLElement): (menu: TableWindowView['filterMenu']) => void {
  let held: { readonly column: string; readonly text: string } | null = null
  layer.addEventListener('input', /** @purity non-pure */ (event: Event) => {
    const field = event.target as HTMLInputElement | null
    if (field === null || typeof field.getAttribute !== 'function' || field.getAttribute(SEARCH_FILTER_SEARCH_ATTRIBUTE) === null) return
    const column = layer.querySelector(`[${FILTER_MENU_ATTRIBUTE}]`)?.getAttribute(SEARCH_FILTER_COLUMN_ATTRIBUTE) ?? null
    held = column === null ? null : { column, text: field.value }
    narrowFilterList(layer, field.value)
  })
  return /** @purity non-pure */ (menu) => {
    if (menu === null || menu.kind !== 'values' || held?.column !== menu.column) {
      held = null
      return
    }
    const field = layer.querySelector<HTMLInputElement>(`[${SEARCH_FILTER_SEARCH_ATTRIBUTE}]`)
    if (field !== null) field.value = held.text
    narrowFilterList(layer, held.text)
  }
}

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

const TEXT_ENTRY_TYPES: ReadonlySet<string> = new Set(['', 'text', 'search'])

// Spec: IN-4, IF-9
// Why: a field that takes typed characters; a check box or a date picker is no field the IN-4 field rung stands on.
/** @purity semi-pure-mutable */
function textEntryIn(host: Document, layer: Element): HTMLInputElement | HTMLTextAreaElement | null {
  const active = (host as Partial<Document>).activeElement ?? null
  if (active === null || !isInside(layer, active) || typeof active.getAttribute !== 'function') return null
  if (active.tagName === 'TEXTAREA') return active as HTMLTextAreaElement
  if (active.tagName !== 'INPUT') return null
  return TEXT_ENTRY_TYPES.has((active.getAttribute('type') ?? '').toLowerCase()) ? (active as HTMLInputElement) : null
}

// Spec: IN-4, IF-9, SV-2, SV-7
// Why: the IN-4 field rung takes the field back to the value it had when the focus came in, and leaves the
// field for the window that holds it; the surface does this only when the shell's rung asks (CR-874).
// Trap: no focus listener (T-078 lets this layer hear text entry only); the shell asks on every input, before
// the browser puts the key in the field, so the first ask after the focus came in reads the value before typing.
/** @purity non-pure */
export function textEntryKeeper(host: Document, layer: HTMLElement) {
  let held: { readonly mark: FocusMark; readonly value: string } | null = null
  return {
    /** @purity non-pure */
    noteTextEntryFocus(): boolean {
      const field = textEntryIn(host, layer)
      const mark = field === null ? null : focusMarkIn(host, layer)
      if (field === null || mark === null) held = null
      else if (held === null || !isSameFocusMark(held.mark, mark)) held = { mark, value: field.value }
      return field !== null
    },
    /** @purity non-pure */
    takeBackTextEntry(): boolean {
      const field = textEntryIn(host, layer)
      if (field === null) return false
      const before = held !== null && isSameFocusMark(held.mark, focusMarkIn(host, layer)) ? held.value : field.value
      held = null
      if (field.value !== before) {
        field.value = before
        // Why: the watchers hear the taken-back word as typed, so the table is built again for it (SV-5).
        field.dispatchEvent(new Event('input', { bubbles: true }))
      }
      focusWindowRoot(layer)
      return true
    },
  }
}

// Spec: SV-7, SV-18
/** @purity pure */
export function tableKeyOf(table: DrawnTable, fontPx: number, filterMenu: unknown): string {
  return JSON.stringify([table.rows, table.columns.map((column) => ({ ...column, width: null })), fontPx, filterMenu])
}

// Spec: SV-6, SV-7, SV-9
// Trap: the typed filter word goes back before the filter is placed; it narrows the list the placing measures.
/** @purity non-pure */
function placeDrawnPanel(
  layer: HTMLElement,
  drawn: HTMLElement,
  panel: TableWindowView,
  keepFilterSearch: (menu: TableWindowView['filterMenu']) => void,
): void {
  layer.replaceChildren(drawn)
  const tableBox = tableBoxIn(drawn)
  if (panel.shown !== 'minimized' && tableBox !== null) pinFixedColumns(tableBox)
  keepFilterSearch(panel.filterMenu)
  placeFilterMenu(drawn)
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

// Spec: FR-151, SV-5, SV-9, SV-16, SV-18, IF-9
// Trap: the table alone when nothing else moved; a rebuilt word field loses the caret and the typed word.
/** @purity non-pure */
export function searchPanelPainter(host: Document, layer: HTMLElement, onWordTyped: () => void, identity = SEARCH_PANEL_IDENTITY) {
  let frameDrawn = ''
  let tableDrawn = ''
  let placed: PlacedWindow | null = null
  const typedWord = typedWordWatch(layer, onWordTyped)
  const filterChanges = filterChangeWatch(layer, onWordTyped, identity.visibilityColumn)
  const keepFilterSearch = filterSearchKeeper(layer)
  const textEntry = textEntryKeeper(host, layer)
  const sizes = tableSizingKeeper(host, layer)

  /** @purity non-pure */
  const draw: PanelDraw = (panel, isChanged, anchorsOf) => {
    if (isChanged) drawnKeepingFocus(host, layer, () => drawPanel(panel, anchorsOf))
  }

  /** @purity non-pure */
  function drawPanel(panel: TableWindowView | null | undefined, anchorsOf: () => Map<string, HTMLElement>): void {
    placed = panel === null || panel === undefined ? null : panelPlacedOf(panel, identity.window)
    if (panel === null || panel === undefined || placed === null) {
      frameDrawn = ''
      sizes.forget()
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
      redrawInPlace(host, drawnPanel, panel, placed.box, { fontPx, sizing, isKept: isTableKept })
      return
    }
    frameDrawn = frameKey
    const drawn = searchPanelElement(host, panel, { box: placed.box, fontPx, sizing }, anchorsOf(), identity.role)
    placeDrawnPanel(layer, drawn, panel, keepFilterSearch)
  }

  return {
    draw: drawnWithRowRevealed(layer, draw),
    takeWord: typedWord.takeTypedWord,
    takeFilterChanges: filterChanges.takeFilterChanges,
    answerAt: (asked: PointAsked): ScreenPart | null =>
      withPressedWindowFilter(tableWindowPartAt(layer.firstElementChild, placed, asked, identity.role, sizes.floorDrawn()), asked.first, layer),
    focusWord: (): boolean => focusSearchWordIn(layer),
    noteTextEntryFocus: textEntry.noteTextEntryFocus,
    takeBackTextEntry: textEntry.takeBackTextEntry,
  }
}

/** @purity semi-pure-mutable */
function isInside(layer: Element, node: Element | null): boolean {
  return node !== null && layer.contains(node)
}
