// File: InputCommandTranslator: a chart item released after a grab into writes (tables T-266, T-023d).
// @unit      UF-98   (docs/spec/05-07-design.md, table T-075)
// @component InputCommandTranslator, layer Adapter (table T-062)
// @purity    pure

import {
  actualLastDay,
  actualMinutesOf,
  dayOf,
  dayOfInstant,
  instantOf,
  instantOnSide,
  plannedInstantsOf,
  MINUTES_PER_CALENDAR_DAY,
  planActualState,
  taskByUid,
  textOfDayStart,
  textOfFinishSide,
  textOfInstant,
  textOfStartSide,
  workingCalendarOf,
  type CalendarDay,
  type CommentBox,
  type HighlightBox,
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
  anchorSnapsOf,
  commentAnchorPointOf,
  type BarGeometry,
  type Point,
  type DrawnDependency,
} from '../../entity/layout-engine/schedule-geometry/schedule-geometry'
import {
  snappedInstantAtX,
  type TaskGroupPlacement,
} from '../../entity/layout-engine/schedule-layout/schedule-layout'
import { pastedUidsOf, type DocumentCommand } from '../../use-case/edit-document/edit-document'
import type { PointerInput } from './input-source'
import { treeWritesOf } from './task-group-tree-entrances'
import { verticalZoomSetOf, zoomOnScreen, zoomSetOf } from './zoom-and-fit'
import { isPlaceNamed } from '../../use-case/show-range/show-range'
import { markerPullActualOf } from '../../use-case/record-actuals/record-actuals'
import {
  CONSUMED_ELSEWHERE,
  acted,
  boxById,
  changed,
  changedInOrder,
  commentAnchorAt,
  compareDay,
  dayAnchorAt,
  dayAtX,
  dayFromSerial,
  dayShift,
  dayShifted,
  drawnTaskGroupsCrossed,
  drawnTaskGroupsOf,
  grabTaskGroupOf,
  hasDraggedPastThreshold,
  isAtOrAboveInTreeOrder,
  isDateKeepingDrag,
  snapMinutesOfView,
  isScrollPositionInForce,
  isSwallowedSecondPress,
  nothingToDo,
  placementAt,
  pointerDaySerial,
  scrolledAnchor,
  serialOfDay,
  type ActualEndHold,
  type InPlaceTarget,
  type InputContext,
  type PlacedPlanActual,
  type PointerPress,
  type TranslatedInput,
  NO_PROJECT,
  dayTextOf,
  heldScrollAnchorOf,
  scrollPositionWrite,
  settingsOf,
  type ScrollAnchor,
  settingOr,
} from './input-command-translator'

type FarEndGeometry = NonNullable<DrawnDependency['continuation']>['far']

const MK_13_GRAB_TASK_GROUPS: ReadonlySet<string> = new Set([
  'GA-3', 'GA-4', 'GA-5', 'GA-6', 'GA-9', 'GA-12', 'GA-13', 'GA-14',
  'GA-15', 'GA-16', 'GA-17', 'GA-21', 'GA-22', 'GR-14',
])

const PRESS_ONLY_GRAB_TASK_GROUPS: ReadonlySet<string> = new Set(['GA-1', 'GA-2', 'GA-10', 'GA-11'])

// Why: T-270 parts a press from a pull by S-208; an end grab reaches past its day column (PE-3, PE-11); a fade grab has no threshold (IMPS-1587).
/** @purity pure */
function isPressInPlace(grab: string, press: PointerPress, release: PointerInput): boolean {
  const isPressOnly = MK_13_GRAB_TASK_GROUPS.has(grab) || PRESS_ONLY_GRAB_TASK_GROUPS.has(grab)
  return isPressOnly && !hasDraggedPastThreshold(press, release)
}

// Spec: T-023d, MK-13, GO-10, IMPS-517, IMPS-1678, GO-1, GO-2, IMPS-1599, IMPS-1646, IMPS-1652, IMPS-1656, PE-13, PE-3, IMPS-457, IMPS-1733, IMPS-1658
/** @purity pure */
export function commandFromGrab(
  release: PointerInput,
  press: PointerPress,
  context: InputContext,
): TranslatedInput {
  const hit = grabbedHitOf(press, context)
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
      return fadeEndWrite(context, release, uid, grab)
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
  const released = releasedText(context, release, isStartHeld ? 'start' : 'finish', task.milestone === true)
  if (released === null) return CONSUMED_ELSEWHERE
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
  const task = taskByUid(context.document.scheduleData, uid)
  const dropped = dayAtX(context.layout, release.x)
  if (task === null || dropped === null) return CONSUMED_ELSEWHERE
  // Why: unreachable: PS-1, FR-011, PV-2, GO-6 and GO-7 never leave a started Task without a last day.
  const lastDay = actualLastDay(task)
  if (task.actualStart === undefined || lastDay === null) return CONSUMED_ELSEWHERE
  const earliest = dayShifted(lastDay, 1)
  const resume = compareDay(dropped, earliest) < 0 ? earliest : dropped
  const project = context.document.scheduleData.project ?? NO_PROJECT
  return changed([{
    type: 'setTaskProgressStatus', taskUid: uid, progressStatus: 'suspendedWithResumeDate', actualStart: task.actualStart,
    stop: textOfFinishSide(lastDay, project), resume: textOfStartSide(resume, project, task.milestone === true),
  }])
}

// Spec: EL-18, MK-13
// Trap: judged above MK-13 and every grab row; judged by the caller alone, a Task body's second press opens its name.
/** @purity pure */
function grabbedHitOf(press: PointerPress, context: InputContext): Hit | null {
  return isSwallowedSecondPress(press, context) ? null : press.hit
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
  const isDownOut = far.foldedRowId !== null || far.undrawnTaskGroupDepth !== null || !far.isDownInTaskGroupPlace
  const sent =
    far.isAcrossInTaskGroupArea && !isDownOut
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
  const area = context.regions.taskGroupArea
  const isSeated = isPlaceNamed(context.document.scheduleData, held.scrollDate, held.scrollTaskGroupId)
  const kept = isSeated ? held : scrolledAnchor(context, 0, 0)
  const across = far.isAcrossInTaskGroupArea ? kept : dayAnchorAt(context, far.middleX - area.width / 2)
  const to: ScrollAnchor = {
    scrollDate: across.scrollDate,
    scrollDateFraction: across.scrollDateFraction,
    scrollTaskGroupId: isDownOut ? far.taskGroupId : kept.scrollTaskGroupId,
    scrollTaskGroupFraction: isDownOut ? 0 : kept.scrollTaskGroupFraction,
  }
  const undrawnTaskGroupDepth = far.foldedRowId === null ? far.undrawnTaskGroupDepth : null
  const zoom = farEndZoomWrites(context, undrawnTaskGroupDepth, context.isPictureAtStoredZoom ?? isSeated)
  return isScrollPositionInForce(context, to) ? zoom : [...zoom, scrollPositionWrite(to)]
}

// Spec: EL-10, UN-8, OP-10
/** @purity pure */
function farEndZoomWrites(
  context: InputContext,
  undrawnTaskGroupDepth: number | null,
  isAtStoredZoom: boolean,
): readonly DocumentCommand[] {
  // Why: a picture drawn at the fit (OP-10) stores no zoom; the drawn zoom goes with the place so it stays.
  if (undrawnTaskGroupDepth === null && isAtStoredZoom) return []
  const drawnZoom = zoomOnScreen(context)
  if (undrawnTaskGroupDepth === null) return [zoomSetOf(drawnZoom.x, drawnZoom.y)]
  const depth = Math.max(drawnZoom.depth, undrawnTaskGroupDepth)
  const to = { ratio: drawnZoom.y, depth }
  return [verticalZoomSetOf(drawnZoom.x, to)]
}

// Spec: PE-8, PE-10
// Why: read from the picture drawn at the press: the held picture already draws the pull, the document does not.
/** @purity pure */
function markerPullRow(context: InputContext, press: PointerPress, uid: number): 'PE-8' | 'PE-10' {
  const drawn = (press.geometryAtPress ?? context.geometry).tasks.find((one) => one.taskUid === uid)
  const task = taskByUid(context.document.scheduleData, uid)
  if (drawn === undefined || task === null) return 'PE-10'
  if (drawn.shapeKind !== 'rectangle' && drawn.shapeKind !== 'chevron') return 'PE-10'
  const marker = drawn.marker
  if (marker === null) return 'PE-10'
  const state = planActualState(task)
  if (state === 'notStarted' && drawn.actual === null) {
    const inks = drawn.dummies.map((one) => one.ink.x + one.ink.width)
    return inks.length > 0 && marker.center.x >= Math.max(...inks) ? 'PE-8' : 'PE-10'
  }
  if (state === 'suspendedResumeUnknown' || state === 'suspendedResumePlanned') return 'PE-10'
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
  if (held === null) return CONSUMED_ELSEWHERE
  const place = actualEndPlacement(held.task, grab, held.released)
  if (place === null) return CONSUMED_ELSEWHERE
  return changed([{ type: 'setTaskProgressStatus', taskUid: uid, ...snapFlooredPlacement(context, held.task, place) }])
}

// Spec: FR-011, IMPS-401, IMPS-402, IMPS-404, GO-3, GO-5, T-378
/** @purity pure */
function snapFlooredPlacement(context: InputContext, task: Task, place: PlacedPlanActual): PlacedPlanActual {
  const snap = snapMinutesOfView(context)
  if (snap >= MINUTES_PER_CALENDAR_DAY || task.milestone === true || place.actualStart === undefined) return place
  const column = place.actualFinish === undefined ? 'stop' : 'actualFinish'
  const last = place[column]
  const within = workingCalendarOf(context.document.scheduleData)
  const from = instantOnSide(within, place.actualStart, 'start')
  const to = last === undefined ? null : instantOnSide(within, last, 'finish')
  if (from === null || to === null || to >= from + snap || actualMinutesOf(within, from, to) < 0) return place
  return { ...place, [column]: textOfInstant(from + snap) }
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
  return taskByUid(context.document.scheduleData, uid)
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
  const task = taskByUid(context.document.scheduleData, uid)
  if (task !== null && planActualState(task) !== 'notStarted') {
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
  const taskGroups = drawnTaskGroupsOf(context.layout)
  const moving = movedTaskUids(context, uid, press)
  const boxes = isSelectionMoved(context, uid, press) ? selectedBoxesOf(context) : NO_BOXES
  const shift = bodyDayCount(context, press, release, uid)
  const crossed = clampedTaskGroupShift(context, taskGroups, moving, boxes, drawnTaskGroupsCrossed(taskGroups, press.at.y, release.y))
  const commands: DocumentCommand[] = []
  for (const each of moving) {
    const task = taskByUid(context.document.scheduleData, each)
    if (task === null) continue
    const write = planMoveWrite(context, task, { press, release, dayCount: shift })
    if (write !== null) commands.push(write)
    const at = taskGroupIndexOfTask(context, taskGroups, each)
    const landed = at === null ? undefined : taskGroups[at + crossed]
    if (landed !== undefined && landed.taskGroupId !== taskGroupOfTask(context, each)) {
      commands.push({ type: 'moveTaskToTaskGroup', taskUid: each, taskGroupId: landed.taskGroupId })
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
    return day === null ? null : textOfFinishSide(day, context.document.scheduleData.project ?? NO_PROJECT)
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
    const project = context.document.scheduleData.project ?? NO_PROJECT
    if (day === null) return null
    return side === 'start' ? textOfStartSide(day, project, isMilestone) : textOfFinishSide(day, project)
  }
  const instant = snappedInstantAtX(layout, release.x, snap)
  return instant === null ? null : textOfInstant(instant)
}

interface DragSpan {
  readonly press: PointerPress
  readonly release: PointerInput
  readonly dayCount: number
}

// Spec: PE-1, T-378, FR-103, IMPS-425, IMPS-426
// Why: both ends move by the same elapsed time; the snap lands on the start, so the length in minutes is kept.
/** @purity pure */
function planMoveWrite(context: InputContext, task: Task, drag: DragSpan): DocumentCommand | null {
  const project = context.document.scheduleData.project ?? NO_PROJECT
  const snap = snapMinutesOfView(context)
  if (snap === MINUTES_PER_CALENDAR_DAY) {
    const start = dayOf(task.start)
    const finish = dayOf(task.finish)
    if (start === null || finish === null || drag.dayCount === 0) return null
    const movedStart = textOfStartSide(dayShifted(start, drag.dayCount), project, task.milestone === true)
    const movedFinish = textOfFinishSide(dayShifted(finish, drag.dayCount), project)
    return { type: 'editTask', taskUid: task.uid, set: { start: movedStart, finish: movedFinish } }
  }
  if (isDateKeepingDrag(drag.press)) return null
  const plan = plannedInstantsOf(workingCalendarOf(context.document.scheduleData), task)
  if (plan === null) return null
  const [start, finish] = plan
  const shift = snappedStartShift(start, pulledMinutesOf(context, drag.press, drag.release), snap)
  if (shift === 0) return null
  return { type: 'editTask', taskUid: task.uid, set: { start: textOfInstant(start + shift), finish: textOfInstant(finish + shift) } }
}

/** @purity pure */
function snappedStartShift(start: number, pulled: number, snap: number): number {
  return Math.round((start + pulled) / snap) * snap - start
}

/** @purity pure */
function pulledMinutesOf(context: InputContext, press: PointerPress, release: PointerInput): number {
  return ((release.x - press.at.x) / context.layout.pxPerDay) * MINUTES_PER_CALENDAR_DAY
}

// Spec: IMPS-1653
// Why: the grabbed Task's start lands on the nearest day boundary (FR-103); every moved item takes that one count.
/** @purity pure */
function bodyDayCount(context: InputContext, press: PointerPress, release: PointerInput, uid: number): number {
  const dragged = draggedDayCount(context, press, release)
  const snap = snapMinutesOfView(context)
  const task = taskByUid(context.document.scheduleData, uid)
  if (isDateKeepingDrag(press)) return 0
  if (snap !== MINUTES_PER_CALENDAR_DAY || !settingOr(settingsOf(context.document), 'isTimeOfDayVisible') || task === null) return dragged
  const plan = plannedInstantsOf(workingCalendarOf(context.document.scheduleData), task)
  const startDay = dayOf(task.start)
  if (plan === null || startDay === null) return dragged
  const pulled = plan[0] + pulledMinutesOf(context, press, release)
  const boundary = Math.round(pulled / MINUTES_PER_CALENDAR_DAY) * MINUTES_PER_CALENDAR_DAY
  return serialOfDay(dayOfBoundary(boundary, 'start', task.milestone === true)) - serialOfDay(startDay)
}

interface SelectedBoxes {
  readonly highlightBoxes: readonly HighlightBox[]
  readonly commentBoxes: readonly CommentBox[]
}

const NO_BOXES: SelectedBoxes = { highlightBoxes: [], commentBoxes: [] }

// Spec: SL-1, SL-7, CY-4
/** @purity pure */
function selectedBoxesOf(context: InputContext): SelectedBoxes {
  const schedule = context.document.scheduleData
  const highlightBoxes: HighlightBox[] = []
  const commentBoxes: CommentBox[] = []
  for (const one of context.selection.items) {
    const highlight = one.kind === 'highlightBox' ? boxById(schedule.highlightBoxes ?? [], one.id) : undefined
    if (highlight !== undefined) highlightBoxes.push(highlight)
    const comment = one.kind === 'commentBox' ? boxById(schedule.commentBoxes ?? [], one.id) : undefined
    if (comment !== undefined) commentBoxes.push(comment)
  }
  return { highlightBoxes, commentBoxes }
}

// Spec: PE-1, SL-7, FR-019
// Why: the frame keeps its size: both dates by the same days, both task groups by the same task groups, as a GR-14 body drag does.
/** @purity pure */
function highlightBoxShiftWrite(
  context: InputContext,
  taskGroups: readonly TaskGroupPlacement[],
  box: HighlightBox,
  days: number,
  crossed: number,
): DocumentCommand | null {
  const start = dayOf(box.firstDay)
  const end = dayOf(box.lastDay)
  const span = highlightTaskGroupSpanOf(context, taskGroups, box)
  if (start === null || end === null || span === null || (days === 0 && crossed === 0)) return null
  const upper = taskGroups[span.upperAt + crossed]
  const lower = taskGroups[span.lowerAt + crossed]
  if (upper === undefined || lower === undefined) return null
  const { early, late } = orderedDays(start, end)
  return highlightRangeWrite(context, box, { upper, lower, left: dayShifted(early, days), right: dayShifted(late, days) })
}

type FreePoint = Extract<LeaderTarget, { readonly type: 'freePoint' }>

// Why: only a free leader stands on a date and a task group; a snapped one follows its target (CR-851).
/** @purity pure */
function freePointOf(box: CommentBox): FreePoint | null {
  return box.leaderTarget.type === 'freePoint' ? box.leaderTarget : null
}

// Spec: IMPS-830
// Why: a free point with no readable date stands at the document's start date, as commentGeometry draws it.
/** @purity pure */
function stoodDayOf(context: InputContext, free: FreePoint): CalendarDay | null {
  return dayOf(free.dateTime) ?? dayOf(context.document.scheduleData.project?.startDate)
}

// Spec: PE-1, SL-7, FR-019, CM-109
// Why: the leader alone: the body stands off it (bodyOffsetPx), so it rides along with the moved point.
/** @purity pure */
function commentBoxShiftWrite(
  context: InputContext,
  taskGroups: readonly TaskGroupPlacement[],
  box: CommentBox,
  days: number,
  crossed: number,
): DocumentCommand | null {
  const free = freePointOf(box)
  if (free === null) return null
  const stood = stoodDayOf(context, free)
  if (stood === null) return null
  const at = drawnTaskGroupIndexOf(taskGroups, free.taskGroupId)
  const landed = at === null ? undefined : taskGroups[at + crossed]
  const taskGroupId = landed === undefined ? free.taskGroupId : landed.taskGroupId
  if (days === 0 && taskGroupId === free.taskGroupId) return null
  const stoodAt = instantOf(free.dateTime) ?? instantOf(textOfDayStart(stood)) ?? 0
  const dateTime = days === 0 ? free.dateTime : textOfInstant(stoodAt + days * MINUTES_PER_CALENDAR_DAY)
  return { type: 'editCommentBox', commentBoxId: box.id, set: { leaderTarget: { ...free, dateTime, taskGroupId } } }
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
  return drawnTaskGroupIndexOf(taskGroups, taskGroupOfTask(context, uid))
}

/** @purity pure */
function drawnTaskGroupIndexOf(taskGroups: readonly TaskGroupPlacement[], taskGroupId: string | null): number | null {
  if (taskGroupId === null) return null
  const at = taskGroups.findIndex((one) => one.taskGroupId === taskGroupId)
  return at < 0 ? null : at
}

/** @purity pure */
function orderedDays(start: CalendarDay, end: CalendarDay): { readonly early: CalendarDay; readonly late: CalendarDay } {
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
    const at = drawnTaskGroupIndexOf(taskGroups, freePointOf(box)?.taskGroupId ?? null)
    if (at !== null) held.push(at)
  }
  return shiftWithinTaskGroups(taskGroups, held, asked)
}

// Spec: CY-6
// Why: a held drag draws its result into the task groups, so a release is measured on the task groups the press saw.
/** @purity pure */
function layoutAtPressOf(context: InputContext, press: PointerPress): InputContext['layout'] {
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
  const task = item?.kind === 'task' ? taskByUid(context.document.scheduleData, item.taskUid) : null
  if (task === null) return draggedDayCount(context, press, release) * MINUTES_PER_CALENDAR_DAY
  const snap = snapMinutesOfView(context)
  if (snap === MINUTES_PER_CALENDAR_DAY) return bodyDayCount(context, press, release, task.uid) * MINUTES_PER_CALENDAR_DAY
  const plan = plannedInstantsOf(workingCalendarOf(context.document.scheduleData), task)
  if (isDateKeepingDrag(press) || plan === null) return 0
  return snappedStartShift(plan[0], pulledMinutesOf(context, press, release), snap)
}

// Spec: PTD-7, CY-3, CY-5, CY-6, CY-8, CY-9, CM-8, DU-1, FR-103, T-378, MK-15, IMPS-304, IMPS-305
// Why: one CM-8 with the landing is one undo step (FR-031); task groups count the chosen Tasks' copies, not CY-4's boxes.
/** @purity pure */
export function copyDragWrite(context: InputContext, press: PointerPress, release: PointerInput): TranslatedInput {
  if (!hasDraggedPastThreshold(press, release)) return CONSUMED_ELSEWHERE
  const schedule = context.document.scheduleData
  const sources = context.selection.items.flatMap((one) =>
    one.kind === 'task' && taskByUid(schedule, one.uid) !== null ? [one.uid] : [])
  const copied = [...new Set(sources)]
  const taskGroups = drawnTaskGroupsOf(layoutAtPressOf(context, press))
  const shiftMinutes = copyShiftMinutes(context, press, release)
  const heldTaskGroups = copied.flatMap((uid) => taskGroupIndexOfTask(context, taskGroups, uid) ?? [])
  const crossed = shiftWithinTaskGroups(taskGroups, heldTaskGroups, drawnTaskGroupsCrossed(taskGroups, press.at.y, release.y))
  if (sources.length === 0 || (shiftMinutes === 0 && crossed === 0)) return CONSUMED_ELSEWHERE
  const taskGroupIdOf: Record<number, string> = {}
  for (const uid of copied) {
    const at = taskGroupIndexOfTask(context, taskGroups, uid)
    const landed = at === null ? undefined : taskGroups[at + crossed]
    if (landed !== undefined && landed.taskGroupId !== taskGroupOfTask(context, uid)) taskGroupIdOf[uid] = landed.taskGroupId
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
function nearestDrawnTaskGroupBoundary(taskGroups: readonly TaskGroupPlacement[], y: number): number {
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
function draggedSidesOf(part: Extract<NonNullable<Hit['boxPart']>, { kind: 'corner' | 'edge' }>): DraggedSides {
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
function grabPointRange(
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
  const taskGroupBoundary = nearestDrawnTaskGroupBoundary(taskGroups, releaseY)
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

// Spec: GR-14, CM-110, HB-1, HB-2, HB-3, HB-4, HB-5, HB-6, HB-7, IMPS-1533, IMPS-1563, IMPS-1570, IMPS-1571
/** @purity pure */
function highlightBoxRangeWrite(
  context: InputContext,
  press: PointerPress,
  release: PointerInput,
  id: string,
  part: NonNullable<Hit['boxPart']>,
): TranslatedInput {
  const box = boxById(context.document.scheduleData.highlightBoxes ?? [], id)
  const start = dayOf(box === undefined ? null : box.firstDay)
  const end = dayOf(box === undefined ? null : box.lastDay)
  const taskGroups = drawnTaskGroupsOf(context.layout)
  const span = box === undefined ? null : highlightTaskGroupSpanOf(context, taskGroups, box)
  if (box === undefined || start === null || end === null || span === null) return CONSUMED_ELSEWHERE
  // Why: a highlight box holds a frame and eight grab points only; the anchor and the leader
  // belong to a comment box, and CM-110 has no value to write for either.
  if (part.kind === 'anchor' || part.kind === 'leader') return CONSUMED_ELSEWHERE

  const { upperAt, lowerAt } = span
  const { early, late } = orderedDays(start, end)

  let upper: TaskGroupPlacement | undefined
  let lower: TaskGroupPlacement | undefined
  let left: CalendarDay
  let right: CalendarDay
  if (part.kind === 'body') {
    const days = dayShift(context, press.at.x, release.x)
    const crossed = drawnTaskGroupsCrossed(taskGroups, press.at.y, release.y)
    upper = taskGroups[upperAt + crossed]
    lower = taskGroups[lowerAt + crossed]
    left = dayShifted(early, days)
    right = dayShifted(late, days)
  } else {
    const atPointer = pointerDaySerial(context.layout, release.x)
    if (atPointer === null) return CONSUMED_ELSEWHERE
    const held = { taskGroups, upperAt, lowerAt, early, late }
    ;({ upper, lower, left, right } = grabPointRange(held, draggedSidesOf(part), atPointer, release.y))
  }
  if (upper === undefined || lower === undefined) return nothingToDo('noTaskGroupToPutTheAnnotationOn')
  return changedUnlessUnmoved(box, highlightRangeWrite(context, box, { upper, lower, left, right }))
}

// Spec: GR-14, CM-110, FR-100
/** @purity pure */
function changedUnlessUnmoved(box: HighlightBox, write: DocumentCommand): TranslatedInput {
  if (write.type !== 'editHighlightBox' || write.set === undefined) return changed([write])
  const { firstDay, lastDay, firstTaskGroupId, lastTaskGroupId } = write.set
  const isUnmoved =
    firstDay === box.firstDay && lastDay === box.lastDay &&
    firstTaskGroupId === box.firstTaskGroupId && lastTaskGroupId === box.lastTaskGroupId
  return isUnmoved ? CONSUMED_ELSEWHERE : changed([write])
}

// Spec: HB-3, FR-019
/** @purity pure */
function highlightTaskGroupSpanOf(
  context: InputContext,
  taskGroups: readonly TaskGroupPlacement[],
  box: HighlightBox,
): { readonly upperAt: number; readonly lowerAt: number } | null {
  const firstTaskGroup = context.layout.taskGroups[0]
  const lastTaskGroup = context.layout.taskGroups[context.layout.taskGroups.length - 1]
  if (firstTaskGroup === undefined || lastTaskGroup === undefined) return null
  // Trap: fall back to the first and last layout task groups exactly as highlightGeometry does, or the grabbed box is not the drawn one.
  const topAt = taskGroups.indexOf(taskGroups.find((taskGroup) => taskGroup.taskGroupId === box.firstTaskGroupId) ?? firstTaskGroup)
  const bottomAt = taskGroups.indexOf(taskGroups.find((taskGroup) => taskGroup.taskGroupId === box.lastTaskGroupId) ?? lastTaskGroup)
  return { upperAt: Math.min(topAt, bottomAt), lowerAt: Math.max(topAt, bottomAt) }
}

// Spec: CM-110, FR-019, WT-10, IMPS-1533
// Trap: normalize here, not in edit-annotation.ts: CM-110 checks no direction, so a reversed pair would be stored as dragged.
/** @purity pure */
function highlightRangeWrite(
  context: InputContext,
  box: HighlightBox,
  to: { readonly upper: TaskGroupPlacement; readonly lower: TaskGroupPlacement; readonly left: CalendarDay; readonly right: CalendarDay },
): DocumentCommand {
  const { upper, lower, left, right } = to
  const isUpperFirst = isAtOrAboveInTreeOrder(context, upper.taskGroupId, lower.taskGroupId)
  const isLeftFirst = compareDay(left, right) <= 0
  // Why: the beta range is whole days (ET-26), so no held time of day is kept (the old WT-10 text).
  return {
    type: 'editHighlightBox',
    highlightBoxId: box.id,
    set: {
      firstDay: dayTextOf(isLeftFirst ? left : right),
      lastDay: dayTextOf(isLeftFirst ? right : left),
      firstTaskGroupId: (isUpperFirst ? upper : lower).taskGroupId,
      lastTaskGroupId: (isUpperFirst ? lower : upper).taskGroupId,
    },
  }
}

// Spec: GR-14, CM-109, IMPS-1538, IMPS-1539
// Why: the body and the leader move the text box alone, so the comment keeps pointing at its task.
/** @purity pure */
function commentBoxMoveWrite(
  context: InputContext,
  press: PointerPress,
  release: PointerInput,
  id: string,
  isAnchor: boolean,
): TranslatedInput {
  const box = boxById(context.document.scheduleData.commentBoxes ?? [], id)
  if (box === undefined) return CONSUMED_ELSEWHERE
  if (isAnchor) return commentAnchorMoveWrite(context, press, release, box)
  const pull = { dx: release.x - press.at.x, dy: release.y - press.at.y }
  if (pull.dx === 0 && pull.dy === 0) return CONSUMED_ELSEWHERE
  const offset = box.bodyOffsetPx
  return changed([
    { type: 'editCommentBox', commentBoxId: id, set: { bodyOffsetPx: { dx: offset.dx + pull.dx, dy: offset.dy + pull.dy } } },
  ])
}

// Spec: GR-14, CM-109, RS-44, IMPS-1540, IMPS-1541, IMPS-1542, IMPS-1543
// Why: the leader and the body offset in one edit, one undo (FR-031): the leader alone would carry the box with it.
/** @purity pure */
function commentAnchorMoveWrite(
  context: InputContext,
  press: PointerPress,
  release: PointerInput,
  box: CommentBox,
): TranslatedInput {
  // Trap: the layout at the press, never context.geometry's comment boxes: a held drag draws the box already moved.
  const layout = layoutAtPressOf(context, press)
  const snapsFrom = context.geometry
  const around = { schedule: context.document.scheduleData, layout, snaps: anchorSnapsOf(snapsFrom.tasks, snapsFrom.highlightBoxes) }
  const stood = commentAnchorPointOf(around, box)
  if (stood === null) return CONSUMED_ELSEWHERE
  const placed = commentAnchorAt(layout, snapsFrom, release.x, release.y)
  if (!('anchor' in placed)) return placed
  const { anchor, at } = placed
  const offset = box.bodyOffsetPx
  if (isReleasedInPlace(box, anchor, stood, at)) return CONSUMED_ELSEWHERE
  const bodyOffsetPx = { dx: stood.x + offset.dx - at.x, dy: stood.y + offset.dy - at.y }
  return changed([{ type: 'editCommentBox', commentBoxId: box.id, set: { leaderTarget: anchor, bodyOffsetPx } }])
}

// Spec: GR-14, FR-100
// Why: a tip released within half a pixel of its point writes nothing, or unsaved edits rise (as DFC-2912).
/** @purity pure */
function isReleasedInPlace(box: CommentBox, anchor: LeaderTarget, stood: Point, at: Point): boolean {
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

// Spec: FR-016, FD-5, RV-6, IMPS-1585, IMPS-1587, IMPS-1588, IMPS-1903, IMPS-1905, PE-11
// Why: compared in days, not pixels -- the table forbids a drag threshold; an unset end released on the day it
// stood on stays unset instead of turning into an explicit 0, which draws flat.
/** @purity pure */
function fadeEndWrite(context: InputContext, release: PointerInput, uid: number, grab: 'GA-7' | 'GA-8'): TranslatedInput {
  const task = taskByUid(context.document.scheduleData, uid)
  const start = dayOf(task === null ? null : task.start)
  const finish = dayOf(task === null ? null : task.finish)
  const atPointer = pointerDaySerial(context.layout, release.x)
  if (task === null || start === null || finish === null || atPointer === null) return CONSUMED_ELSEWHERE
  const pulled =
    grab === 'GA-7' ? Math.round(atPointer - serialOfDay(start)) : Math.round(serialOfDay(finish) + 1 - atPointer)
  const days = clampedFadeDays(task, grab, pulled, serialOfDay(finish) - serialOfDay(start))
  const stood = (grab === 'GA-7' ? task.grs.startSlopeCalendarDays : task.grs.finishSlopeCalendarDays) ?? 0
  if (days === stood) return CONSUMED_ELSEWHERE
  return changed([
    grab === 'GA-7'
      ? { type: 'editTask', taskUid: uid, set: { grs: { startSlopeCalendarDays: days } } }
      : { type: 'editTask', taskUid: uid, set: { grs: { finishSlopeCalendarDays: days } } },
  ])
}

// Spec: FD-6, IV-12, IMPS-1586
/** @purity pure */
function clampedFadeDays(task: Task, grab: 'GA-7' | 'GA-8', pulled: number, span: number): number {
  const other = grab === 'GA-7' ? task.grs.finishSlopeCalendarDays : task.grs.startSlopeCalendarDays
  const room = span - (other ?? 0)
  return Math.min(Math.max(0, pulled), Math.max(0, room))
}

const ACTUAL_START_HOLDS: readonly ActualEndHold[] = ['GA-3', 'GA-12']

// Spec: GO-3, GO-4, GO-5
/** @purity pure */
function actualEndPlacement(
  task: Task,
  grab: ActualEndHold,
  released: { readonly start: string; readonly finish: string },
): PlacedPlanActual | null {
  const heldText = task.actualStart
  if (heldText === undefined || dayOf(heldText) === null) return null
  const isStartHeld = ACTUAL_START_HOLDS.includes(grab)
  // Why: an actual start not moved keeps its text as it stands (T-350 WT-10).
  const actualStart = isStartHeld || grab === 'GA-16' ? released.start : heldText
  // Why: GO-5 keeps the last day; the end holds put the released place itself, not a working day (GO-3).
  const lastDay = isStartHeld ? null : released.finish
  const lastDayColumn = planActualState(task) === 'finished' ? 'actualFinish' : 'stop'
  const moved: Task = lastDay === null
    ? { ...task, actualStart }
    : { ...task, actualStart, [lastDayColumn]: lastDay }
  return placementAt(moved)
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

// Trap: reading ScheduleLayout.placements instead breaks a body drag: the layout already
// draws the Task under the pointer, so PE-1's guard cancels the move.
/** @purity pure */
function taskGroupOfTask(context: InputContext, uid: number): string | null {
  return taskByUid(context.document.scheduleData, uid)?.grs.taskGroupId ?? null
}
