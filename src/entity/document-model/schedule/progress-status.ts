// File: Schedule: the plan/actual state of a task, judged by the steps of table T-019a, and the day its progress point marks.
// @unit      UF-127  (docs/spec/05-07-design.md, table T-075)
// @component Schedule, layer documentModel (table T-062)
// @purity    pure

import { compareDays, coveredDayReaderOf, dayFromSerial, daySerialOf, startSideOf, type CalendarDay, type DateTimeSide, type StoredText } from './calendar-day'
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

// Spec: FR-012, IMPS-476
// Why: EditDocument holds the one formula (UF-75, a layer above); the readers of this layer take the result through this
// function type, so the formula never moves into the entity layer.
export type ActualToPlannedDurationPercentOf = (task: Task) => number

// Spec: T-019a, IMPS-390, IMPS-391, IMPS-392, IMPS-565, IMPS-454, IMPS-389
/** @purity pure */
export function progressStatus(task: Task): ProgressStatus {
  if (task.actualStart === undefined) return 'notStarted'
  if (task.actualFinish !== undefined) return 'finished'
  if (task.isSuspended === true && task.plannedResume === undefined) return 'suspendedWithoutResumeDate'
  if (task.isSuspended === true) return 'suspendedWithResumeDate'
  return 'inProgress'
}

// Spec: T-022, RV-1, FR-014, VS-6, IMPS-1439, PL-1, PL-2, PL-3, PL-4, IMPS-766
// Why: the progress line and the VS-6 check read the one day, so the rule of T-022 lives in one place.
// Trap: the in-progress day is read off actualStop here, not through actualLastDay, whose unit imports this one.
// Why: dayAt lets one Delay Diagnosis read each date text once (IMPS-2068); every other caller reads with coveredDayReaderOf.
// Why: actualStop is a finish-side column and a milestone's start and plannedResume are too (WT-5, IMPS-766).
/** @purity pure */
export function progressPointDayOf(task: Task, statusDate: CalendarDay,
                                   dayAt: (text: StoredText, side: DateTimeSide) => CalendarDay | null = coveredDayReaderOf()): CalendarDay | null {
  /** @purity pure */
  const before = (text: string | undefined): CalendarDay | null => {
    const day = dayAt(text, startSideOf(task))
    return day === null || compareDays(day, statusDate) >= 0 ? null : day
  }
  switch (progressStatus(task)) {
    case 'finished':
      return null
    case 'suspendedWithoutResumeDate':
      return null
    case 'suspendedWithResumeDate':
      return before(task.plannedResume)
    case 'notStarted':
      return before(task.start)
    case 'inProgress': {
      const last = dayAt(task.actualStop, 'finish')
      return last === null ? null : dayFromSerial(daySerialOf(last) + 1)
    }
  }
}
