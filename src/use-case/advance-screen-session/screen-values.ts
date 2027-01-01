// File: AdvanceScreenSession: ScreenValues: the screen-values region of the session and its transitions.
// @unit      UF-86   (docs/spec/05-07-design.md, table T-075)
// @component AdvanceScreenSession, layer UseCase (table T-062)
// @purity    pure
// Generated region below the carried-value types: docs/spec/_source/state-machines.json. Do not edit by hand; npm run gen.

import {
  NOT_STORED_SEARCH_WINDOW_FONT_SIZES,
  type EscapeTarget,
  type RememberedActual,
} from '../../entity/document-model/screen-state/screen-state'
import type { Selection } from '../../entity/document-model/selection/selection'
import {
  TABLE_WINDOW_NAMES,
  tableWindowOf,
  type DocumentCommand,
  type TableWindow,
  type TableWindowName,
} from '../edit-document/edit-document'
import type { SearchJumpTarget } from '../search-tasks/search-tasks'
import { calendarDraftRefusalsOf, type CalendarDraft, type CalendarDraftRefusal } from './calendar-draft'
import { armEntryShapeChecked, screenArmingAndCursorsPartsOf } from './screen-arming-and-cursors'
import { screenDisplayPartsOf } from './screen-display'
import { screenDraftsPartsOf } from './screen-drafts'
import { screenSurfacesPartsOf } from './screen-surfaces'
import { screenWindowsPartsOf } from './screen-windows'
import { type EffectBuilders, regionTable, type RootBranch, type Step, stepByTable } from '../step-by-table/step-by-table'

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

export type TableRowVisibility = TableWindow

export type VisibilityTable = TableWindowName

export const NO_ROW_CHECKED: TableRowVisibility = {}

export const VISIBILITY_TABLES: readonly VisibilityTable[] = TABLE_WINDOW_NAMES

export interface SearchWindowSession {
  readonly word: string
  readonly table: SearchTable
  readonly filters: SearchFilters
  readonly at: { readonly x: number; readonly y: number } | null
  readonly size: { readonly width: number; readonly height: number } | null
  readonly textSizeStep: number
  readonly columnWidths: Readonly<Record<SearchColumn, number>>
}

export type SearchWindowTextSizeRow = keyof typeof NOT_STORED_SEARCH_WINDOW_FONT_SIZES

// Why: a step is a row's place in table T-333, so the rows are read in the table's order.
export const SEARCH_WINDOW_TEXT_SIZE_ROWS = Object.keys(
  NOT_STORED_SEARCH_WINDOW_FONT_SIZES,
) as readonly SearchWindowTextSizeRow[]

const DEFAULT_TEXT_SIZE_ROW: SearchWindowTextSizeRow = 'S-430'

export const emptySearchWindowSession: SearchWindowSession = {
  word: '',
  table: 'tasks',
  filters: { open: null },
  at: null,
  size: null,
  textSizeStep: SEARCH_WINDOW_TEXT_SIZE_ROWS.indexOf(DEFAULT_TEXT_SIZE_ROW),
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
  readonly propertiesPanelWidthPx: number | null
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
  readonly target: 'surface' | 'panel' | 'helpWindow'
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
  readonly propertiesPanelWidthPx: number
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
  readonly raiseNotification: { readonly reason: 'RS-41' | 'RS-27' | 'RS-99' }
  readonly clearSelection: NoPayload
  readonly storePlacedDualCursorClearingGuide: { readonly date: string }
  readonly storeFixedCursorADate: { readonly date: string }
  readonly storeFixedCursorBDate: { readonly date: string }
  readonly storeClearedDualCursor: NoPayload
  readonly storeGuideCursorMode: { readonly guideCursorMode: GuideCursorMode }
  readonly storeThemePreference: { readonly themePreference: ThemePreference }
  readonly storePropertiesPanelWidthPx: { readonly propertiesPanelWidthPx: number }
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
  | 'dialogDisplayStateMachine.closed'
  | 'dialogDisplayStateMachine.open'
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
  | 'searchWindowDisplayStateMachine.hidden'
  | 'searchWindowDisplayStateMachine.shown'
  | 'searchWindowDisplayStateMachine.shown.normal'
  | 'searchWindowDisplayStateMachine.shown.minimized'
  | 'searchWindowDisplayStateMachine.shown.maximized'
  | 'helpDisplayStateMachine.hidden'
  | 'helpDisplayStateMachine.shown'
  | 'helpDisplayStateMachine.shown.normal'
  | 'helpDisplayStateMachine.shown.minimized'
  | 'helpDisplayStateMachine.shown.maximized'
  | 'landingMarkDisplayStateMachine.hidden'
  | 'landingMarkDisplayStateMachine.shown'
  | 'dropCueDisplayStateMachine.hidden'
  | 'dropCueDisplayStateMachine.shown'
  | 'scheduleDataTimeZoneDraftStateMachine.untouched'
  | 'scheduleDataTimeZoneDraftStateMachine.drafted'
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

export type SearchWindowDisplayShownState =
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

export type DialogDisplayState =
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

export type SearchWindowDisplayState =
  | { readonly kind: 'hidden' }
  | { readonly kind: 'shown'; readonly child: SearchWindowDisplayShownState }

export type HelpDisplayState =
  | { readonly kind: 'hidden' }
  | { readonly kind: 'shown'; readonly child: HelpDisplayShownState }

export type LandingMarkDisplayState =
  | { readonly kind: 'hidden' }
  | { readonly kind: 'shown'; readonly landedBy: ScreenValuesStateCarried['landedBy']; readonly landedLink: ScreenValuesStateCarried['landedLink']; readonly landedTarget: ScreenValuesStateCarried['landedTarget']; readonly landedRelatedTasks: ScreenValuesStateCarried['landedRelatedTasks'] }

export type DropCueDisplayState =
  | { readonly kind: 'hidden' }
  | { readonly kind: 'shown' }

export type ScheduleDataTimeZoneDraftState =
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
  readonly propertiesPanelWidthPx: ScreenValuesStateCarried['propertiesPanelWidthPx']
  readonly currentArmModeState: ArmModeState
  readonly currentPaletteDisplayState: PaletteDisplayState
  readonly currentMilestoneListDisplayState: MilestoneListDisplayState
  readonly currentFullScreenModeState: FullScreenModeState
  readonly currentDialogDisplayState: DialogDisplayState
  readonly currentWatermarkDisplayState: WatermarkDisplayState
  readonly currentPropertiesPanelContentState: PropertiesPanelContentState
  readonly currentDualCursorModeState: DualCursorModeState
  readonly currentScaleMessageDisplayState: ScaleMessageDisplayState
  readonly currentTooltipDisplayState: TooltipDisplayState
  readonly currentSearchWindowDisplayState: SearchWindowDisplayState
  readonly currentHelpDisplayState: HelpDisplayState
  readonly currentLandingMarkDisplayState: LandingMarkDisplayState
  readonly currentDropCueDisplayState: DropCueDisplayState
  readonly currentScheduleDataTimeZoneDraftState: ScheduleDataTimeZoneDraftState
  readonly currentTimeShiftDraftState: TimeShiftDraftState
  readonly currentWholeScheduleShiftDraftState: WholeScheduleShiftDraftState
  readonly currentCalendarDraftState: CalendarDraftState
  readonly currentDelayDiagnosisDisplayState: DelayDiagnosisDisplayState
  readonly currentDelayDiagnosisReportWindowDisplayState: DelayDiagnosisReportWindowDisplayState
  readonly currentResourceListWindowDisplayState: ResourceListWindowDisplayState
  readonly currentHolidaySettingsWindowDisplayState: HolidaySettingsWindowDisplayState
  readonly currentParentTaskLinksDisplayState: ParentTaskLinksDisplayState
}

export type ScreenValuesAxes = Omit<ScreenValues, 'screenLanguage' | 'helpLanguage' | 'rememberedActuals' | 'themePreference' | 'guideCursorMode' | 'propertiesPanelWidthPx'>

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
  | { readonly type: 'relayDialogAsked' }
  | { readonly type: 'relayDialogAnswered'; readonly isProceeding: ScreenValuesEventCarried['isProceeding'] }
  | { readonly type: 'relayAddressMatched' }
  | { readonly type: 'relayAddressMismatched' }
  | { readonly type: 'relayDialogWithdrawn' }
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
  | { readonly type: 'propertiesPanelWidthPxSettled'; readonly propertiesPanelWidthPx: ScreenValuesEventCarried['propertiesPanelWidthPx'] }
  | { readonly type: 'progressMarkerPressed'; readonly taskUid: ScreenValuesEventCarried['taskUid']; readonly rememberedActual: ScreenValuesEventCarried['rememberedActual']; readonly writes: ScreenValuesEventCarried['writes'] }
  | { readonly type: 'hintTargetChanged' }
  | { readonly type: 'searchEntryPressed' }
  | { readonly type: 'searchWindowMinimizeToggled' }
  | { readonly type: 'searchWindowMaximizeToggled' }
  | { readonly type: 'searchWindowClosePressed' }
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
  | { readonly type: 'timeShiftApplied' }
  | { readonly type: 'wholeScheduleShiftDateSettled'; readonly newStartDate: ScreenValuesEventCarried['newStartDate'] }
  | { readonly type: 'wholeScheduleShiftEntryPressed' }
  | { readonly type: 'wholeScheduleShiftApplied' }
  | { readonly type: 'calendarDraftEdited'; readonly calendarDraft: ScreenValuesEventCarried['calendarDraft'] }
  | { readonly type: 'calendarApplyEntryPressed' }
  | { readonly type: 'holidaySettingsWindowClosed' }
  | { readonly type: 'documentReplacedByOpenOrNew' }
  | { readonly type: 'documentReplacedByAnother' }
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
  | 'storePropertiesPanelWidthPx'
  | 'askBrowserForFullScreen'
  | 'tellFlowSurfaceClosed'
  | 'raiseNotification'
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
  | 'isRungSearchWindow'
  | 'isRungSurface'
  | 'isRungTooltip'
  | 'isSameArm'
  | 'isShiftZero'
  | 'isSurfaceTarget'
  | 'isWatermarkUnlockSurface'
  | 'isRelayDialogSurface'

const SCREEN_VALUES_INITIAL_CHILDREN: {
  readonly 'paletteDisplayStateMachine.shown': PaletteDisplayShownState
  readonly 'dualCursorModeStateMachine.on': DualCursorModeOnState
  readonly 'searchWindowDisplayStateMachine.shown': SearchWindowDisplayShownState
  readonly 'helpDisplayStateMachine.shown': HelpDisplayShownState
  readonly 'delayDiagnosisReportWindowDisplayStateMachine.shown': DelayDiagnosisReportWindowDisplayShownState
  readonly 'resourceListWindowDisplayStateMachine.shown': ResourceListWindowDisplayShownState
  readonly 'holidaySettingsWindowDisplayStateMachine.shown': HolidaySettingsWindowDisplayShownState
} = {
  'paletteDisplayStateMachine.shown': { kind: 'expanded' },
  'dualCursorModeStateMachine.on': { kind: 'placingCursorA' },
  'searchWindowDisplayStateMachine.shown': { kind: 'normal' },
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

const dialogDisplayStateMachine: { readonly initial: DialogDisplayState } = {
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

const searchWindowDisplayStateMachine: { readonly initial: SearchWindowDisplayState } = {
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

const scheduleDataTimeZoneDraftStateMachine: { readonly initial: ScheduleDataTimeZoneDraftState } = {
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
  currentDialogDisplayState: dialogDisplayStateMachine.initial,
  currentWatermarkDisplayState: watermarkDisplayStateMachine.initial,
  currentPropertiesPanelContentState: propertiesPanelContentStateMachine.initial,
  currentDualCursorModeState: dualCursorModeStateMachine.initial,
  currentScaleMessageDisplayState: scaleMessageDisplayStateMachine.initial,
  currentTooltipDisplayState: tooltipDisplayStateMachine.initial,
  currentSearchWindowDisplayState: searchWindowDisplayStateMachine.initial,
  currentHelpDisplayState: helpDisplayStateMachine.initial,
  currentLandingMarkDisplayState: landingMarkDisplayStateMachine.initial,
  currentDropCueDisplayState: dropCueDisplayStateMachine.initial,
  currentScheduleDataTimeZoneDraftState: scheduleDataTimeZoneDraftStateMachine.initial,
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
    const dialogDisplaySurfaceName =
      values.currentDialogDisplayState.kind === 'open' ? values.currentDialogDisplayState.surfaceName
      : null
    return (values.currentDialogDisplayState.kind === 'open') && (dialogDisplaySurfaceName !== event.surfaceName)
  },
  isFlowAwaitingAnswer: (values: ScreenValues): boolean => {
    const dialogDisplaySurfaceName =
      values.currentDialogDisplayState.kind === 'open' ? values.currentDialogDisplayState.surfaceName
      : null
    return (['U-56', 'U-61', 'U-72', 'U-73'] as readonly unknown[]).includes(dialogDisplaySurfaceName)
  },
  isFullScreen: (event: Extract<ScreenValuesEvent, { readonly type: 'fullScreenChanged' }>): boolean =>
    event.isFullScreen,
  isHelpTarget: (event: Extract<ScreenValuesEvent, { readonly type: 'surfaceCloseAsked' }>): boolean =>
    event.target === 'helpWindow',
  isNewStartDateEmpty: (event: Extract<ScreenValuesEvent, { readonly type: 'wholeScheduleShiftDateSettled' }>): boolean =>
    event.newStartDate === '',
  isOpenAccepted: (event: Extract<ScreenValuesEvent, { readonly type: 'fileDragEntered' }>): boolean =>
    event.isOpenAccepted,
  isOtherThanShownBase: (event: Extract<ScreenValuesEvent, { readonly type: 'baseTimeZoneChosen' }>): boolean =>
    event.isOtherThanShownBase,
  isPanelTarget: (event: Extract<ScreenValuesEvent, { readonly type: 'surfaceCloseAsked' }>): boolean =>
    event.target === 'panel',
  isProceeding: (event: Extract<ScreenValuesEvent, { readonly type: 'watermarkUnlockAnswered' | 'relayDialogAnswered' }>): boolean =>
    event.isProceeding,
  isRungArmed: (event: Extract<ScreenValuesEvent, { readonly type: 'escapePressed' }>): boolean =>
    event.rung === 'armed',
  isRungDelayDiagnosisReport: (event: Extract<ScreenValuesEvent, { readonly type: 'escapePressed' }>): boolean =>
    event.rung === 'delayDiagnosisReport',
  isRungDualCursor: (event: Extract<ScreenValuesEvent, { readonly type: 'escapePressed' }>): boolean =>
    event.rung === 'dualCursorMode',
  isRungHelp: (event: Extract<ScreenValuesEvent, { readonly type: 'escapePressed' }>): boolean =>
    event.rung === 'helpWindow',
  isRungPropertiesPanel: (event: Extract<ScreenValuesEvent, { readonly type: 'escapePressed' }>): boolean =>
    event.rung === 'propertiesPanel',
  isRungResourceList: (event: Extract<ScreenValuesEvent, { readonly type: 'escapePressed' }>): boolean =>
    event.rung === 'resourceList',
  isRungSearchWindow: (event: Extract<ScreenValuesEvent, { readonly type: 'escapePressed' }>): boolean =>
    event.rung === 'searchWindow',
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
    const dialogDisplaySurfaceName =
      values.currentDialogDisplayState.kind === 'open' ? values.currentDialogDisplayState.surfaceName
      : null
    return dialogDisplaySurfaceName === 'U-60'
  },
  isRelayDialogSurface: (values: ScreenValues): boolean => {
    const dialogDisplaySurfaceName =
      values.currentDialogDisplayState.kind === 'open' ? values.currentDialogDisplayState.surfaceName
      : null
    return dialogDisplaySurfaceName === 'U-69'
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
      name: 'dialogDisplayStateMachine',
      holder: 'currentDialogDisplayState',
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
            { guard: [{ name: 'isAnotherSurface' }, { name: 'isFlowAwaitingAnswer' }], to: 'open', effect: { type: 'raiseNotification', reason: 'RS-27' } },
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
            { guard: [{ in: 'watermarkDisplayStateMachine.shown' }, { name: 'isWatermarkUnlockSurface', not: true }, { name: 'isFlowAwaitingAnswer' }], to: 'open', effect: { type: 'raiseNotification', reason: 'RS-27' } },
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
            { guard: [{ name: 'isWatermarkUnlockSurface' }], to: 'open', effect: { type: 'raiseNotification', reason: 'RS-41' } },
          ],
        },
        relayDialogAsked: {
          closed: [
            { to: 'open' },
          ],
          open: [
            { guard: [{ name: 'isRelayDialogSurface', not: true }, { name: 'isFlowAwaitingAnswer', not: true }], to: 'open', effect: 'tellFlowSurfaceClosed' },
            { guard: [{ name: 'isRelayDialogSurface', not: true }, { name: 'isFlowAwaitingAnswer' }], to: 'open', effect: { type: 'raiseNotification', reason: 'RS-27' } },
          ],
        },
        relayDialogAnswered: {
          open: [
            { guard: [{ name: 'isRelayDialogSurface' }, { name: 'isProceeding' }], to: 'open', effect: 'checkRelayAddress' },
            { guard: [{ name: 'isRelayDialogSurface' }, { name: 'isProceeding', not: true }], to: 'closed' },
          ],
        },
        relayAddressMatched: {
          open: [
            { guard: [{ name: 'isRelayDialogSurface' }], to: 'closed' },
          ],
        },
        relayAddressMismatched: {
          open: [
            { guard: [{ name: 'isRelayDialogSurface' }], to: 'open', effect: { type: 'raiseNotification', reason: 'RS-99' } },
          ],
        },
        relayDialogWithdrawn: {
          open: [
            { guard: [{ name: 'isRelayDialogSurface' }], to: 'closed' },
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
            { guard: [{ in: 'dialogDisplayStateMachine.open' }, { name: 'isWatermarkUnlockSurface' }], to: 'hidden' },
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
      name: 'searchWindowDisplayStateMachine',
      holder: 'currentSearchWindowDisplayState',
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
        searchWindowMinimizeToggled: {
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
        searchWindowMaximizeToggled: {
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
        searchWindowClosePressed: {
          shown: [
            { to: 'hidden' },
          ],
        },
        escapePressed: {
          'shown.normal': [
            { guard: [{ name: 'isRungSearchWindow' }], to: 'hidden' },
          ],
          'shown.maximized': [
            { guard: [{ name: 'isRungSearchWindow' }], to: 'hidden' },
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
      name: 'scheduleDataTimeZoneDraftStateMachine',
      holder: 'currentScheduleDataTimeZoneDraftState',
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
        timeShiftApplied: {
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
        wholeScheduleShiftApplied: {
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
    documentReplacedByAnother: [
      {},
    ],
    themePreferenceChosen: [
      { effect: 'storeThemePreference' },
    ],
    guideCursorEntryPressed: [
      { effect: 'storeGuideCursorMode' },
    ],
    propertiesPanelWidthPxSettled: [
      { effect: 'storePropertiesPanelWidthPx' },
    ],
    helpEntryPressed: [
      { guard: [{ in: 'helpDisplayStateMachine.hidden' }] },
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
    isProceeding: (_values, event) => SCREEN_VALUES_GUARDS.isProceeding(event as Extract<ScreenValuesEvent, { readonly type: 'watermarkUnlockAnswered' | 'relayDialogAnswered' }>),
    isRungArmed: (_values, event) => SCREEN_VALUES_GUARDS.isRungArmed(event as Extract<ScreenValuesEvent, { readonly type: 'escapePressed' }>),
    isRungDelayDiagnosisReport: (_values, event) => SCREEN_VALUES_GUARDS.isRungDelayDiagnosisReport(event as Extract<ScreenValuesEvent, { readonly type: 'escapePressed' }>),
    isRungDualCursor: (_values, event) => SCREEN_VALUES_GUARDS.isRungDualCursor(event as Extract<ScreenValuesEvent, { readonly type: 'escapePressed' }>),
    isRungHelp: (_values, event) => SCREEN_VALUES_GUARDS.isRungHelp(event as Extract<ScreenValuesEvent, { readonly type: 'escapePressed' }>),
    isRungPropertiesPanel: (_values, event) => SCREEN_VALUES_GUARDS.isRungPropertiesPanel(event as Extract<ScreenValuesEvent, { readonly type: 'escapePressed' }>),
    isRungResourceList: (_values, event) => SCREEN_VALUES_GUARDS.isRungResourceList(event as Extract<ScreenValuesEvent, { readonly type: 'escapePressed' }>),
    isRungSearchWindow: (_values, event) => SCREEN_VALUES_GUARDS.isRungSearchWindow(event as Extract<ScreenValuesEvent, { readonly type: 'escapePressed' }>),
    isRungSurface: (_values, event) => SCREEN_VALUES_GUARDS.isRungSurface(event as Extract<ScreenValuesEvent, { readonly type: 'escapePressed' }>),
    isRungTooltip: (_values, event) => SCREEN_VALUES_GUARDS.isRungTooltip(event as Extract<ScreenValuesEvent, { readonly type: 'escapePressed' }>),
    isSameArm: (values, event) => SCREEN_VALUES_GUARDS.isSameArm(values, event as Extract<ScreenValuesEvent, { readonly type: 'armEntryPressed' }>),
    isShiftZero: (_values, event) => SCREEN_VALUES_GUARDS.isShiftZero(event as Extract<ScreenValuesEvent, { readonly type: 'timeShiftAmountSettled' }>),
    isSurfaceTarget: (_values, event) => SCREEN_VALUES_GUARDS.isSurfaceTarget(event as Extract<ScreenValuesEvent, { readonly type: 'surfaceCloseAsked' }>),
    isWatermarkUnlockSurface: (values, _event) => SCREEN_VALUES_GUARDS.isWatermarkUnlockSurface(values),
    isRelayDialogSurface: (values, _event) => SCREEN_VALUES_GUARDS.isRelayDialogSurface(values),
  },
})

type ScreenValuesTableParts = {
  readonly carried: {
    readonly 'dialogDisplayStateMachine.open': (values: ScreenValues, event: Extract<ScreenValuesEvent, { readonly type: 'surfaceEntryPressed' | 'surfaceRaisedByFlow' | 'watermarkEntryPressed' | 'watermarkUnlockAnswered' | 'watermarkUnlockMismatched' | 'relayDialogAsked' | 'relayDialogAnswered' | 'relayAddressMismatched' }>) => Pick<ScreenValuesStateCarried, 'surfaceName'>
    readonly 'dualCursorModeStateMachine.on': (values: ScreenValues, event: Extract<ScreenValuesEvent, { readonly type: 'dualCursorEntryPressed' | 'dualCursorPlaced' }>) => Pick<ScreenValuesStateCarried, 'dualCursor'>
    readonly 'landingMarkDisplayStateMachine.shown': (values: ScreenValues, event: Extract<ScreenValuesEvent, { readonly type: 'continuationMarkClicked' | 'searchJumpLanded' }>) => Pick<ScreenValuesStateCarried, 'landedBy' | 'landedRelatedTasks' | 'landedLink'> & Partial<Pick<ScreenValuesStateCarried, 'landedTarget'>>
  }
  readonly effects: EffectBuilders<ScreenValues, ScreenValuesEvent, ScreenValuesEffect, {
    readonly storeScreenLanguage: 'screenLanguageChosen'
    readonly writeHelpLanguage: 'helpLanguageChosen'
    readonly writeProgressStep: 'progressMarkerPressed'
    readonly storeThemePreference: 'themePreferenceChosen'
    readonly storeGuideCursorMode: 'guideCursorEntryPressed'
    readonly storePropertiesPanelWidthPx: 'propertiesPanelWidthPxSettled'
    readonly askBrowserForFullScreen: 'fullScreenEntryPressed'
    readonly tellFlowSurfaceClosed: 'surfaceEntryPressed' | 'surfaceRaisedByFlow' | 'surfaceCloseAsked' | 'escapePressed' | 'watermarkEntryPressed' | 'relayDialogAsked'
    readonly matchWatermarkUnlock: 'watermarkUnlockAnswered'
    readonly checkRelayAddress: 'relayDialogAnswered'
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
    readonly screenLanguageChosen: (branch: RootBranch<ScreenValuesGuardName, ScreenValuesEffect>, values: ScreenValues, event: Extract<ScreenValuesEvent, { readonly type: 'screenLanguageChosen' }>, after: ScreenValues) => Partial<Pick<ScreenValues, 'screenLanguage' | 'helpLanguage' | 'rememberedActuals' | 'themePreference' | 'guideCursorMode' | 'propertiesPanelWidthPx'>>
    readonly helpLanguageChosen: (branch: RootBranch<ScreenValuesGuardName, ScreenValuesEffect>, values: ScreenValues, event: Extract<ScreenValuesEvent, { readonly type: 'helpLanguageChosen' }>, after: ScreenValues) => Partial<Pick<ScreenValues, 'screenLanguage' | 'helpLanguage' | 'rememberedActuals' | 'themePreference' | 'guideCursorMode' | 'propertiesPanelWidthPx'>>
    readonly progressMarkerPressed: (branch: RootBranch<ScreenValuesGuardName, ScreenValuesEffect>, values: ScreenValues, event: Extract<ScreenValuesEvent, { readonly type: 'progressMarkerPressed' }>, after: ScreenValues) => Partial<Pick<ScreenValues, 'screenLanguage' | 'helpLanguage' | 'rememberedActuals' | 'themePreference' | 'guideCursorMode' | 'propertiesPanelWidthPx'>>
    readonly documentReplacedByAnother: (branch: RootBranch<ScreenValuesGuardName, ScreenValuesEffect>, values: ScreenValues, event: Extract<ScreenValuesEvent, { readonly type: 'documentReplacedByAnother' }>, after: ScreenValues) => Partial<Pick<ScreenValues, 'screenLanguage' | 'helpLanguage' | 'rememberedActuals' | 'themePreference' | 'guideCursorMode' | 'propertiesPanelWidthPx'>>
    readonly themePreferenceChosen: (branch: RootBranch<ScreenValuesGuardName, ScreenValuesEffect>, values: ScreenValues, event: Extract<ScreenValuesEvent, { readonly type: 'themePreferenceChosen' }>, after: ScreenValues) => Partial<Pick<ScreenValues, 'screenLanguage' | 'helpLanguage' | 'rememberedActuals' | 'themePreference' | 'guideCursorMode' | 'propertiesPanelWidthPx'>>
    readonly guideCursorEntryPressed: (branch: RootBranch<ScreenValuesGuardName, ScreenValuesEffect>, values: ScreenValues, event: Extract<ScreenValuesEvent, { readonly type: 'guideCursorEntryPressed' }>, after: ScreenValues) => Partial<Pick<ScreenValues, 'screenLanguage' | 'helpLanguage' | 'rememberedActuals' | 'themePreference' | 'guideCursorMode' | 'propertiesPanelWidthPx'>>
    readonly propertiesPanelWidthPxSettled: (branch: RootBranch<ScreenValuesGuardName, ScreenValuesEffect>, values: ScreenValues, event: Extract<ScreenValuesEvent, { readonly type: 'propertiesPanelWidthPxSettled' }>, after: ScreenValues) => Partial<Pick<ScreenValues, 'screenLanguage' | 'helpLanguage' | 'rememberedActuals' | 'themePreference' | 'guideCursorMode' | 'propertiesPanelWidthPx'>>
    readonly helpEntryPressed: (branch: RootBranch<ScreenValuesGuardName, ScreenValuesEffect>, values: ScreenValues, event: Extract<ScreenValuesEvent, { readonly type: 'helpEntryPressed' }>, after: ScreenValues) => Partial<Pick<ScreenValues, 'screenLanguage' | 'helpLanguage' | 'rememberedActuals' | 'themePreference' | 'guideCursorMode' | 'propertiesPanelWidthPx'>>
    readonly dualCursorEntryPressed: (branch: RootBranch<ScreenValuesGuardName, ScreenValuesEffect>, values: ScreenValues, event: Extract<ScreenValuesEvent, { readonly type: 'dualCursorEntryPressed' }>, after: ScreenValues) => Partial<Pick<ScreenValues, 'screenLanguage' | 'helpLanguage' | 'rememberedActuals' | 'themePreference' | 'guideCursorMode' | 'propertiesPanelWidthPx'>>
  }
}
// </generated>

// Why: the generated parts type stays a local type; the five files read it to type their parts.
export type { ScreenValuesTableParts }

export type ScreenStep = Step<ScreenValues, ScreenValuesEffect>

export type EventOf<T extends ScreenValuesEvent['type']> = Extract<ScreenValuesEvent, { readonly type: T }>

// Why: what the five part files read; they take it as an argument because this file imports them (no import cycle).
export interface ScreenFileTools {
  readonly SCREEN_VALUES_GUARDS: typeof SCREEN_VALUES_GUARDS
}

const NO_REMEMBERED_ACTUALS: Readonly<Record<number, RememberedActual>> = Object.freeze({})

export const emptyScreenValues: ScreenValues = {
  ...SCREEN_VALUES_INITIAL_AXES,
  screenLanguage: null,
  helpLanguage: null,
  rememberedActuals: NO_REMEMBERED_ACTUALS,
  themePreference: 'light',
  guideCursorMode: 'none',
  propertiesPanelWidthPx: null,
}

export type ToggleableWindowKey =
  | 'currentSearchWindowDisplayState'
  | 'currentHelpDisplayState'
  | 'currentDelayDiagnosisReportWindowDisplayState'
  | 'currentResourceListWindowDisplayState'
  | 'currentHolidaySettingsWindowDisplayState'

// Spec: RG-16, HN-2, T-335
/** @purity pure */
export function isToolWindowOpenIn(values: ScreenValues, key: ToggleableWindowKey): boolean {
  const display = values[key]
  return display.kind === 'shown' && display.child.kind !== 'minimized'
}

// Spec: S-99g, HN-1, HN-2, HN-3
/** @purity pure */
export function isHelpStandingIn(values: ScreenValues): boolean {
  return isToolWindowOpenIn(values, 'currentHelpDisplayState')
}

// Why: the guard language's calendarDraftRefusals (WC-10); an untouched draft carries none.
/** @purity pure */
function calendarDraftRefusals(calendarDraft: CalendarDraft | null): readonly CalendarDraftRefusal[] {
  return calendarDraft === null ? [] : calendarDraftRefusalsOf(calendarDraft)
}

const SCREEN_FILE_TOOLS: ScreenFileTools = { SCREEN_VALUES_GUARDS }

const PARTS_OF_FILES = [
  screenWindowsPartsOf(SCREEN_FILE_TOOLS),
  screenSurfacesPartsOf(SCREEN_FILE_TOOLS),
  screenDraftsPartsOf(SCREEN_FILE_TOOLS),
  screenArmingAndCursorsPartsOf(SCREEN_FILE_TOOLS),
  screenDisplayPartsOf(SCREEN_FILE_TOOLS),
] as const

// Why: each file holds the parts of the events it lists; the five together are the region's parts, and the type refuses a missing one.
const SCREEN_PARTS: ScreenValuesTableParts = {
  carried: { ...PARTS_OF_FILES[0].carried, ...PARTS_OF_FILES[1].carried, ...PARTS_OF_FILES[2].carried, ...PARTS_OF_FILES[3].carried, ...PARTS_OF_FILES[4].carried },
  effects: { ...PARTS_OF_FILES[0].effects, ...PARTS_OF_FILES[1].effects, ...PARTS_OF_FILES[2].effects, ...PARTS_OF_FILES[3].effects, ...PARTS_OF_FILES[4].effects },
  root: { ...PARTS_OF_FILES[0].root, ...PARTS_OF_FILES[1].root, ...PARTS_OF_FILES[2].root, ...PARTS_OF_FILES[3].root, ...PARTS_OF_FILES[4].root },
}

// Spec: SF-2, SF-8, SF-12, T-280
/** @purity pure */
export function stepScreenValues(values: ScreenValues, event: ScreenValuesEvent): ScreenStep {
  return stepByTable(REGION_TABLE, SCREEN_PARTS, values, armEntryShapeChecked(event))
}
