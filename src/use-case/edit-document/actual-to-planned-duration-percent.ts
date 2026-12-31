// File: EditDocument: the Actual to Planned Duration percent of a Task, from its dates and the project calendar.
// @unit      UF-75   (docs/spec/05-07-design.md, table T-075)
// @component EditDocument, layer UseCase (table T-062)
// @purity    pure

import {
  DaySpanTooWide,
  progressStatus,
  workingCalendarOf,
  workingTimeCounterOf,
  type ScheduleData,
  type Task,
  type WorkingCalendar,
  type WorkingTimeCounter,
} from '../../entity/document-model/schedule/schedule'

// Why: the one formula of FR-012 (IMPS-475, IMPS-476): the screen, readTasks, readSearchRows and the table filters and sorts
// all read the value through this unit, and the MSPDI PercentComplete of EX-31 is a different formula.
// Spec: FR-012, IMPS-416, IMPS-460, IMPS-461, IMPS-462, IMPS-473, IMPS-474, IMPS-475, IMPS-485, IMPS-486, IMPS-922
/** @purity pure */
function percentOn(count: WorkingTimeCounter, task: Task): number {
  if (progressStatus(task) === 'notStarted') return 0
  const span = count.plannedLengthMinutes(task)
  if (span === null) return 0
  if (span === 0) return task.actualFinish !== undefined ? 100 : 0
  // Trap: multiply before dividing: (23 / 40) * 100 is 57.49999999999999 and rounds to 57, not 58.
  return Math.max(0, Math.round(((count.actualLengthMinutes(task) ?? 0) * 100) / span))
}

// Why: a date outside table T-214 spans more days than the calendar walks; FR-023 refuses that document, so the value
// reads 0 instead of throwing while the screen draws (IV-14).
/** @purity pure */
function percentOrZero(count: WorkingTimeCounter, task: Task): number {
  try {
    return percentOn(count, task)
  } catch (error) {
    if (error instanceof DaySpanTooWide) return 0
    throw error
  }
}

// Spec: FR-012, IMPS-462, IMPS-463, IMPS-464, IMPS-468, IMPS-469, PI-9
/** @purity pure */
export function actualToPlannedDurationPercent(within: WorkingCalendar, task: Task): number {
  return percentOrZero(workingTimeCounterOf(within), task)
}

// Spec: FR-012, IMPS-476
// Why: one counter for the whole document, so the calendar index is built once, not once per Task (DFC-2472).
/** @purity pure */
export function actualToPlannedDurationPercentCounterOf(schedule: ScheduleData): (task: Task) => number {
  const count = workingTimeCounterOf(workingCalendarOf(schedule))
  return /** @purity pure */ (task) => percentOrZero(count, task)
}

const NO_TASKS: readonly Task[] = []

// Spec: FR-012, IMPS-465, IMPS-466, IMPS-467, RS-52
// Why: only an edit of the project calendar tells the count (RS-52); opening a document counts silently (IMPS-468).
/** @purity pure */
export function changedActualToPlannedDurationPercentTaskUids(before: ScheduleData, after: ScheduleData): readonly number[] {
  const readBefore = actualToPlannedDurationPercentCounterOf(before)
  const readAfter = actualToPlannedDurationPercentCounterOf(after)
  const beforeByUid = new Map((before.tasks ?? NO_TASKS).map((task) => [task.uid, task] as const))
  const changed: number[] = []
  for (const task of after.tasks ?? NO_TASKS) {
    const earlier = beforeByUid.get(task.uid)
    if (earlier !== undefined && readBefore(earlier) !== readAfter(task)) changed.push(task.uid)
  }
  return changed
}
