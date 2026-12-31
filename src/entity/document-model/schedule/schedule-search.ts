// File: Schedule: the tasks and comment boxes a search word finds, with the values of their columns.
// @unit      UF-178  (docs/spec/05-07-design.md, table T-075)
// @component Schedule, layer documentModel (table T-062)
// @purity    pure

import {
  dayOf,
  instantOf,
  MINUTES_PER_CALENDAR_DAY,
  textOfDayStart,
  textOfInstant,
  type CalendarDay,
  coveredDayReaderOf,
  finishSideDayOf,
} from './calendar-day'
import { instantOnSideReader, projectOf, startSideOf } from './working-calendar'
import { progressStatus } from './progress-status'
import type { ActualToPlannedDurationPercentOf, ProgressStatus } from './progress-status'
import { taskGroupNameOf, taskGroupPathReaderOf } from './task-group-names'
import type { CommentBox, HighlightBox, ScheduleData, Task } from './schedule-entities'
import { taskGroupRankById } from './schedule-invariants'
import { progressMarkerOf, type ProgressMarker } from './task-delay'

export type TaskSearchRow = {
  readonly taskUid: number
  readonly name: string
  readonly assigneeNames: readonly string[]
  readonly plannedStart: string | null
  readonly plannedFinish: string | null
  // Why: null only when the caller hands no UF-75 reader (a reader-free count of rows); every screen and Agent API row has it.
  readonly actualToPlannedDurationPercent: number | null
  readonly actualStart: string | null
  readonly actualFinish: string | null
  readonly progressStatus: ProgressStatus
  readonly progressMarker: ProgressMarker
  readonly milestone: boolean
  readonly rowPath: readonly string[]
  readonly taskGroupId: string | null
}

// Spec: SQ-11, SQ-12, SQ-13, FR-012
/** @purity pure */
function progressOf(task: Task, percentOf: ActualToPlannedDurationPercentOf | null):
  Pick<TaskSearchRow, 'actualToPlannedDurationPercent' | 'actualStart' | 'actualFinish'> {
  return {
    actualToPlannedDurationPercent: percentOf?.(task) ?? null,
    actualStart: task.actualStart ?? null,
    actualFinish: task.actualFinish ?? null,
  }
}

const NO_ROWS: readonly never[] = []

export type CommentBoxSearchRow = {
  readonly commentBoxId: string
  readonly text: string
  readonly taskGroupName: string
  readonly leaderTargetDay: string | null
  readonly taskGroupId: string | null
}

export type SearchRows = {
  readonly taskRows: readonly TaskSearchRow[]
  readonly commentBoxRows: readonly CommentBoxSearchRow[]
}

interface Ranked<T> {
  readonly row: T
  readonly rank: number
  readonly at: number | null
  readonly key: number | string
}

/** @purity pure */
function comparable(text: string): string {
  return text.normalize('NFKC').toLowerCase()
}

// Spec: SV-4
/** @purity pure */
export function isSearchWordFound(text: string, word: string): boolean {
  return comparable(text).includes(comparable(word))
}

/** @purity pure */
export function compareInstants(a: number | null, b: number | null): number {
  if (a !== null && b !== null) return a - b
  return a === b ? 0 : a === null ? 1 : -1
}

// Trap: a date without a time reads as 00:00 here; a Task column is read on its side (plannedStartInstantsOf).
/** @purity pure */
export function compareDates(left: string | null, right: string | null): number {
  return compareInstants(instantOf(left), instantOf(right))
}

// Spec: SV-8, SQ-3, FR-054, WT-5
/** @purity pure */
export function plannedStartInstantsOf(schedule: ScheduleData): ReadonlyMap<number, number | null> {
  const read = instantOnSideReader(schedule)
  return new Map((schedule.tasks ?? NO_ROWS).map((task) => [task.uid, read(task.start, startSideOf(task))]))
}

// Spec: SV-8
/** @purity pure */
function inDefaultOrder<T>(ranked: readonly Ranked<T>[]): readonly T[] {
  return [...ranked]
    .sort(
      (a, b) =>
        a.rank - b.rank ||
        compareInstants(a.at, b.at) ||
        (a.key < b.key ? -1 : a.key > b.key ? 1 : 0),
    )
    .map((one) => one.row)
}

// Spec: SQ-2
/** @purity pure */
export function assigneeNamesByTaskUid(schedule: ScheduleData): ReadonlyMap<number, readonly string[]> {
  const nameByResourceUid = new Map((schedule.resources ?? NO_ROWS).map((one) => [one.uid, one.name]))
  const names = new Map<number, string[]>()
  for (const assignment of schedule.assignments ?? NO_ROWS) {
    if (assignment.taskUid === undefined || assignment.resourceUid === undefined) continue
    const name = nameByResourceUid.get(assignment.resourceUid)
    if (name === undefined) continue
    const held = names.get(assignment.taskUid)
    if (held === undefined) names.set(assignment.taskUid, [name])
    else held.push(name)
  }
  return names
}

// Spec: SQ-4
/** @purity pure */
export function plannedFinishOf(task: Task): string {
  return task.milestone === true ? task.start : task.finish
}

const NOTHING_DIAGNOSED: ReadonlyMap<number, 'DG-1' | 'DG-2' | 'DG-3'> = new Map()

/** @purity pure */
function taskSearchRowOf(task: Task, assigneeNames: readonly string[],
                         place: Pick<TaskSearchRow, 'rowPath' | 'taskGroupId'>, progressMarker: ProgressMarker,
                         percentOf: ActualToPlannedDurationPercentOf | null): TaskSearchRow {
  return {
    taskUid: task.uid,
    name: task.name ?? '',
    assigneeNames,
    plannedStart: task.start,
    plannedFinish: plannedFinishOf(task),
    ...progressOf(task, percentOf),
    progressStatus: progressStatus(task),
    progressMarker,
    milestone: task.milestone === true,
    ...place,
  }
}

// Trap: read through ?.: a schedule built from a part of a document may carry no project, and then no row is late.
/** @purity pure */
function statusDayOf(schedule: ScheduleData): CalendarDay | null {
  return finishSideDayOf(schedule.project?.statusDate ?? null, projectOf(schedule))
}

// Spec: AT-218, AT-114, AT-61, AT-119
// Why: a snapped box stands in its target's task group (a highlight box's first); null when the target is gone.
/** @purity pure */
export function leaderTaskGroupIdOf(schedule: ScheduleData, box: CommentBox): string | null {
  const target = box.leaderTarget
  switch (target.type) {
    case 'freePoint':
      return target.taskGroupId
    case 'task':
      return (schedule.tasks ?? NO_ROWS).find((one) => one.uid === target.taskUid)?.grs.taskGroupId ?? null
    case 'highlightBox':
      return (schedule.highlightBoxes ?? NO_ROWS).find(holdsId(target.highlightBoxId))?.firstTaskGroupId ?? null
  }
}

// Spec: SV-4, T-331, SQ-5, SQ-14, IMPS-1858, IMPS-1860
/** @purity pure */
export function searchRowsOf(
  schedule: ScheduleData,
  word: string,
  diagnosed: ReadonlyMap<number, 'DG-1' | 'DG-2' | 'DG-3'> = NOTHING_DIAGNOSED,
  statusDate: CalendarDay | null = statusDayOf(schedule),
  percentOf: ActualToPlannedDurationPercentOf | null = null,
): SearchRows {
  const rankById = taskGroupRankById(schedule.taskGroups ?? NO_ROWS)
  const rankOf = (taskGroupId: string | null): number =>
    (taskGroupId === null ? undefined : rankById.get(taskGroupId)) ?? rankById.size
  const heldTaskGroup = (taskGroupId: string | null | undefined): string | null =>
    taskGroupId !== null && taskGroupId !== undefined && rankById.has(taskGroupId) ? taskGroupId : null
  const pathByTaskGroupId = new Map<string, readonly string[]>()
  const pathReader = taskGroupPathReaderOf(schedule)
  /** @purity pure */
  const pathOf = (taskGroupId: string | null): readonly string[] => {
    if (taskGroupId === null) return []
    const held = pathByTaskGroupId.get(taskGroupId) ?? pathReader(taskGroupId)
    pathByTaskGroupId.set(taskGroupId, held)
    return held
  }

  const assigneeNames = assigneeNamesByTaskUid(schedule)
  const startAt = plannedStartInstantsOf(schedule)
  const taskRows: Ranked<TaskSearchRow>[] = []
  for (const task of schedule.tasks ?? NO_ROWS) {
    const name = task.name ?? ''
    const names = assigneeNames.get(task.uid) ?? []
    if (!isSearchWordFound(name, word) && !names.some((one) => isSearchWordFound(one, word))) continue
    const taskGroupId = heldTaskGroup(task.grs.taskGroupId)
    const marker = progressMarkerOf(task, statusDate, diagnosed.get(task.uid), coveredDayReaderOf(schedule.project))
    const row = taskSearchRowOf(task, names, { rowPath: pathOf(taskGroupId), taskGroupId }, marker, percentOf)
    taskRows.push({ row, rank: rankOf(taskGroupId), at: startAt.get(task.uid) ?? null, key: task.uid })
  }

  const commentBoxRows: Ranked<CommentBoxSearchRow>[] = []
  for (const box of schedule.commentBoxes ?? NO_ROWS) {
    const text = box.text ?? ''
    if (!isSearchWordFound(text, word)) continue
    commentBoxRows.push(rankedCommentBox(box, text, heldTaskGroup(leaderTaskGroupIdOf(schedule, box)), schedule, rankOf))
  }

  return { taskRows: inDefaultOrder(taskRows), commentBoxRows: inDefaultOrder(commentBoxRows) }
}

// Spec: T-331, SV-8
/** @purity pure */
function rankedCommentBox(
  box: CommentBox,
  text: string,
  taskGroupId: string | null,
  schedule: ScheduleData,
  rankOf: (taskGroupId: string | null) => number,
): Ranked<CommentBoxSearchRow> {
  const shown = commentBoxShownDateOf(schedule, box)
  const row: CommentBoxSearchRow = {
    commentBoxId: box.id,
    text,
    taskGroupName: taskGroupId === null ? '' : taskGroupNameOf(schedule, taskGroupId),
    leaderTargetDay: shown,
    taskGroupId,
  }
  return { row, rank: rankOf(taskGroupId), at: instantOf(shown), key: box.id }
}

// Spec: FR-019, SQ-9, SJ-6, AT-218, IMPS-835
// Why: the one reading of the instant a tip stands at, read by the search row, the jump and the release; a snapped
// box holds no free point (AT-223), so a target that is gone gives no instant.
/** @purity pure */
export function commentBoxShownDateOf(schedule: ScheduleData, box: CommentBox): string | null {
  const target = box.leaderTarget
  if (target.type === 'freePoint') return target.dateTime
  const point = target.snapPoint
  const span = snappedSpanOf(schedule, box)
  if (span === null) return null
  const { left, right } = span
  if (point.includes('Left') || point === 'leftMiddle') return textOfInstant(left)
  if (point.includes('Right') || point === 'rightMiddle') return textOfInstant(right)
  return textOfInstant(Math.round((left + right) / 2))
}

type Span = { readonly left: number; readonly right: number }

/** @purity pure */
function holdsId(id: string | null): (box: HighlightBox) => boolean {
  return (box) => box.id === id
}

// Spec: FR-019, LF-15
/** @purity pure */
function snappedSpanOf(schedule: ScheduleData, box: CommentBox): Span | null {
  const target = box.leaderTarget
  if (target.type === 'task') return taskSpanOf(schedule, target.taskUid, target.snapPart === 'actualBar')
  if (target.type === 'highlightBox') return highlightSpanOf(schedule, target.highlightBoxId)
  return null
}

/** @purity pure */
function taskSpanOf(schedule: ScheduleData, taskUid: number, isActual: boolean): Span | null {
  const task = (schedule.tasks ?? NO_ROWS).find((one) => one.uid === taskUid)
  if (task === undefined) return null
  const left = instantOf(isActual ? (task.actualStart ?? task.start) : task.start)
  const right = task.milestone ? left : instantOf(isActual ? (task.actualFinish ?? task.finish) : task.finish)
  return left === null || right === null ? null : { left, right }
}

// Why: a highlight box is drawn from the start of its first day to the end of its last, so its right stands a day on.
/** @purity pure */
function highlightSpanOf(schedule: ScheduleData, highlightBoxId: string | null): Span | null {
  const highlight = (schedule.highlightBoxes ?? NO_ROWS).find(holdsId(highlightBoxId))
  const startDay = dayOf(highlight?.firstDay ?? null)
  const finishDay = dayOf(highlight?.lastDay ?? null)
  if (startDay === null || finishDay === null) return null
  const left = instantOf(textOfDayStart(startDay))
  const finishStart = instantOf(textOfDayStart(finishDay))
  return left === null || finishStart === null ? null : { left, right: finishStart + MINUTES_PER_CALENDAR_DAY }
}
