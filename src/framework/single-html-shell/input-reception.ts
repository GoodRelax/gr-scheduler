// File: SingleHtmlShell frame loop: receives one input (FT-1), spends it once in the rung order of table T-283, hands the press start and end to their holders, and answers from the same reading whether a frame is owed and whether the browser default stops (IN-4a).
// @unit      UF-235  (docs/spec/05-07-design.md, table T-075)
// @component SingleHtmlShell, layer Framework (table T-062)
// @purity    non-pure

import { escapeTarget, type EscapeTarget } from '../../entity/document-model/screen-state/screen-state'
import type { Selection } from '../../entity/document-model/selection/selection'
import { regionAtPointer, type ScreenRegions } from '../../entity/layout-engine/screen-regions/screen-regions'
import {
  dualCursorFollowingIn,
  isEditingFieldIn,
  isQuestionAskedIn,
  standingNotificationsIn,
  type ScreenSession,
  type ScreenValuesEvent,
  type SessionEvent,
} from '../../use-case/advance-screen-session/advance-screen-session'
import {
  commandFromInput,
  diagnosisRowAskedOf,
  escapeContextOf,
  isCombo,
  isLandingMarkKeptBy,
  isPlainEnterKey,
  isTypedIntoSearchWord,
  isWheelBrowserDefaultStopped,
  KEY,
  wheelZoomNotchesAnswer,
  markerOperatedTaskUidOf,
  screenEventFromInput,
  selectionFromInput,
  type HumanInput,
  type InputContext,
  type PointerPress,
} from '../../adapter/input-command-translator/input-command-translator'
import { HOLIDAY_SETTINGS_SURFACE, PROPERTIES_PANEL_SURFACE, type ScreenPart, type ScreenSurface } from '../../adapter/screen-renderer/screen-renderer'
import { windowGrabPointerOf, type Grabbed } from './pointer-shape'
import { reportBeforeJumpOf } from './delay-diagnosis-report-window'
import { answerLimitations, answerSettledFormat } from './document-file-flow'
import { drainFieldEditPhaseChanges, noteChoiceMoved, spendFieldCommit, tryWantedFieldBeforeInput } from './field-entry'
import { isLeavingTaskGroupLanes } from './held-press-preview'
import { recordHappening, recordLine } from './interaction-record'
import { answerWatermarkUnlock } from './watermark-unlock'
import { answerRelayDialog } from './agent-api-relay-link'
import { TABLE_WINDOW_OF_SURFACE } from './tool-windows-hold'
import { actionWithJumpViews, jumpToSearchHit, searchJumpOnRelease } from './search-hit-jump'
import { POINTER_RELEASED, PRESS_INTERRUPTED, collectPress, isPressedAskingUnanswerable, pressedOnOf } from './pointer-press-hold'
import { answersAtPointerOf, isSameGrab, isSameScreenPart, noteHintTarget } from './under-pointer-hold'
import { delayDiagnosisNow, showDiagnosisRow } from './delay-diagnosis-hold'
import {
  HOLIDAY_SETTINGS_WINDOW_CLOSED,
  answerSettledOnRelease,
  entrySettledOnRelease,
  filterColumnOf,
  filterListedOf,
  formatSettledOnRelease,
  surfaceSettledOnRelease,
} from './shell-answers-on-entry-release'
import type { FrameLoopParts, FrameValues } from './frame-loop'
import type { LentDocumentLayout } from './drawn-picture-hold'

type WheelNotch = Extract<HumanInput, { readonly kind: 'wheel' }>

const GUIDE_CURSOR_NONE = 'none'

const CONFIRMATION_PROCEED_ANSWER = 'proceed'

// Spec: NT-7
/** @purity pure */
function isConfirmationAnswerKey(key: string): boolean {
  return key === KEY.y || key === KEY.n
}

/** @purity pure */
function confirmationKeyIn(session: ScreenSession, input: HumanInput): string | null {
  return isQuestionAskedIn(session) && input.kind === 'key' && isConfirmationAnswerKey(input.key) ? input.key : null
}

const ESCAPE_SURFACE: ScreenValuesEvent = { type: 'escapePressed', rung: 'surface' }
const ESCAPE_PROPERTIES_PANEL: ScreenValuesEvent = { type: 'escapePressed', rung: 'propertiesPanel' }
const ESCAPE_ARMED: ScreenValuesEvent = { type: 'escapePressed', rung: 'armed' }
const ESCAPE_HELP: ScreenValuesEvent = { type: 'escapePressed', rung: 'helpWindow' }
const ESCAPE_SEARCH_WINDOW: ScreenValuesEvent = { type: 'escapePressed', rung: 'searchWindow' }
const ESCAPE_DELAY_DIAGNOSIS_REPORT: ScreenValuesEvent = { type: 'escapePressed', rung: 'delayDiagnosisReport' }
const ESCAPE_RESOURCE_LIST: ScreenValuesEvent = { type: 'escapePressed', rung: 'resourceList' }
const ESCAPE_DUAL_CURSOR: ScreenValuesEvent = { type: 'escapePressed', rung: 'dualCursorMode' }
const ESCAPE_TOOLTIP: ScreenValuesEvent = { type: 'escapePressed', rung: 'tooltip' }
// Why: the last rung asks the browser the same as the IC-11 press.
const ESCAPE_FULL_SCREEN: ScreenValuesEvent = { type: 'fullScreenEntryPressed' }
export const LANDING_MARK_CLEAR_ASKED: ScreenValuesEvent = { type: 'landingMarkClearAsked' }
const NEWEST_NOTIFICATION_DISMISS_ASKED: SessionEvent = { type: 'newestNotificationDismissAsked' }
const SELECTION_ESCAPE_PRESSED: SessionEvent = { type: 'selectionEscapePressed', rung: 'selection' }
const SELECTION_SETTLE_KEY_PRESSED: SessionEvent = { type: 'selectionSettleKeyPressed' }

const ESCAPE_RUNG_EVENTS: { readonly [R in EscapeTarget]: ScreenValuesEvent | null } = {
  notification: null,
  textEntry: null,
  confirmation: null,
  surface: ESCAPE_SURFACE,
  gesture: null,
  searchWindow: ESCAPE_SEARCH_WINDOW,
  helpWindow: ESCAPE_HELP,
  delayDiagnosisReport: ESCAPE_DELAY_DIAGNOSIS_REPORT,
  resourceList: ESCAPE_RESOURCE_LIST,
  holidaySettings: HOLIDAY_SETTINGS_WINDOW_CLOSED,
  propertiesPanel: ESCAPE_PROPERTIES_PANEL,
  armed: ESCAPE_ARMED,
  selection: null,
  dualCursorMode: ESCAPE_DUAL_CURSOR,
  cellTooltip: null,
  tooltip: ESCAPE_TOOLTIP,
  fullScreen: ESCAPE_FULL_SCREEN,
}

// Spec: NT-8, IN-4, SK-19, T-283
/** @purity pure */
function isNotificationDismissKey(input: HumanInput): boolean {
  if (input.kind !== 'key') return false
  return input.key === KEY.escape || isPlainEnterKey(input)
}

// Spec: EL-17, EL-18, UN-8
/** @purity pure */
function isLandingMarkClearedBy(
  input: HumanInput,
  session: ScreenSession,
  press: PointerPress | null,
  regions: ScreenRegions,
): boolean {
  if (session.screen.currentLandingMarkDisplayState.kind !== 'shown') return false
  return !isLandingMarkKeptBy(input, press, regions)
}

// Spec: EL-16, T-280
/** @purity pure */
function continuationMarkClickedOf(landed: NonNullable<ReturnType<typeof commandFromInput>['landingMarked']>): ScreenValuesEvent {
  const { predecessorUid, successorUid, landedTaskUid } = landed
  return { type: 'continuationMarkClicked', landedLink: { predecessorUid, successorUid }, landedTarget: { kind: 'task', taskUid: landedTaskUid } }
}

/** @purity pure */
function isRefusedPanelWidth(event: ScreenValuesEvent, frame: FrameValues): boolean {
  return event.type === 'propertiesPanelWidthPxSettled' && !isLeavingTaskGroupLanes(event.propertiesPanelWidthPx, frame.regions)
}

// Why: the progress step and IC-138 (T-280) wait for the press to drop; their effects write, and WS-2 refuses a write mid-gesture.
const SENT_AFTER_PRESS_DROPS: ReadonlySet<ScreenValuesEvent['type']> = new Set(['progressMarkerPressed', 'calendarApplyEntryPressed'])

/** @purity pure */
function isSentBeforePressDrops(event: ScreenValuesEvent, frame: FrameValues): boolean {
  return !SENT_AFTER_PRESS_DROPS.has(event.type) && !isRefusedPanelWidth(event, frame)
}

// Spec: GR-24, GR-25, GR-28, SV-15, GR-22, PE-0, FR-052
// Why: half the divider band lies over a panel; a selection begun there cancels the next drag (DFC-3925).
/** @purity semi-pure-mutable */
function isWindowOrDividerGrabPress(input: HumanInput, surface: ScreenSurface | undefined): boolean {
  if (input.kind !== 'pointer' || input.phase !== 'down' || surface === undefined) return false
  const on = surface.readScreenPartAt(input.x, input.y)
  return on?.windowGrab !== undefined || (on?.dividerPanel ?? null) !== null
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
// Trap: taskGroupLanes also covers these floating fields; stopped, their press takes no native focus (DFC-578).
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
    if (input.key === KEY.escape) return SELECTION_ESCAPE_PRESSED
    if (input.key === KEY.enter) return SELECTION_SETTLE_KEY_PRESSED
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
  if (input.key === KEY.escape) return escapeLevel === 'selection'
  if (input.key !== KEY.enter || !isCombo(input.modifiers, false, false, false)) return false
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
  isCellTooltipStanding: boolean,
): EscapeTarget | null {
  if (input.kind !== 'key' || input.key !== KEY.escape) return null
  return escapeTarget({ ...escapeContextOf(context), isConfirmationStanding, isPropertiesPanelOpen, isTooltipStanding, isCellTooltipStanding })
}

/** @purity semi-pure-mutable */
function escapeLevelNow(
  parts: Pick<FrameLoopParts, 'readSession' | 'isPropertiesPanelOnScreen' | 'isTooltipStanding' | 'screen'>,
  input: HumanInput,
  context: InputContext,
): EscapeTarget | null {
  return escapeLevelOf(input, context, isQuestionAskedIn(parts.readSession()), parts.isPropertiesPanelOnScreen(), parts.isTooltipStanding(), parts.screen?.isCellTooltipStanding?.() === true)
}

// Spec: PTL-13, PTL-14, QN-12
/** @purity non-pure */
function spendParentTaskChoice(parts: FrameLoopParts, input: HumanInput, frame: FrameValues): boolean {
  const answer = input.kind === 'pointer' ? parts.screen?.surface.readScreenPartAt(input.x, input.y)?.confirmationAnswer : undefined
  const step = parts.parentTasks.choiceStepFor(input, answer ?? null)
  if (step === null) return false
  if (step.kind === 'picked') {
    parts.sendToSession({ type: 'objectsPicked', pickedObjects: step.picked }, frame)
    noteChoiceMoved(parts, frame)
    parts.followChoiceOnPanel(frame)
  }
  parts.ask()
  recordLine(parts, parts.interactionRecorder, 'done', 'spent=parentTaskChoice frame=yes')
  return true
}

// Why: a second down while one is held replaces the press, as the frame value does (JDG-57).
/** @purity non-pure */
function beginPointerPress(
  parts: Pick<FrameLoopParts, 'readSession' | 'sendToSession' | 'windows'>,
  press: PointerPress,
  on: ScreenPart | null,
  frame: FrameValues,
): void {
  if (parts.readSession().gesture.currentPointerPressState.kind !== 'notPressed') parts.sendToSession(POINTER_RELEASED, frame)
  parts.sendToSession({ type: 'pointerPressed', pressRow: press.pressRow, pressedOn: pressedOnOf(on, press.hit) }, frame)
  parts.windows.notePress(parts.readSession(), on)
}

// Spec: IN-1, IN-1a, FR-053, T-289, IMPS-1811, IMPS-1814
// Trap: the press drops before the event; the restorePaletteCorner effect reads the corner still held here.
/** @purity non-pure */
function endPointerPress(
  parts: Pick<FrameLoopParts, 'pointerPress' | 'sendToSession' | 'palettePlace' | 'grabCarry' | 'windows' | 'readEnvironment'>,
  isInterrupted: boolean,
  frame: FrameValues,
): void {
  parts.pointerPress.drop()
  parts.sendToSession(isInterrupted ? PRESS_INTERRUPTED : POINTER_RELEASED, frame)
  parts.palettePlace.forgetCornerAtPress()
  parts.grabCarry.end(isInterrupted, frame)
  parts.windows.endPress(isInterrupted)
  parts.palettePlace.bringIntoWindow(parts.readEnvironment())
}

// Spec: NT-4, NT-8, T-286
// Why: the key names the drawn surface; a gathered one stands for every telling it holds.
/** @purity non-pure */
function dismissNotificationByKey(parts: Pick<FrameLoopParts, 'readShownNotifications' | 'sendToSession'>, answered: string, frame: FrameValues): void {
  const tellings = parts.readShownNotifications().find((one) => one.dismissKey === answered)?.raisedNotifications ?? []
  for (const told of tellings) parts.sendToSession({ type: 'notificationDismissPressed', reason: told.reason, callerName: told.callerName ?? null }, frame)
}

// Spec: NT-8, SK-19, T-283
// Why: newestNotificationDismissAsked goes before anything else the input carries (CR-440 decision 6):
// spendFieldCommit can raise a telling this key never saw, and the newest as of arrival is the one it dismisses.
/** @purity non-pure */
function spendNotificationRungFirst(parts: Pick<FrameLoopParts, 'readSession' | 'sendToSession'>, input: HumanInput, frame: FrameValues): boolean {
  const isStanding = standingNotificationsIn(parts.readSession()).length > 0
  if (isStanding && isNotificationDismissKey(input)) parts.sendToSession(NEWEST_NOTIFICATION_DISMISS_ASKED, frame)
  return isStanding
}

// Spec: NT-7
/** @purity non-pure */
function answerConfirmation(parts: Pick<FrameLoopParts, 'readSession' | 'sendToSession'>, isProceeding: boolean, frame: FrameValues): boolean {
  if (!isQuestionAskedIn(parts.readSession())) return false
  parts.sendToSession({ type: 'confirmationAnswered', isProceeding }, frame)
  return true
}

// Spec: PE-0
// Why: the whole Schedule Canvas, ruler band included, and whatever modifier is held: a press or
// Why: a drag there must not hand the browser its own text selection.
/** @purity semi-pure-mutable */
function startsNoTextSelection(parts: Pick<FrameLoopParts, 'pointerPress'>, input: HumanInput, frame: FrameValues): boolean {
  if (input.kind !== 'pointer') return false
  const down = input.phase === 'down' && input.button === 'left'
  const drag = input.phase === 'move' && parts.pointerPress.pressed()?.at.button === 'left'
  if (!down && !drag) return false
  const region = regionAtPointer(frame.regions, input.x, input.y)
  return region === 'taskGroupLanes' || region === 'timeRuler' || region === 'scheduleCanvas'
}

// Spec: IMPS-857
/** @purity semi-pure-mutable */
function owesFrame(
  parts: Pick<FrameLoopParts, 'pointerPress' | 'readHeld' | 'readSession' | 'underPointer' | 'isTooltipStanding'>,
  input: HumanInput,
  before: InputContext,
  sessionBefore: ScreenSession,
  partBefore: ScreenPart | null,
  grabBefore: Grabbed | null,
  notificationsBefore: ScreenSession['notifications'],
  isKeyActed: boolean,
): boolean {
  const { pointerPress, underPointer } = parts
  const session = parts.readSession()
  const document = parts.readHeld().document
  if (input.kind !== 'pointer') {
    if (pointerPress.pressed() !== null) return true
    if (document !== before.document || session !== sessionBefore) return true
    if (session.notifications !== notificationsBefore) return true
    return input.kind === 'key' && (isKeyActed || !isSameGrab(underPointer.grab(), grabBefore))
  }
  if (input.phase !== 'move') return true
  if (pointerPress.pressed() !== null) return true
  if (sessionBefore.screen.guideCursorMode !== GUIDE_CURSOR_NONE) return true
  if (dualCursorFollowingIn(session) !== null) return true
  if (session !== sessionBefore || document !== before.document) return true
  if (!isSameScreenPart(underPointer.part(), partBefore)) return true
  if (parts.isTooltipStanding()) return true
  return !isSameGrab(underPointer.grab(), grabBefore)
}

// Spec: IN-4, SV-14, RG-16, WC-11
// Trap: asked before the windows take the rung; asked after, it reads the windows that rung already moved.
/** @purity non-pure */
function spendEscapeRung(parts: Pick<FrameLoopParts, 'windows' | 'readSession' | 'sendToSession' | 'screen'>, level: EscapeTarget | null, frame: FrameValues): void {
  if (level === 'cellTooltip') return parts.screen?.dismissCellTooltip?.()
  // Why: the rung, not the surface, takes the field back and moves the focus to its holder (IF-9, CR-874).
  if (level === 'textEntry' && parts.screen?.takeBackTextEntry?.() === true) return
  const isSpentByToolWindows = parts.windows.isEscapeSpentByToolWindows(parts.readSession(), level)
  parts.windows.letToolWindowsTakeEscape(parts.readSession(), level)
  if (isSpentByToolWindows) return
  // Why: the rung event closes the window in its machine; Holiday Settings' also drops the draft (holidaySettingsWindowClosed).
  const rungEvent = level === null ? null : ESCAPE_RUNG_EVENTS[level]
  if (rungEvent !== null) parts.sendToSession(rungEvent, frame)
}

interface TranslationOutcome {
  readonly context: InputContext
  readonly escapeLevel: EscapeTarget | null
  readonly translated: ReturnType<typeof commandFromInput>
  readonly isChoiceMoved: boolean
  readonly screenEvent: ScreenValuesEvent | null
}

interface ReadingsBeforeInput {
  readonly notifications: ScreenSession['notifications']
  readonly session: ScreenSession
  readonly part: ScreenPart | null
  readonly grab: Grabbed | null
}

interface InputOutcome {
  readonly isSpent: boolean
  readonly hasSettledFieldEntry: boolean
  readonly isVerticalZoomEndShown: boolean
  readonly diagnosisRow: ReturnType<typeof diagnosisRowAskedOf>
}

/** @purity non-pure */
export function takeTypedWindowInput(parts: FrameLoopParts): void {
  parts.shownTasks.writeViews(parts.windows.takeTypedInput(parts.readSession(), parts.screen, () => parts.windows.fixTablesNow(delayDiagnosisNow(parts), parts.documentFileFlow)), parts.readValues())
}

/** @purity non-pure */
function receiveArrival(parts: FrameLoopParts, input: HumanInput): FrameValues | null {
  recordHappening(parts, parts.interactionRecorder, input)
  tryWantedFieldBeforeInput(parts, parts.fieldFocusRetries, input)
  drainFieldEditPhaseChanges(parts, parts.readValues())
  // Why: a press or Enter settles a keyed date (IN-6), and what this input or the next asks for (a save, an undo) reads that date.
  if (input.kind === 'key' || (input.kind === 'pointer' && input.phase === 'down')) takeTypedWindowInput(parts)
  const frame = parts.readValues()
  if (frame === null) recordLine(parts, parts.interactionRecorder, 'dropped', 'reason=noFrameHasRunYet')
  return frame
}

/** @purity non-pure */
function leaveWheelToHost(parts: FrameLoopParts, input: HumanInput): boolean {
  // Why: the wheel scrolls the window's table or the Properties Panel and leaves the chart still (SV-15, T-023).
  if (input.kind !== 'wheel' || !isLeftToTheHost(input, parts.screen?.surface)) return false
  recordLine(parts, parts.interactionRecorder, 'done', 'spent=tableWindowWheel')
  return true
}

/** @purity non-pure */
function spendPointerArrival(parts: FrameLoopParts, input: HumanInput, frame: FrameValues): boolean {
  if (input.kind !== 'pointer') return false
  const { underPointer, pointerPress, screen } = parts
  if (input.phase === 'up' || input.phase === 'lost') parts.endEntryRepeat()
  if (underPointer.pointTo(input)) parts.beginPointerRest()
  underPointer.holdPart(screen === undefined ? null : screen.surface.readScreenPartAt(input.x, input.y), input, pointerPress.pressed() !== null)
  const on = underPointer.part()
  if (input.phase === 'down') {
    const press = collectPress(parts, input, frame, on)
    pointerPress.hold(press)
    parts.palettePlace.holdCornerAtPress(on, frame.regions, parts.readEnvironment())
    beginPointerPress(parts, press, on, frame)
  }
  if (input.phase !== 'up' || on?.notificationDismissKey == null) return false
  endPointerPress(parts, false, frame)
  dismissNotificationByKey(parts, on.notificationDismissKey, frame)
  parts.ask()
  recordLine(parts, parts.interactionRecorder, 'done', 'spent=notificationDismiss frame=yes')
  return true
}

/** @purity non-pure */
function spendReleaseOfUnanswerableAsking(parts: FrameLoopParts, input: HumanInput, frame: FrameValues): boolean {
  if (input.kind !== 'pointer' || input.phase !== 'up' || !isPressedAskingUnanswerable(parts.pointerPress.pressed(), parts.readSession())) return false
  endPointerPress(parts, true, frame)
  parts.ask()
  recordLine(parts, parts.interactionRecorder, 'done', 'spent=releaseOfUnanswerableAsking frame=yes')
  return true
}

/** @purity non-pure */
function spendConfirmationKey(parts: FrameLoopParts, input: HumanInput, frame: FrameValues): boolean {
  const confirmationKey = confirmationKeyIn(parts.readSession(), input)
  if (confirmationKey === null) return false
  answerConfirmation(parts, confirmationKey === KEY.y, frame)
  parts.ask()
  recordLine(parts, parts.interactionRecorder, 'done', `spent=confirmation=${confirmationKey} frame=yes`)
  return true
}

/** @purity non-pure */
function sendInputEvents(parts: FrameLoopParts, input: HumanInput, frame: FrameValues, isNotificationStandingOnArrival: boolean): TranslationOutcome {
  const { sendToSession } = parts
  if (isLandingMarkClearedBy(input, parts.readSession(), parts.pointerPress.pressed(), frame.regions)) sendToSession(LANDING_MARK_CLEAR_ASKED, frame)
  const context = parts.collectInputContext(frame, isNotificationStandingOnArrival)
  // Trap: asked before the members run; asked after an Esc rung is spent, one press spends two levels.
  const escapeLevel = escapeLevelNow(parts, input, context)
  const pickedObjects = parts.parentTasks.pickedAfter(pickedObjectsOf(input, context, escapeLevel), context.selection, parts.underPointer.pointerAt())
  const translated = commandFromInput(input, context)
  const isChoiceMoved =
    pickedObjects !== context.selection || isTaskGroupChoiceSpentBy(input, context, escapeLevel, translated)
  if (isChoiceMoved) {
    sendToSession(choiceEventOf(input, pickedObjects), frame)
    noteChoiceMoved(parts, frame)
  }
  const screenEvent = screenEventFromInput(input, context)
  if (screenEvent !== null && isSentBeforePressDrops(screenEvent, frame)) sendToSession(screenEvent, frame)
  if (translated.landingMarked !== undefined) sendToSession(continuationMarkClickedOf(translated.landingMarked), frame)
  if (escapeLevel === 'confirmation') answerConfirmation(parts, false, frame)
  spendEscapeRung(parts, escapeLevel, frame)
  return { context, escapeLevel, translated, isChoiceMoved, screenEvent }
}

/** @purity non-pure */
function followPressDrop(parts: FrameLoopParts, input: HumanInput, frame: FrameValues, translation: TranslationOutcome): ReturnType<typeof diagnosisRowAskedOf> {
  const { context, escapeLevel, screenEvent } = translation
  const isDragInterrupted =
    escapeLevel === 'gesture' || (input.kind === 'pointer' && input.phase === 'lost')
  parts.windows.followGrab(parts.readSession(), input, context.pressed)
  if (hasEndedGesture(input) || escapeLevel === 'gesture') endPointerPress(parts, isDragInterrupted, frame)
  if (screenEvent !== null && SENT_AFTER_PRESS_DROPS.has(screenEvent.type)) parts.sendToSession(screenEvent, frame)
  const diagnosisRow = diagnosisRowAskedOf(input, context)
  if (diagnosisRow !== null) showDiagnosisRow(parts, diagnosisRow)
  parts.delayDiagnosis.dropDiagnosedTaskWithOperatedMarker(markerOperatedTaskUidOf(input, context))
  if (escapeLevel === 'gesture') parts.endEntryRepeat()
  jumpToSearchHit(parts, searchJumpOnRelease(input, context.pressed, parts.underPointer.part()), frame, reportBeforeJumpOf(parts))
  return diagnosisRow
}

/** @purity non-pure */
function answerSettledRelease(parts: FrameLoopParts, input: HumanInput, context: InputContext, frame: FrameValues): boolean {
  const settledEntry = entrySettledOnRelease(input, context)
  const settledFormat = formatSettledOnRelease(input, context)
  const settledAnswer = answerSettledOnRelease(input, context)
  return (
    (settledEntry !== null &&
      parts.answerSettledEntry(settledEntry, surfaceSettledOnRelease(input, context), frame, filterColumnOf(input, context), filterListedOf(input, context))) ||
    (settledFormat !== null && answerSettledFormat(parts, settledFormat)) ||
    // Trap: U-60 is offered the answer before answerConfirmation; it answers false unless standing.
    (settledAnswer !== null &&
      answerWatermarkUnlock(parts, settledAnswer === CONFIRMATION_PROCEED_ANSWER)) ||
    (settledAnswer !== null &&
      answerRelayDialog(parts, settledAnswer === CONFIRMATION_PROCEED_ANSWER)) ||
    (settledAnswer !== null &&
      answerLimitations(parts, settledAnswer === CONFIRMATION_PROCEED_ANSWER, frame)) ||
    (settledAnswer !== null &&
      answerConfirmation(parts, settledAnswer === CONFIRMATION_PROCEED_ANSWER, frame))
  )
}

/** @purity non-pure */
function carryOutActionUnlessSpent(parts: FrameLoopParts, input: HumanInput, frame: FrameValues, translated: TranslationOutcome['translated'], isSpent: boolean, hasSettledFieldEntry: boolean): boolean {
  if (!isSpent) parts.carryOutAction(actionWithJumpViews(translated, parts.shownTasks.jumpViewWrites), frame, hasSettledFieldEntry)
  if (!isSpent && translated.displayScaleShown !== undefined) {
    parts.showDisplayScaleMessage(translated.displayScaleShown)
  }
  const verticalZoomEnd = isSpent ? undefined : translated.verticalZoomEndShown
  if (verticalZoomEnd !== undefined) parts.showVerticalZoomEndMessage(verticalZoomEnd)
  parts.pointerPress.follow(input, !isSpent && translated.action !== null)
  return verticalZoomEnd !== undefined
}

/** @purity non-pure */
function followPointerAfterInput(parts: FrameLoopParts, input: HumanInput, frame: FrameValues, context: InputContext): void {
  const { underPointer, pointerPress } = parts
  const pointerAt = underPointer.pointerAt()
  if (pointerAt !== null) {
    const answers = answersAtPointerOf(parts, frame, pointerAt.x, pointerAt.y, underPointer.part())
    underPointer.holdAnswers(answers, frame, pointerAt)
    const heldPress = pointerPress.pressed()
    parts.showPointerShape?.(
      windowGrabPointerOf(heldPress === null ? underPointer.part() : heldPress.on) ?? parts.pointerShapeAt(frame, pointerAt.x, pointerAt.y, underPointer.part(), underPointer.grab()),
    )
  }
  if (input.kind === 'pointer') noteHintTarget(parts, frame)
  pointerPress.holdPreview(parts, pointerAt, context, frame)
}

/** @purity pure */
function hasInputActed(translation: TranslationOutcome, outcome: InputOutcome): boolean {
  const { escapeLevel, translated, isChoiceMoved, screenEvent } = translation
  return (
    outcome.isSpent || outcome.hasSettledFieldEntry || isChoiceMoved || escapeLevel !== null || translated.action !== null ||
    translated.displayScaleShown !== undefined || outcome.isVerticalZoomEndShown || screenEvent !== null || outcome.diagnosisRow !== null
  )
}

/** @purity non-pure */
function askFrameIfOwed(parts: FrameLoopParts, input: HumanInput, before: ReadingsBeforeInput, translation: TranslationOutcome, outcome: InputOutcome): void {
  const { context, escapeLevel, translated, isChoiceMoved } = translation
  const { underPointer } = parts
  const isKeyActed = hasInputActed(translation, outcome)
  // Why: a wheel at a vertical-axis end changes nothing owesFrame reads, yet its message is new (ZE-5).
  const owesAFrame =
    owesFrame(parts, input, context, before.session, before.part, before.grab, before.notifications, isKeyActed) ||
    outcome.isVerticalZoomEndShown
  recordLine(
    parts, parts.interactionRecorder, 'done',
    `on=${underPointer.part()?.entry ?? '-'} grab=${underPointer.grab()?.grab ?? '-'} ` +
      `esc=${escapeLevel ?? '-'} act=${translated.action?.kind ?? '-'} ` +
      `assigned=${translated.isBrowserDefaultStopped} spentByShell=${outcome.isSpent} ` +
      `doc=${parts.readHeld().document === context.document ? 'same' : 'changed'} ` +
      `sel=${isChoiceMoved ? 'changed' : 'same'} ` +
      `frame=${owesAFrame}`,
  )
  if (owesAFrame) parts.ask()
}

// Spec: IMPS-2080, MK-2, MK-3, MK-4
// Why: a turn with Ctrl, Shift or Alt alone zooms (T-023); with no press, at a place the wheel acts, it is held.
/** @purity pure */
function isZoomNotchTurn(input: HumanInput): input is WheelNotch {
  if (input.kind !== 'wheel') return false
  return isCombo(input.modifiers, true, false, false) || isCombo(input.modifiers, false, true, false) || isCombo(input.modifiers, false, false, true)
}

/** @purity non-pure */
export function zoomNotchHoldOf() {
  let held: readonly WheelNotch[] = []
  return {
    /** @purity non-pure */
    hold(notch: WheelNotch): void {
      held = [...held, notch]
    },
    /** @purity semi-pure-mutable */
    isHolding: (): boolean => held.length > 0,
    /** @purity non-pure */
    take(): readonly WheelNotch[] {
      const taken = held
      held = []
      return taken
    },
  }
}

// Spec: IMPS-2080, CS-3, OP-10, FT-2
// Why: one write for every notch held, in arrival order; the frame start lays out with the layout it answers.
/** @purity non-pure */
export function applyHeldZoomNotches(parts: FrameLoopParts, frame: FrameValues): LentDocumentLayout | null {
  const notches = parts.zoomNotches?.take() ?? []
  const last = notches[notches.length - 1]
  if (last === undefined) return null
  const answer = wheelZoomNotchesAnswer(notches, parts.collectInputContext(frame))
  carryOutActionUnlessSpent(parts, last, frame, answer.translated, false, false)
  return answer.laid
}

/** @purity semi-pure-mutable */
export function isUnpressedMove(parts: Pick<FrameLoopParts, 'pointerPress'>, input: HumanInput): boolean {
  return input.kind === 'pointer' && input.phase === 'move' && parts.pointerPress.pressed() === null
}

// Spec: IMPS-2080
// Why: an unpressed move reads the drawn picture only (FR-104); every other input reads the zoom or the place.
/** @purity non-pure */
function applyHeldZoomNotchesBefore(parts: FrameLoopParts, input: HumanInput, frame: FrameValues): boolean {
  if (parts.zoomNotches === undefined || isUnpressedMove(parts, input)) return false
  // Why: a wheel left to the host (a tool window, the Properties Panel) is never held; it zooms nothing (SV-15, IMPS-1516).
  const isHeld = isZoomNotchTurn(input) && parts.pointerPress.pressed() === null && !isLeftToTheHost(input, parts.screen?.surface)
  if (isHeld && isWheelBrowserDefaultStopped(input, parts.collectInputContext(frame))) {
    parts.zoomNotches.hold(input)
    parts.ask()
    recordLine(parts, parts.interactionRecorder, 'done', 'spent=zoomNotchHeld frame=yes')
    return true
  }
  applyHeldZoomNotches(parts, frame)
  return false
}

// Spec: IMPS-2370, SK-19, NT-8
// Why: the browser then clicks the button, and the press arrives as the pointer input of that click.
/** @purity pure */
function isKeyLeftToTabbedButton(input: HumanInput, session: ScreenSession, isNotificationStanding: boolean): boolean {
  if (input.kind !== 'key' || input.isOnTabbedButton !== true) return false
  return input.key !== KEY.enter || (!isNotificationStanding && !isEditingFieldIn(session))
}

/** @purity non-pure */
export function receiveInput(parts: FrameLoopParts, input: HumanInput): void {
  const frame = receiveArrival(parts, input)
  if (frame === null || applyHeldZoomNotchesBefore(parts, input, frame)) return
  const notificationsBefore = parts.readSession().notifications
  const isNotificationStandingOnArrival = spendNotificationRungFirst(parts, input, frame)
  const hasSettledFieldEntry = spendFieldCommit(parts, frame)
  if (isKeyLeftToTabbedButton(input, parts.readSession(), isNotificationStandingOnArrival)) {
    if (hasSettledFieldEntry) parts.ask()
    recordLine(parts, parts.interactionRecorder, 'done', `spent=tabbedButton frame=${hasSettledFieldEntry}`)
    return
  }
  if (leaveWheelToHost(parts, input) || spendParentTaskChoice(parts, input, frame)) return
  const partBefore = parts.underPointer.part()
  const grabBefore = parts.underPointer.grab()
  if (spendPointerArrival(parts, input, frame) || spendReleaseOfUnanswerableAsking(parts, input, frame) || spendConfirmationKey(parts, input, frame)) return
  const sessionBefore = parts.readSession()
  const translation = sendInputEvents(parts, input, frame, isNotificationStandingOnArrival)
  const diagnosisRow = followPressDrop(parts, input, frame, translation)
  const isSpent = answerSettledRelease(parts, input, translation.context, frame)
  const isVerticalZoomEndShown = carryOutActionUnlessSpent(parts, input, frame, translation.translated, isSpent, hasSettledFieldEntry)
  if (translation.isChoiceMoved) parts.followChoiceOnPanel(frame)
  followPointerAfterInput(parts, input, frame, translation.context)
  const before = { notifications: notificationsBefore, session: sessionBefore, part: partBefore, grab: grabBefore }
  askFrameIfOwed(parts, input, before, translation, { isSpent, hasSettledFieldEntry, isVerticalZoomEndShown, diagnosisRow })
}

/** @purity non-pure */
export function isBrowserDefaultStopped(parts: FrameLoopParts, input: HumanInput): boolean {
  const frame = parts.readValues()
  if (frame === null) return false
  if (input.kind === 'key' && input.isOnTabbedButton === true) {
    // Trap: the Tab that left a field ended its edit unread; read late, the first Enter is spent on no one.
    drainFieldEditPhaseChanges(parts, frame)
    return !isKeyLeftToTabbedButton(input, parts.readSession(), standingNotificationsIn(parts.readSession()).length > 0)
  }
  const context = parts.collectInputContext(frame)
  // Trap: answers first the presses receiveInput spends before commandFromInput sees them;
  // otherwise an Esc spent there also leaves full screen (IN-4a, FR-071).
  const level = escapeLevelNow(parts, input, context)
  if (level === 'confirmation' || level === 'propertiesPanel' || level === 'tooltip' || level === 'cellTooltip') return true
  if (parts.parentTasks.isChoiceStanding() && input.kind === 'key') return true
  if (confirmationKeyIn(parts.readSession(), input) !== null) return true
  if (isFloatingFieldPress(input, parts.screen?.surface)) return false
  if (isWindowOrDividerGrabPress(input, parts.screen?.surface)) return true
  if (isLeftToTheHost(input, parts.screen?.surface)) return false
  if (startsNoTextSelection(parts, input, frame)) return true
  // Spec: IMPS-2079
  return input.kind === 'wheel' ? isWheelBrowserDefaultStopped(input, context) : commandFromInput(input, context).isBrowserDefaultStopped
}
