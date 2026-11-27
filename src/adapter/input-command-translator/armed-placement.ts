// File: InputCommandTranslator: the armed state (table T-023b) applied to a range or the chosen Tasks.
// @unit      UF-99   (docs/spec/05-07-design.md, table T-075)
// @component InputCommandTranslator, layer Adapter (table T-062)
// @purity    pure

import {
  MINUTES_PER_CALENDAR_DAY,
  taskByUid,
  textOfFinishSide,
  textOfInstant,
  textOfStartSide,
  type CalendarDay,
} from '../../entity/document-model/schedule/schedule'
import { snappedInstantAtX, type TaskGroupPlacement } from '../../entity/layout-engine/schedule-layout/schedule-layout'
import {
  dependencyEndAtPointer,
  dependencyStartOfHit,
  grabSizesOf,
  itemAtPointer,
} from '../../entity/layout-engine/item-hit-area/item-hit-area'
import { taskUidsIn } from '../../entity/document-model/selection/selection'
import type { DocumentCommand } from '../../use-case/edit-document/edit-document'
import { armedOf } from '../../use-case/advance-screen-session/advance-screen-session'
import type { PointerInput } from './input-source'
import {
  CONSUMED_ELSEWHERE,
  armedByEntry,
  changed,
  changedAndCreated,
  commentAnchorAt,
  compareDay,
  dayAtX,
  hasDraggedPastThreshold,
  milestoneGlyphOf,
  nextIssuedUid,
  nothingToDo,
  snapMinutesOfView,
  taskGroupAtY,
  taskGroupRankById,
  taskShapeKindOf,
  NO_PROJECT,
  dayTextOf,
  type Armed,
  type InputContext,
  type TaskMilestoneGlyph,
  type TaskShapeKind,
  type PointerPress,
  type TranslatedInput,
} from './input-command-translator'

// Spec: FR-083
/** @purity pure */
export function commandFromArmingEntry(entry: string, context: InputContext): TranslatedInput {
  const armed = armedByEntry(entry)
  if (armed === null) return CONSUMED_ELSEWHERE
  if (context.selection.items.length === 0) return CONSUMED_ELSEWHERE

  // Why: a mixed selection is not filtered; CM-20 refuses the crossing and AG-3 keeps the bundle
  // atomic, while filtering here would decide a question no row decides.
  const commands: DocumentCommand[] = []
  for (const one of context.selection.items) {
    if (one.kind !== 'task') continue
    if (armed.kind === 'taskShapeArmed') {
      const shapeKind = taskShapeKindOf(armed.shapeKind)
      if (shapeKind !== null) commands.push({ type: 'editTaskStyle', taskUid: one.uid, set: { taskShape: shapeKind } })
      continue
    }
    if (armed.kind === 'milestoneShapeArmed') {
      const glyph = milestoneGlyphOf(armed.glyph)
      if (glyph === null) continue
      // Why: a milestone is the task's own MSPDI column, not a shape (CR-851); CM-106 refuses the mark on a bar.
      commands.push({ type: 'editTaskStyle', taskUid: one.uid, set: { milestoneShape: glyph } })
      continue
    }
  }
  return changed(commands)
}

// Spec: UC-004, FR-009
/** @purity pure */
export function commandFromDependencyDrag(
  release: PointerInput,
  press: PointerPress,
  context: InputContext,
): TranslatedInput {
  const from = dependencyStartOfHit(context.geometry, press.at.x, press.at.y, press.hit)
  if (from === null) return CONSUMED_ELSEWHERE
  const into = dependencyEndAtPointer(context.geometry, release.x, release.y, null)
  if (into === null) return CONSUMED_ELSEWHERE
  // Why: no `linkType` here; `edit-dependency.ts` maps the edges through T-018, a second entrance FR-009 refuses.
  return changed([
    {
      type: 'createDependency',
      predecessorUid: from.taskUid,
      successorUid: into.taskUid,
      predecessorSide: from.edge,
      successorSide: into.edge,
    },
  ])
}

// see FR-135, PTL-5, PTL-6, PTL-7, PTL-8, PTL-9, JDG-1138
// Why: one call holds every child's CM-18, so one refused child refuses them all and one undo step undoes them all.
/** @purity pure */
export function commandFromParentTaskDrag(
  release: PointerInput,
  press: PointerPress,
  context: InputContext,
): TranslatedInput {
  const from = press.hit?.item
  if (from === undefined || from.kind !== 'task' || !hasDraggedPastThreshold(press, release)) return CONSUMED_ELSEWHERE
  const into = itemAtPointer(context.geometry, release.x, release.y, grabSizesOf())?.item
  if (into === undefined || into.kind !== 'task') return CONSUMED_ELSEWHERE
  const parent = taskByUid(context.document.scheduleData, into.taskUid)
  if (parent === null) return CONSUMED_ELSEWHERE
  if (parent.milestone === true) return nothingToDo('milestoneCannotBeAParent')
  const chosen = taskUidsIn(context.selection)
  const children = chosen.includes(from.taskUid) ? chosen : [from.taskUid]
  return changed(children.map((uid): DocumentCommand => ({ type: 'editTask', taskUid: uid, set: { parentTaskUid: parent.uid } })))
}

// Spec: PTL-10, PTL-12, RS-70
/** @purity pure */
export function commandFromParentTaskLinkRelease(release: PointerInput, press: PointerPress): TranslatedInput {
  const item = press.hit?.item
  if (item === undefined || item.kind !== 'parentTaskLink' || hasDraggedPastThreshold(press, release)) return CONSUMED_ELSEWHERE
  return item.isStated ? CONSUMED_ELSEWHERE : nothingToDo('derivedParentCannotBePicked')
}

// Spec: AR-5, FR-019
/** @purity pure */
function commentBoxPlacement(context: InputContext, press: PointerPress): TranslatedInput {
  const placed = commentAnchorAt(context.layout, context.geometry, press.at.x, press.at.y)
  if (!('anchor' in placed)) return placed
  const id = context.newCommentBoxId
  return changedAndCreated([[{ type: 'createCommentBox', commentBoxId: id, leaderTarget: placed.anchor }]], { kind: 'commentBox', id })
}

type TaskShapeArmed = Extract<Armed, { readonly kind: 'taskShapeArmed' | 'milestoneShapeArmed' }>

interface ArmedDrag {
  readonly press: PointerPress
  readonly release: PointerInput
  readonly armed: TaskShapeArmed
}

interface DraggedDays {
  readonly from: CalendarDay
  readonly early: CalendarDay
  readonly late: CalendarDay
  readonly taskGroupId: string
  readonly dragged: boolean
}

// Spec: PTD-4, FR-001, TC-1, TC-3
/** @purity pure */
function createdTaskWrite(context: InputContext, drag: ArmedDrag, days: DraggedDays): TranslatedInput {
  const { armed } = drag
  const shape = createdShapeOf(armed)
  if (shape === null) return CONSUMED_ELSEWHERE
  const isMilestone = 'milestoneShape' in shape
  if (!isMilestone && !days.dragged) return nothingToDo('barShapeReleasedWithoutADrag')
  const project = context.document.scheduleData.project ?? NO_PROJECT
  const fine = createdSpanOnFineSnap(context, drag, isMilestone)
  const command: DocumentCommand = {
    type: 'createTask',
    ...shape,
    start: fine?.start ?? textOfStartSide(isMilestone ? days.from : days.early, project, isMilestone),
    finish: fine?.finish ?? textOfFinishSide(isMilestone ? days.from : days.late, project),
    taskGroupId: days.taskGroupId,
  }
  return changedAndCreated([[command]], { kind: 'task', uid: nextIssuedUid(context.document.scheduleData) })
}

// Spec: CM-6, AT-100, AT-101
// Why: createTask names exactly one of the two shapes; the milestone mark arrives with it, not in a second command.
/** @purity pure */
function createdShapeOf(
  armed: TaskShapeArmed,
): { readonly taskShape: TaskShapeKind } | { readonly milestoneShape: TaskMilestoneGlyph } | null {
  if (armed.kind === 'taskShapeArmed') {
    const taskShape = taskShapeKindOf(armed.shapeKind)
    return taskShape === null ? null : { taskShape }
  }
  const milestoneShape = milestoneGlyphOf(armed.glyph)
  return milestoneShape === null ? null : { milestoneShape }
}

// see FR-001, FR-103, T-378, JDG-2422
// Why: finer than a day the press and the release are snapped instants, as a grabbed end is; a pull inside one unit spans one unit.
/** @purity pure */
function createdSpanOnFineSnap(
  context: InputContext,
  drag: ArmedDrag,
  isMilestone: boolean,
): { readonly start: string; readonly finish: string } | null {
  const { press, release } = drag
  const snap = snapMinutesOfView(context)
  if (snap >= MINUTES_PER_CALENDAR_DAY) return null
  const from = snappedInstantAtX(context.layout, press.at.x, snap)
  const to = snappedInstantAtX(context.layout, release.x, snap)
  if (from === null || to === null) return null
  if (isMilestone) return { start: textOfInstant(from), finish: textOfInstant(from) }
  const isLeftward = release.x < press.at.x
  const early = from !== to ? Math.min(from, to) : isLeftward ? from - snap : from
  const late = from !== to ? Math.max(from, to) : isLeftward ? from : from + snap
  return { start: textOfInstant(early), finish: textOfInstant(late) }
}

// Spec: PTD-4, FR-001, FR-019
/** @purity pure */
export function commandFromArmed(
  release: PointerInput,
  press: PointerPress,
  context: InputContext,
): TranslatedInput {
  const armed = armedOf(context.screen.armModeState)
  if (armed === null) return CONSUMED_ELSEWHERE
  const from = dayAtX(context.layout, press.at.x)
  const to = dayAtX(context.layout, release.x)
  const taskGroup = taskGroupAtY(context.layout, press.at.y)
  if (from === null || to === null) return CONSUMED_ELSEWHERE
  const taskGroupId = taskGroup === null ? context.newTaskGroupId : taskGroup.taskGroupId
  const early = compareDay(from, to) <= 0 ? from : to
  const late = compareDay(from, to) <= 0 ? to : from
  const dragged = hasDraggedPastThreshold(press, release)

  if (armed.kind === 'taskShapeArmed' || armed.kind === 'milestoneShapeArmed') {
    return createdTaskWrite(context, { press, release, armed }, { from, early, late, taskGroupId, dragged })
  }

  if (armed.kind === 'commentBoxArmed') return commentBoxPlacement(context, press)

  if (armed.kind === 'highlightBoxArmed' && dragged) return highlightBoxPlacement(context, release, taskGroup, { early, late })
  return CONSUMED_ELSEWHERE
}

// Spec: PTD-4, FR-019
/** @purity pure */
function highlightBoxPlacement(
  context: InputContext,
  release: PointerInput,
  taskGroup: TaskGroupPlacement | null,
  days: Pick<DraggedDays, 'early' | 'late'>,
): TranslatedInput {
  const releaseTaskGroup = taskGroupAtY(context.layout, release.y)
  if (taskGroup === null || releaseTaskGroup === null) return nothingToDo('noTaskGroupToPutTheAnnotationOn')

  // Trap: rank task groups by tree order, not TaskGroupPlacement.y: once FR-098 pins a task group,
  // comparing y writes pairs IV-19 refuses.
  const rankById = taskGroupRankById((context.document.scheduleData.taskGroups ?? []))
  const pressRank = rankById.get(taskGroup.taskGroupId) ?? 0
  const releaseRank = rankById.get(releaseTaskGroup.taskGroupId) ?? 0
  const isPressAbove = pressRank <= releaseRank
  const top = isPressAbove ? taskGroup : releaseTaskGroup
  const bottom = isPressAbove ? releaseTaskGroup : taskGroup
  return changed([
    {
      type: 'createHighlightBox',
      highlightBoxId: context.newHighlightBoxId,
      firstDay: dayTextOf(days.early),
      lastDay: dayTextOf(days.late),
      firstTaskGroupId: top.taskGroupId,
      lastTaskGroupId: bottom.taskGroupId,
    },
  ])
}
