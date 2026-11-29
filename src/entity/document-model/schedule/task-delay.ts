// File: Schedule: whether a task is delayed, and by how many working days (table T-021b).
// @unit      UF-129  (docs/spec/05-07-design.md, table T-075)
// @component Schedule, layer documentModel (table T-062)
// @purity    pure

import { compareDays, dayOf, type CalendarDay } from './calendar-day'
import { planActualState } from './plan-actual-state'
import type { Task } from './schedule-entities'
import { workingDaysBetween, type WorkingCalendar } from './working-calendar'

// Spec: T-021b, IMPS-540, IMPS-513
/** @purity pure */
export function delayStart(task: Task): { readonly row: string; readonly from: string | undefined } | null {
  switch (planActualState(task)) {
    case 'inProgress':
      return { row: 'DL-1', from: task.finish }
    case 'notStarted':
      return { row: 'DL-2', from: task.start }
    case 'suspendedResumeUnknown':
    case 'suspendedResumePlanned':
      return { row: 'DL-3', from: task.resume }
    case 'finished':
      return null
  }
}

// Spec: IMPS-540, IMPS-544, IMPS-513
/** @purity pure */
export function isDelayed(task: Task, statusDate: CalendarDay | null): boolean {
  if (statusDate === null) return false
  const start = delayStart(task)
  const from = dayOf(start?.from ?? null)
  if (from === null) return false
  return compareDays(statusDate, from) > 0
}

export type ProgressMarker = 'PM-1a' | 'PM-1' | 'PM-2' | 'PM-3' | 'PM-4' | 'DG-1' | 'DG-2' | 'DG-3'

// Spec: PI-1, RV-5, SQ-5, T-021, T-315, IMPS-604, IMPS-504, IMPS-505, IMPS-507, IMPS-508, PM-1a, PM-2, PM-3
/** @purity pure */
export function progressMarkerOf(task: Task, statusDate: CalendarDay | null,
                                 diagnosed?: 'DG-1' | 'DG-2' | 'DG-3'): ProgressMarker {
  if (diagnosed !== undefined) return diagnosed
  if (isDelayed(task, statusDate)) return 'PM-4'
  switch (planActualState(task)) {
    case 'finished':
      return 'PM-2'
    case 'suspendedResumeUnknown':
    case 'suspendedResumePlanned':
      return 'PM-3'
    case 'notStarted':
      return 'PM-1a'
    case 'inProgress':
      return 'PM-1'
  }
}

/** @purity pure */
export function delayWorkingDays(within: WorkingCalendar, task: Task,
                                 statusDate: CalendarDay | null): number {
  if (statusDate === null || !isDelayed(task, statusDate)) return 0
  const from = dayOf(delayStart(task)?.from ?? null)
  if (from === null) return 0
  return workingDaysBetween(within, from, statusDate)
}
