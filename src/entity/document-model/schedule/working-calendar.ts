// File: Schedule: working days on the document's calendar: judged, counted, stepped, a lag's working days, the actual length.
// @unit      UF-128  (docs/spec/05-07-design.md, table T-075)
// @component Schedule, layer documentModel (table T-062)
// @purity    pure

import {
  MINUTES_PER_CALENDAR_DAY, compareDays, dayFromSerial, utcWeekdayIndexOfSerial, dayOf, dayOnSideOf, finishSideDayOf,
  instantOf, isDateWithoutTime, minuteOfClockText, planDaysOf, daySerialOf, shownDayOf, startColumnDayOf, startSideOf, textOfDay, textOfDayAt,
  type DefaultFinishHolder,
  type CalendarDay, type DateTimeSide, type StoredText,
} from './calendar-day'
import { SETTINGS_CONSTANTS } from '../document-settings/document-settings'
import { progressStatus } from './progress-status'
import { standardTimeZoneKeyOf, viewTimeZoneInEffectOf, viewWallOfDataWall, zoneClockOf } from './time-zone'
import {
  DEFAULT_CALENDAR_VALUES, type Calendar, type Exception, type PredecessorLink, type Project, type ScheduleData, type Task,
  type WeekDay, type WorkingTime,
} from './schedule-entities'

export interface WorkingCalendar {
  readonly calendar: Calendar
  readonly weekDays: readonly WeekDay[]
  readonly exceptions: readonly Exception[]
  readonly weekStartDay?: number | null
  // Why: a date without a time on the finish side is read at the document's default finish time (IMPS-767).
  readonly defaultStartTime?: string | null
  readonly defaultFinishTime?: string | null
}

interface ExceptionSpan {
  readonly place: number
  readonly from: number
  readonly toInclusive: number
  readonly isWorking: boolean
}

interface CalendarIndex {
  readonly exceptionSpans: readonly ExceptionSpan[]
  readonly worksWeekday: readonly (boolean | undefined)[]
}

export const DAILY_RECURRENCE_KIND = 1
const NO_RECURRENCE_KIND = 9
const ONE_DAY_PERIOD = 1

// Spec: AT-82, AT-204, FR-054, IMPS-758
/** @purity pure */
export function isNonRecurringException(exception: Pick<Exception, 'type' | 'period'>): boolean {
  const kind = exception.type
  if (kind === undefined || kind === NO_RECURRENCE_KIND) return true
  if (kind !== DAILY_RECURRENCE_KIND) return false
  return exception.period === undefined || exception.period === ONE_DAY_PERIOD
}

const NO_ROWS: readonly never[] = []

// Why: a document may hold no project; every key of one is optional, so an empty one reads every default.
const NO_PROJECT: Project = {}

/** @purity pure */
export function projectOf(schedule: ScheduleData): Project {
  return schedule.project ?? NO_PROJECT
}

// Trap: build it once per walk, never per day: the layout counts working days for every Task each frame.
/** @purity pure */
function indexOfCalendar(within: WorkingCalendar): CalendarIndex {
  const exceptionSpans: ExceptionSpan[] = []
  for (const [place, exception] of within.exceptions.entries()) {
    if (!isNonRecurringException(exception)) continue
    const from = dayOf(exception.fromDate ?? null)
    if (from === null) continue
    const toInclusive = dayOf(exception.toDate ?? null) ?? from
    exceptionSpans.push({
      place,
      from: daySerialOf(from),
      toInclusive: daySerialOf(toInclusive),
      isWorking: exception.dayWorking === true,
    })
  }

  const worksWeekday: (boolean | undefined)[] = new Array<boolean | undefined>(8)
  for (const weekDay of within.weekDays) {
    const dayType = weekDay.dayType
    if (dayType < 1 || dayType > 7) continue
    if (worksWeekday[dayType] === undefined) worksWeekday[dayType] = weekDay.dayWorking === true
  }

  return { exceptionSpans, worksWeekday }
}

/** @purity pure */
function isWorkingDayAt(index: CalendarIndex, atSerial: number): boolean {
  for (const span of index.exceptionSpans) {
    if (atSerial >= span.from && atSerial <= span.toInclusive) return span.isWorking
  }
  return index.worksWeekday[dayTypeAt(atSerial)] === true
}

/** @purity pure */
function dayTypeAt(atSerial: number): number {
  return utcWeekdayIndexOfSerial(atSerial) + 1
}

/** @purity pure */
export function isWorkingDay(within: WorkingCalendar, day: CalendarDay): boolean {
  return isWorkingDayAt(indexOfCalendar(within), daySerialOf(day))
}

// Spec: AT-73, AT-74, AT-158
/** @purity pure */
export function weekDayEntryOf(dayType: WeekDay['dayType'], dayWorking: boolean): WeekDay {
  return { dayType, dayWorking }
}

// Trap: S-106 is in dayType numbering (1 = Sunday), not weekStartDay's (0 = Sunday).
const DEFAULT_WEEK_DAYS: readonly WeekDay[] = ([1, 2, 3, 4, 5, 6, 7] as const).map((dayType) =>
  weekDayEntryOf(dayType, DEFAULT_CALENDAR_VALUES['S-106'].includes(dayType)))

// Trap: uid 0 is no stored Uid (1 or more): this calendar is never written, only read when none is held.
const DEFAULT_CALENDAR: Calendar = {
  uid: 0,
  isBaseCalendar: true,
  weekDays: DEFAULT_WEEK_DAYS,
}

// Why: baseCalendarUid is not walked, and the import does not resolve it either: MS Project points the project at a base calendar.
// Spec: FR-054, IMPS-755, IMPS-757, IMPS-762, IMPS-763
/** @purity pure */
export function workingCalendarOf(schedule: ScheduleData): WorkingCalendar {
  const project = projectOf(schedule)
  const calendars = schedule.calendars ?? NO_ROWS
  const named = project.calendarUid
  const held = named === undefined ? undefined : calendars.find((one) => one.uid === named)
  const base = calendars.find((one) => one.isBaseCalendar === true)
  const calendar = held ?? base ?? DEFAULT_CALENDAR
  return {
    calendar,
    weekDays: calendar.weekDays ?? NO_ROWS,
    exceptions: calendar.exceptions ?? NO_ROWS,
    weekStartDay: project.weekStartDay ?? null,
    defaultStartTime: project.defaultStartTime ?? null,
    defaultFinishTime: project.defaultFinishTime ?? null,
  }
}

// Spec: AT-157, AT-176
/** @purity pure */
export function scheduleDataZoneKeyOf(schedule: ScheduleData): string {
  return standardTimeZoneKeyOf(schedule.scheduleDataTimeZone.utcOffset)
}

const ACCEPTED_DAY_SPAN = daySpanOf(
  SETTINGS_CONSTANTS.importMinDate,
  SETTINGS_CONSTANTS.importMaxDate,
)

/** @purity pure */
function daySpanOf(fromText: string, toText: string): number {
  const from = dayOf(fromText)
  const to = dayOf(toText)
  if (from === null || to === null) {
    throw new Error(`S-119 / S-120: ${fromText} to ${toText} is not a pair of days`)
  }
  return daySerialOf(to) - daySerialOf(from)
}

export class NoWorkingDayReached extends Error {
  /** @purity pure */
  constructor(readonly calendarUid: number) {
    super(`calendar ${calendarUid} works no day inside the accepted range`)
    this.name = 'NoWorkingDayReached'
  }
}

export class DaySpanTooWide extends Error {
  /** @purity pure */
  constructor(readonly from: CalendarDay, readonly to: CalendarDay) {
    super(
      `${textOfDay(from)} to ${textOfDay(to)} is wider than the `
      + `${ACCEPTED_DAY_SPAN} days the accepted range holds`,
    )
    this.name = 'DaySpanTooWide'
  }
}

type CalendarWalkFailure = NoWorkingDayReached | DaySpanTooWide
const isWalkFailure = (value: unknown): value is CalendarWalkFailure => value instanceof NoWorkingDayReached || value instanceof DaySpanTooWide
const negatedWalk = <F>(walked: number | F): number | F => (typeof walked === 'number' ? -walked : walked)

/** @purity pure */
function walkedOrStopped<T>(walked: T | CalendarWalkFailure): T {
  if (isWalkFailure(walked)) throw walked
  return walked
}

/** @purity pure */
export function workingDaysBetween(within: WorkingCalendar, from: CalendarDay, to: CalendarDay): number {
  return walkedOrStopped(workingDaysAt(indexOfCalendar(within), from, to))
}

/** @purity pure */
function workingDaysAt(index: CalendarIndex, from: CalendarDay, to: CalendarDay): number | DaySpanTooWide {
  const start = daySerialOf(from)
  const stop = daySerialOf(to)
  if (Math.abs(stop - start) > ACCEPTED_DAY_SPAN) return new DaySpanTooWide(from, to)
  const step = stop < start ? -1 : 1
  let counted = 0
  for (let at = start; at !== stop; at += step) {
    if (isWorkingDayAt(index, step > 0 ? at : at - 1)) counted += step
  }
  return counted
}

/** @purity pure */
export function dateFromWorkingDays(within: WorkingCalendar, from: CalendarDay, workingDays: number): CalendarDay {
  return workingDayWalkerOf(within).dateFromWorkingDays(from, workingDays)
}

// Why: not dateFromWorkingDays(from, 1), which answers a half-open end bound (Saturday for a Friday).
// Spec: FR-043, FR-054
/** @purity pure */
export function nextWorkingDay(within: WorkingCalendar, from: CalendarDay): CalendarDay {
  const index = indexOfCalendar(within)
  return dayFromSerial(walkedOrStopped(nearestWorkingSerial(index, daySerialOf(from), 1, within.calendar.uid)))
}

/** @purity pure */
function nearestWorkingSerial(index: CalendarIndex, fromSerial: number, step: 1 | -1, calendarUid: number): number | NoWorkingDayReached {
  let at = fromSerial + step
  let walked = 0
  while (!isWorkingDayAt(index, at)) {
    if (walked++ > ACCEPTED_DAY_SPAN) return new NoWorkingDayReached(calendarUid)
    at += step
  }
  return at
}

/** @purity pure */
function rankZeroSerial(index: CalendarIndex, day: CalendarDay, calendarUid: number): number | NoWorkingDayReached {
  const at = daySerialOf(day)
  return isWorkingDayAt(index, at) ? at : nearestWorkingSerial(index, at, -1, calendarUid)
}

export interface MovedDay {
  readonly day: CalendarDay
  readonly isPulled: boolean
}

export interface WorkingDayShift {
  readonly fromZero: CalendarDay
  readonly toZero: CalendarDay
  readonly isNewStartNonWorking: boolean
  readonly workingDays: number
  readonly moveDay: (day: CalendarDay) => MovedDay
}

// Spec: FR-159, T-379, WH-2, WH-3, WH-4, WH-5
// Why: the one mapping the write, the question's counts and the Agent API share (R2.21); counts and walk are made
// once here and moveDay only reads them (RVF-46). A day outside them is counted afresh, alone.
/** @purity pure */
export function workingDayShiftOf(within: WorkingCalendar, currentStart: CalendarDay, newStart: CalendarDay, daysToMove: readonly CalendarDay[] = []): WorkingDayShift {
  const index = indexOfCalendar(within)
  const uid = within.calendar.uid
  const fromZero = walkedOrStopped(rankZeroSerial(index, currentStart, uid))
  const toZero = walkedOrStopped(rankZeroSerial(index, newStart, uid))
  const reach = serialReachOf([fromZero, toZero, ...daysToMove.map(daySerialOf)])
  const counts = rankCountsOf(index, fromZero, reach.last - fromZero, fromZero - reach.first + 1)
  const walk = rankWalkOf(index, toZero, uid, lastOf(counts.ahead), lastOf(counts.behind))
  return {
    fromZero: dayFromSerial(fromZero),
    toZero: dayFromSerial(toZero),
    isNewStartNonWorking: toZero !== daySerialOf(newStart),
    workingDays: walkedOrStopped(rankAt(index, counts, toZero)),
    /** @purity pure */
    moveDay: (day) => walkedOrStopped(movedDayOf(index, counts, walk, day)),
  }
}

/** @purity pure */
function movedDayOf(index: CalendarIndex, counts: RankCounts, walk: RankWalk, day: CalendarDay): MovedDay | CalendarWalkFailure {
  const at = daySerialOf(day)
  const isPulled = !isWorkingDayAt(index, at)
  const source = isPulled ? nearestWorkingSerial(index, at, -1, walk.calendarUid) : at
  const rank = isWalkFailure(source) ? source : rankAt(index, counts, source)
  const reached = isWalkFailure(rank) ? rank : serialAtRank(index, walk, rank)
  return isWalkFailure(reached) ? reached : { day: dayFromSerial(reached), isPulled }
}

/** @purity pure */
function serialReachOf(serials: readonly number[]): { readonly first: number; readonly last: number } {
  let first = Number.POSITIVE_INFINITY
  let last = Number.NEGATIVE_INFINITY
  for (const at of serials) {
    first = Math.min(first, at)
    last = Math.max(last, at)
  }
  return { first, last }
}

/** @purity pure */
function lastOf(values: readonly number[]): number {
  return values[values.length - 1] ?? 0
}

// Why: ahead[n] counts the working days in [zero, zero + n), behind[n] those in [zero - n, zero).
interface RankCounts {
  readonly zero: number
  readonly ahead: readonly number[]
  readonly behind: readonly number[]
}

// Spec: WH-3
/** @purity pure */
function rankCountsOf(index: CalendarIndex, zero: number, aheadSize: number, behindSize: number): RankCounts {
  return {
    zero,
    ahead: countsFrom(index, zero, 1, Math.min(aheadSize, ACCEPTED_DAY_SPAN)),
    behind: countsFrom(index, zero, -1, Math.min(behindSize, ACCEPTED_DAY_SPAN)),
  }
}

/** @purity pure */
function countsFrom(index: CalendarIndex, zero: number, step: 1 | -1, size: number): readonly number[] {
  const counts = [0]
  for (let at = 1; at <= size; at += 1) {
    const covered = step > 0 ? zero + at - 1 : zero - at
    counts.push((counts[at - 1] ?? 0) + (isWorkingDayAt(index, covered) ? 1 : 0))
  }
  return counts
}

// Spec: WH-3
/** @purity pure */
function rankAt(index: CalendarIndex, counts: RankCounts, atSerial: number): number | DaySpanTooWide {
  const offset = atSerial - counts.zero
  const size = Math.abs(offset)
  if (size > ACCEPTED_DAY_SPAN) return new DaySpanTooWide(dayFromSerial(counts.zero), dayFromSerial(atSerial))
  const held = offset >= 0 ? counts.ahead : counts.behind
  if (size >= held.length) return rankAt(index, rankCountsOf(index, counts.zero, offset, -offset), atSerial)
  return offset >= 0 ? (held[size] ?? 0) : -(held[size] ?? 0)
}

// Why: ahead[n] is the n-th working day after zero, behind[n] the n-th before; a stopped side found none (T-214).
interface RankWalk {
  readonly zero: number
  readonly calendarUid: number
  readonly ahead: readonly number[]
  readonly behind: readonly number[]
  readonly isAheadStopped: boolean
  readonly isBehindStopped: boolean
}

// Spec: WH-4
/** @purity pure */
function rankWalkOf(index: CalendarIndex, zero: number, calendarUid: number, aheadRank: number, behindRank: number): RankWalk {
  const ahead = workingDaysWalked(index, zero, 1, aheadRank)
  const behind = workingDaysWalked(index, zero, -1, behindRank)
  return {
    zero,
    calendarUid,
    ahead: ahead.days,
    behind: behind.days,
    isAheadStopped: ahead.isStopped,
    isBehindStopped: behind.isStopped,
  }
}

/** @purity pure */
function workingDaysWalked(index: CalendarIndex, zero: number, step: 1 | -1, rank: number): { readonly days: readonly number[]; readonly isStopped: boolean } {
  const days = [zero]
  while (days.length <= rank) {
    let at = (days[days.length - 1] ?? zero) + step
    let walked = 0
    while (!isWorkingDayAt(index, at)) {
      if (walked++ > ACCEPTED_DAY_SPAN) return { days, isStopped: true }
      at += step
    }
    days.push(at)
  }
  return { days, isStopped: false }
}

// Spec: WH-4
/** @purity pure */
function serialAtRank(index: CalendarIndex, walk: RankWalk, rank: number): number | NoWorkingDayReached {
  const isAhead = rank >= 0
  const held = isAhead ? walk.ahead : walk.behind
  const size = Math.abs(rank)
  if (size < held.length) return held[size] ?? walk.zero
  if (isAhead ? walk.isAheadStopped : walk.isBehindStopped) return new NoWorkingDayReached(walk.calendarUid)
  return serialAtRank(index, rankWalkOf(index, walk.zero, walk.calendarUid, isAhead ? size : 0, isAhead ? 0 : size), rank)
}

// Spec: FR-159, WH-1, IMPS-766
// Why: the window shows this day, so a milestone at 00:00 counts from the day it is shown as, not the day before.
/** @purity pure */
export function earliestPlanStartDayOf(tasks: readonly Pick<Task, 'start' | 'milestone'>[]): CalendarDay | null {
  let earliest: CalendarDay | null = null
  for (const task of tasks) {
    if (instantOf(task.start) === null) continue
    const day = shownDayOf(task.start)
    if (day !== null && (earliest === null || compareDays(day, earliest) < 0)) earliest = day
  }
  return earliest
}

// Spec: FR-011, T-019, IMPS-408
/** @purity pure */
export function actualLastDay(task: Task, held: DefaultFinishHolder): CalendarDay | null {
  if (progressStatus(task) === 'notStarted') return null
  return finishSideDayOf(task.actualFinish ?? task.actualStop ?? null, held)
}

// Spec: FR-011, IV-21, IMPS-403
/** @purity pure */
export function actualLengthOf(within: WorkingCalendar, start: CalendarDay, lastDay: CalendarDay): number {
  const order = compareDays(lastDay, start)
  if (order < 0) return -workingDaysBetween(within, lastDay, start)
  if (order === 0) return 1
  const between = workingDaysBetween(within, dayFromSerial(daySerialOf(start) + 1), lastDay)
  return between + 2
}

export { dayOnSideOf, planDaysOf, startColumnDayOf, startSideOf, type DateTimeSide }

type MilestoneMark = Partial<Pick<Task, 'milestone'>>

type PlannedEnds = Pick<Task, 'start' | 'finish'> & MilestoneMark

const START_SIDE_COLUMNS: ReadonlySet<string> = new Set(['start', 'actualStart', 'plannedResume'])

// Spec: T-350, FR-054, WT-2, WT-3, IMPS-908
/** @purity pure */
export function sideOfTaskColumn(task: MilestoneMark, column: string): DateTimeSide {
  return START_SIDE_COLUMNS.has(column) ? startSideOf(task) : 'finish'
}

export type ReadInstantOnSide = (text: StoredText, side: DateTimeSide) => number | null

// Spec: FR-054, WC-8
// Why: one calendar index per reader (hold it for one pass), built once when the reader is made (RVF-46).
/** @purity pure */
export function instantOnSideReader(within: WorkingCalendar | ScheduleData): ReadInstantOnSide {
  const index = timeIndexOf('calendar' in within ? within : workingCalendarOf(within))
  return /** @purity pure */ (text, side) => instantOnSideAt(index, text, side)
}

// Spec: IMPS-767
/** @purity pure */
function instantOnSideAt(index: TimeIndex, text: StoredText, side: DateTimeSide): number | null {
  const day = dayWithoutTimeOf(text)
  return day === null ? instantOf(text) : instantOfDayOnSide(index, day, side)
}

/** @purity pure */
function dayWithoutTimeOf(text: StoredText): CalendarDay | null {
  return typeof text === 'string' && isDateWithoutTime(text) ? dayOf(text) : null
}

// Spec: IMPS-767, IMPS-909, WT-1, WT-2
// Why: a start is the first working minute of its day; a finish is what the author gets by typing that day.
/** @purity pure */
function instantOfDayOnSide(index: TimeIndex, day: CalendarDay, side: DateTimeSide): number {
  const midnight = daySerialOf(day) * MINUTES_PER_CALENDAR_DAY
  if (side === 'finish') return midnight + index.defaultFinishMinute
  const own = spansAt(index, daySerialOf(day))
  const spans = own.length > 0 ? own : index.workingSet
  return midnight + (spans[0]?.from ?? 0)
}

// Spec: FR-054, WC-8
/** @purity pure */
export function instantOnSide(within: WorkingCalendar, text: StoredText, side: DateTimeSide): number | null {
  const day = dayWithoutTimeOf(text)
  return day === null ? instantOf(text) : instantOfDayOnSide(timeIndexOf(within), day, side)
}

// Spec: FR-156, S-574, T-375
/** @purity pure */
export function viewWallReader(dataRegion: string, viewTimeZone: unknown): (dataWall: number) => number {
  const viewRegion = viewTimeZoneInEffectOf(dataRegion, viewTimeZone)
  if (viewRegion === dataRegion) return (dataWall) => dataWall
  const dataClock = zoneClockOf(dataRegion)
  const viewClock = zoneClockOf(viewRegion)
  return (dataWall) => viewWallOfDataWall(dataClock, viewClock, dataWall)
}

// Spec: FR-054, FR-156, FR-158, T-375
/** @purity pure */
export function shownInstantReader(schedule: ScheduleData, viewTimeZone: unknown): ReadInstantOnSide {
  const read = instantOnSideReader(schedule)
  const toView = viewWallReader(scheduleDataZoneKeyOf(schedule), viewTimeZone)
  return /** @purity pure */ (text, side) => {
    const at = read(text, side)
    return at === null ? null : toView(at)
  }
}

/** @purity pure */
export function plannedInstantsOf(within: WorkingCalendar, task: PlannedEnds): readonly [number, number] | null {
  return plannedInstantsBy((text, side) => instantOnSide(within, text, side), task)
}

/** @purity pure */
function plannedInstantsBy(onSide: ReadInstantOnSide, task: PlannedEnds): readonly [number, number] | null {
  const start = onSide(task.start, startSideOf(task))
  const finish = onSide(task.finish, 'finish')
  return start === null || finish === null ? null : [start, finish]
}

// Spec: FR-011, T-019
/** @purity pure */
export function actualInstantsOf(within: WorkingCalendar, task: Task): readonly [number, number] | null {
  return actualInstantsBy((text, side) => instantOnSide(within, text, side), task)
}

/** @purity pure */
function actualInstantsBy(onSide: ReadInstantOnSide, task: Task): readonly [number, number] | null {
  const start = onSide(task.actualStart, startSideOf(task))
  const end = onSide(actualEndOf(task), 'finish')
  return start === null || end === null ? null : [start, end]
}

// Spec: IV-10, FR-054
/** @purity pure */
export function isPlanReversed(within: WorkingCalendar, task: PlannedEnds): boolean {
  const plan = plannedInstantsOf(within, task)
  return plan !== null && plan[1] < plan[0]
}

type CountOfMinutes = (within: WorkingCalendar, start: number, end: number) => number

/** @purity pure */
function plannedMinutesBy(count: CountOfMinutes, within: WorkingCalendar, task: Task): number | null {
  const plan = plannedInstantsOf(within, task)
  if (plan === null) return null
  return task.milestone === true ? 0 : count(within, plan[0], plan[1])
}

// Spec: DV-8, EX-12, IMPS-760
/** @purity pure */
export function plannedDurationMinutesOf(within: WorkingCalendar, task: Task): number | null {
  return plannedMinutesBy(workingMinutesBetween, within, task)
}

// Spec: EX-9
/** @purity pure */
export function isoDurationTextOfMinutes(minutes: number): string {
  const whole = Math.max(0, Math.round(minutes))
  return `PT${Math.floor(whole / 60)}H${whole % 60}M0S`
}

// Spec: FR-012, FR-011
/** @purity pure */
export function plannedLengthMinutesOf(within: WorkingCalendar, task: Task): number | null {
  return workingTimeCounterOf(within).plannedLengthMinutes(task)
}

// Spec: FR-011
/** @purity pure */
export function lastDayForLength(within: WorkingCalendar, start: CalendarDay, length: number): CalendarDay {
  return workingDayWalkerOf(within).lastDayForLength(start, length)
}

export interface WorkingDayWalker {
  readonly lastDayForLength: (start: CalendarDay, length: number) => CalendarDay
  readonly dateFromWorkingDays: (from: CalendarDay, workingDays: number) => CalendarDay
}

// Spec: IMPS-2081, FR-011
/** @purity pure */
export function workingDayWalkerOf(within: WorkingCalendar): WorkingDayWalker {
  const index = indexOfCalendar(within)
  const uid = within.calendar.uid
  return {
    /** @purity pure */
    dateFromWorkingDays: (from, workingDays) => {
      const end = serialFromWorkingDays(index, uid, daySerialOf(from), workingDays)
      return dayFromSerial(walkedOrStopped(end))
    },
    /** @purity pure */
    lastDayForLength: (start, length) => {
      if (length === 0) return start
      const isAhead = length > 0
      const end = serialFromWorkingDays(index, uid, daySerialOf(start) + (isAhead ? 1 : 0), isAhead ? length - 1 : length)
      return dayFromSerial(walkedOrStopped(end) - (isAhead ? 1 : 0))
    },
  }
}

/** @purity pure */
function serialFromWorkingDays(index: CalendarIndex, calendarUid: number, fromSerial: number, workingDays: number): number | NoWorkingDayReached {
  const step = workingDays < 0 ? -1 : 1
  let remaining = Math.abs(workingDays)
  let at = fromSerial
  let walked = 0
  while (remaining > 0) {
    if (walked++ > ACCEPTED_DAY_SPAN) return new NoWorkingDayReached(calendarUid)
    const covered = step > 0 ? at : at - 1
    at += step
    if (isWorkingDayAt(index, covered)) remaining -= 1
  }
  return at
}

export interface MinuteSpan {
  readonly from: number
  readonly to: number
}

interface TimeIndex {
  readonly days: CalendarIndex
  readonly weekdaySpans: readonly (readonly MinuteSpan[])[]
  readonly exceptionSpans: ReadonlyMap<number, readonly MinuteSpan[]>
  readonly workingSet: readonly MinuteSpan[]
  readonly defaultFinishMinute: number
}

const NO_SPANS: readonly MinuteSpan[] = []

/** @purity pure */
function minuteOfClock(text: string | undefined, isEnd: boolean): number | null {
  const at = text === undefined ? null : minuteOfClockText(text)
  if (at === null) return null
  return isEnd && at === 0 ? MINUTES_PER_CALENDAR_DAY : at
}

// Spec: AT-158, AT-159, AT-161, AT-162, IV-24
/** @purity pure */
function spansOfTimes(times: readonly WorkingTime[] | undefined): readonly MinuteSpan[] {
  const spans: MinuteSpan[] = []
  for (const time of times ?? NO_ROWS) {
    const from = minuteOfClock(time.fromTime, false)
    const to = minuteOfClock(time.toTime, true)
    if (from !== null && to !== null && from < to) spans.push({ from, to })
  }
  return spans.sort((a, b) => a.from - b.from)
}

const DEFAULT_SPANS: readonly MinuteSpan[] = spansOfTimes(defaultWorkingTimes())

/** @purity pure */
function defaultWorkingTimes(): readonly WorkingTime[] {
  return DEFAULT_CALENDAR_VALUES['S-580'].map(([fromTime, toTime]) => ({ fromTime, toTime }))
}

/** @purity pure */
function keyOfSpans(spans: readonly MinuteSpan[]): string {
  return spans.map((span) => `${span.from}-${span.to}`).join(',')
}

export interface WorkingTimeSet {
  readonly workingTimes: readonly WorkingTime[]
  readonly unlikeDayTypes: readonly number[]
}

// Spec: WC-8, WC-9, FR-088, IMPS-729
/** @purity pure */
export function workingTimeSetOf(within: WorkingCalendar): WorkingTimeSet {
  const startType = (within.weekStartDay ?? DEFAULT_CALENDAR_VALUES['S-108']) + 1
  const ordered = [...within.weekDays]
    .filter((one) => one.dayWorking === true && spansOfTimes(one.workingTimes).length > 0)
    .sort((a, b) => (a.dayType - startType + 7) % 7 - (b.dayType - startType + 7) % 7)
  const counts = new Map<string, number>()
  for (const one of ordered) {
    const key = keyOfSpans(spansOfTimes(one.workingTimes))
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  const best = ordered.reduce<WeekDay | undefined>(/** @purity pure */ (held, one) => {
    if (held === undefined) return one
    const count = (day: WeekDay): number => counts.get(keyOfSpans(spansOfTimes(day.workingTimes))) ?? 0
    return count(one) > count(held) ? one : held
  }, undefined)
  if (best === undefined) return { workingTimes: defaultWorkingTimes(), unlikeDayTypes: [] }
  const bestKey = keyOfSpans(spansOfTimes(best.workingTimes))
  const unlike = ordered.filter((one) => keyOfSpans(spansOfTimes(one.workingTimes)) !== bestKey)
  return { workingTimes: best.workingTimes ?? NO_ROWS, unlikeDayTypes: unlike.map((one) => one.dayType) }
}

// Spec: IMPS-759
/** @purity pure */
function timeIndexOf(within: WorkingCalendar): TimeIndex {
  const weekdaySpans: (readonly MinuteSpan[])[] = new Array<readonly MinuteSpan[]>(8).fill(NO_SPANS)
  for (const weekDay of [...within.weekDays].reverse()) {
    const dayType = weekDay.dayType
    if (dayType < 1 || dayType > 7) continue
    const own = spansOfTimes(weekDay.workingTimes)
    weekdaySpans[dayType] = weekDay.dayWorking !== true ? NO_SPANS : own.length > 0 ? own : DEFAULT_SPANS
  }
  const exceptionSpans = new Map<number, readonly MinuteSpan[]>()
  for (const [place, exception] of within.exceptions.entries()) {
    if (!isNonRecurringException(exception)) continue
    const own = spansOfTimes(exception.workingTimes)
    exceptionSpans.set(place, exception.dayWorking !== true ? NO_SPANS : own.length > 0 ? own : DEFAULT_SPANS)
  }
  return {
    days: indexOfCalendar(within),
    weekdaySpans,
    exceptionSpans,
    workingSet: spansOfTimes(workingTimeSetOf(within).workingTimes),
    defaultFinishMinute: defaultMinutesOf(within).finish,
  }
}

// Spec: IMPS-759
/** @purity pure */
function spansAt(index: TimeIndex, atSerial: number): readonly MinuteSpan[] {
  for (const span of index.days.exceptionSpans) {
    if (atSerial >= span.from && atSerial <= span.toInclusive) return index.exceptionSpans.get(span.place) ?? NO_SPANS
  }
  return index.weekdaySpans[dayTypeAt(atSerial)] ?? NO_SPANS
}

/** @purity pure */
function minutesInside(spans: readonly MinuteSpan[], from: number, to: number): number {
  let sum = 0
  for (const span of spans) sum += Math.max(0, Math.min(span.to, to) - Math.max(span.from, from))
  return sum
}

type SpansOfDay = (atSerial: number) => readonly MinuteSpan[]

// Why: the span [from, to) is walked over the half-open days [firstDay, endDayExclusive); a day it does not reach past midnight is not walked.
/** @purity pure */
function endDayExclusiveOf(to: number): number {
  return Math.ceil(to / MINUTES_PER_CALENDAR_DAY)
}

/** @purity pure */
function minutesOver(spansOfDay: SpansOfDay, from: number, to: number): number | DaySpanTooWide {
  const firstDay = Math.floor(from / MINUTES_PER_CALENDAR_DAY)
  const endDayExclusive = endDayExclusiveOf(to)
  if (endDayExclusive - firstDay > ACCEPTED_DAY_SPAN + 1) {
    return new DaySpanTooWide(dayFromSerial(firstDay), dayFromSerial(endDayExclusive - 1))
  }
  let sum = 0
  for (let at = firstDay; at < endDayExclusive; at += 1) {
    const base = at * MINUTES_PER_CALENDAR_DAY
    sum += minutesInside(spansOfDay(at), from - base, to - base)
  }
  return sum
}

// Spec: OD-1, OD-2, FR-054
// Why: one index for every day a frame paints; built per day it would parse the calendar again each day.
/** @purity pure */
export function workingSpansReader(within: WorkingCalendar): (atSerial: number) => readonly MinuteSpan[] {
  const index = timeIndexOf(within)
  return (atSerial) => spansAt(index, atSerial)
}

// Spec: FR-054, DV-8
/** @purity pure */
export function workingMinutesBetween(within: WorkingCalendar, from: number, to: number): number {
  return walkedOrStopped(workingMinutesAt(timeIndexOf(within), from, to))
}

/** @purity pure */
function workingMinutesAt(index: TimeIndex, from: number, to: number): number | DaySpanTooWide {
  if (to <= from) return to === from ? 0 : negatedWalk(workingMinutesAt(index, to, from))
  return minutesOver((at) => spansAt(index, at), from, to)
}

// Spec: IMPS-413, IMPS-414
/** @purity pure */
function edgeSpansOf(index: TimeIndex, startSerial: number, endSerial: number): SpansOfDay {
  return /** @purity pure */ (at) => {
    const held = spansAt(index, at)
    const isEdge = at === startSerial || at === endSerial
    return isEdge && !isWorkingDayAt(index.days, at) ? index.workingSet : held
  }
}

// Spec: FR-011, FR-012, IV-21, IMPS-412
/** @purity pure */
export function actualMinutesOf(within: WorkingCalendar, start: number, end: number): number {
  return end === start ? 0 : walkedOrStopped(actualMinutesAt(timeIndexOf(within), start, end))
}

// Spec: IMPS-407, IMPS-412, IMPS-415
/** @purity pure */
function actualMinutesAt(index: TimeIndex, start: number, end: number): number | DaySpanTooWide {
  const startSerial = Math.floor(start / MINUTES_PER_CALENDAR_DAY)
  const lastSerialInclusive = endDayExclusiveOf(end) - 1
  const spansOfDay = edgeSpansOf(index, startSerial, lastSerialInclusive)
  return end > start ? minutesOver(spansOfDay, start, end) : negatedWalk(minutesOver(spansOfDay, end, start))
}

export interface WorkingTimeCounter {
  plannedLengthMinutes(task: Task): number | null
  actualLengthMinutes(task: Task): number | null
}

// Spec: FR-011, FR-012, IMPS-460, IMPS-461
// Why: one calendar index for a whole recount, made with the counter; built per Task it parsed again (DFC-2472).
/** @purity pure */
export function workingTimeCounterOf(within: WorkingCalendar): WorkingTimeCounter {
  const index = timeIndexOf(within)
  const onSide: ReadInstantOnSide = (text, side) => instantOnSideAt(index, text, side)
  return {
    plannedLengthMinutes: (task) => walkedOrStopped(plannedLengthBy(index, onSide, task)),
    actualLengthMinutes: (task) => walkedOrStopped(lengthBetween(index, actualInstantsBy(onSide, task))),
  }
}

/** @purity pure */
function lengthBetween(index: TimeIndex, ends: readonly [number, number] | null): number | null | DaySpanTooWide {
  return ends === null ? null : ends[1] === ends[0] ? 0 : actualMinutesAt(index, ends[0], ends[1])
}

// Spec: FR-012, FR-011
/** @purity pure */
function plannedLengthBy(index: TimeIndex, onSide: ReadInstantOnSide, task: Task): number | null | DaySpanTooWide {
  const plan = plannedInstantsBy(onSide, task)
  return plan !== null && task.milestone === true ? 0 : lengthBetween(index, plan)
}

export interface WorkingCalendarReader {
  readonly onSide: ReadInstantOnSide
  readonly dayOnSide: (text: StoredText, side: DateTimeSide) => CalendarDay | null
  readonly spansAt: (atSerial: number) => readonly MinuteSpan[]
  readonly minutesBetween: (from: number, to: number) => number
  readonly actualMinutes: (start: number, end: number) => number
  readonly instantAfter: (from: number, minutes: number) => number
  readonly plannedLengthMinutes: (task: Task) => number | null
  readonly workingDaysBetween: (from: CalendarDay, to: CalendarDay) => number
}

// Spec: IMPS-2067, IMPS-2068, IMPS-2071
// Why: one calendar index and one reading per date text and side, made with one Delay Diagnosis and dropped with it.
/** @purity pure */
export function workingCalendarReaderOf(within: WorkingCalendar): WorkingCalendarReader {
  const index = timeIndexOf(within)
  const onSide = textMemoOf((text, side) => instantOnSideAt(index, text, side))
  return {
    onSide,
    dayOnSide: dayOnSideReader(within),
    spansAt: (atSerial) => spansAt(index, atSerial),
    minutesBetween: (from, to) => walkedOrStopped(workingMinutesAt(index, from, to)),
    actualMinutes: (start, end) => (end === start ? 0 : walkedOrStopped(actualMinutesAt(index, start, end))),
    instantAfter: (from, minutes) => walkedOrStopped(instantAfterAt(index, within.calendar.uid, from, minutes)),
    plannedLengthMinutes: (task) => walkedOrStopped(plannedLengthBy(index, onSide, task)),
    workingDaysBetween: (from, to) => walkedOrStopped(workingDaysAt(index.days, from, to)),
  }
}

// Spec: FR-054, T-350, WT-5, IMPS-2068
// Why: a finish side reads the minute before, so 00:00 is the day before.
/** @purity pure */
export function dayOnSideReader(held: DefaultFinishHolder): (text: StoredText, side: DateTimeSide) => CalendarDay | null {
  return textMemoOf((text, side) => dayOnSideOf(text, side, held))
}

// Spec: IMPS-2068, IMPS-2071
/** @purity pure */
function textMemoOf<T>(read: (text: StoredText, side: DateTimeSide) => T): (text: StoredText, side: DateTimeSide) => T {
  const held = { start: new Map<string, T>(), finish: new Map<string, T>() }
  return /** @purity non-pure */ (text, side) => {
    if (typeof text !== 'string') return read(text, side)
    const memo = held[side]
    if (memo.has(text)) return memo.get(text) as T
    const answer = read(text, side)
    memo.set(text, answer)
    return answer
  }
}

// Spec: IV-21, FR-011
/** @purity pure */
export function reversedActualMinutesOf(within: WorkingCalendar, task: Task): number | null {
  const actual = actualInstantsOf(within, task)
  return actual === null || actual[1] >= actual[0] ? null : actualMinutesOf(within, actual[0], actual[1])
}

// Spec: FR-011, T-019, IMPS-395
/** @purity pure */
export function actualEndOf(task: Task): string | null {
  if (progressStatus(task) === 'notStarted') return null
  return task.actualFinish ?? task.actualStop ?? null
}

// Spec: FR-011, AT-141, IMPS-420, IMPS-421
// Why: the start's own day is an edge, so it counts by actualMinutesOf's own rule and the two agree.
// On a range boundary both ways stop at the earlier instant, the end of a range (FR-011).
/** @purity pure */
export function instantAfterWorkingMinutes(within: WorkingCalendar, from: number, minutes: number): number {
  return minutes === 0 ? from : walkedOrStopped(instantAfterAt(timeIndexOf(within), within.calendar.uid, from, minutes))
}

/** @purity pure */
function instantAfterAt(index: TimeIndex, calendarUid: number, from: number, minutes: number): number | NoWorkingDayReached {
  if (minutes === 0) return from
  const forward = minutes > 0
  const firstSerial = Math.floor((forward ? from : from - 1) / MINUTES_PER_CALENDAR_DAY)
  const startSerial = Math.floor(from / MINUTES_PER_CALENDAR_DAY)
  const spansOfDay = edgeSpansOf(index, startSerial, startSerial)
  let remaining = Math.abs(minutes)
  for (let walked = 0, at = firstSerial; walked <= ACCEPTED_DAY_SPAN; walked += 1, at += forward ? 1 : -1) {
    const base = at * MINUTES_PER_CALENDAR_DAY
    const spans = forward ? spansOfDay(at) : [...spansOfDay(at)].reverse()
    for (const span of spans) {
      const lo = Math.max(span.from, forward ? from - base : -Infinity)
      const hi = Math.min(span.to, forward ? Infinity : from - base)
      if (hi <= lo) continue
      if (forward ? hi - lo >= remaining : hi - lo > remaining) return base + (forward ? lo + remaining : hi - remaining)
      remaining -= hi - lo
    }
  }
  return new NoWorkingDayReached(calendarUid)
}

// Spec: FR-054, RS-89
/** @purity pure */
export function isWorkingDayUnlikeMinutesPerDay(schedule: ScheduleData): boolean {
  const within = workingCalendarOf(schedule)
  const index = timeIndexOf(within)
  const day = minutesPerWorkingDayOf(projectOf(schedule))
  const spanSums = [...index.weekdaySpans, ...index.exceptionSpans.values()]
    .filter((spans) => spans.length > 0)
    .map((spans) => minutesInside(spans, 0, MINUTES_PER_CALENDAR_DAY))
  return spanSums.some((sum) => sum !== day)
}

/** @purity pure */
function workingTimesSumOf(workingTimes: readonly WorkingTime[]): number {
  return minutesInside(spansOfTimes(workingTimes), 0, MINUTES_PER_CALENDAR_DAY)
}

// Spec: FR-088, RS-89, IMPS-732
/** @purity pure */
export function isWorkingTimeSetUnlikeDay(project: Project, workingTimes: readonly WorkingTime[]): boolean {
  return workingTimesSumOf(workingTimes) !== minutesPerWorkingDayOf(project)
}

// Spec: WC-8, WC-9
/** @purity pure */
export function isSameWorkingTimeSet(left: readonly WorkingTime[], right: readonly WorkingTime[]): boolean {
  return keyOfSpans(spansOfTimes(left)) === keyOfSpans(spansOfTimes(right))
}

// Spec: IV-24
/** @purity pure */
export function workingTimesBreach(workingTimes: readonly WorkingTime[], most: number): string | null {
  if (workingTimes.length > most) return `${workingTimes.length} working time spans, over ${most}`
  const spans = spansOfTimes(workingTimes)
  if (spans.length < workingTimes.length) return 'a working time span does not start before it ends'
  const overlapped = spans.some((span, index) => index > 0 && span.from < (spans[index - 1]?.to ?? 0))
  return overlapped ? 'two working time spans overlap' : null
}

export const TENTHS_OF_A_MINUTE = 10

// Why: the code is the exchange partner's (mspdi_pj12.xsd:2203, 7 = d); no table of the spec holds it as a value.
export const WORKING_DAY_LAG_FORMAT = 7

// Spec: FR-054, S-128, IMPS-353, IMPS-755
/** @purity pure */
export function minutesPerWorkingDayOf(project: Project): number {
  const held = project.minutesPerDay
  return held !== undefined && held > 0 ? held : DEFAULT_CALENDAR_VALUES['S-128']
}

// Spec: IMPS-909
/** @purity pure */
export function defaultStartTimeOf(project: Project): string {
  const held = project.defaultStartTime
  return held ?? DEFAULT_CALENDAR_VALUES['S-482']
}

// Spec: IMPS-909
/** @purity pure */
export function defaultFinishTimeOf(project: Project): string {
  const held = project.defaultFinishTime
  return held ?? DEFAULT_CALENDAR_VALUES['S-483']
}

// Spec: IMPS-908, IMPS-945, IMPS-946, WT-5
// Why: a milestone's day is written as a typed one (WT-5), so its start and its finish are written by one function.
/** @purity pure */
export function textOfStartSide(day: CalendarDay, project: Project, milestone: boolean): string {
  return milestone ? textOfTypedFinishSide(day, project) : textOfDayAt(day, defaultStartTimeOf(project))
}

// Spec: IMPS-909, WT-2, WT-4, WT-5, IMPS-1601
// Why: a day the author typed, or a milestone's day, never the end of that day: 00:00:00 stays on the day (MS Project).
/** @purity pure */
export function textOfTypedFinishSide(day: CalendarDay, project: Project): string {
  return textOfDayAt(day, defaultFinishTimeOf(project))
}

// Spec: IMPS-908, IMPS-945, IMPS-909, IMPS-520, IMPS-1601, IMPS-2361, EX-7
// Why: the end of day D, only where a requirement names it; a typed day is textOfTypedFinishSide.
/** @purity pure */
export function textOfFinishSide(day: CalendarDay, project: Project): string {
  const time = defaultFinishTimeOf(project)
  const isTwentyFourHundred = minuteOfClockText(time) === 0
  return textOfDayAt(isTwentyFourHundred ? dayFromSerial(daySerialOf(day) + 1) : day, time)
}

export interface DefaultMinutes {
  readonly start: number
  readonly finish: number
}

// Spec: IMPS-909, S-482, S-483
/** @purity pure */
export function defaultMinutesOf(within: Pick<WorkingCalendar, 'defaultStartTime' | 'defaultFinishTime'>): DefaultMinutes {
  return {
    start: minuteOfClockText(within.defaultStartTime ?? DEFAULT_CALENDAR_VALUES['S-482']) ?? 0,
    finish: minuteOfClockText(within.defaultFinishTime ?? DEFAULT_CALENDAR_VALUES['S-483']) ?? 0,
  }
}

// Spec: IMPS-2360, IMPS-396, RV-1, RV-6, DA-4
// Why: with the time of day hidden a mark stands on its day column's left line up to the default start and on the right line
// from the default finish; between, time / 24 hours of the column is the instant itself. A finish of 00:00 is 24:00 here.
/** @purity pure */
export function markInstantOf(instant: number, defaults: DefaultMinutes): number {
  const midnight = Math.floor(instant / MINUTES_PER_CALENDAR_DAY) * MINUTES_PER_CALENDAR_DAY
  const minute = instant - midnight
  if (minute <= defaults.start) return midnight
  if (defaults.finish === 0 || minute >= defaults.finish) return midnight + MINUTES_PER_CALENDAR_DAY
  return instant
}

// Spec: RV-1, RV-6, BL-2, DA-4, FR-054, FR-158, IMPS-396, IMPS-397, IMPS-721, IMPS-767, IMPS-2360, WT-5
// Why: a start without a time has no time to place by, so it stands on its day's left line, whatever the working hours.
/** @purity pure */
export function edgeInstantOf(text: StoredText, reading: DateTimeSide, onSide: ReadInstantOnSide,
                              isTimeOfDayVisible: boolean, defaults: DefaultMinutes): number | null {
  if (!isTimeOfDayVisible && reading === 'start') {
    const day = dayWithoutTimeOf(text)
    if (day !== null) return daySerialOf(day) * MINUTES_PER_CALENDAR_DAY
  }
  const instant = onSide(text, reading)
  return instant === null || isTimeOfDayVisible ? instant : markInstantOf(instant, defaults)
}

// Spec: FR-009, AT-47, AT-48, IMPS-359, IMPS-360
// Trap: null means GRS does not read the lag's format, never "no lag"; a zero lag is zero whatever its format.
/** @purity pure */
export function lagWorkingDaysOf(dependency: PredecessorLink, minutesPerDay: number): number | null {
  const lag = dependency.linkLag ?? 0
  if (lag === 0) return 0
  if (dependency.lagFormat !== WORKING_DAY_LAG_FORMAT) return null
  return lag / TENTHS_OF_A_MINUTE / minutesPerDay
}

// Spec: FR-009, AT-47, IMPS-353
/** @purity pure */
export function lagOfWorkingDays(workingDays: number, minutesPerDay: number): number {
  return Math.round(workingDays * minutesPerDay * TENTHS_OF_A_MINUTE)
}
