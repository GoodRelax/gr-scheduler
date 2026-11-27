// File: ScreenRenderer: Applies the search tables' column filters and sort, and lists the values a column's filter offers.
// @unit      UF-181   (docs/spec/05-07-design.md, table T-075)
// @component ScreenRenderer, layer Adapter (table T-062)
// @purity    pure

import {
  compareDays,
  dayOf,
  type CommentBoxSearchRow,
  type SearchRows,
  type TaskSearchRow,
} from '../../entity/document-model/schedule/schedule'
import type { TableView } from '../../use-case/advance-screen-session/advance-screen-session'
import displayWords from './display-words.json'

// Spec: T-331, T-347, T-371
export type SearchColumn = string

// Spec: T-372
export type StoredColumnFilter = NonNullable<TableView['columnFilters']>[number]
export type StoredColumnSort = NonNullable<TableView['columnSort']>
export type StoredColumn = StoredColumnFilter['column']
export type StoredLook = Pick<TableView, 'columnFilters' | 'columnSort'>

// Why: the screen's filter: the row id of the column, the values as shown (the blank among them) and two bounds.
export interface ColumnFilter {
  readonly column: SearchColumn
  readonly hiddenValues: readonly string[]
  readonly fromDate: string | null
  readonly toDate: string | null
}

export interface ColumnSort {
  readonly column: SearchColumn
  readonly direction: StoredColumnSort['direction']
}

export const COMMENT_BOX_SEARCH_COLUMNS: readonly SearchColumn[] = ['SQ-7', 'SQ-8', 'SQ-9']

// Spec: T-331
export const TASK_SEARCH_COLUMNS: readonly SearchColumn[] = displayWords.searchColumns
  .map((entry) => entry.specTableRowId)
  .filter((column) => !COMMENT_BOX_SEARCH_COLUMNS.includes(column))

export const ASSIGNEE_SEPARATOR = ', '

export const TASK_GROUP_PATH_SEPARATOR = ' \u2192 '

export const BLANK_SEARCH_VALUE = ''

const LINE_BREAKS = /\r\n|\r|\n/g

const LINE_BREAK_SPACE = ' '

const STATUS_COLUMN: SearchColumn = 'SQ-5'

export type SearchTaskState = TaskSearchRow['planActualState'] | 'DG-1' | 'DG-2' | 'DG-3' | 'PM-4'

/** @purity pure */
export function searchTaskStateOf(row: Pick<TaskSearchRow, 'progressMarker' | 'planActualState'>): SearchTaskState {
  switch (row.progressMarker) {
    case 'DG-1':
    case 'DG-2':
    case 'DG-3':
    case 'PM-4':
      return row.progressMarker
    default:
      return row.planActualState
  }
}

// Spec: SV-8
const STATES_ASCENDING: readonly SearchTaskState[] = [
  'DG-1',
  'DG-2',
  'DG-3',
  'PM-4',
  'notStarted',
  'inProgress',
  'finished',
  'suspendedResumePlanned',
  'suspendedResumeUnknown',
]

// Spec: SQ-14, SV-8
export type TaskType = 'task' | 'milestone'

export const TASK_TYPES_ASCENDING: readonly TaskType[] = ['task', 'milestone']

/** @purity pure */
export function taskTypeOf(isMilestone: boolean): TaskType {
  return isMilestone ? 'milestone' : 'task'
}

/** @purity pure */
export function compareTaskTypes(a: string, b: string): number {
  return TASK_TYPES_ASCENDING.indexOf(a as TaskType) - TASK_TYPES_ASCENDING.indexOf(b as TaskType)
}

// Spec: SV-7, SV-8, T-331, T-347
export interface TableColumns<Row> {
  readonly values: { readonly [column: SearchColumn]: (row: Row) => readonly string[] }
  readonly dates: { readonly [column: SearchColumn]: (row: Row) => string | null }
  readonly orders?: { readonly [column: SearchColumn]: (a: string, b: string) => number }
}

const PERCENT = '%'

// Spec: SQ-11, DT-3
/** @purity pure */
export function percentText(percent: number | null): string {
  return percent === null ? BLANK_SEARCH_VALUE : `${Math.round(percent)}${PERCENT}`
}

// Spec: SQ-11, DT-3, SV-8
/** @purity pure */
export function comparePercentTexts(a: string, b: string): number {
  return Number.parseFloat(a) - Number.parseFloat(b)
}

// Spec: SQ-7, SV-17
/** @purity pure */
export function searchBodyTextOf(text: string): string {
  return text.replace(LINE_BREAKS, LINE_BREAK_SPACE)
}

const TASK_TABLE: TableColumns<TaskSearchRow> = {
  values: {
    'SQ-1': (row) => [row.name],
    'SQ-2': (row) => (row.assigneeNames.length === 0 ? [BLANK_SEARCH_VALUE] : row.assigneeNames),
    'SQ-5': (row) => [searchTaskStateOf(row)],
    'SQ-14': (row) => [taskTypeOf(row.milestone)],
    'SQ-11': (row) => [percentText(row.percentComplete)],
    'SQ-6': (row) => [row.rowPath.join(TASK_GROUP_PATH_SEPARATOR)],
  },
  dates: {
    'SQ-3': (row) => row.plannedStart,
    'SQ-4': (row) => row.plannedFinish,
    'SQ-12': (row) => row.actualStart,
    'SQ-13': (row) => row.actualFinish,
  },
  orders: {
    'SQ-11': comparePercentTexts,
    'SQ-14': compareTaskTypes,
  },
}

// see SQ-10, DT-8, RQ-1, SV-7, JDG-2811
export const SHOW_VALUE = 'show'
export const HIDE_VALUE = 'hide'

const COMMENT_BOX_TABLE: TableColumns<CommentBoxSearchRow> = {
  values: {
    'SQ-7': (row) => [searchBodyTextOf(row.text)],
    'SQ-8': (row) => [row.taskGroupName],
  },
  dates: {
    'SQ-9': (row) => row.anchorDate,
  },
}

/** @purity pure */
function isColumnOf<Row>(table: TableColumns<Row>, column: SearchColumn): boolean {
  return table.values[column] !== undefined || table.dates[column] !== undefined
}

// Spec: SV-7, T-331
/** @purity pure */
export function isDateSearchColumn(column: SearchColumn): boolean {
  return TASK_TABLE.dates[column] !== undefined || COMMENT_BOX_TABLE.dates[column] !== undefined
}

// Why: code-unit order, not a locale's: SV-8 names no collation, and a host's collation differs by engine.
/** @purity pure */
function compareTexts(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0
}

const STATE_RANKS: ReadonlyMap<string, number> = new Map(STATES_ASCENDING.map((state, rank) => [state, rank]))

/** @purity pure */
function compareStates(a: string, b: string): number {
  return (STATE_RANKS.get(a) ?? STATES_ASCENDING.length) - (STATE_RANKS.get(b) ?? STATES_ASCENDING.length)
}

/** @purity pure */
function valueOrderOf<Row>(table: TableColumns<Row>, column: SearchColumn): (a: string, b: string) => number {
  return table.orders?.[column] ?? (column === STATUS_COLUMN ? compareStates : compareTexts)
}

interface ColumnOrder<Row> {
  readonly isBlank: (row: Row) => boolean
  readonly compare: (a: Row, b: Row) => number
}

/** @purity pure */
function compareDayTexts(a: string | null, b: string | null): number {
  const [left, right] = [dayOf(a), dayOf(b)]
  return left === null || right === null ? 0 : compareDays(left, right)
}

// Spec: SV-8
/** @purity pure */
function columnOrderOf<Row>(table: TableColumns<Row>, column: SearchColumn): ColumnOrder<Row> | null {
  const date = table.dates[column]
  if (date !== undefined) {
    return { isBlank: (row) => dayOf(date(row)) === null, compare: (a, b) => compareDayTexts(date(a), date(b)) }
  }
  const values = table.values[column]
  if (values === undefined) return null
  const order = valueOrderOf(table, column)
  const textOf = (row: Row): string => values(row).join(ASSIGNEE_SEPARATOR)
  return { isBlank: (row) => textOf(row) === BLANK_SEARCH_VALUE, compare: (a, b) => order(textOf(a), textOf(b)) }
}

// Spec: SV-8
/** @purity pure */
function sortedRows<Row>(rows: readonly Row[], order: ColumnOrder<Row>, direction: ColumnSort['direction']): readonly Row[] {
  const sign = direction === 'ascending' ? 1 : -1
  const filled = rows.filter((row) => !order.isBlank(row)).sort((a, b) => sign * order.compare(a, b))
  return [...filled, ...rows.filter((row) => order.isBlank(row))]
}

// Spec: SV-7
/** @purity pure */
function isWithinDates(stored: string | null, from: string | null, to: string | null): boolean {
  if (from === null && to === null) return true
  const day = dayOf(stored)
  if (day === null) return false
  const [low, high] = [dayOf(from), dayOf(to)]
  return (low === null || compareDays(day, low) >= 0) && (high === null || compareDays(day, high) <= 0)
}

/** @purity pure */
function isKept<Row>(row: Row, filter: ColumnFilter, table: TableColumns<Row>): boolean {
  const date = table.dates[filter.column]
  if (date !== undefined) return isWithinDates(date(row), filter.fromDate, filter.toDate)
  const values = table.values[filter.column]
  if (values === undefined || filter.hiddenValues.length === 0) return true
  const hidden = new Set(filter.hiddenValues)
  return values(row).some((value) => !hidden.has(value))
}

/** @purity pure */
export function filteredTableRows<Row>(
  rows: readonly Row[],
  table: TableColumns<Row>,
  columnFilters: readonly ColumnFilter[],
  sort: ColumnSort | null,
): readonly Row[] {
  const own = columnFilters.filter((filter) => isColumnOf(table, filter.column))
  const kept = own.length === 0 ? rows : rows.filter((row) => own.every((filter) => isKept(row, filter, table)))
  const order = sort === null ? null : columnOrderOf(table, sort.column)
  return order === null || sort === null ? kept : sortedRows(kept, order, sort.direction)
}

// Spec: AM-25, AV-17, T-331
export interface SearchColumnHeading {
  readonly column: SearchColumn
  readonly ja: string
  readonly en: string
  readonly isDate: boolean
}

// Spec: AM-25, AM-28, AV-17
/** @purity pure */
export function columnHeadingsOf(
  columns: readonly SearchColumn[],
  words: ReadonlyMap<string, { readonly ja: string; readonly en: string }>,
  isDate: (column: SearchColumn) => boolean,
): readonly SearchColumnHeading[] {
  return columns.map((column) => {
    const text = words.get(column)
    return { column, ja: text?.ja ?? column, en: text?.en ?? column, isDate: isDate(column) }
  })
}

// Spec: AM-25, AV-17, T-331
/** @purity pure */
export function taskSearchColumnHeadings(): readonly SearchColumnHeading[] {
  const words = new Map(displayWords.searchColumns.map((entry) => [entry.specTableRowId, entry.text]))
  return columnHeadingsOf(TASK_SEARCH_COLUMNS, words, isDateSearchColumn)
}

// Spec: AM-28, AV-19, AV-20, T-347, T-371
export interface TableRowCells {
  readonly key: number | string
  readonly cells: readonly { readonly column: string; readonly text: string }[]
}

// Why: the same pairs as tools/grs-json-converter/alpha-to-beta.mjs COLUMNS.
export const STORED_COLUMN_OF_ROW: Readonly<Record<SearchColumn, StoredColumn>> = {
  'SQ-1': 'taskName', 'SQ-2': 'resourceNames', 'SQ-3': 'start', 'SQ-4': 'finish', 'SQ-5': 'progressStatus',
  'SQ-6': 'taskGroupPath', 'SQ-7': 'text', 'SQ-8': 'taskGroupName', 'SQ-9': 'leaderTargetDay',
  'SQ-11': 'percentComplete', 'SQ-12': 'actualStart', 'SQ-13': 'actualFinish', 'SQ-14': 'taskType',
  'DT-1': 'diagnosisStatus', 'DT-2': 'resourceNames', 'DT-3': 'percentComplete', 'DT-4': 'taskName',
  'DT-5': 'planDates', 'DT-6': 'actualDates', 'DT-7': 'diagnosisReason', 'DT-9': 'taskType',
  'RQ-2': 'resourceName', 'RQ-3': 'resourceSelectionStatus', 'RQ-4': 'assignedTaskCount', 'RQ-5': 'assignedTaskNames',
}

// Why: a fix table's view is never stored (FR-134), so its row id stands in for a stored name.
/** @purity pure */
export function storedColumnOf(column: SearchColumn): StoredColumn {
  return STORED_COLUMN_OF_ROW[column] ?? (column as StoredColumn)
}

// Spec: T-372, T-315
// Temporary: CR-851 behaviour: DT-1 doubtful is written as suspicion, settled as finishedDelayContribution.
// Until: the delay-diagnosis worker settles the split (PN-8..10).
const STORED_VALUE_OF_SHOWN: Readonly<Partial<Record<StoredColumn, Readonly<Record<string, string>>>>> = {
  progressStatus: {
    'DG-1': 'unreliable', 'DG-2': 'bottleneck', 'DG-3': 'bottleneckPath', 'PM-4': 'delay',
    notStarted: 'notStarted', inProgress: 'inProgress', finished: 'finished',
    suspendedResumePlanned: 'suspendedWithResumeDate', suspendedResumeUnknown: 'suspendedWithoutResumeDate',
  },
  diagnosisStatus: {
    'DG-1': 'unreliable', doubtful: 'suspicion', 'DG-2': 'bottleneck', 'DG-3': 'bottleneckPath', 'DG-4': 'delay',
    settled: 'finishedDelayContribution',
  },
  resourceSelectionStatus: { chosen: 'selected', unchosen: 'notSelected' },
}

const EXTRA_SHOWN_OF_STORED: Readonly<Partial<Record<StoredColumn, Readonly<Record<string, string>>>>> = {
  diagnosisStatus: { omission: 'doubtful' },
}

/** @purity pure */
function storedValueOf(column: StoredColumn, shown: string): string {
  return STORED_VALUE_OF_SHOWN[column]?.[shown] ?? shown
}

/** @purity pure */
function shownValueOf(column: StoredColumn, stored: string): string {
  const pairs = Object.entries(STORED_VALUE_OF_SHOWN[column] ?? {})
  return pairs.find(([, key]) => key === stored)?.[0] ?? EXTRA_SHOWN_OF_STORED[column]?.[stored] ?? stored
}

/** @purity pure */
function shownFilterOf(column: SearchColumn, stored: StoredColumnFilter): ColumnFilter {
  if (stored.type === 'dateRange') return { column, hiddenValues: [], fromDate: stored.firstDay ?? null, toDate: stored.lastDay ?? null }
  const hidden = (stored.hiddenValues ?? []).map((value) => shownValueOf(stored.column, value))
  return { column, hiddenValues: stored.isBlankHidden ? [...hidden, BLANK_SEARCH_VALUE] : hidden, fromDate: null, toDate: null }
}

// Trap: columns must be the read table's row ids, or a name two windows share lands on the wrong row.
/** @purity pure */
export function shownFiltersOf(stored: StoredLook['columnFilters'], columns: readonly SearchColumn[]): readonly ColumnFilter[] {
  return (stored ?? []).flatMap((one) => {
    const column = columns.find((id) => storedColumnOf(id) === one.column)
    return column === undefined ? [] : [shownFilterOf(column, one)]
  })
}

/** @purity pure */
export function shownSortOf(stored: StoredLook['columnSort'], columns: readonly SearchColumn[]): ColumnSort | null {
  const column = stored === undefined ? undefined : columns.find((id) => storedColumnOf(id) === stored.column)
  return column === undefined || stored === undefined ? null : { column, direction: stored.direction }
}

/** @purity pure */
function storedDateRangeOf(column: StoredColumn, filter: ColumnFilter): StoredColumnFilter {
  return {
    type: 'dateRange',
    column,
    ...(filter.fromDate === null ? {} : { firstDay: filter.fromDate }),
    ...(filter.toDate === null ? {} : { lastDay: filter.toDate }),
  }
}

// Spec: SV-7, JDG-3309
/** @purity pure */
export function storedFilterOf(filter: ColumnFilter): StoredColumnFilter | null {
  const column = storedColumnOf(filter.column)
  if (filter.fromDate !== null || filter.toDate !== null) return storedDateRangeOf(column, filter)
  const isBlankHidden = filter.hiddenValues.includes(BLANK_SEARCH_VALUE)
  const hidden = [...new Set(filter.hiddenValues.filter((value) => value !== BLANK_SEARCH_VALUE).map((value) => storedValueOf(column, value)))]
  if (hidden.length === 0 && !isBlankHidden) return null
  return { type: 'values', column, ...(hidden.length === 0 ? {} : { hiddenValues: hidden }), isBlankHidden }
}

/** @purity pure */
export function storedSortOf(sort: ColumnSort): StoredColumnSort {
  return { column: storedColumnOf(sort.column), direction: sort.direction }
}

/** @purity pure */
export function columnsOfTable<Row>(table: TableColumns<Row>): readonly SearchColumn[] {
  return [...Object.keys(table.values), ...Object.keys(table.dates)]
}

/** @purity pure */
export function filteredRowsIn<Row>(rows: readonly Row[], table: TableColumns<Row>, look: StoredLook): readonly Row[] {
  const columns = columnsOfTable(table)
  return filteredTableRows(rows, table, shownFiltersOf(look.columnFilters, columns), shownSortOf(look.columnSort, columns))
}

/** @purity pure */
export function shownSortIn<Row>(look: StoredLook, table: TableColumns<Row>): ColumnSort | null {
  return shownSortOf(look.columnSort, columnsOfTable(table))
}

// Spec: SV-7, SV-8
/** @purity pure */
export function filteredSearchRows(rows: SearchRows, look: StoredLook): SearchRows {
  return {
    taskRows: filteredRowsIn(rows.taskRows, TASK_TABLE, look),
    commentBoxRows: filteredRowsIn(rows.commentBoxRows, COMMENT_BOX_TABLE, look),
  }
}

/** @purity pure */
export function searchSortIn(look: StoredLook): ColumnSort | null {
  return shownSortOf(look.columnSort, [...TASK_SEARCH_COLUMNS, ...COMMENT_BOX_SEARCH_COLUMNS])
}

// Spec: SV-7, SV-8
// Why: in the sort's direction when this column is the sorted one, ascending otherwise; the blank stays last.
/** @purity pure */
export function tableColumnValues<Row>(
  rows: readonly Row[],
  table: TableColumns<Row>,
  column: SearchColumn,
  sort: ColumnSort | null = null,
): readonly string[] {
  const values = table.values[column]
  if (values === undefined) return []
  const seen = new Set(rows.flatMap((row) => values(row)))
  const order = valueOrderOf(table, column)
  const sign = sort?.column === column && sort.direction !== 'ascending' ? -1 : 1
  const filled = [...seen].filter((value) => value !== BLANK_SEARCH_VALUE).sort((a, b) => sign * order(a, b))
  return seen.has(BLANK_SEARCH_VALUE) ? [...filled, BLANK_SEARCH_VALUE] : filled
}

// Spec: SV-7
/** @purity pure */
export function columnValuesOf(
  rows: SearchRows,
  column: SearchColumn,
  sort: ColumnSort | null = null,
): readonly string[] {
  if (isColumnOf(TASK_TABLE, column)) return tableColumnValues(rows.taskRows, TASK_TABLE, column, sort)
  return tableColumnValues(rows.commentBoxRows, COMMENT_BOX_TABLE, column, sort)
}
