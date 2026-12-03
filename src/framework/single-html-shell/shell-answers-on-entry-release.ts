// File: SingleHtmlShell frame loop: answers the entries, answers and formats settled on release (table T-109) that the shell answers itself -- the languages, the help language, the palette minimize, the interaction record, the milestone list, a new document, the GRS reset, the open and merge answers, the search panel entries (SV-1, SV-3, SV-7) and the holiday settings window entry (WC-11) -- and hands the delay diagnostics entries on.
// @unit      UF-238  (docs/spec/05-07-design.md, table T-075)
// @component SingleHtmlShell, layer Framework (table T-062)
// @purity    non-pure

import type { Document } from '../../entity/document-model/document/document'
import { settingsOf } from '../../use-case/edit-document/edit-document'
import type {
  ScreenSession,
  ScreenValuesEvent,
  SearchPanelSession,
  SessionEvent,
  TableView,
} from '../../use-case/advance-screen-session/advance-screen-session'
import type { OpenChoice } from '../../use-case/import-document/import-document'
import type { HumanInput, InputContext } from '../../adapter/input-command-translator/input-command-translator'
import {
  HOLIDAY_SETTINGS_SURFACE,
  displayLanguageOf,
  holidaySettingsAfterEntry,
  nextSearchPanelTextSizeStep,
  searchPanelAfterFilterEntry,
  searchPanelWithFilterOpened,
  searchPanelWithTableViewsCleared,
  type ExportFormatId,
  type HolidaySettingsWindowState,
  type IconId,
} from '../../adapter/screen-renderer/screen-renderer'
import { answerReportEntry } from './delay-diagnostics-report-window'
import { answerOpenChoice } from './document-file-flow'
import { answerTableWindowEntry } from './resource-list-window'
import { GRS_RESET_ENTRY, grsResetEntryPressedOf } from './outcome-notices-and-questions'
import { DELAY_DIAGNOSTICS_REPORT_SURFACE, DIFFERENCE_REVIEW_ROW, fileOperationKindIn } from './screen-session-queries'
import {
  answerDelayDiagnosticsEntry,
  delayDiagnosticsNow,
  isDelayDiagnosticsReportOpen,
  showDelayDiagnostics,
} from './delay-diagnostics-hold'
import { HOLIDAY_SETTINGS_WINDOW_CLOSED } from './input-reception'
import { askToStartNewDocument } from './action-carry-out'
import { PROPERTIES_PANEL_SURFACE, type FrameLoopParts, type FrameValues, type MergeMapping } from './frame-loop'

const SCREEN_LANGUAGE_ENTRY: IconId = 'IC-21'
const HELP_LANGUAGE_ENTRY: IconId = 'IC-128'
const MILESTONE_LIST_ENTRY: IconId = 'IC-50'
const PALETTE_MINIMIZE_ENTRY: IconId = 'IC-75'
const INTERACTION_RECORD_ENTRY: IconId = 'IC-76'

const NEW_DOCUMENT_ENTRY: IconId = 'IC-98'

export const CLOSE_SURFACE_ENTRY: IconId = 'IC-52'

export const REPORT_RESTORE_ENTRY: IconId = 'IC-131'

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
function searchPanelAfterEntry(
  held: SearchPanelSession,
  view: TableView,
  entry: IconId,
  session: ScreenSession,
  schedule: Document['scheduleData'],
  filterColumn: string | null,
  diagnosed: ReadonlyMap<number, 'DG-1' | 'DG-2' | 'DG-3'> | undefined,
  listed?: readonly string[] | null,
): { readonly panel: SearchPanelSession; readonly view: TableView } | null {
  if (entry === SEARCH_FILTER_ENTRY) {
    const opened = filterColumn === null ? null : searchPanelWithFilterOpened(session, held, view, filterColumn)
    return opened === null ? null : { panel: opened, view }
  }
  if (entry === SEARCH_CLEAR_ENTRY) return searchPanelWithTableViewsCleared(held, view)
  if (entry === SEARCH_TASKS_ENTRY) return { panel: { ...held, table: 'tasks' }, view }
  if (entry === SEARCH_COMMENT_BOXES_ENTRY) return { panel: { ...held, table: 'commentBoxes' }, view }
  if (entry === SEARCH_TEXT_SIZE_ENTRY) return { panel: { ...held, textSizeStep: nextSearchPanelTextSizeStep(held.textSizeStep) }, view }
  const filtered = searchPanelAfterFilterEntry(session, held, view, entry, schedule, diagnosed, listed)
  return filtered === null ? null : { panel: held, view: filtered }
}

interface HeldHolidaySettings {
  readonly holidaySettings: () => HolidaySettingsWindowState | null
  readonly closedHolidaySettings: () => HolidaySettingsWindowState | null
  readonly holdHolidaySettings: (window: HolidaySettingsWindowState | null) => void
}

type TableWindowEntryArguments = Parameters<typeof answerTableWindowEntry>

// Spec: IMPS-726, IMPS-727, WC-1, WC-11, IC-52, IC-132
// Why: null hands the entry on; a close drops the draft as well (holidaySettingsWindowClosed), opening another surface does not.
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
  if (after === null) rows.hands.sendToSession(HOLIDAY_SETTINGS_WINDOW_CLOSED, rows.frame)
  return true
}

// Spec: SV-7, IC-122
/** @purity pure */
export function filterColumnOf(input: HumanInput, context: InputContext): string | null {
  if (input.kind !== 'pointer' || input.phase !== 'up') return null
  return context.pressed?.on?.searchFilterColumn ?? null
}

// Spec: SV-7, IF-9, IC-125, IC-126
/** @purity pure */
export function filterListedOf(input: HumanInput, context: InputContext): readonly string[] | null {
  if (input.kind !== 'pointer' || input.phase !== 'up') return null
  return context.pressed?.on?.searchFilterListed ?? null
}

/** @purity pure */
export function entrySettledOnRelease(input: HumanInput, context: InputContext): IconId | null {
  if (input.kind !== 'pointer' || input.phase !== 'up') return null
  const press = context.pressed
  if (press === null || press.on === null) return null
  return press.on.entry
}

/** @purity pure */
export function answerSettledOnRelease(input: HumanInput, context: InputContext): string | null {
  if (input.kind !== 'pointer' || input.phase !== 'up') return null
  const press = context.pressed
  if (press === null || press.on === null) return null
  return press.on.confirmationAnswer ?? null
}

/** @purity pure */
export function surfaceSettledOnRelease(input: HumanInput, context: InputContext): string | null {
  if (input.kind !== 'pointer' || input.phase !== 'up') return null
  const press = context.pressed
  if (press === null || press.on === null) return null
  return press.on.part
}

/** @purity pure */
export function formatSettledOnRelease(
  input: HumanInput,
  context: InputContext,
): ExportFormatId | null {
  if (input.kind !== 'pointer' || input.phase !== 'up') return null
  const press = context.pressed
  if (press === null || press.on === null) return null
  return press.on.format
}

// Spec: IMPS-613, IMPS-864, IMPS-1840
/** @purity non-pure */
export function answerSettledEntry(parts: FrameLoopParts, entry: IconId, surface: string | null, frame: FrameValues, filterColumn: string | null, listed: readonly string[] | null): boolean {
  if (entry === CLOSE_SURFACE_ENTRY && surface === PROPERTIES_PANEL_SURFACE) {
    parts.sendToSession(PANEL_CLOSE_ASKED, frame)
    return true
  }
  const isReportOpen = isDelayDiagnosticsReportOpen(parts.delayDiagnostics.isShown(), parts.windows.report())
  const diagnosisAnswer = answerDelayDiagnosticsEntry(entry, surface, { isReportOpen, show: (isShown) => showDelayDiagnostics(parts, isShown), closeReport: () => answerReportEntry(parts, CLOSE_SURFACE_ENTRY, null) })
  if (diagnosisAnswer !== null) return diagnosisAnswer
  if (surface === DELAY_DIAGNOSTICS_REPORT_SURFACE && answerReportEntry(parts, entry, filterColumn, listed)) return true
  const rows = { schedule: parts.readHeld().document.scheduleData, language: displayLanguageOf(parts.readSession()), chosenResourceUids: parts.readSession().selection.chosenResources, hands: parts, frame }
  const tableWindowAnswer = answerToolWindowEntry({ entry, surface, filterColumn, listed }, parts.windows, parts.shownTasks, rows)
  if (tableWindowAnswer !== null) return tableWindowAnswer
  const searchStep = searchPanelAfterEntry(
    parts.windows.searchPanel(), parts.shownTasks.views().searchWindow, entry, parts.readSession(), parts.readHeld().document.scheduleData, filterColumn, delayDiagnosticsNow(parts)?.drawing.symbolByUid, listed,
  )
  if (searchStep !== null) {
    parts.shownTasks.holdSearchStep(searchStep, frame)
    return true
  }
  if (parts.parentTasks.toggleIfLinksEntry(entry)) return true
  // Why: spent only when S-63 is already off; otherwise the translator's write turns it off.
  if (entry === PROGRESS_MARKER_ENTRY && parts.delayDiagnostics.isShown()) {
    showDelayDiagnostics(parts, false)
    return settingsOf(parts.readHeld().document).scheduleCanvasElements?.isProgressStatusMarkVisible === false
  }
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
    parts.sendToSession(grsResetEntryPressedOf(parts.readHeld().document, parts.readSession()), frame)
    return true
  }
  const openChoice = OPEN_CHOICE_OF_ENTRY[entry]
  if (openChoice !== undefined) {
    if (fileOperationKindIn(parts.readSession()) !== 'awaitingOpenChoice') return false
    answerOpenChoice(parts, openChoice, frame)
    return true
  }
  const mergeMapping = MERGE_MAPPING_OF_ENTRY[entry]
  if (mergeMapping !== undefined) {
    if (fileOperationKindIn(parts.readSession()) !== 'awaitingMergeMapping') return false
    parts.sendToSession({ type: 'flowSurfaceAnswered', surfaceName: DIFFERENCE_REVIEW_ROW }, frame)
    parts.sendToSession({ type: 'mergeMappingAnswered', mergeMapping }, frame)
    return true
  }
  return false
}
