// File: ScreenRenderer: Builds the Search Window description for one frame: title row, word field and the shown table.
// @unit      UF-180  (docs/spec/05-07-design.md, table T-075)
// @component ScreenRenderer, layer Adapter (table T-062)
// @purity    pure

import {
  progressStatus,
  delayReportStatusOf,
  DELAY_REPORT_STATUSES,
  PROGRESS_STATUSES,
  type DelayReportStatus,
  type LastDiagnosis,
  coveredDayReaderOf,
  progressMarkerOf,
  searchRowsOf,
  type CalendarDay,
  type CommentBoxSearchRow,
  type ScheduleData,
  type SearchRows,
  type Task,
  type TaskSearchRow,
} from '../../entity/document-model/schedule/schedule'
import { actualToPlannedDurationPercentCounterOf } from '../../use-case/edit-document/edit-document'
import type { ScreenRect } from '../../entity/layout-engine/screen-regions/screen-regions'
import {
  SEARCH_WINDOW_TEXT_SIZE_ROWS,
  type ScreenSession,
  type SearchWindowSession,
  type TableView,
} from '../../use-case/advance-screen-session/advance-screen-session'
import type { CommandItem, DisplayLanguage, IconId } from './screen-renderer'
import { displayLanguageOf } from './screen-renderer'
import displayWords from './display-words.json'
import { windowPlaceInRange, type WindowSizeMode } from './window-box'
import {
  ASSIGNEE_SEPARATOR,
  BLANK_SEARCH_VALUE,
  COMMENT_BOX_SEARCH_COLUMNS,
  TASK_GROUP_PATH_SEPARATOR,
  TASK_SEARCH_COLUMNS,
  columnValuesOf,
  filteredSearchRows,
  isDateSearchColumn,
  searchSortIn,
  percentText,
  searchBodyTextOf,
  taskMarkStateOf,
  taskTypeOf,
  TASK_TYPES_ASCENDING,
  type TaskMarkState,
} from './search-table-filters'
import {
  clearEntryOf,
  dateText,
  DATES_ONLY,
  dateTimeText,
  type ShownDateTimes,
  entryOf,
  openFilterIn,
  panelWithFilterShut,
  scheduleFilterEntryOf,
  scheduleFilterRefusalsOf,
  tableAfterFilterChange,
  tableAfterFilterEntry,
  tableAfterShownChange,
  tableColumnsOf,
  tableFilterMenuOf,
  tableWithColumnWidth,
  tableWithFilterClosed,
  tableWithFilterOpened,
  tableWithScheduleFilterPressed,
  tableWithViewsCleared,
  visibilityHeadingOf,
  visibilityLabelOf,
  windowTitleEntriesOf,
  wordOf,
  scheduleFilterReadinessOf,
  shownRowKeysOf,
  type ScheduleFilterReadiness,
  type EntryRefusal,
  type MarkGlyph,
  type SearchColumnView,
  type SearchFilterChange,
  type SearchFilterMenuView,
  type WindowTable,
} from './table-window'

export { windowTitleEntriesOf }
export type { EntryRefusal, SearchColumnView, SearchFilterChange, SearchFilterMenuView, SearchFilterValueView } from './table-window'

const SEARCH_WINDOW = 'Search Window'

const TASKS_TABLE_ENTRY: IconId = 'IC-118'
const COMMENT_BOXES_TABLE_ENTRY: IconId = 'IC-119'
const TEXT_SIZE_ENTRY: IconId = 'IC-127'

type SearchTable = SearchWindowSession['table']

type SearchColumn = (typeof displayWords.searchColumns)[number]['specTableRowId']

type ProgressStatus = TaskSearchRow['progressStatus']

const DIAGNOSIS_COLUMN = 'SQ-15'

const STATUS_COLUMN: SearchColumn = 'SQ-5'

const VISIBILITY_COLUMN: SearchColumn = 'SQ-10'

const TASK_TYPE_COLUMN: SearchColumn = 'SQ-14'

const MEASURED_COLUMNS: ReadonlySet<SearchColumn> = new Set([DIAGNOSIS_COLUMN, 'SQ-5', 'SQ-11', 'SQ-14', 'SQ-3', 'SQ-4', 'SQ-12', 'SQ-13', 'SQ-9'])

const NOTHING_FOUND: SearchRows = { taskRows: [], commentBoxRows: [] }

const TABLE_COLUMNS: { readonly [T in SearchTable]: readonly SearchColumn[] } = {
  tasks: TASK_SEARCH_COLUMNS,
  commentBoxes: COMMENT_BOX_SEARCH_COLUMNS,
}

// Why: the jump column is also the last fixed one: SV-6 fixes each table up to the cell SJ-1 jumps from.
const JUMP_COLUMN: { readonly [T in SearchTable]: SearchColumn } = {
  tasks: 'SQ-1',
  commentBoxes: 'SQ-7',
}

// Spec: T-774, RM-1, RM-2, RM-3, RM-4, RM-5, RM-6, RM-7
export const DIAGNOSIS_STATUS_MARKS: Readonly<Record<DelayReportStatus, { readonly symbol: string; readonly glyph: MarkGlyph }>> = {
  'DG-1': { symbol: '\u{1F7E3}', glyph: 'DG-1' },
  suspicion: { symbol: '\u{1F50D}', glyph: 'suspicion' },
  omission: { symbol: '\u{1F4DD}', glyph: 'omission' },
  'DG-2': { symbol: '\u{1F525}', glyph: 'DG-2' },
  'DG-3': { symbol: '\u203C\uFE0F', glyph: 'DG-3' },
  'DG-4': { symbol: '\u2757', glyph: 'PM-4' },
  settled: { symbol: '\u{1F622}', glyph: 'settled' },
}

// Spec: DK-1, DK-2, DX-9
const WORD_ROW_OF_DIAGNOSIS_STATUS: Readonly<Partial<Record<DelayReportStatus, string>>> = { suspicion: 'DK-1', omission: 'DK-2', settled: 'DX-9' }

// Spec: DT-1, SQ-15
/** @purity pure */
export function diagnosisStatusWordOf(status: DelayReportStatus, language: DisplayLanguage): string {
  const row = WORD_ROW_OF_DIAGNOSIS_STATUS[status] ?? status
  return wordOf(displayWords.delayReportStatuses.find((entry) => entry.specTableRowId === row)?.text, language)
}

export const STATE_GLYPHS: { readonly [S in ProgressStatus]: MarkGlyph } = {
  notStarted: 'PM-1a',
  inProgress: 'PM-1',
  finished: 'PM-2',
  suspendedWithResumeDate: 'PM-3',
  suspendedWithoutResumeDate: 'PM-3',
}

// Spec: T-774, DT-11, RM-8, RM-9, RM-10, RM-11, RM-12
const STATE_SYMBOLS: Readonly<Record<ProgressStatus, string>> = {
  notStarted: '\u{1F518}',
  inProgress: '\u27A1\uFE0F',
  finished: '\u2705',
  suspendedWithResumeDate: '\u23F8\uFE0F',
  suspendedWithoutResumeDate: '\u{1F4A4}',
}

const MARKER_WORD_ROWS: { readonly [S in TaskMarkState]?: string } = { 'DG-1': 'DG-1', 'DG-2': 'DG-2', 'DG-3': 'DG-3', 'PM-4': 'DG-4' }

// Trap: the PS rows top down, which is the order of their words; a state out of that order shows another's words.
// <generated -- do not edit by hand>
// Single source of truth:
//   docs/spec/_source/glossary.json (the terms under progressStatus, table T-019a)
// Rebuild: npm run gen   ||   npm run gen:check fails on drift.
// Spec: T-019a, JDG-3735
const STATES_IN_TABLE_ORDER: readonly ProgressStatus[] = [
  'notStarted',
  'finished',
  'suspendedWithoutResumeDate',
  'suspendedWithResumeDate',
  'inProgress',
]
// </generated>

const COLUMN_WORDS = new Map(displayWords.searchColumns.map((entry) => [entry.specTableRowId, entry]))
const STATE_WORDS = new Map<TaskMarkState | undefined, (typeof displayWords.progressStatuses)[number]>(
  displayWords.progressStatuses.map((entry, at) => [STATES_IN_TABLE_ORDER[at], entry]),
)
const TASK_TYPE_WORDS = new Map(displayWords.taskTypes.map((entry) => [entry.part, entry.text]))
const PANEL_WORDS = new Map(displayWords.searchWindow.map((entry) => [entry.part, entry]))
const PANEL_HEADING = displayWords.surfaces.find((entry) => entry.name === SEARCH_WINDOW)?.heading

export type SearchWindowShown = WindowSizeMode

export interface SearchRowView {
  readonly cells: readonly string[]
  readonly progressGlyph?: MarkGlyph
  readonly glyph: MarkGlyph | null
  readonly isShown?: boolean
  readonly target:
    | {
        readonly kind: 'task'
        readonly taskUid: TaskSearchRow['taskUid']
        readonly relatedTaskUids?: readonly number[]
        readonly propertyRowToOpen?: string | null
      }
    | { readonly kind: 'commentBox'; readonly commentBoxId: CommentBoxSearchRow['commentBoxId'] }
}

export interface SearchWindowView {
  readonly diagnosisNotice?: string
  readonly heading: string
  readonly shown: SearchWindowShown
  readonly canvas: ScreenRect
  readonly at: SearchWindowSession['at']
  readonly size: SearchWindowSession['size']
  readonly textSizeStep: number
  readonly tableEntries: readonly CommandItem[]
  readonly titleEntries: readonly CommandItem[]
  readonly word: string
  readonly table: SearchTable
  readonly columns: readonly SearchColumnView[]
  readonly filterMenu: SearchFilterMenuView | null
  readonly rows: readonly SearchRowView[]
  readonly jumpAt?: number
  readonly glyphAt?: number | null
  readonly showAt?: number | null
  readonly showHeading?: 'checked' | 'empty'
  readonly entryRefusals?: readonly EntryRefusal[]
}

// Spec: SQ-5, T-019a, T-315
/** @purity pure */
export function stateWordOf(state: TaskMarkState, language: DisplayLanguage): string {
  const markerRow = MARKER_WORD_ROWS[state]
  if (markerRow !== undefined) return wordOf(displayWords.delayReportStatuses.find((entry) => entry.specTableRowId === markerRow)?.text, language)
  return wordOf(STATE_WORDS.get(state)?.text, language)
}

/** @purity pure */
export function isProgressState(value: string): value is ProgressStatus {
  return Object.hasOwn(STATE_SYMBOLS, value)
}

// Spec: T-774, DT-11, RW-6
/** @purity pure */
export function markedStateWordOf(state: ProgressStatus, language: DisplayLanguage): string {
  return `${STATE_SYMBOLS[state]} ${stateWordOf(state, language)}`
}

// Spec: TL-8, IMPS-622
/** @purity pure */
export function taskStateWordOf(
  task: Task,
  statusDate: CalendarDay | null,
  diagnosed: 'DG-1' | 'DG-2' | 'DG-3' | undefined,
  language: DisplayLanguage,
  dayAt: ReturnType<typeof coveredDayReaderOf>,
): string {
  const progressMarker = progressMarkerOf(task, statusDate, diagnosed, dayAt)
  return stateWordOf(taskMarkStateOf({ progressMarker, progressStatus: progressStatus(task) }), language)
}

// Spec: SQ-14, DT-9, FM-9
/** @purity pure */
export function taskTypeWordOf(taskType: string, language: DisplayLanguage): string {
  return wordOf(TASK_TYPE_WORDS.get(taskType), language)
}

// Spec: SV-18, SQ-14, DT-9
/** @purity pure */
export function taskTypeWordsIn(language: DisplayLanguage): readonly string[] {
  return TASK_TYPES_ASCENDING.map((taskType) => taskTypeWordOf(taskType, language))
}

// Spec: T-331, TX-4, IMPS-1870, IMPS-1872
/** @purity pure */
function taskCells(row: TaskSearchRow, language: DisplayLanguage, times: ShownDateTimes): readonly string[] {
  const name = row.name === '' ? wordOf(PANEL_WORDS.get('noName')?.text, language) : row.name
  const startSide = times.startSideOf(row.taskUid)
  const cells: { readonly [column: SearchColumn]: string } = {
    'SQ-15': row.diagnosisStatus === null ? '' : diagnosisStatusWordOf(delayReportStatusOf(row.diagnosisStatus), language),
    'SQ-5': stateWordOf(row.progressStatus, language),
    'SQ-11': percentText(row.actualToPlannedDurationPercent),
    'SQ-14': taskTypeWordOf(taskTypeOf(row.milestone), language),
    'SQ-1': name,
    'SQ-2': row.assigneeNames.join(ASSIGNEE_SEPARATOR),
    'SQ-3': dateTimeText(row.plannedStart, times, startSide),
    'SQ-4': dateTimeText(row.plannedFinish, times, 'finish'),
    'SQ-12': dateTimeText(row.actualStart, times, startSide),
    'SQ-13': dateTimeText(row.actualFinish, times, 'finish'),
    'SQ-6': row.rowPath.join(TASK_GROUP_PATH_SEPARATOR),
  }
  return TASK_SEARCH_COLUMNS.map((column) => cells[column] ?? BLANK_SEARCH_VALUE)
}

// Spec: SQ-7, SQ-8, SQ-9, SV-17
/** @purity pure */
function commentBoxCells(row: CommentBoxSearchRow): readonly string[] {
  return [searchBodyTextOf(row.text), row.taskGroupName, dateText(row.leaderTargetDay)]
}

// Spec: SV-4, SV-7, SV-8, SJ-1, IMPS-1871
/** @purity pure */
function rowsOf(found: SearchRows, panel: SearchWindowSession, view: TableView, language: DisplayLanguage,
                times: ShownDateTimes): readonly SearchRowView[] {
  if (panel.table === 'tasks') {
    const checked = shownTasksOf(view)
    return found.taskRows.map((row) => ({
      cells: taskCells(row, language, times),
      glyph: row.diagnosisStatus === null ? null : DIAGNOSIS_STATUS_MARKS[delayReportStatusOf(row.diagnosisStatus)].glyph,
      progressGlyph: STATE_GLYPHS[row.progressStatus],
      isShown: checked.has(row.taskUid),
      target: { kind: 'task', taskUid: row.taskUid },
    }))
  }
  return found.commentBoxRows.map((row) => ({
    cells: commentBoxCells(row),
    glyph: null,
    target: { kind: 'commentBox', commentBoxId: row.commentBoxId },
  }))
}

// Spec: SQ-10, TV-2, S-635, T-372
/** @purity pure */
function shownTasksOf(view: TableView): ReadonlySet<number> {
  return new Set(shownRowKeysOf('searchWindow', view))
}

// Spec: SV-7, SQ-5, T-331
/** @purity pure */
function valueLabelOf(column: SearchColumn, value: string, language: DisplayLanguage): string {
  if (value === BLANK_SEARCH_VALUE) return wordOf(PANEL_WORDS.get('blank')?.text, language)
  if (column === VISIBILITY_COLUMN) return visibilityLabelOf(value, language) ?? value
  if (column === TASK_TYPE_COLUMN) return taskTypeWordOf(value, language)
  if (column === DIAGNOSIS_COLUMN) return diagnosisStatusWordOf(value as DelayReportStatus, language)
  if (column !== STATUS_COLUMN) return value
  return stateWordOf(value as TaskMarkState, language)
}

// Spec: SV-18, SQ-5
/** @purity pure */
function widthSamplesIn(all: SearchRows, panel: SearchWindowSession, language: DisplayLanguage,
                        times: ShownDateTimes): (column: SearchColumn) => readonly string[] | null {
  const cells = panel.table === 'tasks'
    ? all.taskRows.map((row) => taskCells(row, language, times))
    : all.commentBoxRows.map(commentBoxCells)
  const columns = TABLE_COLUMNS[panel.table]
  return /** @purity semi-pure-immutable */ (column) => {
    if (!MEASURED_COLUMNS.has(column)) return null
    if (column === DIAGNOSIS_COLUMN) return DELAY_REPORT_STATUSES.map((status) => diagnosisStatusWordOf(status, language))
    if (column === STATUS_COLUMN) return PROGRESS_STATUSES.map((state) => stateWordOf(state, language))
    if (column === TASK_TYPE_COLUMN) return taskTypeWordsIn(language)
    const at = columns.indexOf(column)
    return [...new Set(cells.map((line) => line[at] ?? ''))]
  }
}

// Spec: SV-6, SV-7, SV-18, T-331, IMPS-1858
/** @purity pure */
function searchTableOf(
  session: ScreenSession,
  panel: SearchWindowSession,
  view: TableView,
  found: () => SearchRows,
  all?: SearchRows,
  times = DATES_ONLY,
): WindowTable {
  const language = displayLanguageOf(session)
  const columns = TABLE_COLUMNS[panel.table]
  return {
    columns,
    ...(panel.table === 'tasks' ? { checkColumn: VISIBILITY_COLUMN } : {}),
    fixedCount: columns.indexOf(JUMP_COLUMN[panel.table]) + 1,
    headingOf: (column) => wordOf(COLUMN_WORDS.get(column)?.text, language),
    isDateColumn: isDateSearchColumn,
    valuesOf: (column) => columnValuesOf(found(), column, searchSortIn(view)),
    labelOf: (column, value) => valueLabelOf(column, value, language),
    ...(all === undefined ? {} : { widthSamplesOf: widthSamplesIn(all, panel, language, times) }),
  }
}

/** @purity pure */
function shownIn(session: ScreenSession): SearchWindowShown | null {
  const display = session.screen.currentSearchWindowDisplayState
  return display.kind === 'hidden' ? null : display.child.kind
}

// Spec: TV-5, SQ-10
// Why: one checked task is enough to apply, every row checked included (JDG-2825).
/** @purity pure */
function searchFilterReadinessOf(view: TableView, schedule: ScheduleData): ScheduleFilterReadiness {
  return scheduleFilterReadinessOf('searchWindow', view, () => taskUidSetOf(schedule))
}

/** @purity pure */
function taskUidSetOf(schedule: ScheduleData): ReadonlySet<number> {
  return new Set((schedule.tasks ?? []).map((task) => task.uid))
}

// Spec: SV-21
/** @purity pure */
function diagnosisNoticeOf(table: SearchTable, shown: SearchWindowShown, language: DisplayLanguage, diagnosis?: LastDiagnosis | null) {
  if (table !== 'tasks' || shown === 'minimized' || diagnosis?.lastDiagnosisState === 'current') return {}
  const part = diagnosis == null ? 'notDiagnosed' : 'diagnosisOutdated'
  return { diagnosisNotice: wordOf(PANEL_WORDS.get(part)?.text, language) }
}

// Spec: FR-151, T-330, S-442, SQ-5, S-635, TX-4, IMPS-1857, IMPS-1868, IMPS-1869, IMPS-1861
// Why: view is the search table's view the document holds (tableViewOf), the panel the screen-only values.
/** @purity pure */
export function searchWindowFromSession(
  session: ScreenSession,
  panel: SearchWindowSession,
  view: TableView,
  schedule: ScheduleData,
  canvas: ScreenRect,
  lastDiagnosis?: LastDiagnosis | null,
  times = DATES_ONLY,
): SearchWindowView | null {
  const shown = shownIn(session)
  if (shown === null) return null
  const language = displayLanguageOf(session)
  const diagnosed = lastDiagnosis?.diagnosisStatuses
  const found = shown === 'minimized' ? null : searchRowsOf(schedule, panel.word, diagnosed, actualToPlannedDurationPercentCounterOf(schedule))
  const all = found === null || panel.word === '' ? found : searchRowsOf(schedule, '', diagnosed, actualToPlannedDurationPercentCounterOf(schedule))
  const table = searchTableOf(session, panel, view, () => found ?? NOTHING_FOUND, all ?? undefined, times)
  const open = openFilterIn(panel, shown, table)
  const kept = found === null ? null : filteredSearchRows(found, view)
  const rows = kept === null ? [] : rowsOf(kept, panel, view, language, times)
  const readiness = searchFilterReadinessOf(view, schedule)
  const scheduleFilter = scheduleFilterEntryOf(view, readiness, language)
  return {
    ...diagnosisNoticeOf(panel.table, shown, language, lastDiagnosis),
    heading: wordOf(PANEL_HEADING, language),
    shown,
    canvas,
    ...windowPlaceInRange(panel, canvas),
    textSizeStep: panel.textSizeStep,
    tableEntries: [
      entryOf(TASKS_TABLE_ENTRY, language, panel.table === 'tasks'),
      entryOf(COMMENT_BOXES_TABLE_ENTRY, language, panel.table === 'commentBoxes'),
      clearEntryOf(view, language),
      ...(panel.table === 'tasks' ? [scheduleFilter] : []),
    ],
    titleEntries: [entryOf(TEXT_SIZE_ENTRY, language), ...windowTitleEntriesOf(shown, language)],
    word: panel.word,
    table: panel.table,
    columns: tableColumnsOf(panel, view, table, language),
    filterMenu: open === null || found === null ? null : tableFilterMenuOf(view, open, table, language),
    rows,
    jumpAt: TABLE_COLUMNS[panel.table].indexOf(JUMP_COLUMN[panel.table]),
    glyphAt: panel.table === 'tasks' ? TABLE_COLUMNS.tasks.indexOf(DIAGNOSIS_COLUMN) : null,
    showAt: panel.table === 'tasks' ? TABLE_COLUMNS.tasks.indexOf(VISIBILITY_COLUMN) : null,
    showHeading: visibilityHeadingOf(readiness),
    entryRefusals: panel.table === 'tasks' ? scheduleFilterRefusalsOf(scheduleFilter, readiness, language) : [],
  }
}

// Spec: IC-127, SV-16
/** @purity pure */
export function nextSearchWindowTextSizeStep(step: number): number {
  return (step + 1) % SEARCH_WINDOW_TEXT_SIZE_ROWS.length
}

// Spec: SV-18, GR-28
/** @purity pure */
export function searchWindowWithColumnWidth(panel: SearchWindowSession, column: SearchColumn, width: number): SearchWindowSession {
  return tableWithColumnWidth(panel, column, width)
}

// Spec: SV-7, SV-8, T-109, SQ-5, UN-20
// Why: every entry this answers changes the search table's view, so it answers the view after it
// (written by the shell with editTableWindow, CM-112); null is an entry it does not answer.
/** @purity pure */
export function searchWindowAfterFilterEntry(
  session: ScreenSession,
  panel: SearchWindowSession,
  view: TableView,
  entry: IconId,
  schedule: ScheduleData,
  diagnosed?: LastDiagnosis['diagnosisStatuses'],
  listed?: readonly string[] | null,
): TableView | null {
  const filtered = tableWithScheduleFilterPressed(view, entry, () => searchFilterReadinessOf(view, schedule))
  if (filtered !== null) return filtered
  const table = searchTableOf(session, panel, view, () => searchRowsOf(schedule, panel.word, diagnosed, actualToPlannedDurationPercentCounterOf(schedule)))
  return tableAfterFilterEntry(panel, view, shownIn(session), entry, table, listed)
}

// Spec: SV-7, IC-122
/** @purity pure */
export function searchWindowWithFilterOpened(
  session: ScreenSession,
  panel: SearchWindowSession,
  view: TableView,
  column: SearchColumn,
): SearchWindowSession | null {
  return tableWithFilterOpened(panel, shownIn(session), column, searchTableOf(session, panel, view, () => NOTHING_FOUND))
}

// Spec: SV-7, TV-2, UN-20
/** @purity pure */
export function searchWindowAfterFilterChange(
  session: ScreenSession,
  panel: SearchWindowSession,
  view: TableView,
  change: SearchFilterChange,
): TableView | null {
  if (change.kind === 'shown') return tableAfterShownChange('searchWindow', view, change)
  return tableAfterFilterChange(panel, view, shownIn(session), change, searchTableOf(session, panel, view, () => NOTHING_FOUND))
}

// Spec: SV-14, IN-4
/** @purity pure */
export function searchWindowWithFilterClosed(session: ScreenSession, panel: SearchWindowSession, view: TableView): SearchWindowSession | null {
  return tableWithFilterClosed(panel, shownIn(session), searchTableOf(session, panel, view, () => NOTHING_FOUND))
}

// Spec: SV-1, IC-153, UN-20
// Why: the open filter shuts with the clear; the view after it is written with editTableWindow (CM-112).
/** @purity pure */
export function searchWindowWithTableViewsCleared(
  panel: SearchWindowSession,
  view: TableView,
): { readonly panel: SearchWindowSession; readonly view: TableView } {
  return { panel: panelWithFilterShut(panel), view: tableWithViewsCleared(view) }
}
