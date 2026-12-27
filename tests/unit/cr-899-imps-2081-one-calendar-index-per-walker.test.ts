// File: cr-899-imps-2081-one-calendar-index-per-walker.test: CR-899 / IMPS-2081: one working-day walker builds the calendar index once and answers as the one-shot functions do.

import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import {
  dateFromWorkingDays,
  dayFromSerial,
  lastDayForLength,
  daySerialOf,
  workingCalendarOf,
  workingDayWalkerOf,
  type CalendarDay,
  type ScheduleData,
  type WorkingCalendar,
} from '../../src/entity/document-model/schedule/schedule'

const MEASURING = JSON.parse(readFileSync('tests/fixtures/measuring-document.json', 'utf8')) as { scheduleData: ScheduleData }
const CALENDAR = workingCalendarOf(MEASURING.scheduleData)

// Why: every build of the index walks the calendar's exceptions from the first one, so the walks count the builds.
const withIndexBuildsCounted = (within: WorkingCalendar): { readonly within: WorkingCalendar; readonly builds: () => number } => {
  let builds = 0
  const exceptions = new Proxy([...within.exceptions], {
    get(target, key, receiver) {
      if (key === 'entries') builds += 1
      return Reflect.get(target, key, receiver) as unknown
    },
  })
  return { within: { ...within, exceptions }, builds: () => builds }
}

const seededDays = (count: number): readonly CalendarDay[] => {
  let seed = 2081
  const first = daySerialOf({ year: 2026, month: 1, day: 1 })
  return Array.from({ length: count }, () => {
    seed = (seed * 1103515245 + 12345) % 2147483648
    return dayFromSerial(first + (seed % 730))
  })
}

const LENGTHS = [-7, -1, 0, 1, 2, 5, 20]

// Spec: IMPS-2081, FR-011, IMPS-446
describe('IMPS-2081: a working-day walker builds the calendar index once', () => {
  it('builds one index for every answer it gives', () => {
    expect(CALENDAR.exceptions.length).toBeGreaterThan(0)
    const counted = withIndexBuildsCounted(CALENDAR)
    const walker = workingDayWalkerOf(counted.within)
    for (const day of seededDays(200)) {
      for (const length of LENGTHS) {
        walker.lastDayForLength(day, length)
        walker.dateFromWorkingDays(day, length)
      }
    }
    expect(counted.builds()).toBe(1)
  })

  it('answers what lastDayForLength and dateFromWorkingDays answer', () => {
    const walker = workingDayWalkerOf(CALENDAR)
    for (const day of seededDays(300)) {
      for (const length of LENGTHS) {
        expect(walker.lastDayForLength(day, length)).toEqual(lastDayForLength(CALENDAR, day, length))
        expect(walker.dateFromWorkingDays(day, length)).toEqual(dateFromWorkingDays(CALENDAR, day, length))
      }
    }
  })
})
