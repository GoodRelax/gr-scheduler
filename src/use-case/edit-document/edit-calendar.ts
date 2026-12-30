// File: EditDocument: the Calendar aggregate's one command.
// @unit      UF-16  (docs/spec/05-07-design.md, table T-075)
// @component EditDocument, layer UseCase (table T-062)
// @purity    pure

import { SETTINGS_CONSTANTS } from '../../entity/document-model/document-settings/document-settings'
import {
  dayOf,
  instantOf,
  isNonRecurringException,
  isSameDay,
  isSameWorkingTimeSet,
  nextIssuedUid,
  textOfDayEnd,
  textOfDayStart,
  weekDayEntryOf,
  workingCalendarOf,
  workingTimeSetOf,
  workingTimesBreach,
} from '../../entity/document-model/schedule/schedule'
import type {
  Calendar,
  CalendarDay,
  Exception,
  Passthrough,
  Project,
  ScheduleData,
  WeekDay,
  WorkingCalendar,
  WorkingTime,
} from '../../entity/document-model/schedule/schedule'
import type { Document } from '../../entity/document-model/document/document'
import type { EditReport, EditResult, Refusal } from './edit-document'
import { acceptedEdit, fieldOf, isCommandDay, isSameValue, listsOf, refusedEdit, reject, withOptional, withScheduleData } from './edit-document'
import { recountedPercentComplete } from './percent-complete'
import { checkDateTime } from './edit-task'

// <generated -- do not edit by hand>
// From docs/spec/_source/document-commands.json (table T-108, CalendarCommand).
// Spec: T-108
export type CalendarCommand =
  | {
      readonly type: 'replaceCalendarRules'
      readonly workingDayTypes?: readonly NonNullable<WeekDay['dayType']>[]
      readonly weekStartDay?: NonNullable<Project['weekStartDay']>
      readonly exceptions?: NonNullable<Calendar['exceptions']>
      readonly workingTimes?: NonNullable<WeekDay['workingTimes']>
    }
// </generated>

const DAY_TYPES = [1, 2, 3, 4, 5, 6, 7] as const

const NO_PROJECT: Project = {}

const DAY_TEXT_LENGTH = 'YYYY-MM-DD'.length

interface CalendarParts {
  readonly calendars: readonly Calendar[]
  readonly project: Project
  readonly highestIssuedUid: number | undefined
}

// Spec: CM-39, FR-088, FR-012, IMPS-464, IMPS-466, IMPS-467, IMPS-722, IMPS-724, IMPS-725
/** @purity pure */
export function editCalendar(document: Document, command: CalendarCommand): EditResult {
  const data = document.scheduleData
  const refusals = [...refusalsOf(command), ...exceptionDateRefusals(command.exceptions, workingCalendarOf(data).calendar.exceptions ?? [])]
  if (refusals.length > 0) return refusedEdit(refusals)
  const held: CalendarParts = { calendars: listsOf(data).calendars, project: data.project ?? NO_PROJECT, highestIssuedUid: data.highestIssuedUid }
  const placed = withWeekStartDay(calendarsAfter(data, held, command), command.weekStartDay)
  if (placed.calendars === held.calendars && placed.project === held.project) return acceptedEdit(document)
  const project = placed.project === NO_PROJECT ? undefined : placed.project
  const written = withScheduleData(document, { ...placed, project })
  if (placed.calendars === held.calendars) return acceptedEdit(written)
  const recounted = recountedPercentComplete(written.scheduleData)
  const report: EditReport = { recountedTaskUids: recounted.movedTaskUids }
  return acceptedEdit(withScheduleData(written, { tasks: recounted.schedule.tasks }), report)
}

// Trap: compare by identity, not uid: the T-209 default is built, and its uid can match a real row.
/** @purity pure */
function calendarsAfter(data: ScheduleData, held: CalendarParts, command: CalendarCommand): CalendarParts {
  const within = workingCalendarOf(data)
  const { workingDayTypes, exceptions, workingTimes } = command
  const worked = workingDayTypes === undefined ? within.calendar : withWorkingDayTypes(within.calendar, workingDayTypes)
  const reworked = withWorkingTimes(withExceptions(worked, exceptions), within, workingTimes)
  if (reworked === within.calendar) return held
  const foundAt = held.calendars.indexOf(within.calendar)
  if (foundAt < 0) return withMadeCalendar(held, reworked)
  return { ...held, calendars: held.calendars.map((one, index) => (index === foundAt ? reworked : one)) }
}

/** @purity pure */
function withWeekStartDay(held: CalendarParts, weekStartDay: CalendarCommand['weekStartDay']): CalendarParts {
  if (weekStartDay === undefined || weekStartDay === held.project.weekStartDay) return held
  return { ...held, project: { ...held.project, weekStartDay } }
}

// Spec: CM-39, AT-73, AT-17, IV-24
/** @purity pure */
function refusalsOf(command: CalendarCommand): Refusal[] {
  const { workingDayTypes, weekStartDay, workingTimes } = command
  const refusals: Refusal[] = []
  for (const dayType of workingDayTypes ?? []) {
    if (!isDayType(dayType)) refusals.push(reject('CM-39', 'AT-73', `dayType outside 1..7: ${dayType}`))
  }
  if (workingDayTypes !== undefined && !workingDayTypes.some(isDayType)) {
    refusals.push(reject('CM-39', 'FR-088', 'the document calendar would work no weekday at all'))
  }
  if (weekStartDay !== undefined && (!Number.isInteger(weekStartDay) || weekStartDay < 0 || weekStartDay > 6)) {
    refusals.push(reject('CM-39', 'AT-17', `weekStartDay outside 0..6: ${weekStartDay}`))
  }
  const breach = workingTimes === undefined ? null : workingTimesBreach(workingTimes, SETTINGS_CONSTANTS.workingTimesPerDayMax)
  if (breach !== null) refusals.push(reject('CM-39', 'IV-24', breach))
  if (workingTimes !== undefined && workingTimes.length === 0) {
    refusals.push(reject('CM-39', 'IV-24', 'the working time set holds no span'))
  }
  return refusals
}

const EXCEPTION_DATE_COLUMNS = ['fromDate', 'toDate'] as const

// Spec: CM-39, IV-14, JDG-3261
// Why: the stamp keeps an unreadable text as it came; a day alone gets its times (WT-6, WT-7); held texts come back.
/** @purity pure */
function exceptionDateRefusals(exceptions: readonly Exception[] | undefined, held: readonly Exception[]): Refusal[] {
  const refusals: Refusal[] = []
  for (const one of exceptions ?? []) {
    for (const column of EXCEPTION_DATE_COLUMNS) {
      const text = one[column]
      if (text === undefined) continue
      const isForm = isCommandDay(text) || held.some((each) => each[column] === text)
      const checked = checkDateTime(text, isForm ? text : undefined)
      if (!checked.ok) refusals.push(reject('CM-39', 'IV-14', `${column} ${checked.what}`))
    }
  }
  return refusals
}

/** @purity pure */
function spansOf(row: WeekDay | Exception): readonly WorkingTime[] {
  return row.workingTimes ?? []
}

// Spec: FR-088, WC-8, IMPS-730, IMPS-731, IMPS-2117
// Why: a weekday holding another set keeps it (FR-088), and so does an exception holding its own spans, even carried ones.
/** @purity pure */
function withWorkingTimes(calendar: Calendar, before: WorkingCalendar, workingTimes: readonly WorkingTime[] | undefined): Calendar {
  if (workingTimes === undefined) return calendar
  const heldSet = workingTimeSetOf(before).workingTimes
  const wasWorking = new Set(before.weekDays.filter((one) => one.dayWorking === true).map((one) => one.dayType))
  const takes = (one: WeekDay): boolean => one.dayWorking === true
    && (!wasWorking.has(one.dayType) || spansOf(one).length === 0 || isSameWorkingTimeSet(spansOf(one), heldSet))
  const added = (one: Exception): boolean =>
    !before.exceptions.some((held) => isSameValue(held, one)) && one.dayWorking === true && spansOf(one).length === 0
    && carriedWorkingTimesOf(one) === undefined
  const heldDays = calendar.weekDays ?? []
  const heldExceptions = calendar.exceptions ?? []
  const weekDays = heldDays.map((one) => (takes(one) && !isSameWorkingTimeSet(spansOf(one), workingTimes) ? { ...one, workingTimes } : one))
  const exceptions = heldExceptions.map((one) => (added(one) ? { ...one, workingTimes } : one))
  const moved = weekDays.some((one, index) => one !== heldDays[index]) || exceptions.some((one, index) => one !== heldExceptions[index])
  if (!moved) return calendar
  return exceptions.length === 0 ? { ...calendar, weekDays } : { ...calendar, weekDays, exceptions }
}

/** @purity pure */
function withWorkingDayTypes(calendar: Calendar, workingDayTypes: readonly number[]): Calendar {
  const worked = new Set<number>(workingDayTypes)
  let changed = false
  const held: WeekDay[] = (calendar.weekDays ?? []).map(/** @purity non-pure */ (one) => {
    const dayWorking = worked.has(one.dayType)
    if (one.dayWorking === dayWorking) return one
    changed = true
    return { ...one, dayWorking }
  })
  for (const dayType of DAY_TYPES) {
    if (!worked.has(dayType) || held.some((one) => one.dayType === dayType)) continue
    held.push(weekDayEntryOf(dayType, true))
    changed = true
  }
  return changed ? { ...calendar, weekDays: held } : calendar
}

/** @purity pure */
function isSameException(left: Exception, right: Exception | undefined): boolean {
  if (right === undefined) return false
  const { fromDate: leftFrom, toDate: leftTo, ...leftRest } = left
  const { fromDate: rightFrom, toDate: rightTo, ...rightRest } = right
  return isSameDay(leftFrom, rightFrom) && isSameDay(leftTo, rightTo) && isSameValue(leftRest, rightRest)
}

/** @purity pure */
function isSameList(left: readonly Exception[], right: readonly Exception[]): boolean {
  return left.length === right.length && left.every((one, index) => isSameException(one, right[index]))
}

// Spec: IMPS-2116
// Why: of two overlapping days the first listed counts, so those keep the order given; a day without a start goes last.
/** @purity pure */
function inDateOrder(exceptions: readonly Exception[]): readonly Exception[] {
  const at = (one: Exception): number => instantOf(one.fromDate) ?? Number.MAX_SAFE_INTEGER
  const sorted = [...exceptions].sort((a, b) => at(a) - at(b))
  let lastDay = ''
  for (const { fromDate = '', toDate = fromDate } of sorted.filter(isNonRecurringException)) {
    if (fromDate.trim().slice(0, DAY_TEXT_LENGTH) <= lastDay) return exceptions
    lastDay = toDate.trim().slice(0, DAY_TEXT_LENGTH)
  }
  return sorted
}

// Spec: WC-7, FR-031, JDG-3309
/** @purity pure */
function withExceptions(calendar: Calendar, exceptions: readonly Exception[] | undefined): Calendar {
  if (exceptions === undefined) return calendar
  const held = calendar.exceptions ?? []
  const stamped = inDateOrder(stampedExceptions(held, exceptions))
  if (isSameList(exceptions, held) || isSameList(stamped, held)) return calendar
  const { exceptions: _dropped, ...rest } = withoutExceptionDayCopies(calendar)
  return exceptions.length === 0 ? rest : { ...rest, exceptions: stamped }
}

/** @purity pure */
function isExceptionDayCopy(row: unknown): boolean {
  const dayType = fieldOf(row, 'DayType')
  return typeof dayType === 'string' && /^\s*[+-]?0+\s*$/.test(dayType)
}

// Spec: IMPS-2116, CM-39
// Why: a copy left behind would bring a deleted holiday back, since a file without Exceptions is read from its copies.
/** @purity pure */
function withoutExceptionDayCopies(calendar: Calendar): Calendar {
  const { WeekDays: weekDays, ...others } = calendar.grs?.passthrough ?? {}
  if (typeof weekDays !== 'object' || !('WeekDay' in weekDays)) return calendar
  const { WeekDay: held, ...strays } = weekDays
  const rows = [held].flat()
  const kept = rows.filter((row) => !isExceptionDayCopy(row))
  if (kept.length === rows.length) return calendar
  const left: Passthrough = kept.length === 0 ? strays : { ...strays, WeekDay: kept }
  const passthrough: Passthrough = Object.keys(left).length === 0 ? others : { ...others, WeekDays: left }
  return withOptional(calendar, 'grs', Object.keys(passthrough).length === 0 ? undefined : { passthrough })
}

const WORKING_TIMES = 'WorkingTimes'

/** @purity pure */
function carriedWorkingTimesOf(exception: Exception | undefined): unknown {
  const carried = exception?.grs?.passthrough
  return carried !== undefined && Object.hasOwn(carried, WORKING_TIMES) ? carried[WORKING_TIMES] : undefined
}

// Why: spans set as columns win (IMPS-2117); a switch to working is told by the Holiday Settings draft, not here.
/** @purity pure */
function withCarriedWorkingTimesSettled(one: Exception): Exception {
  if (carriedWorkingTimesOf(one) === undefined || spansOf(one).length === 0) return one
  return withoutHeldElement(one, WORKING_TIMES)
}

const NAME_ELEMENT = 'Name'

// Spec: IMPS-2228
/** @purity pure */
function withEmptyPassthroughDropped(one: Exception): Exception {
  const carried = one.grs?.passthrough
  return carried === undefined || Object.keys(carried).length > 0 ? one : withOptional(one, 'grs', undefined)
}

// Spec: IMPS-2228
/** @purity pure */
function withNameElementUnheld(one: Exception): Exception {
  return one.name === undefined || one.grs?.passthrough?.[NAME_ELEMENT] === undefined ? one : withoutHeldElement(one, NAME_ELEMENT)
}

/** @purity pure */
function withoutHeldElement(one: Exception, element: string): Exception {
  const { [element]: _dropped, ...kept } = one.grs?.passthrough ?? {}
  return withOptional(one, 'grs', Object.keys(kept).length === 0 ? undefined : { ...one.grs, passthrough: kept })
}

// Spec: FR-057, CM-39, WT-6, WT-7, WT-10, IMPS-910
// Why: the one writer stamps the times, so the issuers never learn them; a row has no id of its own,
// so it is matched to a held row by its texts and days, as a deleted or moved row shifts the places of the rest.
/** @purity pure */
function stampedExceptions(held: readonly Exception[], incoming: readonly Exception[]): Exception[] {
  const matched = matchedHeldRows(held, incoming)
  return incoming.map(/** @purity pure */ (given, index) => {
    const before = matched[index]
    const one = withNameElementUnheld(withCarriedWorkingTimesSettled(withEmptyPassthroughDropped(given)))
    const fromDate = writtenDayText(before?.fromDate, one.fromDate, textOfDayStart)
    const toDate = writtenDayText(before?.toDate, one.toDate, textOfDayEnd)
    return fromDate === one.fromDate && toDate === one.toDate ? one : withOptional(withOptional(one, 'fromDate', fromDate), 'toDate', toDate)
  })
}

type RowMatch = (given: Exception, held: Exception) => boolean

const bothTexts: RowMatch = (given, held) => held.fromDate === given.fromDate && held.toDate === given.toDate
const oneText: RowMatch = (given, held) => held.fromDate === given.fromDate || held.toDate === given.toDate
const bothDays: RowMatch = (given, held) => isSameDay(held.fromDate, given.fromDate) && isSameDay(held.toDate, given.toDate)
const oneDay: RowMatch = (given, held) => isSameDay(held.fromDate, given.fromDate) || isSameDay(held.toDate, given.toDate)

// Spec: IMPS-910, WT-10
// Why: each round passes every row before the next, so a row carrying its held texts takes its own row before a day decides.
/** @purity pure */
function matchedHeldRows(held: readonly Exception[], incoming: readonly Exception[]): readonly (Exception | undefined)[] {
  const isTaken = held.map(() => false)
  const matched: (Exception | undefined)[] = incoming.map(() => undefined)
  for (const isMatch of [bothTexts, oneText, bothDays, oneDay]) {
    incoming.forEach(/** @purity non-pure */ (given, index) => {
      const at = matched[index] === undefined ? held.findIndex((one, place) => !isTaken[place] && isMatch(given, one)) : -1
      if (at < 0) return
      matched[index] = held[at]
      isTaken[at] = true
    })
  }
  return matched
}

// Spec: WT-10, EX-4, IMPS-910
/** @purity pure */
function writtenDayText(
  heldText: string | undefined,
  incomingText: string | undefined,
  textOfSide: (day: CalendarDay) => string,
): string | undefined {
  if (heldText !== undefined && isSameDay(heldText, incomingText)) return heldText
  const day = dayOf(incomingText)
  return day === null ? incomingText : textOfSide(day)
}

// Spec: IMPS-733
// Why: the T-209 default is no row of the document, so the first edit makes one and points the project at it.
/** @purity pure */
function withMadeCalendar(held: CalendarParts, reworked: Calendar): CalendarParts {
  const uid = nextIssuedUid(held)
  const { baseCalendarUid: _none, ...rest } = reworked
  const made: Calendar = { ...rest, uid, isBaseCalendar: true }
  return { calendars: [...held.calendars, made], project: { ...held.project, calendarUid: uid }, highestIssuedUid: uid }
}

// Spec: AT-73, AT-17
/** @purity pure */
export function isDayType(value: number): value is WeekDay['dayType'] {
  return Number.isInteger(value) && value >= 1 && value <= 7
}
