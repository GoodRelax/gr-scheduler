// File: cr-825-one-edge-rule-for-the-layout-and-the-baseline-outline.test: CR-825, CR-958: table T-064 PI-1 edgeInstantOf -- the one edge rule the layout and the baseline outline read (RV-1, RV-6, BL-2, IMPS-2360).

import { describe, expect, it } from 'vitest'

import { dayOf, edgeInstantOf, instantOf, MINUTES_PER_CALENDAR_DAY, daySerialOf, type StoredText } from '../../src/entity/document-model/schedule/schedule'

// Why: CR-958 replaced the whole-day columns of CR-825 with the places MS Project draws (IMPS-2360): up to the default start the
// left line of the day, from the default finish the right line, between them the time over 24 hours.
const NOTE_HIDDEN = 'the place of IMPS-2360'
const NOTE_VISIBLE = 'the instant read on its side (FR-158)'

const SEVENTEEN = { start: 8 * 60, finish: 17 * 60 }
const MIDNIGHT = { start: 0, finish: 0 }
const EIGHT_TO_MIDNIGHT = { start: 8 * 60, finish: 0 }
const HOUR = 60
const LEFT = 0
const RIGHT = MINUTES_PER_CALENDAR_DAY

type Defaults = typeof SEVENTEEN

// Why: a stand-in for the calendar's reader: a date without a time reads at 08:00, or at the default finish on the finish side (IMPS-767).
const readerOf = (defaults: Defaults) => (text: StoredText, side: 'start' | 'finish'): number | null => {
  const day = dayOf(text)
  if (typeof text !== 'string' || day === null) return null
  if (text.length > 10) return instantOf(text)
  return daySerialOf(day) * MINUTES_PER_CALENDAR_DAY + (side === 'finish' ? defaults.finish : 8 * HOUR)
}

const dayStartOf = (text: string): number => {
  const day = dayOf(text)
  if (day === null) throw new Error('fixed data must be readable: ' + text)
  return daySerialOf(day) * MINUTES_PER_CALENDAR_DAY
}

const HIDDEN_ROWS: ReadonlyArray<readonly [string, Defaults, string, 'start' | 'finish', number]> = [
  ['17:00', SEVENTEEN, '2026-03-10', 'start', LEFT],
  ['17:00', SEVENTEEN, '2026-03-10', 'finish', RIGHT],
  ['17:00', SEVENTEEN, '2026-03-10T00:00:00', 'start', LEFT],
  ['17:00', SEVENTEEN, '2026-03-10T00:00:00', 'finish', LEFT],
  ['17:00', SEVENTEEN, '2026-03-10T08:00:00', 'start', LEFT],
  ['17:00', SEVENTEEN, '2026-03-10T08:00:00', 'finish', LEFT],
  ['17:00', SEVENTEEN, '2026-03-10T08:01:00', 'start', 8 * HOUR + 1],
  ['17:00', SEVENTEEN, '2026-03-10T10:00:00', 'finish', 10 * HOUR],
  ['17:00', SEVENTEEN, '2026-03-10T12:00:00', 'finish', 12 * HOUR],
  ['17:00', SEVENTEEN, '2026-03-10T16:59:00', 'finish', 17 * HOUR - 1],
  ['17:00', SEVENTEEN, '2026-03-10T17:00:00', 'finish', RIGHT],
  ['17:00', SEVENTEEN, '2026-03-10T23:59:00', 'finish', RIGHT],
  ['17:00', SEVENTEEN, '2026-03-10T17:00:00', 'start', RIGHT],
  ['00:00', MIDNIGHT, '2026-03-10', 'start', LEFT],
  ['00:00', MIDNIGHT, '2026-03-10', 'finish', LEFT],
  ['00:00', MIDNIGHT, '2026-03-10T00:00:00', 'finish', LEFT],
  ['00:00', MIDNIGHT, '2026-03-10T00:01:00', 'finish', RIGHT],
  ['00:00', MIDNIGHT, '2026-03-10T12:00:00', 'start', RIGHT],
  ['00:00', MIDNIGHT, '2026-03-10T23:59:00', 'finish', RIGHT],
  ['8:00 to 00:00', EIGHT_TO_MIDNIGHT, '2026-03-10T08:00:00', 'start', LEFT],
  ['8:00 to 00:00', EIGHT_TO_MIDNIGHT, '2026-03-11T00:00:00', 'finish', LEFT],
  ['8:00 to 00:00', EIGHT_TO_MIDNIGHT, '2026-03-10T12:00:00', 'finish', RIGHT],
]

describe('edgeInstantOf with the time of day hidden -- ' + NOTE_HIDDEN, () => {
  for (const [name, defaults, text, side, afterMidnight] of HIDDEN_ROWS) {
    // Spec: IMPS-2360, IMPS-396
    it(`in a ${name} document the ${side} edge of ${text} stands ${afterMidnight} minutes into its day column`, () => {
      expect(edgeInstantOf(text, side, readerOf(defaults), false, defaults)).toBe(dayStartOf(text) + afterMidnight)
    })
  }

  it('one day held as 08:00 to the next 00:00 is one whole column in a document of 8:00 to 00:00', () => {
    const start = edgeInstantOf('2026-03-10T08:00:00', 'start', readerOf(EIGHT_TO_MIDNIGHT), false, EIGHT_TO_MIDNIGHT) as number
    const finish = edgeInstantOf('2026-03-11T00:00:00', 'finish', readerOf(EIGHT_TO_MIDNIGHT), false, EIGHT_TO_MIDNIGHT) as number
    expect(finish - start).toBe(MINUTES_PER_CALENDAR_DAY)
  })

  it('unreadable text gives null', () => {
    for (const side of ['start', 'finish'] as const) {
      expect(edgeInstantOf('not a date', side, readerOf(SEVENTEEN), false, SEVENTEEN)).toBeNull()
      expect(edgeInstantOf(null, side, readerOf(SEVENTEEN), false, SEVENTEEN)).toBeNull()
      expect(edgeInstantOf('2026-03-10T13:00:00', side, () => null, false, SEVENTEEN)).toBeNull()
    }
  })
})

describe('edgeInstantOf with the time of day visible -- ' + NOTE_VISIBLE, () => {
  const READ_INSTANT = 29_000_000 + 13 * HOUR

  for (const side of ['start', 'finish'] as const) {
    // Spec: IMPS-397
    it(`${side} edge is exactly what the reader answers, whatever the default times`, () => {
      expect(edgeInstantOf('2026-03-10T13:00:00', side, () => READ_INSTANT, true, SEVENTEEN)).toBe(READ_INSTANT)
      expect(edgeInstantOf('2026-03-10T13:00:00', side, () => READ_INSTANT, true, MIDNIGHT)).toBe(READ_INSTANT)
    })

    it(`${side} edge is null when the reader answers null`, () => {
      expect(edgeInstantOf('2026-03-10T13:00:00', side, () => null, true, SEVENTEEN)).toBeNull()
    })

    it(`${side} edge keeps a 00:00:00 reading as the instant itself, not as the day before`, () => {
      const midnight = dayStartOf('2026-03-10')
      expect(edgeInstantOf('2026-03-10T00:00:00', side, () => midnight, true, SEVENTEEN)).toBe(midnight)
    })
  }
})
