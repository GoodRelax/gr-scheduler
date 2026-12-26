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
  isRecommendedDelayFix,
  proposeDelayFixes,
  searchRowsOf,
  type ScheduleData,
} from '../../entity/document-model/schedule/schedule'
// Spec: AV-25 to AV-38
// Why: CR-919 section 7.3 names the files that export the delay diagnosis types table T-400 holds against.
import type {
  Bottleneck,
  DelayContribution,
  DelayFinding,
  DelayQuantities,
  DerivedParentTask,
  DiagnosisBlocker,
  EndTaskDelay,
  TaskDelay,
  TaskDiagnosisMark,
} from '../../entity/document-model/schedule/delay-diagnostics'
import type { DelayFixChoice, DelayFixLink, ManualEditTarget } from '../../entity/document-model/schedule/delay-fix-methods'
import type { FixLogRow, FixLogWriter, FixProposalRow } from '../../entity/document-model/schedule/delay-fixes'
import { selectionAnswerOf, type Selection } from './selection-answer'
import { searchAnswerOf, type CommentBoxSearchRow, type SearchRows, type TaskSearchRow } from './search-answer'
import {
  applyDocumentChange,
  replaceDocument,
  type ChangeAudience,
  type DocumentCommand,
  type DocumentHolder,
  type BatchRefusal,
  type ReplaceOutcome,
  type ReplacementCall,
  type WriteMoment,
} from '../../use-case/apply-document-change/apply-document-change'
import {
  searchJumpReachOf,
  searchJumpWrites,
  searchJumpCommands,
  settingsOf,
  shownTasksRevealWrites,
  tableWindowEditOf,
  TABLE_WINDOW_NAMES,
  tableWindowOf,
  commandRefusalOf,
  reasonOfInvariant,
  type CommandRefusal,
  type InvariantRefusal,
  type TableWindowName,
} from '../../use-case/edit-document/edit-document'
import * as NotifyChangeWatchers from '../../use-case/notify-change-watchers/notify-change-watchers'
import { delayDiagnosisOf } from '../../use-case/run-delay-diagnostics/run-delay-diagnostics'
import {
  planRefusalMessage,
  reasonOfPlanRefusal,
  reasonOfStepRefusal,
  stepRefusalWhat,
} from '../../use-case/operate-through-agent-api/operate-through-agent-api'
import * as DocumentCodec from '../document-codec/document-codec'
import { jsonFromDocument, mspdiFromDocument, type WrittenVersions } from '../document-codec/document-codec'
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
import { drawnTipLanePercentsOf } from '../../entity/layout-engine/schedule-geometry/schedule-geometry'
import type { AgentSnapshot, SnapshotSource } from './snapshot-source'

type CodecRefusalReason = Extract<DocumentCodec.JsonDecoding, { readonly ok: false }>['reason']

type ChangeNotice = NotifyChangeWatchers.ChangeNotice

type DocumentStamp = NonNullable<Document['documentStamp']>

type SearchTableWindow = NonNullable<NonNullable<NonNullable<Document['documentSettings']>['tableWindows']>['searchWindow']>

export type { TableWindowName }

export interface ShownTasksHolder {
  /** @purity semi-pure-mutable */
  readShownTasks(): DrawnTasks
  // Why: AM-16 touches no panel (SJ-9) but does SJ-0, which puts the target among the drawn tasks;
  // its view writes ride in the SJ-2 write, so the jump is one undo step.
  /** @purity semi-pure-mutable */
  jumpViewWrites(taskUid: number): readonly DocumentCommand[]
  /** @purity non-pure */
  holdJumpTarget(taskUid: number): void
}

export interface DelayFixLogSource {
  /** @purity semi-pure-mutable */
  readDelayFixLog(): readonly FixLogRow[]
  /** @purity non-pure */
  landDelayFixes?(rows: readonly FixProposalRow[], before: Document, after: Document, fixedBy: FixLogWriter): void
}

export type AskedSurface = 'U-61'

export interface HistoryStepper {
  /** @purity non-pure */
  undoStep(expectedStamp: DocumentStamp, writer: string): ReplaceOutcome
  /** @purity non-pure */
  redoStep(expectedStamp: DocumentStamp, writer: string): ReplaceOutcome
}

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
  readonly saveFolderPath?: string
  readonly converterUrl?: string
  readonly newestKnownGrsJsonVersion?: string
  readonly oldestReadableGrsJsonVersion?: string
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
  | 'grsJsonVersionTooNew'
  | 'grsJsonVersionTooOld'
  | 'documentInvalid'
  | 'pageNotConnected'
  | 'relayTimedOut'
  | 'browserNotOpened'
  | 'badFileName'
  | 'fileExists'
  | 'saveFolderUnavailable'
  | 'relayAgentApiVersionTooOld'
  | 'pageAgentApiVersionTooOld'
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
  | { readonly isAccepted: true; readonly exportedContent: TValue }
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
  | { readonly grsJsonText: string }

// Spec: AV-8
export interface DrawnTasks {
  readonly drawnTaskUids?: readonly number[]
  readonly filteringTableWindows: readonly TableWindowName[]
}

// Spec: AV-9
export interface DelayDiagnosisReport {
  readonly isDiagnosed: boolean
  readonly statusDate: string | null
  readonly findings: readonly DelayFinding[]
  readonly bottlenecks: readonly Bottleneck[]
  readonly endTaskDelays: readonly EndTaskDelay[]
  readonly diagnosisBlockers: readonly DiagnosisBlocker[]
  readonly unreliableCount: number
  readonly diagnosisMarks: readonly TaskDiagnosisMark[]
  readonly finishedDelayContributions: readonly DelayQuantities[]
  readonly derivedParentTasks: readonly DerivedParentTask[]
  readonly delays: readonly TaskDelay[]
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
  readonly columnKey: string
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
  readonly rowKey: number | string
  readonly cells: readonly TableCell[]
}

// Spec: AV-20
export interface TableCell {
  readonly columnKey: string
  readonly text: string
}

// Spec: AV-21
export interface SavedFile {
  readonly isAccepted: true
  readonly savedFilePath: string
  readonly savedFileBytes: number
  readonly backupFilePath: string | null
}

// Spec: AV-23
export interface PageConnection {
  readonly pageUrl: string
  readonly isPageConnected: boolean
  readonly isRelayUpdateRecommended: boolean
  readonly isPageUpdateRecommended: boolean
  readonly connectionRefusalReason?: 'relayAgentApiVersionTooOld' | 'pageAgentApiVersionTooOld'
}

// Spec: AV-24
export type PageOpeningOutcome =
  | {
      readonly isAccepted: true
      readonly pageUrl: string
      readonly isPageConnected: boolean
      readonly isRelayUpdateRecommended: boolean
      readonly isPageUpdateRecommended: boolean
      readonly connectionRefusalReason?: 'relayAgentApiVersionTooOld' | 'pageAgentApiVersionTooOld'
    }
  | { readonly isAccepted: false; readonly refusal: Refusal }

// Spec: AV-42
export type DocumentPartName =
  | 'documentSettings'
  | 'changeLogEntries'
  | 'sourceFormat'
  | 'importedTopTaskOutlineLevel'
  | 'mspdiImportCount'
  | 'lastMspdiImport'
  | 'highestIssuedUid'
  | 'calendars'
  | 'passthroughCalendars'
  | 'tasks'
  | 'passthroughTasks'
  | 'resources'
  | 'passthroughResources'
  | 'assignments'
  | 'passthroughAssignments'
  | 'taskGroups'
  | 'baselineTasks'
  | 'highlightBoxes'
  | 'commentBoxes'

// Spec: AV-43
export type DelayDiagnosisPartName =
  | 'findings'
  | 'bottlenecks'
  | 'endTaskDelays'
  | 'diagnosisBlockers'
  | 'diagnosisMarks'
  | 'finishedDelayContributions'
  | 'derivedParentTasks'
  | 'delays'
  | 'fixProposals'
  | 'fixLog'

// Spec: T-107
export interface AgentApi {
  readonly pageAgentApiVersion: string
  readonly newestKnownGrsJsonVersion: string

  /** @purity semi-pure-mutable */
  readDocument(includesPassthrough: boolean, taskUids: readonly number[], parts: readonly DocumentPartName[]): ScheduleDocument
  /** @purity semi-pure-mutable */
  readStamp(): DocumentStamp
  /** @purity semi-pure-mutable */
  readSelection(): Selection
  /** @purity semi-pure-mutable */
  readSearchRows(word: string, followsScreenFiltersAndSort: boolean, offset: number, limit: number): SearchWindowPage
  /** @purity semi-pure-mutable */
  readTableRows(table: 'delayDiagnosisReport' | 'resourceList' | 'fixProposals' | 'fixLog', word: string, followsScreenFiltersAndSort: boolean, offset: number, limit: number): TableRowsOutcome
  /** @purity semi-pure-mutable */
  readDrawnTasks(): DrawnTasks
  /** @purity semi-pure-mutable */
  readDelayDiagnosis(parts: readonly DelayDiagnosisPartName[], limit: number): DelayDiagnosisReport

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

// Spec: AV-14, AV-22, AV-25, AV-26, AV-27, AV-28, AV-29, AV-30, AV-31, AV-32, AV-33, AV-34, AV-35, AV-36, AV-37, AV-38, AV-39, AV-40, AV-41
// Why: declared by their own components; their field names are held against table T-400 here.
type SameFieldNames<TValue, TNames extends PropertyKey> = [keyof TValue] extends [TNames]
  ? ([TNames] extends [keyof TValue] ? true : false)
  : false
const ELSEWHERE_DECLARED_FIELDS_MATCH: [
  SameFieldNames<ChangeNotice, 'watcher' | 'stamp'>,
  SameFieldNames<CommandRefusal, 'commandIndex' | 'commandType' | 'jsonPointer' | 'reason' | 'message' | 'min' | 'max'>,
  SameFieldNames<DelayFinding, 'findingReason' | 'findingType' | 'fixStageIndex' | 'taskUid' | 'taskName' | 'values' | 'suggestedActualFinish'>,
  SameFieldNames<DelayQuantities, 'taskUid' | 'taskName' | 'dependencyDelayMinutes' | 'internalDelayMinutes' | 'delayContributionMinutes' | 'reachedEndTaskCount'>,
  SameFieldNames<Bottleneck, 'taskUid' | 'taskName' | 'dependencyDelayMinutes' | 'internalDelayMinutes' | 'delayContributionMinutes' | 'reachedEndTaskCount' | 'bottleneckAncestorTaskUids'>,
  SameFieldNames<EndTaskDelay, 'taskUid' | 'taskName' | 'endTaskDelayMinutes' | 'delayContributions'>,
  SameFieldNames<DelayContribution, 'taskUid' | 'delayContributionMinutes'>,
  SameFieldNames<DiagnosisBlocker, 'causeType' | 'causeTaskUid' | 'stoppedTaskCount' | 'stoppedTaskUids'>,
  SameFieldNames<TaskDiagnosisMark, 'taskUid' | 'diagnosisMark'>,
  SameFieldNames<DerivedParentTask, 'taskUid' | 'parentTaskUid'>,
  SameFieldNames<TaskDelay, 'taskUid' | 'progressStatus' | 'delayWorkingDays'>,
  SameFieldNames<FixProposalRow, 'key' | 'findingReason' | 'taskUid' | 'taskName' | 'propertyField' | 'before' | 'after' | 'fixType' | 'choices' | 'chosenChoiceKey' | 'suggestedDay' | 'isChecked' | 'isCheckable' | 'causedBy' | 'refusalReason' | 'manualEditTarget' | 'relatedTaskUids' | 'fixStageIndex' | 'parentTaskDepth' | 'applyIndex' | 'commands'>,
  SameFieldNames<FixLogRow, 'findingReason' | 'taskUid' | 'taskName' | 'propertyField' | 'before' | 'after' | 'fixedDateTime' | 'fixedBy' | 'applyIndex' | 'isCascade'>,
  SameFieldNames<ManualEditTarget, 'taskUid' | 'propertyField'>,
  SameFieldNames<DelayFixChoice, 'key' | 'word' | 'predecessorUid' | 'successorUid' | 'dateTime' | 'taskGroupName' | 'after' | 'commands'>,
  SameFieldNames<DelayFixLink, 'predecessorUid' | 'successorUid' | 'linkType' | 'linkLag'>,
  SameFieldNames<Selection, 'selectedItems' | 'isInSelectionOrder'>,
  SameFieldNames<TaskSearchRow, 'taskUid' | 'taskName' | 'resourceNames' | 'start' | 'finish' | 'percentComplete' | 'actualStart' | 'actualFinish' | 'progressStatus' | 'progressStatusMark' | 'milestone' | 'taskGroupPath' | 'taskGroupId'>,
  SameFieldNames<CommentBoxSearchRow, 'commentBoxId' | 'text' | 'taskGroupName' | 'leaderTargetDay' | 'taskGroupId'>,
] = [true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true]
void ELSEWHERE_DECLARED_FIELDS_MATCH

// Spec: AM-1, AG-1
const AGENT_API_VERSION = '2.0.0'
// </generated>

export interface AgentApiWiring {
  readonly source: SnapshotSource
  readonly holder: DocumentHolder
  readonly audience: ChangeAudience
  readonly changeWatchers: NotifyChangeWatchers.ChangeWatchers
  // Trap: required but possibly undefined, never optional (so too appShell and takeInDocument): an optional member lets a wiring forget it silently.
  readonly rasterizer: ImageExporter.Rasterizer | undefined
  readonly appShell: DocumentCodec.AppShellSource | undefined
  readonly takeInDocument:
    | ((incoming: Document, reading: HandedFormatReading, onAsked: (asked: AskedSurface) => void) => Promise<ImportLanding>)
    | undefined
  readonly shownTasks: ShownTasksHolder | undefined
  readonly readNewTaskGroupId: () => string
  // Why: optional, unlike its siblings: the log is a screen value of the report window, and a page with no window has written none, so an absent source reads as an empty log.
  readonly delayFixLog?: DelayFixLogSource | undefined
  // Why: optional: absent, the holder is stepped through the same use case; the shell's steps also land the screen (FR-100).
  readonly historySteps?: HistoryStepper | undefined
  readonly askToOpenFile?: (() => void) | undefined
  readonly converterUrl?: string | undefined
  readonly pageFitWrites?: (() => readonly DocumentCommand[] | null) | undefined
  // Spec: CM-117, CM-118, CM-119, ZE-12
  // Why: null when the page has not drawn its screen yet (notDrawnYet).
  readonly pageVerticalZoomWrites?: ((command: VerticalZoomCommand) => readonly DocumentCommand[] | null) | undefined
  readonly runDelayDiagnostics?: (() => void) | undefined
  // Spec: AM-33, AM-35
  readonly closeWindow?: ((tableWindow: TableWindowName) => void) | undefined
  readonly closePropertiesPanel?: (() => void) | undefined
  // Trap: must differ from the person's writer name, or AG-6 takes the person's edits for this API's own.
  readonly writerName: string
  readonly schemaVersion: string
  // Why: the version of the build that writes a file (AT-171); a page without one writes none.
  readonly buildVersion?: string | null
}

// Spec: DR-4, AT-171
/** @purity pure */
function writtenVersionsOf(wiring: Pick<AgentApiWiring, 'schemaVersion' | 'buildVersion'>): WrittenVersions {
  const { schemaVersion, buildVersion } = wiring
  return typeof buildVersion === 'string' ? { grsJsonVersion: schemaVersion, writerBuiltAt: buildVersion } : { grsJsonVersion: schemaVersion }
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

const KEPT_DOCUMENT_PARTS: ReadonlySet<string> = new Set([
  '$schema', 'grsJsonVersion', 'writerBuiltAt', 'documentStamp', 'project', 'scheduleDataTimeZone',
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

// Spec: AV-43, AM-19
const KEPT_DIAGNOSIS_PARTS: ReadonlySet<string> = new Set(['isDiagnosed', 'statusDate', 'unreliableCount'])

/** @purity pure */
function diagnosticsPartsOf(diagnostics: DelayDiagnosisReport, parts: unknown, limit: unknown): DelayDiagnosisReport {
  const named = namesOf(parts)
  const kept = named.length === 0 ? diagnostics : keptPartsOf(diagnostics, named, KEPT_DIAGNOSIS_PARTS)
  if (typeof limit !== 'number' || !(limit > 0)) return kept
  return Object.fromEntries(Object.entries(kept).map(([key, value]) => [key, Array.isArray(value) ? value.slice(0, limit) : value])) as DelayDiagnosisReport
}

/** @purity pure */
function documentAsRead(document: Document, includesPassthrough: unknown, taskUids: unknown): Document {
  const isNarrowed = Array.isArray(taskUids) && taskUids.length > 0
  const narrowed = isNarrowed ? { ...document, scheduleData: scheduleOfTasks(document.scheduleData, taskUids as readonly number[]) } : document
  return frozenCopy(narrowed, includesPassthrough === true ? NO_DROPPED_KEYS : PASSTHROUGH_KEYS)
}

type ColumnHeading = ReturnType<typeof taskSearchColumnHeadings>[number]

// Spec: AV-17, AV-20, JDG-3285, T-331, T-347, T-371, T-374
// Why: the screen and the stored views keep the row ids; the Agent API answers the name GRS JSON stores the column by
// (search-table-filters.ts STORED_COLUMN_OF_ROW), the check columns isChecked, and the fix tables the field names of
// AV-34 and AV-35 (CR-919 section 5).
const COLUMN_KEY_OF_ROW: Readonly<Record<string, string>> = {
  'SQ-1': 'taskName', 'SQ-2': 'resourceNames', 'SQ-3': 'start', 'SQ-4': 'finish', 'SQ-5': 'progressStatus',
  'SQ-6': 'taskGroupPath', 'SQ-7': 'text', 'SQ-8': 'taskGroupName', 'SQ-9': 'leaderTargetDay', 'SQ-10': 'isChecked',
  'SQ-11': 'percentComplete', 'SQ-12': 'actualStart', 'SQ-13': 'actualFinish', 'SQ-14': 'taskType',
  'DT-1': 'diagnosisStatus', 'DT-2': 'resourceNames', 'DT-3': 'percentComplete', 'DT-4': 'taskName',
  'DT-5': 'planDates', 'DT-6': 'actualDates', 'DT-7': 'diagnosisReason', 'DT-8': 'isChecked', 'DT-9': 'taskType',
  'DT-10': 'estimatedFinish',
  'RQ-1': 'isChecked', 'RQ-2': 'resourceName', 'RQ-3': 'resourceSelectionStatus', 'RQ-4': 'assignedTaskCount',
  'RQ-5': 'assignedTaskNames',
  'FM-1': 'isChecked', 'FM-2': 'fixedDateTime', 'FM-3': 'fixType', 'FM-4': 'findingReason', 'FM-5': 'taskName',
  'FM-6': 'propertyField', 'FM-7': 'before', 'FM-8': 'after', 'FM-9': 'taskType', 'FM-10': 'fixedBy',
}

// Trap: a column with no name here would hand the AI a row id; the contract test holds every heading against this table.
/** @purity pure */
export function agentColumnKeyOf(column: string): string {
  return COLUMN_KEY_OF_ROW[column] ?? column
}

/** @purity pure */
function agentColumnOf(heading: ColumnHeading): TableColumn {
  return { columnKey: agentColumnKeyOf(heading.column), ja: heading.ja, en: heading.en, valueType: heading.isDate ? 'date' : 'text' }
}

const SEARCH_PAGE_LIMIT = 100
const SEARCH_TABLE_COLUMNS: readonly TableColumn[] = taskSearchColumnHeadings().map(agentColumnOf)

/** @purity pure */
function wholeNumberOr(given: unknown, fallback: number): number {
  return typeof given === 'number' && Number.isFinite(given) ? Math.max(0, Math.floor(given)) : fallback
}

/** @purity pure */
function pageBoundsOf(offset: unknown, limit: unknown): { readonly start: number; readonly end: number } {
  const start = wholeNumberOr(offset, 0)
  const count = Math.min(SEARCH_PAGE_LIMIT, Math.max(1, wholeNumberOr(limit, SEARCH_PAGE_LIMIT)))
  return { start, end: start + count }
}

/** @purity pure */
function searchPageOf(document: Document, word: string, followsScreenFiltersAndSort: unknown, offset: unknown, limit: unknown): SearchWindowPage {
  const heldRows = searchRowsOf(document.scheduleData, typeof word === 'string' ? word : '')
  const held = document.documentSettings?.tableWindows?.searchWindow
  const isAsShown = followsScreenFiltersAndSort !== false && held !== undefined
  const found = searchAnswerOf(heldRows)
  const rows = isAsShown ? searchAnswerOf(filteredSearchRows(heldRows, held)) : found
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
  return { columnKey: agentColumnKeyOf(heading.column), ja: heading.ja, en: heading.en, valueType: 'text' }
}

// Spec: AV-19, AV-20
/** @purity pure */
function agentRowOf(row: { readonly key: number | string; readonly cells: readonly { readonly column: string; readonly text: string }[] }): TableRow {
  return { rowKey: row.key, cells: row.cells.map((cell) => ({ columnKey: agentColumnKeyOf(cell.column), text: cell.text })) }
}

// Why: the Agent API reads no screen value: not the screen language (S-99), nor the choice of resources (RO-3).
const TABLE_CELL_LANGUAGE = 'en'
const NO_CHOSEN_RESOURCES: readonly number[] = []

/** @purity pure */
function isAgentTable(table: unknown): table is AgentTable {
  return typeof table === 'string' && Object.prototype.hasOwnProperty.call(TABLE_COLUMNS, table)
}

/** @purity semi-pure-mutable */
function tableRowsListedOf(document: Document, table: AgentTable, word: string, isAsShown: boolean, log: DelayFixLogSource | undefined): readonly TableRow[] {
  return screenTableRowsOf(document, table, word, isAsShown, log).map(agentRowOf)
}

/** @purity semi-pure-mutable */
function screenTableRowsOf(document: Document, table: AgentTable, word: string, isAsShown: boolean, log: DelayFixLogSource | undefined) {
  const look = { word, isAsShown, language: TABLE_CELL_LANGUAGE } as const
  const { scheduleData } = document
  const documentSettings = settingsOf(document)
  if (table === 'resourceList') return resourceListTableRows(scheduleData, documentSettings, NO_CHOSEN_RESOURCES, look)
  const report = delayDiagnosisOf(document)
  if (table === 'delayDiagnosisReport') return delayReportTableRows(report, scheduleData, documentSettings, look)
  const { fixProposals, fixLog } = delayDiagnosisWithFixes(document, log)
  const fixTable = table === 'fixLog' ? 'log' : 'proposals'
  return delayFixTableRows(fixTable, { proposals: fixProposals, log: fixLog }, { scheduleData, documentSettings }, report, look)
}

/** @purity semi-pure-mutable */
function tableRowsPageOf(document: Document, table: AgentTable, look: { readonly word: unknown; readonly followsScreenFiltersAndSort: unknown; readonly log: DelayFixLogSource | undefined }, offset: unknown, limit: unknown): TableRowsOutcome {
  const rows = tableRowsListedOf(document, table, typeof look.word === 'string' ? look.word : '', look.followsScreenFiltersAndSort !== false, look.log)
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

// Spec: AV-3, S-638, RS-91, RS-64, FR-360, IMPS-1012
// Why: too old adds the oldest readable version and the converter's place; too new adds the newest known one.
/** @purity pure */
function withVersionValues(refusal: Refusal, faults: readonly DocumentCodec.JsonFault[], wiring: Pick<AgentApiWiring, 'converterUrl' | 'schemaVersion'>): Refusal {
  const oldest = DocumentCodec.oldestReadableGrsJsonVersionOf(wiring.schemaVersion)
  const documentFaults = faults.map((one) => ({ jsonPointer: one.at, reason: refusal.reason, message: one.what }))
  if (refusal.reason === 'grsJsonVersionTooOld') return { ...refusal, ...(oldest === null ? {} : { oldestReadableGrsJsonVersion: oldest }), ...(wiring.converterUrl === undefined ? {} : { converterUrl: wiring.converterUrl }) }
  return refusal.reason === 'grsJsonVersionTooNew' ? { ...refusal, newestKnownGrsJsonVersion: wiring.schemaVersion, ...(documentFaults.length === 0 ? {} : { documentFaults }) } : refusal
}

/** @purity pure */
function notImplemented(member: keyof AgentApi, snapshot: AgentSnapshot, missing: string): Refusal {
  return agentRefusal(member, 'notImplemented', snapshot, `not built yet: ${missing}`, [])
}

const NO_SHOWN_TASKS: DrawnTasks = { filteringTableWindows: [] }

// Spec: AM-19, DX-11, DX-12, FR-155
// Why: the proposals with no row checked or chosen by a person: AM-19 reads no screen value but the log.
/** @purity semi-pure-mutable */
function delayDiagnosisWithFixes(document: Document, log: DelayFixLogSource | undefined): DelayDiagnosisReport {
  const report = delayDiagnosisOf(document)
  const fixProposals = delayFixProposalRows(proposeDelayFixes(document, report, []), document.scheduleData)
  return { ...report, fixProposals, fixLog: log?.readDelayFixLog() ?? [] }
}

// Spec: AM-19, DT-10
// Why: the screen's report carries the DT-10 estimates beside its type; the Agent API answers the fields its type
// declares (CR-856 decision 7), so they are dropped here by their key. The Fix Log rows keep fixedBy (JDG-4245).
/** @purity pure */
function answeredDiagnosisOf(diagnosis: DelayDiagnosisReport): DelayDiagnosisReport {
  const { estimatedFinishes: _estimates, ...answered } = diagnosis as DelayDiagnosisReport & { readonly estimatedFinishes?: unknown }
  return answered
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

  const hasRoom = hasRoomBelowPinsIn(frame.layout, frame.regions.taskGroupLanes, task.grs.taskGroupId)
  const target = { kind: 'task', taskUid } as const
  const plan = searchJumpWrites(snapshot.document, target, hasRoom, searchJumpReachOf(frame.layout, frame.geometry, frame.regions.taskGroupLanes, target))
  const commands = [...(wiring.shownTasks?.jumpViewWrites(taskUid) ?? []), ...searchJumpCommands(plan, frame.unstoredZoom ?? null)]
  // Why: WS-1 gets the stamp just read: the caller named a task, not a document it read, so a concurrent edit does not refuse it.
  const written = writeThroughTheOnePath(wiring, snapshot, 'focusTask', stampOf(snapshot.document), commands)
  if (!written.isAccepted) return written
  wiring.shownTasks?.holdJumpTarget(taskUid)
  const { createdUids: _none, ...accepted } = written
  return { ...accepted, isScrolled: !plan.isBlockedByPinnedTaskGroups }
}

interface HandedFormatReading {
  readonly isNewerFormat: boolean
  readonly recountedCount: number
}

type HandedReading =
  | {
      readonly ok: true
      readonly document: Document
      readonly isNewerFormat: boolean
      readonly recountedCount: number
    }
  | { readonly ok: false; readonly reason: RefusalReason; readonly what: string; readonly faults: readonly DocumentCodec.JsonFault[] }

type HandedText =
  | { readonly ok: true; readonly json: string }
  | { readonly ok: false; readonly what: string }

const NONE_OF_THE_SHAPES =
  'importDocument takes the document, { document } or { grsJsonText }; none of the three was given'

// Spec: FR-360, IMPS-2019
// Why: every shape is decoded by the codec, so { document } and the bare document refuse
// exactly what { grsJsonText } refuses, with the codec's reason (DFC-911); a repair is never taken.
/** @purity pure */
function handedDocument(
  handed: ImportSource,
  greatestKnownSchemaVersion: string,
): HandedReading {
  const given = textOfHanded(handed)
  if (!given.ok) return { ok: false, reason: 'malformedRequest', what: given.what, faults: [] }
  const read = DocumentCodec.documentFromJson(given.json, greatestKnownSchemaVersion)
  if (read.ok) {
    const isNewerFormat = read.formatVersion === 'newerThanKnown'
    return {
      ok: true,
      document: read.document,
      isNewerFormat,
      recountedCount: read.recountedCount,
    }
  }
  const faults = read.faults.map((one) => `${one.at} ${one.what}`).join('; ') || `grsJsonVersion has a greater major than ${greatestKnownSchemaVersion}, the newest version this GRS knows`
  const what = `the codec refused it (${REASON_OF_CODEC_REFUSAL[read.reason]}): ${faults}`
  return { ok: false, reason: REASON_OF_CODEC_REFUSAL[read.reason], what, faults: read.faults }
}

const REASON_OF_CODEC_REFUSAL: Readonly<Record<CodecRefusalReason, RefusalReason>> = {
  'RS-25': 'schemaViolation',
  'RS-64': 'grsJsonVersionTooNew',
  'RS-91': 'grsJsonVersionTooOld',
}

/** @purity pure */
function textOfHanded(handed: ImportSource): HandedText {
  if (handed === null || typeof handed !== 'object') return { ok: false, what: NONE_OF_THE_SHAPES }
  const bag = handed as Record<string, unknown>
  if (typeof bag['grsJsonText'] === 'string') return { ok: true, json: bag['grsJsonText'] }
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

// Spec: CM-72, CM-102
// Why: the reset of the show modes is a part of the fit only, so the AI holds no power a person lacks (JDG-3691).
/** @purity pure */
function isPageFitPart(command: unknown): boolean {
  return typeof command === 'object' && command !== null && (command as { readonly type?: unknown }).type === 'setTaskGroupShowModesToAutomaticExceptHidden'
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
    if (isPageFitPart(command)) return `command ${index} (${commandTypeText(command)}) is a part of zoomToFit and is not taken alone; send zoomToFit`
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

// Why: the batch the caller sent and, for each planned command, its place in it: withPageExpansions expands zoomToFit
// and the vertical zoom, and AV-22 names the command the caller sent (its index and type), not a part of the expansion.
interface PlannedBatch {
  readonly sent: readonly DocumentCommand[]
  readonly planned: readonly DocumentCommand[]
  readonly sentIndexOfPlanned: readonly number[]
}

/** @purity pure */
function plannedAsSent(commands: readonly DocumentCommand[]): PlannedBatch {
  return { sent: commands, planned: commands, sentIndexOfPlanned: commands.map((_command, at) => at) }
}

type VerticalZoomCommand = Extract<DocumentCommand, { readonly type: 'verticalZoomIn' | 'verticalZoomOut' | 'verticalZoomTo' }>

/** @purity pure */
function isVerticalZoomCommand(command: DocumentCommand): command is VerticalZoomCommand {
  return command.type === 'verticalZoomIn' || command.type === 'verticalZoomOut' || command.type === 'verticalZoomTo'
}

type ExpandedBatch = { readonly ok: true; readonly batch: PlannedBatch } | { readonly ok: false; readonly undrawnIndex: number }

// Spec: CM-102, FR-055, CM-117, CM-118, CM-119, ZE-12
// Why: every expansion is counted from the screen drawn before the batch, so two vertical zooms move as one and the
// later one's ratio and depth stand; a command that changes nothing (ZE-11) plans nothing.
/** @purity semi-pure-mutable */
function withPageExpansions(wiring: AgentApiWiring, commands: readonly DocumentCommand[]): ExpandedBatch {
  if (!commands.some((command) => command.type === 'zoomToFit' || isVerticalZoomCommand(command))) return { ok: true, batch: plannedAsSent(commands) }
  const fit = commands.some((command) => command.type === 'zoomToFit') ? (wiring.pageFitWrites?.() ?? null) : null
  const planned: DocumentCommand[] = []
  const sentIndexOfPlanned: number[] = []
  for (const [at, command] of commands.entries()) {
    const parts = isVerticalZoomCommand(command) ? (wiring.pageVerticalZoomWrites?.(command) ?? null) : command.type === 'zoomToFit' ? (fit ?? [command]) : [command]
    if (parts === null) return { ok: false, undrawnIndex: at }
    for (const part of parts) {
      planned.push(part)
      sentIndexOfPlanned.push(at)
    }
  }
  return { ok: true, batch: { sent: commands, planned, sentIndexOfPlanned } }
}

// Spec: ZE-12, AV-22
/** @purity pure */
function undrawnVerticalZoomRefusal(snapshot: AgentSnapshot, commands: readonly DocumentCommand[], at: number): Refusal {
  const commandType = commands[at]?.type ?? ''
  const message = 'the page has not drawn its screen yet, so it cannot count the vertical zoom'
  return agentRefusal('applyCommands', 'notDrawnYet', snapshot, message, [{ commandIndex: at, commandType, reason: 'notDrawnYet', message }])
}

// Spec: AV-22, AG-3
/** @purity pure */
function commandRefusalsOf(refusals: readonly BatchRefusal[], batch: PlannedBatch): readonly CommandRefusal[] {
  return refusals.map(/** @purity pure */ (refusal) => {
    const sentIndex = batch.sentIndexOfPlanned[refusal.commandIndex] ?? refusal.commandIndex
    return commandRefusalOf(refusal, sentIndex, batch.sent[sentIndex]?.type ?? refusal.command ?? '')
  })
}

// Spec: AG-5
/** @purity non-pure */
function writeThroughTheOnePath(
  wiring: AgentApiWiring,
  snapshot: AgentSnapshot,
  member: keyof AgentApi,
  expectedStamp: DocumentStamp,
  commands: readonly DocumentCommand[],
  batch: PlannedBatch = plannedAsSent(commands),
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
        planRefusalMessage(refusal),
        refusal.step === 'WS-3' ? commandRefusalsOf(refusal.refusals, batch) : [],
      ),
    }
  }

  return {
    isAccepted: true,
    stamp: stampHandedOut(stampOf(outcome.document), snapshot),
    isScheduleDataUpdated: outcome.isScheduleDataUpdated,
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
    isGestureInFlight: snapshot.isGestureInFlight,
    isEditingInPlace: snapshot.isEditingInPlace,
    isQuestionAsked: snapshot.isQuestionAsked,
    isDeliveringNotices: snapshot.isDeliveringNotices,
  }
}

/** @purity non-pure */
function historyStepsOnHolder(wiring: AgentApiWiring): HistoryStepper {
  /** @purity non-pure */
  const replaceAt = (call: ReplacementCall, expectedStamp: DocumentStamp): ReplaceOutcome => {
    const snapshot = wiring.source.readSnapshot()
    return replaceDocument({ expectedStamp, moment: writeMomentOf(snapshot), call, defaultTaskGroupName: snapshot.defaultTaskGroupName, newTaskGroupId: wiring.readNewTaskGroupId() }, wiring.holder, wiring.audience)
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
  return { isAccepted: true, stamp: stampHandedOut(stampOf(outcome.document), snapshot), isScheduleDataUpdated: outcome.isScheduleDataUpdated, createdUids: [] }
}

// Spec: IMPS-833
// Why: the page draws the picture an agent's delete lands on, so a freed tip stays where the person sees it (JDG-4124).
/** @purity pure */
function drawnTipsOf(snapshot: AgentSnapshot): Pick<Parameters<typeof applyDocumentChange>[0], 'drawnTipLanePercents'> {
  const frame = snapshot.frame
  if (frame === null) return {}
  return { drawnTipLanePercents: drawnTipLanePercentsOf(snapshot.document.scheduleData, frame.layout, frame.geometry.commentBoxes) }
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
      newTaskGroupId: wiring.readNewTaskGroupId(),
      editedBy: wiring.writerName,
      updatedAt: snapshot.readAt,
      ...drawnTipsOf(snapshot),
    },
    wiring.holder,
    wiring.audience,
  )
}

/** @purity pure */
function mspdiOfSnapshot(snapshot: AgentSnapshot): string {
  return mspdiFromDocument(snapshot.document, snapshot.localReadAt).text
}

/** @purity pure */
function documentFaultOf(refusal: InvariantRefusal): NonNullable<Refusal['documentFaults']>[number] {
  return { jsonPointer: refusal.at, reason: reasonOfInvariant(refusal.rule), message: refusal.what }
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
  if (!incoming.ok) return { isAccepted: false, refusal: withVersionValues(agentRefusal('importDocument', incoming.reason, snapshot, incoming.what, []), incoming.faults, wiring) }
  let answerAsked: (outcome: ImportOutcome) => void = () => undefined
  const asked = new Promise<ImportOutcome>(/** @purity non-pure */ (resolve) => {
    answerAsked = resolve
  })
  const onAsked = (surface: AskedSurface): void =>
    answerAsked({ isAccepted: true, pendingQuestion: surface, stamp: frozenCopy(stampOf(source.readSnapshot().documentAsWritten)) })
  // Trap: a person answers U-61 during this await; take a fresh snapshot after it.
  const settled = road(incoming.document, incoming, onAsked).then((landing) =>
    importLandingOutcome(landing, source.readSnapshot()))
  return Promise.race([asked, settled])
}

// Spec: AV-15, QN-17
// Why: the answer names the question by its unchanging English name, never a row id (JDG-3285); the glossary
// files QN-17 under this name.
const OPEN_FILE_QUESTION = 'aiOpenFileQuestion'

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

// Spec: IMPS-557, IMPS-558, IMPS-559
/** @purity non-pure */
function runDelayDiagnosisThrough(wiring: AgentApiWiring): WriteOutcome {
  return screenActionThrough(wiring, 'runDelayDiagnosis', wiring.runDelayDiagnostics, 'the wiring carries no Delay Diagnosis window')
}

const CLOSABLE_TABLE_WINDOWS: readonly unknown[] = TABLE_WINDOW_NAMES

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

// Spec: IMPS-659
// Why: the rows are rebuilt from the document as readDelayDiagnostics lists them, so a key the caller read names the same row.
/** @purity pure */
function issuedFixRowsOf(document: Document, fixKeys: readonly string[]): { rows: readonly FixProposalRow[]; unknown: readonly string[] } {
  const report = delayDiagnosisOf(document)
  const proposed = proposeDelayFixes(document, report, [])
  const known = new Set(proposed.map((row) => row.key))
  const picked = fixKeys.length > 0 ? fixKeys.filter((key) => known.has(key)) : proposed.filter(isRecommendedDelayFix).map((row) => row.key)
  const checks = picked.map((key) => ({ key, checked: true, choice: null, date: null }))
  const rows = proposeDelayFixes(document, report, checks).filter((row) => row.isChecked && row.isCheckable)
  return { rows, unknown: fixKeys.filter((key) => !known.has(key)) }
}

// Spec: FM-10
// Why: the same split and the same name as the stamp's lastEditedBy: an AI's bundle is written by this wiring's writer name.
/** @purity pure */
function agentFixWriterOf(wiring: AgentApiWiring): FixLogWriter {
  return { type: 'agent', name: wiring.writerName }
}

// Spec: AM-32, FR-155, UN-21, AG-10, IMPS-651, IMPS-659, IMPS-660, FM-10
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
  if (outcome.isAccepted) wiring.delayFixLog?.landDelayFixes?.(rows, before, wiring.holder.read().document, agentFixWriterOf(wiring))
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
  return { isAccepted: true, exportedContent: picture.svg }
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
  return { isAccepted: true, exportedContent: painted.png.pngBytes }
}

/** @purity non-pure */
async function exportEmbeddedHtmlOf(wiring: AgentApiWiring, snapshot: AgentSnapshot): Promise<ExportOutcome<string>> {
  const seam = wiring.appShell
  if (seam === undefined) {
    return { isAccepted: false, refusal: notImplemented('exportEmbeddedHtml', snapshot, 'the wiring carries no AppShellSource') }
  }
  const made = await DocumentCodec.exportEmbeddedHtml(seam, snapshot.documentAsWritten, writtenVersionsOf(wiring))
  if (!made.ok) {
    const message = `could not assemble it (${made.fault.reason}): ${made.fault.what}`
    return { isAccepted: false, refusal: agentRefusal('exportEmbeddedHtml', 'embeddedHtmlFailed', snapshot, message, []) }
  }
  return { isAccepted: true, exportedContent: made.html }
}

/** @purity semi-pure-mutable */
function fixLogTsvOf(document: Document, log: DelayFixLogSource | undefined): ExportOutcome<string> {
  const { fixProposals, fixLog } = delayDiagnosisWithFixes(document, log)
  const report = delayDiagnosisOf(document)
  const tables = { proposals: fixProposals, log: fixLog }
  const exportedContent = delayFixLogTsvWhole(tables, { scheduleData: document.scheduleData, documentSettings: settingsOf(document) }, report, TABLE_CELL_LANGUAGE)
  return { isAccepted: true, exportedContent }
}

/** @purity semi-pure-mutable */
function tableRowsOf(wiring: AgentApiWiring, table: AgentTable, look: { readonly word: string; readonly followsScreenFiltersAndSort: boolean }, offset: number, limit: number): TableRowsOutcome {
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
  const expanded = withPageExpansions(wiring, request.commands)
  if (!expanded.ok) return { isAccepted: false, refusal: undrawnVerticalZoomRefusal(snapshot, request.commands, expanded.undrawnIndex) }
  const { batch } = expanded
  return writeThroughTheOnePath(wiring, snapshot, 'applyCommands', request.expectedStamp, batch.planned, batch)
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
/** @purity pure */
function readingMembersOf(wiring: AgentApiWiring, source: SnapshotSource): Pick<AgentApi, Extract<keyof AgentApi, `read${string}`>> {
  return {
    /** @purity semi-pure-mutable */
    readDocument: (includesPassthrough: boolean, taskUids: readonly number[], parts: readonly string[]): ScheduleDocument =>
      documentPartsOf(documentAsRead(source.readSnapshot().documentAsWritten, includesPassthrough, taskUids), parts),
    /** @purity semi-pure-mutable */
    readStamp: (): DocumentStamp => frozenCopy(stampOf(source.readSnapshot().documentAsWritten)),
    /** @purity semi-pure-mutable */
    readSelection: (): Selection => frozenCopy(selectionAnswerOf(source.readSnapshot().selection)),
    // Spec: AM-25, AM-19
    // Why: no delay diagnosis here, so late is only a planned day past the status date (T-021b) and
    // (?), the bottleneck and (!!) never show; the precise analysis is readDelayDiagnosis'.
    /** @purity semi-pure-mutable */
    readSearchRows: (word: string, followsScreenFiltersAndSort: boolean, offset: number, limit: number): SearchWindowPage =>
      frozenCopy(searchPageOf(source.readSnapshot().document, word, followsScreenFiltersAndSort, offset, limit)),
    /** @purity semi-pure-mutable */
    readTableRows: (table: AgentTable, word: string, followsScreenFiltersAndSort: boolean, offset: number, limit: number): TableRowsOutcome =>
      tableRowsOf(wiring, table, { word, followsScreenFiltersAndSort }, offset, limit),
    /** @purity semi-pure-mutable */
    readDrawnTasks: (): DrawnTasks => frozenCopy(wiring.shownTasks?.readShownTasks() ?? NO_SHOWN_TASKS),
    // Spec: AM-19, FR-134, AG-4
    // Why: diagnosed afresh, never the shell's held report: AM-19 writes no screen value, so it
    // answers whether or not S-445 is on.
    /** @purity semi-pure-mutable */
    readDelayDiagnosis: (parts: readonly string[], limit: number): DelayDiagnosisReport =>
      frozenCopy(diagnosticsPartsOf(answeredDiagnosisOf(delayDiagnosisWithFixes(source.readSnapshot().document, wiring.delayFixLog)), parts, limit)),
  }
}

// Spec: T-107, IMPS-1057, IMPS-1059, IMPS-989
/** @purity non-pure */
export function agentApiMembers(wiring: AgentApiWiring): AgentApi {
  const { source } = wiring
  return {
    pageAgentApiVersion: AGENT_API_VERSION,
    newestKnownGrsJsonVersion: wiring.schemaVersion,
    ...readingMembersOf(wiring, source),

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

    // Spec: AG-7
    /** @purity semi-pure-mutable */
    exportJson: (): ExportOutcome<string> => ({ isAccepted: true, exportedContent: jsonFromDocument(source.readSnapshot().documentAsWritten, writtenVersionsOf(wiring)) }),

    /** @purity semi-pure-mutable */
    exportMspdi: (): ExportOutcome<string> => ({ isAccepted: true, exportedContent: mspdiOfSnapshot(source.readSnapshot()) }),

    // Spec: AG-7, AG-8
    /** @purity semi-pure-mutable */
    exportSvg: (): ExportOutcome<string> => exportSvgOf(source.readSnapshot()),

    // Spec: AG-7, AG-8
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
