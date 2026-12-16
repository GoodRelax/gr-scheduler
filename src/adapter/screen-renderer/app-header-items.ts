// File: ScreenRenderer: Fills the App Header's entries: whether each can be used and whether it is on.
// @unit      UF-62   (docs/spec/05-07-design.md, table T-075)
// @component ScreenRenderer, layer Adapter (table T-062)
// @purity    pure
// Generated region at the end: docs/spec/_assets/tbl-glossary.md (table T-109). Do not edit by hand; npm run gen.

import {
  DISPLAY_SCALE_STEPS,
  type DocumentSettings,
} from '../../entity/document-model/document-settings/document-settings'
import type { ScheduleData } from '../../entity/document-model/schedule/schedule'
import type { ScreenSession } from '../../use-case/advance-screen-session/advance-screen-session'
import type {
  AppHeaderItems,
  CommandItem,
  DisplayLanguage,
  IconId,
  ScreenViewReadings,
} from './screen-renderer'
import { displayLanguageOf, isCanvasElementShown, settingDefaultOf } from './screen-renderer'
import { isScheduleFilterAppliedIn } from './table-window'
import iconRoster from './icon-roster.json'
import { iconLabel } from './tooltips'
import displayWords from './display-words.json'
import imageToJsonPrompt from './image-to-grs-json-prompt.json'

const FILE_STATUS_BY_STATE = new Map(
  displayWords.fileStatus.map((entry) => [entry.state, entry]),
)

const BRANDING_LOGO = displayWords.branding.find((entry) => entry.part === 'logo')

const APP_HEADER = 'App Header'

const OPEN_DOCUMENT_ENTRY: IconId = 'IC-1'
const EXPORT_CHOOSER_ENTRY: IconId = 'IC-2'
const COMMAND_PALETTE_ENTRY: IconId = 'IC-7'
const UNDO_ENTRY: IconId = 'IC-5'
const REDO_ENTRY: IconId = 'IC-6'
const FULL_SCREEN_ENTRY: IconId = 'IC-11'
const DISPLAY_SCALE_DOWN_ENTRY: IconId = 'IC-104'
const DISPLAY_SCALE_UP_ENTRY: IconId = 'IC-105'
const DOCUMENT_SETTINGS_ENTRY: IconId = 'IC-17'
const AGENT_API_ENTRY: IconId = 'IC-20'
const DELAY_DIAGNOSTICS_ENTRY: IconId = 'IC-107'
const SEARCH_ENTRY: IconId = 'IC-117'

const NO_WORDS = ''

interface CommandState {
  readonly isEnabled: boolean
  readonly isPressed: boolean
}

const USABLE_AND_OFF: CommandState = { isEnabled: true, isPressed: false }

type ZoomEntranceEnds = NonNullable<ScreenViewReadings['zoomEntranceEnds']>

const ZOOM_END_BY_ENTRY: Readonly<Record<string, keyof ZoomEntranceEnds>> = {
  'IC-12': 'isTimeOutAtEnd',
  'IC-13': 'isTimeInAtEnd',
  'IC-14': 'isVerticalOutAtEnd',
  'IC-15': 'isVerticalInAtEnd',
}

// Spec: FR-029, IC-12, IC-13, IC-14, IC-15, ZE-1, ZE-3
/** @purity pure */
function zoomEntryStateOf(icon: IconId, readings: ScreenViewReadings): CommandState | null {
  const end = ZOOM_END_BY_ENTRY[icon]
  if (end === undefined) return null
  return { isEnabled: readings.zoomEntranceEnds?.[end] !== true, isPressed: false }
}

// Spec: IMPS-87, IMPS-88, IMPS-103
/** @purity pure */
function isShowingSettings(session: ScreenSession): boolean {
  return session.screen.currentPropertiesPanelContentState.kind === 'documentSettingsDisplayed'
}

const FILE_FLOW_ASKING_STATES: ReadonlySet<string> = new Set(['awaitingOpenChoice', 'awaitingDiscardAnswer', 'awaitingMergeMapping'])

/** @purity pure */
function isFileFlowAskingTheAuthor(session: ScreenSession): boolean {
  const flow = session.fileFlow
  return FILE_FLOW_ASKING_STATES.has(flow.currentFileOperationState.kind) || flow.currentConfirmationState.kind === 'questionAsked'
}

const FLOW_SURFACE_AWAITING_STATES: ReadonlySet<string> = new Set(['awaitingOpenChoice', 'awaitingMergeMapping'])

// Spec: FR-029, OP-8, CS-4, T-280, RS-27
/** @purity pure */
function fileEntryStateOf(icon: IconId, session: ScreenSession): CommandState | null {
  if (icon === OPEN_DOCUMENT_ENTRY) return { isEnabled: !isFileFlowAskingTheAuthor(session), isPressed: false }
  if (icon !== EXPORT_CHOOSER_ENTRY) return null
  return { isEnabled: !FLOW_SURFACE_AWAITING_STATES.has(session.fileFlow.currentFileOperationState.kind), isPressed: false }
}

// Spec: IMPS-1108, IMPS-1235
/** @purity pure */
function displayScaleStateOf(icon: IconId, settings: DocumentSettings): CommandState | null {
  const lowest = DISPLAY_SCALE_STEPS[0]
  const highest = DISPLAY_SCALE_STEPS[DISPLAY_SCALE_STEPS.length - 1]
  const end = icon === DISPLAY_SCALE_DOWN_ENTRY ? lowest : icon === DISPLAY_SCALE_UP_ENTRY ? highest : null
  const shownScale = settings.displayScaleRatio ?? settingDefaultOf<number>('displayScaleRatio')
  return end === null ? null : { isEnabled: shownScale !== end, isPressed: false }
}

// Spec: FR-029, T-109, OP-8, CS-4, EN-4, IMPS-1068
/** @purity pure */
function commandStateOf(
  icon: IconId,
  settings: DocumentSettings,
  session: ScreenSession,
  readings: ScreenViewReadings,
): CommandState {
  if (Object.prototype.hasOwnProperty.call(VISIBLE_ELEMENT_BY_ENTRY, icon)) {
    const key = VISIBLE_ELEMENT_BY_ENTRY[icon]
    if (key !== undefined) return { isEnabled: true, isPressed: isCanvasElementShown(settings, key) }
  }
  const scaleOrFileState =
    displayScaleStateOf(icon, settings) ?? fileEntryStateOf(icon, session) ?? zoomEntryStateOf(icon, readings)
  if (scaleOrFileState !== null) return scaleOrFileState
  switch (icon) {
    case COMMAND_PALETTE_ENTRY:
      return { isEnabled: true, isPressed: session.screen.currentPaletteDisplayState.kind === 'shown' }

    case UNDO_ENTRY:
      // Why: !== false, not === true, so an absent answer leaves the entry usable.
      return { isEnabled: readings.canUndo !== false, isPressed: false }

    case REDO_ENTRY:
      return { isEnabled: readings.canRedo !== false, isPressed: false }

    case FULL_SCREEN_ENTRY:
      return { isEnabled: true, isPressed: session.screen.currentFullScreenModeState.kind === 'full' }

    case DOCUMENT_SETTINGS_ENTRY:
      return { isEnabled: true, isPressed: isShowingSettings(session) }

    case AGENT_API_ENTRY:
      return { isEnabled: true, isPressed: agentApiLinkOf(session, readings) === 'linked' }

    case DELAY_DIAGNOSTICS_ENTRY:
      return { isEnabled: true, isPressed: readings.isDelayDiagnosticsReportOpen === true }

    default:
      return USABLE_AND_OFF
  }
}

// Spec: AG-12, IMPS-1068, EN-9, T-296
/** @purity pure */
function agentApiLinkOf(session: ScreenSession, readings: ScreenViewReadings): NonNullable<CommandItem['agentApiLink']> {
  if (!readings.isAgentApiEnabled) return 'off'
  return session.agentApi.currentAgentApiRelayLinkState.kind === 'admitted' ? 'linked' : 'unlinked'
}

/** @purity pure */
function commandItemFor(
  icon: IconId,
  settings: DocumentSettings,
  session: ScreenSession,
  readings: ScreenViewReadings,
): CommandItem {
  const commandState = commandStateOf(icon, settings, session, readings)
  return {
    icon,
    isEnabled: commandState.isEnabled,
    isPressed: commandState.isPressed,
    isArmed: false,
    isChosen: false,
    label: iconLabel(icon, displayLanguageOf(session)),
    ...scheduleFilterMarkOf(icon, settings),
    ...(icon === AGENT_API_ENTRY ? { agentApiLink: agentApiLinkOf(session, readings) } : {}),
  }
}

// Spec: TV-12, EN-8, IC-117, IC-107, S-635, S-636, T-372
/** @purity pure */
function scheduleFilterMarkOf(icon: IconId, settings: DocumentSettings): Pick<CommandItem, 'isScheduleFilterApplied'> {
  const isSearchFiltered = icon === SEARCH_ENTRY && isScheduleFilterAppliedIn(settings, 'searchWindow')
  const isReportFiltered = icon === DELAY_DIAGNOSTICS_ENTRY && isScheduleFilterAppliedIn(settings, 'delayDiagnosisReportWindow')
  return isSearchFiltered || isReportFiltered ? { isScheduleFilterApplied: true } : {}
}

// Spec: T-109, BR-5
/** @purity pure */
function inGroupBlocks<Row extends { readonly group: string | null }>(rows: readonly Row[]): readonly Row[] {
  // Why: a row with no group is a block of its own, so it keeps its place.
  const blocks = new Map<string | Row, Row[]>()
  for (const row of rows) {
    const key = row.group ?? row
    const block = blocks.get(key)
    if (block === undefined) blocks.set(key, [row])
    else block.push(row)
  }
  return [...blocks.values()].flat()
}

// Spec: IMPS-1231, IMPS-151
/** @purity pure */
function headerCommands(
  settings: DocumentSettings,
  session: ScreenSession,
  readings: ScreenViewReadings,
): readonly CommandItem[] {
  return inGroupBlocks(iconRoster.icons.filter((row) => row.surfaces.includes(APP_HEADER)))
    .map((row) => commandItemFor(row.specTableRowId, settings, session, readings))
}

const DIVIDER_SIDES = 2

export interface BrandingPlace {
  readonly brandingSeatPx: number
  readonly documentTitleLeftPx: number
}

// Spec: BR-2, BR-7, EP-1, FR-051, IMPS-1779
/** @purity pure */
export function brandingPlaceOf(): BrandingPlace {
  const chrome = NOT_STORED_CHROME_SCALE['S-235']
  const brandingSeatPx = NOT_STORED_DOCUMENT_TITLE_SIZES['S-490'] * NOT_STORED_DOCUMENT_TITLE_SIZES['S-462'] * chrome
  const insetsPx = (1 + DIVIDER_SIDES) * NOT_STORED_DOCUMENT_TITLE_SIZES['S-226'] * chrome
  return { brandingSeatPx, documentTitleLeftPx: insetsPx + brandingSeatPx + NOT_STORED_DOCUMENT_TITLE_SIZES['S-492'] }
}

// Spec: U-31, FR-101, FR-038
/** @purity pure */
export function appHeaderItemsFromDocument(
  schedule: ScheduleData,
  settings: DocumentSettings,
  session: ScreenSession,
  readings: ScreenViewReadings,
): AppHeaderItems {
  return {
    brandingText: BRANDING_LOGO?.text[displayLanguageOf(session)] ?? NO_WORDS,
    ...brandingPlaceOf(),
    documentTitle: schedule.project?.title ?? null,

    openedFileName: readings.openedFileName,
    fileSavedAt: readings.fileSavedAt,
    fileSavedByteLength: readings.fileSavedByteLength,
    fileNeverSavedText:
      FILE_STATUS_BY_STATE.get('neverSaved')?.text[displayLanguageOf(session)] ?? '',

    commands: headerCommands(settings, session, readings),

    language: displayLanguageOf(session),
  }
}

// Spec: IMPS-1759, BO-1, UF-71
// Why: BO-1 comes before BO-2, so no document's title, file or entry state is known; the entries and Branding alone set the row's height.
/** @purity pure */
export function startupAppHeaderItems(language: DisplayLanguage): AppHeaderItems {
  return {
    brandingText: BRANDING_LOGO?.text[language] ?? NO_WORDS,
    ...brandingPlaceOf(),
    documentTitle: null,
    openedFileName: null,
    fileSavedAt: null,
    fileSavedByteLength: null,
    fileNeverSavedText: '',
    commands: inGroupBlocks(iconRoster.icons.filter((row) => row.surfaces.includes(APP_HEADER))).map(
      (row): CommandItem => ({
        icon: row.specTableRowId,
        isEnabled: true,
        isPressed: false,
        isArmed: false,
        isChosen: false,
        label: iconLabel(row.specTableRowId, language),
      }),
    ),
    language,
  }
}

const SCALE_ECHO_BY_END = new Map(displayWords.scaleEcho.map((entry) => [entry.end, entry]))

const PERCENT_SIGN = '%'

// Spec: FR-039, SE-2, FR-038, IMPS-1244
// Why: the number and the percent sign are no words (CR-411 decision 4); only the end word
// comes from the dictionary.
/** @purity pure */
export function displayScaleMessageText(
  displayScale: number,
  end: 'max' | 'min' | null,
  language: DisplayLanguage,
): string {
  const word = end === null ? '' : (SCALE_ECHO_BY_END.get(end)?.text[language] ?? '')
  return `${displayScale}${PERCENT_SIGN}${word}`
}

const JSON_FENCE_OPEN = '```json\n'

const JSON_FENCE_CLOSE = '\n```'

// Spec: FR-068, FR-027, FR-038, IMPS-1078, IMPS-1079, IMPS-1076, IMPS-1077
/** @purity pure */
export function imageToJsonPromptText(language: DisplayLanguage, schemaVersion: string): string {
  const versionLine = `schemaVersion: ${schemaVersion}`
  const emptyDocument = JSON_FENCE_OPEN + imageToJsonPrompt.emptyDocument + JSON_FENCE_CLOSE
  return [imageToJsonPrompt[language], versionLine, emptyDocument].join('\n\n') + '\n'
}

// Spec: FR-068, IO-10, IMPS-1080
/** @purity pure */
export function imageToJsonSchemaFile(): { readonly fileName: string; readonly text: string } {
  return { fileName: imageToJsonPrompt.schemaFileName, text: imageToJsonPrompt.schema + '\n' }
}

// <generated -- do not edit by hand>
// Single source of truth:
//   docs/spec/_assets/tbl-glossary.md (table T-109)
//   docs/spec/_source/settings.json (tables T-202 and T-206)
// Rebuild: npm run gen   ||   npm run gen:check fails on drift.
// Spec: T-206
const NOT_STORED_DOCUMENT_TITLE_SIZES: {
  readonly 'S-225': number
  readonly 'S-226': number
  readonly 'S-461': number
  readonly 'S-462': number
  readonly 'S-463': number
  readonly 'S-490': number
  readonly 'S-491': number
  readonly 'S-492': number
} = {
  'S-225': 20,
  'S-226': 12,
  'S-461': 0.05,
  'S-462': 1.92,
  'S-463': 700,
  'S-490': 16.5,
  'S-491': 18,
  'S-492': 1,
}

// Spec: T-206
const NOT_STORED_CHROME_SCALE: {
  readonly 'S-235': number
} = {
  'S-235': 0.6667,
}

// Spec: T-109, FR-049
const VISIBLE_ELEMENT_BY_ENTRY: Readonly<Record<string, 'scheduleCanvasElements.isBaselineOutlineVisible' | 'scheduleCanvasElements.isPlanBarVisible' | 'scheduleCanvasElements.isActualBarVisible' | 'scheduleCanvasElements.isProgressLineVisible' | 'scheduleCanvasElements.isProgressStatusMarkVisible' | 'scheduleCanvasElements.isDateGridLinesVisible' | 'scheduleCanvasElements.isTaskGroupGridLinesVisible' | 'scheduleCanvasElements.isAssigneeLabelVisible' | 'scheduleCanvasElements.isPercentCompleteLabelVisible' | 'scheduleCanvasElements.isDependencyLineVisible' | 'scheduleCanvasElements.isPlanDatesVisible'>> = {
  'IC-4': 'scheduleCanvasElements.isBaselineOutlineVisible',
  'IC-8': 'scheduleCanvasElements.isPlanBarVisible',
  'IC-9': 'scheduleCanvasElements.isActualBarVisible',
  'IC-39': 'scheduleCanvasElements.isProgressLineVisible',
  'IC-40': 'scheduleCanvasElements.isProgressStatusMarkVisible',
  'IC-42': 'scheduleCanvasElements.isDateGridLinesVisible',
  'IC-43': 'scheduleCanvasElements.isTaskGroupGridLinesVisible',
  'IC-79': 'scheduleCanvasElements.isAssigneeLabelVisible',
  'IC-80': 'scheduleCanvasElements.isPercentCompleteLabelVisible',
  'IC-81': 'scheduleCanvasElements.isDependencyLineVisible',
  'IC-103': 'scheduleCanvasElements.isPlanDatesVisible',
}
// </generated>
