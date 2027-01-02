// File: Schedule: the tasks whose dates hold a problem the document checks look for (table T-759).
// @unit      UF-316  (docs/spec/05-07-design.md, table T-075)
// @component Schedule, layer documentModel (table T-062)
// @purity    pure

import { compareDays, coveredDayReaderOf, dayOf, instantOf, startSideOf } from './calendar-day'
import { FINISH_TO_START, lagMinutesOf, laggedInstant, workingTimeWalkOf, type WorkingTimeWalk } from './delay-diagnosis'
import { progressStatus } from './progress-status'
import type { PredecessorLink, ScheduleData, Task } from './schedule-entities'
import { actualInstantsOf, instantOnSideReader, NoWorkingDayReached, workingCalendarOf, type ReadInstantOnSide } from './working-calendar'

const NO_ROWS: readonly never[] = []

/** @purity pure */
function uidsOf(tasks: readonly Task[], isProblem: (task: Task) => boolean): readonly number[] {
  return tasks.filter(isProblem).map((task) => task.uid).sort((a, b) => a - b)
}

// Spec: IMPS-2164, IMPS-767
// Why: the actual ends at actualFinish once finished and at actualStop before; a date alone stands at its side's time.
/** @purity pure */
export function tasksFinishedBeforeStarted(schedule: ScheduleData): readonly number[] {
  const within = workingCalendarOf(schedule)
  return uidsOf(schedule.tasks ?? NO_ROWS, /** @purity pure */ (task) => {
    const ends = actualInstantsOf(within, task)
    return ends !== null && ends[1] < ends[0]
  })
}

// Spec: IMPS-2164
/** @purity pure */
export function tasksFinishedWithoutStart(schedule: ScheduleData): readonly number[] {
  return uidsOf(schedule.tasks ?? NO_ROWS, (task) => task.actualFinish !== undefined && task.actualStart === undefined)
}

// Spec: IMPS-2165, IMPS-767
// Why: a document that hides the time of day stores an actual finish at the end of the working day, so a task finished
// today would stand after now until that hour; the days are compared instead.
/** @purity pure */
export function tasksWithActualAfter(schedule: ScheduleData, now: string, isTimeOfDayVisible: boolean): readonly number[] {
  const nowInstant = instantOf(now)
  const today = dayOf(now)
  if (nowInstant === null || today === null) return NO_ROWS
  if (!isTimeOfDayVisible) {
    const dayAt = coveredDayReaderOf(schedule.project)
    return uidsOf(schedule.tasks ?? NO_ROWS, (task) =>
      [dayAt(task.actualStart, startSideOf(task)), dayAt(task.actualFinish, 'finish'), dayAt(task.actualStop, 'finish')]
        .some((day) => day !== null && compareDays(day, today) > 0))
  }
  const read = instantOnSideReader(schedule)
  return uidsOf(schedule.tasks ?? NO_ROWS, (task) =>
    [read(task.actualStart, startSideOf(task)), read(task.actualFinish, 'finish'), read(task.actualStop, 'finish')]
      .some((instant) => (instant ?? nowInstant) > nowInstant))
}

// Why: a lag that runs out of the accepted days ends beyond every start, on the side the lag points to.
/** @purity pure */
function releasedInstant(walk: WorkingTimeWalk, finish: number, lagMinutes: number): number {
  try {
    return laggedInstant(walk, finish, lagMinutes)
  } catch (thrown) {
    if (!(thrown instanceof NoWorkingDayReached)) throw thrown
    return lagMinutes > 0 ? Number.POSITIVE_INFINITY : Number.NEGATIVE_INFINITY
  }
}

// Spec: IMPS-2166
/** @purity pure */
export function tasksPlannedBeforePredecessorFinish(schedule: ScheduleData): readonly number[] {
  const tasks = schedule.tasks ?? NO_ROWS
  const byUid = new Map(tasks.map((task) => [task.uid, task] as const))
  const read: ReadInstantOnSide = instantOnSideReader(schedule)
  const walk = workingTimeWalkOf(workingCalendarOf(schedule))
  /** @purity pure */
  const isHeldBack = (start: number, link: PredecessorLink): boolean => {
    const predecessor = byUid.get(link.predecessorUid)
    const lag = lagMinutesOf(link)
    if (link.type !== FINISH_TO_START || predecessor === undefined || lag === null) return false
    const finish = read(predecessor.actualFinish ?? predecessor.finish, 'finish')
    return finish !== null && releasedInstant(walk, finish, lag) > start
  }
  return uidsOf(tasks, /** @purity pure */ (task) => {
    const start = read(task.start, startSideOf(task))
    if (start === null || progressStatus(task) !== 'notStarted') return false
    return (task.predecessorLinks ?? NO_ROWS).some((link) => isHeldBack(start, link))
  })
}

// Spec: IMPS-2167, IMPS-2168, IMPS-766
/** @purity pure */
export function tasksPastPlannedFinish(schedule: ScheduleData): readonly number[] | null {
  const dayAt = coveredDayReaderOf(schedule.project)
  const statusDay = dayAt(schedule.project?.statusDate ?? null, 'finish')
  if (statusDay === null) return null
  return uidsOf(schedule.tasks ?? NO_ROWS, /** @purity pure */ (task) => {
    const finish = dayAt(task.finish, 'finish')
    return task.actualFinish === undefined && finish !== null && compareDays(statusDay, finish) > 0
  })
}
