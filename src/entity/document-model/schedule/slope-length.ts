// File: Schedule: the counting of a slope length: how many minutes one day of it is, and how many minutes the two slopes of a task may hold together.
// @unit      UF-312  (docs/spec/05-07-design.md, table T-075)
// @component Schedule, layer documentModel (table T-062)
// @purity    pure

import { MINUTES_PER_CALENDAR_DAY } from './calendar-day'
import type { Project, Task } from './schedule-entities'
import { plannedInstantsOf, type WorkingCalendar } from './working-calendar'

// Spec: IMPS-2118, TX-13
// Why: a slope counts the clock, so the length of a working day is not read here; the document is handed in because every other length asks it.
/** @purity pure */
export function slopeMinutesPerDayOf(_project: Project): number {
  return MINUTES_PER_CALENDAR_DAY
}

// Spec: FD-6, IV-12
/** @purity pure */
export function slopeRoomMinutesOf(within: WorkingCalendar, task: Pick<Task, 'start' | 'finish' | 'milestone'>): number | null {
  const plan = plannedInstantsOf(within, task)
  return plan === null ? null : plan[1] - plan[0]
}
