// File: DocumentCodec, MSPDI half: maps calendar elements to and from the calendars -- week days, working times, exceptions.
// @unit      UF-274  (docs/spec/05-07-design.md, table T-075)
// @component DocumentCodec, layer Adapter (table T-062)
// @purity    pure

import {
  type Calendar,
  DAILY_RECURRENCE_KIND,
  DEFAULT_CALENDAR_VALUES,
  type Exception,
  instantOf,
  isNonRecurringException,
  type MspdiValue,
  type Passthrough,
  type ScheduleData,
  type WeekDay,
  type WorkingTime,
  workingCalendarOf,
  workingTimeSetOf,
} from '../../entity/document-model/schedule/schedule'
import { isHeldValues, type ParentPath, passthroughOf, type PlacedChild, writtenChildren, writtenMspdiElement } from './mspdi-child-placement'
import type { XmlElement } from './mspdi-xml'
import {
  absentLeaf,
  CALENDAR_COLUMNS,
  carriedReading,
  carriedRowsOf,
  childOf,
  collection,
  type ColumnPairs,
  type ColumnsReading,
  ENDS_BY_FINISH_DATE,
  EXCEPTION_COLUMNS,
  grsOfPassthrough,
  integerColumn,
  type MspdiNotice,
  notice,
  ONE_OCCURRENCE,
  PATHS,
  PERIOD_COLUMNS,
  readColumns,
  rowsFromRoot,
  type RowsReading,
  splicedRows,
  uidOfCarried,
  WEEKDAY_COLUMNS,
  WORKING_TIME_COLUMNS,
  writtenColumns,
  type WrittenElements,
} from './mspdi-codec'

// Section: calendars

/** @purity pure */
export function calendarsFromRoot(root: XmlElement): RowsReading<Calendar> {
  return rowsFromRoot<Calendar>(root, 'Calendars', PATHS.calendar, /** @purity pure */ (element, path) => {
    const columns = readColumns(element, 'Calendar', CALENDAR_COLUMNS)
    if (columns.uid === null) return carriedReading(element, 'a calendar')
    const days = weekDaysOfCalendar(element)
    const { exceptions: listed, notices } = exceptionsOfCalendar(element, columns.uid)
    const exceptions = [...(listed ?? []), ...(days?.exceptions ?? [])]
    // Why: -1 is the partner's word for no base calendar; GRS holds no such uid and does not inherit.
    const isNoBase = integerColumn(element, 'BaseCalendarUID') === NO_BASE_CALENDAR
    const strays = listed === null ? [] : exceptionStraysOf(element)
    const consumed = [
      ...columns.consumed,
      ...(isNoBase ? ['BaseCalendarUID'] : []),
      ...(days === null || days.carried.length > 0 ? [] : [WEEK_DAYS]),
      ...(listed === null || strays.length > 0 ? [] : [EXCEPTIONS]),
    ]
    const withDays = days === null ? element : withListRows(element, WEEK_DAYS, days.carried)
    const unread = strays.length === 0 ? withDays : withListRows(withDays, EXCEPTIONS, strays)
    const row = {
      ...columns.values,
      uid: columns.uid,
      ...grsOfPassthrough(passthroughOf(unread, path, consumed)),
      ...(days === null || days.weekDays.length === 0 ? {} : { weekDays: days.weekDays }),
      ...(exceptions.length === 0 ? {} : { exceptions }),
    }
    return { kind: 'row', uid: columns.uid, row, notices }
  })
}

/** @purity pure */
function itemsOf(collection: XmlElement, name: string): readonly XmlElement[] {
  return collection.children.filter((one) => one.name === name)
}

const WEEK_DAYS = 'WeekDays'
const EXCEPTIONS = 'Exceptions'

const EXCEPTION_DAY_TYPE = 0

interface WeekDaysReading {
  readonly weekDays: readonly WeekDay[]
  readonly exceptions: readonly Exception[]
  readonly carried: readonly XmlElement[]
}

/** @purity pure */
function isExceptionDayRow(row: XmlElement): boolean {
  return row.name === 'WeekDay' && integerColumn(row, 'DayType') === EXCEPTION_DAY_TYPE
}

// Spec: IMPS-2116
// Trap: count the Exception elements of the file, not the exceptions read: Exceptions GRS cannot read still make the rows copies.
/** @purity pure */
function weekDaysOfCalendar(calendar: XmlElement): WeekDaysReading | null {
  const rows = childOf(calendar, WEEK_DAYS)?.children ?? []
  if (rows.length === 0) return null
  const isCopied = childOf(calendar, EXCEPTIONS)?.children.some((one) => one.name === 'Exception') === true
  const exceptionDays = rows.filter((row) => !isCopied && isExceptionDayRow(row) && exceptionOfWeekDay(row) !== null)
  const exceptions = inDateOrder(exceptionDays.flatMap((row) => exceptionOfWeekDay(row) ?? []))
  const left = rows.filter((row) => !exceptionDays.includes(row))
  const read = left.filter((row) => !isExceptionDayRow(row)).map(weekDayOf)
  const weekDays = read.filter((one) => one !== null)
  // Why: the weekdays are read only whole; one row GRS cannot hold keeps them all carried, in the order of the file.
  return weekDays.length < read.length
    ? { weekDays: [], exceptions, carried: left }
    : { weekDays, exceptions, carried: left.filter(isExceptionDayRow) }
}

/** @purity pure */
function weekDayOf(element: XmlElement): WeekDay | null {
  if (element.name !== 'WeekDay') return null
  const columns = readColumns(element, 'WeekDay', WEEKDAY_COLUMNS)
  const workingTimes = workingTimesOf(element, PATHS.weekDayWorkingTime)
  if (typeof columns.values['dayType'] !== 'number' || workingTimes === null) return null
  // Trap: a row without a numeric dayType breaks the working-day lookup; dayType is checked just above
  return rowWithTimes(element, PATHS.weekDay, columns, workingTimes) as unknown as WeekDay
}

const EXCEPTION_DAY_COLUMNS: ColumnPairs = [['dayWorking', 'DayWorking']]

// Spec: IMPS-2116, EX-13, AT-81, AT-82, AT-159
// Why: a date that names no day is kept, so table T-220 refuses it as it does under Exceptions (IV-14).
/** @purity pure */
function exceptionOfWeekDay(row: XmlElement): Exception | null {
  const children = row.children.filter((one) => one.name !== 'DayType')
  const exception = exceptionOf({ ...row, children }, EXCEPTION_DAY_COLUMNS)
  if (exception.fromDate === undefined || exception.toDate === undefined) return null
  return { ...exception, type: DAILY_RECURRENCE_KIND }
}

// Spec: IMPS-2116
// Why: of two overlapping days the first listed counts, so sorting them would change which day is off.
/** @purity pure */
function inDateOrder(exceptions: readonly Exception[]): readonly Exception[] {
  const dayTexts = (one: Exception | undefined): readonly string[] => [one?.fromDate ?? '', one?.toDate ?? ''].map((text) => text.trim().slice(0, 10))
  const sorted = [...exceptions].sort((a, b) => ((a.fromDate ?? '') < (b.fromDate ?? '') ? -1 : 1))
  const hasOverlap = sorted.some((one, index) => index > 0 && (dayTexts(one)[0] ?? '') <= (dayTexts(sorted[index - 1])[1] ?? ''))
  return hasOverlap ? exceptions : sorted
}

/** @purity pure */
function withListRows(calendar: XmlElement, name: string, rows: readonly XmlElement[]): XmlElement {
  const collection = childOf(calendar, name)
  const children = calendar.children
    .filter((one) => one === collection || one.name !== name)
    .map((one) => (one === collection ? { ...one, children: rows } : one))
  return { ...calendar, children }
}

/** @purity pure */
function rowWithTimes(
  element: XmlElement,
  path: string,
  columns: ColumnsReading,
  workingTimes: readonly WorkingTime[],
  consumed: readonly string[] = [],
): Readonly<Record<string, unknown>> {
  const taken = [...columns.consumed, ...consumed, ...(workingTimes.length === 0 ? [] : [WORKING_TIMES])]
  return {
    ...columns.values,
    ...grsOfPassthrough(passthroughOf(element, path, taken)),
    ...(workingTimes.length === 0 ? {} : { workingTimes }),
  }
}

const WORKING_TIMES = 'WorkingTimes'

const PERIOD = 'TimePeriod'

const NO_BASE_CALENDAR = -1

const WORKING_TIMES_MAX = 5

const TIME_ZONE_TAIL = /(?:Z|[+-](\d{2}):(\d{2}))$/
const ZONE_MINUTES_MAX = 14 * 60
const MINUTES_PER_HOUR = 60
const ZERO_FRACTION_TAIL = /\.0+$/

/** @purity pure */
function settledTimeText(text: string): string {
  const zone = TIME_ZONE_TAIL.exec(text)
  const [hours, minutes] = [Number(zone?.[1] ?? 0), Number(zone?.[2] ?? 0)]
  const isDropped = zone !== null && minutes < MINUTES_PER_HOUR && hours * MINUTES_PER_HOUR + minutes <= ZONE_MINUTES_MAX
  return (isDropped ? text.slice(0, -zone[0].length) : text).replace(ZERO_FRACTION_TAIL, '')
}

// Spec: IMPS-764, IMPS-2117, EX-4
// Why: a zone of the IMPS-764 form and a fraction of zeros change no time, so the export writes the time without them.
/** @purity pure */
function withSettledTimes(workingTime: XmlElement): XmlElement {
  const children = workingTime.children.map(/** @purity pure */ (one) => {
    if ((one.name !== 'FromTime' && one.name !== 'ToTime') || one.children.length > 0) return one
    const text = settledTimeText(one.text)
    return text === one.text ? one : { ...one, text }
  })
  return children.every((one, index) => one === workingTime.children[index]) ? workingTime : { ...workingTime, children }
}

// Spec: IMPS-759, IMPS-2117
// Why: an empty WorkingTimes is carried as it came; consuming it would drop the element from the round trip.
/** @purity pure */
function workingTimesOf(day: XmlElement, path: string): readonly WorkingTime[] | null {
  const held = childOf(day, WORKING_TIMES)
  if (held === null || held.children.length === 0) return []
  if (held.children.length > WORKING_TIMES_MAX) return null
  const times: WorkingTime[] = []
  for (const one of held.children) {
    if (one.name !== 'WorkingTime') return null
    const settled = withSettledTimes(one)
    const columns = readColumns(settled, 'WorkingTime', WORKING_TIME_COLUMNS)
    // Why: a weekday time with one side missing stays read, so IV-24 refuses it as before (IMPS-2117).
    const isOneSided = columns.consumed.length < WORKING_TIME_COLUMNS.length && path === PATHS.exceptionWorkingTime
    if (isOneSided || passthroughOf(settled, path, columns.consumed) !== undefined) return null
    times.push(columns.values as WorkingTime)
  }
  return times
}

/** @purity pure */
function exceptionStraysOf(calendar: XmlElement): readonly XmlElement[] {
  return (childOf(calendar, EXCEPTIONS)?.children ?? []).filter((one) => one.name !== 'Exception')
}

interface ExceptionsReading {
  readonly exceptions: readonly Exception[] | null
  readonly notices: readonly MspdiNotice[]
}

// Spec: IMPS-758, IMPS-2117
// Why: an Exceptions with no Exception is carried as it came; consuming it would drop the element from the round trip.
/** @purity pure */
function exceptionsOfCalendar(calendar: XmlElement, calendarUid: number): ExceptionsReading {
  const collection = childOf(calendar, EXCEPTIONS)
  const items = collection === null ? [] : itemsOf(collection, 'Exception')
  if (items.length === 0) return { exceptions: null, notices: [] }
  const exceptions: Exception[] = []
  const notices: MspdiNotice[] = []
  for (const [index, element] of items.entries()) {
    const exception = exceptionOf(element)
    if (!isNonRecurringException(exception)) {
      notices.push(notice(
        `/Project/Calendars/Calendar[uid=${calendarUid}]/Exceptions/Exception[${index + 1}]`,
        'repeats, and repeating exception days are not spread over real dates',
      ))
    }
    exceptions.push(exception)
  }
  return { exceptions, notices }
}

// Why: a WorkingTimes GRS cannot hold (IMPS-2117) is left unconsumed, so it stays in the day's passthrough and the day is still read.
/** @purity pure */
function exceptionOf(element: XmlElement, pairs: ColumnPairs = EXCEPTION_COLUMNS): Exception {
  const columns = readColumns(element, 'Exception', pairs)
  const workingTimes = workingTimesOf(element, PATHS.exceptionWorkingTime) ?? []
  const period = childOf(element, 'TimePeriod')
  const dates = period === null ? null : readColumns(period, 'Exception', PERIOD_COLUMNS)
  const strays = period === null || dates === null ? undefined : passthroughOf(period, PATHS.exceptionPeriod, dates.consumed)
  const isPeriodRead = dates !== null && PERIOD_COLUMNS.every(([, name]) => strays?.[name] === undefined)
  const read: ColumnsReading = isPeriodRead
    ? { ...columns, values: { ...columns.values, ...dates.values } }
    : columns
  const row = rowWithTimes(element, PATHS.exception, read, workingTimes, isPeriodRead ? [PERIOD] : []) as unknown as Exception
  return isPeriodRead && strays !== undefined ? withCarriedPeriod(row, strays) : row
}

// Spec: AT-79, AT-80, DF-2, IMPS-2116, FR-021
// Why: the dates are columns as a DayType 0 row's are; the other children are written back inside the one TimePeriod.
/** @purity pure */
function withCarriedPeriod(row: Exception, strays: Passthrough): Exception {
  return { ...row, grs: { ...row.grs, passthrough: { ...row.grs?.passthrough, [PERIOD]: strays } } }
}

export interface ExceptionDayWithUnreadTimes {
  readonly fromDate: string
  readonly name: string | null
}

// Spec: IMPS-2117, RS-114, IMPS-762
// Why: an empty carried WorkingTimes is held as text, not as elements, so it is not listed.
/** @purity pure */
export function exceptionDaysWithUnreadTimes(scheduleData: ScheduleData): readonly ExceptionDayWithUnreadTimes[] {
  const listed = workingCalendarOf(scheduleData).exceptions.filter(/** @purity pure */ (one) => {
    const carried = one.grs?.passthrough[WORKING_TIMES]
    return one.dayWorking === true && isNonRecurringException(one) && isHeldValues(carried)
  })
  const lines = listed.map((one) => ({ fromDate: one.fromDate ?? '', name: one.name === undefined || one.name === '' ? null : one.name }))
  return [...lines].sort((a, b) => (instantOf(a.fromDate) ?? 0) - (instantOf(b.fromDate) ?? 0))
}

/** @purity pure */
export function writtenCalendars(scheduleData: ScheduleData): WrittenElements {
  const rows = (scheduleData.calendars ?? []).map((calendar) => ({ uid: calendar.uid, element: writtenCalendar(calendar) }))
  return splicedRows(rows, carriedRowsOf(scheduleData.passthroughCalendars, 'precedingCalendarUid'), PATHS.calendar)
}

/** @purity pure */
function writtenCalendar(calendar: Calendar): XmlElement {
  const named: PlacedChild[] = writtenColumns(calendar, CALENDAR_COLUMNS)
  // Why: the partner writes -1 for a base calendar's missing base; reading dropped it, so it goes back here.
  if (calendar.isBaseCalendar === true && calendar.baseCalendarUid === undefined) {
    named.push(...absentLeaf(calendar.grs?.passthrough, 'BaseCalendarUID', String(NO_BASE_CALENDAR)))
  }
  const carried = calendar.grs?.passthrough
  const exceptions = joinedRows(EXCEPTIONS, calendar.exceptions?.map(writtenException), carried)
  const weekDays = joinedRows(WEEK_DAYS, calendar.weekDays?.map(writtenWeekDay), carried)
  const isCopied = exceptions.some((one) => one.name === 'Exception')
  // Why: reading carries no countable row unless an Exception stands, so without one the row is a deleted holiday.
  const kept = isCopied ? weekDays : weekDays.filter((one) => !isCountedExceptionDay(one))
  const hasWeekDays = calendar.weekDays !== undefined || kept.length < weekDays.length
  if (calendar.weekDays !== undefined || (hasWeekDays && kept.length > 0)) named.push(collection(WEEK_DAYS, kept))
  if (calendar.exceptions !== undefined) named.push(collection(EXCEPTIONS, exceptions))
  const rest = {
    ...carried,
    ...(hasWeekDays ? { [WEEK_DAYS]: [] } : {}),
    ...(calendar.exceptions === undefined ? {} : { [EXCEPTIONS]: [] }),
  }
  return { name: 'Calendar', text: '', children: writtenChildren(PATHS.calendar, named, rest) }
}

// Spec: IMPS-2116
// Why: the partner takes one list of a name, so the carried rows go into the list GRS writes, after its own.
/** @purity pure */
function joinedRows(name: string, written: readonly XmlElement[] | undefined, carried: Passthrough | undefined): readonly XmlElement[] {
  const held = [carried?.[name] ?? []].flat().filter(isHeldValues)
  return [...(written ?? []), ...held.flatMap((one) => writtenMspdiElement(name, one, `${PATHS.calendar}/${name}`).children)]
}

/** @purity pure */
function isCountedExceptionDay(row: XmlElement): boolean {
  const exception = isExceptionDayRow(row) ? exceptionOfWeekDay(row) : null
  return exception !== null && instantOf(exception.fromDate) !== null && instantOf(exception.toDate) !== null
}

/** @purity pure */
function writtenWeekDay(weekDay: WeekDay): XmlElement {
  const named = [...writtenColumns(weekDay, WEEKDAY_COLUMNS), ...writtenWorkingTimes(PATHS.weekDayWorkingTime, weekDay)]
  return { name: 'WeekDay', text: '', children: writtenChildren(PATHS.weekDay, named, weekDay.grs?.passthrough) }
}

// Spec: EX-13, DV-13, DV-14, IMPS-2117
// Why: a day holding spans as columns writes those, so a carried WorkingTimes beside them is not written twice.
/** @purity pure */
function writtenException(exception: Exception): XmlElement {
  const held = exception.grs?.passthrough
  const hasSpans = (exception.workingTimes?.length ?? 0) > 0
  const carried = hasSpans && held !== undefined && Object.hasOwn(held, WORKING_TIMES)
    ? Object.fromEntries(Object.entries(held).filter(([name]) => name !== WORKING_TIMES))
    : held
  const named: PlacedChild[] = [
    ...writtenColumns(exception, EXCEPTION_COLUMNS),
    ...writtenWorkingTimes(PATHS.exceptionWorkingTime, exception),
  ]
  if (exception.type === DAILY_RECURRENCE_KIND && isNonRecurringException(exception)) {
    named.push(
      ...absentLeaf(carried, 'Occurrences', String(ONE_OCCURRENCE)),
      ...absentLeaf(carried, 'EnteredByOccurrences', String(ENDS_BY_FINISH_DATE)),
    )
  }
  const period = writtenColumns(exception, PERIOD_COLUMNS)
  if (period.length > 0) {
    named.push(collection(PERIOD, writtenChildren(PATHS.exceptionPeriod, period, undefined)))
  }
  return { name: 'Exception', text: '', children: writtenChildren(PATHS.exception, named, carried) }
}

/** @purity pure */
function isEmptyValue(value: MspdiValue | undefined): boolean {
  return typeof value === 'string' ? value.trim() === '' : Object.keys(value ?? {}).length === 0
}

// Spec: EX-4, IMPS-759, IMPS-2117
// Why: MS Project reads a working day without WorkingTimes as a day off, so the spans GRS counts are written out.
/** @purity pure */
function workingTimesForExport(day: WeekDay | Exception): readonly WorkingTime[] {
  const times = day.workingTimes ?? []
  if (times.length > 0 || day.dayWorking !== true) return times
  if (!('dayType' in day) && !isNonRecurringException(day)) return []
  if (!isEmptyValue(day.grs?.passthrough[WORKING_TIMES])) return []
  return DEFAULT_CALENDAR_VALUES['S-580'].map(([fromTime, toTime]) => ({ fromTime, toTime }))
}

/** @purity pure */
function writtenWorkingTimes(path: ParentPath, day: WeekDay | Exception): PlacedChild[] {
  const workingTimes = workingTimesForExport(day)
  if (workingTimes.length === 0) return []
  const rows = workingTimes.map((one): XmlElement => ({
    name: 'WorkingTime',
    text: '',
    children: writtenChildren(path, writtenColumns(one, WORKING_TIME_COLUMNS), undefined),
  }))
  return [collection(WORKING_TIMES, rows)]
}

// Spec: EX-48, IMPS-762
/** @purity pure */
export function scheduleWithExportCalendar(scheduleData: ScheduleData): ScheduleData {
  const within = workingCalendarOf(scheduleData)
  const project = scheduleData.project ?? {}
  const calendars = scheduleData.calendars ?? []
  if (calendars.includes(within.calendar)) {
    return { ...scheduleData, project: { ...project, calendarUid: within.calendar.uid } }
  }
  const usedUids = new Set([
    ...calendars.map((calendar) => calendar.uid),
    ...(scheduleData.passthroughCalendars ?? []).map(uidOfCarried),
  ])
  let calendarUid = 1
  while (usedUids.has(calendarUid)) calendarUid += 1
  const { workingTimes } = workingTimeSetOf(within)
  const weekDays = within.weekDays.map((day) => day.dayWorking === true ? { ...day, workingTimes } : day)
  return {
    ...scheduleData,
    project: { ...project, calendarUid },
    calendars: [...calendars, { uid: calendarUid, isBaseCalendar: true, weekDays }],
  }
}
