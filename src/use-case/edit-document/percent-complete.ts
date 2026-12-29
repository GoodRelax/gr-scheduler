// File: EditDocument: Reprices a Task's percent complete from its worked time of actual against its plan.
// @unit      UF-75   (docs/spec/05-07-design.md, table T-075)
// @component EditDocument, layer UseCase (table T-062)
// @purity    pure

import {
  DaySpanTooWide,
  workingCalendarOf,
  workingTimeCounterOf,
  type ScheduleData,
  type Task,
  type WorkingCalendar,
  type WorkingTimeCounter,
} from '../../entity/document-model/schedule/schedule'

// Spec: FR-012, FR-090, EX-5, IMPS-416, IMPS-462, IMPS-473, IMPS-474, IMPS-476, IMPS-485, IMPS-486, IMPS-922, IMPS-475
/** @purity pure */
function percentCompleteOf(count: WorkingTimeCounter, task: Task): number | undefined {
  const span = count.plannedLengthMinutes(task)
  if (span === null) return task.percentComplete
  if (span === 0) return task.actualFinish !== undefined ? 100 : 0
  // Trap: multiply before dividing: (23 / 40) * 100 is 57.49999999999999 and rounds to 57, not 58.
  return Math.round(((count.actualLengthMinutes(task) ?? 0) * 100) / span)
}

// Spec: FR-012, IMPS-463
/** @purity pure */
export function repriced(within: WorkingCalendar, task: Task): Task {
  return withPercentComplete(task, percentCompleteOf(workingTimeCounterOf(within), task))
}

/** @purity pure */
function withPercentComplete(task: Task, percentComplete: number | undefined): Task {
  if (percentComplete === task.percentComplete) return task
  if (percentComplete !== undefined) return { ...task, percentComplete }
  const { percentComplete: _dropped, ...rest } = task
  return rest
}

// Why: a date outside table T-214 spans more days than the calendar walks; FR-023 drops that Task (IV-14)
// right after the GRS JSON read, so its stored value is held instead of throwing before the check.
/** @purity pure */
function percentCompleteRecountedOrHeld(count: WorkingTimeCounter, task: Task): number | undefined {
  try {
    return percentCompleteOf(count, task)
  } catch (error) {
    if (error instanceof DaySpanTooWide) return task.percentComplete
    throw error
  }
}

export interface PercentCompleteRecount {
  readonly schedule: ScheduleData
  readonly movedTaskUids: readonly number[]
}

const NO_TASKS: readonly Task[] = []

// Spec: FR-012, IMPS-470, RS-52
/** @purity pure */
export function recountedPercentComplete(
  schedule: ScheduleData,
  datesForCounting?: {
    readonly workingCalendar: WorkingCalendar
    readonly taskWithDatesAsRead: (task: Task) => Task
    readonly fillsMissingPercentComplete?: boolean
  },
): PercentCompleteRecount {
  // Why: one counter for the whole pass, so the calendar index is built once, not once per Task (DFC-2472).
  const count = workingTimeCounterOf(datesForCounting?.workingCalendar ?? workingCalendarOf(schedule))
  const movedTaskUids: number[] = []
  let hasNewPercentCompleteValues = false

  const tasks: Task[] = (schedule.tasks ?? NO_TASKS).map(/** @purity non-pure */ (task) => {
    const taskForCounting = datesForCounting?.taskWithDatesAsRead(task) ?? task
    const percentComplete = percentCompleteRecountedOrHeld(count, taskForCounting)
    // Why: a finish before its start counts below 0; FR-023 drops that Task (IV-10), so it is not told.
    if (percentComplete !== undefined && percentComplete < 0) return task
    if (datesForCounting?.fillsMissingPercentComplete && task.percentComplete === undefined) {
      // Why: an absent percentComplete reads as 0 (AT-39), so storing a 0 for it would change what a save writes.
      if (percentComplete === undefined || percentComplete === 0) return task
      hasNewPercentCompleteValues = true
      return withPercentComplete(task, percentComplete)
    }
    if (percentComplete === (task.percentComplete ?? 0)) return task
    movedTaskUids.push(task.uid)
    return withPercentComplete(task, percentComplete)
  })

  // Trap: a new schedule reference signals a document change to document-change-plan.ts.
  if (movedTaskUids.length === 0 && !hasNewPercentCompleteValues) return { schedule, movedTaskUids }
  return { schedule: { ...schedule, tasks }, movedTaskUids }
}
