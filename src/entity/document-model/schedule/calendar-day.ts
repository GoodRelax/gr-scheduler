// File: Schedule: the calendar day and the instant: their text form, their order and their numbers.
// @unit      UF-170  (docs/spec/05-07-design.md, table T-075)
// @component Schedule, layer documentModel (table T-062)
// @purity    pure

export interface CalendarDay {
  readonly year: number
  readonly month: number
  readonly day: number
}

// Spec: AT-28, AT-29
export type StoredText = string | null | undefined

// Trap: the day is the lexical date part; converting through a time zone moves it by one on some machines.
const DATE_HEAD = /^(\d{4})-(\d{2})-(\d{2})(?:[T ].*)?$/

// Spec: FR-054, EX-2
/** @purity pure */
export function dayOf(text: StoredText): CalendarDay | null {
  if (text === null || text === undefined) return null
  const hit = DATE_HEAD.exec(text.trim())
  if (hit === null) return null
  const [year, month, day] = [Number(hit[1]), Number(hit[2]), Number(hit[3])]
  if (month < 1 || month > 12 || day < 1 || day > lastDayOfMonth(year, month)) return null
  return { year, month, day }
}

export const MINUTES_PER_CALENDAR_DAY = 1440

const MINUTES_PER_HOUR = 60
const HOURS_PER_DAY = 24
const SECONDS_PER_MINUTE = 60

// Why: a date-time carries neither an offset nor fractional seconds (IV-14, JDG-3261); a time-only column still does.
const DATE_TIME_TAIL = /^(\d{2}):(\d{2})(?::(\d{2}))?$/

const CLOCK_TAIL = /^(\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?$/

const DATE_TIME_SPLIT = /^\d{4}-\d{2}-\d{2}(?:[T ](.*))?$/

// Spec: IMPS-765
/** @purity pure */
function minuteOfTimeText(text: string, tail: RegExp): number | null {
  const hit = tail.exec(text)
  if (hit === null) return null
  const [hour, minute, second] = [Number(hit[1]), Number(hit[2]), Number(hit[3] ?? 0)]
  if (hour >= HOURS_PER_DAY || minute >= MINUTES_PER_HOUR || second >= SECONDS_PER_MINUTE) return null
  return hour * MINUTES_PER_HOUR + minute
}

// Spec: FR-054, IV-14, IMPS-764, IMPS-766
/** @purity pure */
export function instantOf(text: StoredText): number | null {
  return instantOrDayInstantOf(text, midnightOf)
}

/** @purity pure */
function midnightOf(day: CalendarDay): number {
  return daySerialOf(day) * MINUTES_PER_CALENDAR_DAY
}

/** @purity pure */
export function instantOrDayInstantOf(text: StoredText, instantOfDay: (day: CalendarDay) => number): number | null {
  const read = dayWithTimeOf(dayOf(text), text)
  if (read === null) return null
  return read.minute === undefined ? instantOfDay(read.day) : midnightOf(read.day) + read.minute
}

interface DayWithTime {
  readonly day: CalendarDay
  readonly minute: number | undefined
}

/** @purity pure */
function dayWithTimeOf(day: CalendarDay | null, text: StoredText): DayWithTime | null {
  if (day === null || text === null || text === undefined) return null
  const tail = DATE_TIME_SPLIT.exec(text.trim())?.[1]
  if (tail === undefined) return { day, minute: undefined }
  const minute = minuteOfTimeText(tail, DATE_TIME_TAIL)
  return minute === null ? null : { day, minute }
}

// Spec: AT-161, AT-162, IMPS-765
/** @purity pure */
export function minuteOfClockText(text: string): number | null {
  return minuteOfTimeText(text.trim(), CLOCK_TAIL)
}

const OFFSET = '(Z|[+-]\\d{2}:?\\d{2})'

const OFFSET_OR_FRACTION = new RegExp(`^(\\d{4}-\\d{2}-\\d{2})(?:[T ](\\d{2}:\\d{2})(?:(:\\d{2})(\\.\\d+)?${OFFSET}?)?|${OFFSET})?$`)

const OFFSET_PARTS = /^([+-])(\d{2}):?(\d{2})$/

const MAX_OFFSET_MINUTES = 14 * 60

/** @purity pure */
function offsetMinutesOf(offset: string | undefined, fromUtcOffsetMinutes: number): number | null {
  if (offset === undefined || offset === 'Z') return offset === undefined ? fromUtcOffsetMinutes : 0
  const parts = OFFSET_PARTS.exec(offset)
  const [hours, minutes] = [Number(parts?.[2]), Number(parts?.[3])]
  const size = hours * MINUTES_PER_HOUR + minutes
  if (parts === null || minutes >= MINUTES_PER_HOUR || size > MAX_OFFSET_MINUTES) return null
  return parts[1] === '-' ? -size : size
}

// Spec: IMPS-764, MG-15, IMPS-2110
export interface DateTimeConversion {
  readonly text: string | null
  readonly isOffsetDropped: boolean
  readonly isFractionDropped: boolean
  readonly isTimeZoneConverted: boolean
}

const UNREADABLE: DateTimeConversion = { text: null, isOffsetDropped: false, isFractionDropped: false, isTimeZoneConverted: false }

interface DateTimeParts {
  readonly text: string
  readonly date: string
  readonly instant: number | null
  readonly fraction: string | undefined
  readonly offset: string | undefined
  readonly offsetMinutes: number
}

/** @purity pure */
function dateTimePartsOf(text: StoredText, fromUtcOffsetMinutes: number): DateTimeParts | null {
  const hit = OFFSET_OR_FRACTION.exec(text?.trim() ?? '')
  if (hit === null || dayOf(hit[1]) === null) return null
  const [whole, date, clock, seconds, fraction, timeOffset, dateOffset] = hit
  const offset = timeOffset ?? dateOffset
  const offsetMinutes = offsetMinutesOf(offset, fromUtcOffsetMinutes)
  const instant = clock === undefined ? null : instantOf(`${date}T${clock}${seconds ?? ''}`)
  if (offsetMinutes === null || (clock !== undefined && instant === null)) return null
  return { text: whole, date: date as string, instant, fraction, offset, offsetMinutes }
}

// Spec: IMPS-764, IV-14, MG-15
// Why: converted once (its own offset, else its zone; seconds cut; a space for the T as IV-14 reads it); a calendar day drops only offset and fraction.
/** @purity pure */
export function convertedDateTimeOf(text: StoredText, toUtcOffsetMinutes: number, fromUtcOffsetMinutes: number, isCalendarDay = false): DateTimeConversion {
  const parts = dateTimePartsOf(text, fromUtcOffsetMinutes)
  if (parts === null) return UNREADABLE
  const shift = parts.instant === null || isCalendarDay ? 0 : toUtcOffsetMinutes - parts.offsetMinutes
  const flags = { isOffsetDropped: parts.offset !== undefined, isFractionDropped: parts.fraction !== undefined, isTimeZoneConverted: shift !== 0 && parts.offset === undefined }
  if (!flags.isOffsetDropped && !flags.isFractionDropped && shift === 0) return { text: parts.text, ...flags }
  if (parts.instant === null) return { text: parts.date, ...flags }
  return { text: `${textOfInstant(parts.instant + shift).slice(0, -3)}:00`, ...flags }
}

/** @purity pure */
export function isDateWithoutTime(text: string): boolean {
  return dayOf(text) !== null && DATE_TIME_SPLIT.exec(text.trim())?.[1] === undefined
}

/** @purity pure */
export function dayOfInstant(instant: number): CalendarDay {
  return dayFromSerial(Math.floor(instant / MINUTES_PER_CALENDAR_DAY))
}

export interface DefaultFinishHolder {
  readonly defaultFinishTime?: string | null | undefined
}

/** @purity pure */
function isMidnightFinishHeld(held: DefaultFinishHolder): boolean {
  return typeof held.defaultFinishTime === 'string' && minuteOfClockText(held.defaultFinishTime) === 0
}

// Spec: IMPS-766, IMPS-767
// Why: an end at 00:00 closes the day before; the day shown is shownDayOf.
/** @purity pure */
export function finishSideDayOf(text: StoredText, held: DefaultFinishHolder): CalendarDay | null {
  const read = dayWithTimeOf(dayOf(text), text)
  if (read === null) return null
  const isAtMidnight = read.minute === undefined ? isMidnightFinishHeld(held) : read.minute === 0
  return isAtMidnight ? dayFromSerial(daySerialOf(read.day) - 1) : read.day
}

// Spec: IMPS-766
/** @purity pure */
export function shownDayOf(text: StoredText): CalendarDay | null {
  return dayOf(text)
}

// Why: startSideOf is the side a task's start text is read on, not where a bar or a line starts; a milestone's start side is a finish-side date-time (T-350 WT-5), so 00:00:00 closes the day before (IMPS-766).
export type DateTimeSide = 'start' | 'finish'

/** @purity pure */
export function startSideOf(task: { readonly milestone?: boolean }): DateTimeSide {
  return task.milestone === true ? 'finish' : 'start'
}

/** @purity pure */
export function dayOnSideOf(text: StoredText, side: DateTimeSide, held: DefaultFinishHolder): CalendarDay | null {
  return side === 'start' ? dayOf(text) : finishSideDayOf(text, held)
}

// Trap: the day a start column (start, actualStart, resume) covers; for a milestone it is the finish-side day (WT-5, IMPS-766).
/** @purity pure */
export function startColumnDayOf(task: { readonly milestone?: boolean }, text: StoredText, held: DefaultFinishHolder): CalendarDay | null {
  return dayOnSideOf(text, startSideOf(task), held)
}

const NO_DEFAULT_FINISH: DefaultFinishHolder = {}

// Spec: IMPS-766, IMPS-767
/** @purity pure */
export function coveredDayReaderOf(held: DefaultFinishHolder = NO_DEFAULT_FINISH): (text: StoredText, side: DateTimeSide) => CalendarDay | null {
  return (text, side) => dayOnSideOf(text, side, held)
}

// Spec: FR-054, IMPS-766
/** @purity pure */
export function planDaysOf(task: { readonly milestone?: boolean; readonly start?: StoredText; readonly finish?: StoredText }, held: DefaultFinishHolder):
  { readonly start: CalendarDay; readonly finish: CalendarDay } | null {
  const start = startColumnDayOf(task, task.start, held)
  const finish = finishSideDayOf(task.finish, held)
  return start === null || finish === null ? null : { start, finish }
}

/** @purity pure */
export function textOfInstant(instant: number): string {
  const day = dayOfInstant(instant)
  const minute = instant - daySerialOf(day) * MINUTES_PER_CALENDAR_DAY
  const pad = (n: number): string => String(n).padStart(2, '0')
  return textOfDayAt(day, `${pad(Math.floor(minute / MINUTES_PER_HOUR))}:${pad(minute % MINUTES_PER_HOUR)}:00`)
}

export const DAY_START_TIME = '00:00:00'
export const DAY_END_TIME = '23:59:00'

/** @purity pure */
export function dateTextOf(day: CalendarDay): string {
  const pad = (n: number, width: number): string => String(n).padStart(width, '0')
  return `${pad(day.year, 4)}-${pad(day.month, 2)}-${pad(day.day, 2)}`
}

// Spec: EX-7, UF-170, IMPS-946
/** @purity pure */
export function textOfDayAt(day: CalendarDay, time: string): string {
  return `${dateTextOf(day)}T${time}`
}

// Trap: this is the day's KEY, read back by dayOf and used as a Map key on per-frame paths;
// a writer that stores a column picks a side (textOfDayStart, textOfStartSide, ...) instead.
/** @purity pure */
export function textOfDay(day: CalendarDay): string {
  return textOfDayAt(day, DAY_START_TIME)
}

/** @purity pure */
export function textOfDayStart(day: CalendarDay): string {
  return textOfDayAt(day, DAY_START_TIME)
}

/** @purity pure */
export function textOfDayEnd(day: CalendarDay): string {
  return textOfDayAt(day, DAY_END_TIME)
}

/** @purity pure */
export function compareDays(a: CalendarDay, b: CalendarDay): number {
  if (a.year !== b.year) return a.year - b.year
  if (a.month !== b.month) return a.month - b.month
  return a.day - b.day
}

/** @purity pure */
export function isSameDay(left: StoredText, right: StoredText): boolean {
  const leftDay = dayOf(left)
  const rightDay = dayOf(right)
  if (leftDay === null || rightDay === null) return (left ?? null) === (right ?? null)
  return compareDays(leftDay, rightDay) === 0
}

const LAST_YEAR_DATE_UTC_SHIFTS = 99

// Why: Date.UTC reads the years 0 to 99 as 1900 to 1999, so a typed 0075 would come back as 1975
// and pass the accepted range (T-214); setUTCFullYear takes the year as written.
/** @purity pure */
function utcMillisecondsOf(year: number, monthIndex: number, day: number): number {
  const millis = Date.UTC(year, monthIndex, day)
  if (year < 0 || year > LAST_YEAR_DATE_UTC_SHIFTS) return millis
  const at = new Date(millis)
  at.setUTCFullYear(year, monthIndex, day)
  return at.getTime()
}

const MILLISECONDS_PER_UTC_DAY = 86_400_000

/** @purity pure */
export function daySerialOf(day: CalendarDay): number {
  return utcMillisecondsOf(day.year, day.month - 1, day.day) / MILLISECONDS_PER_UTC_DAY
}

/** @purity pure */
export function calendarDaysBetween(from: CalendarDay, to: CalendarDay): number {
  return daySerialOf(to) - daySerialOf(from)
}

export interface CalendarSpan {
  readonly years: number
  readonly months: number
  readonly days: number
  readonly dayCount: number
}

const MONTHS_PER_YEAR = 12
const DAYS_IN_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
const FEBRUARY = 2

/** @purity pure */
function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0
}

/** @purity pure */
function lastDayOfMonth(year: number, month: number): number {
  return month === FEBRUARY && isLeapYear(year) ? 29 : (DAYS_IN_MONTH[month - 1] ?? 31)
}

/** @purity pure */
function monthsAfter(day: CalendarDay, months: number): CalendarDay {
  const index = day.year * MONTHS_PER_YEAR + (day.month - 1) + months
  const year = Math.floor(index / MONTHS_PER_YEAR)
  const month = index - year * MONTHS_PER_YEAR + 1
  return { year, month, day: Math.min(day.day, lastDayOfMonth(year, month)) }
}

/** @purity pure */
export function calendarSpanOf(a: CalendarDay, b: CalendarDay): CalendarSpan {
  const [early, late] = compareDays(a, b) <= 0 ? [a, b] : [b, a]
  const gap = (late.year - early.year) * MONTHS_PER_YEAR + (late.month - early.month)
  const months = compareDays(monthsAfter(early, gap), late) <= 0 ? gap : gap - 1
  return {
    years: Math.floor(months / MONTHS_PER_YEAR),
    months: months % MONTHS_PER_YEAR,
    days: calendarDaysBetween(monthsAfter(early, months), late),
    dayCount: calendarDaysBetween(early, late),
  }
}

/** @purity pure */
export function dayFromSerial(value: number): CalendarDay {
  const at = new Date(Date.UTC(1970, 0, 1 + value))
  return { year: at.getUTCFullYear(), month: at.getUTCMonth() + 1, day: at.getUTCDate() }
}

const DAYS_PER_WEEK = 7
const WEEKDAY_INDEX_OF_SERIAL_0 = 4

// Why: the working-time walk asks once per walked day of every Task on every frame, so no Date is made here, and instantOrDayInstantOf reads a text once (DFC-4189).
/** @purity pure */
export function utcWeekdayIndexOfSerial(value: number): number {
  return (((value + WEEKDAY_INDEX_OF_SERIAL_0) % DAYS_PER_WEEK) + DAYS_PER_WEEK) % DAYS_PER_WEEK
}

// Spec: FR-159, WH-1, IMPS-766
/** @purity pure */
export function earliestPlanStartDayOf(tasks: readonly { readonly start?: StoredText }[]): CalendarDay | null {
  let earliest: CalendarDay | null = null
  for (const task of tasks) {
    if (instantOf(task.start) === null) continue
    const day = shownDayOf(task.start)
    if (day !== null && (earliest === null || compareDays(day, earliest) < 0)) earliest = day
  }
  return earliest
}

/** @purity pure */
function dayWithoutTimeOf(text: StoredText): CalendarDay | null {
  return typeof text === 'string' && isDateWithoutTime(text) ? dayOf(text) : null
}

export interface DefaultMinutes {
  readonly start: number
  readonly finish: number
}

// Spec: IMPS-2360, IMPS-396, RV-1, RV-6, DA-4
/** @purity pure */
export function markInstantOf(instant: number, defaults: DefaultMinutes): number {
  const midnight = Math.floor(instant / MINUTES_PER_CALENDAR_DAY) * MINUTES_PER_CALENDAR_DAY
  const minute = instant - midnight
  if (minute <= defaults.start) return midnight
  if (defaults.finish === 0 || minute >= defaults.finish) return midnight + MINUTES_PER_CALENDAR_DAY
  return instant
}

// Spec: RV-1, RV-6, BL-2, DA-4, FR-054, FR-158, IMPS-396, IMPS-397, IMPS-721, IMPS-767, IMPS-2360, WT-5
/** @purity pure */
export function edgeInstantOf(text: StoredText, reading: DateTimeSide, onSide: (text: StoredText, side: DateTimeSide) => number | null,
                              isTimeOfDayVisible: boolean, defaults: DefaultMinutes): number | null {
  if (!isTimeOfDayVisible && reading === 'start') {
    const day = dayWithoutTimeOf(text)
    if (day !== null) return daySerialOf(day) * MINUTES_PER_CALENDAR_DAY
  }
  const instant = onSide(text, reading)
  return instant === null || isTimeOfDayVisible ? instant : markInstantOf(instant, defaults)
}
