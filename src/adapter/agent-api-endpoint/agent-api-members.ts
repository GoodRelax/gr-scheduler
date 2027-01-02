// File: AgentApiEndpoint: wires the members of table T-107 to the components that do the work.
// @unit      UF-28   (docs/spec/05-07-design.md, table T-075)
// @component AgentApiEndpoint, layer Adapter (table T-062)
// @purity    non-pure
// Generated region: the value types of table T-400, AgentApi and AGENT_API_VERSION from
// docs/spec/_source/agent-api-members.json (tables T-107, T-400). Do not edit by hand; npm run gen.

import type { Document } from '../../entity/document-model/document/document'
// Spec: IMPS-2438
// Why: an agent reads and hands over the shape of the published schema, not the shape GRS holds.
import type { GrsJsonDocument as ScheduleDocument } from '../document-codec/document-codec'
// Spec: AV-25, AV-26, AV-27, AV-28, AV-29, AV-30, AV-31, AV-32, AV-33, AV-34, AV-35, AV-36, AV-37, AV-38
// Why: made in the files CR-919 section 7.3 names, read through the schedule entry (table T-061 LR-2).
import {
  delayFixCommands,
  delayFixProposalRows,
  proposeDelayFixes,
  type Bottleneck,
  type DelayContribution,
  type DelayFinding,
  type DelayFixChoice,
  type DelayFixLink,
  type DelayQuantities,
  type DerivedParentTask,
  type DiagnosisBlocker,
  type EndTaskDelay,
  type FixLogRow,
  type FixLogWriter,
  type FixProposalRow,
  type ManualEditTarget,
  type TaskDelay,
  diagnosisStatusesOf,
  type LastDiagnosis,
  type TaskDiagnosisStatus,
} from '../../entity/document-model/schedule/schedule'
import { selectionAnswerOf, type Selection } from './selection-answer'
import { checkedConditionsOf, checkKindsWhat, documentChecksOf, matchingTasksPageOf, type ReadTasksConditions } from './task-rows-answer'
import type { CommentBoxSearchRow, TaskSearchRow } from './search-answer'
import { plannedAsSent, withPageExpansions, type PageExpansions, type PlannedBatch } from './planned-batch'
import {
  applyDocumentChange,
  replaceDocument,
  type ChangeAudience,
  type DocumentCommand,
  type DocumentHolder,
  type ReplaceOutcome,
  type ReplacementCall,
} from '../../use-case/apply-document-change/apply-document-change'
import {
  READ_ONLY_TASK_GROUP_REFUSAL,
  settingsOf,
  tableWindowOf,
  type CommandRefusal,
  type InvariantRefusal,
  type TableWindowName,
} from '../../use-case/edit-document/edit-document'
import { searchJumpCommands, searchJumpReachOf, searchJumpWrites, shownTasksRevealWrites } from '../../use-case/search-tasks/search-tasks'
import * as NotifyChangeWatchers from '../../use-case/notify-change-watchers/notify-change-watchers'
import { delayDiagnosisOf } from '../../use-case/diagnose-delay/diagnose-delay'
import {
  changeRefusalMessage,
  reasonOfChangeRefusal,
  reasonOfStepRefusal,
  stepRefusalWhat,
} from '../../use-case/operate-through-agent-api/operate-through-agent-api'
import * as DocumentCodec from '../document-codec/document-codec'
import { jsonFromDocument } from '../document-codec/document-codec'
import * as ImageExporter from '../image-exporter/image-exporter'
import {
  delayFixLogTsvWhole,
  delayFixTableRows,
  delayReportTableRows,
  resourceListTableRows,
} from '../screen-renderer/screen-renderer'
import { hasRoomBelowPinsIn } from '../../entity/layout-engine/schedule-layout/schedule-layout'
import type { AgentSnapshot, SnapshotSource } from './snapshot-source'
import {
  agentFixWriterOf,
  agentRefusal,
  agentRowOf,
  answeredDiagnosisOf,
  busyRefusalOf,
  commandRefusalsOf,
  createdUidsOf,
  diagnosticsPartsOf,
  documentAsRead,
  documentFaultOf,
  documentPartsOf,
  drawnTipsOf,
  frozenCopy,
  handedDocument,
  isAgentTable,
  issuedFixRowsOf,
  malformedWriteRequestWhat,
  messageOf,
  mspdiOfSnapshot,
  notImplemented,
  pageBoundsOf,
  pictureBusyRefusalOf,
  searchPageOf,
  searchTableWindowWrite,
  shownTasksRefusalOf,
  stampHandedOut,
  stampOf,
  tasksOf,
  undrawnVerticalZoomRefusal,
  unchangedOutcomeOf,
  withVersionValues,
  writeReadinessOf,
  writtenVersionsOf,
  NO_CHOSEN_RESOURCES,
  TABLE_CELL_LANGUAGE,
  TABLE_COLUMNS,
  type AgentTable,
  type HandedFormatReading,
} from './agent-api-answers'

type ChangeNotice = NotifyChangeWatchers.ChangeNotice

type DocumentStamp = NonNullable<Document['documentStamp']>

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
  applyDelayFixes?(rows: readonly FixProposalRow[], before: Document, after: Document, fixedBy: FixLogWriter): void
}

// Spec: AV-15
// Why: the name of the question, never the row id of its surface (BGQA122 Q11).
export type AskedSurface = 'openAsQuestion'

export interface HistoryStepper {
  /** @purity non-pure */
  undoStep(expectedStamp: DocumentStamp, writer: string): ReplaceOutcome
  /** @purity non-pure */
  redoStep(expectedStamp: DocumentStamp, writer: string): ReplaceOutcome
}

// Why: `broke` tells an import that broke before GRS asked the person from one the person canceled (OP-20, BGQA122 Q8).
export type ImportApplied =
  | boolean
  | { readonly applied: false; readonly refusals: readonly ReopenFault[] }
  | { readonly applied: false; readonly broke: true }

// Spec: OP-22, AV-44, AV-4
export type ReopenRefusalReason = Extract<
  RefusalReason,
  | 'noOpenedFile' | 'dragInProgress' | 'inPlaceEditInProgress' | 'questionInProgress' | 'importNotApplied' | 'unsavedEditsExist'
  | 'openedFileUnreadable' | 'documentInvalid' | 'schemaViolation' | 'grsJsonVersionTooNew' | 'grsJsonVersionTooOld'
>

export type ReopenApplied =
  | { readonly isReplaced: true; readonly openedFileName: string }
  | {
      readonly isReplaced: false
      readonly reason: ReopenRefusalReason
      readonly what: string
      readonly refusals?: readonly ReopenFault[]
      readonly readingFaults?: readonly DocumentCodec.JsonFault[]
      // Spec: OP-4, IMPS-2320
      readonly cause?: 'mspdiBaselineChoiceNeeded' | 'missingReferenceChoiceNeeded'
    }

// Spec: OP-22, FR-023
export interface ReopenFault {
  readonly rule: string
  readonly at: string
  readonly what: string
}

// Why: expectedStamp is null when canDiscardUnsavedEdits is false: nothing is discarded, so no stamp is compared.
export interface ReopenPermission {
  readonly canDiscardUnsavedEdits: boolean
  readonly expectedStamp: DocumentStamp | null
  // Why: null is the argument left out, which OP-4 and IMPS-2320 tell apart from false (BGQA137 Q8 b, BGQA143 Q8).
  readonly appliesMspdiBaseline: boolean | null
  readonly removesMissingReferences: boolean | null
}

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
  readonly cause?: 'openInProgress' | 'documentInvalid' | 'canceledByUser' | 'mspdiBaselineChoiceNeeded' | 'missingReferenceChoiceNeeded'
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
  | 'userNotConfirmedAsAllowedEditor'
  | 'notFound'
  | 'notDrawnYet'
  | 'imageTooTall'
  | 'rasterFailed'
  | 'embeddedHtmlFailed'
  | 'notImplemented'
  | 'malformedRequest'
  | 'internalFault'
  | 'historyEmpty'
  | 'fixProposalsEmpty'
  | 'importNotApplied'
  | 'noOpenedFile'
  | 'unsavedEditsExist'
  | 'openedFileUnreadable'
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
  | 'saveFolderNotAllowed'
  | 'relayAgentApiVersionTooOld'
  | 'pageAgentApiVersionTooOld'
  | 'duplicateKey'
  | 'danglingReference'
  | 'taskParentCycle'
  | 'taskGroupTreeTooDeep'
  | 'noCalendar'
  | 'fillAndStrokeBothInvisible'
  | 'finishBeforeStart'
  | 'zeroLengthTask'
  | 'actualFinishBeforeActualStart'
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
  readonly unreliableTaskCount: number
  readonly diagnosisStatuses: readonly TaskDiagnosisStatus[]
  readonly finishedDelayContributions: readonly DelayQuantities[]
  readonly derivedParentTasks: readonly DerivedParentTask[]
  readonly delays: readonly TaskDelay[]
  readonly fixProposals: readonly FixProposalRow[]
  readonly fixLogEntries: readonly FixLogRow[]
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

// Spec: AV-44
export type ReopenOutcome =
  | { readonly isAccepted: true; readonly stamp: DocumentStamp; readonly openedFileName: string }
  | { readonly isAccepted: false; readonly refusal: Refusal }

// Spec: AV-16
export interface SearchWindowPage {
  readonly taskRows: readonly TaskSearchRow[]
  readonly commentBoxRows: readonly CommentBoxSearchRow[]
  readonly columns: readonly TableColumn[]
  readonly taskRowCount: number
  readonly offset: number
  readonly nextOffset: number | null
  readonly lastDiagnosisState: 'notDiagnosed' | 'current' | 'outdated'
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
  | 'documentMergeCount'
  | 'highestIssuedUid'
  | 'delayDiagnosisSettings'
  | 'calendars'
  | 'passthroughCalendars'
  | 'tasks'
  | 'passthroughTasks'
  | 'resources'
  | 'passthroughResources'
  | 'assignments'
  | 'passthroughAssignments'
  | 'taskGroupTree'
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
  | 'diagnosisStatuses'
  | 'finishedDelayContributions'
  | 'derivedParentTasks'
  | 'delays'
  | 'fixProposals'
  | 'fixLogEntries'

// Spec: AV-45
export interface ReadTask {
  readonly taskUid: number
  readonly taskName?: string
  readonly resourceNames?: readonly string[]
  readonly start?: string | null
  readonly finish?: string | null
  readonly actualToPlannedDurationPercent?: number
  readonly actualStart?: string | null
  readonly actualFinish?: string | null
  readonly progressStatus?: ProgressStatus
  readonly milestone?: boolean
  readonly taskGroupPath?: readonly string[]
  readonly taskGroupId?: string | null
  readonly notes?: string | null
  readonly aiUsageNote?: string | null
}

// Spec: AV-46
export type ReadTasksAnswer =
  | {
      readonly isAccepted: true
      readonly tasks: readonly ReadTask[]
      readonly matchingTaskCount: number
      readonly offset: number
      readonly nextOffset: number | null
      readonly missingTaskUids: readonly number[]
    }
  | { readonly isAccepted: false; readonly refusal: Refusal }

// Spec: AV-47
export type ReadTaskColumnKey =
  | 'taskName'
  | 'resourceNames'
  | 'start'
  | 'finish'
  | 'actualToPlannedDurationPercent'
  | 'actualStart'
  | 'actualFinish'
  | 'progressStatus'
  | 'milestone'
  | 'taskGroupPath'
  | 'taskGroupId'
  | 'notes'
  | 'aiUsageNote'

// Spec: AV-48
export type CheckKind =
  | 'schemaViolation'
  | 'documentInvalid'
  | 'actualFinishBeforeActualStart'
  | 'actualFinishWithoutActualStart'
  | 'actualDateAfterNow'
  | 'plannedStartBeforePredecessorFinish'
  | 'plannedFinishPassedWithoutActualFinish'

// Spec: AV-49
export interface DocumentCheck {
  readonly checkKind: CheckKind
  readonly hasRun: boolean
  readonly problemCount: number | null
  readonly problemTaskUids: readonly number[]
}

// Spec: AV-50
export type ValidationOutcome =
  | { readonly isAccepted: true; readonly checks: readonly DocumentCheck[] }
  | { readonly isAccepted: false; readonly refusal: Refusal }

// Spec: AV-51
export interface ReadTaskPlanRange {
  readonly start: string
  readonly finish: string
}

// Spec: AV-52
export type ProgressStatus = import('../../entity/document-model/schedule/schedule').ProgressStatus

// Spec: AV-53
export type DiagnosisStatus = import('../../entity/document-model/schedule/schedule').DiagnosisStatus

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
  readTasks(taskUids: readonly number[], progressStatuses: readonly ProgressStatus[], overlapsRange: ReadTaskPlanRange, isDelayedOnly: boolean, columnKeys: readonly ReadTaskColumnKey[], offset: number, limit: number): ReadTasksAnswer
  /** @purity semi-pure-mutable */
  validateDocument(checkKinds: readonly CheckKind[]): ValidationOutcome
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
  reopenFile(canDiscardUnsavedEdits: boolean, expectedStamp: DocumentStamp, appliesMspdiBaseline: boolean, removesMissingReferences: boolean): Promise<ReopenOutcome>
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
  closeWindow(tableWindow: 'delayDiagnosisReportWindow'): WriteOutcome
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
  SameFieldNames<TaskDiagnosisStatus, 'taskUid' | 'diagnosisStatus'>,
  SameFieldNames<DerivedParentTask, 'taskUid' | 'parentTaskUid'>,
  SameFieldNames<TaskDelay, 'taskUid' | 'progressStatus' | 'delayWorkingDays'>,
  SameFieldNames<FixProposalRow, 'key' | 'findingReason' | 'taskUid' | 'taskName' | 'propertyField' | 'before' | 'after' | 'fixType' | 'choices' | 'chosenChoiceKey' | 'suggestedDay' | 'isChecked' | 'isCheckable' | 'causedBy' | 'refusalReason' | 'manualEditTarget' | 'relatedTaskUids' | 'fixStageIndex' | 'parentTaskDepth' | 'applyIndex' | 'commands'>,
  SameFieldNames<FixLogRow, 'findingReason' | 'taskUid' | 'taskName' | 'propertyField' | 'before' | 'after' | 'fixedDateTime' | 'fixedBy' | 'applyIndex' | 'isCascade'>,
  SameFieldNames<ManualEditTarget, 'taskUid' | 'propertyField'>,
  SameFieldNames<DelayFixChoice, 'key' | 'action' | 'predecessorUid' | 'successorUid' | 'dateTime' | 'taskGroupName' | 'after' | 'commands'>,
  SameFieldNames<DelayFixLink, 'predecessorUid' | 'successorUid' | 'type' | 'linkLag'>,
  SameFieldNames<Selection, 'selectedItems' | 'isInSelectionOrder'>,
  SameFieldNames<TaskSearchRow, 'taskUid' | 'taskName' | 'resourceNames' | 'start' | 'finish' | 'actualToPlannedDurationPercent' | 'actualStart' | 'actualFinish' | 'progressStatus' | 'diagnosisStatus' | 'milestone' | 'taskGroupPath' | 'taskGroupId'>,
  SameFieldNames<CommentBoxSearchRow, 'commentBoxId' | 'text' | 'taskGroupName' | 'leaderTargetDay' | 'taskGroupId'>,
] = [true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true]
void ELSEWHERE_DECLARED_FIELDS_MATCH

// Spec: AM-1, AG-1
const AGENT_API_VERSION = '2.0.0'
// </generated>

type AppliedChange = Extract<ReturnType<typeof applyDocumentChange>, { readonly ok: true }>

export interface AgentApiWiring {
  readonly source: SnapshotSource
  readonly holder: DocumentHolder
  readonly audience: ChangeAudience
  readonly changeWatchers: NotifyChangeWatchers.ChangeWatchers
  // Trap: required but possibly undefined, never optional (so too appShell and takeInDocument): an optional member lets a wiring forget it silently.
  readonly rasterizer: ImageExporter.Rasterizer | undefined
  readonly appShell: DocumentCodec.AppShellSource | undefined
  readonly takeInDocument:
    | ((incoming: Document, reading: HandedFormatReading, onAsked: (asked: AskedSurface) => void) => Promise<ImportApplied>)
    | undefined
  readonly shownTasks: ShownTasksHolder | undefined
  readonly readNewTaskGroupId: () => string
  // Why: optional, unlike its siblings: the log is a screen value of the report window, and a page with no window has written none, so an absent source reads as an empty log.
  readonly delayFixLog?: DelayFixLogSource | undefined
  // Why: optional: absent, the holder is stepped through the same use case; the shell's steps also land the screen (FR-100).
  readonly historySteps?: HistoryStepper | undefined
  readonly askToOpenFile?: (() => void) | undefined
  readonly reopenOpenedFile?: ((permission: ReopenPermission) => Promise<ReopenApplied>) | undefined
  readonly converterUrl?: string | undefined
  readonly pageFitWrites?: PageExpansions['pageFitWrites']
  readonly pageVerticalZoomWrites?: PageExpansions['pageVerticalZoomWrites']
  readonly pageDrawnViewWrites?: PageExpansions['pageDrawnViewWrites']
  readonly readLastDiagnosis?: (document: Document) => LastDiagnosis | null
  readonly runDelayDiagnosis?: (() => void) | undefined
  // Spec: AM-33, AM-35
  readonly closeWindow?: ((tableWindow: 'delayDiagnosisReportWindow') => void) | undefined
  readonly closePropertiesPanel?: (() => void) | undefined
  // Spec: HM-13
  // Why: told to the person on the screen only; the answer to the agent carries no item for it.
  /** @purity non-pure */
  readonly tellKeptParentTasks?: ((moves: AppliedChange['report']['keptParentTaskMoves'], schedule: Document['scheduleData']) => void) | undefined
  // Trap: must differ from the person's writer name, or AG-6 takes the person's edits for this API's own.
  readonly writerName: string
  readonly schemaVersion: string
  // Why: the version of the build that writes a file (AT-171); a page without one writes none.
  readonly buildVersion?: string | null
}

/** @purity semi-pure-mutable */
function screenTableRowsOf(document: Document, table: AgentTable, word: string, isAsShown: boolean, log: DelayFixLogSource | undefined) {
  const look = { word, isAsShown, language: TABLE_CELL_LANGUAGE } as const
  const { scheduleData } = document
  const documentSettings = settingsOf(document)
  if (table === 'resourceList') return resourceListTableRows(scheduleData, documentSettings, NO_CHOSEN_RESOURCES, look)
  const report = delayDiagnosisOf(document)
  if (table === 'delayDiagnosisReport') return delayReportTableRows(report, scheduleData, documentSettings, look)
  const { fixProposals, fixLogEntries } = delayDiagnosisWithFixes(document, log)
  const fixTable = table === 'fixLog' ? 'log' : 'proposals'
  return delayFixTableRows(fixTable, { proposals: fixProposals, log: fixLogEntries }, { scheduleData, documentSettings }, report, look)
}

/** @purity semi-pure-mutable */
function tableRowsPageOf(document: Document, table: AgentTable, look: { readonly word: unknown; readonly followsScreenFiltersAndSort: unknown; readonly log: DelayFixLogSource | undefined }, offset: unknown, limit: unknown): TableRowsOutcome {
  const rows = screenTableRowsOf(document, table, typeof look.word === 'string' ? look.word : '', look.followsScreenFiltersAndSort !== false, look.log)
  const { start, end } = pageBoundsOf(offset, limit)
  return {
    isAccepted: true,
    table,
    columns: TABLE_COLUMNS[table],
    rows: rows.slice(start, end).map(agentRowOf),
    rowCount: rows.length,
    offset: start,
    nextOffset: end < rows.length ? end : null,
  }
}

const NO_SHOWN_TASKS: DrawnTasks = { filteringTableWindows: [] }

// Spec: AM-19, DX-11, DX-12, FR-155
// Why: the proposals with no row checked or chosen by a person: AM-19 reads no screen value but the log.
/** @purity semi-pure-mutable */
function delayDiagnosisWithFixes(document: Document, log: DelayFixLogSource | undefined): DelayDiagnosisReport {
  const report = delayDiagnosisOf(document)
  const fixProposals = delayFixProposalRows(proposeDelayFixes(document, report, []), document.scheduleData)
  const { diagnosisMarks: _marks, ...diagnosis } = report
  const diagnosisStatuses = Array.from(diagnosisStatusesOf(report), ([taskUid, diagnosisStatus]) => ({ taskUid, diagnosisStatus }))
  return { ...diagnosis, diagnosisStatuses, fixProposals, fixLogEntries: log?.readDelayFixLog() ?? [] }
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

// Spec: AG-5
/** @purity non-pure */
function writeThroughTheOnePath(
  wiring: AgentApiWiring,
  snapshot: AgentSnapshot,
  member: keyof AgentApi,
  expectedStamp: DocumentStamp,
  commands: readonly DocumentCommand[],
  batch: PlannedBatch = plannedAsSent(commands),
  isDelayFix = false,
): WriteOutcome {
  let outcome
  // Spec: IMPS-2113
  // Why: the shape was judged before this path (DFC-2856), so a throw while applying is a fault inside GRS; FR-028 forbids passing it on.
  try {
    outcome = planAndApply(wiring, snapshot, expectedStamp, commands, isDelayFix)
  } catch (thrown) {
    return {
      isAccepted: false,
      refusal: agentRefusal(
        member,
        'internalFault',
        snapshot,
        `GRS failed while GRS applied the commands. GRS applied none of the commands. Detail: ${messageOf(thrown)}`,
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
        reasonOfChangeRefusal(refusal),
        snapshot,
        changeRefusalMessage(refusal),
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

/** @purity non-pure */
function historyStepsOnHolder(wiring: AgentApiWiring): HistoryStepper {
  /** @purity non-pure */
  const replaceAt = (call: ReplacementCall, expectedStamp: DocumentStamp): ReplaceOutcome => {
    const snapshot = wiring.source.readSnapshot()
    return replaceDocument({ expectedStamp, moment: writeReadinessOf(snapshot), call, defaultTaskGroupName: snapshot.defaultTaskGroupName, newTaskGroupId: wiring.readNewTaskGroupId() }, wiring.holder, wiring.audience)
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

/** @purity non-pure */
function planAndApply(
  wiring: AgentApiWiring,
  snapshot: AgentSnapshot,
  expectedStamp: DocumentStamp,
  commands: readonly DocumentCommand[],
  isDelayFix = false,
): ReturnType<typeof applyDocumentChange> {
  const outcome = applyDocumentChange(
    {
      expectedStamp,
      commands,
      moment: writeReadinessOf(snapshot),
      historyLimits: snapshot.historyLimits,
      settingsLimits: snapshot.settingsLimits,
      defaultTaskGroupName: snapshot.defaultTaskGroupName,
      newTaskGroupId: wiring.readNewTaskGroupId(),
      editedBy: wiring.writerName,
      isAgentWrite: true,
      updatedAt: snapshot.readAt,
      ...drawnTipsOf(snapshot),
      isDelayFix,
    },
    wiring.holder,
    wiring.audience,
  )
  if (outcome.ok) wiring.tellKeptParentTasks?.(outcome.report.keptParentTaskMoves, outcome.document.scheduleData)
  return outcome
}

// Spec: AV-4, OP-20
const IMPORT_BROKE_MESSAGE =
  'GRS did not apply the import: the import broke partway for an unexpected reason, and the import changed nothing in the document'
// Spec: AV-4
const IMPORT_NOT_TAKEN_MESSAGE = 'GRS did not apply the import: the person canceled the import, an open was in progress, or GRS held the import'

/** @purity semi-pure-mutable */
function importAppliedOutcome(applied: ImportApplied, after: AgentSnapshot): WriteOutcome {
  // Trap: `!applied` compiles but takes a refusal object for an applied import.
  if (applied === true) {
    return { isAccepted: true, stamp: frozenCopy(stampOf(after.documentAsWritten)), isScheduleDataUpdated: true, createdUids: [] }
  }
  if (applied !== false && 'broke' in applied) {
    return { isAccepted: false, refusal: agentRefusal('importDocument', 'importNotApplied', after, IMPORT_BROKE_MESSAGE, []) }
  }
  const refusals = applied === false ? [] : applied.refusals
  if (refusals.length === 0) {
    return { isAccepted: false, refusal: agentRefusal('importDocument', 'importNotApplied', after, IMPORT_NOT_TAKEN_MESSAGE, []) }
  }
  const refusal = agentRefusal('importDocument', 'documentInvalid', after, 'the import check refused the document', [])
  return { isAccepted: false, refusal: { ...refusal, documentFaults: refusals.map((one) => documentFaultOf(one as InvariantRefusal)) } }
}

// Spec: AM-8, AG-12, AV-15, OP-20, IMPS-1057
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
    const refusal = withVersionValues(agentRefusal('importDocument', incoming.reason, snapshot, incoming.what, []), incoming.faults, wiring)
    return { isAccepted: false, refusal: incoming.ruleFaults === undefined ? refusal : { ...refusal, documentFaults: incoming.ruleFaults.map(documentFaultOf) } }
  }
  let answerAsked: (outcome: ImportOutcome) => void = () => undefined
  const asked = new Promise<ImportOutcome>(/** @purity non-pure */ (resolve) => {
    answerAsked = resolve
  })
  const onAsked = (surface: AskedSurface): void =>
    answerAsked({ isAccepted: true, pendingQuestion: surface, stamp: frozenCopy(stampOf(source.readSnapshot().documentAsWritten)) })
  // Trap: a person answers U-61 during this await; take a fresh snapshot after it.
  const settled = road(incoming.document, incoming, onAsked).then((applied) =>
    importAppliedOutcome(applied, source.readSnapshot()))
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

const REOPEN_BROKE_MESSAGE = 'GRS did not reopen the file: the reopen broke partway for an unexpected reason, and the reopen changed nothing'

// Why: canDiscardUnsavedEdits is a boolean or left out, and true needs the stamp of the refusal the person was asked about (OP-22).
/** @purity pure */
function malformedReopenWhat(expectedStamp: unknown, choices: Readonly<Record<string, unknown>>): string | null {
  for (const [name, value] of Object.entries(choices)) {
    if (value !== undefined && value !== null && typeof value !== 'boolean') return `reopenFile takes ${name} as true or false`
  }
  const canDiscardUnsavedEdits = choices['canDiscardUnsavedEdits']
  if (canDiscardUnsavedEdits !== true) return null
  return typeof expectedStamp === 'object' && expectedStamp !== null && !Array.isArray(expectedStamp)
    ? null
    : 'reopenFile with canDiscardUnsavedEdits true takes expectedStamp, the stamp of the unsavedEditsExist refusal you asked the person about'
}

/** @purity semi-pure-mutable */
function reopenOutcomeOf(wiring: AgentApiWiring, applied: ReopenApplied, after: AgentSnapshot): ReopenOutcome {
  if (applied.isReplaced) return { isAccepted: true, stamp: frozenCopy(stampOf(after.documentAsWritten)), openedFileName: applied.openedFileName }
  const told = withVersionValues(agentRefusal('reopenFile', applied.reason, after, applied.what, []), applied.readingFaults ?? [], wiring)
  const refusal = applied.cause === undefined ? told : { ...told, cause: applied.cause }
  const faults = applied.refusals ?? []
  return { isAccepted: false, refusal: faults.length === 0 ? refusal : { ...refusal, documentFaults: faults.map((one) => documentFaultOf(one as InvariantRefusal)) } }
}

// Spec: AM-38, OP-22, AG-9, AG-12, FR-087
// Why: never throws (SCN-236): an unexpected break before the replace answers importNotApplied.
/** @purity non-pure */
async function reopenFileThrough(
  wiring: AgentApiWiring,
  canDiscardUnsavedEdits: unknown,
  expectedStamp: unknown,
  appliesMspdiBaseline: unknown,
  removesMissingReferences: unknown,
): Promise<ReopenOutcome> {
  const snapshot = wiring.source.readSnapshot()
  const road = wiring.reopenOpenedFile
  if (road === undefined) return { isAccepted: false, refusal: notImplemented('reopenFile', snapshot, 'the wiring carries no reopen road') }
  const malformed = malformedReopenWhat(expectedStamp, { canDiscardUnsavedEdits, appliesMspdiBaseline, removesMissingReferences })
  if (malformed !== null) return { isAccepted: false, refusal: agentRefusal('reopenFile', 'malformedRequest', snapshot, malformed, []) }
  const busy = busyRefusalOf('reopenFile', snapshot)
  if (busy !== null) return { isAccepted: false, refusal: busy }
  const isDiscardAgreed = canDiscardUnsavedEdits === true
  let applied: ReopenApplied
  try {
    applied = await road({
      canDiscardUnsavedEdits: isDiscardAgreed,
      expectedStamp: isDiscardAgreed ? (expectedStamp as DocumentStamp) : null,
      appliesMspdiBaseline: typeof appliesMspdiBaseline === 'boolean' ? appliesMspdiBaseline : null,
      removesMissingReferences: typeof removesMissingReferences === 'boolean' ? removesMissingReferences : null,
    })
  } catch {
    applied = { isReplaced: false, reason: 'importNotApplied', what: REOPEN_BROKE_MESSAGE }
  }
  return reopenOutcomeOf(wiring, applied, wiring.source.readSnapshot())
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
  return screenActionThrough(wiring, 'runDelayDiagnosis', wiring.runDelayDiagnosis, 'the wiring carries no Delay Diagnosis window')
}

// Spec: AM-33, RW-1, IC-52
/** @purity non-pure */
function closeWindowThrough(wiring: AgentApiWiring, tableWindow: unknown): WriteOutcome {
  if (tableWindow !== 'delayDiagnosisReportWindow') {
    const snapshot = wiring.source.readSnapshot()
    const message = "tableWindow is 'delayDiagnosisReportWindow'"
    return { isAccepted: false, refusal: { ...agentRefusal('closeWindow', 'malformedRequest', snapshot, message, []), jsonPointer: '/tableWindow' } }
  }
  const close = wiring.closeWindow
  const act = close === undefined ? undefined : (): void => close(tableWindow)
  return screenActionThrough(wiring, 'closeWindow', act, 'the wiring carries no window to close')
}

/** @purity non-pure */
function closePropertiesPanelThrough(wiring: AgentApiWiring): WriteOutcome {
  return screenActionThrough(wiring, 'closePropertiesPanel', wiring.closePropertiesPanel, 'the wiring carries no Properties Panel')
}

/** @purity pure */
function changeNothing(): void {}

// Spec: AG-2
// Why: a write of no command that lands nowhere asks WS-1 alone, so the rule of a stale stamp stands in one place.
/** @purity semi-pure-mutable */
function isStampStale(wiring: AgentApiWiring, snapshot: AgentSnapshot, expectedStamp: DocumentStamp): boolean {
  const holder = { read: () => wiring.holder.read(), replace: changeNothing }
  const outcome = planAndApply({ ...wiring, holder, audience: { deliver: changeNothing } }, snapshot, expectedStamp, [])
  return !outcome.ok && outcome.refusal.reason === 'staleStamp'
}

// Spec: AG-2, AV-4
const FIX_WITHOUT_STAMP_MESSAGE = 'Pass the document stamp you last read as expectedStamp.'

// Spec: AM-32, AG-2, FR-155, UN-21, AG-10, IMPS-651, IMPS-659, IMPS-660, FM-10
// Why: no save first, unlike the screen's Fix (CR-803): the step is the caller's, so the caller can undo it.
/** @purity non-pure */
function applyFixProposalsThrough(wiring: AgentApiWiring, expectedStamp: DocumentStamp | null | undefined, fixProposalKeys: unknown): WriteOutcome {
  const snapshot = wiring.source.readSnapshot()
  if (expectedStamp === null || typeof expectedStamp !== 'object' || Array.isArray(expectedStamp)) {
    return { isAccepted: false, refusal: agentRefusal('applyFixProposals', 'malformedRequest', snapshot, FIX_WITHOUT_STAMP_MESSAGE, []) }
  }
  if (!Array.isArray(fixProposalKeys) || fixProposalKeys.some((key) => typeof key !== 'string')) {
    return { isAccepted: false, refusal: agentRefusal('applyFixProposals', 'malformedRequest', snapshot, 'fixProposalKeys is not a list of strings', []) }
  }
  if (isStampStale(wiring, snapshot, expectedStamp)) {
    return { isAccepted: false, refusal: agentRefusal('applyFixProposals', 'staleStamp', snapshot, changeRefusalMessage({ step: 'WS-1', reason: 'staleStamp' }), []) }
  }
  const { rows, unknown, hasReadOnlyProposal } = issuedFixRowsOf(snapshot.document, fixProposalKeys as readonly string[])
  if (unknown.length > 0) {
    return { isAccepted: false, refusal: agentRefusal('applyFixProposals', 'malformedRequest', snapshot, `no fix proposal has these keys: ${unknown.join(', ')}`, []) }
  }
  if (hasReadOnlyProposal) {
    const { reason, what } = READ_ONLY_TASK_GROUP_REFUSAL
    return { isAccepted: false, refusal: agentRefusal('applyFixProposals', reason, snapshot, what, []) }
  }
  if (rows.length === 0) {
    return { isAccepted: false, refusal: agentRefusal('applyFixProposals', 'fixProposalsEmpty', snapshot, 'there is no fix proposal to apply', []) }
  }
  const before = wiring.holder.read().document
  const commands = delayFixCommands(rows)
  const outcome = writeThroughTheOnePath(wiring, snapshot, 'applyFixProposals', expectedStamp, commands, plannedAsSent(commands), true)
  if (outcome.isAccepted) wiring.delayFixLog?.applyDelayFixes?.(rows, before, wiring.holder.read().document, agentFixWriterOf(wiring))
  return outcome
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
  const { fixProposals, fixLogEntries } = delayDiagnosisWithFixes(document, log)
  const report = delayDiagnosisOf(document)
  const tables = { proposals: fixProposals, log: fixLogEntries }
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

// Spec: AM-39, FR-388, IMPS-2158, IMPS-2159, IMPS-2160
/** @purity semi-pure-mutable */
function readMatchingTasks(wiring: AgentApiWiring, conditions: ReadTasksConditions, offset: number, limit: number): ReadTasksAnswer {
  const snapshot = wiring.source.readSnapshot()
  const checked = checkedConditionsOf(snapshot.document, conditions)
  if (!checked.ok) {
    const refusal = agentRefusal('readTasks', 'malformedRequest', snapshot, checked.what, [])
    return { isAccepted: false, refusal: { ...refusal, jsonPointer: checked.jsonPointer } }
  }
  return frozenCopy(matchingTasksPageOf(snapshot.document, conditions, offset, limit))
}

// Spec: AM-40, FR-389, IMPS-2169
/** @purity semi-pure-mutable */
function validationOf(wiring: AgentApiWiring, checkKinds: readonly CheckKind[]): ValidationOutcome {
  const snapshot = wiring.source.readSnapshot()
  const malformed = checkKindsWhat(checkKinds)
  if (malformed !== null) {
    const refusal = agentRefusal('validateDocument', 'malformedRequest', snapshot, malformed, [])
    return { isAccepted: false, refusal: { ...refusal, jsonPointer: '/checkKinds' } }
  }
  return frozenCopy({ isAccepted: true, checks: documentChecksOf(snapshot.document, checkKinds, snapshot.readAt) })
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

// Spec: OP-21, AM-3
/** @purity pure */
function withDrawnZoom(snapshot: AgentSnapshot): Document {
  const drawn = snapshot.frame?.unstoredZoom ?? null
  const document = snapshot.documentAsWritten
  if (drawn === null) return document
  const settings = settingsOf(document)
  const verticalZoom = { ...settings.verticalZoom, ratio: drawn.verticalZoom.ratio }
  return { ...document, documentSettings: { ...settings, dayWidthPx: drawn.dayWidthPx, verticalZoom } }
}

// Spec: T-107
/** @purity pure */
function readingMembersOf(wiring: AgentApiWiring, source: SnapshotSource): Pick<AgentApi, Extract<keyof AgentApi, `read${string}`> | 'validateDocument'> {
  return {
    /** @purity semi-pure-mutable */
    readDocument: (includesPassthrough: boolean, taskUids: readonly number[], parts: readonly string[]): ScheduleDocument =>
      documentPartsOf(documentAsRead(withDrawnZoom(source.readSnapshot()), includesPassthrough, taskUids), parts),
    /** @purity semi-pure-mutable */
    readStamp: (): DocumentStamp => frozenCopy(stampOf(source.readSnapshot().documentAsWritten)),
    /** @purity semi-pure-mutable */
    readSelection: (): Selection => frozenCopy(selectionAnswerOf(source.readSnapshot().selection)),
    // Spec: AM-25, AM-19
    /** @purity semi-pure-mutable */
    readSearchRows: (word: string, followsScreenFiltersAndSort: boolean, offset: number, limit: number): SearchWindowPage => {
      const { document } = source.readSnapshot()
      const lastDiagnosis = wiring.readLastDiagnosis?.(document)
      return frozenCopy(searchPageOf(document, word, followsScreenFiltersAndSort, offset, limit, lastDiagnosis))
    },
    /** @purity semi-pure-mutable */
    readTasks: (
      taskUids: readonly number[],
      progressStatuses: readonly ProgressStatus[],
      overlapsRange: ReadTaskPlanRange,
      isDelayedOnly: boolean,
      columnKeys: readonly ReadTaskColumnKey[],
      offset: number,
      limit: number,
    ): ReadTasksAnswer => readMatchingTasks(wiring, { taskUids, progressStatuses, overlapsRange, isDelayedOnly, columnKeys }, offset, limit),
    /** @purity semi-pure-mutable */
    validateDocument: (checkKinds: readonly CheckKind[]): ValidationOutcome => validationOf(wiring, checkKinds),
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

// Spec: T-107, AM-38
/** @purity pure */
function openingMembersOf(wiring: AgentApiWiring): Pick<AgentApi, 'importDocument' | 'requestOpenFile' | 'reopenFile'> {
  return {
    /** @purity non-pure */
    importDocument: (handedSource: ImportSource): Promise<ImportOutcome> => importHandedDocument(wiring, handedSource),

    /** @purity non-pure */
    requestOpenFile: (): ImportOutcome => askToOpenFileThrough(wiring),

    /** @purity non-pure */
    reopenFile: (canDiscardUnsavedEdits, expectedStamp, appliesMspdiBaseline, removesMissingReferences) =>
      reopenFileThrough(wiring, canDiscardUnsavedEdits, expectedStamp, appliesMspdiBaseline, removesMissingReferences),
  }
}

// Spec: T-107, IMPS-1057, IMPS-1059, IMPS-989
/** @purity pure */
export function agentApiMembers(wiring: AgentApiWiring): AgentApi {
  const { source } = wiring
  return {
    pageAgentApiVersion: AGENT_API_VERSION,
    newestKnownGrsJsonVersion: wiring.schemaVersion,
    ...readingMembersOf(wiring, source),

    /** @purity non-pure */
    applyCommands: (request: WriteRequest): WriteOutcome => applyCommandsThrough(wiring, request),

    ...openingMembersOf(wiring),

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
    closeWindow: (tableWindow: 'delayDiagnosisReportWindow'): WriteOutcome => closeWindowThrough(wiring, tableWindow),

    /** @purity non-pure */
    closePropertiesPanel: (): WriteOutcome => closePropertiesPanelThrough(wiring),

    /** @purity non-pure */
    watchChanges: (receive: ChangeReceiver): WatchOutcome => watchChangesThrough(wiring, receive),
  }
}
