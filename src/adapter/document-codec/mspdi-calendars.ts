// File: DocumentCodec, MSPDI half: maps calendar elements to and from the calendars -- week days, working times, exceptions.
// @unit      UF-274  (docs/spec/05-07-design.md, table T-075)
// @component DocumentCodec, layer Adapter (table T-062)
// @purity    pure

import {
  type Calendar,
  DAILY_RECURRENCE_KIND,
  type Exception,
  isNonRecurringException,
  type ScheduleData,
  type WeekDay,
  type WorkingTime,
} from '../../entity/document-model/schedule/schedule'
import { type ParentPath, passthroughOf, type PlacedChild, writtenChildren } from './mspdi-child-placement'
import type { XmlElement } from './mspdi-xml'
import {
  absentLeaf,
  CALENDAR_COLUMNS,
  carriedReading,
  carriedRowsOf,
  childOf,
  collection,
  type ColumnsReading,
  ENDS_BY_FINISH_DATE,
  EXCEPTION_COLUMNS,
  type ExportRun,
  grsOfPassthrough,
  type ImportRun,
  integerColumn,
  notice,
  ONE_OCCURRENCE,
  PATHS,
  PERIOD_COLUMNS,
  readColumns,
  rowsFromRoot,
  type RowsReading,
  splicedRows,
  WEEKDAY_COLUMNS,
  WORKING_TIME_COLUMNS,
  writtenColumns,
} from './mspdi-codec'

// Section: calendars

/** @purity pure */
export function calendarsFromRoot(root: XmlElement, run: ImportRun): RowsReading<Calendar> {
  return rowsFromRoot<Calendar>(root, 'Calendars', PATHS.calendar, run, /** @purity non-pure */ (element, path) => {
    const columns = readColumns(element, 'Calendar', CALENDAR_COLUMNS)
    if (columns.uid === null) return carriedReading(element, 'a calendar')
    const weekDays = weekDaysOfCalendar(element)
    const exceptions = exceptionsOfCalendar(element, columns.uid, run)
    // Why: -1 is the partner's word for no base calendar; GRS holds no such uid and does not inherit.
    const isNoBase = integerColumn(element, 'BaseCalendarUID') === NO_BASE_CALENDAR
    const consumed = [
      ...columns.consumed,
      ...(isNoBase ? ['BaseCalendarUID'] : []),
      ...(weekDays === null ? [] : ['WeekDays']),
      ...(exceptions === null ? [] : ['Exceptions']),
    ]
    const row = {
      ...columns.values,
      ...grsOfPassthrough(passthroughOf(element, path, consumed)),
      ...(weekDays === null || weekDays.length === 0 ? {} : { weekDays }),
      ...(exceptions === null || exceptions.length === 0 ? {} : { exceptions }),
    }
    return { kind: 'row', uid: columns.uid, row: row as Calendar }
  })
}

// Why: an empty collection is carried as it came; consuming it would drop the element from the round trip.
/** @purity pure */
function isWholeCollection(collection: XmlElement, name: string): boolean {
  return collection.children.length > 0 && collection.children.every((one) => one.name === name)
}

/** @purity pure */
function itemsOf(collection: XmlElement, name: string): readonly XmlElement[] {
  return collection.children.filter((one) => one.name === name)
}

// Why: a collection is read only whole; one item GRS cannot hold keeps the whole collection carried.
/** @purity pure */
function weekDaysOfCalendar(calendar: XmlElement): readonly WeekDay[] | null {
  const collection = childOf(calendar, 'WeekDays')
  if (collection === null || !isWholeCollection(collection, 'WeekDay')) return null
  const weekDays: WeekDay[] = []
  for (const element of itemsOf(collection, 'WeekDay')) {
    const columns = readColumns(element, 'WeekDay', WEEKDAY_COLUMNS)
    const workingTimes = workingTimesOf(element, PATHS.weekDayWorkingTime)
    if (typeof columns.values['dayType'] !== 'number' || workingTimes === null) return null
    // Trap: a row without a numeric dayType breaks the working-day lookup; dayType is checked just above
    weekDays.push(rowWithTimes(element, PATHS.weekDay, columns, workingTimes) as unknown as WeekDay)
  }
  return weekDays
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

const NO_BASE_CALENDAR = -1

const WORKING_TIMES_MAX = 5

// Spec: IMPS-759
// Why: an empty WorkingTimes is carried as it came; consuming it would drop the element from the round trip.
/** @purity pure */
function workingTimesOf(day: XmlElement, path: string): readonly WorkingTime[] | null {
  const held = childOf(day, WORKING_TIMES)
  if (held === null || held.children.length === 0) return []
  if (held.children.length > WORKING_TIMES_MAX) return null
  const times: WorkingTime[] = []
  for (const one of held.children) {
    const columns = readColumns(one, 'WorkingTime', WORKING_TIME_COLUMNS)
    if (one.name !== 'WorkingTime' || passthroughOf(one, path, columns.consumed) !== undefined) return null
    times.push(columns.values as WorkingTime)
  }
  return times
}

// Spec: IMPS-758
/** @purity pure */
function exceptionsOfCalendar(calendar: XmlElement, calendarUid: number, run: ImportRun): readonly Exception[] | null {
  const collection = childOf(calendar, 'Exceptions')
  if (collection === null || !isWholeCollection(collection, 'Exception')) return null
  const exceptions: Exception[] = []
  for (const [index, element] of itemsOf(collection, 'Exception').entries()) {
    const exception = exceptionOf(element)
    if (exception === null) return null
    if (!isNonRecurringException(exception)) {
      run.notices.push(notice(
        `/Project/Calendars/Calendar[uid=${calendarUid}]/Exceptions/Exception[${index + 1}]`,
        'repeats, and repeating exception days are not spread over real dates',
      ))
    }
    exceptions.push(exception)
  }
  return exceptions
}

/** @purity pure */
function exceptionOf(element: XmlElement): Exception | null {
  const columns = readColumns(element, 'Exception', EXCEPTION_COLUMNS)
  const workingTimes = workingTimesOf(element, PATHS.exceptionWorkingTime)
  if (workingTimes === null) return null
  const period = childOf(element, 'TimePeriod')
  const dates = period === null ? null : readColumns(period, 'Exception', PERIOD_COLUMNS)
  const isPeriodRead = period !== null && dates !== null
    && passthroughOf(period, PATHS.exceptionPeriod, dates.consumed) === undefined
  const read: ColumnsReading = isPeriodRead
    ? { ...columns, values: { ...columns.values, ...dates.values } }
    : columns
  return rowWithTimes(element, PATHS.exception, read, workingTimes, isPeriodRead ? ['TimePeriod'] : []) as unknown as Exception
}

/** @purity pure */
export function writtenCalendars(scheduleData: ScheduleData, run: ExportRun): readonly XmlElement[] {
  const rows = (scheduleData.calendars ?? []).map((calendar) => ({ uid: calendar.uid, element: writtenCalendar(calendar) }))
  return splicedRows(rows, carriedRowsOf(scheduleData.passthroughCalendars, 'precedingCalendarUid'), PATHS.calendar, run)
}

/** @purity pure */
function writtenCalendar(calendar: Calendar): XmlElement {
  const named: PlacedChild[] = writtenColumns(calendar, CALENDAR_COLUMNS)
  // Why: the partner writes -1 for a base calendar's missing base; reading dropped it, so it goes back here.
  if (calendar.isBaseCalendar === true && calendar.baseCalendarUid === undefined) {
    named.push(...absentLeaf(calendar.grs?.passthrough, 'BaseCalendarUID', String(NO_BASE_CALENDAR)))
  }
  if (calendar.weekDays !== undefined) named.push(collection('WeekDays', calendar.weekDays.map(writtenWeekDay)))
  if (calendar.exceptions !== undefined) named.push(collection('Exceptions', calendar.exceptions.map(writtenException)))
  return { name: 'Calendar', text: '', children: writtenChildren(PATHS.calendar, named, calendar.grs?.passthrough) }
}

/** @purity pure */
function writtenWeekDay(weekDay: WeekDay): XmlElement {
  const named = [...writtenColumns(weekDay, WEEKDAY_COLUMNS), ...writtenWorkingTimes(PATHS.weekDayWorkingTime, weekDay.workingTimes)]
  return { name: 'WeekDay', text: '', children: writtenChildren(PATHS.weekDay, named, weekDay.grs?.passthrough) }
}

// Spec: EX-13, DV-13, DV-14
/** @purity pure */
function writtenException(exception: Exception): XmlElement {
  const carried = exception.grs?.passthrough
  const named: PlacedChild[] = [
    ...writtenColumns(exception, EXCEPTION_COLUMNS),
    ...writtenWorkingTimes(PATHS.exceptionWorkingTime, exception.workingTimes),
  ]
  if (exception.type === DAILY_RECURRENCE_KIND && isNonRecurringException(exception)) {
    named.push(
      ...absentLeaf(carried, 'Occurrences', String(ONE_OCCURRENCE)),
      ...absentLeaf(carried, 'EnteredByOccurrences', String(ENDS_BY_FINISH_DATE)),
    )
  }
  const period = writtenColumns(exception, PERIOD_COLUMNS)
  if (period.length > 0) {
    named.push(collection('TimePeriod', writtenChildren(PATHS.exceptionPeriod, period, undefined)))
  }
  return { name: 'Exception', text: '', children: writtenChildren(PATHS.exception, named, carried) }
}

// Spec: IMPS-759
/** @purity pure */
function writtenWorkingTimes(path: ParentPath, workingTimes: readonly WorkingTime[] | undefined): PlacedChild[] {
  if (workingTimes === undefined || workingTimes.length === 0) return []
  const rows = workingTimes.map((one): XmlElement => ({
    name: 'WorkingTime',
    text: '',
    children: writtenChildren(path, writtenColumns(one, WORKING_TIME_COLUMNS), undefined),
  }))
  return [collection(WORKING_TIMES, rows)]
}
