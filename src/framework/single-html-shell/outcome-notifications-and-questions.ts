// File: SingleHtmlShell frame loop: the questions and notifications its siblings share, the hands that ask whether to write over a file, and the references an opened file makes to tasks GRS does not import (IMPS-2320, QN-30).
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
import type { Document } from '../../entity/document-model/document/document'
import type { Task } from '../../entity/document-model/schedule/schedule'
import { listsOf, withTaskSubtreesDropped } from '../../use-case/edit-document/edit-document'
import { taskUidsWithAnUnusableDate } from '../../use-case/import-from-wbs-master/import-from-wbs-master'
import type { validateImportedDocument } from '../../use-case/validate-imported-document/validate-imported-document'
import type { ChosenWriteDestination, DocumentFileFaultReason } from '../../adapter/file-gateway/file-gateway'
import type { RasterFaultReason } from '../../adapter/image-exporter/image-exporter'
import { DEFAULT_TASK_GROUP_NAME, type IconId } from '../../adapter/screen-renderer/screen-renderer'
import { importDocument, type ImportRequest } from '../../use-case/import-document/import-document'
import type { DocumentFileFlowHands } from './document-file-flow'
import type { MergeCandidateLine, MergeChoices, MergeMapping } from './frame-loop'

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
  openedFileChosen: 'RS-123',
  notUtf8: 'RS-4',
  notAnOverwriteTarget: 'RS-5',
}

export const NOTIFICATION_REASON_OF_RASTER_FAULT: Readonly<Record<RasterFaultReason, NotificationReason>> = {
  unsupported: 'RS-42',
  tooLarge: 'RS-43',
  rasterFailed: 'RS-42',
}

type MappingRefusal = Extract<Extract<ReturnType<typeof importDocument>, { readonly ok: false }>['refusal'], { readonly reason: 'mappingNotChosen' }>

/** @purity pure */
function mergeCandidateLineOf(candidate: MappingRefusal['candidates'][number]): MergeCandidateLine {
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

// Why: continuations, not states: the machine's effects settle them (CR-460 decision 5).
/** @purity non-pure */
export function overwriteQuestionAskersOf(hands: Pick<DocumentFileFlowHands, 'sendFromFlow'>) {
  let settleOverwrite: ((isProceeding: boolean) => void) | null = null

  /** @purity non-pure */
  function askToWriteOver(asked: ConfirmationQuestion): Promise<boolean> {
    return new Promise<boolean>(/** @purity non-pure */ (answer) => {
      settleOverwrite = answer
      hands.sendFromFlow({ type: 'overwriteQuestionRaised', question: { manner: CONFIRMATION_MANNER, question: asked, items: [] } })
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
      hands.sendFromFlow({ type: 'baselineQuestionRaised', question: { manner: CONFIRMATION_MANNER, question: asked, items: [] } })
    })
  }

  /** @purity non-pure */
  function answerBaselineQuestion(isProceeding: boolean): void {
    const settle = settleBaseline
    settleBaseline = null
    settle?.(isProceeding)
  }

  return { askWhetherToTakeMspdiBaseline, answerBaselineQuestion, ...missingReferenceAskerOf(hands) }
}

type Verdict = ReturnType<typeof validateImportedDocument>

type ReportedReferences = Pick<Extract<SessionEvent, { readonly type: 'documentOpenApplied' }>, 'skippedPredecessorLinks' | 'removedParentReferences' | 'skippedBaselines'>

type ImportReferences = Pick<ReportedReferences, 'skippedPredecessorLinks' | 'removedParentReferences'>

type QuestionItem = FileFlowQuestion['items'][number]

const NO_REFERENCES: ImportReferences = Object.freeze({ skippedPredecessorLinks: [], removedParentReferences: [] })

const NO_DROPPED_SEEDS: ReadonlySet<number> = new Set<number>()

// Spec: FR-023, CD-1
// Why: a Task whose date cannot be used goes with its WBS subtree, and the open goes on without it.
/** @purity pure */
function withUnusableDatesDropped(
  hands: Pick<DocumentFileFlowHands, 'settingsLimitsOf'>,
  incoming: Document,
  verdict: Verdict,
): { readonly document: Document; readonly droppedNames: readonly (string | null)[] } {
  const tasks = listsOf(incoming.scheduleData).tasks
  const droppedSeeds = verdict.ok ? NO_DROPPED_SEEDS : taskUidsWithAnUnusableDate(verdict.refusals, tasks)
  return withTaskSubtreesDropped(incoming, droppedSeeds, hands.settingsLimitsOf(null), DEFAULT_TASK_GROUP_NAME)
}

/** @purity pure */
function withReferencesTo(task: Task, uids: ReadonlySet<number>, topIndex: () => number): Task {
  const links = task.predecessorLinks ?? []
  const keptLinks = links.filter(/** @purity pure */ (link) => uids.has(link.predecessorUid))
  const isParentAbsent = task.parentTaskUid !== undefined && !uids.has(task.parentTaskUid)
  let kept = task
  if (isParentAbsent) {
    const { parentTaskUid: _absent, ...rest } = kept
    kept = { ...rest, siblingIndex: topIndex() }
  }
  if (keptLinks.length === links.length) return kept
  const { predecessorLinks: _links, ...rest } = kept
  return keptLinks.length === 0 ? rest : { ...rest, predecessorLinks: keptLinks }
}

// Spec: IMPS-2320, MR-15, OP-5
/** @purity pure */
export function absentReferencesOf(incoming: Document): { readonly document: Document; readonly references: ImportReferences } {
  const tasks = listsOf(incoming.scheduleData).tasks
  const uids = new Set(tasks.map(/** @purity pure */ (task) => task.uid))
  const removedParentReferences = tasks
    .filter(/** @purity pure */ (task) => task.parentTaskUid !== undefined && !uids.has(task.parentTaskUid))
    .map(/** @purity pure */ (task) => ({ childName: task.name ?? null, parentUid: task.parentTaskUid ?? null }))
  const skippedPredecessorLinks = linksOutside(tasks, uids)
  if (removedParentReferences.length === 0 && skippedPredecessorLinks.length === 0) return { document: incoming, references: NO_REFERENCES }
  let top = Math.max(-1, ...tasks.filter(/** @purity pure */ (task) => task.parentTaskUid === undefined).map(/** @purity pure */ (task) => task.siblingIndex ?? -1))
  /** @purity non-pure */
  const nextTop = (): number => (top += 1)
  const kept = tasks.map(/** @purity non-pure */ (task) => withReferencesTo(task, uids, nextTop))
  return { document: { ...incoming, scheduleData: { ...incoming.scheduleData, tasks: kept } }, references: { skippedPredecessorLinks, removedParentReferences } }
}

/** @purity pure */
function linksOutside(tasks: readonly Task[], uids: ReadonlySet<number>): ImportReferences['skippedPredecessorLinks'] {
  return tasks.flatMap(/** @purity pure */ (task) =>
    (task.predecessorLinks ?? [])
      .filter(/** @purity pure */ (link) => !uids.has(link.predecessorUid))
      .map(/** @purity pure */ (link) => ({ successorName: task.name ?? null, predecessorUid: link.predecessorUid })))
}

// Spec: IMPS-2320, OP-5, FR-023, CD-1, MR-15
/** @purity pure */
export function keptForOpening(
  hands: Pick<DocumentFileFlowHands, 'settingsLimitsOf'>,
  incoming: Document,
  isAsking: boolean,
  checked: (document: Document) => Verdict,
) {
  const absent = isAsking ? absentReferencesOf(incoming) : { document: incoming, references: NO_REFERENCES }
  const verdict = checked(absent.document)
  const dropping = withUnusableDatesDropped(hands, absent.document, verdict)
  const isDropped = dropping.droppedNames.length > 0
  const kept = new Set(listsOf(dropping.document.scheduleData).tasks.map(/** @purity pure */ (task) => task.uid))
  const keptTasks = listsOf(absent.document.scheduleData).tasks.filter(/** @purity pure */ (task) => kept.has(task.uid))
  const toDropped = isAsking && isDropped ? linksOutside(keptTasks, kept) : []
  const references = { ...absent.references, skippedPredecessorLinks: [...absent.references.skippedPredecessorLinks, ...toDropped] }
  return { document: dropping.document, droppedNames: dropping.droppedNames, verdict: isDropped ? checked(dropping.document) : verdict, references }
}

// Spec: MR-18, RS-121, RS-142
/** @purity pure */
export function withReferences<R extends Partial<ReportedReferences>>(reading: R, references: ImportReferences): R {
  if (references.skippedPredecessorLinks.length === 0 && references.removedParentReferences.length === 0) return reading
  return {
    ...reading,
    skippedPredecessorLinks: [...(reading.skippedPredecessorLinks ?? []), ...references.skippedPredecessorLinks],
    removedParentReferences: [...(reading.removedParentReferences ?? []), ...references.removedParentReferences],
  }
}

// Spec: MR-18, U-62, RS-121, RS-141, RS-142
/** @purity pure */
export function reportedReferencesOf(reading: Partial<ReportedReferences>): ReportedReferences {
  return {
    skippedPredecessorLinks: reading.skippedPredecessorLinks ?? [],
    removedParentReferences: reading.removedParentReferences ?? [],
    skippedBaselines: reading.skippedBaselines ?? [],
  }
}

// Spec: MR-16, RS-141, QN-22
/** @purity pure */
export function withBaselineAnswer<R extends Partial<ReportedReferences>>(reading: R, before: Document, chosen: Document): R {
  const isRefused = (before.scheduleData.baselineTasks?.length ?? 0) > 0 && (chosen.scheduleData.baselineTasks?.length ?? 0) === 0
  return isRefused ? { ...reading, skippedBaselines: [] } : reading
}

// Spec: MG-4, MG-12, IMPS-900
// Why: false is a canceled mapping question; null is a merge that needed no mapping.
/** @purity non-pure */
export async function askedMergeAnswers(
  flow: { readonly askWhichFileToTakeFrom: (candidates: readonly MergeCandidateLine[]) => Promise<MergeMapping | null> },
  request: ImportRequest,
): Promise<MergeChoices | null | false> {
  const asked = importDocument(request)
  if (asked.ok || asked.refusal.reason !== 'mappingNotChosen') return null
  const mapping = await flow.askWhichFileToTakeFrom(asked.refusal.candidates.map(mergeCandidateLineOf))
  if (mapping === null || mapping.kind === 'cancelImport') return false
  return { mapping }
}

// Spec: IMPS-2320, QN-30
/** @purity non-pure */
export async function areReferencesRemoved(
  flow: { readonly askWhetherToRemoveMissingReferences: (items: readonly QuestionItem[]) => Promise<boolean> },
  reading: Partial<ReportedReferences>,
): Promise<boolean> {
  const items: readonly QuestionItem[] = [
    ...(reading.skippedPredecessorLinks ?? []).map(/** @purity pure */ (one) => ({ name: one.successorName, isShownOnAnotherTaskGroup: false, reference: { kind: 'predecessor', uid: one.predecessorUid } as const })),
    ...(reading.removedParentReferences ?? []).map(/** @purity pure */ (one) => ({ name: one.childName, isShownOnAnotherTaskGroup: false, reference: { kind: 'parent', uid: one.parentUid } as const })),
  ]
  return items.length === 0 || (await flow.askWhetherToRemoveMissingReferences(items))
}

// Spec: IMPS-2320, QN-30, T-290
/** @purity non-pure */
export function missingReferenceAskerOf(hands: Pick<DocumentFileFlowHands, 'sendFromFlow'>) {
  let settleReferences: ((isProceeding: boolean) => void) | null = null

  /** @purity non-pure */
  function askWhetherToRemoveMissingReferences(items: readonly QuestionItem[]): Promise<boolean> {
    return new Promise<boolean>(/** @purity non-pure */ (answer) => {
      settleReferences = answer
      hands.sendFromFlow({ type: 'missingReferenceQuestionRaised', question: { manner: CONFIRMATION_MANNER, question: 'QN-30', items } })
    })
  }

  /** @purity non-pure */
  function answerMissingReferenceQuestion(isProceeding: boolean): void {
    const settle = settleReferences
    settleReferences = null
    settle?.(isProceeding)
  }

  return { askWhetherToRemoveMissingReferences, answerMissingReferenceQuestion }
}
