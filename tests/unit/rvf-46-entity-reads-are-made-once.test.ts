// File: rvf-46-entity-reads-are-made-once.test: RVF-46 (BGQA16 question 4, answer a): the Entity readers make what they read once, up front, and answer the same as a fresh read.

import { describe, expect, it, vi } from 'vitest'

import {
  DaySpanTooWide,
  dayFromSerial,
  dayOf,
  instantOnSide,
  instantOnSideReader,
  daySerialOf,
  standardTimeZoneKeyOf,
  viewWallReader,
  workingCalendarOf,
  workingDayShiftOf,
  workingTimeCounterOf,
  type CalendarDay,
  type Task,
  type WorkingCalendar,
} from '../../src/entity/document-model/schedule/schedule'
import * as timeZone from '../../src/entity/document-model/schedule/time-zone'
import { HOLIDAY_2029_03_20, WORKED, documentOf } from '../contract/cr-757-stage'

vi.mock(import('../../src/entity/document-model/schedule/time-zone'), async (actual) => {
  const real = await actual()
  return { ...real, zoneClockOf: vi.fn(real.zoneClockOf) }
})

const day = (text: string): CalendarDay => {
  const found = dayOf(text)
  if (found === null) throw new Error(`not a day: ${text}`)
  return found
}

const daysFrom = (first: string, count: number): readonly CalendarDay[] =>
  Array.from({ length: count }, (_unused, at) => dayFromSerial(daySerialOf(day(first)) + at))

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

// Why: a calendar that counts the reads made of it once counting is switched on, after the reader is made.
const countingCalendarOf = (calendar: WorkingCalendar): { readonly calendar: WorkingCalendar; readonly reads: { isOn: boolean; count: number } } => {
  const reads = { isOn: false, count: 0 }
  const counted = new Proxy(calendar, {
    get(target, key, receiver) {
      if (reads.isOn) reads.count += 1
      return Reflect.get(target, key, receiver) as unknown
    },
  })
  return { calendar: counted, reads }
}

const PLAN = { start: '2028-04-04', finish: '2028-04-07', milestone: false } as unknown as Task

// Spec: FR-054, FR-011, FR-012, FR-156
describe('RVF-46 -- a reader holds no state that a call adds to', () => {
  it('Given a reader of instants When it is called once and then again Then neither call reads the calendar', () => {
    const { calendar, reads } = countingCalendarOf(WORKED_CALENDAR)
    const reader = instantOnSideReader(calendar)
    reads.isOn = true
    const first = reader('2028-04-04', 'start')
    expect(reader('2028-04-04', 'start')).toBe(first)
    expect(reads.count).toBe(0)
  })

  it('Given a working-time counter When it counts a plan once and then again Then neither count reads the calendar', () => {
    const { calendar, reads } = countingCalendarOf(WORKED_CALENDAR)
    const counter = workingTimeCounterOf(calendar)
    reads.isOn = true
    const first = counter.plannedLengthMinutes(PLAN)
    expect(counter.plannedLengthMinutes(PLAN)).toBe(first)
    expect(reads.count).toBe(0)
  })

  it('Given a view clock reader across two zones When it is called once and then again Then neither call makes a zone clock', () => {
    const reader = viewWallReader(standardTimeZoneKeyOf('+09:00'), { type: 'fixed', utcOffset: '+00:00' })
    const made = vi.mocked(timeZone.zoneClockOf).mock.calls.length
    const first = reader(600)
    expect(first).not.toBe(600)
    expect(reader(600)).toBe(first)
    expect(vi.mocked(timeZone.zoneClockOf).mock.calls.length).toBe(made)
  })
})
