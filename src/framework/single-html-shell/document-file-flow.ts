// File: SingleHtmlShell frame loop: carries the document file flow (table T-290): open, save, export and a handed document.
// @unit      UF-165  (docs/spec/05-07-design.md, table T-075)
// @component SingleHtmlShell, layer Framework (table T-062)
// @purity    non-pure

import type { Document } from '../../entity/document-model/document/document'
import { isFixBundleStanding } from '../../entity/document-model/edit-history/edit-history'
import {
  proposeDelayFixes,
  type DelayFixCheck,
  delayFixCommands,
  delayFixLogRowsOf,
  type FixLogRow,
  type FixProposalRow,
  type Project,
} from '../../entity/document-model/schedule/schedule'
import { editDocument, isSameValue, settingsOf } from '../../use-case/edit-document/edit-document'
import { delayDiagnosisOf } from '../../use-case/diagnose-delay/diagnose-delay'
import { documentStampedAt } from '../../use-case/save-document/save-document'
import { hasMspdiBaseline, withoutBaseline, type OpenChoice } from '../../use-case/import-document/import-document'
import {
  HEIGHT_CEILING_REASON,
  SEAM_ABSENT_REASON,
  STACK_SAFETY_CAP_REASON,
  discardQuestionOf,
  isChangingDocumentIn,
  isEditingFieldIn,
  isQuestionAskedIn,
  notificationReasonOfRefusals,
  openSurfaceNameIn,
  type FileFlowDocumentFormat,
  type FileFlowImportAnswer,
  type FileFlowOpenRoute,
  type FileFlowWriteForm,
  type FileOperationState,
  type NotificationReason,
  type SessionEffect,
  type SessionEvent,
} from '../../use-case/advance-screen-session/advance-screen-session'
import {
  exportEmbeddedHtml,
  exportedText,
  extensionOfFormat,
  projectIdentityFromText,
  savedDocumentText,
  writtenVersions,
  type ExchangeFormat,
  type ExportedText,
  type BrokenIntake,
  type DecodedIntake,
  type RefusedIntake,
  type UnreadableMspdi,
  type WrittenVersions,
} from '../../adapter/document-codec/document-codec'
import {
  saveDocumentFile,
  type ChosenFileSaveRequest,
  type DocumentFileSaving,
  type FileStore,
  type OpenedFileState,
  type OpenRoute,
  type SaveFileForm,
} from '../../adapter/file-gateway/file-gateway'
import { exportPng, exportSvg, type ExportScene, type Rasterizer } from '../../adapter/image-exporter/image-exporter'
import {
  DEFAULT_TASK_GROUP_NAME,
  DELAY_DIAGNOSIS_REPORT_EXTENSION,
  DELAY_FIX_LOG_EXTENSION,
  delayFixBackupFileNameOf,
  exportFileNameOf,
  type DelayFixTelling,
  type ExportFormatId,
} from '../../adapter/screen-renderer/screen-renderer'
import type {
  FrameLoopHands,
  FrameValues,
  MergeCandidateLine,
  MergeMapping,
  ReopenApplied,
  ReopenPermission,
} from './frame-loop'
import {
  isSameApartFromViewValues,
  isUnsavedEditsDiscardAgreed,
  type ChangedViewValues,
  type DocumentCommand,
} from '../../use-case/apply-document-change/apply-document-change'
import { storedNamesAPlace } from '../../adapter/input-command-translator/input-command-translator'
import { isSizeSettled } from './frame-run'
import { DOCUMENT_EDIT_APPLIED, EDITED_BY_SCREEN } from './document-write-gate'
import { readInstantOfWrite, readLocalMoment } from './clock-readers'
import { absentReferencesOf, baselineQuestionAskerOf, NOTIFICATION_REASON_OF_RASTER_FAULT, overwriteQuestionAskersOf } from './outcome-notifications-and-questions'
import { openDocumentIntoHold, reopenDocumentIntoHold, unusableMspdiValueHoldOf } from './document-open-flow'
import type { HeldViewPlace } from './view-place'
import { writePageLog } from './page-log'
import startupTemplateManifest from './startup-template-manifest.json'

export const EMBEDDED_DOCUMENT_ELEMENT_ID = 'embedded-document'

export const STARTUP_TEMPLATE_ELEMENT_ID: string = startupTemplateManifest.containerElementId

export const GREATEST_KNOWN_SCHEMA_VERSION: string = startupTemplateManifest.grsJsonVersion

export const OPENED_FILE_KNOWN = {
  greatestKnownVersion: GREATEST_KNOWN_SCHEMA_VERSION,
  containerOrder: [EMBEDDED_DOCUMENT_ELEMENT_ID, STARTUP_TEMPLATE_ELEMENT_ID],
}

const DIAGNOSTIC_FIX_BACKUP_SAVED: SessionEvent = { type: 'diagnosticFixBackupSaved' }
export const AGENT_DOCUMENT_HANDED: SessionEvent = { type: 'agentDocumentHanded' }
export const AGENT_REOPEN_ASKED: SessionEvent = { type: 'agentReopenAsked' }
export const DOCUMENT_OPEN_FAILED: SessionEvent = { type: 'documentOpenFailed' }
export const DOCUMENT_FILE_WRITE_ENDED: SessionEvent = { type: 'documentFileWriteEnded' }

export const EXPORT_CHOOSER_ROW = 'U-54'

export type IncomingFile = Extract<FileOperationState, { readonly kind: 'awaitingOpenChoice' }>['incomingFile']

type BrokenSpotsAsked = Omit<Extract<SessionEvent, { readonly type: 'brokenSpotsAsked' }>, 'type'>

const READING_BROKE_REASON: NotificationReason = 'RS-75'

const WRITING_BROKE_REASON: NotificationReason = 'RS-76'

const URLS_LEFT_OUT_REASON: NotificationReason = 'RS-143'

export const UNLISTED_REASON: NotificationReason = 'RS-15'

type EmbeddedHtmlFaultReason = Exclude<
  Awaited<ReturnType<typeof exportEmbeddedHtml>>,
  { readonly ok: true }
>['fault']['reason']

const NOTIFICATION_REASON_OF_EMBEDDED_HTML_FAULT: Readonly<
  Record<EmbeddedHtmlFaultReason, NotificationReason>
> = {
  appShellUnavailable: 'RS-15',
  unusableElementId: 'RS-42',
  moreThanOneEntry: 'RS-42',
}

export const OPEN_ROUTE_FROM_DROP: OpenRoute = 'drop'

export const OPEN_ROUTE_FROM_CHOOSER: OpenRoute = 'chooser'

export const OPEN_ROUTE_REOPEN: OpenRoute = 'reopen'

const SAVE_FORM: SaveFileForm = 'IO-2'

/** @purity pure */
function extensionOfForm(form: SaveFileForm): string {
  return extensionOfFormat(form)
}

/** @purity pure */
function saveFormOfExportFormat(format: ExportFormatId): SaveFileForm | null {
  return SAVE_FILE_FORMS.find((form) => form === format) ?? null
}

// Spec: IMPS-1036
/** @purity pure */
function suggestedFileNameOf(project: Project, form: SaveFileForm): string {
  return exportFileNameOf(project.title ?? '', extensionOfForm(form))
}

const BUILD_VERSION_META = 'meta[name="grs-built-at"]'
const UTC_SECOND = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/

// Spec: DR-4, AT-171
// Why: the build writes its version into the page head (vite.config.ts); a page without it, a test harness, writes no writerBuiltAt (AT-171).
/** @purity semi-pure-mutable */
export function readPageBuiltAt(): string | null {
  const content = globalThis.document?.querySelector?.(BUILD_VERSION_META)?.getAttribute('content') ?? null
  return content !== null && UTC_SECOND.test(content) ? content : null
}

// Why: the head does not change while the page runs, so the version is read once, when this unit loads.
const PAGE_BUILT_AT = readPageBuiltAt()

// Trap: a function, not the constant; frame-run.ts shares an import cycle with this unit, so the constant may be unset while that one loads.
/** @purity semi-pure-immutable */
export function pageBuiltAt(): string | null {
  return PAGE_BUILT_AT
}

/** @purity pure */
function pageWrittenVersions(): WrittenVersions {
  return writtenVersions(GREATEST_KNOWN_SCHEMA_VERSION, PAGE_BUILT_AT)
}

// Spec: IMPS-1126
// Why: the MSPDI codec words its notices for a reader, not by a row of table T-220, so they share RS-15.
/** @purity non-pure */
export function tellUnlisted(hands: Pick<DocumentFileFlowHands, 'raiseNotification'>, count: number): void {
  if (count > 0) hands.raiseNotification(UNLISTED_REASON, count > 1 ? count : null)
}

export type DocumentFileFlowHands = Pick<
  FrameLoopHands,
  | 'readSession'
  | 'readHeld'
  | 'readValues'
  | 'readEnvironment'
  | 'files'
  | 'rasterizer'
  | 'appShell'
  | 'sendToSession'
  | 'ask'
  | 'sendFromFlow'
  | 'endFileOperation'
  | 'raiseNotification'
  | 'raiseFileFault'
  | 'replaceHeldDocument'
  | 'settingsLimitsOf'
  | 'exportScene'
  | 'writeDocument'
>

export interface FileSavedReading {
  readonly fileSavedAt: string | null
  readonly fileSavedByteLength: number | null
}

export const NO_FILE_SAVED: FileSavedReading = { fileSavedAt: null, fileSavedByteLength: null }

// Spec: FR-101, HS-4, HS-5, HS-6
/** @purity non-pure */
function fileSavedReadingOf(hands: Pick<DocumentFileFlowHands, 'files'>) {
  let fileSaved: FileSavedReading = NO_FILE_SAVED
  let isOpenedFileSaved = false
  let documentGeneration = 0
  return {
    /** @purity semi-pure-mutable */
    documentGeneration: (): number => documentGeneration,
    /** @purity semi-pure-mutable */
    readFileSaved: (): FileSavedReading => fileSaved,
    /** @purity semi-pure-mutable */
    isOpenedFileSaved: (): boolean => isOpenedFileSaved,
    /** @purity non-pure */
    noteFileSaved(byteLength: number, savedAt: string): void {
      fileSaved = { fileSavedAt: savedAt, fileSavedByteLength: byteLength }
      isOpenedFileSaved = true
    },
    /** @purity non-pure */
    noteFileOpened(savedAt: string | null, byteLength: number): void {
      documentGeneration += 1
      fileSaved = savedAt === null ? NO_FILE_SAVED : { fileSavedAt: savedAt, fileSavedByteLength: byteLength }
      isOpenedFileSaved = false
    },
    // Spec: FR-095, HS-5, IMPS-1056, OP-3, FR-060
    /** @purity non-pure */
    forgetOpenedFile(): void {
      documentGeneration += 1
      hands.files?.forgetOpenedFile()
      fileSaved = NO_FILE_SAVED
      isOpenedFileSaved = false
    },
  }
}

// Trap: the session carries the rows opaquely; they are the very FixProposalRow values the report window handed in.
type CheckedFixRows = readonly FixProposalRow[]

export type CarriedFixBundle = Extract<SessionEffect, { readonly type: 'issueDelayFixBundle' }>['fixBundle']

// Spec: FM-10
// Why: derived from delayFixLogRowsOf, so the writer's shape has one source (delay-fixes.ts FixLogWriter).
type FixLogWriter = NonNullable<Parameters<typeof delayFixLogRowsOf>[2]>

type AppliedFixRows = readonly FixProposalRow[]

// Spec: FM-10, RW-12
// Why: the screen's fix entrance writes as the person, the stamp's own screen writer (lastEditedBy).
// Trap: built when called, not at load: document-write-gate.ts shares an import cycle with this file, so EDITED_BY_SCREEN may not yet be set at load.
/** @purity pure */
function screenFixWriter(): FixLogWriter {
  return { type: EDITED_BY_SCREEN }
}

// Why: the log rows carry the minute they were fixed and the bundle's writer, so the window, the Markdown and AM-19 read one log.
interface AppliedFixBundle {
  readonly logRows: readonly FixLogRow[]
  readonly before: Document
  readonly after: Document
}

// Spec: IMPS-650
// Why: the write path refuses a bundle whole and names no row, so the rows are replayed one by one to name it.
/** @purity pure */
function firstRefusedFixRow(
  document: Document,
  fixBundle: CheckedFixRows,
  limits: ReturnType<DocumentFileFlowHands['settingsLimitsOf']>,
): Extract<DelayFixTelling, { readonly kind: 'refused' }> | null {
  let held = document
  for (const row of fixBundle) {
    for (const command of delayFixCommands([row])) {
      const result = editDocument(held, command, limits, DEFAULT_TASK_GROUP_NAME, undefined, undefined, true)
      if (!result.ok) return { kind: 'refused', row, reason: notificationReasonOfRefusals(result.refusals) }
      held = result.document
    }
  }
  return null
}

// Spec: IMPS-647
/** @purity pure */
function matchingFixesOf(document: Document, requested: CheckedFixRows, checks: readonly DelayFixCheck[]) {
  const proposals = proposeDelayFixes(document, delayDiagnosisOf(document), checks)
  const byKey = new Map(proposals.map((row) => [row.key, row]))
  const matches: FixProposalRow[] = []
  for (const row of requested) {
    const current = byKey.get(row.key)
    if (!current?.isChecked || !current.isCheckable || !isSameValue(row.before, current.before) || !isSameValue(row.after, current.after)) {
      return { kind: 'refused', row, reason: 'RS-10' } as const
    }
    matches.push(current)
  }
  return { kind: 'matched', rows: matches } as const
}

/** @purity non-pure */
function delayFixBundleHoldOf(hands: DocumentFileFlowHands) {
  let applied: readonly AppliedFixBundle[] = []
  let telling: DelayFixTelling | null = null
  let backupChecks: readonly DelayFixCheck[] | null = null

  // Spec: IMPS-646, IMPS-649, IMPS-651
  /** @purity non-pure */
  function applyCheckedFixes(fixBundle: CheckedFixRows, frame: FrameValues): void {
    const before = hands.readHeld().document
    telling = firstRefusedFixRow(before, fixBundle, hands.settingsLimitsOf(frame))
    if (telling !== null) return
    hands.writeDocument(delayFixCommands(fixBundle), frame, false, true)
    const after = hands.readHeld().document
    if (after === before) return
    applied = [...applied, { logRows: delayFixLogRowsOf(fixBundle, readLocalMoment(), screenFixWriter()), before, after }]
    telling = { kind: 'fixed', count: fixBundle.length }
  }

  return {
    applyCheckedFixes,
    /** @purity non-pure */
    holdBackupChecks(checks: readonly DelayFixCheck[]): void {
      backupChecks = checks
    },
    // Spec: IMPS-647
    /** @purity non-pure */
    issueDelayFixBundle(carried: CarriedFixBundle, frame: FrameValues | null): void {
      const checks = backupChecks
      backupChecks = null
      if (frame === null || checks === null || !carried?.length) return
      const result = matchingFixesOf(hands.readHeld().document, carried as CheckedFixRows, checks)
      if (result.kind === 'refused') telling = result
      else applyCheckedFixes(result.rows, frame)
    },
    // Spec: RW-17
    /** @purity non-pure */
    forgetSavedFixTelling(saved: DelayFixTelling | null): void {
      if (telling?.kind === 'fixed' && telling === saved) telling = null
    },
    /** @purity non-pure */
    forgetUndoneFixTelling(): void {
      const held = hands.readHeld()
      const latest = applied.at(-1)
      if (telling?.kind === 'fixed' && latest && !isFixBundleStanding(held.history, held.document, latest, (step) => step.document)) telling = null
    },
    /** @purity semi-pure-mutable */
    readDelayFixLog(): readonly FixLogRow[] {
      const held = hands.readHeld()
      return applied.filter((one) => isFixBundleStanding(held.history, held.document, one, (step) => step.document)).flatMap((one) => one.logRows)
    },
    /** @purity semi-pure-mutable */
    readDelayFixTelling: (): DelayFixTelling | null => telling,
    /** @purity non-pure */
    forgetDelayFixLog(): void {
      applied = []
      backupChecks = null
      telling = null
    },
    // Why: the Agent API writes the bundle itself (its own step, no save first); the log kept here names the Agent API's writer (FM-10).
    /** @purity non-pure */
    applyDelayFixes(rows: AppliedFixRows, before: Document, after: Document, fixedBy: FixLogWriter): void {
      if (rows.length === 0 || after === before) return
      applied = [...applied, { logRows: delayFixLogRowsOf(rows, readLocalMoment(), fixedBy), before, after }]
      telling = { kind: 'fixed', count: rows.length }
    },
  }
}

/** @purity non-pure */
function incomingDocumentQuestionAskersOf(hands: DocumentFileFlowHands) {
  let settleOpenChoice: ((choice: OpenChoice | null) => void) | null = null
  // Trap: kept apart from settleOpenChoice; one shared holder settles whichever was waiting.
  let settleMergeMapping: ((mapping: MergeMapping | null) => void) | null = null
  const brokenSpots = brokenSpotsAskerOf(hands)

  // Spec: OP-3, OP-4, OP-13, FR-022, T-290
  // Why: replace only once the discard is confirmed, else null; a handed document is asked the same way, the person answers (JDG-130).
  /** @purity non-pure */
  function askHowToOpen(discarded: Document, incomingFile: IncomingFile, documentFormat: FileFlowDocumentFormat) {
    return new Promise<OpenChoice | null>(/** @purity non-pure */ (answer) => {
      settleOpenChoice = answer
      const question = discardQuestionOf(discarded.scheduleData.project?.title ?? null)
      hands.sendFromFlow({ type: 'documentFileRead', question, incomingFile, isReplacePermitted: false, documentFormat })
    })
  }

  // Spec: IMPS-900
  /** @purity non-pure */
  function askWhichFileToTakeFrom(mergeCandidates: readonly MergeCandidateLine[]): Promise<MergeMapping | null> {
    return new Promise<MergeMapping | null>(/** @purity non-pure */ (answer) => {
      settleMergeMapping = answer
      // Why: a merge lists no unread column; a newer document with one was refused before (FR-360).
      hands.sendFromFlow({ type: 'mergeMappingAsked', mergeCandidates, unreadColumns: [] })
    })
  }

  /** @purity non-pure */
  function settleIncomingDocument(answer: FileFlowImportAnswer | null): void {
    const forChoice = settleOpenChoice
    const forMapping = settleMergeMapping
    settleOpenChoice = null
    settleMergeMapping = null
    if (answer === null) {
      forChoice?.(null)
      forMapping?.(null)
      brokenSpots.settleBrokenSpots(false)
      return
    }
    if (answer.kind === 'openChoice') forChoice?.(answer.openChoice)
    else if (answer.kind === 'mergeMapping') forMapping?.(answer.mergeMapping)
    else brokenSpots.settleBrokenSpots(true)
  }

  const { askWhetherToLeaveOutBrokenSpots } = brokenSpots
  return { askHowToOpen, askWhichFileToTakeFrom, askWhetherToLeaveOutBrokenSpots, settleIncomingDocument }
}

// Spec: FR-382, IMPS-2014, IMPS-2016, IMPS-2017
/** @purity non-pure */
function brokenSpotsAskerOf(hands: Pick<DocumentFileFlowHands, 'sendFromFlow'>) {
  let settle: ((isLeftOut: boolean) => void) | null = null

  /** @purity non-pure */
  function askWhetherToLeaveOutBrokenSpots(spots: BrokenSpotsAsked): Promise<boolean> {
    return new Promise<boolean>(/** @purity non-pure */ (answer) => {
      settle = answer
      hands.sendFromFlow({ type: 'brokenSpotsAsked', ...spots })
    })
  }

  /** @purity non-pure */
  function settleBrokenSpots(isLeftOut: boolean): void {
    const waiting = settle
    settle = null
    waiting?.(isLeftOut)
  }

  return { askWhetherToLeaveOutBrokenSpots, settleBrokenSpots }
}

/** @purity non-pure */
export function documentFileFlowOf(
  hands: DocumentFileFlowHands,
  viewPlace: Pick<HeldViewPlace, 'documentToWrite'>,
  readFixChecks: () => readonly DelayFixCheck[] = () => [],
) {
  /** @purity non-pure */
  function beginReadingDocumentFile(openRoute: FileFlowOpenRoute): void {
    const store = hands.files
    // Why: the Agent API roads read by their own caller, which awaits the outcome (AM-8, AM-38).
    if (openRoute === 'handed' || openRoute === 'agentReopen') return
    if (store === undefined) return hands.endFileOperation(DOCUMENT_OPEN_FAILED)
    const opening = openRoute === 'reopen' ? reopenDocumentIntoHold(hands, flow, store) : openDocumentIntoHold(hands, flow, store, openRoute)
    void opening
      .catch(/** @purity non-pure */ (error: unknown) => {
        writePageLog('error', 'reading a document file broke', error)
        hands.raiseNotification(READING_BROKE_REASON, null)
      })
      .finally(() => hands.endFileOperation(DOCUMENT_OPEN_FAILED))
  }

  // Spec: IMPS-1050
  /** @purity non-pure */
  function beginWritingDocumentFile(writeForm: FileFlowWriteForm): void {
    const store = hands.files
    if (store === undefined) return hands.endFileOperation(DOCUMENT_FILE_WRITE_ENDED)
    // Why: taken here and passed in, so no await inside can swap the document asked for (CS-4).
    // Trap: OP-10 and JDG-3669 can make the written copy another object; the held one is left saved (IMPS-979).
    if (writeForm.kind === 'beforeFixBackup') flow.holdBackupChecks(readFixChecks())
    const began = hands.readHeld().document
    const savedTelling = flow.readDelayFixTelling()
    /** @purity non-pure */
    const onSaved = () => flow.forgetSavedFixTelling(savedTelling)
    const documentGeneration = flow.documentGeneration()
    const isForCurrentDocument = () => documentGeneration === flow.documentGeneration()
    const asked = viewPlace.documentToWrite(began)
    void documentFileWriting(hands, flow, store, { asked, began, isForCurrentDocument, onSaved }, writeForm)
      .catch(/** @purity non-pure */ (error: unknown) => {
        writePageLog('error', 'writing a document file broke', error)
        hands.raiseNotification(WRITING_BROKE_REASON, null)
      })
      .finally(() => hands.endFileOperation(DOCUMENT_FILE_WRITE_ENDED))
  }

  const flow = {
    ...overwriteQuestionAskersOf(hands),
    ...baselineQuestionAskerOf(hands),
    ...incomingDocumentQuestionAskersOf(hands),
    beginReadingDocumentFile,
    beginWritingDocumentFile,
    ...fileSavedReadingOf(hands),
    ...unusableMspdiValueHoldOf(),
    ...unsavedEditsRefusalHoldOf(),
    ...delayFixBundleHoldOf(hands),
  }
  return flow
}

export type DocumentFileFlow = ReturnType<typeof documentFileFlowOf>

// Spec: FR-096, FR-060, SX-1, IMPS-971, DI-5, IMPS-1048
// Why: a file opened as MSPDI or as a single .html is not written over with GRS JSON; OP-12 lets its extension tell the format.
/** @purity pure */
function isOverwritableOpenedFile(openedFile: OpenedFileState, isOpenedFileSaved: boolean): boolean {
  if (openedFile.kind === 'none') return false
  // Trap: judging a file this run saved by its extension asks again on every save whose name lacks it.
  return isOpenedFileSaved || openedFile.fileName.endsWith(extensionOfForm(SAVE_FORM))
}

// Spec: SX-1, HS-4, T-340, CS-4, FR-100, IMPS-979
// Why: the file holds the document held when the save began (CS-4); a later write stays unsaved (DFC-782).
/** @purity non-pure */
async function writeGrsJson(
  hands: DocumentFileFlowHands,
  flow: Pick<DocumentFileFlow, 'noteFileSaved' | 'forgetOpenedFile'>,
  { store, request }: { readonly store: FileStore; readonly request: SaveRequest },
  written: Pick<AskedWrite, 'began' | 'isForCurrentDocument' | 'onSaved'> & { readonly text: string; readonly savedAt: string },
): Promise<void> {
  const saving: DocumentFileSaving = await saveDocumentFile(store, request)
  if (!saving.ok) return hands.raiseFileFault(saving.fault)
  // Why: restoring the target here gave the document now shown a file it never came from.
  if (!written.isForCurrentDocument()) return flow.forgetOpenedFile()
  const openedFileName = saving.openedFile.kind === 'none' ? null : saving.openedFile.fileName
  written.onSaved()
  hands.sendFromFlow({ type: 'documentFileSaved', openedFileName }, written.began)
  flow.noteFileSaved(new TextEncoder().encode(written.text).length, written.savedAt)
  if (hands.readHeld().document !== written.began) hands.sendFromFlow(DOCUMENT_EDIT_APPLIED)
}

// Spec: SK-11, FR-060, FR-096, IMPS-967, IMPS-971, DI-5, IMPS-1048
/** @purity non-pure */
async function saveHeldDocumentToFile(
  hands: DocumentFileFlowHands,
  flow: Pick<DocumentFileFlow, 'askToWriteOverDestination' | 'noteFileSaved' | 'forgetOpenedFile' | 'isOpenedFileSaved' | 'askToWriteOverChangedFile'>,
  store: FileStore,
  { asked: saved, began, isForCurrentDocument, onSaved }: AskedWrite,
): Promise<void> {
  const savedAt = readInstantOfWrite()
  const text = savedDocumentText(documentStampedAt(saved, savedAt), pageWrittenVersions())
  const openedFile = await store.readOpenedFileState()
  const request: SaveRequest = !isOverwritableOpenedFile(openedFile, flow.isOpenedFileSaved())
    ? chosenFileSave(flow, { text }, saved.scheduleData.project ?? {}, SAVE_FORM)
    : { destination: 'openedFile', content: { text }, form: SAVE_FORM, confirmChangedOverwrite: flow.askToWriteOverChangedFile }
  return writeGrsJson(hands, flow, { store, request }, { began, isForCurrentDocument, onSaved, text, savedAt })
}

// Spec: SX-3, RW-15, FR-155, RS-123
// Trap: never through saveDocumentFile, where a GRS JSON becomes the file the next SK-11 writes over (SX-1).
/** @purity non-pure */
async function backupHeldDocumentToFile(
  hands: DocumentFileFlowHands,
  flow: Pick<DocumentFileFlow, 'askToWriteOverOtherFile' | 'askToWriteOverChangedFile'>,
  store: FileStore,
  { asked: saved, isForCurrentDocument }: AskedWrite,
): Promise<void> {
  const extension = extensionOfForm(SAVE_FORM)
  const writing = await store.writeChosenFile({
    bytes: new TextEncoder().encode(savedDocumentText(documentStampedAt(saved, readInstantOfWrite()), pageWrittenVersions())),
    suggestedFileName: delayFixBackupFileNameOf(saved.scheduleData.project?.title ?? '', readLocalMoment(), extension),
    extension,
    isBecomingOpenedFile: false,
    isOpenedFileRefused: true,
    askToWriteOver: flow.askToWriteOverOtherFile,
    askToWriteOverChange: flow.askToWriteOverChangedFile,
  })
  if (!writing.ok) return hands.raiseFileFault(writing.fault)
  if (isForCurrentDocument()) hands.sendFromFlow(DIAGNOSTIC_FIX_BACKUP_SAVED)
}

type DelayFileWriteForm = Extract<FileFlowWriteForm, { readonly kind: 'delayReportExport' | 'delayFixRecordExport' }>

// Spec: FR-134, RW-7, RW-20, IO-8, IO-9, T-290
// Why: no document is written, so the write ends in documentFileWriteEnded and leaves the unsaved edits be (FR-100).
/** @purity non-pure */
async function writeDelayFile(
  hands: Pick<DocumentFileFlowHands, 'raiseFileFault'>,
  flow: Pick<DocumentFileFlow, 'askToWriteOverOtherFile' | 'askToWriteOverChangedFile'>,
  store: FileStore,
  writeForm: DelayFileWriteForm,
): Promise<void> {
  const writing = await store.writeChosenFile({
    bytes: new TextEncoder().encode(writeForm.text),
    suggestedFileName: writeForm.suggestedFileName,
    extension: writeForm.kind === 'delayReportExport' ? DELAY_DIAGNOSIS_REPORT_EXTENSION : DELAY_FIX_LOG_EXTENSION,
    isBecomingOpenedFile: false,
    askToWriteOver: flow.askToWriteOverOtherFile,
    askToWriteOverChange: flow.askToWriteOverChangedFile,
  })
  if (!writing.ok) hands.raiseFileFault(writing.fault)
}

type SaveRequest = Parameters<typeof saveDocumentFile>[1]

interface AskedWrite {
  readonly asked: Document
  readonly began: Document
  readonly isForCurrentDocument: () => boolean
  readonly onSaved: () => void
}

// Spec: SX-1, SX-3
/** @purity non-pure */
function documentFileWriting(
  hands: DocumentFileFlowHands,
  flow: Pick<DocumentFileFlow, 'askToWriteOverDestination' | 'askToWriteOverOtherFile' | 'noteFileSaved' | 'forgetOpenedFile' | 'isOpenedFileSaved' | 'readFileSaved' | 'askToWriteOverChangedFile'>,
  store: FileStore,
  write: AskedWrite,
  writeForm: FileFlowWriteForm,
): Promise<void> {
  switch (writeForm.kind) {
    case 'save':
      return saveHeldDocumentToFile(hands, flow, store, write)
    case 'beforeFixBackup':
      return backupHeldDocumentToFile(hands, flow, store, write)
    case 'export':
      return exportHeldDocumentToFile(hands, flow, store, write, writeForm.format as ExportFormatId)
    case 'delayReportExport':
    case 'delayFixRecordExport':
      return writeDelayFile(hands, flow, store, writeForm)
  }
}

// Spec: FR-096, SK-12, T-340, IMPS-1049, IMPS-1050
/** @purity non-pure */
async function exportHeldDocumentToFile(
  hands: DocumentFileFlowHands,
  flow: Pick<DocumentFileFlow, 'askToWriteOverDestination' | 'noteFileSaved' | 'forgetOpenedFile' | 'readFileSaved' | 'askToWriteOverChangedFile'>,
  store: FileStore,
  { asked: written, began, isForCurrentDocument, onSaved }: AskedWrite,
  format: ExportFormatId,
): Promise<void> {
  const form = saveFormOfExportFormat(format)
  if (form === null) return
  const savedAt = readInstantOfWrite()
  const exported = exportedText(form, written, { stamped: documentStampedAt(written, savedAt), savedLocalAt: readLocalMoment(), versions: pageWrittenVersions() })
  const text = exported?.text ?? null
  const project = written.scheduleData.project ?? {}
  if (form === SAVE_FORM && text !== null) {
    const request = chosenFileSave(flow, { text }, project, form)
    return writeGrsJson(hands, flow, { store, request }, { began, isForCurrentDocument, onSaved, text, savedAt })
  }
  // Why: a form that builds no picture owes no cap stop (CR-440 decision 9); the value rides with the content.
  const picture =
    text === null
      ? await exportPictureContent(hands, form, documentStampedAt(written, flow.readFileSaved().fileSavedAt))
      : { content: { text }, capStopTaskGroupId: null }
  if (picture === null) return

  const saving = await saveDocumentFile(store, chosenFileSave(flow, picture.content, project, form))
  if (saving.ok) {
    // Trap: leave stackSafetyCapToldFor alone; it is the frame's, and touching it silences the screen.
    if (picture.capStopTaskGroupId !== null) hands.raiseNotification(STACK_SAFETY_CAP_REASON, null)
    if (form === 'IO-1') tellMspdiWritten(hands, exported)
    return
  }
  hands.raiseFileFault(saving.fault)
}

// Spec: EX-6, EX-18, EX-20, EX-60, RS-15, RS-108, RS-143
/** @purity non-pure */
function tellMspdiWritten(hands: Pick<DocumentFileFlowHands, 'raiseNotification'>, exported: ExportedText | null): void {
  tellUnlisted(hands, exported?.unlistedNoticeCount ?? 0)
  if ((exported?.leftOutCount ?? 0) > 0) hands.raiseNotification('RS-108', exported?.leftOutCount ?? null)
  if ((exported?.urlLeftOutCount ?? 0) > 0) hands.raiseNotification(URLS_LEFT_OUT_REASON, exported?.urlLeftOutCount ?? null)
}

// Spec: IO-3, IO-4, IO-7, ST-7, IX-6, IX-7
/** @purity non-pure */
async function exportPictureContent(
  hands: DocumentFileFlowHands,
  form: SaveFileForm,
  written: Document,
): Promise<{
  readonly content: ChosenFileSaveRequest['content']
  readonly capStopTaskGroupId: string | null
} | null> {
  switch (form) {
    case 'IO-2':
    case 'IO-1':
      return null
    case 'IO-7': {
      const content = await embeddedHtmlContent(hands, written)
      return content === null ? null : { content, capStopTaskGroupId: null }
    }
    case 'IO-3':
    case 'IO-4': {
      const scene = hands.exportScene()
      if (scene === null) return null
      const capStopTaskGroupId = scene.capStopTaskGroupId
      if (form === 'IO-3') {
        const picture = exportSvg(scene)
        if (!picture.ok) {
          hands.raiseNotification(HEIGHT_CEILING_REASON, null)
          return null
        }
        return { content: { text: picture.svg }, capStopTaskGroupId }
      }
      const rastered = await rasteredContent(hands, scene)
      return rastered === null ? null : { content: rastered, capStopTaskGroupId }
    }
  }
}

// Spec: RS-3, FR-029
// Why: a missing seam says why nothing was written; a silent stop would end the step with nothing said.
/** @purity non-pure */
function requireSeam<Seam>(hands: Pick<DocumentFileFlowHands, 'raiseNotification'>, seam: Seam | undefined): Seam | null {
  if (seam === undefined) hands.raiseNotification(SEAM_ABSENT_REASON, null)
  return seam ?? null
}

// Spec: IO-4, IX-6
/** @purity non-pure */
async function rasteredContent(
  hands: DocumentFileFlowHands,
  scene: ExportScene,
): Promise<ChosenFileSaveRequest['content'] | null> {
  const seam = requireSeam(hands, hands.rasterizer)
  if (seam === null) return null
  const pngBytes = await pngOrNotification(hands, seam, scene)
  return pngBytes === null ? null : { bytes: pngBytes }
}

// Spec: IO-4, IX-6, FR-025
// Why: the one PNG road of a saved picture and a copied one (H08); null after it told why.
/** @purity non-pure */
export async function pngOrNotification(hands: Pick<DocumentFileFlowHands, 'raiseNotification'>, seam: Rasterizer, scene: ExportScene): Promise<Uint8Array | null> {
  const painted = await exportPng(seam, scene)
  if (!painted.ok) {
    hands.raiseNotification(HEIGHT_CEILING_REASON, null)
    return null
  }
  if (!painted.png.ok) {
    hands.raiseNotification(NOTIFICATION_REASON_OF_RASTER_FAULT[painted.png.fault.reason], null)
    return null
  }
  return painted.png.pngBytes
}

// Spec: IO-7
/** @purity non-pure */
async function embeddedHtmlContent(
  hands: DocumentFileFlowHands,
  written: Document,
): Promise<ChosenFileSaveRequest['content'] | null> {
  const seam = requireSeam(hands, hands.appShell)
  if (seam === null) return null
  const made = await exportEmbeddedHtml(seam, written, pageWrittenVersions())
  if (!made.ok) {
    hands.raiseNotification(NOTIFICATION_REASON_OF_EMBEDDED_HTML_FAULT[made.fault.reason], null)
    return null
  }
  return { text: made.html }
}

// Spec: FR-096, DI-1
/** @purity pure */
function chosenFileSave(
  flow: Pick<DocumentFileFlow, 'askToWriteOverDestination' | 'askToWriteOverChangedFile'>,
  content: ChosenFileSaveRequest['content'],
  project: Project,
  form: SaveFileForm,
): ChosenFileSaveRequest {
  return {
    destination: 'chosenFile',
    content,
    form,
    suggestedFileName: suggestedFileNameOf(project, form),
    extension: extensionOfForm(form),
    // Why: fileName is null, not asked of the store (a second outside read, R7.4), so DI-4 asks before every existing file.
    identity: { fileName: null, projectName: project.name ?? null, projectId: project.uid ?? null },
    projectIdentityFromText: /** @purity pure */ (text) => projectIdentityFromText(text, GREATEST_KNOWN_SCHEMA_VERSION),
    confirmOverwrite: flow.askToWriteOverDestination,
    confirmChangedOverwrite: flow.askToWriteOverChangedFile,
  }
}

// Spec: FR-096, SK-12
/** @purity non-pure */
export function answerSettledFormat(hands: DocumentFileFlowHands, format: ExportFormatId): boolean {
  // Trap: taken down before both gates, so each gate must raise a notification, or the chooser closes with nothing said (FR-029).
  hands.sendToSession({ type: 'flowSurfaceAnswered', surfaceName: EXPORT_CHOOSER_ROW }, hands.readValues())
  if (requireSeam(hands, hands.files) === null) return true
  hands.sendToSession({ type: 'documentFileWriteAsked', writeForm: { kind: 'export', format }, fixBundle: null }, hands.readValues())
  return true
}

const LIMITATIONS_ROWS: ReadonlySet<string> = new Set(['U-72', 'U-73'])

// Spec: OP-24, IMPS-1033, T-290
// Why: OK closes the surface first, so the next one the answer raises (U-56, QN-5) is not refused by an awaiting surface.
/** @purity non-pure */
export function answerLimitations(hands: DocumentFileFlowHands, isProceeding: boolean, frame: FrameValues): boolean {
  const surfaceName = openSurfaceNameIn(hands.readSession())
  if (surfaceName === null || !LIMITATIONS_ROWS.has(surfaceName)) return false
  if (!isProceeding) {
    hands.sendToSession({ type: 'surfaceCloseAsked', target: 'surface' }, frame)
    return true
  }
  hands.sendToSession({ type: 'flowSurfaceAnswered', surfaceName }, frame)
  hands.sendToSession({ type: 'limitationsAccepted' }, frame)
  return true
}

/** @purity non-pure */
export function askToOpenDroppedFile(hands: DocumentFileFlowHands): void {
  if (hands.files !== undefined) hands.sendToSession({ type: 'documentOpenAsked', openRoute: OPEN_ROUTE_FROM_DROP }, hands.readValues())
  if (isSizeSettled(hands.readEnvironment())) hands.ask()
}

// <generated -- do not edit by hand>
// Single source of truth:
//   docs/spec/01-04-requirements.md (table T-024)
// Rebuild: npm run gen   ||   npm run gen:check fails on drift.
// Spec: T-024, FR-096
const SAVE_FILE_FORMS: readonly SaveFileForm[] = ['IO-2', 'IO-1', 'IO-7', 'IO-3', 'IO-4']
// </generated>

// Spec: OP-22
// Why: the document of the last unsavedEditsExist refusal (OP-22); its stamp is the one the refusal handed out.
/** @purity non-pure */
function unsavedEditsRefusalHoldOf() {
  let refused: Document | null = null
  return {
    /** @purity semi-pure-mutable */
    readUnsavedEditsRefusal: (): Document | null => refused,
    /** @purity non-pure */
    noteUnsavedEditsRefusal: (document: Document): void => void (refused = document),
  }
}

export type ReopenRefusal = Extract<ReopenApplied, { readonly isReplaced: false }>

export type ReopenReason = ReopenRefusal['reason']

export interface ReopenCheckRoad {
  readonly hands: Pick<DocumentFileFlowHands, 'readSession' | 'readHeld'>
  readonly flow: Pick<DocumentFileFlow, 'readUnsavedEditsRefusal' | 'noteUnsavedEditsRefusal'>
  readonly readSavedDocument: () => Document
}

export const NO_OPENED_FILE_MESSAGE = 'the page holds no file the person opened; call requestOpenFile'
export const FILE_OPERATION_RUNNING_MESSAGE = 'another open or save is running on the page; try again shortly'
const PERSON_BUSY_MESSAGE = 'the person is busy on the page; try again shortly'
const UNSAVED_EDITS_MESSAGE =
  'the page holds unsaved edits; ask the person whether to discard them, then call again with canDiscardUnsavedEdits true and the stamp of this refusal'
export const REOPEN_BROKE_MESSAGE = 'GRS did not reopen the file: the reopen broke partway for an unexpected reason, and the reopen changed nothing'
export const NOT_WHOLE_MESSAGE = 'GRS could not read the whole file: the file is missing, empty, written partway or broken'

/** @purity pure */
export function reopenRefused(reason: ReopenReason, what: string, refusals?: ReopenRefusal['refusals']): ReopenRefusal {
  return refusals === undefined ? { isReplaced: false, reason, what } : { isReplaced: false, reason, what, refusals }
}

// Spec: OP-22, AG-9
/** @purity pure */
function busyReasonOf(session: ReturnType<DocumentFileFlowHands['readSession']>): ReopenReason | null {
  if (isChangingDocumentIn(session)) return 'dragInProgress'
  if (isEditingFieldIn(session)) return 'inPlaceEditInProgress'
  return isQuestionAskedIn(session) ? 'questionInProgress' : null
}

// Spec: OP-22, OP-23, FR-100, IMPS-979
// Why: asked before the read and again just before the replace (OP-22), for the person may start editing while the file is read.
/** @purity non-pure */
export function refusalBeforeReplacing(
  road: ReopenCheckRoad,
  permission: Pick<ReopenPermission, 'canDiscardUnsavedEdits' | 'expectedStamp'>,
): ReopenRefusal | null {
  const busy = busyReasonOf(road.hands.readSession())
  if (busy !== null) return reopenRefused(busy, PERSON_BUSY_MESSAGE)
  const held = road.hands.readHeld().document
  if (isSameApartFromViewValues(held, road.readSavedDocument())) return null
  const refused = road.flow.readUnsavedEditsRefusal()
  if (permission.canDiscardUnsavedEdits && isUnsavedEditsDiscardAgreed(held, refused, permission.expectedStamp)) return null
  road.flow.noteUnsavedEditsRefusal(held)
  return reopenRefused('unsavedEditsExist', UNSAVED_EDITS_MESSAGE)
}

const REOPEN_REASON_OF_INTAKE_REFUSAL: Readonly<Record<RefusedIntake['refusal'], ReopenReason>> = {
  'RS-25': 'schemaViolation',
  'RS-64': 'grsJsonVersionTooNew',
  'RS-91': 'grsJsonVersionTooOld',
  'RS-120': 'documentInvalid',
  'RS-67': 'openedFileUnreadable',
  'RS-96': 'schemaViolation',
  'RS-109': 'documentInvalid',
}

// Spec: OP-22, RS-50, RS-121, RS-142, MR-14, MR-15, IMPS-2320
// Why: a task left out is lost from the file at the next save; a reference goes only on the AI's removesMissingReferences (BGQA143 Q8).
/** @purity pure */
export function reopenIntakeOf(intake: DecodedIntake, removesMissingReferences: boolean | null): DecodedIntake | ReopenRefusal {
  const tasks = intake.exclusions.droppedTaskNames.map(/** @purity pure */ (name) => name ?? '(no name)')
  if (tasks.length > 0) {
    const what = `GRS cannot use the dates of ${String(tasks.length)} task(s): ${tasks.join(', ')}. Ask the person to correct the dates in the file.`
    return reopenRefused('documentInvalid', `GRS did not reopen the file: ${what}`)
  }
  const absent = absentReferencesOf(intake.document)
  const links = [...intake.exclusions.skippedPredecessorLinks, ...absent.references.skippedPredecessorLinks]
  const parents = [...intake.exclusions.removedParentReferences, ...absent.references.removedParentReferences]
  if (links.length === 0 && parents.length === 0) return intake
  if (removesMissingReferences === true) {
    return { ...intake, document: absent.document, exclusions: { ...intake.exclusions, skippedPredecessorLinks: links, removedParentReferences: parents } }
  }
  const told = [
    ...links.map(/** @purity pure */ (link) => `${link.successorName ?? '(no name)'} <- UID ${String(link.predecessorUid)}`),
    ...parents.map(/** @purity pure */ (one) => `${one.childName ?? '(no name)'} -> ${one.parentUid === null ? 'no parent row' : `UID ${String(one.parentUid)}`}`),
  ].join(', ')
  const what = `GRS did not reopen the file: tasks refer to tasks that are not in the file: ${told}`
  if (removesMissingReferences === false) return reopenRefused('documentInvalid', what)
  return { ...reopenRefused('importNotApplied', `${what}; ask the person whether GRS removes the references, then call again with removesMissingReferences`), cause: 'missingReferenceChoiceNeeded' }
}

// Spec: OP-22, FR-382, MR-4, AV-3
// Why: no FR-382 question and no notification: the person answers broken spots on a Ctrl+R of their own (OP-22).
/** @purity pure */
export function refusalOfDecoding(decoded: DecodedIntake | RefusedIntake | UnreadableMspdi | BrokenIntake): ReopenRefusal | null {
  if ('unlistedFaultCount' in decoded && decoded.structureRefusals.length > 0) {
    const message = 'GRS did not reopen the file: two tasks share a UID, or parent tasks or predecessor links form a ring. documentFaults lists the places.'
    return reopenRefused('documentInvalid', message, decoded.structureRefusals)
  }
  if ('unlistedFaultCount' in decoded || 'repaired' in decoded) return reopenRefused('openedFileUnreadable', NOT_WHOLE_MESSAGE)
  if (!('refusal' in decoded)) return null
  if (decoded.isNotParsed === true) return reopenRefused('openedFileUnreadable', NOT_WHOLE_MESSAGE)
  const reason = REOPEN_REASON_OF_INTAKE_REFUSAL[decoded.refusal]
  const refused = reopenRefused(reason, `GRS did not reopen the file: the file was refused as ${reason}`)
  return decoded.faults === undefined ? refused : { ...refused, readingFaults: decoded.faults }
}

// Spec: OP-23, OP-10, UN-7, UN-8, UN-16
// Why: written as the person's own view writes, after the replace, so the saved document stays the document read and the unsaved mark stands.
/** @purity non-pure */
export function keepViewValues(hands: Pick<DocumentFileFlowHands, 'readValues' | 'readHeld' | 'writeDocument'>, changed: ChangedViewValues): void {
  const frame = hands.readValues()
  if (frame === null) return
  const asRead = hands.readHeld().document
  const read = settingsOf(asRead)
  const kept: Record<string, unknown> = { ...changed.settings }
  const place = changed.settings.scrollPosition
  if (place !== undefined && !storedNamesAPlace(asRead, { ...read, scrollPosition: place })) delete kept['scrollPosition']
  const readValues = read as Readonly<Record<string, unknown>>
  const set = Object.fromEntries(Object.entries(kept).filter(([key, value]) => !isSameValue(value, readValues[key])))
  const readZoom: Readonly<Record<string, unknown>> = read.verticalZoom ?? {}
  const zoom = Object.fromEntries(Object.entries(changed.verticalZoom).filter(([key, value]) => !isSameValue(value, readZoom[key])))
  const commands: DocumentCommand[] = []
  if (Object.keys(set).length > 0) commands.push({ type: 'editDocumentSettings', set } as DocumentCommand)
  if (Object.keys(zoom).length > 0) commands.push({ type: 'editVerticalZoom', set: { verticalZoom: zoom } } as DocumentCommand)
  if (commands.length > 0) hands.writeDocument(commands, frame)
}

// Why: a notification raised while reading waits for the replace; a refusal shows nothing on the screen (OP-22).
/** @purity non-pure */
export function heldBackNotificationsOf<THands extends Pick<DocumentFileFlowHands, 'raiseNotification'>>(outer: THands) {
  const held: [NotificationReason, number | null][] = []
  return {
    hands: { ...outer, raiseNotification: /** @purity non-pure */ (reason: NotificationReason, count: number | null) => void held.push([reason, count]) },
    /** @purity non-pure */
    release: (): void => {
      for (const [reason, count] of held) outer.raiseNotification(reason, count)
    },
  }
}

export type ImportedFormat = Exclude<ExchangeFormat, 'singleHtml'>

const NO_MSPDI_BASELINE_REASON: NotificationReason = 'RS-122'

// Spec: OP-4, OP-9, QN-22, QN-23, RS-122
/** @purity non-pure */
export async function incomingWithBaselineChoice(
  hands: Pick<DocumentFileFlowHands, 'raiseNotification' | 'readHeld'>,
  flow: Pick<DocumentFileFlow, 'askWhetherToTakeMspdiBaseline'>,
  applying: { readonly format: ImportedFormat; readonly choice: OpenChoice; readonly incoming: Document },
): Promise<Document | null> {
  const { format, choice, incoming } = applying
  if (format !== 'mspdi') return incoming
  const hasBaseline = hasMspdiBaseline(format, incoming)
  if (choice !== 'baseline') {
    if (!hasBaseline) return incoming
    return (await flow.askWhetherToTakeMspdiBaseline('QN-22')) ? incoming : withoutBaseline(incoming)
  }
  if (!hasBaseline) {
    hands.raiseNotification(NO_MSPDI_BASELINE_REASON, null)
    return null
  }
  const isBaselineHeld = (hands.readHeld().document.scheduleData.baselineTasks?.length ?? 0) > 0
  if (!isBaselineHeld) return incoming
  return (await flow.askWhetherToTakeMspdiBaseline('QN-23')) ? incoming : null
}

const MSPDI_BASELINE_CHOICE_MESSAGE =
  'GRS did not reopen the file: the MSPDI file holds a Baseline; ask the person whether GRS also applies the Baseline, then call again with appliesMspdiBaseline'

// Spec: OP-4, AM-38
// Why: the Agent API road asks no QN-22 on the screen; a Baseline 0 with the argument left out refuses the reopen (BGQA137 Q8 b).
/** @purity pure */
export function baselineChoiceRefusalOf(read: { readonly readIn: { readonly format: ImportedFormat }; readonly incoming: Document }, permission: ReopenPermission): ReopenRefusal | null {
  if (!hasMspdiBaseline(read.readIn.format, read.incoming) || permission.appliesMspdiBaseline !== null) return null
  return { ...reopenRefused('importNotApplied', MSPDI_BASELINE_CHOICE_MESSAGE), cause: 'mspdiBaselineChoiceNeeded' }
}

// Why: the answer names the question by its unchanging English name, never a row id (BGQA122 Q11).
export const OPEN_AS_QUESTION = 'openAsQuestion'

// Spec: AG-12, AV-15, OP-3, U-61, IMPS-905
/** @purity non-pure */
export function askingOpeningFlow<F extends Pick<DocumentFileFlow, 'askHowToOpen' | 'askWhichFileToTakeFrom'>>(flow: F, onAsked: (asked: typeof OPEN_AS_QUESTION) => void): F {
  return {
    ...flow,
    /** @purity non-pure */
    askHowToOpen: (discarded, incomingFile, documentFormat) => {
      const answer = flow.askHowToOpen(discarded, incomingFile, documentFormat)
      onAsked(OPEN_AS_QUESTION)
      return answer
    },
    /** @purity non-pure */
    askWhichFileToTakeFrom: (mergeCandidates) => {
      const answer = flow.askWhichFileToTakeFrom(mergeCandidates)
      onAsked(OPEN_AS_QUESTION)
      return answer
    },
  }
}
