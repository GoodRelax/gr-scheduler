// File: RVF-50: the calendar walks answer their failure as a value; the published readers stop on it with the same types and words, and CM-39 refuses through reject().

import { describe, expect, it } from 'vitest'

import {
  DaySpanTooWide,
  NoWorkingDayReached,
  actualMinutesOf,
  dateFromWorkingDays,
  dayFromSerial,
  instantAfterWorkingMinutes,
  isWorkingDay,
  lastDayForLength,
  nextWorkingDay,
  daySerialOf,
  workingCalendarOf,
  workingDayShiftOf,
  workingDayWalkerOf,
  workingMinutesBetween,
  type Calendar,
  type CalendarDay,
  type Exception,
  type WeekDay,
  type WorkingCalendar,
} from '../../src/entity/document-model/schedule/schedule'
import { editCalendar, type CalendarCommand } from '../../src/use-case/edit-document/edit-calendar'
import { BEFORE_ALL, documentOf } from '../contract/cr-731-stage'

const day = (year: number, month: number, d: number): CalendarDay => ({ year, month, day: d })

// Spec: AT-73, S-106
const weekDays: readonly WeekDay[] = ([1, 2, 3, 4, 5, 6, 7] as const).map((dayType) => ({ dayType, dayWorking: dayType !== 1 && dayType !== 7 }))
const calendar: Calendar = { uid: 1, name: 'Standard', isBaseCalendar: true, weekDays }
const holidays: readonly Exception[] = [
  { name: 'closed', fromDate: '2026-08-19T00:00:00', toDate: '2026-08-21T00:00:00', dayWorking: false, type: 1 },
  { name: 'worked Saturday', fromDate: '2026-08-29T00:00:00', toDate: '2026-08-29T00:00:00', dayWorking: true, type: 1 },
]
const withHolidays: WorkingCalendar = { calendar, weekDays, exceptions: holidays }
const closed: WorkingCalendar = {
  calendar: { ...calendar, weekDays: weekDays.map((one) => ({ ...one, dayWorking: false })) },
  weekDays: weekDays.map((one) => ({ ...one, dayWorking: false })),
  exceptions: [],
}

// Why: the loop lastDayForLength ran before RVF-50 walked it through the half-open walk, kept here to hold the two equal.
const lastDayBefore = (within: WorkingCalendar, start: CalendarDay, length: number): CalendarDay => {
  if (length === 0) return start
  if (length < 0) return dateFromWorkingDays(within, start, length)
  let at = daySerialOf(start)
  for (let remaining = length - 1; remaining > 0;) {
    at += 1
    if (isWorkingDay(within, dayFromSerial(at))) remaining -= 1
  }
  return dayFromSerial(at)
}

// Spec: FR-011, IMPS-2081
describe('FR-011 -- the last day of a length is the day it was before the walks answered values', () => {
  it('Given starts on working and non-working days and lengths from -12 to 12 When the last day is walked Then it is the day the old loop found', () => {
    const walker = workingDayWalkerOf(withHolidays)
    for (let offset = 0; offset < 21; offset += 1) {
      const start = dayFromSerial(daySerialOf(day(2026, 8, 14)) + offset)
      for (let length = -12; length <= 12; length += 1) {
        const expected = lastDayBefore(withHolidays, start, length)
        expect(walker.lastDayForLength(start, length)).toEqual(expected)
        expect(lastDayForLength(withHolidays, start, length)).toEqual(expected)
      }
    }
  })
})

// Spec: T-214, IV-14, IV-17
describe('T-214 -- a published reader stops on a walk failure with the type and the words table T-064 publishes', () => {
  const closedFailure = 'table T-214: calendar 1 works no day inside the accepted range'

  it.each([
    ['dateFromWorkingDays', () => dateFromWorkingDays(closed, day(2026, 1, 1), 1)],
    ['dateFromWorkingDays backward', () => dateFromWorkingDays(closed, day(2026, 1, 1), -1)],
    ['lastDayForLength', () => lastDayForLength(closed, day(2026, 1, 1), 2)],
    ['lastDayForLength backward', () => lastDayForLength(closed, day(2026, 1, 1), -2)],
    ['nextWorkingDay', () => nextWorkingDay(closed, day(2026, 1, 1))],
    // Why: the start's own day counts by the working set (FR-011), so the walk asks for a whole day to reach past it.
    ['instantAfterWorkingMinutes', () => instantAfterWorkingMinutes(closed, daySerialOf(day(2026, 1, 1)) * 1440, 1440)],
    ['workingDayShiftOf', () => workingDayShiftOf(closed, day(2026, 1, 1), day(2026, 2, 1))],
  ])('Given a calendar that works no day When %s walks Then NoWorkingDayReached stops it', (_name, walk) => {
    expect(walk).toThrow(NoWorkingDayReached)
    expect(walk).toThrow(closedFailure)
  })

  it('Given a calendar that works no day When a length of 1 is walked Then its start answers, as before, without a walk', () => {
    expect(lastDayForLength(closed, day(2026, 1, 1), 1)).toEqual(day(2026, 1, 1))
    expect(lastDayForLength(closed, day(2026, 1, 1), 0)).toEqual(day(2026, 1, 1))
  })

  it.each([
    ['workingMinutesBetween', () => workingMinutesBetween(withHolidays, daySerialOf(day(1500, 1, 1)) * 1440, daySerialOf(day(2026, 8, 17)) * 1440)],
    ['workingMinutesBetween backward', () => workingMinutesBetween(withHolidays, daySerialOf(day(2026, 8, 17)) * 1440, daySerialOf(day(1500, 1, 1)) * 1440)],
    ['actualMinutesOf', () => actualMinutesOf(withHolidays, daySerialOf(day(1500, 1, 1)) * 1440, daySerialOf(day(2026, 8, 17)) * 1440)],
    ['actualMinutesOf backward', () => actualMinutesOf(withHolidays, daySerialOf(day(2026, 8, 17)) * 1440, daySerialOf(day(1500, 1, 1)) * 1440)],
  ])('Given a span wider than table T-214 When %s counts it Then DaySpanTooWide stops it', (_name, count) => {
    expect(count).toThrow(DaySpanTooWide)
    expect(count).toThrow(/^table T-214: .* is wider than the \d+ days the accepted range holds$/)
  })

  it('Given a span inside table T-214 counted both ways When the minutes are counted Then the backward count is the forward count negated', () => {
    const from = daySerialOf(day(2026, 8, 17)) * 1440
    const to = daySerialOf(day(2026, 9, 2)) * 1440
    expect(workingMinutesBetween(withHolidays, to, from)).toBe(-workingMinutesBetween(withHolidays, from, to))
    expect(actualMinutesOf(withHolidays, to, from)).toBe(-actualMinutesOf(withHolidays, from, to))
  })
})

const ALL_DAY_TYPES = [1, 2, 3, 4, 5, 6, 7] as const

// Spec: CM-39, FR-088, AT-73
describe('CM-39 / FR-088 -- a weekday set refuses through reject(), never a throw', () => {
  const document = documentOf([{ uid: 1, start: '2027-06-01T08:00:00', finish: '2027-06-04T17:00:00' }], { statusDate: BEFORE_ALL })
  const replaced = (workingDayTypes: readonly number[]) =>
    editCalendar(document, { type: 'replaceCalendarRules', workingDayTypes } as unknown as CalendarCommand)

  it('Given every non-empty set of day types 1..7 When it is written Then it is taken and the calendar works one weekday at least', () => {
    for (let mask = 1; mask < 1 << ALL_DAY_TYPES.length; mask += 1) {
      const set = ALL_DAY_TYPES.filter((_dayType, at) => (mask & (1 << at)) !== 0)
      const result = replaced(set)
      if (!result.ok) throw new Error(`refused ${JSON.stringify(set)}: ${JSON.stringify(result.refusals)}`)
      const worked = workingCalendarOf(result.document.scheduleData).weekDays.filter((one) => one.dayWorking === true).map((one) => one.dayType)
      expect(worked).toEqual([...set])
    }
  })

  it.each([
    ['no day type', [], ['FR-088']],
    ['no day type inside 1..7', [0, 9], ['AT-73', 'AT-73', 'FR-088']],
  ])('Given %s When it is written Then it is refused, naming the rules', (_name, set, rules) => {
    const result = replaced(set)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.refusals.map((one) => one.rule)).toEqual(rules)
  })
})
