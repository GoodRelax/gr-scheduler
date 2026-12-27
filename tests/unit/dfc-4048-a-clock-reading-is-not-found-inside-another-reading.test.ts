// File: dfc-4048-a-clock-reading-is-not-found-inside-another-reading.test: unit cases that a clock reading is found only as a whole hour and minute

import { describe, expect, test } from 'vitest'
import { holdsClockReading } from '../fixtures/clock-reading'

// Spec: FR-101
describe('DFC-4048: a clock reading is found only as a whole hour and minute', () => {
  test('the minutes and seconds of 06:13:09 are not a reading of 13:09', () => {
    expect(holdsClockReading('06:13:09', '13:09')).toBe(false)
    expect(holdsClockReading('2026-12-13 06:13:09', '13:09')).toBe(false)
  })
  test('the hour and minute of 06:13:09 are the reading 06:13', () => {
    expect(holdsClockReading('06:13:09', '06:13')).toBe(true)
    expect(holdsClockReading('Saved 06:13', '06:13')).toBe(true)
    expect(holdsClockReading('06:13 saved', '06:13')).toBe(true)
  })
  test('a reading inside a longer run of digits is not a reading', () => {
    expect(holdsClockReading('106:13', '06:13')).toBe(false)
    expect(holdsClockReading('06:134', '06:13')).toBe(false)
  })
  test('a different reading is not found', () => {
    expect(holdsClockReading('06:14:09', '06:13')).toBe(false)
  })
})
