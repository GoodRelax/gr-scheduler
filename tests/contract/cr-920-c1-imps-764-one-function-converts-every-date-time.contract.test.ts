// CR-920 C1 (IMPS-764, IV-14, MG-15, BGQA111): convertedDateTimeOf is the one calculation every entrance converts a date-time with.

import { describe, expect, it } from 'vitest'

import { convertedDateTimeOf } from '../../src/entity/document-model/schedule/schedule'

const JAPAN = 9 * 60
const INDIA = 5 * 60 + 30
const UNITED_STATES = -8 * 60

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
    expect(convertedDateTimeOf(text, JAPAN, JAPAN)).toBe(converted)
  })

  it('the day moves when the moment crosses midnight or the year', () => {
    expect(convertedDateTimeOf('2027-01-01T01:00:00+09:00', UNITED_STATES, UNITED_STATES)).toBe('2026-12-31T08:00:00')
    expect(convertedDateTimeOf('2027-01-13T09:00:00+05:30', INDIA, INDIA)).toBe('2027-01-13T09:00:00')
    expect(convertedDateTimeOf('2027-01-13T09:00:00+09:00', INDIA, INDIA)).toBe('2027-01-13T05:30:00')
  })

  it('one moment gives one value whatever offset writes it', () => {
    const moments = ['2027-01-12T09:00:00-08:00', '2027-01-12T17:00:00Z', '2027-01-12T22:30:00+05:30', '2027-01-13T02:00:00+09:00']
    expect(new Set(moments.map((text) => convertedDateTimeOf(text, JAPAN, JAPAN)))).toEqual(new Set(['2027-01-13T02:00:00']))
  })
})

describe('IMPS-764: a text with nothing to convert comes back as it is', () => {
  it.each(['2027-01-04T09:00:00', '2027-01-04', '2027-01-04T09:00', '2027-01-04T09:00:59'])('%s', (text) => {
    expect(convertedDateTimeOf(text, JAPAN, JAPAN)).toBe(text)
  })

  it('a date with an offset keeps its day', () => {
    expect(convertedDateTimeOf('2027-01-12-08:00', JAPAN, JAPAN)).toBe('2027-01-12')
    expect(convertedDateTimeOf('2027-01-12Z', JAPAN, UNITED_STATES)).toBe('2027-01-12')
  })
})

describe('MG-15: a text with no offset is read in the time zone it comes from', () => {
  it.each([
    ['2027-01-12T09:00:00', '2027-01-13T02:00:00'],
    ['2027-01-12T17:00:00', '2027-01-13T10:00:00'],
    ['2027-01-12T15:00:00', '2027-01-13T08:00:00'],
    ['2027-01-12T09:00', '2027-01-13T02:00:00'],
  ])('%s of a UTC-08:00 document reads %s in a UTC+09:00 document', (text, converted) => {
    expect(convertedDateTimeOf(text, JAPAN, UNITED_STATES)).toBe(converted)
  })

  it('a date keeps its day, and an offset wins over the time zone the text comes from', () => {
    expect(convertedDateTimeOf('2027-01-12', JAPAN, UNITED_STATES)).toBe('2027-01-12')
    expect(convertedDateTimeOf('2027-01-12T09:00:00+05:30', JAPAN, UNITED_STATES)).toBe('2027-01-12T12:30:00')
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
