// File: cr-931-a-deleted-exception-day-moves-no-other-days-time.contract.test: CR-931 contract: CM-39 matches an exception day to the held row by its texts, then by its days, not by its place (IMPS-910, WT-10).

import { describe, expect, it } from 'vitest'

import type { Document } from '../../src/entity/document-model/document/document'
import type { CalendarDay, Exception } from '../../src/entity/document-model/schedule/schedule'
import {
  calendarCommandOf,
  calendarDraftOf,
  type CalendarDraft,
  withExceptionAdded,
  withExceptionDayTyped,
  withExceptionDeleted,
} from '../../src/use-case/advance-screen-session/calendar-draft'
import { editCalendar } from '../../src/use-case/edit-document/edit-calendar'
import { asDocument } from '../unit/cr-646-stage'

const row = (name: string, fromDate: string, toDate: string, more: Partial<Exception> = {}): Exception =>
  ({ name, fromDate, toDate, dayWorking: false, type: 1, ...more })

// Why: the Background of CR-931 1.4 -- a timed row, a row without times, a row whose time does not read, and a long row.
const A = row('A', '2027-02-11T08:00:00', '2027-02-11T17:00:00')
const B = row('B', '2027-03-01', '2027-03-01')
const C = row('C', '2027-04-01T8:00:00', '2027-04-01T17:00')
const D = row('D', '2027-05-03T09:00:00', '2027-05-05T18:00:00')
const HELD: readonly Exception[] = [A, B, C, D]

const MORNING = row('M', '2027-07-01T08:00:00', '2027-07-01T12:00:00')
const AFTERNOON = row('P', '2027-07-01T13:00:00', '2027-07-01T17:00:00')

type Dates = readonly [string | undefined, string | undefined, string | undefined]

/** @purity pure */
function documentHolding(exceptions: readonly Exception[]): Document {
  const document = asDocument() as unknown as { scheduleData: { calendars: { exceptions?: readonly Exception[] }[] } }
  const [calendar] = document.scheduleData.calendars
  if (calendar === undefined) throw new Error('premise: the template holds no calendar')
  calendar.exceptions = exceptions
  return document as unknown as Document
}

/** @purity pure */
function heldAfter(document: Document, command: Parameters<typeof editCalendar>[1]): readonly Exception[] {
  const result = editCalendar(document, command)
  if (!result.ok) throw new Error(`premise: CM-39 was refused: ${JSON.stringify(result)}`)
  return result.document.scheduleData.calendars?.[0]?.exceptions ?? []
}

/** @purity pure */
function appliedDraft(held: readonly Exception[], edit: (draft: CalendarDraft) => CalendarDraft): readonly Exception[] {
  const document = documentHolding(held)
  return heldAfter(document, calendarCommandOf(edit(calendarDraftOf(document.scheduleData)), document.scheduleData))
}

/** @purity pure */
function aiSent(held: readonly Exception[], exceptions: readonly Exception[]): readonly Exception[] {
  return heldAfter(documentHolding(held), { type: 'replaceCalendarRules', exceptions: exceptions.map((one) => ({ ...one })) })
}

const datesOf = (rows: readonly Exception[]): readonly Dates[] => rows.map((one) => [one.name, one.fromDate, one.toDate] as const)
const day = (year: number, month: number, date: number): CalendarDay => ({ year, month, day: date })
const deleted = (...places: readonly number[]) => (draft: CalendarDraft): CalendarDraft =>
  [...places].sort((a, b) => b - a).reduce(withExceptionDeleted, draft)

// Spec: IMPS-910, WT-10, WT-6, WT-7, CM-39, IMPS-2116
describe('IMPS-910 -- a row the person did not touch keeps the texts of its dates', () => {
  it.each([['A', 0], ['B', 1], ['C', 2], ['D', 3]])('WT-10: deleting %s keeps the texts of every other row', (_name, place) => {
    expect(datesOf(appliedDraft(HELD, deleted(place)))).toEqual(datesOf(HELD.filter((_, at) => at !== place)))
  })

  it('WT-10: deleting A and B keeps the texts of C and D', () => {
    expect(datesOf(appliedDraft(HELD, deleted(0, 1)))).toEqual(datesOf([C, D]))
  })

  it('WT-6: a row whose both days moved is written at the day\'s start and end', () => {
    const moved = (draft: CalendarDraft): CalendarDraft =>
      deleted(0)(withExceptionDayTyped(withExceptionDayTyped(draft, 3, 'start', day(2027, 6, 1)), 3, 'end', day(2027, 6, 2)))
    expect(datesOf(appliedDraft(HELD, moved))).toEqual([...datesOf([B, C]), ['D', '2027-06-01T00:00:00', '2027-06-02T23:59:00']])
  })

  it('WT-10: a row whose finish day alone moved keeps the text of the start', () => {
    const moved = (draft: CalendarDraft): CalendarDraft => deleted(0)(withExceptionDayTyped(draft, 3, 'end', day(2027, 5, 7)))
    expect(datesOf(appliedDraft(HELD, moved))).toEqual([...datesOf([B, C]), ['D', '2027-05-03T09:00:00', '2027-05-07T23:59:00']])
  })

  it('WT-10: two held rows on the same day each keep the times of the row when the AI leaves out A', () => {
    expect(datesOf(aiSent([A, MORNING, AFTERNOON], [MORNING, AFTERNOON]))).toEqual(datesOf([MORNING, AFTERNOON]))
  })

  it('IMPS-2116: rows handed by the AI in another order keep the texts and are written by the start day', () => {
    expect(datesOf(aiSent(HELD, [D, A, B]))).toEqual(datesOf([A, B, D]))
  })

  it('WT-6: an added row is written at the day\'s start and end, and the held rows keep their texts', () => {
    const added = appliedDraft(HELD, (draft) => withExceptionAdded(draft, documentHolding(HELD).scheduleData, day(2027, 8, 10)))
    expect(datesOf(added)).toEqual([...datesOf(HELD), [undefined, '2027-08-10T00:00:00', '2027-08-10T23:59:00']])
  })

  it('IMPS-910: of two held rows on the same day, the first held row is matched when one row is left', () => {
    const left = aiSent([MORNING, AFTERNOON], [row('one', '2027-07-01', '2027-07-01')])
    expect(left.map((one) => [one.fromDate, one.toDate])).toEqual([['2027-07-01T08:00:00', '2027-07-01T12:00:00']])
  })

  it('IMPS-910: a row added on the start day of a deleted row keeps the start text of the deleted row', () => {
    const addedOnA = (draft: CalendarDraft): CalendarDraft => {
      const added = withExceptionAdded(deleted(0)(draft), documentHolding(HELD).scheduleData, day(2027, 2, 11))
      return withExceptionDayTyped(added, added.exceptions.length - 1, 'end', day(2027, 2, 12))
    }
    expect(datesOf(appliedDraft(HELD, addedOnA)).at(-1)).toEqual([undefined, '2027-02-11T08:00:00', '2027-02-12T23:59:00'])
  })

  it('WT-10: deleting the first of two held rows on the same day keeps the times of the row left', () => {
    expect(datesOf(appliedDraft([MORNING, AFTERNOON], deleted(0)))).toEqual(datesOf([AFTERNOON]))
  })

  it('WT-10: moving a row onto the day of a deleted row keeps the untouched finish of the moved row', () => {
    const held = [A, row('B', '2027-02-13T09:00:00', '2027-02-14T18:00:00')]
    const moved = (draft: CalendarDraft): CalendarDraft => deleted(0)(withExceptionDayTyped(draft, 1, 'start', day(2027, 2, 11)))
    expect(datesOf(appliedDraft(held, moved))).toEqual([['B', '2027-02-11T00:00:00', '2027-02-14T18:00:00']])
  })

  it('WT-10: the AI swaps two held rows on the same day and each row keeps its own times', () => {
    const morning = { ...MORNING, dayWorking: true, workingTimes: [{ fromTime: '09:00:00', toTime: '12:00:00' }] }
    const afternoon = { ...AFTERNOON, dayWorking: true, workingTimes: [{ fromTime: '13:00:00', toTime: '17:00:00' }] }
    const written = aiSent([morning, afternoon], [afternoon, morning])
    expect(written.map((one) => [one.name, one.fromDate, one.toDate, one.workingTimes])).toEqual([
      ['P', '2027-07-01T13:00:00', '2027-07-01T17:00:00', afternoon.workingTimes],
      ['M', '2027-07-01T08:00:00', '2027-07-01T12:00:00', morning.workingTimes],
    ])
  })

  it('IMPS-910: one held row listed twice is matched twice, by its place in AT-71', () => {
    expect(datesOf(aiSent([A, A, B], [A, A]))).toEqual(datesOf([A, A]))
  })
})
