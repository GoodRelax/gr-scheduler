// File: SingleHtmlShell: SingleHtmlShell frame loop: holds the current values and computes table T-068 once per frame.
// @unit      UF-48   (docs/spec/05-07-design.md, table T-075)
// @component SingleHtmlShell, layer Framework (table T-062)
// @purity    non-pure

import type { Document } from '../../entity/document-model/document/document'
import type { FixLogRow } from '../../entity/document-model/schedule/schedule'
import type { DocumentSettings } from '../../entity/document-model/document-settings/document-settings'
import { SETTINGS_CONSTANTS } from '../../entity/document-model/document-settings/document-settings'
import {
  escapeTarget,
  type DualCursorSide,
  type EscapeTarget,
  type WindowName,
} from '../../entity/document-model/screen-state/screen-state'
import { emptySelection, selectionWith, selectionWithinSchedule } from '../../entity/document-model/selection/selection'
import type { ItemRef, Selection } from '../../entity/document-model/selection/selection'
import {
  emptyHistory,
  NOT_STORED_LIMITS,
  type HistoryLimits,
} from '../../entity/document-model/edit-history/edit-history'
import {
  dateTextOf,
  delayDiagnosticsReportRows,
  diagnosedMarkerRowsOf,
  scheduleViolations,
  standardTimeZoneKeyForSystem,
  utcOffsetOfKey,
  textOfDay,
  textOfDayEnd,
  textOfDayStart,
  type CalendarDay,
  type DelayDiagnosticsReport,
  type ScheduleData,
  type StandardTimeZoneKey,
} from '../../entity/document-model/schedule/schedule'
import {
  answersAtPointer,
  grabSizesOf,
  itemAtPointer,
  pointerWalkOf,
  selectionWithinDrawnTaskGroups,
  type Hit,
  type PointerAnswers,
  type PointerWalk,
} from '../../entity/layout-engine/item-hit-area/item-hit-area'
import {
  drawnTipLanePercentsOf,
  geometryFromLayout,
  type ScheduleGeometry,
  type ParentTaskFamilies,
} from '../../entity/layout-engine/schedule-geometry/schedule-geometry'
import {
  fixedFitSpanOf,
  groupDepthLimit,
  hasRoomBelowPinsIn,
  layoutFromSchedule,
  shownSpanOf,
  taskPlacement,
  type ScheduleLayout,
} from '../../entity/layout-engine/schedule-layout/schedule-layout'
import {
  displayScaleFractionOf,
  drawnSettingsOf,
  regionAtPointer,
  regionsFromScreen,
  type ScreenEnvironment,
  type ScreenRect,
  type ScreenRegions,
} from '../../entity/layout-engine/screen-regions/screen-regions'
import {
  applyDocumentChange,
  replaceDocument,
  type ChangeAudience,
  type DocumentCommand,
  type DocumentHolder,
  type HeldDocument,
  type PlanRefusal,
  type Refusal,
  type ReplacementCall,
  type ReplacementRefusal,
  type ReplaceOutcome,
  type WriteMoment,
} from '../../use-case/apply-document-change/apply-document-change'
import {
  confirmationOwedBy,
  searchJumpReachOf,
  searchJumpWrites,
  searchJumpCommands,
  listsOf,
  settingsOf,
  NOT_STORED_ZOOM_BOUNDS,
  type SettingsLimits,
} from '../../use-case/edit-document/edit-document'
import {
  NOTICE_DISPLAY_OF_REASON,
  NOTICE_MANNER_OF_REASON,
  advanceScreenSession,
  calendarCommandOf,
  emptyScreenSession,
  emptySearchPanelSession,
  tableViewOf,
  isHelpStandingIn,
  isWindowStandingIn,
  type FileFlowImportAnswer,
  type FileFlowOpenRoute,
  type FileFlowOwedAction,
  type FileFlowQuestion,
  type FileFlowSurfaceName,
  type FileFlowWriteForm,
  type FileOperationState,
  type NoticeReason,
  type PressedOn,
  type PropertiesSubject,
  type ScreenSession,
  type ScreenValues,
  type ScreenValuesEvent,
  type SearchPanelSession,
  type TableView,
  type VisibilityTable,
  type SessionEffect,
  type SessionEvent,
  type StandingNotice,
} from '../../use-case/advance-screen-session/advance-screen-session'
import {
  importDocument,
  type OpenChoice,
} from '../../use-case/import-document/import-document'
import { emptyChangeWatchers, notifyChangeWatchers } from '../../use-case/notify-change-watchers/notify-change-watchers'
import { delayDiagnosisOf } from '../../use-case/run-delay-diagnostics/run-delay-diagnostics'
import { logAgentChangeTakenBack } from './page-log'
import { watermarkOpenedByOf } from '../../use-case/show-confidential-schedule/show-confidential-schedule'
import { documentStampedAt } from '../../use-case/save-and-share-document/save-and-share-document'
import type { installAgentApi } from '../../adapter/agent-api-endpoint/agent-api-endpoint'
import {
  type AppShellSource,
  type ExchangeFormat,
} from '../../adapter/document-codec/document-codec'
import {
  type DocumentFileFault,
  type DocumentFileFaultReason,
  type FileStore,
} from '../../adapter/file-gateway/file-gateway'
import {
  exportPng,
  type ExportScene,
  type RasterFaultReason,
  type Rasterizer,
} from '../../adapter/image-exporter/image-exporter'
import {
  commandFromInput,
  diagnosisRowAskedOf,
  markerOperatedTaskUidOf,
  escapeContextOf,
  isCombo,
  isLandingMarkKeptBy,
  isTypedIntoSearchWord,
  pressedRowOf,
  screenEventFromInput,
  selectionFromInput,
  fitWrites,
  grabScrollTopOf,
  zoomEntranceEndsOf,
  NOT_STORED_ZOOM_STEP,
  type HumanInput,
  type InputAction,
  type InputContext,
  type PointerInput,
  type PointerPress,
  type SpentEntranceSituation,
} from '../../adapter/input-command-translator/input-command-translator'
import {
  DEFAULT_TASK_GROUP_NAME,
  horizontalWholeOf,
  nextSearchPanelTextSizeStep,
  rulerWeekdayWords,
  searchPanelAfterFilterChange,
  searchPanelAfterFilterEntry,
  searchPanelWithColumnWidth,
  OPENED_DELAY_DIAGNOSTICS_REPORT,
  delayDiagnosticsReportWithInput,
  delayDiagnosticsReportShowingRow,
  delayDiagnosticsReportWithColumnWidth,
  delayDiagnosticsReportWithFilterClosed,
  resourceListAfterFilterChange,
  resourceListListedUidsOf,
  resourceListWithColumnWidth,
  resourceListWithFilterClosed,
  OPENED_RESOURCE_LIST,
  HOLIDAY_SETTINGS_SURFACE,
  holidaySettingsAfterEntry,
  type HolidaySettingsWindowState,
  type DelayDiagnosticsReportWindow,
  type TableWindowState,
  drawnTaskGroupBoxesOf,
  windowBoxAfterGrab,
  windowPlaceOf,
  DEFAULT_WINDOW_PLACE,
  type WindowPlace,
  type WindowShown,
  searchPanelWithFilterClosed,
  searchPanelWithFilterOpened,
  searchPanelWithTableViewsCleared,
  screenViewFromRegions,
  scrollExtentOf,
  verticalWholeOf,
  panelFacesOf,
  type DisplayLanguage,
  type ExportFormatId,
  type HorizontalWhole,
  type IconId,
  type PanelFace,
  type RaisedConfirmation,
  type RaisedNotice,
  type ScreenPart,
  type ScreenSurface,
  type ScreenView,
  type ScreenViewReadings,
  type SearchFilterChange,
  type VerticalWhole,
  imageToJsonPromptText,
  imageToJsonSchemaFile,
  converterAddress,
} from '../../adapter/screen-renderer/screen-renderer'
import { jumpLandingRingOf, marqueeOverlaySvg, svgFromSchedule, themeHueDegreesOf, type SvgSurface } from '../../adapter/svg-renderer/svg-renderer'
import {
  writeClipboard,
  type Clipboard,
} from '../../adapter/clipboard-gateway/clipboard-gateway'
import {
  clearBrowserStoredForReset,
  readBrowserStored,
  isStartupAgentApiEnabled,
  startupDisplayLanguage,
  startupThemePreference,
  writeBrowserStored,
} from './browser-stored-values'
import {
  pointerImageOf,
  pressedPointerShapeOf,
  type Grabbed,
  type PointerRow,
  type PointerShape,
  type ShowPointerShape,
} from './pointer-shape'
import { copyForPaste, landCopyDrag, pasteWhatWasCopied } from './copy-and-paste'
import {
  DELAY_DIAGNOSTICS_REPORT_SURFACE,
  answerDelayDiagnosticsReportEntry,
  delayFixTablesKeeper,
  type DelayFixTables,
  type DelayFixTelling,
  jumpLandingOf,
  withoutDelayFixes,
} from './delay-diagnostics-report-window'
import {
  answerOpenChoice,
  answerSettledFormat,
  askToOpenDroppedFile,
  documentFileFlowOf,
  NO_FILE_SAVED,
  pageBuildVersionUtc,
  takeInHandedDocument,
  OPEN_ROUTE_FROM_CHOOSER,
  OPEN_ROUTE_REOPEN,
  type CarriedFixBundle,
} from './document-file-flow'
import {
  askTimeShift,
  askWholeScheduleShift,
  baseChangeCommandsOf,
  drainFieldEditNotices,
  isTimeShiftWrite,
  isWholeScheduleShiftWrite,
  issueCalendarCommand,
  fieldFocusRetriesOf,
  isEditingFieldIn,
  isCreatedNameEndedIn,
  isFieldFocusWanted,
  noteChoiceMoved,
  spendFieldCommit,
  tryWantedFieldBeforeInput,
  FIELD_ROW_OF_IN_PLACE_TARGET,
} from './field-entry'
import { frameClockWakesOf, noticeTimersOf, repeatTimesOfHeldEntry } from './frame-clock-wakes'
import {
  heldPropertyPanelWidthOf,
  isLeavingTaskGroupArea,
  marqueeRect,
  previewOfHeldPress,
  tentativeDependencyOf,
} from './held-press-preview'
import { beneathPictureHoldOf } from './beneath-picture-hold'
import { parentTaskHoldOf } from './parent-task-hold'
import { shownTasksHoldOf, type ShownTasksHold, type TableViewChanges, type TableViewsHeld } from './shown-tasks-hold'
import {
  RESOURCE_LIST_SURFACE,
  answerTableWindowEntry,
  tableWindowReopened,
  type ResourceListWindow,
} from './resource-list-window'
import {
  interactionRecorderOf,
  isRecordingInteractionsIn,
  recordFrame,
  recordHappening,
  recordLine,
} from './interaction-record'
import { taskGroupBandCeilingCacheOf } from './task-group-band-ceiling-cache'
import startupTemplateManifest from './startup-template-manifest.json'
import { runSessionEffects, type EffectRunners } from './session-effects'
import { firstRowIdOf, heldViewPlaceOf, scrollPlaceOf, type ScrollPlace } from './view-place'
import { answerWatermarkUnlock, matchWatermarkUnlock } from './watermark-unlock'

export { isStartupAgentApiEnabled, startupDisplayLanguage, startupThemePreference } from './browser-stored-values'
export { pointerImageOf, pointerRowOf } from './pointer-shape'
export type { PointerFacing, PointerRow, PointerShape, ShowPointerShape } from './pointer-shape'
export { WATERMARK_UNLOCK_DIGEST } from './watermark-unlock'
export { copiedForPasteOf, isPasteRefusedFor } from './copy-and-paste'
export { FOCUS_ON_DOCUMENT_BODY } from './interaction-record'
export { OPEN_ROUTE_FROM_DROP } from './document-file-flow'

export const GREATEST_KNOWN_SCHEMA_VERSION: string = startupTemplateManifest.schemaVersion

export interface FrameEnvironment {
  readonly width: number
  readonly height: number
  readonly appHeaderHeight: number
  readonly scrollbarThickness: number
  readonly taskGroupControlsHeightPx?: number
  readonly commandPaletteBandPx?: { readonly width: number; readonly height: number }
}

// Spec: OP-10, FR-055
// Why: the zoom the picture draws away from the stored one, as the editDocumentSettings set that keeps it.
export interface UnstoredZoom {
  readonly dayWidthPx: number
  readonly verticalZoom: { readonly ratio: number }
}

export interface FrameValues {
  readonly regions: ScreenRegions
  readonly layout: ScheduleLayout
  readonly geometry: ScheduleGeometry
  readonly settingsMeasuredWith: DocumentSettings
  readonly isPictureAtStoredZoom: boolean
  readonly unstoredZoom: UnstoredZoom | null
  readonly shownDepth?: number
}

export type HeldDocumentCall = Extract<ReplacementCall, { readonly row: 'RD-6' }>

/** @purity pure */
function zoomContextOf(frame: FrameValues): Pick<InputContext, 'isPictureAtStoredZoom' | 'shownDepth'> {
  const isPictureAtStoredZoom = frame.isPictureAtStoredZoom
  return frame.shownDepth === undefined ? { isPictureAtStoredZoom } : { isPictureAtStoredZoom, shownDepth: frame.shownDepth }
}

type AgentApiWiring = Parameters<typeof installAgentApi>[0]

export interface HandedImport {
  readonly incoming: Document
  readonly format: ExchangeFormat
  readonly byteLength: number
  readonly unreadColumns: readonly string[]
  readonly isNewerFormat: boolean
  readonly recountedCount?: number
}

export type AgentApiSeams = Omit<AgentApiWiring, 'writerName' | 'schemaVersion'>

export type StartupNoticeReason = Extract<
  NoticeReason,
  'RS-15' | 'RS-21' | 'RS-25' | 'RS-26' | 'RS-48' | 'RS-51' | 'RS-63' | 'RS-64' | 'RS-67' | 'RS-90'
>

export interface FrameLoop {
  hasUnsavedEdits(): boolean
  holdDocument(call: HeldDocumentCall): void
  resize(env: FrameEnvironment): void
  settleFirstFrameEnvironment(env: FrameEnvironment): void
  // Trap: asked before the watcher hears the happening; changing any state here
  // makes IN-4a read a screen that has already moved on.
  /** @purity non-pure */
  isBrowserDefaultStopped(input: HumanInput): boolean
  /** @purity non-pure */
  receiveInput(input: HumanInput): void
  current(): FrameValues | null
  document(): Document
  themePreference(): ScreenValues['themePreference']
  /** @purity semi-pure-mutable */
  exportScene(): ExportScene | null
  /** @purity semi-pure-mutable */
  agentApiSeams(): AgentApiSeams
  /** @purity non-pure */
  watchAgentApiEnabling(watch: (isEnabled: boolean) => void): void
  /** @purity non-pure */
  raiseStartupNotice(reason: StartupNoticeReason, affectedCount?: number | null): void
  /** @purity non-pure */
  fullScreenChanged(isFullScreen: boolean): void
  /** @purity non-pure */
  pressContinued(): void
  /** @purity non-pure */
  fileDropped(): void
  /** @purity non-pure */
  fileDragMoved(isOver: boolean): void
}

export interface FullScreenHost {
  isFullScreen(): boolean
  requestFullScreen(): Promise<void>
  exitFullScreen(): Promise<void>
}

export interface ScreenWiring {
  readonly surface: ScreenSurface
  readonly language: DisplayLanguage
  readonly themePreference?: ScreenValues['themePreference']
  // Trap: optional, so a host that omits it leaves MK-13 half done with nothing to say so.
  // Why: only false (the focus did not enter) asks again; a host that cannot tell answers otherwise.
  readonly focusPropertyField?: (row: string) => unknown
  readonly readWatermarkUnlockAnswer?: () => string
  // Trap: answers a row ID or FOCUS_ON_DOCUMENT_BODY, never the field's contents (FR-102 MUST NOT).
  readonly readFocusPosition?: () => string
  readonly readFocusedWindow?: () => WindowName | null
  readonly isFocusInPropertiesPanel?: () => boolean
  // Trap: reading takes the changes, in the order the host raised them.
  readonly readSearchFilterChanges?: () => readonly SearchFilterChange[]
  readonly readDelayDiagnosticsReportInput?: () => {
    readonly word: string | null
    readonly changes: readonly SearchFilterChange[]
  }
  readonly readResourceListInput?: () => {
    readonly word: string | null
    readonly changes: readonly SearchFilterChange[]
  }
}

export interface FrameLoopHands {
  readSession(): ScreenSession
  readValues(): FrameValues | null
  readEnvironment(): FrameEnvironment
  readPressed(): PointerPress | null
  sendToSession(event: SessionEvent, frame: FrameValues | null): void
  readHeld(): HeldDocument
  isFrameOwed(): boolean
  readonly screen: ScreenWiring | undefined
  readonly clipboard: Clipboard | undefined
  ask(): void
  runFrame(): void
  raiseNotice(reason: NoticeReason, affectedCount: number | null): void
  writeDocument(commands: readonly DocumentCommand[], frame: FrameValues, isSettlingFieldCommit?: boolean): void
  settingsLimitsOf(frame: FrameValues | null): SettingsLimits
  collectInputContext(frame: FrameValues, isNoticeStanding?: boolean): InputContext
  isPropertiesPanelOnScreen(): boolean
  readonly files: FileStore | undefined
  readonly rasterizer: Rasterizer | undefined
  readonly appShell: AppShellSource | undefined
  sendFromFlow(event: SessionEvent): void
  endFileOperation(ended: SessionEvent): void
  raiseFileFault(fault: DocumentFileFault): void
  replaceHeldDocument(call: ReplacementCall): boolean
  exportScene(): ExportSceneWithCapStop | null
}

const BYTES_PER_MEGABYTE = 1024 * 1024

const MS_PER_SECOND = 1000

export const HISTORY_LIMITS: HistoryLimits = {
  maxSteps: NOT_STORED_LIMITS['S-94'],
  // Trap: S-95 is in megabytes; read as bytes, every write collapses the history to one step.
  maxTotalSizeBytes: NOT_STORED_LIMITS['S-95'] * BYTES_PER_MEGABYTE,
}

const ESCAPE_KEY = 'Esc'
const ENTER_KEY = 'Enter'

const GUIDE_CURSOR_NONE = 'none'

const SCREEN_LANGUAGE_ENTRY: IconId = 'IC-21'
const HELP_LANGUAGE_ENTRY: IconId = 'IC-128'
const MILESTONE_LIST_ENTRY: IconId = 'IC-50'
const PALETTE_MINIMIZE_ENTRY: IconId = 'IC-75'
const INTERACTION_RECORD_ENTRY: IconId = 'IC-76'
const CONFIRMATION_PROCEED_ANSWER = 'proceed'

const CONFIRMATION_PROCEED_KEY = 'Y'
const CONFIRMATION_CANCEL_KEY = 'N'

// Spec: NT-7
/** @purity pure */
function isConfirmationAnswerKey(key: string): boolean {
  return key === CONFIRMATION_PROCEED_KEY || key === CONFIRMATION_CANCEL_KEY
}

const NEW_DOCUMENT_ENTRY: IconId = 'IC-98'

const PALETTE_GRAB_BAND_ENTRY: IconId = 'IC-53'

const CLOSE_SURFACE_ENTRY: IconId = 'IC-52'

const PROPERTIES_PANEL_SURFACE = 'Properties Panel'

const SEARCH_PANEL_SURFACE = 'Search Window'

const REPORT_RESTORE_ENTRY: IconId = 'IC-131'

const HELP_MODAL_SURFACE = 'Help Window'

const SEARCH_WORD_ROW = 'SV-2'

const SEARCH_FIELD_ROWS: ReadonlySet<string> = new Set([SEARCH_WORD_ROW, 'SV-7'])

const SEARCH_TASKS_ENTRY: IconId = 'IC-118'
const SEARCH_COMMENT_BOXES_ENTRY: IconId = 'IC-119'
const SEARCH_TEXT_SIZE_ENTRY: IconId = 'IC-127'
const SEARCH_FILTER_ENTRY: IconId = 'IC-122'
const SEARCH_CLEAR_ENTRY: IconId = 'IC-153'

const DELAY_DIAGNOSTICS_ENTRY: IconId = 'IC-107'
const RE_DIAGNOSE_ENTRY: IconId = 'IC-168'
const PROGRESS_MARKER_ENTRY: IconId = 'IC-40'

type DelayDiagnosticsDrawing = NonNullable<Parameters<typeof geometryFromLayout>[6]>

interface HeldDelayDiagnostics {
  readonly of: Document
  readonly report: DelayDiagnosticsReport
  readonly drawing: DelayDiagnosticsDrawing
  readonly reportTaskUids: ReadonlySet<number>
  readonly markedTaskUids: ReadonlySet<number>
  readonly fixLogAtRun: ReadonlySet<FixLogRow>
}

const NO_MARKED_TASKS: ReadonlySet<number> = new Set()

// Spec: FR-130, FR-133, PE-8, T-315, S-3, IMPS-545, IMPS-549
// Why: made only on a run (IC-107, IC-168), never on an edit.
/** @purity pure */
function delayDiagnosticsOf(document: Document, fixLogAtRun: ReadonlySet<FixLogRow>): HeldDelayDiagnostics {
  const report = delayDiagnosisOf(document)
  const symbolByUid = new Map(diagnosedMarkerRowsOf(report, document.scheduleData))
  const reportTaskUids = new Set(delayDiagnosticsReportRows(report, document.scheduleData).map((row) => row.taskUid))
  return { of: document, report, drawing: { shown: true, symbolByUid }, reportTaskUids, markedTaskUids: new Set(symbolByUid.keys()), fixLogAtRun }
}

// Spec: IMPS-560
/** @purity pure */
function heldAfterMarkerOperated(held: HeldDelayDiagnostics | null, taskUid: number | null): HeldDelayDiagnostics | null {
  if (held === null || taskUid === null || !held.markedTaskUids.has(taskUid)) return held
  const symbolByUid = new Map(held.drawing.symbolByUid)
  symbolByUid.delete(taskUid)
  return { ...held, drawing: { ...held.drawing, symbolByUid }, markedTaskUids: new Set(symbolByUid.keys()) }
}

type DelayFixSubjectKey = Pick<FixLogRow, 'fixRow' | 'findingRow' | 'taskUid' | 'column'>

// Spec: RW-16, FR-130, FR-155
/** @purity pure */
function proposalsNotIssuedSinceRun<R extends DelayFixSubjectKey>(proposals: readonly R[], log: readonly FixLogRow[], logAtRun: ReadonlySet<FixLogRow>): readonly R[] {
  const issued = log.filter((one) => !logAtRun.has(one))
  if (issued.length === 0) return proposals
  const isIssued = (row: R): boolean =>
    issued.some((one) => one.fixRow === row.fixRow && one.findingRow === row.findingRow && one.taskUid === row.taskUid && one.column === row.column)
  return proposals.filter((row) => !isIssued(row))
}

type GeometryArguments = Parameters<typeof geometryFromLayout>

interface PictureInputs {
  readonly schedule: GeometryArguments[0]
  readonly settings: DocumentSettings
  readonly regions: ScreenRegions
  readonly taskGroupControlsHeightPx: number | undefined
  readonly selection: Selection
  readonly dualCursor: GeometryArguments[5]
  readonly delayDiagnostics: DelayDiagnosticsDrawing | undefined
  readonly parentTaskFamilies: ParentTaskFamilies | null
  readonly shownTaskUids: ReadonlySet<number> | null
}

interface DrawnPicture {
  readonly inputs: PictureInputs
  readonly layout: ScheduleLayout
  readonly geometry: ScheduleGeometry
}

/** @purity pure */
export function isSameRecord(
  a: object,
  b: object,
  isSame: (x: unknown, y: unknown, key: string) => boolean = Object.is,
): boolean {
  if (a === b) return true
  const right = b as Readonly<Record<string, unknown>>
  const fields = Object.entries(a)
  if (fields.length !== Object.keys(right).length) return false
  return fields.every(([key, value]) => Object.hasOwn(right, key) && isSame(value, right[key], key))
}

/** @purity pure */
export function isSameScreenRegions(a: ScreenRegions, b: ScreenRegions): boolean {
  return isSameRecord(a, b, (x, y) => isSameRecord(x as object, y as object))
}

// Spec: FR-046, GR-16
// Why: a Status Line drag writes only statusDate, which no layout reads; a new layout re-asks the zoom ends.
/** @purity pure */
function isSameScheduleApartFromStatusDate(a: Document['scheduleData'], b: Document['scheduleData']): boolean {
  return isSameRecord(a, b, (x, y, key) =>
    key === 'project'
      ? isSameRecord(x as object, y as object, (p, q, field) => field === 'statusDate' || Object.is(p, q))
      : Object.is(x, y))
}

// Trap: the settings and the regions are new objects on every frame; compared by identity, nothing is ever held.
/** @purity pure */
function isSameLayoutInputs(a: PictureInputs, b: PictureInputs): boolean {
  return (
    a.shownTaskUids === b.shownTaskUids &&
    a.taskGroupControlsHeightPx === b.taskGroupControlsHeightPx &&
    isSameScheduleApartFromStatusDate(a.schedule, b.schedule) &&
    isSameRecord(a.settings, b.settings) &&
    isSameScreenRegions(a.regions, b.regions)
  )
}

/** @purity pure */
function isSamePictureInputs(a: PictureInputs, b: PictureInputs): boolean {
  return (
    a.schedule === b.schedule &&
    a.selection === b.selection &&
    a.dualCursor === b.dualCursor &&
    a.delayDiagnostics === b.delayDiagnostics &&
    a.parentTaskFamilies === b.parentTaskFamilies &&
    isSameLayoutInputs(a, b)
  )
}

// Why: the same objects come back while no input moved, so the pointer walk held per drawn geometry is not rebuilt.
/** @purity pure */
function drawnPictureOf(held: DrawnPicture | null, inputs: PictureInputs): DrawnPicture {
  if (held !== null && isSamePictureInputs(held.inputs, inputs)) return held
  const { schedule, settings, regions } = inputs
  const layout = held !== null && isSameLayoutInputs(held.inputs, inputs)
    ? held.layout
    : layoutFromSchedule(schedule, settings, regions, undefined, inputs.taskGroupControlsHeightPx, inputs.shownTaskUids)
  const geometry = geometryFromLayout(
    schedule, settings, layout, regions, inputs.selection, inputs.dualCursor, inputs.delayDiagnostics,
    inputs.parentTaskFamilies,
  )
  return { inputs, layout, geometry }
}

type ZoomEntranceEnds = ReturnType<typeof zoomEntranceEndsOf>

interface HeldZoomEnds {
  readonly document: Document
  readonly layout: ScheduleLayout
  readonly regions: ScreenRegions
  readonly taskGroupControlsHeightPx: number | undefined
  readonly isPictureAtStoredZoom: boolean
  readonly ends: ZoomEntranceEnds
}

// Why: the view place only shifts task groups and days; it changes no task group's height, order or the stored zoom.
const VIEW_PLACE_FIELDS: ReadonlySet<string> = new Set<keyof DocumentSettings>([
  'scrollPosition',
])

/** @purity pure */
function isSameApartFromViewPlace(a: DocumentSettings, b: DocumentSettings): boolean {
  return isSameRecord(a, b, (x, y, key) => VIEW_PLACE_FIELDS.has(key) || Object.is(x, y))
}

// Trap: away from the stored zoom the drawn zoom is a fit read off the drawn layout, so only then is the layout a key.
/** @purity pure */
function isSameZoomEndsInputs(held: HeldZoomEnds, now: Omit<HeldZoomEnds, 'ends'>): boolean {
  if (held.isPictureAtStoredZoom !== now.isPictureAtStoredZoom) return false
  if (!now.isPictureAtStoredZoom) return held.document === now.document && held.layout === now.layout
  return (
    held.document.scheduleData === now.document.scheduleData &&
    held.taskGroupControlsHeightPx === now.taskGroupControlsHeightPx &&
    isSameApartFromViewPlace(settingsOf(held.document), settingsOf(now.document)) &&
    isSameScreenRegions(held.regions, now.regions)
  )
}

// Why: the ends lay the task groups out again; a pan moves the layout every frame but none of what they read.
/** @purity non-pure */
function zoomEntranceEndsHoldOf() {
  let held: HeldZoomEnds | null = null
  return /** @purity non-pure */ (
    frame: FrameValues,
    document: Document,
    taskGroupControlsHeightPx: number | undefined,
    contextOf: (frame: FrameValues) => InputContext,
  ): ZoomEntranceEnds => {
    const { layout, regions, isPictureAtStoredZoom } = frame
    const now = { document, layout, regions, taskGroupControlsHeightPx, isPictureAtStoredZoom }
    if (held !== null && isSameZoomEndsInputs(held, now)) return held.ends
    const ends = zoomEntranceEndsOf(contextOf(frame))
    held = { ...now, ends }
    return ends
  }
}

// Spec: PTD-1
/** @purity pure */
function followedPressOf(press: PointerPress | null, input: HumanInput, isFollowing: boolean): PointerPress | null {
  if (!isFollowing || press === null || input.kind !== 'pointer' || input.phase !== 'move') return press
  const isDragged = press.on === null ? press.pressRow === 'PTD-1' : press.on.scrollbarAxis !== undefined
  return isDragged ? { ...press, followedTo: { x: input.x, y: input.y } } : press
}

/** @purity pure */
function stackSafetyCapToldAfter(told: string | null, layout: ScheduleLayout): { readonly told: string | null; readonly isNew: boolean } {
  const capStop = layout.stackSafetyCapReached
  if (capStop === null) return { told: null, isNew: false }
  return { told: capStop.taskGroupId, isNew: told !== capStop.taskGroupId }
}

const SEARCH_HIT_JUMPED: ScreenValuesEvent = { type: 'searchHitJumped' }

const PINNED_TASK_GROUPS_LEAVE_NO_ROOM_REASON: NoticeReason = 'RS-66'

type SearchJumpCell = NonNullable<ScreenPart['searchJumpTarget']>

export const EXPORT_CHOOSER_ROW = 'U-54'

export const WATERMARK_UNLOCK_ROW = 'U-60'

const ESCAPE_SURFACE: ScreenValuesEvent = { type: 'escapePressed', rung: 'surface' }
const ESCAPE_PROPERTIES_PANEL: ScreenValuesEvent = { type: 'escapePressed', rung: 'propertiesPanel' }
const ESCAPE_ARMED: ScreenValuesEvent = { type: 'escapePressed', rung: 'armed' }
const ESCAPE_HELP: ScreenValuesEvent = { type: 'escapePressed', rung: 'helpModal' }
const ESCAPE_SEARCH_PANEL: ScreenValuesEvent = { type: 'escapePressed', rung: 'searchPanel' }
const ESCAPE_DUAL_CURSOR: ScreenValuesEvent = { type: 'escapePressed', rung: 'dualCursorMode' }
const ESCAPE_TOOLTIP: ScreenValuesEvent = { type: 'escapePressed', rung: 'tooltip' }
const HOLIDAY_SETTINGS_WINDOW_CLOSED: ScreenValuesEvent = { type: 'holidaySettingsWindowClosed' }
// Why: the last rung asks the browser the same as the IC-11 press.
const ESCAPE_FULL_SCREEN: ScreenValuesEvent = { type: 'fullScreenEntryPressed' }
const PANEL_CLOSE_ASKED: ScreenValuesEvent = { type: 'surfaceCloseAsked', target: 'panel' }
const HINT_TARGET_CHANGED: ScreenValuesEvent = { type: 'hintTargetChanged' }
const LANDING_MARK_CLEAR_ASKED: ScreenValuesEvent = { type: 'landingMarkClearAsked' }
const NEWEST_NOTICE_DISMISS_ASKED: SessionEvent = { type: 'newestNoticeDismissAsked' }
const DOCUMENT_REPLACED: SessionEvent = { type: 'documentReplaced' }
// Why: only an open that replaces and a fresh start drop the screen drafts; undo, merge and writes keep them (T-280).
const DOCUMENT_REPLACED_BY_OPEN_OR_NEW: SessionEvent = { type: 'documentReplacedByOpenOrNew' }
const OPEN_OR_NEW_ROWS: ReadonlySet<ReplacementCall['row']> = new Set(['RD-4', 'RD-7'])
const TIME_SHIFT_LANDED: SessionEvent = { type: 'timeShiftLanded' }
const WHOLE_SCHEDULE_SHIFT_LANDED: SessionEvent = { type: 'wholeScheduleShiftLanded' }
const POINTER_RELEASED: SessionEvent = { type: 'pointerReleased' }
const PRESS_INTERRUPTED: SessionEvent = { type: 'pressInterrupted' }
export const ENTRY_REPEAT_TIME_ELAPSED: SessionEvent = { type: 'entryRepeatTimeElapsed' }
const TASK_GROUP_GRAB_TRAVEL_PASSED: SessionEvent = { type: 'taskGroupGrabTravelPassed' }
const DOCUMENT_EDIT_LANDED: SessionEvent = { type: 'documentEditLanded', isBackToSavedDocument: false }
const DOCUMENT_BACK_TO_SAVED: SessionEvent = { type: 'documentEditLanded', isBackToSavedDocument: true }
export const CHOICE_MOVED: SessionEvent = { type: 'choiceMoved' }
export const FIELD_FOCUS_WITHDRAWN: SessionEvent = { type: 'fieldFocusWithdrawn' }
const SELECTION_CLEARED: SessionEvent = { type: 'selectionCleared' }
const SELECTION_ESCAPE_PRESSED: SessionEvent = { type: 'selectionEscapePressed', rung: 'selection' }
const SELECTION_SETTLE_KEY_PRESSED: SessionEvent = { type: 'selectionSettleKeyPressed' }
const INTERACTION_RECORD_TOGGLED: SessionEvent = { type: 'interactionRecordToggled' }
const AGENT_API_ENTRY_PRESSED: SessionEvent = { type: 'agentApiEntryPressed' }
// Why: null for the open road's rows, which land as documentOpenLanded with the choice they carry.
const LANDING_OF_REPLACEMENT_ROW: Readonly<Record<ReplacementCall['row'], SessionEvent | null>> = {
  'RD-1': DOCUMENT_EDIT_LANDED,
  'RD-2': DOCUMENT_EDIT_LANDED,
  'RD-3': null,
  'RD-4': null,
  'RD-6': { type: 'startupDocumentHeld' },
  'RD-7': { type: 'newDocumentLanded' },
}

/** @purity pure */
function landingOfReplacement(row: ReplacementCall['row'], isBackToSavedDocument: boolean): SessionEvent | null {
  const landing = LANDING_OF_REPLACEMENT_ROW[row]
  return landing === DOCUMENT_EDIT_LANDED && isBackToSavedDocument ? DOCUMENT_BACK_TO_SAVED : landing
}

const UNSAVED_MARK_DROPPING_EVENTS: ReadonlySet<SessionEvent['type']> = new Set([
  'documentFileSaved',
  'documentOpenLanded',
  'newDocumentLanded',
  'startupDocumentHeld',
])

// Spec: IMPS-979
/** @purity pure */
function documentAtUnsavedMarkDrop(event: SessionEvent, after: ScreenSession, held: Document, kept: Document): Document {
  if (!UNSAVED_MARK_DROPPING_EVENTS.has(event.type)) return kept
  return after.fileFlow.unsavedEditsState.kind === 'nothingUnsaved' ? held : kept
}
export const AGENT_DOCUMENT_HANDED: SessionEvent = { type: 'agentDocumentHanded' }
export const DOCUMENT_OPEN_FAILED: SessionEvent = { type: 'documentOpenFailed' }

// Spec: FR-076, U-62, OP-14, T-290
// Why: the start-up reading lands with what it counted, as an opened file does; no name, no choice of its own.
/** @purity pure */
function startupReadingLanded(reason: NoticeReason, count: number | null): SessionEvent {
  const reportedCounts = [{ reason, count: count ?? 1 }]
  return { type: 'documentOpenLanded', droppedTaskNames: [], missingTaskNames: [], reportedCounts, openedFileName: null, openChoice: 'replace' }
}
export const DOCUMENT_FILE_WRITE_ENDED: SessionEvent = { type: 'documentFileWriteEnded' }
const SAVE_WRITE_FORM: FileFlowWriteForm = { kind: 'save' }

const ESCAPE_RUNG_EVENTS: { readonly [R in EscapeTarget]: ScreenValuesEvent | null } = {
  notice: null,
  textEntry: null,
  confirmation: null,
  surface: ESCAPE_SURFACE,
  gesture: null,
  searchPanel: ESCAPE_SEARCH_PANEL,
  helpModal: ESCAPE_HELP,
  delayDiagnosisReport: null,
  resourceList: null,
  holidaySettings: HOLIDAY_SETTINGS_WINDOW_CLOSED,
  propertiesPanel: ESCAPE_PROPERTIES_PANEL,
  armed: ESCAPE_ARMED,
  selection: null,
  dualCursorMode: ESCAPE_DUAL_CURSOR,
  tooltip: ESCAPE_TOOLTIP,
  fullScreen: ESCAPE_FULL_SCREEN,
}

const FULL_SCREEN_REFUSED_REASON: NoticeReason = 'RS-59'

const BROWSER_STORAGE_REFUSED_REASON: NoticeReason = 'RS-92'

export const CONFIRMATION_MANNER = 'NT-7'

const PERCENT_PER_WHOLE = 100

// Spec: FR-035, S-236
// Why: the scale message names the display scale as a percent; the document holds it as a ratio (absent: 1).
/** @purity pure */
function displayScalePercentOf(settings: DocumentSettings): number {
  return Math.round((settings.displayScaleRatio ?? 1) * PERCENT_PER_WHOLE)
}

// Spec: FR-133, FR-049
/** @purity pure */
function withProgressMarksShown(settings: DocumentSettings): DocumentSettings {
  return { ...settings, scheduleCanvasElements: { ...settings.scheduleCanvasElements, isProgressStatusMarkVisible: true } }
}

// Trap: spelled as dom-input-source.ts delivers them; Tab moves the focus the person's way.
export const FIELD_FOCUS_WITHDRAWING_KEYS: ReadonlySet<string> = new Set([ESCAPE_KEY, 'Tab'])

export type ConfirmationQuestion = FileFlowQuestion['question']

const DISCARD_QUESTION: ConfirmationQuestion = 'QN-5'

const GRS_RESET_ENTRY: IconId = 'IC-139'
const GRS_RESET_QUESTION: ConfirmationQuestion = 'QN-11'

const AGENT_OPEN_FILE_ASKED: SessionEvent = {
  type: 'changeQuestionRaised',
  question: { manner: CONFIRMATION_MANNER, question: 'QN-17', items: [] },
  owedAction: { kind: 'openDocumentFile' },
}

const NOTICE_REASON_OF_FILE_FAULT: Readonly<
  Record<DocumentFileFaultReason, NoticeReason | null>
> = {
  canceled: null,
  permissionLost: 'RS-1',
  noOpenedFile: 'RS-2',
  unavailable: 'RS-3',
  notUtf8: 'RS-4',
  notAnOverwriteTarget: 'RS-5',
}

const NOTICE_REASON_OF_WRITE_REFUSAL: Readonly<
  Record<PlanRefusal['reason'] | ReplacementRefusal['reason'], NoticeReason | null>
> = {
  staleStamp: 'RS-6',
  dragInProgress: 'RS-7',
  inPlaceEditInProgress: 'RS-8',
  questionInProgress: 'RS-27',
  noticeDeliveryInProgress: 'RS-9',
  refused: 'RS-10',
  importRefused: null,
  // Why: only the Agent API names a writer on RD-1 / RD-2 (AM-9, AM-10); its refusal goes back to the caller.
  noStepToMove: null,
  notOwnStep: null,
}

interface RefusalSituation {
  readonly reason: NoticeReason
  readonly command: string | null
  readonly rule: string
  readonly reasonCategory?: Refusal['reasonCategory']
}

const REFUSAL_SITUATIONS: readonly RefusalSituation[] = [
  { reason: 'RS-54', command: 'CM-106', rule: 'FR-083' },
  { reason: 'RS-55', command: null, rule: 'HM-4' },
  { reason: 'RS-56', command: 'CM-36', rule: 'FR-009', reasonCategory: 'bothEndsAreOneTask' },
  { reason: 'RS-57', command: null, rule: 'IV-1' },
  { reason: 'RS-58', command: 'CM-6', rule: 'FR-012' },
  { reason: 'RS-58', command: 'CM-105', rule: 'FR-012' },
  { reason: 'RS-58', command: 'CM-111', rule: 'FX-1' },
  { reason: 'RS-82', command: null, rule: 'IV-2' },
  { reason: 'RS-83', command: null, rule: 'IV-6' },
  { reason: 'RS-84', command: null, rule: 'IV-9' },
  { reason: 'RS-85', command: null, rule: 'IV-11' },
  { reason: 'RS-86', command: null, rule: 'IV-12' },
  { reason: 'RS-87', command: null, rule: 'IV-14' },
  { reason: 'RS-88', command: null, rule: 'IV-21' },
]

// Spec: IMPS-338, IMPS-1422, IMPS-1125, IMPS-1130
/** @purity pure */
function situationReasonOf(one: Refusal): NoticeReason | null {
  for (const situation of REFUSAL_SITUATIONS) {
    if (situation.rule !== one.rule) continue
    if (situation.command !== null && situation.command !== one.command) continue
    if (situation.reasonCategory !== undefined && situation.reasonCategory !== one.reasonCategory) {
      continue
    }
    return situation.reason
  }
  return null
}

// Spec: T-233, WS-3, RS-10, RW-17, IMPS-1130
/** @purity pure */
export function noticeReasonOfRefusals(refusals: readonly Refusal[]): NoticeReason {
  const first = refusals.length > 0 ? situationReasonOf(refusals[0] as Refusal) : null
  return first !== null && refusals.every((one) => situationReasonOf(one) === first) ? first : 'RS-10'
}

/** @purity pure */
function reasonOfWriteRefusal(refusal: PlanRefusal | ReplacementRefusal): NoticeReason | null {
  if (refusal.step === 'WS-3' && refusal.reason === 'refused') return noticeReasonOfRefusals(refusal.refusals)
  return NOTICE_REASON_OF_WRITE_REFUSAL[refusal.reason]
}

const RECOUNTED_PERCENT_COMPLETE_REASON: NoticeReason = 'RS-52'

export const HEIGHT_CEILING_REASON: NoticeReason = 'RS-43'

const PROMPT_COPIED_REASON: NoticeReason = 'RS-65'

const COPY_REFUSED_REASON: NoticeReason = 'RS-15'

const PICTURE_COPIED_REASON: NoticeReason = 'RS-68'

export const NOTICE_REASON_OF_RASTER_FAULT: Readonly<Record<RasterFaultReason, NoticeReason>> = {
  unsupported: 'RS-42',
  tooLarge: 'RS-43',
  rasterFailed: 'RS-42',
}

export const SEAM_ABSENT_REASON: NoticeReason = 'RS-3'

const NO_WORKING_WEEKDAY_REASON: Extract<NoticeReason, 'RS-21'> = 'RS-21'

export const STACK_SAFETY_CAP_REASON: NoticeReason = 'RS-24'

export const NOTHING_TO_DO_REASON: NoticeReason = 'RS-27'

const NOTICE_REASON_OF_SPENT_ENTRANCE: Readonly<
  Record<SpentEntranceSituation, NoticeReason>
> = {
  noFoldedTaskGroupBelow: 'RS-28',
  noUnfoldedTaskGroupBelow: 'RS-29',
  taskGroupIsOpenWithNoHiddenChild: 'RS-30',
  noFoldedTaskGroupAtAll: 'RS-31',
  noUnfoldedTaskGroupAtAll: 'RS-32',
  onlyOneOfPlanAndActualShown: 'RS-33',
  noTaskChosenToAlignWith: 'RS-34',
  noTaskGroupToPutTheAnnotationOn: 'RS-44',
  taskGroupIsAtTheDeepestLevel: 'RS-46',
  barShapeReleasedWithoutADrag: 'RS-53',
  milestoneCannotBeAParent: 'RS-69',
  derivedParentCannotBePicked: 'RS-70',
}

const NO_WORKING_WEEKDAY_INVARIANT = 'IV-17'

// Spec: FR-088, IV-17
/** @purity pure */
export function noWorkingWeekdayReason(document: Document): StartupNoticeReason | null {
  const violated = scheduleViolations(document.scheduleData, settingsOf(document)).some(
    (one) => one.row === NO_WORKING_WEEKDAY_INVARIANT,
  )
  return violated ? NO_WORKING_WEEKDAY_REASON : null
}

export const OPEN_CHOOSER_ROW: FileFlowSurfaceName = 'U-56'

const OPEN_CHOICE_OF_ENTRY: Readonly<Record<IconId, OpenChoice>> = {
  'IC-71': 'replace',
  'IC-72': 'merge',
  'IC-73': 'baseline',
}

const DIFFERENCE_REVIEW_ROW: FileFlowSurfaceName = 'U-61'

const FLOW_SURFACE_ROWS: ReadonlySet<string> = new Set<FileFlowSurfaceName>([OPEN_CHOOSER_ROW, DIFFERENCE_REVIEW_ROW, 'U-62'])

const MERGE_MAPPING_OF_ENTRY: Readonly<Record<IconId, MergeMapping>> = {
  'IC-95': { kind: 'allSame' },
  'IC-96': { kind: 'allDifferent' },
  'IC-97': { kind: 'cancelImport' },
}

// Spec: IMPS-1818, IMPS-1819
/** @purity pure */
function paletteCornerOf(
  draggedTo: { readonly x: number; readonly y: number } | null,
  regions: ScreenRegions,
  env: FrameEnvironment,
): { readonly x: number; readonly y: number } {
  if (draggedTo !== null) return draggedTo
  const band = bandSizeOf(env)
  const corner = { x: regions.taskGroupArea.x + regions.taskGroupArea.width - band.width, y: regions.taskGroupArea.y }
  return paletteCornerInWindow(corner, band, windowSizeOf(env))
}

// Spec: FR-053, GR-19
/** @purity pure */
function windowSizeOf(env: FrameEnvironment): { readonly width: number; readonly height: number } {
  return { width: env.width, height: env.height }
}

// Spec: FR-053, GR-19, IMPS-1813, IMPS-1814, IMPS-1815, IMPS-1816
// Why: only the band's own box must stay inside the window; the rest of the palette may sit
// off-screen, since its size is content's to decide (S-135a note).
/** @purity pure */
export function paletteCornerInWindow(
  corner: { readonly x: number; readonly y: number },
  bandSize: { readonly width: number; readonly height: number },
  windowSize: { readonly width: number; readonly height: number },
): { readonly x: number; readonly y: number } {
  const maxX = Math.max(0, windowSize.width - bandSize.width)
  const maxY = Math.max(0, windowSize.height - bandSize.height)
  return {
    x: Math.min(Math.max(corner.x, 0), maxX),
    y: Math.min(Math.max(corner.y, 0), maxY),
  }
}

// Why: the size comes from dom-screen-surface.ts's own measurement (commandPaletteBandPx, wired
// the way appHeaderHeight is); 0 until the first report, never a guessed number.
/** @purity pure */
function bandSizeOf(env: FrameEnvironment): { readonly width: number; readonly height: number } {
  return env.commandPaletteBandPx ?? { width: 0, height: 0 }
}

type PanelShowing = 'selection' | 'documentSettings' | null

export type MergeCandidateLine = NonNullable<ScreenViewReadings['mergeCandidates']>[number]
export type MergeChoices = NonNullable<Parameters<typeof importDocument>[0]['merge']>
export type MergeMapping = NonNullable<MergeChoices['mapping']>

interface ScreenViewReadingsTaken {
  readonly openedFileName: string | null
  readonly fileSavedAt: string | null
  readonly fileSavedByteLength: number | null
  readonly isAgentApiEnabled: boolean
  readonly themePreference: ScreenValues['themePreference']
  readonly pointer: { readonly x: number; readonly y: number } | null
  readonly pointerRestedMs: number
  readonly hintTargetDwellMs: number
  readonly iconUnderPointer: IconId | null
  readonly isPointerOnHelp?: boolean
  readonly isPointerOnSearchPanel?: boolean
  readonly hintHolderUnderPointer: HintHolder | null
  readonly iconRowUnderPointer?: string | null
  readonly commandPaletteAt: ScreenViewReadings['commandPaletteAt']
  readonly taskGroupGrabbedAt: Pick<Extract<InputAction, { readonly kind: 'followTaskGroupGrab' }>, 'taskGroupId' | 'landing'> | null
  readonly isRecordingInteractions: boolean
  readonly selectedTaskGroupIds: readonly string[]
  readonly selectedResourceUids: readonly number[]
  readonly confirmation: RaisedConfirmation | null
  readonly mergeCandidates: readonly MergeCandidateLine[]
  readonly unreadColumns: readonly string[]
  readonly droppedTaskNames: readonly (string | null)[]
  readonly missingTaskNames: ScreenSession['fileFlow']['missingTaskNames']
  readonly reportedCounts?: ScreenSession['fileFlow']['reportedCounts']
  readonly notices: readonly RaisedNotice[]
  readonly canUndo?: boolean
  readonly canRedo?: boolean
  readonly zoomEntranceEnds?: ZoomEntranceEnds
  readonly searchPanel?: SearchPanelSession
  readonly resourceList?: ResourceListWindow | null
  readonly drawnTaskUids?: ReadonlySet<number> | null
  readonly windowPlaces?: NonNullable<ScreenViewReadings['windowPlaces']>
  readonly isDelayDiagnosticsShown?: boolean
  readonly isDelayDiagnosticsReportOpen?: boolean
  readonly isParentTaskLinksShown?: boolean
  readonly parentTaskChoice?: NonNullable<ScreenViewReadings['parentTaskChoice']> | null
  readonly jumpRipple?: ScreenViewReadings['jumpRipple']
  readonly buildVersionUtc?: string | null
}

/** @purity pure */
function screenViewReadingsOf(
  held: Document,
  regions: ScreenRegions,
  layout: ScheduleLayout,
  heldWhole: HeldWholes | null,
  taken: ScreenViewReadingsTaken,
): ScreenViewReadings {
  const { canUndo, canRedo, ...carried } = taken
  return {
    ...carried,
    themeHue: themeHueDegreesOf(settingsOf(held)),
    taskGroupBoxes: drawnTaskGroupBoxesOf(layout, regions),
    placedTaskGroupIds: layout.taskGroups.map((taskGroup) => taskGroup.taskGroupId),
    placedTaskGroups: layout.taskGroups,
    shownSpan: shownSpanTextsOf(layout, regions),
    taskGroupPanelDrawnWidth: regions.taskGroupPanel.width,
    scrollExtent: scrollExtentOf(layout, regions, {
      horizontal: heldWhole?.horizontal ?? horizontalWholeOf(layout, regions),
      vertical: heldWhole?.vertical ?? verticalWholeOf(layout, regions),
    }),
    ...(canUndo === undefined ? {} : { canUndo }),
    ...(canRedo === undefined ? {} : { canRedo }),
  }
}

// Spec: FX-6
/** @purity pure */
function shownSpanTextsOf(layout: ScheduleLayout, regions: ScreenRegions): NonNullable<ScreenViewReadings['shownSpan']> | null {
  const shown = shownSpanOf(layout, regions.taskGroupArea)
  return shown === null ? null : { start: textOfDayStart(shown.start), finish: textOfDayEnd(shown.finish) }
}

interface HeldWholes {
  readonly horizontal: HorizontalWhole | null
  readonly vertical: VerticalWhole | null
}

// Spec: FR-052, GR-21, PE-8
/** @purity pure */
function measuredAtPress(
  frame: FrameValues,
): Pick<
  PointerPress,
  'propertyPanelWidthAtPress' | 'horizontalWholeAtPress' | 'verticalWholeAtPress' | 'layoutRowsAtPress' | 'geometryAtPress'
> {
  return {
    propertyPanelWidthAtPress: frame.regions.propertiesPanel.width,
    layoutRowsAtPress: frame.layout.taskGroups,
    geometryAtPress: frame.geometry,
    horizontalWholeAtPress: horizontalWholeOf(frame.layout, frame.regions),
    verticalWholeAtPress: verticalWholeOf(frame.layout, frame.regions),
  }
}

// Spec: GR-21
/** @purity pure */
function heldWholeOf(press: PointerPress | null): HeldWholes | null {
  const axis = press?.on?.scrollbarAxis
  if (press === null || axis === undefined) return null
  return {
    horizontal: axis === 'horizontal' ? press.horizontalWholeAtPress ?? null : null,
    vertical: axis === 'vertical' ? press.verticalWholeAtPress ?? null : null,
  }
}

// Spec: IMPS-1792
// Why: the startup values seat the initial screen; sent as events they would store S-99 on
// every start, which today's start never writes (FR-038).
/** @purity pure */
function startingSession(language: DisplayLanguage, themePreference: ScreenValues['themePreference']): ScreenSession {
  const screen: ScreenValues = {
    ...emptyScreenSession.screen,
    screenLanguage: language,
    helpLanguage: language,
    themePreference,
  }
  return { ...emptyScreenSession, screen }
}

// Spec: FR-080, EP-11, EP-12, EP-15, EP-16, EP-17, EP-18, EP-19, EP-20, EP-21, EP-22, EP-23, IMPS-958
/** @purity pure */
function pictureSessionOf(session: ScreenSession): ScreenSession {
  const now = session.screen
  const screen: ScreenValues = {
    ...emptyScreenSession.screen,
    screenLanguage: now.screenLanguage,
    helpLanguage: now.helpLanguage,
    themePreference: now.themePreference,
    paletteDisplayState: { kind: 'hidden' },
  }
  return { ...emptyScreenSession, screen }
}

/** @purity pure */
function dualCursorDrawnOf(
  session: ScreenSession,
  pointerAt: { readonly x: number; readonly y: number } | null,
): { readonly side: DualCursorSide; readonly x: number | null } | null {
  const side = dualCursorFollowingIn(session)
  return side === null ? null : { side, x: pointerAt === null ? null : pointerAt.x }
}

/** @purity pure */
export function openSurfaceNameIn(session: ScreenSession): string | null {
  const open = session.screen.openSurfaceState
  return open.kind === 'open' ? open.surfaceName : null
}

/** @purity pure */
export function dualCursorFollowingIn(session: ScreenSession): DualCursorSide | null {
  const mode = session.screen.dualCursorModeState
  if (mode.kind === 'off') return null
  return mode.child.kind === 'placingCursorA' ? 'cursorA' : 'cursorB'
}

// Why: never null here; startingSession seats the language before the first frame.
/** @purity pure */
function screenLanguageIn(session: ScreenSession): DisplayLanguage {
  return session.screen.screenLanguage ?? 'en'
}

// Spec: FR-051, TV-11, S-497, IMPS-1760
/** @purity pure */
function environmentForRegionsOf(environment: FrameEnvironment, propertyPanelWidth: number, isScheduleFiltered: boolean): ScreenEnvironment {
  const { width, height, appHeaderHeight, scrollbarThickness } = environment
  const topBandHeight = isScheduleFiltered ? NOT_STORED_SCHEDULE_FILTER_BAR_SIZES['S-497'] : 0
  return { width, height, appHeaderHeight, scrollbarThickness, propertyPanelWidth, topBandHeight }
}

// Spec: IMPS-1788, IMPS-1794
/** @purity pure */
function propertiesPanelWidthOf(session: ScreenSession, held: number | null): number {
  if (panelShowingIn(session) === null) return 0
  const width = held ?? session.screen.propertyPanelWidth ?? defaultPanelWidthOf(panelFacesIn(session))
  return Math.max(NOT_STORED_PROPERTIES_PANEL_FLOOR['S-248'], width)
}

// Spec: IMPS-1788, IMPS-1789, IMPS-68
// Why: several kinds shown at once open at the widest of their defaults; a subject that is gone, at the task's.
/** @purity pure */
function defaultPanelWidthOf(faces: readonly PanelFace[]): number {
  const sizes = NOT_STORED_PROPERTIES_PANEL_SIZES
  const widthOf: Readonly<Record<PanelFace, number>> = {
    documentSettings: sizes['S-171'],
    task: sizes['S-602'],
    taskGroup: sizes['S-603'],
    commentBox: sizes['S-604'],
    highlightBox: sizes['S-605'],
    dependency: sizes['S-606'],
  }
  return Math.max(...(faces.length === 0 ? ['task' as const] : faces).map((face) => widthOf[face]))
}

/** @purity pure */
function panelFacesIn(session: ScreenSession): readonly PanelFace[] {
  return panelFacesOf(session.screen.propertiesPanelContentState, selectedObjectsIn(session), session.selection.chosenTaskGroups)
}

// Spec: IMPS-1790, IMPS-1791
// Why: only another kind of content resets the width; the same kind, or shut and reopened on it, keeps it.
/** @purity pure */
function panelFaceWidthEventOf(session: ScreenSession, lastFaces: string | null): SessionEvent | null {
  const faces = panelFacesIn(session)
  const shown = faces.join()
  if (faces.length === 0 || shown === lastFaces) return null
  return { type: 'propertyPanelWidthSettled', propertyPanelWidth: defaultPanelWidthOf(faces) }
}

/** @purity pure */
export function panelShowingIn(session: ScreenSession): PanelShowing {
  const content = session.screen.propertiesPanelContentState.kind
  if (content === 'hidden') return null
  return content === 'selectionDisplayed' ? 'selection' : 'documentSettings'
}

// Spec: NT-3, T-286
/** @purity pure */
export function standingNoticesIn(session: ScreenSession): readonly StandingNotice[] {
  const onScreen = session.notices.noticeDisplayState
  return onScreen.kind === 'shown' ? onScreen.standing : []
}

/** @purity pure */
function resourcePruningOf(session: ScreenSession, schedule: Document['scheduleData']): readonly SessionEvent[] {
  const chosen = session.selection.chosenResources
  const kept = chosen.filter((uid) => listsOf(schedule).resources.some((one) => one.uid === uid))
  return kept.length === chosen.length ? [] : [{ type: 'resourcesPicked', chosenResources: kept }]
}

/** @purity pure */
function isDeliveringNoticesIn(session: ScreenSession): boolean {
  return session.notices.changeDeliveryState.kind === 'delivering'
}

/** @purity pure */
function importReportLinesIn(session: ScreenSession) {
  const { droppedTaskNames, missingTaskNames, reportedCounts } = session.fileFlow
  return { droppedTaskNames, missingTaskNames, reportedCounts }
}

// Spec: NT-5
/** @purity pure */
function raisedNoticesOf(session: ScreenSession): readonly RaisedNotice[] {
  return standingNoticesIn(session).map((one) => ({
    manner: NOTICE_MANNER_OF_REASON[one.reason as NoticeReason],
    reason: one.reason,
    affectedCount: one.affectedCount,
  }))
}

// Spec: NT-8, IN-4, SK-19, T-283
/** @purity pure */
function isNoticeDismissKey(input: HumanInput): boolean {
  if (input.kind !== 'key') return false
  return input.key === ESCAPE_KEY || (input.key === ENTER_KEY && isCombo(input.modifiers, false, false, false))
}

// Spec: EL-17, EL-18, UN-8
/** @purity pure */
function isLandingMarkClearedBy(
  input: HumanInput,
  session: ScreenSession,
  press: PointerPress | null,
  regions: ScreenRegions,
): boolean {
  if (session.screen.landingMarkDisplayState.kind !== 'shown') return false
  return !isLandingMarkKeptBy(input, press, regions)
}

// Spec: EL-16, EL-19, FR-098
/** @purity pure */
function landedLinkIn(session: ScreenSession): Parameters<typeof pointerWalkOf>[2] {
  const mark = session.screen.landingMarkDisplayState
  return mark.kind === 'shown' ? mark.landedLink : null
}

// Spec: EL-16, T-280
/** @purity pure */
function continuationMarkClickedOf(landed: NonNullable<ReturnType<typeof commandFromInput>['landingMarked']>): ScreenValuesEvent {
  const { predecessorUid, successorUid, landedTaskUid } = landed
  return { type: 'continuationMarkClicked', landedLink: { predecessorUid, successorUid }, landedTarget: { kind: 'task', taskUid: landedTaskUid } }
}

/** @purity pure */
function isRefusedPanelWidth(event: ScreenValuesEvent, frame: FrameValues): boolean {
  return event.type === 'propertyPanelWidthSettled' && !isLeavingTaskGroupArea(event.propertyPanelWidth, frame.regions)
}

// Why: the progress step and IC-138 (T-280) wait for the press to drop; their effects write, and WS-2 refuses a write mid-gesture.
const SENT_AFTER_PRESS_DROPS: ReadonlySet<ScreenValuesEvent['type']> = new Set(['progressMarkerPressed', 'calendarApplyEntryPressed'])

/** @purity pure */
function isSentBeforePressDrops(event: ScreenValuesEvent, frame: FrameValues): boolean {
  return !SENT_AFTER_PRESS_DROPS.has(event.type) && !isRefusedPanelWidth(event, frame)
}

/** @purity pure */
function historyStepsOf(
  replaceAt: (call: ReplacementCall, expectedStamp: Document['documentStamp']) => ReplaceOutcome,
): NonNullable<AgentApiWiring['historySteps']> {
  return {
    /** @purity non-pure */
    undoStep: (expectedStamp, writer) => replaceAt({ row: 'RD-1', writer }, expectedStamp),
    /** @purity non-pure */
    redoStep: (expectedStamp, writer) => replaceAt({ row: 'RD-2', writer }, expectedStamp),
  }
}

// Why: an Agent API write lands through the holder only; the screen's own writes send the event in writeDocument (FR-100).
/** @purity pure */
function agentHolderOf(holder: DocumentHolder, landed: () => void): DocumentHolder {
  return {
    /** @purity semi-pure-mutable */
    read(): HeldDocument {
      return holder.read()
    },
    /** @purity non-pure */
    replace(next: HeldDocument): void {
      const before = holder.read().document
      holder.replace(next)
      // Why: a write that left the document as it was raises no unsaved edits (FR-100, JDG-2421).
      if (next.document !== before) landed()
    },
  }
}

// Spec: IMPS-1958
/** @purity pure */
function taskGroupsWithinSchedule(session: ScreenSession, schedule: Document['scheduleData']): readonly string[] {
  const chosenTaskGroups = session.selection.chosenTaskGroups
  const kept = chosenTaskGroups.filter((taskGroupId) => listsOf(schedule).taskGroups.some((one) => one.id === taskGroupId))
  return kept.length === chosenTaskGroups.length ? chosenTaskGroups : kept
}

type PanelSubjectPick = 'objects' | 'taskGroups' | 'inferredFromShownPanel'

// Spec: IMPS-95
// Why: both selections stand at once (SK-19); a choice that moved the task groups alone was a task group pick, so the panel shows the task group.
/** @purity pure */
function subjectOfChoice(selection: Selection, taskGroupIds: readonly string[], session: ScreenSession, pick: PanelSubjectPick): PropertiesSubject | null {
  if (selection.items.length === 0 && taskGroupIds.length === 0) return null
  const content = session.screen.propertiesPanelContentState
  const heldTaskGroups = content.kind === 'selectionDisplayed' ? content.subject.taskGroupIds : []
  const hasTaskGroupsMoved = heldTaskGroups.length !== taskGroupIds.length || heldTaskGroups.some((one, at) => one !== taskGroupIds[at])
  const isTaskGroupPick = taskGroupIds.length > 0 && (pick === 'taskGroups' || (pick === 'inferredFromShownPanel' && hasTaskGroupsMoved))
  return { selection: isTaskGroupPick ? NO_OBJECTS_SELECTED : selection, taskGroupIds }
}

type ExportSceneWithCapStop = ExportScene & { readonly capStopTaskGroupId: string | null }

interface ExportView {
  readonly regions: ScreenRegions
  readonly settings: DocumentSettings
  readonly layout: ScheduleLayout
  readonly dualCursor: ScreenSession['screen']['dualCursor']
}

// Spec: FR-080, IX-4, T-068, IX-16, EL-15, IX-8, EP-8, IMPS-958
/** @purity pure */
function screenExportViewOf(
  document: Document,
  environment: FrameEnvironment,
  heldSettingsAt: (regions: ScreenRegions) => DocumentSettings,
  shownTaskUids: ReadonlySet<number> | null,
  dualCursor: ScreenSession['screen']['dualCursor'],
): ExportView {
  const regions = regionsFromScreen(environmentForRegionsOf(environment, 0, false), settingsOf(document))
  const settings = heldSettingsAt(regions)
  const layout = layoutFromSchedule(
    document.scheduleData,
    settings,
    regions,
    undefined,
    environment.taskGroupControlsHeightPx,
    shownTaskUids,
  )
  return { regions, settings, layout, dualCursor }
}

// Spec: IX-15
// Why: the picture is the four stacked sections only (JDG-1627): the screen's bottom padding (S-56)
// and scrollbar strip under the Task Group Lanes are cut, as the bar's thickness differs per machine.
/** @purity pure */
function regionsClosedUnderTaskGroupArea(regions: ScreenRegions): ScreenRegions {
  const taskGroupAreaBottom = regions.taskGroupArea.y + regions.taskGroupArea.height
  const closed = (rect: ScreenRect): ScreenRect => ({ ...rect, height: taskGroupAreaBottom - rect.y })
  return {
    ...regions,
    scheduleCanvas: closed(regions.scheduleCanvas),
    taskGroupPanel: closed(regions.taskGroupPanel),
    propertiesPanel: closed(regions.propertiesPanel),
  }
}

// Spec: IX-13, IX-14, IX-15, FX-1, FX-2, IX-16, EL-15, IMPS-950
// Why: the screen's own composition at the S-81 width with both panels shut; one layout run (5.5),
// laid against the S-217 height so no pinned task group is cut, then the canvas is closed under the last task group.
/** @purity pure */
function spanExportViewOf(
  document: Document,
  environment: FrameEnvironment,
  shownTaskUids: ReadonlySet<number> | null,
): ExportView | null {
  const stored = settingsOf(document)
  const span = fixedFitSpanOf(stored)
  if (span === null) return null
  const days = span.days
  const regionsAt = (height: number): ScreenRegions =>
    regionsFromScreen(
      environmentForRegionsOf({ ...environment, width: SETTINGS_CONSTANTS.exportCanvas.width, height }, 0, false),
      stored,
    )
  const reach = regionsAt(SETTINGS_CONSTANTS.exportCanvasHeightCap)
  const top = { leftEdgeDay: dateTextOf(span.start), topEdgeTaskGroupId: firstRowIdOf(document) ?? '' }
  const settings: DocumentSettings = {
    ...stored,
    dayWidthPx: reach.taskGroupArea.width / days / displayScaleFractionOf(stored),
    verticalZoom: { ...stored.verticalZoom, ratio: 1 },
    scrollPosition: { type: 'fixed', ...top, leftEdgeDayOffsetPercent: 0, topEdgeTaskGroupOffsetPercent: 0 },
  }
  const layout = layoutFromSchedule(
    document.scheduleData,
    settings,
    reach,
    undefined,
    environment.taskGroupControlsHeightPx,
    shownTaskUids,
  )
  const lastTaskGroupBottom = layout.taskGroups.reduce((bottom, taskGroup) => Math.max(bottom, taskGroup.y + taskGroup.height), reach.taskGroupArea.y)
  const belowTaskGroupArea = reach.scheduleCanvas.y + reach.scheduleCanvas.height - (reach.taskGroupArea.y + reach.taskGroupArea.height)
  return { regions: regionsClosedUnderTaskGroupArea(regionsAt(lastTaskGroupBottom + belowTaskGroupArea)), settings, layout, dualCursor: null }
}

interface ScreenEffectHands {
  readonly raiseNotice: (reason: NoticeReason) => void
  readonly storeScreenLanguage: (language: DisplayLanguage) => void
  readonly askBrowserForFullScreen: () => void
  readonly matchWatermarkUnlock: () => void
  readonly clearSelection: () => void
  readonly startScaleMessageTimer: () => void
  readonly startEntryRepeat: () => void
  readonly repeatHeldEntry: () => void
  readonly restorePaletteCorner: () => void
  readonly raiseFlowSurface: (surfaceName: FileFlowSurfaceName) => void
  readonly tellFlowSurfaceClosed: (surfaceName: string, frame: FrameValues | null) => void
  readonly writeProgressStep: (writes: readonly DocumentCommand[], frame: FrameValues | null) => void
  readonly readDocumentFile: (openRoute: FileFlowOpenRoute) => void
  readonly writeDocumentFile: (writeForm: FileFlowWriteForm) => void
  readonly importIncomingDocument: (answer: FileFlowImportAnswer) => void
  readonly discardIncomingDocument: () => void
  readonly answerOverwriteQuestion: (isProceeding: boolean) => void
  readonly carryOutOwedAction: (owedAction: FileFlowOwedAction, frame: FrameValues | null) => void
  readonly issueDelayFixBundle: (fixBundle: CarriedFixBundle, frame: FrameValues | null) => void
  readonly bringCreatedTaskGroupIntoSight: (taskGroupId: string) => void
  readonly beginInteractionRecord: () => void
  readonly handInteractionRecordToClipboard: () => void
  readonly storeAgentApiEnabling: () => void
  readonly focusSearchWord: () => void
  readonly raiseSearchPanel: () => void
  readonly issueBaseChangeCommand: (effect: Extract<SessionEffect, { readonly type: 'issueBaseChangeCommand' }>, frame: FrameValues | null) => void
  readonly raiseTimeShiftQuestion: (shiftMinutes: number, frame: FrameValues | null) => void
  readonly raiseWholeScheduleShiftQuestion: (newStartDate: string, frame: FrameValues | null) => void
  readonly issueCalendarCommand: (effect: Extract<SessionEffect, { readonly type: 'issueCalendarCommand' }>, frame: FrameValues | null) => void
}

// Spec: IMPS-1208, IMPS-1792, IMPS-1796
/** @purity pure */
function effectRunnersOf(hands: ScreenEffectHands): EffectRunners<SessionEffect> {
  return {
    raiseNotice: (effect) => hands.raiseNotice(effect.reason),

    storeScreenLanguage: (effect) => hands.storeScreenLanguage(effect.screenLanguage),
    // Why: the step already holds these in the screen values; FR-039, FR-048, FR-052 and DC-1 keep them nowhere else.
    writeHelpLanguage: () => undefined,
    storeThemePreference: () => undefined,
    storeGuideCursorMode: () => undefined,
    storePropertyPanelWidth: () => undefined,
    storePlacedDualCursorClearingGuide: () => undefined,
    storeFixedCursorADate: () => undefined,
    storeFixedCursorBDate: () => undefined,
    storeClearedDualCursor: () => undefined,
    seedHelpLanguage: () => undefined,
    /** @purity non-pure */
    focusSearchWord: () => {
      hands.raiseSearchPanel()
      hands.focusSearchWord()
    },
    writeProgressStep: (effect, frame) => hands.writeProgressStep(effect.writes, frame),
    askBrowserForFullScreen: () => hands.askBrowserForFullScreen(),
    tellFlowSurfaceClosed: (effect, frame) => hands.tellFlowSurfaceClosed(effect.surfaceName, frame),
    matchWatermarkUnlock: () => hands.matchWatermarkUnlock(),
    clearSelection: () => hands.clearSelection(),
    startScaleMessageTimer: () => hands.startScaleMessageTimer(),
    restartScaleMessageTimer: () => hands.startScaleMessageTimer(),

    startEntryRepeat: () => hands.startEntryRepeat(),
    restorePaletteCorner: () => hands.restorePaletteCorner(),
    repeatHeldEntry: () => hands.repeatHeldEntry(),

    raiseFlowSurface: (effect) => hands.raiseFlowSurface(effect.surfaceName),
    readDocumentFile: (effect) => hands.readDocumentFile(effect.openRoute),
    writeDocumentFile: (effect) => hands.writeDocumentFile(effect.writeForm),
    importIncomingDocument: (effect) => hands.importIncomingDocument(effect.answer),
    discardIncomingDocument: () => hands.discardIncomingDocument(),
    answerOverwriteQuestion: (effect) => hands.answerOverwriteQuestion(effect.isProceeding),
    carryOutOwedAction: (effect, frame) => hands.carryOutOwedAction(effect.owedAction, frame),
    issueDelayFixBundle: (effect, frame) => hands.issueDelayFixBundle(effect.fixBundle, frame),

    bringCreatedTaskGroupIntoSight: (effect) => hands.bringCreatedTaskGroupIntoSight(effect.taskGroupId),

    beginInteractionRecord: () => hands.beginInteractionRecord(),
    handInteractionRecordToClipboard: () => hands.handInteractionRecordToClipboard(),

    storeAgentApiEnabling: () => hands.storeAgentApiEnabling(),
    ...screenDraftRunnersOf(hands),
  }
}

type ScreenDraftEffectName = 'issueBaseChangeCommand' | 'raiseTimeShiftQuestion' | 'raiseWholeScheduleShiftQuestion' | 'issueCalendarCommand'

/** @purity pure */
function screenDraftRunnersOf(hands: ScreenEffectHands): Pick<EffectRunners<SessionEffect>, ScreenDraftEffectName> {
  return {
    issueBaseChangeCommand: (effect, frame) => hands.issueBaseChangeCommand(effect, frame),
    raiseTimeShiftQuestion: (effect, frame) => hands.raiseTimeShiftQuestion(effect.shiftMinutes, frame),
    raiseWholeScheduleShiftQuestion: (effect, frame) => hands.raiseWholeScheduleShiftQuestion(effect.newStartDate, frame),
    issueCalendarCommand: (effect, frame) => hands.issueCalendarCommand(effect, frame),
  }
}

// Trap: a FrameEnvironment member left out here wakes no frame when only that member changes.
/** @purity pure */
export function isSameEnvironment(one: FrameEnvironment, other: FrameEnvironment): boolean {
  return (
    one.width === other.width &&
    one.height === other.height &&
    one.appHeaderHeight === other.appHeaderHeight &&
    one.scrollbarThickness === other.scrollbarThickness &&
    one.taskGroupControlsHeightPx === other.taskGroupControlsHeightPx &&
    one.commandPaletteBandPx?.width === other.commandPaletteBandPx?.width &&
    one.commandPaletteBandPx?.height === other.commandPaletteBandPx?.height
  )
}

// Spec: BO-1, NFR-011
/** @purity pure */
export function isSizeSettled(env: FrameEnvironment): boolean {
  return env.width > 0 && env.height > 0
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

// Spec: GR-24, GR-25, GR-28, SV-15
/** @purity semi-pure-mutable */
function isWindowGrabPress(input: HumanInput, surface: ScreenSurface | undefined): boolean {
  if (input.kind !== 'pointer' || input.phase !== 'down' || surface === undefined) return false
  return surface.readScreenPartAt(input.x, input.y)?.windowGrab !== undefined
}

// Spec: SJ-1, IN-1
/** @purity pure */
function searchJumpOnRelease(input: HumanInput, press: PointerPress | null, on: ScreenPart | null): SearchJumpCell | null {
  if (input.kind !== 'pointer' || input.phase !== 'up' || press?.on == null) return null
  const pressedCell = press.on.searchJumpTarget ?? null
  const releasedCell = on?.searchJumpTarget ?? null
  if (pressedCell === null || releasedCell === null || press.on.windowGrab !== undefined) return null
  const isSameCell =
    pressedCell.kind === 'task'
      ? releasedCell.kind === 'task' && releasedCell.taskUid === pressedCell.taskUid
      : releasedCell.kind === 'commentBox' && releasedCell.commentBoxId === pressedCell.commentBoxId
  return isSameCell ? releasedCell : null
}

// Spec: SJ-2, SJ-4
/** @purity pure */
function searchHitOf(schedule: Document['scheduleData'], cell: SearchJumpCell): { readonly item: ItemRef; readonly taskGroupId: string | null } {
  const lists = listsOf(schedule)
  if (cell.kind === 'task') {
    const task = lists.tasks.find((one) => one.uid === cell.taskUid)
    return { item: { kind: 'task', uid: cell.taskUid }, taskGroupId: task?.grs.taskGroupId ?? null }
  }
  const target = lists.commentBoxes.find((one) => one.id === cell.commentBoxId)?.leaderTarget
  return { item: { kind: 'commentBox', id: cell.commentBoxId }, taskGroupId: target?.type === 'freePoint' ? target.taskGroupId : null }
}

type WindowGrab = NonNullable<ScreenPart['windowGrab']>

const WINDOW_GRAB_POINTERS: { readonly [R in Exclude<WindowGrab['region'], 'titleBand'>]: PointerRow } = {
  left: 'PK-12',
  right: 'PK-12',
  top: 'PK-13',
  bottom: 'PK-13',
  topLeft: 'PK-14',
  bottomRight: 'PK-14',
  topRight: 'PK-15',
  bottomLeft: 'PK-15',
  columnBorder: 'PK-10',
}

// Spec: IMPS-1634, IMPS-1638
// Why: the title band keeps the host's pointer (CR-621 decision 11); an edge or a border names its row.
/** @purity pure */
function windowGrabPointerOf(on: ScreenPart | null): PointerShape | null {
  const region = on?.windowGrab?.region
  return region === undefined || region === 'titleBand' ? null : pointerImageOf(WINDOW_GRAB_POINTERS[region])
}

// Why: only the search panel and the help have a display machine; the report and resource list windows have none (RW-1, RO-1).
/** @purity pure */
function windowDisplayKeyOf(window: WindowName): Parameters<typeof isWindowStandingIn>[1] | null {
  if (window === 'searchPanel') return 'searchPanelDisplayState'
  return window === 'helpModal' ? 'helpDisplayState' : null
}

/** @purity pure */
function windowShownIn(session: ScreenSession, window: WindowName): WindowShown | null {
  const display = windowDisplayKeyOf(window)
  const shown = display === null ? null : session.screen[display]
  return shown === null || shown.kind === 'hidden' ? null : shown.child.kind
}

// Spec: WB-8, WB-9, GR-24, GR-25, GR-28, SV-18
// Why: a maximized window neither moves nor resizes, and a minimized one only moves; its restore box moves with it.
/** @purity pure */
function grabbedWindowBox(grab: WindowGrab, shown: WindowShown | null, travel: { readonly dx: number; readonly dy: number }): ScreenRect | null {
  if (grab.region === 'columnBorder' || shown === null || shown === 'maximized') return null
  if (grab.region !== 'titleBand' && shown !== 'normal') return null
  return windowBoxAfterGrab(grab.region, grab.windowBox, travel, grab.range, grab.floor)
}

// Why: the windows that share the layer UZ-6: the three table windows by their tables, and Holiday Settings (WC-11).
type ToolWindow = VisibilityTable | 'holidaySettings'

const TABLE_WINDOW_OF_SURFACE: { readonly [surface: string]: ToolWindow | undefined } = {
  [SEARCH_PANEL_SURFACE]: 'searchWindow',
  [DELAY_DIAGNOSTICS_REPORT_SURFACE]: 'delayDiagnosisReportWindow',
  [RESOURCE_LIST_SURFACE]: 'resourceListWindow',
  [HOLIDAY_SETTINGS_SURFACE]: 'holidaySettings',
}

interface WindowPlaces {
  readonly searchPanel: SearchPanelSession
  readonly helpModal: WindowPlace
  readonly delayDiagnosisReport: DelayDiagnosticsReportWindow | null
  readonly resourceList: ResourceListWindow | null
  readonly holidaySettings: HolidaySettingsWindowState | null
  readonly closedReport: DelayDiagnosticsReportWindow | null
  readonly closedResourceList: ResourceListWindow | null
  readonly closedHolidaySettings: HolidaySettingsWindowState | null
  readonly closeOnlyTitledSurface: { readonly x: number; readonly y: number } | null
  readonly tableWindowsBackToFront: readonly ToolWindow[]
}

const STARTING_WINDOW_PLACES: WindowPlaces = {
  searchPanel: emptySearchPanelSession,
  helpModal: DEFAULT_WINDOW_PLACE,
  delayDiagnosisReport: null,
  resourceList: null,
  holidaySettings: null,
  closedReport: null,
  closedResourceList: null,
  closedHolidaySettings: null,
  closeOnlyTitledSurface: null,
  tableWindowsBackToFront: ['searchWindow', 'resourceListWindow', 'delayDiagnosisReportWindow', 'holidaySettings'],
}

type ResourceListInput = ReturnType<NonNullable<ScreenWiring['readResourceListInput']>>

// Spec: RO-1, RW-1, WB-6, WB-11
// Why: a closed window is remembered for its reopening; the window opened or raised goes in front.
/** @purity pure */
function withTableWindows(
  held: WindowPlaces,
  report: DelayDiagnosticsReportWindow | null,
  resourceList: ResourceListWindow | null,
): WindowPlaces {
  const before = held.delayDiagnosisReport
  const list = held.resourceList
  const placed = {
    ...held,
    delayDiagnosisReport: report,
    resourceList,
    closedReport: report === null && before !== null ? before : held.closedReport,
    closedResourceList: resourceList === null && list !== null ? list : held.closedResourceList,
  }
  if (resourceList?.isInFront === true && list?.isInFront !== true) return withTableWindowRaised(placed, 'resourceListWindow')
  if (report?.isInFront === true && before?.isInFront !== true) return withTableWindowRaised(placed, 'delayDiagnosisReportWindow')
  return placed
}

// Spec: IMPS-726, WC-11, WB-6, WB-11
// Why: a closed window is remembered for its reopening (WB-6); the window opened or raised goes in front.
/** @purity pure */
function withHolidaySettings(held: WindowPlaces, holidaySettings: HolidaySettingsWindowState | null): WindowPlaces {
  const before = held.holidaySettings
  const closedHolidaySettings = holidaySettings === null && before !== null ? before : held.closedHolidaySettings
  const placed = { ...held, holidaySettings, closedHolidaySettings }
  return holidaySettings?.isInFront === true && before?.isInFront !== true ? withTableWindowRaised(placed, 'holidaySettings') : placed
}

/** @purity pure */
function withFrontFlag<W extends Pick<TableWindowState, 'isInFront'>>(window: W | null, isInFront: boolean): W | null {
  return window === null || window.isInFront === isInFront ? window : { ...window, isInFront }
}

/** @purity pure */
function withFrontTableWindow(held: WindowPlaces, front: ToolWindow | null): WindowPlaces {
  const delayDiagnosticsReport = withFrontFlag(held.delayDiagnosisReport, front === 'delayDiagnosisReportWindow')
  const resourceList = withFrontFlag(held.resourceList, front === 'resourceListWindow')
  const holidaySettings = withFrontFlag(held.holidaySettings, front === 'holidaySettings')
  const isKept = delayDiagnosticsReport === held.delayDiagnosisReport && resourceList === held.resourceList && holidaySettings === held.holidaySettings
  return isKept ? held : { ...held, delayDiagnosisReport: delayDiagnosticsReport, resourceList, holidaySettings }
}

// Spec: WB-11, UZ-6
// Why: the search panel carries no flag; it is in front when none of the other windows is.
/** @purity pure */
function withTableWindowRaised(held: WindowPlaces, raised: ToolWindow): WindowPlaces {
  const order = held.tableWindowsBackToFront
  const raisedOrder = order[order.length - 1] === raised ? order : [...order.filter((one) => one !== raised), raised]
  const flagged = withFrontTableWindow(held, raised)
  return raisedOrder === order ? flagged : { ...flagged, tableWindowsBackToFront: raisedOrder }
}

// Spec: WB-11, UZ-6, RW-5, RO-6
// Why: a front window closed leaves its flag to the one raised before it, which Esc then closes first (RG-16).
/** @purity pure */
function withFrontTableWindowSettled(held: WindowPlaces, isSearchPanelShownBefore: boolean, isSearchPanelShown: boolean): WindowPlaces {
  const opened = isSearchPanelShown && !isSearchPanelShownBefore ? withTableWindowRaised(held, 'searchWindow') : held
  const isOut: { readonly [W in ToolWindow]: boolean } = {
    searchWindow: isSearchPanelShown,
    delayDiagnosisReportWindow: opened.delayDiagnosisReport !== null,
    resourceListWindow: opened.resourceList !== null,
    holidaySettings: opened.holidaySettings !== null,
  }
  const front = [...opened.tableWindowsBackToFront].reverse().find((one) => isOut[one]) ?? null
  return withFrontTableWindow(opened, front)
}

// Spec: WB-11, SV-7, IN-1
// Why: raised before the places are kept, so an interrupted grab still leaves the pressed window in front.
/** @purity pure */
function windowPlacesAtPress(
  session: ScreenSession,
  held: WindowPlaces,
  on: ScreenPart | null,
  views: TableViewsHeld,
): { readonly held: WindowPlaces; readonly atPress: WindowPlaces | null } {
  const pressed = on === null ? undefined : TABLE_WINDOW_OF_SURFACE[on.part]
  const raised = pressed === undefined ? held : withTableWindowRaised(held, pressed)
  const closed = windowPlacesAfterOutsidePress(session, raised, on, views)
  return { held: closed, atPress: on?.windowGrab === undefined ? null : closed }
}

type ReportInput = ReturnType<NonNullable<ScreenWiring['readDelayDiagnosticsReportInput']>>

// Spec: WB-8, WB-9, GR-24, GR-25
/** @purity pure */
function windowPlacesAfterGrab(held: WindowPlaces, grab: WindowGrab, box: ScreenRect): WindowPlaces {
  const place = windowPlaceOf(box)
  const report = held.delayDiagnosisReport
  const list = held.resourceList
  if (grab.window === 'closeOnlyTitledSurface') return { ...held, closeOnlyTitledSurface: { x: box.x, y: box.y } }
  if (grab.window === 'searchPanel') return { ...held, searchPanel: { ...held.searchPanel, ...place } }
  if (grab.window === 'resourceList') return list === null ? held : { ...held, resourceList: { ...list, panel: { ...list.panel, ...place } } }
  if (grab.window === 'holidaySettings') return held.holidaySettings === null ? held : { ...held, holidaySettings: { ...held.holidaySettings, place } }
  if (grab.window !== 'delayDiagnosisReport') return { ...held, [grab.window]: place }
  return report === null ? held : { ...held, delayDiagnosisReport: { ...report, panel: { ...report.panel, ...place } } }
}

// Spec: SV-18, RW-9, GR-28
/** @purity pure */
function windowPlacesAfterColumnDrag(held: WindowPlaces, grab: Extract<WindowGrab, { region: 'columnBorder' }>, dx: number): WindowPlaces {
  const width = Math.min(Math.max(grab.widthAtPress + dx, grab.widthFloor), grab.widthCeiling)
  const report = held.delayDiagnosisReport
  if (grab.window === 'searchPanel') return { ...held, searchPanel: searchPanelWithColumnWidth(held.searchPanel, grab.column, width) }
  const list = held.resourceList
  if (grab.window === 'resourceList') return list === null ? held : { ...held, resourceList: resourceListWithColumnWidth(list, grab.column, width) }
  if (grab.window !== 'delayDiagnosisReport' || report === null) return held
  return { ...held, delayDiagnosisReport: delayDiagnosticsReportWithColumnWidth(report, grab.column, width) }
}

interface TypedTable<W> {
  readonly window: W | null
  readonly view: TableView
}

// Spec: RW-3, RW-8, SV-7, UN-20
/** @purity pure */
function reportWithInput(
  window: DelayDiagnosticsReportWindow | null,
  view: TableView,
  input: ReportInput | undefined,
  fixTables?: DelayFixTables,
): TypedTable<DelayDiagnosticsReportWindow> {
  return delayDiagnosticsReportWithInput(window, view, input, fixTables)
}

// Spec: RO-3, SV-7, RQ-1, UN-20
/** @purity pure */
function resourceListWithInput(window: ResourceListWindow | null, view: TableView, input: ResourceListInput | undefined): TypedTable<ResourceListWindow> {
  if (window === null || input === undefined) return { window, view }
  const typed = input.word === null ? window : { ...window, panel: { ...window.panel, word: input.word } }
  return { window: typed, view: input.changes.reduce((held, change) => resourceListAfterFilterChange(typed, held, change), view) }
}

// Spec: SV-2, SV-7, RW-3, IF-9, UN-20
// Why: the words stay on the screen; the Visibility and filter changes come back as views for editTableWindow (CM-112).
/** @purity semi-pure-mutable */
function windowPlacesAfterTyping(
  held: WindowPlaces,
  session: ScreenSession,
  screen: ScreenWiring | undefined,
  views: TableViewsHeld,
  fixTablesOf: () => DelayFixTables | undefined = () => undefined,
): { readonly places: WindowPlaces; readonly views: TableViewChanges } {
  const searchPanel = searchPanelWithTypedWord(held.searchPanel, screen?.surface)
  const reportInput = screen?.readDelayDiagnosticsReportInput?.()
  const isHeadingPressed = reportInput?.changes.some((change) => change.kind === 'shown' && change.isHeading === true) === true
  const report = reportWithInput(held.delayDiagnosisReport, views.delayDiagnosisReportWindow, reportInput, isHeadingPressed ? fixTablesOf() : undefined)
  const list = resourceListWithInput(held.resourceList, views.resourceListWindow, screen?.readResourceListInput?.())
  return {
    places: { ...held, searchPanel, delayDiagnosisReport: report.window, resourceList: list.window },
    views: { searchWindow: searchViewWithFilterChanges(searchPanel, views.searchWindow, session, screen), delayDiagnosisReportWindow: report.view, resourceListWindow: list.view },
  }
}

// Spec: WB-6, RW-1, S-451, SQ-5
/** @purity pure */
function windowReadingsOf(held: WindowPlaces, diagnostics: Pick<HeldDelayDiagnostics, 'of' | 'report' | 'drawing'> | null, drawnTaskUids: ReadonlySet<number> | null, fixTablesOf: () => DelayFixTables | undefined) {
  const window = held.delayDiagnosisReport
  const report = diagnostics?.report ?? null
  return {
    searchPanel: held.searchPanel,
    resourceList: held.resourceList,
    holidaySettings: held.holidaySettings,
    drawnTaskUids,
    windowPlaces: { helpModal: held.helpModal, closeOnlyTitledSurface: held.closeOnlyTitledSurface },
    delayDiagnosticsReport: window === null || report === null ? null : { window, report, fixTables: fixTablesOf() },
    diagnosedMarkers: diagnostics?.drawing.symbolByUid,
  }
}

// Spec: WB-6, WB-10
/** @purity pure */
function windowPlacesAfterClosing(held: WindowPlaces, session: ScreenSession): WindowPlaces {
  const isHelpHidden = session.screen.helpDisplayState.kind === 'hidden'
  const isSurfaceClosed = session.screen.openSurfaceState.kind === 'closed'
  if (!isHelpHidden && !isSurfaceClosed) return held
  return {
    ...held,
    helpModal: isHelpHidden ? DEFAULT_WINDOW_PLACE : held.helpModal,
    closeOnlyTitledSurface: isSurfaceClosed ? null : held.closeOnlyTitledSurface,
  }
}

/** @purity pure */
function grabbedShown(session: ScreenSession, held: WindowPlaces, window: WindowGrab['window']): WindowShown | null {
  if (window === 'closeOnlyTitledSurface') return 'normal'
  if (window === 'delayDiagnosisReport') return held.delayDiagnosisReport?.shown ?? null
  if (window === 'resourceList') return held.resourceList?.shown ?? null
  if (window === 'holidaySettings') return held.holidaySettings?.shown ?? null
  return windowShownIn(session, window)
}

// Spec: IN-4, SV-14, RG-16, RW-1
/** @purity pure */
function windowPlacesAfterEscape(session: ScreenSession, held: WindowPlaces, level: EscapeTarget | null, views: TableViewsHeld): WindowPlaces | null {
  const report = held.delayDiagnosisReport
  if (level === 'searchPanel') {
    const closed = searchPanelWithFilterClosed(session, held.searchPanel, views.searchWindow)
    return closed === null ? null : { ...held, searchPanel: closed }
  }
  const list = held.resourceList
  if (level === 'resourceList' && list !== null) return withTableWindows(held, report, resourceListWithFilterClosed(list, views.resourceListWindow))
  if (level !== 'delayDiagnosisReport' || report === null) return null
  return withTableWindows(held, delayDiagnosticsReportWithFilterClosed(report, views.delayDiagnosisReportWindow), list)
}

// Spec: SV-7
// Why: the open filter's own IC-122 is not outside: its press closes the filter by itself on release.
/** @purity pure */
function isFilterPressedOutside(on: ScreenPart | null, surface: string, open: string | null): boolean {
  if (open === null) return false
  if (on?.part !== surface) return true
  return on.isInFilterMenu !== true && !(on.entry === SEARCH_FILTER_ENTRY && on.searchFilterColumn === open)
}

// Spec: SV-7, RW-1
/** @purity pure */
function windowPlacesAfterOutsidePress(session: ScreenSession, held: WindowPlaces, on: ScreenPart | null, views: TableViewsHeld): WindowPlaces {
  const panel = held.searchPanel
  const searchPanel = isFilterPressedOutside(on, SEARCH_PANEL_SURFACE, panel.filters.open)
    ? (searchPanelWithFilterClosed(session, panel, views.searchWindow) ?? panel)
    : panel
  const report = held.delayDiagnosisReport
  const isReportClosing = report !== null && isFilterPressedOutside(on, DELAY_DIAGNOSTICS_REPORT_SURFACE, report.panel.filters.open)
  const delayDiagnosticsReport = isReportClosing ? (delayDiagnosticsReportWithFilterClosed(report, views.delayDiagnosisReportWindow) ?? report) : report
  const list = held.resourceList
  const isListClosing = list !== null && isFilterPressedOutside(on, RESOURCE_LIST_SURFACE, list.panel.filters.open)
  const resourceList = isListClosing ? (resourceListWithFilterClosed(list, views.resourceListWindow) ?? list) : list
  if (searchPanel === panel && delayDiagnosticsReport === report && resourceList === list) return held
  return { ...held, searchPanel, delayDiagnosisReport: delayDiagnosticsReport, resourceList }
}

// Spec: TV-8, UN-20
// Why: a window closed lets its table's Schedule Filter go as an edit, whichever entry or key closed it (TV-8).
/** @purity pure */
function closedTablesOf(before: WindowPlaces, after: WindowPlaces): readonly VisibilityTable[] {
  const isReportClosed = before.delayDiagnosisReport !== null && after.delayDiagnosisReport === null
  const isListClosed = before.resourceList !== null && after.resourceList === null
  return [...(isReportClosed ? ['delayDiagnosisReportWindow' as const] : []), ...(isListClosed ? ['resourceListWindow' as const] : [])]
}

// Spec: TV-8, UN-20
/** @purity non-pure */
function closingHoldOf(read: () => WindowPlaces, write: (next: WindowPlaces) => void, letGo: (table: VisibilityTable) => void) {
  return /** @purity non-pure */ (next: WindowPlaces): void => {
    closedTablesOf(read(), next).forEach(letGo)
    write(next)
  }
}

// Spec: RW-1, S-451
/** @purity pure */
function isDelayDiagnosticsReportOpen(isDelayDiagnosticsShown: boolean, report: DelayDiagnosticsReportWindow | null): boolean {
  return isDelayDiagnosticsShown && report !== null
}

interface DelayDiagnosticsPress {
  readonly isReportOpen: boolean
  readonly show: (isShown: boolean) => void
  readonly closeReport: () => boolean
}

// Spec: FR-130, RW-1, RW-3, IC-52, IC-168, IMPS-546, IMPS-551, IMPS-552, IMPS-553, IMPS-555, IMPS-557
// Why: null is an entry of neither; an open window (minimized included) closes as its IC-52 does and the marks stay.
/** @purity non-pure */
function answerDelayDiagnosticsEntry(entry: IconId, surface: string | null, press: DelayDiagnosticsPress): boolean | null {
  if (entry === RE_DIAGNOSE_ENTRY && surface === DELAY_DIAGNOSTICS_REPORT_SURFACE) {
    press.show(true)
    return true
  }
  if (entry !== DELAY_DIAGNOSTICS_ENTRY) return null
  if (press.isReportOpen) return press.closeReport()
  press.show(true)
  return true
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

// Spec: T-335, RO-1, RW-1, TV-8, WB-6
/** @purity non-pure */
function tableWindowsHeldIn(read: () => WindowPlaces, write: (next: WindowPlaces) => void) {
  const fixTables = delayFixTablesKeeper()
  return {
    // Spec: DX-11, DX-12, RW-16
    /** @purity non-pure */
    fixTablesNow(diagnostics: Pick<HeldDelayDiagnostics, 'of' | 'report' | 'fixLogAtRun'> | null, fixLog: FixLogSource): DelayFixTables | undefined {
      const window = read().delayDiagnosisReport
      if (diagnostics === null || window === null) return undefined
      const log = fixLog.readDelayFixLog?.() ?? []
      const tables = fixTables(diagnostics, window, log)
      return { ...tables, proposals: proposalsNotIssuedSinceRun(tables.proposals, log, diagnostics.fixLogAtRun), telling: fixLog.readDelayFixTelling?.() ?? null }
    },
    searchPanel: (): SearchPanelSession => read().searchPanel,
    holdSearchPanel: (panel: SearchPanelSession): void => write({ ...read(), searchPanel: panel }),
    report: (): DelayDiagnosticsReportWindow | null => read().delayDiagnosisReport,
    holdReport: (report: DelayDiagnosticsReportWindow | null): void => write(withTableWindows(read(), report, read().resourceList)),
    reopenedReport: (): DelayDiagnosticsReportWindow =>
      read().delayDiagnosisReport ?? { ...withoutDelayFixes(tableWindowReopened(null, read().closedReport, OPENED_DELAY_DIAGNOSTICS_REPORT)), markedRow: null },
    // Spec: RW-1, RW-19, FR-130
    // Why: the diagnosis goes on, so the fix picks and the marked row come back with the window (RW-16).
    shownReport: (): DelayDiagnosticsReportWindow => tableWindowReopened(read().delayDiagnosisReport, read().closedReport, OPENED_DELAY_DIAGNOSTICS_REPORT),
    /** @purity non-pure */
    keepMarkWithin<D extends Pick<HeldDelayDiagnostics, 'reportTaskUids'>>(diagnostics: D): D {
      const report = read().delayDiagnosisReport
      const uid = report?.markedRow?.taskUid
      if (report != null && uid !== undefined && !diagnostics.reportTaskUids.has(uid)) write(withTableWindows(read(), { ...report, markedRow: null }, read().resourceList))
      return diagnostics
    },
    resourceList: (): ResourceListWindow | null => read().resourceList,
    reopenedResourceList: (): ResourceListWindow => tableWindowReopened(read().resourceList, read().closedResourceList, OPENED_RESOURCE_LIST),
    holdResourceList: (list: ResourceListWindow | null): void => write(withTableWindows(read(), read().delayDiagnosisReport, list)),
    holidaySettings: (): HolidaySettingsWindowState | null => read().holidaySettings,
    closedHolidaySettings: (): HolidaySettingsWindowState | null => read().closedHolidaySettings,
    holdHolidaySettings: (window: HolidaySettingsWindowState | null): void => write(withHolidaySettings(read(), window)),
    raiseSearchPanel: (): void => write(withTableWindowRaised(read(), 'searchWindow')),
  }
}

type GrabScroll = Extract<InputAction, { readonly kind: 'scrollTaskGroupGrab' }>['to']

type HeldGrabScroll = NonNullable<ReturnType<typeof grabScrollTopOf>>

const PLAIN_MODIFIERS = { ctrl: false, shift: false, alt: false, meta: false } as const

// Spec: HF-15, MK-1, WS-2
// Why: the scroll a carry turns is a frame value until release; WS-2 refuses a write mid-gesture.
/** @purity non-pure */
function heldGrabScrollOf() {
  let scroll: HeldGrabScroll | null = null
  let scrolledFrom: Document | null = null
  let scrolledTo: Document | null = null
  return {
    read: (): HeldGrabScroll | null => scroll,
    /** @purity non-pure */
    hold: (to: HeldGrabScroll | null): void => {
      scroll = to
      scrolledTo = null
    },
    /** @purity non-pure */
    scrolled: (document: Document): Document => {
      if (scroll === null) return document
      if (scrolledFrom !== document || scrolledTo === null) {
        scrolledFrom = document
        scrolledTo = { ...document, documentSettings: { ...settingsOf(document), scrollPosition: placeWithTop(settingsOf(document), scroll) } }
      }
      return scrolledTo
    },
  }
}

// Spec: HF-15, HF-17, OP-10
// Why: the left edge stays the stored one; a document with no stored place has no day, so it names none (OP-10 asks).
/** @purity pure */
function placeWithTop(stored: DocumentSettings, top: Pick<ScrollPlace, 'topEdgeTaskGroupId' | 'topEdgeTaskGroupOffsetPercent'>): ScrollPlace {
  const place = scrollPlaceOf(stored)
  const left = place === null ? { leftEdgeDay: '', leftEdgeDayOffsetPercent: 0 } : place
  return { type: 'fixed', leftEdgeDay: left.leftEdgeDay, leftEdgeDayOffsetPercent: left.leftEdgeDayOffsetPercent, ...top }
}

// Spec: HF-15, CM-111
// Why: an edge tick that turned nothing owes no write; writing it would mark an unchanged document as edited.
/** @purity pure */
function turnedGrabScrollPlace(owed: HeldGrabScroll, stored: DocumentSettings): ScrollPlace | null {
  const place = scrollPlaceOf(stored)
  if (owed.topEdgeTaskGroupId === place?.topEdgeTaskGroupId && owed.topEdgeTaskGroupOffsetPercent === place?.topEdgeTaskGroupOffsetPercent) return null
  return placeWithTop(stored, owed)
}

// Spec: HF-15, S-597, S-598
/** @purity non-pure */
function taskGroupGrabCarryOf(hands: FrameLoopHands) {
  const held = heldGrabScrollOf()
  let tickedAtMs: number | null = null

  /** @purity non-pure */
  function scrollTo(to: GrabScroll): void {
    const top = grabScrollTopOf(to)
    if (top !== null) held.hold(top)
    hands.ask()
  }

  // Why: turned as a plain wheel would turn it, one painted frame at a time; a host painting no frame would recurse.
  /** @purity non-pure */
  function edgeScroll(context: InputContext, pointer: { readonly x: number; readonly y: number }, speed: number): void {
    const now = readMonotonicMs()
    const since = tickedAtMs
    tickedAtMs = speed === 0 ? null : now
    if (speed === 0 || typeof globalThis.requestAnimationFrame !== 'function') return
    const dy = since === null ? 0 : (speed * (now - since)) / MS_PER_SECOND
    const turn: HumanInput = { kind: 'wheel', ...pointer, modifiers: PLAIN_MODIFIERS, notches: 0, scrollPx: { x: 0, y: dy } }
    const turned = commandFromInput(turn, context).action
    const top = turned?.kind === 'scrollTaskGroupGrab' ? grabScrollTopOf(turned.to) : null
    if (top !== null) held.hold(top)
    hands.ask()
  }

  /** @purity non-pure */
  function readingAt(frame: FrameValues | null, pointer: { readonly x: number; readonly y: number } | null): ScreenViewReadingsTaken['taskGroupGrabbedAt'] {
    const press = hands.readPressed()
    const grab = hands.readSession().gesture.taskGroupGrabState
    const isCarrying = grab.kind === 'grabbed' && grab.child.kind === 'carrying'
    if (!isCarrying || frame === null || press === null || pointer === null) return (tickedAtMs = null)
    const context = hands.collectInputContext(frame)
    const follow = commandFromInput({ ...press.at, phase: 'move', x: pointer.x, y: pointer.y }, context).action
    if (follow?.kind !== 'followTaskGroupGrab') return null
    edgeScroll(context, pointer, follow.scrollSpeed)
    return { taskGroupId: follow.taskGroupId, landing: follow.landing }
  }

  /** @purity non-pure */
  function end(isInterrupted: boolean, frame: FrameValues): void {
    const owed = held.read()
    held.hold(null)
    tickedAtMs = null
    if (isInterrupted || owed === null) return
    const place = turnedGrabScrollPlace(owed, settingsOf(hands.readHeld().document))
    if (place !== null) writeScrollPlace(hands, place, frame)
  }

  return { scrolled: held.scrolled, scrollTo, readingAt, end }
}

// Spec: T-335, WB-6, WB-8, WB-9, SV-14, SV-18, S-419, S-451, S-455
/** @purity non-pure */
function heldWindowsOf(shownTasks: () => Pick<ShownTasksHold, 'views' | 'letScheduleFilterGo'>) {
  let held: WindowPlaces = STARTING_WINDOW_PLACES
  let atPress: WindowPlaces | null = null
  let isSearchPanelShownBefore = false
  const hold = closingHoldOf(() => held, (next) => void (held = next), (table) => shownTasks().letScheduleFilterGo(table))
  const windowsHeld = tableWindowsHeldIn(() => held, hold)
  return {
    ...windowsHeld,
    /** @purity non-pure */
    takeTypedInput(session: ScreenSession, screen: ScreenWiring | undefined, fixTablesOf?: () => DelayFixTables | undefined): TableViewChanges {
      const typed = windowPlacesAfterTyping(held, session, screen, shownTasks().views(), fixTablesOf)
      held = typed.places
      return typed.views
    },
    /** @purity non-pure */
    readings(session: ScreenSession, diagnostics: Pick<HeldDelayDiagnostics, 'of' | 'report' | 'drawing' | 'fixLogAtRun'> | null, drawn: ReadonlySet<number> | null, fixLog: FixLogSource = {}) {
      const isSearchPanelShown = session.screen.searchPanelDisplayState.kind !== 'hidden'
      held = withFrontTableWindowSettled(held, isSearchPanelShownBefore, isSearchPanelShown)
      isSearchPanelShownBefore = isSearchPanelShown
      return windowReadingsOf(held, diagnostics, drawn, () => windowsHeld.fixTablesNow(diagnostics, fixLog))
    },
    notePress: (session: ScreenSession, on: ScreenPart | null): void =>
      void ({ held, atPress } = windowPlacesAtPress(session, held, on, shownTasks().views())),
    /** @purity non-pure */
    endPress(isInterrupted: boolean): void {
      if (isInterrupted && atPress !== null) held = atPress
      atPress = null
    },
    // Spec: IN-1, WB-6
    /** @purity non-pure */
    followGrab(session: ScreenSession, input: HumanInput, press: PointerPress | null): void {
      held = windowPlacesAfterClosing(held, session)
      const grab = press?.on?.windowGrab
      if (input.kind !== 'pointer' || input.phase === 'down' || press == null || grab === undefined) return
      const travel = { dx: input.x - press.at.x, dy: input.y - press.at.y }
      if (grab.region === 'columnBorder') return void (held = windowPlacesAfterColumnDrag(held, grab, travel.dx))
      const box = grabbedWindowBox(grab, grabbedShown(session, held, grab.window), travel)
      if (box !== null) held = windowPlacesAfterGrab(held, grab, box)
    },
    // Spec: IN-4, SV-14, RG-16, WC-11
    // Why: Holiday Settings closes here and its rung event drops the draft (holidaySettingsWindowClosed).
    /** @purity non-pure */
    spendEscapeRung(hands: FrameLoopHands, level: EscapeTarget | null, frame: FrameValues): void {
      if (level === 'holidaySettings') hold(withHolidaySettings(held, null))
      const closed = windowPlacesAfterEscape(hands.readSession(), held, level, shownTasks().views())
      if (closed !== null) return hold(closed)
      const rungEvent = level === null ? null : ESCAPE_RUNG_EVENTS[level]
      if (rungEvent !== null) hands.sendToSession(rungEvent, frame)
    },
  }
}

// Spec: FR-134, RW-6, RW-7
/** @purity pure */
function reportHeldOf(
  window: DelayDiagnosticsReportWindow | null,
  diagnostics: { readonly report: DelayDiagnosticsReport } | null,
  document: Document,
  language: DisplayLanguage,
  fixTables?: DelayFixTables,
) {
  if (window === null || diagnostics === null) return null
  const documentName = document.scheduleData.project?.title ?? ''
  const settings = settingsOf(document)
  const view = tableViewOf(settings, 'delayDiagnosisReportWindow')
  const isTimeOfDayVisible = settings.isTimeOfDayVisible === true
  const viewTimeZone = settings.viewTimeZone
  return { window, view, report: diagnostics.report, schedule: document.scheduleData, documentName, language, isTimeOfDayVisible, viewTimeZone, ...(fixTables === undefined ? {} : { fixTables }) }
}

interface FixLogSource {
  readonly readDelayFixLog?: () => readonly FixLogRow[]
  readonly readDelayFixTelling?: () => DelayFixTelling | null
}

// Spec: EL-21, SJ-0, SJ-2, UN-20
/** @purity semi-pure-mutable */
function actionWithJumpViews(
  translated: ReturnType<typeof commandFromInput>,
  jumpViewWrites: (taskUid: number) => readonly DocumentCommand[],
): InputAction | null {
  const action = translated.action
  if (translated.landingMarked === undefined) return action
  const views = jumpViewWrites(translated.landingMarked.landedTaskUid)
  if (views.length === 0) return action
  if (action === null) return { kind: 'changeDocument', writes: [views] }
  if (action.kind !== 'changeDocument') return action
  const [first = [], ...rest] = action.writes
  return { ...action, writes: [[...views, ...first], ...rest] }
}

interface ReportBeforeJump {
  readonly windows: { readonly report: () => DelayDiagnosticsReportWindow | null }
  readonly jumpViewWrites: (taskUid: number) => readonly DocumentCommand[]
  readonly answerReportEntry: (entry: IconId, filterColumn: string | null) => boolean
  readonly oweLanding: JumpLandingHold['owe']
  readonly openField?: (row: string) => void
}

// Spec: T-332, SJ-0, SJ-2, SJ-3, SJ-4, SJ-5, SJ-6, SJ-8, SJ-10, UN-20, IMPS-630, IMPS-632, IMPS-637
// Why: placed on this picture; a target this picture does not draw is placed again on the picture its reveal draws (SJ-5).
/** @purity non-pure */
function jumpToSearchHit(hands: FrameLoopHands, cell: SearchJumpCell | null, frame: FrameValues, report: ReportBeforeJump): void {
  if (cell === null) return
  const viewWrites = cell.kind === 'task' ? report.jumpViewWrites(cell.taskUid) : []
  if (report.windows.report()?.shown === 'maximized') report.answerReportEntry(REPORT_RESTORE_ENTRY, null)
  hands.sendToSession(SEARCH_HIT_JUMPED, frame)
  const document = hands.readHeld().document
  const hit = searchHitOf(document.scheduleData, cell)
  const hasRoom = hasRoomBelowPinsIn(frame.layout, frame.regions.taskGroupArea, hit.taskGroupId)
  const reach = searchJumpReachOf(frame.layout, frame.geometry, frame.regions.taskGroupArea, cell)
  const plan = searchJumpWrites(document, cell, hasRoom, reach)
  const writes = [...viewWrites, ...searchJumpCommands(plan, frame.unstoredZoom)]
  if (writes.length > 0) hands.writeDocument(writes, frame)
  hands.sendToSession({ type: 'objectsPicked', pickedObjects: selectionWith(emptySelection(), hit.item) }, frame)
  noteChoiceMoved(hands, frame)
  if (cell.kind === 'task' && typeof cell.openField === 'string') report.openField?.(cell.openField)
  if (plan.isBlockedByPinnedTaskGroups) hands.raiseNotice(PINNED_TASK_GROUPS_LEAVE_NO_ROOM_REASON, null)
  else report.oweLanding(cell, reach.landing === null)
}

// Spec: SJ-5, SJ-6, SJ-7, SJ-8, SJ-10, AM-16
// Why: asked again on the picture after the jump; a target the first picture did not draw is placed now (SJ-5).
/** @purity non-pure */
function landJump(hands: FrameLoopHands, owed: OwedJump, frame: FrameValues): boolean {
  const { target, isPlacedAgain } = owed
  const document = hands.readHeld().document
  const hasRoom = hasRoomBelowPinsIn(frame.layout, frame.regions.taskGroupArea, searchHitOf(document.scheduleData, target).taskGroupId)
  const plan = searchJumpWrites(document, target, hasRoom, searchJumpReachOf(frame.layout, frame.geometry, frame.regions.taskGroupArea, target))
  if (plan.isBlockedByPinnedTaskGroups) return false
  const placedAgain = isPlacedAgain ? searchJumpCommands({ ...plan, showModeWrites: [] }, frame.unstoredZoom) : []
  if (placedAgain.length > 0) hands.writeDocument(placedAgain, frame)
  hands.sendToSession({ type: 'searchJumpLanded', ...jumpLandingOf(target) }, frame)
  return true
}

// Spec: OP-10, FR-055, S-629
/** @purity pure */
function viewZoomValuesOf(
  view: { readonly settings: DocumentSettings; readonly isAtStoredZoom: boolean },
): Pick<FrameValues, 'isPictureAtStoredZoom' | 'unstoredZoom' | 'shownDepth'> {
  const shownDepth = groupDepthLimit(drawnSettingsOf(view.settings))
  return { isPictureAtStoredZoom: view.isAtStoredZoom, unstoredZoom: unstoredZoomOf(view), shownDepth }
}

// Spec: OP-10, FR-055
/** @purity pure */
function unstoredZoomOf(view: { readonly settings: DocumentSettings; readonly isAtStoredZoom: boolean }): FrameValues['unstoredZoom'] {
  const { dayWidthPx, verticalZoom } = view.settings
  if (view.isAtStoredZoom || dayWidthPx === undefined || verticalZoom?.ratio === undefined) return null
  return { dayWidthPx, verticalZoom: { ratio: verticalZoom.ratio } }
}

// Spec: HF-17
// Trap: the resolved day, not the stored null, or the fit undoes the write.
/** @purity non-pure */
function writeOwedSight(hands: FrameLoopHands, taskGroupId: string | null, settings: DocumentSettings, frame: FrameValues): boolean {
  if (taskGroupId === null || drawnTaskGroupBoxesOf(frame.layout, frame.regions).some((one) => one.taskGroupId === taskGroupId)) return false
  writeScrollPlace(hands, placeWithTop(settings, { topEdgeTaskGroupId: taskGroupId, topEdgeTaskGroupOffsetPercent: 0 }), frame)
  return true
}

// Spec: HF-15, HF-17, OP-10, CM-111
// Why: a zoom the picture holds unstored goes with the place, or the write snaps the picture back.
/** @purity non-pure */
function writeScrollPlace(hands: FrameLoopHands, place: ScrollPlace, frame: FrameValues): void {
  hands.writeDocument([{ type: 'editDocumentSettings', set: { ...frame.unstoredZoom, scrollPosition: place } }], frame)
}

interface OwedJump {
  readonly target: SearchJumpCell
  readonly isPlacedAgain: boolean
}

interface JumpLandingHold {
  readonly owe: (target: SearchJumpCell, isPlacedAgain: boolean) => void
  readonly land: (hands: FrameLoopHands, frame: FrameValues) => boolean
  readonly rippleOf: (
    screen: ScreenSession['screen'], layout: ScheduleLayout, geometry: FrameValues['geometry'], regions: ScreenRegions,
  ) => ScreenViewReadings['jumpRipple']
}

// Spec: SJ-5, SJ-10, AM-16
/** @purity non-pure */
function owedJumpHolder(ask: () => void): JumpLandingHold {
  let owed: OwedJump | null = null
  let landings = 0
  return {
    /** @purity non-pure */
    owe(target, isPlacedAgain): void {
      owed = { target, isPlacedAgain }
      ask()
    },
    /** @purity non-pure */
    land(hands, frame): boolean {
      const taken = owed
      owed = null
      if (taken === null || !landJump(hands, taken, frame)) return false
      landings += 1
      return true
    },
    /** @purity semi-pure-mutable */
    rippleOf(screen, layout, geometry, regions) {
      const mark = screen.landingMarkDisplayState
      if (mark.kind !== 'shown' || mark.landedBy !== 'jump') return undefined
      const ring = jumpLandingRingOf(layout, geometry, mark.landedTarget)
      return ring === null ? undefined : { ...ring, within: regions.taskGroupArea, landing: landings }
    },
  }
}

// Spec: AM-16, SJ-0, SJ-5, SJ-9, SJ-10
/** @purity non-pure */
function landingAgentHolder(
  holder: AgentApiWiring['shownTasks'], oweLanding: JumpLandingHold['owe'], readFrame: () => FrameValues | null,
): AgentApiWiring['shownTasks'] {
  if (holder === undefined) return undefined
  return {
    ...holder,
    /** @purity non-pure */
    holdJumpTarget: (taskUid) => {
      holder.holdJumpTarget(taskUid)
      const frame = readFrame()
      oweLanding({ kind: 'task', taskUid }, frame === null || taskPlacement(frame.layout, taskUid) === null)
    },
  }
}

// Spec: SV-7, IF-9
/** @purity semi-pure-mutable */
function searchViewWithFilterChanges(
  panel: SearchPanelSession,
  view: TableView,
  session: ScreenSession,
  screen: ScreenWiring | undefined,
): TableView {
  const changes = screen?.readSearchFilterChanges?.() ?? []
  return changes.reduce((held, change) => searchPanelAfterFilterChange(session, panel, held, change) ?? held, view)
}

// Spec: SV-7, IC-122
/** @purity pure */
function filterColumnOf(input: HumanInput, context: InputContext): string | null {
  if (input.kind !== 'pointer' || input.phase !== 'up') return null
  return context.pressed?.on?.searchFilterColumn ?? null
}

// Spec: SV-7, IF-9, IC-125, IC-126
/** @purity pure */
function filterListedOf(input: HumanInput, context: InputContext): readonly string[] | null {
  if (input.kind !== 'pointer' || input.phase !== 'up') return null
  return context.pressed?.on?.searchFilterListed ?? null
}

// Spec: SV-2, SV-5
/** @purity semi-pure-mutable */
function searchPanelWithTypedWord(held: SearchPanelSession, surface: ScreenSurface | undefined): SearchPanelSession {
  const typed = surface?.readSearchWord?.() ?? null
  return typed === null ? held : { ...held, word: typed }
}

// Spec: SV-15, MK-10, T-023, RW-4, WC-11
/** @purity semi-pure-mutable */
function isOnToolWindowBody(input: HumanInput, surface: ScreenSurface | undefined): boolean {
  if (input.kind === 'key' || surface === undefined) return false
  const on = surface.readScreenPartAt(input.x, input.y)
  const isToolWindow = on?.part !== undefined && TABLE_WINDOW_OF_SURFACE[on.part] !== undefined
  return isToolWindow && (input.kind === 'wheel' || on.entry === null)
}

// Spec: T-023, SV-15, MK-1, U-25
/** @purity semi-pure-mutable */
function isLeftToTheHost(input: HumanInput, surface: ScreenSurface | undefined): boolean {
  if (isOnToolWindowBody(input, surface)) return true
  if (input.kind !== 'wheel' || surface === undefined || !isCombo(input.modifiers, false, false, false)) return false
  return surface.readScreenPartAt(input.x, input.y)?.part === PROPERTIES_PANEL_SURFACE
}

// Spec: U-65, WC-3, WC-4, WC-8, IN-6
// Trap: taskGroupArea also covers these floating fields; stopped, their press takes no native focus (DFC-578).
/** @purity semi-pure-mutable */
function isFloatingFieldPress(input: HumanInput, surface: ScreenSurface | undefined): boolean {
  if (input.kind !== 'pointer' || input.phase !== 'down' || surface === undefined) return false
  const on = surface.readScreenPartAt(input.x, input.y)
  return on?.part === HOLIDAY_SETTINGS_SURFACE && on.entry === null && on.windowGrab === undefined
}

// Spec: IN-5a, SV-5, IN-4
/** @purity pure */
function pickedObjectsOf(input: HumanInput, context: InputContext, escapeLevel: EscapeTarget | null): Selection {
  return isTypedIntoSearchWord(input, context) ? context.selection : selectionFromInput(input, context, escapeLevel)
}

// Spec: IN-4, SK-19, FR-085, T-293
/** @purity pure */
function choiceEventOf(input: HumanInput, pickedObjects: Selection): SessionEvent {
  if (input.kind === 'key' && pickedObjects.items.length === 0) {
    if (input.key === ESCAPE_KEY) return SELECTION_ESCAPE_PRESSED
    if (input.key === ENTER_KEY) return SELECTION_SETTLE_KEY_PRESSED
  }
  return { type: 'objectsPicked', pickedObjects }
}

// Spec: IN-4, SK-19, FR-085, T-293
// Why: emptySelection() is one shared value, so with only task groups chosen the picked objects stay the held
// ones; the spent rung tells instead -- Esc on the selection rung, Enter the translator left to the choice.
/** @purity pure */
function isTaskGroupChoiceSpentBy(
  input: HumanInput,
  context: InputContext,
  escapeLevel: EscapeTarget | null,
  translated: ReturnType<typeof commandFromInput>,
): boolean {
  if (input.kind !== 'key' || (context.chosenTaskGroups?.length ?? 0) === 0) return false
  if (input.key === ESCAPE_KEY) return escapeLevel === 'selection'
  if (input.key !== ENTER_KEY || !isCombo(input.modifiers, false, false, false)) return false
  return translated.action === null && translated.isBrowserDefaultStopped
}

// Spec: IN-1, IN-1a
/** @purity pure */
function hasEndedGesture(input: HumanInput): boolean {
  return input.kind === 'pointer' && (input.phase === 'up' || input.phase === 'lost')
}

// Spec: IN-4
/** @purity pure */
function escapeLevelOf(
  input: HumanInput,
  context: InputContext,
  isConfirmationStanding: boolean,
  isPropertiesPanelOpen: boolean,
  isTooltipStanding: boolean,
): EscapeTarget | null {
  if (input.kind !== 'key' || input.key !== ESCAPE_KEY) return null
  return escapeTarget({ ...escapeContextOf(context), isConfirmationStanding, isPropertiesPanelOpen, isTooltipStanding })
}

/** @purity semi-pure-mutable */
function windowFocusContextOf(
  screen: ScreenWiring | undefined,
  session: ScreenSession,
  windows: {
    readonly report: DelayDiagnosticsReportWindow | null
    readonly resourceList: ResourceListWindow | null
    readonly holidaySettings: HolidaySettingsWindowState | null
    readonly schedule: Document['scheduleData']
    readonly view: TableView
  },
): Pick<InputContext, 'focusedWindow' | 'isFocusInPropertiesPanel' | 'delayDiagnosticsReport' | 'resourceList' | 'holidaySettings' | 'listedResourceUids'> {
  const { report, resourceList, holidaySettings } = windows
  return {
    focusedWindow: screen?.readFocusedWindow?.() ?? null,
    isFocusInPropertiesPanel: screen?.isFocusInPropertiesPanel?.() === true,
    delayDiagnosticsReport: report === null ? null : { shown: report.shown, isInFront: report.isInFront, markedRowTaskUid: report.markedRow?.taskUid ?? null },
    resourceList: resourceList === null ? null : { shown: resourceList.shown, isInFront: resourceList.isInFront },
    holidaySettings: holidaySettings === null ? null : { shown: holidaySettings.shown, isInFront: holidaySettings.isInFront },
    ...(resourceList === null ? {} : { listedResourceUids: resourceListListedUidsOf(resourceList, windows.view, windows.schedule, session.selection.chosenResources) }),
  }
}

/** @purity pure */
function isSameScreenPart(a: ScreenPart | null, b: ScreenPart | null): boolean {
  if (a === null || b === null) return a === b
  return a.part === b.part && a.entry === b.entry && a.noticeBoxReasons?.join() === b.noticeBoxReasons?.join()
}

/** @purity pure */
function isSameGrab(a: Grabbed | null, b: Grabbed | null): boolean {
  if (a === null || b === null) return a === b
  return a.grab === b.grab && isSameGrabbedItem(a.item, b.item)
}

/** @purity pure */
function isSameGrabbedItem(a: Grabbed['item'], b: Grabbed['item']): boolean {
  switch (a.kind) {
    case 'task':
      return b.kind === 'task' && a.taskUid === b.taskUid
    case 'dependency':
      return (
        b.kind === 'dependency' &&
        a.predecessorUid === b.predecessorUid &&
        a.successorUid === b.successorUid
      )
    case 'highlightBox':
      return b.kind === 'highlightBox' && a.id === b.id
    case 'commentBox':
      return b.kind === 'commentBox' && a.id === b.id
    case 'statusLine':
      return b.kind === 'statusLine'
    case 'parentTaskLink':
      return b.kind === 'parentTaskLink' && a.childUid === b.childUid
  }
}

// Spec: AG-9, WS-2, T-289
/** @purity pure */
function isChangingDocumentIn(session: ScreenSession): boolean {
  return session.gesture.pointerPressState.kind === 'changingDocument'
}

/** @purity pure */
function changeQuestionRaisedBy(
  action: Extract<InputAction, { readonly kind: 'changeDocument' }>,
  document: Document,
): Extract<SessionEvent, { readonly type: 'changeQuestionRaised' }> | null {
  const deletion = confirmationOwedBy(action.writes.flat(), document, action.question)
  if (deletion === null) return null
  const owedAction: FileFlowOwedAction = { kind: 'changeDocument', writes: action.writes, created: action.created ?? null }
  return { type: 'changeQuestionRaised', question: { manner: CONFIRMATION_MANNER, ...deletion }, owedAction }
}

/** @purity pure */
function isAgentApiEnabledIn(session: ScreenSession): boolean {
  return session.agentApi.agentApiEnablingState.kind === 'enabled'
}

// Why: one empty selection for nothingSelected: the shell compares selections by identity.
const NO_OBJECTS_SELECTED: Selection = emptySelection()

/** @purity pure */
export function selectedObjectsIn(session: ScreenSession): Selection {
  const state = session.selection.selectionState
  return state.kind === 'objectsSelected' ? state.selectedObjects : NO_OBJECTS_SELECTED
}

// Spec: IMPS-1955, IMPS-1956
/** @purity pure */
function taskGroupsChosenWith(chosen: readonly string[], taskGroupId: string, isExtending: boolean): readonly string[] {
  if (!isExtending) return [taskGroupId]
  return chosen.includes(taskGroupId) ? chosen.filter((one) => one !== taskGroupId) : [...chosen, taskGroupId]
}

/** @purity pure */
function itemKeyOf(item: Hit['item']): string {
  switch (item.kind) {
    case 'task':
      return `task:${item.taskUid}`
    case 'dependency':
      return `dependency:${item.predecessorUid}>${item.successorUid}`
    case 'highlightBox':
    case 'commentBox':
      return `${item.kind}:${item.id}`
    case 'statusLine':
      return item.kind
    case 'parentTaskLink':
      return `${item.kind}:${item.childUid}`
  }
}

// Spec: T-289, UN-8, GR-21
// Trap: the thumb before the entry and the strip before the band; the machine's guards read the kind alone.
/** @purity pure */
function pressedOnOf(on: ScreenPart | null, hit: Hit | null): PressedOn | null {
  if (on === null) return hit === null ? null : { kind: 'grab', grabTaskGroup: hit.grab, itemId: itemKeyOf(hit.item) }
  if (on.scrollbarAxis !== undefined) return { kind: 'scrollbarThumb', axis: on.scrollbarAxis }
  if (on.isTaskGroupGrabStrip === true && on.taskGroupId !== null) return { kind: 'taskGroupGrabStrip', taskGroupId: on.taskGroupId }
  if (on.entry === PALETTE_GRAB_BAND_ENTRY) return { kind: 'paletteBand' }
  if (on.entry !== null) return { kind: 'entry', entry: on.entry }
  if (on.dividerPanel !== null) return { kind: 'panelBorder', panel: on.dividerPanel }
  return { kind: 'otherPart', part: on.part }
}

/** @purity pure */
export function isQuestionAskedIn(session: ScreenSession): boolean {
  return session.fileFlow.confirmationState.kind === 'questionAsked'
}

// Spec: OP-17, OP-8, T-290
// Why: the cue invites a drop only while an open would be taken: no file operation runs and no question stands.
/** @purity pure */
function fileDragEventIn(session: ScreenSession, isOver: boolean): SessionEvent {
  if (!isOver) return { type: 'fileDragLeft' }
  return { type: 'fileDragEntered', isOpenAccepted: session.fileFlow.fileOperationState.kind === 'idle' && !isQuestionAskedIn(session) }
}

// Spec: IMPS-1877, T-280
/** @purity pure */
function isAnySurfaceStanding(session: ScreenSession): boolean {
  return openSurfaceNameIn(session) !== null || isHelpStandingIn(session.screen) || isQuestionAskedIn(session)
}

/** @purity pure */
function questionIn(session: ScreenSession): FileFlowQuestion | null {
  const confirmation = session.fileFlow.confirmationState
  return confirmation.kind === 'questionAsked' ? confirmation.question : null
}

/** @purity pure */
function fileOperationKindIn(session: ScreenSession): FileOperationState['kind'] {
  return session.fileFlow.fileOperationState.kind
}

/** @purity pure */
function mergeReviewIn(session: ScreenSession): Pick<ScreenViewReadingsTaken, 'mergeCandidates' | 'unreadColumns'> {
  const operation = session.fileFlow.fileOperationState
  if (operation.kind !== 'awaitingMergeMapping') return { mergeCandidates: [], unreadColumns: [] }
  return { mergeCandidates: operation.mergeCandidates, unreadColumns: operation.unreadColumns }
}

/** @purity pure */
function isFlowSurface(surfaceName: string): surfaceName is FileFlowSurfaceName {
  return FLOW_SURFACE_ROWS.has(surfaceName)
}

// Spec: IMPS-986, WP-8
// Why: asked even with no unsaved edits; the document is named only when it has some.
/** @purity pure */
function grsResetEntryPressedOf(document: Document, session: ScreenSession): SessionEvent {
  const isUnsaved = session.fileFlow.unsavedEditsState.kind === 'editsUnsaved'
  const items = isUnsaved ? discardQuestionOf(document).items : []
  return { type: 'grsResetEntryPressed', question: { manner: CONFIRMATION_MANNER, question: GRS_RESET_QUESTION, items } }
}

// Spec: IMPS-988, UN-19
// Trap: clear before the reload; the other way round the reloaded page starts with the old values.
/** @purity non-pure */
function resetGrs(pageReload: (() => void) | undefined): void {
  clearBrowserStoredForReset()
  pageReload?.()
}

/** @purity pure */
export function discardQuestionOf(discarded: Document): FileFlowQuestion {
  return {
    manner: CONFIRMATION_MANNER,
    question: DISCARD_QUESTION,
    items: [{ name: discarded.scheduleData.project?.title ?? null, isShownOnAnotherTaskGroup: false }],
  }
}

// Spec: IN-3, EZ-2
// Why: the pressed entrance's trigger stays released until the pointer is over another part;
// while held, a drag (IC-53 included) may outrun the entrance, so a held move keeps it released.
/** @purity pure */
function hintReleasedEntryAfter(
  released: IconId | null,
  input: PointerInput,
  isHeld: boolean,
  under: IconId | null,
): IconId | null {
  if (input.phase === 'down') return under
  if (isHeld && input.phase === 'move') return released
  return under === released ? released : null
}

// Spec: IN-3, EZ-2
/** @purity pure */
function hintEntryOf(under: IconId | null, released: IconId | null): IconId | null {
  return under === released ? null : under
}

type HintHolder = NonNullable<ScreenViewReadings['hintHolderUnderPointer']>

interface HintTarget {
  readonly icon: IconId | null
  readonly iconRow: string | null
  readonly hint: HintHolder | null
  readonly scrollbarAxis: ScreenPart['scrollbarAxis'] | null
}

const NO_HINT_TARGET: HintTarget = { icon: null, iconRow: null, hint: null, scrollbarAxis: null }

// Spec: EZ-2
/** @purity pure */
function iconRowOf(partUnderPointer: ScreenPart | null): string | null {
  return partUnderPointer === null || partUnderPointer.entry === null ? null : partUnderPointer.taskGroupId
}

// Spec: EZ-2, EZ-6, FR-037, IN-3
/** @purity pure */
function hintTargetOf(partUnderPointer: ScreenPart | null, hint: HintHolder | null): HintTarget {
  return {
    icon: partUnderPointer?.entry ?? null,
    iconRow: iconRowOf(partUnderPointer),
    hint,
    scrollbarAxis: partUnderPointer?.scrollbarAxis ?? null,
  }
}

interface HintWalk {
  readonly geometry: ScheduleGeometry
  readonly at: { readonly x: number; readonly y: number }
  readonly holder: HintHolder | null
}

// Spec: EZ-6, T-023d, GR-26, GR-27
// Why: kept while the point and the drawn geometry stay, so the holder read by the frame keeps its identity.
/** @purity pure */
function hintWalkAt(
  walked: HintWalk | null,
  frame: FrameValues,
  at: { readonly x: number; readonly y: number },
  holder: HintHolder | null,
): HintWalk | null {
  if (holder === null) return null
  const isSamePoint = walked !== null && walked.at.x === at.x && walked.at.y === at.y
  if (isSamePoint && walked.geometry === frame.geometry) return walked
  return { geometry: frame.geometry, at, holder }
}

const NO_POINTER_ANSWERS: PointerAnswers = { hit: null, hint: null }

/** @purity pure */
function isSameHintTarget(a: HintTarget, b: HintTarget): boolean {
  const isSameHint = a.hint?.kind === b.hint?.kind && a.hint?.taskUid === b.hint?.taskUid
  return a.icon === b.icon && a.iconRow === b.iconRow && isSameHint && a.scrollbarAxis === b.scrollbarAxis
}

/** @purity pure */
function entrySettledOnRelease(input: HumanInput, context: InputContext): IconId | null {
  if (input.kind !== 'pointer' || input.phase !== 'up') return null
  const press = context.pressed
  if (press === null || press.on === null) return null
  return press.on.entry
}

/** @purity pure */
function answerSettledOnRelease(input: HumanInput, context: InputContext): string | null {
  if (input.kind !== 'pointer' || input.phase !== 'up') return null
  const press = context.pressed
  if (press === null || press.on === null) return null
  return press.on.confirmationAnswer ?? null
}

/** @purity pure */
function surfaceSettledOnRelease(input: HumanInput, context: InputContext): string | null {
  if (input.kind !== 'pointer' || input.phase !== 'up') return null
  const press = context.pressed
  if (press === null || press.on === null) return null
  return press.on.part
}

/** @purity pure */
function formatSettledOnRelease(
  input: HumanInput,
  context: InputContext,
): ExportFormatId | null {
  if (input.kind !== 'pointer' || input.phase !== 'up') return null
  const press = context.pressed
  if (press === null || press.on === null) return null
  return press.on.format
}


// Spec: IMPS-523, IMPS-524
// Trap: toISOString here would move the zoneless statusDate by the UTC offset.
/** @purity semi-pure-mutable */
export function readToday(): string {
  const now = new Date()
  const day: CalendarDay = {
    year: now.getFullYear(),
    month: now.getMonth() + 1,
    day: now.getDate(),
  }
  return textOfDay(day)
}

/** @purity semi-pure-mutable */
function startingAfreshCall(emptyDocument: Document): ReplacementCall {
  const document = startedDocumentOf(emptyDocument, readLocalMoment(), readSystemStandardTimeZone())
  return { row: 'RD-7', document, editedBy: EDITED_BY_SCREEN, updatedAt: readInstantOfWrite() }
}

// Spec: BK-4, WT-9, FR-156
/** @purity pure */
export function startedDocumentOf(emptyDocument: Document, created: string, scheduleDataTimeZone: string): Document {
  const schedule = emptyDocument.scheduleData
  const utcOffset = utcOffsetOfKey(scheduleDataTimeZone) ?? schedule.scheduleDataTimeZone.utcOffset
  return { ...emptyDocument, scheduleData: { ...schedule, scheduleDataTimeZone: { utcOffset }, project: { ...schedule.project, creationDate: created } } }
}

// Why: noon, so no date of the year lands on a daylight-saving switch hour; month 0 is January, 6 July (FR-156).
const PC_OFFSET_HOUR = 12

const JANUARY = 0

const JULY = 6

// Spec: FR-156, BK-4, T-376, IMPS-745
/** @purity semi-pure-mutable */
export function readSystemStandardTimeZone(): StandardTimeZoneKey {
  const year = new Date().getFullYear()
  const offsetOn = (month: number): number => -new Date(year, month, 1, PC_OFFSET_HOUR).getTimezoneOffset()
  return standardTimeZoneKeyForSystem({ januaryOffsetMinutes: offsetOn(JANUARY), julyOffsetMinutes: offsetOn(JULY) })
}

// Spec: FR-063, IMPS-1061, IMPS-870, WM-5
/** @purity semi-pure-mutable */
export function readInstantOfWrite(): string {
  return new Date().toISOString().replace(/\.\d+Z$/, 'Z')
}

// Spec: WT-9, DV-12
/** @purity semi-pure-mutable */
export function readLocalMoment(): string {
  const now = new Date()
  const parts = [now.getFullYear(), now.getMonth() + 1, now.getDate(), now.getHours(), now.getMinutes(), now.getSeconds()]
  const [year, month, date, hours, minutes, seconds] = parts.map((part, at) => String(part).padStart(at === 0 ? 4 : 2, '0'))
  return `${year}-${month}-${date}T${hours}:${minutes}:${seconds}`
}

/** @purity semi-pure-mutable */
export function readMonotonicMs(): number {
  return performance.now()
}

/** @purity non-pure */
function beneathAndMarqueeOverlayShowerOf(surface: SvgSurface): (beneathSvg: string, overlaySvg: string) => string {
  let overlayShown = ''
  return /** @purity non-pure */ (beneathSvg, overlaySvg) => {
    surface.showSvg(beneathSvg)
    if (overlaySvg !== overlayShown) {
      overlayShown = overlaySvg
      surface.showMarqueeOverlaySvg(overlaySvg)
    }
    return beneathSvg + overlaySvg
  }
}

type CreatedSubject = NonNullable<Extract<InputAction, { kind: 'changeDocument' }>['created']>

// Spec: FR-091, HF-14, FR-019, AR-5, IMPS-829
/** @purity pure */
function creationLandingOf(
  schedule: ScheduleData,
  created: CreatedSubject,
): { readonly chosen: SessionEvent; readonly panel: PanelSubjectPick } | null {
  const lists = listsOf(schedule)
  switch (created.kind) {
    case 'task':
      if (!lists.tasks.some((one) => one.uid === created.uid)) return null
      return { chosen: { type: 'createdTaskSelected', createdTaskUid: created.uid }, panel: 'objects' }
    case 'taskGroup':
      if (!lists.taskGroups.some((one) => one.id === created.taskGroupId)) return null
      return { chosen: { type: 'createdTaskGroupSelected', createdTaskGroupId: created.taskGroupId }, panel: 'taskGroups' }
    case 'commentBox':
      if (!lists.commentBoxes.some((one) => one.id === created.id)) return null
      return { chosen: { type: 'createdCommentBoxSelected', createdCommentBoxId: created.id }, panel: 'objects' }
  }
}

// Spec: FR-068, IC-115, IO-10, IMPS-1084
// Why: the clipboard goes first: it needs the page focused, and the download's own display can take it.
/** @purity non-pure */
function copyPromptAndHandSchema(seam: Clipboard, files: FileStore | undefined, language: DisplayLanguage): Promise<boolean> {
  const text = imageToJsonPromptText(language, GREATEST_KNOWN_SCHEMA_VERSION)
  const copying = writeClipboard(seam, { kind: 'document', text })
  const schemaFile = imageToJsonSchemaFile()
  files?.downloadFile?.(schemaFile.fileName, new TextEncoder().encode(schemaFile.text))
  return copying.then((writing) => writing.ok)
}

// Spec: IMPS-867, IMPS-868, IMPS-1817
/** @purity non-pure */
export function frameLoop(
  surface: SvgSurface,
  first: Document,
  env: FrameEnvironment,
  screen?: ScreenWiring,
  files?: FileStore,
  showPointerShape?: ShowPointerShape,
  clipboard?: Clipboard,
  isStartedFromTemplate?: boolean,
  rasterizer?: Rasterizer,
  appShell?: AppShellSource,
  emptyDocument?: Document,
  fullScreen?: FullScreenHost,
  pageReload?: () => void,
): FrameLoop {
  let held: HeldDocument = { document: first, history: emptyHistory() }
  const showBeneathAndMarqueeOverlay = beneathAndMarqueeOverlayShowerOf(surface)
  let savedDocument = first
  let environment = env
  let session: ScreenSession = startingSession(
    screen?.language ?? startupDisplayLanguage(),
    screen?.themePreference ?? startupThemePreference(),
  )
  let watermarkStampedAt = readInstantOfWrite()
  const watermarkOpenedBy = watermarkOpenedByOf(readBrowserStored('S-99a'), NOT_STORED_WATERMARK_NAME['S-99a'])
  // Spec: IMPS-872, WM-2, WM-11, WM-1
  /** @purity semi-pure-mutable */
  function watermarkNow(): { readonly openedBy: string; readonly stampedAt: string } | null {
    return session.screen.watermarkDisplayState.kind === 'shown'
      ? { openedBy: watermarkOpenedBy, stampedAt: watermarkStampedAt }
      : null
  }
  let values: FrameValues | null = null
  let owed = false
  let pressed: PointerPress | null = null
  let previewDocument: Document | null = null
  let heldPropertyPanelWidth: number | null = null
  let lastPanelFaces: string | null = null
  let commandPaletteDraggedTo: { readonly x: number; readonly y: number } | null = null
  let commandPaletteCornerAtPress: { readonly x: number; readonly y: number } | null = null
  const windows = heldWindowsOf(() => shownTasks)
  let isSearchWordFocusOwed = false
  // Why: diagnosed once per held document, never per frame (decision 17).
  let delayDiagnosticsShown = false
  let delayDiagnosticsHeld: HeldDelayDiagnostics | null = null
  const parentTasks = parentTaskHoldOf()
  let agentApiEnablingWatch: ((isEnabled: boolean) => void) | null = null
  // Why: a frame value, not a region state (CR-440 decision 8): the cap is the frame's layout result.
  let stackSafetyCapToldFor: string | null = null
  let pointerAt: { readonly x: number; readonly y: number } | null = null
  let partUnderPointer: ScreenPart | null = null
  let hintReleasedEntry: IconId | null = null
  let hintTarget: HintTarget = NO_HINT_TARGET
  let grabUnderPointer: Grabbed | null = null
  let hintWalk: HintWalk | null = null
  let pointerWalk: PointerWalk | null = null
  let drawnPicture: DrawnPicture | null = null
  let isTooltipStanding = false
  let shownNotices: ScreenView['notices'] = []
  const changeWatchers = emptyChangeWatchers()

  const holder: DocumentHolder = {
    /** @purity semi-pure-mutable */
    read(): HeldDocument {
      return held
    },
    // Spec: IMPS-871
    /** @purity non-pure */
    replace(next: HeldDocument): void {
      if (next.document !== held.document) {
        watermarkStampedAt = readInstantOfWrite()
      }
      held = next
      const schedule = held.document.scheduleData
      pruneChoiceTo(selectionWithinSchedule(selectedObjectsIn(session), schedule), taskGroupsWithinSchedule(session, schedule))
      for (const pruned of resourcePruningOf(session, held.document.scheduleData)) sendToSession(pruned, null)
      // Trap: Agent API writes reach only this door; without this ask they are never painted.
      if (isSizeSettled(environment)) ask()
    },
  }

  // Why: the delivery window is changeDeliveryStateMachine.delivering; RS-23 returns from its exit.
  const audience: ChangeAudience = {
    /** @purity non-pure */
    deliver(document: Document, hasUpdatedSchedule: boolean): void {
      sendToSession(DOCUMENT_REPLACED, null)
      try {
        // Why: the AI writes back against the saved file, so the notice carries the lower line's AT-140, not the held one (HS-12).
        const handed = documentStampedAt(document, readFileSaved().fileSavedAt)
        const outcome = notifyChangeWatchers(changeWatchers, { document: handed, hasUpdatedSchedule })
        sendToSession({ type: 'changeDelivered', silentWatchers: outcome.failures.length }, null)
      } catch (fault) {
        // Trap: the window must close on a throw too, or WS-2 refuses every later write.
        sendToSession({ type: 'changeDelivered', silentWatchers: 0 }, null)
        throw fault
      }
    },
  }

  /** @purity non-pure */
  function sendToSession(event: SessionEvent, frame: FrameValues | null): void {
    const step = advanceScreenSession(session, event)
    session = step.state
    savedDocument = documentAtUnsavedMarkDrop(event, session, held.document, savedDocument)
    runSessionEffects(step.effects, effectRunners, frame)
  }

  const hands: FrameLoopHands = {
    readSession: () => session,
    readValues: () => values,
    readEnvironment: () => environment,
    readPressed: () => pressed,
    readHeld: () => held,
    isFrameOwed: () => owed,
    screen,
    clipboard,
    sendToSession,
    ask,
    runFrame,
    raiseNotice,
    writeDocument,
    settingsLimitsOf,
    collectInputContext,
    isPropertiesPanelOnScreen,
    files,
    rasterizer,
    appShell,
    sendFromFlow,
    endFileOperation,
    raiseFileFault,
    replaceHeldDocument,
    exportScene,
  }
  const { pointerShapeAt } = pressedPointerShapeOf(hands)
  const shownTasks = shownTasksHoldOf(hands, windows, { readReportTaskUids: () => delayDiagnosticsNow()?.reportTaskUids ?? null, startDelayDiagnostics: () => showDelayDiagnostics(true) })
  const owedJump = owedJumpHolder(ask)
  const { bandCeilingFor } = taskGroupBandCeilingCacheOf()
  const zoomEntranceEndsAt = zoomEntranceEndsHoldOf()
  const beneathPicture = beneathPictureHoldOf()
  const heldViewPlace = heldViewPlaceOf(hands, isStartedFromTemplate)
  const { viewSettingsOnce, forgetFitForNoPlace, leaveStartupTemplate } = heldViewPlace
  const {
    beginPointerRest, beginHintTargetDwell, startScaleMessageTimer, beginEntryRepeat, tickEntryRepeat, endEntryRepeat,
    readPointerRestedMs, readHintTargetDwellMs,
  } = frameClockWakesOf(hands)
  const { followTimedNotices } = noticeTimersOf(hands)
  const grabCarry = taskGroupGrabCarryOf(hands)
  const interactionRecorder = interactionRecorderOf(hands, () => raiseNotice(COPY_REFUSED_REASON, null))
  const { beginInteractionRecord, handInteractionRecordToClipboard } = interactionRecorder
  const fieldFocusRetries = fieldFocusRetriesOf(hands)
  const { wantFieldFocused, focusWantedField, resetFieldFocusRetries } = fieldFocusRetries
  const documentFileFlow = documentFileFlowOf(hands, heldViewPlace)
  const {
    beginReadingDocumentFile,
    beginWritingDocumentFile,
    settleIncomingDocument,
    answerOverwriteQuestion,
    readFileSaved,
    issueDelayFixBundle,
  } = documentFileFlow

  const effectRunners = effectRunnersOf({
    raiseNotice: (reason) => raiseNotice(reason, null),
    storeScreenLanguage: (language) =>
      writeBrowserStored('S-99', language, () => raiseNotice(BROWSER_STORAGE_REFUSED_REASON, null)),
    askBrowserForFullScreen,
    matchWatermarkUnlock: () => void matchWatermarkUnlock(hands, screen?.readWatermarkUnlockAnswer?.() ?? ''),
    /** @purity non-pure */
    clearSelection: () => {
      if (selectedObjectsIn(session) === NO_OBJECTS_SELECTED) return
      sendToSession(SELECTION_CLEARED, values)
      noteChoiceMoved(hands, values)
    },
    startScaleMessageTimer,
    startEntryRepeat: beginEntryRepeat,
    repeatHeldEntry,
    // Spec: IMPS-1812
    /** @purity non-pure */
    restorePaletteCorner: () => {
      if (commandPaletteCornerAtPress !== null) commandPaletteDraggedTo = commandPaletteCornerAtPress
    },
    raiseFlowSurface: (surfaceName) => sendToSession({ type: 'surfaceRaisedByFlow', surfaceName }, values),
    /** @purity non-pure */
    tellFlowSurfaceClosed: (surfaceName, frame) => {
      if (isFlowSurface(surfaceName)) sendToSession({ type: 'flowSurfaceClosed', surfaceName }, frame)
    },
    /** @purity non-pure */
    writeProgressStep: (writes, frame) => {
      if (frame !== null) carryOutAction({ kind: 'changeDocument', writes: [writes] }, frame)
    },
    readDocumentFile: beginReadingDocumentFile,
    writeDocumentFile: beginWritingDocumentFile,
    importIncomingDocument: settleIncomingDocument,
    discardIncomingDocument: () => settleIncomingDocument(null),
    answerOverwriteQuestion,
    carryOutOwedAction,
    issueDelayFixBundle,
    bringCreatedTaskGroupIntoSight: (taskGroupId) => (addedTaskGroupOwedSight = taskGroupId),
    beginInteractionRecord,
    handInteractionRecordToClipboard,
    storeAgentApiEnabling,
    focusSearchWord: () => (isSearchWordFocusOwed = true),
    raiseSearchPanel: windows.raiseSearchPanel,
    /** @purity non-pure */
    issueBaseChangeCommand: (effect, frame) => {
      const commands = baseChangeCommandsOf(effect, held.document)
      if (frame !== null && commands.length > 0) writeDocument(commands, frame)
    },
    raiseTimeShiftQuestion: (shiftMinutes, frame) => frame !== null && askTimeShift(hands, frame, shiftMinutes),
    raiseWholeScheduleShiftQuestion: (newStartDate, frame) => frame !== null && askWholeScheduleShift(hands, frame, newStartDate),
    issueCalendarCommand: (effect, frame) => frame !== null && issueCalendarCommand(hands, calendarCommandOf(effect.calendarDraft, held.document.scheduleData), frame),
  })
  sendToSession({ type: 'rememberedEnablingLoaded', isRememberedEnabled: isStartupAgentApiEnabled() }, null)

  /** @purity semi-pure-mutable */
  function isPropertiesPanelOnScreen(): boolean {
    return screen !== undefined && panelShowingIn(session) !== null
  }

  /** @purity non-pure */
  function followPanelFace(): void {
    const event = panelFaceWidthEventOf(session, lastPanelFaces)
    if (event === null) return
    lastPanelFaces = panelFacesIn(session).join()
    sendToSession(event, null)
  }

  // Spec: IMPS-610, IMPS-611, IMPS-864
  /** @purity non-pure */
  function runFrame(): void {
    owed = false
    const document = grabCarry.scrolled(previewDocument ?? held.document)
    const pointerRestedMs = readPointerRestedMs()
    const hintTargetDwellMs = readHintTargetDwellMs()
    const stored = settingsOf(document)
    shownTasks.followFrame()
    followPanelFace()
    const panelWidth = propertiesPanelWidthOf(session, heldPropertyPanelWidth)
    const regions = regionsFromScreen(environmentForRegionsOf(environment, panelWidth, shownTasks.appliedTables().length > 0), stored)
    // Trap: not the preview; a longer bar would refit and shrink the axis under the drag.
    const view = viewSettingsOnce(held.document, stored, regions)
    const settings = view.settings
    const diagnostics = delayDiagnosticsNow()
    // Trap: the drawn settings only; S-63 itself is never written for the diagnosis (DFC-1229).
    const drawnSettings = diagnostics === null ? settings : withProgressMarksShown(settings)
    drawnPicture = drawnPictureOf(drawnPicture, {
      schedule: document.scheduleData,
      settings: drawnSettings,
      regions,
      taskGroupControlsHeightPx: environment.taskGroupControlsHeightPx,
      selection: selectedObjectsIn(session),
      dualCursor: session.screen.dualCursor,
      delayDiagnostics: diagnostics?.drawing,
      parentTaskFamilies: parentTasks.familiesFor(document.scheduleData, session, hintWalk?.holder ?? null, grabUnderPointer),
      shownTaskUids: shownTasks.drawnSet(document.scheduleData),
    })
    const { layout, geometry } = drawnPicture
    const capTold = stackSafetyCapToldAfter(stackSafetyCapToldFor, layout)
    stackSafetyCapToldFor = capTold.told
    if (capTold.isNew) raiseNotice(STACK_SAFETY_CAP_REASON, null)
    const chosenObjects = pruneChoiceTo(selectionWithinDrawnTaskGroups(selectedObjectsIn(session), geometry, layout, document.scheduleData, drawnSettings, previewDocument !== null))
    values = {
      regions,
      layout,
      geometry,
      settingsMeasuredWith: stored,
      ...viewZoomValuesOf(view),
    }
    const owedSight = addedTaskGroupOwedSight
    addedTaskGroupOwedSight = null
    if (writeOwedSight(hands, owedSight, settings, values) || owedJump.land(hands, values)) {
      ask()
      return
    }
    const beneathSvg =
      beneathPicture(
        document.scheduleData,
        drawnSettings,
        layout,
        geometry,
        regions,
        chosenObjects,
        'screen',
        session.screen,
        dualCursorDrawnOf(session, pointerAt),
        rulerWeekdayWords(screenLanguageIn(session)),
        pointerAt,
        grabUnderPointer,
        watermarkNow(),
        tentativeDependencyOf(hands, pressed, pointerAt, document, drawnSettings, layout, geometry, regions),
      )
    const overlaySvg = marqueeOverlaySvg(document.scheduleData, drawnSettings, regions, session.screen, marqueeRect(pressed, pointerAt))
    const drawnSvg = showBeneathAndMarqueeOverlay(beneathSvg, overlaySvg)
    if (screen === undefined) {
      recordFrame(hands, interactionRecorder, drawnSvg, layout)
      return
    }
    const screenView =
      screenViewFromRegions(
        regions,
        document.scheduleData,
        settings,
        chosenObjects,
        session,
        screenViewReadingsOf(document, regions, layout, heldWholeOf(pressed), {
          openedFileName: session.fileFlow.openedFileName,
          ...readFileSaved(),
          isAgentApiEnabled: isAgentApiEnabledIn(session),
          themePreference: session.screen.themePreference,
          pointer: pointerAt,
          pointerRestedMs,
          hintTargetDwellMs,
          iconUnderPointer: hintEntryOf(partUnderPointer?.entry ?? null, hintReleasedEntry),
          isPointerOnHelp: partUnderPointer?.part === HELP_MODAL_SURFACE,
          isPointerOnSearchPanel: partUnderPointer?.part === SEARCH_PANEL_SURFACE,
          hintHolderUnderPointer: hintWalk?.holder ?? null,
          iconRowUnderPointer: iconRowOf(partUnderPointer),
          commandPaletteAt: paletteCornerOf(commandPaletteDraggedTo, regions, environment),
          taskGroupGrabbedAt: grabCarry.readingAt(values, pointerAt),
          isRecordingInteractions: isRecordingInteractionsIn(session),
          selectedTaskGroupIds: session.selection.chosenTaskGroups,
          selectedResourceUids: session.selection.chosenResources,
          confirmation: questionIn(session),
          ...mergeReviewIn(session),
          ...importReportLinesIn(session),
          notices: raisedNoticesOf(session),
          canUndo: held.history.done.length > 0,
          canRedo: held.history.undone.length > 0,
          zoomEntranceEnds: zoomEntranceEndsAt(values, held.document, environment.taskGroupControlsHeightPx, collectInputContext),
          ...windows.readings(session, delayDiagnosticsNow(), shownTasks.drawnSet(), documentFileFlow),
          ...parentTasks.readings(session, delayDiagnosticsShown),
          isDelayDiagnosticsReportOpen: isDelayDiagnosticsReportOpen(delayDiagnosticsShown, windows.report()),
          jumpRipple: owedJump.rippleOf(session.screen, layout, geometry, regions),
          buildVersionUtc: pageBuildVersionUtc(),
        }),
      )
    isTooltipStanding = screenView.tooltips.length > 0
    shownNotices = screenView.notices
    followTimedNotices(standingNoticesIn(session), partUnderPointer?.noticeBoxReasons ?? [])
    screen.surface.showScreenView(screenView)
    // Trap: only after showScreenView; the field it focuses does not exist before the draw.
    focusWantedField(screen.focusPropertyField)
    if (isSearchWordFocusOwed) {
      isSearchWordFocusOwed = false
      screen.focusPropertyField?.(SEARCH_WORD_ROW)
    }
    drainFieldEditNotices(hands, values)
    // Why: recorded once the focus is placed, so IR-1 reads where this frame left it.
    recordFrame(hands, interactionRecorder, drawnSvg, layout)
  }

  // Spec: PTL-13, PTL-14, QN-12
  /** @purity non-pure */
  function spentOnParentTaskChoice(input: HumanInput, frame: FrameValues): boolean {
    const answer = input.kind === 'pointer' ? screen?.surface.readScreenPartAt(input.x, input.y)?.confirmationAnswer : undefined
    const step = parentTasks.choiceStepFor(input, answer ?? null)
    if (step === null) return false
    if (step.kind === 'picked') {
      sendToSession({ type: 'objectsPicked', pickedObjects: step.picked }, frame)
      noteChoiceMoved(hands, frame)
      followChoiceOnPanel(frame)
    }
    ask()
    recordLine(hands, interactionRecorder, 'done', 'spent=parentTaskChoice frame=yes')
    return true
  }

  // Spec: IMPS-556
  /** @purity non-pure */
  function delayDiagnosticsNow(): HeldDelayDiagnostics | null {
    return delayDiagnosticsShown ? (delayDiagnosticsHeld ??= windows.keepMarkWithin(delayDiagnosticsOf(held.document, new Set(documentFileFlow.readDelayFixLog?.() ?? [])))) : null
  }

  // Spec: RW-1, S-451, FR-130, IMPS-612, IMPS-552, IMPS-554, IMPS-555, IMPS-557, IMPS-558, IMPS-559
  /** @purity non-pure */
  function showDelayDiagnostics(isShown: boolean): void {
    const isRunAgain = isShown && delayDiagnosticsShown
    delayDiagnosticsShown = isShown
    if (!isShown || isRunAgain) delayDiagnosticsHeld = null
    if (!isShown) documentFileFlow.forgetDelayFixLog()
    windows.holdReport(isRunAgain ? windows.shownReport() : isShown ? windows.reopenedReport() : null)
  }

  // Spec: RW-19
  /** @purity non-pure */
  function showDiagnosisRow(taskUid: number): void {
    const reportHeld = reportHeldOf(windows.shownReport(), delayDiagnosticsNow(), held.document, screenLanguageIn(session))
    const shown = reportHeld === null ? null : delayDiagnosticsReportShowingRow(reportHeld.window, reportHeld.view, taskUid, reportHeld)
    if (shown === null) return
    shownTasks.writeViews({ delayDiagnosisReportWindow: shown.view })
    windows.holdReport(shown.window)
  }

  // Spec: FR-134, FR-155, T-346, RW-6, RW-7, RW-12, RW-14
  /** @purity non-pure */
  function answerReportEntry(entry: IconId, filterColumn: string | null, listed?: readonly string[] | null): boolean {
    const reportHeld = reportHeldOf(windows.report(), delayDiagnosticsNow(), held.document, screenLanguageIn(session), windows.fixTablesNow(delayDiagnosticsNow(), documentFileFlow))
    return answerDelayDiagnosticsReportEntry(entry, filterColumn, reportHeld, {
      clipboard, files, raiseFileFault, holdWindow: windows.holdReport,
      confirmOverwrite: documentFileFlow.askToWriteOverDestination,
      raiseCopyRefused: () => raiseNotice(COPY_REFUSED_REASON, null),
      askFixWrite: (writeForm, fixBundle) => sendToSession({ type: 'documentFileWriteAsked', writeForm: { kind: writeForm }, fixBundle }, values),
      jumpToFix: (cell) => void (values !== null && jumpToSearchHit(hands, cell, values, { windows, answerReportEntry, jumpViewWrites: shownTasks.jumpViewWrites, oweLanding: owedJump.owe, openField: (row) => void (showPropertiesOfChoice('objects'), wantFieldFocused(row)) })),
      writeView: (view) => shownTasks.writeViews({ delayDiagnosisReportWindow: view }),
    }, listed)
  }

  /** @purity non-pure */
  function endFileOperation(ended: SessionEvent): void {
    sendToSession(ended, null)
    // Trap: ask even when nothing was raised, or a finished save paints nothing until next input.
    if (isSizeSettled(environment)) ask()
  }

  /** @purity non-pure */
  function sendFromFlow(event: SessionEvent): void {
    sendToSession(event, values)
    if (isSizeSettled(environment)) ask()
  }

  /** @purity non-pure */
  function ask(): void {
    if (owed) return
    owed = true
    const raf = globalThis.requestAnimationFrame
    if (typeof raf === 'function') raf(() => runAskedFrame())
    else runAskedFrame()
  }

  // Why: the change a press raises (a color swatch's click, FT-1) comes after the release asked this frame.
  /** @purity non-pure */
  function runAskedFrame(): void {
    if (values !== null) spendFieldCommit(hands, values)
    shownTasks.writeViews(windows.takeTypedInput(session, screen, () => windows.fixTablesNow(delayDiagnosticsNow(), documentFileFlow)), values)
    runFrame()
  }

  // Spec: FR-039, SE-1, SE-2, SE-3, SE-4, SE-5, IMPS-1244
  // Trap: kept apart from the notices region, so notices= and the Esc / Enter levels never see it.
  // Trap: the number is the held value after the press was carried out, so a write refused
  // (WS-2, a confirmation standing) shows the scale that really stands.
  /** @purity non-pure */
  function showDisplayScaleMessage(shown: { readonly end: 'max' | 'min' | null }): void {
    const percent = displayScalePercentOf(settingsOf(held.document))
    sendToSession({ type: 'displayScaleStepped', percent, end: shown.end }, values)
  }

  // Spec: ZE-5, SE-3, SE-4, SE-5
  // Why: the same one message as the display scale's, so a vertical-axis end and a scale press
  // replace each other rather than stack; the number is zoomY as a rounded percent.
  /** @purity non-pure */
  function showVerticalZoomEndMessage(shown: { readonly end: 'max' | 'min'; readonly zoomY: number }): void {
    const percent = Math.round(shown.zoomY * PERCENT_PER_WHOLE)
    sendToSession({ type: 'verticalZoomEndReached', percent, end: shown.end }, values)
  }

  // Spec: IMPS-774
  // Trap: judge the press, not the pointer now, or a pixel of drift stops the repeat.
  /** @purity non-pure */
  function repeatHeldEntry(): void {
    const frame = values
    const press = pressed
    if (frame === null || press === null) return
    // Trap: phase must become up; a down answers nothing but the press question.
    const continuation: PointerInput = { ...press.at, phase: 'up' }
    const context = collectInputContext(frame)
    carryOutAction(commandFromInput(continuation, context).action, frame)
    ask()
    tickEntryRepeat(repeatTimesOfHeldEntry().intervalMs)
  }

  // Why: a second down while one is held replaces the press, as the frame value does (JDG-57).
  /** @purity non-pure */
  function beginPointerPress(press: PointerPress, on: ScreenPart | null, frame: FrameValues): void {
    if (session.gesture.pointerPressState.kind !== 'notPressed') sendToSession(POINTER_RELEASED, frame)
    sendToSession({ type: 'pointerPressed', pressRow: press.pressRow, pressedOn: pressedOnOf(on, press.hit) }, frame)
    windows.notePress(session, on)
  }

  // Spec: IN-1, IN-1a, FR-053, T-289, IMPS-1811, IMPS-1814
  // Trap: the press drops before the event; the restorePaletteCorner effect reads the corner still held here.
  /** @purity non-pure */
  function endPointerPress(isInterrupted: boolean, frame: FrameValues): void {
    pressed = null
    sendToSession(isInterrupted ? PRESS_INTERRUPTED : POINTER_RELEASED, frame)
    commandPaletteCornerAtPress = null
    grabCarry.end(isInterrupted, frame)
    windows.endPress(isInterrupted)
    // Why: the corner the band settles on, at the moment it is let go, is the same one FR-053
    // holds afterwards; a palette not being dragged is already inside the window, so this is a no-op then.
    if (commandPaletteDraggedTo !== null) {
      commandPaletteDraggedTo = paletteCornerInWindow(
        commandPaletteDraggedTo,
        bandSizeOf(environment),
        windowSizeOf(environment),
      )
    }
  }

  // Spec: FR-076, NT-3, T-233, T-286
  /** @purity non-pure */
  function raiseNotice(reason: NoticeReason, affectedCount: number | null): void {
    sendToSession({ type: 'noticeRaised', reason, affectedCount }, null)
    if (isSizeSettled(environment)) ask()
  }

  // Spec: NT-4, NT-8, T-286
  // Why: the key names the drawn surface; a gathered one stands for every telling it holds.
  /** @purity non-pure */
  function dismissNoticeByKey(answered: string, frame: FrameValues): void {
    const tellings = shownNotices.find((one) => one.dismissKey === answered)?.raisedNotices ?? []
    for (const told of tellings) sendToSession({ type: 'noticeDismissPressed', reason: told.reason }, frame)
  }

  // Spec: NT-8, SK-19, T-283
  // Why: newestNoticeDismissAsked goes before anything else the input carries (CR-440 decision 6):
  // spendFieldCommit can raise a telling this key never saw, and the newest as of arrival is the one it dismisses.
  /** @purity non-pure */
  function spendNoticeRungFirst(input: HumanInput, frame: FrameValues): boolean {
    const isStanding = standingNoticesIn(session).length > 0
    if (isStanding && isNoticeDismissKey(input)) sendToSession(NEWEST_NOTICE_DISMISS_ASKED, frame)
    return isStanding
  }

  // Spec: NT-7
  /** @purity non-pure */
  function answerConfirmation(isProceeding: boolean, frame: FrameValues): boolean {
    if (!isQuestionAskedIn(session)) return false
    sendToSession({ type: 'confirmationAnswered', isProceeding }, frame)
    return true
  }

  // Spec: IMPS-1125
  /** @purity non-pure */
  function raiseFileFault(fault: DocumentFileFault): void {
    const reason = NOTICE_REASON_OF_FILE_FAULT[fault.reason]
    if (reason === null) return
    raiseNotice(reason, null)
  }

  /** @purity non-pure */
  function raiseWriteRefusal(refusal: PlanRefusal | ReplacementRefusal): void {
    const reason = reasonOfWriteRefusal(refusal)
    if (reason === null) return
    raiseNotice(reason, null)
  }

  // Spec: FR-025, IX-12, IMPS-949, IMPS-950
  /** @purity non-pure */
  function exportViewNow(document: Document): ExportView {
    const framed = spanExportViewOf(document, environment, shownTasks.drawnSet())
    // Trap: the held answer, not a fresh fit, or the export is laid out at a zoom the screen
    // is not showing.
    const heldSettingsAt = (regions: ScreenRegions): DocumentSettings =>
      viewSettingsOnce(document, settingsOf(document), regions).settings
    return framed ?? screenExportViewOf(document, environment, heldSettingsAt, shownTasks.drawnSet(), session.screen.dualCursor)
  }

  // Spec: FR-080, IX-12, EP-11, EP-12, ST-7, IMPS-964, IMPS-949, WM-1, WM-2
  // Why: the cap stop rides on the scene (CR-440 decision 9), so an export owes its telling by value.
  /** @purity semi-pure-mutable */
  function exportScene(): ExportSceneWithCapStop | null {
    if (!isSizeSettled(environment)) return null
    const document = held.document
    const { regions, settings, layout, dualCursor } = exportViewNow(document)
    const nothingSelected = emptySelection()
    const geometry = geometryFromLayout(
      document.scheduleData,
      settings,
      layout,
      regions,
      nothingSelected,
      dualCursor,
    )
    return {
      svg: svgFromSchedule(
        document.scheduleData,
        settings,
        layout,
        geometry,
        regions,
        nothingSelected,
        'export',
        session.screen,
        null,
        rulerWeekdayWords(screenLanguageIn(session)),
        null,
        null,
        // Trap: not the picture's root, whose default S-144 would restore a watermark the person hid.
        watermarkNow(),
      ),
      regions,
      screenView: screenViewFromRegions(
        regions,
        document.scheduleData,
        settings,
        nothingSelected,
        pictureSessionOf(session),
        screenViewReadingsOf(document, regions, layout, null, {
          openedFileName: null,
          ...NO_FILE_SAVED,
          isAgentApiEnabled: false,
          themePreference: session.screen.themePreference,
          pointer: null,
          pointerRestedMs: 0,
          hintTargetDwellMs: 0,
          iconUnderPointer: null,
          hintHolderUnderPointer: null,
          commandPaletteAt: paletteCornerOf(null, regions, environment),
          taskGroupGrabbedAt: null,
          isRecordingInteractions: false,
          selectedTaskGroupIds: [],
          selectedResourceUids: [],
          confirmation: null,
          mergeCandidates: [],
          unreadColumns: [],
          droppedTaskNames: [],
          missingTaskNames: [],
          notices: [],
          searchPanel: windows.searchPanel(),
        // Trap: canUndo and canRedo stay absent; false would draw a faint undo entrance.
        }),
      ),
      settings,
      themePreference: session.screen.themePreference,
      themeHue: themeHueDegreesOf(settingsOf(document)),
      capStopTaskGroupId: layout.stackSafetyCapReached?.taskGroupId ?? null,
    }
  }

  // Spec: IMPS-1780
  /** @purity semi-pure-mutable */
  function settingsLimitsOf(frame: FrameValues | null): SettingsLimits {
    // Trap: the frame's widths; stored ones drift the sum by a held divider's travel.
    return {
      zoomMin: NOT_STORED_ZOOM_BOUNDS['S-97'],
      zoomMax: NOT_STORED_ZOOM_BOUNDS['S-98'],
      taskGroupAreaWidthWithoutPanels:
        frame === null
          ? 0
          // Trap: the DRAWN panel widths, as the regions are: FR-039 scales S-79 on the way
        // into a drawing, so a stored width here would not add back up to the canvas.
        : frame.regions.taskGroupArea.width +
            frame.regions.taskGroupPanel.width +
            frame.regions.propertiesPanel.width,
    }
  }

  // Spec: IMPS-1069
  /** @purity non-pure */
  function storeAgentApiEnabling(): void {
    // Trap: only a press reaches here, and a press always moves the root (T-296); telling an unmoved
    // value would make the installer overwrite a reference already handed out.
    const isEnabled = isAgentApiEnabledIn(session)
    writeBrowserStored('S-99b', String(isEnabled), () => raiseNotice(BROWSER_STORAGE_REFUSED_REASON, null))
    agentApiEnablingWatch?.(isEnabled)
  }

  const snapshotSource: AgentApiSeams['source'] = {
    /** @purity non-pure */
    readSnapshot() {
      drainFieldEditNotices(hands, values)
      const frame = values
      return {
        document: held.document,
        documentAsWritten: heldViewPlace.documentAsShown(documentStampedAt(held.document, readFileSaved().fileSavedAt)),
        selection: selectedObjectsIn(session),
        frame,
        exportScene: exportScene(),
        isGestureInFlight: isChangingDocumentIn(session),
        isEditingInPlace: isEditingFieldIn(session),
        isQuestionAsked: isQuestionAskedIn(session),
        isDeliveringNotices: isDeliveringNoticesIn(session),
        historyLimits: HISTORY_LIMITS,
        settingsLimits: settingsLimitsOf(frame),
        defaultTaskGroupName: DEFAULT_TASK_GROUP_NAME,
        readAt: readInstantOfWrite(), localReadAt: readLocalMoment(),
      }
    },
  }

  /** @purity semi-pure-mutable */
  function collectPress(at: PointerInput, frame: FrameValues, on: ScreenPart | null): PointerPress {
    const resolving = at.clickCount >= 2 ? 'doubleClick' : 'press'
    // Trap: without the Task Group Lanes test a bar clipped under the Task Group Panel still takes the press.
    const hit =
      on === null && regionAtPointer(frame.regions, at.x, at.y) === 'taskGroupArea'
        ? itemAtPointer(frame.geometry, at.x, at.y, grabSizesOf(), resolving, landedLinkIn(session))
        : null
    const pressRow = pressedRowOf({ at, hit }, { screen: session.screen, dualCursorFollowing: dualCursorFollowingIn(session), selection: selectedObjectsIn(session) })
    return {
      at,
      hit,
      on,
      pressRow,
      followedTo: { x: at.x, y: at.y },
      isTaskGroupGrabCarried: false,
      ...measuredAtPress(frame),
    }
  }

  // Spec: PE-0
  // Why: the whole Schedule Canvas, ruler band included, and whatever modifier is held: a press or
  // Why: a drag there must not hand the browser its own text selection.
  /** @purity semi-pure-mutable */
  function startsNoTextSelection(input: HumanInput, frame: FrameValues): boolean {
    if (input.kind !== 'pointer') return false
    const down = input.phase === 'down' && input.button === 'left'
    const drag = input.phase === 'move' && pressed !== null && pressed.at.button === 'left'
    if (!down && !drag) return false
    const region = regionAtPointer(frame.regions, input.x, input.y)
    return region === 'taskGroupArea' || region === 'timeRuler' || region === 'scheduleCanvas'
  }

  // Spec: T-023d, EZ-6
  // Why: one walk per input answers the press and the hint; its regions are built once per drawn geometry.
  /** @purity non-pure */
  function answersAtPointerOf(frame: FrameValues, x: number, y: number, on: ScreenPart | null): PointerAnswers {
    if (on !== null) return NO_POINTER_ANSWERS
    if (regionAtPointer(frame.regions, x, y) !== 'taskGroupArea') return NO_POINTER_ANSWERS
    if (dualCursorFollowingIn(session) !== null) return NO_POINTER_ANSWERS
    const landed = landedLinkIn(session)
    if (pointerWalk?.geometry !== frame.geometry || pointerWalk.landed !== landed) {
      pointerWalk = pointerWalkOf(frame.geometry, grabSizesOf(), landed)
    }
    return answersAtPointer(pointerWalk, x, y)
  }

  /** @purity non-pure */
  function pruneChoiceTo(remainingObjects: Selection, chosenTaskGroups = session.selection.chosenTaskGroups): Selection {
    if (remainingObjects !== selectedObjectsIn(session) || chosenTaskGroups !== session.selection.chosenTaskGroups) {
      sendToSession({ type: 'selectionPruned', remainingObjects, chosenTaskGroups }, null)
      noteChoiceMoved(hands, null)
    }
    return selectedObjectsIn(session)
  }

  let addedTaskGroupOwedSight: string | null = null

  /** @purity non-pure */
  function collectInputContext(
    frame: FrameValues,
    isNoticeStanding: boolean = standingNoticesIn(session).length > 0,
  ): InputContext {
    drainFieldEditNotices(hands, values)
    const drawnTaskGroupBoxes = drawnTaskGroupBoxesOf(frame.layout, frame.regions)
    const withoutCeiling: InputContext = {
      document: grabCarry.scrolled(held.document),
      layout: frame.layout,
      geometry: frame.geometry,
      regions: frame.regions,
      screen: session.screen,
      selection: selectedObjectsIn(session),
      chosenTaskGroups: session.selection.chosenTaskGroups,
      chosenResources: session.selection.chosenResources,
      zoomStep: NOT_STORED_ZOOM_STEP['S-96'],
      zoomMin: NOT_STORED_ZOOM_BOUNDS['S-97'],
      zoomMax: NOT_STORED_ZOOM_BOUNDS['S-98'],
      ...zoomContextOf(frame),
      ...(environment.taskGroupControlsHeightPx === undefined
        ? {}
        : { taskGroupControlsHeightPx: environment.taskGroupControlsHeightPx }),
      pressed,
      isTextEntryUnsettled: isEditingFieldIn(session),
      isTextFieldFocusWanted: isFieldFocusWanted(hands),
      isSearchWordFocused: SEARCH_FIELD_ROWS.has(screen?.readFocusPosition?.() ?? ''),
      ...windowFocusContextOf(screen, session, {
        report: windows.report(), resourceList: windows.resourceList(), holidaySettings: windows.holidaySettings(),
        schedule: held.document.scheduleData, view: shownTasks.views().resourceListWindow,
      }),
      diagnosisMarkedTaskUids: delayDiagnosticsNow()?.markedTaskUids ?? NO_MARKED_TASKS,
      isPropertiesPanelShowing: isPropertiesPanelOnScreen(),
      isNoticeStanding,
      drawnTaskGroupIds: drawnTaskGroupBoxes.map((one) => one.taskGroupId),
      drawnTaskGroupBoxes,
      isSurfaceStanding: isAnySurfaceStanding(session),
      dualCursorFollowing: dualCursorFollowingIn(session),
      today: readToday(),
      newTaskGroupId: crypto.randomUUID(),
      newCommentBoxId: crypto.randomUUID(),
      newHighlightBoxId: crypto.randomUUID(),
    }
    // Why: asked only by a vertical-axis zoom, and remembered across contexts, so the shell's second
    // reading of one input and every later notch reuse the walk (DFC-610).
    return {
      ...withoutCeiling,
      taskGroupBandCeiling: (drawnZoomX: number, upTo: number, enough?: number): number =>
        bandCeilingFor(withoutCeiling, drawnZoomX, upTo, enough),
    }
  }

  // Spec: WS-2, AG-9
  /** @purity non-pure */
  function collectWriteMoment(isSettlingFieldCommit = false): WriteMoment {
    if (!isSettlingFieldCommit) drainFieldEditNotices(hands, values)
    return {
      gestureInFlight: isChangingDocumentIn(session),
      editingInPlace: !isSettlingFieldCommit && isEditingFieldIn(session),
      questionAsked: isQuestionAskedIn(session),
      deliveringNotices: isDeliveringNoticesIn(session),
    }
  }

  // Spec: IMPS-465
  /** @purity non-pure */
  function writeDocument(
    commands: readonly DocumentCommand[],
    frame: FrameValues,
    isSettlingFieldCommit = false,
  ): void {
    const settingsLimits = settingsLimitsOf(frame)
    const documentBefore = held.document
    const outcome = applyDocumentChange(
      {
        commands,
        expectedStamp: held.document.documentStamp,
        moment: collectWriteMoment(isSettlingFieldCommit),
        historyLimits: HISTORY_LIMITS,
        settingsLimits,
        defaultTaskGroupName: DEFAULT_TASK_GROUP_NAME,
        newTaskGroupId: crypto.randomUUID(),
        editedBy: EDITED_BY_SCREEN,
        updatedAt: readInstantOfWrite(),
        drawnTipLanePercents: drawnTipLanePercentsOf(documentBefore.scheduleData, frame.layout, frame.geometry.commentBoxes),
      },
      holder,
      audience,
    )
    if (outcome.ok) {
      if (held.document !== documentBefore) sendToSession(DOCUMENT_EDIT_LANDED, frame)
      shownTasks.holdCreatedTasks(documentBefore.scheduleData, held.document.scheduleData)
      const recounted = outcome.report.recountedTaskUids.length
      if (recounted > 0) raiseNotice(RECOUNTED_PERCENT_COMPLETE_REASON, recounted)
      return
    }
    raiseWriteRefusal(outcome.refusal)
  }

  /** @purity non-pure */
  function replaceHeldDocument(call: ReplacementCall): boolean {
    // Trap: the held stamp, not the incoming one, which would refuse every replacement.
    const outcome = replaceHeldDocumentAt(call, held.document.documentStamp)
    if (!outcome.ok) raiseWriteRefusal(outcome.refusal)
    return outcome.ok
  }

  /** @purity non-pure */
  function replaceHeldDocumentAt(call: ReplacementCall, expectedStamp: Document['documentStamp']): ReplaceOutcome {
    const outcome = replaceDocument(
      {
        expectedStamp,
        moment: collectWriteMoment(),
        call,
        defaultTaskGroupName: DEFAULT_TASK_GROUP_NAME,
        newTaskGroupId: crypto.randomUUID(),
      },
      holder,
      audience,
    )
    if (!outcome.ok) return outcome
    // Trap: roads outside a happening reach here, and nothing else clears the preview for them.
    previewDocument = null
    heldPropertyPanelWidth = null
    const landing = landingOfReplacement(call.row, held.document === savedDocument)
    if (landing !== null) sendToSession(landing, values)
    if (OPEN_OR_NEW_ROWS.has(call.row)) leaveStartupTemplate()
    if (OPEN_OR_NEW_ROWS.has(call.row)) sendToSession(DOCUMENT_REPLACED_BY_OPEN_OR_NEW, values)
    if (call.row === 'RD-7') documentFileFlow.forgetOpenedFile()
    // Trap: the rows that make it another document, or an arriving document is drawn at the
    // fit the one before it was given.
    if (call.row === 'RD-4' || call.row === 'RD-6' || call.row === 'RD-7') {
      forgetFitForNoPlace()
      shownTasks.noteDocumentReplaced(() => showDelayDiagnostics(false))
    }
    if (isSizeSettled(environment)) ask()
    return outcome
  }

  /** @purity non-pure */
  function carryOutOwedAction(owedAction: FileFlowOwedAction, frame: FrameValues | null): void {
    if (owedAction.kind === 'startNewDocument') {
      // Trap: not RD-6, whose history cell differs.
      if (emptyDocument !== undefined) replaceHeldDocument(startingAfreshCall(emptyDocument))
      return
    }
    if (owedAction.kind === 'resetGrs') return resetGrs(pageReload)
    if (owedAction.kind === 'openDocumentFile') {
      // Why: the person pressed go on, so the browser lets the file window open as IC-1 does.
      if (files !== undefined) sendToSession({ type: 'documentOpenAsked', openRoute: OPEN_ROUTE_FROM_CHOOSER }, frame)
      return
    }
    if (frame === null) return
    const before = held.document
    for (const bundle of owedAction.writes) writeDocument(bundle, frame)
    if (held.document !== before && isTimeShiftWrite(owedAction.writes)) sendToSession(TIME_SHIFT_LANDED, frame)
    if (held.document !== before && isWholeScheduleShiftWrite(owedAction.writes)) sendToSession(WHOLE_SCHEDULE_SHIFT_LANDED, frame)
    if (owedAction.created !== null) standOnWhatWasCreated(owedAction.created)
  }

  // Spec: FR-095, SK-25, IC-98
  /** @purity non-pure */
  const askToStartNewDocument = (frame: FrameValues | null): void =>
    sendToSession({ type: 'newDocumentEntryPressed', question: discardQuestionOf(held.document) }, frame)

  // Spec: IMPS-613, IMPS-864, IMPS-1840
  /** @purity non-pure */
  function answerSettledEntry(entry: IconId, surface: string | null, frame: FrameValues, filterColumn: string | null, listed: readonly string[] | null): boolean {
    if (entry === CLOSE_SURFACE_ENTRY && surface === PROPERTIES_PANEL_SURFACE) {
      sendToSession(PANEL_CLOSE_ASKED, frame)
      return true
    }
    const isReportOpen = isDelayDiagnosticsReportOpen(delayDiagnosticsShown, windows.report())
    const diagnosisAnswer = answerDelayDiagnosticsEntry(entry, surface, { isReportOpen, show: showDelayDiagnostics, closeReport: () => answerReportEntry(CLOSE_SURFACE_ENTRY, null) })
    if (diagnosisAnswer !== null) return diagnosisAnswer
    if (surface === DELAY_DIAGNOSTICS_REPORT_SURFACE && answerReportEntry(entry, filterColumn, listed)) return true
    const rows = { schedule: held.document.scheduleData, language: screenLanguageIn(session), chosenResourceUids: session.selection.chosenResources, hands, frame }
    const tableWindowAnswer = answerToolWindowEntry({ entry, surface, filterColumn, listed }, windows, shownTasks, rows)
    if (tableWindowAnswer !== null) return tableWindowAnswer
    const searchStep = searchPanelAfterEntry(
      windows.searchPanel(), shownTasks.views().searchWindow, entry, session, held.document.scheduleData, filterColumn, delayDiagnosticsNow()?.drawing.symbolByUid, listed,
    )
    if (searchStep !== null) {
      shownTasks.holdSearchStep(searchStep, frame)
      return true
    }
    if (parentTasks.toggleIfLinksEntry(entry)) return true
    // Why: spent only when S-63 is already off; otherwise the translator's write turns it off.
    if (entry === PROGRESS_MARKER_ENTRY && delayDiagnosticsShown) {
      showDelayDiagnostics(false)
      return settingsOf(held.document).scheduleCanvasElements?.isProgressStatusMarkVisible === false
    }
    if (entry === SCREEN_LANGUAGE_ENTRY) {
      const language = screenLanguageIn(session) === 'ja' ? 'en' : 'ja'
      sendToSession({ type: 'screenLanguageChosen', screenLanguage: language }, frame)
      return true
    }
    if (entry === HELP_LANGUAGE_ENTRY) {
      const helpLanguage = (session.screen.helpLanguage ?? screenLanguageIn(session)) === 'ja' ? 'en' : 'ja'
      sendToSession({ type: 'helpLanguageChosen', helpLanguage }, frame)
      return true
    }
    if (entry === PALETTE_MINIMIZE_ENTRY) {
      sendToSession({ type: 'paletteMinimizeToggled' }, frame)
      return true
    }
    if (entry === INTERACTION_RECORD_ENTRY) {
      sendToSession(INTERACTION_RECORD_TOGGLED, frame)
      return true
    }
    if (entry === MILESTONE_LIST_ENTRY) {
      sendToSession({ type: 'milestoneListToggled' }, frame)
      return true
    }
    if (entry === NEW_DOCUMENT_ENTRY) {
      askToStartNewDocument(frame)
      return true
    }
    if (entry === GRS_RESET_ENTRY) {
      sendToSession(grsResetEntryPressedOf(held.document, session), frame)
      return true
    }
    const openChoice = OPEN_CHOICE_OF_ENTRY[entry]
    if (openChoice !== undefined) {
      if (fileOperationKindIn(session) !== 'awaitingOpenChoice') return false
      answerOpenChoice(hands, openChoice, frame)
      return true
    }
    const mergeMapping = MERGE_MAPPING_OF_ENTRY[entry]
    if (mergeMapping !== undefined) {
      if (fileOperationKindIn(session) !== 'awaitingMergeMapping') return false
      sendToSession({ type: 'flowSurfaceAnswered', surfaceName: DIFFERENCE_REVIEW_ROW }, frame)
      sendToSession({ type: 'mergeMappingAnswered', mergeMapping }, frame)
      return true
    }
    return false
  }

  // Spec: IMPS-965, IMPS-966, IMPS-962, IMPS-963, IX-6, IMPS-1959, IMPS-1112, IMPS-1113, TC-8, IMPS-1810
  /** @purity non-pure */
  function carryOutAction(action: InputAction | null, frame: FrameValues, hasSettledFieldEntry = false): void {
    if (action === null) return
    switch (action.kind) {
      case 'changeDocument': {
        // Why: a standing question is WS-2's to refuse (UN-8 passes); a second question is never raised.
        const raised = isQuestionAskedIn(session) ? null : changeQuestionRaisedBy(action, held.document)
        if (raised !== null) return sendToSession(raised, frame)
        if (action.picked !== undefined) return landCopyDrag(hands, action.writes.flat(), action.picked, frame)
        for (const bundle of action.writes) writeDocument(bundle, frame)
        if (action.created !== undefined) standOnWhatWasCreated(action.created)
        return
      }
      case 'undoEdit':
        if (held.history.done.length === 0) {
          raiseNotice(NOTHING_TO_DO_REASON, null)
          return
        }
        logAgentChangeTakenBack(held.history)
        replaceHeldDocument({ row: 'RD-1' })
        return
      case 'redoEdit':
        if (held.history.undone.length === 0) {
          raiseNotice(NOTHING_TO_DO_REASON, null)
          return
        }
        replaceHeldDocument({ row: 'RD-2' })
        return
      case 'copySelection':
        copyForPaste(hands)
        return
      case 'pasteClipboard':
        pasteWhatWasCopied(hands, frame)
        return
      case 'openDocumentFile':
        if (files === undefined) return
        sendToSession({ type: 'documentOpenAsked', openRoute: action.openRoute ?? OPEN_ROUTE_FROM_CHOOSER }, frame)
        return
      case 'copyPictureToClipboard': {
        const seam = clipboard
        if (seam === undefined) return
        const paint = rasterizer
        if (paint === undefined) {
          raiseNotice(SEAM_ABSENT_REASON, null)
          return
        }
        const scene = exportScene()
        if (scene === null) return
        const capStopInPicture = scene.capStopTaskGroupId
        // Trap: the same PNG road as IO-4, not exportSvg; FR-025 puts one image/png on the
        // board and forbids the SVG text beside it.
        void exportPng(paint, scene).then(/** @purity non-pure */ async (painted) => {
          if (!painted.ok) {
            raiseNotice(HEIGHT_CEILING_REASON, null)
            return
          }
          if (!painted.png.ok) {
            raiseNotice(NOTICE_REASON_OF_RASTER_FAULT[painted.png.fault.reason], null)
            return
          }
          const writing = await writeClipboard(seam, {
            kind: 'picture',
            pngBytes: painted.png.pngBytes,
          })
          // Why: RS-68 only after the board took the picture; a refused write is RS-15 alone (FR-025 MUST NOT).
          if (!writing.ok) return void raiseNotice('RS-15', null)
          raiseNotice(PICTURE_COPIED_REASON, null)
          if (capStopInPicture !== null) raiseNotice(STACK_SAFETY_CAP_REASON, null)
        })
        return
      }
      case 'reopenDocumentFile':
        if (files === undefined) return
        sendToSession({ type: 'documentOpenAsked', openRoute: OPEN_ROUTE_REOPEN }, frame)
        return
      case 'startNewDocument':
        askToStartNewDocument(frame)
        return
      case 'saveDocumentFile':
        if (files === undefined) return
        sendToSession({ type: 'documentFileWriteAsked', writeForm: SAVE_WRITE_FORM, fixBundle: null }, frame)
        return
      case 'dismissNotice':
        // Why: spent at the head of receiveInput (spendNoticeRungFirst), before any other rung (NT-8).
        return
      case 'settleTextEntry':
        settleOnScreen(frame, hasSettledFieldEntry)
        return
      case 'tellEntryHasNothingToDo':
        raiseNotice(
          action.situation === null
            ? NOTHING_TO_DO_REASON
            : NOTICE_REASON_OF_SPENT_ENTRANCE[action.situation],
          null,
        )
        return
      case 'editInPlace':
        if (action.target.kind !== 'documentTitle') showPropertiesOfChoice(action.target.kind === 'taskGroupName' ? 'taskGroups' : 'objects')
        wantFieldFocused(FIELD_ROW_OF_IN_PLACE_TARGET[action.target.kind])
        return
      case 'moveCommandPalette': {
        // Trap: each travel is an increment on the last corner; measuring from the press overshoots.
        const from = paletteCornerOf(commandPaletteDraggedTo, frame.regions, environment)
        commandPaletteDraggedTo = paletteCornerInWindow(
          { x: from.x + action.by.dx, y: from.y + action.by.dy },
          bandSizeOf(environment),
          windowSizeOf(environment),
        )
        if (pressed !== null && pressed.followedTo !== undefined) {
          const followed = pressed.followedTo
          pressed = {
            ...pressed,
            followedTo: { x: followed.x + action.by.dx, y: followed.y + action.by.dy },
          }
        }
        return
      }
      case 'followTaskGroupGrab':
        // Why: the carry goes back onto the press because UF-30 is pure and cannot remember it.
        if (pressed !== null) pressed = { ...pressed, isTaskGroupGrabCarried: true }
        sendToSession(TASK_GROUP_GRAB_TRAVEL_PASSED, frame)
        return
      case 'scrollTaskGroupGrab':
        grabCarry.scrollTo(action.to)
        return
      case 'chooseTaskGroup': {
        // Trap: read the held set, not the drawn task group; FR-048 may skip a paint, so a picture can be older.
        const chosenTaskGroups = taskGroupsChosenWith(session.selection.chosenTaskGroups, action.taskGroupId, action.isExtending)
        sendToSession({ type: 'taskGroupsPicked', chosenTaskGroups }, frame)
        showPropertiesOfChoice('taskGroups')
        sendToSession(FIELD_FOCUS_WITHDRAWN, frame)
        return
      }
      case 'chooseResources':
        sendToSession({ type: 'resourcesPicked', chosenResources: action.uids }, frame)
        return
      case 'toggleChosenResource': {
        const chosen = session.selection.chosenResources
        const chosenResources = chosen.includes(action.uid)
          ? chosen.filter((one) => one !== action.uid)
          : [...chosen, action.uid]
        sendToSession({ type: 'resourcesPicked', chosenResources }, frame)
        return
      }
      case 'toggleDocumentSettingsProperties':
        sendToSession({ type: 'settingsEntryPressed' }, frame)
        return
      case 'toggleAgentApi':
        sendToSession(AGENT_API_ENTRY_PRESSED, frame)
        return
      case 'copyImageToJsonPrompt':
        copyImageToJsonPrompt()
        return
    }
  }

  // Spec: SK-19, FR-091, T-280, IMPS-1877, IMPS-1910, IMPS-1912
  /** @purity non-pure */
  function settleOnScreen(frame: FrameValues, hasSettledFieldEntry: boolean): void {
    if (isAnySurfaceStanding(session)) return
    drainFieldEditNotices(hands, values)
    const isNameEnded = isCreatedNameEndedIn(session)
    // Trap: the naming answer first; the guard after it would leave the panel up (FR-091).
    const hasUnsettledEntry = !isNameEnded && (hasSettledFieldEntry || isEditingFieldIn(session))
    const settleKey = { type: 'settleKeyPressed', hasSurfaceOrConfirmation: false, hasUnsettledEntry } as const
    sendToSession(isNameEnded ? { type: 'createdNameSettled' } : settleKey, frame)
  }

  /** @purity non-pure */
  function followChoiceOnPanel(frame: FrameValues): void {
    const subject = subjectOfChoice(selectedObjectsIn(session), session.selection.chosenTaskGroups, session, 'inferredFromShownPanel')
    if (subject !== null) sendToSession({ type: 'selectionMoved', subject }, frame)
  }

  // Spec: FR-068, IC-115, RS-65, UF-48, IO-10, IMPS-1078, IMPS-1084, FR-368
  /** @purity non-pure */
  function copyImageToJsonPrompt(): void {
    const seam = clipboard
    if (seam === undefined) {
      raiseNotice(COPY_REFUSED_REASON, null)
      return
    }
    // Trap: started inside the input's own call; deferred, the browser can refuse the write and the download.
    void copyPromptAndHandSchema(seam, files, screenLanguageIn(session)).then(/** @purity non-pure */ (isCopied) => {
      raiseNotice(isCopied ? PROMPT_COPIED_REASON : COPY_REFUSED_REASON, null)
    })
  }

  // Spec: IMPS-812, IMPS-814, IMPS-817
  /** @purity non-pure */
  function askBrowserForFullScreen(): void {
    const tellRefused = (): void => raiseNotice(FULL_SCREEN_REFUSED_REASON, null)
    const host = fullScreen
    if (host === undefined) {
      tellRefused()
      return
    }
    // Trap: asked here, inside the input's own call; deferred to a frame, the browser's
    // user-activation window can close first. S-99f waits for fullScreenChanged.
    const request = host.isFullScreen() ? host.exitFullScreen() : host.requestFullScreen()
    void request.catch(tellRefused)
  }

  /** @purity non-pure */
  function showPropertiesOfChoice(pick: PanelSubjectPick): void {
    const subject = subjectOfChoice(selectedObjectsIn(session), session.selection.chosenTaskGroups, session, pick)
    if (subject === null) return
    sendToSession({ type: 'propertiesOfChoiceAsked', subject }, values)
  }

  // Spec: FR-091, HF-14, HF-17, IMPS-1914, IMPS-829
  /** @purity non-pure */
  function standOnWhatWasCreated(created: CreatedSubject): void {
    const landing = creationLandingOf(held.document.scheduleData, created)
    if (landing === null) return
    sendToSession(landing.chosen, values)
    showPropertiesOfChoice(landing.panel)
    resetFieldFocusRetries()
    if (created.kind === 'commentBox') wantFieldFocused(FIELD_ROW_OF_IN_PLACE_TARGET.commentBoxText)
    else sendToSession({ type: 'creationLanded', created }, values)
  }

  // Spec: IMPS-857
  /** @purity semi-pure-mutable */
  function owesFrame(
    input: HumanInput,
    before: InputContext,
    sessionBefore: ScreenSession,
    partBefore: ScreenPart | null,
    grabBefore: Grabbed | null,
    noticesBefore: ScreenSession['notices'],
    hasKeyActed: boolean,
  ): boolean {
    if (input.kind !== 'pointer') {
      if (pressed !== null) return true
      if (held.document !== before.document || session !== sessionBefore) return true
      if (session.notices !== noticesBefore) return true
      // Trap: a key that acted on nothing and moved nothing would draw the frame already shown;
      // a held Shift, Ctrl or Alt repeats its press about 30 times a second.
      return input.kind === 'key' && (hasKeyActed || !isSameGrab(grabUnderPointer, grabBefore))
    }
    if (input.phase !== 'move') return true
    if (pressed !== null) return true
    if (sessionBefore.screen.guideCursorMode !== GUIDE_CURSOR_NONE) return true
    if (dualCursorFollowingIn(session) !== null) return true
    if (session !== sessionBefore || held.document !== before.document) return true
    if (!isSameScreenPart(partUnderPointer, partBefore)) return true
    if (isTooltipStanding) return true
    return !isSameGrab(grabUnderPointer, grabBefore)
  }

  // Spec: EZ-2, IN-3
  // Why: after the grab is read, since a task is a target; the icon's wait and the Esc-dismissed
  // tooltip both follow the target, never a move inside it.
  /** @purity non-pure */
  function noteHintTarget(frame: FrameValues): void {
    const next = hintTargetOf(partUnderPointer, hintWalk?.holder ?? null)
    if (isSameHintTarget(next, hintTarget)) return
    hintTarget = next
    beginHintTargetDwell()
    sendToSession(HINT_TARGET_CHANGED, frame)
  }

  /** @purity non-pure */
  function receiveInput(input: HumanInput): void {
    recordHappening(hands, interactionRecorder, input)
    // Trap: before values is read; the frame it may draw replaces them.
    tryWantedFieldBeforeInput(hands, fieldFocusRetries, input)
    // Trap: before sessionBefore is taken; a notice drained later would owe a frame on its own.
    drainFieldEditNotices(hands, values)
    const frame = values
    if (frame === null) {
      recordLine(hands, interactionRecorder, 'dropped', 'reason=noFrameHasRunYet')
      return
    }

    // Trap: the notice rung is spent before spendFieldCommit, whose settling can raise a telling this key never saw.
    const noticesBefore = session.notices
    const isNoticeStandingOnArrival = spendNoticeRungFirst(input, frame)

    const hasSettledFieldEntry = spendFieldCommit(hands, frame)
    // Why: the wheel scrolls the window's table or the Properties Panel and leaves the chart still (SV-15, T-023).
    if (input.kind === 'wheel' && isLeftToTheHost(input, screen?.surface)) {
      recordLine(hands, interactionRecorder, 'done', 'spent=tableWindowWheel')
      return
    }
    if (spentOnParentTaskChoice(input, frame)) return

    const partBefore = partUnderPointer
    const grabBefore = grabUnderPointer
    if (input.kind === 'pointer') {
      // Trap: first in this block; the NT-8 dismissal below returns early, and the repeat would tick for ever.
      if (input.phase === 'up' || input.phase === 'lost') endEntryRepeat()
      // Trap: judged on the point; hosts report moves that never leave the pixel, which would hold the rest open.
      const hasMoved = pointerAt === null || pointerAt.x !== input.x || pointerAt.y !== input.y
      pointerAt = { x: input.x, y: input.y }
      if (hasMoved) beginPointerRest()
      partUnderPointer =
        screen === undefined ? null : screen.surface.readScreenPartAt(input.x, input.y)
      const entryUnder = partUnderPointer?.entry ?? null
      hintReleasedEntry = hintReleasedEntryAfter(hintReleasedEntry, input, pressed !== null, entryUnder)
      if (input.phase === 'down') {
        pressed = collectPress(input, frame, partUnderPointer)
        commandPaletteCornerAtPress =
          partUnderPointer?.entry === PALETTE_GRAB_BAND_ENTRY
            ? paletteCornerOf(commandPaletteDraggedTo, frame.regions, environment)
            : null
        beginPointerPress(pressed, partUnderPointer, frame)
      }
      if (input.phase === 'up' && partUnderPointer?.noticeDismissKey != null) {
        endPointerPress(false, frame)
        dismissNoticeByKey(partUnderPointer.noticeDismissKey, frame)
        ask()
        recordLine(hands, interactionRecorder, 'done', 'spent=noticeDismiss frame=yes')
        return
      }
    }

    if (isQuestionAskedIn(session) && input.kind === 'key' && isConfirmationAnswerKey(input.key)) {
      answerConfirmation(input.key === CONFIRMATION_PROCEED_KEY, frame)
      ask()
      recordLine(hands, interactionRecorder, 'done', `spent=confirmation=${input.key} frame=yes`)
      return
    }

    const sessionBefore = session
    if (isLandingMarkClearedBy(input, session, pressed, frame.regions)) sendToSession(LANDING_MARK_CLEAR_ASKED, frame)
    // Trap: one context for all three members; rebuilding it reads the clock again (R7.4).
    const context = collectInputContext(frame, isNoticeStandingOnArrival)
    // Trap: asked before the members run; asked after an Esc rung is spent, one press spends two levels.
    const escapeLevel = escapeLevelOf(
      input,
      context,
      isQuestionAskedIn(session),
      isPropertiesPanelOnScreen(),
      isTooltipStanding,
    )
    const pickedObjects = parentTasks.pickedAfter(pickedObjectsOf(input, context, escapeLevel), context.selection, pointerAt)
    const translated = commandFromInput(input, context)
    const hasChoiceMoved =
      pickedObjects !== context.selection || isTaskGroupChoiceSpentBy(input, context, escapeLevel, translated)
    if (hasChoiceMoved) {
      sendToSession(choiceEventOf(input, pickedObjects), frame)
      noteChoiceMoved(hands, frame)
    }
    const screenEvent = screenEventFromInput(input, context)
    if (screenEvent !== null && isSentBeforePressDrops(screenEvent, frame)) sendToSession(screenEvent, frame)
    if (translated.landingMarked !== undefined) sendToSession(continuationMarkClickedOf(translated.landingMarked), frame)
    if (escapeLevel === 'confirmation') answerConfirmation(false, frame)
    windows.spendEscapeRung(hands, escapeLevel, frame)

    // Trap: dropped after the translator read the press (CS-2) and before the write below,
    // because WS-2 refuses a write during a gesture (AG-9).
    const isDragInterrupted =
      escapeLevel === 'gesture' || (input.kind === 'pointer' && input.phase === 'lost')
    windows.followGrab(session, input, context.pressed)
    if (hasEndedGesture(input) || escapeLevel === 'gesture') endPointerPress(isDragInterrupted, frame)
    if (screenEvent !== null && SENT_AFTER_PRESS_DROPS.has(screenEvent.type)) sendToSession(screenEvent, frame)
    const diagnosisRow = diagnosisRowAskedOf(input, context)
    if (diagnosisRow !== null) showDiagnosisRow(diagnosisRow)
    delayDiagnosticsHeld = heldAfterMarkerOperated(delayDiagnosticsHeld, markerOperatedTaskUidOf(input, context))
    if (escapeLevel === 'gesture') endEntryRepeat()
    jumpToSearchHit(hands, searchJumpOnRelease(input, context.pressed, partUnderPointer), frame, { windows, answerReportEntry, jumpViewWrites: shownTasks.jumpViewWrites, oweLanding: owedJump.owe, openField: (row) => void (showPropertiesOfChoice('objects'), wantFieldFocused(row)) })

    const settledEntry = entrySettledOnRelease(input, context)
    const settledFormat = formatSettledOnRelease(input, context)
    const settledAnswer = answerSettledOnRelease(input, context)
    const spent =
      (settledEntry !== null &&
        answerSettledEntry(settledEntry, surfaceSettledOnRelease(input, context), frame, filterColumnOf(input, context), filterListedOf(input, context))) ||
      (settledFormat !== null && answerSettledFormat(hands, settledFormat)) ||
      // Trap: U-60 is offered the answer before answerConfirmation; it answers false unless standing.
      (settledAnswer !== null &&
        answerWatermarkUnlock(hands, settledAnswer === CONFIRMATION_PROCEED_ANSWER)) ||
      (settledAnswer !== null &&
        answerConfirmation(settledAnswer === CONFIRMATION_PROCEED_ANSWER, frame))
    if (!spent) carryOutAction(actionWithJumpViews(translated, shownTasks.jumpViewWrites), frame, hasSettledFieldEntry)
    if (!spent && translated.displayScaleShown !== undefined) {
      showDisplayScaleMessage(translated.displayScaleShown)
    }
    const verticalZoomEnd = spent ? undefined : translated.verticalZoomEndShown
    if (verticalZoomEnd !== undefined) showVerticalZoomEndMessage(verticalZoomEnd)
    const isVerticalZoomEndShown = verticalZoomEnd !== undefined

    pressed = followedPressOf(pressed, input, !spent && translated.action !== null)

    if (hasChoiceMoved) followChoiceOnPanel(frame)

    // Trap: last, after the press is dropped, so a release no longer finds PTD-1 in flight.
    if (pointerAt !== null) {
      const answers = answersAtPointerOf(frame, pointerAt.x, pointerAt.y, partUnderPointer)
      grabUnderPointer = answers.hit
      hintWalk = hintWalkAt(hintWalk, frame, pointerAt, answers.hint)
      showPointerShape?.(
        windowGrabPointerOf(pressed === null ? partUnderPointer : pressed.on) ?? pointerShapeAt(frame, pointerAt.x, pointerAt.y, partUnderPointer, grabUnderPointer),
      )
    }
    if (input.kind === 'pointer') noteHintTarget(frame)

    previewDocument = previewOfHeldPress(hands, pressed, pointerAt, context, frame)
    heldPropertyPanelWidth = heldPropertyPanelWidthOf(pressed, pointerAt, context)

    const hasKeyActed =
      spent || hasSettledFieldEntry || hasChoiceMoved || escapeLevel !== null || translated.action !== null ||
      translated.displayScaleShown !== undefined || isVerticalZoomEndShown || screenEvent !== null || diagnosisRow !== null
    // Why: a wheel at a vertical-axis end changes nothing owesFrame reads, yet its message is new (ZE-5).
    const owesAFrame =
      owesFrame(input, context, sessionBefore, partBefore, grabBefore, noticesBefore, hasKeyActed) ||
      isVerticalZoomEndShown
    recordLine(
      hands, interactionRecorder, 'done',
      `on=${partUnderPointer?.entry ?? '-'} grab=${grabUnderPointer?.grab ?? '-'} ` +
        `esc=${escapeLevel ?? '-'} act=${translated.action?.kind ?? '-'} ` +
        `assigned=${translated.isBrowserDefaultStopped} spentByShell=${spent} ` +
        `doc=${held.document === context.document ? 'same' : 'changed'} ` +
        `sel=${hasChoiceMoved ? 'changed' : 'same'} ` +
        `frame=${owesAFrame}`,
    )
    if (owesAFrame) ask()
  }

  if (isSizeSettled(environment)) runFrame()

  return {
    // Spec: IMPS-977
    /** @purity semi-pure-mutable */
    hasUnsavedEdits(): boolean {
      return session.fileFlow.unsavedEditsState.kind === 'editsUnsaved'
    },
    /** @purity non-pure */
    holdDocument(call: HeldDocumentCall): void {
      replaceHeldDocument(call)
    },
    /** @purity non-pure */
    isBrowserDefaultStopped(input: HumanInput): boolean {
      const frame = values
      if (frame === null) return false
      const context = collectInputContext(frame)
      // Trap: keep in step with receiveInput, which spends presses commandFromInput cannot see;
      // otherwise an Esc spent there also leaves full screen (IN-4a, FR-071).
      const level = escapeLevelOf(
        input,
        context,
        isQuestionAskedIn(session),
        isPropertiesPanelOnScreen(),
        isTooltipStanding,
      )
      if (level === 'confirmation' || level === 'propertiesPanel' || level === 'tooltip') return true
      if (parentTasks.isChoiceStanding() && input.kind === 'key') return true
      if (isQuestionAskedIn(session) && input.kind === 'key' && isConfirmationAnswerKey(input.key)) return true
      if (isFloatingFieldPress(input, screen?.surface)) return false
      if (isWindowGrabPress(input, screen?.surface)) return true
      if (isLeftToTheHost(input, screen?.surface)) return false
      if (startsNoTextSelection(input, frame)) return true
      return commandFromInput(input, context).isBrowserDefaultStopped
    },
    receiveInput,
    // Spec: IMPS-1259, IMPS-1814
    /** @purity non-pure */
    resize(next: FrameEnvironment): void {
      if (isSameEnvironment(next, environment)) return
      const wasSettled = isSizeSettled(environment)
      environment = next
      // Why: a shrunk window, or a wider measured band, can leave a held corner outside it;
      // this same path carries both (onAppHeaderHeightMeasured's wiring does too).
      if (commandPaletteDraggedTo !== null) {
        commandPaletteDraggedTo = paletteCornerInWindow(
          commandPaletteDraggedTo,
          bandSizeOf(next),
          windowSizeOf(next),
        )
      }
      if (!isSizeSettled(next)) return
      if (!wasSettled) runFrame()
      else ask()
    },
    /** @purity non-pure */
    settleFirstFrameEnvironment(next: FrameEnvironment): void {
      if (isSameEnvironment(next, environment)) return
      environment = next
      if (!isSizeSettled(next)) return
      runFrame()
    },
    /** @purity semi-pure-mutable */
    current: () => values,
    /** @purity semi-pure-mutable */
    document: () => held.document,
    /** @purity semi-pure-mutable */
    themePreference: () => session.screen.themePreference,
    exportScene,
    /** @purity semi-pure-mutable */
    agentApiSeams: () => ({
      source: snapshotSource,
      holder: agentHolderOf(holder, () => sendToSession(DOCUMENT_EDIT_LANDED, null)),
      audience,
      rasterizer,
      appShell,
      takeInDocument: (incoming, reading, onAsked) => takeInHandedDocument(hands, documentFileFlow, incoming, reading, onAsked),
      changeWatchers,
      shownTasks: landingAgentHolder(shownTasks.agentHolder(), owedJump.owe, () => values),
      delayFixLog: documentFileFlow,
      historySteps: historyStepsOf(replaceHeldDocumentAt),
      converterUrl: converterAddress(),
      // Why: JDG-3691: the Agent API fit resets the show modes as the person's fit does; fitCommand measures the reset tree.
      pageFitWrites: () => (values === null ? null : fitWrites(collectInputContext(values)).flat()),
      /** @purity non-pure */
      askToOpenFile: () => {
        sendToSession(AGENT_OPEN_FILE_ASKED, null)
        ask()
      },
      /** @purity non-pure */
      runDelayDiagnostics: () => {
        showDelayDiagnostics(true)
        ask()
      },
      /** @purity non-pure */
      closeWindow: () => void (isDelayDiagnosticsReportOpen(delayDiagnosticsShown, windows.report()) && answerReportEntry(CLOSE_SURFACE_ENTRY, null), ask()),
      /** @purity non-pure */
      closePropertiesPanel: () => void (sendToSession(PANEL_CLOSE_ASKED, null), ask()),
    }),
    /** @purity non-pure */
    watchAgentApiEnabling(watch: (isEnabled: boolean) => void): void {
      agentApiEnablingWatch = watch
      if (isAgentApiEnabledIn(session)) watch(true)
    },
    /** @purity non-pure */
    raiseStartupNotice(reason: StartupNoticeReason, affectedCount: number | null = null): void {
      if (NOTICE_DISPLAY_OF_REASON[reason] !== 'report') return raiseNotice(reason, affectedCount)
      sendFromFlow(startupReadingLanded(reason, affectedCount))
    },
    // Spec: IMPS-815
    /** @purity non-pure */
    fullScreenChanged(isFullScreen: boolean): void {
      const before = session
      sendToSession({ type: 'fullScreenChanged', isFullScreen }, values)
      if (session !== before && isSizeSettled(environment)) ask()
    },
    /** @purity non-pure */
    pressContinued(): void {
      if (isSizeSettled(environment)) ask()
    },
    // Why: the store took the file in its capture listener; a host with no store still wakes (FT-1).
    /** @purity non-pure */
    fileDropped(): void {
      askToOpenDroppedFile(hands)
    },
    // Spec: OP-17, T-280
    /** @purity non-pure */
    fileDragMoved(isOver: boolean): void {
      const before = session
      sendToSession(fileDragEventIn(session, isOver), values)
      if (session !== before && isSizeSettled(environment)) ask()
    },
  }
}

// <generated -- do not edit by hand>
// Single source of truth:
//   docs/spec/_source/settings.json (table T-206)
//   docs/spec/01-04-requirements.md (table T-229)
// Rebuild: npm run gen   ||   npm run gen:check fails on drift.
// Spec: T-206
const NOT_STORED_PROPERTIES_PANEL_SIZES: {
  readonly 'S-171': number
  readonly 'S-602': number
  readonly 'S-603': number
  readonly 'S-604': number
  readonly 'S-605': number
  readonly 'S-606': number
} = {
  'S-171': 360,
  'S-602': 240,
  'S-603': 240,
  'S-604': 240,
  'S-605': 240,
  'S-606': 160,
}

// Spec: T-206
const NOT_STORED_PROPERTIES_PANEL_FLOOR: {
  readonly 'S-248': number
} = {
  'S-248': 160,
}

// Spec: T-206
export const NOT_STORED_SCROLLBAR_SIZES: {
  readonly 'S-205': number
} = {
  'S-205': 8,
}

// Spec: T-206
const NOT_STORED_SCHEDULE_FILTER_BAR_SIZES: {
  readonly 'S-497': number
  readonly 'S-498': number
} = {
  'S-497': 24,
  'S-498': 12,
}

// Spec: T-206
const NOT_STORED_WATERMARK_NAME: {
  readonly 'S-99a': 'user'
} = {
  'S-99a': 'user',
}

// Spec: T-229, ED-1
export const EDITED_BY_SCREEN = 'user'
// </generated>
