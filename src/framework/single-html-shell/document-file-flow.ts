// File: SingleHtmlShell frame loop: carries the document file flow (table T-290): open, save, export and a handed document.
// @unit      UF-165  (docs/spec/05-07-design.md, table T-075)
// @component SingleHtmlShell, layer Framework (table T-062)
// @purity    non-pure

import type { Document } from '../../entity/document-model/document/document'
import {
  SETTINGS_DEFAULTS,
  type DocumentSettings,
} from '../../entity/document-model/document-settings/document-settings'
import {
  dayOf,
  delayFixCommands,
  delayFixLogRowsOf,
  isWorkingDayUnlikeMinutesPerDay,
  type FixLogRow,
  type FixProposalRow,
  type Project,
  utcOffsetOfKey,
} from '../../entity/document-model/schedule/schedule'
import { editDocument, listsOf, settingsOf, wbsSubtreesOf } from '../../use-case/edit-document/edit-document'
import { holdsWorkValues, taskUidsWithAnUnusableDate } from '../../use-case/exchange-with-wbs-master/exchange-with-wbs-master'
import { documentStampedAt } from '../../use-case/save-and-share-document/save-and-share-document'
import { missingTaskNamesOf } from '../../use-case/merge-schedules/merge-schedules'
import type {
  FileFlowImportAnswer,
  FileFlowOpenRoute,
  FileFlowQuestion,
  FileFlowWriteForm,
  FileOperationState,
  NoticeReason,
  SessionEffect,
  SessionEvent,
} from '../../use-case/advance-screen-session/advance-screen-session'
import {
  NOTICE_DISPLAY_OF_REASON,
  NOTICE_WORDS_ROW_OF_REASON,
} from '../../use-case/advance-screen-session/advance-screen-session'
import { importDocument, type ImportRequest, type OpenChoice } from '../../use-case/import-document/import-document'
import { validateImportedDocument } from '../../use-case/validate-imported-document/validate-imported-document'
import {
  documentFromEmbeddedHtml,
  documentFromJson,
  documentFromMspdi,
  exportEmbeddedHtml,
  extensionOfFormat,
  formatFromFile,
  jsonFromDocument,
  mspdiFromDocument,
  type ExchangeFormat,
  type FormatMismatch,
  type WrittenVersions,
} from '../../adapter/document-codec/document-codec'
import {
  openDocumentFile,
  saveDocumentFile,
  type ChosenFileSaveRequest,
  type DocumentFileSaving,
  type FileStore,
  type OpenedFileState,
  type OpenRoute,
  type ProjectIdentity,
  type SaveFileForm,
} from '../../adapter/file-gateway/file-gateway'
import { exportPng, exportSvg, type ExportScene, type Rasterizer } from '../../adapter/image-exporter/image-exporter'
import {
  DEFAULT_TASK_GROUP_NAME,
  delayFixBackupFileNameOf,
  exportFileNameOf,
  tableViewsOnTheirColumns,
  type DelayFixTelling,
  type ExportFormatId,
} from '../../adapter/screen-renderer/screen-renderer'
import type {
  FrameLoopHands,
  FrameValues,
  HandedImport,
  MergeCandidateLine,
  MergeChoices,
  MergeMapping,
} from './frame-loop'
import { isSizeSettled } from './frame-run'
import { EDITED_BY_SCREEN, HISTORY_LIMITS } from './document-write-gate'
import { readInstantOfWrite, readLocalMoment, readSystemStandardTimeZone } from './clock-readers'
import {
  CONFIRMATION_MANNER,
  HEIGHT_CEILING_REASON,
  NOTICE_REASON_OF_RASTER_FAULT,
  SEAM_ABSENT_REASON,
  STACK_SAFETY_CAP_REASON,
  WORKING_TIMES_UNLIKE_DAY_REASON,
  discardQuestionOf,
  noWorkingWeekdayReason,
  noticeReasonOfRefusals,
  type ConfirmationQuestion,
} from './outcome-notices-and-questions'
import { OPEN_CHOOSER_ROW } from './screen-session-queries'
import type { HeldViewPlace } from './view-place'
import { writePageLog } from './page-log'
import startupTemplateManifest from './startup-template-manifest.json'

export const EMBEDDED_DOCUMENT_ELEMENT_ID = 'embedded-document'

export const STARTUP_TEMPLATE_ELEMENT_ID: string = startupTemplateManifest.containerElementId

export const GREATEST_KNOWN_SCHEMA_VERSION: string = startupTemplateManifest.schemaVersion

const OPEN_ROUTE_CONTAINER_ORDER: readonly string[] = [EMBEDDED_DOCUMENT_ELEMENT_ID, STARTUP_TEMPLATE_ELEMENT_ID]

const DIAGNOSTIC_FIX_BACKUP_SAVED: SessionEvent = { type: 'diagnosticFixBackupSaved' }
export const AGENT_DOCUMENT_HANDED: SessionEvent = { type: 'agentDocumentHanded' }
export const DOCUMENT_OPEN_FAILED: SessionEvent = { type: 'documentOpenFailed' }
export const DOCUMENT_FILE_WRITE_ENDED: SessionEvent = { type: 'documentFileWriteEnded' }

export const EXPORT_CHOOSER_ROW = 'U-54'

const NOT_OPENABLE_HTML_REASON: Extract<NoticeReason, 'RS-67'> = 'RS-67'

const OVERWRITE_QUESTION: ConfirmationQuestion = 'QN-4'

type IncomingFile = Extract<FileOperationState, { readonly kind: 'awaitingOpenChoice' }>['incomingFile']

type JsonRefusalReason = Extract<ReturnType<typeof documentFromJson>, { readonly ok: false }>['reason']

const NOTICE_REASON_OF_FORMAT_MISMATCH: Readonly<Record<FormatMismatch, NoticeReason>> = {
  extension: 'RS-11',
  firstCharacter: 'RS-12',
  both: 'RS-13',
}

const SEVERAL_FILES_DROPPED_REASON: NoticeReason = 'RS-14'

const SETTINGS_CLAMPED_REASON: NoticeReason = 'RS-51'

const PERCENT_COMPLETE_RECOUNTED_REASON: NoticeReason = 'RS-52'

const DUPLICATE_LEAVES_REASON: NoticeReason = 'RS-60'

const OVERLAY_NOT_DRAWN_REASON: NoticeReason = 'RS-16'

const MERGE_OVERWROTE_REASON: NoticeReason = 'RS-71'

const MERGE_KEPT_REASON: NoticeReason = 'RS-72'

const NEWER_FORMAT_UNREAD_REASON: NoticeReason = 'RS-48'

const NEWER_FORMAT_OPENED_REASON: NoticeReason = 'RS-63'

const READING_BROKE_REASON: NoticeReason = 'RS-75'

const WRITING_BROKE_REASON: NoticeReason = 'RS-76'

const WORK_NOT_REWRITTEN_REASON: NoticeReason = 'RS-77'

const UNLISTED_REASON: NoticeReason = 'RS-15'

type EmbeddedHtmlFaultReason = Exclude<
  Awaited<ReturnType<typeof exportEmbeddedHtml>>,
  { readonly ok: true }
>['fault']['reason']

const NOTICE_REASON_OF_EMBEDDED_HTML_FAULT: Readonly<
  Record<EmbeddedHtmlFaultReason, NoticeReason>
> = {
  appShellUnavailable: 'RS-15',
  unusableElementId: 'RS-42',
  moreThanOneEntry: 'RS-42',
}

const NO_DROPPED_SEEDS: ReadonlySet<number> = new Set<number>()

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

// Spec: OP-6
/** @purity pure */
function defaultDocumentSettings(): DocumentSettings {
  const built: Record<string, unknown> = {}
  for (const [dotted, value] of Object.entries(SETTINGS_DEFAULTS)) {
    const path = dotted.split('.')
    const leaf = path.pop()
    if (leaf === undefined) continue
    let foundAt = built
    for (const step of path) {
      const standing = foundAt[step]
      const group =
        typeof standing === 'object' && standing !== null
          ? (standing as Record<string, unknown>)
          : {}
      foundAt[step] = group
      foundAt = group
    }
    foundAt[leaf] = value
  }
  return built as DocumentSettings
}

const DEFAULT_DOCUMENT_SETTINGS: DocumentSettings = defaultDocumentSettings()

// Spec: IMPS-1036
/** @purity pure */
function suggestedFileNameOf(project: Project, form: SaveFileForm): string {
  return exportFileNameOf(project.title ?? '', extensionOfForm(form))
}

// Spec: AT-140, FR-101, HS-11, IMPS-993
// Why: the file names the shape this build writes, not the one it was read in (CR-851).
/** @purity pure */
function savedDocumentText(document: Document, savedAt: string): string {
  return jsonFromDocument(documentStampedAt(document, savedAt), writtenVersions())
}

/** @purity pure */
function writtenVersions(): WrittenVersions {
  const buildVersionUtc = BUILD_VERSION_UTC
  return buildVersionUtc === null
    ? { schemaVersionUtc: GREATEST_KNOWN_SCHEMA_VERSION }
    : { schemaVersionUtc: GREATEST_KNOWN_SCHEMA_VERSION, buildVersionUtc }
}

const BUILD_VERSION_META = 'meta[name="grs-build-version"]'
const UTC_SECOND = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/

// Spec: DR-4, AT-171
// Why: the build writes its version into the page head (vite.config.ts); a page without it -- a test harness --
// writes no buildVersionUtc, which AT-171 allows, rather than a value that is not the build's.
/** @purity semi-pure-mutable */
export function readBuildVersionUtc(): string | null {
  const content = globalThis.document?.querySelector?.(BUILD_VERSION_META)?.getAttribute('content') ?? null
  return content !== null && UTC_SECOND.test(content) ? content : null
}

// Why: the head does not change while the page runs, so the version is read once, when this unit loads.
const BUILD_VERSION_UTC = readBuildVersionUtc()

// Trap: a function, not the constant; frame-run.ts shares an import cycle with this unit, so the constant may be unset while that one loads.
/** @purity semi-pure-immutable */
export function pageBuildVersionUtc(): string | null {
  return BUILD_VERSION_UTC
}

interface WriteMoment {
  readonly savedAt: string
  readonly savedLocalAt: string
}

interface ExportedText {
  readonly text: string
  readonly unlistedNoticeCount: number
}

// Spec: FR-096, AT-140, DV-12, EX-6, IMPS-994
/** @purity pure */
function exportedText(form: SaveFileForm, document: Document, moment: WriteMoment): ExportedText | null {
  switch (form) {
    case 'IO-2':
      return { text: savedDocumentText(document, moment.savedAt), unlistedNoticeCount: 0 }
    case 'IO-1': {
      const encoded = mspdiFromDocument(document, moment.savedLocalAt)
      return { text: encoded.text, unlistedNoticeCount: encoded.notices.length }
    }
    case 'IO-3':
    case 'IO-4':
    case 'IO-7':
      return null
  }
}

type ImportedFormat = Exclude<ExchangeFormat, 'singleHtml'>

// Spec: IO-7
// Why: the document a single .html carries is a GRS JSON, and is taken in as a GRS JSON file is.
/** @purity pure */
function importedFormatOf(format: ExchangeFormat): ImportedFormat {
  return format === 'singleHtml' ? 'grsJson' : format
}

interface DecodedIntake {
  readonly document: Document
  readonly clampedCount: number
  readonly recountedCount: number
  readonly duplicateLeaves: number
  readonly unlistedNoticeCount: number
  readonly unreadColumns: readonly string[]
  readonly isNewerFormat: boolean
}

interface RefusedIntake {
  readonly refusal: JsonRefusalReason | typeof NOT_OPENABLE_HTML_REASON
}

// Why: table T-233 has no row for why an MSPDI could not be read, so each fault falls to RS-15.
interface UnreadableMspdi {
  readonly unlistedFaultCount: number
}

// Spec: OP-12, FR-073, IMPS-1074, IMPS-1075, IMPS-469, IMPS-1071
/** @purity pure */
function decodedDocument(
  format: ExchangeFormat,
  text: string,
  current: Document,
): DecodedIntake | RefusedIntake | UnreadableMspdi {
  if (format === 'grsJson' || format === 'singleHtml') {
    // Trap: omit this argument and OP-7 silently answers notCompared (FR-073).
    const read =
      format === 'grsJson'
        ? documentFromJson(text, GREATEST_KNOWN_SCHEMA_VERSION)
        : documentFromEmbeddedHtml(text, OPEN_ROUTE_CONTAINER_ORDER, GREATEST_KNOWN_SCHEMA_VERSION)
    if (!read.ok && read.reason === 'entryCountNotOne') return { refusal: NOT_OPENABLE_HTML_REASON }
    return read.ok
      ? {
          document: read.document,
          clampedCount: read.clampedCount,
          recountedCount: read.recountedCount,
          duplicateLeaves: 0,
          unlistedNoticeCount: 0,
          unreadColumns: read.unreadColumns,
          isNewerFormat: read.formatVersion === 'newerThanKnown',
        }
      : { refusal: read.reason }
  }
  const read = documentFromMspdi(text, current)
  return read.ok
    ? {
        document: read.document,
        clampedCount: 0,
        // Why: an MSPDI keeps the percent complete it carried (FR-012, FR-021).
        recountedCount: 0,
        duplicateLeaves: read.duplicateLeaves,
        unlistedNoticeCount: read.notices.length,
        unreadColumns: [],
        isNewerFormat: false,
      }
    : { unlistedFaultCount: read.faults.length }
}

// Spec: IMPS-1007
/** @purity non-pure */
function acceptedIntake(
  hands: Pick<DocumentFileFlowHands, 'raiseNotice'>,
  decoded: DecodedIntake | RefusedIntake | UnreadableMspdi,
): DecodedIntake | null {
  if ('unlistedFaultCount' in decoded) {
    tellUnlisted(hands, decoded.unlistedFaultCount)
    return null
  }
  if (!('refusal' in decoded)) return decoded
  hands.raiseNotice(decoded.refusal, null)
  return null
}

// Spec: IMPS-1126
// Why: the MSPDI codec words its notices for a reader, not by a row of table T-220, so they share RS-15.
/** @purity non-pure */
function tellUnlisted(hands: Pick<DocumentFileFlowHands, 'raiseNotice'>, count: number): void {
  if (count > 0) hands.raiseNotice(UNLISTED_REASON, count > 1 ? count : null)
}

interface NewerFormatReading {
  readonly isNewerFormat: boolean
  readonly couldNotBeRead: readonly string[]
  readonly isUnreadAsked: boolean
}

const NOT_NEWER: NewerFormatReading = { isNewerFormat: false, couldNotBeRead: [], isUnreadAsked: false }

// Spec: IMPS-1000, IMPS-1003, IMPS-1008
/** @purity non-pure */
function tellNewerFormat(hands: Pick<DocumentFileFlowHands, 'raiseNotice'>, reading: NewerFormatReading): void {
  const { isNewerFormat, couldNotBeRead, isUnreadAsked } = reading
  if (!isNewerFormat) return
  if (couldNotBeRead.length === 0) return hands.raiseNotice(NEWER_FORMAT_OPENED_REASON, null)
  // Temporary: spec says unread columns ask whether to go on (FR-073, U-61); here U-61 stands
  // only for a merge with candidates, so the other opens tell RS-48 after opening (DFC-855). Until: DFC-855 is fixed.
  if (!isUnreadAsked) hands.raiseNotice(NEWER_FORMAT_UNREAD_REASON, null)
}

// Spec: DI-3
/** @purity pure */
function projectIdentityFromText(text: string): ProjectIdentity | null {
  // Trap: omit the version and documentFromJson silently answers notCompared.
  const read = documentFromJson(text, GREATEST_KNOWN_SCHEMA_VERSION)
  if (!read.ok) return null
  const project = read.document.scheduleData.project
  return { projectName: project?.name ?? null, projectId: project?.uid ?? null }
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
  | 'raiseNotice'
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
  let hasSavedOpenedFile = false
  return {
    /** @purity semi-pure-mutable */
    readFileSaved: (): FileSavedReading => fileSaved,
    /** @purity semi-pure-mutable */
    hasSavedOpenedFile: (): boolean => hasSavedOpenedFile,
    /** @purity non-pure */
    noteFileSaved(byteLength: number, savedAt: string): void {
      fileSaved = { fileSavedAt: savedAt, fileSavedByteLength: byteLength }
      hasSavedOpenedFile = true
    },
    /** @purity non-pure */
    noteFileOpened(savedAt: string | null, byteLength: number): void {
      fileSaved = savedAt === null ? NO_FILE_SAVED : { fileSavedAt: savedAt, fileSavedByteLength: byteLength }
      hasSavedOpenedFile = false
    },
    // Spec: FR-095, HS-5, IMPS-1056
    /** @purity non-pure */
    forgetOpenedFile(): void {
      hands.files?.forgetOpenedFile()
      fileSaved = NO_FILE_SAVED
      hasSavedOpenedFile = false
    },
  }
}

// Trap: the session carries the rows opaquely; they are the very FixProposalRow values the report window handed in.
type CheckedFixRows = readonly FixProposalRow[]

export type CarriedFixBundle = Extract<SessionEffect, { readonly type: 'issueDelayFixBundle' }>['fixBundle']

// Spec: FM-10
// Why: derived from delayFixLogRowsOf, so the writer's shape has one source (delay-fixes.ts FixLogWriter).
type FixLogWriter = NonNullable<Parameters<typeof delayFixLogRowsOf>[2]>

type LandedFixRows = readonly FixProposalRow[]

// Spec: FM-10, RW-12
// Why: the screen's fix entrance writes as the person, the stamp's own screen writer (lastEditedBy).
// Trap: built when called, not at load: document-write-gate.ts shares an import cycle with this file, so EDITED_BY_SCREEN may not yet be set at load.
/** @purity pure */
function screenFixWriter(): FixLogWriter {
  return { type: EDITED_BY_SCREEN }
}

// Why: the log rows carry the minute they were fixed and the bundle's writer, so the window, the Markdown and AM-19 read one log.
interface LandedFixBundle {
  readonly logRows: readonly FixLogRow[]
  readonly before: Document
  readonly after: Document
}

type HeldNow = ReturnType<DocumentFileFlowHands['readHeld']>

// Why: a bundle stands while its own step is done: undone it leaves the log, a replacement drops it (RW-16).
/** @purity pure */
function isFixBundleStanding(held: HeldNow, landed: LandedFixBundle): boolean {
  const done = held.history.done
  return done.some((one, at) => one.step.document === landed.before && (done[at + 1]?.step.document ?? held.document) === landed.after)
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
      const result = editDocument(held, command, limits, DEFAULT_TASK_GROUP_NAME)
      if (!result.ok) return { kind: 'refused', row, reason: noticeReasonOfRefusals(result.refusals) }
      held = result.document
    }
  }
  return null
}

// Why: issued as one write, so the bundle lands whole as one undo step (UN-21) or not at all.
/** @purity non-pure */
function delayFixBundleHoldOf(hands: DocumentFileFlowHands) {
  let landed: readonly LandedFixBundle[] = []
  let telling: DelayFixTelling | null = null
  return {
    // Spec: IMPS-647, IMPS-649, IMPS-651, IMPS-652, FM-10
    /** @purity non-pure */
    issueDelayFixBundle(carried: CarriedFixBundle, frame: FrameValues | null): void {
      const fixBundle = carried as CheckedFixRows | null
      if (frame === null || fixBundle === null || fixBundle.length === 0) return
      const before = hands.readHeld().document
      telling = firstRefusedFixRow(before, fixBundle, hands.settingsLimitsOf(frame))
      if (telling !== null) return
      hands.writeDocument(delayFixCommands(fixBundle), frame)
      const after = hands.readHeld().document
      if (after === before) return
      landed = [...landed, { logRows: delayFixLogRowsOf(fixBundle, readLocalMoment(), screenFixWriter()), before, after }]
      telling = { kind: 'fixed', count: fixBundle.length }
    },
    /** @purity semi-pure-mutable */
    readDelayFixLog(): readonly FixLogRow[] {
      const held = hands.readHeld()
      return landed.filter((one) => isFixBundleStanding(held, one)).flatMap((one) => one.logRows)
    },
    /** @purity semi-pure-mutable */
    readDelayFixTelling: (): DelayFixTelling | null => telling,
    /** @purity non-pure */
    forgetDelayFixLog(): void {
      landed = []
      telling = null
    },
    // Why: the Agent API writes the bundle itself (its own step, no save first); only the log is kept here, with the
    // writer the Agent API names (FM-10).
    /** @purity non-pure */
    landDelayFixes(rows: LandedFixRows, before: Document, after: Document, fixedBy: FixLogWriter): void {
      if (rows.length === 0 || after === before) return
      landed = [...landed, { logRows: delayFixLogRowsOf(rows, readLocalMoment(), fixedBy), before, after }]
      telling = { kind: 'fixed', count: rows.length }
    },
  }
}

/** @purity non-pure */
export function documentFileFlowOf(
  hands: DocumentFileFlowHands,
  viewPlace: Pick<HeldViewPlace, 'documentToWrite'>,
) {
  // Why: continuations, not states: the machine's effects settle them (CR-460 decision 5).
  let settleOpenChoice: ((choice: OpenChoice | null) => void) | null = null
  // Trap: kept apart from settleOpenChoice; one shared holder settles whichever was waiting.
  let settleMergeMapping: ((mapping: MergeMapping | null) => void) | null = null
  let settleOverwrite: ((isProceeding: boolean) => void) | null = null

  // Spec: DI-4, QN-4, T-290
  /** @purity non-pure */
  function askToWriteOverDestination(): Promise<boolean> {
    return new Promise<boolean>(/** @purity non-pure */ (answer) => {
      settleOverwrite = answer
      const question: FileFlowQuestion = { manner: CONFIRMATION_MANNER, question: OVERWRITE_QUESTION, items: [] }
      hands.sendFromFlow({ type: 'overwriteQuestionRaised', question })
    })
  }

  // Spec: OP-3, OP-4, OP-13, FR-022, T-290
  // Why: replace only once the discard is confirmed, null when discarded or closed; effects settle it.
  // A handed document is asked the same way: the person answers, never the caller (JDG-130).
  /** @purity non-pure */
  function askHowToOpen(discarded: Document, incomingFile: IncomingFile) {
    return new Promise<OpenChoice | null>(/** @purity non-pure */ (answer) => {
      settleOpenChoice = answer
      hands.sendFromFlow({ type: 'documentFileRead', question: discardQuestionOf(discarded), incomingFile })
    })
  }

  // Spec: IMPS-900
  /** @purity non-pure */
  function askWhichFileToTakeFrom(
    mergeCandidates: readonly MergeCandidateLine[],
    unreadColumns: readonly string[],
  ): Promise<MergeMapping | null> {
    return new Promise<MergeMapping | null>(/** @purity non-pure */ (answer) => {
      settleMergeMapping = answer
      hands.sendFromFlow({ type: 'mergeMappingAsked', mergeCandidates, unreadColumns })
    })
  }

  /** @purity non-pure */
  function beginReadingDocumentFile(openRoute: FileFlowOpenRoute): void {
    const store = hands.files
    if (openRoute === 'handed') return
    if (store === undefined) return hands.endFileOperation(DOCUMENT_OPEN_FAILED)
    const opening = openRoute === 'reopen' ? reopenDocumentIntoHold(hands, flow, store) : openDocumentIntoHold(hands, flow, store, openRoute)
    void opening
      .catch(/** @purity non-pure */ (error: unknown) => {
        writePageLog('error', 'reading a document file broke', error)
        hands.raiseNotice(READING_BROKE_REASON, null)
      })
      .finally(() => hands.endFileOperation(DOCUMENT_OPEN_FAILED))
  }

  // Spec: IMPS-1050
  /** @purity non-pure */
  function beginWritingDocumentFile(writeForm: FileFlowWriteForm): void {
    const store = hands.files
    if (store === undefined) return hands.endFileOperation(DOCUMENT_FILE_WRITE_ENDED)
    // Why: taken here and passed in, so no await inside can swap the document asked for (CS-4).
    // OP-10 gives the written copy the startup template's place; the held document keeps its own.
    const asked = viewPlace.documentToWrite(hands.readHeld().document)
    void documentFileWriting(hands, flow, store, asked, writeForm)
      .catch(/** @purity non-pure */ (error: unknown) => {
        writePageLog('error', 'writing a document file broke', error)
        hands.raiseNotice(WRITING_BROKE_REASON, null)
      })
      .finally(() => hands.endFileOperation(DOCUMENT_FILE_WRITE_ENDED))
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
      return
    }
    if (answer.kind === 'openChoice') forChoice?.(answer.openChoice)
    else forMapping?.(answer.mergeMapping)
  }

  /** @purity non-pure */
  function answerOverwriteQuestion(isProceeding: boolean): void {
    const settle = settleOverwrite
    settleOverwrite = null
    settle?.(isProceeding)
  }

  const flow = {
    askToWriteOverDestination,
    askHowToOpen,
    askWhichFileToTakeFrom,
    settleIncomingDocument,
    answerOverwriteQuestion,
    beginReadingDocumentFile,
    beginWritingDocumentFile,
    ...fileSavedReadingOf(hands),
    ...delayFixBundleHoldOf(hands),
  }
  return flow
}

export type DocumentFileFlow = ReturnType<typeof documentFileFlowOf>

type OpeningFlow = Pick<DocumentFileFlow, 'askHowToOpen' | 'askWhichFileToTakeFrom' | 'noteFileOpened'>

interface ReadInFile {
  readonly format: ImportedFormat
  readonly byteLength: number
  readonly fileName: string | null
}

// Spec: OP-16
/** @purity pure */
function incomingFileOf(readIn: ReadInFile, incoming: Document): IncomingFile {
  return { fileName: readIn.fileName, byteLength: readIn.byteLength, documentTitle: incoming.scheduleData.project?.title ?? null }
}

/** @purity non-pure */
export function answerOpenChoice(hands: DocumentFileFlowHands, openChoice: OpenChoice, frame: FrameValues | null): void {
  hands.sendToSession({ type: 'flowSurfaceAnswered', surfaceName: OPEN_CHOOSER_ROW }, frame)
  hands.sendToSession({ type: 'openChoiceAnswered', openChoice, question: discardQuestionOf(hands.readHeld().document) }, frame)
}

type ReportedLines = Omit<Extract<SessionEvent, { readonly type: 'documentOpenLanded' }>, 'type' | 'openedFileName' | 'openChoice'>

interface ReadingTally {
  readonly hands: DocumentFileFlowHands
  readonly counted: () => ReportedLines['reportedCounts']
}

// Spec: IMPS-1133
// Why: held until the reading lands, and dropped with the tally when it does not (nothing was taken in).
/** @purity non-pure */
function readingTallyOf(outer: DocumentFileFlowHands): ReadingTally {
  const counts = new Map<string, number>()
  /** @purity non-pure */
  const raiseNotice = (reason: NoticeReason, affectedCount: number | null): void => {
    if (NOTICE_DISPLAY_OF_REASON[reason] !== 'report') return outer.raiseNotice(reason, affectedCount)
    const row = NOTICE_WORDS_ROW_OF_REASON[reason]
    counts.set(row, (counts.get(row) ?? 0) + (affectedCount ?? 1))
  }
  return { hands: { ...outer, raiseNotice }, counted: () => [...counts].map(([reason, count]) => ({ reason, count })) }
}

// Spec: FR-076, T-220, NT-3, NT-1, IMPS-1134, IMPS-1135
// Why: a rule that is no row of table T-220 has no words of its own, so it falls to RS-15.
/** @purity non-pure */
function tellImportRefusals(
  hands: Pick<DocumentFileFlowHands, 'raiseNotice'>,
  refusals: readonly { readonly rule: string }[],
): void {
  const counts = new Map<NoticeReason, number>()
  for (const one of refusals) {
    const row = Object.hasOwn(NOTICE_DISPLAY_OF_REASON, one.rule) ? (one.rule as NoticeReason) : UNLISTED_REASON
    counts.set(row, (counts.get(row) ?? 0) + 1)
  }
  for (const [row, count] of counts) hands.raiseNotice(row, count > 1 ? count : null)
}

// Spec: IMPS-470
/** @purity non-pure */
function handedReadingOf(hands: Pick<DocumentFileFlowHands, 'raiseNotice'>, handed: HandedImport) {
  const recounted = handed.recountedCount ?? 0
  if (recounted > 0) hands.raiseNotice(PERCENT_COMPLETE_RECOUNTED_REASON, recounted)
  return {
    readIn: { format: importedFormatOf(handed.format), byteLength: handed.byteLength, fileName: null } as ReadInFile,
    incoming: handed.incoming,
    newer: { ...NOT_NEWER, isNewerFormat: handed.isNewerFormat, couldNotBeRead: handed.unreadColumns },
  }
}

type ImportReport = Extract<ReturnType<typeof importDocument>, { readonly ok: true }>['report']

/** @purity non-pure */
function landOpenedDocument(
  hands: DocumentFileFlowHands,
  names: ReportedLines,
  openChoice: OpenChoice,
  newer: NewerFormatReading,
  openedFileName: string | null = null,
): void {
  hands.sendFromFlow({ type: 'documentOpenLanded', ...names, openedFileName, openChoice })
  tellNewerFormat(hands, newer)
}

// Spec: MG-14, RS-71, RS-72, OP-15, RS-16, IMPS-1457
// Why: a zero count tells nothing (MG-14); an overlay or a replacement is no merge.
/** @purity non-pure */
function tellImportReport(hands: Pick<DocumentFileFlowHands, 'raiseNotice'>, report: ImportReport): void {
  const notDrawn = report.baselineTaskUidsNotDrawn.length
  if (report.choice === 'baseline' && notDrawn > 0) hands.raiseNotice(OVERLAY_NOT_DRAWN_REASON, notDrawn)
  if (report.choice !== 'merge') return
  const overwritten = report.overwrittenTaskUids.length
  if (overwritten > 0) hands.raiseNotice(MERGE_OVERWROTE_REASON, overwritten)
  const kept = report.taskUidsOnlyInCurrent.length
  if (kept > 0) hands.raiseNotice(MERGE_KEPT_REASON, kept)
}

// Spec: MG-14, OP-15, T-290
// Why: asked a second time because ReplaceOutcome carries no ImportReport.
/** @purity non-pure */
function landImportedDocument(
  reading: ReadingTally,
  request: ImportRequest,
  droppedTaskNames: readonly (string | null)[],
  newer: NewerFormatReading,
): void {
  const outcome = importDocument(request)
  const report = outcome.ok ? outcome.report : null
  if (report !== null) tellImportReport(reading.hands, report)
  const missingTaskNames = missingTaskNamesOf(request.current, report)
  const lines = { droppedTaskNames, missingTaskNames, reportedCounts: reading.counted() }
  landOpenedDocument(reading.hands, lines, request.choice, newer)
}

// Spec: FR-060, FR-101, HS-6, T-290, IMPS-968
// Why: only a replace makes the file read the save target; a merge or an overlay makes a document no file holds.
/** @purity non-pure */
function landReplacedDocument(
  reading: ReadingTally,
  flow: Pick<OpeningFlow, 'noteFileOpened'>,
  store: FileStore | null,
  droppedTaskNames: readonly (string | null)[],
  newer: NewerFormatReading,
  readIn: ReadInFile,
  incoming: Document,
): void {
  store?.adoptFileReadToOpen()
  flow.noteFileOpened(incoming.documentStamp?.fileSavedAt ?? null, readIn.byteLength)
  const lines = { droppedTaskNames, missingTaskNames: [], reportedCounts: reading.counted() }
  landOpenedDocument(reading.hands, lines, 'replace', newer, readIn.fileName)
}

// Spec: OP-18, T-372, FR-046, FR-130, S-445, S-636
// Why: corrections made as a replaced GRS JSON opens, never an unsaved edit: a filter or sort on a column no table holds goes, and so does a report filter with no Status Date to diagnose by.
/** @purity pure */
export function documentAsOpened(document: Document): Document {
  const settings = settingsOf(document)
  const held = settings.tableWindows ?? {}
  const views = tableViewsOnTheirColumns(held)
  const report = views.delayDiagnosisReportWindow
  const isUndiagnosable = report?.isScheduleFilteredByChecks === true && dayOf(document.scheduleData.project?.statusDate ?? null) === null
  const kept = isUndiagnosable && report !== undefined ? { ...views, delayDiagnosisReportWindow: { ...report, isScheduleFilteredByChecks: false } } : views
  return kept === held ? document : { ...document, documentSettings: { ...settings, tableWindows: kept } }
}

// Spec: FR-023, CD-1
// Why: a Task whose date cannot be used goes with its WBS subtree, and the open goes on without it.
/** @purity pure */
function withUnusableDatesDropped(
  hands: Pick<DocumentFileFlowHands, 'settingsLimitsOf'>,
  incoming: Document,
  verdict: ReturnType<typeof validateImportedDocument>,
): { readonly document: Document; readonly droppedNames: readonly (string | null)[] } {
  const tasks = listsOf(incoming.scheduleData).tasks
  const droppedSeeds = verdict.ok ? NO_DROPPED_SEEDS : taskUidsWithAnUnusableDate(verdict.refusals, tasks)
  const lost = wbsSubtreesOf(tasks, droppedSeeds)
  const droppedNames = tasks.filter((task) => lost.has(task.uid)).map((task) => task.name ?? null)
  let document = incoming
  for (const uid of droppedSeeds) {
    if (!listsOf(document.scheduleData).tasks.some((one) => one.uid === uid)) continue
    const result = editDocument(document, { type: 'deleteTask', taskUid: uid }, hands.settingsLimitsOf(null), DEFAULT_TASK_GROUP_NAME)
    if (result.ok) document = result.document
  }
  return { document, droppedNames }
}

// Spec: OP-2, OP-5, OP-12, OP-18, T-230
/** @purity non-pure */
export async function openDocumentIntoHold(
  outer: DocumentFileFlowHands, flow: OpeningFlow, store: FileStore | null,
  route: OpenRoute,
  handed: HandedImport | null = null,
): Promise<boolean> {
  const reading = readingTallyOf(outer)
  const hands = reading.hands
  const current = hands.readHeld().document

  let handedIn: ReadInFile | null = null
  let incoming: Document
  let newer = NOT_NEWER
  if (handed !== null) {
    const read = handedReadingOf(hands, handed)
    ;({ readIn: handedIn, incoming, newer } = read)
  } else if (store === null) {
    return false
  } else {
    const opening = await openDocumentFile(store, route)
    if (!opening.ok) {
      hands.raiseFileFault(opening.fault)
      return false
    }
    if (opening.ignoredFileCount > 0) return refusedWith(hands, SEVERAL_FILES_DROPPED_REASON)
    const file = opening.file

    const reading = formatFromFile(file.fileName, file.text)
    if (!reading.ok) {
      hands.raiseNotice(NOTICE_REASON_OF_FORMAT_MISMATCH[reading.mismatch], null)
      return false
    }
    const decoded = acceptedIntake(hands, decodedDocument(reading.format, file.text, current))
    if (decoded === null) return false
    handedIn = { format: importedFormatOf(reading.format), byteLength: file.byteLength, fileName: file.fileName }
    incoming = reading.format === 'mspdi' ? withSystemTimeZone(decoded.document) : decoded.document
    tellDecodedIntake(hands, decoded)
    newer = { ...NOT_NEWER, isNewerFormat: decoded.isNewerFormat, couldNotBeRead: decoded.unreadColumns }
  }
  const readIn = handedIn

  const verdict = validateImportedDocument(
    {
      document: incoming,
      byteLength: readIn.byteLength,
      emptyRowTaskUids: [],
    },
  )
  const dropping = withUnusableDatesDropped(hands, incoming, verdict)
  const droppedNames = dropping.droppedNames
  incoming = dropping.document
  const afterDropping =
    droppedNames.length === 0
      ? verdict
      : validateImportedDocument(
          { document: incoming, byteLength: readIn.byteLength, emptyRowTaskUids: [] },
        )
  if (!afterDropping.ok) {
    tellImportRefusals(outer, afterDropping.refusals)
    return false
  }

  // Trap: refuse before the input becomes current; drawing such a calendar throws.
  const noWorkingWeekday = noWorkingWeekdayReason(incoming)
  if (noWorkingWeekday !== null) return refusedWith(hands, noWorkingWeekday)

  const choice = await flow.askHowToOpen(current, incomingFileOf(readIn, incoming))
  if (choice === null) return false
  const isDiscardConfirmed = choice === 'replace'

  const importing = {
    incoming,
    format: readIn.format,
    isValidationPassed: true,
    isAnotherOpenInProgress: false,
    isUnsavedEditsDiscardConfirmed: isDiscardConfirmed,
    merge: null,
    defaultSettings: DEFAULT_DOCUMENT_SETTINGS,
    importSessionId: crypto.randomUUID(),
  }

  if (choice === 'replace') {
    const replaced = hands.replaceHeldDocument({ row: 'RD-4', importing: { ...importing, incoming: documentAsOpened(incoming), choice } })
    if (replaced) landReplacedDocument(reading, flow, store, droppedNames, newer, readIn, incoming)
    if (replaced) tellOpenedCalendar(hands, incoming)
    return replaced
  }
  // Unimplemented: OPQ-25
  let mergeAnswers: MergeChoices | null = null
  const asked =
    choice === 'merge' ? importDocument({ ...importing, choice, current: hands.readHeld().document }) : null
  if (asked !== null && !asked.ok && asked.refusal.reason === 'mappingNotChosen') {
    const mapping = await flow.askWhichFileToTakeFrom(
      asked.refusal.candidates.map((candidate) => ({
        currentUid: candidate.currentTaskUid,
        incomingUid: candidate.incomingTaskUid,
        currentName: candidate.currentTaskName,
        incomingName: candidate.incomingTaskName,
        ...(candidate.alsoMatchedByOrigin === undefined
          ? {}
          : { originMatchedName: candidate.alsoMatchedByOrigin.incomingTaskName }),
      })),
      newer.couldNotBeRead,
    )
    if (mapping === null) return false
    if (mapping.kind === 'cancelImport') return false
    mergeAnswers = { mapping, profileConflict: null, settingsConflict: null }
  }

  // Trap: read again here, not current, which predates the waits.
  const importedAgainst = hands.readHeld().document
  const landed = hands.replaceHeldDocument({
    row: 'RD-3',
    importing: { ...importing, choice, merge: mergeAnswers },
    historyLimits: HISTORY_LIMITS,
    editedBy: EDITED_BY_SCREEN,
    updatedAt: readInstantOfWrite(),
  })

  if (!landed) return false
  const request = { ...importing, choice, merge: mergeAnswers, current: importedAgainst }
  landImportedDocument(reading, request, droppedNames, { ...newer, isUnreadAsked: mergeAnswers !== null })
  return landed
}

/** @purity non-pure */
function refusedWith(hands: Pick<DocumentFileFlowHands, 'raiseNotice'>, reason: NoticeReason): false {
  hands.raiseNotice(reason, null)
  return false
}

// Spec: OP-13
/** @purity non-pure */
async function reopenDocumentIntoHold(
  hands: DocumentFileFlowHands,
  flow: OpeningFlow,
  store: FileStore,
): Promise<void> {
  const openedFile = await store.readOpenedFileState()
  if (openedFile.kind === 'none') return
  await openDocumentIntoHold(hands, flow, store, OPEN_ROUTE_REOPEN)
}

// Spec: FR-156, BK-4, IMPS-745
// Why: MSPDI holds no zone, so a read MSPDI is the PC's standard time, told to nobody (FR-156).
/** @purity semi-pure-mutable */
function withSystemTimeZone(document: Document): Document {
  const utcOffset = utcOffsetOfKey(readSystemStandardTimeZone()) ?? document.scheduleData.scheduleDataTimeZone.utcOffset
  return { ...document, scheduleData: { ...document.scheduleData, scheduleDataTimeZone: { utcOffset } } }
}

// Spec: FR-304
/** @purity non-pure */
function tellOpenedCalendar(hands: Pick<DocumentFileFlowHands, 'raiseNotice'>, opened: Document): void {
  if (isWorkingDayUnlikeMinutesPerDay(opened.scheduleData)) hands.raiseNotice(WORKING_TIMES_UNLIKE_DAY_REASON, null)
}

// Spec: IMPS-470
/** @purity non-pure */
function tellDecodedIntake(hands: Pick<DocumentFileFlowHands, 'raiseNotice'>, decoded: DecodedIntake): void {
  if (decoded.clampedCount > 0) hands.raiseNotice(SETTINGS_CLAMPED_REASON, decoded.clampedCount)
  if (decoded.recountedCount > 0) hands.raiseNotice(PERCENT_COMPLETE_RECOUNTED_REASON, decoded.recountedCount)
  if (decoded.duplicateLeaves > 0) hands.raiseNotice(DUPLICATE_LEAVES_REASON, decoded.duplicateLeaves)
  tellUnlisted(hands, decoded.unlistedNoticeCount)
}

type HandedFirstReading = Pick<HandedImport, 'unreadColumns' | 'isNewerFormat'> & {
  readonly recountedCount?: number
}

const ASKED_MERGE_SURFACE = 'U-61'

// Spec: AG-12, AV-15, OP-3, U-61, IMPS-905
/** @purity non-pure */
function askingOpeningFlow(flow: OpeningFlow, onAsked: (asked: typeof ASKED_MERGE_SURFACE) => void): OpeningFlow {
  return {
    ...flow,
    /** @purity non-pure */
    askHowToOpen: (discarded, incomingFile) => {
      const answer = flow.askHowToOpen(discarded, incomingFile)
      onAsked(ASKED_MERGE_SURFACE)
      return answer
    },
    /** @purity non-pure */
    askWhichFileToTakeFrom: (mergeCandidates, unreadColumns) => {
      const answer = flow.askWhichFileToTakeFrom(mergeCandidates, unreadColumns)
      onAsked(ASKED_MERGE_SURFACE)
      return answer
    },
  }
}

// Spec: AM-8, FR-022, FR-073, IMPS-904, IMPS-905
// Trap: the handed document's unread columns were dropped at its first decode; a caller holding that reading passes it.
/** @purity non-pure */
export async function takeInHandedDocument(
  hands: DocumentFileFlowHands,
  flow: OpeningFlow,
  incoming: Document,
  firstReading?: HandedFirstReading,
  onAsked: (asked: typeof ASKED_MERGE_SURFACE) => void = () => undefined,
): Promise<boolean> {
  const before = hands.readSession()
  hands.sendToSession(AGENT_DOCUMENT_HANDED, null)
  if (hands.readSession() === before) return false
  try {
    const handedText = jsonFromDocument(incoming)
    const reread = documentFromJson(handedText, GREATEST_KNOWN_SCHEMA_VERSION)
    const landed = await openDocumentIntoHold(hands, askingOpeningFlow(flow, onAsked), null, OPEN_ROUTE_FROM_CHOOSER, {
      incoming,
      format: 'grsJson',
      byteLength: new TextEncoder().encode(handedText).length,
      unreadColumns: firstReading?.unreadColumns ?? (reread.ok ? reread.unreadColumns : []),
      isNewerFormat: firstReading?.isNewerFormat ?? (reread.ok && reread.formatVersion === 'newerThanKnown'),
      // Trap: the reread finds nothing to recount; the count is the first reading's.
      recountedCount: firstReading?.recountedCount ?? 0,
    })
    return landed
  } finally {
    hands.endFileOperation(DOCUMENT_OPEN_FAILED)
  }
}

// Spec: FR-096, FR-060, SX-1, IMPS-971, DI-5, IMPS-1048
// Why: a file opened as MSPDI or as a single .html is not written over with GRS JSON; its first save
// asks for a file. OP-12 opens a file only when its extension names its format, so the extension tells.
/** @purity pure */
function isOverwritableOpenedFile(openedFile: OpenedFileState, hasSavedOpenedFile: boolean): boolean {
  if (openedFile.kind === 'none') return false
  // Trap: judging a file this run saved by its extension asks again on every save whose name lacks it.
  return hasSavedOpenedFile || openedFile.fileName.endsWith(extensionOfForm(SAVE_FORM))
}

// Spec: SX-1, HS-4, T-340
/** @purity non-pure */
function landSavedDocument(
  hands: DocumentFileFlowHands,
  flow: Pick<DocumentFileFlow, 'noteFileSaved'>,
  saving: Extract<DocumentFileSaving, { readonly ok: true }>,
  byteLength: number,
  savedAt: string,
): void {
  const openedFileName = saving.openedFile.kind === 'none' ? null : saving.openedFile.fileName
  hands.sendFromFlow({ type: 'documentFileSaved', openedFileName })
  flow.noteFileSaved(byteLength, savedAt)
}

/** @purity pure */
function byteLengthOfText(text: string): number {
  return new TextEncoder().encode(text).length
}

// Spec: SK-11, FR-060, FR-096, IMPS-967, IMPS-971, DI-5, IMPS-1048
/** @purity non-pure */
async function saveHeldDocumentToFile(
  hands: DocumentFileFlowHands,
  flow: Pick<DocumentFileFlow, 'askToWriteOverDestination' | 'noteFileSaved' | 'hasSavedOpenedFile'>,
  store: FileStore,
  saved: Document,
): Promise<void> {
  const savedAt = readInstantOfWrite()
  const text = savedDocumentText(saved, savedAt)
  const project = saved.scheduleData.project ?? {}

  const openedFile = await store.readOpenedFileState()
  const saving: DocumentFileSaving =
    !isOverwritableOpenedFile(openedFile, flow.hasSavedOpenedFile())
      ? await saveDocumentFile(store, chosenFileSave(flow, { text }, project, SAVE_FORM))
      : await saveDocumentFile(store, {
          destination: 'openedFile',
          content: { text },
          form: SAVE_FORM,
        })

  if (saving.ok) return landSavedDocument(hands, flow, saving, byteLengthOfText(text), savedAt)
  hands.raiseFileFault(saving.fault)
}

// Spec: SX-3, RW-15, FR-155
// Trap: never through saveDocumentFile, where a GRS JSON becomes the file the next SK-11 writes over (SX-1).
/** @purity non-pure */
async function backupHeldDocumentToFile(
  hands: DocumentFileFlowHands,
  flow: Pick<DocumentFileFlow, 'askToWriteOverDestination'>,
  store: FileStore,
  saved: Document,
): Promise<void> {
  const extension = extensionOfForm(SAVE_FORM)
  const writing = await store.writeChosenFile({
    bytes: new TextEncoder().encode(savedDocumentText(saved, readInstantOfWrite())),
    suggestedFileName: delayFixBackupFileNameOf(saved.scheduleData.project?.title ?? '', readLocalMoment(), extension),
    extension,
    isBecomingOpenedFile: false,
    askToWriteOver: async (there) => there.kind === 'empty' || (await flow.askToWriteOverDestination()),
  })
  if (writing.ok) return hands.sendFromFlow(DIAGNOSTIC_FIX_BACKUP_SAVED)
  hands.raiseFileFault(writing.fault)
}

// Spec: IMPS-646
// Why: the overwrite before a fix is the very save of SK-11; only the backup takes its own road.
/** @purity non-pure */
function documentFileWriting(
  hands: DocumentFileFlowHands,
  flow: Pick<DocumentFileFlow, 'askToWriteOverDestination' | 'noteFileSaved' | 'hasSavedOpenedFile' | 'readFileSaved'>,
  store: FileStore,
  asked: Document,
  writeForm: FileFlowWriteForm,
): Promise<void> {
  switch (writeForm.kind) {
    case 'save':
    case 'beforeFixOverwrite':
      return saveHeldDocumentToFile(hands, flow, store, asked)
    case 'beforeFixBackup':
      return backupHeldDocumentToFile(hands, flow, store, asked)
    case 'export':
      return exportHeldDocumentToFile(hands, flow, store, asked, writeForm.format as ExportFormatId)
  }
}

// Spec: FR-096, SK-12, T-340, IMPS-1049, IMPS-1050
/** @purity non-pure */
async function exportHeldDocumentToFile(
  hands: DocumentFileFlowHands,
  flow: Pick<DocumentFileFlow, 'askToWriteOverDestination' | 'noteFileSaved' | 'readFileSaved'>,
  store: FileStore,
  written: Document,
  format: ExportFormatId,
): Promise<void> {
  const form = saveFormOfExportFormat(format)
  if (form === null) return
  const savedAt = readInstantOfWrite()
  const exported = exportedText(form, written, { savedAt, savedLocalAt: readLocalMoment() })
  const text = exported?.text ?? null
  // Why: a form that builds no picture owes no cap stop (CR-440 decision 9); the value rides with the content.
  const picture =
    text === null
      ? await exportPictureContent(hands, form, documentStampedAt(written, flow.readFileSaved().fileSavedAt))
      : { content: { text }, capStopTaskGroupId: null }
  if (picture === null) return

  const saving = await saveDocumentFile(
    store,
    chosenFileSave(flow, picture.content, written.scheduleData.project ?? {}, form),
  )
  if (saving.ok) {
    if (form === SAVE_FORM && text !== null) return landSavedDocument(hands, flow, saving, byteLengthOfText(text), savedAt)
    // Trap: leave stackSafetyCapToldFor alone; it is the frame's, and touching it silences the screen.
    if (picture.capStopTaskGroupId !== null) hands.raiseNotice(STACK_SAFETY_CAP_REASON, null)
    if (form === 'IO-1') tellMspdiWritten(hands, written, exported?.unlistedNoticeCount ?? 0)
    return
  }
  hands.raiseFileFault(saving.fault)
}

// Spec: EX-3, EX-6, RS-77, RS-15
/** @purity non-pure */
function tellMspdiWritten(hands: Pick<DocumentFileFlowHands, 'raiseNotice'>, written: Document, noticeCount: number): void {
  if (holdsWorkValues(written)) hands.raiseNotice(WORK_NOT_REWRITTEN_REASON, null)
  tellUnlisted(hands, noticeCount)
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
          hands.raiseNotice(HEIGHT_CEILING_REASON, null)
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
function requireSeam<Seam>(hands: Pick<DocumentFileFlowHands, 'raiseNotice'>, seam: Seam | undefined): Seam | null {
  if (seam === undefined) hands.raiseNotice(SEAM_ABSENT_REASON, null)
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
  const pngBytes = await pngOrNotice(hands, seam, scene)
  return pngBytes === null ? null : { bytes: pngBytes }
}

// Spec: IO-4, IX-6, FR-025
// Why: the one PNG road of a saved picture and a copied one (H08); null after it told why.
/** @purity non-pure */
export async function pngOrNotice(hands: Pick<DocumentFileFlowHands, 'raiseNotice'>, seam: Rasterizer, scene: ExportScene): Promise<Uint8Array | null> {
  const painted = await exportPng(seam, scene)
  if (!painted.ok) {
    hands.raiseNotice(HEIGHT_CEILING_REASON, null)
    return null
  }
  if (!painted.png.ok) {
    hands.raiseNotice(NOTICE_REASON_OF_RASTER_FAULT[painted.png.fault.reason], null)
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
  const made = await exportEmbeddedHtml(seam, written, writtenVersions())
  if (!made.ok) {
    hands.raiseNotice(NOTICE_REASON_OF_EMBEDDED_HTML_FAULT[made.fault.reason], null)
    return null
  }
  return { text: made.html }
}

// Spec: FR-096, DI-1
/** @purity pure */
function chosenFileSave(
  flow: Pick<DocumentFileFlow, 'askToWriteOverDestination'>,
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
    // Why: fileName is null rather than asked of the store, which would be a second outside read
    // (R7.4); a null name matches no destination, so DI-4 asks before every existing file.
    identity: { fileName: null, projectName: project.name ?? null, projectId: project.uid ?? null },
    projectIdentityFromText,
    confirmOverwrite: flow.askToWriteOverDestination,
  }
}

// Spec: FR-096, SK-12
/** @purity non-pure */
export function answerSettledFormat(hands: DocumentFileFlowHands, format: ExportFormatId): boolean {
  // Trap: taken down before both gates, so each gate must raise a notice; a silent return
  // closes the chooser with nothing written and nothing said (FR-029).
  hands.sendToSession({ type: 'flowSurfaceAnswered', surfaceName: EXPORT_CHOOSER_ROW }, hands.readValues())
  if (requireSeam(hands, hands.files) === null) return true
  hands.sendToSession({ type: 'documentFileWriteAsked', writeForm: { kind: 'export', format }, fixBundle: null }, hands.readValues())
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
