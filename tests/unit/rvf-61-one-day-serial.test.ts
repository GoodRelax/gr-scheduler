// File: rvf-61-one-day-serial.test: RVF-61: one day serial in calendar-day.ts; the layout, the renderer and the input read it and agree with it.

import { describe, expect, it } from 'vitest'

import { dayFromSerial, daySerialOf, utcWeekdayIndexOfSerial } from '../../src/entity/document-model/schedule/calendar-day'
import { serialOf } from '../../src/entity/layout-engine/schedule-layout/time-axis'
import { dayFromSerial as inputDayFromSerial, serialOfDay } from '../../src/adapter/input-command-translator/input-command-translator'

const DAYS = [
  { year: 1970, month: 1, day: 1 },
  { year: 1969, month: 12, day: 31 },
  { year: 2024, month: 2, day: 29 },
  { year: 2026, month: 11, day: 29 },
  { year: 2100, month: 3, day: 1 },
  { year: 75, month: 6, day: 15 },
]

// Spec: FR-054, FR-017
describe('RVF-61 the day serial lives in one place', () => {
  it('1970-01-01 is serial 0 and a Thursday (UTC weekday index 4)', () => {
    expect(daySerialOf({ year: 1970, month: 1, day: 1 })).toBe(0)
    expect(utcWeekdayIndexOfSerial(0)).toBe(4)
  })

  it('FR-054: the weekday index of a serial is the one the platform gives, before and after 1970', () => {
    const wrong = Array.from({ length: 40_000 }, (_unused, at) => at - 20_000)
      .filter((serial) => !Object.is(utcWeekdayIndexOfSerial(serial), new Date(serial * 86_400_000).getUTCDay()))
    expect(wrong).toEqual([])
  })

  it.each(DAYS)('dayFromSerial(daySerialOf(day)) gives the day back: %o', (day) => {
    expect(dayFromSerial(daySerialOf(day))).toEqual(day)
  })

  it.each(DAYS)('the layout and the input count the same serial as calendar-day: %o', (day) => {
    expect(serialOf(day)).toBe(daySerialOf(day))
    expect(serialOfDay(day)).toBe(daySerialOf(day))
    expect(inputDayFromSerial(daySerialOf(day))).toEqual(day)
  })

  it('the year 75 stays the year 75 (Date.UTC alone reads it as 1975)', () => {
    expect(dayFromSerial(daySerialOf({ year: 75, month: 1, day: 1 })).year).toBe(75)
  })
})
