// File: Schedule: the plan/actual state of a task, judged by the steps of table T-019a, and the day its progress point marks.
// @unit      UF-127  (docs/spec/05-07-design.md, table T-075)
// @component Schedule, layer documentModel (table T-062)
// @purity    pure

import { compareDays, dayFromSerial, dayOf, serial, type CalendarDay, type StoredText } from './calendar-day'
import type { Task } from './schedule-entities'

// <generated -- do not edit by hand>
// Single source of truth:
//   docs/spec/_source/glossary.json (the terms under progressStatus, table T-019a)
// Rebuild: npm run gen   ||   npm run gen:check fails on drift.
// Spec: T-019a, JDG-3735
export type ProgressStatus =
  | 'notStarted'
  | 'finished'
  | 'suspendedWithoutResumeDate'
  | 'suspendedWithResumeDate'
  | 'inProgress'
// </generated>

// Spec: T-019a, IMPS-390, IMPS-391, IMPS-392, IMPS-565, IMPS-454, IMPS-389
/** @purity pure */
export function progressStatus(task: Task): ProgressStatus {
  if (task.actualStart === undefined) return 'notStarted'
  if (task.actualFinish !== undefined) return 'finished'
  if (task.resumeValid === false) return 'suspendedWithoutResumeDate'
  if (task.resume !== undefined) return 'suspendedWithResumeDate'
  return 'inProgress'
}

// Spec: T-022, RV-1, FR-014, VS-6, IMPS-1439, PL-1, PL-2, PL-3, PL-4
// Why: the progress line and the VS-6 check read the one day, so the rule of T-022 lives in one place.
// Trap: the in-progress day is read off stop here, not through actualLastDay, whose unit imports this one.
// Why: dayAt lets one Delay Diagnosis read each date text once (IMPS-2068); every other caller reads with dayOf.
/** @purity pure */
export function progressPointDayOf(task: Task, statusDate: CalendarDay,
                                   dayAt: (text: StoredText) => CalendarDay | null = dayOf): CalendarDay | null {
  /** @purity pure */
  const before = (text: string | undefined): CalendarDay | null => {
    const day = dayAt(text)
    return day === null || compareDays(day, statusDate) >= 0 ? null : day
  }
  switch (progressStatus(task)) {
    case 'finished':
      return null
    case 'suspendedWithoutResumeDate':
      return null
    case 'suspendedWithResumeDate':
      return before(task.resume)
    case 'notStarted':
      return before(task.start)
    case 'inProgress': {
      const last = dayAt(task.stop)
      return last === null ? null : dayFromSerial(serial(last) + 1)
    }
  }
}
