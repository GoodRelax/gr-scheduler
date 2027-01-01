// File: AdvanceScreenSession: FileFlowValues: the file-operation and question region; its next state is the cell stepByTable picks in REGION_TABLE.
// @unit      UF-89   (docs/spec/05-07-design.md, table T-075)
// @component AdvanceScreenSession, layer UseCase (table T-062)
// @purity    pure
// Generated region below the carried-value types: docs/spec/_source/state-machines.json. Do not edit by hand; npm run gen.
// It holds REGION_TABLE, every cell of table T-290; to change a transition, edit the manuscript, never this file.
// What the table cannot say is written by hand in FILE_FLOW_PARTS, whose shape FileFlowValuesTableParts fixes.

import type { SkippedBaseline } from '../../entity/document-model/schedule/schedule'
import type { DocumentCommand } from '../edit-document/edit-document'
import { regionTable, stepByTable, type EffectBuilders, type RootBranch, type Step } from '../step-by-table/step-by-table'

// Why: the file store's OpenRoute plus the Agent API hand-over and reopen; UseCase may not read an Adapter type (table T-061).
export type FileFlowOpenRoute = 'chooser' | 'drop' | 'reopen' | 'baseline' | 'handed' | 'agentReopen'

// Why: ImportDocument's OpenChoice and MergeMapping again; no edge to that component is declared (check 59).
export type FileFlowOpenChoice = 'replace' | 'merge' | 'baseline'

export type FileFlowMergeMapping =
  | { readonly kind: 'allSame' }
  | { readonly kind: 'allDifferent' }
  | {
      readonly kind: 'eachCandidate'
      readonly decisions: readonly { readonly incomingTaskUid: number; readonly mapping: 'same' | 'different' }[]
      readonly rest: 'same' | 'different' | null
    }
  | { readonly kind: 'cancelImport' }

export interface FileFlowMergeCandidate {
  readonly currentUid: number
  readonly currentName: string | null
  readonly incomingUid: number
  readonly incomingName: string | null
  readonly originMatchedName?: string | null
}

export type FileFlowWriteForm =
  | { readonly kind: 'save' }
  | { readonly kind: 'export'; readonly format: string }
  | { readonly kind: 'beforeFixOverwrite' }
  | { readonly kind: 'beforeFixBackup' }
  | { readonly kind: 'delayReportExport' | 'delayFixRecordExport'; readonly text: string; readonly suggestedFileName: string }

// Why: the rows of the fix proposals (FR-155), carried opaquely; the shell issues them, so no edge to Schedule.
export type FileFlowFixBundle = readonly { readonly key: string }[]

export interface FileFlowQuestion {
  readonly manner: string
  readonly question: 'QN-1' | 'QN-2' | 'QN-3' | 'QN-4' | 'QN-5' | 'QN-10' | 'QN-11' | 'QN-14' | 'QN-15' | 'QN-16' | 'QN-17' | 'QN-18' | 'QN-19' | 'QN-20' | 'QN-21' | 'QN-22' | 'QN-23' | 'QN-30'
  readonly items: readonly {
    readonly name: string | null
    readonly isShownOnAnotherTaskGroup: boolean
    readonly taskGroupName?: string
    readonly reference?: { readonly kind: 'predecessor' | 'parent'; readonly uid: number | null }
  }[]
}

// Why: what a change made, for the screen to stand on; held here so the translator, which reads this component,
// names the same union (table T-061 keeps UseCase from reading an Adapter type).
export type CreatedSubject =
  | { readonly kind: 'task'; readonly uid: number }
  | { readonly kind: 'taskGroup'; readonly taskGroupId: string }
  | { readonly kind: 'commentBox'; readonly id: string }

export type FileFlowOwedAction =
  | {
      readonly kind: 'changeDocument'
      readonly writes: readonly (readonly DocumentCommand[])[]
      readonly created: CreatedSubject | null
    }
  | { readonly kind: 'startNewDocument' }
  | { readonly kind: 'resetGrs' }
  | { readonly kind: 'openDocumentFile' }
  | { readonly kind: 'openDownloadPage' }
  | { readonly kind: 'openRelayPage' }

// Why: an answer the import continues with; the read document itself stays in the shell (SF-10, CS-4).
export type FileFlowImportAnswer =
  | { readonly kind: 'openChoice'; readonly openChoice: FileFlowOpenChoice }
  | { readonly kind: 'mergeMapping'; readonly mergeMapping: FileFlowMergeMapping }
  | { readonly kind: 'brokenSpotsLeftOut' }

export interface FileFlowIncomingFile {
  readonly fileName: string | null
  readonly byteLength: number
  readonly documentTitle: string | null
}

// Spec: RS-121, MR-15, MR-18
export interface FileFlowSkippedPredecessorLink {
  readonly successorName: string | null
  readonly predecessorUid: number
}

// Spec: RS-142, IMPS-2320, MR-15
export interface FileFlowRemovedParentReference {
  readonly childName: string | null
  readonly parentUid: number | null
}

// Spec: RS-141, MR-16
export type FileFlowSkippedBaseline = SkippedBaseline

// Spec: OP-12, T-024
export type FileFlowDocumentFormat = string

// Spec: RS-114, IMPS-2117
export interface FileFlowExceptionDay {
  readonly fromDate: string
  readonly name: string | null
}

// Spec: FR-382, IMPS-2012, IMPS-2014
// Why: a holder with no name is told by its place among its kind (holderNumber counts from 1).
export interface FileFlowOverLongText {
  readonly holderKind: string
  readonly holderName: string | null
  readonly holderNumber: number
  readonly column: string
  readonly characterCount: number
  readonly characterLimit: number
}

export interface FileFlowValuesStateCarried {
  readonly incomingFile: FileFlowIncomingFile
  readonly openedFileName: string | null
  readonly droppedTaskNames: readonly (string | null)[]
  readonly skippedPredecessorLinks: readonly FileFlowSkippedPredecessorLink[]
  readonly removedParentReferences: readonly FileFlowRemovedParentReference[]
  readonly skippedBaselines: readonly FileFlowSkippedBaseline[]
  readonly missingTaskNames: readonly (string | null)[]
  readonly exceptionDaysWithUnreadTimes: readonly FileFlowExceptionDay[]
  readonly reportedCounts: readonly { readonly reason: string; readonly count: number }[]
  readonly openRoute: FileFlowOpenRoute
  readonly mergeCandidates: readonly FileFlowMergeCandidate[]
  readonly unreadColumns: readonly string[]
  readonly leftOutTaskNames: readonly (string | null)[]
  readonly cutTexts: readonly FileFlowOverLongText[]
  readonly leftOutHyperlinkUrls: readonly FileFlowOverLongText[]
  readonly question: FileFlowQuestion
  // Why: null is a question a file operation raised; its answer is carried on by that machine.
  readonly owedAction: FileFlowOwedAction | null
  readonly fixBundle: FileFlowFixBundle | null
  readonly writeForm: FileFlowWriteForm
}

export interface FileFlowValuesEventCarried {
  readonly openRoute: Exclude<FileFlowOpenRoute, 'handed' | 'agentReopen'>
  readonly isHandedDocument: boolean
  readonly isReplacePermitted: boolean
  readonly writeForm: FileFlowWriteForm
  readonly openChoice: FileFlowOpenChoice
  readonly question: FileFlowQuestion
  readonly mergeMapping: FileFlowMergeMapping
  readonly isProceeding: boolean
  readonly isBackToSavedDocument: boolean
  readonly owedAction: FileFlowOwedAction
  readonly incomingFile: FileFlowIncomingFile
  readonly surfaceName: string
  readonly droppedTaskNames: readonly (string | null)[]
  readonly skippedPredecessorLinks: FileFlowValuesStateCarried['skippedPredecessorLinks']
  readonly removedParentReferences: FileFlowValuesStateCarried['removedParentReferences']
  readonly skippedBaselines: FileFlowValuesStateCarried['skippedBaselines']
  readonly documentFormat: FileFlowDocumentFormat
  readonly missingTaskNames: FileFlowValuesStateCarried['missingTaskNames']
  readonly exceptionDaysWithUnreadTimes: FileFlowValuesStateCarried['exceptionDaysWithUnreadTimes']
  readonly reportedCounts: FileFlowValuesStateCarried['reportedCounts']
  readonly openedFileName: string | null
  readonly mergeCandidates: FileFlowValuesStateCarried['mergeCandidates']
  readonly unreadColumns: FileFlowValuesStateCarried['unreadColumns']
  readonly leftOutTaskNames: FileFlowValuesStateCarried['leftOutTaskNames']
  readonly cutTexts: FileFlowValuesStateCarried['cutTexts']
  readonly leftOutHyperlinkUrls: FileFlowValuesStateCarried['leftOutHyperlinkUrls']
  readonly fixBundle: FileFlowFixBundle | null
}

type NoPayload = Readonly<Record<never, never>>

interface FileFlowValuesEffectPayloads {
  readonly raiseFlowSurface: { readonly surfaceName: FileFlowSurfaceName }
  readonly readDocumentFile: { readonly openRoute: FileFlowOpenRoute }
  readonly raiseNotification: { readonly reason: 'RS-27' }
  readonly writeDocumentFile: { readonly writeForm: FileFlowWriteForm }
  readonly importIncomingDocument: { readonly answer: FileFlowImportAnswer }
  readonly discardIncomingDocument: NoPayload
  readonly answerOverwriteQuestion: { readonly isProceeding: boolean }
  readonly answerBaselineQuestion: { readonly isProceeding: boolean }
  readonly answerMissingReferenceQuestion: { readonly isProceeding: boolean }
  readonly carryOutOwedAction: { readonly owedAction: FileFlowOwedAction }
  readonly issueDelayFixBundle: { readonly fixBundle: FileFlowFixBundle | null }
}

export type FileFlowValuesEffect = {
  readonly [N in FileFlowValuesEffectName]: { readonly type: N } & FileFlowValuesEffectPayloads[N]
}[FileFlowValuesEffectName]

// <generated -- do not edit by hand>
// From docs/spec/_source/state-machines.json, region fileFlow (table T-290).
// Rebuild: npm run gen (tools/generate_state_machine_types.py).

export type FileFlowValuesKey =
  | 'fileFlow'
  | 'fileOperationStateMachine.idle'
  | 'fileOperationStateMachine.readingDocumentFile'
  | 'fileOperationStateMachine.awaitingImportLimitationsAcceptance'
  | 'fileOperationStateMachine.awaitingOpenChoice'
  | 'fileOperationStateMachine.awaitingDiscardAnswer'
  | 'fileOperationStateMachine.importingDocument'
  | 'fileOperationStateMachine.awaitingMergeMapping'
  | 'fileOperationStateMachine.awaitingBrokenSpotsAnswer'
  | 'fileOperationStateMachine.leavingOutBrokenSpots'
  | 'fileOperationStateMachine.awaitingExportLimitationsAcceptance'
  | 'fileOperationStateMachine.writingDocumentFile'
  | 'confirmationStateMachine.notAsked'
  | 'confirmationStateMachine.questionAsked'
  | 'unsavedEditsStateMachine.nothingUnsaved'
  | 'unsavedEditsStateMachine.editsUnsaved'

export type FileOperationState =
  | { readonly kind: 'idle' }
  | { readonly kind: 'readingDocumentFile'; readonly openRoute: FileFlowValuesStateCarried['openRoute'] }
  | { readonly kind: 'awaitingImportLimitationsAcceptance'; readonly openRoute: FileFlowValuesStateCarried['openRoute']; readonly incomingFile: FileFlowValuesStateCarried['incomingFile']; readonly question: FileFlowValuesStateCarried['question'] }
  | { readonly kind: 'awaitingOpenChoice'; readonly incomingFile: FileFlowValuesStateCarried['incomingFile'] }
  | { readonly kind: 'awaitingDiscardAnswer' }
  | { readonly kind: 'importingDocument' }
  | { readonly kind: 'awaitingMergeMapping'; readonly mergeCandidates: FileFlowValuesStateCarried['mergeCandidates']; readonly unreadColumns: FileFlowValuesStateCarried['unreadColumns'] }
  | { readonly kind: 'awaitingBrokenSpotsAnswer'; readonly openRoute: FileFlowValuesStateCarried['openRoute']; readonly unreadColumns: FileFlowValuesStateCarried['unreadColumns']; readonly leftOutTaskNames: FileFlowValuesStateCarried['leftOutTaskNames']; readonly cutTexts: FileFlowValuesStateCarried['cutTexts']; readonly leftOutHyperlinkUrls: FileFlowValuesStateCarried['leftOutHyperlinkUrls'] }
  | { readonly kind: 'leavingOutBrokenSpots'; readonly openRoute: FileFlowValuesStateCarried['openRoute'] }
  | { readonly kind: 'awaitingExportLimitationsAcceptance'; readonly writeForm: FileFlowValuesStateCarried['writeForm'] }
  | { readonly kind: 'writingDocumentFile'; readonly fixBundle: FileFlowValuesStateCarried['fixBundle'] }

export type ConfirmationState =
  | { readonly kind: 'notAsked' }
  | { readonly kind: 'questionAsked'; readonly question: FileFlowValuesStateCarried['question']; readonly owedAction: FileFlowValuesStateCarried['owedAction'] }

export type UnsavedEditsState =
  | { readonly kind: 'nothingUnsaved' }
  | { readonly kind: 'editsUnsaved' }

export interface FileFlowValues {
  readonly openedFileName: FileFlowValuesStateCarried['openedFileName']
  readonly droppedTaskNames: FileFlowValuesStateCarried['droppedTaskNames']
  readonly skippedPredecessorLinks: FileFlowValuesStateCarried['skippedPredecessorLinks']
  readonly removedParentReferences: FileFlowValuesStateCarried['removedParentReferences']
  readonly skippedBaselines: FileFlowValuesStateCarried['skippedBaselines']
  readonly missingTaskNames: FileFlowValuesStateCarried['missingTaskNames']
  readonly exceptionDaysWithUnreadTimes: FileFlowValuesStateCarried['exceptionDaysWithUnreadTimes']
  readonly reportedCounts: FileFlowValuesStateCarried['reportedCounts']
  readonly currentFileOperationState: FileOperationState
  readonly currentConfirmationState: ConfirmationState
  readonly currentUnsavedEditsState: UnsavedEditsState
}

export type FileFlowValuesAxes = Omit<FileFlowValues, 'openedFileName' | 'droppedTaskNames' | 'skippedPredecessorLinks' | 'removedParentReferences' | 'skippedBaselines' | 'missingTaskNames' | 'exceptionDaysWithUnreadTimes' | 'reportedCounts'>

export type FileFlowValuesEvent =
  | { readonly type: 'documentOpenAsked'; readonly openRoute: FileFlowValuesEventCarried['openRoute'] }
  | { readonly type: 'agentDocumentHanded' }
  | { readonly type: 'agentReopenAsked' }
  | { readonly type: 'documentFileWriteAsked'; readonly writeForm: FileFlowValuesEventCarried['writeForm']; readonly fixBundle: FileFlowValuesEventCarried['fixBundle'] }
  | { readonly type: 'openChoiceAnswered'; readonly openChoice: FileFlowValuesEventCarried['openChoice']; readonly question: FileFlowValuesEventCarried['question'] }
  | { readonly type: 'mergeMappingAnswered'; readonly mergeMapping: FileFlowValuesEventCarried['mergeMapping'] }
  | { readonly type: 'confirmationAnswered'; readonly isProceeding: FileFlowValuesEventCarried['isProceeding'] }
  | { readonly type: 'changeQuestionRaised'; readonly question: FileFlowValuesEventCarried['question']; readonly owedAction: FileFlowValuesEventCarried['owedAction'] }
  | { readonly type: 'newDocumentEntryPressed'; readonly question: FileFlowValuesEventCarried['question'] }
  | { readonly type: 'grsResetEntryPressed'; readonly question: FileFlowValuesEventCarried['question'] }
  | { readonly type: 'flowSurfaceClosed'; readonly surfaceName: FileFlowValuesEventCarried['surfaceName'] }
  | { readonly type: 'documentFileRead'; readonly question: FileFlowValuesEventCarried['question']; readonly incomingFile: FileFlowValuesEventCarried['incomingFile']; readonly isReplacePermitted: FileFlowValuesEventCarried['isReplacePermitted']; readonly documentFormat: FileFlowValuesEventCarried['documentFormat'] }
  | { readonly type: 'documentOpenFailed' }
  | { readonly type: 'mergeMappingAsked'; readonly mergeCandidates: FileFlowValuesEventCarried['mergeCandidates']; readonly unreadColumns: FileFlowValuesEventCarried['unreadColumns'] }
  | { readonly type: 'brokenSpotsAsked'; readonly unreadColumns: FileFlowValuesEventCarried['unreadColumns']; readonly leftOutTaskNames: FileFlowValuesEventCarried['leftOutTaskNames']; readonly cutTexts: FileFlowValuesEventCarried['cutTexts']; readonly leftOutHyperlinkUrls: FileFlowValuesEventCarried['leftOutHyperlinkUrls'] }
  | { readonly type: 'brokenSpotsAccepted' }
  | { readonly type: 'limitationsAccepted' }
  | { readonly type: 'documentOpenApplied'; readonly droppedTaskNames: FileFlowValuesEventCarried['droppedTaskNames']; readonly skippedPredecessorLinks: FileFlowValuesEventCarried['skippedPredecessorLinks']; readonly removedParentReferences: FileFlowValuesEventCarried['removedParentReferences']; readonly skippedBaselines: FileFlowValuesEventCarried['skippedBaselines']; readonly missingTaskNames: FileFlowValuesEventCarried['missingTaskNames']; readonly exceptionDaysWithUnreadTimes: FileFlowValuesEventCarried['exceptionDaysWithUnreadTimes']; readonly reportedCounts: FileFlowValuesEventCarried['reportedCounts']; readonly openedFileName: FileFlowValuesEventCarried['openedFileName']; readonly openChoice: FileFlowValuesEventCarried['openChoice']; readonly isHandedDocument: FileFlowValuesEventCarried['isHandedDocument'] }
  | { readonly type: 'overwriteQuestionRaised'; readonly question: FileFlowValuesEventCarried['question'] }
  | { readonly type: 'baselineQuestionRaised'; readonly question: FileFlowValuesEventCarried['question'] }
  | { readonly type: 'missingReferenceQuestionRaised'; readonly question: FileFlowValuesEventCarried['question'] }
  | { readonly type: 'documentFileSaved'; readonly openedFileName: FileFlowValuesEventCarried['openedFileName'] }
  | { readonly type: 'diagnosticFixBackupSaved' }
  | { readonly type: 'documentFileWriteEnded' }
  | { readonly type: 'documentEditApplied'; readonly isBackToSavedDocument: FileFlowValuesEventCarried['isBackToSavedDocument'] }
  | { readonly type: 'newDocumentApplied' }
  | { readonly type: 'startupDocumentHeld' }

export type FileFlowValuesEffectName =
  | 'raiseFlowSurface'
  | 'readDocumentFile'
  | 'raiseNotification'
  | 'writeDocumentFile'
  | 'importIncomingDocument'
  | 'discardIncomingDocument'
  | 'answerOverwriteQuestion'
  | 'answerBaselineQuestion'
  | 'answerMissingReferenceQuestion'
  | 'issueDelayFixBundle'
  | 'carryOutOwedAction'

export type FileFlowValuesGuardName =
  | 'hasAnythingToReport'
  | 'isBackToSavedDocument'
  | 'isAgentReopenRoute'
  | 'isBaselineRoute'
  | 'isDifferenceReviewSurface'
  | 'isFileOperationQuestion'
  | 'isImportCanceled'
  | 'isImportReportSurface'
  | 'isOpenChooserSurface'
  | 'isOverwriteQuestion'
  | 'isBaselineQuestion'
  | 'isMissingReferenceQuestion'
  | 'isProceeding'
  | 'isReplaceChoice'
  | 'isHandedDocument'
  | 'isReplacePermitted'
  | 'isReplaceWithoutChooser'
  | 'isLimitationsSurface'
  | 'isMspdiDocument'
  | 'isMspdiExport'

export type FileFlowSurfaceName =
  | 'U-56'
  | 'U-61'
  | 'U-62'
  | 'U-72'
  | 'U-73'

const fileOperationStateMachine: { readonly initial: FileOperationState } = {
  initial: { kind: 'idle' },
}

const confirmationStateMachine: { readonly initial: ConfirmationState } = {
  initial: { kind: 'notAsked' },
}

const unsavedEditsStateMachine: { readonly initial: UnsavedEditsState } = {
  initial: { kind: 'nothingUnsaved' },
}

const FILE_FLOW_VALUES_INITIAL_AXES: FileFlowValuesAxes = {
  currentFileOperationState: fileOperationStateMachine.initial,
  currentConfirmationState: confirmationStateMachine.initial,
  currentUnsavedEditsState: unsavedEditsStateMachine.initial,
}

const FILE_FLOW_VALUES_GUARDS = {
  hasAnythingToReport: (event: Extract<FileFlowValuesEvent, { readonly type: 'documentOpenApplied' }>): boolean =>
    (event.droppedTaskNames?.length ?? NaN) > 0
      || (event.skippedPredecessorLinks?.length ?? NaN) > 0
      || (event.removedParentReferences?.length ?? NaN) > 0
      || (event.skippedBaselines?.length ?? NaN) > 0
      || (event.missingTaskNames?.length ?? NaN) > 0
      || (event.exceptionDaysWithUnreadTimes?.length ?? NaN) > 0
      || (event.reportedCounts?.length ?? NaN) > 0,
  isBackToSavedDocument: (event: Extract<FileFlowValuesEvent, { readonly type: 'documentEditApplied' }>): boolean =>
    event.isBackToSavedDocument,
  isAgentReopenRoute: (values: FileFlowValues): boolean => {
    const fileOperationOpenRoute =
      values.currentFileOperationState.kind === 'readingDocumentFile' ? values.currentFileOperationState.openRoute
      : values.currentFileOperationState.kind === 'awaitingImportLimitationsAcceptance' ? values.currentFileOperationState.openRoute
      : values.currentFileOperationState.kind === 'awaitingBrokenSpotsAnswer' ? values.currentFileOperationState.openRoute
      : values.currentFileOperationState.kind === 'leavingOutBrokenSpots' ? values.currentFileOperationState.openRoute
      : null
    return fileOperationOpenRoute === 'agentReopen'
  },
  isBaselineRoute: (values: FileFlowValues): boolean => {
    const fileOperationOpenRoute =
      values.currentFileOperationState.kind === 'readingDocumentFile' ? values.currentFileOperationState.openRoute
      : values.currentFileOperationState.kind === 'awaitingImportLimitationsAcceptance' ? values.currentFileOperationState.openRoute
      : values.currentFileOperationState.kind === 'awaitingBrokenSpotsAnswer' ? values.currentFileOperationState.openRoute
      : values.currentFileOperationState.kind === 'leavingOutBrokenSpots' ? values.currentFileOperationState.openRoute
      : null
    return fileOperationOpenRoute === 'baseline'
  },
  isDifferenceReviewSurface: (event: Extract<FileFlowValuesEvent, { readonly type: 'flowSurfaceClosed' }>): boolean =>
    event.surfaceName === 'U-61',
  isFileOperationQuestion: (values: FileFlowValues): boolean => {
    const confirmationOwedAction =
      values.currentConfirmationState.kind === 'questionAsked' ? values.currentConfirmationState.owedAction
      : null
    return confirmationOwedAction == null
  },
  isImportCanceled: (event: Extract<FileFlowValuesEvent, { readonly type: 'mergeMappingAnswered' }>): boolean =>
    event.mergeMapping?.kind === 'cancelImport',
  isImportReportSurface: (event: Extract<FileFlowValuesEvent, { readonly type: 'flowSurfaceClosed' }>): boolean =>
    event.surfaceName === 'U-62',
  isOpenChooserSurface: (event: Extract<FileFlowValuesEvent, { readonly type: 'flowSurfaceClosed' }>): boolean =>
    event.surfaceName === 'U-56',
  isOverwriteQuestion: (values: FileFlowValues): boolean => {
    const confirmationQuestion =
      values.currentConfirmationState.kind === 'questionAsked' ? values.currentConfirmationState.question
      : null
    return (['QN-4', 'QN-20', 'QN-21'] as readonly unknown[]).includes(confirmationQuestion?.question)
  },
  isBaselineQuestion: (values: FileFlowValues): boolean => {
    const confirmationQuestion =
      values.currentConfirmationState.kind === 'questionAsked' ? values.currentConfirmationState.question
      : null
    return (['QN-22', 'QN-23'] as readonly unknown[]).includes(confirmationQuestion?.question)
  },
  isMissingReferenceQuestion: (values: FileFlowValues): boolean => {
    const confirmationQuestion =
      values.currentConfirmationState.kind === 'questionAsked' ? values.currentConfirmationState.question
      : null
    return (['QN-30'] as readonly unknown[]).includes(confirmationQuestion?.question)
  },
  isProceeding: (event: Extract<FileFlowValuesEvent, { readonly type: 'confirmationAnswered' }>): boolean =>
    event.isProceeding,
  isReplaceChoice: (event: Extract<FileFlowValuesEvent, { readonly type: 'openChoiceAnswered' | 'documentOpenApplied' }>): boolean =>
    event.openChoice === 'replace',
  isHandedDocument: (event: Extract<FileFlowValuesEvent, { readonly type: 'documentOpenApplied' }>): boolean =>
    event.isHandedDocument,
  isReplacePermitted: (event: Extract<FileFlowValuesEvent, { readonly type: 'documentFileRead' }>): boolean =>
    event.isReplacePermitted,
  isReplaceWithoutChooser: (values: FileFlowValues): boolean => {
    const fileOperationOpenRoute =
      values.currentFileOperationState.kind === 'readingDocumentFile' ? values.currentFileOperationState.openRoute
      : values.currentFileOperationState.kind === 'awaitingImportLimitationsAcceptance' ? values.currentFileOperationState.openRoute
      : values.currentFileOperationState.kind === 'awaitingBrokenSpotsAnswer' ? values.currentFileOperationState.openRoute
      : values.currentFileOperationState.kind === 'leavingOutBrokenSpots' ? values.currentFileOperationState.openRoute
      : null
    return (fileOperationOpenRoute === 'reopen') || (fileOperationOpenRoute === 'drop')
  },
  isLimitationsSurface: (event: Extract<FileFlowValuesEvent, { readonly type: 'flowSurfaceClosed' }>): boolean =>
    (['U-72', 'U-73'] as readonly unknown[]).includes(event.surfaceName),
  isMspdiDocument: (event: Extract<FileFlowValuesEvent, { readonly type: 'documentFileRead' }>): boolean =>
    event.documentFormat === 'IO-1',
  isMspdiExport: (event: Extract<FileFlowValuesEvent, { readonly type: 'documentFileWriteAsked' }>): boolean =>
    (event.writeForm?.kind === 'export') && (event.writeForm?.format === 'IO-1'),
}

const REGION_TABLE = regionTable<FileFlowValues, FileFlowValuesEvent, FileFlowValuesEffect, FileFlowValuesGuardName, FileFlowValuesTableParts>({
  machines: [
    {
      name: 'fileOperationStateMachine',
      holder: 'currentFileOperationState',
      states: {
        idle: {},
        readingDocumentFile: { carries: ['openRoute'], entry: { effect: 'readDocumentFile' } },
        awaitingImportLimitationsAcceptance: { carries: ['openRoute', 'incomingFile', 'question'] },
        awaitingOpenChoice: { carries: ['incomingFile'] },
        awaitingDiscardAnswer: {},
        importingDocument: { entry: { effect: 'importIncomingDocument' } },
        awaitingMergeMapping: { carries: ['mergeCandidates', 'unreadColumns'] },
        awaitingBrokenSpotsAnswer: { carries: ['openRoute', 'unreadColumns', 'leftOutTaskNames', 'cutTexts', 'leftOutHyperlinkUrls'] },
        leavingOutBrokenSpots: { carries: ['openRoute'] },
        awaitingExportLimitationsAcceptance: { carries: ['writeForm'] },
        writingDocumentFile: { carries: ['fixBundle'] },
      },
      cells: {
        documentOpenAsked: {
          idle: [
            { guard: [{ in: 'confirmationStateMachine.notAsked' }], to: 'readingDocumentFile' },
            { guard: [{ in: 'confirmationStateMachine.questionAsked' }], to: 'idle', effect: { type: 'raiseNotification', reason: 'RS-27' } },
          ],
          readingDocumentFile: [
            { to: 'readingDocumentFile', effect: { type: 'raiseNotification', reason: 'RS-27' } },
          ],
          awaitingOpenChoice: [
            { to: 'awaitingOpenChoice', effect: { type: 'raiseNotification', reason: 'RS-27' } },
          ],
          awaitingDiscardAnswer: [
            { to: 'awaitingDiscardAnswer', effect: { type: 'raiseNotification', reason: 'RS-27' } },
          ],
          importingDocument: [
            { to: 'importingDocument', effect: { type: 'raiseNotification', reason: 'RS-27' } },
          ],
          awaitingMergeMapping: [
            { to: 'awaitingMergeMapping', effect: { type: 'raiseNotification', reason: 'RS-27' } },
          ],
          writingDocumentFile: [
            { to: 'writingDocumentFile', effect: { type: 'raiseNotification', reason: 'RS-27' } },
          ],
          awaitingBrokenSpotsAnswer: [
            { to: 'awaitingBrokenSpotsAnswer', effect: { type: 'raiseNotification', reason: 'RS-27' } },
          ],
          leavingOutBrokenSpots: [
            { to: 'leavingOutBrokenSpots', effect: { type: 'raiseNotification', reason: 'RS-27' } },
          ],
          awaitingImportLimitationsAcceptance: [
            { to: 'awaitingImportLimitationsAcceptance', effect: { type: 'raiseNotification', reason: 'RS-27' } },
          ],
          awaitingExportLimitationsAcceptance: [
            { to: 'awaitingExportLimitationsAcceptance', effect: { type: 'raiseNotification', reason: 'RS-27' } },
          ],
        },
        agentDocumentHanded: {
          idle: [
            { guard: [{ in: 'confirmationStateMachine.notAsked' }], to: 'readingDocumentFile' },
          ],
        },
        agentReopenAsked: {
          idle: [
            { guard: [{ in: 'confirmationStateMachine.notAsked' }], to: 'readingDocumentFile' },
          ],
        },
        documentFileWriteAsked: {
          idle: [
            { guard: [{ in: 'confirmationStateMachine.notAsked' }, { name: 'isMspdiExport', not: true }], to: 'writingDocumentFile', effect: 'writeDocumentFile' },
            { guard: [{ in: 'confirmationStateMachine.questionAsked' }], to: 'idle', effect: { type: 'raiseNotification', reason: 'RS-27' } },
            { guard: [{ in: 'confirmationStateMachine.notAsked' }, { name: 'isMspdiExport' }], to: 'awaitingExportLimitationsAcceptance', effect: { type: 'raiseFlowSurface', surfaceName: 'U-73' } },
          ],
          readingDocumentFile: [
            { to: 'readingDocumentFile', effect: { type: 'raiseNotification', reason: 'RS-27' } },
          ],
          awaitingOpenChoice: [
            { to: 'awaitingOpenChoice', effect: { type: 'raiseNotification', reason: 'RS-27' } },
          ],
          awaitingDiscardAnswer: [
            { to: 'awaitingDiscardAnswer', effect: { type: 'raiseNotification', reason: 'RS-27' } },
          ],
          importingDocument: [
            { to: 'importingDocument', effect: { type: 'raiseNotification', reason: 'RS-27' } },
          ],
          awaitingMergeMapping: [
            { to: 'awaitingMergeMapping', effect: { type: 'raiseNotification', reason: 'RS-27' } },
          ],
          writingDocumentFile: [
            { to: 'writingDocumentFile', effect: { type: 'raiseNotification', reason: 'RS-27' } },
          ],
          awaitingBrokenSpotsAnswer: [
            { to: 'awaitingBrokenSpotsAnswer', effect: { type: 'raiseNotification', reason: 'RS-27' } },
          ],
          leavingOutBrokenSpots: [
            { to: 'leavingOutBrokenSpots', effect: { type: 'raiseNotification', reason: 'RS-27' } },
          ],
          awaitingImportLimitationsAcceptance: [
            { to: 'awaitingImportLimitationsAcceptance', effect: { type: 'raiseNotification', reason: 'RS-27' } },
          ],
          awaitingExportLimitationsAcceptance: [
            { to: 'awaitingExportLimitationsAcceptance', effect: { type: 'raiseNotification', reason: 'RS-27' } },
          ],
        },
        documentFileRead: {
          readingDocumentFile: [
            { guard: [{ name: 'isReplaceWithoutChooser' }, { in: 'unsavedEditsStateMachine.editsUnsaved' }, { name: 'isMspdiDocument', not: true }], to: 'awaitingDiscardAnswer' },
            { guard: [{ name: 'isReplaceWithoutChooser' }, { in: 'unsavedEditsStateMachine.nothingUnsaved' }, { name: 'isMspdiDocument', not: true }], to: 'importingDocument' },
            { guard: [{ name: 'isBaselineRoute' }, { name: 'isMspdiDocument', not: true }], to: 'importingDocument' },
            { guard: [{ name: 'isAgentReopenRoute' }, { name: 'isReplacePermitted' }], to: 'importingDocument' },
            { guard: [{ name: 'isAgentReopenRoute' }, { name: 'isReplacePermitted', not: true }], to: 'idle' },
            { guard: [{ name: 'isReplaceWithoutChooser', not: true }, { name: 'isBaselineRoute', not: true }, { name: 'isAgentReopenRoute', not: true }, { name: 'isMspdiDocument', not: true }], to: 'awaitingOpenChoice', effect: { type: 'raiseFlowSurface', surfaceName: 'U-56' } },
            { guard: [{ name: 'isMspdiDocument' }, { name: 'isAgentReopenRoute', not: true }], to: 'awaitingImportLimitationsAcceptance', effect: { type: 'raiseFlowSurface', surfaceName: 'U-72' } },
          ],
          leavingOutBrokenSpots: [
            { guard: [{ name: 'isReplaceWithoutChooser' }, { in: 'unsavedEditsStateMachine.editsUnsaved' }], to: 'awaitingDiscardAnswer' },
            { guard: [{ name: 'isReplaceWithoutChooser' }, { in: 'unsavedEditsStateMachine.nothingUnsaved' }], to: 'importingDocument' },
            { guard: [{ name: 'isBaselineRoute' }], to: 'importingDocument' },
            { guard: [{ name: 'isReplaceWithoutChooser', not: true }, { name: 'isBaselineRoute', not: true }], to: 'awaitingOpenChoice', effect: { type: 'raiseFlowSurface', surfaceName: 'U-56' } },
          ],
        },
        documentOpenFailed: {
          readingDocumentFile: [
            { to: 'idle' },
          ],
          importingDocument: [
            { to: 'idle' },
          ],
          leavingOutBrokenSpots: [
            { to: 'idle' },
          ],
        },
        openChoiceAnswered: {
          awaitingOpenChoice: [
            { guard: [{ name: 'isReplaceChoice' }, { in: 'unsavedEditsStateMachine.editsUnsaved' }], to: 'awaitingDiscardAnswer' },
            { guard: [{ name: 'isReplaceChoice' }, { in: 'unsavedEditsStateMachine.nothingUnsaved' }], to: 'importingDocument' },
            { guard: [{ name: 'isReplaceChoice', not: true }], to: 'importingDocument' },
          ],
        },
        confirmationAnswered: {
          awaitingDiscardAnswer: [
            { guard: [{ name: 'isProceeding' }], to: 'importingDocument' },
            { guard: [{ name: 'isProceeding', not: true }], to: 'idle', effect: 'discardIncomingDocument' },
          ],
          writingDocumentFile: [
            { guard: [{ name: 'isOverwriteQuestion' }], to: 'writingDocumentFile', effect: 'answerOverwriteQuestion' },
          ],
          importingDocument: [
            { guard: [{ name: 'isBaselineQuestion' }], to: 'importingDocument', effect: 'answerBaselineQuestion' },
            { guard: [{ name: 'isMissingReferenceQuestion' }], to: 'importingDocument', effect: 'answerMissingReferenceQuestion' },
          ],
        },
        mergeMappingAsked: {
          importingDocument: [
            { to: 'awaitingMergeMapping', effect: { type: 'raiseFlowSurface', surfaceName: 'U-61' } },
          ],
        },
        mergeMappingAnswered: {
          awaitingMergeMapping: [
            { guard: [{ name: 'isImportCanceled' }], to: 'idle', effect: 'discardIncomingDocument' },
            { guard: [{ name: 'isImportCanceled', not: true }], to: 'importingDocument' },
          ],
          awaitingBrokenSpotsAnswer: [
            { to: 'idle', effect: 'discardIncomingDocument' },
          ],
        },
        flowSurfaceClosed: {
          awaitingOpenChoice: [
            { guard: [{ name: 'isOpenChooserSurface' }], to: 'idle', effect: 'discardIncomingDocument' },
          ],
          awaitingMergeMapping: [
            { guard: [{ name: 'isDifferenceReviewSurface' }], to: 'idle', effect: 'discardIncomingDocument' },
          ],
          awaitingBrokenSpotsAnswer: [
            { guard: [{ name: 'isDifferenceReviewSurface' }], to: 'idle', effect: 'discardIncomingDocument' },
          ],
          awaitingImportLimitationsAcceptance: [
            { guard: [{ name: 'isLimitationsSurface' }], to: 'idle', effect: 'discardIncomingDocument' },
          ],
          awaitingExportLimitationsAcceptance: [
            { guard: [{ name: 'isLimitationsSurface' }], to: 'idle' },
          ],
        },
        documentOpenApplied: {
          importingDocument: [
            { to: 'idle' },
          ],
        },
        documentFileSaved: {
          writingDocumentFile: [
            { to: 'idle', effect: 'issueDelayFixBundle' },
          ],
        },
        diagnosticFixBackupSaved: {
          writingDocumentFile: [
            { to: 'idle', effect: 'issueDelayFixBundle' },
          ],
        },
        documentFileWriteEnded: {
          writingDocumentFile: [
            { to: 'idle' },
          ],
        },
        brokenSpotsAsked: {
          readingDocumentFile: [
            { to: 'awaitingBrokenSpotsAnswer', effect: { type: 'raiseFlowSurface', surfaceName: 'U-61' } },
          ],
        },
        brokenSpotsAccepted: {
          awaitingBrokenSpotsAnswer: [
            { to: 'leavingOutBrokenSpots', effect: 'importIncomingDocument' },
          ],
        },
        limitationsAccepted: {
          awaitingImportLimitationsAcceptance: [
            { guard: [{ name: 'isReplaceWithoutChooser' }, { in: 'unsavedEditsStateMachine.editsUnsaved' }], to: 'awaitingDiscardAnswer' },
            { guard: [{ name: 'isReplaceWithoutChooser' }, { in: 'unsavedEditsStateMachine.nothingUnsaved' }], to: 'importingDocument' },
            { guard: [{ name: 'isBaselineRoute' }], to: 'importingDocument' },
            { guard: [{ name: 'isReplaceWithoutChooser', not: true }, { name: 'isBaselineRoute', not: true }, { name: 'isAgentReopenRoute', not: true }], to: 'awaitingOpenChoice', effect: { type: 'raiseFlowSurface', surfaceName: 'U-56' } },
          ],
          awaitingExportLimitationsAcceptance: [
            { to: 'writingDocumentFile', effect: 'writeDocumentFile' },
          ],
        },
      },
    },
    {
      name: 'confirmationStateMachine',
      holder: 'currentConfirmationState',
      states: {
        notAsked: {},
        questionAsked: { carries: ['question', 'owedAction'] },
      },
      cells: {
        changeQuestionRaised: {
          notAsked: [
            { to: 'questionAsked' },
          ],
        },
        newDocumentEntryPressed: {
          notAsked: [
            { guard: [{ in: 'unsavedEditsStateMachine.editsUnsaved' }], to: 'questionAsked' },
            { guard: [{ in: 'unsavedEditsStateMachine.nothingUnsaved' }], to: 'notAsked', effect: 'carryOutOwedAction' },
          ],
          questionAsked: [
            { to: 'questionAsked', effect: { type: 'raiseNotification', reason: 'RS-27' } },
          ],
        },
        grsResetEntryPressed: {
          notAsked: [
            { to: 'questionAsked' },
          ],
          questionAsked: [
            { to: 'questionAsked', effect: { type: 'raiseNotification', reason: 'RS-27' } },
          ],
        },
        openChoiceAnswered: {
          notAsked: [
            { guard: [{ name: 'isReplaceChoice' }, { in: 'fileOperationStateMachine.awaitingOpenChoice' }, { in: 'unsavedEditsStateMachine.editsUnsaved' }], to: 'questionAsked' },
          ],
          questionAsked: [
            { guard: [{ name: 'isReplaceChoice' }, { in: 'fileOperationStateMachine.awaitingOpenChoice' }, { in: 'unsavedEditsStateMachine.editsUnsaved' }], to: 'questionAsked' },
          ],
        },
        documentFileRead: {
          notAsked: [
            { guard: [{ name: 'isReplaceWithoutChooser' }, { in: 'fileOperationStateMachine.readingDocumentFile' }, { in: 'unsavedEditsStateMachine.editsUnsaved' }, { name: 'isMspdiDocument', not: true }], to: 'questionAsked' },
            { guard: [{ name: 'isReplaceWithoutChooser' }, { in: 'fileOperationStateMachine.leavingOutBrokenSpots' }, { in: 'unsavedEditsStateMachine.editsUnsaved' }], to: 'questionAsked' },
          ],
          questionAsked: [
            { guard: [{ name: 'isReplaceWithoutChooser' }, { in: 'fileOperationStateMachine.readingDocumentFile' }, { in: 'unsavedEditsStateMachine.editsUnsaved' }, { name: 'isMspdiDocument', not: true }], to: 'questionAsked' },
            { guard: [{ name: 'isReplaceWithoutChooser' }, { in: 'fileOperationStateMachine.leavingOutBrokenSpots' }, { in: 'unsavedEditsStateMachine.editsUnsaved' }], to: 'questionAsked' },
          ],
        },
        limitationsAccepted: {
          notAsked: [
            { guard: [{ name: 'isReplaceWithoutChooser' }, { in: 'fileOperationStateMachine.awaitingImportLimitationsAcceptance' }, { in: 'unsavedEditsStateMachine.editsUnsaved' }], to: 'questionAsked' },
          ],
          questionAsked: [
            { guard: [{ name: 'isReplaceWithoutChooser' }, { in: 'fileOperationStateMachine.awaitingImportLimitationsAcceptance' }, { in: 'unsavedEditsStateMachine.editsUnsaved' }], to: 'questionAsked' },
          ],
        },
        overwriteQuestionRaised: {
          notAsked: [
            { to: 'questionAsked' },
          ],
          questionAsked: [
            { to: 'questionAsked' },
          ],
        },
        baselineQuestionRaised: {
          notAsked: [
            { to: 'questionAsked' },
          ],
          questionAsked: [
            { to: 'questionAsked' },
          ],
        },
        missingReferenceQuestionRaised: {
          notAsked: [
            { to: 'questionAsked' },
          ],
          questionAsked: [
            { to: 'questionAsked' },
          ],
        },
        confirmationAnswered: {
          questionAsked: [
            { guard: [{ name: 'isProceeding' }, { name: 'isFileOperationQuestion', not: true }], to: 'notAsked', effect: 'carryOutOwedAction' },
            { guard: [{ name: 'isProceeding' }, { name: 'isFileOperationQuestion' }], to: 'notAsked' },
            { guard: [{ name: 'isProceeding', not: true }], to: 'notAsked' },
          ],
        },
      },
    },
    {
      name: 'unsavedEditsStateMachine',
      holder: 'currentUnsavedEditsState',
      states: {
        nothingUnsaved: {},
        editsUnsaved: {},
      },
      cells: {
        documentEditApplied: {
          nothingUnsaved: [
            { to: 'editsUnsaved' },
          ],
          editsUnsaved: [
            { guard: [{ name: 'isBackToSavedDocument' }], to: 'nothingUnsaved' },
          ],
        },
        documentOpenApplied: {
          nothingUnsaved: [
            { guard: [{ name: 'isReplaceChoice', not: true }], to: 'editsUnsaved' },
            { guard: [{ name: 'isReplaceChoice' }, { name: 'isHandedDocument' }], to: 'editsUnsaved' },
          ],
          editsUnsaved: [
            { guard: [{ name: 'isReplaceChoice' }, { name: 'isHandedDocument', not: true }], to: 'nothingUnsaved' },
          ],
        },
        documentFileSaved: {
          editsUnsaved: [
            { to: 'nothingUnsaved' },
          ],
        },
        newDocumentApplied: {
          editsUnsaved: [
            { to: 'nothingUnsaved' },
          ],
        },
        startupDocumentHeld: {
          editsUnsaved: [
            { to: 'nothingUnsaved' },
          ],
        },
      },
    },
  ],
  root: {
    documentFileSaved: [
      {},
    ],
    documentOpenApplied: [
      { guard: [{ name: 'hasAnythingToReport' }], effect: { type: 'raiseFlowSurface', surfaceName: 'U-62' } },
      { guard: [{ name: 'hasAnythingToReport', not: true }] },
    ],
    flowSurfaceClosed: [
      { guard: [{ name: 'isImportReportSurface' }] },
    ],
    newDocumentApplied: [
      {},
    ],
  },
  guards: {
    hasAnythingToReport: (_values, event) => FILE_FLOW_VALUES_GUARDS.hasAnythingToReport(event as Extract<FileFlowValuesEvent, { readonly type: 'documentOpenApplied' }>),
    isBackToSavedDocument: (_values, event) => FILE_FLOW_VALUES_GUARDS.isBackToSavedDocument(event as Extract<FileFlowValuesEvent, { readonly type: 'documentEditApplied' }>),
    isAgentReopenRoute: (values, _event) => FILE_FLOW_VALUES_GUARDS.isAgentReopenRoute(values),
    isBaselineRoute: (values, _event) => FILE_FLOW_VALUES_GUARDS.isBaselineRoute(values),
    isDifferenceReviewSurface: (_values, event) => FILE_FLOW_VALUES_GUARDS.isDifferenceReviewSurface(event as Extract<FileFlowValuesEvent, { readonly type: 'flowSurfaceClosed' }>),
    isFileOperationQuestion: (values, _event) => FILE_FLOW_VALUES_GUARDS.isFileOperationQuestion(values),
    isImportCanceled: (_values, event) => FILE_FLOW_VALUES_GUARDS.isImportCanceled(event as Extract<FileFlowValuesEvent, { readonly type: 'mergeMappingAnswered' }>),
    isImportReportSurface: (_values, event) => FILE_FLOW_VALUES_GUARDS.isImportReportSurface(event as Extract<FileFlowValuesEvent, { readonly type: 'flowSurfaceClosed' }>),
    isOpenChooserSurface: (_values, event) => FILE_FLOW_VALUES_GUARDS.isOpenChooserSurface(event as Extract<FileFlowValuesEvent, { readonly type: 'flowSurfaceClosed' }>),
    isOverwriteQuestion: (values, _event) => FILE_FLOW_VALUES_GUARDS.isOverwriteQuestion(values),
    isBaselineQuestion: (values, _event) => FILE_FLOW_VALUES_GUARDS.isBaselineQuestion(values),
    isMissingReferenceQuestion: (values, _event) => FILE_FLOW_VALUES_GUARDS.isMissingReferenceQuestion(values),
    isProceeding: (_values, event) => FILE_FLOW_VALUES_GUARDS.isProceeding(event as Extract<FileFlowValuesEvent, { readonly type: 'confirmationAnswered' }>),
    isReplaceChoice: (_values, event) => FILE_FLOW_VALUES_GUARDS.isReplaceChoice(event as Extract<FileFlowValuesEvent, { readonly type: 'openChoiceAnswered' | 'documentOpenApplied' }>),
    isHandedDocument: (_values, event) => FILE_FLOW_VALUES_GUARDS.isHandedDocument(event as Extract<FileFlowValuesEvent, { readonly type: 'documentOpenApplied' }>),
    isReplacePermitted: (_values, event) => FILE_FLOW_VALUES_GUARDS.isReplacePermitted(event as Extract<FileFlowValuesEvent, { readonly type: 'documentFileRead' }>),
    isReplaceWithoutChooser: (values, _event) => FILE_FLOW_VALUES_GUARDS.isReplaceWithoutChooser(values),
    isLimitationsSurface: (_values, event) => FILE_FLOW_VALUES_GUARDS.isLimitationsSurface(event as Extract<FileFlowValuesEvent, { readonly type: 'flowSurfaceClosed' }>),
    isMspdiDocument: (_values, event) => FILE_FLOW_VALUES_GUARDS.isMspdiDocument(event as Extract<FileFlowValuesEvent, { readonly type: 'documentFileRead' }>),
    isMspdiExport: (_values, event) => FILE_FLOW_VALUES_GUARDS.isMspdiExport(event as Extract<FileFlowValuesEvent, { readonly type: 'documentFileWriteAsked' }>),
  },
})

type FileFlowValuesTableParts = {
  readonly carried: {
    readonly 'fileOperationStateMachine.readingDocumentFile': (values: FileFlowValues, event: Extract<FileFlowValuesEvent, { readonly type: 'documentOpenAsked' | 'agentDocumentHanded' | 'agentReopenAsked' | 'documentFileWriteAsked' }>) => Pick<FileFlowValuesStateCarried, 'openRoute'>
    readonly 'fileOperationStateMachine.awaitingBrokenSpotsAnswer': (values: FileFlowValues, event: Extract<FileFlowValuesEvent, { readonly type: 'documentOpenAsked' | 'documentFileWriteAsked' | 'brokenSpotsAsked' }>) => Pick<FileFlowValuesStateCarried, 'openRoute'> & Partial<Pick<FileFlowValuesStateCarried, 'unreadColumns' | 'leftOutTaskNames' | 'cutTexts' | 'leftOutHyperlinkUrls'>>
    readonly 'fileOperationStateMachine.leavingOutBrokenSpots': (values: FileFlowValues, event: Extract<FileFlowValuesEvent, { readonly type: 'documentOpenAsked' | 'documentFileWriteAsked' | 'brokenSpotsAccepted' }>) => Pick<FileFlowValuesStateCarried, 'openRoute'>
    readonly 'fileOperationStateMachine.awaitingImportLimitationsAcceptance': (values: FileFlowValues, event: Extract<FileFlowValuesEvent, { readonly type: 'documentOpenAsked' | 'documentFileWriteAsked' | 'documentFileRead' }>) => Pick<FileFlowValuesStateCarried, 'openRoute'> & Partial<Pick<FileFlowValuesStateCarried, 'incomingFile' | 'question'>>
    readonly 'fileOperationStateMachine.writingDocumentFile': (values: FileFlowValues, event: Extract<FileFlowValuesEvent, { readonly type: 'documentOpenAsked' | 'documentFileWriteAsked' | 'confirmationAnswered' | 'limitationsAccepted' }>) => Pick<FileFlowValuesStateCarried, 'fixBundle'>
    readonly 'fileOperationStateMachine.awaitingExportLimitationsAcceptance': (values: FileFlowValues, event: Extract<FileFlowValuesEvent, { readonly type: 'documentOpenAsked' | 'documentFileWriteAsked' }>) => Pick<FileFlowValuesStateCarried, 'writeForm'>
    readonly 'confirmationStateMachine.questionAsked': (values: FileFlowValues, event: Extract<FileFlowValuesEvent, { readonly type: 'changeQuestionRaised' | 'newDocumentEntryPressed' | 'grsResetEntryPressed' | 'openChoiceAnswered' | 'documentFileRead' | 'limitationsAccepted' | 'overwriteQuestionRaised' | 'baselineQuestionRaised' | 'missingReferenceQuestionRaised' }>) => Pick<FileFlowValuesStateCarried, 'owedAction' | 'question'>
  }
  readonly effects: EffectBuilders<FileFlowValues, FileFlowValuesEvent, FileFlowValuesEffect, {
    readonly readDocumentFile: 'documentOpenAsked' | 'agentDocumentHanded' | 'agentReopenAsked'
    readonly writeDocumentFile: 'documentFileWriteAsked' | 'limitationsAccepted'
    readonly importIncomingDocument: 'documentFileRead' | 'openChoiceAnswered' | 'confirmationAnswered' | 'mergeMappingAnswered' | 'brokenSpotsAccepted' | 'limitationsAccepted'
    readonly discardIncomingDocument: 'confirmationAnswered' | 'mergeMappingAnswered' | 'flowSurfaceClosed'
    readonly answerOverwriteQuestion: 'confirmationAnswered'
    readonly answerBaselineQuestion: 'confirmationAnswered'
    readonly answerMissingReferenceQuestion: 'confirmationAnswered'
    readonly issueDelayFixBundle: 'documentFileSaved' | 'diagnosticFixBackupSaved'
    readonly carryOutOwedAction: 'newDocumentEntryPressed' | 'confirmationAnswered'
  }>
  readonly root: {
    readonly documentFileSaved: (branch: RootBranch<FileFlowValuesGuardName, FileFlowValuesEffect>, values: FileFlowValues, event: Extract<FileFlowValuesEvent, { readonly type: 'documentFileSaved' }>, after: FileFlowValues) => Partial<Pick<FileFlowValues, 'openedFileName' | 'droppedTaskNames' | 'skippedPredecessorLinks' | 'removedParentReferences' | 'skippedBaselines' | 'missingTaskNames' | 'exceptionDaysWithUnreadTimes' | 'reportedCounts'>>
    readonly documentOpenApplied: (branch: RootBranch<FileFlowValuesGuardName, FileFlowValuesEffect>, values: FileFlowValues, event: Extract<FileFlowValuesEvent, { readonly type: 'documentOpenApplied' }>, after: FileFlowValues) => Partial<Pick<FileFlowValues, 'openedFileName' | 'droppedTaskNames' | 'skippedPredecessorLinks' | 'removedParentReferences' | 'skippedBaselines' | 'missingTaskNames' | 'exceptionDaysWithUnreadTimes' | 'reportedCounts'>>
    readonly flowSurfaceClosed: (branch: RootBranch<FileFlowValuesGuardName, FileFlowValuesEffect>, values: FileFlowValues, event: Extract<FileFlowValuesEvent, { readonly type: 'flowSurfaceClosed' }>, after: FileFlowValues) => Partial<Pick<FileFlowValues, 'openedFileName' | 'droppedTaskNames' | 'skippedPredecessorLinks' | 'removedParentReferences' | 'skippedBaselines' | 'missingTaskNames' | 'exceptionDaysWithUnreadTimes' | 'reportedCounts'>>
    readonly newDocumentApplied: (branch: RootBranch<FileFlowValuesGuardName, FileFlowValuesEffect>, values: FileFlowValues, event: Extract<FileFlowValuesEvent, { readonly type: 'newDocumentApplied' }>, after: FileFlowValues) => Partial<Pick<FileFlowValues, 'openedFileName' | 'droppedTaskNames' | 'skippedPredecessorLinks' | 'removedParentReferences' | 'skippedBaselines' | 'missingTaskNames' | 'exceptionDaysWithUnreadTimes' | 'reportedCounts'>>
  }
}
// </generated>

type FileFlowStep = Step<FileFlowValues, FileFlowValuesEffect>

const NO_TASK_NAMES: readonly (string | null)[] = Object.freeze([])

const NO_SKIPPED_LINKS: FileFlowValuesStateCarried['skippedPredecessorLinks'] = Object.freeze([])

const NO_REPORTED_COUNTS: FileFlowValuesStateCarried['reportedCounts'] = Object.freeze([])

const NO_REMOVED_PARENTS: FileFlowValuesStateCarried['removedParentReferences'] = Object.freeze([])

const NO_SKIPPED_BASELINES: FileFlowValuesStateCarried['skippedBaselines'] = Object.freeze([])

const NO_EXCEPTION_DAYS: FileFlowValuesStateCarried['exceptionDaysWithUnreadTimes'] = Object.freeze([])

const START_NEW_DOCUMENT: FileFlowOwedAction = Object.freeze({ kind: 'startNewDocument' })

const RESET_GRS: FileFlowOwedAction = Object.freeze({ kind: 'resetGrs' })

export const emptyFileFlowValues: FileFlowValues = {
  ...FILE_FLOW_VALUES_INITIAL_AXES,
  openedFileName: null,
  droppedTaskNames: NO_TASK_NAMES,
  skippedPredecessorLinks: NO_SKIPPED_LINKS,
  removedParentReferences: NO_REMOVED_PARENTS,
  skippedBaselines: NO_SKIPPED_BASELINES,
  missingTaskNames: NO_TASK_NAMES,
  exceptionDaysWithUnreadTimes: NO_EXCEPTION_DAYS,
  reportedCounts: NO_REPORTED_COUNTS,
}

/** @purity pure */
function emptied<T>(list: readonly T[], empty: readonly T[]): readonly T[] {
  return list.length === 0 ? list : empty
}

// Why: a refusing move onto the same state keeps the road it was opened by (xBuiltCarries); only three states carry one.
/** @purity pure */
function openRouteHeld(operation: FileOperationState): FileFlowOpenRoute | null {
  const kind = operation.kind
  return kind === 'readingDocumentFile' || kind === 'awaitingBrokenSpotsAnswer' || kind === 'leavingOutBrokenSpots'
    || kind === 'awaitingImportLimitationsAcceptance' ? operation.openRoute : null
}

/** @purity pure */
function importLimitationsHeld(
  operation: FileOperationState,
): Extract<FileOperationState, { readonly kind: 'awaitingImportLimitationsAcceptance' }> | null {
  return operation.kind === 'awaitingImportLimitationsAcceptance' ? operation : null
}

/** @purity pure */
function exportLimitationsHeld(
  operation: FileOperationState,
): Extract<FileOperationState, { readonly kind: 'awaitingExportLimitationsAcceptance' }> | null {
  return operation.kind === 'awaitingExportLimitationsAcceptance' ? operation : null
}

/** @purity pure */
function writingHeld(operation: FileOperationState): Extract<FileOperationState, { readonly kind: 'writingDocumentFile' }> | null {
  return operation.kind === 'writingDocumentFile' ? operation : null
}

// Why: a refused entry keeps the question shown, and a proceeding answer carries out what that question owes.
/** @purity pure */
function questionHeld(confirmation: ConfirmationState): Extract<ConfirmationState, { readonly kind: 'questionAsked' }> | null {
  return confirmation.kind === 'questionAsked' ? confirmation : null
}

// Why: the openRoute guards of each refusing move come from the state before it, so a lost road is a broken table, not a fallback.
/** @purity pure */
function heldOpenRouteOf(values: FileFlowValues): FileFlowOpenRoute {
  const openRoute = openRouteHeld(values.currentFileOperationState)
  if (openRoute === null) throw new Error('fileFlow: a broken-spots state was entered from a state that carries no open road')
  return openRoute
}

/** @purity pure */
function isWriteBeforeFix(writeForm: FileFlowWriteForm): boolean {
  return writeForm.kind === 'beforeFixOverwrite' || writeForm.kind === 'beforeFixBackup'
}

// Spec: IMPS-1053, IMPS-1054, IMPS-986, OP-4, QN-5, OP-13, OP-19
/** @purity pure */
function askedQuestionOf(
  values: FileFlowValues,
  event: Parameters<FileFlowValuesTableParts['carried']['confirmationStateMachine.questionAsked']>[1],
): Pick<FileFlowValuesStateCarried, 'question' | 'owedAction'> {
  const held = questionHeld(values.currentConfirmationState)
  switch (event.type) {
    case 'changeQuestionRaised':
      return { question: event.question, owedAction: event.owedAction }
    case 'newDocumentEntryPressed':
      return held ?? { question: event.question, owedAction: START_NEW_DOCUMENT }
    case 'grsResetEntryPressed':
      return held ?? { question: event.question, owedAction: RESET_GRS }
    case 'limitationsAccepted':
      return { question: heldImportLimitationsOf(values).question, owedAction: null }
    default:
      // Why: a file operation's question owes nothing, and a second question replaces the first (CR-460 section 8).
      return { question: event.question, owedAction: null }
  }
}

/** @purity pure */
function openRouteAskedBy(event: Extract<FileFlowValuesEvent, { readonly type: 'documentOpenAsked' | 'agentDocumentHanded' | 'agentReopenAsked' | 'documentFileWriteAsked' }>): FileFlowOpenRoute {
  if (event.type === 'documentOpenAsked') return event.openRoute
  return event.type === 'agentReopenAsked' ? 'agentReopen' : 'handed'
}

// Why: the agentReopen road replaces as the reopen and the drop do, though the table keeps it apart from isReplaceWithoutChooser.
/** @purity pure */
function isReplacedWithoutChooser(values: FileFlowValues): boolean {
  return FILE_FLOW_VALUES_GUARDS.isReplaceWithoutChooser(values) || FILE_FLOW_VALUES_GUARDS.isAgentReopenRoute(values)
}

// Why: the OK of U-72 carries nothing, so the road, the file and the QN-5 question come from the state it leaves (OP-24).
/** @purity pure */
function heldImportLimitationsOf(
  values: FileFlowValues,
): Extract<FileOperationState, { readonly kind: 'awaitingImportLimitationsAcceptance' }> {
  const held = importLimitationsHeld(values.currentFileOperationState)
  if (held === null) throw new Error('fileFlow: the U-72 OK was taken outside awaitingImportLimitationsAcceptance')
  return held
}

// Spec: OP-24, IMPS-1033
/** @purity pure */
function heldExportWriteFormOf(values: FileFlowValues): FileFlowWriteForm {
  const held = exportLimitationsHeld(values.currentFileOperationState)
  if (held === null) throw new Error('fileFlow: the U-73 OK was taken outside awaitingExportLimitationsAcceptance')
  return held.writeForm
}

// Spec: T-290, OP-3, OP-4, OP-15, MM-1, MM-2, MM-4, FR-382, IC-170, RD-4, IMPS-2015, IMPS-2016, IMPS-2020
/** @purity pure */
function importAnswerOf(
  values: FileFlowValues,
  event: Parameters<FileFlowValuesTableParts['effects']['importIncomingDocument']>[1],
): FileFlowImportAnswer {
  switch (event.type) {
    case 'documentFileRead':
    case 'limitationsAccepted':
      return { kind: 'openChoice', openChoice: isReplacedWithoutChooser(values) ? 'replace' : 'baseline' }
    case 'openChoiceAnswered':
      return { kind: 'openChoice', openChoice: event.openChoice }
    case 'confirmationAnswered':
      return { kind: 'openChoice', openChoice: 'replace' }
    case 'mergeMappingAnswered':
      return { kind: 'mergeMapping', mergeMapping: event.mergeMapping }
    case 'brokenSpotsAccepted':
      return { kind: 'brokenSpotsLeftOut' }
  }
}

// Why: isFileOperationQuestion keeps a question that owes nothing off the carrying branch, so a missing owed action is a broken table.
/** @purity pure */
function owedActionOf(values: FileFlowValues, event: Parameters<FileFlowValuesTableParts['effects']['carryOutOwedAction']>[1]): FileFlowOwedAction {
  if (event.type === 'newDocumentEntryPressed') return START_NEW_DOCUMENT
  const owedAction = questionHeld(values.currentConfirmationState)?.owedAction ?? null
  if (owedAction === null) throw new Error('fileFlow: a proceeding answer carried out a question that owes nothing')
  return owedAction
}

// Why: only a write before a fix carries the bundle on (FR-155); any other carries null.
/** @purity pure */
function writtenFixBundleOf(
  values: FileFlowValues,
  event: Parameters<FileFlowValuesTableParts['carried']['fileOperationStateMachine.writingDocumentFile']>[1],
): Pick<FileFlowValuesStateCarried, 'fixBundle'> {
  const held = writingHeld(values.currentFileOperationState)
  if (held !== null) return { fixBundle: held.fixBundle }
  return { fixBundle: event.type === 'documentFileWriteAsked' && isWriteBeforeFix(event.writeForm) ? event.fixBundle : null }
}

// Spec: OP-24
/** @purity pure */
function importLimitationsCarriedOf(
  values: FileFlowValues,
  event: Parameters<FileFlowValuesTableParts['carried']['fileOperationStateMachine.awaitingImportLimitationsAcceptance']>[1],
): ReturnType<FileFlowValuesTableParts['carried']['fileOperationStateMachine.awaitingImportLimitationsAcceptance']> {
  const openRoute = heldOpenRouteOf(values)
  return event.type === 'documentFileRead' ? { openRoute, incomingFile: event.incomingFile, question: event.question } : { openRoute }
}

// Why: a second write asked while U-73 waits is refused and keeps the form chosen first (xBuiltCarries).
/** @purity pure */
function exportLimitationsCarriedOf(
  values: FileFlowValues,
  event: Parameters<FileFlowValuesTableParts['carried']['fileOperationStateMachine.awaitingExportLimitationsAcceptance']>[1],
): Pick<FileFlowValuesStateCarried, 'writeForm'> {
  const held = exportLimitationsHeld(values.currentFileOperationState)
  if (held !== null) return { writeForm: held.writeForm }
  if (event.type !== 'documentFileWriteAsked') throw new Error('fileFlow: U-73 was raised by no write')
  return { writeForm: event.writeForm }
}

// Why: a landing that carries no name keeps the one shown, as today's open road does (DFC-574).
/** @purity pure */
function landedRootOf(
  values: FileFlowValues,
  event: Parameters<FileFlowValuesTableParts['root']['documentOpenApplied']>[2],
): Partial<FileFlowValues> {
  const openedFileName = event.openedFileName ?? values.openedFileName
  if (!FILE_FLOW_VALUES_GUARDS.hasAnythingToReport(event)) return { openedFileName }
  return {
    openedFileName,
    droppedTaskNames: event.droppedTaskNames,
    skippedPredecessorLinks: event.skippedPredecessorLinks,
    removedParentReferences: event.removedParentReferences,
    skippedBaselines: event.skippedBaselines,
    missingTaskNames: event.missingTaskNames,
    exceptionDaysWithUnreadTimes: event.exceptionDaysWithUnreadTimes,
    reportedCounts: event.reportedCounts,
  }
}

// Spec: T-290, SF-12, SF-15, SF-16, IC-52, IN-4, IMPS-647, IMPS-648, IMPS-980, IMPS-981, IMPS-471, IMPS-472, IMPS-1133, IMPS-1056
const FILE_FLOW_PARTS: FileFlowValuesTableParts = {
  carried: {
    'fileOperationStateMachine.readingDocumentFile': (values, event) => ({
      openRoute: openRouteHeld(values.currentFileOperationState) ?? openRouteAskedBy(event),
    }),
    'fileOperationStateMachine.awaitingBrokenSpotsAnswer': (values) => ({ openRoute: heldOpenRouteOf(values) }),
    'fileOperationStateMachine.leavingOutBrokenSpots': (values) => ({ openRoute: heldOpenRouteOf(values) }),
    'fileOperationStateMachine.awaitingImportLimitationsAcceptance': importLimitationsCarriedOf,
    'fileOperationStateMachine.writingDocumentFile': writtenFixBundleOf,
    'fileOperationStateMachine.awaitingExportLimitationsAcceptance': exportLimitationsCarriedOf,
    'confirmationStateMachine.questionAsked': askedQuestionOf,
  },
  effects: {
    readDocumentFile: (_values, event) => ({ type: 'readDocumentFile', openRoute: openRouteAskedBy(event) }),
    writeDocumentFile: (values, event) => ({
      type: 'writeDocumentFile',
      writeForm: event.type === 'limitationsAccepted' ? heldExportWriteFormOf(values) : event.writeForm,
    }),
    importIncomingDocument: (values, event) => ({ type: 'importIncomingDocument', answer: importAnswerOf(values, event) }),
    answerOverwriteQuestion: (_values, event) => ({ type: 'answerOverwriteQuestion', isProceeding: event.isProceeding }),
    answerBaselineQuestion: (_values, event) => ({ type: 'answerBaselineQuestion', isProceeding: event.isProceeding }),
    answerMissingReferenceQuestion: (_values, event) => ({ type: 'answerMissingReferenceQuestion', isProceeding: event.isProceeding }),
    issueDelayFixBundle: (values) => ({ type: 'issueDelayFixBundle', fixBundle: writingHeld(values.currentFileOperationState)?.fixBundle ?? null }),
    carryOutOwedAction: (values, event) => ({ type: 'carryOutOwedAction', owedAction: owedActionOf(values, event) }),
  },
  root: {
    // Why: a save that carries no name keeps the one shown (DFC-574).
    documentFileSaved: (_branch, values, event) => ({ openedFileName: event.openedFileName ?? values.openedFileName }),
    documentOpenApplied: (_branch, values, event) => landedRootOf(values, event),
    flowSurfaceClosed: (_branch, values) => ({
      droppedTaskNames: emptied(values.droppedTaskNames, NO_TASK_NAMES),
      skippedPredecessorLinks: emptied(values.skippedPredecessorLinks, NO_SKIPPED_LINKS),
      removedParentReferences: emptied(values.removedParentReferences, NO_REMOVED_PARENTS),
      skippedBaselines: emptied(values.skippedBaselines, NO_SKIPPED_BASELINES),
      missingTaskNames: emptied(values.missingTaskNames, NO_TASK_NAMES),
      exceptionDaysWithUnreadTimes: emptied(values.exceptionDaysWithUnreadTimes, NO_EXCEPTION_DAYS),
      reportedCounts: emptied(values.reportedCounts, NO_REPORTED_COUNTS),
    }),
    newDocumentApplied: () => ({ openedFileName: null }),
  },
}

// Spec: SF-2, SF-8, SF-12, T-290, OP-2, OP-8, OP-13, MG-9a, IMPS-900, IMPS-2014, IMPS-2017, FR-100, ZE-4, IMPS-978, IMPS-979, IMPS-1404
/** @purity pure */
export function stepFileFlowValues(values: FileFlowValues, event: FileFlowValuesEvent): FileFlowStep {
  return stepByTable(REGION_TABLE, FILE_FLOW_PARTS, values, event)
}
