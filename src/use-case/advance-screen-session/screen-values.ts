// File: AdvanceScreenSession: ScreenValues: the screen-values region of the session and its transitions.
// @unit      UF-86   (docs/spec/05-07-design.md, table T-075)
// @component AdvanceScreenSession, layer UseCase (table T-062)
// @purity    pure
// Generated region below the carried-value types: docs/spec/_source/state-machines.json. Do not edit by hand; npm run gen.

import {
  NOT_STORED_SEARCH_PANEL_FONT_SIZES,
  type EscapeTarget,
  type RememberedActual,
} from '../../entity/document-model/screen-state/screen-state'
import type { Selection } from '../../entity/document-model/selection/selection'
import {
  TABLE_WINDOW_NAMES,
  tableWindowOf,
  type DocumentCommand,
  type SearchJumpTarget,
  type TableWindow,
  type TableWindowName,
} from '../edit-document/edit-document'
import { calendarDraftRefusalsOf, type CalendarDraft, type CalendarDraftRefusal } from './calendar-draft'
import { screenArmingAndCursorHandlersOf, SCREEN_ARMING_AND_CURSORS_PARTS, SCREEN_ARMING_AND_CURSORS_TABLE_EVENTS, type ScreenArmingAndCursorsTableEvent } from './screen-arming-and-cursors'
import { screenDisplayHandlersOf, SCREEN_DISPLAY_PARTS, SCREEN_DISPLAY_TABLE_EVENTS, type ScreenDisplayTableEvent } from './screen-display'
import { screenDraftHandlersOf, SCREEN_DRAFTS_PARTS, SCREEN_DRAFTS_TABLE_EVENTS, type ScreenDraftsTableEvent } from './screen-drafts'
import { screenSurfaceHandlersOf, SCREEN_SURFACES_PARTS, SCREEN_SURFACES_TABLE_EVENTS, type ScreenSurfacesTableEvent } from './screen-surfaces'
import { screenWindowHandlersOf, SCREEN_WINDOWS_PARTS, SCREEN_WINDOWS_TABLE_EVENTS, type ScreenWindowsTableEvent } from './screen-windows'
import { type EffectBuilders, NO_EFFECTS, regionTable, type RootBranch, type Step, stepByTable, type TablePartsFor, unchanged } from '../step-by-table/step-by-table'
import { textEntrySurfaceHandlersOf, type TextEntrySurfaceTools } from './text-entry-surfaces'

export interface PropertiesSubject {
  readonly selection: Selection
  readonly taskGroupIds: readonly string[]
}

export type ArmKind = ArmModeArmedState['kind']

// Spec: FR-016, T-280
/** @purity pure */
export function armedOf(armMode: ArmModeState): ArmModeArmedState | null {
  return armMode.kind === 'armed' ? armMode.child : null
}

type DisplayLanguage = 'ja' | 'en'

type ScaleEnd = 'max' | 'min' | null

export type BaseChangeWay = 'keepGlobalTime' | 'keepLocalTime'

type ThemePreference = 'light' | 'dark'

type GuideCursorMode = 'none' | 'crosshair' | 'single-vertical'

type GuideCursor = Exclude<GuideCursorMode, 'none'>

interface DualCursorDates {
  readonly cursorADate: string
  readonly cursorBDate: string
}

interface LandedLink {
  readonly predecessorUid: number
  readonly successorUid: number
}

type LandedBy = 'continuationMark' | 'jump'

export type SearchTable = 'tasks' | 'commentBoxes'

export type SearchColumn = string

export interface SearchFilters {
  readonly open: SearchColumn | null
}

export { tableWindowOf, tableWindowOf as tableViewOf }
export type { TableWindow }
export type TableView = TableWindow

export type TableVisibility = TableWindow

export type VisibilityTable = TableWindowName

export const NO_ROW_CHECKED: TableVisibility = {}

export const VISIBILITY_TABLES: readonly VisibilityTable[] = TABLE_WINDOW_NAMES

export interface SearchPanelSession {
  readonly word: string
  readonly table: SearchTable
  readonly filters: SearchFilters
  readonly at: { readonly x: number; readonly y: number } | null
  readonly size: { readonly width: number; readonly height: number } | null
  readonly textSizeStep: number
  readonly columnWidths: Readonly<Record<SearchColumn, number>>
}

export type SearchPanelTextSizeRow = keyof typeof NOT_STORED_SEARCH_PANEL_FONT_SIZES

// Why: a step is a row's place in table T-333, so the rows are read in the table's order.
export const SEARCH_PANEL_TEXT_SIZE_ROWS = Object.keys(
  NOT_STORED_SEARCH_PANEL_FONT_SIZES,
) as readonly SearchPanelTextSizeRow[]

const DEFAULT_TEXT_SIZE_ROW: SearchPanelTextSizeRow = 'S-430'

export const emptySearchPanelSession: SearchPanelSession = {
  word: '',
  table: 'tasks',
  filters: { open: null },
  at: null,
  size: null,
  textSizeStep: SEARCH_PANEL_TEXT_SIZE_ROWS.indexOf(DEFAULT_TEXT_SIZE_ROW),
  columnWidths: {},
}

export interface ScreenValuesStateCarried {
  readonly screenLanguage: DisplayLanguage | null
  readonly helpLanguage: DisplayLanguage | null
  readonly rememberedActuals: Readonly<Record<number, RememberedActual>>
  readonly themePreference: ThemePreference
  readonly guideCursorMode: GuideCursorMode
  readonly dualCursor: DualCursorDates
  // Why: null until the shell seats S-171 at startup, as it seats the language; the value is generated there.
  readonly propertyPanelWidth: number | null
  readonly shapeKind: string
  readonly glyph: string
  readonly surfaceName: string
  readonly subject: PropertiesSubject
  readonly percent: number
  readonly end: ScaleEnd
  readonly landedLink: LandedLink | null
  readonly landedBy: LandedBy
  readonly landedTarget: SearchJumpTarget
  readonly landedRelatedTasks: readonly number[]
  readonly chosenRegion: string
  readonly shiftMinutes: number
  readonly newStartDate: string
  readonly calendarDraft: CalendarDraft
}

export interface ScreenValuesEventCarried {
  readonly isFullScreen: boolean
  readonly surfaceName: string
  readonly target: 'surface' | 'panel' | 'helpModal'
  readonly rung: EscapeTarget
  readonly armKind: ArmKind
  readonly shapeKind: string | null
  readonly glyph: string | null
  readonly isProceeding: boolean
  readonly subject: PropertiesSubject
  readonly hasSurfaceOrConfirmation: boolean
  readonly hasUnsettledEntry: boolean
  readonly isAgentApiEnabled: boolean
  readonly date: string
  readonly hasDaysToPlace: boolean
  readonly guideCursor: GuideCursor
  readonly percent: number
  readonly end: ScaleEnd
  readonly screenLanguage: DisplayLanguage
  readonly helpLanguage: DisplayLanguage
  readonly themePreference: ThemePreference
  readonly propertyPanelWidth: number
  readonly taskUid: number
  readonly rememberedActual: RememberedActual | null
  readonly writes: readonly DocumentCommand[]
  readonly landedLink: LandedLink
  readonly landedTarget: SearchJumpTarget
  readonly landedRelatedTasks: readonly number[]
  readonly isOpenAccepted: boolean
  readonly chosenRegion: string
  readonly isOtherThanShownBase: boolean
  readonly chosenWay: BaseChangeWay
  readonly shiftMinutes: number
  readonly newStartDate: string
  readonly calendarDraft: CalendarDraft
}

type NoPayload = Readonly<Record<never, never>>

type Carried = Pick<ScreenValuesEventCarried, 'writes'>

interface ScreenValuesEffectPayloads {
  readonly askBrowserForFullScreen: NoPayload
  readonly tellFlowSurfaceClosed: { readonly surfaceName: string }
  readonly matchWatermarkUnlock: NoPayload
  readonly checkRelayAddress: NoPayload
  readonly raiseNotice: { readonly reason: 'RS-41' | 'RS-27' | 'RS-99' }
  readonly clearSelection: NoPayload
  readonly storePlacedDualCursorClearingGuide: { readonly date: string }
  readonly storeFixedCursorADate: { readonly date: string }
  readonly storeFixedCursorBDate: { readonly date: string }
  readonly storeClearedDualCursor: NoPayload
  readonly storeGuideCursorMode: { readonly guideCursorMode: GuideCursorMode }
  readonly storeThemePreference: { readonly themePreference: ThemePreference }
  readonly storePropertyPanelWidth: { readonly propertyPanelWidth: number }
  readonly startScaleMessageTimer: NoPayload
  readonly restartScaleMessageTimer: NoPayload
  readonly storeScreenLanguage: { readonly screenLanguage: DisplayLanguage }
  readonly writeHelpLanguage: { readonly helpLanguage: DisplayLanguage }
  readonly seedHelpLanguage: NoPayload
  readonly focusSearchWord: NoPayload
  readonly writeProgressStep: { readonly taskUid: number } & Carried
  readonly issueBaseChangeCommand: Pick<ScreenValuesStateCarried, 'chosenRegion'> & Pick<ScreenValuesEventCarried, 'chosenWay'>
  readonly raiseTimeShiftQuestion: Pick<ScreenValuesStateCarried, 'shiftMinutes'>
  readonly raiseWholeScheduleShiftQuestion: Pick<ScreenValuesStateCarried, 'newStartDate'>
  readonly issueCalendarCommand: Pick<ScreenValuesStateCarried, 'calendarDraft'>
  readonly letDelayDiagnosisReportScheduleFilterGo: NoPayload
  readonly letResourceListScheduleFilterGo: NoPayload
}

export type ScreenValuesEffect = {
  readonly [N in ScreenValuesEffectName]: { readonly type: N } & ScreenValuesEffectPayloads[N]
}[ScreenValuesEffectName]

// <generated -- do not edit by hand>
// From docs/spec/_source/state-machines.json, region screen (table T-280).
// Rebuild: npm run gen (tools/generate_state_machine_types.py).

export type ScreenValuesKey =
  | 'screen'
  | 'armModeStateMachine.notArmed'
  | 'armModeStateMachine.armed'
  | 'armModeStateMachine.armed.taskShapeArmed'
  | 'armModeStateMachine.armed.milestoneShapeArmed'
  | 'armModeStateMachine.armed.dependencyArmed'
  | 'armModeStateMachine.armed.commentBoxArmed'
  | 'armModeStateMachine.armed.highlightBoxArmed'
  | 'armModeStateMachine.armed.parentTaskArmed'
  | 'paletteDisplayStateMachine.shown'
  | 'paletteDisplayStateMachine.shown.expanded'
  | 'paletteDisplayStateMachine.shown.minimized'
  | 'paletteDisplayStateMachine.hidden'
  | 'milestoneListDisplayStateMachine.closed'
  | 'milestoneListDisplayStateMachine.open'
  | 'fullScreenModeStateMachine.normal'
  | 'fullScreenModeStateMachine.full'
  | 'openSurfaceStateMachine.closed'
  | 'openSurfaceStateMachine.open'
  | 'watermarkDisplayStateMachine.shown'
  | 'watermarkDisplayStateMachine.hidden'
  | 'propertiesPanelContentStateMachine.hidden'
  | 'propertiesPanelContentStateMachine.selectionDisplayed'
  | 'propertiesPanelContentStateMachine.documentSettingsDisplayed'
  | 'dualCursorModeStateMachine.off'
  | 'dualCursorModeStateMachine.on'
  | 'dualCursorModeStateMachine.on.placingCursorA'
  | 'dualCursorModeStateMachine.on.placingCursorB'
  | 'scaleMessageDisplayStateMachine.hidden'
  | 'scaleMessageDisplayStateMachine.shown'
  | 'tooltipDisplayStateMachine.allowed'
  | 'tooltipDisplayStateMachine.dismissed'
  | 'searchPanelDisplayStateMachine.hidden'
  | 'searchPanelDisplayStateMachine.shown'
  | 'searchPanelDisplayStateMachine.shown.normal'
  | 'searchPanelDisplayStateMachine.shown.minimized'
  | 'searchPanelDisplayStateMachine.shown.maximized'
  | 'helpDisplayStateMachine.hidden'
  | 'helpDisplayStateMachine.shown'
  | 'helpDisplayStateMachine.shown.normal'
  | 'helpDisplayStateMachine.shown.minimized'
  | 'helpDisplayStateMachine.shown.maximized'
  | 'landingMarkDisplayStateMachine.hidden'
  | 'landingMarkDisplayStateMachine.shown'
  | 'dropCueDisplayStateMachine.hidden'
  | 'dropCueDisplayStateMachine.shown'
  | 'baseTimeZoneDraftStateMachine.untouched'
  | 'baseTimeZoneDraftStateMachine.drafted'
  | 'timeShiftDraftStateMachine.empty'
  | 'timeShiftDraftStateMachine.amountHeld'
  | 'wholeScheduleShiftDraftStateMachine.empty'
  | 'wholeScheduleShiftDraftStateMachine.dateHeld'
  | 'calendarDraftStateMachine.untouched'
  | 'calendarDraftStateMachine.drafted'
  | 'delayDiagnosisDisplayStateMachine.hidden'
  | 'delayDiagnosisDisplayStateMachine.shown'
  | 'delayDiagnosisReportWindowDisplayStateMachine.hidden'
  | 'delayDiagnosisReportWindowDisplayStateMachine.shown'
  | 'delayDiagnosisReportWindowDisplayStateMachine.shown.normal'
  | 'delayDiagnosisReportWindowDisplayStateMachine.shown.minimized'
  | 'delayDiagnosisReportWindowDisplayStateMachine.shown.maximized'
  | 'resourceListWindowDisplayStateMachine.hidden'
  | 'resourceListWindowDisplayStateMachine.shown'
  | 'resourceListWindowDisplayStateMachine.shown.normal'
  | 'resourceListWindowDisplayStateMachine.shown.minimized'
  | 'resourceListWindowDisplayStateMachine.shown.maximized'
  | 'holidaySettingsWindowDisplayStateMachine.hidden'
  | 'holidaySettingsWindowDisplayStateMachine.shown'
  | 'holidaySettingsWindowDisplayStateMachine.shown.normal'
  | 'holidaySettingsWindowDisplayStateMachine.shown.minimized'
  | 'holidaySettingsWindowDisplayStateMachine.shown.maximized'
  | 'parentTaskLinksDisplayStateMachine.hidden'
  | 'parentTaskLinksDisplayStateMachine.shown'

export type ArmModeArmedState =
  | { readonly kind: 'taskShapeArmed'; readonly shapeKind: ScreenValuesStateCarried['shapeKind'] }
  | { readonly kind: 'milestoneShapeArmed'; readonly glyph: ScreenValuesStateCarried['glyph'] }
  | { readonly kind: 'dependencyArmed' }
  | { readonly kind: 'commentBoxArmed' }
  | { readonly kind: 'highlightBoxArmed' }
  | { readonly kind: 'parentTaskArmed' }

export type PaletteDisplayShownState =
  | { readonly kind: 'expanded' }
  | { readonly kind: 'minimized' }

export type DualCursorModeOnState =
  | { readonly kind: 'placingCursorA' }
  | { readonly kind: 'placingCursorB' }

export type SearchPanelDisplayShownState =
  | { readonly kind: 'normal' }
  | { readonly kind: 'minimized' }
  | { readonly kind: 'maximized' }

export type HelpDisplayShownState =
  | { readonly kind: 'normal' }
  | { readonly kind: 'minimized' }
  | { readonly kind: 'maximized' }

export type DelayDiagnosisReportWindowDisplayShownState =
  | { readonly kind: 'normal' }
  | { readonly kind: 'minimized' }
  | { readonly kind: 'maximized' }

export type ResourceListWindowDisplayShownState =
  | { readonly kind: 'normal' }
  | { readonly kind: 'minimized' }
  | { readonly kind: 'maximized' }

export type HolidaySettingsWindowDisplayShownState =
  | { readonly kind: 'normal' }
  | { readonly kind: 'minimized' }
  | { readonly kind: 'maximized' }

export type ArmModeState =
  | { readonly kind: 'notArmed' }
  | { readonly kind: 'armed'; readonly child: ArmModeArmedState }

export type PaletteDisplayState =
  | { readonly kind: 'shown'; readonly child: PaletteDisplayShownState }
  | { readonly kind: 'hidden' }

export type MilestoneListDisplayState =
  | { readonly kind: 'closed' }
  | { readonly kind: 'open' }

export type FullScreenModeState =
  | { readonly kind: 'normal' }
  | { readonly kind: 'full' }

export type OpenSurfaceState =
  | { readonly kind: 'closed' }
  | { readonly kind: 'open'; readonly surfaceName: ScreenValuesStateCarried['surfaceName'] }

export type WatermarkDisplayState =
  | { readonly kind: 'shown' }
  | { readonly kind: 'hidden' }

export type PropertiesPanelContentState =
  | { readonly kind: 'hidden' }
  | { readonly kind: 'selectionDisplayed'; readonly subject: ScreenValuesStateCarried['subject'] }
  | { readonly kind: 'documentSettingsDisplayed' }

export type DualCursorModeState =
  | { readonly kind: 'off' }
  | { readonly kind: 'on'; readonly dualCursor: ScreenValuesStateCarried['dualCursor']; readonly child: DualCursorModeOnState }

export type ScaleMessageDisplayState =
  | { readonly kind: 'hidden' }
  | { readonly kind: 'shown'; readonly percent: ScreenValuesStateCarried['percent']; readonly end: ScreenValuesStateCarried['end'] }

export type TooltipDisplayState =
  | { readonly kind: 'allowed' }
  | { readonly kind: 'dismissed' }

export type SearchPanelDisplayState =
  | { readonly kind: 'hidden' }
  | { readonly kind: 'shown'; readonly child: SearchPanelDisplayShownState }

export type HelpDisplayState =
  | { readonly kind: 'hidden' }
  | { readonly kind: 'shown'; readonly child: HelpDisplayShownState }

export type LandingMarkDisplayState =
  | { readonly kind: 'hidden' }
  | { readonly kind: 'shown'; readonly landedBy: ScreenValuesStateCarried['landedBy']; readonly landedLink: ScreenValuesStateCarried['landedLink']; readonly landedTarget: ScreenValuesStateCarried['landedTarget']; readonly landedRelatedTasks: ScreenValuesStateCarried['landedRelatedTasks'] }

export type DropCueDisplayState =
  | { readonly kind: 'hidden' }
  | { readonly kind: 'shown' }

export type BaseTimeZoneDraftState =
  | { readonly kind: 'untouched' }
  | { readonly kind: 'drafted'; readonly chosenRegion: ScreenValuesStateCarried['chosenRegion'] }

export type TimeShiftDraftState =
  | { readonly kind: 'empty' }
  | { readonly kind: 'amountHeld'; readonly shiftMinutes: ScreenValuesStateCarried['shiftMinutes'] }

export type WholeScheduleShiftDraftState =
  | { readonly kind: 'empty' }
  | { readonly kind: 'dateHeld'; readonly newStartDate: ScreenValuesStateCarried['newStartDate'] }

export type CalendarDraftState =
  | { readonly kind: 'untouched' }
  | { readonly kind: 'drafted'; readonly calendarDraft: ScreenValuesStateCarried['calendarDraft'] }

export type DelayDiagnosisDisplayState =
  | { readonly kind: 'hidden' }
  | { readonly kind: 'shown' }

export type DelayDiagnosisReportWindowDisplayState =
  | { readonly kind: 'hidden' }
  | { readonly kind: 'shown'; readonly child: DelayDiagnosisReportWindowDisplayShownState }

export type ResourceListWindowDisplayState =
  | { readonly kind: 'hidden' }
  | { readonly kind: 'shown'; readonly child: ResourceListWindowDisplayShownState }

export type HolidaySettingsWindowDisplayState =
  | { readonly kind: 'hidden' }
  | { readonly kind: 'shown'; readonly child: HolidaySettingsWindowDisplayShownState }

export type ParentTaskLinksDisplayState =
  | { readonly kind: 'hidden' }
  | { readonly kind: 'shown' }

export interface ScreenValues {
  readonly screenLanguage: ScreenValuesStateCarried['screenLanguage']
  readonly helpLanguage: ScreenValuesStateCarried['helpLanguage']
  readonly rememberedActuals: ScreenValuesStateCarried['rememberedActuals']
  readonly themePreference: ScreenValuesStateCarried['themePreference']
  readonly guideCursorMode: ScreenValuesStateCarried['guideCursorMode']
  readonly propertyPanelWidth: ScreenValuesStateCarried['propertyPanelWidth']
  readonly currentArmModeState: ArmModeState
  readonly currentPaletteDisplayState: PaletteDisplayState
  readonly currentMilestoneListDisplayState: MilestoneListDisplayState
  readonly currentFullScreenModeState: FullScreenModeState
  readonly currentOpenSurfaceState: OpenSurfaceState
  readonly currentWatermarkDisplayState: WatermarkDisplayState
  readonly currentPropertiesPanelContentState: PropertiesPanelContentState
  readonly currentDualCursorModeState: DualCursorModeState
  readonly currentScaleMessageDisplayState: ScaleMessageDisplayState
  readonly currentTooltipDisplayState: TooltipDisplayState
  readonly currentSearchPanelDisplayState: SearchPanelDisplayState
  readonly currentHelpDisplayState: HelpDisplayState
  readonly currentLandingMarkDisplayState: LandingMarkDisplayState
  readonly currentDropCueDisplayState: DropCueDisplayState
  readonly currentBaseTimeZoneDraftState: BaseTimeZoneDraftState
  readonly currentTimeShiftDraftState: TimeShiftDraftState
  readonly currentWholeScheduleShiftDraftState: WholeScheduleShiftDraftState
  readonly currentCalendarDraftState: CalendarDraftState
  readonly currentDelayDiagnosisDisplayState: DelayDiagnosisDisplayState
  readonly currentDelayDiagnosisReportWindowDisplayState: DelayDiagnosisReportWindowDisplayState
  readonly currentResourceListWindowDisplayState: ResourceListWindowDisplayState
  readonly currentHolidaySettingsWindowDisplayState: HolidaySettingsWindowDisplayState
  readonly currentParentTaskLinksDisplayState: ParentTaskLinksDisplayState
}

export type ScreenValuesAxes = Omit<ScreenValues, 'screenLanguage' | 'helpLanguage' | 'rememberedActuals' | 'themePreference' | 'guideCursorMode' | 'propertyPanelWidth'>

export type ScreenValuesEvent =
  | { readonly type: 'paletteToggled' }
  | { readonly type: 'paletteMinimizeToggled' }
  | { readonly type: 'milestoneListToggled' }
  | { readonly type: 'fullScreenEntryPressed' }
  | { readonly type: 'fullScreenChanged'; readonly isFullScreen: ScreenValuesEventCarried['isFullScreen'] }
  | { readonly type: 'surfaceEntryPressed'; readonly surfaceName: ScreenValuesEventCarried['surfaceName'] }
  | { readonly type: 'surfaceRaisedByFlow'; readonly surfaceName: ScreenValuesEventCarried['surfaceName'] }
  | { readonly type: 'flowSurfaceAnswered'; readonly surfaceName: ScreenValuesEventCarried['surfaceName'] }
  | { readonly type: 'surfaceCloseAsked'; readonly target: ScreenValuesEventCarried['target'] }
  | { readonly type: 'escapePressed'; readonly rung: ScreenValuesEventCarried['rung'] }
  | { readonly type: 'armEntryPressed'; readonly armKind: ScreenValuesEventCarried['armKind']; readonly shapeKind: ScreenValuesEventCarried['shapeKind']; readonly glyph: ScreenValuesEventCarried['glyph'] }
  | { readonly type: 'watermarkEntryPressed' }
  | { readonly type: 'watermarkUnlockAnswered'; readonly isProceeding: ScreenValuesEventCarried['isProceeding'] }
  | { readonly type: 'watermarkUnlockMatched' }
  | { readonly type: 'watermarkUnlockMismatched' }
  | { readonly type: 'relayConnectionAsked' }
  | { readonly type: 'relayConnectionAnswered'; readonly isProceeding: ScreenValuesEventCarried['isProceeding'] }
  | { readonly type: 'relayAddressMatched' }
  | { readonly type: 'relayAddressMismatched' }
  | { readonly type: 'relayConnectionWithdrawn' }
  | { readonly type: 'settingsEntryPressed' }
  | { readonly type: 'propertiesOfChoiceAsked'; readonly subject: ScreenValuesEventCarried['subject'] }
  | { readonly type: 'selectionMoved'; readonly subject: ScreenValuesEventCarried['subject'] }
  | { readonly type: 'documentSettingsLeft' }
  | { readonly type: 'createdNameSettled' }
  | { readonly type: 'settleKeyPressed'; readonly hasSurfaceOrConfirmation: ScreenValuesEventCarried['hasSurfaceOrConfirmation']; readonly hasUnsettledEntry: ScreenValuesEventCarried['hasUnsettledEntry'] }
  | { readonly type: 'dualCursorEntryPressed'; readonly date: ScreenValuesEventCarried['date']; readonly hasDaysToPlace: ScreenValuesEventCarried['hasDaysToPlace'] }
  | { readonly type: 'guideCursorEntryPressed'; readonly guideCursor: ScreenValuesEventCarried['guideCursor'] }
  | { readonly type: 'dualCursorPlaced'; readonly date: ScreenValuesEventCarried['date'] }
  | { readonly type: 'displayScaleStepped'; readonly percent: ScreenValuesEventCarried['percent']; readonly end: ScreenValuesEventCarried['end'] }
  | { readonly type: 'verticalZoomEndReached'; readonly percent: ScreenValuesEventCarried['percent']; readonly end: ScreenValuesEventCarried['end'] }
  | { readonly type: 'scaleMessageTimeElapsed' }
  | { readonly type: 'screenLanguageChosen'; readonly screenLanguage: ScreenValuesEventCarried['screenLanguage'] }
  | { readonly type: 'helpLanguageChosen'; readonly helpLanguage: ScreenValuesEventCarried['helpLanguage'] }
  | { readonly type: 'themePreferenceChosen'; readonly themePreference: ScreenValuesEventCarried['themePreference'] }
  | { readonly type: 'propertyPanelWidthSettled'; readonly propertyPanelWidth: ScreenValuesEventCarried['propertyPanelWidth'] }
  | { readonly type: 'progressMarkerPressed'; readonly taskUid: ScreenValuesEventCarried['taskUid']; readonly rememberedActual: ScreenValuesEventCarried['rememberedActual']; readonly writes: ScreenValuesEventCarried['writes'] }
  | { readonly type: 'hintTargetChanged' }
  | { readonly type: 'searchEntryPressed' }
  | { readonly type: 'searchPanelMinimizeToggled' }
  | { readonly type: 'searchPanelMaximizeToggled' }
  | { readonly type: 'searchPanelClosePressed' }
  | { readonly type: 'searchHitJumped' }
  | { readonly type: 'helpEntryPressed' }
  | { readonly type: 'helpMinimizeToggled' }
  | { readonly type: 'helpMaximizeToggled' }
  | { readonly type: 'continuationMarkClicked'; readonly landedLink: ScreenValuesEventCarried['landedLink']; readonly landedTarget: ScreenValuesEventCarried['landedTarget'] }
  | { readonly type: 'landingMarkClearAsked' }
  | { readonly type: 'searchJumpLanded'; readonly landedTarget: ScreenValuesEventCarried['landedTarget']; readonly landedRelatedTasks: ScreenValuesEventCarried['landedRelatedTasks'] }
  | { readonly type: 'fileDragEntered'; readonly isOpenAccepted: ScreenValuesEventCarried['isOpenAccepted'] }
  | { readonly type: 'fileDragLeft' }
  | { readonly type: 'baseTimeZoneChosen'; readonly chosenRegion: ScreenValuesEventCarried['chosenRegion']; readonly isOtherThanShownBase: ScreenValuesEventCarried['isOtherThanShownBase'] }
  | { readonly type: 'baseChangeEntryPressed'; readonly chosenWay: ScreenValuesEventCarried['chosenWay'] }
  | { readonly type: 'baseChangeCancelPressed' }
  | { readonly type: 'timeShiftAmountSettled'; readonly shiftMinutes: ScreenValuesEventCarried['shiftMinutes'] }
  | { readonly type: 'timeShiftEntryPressed' }
  | { readonly type: 'timeShiftLanded' }
  | { readonly type: 'wholeScheduleShiftDateSettled'; readonly newStartDate: ScreenValuesEventCarried['newStartDate'] }
  | { readonly type: 'wholeScheduleShiftEntryPressed' }
  | { readonly type: 'wholeScheduleShiftLanded' }
  | { readonly type: 'calendarDraftEdited'; readonly calendarDraft: ScreenValuesEventCarried['calendarDraft'] }
  | { readonly type: 'calendarApplyEntryPressed' }
  | { readonly type: 'holidaySettingsWindowClosed' }
  | { readonly type: 'documentReplacedByOpenOrNew' }
  | { readonly type: 'delayDiagnosisRunAsked' }
  | { readonly type: 'delayDiagnosisEnded' }
  | { readonly type: 'delayDiagnosisReportWindowOpened' }
  | { readonly type: 'delayDiagnosisReportWindowMinimizeToggled' }
  | { readonly type: 'delayDiagnosisReportWindowMaximizeToggled' }
  | { readonly type: 'delayDiagnosisReportWindowClosed' }
  | { readonly type: 'resourceListWindowOpened' }
  | { readonly type: 'resourceListWindowMinimizeToggled' }
  | { readonly type: 'resourceListWindowMaximizeToggled' }
  | { readonly type: 'resourceListWindowClosed' }
  | { readonly type: 'holidaySettingsWindowOpened' }
  | { readonly type: 'holidaySettingsWindowMinimizeToggled' }
  | { readonly type: 'holidaySettingsWindowMaximizeToggled' }
  | { readonly type: 'parentTaskLinksToggled' }

export type ScreenValuesEffectName =
  | 'storeScreenLanguage'
  | 'writeHelpLanguage'
  | 'writeProgressStep'
  | 'storeThemePreference'
  | 'storeGuideCursorMode'
  | 'storePropertyPanelWidth'
  | 'askBrowserForFullScreen'
  | 'tellFlowSurfaceClosed'
  | 'raiseNotice'
  | 'matchWatermarkUnlock'
  | 'checkRelayAddress'
  | 'clearSelection'
  | 'storeClearedDualCursor'
  | 'storePlacedDualCursorClearingGuide'
  | 'storeFixedCursorADate'
  | 'storeFixedCursorBDate'
  | 'startScaleMessageTimer'
  | 'restartScaleMessageTimer'
  | 'focusSearchWord'
  | 'seedHelpLanguage'
  | 'issueBaseChangeCommand'
  | 'raiseTimeShiftQuestion'
  | 'raiseWholeScheduleShiftQuestion'
  | 'issueCalendarCommand'
  | 'letDelayDiagnosisReportScheduleFilterGo'
  | 'letResourceListScheduleFilterGo'

export type ScreenValuesGuardName =
  | 'hasCalendarDraftRefusal'
  | 'hasChoice'
  | 'hasDaysToPlace'
  | 'hasSurfaceOrConfirmation'
  | 'hasUnsettledEntry'
  | 'isAnotherSurface'
  | 'isFlowAwaitingAnswer'
  | 'isFullScreen'
  | 'isHelpTarget'
  | 'isNewStartDateEmpty'
  | 'isOpenAccepted'
  | 'isOtherThanShownBase'
  | 'isPanelTarget'
  | 'isProceeding'
  | 'isRungArmed'
  | 'isRungDelayDiagnosisReport'
  | 'isRungDualCursor'
  | 'isRungHelp'
  | 'isRungPropertiesPanel'
  | 'isRungResourceList'
  | 'isRungSearchPanel'
  | 'isRungSurface'
  | 'isRungTooltip'
  | 'isSameArm'
  | 'isShiftZero'
  | 'isSurfaceTarget'
  | 'isWatermarkUnlockSurface'
  | 'isRelayConnectionSurface'

const SCREEN_VALUES_INITIAL_CHILDREN: {
  readonly 'paletteDisplayStateMachine.shown': PaletteDisplayShownState
  readonly 'dualCursorModeStateMachine.on': DualCursorModeOnState
  readonly 'searchPanelDisplayStateMachine.shown': SearchPanelDisplayShownState
  readonly 'helpDisplayStateMachine.shown': HelpDisplayShownState
  readonly 'delayDiagnosisReportWindowDisplayStateMachine.shown': DelayDiagnosisReportWindowDisplayShownState
  readonly 'resourceListWindowDisplayStateMachine.shown': ResourceListWindowDisplayShownState
  readonly 'holidaySettingsWindowDisplayStateMachine.shown': HolidaySettingsWindowDisplayShownState
} = {
  'paletteDisplayStateMachine.shown': { kind: 'expanded' },
  'dualCursorModeStateMachine.on': { kind: 'placingCursorA' },
  'searchPanelDisplayStateMachine.shown': { kind: 'normal' },
  'helpDisplayStateMachine.shown': { kind: 'normal' },
  'delayDiagnosisReportWindowDisplayStateMachine.shown': { kind: 'normal' },
  'resourceListWindowDisplayStateMachine.shown': { kind: 'normal' },
  'holidaySettingsWindowDisplayStateMachine.shown': { kind: 'normal' },
}

const armModeStateMachine: { readonly initial: ArmModeState } = {
  initial: { kind: 'notArmed' },
}

const paletteDisplayStateMachine: { readonly initial: PaletteDisplayState } = {
  initial: { kind: 'shown', child: SCREEN_VALUES_INITIAL_CHILDREN['paletteDisplayStateMachine.shown'] },
}

const milestoneListDisplayStateMachine: { readonly initial: MilestoneListDisplayState } = {
  initial: { kind: 'closed' },
}

const fullScreenModeStateMachine: { readonly initial: FullScreenModeState } = {
  initial: { kind: 'normal' },
}

const openSurfaceStateMachine: { readonly initial: OpenSurfaceState } = {
  initial: { kind: 'closed' },
}

const watermarkDisplayStateMachine: { readonly initial: WatermarkDisplayState } = {
  initial: { kind: 'shown' },
}

const propertiesPanelContentStateMachine: { readonly initial: PropertiesPanelContentState } = {
  initial: { kind: 'hidden' },
}

const dualCursorModeStateMachine: { readonly initial: DualCursorModeState } = {
  initial: { kind: 'off' },
}

const scaleMessageDisplayStateMachine: { readonly initial: ScaleMessageDisplayState } = {
  initial: { kind: 'hidden' },
}

const tooltipDisplayStateMachine: { readonly initial: TooltipDisplayState } = {
  initial: { kind: 'allowed' },
}

const searchPanelDisplayStateMachine: { readonly initial: SearchPanelDisplayState } = {
  initial: { kind: 'hidden' },
}

const helpDisplayStateMachine: { readonly initial: HelpDisplayState } = {
  initial: { kind: 'hidden' },
}

const landingMarkDisplayStateMachine: { readonly initial: LandingMarkDisplayState } = {
  initial: { kind: 'hidden' },
}

const dropCueDisplayStateMachine: { readonly initial: DropCueDisplayState } = {
  initial: { kind: 'hidden' },
}

const baseTimeZoneDraftStateMachine: { readonly initial: BaseTimeZoneDraftState } = {
  initial: { kind: 'untouched' },
}

const timeShiftDraftStateMachine: { readonly initial: TimeShiftDraftState } = {
  initial: { kind: 'empty' },
}

const wholeScheduleShiftDraftStateMachine: { readonly initial: WholeScheduleShiftDraftState } = {
  initial: { kind: 'empty' },
}

const calendarDraftStateMachine: { readonly initial: CalendarDraftState } = {
  initial: { kind: 'untouched' },
}

const delayDiagnosisDisplayStateMachine: { readonly initial: DelayDiagnosisDisplayState } = {
  initial: { kind: 'hidden' },
}

const delayDiagnosisReportWindowDisplayStateMachine: { readonly initial: DelayDiagnosisReportWindowDisplayState } = {
  initial: { kind: 'hidden' },
}

const resourceListWindowDisplayStateMachine: { readonly initial: ResourceListWindowDisplayState } = {
  initial: { kind: 'hidden' },
}

const holidaySettingsWindowDisplayStateMachine: { readonly initial: HolidaySettingsWindowDisplayState } = {
  initial: { kind: 'hidden' },
}

const parentTaskLinksDisplayStateMachine: { readonly initial: ParentTaskLinksDisplayState } = {
  initial: { kind: 'hidden' },
}

const SCREEN_VALUES_INITIAL_AXES: ScreenValuesAxes = {
  currentArmModeState: armModeStateMachine.initial,
  currentPaletteDisplayState: paletteDisplayStateMachine.initial,
  currentMilestoneListDisplayState: milestoneListDisplayStateMachine.initial,
  currentFullScreenModeState: fullScreenModeStateMachine.initial,
  currentOpenSurfaceState: openSurfaceStateMachine.initial,
  currentWatermarkDisplayState: watermarkDisplayStateMachine.initial,
  currentPropertiesPanelContentState: propertiesPanelContentStateMachine.initial,
  currentDualCursorModeState: dualCursorModeStateMachine.initial,
  currentScaleMessageDisplayState: scaleMessageDisplayStateMachine.initial,
  currentTooltipDisplayState: tooltipDisplayStateMachine.initial,
  currentSearchPanelDisplayState: searchPanelDisplayStateMachine.initial,
  currentHelpDisplayState: helpDisplayStateMachine.initial,
  currentLandingMarkDisplayState: landingMarkDisplayStateMachine.initial,
  currentDropCueDisplayState: dropCueDisplayStateMachine.initial,
  currentBaseTimeZoneDraftState: baseTimeZoneDraftStateMachine.initial,
  currentTimeShiftDraftState: timeShiftDraftStateMachine.initial,
  currentWholeScheduleShiftDraftState: wholeScheduleShiftDraftStateMachine.initial,
  currentCalendarDraftState: calendarDraftStateMachine.initial,
  currentDelayDiagnosisDisplayState: delayDiagnosisDisplayStateMachine.initial,
  currentDelayDiagnosisReportWindowDisplayState: delayDiagnosisReportWindowDisplayStateMachine.initial,
  currentResourceListWindowDisplayState: resourceListWindowDisplayStateMachine.initial,
  currentHolidaySettingsWindowDisplayState: holidaySettingsWindowDisplayStateMachine.initial,
  currentParentTaskLinksDisplayState: parentTaskLinksDisplayStateMachine.initial,
}

const SCREEN_VALUES_GUARDS = {
  hasCalendarDraftRefusal: (values: ScreenValues): boolean => {
    const calendarDraftCalendarDraft =
      values.currentCalendarDraftState.kind === 'drafted' ? values.currentCalendarDraftState.calendarDraft
      : null
    return (calendarDraftRefusals(calendarDraftCalendarDraft)?.length ?? NaN) > 0
  },
  hasChoice: (event: Extract<ScreenValuesEvent, { readonly type: 'selectionMoved' }>): boolean =>
    (event.subject?.selection?.items?.length ?? NaN) > 0
      || (event.subject?.taskGroupIds?.length ?? NaN) > 0,
  hasDaysToPlace: (event: Extract<ScreenValuesEvent, { readonly type: 'dualCursorEntryPressed' }>): boolean =>
    event.hasDaysToPlace,
  hasSurfaceOrConfirmation: (event: Extract<ScreenValuesEvent, { readonly type: 'settleKeyPressed' }>): boolean =>
    event.hasSurfaceOrConfirmation,
  hasUnsettledEntry: (event: Extract<ScreenValuesEvent, { readonly type: 'settleKeyPressed' }>): boolean =>
    event.hasUnsettledEntry,
  isAnotherSurface: (values: ScreenValues, event: Extract<ScreenValuesEvent, { readonly type: 'surfaceEntryPressed' | 'surfaceRaisedByFlow' }>): boolean => {
    const openSurfaceSurfaceName =
      values.currentOpenSurfaceState.kind === 'open' ? values.currentOpenSurfaceState.surfaceName
      : null
    return (values.currentOpenSurfaceState.kind === 'open') && (openSurfaceSurfaceName !== event.surfaceName)
  },
  isFlowAwaitingAnswer: (values: ScreenValues): boolean => {
    const openSurfaceSurfaceName =
      values.currentOpenSurfaceState.kind === 'open' ? values.currentOpenSurfaceState.surfaceName
      : null
    return (['U-56', 'U-61'] as readonly unknown[]).includes(openSurfaceSurfaceName)
  },
  isFullScreen: (event: Extract<ScreenValuesEvent, { readonly type: 'fullScreenChanged' }>): boolean =>
    event.isFullScreen,
  isHelpTarget: (event: Extract<ScreenValuesEvent, { readonly type: 'surfaceCloseAsked' }>): boolean =>
    event.target === 'helpModal',
  isNewStartDateEmpty: (event: Extract<ScreenValuesEvent, { readonly type: 'wholeScheduleShiftDateSettled' }>): boolean =>
    event.newStartDate === '',
  isOpenAccepted: (event: Extract<ScreenValuesEvent, { readonly type: 'fileDragEntered' }>): boolean =>
    event.isOpenAccepted,
  isOtherThanShownBase: (event: Extract<ScreenValuesEvent, { readonly type: 'baseTimeZoneChosen' }>): boolean =>
    event.isOtherThanShownBase,
  isPanelTarget: (event: Extract<ScreenValuesEvent, { readonly type: 'surfaceCloseAsked' }>): boolean =>
    event.target === 'panel',
  isProceeding: (event: Extract<ScreenValuesEvent, { readonly type: 'watermarkUnlockAnswered' | 'relayConnectionAnswered' }>): boolean =>
    event.isProceeding,
  isRungArmed: (event: Extract<ScreenValuesEvent, { readonly type: 'escapePressed' }>): boolean =>
    event.rung === 'armed',
  isRungDelayDiagnosisReport: (event: Extract<ScreenValuesEvent, { readonly type: 'escapePressed' }>): boolean =>
    event.rung === 'delayDiagnosisReport',
  isRungDualCursor: (event: Extract<ScreenValuesEvent, { readonly type: 'escapePressed' }>): boolean =>
    event.rung === 'dualCursorMode',
  isRungHelp: (event: Extract<ScreenValuesEvent, { readonly type: 'escapePressed' }>): boolean =>
    event.rung === 'helpModal',
  isRungPropertiesPanel: (event: Extract<ScreenValuesEvent, { readonly type: 'escapePressed' }>): boolean =>
    event.rung === 'propertiesPanel',
  isRungResourceList: (event: Extract<ScreenValuesEvent, { readonly type: 'escapePressed' }>): boolean =>
    event.rung === 'resourceList',
  isRungSearchPanel: (event: Extract<ScreenValuesEvent, { readonly type: 'escapePressed' }>): boolean =>
    event.rung === 'searchPanel',
  isRungSurface: (event: Extract<ScreenValuesEvent, { readonly type: 'escapePressed' }>): boolean =>
    event.rung === 'surface',
  isRungTooltip: (event: Extract<ScreenValuesEvent, { readonly type: 'escapePressed' }>): boolean =>
    event.rung === 'tooltip',
  isSameArm: (values: ScreenValues, event: Extract<ScreenValuesEvent, { readonly type: 'armEntryPressed' }>): boolean => {
    const armModeShapeKind =
      values.currentArmModeState.kind === 'armed' && values.currentArmModeState.child.kind === 'taskShapeArmed' ? values.currentArmModeState.child.shapeKind
      : null
    const armModeGlyph =
      values.currentArmModeState.kind === 'armed' && values.currentArmModeState.child.kind === 'milestoneShapeArmed' ? values.currentArmModeState.child.glyph
      : null
    return ((event.armKind === 'taskShapeArmed') && (values.currentArmModeState.kind === 'armed' && values.currentArmModeState.child.kind === 'taskShapeArmed')) && (event.shapeKind === armModeShapeKind)
      || ((event.armKind === 'milestoneShapeArmed') && (values.currentArmModeState.kind === 'armed' && values.currentArmModeState.child.kind === 'milestoneShapeArmed')) && (event.glyph === armModeGlyph)
      || (event.armKind === 'dependencyArmed') && (values.currentArmModeState.kind === 'armed' && values.currentArmModeState.child.kind === 'dependencyArmed')
      || (event.armKind === 'commentBoxArmed') && (values.currentArmModeState.kind === 'armed' && values.currentArmModeState.child.kind === 'commentBoxArmed')
      || (event.armKind === 'highlightBoxArmed') && (values.currentArmModeState.kind === 'armed' && values.currentArmModeState.child.kind === 'highlightBoxArmed')
      || (event.armKind === 'parentTaskArmed') && (values.currentArmModeState.kind === 'armed' && values.currentArmModeState.child.kind === 'parentTaskArmed')
  },
  isShiftZero: (event: Extract<ScreenValuesEvent, { readonly type: 'timeShiftAmountSettled' }>): boolean =>
    event.shiftMinutes === 0,
  isSurfaceTarget: (event: Extract<ScreenValuesEvent, { readonly type: 'surfaceCloseAsked' }>): boolean =>
    event.target === 'surface',
  isWatermarkUnlockSurface: (values: ScreenValues): boolean => {
    const openSurfaceSurfaceName =
      values.currentOpenSurfaceState.kind === 'open' ? values.currentOpenSurfaceState.surfaceName
      : null
    return openSurfaceSurfaceName === 'U-60'
  },
  isRelayConnectionSurface: (values: ScreenValues): boolean => {
    const openSurfaceSurfaceName =
      values.currentOpenSurfaceState.kind === 'open' ? values.currentOpenSurfaceState.surfaceName
      : null
    return openSurfaceSurfaceName === 'U-69'
  },
}

const REGION_TABLE = regionTable<ScreenValues, ScreenValuesEvent, ScreenValuesEffect, ScreenValuesGuardName, ScreenValuesTableParts>({
  machines: [
    {
      name: 'armModeStateMachine',
      holder: 'currentArmModeState',
      states: {
        notArmed: {},
        armed: {},
        'armed.taskShapeArmed': { carries: ['shapeKind'] },
        'armed.milestoneShapeArmed': { carries: ['glyph'] },
        'armed.dependencyArmed': {},
        'armed.commentBoxArmed': {},
        'armed.highlightBoxArmed': {},
        'armed.parentTaskArmed': {},
      },
      cells: {
        escapePressed: {
          armed: [
            { guard: [{ name: 'isRungArmed' }], to: 'notArmed' },
          ],
        },
        armEntryPressed: {
          notArmed: [
            { to: 'armed.{armKind}' },
          ],
          armed: [
            { guard: [{ name: 'isSameArm' }], to: 'notArmed' },
            { guard: [{ name: 'isSameArm', not: true }], to: 'armed.{armKind}' },
          ],
        },
        dualCursorEntryPressed: {
          armed: [
            { guard: [{ in: 'dualCursorModeStateMachine.off' }, { name: 'hasDaysToPlace' }], to: 'notArmed' },
          ],
        },
      },
    },
    {
      name: 'paletteDisplayStateMachine',
      holder: 'currentPaletteDisplayState',
      states: {
        shown: { initialChild: 'expanded' },
        'shown.expanded': {},
        'shown.minimized': {},
        hidden: {},
      },
      cells: {
        paletteToggled: {
          shown: [
            { to: 'hidden' },
          ],
          hidden: [
            { to: 'shown' },
          ],
        },
        paletteMinimizeToggled: {
          'shown.expanded': [
            { to: 'shown.minimized' },
          ],
          'shown.minimized': [
            { to: 'shown.expanded' },
          ],
        },
      },
    },
    {
      name: 'milestoneListDisplayStateMachine',
      holder: 'currentMilestoneListDisplayState',
      states: {
        closed: {},
        open: {},
      },
      cells: {
        milestoneListToggled: {
          closed: [
            { to: 'open' },
          ],
          open: [
            { to: 'closed' },
          ],
        },
      },
    },
    {
      name: 'fullScreenModeStateMachine',
      holder: 'currentFullScreenModeState',
      states: {
        normal: {},
        full: {},
      },
      cells: {
        fullScreenEntryPressed: {
          normal: [
            { to: 'normal', effect: 'askBrowserForFullScreen' },
          ],
          full: [
            { to: 'full', effect: 'askBrowserForFullScreen' },
          ],
        },
        fullScreenChanged: {
          normal: [
            { guard: [{ name: 'isFullScreen' }], to: 'full' },
          ],
          full: [
            { guard: [{ name: 'isFullScreen', not: true }], to: 'normal' },
          ],
        },
      },
    },
    {
      name: 'openSurfaceStateMachine',
      holder: 'currentOpenSurfaceState',
      states: {
        closed: {},
        open: { carries: ['surfaceName'] },
      },
      cells: {
        surfaceEntryPressed: {
          closed: [
            { to: 'open' },
          ],
          open: [
            { guard: [{ name: 'isAnotherSurface' }, { name: 'isFlowAwaitingAnswer', not: true }], to: 'open', effect: 'tellFlowSurfaceClosed' },
            { guard: [{ name: 'isAnotherSurface' }, { name: 'isFlowAwaitingAnswer' }], to: 'open', effect: { type: 'raiseNotice', reason: 'RS-27' } },
          ],
        },
        surfaceRaisedByFlow: {
          closed: [
            { to: 'open' },
          ],
          open: [
            { guard: [{ name: 'isAnotherSurface' }, { name: 'isFlowAwaitingAnswer', not: true }], to: 'open', effect: 'tellFlowSurfaceClosed' },
          ],
        },
        flowSurfaceAnswered: {
          open: [
            { to: 'closed' },
          ],
        },
        surfaceCloseAsked: {
          open: [
            { guard: [{ name: 'isSurfaceTarget' }], to: 'closed', effect: 'tellFlowSurfaceClosed' },
          ],
        },
        escapePressed: {
          open: [
            { guard: [{ name: 'isRungSurface' }], to: 'closed', effect: 'tellFlowSurfaceClosed' },
          ],
        },
        watermarkEntryPressed: {
          closed: [
            { guard: [{ in: 'watermarkDisplayStateMachine.shown' }], to: 'open' },
          ],
          open: [
            { guard: [{ in: 'watermarkDisplayStateMachine.shown' }, { name: 'isWatermarkUnlockSurface', not: true }, { name: 'isFlowAwaitingAnswer', not: true }], to: 'open', effect: 'tellFlowSurfaceClosed' },
            { guard: [{ in: 'watermarkDisplayStateMachine.shown' }, { name: 'isWatermarkUnlockSurface', not: true }, { name: 'isFlowAwaitingAnswer' }], to: 'open', effect: { type: 'raiseNotice', reason: 'RS-27' } },
          ],
        },
        watermarkUnlockAnswered: {
          open: [
            { guard: [{ name: 'isWatermarkUnlockSurface' }, { name: 'isProceeding' }], to: 'open', effect: 'matchWatermarkUnlock' },
            { guard: [{ name: 'isWatermarkUnlockSurface' }, { name: 'isProceeding', not: true }], to: 'closed' },
          ],
        },
        watermarkUnlockMatched: {
          open: [
            { guard: [{ in: 'watermarkDisplayStateMachine.shown' }, { name: 'isWatermarkUnlockSurface' }], to: 'closed' },
          ],
        },
        watermarkUnlockMismatched: {
          open: [
            { guard: [{ name: 'isWatermarkUnlockSurface' }], to: 'open', effect: { type: 'raiseNotice', reason: 'RS-41' } },
          ],
        },
        relayConnectionAsked: {
          closed: [
            { to: 'open' },
          ],
          open: [
            { guard: [{ name: 'isRelayConnectionSurface', not: true }, { name: 'isFlowAwaitingAnswer', not: true }], to: 'open', effect: 'tellFlowSurfaceClosed' },
            { guard: [{ name: 'isRelayConnectionSurface', not: true }, { name: 'isFlowAwaitingAnswer' }], to: 'open', effect: { type: 'raiseNotice', reason: 'RS-27' } },
          ],
        },
        relayConnectionAnswered: {
          open: [
            { guard: [{ name: 'isRelayConnectionSurface' }, { name: 'isProceeding' }], to: 'open', effect: 'checkRelayAddress' },
            { guard: [{ name: 'isRelayConnectionSurface' }, { name: 'isProceeding', not: true }], to: 'closed' },
          ],
        },
        relayAddressMatched: {
          open: [
            { guard: [{ name: 'isRelayConnectionSurface' }], to: 'closed' },
          ],
        },
        relayAddressMismatched: {
          open: [
            { guard: [{ name: 'isRelayConnectionSurface' }], to: 'open', effect: { type: 'raiseNotice', reason: 'RS-99' } },
          ],
        },
        relayConnectionWithdrawn: {
          open: [
            { guard: [{ name: 'isRelayConnectionSurface' }], to: 'closed' },
          ],
        },
      },
    },
    {
      name: 'watermarkDisplayStateMachine',
      holder: 'currentWatermarkDisplayState',
      states: {
        shown: {},
        hidden: {},
      },
      cells: {
        watermarkEntryPressed: {
          hidden: [
            { to: 'shown' },
          ],
        },
        watermarkUnlockMatched: {
          shown: [
            { guard: [{ in: 'openSurfaceStateMachine.open' }, { name: 'isWatermarkUnlockSurface' }], to: 'hidden' },
          ],
        },
      },
    },
    {
      name: 'propertiesPanelContentStateMachine',
      holder: 'currentPropertiesPanelContentState',
      states: {
        hidden: {},
        selectionDisplayed: { carries: ['subject'] },
        documentSettingsDisplayed: { exit: { raises: 'documentSettingsLeft' } },
      },
      cells: {
        surfaceCloseAsked: {
          selectionDisplayed: [
            { guard: [{ name: 'isPanelTarget' }], to: 'hidden' },
          ],
          documentSettingsDisplayed: [
            { guard: [{ name: 'isPanelTarget' }], to: 'hidden' },
          ],
        },
        escapePressed: {
          selectionDisplayed: [
            { guard: [{ name: 'isRungPropertiesPanel' }], to: 'hidden' },
          ],
          documentSettingsDisplayed: [
            { guard: [{ name: 'isRungPropertiesPanel' }], to: 'hidden' },
          ],
        },
        settingsEntryPressed: {
          hidden: [
            { to: 'documentSettingsDisplayed' },
          ],
          selectionDisplayed: [
            { to: 'documentSettingsDisplayed' },
          ],
          documentSettingsDisplayed: [
            { to: 'hidden' },
          ],
        },
        propertiesOfChoiceAsked: {
          hidden: [
            { to: 'selectionDisplayed' },
          ],
          selectionDisplayed: [
            { to: 'selectionDisplayed' },
          ],
          documentSettingsDisplayed: [
            { to: 'selectionDisplayed' },
          ],
        },
        selectionMoved: {
          selectionDisplayed: [
            { guard: [{ name: 'hasChoice' }], to: 'selectionDisplayed' },
          ],
          documentSettingsDisplayed: [
            { guard: [{ name: 'hasChoice' }], to: 'selectionDisplayed' },
          ],
        },
        createdNameSettled: {
          hidden: [
            { to: 'hidden', effect: 'clearSelection' },
          ],
          selectionDisplayed: [
            { to: 'hidden', effect: 'clearSelection' },
          ],
          documentSettingsDisplayed: [
            { to: 'hidden', effect: 'clearSelection' },
          ],
        },
        settleKeyPressed: {
          selectionDisplayed: [
            { guard: [{ name: 'hasSurfaceOrConfirmation', not: true }, { name: 'hasUnsettledEntry', not: true }], to: 'hidden' },
          ],
          documentSettingsDisplayed: [
            { guard: [{ name: 'hasSurfaceOrConfirmation', not: true }, { name: 'hasUnsettledEntry', not: true }], to: 'hidden' },
          ],
        },
      },
    },
    {
      name: 'dualCursorModeStateMachine',
      holder: 'currentDualCursorModeState',
      states: {
        off: {},
        on: { carries: ['dualCursor'], initialChild: 'placingCursorA', exit: { effect: 'storeClearedDualCursor' } },
        'on.placingCursorA': {},
        'on.placingCursorB': {},
      },
      cells: {
        escapePressed: {
          on: [
            { guard: [{ name: 'isRungDualCursor' }], to: 'off' },
          ],
        },
        dualCursorEntryPressed: {
          off: [
            { guard: [{ name: 'hasDaysToPlace' }], to: 'on', effect: 'storePlacedDualCursorClearingGuide' },
          ],
          on: [
            { to: 'off' },
          ],
        },
        guideCursorEntryPressed: {
          on: [
            { to: 'off' },
          ],
        },
        dualCursorPlaced: {
          'on.placingCursorA': [
            { to: 'on.placingCursorB', effect: 'storeFixedCursorADate' },
          ],
          'on.placingCursorB': [
            { to: 'on.placingCursorA', effect: 'storeFixedCursorBDate' },
          ],
        },
      },
    },
    {
      name: 'scaleMessageDisplayStateMachine',
      holder: 'currentScaleMessageDisplayState',
      states: {
        hidden: {},
        shown: { carries: ['percent', 'end'], entry: { effect: 'startScaleMessageTimer' } },
      },
      cells: {
        displayScaleStepped: {
          hidden: [
            { to: 'shown' },
          ],
          shown: [
            { to: 'shown', effect: 'restartScaleMessageTimer' },
          ],
        },
        verticalZoomEndReached: {
          hidden: [
            { to: 'shown' },
          ],
          shown: [
            { to: 'shown', effect: 'restartScaleMessageTimer' },
          ],
        },
        scaleMessageTimeElapsed: {
          shown: [
            { to: 'hidden' },
          ],
        },
      },
    },
    {
      name: 'tooltipDisplayStateMachine',
      holder: 'currentTooltipDisplayState',
      states: {
        allowed: {},
        dismissed: {},
      },
      cells: {
        escapePressed: {
          allowed: [
            { guard: [{ name: 'isRungTooltip' }], to: 'dismissed' },
          ],
        },
        hintTargetChanged: {
          dismissed: [
            { to: 'allowed' },
          ],
        },
      },
    },
    {
      name: 'searchPanelDisplayStateMachine',
      holder: 'currentSearchPanelDisplayState',
      states: {
        hidden: {},
        shown: { initialChild: 'normal' },
        'shown.normal': {},
        'shown.minimized': {},
        'shown.maximized': {},
      },
      cells: {
        searchEntryPressed: {
          hidden: [
            { to: 'shown.normal', effect: 'focusSearchWord' },
          ],
          'shown.normal': [
            { to: 'shown.normal', effect: 'focusSearchWord' },
          ],
          'shown.minimized': [
            { to: 'shown.normal', effect: 'focusSearchWord' },
          ],
          'shown.maximized': [
            { to: 'shown.maximized', effect: 'focusSearchWord' },
          ],
        },
        searchPanelMinimizeToggled: {
          'shown.normal': [
            { to: 'shown.minimized' },
          ],
          'shown.minimized': [
            { to: 'shown.normal' },
          ],
          'shown.maximized': [
            { to: 'shown.minimized' },
          ],
        },
        searchPanelMaximizeToggled: {
          'shown.normal': [
            { to: 'shown.maximized' },
          ],
          'shown.minimized': [
            { to: 'shown.maximized' },
          ],
          'shown.maximized': [
            { to: 'shown.normal' },
          ],
        },
        searchPanelClosePressed: {
          shown: [
            { to: 'hidden' },
          ],
        },
        escapePressed: {
          'shown.normal': [
            { guard: [{ name: 'isRungSearchPanel' }], to: 'hidden' },
          ],
          'shown.maximized': [
            { guard: [{ name: 'isRungSearchPanel' }], to: 'hidden' },
          ],
        },
        searchHitJumped: {
          'shown.maximized': [
            { to: 'shown.normal' },
          ],
        },
      },
    },
    {
      name: 'helpDisplayStateMachine',
      holder: 'currentHelpDisplayState',
      states: {
        hidden: {},
        shown: { initialChild: 'normal' },
        'shown.normal': {},
        'shown.minimized': {},
        'shown.maximized': {},
      },
      cells: {
        helpEntryPressed: {
          hidden: [
            { to: 'shown.normal', effect: 'seedHelpLanguage' },
          ],
          'shown.minimized': [
            { to: 'shown.normal' },
          ],
        },
        helpMinimizeToggled: {
          'shown.normal': [
            { to: 'shown.minimized' },
          ],
          'shown.minimized': [
            { to: 'shown.normal' },
          ],
          'shown.maximized': [
            { to: 'shown.minimized' },
          ],
        },
        helpMaximizeToggled: {
          'shown.normal': [
            { to: 'shown.maximized' },
          ],
          'shown.minimized': [
            { to: 'shown.maximized' },
          ],
          'shown.maximized': [
            { to: 'shown.normal' },
          ],
        },
        surfaceCloseAsked: {
          shown: [
            { guard: [{ name: 'isHelpTarget' }], to: 'hidden' },
          ],
        },
        escapePressed: {
          'shown.normal': [
            { guard: [{ name: 'isRungHelp' }], to: 'hidden' },
          ],
          'shown.maximized': [
            { guard: [{ name: 'isRungHelp' }], to: 'hidden' },
          ],
        },
      },
    },
    {
      name: 'landingMarkDisplayStateMachine',
      holder: 'currentLandingMarkDisplayState',
      states: {
        hidden: {},
        shown: { carries: ['landedBy', 'landedLink', 'landedTarget', 'landedRelatedTasks'] },
      },
      cells: {
        continuationMarkClicked: {
          hidden: [
            { to: 'shown' },
          ],
          shown: [
            { to: 'shown' },
          ],
        },
        landingMarkClearAsked: {
          shown: [
            { to: 'hidden' },
          ],
        },
        searchJumpLanded: {
          hidden: [
            { to: 'shown' },
          ],
          shown: [
            { to: 'shown' },
          ],
        },
      },
    },
    {
      name: 'dropCueDisplayStateMachine',
      holder: 'currentDropCueDisplayState',
      states: {
        hidden: {},
        shown: {},
      },
      cells: {
        fileDragEntered: {
          hidden: [
            { guard: [{ name: 'isOpenAccepted' }], to: 'shown' },
          ],
        },
        fileDragLeft: {
          shown: [
            { to: 'hidden' },
          ],
        },
      },
    },
    {
      name: 'baseTimeZoneDraftStateMachine',
      holder: 'currentBaseTimeZoneDraftState',
      states: {
        untouched: {},
        drafted: { carries: ['chosenRegion'] },
      },
      cells: {
        baseTimeZoneChosen: {
          untouched: [
            { guard: [{ name: 'isOtherThanShownBase' }], to: 'drafted' },
          ],
          drafted: [
            { guard: [{ name: 'isOtherThanShownBase' }], to: 'drafted' },
            { guard: [{ name: 'isOtherThanShownBase', not: true }], to: 'untouched' },
          ],
        },
        baseChangeEntryPressed: {
          drafted: [
            { to: 'untouched', effect: 'issueBaseChangeCommand' },
          ],
        },
        baseChangeCancelPressed: {
          drafted: [
            { to: 'untouched' },
          ],
        },
        documentSettingsLeft: {
          drafted: [
            { to: 'untouched' },
          ],
        },
        documentReplacedByOpenOrNew: {
          drafted: [
            { to: 'untouched' },
          ],
        },
      },
    },
    {
      name: 'timeShiftDraftStateMachine',
      holder: 'currentTimeShiftDraftState',
      states: {
        empty: {},
        amountHeld: { carries: ['shiftMinutes'] },
      },
      cells: {
        timeShiftAmountSettled: {
          empty: [
            { guard: [{ name: 'isShiftZero', not: true }], to: 'amountHeld' },
          ],
          amountHeld: [
            { guard: [{ name: 'isShiftZero', not: true }], to: 'amountHeld' },
            { guard: [{ name: 'isShiftZero' }], to: 'empty' },
          ],
        },
        timeShiftEntryPressed: {
          amountHeld: [
            { to: 'amountHeld', effect: 'raiseTimeShiftQuestion' },
          ],
        },
        timeShiftLanded: {
          amountHeld: [
            { to: 'empty' },
          ],
        },
        documentSettingsLeft: {
          amountHeld: [
            { to: 'empty' },
          ],
        },
        documentReplacedByOpenOrNew: {
          amountHeld: [
            { to: 'empty' },
          ],
        },
      },
    },
    {
      name: 'wholeScheduleShiftDraftStateMachine',
      holder: 'currentWholeScheduleShiftDraftState',
      states: {
        empty: {},
        dateHeld: { carries: ['newStartDate'] },
      },
      cells: {
        wholeScheduleShiftDateSettled: {
          empty: [
            { guard: [{ name: 'isNewStartDateEmpty', not: true }], to: 'dateHeld' },
          ],
          dateHeld: [
            { guard: [{ name: 'isNewStartDateEmpty', not: true }], to: 'dateHeld' },
            { guard: [{ name: 'isNewStartDateEmpty' }], to: 'empty' },
          ],
        },
        wholeScheduleShiftEntryPressed: {
          dateHeld: [
            { to: 'dateHeld', effect: 'raiseWholeScheduleShiftQuestion' },
          ],
        },
        wholeScheduleShiftLanded: {
          dateHeld: [
            { to: 'empty' },
          ],
        },
        documentSettingsLeft: {
          dateHeld: [
            { to: 'empty' },
          ],
        },
        documentReplacedByOpenOrNew: {
          dateHeld: [
            { to: 'empty' },
          ],
        },
      },
    },
    {
      name: 'calendarDraftStateMachine',
      holder: 'currentCalendarDraftState',
      states: {
        untouched: {},
        drafted: { carries: ['calendarDraft'] },
      },
      cells: {
        calendarDraftEdited: {
          untouched: [
            { to: 'drafted' },
          ],
          drafted: [
            { to: 'drafted' },
          ],
        },
        calendarApplyEntryPressed: {
          drafted: [
            { guard: [{ name: 'hasCalendarDraftRefusal', not: true }], to: 'untouched', effect: 'issueCalendarCommand' },
          ],
        },
        holidaySettingsWindowClosed: {
          drafted: [
            { to: 'untouched' },
          ],
        },
        documentReplacedByOpenOrNew: {
          drafted: [
            { to: 'untouched' },
          ],
        },
      },
    },
    {
      name: 'delayDiagnosisDisplayStateMachine',
      holder: 'currentDelayDiagnosisDisplayState',
      states: {
        hidden: {},
        shown: {},
      },
      cells: {
        delayDiagnosisRunAsked: {
          hidden: [
            { to: 'shown' },
          ],
          shown: [
            { to: 'shown' },
          ],
        },
        delayDiagnosisEnded: {
          shown: [
            { to: 'hidden' },
          ],
        },
      },
    },
    {
      name: 'delayDiagnosisReportWindowDisplayStateMachine',
      holder: 'currentDelayDiagnosisReportWindowDisplayState',
      states: {
        hidden: {},
        shown: { initialChild: 'normal', exit: { effect: 'letDelayDiagnosisReportScheduleFilterGo' } },
        'shown.normal': {},
        'shown.minimized': {},
        'shown.maximized': {},
      },
      cells: {
        delayDiagnosisReportWindowOpened: {
          hidden: [
            { to: 'shown.normal' },
          ],
          'shown.minimized': [
            { to: 'shown.normal' },
          ],
        },
        delayDiagnosisReportWindowMinimizeToggled: {
          'shown.normal': [
            { to: 'shown.minimized' },
          ],
          'shown.minimized': [
            { to: 'shown.normal' },
          ],
          'shown.maximized': [
            { to: 'shown.minimized' },
          ],
        },
        delayDiagnosisReportWindowMaximizeToggled: {
          'shown.normal': [
            { to: 'shown.maximized' },
          ],
          'shown.minimized': [
            { to: 'shown.maximized' },
          ],
          'shown.maximized': [
            { to: 'shown.normal' },
          ],
        },
        delayDiagnosisReportWindowClosed: {
          shown: [
            { to: 'hidden' },
          ],
        },
        escapePressed: {
          'shown.normal': [
            { guard: [{ name: 'isRungDelayDiagnosisReport' }], to: 'hidden' },
          ],
          'shown.maximized': [
            { guard: [{ name: 'isRungDelayDiagnosisReport' }], to: 'hidden' },
          ],
        },
      },
    },
    {
      name: 'resourceListWindowDisplayStateMachine',
      holder: 'currentResourceListWindowDisplayState',
      states: {
        hidden: {},
        shown: { initialChild: 'normal', exit: { effect: 'letResourceListScheduleFilterGo' } },
        'shown.normal': {},
        'shown.minimized': {},
        'shown.maximized': {},
      },
      cells: {
        resourceListWindowOpened: {
          hidden: [
            { to: 'shown.normal' },
          ],
          'shown.minimized': [
            { to: 'shown.normal' },
          ],
        },
        resourceListWindowMinimizeToggled: {
          'shown.normal': [
            { to: 'shown.minimized' },
          ],
          'shown.minimized': [
            { to: 'shown.normal' },
          ],
          'shown.maximized': [
            { to: 'shown.minimized' },
          ],
        },
        resourceListWindowMaximizeToggled: {
          'shown.normal': [
            { to: 'shown.maximized' },
          ],
          'shown.minimized': [
            { to: 'shown.maximized' },
          ],
          'shown.maximized': [
            { to: 'shown.normal' },
          ],
        },
        resourceListWindowClosed: {
          shown: [
            { to: 'hidden' },
          ],
        },
        escapePressed: {
          'shown.normal': [
            { guard: [{ name: 'isRungResourceList' }], to: 'hidden' },
          ],
          'shown.maximized': [
            { guard: [{ name: 'isRungResourceList' }], to: 'hidden' },
          ],
        },
      },
    },
    {
      name: 'holidaySettingsWindowDisplayStateMachine',
      holder: 'currentHolidaySettingsWindowDisplayState',
      states: {
        hidden: {},
        shown: { initialChild: 'normal' },
        'shown.normal': {},
        'shown.minimized': {},
        'shown.maximized': {},
      },
      cells: {
        holidaySettingsWindowOpened: {
          hidden: [
            { to: 'shown.normal' },
          ],
          'shown.minimized': [
            { to: 'shown.normal' },
          ],
        },
        holidaySettingsWindowMinimizeToggled: {
          'shown.normal': [
            { to: 'shown.minimized' },
          ],
          'shown.minimized': [
            { to: 'shown.normal' },
          ],
          'shown.maximized': [
            { to: 'shown.minimized' },
          ],
        },
        holidaySettingsWindowMaximizeToggled: {
          'shown.normal': [
            { to: 'shown.maximized' },
          ],
          'shown.minimized': [
            { to: 'shown.maximized' },
          ],
          'shown.maximized': [
            { to: 'shown.normal' },
          ],
        },
        holidaySettingsWindowClosed: {
          shown: [
            { to: 'hidden' },
          ],
        },
      },
    },
    {
      name: 'parentTaskLinksDisplayStateMachine',
      holder: 'currentParentTaskLinksDisplayState',
      states: {
        hidden: {},
        shown: {},
      },
      cells: {
        parentTaskLinksToggled: {
          hidden: [
            { to: 'shown' },
          ],
          shown: [
            { to: 'hidden' },
          ],
        },
      },
    },
  ],
  root: {
    screenLanguageChosen: [
      { effect: 'storeScreenLanguage' },
    ],
    helpLanguageChosen: [
      { effect: 'writeHelpLanguage' },
    ],
    progressMarkerPressed: [
      { effect: 'writeProgressStep' },
    ],
    themePreferenceChosen: [
      { effect: 'storeThemePreference' },
    ],
    guideCursorEntryPressed: [
      { effect: 'storeGuideCursorMode' },
    ],
    propertyPanelWidthSettled: [
      { effect: 'storePropertyPanelWidth' },
    ],
    dualCursorEntryPressed: [
      { guard: [{ in: 'dualCursorModeStateMachine.off' }, { name: 'hasDaysToPlace' }] },
    ],
  },
  guards: {
    hasCalendarDraftRefusal: (values, _event) => SCREEN_VALUES_GUARDS.hasCalendarDraftRefusal(values),
    hasChoice: (_values, event) => SCREEN_VALUES_GUARDS.hasChoice(event as Extract<ScreenValuesEvent, { readonly type: 'selectionMoved' }>),
    hasDaysToPlace: (_values, event) => SCREEN_VALUES_GUARDS.hasDaysToPlace(event as Extract<ScreenValuesEvent, { readonly type: 'dualCursorEntryPressed' }>),
    hasSurfaceOrConfirmation: (_values, event) => SCREEN_VALUES_GUARDS.hasSurfaceOrConfirmation(event as Extract<ScreenValuesEvent, { readonly type: 'settleKeyPressed' }>),
    hasUnsettledEntry: (_values, event) => SCREEN_VALUES_GUARDS.hasUnsettledEntry(event as Extract<ScreenValuesEvent, { readonly type: 'settleKeyPressed' }>),
    isAnotherSurface: (values, event) => SCREEN_VALUES_GUARDS.isAnotherSurface(values, event as Extract<ScreenValuesEvent, { readonly type: 'surfaceEntryPressed' | 'surfaceRaisedByFlow' }>),
    isFlowAwaitingAnswer: (values, _event) => SCREEN_VALUES_GUARDS.isFlowAwaitingAnswer(values),
    isFullScreen: (_values, event) => SCREEN_VALUES_GUARDS.isFullScreen(event as Extract<ScreenValuesEvent, { readonly type: 'fullScreenChanged' }>),
    isHelpTarget: (_values, event) => SCREEN_VALUES_GUARDS.isHelpTarget(event as Extract<ScreenValuesEvent, { readonly type: 'surfaceCloseAsked' }>),
    isNewStartDateEmpty: (_values, event) => SCREEN_VALUES_GUARDS.isNewStartDateEmpty(event as Extract<ScreenValuesEvent, { readonly type: 'wholeScheduleShiftDateSettled' }>),
    isOpenAccepted: (_values, event) => SCREEN_VALUES_GUARDS.isOpenAccepted(event as Extract<ScreenValuesEvent, { readonly type: 'fileDragEntered' }>),
    isOtherThanShownBase: (_values, event) => SCREEN_VALUES_GUARDS.isOtherThanShownBase(event as Extract<ScreenValuesEvent, { readonly type: 'baseTimeZoneChosen' }>),
    isPanelTarget: (_values, event) => SCREEN_VALUES_GUARDS.isPanelTarget(event as Extract<ScreenValuesEvent, { readonly type: 'surfaceCloseAsked' }>),
    isProceeding: (_values, event) => SCREEN_VALUES_GUARDS.isProceeding(event as Extract<ScreenValuesEvent, { readonly type: 'watermarkUnlockAnswered' | 'relayConnectionAnswered' }>),
    isRungArmed: (_values, event) => SCREEN_VALUES_GUARDS.isRungArmed(event as Extract<ScreenValuesEvent, { readonly type: 'escapePressed' }>),
    isRungDelayDiagnosisReport: (_values, event) => SCREEN_VALUES_GUARDS.isRungDelayDiagnosisReport(event as Extract<ScreenValuesEvent, { readonly type: 'escapePressed' }>),
    isRungDualCursor: (_values, event) => SCREEN_VALUES_GUARDS.isRungDualCursor(event as Extract<ScreenValuesEvent, { readonly type: 'escapePressed' }>),
    isRungHelp: (_values, event) => SCREEN_VALUES_GUARDS.isRungHelp(event as Extract<ScreenValuesEvent, { readonly type: 'escapePressed' }>),
    isRungPropertiesPanel: (_values, event) => SCREEN_VALUES_GUARDS.isRungPropertiesPanel(event as Extract<ScreenValuesEvent, { readonly type: 'escapePressed' }>),
    isRungResourceList: (_values, event) => SCREEN_VALUES_GUARDS.isRungResourceList(event as Extract<ScreenValuesEvent, { readonly type: 'escapePressed' }>),
    isRungSearchPanel: (_values, event) => SCREEN_VALUES_GUARDS.isRungSearchPanel(event as Extract<ScreenValuesEvent, { readonly type: 'escapePressed' }>),
    isRungSurface: (_values, event) => SCREEN_VALUES_GUARDS.isRungSurface(event as Extract<ScreenValuesEvent, { readonly type: 'escapePressed' }>),
    isRungTooltip: (_values, event) => SCREEN_VALUES_GUARDS.isRungTooltip(event as Extract<ScreenValuesEvent, { readonly type: 'escapePressed' }>),
    isSameArm: (values, event) => SCREEN_VALUES_GUARDS.isSameArm(values, event as Extract<ScreenValuesEvent, { readonly type: 'armEntryPressed' }>),
    isShiftZero: (_values, event) => SCREEN_VALUES_GUARDS.isShiftZero(event as Extract<ScreenValuesEvent, { readonly type: 'timeShiftAmountSettled' }>),
    isSurfaceTarget: (_values, event) => SCREEN_VALUES_GUARDS.isSurfaceTarget(event as Extract<ScreenValuesEvent, { readonly type: 'surfaceCloseAsked' }>),
    isWatermarkUnlockSurface: (values, _event) => SCREEN_VALUES_GUARDS.isWatermarkUnlockSurface(values),
    isRelayConnectionSurface: (values, _event) => SCREEN_VALUES_GUARDS.isRelayConnectionSurface(values),
  },
})

type ScreenValuesTableParts = {
  readonly carried: {
    readonly 'openSurfaceStateMachine.open': (values: ScreenValues, event: Extract<ScreenValuesEvent, { readonly type: 'surfaceEntryPressed' | 'surfaceRaisedByFlow' | 'watermarkEntryPressed' | 'watermarkUnlockAnswered' | 'watermarkUnlockMismatched' | 'relayConnectionAsked' | 'relayConnectionAnswered' | 'relayAddressMismatched' }>) => Pick<ScreenValuesStateCarried, 'surfaceName'>
    readonly 'dualCursorModeStateMachine.on': (values: ScreenValues, event: Extract<ScreenValuesEvent, { readonly type: 'dualCursorEntryPressed' | 'dualCursorPlaced' }>) => Pick<ScreenValuesStateCarried, 'dualCursor'>
    readonly 'landingMarkDisplayStateMachine.shown': (values: ScreenValues, event: Extract<ScreenValuesEvent, { readonly type: 'continuationMarkClicked' | 'searchJumpLanded' }>) => Pick<ScreenValuesStateCarried, 'landedBy' | 'landedRelatedTasks' | 'landedLink'> & Partial<Pick<ScreenValuesStateCarried, 'landedTarget'>>
  }
  readonly effects: EffectBuilders<ScreenValues, ScreenValuesEvent, ScreenValuesEffect, {
    readonly storeScreenLanguage: 'screenLanguageChosen'
    readonly writeHelpLanguage: 'helpLanguageChosen'
    readonly writeProgressStep: 'progressMarkerPressed'
    readonly storeThemePreference: 'themePreferenceChosen'
    readonly storeGuideCursorMode: 'guideCursorEntryPressed'
    readonly storePropertyPanelWidth: 'propertyPanelWidthSettled'
    readonly askBrowserForFullScreen: 'fullScreenEntryPressed'
    readonly tellFlowSurfaceClosed: 'surfaceEntryPressed' | 'surfaceRaisedByFlow' | 'surfaceCloseAsked' | 'escapePressed' | 'watermarkEntryPressed' | 'relayConnectionAsked'
    readonly matchWatermarkUnlock: 'watermarkUnlockAnswered'
    readonly checkRelayAddress: 'relayConnectionAnswered'
    readonly clearSelection: 'createdNameSettled'
    readonly storeClearedDualCursor: 'escapePressed' | 'dualCursorEntryPressed' | 'guideCursorEntryPressed'
    readonly storePlacedDualCursorClearingGuide: 'dualCursorEntryPressed'
    readonly storeFixedCursorADate: 'dualCursorPlaced'
    readonly storeFixedCursorBDate: 'dualCursorPlaced'
    readonly startScaleMessageTimer: 'displayScaleStepped' | 'verticalZoomEndReached'
    readonly restartScaleMessageTimer: 'displayScaleStepped' | 'verticalZoomEndReached'
    readonly focusSearchWord: 'searchEntryPressed'
    readonly seedHelpLanguage: 'helpEntryPressed'
    readonly issueBaseChangeCommand: 'baseChangeEntryPressed'
    readonly raiseTimeShiftQuestion: 'timeShiftEntryPressed'
    readonly raiseWholeScheduleShiftQuestion: 'wholeScheduleShiftEntryPressed'
    readonly issueCalendarCommand: 'calendarApplyEntryPressed'
    readonly letDelayDiagnosisReportScheduleFilterGo: 'delayDiagnosisReportWindowClosed' | 'escapePressed'
    readonly letResourceListScheduleFilterGo: 'resourceListWindowClosed' | 'escapePressed'
  }>
  readonly root: {
    readonly screenLanguageChosen: (branch: RootBranch<ScreenValuesGuardName, ScreenValuesEffect>, values: ScreenValues, event: Extract<ScreenValuesEvent, { readonly type: 'screenLanguageChosen' }>, after: ScreenValues) => Partial<Pick<ScreenValues, 'screenLanguage' | 'helpLanguage' | 'rememberedActuals' | 'themePreference' | 'guideCursorMode' | 'propertyPanelWidth'>>
    readonly helpLanguageChosen: (branch: RootBranch<ScreenValuesGuardName, ScreenValuesEffect>, values: ScreenValues, event: Extract<ScreenValuesEvent, { readonly type: 'helpLanguageChosen' }>, after: ScreenValues) => Partial<Pick<ScreenValues, 'screenLanguage' | 'helpLanguage' | 'rememberedActuals' | 'themePreference' | 'guideCursorMode' | 'propertyPanelWidth'>>
    readonly progressMarkerPressed: (branch: RootBranch<ScreenValuesGuardName, ScreenValuesEffect>, values: ScreenValues, event: Extract<ScreenValuesEvent, { readonly type: 'progressMarkerPressed' }>, after: ScreenValues) => Partial<Pick<ScreenValues, 'screenLanguage' | 'helpLanguage' | 'rememberedActuals' | 'themePreference' | 'guideCursorMode' | 'propertyPanelWidth'>>
    readonly themePreferenceChosen: (branch: RootBranch<ScreenValuesGuardName, ScreenValuesEffect>, values: ScreenValues, event: Extract<ScreenValuesEvent, { readonly type: 'themePreferenceChosen' }>, after: ScreenValues) => Partial<Pick<ScreenValues, 'screenLanguage' | 'helpLanguage' | 'rememberedActuals' | 'themePreference' | 'guideCursorMode' | 'propertyPanelWidth'>>
    readonly guideCursorEntryPressed: (branch: RootBranch<ScreenValuesGuardName, ScreenValuesEffect>, values: ScreenValues, event: Extract<ScreenValuesEvent, { readonly type: 'guideCursorEntryPressed' }>, after: ScreenValues) => Partial<Pick<ScreenValues, 'screenLanguage' | 'helpLanguage' | 'rememberedActuals' | 'themePreference' | 'guideCursorMode' | 'propertyPanelWidth'>>
    readonly propertyPanelWidthSettled: (branch: RootBranch<ScreenValuesGuardName, ScreenValuesEffect>, values: ScreenValues, event: Extract<ScreenValuesEvent, { readonly type: 'propertyPanelWidthSettled' }>, after: ScreenValues) => Partial<Pick<ScreenValues, 'screenLanguage' | 'helpLanguage' | 'rememberedActuals' | 'themePreference' | 'guideCursorMode' | 'propertyPanelWidth'>>
    readonly dualCursorEntryPressed: (branch: RootBranch<ScreenValuesGuardName, ScreenValuesEffect>, values: ScreenValues, event: Extract<ScreenValuesEvent, { readonly type: 'dualCursorEntryPressed' }>, after: ScreenValues) => Partial<Pick<ScreenValues, 'screenLanguage' | 'helpLanguage' | 'rememberedActuals' | 'themePreference' | 'guideCursorMode' | 'propertyPanelWidth'>>
  }
}
// </generated>

// Why: the generated parts type stays a local type; the five files read it to type their parts.
export type { ScreenValuesTableParts }

export type ScreenStep = Step<ScreenValues, ScreenValuesEffect>

export type EventOf<T extends ScreenValuesEvent['type']> = Extract<ScreenValuesEvent, { readonly type: T }>

export type ScreenStepsByEvent = {
  readonly [T in ScreenValuesEvent['type']]: (values: ScreenValues, event: EventOf<T>) => ScreenStep
}

// Why: what the five step files share; they take it as an argument because this file imports them (no import cycle).
export interface ScreenFileTools {
  readonly REGION_TABLE: typeof REGION_TABLE
  readonly SCREEN_VALUES_GUARDS: typeof SCREEN_VALUES_GUARDS
  readonly SCREEN_VALUES_INITIAL_CHILDREN: typeof SCREEN_VALUES_INITIAL_CHILDREN
  readonly moved: TextEntrySurfaceTools['moved']
  readonly stayed: TextEntrySurfaceTools['stayed']
  readonly surfaceOpenedOver: TextEntrySurfaceTools['surfaceOpenedOver']
  readonly windowHidden: (values: ScreenValues, key: ToggleableWindowKey) => ScreenStep
  readonly windowRungConsumed: (values: ScreenValues, key: ToggleableWindowKey) => ScreenStep
  readonly disarmed: (values: ScreenValues) => ScreenStep
  readonly dualCursorCleared: (values: ScreenValues) => ScreenStep
  readonly tooltipDismissed: (values: ScreenValues) => ScreenStep
}

const NO_REMEMBERED_ACTUALS: Readonly<Record<number, RememberedActual>> = Object.freeze({})

export const emptyScreenValues: ScreenValues = {
  ...SCREEN_VALUES_INITIAL_AXES,
  screenLanguage: null,
  helpLanguage: null,
  rememberedActuals: NO_REMEMBERED_ACTUALS,
  themePreference: 'light',
  guideCursorMode: 'none',
  propertyPanelWidth: null,
}

/** @purity pure */
function moved(
  values: ScreenValues,
  patch: Partial<ScreenValues>,
  effects: readonly ScreenValuesEffect[] = NO_EFFECTS,
): ScreenStep {
  return { state: { ...values, ...patch }, effects }
}

/** @purity pure */
function stayed(values: ScreenValues, effects: readonly ScreenValuesEffect[]): ScreenStep {
  return { state: values, effects }
}

// Spec: IMPS-1162
// Why: an entrance pressed over a surface awaiting its answer is told; one raised by the flow is not.
/** @purity pure */
function surfaceOpenedOver(values: ScreenValues, surfaceName: string, isPressed: boolean, isAnother: boolean): ScreenStep {
  const surface = values.currentOpenSurfaceState
  if (surface.kind === 'closed') return moved(values, { currentOpenSurfaceState: { kind: 'open', surfaceName } })
  if (!isAnother) return unchanged(values)
  if (SCREEN_VALUES_GUARDS.isFlowAwaitingAnswer(values)) {
    return isPressed ? stayed(values, [{ type: 'raiseNotice', reason: 'RS-27' }]) : unchanged(values)
  }
  return moved(values, { currentOpenSurfaceState: { kind: 'open', surfaceName } }, [
    { type: 'tellFlowSurfaceClosed', surfaceName: surface.surfaceName },
  ])
}

/** @purity pure */
function disarmed(values: ScreenValues): ScreenStep {
  if (values.currentArmModeState.kind === 'notArmed') return unchanged(values)
  return moved(values, { currentArmModeState: { kind: 'notArmed' } })
}

/** @purity pure */
function dualCursorCleared(values: ScreenValues): ScreenStep {
  if (values.currentDualCursorModeState.kind === 'off') return unchanged(values)
  return moved(values, { currentDualCursorModeState: { kind: 'off' } }, [{ type: 'storeClearedDualCursor' }])
}

/** @purity pure */
function tooltipDismissed(values: ScreenValues): ScreenStep {
  if (values.currentTooltipDisplayState.kind === 'dismissed') return unchanged(values)
  return moved(values, { currentTooltipDisplayState: { kind: 'dismissed' } })
}

export type ToggleableWindowKey =
  | 'currentSearchPanelDisplayState'
  | 'currentHelpDisplayState'
  | 'currentDelayDiagnosisReportWindowDisplayState'
  | 'currentResourceListWindowDisplayState'
  | 'currentHolidaySettingsWindowDisplayState'

// Spec: RG-16, HN-2, T-335
/** @purity pure */
export function isWindowStandingIn(values: ScreenValues, key: ToggleableWindowKey): boolean {
  const display = values[key]
  return display.kind === 'shown' && display.child.kind !== 'minimized'
}

// Spec: S-99g, HN-1, HN-2, HN-3
/** @purity pure */
export function isHelpStandingIn(values: ScreenValues): boolean {
  return isWindowStandingIn(values, 'currentHelpDisplayState')
}

// Why: the exit of a table window's `shown` lets its Schedule Filter go (TV-8); the other windows have no exit.
const EXIT_EFFECTS_OF_SHOWN: { readonly [K in ToggleableWindowKey]?: readonly ScreenValuesEffect[] } = {
  currentDelayDiagnosisReportWindowDisplayState: [{ type: 'letDelayDiagnosisReportScheduleFilterGo' }],
  currentResourceListWindowDisplayState: [{ type: 'letResourceListScheduleFilterGo' }],
}

// Spec: T-280, SV-14, RW-1, RO-1, WC-11, TV-8
/** @purity pure */
function windowHidden(values: ScreenValues, key: ToggleableWindowKey): ScreenStep {
  if (values[key].kind === 'hidden') return unchanged(values)
  return moved(values, { [key]: { kind: 'hidden' } } as Partial<ScreenValues>, EXIT_EFFECTS_OF_SHOWN[key])
}

/** @purity pure */
function windowRungConsumed(values: ScreenValues, key: ToggleableWindowKey): ScreenStep {
  return isWindowStandingIn(values, key) ? windowHidden(values, key) : unchanged(values)
}

// Spec: UF-246
const TEXT_ENTRY_SURFACE_HANDLERS = textEntrySurfaceHandlersOf({ guards: SCREEN_VALUES_GUARDS, moved, stayed, surfaceOpenedOver })

// Why: the guard language's calendarDraftRefusals (WC-10); an untouched draft carries none.
/** @purity pure */
function calendarDraftRefusals(calendarDraft: CalendarDraft | null): readonly CalendarDraftRefusal[] {
  return calendarDraft === null ? [] : calendarDraftRefusalsOf(calendarDraft)
}

// Spec: T-280, FR-072, FR-156
// Why: the exit of documentSettingsDisplayed raises documentSettingsLeft, taken after the step (rule 07 R4).
/** @purity pure */
function withDocumentSettingsLeft(before: ScreenValues, step: ScreenStep): ScreenStep {
  const isLeft = before.currentPropertiesPanelContentState.kind === 'documentSettingsDisplayed'
    && step.state.currentPropertiesPanelContentState.kind !== 'documentSettingsDisplayed'
  if (!isLeft) return step
  const left = onDocumentSettingsLeft(step.state)
  if (left.state === step.state) return step
  return { state: left.state, effects: left.effects.length === 0 ? step.effects : [...step.effects, ...left.effects] }
}

// Why: the five files hold the steps of the machines they are named for; the tools are what they share and what the generated region keeps.
const SCREEN_FILE_TOOLS: ScreenFileTools = {
  REGION_TABLE,
  SCREEN_VALUES_GUARDS,
  SCREEN_VALUES_INITIAL_CHILDREN,
  moved,
  stayed,
  surfaceOpenedOver,
  windowHidden,
  windowRungConsumed,
  disarmed,
  dualCursorCleared,
  tooltipDismissed,
}

const WINDOW_HANDLERS = screenWindowHandlersOf(SCREEN_FILE_TOOLS)
const SURFACE_HANDLERS = screenSurfaceHandlersOf(SCREEN_FILE_TOOLS)
const DRAFT_HANDLERS = screenDraftHandlersOf(SCREEN_FILE_TOOLS)
const onDocumentSettingsLeft = DRAFT_HANDLERS.documentSettingsLeft
const ARMING_AND_CURSOR_HANDLERS = screenArmingAndCursorHandlersOf(SCREEN_FILE_TOOLS)
const DISPLAY_HANDLERS = screenDisplayHandlersOf(SCREEN_FILE_TOOLS)

// Why: a table, not a switch that would cross the size band; the mapped type still refuses a missing event the table does not step.
const HANDLERS: Omit<ScreenStepsByEvent, TableEvent['type']> = {
  ...WINDOW_HANDLERS,
  ...SURFACE_HANDLERS,
  ...TEXT_ENTRY_SURFACE_HANDLERS,
  ...DRAFT_HANDLERS,
  ...ARMING_AND_CURSOR_HANDLERS,
  ...DISPLAY_HANDLERS,
}

// Why: an event the five files list is stepped by the shared step (REGION_TABLE); every other event keeps its hand-written step in HANDLERS.
type TableEvent = ScreenWindowsTableEvent | ScreenSurfacesTableEvent | ScreenDraftsTableEvent | ScreenArmingAndCursorsTableEvent | ScreenDisplayTableEvent

const TABLE_EVENT_TYPES: ReadonlySet<string> = new Set<string>([
  ...SCREEN_WINDOWS_TABLE_EVENTS,
  ...SCREEN_SURFACES_TABLE_EVENTS,
  ...SCREEN_DRAFTS_TABLE_EVENTS,
  ...SCREEN_ARMING_AND_CURSORS_TABLE_EVENTS,
  ...SCREEN_DISPLAY_TABLE_EVENTS,
])

const TABLE_PARTS = {
  carried: { ...SCREEN_WINDOWS_PARTS.carried, ...SCREEN_SURFACES_PARTS.carried, ...SCREEN_DRAFTS_PARTS.carried, ...SCREEN_ARMING_AND_CURSORS_PARTS.carried, ...SCREEN_DISPLAY_PARTS.carried },
  effects: { ...SCREEN_WINDOWS_PARTS.effects, ...SCREEN_SURFACES_PARTS.effects, ...SCREEN_DRAFTS_PARTS.effects, ...SCREEN_ARMING_AND_CURSORS_PARTS.effects, ...SCREEN_DISPLAY_PARTS.effects },
  root: { ...SCREEN_WINDOWS_PARTS.root, ...SCREEN_SURFACES_PARTS.root, ...SCREEN_DRAFTS_PARTS.root, ...SCREEN_ARMING_AND_CURSORS_PARTS.root, ...SCREEN_DISPLAY_PARTS.root },
} as TablePartsFor<ScreenValuesTableParts, TableEvent>

/** @purity pure */
function stepOf(values: ScreenValues, event: ScreenValuesEvent): ScreenStep {
  if (TABLE_EVENT_TYPES.has(event.type)) return stepByTable(REGION_TABLE, TABLE_PARTS, values, event as TableEvent)
  const handler = HANDLERS[event.type as Exclude<ScreenValuesEvent['type'], TableEvent['type']>] as (values: ScreenValues, event: ScreenValuesEvent) => ScreenStep
  return handler(values, event)
}

// Spec: SF-2, SF-8, T-280
/** @purity pure */
export function stepScreenValues(values: ScreenValues, event: ScreenValuesEvent): ScreenStep {
  return withDocumentSettingsLeft(values, stepOf(values, event))
}
