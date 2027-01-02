// File: DocumentCodec: Determines task progress and baseline dates from MSPDI values.
// @unit      UF-321  (docs/spec/05-07-design.md, table T-075)
// @component DocumentCodec, layer Adapter (table T-062)
// @purity    pure

import { SETTINGS_CONSTANTS } from '../../entity/document-model/document-settings/document-settings'
import {
  actualMinutesOf,
  compareDays,
  convertedDateTimeOf,
  dateTextOf,
  dayOfInstant,
  DaySpanTooWide,
  finishSideDayOf,
  instantAfterWorkingMinutes,
  instantOnSideReader,
  NoWorkingDayReached,
  textOfInstant,
  workingMinutesBetween,
  type BaselineTask,
  type DateTimeSide,
  type ReadInstantOnSide,
  type Task,
  type WorkingCalendar,
} from '../../entity/document-model/schedule/schedule'

export interface MspdiCalendar {
  readonly workingCalendar: WorkingCalendar
  readonly onSide: ReadInstantOnSide
  readonly offsetMinutes: number
}

/** @purity pure */
export function mspdiCalendarOf(workingCalendar: WorkingCalendar, offsetMinutes: number): MspdiCalendar {
  return { workingCalendar, onSide: instantOnSideReader(workingCalendar), offsetMinutes }
}

export interface ProgressInputs {
  readonly start: string
  readonly finish: string
  readonly deadline: string | undefined
  readonly isMilestone: boolean
  // Why: null when the file holds no Duration, NaN when this reader cannot measure it (MR-14).
  readonly fileDurationMinutes: number | null
  readonly actualStart: string | null
  readonly actualFinish: string | null
  readonly stop: string | null
  readonly actualDurationMinutes: number
  readonly completionPercent: number | null
  readonly resumeText: () => string | null
}

// <generated -- do not edit by hand>
// Single source of truth:
//   docs/spec/_source/erd.json (the column order of Task)
//   docs/spec/_source/grs-document.schema.json (the presence rule of Task, table T-019)
// Rebuild: npm run gen   ||   npm run gen:check fails on drift.
// Spec: T-019, T-220
export type ProgressColumn =
  | 'actualStop'
  | 'plannedResume'
  | 'isSuspended'
  | 'actualStart'
  | 'actualFinish'

// Spec: T-019
export type ProgressColumnSet =
  | readonly []
  | readonly ['actualStop', 'actualStart']
  | readonly ['actualStart', 'actualFinish']
  | readonly ['actualStop', 'isSuspended', 'actualStart']
  | readonly ['actualStop', 'plannedResume', 'isSuspended', 'actualStart']

// Spec: T-019
export const PROGRESS_COLUMN_SETS: readonly ProgressColumnSet[] = [
  [],
  ['actualStop', 'actualStart'],
  ['actualStart', 'actualFinish'],
  ['actualStop', 'isSuspended', 'actualStart'],
  ['actualStop', 'plannedResume', 'isSuspended', 'actualStart'],
]
// </generated>

type ProgressWith<Keys extends ProgressColumn> =
  Required<Pick<Task, Keys>> & Partial<Record<Exclude<ProgressColumn, Keys>, never>>

// Spec: T-019
type ProgressOf<Held> = Held extends readonly ProgressColumn[] ? ProgressWith<Held[number]> : never

export type ImportedProgress = ProgressOf<ProgressColumnSet>

const FULL_COMPLETION_PERCENT = 100
const DATE_ONLY_LENGTH = 'YYYY-MM-DD'.length

// Spec: MR-12
/** @purity pure */
function validCompletionPercentOf(inputs: ProgressInputs): number | undefined {
  const percent = inputs.completionPercent
  if (percent === null || !Number.isInteger(percent)) return undefined
  if (percent < 0 || percent > FULL_COMPLETION_PERCENT) return undefined
  if (inputs.actualFinish !== null && percent < FULL_COMPLETION_PERCENT) return undefined
  return percent
}

// Spec: IMPS-764, IMPS-767
/** @purity pure */
function convertedTextOf(text: string, calendar: MspdiCalendar): string | null {
  return convertedDateTimeOf(text, calendar.offsetMinutes, calendar.offsetMinutes).text
}

// Spec: MR-11, MR-14, T-214
/** @purity pure */
function isAcceptedInstant(instant: number): boolean {
  const date = dateTextOf(dayOfInstant(instant))
  return date >= SETTINGS_CONSTANTS.importMinDate && date <= SETTINGS_CONSTANTS.importMaxDate
}

// Spec: IMPS-764, IMPS-767, IMPS-934
/** @purity pure */
function acceptedInstantOf(text: string, side: DateTimeSide, calendar: MspdiCalendar): number | null {
  const converted = convertedTextOf(text, calendar)
  if (converted === null) return null
  const instant = calendar.onSide(converted, side)
  return instant !== null && isAcceptedInstant(instant) ? instant : null
}

// Spec: MR-6, MR-14, IMPS-409, IMPS-766, WT-5
/** @purity pure */
function finishedProgressOf(
  inputs: JudgedInputs,
  actualFinish: string,
  plannedStartMinutes: number,
  calendar: MspdiCalendar,
): ImportedProgress | undefined {
  const finishMinutes = acceptedInstantOf(actualFinish, 'finish', calendar)
  if (finishMinutes === null) return undefined
  if (inputs.actualStart === null) {
    if (inputs.isZeroDurationMilestone) return { actualStart: actualFinish, actualFinish }
    if (finishMinutes < plannedStartMinutes) return undefined
    return { actualStart: inputs.start, actualFinish }
  }
  const startMinutes = acceptedInstantOf(inputs.actualStart, inputs.isMilestone ? 'finish' : 'start', calendar)
  if (startMinutes === null || finishMinutes < startMinutes) return undefined
  if (inputs.isZeroDurationMilestone) {
    const startDay = finishSideDayOf(textOfInstant(startMinutes), calendar.workingCalendar)
    const finishDay = finishSideDayOf(textOfInstant(finishMinutes), calendar.workingCalendar)
    if (startDay === null || finishDay === null) return undefined
    if (compareDays(startDay, finishDay) < 0) return { actualStart: actualFinish, actualFinish }
  }
  return { actualStart: inputs.actualStart, actualFinish }
}

// Spec: MR-7, IMPS-460, IMPS-473
/** @purity pure */
function elapsedWorkingMinutesOf(
  inputs: ProgressInputs,
  completionPercent: number | undefined,
  plannedStartMinutes: number,
  plannedFinishMinutes: number,
  calendar: MspdiCalendar,
): number {
  if (inputs.actualDurationMinutes !== 0) return inputs.actualDurationMinutes
  if (completionPercent === undefined || completionPercent === 0) return 0
  const plannedMinutes = actualMinutesOf(calendar.workingCalendar, plannedStartMinutes, plannedFinishMinutes)
  return Math.round(plannedMinutes * completionPercent / FULL_COMPLETION_PERCENT)
}

// Spec: MR-7, MR-14, IMPS-400, IMPS-421
/** @purity pure */
function actualStopOf(
  inputs: ProgressInputs,
  startMinutes: number,
  completionPercent: number | undefined,
  plannedStartMinutes: number,
  plannedFinishMinutes: number,
  calendar: MspdiCalendar,
): { readonly text: string; readonly instantMinutes: number } | undefined {
  if (inputs.stop !== null) {
    const instantMinutes = acceptedInstantOf(inputs.stop, 'finish', calendar)
    if (instantMinutes === null || instantMinutes < startMinutes) return undefined
    return { text: inputs.stop, instantMinutes }
  }
  const elapsedMinutes = elapsedWorkingMinutesOf(
    inputs, completionPercent, plannedStartMinutes, plannedFinishMinutes, calendar,
  )
  if (!Number.isSafeInteger(elapsedMinutes) || elapsedMinutes < 0) return undefined
  const instantMinutes = instantAfterWorkingMinutes(calendar.workingCalendar, startMinutes, elapsedMinutes)
  if (!isAcceptedInstant(instantMinutes)) return undefined
  return { text: textOfInstant(instantMinutes), instantMinutes }
}

// Spec: MR-13, PA-2, PA-3, IMPS-766, IMPS-767, WT-5
/** @purity pure */
function unfinishedProgressOf(
  actualStart: string,
  stop: { readonly text: string; readonly instantMinutes: number },
  completionPercent: number | undefined,
  inputs: Pick<ProgressInputs, 'resumeText' | 'isMilestone'>,
  calendar: MspdiCalendar,
): ImportedProgress | undefined {
  const underway = { actualStart, actualStop: stop.text }
  if (completionPercent === FULL_COMPLETION_PERCENT) return underway
  const plannedResume = inputs.resumeText()
  if (plannedResume === null) return underway
  // Why: a milestone's plannedResume is a finish-side column, as its actualStart is (WT-5, IMPS-766).
  const resumeMinutes = acceptedInstantOf(plannedResume, inputs.isMilestone ? 'finish' : 'start', calendar)
  if (resumeMinutes === null) return undefined
  const stopDay = finishSideDayOf(textOfInstant(stop.instantMinutes), calendar.workingCalendar)
  const resumeDay = inputs.isMilestone ? finishSideDayOf(textOfInstant(resumeMinutes), calendar.workingCalendar) : dayOfInstant(resumeMinutes)
  if (stopDay === null || resumeDay === null) return undefined
  if (compareDays(resumeDay, stopDay) <= 0) return underway
  if (workingMinutesBetween(calendar.workingCalendar, stop.instantMinutes, resumeMinutes) <= 0) return underway
  return { ...underway, isSuspended: true, plannedResume }
}

interface JudgedInputs extends ProgressInputs {
  readonly isZeroDurationMilestone: boolean
}

// Spec: MR-14, MR-6, IMPS-764
// Why: the planned ends are compared as the schedule reads them, in its own zone and to the minute, never by the host clock.
/** @purity pure */
function isZeroDurationMilestone(inputs: ProgressInputs, planned: { readonly startMinutes: number; readonly finishMinutes: number }): boolean {
  if (!inputs.isMilestone || planned.startMinutes !== planned.finishMinutes) return false
  return inputs.fileDurationMinutes === null || Math.trunc(inputs.fileDurationMinutes) === 0
}

// Spec: MR-5, MR-6, MR-7, MR-11, MR-14, IMPS-392
/** @purity pure */
export function taskProgressOf(given: ProgressInputs, calendar: MspdiCalendar): ImportedProgress | undefined {
  const planned = plannedMinutesOf(given, calendar)
  if (planned === undefined) return undefined
  const inputs = { ...given, isZeroDurationMilestone: isZeroDurationMilestone(given, planned) }
  const completionPercent = validCompletionPercentOf(inputs)
  if (inputs.actualFinish !== null) {
    return finishedProgressOf(inputs, inputs.actualFinish, planned.startMinutes, calendar)
  }
  const hasStartEvidence = inputs.actualStart !== null || inputs.stop !== null
    || inputs.actualDurationMinutes > 0 || (completionPercent ?? 0) > 0
  if (!hasStartEvidence) return {}
  if (inputs.isZeroDurationMilestone) return undefined
  return startedProgressOf(inputs, completionPercent, planned, calendar)
}

// Spec: MR-5, IMPS-392
/** @purity pure */
function plannedMinutesOf(
  inputs: ProgressInputs,
  calendar: MspdiCalendar,
): { readonly startMinutes: number; readonly finishMinutes: number } | undefined {
  const startMinutes = acceptedInstantOf(inputs.start, inputs.isMilestone ? 'finish' : 'start', calendar)
  const finishMinutes = acceptedInstantOf(inputs.finish, 'finish', calendar)
  if (startMinutes === null || finishMinutes === null || finishMinutes < startMinutes) return undefined
  if (inputs.deadline !== undefined && acceptedInstantOf(inputs.deadline, 'finish', calendar) === null) return undefined
  return { startMinutes, finishMinutes }
}

const SECONDS_PATTERN = /[T ]\d{2}:\d{2}:(?!00)\d{2}/

// Spec: MR-6, MR-7, MR-11, MR-14, WT-5
// Why: a stop on the minute of a start with seconds keeps those seconds, so the stop never falls before the start (MR-7).
/** @purity pure */
function startedProgressOf(
  inputs: ProgressInputs,
  completionPercent: number | undefined,
  planned: { readonly startMinutes: number; readonly finishMinutes: number },
  calendar: MspdiCalendar,
): ImportedProgress | undefined {
  const actualStart = inputs.actualStart ?? inputs.start
  const startMinutes = acceptedInstantOf(actualStart, inputs.isMilestone ? 'finish' : 'start', calendar)
  if (startMinutes === null) return undefined
  try {
    const stop = actualStopOf(
      inputs, startMinutes, completionPercent, planned.startMinutes, planned.finishMinutes, calendar,
    )
    if (stop === undefined) return undefined
    const startText = convertedTextOf(actualStart, calendar)
    const isAtTimedStart = inputs.stop === null && stop.instantMinutes === startMinutes && startText !== null && SECONDS_PATTERN.test(startText)
    return unfinishedProgressOf(actualStart, isAtTimedStart ? { ...stop, text: startText } : stop, completionPercent, inputs, calendar)
  } catch (failure) {
    if (failure instanceof NoWorkingDayReached || failure instanceof DaySpanTooWide) return undefined
    throw failure
  }
}

// Spec: MR-16, WT-5, IMPS-764, IMPS-767
/** @purity pure */
export function baselineDatesOf(
  start: string,
  finish: string,
  calendar: MspdiCalendar,
): Pick<BaselineTask, 'start' | 'finish' | 'milestone'> | undefined {
  const convertedStart = convertedTextOf(start, calendar)
  const convertedFinish = convertedTextOf(finish, calendar)
  if (convertedStart === null || convertedFinish === null) return undefined
  const isStartDateOnly = convertedStart.length === DATE_ONLY_LENGTH
  const isFinishDateOnly = convertedFinish.length === DATE_ONLY_LENGTH
  const isMilestone = isStartDateOnly && isFinishDateOnly
    ? start === finish
    : !isStartDateOnly && !isFinishDateOnly
      && calendar.onSide(convertedStart, 'start')
        === calendar.onSide(convertedFinish, 'finish')
  const startMinutes = calendar.onSide(convertedStart, isMilestone ? 'finish' : 'start')
  const finishMinutes = calendar.onSide(convertedFinish, 'finish')
  if (startMinutes === null || finishMinutes === null) return undefined
  return {
    start: isStartDateOnly ? textOfInstant(startMinutes) : start,
    finish: isFinishDateOnly ? textOfInstant(finishMinutes) : finish,
    milestone: isMilestone,
  }
}
