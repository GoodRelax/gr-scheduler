// File: Schedule: whether a task is delayed, and by how many working days (table T-021b).
// @unit      UF-129  (docs/spec/05-07-design.md, table T-075)
// @component Schedule, layer documentModel (table T-062)
// @purity    pure

import { compareDays, dayOf, type CalendarDay, type StoredText } from './calendar-day'
import { planActualState } from './plan-actual-state'
import type { Task } from './schedule-entities'

// Spec: AV-33, DL-1, DL-2, DL-3
export type DelayedProgressStatus = 'inProgress' | 'notStarted' | 'suspendedWithResumeDate'
import { workingDaysBetween, type WorkingCalendar } from './working-calendar'

// Spec: T-021b, DL-1, DL-2, DL-3, AV-33, IMPS-540, IMPS-513
// Why: progressStatus names the case of table T-021b as the Agent API answers it (DL-1 inProgress, DL-2 notStarted,
// DL-3 suspendedWithResumeDate); a suspension with no resume date has no resume to pass and is never late by DL-3.
/** @purity pure */
export function delayStart(task: Task): { readonly progressStatus: DelayedProgressStatus; readonly from: string | undefined } | null {
  switch (planActualState(task)) {
    case 'inProgress':
      return { progressStatus: 'inProgress', from: task.finish }
    case 'notStarted':
      return { progressStatus: 'notStarted', from: task.start }
    case 'suspendedResumeUnknown':
    case 'suspendedResumePlanned':
      return { progressStatus: 'suspendedWithResumeDate', from: task.resume }
    case 'finished':
      return null
  }
}

type DayAt = (text: StoredText) => CalendarDay | null

// Spec: IMPS-540, IMPS-544, IMPS-513
// Why: dayAt lets one Delay Diagnosis read each date text once (IMPS-2068); every other caller reads with dayOf.
/** @purity pure */
export function isDelayed(task: Task, statusDate: CalendarDay | null, dayAt: DayAt = dayOf): boolean {
  if (statusDate === null) return false
  const start = delayStart(task)
  const from = dayAt(start?.from ?? null)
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

// Why: countDays lets one Delay Diagnosis count on its one calendar index (IMPS-2067).
/** @purity pure */
export function delayWorkingDays(within: WorkingCalendar, task: Task, statusDate: CalendarDay | null,
                                 countDays = (from: CalendarDay, to: CalendarDay): number => workingDaysBetween(within, from, to),
                                 dayAt: DayAt = dayOf): number {
  if (statusDate === null || !isDelayed(task, statusDate, dayAt)) return 0
  const from = dayAt(delayStart(task)?.from ?? null)
  if (from === null) return 0
  return countDays(from, statusDate)
}
