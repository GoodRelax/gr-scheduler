// File: ScreenRenderer: Builds the Delay Diagnosis Report window for one frame, its Visibility column, and the Markdown its IC-108 and IC-140 hand out; UF-258 builds its fix tables (FR-155).
// @unit      UF-194  (docs/spec/05-07-design.md, table T-075)
// @component ScreenRenderer, layer Adapter (table T-062)
// @purity    pure

import {
  DATE_COLUMNS,
  DELAY_REPORT_STATUSES,
  delayDiagnosisReportMarkdown,
  delayDiagnosisReportRows,
  isSameDay,
  isSearchWordFound,
  minutesPerWorkingDayOf,
  projectOf,
  sideOfTaskColumn,
  blockerRowOf,
  findingReasonRowOf,
  type DelayDiagnosisReport,
  type FindingReason,
  type DelayReportReason,
  type DelayReportRow,
  type DelayReportStatus,
  type DelayReportWords,
  type DateTimeSide,
  type ScheduleData,
  type Task,
} from '../../entity/document-model/schedule/schedule'
import { actualToPlannedDurationPercentCounterOf } from '../../use-case/edit-document/edit-document'
import { lengthTextOf } from '../../entity/layout-engine/schedule-layout/schedule-layout'
import type { ScreenRect } from '../../entity/layout-engine/screen-regions/screen-regions'
import type { DocumentSettings } from '../../entity/document-model/document-settings/document-settings'
import {
  emptySearchWindowSession,
  tableViewOf,
  type ScreenSession,
  type TableView,
} from '../../use-case/advance-screen-session/advance-screen-session'
import dependencyKinds from './dependency-kinds.json'
import displayWords from './display-words.json'
import exportFormats from './export-formats.json'
import type { CommandItem, DisplayLanguage, IconId } from './screen-renderer'
import { displayLanguageOf } from './screen-renderer'
import {
  FIX_CHECK_COLUMN,
  NO_DELAY_FIX_TABLES,
  PROPOSAL_COLUMNS,
  delayFixBundleOf,
  delayFixStepAfterEntry,
  delayFixValuesOf,
  delayFixViewOf,
  fixMarkdownOf,
  fixTableStepAfterEntry,
  fixTableViewOf,
  fixWindowTableOf,
  fixWordsOf,
  windowOnTable,
  type DelayFixRowView,
  type DelayFixTables,
  type DelayFixView,
  type DelayFixWindowValues,
  type DelayReportStep,
} from './delay-fix-tables'
export {
  DELAY_FIX_LOG_EXTENSION,
  delayFixBundleOf,
  delayDiagnosisReportWithInput,
  delayFixColumnHeadings,
  delayFixLogTsvOf,
  delayFixLogTsvWhole,
  delayFixTableRows,
} from './delay-fix-tables'
export type { DelayFixView } from './delay-fix-tables'
import { exportNameBodyOf } from './open-modals'
import { lagText } from './dependency-fields'
import { STATE_GLYPHS, stateWordOf, taskTypeWordOf, taskTypeWordsIn, type SearchWindowView, type SearchRowView } from './search-window'
import {
  ASSIGNEE_SEPARATOR,
  BLANK_SEARCH_VALUE,
  HIDE_VALUE,
  SHOW_VALUE,
  columnHeadingsOf,
  compareStates,
  compareTaskTypes,
  comparePercentTexts,
  filteredRowsIn,
  filteredTableRows,
  percentText,
  shownFiltersOf,
  shownSortIn,
  shownSortOf,
  tableColumnValues,
  taskTypeOf,
  type ColumnFilter,
  type SearchColumnHeading,
  type TableColumns,
  type TableRowCells,
} from './search-table-filters'
import {
  clearEntryOf,
  dateText,
  shownDateText,
  dateTimeText,
  shownDateTimesOf,
  entryOf,
  scheduleFilterEntryOf,
  shownRowKeysOf,
  withColumnSort,
  withShownFilters,
  scheduleFilterRefusalsOf,
  tableAfterFilterChange,
  tableAfterShownChange,
  tableWithFilterClosed,
  visibilityHeadingOf,
  visibilityLabelOf,
  windowAfterEntry,
  windowColumnsViewOf,
  windowTitleEntriesOf,
  windowWithColumnWidth,
  isWorkingFilter,
  NO_NAME_WORD,
  wordOf,
  scheduleFilterReadinessOf,
  type ScheduleFilterReadiness,
  tableWithViewsCleared,
  type MarkGlyph,
  type SearchFilterChange,
  type ShownDateTimes,
  type TableLook,
  type TableWindowState,
  type WindowTable,
} from './table-window'
import { windowPlaceInRange } from './window-box'

const DELAY_DIAGNOSIS_REPORT = 'Delay Diagnosis Report'

const EXPORT_ENTRY: IconId = 'IC-140'
const COPY_ENTRY: IconId = 'IC-108'
const TEXT_SIZE_ENTRY: IconId = 'IC-127'
const RE_DIAGNOSE_ENTRY: IconId = 'IC-168'

const HEADING = displayWords.surfaces.find((entry) => entry.name === DELAY_DIAGNOSIS_REPORT)?.heading

export type LanguageWord = { readonly [L in DisplayLanguage]: string }

const COLUMN_WORDS: ReadonlyMap<string, LanguageWord> = new Map(displayWords.delayReportColumns.map((entry) => [entry.specTableRowId, entry.text]))
const STATUS_WORDS: ReadonlyMap<string, LanguageWord> = new Map(displayWords.delayReportStatuses.map((entry) => [entry.specTableRowId, entry.text]))
const SUMMARY_WORDS: ReadonlyMap<string, LanguageWord> = new Map(displayWords.delayReportSummary.map((entry) => [entry.part, entry.text]))
const MARKDOWN_WORDS: ReadonlyMap<string, LanguageWord> = new Map(displayWords.delayReportMarkdown.map((entry) => [entry.part, entry.text]))
export const REASON_WORDS: ReadonlyMap<string, LanguageWord> = new Map(displayWords.delayReportReasons.map((entry) => [entry.part, entry.text]))
export const ASPECT_WORDS: ReadonlyMap<string, LanguageWord> = new Map(displayWords.delayReportAspects.map((entry) => [entry.specTableRowId, entry.text]))
const FINDING_ITEM_WORDS: ReadonlyMap<string, LanguageWord> = new Map(displayWords.delayReportFindingItems.map((entry) => [entry.part, entry.text]))
const WALL_WORDS: ReadonlyMap<string, LanguageWord> = new Map(displayWords.delayReportWalls.map((entry) => [entry.specTableRowId, entry.text]))
export const BLANK_WORD = displayWords.searchWindow.find((entry) => entry.part === 'blank')?.text
const TASK_WITH_UID_WORD = displayWords.propertyField.find((entry) => entry.part === 'dependencyEnd')?.text
const LAG_DAYS_WORD = displayWords.propertyField.find((entry) => entry.part === 'lagDays')?.text

export const LINK_TYPE_ABBREVIATIONS: ReadonlyMap<number, string> = new Map(
  dependencyKinds.dependencyKinds.map((kind) => [kind.linkType, kind.abbreviation]),
)

export const DELAY_REPORT_COLUMNS: readonly string[] = displayWords.delayReportColumns.map((entry) => entry.specTableRowId)

const STATUS_COLUMN = 'DT-1'
const PROGRESS_COLUMN = 'DT-11'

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
const MEASURED_COLUMNS: readonly string[] = [STATUS_COLUMN, PROGRESS_COLUMN, 'DT-3', TASK_TYPE_COLUMN, 'DT-5', 'DT-6', ESTIMATED_FINISH_COLUMN]

const WORD_COLUMNS_AT: readonly number[] = DELAY_REPORT_COLUMNS.flatMap((column, at) => (UNSEARCHED_COLUMNS.includes(column) ? [] : [at]))

export const MILESTONE_ACHIEVED_REASON: FindingReason = 'milestoneAchievedWithoutActualFinish'
const PARENT_PROGRESS_OUTSIDE_REASON: FindingReason = 'parentProgressPointOutsideLeafDescendants'

const PARENT_PROGRESS_OUTSIDE_PART = 'parentProgressOutside'


const DATE_RANGE = ' - '

const OPEN_DATE_RANGE = ' -'

const WORD_JOIN = ', '

const REPORT_FILE_WORD = 'delay-diagnostics'

const FILE_NAME_JOIN = '_'

export const DELAY_DIAGNOSIS_REPORT_EXTENSION = exportFormats.files.find((one) => one.specTableRowId === 'IO-8')?.extension ?? ''

// Why: a filter change reads the columns and their kinds only; no word it would print is shown.
export const COLUMNS_ONLY_LANGUAGE: DisplayLanguage = 'en'

const STATUS_SYMBOLS: Readonly<Record<DelayReportStatus, string>> = {
  'DG-1': '\u{1F7E3}',
  suspicion: '\u{1F50D}',
  omission: '\u{1F4DD}',
  'DG-2': '\u{1F525}',
  'DG-3': '\u203C\uFE0F',
  'DG-4': '\u2757',
  settled: '\u{1F622}',
}

type ProgressStatus = DelayReportRow['progressStatus']

const PROGRESS_SYMBOLS: Readonly<Record<ProgressStatus, string>> = {
  notStarted: '\u{1F518}',
  inProgress: '\u27A1\uFE0F',
  finished: '\u2705',
  suspendedWithResumeDate: '\u23F8\uFE0F',
  suspendedWithoutResumeDate: '\u{1F4A4}',
}

const PROGRESS_STATUSES = Object.keys(PROGRESS_SYMBOLS) as readonly ProgressStatus[]

// Spec: DK-1, DK-2, DX-9
const STATUS_ROW_OF_WORD: Readonly<Partial<Record<DelayReportStatus, string>>> = { suspicion: 'DK-1', omission: 'DK-2', settled: 'DX-9' }

const STATUS_GLYPHS: Readonly<Record<DelayReportStatus, MarkGlyph>> = {
  'DG-1': 'DG-1',
  suspicion: 'suspicion',
  omission: 'omission',
  'DG-2': 'DG-2',
  'DG-3': 'DG-3',
  'DG-4': 'PM-4',
  settled: 'settled',
}

// Why: held by the shell and never saved (FR-134, FR-155 MUST NOT); the text size is the search panel's (CR-617 decision 3).
// fixes absent reads as the diagnosis table with nothing picked.
export interface DelayDiagnosisReportWindow extends TableWindowState {
  readonly fixes?: DelayFixWindowValues
  // Why: the row of the marker pressed last (RW-19); each press counts, so the table moves to it once per press.
  readonly markedRow?: { readonly taskUid: number; readonly pressCount: number } | null
}

export const OPENED_DELAY_DIAGNOSIS_REPORT: DelayDiagnosisReportWindow = {
  shown: 'normal',
  panel: emptySearchWindowSession,
  isInFront: true,
}

export interface DelayReportRowView extends SearchRowView {
  readonly status: DelayReportStatus
  readonly isCurrent?: boolean
}

export interface DelayReportLine {
  readonly status: DelayReportStatus | null
  readonly glyph?: MarkGlyph
  readonly text: string
}

// Why: the fix members are optional, so a view built before FR-155 reads as the diagnosis table alone.
export interface DelayDiagnosisReportView extends Omit<SearchWindowView, 'table' | 'rows'>, Partial<DelayFixView> {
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
export function partWordOf(words: ReadonlyMap<string, LanguageWord>, part: string, language: DisplayLanguage): string {
  return wordOf(words.get(part), language)
}

// Why: a row a table gained before its word was written prints its row ID, as the generator's banner says.
/** @purity pure */
export function rowWordOf(words: ReadonlyMap<string, LanguageWord>, row: string, language: DisplayLanguage): string {
  const held = words.get(row)
  return held === undefined ? row : wordOf(held, language)
}

/** @purity pure */
function partWordsIn(words: ReadonlyMap<string, LanguageWord>, language: DisplayLanguage): (part: string) => string {
  return (part) => partWordOf(words, part, language)
}

// Why: replaced by a function, so a $ in a task's name is not read as a replacement pattern.
/** @purity pure */
export function filled(pattern: string, slots: Readonly<Record<string, string | number>>): string {
  return Object.entries(slots).reduce((text, [slot, value]) => text.replace(`{${slot}}`, () => String(value)), pattern)
}

// Spec: DT-1, DK-1, DK-2, DX-9
/** @purity pure */
function statusWordOf(status: DelayReportStatus, language: DisplayLanguage): string {
  const row = STATUS_ROW_OF_WORD[status] ?? status
  return partWordOf(STATUS_WORDS, row, language)
}

// Spec: RW-6
/** @purity pure */
function statusText(status: DelayReportStatus, language: DisplayLanguage): string {
  const symbol = STATUS_SYMBOLS[status]
  return `${symbol} ${statusWordOf(status, language)}`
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
  return times.isTimeOfDayVisible ? lengthTextOf(minutes, minutesPerDay) : String(Math.ceil(minutes / minutesPerDay))
}

// Why: project, tasks and toldDates read the document as it was diagnosed, so a later edit changes no sentence (IMPS-556).
export interface ShownTimesAndTasks extends ShownTimes {
  readonly project: ReturnType<typeof projectOf>
  readonly toldDates: ShownDateTimes
  readonly tasks: ReadonlyMap<number, Task>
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

type ReportAsHeld = Parameters<typeof delayDiagnosisReportRows>[0]

// Spec: TX-7, TX-8, IMPS-556
/** @purity pure */
export function shownTimesOf(report: ReportAsHeld, schedule: ScheduleData, isTimeOfDayVisible: boolean | undefined, viewTimeZone: unknown): ShownTimesAndTasks {
  const zone = viewTimeZoneOf(viewTimeZone)
  const settings = { isTimeOfDayVisible: isTimeOfDayVisible === true, ...(zone === undefined ? {} : { viewTimeZone: zone }) }
  const diagnosed = report.diagnosedSchedule ?? schedule
  const project = projectOf(diagnosed)
  const dates = shownDateTimesOf(schedule, settings)
  return {
    isTimeOfDayVisible: settings.isTimeOfDayVisible,
    minutesPerDayOf: () => minutesPerWorkingDayOf(project),
    dates,
    toldDates: diagnosed === schedule ? dates : shownDateTimesOf(diagnosed, settings),
    project,
    tasks: new Map((diagnosed.tasks ?? []).map((task) => [task.uid, task])),
  }
}

type ViewTimeZone = NonNullable<DocumentSettings['viewTimeZone']>

// Spec: S-574
// Why: the window rows hand the view base over untyped; only a stored shape (T-201) is read as one.
/** @purity pure */
function viewTimeZoneOf(value: unknown): ViewTimeZone | undefined {
  const type = value instanceof Object ? (value as { readonly type?: unknown }).type : undefined
  return type === 'sameAsScheduleData' || type === 'fixed' ? (value as ViewTimeZone) : undefined
}

/** @purity pure */
function shownTimesIn(rows: { readonly report: ReportAsHeld; readonly schedule: ScheduleData; readonly isTimeOfDayVisible?: boolean; readonly viewTimeZone?: unknown }): ShownTimesAndTasks {
  return shownTimesOf(rows.report, rows.schedule, rows.isTimeOfDayVisible, rows.viewTimeZone)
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
  values: ShownFinding['values'],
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

type ShownFinding = Extract<DelayReportReason, { kind: 'unreliable' }>['findings'][number]

const ITEM_AND_VALUE_JOIN = ': '

const CHILD_KEY_HEAD = 'child'
const PREDECESSOR_KEY_HEAD = 'predecessor'

// Spec: FV-1, FV-2, FV-3, FV-4, FV-6, FV-7, FV-17, FV-18
const FINDING_DATE_COLUMNS: ReadonlyMap<string, string> = new Map(
  DATE_COLUMNS.Task.flatMap(/** @purity pure */ (column) => {
    const tail = `${column.charAt(0).toUpperCase()}${column.slice(1)}`
    return [[column, column], [`${CHILD_KEY_HEAD}${tail}`, column], [`${PREDECESSOR_KEY_HEAD}${tail}`, column]] as const
  }),
)

/** @purity pure */
function findingDateText(one: ShownFinding, key: string, column: string, times: ShownTimesAndTasks): string {
  const stored = one.values[key]
  const ownerUid = key.startsWith(PREDECESSOR_KEY_HEAD) ? one.values['predecessorUid'] : one.taskUid
  const owner = typeof ownerUid === 'number' ? times.tasks.get(ownerUid) : undefined
  return typeof stored === 'string' ? dateTimeText(stored, times.toldDates, sideOfTaskColumn(owner ?? {}, column)) : ''
}

// Spec: T-751, SQ-1
/** @purity pure */
function findingTaskText(taskUid: number, language: DisplayLanguage, times: ShownTimesAndTasks): string {
  const name = times.tasks.get(taskUid)?.name ?? ''
  return filled(wordOf(TASK_WITH_UID_WORD, language), { uid: taskUid, name: name === '' ? wordOf(NO_NAME_WORD, language) : name })
}

// Spec: FV-16, IMPS-350, IMPS-352, IMPS-360, IMPS-361, TX-10
// Why: the values hold no lag format (the Agent API answers them as they are), so the format is read off the dependency.
/** @purity pure */
function findingLagText(one: ShownFinding, linkLag: number, language: DisplayLanguage, times: ShownTimesAndTasks): string {
  const held = times.tasks.get(one.taskUid)?.predecessorLinks?.find(/** @purity pure */ (link) =>
    link.predecessorUid === one.values['predecessorUid'] && link.type === one.values['linkType'] && (link.linkLag ?? 0) === linkLag)
  if (held === undefined) return ''
  const text = lagText(times.project, { ...held, linkLag }, times.isTimeOfDayVisible ? times.toldDates.instantOf : null)
  return Number.isFinite(Number(text)) ? filled(wordOf(LAG_DAYS_WORD, language), { lag: text }) : text
}

// Spec: T-751, FV-5, FV-9, FV-10, FV-11, FV-12, FV-13, FV-14, FV-15
/** @purity pure */
function findingValueText(one: ShownFinding, key: string, language: DisplayLanguage, times: ShownTimesAndTasks): string {
  const value = one.values[key] ?? null
  if (value instanceof Array) {
    return value.map((taskUid) => findingTaskText(taskUid, language, times)).join(partWordOf(REASON_WORDS, 'findingTaskSeparator', language))
  }
  const dateColumn = FINDING_DATE_COLUMNS.get(key)
  if (dateColumn !== undefined) return findingDateText(one, key, dateColumn, times)
  if (key === 'linkLag') return findingLagText(one, typeof value === 'number' ? value : 0, language, times)
  if (typeof value !== 'number') return ''
  switch (key) {
    case 'linkType':
      return LINK_TYPE_ABBREVIATIONS.get(value) ?? String(value)
    default:
      return findingTaskText(value, language, times)
  }
}

// Spec: T-751, FV-8, SV-7, T-752, FK-1, FK-2, FK-3, FK-4, FK-5, FK-6, FK-7, FK-8, FK-9, FK-10, FK-11, FK-12, FK-13, FK-14, FK-15, FK-16, FK-17, FK-18, FK-19, FK-20, FK-21
// Why: the values already stand in the order of T-752; a key with no item name is left out, so no key of the Agent API reaches the screen.
/** @purity pure */
function findingItemsText(one: ShownFinding, language: DisplayLanguage, times: ShownTimesAndTasks): string {
  const items = Object.keys(one.values).flatMap(/** @purity pure */ (key) => {
    const name = FINDING_ITEM_WORDS.get(key)
    if (name === undefined) return []
    const text = findingValueText(one, key, language, times)
    return [`${wordOf(name, language)}${ITEM_AND_VALUE_JOIN}${text === '' ? wordOf(BLANK_WORD, language) : text}`]
  })
  return items.join(partWordOf(REASON_WORDS, 'findingItemSeparator', language))
}

// Spec: DT-7, DX-3, T-312, T-751, VO-1, VO-2, VO-3, VO-4, VO-5, VS-6, IMPS-569, IMPS-581
/** @purity pure */
export function findingText(
  one: ShownFinding,
  language: DisplayLanguage,
  times: ShownTimesAndTasks,
): string {
  const word = partWordsIn(REASON_WORDS, language)
  const proposal = one.suggestedActualFinish === null ? '' : filled(word('proposal'), { date: shownDateText(one.suggestedActualFinish) })
  if (one.findingReason === MILESTONE_ACHIEVED_REASON) return `${word('milestoneAchieved')}${proposal}`
  if (one.findingReason === PARENT_PROGRESS_OUTSIDE_REASON) {
    return `${filled(word(quantityWordOf(PARENT_PROGRESS_OUTSIDE_PART, times).part), parentProgressSlotsOf(one.values, times))}${proposal}`
  }
  const aspect = rowWordOf(ASPECT_WORDS, findingReasonRowOf(one.findingReason), language)
  const values = findingItemsText(one, language, times)
  return `${values === '' ? aspect : filled(word('finding'), { aspect, values })}${proposal}`
}

// Spec: DT-7, DX-3, DX-4, DX-9
/** @purity pure */
function reasonText(row: DelayReportRow, language: DisplayLanguage, times: ShownTimesAndTasks): string {
  const word = partWordsIn(REASON_WORDS, language)
  const reason = row.reason
  switch (reason.kind) {
    case 'unreliable': {
      const findings = reason.findings.map((one) => findingText(one, language, times))
      const walls = reason.walls.map((one) => filled(word('diagnosisBlocker'), { diagnosisBlocker: rowWordOf(WALL_WORDS, blockerRowOf(one.row), language), cause: one.causeName }))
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
function cellsOf(row: DelayReportRow, language: DisplayLanguage, times: ShownTimesAndTasks): readonly string[] {
  const isFinished = row.actualFinish !== null
  const startSide = times.dates.startSideOf(row.taskUid)
  const cells: Readonly<Record<string, string>> = {
    [PROGRESS_COLUMN]: stateWordOf(row.progressStatus, language),
    'DT-1': statusWordOf(row.status, language),
    'DT-2': row.assigneeNames.join(ASSIGNEE_SEPARATOR),
    'DT-3': percentText(row.actualToPlannedDurationPercent),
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
    [PROGRESS_COLUMN]: (shown) => [shown.row.progressStatus],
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
    [PROGRESS_COLUMN]: compareStates,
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
function taskGroupsWithCells(rows: readonly DelayReportRow[], language: DisplayLanguage, times: ShownTimesAndTasks): readonly ShownTaskGroup[] {
  return rows.map((row) => ({ row, cells: cellsOf(row, language, times) }))
}

// Spec: RW-3, RW-8, SV-7, SV-8
/** @purity pure */
function shownTaskGroupsOf(
  look: TableLook,
  rows: readonly DelayReportRow[],
  language: DisplayLanguage,
  times: ShownTimesAndTasks,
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
    if (column === PROGRESS_COLUMN) return PROGRESS_STATUSES.map((state) => stateWordOf(state, language))
    if (column === STATUS_COLUMN) return DELAY_REPORT_STATUSES.map((status) => statusWordOf(status, language))
    if (column === TASK_TYPE_COLUMN) return taskTypeWordsIn(language)
    return [...new Set(all.map((shown) => cellOf(shown, column)))]
  }
}

/** @purity pure */
function isProgressStatus(value: string): value is ProgressStatus {
  return Object.hasOwn(PROGRESS_SYMBOLS, value)
}

/** @purity pure */
function reportLabelOf(column: string, value: string, language: DisplayLanguage): string {
  if (column === VISIBILITY_COLUMN) return visibilityLabelOf(value, language) ?? value
  if (column === TASK_TYPE_COLUMN) return taskTypeWordOf(value, language)
  if (value === BLANK_SEARCH_VALUE) return wordOf(BLANK_WORD, language)
  if (column === PROGRESS_COLUMN && isProgressStatus(value)) return stateWordOf(value, language)
  return column === STATUS_COLUMN ? statusWordOf(value as DelayReportStatus, language) : value
}

// Spec: RW-6, DT-1, DT-9
/** @purity pure */
function markdownLabelOf(column: string, value: string, language: DisplayLanguage): string {
  if (column === PROGRESS_COLUMN && isProgressStatus(value)) {
    return `${PROGRESS_SYMBOLS[value]} ${reportLabelOf(column, value, language)}`
  }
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
  report: DelayDiagnosisReport,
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
    { status: null, text: filled(word('statusDate'), { date: shownDateText(report.statusDate) }) },
    ...counts,
    { status: null, text: filled(word('unreliable'), { count: report.unreliableTaskCount }) },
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
export function delayDiagnosisReportFromWindow(
  session: ScreenSession,
  window: DelayDiagnosisReportWindow | null,
  view: TableView,
  report: DelayDiagnosisReport | null,
  schedule: ScheduleData,
  layout: { readonly canvas: ScreenRect; readonly textSizeStep: number },
  fixTables: DelayFixTables = NO_DELAY_FIX_TABLES,
  isTimeOfDayVisible = false,
  viewTimeZone: unknown = null,
): DelayDiagnosisReportView | null {
  if (window === null || report === null) return null
  const times = shownTimesOf(report, schedule, isTimeOfDayVisible, viewTimeZone)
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
  window: DelayDiagnosisReportWindow,
  view: TableView,
  report: DelayDiagnosisReport,
  schedule: ScheduleData,
  layout: { readonly canvas: ScreenRect; readonly textSizeStep: number },
  times: ShownTimesAndTasks,
): DelayDiagnosisReportView {
  const language = displayLanguageOf(session)
  const isOpen = window.shown !== 'minimized'
  const reported = delayDiagnosisReportRows(report, schedule, actualToPlannedDurationPercentCounterOf(schedule))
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
    progressGlyph: STATE_GLYPHS[shown.row.progressStatus],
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
  report: DelayDiagnosisReport,
  schedule: ScheduleData,
  settings: DocumentSettings,
  look: { readonly word: string; readonly isAsShown: boolean; readonly language: DisplayLanguage },
): readonly TableRowCells[] {
  const held = tableViewOf(settings, 'delayDiagnosisReportWindow')
  const view = look.isAsShown ? held : tableWithViewsCleared(held)
  const times = shownTimesOf(report, schedule, settings.isTimeOfDayVisible, settings.viewTimeZone)
  const withCells = taskGroupsWithCells(delayDiagnosisReportRows(report, schedule, actualToPlannedDurationPercentCounterOf(schedule)), look.language, times)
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
export function delayDiagnosisReportShowingRow(
  window: DelayDiagnosisReportWindow,
  view: TableView,
  taskUid: number,
  rows: {
    readonly report: DelayDiagnosisReport
    readonly schedule: ScheduleData
    readonly language: DisplayLanguage
    readonly isTimeOfDayVisible?: boolean
    readonly viewTimeZone?: unknown
  },
): { readonly window: DelayDiagnosisReportWindow; readonly view: TableView } | null {
  const row = delayDiagnosisReportRows(rows.report, rows.schedule, actualToPlannedDurationPercentCounterOf(rows.schedule)).find((one) => one.taskUid === taskUid)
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
export function delayDiagnosisReportAfterEntry(
  window: DelayDiagnosisReportWindow,
  view: TableView,
  entry: IconId,
  filterColumn: string | null,
  rows: {
    readonly report: DelayDiagnosisReport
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
  const all = delayDiagnosisReportRows(rows.report, rows.schedule, actualToPlannedDurationPercentCounterOf(rows.schedule))
  const word = window.panel.word
  return windowAfterEntry(window, view, entry, filterColumn, {
    readiness: () => reportFilterReadinessOf(view, all),
    tableOf: (unfiltered) => reportTableOf(view, () => shownTaskGroupsOf({ word, view: unfiltered }, all, rows.language, times), rows.language),
  }, listed)
}

// Spec: SV-7, DT-8, TV-2, UN-20, IMPS-655
/** @purity pure */
export function delayDiagnosisReportAfterFilterChange(
  window: DelayDiagnosisReportWindow,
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
export function delayDiagnosisReportWithFilterClosed(window: DelayDiagnosisReportWindow, view: TableView): DelayDiagnosisReportWindow | null {
  const table = delayFixValuesOf(window).table
  const shape = table === 'diagnosis' ? reportTableOf(view, () => [], COLUMNS_ONLY_LANGUAGE) : fixWindowTableOf(table, () => [], COLUMNS_ONLY_LANGUAGE)
  const panel = tableWithFilterClosed(window.panel, window.shown, shape)
  return panel === null ? null : { ...window, panel }
}

// Spec: RW-9, SV-18, GR-28
/** @purity pure */
export function delayDiagnosisReportWithColumnWidth(
  window: DelayDiagnosisReportWindow,
  column: string,
  width: number,
): DelayDiagnosisReportWindow {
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
function markdownCellsOf(shown: ShownTaskGroup): readonly string[] {
  return MARKDOWN_COLUMNS.map((column) => column === PROGRESS_COLUMN
    ? `${PROGRESS_SYMBOLS[shown.row.progressStatus]} ${cellOf(shown, column)}`
    : cellOf(shown, column))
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
export function filterConditionText(one: ColumnFilter, labelOf: (value: string) => string): string {
  if (one.hiddenValues.length > 0) return `-(${one.hiddenValues.map(labelOf).join(WORD_JOIN)})`
  return `${dateText(one.fromDate)}${DATE_RANGE}${dateText(one.toDate)}`
}

// Spec: FR-134, FR-155, RW-4, RW-6, IC-108, IC-140, IO-8
/** @purity pure */
export function delayDiagnosisReportMarkdownOf(
  window: DelayDiagnosisReportWindow,
  view: TableView,
  report: DelayDiagnosisReport,
  schedule: ScheduleData,
  language: DisplayLanguage,
  stamp: { readonly documentName: string; readonly madeAt: string },
  fixTables: DelayFixTables = NO_DELAY_FIX_TABLES,
  isTimeOfDayVisible = false,
  viewTimeZone: unknown = null,
): string {
  const all = delayDiagnosisReportRows(report, schedule, actualToPlannedDurationPercentCounterOf(schedule))
  const printed = markdownViewOf(view)
  const look = { word: window.panel.word, view: printed }
  const times = shownTimesOf(report, schedule, isTimeOfDayVisible, viewTimeZone)
  const rows = shownTaskGroupsOf(look, all, language, times).map((shown) => ({ status: shown.row.status, cells: markdownCellsOf(shown) }))
  const columns = shownFiltersOf(printed.columnFilters, DELAY_REPORT_COLUMNS).map((one) => ({
    heading: partWordOf(COLUMN_WORDS, one.column, language),
    condition: filterConditionText(one, (value) => markdownLabelOf(one.column, value, language)),
  }))
  const dates = {
    documentName: stamp.documentName,
    statusDateLine: !report.isDiagnosed ? null : filled(partWordsIn(SUMMARY_WORDS, language)('statusDate'), { date: shownDateText(report.statusDate) }),
    madeAt: stamp.madeAt,
    summaryLine: summaryLineOf(summaryOf(report, all, language, false), language),
  }
  const fixes = fixMarkdownOf(window, fixTables, fixWordsOf(schedule, language, report, times))
  return delayDiagnosisReportMarkdown(rows, { word: window.panel.word, columns }, markdownWordsOf(language), dates, fixes)
}

// Spec: RW-7, FN-5
/** @purity pure */
export function delayDiagnosisReportFileNameOf(documentName: string, statusDate: string | null): string {
  const body = exportNameBodyOf(documentName)
  const day = shownDateText(statusDate).replace(/\//g, '-')
  return [...(body === '' ? [] : [body]), REPORT_FILE_WORD, day].join(FILE_NAME_JOIN) + DELAY_DIAGNOSIS_REPORT_EXTENSION
}
