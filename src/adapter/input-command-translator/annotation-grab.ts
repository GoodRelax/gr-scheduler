// File: InputCommandTranslator: a grabbed highlight box or comment box, released, as a shift, range or tip write.
// @unit      UF-282  (docs/spec/05-07-design.md, table T-075)
// @component InputCommandTranslator, layer Adapter (table T-062)
// @purity    pure

import {
  type CalendarDay,
  type CommentBox,
  dayOf,
  type HighlightBox,
  instantOf,
  type LeaderTarget,
  MINUTES_PER_CALENDAR_DAY,
  textOfInstant,
} from '../../entity/document-model/schedule/schedule'
import type { Hit } from '../../entity/layout-engine/item-hit-area/item-hit-area'
import { anchorSnapsOf, commentAnchorPointOf } from '../../entity/layout-engine/schedule-geometry/schedule-geometry'
import { snappedInstantAtX, type TaskGroupPlacement } from '../../entity/layout-engine/schedule-layout/schedule-layout'
import type { DocumentCommand } from '../../use-case/edit-document/edit-document'
import type { PointerInput } from './input-source'
import {
  boxById,
  changed,
  commentAnchorAt,
  compareDay,
  CONSUMED_ELSEWHERE,
  dayShift,
  dayShifted,
  dayTextOf,
  placedTaskGroupsCrossed,
  placedTaskGroupsByY,
  type InputContext,
  isAtOrAboveInTreeOrder,
  nothingToDo,
  pointerDaySerial,
  type PointerPress,
  scheduleDataOf,
  type TranslatedInput,
} from './input-command-translator'
import {
  draggedSidesOf,
  placedTaskGroupIndexOf,
  grabPointRange,
  isReleasedInPlace,
  layoutAtPressOf,
  orderedDays,
} from './item-grab'

export interface SelectedBoxes {
  readonly highlightBoxes: readonly HighlightBox[]
  readonly commentBoxes: readonly CommentBox[]
}

export const NO_BOXES: SelectedBoxes = { highlightBoxes: [], commentBoxes: [] }

// Spec: SL-1, SL-7, CY-4
/** @purity pure */
export function selectedBoxesOf(context: InputContext): SelectedBoxes {
  const schedule = scheduleDataOf(context)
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
export function highlightBoxShiftWrite(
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
export function freePointOf(box: CommentBox): FreePoint | null {
  return box.leaderTarget.type === 'freePoint' ? box.leaderTarget : null
}

// Spec: PE-1, SL-7, FR-019, CM-109, IMPS-830
// Why: the leader alone: the body stands off it (bodyOffsetPx), so it rides along with the moved point.
/** @purity pure */
export function commentBoxShiftWrite(
  context: InputContext,
  taskGroups: readonly TaskGroupPlacement[],
  box: CommentBox,
  days: number,
  crossed: number,
): DocumentCommand | null {
  const free = freePointOf(box)
  if (free === null) return null
  const stoodAt = instantOf(free.dateTime) ?? drawnFreeInstantOf(context, box)
  if (stoodAt === null) return null
  const at = placedTaskGroupIndexOf(taskGroups, free.taskGroupId)
  const targetTaskGroup = at === null ? undefined : taskGroups[at + crossed]
  const taskGroupId = targetTaskGroup === undefined ? free.taskGroupId : targetTaskGroup.taskGroupId
  if (days === 0 && taskGroupId === free.taskGroupId) return null
  const dateTime = days === 0 ? free.dateTime : textOfInstant(stoodAt + days * MINUTES_PER_CALENDAR_DAY)
  return { type: 'editCommentBox', commentBoxId: box.id, set: { leaderTarget: { ...free, dateTime, taskGroupId } } }
}

// Why: an unreadable date moves from where commentAnchorPointOf draws it (IMPS-830), so both read one formula.
/** @purity pure */
function drawnFreeInstantOf(context: InputContext, box: CommentBox): number | null {
  const around = { schedule: scheduleDataOf(context), layout: context.layout, snaps: [] }
  const stood = commentAnchorPointOf(around, box)
  return stood === null ? null : snappedInstantAtX(context.layout, stood.x, 1)
}

// Spec: GR-14, CM-110, HB-1, HB-2, HB-3, HB-4, HB-5, HB-6, HB-7, IMPS-1533, IMPS-1563, IMPS-1570, IMPS-1571
/** @purity pure */
export function highlightBoxRangeWrite(
  context: InputContext,
  press: PointerPress,
  release: PointerInput,
  id: string,
  part: NonNullable<Hit['boxPart']>,
): TranslatedInput {
  const box = boxById(scheduleDataOf(context).highlightBoxes ?? [], id)
  const start = dayOf(box === undefined ? null : box.firstDay)
  const end = dayOf(box === undefined ? null : box.lastDay)
  const taskGroups = placedTaskGroupsByY(context.layout)
  const span = box === undefined ? null : highlightTaskGroupSpanOf(context, taskGroups, box)
  if (box === undefined || start === null || end === null || span === null) return CONSUMED_ELSEWHERE
  // Why: only a comment box has an anchor and a leader; a highlight box holds a frame and eight grab points, and CM-110 writes neither.
  if (part.kind === 'anchor' || part.kind === 'leader') return CONSUMED_ELSEWHERE

  const { upperAt, lowerAt } = span
  const { early, late } = orderedDays(start, end)

  let upper: TaskGroupPlacement | undefined
  let lower: TaskGroupPlacement | undefined
  let left: CalendarDay
  let right: CalendarDay
  if (part.kind === 'body') {
    const days = dayShift(context, press.at.x, release.x)
    const crossed = placedTaskGroupsCrossed(taskGroups, press.at.y, release.y)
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
export function highlightTaskGroupSpanOf(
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
export function commentBoxMoveWrite(
  context: InputContext,
  press: PointerPress,
  release: PointerInput,
  id: string,
  isAnchor: boolean,
): TranslatedInput {
  const box = boxById(scheduleDataOf(context).commentBoxes ?? [], id)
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
  const around = { schedule: scheduleDataOf(context), layout, snaps: anchorSnapsOf(snapsFrom.tasks, snapsFrom.highlightBoxes) }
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
