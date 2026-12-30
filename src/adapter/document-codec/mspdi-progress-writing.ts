// File: DocumentCodec: Determines the dates and durations of an exported task.
// @component DocumentCodec, layer Adapter

import { SETTINGS_CONSTANTS } from '../../entity/document-model/document-settings/document-settings'
import {
  compareDays,
  dateTextOf,
  dayOfInstant,
  DaySpanTooWide,
  finishSideDayOf,
  instantOf,
  instantOnSide,
  nextWorkingDay,
  NoWorkingDayReached,
  progressStatus,
  startSideOf,
  textOfInstant,
  workingMinutesBetween,
  type DateTimeSide,
  type ProgressStatus,
  type Task,
  type WorkingCalendar,
} from '../../entity/document-model/schedule/schedule'

export interface MspdiTaskDates {
  readonly start: string
  readonly finish: string
  readonly actualStart: string | undefined
  readonly actualFinish: string | undefined
  readonly actualStop: string | undefined
}

export interface MspdiDurations {
  readonly mspdiActualDurationMinutes: number
  readonly remainingDurationMinutes: number
  readonly durationMinutes: number
  readonly mspdiCompletionPercent: number
}

export interface MspdiProgress {
  readonly dates: MspdiTaskDates
  readonly durations: MspdiDurations | undefined
}

type DateRule = (task: Task, within: WorkingCalendar) => MspdiTaskDates

const FULL_COMPLETION_PERCENT = 100
const MAX_UNFINISHED_PERCENT = 99
const DATE_ONLY_LENGTH = 'YYYY-MM-DD'.length

// Spec: EX-7, WT-1, WT-2, WT-3, WT-4, WT-5, IMPS-767
/** @purity pure */
export function mspdiDateTimeOf(text: string, within: WorkingCalendar, side: DateTimeSide): string {
  if (text.trim().length !== DATE_ONLY_LENGTH) return text
  const instantMinutes = instantOnSide(within, text, side)
  return instantMinutes === null ? text : textOfInstant(instantMinutes)
}

// Spec: EX-44
/** @purity pure */
function plannedDatesOf(task: Task, within: WorkingCalendar): MspdiTaskDates {
  return {
    start: mspdiDateTimeOf(task.start, within, startSideOf(task)),
    finish: mspdiDateTimeOf(task.finish, within, 'finish'),
    actualStart: undefined,
    actualStop: undefined,
    actualFinish: undefined,
  }
}

// Spec: EX-45, EX-46, IMPS-766
/** @purity pure */
function unfinishedFinishOf(actualStop: string, plannedFinish: string, within: WorkingCalendar): string {
  const stopDay = finishSideDayOf(actualStop)
  const finishDay = finishSideDayOf(plannedFinish)
  if (stopDay === null || finishDay === null || compareDays(stopDay, finishDay) < 0) return plannedFinish
  if (dateTextOf(stopDay) >= SETTINGS_CONSTANTS.importMaxDate) return actualStop
  try {
    const workingDay = nextWorkingDay(within, stopDay)
    const endMinutes = instantOnSide(within, dateTextOf(workingDay), 'finish')
    if (endMinutes === null || dateTextOf(dayOfInstant(endMinutes)) > SETTINGS_CONSTANTS.importMaxDate) return actualStop
    return textOfInstant(endMinutes)
  } catch (error) {
    if (error instanceof NoWorkingDayReached) return actualStop
    throw error
  }
}

// Spec: EX-26, EX-28, EX-45, EX-46
/** @purity pure */
function unfinishedDatesOf(task: Task, within: WorkingCalendar): MspdiTaskDates {
  if (task.actualStart === undefined || task.actualStop === undefined) return plannedDatesOf(task, within)
  const actualStart = mspdiDateTimeOf(task.actualStart, within, startSideOf(task))
  const actualStop = mspdiDateTimeOf(task.actualStop, within, 'finish')
  const plannedFinish = mspdiDateTimeOf(task.finish, within, 'finish')
  return {
    start: actualStart,
    finish: unfinishedFinishOf(actualStop, plannedFinish, within),
    actualStart,
    actualStop,
    actualFinish: undefined,
  }
}

// Spec: EX-26, EX-27, EX-47
/** @purity pure */
function finishedDatesOf(task: Task, within: WorkingCalendar): MspdiTaskDates {
  if (task.actualStart === undefined || task.actualFinish === undefined) return plannedDatesOf(task, within)
  const actualStart = mspdiDateTimeOf(task.actualStart, within, startSideOf(task))
  const actualFinish = mspdiDateTimeOf(task.actualFinish, within, 'finish')
  return { start: actualStart, finish: actualFinish, actualStart, actualFinish, actualStop: undefined }
}

const DATE_RULES: Readonly<Record<ProgressStatus, DateRule>> = {
  notStarted: plannedDatesOf,
  inProgress: unfinishedDatesOf,
  suspendedWithResumeDate: unfinishedDatesOf,
  suspendedWithoutResumeDate: unfinishedDatesOf,
  finished: finishedDatesOf,
}

// Spec: EX-31, DV-18
/** @purity pure */
function mspdiCompletionPercentOf(isFinished: boolean, actualMinutes: number, durationMinutes: number): number {
  if (isFinished) return FULL_COMPLETION_PERCENT
  if (durationMinutes === 0) return 0
  return Math.min(Math.round(FULL_COMPLETION_PERCENT * actualMinutes / durationMinutes), MAX_UNFINISHED_PERCENT)
}

// Spec: EX-12, EX-32, EX-33, DV-8, DV-11, DV-19
/** @purity pure */
function durationsOf(dates: MspdiTaskDates, isMilestone: boolean, within: WorkingCalendar): MspdiDurations | undefined {
  const startMinutes = instantOf(dates.start)
  const finishMinutes = instantOf(dates.finish)
  const progressEndMinutes = instantOf(dates.actualFinish ?? dates.actualStop ?? dates.start)
  if (startMinutes === null || finishMinutes === null || progressEndMinutes === null) return undefined
  const isFinished = dates.actualFinish !== undefined
  const isStarted = dates.actualStart !== undefined
  // TODO(spec): EX-32 Should an unfinished milestone with distinct actual instants always have zero actual duration?
  const mspdiActualDurationMinutes = !isStarted || (isMilestone && !isFinished)
    ? 0
    : Math.max(0, workingMinutesBetween(within, startMinutes, progressEndMinutes))
  const remainingDurationMinutes = isFinished || (isMilestone && !isStarted)
    ? 0
    : Math.max(0, workingMinutesBetween(within, progressEndMinutes, finishMinutes))
  const durationMinutes = mspdiActualDurationMinutes + remainingDurationMinutes
  return {
    mspdiActualDurationMinutes,
    remainingDurationMinutes,
    durationMinutes,
    mspdiCompletionPercent: mspdiCompletionPercentOf(isFinished, mspdiActualDurationMinutes, durationMinutes),
  }
}

// Spec: T-019a, T-764
/** @purity pure */
export function mspdiProgressOf(task: Task, within: WorkingCalendar): MspdiProgress {
  const dates = DATE_RULES[progressStatus(task)](task, within)
  try {
    return { dates, durations: durationsOf(dates, task.milestone === true, within) }
  } catch (error) {
    if (error instanceof DaySpanTooWide) return { dates, durations: undefined }
    throw error
  }
}
