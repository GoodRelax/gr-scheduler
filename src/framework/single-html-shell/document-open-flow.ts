// File: SingleHtmlShell: opens a document file (table T-290) -- reads a chosen, dropped or handed file, converts its date-times as it lands, tells the refusals and the report, and hands the opened, imported or replaced document on.
// @unit      UF-277  (docs/spec/05-07-design.md, table T-075)
// @component SingleHtmlShell, layer Framework (table T-062)
// @purity    non-pure

import type { Document } from '../../entity/document-model/document/document'
import { DEFAULT_DOCUMENT_SETTINGS } from '../../entity/document-model/document-settings/document-settings'
import {
  DATE_COLUMNS,
  convertedDateTimeOf,
  dayOf,
  isWorkingDayUnlikeMinutesPerDay,
  scheduleDataZoneKeyOf,
  utcOffsetOfKey,
  zoneClockOf,
  type ScheduleData,
} from '../../entity/document-model/schedule/schedule'
import {
  NOTIFICATION_DISPLAY_OF_REASON,
  NOTIFICATION_WORDS_ROW_OF_REASON,
  OPEN_CHOOSER_ROW,
  WORKING_TIMES_UNLIKE_DAY_REASON,
  discardQuestionOf,
  isChangingDocumentIn,
  isEditingFieldIn,
  isQuestionAskedIn,
  noWorkingWeekdayReason,
  notificationCountsOfImportRefusals,
  type NotificationReason,
  type SessionEvent,
} from '../../use-case/advance-screen-session/advance-screen-session'
import { isSameValue, listsOf, settingsOf, withTaskSubtreesDropped } from '../../use-case/edit-document/edit-document'
import {
  changedViewValuesOf,
  isSameApartFromViewValues,
  isUnsavedEditsDiscardAgreed,
  type ChangedViewValues,
  type DocumentCommand,
} from '../../use-case/apply-document-change/apply-document-change'
import { taskUidsWithAnUnusableDate } from '../../use-case/import-from-wbs-master/import-from-wbs-master'
import {
  annotationIdsDroppedByMerge,
  calendarContentKey,
  importDocument,
  type ImportReport,
  type ImportRequest,
  type OpenChoice,
} from '../../use-case/import-document/import-document'
import { missingTaskNamesOf } from '../../use-case/merge-schedules/merge-schedules'
import { hasNoWorkingWeekday, validateImportedDocument } from '../../use-case/validate-imported-document/validate-imported-document'
import {
  decodedDocument,
  documentFromJson,
  formatFromFile,
  jsonFromDocument,
  type BrokenIntake,
  type DecodedIntake,
  type ExchangeFormat,
  type FormatMismatch,
  type RefusedIntake,
  type UnreadableMspdi,
  type UnusableMspdiValue,
} from '../../adapter/document-codec/document-codec'
import { openDocumentFile, type FileStore, type OpenRoute } from '../../adapter/file-gateway/file-gateway'
import {
  DEFAULT_TASK_GROUP_NAME,
  tableViewsOnTheirColumns,
  type DatePlace,
  type DatePlaceEntity,
  type InsertedValues,
  type OffsetDateValueTold,
} from '../../adapter/screen-renderer/screen-renderer'
import type { FrameValues, HandedImport, MergeChoices, ReopenApplied, ReopenPermission } from './frame-loop'
import { storedNamesAPlace } from '../../adapter/input-command-translator/input-command-translator'
import { EDITED_BY_SCREEN, HISTORY_LIMITS } from './document-write-gate'
import { readInstantOfWrite, readSystemStandardTimeZone } from './clock-readers'
import { mergeCandidateLineOf } from './outcome-notifications-and-questions'
import { writePageLog } from './page-log'
import {
  AGENT_DOCUMENT_HANDED,
  AGENT_REOPEN_ASKED,
  DOCUMENT_OPEN_FAILED,
  GREATEST_KNOWN_SCHEMA_VERSION,
  OPEN_ROUTE_FROM_CHOOSER,
  OPEN_ROUTE_REOPEN,
  OPENED_FILE_KNOWN,
  UNLISTED_REASON,
  tellUnlisted,
  type DocumentFileFlow,
  type DocumentFileFlowHands,
  type IncomingFile,
} from './document-file-flow'

export interface OpenedReading {
  readonly isNewerFormat: boolean
  readonly removedLeaderLines?: number
}

export const NOT_NEWER: OpenedReading = { isNewerFormat: false }

// Spec: IMPS-1000, IMPS-1003, IMPS-1008, FR-360, IMPS-2109, RS-110
/** @purity non-pure */
export function tellOpenedReading(hands: Pick<DocumentFileFlowHands, 'raiseNotification'>, reading: OpenedReading, openChoice: OpenChoice): void {
  if (reading.isNewerFormat) hands.raiseNotification('RS-63', null)
  const removed = openChoice === 'baseline' ? 0 : reading.removedLeaderLines ?? 0
  if (removed > 0) hands.raiseNotification('RS-110', removed)
}

// Spec: IMPS-2108, RS-109
// Why: a raised notification carries a reason and a count only, so the element and value stand here for the words to read.
/** @purity non-pure */
export function unusableMspdiValueHoldOf() {
  let told: UnusableMspdiValue | null = null
  return {
    /** @purity semi-pure-mutable */
    readUnusableMspdiValue: (): UnusableMspdiValue | null => told,
    /** @purity non-pure */
    noteUnusableMspdiValue: (value: UnusableMspdiValue): void => void (told = value),
  }
}

const OFFSET_DATES_CONVERTED_REASON: Extract<NotificationReason, 'RS-112'> = 'RS-112'
const TIME_ZONE_CONVERTED_REASON: Extract<NotificationReason, 'RS-113'> = 'RS-113'

export interface ConversionTelling {
  readonly raiseNotification: (reason: NotificationReason, affectedCount: number | null) => void
  readonly insertValues: (reason: NotificationReason, values: OffsetDateValueTold) => void
}

// Spec: IMPS-764, IMPS-2110, MG-15, OP-3
// Why: converted once, after the choice, into the zone of the document it lands in; a merged or overlaid MSPDI reads in the current zone.
/** @purity non-pure */
export function convertedForApplying(
  telling: ConversionTelling,
  incoming: Document,
  applying: { readonly current: Document; readonly choice: OpenChoice; readonly format: ImportRequest['format'] },
): Document {
  const incomingZone = scheduleDataZoneKeyOf(incoming.scheduleData)
  const isIntoCurrent = applying.choice !== 'replace'
  const zone = isIntoCurrent ? scheduleDataZoneKeyOf(applying.current.scheduleData) : incomingZone
  const fromZone = isIntoCurrent && applying.format === 'mspdi' ? zone : incomingZone
  const done = withDateTimesConverted(incoming, zone, zoneClockOf(fromZone).offsetMinutes, appliedPlacesOf(applying.current.scheduleData, applying.choice))
  if (done.told !== null) {
    telling.insertValues(OFFSET_DATES_CONVERTED_REASON, done.told)
    telling.raiseNotification(OFFSET_DATES_CONVERTED_REASON, done.count)
  }
  if (done.zoneConverted > 0) {
    telling.insertValues(TIME_ZONE_CONVERTED_REASON, { place: null, value: null, converted: null, zone, fromZone })
    telling.raiseNotification(TIME_ZONE_CONVERTED_REASON, done.zoneConverted)
  }
  return done.document
}

const UNTOLD: ConversionTelling = { raiseNotification: () => undefined, insertValues: () => undefined }

export interface ConvertedWithinRange {
  readonly document: Document
  readonly droppedNames: readonly (string | null)[]
  readonly refusals: readonly { readonly rule: string; readonly at: string }[] | null
}

// Spec: IMPS-764, IMPS-2110, FR-341, S-119
// Why: only a second zone (merge, overlay) can push a value out of range: its task drops under RS-50 before counting, any other column refuses.
/** @purity non-pure */
export function convertedWithinRange(
  hands: Pick<DocumentFileFlowHands, 'settingsLimitsOf'>,
  telling: ConversionTelling,
  incoming: Document,
  applying: Parameters<typeof convertedForApplying>[2] & { readonly byteLength: number },
): ConvertedWithinRange {
  const probe = convertedForApplying(UNTOLD, incoming, applying)
  const file = { byteLength: applying.byteLength, emptyRowTaskUids: [], fileFormat: applying.format }
  const checked = validateImportedDocument({ ...file, document: probe })
  const seeds = checked.ok ? new Set<number>() : taskUidsWithAnUnusableDate(checked.refusals, listsOf(probe.scheduleData).tasks)
  const kept = withTaskSubtreesDropped(incoming, seeds, hands.settingsLimitsOf(null), DEFAULT_TASK_GROUP_NAME)
  const document = convertedForApplying(telling, kept.document, applying)
  const after = validateImportedDocument({ ...file, document })
  return { document, droppedNames: kept.droppedNames, refusals: after.ok ? null : after.refusals }
}

type DocumentOpenApplied = Extract<SessionEvent, { readonly type: 'documentOpenApplied' }>

export type ReportedLines = Omit<DocumentOpenApplied, 'type' | 'openedFileName' | 'openChoice' | 'isHandedDocument'>

export type ReportedCount = ReportedLines['reportedCounts'][number] & { readonly insertedValues?: InsertedValues }

export interface ReadingTally {
  readonly hands: DocumentFileFlowHands
  // Why: IMPS-2123 tells a replace with a handed document (no file holds it) from a replace read from a file.
  readonly isHandedDocument: boolean
  readonly counted: () => readonly ReportedCount[]
  readonly insertValues: (reason: NotificationReason, values: InsertedValues) => void
}

// Spec: IMPS-1133, T-290, IMPS-2123
/** @purity non-pure */
export function readingTallyOf(outer: DocumentFileFlowHands, isHandedDocument: boolean): ReadingTally {
  const counts = new Map<string, number>()
  const inserted = new Map<string, InsertedValues>()
  /** @purity non-pure */
  const raiseNotification = (reason: NotificationReason, affectedCount: number | null): void => {
    if (NOTIFICATION_DISPLAY_OF_REASON[reason] !== 'report') return outer.raiseNotification(reason, affectedCount)
    const row = NOTIFICATION_WORDS_ROW_OF_REASON[reason]
    counts.set(row, (counts.get(row) ?? 0) + (affectedCount ?? 1))
  }
  /** @purity non-pure */
  const insertValues = (reason: NotificationReason, values: InsertedValues): void => void inserted.set(NOTIFICATION_WORDS_ROW_OF_REASON[reason], values)
  /** @purity semi-pure-mutable */
  const counted = (): readonly ReportedCount[] => [...counts].map(/** @purity pure */ ([reason, count]) => {
    const values = inserted.get(reason)
    return values === undefined ? { reason, count } : { reason, count, insertedValues: values }
  })
  return { hands: { ...outer, raiseNotification }, isHandedDocument, counted, insertValues }
}

const OVERLAY_NOT_DRAWN_REASON: Extract<NotificationReason, 'RS-16'> = 'RS-16'

const MERGE_OVERWROTE_REASON: Extract<NotificationReason, 'RS-71'> = 'RS-71'

const MERGE_KEPT_REASON: Extract<NotificationReason, 'RS-72'> = 'RS-72'

const PROFILE_KEPT_REASON: Extract<NotificationReason, 'RS-115'> = 'RS-115'

// Spec: MG-14, RS-71, RS-72, OP-15, RS-16, IMPS-1457, MG-4, RS-115, T-290
/** @purity non-pure */
export function tellImportReport({ hands, insertValues }: Pick<ReadingTally, 'hands' | 'insertValues'>, report: ImportReport): void {
  const notDrawn = report.baselineTaskUidsNotDrawn.length
  if (report.choice === 'baseline' && notDrawn > 0) hands.raiseNotification(OVERLAY_NOT_DRAWN_REASON, notDrawn)
  if (report.choice !== 'merge') return
  const overwritten = report.overwrittenTaskUids.length
  if (overwritten > 0) hands.raiseNotification(MERGE_OVERWROTE_REASON, overwritten)
  const kept = report.taskUidsOnlyInCurrent.length
  if (kept > 0) hands.raiseNotification(MERGE_KEPT_REASON, kept)
  if (report.keptProfileRows.length === 0) return
  insertValues(PROFILE_KEPT_REASON, { items: report.keptProfileRows.join(',') })
  hands.raiseNotification(PROFILE_KEPT_REASON, report.keptProfileRows.length)
}

const NOTIFICATION_REASON_OF_FORMAT_MISMATCH: Readonly<Record<FormatMismatch, NotificationReason>> = {
  extension: 'RS-11',
  firstCharacter: 'RS-12',
  both: 'RS-13',
}

const SEVERAL_FILES_DROPPED_REASON: NotificationReason = 'RS-14'

const SETTINGS_CLAMPED_REASON: NotificationReason = 'RS-51'

const PERCENT_COMPLETE_RECOUNTED_REASON: NotificationReason = 'RS-52'

const DUPLICATE_LEAVES_REASON: NotificationReason = 'RS-60'

type ImportedFormat = Exclude<ExchangeFormat, 'singleHtml'>

// Spec: IO-7
// Why: the document a single .html carries is a GRS JSON, and is taken in as a GRS JSON file is.
/** @purity pure */
function importedFormatOf(format: ExchangeFormat): ImportedFormat {
  return format === 'singleHtml' ? 'grsJson' : format
}

// Spec: IMPS-1007, IMPS-2108
/** @purity non-pure */
function acceptedIntake(
  hands: Pick<DocumentFileFlowHands, 'raiseNotification'>,
  flow: Pick<OpeningFlow, 'noteUnusableMspdiValue'>,
  decoded: DecodedIntake | RefusedIntake | UnreadableMspdi | BrokenIntake,
): DecodedIntake | BrokenIntake | null {
  if ('unlistedFaultCount' in decoded) {
    tellUnlisted(hands, decoded.unlistedFaultCount)
    return null
  }
  if (!('refusal' in decoded)) return decoded
  if (decoded.unusableValue !== undefined) flow.noteUnusableMspdiValue(decoded.unusableValue)
  hands.raiseNotification(decoded.refusal, null)
  return null
}

type OpeningFlow = Pick<DocumentFileFlow, 'askHowToOpen' | 'askWhichFileToTakeFrom' | 'askWhetherToLeaveOutBrokenSpots' | 'noteFileOpened' | 'forgetOpenedFile' | 'noteUnusableMspdiValue'>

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
  hands.sendToSession({ type: 'openChoiceAnswered', openChoice, question: discardQuestionOf(hands.readHeld().document.scheduleData.project?.title ?? null) }, frame)
}

// Why: RS-114 lists the exception days of a replace only, so they ride with the reading of the file.
type ApplyingReading = OpenedReading & Partial<Pick<ReportedLines, 'exceptionDaysWithUnreadTimes'>>

/** @purity pure */
function applyingReadingOf(decoded: DecodedIntake): ApplyingReading {
  const { isNewerFormat, removedLeaderLines, exceptionDaysWithUnreadTimes } = decoded
  return { isNewerFormat, removedLeaderLines, exceptionDaysWithUnreadTimes }
}

// Spec: FR-076, T-220, NT-3, NT-1, IMPS-1134, IMPS-1135
// Why: a rule that is no row of table T-220 has no words of its own, so it falls to RS-15.
/** @purity non-pure */
function tellImportRefusals(
  hands: Pick<DocumentFileFlowHands, 'raiseNotification'>,
  refusals: readonly { readonly rule: string }[],
): void {
  for (const [row, count] of notificationCountsOfImportRefusals(refusals)) hands.raiseNotification(row, count > 1 ? count : null)
}

// Spec: IMPS-470
/** @purity non-pure */
function handedReadingOf(hands: Pick<DocumentFileFlowHands, 'raiseNotification'>, handed: HandedImport) {
  const recounted = handed.recountedCount ?? 0
  if (recounted > 0) hands.raiseNotification(PERCENT_COMPLETE_RECOUNTED_REASON, recounted)
  return {
    readIn: { format: importedFormatOf(handed.format), byteLength: handed.byteLength, fileName: null } as ReadInFile,
    incoming: handed.incoming,
    newer: { isNewerFormat: handed.isNewerFormat },
  }
}

// Spec: T-290, IMPS-2123
/** @purity non-pure */
function applyOpenedDocument(
  reading: Pick<ReadingTally, 'hands' | 'isHandedDocument'>,
  names: ReportedLines,
  openChoice: OpenChoice,
  newer: OpenedReading,
  openedFileName: string | null = null,
): void {
  const { hands, isHandedDocument } = reading
  hands.sendFromFlow({ type: 'documentOpenApplied', ...names, openedFileName, openChoice, isHandedDocument })
  tellOpenedReading(hands, newer, openChoice)
}

// Spec: MG-14, OP-15, T-290
// Why: asked a second time because ReplaceOutcome carries no ImportReport.
/** @purity non-pure */
function applyImportedDocument(
  reading: ReadingTally,
  request: ImportRequest,
  droppedTaskNames: readonly (string | null)[],
  newer: OpenedReading,
): void {
  const outcome = importDocument(request)
  const report = outcome.ok ? outcome.report : null
  if (report !== null) tellImportReport(reading, report)
  const missingTaskNames = missingTaskNamesOf(request.current, report)
  const lines = { droppedTaskNames, missingTaskNames, exceptionDaysWithUnreadTimes: [], reportedCounts: reading.counted() }
  applyOpenedDocument(reading, lines, request.choice, newer)
}

// Spec: FR-060, FR-101, HS-6, T-290, IMPS-968, RS-114
// Why: only a replace makes the file read the save target; a merge or an overlay makes a document no file holds.
/** @purity non-pure */
function applyReplacedDocument(
  reading: ReadingTally,
  flow: Pick<OpeningFlow, 'noteFileOpened' | 'forgetOpenedFile'>,
  store: FileStore | null,
  droppedTaskNames: readonly (string | null)[],
  newer: ApplyingReading,
  readIn: ReadInFile,
  incoming: Document,
): void {
  // Why: keeping the handle let Ctrl+S write the handed document over the file opened before.
  if (store === null) flow.forgetOpenedFile()
  else {
    store.adoptFileReadToOpen()
    flow.noteFileOpened(incoming.documentStamp?.fileSavedAt ?? null, readIn.byteLength)
  }
  const exceptionDaysWithUnreadTimes = newer.exceptionDaysWithUnreadTimes ?? []
  const lines = { droppedTaskNames, missingTaskNames: [], exceptionDaysWithUnreadTimes, reportedCounts: reading.counted() }
  applyOpenedDocument(reading, lines, 'replace', newer, readIn.fileName)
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

// Spec: OP-2, OP-5, OP-12, OP-18, T-230
/** @purity non-pure */
export async function openDocumentIntoHold(
  outer: DocumentFileFlowHands, flow: OpeningFlow, store: FileStore | null,
  route: OpenRoute,
  handed: HandedImport | null = null,
): Promise<boolean> {
  const reading = readingTallyOf(outer, handed !== null)
  const hands = reading.hands
  const current = hands.readHeld().document

  let handedIn: ReadInFile | null = null
  let incoming: Document
  let newer: ApplyingReading = NOT_NEWER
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
      hands.raiseNotification(NOTIFICATION_REASON_OF_FORMAT_MISMATCH[reading.mismatch], null)
      return false
    }
    const zoned = reading.format === 'mspdi' ? withSystemTimeZone(current) : current
    const decoded = await brokenSpotsLeftOut(hands, flow, acceptedIntake(hands, flow, decodedDocument(reading.format, file.text, zoned, OPENED_FILE_KNOWN)))
    if (decoded === null) return false
    handedIn = { format: importedFormatOf(reading.format), byteLength: file.byteLength, fileName: file.fileName }
    incoming = stampedAsRead(decoded.document, reading.format, readInstantOfWrite(), current)
    tellDecodedIntake(hands, decoded)
    newer = applyingReadingOf(decoded)
  }
  const readIn = handedIn

  const file = { byteLength: readIn.byteLength, emptyRowTaskUids: [], fileFormat: readIn.format }
  const verdict = validateImportedDocument({ ...file, document: asOpenedForTheCheck(incoming) })
  const dropping = withUnusableDatesDropped(hands, incoming, verdict)
  const droppedNames = dropping.droppedNames
  incoming = dropping.document
  const afterDropping =
    droppedNames.length === 0
      ? verdict
      : validateImportedDocument({ ...file, document: asOpenedForTheCheck(incoming) })
  if (!afterDropping.ok) {
    tellImportRefusals(outer, afterDropping.refusals)
    return false
  }

  // Trap: refuse before the input becomes current; drawing such a calendar throws.
  const noWorkingWeekday = noWorkingWeekdayReason(hasNoWorkingWeekday(incoming))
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

  const telling = { raiseNotification: hands.raiseNotification, insertValues: reading.insertValues }
  if (choice === 'replace') {
    const converted = convertedForApplying(telling, incoming, { current, choice, format: readIn.format })
    const replaced = hands.replaceHeldDocument({ row: 'RD-4', importing: { ...importing, incoming: documentAsOpened(converted), choice } })
    if (replaced) applyReplacedDocument(reading, flow, store, droppedNames, newer, readIn, converted)
    if (replaced) tellOpenedCalendar(hands, converted)
    return replaced
  }
  // Spec: MG-4, MG-12
  let mergeAnswers: MergeChoices | null = null
  const asked =
    choice === 'merge' ? importDocument({ ...importing, choice, current: hands.readHeld().document }) : null
  if (asked !== null && !asked.ok && asked.refusal.reason === 'mappingNotChosen') {
    const mapping = await flow.askWhichFileToTakeFrom(asked.refusal.candidates.map(mergeCandidateLineOf))
    if (mapping === null) return false
    if (mapping.kind === 'cancelImport') return false
    mergeAnswers = { mapping }
  }

  // Trap: read again here, not current, which predates the waits.
  const request = { ...importing, choice, merge: mergeAnswers, current: hands.readHeld().document }
  return applyMergedDocument(outer, reading, { request, byteLength: readIn.byteLength, droppedNames, newer })
}

// Spec: FR-015, FR-022, IMPS-764, FR-341
// Why: a merge or an overlay converts to the current time zone after the choice, and lands only inside the accepted range.
/** @purity non-pure */
function applyMergedDocument(
  outer: DocumentFileFlowHands,
  reading: ReadingTally,
  applying: {
    readonly request: ImportRequest & { readonly choice: 'merge' | 'baseline' }
    readonly byteLength: number
    readonly droppedNames: readonly (string | null)[]
    readonly newer: OpenedReading
  },
): boolean {
  const { request: asked, byteLength } = applying
  const telling = { raiseNotification: reading.hands.raiseNotification, insertValues: reading.insertValues }
  const within = convertedWithinRange(reading.hands, telling, asked.incoming, { current: asked.current, choice: asked.choice, format: asked.format, byteLength })
  if (within.refusals !== null) {
    tellImportRefusals(outer, within.refusals)
    return false
  }
  const incomingStartDateAsWritten = asked.incoming.scheduleData.project?.startDate
  const request = { ...asked, incoming: within.document, ...(incomingStartDateAsWritten === undefined ? {} : { incomingStartDateAsWritten }) }
  const { current: _current, ...importing } = request
  const applied = reading.hands.replaceHeldDocument({
    row: 'RD-3',
    importing,
    historyLimits: HISTORY_LIMITS,
    editedBy: EDITED_BY_SCREEN,
    updatedAt: readInstantOfWrite(),
  })
  if (applied) applyImportedDocument(reading, request, [...applying.droppedNames, ...within.droppedNames], applying.newer)
  return applied
}

// Spec: FR-382, IMPS-2014, IMPS-2015, IMPS-2016
/** @purity non-pure */
async function brokenSpotsLeftOut(
  hands: Pick<DocumentFileFlowHands, 'settingsLimitsOf'>,
  flow: Pick<OpeningFlow, 'askWhetherToLeaveOutBrokenSpots'>,
  broken: DecodedIntake | BrokenIntake | null,
): Promise<DecodedIntake | null> {
  if (broken === null || !('repaired' in broken)) return broken
  const seeds = new Set(broken.brokenTaskUids)
  const dropping = withTaskSubtreesDropped(broken.repaired.document, seeds, hands.settingsLimitsOf(null), DEFAULT_TASK_GROUP_NAME)
  const isLeftOut = await flow.askWhetherToLeaveOutBrokenSpots(broken.unreadColumns, dropping.droppedNames)
  return isLeftOut ? { ...broken.repaired, document: dropping.document } : null
}

/** @purity non-pure */
function refusedWith(hands: Pick<DocumentFileFlowHands, 'raiseNotification'>, reason: NotificationReason): false {
  hands.raiseNotification(reason, null)
  return false
}

// Spec: OP-13
/** @purity non-pure */
export async function reopenDocumentIntoHold(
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

// Spec: AT-172, IMPS-1067, WS-1
// Why: an MSPDI file brings no stamp; without one of its own, a write read against the replaced document would land.
// Trap: a read in the same second as the held stamp would match it, so that read is stamped one second later.
/** @purity pure */
function stampedAsRead(document: Document, format: ExchangeFormat, readAt: string, held: Document): Document {
  if (format !== 'mspdi') return document
  const at = held.documentStamp?.documentUpdatedAt === readAt ? new Date(Date.parse(readAt) + 1000).toISOString().replace(/\.\d+Z$/, 'Z') : readAt
  return { ...document, documentStamp: { scheduleDataUpdatedAt: at, documentUpdatedAt: at, lastEditedBy: { type: 'user' } } }
}

// Spec: FR-304
/** @purity non-pure */
function tellOpenedCalendar(hands: Pick<DocumentFileFlowHands, 'raiseNotification'>, opened: Document): void {
  if (isWorkingDayUnlikeMinutesPerDay(opened.scheduleData)) hands.raiseNotification(WORKING_TIMES_UNLIKE_DAY_REASON, null)
}

// Spec: IMPS-470, IMPS-2033, RS-116
/** @purity non-pure */
function tellDecodedIntake(hands: Pick<DocumentFileFlowHands, 'raiseNotification'>, decoded: DecodedIntake): void {
  if (decoded.clampedCount > 0) hands.raiseNotification(SETTINGS_CLAMPED_REASON, decoded.clampedCount)
  if (decoded.recountedCount > 0) hands.raiseNotification(PERCENT_COMPLETE_RECOUNTED_REASON, decoded.recountedCount)
  if (decoded.duplicateLeaves > 0) hands.raiseNotification(DUPLICATE_LEAVES_REASON, decoded.duplicateLeaves)
  if (decoded.droppedHyperlinks > 0) hands.raiseNotification('RS-98', decoded.droppedHyperlinks)
  if (decoded.shortenedSlopeTasks > 0) hands.raiseNotification('RS-116', decoded.shortenedSlopeTasks)
  tellUnlisted(hands, decoded.unlistedNoticeCount)
}
type HandedFirstReading = Pick<HandedImport, 'isNewerFormat'> & {
  readonly recountedCount?: number
}

// Spec: AV-15
// Why: the answer names the question by its unchanging English name, never a row id (BGQA122 Q11).
const OPEN_AS_QUESTION = 'openAsQuestion'

// Why: a break before the replace is no cancel; the AI hears which one it was (BGQA122 Q8).
// Spec: AV-4, OP-20
type HandedTakeIn = boolean | { readonly applied: false; readonly broke: true }
const IMPORT_BROKE: HandedTakeIn = Object.freeze({ applied: false, broke: true } as const)

// Spec: AG-12, AV-15, OP-3, U-61, IMPS-905
/** @purity non-pure */
function askingOpeningFlow<F extends OpeningFlow>(flow: F, onAsked: (asked: typeof OPEN_AS_QUESTION) => void): F {
  return {
    ...flow,
    /** @purity non-pure */
    askHowToOpen: (discarded, incomingFile) => {
      const answer = flow.askHowToOpen(discarded, incomingFile)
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

// Spec: AM-8, FR-022, FR-073, IMPS-904, IMPS-905, OP-20, IMPS-1057
// Trap: the handed document was read once already; a caller holding that reading passes it.
/** @purity non-pure */
export async function takeInHandedDocument(
  hands: DocumentFileFlowHands,
  flow: OpeningFlow,
  incoming: Document,
  firstReading?: HandedFirstReading,
  onAsked: (asked: typeof OPEN_AS_QUESTION) => void = () => undefined,
): Promise<HandedTakeIn> {
  const before = hands.readSession()
  hands.sendToSession(AGENT_DOCUMENT_HANDED, null)
  if (hands.readSession() === before) return false
  let isReplaced = false
  const marking: DocumentFileFlowHands = {
    ...hands,
    replaceHeldDocument: (call) => hands.replaceHeldDocument(call, /** @purity non-pure */ () => void (isReplaced = true)),
  }
  try {
    const handedText = jsonFromDocument(incoming)
    const reread = documentFromJson(handedText, GREATEST_KNOWN_SCHEMA_VERSION)
    const applied = await openDocumentIntoHold(marking, askingOpeningFlow(flow, onAsked), null, OPEN_ROUTE_FROM_CHOOSER, {
      incoming,
      format: 'grsJson',
      byteLength: new TextEncoder().encode(handedText).length,
      isNewerFormat: firstReading?.isNewerFormat ?? (reread.ok && reread.formatVersion === 'newerThanKnown'),
      // Trap: the reread finds nothing to recount; the count is the first reading's.
      recountedCount: firstReading?.recountedCount ?? 0,
    })
    return applied
  } catch (error: unknown) {
    writePageLog('error', 'taking in a handed document broke', error)
    // Trap: by the mark holder.replace sets, as the AI may write during the question and a throwing deliver skips ok.
    if (isReplaced) return true
    hands.raiseNotification(UNLISTED_REASON, null)
    return IMPORT_BROKE
  } finally {
    hands.endFileOperation(DOCUMENT_OPEN_FAILED)
  }
}

type SettingsLimitsHands = Pick<DocumentFileFlowHands, 'settingsLimitsOf'>

const NO_DROPPED_SEEDS: ReadonlySet<number> = new Set<number>()

// Spec: FR-023, CD-1
// Why: a Task whose date cannot be used goes with its WBS subtree, and the open goes on without it.
/** @purity pure */
export function withUnusableDatesDropped(
  hands: SettingsLimitsHands,
  incoming: Document,
  verdict: ReturnType<typeof validateImportedDocument>,
): { readonly document: Document; readonly droppedNames: readonly (string | null)[] } {
  const tasks = listsOf(incoming.scheduleData).tasks
  const droppedSeeds = verdict.ok ? NO_DROPPED_SEEDS : taskUidsWithAnUnusableDate(verdict.refusals, tasks)
  return withTaskSubtreesDropped(incoming, droppedSeeds, hands.settingsLimitsOf(null), DEFAULT_TASK_GROUP_NAME)
}

// Why: a name-less entity is told by the head of its text, this many characters long (IMPS-2110).
const TEXT_HEAD_LENGTH = 20

// Why: count and told are RS-112's (an offset or a fraction), zoneConverted is RS-113's (a time zone difference alone).
export interface ConvertedDateTimes {
  readonly document: Document
  readonly count: number
  readonly told: OffsetDateValueTold | null
  readonly zoneConverted: number
}

interface DateRow extends Omit<DatePlace, 'column'> {
  readonly entity: DatePlaceEntity
  readonly row: object
  readonly columns: readonly string[]
}

/** @purity pure */
function textHeadOf(text: unknown): string | null {
  return typeof text === 'string' ? Array.from(text).slice(0, TEXT_HEAD_LENGTH).join('') : null
}

/** @purity pure */
function nameOrTextHead(name: unknown, text: unknown): string | null {
  return typeof name === 'string' && name !== '' ? name : textHeadOf(text)
}

/** @purity pure */
function rowsOf<T>(list: readonly T[] | undefined, rowOf: (item: T, index: number) => DateRow): readonly DateRow[] {
  return (list ?? []).map(rowOf)
}

const DATE_ROW_ORDER = ['project', 'calendars', 'tasks', 'baselineTasks', 'highlightBoxes', 'commentBoxes'] as const

// Spec: IV-14, IMPS-2110
// Why: the rows and columns IV-14 sweeps (DATE_COLUMNS), in the order RS-112 names its first value by: the entities in a fixed
// order, then the list and the columns in their order, never the place of the text in the file.
/** @purity pure */
function dateRowsOf(schedule: ScheduleData): readonly DateRow[] {
  const taskGroupName = (id: string): string | null => schedule.taskGroups?.find((group) => group.id === id)?.name ?? null
  const byList: Readonly<Record<string, () => readonly DateRow[]>> = {
    project: () => schedule.project === undefined ? [] : [{
      entity: 'project', row: schedule.project, columns: DATE_COLUMNS.Project, name: null, uid: null, at: '/scheduleData/project',
    }],
    tasks: () => rowsOf(schedule.tasks, (task, index) => ({
      entity: task.milestone === true ? 'milestone' : 'task', row: task, columns: DATE_COLUMNS.Task,
      name: task.name ?? null, uid: task.uid, at: `/scheduleData/tasks/${index}`,
    })),
    calendars: () => (schedule.calendars ?? []).flatMap((calendar, calendarIndex) => rowsOf(calendar.exceptions, (exception, index) => ({
      entity: 'exceptionDay', row: exception, columns: DATE_COLUMNS.Exception, uid: null,
      name: nameOrTextHead(exception.name, null), number: index + 1, calendar: { name: calendar.name ?? null, uid: calendar.uid },
      at: `/scheduleData/calendars/${calendarIndex}/exceptions/${index}`,
    }))),
    commentBoxes: () => rowsOf(schedule.commentBoxes, (box, index) => ({
      entity: 'commentBox', row: box.leaderTarget, columns: DATE_COLUMNS.LeaderTarget,
      name: nameOrTextHead(null, box.text), uid: null, at: `/scheduleData/commentBoxes/${index}/leaderTarget`,
    })),
    highlightBoxes: () => rowsOf(schedule.highlightBoxes, (box, index) => ({
      entity: 'highlightBox', row: box, columns: DATE_COLUMNS.HighlightBox, name: null, uid: null, at: `/scheduleData/highlightBoxes/${index}`,
      taskGroups: { first: taskGroupName(box.firstTaskGroupId), last: taskGroupName(box.lastTaskGroupId) },
    })),
    baselineTasks: () => rowsOf(schedule.baselineTasks, (baseline, index) => ({
      entity: 'baselineTask', row: baseline, columns: DATE_COLUMNS.BaselineTask,
      name: baseline.name ?? null, uid: baseline.uid, at: `/scheduleData/baselineTasks/${index}`,
    })),
  }
  return DATE_ROW_ORDER.flatMap((key) => byList[key]?.() ?? [])
}

// Why: an exception day and a highlight box day are days of the calendar (IMPS-764), so their offset goes unconverted.
const DAY_KEPT_ENTITIES: ReadonlySet<DatePlaceEntity> = new Set(['exceptionDay', 'highlightBox'])

interface ConvertedDate {
  readonly row: object
  readonly place: DatePlace
  readonly value: string
  readonly converted: string
  readonly isTold: boolean
  readonly isZoneConverted: boolean
}

/** @purity pure */
function convertedDatesOf(schedule: ScheduleData, toMinutes: number, fromMinutes: number): readonly ConvertedDate[] {
  return dateRowsOf(schedule).flatMap(/** @purity pure */ ({ row, columns, ...where }) => {
    const cells: Readonly<Record<string, unknown>> = { ...row }
    return columns.flatMap(/** @purity pure */ (column) => {
      const value = cells[column]
      if (typeof value !== 'string') return []
      const done = convertedDateTimeOf(value, toMinutes, fromMinutes, DAY_KEPT_ENTITIES.has(where.entity))
      const place: DatePlace = { ...where, column, at: `${where.at}/${column}` }
      const isTold = done.isOffsetDropped || done.isFractionDropped
      if (done.text === null || (!isTold && !done.isTimeZoneConverted)) return []
      return [{ row, place, value, converted: done.text, isTold, isZoneConverted: done.isTimeZoneConverted }]
    })
  })
}

// Spec: IMPS-764, IMPS-2110, MG-15, RS-112, RS-113
// Why: each value is converted once, to the time zone of the document it lands in (toZone), from its own offset or else
// from fromMinutes; a value no conversion reads is left for IV-14 (FR-341). The first told value is the input's first.
/** @purity pure */
export function withDateTimesConverted(
  incoming: Document, toZone: string, fromMinutes: number, isAppliedPlace: AppliedPlaces = isEveryPlaceApplied,
): ConvertedDateTimes {
  const toMinutes = zoneClockOf(toZone).offsetMinutes
  const found = convertedDatesOf(incoming.scheduleData, toMinutes, fromMinutes)
  if (found.length === 0) return { document: incoming, count: 0, told: null, zoneConverted: 0 }
  const scheduleData = structuredClone(incoming.scheduleData)
  for (const one of convertedDatesOf(scheduleData, toMinutes, fromMinutes)) (one.row as Record<string, unknown>)[one.place.column] = one.converted
  const entering = found.filter((one) => isAppliedPlace(one.place, scheduleData))
  const told = entering.filter((one) => one.isTold)
  const first = told[0]
  const value = first === undefined ? null : { place: first.place, value: first.value, converted: first.converted, zone: toZone, fromZone: null }
  return { document: { ...incoming, scheduleData }, count: told.length, told: value, zoneConverted: entering.length - told.length }
}

/** @purity pure */
function isEveryPlaceApplied(): boolean {
  return true
}

export type ApplyChoice = 'replace' | 'merge' | 'baseline'

// Why: asked with the converted schedule data, as the import compares a calendar by its converted content (MG-5).
export type AppliedPlaces = (place: DatePlace, converted: ScheduleData) => boolean

const PROFILE_DATE_COLUMNS: ReadonlySet<string> = new Set(['creationDate', 'startDate'])

const BASELINE_DATE_COLUMNS: ReadonlySet<string> = new Set(DATE_COLUMNS.BaselineTask)

const ANNOTATION_AT = /^\/scheduleData\/(commentBoxes|highlightBoxes)\/(\d+)\//

const CALENDAR_AT = /^\/scheduleData\/calendars\/(\d+)\//

// Spec: RS-112, RS-113, MG-4, MG-5, MG-12, OP-9, FR-015
// Why: RS-112 and RS-113 count, and RS-112 names, only a value that enters the document; a merge keeps the open project's dates, statusDate,
// baseline, annotations of a shared id or of no place and a calendar of held content; an overlay takes only a held task's start and finish.
/** @purity pure */
export function appliedPlacesOf(current: ScheduleData, choice: ApplyChoice): AppliedPlaces {
  if (choice === 'replace') return isEveryPlaceApplied
  const taskUids = new Set((current.tasks ?? []).map((task) => task.uid))
  const project: Readonly<Record<string, unknown>> = { ...current.project }
  const heldIds = {
    commentBoxes: new Set((current.commentBoxes ?? []).map((box) => box.id)),
    highlightBoxes: new Set((current.highlightBoxes ?? []).map((box) => box.id)),
  }
  const calendarKeys = new Set((current.calendars ?? []).map(calendarContentKey))
  const droppedOf = new WeakMap<ScheduleData, ReadonlySet<string>>()
  /** @purity pure */
  const isDropped = (id: string, converted: ScheduleData): boolean => {
    const known = droppedOf.get(converted) ?? annotationIdsDroppedByMerge(current, converted)
    droppedOf.set(converted, known)
    return known.has(id)
  }
  /** @purity pure */
  const isTaskPlace = (place: DatePlace): boolean => place.entity === 'task' || place.entity === 'milestone'
  /** @purity pure */
  const isOverlaid = (place: DatePlace): boolean => isTaskPlace(place) && taskUids.has(place.uid ?? Number.NaN) && BASELINE_DATE_COLUMNS.has(place.column)
  return /** @purity pure */ (place, converted) => {
    if (choice === 'baseline') return isOverlaid(place)
    if (place.entity === 'baselineTask') return false
    if (place.entity === 'project') return PROFILE_DATE_COLUMNS.has(place.column) && (project[place.column] ?? '') === ''
    const calendar = CALENDAR_AT.exec(place.at)
    const held = calendar === null ? undefined : converted.calendars?.[Number(calendar[1])]
    if (held !== undefined) return !calendarKeys.has(calendarContentKey(held))
    const listed = ANNOTATION_AT.exec(place.at)
    if (listed === null) return true
    const list = listed[1] as keyof typeof heldIds
    const box = converted[list]?.[Number(listed[2])]
    return box === undefined || !(heldIds[list].has(box.id) || isDropped(box.id, converted))
  }
}

// Spec: IMPS-764, IMPS-2110, BT-1
/** @purity pure */
export function convertedAsOpened(incoming: Document): ConvertedDateTimes {
  const zone = scheduleDataZoneKeyOf(incoming.scheduleData)
  return withDateTimesConverted(incoming, zone, zoneClockOf(zone).offsetMinutes)
}

// Spec: IMPS-764
// Why: the check before the choice reads the values as the opening would, and keeps nothing it converted (IV-14).
/** @purity pure */
export function asOpenedForTheCheck(incoming: Document): Document {
  return convertedAsOpened(incoming).document
}

// Spec: OP-22
// Why: the document of the last unsavedEditsExist refusal (OP-22); its stamp is the one the refusal handed out.
/** @purity non-pure */
export function unsavedEditsRefusalHoldOf() {
  let refused: Document | null = null
  return {
    /** @purity semi-pure-mutable */
    readUnsavedEditsRefusal: (): Document | null => refused,
    /** @purity non-pure */
    noteUnsavedEditsRefusal: (document: Document): void => void (refused = document),
  }
}

type ReopenRefusal = Extract<ReopenApplied, { readonly isReplaced: false }>

type ReopenReason = ReopenRefusal['reason']

type ReopenFlow = OpeningFlow & Pick<DocumentFileFlow, 'readUnsavedEditsRefusal' | 'noteUnsavedEditsRefusal'>

export interface ReopenRoad {
  readonly hands: DocumentFileFlowHands
  readonly flow: ReopenFlow
  readonly readSavedDocument: () => Document
}

const NO_OPENED_FILE_MESSAGE = 'the page holds no file the person opened; call requestOpenFile'
const FILE_OPERATION_RUNNING_MESSAGE = 'another open or save is running on the page; try again shortly'
const PERSON_BUSY_MESSAGE = 'the person is busy on the page; try again shortly'
const UNSAVED_EDITS_MESSAGE =
  'the page holds unsaved edits; ask the person whether to discard them, then call again with canDiscardUnsavedEdits true and the stamp of this refusal'
const REOPEN_BROKE_MESSAGE = 'GRS did not reopen the file: the reopen broke partway for an unexpected reason, and the reopen changed nothing'
const NOT_WHOLE_MESSAGE = 'GRS could not read the whole file: the file is missing, empty, written partway or broken'

// Spec: OP-22
/** @purity pure */
function reopenRefused(reason: ReopenReason, what: string, refusals?: ReopenRefusal['refusals']): ReopenRefusal {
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
function refusalBeforeReplacing(road: ReopenRoad, permission: ReopenPermission): ReopenRefusal | null {
  const busy = busyReasonOf(road.hands.readSession())
  if (busy !== null) return reopenRefused(busy, PERSON_BUSY_MESSAGE)
  const held = road.hands.readHeld().document
  if (isSameApartFromViewValues(held, road.readSavedDocument())) return null
  const refused = road.flow.readUnsavedEditsRefusal()
  if (permission.canDiscardUnsavedEdits && isUnsavedEditsDiscardAgreed(held, refused, permission.expectedStamp)) return null
  road.flow.noteUnsavedEditsRefusal(held)
  return reopenRefused('unsavedEditsExist', UNSAVED_EDITS_MESSAGE)
}

// Spec: OP-22
const REOPEN_REASON_OF_INTAKE_REFUSAL: Readonly<Record<RefusedIntake['refusal'], ReopenReason>> = {
  'RS-25': 'schemaViolation',
  'RS-64': 'grsJsonVersionTooNew',
  'RS-91': 'grsJsonVersionTooOld',
  'RS-67': 'openedFileUnreadable',
  'RS-96': 'schemaViolation',
  'RS-109': 'documentInvalid',
}

// Spec: OP-22, FR-382, MR-4
// Why: no FR-382 question and no notification: the person answers broken spots on a Ctrl+R of their own (OP-22).
/** @purity pure */
function refusalOfDecoding(decoded: DecodedIntake | RefusedIntake | UnreadableMspdi | BrokenIntake): ReopenRefusal | null {
  if ('unlistedFaultCount' in decoded || 'repaired' in decoded) return reopenRefused('openedFileUnreadable', NOT_WHOLE_MESSAGE)
  if (!('refusal' in decoded)) return null
  if (decoded.isNotParsed === true) return reopenRefused('openedFileUnreadable', NOT_WHOLE_MESSAGE)
  const reason = REOPEN_REASON_OF_INTAKE_REFUSAL[decoded.refusal]
  return reopenRefused(reason, `GRS did not reopen the file: the file was refused as ${reason}`)
}

interface ReadForReopen {
  readonly readIn: ReadInFile & { readonly fileName: string }
  readonly incoming: Document
  readonly intake: DecodedIntake
}

// Spec: OP-22, OP-12, FR-023, OP-13
/** @purity non-pure */
async function readForReopen(hands: DocumentFileFlowHands, store: FileStore): Promise<ReadForReopen | ReopenRefusal> {
  const opening = await openDocumentFile(store, OPEN_ROUTE_REOPEN)
  if (!opening.ok) return reopenRefused(opening.fault.reason === 'canceled' ? 'noOpenedFile' : 'openedFileUnreadable', NOT_WHOLE_MESSAGE)
  const file = opening.file
  const current = hands.readHeld().document
  const reading = formatFromFile(file.fileName, file.text)
  if (!reading.ok) return reopenRefused('openedFileUnreadable', NOT_WHOLE_MESSAGE)
  const zoned = reading.format === 'mspdi' ? withSystemTimeZone(current) : current
  const decoded = decodedDocument(reading.format, file.text, zoned, OPENED_FILE_KNOWN)
  const refused = refusalOfDecoding(decoded)
  if (refused !== null) return refused
  const intake = decoded as DecodedIntake
  const readIn = { format: importedFormatOf(reading.format), byteLength: file.byteLength, fileName: file.fileName }
  const incoming = stampedAsRead(intake.document, reading.format, readInstantOfWrite(), current)
  const checked = validateImportedDocument({ byteLength: file.byteLength, emptyRowTaskUids: [], fileFormat: readIn.format, document: asOpenedForTheCheck(incoming) })
  if (!checked.ok) return reopenRefused('documentInvalid', 'GRS did not reopen the file: the import check refused the document; GRS leaves out no task', checked.refusals)
  if (noWorkingWeekdayReason(hasNoWorkingWeekday(incoming)) !== null) {
    return reopenRefused('documentInvalid', 'GRS did not reopen the file: the calendar of the document has no working weekday')
  }
  return { readIn, incoming, intake }
}

// Spec: OP-23, OP-10, UN-7, UN-8, UN-16
// Why: written as the person's own view writes, after the replace, so the saved document stays the document read and the unsaved mark stands.
/** @purity non-pure */
function keepViewValues(hands: DocumentFileFlowHands, changed: ChangedViewValues): void {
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
function heldBackNotificationsOf(outer: DocumentFileFlowHands) {
  const held: [NotificationReason, number | null][] = []
  return {
    hands: { ...outer, raiseNotification: (reason: NotificationReason, count: number | null) => void held.push([reason, count]) },
    /** @purity non-pure */
    release: (): void => {
      for (const [reason, count] of held) outer.raiseNotification(reason, count)
    },
  }
}

// Spec: OP-22, OP-23, RD-4, IMPS-2140, FR-076, T-233
// Why: told as SK-21 tells a reopen (OP-22); the view values are taken before the replace, from the document the person saw.
/** @purity non-pure */
function replacedByReading(road: ReopenRoad, store: FileStore, read: ReadForReopen): ReopenApplied {
  const { hands, flow } = road
  const before = hands.readHeld().document
  const changedViews = changedViewValuesOf(before, road.readSavedDocument())
  const waiting = heldBackNotificationsOf(hands)
  const tally = readingTallyOf(waiting.hands, false)
  tellDecodedIntake(tally.hands, read.intake)
  const telling = { raiseNotification: tally.hands.raiseNotification, insertValues: tally.insertValues }
  const converted = convertedForApplying(telling, read.incoming, { current: before, choice: 'replace', format: read.readIn.format })
  const importing = {
    incoming: documentAsOpened(converted),
    format: read.readIn.format,
    isValidationPassed: true,
    isAnotherOpenInProgress: false,
    isUnsavedEditsDiscardConfirmed: true,
    merge: null,
    defaultSettings: DEFAULT_DOCUMENT_SETTINGS,
    importSessionId: crypto.randomUUID(),
    choice: 'replace' as const,
  }
  if (!hands.replaceHeldDocument({ row: 'RD-4', importing })) return reopenRefused('importNotApplied', REOPEN_BROKE_MESSAGE)
  waiting.release()
  applyReplacedDocument({ ...tally, hands: { ...tally.hands, raiseNotification: hands.raiseNotification } }, flow, store, [], applyingReadingOf(read.intake), read.readIn, converted)
  tellOpenedCalendar(hands, converted)
  keepViewValues(hands, changedViews)
  return { isReplaced: true, openedFileName: read.readIn.fileName }
}

// Spec: OP-22, OP-8, T-290
/** @purity non-pure */
async function reopenedFromFile(road: ReopenRoad, store: FileStore, permission: ReopenPermission): Promise<ReopenApplied> {
  const { hands } = road
  const read = await readForReopen(hands, store)
  if ('isReplaced' in read) return read
  const last = refusalBeforeReplacing(road, permission)
  const question = discardQuestionOf(hands.readHeld().document.scheduleData.project?.title ?? null)
  hands.sendFromFlow({ type: 'documentFileRead', question, incomingFile: incomingFileOf(read.readIn, read.incoming), isReplacePermitted: last === null })
  if (last !== null) return last
  if (hands.readSession().fileFlow.currentFileOperationState.kind !== 'importingDocument') return reopenRefused('importNotApplied', FILE_OPERATION_RUNNING_MESSAGE)
  return replacedByReading(road, store, read)
}

// Spec: AM-38, OP-22, OP-23, OP-13, OP-8, AG-9, T-290
// Why: answers when the reopen ends, replaced or refused; it raises no question, and a refusal changes nothing on the page (OP-22).
/** @purity non-pure */
export async function reopenOpenedFileForAgent(road: ReopenRoad, permission: ReopenPermission): Promise<ReopenApplied> {
  const { hands } = road
  const store = hands.files
  if (store === undefined) return reopenRefused('noOpenedFile', NO_OPENED_FILE_MESSAGE)
  if ((await store.readOpenedFileState()).kind === 'none') return reopenRefused('noOpenedFile', NO_OPENED_FILE_MESSAGE)
  if (hands.readSession().fileFlow.currentFileOperationState.kind !== 'idle') return reopenRefused('importNotApplied', FILE_OPERATION_RUNNING_MESSAGE)
  const first = refusalBeforeReplacing(road, permission)
  if (first !== null) return first
  hands.sendToSession(AGENT_REOPEN_ASKED, null)
  if (hands.readSession().fileFlow.currentFileOperationState.kind !== 'readingDocumentFile') return reopenRefused('importNotApplied', FILE_OPERATION_RUNNING_MESSAGE)
  let replacedName: string | null = null
  const marking: ReopenRoad = {
    ...road,
    hands: { ...hands, sendFromFlow: (event, held) => {
      if (event.type === 'documentOpenApplied') replacedName = event.openedFileName
      hands.sendFromFlow(event, held)
    } },
  }
  try {
    return await reopenedFromFile(marking, store, permission)
  } catch (error: unknown) {
    writePageLog('error', 'reopening the opened file for the Agent API broke', error)
    // Trap: a break after the replace is no refusal; the page already shows the file read.
    if (replacedName !== null) return { isReplaced: true, openedFileName: replacedName }
    return reopenRefused('importNotApplied', REOPEN_BROKE_MESSAGE)
  } finally {
    hands.endFileOperation(DOCUMENT_OPEN_FAILED)
  }
}
