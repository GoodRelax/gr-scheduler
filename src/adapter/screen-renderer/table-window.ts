// File: ScreenRenderer: What the three table windows share: column views, the one open filter, its menu, the Visibility column and the Schedule Filter (T-330, T-346, T-370, T-353).
// @unit      UF-193  (docs/spec/05-07-design.md, table T-075)
// @component ScreenRenderer, layer Adapter (table T-062)
// @purity    pure

import {
  dayOf,
  dayOfInstant,
  shownDayOf,
  isSearchWordFound,
  shownInstantReader,
  startSideOf,
  type CalendarDay,
  type DateTimeSide,
  type ReadInstantOnSide,
  type ScheduleData,
} from '../../entity/document-model/schedule/schedule'
import { clockTextOf } from '../../entity/layout-engine/schedule-layout/schedule-layout'
import { markerGlyphSvg } from '../svg-renderer/svg-renderer'
import {
  VISIBILITY_TABLES,
  tableViewOf,
  type SearchWindowSession,
  type TableView,
  type TableRowVisibility,
  type VisibilityTable,
} from '../../use-case/advance-screen-session/advance-screen-session'
import { SETTINGS_CONSTANTS, type DocumentSettings } from '../../entity/document-model/document-settings/document-settings'
import {
  HIDE_VALUE,
  SHOW_VALUE,
  storedColumnOf,
  shownFiltersOf,
  storedFilterOf,
  storedSortOf,
  type ColumnFilter,
  type ColumnSort,
  type SearchColumn,
} from './search-table-filters'
import displayWords from './display-words.json'
import iconRoster from './icon-roster.json'
import type { CommandItem, DisplayLanguage, IconId } from './screen-renderer'
import type { WindowSizeMode } from './window-box'
import { iconLabel } from './tooltips'

export type TableWindowSession = Omit<SearchWindowSession, 'table' | 'textSizeStep'>

// Why: held by the shell and never saved (FR-134, FR-099 MUST NOT); the text size is the search panel's (S-429).
export interface TableWindowState {
  readonly shown: WindowSizeMode
  readonly panel: TableWindowSession
  readonly isInFront: boolean
}

// Why: the word is the window's; the column filters, sort and Visibility column are the document's view (FR-151).
export interface TableLook {
  readonly word: string
  readonly view: TableView
}

// Why: { window: null } is a close; the view is the same reference unless the entry changed it.
export interface WindowStep {
  readonly window: TableWindowState | null
  readonly view: TableView
}

// Why: the (Unassigned) row has no Resource.uid, so its key is a word no uid can equal.
export const UNASSIGNED_ROW_KEY = 'unassigned'

export type VisibilityKey = number | typeof UNASSIGNED_ROW_KEY

const MINIMIZE_ENTRY: IconId = 'IC-129'
const MAXIMIZE_ENTRY: IconId = 'IC-130'
const RESTORE_ENTRY: IconId = 'IC-131'
const CLOSE_ENTRY: IconId = 'IC-52'
const FILTER_ENTRY: IconId = 'IC-122'
const SORT_ASCENDING_ENTRY: IconId = 'IC-123'
const SORT_DESCENDING_ENTRY: IconId = 'IC-124'
const SHOW_ALL_ENTRY: IconId = 'IC-125'
const HIDE_ALL_ENTRY: IconId = 'IC-126'
const CLEAR_ENTRY: IconId = 'IC-153'
const SCHEDULE_FILTER_ENTRY: IconId = 'IC-143'

const SORT_DIRECTIONS: { readonly [entry: IconId]: ColumnSort['direction'] } = {
  [SORT_ASCENDING_ENTRY]: 'ascending',
  [SORT_DESCENDING_ENTRY]: 'descending',
}

export interface DateBounds {
  readonly min: string
  readonly max: string
}

// Spec: S-119, S-120
// Why: a slip such as the year 0026 would stop every later frame; the last day also keeps the host's year to four digits.
export const ACCEPTED_DATE_BOUNDS: DateBounds = { min: SETTINGS_CONSTANTS.importMinDate, max: SETTINGS_CONSTANTS.importMaxDate }

const DATE_SEPARATOR = '/'

const DATE_PART_DIGITS: readonly number[] = [4, 2, 2]

const FILTER_SEARCH_HINT = displayWords.searchWindow.find((entry) => entry.part === 'filterSearch')?.text
// Why: VISIBILITY_TABLES is in the order T-109 lists the surfaces of IC-143 in, the order the band names them (TV-11).
const TABLE_SURFACES: readonly string[] = iconRoster.icons.find((row) => row.specTableRowId === SCHEDULE_FILTER_ENTRY)?.surfaces ?? []

const SURFACE_HEADINGS = new Map(displayWords.surfaces.map((entry) => [entry.name, entry.heading]))
const PANEL_WORDS = new Map(displayWords.searchWindow.map((entry) => [entry.part, entry.text]))
export const NO_NAME_WORD = displayWords.searchWindow.find((entry) => entry.part === 'noName')?.text

const DATE_FROM_WORD = displayWords.searchWindow.find((entry) => entry.part === 'dateFrom')?.text
const DATE_TO_WORD = displayWords.searchWindow.find((entry) => entry.part === 'dateTo')?.text

export type MarkGlyph = Parameters<typeof markerGlyphSvg>[0] | 'suspicion' | 'omission' | 'settled'

export const MARK_COLOR_ROWS: readonly string[] = [
  'S-161', 'S-162', 'S-326', 'S-327', 'S-663', 'S-385', 'S-386', 'S-387', 'S-388', 'S-389', 'S-390',
]

/** @purity pure */
export function markColorVariableOf(specTableRowId: string): string {
  return `--gr-mark-${specTableRowId}`
}

// Spec: T-774, S-326, S-327, S-661, S-662, S-663
/** @purity pure */
function settledFaceSvg(): string {
  const { face, eyes, eyeRadius, mouth, mouthWidth } = NOT_STORED_REPORT_MARK_SHAPES['S-661']
  const { tear, edgeWidth } = NOT_STORED_REPORT_MARK_SHAPES['S-662']
  const ink = `var(${markColorVariableOf('S-327')})`
  return '<svg viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true">' +
    `<circle cx="${face.x}" cy="${face.y}" r="${face.radius}" fill="var(${markColorVariableOf('S-326')})"/><g fill="${ink}">` +
    eyes.map((eye) => `<circle cx="${eye.x}" cy="${eye.y}" r="${eyeRadius}"/>`).join('') + '</g>' +
    `<path d="${mouth}" fill="none" stroke="${ink}" stroke-width="${mouthWidth}" stroke-linecap="round"/>` +
    `<path d="${tear}" fill="var(${markColorVariableOf('S-663')})" stroke="var(--gr-ground)" stroke-width="${edgeWidth}"/></svg>`
}

// Spec: SQ-5, DT-1, DT-11, RW-4, T-774
/** @purity pure */
export function statusGlyphSvg(symbol: MarkGlyph): string {
  if (symbol === 'settled') return settledFaceSvg()
  if (symbol === 'suspicion' || symbol === 'omission') {
    return '<svg viewBox="0 0 1 1" width="1em" height="1em" aria-hidden="true">' +
      `<path d="${NOT_STORED_REPORT_MARK_SHAPES[symbol === 'suspicion' ? 'S-658' : 'S-659']}" fill="none" stroke="currentColor" ` +
      'stroke-width="var(--report-mark-stroke)" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  }
  return markerGlyphSvg(symbol, (specTableRowId) => `var(${markColorVariableOf(specTableRowId)})`)
}

/** @purity pure */
export function isFilterValueListed(label: string, typed: string): boolean {
  return isSearchWordFound(label, typed)
}

// Why: width null is the default: T-206's row, or measured by the surface when widthSamples is not null.
export interface SearchColumnView {
  readonly column: SearchColumn
  readonly heading: string
  readonly isFixed: boolean
  readonly filterEntry: CommandItem
  readonly width: number | null
  readonly isFiltered: boolean
  readonly widthSamples: readonly string[] | null
}

export interface SearchFilterValueView {
  readonly value: string
  readonly label: string
  readonly isShown: boolean
}

export type SearchFilterMenuView =
  | {
      readonly kind: 'values'
      readonly column: SearchColumn
      readonly values: readonly SearchFilterValueView[]
      readonly entries: readonly CommandItem[]
      readonly searchHint: string
    }
  | {
      readonly kind: 'dates'
      readonly column: SearchColumn
      readonly from: string | null
      readonly to: string | null
      readonly fromWord: string
      readonly toWord: string
      readonly dateBounds?: DateBounds
      readonly entries: readonly CommandItem[]
    }

// Why: each change names its column, so a change the host raised for a filter no longer open is dropped.
export type SearchFilterChange =
  | { readonly kind: 'value'; readonly column: SearchColumn; readonly value: string; readonly isShown: boolean }
  | {
      readonly kind: 'bound'
      readonly column: SearchColumn
      readonly bound: 'since' | 'until'
      readonly day: string | null
    }
  | {
      readonly kind: 'shown'
      readonly column: SearchColumn
      readonly keys: readonly VisibilityKey[]
      readonly isShown: boolean
      readonly isHeading?: true
      readonly fixKeys?: readonly string[]
    }
  | { readonly kind: 'fixPick'; readonly column: SearchColumn; readonly key: string; readonly part: 'check' | 'choice' | 'date'; readonly value: string }

export interface ScheduleFilterBarView {
  readonly text: string
  readonly scheduleFilterOffLabel: string
}

export interface EntryRefusal {
  readonly icon: IconId
  readonly reason: string
}

export interface WindowTable {
  readonly columns: readonly SearchColumn[]
  readonly fixedCount: number
  readonly headingOf: (column: SearchColumn) => string
  readonly isDateColumn: (column: SearchColumn) => boolean
  readonly valuesOf: (column: SearchColumn) => readonly string[]
  readonly labelOf: (column: SearchColumn, value: string) => string
  readonly widthSamplesOf?: (column: SearchColumn) => readonly string[] | null
  readonly checkColumn?: SearchColumn
}

/** @purity pure */
export function wordOf(held: { readonly [L in DisplayLanguage]: string } | undefined, language: DisplayLanguage): string {
  return held === undefined ? '' : held[language]
}

/** @purity pure */
export function entryOf(icon: IconId, language: DisplayLanguage, isChosen = false, label?: string): CommandItem {
  const word = label ?? iconLabel(icon, language)
  return { icon, isEnabled: true, isPressed: false, isArmed: false, isChosen, label: word }
}

/** @purity pure */
export function windowTitleEntriesOf(shown: WindowSizeMode, language: DisplayLanguage): readonly CommandItem[] {
  const maximize = shown === 'maximized' ? RESTORE_ENTRY : MAXIMIZE_ENTRY
  return [entryOf(MINIMIZE_ENTRY, language), entryOf(maximize, language), entryOf(CLOSE_ENTRY, language)]
}

// Spec: WB-2, WB-3, WB-5, IC-52
// Why: null is a close; undefined is an entry of no title row, which the window leaves to others.
/** @purity pure */
export function windowSizeModeAfterEntry(shown: WindowSizeMode, entry: IconId): WindowSizeMode | null | undefined {
  if (entry === MINIMIZE_ENTRY) return shown === 'minimized' ? 'normal' : 'minimized'
  if (entry === MAXIMIZE_ENTRY) return 'maximized'
  if (entry === RESTORE_ENTRY) return 'normal'
  return entry === CLOSE_ENTRY ? null : undefined
}

/** @purity pure */
function isTableDrawn(shown: WindowSizeMode | null): shown is WindowSizeMode {
  return shown !== null && shown !== 'minimized'
}

/** @purity pure */
function dayText(day: CalendarDay): string {
  return [day.year, day.month, day.day].map((part, at) => String(part).padStart(DATE_PART_DIGITS[at] ?? 0, '0')).join(DATE_SEPARATOR)
}

/** @purity pure */
export function dateText(stored: string | null | undefined): string {
  const day = dayOf(stored ?? null)
  return day === null ? '' : dayText(day)
}

// Spec: FR-054, TX-4, IMPS-766
// Why: a held column shows the day its text names on either side, so a finish at 00:00:00 shows that day (MS Project).
/** @purity pure */
export function shownDateText(stored: string | null | undefined): string {
  const day = shownDayOf(stored ?? null)
  return day === null ? '' : dayText(day)
}

// Why: a table cell reads a Task's date-time on its side (WT-5 for a milestone's start) and shows it in the view base.
export interface ShownDateTimes {
  readonly isTimeOfDayVisible: boolean
  readonly instantOf: ReadInstantOnSide
  readonly startSideOf: (taskUid: number) => DateTimeSide
}

export const DATES_ONLY: ShownDateTimes = { isTimeOfDayVisible: false, instantOf: () => null, startSideOf: () => 'start' }

// Spec: TX-4, TX-7, FR-156
/** @purity pure */
export function shownDateTimesOf(schedule: ScheduleData, settings: Pick<DocumentSettings, 'isTimeOfDayVisible' | 'viewTimeZone'>): ShownDateTimes {
  const milestones = new Set((schedule.tasks ?? []).filter((task) => task.milestone === true).map((task) => task.uid))
  const startSide = (taskUid: number): DateTimeSide => startSideOf({ milestone: milestones.has(taskUid) })
  if (settings.isTimeOfDayVisible !== true) return { ...DATES_ONLY, startSideOf: startSide }
  return {
    isTimeOfDayVisible: true,
    instantOf: shownInstantReader(schedule, settings.viewTimeZone),
    startSideOf: startSide,
  }
}

/** @purity pure */
export function dateTimeText(stored: string | null | undefined, times: ShownDateTimes, side: DateTimeSide): string {
  const date = shownDateText(stored)
  const instant = times.isTimeOfDayVisible && date !== '' ? times.instantOf(stored ?? null, side) : null
  return instant === null ? date : `${dayText(dayOfInstant(instant))} ${clockTextOf(instant)}`
}

/** @purity pure */
export function isScheduleFilterAppliedIn(settings: DocumentSettings, table: VisibilityTable): boolean {
  return isFilteredByChecksIn(tableViewOf(settings, table))
}

// Spec: TV-2, TV-8, T-372
interface CheckFields {
  readonly isScheduleFilteredByChecks?: boolean
  readonly isUnassignedChecked?: boolean
  readonly checkedTaskUids?: readonly number[]
  readonly checkedResourceUids?: readonly number[]
}

/** @purity pure */
function checksOf(view: TableRowVisibility): CheckFields {
  return view
}

/** @purity pure */
export function isFilteredByChecksIn(view: TableRowVisibility): boolean {
  return checksOf(view).isScheduleFilteredByChecks === true
}

/** @purity pure */
function isUnassignedCheckedIn(view: TableRowVisibility): boolean {
  return checksOf(view).isUnassignedChecked === true
}

// Spec: JDG-3309
/** @purity pure */
function withKey<V extends TableView>(view: V, key: string, value: unknown): V {
  const next: Record<string, unknown> = { ...view }
  if (value === undefined || value === false || (Array.isArray(value) && value.length === 0)) delete next[key]
  else next[key] = value
  return next as V
}

type HeldTableViews = NonNullable<DocumentSettings['tableWindows']>

type HeldWindowName = keyof HeldTableViews

type HeldTableWindow = NonNullable<HeldTableViews[HeldWindowName]>

const COLUMNS_OF_TABLE: { readonly [T in HeldWindowName]: ReadonlySet<string> } = {
  searchWindow: new Set([
    'diagnosisStatus', 'progressStatus', 'actualToPlannedDurationPercent', 'taskType', 'taskName', 'resourceNames', 'start', 'finish',
    'actualStart', 'actualFinish', 'taskGroupPath', 'text', 'taskGroupName', 'leaderTargetDay',
  ]),
  delayDiagnosisReportWindow: new Set([
    'diagnosisStatus', 'progressStatus', 'resourceNames', 'actualToPlannedDurationPercent', 'taskName', 'planDates', 'actualDates', 'estimatedFinish', 'diagnosisReason', 'taskType',
  ]),
  resourceListWindow: new Set(['resourceName', 'resourceSelectionStatus', 'assignedTaskCount', 'assignedTaskNames']),
}

/** @purity pure */
function heldViewOnColumns<V extends HeldTableWindow>(held: V | undefined, columns: ReadonlySet<string>): V | undefined {
  if (held === undefined) return held
  const filters = held.columnFilters ?? []
  const columnFilters = filters.filter((one) => columns.has(one.column))
  const sort = held.columnSort
  const isSortKept = sort === undefined || columns.has(sort.column)
  if (columnFilters.length === filters.length && isSortKept) return held
  const next: Record<string, unknown> = { ...held, columnFilters }
  if (columnFilters.length === 0) delete next['columnFilters']
  if (!isSortKept) delete next['columnSort']
  return next as V
}

// Spec: OP-18, T-372, S-635, S-636, S-637
// Why: a column filter or sort on a column its table does not hold is dropped silently, never refused; the same views back when none goes.
/** @purity pure */
export function tableViewsOnTheirColumns(views: HeldTableViews): HeldTableViews {
  const kept = {
    searchWindow: heldViewOnColumns(views.searchWindow, COLUMNS_OF_TABLE.searchWindow),
    delayDiagnosisReportWindow: heldViewOnColumns(views.delayDiagnosisReportWindow, COLUMNS_OF_TABLE.delayDiagnosisReportWindow),
    resourceListWindow: heldViewOnColumns(views.resourceListWindow, COLUMNS_OF_TABLE.resourceListWindow),
  }
  const names = Object.keys(COLUMNS_OF_TABLE) as HeldWindowName[]
  if (names.every((name) => kept[name] === views[name])) return views
  return Object.fromEntries(Object.entries(kept).filter(([, held]) => held !== undefined)) as HeldTableViews
}

/** @purity pure */
export function tableColumnsOf(
  panel: TableWindowSession,
  view: TableView,
  table: WindowTable,
  language: DisplayLanguage,
): readonly SearchColumnView[] {
  const filtered = new Set(shownFiltersOf(view.columnFilters, table.columns).filter(isWorkingFilter).map((one) => one.column))
  return table.columns.map((column, at) => ({
    column,
    heading: table.headingOf(column),
    isFixed: at < table.fixedCount,
    filterEntry: entryOf(FILTER_ENTRY, language),
    width: panel.columnWidths[column] ?? null,
    isFiltered: filtered.has(column) && table.checkColumn !== column,
    widthSamples: table.widthSamplesOf?.(column) ?? null,
  }))
}

// Why: a sort alone is not a filter, so it paints no heading (JDG-1807).
/** @purity pure */
export function isWorkingFilter(filter: ColumnFilter): boolean {
  return filter.hiddenValues.length > 0 || filter.fromDate !== null || filter.toDate !== null
}

/** @purity pure */
function hasColumnViews(view: TableView): boolean {
  return (view.columnFilters ?? []).length > 0 || view.columnSort !== undefined
}

// Spec: SV-1, RW-2, IC-153, FR-092
/** @purity pure */
export function clearEntryOf(view: TableView, language: DisplayLanguage): CommandItem {
  return { ...entryOf(CLEAR_ENTRY, language), isEnabled: hasColumnViews(view) }
}

// Spec: SV-1, RW-2, IC-153, UN-20
// Why: the Visibility column and the Schedule Filter stay; IC-153 clears the column filters and the sort only.
/** @purity pure */
export function tableWithViewsCleared(view: TableView): TableView {
  if (!hasColumnViews(view)) return view
  return withKey(withKey(view, 'columnFilters', undefined), 'columnSort', undefined)
}

/** @purity pure */
export function panelWithFilterShut<P extends TableWindowSession>(panel: P): P {
  return panel.filters.open === null ? panel : { ...panel, filters: { ...panel.filters, open: null } }
}

/** @purity pure */
export function isClearEntry(entry: IconId): boolean {
  return entry === CLEAR_ENTRY
}

// Spec: SV-7, SV-14
/** @purity pure */
export function openFilterIn(panel: TableWindowSession, shown: WindowSizeMode | null, table: WindowTable): SearchColumn | null {
  const open = panel.filters.open
  if (open === null || !isTableDrawn(shown) || !table.columns.includes(open)) return null
  return open
}

/** @purity pure */
function columnFilterOf(view: TableView, column: SearchColumn, table: WindowTable): ColumnFilter {
  const held = shownFiltersOf(view.columnFilters, table.columns).find((one) => one.column === column)
  return held ?? { column, hiddenValues: [], fromDate: null, toDate: null }
}

// Spec: SV-7
/** @purity pure */
export function tableFilterMenuOf(
  view: TableView,
  column: SearchColumn,
  table: WindowTable,
  language: DisplayLanguage,
): SearchFilterMenuView {
  const filter = columnFilterOf(view, column, table)
  const sorts = [entryOf(SORT_ASCENDING_ENTRY, language), entryOf(SORT_DESCENDING_ENTRY, language)]
  if (table.isDateColumn(column)) {
    const words = { fromWord: wordOf(DATE_FROM_WORD, language), toWord: wordOf(DATE_TO_WORD, language) }
    return { kind: 'dates', column, from: filter.fromDate, to: filter.toDate, ...words, dateBounds: ACCEPTED_DATE_BOUNDS, entries: sorts }
  }
  const hidden = new Set(filter.hiddenValues)
  const values = table.valuesOf(column).map((value) => ({
    value,
    label: table.labelOf(column, value),
    isShown: !hidden.has(value),
  }))
  const shows = [entryOf(SHOW_ALL_ENTRY, language), entryOf(HIDE_ALL_ENTRY, language)]
  return { kind: 'values', column, values, entries: [...shows, ...sorts], searchHint: wordOf(FILTER_SEARCH_HINT, language) }
}

/** @purity pure */
export function tableWithColumnWidth<P extends TableWindowSession>(panel: P, column: SearchColumn, width: number): P {
  if (panel.columnWidths[column] === width) return panel
  return { ...panel, columnWidths: { ...panel.columnWidths, [column]: width } }
}

// Spec: SV-7
// Why: a filter that hides nothing and bounds nothing is dropped, so the held filters list only working ones.
/** @purity pure */
function withColumnFilter(view: TableView, filter: ColumnFilter): TableView {
  const others = (view.columnFilters ?? []).filter((one) => one.column !== storedColumnOf(filter.column))
  const stored = isWorkingFilter(filter) ? storedFilterOf(filter) : null
  return withKey(view, 'columnFilters', stored === null ? others : [...others, stored])
}

// Spec: SV-7, JDG-3309
/** @purity pure */
export function withShownFilters(view: TableView, filters: readonly ColumnFilter[]): TableView {
  return withKey(view, 'columnFilters', filters.flatMap((one) => storedFilterOf(one) ?? []))
}

// Spec: SV-8
/** @purity pure */
export function withColumnSort(view: TableView, sort: ColumnSort | null): TableView {
  return withKey(view, 'columnSort', sort === null ? undefined : storedSortOf(sort))
}

// Spec: SV-7, SV-8, T-109, UN-20
/** @purity pure */
export function tableAfterFilterEntry(
  panel: TableWindowSession,
  view: TableView,
  shown: WindowSizeMode | null,
  entry: IconId,
  table: WindowTable,
  listed?: readonly string[] | null,
): TableView | null {
  const column = openFilterIn(panel, shown, table)
  if (column === null) return null
  const direction = SORT_DIRECTIONS[entry]
  if (direction !== undefined) return withColumnSort(view, { column, direction })
  if (table.isDateColumn(column)) return null
  const filter = columnFilterOf(view, column, table)
  const reached = listed === undefined || listed === null ? null : new Set(listed)
  const untouched = reached === null ? [] : filter.hiddenValues.filter((value) => !reached.has(value))
  if (entry === SHOW_ALL_ENTRY) return withColumnFilter(view, { ...filter, hiddenValues: untouched })
  if (entry !== HIDE_ALL_ENTRY) return null
  return withColumnFilter(view, { ...filter, hiddenValues: [...untouched, ...(reached ?? table.valuesOf(column))] })
}

// Spec: SV-7, IC-122
/** @purity pure */
export function tableWithFilterOpened<P extends TableWindowSession>(
  panel: P,
  shown: WindowSizeMode | null,
  column: SearchColumn,
  table: WindowTable,
): P | null {
  if (!isTableDrawn(shown) || !table.columns.includes(column) || table.checkColumn === column) return null
  const open = panel.filters.open === column ? null : column
  return { ...panel, filters: { ...panel.filters, open } }
}

// Spec: SV-7
/** @purity pure */
function boundDayOf(day: string | null): string | null {
  return day === null || dayOf(day) === null ? null : day.trim()
}

// Spec: SV-7, UN-20
/** @purity pure */
export function tableAfterFilterChange(
  panel: TableWindowSession,
  view: TableView,
  shown: WindowSizeMode | null,
  change: SearchFilterChange,
  table: WindowTable,
): TableView | null {
  const column = openFilterIn(panel, shown, table)
  if (change.kind === 'shown' || change.kind === 'fixPick' || column === null || column !== change.column) return null
  if (table.checkColumn === column) return null
  const filter = columnFilterOf(view, column, table)
  if (change.kind === 'bound') {
    if (!table.isDateColumn(column)) return null
    const day = boundDayOf(change.day)
    return withColumnFilter(view, change.bound === 'since' ? { ...filter, fromDate: day } : { ...filter, toDate: day })
  }
  if (table.isDateColumn(column)) return null
  const others = filter.hiddenValues.filter((value) => value !== change.value)
  return withColumnFilter(view, { ...filter, hiddenValues: change.isShown ? others : [...others, change.value] })
}

/** @purity pure */
export function tableWithFilterClosed<P extends TableWindowSession>(panel: P, shown: WindowSizeMode | null, table: WindowTable): P | null {
  if (openFilterIn(panel, shown, table) === null) return null
  return { ...panel, filters: { ...panel.filters, open: null } }
}

// Spec: TV-2
// Why: the resource list holds Resource.uid rows and the other tables Task.uid rows; each list holds the checked rows.
/** @purity pure */
export function shownRowKeysOf(table: VisibilityTable, visibility: TableRowVisibility): readonly number[] {
  const checks = checksOf(visibility)
  return (table === 'resourceListWindow' ? checks.checkedResourceUids : checks.checkedTaskUids) ?? []
}

/** @purity pure */
function withShownRowKeys(table: VisibilityTable, visibility: TableRowVisibility, keys: readonly number[]): TableRowVisibility {
  return withKey(visibility, table === 'resourceListWindow' ? 'checkedResourceUids' : 'checkedTaskUids', keys)
}

/** @purity pure */
export function isRowShown(table: VisibilityTable, visibility: TableRowVisibility, key: VisibilityKey): boolean {
  if (key === UNASSIGNED_ROW_KEY) return isUnassignedCheckedIn(visibility)
  return shownRowKeysOf(table, visibility).includes(key)
}

// Why: null for a value of another column, so a caller keeps its own label.
/** @purity pure */
export function visibilityLabelOf(value: string, language: DisplayLanguage): string | null {
  if (value === SHOW_VALUE) return wordOf(PANEL_WORDS.get('showValue'), language)
  if (value === HIDE_VALUE) return wordOf(PANEL_WORDS.get('hideValue'), language)
  return null
}

// Spec: TV-2, UN-20
// Why: the same view back when no row changes, so the shell writes nothing.
/** @purity pure */
export function tableAfterVisibilityChange(
  table: VisibilityTable,
  view: TableView,
  keys: readonly VisibilityKey[],
  isShown: boolean,
): TableView {
  const shown = shownRowKeysOf(table, view)
  const named = new Set(keys.filter((key): key is number => key !== UNASSIGNED_ROW_KEY))
  const kept = shown.filter((key) => !named.has(key))
  const added = isShown ? [...named].filter((key) => !shown.includes(key)) : []
  const wasUnassignedShown = isUnassignedCheckedIn(view)
  const isUnassignedShown = keys.includes(UNASSIGNED_ROW_KEY) ? isShown : wasUnassignedShown
  const isSame = (isShown ? added.length === 0 : kept.length === shown.length) && isUnassignedShown === wasUnassignedShown
  if (isSame) return view
  return withKey(withShownRowKeys(table, view, isShown ? [...shown, ...added] : kept), 'isUnassignedChecked', isUnassignedShown)
}

// Spec: SQ-10, TV-6, UN-20
// Why: the heading's clear takes every row of the table, the rows out of view included; any other change names its rows.
/** @purity pure */
export function tableAfterShownChange(table: VisibilityTable, view: TableView, change: Extract<SearchFilterChange, { readonly kind: 'shown' }>): TableView {
  if (change.isHeading !== true || change.isShown) return tableAfterVisibilityChange(table, view, change.keys, change.isShown)
  if (shownRowKeysOf(table, view).length === 0 && !isUnassignedCheckedIn(view)) return view
  return withKey(withShownRowKeys(table, view, []), 'isUnassignedChecked', false)
}

/** @purity pure */
export function tableWithScheduleFilterToggled(view: TableView): TableView {
  return withKey(view, 'isScheduleFilteredByChecks', !isFilteredByChecksIn(view))
}

// Spec: TV-8, UN-20
/** @purity pure */
export function tableWithScheduleFilterOff(view: TableView): TableView {
  return isFilteredByChecksIn(view) ? tableWithScheduleFilterToggled(view) : view
}

export type ScheduleFilterReadiness = 'ready' | 'nothingChecked'

/** @purity pure */
export function scheduleFilterReadinessOf(
  table: VisibilityTable,
  visibility: TableRowVisibility,
  rowKeysOf: () => ReadonlySet<number>,
): ScheduleFilterReadiness {
  if (isUnassignedCheckedIn(visibility)) return 'ready'
  const rowKeys = rowKeysOf()
  return shownRowKeysOf(table, visibility).some((key) => rowKeys.has(key)) ? 'ready' : 'nothingChecked'
}

// Spec: TV-5, TV-12, IC-143, EN-8, FR-092, IMPS-1862
/** @purity pure */
export function scheduleFilterEntryOf(visibility: TableRowVisibility, readiness: ScheduleFilterReadiness, language: DisplayLanguage): CommandItem {
  const isScheduleFilterApplied = isFilteredByChecksIn(visibility)
  const entry = entryOf(SCHEDULE_FILTER_ENTRY, language)
  const isEnabled = isScheduleFilterApplied || readiness === 'ready'
  return { ...entry, isEnabled, isPressed: isScheduleFilterApplied, isScheduleFilterApplied: isScheduleFilterApplied }
}

/** @purity pure */
export function scheduleFilterRefusalsOf(entry: CommandItem, readiness: ScheduleFilterReadiness, language: DisplayLanguage): readonly EntryRefusal[] {
  if (entry.icon !== SCHEDULE_FILTER_ENTRY || entry.isEnabled || readiness === 'ready') return []
  return [{ icon: SCHEDULE_FILTER_ENTRY, reason: wordOf(PANEL_WORDS.get(readiness), language) }]
}

/** @purity pure */
export function tableWithScheduleFilterPressed(view: TableView, entry: IconId, readiness: () => ScheduleFilterReadiness): TableView | null {
  if (entry !== SCHEDULE_FILTER_ENTRY) return null
  if (!isFilteredByChecksIn(view) && readiness() !== 'ready') return null
  return tableWithScheduleFilterToggled(view)
}

/** @purity pure */
function tableNamesOf(tables: readonly VisibilityTable[], language: DisplayLanguage): string {
  const named = VISIBILITY_TABLES.filter((table) => tables.includes(table))
  const separator = wordOf(PANEL_WORDS.get('tableNameSeparator'), language)
  return named.map((table) => wordOf(SURFACE_HEADINGS.get(TABLE_SURFACES[VISIBILITY_TABLES.indexOf(table)] ?? ''), language)).join(separator)
}

// Why: tables are those whose Schedule Filter is on; shownTaskCount is the tasks the product draws (TV-1).
/** @purity pure */
export function scheduleFilterBarOf(
  tables: readonly VisibilityTable[],
  schedule: ScheduleData,
  shownTaskCount: number,
  language: DisplayLanguage,
): ScheduleFilterBarView | null {
  if (tables.length === 0) return null
  const text = wordOf(PANEL_WORDS.get('scheduleFilterBar'), language)
    .replace('{tables}', tableNamesOf(tables, language))
    .replace('{total}', String((schedule.tasks ?? []).length))
    .replace('{shown}', String(shownTaskCount))
  return { text, scheduleFilterOffLabel: wordOf(PANEL_WORDS.get('scheduleFilterOff'), language) }
}

// Spec: TV-1, TV-8, TV-11, TV-12, S-635, S-636, S-637
/** @purity pure */
export function scheduleFilterBarIn(
  schedule: ScheduleData,
  settings: DocumentSettings,
  shown: ReadonlySet<number> | null,
  language: DisplayLanguage,
): ScheduleFilterBarView | null {
  const tasks = schedule.tasks ?? []
  const shownTaskCount = shown === null ? tasks.length : tasks.filter((task) => shown.has(task.uid)).length
  const tables = VISIBILITY_TABLES.filter((table) => isScheduleFilterAppliedIn(settings, table))
  return scheduleFilterBarOf(tables, schedule, shownTaskCount, language)
}

// Why: checked while any row of the table is checked, listed or not; the eye reads it too (SQ-10, JDG-2826).
/** @purity pure */
export function visibilityHeadingOf(readiness: ScheduleFilterReadiness): 'checked' | 'empty' {
  return readiness === 'ready' ? 'checked' : 'empty'
}

// Spec: RW-9, RO-9, SV-18, GR-28
/** @purity pure */
export function windowWithColumnWidth(window: TableWindowState, column: SearchColumn, width: number): TableWindowState {
  const panel = tableWithColumnWidth(window.panel, column, width)
  return panel === window.panel ? window : { ...window, panel }
}

/** @purity pure */
export function windowColumnsViewOf(
  window: TableWindowState,
  view: TableView,
  table: WindowTable,
  language: DisplayLanguage,
): { readonly columns: readonly SearchColumnView[]; readonly filterMenu: SearchFilterMenuView | null } {
  const open = openFilterIn(window.panel, window.shown, table)
  return {
    columns: tableColumnsOf(window.panel, view, table, language),
    filterMenu: open === null ? null : tableFilterMenuOf(view, open, table, language),
  }
}

// Spec: T-346, T-370, SV-7, SV-8, WB-2, WB-3, IC-153, IC-143, TV-8, IMPS-626, IMPS-627
// Why: null is an entry the window does not answer; a menu lists the values of the table with no column filter.
/** @purity pure */
export function windowAfterEntry(
  window: TableWindowState,
  view: TableView,
  entry: IconId,
  filterColumn: string | null,
  answers: { readonly readiness: () => ScheduleFilterReadiness; readonly tableOf: (unfiltered: TableView) => WindowTable },
  listed?: readonly string[] | null,
): WindowStep | null {
  const shown = windowSizeModeAfterEntry(window.shown, entry)
  if (shown === null) return { window: null, view: tableWithScheduleFilterOff(view) }
  if (shown !== undefined) return { window: { ...window, shown }, view }
  if (isClearEntry(entry)) return { window: { ...window, panel: panelWithFilterShut(window.panel) }, view: tableWithViewsCleared(view) }
  const filtered = tableWithScheduleFilterPressed(view, entry, answers.readiness)
  if (filtered !== null) return { window, view: filtered }
  return windowAfterFilterEntry(window, view, entry, filterColumn, answers.tableOf, listed)
}

/** @purity pure */
function windowAfterFilterEntry(
  window: TableWindowState,
  view: TableView,
  entry: IconId,
  filterColumn: string | null,
  tableOf: (unfiltered: TableView) => WindowTable,
  listed?: readonly string[] | null,
): WindowStep | null {
  const table = tableOf({ ...view, columnFilters: [] })
  if (entry !== FILTER_ENTRY) {
    const after = tableAfterFilterEntry(window.panel, view, window.shown, entry, table, listed)
    return after === null ? null : { window, view: after }
  }
  const panel = filterColumn === null ? null : tableWithFilterOpened(window.panel, window.shown, filterColumn, table)
  return panel === null ? null : { window: { ...window, panel }, view }
}

// <generated -- do not edit by hand>
// Single source of truth:
//   docs/spec/_source/settings.json (table T-206)
// Rebuild: npm run gen   ||   npm run gen:check fails on drift.
// Spec: T-206, T-774
const NOT_STORED_REPORT_MARK_SHAPES = {
  'S-658': 'M0.72 0.42 A0.3 0.3 0 1 1 0.12 0.42 A0.3 0.3 0 1 1 0.72 0.42 Z M0.64 0.64 L0.92 0.92',
  'S-659': 'M0.5 0.12 H0.12 V0.92 H0.78 V0.64 M0.8 0.07 L0.95 0.22 L0.54 0.63 L0.35 0.67 L0.39 0.48 Z',
  'S-661': {
    face: { x: 12, y: 12, radius: 11.3 },
    eyes: [{ x: 8, y: 9.6 }, { x: 16, y: 9.6 }],
    eyeRadius: 1.7,
    mouth: 'M7.6 18.2 Q11 13.9 14.2 16.6',
    mouthWidth: 2,
  },
  'S-662': { tear: 'M18 11.8 C20 15 21.6 16.6 21.6 18.8 A3.6 3.6 0 0 1 14.4 18.8 C14.4 16.6 16 15 18 11.8 Z', edgeWidth: 1.3 },
} as const
// </generated>
