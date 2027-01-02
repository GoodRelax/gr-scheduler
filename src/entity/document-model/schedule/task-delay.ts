// File: Schedule: whether a task is delayed, and by how many working days (table T-021b).
// @unit      UF-129  (docs/spec/05-07-design.md, table T-075)
// @component Schedule, layer documentModel (table T-062)
// @purity    pure

import { compareDays, coveredDayReaderOf, type CalendarDay, type StoredText } from './calendar-day'
import { progressStatus } from './progress-status'
import type { Task } from './schedule-entities'
import { startSideOf, workingDaysBetween, type DateTimeSide, type WorkingCalendar } from './working-calendar'

export type DelayMarkerRow = 'DG-1' | 'DG-2' | 'DG-3' | 'DG-4'
export type DiagnosisMark = keyof typeof MARKER_ROW_OF_MARK

const MARKER_ROW_OF_MARK = {
  unreliable: 'DG-1',
  bottleneck: 'DG-2',
  bottleneckPath: 'DG-3',
  delay: 'DG-4',
} as const satisfies Readonly<Record<string, DelayMarkerRow>>

// Spec: T-315, DG-1, DG-2, DG-3, DG-4
/** @purity pure */
export function markerRowOf(mark: DiagnosisMark): DelayMarkerRow {
  return MARKER_ROW_OF_MARK[mark]
}

// Spec: AV-33, DL-1, DL-2, DL-3
export type DelayedProgressStatus = 'inProgress' | 'notStarted' | 'suspendedWithResumeDate'

// Spec: T-021b, DL-1, DL-2, DL-3, AV-33, IMPS-540, IMPS-513
// Why: progressStatus names the case of table T-021b as the Agent API answers it (DL-1 inProgress, DL-2 notStarted,
// DL-3 suspendedWithResumeDate); a suspension with no resume date has no resume to pass and is never late by DL-3.
/** @purity pure */
export function delayStart(task: Task): { readonly progressStatus: DelayedProgressStatus; readonly from: string | undefined; readonly side: DateTimeSide } | null {
  switch (progressStatus(task)) {
    case 'inProgress':
      return { progressStatus: 'inProgress', from: task.finish, side: 'finish' }
    case 'notStarted':
      return { progressStatus: 'notStarted', from: task.start, side: startSideOf(task) }
    case 'suspendedWithoutResumeDate':
    case 'suspendedWithResumeDate':
      return { progressStatus: 'suspendedWithResumeDate', from: task.plannedResume, side: startSideOf(task) }
    case 'finished':
      return null
  }
}

// Why: the day is read on the side of the column delayStart names (IMPS-766): a finish at 00:00:00 closes the day before.
type DayAt = (text: StoredText, side: DateTimeSide) => CalendarDay | null

/** @purity pure */
function delayStartDay(task: Task, dayAt: DayAt): CalendarDay | null {
  const start = delayStart(task)
  return start === null ? null : dayAt(start.from ?? null, start.side)
}

// Spec: IMPS-540, IMPS-544, IMPS-513, IMPS-766
/** @purity pure */
export function isDelayed(task: Task, statusDate: CalendarDay | null, dayAt: DayAt = coveredDayReaderOf()): boolean {
  if (statusDate === null) return false
  const from = delayStartDay(task, dayAt)
  if (from === null) return false
  return compareDays(statusDate, from) > 0
}

export type ProgressMarker = 'PM-1a' | 'PM-1' | 'PM-2' | 'PM-3' | 'PM-4' | 'DG-1' | 'DG-2' | 'DG-3'

// Spec: PI-1, RV-5, SQ-5, T-021, T-315, IMPS-604, IMPS-504, IMPS-505, IMPS-507, IMPS-508, PM-1a, PM-2, PM-3
/** @purity pure */
export function progressMarkerOf(task: Task, statusDate: CalendarDay | null,
                                 diagnosed?: 'DG-1' | 'DG-2' | 'DG-3', dayAt: DayAt = coveredDayReaderOf()): ProgressMarker {
  if (diagnosed !== undefined) return diagnosed
  if (isDelayed(task, statusDate, dayAt)) return 'PM-4'
  switch (progressStatus(task)) {
    case 'finished':
      return 'PM-2'
    case 'suspendedWithoutResumeDate':
    case 'suspendedWithResumeDate':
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
                                 dayAt: DayAt = coveredDayReaderOf()): number {
  if (statusDate === null || !isDelayed(task, statusDate, dayAt)) return 0
  const from = delayStartDay(task, dayAt)
  if (from === null) return 0
  return countDays(from, statusDate)
}
