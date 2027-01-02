// File: ScreenRenderer: the Fix Proposals and Fix Log tables (FR-155, table T-374): their columns, rows, filters, picks and walk, the Fix Log TSV and the Markdown sections.
// @unit      UF-258  (docs/spec/05-07-design.md, table T-075)
// @component ScreenRenderer, layer Adapter (table T-062)
// @purity    pure

import {
  DELAY_FIX_KINDS,
  delayFixColumnsOf,
  delayFixLogCells,
  delayFixLogRowsInOrder,
  delayFixLogTsv,
  delayFixProposalCells,
  delayFixRowsInOrder,
  findingReasonRowOf,
  isSameDay,
  isRecommendedDelayFix,
  isSearchWordFound,
  propertyRowOf,
  type DelayDiagnosisReport,
  type DelayFixCheck,
  type DelayFixChoice,
  type DelayFixChoiceWord,
  type DelayFixMarkdown,
  type DelayFixMarkdownSection,
  type DelayFixValue,
  type DelayFixWords,
  type DelayFinding,
  type FindingReason,
  type FixLogRow,
  type FixProposalRow,
  type ScheduleData,
} from '../../entity/document-model/schedule/schedule'
import type { DocumentSettings } from '../../entity/document-model/document-settings/document-settings'
import type { TableView } from '../../use-case/advance-screen-session/advance-screen-session'
import displayWords from './display-words.json'
import exportFormats from './export-formats.json'
import helpRoster from './help-roster.json'
import propertyItems from './property-items.json'
import type { CommandItem, DisplayLanguage, IconId, PrimaryModifier } from './screen-renderer'
import {
  ASPECT_WORDS,
  BLANK_WORD,
  COLUMNS_ONLY_LANGUAGE,
  LINK_TYPE_ABBREVIATIONS,
  MILESTONE_ACHIEVED_REASON,
  REASON_WORDS,
  delayDiagnosisReportAfterFilterChange,
  filled,
  filterConditionText,
  findingText,
  partWordOf,
  rowWordOf,
  shownTimesOf,
  type DelayDiagnosisReportView,
  type DelayDiagnosisReportWindow,
  type LanguageWord,
  type ShownTimesAndTasks,
} from './delay-diagnosis-report'
import { taskTypeWordOf, taskTypeWordsIn, type SearchRowView } from './search-window'
import {
  BLANK_SEARCH_VALUE,
  TASK_TYPES_ASCENDING,
  columnsOfTable,
  filteredRowsIn,
  shownFiltersOf,
  shownSortIn,
  tableColumnValues,
  taskTypeOf,
  type ColumnSort,
  type TableColumns,
  type TableRowCells,
} from './search-table-filters'
import { keysWords } from './tooltips'
import {
  ACCEPTED_DATE_BOUNDS,
  clearEntryOf,
  dateText,
  entryOf,
  panelWithFilterShut,
  tableAfterFilterChange,
  tableWithScheduleFilterOff,
  windowAfterEntry,
  windowColumnsViewOf,
  wordOf,
  type DateBounds,
  type SearchFilterChange,
  type WindowStep,
  type WindowTable,
} from './table-window'

// Why: the key name of every word comes from keysWords, so the primary modifier (IMPS-2421) changes it in that one place.
const SAVE_KEYS = helpRoster.entries.find((entry) => entry.table === 'T-036' && entry.row === 'SK-11')?.keys ?? null

export const CHECK_MARK = '\u2713'

export const FIX_CHECK_COLUMN = 'FM-1'

export type DelayReportTable = 'diagnosis' | 'proposals' | 'log'

export type FixTable = Exclude<DelayReportTable, 'diagnosis'>

export type DelayFixWriteForm = 'beforeFixBackup'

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

export interface DelayFixCellView {
  readonly key: string
  readonly check: 'on' | 'off' | 'held' | 'disabled' | 'none'
  readonly choices: readonly { readonly key: string; readonly label: string; readonly isChosen: boolean }[] | null
  readonly blankChoice: string
  readonly date: string | null
  readonly dateNote: string | null
  readonly dateBounds?: DateBounds | null
  readonly isCurrent: boolean
}

export interface DelayFixRowView extends SearchRowView {
  readonly status: null
  readonly fix: DelayFixCellView | null
}

export interface DelayFixFooterView {
  readonly count: string
  readonly entries: readonly CommandItem[]
  readonly telling: string | null
}

// Why: a step that asks the shell for more than a window and a view: a save before a fix bundle, or a jump.
export type DelayReportAsk =
  | { readonly kind: 'applyFixes'; readonly fixBundle: readonly FixProposalRow[] }
  | { readonly kind: 'fixWrite'; readonly writeForm: DelayFixWriteForm; readonly fixBundle: readonly FixProposalRow[] }
  | { readonly kind: 'fixJump'; readonly target: SearchRowView['target'] }

export interface DelayReportStep extends WindowStep {
  readonly asked?: DelayReportAsk
}

/** @purity pure */
export function delayFixValuesOf(window: DelayFixHoldingWindow): DelayFixWindowValues {
  return window.fixes ?? NO_DELAY_FIX_VALUES
}

/** @purity pure */
export function withFixValues<W extends DelayFixHoldingWindow>(window: W, changed: Partial<DelayFixWindowValues>): W {
  return { ...window, fixes: { ...delayFixValuesOf(window), ...changed } }
}

export interface DelayFixHoldingWindow {
  readonly fixes?: DelayFixWindowValues
}

// Spec: FM-4, AV-34
/** @purity pure */
export function isFindingOfRow(one: DelayFinding, row: FixProposalRow | FixLogRow): boolean {
  if (one.findingReason !== row.findingReason || one.taskUid !== row.taskUid) return false
  const { predecessorUid, successorUid, linkType } = one.values
  const other = predecessorUid ?? successorUid
  if (typeof other !== 'number' || other === row.taskUid) return true
  if (row.before.type === 'links') return row.before.links.some((link) => link.predecessorUid === other && (linkType === undefined || link.type === linkType))
  return !('relatedTaskUids' in row) || row.relatedTaskUids.includes(other)
}

/** @purity pure */
export function isAdoptable(row: FixProposalRow): boolean {
  return isRecommendedDelayFix(row) && !row.isChecked
}

export type DelayFixPickChange = Extract<SearchFilterChange, { readonly kind: 'fixPick' }>

/** @purity pure */
function pickAfterChange(held: DelayFixCheck | undefined, change: DelayFixPickChange): DelayFixCheck {
  const pick = held ?? { key: change.key, checked: null, choice: null, date: null }
  if (change.part === 'check') return { ...pick, checked: change.value === CHECK_MARK }
  const written = change.value === '' ? null : change.value
  // Why: an emptied date leaves the proposed day, which a person ticks by hand (IMPS-664), so the tick goes with the date.
  if (change.part === 'date') return { ...pick, date: written, checked: written !== null }
  return { ...pick, choice: written, checked: written !== null }
}

// Spec: RW-16, FM-1, FM-8
/** @purity pure */
export function delayDiagnosisReportWithPick<W extends DelayFixHoldingWindow>(window: W, change: DelayFixPickChange): W {
  const values = delayFixValuesOf(window)
  return withFixValues(window, { picks: { ...values.picks, [change.key]: pickAfterChange(values.picks[change.key], change) } })
}

// Spec: RW-18, RW-16, FM-1
/** @purity pure */
export function delayDiagnosisReportWithAdoptAll<W extends DelayFixHoldingWindow>(window: W, tables: DelayFixTables): W {
  return tables.proposals.filter(isAdoptable).reduce(
    (held, row) => delayDiagnosisReportWithPick(held, { kind: 'fixPick', column: FIX_CHECK_COLUMN, key: row.key, part: 'check', value: CHECK_MARK }),
    window,
  )
}

// Spec: FM-1, FR-155
// Why: empty, it checks every listed row that can take a check; checked, it clears every row, the unlisted ones included.
/** @purity pure */
export function delayDiagnosisReportWithFixHeading<W extends DelayFixHoldingWindow>(
  window: W,
  tables: DelayFixTables,
  heading: { readonly isChecked: boolean; readonly listedKeys: readonly string[] },
): W {
  const listed = new Set(heading.listedKeys)
  const reached = heading.isChecked
    ? tables.proposals.filter((row) => listed.has(row.key) && row.isCheckable && !row.isChecked)
    : tables.proposals.filter((row) => row.isCheckable && row.isChecked)
  const value = heading.isChecked ? CHECK_MARK : ''
  return reached.reduce(
    (held, row) => delayDiagnosisReportWithPick(held, { kind: 'fixPick', column: FIX_CHECK_COLUMN, key: row.key, part: 'check', value }),
    window,
  )
}

const DIAGNOSIS_ENTRY: IconId = 'IC-154'
const PROPOSALS_ENTRY: IconId = 'IC-155'
const LOG_ENTRY: IconId = 'IC-156'
const APPLY_FIXES_ENTRY: IconId = 'IC-157'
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

const STEP_OF_ENTRY: { readonly [entry: IconId]: number } = { [PREVIOUS_FIX_ENTRY]: -1, [NEXT_FIX_ENTRY]: 1 }

const FIX_COLUMN_WORDS: ReadonlyMap<string, LanguageWord> = new Map(displayWords.delayFixColumns.map((entry) => [entry.specTableRowId, entry.text]))
const FIX_WORDS: ReadonlyMap<string, LanguageWord> = new Map(displayWords.delayFixes.map((entry) => [entry.part, entry.text]))
const ITEM_WORDS: ReadonlyMap<string, LanguageWord> = new Map(displayWords.properties.map((entry) => [entry.specTableRowId, entry.label]))

const ITEM_OF_TASK_COLUMN: ReadonlyMap<string, string> = new Map(
  propertyItems.items.filter((item) => item.appliesTo === 'Task' && item.columns.length === 1).map((item) => [item.columns[0] ?? '', item.specTableRowId]),
)

const FIX_COLUMNS: readonly string[] = displayWords.delayFixColumns.map((entry) => entry.specTableRowId)
export const PROPOSAL_COLUMNS: readonly string[] = delayFixColumnsOf('proposals', FIX_COLUMNS)
const LOG_COLUMNS: readonly string[] = delayFixColumnsOf('log', FIX_COLUMNS)

const FIX_JUMP_COLUMN = 'FM-5'

const FIX_TASK_TYPE_COLUMN = 'FM-9'

const FIX_DATE_COLUMN = 'FM-2'

const FIX_WORD_COLUMNS: readonly string[] = ['FM-4', 'FM-5', 'FM-6']

const DEFAULT_WIDTH_FIX_COLUMNS: readonly string[] = ['FM-4', 'FM-5']

/** @purity pure */
function fixWordOf(part: string, language: DisplayLanguage): string {
  return partWordOf(FIX_WORDS, part, language)
}

// Spec: FM-4, DT-7, VO-5
// Why: a row reads as its finding's DT-7 text; a chain row, or a row that fits findings of different texts, reads as its aspect.
/** @purity pure */
function fixFindingWordOf(report: DelayDiagnosisReport | null, row: FixProposalRow | FixLogRow, language: DisplayLanguage, times: ShownTimesAndTasks): string {
  const [text, ...others] = new Set((report?.findings ?? []).filter((one) => isFindingOfRow(one, row)).map((one) => findingText(one, language, times)))
  if (text !== undefined && others.length === 0) return text
  if (row.findingReason === MILESTONE_ACHIEVED_REASON) return partWordOf(REASON_WORDS, 'milestoneAchieved', language)
  return rowWordOf(ASPECT_WORDS, findingReasonRowOf(row.findingReason), language)
}

// Spec: FM-6, T-016
/** @purity pure */
function fixColumnWordOf(column: string, language: DisplayLanguage): string {
  const item = ITEM_WORDS.has(column) ? column : ITEM_OF_TASK_COLUMN.get(column)
  return item === undefined ? column : rowWordOf(ITEM_WORDS, item, language)
}

// Spec: FM-8, T-373, AV-37
// Why: the word keys are the AV-37 actions (CR-919); deleteDependency reads "Delete A -> B" among the lines of a
// dependency loop (FA-1), its second key, and "Delete the Dependency Line" elsewhere.
/** @purity pure */
function fixWordPartOf(action: DelayFixChoiceWord, findingReason: FindingReason): string {
  return action === 'deleteDependency' && findingReason === 'dependencyCycle' ? 'deleteDependencyBetween' : action
}

// Spec: FM-8, T-373
/** @purity pure */
function fixChoiceWordOf(choice: DelayFixChoice, findingReason: FindingReason, nameOf: (taskUid: number) => string, language: DisplayLanguage): string {
  return filled(fixWordOf(fixWordPartOf(choice.action, findingReason), language), {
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
export function fixWordsOf(schedule: ScheduleData, language: DisplayLanguage, report: DelayDiagnosisReport | null, times: ShownTimesAndTasks): FixWords {
  const tasks = schedule.tasks ?? []
  const names = new Map([...tasks, ...times.tasks.values()].map((task) => [task.uid, task.name]))
  const nameOf = (taskUid: number): string => names.get(taskUid) ?? String(taskUid)
  const milestones = new Set(tasks.flatMap((task) => (task.milestone === true ? [task.uid] : [])))
  const word = (part: string): string => fixWordOf(part, language)
  return {
    language,
    cells: {
      empty: wordOf(BLANK_WORD, language),
      suggested: word('suggested'),
      choosePlaceholder: word('choosePlaceholder'),
      openPropertyRowHint: word('openPropertyRowHint'),
      cascadePrefix: word('cascadePrefix'),
      readOnlyReason: word('readOnlyReason'),
      fixKindOf: word,
      findingOf: (row) => fixFindingWordOf(report, row, language, times),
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
  report: DelayDiagnosisReport,
  look: { readonly word: string; readonly language: DisplayLanguage },
): readonly TableRowCells[] {
  const { scheduleData: schedule, documentSettings } = document
  const words = fixWordsOf(schedule, look.language, report, shownTimesOf(report, schedule, documentSettings.isTimeOfDayVisible, documentSettings.viewTimeZone))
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
export function fixWindowTableOf(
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
    propertyRowToOpen: row.manualEditTarget === null ? null : propertyRowOf(row.manualEditTarget.propertyField),
  }
}

// Spec: FM-1, FM-8, T-373
/** @purity pure */
function fixCellViewOf(row: FixProposalRow, values: DelayFixWindowValues, words: FixWords): DelayFixCellView {
  const isOpen = row.refusalReason === null
  const isDated = isOpen && row.fixType === 'suggestedDate'
  const writtenDay = row.after?.type === 'dateTime' ? row.after.dateTime : null
  return {
    key: row.key,
    check: fixCheckOf(row),
    choices: isOpen && row.fixType === 'choose' && row.choices.length > 1
      ? row.choices.map((choice) => ({ key: choice.key, label: words.cells.choiceOf(choice, row.findingReason), isChosen: row.chosenChoiceKey === choice.key }))
      : null,
    blankChoice: words.cells.choosePlaceholder,
    date: isDated ? (writtenDay ?? row.suggestedDay) : null,
    dateNote: isDated && writtenDay !== null && isSameDay(writtenDay, row.suggestedDay) ? words.cells.suggested : null,
    dateBounds: isDated ? ACCEPTED_DATE_BOUNDS : null,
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
      fix: row === null ? null : fixCellViewOf(row, values, words),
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
function delayFixTellingText(telling: DelayFixTelling, words: FixWords, primaryModifier: PrimaryModifier): string {
  const language = words.language
  if (telling.kind === 'fixed') return filled(fixWordOf('fixedTelling', language), { n: telling.count, saveKey: keysWords(SAVE_KEYS, language, primaryModifier) ?? '' })
  const row = `${words.cells.findingOf(telling.row)} / ${words.cells.taskNameOf(telling.row.taskUid)}`
  return filled(fixWordOf('refusedTelling', language), { row, reason: rowWordOf(REASON_ROW_WORDS, telling.reason, language) })
}

// Spec: RW-12, RW-17, RW-18, RW-20, IC-166, IC-157, IC-158, IC-169, FR-092
/** @purity pure */
function delayFixFooterOf(values: DelayFixWindowValues, tables: DelayFixTables, words: FixWords, primaryModifier: PrimaryModifier): DelayFixFooterView | null {
  const language = words.language
  if (values.table === 'log') return { count: '', entries: [entryOf(FIX_LOG_TSV_ENTRY, language)], telling: null }
  if (values.table !== 'proposals') return null
  const count = delayFixBundleOf(tables.proposals).length
  const adoptAll = { ...entryOf(ADOPT_ALL_ENTRY, language), isEnabled: tables.proposals.some(isAdoptable) }
  const fixEntries = [APPLY_FIXES_ENTRY, BACKUP_FIX_ENTRY].map((icon) => ({ ...entryOf(icon, language), isEnabled: count > 0 }))
  const telling = tables.telling === undefined || tables.telling === null ? null : delayFixTellingText(tables.telling, words, primaryModifier)
  return { count: filled(fixWordOf('fixCount', language), { n: count }), entries: [adoptAll, ...fixEntries], telling }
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
  readonly dateWidthSample?: DelayFixCellView
}

/** @purity pure */
export function delayFixViewOf(values: DelayFixWindowValues, tables: DelayFixTables, words: FixWords, primaryModifier: PrimaryModifier): DelayFixView {
  const language = words.language
  const walk = delayFixWalkOf(values, tables, words)
  const dated = values.table === 'proposals'
    ? tables.proposals.find((row) => row.fixType === 'suggestedDate' && row.refusalReason === null)
    : undefined
  return {
    ...(dated && { dateWidthSample: { ...fixCellViewOf(dated, values, words), dateNote: words.cells.suggested } }),
    tabEntries: delayReportTabEntriesOf(values, tables, language),
    tabCounts: { [PROPOSALS_ENTRY]: tables.proposals.length, [LOG_ENTRY]: tables.log.length },
    walkEntries: walk.entries,
    walkCounter: walk.counter,
    fixFooter: delayFixFooterOf(values, tables, words, primaryModifier),
    fixTable: values.table === 'diagnosis' ? null : values.table,
  }
}

// Spec: T-374, RW-11, RW-13, SV-7, IMPS-643
/** @purity pure */
export function fixTableViewOf(
  window: DelayDiagnosisReportWindow,
  table: FixTable,
  tables: DelayFixTables,
  words: FixWords,
): Pick<DelayDiagnosisReportView, 'rows' | 'columns' | 'filterMenu' | 'jumpAt' | 'tableEntries'> {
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
function fixMarkdownSectionOf(table: FixTable, window: DelayDiagnosisReportWindow, tables: DelayFixTables, words: FixWords): DelayFixMarkdownSection {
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
  window: DelayDiagnosisReportWindow,
  report: DelayDiagnosisReport,
  schedule: ScheduleData,
  language: DisplayLanguage,
  fixTables: DelayFixTables = NO_DELAY_FIX_TABLES,
  isTimeOfDayVisible = false,
  viewTimeZone: unknown = null,
): string {
  const words = fixWordsOf(schedule, language, report, shownTimesOf(report, schedule, isTimeOfDayVisible, viewTimeZone))
  return fixLogTsvOf(foundFixRowsOf(shownFixRowsOf('log', fixTables, words), window.panel.word, delayFixValuesOf(window).views.log), language)
}

// Why: no window state is read, so every row of the log in the table's order (CR-814).
/** @purity pure */
export function delayFixLogTsvWhole(
  fixTables: DelayFixTables,
  document: { readonly scheduleData: ScheduleData; readonly documentSettings: DocumentSettings },
  report: DelayDiagnosisReport,
  language: DisplayLanguage,
): string {
  const { scheduleData: schedule, documentSettings } = document
  const words = fixWordsOf(schedule, language, report, shownTimesOf(report, schedule, documentSettings.isTimeOfDayVisible, documentSettings.viewTimeZone))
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
export function fixMarkdownOf(window: DelayDiagnosisReportWindow, tables: DelayFixTables, words: FixWords): DelayFixMarkdown {
  const log = tables.log.length === 0 ? null : fixMarkdownSectionOf('log', window, tables, words)
  return { proposals: fixMarkdownSectionOf('proposals', window, tables, words), log }
}

/** @purity pure */
export function windowOnTable(window: DelayDiagnosisReportWindow, table: DelayReportTable): DelayDiagnosisReportWindow {
  if (delayFixValuesOf(window).table === table) return window
  return withFixValues({ ...window, panel: panelWithFilterShut(window.panel) }, { table })
}

// Spec: RW-14, RW-13
/** @purity pure */
function stepAfterWalk(window: DelayDiagnosisReportWindow, view: TableView, step: number, tables: DelayFixTables, words: FixWords): DelayReportStep | null {
  const values = delayFixValuesOf(window)
  const { keys, at } = walkPlaceOf(tables, values, words)
  const next = keys[at + step]
  const row = tables.proposals.find((one) => one.key === next)
  if (next === undefined || at + step < 0 || row === undefined) return null
  const moved = withFixValues(windowOnTable(window, 'proposals'), { at: next })
  return { window: moved, view, asked: { kind: 'fixJump', target: fixTargetOf({ row, cells: [], columns: [], blankWord: '' }) } }
}

// Why: RW-18 writes no document, so no undo step (FR-155); inert with nothing to tick (FR-092); remade once (RW-16).
/** @purity pure */
function stepAfterAdoptAll(window: DelayDiagnosisReportWindow, view: TableView, tables: DelayFixTables): DelayReportStep | null {
  if (delayFixValuesOf(window).table !== 'proposals' || !tables.proposals.some(isAdoptable)) return null
  return { window: delayDiagnosisReportWithAdoptAll(window, tables), view }
}

// Spec: RW-11, RW-12, RW-14, IC-154, IC-160
// Why: null is an entry of no fix; the diagnosis table's own entries go on to windowAfterEntry.
/** @purity pure */
export function delayFixStepAfterEntry(
  window: DelayDiagnosisReportWindow,
  view: TableView,
  entry: IconId,
  tables: DelayFixTables,
  words: FixWords,
): DelayReportStep | null {
  const table = TABLE_OF_ENTRY[entry]
  if (table !== undefined) return table === 'log' && tables.log.length === 0 ? null : { window: windowOnTable(window, table), view }
  if (entry === ADOPT_ALL_ENTRY) return stepAfterAdoptAll(window, view, tables)
  if (entry === APPLY_FIXES_ENTRY || entry === BACKUP_FIX_ENTRY) {
    const fixBundle = delayFixBundleOf(tables.proposals)
    if (delayFixValuesOf(window).table !== 'proposals' || fixBundle.length === 0) return null
    return entry === APPLY_FIXES_ENTRY
      ? { window, view, asked: { kind: 'applyFixes', fixBundle } }
      : { window, view, asked: { kind: 'fixWrite', writeForm: 'beforeFixBackup', fixBundle } }
  }
  const step = STEP_OF_ENTRY[entry]
  return step === undefined ? null : stepAfterWalk(window, view, step, tables, words)
}

// Spec: RW-11, IC-153, SV-7, SV-8
// Why: on a fix table the column filters and the sort are the window's, so the document's view comes back untouched (FR-155).
/** @purity pure */
export function fixTableStepAfterEntry(
  window: DelayDiagnosisReportWindow,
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
  return { window: withFixValues<DelayDiagnosisReportWindow>(step.window, { views: { ...values.views, [table]: step.view } }), view }
}

// Spec: RW-3, RW-8, RW-11, RW-16, SV-7, UN-20
// Why: one reducer for what the window's host raised: the word, the filter changes of the table shown, and the picks.
/** @purity pure */
export function delayDiagnosisReportWithInput(
  window: DelayDiagnosisReportWindow | null,
  view: TableView,
  input: { readonly word: string | null; readonly changes: readonly SearchFilterChange[] } | undefined,
  tables?: DelayFixTables,
): { readonly window: DelayDiagnosisReportWindow | null; readonly view: TableView } {
  if (window === null || input === undefined) return { window, view }
  const typed = input.word === null ? window : { ...window, panel: { ...window.panel, word: input.word } }
  return input.changes.reduce(/** @purity pure */ (held, change) => {
    if (held.window === null) return held
    if (change.kind === 'fixPick') return { ...held, window: delayDiagnosisReportWithPick(held.window, change) }
    const values = delayFixValuesOf(held.window)
    if (values.table === 'diagnosis') return { ...held, view: delayDiagnosisReportAfterFilterChange(held.window, held.view, change) }
    if (change.kind === 'shown' && change.isHeading === true && values.table === 'proposals' && tables !== undefined) {
      return { ...held, window: delayDiagnosisReportWithFixHeading(held.window, tables, { isChecked: change.isShown, listedKeys: change.fixKeys ?? [] }) }
    }
    const fixView = delayFixAfterFilterChange(held.window, values, change)
    return { ...held, window: withFixValues(held.window, { views: { ...values.views, [values.table]: fixView } }) }
  }, { window: typed as DelayDiagnosisReportWindow | null, view })
}

// Spec: IMPS-656, IMPS-657
/** @purity pure */
export function delayFixAfterFilterChange(window: DelayDiagnosisReportWindow, values: DelayFixWindowValues, change: SearchFilterChange): TableView {
  const table = values.table === 'log' ? 'log' : 'proposals'
  const view = values.views[table]
  if (change.kind === 'shown') return view
  return tableAfterFilterChange(window.panel, view, window.shown, change, fixWindowTableOf(table, () => [], COLUMNS_ONLY_LANGUAGE)) ?? view
}
