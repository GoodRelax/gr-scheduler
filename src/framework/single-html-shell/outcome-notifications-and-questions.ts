// File: SingleHtmlShell frame loop: the questions and notifications its siblings share, and the hands that ask whether to write over a file.
// @unit      UF-225  (docs/spec/05-07-design.md, table T-075)
// @component SingleHtmlShell, layer Framework (table T-062)
// @purity    non-pure

import {
  CONFIRMATION_MANNER,
  type ConfirmationQuestion,
  type FileFlowQuestion,
  type NotificationReason,
  type SessionEvent,
} from '../../use-case/advance-screen-session/advance-screen-session'
import type { ChosenWriteDestination, DocumentFileFaultReason } from '../../adapter/file-gateway/file-gateway'
import type { RasterFaultReason } from '../../adapter/image-exporter/image-exporter'
import type { IconId } from '../../adapter/screen-renderer/screen-renderer'
import type { importDocument } from '../../use-case/import-document/import-document'
import type { DocumentFileFlowHands } from './document-file-flow'
import type { MergeCandidateLine } from './frame-loop'

export const BROWSER_STORAGE_REFUSED_REASON: NotificationReason = 'RS-92'

export const GRS_RESET_ENTRY: IconId = 'IC-139'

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

export const NOTIFICATION_REASON_OF_FILE_FAULT: Readonly<
  Record<DocumentFileFaultReason, NotificationReason | null>
> = {
  canceled: null,
  permissionLost: 'RS-1',
  noOpenedFile: 'RS-2',
  unavailable: 'RS-3',
  readBroke: 'RS-75',
  writeBroke: 'RS-76',
  // Spec: IMPS-2144, RS-117
  restoreFailed: 'RS-117',
  notUtf8: 'RS-4',
  notAnOverwriteTarget: 'RS-5',
}

export const NOTIFICATION_REASON_OF_RASTER_FAULT: Readonly<Record<RasterFaultReason, NotificationReason>> = {
  unsupported: 'RS-42',
  tooLarge: 'RS-43',
  rasterFailed: 'RS-42',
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
const CHANGED_FILE_OVERWRITE_QUESTION: ConfirmationQuestion = 'QN-21'

// Spec: NT-7
/** @purity pure */
function confirmationQuestionOf(asked: ConfirmationQuestion): FileFlowQuestion {
  return { manner: CONFIRMATION_MANNER, question: asked, items: [] }
}

// Why: continuations, not states: the machine's effects settle them (CR-460 decision 5).
/** @purity non-pure */
export function overwriteQuestionAskersOf(hands: Pick<DocumentFileFlowHands, 'sendFromFlow'>) {
  let settleOverwrite: ((isProceeding: boolean) => void) | null = null

  /** @purity non-pure */
  function askToWriteOver(asked: ConfirmationQuestion): Promise<boolean> {
    return new Promise<boolean>(/** @purity non-pure */ (answer) => {
      settleOverwrite = answer
      hands.sendFromFlow({ type: 'overwriteQuestionRaised', question: confirmationQuestionOf(asked) })
    })
  }

  // Spec: DI-4, QN-4, T-290
  /** @purity non-pure */
  const askToWriteOverDestination = (): Promise<boolean> => askToWriteOver(OVERWRITE_QUESTION)

  // Spec: DI-4, QN-20
  /** @purity non-pure */
  const askToWriteOverOtherFile = async (there: ChosenWriteDestination): Promise<boolean> =>
    there.kind === 'empty' || (await askToWriteOver(OTHER_FILE_OVERWRITE_QUESTION))

  // Spec: IMPS-2140, QN-21
  /** @purity non-pure */
  const askToWriteOverChangedFile = (): Promise<boolean> => askToWriteOver(CHANGED_FILE_OVERWRITE_QUESTION)

  /** @purity non-pure */
  function answerOverwriteQuestion(isProceeding: boolean): void {
    const settle = settleOverwrite
    settleOverwrite = null
    settle?.(isProceeding)
  }

  return { askToWriteOverDestination, askToWriteOverOtherFile, askToWriteOverChangedFile, answerOverwriteQuestion }
}

// Spec: OP-4, OP-9, QN-22, QN-23, T-290
// Why: asked while importingDocument waits, so the answer settles the import that raised it (BGQA136 Q3-1, BGQA137 Q7-1).
/** @purity non-pure */
export function baselineQuestionAskerOf(hands: Pick<DocumentFileFlowHands, 'sendFromFlow'>) {
  let settleBaseline: ((isProceeding: boolean) => void) | null = null

  /** @purity non-pure */
  function askWhetherToTakeMspdiBaseline(asked: 'QN-22' | 'QN-23'): Promise<boolean> {
    return new Promise<boolean>(/** @purity non-pure */ (answer) => {
      settleBaseline = answer
      hands.sendFromFlow({ type: 'baselineQuestionRaised', question: confirmationQuestionOf(asked) })
    })
  }

  /** @purity non-pure */
  function answerBaselineQuestion(isProceeding: boolean): void {
    const settle = settleBaseline
    settleBaseline = null
    settle?.(isProceeding)
  }

  return { askWhetherToTakeMspdiBaseline, answerBaselineQuestion }
}
