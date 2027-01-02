// File: SingleHtmlShell: SingleHtmlShell frame loop: holds the current values and computes table T-068 once per frame.
// @unit      UF-48   (docs/spec/05-07-design.md, table T-075)
// @component SingleHtmlShell, layer Framework (table T-062)
// @purity    non-pure

import type { Document } from '../../entity/document-model/document/document'
import type { DocumentSettings } from '../../entity/document-model/document-settings/document-settings'
import type { WindowName } from '../../entity/document-model/screen-state/screen-state'
import type { DrawnGeometry } from '../../entity/layout-engine/schedule-geometry/schedule-geometry'
import type { LayoutInView } from '../../entity/layout-engine/schedule-layout/schedule-layout'
import type { ScreenRegions } from '../../entity/layout-engine/screen-regions/screen-regions'
import {
  type ChangeAudience,
  type DocumentCommand,
  type DocumentHolder,
  type HeldDocument,
  type ReplacementCall,
} from '../../use-case/apply-document-change/apply-document-change'
import type { SettingsLimits } from '../../use-case/edit-document/edit-document'
import {
  NOTIFICATION_DISPLAY_OF_REASON,
  advanceScreenSession,
  savedDocumentAfter,
  emptyScreenSession,
  isAgentApiEnabledIn,
  isChangingDocumentIn,
  isDeliveringNoticesIn,
  isEditingFieldIn,
  isQuestionAskedIn,
  panelShowingIn,
  selectedObjectsIn,
  type NotificationReason,
  type ScreenSession,
  type ScreenValues,
  type ScreenValuesEvent,
  type SessionEvent,
  type StartupNotificationReason,
} from '../../use-case/advance-screen-session/advance-screen-session'
import {
  importDocument,
} from '../../use-case/import-document/import-document'
import { emptyChangeWatchers } from '../../use-case/notify-change-watchers/notify-change-watchers'
import { documentStampedAt } from '../../use-case/save-document/save-document'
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
  agentVerticalZoomWrites,
  commandFromInput,
  fitWrites,
  hasDraggedPastThreshold,
  type HumanInput,
  type InputAction,
  type InputContext,
  type PointerPress,
} from '../../adapter/input-command-translator/input-command-translator'
import {
  DEFAULT_TASK_GROUP_NAME,
  type DisplayLanguage,
  type PrimaryModifier,
  type IconId,
  type OffsetDateValueTold,
  type ScreenSurface,
  type ScreenView,
  type ScreenViewReadings,
  type SearchFilterChange,
  converterAddress,
} from '../../adapter/screen-renderer/screen-renderer'
import { type SvgSurface } from '../../adapter/svg-renderer/svg-renderer'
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
import { answerReportEntry } from './delay-diagnosis-report-window'
import { reopenOpenedFileForAgent, takeInHandedDocument } from './document-open-flow'
import { askToOpenDroppedFile, documentFileFlowOf, type DocumentFileFlow } from './document-file-flow'
import {
  drainFieldEditPhaseChanges,
  fieldFocusRetriesOf,
  type FieldFocusRetries,
} from './field-entry'
import { frameClockWakesOf, notificationTimersOf } from './frame-clock-wakes'
import { beneathPictureHoldOf } from './beneath-picture-hold'
import { parentTaskHoldOf } from './parent-task-hold'
import { shownTasksHoldOf, type ShownTasksHold } from './shown-tasks-hold'
import { interactionRecorderOf, type InteractionRecorder } from './interaction-record'
import { taskGroupBandCeilingCacheOf } from './task-group-band-ceiling-cache'
import { effectRunnersOf, runSessionEffects, screenEffectHandsOf, sessionQueueOf } from './session-effects'
import { relayDialogOf, relayLinkSlotOf, type RelayLinkEvent, type RelayLinkHands, type RelayUpdateRecommendation } from './agent-api-relay-link'
import { heldViewPlaceOf, type HeldViewPlace } from './view-place'
import { readInstantOfWrite, readLocalMoment } from './clock-readers'
import {
  AGENT_OPEN_FILE_ASKED,
  BROWSER_STORAGE_REFUSED_REASON,
  NOTIFICATION_REASON_OF_FILE_FAULT,
} from './outcome-notifications-and-questions'
import { heldWindowsOf } from './tool-windows-hold'
import { landingAgentHolder, owedJumpHolder } from './search-hit-jump'
import { taskGroupGrabCarryOf } from './task-group-grab-scroll'
import { drawnPictureHoldOf } from './drawn-picture-hold'
import { commandPalettePlaceOf, type CommandPalettePlace } from './command-palette-place'
import {
  pointerPressHoldOf,
  type PointerPressHold,
} from './pointer-press-hold'
import {
  underPointerHoldOf,
  type UnderPointerHold,
} from './under-pointer-hold'
import {
  delayDiagnosisHoldOf,
  delayDiagnosisNow,
  isDelayDiagnosisReportOpen,
  showDelayDiagnosis,
  type DelayDiagnosisHold,
} from './delay-diagnosis-hold'
import { applyHeldZoomNotches, isBrowserDefaultStopped, zoomNotchHoldOf } from './input-reception'
import { collectInputContext } from './input-context-collection'
import {
  carryOutAction,
  followChoiceOnPanel,
  showDisplayScaleMessage,
  showPropertiesOfChoice,
  showVerticalZoomEndMessage,
} from './action-carry-out'
import { CLOSE_SURFACE_ENTRY, PANEL_CLOSE_ASKED, answerSettledEntry } from './shell-answers-on-entry-release'
import {
  DOCUMENT_EDIT_APPLIED,
  HISTORY_LIMITS,
  agentHolderOf,
  changeAudienceOf,
  documentHolderOf,
  historyStepsOf,
  keptParentTasksHoldOf,
  refusedMergeItemsHoldOf,
  tooDeepTaskGroupHoldOf,
  tellKeptParentTasks,
  refusedSlopeLimitHoldOf,
  replaceHeldDocument,
  replaceHeldDocumentAt,
  scrollPlaceWrites,
  settingsLimitsOf,
  writeDocument,
} from './document-write-gate'
import {
  ask,
  beneathAndMarqueeOverlayShowerOf,
  drawReplacedDocument,
  frameValuesHoldOf,
  isSameEnvironment,
  isSizeSettled,
  owePartReread,
  owedOnNextFrameHoldOf,
  panelFaceChangeWidthResetHoldOf,
  receiveInputOnDrawnDocument,
  runFrame,
  shownTooltipAndNotificationsHoldOf,
  toldStackSafetyCapStopHoldOf,
  watermarkNameAndTimeHoldOf,
  zoomEntranceEndsHoldOf,
} from './frame-run'
import { exportScene, type ExportSceneWithCapStop } from './export-scene'

export { isStartupAgentApiEnabled, startupDisplayLanguage, startupPrimaryModifier, startupThemePreference } from './browser-stored-values'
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
export { CHOICE_MOVED, FIELD_FOCUS_WITHDRAWING_KEYS, FIELD_FOCUS_WITHDRAWN } from './field-entry'
export { ENTRY_REPEAT_TIME_ELAPSED } from './frame-clock-wakes'
export { WATERMARK_UNLOCK_ROW } from './watermark-unlock'
export { readInstantOfWrite, readLocalMoment, readMonotonicMs, readSystemStandardTimeZone, readToday } from './clock-readers'
export { NOTIFICATION_REASON_OF_RASTER_FAULT } from './outcome-notifications-and-questions'
export {
  CONFIRMATION_MANNER,
  HEIGHT_CEILING_REASON,
  NOTHING_TO_DO_REASON,
  SEAM_ABSENT_REASON,
  STACK_SAFETY_CAP_REASON,
  discardQuestionOf,
  noWorkingWeekdayReason,
  notificationReasonOfRefusals,
} from '../../use-case/advance-screen-session/advance-screen-session'
export type { ConfirmationQuestion } from '../../use-case/advance-screen-session/advance-screen-session'
export {
  OPEN_CHOOSER_ROW,
  dualCursorFollowingIn,
  isQuestionAskedIn,
  openSurfaceNameIn,
  panelShowingIn,
  selectedObjectsIn,
  standingNotificationsIn,
} from '../../use-case/advance-screen-session/advance-screen-session'
export { isSameRecord, isSameScreenRegions } from './drawn-picture-hold'
export { paletteCornerInWindow } from './command-palette-place'
export { startedDocumentOf } from './action-carry-out'
export { EDITED_BY_SCREEN, HISTORY_LIMITS } from './document-write-gate'
export { isSameEnvironment, isSizeSettled } from './frame-run'

// Why: a hold made before the frame loop's hands reads the screen machines and moves them through this link (T-280).
export interface ScreenLink {
  readonly read: () => ScreenValues
  readonly send: (event: ScreenValuesEvent) => void
}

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
export type UnstoredZoom = NonNullable<InputContext['unstoredZoom']>

export interface FrameValues {
  readonly regions: ScreenRegions
  readonly layout: LayoutInView
  readonly geometry: DrawnGeometry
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
  readonly isNewerFormat: boolean
  // Why: the AI that handed the document hears which values the import check refused (AM-8).
  /** @purity non-pure */
  readonly onRefused: (refusals: ImportRefusals) => void
}

export type AgentApiSeams = Omit<AgentApiWiring, 'writerName' | 'schemaVersion'>

// Spec: AM-38, OP-22
export type ReopenRoadOf = NonNullable<AgentApiSeams['reopenOpenedFile']>
export type ReopenPermission = Parameters<ReopenRoadOf>[0]
export type ReopenApplied = Awaited<ReturnType<ReopenRoadOf>>
export type ImportRefusals = NonNullable<Extract<ReopenApplied, { readonly isReplaced: false }>['refusals']>

type FieldLimitTold = Pick<Extract<SessionEvent, { type: 'notificationRaised' }>, 'fieldName' | 'characterLimit'>
const NO_FIELD_LIMIT: FieldLimitTold = { fieldName: null, characterLimit: null }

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
  // Why: isPressed is false for the startup enabling read from the browser's memory (AG-14 (1)).
  watchAgentApiEnabling(watch: (isEnabled: boolean, isPressed: boolean) => void): void
  // Spec: AG-14
  // Why: answers whether the pasted text aimed the relay link; only then does the GoodRelax Scheduler Relay Dialog close.
  /** @purity non-pure */
  watchPastedRelayAddress(aim: (text: string) => boolean): void
  // Spec: AG-14
  /** @purity non-pure */
  raiseRelayDialog(): void
  // Spec: AG-14
  // Why: the Agent API turned disabled; the GoodRelax Scheduler Relay Dialog closes, and another surface stays open.
  /** @purity non-pure */
  withdrawRelayDialog(): void
  /** @purity non-pure */
  holdRelayLink(hands: RelayLinkHands): void
  /** @purity non-pure */
  sendRelayLinkEvent(event: RelayLinkEvent): void
  // Spec: AG-12, RS-102, RS-103
  /** @purity non-pure */
  recommendRelayUpdates(recommendation: RelayUpdateRecommendation): void
  // Spec: AG-12, ED-2, RS-106, RS-107
  // Why: the name GoodRelax Scheduler Relay took the page under, held for the notifications of a link the person did not press (CR-916).
  /** @purity non-pure */
  holdRelayCallerName(callerName: string | null): void
  // Spec: AG-12, RS-105, RS-107
  // Why: the next first try comes from the startup enabling, which the person did not press (BGQA84 Q2).
  /** @purity non-pure */
  expectStartupRelayAdmission(): void
  /** @purity non-pure */
  raiseStartupNotification(reason: StartupNotificationReason, affectedCount?: number | null, insertedValues?: OffsetDateValueTold): void
  // Spec: IMPS-2222, IMPS-2223, IMPS-2224
  /** @purity non-pure */
  raiseTextLimitNotification(reason: NotificationReason, fieldName: string, characterLimit: number, leftOutCount: number | null): void
  /** @purity non-pure */
  fullScreenChanged(isFullScreen: boolean): void
  // Spec: IMPS-2092
  /** @purity non-pure */
  minimizeOpeningPalette(): boolean
  /** @purity non-pure */
  pressContinued(): void
  // Spec: IMPS-2055
  // Why: a table window moved its rows under a pointer that may stand still; the part under it is read again.
  /** @purity non-pure */
  tableRowsMoved(): void
  // Spec: HF-21, S-208
  /** @purity semi-pure-mutable */
  isPressDraggedPast(at: { readonly x: number; readonly y: number }): boolean
  /** @purity semi-pure-mutable */
  isColumnBorderHeld(): boolean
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
  // Trap: optional, so a host that omits it writes Ctrl on a Mac (IMPS-2420).
  readonly primaryModifier?: PrimaryModifier
  readonly themePreference?: ScreenValues['themePreference']
  // Trap: optional, so a host that omits it leaves MK-13 half done with nothing to say so.
  // Why: only false (the focus did not enter) asks again; a host that cannot tell answers otherwise.
  readonly focusPropertyField?: (row: string) => unknown
  readonly readWatermarkUnlockAnswer?: () => string
  readonly readPastedRelayAddress?: () => string
  // Spec: IMPS-2055, IMPS-2061
  // Why: the surface's one callback at the next paint, where every read runs before any write.
  readonly atNextPaint?: (read: () => (() => void) | void) => void
  readonly openInNewTab?: (address: string) => void
  // Trap: answers a row ID or FOCUS_ON_DOCUMENT_BODY, never the field's contents (FR-102 MUST NOT).
  readonly readFocusPosition?: () => string
  readonly isCellTooltipStanding?: () => boolean
  readonly dismissCellTooltip?: () => void
  readonly readFocusedWindow?: () => WindowName | null
  readonly isFocusInPropertiesPanel?: () => boolean
  // Spec: IN-4, IF-9
  // Why: the focus in a text field stands the IN-4 field rung; the rung, not the surface, takes it back (CR-874).
  // Trap: asked on every input before the key reaches the field; it notes the value the rung takes the field back to.
  readonly noteTextEntryFocus?: () => boolean
  readonly takeBackTextEntry?: () => boolean
  // Trap: reading takes the changes, in the order the host raised them.
  readonly takeSearchFilterChanges?: () => readonly SearchFilterChange[]
  readonly takeDelayDiagnosisReportInput?: () => {
    readonly word: string | null
    readonly changes: readonly SearchFilterChange[]
  }
  readonly takeResourceListInput?: () => {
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
  raiseNotification(reason: NotificationReason, affectedCount: number | null): void
  writeDocument(commands: readonly DocumentCommand[], frame: FrameValues, isSettlingFieldCommit?: boolean, isDelayFix?: boolean): ReturnType<typeof writeDocument>
  settingsLimitsOf(frame: FrameValues | null): SettingsLimits
  collectInputContext(frame: FrameValues, isNotificationStanding?: boolean): InputContext
  isPropertiesPanelOnScreen(): boolean
  readonly files: FileStore | undefined
  readonly rasterizer: Rasterizer | undefined
  readonly appShell: AppShellSource | undefined
  sendFromFlow(event: SessionEvent, held?: Document): void
  endFileOperation(ended: SessionEvent): void
  raiseFileFault(fault: DocumentFileFault): void
  replaceHeldDocument(call: ReplacementCall, onReplaced?: () => void): boolean
  exportScene(): ExportSceneWithCapStop | null
}

// Why: built once beside the hands; a sibling's top-level function reads the closure's holders through it.
export interface FrameLoopParts extends FrameLoopHands {
  readonly pointerPress: PointerPressHold
  readonly palettePlace: CommandPalettePlace
  readonly delayDiagnosis: DelayDiagnosisHold
  readonly windows: ReturnType<typeof heldWindowsOf>
  readonly shownTasks: ShownTasksHold
  readonly documentFileFlow: DocumentFileFlow
  readonly refusedSlopeLimit: ReturnType<typeof refusedSlopeLimitHoldOf>
  readonly refusedMergeItems: ReturnType<typeof refusedMergeItemsHoldOf>
  readonly tooDeepTaskGroup: ReturnType<typeof tooDeepTaskGroupHoldOf>
  readonly keptParentTasks: ReturnType<typeof keptParentTasksHoldOf>
  readonly owedJump: ReturnType<typeof owedJumpHolder>
  readonly underPointer: UnderPointerHold
  readonly zoomNotches?: ReturnType<typeof zoomNotchHoldOf>
  readonly readRelayAddressHeld: () => string
  readonly readRelayPageAddressTold: () => string | null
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
  readShownNotifications(): ScreenView['notifications']
  openPropertyRow(row: string): void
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
  readonly shownTooltipAndNotifications: ReturnType<typeof shownTooltipAndNotificationsHoldOf>
  readonly owedOnNextFrame: ReturnType<typeof owedOnNextFrameHoldOf>
  tellNewCapStop: ReturnType<typeof toldStackSafetyCapStopHoldOf>
  followPanelFace: ReturnType<typeof panelFaceChangeWidthResetHoldOf>
  drawnPictureAt: ReturnType<typeof drawnPictureHoldOf>
  zoomEntranceEndsAt: ReturnType<typeof zoomEntranceEndsHoldOf>
  beneathPicture: ReturnType<typeof beneathPictureHoldOf>
  showBeneathAndMarqueeOverlay: ReturnType<typeof beneathAndMarqueeOverlayShowerOf>
  readPointerRestedMs(): number
  readHintTargetDwellMs(): number
  followTimedNotifications: ReturnType<typeof notificationTimersOf>['followTimedNotifications']
}

// Spec: FR-076, U-62, OP-14, T-290, IMPS-2123
// Why: the start-up reading lands with what it counted, as an opened file does; no name, no choice of its own.
/** @purity pure */
function startupReadingApplied(reason: NotificationReason, count: number | null, insertedValues?: OffsetDateValueTold): SessionEvent {
  const reportedCounts = [{ reason, count: count ?? 1, ...(insertedValues === undefined ? {} : { insertedValues }) }]
  return { type: 'documentOpenApplied', droppedTaskNames: [], skippedPredecessorLinks: [], removedParentReferences: [], skippedBaselines: [], missingTaskNames: [], exceptionDaysWithUnreadTimes: [], reportedCounts, openedFileName: null, openChoice: 'replace', isHandedDocument: false }
}

const FULL_SCREEN_REFUSED_REASON: NotificationReason = 'RS-59'

// Spec: AG-12, RS-106, RS-107
// Why: each card keeps the name it was raised under; a later link under another name stands its own card (CR-916).
const CALLER_NAMED_REASONS: ReadonlySet<NotificationReason> = new Set<NotificationReason>(['RS-106', 'RS-107'])

export type MergeCandidateLine = NonNullable<ScreenViewReadings['mergeCandidates']>[number]
export type MergeChoices = NonNullable<Parameters<typeof importDocument>[0]['merge']>
export type MergeMapping = NonNullable<MergeChoices['mapping']>

// Spec: IMPS-1792
// Why: the startup values seat the initial screen; sent as events they would store S-99 on every start (FR-038).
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

// Spec: OP-17, OP-8, T-290
// Why: the cue invites a drop only while an open would be taken: no file operation runs and no question stands.
/** @purity pure */
function fileDragEventIn(session: ScreenSession, isOver: boolean): SessionEvent {
  if (!isOver) return { type: 'fileDragLeft' }
  return { type: 'fileDragEntered', isOpenAccepted: session.fileFlow.currentFileOperationState.kind === 'idle' && !isQuestionAskedIn(session) }
}

// Spec: T-280, S-445, S-451, S-484, S-545, S-639
// Why: the holds that read the display machines of the screen region and move them through the link.
/** @purity non-pure */
function screenHoldsOf(screenLink: ScreenLink, shownTasks: () => ShownTasksHold) {
  return { windows: heldWindowsOf(shownTasks, screenLink), delayDiagnosis: delayDiagnosisHoldOf(screenLink), parentTasks: parentTaskHoldOf(screenLink) }
}

/** @purity non-pure */
function snapshotSourceOf(parts: FrameLoopParts): AgentApiSeams['source'] {
  const { frameValues, documentHolder: holder, heldViewPlace } = parts
  return {
    /** @purity non-pure */
    readSnapshot() {
      drawReplacedDocument(parts)
      drainFieldEditPhaseChanges(parts, frameValues.read())
      // Why: notches held before an Agent API call land first, so its stamp and writes follow them (IMPS-2080).
      const heldNotchesFrame = frameValues.read()
      if (heldNotchesFrame !== null) applyHeldZoomNotches(parts, heldNotchesFrame)
      const frame = frameValues.read()
      const held = holder.read().document
      return {
        document: held,
        documentAsWritten: heldViewPlace.documentAsShown(documentStampedAt(holder.read().document, parts.documentFileFlow.readFileSaved().fileSavedAt)),
        selection: selectedObjectsIn(parts.readSession()),
        // Why: OP-21: the drawn zoom stands for the document only while the fit draws it; a frame drawn before a write naming a place does not.
        frame: frame === null || heldViewPlace.fitDrawnPlaceOf(held) !== null ? frame : { ...frame, unstoredZoom: null },
        exportScene: exportScene(parts),
        isGestureInFlight: isChangingDocumentIn(parts.readSession()),
        isEditingInPlace: isEditingFieldIn(parts.readSession()),
        isQuestionAsked: isQuestionAskedIn(parts.readSession()),
        isDeliveringNotices: isDeliveringNoticesIn(parts.readSession()),
        historyLimits: HISTORY_LIMITS,
        settingsLimits: settingsLimitsOf(frame),
        defaultTaskGroupName: DEFAULT_TASK_GROUP_NAME,
        readAt: readInstantOfWrite(), localReadAt: readLocalMoment(),
      }
    },
  }
}

// Spec: OP-21
/** @purity pure */
function fitEndWritesOf(drawn: ReturnType<HeldViewPlace['fitDrawnPlaceOf']>): readonly DocumentCommand[] {
  const ratio = drawn?.verticalZoom?.ratio
  const place = drawn?.scrollPosition
  if (drawn?.dayWidthPx === undefined || place?.type !== 'fixed' || ratio === undefined) return []
  return scrollPlaceWrites(place, { dayWidthPx: drawn.dayWidthPx, verticalZoom: { ratio } })
}

/** @purity non-pure */
function agentApiSeamsOf(parts: FrameLoopParts, snapshotSource: AgentApiSeams['source'], changeWatchers: AgentApiSeams['changeWatchers']): AgentApiSeams {
  const { sendToSession, documentFileFlow, frameValues } = parts
  return {
    source: snapshotSource,
    holder: agentHolderOf(parts.documentHolder, () => sendToSession(DOCUMENT_EDIT_APPLIED, null)),
    audience: parts.changeAudience,
    rasterizer: parts.rasterizer,
    appShell: parts.appShell,
    takeInDocument: (incoming, reading, onAsked) => takeInHandedDocument(parts, documentFileFlow, incoming, reading, onAsked),
    reopenOpenedFile: (permission) => reopenOpenedFileForAgent({ hands: parts, flow: documentFileFlow, readSavedDocument: parts.readSavedDocument }, permission),
    changeWatchers,
    shownTasks: landingAgentHolder(parts.shownTasks.agentHolder(), parts.owedJump.owe, frameValues.read),
    delayFixLog: documentFileFlow,
    historySteps: historyStepsOf((call, expectedStamp) => replaceHeldDocumentAt(parts, call, expectedStamp)),
    // Spec: LR-5, CM-27, BK-2
    // Why: the id of the task group an Agent API write or step makes when it leaves none; read here, so the Adapter reads no random value (RVF-45).
    /** @purity non-pure */
    readNewTaskGroupId: () => crypto.randomUUID(),
    converterUrl: converterAddress(),
    // Why: JDG-3691: the Agent API fit resets the show modes as the person's fit does; fitCommand measures the reset tree.
    /** @purity non-pure */
    pageFitWrites: () => {
      const frame = frameValues.read()
      return frame === null ? null : fitWrites(collectInputContext(parts, frame)).flat()
    },
    // Why: ZE-12: the Agent API's vertical zoom takes the road of the vertical buttons, counted from the screen drawn before the batch.
    /** @purity non-pure */
    pageVerticalZoomWrites: (command) => {
      const frame = frameValues.read()
      return frame === null ? null : agentVerticalZoomWrites(collectInputContext(parts, frame), command)
    },
    // Why: OP-21: an Agent API day width write ends the fit as a person's zoom does: the drawn zoom and place go first.
    /** @purity non-pure */
    pageDrawnViewWrites: () => fitEndWritesOf(parts.heldViewPlace.fitDrawnPlaceOf(parts.documentHolder.read().document)),
    /** @purity non-pure */
    askToOpenFile: () => {
      sendToSession(AGENT_OPEN_FILE_ASKED, null)
      ask(parts)
    },
    /** @purity semi-pure-mutable */
    readLastDiagnosis: (document) => parts.delayDiagnosis.readLastDiagnosis(document),
    /** @purity non-pure */
    runDelayDiagnosis: () => {
      showDelayDiagnosis(parts, true)
      ask(parts)
    },
    /** @purity non-pure */
    closeWindow: () => void (isDelayDiagnosisReportOpen(parts.delayDiagnosis.isShown(), parts.windows.report()) && answerReportEntry(parts, CLOSE_SURFACE_ENTRY, null), ask(parts)),
    /** @purity non-pure */
    closePropertiesPanel: () => void (sendToSession(PANEL_CLOSE_ASKED, null), ask(parts)),
    /** @purity non-pure */
    tellKeptParentTasks: (moves, schedule) => tellKeptParentTasks(parts, moves, schedule),
  }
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
  // Why: sent outside an input, a hold's event takes the last frame run.
  const screenLink: ScreenLink = { read: () => session.screen, send: (event) => sendToSession(event, frameValues.read()) }
  const { windows, delayDiagnosis, parentTasks } = screenHoldsOf(screenLink, () => shownTasks)
  const owedOnNextFrame = owedOnNextFrameHoldOf()
  let agentApiEnablingWatch: ((isEnabled: boolean, isPressed: boolean) => void) | null = null
  const relayLinkSlot = relayLinkSlotOf()
  const tellNewCapStop = toldStackSafetyCapStopHoldOf()
  const underPointer = underPointerHoldOf()
  const drawnPictureAt = drawnPictureHoldOf()
  const zoomNotches = zoomNotchHoldOf()
  const shownTooltipAndNotifications = shownTooltipAndNotificationsHoldOf()
  const changeWatchers = emptyChangeWatchers()

  const holder = documentHolderOf(first, () => parts, watermark.restamp)
  const audience = changeAudienceOf(() => parts, changeWatchers)

  // Spec: SF-11, UF-48
  const { send: sendToSession, queueTurn } = sessionQueueOf(/** @purity non-pure */ (event, frame, held) => {
    const step = advanceScreenSession(session, event)
    session = step.state
    savedDocument = savedDocumentAfter(event, session, held, savedDocument)
    runSessionEffects(step.effects, effectRunners, frame, queueTurn)
  }, () => holder.read().document)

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
    raiseNotification,
    writeDocument: (commands, frame, isSettlingFieldCommit, isDelayFix) => writeDocument(parts, commands, frame, isSettlingFieldCommit, isDelayFix),
    settingsLimitsOf,
    collectInputContext: (frame, isNotificationStanding) => collectInputContext(parts, frame, isNotificationStanding),
    isPropertiesPanelOnScreen,
    files,
    rasterizer,
    appShell,
    sendFromFlow,
    endFileOperation,
    raiseFileFault,
    replaceHeldDocument: (call, onReplaced) => replaceHeldDocument(parts, call, onReplaced),
    exportScene: () => exportScene(parts),
  }
  const { pointerShapeAt } = pressedPointerShapeOf(hands)
  const shownTasks = shownTasksHoldOf(hands, windows, { readReportTaskUids: () => delayDiagnosisNow(parts)?.reportTaskUids ?? null, startDelayDiagnosis: () => showDelayDiagnosis(parts, true) })
  const owedJump = owedJumpHolder(() => ask(parts))
  const { bandCeilingFor } = taskGroupBandCeilingCacheOf()
  const zoomEntranceEndsAt = zoomEntranceEndsHoldOf()
  const beneathPicture = beneathPictureHoldOf()
  const heldViewPlace = heldViewPlaceOf(hands, isStartedFromTemplate)
  const {
    beginPointerRest, beginHintTargetDwell, startScaleMessageTimer, beginEntryRepeat, tickEntryRepeat, endEntryRepeat,
    readPointerRestedMs, readHintTargetDwellMs,
  } = frameClockWakesOf(hands)
  const { followTimedNotifications } = notificationTimersOf(hands)
  const grabCarry = taskGroupGrabCarryOf(hands)
  const interactionRecorder = interactionRecorderOf(hands)
  const fieldFocusRetries = fieldFocusRetriesOf(hands)
  const { wantFieldFocused } = fieldFocusRetries
  const documentFileFlow = documentFileFlowOf(hands, heldViewPlace, () => Object.values(windows.report()?.fixes?.picks ?? {}))
  const parts: FrameLoopParts = {
    ...hands, pointerPress, palettePlace, delayDiagnosis, windows, shownTasks, documentFileFlow, refusedSlopeLimit: refusedSlopeLimitHoldOf(), refusedMergeItems: refusedMergeItemsHoldOf(), tooDeepTaskGroup: tooDeepTaskGroupHoldOf(), keptParentTasks: keptParentTasksHoldOf(), owedJump, underPointer, beginHintTargetDwell,
    parentTasks, grabCarry, bandCeilingFor, zoomNotches, interactionRecorder, fieldFocusRetries, showPointerShape, pointerShapeAt, beginPointerRest, endEntryRepeat,
    isTooltipStanding: shownTooltipAndNotifications.isTooltipStanding,
    readShownNotifications: shownTooltipAndNotifications.notifications,
    emptyDocument, pageReload, tickEntryRepeat, heldViewPlace, readRelayAddressHeld: () => relayDialog.readHeldAddress(),
    readRelayPageAddressTold: () => relayDialog.readRelayPageAddressTold(),
    frameValues, watermark, shownTooltipAndNotifications, owedOnNextFrame, tellNewCapStop, followPanelFace, drawnPictureAt, zoomEntranceEndsAt,
    beneathPicture, showBeneathAndMarqueeOverlay, readPointerRestedMs, readHintTargetDwellMs, followTimedNotifications,
    documentHolder: holder,
    changeAudience: audience,
    readSavedDocument: () => savedDocument,
    isSizeSettled: () => isSizeSettled(environment),
    openPropertyRow: (row) => void (showPropertiesOfChoice(parts, 'objects'), wantFieldFocused(row)),
    answerSettledEntry: (entry, surface, frame, filterColumn, listed) => answerSettledEntry(parts, entry, surface, frame, filterColumn, listed),
    carryOutAction: (action, frame, hasSettledFieldEntry) => carryOutAction(parts, action, frame, hasSettledFieldEntry),
    showDisplayScaleMessage: (shown) => showDisplayScaleMessage(parts, shown),
    showVerticalZoomEndMessage: (shown) => showVerticalZoomEndMessage(parts, shown),
    followChoiceOnPanel: (frame) => followChoiceOnPanel(parts, frame),
  }

  const relayDialog = relayDialogOf(parts, relayLinkSlot)
  const effectRunners = effectRunnersOf(screenEffectHandsOf(parts, { askBrowserForFullScreen, startScaleMessageTimer, startEntryRepeat: beginEntryRepeat, storeAgentApiEnabling, checkRelayAddress: relayDialog.checkRelayAddress, ...relayLinkSlot.hands }))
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
  function sendFromFlow(event: SessionEvent, held?: Document): void {
    sendToSession(event, frameValues.read(), held)
    if (isSizeSettled(environment)) ask(parts)
  }

  // Spec: FR-076, NT-3, T-233, T-286
  /** @purity non-pure */
  function raiseNotification(reason: NotificationReason, affectedCount: number | null, limit = NO_FIELD_LIMIT): void {
    sendToSession({ type: 'notificationRaised', reason, affectedCount, callerName: CALLER_NAMED_REASONS.has(reason) ? relayDialog.readRelayCallerName() : null, ...limit }, null)
    if (isSizeSettled(environment)) ask(parts)
  }

  // Spec: IMPS-1125
  /** @purity non-pure */
  function raiseFileFault(fault: DocumentFileFault): void {
    const reason = NOTIFICATION_REASON_OF_FILE_FAULT[fault.reason]
    if (reason === null) return
    raiseNotification(reason, null)
  }

  // Spec: IMPS-1069
  /** @purity non-pure */
  function storeAgentApiEnabling(): void {
    // Trap: only a press reaches here, and a press always moves the root (T-296); telling an unmoved
    // value would make the installer overwrite a reference already handed out.
    const isEnabled = isAgentApiEnabledIn(session)
    writeBrowserStored('S-99b', String(isEnabled), () => raiseNotification(BROWSER_STORAGE_REFUSED_REASON, null))
    agentApiEnablingWatch?.(isEnabled, true)
  }

  const snapshotSource = snapshotSourceOf(parts)

  // Spec: IMPS-812, IMPS-814, IMPS-817
  /** @purity non-pure */
  function askBrowserForFullScreen(): void {
    const tellRefused = (): void => raiseNotification(FULL_SCREEN_REFUSED_REASON, null)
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
      return session.fileFlow.currentUnsavedEditsState.kind === 'editsUnsaved'
    },
    /** @purity non-pure */
    holdDocument(call: HeldDocumentCall): void {
      replaceHeldDocument(parts, call)
    },
    isBrowserDefaultStopped: (input) => isBrowserDefaultStopped(parts, input),
    receiveInput: (input) => receiveInputOnDrawnDocument(parts, input),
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
      if (isSizeSettled(next)) runFrame(parts)
    },
    /** @purity semi-pure-mutable */
    current: frameValues.read,
    /** @purity semi-pure-mutable */
    document: () => holder.read().document,
    /** @purity semi-pure-mutable */
    themePreference: () => session.screen.themePreference,
    exportScene: () => exportScene(parts),
    /** @purity semi-pure-mutable */
    agentApiSeams: () => agentApiSeamsOf(parts, snapshotSource, changeWatchers),
    /** @purity non-pure */
    watchAgentApiEnabling(watch: (isEnabled: boolean, isPressed: boolean) => void): void {
      agentApiEnablingWatch = watch
      if (isAgentApiEnabledIn(session)) watch(true, false)
    },
    ...relayDialog.loopMembers,
    /** @purity non-pure */
    raiseTextLimitNotification: (reason, fieldName, characterLimit, leftOutCount) => raiseNotification(reason, leftOutCount, { fieldName, characterLimit }),
    /** @purity non-pure */
    raiseStartupNotification(reason: StartupNotificationReason, affectedCount: number | null = null, insertedValues?: OffsetDateValueTold): void {
      if (NOTIFICATION_DISPLAY_OF_REASON[reason] !== 'report') return raiseNotification(reason, affectedCount)
      sendFromFlow(startupReadingApplied(reason, affectedCount, insertedValues))
    },
    // Spec: IMPS-815
    /** @purity non-pure */
    fullScreenChanged(isFullScreen: boolean): void {
      const before = session
      sendToSession({ type: 'fullScreenChanged', isFullScreen }, frameValues.read())
      if (session !== before && isSizeSettled(environment)) ask(parts)
    },
    ...openingPaletteMembersOf(hands),
    /** @purity non-pure */
    pressContinued: () => void (isSizeSettled(environment) && ask(parts)),
    /** @purity non-pure */
    tableRowsMoved: () => owePartReread(parts),
    ...heldPressMembersOf(pointerPress),
    // Why: the store took the file in its capture listener; a host with no store still wakes (FT-1).
    /** @purity non-pure */
    fileDropped: () => askToOpenDroppedFile(hands),
    // Spec: OP-17, T-280
    /** @purity non-pure */
    fileDragMoved(isOver: boolean): void {
      const before = session
      sendToSession(fileDragEventIn(session, isOver), frameValues.read())
      if (session !== before && isSizeSettled(environment)) ask(parts)
    },
  }
}

// Spec: IMPS-2092, IMPS-1837
// Why: the same step the IC-75 press takes, sent only to a palette shown expanded; true when it moved.
/** @purity non-pure */
function openingPaletteMembersOf(hands: Pick<FrameLoopHands, 'readSession' | 'sendToSession' | 'readValues' | 'ask'>): Pick<FrameLoop, 'minimizeOpeningPalette'> {
  return {
    /** @purity non-pure */
    minimizeOpeningPalette(): boolean {
      const palette = hands.readSession().screen.currentPaletteDisplayState
      if (palette.kind !== 'shown' || palette.child.kind !== 'expanded') return false
      hands.sendToSession({ type: 'paletteMinimizeToggled' }, hands.readValues())
      hands.ask()
      return true
    },
  }
}

// Spec: HF-21, S-208, GR-28, SV-20
// Why: the translator's own press and threshold, so a task group name's link and its drag part at one distance.
/** @purity non-pure */
function heldPressMembersOf(pointerPress: PointerPressHold): Pick<FrameLoop, 'isPressDraggedPast' | 'isColumnBorderHeld'> {
  return {
    /** @purity semi-pure-mutable */
    isPressDraggedPast(at) {
      const pressed = pointerPress.pressed()
      return pressed !== null && hasDraggedPastThreshold(pressed, at)
    },
    /** @purity semi-pure-mutable */
    isColumnBorderHeld: () => pointerPress.pressed()?.on?.windowGrab?.region === 'columnBorder',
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

// Spec: IMPS-2084, IMPS-1762, IMPS-1763, IMPS-1764, IMPS-1765, IMPS-2055, NC-12, FT-3
// Why: a thicker bar shrinks only the probe's content box, so outer width minus the notification's content width is the bar.
// Trap: the probe hides by visibility, never display:none, which no notification reaches; with no border or padding outer minus content is the bar.
/** @purity non-pure */
export function watchScrollbarProbe(probe: Element, probeOuterPx: number, startupDefaultPx: number, floorPx: number, onThickness: () => void): () => number {
  const thicknessOf = (environmentDefault: number): number => Math.max(environmentDefault / 2, floorPx)
  let thicknessPx = thicknessOf(startupDefaultPx)
  if (typeof ResizeObserver === 'undefined') return () => thicknessPx
  new ResizeObserver(/** @purity non-pure */ (entries) => {
    const box = entries[entries.length - 1]?.contentBoxSize?.[0]
    if (box === undefined) return
    const next = thicknessOf(probeOuterPx - box.inlineSize)
    if (next === thicknessPx) return
    thicknessPx = next
    onThickness()
  }).observe(probe, { box: 'content-box' })
  return () => thicknessPx
}
