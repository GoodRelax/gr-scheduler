// File: AdvanceScreenSession: FileFlowValues: the file-operation and question region of the session and its transitions.
// @unit      UF-89   (docs/spec/05-07-design.md, table T-075)
// @component AdvanceScreenSession, layer UseCase (table T-062)
// @purity    pure
// Generated region below the carried-value types: docs/spec/_source/state-machines.json. Do not edit by hand; npm run gen.

import type { DocumentCommand } from '../edit-document/edit-document'
import { QUESTION_DISPLAY_OF_ROW } from './notice-values'
import { NO_EFFECTS, unchanged, type Step } from './session-step'

// Why: the file store's OpenRoute plus the Agent API hand-over; UseCase may not read an Adapter type (table T-061).
export type FileFlowOpenRoute = 'chooser' | 'drop' | 'reopen' | 'baseline' | 'handed'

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
  // Why: present only when another incoming task lands on the same current task by origin (MG-3).
  readonly originMatchedName?: string | null
}

export type FileFlowWriteForm =
  | { readonly kind: 'save' }
  | { readonly kind: 'export'; readonly format: string }
  | { readonly kind: 'beforeFixOverwrite' }
  | { readonly kind: 'beforeFixBackup' }
  | { readonly kind: 'delayReportExport' | 'delayFixRecordExport'; readonly text: string; readonly suggestedFileName: string }

// Why: the rows of the fix proposals (FR-155), carried opaquely; the shell issues them, so no edge to Schedule.
export type FileFlowFixBundle = readonly { readonly fixRow: string }[]

export interface FileFlowQuestion {
  readonly manner: string
  readonly question: 'QN-1' | 'QN-2' | 'QN-3' | 'QN-4' | 'QN-5' | 'QN-10' | 'QN-11' | 'QN-14' | 'QN-15' | 'QN-16' | 'QN-17' | 'QN-18' | 'QN-19' | 'QN-20'
  readonly items: readonly { readonly name: string | null; readonly isShownOnAnotherTaskGroup: boolean }[]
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

export type FileFlowSurfaceName = 'U-56' | 'U-61' | 'U-62'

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

// Spec: RS-114, IMPS-2117
export interface FileFlowExceptionDay {
  readonly fromDate: string
  readonly name: string | null
}

export interface FileFlowValuesStateCarried {
  readonly incomingFile: FileFlowIncomingFile
  readonly openedFileName: string | null
  readonly droppedTaskNames: readonly (string | null)[]
  readonly missingTaskNames: readonly (string | null)[]
  readonly exceptionDaysWithUnreadTimes: readonly FileFlowExceptionDay[]
  readonly reportedCounts: readonly { readonly reason: string; readonly count: number }[]
  readonly openRoute: FileFlowOpenRoute
  readonly mergeCandidates: readonly FileFlowMergeCandidate[]
  readonly unreadColumns: readonly string[]
  readonly leftOutTaskNames: readonly (string | null)[]
  readonly question: FileFlowQuestion
  // Why: null is a question a file operation raised; its answer is carried on by that machine.
  readonly owedAction: FileFlowOwedAction | null
  readonly fixBundle: FileFlowFixBundle | null
}

export interface FileFlowValuesEventCarried {
  readonly openRoute: Exclude<FileFlowOpenRoute, 'handed'>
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
  readonly missingTaskNames: FileFlowValuesStateCarried['missingTaskNames']
  readonly exceptionDaysWithUnreadTimes: FileFlowValuesStateCarried['exceptionDaysWithUnreadTimes']
  readonly reportedCounts: FileFlowValuesStateCarried['reportedCounts']
  readonly openedFileName: string | null
  readonly mergeCandidates: FileFlowValuesStateCarried['mergeCandidates']
  readonly unreadColumns: FileFlowValuesStateCarried['unreadColumns']
  readonly leftOutTaskNames: FileFlowValuesStateCarried['leftOutTaskNames']
  readonly fixBundle: FileFlowFixBundle | null
}

type NoPayload = Readonly<Record<never, never>>

interface FileFlowValuesEffectPayloads {
  readonly raiseFlowSurface: { readonly surfaceName: FileFlowSurfaceName }
  readonly readDocumentFile: { readonly openRoute: FileFlowOpenRoute }
  readonly raiseNotice: { readonly reason: 'RS-27' }
  readonly writeDocumentFile: { readonly writeForm: FileFlowWriteForm }
  readonly importIncomingDocument: { readonly answer: FileFlowImportAnswer }
  readonly discardIncomingDocument: NoPayload
  readonly answerOverwriteQuestion: { readonly isProceeding: boolean }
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
  | 'fileOperationStateMachine.awaitingOpenChoice'
  | 'fileOperationStateMachine.awaitingDiscardAnswer'
  | 'fileOperationStateMachine.importingDocument'
  | 'fileOperationStateMachine.awaitingMergeMapping'
  | 'fileOperationStateMachine.awaitingBrokenSpotsAnswer'
  | 'fileOperationStateMachine.leavingOutBrokenSpots'
  | 'fileOperationStateMachine.writingDocumentFile'
  | 'confirmationStateMachine.notAsked'
  | 'confirmationStateMachine.questionAsked'
  | 'unsavedEditsStateMachine.nothingUnsaved'
  | 'unsavedEditsStateMachine.editsUnsaved'

export type FileOperationState =
  | { readonly kind: 'idle' }
  | { readonly kind: 'readingDocumentFile'; readonly openRoute: FileFlowValuesStateCarried['openRoute'] }
  | { readonly kind: 'awaitingOpenChoice'; readonly incomingFile: FileFlowValuesStateCarried['incomingFile'] }
  | { readonly kind: 'awaitingDiscardAnswer' }
  | { readonly kind: 'importingDocument' }
  | { readonly kind: 'awaitingMergeMapping'; readonly mergeCandidates: FileFlowValuesStateCarried['mergeCandidates']; readonly unreadColumns: FileFlowValuesStateCarried['unreadColumns'] }
  | { readonly kind: 'awaitingBrokenSpotsAnswer'; readonly openRoute: FileFlowValuesStateCarried['openRoute']; readonly unreadColumns: FileFlowValuesStateCarried['unreadColumns']; readonly leftOutTaskNames: FileFlowValuesStateCarried['leftOutTaskNames'] }
  | { readonly kind: 'leavingOutBrokenSpots'; readonly openRoute: FileFlowValuesStateCarried['openRoute'] }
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
  readonly missingTaskNames: FileFlowValuesStateCarried['missingTaskNames']
  readonly exceptionDaysWithUnreadTimes: FileFlowValuesStateCarried['exceptionDaysWithUnreadTimes']
  readonly reportedCounts: FileFlowValuesStateCarried['reportedCounts']
  readonly currentFileOperationState: FileOperationState
  readonly currentConfirmationState: ConfirmationState
  readonly currentUnsavedEditsState: UnsavedEditsState
}

export type FileFlowValuesAxes = Omit<FileFlowValues, 'openedFileName' | 'droppedTaskNames' | 'missingTaskNames' | 'exceptionDaysWithUnreadTimes' | 'reportedCounts'>

export type FileFlowValuesEvent =
  | { readonly type: 'documentOpenAsked'; readonly openRoute: FileFlowValuesEventCarried['openRoute'] }
  | { readonly type: 'agentDocumentHanded' }
  | { readonly type: 'documentFileWriteAsked'; readonly writeForm: FileFlowValuesEventCarried['writeForm']; readonly fixBundle: FileFlowValuesEventCarried['fixBundle'] }
  | { readonly type: 'openChoiceAnswered'; readonly openChoice: FileFlowValuesEventCarried['openChoice']; readonly question: FileFlowValuesEventCarried['question'] }
  | { readonly type: 'mergeMappingAnswered'; readonly mergeMapping: FileFlowValuesEventCarried['mergeMapping'] }
  | { readonly type: 'confirmationAnswered'; readonly isProceeding: FileFlowValuesEventCarried['isProceeding'] }
  | { readonly type: 'changeQuestionRaised'; readonly question: FileFlowValuesEventCarried['question']; readonly owedAction: FileFlowValuesEventCarried['owedAction'] }
  | { readonly type: 'newDocumentEntryPressed'; readonly question: FileFlowValuesEventCarried['question'] }
  | { readonly type: 'grsResetEntryPressed'; readonly question: FileFlowValuesEventCarried['question'] }
  | { readonly type: 'flowSurfaceClosed'; readonly surfaceName: FileFlowValuesEventCarried['surfaceName'] }
  | { readonly type: 'documentFileRead'; readonly question: FileFlowValuesEventCarried['question']; readonly incomingFile: FileFlowValuesEventCarried['incomingFile'] }
  | { readonly type: 'documentOpenFailed' }
  | { readonly type: 'mergeMappingAsked'; readonly mergeCandidates: FileFlowValuesEventCarried['mergeCandidates']; readonly unreadColumns: FileFlowValuesEventCarried['unreadColumns'] }
  | { readonly type: 'brokenSpotsAsked'; readonly unreadColumns: FileFlowValuesEventCarried['unreadColumns']; readonly leftOutTaskNames: FileFlowValuesEventCarried['leftOutTaskNames'] }
  | { readonly type: 'brokenSpotsAccepted' }
  | { readonly type: 'documentOpenLanded'; readonly droppedTaskNames: FileFlowValuesEventCarried['droppedTaskNames']; readonly missingTaskNames: FileFlowValuesEventCarried['missingTaskNames']; readonly exceptionDaysWithUnreadTimes: FileFlowValuesEventCarried['exceptionDaysWithUnreadTimes']; readonly reportedCounts: FileFlowValuesEventCarried['reportedCounts']; readonly openedFileName: FileFlowValuesEventCarried['openedFileName']; readonly openChoice: FileFlowValuesEventCarried['openChoice'] }
  | { readonly type: 'overwriteQuestionRaised'; readonly question: FileFlowValuesEventCarried['question'] }
  | { readonly type: 'documentFileSaved'; readonly openedFileName: FileFlowValuesEventCarried['openedFileName'] }
  | { readonly type: 'diagnosticFixBackupSaved' }
  | { readonly type: 'documentFileWriteEnded' }
  | { readonly type: 'documentEditLanded'; readonly isBackToSavedDocument: FileFlowValuesEventCarried['isBackToSavedDocument'] }
  | { readonly type: 'newDocumentLanded' }
  | { readonly type: 'startupDocumentHeld' }

export type FileFlowValuesEffectName =
  | 'raiseFlowSurface'
  | 'readDocumentFile'
  | 'raiseNotice'
  | 'writeDocumentFile'
  | 'importIncomingDocument'
  | 'discardIncomingDocument'
  | 'answerOverwriteQuestion'
  | 'issueDelayFixBundle'
  | 'carryOutOwedAction'

export type FileFlowValuesGuardName =
  | 'hasAnythingToReport'
  | 'isBackToSavedDocument'
  | 'isBaselineRoute'
  | 'isDifferenceReviewSurface'
  | 'isFileOperationQuestion'
  | 'isImportCanceled'
  | 'isImportReportSurface'
  | 'isOpenChooserSurface'
  | 'isOverwriteQuestion'
  | 'isProceeding'
  | 'isReplaceChoice'
  | 'isReplaceWithoutChooser'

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
  hasAnythingToReport: (event: Extract<FileFlowValuesEvent, { readonly type: 'documentOpenLanded' }>): boolean =>
    (event.droppedTaskNames?.length ?? NaN) > 0
      || (event.missingTaskNames?.length ?? NaN) > 0
      || (event.exceptionDaysWithUnreadTimes?.length ?? NaN) > 0
      || (event.reportedCounts?.length ?? NaN) > 0,
  isBackToSavedDocument: (event: Extract<FileFlowValuesEvent, { readonly type: 'documentEditLanded' }>): boolean =>
    event.isBackToSavedDocument,
  isBaselineRoute: (values: FileFlowValues): boolean => {
    const fileOperationOpenRoute =
      values.currentFileOperationState.kind === 'readingDocumentFile' ? values.currentFileOperationState.openRoute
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
    return (['QN-4', 'QN-20'] as readonly unknown[]).includes(confirmationQuestion?.question)
  },
  isProceeding: (event: Extract<FileFlowValuesEvent, { readonly type: 'confirmationAnswered' }>): boolean =>
    event.isProceeding,
  isReplaceChoice: (event: Extract<FileFlowValuesEvent, { readonly type: 'openChoiceAnswered' | 'documentOpenLanded' }>): boolean =>
    event.openChoice === 'replace',
  isReplaceWithoutChooser: (values: FileFlowValues): boolean => {
    const fileOperationOpenRoute =
      values.currentFileOperationState.kind === 'readingDocumentFile' ? values.currentFileOperationState.openRoute
      : values.currentFileOperationState.kind === 'awaitingBrokenSpotsAnswer' ? values.currentFileOperationState.openRoute
      : values.currentFileOperationState.kind === 'leavingOutBrokenSpots' ? values.currentFileOperationState.openRoute
      : null
    return (fileOperationOpenRoute === 'reopen') || (fileOperationOpenRoute === 'drop')
  },
}
// </generated>

type FileFlowStep = Step<FileFlowValues, FileFlowValuesEffect>

type EventOf<T extends FileFlowValuesEvent['type']> = Extract<FileFlowValuesEvent, { readonly type: T }>

type Effects = readonly FileFlowValuesEffect[]

const NO_TASK_NAMES: readonly (string | null)[] = Object.freeze([])

const NO_REPORTED_COUNTS: FileFlowValuesStateCarried['reportedCounts'] = Object.freeze([])

const NO_EXCEPTION_DAYS: FileFlowValuesStateCarried['exceptionDaysWithUnreadTimes'] = Object.freeze([])

const IDLE = FILE_FLOW_VALUES_INITIAL_AXES.currentFileOperationState

const NOT_ASKED = FILE_FLOW_VALUES_INITIAL_AXES.currentConfirmationState

const NOTHING_UNSAVED = FILE_FLOW_VALUES_INITIAL_AXES.currentUnsavedEditsState

const EDITS_UNSAVED: UnsavedEditsState = { kind: 'editsUnsaved' }

export const emptyFileFlowValues: FileFlowValues = {
  ...FILE_FLOW_VALUES_INITIAL_AXES,
  openedFileName: null,
  droppedTaskNames: NO_TASK_NAMES,
  missingTaskNames: NO_TASK_NAMES,
  exceptionDaysWithUnreadTimes: NO_EXCEPTION_DAYS,
  reportedCounts: NO_REPORTED_COUNTS,
}

/** @purity pure */
function isQuestionAsked(values: FileFlowValues): boolean {
  return values.currentConfirmationState.kind === 'questionAsked'
}

/** @purity pure */
function emptied(names: readonly (string | null)[]): readonly (string | null)[] {
  return names.length === 0 ? names : NO_TASK_NAMES
}

// Spec: IMPS-1053, IMPS-1054
/** @purity pure */
function isAskedNow(values: FileFlowValues, question: FileFlowQuestion): boolean {
  return QUESTION_DISPLAY_OF_ROW[question.question] === 'ask' || values.currentUnsavedEditsState.kind === 'editsUnsaved'
}

// Spec: OP-4, QN-5, RD-4, IMPS-1054
/** @purity pure */
function discardAskedWhenUnsaved(values: FileFlowValues, question: FileFlowQuestion): FileFlowStep {
  if (isAskedNow(values, question)) return discardAsked(values, question)
  const importing: FileOperationState = { kind: 'importingDocument' }
  const answer: FileFlowImportAnswer = { kind: 'openChoice', openChoice: 'replace' }
  return combined(values, { currentFileOperationState: importing }, [{ type: 'importIncomingDocument', answer }])
}

// Why: a machine already in the wanted kind keeps its reference (SF-3).
/** @purity pure */
function unsavedEditsMoved(current: UnsavedEditsState, next: UnsavedEditsState): UnsavedEditsState {
  return current.kind === next.kind ? current : next
}

// Why: every part the event leaves alone keeps its reference, and so does the region (SD-3, SF-3).
/** @purity pure */
function combined(values: FileFlowValues, moves: Partial<FileFlowValues>, effects: Effects): FileFlowStep {
  const keys = Object.keys(moves) as (keyof FileFlowValues)[]
  if (keys.some((key) => moves[key] !== values[key])) return { state: { ...values, ...moves }, effects }
  if (effects.length === 0) return unchanged(values)
  return { state: values, effects }
}

/** @purity pure */
function refused(values: FileFlowValues): FileFlowStep {
  return { state: values, effects: [{ type: 'raiseNotice', reason: 'RS-27' }] }
}

/** @purity pure */
function asked(question: FileFlowQuestion, owedAction: FileFlowOwedAction | null): ConfirmationState {
  return { kind: 'questionAsked', question, owedAction }
}

// Spec: OP-4, QN-5
/** @purity pure */
function discardAsked(values: FileFlowValues, question: FileFlowQuestion): FileFlowStep {
  const discarding: FileOperationState = { kind: 'awaitingDiscardAnswer' }
  return combined(values, { currentFileOperationState: discarding, currentConfirmationState: asked(question, null) }, NO_EFFECTS)
}

// Spec: T-290, OP-2, OP-8, OP-13, MG-9a
/** @purity pure */
function onDocumentOpenAsked(values: FileFlowValues, event: EventOf<'documentOpenAsked'>): FileFlowStep {
  if (values.currentFileOperationState.kind !== 'idle' || isQuestionAsked(values)) return refused(values)
  const reading: FileOperationState = { kind: 'readingDocumentFile', openRoute: event.openRoute }
  return combined(values, { currentFileOperationState: reading }, [{ type: 'readDocumentFile', openRoute: event.openRoute }])
}

// Why: a refused hand-over raises no notice; the caller reports the unchanged reference (AM-8).
/** @purity pure */
function onAgentDocumentHanded(values: FileFlowValues): FileFlowStep {
  if (values.currentFileOperationState.kind !== 'idle' || isQuestionAsked(values)) return unchanged(values)
  const reading: FileOperationState = { kind: 'readingDocumentFile', openRoute: 'handed' }
  return combined(values, { currentFileOperationState: reading }, [{ type: 'readDocumentFile', openRoute: 'handed' }])
}

/** @purity pure */
function isWriteBeforeFix(writeForm: FileFlowWriteForm): boolean {
  return writeForm.kind === 'beforeFixOverwrite' || writeForm.kind === 'beforeFixBackup'
}

// Why: only a write before a fix carries the bundle on (FR-155); any other carries null.
/** @purity pure */
function onDocumentFileWriteAsked(values: FileFlowValues, event: EventOf<'documentFileWriteAsked'>): FileFlowStep {
  if (values.currentFileOperationState.kind !== 'idle' || isQuestionAsked(values)) return refused(values)
  const fixBundle = isWriteBeforeFix(event.writeForm) ? event.fixBundle : null
  const writing: FileOperationState = { kind: 'writingDocumentFile', fixBundle }
  return combined(values, { currentFileOperationState: writing }, [{ type: 'writeDocumentFile', writeForm: event.writeForm }])
}

// Spec: IMPS-647, IMPS-648
/** @purity pure */
function fixBundleIssued(operation: FileOperationState): Effects {
  if (operation.kind !== 'writingDocumentFile') return NO_EFFECTS
  return [{ type: 'issueDelayFixBundle', fixBundle: operation.fixBundle }]
}

// Spec: T-290, OP-3, OP-13, OP-15, OP-19, IMPS-2015
// Why: a document read with its broken spots left out goes on as a read one does (FR-382).
/** @purity pure */
function onDocumentFileRead(values: FileFlowValues, event: EventOf<'documentFileRead'>): FileFlowStep {
  const operation = values.currentFileOperationState
  if (operation.kind !== 'readingDocumentFile' && operation.kind !== 'leavingOutBrokenSpots') return unchanged(values)
  if (FILE_FLOW_VALUES_GUARDS.isReplaceWithoutChooser(values)) return discardAskedWhenUnsaved(values, event.question)
  if (FILE_FLOW_VALUES_GUARDS.isBaselineRoute(values)) {
    const importing: FileOperationState = { kind: 'importingDocument' }
    const answer: FileFlowImportAnswer = { kind: 'openChoice', openChoice: 'baseline' }
    return combined(values, { currentFileOperationState: importing }, [{ type: 'importIncomingDocument', answer }])
  }
  const choosing: FileOperationState = { kind: 'awaitingOpenChoice', incomingFile: event.incomingFile }
  return combined(values, { currentFileOperationState: choosing }, [{ type: 'raiseFlowSurface', surfaceName: 'U-56' }])
}

/** @purity pure */
function onDocumentOpenFailed(values: FileFlowValues): FileFlowStep {
  const kind = values.currentFileOperationState.kind
  if (kind !== 'readingDocumentFile' && kind !== 'importingDocument' && kind !== 'leavingOutBrokenSpots') return unchanged(values)
  return combined(values, { currentFileOperationState: IDLE }, NO_EFFECTS)
}

// Spec: T-290, OP-3, OP-4
/** @purity pure */
function onOpenChoiceAnswered(values: FileFlowValues, event: EventOf<'openChoiceAnswered'>): FileFlowStep {
  if (values.currentFileOperationState.kind !== 'awaitingOpenChoice') return unchanged(values)
  if (FILE_FLOW_VALUES_GUARDS.isReplaceChoice(event)) return discardAskedWhenUnsaved(values, event.question)
  const importing: FileOperationState = { kind: 'importingDocument' }
  const answer: FileFlowImportAnswer = { kind: 'openChoice', openChoice: event.openChoice }
  return combined(values, { currentFileOperationState: importing }, [{ type: 'importIncomingDocument', answer }])
}

/** @purity pure */
function answeredOperation(values: FileFlowValues, isProceeding: boolean): Step<FileOperationState, FileFlowValuesEffect> {
  const operation = values.currentFileOperationState
  if (operation.kind === 'awaitingDiscardAnswer') {
    if (!isProceeding) return { state: IDLE, effects: [{ type: 'discardIncomingDocument' }] }
    const answer: FileFlowImportAnswer = { kind: 'openChoice', openChoice: 'replace' }
    return { state: { kind: 'importingDocument' }, effects: [{ type: 'importIncomingDocument', answer }] }
  }
  if (operation.kind === 'writingDocumentFile' && FILE_FLOW_VALUES_GUARDS.isOverwriteQuestion(values)) {
    return { state: operation, effects: [{ type: 'answerOverwriteQuestion', isProceeding }] }
  }
  return unchanged(operation)
}

/** @purity pure */
function answeredQuestion(values: FileFlowValues, isProceeding: boolean): Step<ConfirmationState, FileFlowValuesEffect> {
  const confirmation = values.currentConfirmationState
  if (confirmation.kind === 'notAsked') return unchanged(confirmation)
  if (!isProceeding || FILE_FLOW_VALUES_GUARDS.isFileOperationQuestion(values)) {
    return { state: NOT_ASKED, effects: NO_EFFECTS }
  }
  return { state: NOT_ASKED, effects: owedActionCarriedOut(confirmation.owedAction) }
}

/** @purity pure */
function owedActionCarriedOut(owedAction: FileFlowOwedAction | null): Effects {
  return owedAction === null ? NO_EFFECTS : [{ type: 'carryOutOwedAction', owedAction }]
}

// Why: both machines read the state before the answer, so the file machine still sees QN-4.
/** @purity pure */
function onConfirmationAnswered(values: FileFlowValues, event: EventOf<'confirmationAnswered'>): FileFlowStep {
  const isProceeding = FILE_FLOW_VALUES_GUARDS.isProceeding(event)
  const operation = answeredOperation(values, isProceeding)
  const confirmation = answeredQuestion(values, isProceeding)
  const moves = { currentFileOperationState: operation.state, currentConfirmationState: confirmation.state }
  return combined(values, moves, [...operation.effects, ...confirmation.effects])
}

// Spec: IMPS-900
/** @purity pure */
function onMergeMappingAsked(values: FileFlowValues, event: EventOf<'mergeMappingAsked'>): FileFlowStep {
  if (values.currentFileOperationState.kind !== 'importingDocument') return unchanged(values)
  const mapping: FileOperationState = {
    kind: 'awaitingMergeMapping',
    mergeCandidates: event.mergeCandidates,
    unreadColumns: event.unreadColumns,
  }
  return combined(values, { currentFileOperationState: mapping }, [{ type: 'raiseFlowSurface', surfaceName: 'U-61' }])
}

// Spec: FR-382, IMPS-2014, IMPS-2017
/** @purity pure */
function onBrokenSpotsAsked(values: FileFlowValues, event: EventOf<'brokenSpotsAsked'>): FileFlowStep {
  const operation = values.currentFileOperationState
  if (operation.kind !== 'readingDocumentFile') return unchanged(values)
  const asking: FileOperationState = {
    kind: 'awaitingBrokenSpotsAnswer',
    openRoute: operation.openRoute,
    unreadColumns: event.unreadColumns,
    leftOutTaskNames: event.leftOutTaskNames,
  }
  return combined(values, { currentFileOperationState: asking }, [{ type: 'raiseFlowSurface', surfaceName: 'U-61' }])
}

// Spec: FR-382, IMPS-2015, IC-170
/** @purity pure */
function onBrokenSpotsAccepted(values: FileFlowValues): FileFlowStep {
  const operation = values.currentFileOperationState
  if (operation.kind !== 'awaitingBrokenSpotsAnswer') return unchanged(values)
  const leaving: FileOperationState = { kind: 'leavingOutBrokenSpots', openRoute: operation.openRoute }
  const answer: FileFlowImportAnswer = { kind: 'brokenSpotsLeftOut' }
  return combined(values, { currentFileOperationState: leaving }, [{ type: 'importIncomingDocument', answer }])
}

// Spec: T-290, MM-1, MM-2, MM-4, IMPS-2016, IMPS-2020
// Why: the broken-spots question shows IC-97 alone of the merge entries, so any answer there cancels.
/** @purity pure */
function onMergeMappingAnswered(values: FileFlowValues, event: EventOf<'mergeMappingAnswered'>): FileFlowStep {
  const kind = values.currentFileOperationState.kind
  const isMapping = kind === 'awaitingMergeMapping'
  if (kind === 'awaitingBrokenSpotsAnswer' || (isMapping && FILE_FLOW_VALUES_GUARDS.isImportCanceled(event))) {
    return combined(values, { currentFileOperationState: IDLE }, [{ type: 'discardIncomingDocument' }])
  }
  if (!isMapping) return unchanged(values)
  const importing: FileOperationState = { kind: 'importingDocument' }
  const answer: FileFlowImportAnswer = { kind: 'mergeMapping', mergeMapping: event.mergeMapping }
  return combined(values, { currentFileOperationState: importing }, [{ type: 'importIncomingDocument', answer }])
}

// Spec: T-290, IC-52, IN-4, IMPS-2016
/** @purity pure */
function onFlowSurfaceClosed(values: FileFlowValues, event: EventOf<'flowSurfaceClosed'>): FileFlowStep {
  const kind = values.currentFileOperationState.kind
  const isChooser = kind === 'awaitingOpenChoice' && FILE_FLOW_VALUES_GUARDS.isOpenChooserSurface(event)
  const isAsking = kind === 'awaitingMergeMapping' || kind === 'awaitingBrokenSpotsAnswer'
  const isReview = isAsking && FILE_FLOW_VALUES_GUARDS.isDifferenceReviewSurface(event)
  const isReport = FILE_FLOW_VALUES_GUARDS.isImportReportSurface(event)
  const droppedTaskNames = isReport ? emptied(values.droppedTaskNames) : values.droppedTaskNames
  const missingTaskNames = isReport ? emptied(values.missingTaskNames) : values.missingTaskNames
  const held = values.exceptionDaysWithUnreadTimes
  const exceptionDaysWithUnreadTimes = isReport && held.length > 0 ? NO_EXCEPTION_DAYS : held
  const reportedCounts = isReport && values.reportedCounts.length > 0 ? NO_REPORTED_COUNTS : values.reportedCounts
  const names = { droppedTaskNames, missingTaskNames, exceptionDaysWithUnreadTimes, reportedCounts }
  if (!isChooser && !isReview) return combined(values, names, NO_EFFECTS)
  return combined(values, { ...names, currentFileOperationState: IDLE }, [{ type: 'discardIncomingDocument' }])
}

// Spec: IMPS-980, IMPS-981, IMPS-471, IMPS-472, IMPS-1133
// Why: a landing that carries no name keeps the one shown, as today's open road does (DFC-574).
/** @purity pure */
function onDocumentOpenLanded(values: FileFlowValues, event: EventOf<'documentOpenLanded'>): FileFlowStep {
  const openedFileName = event.openedFileName ?? values.openedFileName
  const currentFileOperationState = values.currentFileOperationState.kind === 'importingDocument' ? IDLE : values.currentFileOperationState
  const landed = FILE_FLOW_VALUES_GUARDS.isReplaceChoice(event) ? NOTHING_UNSAVED : EDITS_UNSAVED
  const currentUnsavedEditsState = unsavedEditsMoved(values.currentUnsavedEditsState, landed)
  if (!FILE_FLOW_VALUES_GUARDS.hasAnythingToReport(event)) {
    return combined(values, { openedFileName, currentFileOperationState, currentUnsavedEditsState }, NO_EFFECTS)
  }
  const names = {
    droppedTaskNames: event.droppedTaskNames,
    missingTaskNames: event.missingTaskNames,
    exceptionDaysWithUnreadTimes: event.exceptionDaysWithUnreadTimes,
    reportedCounts: event.reportedCounts,
  }
  const moves = { openedFileName, currentFileOperationState, currentUnsavedEditsState, ...names }
  return combined(values, moves, [{ type: 'raiseFlowSurface', surfaceName: 'U-62' }])
}

/** @purity pure */
function onDocumentFileSaved(values: FileFlowValues, event: EventOf<'documentFileSaved'>): FileFlowStep {
  const openedFileName = event.openedFileName ?? values.openedFileName
  const currentFileOperationState = values.currentFileOperationState.kind === 'writingDocumentFile' ? IDLE : values.currentFileOperationState
  const currentUnsavedEditsState = unsavedEditsMoved(values.currentUnsavedEditsState, NOTHING_UNSAVED)
  return combined(values, { openedFileName, currentFileOperationState, currentUnsavedEditsState }, fixBundleIssued(values.currentFileOperationState))
}

// Why: a backup is no save (SX-3); the opened file and the unsaved edits stay.
/** @purity pure */
function onDiagnosticFixBackupSaved(values: FileFlowValues): FileFlowStep {
  if (values.currentFileOperationState.kind !== 'writingDocumentFile') return unchanged(values)
  return combined(values, { currentFileOperationState: IDLE }, fixBundleIssued(values.currentFileOperationState))
}

// Spec: T-290, FR-100, ZE-4, IMPS-978, IMPS-979, IMPS-981, IMPS-1404
/** @purity pure */
function onDocumentEditLanded(values: FileFlowValues, event: EventOf<'documentEditLanded'>): FileFlowStep {
  if (values.currentUnsavedEditsState.kind === 'editsUnsaved') {
    if (!FILE_FLOW_VALUES_GUARDS.isBackToSavedDocument(event)) return unchanged(values)
    return combined(values, { currentUnsavedEditsState: NOTHING_UNSAVED }, NO_EFFECTS)
  }
  return combined(values, { currentUnsavedEditsState: EDITS_UNSAVED }, NO_EFFECTS)
}

/** @purity pure */
function onDocumentHeldAfresh(values: FileFlowValues): FileFlowStep {
  return combined(values, { currentUnsavedEditsState: unsavedEditsMoved(values.currentUnsavedEditsState, NOTHING_UNSAVED) }, NO_EFFECTS)
}

// Spec: IMPS-1056, IMPS-981
/** @purity pure */
function onNewDocumentLanded(values: FileFlowValues): FileFlowStep {
  const currentUnsavedEditsState = unsavedEditsMoved(values.currentUnsavedEditsState, NOTHING_UNSAVED)
  return combined(values, { openedFileName: null, currentUnsavedEditsState }, NO_EFFECTS)
}

// Spec: IMPS-648
/** @purity pure */
function onDocumentFileWriteEnded(values: FileFlowValues): FileFlowStep {
  if (values.currentFileOperationState.kind !== 'writingDocumentFile') return unchanged(values)
  return combined(values, { currentFileOperationState: IDLE }, NO_EFFECTS)
}

/** @purity pure */
function onChangeQuestionRaised(values: FileFlowValues, event: EventOf<'changeQuestionRaised'>): FileFlowStep {
  if (isQuestionAsked(values)) return unchanged(values)
  return combined(values, { currentConfirmationState: asked(event.question, event.owedAction) }, NO_EFFECTS)
}

// Spec: IMPS-1053, IMPS-1054
/** @purity pure */
function onNewDocumentEntryPressed(values: FileFlowValues, event: EventOf<'newDocumentEntryPressed'>): FileFlowStep {
  if (isQuestionAsked(values)) return refused(values)
  const owedAction: FileFlowOwedAction = { kind: 'startNewDocument' }
  if (!isAskedNow(values, event.question)) return { state: values, effects: [{ type: 'carryOutOwedAction', owedAction }] }
  return combined(values, { currentConfirmationState: asked(event.question, owedAction) }, NO_EFFECTS)
}

// Spec: IMPS-986
/** @purity pure */
function onGrsResetEntryPressed(values: FileFlowValues, event: EventOf<'grsResetEntryPressed'>): FileFlowStep {
  if (isQuestionAsked(values)) return refused(values)
  return combined(values, { currentConfirmationState: asked(event.question, { kind: 'resetGrs' }) }, NO_EFFECTS)
}

// Why: a second question replaces the first, as today's shell overwrites it (CR-460 section 8).
/** @purity pure */
function onOverwriteQuestionRaised(values: FileFlowValues, event: EventOf<'overwriteQuestionRaised'>): FileFlowStep {
  return combined(values, { currentConfirmationState: asked(event.question, null) }, NO_EFFECTS)
}

const HANDLERS: {
  readonly [T in FileFlowValuesEvent['type']]: (values: FileFlowValues, event: EventOf<T>) => FileFlowStep
} = {
  documentOpenAsked: onDocumentOpenAsked,
  agentDocumentHanded: onAgentDocumentHanded,
  documentFileWriteAsked: onDocumentFileWriteAsked,
  openChoiceAnswered: onOpenChoiceAnswered,
  mergeMappingAnswered: onMergeMappingAnswered,
  confirmationAnswered: onConfirmationAnswered,
  changeQuestionRaised: onChangeQuestionRaised,
  newDocumentEntryPressed: onNewDocumentEntryPressed,
  grsResetEntryPressed: onGrsResetEntryPressed,
  flowSurfaceClosed: onFlowSurfaceClosed,
  documentFileRead: onDocumentFileRead,
  documentOpenFailed: onDocumentOpenFailed,
  mergeMappingAsked: onMergeMappingAsked,
  brokenSpotsAsked: onBrokenSpotsAsked,
  brokenSpotsAccepted: onBrokenSpotsAccepted,
  documentOpenLanded: onDocumentOpenLanded,
  overwriteQuestionRaised: onOverwriteQuestionRaised,
  documentFileSaved: onDocumentFileSaved,
  diagnosticFixBackupSaved: onDiagnosticFixBackupSaved,
  documentFileWriteEnded: onDocumentFileWriteEnded,
  documentEditLanded: onDocumentEditLanded,
  newDocumentLanded: onNewDocumentLanded,
  startupDocumentHeld: onDocumentHeldAfresh,
}

// Spec: SF-2, SF-8, T-290
/** @purity pure */
export function stepFileFlowValues(values: FileFlowValues, event: FileFlowValuesEvent): FileFlowStep {
  const handler = HANDLERS[event.type] as (values: FileFlowValues, event: FileFlowValuesEvent) => FileFlowStep
  return handler(values, event)
}

