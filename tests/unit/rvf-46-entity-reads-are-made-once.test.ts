// RVF-46 (BGQA16 question 4, answer a): the Entity readers make what they read once, up front, and answer the same as a fresh read.

import { describe, expect, it } from 'vitest'

import {
  DaySpanTooWide,
  dayFromSerial,
  dayOf,
  instantOnSide,
  instantOnSideReader,
  serial,
  workingCalendarOf,
  workingDayShiftOf,
  type CalendarDay,
} from '../../src/entity/document-model/schedule/schedule'
import { HOLIDAY_2029_03_20, WORKED, documentOf } from '../contract/cr-757-stage'

const day = (text: string): CalendarDay => {
  const found = dayOf(text)
  if (found === null) throw new Error(`not a day: ${text}`)
  return found
}

const daysFrom = (first: string, count: number): readonly CalendarDay[] =>
  Array.from({ length: count }, (_unused, at) => dayFromSerial(serial(day(first)) + at))

const WORKED_CALENDAR = workingCalendarOf(WORKED().scheduleData)
const SPAN = daysFrom('2028-03-01', 500)

// Spec: WH-3, WH-4, WH-5
describe('WH-3 to WH-5 -- the counts made before the first day moves answer as a fresh count does', () => {
  it('Given the days to move When the shift is made with them and without them Then every day lands on the same day', () => {
    const fresh = workingDayShiftOf(WORKED_CALENDAR, day('2028-04-04'), day('2029-03-05'))
    const made = workingDayShiftOf(WORKED_CALENDAR, day('2028-04-04'), day('2029-03-05'), SPAN)
    expect(made.workingDays).toBe(fresh.workingDays)
    for (const one of SPAN) expect(made.moveDay(one)).toEqual(fresh.moveDay(one))
  })

  it('Given days to move that cover only part of the span When a day outside them is moved Then it lands as a fresh count lands it', () => {
    const fresh = workingDayShiftOf(WORKED_CALENDAR, day('2029-03-05'), day('2028-04-04'))
    const narrow = workingDayShiftOf(WORKED_CALENDAR, day('2029-03-05'), day('2028-04-04'), daysFrom('2029-03-01', 10))
    for (const one of SPAN) expect(narrow.moveDay(one)).toEqual(fresh.moveDay(one))
  })

  it('Given a holiday on the way When the shift is made with the days to move Then the holiday is passed over as before', () => {
    const calendar = workingCalendarOf(documentOf({
      tasks: [{ uid: 1, start: '2028-04-04T08:00:00', finish: '2028-04-07T17:00:00' }],
      exceptions: [HOLIDAY_2029_03_20],
    }).scheduleData)
    const fresh = workingDayShiftOf(calendar, day('2028-04-04'), day('2029-03-05'))
    const made = workingDayShiftOf(calendar, day('2028-04-04'), day('2029-03-05'), SPAN)
    for (const one of SPAN) expect(made.moveDay(one)).toEqual(fresh.moveDay(one))
  })
})

// Spec: T-214, WH-3
describe('T-214 -- a day past the accepted span is refused when it is moved, not when the shift is made', () => {
  it('Given a day to move past the accepted span When the shift is made Then it is made, and moving that day is refused', () => {
    const far = day('2300-01-01')
    const shift = workingDayShiftOf(WORKED_CALENDAR, day('2028-04-04'), day('2029-03-05'), [far])
    expect(() => shift.moveDay(far)).toThrow(DaySpanTooWide)
    expect(shift.moveDay(day('2028-04-04')).day).toEqual(day('2029-03-05'))
  })
})

// Spec: FR-054, WC-8, IMPS-767
describe('FR-054 / WC-8 -- a reader made once and a single read give one instant', () => {
  it.each([
    ['a date without a time, start side', '2028-04-04', 'start'],
    ['a date without a time, finish side', '2028-04-07', 'finish'],
    ['a date with a time', '2028-04-04T10:30:00', 'start'],
    ['no date', null, 'finish'],
  ] as const)('Given %s When it is read by the reader and by a single read Then both give the same instant', (_name, text, side) => {
    const reader = instantOnSideReader(WORKED_CALENDAR)
    expect(reader(text, side)).toBe(instantOnSide(WORKED_CALENDAR, text, side))
    expect(reader(text, side)).toBe(reader(text, side))
  })
})
