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

export const NOTICE_REASON_OF_RASTER_FAULT: Readonly<Record<RasterFaultReason, NoticeReason>> = {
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
