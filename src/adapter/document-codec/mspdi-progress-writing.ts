// File: DocumentCodec: Determines the dates and durations of an exported task.
// @unit      UF-322  (docs/spec/05-07-design.md, table T-075)
// @component DocumentCodec, layer Adapter (table T-062)
// @purity    pure

import { SETTINGS_CONSTANTS } from '../../entity/document-model/document-settings/document-settings'
import {
  compareDays,
  dateTextOf,
  dayOfInstant,
  daySerialOf,
  DaySpanTooWide,
  finishSideDayOf,
  instantOf,
  instantOnSide,
  MINUTES_PER_CALENDAR_DAY,
  nextWorkingDay,
  NoWorkingDayReached,
  progressStatus,
  startSideOf,
  textOfInstant,
  workingMinutesBetween,
  workingSpansReader,
  type DateTimeSide,
  type Passthrough,
  type Task,
  type WorkingCalendar,
} from '../../entity/document-model/schedule/schedule'
import { minutesOfDuration } from './mspdi-codec'

type ProgressStatus = ReturnType<typeof progressStatus>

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
export const FULL_ASSIGNMENT_PERCENT = 100
const MINUTES_PER_HOUR = 60
const SECONDS_PER_MINUTE = 60
const MAX_UNFINISHED_PERCENT = 99
const DATE_ONLY_LENGTH = 'YYYY-MM-DD'.length

// Spec: EX-7, WT-1, WT-2, WT-3, WT-4, WT-5, IMPS-767, IMPS-907
/** @purity pure */
export function mspdiDateTimeOf(text: string, within: WorkingCalendar, side: DateTimeSide): string {
  // Why: a copy held only in memory can lack a date the schema requires (IMPS-907), so a missing date stays missing.
  if (typeof text !== 'string' || text.trim().length !== DATE_ONLY_LENGTH) return text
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
  const stopDay = finishSideDayOf(actualStop, within)
  const finishDay = finishSideDayOf(plannedFinish, within)
  if (stopDay === null || finishDay === null || compareDays(stopDay, finishDay) < 0) return plannedFinish
  if (dateTextOf(stopDay) >= SETTINGS_CONSTANTS.importMaxDate) return actualStop
  try {
    const workingDay = nextWorkingDay(within, stopDay)
    // Why: EX-46 writes the end of the work of that day, not the default finish time a date alone is read at (IMPS-767).
    const serial = daySerialOf(workingDay)
    const endMinutes = serial * MINUTES_PER_CALENDAR_DAY + (workingSpansReader(within)(serial).at(-1)?.to ?? MINUTES_PER_CALENDAR_DAY)
    if (dateTextOf(dayOfInstant(endMinutes)) > SETTINGS_CONSTANTS.importMaxDate) return actualStop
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
  const actualFinish = mspdiDateTimeOf(task.actualFinish, within, 'finish')
  const actualStart = mspdiDateTimeOf(task.actualStart, within, startSideOf(task))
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
  const mspdiActualDurationMinutes = !isStarted ? 0 : Math.max(0, workingMinutesBetween(within, startMinutes, progressEndMinutes))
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

// Spec: EX-7, DV-1
/** @purity pure */
export function latestTaskFinish(progressByUid: ReadonlyMap<number, MspdiProgress>): string | null {
  let latest: string | null = null
  let latestInstant: number | null = null
  for (const { dates } of progressByUid.values()) {
    const instant = instantOf(dates.finish)
    if (instant === null) continue
    if (latestInstant === null || instant > latestInstant) {
      latestInstant = instant
      latest = dates.finish
    }
  }
  return latest
}

// Spec: EX-9, EX-38
/** @purity pure */
export function workTextOf(durationMinutes: number, unitsPercent: number): string {
  const hundredthsOfMinute = durationMinutes * unitsPercent
  const wholeMinutes = Math.floor(hundredthsOfMinute / FULL_ASSIGNMENT_PERCENT)
  const seconds = (hundredthsOfMinute % FULL_ASSIGNMENT_PERCENT) * SECONDS_PER_MINUTE / FULL_ASSIGNMENT_PERCENT
  return `PT${Math.floor(wholeMinutes / MINUTES_PER_HOUR)}H${wholeMinutes % MINUTES_PER_HOUR}M${seconds}S`
}

/** @purity pure */
function textOfSeconds(seconds: number): string {
  const minutes = Math.floor(seconds / SECONDS_PER_MINUTE)
  return `PT${Math.floor(minutes / MINUTES_PER_HOUR)}H${minutes % MINUTES_PER_HOUR}M${seconds % SECONDS_PER_MINUTE}S`
}

// Spec: EX-38
// Why: the two parts add up to the amount, so the remaining part is what the used part leaves.
/** @purity pure */
function amountTextsOf(amountMinutes: number, durations: MspdiDurations): NonWorkValue[] {
  const amountSeconds = Math.round(amountMinutes * SECONDS_PER_MINUTE)
  const isFinished = durations.mspdiCompletionPercent === FULL_COMPLETION_PERCENT
  const usedRatio = isFinished ? 1 : durations.durationMinutes === 0 ? 0 : durations.mspdiActualDurationMinutes / durations.durationMinutes
  const usedSeconds = Math.round(amountSeconds * usedRatio)
  return [['ActualWork', textOfSeconds(usedSeconds)], ['RemainingWork', textOfSeconds(amountSeconds - usedSeconds)]]
}

// Spec: EX-39
/** @purity pure */
function nextWorkInstantOf(actualStop: string, within: WorkingCalendar): string {
  const stopMinutes = instantOf(actualStop)
  if (stopMinutes === null) return actualStop
  const spansOf = workingSpansReader(within)
  const stopDay = dayOfInstant(stopMinutes)
  const dayStartMinutes = daySerialOf(stopDay) * MINUTES_PER_CALENDAR_DAY
  const span = spansOf(daySerialOf(stopDay)).find(({ to }) => dayStartMinutes + to > stopMinutes)
  if (span !== undefined) return textOfInstant(Math.max(stopMinutes, dayStartMinutes + span.from))
  if (dateTextOf(stopDay) >= SETTINGS_CONSTANTS.importMaxDate) return actualStop
  try {
    const serial = daySerialOf(nextWorkingDay(within, stopDay))
    return textOfInstant(serial * MINUTES_PER_CALENDAR_DAY + (spansOf(serial)[0]?.from ?? 0))
  } catch (error) {
    if (error instanceof NoWorkingDayReached) return actualStop
    throw error
  }
}

// Spec: EX-39
/** @purity pure */
function stopAndResumeOf(dates: MspdiTaskDates, within: WorkingCalendar): NonWorkValue[] {
  if (dates.actualFinish !== undefined) return [['Stop', dates.actualFinish], ['Resume', dates.actualFinish]]
  if (dates.actualStop === undefined) return []
  return [['Stop', dates.actualStop], ['Resume', nextWorkInstantOf(dates.actualStop, within)]]
}

export interface NonWorkAssignment {
  readonly isCost: boolean
  readonly isCostAlone: boolean
}

type NonWorkValue = readonly [name: string, text: string]

const DEFAULT_UNITS = '1'
const VARIABLE_RATE = '0'

// Spec: EX-41
// Why: Microsoft Project gave a milestone a duration or lost the amount, and lost the progress of a cost alone (2027-01-01).
/** @purity pure */
function isLeftOut({ isCostAlone }: NonWorkAssignment, { dates, durations }: MspdiProgress): boolean {
  return durations?.durationMinutes === 0 || (isCostAlone && dates.actualStart !== undefined)
}

// Spec: EX-53
// Why: Microsoft Project shortened a finished task of a material alone unless its type was fixed duration (2027-01-01).
/** @purity pure */
export function isWrittenAsFixedDuration(hasMaterialWithoutWorker: boolean, { dates, durations }: MspdiProgress): boolean {
  return hasMaterialWithoutWorker && dates.actualFinish !== undefined && durations !== undefined && durations.durationMinutes > 0
}

// Spec: EX-38
/** @purity pure */
function amountMinutesOf(isCost: boolean, units: string, work: unknown, unitMinutes: number): number | null {
  if (typeof work === 'string') return minutesOfDuration(work)
  const count = Number(units)
  return isCost || !Number.isFinite(count) || count < 0 ? null : count * unitMinutes
}

// Spec: EX-14, EX-38, EX-39, EX-41
/** @purity pure */
export function nonWorkValuesOf(
  assignment: NonWorkAssignment,
  progress: MspdiProgress,
  passthrough: Passthrough,
  within: WorkingCalendar,
): readonly NonWorkValue[] | undefined {
  if (isLeftOut(assignment, progress)) return undefined
  const followsDuration = !assignment.isCost && passthrough['HasFixedRateUnits'] === VARIABLE_RATE
  const { dates, durations } = progress
  const { Units: heldUnits, Work } = passthrough
  const heldWork = followsDuration ? undefined : Work
  const units = typeof heldUnits === 'string' ? heldUnits : DEFAULT_UNITS
  const named: readonly NonWorkValue[] = [['Units', units], ...stopAndResumeOf(dates, within)]
  const unitMinutes = followsDuration ? durations?.durationMinutes ?? 0 : MINUTES_PER_HOUR
  const amountMinutes = amountMinutesOf(assignment.isCost, units, heldWork, unitMinutes)
  if (amountMinutes === null || durations === undefined) return named
  const work = typeof heldWork === 'string' ? heldWork : textOfSeconds(Math.round(amountMinutes * SECONDS_PER_MINUTE))
  return [...named, ...amountTextsOf(amountMinutes, durations), ['Work', work]]
}
