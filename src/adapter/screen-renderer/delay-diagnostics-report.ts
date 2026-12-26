// File: ScreenRenderer: Builds the Delay Diagnosis Report window for one frame, its Visibility column, its fix tables (FR-155), and the Markdown its IC-108 and IC-140 hand out.
// @unit      UF-194  (docs/spec/05-07-design.md, table T-075)
// @component ScreenRenderer, layer Adapter (table T-062)
// @purity    pure

import {
  DELAY_FIX_KINDS,
  DELAY_REPORT_STATUSES,
  delayDiagnosticsReportMarkdown,
  delayDiagnosticsReportRows,
  delayFixColumnsOf,
  delayFixLogCells,
  delayFixLogRowsInOrder,
  delayFixLogTsv,
  delayFixProposalCells,
  delayFixRowsInOrder,
  isSameDay,
  isSearchWordFound,
  type Project,
  minutesPerWorkingDayOf,
  blockerRowOf,
  findingRowOf,
  propertyRowOf,
  type DelayDiagnosticsReport,
  type DelayFixCheck,
  type DelayFixChoice,
  type DelayFixChoiceWord,
  type FindingReason,
  type FixLogRow,
  type DelayFixMarkdown,
  type DelayFixMarkdownSection,
  isRecommendedDelayFix,
  type FixProposalRow,
  type DelayFixValue,
  type DelayFixWords,
  type DelayReportReason,
  type DelayReportRow,
  type DelayReportStatus,
  type DelayReportWords,
  type DateTimeSide,
  type ScheduleData,
} from '../../entity/document-model/schedule/schedule'
import { lengthTextOf } from '../../entity/layout-engine/schedule-layout/schedule-layout'
import type { ScreenRect } from '../../entity/layout-engine/screen-regions/screen-regions'
import type { DocumentSettings } from '../../entity/document-model/document-settings/document-settings'
import {
  emptySearchPanelSession,
  tableViewOf,
  type ScreenSession,
  type TableView,
} from '../../use-case/advance-screen-session/advance-screen-session'
import dependencyKinds from './dependency-kinds.json'
import displayWords from './display-words.json'
import exportFormats from './export-formats.json'
import propertyItems from './property-items.json'
import type { CommandItem, DisplayLanguage, IconId } from './screen-renderer'
import { displayLanguageOf } from './screen-renderer'
import { exportNameBodyOf } from './open-modals'
import { taskTypeWordOf, taskTypeWordsIn, type SearchPanelView, type SearchRowView } from './search-panel'
import {
  ASSIGNEE_SEPARATOR,
  BLANK_SEARCH_VALUE,
  HIDE_VALUE,
  SHOW_VALUE,
  columnHeadingsOf,
  compareTaskTypes,
  comparePercentTexts,
  columnsOfTable,
  filteredRowsIn,
  filteredTableRows,
  percentText,
  shownFiltersOf,
  shownSortIn,
  shownSortOf,
  tableColumnValues,
  taskTypeOf,
  TASK_TYPES_ASCENDING,
  type ColumnFilter,
  type ColumnSort,
  type SearchColumnHeading,
  type TableColumns,
  type TableRowCells,
} from './search-table-filters'
import {
  clearEntryOf,
  dateText,
  dateTimeText,
  shownDateTimesOf,
  entryOf,
  panelWithFilterShut,
  scheduleFilterEntryOf,
  shownRowKeysOf,
  withColumnSort,
  withShownFilters,
  scheduleFilterRefusalsOf,
  tableAfterFilterChange,
  tableAfterShownChange,
  tableWithFilterClosed,
  tableWithScheduleFilterOff,
  visibilityHeadingOf,
  visibilityLabelOf,
  windowAfterEntry,
  windowColumnsViewOf,
  windowTitleEntriesOf,
  windowWithColumnWidth,
  isWorkingFilter,
  wordOf,
  scheduleFilterReadinessOf,
  type ScheduleFilterReadiness,
  tableWithViewsCleared,
  type MarkGlyph,
  type SearchFilterChange,
  type ShownDateTimes,
  type TableLook,
  type TableWindowState,
  type WindowStep,
  type WindowTable,
} from './table-window'
import { windowPlaceInRange } from './window-box'

const DELAY_DIAGNOSTICS_REPORT = 'Delay Diagnosis Report'

const EXPORT_ENTRY: IconId = 'IC-140'
const COPY_ENTRY: IconId = 'IC-108'
const TEXT_SIZE_ENTRY: IconId = 'IC-127'
const RE_DIAGNOSE_ENTRY: IconId = 'IC-168'

const HEADING = displayWords.surfaces.find((entry) => entry.name === DELAY_DIAGNOSTICS_REPORT)?.heading

type LanguageWord = { readonly [L in DisplayLanguage]: string }

const COLUMN_WORDS: ReadonlyMap<string, LanguageWord> = new Map(displayWords.delayReportColumns.map((entry) => [entry.specTableRowId, entry.text]))
const STATUS_WORDS: ReadonlyMap<string, LanguageWord> = new Map(displayWords.delayReportStatuses.map((entry) => [entry.specTableRowId, entry.text]))
const SUMMARY_WORDS: ReadonlyMap<string, LanguageWord> = new Map(displayWords.delayReportSummary.map((entry) => [entry.part, entry.text]))
const MARKDOWN_WORDS: ReadonlyMap<string, LanguageWord> = new Map(displayWords.delayReportMarkdown.map((entry) => [entry.part, entry.text]))
const REASON_WORDS: ReadonlyMap<string, LanguageWord> = new Map(displayWords.delayReportReasons.map((entry) => [entry.part, entry.text]))
const ASPECT_WORDS: ReadonlyMap<string, LanguageWord> = new Map(displayWords.delayReportAspects.map((entry) => [entry.specTableRowId, entry.text]))
const WALL_WORDS: ReadonlyMap<string, LanguageWord> = new Map(displayWords.delayReportWalls.map((entry) => [entry.specTableRowId, entry.text]))

export const DELAY_REPORT_COLUMNS: readonly string[] = displayWords.delayReportColumns.map((entry) => entry.specTableRowId)

const STATUS_COLUMN = 'DT-1'

const VISIBILITY_COLUMN = 'DT-8'

const TASK_TYPE_COLUMN = 'DT-9'

// Why: the Visibility column is a tool laid on the schedule, not a finding, so the Markdown neither prints nor filters by it.
const MARKDOWN_COLUMNS: readonly string[] = DELAY_REPORT_COLUMNS.filter((column) => column !== VISIBILITY_COLUMN)

const JUMP_COLUMN_AT = DELAY_REPORT_COLUMNS.indexOf('DT-4')

const LAST_FIXED_COLUMN = 'DT-4'

const ESTIMATED_FINISH_COLUMN = 'DT-10'

// Spec: RW-3
const UNSEARCHED_COLUMNS: readonly string[] = ['DT-6', ESTIMATED_FINISH_COLUMN, 'DT-7', TASK_TYPE_COLUMN]

// Spec: RW-9
const MEASURED_COLUMNS: readonly string[] = ['DT-1', 'DT-3', TASK_TYPE_COLUMN, 'DT-5', 'DT-6', ESTIMATED_FINISH_COLUMN]

const WORD_COLUMNS_AT: readonly number[] = DELAY_REPORT_COLUMNS.flatMap((column, at) => (UNSEARCHED_COLUMNS.includes(column) ? [] : [at]))

const MILESTONE_ACHIEVED_REASON: FindingReason = 'milestoneAchievedWithoutActualFinish'
const PARENT_PROGRESS_OUTSIDE_REASON: FindingReason = 'parentProgressPointOutsideLeafDescendants'

const PARENT_PROGRESS_OUTSIDE_PART = 'parentProgressOutside'

const OMISSION_ROW_HEAD = 'VO-'

const DATE_RANGE = ' - '

const OPEN_DATE_RANGE = ' -'

const WORD_JOIN = ', '

const REPORT_FILE_WORD = 'delay-diagnostics'

const FILE_NAME_JOIN = '_'

export const DELAY_DIAGNOSTICS_REPORT_EXTENSION = exportFormats.files.find((one) => one.specTableRowId === 'IO-8')?.extension ?? ''

// Why: a filter change reads the columns and their kinds only; no word it would print is shown.
const COLUMNS_ONLY_LANGUAGE: DisplayLanguage = 'en'

const STATUS_SYMBOLS: Readonly<Record<DelayReportStatus, string>> = {
  'DG-1': '?',
  doubtful: '',
  'DG-2': '\u{1F525}',
  'DG-3': '!!',
  'DG-4': '!',
  settled: '',
}

const STATUS_GLYPHS: Readonly<Record<DelayReportStatus, MarkGlyph | null>> = {
  'DG-1': 'DG-1',
  doubtful: null,
  'DG-2': 'DG-2',
  'DG-3': 'DG-3',
  'DG-4': 'PM-4',
  settled: null,
}

// Why: held by the shell and never saved (FR-134, FR-155 MUST NOT); the text size is the search panel's (CR-617 decision 3).
// fixes absent reads as the diagnosis table with nothing picked.
export interface DelayDiagnosticsReportWindow extends TableWindowState {
  readonly fixes?: DelayFixWindowValues
  // Why: the row of the marker pressed last (RW-19); each press counts, so the table moves to it once per press.
  readonly markedRow?: { readonly taskUid: number; readonly pressCount: number } | null
}

export const OPENED_DELAY_DIAGNOSTICS_REPORT: DelayDiagnosticsReportWindow = {
  shown: 'normal',
  panel: emptySearchPanelSession,
  isInFront: true,
}

export interface DelayReportRowView extends SearchRowView {
  readonly status: DelayReportStatus
  readonly isCurrent?: boolean
}

// Why: glyph null keeps a blank of the picture's width (a status with no picture); absent means no picture place.
export interface DelayReportLine {
  readonly status: DelayReportStatus | null
  readonly glyph?: MarkGlyph | null
  readonly text: string
}

// Why: the fix members are optional, so a view built before FR-155 reads as the diagnosis table alone.
export interface DelayDiagnosticsReportView extends Omit<SearchPanelView, 'table' | 'rows'>, Partial<DelayFixView> {
  readonly isInFront: boolean
  readonly toolEntries: readonly CommandItem[]
  readonly summary: readonly DelayReportLine[]
  readonly rows: readonly (DelayReportRowView | DelayFixRowView)[]
  readonly jumpAt: number
  readonly rowRevealed?: { readonly at: number; readonly count: number } | null
}

interface ShownTaskGroup {
  readonly row: DelayReportRow
  readonly cells: readonly string[]
}

/** @purity pure */
function partWordOf(words: ReadonlyMap<string, LanguageWord>, part: string, language: DisplayLanguage): string {
  return wordOf(words.get(part), language)
}

// Why: a row a table gained before its word was written prints its row ID, as the generator's banner says.
/** @purity pure */
function rowWordOf(words: ReadonlyMap<string, LanguageWord>, row: string, language: DisplayLanguage): string {
  const held = words.get(row)
  return held === undefined ? row : wordOf(held, language)
}

/** @purity pure */
function partWordsIn(words: ReadonlyMap<string, LanguageWord>, language: DisplayLanguage): (part: string) => string {
  return (part) => partWordOf(words, part, language)
}

/** @purity pure */
function filled(pattern: string, slots: Readonly<Record<string, string | number>>): string {
  return Object.entries(slots).reduce((text, [slot, value]) => text.replace(`{${slot}}`, String(value)), pattern)
}

// Spec: DT-1, DX-3, DX-9
/** @purity pure */
function statusWordOf(status: DelayReportStatus, language: DisplayLanguage): string {
  const row = status === 'doubtful' ? 'DX-3' : status === 'settled' ? 'DX-9' : status
  return partWordOf(STATUS_WORDS, row, language)
}

// Spec: RW-6
/** @purity pure */
function statusText(status: DelayReportStatus, language: DisplayLanguage): string {
  const symbol = STATUS_SYMBOLS[status]
  return symbol === '' ? statusWordOf(status, language) : `${symbol} ${statusWordOf(status, language)}`
}

// Spec: DT-1, RW-4, RW-6
/** @purity pure */
function statusTextIn(status: DelayReportStatus, language: DisplayLanguage, isWindow: boolean): string {
  return isWindow ? statusWordOf(status, language) : statusText(status, language)
}

// Why: the S-576 switch and the length of 1d (FR-054), read only when a quantity is shown.
interface ShownTimes {
  readonly isTimeOfDayVisible: boolean
  readonly minutesPerDayOf: () => number
  readonly dates: ShownDateTimes
}

// Spec: TX-8, TX-10, DQ-2, DQ-3, DQ-4, VS-6, IMPS-603
// Why: TX-10 has one speller, lengthTextOf (PI-5); a copy here would drift from the panel and the tooltips.
/** @purity pure */
function quantityText(minutes: number, times: ShownTimes): string {
  const minutesPerDay = times.minutesPerDayOf()
  if (times.isTimeOfDayVisible) return lengthTextOf(minutes, minutesPerDay)
  return String(Math.ceil(minutes / minutesPerDay))
}

const WHEN_TIME_SHOWN = 'WhenTimeShown'

// Why: TX-10 spells its own units, so a word that adds a unit after the amount would read "1d 2h days" (JDG-1982).
interface QuantityWord {
  readonly part: string
  readonly slot: string
}

/** @purity pure */
function quantityWordOf(part: string, times: ShownTimes): QuantityWord {
  return times.isTimeOfDayVisible ? { part: `${part}${WHEN_TIME_SHOWN}`, slot: 'amount' } : { part, slot: 'days' }
}

// Spec: TX-7, TX-8
/** @purity pure */
function shownTimesOf(schedule: ScheduleData, isTimeOfDayVisible: boolean | undefined, viewTimeZone: unknown): ShownTimes {
  const zone = viewTimeZoneOf(viewTimeZone)
  const isInTime = isTimeOfDayVisible === true
  return {
    isTimeOfDayVisible: isInTime,
    minutesPerDayOf: () => minutesPerWorkingDayOf(schedule.project ?? NO_PROJECT),
    dates: shownDateTimesOf(schedule, zone === undefined ? { isTimeOfDayVisible: isInTime } : { isTimeOfDayVisible: isInTime, viewTimeZone: zone }),
  }
}

type ViewTimeZone = NonNullable<DocumentSettings['viewTimeZone']>

const NO_PROJECT: Project = {}

// Spec: S-574
// Why: the window rows hand the view base over untyped; only a stored shape (T-201) is read as one.
/** @purity pure */
function viewTimeZoneOf(value: unknown): ViewTimeZone | undefined {
  const type = value instanceof Object ? (value as { readonly type?: unknown }).type : undefined
  return type === 'sameAsScheduleData' || type === 'fixed' ? (value as ViewTimeZone) : undefined
}

/** @purity pure */
function shownTimesIn(rows: { readonly schedule: ScheduleData; readonly isTimeOfDayVisible?: boolean; readonly viewTimeZone?: unknown }): ShownTimes {
  return shownTimesOf(rows.schedule, rows.isTimeOfDayVisible, rows.viewTimeZone)
}

// Spec: TX-7, DT-5, DT-6
/** @purity pure */
function datesText(start: string | null, finish: string | null, isOneDay: boolean, times: ShownTimes, startSide: DateTimeSide): string {
  const [from, to] = [dateTimeText(start, times.dates, startSide), dateTimeText(finish, times.dates, 'finish')]
  if (from === '') return ''
  return isOneDay || from === to ? from : `${from}${DATE_RANGE}${to}`
}

// Spec: DT-7, VS-6
/** @purity pure */
function parentProgressSlotsOf(
  values: Extract<DelayReportReason, { kind: 'unreliable' }>['findings'][number]['values'],
  times: ShownTimes,
): Readonly<Record<string, string | number>> {
  const day = (key: string) => dateText(typeof values[key] === 'string' ? values[key] : null)
  const outside = values['outsideMinutes']
  return {
    parent: day('parentPointDay'),
    leftmost: day('leftmostPointDay'),
    rightmost: day('rightmostPointDay'),
    [quantityWordOf(PARENT_PROGRESS_OUTSIDE_PART, times).slot]: typeof outside === 'number' ? quantityText(outside, times) : String(outside),
    tolerance: String(values['parentTaskProgressToleranceWorkingDays']),
  }
}

// Spec: DT-7, DX-3, T-312, VO-5, VS-6, IMPS-569, IMPS-581
/** @purity pure */
function findingText(
  one: Extract<DelayReportReason, { kind: 'unreliable' }>['findings'][number],
  language: DisplayLanguage,
  times: ShownTimes,
): string {
  const word = partWordsIn(REASON_WORDS, language)
  const proposal = one.suggestedActualFinish === null ? '' : filled(word('proposal'), { date: dateText(one.suggestedActualFinish) })
  if (one.findingReason === MILESTONE_ACHIEVED_REASON) return `${word('milestoneAchieved')}${proposal}`
  if (one.findingReason === PARENT_PROGRESS_OUTSIDE_REASON) {
    return `${filled(word(quantityWordOf(PARENT_PROGRESS_OUTSIDE_PART, times).part), parentProgressSlotsOf(one.values, times))}${proposal}`
  }
  const aspect = one.findingType === 'omission' ? word('missingActual') : rowWordOf(ASPECT_WORDS, findingRowOf(one.findingReason), language)
  const values = Object.entries(one.values).map(([key, value]) => `${key}=${String(value)}`).join(' ')
  return `${values === '' ? aspect : filled(word('finding'), { aspect, values })}${proposal}`
}

// Spec: DT-7, DX-3, DX-4, DX-9
/** @purity pure */
function reasonText(row: DelayReportRow, language: DisplayLanguage, times: ShownTimes): string {
  const word = partWordsIn(REASON_WORDS, language)
  const reason = row.reason
  switch (reason.kind) {
    case 'unreliable': {
      const findings = reason.findings.map((one) => findingText(one, language, times))
      const walls = reason.walls.map((one) => filled(word('wall'), { wall: rowWordOf(WALL_WORDS, blockerRowOf(one.row), language), cause: one.causeName }))
      return [...findings, ...walls].join(WORD_JOIN)
    }
    case 'bottleneck': {
      const held = reason.quantities
      if (held === null) return ''
      const said = quantityWordOf('bottleneck', times)
      const slots = {
        [said.slot]: quantityText(held.delayContributionMinutes, times),
        inherited: quantityText(held.dependencyDelayMinutes, times),
        own: quantityText(held.internalDelayMinutes, times),
        ends: held.reachedEndTaskCount,
      }
      return filled(word(said.part), slots)
    }
    case 'settled': {
      if (reason.quantities === null) return ''
      const said = quantityWordOf('settled', times)
      return filled(word(said.part), { [said.slot]: quantityText(reason.quantities.delayContributionMinutes, times) })
    }
    case 'bottleneckPath':
      return filled(word('bottleneckPath'), { names: reason.bottleneckNames.join(WORD_JOIN) })
    case 'late':
      return reason.days === null ? '' : filled(word('late'), { days: reason.days })
  }
}

// Spec: IMPS-629, DT-2, DT-10, TX-7
/** @purity pure */
function cellsOf(row: DelayReportRow, language: DisplayLanguage, times: ShownTimes): readonly string[] {
  const isFinished = row.actualFinish !== null
  const startSide = times.dates.startSideOf(row.taskUid)
  const cells: Readonly<Record<string, string>> = {
    'DT-1': statusWordOf(row.status, language),
    'DT-2': row.assigneeNames.join(ASSIGNEE_SEPARATOR),
    'DT-3': percentText(row.percentComplete),
    'DT-9': taskTypeWordOf(taskTypeOf(row.milestone), language),
    'DT-4': row.name,
    'DT-5': datesText(row.plannedStart, row.plannedFinish, isSameDay(row.plannedStart, row.plannedFinish), times, startSide),
    'DT-6': isFinished || row.actualStart === null
      ? datesText(row.actualStart, row.actualFinish, false, times, startSide)
      : `${dateTimeText(row.actualStart, times.dates, startSide)}${OPEN_DATE_RANGE}`,
    [ESTIMATED_FINISH_COLUMN]: dateTimeText(row.estimatedFinish, times.dates, 'finish'),
    'DT-7': reasonText(row, language, times),
  }
  return DELAY_REPORT_COLUMNS.map((column) => cells[column] ?? BLANK_SEARCH_VALUE)
}

/** @purity pure */
function cellOf(shown: ShownTaskGroup, column: string): string {
  return shown.cells[DELAY_REPORT_COLUMNS.indexOf(column)] ?? BLANK_SEARCH_VALUE
}

const REPORT_TABLE: TableColumns<ShownTaskGroup> = {
  values: {
    'DT-1': (shown) => [shown.row.status],
    'DT-2': (shown) => (shown.row.assigneeNames.length === 0 ? [BLANK_SEARCH_VALUE] : shown.row.assigneeNames),
    'DT-3': (shown) => [cellOf(shown, 'DT-3')],
    'DT-9': (shown) => [taskTypeOf(shown.row.milestone)],
    'DT-4': (shown) => [shown.row.name],
    'DT-7': (shown) => [cellOf(shown, 'DT-7')],
  },
  dates: {
    'DT-5': (shown) => shown.row.plannedStart,
    'DT-6': (shown) => shown.row.actualStart,
    [ESTIMATED_FINISH_COLUMN]: (shown) => shown.row.estimatedFinish,
  },
  orders: {
    'DT-1': (a, b) => DELAY_REPORT_STATUSES.indexOf(a as DelayReportStatus) - DELAY_REPORT_STATUSES.indexOf(b as DelayReportStatus),
    'DT-3': comparePercentTexts,
    'DT-9': compareTaskTypes,
  },
}

// Spec: RW-3, SV-4
/** @purity pure */
function isWordFound(shown: ShownTaskGroup, word: string): boolean {
  return word === '' || WORD_COLUMNS_AT.some((at) => isSearchWordFound(shown.cells[at] ?? '', word))
}

/** @purity pure */
function taskGroupsWithCells(rows: readonly DelayReportRow[], language: DisplayLanguage, times: ShownTimes): readonly ShownTaskGroup[] {
  return rows.map((row) => ({ row, cells: cellsOf(row, language, times) }))
}

// Spec: RW-3, RW-8, SV-7, SV-8
/** @purity pure */
function shownTaskGroupsOf(
  look: TableLook,
  rows: readonly DelayReportRow[],
  language: DisplayLanguage,
  times: ShownTimes,
): readonly ShownTaskGroup[] {
  return shownTaskGroupsFrom(look, taskGroupsWithCells(rows, language, times))
}

// Spec: IMPS-641, IMPS-642
/** @purity pure */
function shownTaskGroupsFrom(look: TableLook, all: readonly ShownTaskGroup[]): readonly ShownTaskGroup[] {
  const found = all.filter((shown) => isWordFound(shown, look.word))
  return filteredRowsIn(found, REPORT_TABLE, look.view)
}

// Spec: RW-9, SV-18, DT-1
/** @purity pure */
function reportWidthSamplesIn(all: readonly ShownTaskGroup[], language: DisplayLanguage): (column: string) => readonly string[] | null {
  return /** @purity semi-pure-immutable */ (column) => {
    if (!MEASURED_COLUMNS.includes(column)) return null
    if (column === STATUS_COLUMN) return DELAY_REPORT_STATUSES.map((status) => statusWordOf(status, language))
    if (column === TASK_TYPE_COLUMN) return taskTypeWordsIn(language)
    return [...new Set(all.map((shown) => cellOf(shown, column)))]
  }
}

/** @purity pure */
function reportLabelOf(column: string, value: string, language: DisplayLanguage): string {
  if (column === VISIBILITY_COLUMN) return visibilityLabelOf(value, language) ?? value
  if (column === TASK_TYPE_COLUMN) return taskTypeWordOf(value, language)
  if (value === BLANK_SEARCH_VALUE) return wordOf(BLANK_WORD, language)
  return column === STATUS_COLUMN ? statusWordOf(value as DelayReportStatus, language) : value
}

// Spec: RW-6, DT-1, DT-9
/** @purity pure */
function markdownLabelOf(column: string, value: string, language: DisplayLanguage): string {
  return column === STATUS_COLUMN ? statusText(value as DelayReportStatus, language) : reportLabelOf(column, value, language)
}

// Spec: T-347, SV-7, RW-10
/** @purity pure */
function reportTableOf(
  view: TableView,
  found: () => readonly ShownTaskGroup[],
  language: DisplayLanguage,
  all?: readonly ShownTaskGroup[],
): WindowTable {
  const columns = REPORT_TABLE
  return {
    columns: DELAY_REPORT_COLUMNS,
    checkColumn: VISIBILITY_COLUMN,
    fixedCount: DELAY_REPORT_COLUMNS.indexOf(LAST_FIXED_COLUMN) + 1,
    headingOf: (column) => partWordOf(COLUMN_WORDS, column, language),
    isDateColumn: (column) => REPORT_TABLE.dates[column] !== undefined,
    valuesOf: (column) => tableColumnValues(found(), columns, column, shownSortIn(view, columns)),
    labelOf: (column, value) => reportLabelOf(column, value, language),
    ...(all === undefined ? {} : { widthSamplesOf: reportWidthSamplesIn(all, language) }),
  }
}

// Spec: TV-5
// Why: only a checked row the report holds counts; a checked task the report dropped does not.
/** @purity pure */
function reportFilterReadinessOf(view: TableView, rows: readonly DelayReportRow[]): ScheduleFilterReadiness {
  const rowed = new Set(rows.map((row) => row.taskUid))
  return scheduleFilterReadinessOf('delayDiagnosisReportWindow', view, () => rowed)
}

// Spec: RW-4, RW-6, DX-1, DX-2, DX-7, IMPS-548
/** @purity pure */
function summaryOf(
  report: DelayDiagnosticsReport,
  rows: readonly DelayReportRow[],
  language: DisplayLanguage,
  isWindow: boolean,
): readonly DelayReportLine[] {
  const word = partWordsIn(SUMMARY_WORDS, language)
  if (!report.isDiagnosed) return [{ status: null, text: word('notDiagnosed') }]
  const counts = DELAY_REPORT_STATUSES.map((status) => ({
    status,
    ...(isWindow ? { glyph: STATUS_GLYPHS[status] } : {}),
    text: filled(word('count'), { status: statusTextIn(status, language, isWindow), count: rows.filter((row) => row.status === status).length }),
  }))
  return [
    { status: null, text: filled(word('statusDate'), { date: dateText(report.statusDate) }) },
    ...counts,
    { status: null, text: filled(word('unreliable'), { count: report.unreliableCount }) },
  ]
}

// Spec: RW-4, RW-6
/** @purity pure */
function summaryLineOf(summary: readonly DelayReportLine[], language: DisplayLanguage): string {
  const [date, ...rest] = summary.map((one) => one.text)
  const word = partWordsIn(SUMMARY_WORDS, language)
  return rest.length === 0 ? (date ?? '') : `${date ?? ''}${word('afterStatusDate')}${rest.join(word('between'))}`
}

// Spec: FR-134, FR-155, T-346, RW-2, RW-11, S-636, IMPS-643
/** @purity pure */
export function delayDiagnosticsReportFromWindow(
  session: ScreenSession,
  window: DelayDiagnosticsReportWindow | null,
  view: TableView,
  report: DelayDiagnosticsReport | null,
  schedule: ScheduleData,
  layout: { readonly canvas: ScreenRect; readonly textSizeStep: number },
  fixTables: DelayFixTables = NO_DELAY_FIX_TABLES,
  isTimeOfDayVisible = false,
  viewTimeZone: unknown = null,
): DelayDiagnosticsReportView | null {
  if (window === null || report === null) return null
  const times = shownTimesOf(schedule, isTimeOfDayVisible, viewTimeZone)
  const diagnosis = diagnosisReportViewOf(session, window, view, report, schedule, layout, times)
  const words = fixWordsOf(schedule, displayLanguageOf(session), report, times)
  const values = delayFixValuesOf(window)
  const fixView = delayFixViewOf(values, fixTables, words)
  if (values.table === 'diagnosis') return { ...diagnosis, ...fixView }
  const table = fixTableViewOf(window, values.table, fixTables, words)
  const showAt = values.table === 'proposals' ? PROPOSAL_COLUMNS.indexOf(FIX_CHECK_COLUMN) : null
  const showHeading = delayFixBundleOf(fixTables.proposals).length > 0 ? 'checked' : 'empty'
  return { ...diagnosis, ...table, summary: [], glyphAt: null, showAt, showHeading, entryRefusals: [], rowRevealed: null, ...fixView }
}

// Spec: FR-134, T-346, RW-2, RW-3, RW-4, RW-9, S-636, IMPS-626, IMPS-627, IMPS-628
/** @purity pure */
function diagnosisReportViewOf(
  session: ScreenSession,
  window: DelayDiagnosticsReportWindow,
  view: TableView,
  report: DelayDiagnosticsReport,
  schedule: ScheduleData,
  layout: { readonly canvas: ScreenRect; readonly textSizeStep: number },
  times: ShownTimes,
): DelayDiagnosticsReportView {
  const language = displayLanguageOf(session)
  const isOpen = window.shown !== 'minimized'
  const reported = delayDiagnosticsReportRows(report, schedule)
  const all = isOpen ? reported : []
  const withCells = taskGroupsWithCells(all, language, times)
  const found = shownTaskGroupsFrom({ word: window.panel.word, view }, withCells)
  const listed = (): readonly ShownTaskGroup[] => shownTaskGroupsFrom({ word: window.panel.word, view: { ...view, columnFilters: [] } }, withCells)
  const table = reportTableOf(view, listed, language, withCells)
  const readiness = reportFilterReadinessOf(view, reported)
  const scheduleFilter = scheduleFilterEntryOf(view, readiness, language)
  const rows = reportRowViewsOf(view, found, window.markedRow?.taskUid ?? null)
  const markedAt = rows.findIndex((row) => row.isCurrent === true)
  return {
    heading: wordOf(HEADING, language),
    shown: window.shown,
    isInFront: window.isInFront,
    canvas: layout.canvas,
    ...windowPlaceInRange(window.panel, layout.canvas),
    textSizeStep: layout.textSizeStep,
    tableEntries: [clearEntryOf(view, language), scheduleFilter],
    titleEntries: [entryOf(TEXT_SIZE_ENTRY, language), ...windowTitleEntriesOf(window.shown, language)],
    toolEntries: reportToolEntriesOf(language),
    word: window.panel.word,
    summary: isOpen ? summaryOf(report, all, language, true) : [],
    ...windowColumnsViewOf(window, view, table, language),
    rows,
    jumpAt: JUMP_COLUMN_AT,
    rowRevealed: markedAt < 0 ? null : { at: markedAt, count: window.markedRow?.pressCount ?? 0 },
    glyphAt: DELAY_REPORT_COLUMNS.indexOf(STATUS_COLUMN),
    showAt: DELAY_REPORT_COLUMNS.indexOf(VISIBILITY_COLUMN),
    showHeading: visibilityHeadingOf(readiness),
    entryRefusals: scheduleFilterRefusalsOf(scheduleFilter, readiness, language),
  }
}

// Spec: RW-3, IC-168, IC-140, IC-108, S-623
// Why: IC-168 stands at the left end with its bold word in every table of the window (RW-11); the fix views keep these.
/** @purity pure */
function reportToolEntriesOf(language: DisplayLanguage): readonly CommandItem[] {
  return [{ ...entryOf(RE_DIAGNOSE_ENTRY, language), isLabelShown: true, isLabelBold: true }, entryOf(EXPORT_ENTRY, language), entryOf(COPY_ENTRY, language)]
}

/** @purity pure */
function reportRowViewsOf(view: TableView, found: readonly ShownTaskGroup[], markedUid: number | null): readonly DelayReportRowView[] {
  const checked = new Set(shownRowKeysOf('delayDiagnosisReportWindow', view))
  return found.map((shown) => ({
    cells: shown.cells,
    glyph: STATUS_GLYPHS[shown.row.status],
    status: shown.row.status,
    isShown: checked.has(shown.row.taskUid),
    target: { kind: 'task', taskUid: shown.row.taskUid },
    isCurrent: shown.row.taskUid === markedUid,
  }))
}

// Spec: AM-28, AV-17, T-347, IMPS-629, IMPS-639
/** @purity pure */
export function delayReportColumnHeadings(): readonly SearchColumnHeading[] {
  return columnHeadingsOf(DELAY_REPORT_COLUMNS, COLUMN_WORDS, (column) => REPORT_TABLE.dates[column] !== undefined)
}

// Spec: AM-28, AV-19, AV-20, DT-8, RW-3, SV-7, SV-8, S-636, T-372
// Why: no window state is read, so the word is the caller's; isAsShown false drops the column filters and the sort.
/** @purity pure */
export function delayReportTableRows(
  report: DelayDiagnosticsReport,
  schedule: ScheduleData,
  settings: DocumentSettings,
  look: { readonly word: string; readonly isAsShown: boolean; readonly language: DisplayLanguage },
): readonly TableRowCells[] {
  const held = tableViewOf(settings, 'delayDiagnosisReportWindow')
  const view = look.isAsShown ? held : tableWithViewsCleared(held)
  const times = shownTimesOf(schedule, settings.isTimeOfDayVisible, settings.viewTimeZone)
  const withCells = taskGroupsWithCells(delayDiagnosticsReportRows(report, schedule), look.language, times)
  const checked = new Set(shownRowKeysOf('delayDiagnosisReportWindow', view))
  return shownTaskGroupsFrom({ word: look.word, view }, withCells).map(/** @purity semi-pure-immutable */ (shown) => {
    const shownText = visibilityLabelOf(checked.has(shown.row.taskUid) ? SHOW_VALUE : HIDE_VALUE, look.language) ?? ''
    const cells = DELAY_REPORT_COLUMNS.map((column, at) => ({
      column,
      text: column === VISIBILITY_COLUMN ? shownText : (shown.cells[at] ?? BLANK_SEARCH_VALUE),
    }))
    return { key: shown.row.taskUid, cells }
  })
}

// Spec: RW-19, RW-3, RW-11, SV-7
// Why: only what hides the pressed task's row comes off; the other filters and the sort stay.
/** @purity pure */
export function delayDiagnosticsReportShowingRow(
  window: DelayDiagnosticsReportWindow,
  view: TableView,
  taskUid: number,
  rows: {
    readonly report: DelayDiagnosticsReport
    readonly schedule: ScheduleData
    readonly language: DisplayLanguage
    readonly isTimeOfDayVisible?: boolean
    readonly viewTimeZone?: unknown
  },
): { readonly window: DelayDiagnosticsReportWindow; readonly view: TableView } | null {
  const row = delayDiagnosticsReportRows(rows.report, rows.schedule).find((one) => one.taskUid === taskUid)
  if (row === undefined) return null
  const times = shownTimesIn(rows)
  const shown = { row, cells: cellsOf(row, rows.language, times) }
  const onTable = windowOnTable(window, 'diagnosis')
  const word = isWordFound(shown, onTable.panel.word) ? onTable.panel.word : ''
  const markedRow = { taskUid, pressCount: (window.markedRow?.pressCount ?? 0) + 1 }
  return {
    window: { ...onTable, panel: { ...onTable.panel, word }, markedRow },
    view: filtersShowing(shown, view),
  }
}

// Spec: SV-7, DT-5, DT-6
/** @purity pure */
function filtersShowing(shown: ShownTaskGroup, view: TableView): TableView {
  const columns = REPORT_TABLE
  return withShownFilters(view, shownFiltersOf(view.columnFilters, DELAY_REPORT_COLUMNS).flatMap(/** @purity semi-pure-immutable */ (filter) => {
    if (filteredTableRows([shown], columns, [filter], null).length > 0) return [filter]
    const values = new Set(columns.values[filter.column]?.(shown) ?? [])
    const kept = { ...filter, hiddenValues: filter.hiddenValues.filter((value) => !values.has(value)) }
    return columns.dates[filter.column] !== undefined || !isWorkingFilter(kept) ? [] : [kept]
  }))
}

// Spec: T-346, SV-7, SV-8, WB-2, WB-3, RW-1, RW-2, RW-11, RW-12, RW-14, IC-153, TV-8, UN-20
// Why: { window: null } is a close; null is an entry the window does not answer.
/** @purity pure */
export function delayDiagnosticsReportAfterEntry(
  window: DelayDiagnosticsReportWindow,
  view: TableView,
  entry: IconId,
  filterColumn: string | null,
  rows: {
    readonly report: DelayDiagnosticsReport
    readonly schedule: ScheduleData
    readonly language: DisplayLanguage
    readonly fixTables?: DelayFixTables
    readonly isTimeOfDayVisible?: boolean
    readonly viewTimeZone?: unknown
  },
  listed?: readonly string[] | null,
): DelayReportStep | null {
  const tables = rows.fixTables ?? NO_DELAY_FIX_TABLES
  const times = shownTimesIn(rows)
  const words = fixWordsOf(rows.schedule, rows.language, rows.report, times)
  const fixed = delayFixStepAfterEntry(window, view, entry, tables, words) ?? fixTableStepAfterEntry(window, view, entry, filterColumn, { tables, words, listed: listed ?? null })
  if (fixed !== null || delayFixValuesOf(window).table !== 'diagnosis') return fixed
  const all = delayDiagnosticsReportRows(rows.report, rows.schedule)
  const word = window.panel.word
  return windowAfterEntry(window, view, entry, filterColumn, {
    readiness: () => reportFilterReadinessOf(view, all),
    tableOf: (unfiltered) => reportTableOf(view, () => shownTaskGroupsOf({ word, view: unfiltered }, all, rows.language, times), rows.language),
  }, listed)
}

// Spec: SV-7, DT-8, TV-2, UN-20, IMPS-655
/** @purity pure */
export function delayDiagnosticsReportAfterFilterChange(
  window: DelayDiagnosticsReportWindow,
  view: TableView,
  change: SearchFilterChange,
): TableView {
  const after =
    change.kind === 'shown'
      ? tableAfterShownChange('delayDiagnosisReportWindow', view, change)
      : tableAfterFilterChange(window.panel, view, window.shown, change, reportTableOf(view, () => [], COLUMNS_ONLY_LANGUAGE))
  return after ?? view
}

// Spec: SV-14, IN-4
/** @purity pure */
export function delayDiagnosticsReportWithFilterClosed(window: DelayDiagnosticsReportWindow, view: TableView): DelayDiagnosticsReportWindow | null {
  const table = delayFixValuesOf(window).table
  const shape = table === 'diagnosis' ? reportTableOf(view, () => [], COLUMNS_ONLY_LANGUAGE) : fixWindowTableOf(table, () => [], COLUMNS_ONLY_LANGUAGE)
  const panel = tableWithFilterClosed(window.panel, window.shown, shape)
  return panel === null ? null : { ...window, panel }
}

// Spec: RW-9, SV-18, GR-28
/** @purity pure */
export function delayDiagnosticsReportWithColumnWidth(
  window: DelayDiagnosticsReportWindow,
  column: string,
  width: number,
): DelayDiagnosticsReportWindow {
  return windowWithColumnWidth(window, column, width)
}

// Spec: RW-6, DT-8
/** @purity pure */
function markdownViewOf(view: TableView): TableView {
  const columnFilters = shownFiltersOf(view.columnFilters, DELAY_REPORT_COLUMNS).filter((one) => one.column !== VISIBILITY_COLUMN)
  const sort = shownSortOf(view.columnSort, DELAY_REPORT_COLUMNS)
  return withColumnSort(withShownFilters(view, columnFilters), sort?.column === VISIBILITY_COLUMN ? null : sort)
}

/** @purity pure */
function markdownCellsOf(cells: readonly string[]): readonly string[] {
  return cells.filter((_, at) => DELAY_REPORT_COLUMNS[at] !== VISIBILITY_COLUMN)
}

// Spec: RW-6, T-315
/** @purity pure */
function markdownWordsOf(language: DisplayLanguage): DelayReportWords {
  const statuses = Object.fromEntries(
    DELAY_REPORT_STATUSES.map((status) => [status, { symbol: STATUS_SYMBOLS[status], word: statusWordOf(status, language) }]),
  ) as DelayReportWords['statuses']
  const word = partWordsIn(MARKDOWN_WORDS, language)
  return {
    heading: wordOf(HEADING, language),
    documentName: word('documentName'),
    madeAt: word('madeAt'),
    filter: word('filter'),
    none: word('none'),
    columns: MARKDOWN_COLUMNS.map((column) => partWordOf(COLUMN_WORDS, column, language)),
    statuses,
  }
}

// Spec: RW-6, SV-7
/** @purity pure */
function filterConditionText(one: ColumnFilter, labelOf: (value: string) => string): string {
  if (one.hiddenValues.length > 0) return `-(${one.hiddenValues.map(labelOf).join(WORD_JOIN)})`
  return `${dateText(one.fromDate)}${DATE_RANGE}${dateText(one.toDate)}`
}

// Spec: FR-134, FR-155, RW-4, RW-6, IC-108, IC-140, IO-8
/** @purity pure */
export function delayDiagnosticsReportMarkdownOf(
  window: DelayDiagnosticsReportWindow,
  view: TableView,
  report: DelayDiagnosticsReport,
  schedule: ScheduleData,
  language: DisplayLanguage,
  stamp: { readonly documentName: string; readonly madeAt: string },
  fixTables: DelayFixTables = NO_DELAY_FIX_TABLES,
  isTimeOfDayVisible = false,
  viewTimeZone: unknown = null,
): string {
  const all = delayDiagnosticsReportRows(report, schedule)
  const printed = markdownViewOf(view)
  const look = { word: window.panel.word, view: printed }
  const times = shownTimesOf(schedule, isTimeOfDayVisible, viewTimeZone)
  const rows = shownTaskGroupsOf(look, all, language, times).map((shown) => ({ status: shown.row.status, cells: markdownCellsOf(shown.cells) }))
  const columns = shownFiltersOf(printed.columnFilters, DELAY_REPORT_COLUMNS).map((one) => ({
    heading: partWordOf(COLUMN_WORDS, one.column, language),
    condition: filterConditionText(one, (value) => markdownLabelOf(one.column, value, language)),
  }))
  const dates = {
    documentName: stamp.documentName,
    statusDateLine: !report.isDiagnosed ? null : filled(partWordsIn(SUMMARY_WORDS, language)('statusDate'), { date: dateText(report.statusDate) }),
    madeAt: stamp.madeAt,
    summaryLine: summaryLineOf(summaryOf(report, all, language, false), language),
  }
  const fixes = fixMarkdownOf(window, fixTables, fixWordsOf(schedule, language, report, times))
  return delayDiagnosticsReportMarkdown(rows, { word: window.panel.word, columns }, markdownWordsOf(language), dates, fixes)
}

// Spec: RW-7, FN-5
/** @purity pure */
export function delayDiagnosticsReportFileNameOf(documentName: string, statusDate: string | null): string {
  const body = exportNameBodyOf(documentName)
  const day = dateText(statusDate).replace(/\//g, '-')
  return [...(body === '' ? [] : [body]), REPORT_FILE_WORD, day].join(FILE_NAME_JOIN) + DELAY_DIAGNOSTICS_REPORT_EXTENSION
}

const DIAGNOSIS_ENTRY: IconId = 'IC-154'
const PROPOSALS_ENTRY: IconId = 'IC-155'
const LOG_ENTRY: IconId = 'IC-156'
const OVERWRITE_FIX_ENTRY: IconId = 'IC-157'
const BACKUP_FIX_ENTRY: IconId = 'IC-158'
const ADOPT_ALL_ENTRY: IconId = 'IC-166'
const FIX_LOG_TSV_ENTRY: IconId = 'IC-169'
const PREVIOUS_FIX_ENTRY: IconId = 'IC-159'
const NEXT_FIX_ENTRY: IconId = 'IC-160'

const TABLE_OF_ENTRY: { readonly [entry: IconId]: DelayReportTable } = {
  [DIAGNOSIS_ENTRY]: 'diagnosis',
  [PROPOSALS_ENTRY]: 'proposals',
  [LOG_ENTRY]: 'log',
}

const WRITE_FORM_OF_ENTRY: { readonly [entry: IconId]: DelayFixWriteForm } = {
  [OVERWRITE_FIX_ENTRY]: 'beforeFixOverwrite',
  [BACKUP_FIX_ENTRY]: 'beforeFixBackup',
}

const STEP_OF_ENTRY: { readonly [entry: IconId]: number } = { [PREVIOUS_FIX_ENTRY]: -1, [NEXT_FIX_ENTRY]: 1 }

const FIX_COLUMN_WORDS: ReadonlyMap<string, LanguageWord> = new Map(displayWords.delayFixColumns.map((entry) => [entry.specTableRowId, entry.text]))
const FIX_WORDS: ReadonlyMap<string, LanguageWord> = new Map(displayWords.delayFixes.map((entry) => [entry.part, entry.text]))
const ITEM_WORDS: ReadonlyMap<string, LanguageWord> = new Map(displayWords.properties.map((entry) => [entry.specTableRowId, entry.label]))
const BLANK_WORD = displayWords.searchPanel.find((entry) => entry.part === 'blank')?.text

const ITEM_OF_TASK_COLUMN: ReadonlyMap<string, string> = new Map(
  propertyItems.items.filter((item) => item.appliesTo === 'Task' && item.columns.length === 1).map((item) => [item.columns[0] ?? '', item.specTableRowId]),
)

const LINK_TYPE_ABBREVIATIONS: ReadonlyMap<number, string> = new Map(
  dependencyKinds.dependencyKinds.map((kind) => [kind.linkType, kind.abbreviation]),
)

const FIX_COLUMNS: readonly string[] = displayWords.delayFixColumns.map((entry) => entry.specTableRowId)
const PROPOSAL_COLUMNS: readonly string[] = delayFixColumnsOf('proposals', FIX_COLUMNS)
const LOG_COLUMNS: readonly string[] = delayFixColumnsOf('log', FIX_COLUMNS)

const CHECK_MARK = '\u2713'

const FIX_JUMP_COLUMN = 'FM-5'

const FIX_CHECK_COLUMN = 'FM-1'

const FIX_TASK_TYPE_COLUMN = 'FM-9'

const FIX_DATE_COLUMN = 'FM-2'

const FIX_AFTER_COLUMN = 'FM-8'

const FIX_WORD_COLUMNS: readonly string[] = ['FM-4', 'FM-5', 'FM-6']

const DEFAULT_WIDTH_FIX_COLUMNS: readonly string[] = ['FM-4', 'FM-5']

export type DelayReportTable = 'diagnosis' | 'proposals' | 'log'

type FixTable = Exclude<DelayReportTable, 'diagnosis'>

export type DelayFixWriteForm = 'beforeFixOverwrite' | 'beforeFixBackup'

// Why: never saved (FR-155 MUST NOT); each fix table keeps its own view, and picks are proposeDelayFixes' checks by row key.
export interface DelayFixWindowValues {
  readonly table: DelayReportTable
  readonly views: Readonly<Record<FixTable, TableView>>
  readonly picks: Readonly<Record<string, DelayFixCheck>>
  readonly at: string | null
}

export type DelayFixTelling =
  | { readonly kind: 'fixed'; readonly count: number }
  | { readonly kind: 'refused'; readonly row: FixProposalRow; readonly reason: string }

// Why: the proposals come in the default order of T-374; telling is what the last bundle came to, absent before any.
export interface DelayFixTables {
  readonly proposals: readonly FixProposalRow[]
  readonly log: readonly FixLogRow[]
  readonly telling?: DelayFixTelling | null
}

export const NO_DELAY_FIX_TABLES: DelayFixTables = { proposals: [], log: [] }

const NO_FIX_VIEW: TableView = {}

export const NO_DELAY_FIX_VALUES: DelayFixWindowValues = {
  table: 'diagnosis',
  views: { proposals: NO_FIX_VIEW, log: NO_FIX_VIEW },
  picks: {},
  at: null,
}

// Why: a choice answers by its key, never by its place; dateNote is the cell's text drawn after the date field (FM-8).
export interface DelayFixCellView {
  readonly key: string
  readonly check: 'on' | 'off' | 'held' | 'disabled' | 'none'
  readonly choices: readonly { readonly key: string; readonly label: string; readonly isChosen: boolean }[] | null
  readonly blankChoice: string
  readonly date: string | null
  readonly dateNote: string | null
  readonly isCurrent: boolean
}

export interface DelayFixRowView extends SearchRowView {
  readonly status: null
  readonly fix: DelayFixCellView | null
}

export interface DelayFixFooterView {
  readonly count: string
  readonly entries: readonly CommandItem[]
  readonly notice: string | null
}

// Why: a step that asks the shell for more than a window and a view: a save before a fix bundle, or a jump.
export type DelayReportAsk =
  | { readonly kind: 'fixWrite'; readonly writeForm: DelayFixWriteForm; readonly fixBundle: readonly FixProposalRow[] }
  | { readonly kind: 'fixJump'; readonly target: SearchRowView['target'] }

export interface DelayReportStep extends WindowStep {
  readonly asked?: DelayReportAsk
}

/** @purity pure */
export function delayFixValuesOf(window: DelayDiagnosticsReportWindow): DelayFixWindowValues {
  return window.fixes ?? NO_DELAY_FIX_VALUES
}

/** @purity pure */
function withFixValues(window: DelayDiagnosticsReportWindow, changed: Partial<DelayFixWindowValues>): DelayDiagnosticsReportWindow {
  return { ...window, fixes: { ...delayFixValuesOf(window), ...changed } }
}

/** @purity pure */
function fixWordOf(part: string, language: DisplayLanguage): string {
  return partWordOf(FIX_WORDS, part, language)
}

// Spec: FM-4, DT-7, VO-5
// Why: a finding of the report reads as its DT-7 text; a chain row's finding is no finding of the report, so it reads as its aspect.
/** @purity pure */
function fixFindingWordOf(report: DelayDiagnosticsReport | null, findingReason: FindingReason, taskUid: number, language: DisplayLanguage, times: ShownTimes): string {
  const finding = report?.findings.find((one) => one.findingReason === findingReason && one.taskUid === taskUid)
  if (finding !== undefined) return findingText(finding, language, times)
  if (findingReason === MILESTONE_ACHIEVED_REASON) return partWordOf(REASON_WORDS, 'milestoneAchieved', language)
  const findingRow = findingRowOf(findingReason)
  if (!ASPECT_WORDS.has(findingRow) && findingRow.startsWith(OMISSION_ROW_HEAD)) return partWordOf(REASON_WORDS, 'missingActual', language)
  return rowWordOf(ASPECT_WORDS, findingRow, language)
}

// Spec: FM-6, T-016
/** @purity pure */
function fixColumnWordOf(column: string, language: DisplayLanguage): string {
  const item = ITEM_WORDS.has(column) ? column : ITEM_OF_TASK_COLUMN.get(column)
  return item === undefined ? column : rowWordOf(ITEM_WORDS, item, language)
}

// Spec: FM-8, T-373, AV-37
// Why: the words keep one part per wording the screen shows; the Agent API's choice word names the act (JDG-4475), so
// deleteDependency reads "Delete A -> B" among the lines of a dependency loop (FA-1) and "Delete the Dependency Line" elsewhere.
const FIX_WORD_PART_OF_CHOICE: Readonly<Record<DelayFixChoiceWord, string>> = {
  deleteDependency: 'deleteLink',
  keepDependencyDeleteDuplicates: 'keepThisLink',
  setPlannedDate: 'setPlannedDate',
  clearSuspensionValues: 'clearPauseValues',
  markStarted: 'markAsStarted',
  clearParentActualFinish: 'clearParentActualFinish',
  finishChildrenAtParentActualFinish: 'finishChildrenOnParentFinish',
  clearMilestoneActuals: 'clearMilestoneActuals',
  finishPredecessorsAtMilestoneActualFinish: 'finishPredecessorsOnMilestoneDate',
  moveSuccessorToEarliestDate: 'moveSuccessorToEarliestDate',
  moveStatusDateToActual: 'moveStatusDateToActual',
  markFinished: 'markAsFinished',
  markStillInProgress: 'markAsStillInProgress',
}

/** @purity pure */
function fixWordPartOf(word: DelayFixChoiceWord, findingReason: FindingReason): string {
  return word === 'deleteDependency' && findingReason === 'dependencyCycle' ? 'deleteLinkBetween' : FIX_WORD_PART_OF_CHOICE[word]
}

// Spec: FM-8, T-373
/** @purity pure */
function fixChoiceWordOf(choice: DelayFixChoice, findingReason: FindingReason, nameOf: (taskUid: number) => string, language: DisplayLanguage): string {
  return filled(fixWordOf(fixWordPartOf(choice.word, findingReason), language), {
    predecessor: choice.predecessorUid === null ? '' : nameOf(choice.predecessorUid),
    successor: choice.successorUid === null ? '' : nameOf(choice.successorUid),
    date: dateText(choice.dateTime),
    taskGroup: choice.taskGroupName ?? '',
  })
}

interface FixWords {
  readonly language: DisplayLanguage
  readonly cells: DelayFixWords
}

// Spec: FM-10, XO-2
// Why: a person is never named (GRS holds no user account); an AI is named only when it gave a name.
/** @purity pure */
function fixWriterWordOf(writer: Parameters<DelayFixWords['fixedByOf']>[0], language: DisplayLanguage): string {
  if (writer.type === 'user') return fixWordOf('fixedByPerson', language)
  const name = writer.name ?? ''
  return name === '' ? fixWordOf('fixedByAgent', language) : filled(fixWordOf('fixedByNamedAgent', language), { name })
}

// Spec: T-374, FM-3, FM-8, FM-10
/** @purity pure */
function fixWordsOf(schedule: ScheduleData, language: DisplayLanguage, report: DelayDiagnosticsReport | null, times: ShownTimes): FixWords {
  const tasks = schedule.tasks ?? []
  const names = new Map(tasks.map((task) => [task.uid, task.name]))
  const nameOf = (taskUid: number): string => names.get(taskUid) ?? String(taskUid)
  const milestones = new Set(tasks.flatMap((task) => (task.milestone === true ? [task.uid] : [])))
  const word = (part: string): string => fixWordOf(part, language)
  return {
    language,
    cells: {
      empty: wordOf(BLANK_WORD, language),
      suggested: word('suggested'),
      choosePlaceholder: word('choosePlaceholder'),
      openFieldHint: word('openFieldHint'),
      cascadePrefix: word('cascadePrefix'),
      readOnlyReason: word('readOnlyReason'),
      fixKindOf: word,
      findingOf: (findingRow, taskUid) => fixFindingWordOf(report, findingRow, taskUid, language, times),
      columnOf: (column) => fixColumnWordOf(column, language),
      choiceOf: (choice, findingReason) => fixChoiceWordOf(choice, findingReason, nameOf, language),
      taskNameOf: nameOf,
      taskTypeWordOf: (taskUid) => taskTypeWordOf(taskTypeOf(milestones.has(taskUid)), language),
      linkTypeOf: (linkType) => LINK_TYPE_ABBREVIATIONS.get(linkType) ?? String(linkType),
      fixedByOf: (writer) => fixWriterWordOf(writer, language),
    },
  }
}

// Spec: FM-1, T-373, RW-16, IMPS-665, IMPS-675
// Why: proposeDelayFixes settled each box; a row an earlier row mends stays checked with that row and is held there.
/** @purity pure */
function fixCheckOf(row: FixProposalRow): DelayFixCellView['check'] {
  if (row.fixType === 'byHand') return 'none'
  if (row.isCheckable) return row.isChecked ? 'on' : 'off'
  if (row.refusalReason === null && row.fixType === 'choose' && row.chosenChoiceKey === null) return 'off'
  return row.isChecked ? 'held' : 'disabled'
}

// Spec: FR-155, RW-12
/** @purity pure */
export function delayFixBundleOf(rows: readonly FixProposalRow[]): readonly FixProposalRow[] {
  return rows.filter((row) => row.isChecked && row.isCheckable)
}

interface ShownFixRow {
  readonly row: FixProposalRow | FixLogRow
  readonly cells: readonly string[]
  readonly columns: readonly string[]
  readonly blankWord: string
}

/** @purity pure */
function proposalOf(shown: ShownFixRow): FixProposalRow | null {
  return 'key' in shown.row ? shown.row : null
}

/** @purity pure */
function fixCellOf(shown: ShownFixRow, column: string): string {
  return shown.cells[shown.columns.indexOf(column)] ?? BLANK_SEARCH_VALUE
}

// Spec: SV-7, SV-8, FM-7
// Why: a cell that shows the blank word holds the empty value, so it lists as (Blanks) and sorts last.
/** @purity pure */
function fixValueOf(shown: ShownFixRow, column: string): string {
  const text = fixCellOf(shown, column)
  return text === shown.blankWord ? BLANK_SEARCH_VALUE : text
}

const FIX_TABLE: TableColumns<ShownFixRow> = {
  values: Object.fromEntries(FIX_COLUMNS.map((column) => [column, (shown: ShownFixRow) => [fixValueOf(shown, column)]])),
  dates: {
    [FIX_DATE_COLUMN]: (shown) => (shown.columns.includes(FIX_DATE_COLUMN) ? fixCellOf(shown, FIX_DATE_COLUMN).replace(/\//g, '-').slice(0, 10) : null),
  },
  orders: {
    'FM-3': (a, b) => DELAY_FIX_KINDS.findIndex((type) => fixKindWordMatches(type, a)) - DELAY_FIX_KINDS.findIndex((type) => fixKindWordMatches(type, b)),
    'FM-9': (a, b) => taskTypeRankOfWord(a) - taskTypeRankOfWord(b),
  },
}

// Spec: SV-8, FM-9
/** @purity pure */
function taskTypeRankOfWord(word: string): number {
  return TASK_TYPES_ASCENDING.findIndex((taskType) => taskTypeWordOf(taskType, 'ja') === word || taskTypeWordOf(taskType, 'en') === word)
}

/** @purity pure */
function fixKindWordMatches(type: FixProposalRow['fixType'], word: string): boolean {
  return fixWordOf(type, 'ja') === word || fixWordOf(type, 'en') === word
}

// Spec: IMPS-684
// Why: a chain row stays right under its source row, however the table is sorted.
/** @purity pure */
function withCascadesUnderOrigins(kept: readonly ShownFixRow[]): readonly ShownFixRow[] {
  const proposals = kept.flatMap((shown) => proposalOf(shown) ?? [])
  if (proposals.length !== kept.length) return kept
  const at = new Map(proposals.map((row, index) => [row.key, index]))
  const placeOf = (row: FixProposalRow): number => at.get(row.key) ?? 0
  return delayFixRowsInOrder(proposals, (a, b) => placeOf(a) - placeOf(b)).flatMap((row) => kept[placeOf(row)] ?? [])
}

/** @purity pure */
export function delayFixColumnHeadings(table: FixTable): readonly { readonly column: string; readonly ja: string; readonly en: string }[] {
  return (table === 'log' ? LOG_COLUMNS : PROPOSAL_COLUMNS).map((column) => ({ column, ja: partWordOf(FIX_COLUMN_WORDS, column, 'ja'), en: partWordOf(FIX_COLUMN_WORDS, column, 'en') }))
}

// Spec: AM-28, T-374, RW-11
// Why: no window state is read: the word is the caller's, and the fix tables hold no view in the document (FR-155).
/** @purity pure */
export function delayFixTableRows(
  table: FixTable,
  tables: DelayFixTables,
  document: { readonly scheduleData: ScheduleData; readonly documentSettings: DocumentSettings },
  report: DelayDiagnosticsReport,
  look: { readonly word: string; readonly language: DisplayLanguage },
): readonly TableRowCells[] {
  const { scheduleData: schedule, documentSettings } = document
  const words = fixWordsOf(schedule, look.language, report, shownTimesOf(schedule, documentSettings.isTimeOfDayVisible, documentSettings.viewTimeZone))
  return shownFixRowsOf(table, tables, words)
    .filter((shown) => isFixWordFound(shown, look.word))
    .map((shown, at) => ({ key: 'key' in shown.row ? shown.row.key : at, cells: shown.columns.map((column) => ({ column, text: fixCellOf(shown, column) })) }))
}

// Spec: RW-11, SV-4
/** @purity pure */
function isFixWordFound(shown: ShownFixRow, word: string): boolean {
  return word === '' || FIX_WORD_COLUMNS.some((column) => isSearchWordFound(fixCellOf(shown, column), word))
}

/** @purity pure */
function shownFixRowsOf(table: FixTable, tables: DelayFixTables, words: FixWords): readonly ShownFixRow[] {
  if (table === 'log') {
    return delayFixLogRowsInOrder(tables.log).map((row) => ({ row, cells: delayFixLogCells(row, words.cells, FIX_COLUMNS), columns: LOG_COLUMNS, blankWord: words.cells.empty }))
  }
  return tables.proposals.map((row) => ({ row, cells: delayFixProposalCells(row, words.cells, FIX_COLUMNS), columns: PROPOSAL_COLUMNS, blankWord: words.cells.empty }))
}

/** @purity pure */
function foundFixRowsOf(all: readonly ShownFixRow[], word: string, view: TableView): readonly ShownFixRow[] {
  const found = all.filter((shown) => isFixWordFound(shown, word))
  return withCascadesUnderOrigins(filteredRowsIn(found, FIX_TABLE, view))
}

// Spec: T-374, RW-9, RW-10, SV-18, IMPS-686, IMPS-691
/** @purity pure */
function fixWindowTableOf(
  table: FixTable,
  found: () => readonly ShownFixRow[],
  language: DisplayLanguage,
  listed: { readonly rows: () => readonly ShownFixRow[]; readonly sort: ColumnSort | null } = { rows: found, sort: null },
  all?: readonly ShownFixRow[],
): WindowTable {
  const columns = table === 'log' ? LOG_COLUMNS : PROPOSAL_COLUMNS
  return {
    columns,
    fixedCount: columns.indexOf(FIX_JUMP_COLUMN) + 1,
    ...(table === 'log' ? {} : { checkColumn: FIX_CHECK_COLUMN }),
    headingOf: (column) => partWordOf(FIX_COLUMN_WORDS, column, language),
    isDateColumn: (column) => column === FIX_DATE_COLUMN,
    valuesOf: (column) => tableColumnValues(listed.rows(), FIX_TABLE, column, listed.sort),
    labelOf: (_column, value) => (value === BLANK_SEARCH_VALUE ? wordOf(BLANK_WORD, language) : value),
    ...(all === undefined ? {} : { widthSamplesOf: fixWidthSamplesIn(all, language) }),
  }
}

// Spec: T-374, SV-18, FM-1, FM-9, IMPS-687, IMPS-688
// Why: FM-1's value is a check box, narrower than its heading word and IC-122, so the heading alone sets its width.
/** @purity pure */
function fixWidthSamplesIn(all: readonly ShownFixRow[], language: DisplayLanguage): (column: string) => readonly string[] | null {
  return /** @purity semi-pure-immutable */ (column) => {
    if (DEFAULT_WIDTH_FIX_COLUMNS.includes(column)) return null
    if (column === FIX_CHECK_COLUMN) return []
    if (column === FIX_TASK_TYPE_COLUMN) return taskTypeWordsIn(language)
    return [...new Set(all.map((shown) => fixCellOf(shown, column)))]
  }
}

// Spec: RW-13, T-373, SJ-0, IMPS-665
// Why: a proposal row jumps to the task holding its field and rings the related tasks (RW-13); a log row jumps as a search row does.
/** @purity pure */
function fixTargetOf(shown: ShownFixRow): SearchRowView['target'] {
  const row = proposalOf(shown)
  if (row === null) return { kind: 'task', taskUid: shown.row.taskUid }
  const jumpUid = row.manualEditTarget?.taskUid ?? row.taskUid
  return {
    kind: 'task',
    taskUid: jumpUid,
    relatedTaskUids: row.relatedTaskUids.filter((uid) => uid !== jumpUid),
    openField: row.manualEditTarget === null ? null : propertyRowOf(row.manualEditTarget.propertyField),
  }
}

// Spec: FM-1, FM-8, T-373
/** @purity pure */
function fixCellViewOf(shown: ShownFixRow, row: FixProposalRow, values: DelayFixWindowValues, words: FixWords): DelayFixCellView {
  const isOpen = row.refusalReason === null
  const isDated = isOpen && row.fixType === 'suggestedDate'
  return {
    key: row.key,
    check: fixCheckOf(row),
    choices: isOpen && row.fixType === 'choose' && row.choices.length > 1
      ? row.choices.map((choice) => ({ key: choice.key, label: words.cells.choiceOf(choice, row.findingReason), isChosen: row.chosenChoiceKey === choice.key }))
      : null,
    blankChoice: words.cells.choosePlaceholder,
    date: isDated ? (row.after?.type === 'dateTime' ? row.after.dateTime : row.suggestedDay) : null,
    dateNote: isDated ? fixCellOf(shown, FIX_AFTER_COLUMN) : null,
    isCurrent: values.at === row.key,
  }
}

/** @purity pure */
function fixRowViewsOf(found: readonly ShownFixRow[], values: DelayFixWindowValues, words: FixWords): readonly DelayFixRowView[] {
  return found.map(/** @purity pure */ (shown) => {
    const row = proposalOf(shown)
    return {
      cells: shown.cells,
      glyph: null,
      status: null,
      target: fixTargetOf(shown),
      fix: row === null ? null : fixCellViewOf(shown, row, values, words),
    }
  })
}

// Spec: RW-11, IC-154, IC-155, IC-156, EN-6
/** @purity pure */
function delayReportTabEntriesOf(values: DelayFixWindowValues, tables: DelayFixTables, language: DisplayLanguage): readonly CommandItem[] {
  const tabs = [entryOf(DIAGNOSIS_ENTRY, language, values.table === 'diagnosis'), entryOf(PROPOSALS_ENTRY, language, values.table === 'proposals')]
  return tables.log.length === 0 ? tabs : [...tabs, entryOf(LOG_ENTRY, language, values.table === 'log')]
}

const REASON_ROW_WORDS: ReadonlyMap<string, LanguageWord> = new Map(displayWords.reasons.map((entry) => [entry.specTableRowId, entry.text]))

// Spec: RW-17, FR-155, NT-1, T-233, IMPS-650
/** @purity pure */
function delayFixTellingText(telling: DelayFixTelling, words: FixWords): string {
  const language = words.language
  if (telling.kind === 'fixed') return filled(fixWordOf('fixedNotice', language), { n: telling.count })
  const row = `${words.cells.findingOf(telling.row.findingReason, telling.row.taskUid)} / ${words.cells.taskNameOf(telling.row.taskUid)}`
  return filled(fixWordOf('refusedNotice', language), { row, reason: rowWordOf(REASON_ROW_WORDS, telling.reason, language) })
}

// Spec: RW-12, RW-17, RW-18, RW-20, IC-166, IC-157, IC-158, IC-169, FR-092
/** @purity pure */
function delayFixFooterOf(values: DelayFixWindowValues, tables: DelayFixTables, words: FixWords): DelayFixFooterView | null {
  const language = words.language
  if (values.table === 'log') return { count: '', entries: [entryOf(FIX_LOG_TSV_ENTRY, language)], notice: null }
  if (values.table !== 'proposals') return null
  const count = delayFixBundleOf(tables.proposals).length
  const adoptAll = { ...entryOf(ADOPT_ALL_ENTRY, language), isEnabled: tables.proposals.some(isAdoptable) }
  const writes = [OVERWRITE_FIX_ENTRY, BACKUP_FIX_ENTRY].map((icon) => ({ ...entryOf(icon, language), isEnabled: count > 0 }))
  const notice = tables.telling === undefined || tables.telling === null ? null : delayFixTellingText(tables.telling, words)
  return { count: filled(fixWordOf('fixCount', language), { n: count }), entries: [adoptAll, ...writes], notice }
}

/** @purity pure */
function isAdoptable(row: FixProposalRow): boolean {
  return isRecommendedDelayFix(row) && !row.isChecked
}

// Spec: RW-14
/** @purity pure */
function byHandKeysOf(tables: DelayFixTables, values: DelayFixWindowValues, words: FixWords): readonly string[] {
  const shown = foundFixRowsOf(shownFixRowsOf('proposals', tables, words), '', values.views.proposals)
  return shown.flatMap(/** @purity pure */ (one) => {
    const row = proposalOf(one)
    return row === null || row.fixType === 'automatic' ? [] : [row.key]
  })
}

/** @purity pure */
function walkPlaceOf(tables: DelayFixTables, values: DelayFixWindowValues, words: FixWords): { readonly keys: readonly string[]; readonly at: number } {
  const keys = byHandKeysOf(tables, values, words)
  return { keys, at: values.at === null ? -1 : keys.indexOf(values.at) }
}

// Spec: RW-14, IC-159, IC-160, FR-092
/** @purity pure */
function delayFixWalkOf(values: DelayFixWindowValues, tables: DelayFixTables, words: FixWords): { readonly entries: readonly CommandItem[]; readonly counter: string } {
  const language = words.language
  const { keys, at } = walkPlaceOf(tables, values, words)
  const entries = [
    { ...entryOf(PREVIOUS_FIX_ENTRY, language), isEnabled: at > 0 },
    { ...entryOf(NEXT_FIX_ENTRY, language), isEnabled: at < keys.length - 1 },
  ]
  return { entries, counter: filled(fixWordOf('humanCounter', language), { k: at + 1, m: keys.length }) }
}

// Why: tabCounts is the count each tab adds after its word (RW-11); the entry's label stays the dictionary's word (FR-038).
export interface DelayFixView {
  readonly tabEntries: readonly CommandItem[]
  readonly tabCounts: { readonly [entry: IconId]: number }
  readonly walkEntries: readonly CommandItem[]
  readonly walkCounter: string
  readonly fixFooter: DelayFixFooterView | null
  readonly fixTable: FixTable | null
}

/** @purity pure */
function delayFixViewOf(values: DelayFixWindowValues, tables: DelayFixTables, words: FixWords): DelayFixView {
  const language = words.language
  const walk = delayFixWalkOf(values, tables, words)
  return {
    tabEntries: delayReportTabEntriesOf(values, tables, language),
    tabCounts: { [PROPOSALS_ENTRY]: tables.proposals.length, [LOG_ENTRY]: tables.log.length },
    walkEntries: walk.entries,
    walkCounter: walk.counter,
    fixFooter: delayFixFooterOf(values, tables, words),
    fixTable: values.table === 'diagnosis' ? null : values.table,
  }
}

// Spec: T-374, RW-11, RW-13, SV-7, IMPS-643
/** @purity pure */
function fixTableViewOf(
  window: DelayDiagnosticsReportWindow,
  table: FixTable,
  tables: DelayFixTables,
  words: FixWords,
): Pick<DelayDiagnosticsReportView, 'rows' | 'columns' | 'filterMenu' | 'jumpAt' | 'tableEntries'> {
  const language = words.language
  const values = delayFixValuesOf(window)
  const view = values.views[table]
  const all = window.shown === 'minimized' ? [] : shownFixRowsOf(table, tables, words)
  const found = foundFixRowsOf(all, window.panel.word, view)
  const listed = (): readonly ShownFixRow[] => foundFixRowsOf(all, window.panel.word, { ...view, columnFilters: [] })
  const shape = fixWindowTableOf(table, () => found, language, { rows: listed, sort: shownSortIn(view, FIX_TABLE) }, all)
  return {
    ...windowColumnsViewOf(window, view, shape, language),
    rows: fixRowViewsOf(found, values, words),
    jumpAt: shape.columns.indexOf(FIX_JUMP_COLUMN),
    tableEntries: [clearEntryOf(view, language)],
  }
}

// Spec: RW-6, T-374
/** @purity pure */
function fixMarkdownSectionOf(table: FixTable, window: DelayDiagnosticsReportWindow, tables: DelayFixTables, words: FixWords): DelayFixMarkdownSection {
  const language = words.language
  const view = delayFixValuesOf(window).views[table]
  const found = foundFixRowsOf(shownFixRowsOf(table, tables, words), window.panel.word, view)
  const columns = table === 'log' ? LOG_COLUMNS : PROPOSAL_COLUMNS
  const filters = shownFiltersOf(view.columnFilters, columnsOfTable(FIX_TABLE)).map((one) => ({
    heading: partWordOf(FIX_COLUMN_WORDS, one.column, language),
    condition: filterConditionText(one, (value) => value),
  }))
  return {
    heading: entryOf(table === 'log' ? LOG_ENTRY : PROPOSALS_ENTRY, language).label,
    filter: { word: window.panel.word, columns: filters },
    columns: columns.map((column) => partWordOf(FIX_COLUMN_WORDS, column, language)),
    rows: found.map((shown) => shown.cells),
  }
}

// Spec: RW-20
// Why: no DelayFixValue type names a Task yet, so the two uid cells stay empty until one does.
/** @purity pure */
function taskUidCellOf(value: DelayFixValue | null): string {
  if (value === null) return ''
  switch (value.type) {
    case 'empty':
    case 'dateTime':
    case 'dateTimes':
    case 'flag':
    case 'links':
      return ''
  }
}

const FIX_LOG_TSV_UID_PARTS = ['tsvTaskUid', 'tsvBeforeUid', 'tsvAfterUid'] as const

// Spec: RW-20, IO-9, IC-169, IMPS-653
// Why: the rows the Fix Log table shows, in its order and filter, so the file is what the person sees (RW-6).
/** @purity pure */
export function delayFixLogTsvOf(
  window: DelayDiagnosticsReportWindow,
  report: DelayDiagnosticsReport,
  schedule: ScheduleData,
  language: DisplayLanguage,
  fixTables: DelayFixTables = NO_DELAY_FIX_TABLES,
  isTimeOfDayVisible = false,
  viewTimeZone: unknown = null,
): string {
  const words = fixWordsOf(schedule, language, report, shownTimesOf(schedule, isTimeOfDayVisible, viewTimeZone))
  return fixLogTsvOf(foundFixRowsOf(shownFixRowsOf('log', fixTables, words), window.panel.word, delayFixValuesOf(window).views.log), language)
}

// Why: no window state is read, so every row of the log in the table's order (CR-814).
/** @purity pure */
export function delayFixLogTsvWhole(
  fixTables: DelayFixTables,
  document: { readonly scheduleData: ScheduleData; readonly documentSettings: DocumentSettings },
  report: DelayDiagnosticsReport,
  language: DisplayLanguage,
): string {
  const { scheduleData: schedule, documentSettings } = document
  const words = fixWordsOf(schedule, language, report, shownTimesOf(schedule, documentSettings.isTimeOfDayVisible, documentSettings.viewTimeZone))
  return fixLogTsvOf(shownFixRowsOf('log', fixTables, words), language)
}

/** @purity pure */
function fixLogTsvOf(found: ReturnType<typeof foundFixRowsOf>, language: DisplayLanguage): string {
  const headings = [
    ...LOG_COLUMNS.map((column) => partWordOf(FIX_COLUMN_WORDS, column, language)),
    ...FIX_LOG_TSV_UID_PARTS.map((part) => fixWordOf(part, language)),
  ]
  const rows = found.map((shown) => [...shown.cells, String(shown.row.taskUid), taskUidCellOf(shown.row.before), taskUidCellOf(shown.row.after)])
  return delayFixLogTsv(headings, rows)
}

export const DELAY_FIX_LOG_EXTENSION = exportFormats.files.find((one) => one.specTableRowId === 'IO-9')?.extension ?? ''

// Spec: RW-6
/** @purity pure */
function fixMarkdownOf(window: DelayDiagnosticsReportWindow, tables: DelayFixTables, words: FixWords): DelayFixMarkdown {
  const log = tables.log.length === 0 ? null : fixMarkdownSectionOf('log', window, tables, words)
  return { proposals: fixMarkdownSectionOf('proposals', window, tables, words), log }
}

/** @purity pure */
function windowOnTable(window: DelayDiagnosticsReportWindow, table: DelayReportTable): DelayDiagnosticsReportWindow {
  if (delayFixValuesOf(window).table === table) return window
  return withFixValues({ ...window, panel: panelWithFilterShut(window.panel) }, { table })
}

// Spec: RW-14, RW-13
/** @purity pure */
function stepAfterWalk(window: DelayDiagnosticsReportWindow, view: TableView, step: number, tables: DelayFixTables, words: FixWords): DelayReportStep | null {
  const values = delayFixValuesOf(window)
  const { keys, at } = walkPlaceOf(tables, values, words)
  const next = keys[at + step]
  const row = tables.proposals.find((one) => one.key === next)
  if (next === undefined || at + step < 0 || row === undefined) return null
  const moved = withFixValues(windowOnTable(window, 'proposals'), { at: next })
  return { window: moved, view, asked: { kind: 'fixJump', target: fixTargetOf({ row, cells: [], columns: [], blankWord: '' }) } }
}

// Spec: RW-12, FR-155, T-290
/** @purity pure */
function stepAfterFixWrite(window: DelayDiagnosticsReportWindow, view: TableView, writeForm: DelayFixWriteForm, tables: DelayFixTables): DelayReportStep | null {
  const values = delayFixValuesOf(window)
  const fixBundle = delayFixBundleOf(tables.proposals)
  if (values.table !== 'proposals' || fixBundle.length === 0) return null
  return { window, view, asked: { kind: 'fixWrite', writeForm, fixBundle } }
}

// Why: RW-18 writes no document, so no undo step (FR-155); inert with nothing to tick (FR-092); remade once (RW-16).
/** @purity pure */
function stepAfterAdoptAll(window: DelayDiagnosticsReportWindow, view: TableView, tables: DelayFixTables): DelayReportStep | null {
  if (delayFixValuesOf(window).table !== 'proposals' || !tables.proposals.some(isAdoptable)) return null
  return { window: delayDiagnosticsReportWithAdoptAll(window, tables), view }
}

// Spec: RW-11, RW-12, RW-14, IC-154, IC-160
// Why: null is an entry of no fix; the diagnosis table's own entries go on to windowAfterEntry.
/** @purity pure */
function delayFixStepAfterEntry(
  window: DelayDiagnosticsReportWindow,
  view: TableView,
  entry: IconId,
  tables: DelayFixTables,
  words: FixWords,
): DelayReportStep | null {
  const table = TABLE_OF_ENTRY[entry]
  if (table !== undefined) return table === 'log' && tables.log.length === 0 ? null : { window: windowOnTable(window, table), view }
  if (entry === ADOPT_ALL_ENTRY) return stepAfterAdoptAll(window, view, tables)
  const writeForm = WRITE_FORM_OF_ENTRY[entry]
  if (writeForm !== undefined) return stepAfterFixWrite(window, view, writeForm, tables)
  const step = STEP_OF_ENTRY[entry]
  return step === undefined ? null : stepAfterWalk(window, view, step, tables, words)
}

// Spec: RW-11, IC-153, SV-7, SV-8
// Why: on a fix table the column filters and the sort are the window's, so the document's view comes back untouched (FR-155).
/** @purity pure */
function fixTableStepAfterEntry(
  window: DelayDiagnosticsReportWindow,
  view: TableView,
  entry: IconId,
  filterColumn: string | null,
  answers: { readonly tables: DelayFixTables; readonly words: FixWords; readonly listed?: readonly string[] | null },
): DelayReportStep | null {
  const values = delayFixValuesOf(window)
  if (values.table === 'diagnosis') return null
  const table = values.table
  const all = shownFixRowsOf(table, answers.tables, answers.words)
  const word = window.panel.word
  const step = windowAfterEntry(window, values.views[table], entry, filterColumn, {
    readiness: () => 'nothingChecked',
    tableOf: (unfiltered) => fixWindowTableOf(table, () => foundFixRowsOf(all, word, unfiltered), answers.words.language),
  }, answers.listed)
  if (step === null) return null
  if (step.window === null) return { window: null, view: tableWithScheduleFilterOff(view) }
  return { window: withFixValues(step.window, { views: { ...values.views, [table]: step.view } }), view }
}

export type DelayFixPickChange = Extract<SearchFilterChange, { readonly kind: 'fixPick' }>

// Spec: RW-16, FM-1, FM-8
/** @purity pure */
function pickAfterChange(held: DelayFixCheck | undefined, change: DelayFixPickChange): DelayFixCheck {
  const pick = held ?? { key: change.key, checked: null, choice: null, date: null }
  if (change.part === 'check') return { ...pick, checked: change.value === CHECK_MARK }
  if (change.part === 'date') return { ...pick, date: change.value === '' ? null : change.value, checked: true }
  const choice = change.value === '' ? null : change.value
  return { ...pick, choice, checked: choice !== null }
}

// Spec: RW-16, FM-1, FM-8
/** @purity pure */
export function delayDiagnosticsReportWithPick(window: DelayDiagnosticsReportWindow, change: DelayFixPickChange): DelayDiagnosticsReportWindow {
  const values = delayFixValuesOf(window)
  return withFixValues(window, { picks: { ...values.picks, [change.key]: pickAfterChange(values.picks[change.key], change) } })
}

// Spec: RW-18, RW-16, FM-1
/** @purity pure */
export function delayDiagnosticsReportWithAdoptAll(window: DelayDiagnosticsReportWindow, tables: DelayFixTables): DelayDiagnosticsReportWindow {
  return tables.proposals.filter(isAdoptable).reduce(
    (held, row) => delayDiagnosticsReportWithPick(held, { kind: 'fixPick', column: FIX_CHECK_COLUMN, key: row.key, part: 'check', value: CHECK_MARK }),
    window,
  )
}

// Spec: FM-1, FR-155
// Why: empty, it checks every listed row that can take a check; checked, it clears every row, the unlisted ones included.
/** @purity pure */
export function delayDiagnosticsReportWithFixHeading(
  window: DelayDiagnosticsReportWindow,
  tables: DelayFixTables,
  heading: { readonly isChecked: boolean; readonly listedKeys: readonly string[] },
): DelayDiagnosticsReportWindow {
  const listed = new Set(heading.listedKeys)
  const reached = heading.isChecked
    ? tables.proposals.filter((row) => listed.has(row.key) && row.isCheckable && !row.isChecked)
    : tables.proposals.filter((row) => row.isCheckable && row.isChecked)
  const value = heading.isChecked ? CHECK_MARK : ''
  return reached.reduce(
    (held, row) => delayDiagnosticsReportWithPick(held, { kind: 'fixPick', column: FIX_CHECK_COLUMN, key: row.key, part: 'check', value }),
    window,
  )
}

// Spec: RW-3, RW-8, RW-11, RW-16, SV-7, UN-20
// Why: one reducer for what the window's host raised: the word, the filter changes of the table shown, and the picks.
/** @purity pure */
export function delayDiagnosticsReportWithInput(
  window: DelayDiagnosticsReportWindow | null,
  view: TableView,
  input: { readonly word: string | null; readonly changes: readonly SearchFilterChange[] } | undefined,
  tables?: DelayFixTables,
): { readonly window: DelayDiagnosticsReportWindow | null; readonly view: TableView } {
  if (window === null || input === undefined) return { window, view }
  const typed = input.word === null ? window : { ...window, panel: { ...window.panel, word: input.word } }
  return input.changes.reduce(/** @purity pure */ (held, change) => {
    if (held.window === null) return held
    if (change.kind === 'fixPick') return { ...held, window: delayDiagnosticsReportWithPick(held.window, change) }
    const values = delayFixValuesOf(held.window)
    if (values.table === 'diagnosis') return { ...held, view: delayDiagnosticsReportAfterFilterChange(held.window, held.view, change) }
    if (change.kind === 'shown' && change.isHeading === true && values.table === 'proposals' && tables !== undefined) {
      return { ...held, window: delayDiagnosticsReportWithFixHeading(held.window, tables, { isChecked: change.isShown, listedKeys: change.fixKeys ?? [] }) }
    }
    const fixView = delayFixAfterFilterChange(held.window, values, change)
    return { ...held, window: withFixValues(held.window, { views: { ...values.views, [values.table]: fixView } }) }
  }, { window: typed as DelayDiagnosticsReportWindow | null, view })
}

// Spec: IMPS-656, IMPS-657
/** @purity pure */
function delayFixAfterFilterChange(window: DelayDiagnosticsReportWindow, values: DelayFixWindowValues, change: SearchFilterChange): TableView {
  const table = values.table === 'log' ? 'log' : 'proposals'
  const view = values.views[table]
  if (change.kind === 'shown') return view
  return tableAfterFilterChange(window.panel, view, window.shown, change, fixWindowTableOf(table, () => [], COLUMNS_ONLY_LANGUAGE)) ?? view
}
