// File: AgentApiEndpoint: wires the members of table T-107 to the components that do the work.
// @unit      UF-28   (docs/spec/05-07-design.md, table T-075)
// @component AgentApiEndpoint, layer Adapter (table T-062)
// @purity    non-pure
// Generated region: the value types of table T-400, AgentApi and AGENT_API_VERSION from
// docs/spec/_source/agent-api-members.json (tables T-107, T-400). Do not edit by hand; npm run gen.

import type { Document, ScheduleDocument } from '../../entity/document-model/document/document'
import {
  delayFixCommands,
  delayFixProposalRows,
  diagnoseDelay,
  isRecommendedDelayFix,
  proposeDelayFixes,
  searchRowsOf,
  workingCalendarOf,
  type DelayDiagnosticsReport,
  type FixLogRow,
  type FixProposalRow,
  type ScheduleData,
  type SearchRows,
} from '../../entity/document-model/schedule/schedule'
import type { Selection } from '../../entity/document-model/selection/selection'
import {
  applyDocumentChange,
  replaceDocument,
  type ChangeAudience,
  type DocumentCommand,
  type DocumentHolder,
  type PlanRefusal,
  // Temporary: CR-851 behaviour: the use case still hands its alpha refusal as AV-22. Until: it declares AV-22.
  type Refusal as CommandRefusal,
  type ReplaceOutcome,
  type ReplacementCall,
  type ReplacementRefusal,
  type WriteMoment,
} from '../../use-case/apply-document-change/apply-document-change'
import {
  searchJumpReachOf,
  searchJumpWrites,
  searchJumpCommands,
  settingsOf,
  shownTasksRevealWrites,
  tableWindowEditOf,
  tableWindowOf,
  type InvariantRefusal,
  type TableWindowName,
} from '../../use-case/edit-document/edit-document'
import * as NotifyChangeWatchers from '../../use-case/notify-change-watchers/notify-change-watchers'
import * as DocumentCodec from '../document-codec/document-codec'
import { jsonFromDocument, mspdiFromDocument } from '../document-codec/document-codec'
import * as ImageExporter from '../image-exporter/image-exporter'
import {
  delayFixColumnHeadings,
  delayFixLogTsvWhole,
  delayFixTableRows,
  delayReportColumnHeadings,
  delayReportTableRows,
  filteredSearchRows,
  resourceListColumnHeadings,
  resourceListTableRows,
  taskSearchColumnHeadings,
} from '../screen-renderer/screen-renderer'
import { hasRoomBelowPinsIn } from '../../entity/layout-engine/schedule-layout/schedule-layout'
import type { AgentSnapshot, SnapshotSource } from './snapshot-source'

// Spec: AG-9a, T-233
type CodecRefusalReason = Extract<DocumentCodec.JsonDecoding, { readonly ok: false }>['reason']

type ChangeNotice = NotifyChangeWatchers.ChangeNotice

type DocumentStamp = NonNullable<Document['documentStamp']>

type SearchTableWindow = NonNullable<NonNullable<NonNullable<Document['documentSettings']>['tableWindows']>['searchWindow']>

export type { TableWindowName }

// Spec: AM-26, AM-16, SJ-0
export interface ShownTasksHolder {
  /** @purity semi-pure-mutable */
  readShownTasks(): DrawnTasks
  // Spec: SJ-0, UN-20
  // Why: AM-16 touches no panel (SJ-9) but does SJ-0, which puts the target among the drawn tasks;
  // its view writes ride in the SJ-2 write, so the jump is one undo step.
  /** @purity semi-pure-mutable */
  jumpViewWrites(taskUid: number): readonly DocumentCommand[]
  // Spec: SJ-5
  /** @purity non-pure */
  holdJumpTarget(taskUid: number): void
}

// Spec: DX-12, RW-16
export interface DelayFixLogSource {
  /** @purity semi-pure-mutable */
  readDelayFixLog(): readonly FixLogRow[]
  /** @purity non-pure */
  landDelayFixes?(rows: readonly FixProposalRow[], before: Document, after: Document): void
}

export type AskedSurface = 'U-61'

export interface HistoryStepper {
  /** @purity non-pure */
  undoStep(expectedStamp: DocumentStamp, writer: string): ReplaceOutcome
  /** @purity non-pure */
  redoStep(expectedStamp: DocumentStamp, writer: string): ReplaceOutcome
}

// Spec: AM-8, AG-9a
export type ImportLanding =
  | boolean
  | { readonly landed: false; readonly refusals: readonly InvariantRefusal[] }

// <generated -- do not edit by hand>
// From docs/spec/_source/agent-api-members.json (tables T-107 and T-400).
// Spec: AV-1
export interface WriteRequest {
  readonly expectedStamp: DocumentStamp
  readonly commands: readonly DocumentCommand[]
}

// Spec: AV-2
export type WriteOutcome =
  | {
      readonly isAccepted: true
      readonly stamp: DocumentStamp
      readonly isScheduleDataUpdated: boolean
      readonly createdUids: readonly number[]
    }
  | { readonly isAccepted: false; readonly refusal: Refusal }

// Spec: AV-3
export interface Refusal {
  readonly refusedBy: 'page' | 'relay'
  readonly member: string
  readonly reason: RefusalReason
  readonly message: string
  readonly stamp?: DocumentStamp
  readonly commandRefusals?: readonly CommandRefusal[]
  readonly documentFaults?: readonly { readonly jsonPointer: string; readonly reason: RefusalReason; readonly message: string }[]
  readonly pageUrl?: string
  readonly waitedSeconds?: number
  readonly fileName?: string
  readonly existingFilePath?: string
  readonly saveFolder?: string
  readonly sentName?: string
  readonly replacementName?: string
  readonly converterUrl?: string
  readonly knownSchemaVersionUtc?: string
  readonly missingTaskUids?: readonly number[]
  readonly cause?: 'openInProgress' | 'documentInvalid' | 'canceledByUser'
  readonly jsonPointer?: string
  readonly min?: number
  readonly max?: number
}

// Spec: AV-4
export type RefusalReason =
  | 'staleStamp'
  | 'notOwnEdit'
  | 'dragInProgress'
  | 'inPlaceEditInProgress'
  | 'questionInProgress'
  | 'noticeDeliveryInProgress'
  | 'commandRefused'
  | 'notFound'
  | 'notDrawnYet'
  | 'imageTooTall'
  | 'rasterFailed'
  | 'embeddedHtmlFailed'
  | 'notImplemented'
  | 'malformedRequest'
  | 'historyEmpty'
  | 'fixProposalsEmpty'
  | 'importNotApplied'
  | 'schemaViolation'
  | 'formatTooNew'
  | 'formatTooOld'
  | 'documentInvalid'
  | 'retiredName'
  | 'pageNotConnected'
  | 'relayTimedOut'
  | 'badFileName'
  | 'fileExists'
  | 'saveFolderUnavailable'
  | 'duplicateKey'
  | 'danglingReference'
  | 'taskParentCycle'
  | 'taskGroupTreeTooDeep'
  | 'noCalendar'
  | 'fillAndStrokeBothInvisible'
  | 'finishBeforeStart'
  | 'lastDayBeforeFirstDay'
  | 'slopeWithoutFinish'
  | 'slopeLongerThanTask'
  | 'unusableDate'
  | 'importOriginCountAhead'
  | 'outOfRange'
  | 'calendarWithoutWorkingDay'
  | 'taskGroupParentCycle'
  | 'lastTaskGroupBeforeFirst'
  | 'noTaskGroup'
  | 'milestoneShapeMismatch'
  | 'invalidWorkingTimes'
  | 'fileTooLarge'
  | 'tooManyTasks'
  | 'taskTreeTooDeep'
  | 'taskWithoutDates'
  | 'notFound'
  | 'alreadyExists'
  | 'hyperlinkSchemeNotAllowed'
  | 'siblingListMismatch'
  | 'pinLimitReached'
  | 'uidLimitReached'
  | 'newTaskGroupIdMissing'
  | 'selfDependency'
  | 'alreadyStarted'
  | 'unknownCommand'
  | 'notImplemented'
  | 'fieldSetAndCleared'

// Spec: AV-5
export type ExportOutcome<TValue> =
  | { readonly isAccepted: true; readonly value: TValue }
  | { readonly isAccepted: false; readonly refusal: Refusal }

// Spec: AV-6
export type FocusOutcome =
  | {
      readonly isAccepted: true
      readonly stamp: DocumentStamp
      readonly isScheduleDataUpdated: boolean
      readonly isScrolled: boolean
    }
  | { readonly isAccepted: false; readonly refusal: Refusal }

// Spec: AV-7
export type ImportSource =
  | ScheduleDocument
  | { readonly document: ScheduleDocument }
  | { readonly text: string }

// Spec: AV-8
export interface DrawnTasks {
  readonly drawnTaskUids?: readonly number[]
  readonly filteringTableWindows: readonly TableWindowName[]
}

// Spec: AV-9
export interface DelayDiagnosisReport extends DelayDiagnosticsReport {
  readonly fixProposals: readonly FixProposalRow[]
  readonly fixLog: readonly FixLogRow[]
}

// Spec: AV-10
export type ChangeReceiver = (notice: ChangeNotice) => void

// Spec: AV-11
export interface WatchOutcome {
  readonly isEarlierWatchReplaced: boolean
  /** @purity non-pure */
  stopWatching(): boolean
}

// Spec: AV-15
export type ImportOutcome =
  | {
      readonly isAccepted: true
      readonly stamp: DocumentStamp
      readonly isScheduleDataUpdated: boolean
    }
  | { readonly isAccepted: true; readonly pendingQuestion: string; readonly stamp: DocumentStamp }
  | { readonly isAccepted: false; readonly refusal: Refusal }

// Spec: AV-16
export interface SearchWindowPage {
  readonly taskRows: SearchRows['taskRows']
  readonly commentBoxRows: SearchRows['commentBoxRows']
  readonly columns: readonly TableColumn[]
  readonly taskRowCount: number
  readonly offset: number
  readonly nextOffset: number | null
}

// Spec: AV-17
export interface TableColumn {
  readonly key: string
  readonly ja: string
  readonly en: string
  readonly valueType: 'text' | 'date'
}

// Spec: AV-18
export type TableRowsOutcome =
  | {
      readonly isAccepted: true
      readonly table: string
      readonly columns: readonly TableColumn[]
      readonly rows: readonly TableRow[]
      readonly rowCount: number
      readonly offset: number
      readonly nextOffset: number | null
    }
  | { readonly isAccepted: false; readonly refusal: Refusal }

// Spec: AV-19
export interface TableRow {
  readonly key: number | string
  readonly cells: readonly TableCell[]
}

// Spec: AV-20
export interface TableCell {
  readonly column: string
  readonly text: string
}

// Spec: AV-21
export interface SavedFile {
  readonly isAccepted: true
  readonly savedFilePath: string
  readonly bytes: number
  readonly backupFilePath: string | null
}

// Spec: T-107
export interface AgentApi {
  readonly agentApiVersionUtc: string
  readonly schemaVersionUtc: string

  /** @purity semi-pure-mutable */
  readDocument(includePassthrough: boolean, taskUids: readonly number[], parts: readonly string[]): ScheduleDocument
  /** @purity semi-pure-mutable */
  readStamp(): DocumentStamp
  /** @purity semi-pure-mutable */
  readSelection(): Selection
  /** @purity semi-pure-mutable */
  readSearchRows(word: string, followScreenFiltersAndSort: boolean, offset: number, limit: number): SearchWindowPage
  /** @purity semi-pure-mutable */
  readTableRows(table: 'delayDiagnosisReport' | 'resourceList' | 'fixProposals' | 'fixLog', word: string, followScreenFiltersAndSort: boolean, offset: number, limit: number): TableRowsOutcome
  /** @purity semi-pure-mutable */
  readDrawnTasks(): DrawnTasks
  /** @purity semi-pure-mutable */
  readDelayDiagnosis(parts: readonly string[], limit: number): DelayDiagnosisReport

  /** @purity non-pure */
  applyCommands(request: WriteRequest): WriteOutcome
  /** @purity non-pure */
  importDocument(source: ImportSource): Promise<ImportOutcome>
  /** @purity non-pure */
  requestOpenFile(): ImportOutcome
  /** @purity non-pure */
  applyFixProposals(expectedStamp: DocumentStamp, fixProposalKeys: readonly string[]): WriteOutcome

  /** @purity non-pure */
  undoEdit(expectedStamp: DocumentStamp): WriteOutcome
  /** @purity non-pure */
  redoEdit(expectedStamp: DocumentStamp): WriteOutcome

  /** @purity semi-pure-mutable */
  exportJson(): ExportOutcome<string>
  /** @purity semi-pure-mutable */
  exportMspdi(): ExportOutcome<string>
  /** @purity semi-pure-mutable */
  exportSvg(): ExportOutcome<string>
  /** @purity semi-pure-mutable */
  exportPng(): Promise<ExportOutcome<Uint8Array>>
  /** @purity semi-pure-mutable */
  exportEmbeddedHtml(): Promise<ExportOutcome<string>>
  /** @purity semi-pure-mutable */
  exportFixLogTsv(): ExportOutcome<string>

  /** @purity non-pure */
  focusTask(taskUid: number): FocusOutcome
  /** @purity non-pure */
  showOnlyTasks(taskUids: readonly number[]): WriteOutcome
  /** @purity non-pure */
  runDelayDiagnosis(): WriteOutcome
  /** @purity non-pure */
  closeWindow(tableWindow: TableWindowName): WriteOutcome
  /** @purity non-pure */
  closePropertiesPanel(): WriteOutcome

  /** @purity non-pure */
  watchChanges(receive: ChangeReceiver): WatchOutcome
}

// Spec: AV-14, AV-22
// Why: declared by their own components; their field names are held against table T-400 here.
type SameFieldNames<TValue, TNames extends PropertyKey> = [keyof TValue] extends [TNames]
  ? ([TNames] extends [keyof TValue] ? true : false)
  : false
const ELSEWHERE_DECLARED_FIELDS_MATCH: [
  SameFieldNames<ChangeNotice, 'watcher' | 'stamp'>,
  SameFieldNames<CommandRefusal, 'commandIndex' | 'commandType' | 'jsonPointer' | 'reason' | 'message' | 'sentName' | 'replacementName' | 'min' | 'max'>,
] = [true, true]
void ELSEWHERE_DECLARED_FIELDS_MATCH

// Spec: AM-1, AG-1
const AGENT_API_VERSION = '2026-11-26T23:10:19Z'
// </generated>

export interface AgentApiWiring {
  readonly source: SnapshotSource
  readonly holder: DocumentHolder
  readonly audience: ChangeAudience
  // Spec: SF-10
  readonly changeWatchers: NotifyChangeWatchers.ChangeWatchers
  // Trap: required but possibly undefined, never optional (so too appShell and takeInDocument): an optional member lets a wiring forget it silently.
  readonly rasterizer: ImageExporter.Rasterizer | undefined
  readonly appShell: DocumentCodec.AppShellSource | undefined
  readonly takeInDocument:
    | ((incoming: Document, reading: HandedFormatReading, onAsked: (asked: AskedSurface) => void) => Promise<ImportLanding>)
    | undefined
  // Spec: AM-26, AM-27
  readonly shownTasks: ShownTasksHolder | undefined
  // Why: optional, unlike its siblings: the log is a screen value of the report window, and a page with no window has written none, so an absent source reads as an empty log.
  readonly delayFixLog?: DelayFixLogSource | undefined
  // Why: optional: absent, the holder is stepped through the same use case; the shell's steps also land the screen (FR-100).
  readonly historySteps?: HistoryStepper | undefined
  // Spec: AM-29, QN-17
  readonly askToOpenFile?: (() => void) | undefined
  readonly pageFitWrites?: (() => readonly DocumentCommand[] | null) | undefined
  // Spec: AM-31, FR-130
  readonly runDelayDiagnostics?: (() => void) | undefined
  // Spec: AM-33, AM-35
  readonly closeWindow?: ((tableWindow: TableWindowName) => void) | undefined
  readonly closePropertiesPanel?: (() => void) | undefined
  // Trap: must differ from the person's writer name, or AG-6 takes the person's edits for this API's own.
  readonly writerName: string
  readonly schemaVersion: string
}

const NO_DROPPED_KEYS: ReadonlySet<string> = new Set()
const PASSTHROUGH_KEYS: ReadonlySet<string> = new Set([
  'passthrough', 'passthroughCalendars', 'passthroughTasks', 'passthroughResources', 'passthroughAssignments',
])

// Why: AT-172 is optional; a document no one wrote yet reads as the template's (ET-23).
const NO_STAMP: DocumentStamp = { lastEditedBy: { type: 'template' } }

/** @purity pure */
function stampOf(document: Document): DocumentStamp {
  return document.documentStamp ?? NO_STAMP
}

// Spec: AG-4, AM-3
// Why: a walk, not structuredClone or a JSON round trip: both throw on some values (FR-028).
/** @purity pure */
function frozenCopy<TValue>(value: TValue, dropped: ReadonlySet<string> = NO_DROPPED_KEYS): TValue {
  if (Array.isArray(value)) {
    return Object.freeze(value.map((held: unknown) => frozenCopy(held, dropped))) as TValue
  }
  if (typeof value === 'object' && value !== null) {
    const copy: Record<string, unknown> = {}
    for (const [key, held] of Object.entries(value)) {
      if (!dropped.has(key)) copy[key] = frozenCopy(held, dropped)
    }
    return Object.freeze(copy) as TValue
  }
  return value
}

/** @purity pure */
function scheduleOfTasks(schedule: ScheduleData, taskUids: readonly number[]): ScheduleData {
  const named = new Set(taskUids)
  const isNamed = (uid: number | undefined): boolean => uid !== undefined && named.has(uid)
  const { tasks, assignments, baselineTasks, ...rest } = schedule
  return {
    ...rest,
    ...(tasks === undefined ? {} : { tasks: tasks.filter((task) => isNamed(task.uid)) }),
    ...(assignments === undefined ? {} : { assignments: assignments.filter((assignment) => isNamed(assignment.taskUid)) }),
    ...(baselineTasks === undefined ? {} : { baselineTasks: baselineTasks.filter((baseline) => isNamed(baseline.uid)) }),
  }
}

// Spec: AM-3
const KEPT_DOCUMENT_PARTS: ReadonlySet<string> = new Set([
  '$schema', 'schemaVersionUtc', 'buildVersionUtc', 'documentStamp', 'project', 'scheduleDataTimeZone',
])

/** @purity pure */
function namesOf(parts: unknown): readonly string[] {
  return Array.isArray(parts) ? parts.filter((one): one is string => typeof one === 'string') : []
}

/** @purity pure */
function keptPartsOf<T extends object>(value: T, parts: readonly string[], kept: ReadonlySet<string>): T {
  return Object.fromEntries(Object.entries(value).filter(([key]) => kept.has(key) || parts.includes(key))) as T
}

/** @purity pure */
function documentPartsOf(document: Document, parts: unknown): Document {
  const named = namesOf(parts)
  if (named.length === 0) return document
  return { ...keptPartsOf(document, named, KEPT_DOCUMENT_PARTS), scheduleData: keptPartsOf(document.scheduleData, named, KEPT_DOCUMENT_PARTS) }
}

const KEPT_DIAGNOSIS_PARTS: ReadonlySet<string> = new Set(['outcome', 'statusDate', 'unreliableCount'])

// Spec: AM-19
/** @purity pure */
function diagnosticsPartsOf(diagnostics: DelayDiagnosisReport, parts: unknown, limit: unknown): DelayDiagnosisReport {
  const named = namesOf(parts)
  const kept = named.length === 0 ? diagnostics : keptPartsOf(diagnostics, named, KEPT_DIAGNOSIS_PARTS)
  if (typeof limit !== 'number' || !(limit > 0)) return kept
  return Object.fromEntries(Object.entries(kept).map(([key, value]) => [key, Array.isArray(value) ? value.slice(0, limit) : value])) as DelayDiagnosisReport
}

// Spec: AM-3, FR-028
/** @purity pure */
function documentAsRead(document: Document, includePassthrough: unknown, taskUids: unknown): Document {
  const isNarrowed = Array.isArray(taskUids) && taskUids.length > 0
  const narrowed = isNarrowed ? { ...document, scheduleData: scheduleOfTasks(document.scheduleData, taskUids as readonly number[]) } : document
  return frozenCopy(narrowed, includePassthrough === true ? NO_DROPPED_KEYS : PASSTHROUGH_KEYS)
}

type ColumnHeading = ReturnType<typeof taskSearchColumnHeadings>[number]

/** @purity pure */
function agentColumnOf(heading: ColumnHeading): TableColumn {
  return { key: heading.column, ja: heading.ja, en: heading.en, valueType: heading.isDate ? 'date' : 'text' }
}

// Spec: AM-25, AM-28, AV-17, T-331
const SEARCH_PAGE_LIMIT = 100
const SEARCH_TABLE_COLUMNS: readonly TableColumn[] = taskSearchColumnHeadings().map(agentColumnOf)

/** @purity pure */
function wholeNumberOr(given: unknown, fallback: number): number {
  return typeof given === 'number' && Number.isFinite(given) ? Math.max(0, Math.floor(given)) : fallback
}

// Spec: AM-25, AM-28
/** @purity pure */
function pageBoundsOf(offset: unknown, limit: unknown): { readonly start: number; readonly end: number } {
  const start = wholeNumberOr(offset, 0)
  const count = Math.min(SEARCH_PAGE_LIMIT, Math.max(1, wholeNumberOr(limit, SEARCH_PAGE_LIMIT)))
  return { start, end: start + count }
}

// Spec: AM-25, AV-16, S-562, S-563
/** @purity pure */
function searchPageOf(document: Document, word: string, followScreen: unknown, offset: unknown, limit: unknown): SearchWindowPage {
  const found = searchRowsOf(document.scheduleData, typeof word === 'string' ? word : '')
  const held = document.documentSettings?.tableWindows?.searchWindow
  const isAsShown = followScreen !== false && held !== undefined
  const rows = isAsShown ? filteredSearchRows(found, held) : found
  const { start, end } = pageBoundsOf(offset, limit)
  return {
    taskRows: rows.taskRows.slice(start, end),
    commentBoxRows: found.commentBoxRows,
    columns: SEARCH_TABLE_COLUMNS,
    taskRowCount: rows.taskRows.length,
    offset: start,
    nextOffset: end < rows.taskRows.length ? end : null,
  }
}

type AgentTable = Parameters<AgentApi['readTableRows']>[0]

const TABLE_COLUMNS: Readonly<Record<AgentTable, readonly TableColumn[]>> = {
  delayDiagnosisReport: delayReportColumnHeadings().map(agentColumnOf),
  resourceList: resourceListColumnHeadings().map(agentColumnOf),
  fixProposals: delayFixColumnHeadings('proposals').map(fixColumnOf),
  fixLog: delayFixColumnHeadings('log').map(fixColumnOf),
}

/** @purity pure */
function fixColumnOf(heading: { readonly column: string; readonly ja: string; readonly en: string }): TableColumn {
  return { key: heading.column, ja: heading.ja, en: heading.en, valueType: 'text' }
}

// Spec: AM-28, AV-20
// Why: the Agent API reads no screen value: not the screen language (S-99), nor the choice of resources (RO-3).
const TABLE_CELL_LANGUAGE = 'en'
const NO_CHOSEN_RESOURCES: readonly number[] = []

/** @purity pure */
function isAgentTable(table: unknown): table is AgentTable {
  return typeof table === 'string' && Object.prototype.hasOwnProperty.call(TABLE_COLUMNS, table)
}

// Spec: AM-28, AM-19, FR-134, FR-099, S-566, S-567, S-571, S-572
/** @purity semi-pure-mutable */
function tableRowsListedOf(document: Document, table: AgentTable, word: string, isAsShown: boolean, log: DelayFixLogSource | undefined): readonly TableRow[] {
  const look = { word, isAsShown, language: TABLE_CELL_LANGUAGE } as const
  const { scheduleData } = document
  const documentSettings = settingsOf(document)
  if (table === 'resourceList') return resourceListTableRows(scheduleData, documentSettings, NO_CHOSEN_RESOURCES, look)
  const report = diagnoseDelay(document, workingCalendarOf(scheduleData))
  if (table === 'delayDiagnosisReport') return delayReportTableRows(report, scheduleData, documentSettings, look)
  const { fixProposals, fixLog } = delayDiagnosisWithFixes(document, log)
  const fixTable = table === 'fixLog' ? 'log' : 'proposals'
  return delayFixTableRows(fixTable, { proposals: fixProposals, log: fixLog }, { scheduleData, documentSettings }, report, look)
}

// Spec: AM-28, AV-18, T-347, T-371
/** @purity semi-pure-mutable */
function tableRowsPageOf(document: Document, table: AgentTable, look: { readonly word: unknown; readonly followScreen: unknown; readonly log: DelayFixLogSource | undefined }, offset: unknown, limit: unknown): TableRowsOutcome {
  const rows = tableRowsListedOf(document, table, typeof look.word === 'string' ? look.word : '', look.followScreen !== false, look.log)
  const { start, end } = pageBoundsOf(offset, limit)
  return {
    isAccepted: true,
    table,
    columns: TABLE_COLUMNS[table],
    rows: rows.slice(start, end),
    rowCount: rows.length,
    offset: start,
    nextOffset: end < rows.length ? end : null,
  }
}

// Spec: HS-12, AT-140, AG-4
// Why: the held document keeps the AT-140 it was opened with (HS-11); every stamp handed out carries the lower line's time.
/** @purity pure */
function stampHandedOut(stamp: DocumentStamp, snapshot: AgentSnapshot): DocumentStamp {
  const { fileSavedAt: _held, ...rest } = stamp
  const fileSavedAt = snapshot.documentAsWritten.documentStamp?.fileSavedAt
  return frozenCopy(fileSavedAt === undefined ? rest : { ...rest, fileSavedAt })
}

type BusyReason = Extract<PlanRefusal, { readonly step: 'WS-2' }>['reason']

// Temporary: the use case still names the busy moments by their alpha words. Until: it takes RN-250..267.
const REASON_OF_BUSY: Readonly<Record<BusyReason, RefusalReason>> = {
  gestureInFlight: 'dragInProgress',
  editingInPlace: 'inPlaceEditInProgress',
  questionAsked: 'questionInProgress',
  deliveringNotices: 'noticeDeliveryInProgress',
}

/** @purity pure */
function reasonOfPlanRefusal(refusal: PlanRefusal): RefusalReason {
  switch (refusal.step) {
    case 'WS-1':
      return 'staleStamp'
    case 'WS-2':
      return REASON_OF_BUSY[refusal.reason]
    case 'WS-3':
      return 'commandRefused'
  }
}

/** @purity pure */
function ruleOfPlanRefusal(refusal: PlanRefusal): string {
  switch (refusal.step) {
    case 'WS-1':
      return 'AG-2'
    case 'WS-2':
      return refusal.reason === 'deliveringNotices' ? 'Chapter 5.5' : 'AG-9'
    case 'WS-3':
      return 'AG-3'
  }
}

/** @purity pure */
function reasonOfStepRefusal(refusal: ReplacementRefusal): RefusalReason {
  if (refusal.step !== 'WS-3') return reasonOfPlanRefusal(refusal)
  return refusal.reason === 'notOwnStep' ? 'notOwnEdit' : 'historyEmpty'
}

/** @purity pure */
function stepRefusalWhat(refusal: ReplacementRefusal): string {
  if (refusal.step !== 'WS-3') return `${refusal.step} refused it; the rule is ${ruleOfPlanRefusal(refusal)}`
  if (refusal.reason === 'notOwnStep') return 'AG-10: the step was written by another writer, not by you'
  return 'FR-031: the history holds no step to move'
}

/** @purity pure */
function agentRefusal(
  member: keyof AgentApi,
  reason: RefusalReason,
  snapshot: AgentSnapshot,
  message: string,
  commandRefusals: readonly CommandRefusal[],
): Refusal {
  // Why: never the document, even for staleStamp (AG-2, AV-3).
  return {
    refusedBy: 'page',
    member,
    reason,
    message,
    stamp: frozenCopy(stampOf(snapshot.documentAsWritten)),
    ...(commandRefusals.length === 0 ? {} : { commandRefusals }),
  }
}

/** @purity pure */
function notImplemented(member: keyof AgentApi, snapshot: AgentSnapshot, missing: string): Refusal {
  return agentRefusal(member, 'notImplemented', snapshot, `not built yet: ${missing}`, [])
}

// Spec: AM-26, TV-1
const NO_SHOWN_TASKS: DrawnTasks = { filteringTableWindows: [] }

// Spec: AM-19, DX-11, DX-12, FR-155
// Why: the proposals with no row checked or chosen by a person: AM-19 reads no screen value but the log.
/** @purity semi-pure-mutable */
function delayDiagnosisWithFixes(document: Document, log: DelayFixLogSource | undefined): DelayDiagnosisReport {
  const report = diagnoseDelay(document, workingCalendarOf(document.scheduleData))
  const fixProposals = delayFixProposalRows(proposeDelayFixes(document, report, []), document.scheduleData)
  return { ...report, fixProposals, fixLog: log?.readDelayFixLog() ?? [] }
}

// Spec: AM-27, TV-5, AG-5, FR-028
// Why: untyped caller input; a list naming every task hides no row, and TV-5 keeps the filter from turning on for nothing.
/** @purity pure */
function shownTasksRefusalOf(snapshot: AgentSnapshot, taskUids: unknown): Refusal | null {
  if (!Array.isArray(taskUids) || taskUids.some((uid) => typeof uid !== 'number')) {
    return agentRefusal('showOnlyTasks', 'malformedRequest', snapshot, 'taskUids is not a list of numbers', [])
  }
  const known = new Set(tasksOf(snapshot.document).map((task) => task.uid))
  const missingTaskUids = (taskUids as readonly number[]).filter((uid) => !known.has(uid))
  if (missingTaskUids.length === 0) return null
  const refusal = agentRefusal('showOnlyTasks', 'notFound', snapshot, `no task carries these uids: ${missingTaskUids.join(', ')}`, [])
  return { ...refusal, missingTaskUids }
}

/** @purity pure */
function tasksOf(document: Document): NonNullable<ScheduleData['tasks']> {
  return document.scheduleData.tasks ?? []
}

/** @purity pure */
function searchTableWindowWrite(held: SearchTableWindow, checkedTaskUids: readonly number[], isScheduleFilteredByChecks: boolean): DocumentCommand {
  const { checkedTaskUids: _held, ...rest } = held
  const next: SearchTableWindow = {
    ...rest,
    ...(checkedTaskUids.length === 0 ? {} : { checkedTaskUids }),
    isScheduleFilteredByChecks,
  }
  return tableWindowEditOf('searchWindow', held, next)
}

// Spec: AM-27, TV-5, TV-6, TV-8, UN-20, FR-100
// Why: one setTableView and the TV-6 reveal writes in one step (JDG-1868); WS-1 gets the stamp just read, as AM-16 does.
/** @purity non-pure */
function showOnlyTasksThrough(wiring: AgentApiWiring, snapshot: AgentSnapshot, taskUids: readonly number[]): WriteOutcome {
  const held = tableWindowOf(settingsOf(snapshot.document), 'searchWindow')
  const isFiltered = held.isScheduleFilteredByChecks === true
  const checked = held.checkedTaskUids ?? []
  const stamp = stampOf(snapshot.document)
  if (Array.isArray(taskUids) && taskUids.length === 0) {
    if (!isFiltered) return unchangedOutcomeOf(snapshot)
    return writeThroughTheOnePath(wiring, snapshot, 'showOnlyTasks', stamp, [searchTableWindowWrite(held, checked, false)])
  }
  const refusal = shownTasksRefusalOf(snapshot, taskUids)
  if (refusal !== null) return { isAccepted: false, refusal }
  const named = new Set(taskUids)
  const checkedTaskUids = tasksOf(snapshot.document).map((task) => task.uid).filter((uid) => named.has(uid))
  const opened = isFiltered ? [...named].filter((uid) => !checked.includes(uid)) : []
  const commands = [searchTableWindowWrite(held, checkedTaskUids, true), ...shownTasksRevealWrites(snapshot.document, opened)]
  return writeThroughTheOnePath(wiring, snapshot, 'showOnlyTasks', stamp, commands)
}

// Spec: AM-16, SJ-0, SJ-2, SJ-5, SJ-9, SJ-10
/** @purity non-pure */
function focusTaskThrough(wiring: AgentApiWiring, snapshot: AgentSnapshot, taskUid: number): FocusOutcome {
  const frame = snapshot.frame
  if (frame === null) {
    return {
      isAccepted: false,
      refusal: agentRefusal('focusTask', 'notDrawnYet', snapshot, 'no frame yet', []),
    }
  }

  const task = tasksOf(snapshot.document).find((held) => held.uid === taskUid)
  if (task === undefined) {
    const refusal = agentRefusal('focusTask', 'notFound', snapshot, 'no task carries this uid', [])
    return { isAccepted: false, refusal: { ...refusal, missingTaskUids: [taskUid] } }
  }

  const hasRoom = hasRoomBelowPinsIn(frame.layout, frame.regions.taskGroupArea, task.grs.taskGroupId)
  const target = { kind: 'task', taskUid } as const
  const plan = searchJumpWrites(snapshot.document, target, hasRoom, searchJumpReachOf(frame.layout, frame.geometry, frame.regions.taskGroupArea, target))
  const commands = [...(wiring.shownTasks?.jumpViewWrites(taskUid) ?? []), ...searchJumpCommands(plan, frame.unstoredZoom ?? null)]
  // Why: WS-1 gets the stamp just read: the caller named a task, not a document it read,
  // so a concurrent edit does not refuse it.
  const written = writeThroughTheOnePath(wiring, snapshot, 'focusTask', stampOf(snapshot.document), commands)
  if (!written.isAccepted) return written
  wiring.shownTasks?.holdJumpTarget(taskUid)
  const { createdUids: _none, ...accepted } = written
  return { ...accepted, isScrolled: !plan.isBlockedByPinnedTaskGroups }
}

// Spec: FR-073
interface HandedFormatReading {
  readonly unreadColumns: readonly string[]
  readonly isNewerFormat: boolean
  // Spec: FR-012, RS-52
  readonly recountedCount: number
}

// Spec: AM-8, AG-9a
type HandedReading =
  | {
      readonly ok: true
      readonly document: Document
      readonly unreadColumns: readonly string[]
      readonly isNewerFormat: boolean
      readonly recountedCount: number
    }
  | { readonly ok: false; readonly reason: RefusalReason; readonly what: string }

type HandedText =
  | { readonly ok: true; readonly json: string }
  | { readonly ok: false; readonly what: string }

const NONE_OF_THE_SHAPES =
  'AM-8 takes the document, { document } or { text }; none of the three was given'

// Why: every shape is decoded by the codec, so { document } and the bare document refuse
// exactly what { text } refuses, with the codec's reason (DFC-911).
/** @purity pure */
function handedDocument(
  handed: ImportSource,
  greatestKnownSchemaVersion: string,
): HandedReading {
  const given = textOfHanded(handed)
  if (!given.ok) return { ok: false, reason: 'malformedRequest', what: given.what }
  const read = DocumentCodec.documentFromJson(given.json, greatestKnownSchemaVersion)
  if (read.ok) {
    const isNewerFormat = read.formatVersion === 'newerThanKnown'
    return {
      ok: true,
      document: read.document,
      unreadColumns: read.unreadColumns,
      isNewerFormat,
      recountedCount: read.recountedCount,
    }
  }
  const faults = read.faults.map((one) => `${one.at} ${one.what}`).join('; ')
  const what = `the codec refused it (${read.reason}): ${faults}`
  return { ok: false, reason: REASON_OF_CODEC_REFUSAL[read.reason], what }
}

const REASON_OF_CODEC_REFUSAL: Readonly<Record<CodecRefusalReason, RefusalReason>> = {
  'RS-25': 'schemaViolation',
  'RS-64': 'formatTooNew',
  'RS-91': 'formatTooOld',
}

/** @purity pure */
function textOfHanded(handed: ImportSource): HandedText {
  if (handed === null || typeof handed !== 'object') return { ok: false, what: NONE_OF_THE_SHAPES }
  const bag = handed as Record<string, unknown>
  if (typeof bag['text'] === 'string') return { ok: true, json: bag['text'] }
  const named = bag['document']
  if (named !== null && typeof named === 'object') return serializedDocument(named)
  return typeof bag['scheduleData'] === 'object' && bag['scheduleData'] !== null
    ? serializedDocument(handed)
    : { ok: false, what: NONE_OF_THE_SHAPES }
}

// Why: caught despite ST-7: a handed value may hold a cycle or a bigint, and writing either
// as JSON throws, which FR-028 forbids passing on.
/** @purity pure */
function serializedDocument(value: object): HandedText {
  try {
    return { ok: true, json: jsonFromDocument(value as Document) }
  } catch (thrown) {
    const what = `the handed document cannot be written as JSON: ${messageOf(thrown)}`
    return { ok: false, what }
  }
}

const TYPE_FIELD = '/type'

/** @purity pure */
function commandTypeText(command: unknown): string {
  const type = typeof command === 'object' && command !== null ? (command as { readonly type?: unknown }).type : undefined
  return typeof type === 'string' ? `type ${JSON.stringify(type)}` : 'no type'
}

// Spec: FR-028, AG-9a, T-108
// Why: judged before the one path, so a bundle out of shape is refused without touching the document (DFC-2856).
/** @purity pure */
function malformedWriteRequestWhat(request: WriteRequest): string | null {
  if (request === null || typeof request !== 'object'
    || (request.expectedStamp as unknown) === null
    || typeof request.expectedStamp !== 'object'
    || !Array.isArray(request.commands)) {
    return 'applyCommands takes { expectedStamp, commands }; one of the two is missing or not its shape'
  }
  for (const [index, command] of (request.commands as readonly unknown[]).entries()) {
    const fault = DocumentCodec.commandShapeFaults(command)[0]
    if (fault !== undefined && fault.at === TYPE_FIELD) {
      return `command ${index} has ${commandTypeText(command)}, which is not a command type applyCommands takes (see grs-commands.schema.json)`
    }
    if (fault !== undefined) {
      return `command ${index} (${commandTypeText(command)}) is not the shape grs-commands.schema.json gives that type: ` +
        `${fault.at === '' ? 'it' : `the field ${fault.at}`} ${fault.what}`
    }
  }
  return null
}

// Spec: CM-102, FR-055
/** @purity semi-pure-mutable */
function withPageFit(wiring: AgentApiWiring, commands: readonly DocumentCommand[]): readonly DocumentCommand[] {
  if (!commands.some((command) => command.type === 'zoomToFit')) return commands
  const fit = wiring.pageFitWrites?.() ?? null
  if (fit === null) return commands
  return commands.flatMap((command) => (command.type === 'zoomToFit' ? fit : [command]))
}

// Spec: AG-5
/** @purity non-pure */
function writeThroughTheOnePath(
  wiring: AgentApiWiring,
  snapshot: AgentSnapshot,
  member: keyof AgentApi,
  expectedStamp: DocumentStamp,
  commands: readonly DocumentCommand[],
): WriteOutcome {
  let outcome
  // Why: caught despite ST-7: untyped caller input enters here, and planning a malformed
  // command throws, which FR-028 forbids passing on.
  try {
    outcome = planAndApply(wiring, snapshot, expectedStamp, commands)
  } catch (thrown) {
    return {
      isAccepted: false,
      refusal: agentRefusal(
        member,
        'malformedRequest',
        snapshot,
        `a command of the batch does not have the shape grs-commands.schema.json gives its type: ${messageOf(thrown)}`,
        [],
      ),
    }
  }

  if (!outcome.ok) {
    const { refusal } = outcome
    return {
      isAccepted: false,
      refusal: agentRefusal(
        member,
        reasonOfPlanRefusal(refusal),
        snapshot,
        `${refusal.step} refused it; the rule is ${ruleOfPlanRefusal(refusal)}`,
        refusal.step === 'WS-3' ? refusal.refusals : [],
      ),
    }
  }

  return {
    isAccepted: true,
    stamp: stampHandedOut(stampOf(outcome.document), snapshot),
    isScheduleDataUpdated: outcome.hasUpdatedSchedule,
    createdUids: createdUidsOf(snapshot.document, outcome.document),
  }
}

// Why: tasks, resources, assignments and calendars share one counter, so what a write made is the range it moved.
/** @purity pure */
function createdUidsOf(before: Document, after: Document): readonly number[] {
  const from = before.scheduleData.highestIssuedUid ?? 0
  const to = after.scheduleData.highestIssuedUid ?? 0
  return Array.from({ length: Math.max(0, to - from) }, (_unused, index) => from + index + 1)
}

/** @purity pure */
export function messageOf(thrown: unknown): string {
  return thrown instanceof Error ? thrown.message : String(thrown)
}

/** @purity pure */
function writeMomentOf(snapshot: AgentSnapshot): WriteMoment {
  return {
    gestureInFlight: snapshot.isGestureInFlight,
    editingInPlace: snapshot.isEditingInPlace,
    questionAsked: snapshot.isQuestionAsked,
    deliveringNotices: snapshot.isDeliveringNotices,
  }
}

/** @purity non-pure */
function historyStepsOnHolder(wiring: AgentApiWiring): HistoryStepper {
  /** @purity non-pure */
  const replaceAt = (call: ReplacementCall, expectedStamp: DocumentStamp): ReplaceOutcome => {
    const snapshot = wiring.source.readSnapshot()
    const input = { expectedStamp, moment: writeMomentOf(snapshot), call, defaultTaskGroupName: snapshot.defaultTaskGroupName }
    return replaceDocument({ ...input, newTaskGroupId: globalThis.crypto.randomUUID() }, wiring.holder, wiring.audience)
  }
  return {
    /** @purity non-pure */
    undoStep: (expectedStamp, writer) => replaceAt({ row: 'RD-1', writer }, expectedStamp),
    /** @purity non-pure */
    redoStep: (expectedStamp, writer) => replaceAt({ row: 'RD-2', writer }, expectedStamp),
  }
}

// Why: WS-1 gets the caller's stamp, and an undo answers the stamp it restored (T-230 keeps it as it came in).
/** @purity non-pure */
function historyStepThrough(wiring: AgentApiWiring, snapshot: AgentSnapshot, row: 'RD-1' | 'RD-2', expectedStamp: DocumentStamp): WriteOutcome {
  const member = row === 'RD-1' ? 'undoEdit' : 'redoEdit'
  if ((expectedStamp as unknown) === null || typeof expectedStamp !== 'object') {
    return { isAccepted: false, refusal: agentRefusal(member, 'malformedRequest', snapshot, `${member} takes expectedStamp; it is missing or not its shape`, []) }
  }
  const steps = wiring.historySteps ?? historyStepsOnHolder(wiring)
  const outcome = row === 'RD-1' ? steps.undoStep(expectedStamp, wiring.writerName) : steps.redoStep(expectedStamp, wiring.writerName)
  if (!outcome.ok) {
    return { isAccepted: false, refusal: agentRefusal(member, reasonOfStepRefusal(outcome.refusal), snapshot, stepRefusalWhat(outcome.refusal), []) }
  }
  return { isAccepted: true, stamp: stampHandedOut(stampOf(outcome.document), snapshot), isScheduleDataUpdated: outcome.hasUpdatedSchedule, createdUids: [] }
}

/** @purity non-pure */
function planAndApply(
  wiring: AgentApiWiring,
  snapshot: AgentSnapshot,
  expectedStamp: DocumentStamp,
  commands: readonly DocumentCommand[],
): ReturnType<typeof applyDocumentChange> {
  return applyDocumentChange(
    {
      expectedStamp,
      commands,
      moment: writeMomentOf(snapshot),
      historyLimits: snapshot.historyLimits,
      settingsLimits: snapshot.settingsLimits,
      defaultTaskGroupName: snapshot.defaultTaskGroupName,
      editedBy: wiring.writerName,
      updatedAt: snapshot.readAt,
    },
    wiring.holder,
    wiring.audience,
  )
}

// Spec: AM-11, DV-12
/** @purity pure */
function mspdiOfSnapshot(snapshot: AgentSnapshot): string {
  return mspdiFromDocument(snapshot.document, snapshot.localReadAt).text
}

// Temporary: the IV rows mapped by refusal-reasons-map.tsv; others are documentInvalid. Until: T-220 names each.
const REASON_OF_INVARIANT: Readonly<Record<string, RefusalReason>> = {
  'IV-1': 'duplicateKey',
  'IV-2': 'danglingReference',
  'IV-3': 'danglingReference',
  'IV-4': 'taskParentCycle',
  'IV-5': 'taskGroupTreeTooDeep',
  'IV-7': 'noCalendar',
  'IV-9': 'fillAndStrokeBothInvisible',
  'IV-10': 'finishBeforeStart',
  'IV-11': 'slopeWithoutFinish',
  'IV-12': 'slopeLongerThanTask',
  'IV-14': 'unusableDate',
  'IV-15': 'importOriginCountAhead',
  'IV-16': 'outOfRange',
  'IV-17': 'calendarWithoutWorkingDay',
  'IV-18': 'taskGroupParentCycle',
  'IV-19': 'lastTaskGroupBeforeFirst',
  'IV-20': 'noTaskGroup',
  'IV-21': 'finishBeforeStart',
  'IV-22': 'milestoneShapeMismatch',
  'IV-24': 'invalidWorkingTimes',
}

/** @purity pure */
function documentFaultOf(refusal: InvariantRefusal): NonNullable<Refusal['documentFaults']>[number] {
  return { jsonPointer: refusal.at, reason: REASON_OF_INVARIANT[refusal.rule] ?? 'documentInvalid', message: refusal.what }
}

/** @purity semi-pure-mutable */
function importLandingOutcome(landing: ImportLanding, after: AgentSnapshot): WriteOutcome {
  // Trap: `!landing` compiles but takes a refusal object for a landed import.
  if (landing === true) {
    return { isAccepted: true, stamp: frozenCopy(stampOf(after.documentAsWritten)), isScheduleDataUpdated: true, createdUids: [] }
  }
  const refusals = landing === false ? [] : landing.refusals
  if (refusals.length === 0) {
    const message = 'the import did not land: the person canceled it, an open was in progress, or it was held'
    return { isAccepted: false, refusal: agentRefusal('importDocument', 'importNotApplied', after, message, []) }
  }
  const refusal = agentRefusal('importDocument', 'documentInvalid', after, 'the import check refused the document', [])
  return { isAccepted: false, refusal: { ...refusal, documentFaults: refusals.map(documentFaultOf) } }
}

// Spec: AM-8, AG-12, AV-15
// Why: answers as soon as the person is asked; waiting for the answer outlasts the MCP client's request.
/** @purity non-pure */
async function importHandedDocument(
  wiring: AgentApiWiring,
  handedSource: ImportSource,
): Promise<ImportOutcome> {
  const { source } = wiring
  const snapshot = source.readSnapshot()
  const road = wiring.takeInDocument
  if (road === undefined) {
    return { isAccepted: false, refusal: notImplemented('importDocument', snapshot, 'the wiring carries no import road') }
  }
  const incoming = handedDocument(handedSource, wiring.schemaVersion)
  if (!incoming.ok) {
    return { isAccepted: false, refusal: agentRefusal('importDocument', incoming.reason, snapshot, incoming.what, []) }
  }
  let answerAsked: (outcome: ImportOutcome) => void = () => undefined
  const asked = new Promise<ImportOutcome>((resolve) => {
    answerAsked = resolve
  })
  const onAsked = (surface: AskedSurface): void =>
    answerAsked({ isAccepted: true, pendingQuestion: surface, stamp: frozenCopy(stampOf(source.readSnapshot().documentAsWritten)) })
  // Trap: a person answers U-61 during this await; take a fresh snapshot after it.
  const settled = road(incoming.document, incoming, onAsked).then((landing) =>
    importLandingOutcome(landing, source.readSnapshot()))
  return Promise.race([asked, settled])
}

const OPEN_FILE_QUESTION = 'QN-17'

// Spec: AM-29, AG-12, FR-087, AG-6
/** @purity non-pure */
function askToOpenFileThrough(wiring: AgentApiWiring): ImportOutcome {
  const snapshot = wiring.source.readSnapshot()
  const ask = wiring.askToOpenFile
  if (ask === undefined) return { isAccepted: false, refusal: notImplemented('requestOpenFile', snapshot, 'the wiring carries no file window') }
  const busy = busyRefusalOf('requestOpenFile', snapshot)
  if (busy !== null) return { isAccepted: false, refusal: busy }
  ask()
  return { isAccepted: true, pendingQuestion: OPEN_FILE_QUESTION, stamp: frozenCopy(stampOf(snapshot.documentAsWritten)) }
}

/** @purity pure */
function busyRefusalOf(member: keyof AgentApi, snapshot: AgentSnapshot): Refusal | null {
  const busy: RefusalReason | null = snapshot.isGestureInFlight
    ? 'dragInProgress'
    : snapshot.isEditingInPlace ? 'inPlaceEditInProgress' : snapshot.isQuestionAsked ? 'questionInProgress' : null
  return busy === null ? null : agentRefusal(member, busy, snapshot, 'the person is busy on the page; try again shortly', [])
}

/** @purity pure */
function unchangedOutcomeOf(snapshot: AgentSnapshot): WriteOutcome {
  return { isAccepted: true, stamp: frozenCopy(stampOf(snapshot.documentAsWritten)), isScheduleDataUpdated: false, createdUids: [] }
}

/** @purity non-pure */
function screenActionThrough(wiring: AgentApiWiring, member: keyof AgentApi, act: (() => void) | undefined, missing: string): WriteOutcome {
  const snapshot = wiring.source.readSnapshot()
  if (act === undefined) return { isAccepted: false, refusal: notImplemented(member, snapshot, missing) }
  const busy = busyRefusalOf(member, snapshot)
  if (busy !== null) return { isAccepted: false, refusal: busy }
  act()
  return unchangedOutcomeOf(snapshot)
}

/** @purity non-pure */
function runDelayDiagnosisThrough(wiring: AgentApiWiring): WriteOutcome {
  return screenActionThrough(wiring, 'runDelayDiagnosis', wiring.runDelayDiagnostics, 'the wiring carries no Delay Diagnosis window')
}

const CLOSABLE_TABLE_WINDOWS: readonly unknown[] = ['searchWindow', 'delayDiagnosisReportWindow', 'resourceListWindow']

// Spec: AM-33, RW-1, IC-52
/** @purity non-pure */
function closeWindowThrough(wiring: AgentApiWiring, tableWindow: unknown): WriteOutcome {
  if (!CLOSABLE_TABLE_WINDOWS.includes(tableWindow)) {
    const snapshot = wiring.source.readSnapshot()
    const message = "tableWindow is 'searchWindow', 'delayDiagnosisReportWindow' or 'resourceListWindow'"
    return { isAccepted: false, refusal: { ...agentRefusal('closeWindow', 'malformedRequest', snapshot, message, []), jsonPointer: '/tableWindow' } }
  }
  const close = wiring.closeWindow
  const act = close === undefined ? undefined : (): void => close(tableWindow as TableWindowName)
  return screenActionThrough(wiring, 'closeWindow', act, 'the wiring carries no window to close')
}

/** @purity non-pure */
function closePropertiesPanelThrough(wiring: AgentApiWiring): WriteOutcome {
  return screenActionThrough(wiring, 'closePropertiesPanel', wiring.closePropertiesPanel, 'the wiring carries no Properties Panel')
}

// Spec: AM-32, FR-155, IC-166
// Why: the rows are rebuilt from the document as readDelayDiagnostics lists them, so a key the caller read names the same row.
/** @purity pure */
function issuedFixRowsOf(document: Document, fixKeys: readonly string[]): { rows: readonly FixProposalRow[]; unknown: readonly string[] } {
  const report = diagnoseDelay(document, workingCalendarOf(document.scheduleData))
  const proposed = proposeDelayFixes(document, report, [])
  const known = new Set(proposed.map((row) => row.key))
  const picked = fixKeys.length > 0 ? fixKeys.filter((key) => known.has(key)) : proposed.filter(isRecommendedDelayFix).map((row) => row.key)
  const checks = picked.map((key) => ({ key, checked: true, choice: null, date: null }))
  const rows = proposeDelayFixes(document, report, checks).filter((row) => row.checked && row.isCheckable)
  return { rows, unknown: fixKeys.filter((key) => !known.has(key)) }
}

// Spec: AM-32, FR-155, UN-21, AG-10
// Why: no save first, unlike the screen's Fix (CR-803): the step is the caller's, so the caller can undo it.
/** @purity non-pure */
function applyFixProposalsThrough(wiring: AgentApiWiring, expectedStamp: DocumentStamp, fixProposalKeys: unknown): WriteOutcome {
  const snapshot = wiring.source.readSnapshot()
  if (!Array.isArray(fixProposalKeys) || fixProposalKeys.some((key) => typeof key !== 'string')) {
    return { isAccepted: false, refusal: agentRefusal('applyFixProposals', 'malformedRequest', snapshot, 'fixProposalKeys is not a list of strings', []) }
  }
  const { rows, unknown } = issuedFixRowsOf(snapshot.document, fixProposalKeys as readonly string[])
  if (unknown.length > 0) {
    return { isAccepted: false, refusal: agentRefusal('applyFixProposals', 'malformedRequest', snapshot, `no fix proposal has these keys: ${unknown.join(', ')}`, []) }
  }
  if (rows.length === 0) {
    return { isAccepted: false, refusal: agentRefusal('applyFixProposals', 'fixProposalsEmpty', snapshot, 'there is no fix proposal to apply', []) }
  }
  const before = wiring.holder.read().document
  const outcome = writeThroughTheOnePath(wiring, snapshot, 'applyFixProposals', expectedStamp, delayFixCommands(rows))
  if (outcome.isAccepted) wiring.delayFixLog?.landDelayFixes?.(rows, before, wiring.holder.read().document)
  return outcome
}

/** @purity pure */
function pictureBusyRefusalOf(member: keyof AgentApi, snapshot: AgentSnapshot): Refusal | null {
  if (!snapshot.isGestureInFlight && !snapshot.isEditingInPlace) return null
  const reason = snapshot.isGestureInFlight ? 'dragInProgress' : 'inPlaceEditInProgress'
  return agentRefusal(member, reason, snapshot, 'the picture would not match what a read answers', [])
}

const TOO_TALL_MESSAGE = 'grown to the ceiling, the picture still does not fit (MUST NOT draw part of one)'

/** @purity semi-pure-mutable */
function exportSvgOf(snapshot: AgentSnapshot): ExportOutcome<string> {
  const busy = pictureBusyRefusalOf('exportSvg', snapshot)
  if (busy !== null) return { isAccepted: false, refusal: busy }
  // Trap: draw from exportScene, not frame: a frame has the screen's size, not the one IO-3 fixes.
  const scene = snapshot.exportScene
  if (scene === null) return { isAccepted: false, refusal: agentRefusal('exportSvg', 'notDrawnYet', snapshot, 'no frame yet', []) }
  const picture = ImageExporter.exportSvg(scene)
  if (!picture.ok) return { isAccepted: false, refusal: agentRefusal('exportSvg', 'imageTooTall', snapshot, TOO_TALL_MESSAGE, []) }
  return { isAccepted: true, value: picture.svg }
}

/** @purity non-pure */
async function exportPngOf(wiring: AgentApiWiring, snapshot: AgentSnapshot): Promise<ExportOutcome<Uint8Array>> {
  const busy = pictureBusyRefusalOf('exportPng', snapshot)
  if (busy !== null) return { isAccepted: false, refusal: busy }
  const scene = snapshot.exportScene
  if (scene === null) return { isAccepted: false, refusal: agentRefusal('exportPng', 'notDrawnYet', snapshot, 'no frame yet', []) }
  const seam = wiring.rasterizer
  if (seam === undefined) return { isAccepted: false, refusal: notImplemented('exportPng', snapshot, 'the wiring carries no Rasterizer') }
  // Trap: refusals after this await keep the earlier snapshot; a fresh read would carry
  // a stamp this call never stood at (CS-4).
  const painted = await ImageExporter.exportPng(seam, scene)
  if (!painted.ok) return { isAccepted: false, refusal: agentRefusal('exportPng', 'imageTooTall', snapshot, TOO_TALL_MESSAGE, []) }
  if (!painted.png.ok) {
    const message = `could not paint it (${painted.png.fault.reason}): ${painted.png.fault.what}`
    return { isAccepted: false, refusal: agentRefusal('exportPng', 'rasterFailed', snapshot, message, []) }
  }
  return { isAccepted: true, value: painted.png.pngBytes }
}

/** @purity non-pure */
async function exportEmbeddedHtmlOf(wiring: AgentApiWiring, snapshot: AgentSnapshot): Promise<ExportOutcome<string>> {
  const seam = wiring.appShell
  if (seam === undefined) {
    return { isAccepted: false, refusal: notImplemented('exportEmbeddedHtml', snapshot, 'the wiring carries no AppShellSource') }
  }
  const made = await DocumentCodec.exportEmbeddedHtml(seam, snapshot.documentAsWritten)
  if (!made.ok) {
    const message = `could not assemble it (${made.fault.reason}): ${made.fault.what}`
    return { isAccepted: false, refusal: agentRefusal('exportEmbeddedHtml', 'embeddedHtmlFailed', snapshot, message, []) }
  }
  return { isAccepted: true, value: made.html }
}

/** @purity semi-pure-mutable */
function fixLogTsvOf(document: Document, log: DelayFixLogSource | undefined): ExportOutcome<string> {
  const { fixProposals, fixLog } = delayDiagnosisWithFixes(document, log)
  const report = diagnoseDelay(document, workingCalendarOf(document.scheduleData))
  const tables = { proposals: fixProposals, log: fixLog }
  const value = delayFixLogTsvWhole(tables, { scheduleData: document.scheduleData, documentSettings: settingsOf(document) }, report, TABLE_CELL_LANGUAGE)
  return { isAccepted: true, value }
}

/** @purity semi-pure-mutable */
function tableRowsOf(wiring: AgentApiWiring, table: AgentTable, look: { readonly word: string; readonly followScreen: boolean }, offset: number, limit: number): TableRowsOutcome {
  const snapshot = wiring.source.readSnapshot()
  if (!isAgentTable(table)) {
    const refusal = agentRefusal('readTableRows', 'malformedRequest', snapshot, `no such table: ${String(table)}`, [])
    return { isAccepted: false, refusal: { ...refusal, jsonPointer: '/table' } }
  }
  return frozenCopy(tableRowsPageOf(snapshot.document, table, { ...look, log: wiring.delayFixLog }, offset, limit))
}

/** @purity non-pure */
function applyCommandsThrough(wiring: AgentApiWiring, request: WriteRequest): WriteOutcome {
  const snapshot = wiring.source.readSnapshot()
  const malformed = malformedWriteRequestWhat(request)
  if (malformed !== null) return { isAccepted: false, refusal: agentRefusal('applyCommands', 'malformedRequest', snapshot, malformed, []) }
  return writeThroughTheOnePath(wiring, snapshot, 'applyCommands', request.expectedStamp, withPageFit(wiring, request.commands))
}

/** @purity non-pure */
function watchChangesThrough(wiring: AgentApiWiring, receive: ChangeReceiver): WatchOutcome {
  const snapshot = wiring.source.readSnapshot()
  const isEarlierWatchReplaced = NotifyChangeWatchers.watchChanges(wiring.changeWatchers, {
    watcher: wiring.writerName,
    since: { seenScheduleDataUpdatedAt: stampOf(snapshot.document).scheduleDataUpdatedAt ?? '' },
    deliver: receive,
  })
  return {
    isEarlierWatchReplaced,
    /** @purity non-pure */
    stopWatching(): boolean {
      return NotifyChangeWatchers.unwatchChanges(wiring.changeWatchers, wiring.writerName)
    },
  }
}

// Spec: T-107
/** @purity non-pure */
export function agentApiMembers(wiring: AgentApiWiring): AgentApi {
  const { source } = wiring

  return {
    agentApiVersionUtc: AGENT_API_VERSION,
    schemaVersionUtc: wiring.schemaVersion,

    /** @purity semi-pure-mutable */
    readDocument: (includePassthrough: boolean, taskUids: readonly number[], parts: readonly string[]): ScheduleDocument =>
      documentPartsOf(documentAsRead(source.readSnapshot().documentAsWritten, includePassthrough, taskUids), parts),

    /** @purity semi-pure-mutable */
    readStamp: (): DocumentStamp => frozenCopy(stampOf(source.readSnapshot().documentAsWritten)),

    /** @purity semi-pure-mutable */
    readSelection: (): Selection => frozenCopy(source.readSnapshot().selection),

    // Spec: AM-25, AM-19
    // Why: no delay diagnosis here, so late is only a planned day past the status date (T-021b) and
    // (?), the bottleneck and (!!) never show; the precise analysis is readDelayDiagnosis'.
    /** @purity semi-pure-mutable */
    readSearchRows: (word: string, followScreenFiltersAndSort: boolean, offset: number, limit: number): SearchWindowPage =>
      frozenCopy(searchPageOf(source.readSnapshot().document, word, followScreenFiltersAndSort, offset, limit)),

    /** @purity semi-pure-mutable */
    readTableRows: (table: AgentTable, word: string, followScreenFiltersAndSort: boolean, offset: number, limit: number): TableRowsOutcome =>
      tableRowsOf(wiring, table, { word, followScreen: followScreenFiltersAndSort }, offset, limit),

    /** @purity semi-pure-mutable */
    readDrawnTasks: (): DrawnTasks => frozenCopy(wiring.shownTasks?.readShownTasks() ?? NO_SHOWN_TASKS),

    // Spec: AM-19, FR-134, AG-4
    // Why: diagnosed afresh, never the shell's held report: AM-19 writes no screen value, so it
    // answers whether or not S-445 is on.
    /** @purity semi-pure-mutable */
    readDelayDiagnosis: (parts: readonly string[], limit: number): DelayDiagnosisReport =>
      frozenCopy(diagnosticsPartsOf(delayDiagnosisWithFixes(source.readSnapshot().document, wiring.delayFixLog), parts, limit)),

    /** @purity non-pure */
    applyCommands: (request: WriteRequest): WriteOutcome => applyCommandsThrough(wiring, request),

    /** @purity non-pure */
    importDocument: (handedSource: ImportSource): Promise<ImportOutcome> => importHandedDocument(wiring, handedSource),

    /** @purity non-pure */
    requestOpenFile: (): ImportOutcome => askToOpenFileThrough(wiring),

    /** @purity non-pure */
    applyFixProposals: (expectedStamp: DocumentStamp, fixProposalKeys: readonly string[]): WriteOutcome =>
      applyFixProposalsThrough(wiring, expectedStamp, fixProposalKeys),

    /** @purity non-pure */
    undoEdit: (expectedStamp: DocumentStamp): WriteOutcome => historyStepThrough(wiring, source.readSnapshot(), 'RD-1', expectedStamp),

    /** @purity non-pure */
    redoEdit: (expectedStamp: DocumentStamp): WriteOutcome => historyStepThrough(wiring, source.readSnapshot(), 'RD-2', expectedStamp),

    /** @purity semi-pure-mutable */
    exportJson: (): ExportOutcome<string> => ({ isAccepted: true, value: jsonFromDocument(source.readSnapshot().documentAsWritten) }),

    /** @purity semi-pure-mutable */
    exportMspdi: (): ExportOutcome<string> => ({ isAccepted: true, value: mspdiOfSnapshot(source.readSnapshot()) }),

    /** @purity semi-pure-mutable */
    exportSvg: (): ExportOutcome<string> => exportSvgOf(source.readSnapshot()),

    /** @purity semi-pure-mutable */
    exportPng: (): Promise<ExportOutcome<Uint8Array>> => exportPngOf(wiring, source.readSnapshot()),

    /** @purity semi-pure-mutable */
    exportEmbeddedHtml: (): Promise<ExportOutcome<string>> => exportEmbeddedHtmlOf(wiring, source.readSnapshot()),

    /** @purity semi-pure-mutable */
    exportFixLogTsv: (): ExportOutcome<string> => fixLogTsvOf(source.readSnapshot().document, wiring.delayFixLog),

    /** @purity non-pure */
    focusTask: (taskUid: number): FocusOutcome => focusTaskThrough(wiring, source.readSnapshot(), taskUid),

    /** @purity non-pure */
    showOnlyTasks: (taskUids: readonly number[]): WriteOutcome => showOnlyTasksThrough(wiring, source.readSnapshot(), taskUids),

    /** @purity non-pure */
    runDelayDiagnosis: (): WriteOutcome => runDelayDiagnosisThrough(wiring),

    /** @purity non-pure */
    closeWindow: (tableWindow: TableWindowName): WriteOutcome => closeWindowThrough(wiring, tableWindow),

    /** @purity non-pure */
    closePropertiesPanel: (): WriteOutcome => closePropertiesPanelThrough(wiring),

    /** @purity non-pure */
    watchChanges: (receive: ChangeReceiver): WatchOutcome => watchChangesThrough(wiring, receive),
  }
}
