// File: SingleHtmlShell: SingleHtmlShell frame loop: holds the current values and computes table T-068 once per frame.
// @unit      UF-48   (docs/spec/05-07-design.md, table T-075)
// @component SingleHtmlShell, layer Framework (table T-062)
// @purity    non-pure

import type { Document } from '../../entity/document-model/document/document'
import type { DocumentSettings } from '../../entity/document-model/document-settings/document-settings'
import { SETTINGS_CONSTANTS } from '../../entity/document-model/document-settings/document-settings'
import type { WindowName } from '../../entity/document-model/screen-state/screen-state'
import { emptySelection } from '../../entity/document-model/selection/selection'
import { dateTextOf } from '../../entity/document-model/schedule/schedule'
import {
  geometryFromLayout,
  type ScheduleGeometry,
} from '../../entity/layout-engine/schedule-geometry/schedule-geometry'
import {
  fixedFitSpanOf,
  layoutFromSchedule,
  type ScheduleLayout,
} from '../../entity/layout-engine/schedule-layout/schedule-layout'
import {
  displayScaleFractionOf,
  regionsFromScreen,
  type ScreenRect,
  type ScreenRegions,
} from '../../entity/layout-engine/screen-regions/screen-regions'
import {
  type ChangeAudience,
  type DocumentCommand,
  type DocumentHolder,
  type HeldDocument,
  type ReplacementCall,
} from '../../use-case/apply-document-change/apply-document-change'
import {
  settingsOf,
  type SettingsLimits,
} from '../../use-case/edit-document/edit-document'
import {
  NOTICE_DISPLAY_OF_REASON,
  advanceScreenSession,
  calendarCommandOf,
  emptyScreenSession,
  type FileFlowImportAnswer,
  type FileFlowOpenRoute,
  type FileFlowOwedAction,
  type FileFlowSurfaceName,
  type FileFlowWriteForm,
  type NoticeReason,
  type ScreenSession,
  type ScreenValues,
  type SessionEffect,
  type SessionEvent,
} from '../../use-case/advance-screen-session/advance-screen-session'
import {
  importDocument,
} from '../../use-case/import-document/import-document'
import { emptyChangeWatchers } from '../../use-case/notify-change-watchers/notify-change-watchers'
import { documentStampedAt } from '../../use-case/save-and-share-document/save-and-share-document'
import type { installAgentApi } from '../../adapter/agent-api-endpoint/agent-api-endpoint'
import {
  type AppShellSource,
  type ExchangeFormat,
} from '../../adapter/document-codec/document-codec'
import {
  type DocumentFileFault,
  type FileStore,
} from '../../adapter/file-gateway/file-gateway'
import {
  type ExportScene,
  type Rasterizer,
} from '../../adapter/image-exporter/image-exporter'
import {
  commandFromInput,
  fitWrites,
  type HumanInput,
  type InputAction,
  type InputContext,
  type PointerPress,
} from '../../adapter/input-command-translator/input-command-translator'
import {
  DEFAULT_TASK_GROUP_NAME,
  rulerWeekdayWords,
  screenViewFromRegions,
  type DisplayLanguage,
  type IconId,
  type ScreenSurface,
  type ScreenView,
  type ScreenViewReadings,
  type SearchFilterChange,
  converterAddress,
} from '../../adapter/screen-renderer/screen-renderer'
import { svgFromSchedule, themeHueDegreesOf, type SvgSurface } from '../../adapter/svg-renderer/svg-renderer'
import {
  type Clipboard,
} from '../../adapter/clipboard-gateway/clipboard-gateway'
import {
  isStartupAgentApiEnabled,
  startupDisplayLanguage,
  startupThemePreference,
  writeBrowserStored,
} from './browser-stored-values'
import {
  pressedPointerShapeOf,
  type ShowPointerShape,
} from './pointer-shape'
import { answerReportEntry } from './delay-diagnostics-report-window'
import {
  askToOpenDroppedFile,
  documentFileFlowOf,
  NO_FILE_SAVED,
  takeInHandedDocument,
  type CarriedFixBundle,
  type DocumentFileFlow,
} from './document-file-flow'
import {
  askTimeShift,
  askWholeScheduleShift,
  baseChangeCommandsOf,
  drainFieldEditNotices,
  issueCalendarCommand,
  fieldFocusRetriesOf,
  noteChoiceMoved,
  type FieldFocusRetries,
} from './field-entry'
import { frameClockWakesOf, noticeTimersOf } from './frame-clock-wakes'
import { beneathPictureHoldOf } from './beneath-picture-hold'
import { parentTaskHoldOf } from './parent-task-hold'
import { shownTasksHoldOf, type ShownTasksHold } from './shown-tasks-hold'
import { interactionRecorderOf, type InteractionRecorder } from './interaction-record'
import { taskGroupBandCeilingCacheOf } from './task-group-band-ceiling-cache'
import { runSessionEffects, type EffectRunners } from './session-effects'
import { firstRowIdOf, heldViewPlaceOf, type HeldViewPlace } from './view-place'
import { matchWatermarkUnlock } from './watermark-unlock'
import { readInstantOfWrite, readLocalMoment } from './clock-readers'
import {
  AGENT_OPEN_FILE_ASKED,
  BROWSER_STORAGE_REFUSED_REASON,
  COPY_REFUSED_REASON,
  NOTICE_REASON_OF_FILE_FAULT,
} from './outcome-notices-and-questions'
import {
  NO_OBJECTS_SELECTED,
  isAgentApiEnabledIn,
  isChangingDocumentIn,
  isDeliveringNoticesIn,
  isEditingFieldIn,
  isFlowSurface,
  isQuestionAskedIn,
  panelShowingIn,
  screenLanguageIn,
  selectedObjectsIn,
} from './screen-session-queries'
import { heldWindowsOf } from './tool-windows-hold'
import { landingAgentHolder, owedJumpHolder } from './search-hit-jump'
import { taskGroupGrabCarryOf } from './task-group-grab-scroll'
import { drawnPictureHoldOf } from './drawn-picture-hold'
import { commandPalettePlaceOf, paletteCornerOf, type CommandPalettePlace } from './command-palette-place'
import {
  pointerPressHoldOf,
  type PointerPressHold,
} from './pointer-press-hold'
import {
  underPointerHoldOf,
  type UnderPointerHold,
} from './under-pointer-hold'
import {
  delayDiagnosticsHoldOf,
  delayDiagnosticsNow,
  isDelayDiagnosticsReportOpen,
  showDelayDiagnostics,
  type DelayDiagnosticsHold,
} from './delay-diagnostics-hold'
import { ESCAPE_KEY, isBrowserDefaultStopped, receiveInput } from './input-reception'
import { collectInputContext } from './input-context-collection'
import {
  SELECTION_CLEARED,
  carryOutAction,
  carryOutOwedAction,
  followChoiceOnPanel,
  repeatHeldEntry,
  showDisplayScaleMessage,
  showPropertiesOfChoice,
  showVerticalZoomEndMessage,
} from './action-carry-out'
import { CLOSE_SURFACE_ENTRY, PANEL_CLOSE_ASKED, answerSettledEntry } from './shell-answers-on-entry-release'
import {
  DOCUMENT_EDIT_LANDED,
  HISTORY_LIMITS,
  agentHolderOf,
  changeAudienceOf,
  documentHolderOf,
  historyStepsOf,
  replaceHeldDocument,
  replaceHeldDocumentAt,
  settingsLimitsOf,
  writeDocument,
} from './document-write-gate'
import {
  ask,
  beneathAndMarqueeOverlayShowerOf,
  environmentForRegionsOf,
  frameValuesHoldOf,
  isSameEnvironment,
  isSizeSettled,
  owedOnNextFrameHoldOf,
  panelFaceChangeWidthResetHoldOf,
  runFrame,
  screenViewReadingsOf,
  shownTooltipAndNoticesHoldOf,
  toldStackSafetyCapStopHoldOf,
  watermarkNameAndTimeHoldOf,
  zoomEntranceEndsHoldOf,
} from './frame-run'

export { isStartupAgentApiEnabled, startupDisplayLanguage, startupThemePreference } from './browser-stored-values'
export { pointerImageOf, pointerRowOf } from './pointer-shape'
export type { PointerFacing, PointerRow, PointerShape, ShowPointerShape } from './pointer-shape'
export { WATERMARK_UNLOCK_DIGEST } from './watermark-unlock'
export { copiedForPasteOf, isPasteRefusedFor } from './copy-and-paste'
export { FOCUS_ON_DOCUMENT_BODY } from './interaction-record'
export {
  AGENT_DOCUMENT_HANDED,
  DOCUMENT_FILE_WRITE_ENDED,
  DOCUMENT_OPEN_FAILED,
  EXPORT_CHOOSER_ROW,
  GREATEST_KNOWN_SCHEMA_VERSION,
  OPEN_ROUTE_FROM_DROP,
} from './document-file-flow'
export { CHOICE_MOVED, FIELD_FOCUS_WITHDRAWN } from './field-entry'
export { ENTRY_REPEAT_TIME_ELAPSED } from './frame-clock-wakes'
export { WATERMARK_UNLOCK_ROW } from './watermark-unlock'
export { readInstantOfWrite, readLocalMoment, readMonotonicMs, readSystemStandardTimeZone, readToday } from './clock-readers'
export {
  CONFIRMATION_MANNER,
  HEIGHT_CEILING_REASON,
  NOTHING_TO_DO_REASON,
  NOTICE_REASON_OF_RASTER_FAULT,
  SEAM_ABSENT_REASON,
  STACK_SAFETY_CAP_REASON,
  discardQuestionOf,
  noWorkingWeekdayReason,
  noticeReasonOfRefusals,
} from './outcome-notices-and-questions'
export type { ConfirmationQuestion } from './outcome-notices-and-questions'
export {
  OPEN_CHOOSER_ROW,
  dualCursorFollowingIn,
  isQuestionAskedIn,
  openSurfaceNameIn,
  panelShowingIn,
  selectedObjectsIn,
  standingNoticesIn,
} from './screen-session-queries'
export { isSameRecord, isSameScreenRegions } from './drawn-picture-hold'
export { paletteCornerInWindow } from './command-palette-place'
export { proposalsNotIssuedSinceRun } from './delay-diagnostics-hold'
export { startedDocumentOf } from './action-carry-out'
export { EDITED_BY_SCREEN, HISTORY_LIMITS } from './document-write-gate'
export { isSameEnvironment, isSizeSettled } from './frame-run'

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

export type AgentApiWiring = Parameters<typeof installAgentApi>[0]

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

// Why: built once beside the hands; a sibling's top-level function reads the closure's holders through it.
export interface FrameLoopParts extends FrameLoopHands {
  readonly pointerPress: PointerPressHold
  readonly palettePlace: CommandPalettePlace
  readonly delayDiagnostics: DelayDiagnosticsHold
  readonly windows: ReturnType<typeof heldWindowsOf>
  readonly shownTasks: ShownTasksHold
  readonly documentFileFlow: DocumentFileFlow
  readonly owedJump: ReturnType<typeof owedJumpHolder>
  readonly underPointer: UnderPointerHold
  readonly parentTasks: ReturnType<typeof parentTaskHoldOf>
  readonly grabCarry: ReturnType<typeof taskGroupGrabCarryOf>
  bandCeilingFor: ReturnType<typeof taskGroupBandCeilingCacheOf>['bandCeilingFor']
  readonly interactionRecorder: InteractionRecorder
  readonly fieldFocusRetries: FieldFocusRetries
  readonly showPointerShape: ShowPointerShape | undefined
  pointerShapeAt: ReturnType<typeof pressedPointerShapeOf>['pointerShapeAt']
  beginHintTargetDwell(): void
  beginPointerRest(): void
  endEntryRepeat(): void
  tickEntryRepeat(afterMs: number): void
  readonly emptyDocument: Document | undefined
  readonly pageReload: (() => void) | undefined
  isTooltipStanding(): boolean
  readShownNotices(): ScreenView['notices']
  openField(row: string): void
  answerSettledEntry(settledEntry: IconId, settledSurface: string | null, frame: FrameValues, filterColumn: string | null, filterListed: readonly string[] | null): boolean
  carryOutAction(action: InputAction | null, frame: FrameValues, hasSettledFieldEntry?: boolean): void
  showDisplayScaleMessage(shown: NonNullable<ReturnType<typeof commandFromInput>['displayScaleShown']>): void
  showVerticalZoomEndMessage(shown: NonNullable<ReturnType<typeof commandFromInput>['verticalZoomEndShown']>): void
  followChoiceOnPanel(frame: FrameValues): void
  readonly heldViewPlace: HeldViewPlace
  readonly documentHolder: DocumentHolder
  readonly changeAudience: ChangeAudience
  readSavedDocument(): Document
  isSizeSettled(): boolean
  readonly frameValues: ReturnType<typeof frameValuesHoldOf>
  readonly watermark: ReturnType<typeof watermarkNameAndTimeHoldOf>
  readonly shownTooltipAndNotices: ReturnType<typeof shownTooltipAndNoticesHoldOf>
  readonly owedOnNextFrame: ReturnType<typeof owedOnNextFrameHoldOf>
  tellNewCapStop: ReturnType<typeof toldStackSafetyCapStopHoldOf>
  followPanelFace: ReturnType<typeof panelFaceChangeWidthResetHoldOf>
  drawnPictureAt: ReturnType<typeof drawnPictureHoldOf>
  zoomEntranceEndsAt: ReturnType<typeof zoomEntranceEndsHoldOf>
  beneathPicture: ReturnType<typeof beneathPictureHoldOf>
  showBeneathAndMarqueeOverlay: ReturnType<typeof beneathAndMarqueeOverlayShowerOf>
  readPointerRestedMs(): number
  readHintTargetDwellMs(): number
  followTimedNotices: ReturnType<typeof noticeTimersOf>['followTimedNotices']
}

export const PROPERTIES_PANEL_SURFACE = 'Properties Panel'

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

// Spec: FR-076, U-62, OP-14, T-290
// Why: the start-up reading lands with what it counted, as an opened file does; no name, no choice of its own.
/** @purity pure */
function startupReadingLanded(reason: NoticeReason, count: number | null): SessionEvent {
  const reportedCounts = [{ reason, count: count ?? 1 }]
  return { type: 'documentOpenLanded', droppedTaskNames: [], missingTaskNames: [], reportedCounts, openedFileName: null, openChoice: 'replace' }
}

const FULL_SCREEN_REFUSED_REASON: NoticeReason = 'RS-59'

// Trap: spelled as dom-input-source.ts delivers them; Tab moves the focus the person's way.
export const FIELD_FOCUS_WITHDRAWING_KEYS: ReadonlySet<string> = new Set([ESCAPE_KEY, 'Tab'])

export type MergeCandidateLine = NonNullable<ScreenViewReadings['mergeCandidates']>[number]
export type MergeChoices = NonNullable<Parameters<typeof importDocument>[0]['merge']>
export type MergeMapping = NonNullable<MergeChoices['mapping']>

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

// Spec: OP-17, OP-8, T-290
// Why: the cue invites a drop only while an open would be taken: no file operation runs and no question stands.
/** @purity pure */
function fileDragEventIn(session: ScreenSession, isOver: boolean): SessionEvent {
  if (!isOver) return { type: 'fileDragLeft' }
  return { type: 'fileDragEntered', isOpenAccepted: session.fileFlow.fileOperationState.kind === 'idle' && !isQuestionAskedIn(session) }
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
  const showBeneathAndMarqueeOverlay = beneathAndMarqueeOverlayShowerOf(surface)
  let savedDocument = first
  let environment = env
  let session: ScreenSession = startingSession(
    screen?.language ?? startupDisplayLanguage(),
    screen?.themePreference ?? startupThemePreference(),
  )
  const watermark = watermarkNameAndTimeHoldOf()
  const frameValues = frameValuesHoldOf()
  const pointerPress = pointerPressHoldOf()
  const followPanelFace = panelFaceChangeWidthResetHoldOf()
  const palettePlace = commandPalettePlaceOf()
  const windows = heldWindowsOf(() => shownTasks)
  const owedOnNextFrame = owedOnNextFrameHoldOf()
  const delayDiagnostics = delayDiagnosticsHoldOf()
  const parentTasks = parentTaskHoldOf()
  let agentApiEnablingWatch: ((isEnabled: boolean) => void) | null = null
  const tellNewCapStop = toldStackSafetyCapStopHoldOf()
  const underPointer = underPointerHoldOf()
  const drawnPictureAt = drawnPictureHoldOf()
  const shownTooltipAndNotices = shownTooltipAndNoticesHoldOf()
  const changeWatchers = emptyChangeWatchers()

  const holder = documentHolderOf(first, () => parts, watermark.restamp)
  const audience = changeAudienceOf(() => parts, changeWatchers)

  /** @purity non-pure */
  function sendToSession(event: SessionEvent, frame: FrameValues | null): void {
    const step = advanceScreenSession(session, event)
    session = step.state
    savedDocument = documentAtUnsavedMarkDrop(event, session, holder.read().document, savedDocument)
    runSessionEffects(step.effects, effectRunners, frame)
  }

  const hands: FrameLoopHands = {
    readSession: () => session,
    readValues: frameValues.read,
    readEnvironment: () => environment,
    readPressed: pointerPress.pressed,
    readHeld: holder.read,
    isFrameOwed: frameValues.isOwed,
    screen,
    clipboard,
    sendToSession,
    ask: () => ask(parts),
    runFrame: () => runFrame(parts),
    raiseNotice,
    writeDocument: (commands, frame, isSettlingFieldCommit) => writeDocument(parts, commands, frame, isSettlingFieldCommit),
    settingsLimitsOf,
    collectInputContext: (frame, isNoticeStanding) => collectInputContext(parts, frame, isNoticeStanding),
    isPropertiesPanelOnScreen,
    files,
    rasterizer,
    appShell,
    sendFromFlow,
    endFileOperation,
    raiseFileFault,
    replaceHeldDocument: (call) => replaceHeldDocument(parts, call),
    exportScene,
  }
  const { pointerShapeAt } = pressedPointerShapeOf(hands)
  const shownTasks = shownTasksHoldOf(hands, windows, { readReportTaskUids: () => delayDiagnosticsNow(parts)?.reportTaskUids ?? null, startDelayDiagnostics: () => showDelayDiagnostics(parts, true) })
  const owedJump = owedJumpHolder(() => ask(parts))
  const { bandCeilingFor } = taskGroupBandCeilingCacheOf()
  const zoomEntranceEndsAt = zoomEntranceEndsHoldOf()
  const beneathPicture = beneathPictureHoldOf()
  const heldViewPlace = heldViewPlaceOf(hands, isStartedFromTemplate)
  const { viewSettingsOnce } = heldViewPlace
  const {
    beginPointerRest, beginHintTargetDwell, startScaleMessageTimer, beginEntryRepeat, tickEntryRepeat, endEntryRepeat,
    readPointerRestedMs, readHintTargetDwellMs,
  } = frameClockWakesOf(hands)
  const { followTimedNotices } = noticeTimersOf(hands)
  const grabCarry = taskGroupGrabCarryOf(hands)
  const interactionRecorder = interactionRecorderOf(hands, () => raiseNotice(COPY_REFUSED_REASON, null))
  const { beginInteractionRecord, handInteractionRecordToClipboard } = interactionRecorder
  const fieldFocusRetries = fieldFocusRetriesOf(hands)
  const { wantFieldFocused } = fieldFocusRetries
  const documentFileFlow = documentFileFlowOf(hands, heldViewPlace)
  const {
    beginReadingDocumentFile,
    beginWritingDocumentFile,
    settleIncomingDocument,
    answerOverwriteQuestion,
    readFileSaved,
    issueDelayFixBundle,
  } = documentFileFlow
  const parts: FrameLoopParts = {
    ...hands, pointerPress, palettePlace, delayDiagnostics, windows, shownTasks, documentFileFlow, owedJump, underPointer, beginHintTargetDwell,
    parentTasks, grabCarry, bandCeilingFor, interactionRecorder, fieldFocusRetries, showPointerShape, pointerShapeAt, beginPointerRest, endEntryRepeat,
    isTooltipStanding: shownTooltipAndNotices.isTooltipStanding,
    readShownNotices: shownTooltipAndNotices.notices,
    emptyDocument, pageReload, tickEntryRepeat, heldViewPlace,
    frameValues, watermark, shownTooltipAndNotices, owedOnNextFrame, tellNewCapStop, followPanelFace, drawnPictureAt, zoomEntranceEndsAt,
    beneathPicture, showBeneathAndMarqueeOverlay, readPointerRestedMs, readHintTargetDwellMs, followTimedNotices,
    documentHolder: holder,
    changeAudience: audience,
    readSavedDocument: () => savedDocument,
    isSizeSettled: () => isSizeSettled(environment),
    openField: (row) => void (showPropertiesOfChoice(parts, 'objects'), wantFieldFocused(row)),
    answerSettledEntry: (entry, surface, frame, filterColumn, listed) => answerSettledEntry(parts, entry, surface, frame, filterColumn, listed),
    carryOutAction: (action, frame, hasSettledFieldEntry) => carryOutAction(parts, action, frame, hasSettledFieldEntry),
    showDisplayScaleMessage: (shown) => showDisplayScaleMessage(parts, shown),
    showVerticalZoomEndMessage: (shown) => showVerticalZoomEndMessage(parts, shown),
    followChoiceOnPanel: (frame) => followChoiceOnPanel(parts, frame),
  }

  const effectRunners = effectRunnersOf({
    raiseNotice: (reason) => raiseNotice(reason, null),
    storeScreenLanguage: (language) =>
      writeBrowserStored('S-99', language, () => raiseNotice(BROWSER_STORAGE_REFUSED_REASON, null)),
    askBrowserForFullScreen,
    matchWatermarkUnlock: () => void matchWatermarkUnlock(hands, screen?.readWatermarkUnlockAnswer?.() ?? ''),
    /** @purity non-pure */
    clearSelection: () => {
      if (selectedObjectsIn(session) === NO_OBJECTS_SELECTED) return
      sendToSession(SELECTION_CLEARED, frameValues.read())
      noteChoiceMoved(hands, frameValues.read())
    },
    startScaleMessageTimer,
    startEntryRepeat: beginEntryRepeat,
    repeatHeldEntry: () => repeatHeldEntry(parts),
    restorePaletteCorner: palettePlace.restoreCornerAtPress,
    raiseFlowSurface: (surfaceName) => sendToSession({ type: 'surfaceRaisedByFlow', surfaceName }, frameValues.read()),
    /** @purity non-pure */
    tellFlowSurfaceClosed: (surfaceName, frame) => {
      if (isFlowSurface(surfaceName)) sendToSession({ type: 'flowSurfaceClosed', surfaceName }, frame)
    },
    /** @purity non-pure */
    writeProgressStep: (writes, frame) => {
      if (frame !== null) carryOutAction(parts, { kind: 'changeDocument', writes: [writes] }, frame)
    },
    readDocumentFile: beginReadingDocumentFile,
    writeDocumentFile: beginWritingDocumentFile,
    importIncomingDocument: settleIncomingDocument,
    discardIncomingDocument: () => settleIncomingDocument(null),
    answerOverwriteQuestion,
    carryOutOwedAction: (owedAction, frame) => carryOutOwedAction(parts, owedAction, frame),
    issueDelayFixBundle,
    bringCreatedTaskGroupIntoSight: owedOnNextFrame.oweSight,
    beginInteractionRecord,
    handInteractionRecordToClipboard,
    storeAgentApiEnabling,
    focusSearchWord: owedOnNextFrame.oweSearchWordFocus,
    raiseSearchPanel: windows.raiseSearchPanel,
    /** @purity non-pure */
    issueBaseChangeCommand: (effect, frame) => {
      const commands = baseChangeCommandsOf(effect, holder.read().document)
      if (frame !== null && commands.length > 0) writeDocument(parts, commands, frame)
    },
    raiseTimeShiftQuestion: (shiftMinutes, frame) => frame !== null && askTimeShift(hands, frame, shiftMinutes),
    raiseWholeScheduleShiftQuestion: (newStartDate, frame) => frame !== null && askWholeScheduleShift(hands, frame, newStartDate),
    issueCalendarCommand: (effect, frame) => frame !== null && issueCalendarCommand(hands, calendarCommandOf(effect.calendarDraft, holder.read().document.scheduleData), frame),
  })
  sendToSession({ type: 'rememberedEnablingLoaded', isRememberedEnabled: isStartupAgentApiEnabled() }, null)

  /** @purity semi-pure-mutable */
  function isPropertiesPanelOnScreen(): boolean {
    return screen !== undefined && panelShowingIn(session) !== null
  }

  /** @purity non-pure */
  function endFileOperation(ended: SessionEvent): void {
    sendToSession(ended, null)
    // Trap: ask even when nothing was raised, or a finished save paints nothing until next input.
    if (isSizeSettled(environment)) ask(parts)
  }

  /** @purity non-pure */
  function sendFromFlow(event: SessionEvent): void {
    sendToSession(event, frameValues.read())
    if (isSizeSettled(environment)) ask(parts)
  }

  // Spec: FR-076, NT-3, T-233, T-286
  /** @purity non-pure */
  function raiseNotice(reason: NoticeReason, affectedCount: number | null): void {
    sendToSession({ type: 'noticeRaised', reason, affectedCount }, null)
    if (isSizeSettled(environment)) ask(parts)
  }

  // Spec: IMPS-1125
  /** @purity non-pure */
  function raiseFileFault(fault: DocumentFileFault): void {
    const reason = NOTICE_REASON_OF_FILE_FAULT[fault.reason]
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
    const document = holder.read().document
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
        watermark.shownIn(session),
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
      drainFieldEditNotices(hands, frameValues.read())
      const frame = frameValues.read()
      return {
        document: holder.read().document,
        documentAsWritten: heldViewPlace.documentAsShown(documentStampedAt(holder.read().document, readFileSaved().fileSavedAt)),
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

  if (isSizeSettled(environment)) runFrame(parts)

  return {
    // Spec: IMPS-977
    /** @purity semi-pure-mutable */
    hasUnsavedEdits(): boolean {
      return session.fileFlow.unsavedEditsState.kind === 'editsUnsaved'
    },
    /** @purity non-pure */
    holdDocument(call: HeldDocumentCall): void {
      replaceHeldDocument(parts, call)
    },
    isBrowserDefaultStopped: (input) => isBrowserDefaultStopped(parts, input),
    receiveInput: (input) => receiveInput(parts, input),
    // Spec: IMPS-1259, IMPS-1814
    /** @purity non-pure */
    resize(next: FrameEnvironment): void {
      if (isSameEnvironment(next, environment)) return
      const wasSettled = isSizeSettled(environment)
      environment = next
      // Why: a shrunk window, or a wider measured band, can leave a held corner outside it;
      // this same path carries both (onAppHeaderHeightMeasured's wiring does too).
      palettePlace.bringIntoWindow(next)
      if (!isSizeSettled(next)) return
      if (!wasSettled) runFrame(parts)
      else ask(parts)
    },
    /** @purity non-pure */
    settleFirstFrameEnvironment(next: FrameEnvironment): void {
      if (isSameEnvironment(next, environment)) return
      environment = next
      if (!isSizeSettled(next)) return
      runFrame(parts)
    },
    /** @purity semi-pure-mutable */
    current: frameValues.read,
    /** @purity semi-pure-mutable */
    document: () => holder.read().document,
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
      shownTasks: landingAgentHolder(shownTasks.agentHolder(), owedJump.owe, frameValues.read),
      delayFixLog: documentFileFlow,
      historySteps: historyStepsOf((call, expectedStamp) => replaceHeldDocumentAt(parts, call, expectedStamp)),
      converterUrl: converterAddress(),
      // Why: JDG-3691: the Agent API fit resets the show modes as the person's fit does; fitCommand measures the reset tree.
      /** @purity non-pure */
      pageFitWrites: () => {
        const frame = frameValues.read()
        return frame === null ? null : fitWrites(collectInputContext(parts, frame)).flat()
      },
      /** @purity non-pure */
      askToOpenFile: () => {
        sendToSession(AGENT_OPEN_FILE_ASKED, null)
        ask(parts)
      },
      /** @purity non-pure */
      runDelayDiagnostics: () => {
        showDelayDiagnostics(parts, true)
        ask(parts)
      },
      /** @purity non-pure */
      closeWindow: () => void (isDelayDiagnosticsReportOpen(delayDiagnostics.isShown(), windows.report()) && answerReportEntry(parts, CLOSE_SURFACE_ENTRY, null), ask(parts)),
      /** @purity non-pure */
      closePropertiesPanel: () => void (sendToSession(PANEL_CLOSE_ASKED, null), ask(parts)),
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
      sendToSession({ type: 'fullScreenChanged', isFullScreen }, frameValues.read())
      if (session !== before && isSizeSettled(environment)) ask(parts)
    },
    /** @purity non-pure */
    pressContinued(): void {
      if (isSizeSettled(environment)) ask(parts)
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
      sendToSession(fileDragEventIn(session, isOver), frameValues.read())
      if (session !== before && isSizeSettled(environment)) ask(parts)
    },
  }
}

// <generated -- do not edit by hand>
// Single source of truth:
//   docs/spec/_source/settings.json (table T-206)
// Rebuild: npm run gen   ||   npm run gen:check fails on drift.
// Spec: T-206
export const NOT_STORED_SCROLLBAR_SIZES: {
  readonly 'S-205': number
} = {
  'S-205': 8,
}
// </generated>
