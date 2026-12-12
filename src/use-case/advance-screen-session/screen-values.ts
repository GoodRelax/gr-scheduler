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
import { NO_EFFECTS, unchanged, type Step } from './session-step'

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
  readonly dualCursor: DualCursorDates | null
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
  | { readonly kind: 'on'; readonly child: DualCursorModeOnState }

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
  readonly dualCursor: ScreenValuesStateCarried['dualCursor']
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

export type ScreenValuesAxes = Omit<ScreenValues, 'screenLanguage' | 'helpLanguage' | 'rememberedActuals' | 'themePreference' | 'guideCursorMode' | 'dualCursor' | 'propertyPanelWidth'>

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
// </generated>

type ScreenStep = Step<ScreenValues, ScreenValuesEffect>

type EventOf<T extends ScreenValuesEvent['type']> = Extract<ScreenValuesEvent, { readonly type: T }>

const WATERMARK_UNLOCK_SURFACE = 'U-60'

const RELAY_CONNECTION_SURFACE = 'U-69'

const NO_REMEMBERED_ACTUALS: Readonly<Record<number, RememberedActual>> = Object.freeze({})

export const emptyScreenValues: ScreenValues = {
  ...SCREEN_VALUES_INITIAL_AXES,
  screenLanguage: null,
  helpLanguage: null,
  rememberedActuals: NO_REMEMBERED_ACTUALS,
  themePreference: 'light',
  guideCursorMode: 'none',
  dualCursor: null,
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

// Spec: IMPS-1843, IMPS-1844
/** @purity pure */
function onPaletteToggled(values: ScreenValues): ScreenStep {
  if (values.currentPaletteDisplayState.kind === 'hidden') {
    const child = SCREEN_VALUES_INITIAL_CHILDREN['paletteDisplayStateMachine.shown']
    return moved(values, { currentPaletteDisplayState: { kind: 'shown', child } })
  }
  return moved(values, { currentPaletteDisplayState: { kind: 'hidden' } })
}

// Spec: IMPS-1835, IMPS-1836, IMPS-1837
/** @purity pure */
function onPaletteMinimizeToggled(values: ScreenValues): ScreenStep {
  const palette = values.currentPaletteDisplayState
  if (palette.kind === 'hidden') return unchanged(values)
  const kind = palette.child.kind === 'expanded' ? 'minimized' : 'expanded'
  return moved(values, { currentPaletteDisplayState: { kind: 'shown', child: { kind } } })
}

// Spec: IMPS-1831, IMPS-1832, IMPS-1833
/** @purity pure */
function onMilestoneListToggled(values: ScreenValues): ScreenStep {
  const kind = values.currentMilestoneListDisplayState.kind === 'closed' ? 'open' : 'closed'
  return moved(values, { currentMilestoneListDisplayState: { kind } })
}

/** @purity pure */
function onFullScreenEntryPressed(values: ScreenValues): ScreenStep {
  return stayed(values, [{ type: 'askBrowserForFullScreen' }])
}

/** @purity pure */
function onFullScreenChanged(values: ScreenValues, event: EventOf<'fullScreenChanged'>): ScreenStep {
  const isFull = values.currentFullScreenModeState.kind === 'full'
  const isFullScreen = SCREEN_VALUES_GUARDS.isFullScreen(event)
  if (isFull === isFullScreen) return unchanged(values)
  return moved(values, { currentFullScreenModeState: { kind: isFullScreen ? 'full' : 'normal' } })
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
function onSurfaceOpened(
  values: ScreenValues,
  event: EventOf<'surfaceEntryPressed'> | EventOf<'surfaceRaisedByFlow'>,
): ScreenStep {
  const isAnother = SCREEN_VALUES_GUARDS.isAnotherSurface(values, event)
  return surfaceOpenedOver(values, event.surfaceName, event.type === 'surfaceEntryPressed', isAnother)
}

// Why: no tellFlowSurfaceClosed; the answer already reached the file-flow region (OP-3, FR-022).
/** @purity pure */
function onFlowSurfaceAnswered(values: ScreenValues): ScreenStep {
  if (values.currentOpenSurfaceState.kind === 'closed') return unchanged(values)
  return moved(values, { currentOpenSurfaceState: { kind: 'closed' } })
}

/** @purity pure */
function surfaceClosed(values: ScreenValues): ScreenStep {
  const surface = values.currentOpenSurfaceState
  if (surface.kind === 'closed') return unchanged(values)
  return moved(values, { currentOpenSurfaceState: { kind: 'closed' } }, [
    { type: 'tellFlowSurfaceClosed', surfaceName: surface.surfaceName },
  ])
}

// Spec: IMPS-97
/** @purity pure */
function propertiesPutAway(values: ScreenValues): ScreenStep {
  if (values.currentPropertiesPanelContentState.kind === 'hidden') return unchanged(values)
  return moved(values, { currentPropertiesPanelContentState: { kind: 'hidden' } })
}

/** @purity pure */
function onSurfaceCloseAsked(values: ScreenValues, event: EventOf<'surfaceCloseAsked'>): ScreenStep {
  if (SCREEN_VALUES_GUARDS.isHelpTarget(event)) return windowHidden(values, 'currentHelpDisplayState')
  if (SCREEN_VALUES_GUARDS.isSurfaceTarget(event)) return surfaceClosed(values)
  if (SCREEN_VALUES_GUARDS.isPanelTarget(event)) return propertiesPutAway(values)
  return unchanged(values)
}

/** @purity pure */
function disarmed(values: ScreenValues): ScreenStep {
  if (values.currentArmModeState.kind === 'notArmed') return unchanged(values)
  return moved(values, { currentArmModeState: { kind: 'notArmed' } })
}

/** @purity pure */
function dualCursorCleared(values: ScreenValues): ScreenStep {
  if (values.currentDualCursorModeState.kind === 'off') return unchanged(values)
  return moved(values, { currentDualCursorModeState: { kind: 'off' }, dualCursor: null }, [{ type: 'storeClearedDualCursor' }])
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

// Spec: T-280, IN-4, RG-16, IMPS-1498, IMPS-1867
/** @purity pure */
function onEscapePressed(values: ScreenValues, event: EventOf<'escapePressed'>): ScreenStep {
  if (SCREEN_VALUES_GUARDS.isRungSearchPanel(event)) return windowRungConsumed(values, 'currentSearchPanelDisplayState')
  if (SCREEN_VALUES_GUARDS.isRungSurface(event)) return surfaceClosed(values)
  if (SCREEN_VALUES_GUARDS.isRungPropertiesPanel(event)) return propertiesPutAway(values)
  if (SCREEN_VALUES_GUARDS.isRungHelp(event)) return windowRungConsumed(values, 'currentHelpDisplayState')
  if (SCREEN_VALUES_GUARDS.isRungDelayDiagnosisReport(event)) return windowRungConsumed(values, 'currentDelayDiagnosisReportWindowDisplayState')
  if (SCREEN_VALUES_GUARDS.isRungResourceList(event)) return windowRungConsumed(values, 'currentResourceListWindowDisplayState')
  if (SCREEN_VALUES_GUARDS.isRungArmed(event)) return disarmed(values)
  if (SCREEN_VALUES_GUARDS.isRungDualCursor(event)) return dualCursorCleared(values)
  if (SCREEN_VALUES_GUARDS.isRungTooltip(event)) return tooltipDismissed(values)
  return unchanged(values)
}

/** @purity pure */
function required<T>(value: T | null, name: string): T {
  if (value === null) throw new RangeError(`armEntryPressed carries no ${name}`)
  return value
}

const ARMED_BY_KIND: {
  readonly [K in ArmKind]: (event: EventOf<'armEntryPressed'>) => ArmModeArmedState
} = {
  taskShapeArmed: (event) => ({ kind: 'taskShapeArmed', shapeKind: required(event.shapeKind, 'shapeKind') }),
  milestoneShapeArmed: (event) => ({ kind: 'milestoneShapeArmed', glyph: required(event.glyph, 'glyph') }),
  dependencyArmed: () => ({ kind: 'dependencyArmed' }),
  commentBoxArmed: () => ({ kind: 'commentBoxArmed' }),
  highlightBoxArmed: () => ({ kind: 'highlightBoxArmed' }),
  parentTaskArmed: () => ({ kind: 'parentTaskArmed' }),
}

// Spec: IMPS-1497, IMPS-1498, IMPS-1499, IMPS-1500, IMPS-1501, IMPS-1502, IMPS-1890, IMPS-1891, IMPS-1892, SP-1, SP-2, SP-3, SP-4, UN-11, PTL-1, PTL-2, IMPS-1423
/** @purity pure */
function onArmEntryPressed(values: ScreenValues, event: EventOf<'armEntryPressed'>): ScreenStep {
  if (SCREEN_VALUES_GUARDS.isSameArm(values, event)) return moved(values, { currentArmModeState: { kind: 'notArmed' } })
  return moved(values, { currentArmModeState: { kind: 'armed', child: ARMED_BY_KIND[event.armKind](event) } })
}

// Spec: WM-10, WM-3, WM-6, WM-9
/** @purity pure */
function onWatermarkEntryPressed(values: ScreenValues): ScreenStep {
  if (values.currentWatermarkDisplayState.kind === 'hidden') return moved(values, { currentWatermarkDisplayState: { kind: 'shown' } })
  return surfaceOpenedOver(values, WATERMARK_UNLOCK_SURFACE, true, !SCREEN_VALUES_GUARDS.isWatermarkUnlockSurface(values))
}

// Spec: WM-9
/** @purity pure */
function onWatermarkUnlockAnswered(
  values: ScreenValues,
  event: EventOf<'watermarkUnlockAnswered'>,
): ScreenStep {
  if (!SCREEN_VALUES_GUARDS.isWatermarkUnlockSurface(values)) return unchanged(values)
  if (SCREEN_VALUES_GUARDS.isProceeding(event)) return stayed(values, [{ type: 'matchWatermarkUnlock' }])
  return moved(values, { currentOpenSurfaceState: { kind: 'closed' } })
}

// Spec: WM-8
/** @purity pure */
function onWatermarkUnlockMatched(values: ScreenValues): ScreenStep {
  if (values.currentWatermarkDisplayState.kind === 'hidden' || !SCREEN_VALUES_GUARDS.isWatermarkUnlockSurface(values)) {
    return unchanged(values)
  }
  return moved(values, { currentWatermarkDisplayState: { kind: 'hidden' }, currentOpenSurfaceState: { kind: 'closed' } })
}

// Spec: WM-8
/** @purity pure */
function onWatermarkUnlockMismatched(values: ScreenValues): ScreenStep {
  if (!SCREEN_VALUES_GUARDS.isWatermarkUnlockSurface(values)) return unchanged(values)
  return stayed(values, [{ type: 'raiseNotice', reason: 'RS-41' }])
}

// Spec: AG-14, S-99g
// Why: the shell asks only after a press of IC-20 turned the Agent API on, on a page without a relay key.
/** @purity pure */
function onRelayConnectionAsked(values: ScreenValues): ScreenStep {
  return surfaceOpenedOver(values, RELAY_CONNECTION_SURFACE, true, !SCREEN_VALUES_GUARDS.isRelayConnectionSurface(values))
}

// Spec: AG-14
// Why: Cancel leaves the Agent API enabled and connects nothing; Connect has the shell check the pasted address.
/** @purity pure */
function onRelayConnectionAnswered(values: ScreenValues, event: EventOf<'relayConnectionAnswered'>): ScreenStep {
  if (!SCREEN_VALUES_GUARDS.isRelayConnectionSurface(values)) return unchanged(values)
  if (SCREEN_VALUES_GUARDS.isProceeding(event)) return stayed(values, [{ type: 'checkRelayAddress' }])
  return moved(values, { currentOpenSurfaceState: { kind: 'closed' } })
}

// Spec: AG-14
/** @purity pure */
function onRelayAddressMatched(values: ScreenValues): ScreenStep {
  if (!SCREEN_VALUES_GUARDS.isRelayConnectionSurface(values)) return unchanged(values)
  return moved(values, { currentOpenSurfaceState: { kind: 'closed' } })
}

// Spec: AG-14, RS-99
/** @purity pure */
function onRelayAddressMismatched(values: ScreenValues): ScreenStep {
  if (!SCREEN_VALUES_GUARDS.isRelayConnectionSurface(values)) return unchanged(values)
  return stayed(values, [{ type: 'raiseNotice', reason: 'RS-99' }])
}

// Spec: IMPS-82, IMPS-83, IMPS-84, IMPS-85
/** @purity pure */
function onSettingsEntryPressed(values: ScreenValues): ScreenStep {
  const properties = values.currentPropertiesPanelContentState
  if (properties.kind === 'documentSettingsDisplayed') {
    return moved(values, { currentPropertiesPanelContentState: { kind: 'hidden' } })
  }
  return moved(values, { currentPropertiesPanelContentState: { kind: 'documentSettingsDisplayed' } })
}

// Spec: IMPS-94
/** @purity pure */
function onPropertiesOfChoiceAsked(
  values: ScreenValues,
  event: EventOf<'propertiesOfChoiceAsked'>,
): ScreenStep {
  return moved(values, { currentPropertiesPanelContentState: { kind: 'selectionDisplayed', subject: event.subject } })
}

// Spec: IMPS-96, IMPS-86, IMPS-93, IMPS-95
/** @purity pure */
function onSelectionMoved(values: ScreenValues, event: EventOf<'selectionMoved'>): ScreenStep {
  if (values.currentPropertiesPanelContentState.kind === 'hidden') return unchanged(values)
  if (!SCREEN_VALUES_GUARDS.hasChoice(event)) return unchanged(values)
  return moved(values, { currentPropertiesPanelContentState: { kind: 'selectionDisplayed', subject: event.subject } })
}

// Spec: IMPS-1910, IMPS-1911
/** @purity pure */
function onCreatedNameSettled(values: ScreenValues): ScreenStep {
  const effects: readonly ScreenValuesEffect[] = [{ type: 'clearSelection' }]
  if (values.currentPropertiesPanelContentState.kind === 'hidden') return stayed(values, effects)
  return moved(values, { currentPropertiesPanelContentState: { kind: 'hidden' } }, effects)
}

// Spec: IMPS-1877
/** @purity pure */
function onSettleKeyPressed(values: ScreenValues, event: EventOf<'settleKeyPressed'>): ScreenStep {
  if (values.currentPropertiesPanelContentState.kind === 'hidden') return unchanged(values)
  if (SCREEN_VALUES_GUARDS.hasSurfaceOrConfirmation(event) || SCREEN_VALUES_GUARDS.hasUnsettledEntry(event)) {
    return unchanged(values)
  }
  return propertiesPutAway(values)
}

// Spec: IMPS-1503, IMPS-858, IMPS-859
/** @purity pure */
function onDualCursorEntryPressed(
  values: ScreenValues,
  event: EventOf<'dualCursorEntryPressed'>,
): ScreenStep {
  if (values.currentDualCursorModeState.kind === 'on') return dualCursorCleared(values)
  if (!SCREEN_VALUES_GUARDS.hasDaysToPlace(event)) return unchanged(values)
  const child = SCREEN_VALUES_INITIAL_CHILDREN['dualCursorModeStateMachine.on']
  const armed = values.currentArmModeState.kind === 'notArmed' ? values.currentArmModeState : ({ kind: 'notArmed' } as const)
  // Why: the event carries the one date DC-1 places; cursorADate follows the pointer until DC-2 fixes it.
  const dualCursor = { cursorADate: event.date, cursorBDate: event.date }
  return moved(
    values,
    { currentDualCursorModeState: { kind: 'on', child }, currentArmModeState: armed, dualCursor, guideCursorMode: 'none' },
    [{ type: 'storePlacedDualCursorClearingGuide', date: event.date }],
  )
}

// Spec: DC-9, FR-048, T-280, IMPS-858, IMPS-859
/** @purity pure */
function onGuideCursorEntryPressed(
  values: ScreenValues,
  event: EventOf<'guideCursorEntryPressed'>,
): ScreenStep {
  const guideCursorMode = values.guideCursorMode === event.guideCursor ? 'none' : event.guideCursor
  const stored: ScreenValuesEffect = { type: 'storeGuideCursorMode', guideCursorMode }
  if (values.currentDualCursorModeState.kind === 'off') return moved(values, { guideCursorMode }, [stored])
  return moved(values, { currentDualCursorModeState: { kind: 'off' }, dualCursor: null, guideCursorMode }, [
    { type: 'storeClearedDualCursor' },
    stored,
  ])
}

// Spec: DC-2, T-280
/** @purity pure */
function onDualCursorPlaced(values: ScreenValues, event: EventOf<'dualCursorPlaced'>): ScreenStep {
  const mode = values.currentDualCursorModeState
  if (mode.kind === 'off') return unchanged(values)
  const held = values.dualCursor ?? { cursorADate: event.date, cursorBDate: event.date }
  if (mode.child.kind === 'placingCursorA') {
    const child = { kind: 'placingCursorB' } as const
    return moved(values, { currentDualCursorModeState: { kind: 'on', child }, dualCursor: { ...held, cursorADate: event.date } }, [
      { type: 'storeFixedCursorADate', date: event.date },
    ])
  }
  const child = { kind: 'placingCursorA' } as const
  return moved(values, { currentDualCursorModeState: { kind: 'on', child }, dualCursor: { ...held, cursorBDate: event.date } }, [
    { type: 'storeFixedCursorBDate', date: event.date },
  ])
}

/** @purity pure */
function onScaleMessageRaised(
  values: ScreenValues,
  event: EventOf<'displayScaleStepped'> | EventOf<'verticalZoomEndReached'>,
): ScreenStep {
  const timer = values.currentScaleMessageDisplayState.kind === 'hidden' ? 'startScaleMessageTimer' : 'restartScaleMessageTimer'
  const scaleMessage = { kind: 'shown', percent: event.percent, end: event.end } as const
  return moved(values, { currentScaleMessageDisplayState: scaleMessage }, [{ type: timer }])
}

/** @purity pure */
function onScaleMessageTimeElapsed(values: ScreenValues): ScreenStep {
  if (values.currentScaleMessageDisplayState.kind === 'hidden') return unchanged(values)
  return moved(values, { currentScaleMessageDisplayState: { kind: 'hidden' } })
}

// Spec: IMPS-1186, IMPS-1188, IMPS-1190, UN-10
/** @purity pure */
function onScreenLanguageChosen(
  values: ScreenValues,
  event: EventOf<'screenLanguageChosen'>,
): ScreenStep {
  const screenLanguage = event.screenLanguage
  return moved(values, { screenLanguage }, [{ type: 'storeScreenLanguage', screenLanguage }])
}

// Spec: IMPS-1188, IMPS-1190, FR-380
/** @purity pure */
function onHelpLanguageChosen(values: ScreenValues, event: EventOf<'helpLanguageChosen'>): ScreenStep {
  const helpLanguage = event.helpLanguage
  return moved(values, { helpLanguage }, [{ type: 'writeHelpLanguage', helpLanguage }])
}

// Spec: IMPS-1204, IMPS-1207, IMPS-145
/** @purity pure */
function onThemePreferenceChosen(
  values: ScreenValues,
  event: EventOf<'themePreferenceChosen'>,
): ScreenStep {
  const themePreference = event.themePreference
  return moved(values, { themePreference }, [{ type: 'storeThemePreference', themePreference }])
}

// Spec: IMPS-1787, IMPS-1795, IMPS-1796
/** @purity pure */
function onPropertyPanelWidthSettled(
  values: ScreenValues,
  event: EventOf<'propertyPanelWidthSettled'>,
): ScreenStep {
  const propertyPanelWidth = event.propertyPanelWidth
  return moved(values, { propertyPanelWidth }, [{ type: 'storePropertyPanelWidth', propertyPanelWidth }])
}

// Spec: T-280, PV-4, IMPS-1667
/** @purity pure */
function onProgressMarkerPressed(
  values: ScreenValues,
  event: EventOf<'progressMarkerPressed'>,
): ScreenStep {
  const held = values.rememberedActuals
  const kept = Object.entries(held).filter(([uid]) => Number(uid) !== event.taskUid)
  const remembered = event.rememberedActual
  const rememberedActuals =
    remembered === null ? Object.fromEntries(kept) : { ...held, [event.taskUid]: remembered }
  return moved(values, { rememberedActuals }, [
    { type: 'writeProgressStep', taskUid: event.taskUid, writes: event.writes },
  ])
}

/** @purity pure */
function onHintTargetChanged(values: ScreenValues): ScreenStep {
  if (values.currentTooltipDisplayState.kind === 'allowed') return unchanged(values)
  return moved(values, { currentTooltipDisplayState: { kind: 'allowed' } })
}

// Spec: T-280, EL-16
/** @purity pure */
function onContinuationMarkClicked(
  values: ScreenValues,
  event: EventOf<'continuationMarkClicked'>,
): ScreenStep {
  const { landedLink, landedTarget } = event
  return moved(values, { currentLandingMarkDisplayState: { kind: 'shown', landedBy: 'continuationMark', landedLink, landedTarget, landedRelatedTasks: [] } })
}

// Spec: T-280, SJ-10
/** @purity pure */
function onSearchJumpLanded(values: ScreenValues, event: EventOf<'searchJumpLanded'>): ScreenStep {
  const { landedTarget, landedRelatedTasks } = event
  return moved(values, { currentLandingMarkDisplayState: { kind: 'shown', landedBy: 'jump', landedLink: null, landedTarget, landedRelatedTasks } })
}

// Spec: T-280, EL-17
/** @purity pure */
function onLandingMarkClearAsked(values: ScreenValues): ScreenStep {
  if (values.currentLandingMarkDisplayState.kind === 'hidden') return unchanged(values)
  return moved(values, { currentLandingMarkDisplayState: { kind: 'hidden' } })
}

// Spec: T-280, OP-17
/** @purity pure */
function onFileDragEntered(values: ScreenValues, event: EventOf<'fileDragEntered'>): ScreenStep {
  if (!SCREEN_VALUES_GUARDS.isOpenAccepted(event) || values.currentDropCueDisplayState.kind === 'shown') return unchanged(values)
  return moved(values, { currentDropCueDisplayState: { kind: 'shown' } })
}

/** @purity pure */
function onFileDragLeft(values: ScreenValues): ScreenStep {
  if (values.currentDropCueDisplayState.kind === 'hidden') return unchanged(values)
  return moved(values, { currentDropCueDisplayState: { kind: 'hidden' } })
}

type WindowShownKind = SearchPanelDisplayShownState['kind'] & HelpDisplayShownState['kind']

const FOCUS_SEARCH_WORD: readonly ScreenValuesEffect[] = [{ type: 'focusSearchWord' }]

const MINIMIZE_TOGGLED_TO: { readonly [K in WindowShownKind]: WindowShownKind } = {
  normal: 'minimized',
  minimized: 'normal',
  maximized: 'minimized',
}

const MAXIMIZE_TOGGLED_TO: { readonly [K in WindowShownKind]: WindowShownKind } = {
  normal: 'maximized',
  minimized: 'maximized',
  maximized: 'normal',
}

// Spec: T-280, SV-2
/** @purity pure */
function onSearchEntryPressed(values: ScreenValues): ScreenStep {
  const panel = values.currentSearchPanelDisplayState
  if (panel.kind === 'shown' && panel.child.kind !== 'minimized') return stayed(values, FOCUS_SEARCH_WORD)
  const child = SCREEN_VALUES_INITIAL_CHILDREN['searchPanelDisplayStateMachine.shown']
  return moved(values, { currentSearchPanelDisplayState: { kind: 'shown', child } }, FOCUS_SEARCH_WORD)
}

/** @purity pure */
function windowDisplayToggled(
  values: ScreenValues,
  key: ToggleableWindowKey,
  toggledTo: { readonly [K in WindowShownKind]: WindowShownKind },
): ScreenStep {
  const display = values[key]
  if (display.kind === 'hidden') return unchanged(values)
  const child = { kind: toggledTo[display.child.kind] }
  return moved(values, { [key]: { kind: 'shown', child } } as Partial<ScreenValues>)
}

// Spec: T-280, SJ-3
/** @purity pure */
function onSearchHitJumped(values: ScreenValues): ScreenStep {
  const panel = values.currentSearchPanelDisplayState
  if (panel.kind === 'hidden' || panel.child.kind !== 'maximized') return unchanged(values)
  const child = SCREEN_VALUES_INITIAL_CHILDREN['searchPanelDisplayStateMachine.shown']
  return moved(values, { currentSearchPanelDisplayState: { kind: 'shown', child } })
}

// Spec: T-280, FR-036, FR-038, WB-1, IMPS-1189, HN-5
/** @purity pure */
function onHelpEntryPressed(values: ScreenValues): ScreenStep {
  const help = values.currentHelpDisplayState
  const child = SCREEN_VALUES_INITIAL_CHILDREN['helpDisplayStateMachine.shown']
  if (help.kind === 'hidden') {
    const seeded = { currentHelpDisplayState: { kind: 'shown', child }, helpLanguage: values.screenLanguage } as const
    return moved(values, seeded, [{ type: 'seedHelpLanguage' }])
  }
  if (help.child.kind !== 'minimized') return unchanged(values)
  return moved(values, { currentHelpDisplayState: { kind: 'shown', child } })
}

// Spec: T-280, RW-1, RO-1, IC-62, WC-11, IC-132, WB-5
/** @purity pure */
function windowOpened(values: ScreenValues, key: ToggleableWindowKey): ScreenStep {
  const display = values[key]
  if (display.kind === 'shown' && display.child.kind !== 'minimized') return unchanged(values)
  return moved(values, { [key]: { kind: 'shown', child: { kind: 'normal' } } } as Partial<ScreenValues>)
}

// Spec: T-280, S-445, FR-130, IMPS-612, IMPS-554, IMPS-557
/** @purity pure */
function delayDiagnosisShownAs(values: ScreenValues, kind: DelayDiagnosisDisplayState['kind']): ScreenStep {
  if (values.currentDelayDiagnosisDisplayState.kind === kind) return unchanged(values)
  return moved(values, { currentDelayDiagnosisDisplayState: { kind } })
}

// Spec: T-280, S-484, FR-135, IC-141
/** @purity pure */
function onParentTaskLinksToggled(values: ScreenValues): ScreenStep {
  const kind = values.currentParentTaskLinksDisplayState.kind === 'hidden' ? 'shown' : 'hidden'
  return moved(values, { currentParentTaskLinksDisplayState: { kind } })
}

// Spec: T-280, FR-156, FO-14
// Why: choosing the shown base again drops the draft -- the answers show only for another time zone (X-j).
/** @purity pure */
function onBaseTimeZoneChosen(values: ScreenValues, event: EventOf<'baseTimeZoneChosen'>): ScreenStep {
  const held = values.currentBaseTimeZoneDraftState
  if (!SCREEN_VALUES_GUARDS.isOtherThanShownBase(event)) {
    return held.kind === 'untouched' ? unchanged(values) : moved(values, { currentBaseTimeZoneDraftState: { kind: 'untouched' } })
  }
  if (held.kind === 'drafted' && held.chosenRegion === event.chosenRegion) return unchanged(values)
  return moved(values, { currentBaseTimeZoneDraftState: { kind: 'drafted', chosenRegion: event.chosenRegion } })
}

// Spec: T-280, FR-156, FO-14, CM-94, CM-111, IMPS-743
/** @purity pure */
function onBaseChangeEntryPressed(values: ScreenValues, event: EventOf<'baseChangeEntryPressed'>): ScreenStep {
  const held = values.currentBaseTimeZoneDraftState
  if (held.kind === 'untouched') return unchanged(values)
  return moved(values, { currentBaseTimeZoneDraftState: { kind: 'untouched' } }, [
    { type: 'issueBaseChangeCommand', chosenRegion: held.chosenRegion, chosenWay: event.chosenWay },
  ])
}

// Spec: T-280, FR-156, FO-14
/** @purity pure */
function onBaseChangeCancelPressed(values: ScreenValues): ScreenStep {
  if (values.currentBaseTimeZoneDraftState.kind === 'untouched') return unchanged(values)
  return moved(values, { currentBaseTimeZoneDraftState: { kind: 'untouched' } })
}

// Spec: T-280, FR-157, FO-16
/** @purity pure */
function onTimeShiftAmountSettled(values: ScreenValues, event: EventOf<'timeShiftAmountSettled'>): ScreenStep {
  const held = values.currentTimeShiftDraftState
  if (SCREEN_VALUES_GUARDS.isShiftZero(event)) return held.kind === 'empty' ? unchanged(values) : moved(values, { currentTimeShiftDraftState: { kind: 'empty' } })
  if (held.kind === 'amountHeld' && held.shiftMinutes === event.shiftMinutes) return unchanged(values)
  return moved(values, { currentTimeShiftDraftState: { kind: 'amountHeld', shiftMinutes: event.shiftMinutes } })
}

// Spec: IMPS-747
/** @purity pure */
function onTimeShiftEntryPressed(values: ScreenValues): ScreenStep {
  const held = values.currentTimeShiftDraftState
  if (held.kind === 'empty') return unchanged(values)
  return stayed(values, [{ type: 'raiseTimeShiftQuestion', shiftMinutes: held.shiftMinutes }])
}

/** @purity pure */
function onTimeShiftLanded(values: ScreenValues): ScreenStep {
  if (values.currentTimeShiftDraftState.kind === 'empty') return unchanged(values)
  return moved(values, { currentTimeShiftDraftState: { kind: 'empty' } })
}

// Spec: T-280, FR-159, FO-17
/** @purity pure */
function onWholeScheduleShiftDateSettled(values: ScreenValues, event: EventOf<'wholeScheduleShiftDateSettled'>): ScreenStep {
  const held = values.currentWholeScheduleShiftDraftState
  if (SCREEN_VALUES_GUARDS.isNewStartDateEmpty(event)) return held.kind === 'empty' ? unchanged(values) : moved(values, { currentWholeScheduleShiftDraftState: { kind: 'empty' } })
  if (held.kind === 'dateHeld' && held.newStartDate === event.newStartDate) return unchanged(values)
  return moved(values, { currentWholeScheduleShiftDraftState: { kind: 'dateHeld', newStartDate: event.newStartDate } })
}

// Spec: T-280, FR-159, WH-12, QN-15
/** @purity pure */
function onWholeScheduleShiftEntryPressed(values: ScreenValues): ScreenStep {
  const held = values.currentWholeScheduleShiftDraftState
  if (held.kind === 'empty') return unchanged(values)
  return stayed(values, [{ type: 'raiseWholeScheduleShiftQuestion', newStartDate: held.newStartDate }])
}

/** @purity pure */
function onWholeScheduleShiftLanded(values: ScreenValues): ScreenStep {
  if (values.currentWholeScheduleShiftDraftState.kind === 'empty') return unchanged(values)
  return moved(values, { currentWholeScheduleShiftDraftState: { kind: 'empty' } })
}

// Spec: IMPS-727
/** @purity pure */
function onCalendarDraftEdited(values: ScreenValues, event: EventOf<'calendarDraftEdited'>): ScreenStep {
  const held = values.currentCalendarDraftState
  if (held.kind === 'drafted' && held.calendarDraft === event.calendarDraft) return unchanged(values)
  return moved(values, { currentCalendarDraftState: { kind: 'drafted', calendarDraft: event.calendarDraft } })
}

// Spec: T-280, FR-088, IC-138, WC-7, WC-10, CM-39, IMPS-727
/** @purity pure */
function onCalendarApplyEntryPressed(values: ScreenValues): ScreenStep {
  const held = values.currentCalendarDraftState
  if (held.kind === 'untouched' || SCREEN_VALUES_GUARDS.hasCalendarDraftRefusal(values)) return unchanged(values)
  return moved(values, { currentCalendarDraftState: { kind: 'untouched' } }, [
    { type: 'issueCalendarCommand', calendarDraft: held.calendarDraft },
  ])
}

type DraftAxes = Pick<ScreenValues, 'currentBaseTimeZoneDraftState' | 'currentTimeShiftDraftState' | 'currentWholeScheduleShiftDraftState' | 'currentCalendarDraftState'>

/** @purity pure */
function settingsDraftsDropped(values: ScreenValues): Partial<DraftAxes> {
  return {
    ...(values.currentBaseTimeZoneDraftState.kind === 'untouched' ? {} : { currentBaseTimeZoneDraftState: { kind: 'untouched' } }),
    ...(values.currentTimeShiftDraftState.kind === 'empty' ? {} : { currentTimeShiftDraftState: { kind: 'empty' } }),
    ...(values.currentWholeScheduleShiftDraftState.kind === 'empty' ? {} : { currentWholeScheduleShiftDraftState: { kind: 'empty' } }),
  }
}

/** @purity pure */
function calendarDraftDropped(values: ScreenValues): Partial<DraftAxes> {
  return values.currentCalendarDraftState.kind === 'untouched' ? {} : { currentCalendarDraftState: { kind: 'untouched' } }
}

// Why: the guard language's calendarDraftRefusals (WC-10); an untouched draft carries none.
/** @purity pure */
function calendarDraftRefusals(calendarDraft: CalendarDraft | null): readonly CalendarDraftRefusal[] {
  return calendarDraft === null ? [] : calendarDraftRefusalsOf(calendarDraft)
}

// Spec: T-280, FR-072, FR-156
/** @purity pure */
function onDocumentSettingsLeft(values: ScreenValues): ScreenStep {
  const patch = settingsDraftsDropped(values)
  return Object.keys(patch).length === 0 ? unchanged(values) : moved(values, patch)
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

// Spec: IMPS-727, WC-11, S-639
// Why: only the window's close drops the draft; another surface or a minimize keeps it.
/** @purity pure */
function onHolidaySettingsWindowClosed(values: ScreenValues): ScreenStep {
  const window = values.currentHolidaySettingsWindowDisplayState.kind === 'hidden' ? {} : { currentHolidaySettingsWindowDisplayState: { kind: 'hidden' } as const }
  const patch = { ...window, ...calendarDraftDropped(values) }
  return Object.keys(patch).length === 0 ? unchanged(values) : moved(values, patch)
}

/** @purity pure */
function onDocumentReplacedByOpenOrNew(values: ScreenValues): ScreenStep {
  const patch = { ...settingsDraftsDropped(values), ...calendarDraftDropped(values) }
  return Object.keys(patch).length === 0 ? unchanged(values) : moved(values, patch)
}

// Why: a table, not a switch that would cross the size band; the mapped type still refuses a missing event.
const HANDLERS: {
  readonly [T in ScreenValuesEvent['type']]: (values: ScreenValues, event: EventOf<T>) => ScreenStep
} = {
  paletteToggled: onPaletteToggled,
  paletteMinimizeToggled: onPaletteMinimizeToggled,
  milestoneListToggled: onMilestoneListToggled,
  fullScreenEntryPressed: onFullScreenEntryPressed,
  fullScreenChanged: onFullScreenChanged,
  surfaceEntryPressed: onSurfaceOpened,
  surfaceRaisedByFlow: onSurfaceOpened,
  flowSurfaceAnswered: onFlowSurfaceAnswered,
  surfaceCloseAsked: onSurfaceCloseAsked,
  escapePressed: onEscapePressed,
  armEntryPressed: onArmEntryPressed,
  watermarkEntryPressed: onWatermarkEntryPressed,
  watermarkUnlockAnswered: onWatermarkUnlockAnswered,
  watermarkUnlockMatched: onWatermarkUnlockMatched,
  watermarkUnlockMismatched: onWatermarkUnlockMismatched,
  relayConnectionAsked: onRelayConnectionAsked,
  relayConnectionAnswered: onRelayConnectionAnswered,
  relayAddressMatched: onRelayAddressMatched,
  relayAddressMismatched: onRelayAddressMismatched,
  settingsEntryPressed: onSettingsEntryPressed,
  propertiesOfChoiceAsked: onPropertiesOfChoiceAsked,
  selectionMoved: onSelectionMoved,
  documentSettingsLeft: onDocumentSettingsLeft,
  createdNameSettled: onCreatedNameSettled,
  settleKeyPressed: onSettleKeyPressed,
  dualCursorEntryPressed: onDualCursorEntryPressed,
  guideCursorEntryPressed: onGuideCursorEntryPressed,
  dualCursorPlaced: onDualCursorPlaced,
  displayScaleStepped: onScaleMessageRaised,
  verticalZoomEndReached: onScaleMessageRaised,
  scaleMessageTimeElapsed: onScaleMessageTimeElapsed,
  screenLanguageChosen: onScreenLanguageChosen,
  helpLanguageChosen: onHelpLanguageChosen,
  themePreferenceChosen: onThemePreferenceChosen,
  propertyPanelWidthSettled: onPropertyPanelWidthSettled,
  progressMarkerPressed: onProgressMarkerPressed,
  hintTargetChanged: onHintTargetChanged,
  searchEntryPressed: onSearchEntryPressed,
  searchPanelMinimizeToggled: (values) => windowDisplayToggled(values, 'currentSearchPanelDisplayState', MINIMIZE_TOGGLED_TO),
  searchPanelMaximizeToggled: (values) => windowDisplayToggled(values, 'currentSearchPanelDisplayState', MAXIMIZE_TOGGLED_TO),
  searchPanelClosePressed: (values) => windowHidden(values, 'currentSearchPanelDisplayState'),
  searchHitJumped: onSearchHitJumped,
  helpEntryPressed: onHelpEntryPressed,
  helpMinimizeToggled: (values) => windowDisplayToggled(values, 'currentHelpDisplayState', MINIMIZE_TOGGLED_TO),
  helpMaximizeToggled: (values) => windowDisplayToggled(values, 'currentHelpDisplayState', MAXIMIZE_TOGGLED_TO),
  continuationMarkClicked: onContinuationMarkClicked,
  landingMarkClearAsked: onLandingMarkClearAsked,
  searchJumpLanded: onSearchJumpLanded,
  fileDragEntered: onFileDragEntered,
  fileDragLeft: onFileDragLeft,
  baseTimeZoneChosen: onBaseTimeZoneChosen,
  baseChangeEntryPressed: onBaseChangeEntryPressed,
  baseChangeCancelPressed: onBaseChangeCancelPressed,
  timeShiftAmountSettled: onTimeShiftAmountSettled,
  timeShiftEntryPressed: onTimeShiftEntryPressed,
  timeShiftLanded: onTimeShiftLanded,
  wholeScheduleShiftDateSettled: onWholeScheduleShiftDateSettled,
  wholeScheduleShiftEntryPressed: onWholeScheduleShiftEntryPressed,
  wholeScheduleShiftLanded: onWholeScheduleShiftLanded,
  calendarDraftEdited: onCalendarDraftEdited,
  calendarApplyEntryPressed: onCalendarApplyEntryPressed,
  holidaySettingsWindowClosed: onHolidaySettingsWindowClosed,
  documentReplacedByOpenOrNew: onDocumentReplacedByOpenOrNew,
  delayDiagnosisRunAsked: (values) => delayDiagnosisShownAs(values, 'shown'),
  delayDiagnosisEnded: (values) => delayDiagnosisShownAs(values, 'hidden'),
  delayDiagnosisReportWindowOpened: (values) => windowOpened(values, 'currentDelayDiagnosisReportWindowDisplayState'),
  delayDiagnosisReportWindowMinimizeToggled: (values) => windowDisplayToggled(values, 'currentDelayDiagnosisReportWindowDisplayState', MINIMIZE_TOGGLED_TO),
  delayDiagnosisReportWindowMaximizeToggled: (values) => windowDisplayToggled(values, 'currentDelayDiagnosisReportWindowDisplayState', MAXIMIZE_TOGGLED_TO),
  delayDiagnosisReportWindowClosed: (values) => windowHidden(values, 'currentDelayDiagnosisReportWindowDisplayState'),
  resourceListWindowOpened: (values) => windowOpened(values, 'currentResourceListWindowDisplayState'),
  resourceListWindowMinimizeToggled: (values) => windowDisplayToggled(values, 'currentResourceListWindowDisplayState', MINIMIZE_TOGGLED_TO),
  resourceListWindowMaximizeToggled: (values) => windowDisplayToggled(values, 'currentResourceListWindowDisplayState', MAXIMIZE_TOGGLED_TO),
  resourceListWindowClosed: (values) => windowHidden(values, 'currentResourceListWindowDisplayState'),
  holidaySettingsWindowOpened: (values) => windowOpened(values, 'currentHolidaySettingsWindowDisplayState'),
  holidaySettingsWindowMinimizeToggled: (values) => windowDisplayToggled(values, 'currentHolidaySettingsWindowDisplayState', MINIMIZE_TOGGLED_TO),
  holidaySettingsWindowMaximizeToggled: (values) => windowDisplayToggled(values, 'currentHolidaySettingsWindowDisplayState', MAXIMIZE_TOGGLED_TO),
  parentTaskLinksToggled: onParentTaskLinksToggled,
}

// Spec: SF-2, SF-8, T-280
/** @purity pure */
export function stepScreenValues(values: ScreenValues, event: ScreenValuesEvent): ScreenStep {
  const handler = HANDLERS[event.type] as (values: ScreenValues, event: ScreenValuesEvent) => ScreenStep
  return withDocumentSettingsLeft(values, handler(values, event))
}

