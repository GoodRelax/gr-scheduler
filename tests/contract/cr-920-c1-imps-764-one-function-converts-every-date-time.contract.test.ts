// CR-920 C1 (IMPS-764, IV-14, MG-15, BGQA111): every entrance converts a date-time once with convertedDateTimeOf.

import { describe, expect, it } from 'vitest'

import type { StoredText } from '../../src/entity/document-model/schedule/schedule'
import { calendarDayTextOf, convertedDateTimeOf } from '../../src/entity/document-model/schedule/schedule'

const JAPAN = 9 * 60
const INDIA = 5 * 60 + 30
const UNITED_STATES = -8 * 60

function valueOf(text: StoredText, to: number, from: number): string | undefined {
  return convertedDateTimeOf(text, to, from)?.value
}

describe('IMPS-764: a text with an offset names its moment, converted to the document time zone', () => {
  it.each([
    ['2027-01-12T09:00:00-08:00', '2027-01-13T02:00:00'],
    ['2027-01-04T09:00:00+05:30', '2027-01-04T12:30:00'],
    ['2027-01-04T09:00:00Z', '2027-01-04T18:00:00'],
    ['2027-01-04T09:00:00+09:00', '2027-01-04T09:00:00'],
    ['2027-01-04T09:00:00+0900', '2027-01-04T09:00:00'],
    ['2027-01-04T09:00:00.500', '2027-01-04T09:00:00'],
    ['2027-01-04T09:00:00.500+05:30', '2027-01-04T12:30:00'],
    ['2027-01-04T09:00:30+05:30', '2027-01-04T12:30:30'],
    ['2027-01-04 09:00:00+05:30', '2027-01-04T12:30:00'],
    ['2027-01-04T09:00:00+14:00', '2027-01-04T04:00:00'],
    ['2027-01-04T09:00:00-14:00', '2027-01-05T08:00:00'],
  ])('%s reads %s in a UTC+09:00 document', (text, converted) => {
    expect(valueOf(text, JAPAN, JAPAN)).toBe(converted)
  })

  it('the day moves when the moment crosses midnight or the year', () => {
    expect(valueOf('2027-01-01T01:00:00+09:00', UNITED_STATES, UNITED_STATES)).toBe('2026-12-31T08:00:00')
    expect(valueOf('2027-01-13T09:00:00+05:30', INDIA, INDIA)).toBe('2027-01-13T09:00:00')
    expect(valueOf('2027-01-13T09:00:00+09:00', INDIA, INDIA)).toBe('2027-01-13T05:30:00')
  })

  it('one moment gives one value whatever offset writes it', () => {
    const moments = ['2027-01-12T09:00:00-08:00', '2027-01-12T17:00:00Z', '2027-01-12T22:30:00+05:30', '2027-01-13T02:00:00+09:00']
    expect(new Set(moments.map((text) => valueOf(text, JAPAN, JAPAN)))).toEqual(new Set(['2027-01-13T02:00:00']))
  })
})

describe('IMPS-764: a text with nothing to convert comes back as it is', () => {
  it.each(['2027-01-04T09:00:00', '2027-01-04', '2027-01-04T09:00', '2027-01-04T09:00:59'])('%s', (text) => {
    expect(valueOf(text, JAPAN, JAPAN)).toBe(text)
  })

  it('a date with an offset keeps its day', () => {
    expect(valueOf('2027-01-12-08:00', JAPAN, JAPAN)).toBe('2027-01-12')
    expect(valueOf('2027-01-12Z', JAPAN, UNITED_STATES)).toBe('2027-01-12')
  })
})

describe('MG-15: a text with no offset is read in the time zone it comes from', () => {
  it.each([
    ['2027-01-12T09:00:00', '2027-01-13T02:00:00'],
    ['2027-01-12T17:00:00', '2027-01-13T10:00:00'],
    ['2027-01-12T15:00:00', '2027-01-13T08:00:00'],
    ['2027-01-12T09:00', '2027-01-13T02:00:00'],
  ])('%s of a UTC-08:00 document reads %s in a UTC+09:00 document', (text, converted) => {
    expect(valueOf(text, JAPAN, UNITED_STATES)).toBe(converted)
  })

  it('a date keeps its day, and an offset wins over the time zone the text comes from', () => {
    expect(valueOf('2027-01-12', JAPAN, UNITED_STATES)).toBe('2027-01-12')
    expect(valueOf('2027-01-12T09:00:00+05:30', JAPAN, UNITED_STATES)).toBe('2027-01-12T12:30:00')
  })
})

describe('IV-14: an offset that is no value names no date-time', () => {
  it.each([
    '2027-01-04T09:00:00+25:00', '2027-01-04T09:00:00+09:60', '2027-01-04T09:00:00+14:30', '2027-01-04T09:00:00z',
    '2027-01-04T09:00+09:00', '2027-01-04T09:00.500', '2026-01-05T8:00:00Z', 'next Monday', '2027-02-30T09:00:00Z',
    '2027-01-04T24:00:00+09:00', '2027-01-12+25:00', '', null, undefined,
  ])('%s', (text) => {
    expect(convertedDateTimeOf(text, JAPAN, JAPAN)).toBeNull()
  })
})

describe('IMPS-764, MG-15: the conversion names what it did', () => {
  it.each([
    ['2027-01-04T09:00:00+05:30', JAPAN, JAPAN, ['offset']],
    ['2027-01-04T09:00:00+09:00', JAPAN, JAPAN, ['offset']],
    ['2027-01-04T09:00:00.000', JAPAN, JAPAN, ['fraction']],
    ['2027-01-04T09:00:00.250+05:30', JAPAN, JAPAN, ['offset', 'fraction']],
    ['2027-01-12T09:00:00', JAPAN, UNITED_STATES, ['timeZone']],
    ['2027-01-12T09:00:00.500', JAPAN, UNITED_STATES, ['fraction', 'timeZone']],
    ['2027-01-12T09:00:00Z', JAPAN, UNITED_STATES, ['offset']],
    ['2027-01-12-08:00', JAPAN, JAPAN, ['offset']],
    ['2027-01-04T09:00:00', JAPAN, JAPAN, []],
    ['2027-01-12', JAPAN, UNITED_STATES, []],
  ] as const)('%s from %i to %i: %j', (text, to, from, changes) => {
    expect(convertedDateTimeOf(text, to, from)?.changes).toEqual(changes)
  })

  it('a value is converted once, straight from its own offset to the time zone it lands in', () => {
    expect(convertedDateTimeOf('2027-01-12T09:00:00-08:00', JAPAN, INDIA)).toEqual({ value: '2027-01-13T02:00:00', changes: ['offset'] })
  })
})

describe('IMPS-764: a day of the calendar drops the offset and the fraction unconverted', () => {
  it.each([
    ['2027-01-18T00:00:00-08:00', '2027-01-18T00:00:00', ['offset']],
    ['2027-01-18T23:59:00.000Z', '2027-01-18T23:59:00', ['offset', 'fraction']],
    ['2027-01-18T00:00:00.500', '2027-01-18T00:00:00', ['fraction']],
    ['2027-01-18+05:30', '2027-01-18', ['offset']],
    ['2027-01-18T00:00:00', '2027-01-18T00:00:00', []],
    ['2027-01-18', '2027-01-18', []],
  ] as const)('%s reads %s', (text, value, changes) => {
    expect(calendarDayTextOf(text)).toEqual({ value, changes })
  })

  it.each(['2027-01-18T00:00:00+25:00', '2027-01-18z', 'next Monday', null])('%s names no day', (text) => {
    expect(calendarDayTextOf(text)).toBeNull()
  })
})
