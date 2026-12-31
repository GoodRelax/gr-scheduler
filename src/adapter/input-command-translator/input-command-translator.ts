// File: InputCommandTranslator: public entry of this folder.
// @unit      UF-30   (docs/spec/05-07-design.md, table T-075)
// @component InputCommandTranslator, layer Adapter (table T-062)
// @purity    pure
// @publishes table T-064 row PI-18
// The marked region at the bottom is generated from docs/spec/_source/settings.json and
// docs/spec/_assets/tbl-glossary.md (table T-109): do not edit by hand, rebuild with `npm run gen`.

import type { Document } from '../../entity/document-model/document/document'
import type {
  DualCursorSide,
  RememberedActual,
  WindowName,
} from '../../entity/document-model/screen-state/screen-state'
import {
  workingCalendarOf,
  plannedInstantsOf,
  MINUTES_PER_CALENDAR_DAY,
  textOfInstant,
  dayFromSerial as dayFromCalendarSerial,
  planDaysOf,
  shownDayOf,
  progressStatus,
  projectOf,
  daySerialOf,
  taskByUid,
  taskGroupDepthOf,
  taskGroupRankById,
  type CalendarDay,
  type ScheduleData,
  type Task,
  type TaskGroup,
  type TaskStyle,
} from '../../entity/document-model/schedule/schedule'
import { isSelected, type Selection } from '../../entity/document-model/selection/selection'
import { type GrabArea, type Hit } from '../../entity/layout-engine/item-hit-area/item-hit-area'
import type { DrawnGeometry } from '../../entity/layout-engine/schedule-geometry/schedule-geometry'
import {
  snapMinutesOf,
  taskGroupPlacesAtZoomY,
  zoomYAtRectangleLabelFont,
  type TaskGroupPlacement,
  type LayoutInView,
} from '../../entity/layout-engine/schedule-layout/schedule-layout'
import {
  regionAtPointer,
  type ScreenRect,
  type ScreenRegions,
} from '../../entity/layout-engine/screen-regions/screen-regions'
import { type DocumentSettings } from '../../entity/document-model/document-settings/document-settings'
import {
  taskGroupTitleFontPxOf,
  type HorizontalScrollExtent,
  type ScreenPart,
  type VerticalScrollExtent,
} from '../screen-renderer/screen-renderer'
import { settingsOf, type DocumentCommand } from '../../use-case/edit-document/edit-document'
import {
  armedOf,
  type CreatedSubject,
  type ScreenValues,
} from '../../use-case/advance-screen-session/advance-screen-session'

export { escapeContextOf } from './shortcut-keys'
import type {
  HumanInput,
  InputModifiers,
  PointerInput,
} from './input-source'
import { commandFromArmed } from './armed-placement'
import { copyDragWrite } from './item-grab'
import { taskGroupGrabWheel } from './task-group-grab'
import { commandFromKey, isViewScaleKey } from './shortcut-keys'
import { commandFromWheel, isWheelBrowserDefaultStopped } from './wheel-input'

export type {
  HumanInput,
  InputModifiers,
  InputSource,
  InputWatcher,
  KeyInput,
  PointerButton,
  PointerInput,
  PointerPhase,
  WheelInput,
} from './input-source'
import { dayAtX, type ScrollAnchor } from './scroll-anchors'
import { commandFromEntry, isTypedIntoSearchWord, VIEW_SCALE_ENTRIES } from './icon-entry-commands'
import {
  commandFromItemPress,
  commandFromPointer,
  panOnRelease,
  pointerDownAssignment,
  pointerMoveAssignment,
} from './pointer-commands'
export { isScrollPositionInForce, isSwallowedSecondPress } from './pointer-commands'
export {
  type Armed,
  armedByEntry,
  changeQuestionRaisedBy,
  ENTRY,
  guideCursorModeOfEntry,
  isTypedIntoSearchWord,
  NOTIFICATION_REASON_OF_SPENT_ENTRANCE,
} from './icon-entry-commands'
export {
  commentAnchorAt,
  dayAnchorAt,
  dayAtX,
  dayTextOf,
  grabScrollTopOf,
  heldScrollAnchorOf,
  isElementVisible,
  panTo,
  type PlacedCommentAnchor,
  pointerDaySerial,
  type ScrollAnchor,
  scrollAreaTopOf,
  scrolledAnchor,
  scrollingTaskGroupsOf,
  type ScrollPosition,
  scrollPositionOf,
  scrollPositionWrite,
  settingOr,
  taskGroupAtY,
} from './scroll-anchors'
export { commandFromFieldCommit } from './field-commit'
export { isScrollbarThumbPress } from './frame-drags'
export { diagnosisRowAskedOf, isPointerRelease, markerOperatedTaskUidOf, screenEventFromFieldCommit, screenEventFromInput } from './screen-state-input'
export { selectionFromInput } from './selection-input'
export { agentVerticalZoomWrites, fitWrites, settingsAtDepth, taskGroupBandCeilingOf, wheelZoomNotchesAnswer, zoomEntranceEndsOf } from './zoom-and-fit'
export {
  firstRowIdOf,
  fitDepthOf,
  placedSettingsOf,
  scrollPlaceOf,
  storedNamesAPlace,
  viewPlaceOf,
  viewSettings,
  withDepthUnderStored,
  withShownDepth,
  writtenDocumentOf,
  zoomStepAndBounds,
} from './view-place-choice'
export type { ScrollPlace, ViewPlace, ViewSettings } from './view-place-choice'
export type { AgentVerticalZoomCommand } from './zoom-and-fit'

export type PressRow = 'PTD-7' | 'PTD-1' | 'PTD-2' | 'PTD-3' | 'PTD-4' | 'PTD-4a' | 'PTD-5'

export type ScrollbarAxis = NonNullable<ScreenPart['scrollbarAxis']>

export interface TaskGroupGrabPlacement {
  readonly parentId: string | null
  readonly order: number
  readonly isIntoFoldedParent: boolean
  readonly depth: number
  readonly gapY: number
  readonly lineIndentPx: number
  readonly isPastDepthCap: boolean
}

export type TaskGroupGrabScroll = Pick<ScrollAnchor, 'scrollTaskGroupId' | 'scrollTaskGroupFraction'>

export interface PointerPress {
  readonly at: PointerInput
  // Trap: pick the hit's reading by at.clickCount; a plain reading on a second click misses MK-13.
  readonly hit: Hit | null
  readonly on: ScreenPart | null
  readonly pressRow: PressRow
  // Why: the first press can move the marker away, so a later press's own hit does not tell the run began on it (IMPS-2340);
  // such a press is held as an item press on nothing, so no pull, marquee or pan is drawn.
  readonly isInRunBegunOnMarker?: boolean
  readonly followedTo?: { readonly x: number; readonly y: number }
  // Trap: never default an absent carry to true; a still click would stop choosing the task group.
  readonly isTaskGroupGrabCarried?: boolean
  // Trap: the width DRAWN when the press began, taken then: the context's regions follow the held
  // picture, so reading them at release counts the travel twice.
  readonly propertiesPanelWidthPxAtPress?: number
  // Trap: the task groups DRAWN when the press began: a held copy drag draws its copies stacked into the source task groups,
  // so task groups read at release are taller and a release one task group down lands in the source task group.
  readonly layoutRowsAtPress?: LayoutInView['taskGroups']
  // Trap: the whole the horizontal bar measures against, taken at the press: measured again during the
  // drag, a view past the content's edge shrinks it and the grip falls behind the pointer.
  readonly horizontalScrollExtentAtPress?: HorizontalScrollExtent
  // Trap: the vertical twin, for the same reason: the last task group scrolled to the top runs past the content.
  readonly verticalScrollExtentAtPress?: VerticalScrollExtent
  // Why: a press on the Scroll Track outside the thumb pages one screen toward the press when let go unmoved (IMPS-2124).
  readonly scrollTrackSideAtPress?: 'beforeThumb' | 'afterThumb'
  // Trap: the picture DRAWN when the press began; the context's geometry follows the held picture (PE-8, DFC-2980).
  readonly geometryAtPress?: DrawnGeometry
}

export interface InputContext {
  readonly document: Document
  readonly layout: LayoutInView
  readonly geometry: DrawnGeometry
  readonly regions: ScreenRegions
  readonly screen: ScreenValues
  readonly selection: Selection
  readonly chosenTaskGroups?: readonly string[]
  readonly chosenResources?: readonly number[]
  readonly zoomStep: number
  readonly zoomMin: number
  readonly zoomMax: number
  readonly isPictureAtStoredZoom?: boolean
  readonly shownDepth?: number
  readonly taskGroupControlsHeightPx?: number
  // Trap: the caller's remembered taskGroupBandCeilingOf(context, upTo, enough) at drawnZoomX, asked again
  // once upTo grows past what it holds; absent, every notch walks T-253 again (DFC-610).
  readonly taskGroupBandCeiling?: (drawnZoomX: number, upTo: number, enough?: number) => number
  // Trap: on a down this must already be that press; left null, every drawn entry reads unassigned.
  readonly pressed: PointerPress | null
  readonly isTextEntryUnsettled: boolean
  // Trap: kept apart from isTextEntryUnsettled, which AG-9 and WS-2 read; this state is not AG-9's.
  readonly isTextFieldFocusWanted?: boolean
  // Why: judged by where the keys go, never counted as AG-9's state (IN-5a).
  readonly isSearchWordFocused?: boolean
  readonly isTextEntryFocused?: boolean
  readonly focusedWindow?: WindowName | null
  readonly isFocusInPropertiesPanel?: boolean
  readonly delayDiagnosisReport?: {
    readonly shown: 'normal' | 'minimized' | 'maximized'
    readonly isInFront: boolean
    readonly markedRowTaskUid?: number | null
  } | null
  readonly diagnosisMarkedTaskUids?: ReadonlySet<number>
  readonly resourceList?: { readonly shown: 'normal' | 'minimized' | 'maximized'; readonly isInFront: boolean } | null
  readonly holidaySettings?: { readonly shown: 'normal' | 'minimized' | 'maximized'; readonly isInFront: boolean } | null
  // Why: the resources the Resource List lists after its word and filters; absent, every resource of the document.
  readonly listedResourceUids?: readonly number[]
  readonly isSurfaceStanding: boolean
  readonly dualCursorFollowing: DualCursorSide | null
  readonly today: string
  // Why: the wall clock of the reader's machine to the minute, for a status date set at a unit finer than a day (IMPS-515).
  readonly localNow: string
  readonly newTaskGroupId: string
  readonly newCommentBoxId: string
  readonly newHighlightBoxId: string
  readonly isPropertiesPanelShowing?: boolean
  readonly isNotificationStanding?: boolean
  readonly onScreenTaskGroupIds?: readonly string[]
  readonly onScreenTaskGroupBoxes?: readonly { readonly taskGroupId: string; readonly box: ScreenRect }[]
}

// Why: the one place in the translator that knows where the schedule sits in the document (RVF-44).
/** @purity pure */
export function scheduleDataOf(context: Pick<InputContext, 'document'>): ScheduleData {
  return context.document.scheduleData
}

export type InPlaceTarget =
  | { readonly kind: 'documentTitle' }
  | { readonly kind: 'taskName'; readonly uid: number }
  | { readonly kind: 'assignee'; readonly uid: number }
  | { readonly kind: 'taskGroupName'; readonly taskGroupId: string }
  | { readonly kind: 'commentBoxText'; readonly id: string }
  | { readonly kind: 'highlightBoxStroke'; readonly id: string }

export type SpentEntranceSituation =
  | 'noFoldedTaskGroupBelow'
  | 'noUnfoldedTaskGroupBelow'
  | 'taskGroupIsOpenWithNoHiddenChild'
  | 'noFoldedTaskGroupAtAll'
  | 'noUnfoldedTaskGroupAtAll'
  | 'onlyOneOfPlanAndActualShown'
  | 'noTaskChosenToAlignWith'
  | 'noTaskGroupToPutTheAnnotationOn'
  | 'taskGroupIsAtTheDeepestLevel'
  | 'barShapeReleasedWithoutADrag'
  | 'milestoneCannotBeAParent'
  | 'derivedParentCannotBePicked'
  | 'childInBatchWouldFormALoop'

export type InputAction =
  | {
      readonly kind: 'changeDocument'
      readonly writes: readonly (readonly DocumentCommand[])[]
      readonly created?: CreatedSubject
      readonly question?: 'QN-10' | 'QN-16'
      // Why: the copies a PTD-7 drag makes, picked once the bundle lands (CY-8).
      readonly picked?: Selection
    }
  | { readonly kind: 'undoEdit' }
  | { readonly kind: 'redoEdit' }
  | { readonly kind: 'copySelection' }
  | { readonly kind: 'pasteClipboard' }
  // Why: absent is the ordinary open (OP-2); 'baseline' is the same chooser opened for an overlay (OP-15).
  | { readonly kind: 'openDocumentFile'; readonly openRoute?: 'baseline' }
  | { readonly kind: 'saveDocumentFile' }
  | { readonly kind: 'reopenDocumentFile' }
  | { readonly kind: 'startNewDocument' }
  | { readonly kind: 'copyPictureToClipboard' }
  | { readonly kind: 'settleTextEntry' }
  | { readonly kind: 'dismissStandingNotification' }
  | {
      readonly kind: 'tellEntryHasNothingToDo'
      readonly situation: SpentEntranceSituation | null
    }
  | { readonly kind: 'editInPlace'; readonly target: InPlaceTarget }
  | {
      readonly kind: 'moveCommandPalette'
      readonly by: { readonly dx: number; readonly dy: number }
    }
  | {
      readonly kind: 'followTaskGroupGrab'
      readonly taskGroupId: string
      readonly placement: TaskGroupGrabPlacement | null
      readonly scrollSpeed: number
    }
  | { readonly kind: 'scrollTaskGroupGrab'; readonly to: TaskGroupGrabScroll }
  | {
      readonly kind: 'chooseTaskGroup'
      readonly taskGroupId: string
      readonly isExtending: boolean
    }
  | { readonly kind: 'chooseResources'; readonly uids: readonly number[] }
  | { readonly kind: 'toggleChosenResource'; readonly uid: number }
  | { readonly kind: 'toggleDocumentSettingsProperties' }
  | { readonly kind: 'toggleAgentApi' }
  | { readonly kind: 'copyImageToJsonPrompt' }

export interface TranslatedInput {
  readonly action: InputAction | null
  readonly isBrowserDefaultStopped: boolean
  // Trap: present on every press of IC-104 / IC-105 / SK-22 / SK-23; end is set whenever the
  // step after the press is an end one, on the press that arrives there as well.
  readonly displayScaleShown?: { readonly end: 'max' | 'min' | null }
  // Trap: present only on a vertical-axis input that wrote no zoom at an end; zoomY is the one drawn.
  // At the shrinking end (ZE-2) the action may still end temporarilyExpanded (FR-031).
  readonly verticalZoomEndShown?: { readonly end: 'max' | 'min'; readonly zoomY: number }
  // Trap: present on every still single release on GA-24, even when the send writes nothing.
  readonly landingMarked?: {
    readonly predecessorUid: number
    readonly successorUid: number
    readonly landedTaskUid: number
  }
}

export const UNASSIGNED: TranslatedInput = { action: null, isBrowserDefaultStopped: false }

export const CONSUMED_ELSEWHERE: TranslatedInput = { action: null, isBrowserDefaultStopped: true }

export const DOCUMENT_TITLE_PART = 'Project Title'

export type GrabTaskGroup = GrabArea

// Trap: the one place the hit's row is read as a T-266 row; widening it anywhere else would
// let a retired T-023d row through a branch that reads it as a grab margin of the new table.
/** @purity pure */
export function grabTaskGroupOf(hit: Hit): GrabTaskGroup {
  return hit.grab as GrabTaskGroup
}

/** @purity pure */
export function acted(action: InputAction): TranslatedInput {
  return { action, isBrowserDefaultStopped: true }
}

/** @purity pure */
export function changed(commands: readonly DocumentCommand[]): TranslatedInput {
  return commands.length === 0
    ? CONSUMED_ELSEWHERE
    : acted({ kind: 'changeDocument', writes: [commands] })
}

/** @purity pure */
export function changedAndCreated(
  writes: readonly (readonly DocumentCommand[])[],
  created: CreatedSubject,
): TranslatedInput {
  const owed = writes.filter((one) => one.length > 0)
  return owed.length === 0
    ? CONSUMED_ELSEWHERE
    : acted({ kind: 'changeDocument', writes: owed, created })
}

// Spec: IMPS-1112
/** @purity pure */
export function nothingToDo(situation: SpentEntranceSituation | null): TranslatedInput {
  return acted({ kind: 'tellEntryHasNothingToDo', situation })
}

/** @purity pure */
export function foldsOrNothing(
  commands: readonly DocumentCommand[],
  situation: SpentEntranceSituation | null,
): TranslatedInput {
  return commands.length === 0 ? nothingToDo(situation) : changed(commands)
}

/** @purity pure */
export function changedInOrder(writes: readonly (readonly DocumentCommand[])[]): TranslatedInput {
  const owed = writes.filter((one) => one.length > 0)
  return owed.length === 0 ? CONSUMED_ELSEWHERE : acted({ kind: 'changeDocument', writes: owed })
}

/** @purity pure */
export function browserKept(answer: TranslatedInput): TranslatedInput {
  return { action: answer.action, isBrowserDefaultStopped: false }
}

/** @purity pure */
function isCtrlHeld(modifiers: InputModifiers): boolean {
  return modifiers.isCtrlPressed || modifiers.isMetaPressed
}

/** @purity pure */
export function isCombo(
  modifiers: InputModifiers,
  isCtrlWanted: boolean,
  isShiftWanted: boolean,
  isAltWanted: boolean,
): boolean {
  return isCtrlHeld(modifiers) === isCtrlWanted && modifiers.isShiftPressed === isShiftWanted && modifiers.isAltPressed === isAltWanted
}

/** @purity pure */
export function isAssignedPointerCombo(modifiers: InputModifiers): boolean {
  return (
    isCombo(modifiers, false, false, false) ||
    isCombo(modifiers, true, false, false) ||
    isCombo(modifiers, false, true, false) ||
    isCombo(modifiers, true, true, false)
  )
}

/** @purity pure */
function isCtrlDragCombo(modifiers: InputModifiers): boolean {
  return isCombo(modifiers, true, false, false) || isCombo(modifiers, true, true, false)
}

// Spec: FR-103, T-378
/** @purity pure */
export function snapMinutesOfView(context: InputContext): number {
  return snapMinutesOf(context.layout.pxPerDay, settingsOf(context.document))
}

// Spec: MK-16, CY-5, CY-11, T-270, IMPS-1653, IMPS-1655
/** @purity pure */
export function isDateKeepingDrag(press: Pick<PointerPress, 'at'>): boolean {
  return press.at.modifiers.isShiftPressed && !press.at.modifiers.isAltPressed
}

/** @purity pure */
export function gestureModifiers(input: PointerInput, context: InputContext): InputModifiers {
  const press = context.pressed
  return input.phase === 'down' || press === null ? input.modifiers : press.at.modifiers
}

export const KEY = {
  enter: 'Enter',
  escape: 'Esc',
  del: 'Delete',
  backspace: 'Backspace',
  f1: 'F1',
  f2: 'F2',
  f11: 'F11',
  a: 'A',
  c: 'C',
  d: 'D',
  e: 'E',
  f: 'F',
  n: 'N',
  o: 'O',
  p: 'P',
  r: 'R',
  s: 'S',
  v: 'V',
  y: 'Y',
  z: 'Z',
  plus: '+',
  minus: '-',
  zero: '0',
  control: 'Control',
  shift: 'Shift',
  alt: 'Alt',
  meta: 'Meta',
} as const

/** @purity pure */
export function isSingleCharacterKey(key: string): boolean {
  return key.length === 1
}

/** @purity pure */
export function serialOfDay(day: CalendarDay): number {
  return daySerialOf(day)
}

/** @purity pure */
export function dayFromSerial(value: number): CalendarDay {
  return dayFromCalendarSerial(value)
}

/** @purity pure */
export function dayShifted(day: CalendarDay, days: number): CalendarDay {
  return dayFromSerial(serialOfDay(day) + days)
}

// Spec: IMPS-839, IMPS-1657, TC-5
/** @purity pure */
export function hasDraggedPastThreshold(press: PointerPress, at: { readonly x: number; readonly y: number }): boolean {
  const threshold = NOT_STORED_TASK_GROUP_GRAB_SIZES['S-208']
  return Math.abs(at.x - press.at.x) > threshold || Math.abs(at.y - press.at.y) > threshold
}

/** @purity pure */
export function isParentPickingCtrlClick(
  press: PointerPress,
  release: { readonly x: number; readonly y: number },
  context: Pick<InputContext, 'screen'>,
): boolean {
  if (press.at.button !== 'left' || !isCombo(press.at.modifiers, true, false, false)) return false
  if (press.hit === null || hasDraggedPastThreshold(press, release)) return false
  const kind = press.hit.item.kind
  return kind === 'parentTaskLink' || (kind === 'task' && armedOf(context.screen.currentArmModeState)?.kind === 'parentTaskArmed')
}

export { isWheelBrowserDefaultStopped, settingsOf }

// Spec: PV-4, PV-5
/** @purity pure */
export function rememberedActualIn(context: InputContext, taskUid: number): RememberedActual | null {
  return context.screen.rememberedActuals[taskUid] ?? null
}

/** @purity pure */
export function isOnTaskGroupLanes(context: InputContext, x: number, y: number): boolean {
  return regionAtPointer(context.regions, x, y) === 'taskGroupLanes'
}

// Spec: IMPS-1491
/** @purity pure */
export function isPressedOnTaskGroupLanes(context: InputContext, press: Pick<PointerPress, 'at'>): boolean {
  return isOnTaskGroupLanes(context, press.at.x, press.at.y)
}

const COPY_DRAG_GRABS: readonly string[] = ['GA-9', 'GA-14', 'GA-15']

// Spec: CY-1, CY-2, MK-15
/** @purity pure */
function isCopyDragPress(
  press: Pick<PointerPress, 'at' | 'hit'>,
  context: Pick<InputContext, 'dualCursorFollowing' | 'selection'>,
): boolean {
  const { at, hit } = press
  if (at.button !== 'left' || !isCtrlDragCombo(at.modifiers)) return false
  if (context.dualCursorFollowing !== null || hit === null || hit.item.kind !== 'task') return false
  return COPY_DRAG_GRABS.includes(hit.grab) && isSelected(context.selection, { kind: 'task', uid: hit.item.taskUid })
}

// Spec: T-023a, AR-1, AR-2, AR-3, AR-6, IMPS-1489, IMPS-1490, MK-6, MK-7, MK-8, PTD-4a, DC-5, IMPS-860
/** @purity pure */
export function pressedRowOf(
  press: Pick<PointerPress, 'at' | 'hit'>,
  context: Pick<InputContext, 'screen' | 'dualCursorFollowing' | 'selection'>,
): PressRow {
  const modifiers = press.at.modifiers
  if (press.at.button === 'middle') return 'PTD-1'
  if (isCopyDragPress(press, context)) return 'PTD-7'
  if (press.at.button === 'left' && isCtrlDragCombo(modifiers)) return 'PTD-1'
  if (context.dualCursorFollowing !== null) return 'PTD-2'
  if (press.hit !== null) return 'PTD-3'
  const armed = armedOf(context.screen.currentArmModeState)
  if (armed?.kind === 'dependencyArmed') return 'PTD-4a'
  if (armed?.kind === 'parentTaskArmed') return 'PTD-5'
  if (armed !== null) return 'PTD-4'
  return 'PTD-5'
}

export type TaskShapeKind = NonNullable<TaskStyle['taskShape']>
export type TaskMilestoneGlyph = NonNullable<TaskStyle['milestoneShape']>

const TASK_SHAPE_KINDS: Readonly<Record<TaskShapeKind, true>> = {
  rectangle: true,
  chevron: true,
  arrow: true,
  dumbbell: true,
}

// Spec: TC-4
/** @purity pure */
export function taskShapeKindOf(name: string): TaskShapeKind | null {
  return Object.prototype.hasOwnProperty.call(TASK_SHAPE_KINDS, name)
    ? (name as TaskShapeKind)
    : null
}

const TASK_MILESTONE_GLYPHS: Readonly<Record<TaskMilestoneGlyph, true>> = {
  circle: true,
  hexagon: true,
  pentagon: true,
  diamond: true,
  square: true,
  star: true,
  triangleUp: true,
  triangleDown: true,
  file: true,
  box: true,
  floppyDisk: true,
  cylinder: true,
  meetingPeople: true,
  smilingFace: true,
  beerMug: true,
}

/** @purity pure */
export function milestoneGlyphOf(name: string): TaskMilestoneGlyph | null {
  return Object.prototype.hasOwnProperty.call(TASK_MILESTONE_GLYPHS, name)
    ? (name as TaskMilestoneGlyph)
    : null
}

export const FIELD_CTRL_KEYS: ReadonlySet<string> = new Set([KEY.c, KEY.v, KEY.a])

// Spec: SV-5, NT-8
// Why: one reading of "Enter with no modifier" for the translator and the shell's notification rung.
/** @purity pure */
export function isPlainEnterKey(input: HumanInput): boolean {
  return input.kind === 'key' && input.key === KEY.enter && isCombo(input.modifiers, false, false, false)
}

// Spec: SV-5
/** @purity pure */
function isEnterInSearchWindow(input: HumanInput, context: InputContext): boolean {
  return context.focusedWindow === 'searchWindow' && isPlainEnterKey(input)
}

// Spec: PI-18, T-023, T-036
/** @purity pure */
export function commandFromInput(input: HumanInput, context: InputContext): TranslatedInput {
  if (isTypedIntoSearchWord(input, context) || isEnterInSearchWindow(input, context)) return UNASSIGNED
  switch (input.kind) {
    case 'key':
      return commandFromKey(input, context)
    case 'wheel':
      return taskGroupGrabWheel(input, context) ?? commandFromWheel(input, context)
    case 'pointer':
      return commandFromPointer(input, context)
  }
}

// Spec: T-019, T-019a
// Trap: write back the task group the Task already stands at; choosing one lets an end drag finish it.
/** @purity pure */
export function placementAt(task: Task): PlacedPlanActual | null {
  const actualStart = task.actualStart
  if (actualStart === undefined) return null
  switch (progressStatus(task)) {
    case 'notStarted':
      return null
    case 'inProgress':
      return task.actualStop === undefined ? null : { progressStatus: 'inProgress', actualStart, actualStop: task.actualStop }
    case 'suspendedWithResumeDate':
      return task.actualStop === undefined || task.plannedResume === undefined
        ? null
        : { progressStatus: 'suspendedWithResumeDate', actualStart, actualStop: task.actualStop, plannedResume: task.plannedResume }
    case 'suspendedWithoutResumeDate':
      return task.actualStop === undefined
        ? null
        : { progressStatus: 'suspendedWithoutResumeDate', actualStart, actualStop: task.actualStop }
    case 'finished':
      return task.actualFinish === undefined
        ? null
        : { progressStatus: 'finished', actualStart, actualFinish: task.actualFinish }
  }
}

// Spec: T-023a, IN-1, IN-1a, MK-10, IMPS-1491, PTD-4a, DC-5, IMPS-1624
/** @purity pure */
export function pointerAssignment(input: PointerInput, context: InputContext): TranslatedInput {
  if (input.phase === 'down') return pointerDownAssignment(input, context)
  if (input.phase === 'move') return pointerMoveAssignment(input, context)
  // Trap: consumed so the shell drops the press; one left standing makes AG-9 refuse later writes.
  if (input.phase === 'lost') return CONSUMED_ELSEWHERE

  const press = context.pressed
  if (press === null) return UNASSIGNED
  if (press.on !== null) return commandFromEntry(input, press, context)
  // Trap: judge the region only for a press with no hit; judged by coordinates, AS-1's double
  // click on an assignee label is lost.
  if (press.hit === null && !isPressedOnTaskGroupLanes(context, press)) return UNASSIGNED

  switch (pressedRowOf(press, context)) {
    case 'PTD-7': return copyDragWrite(context, press, input)
    case 'PTD-1': return panOnRelease(input, press, context)
    case 'PTD-2':
      return CONSUMED_ELSEWHERE
    case 'PTD-3': return commandFromItemPress(input, press, context)
    case 'PTD-4':
      return commandFromArmed(input, press, context)
    case 'PTD-4a':
      return CONSUMED_ELSEWHERE
    case 'PTD-5':
      return CONSUMED_ELSEWHERE
  }
}

const MODIFIER_ONLY_KEYS: readonly string[] = [KEY.control, KEY.shift, KEY.alt, KEY.meta]

// Spec: EL-17, EL-18, UN-8, FR-039, MK-1, PTD-1, SC-4
// Why: clearing the mark on scroll, pan or zoom loses which ends the landed line joins (JDG-900, JDG-902); Fit still clears it (UN-17).
/** @purity pure */
export function isLandingMarkKeptBy(
  input: HumanInput,
  press: Pick<PointerPress, 'on' | 'pressRow'> | null,
  regions: ScreenRegions,
): boolean {
  if (input.kind === 'wheel') return true
  if (input.kind === 'key') return MODIFIER_ONLY_KEYS.includes(input.key) || isViewScaleKey(input)
  if (input.phase !== 'down' || input.clickCount >= 2) return true
  if (press === null) return false
  const on = press.on
  // Trap: the Task Group Lanes test matches pointerAssignment; a PTD-1 press elsewhere pans nothing.
  if (on === null) return press.pressRow === 'PTD-1' && regionAtPointer(regions, input.x, input.y) === 'taskGroupLanes'
  if (on.scrollbarAxis !== undefined) return true
  return on.entry !== null && VIEW_SCALE_ENTRIES.includes(on.entry)
}

/** @purity pure */
export function followingTravel(
  at: PointerInput,
  press: PointerPress,
): { readonly dx: number; readonly dy: number } {
  // Trap: measure from followedTo: a piece measured from the press overshoots after the first.
  const from = press.followedTo ?? press.at
  return { dx: at.x - from.x, dy: at.y - from.y }
}

// Why: a top task group stores no parent (CR-851); this folder reads it as null.
/** @purity pure */
export function parentIdOf(taskGroup: TaskGroup): string | null {
  return taskGroup.parentTaskGroupId ?? null
}

/** @purity pure */
export function taskGroupsById(taskGroups: readonly TaskGroup[]): ReadonlyMap<string, TaskGroup> {
  return new Map(taskGroups.map((one) => [one.id, one]))
}

/** @purity pure */
export function taskGroupDepthOfGroup(context: InputContext, taskGroupId: string): number {
  const byId = taskGroupsById(scheduleDataOf(context).taskGroups ?? [])
  const found = byId.get(taskGroupId)
  return found === undefined ? 1 : taskGroupDepthOf(byId, found)
}

// Spec: GR-14
/** @purity pure */
export function boxById<Box extends { readonly id: string }>(boxes: readonly Box[], id: string): Box | undefined {
  return boxes.find((one) => one.id === id)
}

// Spec: HB-3, GA-9
// Trap: sort by y, not layout order: FR-098 lifts pinned task groups, so layout order is not what is drawn.
/** @purity pure */
export function placedTaskGroupsByY(layout: LayoutInView): readonly TaskGroupPlacement[] {
  return [...layout.taskGroups].sort((a, b) => a.y - b.y)
}

// Spec: HB-3
// Why: counts the task group tops crossed, so a press on a box's edge and one inside the task group move by the same task groups.
/** @purity pure */
export function placedTaskGroupsCrossed(taskGroups: readonly TaskGroupPlacement[], fromY: number, toY: number): number {
  const topsAtOrAbove = (y: number): number => taskGroups.filter((taskGroup) => taskGroup.y <= y).length
  return topsAtOrAbove(toY) - topsAtOrAbove(fromY)
}

// Spec: IMPS-1109
/** @purity pure */
export function chosenOnScreenTaskCount(context: InputContext): number {
  const chosen = context.selection.items.filter((one) => one.kind === 'task')
  const onScreenIds = context.onScreenTaskGroupIds
  // Trap: absent means no picture was handed over (keep the wider count); an empty array is honored.
  if (onScreenIds === undefined) return chosen.length
  const onScreen = new Set(onScreenIds)
  const onScreenTaskUids = new Set<number>()
  for (const task of scheduleDataOf(context).tasks ?? []) {
    if (onScreen.has(task.grs.taskGroupId)) onScreenTaskUids.add(task.uid)
  }
  return chosen.filter((one) => one.kind === 'task' && onScreenTaskUids.has(one.uid)).length
}

/** @purity pure */
function shownPlanDaysOf(task: Task): { readonly start: CalendarDay; readonly finish: CalendarDay } | null {
  const [start, finish] = [shownDayOf(task.start), shownDayOf(task.finish)]
  return start === null || finish === null ? null : { start, finish }
}

// Spec: FR-034, SL-7b, IMPS-310, IMPS-766, IMPS-2364, WT-5
// Why: both ends move by one count of days and keep their times, so a length, a zero one too, is kept (IMPS-310, IMPS-2364).
/** @purity pure */
export function alignWrites(context: InputContext, isAlignedByStart: boolean): readonly DocumentCommand[] {
  const chosen = context.selection.items.filter((one) => one.kind === 'task')
  const anchorRef = chosen[chosen.length - 1]
  if (anchorRef === undefined || anchorRef.kind !== 'task') return []
  const anchor = taskByUid(scheduleDataOf(context), anchorRef.uid)
  const project = projectOf(scheduleDataOf(context))
  if (anchor === null) return []

  const commands: DocumentCommand[] = []
  const within = workingCalendarOf(scheduleDataOf(context))
  for (const one of chosen) {
    if (one.kind !== 'task' || one.uid === anchorRef.uid) continue
    const task = taskByUid(scheduleDataOf(context), one.uid)
    if (task === null) continue
    // Why: a milestone covers no day, so a pair that holds one is matched by the days shown.
    const isShownDayRead = anchor.milestone === true || task.milestone === true
    const anchorDays = isShownDayRead ? shownPlanDaysOf(anchor) : planDaysOf(anchor, project)
    const days = isShownDayRead ? shownPlanDaysOf(task) : planDaysOf(task, project)
    const plan = plannedInstantsOf(within, task)
    if (anchorDays === null || days === null || plan === null) continue
    const dayCount = isAlignedByStart ? serialOfDay(anchorDays.start) - serialOfDay(days.start) : serialOfDay(anchorDays.finish) - serialOfDay(days.finish)
    if (dayCount === 0) continue
    const shift = dayCount * MINUTES_PER_CALENDAR_DAY
    commands.push({ type: 'editTask', taskUid: one.uid, set: { start: textOfInstant(plan[0] + shift), finish: textOfInstant(plan[1] + shift) } })
  }
  return commands
}

export type PlacedPlanActual = Omit<Extract<DocumentCommand, { type: 'setTaskProgressStatus' }>, 'type' | 'taskUid'>

export type ActualEndHold = 'GA-3' | 'GA-4' | 'GA-12' | 'GA-13' | 'GA-16'

// Spec: IV-19, AT-55
// Trap: rank task groups by tree order, not TaskGroupPlacement.y: once FR-098 pins a task group,
// comparing y writes pairs IV-19 refuses.
/** @purity pure */
export function isAtOrAboveInTreeOrder(context: InputContext, taskGroupId: string, otherTaskGroupId: string): boolean {
  const rankById = taskGroupRankById(scheduleDataOf(context).taskGroups ?? [])
  return (rankById.get(taskGroupId) ?? 0) <= (rankById.get(otherTaskGroupId) ?? 0)
}

/** @purity pure */
export function dayShift(context: InputContext, fromX: number, toX: number): number {
  const from = dayAtX(context.layout, fromX)
  const to = dayAtX(context.layout, toX)
  if (from === null || to === null) return 0
  return serialOfDay(to) - serialOfDay(from)
}

/** @purity pure */
export function compareDay(a: CalendarDay, b: CalendarDay): number {
  return serialOfDay(a) - serialOfDay(b)
}

const TOP_TASK_GROUP_DEPTH = 1

// Spec: FR-016, S-36, S-38, S-13, IMPS-1469, IMPS-1474, IMPS-1475, IMPS-1478, IMPS-1481
/** @purity pure */
export function zoomYCeiling(context: InputContext): number | null {
  const settings = settingsOf(context.document)
  const ceiling = zoomYAtRectangleLabelFont(taskGroupTitleFontPxOf(TOP_TASK_GROUP_DEPTH, settings), settings)
  if (!Number.isFinite(ceiling) || ceiling <= 0) return null
  return ceiling
}

// Spec: FR-016, ZE-1, PI-5, IMPS-1487
/** @purity pure */
export function taskGroupsAtZoomY(
  context: InputContext,
  measuredWith: DocumentSettings,
  zoomY: number,
): readonly TaskGroupPlacement[] {
  return taskGroupPlacesAtZoomY(scheduleDataOf(context), measuredWith, context.regions, zoomY, context.taskGroupControlsHeightPx)
}

// <generated -- do not edit by hand>
// Single source of truth:
//   docs/spec/_source/settings.json (table T-206, which names table T-201)
//   docs/spec/_assets/tbl-glossary.md (table T-109)
// Rebuild: npm run gen   ||   npm run gen:check fails on drift.
// Spec: T-206
export const NOT_STORED_ZOOM_STEP: {
  readonly 'S-96': number
} = {
  'S-96': 1.1,
}

// Spec: T-206
export const NOT_STORED_TASK_GROUP_GRAB_SIZES: {
  readonly 'S-208': number
  readonly 'S-597': number
  readonly 'S-598': number
} = {
  'S-208': 6,
  'S-597': 36,
  'S-598': 840,
}

// Spec: T-206
export const NOT_STORED_VISIBLE_DAY_FLOOR: {
  readonly 'S-229': number
} = {
  'S-229': 10,
}

// Spec: T-206
export const NOT_STORED_HOUR_WIDTH_CEILING: {
  readonly 'S-579': number
} = {
  'S-579': 60,
}

// Spec: T-206
export const NOT_STORED_ROW_BAND_CEILING_SEARCH: {
  readonly 'S-238': number
  readonly 'S-239': number
} = {
  'S-238': 1.1,
  'S-239': 0.000001,
}

// Spec: T-206
export const NOT_STORED_PROPERTIES_PANEL_FLOOR: {
  readonly 'S-248': number
} = {
  'S-248': 160,
}
// </generated>
