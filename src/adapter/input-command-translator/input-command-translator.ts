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
  EscapeContext,
  RememberedActual,
  WindowName,
} from '../../entity/document-model/screen-state/screen-state'
import {
  dayOf,
  instantOf,
  MINUTES_PER_CALENDAR_DAY,
  planActualState,
  taskByUid,
  textOfDayStart,
  textOfInstant,
  textOfFinishSide,
  textOfStartSide,
  type CalendarDay,
  type LeaderTarget,
  type Project,
  type ScheduleData,
  type Task,
  type TaskGroup,
  type TaskStyle,
} from '../../entity/document-model/schedule/schedule'
import { isSelected, type Selection } from '../../entity/document-model/selection/selection'
import {
  anchorSnapAt,
  grabSizesOf,
  type GrabArea,
  type Hit,
} from '../../entity/layout-engine/item-hit-area/item-hit-area'
import type {
  AnchorSnap,
  Point,
  ScheduleGeometry,
} from '../../entity/layout-engine/schedule-geometry/schedule-geometry'
import {
  dateAtX,
  snapMinutesOf,
  taskGroupAnchorIn,
  taskGroupPlacesAtZoomY,
  xFromDay,
  zoomYAtRectangleLabelFont,
  type TaskGroupPlacement,
  type ScheduleLayout,
} from '../../entity/layout-engine/schedule-layout/schedule-layout'
import {
  regionAtPointer,
  type ScreenRect,
  type ScreenRegions,
} from '../../entity/layout-engine/screen-regions/screen-regions'
import {
  SETTINGS_DEFAULTS,
  isCanvasElementVisible,
  scrollPositionOf as storedScrollPositionOf,
  storedViewPlaceOf,
  type CanvasElementKey,
  type DocumentSettings,
} from '../../entity/document-model/document-settings/document-settings'
import {
  taskGroupTitleFontPxOf,
  type HorizontalWhole,
  type ScreenPart,
  type VerticalWhole,
} from '../screen-renderer/screen-renderer'
import type { DocumentCommand, VisibleElement } from '../../use-case/edit-document/edit-document'
import {
  armedOf,
  isWindowStandingIn,
  type ArmModeArmedState,
  type ScreenValues,
} from '../../use-case/advance-screen-session/advance-screen-session'
import type {
  HumanInput,
  InputModifiers,
  PointerInput,
} from './input-source'
import {
  commandFromArmed,
  commandFromArmingEntry,
  commandFromDependencyDrag,
  commandFromParentTaskDrag,
  commandFromParentTaskLinkRelease,
} from './armed-placement'
import { displayScaleStep } from './display-scale-steps'
import {
  commandFromPanelDivider,
  commandFromScrollbar,
  paletteFollow,
  scrollbarFollow,
} from './frame-drags'
import { commandFromGrab, copyDragWrite } from './item-grab'
import {
  commandFromRowGrab,
  grabbedTaskGroupId,
  taskGroupGrabFollow,
  taskGroupGrabWheel,
} from './task-group-grab'
import {
  commandFromRowEntry,
  commandFromRowExpanderCloseAll,
  commandFromRowExpanderOpenAll,
  commandFromRowExpanderOpenLevelZero,
  everyTaskGroupDeleted,
  taskGroupStoodUp,
} from './task-group-tree-entrances'
import { commandFromKey, isViewScaleKey } from './shortcut-keys'
import { commandFromWheel } from './wheel-input'
import {
  fitWrites,
  keyZoomFactor,
  verticalZoomAnswer,
  statusLineWrites,
  unstoredZoomWrites,
  zoomTimes,
  zoomWrites,
} from './zoom-and-fit'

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
export { commandFromFieldCommit } from './field-commit'
export { diagnosisRowAskedOf, markerOperatedTaskUidOf, screenEventFromFieldCommit, screenEventFromInput } from './screen-state-input'
export { selectionFromInput } from './selection-input'
export { fitWrites, taskGroupBandCeilingOf, zoomEntranceEndsOf } from './zoom-and-fit'


export type PressRow = 'PTD-7' | 'PTD-1' | 'PTD-2' | 'PTD-3' | 'PTD-4' | 'PTD-4a' | 'PTD-5'

export type ScrollbarAxis = NonNullable<ScreenPart['scrollbarAxis']>

export interface TaskGroupGrabLanding {
  readonly parentId: string | null
  readonly order: number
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
  readonly followedTo?: { readonly x: number; readonly y: number }
  // Trap: never default an absent carry to true; a still click would stop choosing the task group.
  readonly isTaskGroupGrabCarried?: boolean
  // Spec: FR-052
  // Trap: the width DRAWN when the press began, taken then: the context's regions follow the held
  // picture, so reading them at release counts the travel twice.
  readonly propertyPanelWidthAtPress?: number
  // Spec: CY-6
  // Trap: the task groups DRAWN when the press began: a held copy drag draws its copies stacked into the source task groups,
  // so task groups read at release are taller and a release one task group down lands in the source task group.
  readonly layoutRowsAtPress?: ScheduleLayout['taskGroups']
  // Spec: GR-21, FR-051
  // Trap: the whole the horizontal bar measures against, taken at the press: measured again during the
  // drag, a view past the content's edge shrinks it and the grip falls behind the pointer.
  readonly horizontalWholeAtPress?: HorizontalWhole
  // Trap: the vertical twin, for the same reason: the last task group scrolled to the top runs past the content.
  readonly verticalWholeAtPress?: VerticalWhole
  // Trap: the picture DRAWN when the press began; the context's geometry follows the held picture (PE-8, DFC-2980).
  readonly geometryAtPress?: ScheduleGeometry
}

export interface InputContext {
  readonly document: Document
  readonly layout: ScheduleLayout
  readonly geometry: ScheduleGeometry
  readonly regions: ScreenRegions
  readonly screen: ScreenValues
  readonly selection: Selection
  // Spec: FR-085, FR-099, IN-4
  readonly chosenTaskGroups?: readonly string[]
  readonly chosenResources?: readonly number[]
  readonly zoomStep: number
  readonly zoomMin: number
  readonly zoomMax: number
  readonly isPictureAtStoredZoom?: boolean
  readonly taskGroupControlsHeightPx?: number
  // Spec: FR-016
  // Trap: the caller's remembered taskGroupBandCeilingOf(context, upTo, enough) at drawnZoomX, asked again
  // once upTo grows past what it holds; absent, every notch walks T-253 again (DFC-610).
  readonly taskGroupBandCeiling?: (drawnZoomX: number, upTo: number, enough?: number) => number
  // Trap: on a down this must already be that press; left null, every drawn entry reads unassigned.
  readonly pressed: PointerPress | null
  readonly isTextEntryUnsettled: boolean
  // Spec: IN-5a, MK-13, HF-14
  // Trap: kept apart from isTextEntryUnsettled, which AG-9 and WS-2 read; this state is not AG-9's.
  readonly isTextFieldFocusWanted?: boolean
  // Spec: IN-5a, SV-2, SV-5
  // Why: judged by where the keys go, never counted as AG-9's state (IN-5a).
  readonly isSearchWordFocused?: boolean
  // Spec: RG-16, IF-9
  readonly focusedWindow?: WindowName | null
  readonly isFocusInPropertiesPanel?: boolean
  // Spec: RW-1, RW-5, RW-14, RW-19, RO-1, RO-6, S-451, S-545
  readonly delayDiagnosticsReport?: {
    readonly shown: 'normal' | 'minimized' | 'maximized'
    readonly isInFront: boolean
    readonly markedRowTaskUid?: number | null
  } | null
  readonly diagnosisMarkedTaskUids?: ReadonlySet<number>
  readonly resourceList?: { readonly shown: 'normal' | 'minimized' | 'maximized'; readonly isInFront: boolean } | null
  // Why: the resources the Resource List lists after its word and filters; absent, every resource of the document.
  readonly listedResourceUids?: readonly number[]
  readonly isSurfaceStanding: boolean
  readonly dualCursorFollowing: DualCursorSide | null
  readonly today: string
  readonly newTaskGroupId: string
  readonly newCommentBoxId: string
  readonly newHighlightBoxId: string
  readonly isPropertiesPanelShowing?: boolean
  readonly isNoticeStanding?: boolean
  readonly drawnTaskGroupIds?: readonly string[]
  readonly drawnTaskGroupBoxes?: readonly { readonly taskGroupId: string; readonly box: ScreenRect }[]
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

export type CreatedSubject =
  | { readonly kind: 'task'; readonly uid: number }
  | { readonly kind: 'taskGroup'; readonly taskGroupId: string }
  | { readonly kind: 'commentBox'; readonly id: string }

export type InputAction =
  | {
      readonly kind: 'changeDocument'
      readonly writes: readonly (readonly DocumentCommand[])[]
      readonly created?: CreatedSubject
      // Spec: HF-20, QN-10, HF-15, QN-16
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
  | { readonly kind: 'dismissNotice' }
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
      readonly landing: TaskGroupGrabLanding | null
      // Spec: S-597, S-598
      readonly scrollSpeed: number
    }
  | { readonly kind: 'scrollTaskGroupGrab'; readonly to: TaskGroupGrabScroll }
  // Spec: FR-085, T-293
  | {
      readonly kind: 'chooseTaskGroup'
      readonly taskGroupId: string
      readonly isExtending: boolean
    }
  // Spec: FR-099, T-293
  | { readonly kind: 'chooseResources'; readonly uids: readonly number[] }
  // Spec: FR-099, T-293
  | { readonly kind: 'toggleChosenResource'; readonly uid: number }
  // Spec: FR-072, T-280
  | { readonly kind: 'toggleDocumentSettingsProperties' }
  | { readonly kind: 'toggleAgentApi' }
  | { readonly kind: 'copyImageToJsonPrompt' }
  | { readonly kind: 'toggleMilestoneList' }
  | { readonly kind: 'togglePaletteMinimized' }
  | { readonly kind: 'toggleInteractionRecord' }

export interface TranslatedInput {
  readonly action: InputAction | null
  readonly isBrowserDefaultStopped: boolean
  // Spec: FR-039, SE-1, SE-2
  // Trap: present on every press of IC-104 / IC-105 / SK-22 / SK-23; end is set whenever the
  // step after the press is an end one, on the press that arrives there as well.
  readonly displayScaleShown?: { readonly end: 'max' | 'min' | null }
  // Spec: ZE-2, ZE-3, ZE-5
  // Trap: present only on a vertical-axis input that wrote no zoom at an end; zoomY is the one drawn.
  // At the shrinking end (ZE-2) the action may still end temporarilyExpanded (FR-031).
  readonly verticalZoomEndShown?: { readonly end: 'max' | 'min'; readonly zoomY: number }
  // Spec: PE-12, EL-13, EL-16
  // Trap: present on every still single release on GA-24, even when the send writes nothing.
  readonly landingMarked?: {
    readonly predecessorUid: number
    readonly successorUid: number
    readonly landedTaskUid: number
  }
}

export const UNASSIGNED: TranslatedInput = { action: null, isBrowserDefaultStopped: false }

export const CONSUMED_ELSEWHERE: TranslatedInput = { action: null, isBrowserDefaultStopped: true }

const DOCUMENT_TITLE_PART = 'Document Title'

// Spec: T-266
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
function browserKept(answer: TranslatedInput): TranslatedInput {
  return { action: answer.action, isBrowserDefaultStopped: false }
}


/** @purity pure */
function isCtrlHeld(modifiers: InputModifiers): boolean {
  return modifiers.ctrl || modifiers.meta
}

/** @purity pure */
export function isCombo(
  modifiers: InputModifiers,
  ctrl: boolean,
  shift: boolean,
  alt: boolean,
): boolean {
  return isCtrlHeld(modifiers) === ctrl && modifiers.shift === shift && modifiers.alt === alt
}

/** @purity pure */
function isAssignedPointerCombo(modifiers: InputModifiers): boolean {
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

// Spec: MK-16, CY-5, CY-11, T-270
/** @purity pure */
export function isDateKeepingDrag(press: Pick<PointerPress, 'at'>): boolean {
  return press.at.modifiers.shift && !press.at.modifiers.alt
}

/** @purity pure */
function gestureModifiers(input: PointerInput, context: InputContext): InputModifiers {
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


const MS_PER_DAY = 86400000

/** @purity pure */
export function serialOfDay(day: CalendarDay): number {
  return Math.floor(Date.UTC(day.year, day.month - 1, day.day) / MS_PER_DAY)
}

/** @purity pure */
export function dayFromSerial(serial: number): CalendarDay {
  const at = new Date(serial * MS_PER_DAY)
  return { year: at.getUTCFullYear(), month: at.getUTCMonth() + 1, day: at.getUTCDate() }
}

/** @purity pure */
export function dayShifted(day: CalendarDay, days: number): CalendarDay {
  return dayFromSerial(serialOfDay(day) + days)
}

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
  return kind === 'parentTaskLink' || (kind === 'task' && armedOf(context.screen.armModeState)?.kind === 'parentTaskArmed')
}

/** @purity pure */
export function dayAtX(layout: ScheduleLayout, x: number): CalendarDay | null {
  return dateAtX(layout, x)
}

/** @purity pure */
export function scrollingTaskGroupsOf(layout: ScheduleLayout): readonly TaskGroupPlacement[] {
  return layout.taskGroups.filter((taskGroup) => taskGroup.isPinned !== true)
}

/** @purity pure */
export function scrollAreaTopOf(context: InputContext): number {
  return context.layout.scrollAreaY ?? context.regions.taskGroupArea.y
}

/** @purity pure */
export function taskGroupAtY(layout: ScheduleLayout, y: number): TaskGroupPlacement | null {
  for (const taskGroup of layout.taskGroups) {
    if (y >= taskGroup.y && y < taskGroup.y + taskGroup.height) return taskGroup
  }
  return null
}

export interface PlacedCommentAnchor {
  readonly anchor: LeaderTarget
  readonly at: Point
}

// Spec: GR-14, AR-5, FR-019, LF-15, RS-44
// Why: the release point, not the drag amount; a snap within S-292 wins, else the pointer itself is the free point.
/** @purity pure */
export function commentAnchorAt(
  layout: ScheduleLayout,
  snapsFrom: Pick<ScheduleGeometry, 'tasks' | 'highlightBoxes'>,
  x: number,
  y: number,
): PlacedCommentAnchor | TranslatedInput {
  const snap = anchorSnapAt(snapsFrom, x, y, grabSizesOf())
  const snapped = snap === null ? null : snappedAnchorOf(layout, snap)
  if (snapped !== null) return snapped
  const day = dayAtX(layout, x)
  if (day === null) return CONSUMED_ELSEWHERE
  const taskGroup = taskGroupAtY(layout, y)
  if (taskGroup === null) return nothingToDo('noTaskGroupToPutTheAnnotationOn')
  return { anchor: freeAnchorAt(layout, taskGroup, x, y), at: { x, y } }
}

// Spec: LF-15, FR-019
// Why: a snapped leader names its target only (ET-22); the band is read just inside for a highlight box's top or bottom row.
/** @purity pure */
function snappedAnchorOf(layout: ScheduleLayout, snap: AnchorSnap): PlacedCommentAnchor | null {
  const { target, at } = snap
  const inward = target.snapPoint.startsWith('top') ? 0.5 : target.snapPoint.startsWith('bottom') ? -0.5 : 0
  const named = target.kind === 'task' ? target.taskGroupId : null
  const taskGroup =
    (named === null ? undefined : layout.taskGroups.find((one) => one.taskGroupId === named)) ??
    taskGroupAtY(layout, at.y + inward)
  if (taskGroup === null || taskGroup === undefined || dayAtX(layout, at.x) === null) return null
  const anchor: LeaderTarget =
    target.kind === 'task'
      ? { type: 'task', taskUid: target.taskUid, snapPart: target.taskFigure, snapPoint: target.snapPoint }
      : { type: 'highlightBox', highlightBoxId: target.highlightBoxId, snapPoint: target.snapPoint }
  return { anchor, at }
}

// Spec: LF-15
/** @purity pure */
function freeAnchorAt(layout: ScheduleLayout, taskGroup: TaskGroupPlacement, x: number, y: number): LeaderTarget {
  const originStart = layout.originDay === null ? null : instantOf(textOfDayStart(layout.originDay))
  const minutes = (originStart ?? 0) + Math.round(((x - layout.originX) / layout.pxPerDay) * MINUTES_PER_CALENDAR_DAY)
  const share = taskGroup.height > 0 ? (y - taskGroup.y) / taskGroup.height : 0.5
  const percent = Math.round(Math.min(1, Math.max(0, share)) * BAND_FRACTION_STEPS) / (BAND_FRACTION_STEPS / PERCENT)
  return { type: 'freePoint', dateTime: textOfInstant(minutes), taskGroupId: taskGroup.taskGroupId, taskGroupTopOffsetPercent: percent }
}

const BAND_FRACTION_STEPS = 10_000

// Why: the folder's view place, in fractions of a day and of a slab; the document holds it as scrollPosition.
export interface ScrollAnchor {
  readonly scrollDate: string | null
  readonly scrollDateFraction: number
  readonly scrollTaskGroupId: string | null
  readonly scrollTaskGroupFraction: number
}

export type ScrollPosition = NonNullable<DocumentSettings['scrollPosition']>

const NO_SETTINGS: DocumentSettings = {}

// Why: every beta setting is optional (CR-851); an absent group reads as one with no setting stored.
/** @purity pure */
export function settingsOf(document: Document): DocumentSettings {
  return document.documentSettings ?? NO_SETTINGS
}

/** @purity pure */
export function heldScrollAnchorOf(settings: DocumentSettings): ScrollAnchor {
  const held = storedViewPlaceOf(settings)
  return {
    scrollDate: held.leftEdgeDay,
    scrollDateFraction: held.leftEdgeDayFraction,
    scrollTaskGroupId: held.topEdgeTaskGroupId,
    scrollTaskGroupFraction: held.topEdgeTaskGroupFraction,
  }
}

const PERCENT = 100

// Trap: the beta place names both edges or none, so an anchor missing either edge stores automatic (CR-851).
/** @purity pure */
export function scrollPositionOf(anchor: ScrollAnchor): ScrollPosition {
  const day = dayOf(anchor.scrollDate)
  return storedScrollPositionOf({
    leftEdgeDay: day === null ? null : dayTextOf(day),
    leftEdgeDayFraction: anchor.scrollDateFraction,
    topEdgeTaskGroupId: anchor.scrollTaskGroupId,
    topEdgeTaskGroupFraction: anchor.scrollTaskGroupFraction,
  })
}

/** @purity pure */
export function scrollPositionWrite(anchor: ScrollAnchor): DocumentCommand {
  return { type: 'editDocumentSettings', set: { scrollPosition: scrollPositionOf(anchor) } }
}

/** @purity pure */
export function dayTextOf(day: CalendarDay): string {
  return textOfDayStart(day).slice(0, DAY_TEXT_LENGTH)
}

const DAY_TEXT_LENGTH = 'YYYY-MM-DD'.length

// Why: the generated defaults are untyped; one reader keeps the casts in one place.
/** @purity pure */
export function settingOr<K extends keyof DocumentSettings>(settings: DocumentSettings, key: K): NonNullable<DocumentSettings[K]> {
  return (settings[key] ?? SETTINGS_DEFAULTS[key]) as NonNullable<DocumentSettings[K]>
}

/** @purity pure */
export function isElementVisible(settings: DocumentSettings, element: VisibleElement): boolean {
  return isCanvasElementVisible(settings, element.slice(element.indexOf('.') + 1) as CanvasElementKey)
}

/** @purity pure */
function unitFraction(value: number): number {
  if (!Number.isFinite(value)) return 0
  // Why: dateAtX snaps a boundary within 1e-9 to the day it opens, so -1e-15 here is that edge, not 0.999... of a day.
  if (value < 0 && value > -1e-9) return 0
  const dropped = value - Math.floor(value)
  return dropped < 1 ? dropped : 0
}

// Spec: GA-7, GA-8, HB-4
/** @purity pure */
export function pointerDaySerial(layout: ScheduleLayout, x: number): number | null {
  const day = dayAtX(layout, x)
  if (day === null) return null
  return serialOfDay(day) + unitFraction((x - xFromDay(layout, day)) / layout.pxPerDay)
}

/** @purity pure */
export function dayAnchorAt(
  context: InputContext,
  x: number,
): Pick<ScrollAnchor, 'scrollDate' | 'scrollDateFraction'> {
  const settings = settingsOf(context.document)
  const layout = context.layout
  const day = dayAtX(layout, x)
  if (day === null || !(layout.pxPerDay > 0)) {
    const held = heldScrollAnchorOf(settings)
    return { scrollDate: held.scrollDate, scrollDateFraction: held.scrollDateFraction }
  }
  return {
    scrollDate: textOfDayStart(day),
    scrollDateFraction: unitFraction((x - xFromDay(layout, day)) / layout.pxPerDay),
  }
}

/** @purity pure */
function taskGroupAnchorAt(
  context: InputContext,
  y: number,
): Pick<ScrollAnchor, 'scrollTaskGroupId' | 'scrollTaskGroupFraction'> {
  const held = heldScrollAnchorOf(settingsOf(context.document))
  return taskGroupAnchorIn(scrollingTaskGroupsOf(context.layout), y, {
    scrollTaskGroupId: held.scrollTaskGroupId,
    scrollTaskGroupFraction: held.scrollTaskGroupFraction,
  })
}

/** @purity pure */
export function panTo(context: InputContext, dx: number, dy: number): TranslatedInput {
  const moved = scrolledAnchor(context, dx, dy)
  return changed([...unstoredZoomWrites(context), scrollPositionWrite(moved)])
}

/** @purity pure */
export function scrolledAnchor(context: InputContext, dx: number, dy: number): ScrollAnchor {
  const area = context.regions.taskGroupArea
  return {
    ...dayAnchorAt(context, area.x + dx),
    ...taskGroupAnchorAt(context, area.y + dy),
  }
}

// Spec: PV-4, PV-5
/** @purity pure */
export function rememberedActualIn(context: InputContext, taskUid: number): RememberedActual | null {
  return context.screen.rememberedActuals[taskUid] ?? null
}

/** @purity pure */
export function isOnTaskGroupArea(context: InputContext, x: number, y: number): boolean {
  return regionAtPointer(context.regions, x, y) === 'taskGroupArea'
}

// Spec: PTD-7, CY-1, CY-2
const COPY_DRAG_GRABS: readonly string[] = ['GA-9', 'GA-14', 'GA-15']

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

// Spec: T-023a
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
  const armed = armedOf(context.screen.armModeState)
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

// Trap: one creation per bundle; a second createTask would take mark + 2 while this answers mark + 1.
/** @purity pure */
export function nextIssuedUid(schedule: ScheduleData): number {
  return (schedule.highestIssuedUid ?? 0) + 1
}


export const ENTRY = {
  openDocument: 'IC-1',
  exportChooser: 'IC-2',
  copyPicture: 'IC-3',
  isBaselineVisible: 'IC-4',
  undo: 'IC-5',
  redo: 'IC-6',
  palette: 'IC-7',
  fitToScreen: 'IC-10',
  fullScreen: 'IC-11',
  zoomTimeOut: 'IC-12',
  zoomTimeIn: 'IC-13',
  zoomVerticalOut: 'IC-14',
  zoomVerticalIn: 'IC-15',
  displayScaleDown: 'IC-104',
  displayScaleUp: 'IC-105',
  themePreference: 'IC-16',
  documentSettingsProperties: 'IC-17',
  imageToJsonPrompt: 'IC-115',
  agentApi: 'IC-20',
  help: 'IC-22',
  fontSizeStep: 'IC-99',
  isThemeMonochrome: 'IC-100',
  stackDirection: 'IC-101',
  watermark: 'IC-41',
  statusLine: 'IC-44',
  alignStart: 'IC-37',
  alignFinish: 'IC-38',
  dualCursor: 'IC-45',
  milestoneList: 'IC-50',
  paletteMinimize: 'IC-75',
  interactionRecord: 'IC-76',
  closeSurface: 'IC-52',
  paletteGrabBand: 'IC-53',
  taskGroupExpanderOpen: 'IC-58',
  taskGroupExpanderClose: 'IC-59',
  taskGroupExpanderCloseBelow: 'IC-77',
  taskGroupExpanderOpenOneLevel: 'IC-90',
  taskGroupAddChild: 'IC-91',
  taskGroupExpanderOpenAll: 'IC-74',
  taskGroupExpanderCloseAll: 'IC-78',
  taskGroupExpanderOpenLevelZero: 'IC-92',
  taskGroupAddTopTaskGroup: 'IC-93',
  taskGroupPin: 'IC-60',
  taskGroupDelete: 'IC-82',
  taskGroupDeleteAll: 'IC-106',
  resourceList: 'IC-62',
  resourceListChooseAll: 'IC-63',
  resourceListClearChosen: 'IC-64',
  resourceListChooseUnreferenced: 'IC-65',
  resourceListChosen: 'IC-67',
  resourceListUnchosen: 'IC-68',
  search: 'IC-117',
  windowMinimize: 'IC-129',
  windowMaximize: 'IC-130',
  windowRestore: 'IC-131',
  // Why: IC-134 and IC-165 of T-344 are fields, settled through screenEventFromFieldCommit, so they are not listed here.
  holidaySettings: 'IC-132',
  holidayWeekday: 'IC-133',
  holidayExceptionAdd: 'IC-135',
  holidayExceptionDelete: 'IC-136',
  holidayExceptionWorking: 'IC-137',
  holidayApply: 'IC-138',
  holidayRangeAdd: 'IC-163',
  holidayRangeDelete: 'IC-164',
} as const

/** @purity pure */
function visibleElementOfEntry(entry: string): VisibleElement | null {
  if (!Object.prototype.hasOwnProperty.call(VISIBLE_ELEMENT_BY_ENTRY, entry)) return null
  return VISIBLE_ELEMENT_BY_ENTRY[entry] ?? null
}

type PressedGuideCursor = Exclude<ScreenValues['guideCursorMode'], 'none'>

/** @purity pure */
export function guideCursorModeOfEntry(entry: string): PressedGuideCursor | null {
  if (!Object.prototype.hasOwnProperty.call(GUIDE_CURSOR_MODE_BY_ENTRY, entry)) return null
  return GUIDE_CURSOR_MODE_BY_ENTRY[entry] ?? null
}

type FontSizeStep = NonNullable<DocumentSettings['fontSizePreset']>

const FONT_SIZE_STEPS: readonly FontSizeStep[] = ['small', 'medium', 'large']

/** @purity pure */
function nextFontSizeStep(current: FontSizeStep): FontSizeStep {
  const at = FONT_SIZE_STEPS.indexOf(current)
  return FONT_SIZE_STEPS[(at + 1) % FONT_SIZE_STEPS.length] as FontSizeStep
}

export type Armed = ArmModeArmedState

// Trap: the arm types shapeKind and glyph as bare strings; a misspelling here compiles and arms nothing.
const ARMED_BY_ENTRY: Readonly<Record<string, Armed>> = {
  'IC-23': { kind: 'taskShapeArmed', shapeKind: 'rectangle' },
  'IC-24': { kind: 'taskShapeArmed', shapeKind: 'chevron' },
  'IC-25': { kind: 'taskShapeArmed', shapeKind: 'arrow' },
  'IC-26': { kind: 'taskShapeArmed', shapeKind: 'dumbbell' },
  'IC-27': { kind: 'milestoneShapeArmed', glyph: 'circle' },
  'IC-28': { kind: 'milestoneShapeArmed', glyph: 'hexagon' },
  'IC-29': { kind: 'milestoneShapeArmed', glyph: 'pentagon' },
  'IC-30': { kind: 'milestoneShapeArmed', glyph: 'diamond' },
  'IC-31': { kind: 'milestoneShapeArmed', glyph: 'square' },
  'IC-32': { kind: 'milestoneShapeArmed', glyph: 'star' },
  'IC-33': { kind: 'milestoneShapeArmed', glyph: 'triangleUp' },
  'IC-34': { kind: 'milestoneShapeArmed', glyph: 'triangleDown' },
  'IC-83': { kind: 'milestoneShapeArmed', glyph: 'file' },
  'IC-84': { kind: 'milestoneShapeArmed', glyph: 'box' },
  'IC-85': { kind: 'milestoneShapeArmed', glyph: 'floppyDisk' },
  'IC-86': { kind: 'milestoneShapeArmed', glyph: 'cylinder' },
  'IC-87': { kind: 'milestoneShapeArmed', glyph: 'meetingPeople' },
  'IC-88': { kind: 'milestoneShapeArmed', glyph: 'smilingFace' },
  'IC-89': { kind: 'milestoneShapeArmed', glyph: 'beerMug' },
  'IC-35': { kind: 'commentBoxArmed' },
  'IC-36': { kind: 'highlightBoxArmed' },
  'IC-61': { kind: 'dependencyArmed' },
  'IC-142': { kind: 'parentTaskArmed' },
}

/** @purity pure */
export function armedByEntry(entry: string): Armed | null {
  return Object.prototype.hasOwnProperty.call(ARMED_BY_ENTRY, entry)
    ? (ARMED_BY_ENTRY[entry] as Armed)
    : null
}



// Spec: IN-5a, SK-2, SK-4, SK-5
const FIELD_CTRL_KEYS: ReadonlySet<string> = new Set([KEY.c, KEY.v, KEY.a])

// Spec: IN-5a, SV-5
// Why: Enter too, while the word field holds the focus: SV-5 hands it to the browser, not SK-19.
/** @purity pure */
export function isTypedIntoSearchWord(input: HumanInput, context: InputContext): boolean {
  if (input.kind !== 'key' || context.isSearchWordFocused !== true) return false
  const key = input.key
  if (isCombo(input.modifiers, true, false, false)) return FIELD_CTRL_KEYS.has(key)
  if (!isCombo(input.modifiers, false, false, false) && !isCombo(input.modifiers, false, true, false)) return false
  return isSingleCharacterKey(key) || key === KEY.del || key === KEY.backspace || key === KEY.enter
}

// Spec: SV-5
/** @purity pure */
function isEnterInSearchPanel(input: HumanInput, context: InputContext): boolean {
  if (input.kind !== 'key' || context.focusedWindow !== 'searchPanel') return false
  return input.key === KEY.enter && isCombo(input.modifiers, false, false, false)
}

// Spec: PI-18, T-023, T-036
/** @purity pure */
export function commandFromInput(input: HumanInput, context: InputContext): TranslatedInput {
  if (isTypedIntoSearchWord(input, context) || isEnterInSearchPanel(input, context)) return UNASSIGNED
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
  switch (planActualState(task)) {
    case 'notStarted':
      return null
    case 'inProgress':
      return task.stop === undefined ? null : { progressStatus: 'inProgress', actualStart, stop: task.stop }
    case 'suspendedResumePlanned':
      return task.stop === undefined || task.resume === undefined
        ? null
        : { progressStatus: 'suspendedWithResumeDate', actualStart, stop: task.stop, resume: task.resume }
    case 'suspendedResumeUnknown':
      return task.stop === undefined ? null : { progressStatus: 'suspendedWithoutResumeDate', actualStart, stop: task.stop }
    case 'finished':
      return task.actualFinish === undefined
        ? null
        : { progressStatus: 'finished', actualStart, actualFinish: task.actualFinish }
  }
}

// Spec: CM-111, S-77, S-78, S-176
/** @purity pure */
export function isScrollPositionInForce(context: InputContext, to: ScrollAnchor): boolean {
  const held = settingsOf(context.document).scrollPosition ?? AUTOMATIC_PLACE
  const owed = scrollPositionOf(to)
  // Trap: compare every member the place writes; one left out reads a real movement as none.
  if (owed.type !== 'fixed' || held.type !== 'fixed') return owed.type === held.type
  return (
    owed.leftEdgeDay === held.leftEdgeDay &&
    owed.topEdgeTaskGroupId === held.topEdgeTaskGroupId &&
    owed.leftEdgeDayOffsetPercent === held.leftEdgeDayOffsetPercent &&
    owed.topEdgeTaskGroupOffsetPercent === held.topEdgeTaskGroupOffsetPercent
  )
}

const AUTOMATIC_PLACE: ScrollPosition = { type: 'automatic' }

// Spec: MK-12, T-023a
/** @purity pure */
function commandFromPointer(input: PointerInput, context: InputContext): TranslatedInput {
  const press = context.pressed
  const isSwallowed = input.phase === 'up' && press !== null && isSwallowedSecondPress(press, context)
  const assigned = isSwallowed ? CONSUMED_ELSEWHERE : pointerAssignment(input, context)
  // Trap: read MK-12 after table T-023a has decided; read before, it makes the gesture inert.
  if (isAssignedPointerCombo(gestureModifiers(input, context))) return assigned
  return isOnTheChart(context, input) ? browserStopped(assigned) : browserKept(assigned)
}

// Spec: PE-0
// Why: the press point alone is not enough; a gesture that began on the chart keeps the browser
// off for the whole drag, or the text under the pointer is taken once it leaves the task group area.
/** @purity pure */
function isOnTheChart(context: InputContext, input: PointerInput): boolean {
  const press = context.pressed
  const at = press === null || press.on !== null ? input : press.at
  // Why: the right button is left alone; stopping it would take the context menu, which is
  // not what PE-0 asks for -- the row that names text selection, not the browser's own menus.
  if (at.button === 'right') return false
  const region = regionAtPointer(context.regions, at.x, at.y)
  return region === 'taskGroupArea' || region === 'timeRuler'
}

// Spec: PE-0
/** @purity pure */
function browserStopped(answer: TranslatedInput): TranslatedInput {
  return { action: answer.action, isBrowserDefaultStopped: true }
}

/** @purity pure */
function panOnRelease(release: PointerInput, press: PointerPress, context: InputContext): TranslatedInput {
  if (isParentPickingCtrlClick(press, release, context)) return CONSUMED_ELSEWHERE
  const by = followingTravel(release, press)
  return panTo(context, -by.dx, -by.dy)
}

/** @purity pure */
function commandFromItemPress(release: PointerInput, press: PointerPress, context: InputContext): TranslatedInput {
  if (press.hit?.item.kind === 'parentTaskLink') return commandFromParentTaskLinkRelease(release, press)
  const armed = armedOf(context.screen.armModeState)?.kind
  if (armed === 'parentTaskArmed') return commandFromParentTaskDrag(release, press, context)
  if (armed === 'dependencyArmed') return commandFromDependencyDrag(release, press, context)
  return commandFromGrab(release, press, context)
}

// Spec: T-023a, IN-1, IN-1a, MK-10
/** @purity pure */
function pointerAssignment(input: PointerInput, context: InputContext): TranslatedInput {
  if (input.phase === 'down') {
    if (input.button === 'right') return UNASSIGNED
    const press = context.pressed
    if (press !== null && press.on !== null) return CONSUMED_ELSEWHERE
    return isOnTaskGroupArea(context, input.x, input.y) ? CONSUMED_ELSEWHERE : UNASSIGNED
  }
  if (input.phase === 'move') {
    const panning = panFollow(input, context)
    if (panning !== UNASSIGNED) return panning
    const scrolling = scrollbarFollow(input, context)
    if (scrolling !== UNASSIGNED) return scrolling
    const palette = paletteFollow(input, context)
    return palette === UNASSIGNED ? taskGroupGrabFollow(input, context) : palette
  }
  // Trap: consumed so the shell drops the press; one left standing makes AG-9 refuse later writes.
  if (input.phase === 'lost') return CONSUMED_ELSEWHERE

  const press = context.pressed
  if (press === null) return UNASSIGNED
  if (press.on !== null) return commandFromEntry(input, press, context)
  // Trap: judge the region only for a press with no hit; judged by coordinates, AS-1's double
  // click on an assignee label is lost.
  if (press.hit === null && !isOnTaskGroupArea(context, press.at.x, press.at.y)) return UNASSIGNED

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

// Spec: EL-17, UN-8, FR-039
const MODIFIER_ONLY_KEYS: readonly string[] = [KEY.control, KEY.shift, KEY.alt, KEY.meta]

// Spec: IC-12, IC-13, IC-14, IC-15, IC-104, IC-105
const VIEW_SCALE_ENTRIES: readonly string[] = [
  ENTRY.zoomTimeOut,
  ENTRY.zoomTimeIn,
  ENTRY.zoomVerticalOut,
  ENTRY.zoomVerticalIn,
  ENTRY.displayScaleDown,
  ENTRY.displayScaleUp,
]

// Spec: EL-17, EL-18, UN-8, FR-039, MK-1, PTD-1, SC-4
// Why: the eye follows the landed line to its far end by scroll, pan and zoom; clearing the
// mark on those loses which ends the line joins (JDG-900, JDG-902). Fit still clears it (UN-17).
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
  // Trap: the Task Group Area test matches pointerAssignment; a PTD-1 press elsewhere pans nothing.
  if (on === null) return press.pressRow === 'PTD-1' && regionAtPointer(regions, input.x, input.y) === 'taskGroupArea'
  if (on.scrollbarAxis !== undefined) return true
  return on.entry !== null && VIEW_SCALE_ENTRIES.includes(on.entry)
}

// Spec: EL-18, MK-13, SJ-10
/** @purity pure */
export function isSwallowedSecondPress(press: PointerPress, context: InputContext): boolean {
  const mark = context.screen.landingMarkDisplayState
  return press.at.clickCount >= 2 && mark.kind === 'shown' && mark.landedBy === 'continuationMark'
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

// Spec: PTD-1, UN-8
/** @purity pure */
function panFollow(input: PointerInput, context: InputContext): TranslatedInput {
  const press = context.pressed
  if (press === null) return UNASSIGNED
  if (press.on !== null) return UNASSIGNED
  if (press.pressRow !== 'PTD-1') return UNASSIGNED
  // Trap: without followedTo the caller records no piece, so travels from the press add up.
  if (press.followedTo === undefined) return UNASSIGNED
  // Why: a write per move, not a preview settled on release: the anchor is read from the
  // layout the preview drew, so the whole travel would be applied again each frame.
  const by = followingTravel(input, press)
  return panTo(context, -by.dx, -by.dy)
}

// Spec: T-109, IN-1, FR-085, OP-15
/** @purity pure */
function commandFromEntry(
  release: PointerInput,
  press: PointerPress,
  context: InputContext,
): TranslatedInput {
  const on = press.on
  if (on === null) return CONSUMED_ELSEWHERE
  // Trap: before the entry === null branch: divider, scrollbar and GR-20 presses carry no entry.
  if (on.dividerPanel !== null) return commandFromPanelDivider(on.dividerPanel, release, press, context)
  if (on.scrollbarAxis !== undefined) {
    return commandFromScrollbar(on.scrollbarAxis, release, press, context)
  }
  const grabbed = grabbedTaskGroupId(press)
  if (grabbed !== null) return commandFromRowGrab(release, press, context, grabbed)
  if (on.entry === null) {
    if (on.taskGroupId !== null) {
      if (press.at.clickCount >= 2) {
        return acted({ kind: 'editInPlace', target: { kind: 'taskGroupName', taskGroupId: on.taskGroupId } })
      }
      return acted({
        kind: 'chooseTaskGroup',
        taskGroupId: on.taskGroupId,
        isExtending: press.at.modifiers.shift,
      })
    }
    if (on.part === DOCUMENT_TITLE_PART && press.at.clickCount >= 2) {
      return acted({ kind: 'editInPlace', target: { kind: 'documentTitle' } })
    }
    // Trap: consuming this breaks caret placement in FR-035's name field, settled on pointerup.
    return UNASSIGNED
  }
  const entry = on.entry
  if (entry === ENTRY.isBaselineVisible && (context.document.scheduleData.baselineTasks ?? []).length === 0) {
    return acted({ kind: 'openDocumentFile', openRoute: 'baseline' })
  }
  const element = visibleElementOfEntry(entry)
  if (element !== null) return commandFromVisibleElement(element, context)
  // Why: screenStateFromInput answers a guide cursor entry; no document command follows it.
  if (guideCursorModeOfEntry(entry) !== null) return CONSUMED_ELSEWHERE

  switch (entry) {
    case ENTRY.openDocument:
      return acted({ kind: 'openDocumentFile' })
    case ENTRY.copyPicture:
      return acted({ kind: 'copyPictureToClipboard' })
    case ENTRY.undo:
      return acted({ kind: 'undoEdit' })
    case ENTRY.redo:
      return acted({ kind: 'redoEdit' })
    case ENTRY.fitToScreen:
      return changedInOrder(fitWrites(context))
    // Trap: while held, the same press is answered again; these arms must not read the release.
    case ENTRY.zoomTimeIn:
    case ENTRY.zoomTimeOut: {
      const factor = keyZoomFactor(context, entry === ENTRY.zoomTimeIn)
      return changed(zoomWrites(context, zoomTimes(context, factor, 'x'), null, null, null))
    }
    // Spec: ZE-2, ZE-3, ZE-5, SE-5
    // Trap: at an end the message alone tells it; an FR-029 notice beside it is forbidden.
    case ENTRY.zoomVerticalIn:
    case ENTRY.zoomVerticalOut:
      return verticalZoomAnswer(context, keyZoomFactor(context, entry === ENTRY.zoomVerticalIn), null, null)
    // Spec: FR-039, CM-74, SE-5
    case ENTRY.displayScaleDown:
    case ENTRY.displayScaleUp:
      return displayScaleStep(context, entry === ENTRY.displayScaleUp ? 1 : -1)
    case ENTRY.fontSizeStep:
    case ENTRY.isThemeMonochrome:
    case ENTRY.stackDirection:
      return changed([lookToggleOf(entry, settingsOf(context.document))])
    case ENTRY.statusLine:
      return changed(statusLineWrites(context))
    case ENTRY.paletteMinimize:
      return acted({ kind: 'togglePaletteMinimized' })
    case ENTRY.interactionRecord:
      return acted({ kind: 'toggleInteractionRecord' })
    case ENTRY.milestoneList:
      return acted({ kind: 'toggleMilestoneList' })
    case ENTRY.paletteGrabBand:
      return acted({ kind: 'moveCommandPalette', by: followingTravel(release, press) })
    case ENTRY.taskGroupExpanderOpen:
    case ENTRY.taskGroupExpanderClose:
    case ENTRY.taskGroupExpanderCloseBelow:
    case ENTRY.taskGroupExpanderOpenOneLevel:
    case ENTRY.taskGroupAddChild:
    case ENTRY.taskGroupPin:
    case ENTRY.taskGroupDelete:
      return commandFromRowEntry(entry, on.taskGroupId, context)
    case ENTRY.taskGroupExpanderOpenAll:
      return commandFromRowExpanderOpenAll(context)
    case ENTRY.alignStart:
    case ENTRY.alignFinish:
      // Trap: count chosen Tasks among drawn task groups (a fold hides one without changing Selection),
      // and read Selection, not the drawn palette, which can be a skipped paint old.
      if (context.selection.isOrdered && chosenDrawnTaskCount(context) >= 2) {
        return changed(alignWrites(context, entry === ENTRY.alignStart))
      }
      return nothingToDo('noTaskChosenToAlignWith')
    case ENTRY.taskGroupExpanderCloseAll:
      return commandFromRowExpanderCloseAll(context)
    case ENTRY.taskGroupExpanderOpenLevelZero:
      return commandFromRowExpanderOpenLevelZero(context)
    case ENTRY.taskGroupAddTopTaskGroup:
      return taskGroupStoodUp(context, null)
    case ENTRY.taskGroupDeleteAll:
      return everyTaskGroupDeleted(context)
    case ENTRY.documentSettingsProperties:
      return acted({ kind: 'toggleDocumentSettingsProperties' })
    case ENTRY.agentApi:
      return acted({ kind: 'toggleAgentApi' })
    case ENTRY.imageToJsonPrompt:
      return acted({ kind: 'copyImageToJsonPrompt' })
    case ENTRY.resourceListChooseAll:
    case ENTRY.resourceListClearChosen:
    case ENTRY.resourceListChooseUnreferenced:
      return resourceListChoiceCommand(entry, context)
    case ENTRY.resourceListChosen:
    case ENTRY.resourceListUnchosen: {
      if (on.resourceUid === null) return CONSUMED_ELSEWHERE
      return acted({ kind: 'toggleChosenResource', uid: on.resourceUid })
    }
    default:
      return commandFromArmingEntry(entry, context)
  }
}

// Why: the three header toggles of the look, each one step of its stored setting (FR-039, FR-041).
/** @purity pure */
function lookToggleOf(entry: string, settings: DocumentSettings): DocumentCommand {
  if (entry === ENTRY.fontSizeStep) {
    return { type: 'editDocumentSettings', set: { fontSizePreset: nextFontSizeStep(settingOr(settings, 'fontSizePreset')) } }
  }
  if (entry === ENTRY.isThemeMonochrome) {
    return { type: 'editDocumentSettings', set: { isThemeMonochrome: !settingOr(settings, 'isThemeMonochrome') } }
  }
  const isUpNow = settingOr(settings, 'taskPlacementDirection') === 'bottomToTop'
  return { type: 'editDocumentSettings', set: { taskPlacementDirection: isUpNow ? 'topToBottom' : 'bottomToTop' } }
}

// Spec: FR-049, CM-111
/** @purity pure */
function commandFromVisibleElement(element: VisibleElement, context: InputContext): TranslatedInput {
  // Trap: read the document, not the drawn entry: a skipped paint leaves it stale and stuck.
  const isVisibleNow = isElementVisible(settingsOf(context.document), element)
  const name = element.slice(element.indexOf('.') + 1)
  return changed([{ type: 'editDocumentSettings', set: { scheduleCanvasElements: { [name]: !isVisibleNow } } }])
}

// Spec: FR-029, FR-099, IC-63, IC-64, IC-65, RS-27
// Why: a press that leaves the choice as it is, or finds no assignee to choose, changes nothing (FR-029).
/** @purity pure */
function resourceListChoiceCommand(entry: string, context: InputContext): TranslatedInput {
  const schedule = context.document.scheduleData
  const uids = resourceListChoiceOfEntry(entry, schedule, context.listedResourceUids)
  const listed = new Set((schedule.resources ?? []).map((one) => one.uid))
  const chosen = new Set((context.chosenResources ?? []).filter((uid) => listed.has(uid)))
  const isSameChoice = uids.length === chosen.size && uids.every((uid) => chosen.has(uid))
  const isIdle = entry === ENTRY.resourceListClearChosen ? chosen.size === 0 : uids.length === 0 || isSameChoice
  return isIdle ? nothingToDo(null) : acted({ kind: 'chooseResources', uids })
}

/** @purity pure */
function resourceListChoiceOfEntry(entry: string, schedule: ScheduleData, listedUids?: readonly number[]): readonly number[] {
  if (entry === ENTRY.resourceListClearChosen) return []
  const listed = listedUids === undefined ? null : new Set(listedUids)
  const resources = (schedule.resources ?? []).filter((one) => listed === null || listed.has(one.uid))
  if (entry === ENTRY.resourceListChooseAll) return resources.map((one) => one.uid)
  const referred = new Set<number>()
  for (const assignment of schedule.assignments ?? []) {
    if (assignment.resourceUid !== undefined) referred.add(assignment.resourceUid)
  }
  return resources.filter((one) => !referred.has(one.uid)).map((one) => one.uid)
}

// Why: a top task group stores no parent (CR-851); this folder reads it as null.
/** @purity pure */
export function parentIdOf(taskGroup: TaskGroup): string | null {
  return taskGroup.parentTaskGroupId ?? null
}

/** @purity pure */
export function taskGroupGrabDepthOf(byId: ReadonlyMap<string, TaskGroup>, taskGroup: TaskGroup): number {
  let depth = 1
  let foundAt = taskGroup.parentTaskGroupId
  for (let guard = 0; foundAt !== undefined && guard <= byId.size; guard++) {
    const parent = byId.get(foundAt)
    if (parent === undefined) break
    depth += 1
    foundAt = parent.parentTaskGroupId
  }
  return depth
}

/** @purity pure */
export function taskGroupDepthOfGroup(context: InputContext, taskGroupId: string): number {
  const taskGroups = (context.document.scheduleData.taskGroups ?? [])
  const byId = new Map(taskGroups.map((one) => [one.id, one]))
  const found = byId.get(taskGroupId)
  return found === undefined ? 1 : taskGroupGrabDepthOf(byId, found)
}

// Spec: GR-14
/** @purity pure */
export function boxById<Box extends { readonly id: string }>(boxes: readonly Box[], id: string): Box | undefined {
  return boxes.find((one) => one.id === id)
}

// Spec: HB-3, GA-9
// Trap: sort by y, not layout order: FR-098 lifts pinned task groups, so layout order is not what is drawn.
/** @purity pure */
export function drawnTaskGroupsOf(layout: ScheduleLayout): readonly TaskGroupPlacement[] {
  return [...layout.taskGroups].sort((a, b) => a.y - b.y)
}

// Spec: HB-3
// Why: counts the task group tops crossed, so a press on a box's edge and one inside the task group move by the same task groups.
/** @purity pure */
export function drawnTaskGroupsCrossed(taskGroups: readonly TaskGroupPlacement[], fromY: number, toY: number): number {
  const topsAtOrAbove = (y: number): number => taskGroups.filter((taskGroup) => taskGroup.y <= y).length
  return topsAtOrAbove(toY) - topsAtOrAbove(fromY)
}

// Spec: FR-029, FR-034
/** @purity pure */
function chosenDrawnTaskCount(context: InputContext): number {
  const chosen = context.selection.items.filter((one) => one.kind === 'task')
  const drawnIds = context.drawnTaskGroupIds
  // Trap: absent means no picture was handed over (keep the wider count); an empty array is honored.
  if (drawnIds === undefined) return chosen.length
  const drawn = new Set(drawnIds)
  const drawnTaskUids = new Set<number>()
  for (const task of context.document.scheduleData.tasks ?? []) {
    if (drawn.has(task.grs.taskGroupId)) drawnTaskUids.add(task.uid)
  }
  return chosen.filter((one) => one.kind === 'task' && drawnTaskUids.has(one.uid)).length
}

// Spec: FR-034, SL-7b
/** @purity pure */
function alignWrites(context: InputContext, byStart: boolean): readonly DocumentCommand[] {
  const chosen = context.selection.items.filter((one) => one.kind === 'task')
  const anchorRef = chosen[chosen.length - 1]
  if (anchorRef === undefined || anchorRef.kind !== 'task') return []
  const anchor = taskByUid(context.document.scheduleData, anchorRef.uid)
  const anchorDay = anchor === null ? null : dayOf(byStart ? anchor.start : anchor.finish)
  if (anchorDay === null) return []

  const commands: DocumentCommand[] = []
  const project = context.document.scheduleData.project ?? NO_PROJECT
  for (const one of chosen) {
    if (one.kind !== 'task' || one.uid === anchorRef.uid) continue
    const task = taskByUid(context.document.scheduleData, one.uid)
    if (task === null) continue
    const start = dayOf(task.start)
    const finish = dayOf(task.finish)
    if (start === null || finish === null) continue
    const shift = serialOfDay(anchorDay) - serialOfDay(byStart ? start : finish)
    if (shift === 0) continue
    commands.push({
      type: 'editTask',
      taskUid: one.uid,
      set: {
        start: textOfStartSide(dayShifted(start, shift), project, task.milestone === true),
        finish: textOfFinishSide(dayShifted(finish, shift), project),
      },
    })
  }
  return commands
}

export type PlacedPlanActual = Omit<Extract<DocumentCommand, { type: 'setTaskProgressStatus' }>, 'type' | 'taskUid'>

// Why: every Project property is optional (ET-1), so a document without one reads as an empty one.
export const NO_PROJECT: Project = {}

export type ActualEndHold = 'GA-3' | 'GA-4' | 'GA-12' | 'GA-13' | 'GA-16'

// Trap: schedule-invariants.ts holds the same walk under the same name; change both together.
// Spec: IV-19
/** @purity pure */
export function taskGroupRankById(groups: readonly TaskGroup[]): ReadonlyMap<string, number> {
  const childrenOf = new Map<string | null, TaskGroup[]>()
  const holds = new Set(groups.map((group) => group.id))
  for (const group of groups) {
    const parent = group.parentTaskGroupId !== undefined && holds.has(group.parentTaskGroupId) ? group.parentTaskGroupId : null
    const siblings = childrenOf.get(parent)
    if (siblings === undefined) childrenOf.set(parent, [group])
    else siblings.push(group)
  }
  for (const siblings of childrenOf.values()) siblings.sort((a, b) => (a.siblingIndex ?? 0) - (b.siblingIndex ?? 0))

  const rankById = new Map<string, number>()
  /** @purity pure */
  const walk = (parent: string | null): void => {
    for (const group of childrenOf.get(parent) ?? []) {
      if (rankById.has(group.id)) continue
      rankById.set(group.id, rankById.size)
      walk(group.id)
    }
  }
  walk(null)
  for (const group of groups) if (!rankById.has(group.id)) rankById.set(group.id, rankById.size)
  return rankById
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

// Spec: FR-016, S-36, S-38, S-13
/** @purity pure */
export function zoomYCeiling(context: InputContext): number | null {
  const settings = settingsOf(context.document)
  const ceiling = zoomYAtRectangleLabelFont(taskGroupTitleFontPxOf(TOP_TASK_GROUP_DEPTH, settings), settings)
  if (!Number.isFinite(ceiling) || ceiling <= 0) return null
  return ceiling
}

// Spec: FR-016, ZE-1, PI-5
/** @purity pure */
export function taskGroupsAtZoomY(
  context: InputContext,
  measuredWith: DocumentSettings,
  zoomY: number,
): readonly TaskGroupPlacement[] {
  return taskGroupPlacesAtZoomY(
    context.document.scheduleData,
    measuredWith,
    context.regions,
    zoomY,
    context.taskGroupControlsHeightPx,
  )
}

// Spec: IN-4
/** @purity pure */
export function escapeContextOf(context: InputContext): EscapeContext {
  const report = context.delayDiagnosticsReport ?? null
  const resourceList = context.resourceList ?? null
  return {
    isNoticeStanding: context.isNoticeStanding === true,
    isTextEntryUnsettled: context.isTextEntryUnsettled,
    isSurfaceOpen: context.screen.openSurfaceState.kind === 'open',
    dragInProgress: context.pressed !== null,
    isSearchPanelStanding: isWindowStandingIn(context.screen, 'searchPanelDisplayState'),
    isHelpStanding: isWindowStandingIn(context.screen, 'helpDisplayState'),
    isDelayDiagnosticsReportStanding: report !== null && report.shown !== 'minimized',
    focusedWindow: context.focusedWindow ?? null,
    isDelayDiagnosticsReportInFront: report?.isInFront === true,
    isResourceListStanding: resourceList !== null && resourceList.shown !== 'minimized',
    isResourceListInFront: resourceList?.isInFront === true,
    isFocusInPropertiesPanel: context.isFocusInPropertiesPanel === true,
    isArmed: context.screen.armModeState.kind !== 'notArmed',
    isPropertiesPanelOpen: context.isPropertiesPanelShowing === true,
    isSelectionStanding: context.selection.items.length > 0 || (context.chosenTaskGroups?.length ?? 0) > 0,
    dualCursorMode: context.dualCursorFollowing !== null,
    isFullScreen: context.screen.fullScreenModeState.kind === 'full',
  }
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

// Spec: T-109, FR-048
const GUIDE_CURSOR_MODE_BY_ENTRY: Readonly<Record<string, 'crosshair' | 'single-vertical'>> = {
  'IC-47': 'crosshair',
  'IC-48': 'single-vertical',
}
// </generated>
