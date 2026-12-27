// File: SingleHtmlShell frame loop: picks the reason the shell tells (table T-233) and the question it asks (NT-7) from what happened.
// @unit      UF-225  (docs/spec/05-07-design.md, table T-075)
// @component SingleHtmlShell, layer Framework (table T-062)
// @purity    pure

import type { Document } from '../../entity/document-model/document/document'
import type {
  PlanRefusal,
  Refusal,
  ReplacementRefusal,
} from '../../use-case/apply-document-change/apply-document-change'
import { confirmationOwedBy } from '../../use-case/edit-document/edit-document'
import { hasNoWorkingWeekday } from '../../use-case/validate-imported-document/validate-imported-document'
import type {
  FileFlowOwedAction,
  FileFlowQuestion,
  NoticeReason,
  ScreenSession,
  SessionEvent,
} from '../../use-case/advance-screen-session/advance-screen-session'
import type { ChosenWriteDestination, DocumentFileFaultReason } from '../../adapter/file-gateway/file-gateway'
import type { RasterFaultReason } from '../../adapter/image-exporter/image-exporter'
import type { InputAction, SpentEntranceSituation } from '../../adapter/input-command-translator/input-command-translator'
import type { IconId } from '../../adapter/screen-renderer/screen-renderer'
import type { importDocument } from '../../use-case/import-document/import-document'
import { NOTICE_DISPLAY_OF_REASON } from '../../use-case/advance-screen-session/advance-screen-session'
import type { DocumentFileFlowHands } from './document-file-flow'
import type { ImportRefusalRow, MergeCandidateLine, StartupNoticeReason } from './frame-loop'

export const BROWSER_STORAGE_REFUSED_REASON: NoticeReason = 'RS-92'

export const CONFIRMATION_MANNER = 'NT-7'

export type ConfirmationQuestion = FileFlowQuestion['question']

const DISCARD_QUESTION: ConfirmationQuestion = 'QN-5'

export const GRS_RESET_ENTRY: IconId = 'IC-139'
const GRS_RESET_QUESTION: ConfirmationQuestion = 'QN-11'

export const AGENT_OPEN_FILE_ASKED: SessionEvent = {
  type: 'changeQuestionRaised',
  question: { manner: CONFIRMATION_MANNER, question: 'QN-17', items: [] },
  owedAction: { kind: 'openDocumentFile' },
}

// Spec: AG-12, QN-18
export const RELAY_VERSION_QUESTION_ASKED: SessionEvent = {
  type: 'changeQuestionRaised',
  question: { manner: CONFIRMATION_MANNER, question: 'QN-18', items: [] },
  owedAction: { kind: 'openDownloadPage' },
}

// Spec: AG-12, QN-19
export const PAGE_VERSION_QUESTION_ASKED: SessionEvent = {
  type: 'changeQuestionRaised',
  question: { manner: CONFIRMATION_MANNER, question: 'QN-19', items: [] },
  owedAction: { kind: 'openRelayPage' },
}

export const NOTICE_REASON_OF_FILE_FAULT: Readonly<
  Record<DocumentFileFaultReason, NoticeReason | null>
> = {
  canceled: null,
  permissionLost: 'RS-1',
  noOpenedFile: 'RS-2',
  unavailable: 'RS-3',
  readBroke: 'RS-75',
  writeBroke: 'RS-76',
  notUtf8: 'RS-4',
  notAnOverwriteTarget: 'RS-5',
}

const NOTICE_REASON_OF_WRITE_REFUSAL: Readonly<
  Record<PlanRefusal['reason'] | ReplacementRefusal['reason'], NoticeReason | null>
> = {
  staleStamp: 'RS-6',
  dragInProgress: 'RS-7',
  inPlaceEditInProgress: 'RS-8',
  questionInProgress: 'RS-27',
  noticeDeliveryInProgress: 'RS-9',
  refused: 'RS-10',
  // Why: read from the import's own refusal (OP-20), in reasonOfImportRefusal.
  importRefused: null,
  // Why: only the Agent API names a writer on RD-1 / RD-2 (AM-9, AM-10); its refusal goes back to the caller.
  noStepToMove: null,
  notOwnStep: null,
}

interface RefusalSituation {
  readonly reason: NoticeReason
  readonly command: string | null
  readonly rule: string
  readonly reasonCategory?: Refusal['reasonCategory']
}

const REFUSAL_SITUATIONS: readonly RefusalSituation[] = [
  { reason: 'RS-54', command: 'CM-106', rule: 'FR-083' },
  { reason: 'RS-55', command: null, rule: 'HM-4' },
  { reason: 'RS-56', command: 'CM-36', rule: 'FR-009', reasonCategory: 'bothEndsAreOneTask' },
  { reason: 'RS-57', command: null, rule: 'IV-1' },
  { reason: 'RS-58', command: 'CM-6', rule: 'FR-012' },
  { reason: 'RS-58', command: 'CM-105', rule: 'FR-012' },
  { reason: 'RS-58', command: 'CM-111', rule: 'FX-1' },
  { reason: 'RS-82', command: null, rule: 'IV-2' },
  { reason: 'RS-83', command: null, rule: 'IV-6' },
  { reason: 'RS-84', command: null, rule: 'IV-9' },
  { reason: 'RS-85', command: null, rule: 'IV-11' },
  { reason: 'RS-86', command: null, rule: 'IV-12' },
  { reason: 'RS-87', command: null, rule: 'IV-14' },
  { reason: 'RS-88', command: null, rule: 'IV-21' },
  { reason: 'RS-97', command: null, rule: 'AV-4', reasonCategory: 'hyperlinkSchemeNotAllowed' },
]

// Spec: IMPS-338, IMPS-1422, IMPS-1125, IMPS-1130
/** @purity pure */
function situationReasonOf(one: Refusal): NoticeReason | null {
  for (const situation of REFUSAL_SITUATIONS) {
    if (situation.rule !== one.rule) continue
    if (situation.command !== null && situation.command !== one.command) continue
    if (situation.reasonCategory !== undefined && situation.reasonCategory !== one.reasonCategory) {
      continue
    }
    return situation.reason
  }
  return null
}

// Spec: T-233, WS-3, RS-10, RW-17, IMPS-1130
/** @purity pure */
export function noticeReasonOfRefusals(refusals: readonly Refusal[]): NoticeReason {
  const first = refusals.length > 0 ? situationReasonOf(refusals[0] as Refusal) : null
  return first !== null && refusals.every((one) => situationReasonOf(one) === first) ? first : 'RS-10'
}

/** @purity pure */
export function reasonOfWriteRefusal(refusal: PlanRefusal | ReplacementRefusal): NoticeReason | null {
  if (refusal.step === 'WS-3' && refusal.reason === 'refused') return noticeReasonOfRefusals(refusal.refusals)
  if (refusal.step === 'WS-3' && refusal.reason === 'importRefused') return reasonOfImportRefusal(refusal.refusal)
  return NOTICE_REASON_OF_WRITE_REFUSAL[refusal.reason]
}

type ImportRefusal = Extract<ReplacementRefusal, { readonly reason: 'importRefused' }>['refusal']

const IMPORT_CANCELED_RULE: ImportRefusal['rule'] = 'MG-6'

// Spec: OP-20, MG-6, RS-15, IMPS-1134
// Why: an import the person chose and GRS refused is told, by its own row or else RS-15; one the person stopped is not.
/** @purity pure */
export function reasonOfImportRefusal(refusal: ImportRefusal): NoticeReason | null {
  if (refusal.rule === IMPORT_CANCELED_RULE) return null
  return Object.hasOwn(NOTICE_DISPLAY_OF_REASON, refusal.rule) ? (refusal.rule as NoticeReason) : UNLISTED_IMPORT_REFUSAL_ROW
}

export const RECOUNTED_PERCENT_COMPLETE_REASON: NoticeReason = 'RS-52'

export const HEIGHT_CEILING_REASON: NoticeReason = 'RS-43'

export const PROMPT_COPIED_REASON: NoticeReason = 'RS-65'

export const COPY_REFUSED_REASON: NoticeReason = 'RS-15'

export const PICTURE_COPIED_REASON: NoticeReason = 'RS-68'

export const NOTICE_REASON_OF_RASTER_FAULT: Readonly<Record<RasterFaultReason, NoticeReason>> = {
  unsupported: 'RS-42',
  tooLarge: 'RS-43',
  rasterFailed: 'RS-42',
}

export const SEAM_ABSENT_REASON: NoticeReason = 'RS-3'

const NO_WORKING_WEEKDAY_REASON: Extract<NoticeReason, 'RS-21'> = 'RS-21'

export const STACK_SAFETY_CAP_REASON: NoticeReason = 'RS-24'

export const NOTHING_TO_DO_REASON: NoticeReason = 'RS-27'

export const WORKING_TIMES_UNLIKE_DAY_REASON: NoticeReason = 'RS-89'

export const NOTICE_REASON_OF_SPENT_ENTRANCE: Readonly<
  Record<SpentEntranceSituation, NoticeReason>
> = {
  noFoldedTaskGroupBelow: 'RS-28',
  noUnfoldedTaskGroupBelow: 'RS-29',
  taskGroupIsOpenWithNoHiddenChild: 'RS-30',
  noFoldedTaskGroupAtAll: 'RS-31',
  noUnfoldedTaskGroupAtAll: 'RS-32',
  onlyOneOfPlanAndActualShown: 'RS-33',
  noTaskChosenToAlignWith: 'RS-34',
  noTaskGroupToPutTheAnnotationOn: 'RS-44',
  taskGroupIsAtTheDeepestLevel: 'RS-46',
  barShapeReleasedWithoutADrag: 'RS-53',
  milestoneCannotBeAParent: 'RS-69',
  derivedParentCannotBePicked: 'RS-70',
  childInBatchWouldFormALoop: 'RS-95',
}

const UNLISTED_IMPORT_REFUSAL_ROW: ImportRefusalRow = 'RS-15'

// Spec: IMPS-1134, FR-076
// Why: one notice per refusing row, counted; a rule with no row of its own falls to RS-15.
/** @purity pure */
export function noticeCountsOfImportRefusals(
  refusals: readonly { readonly rule: string }[],
): ReadonlyMap<ImportRefusalRow, number> {
  const counts = new Map<ImportRefusalRow, number>()
  for (const one of refusals) {
    const row = Object.hasOwn(NOTICE_DISPLAY_OF_REASON, one.rule) ? (one.rule as ImportRefusalRow) : UNLISTED_IMPORT_REFUSAL_ROW
    counts.set(row, (counts.get(row) ?? 0) + 1)
  }
  return counts
}

// Spec: FR-088, IV-17
/** @purity pure */
export function noWorkingWeekdayReason(document: Document): StartupNoticeReason | null {
  return hasNoWorkingWeekday(document) ? NO_WORKING_WEEKDAY_REASON : null
}

/** @purity pure */
export function changeQuestionRaisedBy(
  action: Extract<InputAction, { readonly kind: 'changeDocument' }>,
  document: Document,
): Extract<SessionEvent, { readonly type: 'changeQuestionRaised' }> | null {
  const deletion = confirmationOwedBy(action.writes.flat(), document, action.question)
  if (deletion === null) return null
  const owedAction: FileFlowOwedAction = { kind: 'changeDocument', writes: action.writes, created: action.created ?? null }
  return { type: 'changeQuestionRaised', question: { manner: CONFIRMATION_MANNER, ...deletion }, owedAction }
}

// Spec: IMPS-986, WP-8
// Why: asked even with no unsaved edits; the document is named only when it has some.
/** @purity pure */
export function grsResetEntryPressedOf(document: Document, session: ScreenSession): SessionEvent {
  const isUnsaved = session.fileFlow.currentUnsavedEditsState.kind === 'editsUnsaved'
  const items = isUnsaved ? discardQuestionOf(document).items : []
  return { type: 'grsResetEntryPressed', question: { manner: CONFIRMATION_MANNER, question: GRS_RESET_QUESTION, items } }
}

/** @purity pure */
export function discardQuestionOf(discarded: Document): FileFlowQuestion {
  return {
    manner: CONFIRMATION_MANNER,
    question: DISCARD_QUESTION,
    items: [{ name: discarded.scheduleData.project?.title ?? null, isShownOnAnotherTaskGroup: false }],
  }
}

type MappingRefusal = Extract<Extract<ReturnType<typeof importDocument>, { readonly ok: false }>['refusal'], { readonly reason: 'mappingNotChosen' }>

// Spec: IMPS-900
/** @purity pure */
export function mergeCandidateLineOf(candidate: MappingRefusal['candidates'][number]): MergeCandidateLine {
  return {
    currentUid: candidate.currentTaskUid,
    incomingUid: candidate.incomingTaskUid,
    currentName: candidate.currentTaskName,
    incomingName: candidate.incomingTaskName,
    ...(candidate.alsoMatchedByOrigin === undefined
      ? {}
      : { originMatchedName: candidate.alsoMatchedByOrigin.incomingTaskName }),
  }
}

const OVERWRITE_QUESTION: ConfirmationQuestion = 'QN-4'
const OTHER_FILE_OVERWRITE_QUESTION: ConfirmationQuestion = 'QN-20'

// Why: continuations, not states: the machine's effects settle them (CR-460 decision 5).
/** @purity non-pure */
export function overwriteQuestionAskersOf(hands: Pick<DocumentFileFlowHands, 'sendFromFlow'>) {
  let settleOverwrite: ((isProceeding: boolean) => void) | null = null

  /** @purity non-pure */
  function askToWriteOver(asked: ConfirmationQuestion): Promise<boolean> {
    return new Promise<boolean>(/** @purity non-pure */ (answer) => {
      settleOverwrite = answer
      const question: FileFlowQuestion = { manner: CONFIRMATION_MANNER, question: asked, items: [] }
      hands.sendFromFlow({ type: 'overwriteQuestionRaised', question })
    })
  }

  // Spec: DI-4, QN-4, T-290
  /** @purity non-pure */
  const askToWriteOverDestination = (): Promise<boolean> => askToWriteOver(OVERWRITE_QUESTION)

  // Spec: DI-4, QN-20
  /** @purity non-pure */
  const askToWriteOverOtherFile = async (there: ChosenWriteDestination): Promise<boolean> =>
    there.kind === 'empty' || (await askToWriteOver(OTHER_FILE_OVERWRITE_QUESTION))

  /** @purity non-pure */
  function answerOverwriteQuestion(isProceeding: boolean): void {
    const settle = settleOverwrite
    settleOverwrite = null
    settle?.(isProceeding)
  }

  return { askToWriteOverDestination, askToWriteOverOtherFile, answerOverwriteQuestion }
}
