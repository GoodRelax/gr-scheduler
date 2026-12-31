// File: InputCommandTranslator: a chart item released after a grab into writes (tables T-266, T-023d).
// @unit      UF-98   (docs/spec/05-07-design.md, table T-075)
// @component InputCommandTranslator, layer Adapter (table T-062)
// @purity    pure

import {
  instantOnSide,
  shownDayOf,
  textOfTypedFinishSide,
  actualLastDay,
  dayOf,
  dayOfInstant,
  isWorkingDay,
  plannedInstantsOf,
  slopeRoomMinutesOf,
  MINUTES_PER_CALENDAR_DAY,
  progressStatus,
  taskByUid,
  textOfFinishSide,
  textOfInstant,
  textOfStartSide,
  workingCalendarOf,
  projectOf,
  type CalendarDay,
  type CommentBox,
  type LeaderTarget,
  type Task,
} from '../../entity/document-model/schedule/schedule'
import {
  isSelected,
  selectionOfAll,
  type ItemRef,
} from '../../entity/document-model/selection/selection'
import type { Hit } from '../../entity/layout-engine/item-hit-area/item-hit-area'
import {
  type BarGeometry,
  type Point,
  type DrawnDependency,
} from '../../entity/layout-engine/schedule-geometry/schedule-geometry'
import {
  xFromDay,
  snappedInstantAtX,
  taskPlacement,
  type TaskGroupPlacement,
} from '../../entity/layout-engine/schedule-layout/schedule-layout'
import { pastedUidsOf, type DocumentCommand } from '../../use-case/edit-document/edit-document'
import type { PointerInput } from './input-source'
import { actualEndCommand } from './actual-end-grab'
import { treeWritesOf } from './task-group-tree-entrances'
import { isPlaceSeatedIn, verticalZoomSetOf, zoomOnScreen, zoomSetOf } from './zoom-and-fit'
import { markerPullActualOf } from '../../use-case/record-actuals/record-actuals'
import {
  CONSUMED_ELSEWHERE,
  acted,
  changed,
  changedInOrder,
  compareDay,
  dayAnchorAt,
  dayAtX,
  dayFromSerial,
  dayShift,
  dayShifted,
  placedTaskGroupsCrossed,
  placedTaskGroupsByY,
  grabTaskGroupOf,
  hasDraggedPastThreshold,
  isDateKeepingDrag,
  snapMinutesOfView,
  isScrollPositionInForce,
  isSwallowedSecondPress,
  scrolledAnchor,
  serialOfDay,
  type ActualEndHold,
  type InPlaceTarget,
  type InputContext,
  type PointerPress,
  type TranslatedInput,
  heldScrollAnchorOf,
  scrollPositionWrite,
  settingsOf,
  type ScrollAnchor,
  settingOr,
  scheduleDataOf,
} from './input-command-translator'
import {
  commentBoxMoveWrite,
  commentBoxShiftWrite,
  freePointOf,
  highlightBoxRangeWrite,
  highlightBoxShiftWrite,
  highlightTaskGroupSpanOf,
  NO_BOXES,
  type SelectedBoxes,
  selectedBoxesOf,
} from './annotation-grab'

type FarEndGeometry = NonNullable<DrawnDependency['continuation']>['far']

const MK_13_GRAB_TASK_GROUPS: ReadonlySet<string> = new Set([
  'GA-3', 'GA-4', 'GA-5', 'GA-6', 'GA-9', 'GA-12', 'GA-13', 'GA-14',
  'GA-15', 'GA-16', 'GA-17', 'GA-21', 'GA-22', 'GR-14',
])

const PRESS_ONLY_GRAB_TASK_GROUPS: ReadonlySet<string> = new Set(['GA-1', 'GA-2', 'GA-10', 'GA-11'])

// Why: T-270 parts a press from a pull by S-208; an end grab reaches past its day column (PE-3, PE-11); a slope grab has no threshold (IMPS-1587).
/** @purity pure */
function isPressInPlace(grab: string, press: PointerPress, release: PointerInput): boolean {
  const isPressOnly = MK_13_GRAB_TASK_GROUPS.has(grab) || PRESS_ONLY_GRAB_TASK_GROUPS.has(grab)
  return isPressOnly && !hasDraggedPastThreshold(press, release)
}

// Spec: T-023d, MK-13, GO-10, IMPS-517, IMPS-1678, GO-1, GO-2, IMPS-1599, IMPS-1646, IMPS-1652, IMPS-1656, PE-13, PE-3, IMPS-457, IMPS-1733, IMPS-1658, IMPS-2340
/** @purity pure */
export function commandFromGrab(
  release: PointerInput,
  press: PointerPress,
  context: InputContext,
): TranslatedInput {
  const hit = grabbedHitOf(press, release, context)
  if (hit === null) return CONSUMED_ELSEWHERE
  const item = hit.item
  if (hit.grab === 'GA-24') {
    return isContinuationMarkClick(press, release) ? continuationSend(context, item) : CONSUMED_ELSEWHERE
  }

  // Trap: MK-13 must be read before the switch; the actual ends stand above the body in T-267,
  // so the switch would rewrite the same day instead of opening the name.
  const opened = release.clickCount >= 2 ? doubleClickOf(hit) : null
  if (opened !== null) return opened

  if (item.kind === 'statusLine' && hit.grab === 'GR-16') {
    const statusDate = releasedStatusDate(context, release)
    return statusDate === null
      ? CONSUMED_ELSEWHERE
      : changed([{ type: 'editProject', set: { statusDate } }])
  }

  // Trap: must stay above GR-14's moves below, or a double click and a drag on one place are one press.
  const boxTarget = release.clickCount >= 2 && hit.grab === 'GR-14' ? boxFieldTargetOf(item) : null
  if (boxTarget !== null) return acted({ kind: 'editInPlace', target: boxTarget })

  // Trap: the first release of a double click has `clickCount` 1; without this arm it falls to the
  // switch and reaches a second destination (for GA-6, a 0px actual).
  if (isPressInPlace(hit.grab, press, release)) return CONSUMED_ELSEWHERE

  if (item.kind === 'highlightBox' && hit.grab === 'GR-14') {
    return highlightBoxRangeWrite(context, press, release, item.id, hit.boxPart ?? { kind: 'body' })
  }

  if (item.kind === 'commentBox' && hit.grab === 'GR-14') {
    return commentBoxMoveWrite(context, press, release, item.id, hit.boxPart?.kind === 'anchor')
  }

  if (item.kind !== 'task') return CONSUMED_ELSEWHERE

  const uid = item.taskUid
  const grab = grabTaskGroupOf(hit)
  switch (grab) {
    case 'GA-18':
      if (hasDraggedPastThreshold(press, release)) return markerPullWrite(context, press, release, uid)
      return CONSUMED_ELSEWHERE
    case 'GA-7':
    case 'GA-8':
      return slopeEndWrite(context, press, release, uid, grab)
    case 'GA-1':
    case 'GA-10':
    case 'GA-2':
    case 'GA-11':
      return planEndWrite(context, release, uid, grab === 'GA-1' || grab === 'GA-10')
    case 'GA-3':
    case 'GA-12':
    case 'GA-16':
    case 'GA-4':
    case 'GA-13': {
      return actualEndWrite(context, release, uid, grab)
    }
    case 'GA-5':
    case 'GA-21':
    case 'GA-6':
    case 'GA-22':
    case 'GA-17':
      return dummyReleaseWrite(context, release, uid, dummyHoldOf(grab))
    case 'GA-9':
    case 'GA-14':
    case 'GA-15':
      return changed(bodyMoveWrites(context, press, release, uid))
    case 'GA-20':
      return hasDraggedPastThreshold(press, release) ? resumeMarkWrite(context, release, uid) : CONSUMED_ELSEWHERE
    default:
      return CONSUMED_ELSEWHERE
  }
}

/** @purity pure */
function planEndWrite(context: InputContext, release: PointerInput, uid: number, isStartHeld: boolean): TranslatedInput {
  const task = taskInContext(context, uid)
  if (task === null) return CONSUMED_ELSEWHERE
  if (dayOf(task.start) === null || dayOf(task.finish) === null) return CONSUMED_ELSEWHERE
  const isMilestone = task.milestone === true
  const text = isStartHeld || isMilestone ? releasedText(context, release, isStartHeld ? 'start' : 'finish', isMilestone) : releasedPlanFinishText(context, release)
  if (text === null) return CONSUMED_ELSEWHERE
  const released = isMilestone ? text : heldApartText(context, text, isStartHeld ? task.finish : task.start, isStartHeld)
  // Why: an end dragged past the other is not clamped; IV-10 is `editTask`'s, so every caller gets one answer.
  return changed([
    {
      type: 'editTask',
      taskUid: uid,
      set: { start: isStartHeld ? released : task.start, finish: isStartHeld ? task.finish : released },
    },
  ])
}

/** @purity pure */
function resumeMarkWrite(context: InputContext, release: PointerInput, uid: number): TranslatedInput {
  const task = taskInContext(context, uid)
  const dropped = dayAtX(context.layout, release.x)
  if (task === null || dropped === null) return CONSUMED_ELSEWHERE
  // Why: unreachable: PS-1, FR-011, PV-2, GO-6 and GO-7 never leave a started Task without a last day.
  const lastDay = actualLastDay(task, projectOf(scheduleDataOf(context)))
  if (task.actualStart === undefined || lastDay === null) return CONSUMED_ELSEWHERE
  const earliest = dayShifted(lastDay, 1)
  const resume = compareDay(dropped, earliest) < 0 ? earliest : dropped
  const project = projectOf(scheduleDataOf(context))
  return changed([{
    type: 'setTaskProgressStatus', taskUid: uid, progressStatus: 'suspendedWithResumeDate', actualStart: task.actualStart,
    actualStop: textOfFinishSide(lastDay, project), plannedResume: textOfStartSide(resume, project, task.milestone === true),
  }])
}

// Spec: EL-18, MK-13, IMPS-2340
// Trap: judged above MK-13 and every grab row; judged by the caller alone, a Task body's second press opens its name.
/** @purity pure */
function grabbedHitOf(press: PointerPress, release: PointerInput, context: InputContext): Hit | null {
  return isSwallowedSecondPress(press, release, context) ? null : press.hit
}

// Spec: MK-13, IMPS-1522
/** @purity pure */
function doubleClickOf(hit: Hit): TranslatedInput | null {
  const item = hit.item
  if (item.kind !== 'task') return null
  if (hit.grab === 'GR-10' || MK_13_GRAB_TASK_GROUPS.has(hit.grab)) {
    return acted({ kind: 'editInPlace', target: { kind: 'taskName', uid: item.taskUid } })
  }
  if (hit.grab === 'GR-11') {
    return acted({ kind: 'editInPlace', target: { kind: 'assignee', uid: item.taskUid } })
  }
  return null
}

// Spec: PE-12, EL-18
/** @purity pure */
export function isContinuationMarkClick(press: PointerPress, release: PointerInput): boolean {
  if (press.hit === null || press.hit.grab !== 'GA-24') return false
  return press.at.clickCount === 1 && !hasDraggedPastThreshold(press, release)
}

// Spec: PE-12, EL-10, EL-11, EL-12, EL-16, EL-21, UN-8, UN-14
// Why: the geometry judged EL-1, EL-2 and EL-20 when it drew the mark; the far end is read off it, never judged again.
/** @purity pure */
function continuationSend(context: InputContext, item: Hit['item']): TranslatedInput {
  if (item.kind !== 'dependency') return CONSUMED_ELSEWHERE
  const line = context.geometry.dependencies.find(
    (one) =>
      one.predecessorUid === item.predecessorUid &&
      one.successorUid === item.successorUid &&
      one.continuation !== null,
  )
  const continuation = line === undefined ? null : line.continuation
  if (continuation === null) return CONSUMED_ELSEWHERE
  const far = continuation.far
  const landingMarked = {
    predecessorUid: item.predecessorUid,
    successorUid: item.successorUid,
    landedTaskUid: continuation.farUid,
  }
  const isDownOut = far.foldedRowId !== null || far.unplacedTaskGroupDepth !== null || !far.isDownInTaskGroupPlace
  const sent =
    far.isAcrossInTaskGroupLanes && !isDownOut
      ? CONSUMED_ELSEWHERE
      : changedInOrder([farTaskGroupRevealWrites(context, far.foldedRowId), farEndSendWrites(context, far, isDownOut)])
  return { ...sent, landingMarked }
}

// Spec: EL-21, SJ-2, T-328
/** @purity pure */
function farTaskGroupRevealWrites(context: InputContext, foldedRowId: string | null): readonly DocumentCommand[] {
  if (foldedRowId === null) return []
  return treeWritesOf(context, { type: 'taskGroupRevealAsked', revealTargetId: foldedRowId })
}

// Spec: EL-11, EL-12, FR-046, AM-16, OP-10
/** @purity pure */
function farEndSendWrites(
  context: InputContext,
  far: FarEndGeometry,
  isDownOut: boolean,
): readonly DocumentCommand[] {
  const held = heldScrollAnchorOf(settingsOf(context.document))
  const area = context.regions.taskGroupLanes
  const isSeated = isPlaceSeatedIn(context)
  const kept = isSeated ? held : scrolledAnchor(context, 0, 0)
  const across = far.isAcrossInTaskGroupLanes ? kept : dayAnchorAt(context, far.middleX - area.width / 2)
  const to: ScrollAnchor = {
    scrollDate: across.scrollDate,
    scrollDateFraction: across.scrollDateFraction,
    scrollTaskGroupId: isDownOut ? far.taskGroupId : kept.scrollTaskGroupId,
    scrollTaskGroupFraction: isDownOut ? 0 : kept.scrollTaskGroupFraction,
  }
  const unplacedTaskGroupDepth = far.foldedRowId === null ? far.unplacedTaskGroupDepth : null
  const zoom = farEndZoomWrites(context, unplacedTaskGroupDepth, context.isPictureAtStoredZoom ?? isSeated)
  return isScrollPositionInForce(context, to) ? zoom : [...zoom, scrollPositionWrite(to)]
}

// Spec: EL-10, UN-8, OP-10
/** @purity pure */
function farEndZoomWrites(
  context: InputContext,
  unplacedTaskGroupDepth: number | null,
  isAtStoredZoom: boolean,
): readonly DocumentCommand[] {
  // Why: a picture drawn at the fit (OP-10) stores no zoom; the drawn zoom goes with the place so it stays.
  if (unplacedTaskGroupDepth === null && isAtStoredZoom) return []
  const drawnZoom = zoomOnScreen(context)
  if (unplacedTaskGroupDepth === null) return zoomSetOf(drawnZoom.x, drawnZoom.y)
  const depth = Math.max(drawnZoom.depth, unplacedTaskGroupDepth)
  const to = { ratio: drawnZoom.y, depth }
  return verticalZoomSetOf(drawnZoom.x, to)
}

// Spec: PE-8, PE-10
// Why: read from the picture drawn at the press: the held picture already draws the pull, the document does not.
/** @purity pure */
function markerPullRow(context: InputContext, press: PointerPress, uid: number): 'PE-8' | 'PE-10' {
  const drawn = (press.geometryAtPress ?? context.geometry).tasks.find((one) => one.taskUid === uid)
  const task = taskInContext(context, uid)
  if (drawn === undefined || task === null) return 'PE-10'
  if (drawn.shapeKind !== 'rectangle' && drawn.shapeKind !== 'chevron') return 'PE-10'
  const marker = drawn.marker
  if (marker === null) return 'PE-10'
  const state = progressStatus(task)
  if (state === 'notStarted' && drawn.actual === null) {
    const inks = drawn.dummies.map((one) => one.ink.x + one.ink.width)
    return inks.length > 0 && marker.center.x >= Math.max(...inks) ? 'PE-8' : 'PE-10'
  }
  if (state === 'suspendedWithoutResumeDate' || state === 'suspendedWithResumeDate') return 'PE-10'
  const bar = drawn.actual
  const rightEdge = bar === null ? null : rightEdgeOfBar(bar)
  return rightEdge !== null && marker.center.x >= rightEdge ? 'PE-8' : 'PE-10'
}

/** @purity pure */
function rightEdgeOfBar(bar: BarGeometry): number | null {
  if (bar.form === 'line') return Math.max(bar.from.x, bar.to.x)
  const xs = bar.points.map((one) => one.x)
  return xs.length === 0 ? null : Math.max(...xs)
}

// Spec: GO-3, GO-4, GO-5, PE-3, PE-7
/** @purity pure */
function actualEndWrite(
  context: InputContext,
  release: PointerInput,
  uid: number,
  grab: ActualEndHold,
): TranslatedInput {
  const held = releasedTaskOf(context, release, uid)
  const write = held === null ? null : actualEndCommand(context, uid, held.task, grab, held.released)
  return write === null ? CONSUMED_ELSEWHERE : changed([write])
}

type DummyHold = Extract<DocumentCommand, { readonly type: 'beginTaskActual' }>['grabbedPoint']

// Spec: IMPS-437
/** @purity pure */
function dummyHoldOf(grab: 'GA-5' | 'GA-6' | 'GA-17' | 'GA-21' | 'GA-22'): DummyHold {
  switch (grab) {
    case 'GA-5':
      return 'barDummyStart'
    case 'GA-6':
      return 'barDummyFinish'
    case 'GA-17':
      return 'milestoneDummy'
    case 'GA-21':
      return 'arrowDummyStart'
    case 'GA-22':
      return 'arrowDummyFinish'
  }
}

/** @purity pure */
function taskInContext(context: InputContext, uid: number): Task | null {
  return taskByUid(scheduleDataOf(context), uid)
}

/** @purity pure */
function releasedTaskOf(context: InputContext, release: PointerInput, uid: number):
  { readonly task: Task; readonly released: { readonly start: string; readonly finish: string } } | null {
  const task = taskInContext(context, uid)
  const released = task === null ? null : releasedPairOf(context, release, task)
  return task === null || released === null ? null : { task, released }
}

/** @purity pure */
function releasedPairOf(context: InputContext, release: PointerInput,
                        task: Task): { readonly start: string; readonly finish: string } | null {
  const start = releasedText(context, release, 'start', task.milestone === true)
  const finish = releasedText(context, release, 'finish', task.milestone === true)
  return start === null || finish === null ? null : { start, finish }
}

// Spec: GO-6, GO-7, GO-8, FR-103, T-378, IMPS-438
// Why: read as every other end is (releasedText): with time of day shown the snapped instant, never the day (DFC-2572).
/** @purity pure */
function dummyReleaseWrite(
  context: InputContext,
  release: PointerInput,
  uid: number,
  grab: DummyHold,
): TranslatedInput {
  const held = releasedTaskOf(context, release, uid)
  if (held === null) return CONSUMED_ELSEWHERE
  return changed([
    { type: 'beginTaskActual', taskUid: uid, grabbedPoint: grab, releasedPlace: held.released, snapMinutes: snapMinutesOfView(context) },
  ])
}

// Spec: GO-9, IMPS-2072
/** @purity pure */
function markerPullWrite(
  context: InputContext,
  press: PointerPress,
  release: PointerInput,
  uid: number,
): TranslatedInput {
  if (press.hit?.isPulled === true || markerPullRow(context, press, uid) === 'PE-10') return CONSUMED_ELSEWHERE
  const task = taskInContext(context, uid)
  if (task !== null && progressStatus(task) !== 'notStarted') {
    return actualEndWrite(context, release, uid, 'GA-4')
  }
  if (task === null || dayOf(task.start) === null) return CONSUMED_ELSEWHERE
  const finish = releasedPairOf(context, release, task)?.finish ?? null
  if (finish === null) return CONSUMED_ELSEWHERE
  const snapMinutes = snapMinutesOfView(context)
  const { grabbedPoint, releasedPlace } = markerPullActualOf(context.document, task, task.start, finish)
  return changed([{ type: 'beginTaskActual', taskUid: uid, grabbedPoint, releasedPlace, snapMinutes }])
}

// Spec: PE-1, PE-6, SL-1, SL-7, MK-16, IMPS-1648
// Why: the Selection's boxes go in the same bundle as its tasks, so one drag is one undo step (FR-031).
/** @purity pure */
function bodyMoveWrites(
  context: InputContext,
  press: PointerPress,
  release: PointerInput,
  uid: number,
): readonly DocumentCommand[] {
  const taskGroups = placedTaskGroupsByY(context.layout)
  const moving = movedTaskUids(context, uid, press)
  const boxes = isSelectionMoved(context, uid, press) ? selectedBoxesOf(context) : NO_BOXES
  const shift = bodyDayCount(context, press, release, uid)
  const crossed = clampedTaskGroupShift(context, taskGroups, moving, boxes, placedTaskGroupsCrossed(taskGroups, press.at.y, release.y))
  const commands: DocumentCommand[] = []
  for (const each of moving) {
    const task = taskInContext(context, each)
    if (task === null) continue
    const write = planMoveWrite(context, task, { press, release, dayCount: shift })
    if (write !== null) commands.push(write)
    const at = taskGroupIndexOfTask(context, taskGroups, each)
    const targetTaskGroup = at === null ? undefined : taskGroups[at + crossed]
    if (targetTaskGroup !== undefined && targetTaskGroup.taskGroupId !== taskGroupOfTask(context, each)) {
      commands.push({ type: 'moveTaskToTaskGroup', taskUid: each, taskGroupId: targetTaskGroup.taskGroupId })
    }
  }
  for (const box of boxes.highlightBoxes) {
    const write = highlightBoxShiftWrite(context, taskGroups, box, shift, crossed)
    if (write !== null) commands.push(write)
  }
  for (const box of boxes.commentBoxes) {
    const write = commentBoxShiftWrite(context, taskGroups, box, shift, crossed)
    if (write !== null) commands.push(write)
  }
  return commands
}

type ReleasedSide = 'start' | 'finish'

// Spec: IMPS-1602
// Why: a 00:00 boundary begins the start side's day, ends the finish side's (FR-103); a milestone's start is a finish (WT-5).
/** @purity pure */
function dayOfBoundary(boundary: number, side: ReleasedSide, isMilestone: boolean): CalendarDay {
  return dayOfInstant(side === 'start' && !isMilestone ? boundary : boundary - 1)
}

// Spec: GO-2, IMPS-1602, IMPS-1603
// Why: with time of day shown the nearest day boundary is read on the side (FR-103); hidden, the day column (SG-1).
/** @purity pure */
function releasedDay(context: InputContext, release: PointerInput, side: ReleasedSide, isMilestone: boolean): CalendarDay | null {
  const layout = context.layout
  if (!settingOr(settingsOf(context.document), 'isTimeOfDayVisible')) return dayAtX(layout, release.x)
  const boundary = snappedInstantAtX(layout, release.x, MINUTES_PER_CALENDAR_DAY)
  return boundary === null ? null : dayOfBoundary(boundary, side, isMilestone)
}

// Spec: FR-046, T-378, SG-1, SG-2, WT-4, IMPS-517, IMPS-518, IMPS-519, IMPS-520, IMPS-1604
/** @purity pure */
function releasedStatusDate(context: InputContext, release: PointerInput): string | null {
  const snap = snapMinutesOfView(context)
  if (snap === MINUTES_PER_CALENDAR_DAY) {
    const day = dayAtX(context.layout, release.x)
    return day === null ? null : textOfFinishSide(day, projectOf(scheduleDataOf(context)))
  }
  const instant = snappedInstantAtX(context.layout, release.x, snap)
  return instant === null ? null : textOfInstant(instant)
}

// Spec: GO-1, IMPS-1600, IMPS-1601, IMPS-1607
// Why: the released place as the text written; a whole-day unit keeps the day's default time of T-350.
/** @purity pure */
function releasedText(context: InputContext, release: PointerInput, side: ReleasedSide, isMilestone: boolean): string | null {
  const layout = context.layout
  const snap = snapMinutesOfView(context)
  if (snap === MINUTES_PER_CALENDAR_DAY) {
    const day = releasedDay(context, release, side, isMilestone)
    const project = projectOf(scheduleDataOf(context))
    if (day === null) return null
    return side === 'start' ? textOfStartSide(day, project, isMilestone) : textOfFinishSide(day, project)
  }
  const instant = snappedInstantAtX(layout, release.x, snap)
  return instant === null ? null : textOfInstant(instant)
}

const NOON_MINUTES = MINUTES_PER_CALENDAR_DAY / 2

// Spec: GO-2, IMPS-2361
// Why: the half of the day column decides, whether the time of day is shown or not (MS Project); the exact middle is the first half.
// Why: a non-working column has no half; a release anywhere in it is the end of that day, as before.
/** @purity pure */
function releasedPlanFinishText(context: InputContext, release: PointerInput): string | null {
  if (snapMinutesOfView(context) !== MINUTES_PER_CALENDAR_DAY) return releasedText(context, release, 'finish', false)
  const layout = context.layout
  const day = dayAtX(layout, release.x)
  if (day === null) return null
  const isLeftHalf = release.x - xFromDay(layout, day) <= layout.pxPerDay / 2
  return isLeftHalf && isWorkingDay(workingCalendarOf(scheduleDataOf(context)), day) ? textOfInstant(serialOfDay(day) * MINUTES_PER_CALENDAR_DAY + NOON_MINUTES) : textOfFinishSide(day, projectOf(scheduleDataOf(context)))
}

// Spec: IMPS-2362, T-378
// Why: a pull makes no plan of length 0; the released end stands one unit off the other end.
/** @purity pure */
function heldApartText(context: InputContext, released: string, other: string, isStartHeld: boolean): string {
  const within = workingCalendarOf(scheduleDataOf(context))
  const [at, otherAt] = [instantOnSide(within, released, isStartHeld ? 'start' : 'finish'), instantOnSide(within, other, isStartHeld ? 'finish' : 'start')]
  if (at === null || otherAt === null || at !== otherAt) return released
  const unit = snapMinutesOfView(context)
  return textOfInstant(isStartHeld ? otherAt - unit : otherAt + unit)
}

interface DragSpan {
  readonly press: PointerPress
  readonly release: PointerInput
  readonly dayCount: number
}

// Spec: PE-1, T-378, FR-103, IMPS-425, IMPS-426, IMPS-766, IMPS-1601
// Why: both ends move by the same elapsed time; the snap lands on the start, so the length in minutes is kept.
// Why: a day snap moves both ends by whole days and keeps the times; only a milestone keeps the day's default time (PE-6).
/** @purity pure */
function planMoveWrite(context: InputContext, task: Task, drag: DragSpan): DocumentCommand | null {
  const snap = snapMinutesOfView(context)
  const plan = plannedInstantsOf(workingCalendarOf(scheduleDataOf(context)), task)
  if (snap === MINUTES_PER_CALENDAR_DAY) {
    if (drag.dayCount === 0) return null
    if (task.milestone === true) return milestoneMoveWrite(context, task, drag.dayCount)
    if (plan === null) return null
    const shift = drag.dayCount * MINUTES_PER_CALENDAR_DAY
    return { type: 'editTask', taskUid: task.uid, set: { start: textOfInstant(plan[0] + shift), finish: textOfInstant(plan[1] + shift) } }
  }
  if (isDateKeepingDrag(drag.press)) return null
  if (plan === null) return null
  const [start, finish] = plan
  const shift = snappedStartShift(start, pulledMinutesOf(context, drag.press, drag.release), snap)
  if (shift === 0) return null
  return { type: 'editTask', taskUid: task.uid, set: { start: textOfInstant(start + shift), finish: textOfInstant(finish + shift) } }
}

// Spec: PE-6, GO-11, IMPS-1601, WT-5
// Why: a milestone lands on a day as a typed one does, so its shown day moves and takes the default finish time.
/** @purity pure */
function milestoneMoveWrite(context: InputContext, task: Task, dayCount: number): DocumentCommand | null {
  const day = shownDayOf(task.start)
  if (day === null) return null
  const moved = textOfTypedFinishSide(dayShifted(day, dayCount), projectOf(scheduleDataOf(context)))
  return { type: 'editTask', taskUid: task.uid, set: { start: moved, finish: moved } }
}

/** @purity pure */
function snappedStartShift(start: number, pulled: number, snap: number): number {
  return Math.round((start + pulled) / snap) * snap - start
}

/** @purity pure */
function pulledMinutesOf(context: InputContext, press: PointerPress, release: PointerInput): number {
  return ((release.x - press.at.x) / context.layout.pxPerDay) * MINUTES_PER_CALENDAR_DAY
}

// Spec: PE-1, CY-5, IMPS-1653, IMPS-1602, IMPS-1603
// Why: the grabbed Task's start is read before and after the pull the same way and the two days are subtracted; every moved item takes that one count.
// Why: a milestone's diamond can straddle two day columns, so its count runs from its own day, not the grabbed column (IMPS-1601).
// Why: a release in the pressed column crosses no day, so the dates stay (PE-6 downwards), even on the diamond's left half.
/** @purity pure */
function bodyDayCount(context: InputContext, press: PointerPress, release: PointerInput, uid: number): number {
  const dragged = draggedDayCount(context, press, release)
  const snap = snapMinutesOfView(context)
  const task = taskInContext(context, uid)
  if (isDateKeepingDrag(press)) return 0
  if (snap !== MINUTES_PER_CALENDAR_DAY || task === null) return dragged
  const isTimeShown = settingOr(settingsOf(context.document), 'isTimeOfDayVisible')
  if (task.milestone === true) return dragged === 0 ? 0 : milestoneDayCount(context, release, task) ?? dragged
  // Why: hidden, the body is drawn on whole day columns, so its start column moves by the columns the pointer crossed (IMPS-1603).
  const plan = plannedInstantsOf(workingCalendarOf(scheduleDataOf(context)), task)
  if (!isTimeShown || plan === null) return dragged
  const dayOfStart = (start: number): number => serialOfDay(dayOfBoundary(Math.round(start / MINUTES_PER_CALENDAR_DAY) * MINUTES_PER_CALENDAR_DAY, 'start', false))
  return dayOfStart(plan[0] + pulledMinutesOf(context, press, release)) - dayOfStart(plan[0])
}

// Spec: IMPS-1601, IMPS-1603
// Why: wherever in a day column it is let go, the count is to that day, with the time of day shown too.
/** @purity pure */
function milestoneDayCount(context: InputContext, release: PointerInput, milestone: Task): number | null {
  const released = dayAtX(context.layout, release.x)
  const day = shownDayOf(milestone.start)
  return released === null || day === null ? null : serialOfDay(released) - serialOfDay(day)
}

/** @purity pure */
function draggedDayCount(context: InputContext, press: PointerPress, release: PointerInput): number {
  return isDateKeepingDrag(press) ? 0 : dayShift(context, press.at.x, release.x)
}

/** @purity pure */
function taskGroupIndexOfTask(
  context: InputContext,
  taskGroups: readonly TaskGroupPlacement[],
  uid: number,
): number | null {
  return placedTaskGroupIndexOf(taskGroups, taskGroupOfTask(context, uid))
}

/** @purity pure */
export function placedTaskGroupIndexOf(taskGroups: readonly TaskGroupPlacement[], taskGroupId: string | null): number | null {
  if (taskGroupId === null) return null
  const at = taskGroups.findIndex((one) => one.taskGroupId === taskGroupId)
  return at < 0 ? null : at
}

/** @purity pure */
export function orderedDays(start: CalendarDay, end: CalendarDay): { readonly early: CalendarDay; readonly late: CalendarDay } {
  return compareDay(start, end) <= 0 ? { early: start, late: end } : { early: end, late: start }
}

// Spec: PE-1, SL-7, IMPS-1650, IMPS-1651
// Why: one shift for the whole selection: a per-item clamp would spread a selection that
// started a task group apart, and the table asks for the same number of task groups for all of them.
/** @purity pure */
function clampedTaskGroupShift(
  context: InputContext,
  taskGroups: readonly TaskGroupPlacement[],
  moving: readonly number[],
  boxes: SelectedBoxes,
  asked: number,
): number {
  const held: number[] = []
  for (const uid of moving) {
    const at = taskGroupIndexOfTask(context, taskGroups, uid)
    if (at !== null) held.push(at)
  }
  for (const box of boxes.highlightBoxes) {
    const span = highlightTaskGroupSpanOf(context, taskGroups, box)
    if (span !== null) held.push(span.upperAt, span.lowerAt)
  }
  for (const box of boxes.commentBoxes) {
    const at = placedTaskGroupIndexOf(taskGroups, freePointOf(box)?.taskGroupId ?? null)
    if (at !== null) held.push(at)
  }
  return shiftWithinTaskGroups(taskGroups, held, asked)
}

// Spec: CY-6
// Why: a held drag draws its result into the task groups, so a release is measured on the task groups the press saw.
/** @purity pure */
export function layoutAtPressOf(context: InputContext, press: PointerPress): InputContext['layout'] {
  const taskGroups = press.layoutRowsAtPress
  return taskGroups === undefined ? context.layout : { ...context.layout, taskGroups }
}

// Spec: PE-1, CY-6, IMPS-1650
/** @purity pure */
function shiftWithinTaskGroups(taskGroups: readonly TaskGroupPlacement[], held: readonly number[], asked: number): number {
  if (held.length === 0) return 0
  const room = { up: -Math.min(...held), down: taskGroups.length - 1 - Math.max(...held) }
  return Math.min(Math.max(asked, room.up), room.down)
}

// Spec: CY-5, PE-1, FR-103, T-378
// Why: the pressed task shifts as PE-1 shifts it, one amount for every copy; a null hit (isCopyDragPress bars it) reads columns.
/** @purity pure */
function copyShiftMinutes(context: InputContext, press: PointerPress, release: PointerInput): number {
  const item = press.hit?.item
  const task = item?.kind === 'task' ? taskInContext(context, item.taskUid) : null
  if (task === null) return draggedDayCount(context, press, release) * MINUTES_PER_CALENDAR_DAY
  const snap = snapMinutesOfView(context)
  if (snap === MINUTES_PER_CALENDAR_DAY) return bodyDayCount(context, press, release, task.uid) * MINUTES_PER_CALENDAR_DAY
  const plan = plannedInstantsOf(workingCalendarOf(scheduleDataOf(context)), task)
  if (isDateKeepingDrag(press) || plan === null) return 0
  return snappedStartShift(plan[0], pulledMinutesOf(context, press, release), snap)
}

// Spec: PTD-7, CY-3, CY-5, CY-6, CY-8, CY-9, CM-8, DU-1, FR-103, T-378, MK-15, IMPS-304, IMPS-305
// Why: one CM-8 with the landing is one undo step (FR-031); task groups count the chosen Tasks' copies, not CY-4's boxes.
/** @purity pure */
export function copyDragWrite(context: InputContext, press: PointerPress, release: PointerInput): TranslatedInput {
  if (!hasDraggedPastThreshold(press, release)) return CONSUMED_ELSEWHERE
  const schedule = scheduleDataOf(context)
  const sources = context.selection.items.flatMap((one) =>
    one.kind === 'task' && taskByUid(schedule, one.uid) !== null ? [one.uid] : [])
  const copied = [...new Set(sources)]
  const taskGroups = placedTaskGroupsByY(layoutAtPressOf(context, press))
  const shiftMinutes = copyShiftMinutes(context, press, release)
  const heldTaskGroups = copied.flatMap((uid) => taskGroupIndexOfTask(context, taskGroups, uid) ?? [])
  const crossed = shiftWithinTaskGroups(taskGroups, heldTaskGroups, placedTaskGroupsCrossed(taskGroups, press.at.y, release.y))
  if (sources.length === 0 || (shiftMinutes === 0 && crossed === 0)) return CONSUMED_ELSEWHERE
  const taskGroupIdOf: Record<number, string> = {}
  for (const uid of copied) {
    const at = taskGroupIndexOfTask(context, taskGroups, uid)
    const targetTaskGroup = at === null ? undefined : taskGroups[at + crossed]
    if (targetTaskGroup !== undefined && targetTaskGroup.taskGroupId !== taskGroupOfTask(context, uid)) taskGroupIdOf[uid] = targetTaskGroup.taskGroupId
  }
  const copyUidOf = pastedUidsOf(schedule, sources)
  const picked = selectionOfAll(sources.flatMap(/** @purity pure */ (uid) => {
    const copy = copyUidOf.get(uid)
    return copy === undefined ? [] : [{ kind: 'task' as const, uid: copy }]
  }))
  const write: DocumentCommand = {
    type: 'pasteTasks',
    sourceTaskUids: sources,
    placement: { shiftMinutes, taskGroupIdBySourceTaskUid: taskGroupIdOf },
  }
  return acted({ kind: 'changeDocument', writes: [[write]], picked })
}

// Spec: HB-5
/** @purity pure */
function nearestPlacedTaskGroupBoundary(taskGroups: readonly TaskGroupPlacement[], y: number): number {
  let nearest = 0
  let nearestDistance = Number.POSITIVE_INFINITY
  for (let at = 0; at <= taskGroups.length; at++) {
    const above = taskGroups[at - 1]
    const below = taskGroups[at]
    const gapTop = above === undefined ? Number.NEGATIVE_INFINITY : above.y + above.height
    const gapBottom = below === undefined ? Number.POSITIVE_INFINITY : below.y
    const distance = Math.max(Math.min(gapTop, gapBottom) - y, 0, y - Math.max(gapTop, gapBottom))
    // Why: within 1e-9, not exact: a band of 24.0012px puts its middle a float step off either gap, and HB-5's tie takes the lower.
    if (distance <= nearestDistance + 1e-9) {
      nearest = at
      nearestDistance = distance
    }
  }
  return nearest
}

// Spec: MK-13, PR-21, PR-22, IMPS-1026
/** @purity pure */
function boxFieldTargetOf(item: Hit['item']): InPlaceTarget | null {
  if (item.kind === 'commentBox') return { kind: 'commentBoxText', id: item.id }
  if (item.kind === 'highlightBox') return { kind: 'highlightBoxStroke', id: item.id }
  return null
}

interface DraggedSides {
  readonly horizontal: 'left' | 'right' | null
  readonly vertical: 'top' | 'bottom' | null
}

// Spec: HB-7, HB-8, HB-9, HB-10, HB-11
// Why: a corner moves one side each way; a midpoint moves its one side and keeps the other direction (HB-7).
/** @purity pure */
export function draggedSidesOf(part: Extract<NonNullable<Hit['boxPart']>, { kind: 'corner' | 'edge' }>): DraggedSides {
  if (part.kind === 'corner') return { horizontal: part.horizontal, vertical: part.vertical }
  if (part.side === 'left' || part.side === 'right') return { horizontal: part.side, vertical: null }
  return { horizontal: null, vertical: part.side }
}

interface HeldRange {
  readonly taskGroups: readonly TaskGroupPlacement[]
  readonly upperAt: number
  readonly lowerAt: number
  readonly early: CalendarDay
  readonly late: CalendarDay
}

// Spec: HB-4, HB-5, HB-6, HB-7
/** @purity pure */
export function grabPointRange(
  held: HeldRange,
  sides: DraggedSides,
  atPointer: number,
  releaseY: number,
): {
  readonly upper: TaskGroupPlacement | undefined
  readonly lower: TaskGroupPlacement | undefined
  readonly left: CalendarDay
  readonly right: CalendarDay
} {
  const { taskGroups, upperAt, lowerAt, early, late } = held
  // Trap: Math.round sends a tie to the later day's boundary; Math.trunc or toFixed would not.
  const dayBoundary = Math.round(atPointer)
  const taskGroupBoundary = nearestPlacedTaskGroupBoundary(taskGroups, releaseY)
  const earlySerial = serialOfDay(early)
  const lateSerial = serialOfDay(late)
  let left = early
  let right = late
  let upper = taskGroups[upperAt]
  let lower = taskGroups[lowerAt]
  // Why: no one-day special case on the opposite edge; it would skip the two-day width.
  if (sides.horizontal === 'left') {
    left = dayFromSerial(Math.min(dayBoundary, lateSerial))
    right = dayBoundary > lateSerial ? dayFromSerial(dayBoundary - 1) : late
  } else if (sides.horizontal === 'right') {
    left = dayBoundary <= earlySerial ? dayFromSerial(dayBoundary) : early
    right = dayFromSerial(Math.max(dayBoundary - 1, earlySerial))
  }
  if (sides.vertical === 'top') {
    upper = taskGroupBoundary > lowerAt ? taskGroups[lowerAt] : taskGroups[taskGroupBoundary]
    lower = taskGroupBoundary > lowerAt ? taskGroups[taskGroupBoundary - 1] : taskGroups[lowerAt]
  } else if (sides.vertical === 'bottom') {
    upper = taskGroupBoundary <= upperAt ? taskGroups[taskGroupBoundary] : taskGroups[upperAt]
    lower = taskGroupBoundary <= upperAt ? taskGroups[upperAt] : taskGroups[taskGroupBoundary - 1]
  }
  return { upper, lower, left, right }
}

// Spec: GR-14, FR-100
// Why: a tip released within half a pixel of its point writes nothing, or unsaved edits rise (as DFC-2912).
/** @purity pure */
export function isReleasedInPlace(box: CommentBox, anchor: LeaderTarget, stood: Point, at: Point): boolean {
  return isSameLeaderTarget(box.leaderTarget, anchor) && Math.abs(at.x - stood.x) < 0.5 && Math.abs(at.y - stood.y) < 0.5
}

// Why: the same target, not the same point: two free points always match here, the half pixel above parts them.
/** @purity pure */
function isSameLeaderTarget(held: LeaderTarget, placed: LeaderTarget): boolean {
  if (held.type === 'task' && placed.type === 'task') {
    return held.taskUid === placed.taskUid && held.snapPart === placed.snapPart && held.snapPoint === placed.snapPoint
  }
  if (held.type === 'highlightBox' && placed.type === 'highlightBox') {
    return held.highlightBoxId === placed.highlightBoxId && held.snapPoint === placed.snapPoint
  }
  return held.type === placed.type
}

// Spec: IMPS-1585, IMPS-1586
/** @purity pure */
function snappedSlopeLength(pointed: number, stood: number, room: number, snap: number): number {
  const at = Math.min(Math.max(0, pointed), room)
  const below = Math.floor(at / snap) * snap
  const lengths = [below, below + snap, stood, room].filter((one) => one <= room)
  return lengths.reduce(/** @purity pure */ (best, one) => {
    const nearer = Math.abs(best - at) - Math.abs(one - at)
    return nearer > 0 || (nearer === 0 && one > best) ? one : best
  })
}

// Spec: FR-016, FR-103, T-378, FD-5, IMPS-1585, IMPS-1587, IMPS-1588, IMPS-1903, IMPS-1905, PE-11
// Why: an unset end stands at 0 and stays unset when it ends there; an explicit 0 draws flat.
/** @purity pure */
function slopeEndWrite(context: InputContext, press: PointerPress, release: PointerInput, uid: number, grab: 'GA-7' | 'GA-8'): TranslatedInput {
  const task = taskInContext(context, uid)
  const placed = taskPlacement(context.layout, uid)
  const planMinutes = task === null ? null : slopeRoomMinutesOf(workingCalendarOf(scheduleDataOf(context)), task)
  if (task === null || placed === null || planMinutes === null || release.x === press.at.x) return CONSUMED_ELSEWHERE
  const column = grab === 'GA-7' ? 'startSlopeElapsedMinutes' : 'finishSlopeElapsedMinutes'
  const other = grab === 'GA-7' ? task.grs.finishSlopeElapsedMinutes : task.grs.startSlopeElapsedMinutes
  const room = Math.max(0, planMinutes - (other ?? 0))
  const snap = snapMinutesOfView(context)
  const pulledPx = grab === 'GA-7' ? release.x - placed.x : placed.x + placed.width - release.x
  const stood = task.grs[column] ?? 0
  const minutes = snappedSlopeLength((pulledPx / context.layout.pxPerDay) * MINUTES_PER_CALENDAR_DAY, stood, room, snap)
  if (minutes === stood) return CONSUMED_ELSEWHERE
  return changed([{ type: 'editTask', taskUid: uid, set: { grs: { [column]: minutes } } }])
}

// Spec: SL-7, SL-4, MK-16, IMPS-1654
/** @purity pure */
function movedTaskUids(context: InputContext, grabbed: number, press: PointerPress): readonly number[] {
  if (!isSelectionMoved(context, grabbed, press)) return [grabbed]
  const uids: number[] = []
  for (const one of context.selection.items) {
    if (one.kind === 'task') uids.push(one.uid)
  }
  return isSelected(context.selection, { kind: 'task', uid: grabbed }) ? uids : [...uids, grabbed]
}

// Spec: SL-7, SL-4, MK-16
/** @purity pure */
function isSelectionMoved(context: InputContext, grabbed: number, press: PointerPress): boolean {
  const held: ItemRef = { kind: 'task', uid: grabbed }
  return isSelected(context.selection, held) || isDateKeepingDrag(press)
}

// Trap: reading LayoutInView.placements instead breaks a body drag: the layout already
// draws the Task under the pointer, so PE-1's guard cancels the move.
/** @purity pure */
function taskGroupOfTask(context: InputContext, uid: number): string | null {
  return taskInContext(context, uid)?.grs.taskGroupId ?? null
}
