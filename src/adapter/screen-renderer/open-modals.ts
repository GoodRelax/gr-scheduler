// File: ScreenRenderer: Fills the open surface of the screen description.
// @unit      UF-66   (docs/spec/05-07-design.md, table T-075)
// @component ScreenRenderer, layer Adapter (table T-062)
// @purity    pure

import type { DocumentSettings } from '../../entity/document-model/document-settings/document-settings'
import type { ScreenRegions } from '../../entity/layout-engine/screen-regions/screen-regions'
import { codePointCountOf, firstCharactersWithin } from '../../entity/document-model/document/document'
import {
  NOTIFICATION_DISPLAY_OF_REASON,
  type ScreenSession,
} from '../../use-case/advance-screen-session/advance-screen-session'
import type {
  CommandItem,
  DifferenceReviewLine,
  DisplayLanguage,
  PrimaryModifier,
  ExportChooser,
  HelpEntry,
  HelpLink,
  HelpWindow,
  HelpWindowArea,
  ExportFormatChoice,
  IconId,
  ImportReportLine,
  OpenChooser,
  OpenModal,
  OpenSurface,
  ConfirmationAnswer,
  OverLongTextReading,
  ScreenViewReadings,
} from './screen-renderer'
import { displayLanguageOf } from './screen-renderer'
import { characterCountText, confirmationAnswers, datePlaceWord, downloadPageAddress, filledOnce, questionCell, questionHeadMark, reasonHeadMark, reasonSurfaceWords, removedParentLine, reportLineNamed, skippedBaselineLine, skippedLinkLine, type HeadMarked, type InsertedValues } from './notifications'
import { assignmentWords, iconHint, iconLabel, keysWords, pressWords, primaryModifierOf } from './tooltips'
import { dateText } from './table-window'
import { defaultWorkingTimesText } from './holiday-settings'
import { fixedFitSpanOf } from '../../entity/layout-engine/schedule-layout/schedule-layout'
import iconRoster from './icon-roster.json'
import exportFormats from './export-formats.json'
import propertyItems from './property-items.json'
import displayWords from './display-words.json'
import helpRoster from './help-roster.json'
import license from './license.json'

const HELP_WINDOW = 'Help Window'

const ICON_TABLE = 'T-109'

const MAXIMIZE_ICON: IconId = 'IC-130'
const RESTORE_ICON: IconId = 'IC-131'

const EXPORT_CHOOSER = 'Save As Dialog'

const OPEN_CHOOSER = 'Open As Dialog'

const CLOSE_SURFACE_ENTRY: IconId = 'IC-52'

export const UNTITLED_DOCUMENT_TITLE = 'Untitled'

const OPEN_CHOOSER_WORDS_BY_PART = new Map(displayWords.openChooser.map((entry) => [entry.part, entry]))

const DIFFERENCE_REVIEW_WORDS_BY_PART = new Map(displayWords.differenceReview.map((entry) => [entry.part, entry]))

const SEPARATE_NOTE_PART = 'separateNote'

const ORIGIN_MATCH_NOTE_PART = 'originMatchNote'

const ORIGIN_MATCH_NAME_SLOT = '{name}'

const HELP_LEGAL_WORDS_BY_PART = new Map(displayWords.helpLegal.map((entry) => [entry.part, entry]))

const HELP_BLOCK_NOTES = displayWords.helpBlockNotes

const WATERMARK_UNLOCK = 'Watermark Unlock'

const DIFFERENCE_REVIEW = 'Difference Review Dialog'

const RELAY_DIALOG = 'GoodRelax Scheduler Relay Dialog'

const RELAY_DIALOG_WORDS_BY_PART = new Map(displayWords.relayDialog.map((entry) => [entry.part, entry]))

// Why: the two buttons answer as a confirmation's do, so the input seam settles them the same way (AG-14 (2)).
const RELAY_DIALOG_ANSWER_PARTS: readonly (readonly [string, string])[] = [
  ['proceed', 'connect'],
  ['cancel', 'cancel'],
]

const IMPORT_REPORT = 'Import Report Dialog'

const MSPDI_IMPORT_LIMITATIONS = 'MSPDI Import Limitations Dialog'

const MSPDI_EXPORT_LIMITATIONS = 'MSPDI Export Limitations Dialog'

const LIMITATIONS_HEADINGS = new Map(displayWords.surfaces.map((entry) => [entry.name, entry.heading]))

const LIMITATIONS_WORDS_OF_SURFACE: ReadonlyMap<string, readonly { readonly part: string; readonly text: Readonly<Record<DisplayLanguage, string>> }[]> = new Map([
  [MSPDI_IMPORT_LIMITATIONS, displayWords.mspdiImportLimitations],
  [MSPDI_EXPORT_LIMITATIONS, displayWords.mspdiExportLimitations],
])

const NT_8_OK_WORDS = displayWords.notificationDismiss[0]?.text

const CANCEL_WORDS = displayWords.openChooser.find((entry) => entry.part === 'cancel')?.text

const SURFACE_OF_ROW: ReadonlyMap<string, string> = new Map([
  ['U-54', EXPORT_CHOOSER],
  ['U-56', OPEN_CHOOSER],
  ['U-60', WATERMARK_UNLOCK],
  ['U-61', DIFFERENCE_REVIEW],
  ['U-62', IMPORT_REPORT],
  ['U-69', RELAY_DIALOG],
  ['U-72', MSPDI_IMPORT_LIMITATIONS],
  ['U-73', MSPDI_EXPORT_LIMITATIONS],
])

const IMPORT_REPORT_REASON = 'RS-50'

const MISSING_TASKS_REASON = 'RS-73'

const SKIPPED_LINKS_REASON = 'RS-121'

const UNREAD_TIMES_REASON = 'RS-114'

const DEFAULT_WORKING_TIMES_SLOT = '{defaultWorkingTimes}'

// Spec: RS-114, IMPS-2117, WC-4
// Why: a row is told by its start day as the date field of WC-4 shows it, and by its name when it has one.
/** @purity pure */
function exceptionDayLinesOf(readings: ScreenViewReadings): readonly string[] {
  return (readings.exceptionDaysWithUnreadTimes ?? []).map((one) => [dateText(one.fromDate), one.name ?? ''].filter((part) => part !== '').join(' '))
}

const REMOVED_PARENTS_REASON = 'RS-142'

const SKIPPED_BASELINES_REASON = 'RS-141'

// Spec: MR-18, RS-121, RS-141, RS-142
/** @purity pure */
function referenceLinesOf(readings: ScreenViewReadings, language: DisplayLanguage) {
  return {
    links: (readings.skippedPredecessorLinks ?? []).map(/** @purity pure */ (one) => skippedLinkLine(one.successorName, one.predecessorUid, language)),
    parents: (readings.removedParentReferences ?? []).map(/** @purity pure */ (one) => removedParentLine(one.childName, one.parentUid, language)),
    baselines: (readings.skippedBaselines ?? []).map(/** @purity pure */ (one) => skippedBaselineLine(one.taskName, one.start, one.finish, language)),
  }
}

// Spec: MG-14, U-62, RS-73
// Why: a reason with no names has no words on the surface (MG-14 tells no zero count).
/** @purity pure */
function missingWords(readings: ScreenViewReadings, language: DisplayLanguage): {
  readonly missingTaskNames: readonly (string | null)[]
  readonly missingText: string
  readonly missingNextStep: string
} {
  const missingTaskNames = readings.missingTaskNames ?? []
  if (missingTaskNames.length === 0) return { missingTaskNames, missingText: '', missingNextStep: '' }
  const said = reasonSurfaceWords(MISSING_TASKS_REASON, language)
  return { missingTaskNames, missingText: said.text, missingNextStep: said.nextStep }
}

const PRINTED_REASON_ORDER: readonly string[] = Object.keys(NOTIFICATION_DISPLAY_OF_REASON)

type ReportedReason = Pick<ImportReportLine, 'reason' | 'count' | 'names'> & { readonly insertedValues?: InsertedValues }

// Spec: U-62, FR-076, MG-14, IMPS-937
/** @purity pure */
function reportLinesOf(readings: ScreenViewReadings, language: DisplayLanguage): readonly ImportReportLine[] {
  const lines = referenceLinesOf(readings, language)
  const named: readonly ReportedReason[] = [
    { reason: IMPORT_REPORT_REASON, count: null, names: readings.droppedTaskNames ?? [] },
    { reason: SKIPPED_LINKS_REASON, count: null, names: lines.links },
    { reason: REMOVED_PARENTS_REASON, count: null, names: lines.parents },
    { reason: SKIPPED_BASELINES_REASON, count: null, names: lines.baselines },
    { reason: MISSING_TASKS_REASON, count: null, names: readings.missingTaskNames ?? [] },
    { reason: UNREAD_TIMES_REASON, count: null, names: exceptionDayLinesOf(readings) },
  ]
  const counted: readonly ReportedReason[] = (readings.reportedCounts ?? []).map((one) => ({ ...one, names: [] }))
  return [...named.filter((one) => one.names.length > 0), ...counted.filter((one) => (one.count ?? 0) > 0)]
    .sort((a, b) => PRINTED_REASON_ORDER.indexOf(a.reason) - PRINTED_REASON_ORDER.indexOf(b.reason))
    .map(/** @purity pure */ (one) => {
      const said = reasonSurfaceWords(one.reason, language)
      const { insertedValues, ...line } = one
      const text = said.text.replace(DEFAULT_WORKING_TIMES_SLOT, defaultWorkingTimesText(language))
      return reportLineNamed({ ...line, ...reasonHeadMark(one.reason, language), text, nextStep: said.nextStep }, insertedValues, language)
    })
}

// Spec: U-62, FR-023, MG-14, IMPS-937
/** @purity pure */
function importReportWords(readings: ScreenViewReadings, language: DisplayLanguage) {
  return {
    droppedTaskNames: readings.droppedTaskNames ?? [],
    ...reasonSurfaceWords(IMPORT_REPORT_REASON, language),
    ...reasonHeadMark(IMPORT_REPORT_REASON, language),
    ...missingWords(readings, language),
    reportLines: reportLinesOf(readings, language),
  }
}

const WATERMARK_UNLOCK_QUESTION = 'QN-9'

const FORMAT_NAME_BY_TASK_GROUP = new Map(
  displayWords.exportFormats.map((entry) => [entry.specTableRowId, entry]),
)

// Spec: IMPS-1033, IMPS-1038, IMPS-1039, IMPS-1035
/** @purity pure */
function exportFormatChoices(
  language: DisplayLanguage,
): readonly ExportFormatChoice[] {
  return exportFormats.formats.map((one) => ({
    row: one.specTableRowId,
    name: FORMAT_NAME_BY_TASK_GROUP.get(one.specTableRowId)?.name[language] ?? NO_WORDS,
    extension: one.extension,
  }))
}

const NO_WORDS = ''

const FIT_SPAN_WORD = displayWords.exportChooser.find((entry) => entry.part === 'fitSpan')

// Spec: FR-096, IX-12, FX-1, FX-8, IMPS-1045, IMPS-1046, IMPS-1047
/** @purity pure */
function fitSpanLineOf(settings: DocumentSettings, language: DisplayLanguage): string | null {
  const range = settings.fitDayRange
  if (fixedFitSpanOf(settings) === null || FIT_SPAN_WORD === undefined || range?.type !== 'fixed') return null
  return FIT_SPAN_WORD.text[language]
    .replace('{start}', dateText(range.firstDay))
    .replace('{finish}', dateText(range.lastDay))
}

const HEADINGS_BY_SURFACE = new Map(displayWords.surfaces.map((entry) => [entry.name, entry]))

const FILE_NAME_REPLACED = /[\s\\/:*?"<>|\x00-\x1f\x7f]/g

const FILE_NAME_DROPPED = /[^\x00-\x7f]/g

const FILE_NAME_RUNS = /_+/g

const FILE_NAME_ENDS = /^[_. ]+|[_. ]+$/g

const FILE_NAME_JOINER = '_'

const FILE_NAME_WHEN_EMPTY = 'schedule'

// Spec: T-352, FR-096, RW-7, FN-1, FN-2, FN-3, FN-4, IMPS-1051
/** @purity pure */
export function exportNameBodyOf(documentName: string): string {
  return documentName
    .replace(FILE_NAME_REPLACED, FILE_NAME_JOINER)
    .replace(FILE_NAME_DROPPED, NO_WORDS)
    .replace(FILE_NAME_RUNS, FILE_NAME_JOINER)
    .replace(FILE_NAME_ENDS, NO_WORDS)
}

// Spec: FR-096, FN-5, IMPS-1036
/** @purity pure */
export function exportFileNameOf(documentName: string, extension: string): string {
  const body = exportNameBodyOf(documentName)
  return `${body === NO_WORDS ? FILE_NAME_WHEN_EMPTY : body}${extension}`
}

const BACKUP_FILE_WORD = 'before-fix'

const FIX_LOG_FILE_WORD = 'fix-log'

const BACKUP_MINUTE_OF_MOMENT = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2}).*$/

// Spec: RW-15, RW-20
/** @purity pure */
function momentFileNameOf(documentName: string, word: string, localMoment: string, extension: string): string {
  const body = exportNameBodyOf(documentName)
  const minute = localMoment.replace(BACKUP_MINUTE_OF_MOMENT, '$1-$2$3')
  return [...(body === NO_WORDS ? [] : [body]), word, minute].join(FILE_NAME_JOINER) + extension
}

/** @purity pure */
export function delayFixBackupFileNameOf(documentName: string, localMoment: string, extension: string): string {
  return momentFileNameOf(documentName, BACKUP_FILE_WORD, localMoment, extension)
}

// Spec: RW-20, IO-9
/** @purity pure */
export function delayFixLogFileNameOf(documentName: string, localMoment: string, extension: string): string {
  return momentFileNameOf(documentName, FIX_LOG_FILE_WORD, localMoment, extension)
}

const MOUSE_PRESS_BY_ROW = new Map(
  displayWords.assignments.map((entry) => [entry.specTableRowId, entry]),
)

const SHORTCUT_WORDS_BY_ROW = new Map(
  displayWords.shortcuts.map((entry) => [entry.specTableRowId, entry]),
)

const HELP_HEADINGS_BY_BLOCK = new Map(
  displayWords.helpHeadings.map((entry) => [entry.block, entry]),
)

const HELP_NOTES_BY_ROW = new Map(displayWords.helpNotes.map((entry) => [entry.specTableRowId, entry]))

const HELP_LINKS_BY_KEY = new Map(displayWords.helpLinks.map((entry) => [entry.link, entry]))

// Why: a link that stands on an item names its T-109 row in the dictionary (helpLinks agentApi on IC-20).
const HELP_LINKS_BY_ROW = new Map(
  displayWords.helpLinks.flatMap((entry) => (entry.specTableRowId === undefined ? [] : [[entry.specTableRowId, entry] as const])),
)

const DOWNLOAD_LINK = 'download'

const ABOUT_LINK = 'about'

const LANGUAGE_QUERY = '?lang='

const BROWSER_FUNCTION_WORDS_BY_ROW = new Map(
  displayWords.browserFunctions.map((entry) => [entry.specTableRowId, entry]),
)

const ASSIGNMENT_TABLE = 'T-023'

const BROWSER_FUNCTION_TABLE = 'T-255'

type HelpRosterEntry = (typeof helpRoster.entries)[number]

// Spec: IMPS-1145
// Why: the download page switches its own language (default English), so its address carries no ?lang.
/** @purity pure */
function helpDownloadLink(language: DisplayLanguage): HelpLink {
  return {
    words: HELP_LINKS_BY_KEY.get(DOWNLOAD_LINK)?.text[language] ?? NO_WORDS,
    address: downloadPageAddress(),
  }
}

// Spec: IMPS-1145
/** @purity pure */
function helpAboutLink(language: DisplayLanguage): HelpLink {
  return {
    words: HELP_LINKS_BY_KEY.get(ABOUT_LINK)?.text[language] ?? NO_WORDS,
    address: `${NOT_STORED_ABOUT_ADDRESS['S-583']}${LANGUAGE_QUERY}${language}`,
  }
}

// Spec: IMPS-1157
// Why: the link on an item follows its name, so the item's text stays the icon label alone.
/** @purity pure */
function helpEntryLink(entry: HelpRosterEntry, language: DisplayLanguage): HelpLink | null {
  if (entry.kind !== 'item' || entry.table !== ICON_TABLE) return null
  const link = HELP_LINKS_BY_ROW.get(entry.row)
  if (link === undefined) return null
  return { words: link.text[language], address: downloadPageAddress() }
}

// Spec: IMPS-1156
/** @purity pure */
function withNote(label: string, note: string | null, language: DisplayLanguage): string {
  if (note === null) return label
  const word = HELP_NOTES_BY_ROW.get(note)?.text[language]
  return word === undefined || word === '' ? label : `${label} ${word}`
}

// Spec: IMPS-1142, IMPS-1148, IMPS-1177
// Trap: an item's word is its own row's; an entrance item takes the icon label, never a shortcut word.
/** @purity pure */
function helpText(entry: HelpRosterEntry, language: DisplayLanguage): string {
  if (entry.kind === 'heading') {
    return HELP_HEADINGS_BY_BLOCK.get(entry.row)?.text[language] ?? NO_WORDS
  }
  if (entry.table === ICON_TABLE) return withNote(iconLabel(entry.row, language), entry.note, language)
  if (entry.table === ASSIGNMENT_TABLE) {
    return MOUSE_PRESS_BY_ROW.get(entry.row)?.text[language] ?? NO_WORDS
  }
  if (entry.table === BROWSER_FUNCTION_TABLE) {
    return BROWSER_FUNCTION_WORDS_BY_ROW.get(entry.row)?.text[language] ?? NO_WORDS
  }
  return SHORTCUT_WORDS_BY_ROW.get(entry.row)?.text[language] ?? NO_WORDS
}

/** @purity pure */
function helpEntries(language: DisplayLanguage, primaryModifier: PrimaryModifier): readonly HelpEntry[] {
  return helpRoster.entries.map((entry) => helpEntry(entry, language, primaryModifier))
}

/** @purity pure */
function helpEntry(entry: HelpRosterEntry, language: DisplayLanguage, primaryModifier: PrimaryModifier): HelpEntry {
  const press = pressWords(entry.press, language, primaryModifier)
  const keys = keysWords(entry.keys, language, primaryModifier)
  return {
    table: entry.table,
    row: entry.row,
    text: helpText(entry, language),
    press,
    keys,
    assignment: assignmentWords(keys, press, language),
    icon: entry.kind === 'item' && entry.table === ICON_TABLE ? entry.row : null,
    kind: entry.kind,
    column: entry.column,
    block: entry.block,
    segment: entry.segment,
    glyphs: entry.glyphs,
    link: helpEntryLink(entry, language),
  }
}

/** @purity pure */
function questionTextOf(row: string, language: DisplayLanguage, primaryModifier: PrimaryModifier): string {
  return questionCell(row, language, primaryModifier) ?? NO_WORDS
}

/** @purity pure */
function surfaceHeading(surface: string, language: DisplayLanguage): string {
  const word = HEADINGS_BY_SURFACE.get(surface)?.heading[language]
  if (word === undefined) return NO_WORDS
  return word === '' ? NO_WORDS : word
}

/** @purity pure */
function commandItemFor(icon: IconId, language: DisplayLanguage): CommandItem {
  return {
    icon,
    isEnabled: true,
    isPressed: false,
    isArmed: false,
    isChosen: false,
    label: iconLabel(icon, language),
  }
}

// Spec: IMPS-906
/** @purity pure */
function commandsOnSurface(surface: string, language: DisplayLanguage): readonly CommandItem[] {
  return iconRoster.icons
    .filter((row) => row.surfaces.includes(surface))
    .map((row) => commandItemFor(row.specTableRowId, language))
}

const VERSION_SLOT = '{version}'

// Why: newestKnownGrsJsonVersion is the newest GRS JSON shape the GRS knows, never the opened document's grsJsonVersion.
interface HelpVersions {
  readonly builtAt: string | null
  readonly newestKnownGrsJsonVersion: string | null
}

const NO_VERSIONS: HelpVersions = { builtAt: null, newestKnownGrsJsonVersion: null }

// Spec: IMPS-2011
/** @purity pure */
function versionWordsOf(part: 'buildVersion' | 'schemaVersion', language: DisplayLanguage, value: string | null): string {
  const words = HELP_LEGAL_WORDS_BY_PART.get(part)?.text[language] ?? NO_WORDS
  return value === null ? NO_WORDS : words.split(VERSION_SLOT).join(value)
}

// Spec: IMPS-1088, IMPS-2011
// Why: a page that stamps no build version shows no version line at all, so the schema value goes with it.
/** @purity pure */
function helpLegalWords(language: DisplayLanguage, versions: HelpVersions): HelpWindow['helpLegal'] {
  const { builtAt, newestKnownGrsJsonVersion } = versions
  return {
    licensedUnder: HELP_LEGAL_WORDS_BY_PART.get('licensedUnder')?.text[language] ?? NO_WORDS,
    fullText: HELP_LEGAL_WORDS_BY_PART.get('fullText')?.text[language] ?? NO_WORDS,
    buildVersion: versionWordsOf('buildVersion', language, builtAt),
    schemaVersion: versionWordsOf('schemaVersion', language, builtAt === null ? null : newestKnownGrsJsonVersion),
  }
}

/** @purity pure */
function helpBlockNotes(language: DisplayLanguage): HelpWindow['blockNotes'] {
  return HELP_BLOCK_NOTES.map((entry) => ({ block: entry.block, text: entry.text[language] }))
}

const MERGE_REVIEW_ENTRIES: readonly IconId[] = ['IC-96', 'IC-95', 'IC-97']

const BROKEN_SPOTS_ENTRIES: readonly IconId[] = ['IC-170', 'IC-97']

// Spec: U-61, IMPS-901
export interface DifferenceReviewModal extends OpenSurface {
  readonly surface: 'Difference Review Dialog'
  readonly candidates: readonly DifferenceReviewLine[]
  readonly currentDocumentColumn: string
  readonly openedFileColumn: string
  readonly unreadColumns: readonly string[]
  readonly brokenSpots: BrokenSpotsWords | null
  readonly separateNote: string
  readonly bounds: DifferenceReviewBounds
}

// Spec: IMPS-2383
export interface DifferenceReviewBounds {
  readonly windowWidthPx: number
  readonly windowHeightPx: number
  readonly propertiesPanelWidthPx: number
  readonly minWidthPx: number
  readonly maxWidthPx: number
  readonly maxHeightPx: number
  readonly minLeftPx: number
  readonly maxRightPx: number
}

// Spec: FR-020, U-60
export interface WatermarkUnlockModal extends OpenSurface, HeadMarked {
  readonly surface: 'Watermark Unlock'
  readonly question: string
  readonly answers: readonly ConfirmationAnswer[]
}

// Spec: AG-14, U-69
export interface RelayDialogModal extends OpenSurface {
  readonly surface: 'GoodRelax Scheduler Relay Dialog'
  readonly addressLabel: string
  readonly addressHint: string
  // Why: the text the last try pasted, so Connect can be pressed again after RS-100 (AG-14 (5)); empty otherwise.
  readonly address: string
  readonly answers: readonly ConfirmationAnswer[]
}

// Spec: OP-24, IMPS-1033, U-72, U-73
export interface LimitationsModal extends OpenSurface {
  readonly surface: 'MSPDI Import Limitations Dialog' | 'MSPDI Export Limitations Dialog'
  readonly limitations: readonly string[]
  readonly answers: readonly ConfirmationAnswer[]
}

// Spec: OP-24, IMPS-1033, NT-8, OP-16, FR-038
// Why: OK is the NT-8 word and Cancel the OP-16 word, never the Yes / No of NT-7 (BGQA136 Q2).
/** @purity pure */
function limitationsModalOf(surface: LimitationsModal['surface'], commands: readonly CommandItem[], language: DisplayLanguage): LimitationsModal {
  const words = LIMITATIONS_WORDS_OF_SURFACE.get(surface) ?? []
  return {
    surface,
    heading: LIMITATIONS_HEADINGS.get(surface)?.[language] ?? NO_WORDS,
    commands,
    limitations: words.map((entry) => entry.text[language]),
    answers: [
      { answer: 'proceed', text: NT_8_OK_WORDS?.[language] ?? NO_WORDS, isKeyAnswered: false },
      { answer: 'cancel', text: CANCEL_WORDS?.[language] ?? NO_WORDS, isKeyAnswered: false },
    ],
  }
}

// Spec: FR-382, IMPS-2014
// Why: a list of names only while U-61 asks about broken spots; null on a merge.
export interface BrokenSpotsWords {
  readonly text: string
  readonly nextStep: string
  // Why: told after nextStep, and alone when nothing but over-long text is listed (IMPS-2014).
  readonly cutNextStep: string
  readonly columnsHeading: string
  readonly tasksHeading: string
  readonly leftOutTaskNames: readonly (string | null)[]
  readonly cutTextsHeading: string
  readonly cutTextLines: readonly string[]
  readonly leftOutHyperlinkUrlsHeading: string
  readonly leftOutHyperlinkUrlLines: readonly string[]
}

/** @purity pure */
function brokenSpotsWordsOf(readings: ScreenViewReadings, language: DisplayLanguage): BrokenSpotsWords | null {
  const leftOutTaskNames = readings.leftOutTaskNames ?? null
  if (leftOutTaskNames === null) return null
  const word = (part: string): string => differenceReviewWord(part, language)
  const cutTexts = readings.cutTexts ?? []
  const urls = readings.leftOutHyperlinkUrls ?? []
  const isLeavingOut = (readings.unreadColumns ?? []).length > 0 || leftOutTaskNames.length > 0
  return {
    text: word('brokenSpotsText'),
    nextStep: isLeavingOut ? word('brokenSpotsNextStep') : NO_WORDS,
    cutNextStep: cutTexts.length + urls.length > 0 ? word('brokenSpotsCutNextStep') : NO_WORDS,
    columnsHeading: word('leftOutColumnsHeading'),
    tasksHeading: word('leftOutTasksHeading'),
    leftOutTaskNames,
    cutTextsHeading: word('cutTextsHeading'),
    cutTextLines: cutTexts.map(/** @purity pure */ (one) => overLongTextLine(one, language)),
    leftOutHyperlinkUrlsHeading: word('leftOutHyperlinkUrlsHeading'),
    leftOutHyperlinkUrlLines: urls.map(/** @purity pure */ (one) => overLongTextLine(one, language)),
  }
}

/** @purity pure */
function differenceReviewWord(part: string, language: DisplayLanguage): string {
  return DIFFERENCE_REVIEW_WORDS_BY_PART.get(part)?.text[language] ?? NO_WORDS
}

// Spec: IMPS-2014
const SHOWN_NAME_LENGTH = 20

const CUT_NAME_MARK = '\u2026'

// Spec: IMPS-2014, T-016, T-224
// Why: the item word of each text column; a column no item shows is told by its key.
const ITEM_ROW_OF_TEXT_COLUMN: ReadonlyMap<string, string> = new Map([
  ...propertyItems.items.map(/** @purity pure */ (item) => [`${item.appliesTo}.${item.columns.join('/')}`, item.specTableRowId] as const),
  ['Project.name', 'PF-1'],
  ['Project.subject', 'PF-2'],
  ['Project.category', 'PF-3'],
  ['Project.company', 'PF-4'],
  ['Project.manager', 'PF-5'],
  ['Project.author', 'PF-6'],
  ['Resource.name', 'RQ-2'],
])

// Why: datePlaces already names each holder kind; the resource has its own differenceReview part.
const HOLDER_PART_OF_KIND: Readonly<Record<string, string>> = {
  Task: 'task',
  TaskGroup: 'taskGroup',
  CommentBox: 'commentBox',
  BaselineTask: 'baselineTask',
  Calendar: 'calendar',
  Exception: 'exceptionDay',
  Project: 'project',
}

const ITEM_WORDS = new Map([
  ...displayWords.properties.map((entry) => [entry.specTableRowId, entry.label] as const),
  ...displayWords.documentInfoItems.map((entry) => [entry.specTableRowId, entry.text] as const),
  ...displayWords.resourceListColumns.map((entry) => [entry.specTableRowId, entry.text] as const),
])

// Spec: IMPS-2014
// Why: the document title and an exception name have no item row; the line uses the words the screen gives those fields.
type PartWords = readonly { readonly part: string; readonly text: { readonly ja: string; readonly en: string } }[]
const UNROWED_COLUMN_WORDS: readonly (readonly [string, string, PartWords])[] = [
  ['Project.title', 'documentName', displayWords.delayReportMarkdown],
  ['Exception.name', 'exceptionName', displayWords.holidaySettings],
]
const ITEM_WORDS_OF_UNROWED_COLUMN = new Map(
  UNROWED_COLUMN_WORDS.map(/** @purity pure */ ([column, part, words]) => [column, words.find((entry) => entry.part === part)?.text] as const),
)

// Spec: IMPS-2014
/** @purity pure */
function overLongTextLine(one: OverLongTextReading, language: DisplayLanguage): string {
  const row = ITEM_ROW_OF_TEXT_COLUMN.get(one.column)
  const words = row === undefined ? ITEM_WORDS_OF_UNROWED_COLUMN.get(one.column) : ITEM_WORDS.get(row)
  const item = words?.[language] ?? one.column.slice(one.column.indexOf('.') + 1)
  return filledOnce(differenceReviewWord('cutTextRow', language), {
    object: holderText(one, language),
    item,
    count: characterCountText(one.characterCount),
    limit: characterCountText(one.characterLimit),
  })
}

/** @purity pure */
function holderText(one: OverLongTextReading, language: DisplayLanguage): string {
  const part = HOLDER_PART_OF_KIND[one.holderKind]
  const entity = part === undefined
    ? (one.holderKind === 'Resource' ? differenceReviewWord('resource', language) : one.holderKind)
    : datePlaceWord(part, language)
  if (one.holderKind === 'Project' || one.holderKind === 'ScheduleData') return entity
  if (one.holderName === null) {
    const number = String(one.holderNumber)
    return filledOnce(differenceReviewWord('numberedHolder', language), { entity, number, ordinal: `${number}${ordinalSuffixOf(one.holderNumber)}` })
  }
  const shown = firstCharactersWithin(one.holderName, SHOWN_NAME_LENGTH)
  const name = codePointCountOf(shown) < codePointCountOf(one.holderName) ? `${shown}${CUT_NAME_MARK}` : shown
  return filledOnce(differenceReviewWord('namedHolder', language), { entity, name })
}

// Why: 1st, 2nd, 3rd, 4th; 11th to 13th take th.
/** @purity pure */
function ordinalSuffixOf(number: number): string {
  const lastTwo = number % 100
  if (lastTwo >= 11 && lastTwo <= 13) return 'th'
  return ORDINAL_SUFFIXES[number % 10] ?? 'th'
}

const ORDINAL_SUFFIXES: Readonly<Record<number, string>> = { 1: 'st', 2: 'nd', 3: 'rd' }

// Spec: IMPS-2381, IMPS-2020, IMPS-906
// Why: one surface, two uses: the broken-spots question offers IC-170 and IC-97, a merge every entry but IC-170.
/** @purity pure */
function differenceReviewCommands(commands: readonly CommandItem[], isBrokenSpots: boolean): readonly CommandItem[] {
  const entries = isBrokenSpots ? BROKEN_SPOTS_ENTRIES : MERGE_REVIEW_ENTRIES
  return entries.flatMap((icon) => commands.filter((item) => item.icon === icon))
}

// Spec: IMPS-2383, S-670, S-671
/** @purity pure */
export function differenceReviewBoundsOf(regions: ScreenRegions, readings: ScreenViewReadings, isPaletteShown: boolean): DifferenceReviewBounds {
  const { 'S-670': leastWidthPx, 'S-671': gapPx } = NOT_STORED_DIFFERENCE_REVIEW_SIZES
  const windowWidthPx = regions.appHeader.width
  const windowHeightPx = regions.scheduleCanvas.y + regions.scheduleCanvas.height
  const isPaletteInTheWay = isPaletteShown && readings.isCommandPaletteAtDefaultCorner
  const roomEndPx = isPaletteInTheWay ? readings.commandPaletteAt.x : windowWidthPx
  const minWidthPx = Math.min(leastWidthPx, windowWidthPx)
  return {
    windowWidthPx,
    windowHeightPx,
    propertiesPanelWidthPx: regions.propertiesPanel.width,
    minWidthPx,
    maxWidthPx: Math.max(minWidthPx, roomEndPx - 2 * gapPx),
    maxHeightPx: Math.max(0, windowHeightPx - 2 * gapPx),
    minLeftPx: Math.max(0, Math.min(gapPx, windowWidthPx - minWidthPx - gapPx)),
    maxRightPx: roomEndPx - gapPx,
  }
}

// Spec: MG-10, U-61
/** @purity pure */
function separateNoteOf(readings: ScreenViewReadings, language: DisplayLanguage): string {
  if ((readings.mergeCandidates ?? []).length === 0) return NO_WORDS
  return DIFFERENCE_REVIEW_WORDS_BY_PART.get(SEPARATE_NOTE_PART)?.text[language] ?? NO_WORDS
}

// Spec: MG-3, U-61
// Why: a candidate that another incoming task also reaches by origin names that task as its last import source.
/** @purity pure */
function differenceReviewLinesOf(readings: ScreenViewReadings, language: DisplayLanguage): readonly DifferenceReviewLine[] {
  const words = DIFFERENCE_REVIEW_WORDS_BY_PART.get(ORIGIN_MATCH_NOTE_PART)?.text[language] ?? NO_WORDS
  return (readings.mergeCandidates ?? []).map((line) =>
    line.originMatchedName === undefined
      ? line
      : { ...line, originMatchNote: words.split(ORIGIN_MATCH_NAME_SLOT).join(line.originMatchedName ?? '') })
}

// Spec: OP-16
/** @purity pure */
function openChooserWord(part: string, language: DisplayLanguage): string {
  return OPEN_CHOOSER_WORDS_BY_PART.get(part)?.text[language] ?? NO_WORDS
}

// Spec: OP-16, AM-8
// Why: read off the state that raised the chooser, so the rows keep what was read while it stands.
/** @purity pure */
function incomingFileOf(session: ScreenSession): OpenChooser['incomingFile'] {
  const state = session.fileFlow.currentFileOperationState
  if (state.kind !== 'awaitingOpenChoice') return null
  const read = state.incomingFile
  return { fileName: read.fileName, byteLength: read.byteLength, documentTitle: read.documentTitle ?? UNTITLED_DOCUMENT_TITLE }
}

// Spec: FR-038, FR-096
/** @purity pure */
function exportChooserOf(settings: DocumentSettings, heading: string, commands: readonly CommandItem[], language: DisplayLanguage): ExportChooser {
  return {
    surface: EXPORT_CHOOSER,
    heading,
    commands,
    formats: exportFormatChoices(language),
    fitSpanLine: fitSpanLineOf(settings, language),
  }
}

// Spec: OP-16, FR-029, EZ-2
/** @purity pure */
function openChooserOf(session: ScreenSession, heading: string, commands: readonly CommandItem[], language: DisplayLanguage): OpenChooser {
  return {
    surface: OPEN_CHOOSER,
    heading,
    commands,
    incomingFile: incomingFileOf(session),
    choices: commands
      .filter((item) => item.icon !== CLOSE_SURFACE_ENTRY)
      .map((entry) => ({ entry, hint: iconHint(entry.icon, language) })),
    fileWord: openChooserWord('file', language),
    documentTitleWord: openChooserWord('documentTitle', language),
    cancelWord: openChooserWord('cancel', language),
  }
}

/** @purity pure */
function relayDialogWord(part: string, language: DisplayLanguage): string {
  return RELAY_DIALOG_WORDS_BY_PART.get(part)?.text[language] ?? NO_WORDS
}

// Spec: AG-14, U-69
// Why: the title, the field's name, the hint and both buttons are the relayDialog words; no T-109 row (AG-14 (2)).
/** @purity pure */
function relayDialogModalOf(commands: readonly CommandItem[], language: DisplayLanguage, address: string): OpenModal {
  return {
    surface: RELAY_DIALOG,
    address,
    heading: relayDialogWord('title', language),
    commands,
    addressLabel: relayDialogWord('addressLabel', language),
    addressHint: relayDialogWord('addressHint', language),
    answers: RELAY_DIALOG_ANSWER_PARTS.map(([answer, part]) => ({ answer, text: relayDialogWord(part, language), isKeyAnswered: false })),
  }
}

// Why: the session names a surface by its U row; the drawing names it by the glossary word of that row.
/** @purity pure */
function openSurfaceNameOf(session: ScreenSession): string | null {
  const open = session.screen.currentDialogDisplayState
  if (open.kind === 'closed') return null
  return SURFACE_OF_ROW.get(open.surfaceName) ?? null
}

// Spec: FR-036, FR-038, T-335, HN-4, WB-4, HN-6
/** @purity pure */
export function helpWindowFromSession(
  session: ScreenSession,
  primaryModifier: PrimaryModifier,
  area: HelpWindowArea,
  versions: HelpVersions = NO_VERSIONS,
): HelpWindow | null {
  const help = session.screen.currentHelpDisplayState
  if (help.kind === 'hidden') return null
  const helpLanguage = session.screen.helpLanguage ?? displayLanguageOf(session)
  const windowState = help.child.kind
  const absent = windowState === 'maximized' ? MAXIMIZE_ICON : RESTORE_ICON
  return {
    surface: HELP_WINDOW,
    heading: surfaceHeading(HELP_WINDOW, helpLanguage),
    commands: commandsOnSurface(HELP_WINDOW, helpLanguage).filter((item) => item.icon !== absent),
    helpLanguage,
    windowState,
    entries: helpEntries(helpLanguage, primaryModifier),
    legend: helpRoster.legend,
    licenseText: license.licenseText,
    copyrightNotice: license.copyrightNotice,
    attributions: license.attributions,
    downloadLink: helpDownloadLink(helpLanguage),
    aboutLink: helpAboutLink(helpLanguage),
    helpLegal: helpLegalWords(helpLanguage, versions),
    blockNotes: helpBlockNotes(helpLanguage),
    area,
  }
}

// Spec: WM-7, U-60, IMPS-2104
/** @purity pure */
function watermarkUnlockOf(heading: string, commands: readonly CommandItem[], language: DisplayLanguage, primaryModifier: PrimaryModifier): WatermarkUnlockModal {
  return {
    surface: WATERMARK_UNLOCK,
    heading,
    commands,
    ...questionHeadMark(language),
    question: questionTextOf(WATERMARK_UNLOCK_QUESTION, language, primaryModifier),
    answers: confirmationAnswers(language, false),
  }
}

// Spec: FR-029, FR-038, IMPS-901, WM-6, WM-7, WM-4
/** @purity pure */
export function openModalFromSession(
  session: ScreenSession,
  readings: ScreenViewReadings,
  settings: DocumentSettings,
): OpenModal | Omit<DifferenceReviewModal, 'bounds'> | null {
  const surface = openSurfaceNameOf(session)
  if (surface === null) return null
  const language = displayLanguageOf(session)
  const commands = commandsOnSurface(surface, language)
  const heading = surfaceHeading(surface, language)

  if (surface === EXPORT_CHOOSER) return exportChooserOf(settings, heading, commands, language)

  if (surface === OPEN_CHOOSER) return openChooserOf(session, heading, commands, language)
  if (surface === RELAY_DIALOG) return relayDialogModalOf(commands, language, readings.relayAddressHeld ?? '')

  if (surface === WATERMARK_UNLOCK) return watermarkUnlockOf(heading, commands, language, primaryModifierOf(readings))

  if (surface === MSPDI_IMPORT_LIMITATIONS || surface === MSPDI_EXPORT_LIMITATIONS) return limitationsModalOf(surface, commands, language)

  if (surface === DIFFERENCE_REVIEW) {
    const brokenSpots = brokenSpotsWordsOf(readings, language)
    return {
      surface: DIFFERENCE_REVIEW,
      heading,
      commands: differenceReviewCommands(commands, brokenSpots !== null),
      candidates: differenceReviewLinesOf(readings, language),
      currentDocumentColumn: differenceReviewWord('currentDocumentColumn', language),
      openedFileColumn: differenceReviewWord('openedFileColumn', language),
      unreadColumns: readings.unreadColumns ?? [],
      brokenSpots,
      separateNote: separateNoteOf(readings, language),
    }
  }

  if (surface === IMPORT_REPORT) {
    return {
      surface: IMPORT_REPORT,
      heading,
      commands,
      ...importReportWords(readings, language),
    }
  }

  return { surface, heading, commands }
}

// <generated -- do not edit by hand>
// Single source of truth:
//   docs/spec/_source/settings.json (table T-206)
// Rebuild: npm run gen   ||   npm run gen:check fails on drift.
// Spec: T-206
const NOT_STORED_ABOUT_ADDRESS: {
  readonly 'S-583': string
} = {
  'S-583': 'https://goodrelax.github.io/gr-scheduler/about/',
}

// Spec: T-206
const NOT_STORED_DIFFERENCE_REVIEW_SIZES: {
  readonly 'S-670': number
  readonly 'S-671': number
} = {
  'S-670': 240,
  'S-671': 8,
}
// </generated>
