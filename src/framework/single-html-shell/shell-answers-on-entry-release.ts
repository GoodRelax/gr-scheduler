// File: SingleHtmlShell frame loop: answers the entries, answers and formats settled on release (table T-109) that the shell answers itself -- the languages, the help language, the palette minimize, the interaction record, the milestone list, a new document, the GRS reset, the open and merge answers, the search panel entries (SV-1, SV-3, SV-7) and the holiday settings window entry (WC-11) -- and hands the delay diagnostics entries on.
// @unit      UF-238  (docs/spec/05-07-design.md, table T-075)
// @component SingleHtmlShell, layer Framework (table T-062)
// @purity    non-pure

import type { Document } from '../../entity/document-model/document/document'
import { settingsOf } from '../../use-case/edit-document/edit-document'
import {
  DIFFERENCE_REVIEW_ROW,
  fileOperationKindIn,
  type ScreenSession,
  type ScreenValuesEvent,
  type SearchWindowSession,
  type SessionEvent,
  type TableView,
  grsResetEntryPressedOf,
} from '../../use-case/advance-screen-session/advance-screen-session'
import type { OpenChoice } from '../../use-case/import-document/import-document'
import {
  isPointerRelease,
  type HumanInput,
  type InputContext,
} from '../../adapter/input-command-translator/input-command-translator'
import {
  DELAY_DIAGNOSIS_REPORT_SURFACE,
  HOLIDAY_SETTINGS_SURFACE,
  PROPERTIES_PANEL_SURFACE,
  displayLanguageOf,
  holidaySettingsAfterEntry,
  nextSearchWindowTextSizeStep,
  searchWindowAfterFilterEntry,
  searchWindowWithFilterOpened,
  searchWindowWithTableViewsCleared,
  type ExportFormatId,
  type HolidaySettingsWindowState,
  type IconId,
  type ScreenPart,
} from '../../adapter/screen-renderer/screen-renderer'
import { answerReportEntry } from './delay-diagnosis-report-window'
import { answerOpenChoice } from './document-open-flow'
import { answerTableWindowEntry } from './resource-list-window'
import { GRS_RESET_ENTRY } from './outcome-notifications-and-questions'
import {
  answerDelayDiagnosisEntry,
  isDelayDiagnosisReportOpen,
  showDelayDiagnosis,
} from './delay-diagnosis-hold'
import { askToStartNewDocument } from './action-carry-out'
import type { FrameLoopParts, FrameValues, MergeMapping } from './frame-loop'

export const HOLIDAY_SETTINGS_WINDOW_CLOSED: ScreenValuesEvent = { type: 'holidaySettingsWindowClosed' }

const SCREEN_LANGUAGE_ENTRY: IconId = 'IC-21'
const HELP_LANGUAGE_ENTRY: IconId = 'IC-128'
const MILESTONE_LIST_ENTRY: IconId = 'IC-50'
const PALETTE_MINIMIZE_ENTRY: IconId = 'IC-75'
const INTERACTION_RECORD_ENTRY: IconId = 'IC-76'

const NEW_DOCUMENT_ENTRY: IconId = 'IC-98'

export const CLOSE_SURFACE_ENTRY: IconId = 'IC-52'

const SEARCH_TASKS_ENTRY: IconId = 'IC-118'
const SEARCH_COMMENT_BOXES_ENTRY: IconId = 'IC-119'
const SEARCH_TEXT_SIZE_ENTRY: IconId = 'IC-127'
export const SEARCH_FILTER_ENTRY: IconId = 'IC-122'
const SEARCH_CLEAR_ENTRY: IconId = 'IC-153'

const PROGRESS_MARKER_ENTRY: IconId = 'IC-40'

export const PANEL_CLOSE_ASKED: ScreenValuesEvent = { type: 'surfaceCloseAsked', target: 'panel' }
const INTERACTION_RECORD_TOGGLED: SessionEvent = { type: 'interactionRecordToggled' }

const OPEN_CHOICE_OF_ENTRY: Readonly<Record<IconId, OpenChoice>> = {
  'IC-71': 'replace',
  'IC-72': 'merge',
  'IC-73': 'baseline',
}

const MERGE_MAPPING_OF_ENTRY: Readonly<Record<IconId, MergeMapping>> = {
  'IC-95': { kind: 'allSame' },
  'IC-96': { kind: 'allDifferent' },
  'IC-97': { kind: 'cancelImport' },
}

// Spec: SV-1, SV-3, SV-7, SV-16, IC-122, IC-127, IC-153, SQ-5, UN-20
// Why: the panel is the screen's and the view the document's (FR-151); the shell writes the view with editTableWindow.
/** @purity pure */
function searchWindowAfterEntry(
  held: SearchWindowSession,
  view: TableView,
  entry: IconId,
  session: ScreenSession,
  schedule: Document['scheduleData'],
  filterColumn: string | null,
  diagnosed: Parameters<typeof searchWindowAfterFilterEntry>[5],
  listed?: readonly string[] | null,
): { readonly panel: SearchWindowSession; readonly view: TableView } | null {
  if (entry === SEARCH_FILTER_ENTRY) {
    const opened = filterColumn === null ? null : searchWindowWithFilterOpened(session, held, view, filterColumn)
    return opened === null ? null : { panel: opened, view }
  }
  if (entry === SEARCH_CLEAR_ENTRY) return searchWindowWithTableViewsCleared(held, view)
  if (entry === SEARCH_TASKS_ENTRY) return { panel: { ...held, table: 'tasks' }, view }
  if (entry === SEARCH_COMMENT_BOXES_ENTRY) return { panel: { ...held, table: 'commentBoxes' }, view }
  if (entry === SEARCH_TEXT_SIZE_ENTRY) return { panel: { ...held, textSizeStep: nextSearchWindowTextSizeStep(held.textSizeStep) }, view }
  const filtered = searchWindowAfterFilterEntry(session, held, view, entry, schedule, diagnosed, listed)
  return filtered === null ? null : { panel: held, view: filtered }
}

interface HeldHolidaySettings {
  readonly holidaySettings: () => HolidaySettingsWindowState | null
  readonly closedHolidaySettings: () => HolidaySettingsWindowState | null
  readonly holdHolidaySettings: (window: HolidaySettingsWindowState | null) => void
}

type TableWindowEntryArguments = Parameters<typeof answerTableWindowEntry>

// Spec: IMPS-726, IMPS-727, WC-1, WC-11, IC-52, IC-132
// Why: null hands the entry on; the close held goes to the machine as holidaySettingsWindowClosed, which drops the draft too.
/** @purity non-pure */
function answerToolWindowEntry(
  pressed: TableWindowEntryArguments[0],
  windows: TableWindowEntryArguments[1] & HeldHolidaySettings,
  shownTasks: TableWindowEntryArguments[2],
  rows: TableWindowEntryArguments[3],
): boolean | null {
  const held = windows.holidaySettings()
  const after = holidaySettingsAfterEntry(held, windows.closedHolidaySettings(), pressed.entry, pressed.surface === HOLIDAY_SETTINGS_SURFACE)
  if (after === undefined) return answerTableWindowEntry(pressed, windows, shownTasks, rows)
  windows.holdHolidaySettings(after)
  return true
}

// Spec: T-109
// Why: a release settles on the part its press began on; any other input settles on none.
/** @purity pure */
function screenPartUnderRelease(input: HumanInput, context: InputContext): ScreenPart | null {
  return isPointerRelease(input) ? context.pressed?.on ?? null : null
}

// Spec: SV-7, IC-122
/** @purity pure */
export function filterColumnOf(input: HumanInput, context: InputContext): string | null {
  return screenPartUnderRelease(input, context)?.searchFilterColumn ?? null
}

// Spec: SV-7, IF-9, IC-125, IC-126
/** @purity pure */
export function filterListedOf(input: HumanInput, context: InputContext): readonly string[] | null {
  return screenPartUnderRelease(input, context)?.searchFilterListed ?? null
}

/** @purity pure */
export function entrySettledOnRelease(input: HumanInput, context: InputContext): IconId | null {
  return screenPartUnderRelease(input, context)?.entry ?? null
}

/** @purity pure */
export function answerSettledOnRelease(input: HumanInput, context: InputContext): string | null {
  return screenPartUnderRelease(input, context)?.confirmationAnswer ?? null
}

/** @purity pure */
export function surfaceSettledOnRelease(input: HumanInput, context: InputContext): string | null {
  return screenPartUnderRelease(input, context)?.part ?? null
}

/** @purity pure */
export function formatSettledOnRelease(
  input: HumanInput,
  context: InputContext,
): ExportFormatId | null {
  return screenPartUnderRelease(input, context)?.format ?? null
}

const OPEN_ANYWAY_ENTRY: IconId = 'IC-170'

const CANCEL_IMPORT_ENTRY: IconId = 'IC-97'

// Spec: FR-382, IMPS-2015, IMPS-2016, IMPS-2020
/** @purity non-pure */
function answerBrokenSpots(parts: FrameLoopParts, entry: IconId, frame: FrameValues): boolean {
  if (entry !== OPEN_ANYWAY_ENTRY && entry !== CANCEL_IMPORT_ENTRY) return false
  parts.sendToSession({ type: 'flowSurfaceAnswered', surfaceName: DIFFERENCE_REVIEW_ROW }, frame)
  if (entry === OPEN_ANYWAY_ENTRY) parts.sendToSession({ type: 'brokenSpotsAccepted' }, frame)
  else parts.sendToSession({ type: 'mergeMappingAnswered', mergeMapping: { kind: 'cancelImport' } }, frame)
  return true
}

// Spec: IMPS-1840
/** @purity non-pure */
function answerShellOwnEntry(parts: FrameLoopParts, entry: IconId, frame: FrameValues): boolean {
  if (entry === SCREEN_LANGUAGE_ENTRY) {
    const language = displayLanguageOf(parts.readSession()) === 'ja' ? 'en' : 'ja'
    parts.sendToSession({ type: 'screenLanguageChosen', screenLanguage: language }, frame)
    return true
  }
  if (entry === HELP_LANGUAGE_ENTRY) {
    const helpLanguage = (parts.readSession().screen.helpLanguage ?? displayLanguageOf(parts.readSession())) === 'ja' ? 'en' : 'ja'
    parts.sendToSession({ type: 'helpLanguageChosen', helpLanguage }, frame)
    return true
  }
  if (entry === PALETTE_MINIMIZE_ENTRY) {
    parts.sendToSession({ type: 'paletteMinimizeToggled' }, frame)
    return true
  }
  if (entry === INTERACTION_RECORD_ENTRY) {
    parts.sendToSession(INTERACTION_RECORD_TOGGLED, frame)
    return true
  }
  if (entry === MILESTONE_LIST_ENTRY) {
    parts.sendToSession({ type: 'milestoneListToggled' }, frame)
    return true
  }
  if (entry === NEW_DOCUMENT_ENTRY) {
    askToStartNewDocument(parts, frame)
    return true
  }
  if (entry === GRS_RESET_ENTRY) {
    parts.sendToSession(grsResetEntryPressedOf(parts.readHeld().document.scheduleData.project?.title ?? null, parts.readSession()), frame)
    return true
  }
  return false
}

// Spec: IMPS-613, IMPS-864, IMPS-1840
/** @purity non-pure */
export function answerSettledEntry(parts: FrameLoopParts, entry: IconId, surface: string | null, frame: FrameValues, filterColumn: string | null, listed: readonly string[] | null): boolean {
  if (entry === CLOSE_SURFACE_ENTRY && surface === PROPERTIES_PANEL_SURFACE) {
    parts.sendToSession(PANEL_CLOSE_ASKED, frame)
    return true
  }
  const isReportOpen = isDelayDiagnosisReportOpen(parts.delayDiagnosis.isShown(), parts.windows.report())
  const diagnosisAnswer = answerDelayDiagnosisEntry(entry, surface, { isReportOpen, show: (isShown) => showDelayDiagnosis(parts, isShown), closeReport: () => answerReportEntry(parts, CLOSE_SURFACE_ENTRY, null) })
  if (diagnosisAnswer !== null) return diagnosisAnswer
  if (surface === DELAY_DIAGNOSIS_REPORT_SURFACE && answerReportEntry(parts, entry, filterColumn, listed)) return true
  const document = parts.readHeld().document
  const session = parts.readSession()
  const rows = { schedule: document.scheduleData, language: displayLanguageOf(session), chosenResourceUids: session.selection.chosenResources, hands: parts, frame }
  const tableWindowAnswer = answerToolWindowEntry({ entry, surface, filterColumn, listed }, parts.windows, parts.shownTasks, rows)
  if (tableWindowAnswer !== null) return tableWindowAnswer
  const searchStep = searchWindowAfterEntry(
    parts.windows.searchWindow(), parts.shownTasks.views().searchWindow, entry, session, document.scheduleData, filterColumn,
    parts.delayDiagnosis.readLastDiagnosis(document)?.diagnosisStatuses, listed,
  )
  if (searchStep !== null) {
    parts.shownTasks.holdSearchStep(searchStep, frame)
    return true
  }
  if (parts.parentTasks.toggleIfLinksEntry(entry)) return true
  // Why: spent only when S-63 is already off; otherwise the translator's write turns it off.
  if (entry === PROGRESS_MARKER_ENTRY && parts.delayDiagnosis.isShown()) {
    showDelayDiagnosis(parts, false)
    return settingsOf(parts.readHeld().document).scheduleCanvasElements?.isProgressStatusMarkVisible === false
  }
  if (answerShellOwnEntry(parts, entry, frame)) return true
  const openChoice = OPEN_CHOICE_OF_ENTRY[entry]
  if (openChoice !== undefined) {
    if (fileOperationKindIn(parts.readSession()) !== 'awaitingOpenChoice') return false
    answerOpenChoice(parts, openChoice, frame)
    return true
  }
  return answerDifferenceReviewEntry(parts, entry, frame)
}

// Spec: FR-022, MM-1, MM-2, MM-4, IMPS-2020
/** @purity non-pure */
function answerDifferenceReviewEntry(parts: FrameLoopParts, entry: IconId, frame: FrameValues): boolean {
  const kind = fileOperationKindIn(parts.readSession())
  if (kind === 'awaitingBrokenSpotsAnswer') return answerBrokenSpots(parts, entry, frame)
  const mergeMapping = MERGE_MAPPING_OF_ENTRY[entry]
  if (mergeMapping === undefined || kind !== 'awaitingMergeMapping') return false
  parts.sendToSession({ type: 'flowSurfaceAnswered', surfaceName: DIFFERENCE_REVIEW_ROW }, frame)
  parts.sendToSession({ type: 'mergeMappingAnswered', mergeMapping }, frame)
  return true
}
