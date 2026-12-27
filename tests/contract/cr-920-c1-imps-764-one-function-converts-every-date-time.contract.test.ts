// File: cr-920-c1-imps-764-one-function-converts-every-date-time.contract.test: CR-920 C1 (IMPS-764, IV-14, MG-15, BGQA111): every entrance converts a date-time once with convertedDateTimeOf.

import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { readRepoFile } from '../spec-files'

import type { StoredText } from '../../src/entity/document-model/schedule/schedule'
import { convertedDateTimeOf } from '../../src/entity/document-model/schedule/schedule'

const JAPAN = 9 * 60
const INDIA = 5 * 60 + 30
const UNITED_STATES = -8 * 60

function valueOf(text: StoredText, to: number, from: number): string | null {
  return convertedDateTimeOf(text, to, from).text
}

const flagsOf = (text: StoredText, to: number, from: number, isCalendarDay = false): readonly string[] => {
  const done = convertedDateTimeOf(text, to, from, isCalendarDay)
  return [done.isOffsetDropped && 'offset', done.isFractionDropped && 'fraction', done.isTimeZoneConverted && 'timeZone'].filter((one) => one !== false)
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
    ['2027-01-04T09:00:30+05:30', '2027-01-04T12:30:00'],
    ['2027-01-04T09:00:30.750', '2027-01-04T09:00:00'],
    ['2027-01-04T09:00:00+0545', '2027-01-04T12:15:00'],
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
    expect(convertedDateTimeOf(text, JAPAN, JAPAN).text).toBeNull()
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
    expect(flagsOf(text, to, from)).toEqual(changes)
  })

  it('a value is converted once, straight from its own offset to the time zone it lands in', () => {
    expect(convertedDateTimeOf('2027-01-12T09:00:00-08:00', JAPAN, INDIA)).toEqual({
      text: '2027-01-13T02:00:00', isOffsetDropped: true, isFractionDropped: false, isTimeZoneConverted: false,
    })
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
  ] as const)('%s reads %s whatever the two time zones', (text, value, changes) => {
    for (const [to, from] of [[JAPAN, JAPAN], [JAPAN, UNITED_STATES], [INDIA, JAPAN]] as const) {
      expect(convertedDateTimeOf(text, to, from, true).text).toBe(value)
      expect(flagsOf(text, to, from, true)).toEqual(changes)
    }
  })

  it.each(['2027-01-18T00:00:00+25:00', '2027-01-18z', 'next Monday', null])('%s names no day', (text) => {
    expect(convertedDateTimeOf(text, JAPAN, JAPAN, true).text).toBeNull()
  })
})

// Spec: IMPS-764, T-108
// Why: the pattern grs-commands.schema.json gives a command date-time is the form the function reads (c945bb9e).
describe('IMPS-764: the function reads what the command schema lets through, and nothing it refuses', () => {
  const SCHEMA = JSON.parse(readRepoFile(join(process.cwd(), 'docs', 'spec', '_source', 'grs-commands.schema.json'), 'utf8')) as {
    readonly $defs: { readonly editTask: { readonly properties: { readonly set: { readonly properties: { readonly start: { readonly pattern: string } } } } } }
  }
  const pattern = new RegExp(SCHEMA.$defs.editTask.properties.set.properties.start.pattern)

  it.each([
    '2027-01-04T09:00:00Z', '2027-01-04T09:00:00+05:30', '2027-01-04T09:00:00+0545', '2027-01-04T09:00:00-08:00',
    '2027-01-04T09:00:00.250', '2027-01-04T09:00:00+14:00', '2027-01-04T09:00:00',
  ])('%s passes the schema and is read', (text) => {
    expect(pattern.test(text)).toBe(true)
    expect(convertedDateTimeOf(text, JAPAN, JAPAN).text).not.toBeNull()
  })

  it.each([
    '2027-01-04T09:00:00+25:00', '2027-01-04T09:00:00+09:60', '2027-01-04T09:00:00+14:30', '2027-01-04T09:00:00z',
    '2027-01-04T09:00+09:00',
  ])('%s is refused by the schema and read by no conversion', (text) => {
    expect(pattern.test(text)).toBe(false)
    expect(convertedDateTimeOf(text, JAPAN, JAPAN).text).toBeNull()
  })

  // Why: the function reads every text another entrance reads, and IV-14 reads a space for the T; the schema still refuses it.
  // A value with nothing to convert keeps its text, space and all, as any unchanged value does.
  it.each([
    ['2027-01-04 09:00:00', JAPAN, '2027-01-04 09:00:00'],
    ['2027-01-04 09:00:00+05:30', JAPAN, '2027-01-04T12:30:00'],
    ['2027-01-12 09:00:00', UNITED_STATES, '2027-01-13T02:00:00'],
  ])('%s, written with a space and refused by the schema, is read, and a converted one is written with a T', (text, from, converted) => {
    expect(pattern.test(text)).toBe(false)
    expect(convertedDateTimeOf(text, JAPAN, from).text).toBe(converted)
  })
})

// Spec: IMPS-764, T-108
// Why: the strings cr-766-the-applycommands-input runs through the command schema; whatever the schema takes, the function
// reads, while a date alone in a date-time column is read and not taken (8ed2aee0, N2).
describe('IMPS-764: the strings the command schema takes are read, the ones it refuses are not', () => {
  it.each([
    '2027-01-04T09:00:00', '2027-01-04T09:00:00Z', '2027-01-04T09:00:00+05:30', '2027-01-04T09:00:00+0545',
    '2027-01-12T09:00:00-08:00', '2027-01-04T09:00:00.500', '2027-01-04T09:00:00.5+09:00', '2027-01-04T09:00:00+14:00',
  ])('the date-time %s gives a text', (text) => {
    expect(convertedDateTimeOf(text, JAPAN, JAPAN).text).not.toBeNull()
  })

  it.each([
    '2027-01-04T09:00:00+25:00', '2027-01-04T09:00:00+09:60', '2027-01-04T09:00:00+14:30', '2027-01-04T09:00:00z',
    '2027-01-04T09:00+09:00',
  ])('the date-time %s gives null', (text) => {
    expect(convertedDateTimeOf(text, JAPAN, JAPAN).text).toBeNull()
  })

  it('the days 2027-01-18, 2027-01-18Z and 2027-01-18-08:00 give the day; 2027-01-18+25:00 gives null', () => {
    for (const text of ['2027-01-18', '2027-01-18Z', '2027-01-18-08:00']) expect(convertedDateTimeOf(text, JAPAN, JAPAN, true).text, text).toBe('2027-01-18')
    expect(convertedDateTimeOf('2027-01-18+25:00', JAPAN, JAPAN, true).text).toBeNull()
  })

  it('a date alone without an offset does not move with the time zone difference on a merge', () => {
    expect(convertedDateTimeOf('2027-01-12', JAPAN, UNITED_STATES)).toEqual({ text: '2027-01-12', isOffsetDropped: false, isFractionDropped: false, isTimeZoneConverted: false })
  })
})

