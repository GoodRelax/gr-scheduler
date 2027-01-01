// File: CR-992: a working weekday and a working exception day are written to MSPDI with the hours GRS counts (SCN-905 to SCN-909).

import { describe, expect, it } from 'vitest'

import { documentFromMspdi, mspdiFromDocument } from '../../src/adapter/document-codec/document-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import { dayOf, type Exception, instantOf, workingCalendarOf, workingMinutesBetween } from '../../src/entity/document-model/schedule/schedule'
import {
  type CalendarDraft, calendarCommandOf, calendarDraftOf, withExceptionAdded, withExceptionDayTyped, withExceptionKindToggled,
  withExceptionNameTyped, withRangeTimeTyped,
} from '../../src/use-case/advance-screen-session/calendar-draft'
import { type CalendarCommand, editCalendar } from '../../src/use-case/edit-document/edit-calendar'
import { asDocument, mspdiTask, mspdiText, taskElementOf } from '../unit/cr-646-stage'

const SATURDAY = '2027-02-27'
const SUNDAY = '2027-02-28'
const MONDAY = '2027-03-01'
const START = `${SATURDAY}T08:00:00`
const FINISH = `${SUNDAY}T17:00:00`
const FIRST = 0
const WORKING = '<DayWorking>1</DayWorking>'
const CLOSED = '<DayWorking>0</DayWorking>'

type Span = readonly [from: string, to: string]

/** @purity pure */
function timesOf(...spans: readonly Span[]): string {
  const rows = spans.map(([from, to]) => `<WorkingTime><FromTime>${from}:00</FromTime><ToTime>${to}:00</ToTime></WorkingTime>`)
  return `<WorkingTimes>${rows.join('')}</WorkingTimes>`
}

// Why: typed from the scenarios, not read from S-580, so a changed default shows here.
const DEFAULT_TIMES = timesOf(['08:00', '12:00'], ['13:00', '17:00'])
const SHORT_TIMES = timesOf(['09:30', '11:00'])
const ALL_DAY_TIMES = timesOf(['00:00', '00:00'])
const SPLIT_TIMES = timesOf(['06:00', '10:00'], ['11:30', '14:00'])

/** @purity pure */
function projectWith(weekdayTimes: string, exceptions = ''): string {
  return mspdiText({ tasks: mspdiTask(1, START, FINISH) }).replace(/>\s+</g, '><')
    .replaceAll(/<WorkingTimes>.*?<\/WorkingTimes>/g, weekdayTimes)
    .replace('</WeekDays>', `</WeekDays>${exceptions}`)
}

/** @purity pure */
function weekendException(working: string, times: string, type = 1): string {
  const period = `<TimePeriod><FromDate>${SATURDAY}T00:00:00</FromDate><ToDate>${SUNDAY}T23:59:00</ToDate></TimePeriod>`
  return `<Exceptions><Exception>${period}<Type>${type}</Type>${working}${times}</Exception></Exceptions>`
}

/** @purity pure */
function read(xml: string): Document {
  const reading = documentFromMspdi(xml, asDocument())
  if (!reading.ok) throw new Error(JSON.stringify(reading.faults))
  return reading.document
}

/** @purity pure */
function written(document: Document): string {
  return mspdiFromDocument(document, FINISH).text.replace(/>\s+</g, '><')
}

/** @purity pure */
function edited(document: Document, command: CalendarCommand): Document {
  const result = editCalendar(document, command)
  if (!result.ok) throw new Error(`the calendar edit was refused: ${JSON.stringify(result)}`)
  return result.document
}

/** @purity pure */
function appliedInSettings(document: Document, edit: (draft: CalendarDraft) => CalendarDraft): Document {
  const schedule = document.scheduleData
  return edited(document, calendarCommandOf(edit(calendarDraftOf(schedule)), schedule))
}

/** @purity pure */
function withWorkingDaysAdded(document: Document, lastDay: string): (draft: CalendarDraft) => CalendarDraft {
  const [first, last] = [dayOf(SATURDAY), dayOf(lastDay)]
  if (first === null || last === null) throw new Error('premise: the days read')
  return (draft) => {
    const place = draft.exceptions.length
    const added = withExceptionAdded(draft, document.scheduleData, first)
    return withExceptionKindToggled(withExceptionDayTyped(added, place, 'end', last), place)
  }
}

/** @purity pure */
function minutesBetween(document: Document, from: string, to: string): number {
  const [start, finish] = [instantOf(from), instantOf(to)]
  if (start === null || finish === null) throw new Error('premise: the instants read')
  return workingMinutesBetween(workingCalendarOf(document.scheduleData), start, finish)
}

/** @purity pure */
function minutesOfDays(document: Document, from: string, before: string): number {
  return minutesBetween(document, `${from}T00:00:00`, `${before}T00:00:00`)
}

/** @purity pure */
function elementsOf(xml: string, name: string): readonly string[] {
  return xml.match(new RegExp(`<${name}>.*?</${name}>`, 'g')) ?? []
}

/** @purity pure */
function weekDayOf(xml: string, dayType: number): string {
  return elementsOf(xml, 'WeekDay').find((one) => one.includes(`<DayType>${dayType}</DayType>`)) ?? ''
}

/** @purity pure */
function exceptionsOf(document: Document): readonly Exception[] {
  return workingCalendarOf(document.scheduleData).exceptions
}

// Spec: IMPS-731, EX-4, AT-159
describe('Holiday Settings gives an added working exception day the hours it shows', () => {
  it.each([
    ['08:00-12:00 and 13:00-17:00', DEFAULT_TIMES, 480],
    ['09:30-11:00', SHORT_TIMES, 90],
    ['00:00-24:00', ALL_DAY_TIMES, 1440],
  ])('SCN-905 working days of %s', (_shown, times, minutes) => {
    const document = read(projectWith(times))
    const applied = appliedInSettings(document, withWorkingDaysAdded(document, SATURDAY))
    expect(minutesOfDays(applied, SATURDAY, SUNDAY)).toBe(minutes)
    const rows = elementsOf(written(applied), 'Exception')
    expect(rows).toHaveLength(1)
    expect(rows[0]).toContain(`<FromDate>${SATURDAY}T`)
    expect(rows[0]).toContain(`${WORKING}${times}`)
  })

  it('SCN-906 one exception of two days writes and reads back two days of work', () => {
    const document = read(projectWith(DEFAULT_TIMES))
    const xml = written(appliedInSettings(document, withWorkingDaysAdded(document, SUNDAY)))
    const rows = elementsOf(xml, 'Exception')
    expect(rows).toHaveLength(1)
    expect(rows[0]).toContain(`<TimePeriod><FromDate>${SATURDAY}T00:00:00</FromDate><ToDate>${SUNDAY}T23:59:00</ToDate></TimePeriod>`)
    expect(rows[0]).toContain(`${WORKING}${DEFAULT_TIMES}`)
    expect(taskElementOf(xml, 1)).toContain('<Duration>PT16H0M0S</Duration>')
    const reopened = read(xml)
    const task = reopened.scheduleData.tasks?.find((one) => one.uid === 1)
    expect(minutesBetween(reopened, task?.start ?? '', task?.finish ?? '')).toBe(960)
  })

  it('writes the changed hours when the person changed them in the same apply', () => {
    const document = read(projectWith(SHORT_TIMES))
    const add = withWorkingDaysAdded(document, SATURDAY)
    const xml = written(appliedInSettings(document, (draft) => withRangeTimeTyped(add(draft), FIRST, 'end', '12:00')))
    expect(elementsOf(xml, 'Exception')[0]).toContain(`${WORKING}${timesOf(['09:30', '12:00'])}`)
  })

  it('gives no hours to an added day off, nor to an exception day that stood before', () => {
    const document = read(projectWith(SHORT_TIMES, weekendException(WORKING, '')))
    const monday = dayOf(MONDAY)
    if (monday === null) throw new Error('premise: the day reads')
    const applied = appliedInSettings(document, (draft) =>
      withExceptionNameTyped(withExceptionAdded(draft, document.scheduleData, monday), FIRST, 'Shift'))
    expect(exceptionsOf(applied).map((one) => [one.name, one.dayWorking, one.workingTimes])).toEqual([
      ['Shift', true, undefined],
      [undefined, false, undefined],
    ])
    expect(minutesOfDays(applied, SATURDAY, MONDAY)).toBe(960)
  })
})

// Spec: EX-4, AT-158, AT-159, CM-39
it('SCN-907 a weekday and an exception day opened by command without hours are written with the default hours', () => {
  const document = edited(read(projectWith(SHORT_TIMES)), {
    type: 'replaceCalendarRules',
    workingDayTypes: [2, 3, 4, 5, 6, 7],
    exceptions: [{ fromDate: SUNDAY, toDate: SUNDAY, dayWorking: true, type: 1 }],
  })
  const xml = written(document)
  expect(weekDayOf(xml, 7)).toBe(`<WeekDay><DayType>7</DayType>${WORKING}${DEFAULT_TIMES}</WeekDay>`)
  expect(elementsOf(xml, 'Exception')[0]).toContain(`${WORKING}${DEFAULT_TIMES}`)
  for (const dayType of [2, 3, 4, 5, 6]) expect(weekDayOf(xml, dayType)).toContain(`${WORKING}${SHORT_TIMES}`)
  expect(weekDayOf(xml, 1)).toBe(`<WeekDay><DayType>1</DayType>${CLOSED}</WeekDay>`)
  const saturday = document.scheduleData.calendars?.[0]?.weekDays?.find((one) => one.dayType === 7)
  expect([saturday?.workingTimes, exceptionsOf(document)[0]?.workingTimes]).toEqual([undefined, undefined])
})

// Spec: EX-4, EX-48
it('SCN-908 a working exception day of a calendar that is not the project calendar is written with hours', () => {
  const second = `<Calendar><UID>2</UID><Name>Weekend</Name><IsBaseCalendar>1</IsBaseCalendar>${weekendException(WORKING, '')}</Calendar>`
  const xml = written(read(projectWith(DEFAULT_TIMES).replace('</Calendars>', `${second}</Calendars>`)))
  const calendars = elementsOf(xml, 'Calendar')
  expect(calendars).toHaveLength(2)
  expect(calendars[1]).toContain('<UID>2</UID>')
  expect(calendars[1]).toContain(`${WORKING}${DEFAULT_TIMES}</Exception>`)
  expect(elementsOf(xml, 'Task').map((task) => elementsOf(task, 'CalendarUID'))).toEqual([['<CalendarUID>1</CalendarUID>']])
})

const WEEKLY = 6

// Spec: EX-4, IMPS-758, IMPS-2117
describe('SCN-909 the hours of an imported exception day are the same in two exports', () => {
  it.each([
    ['a working day of split hours', WORKING, SPLIT_TIMES, 1, SPLIT_TIMES],
    ['a working day of 24 hours', WORKING, ALL_DAY_TIMES, 1, ALL_DAY_TIMES],
    ['a working day without hours', WORKING, '', 1, DEFAULT_TIMES],
    ['a working day with an empty element', WORKING, '<WorkingTimes/>', 1, DEFAULT_TIMES],
    ['a working day with an element of white space', WORKING, '<WorkingTimes> </WorkingTimes>', 1, DEFAULT_TIMES],
    ['a day off without hours', CLOSED, '', 1, ''],
    ['a day off with hours', CLOSED, SHORT_TIMES, 1, SHORT_TIMES],
    ['a working day repeated weekly without hours', WORKING, '', WEEKLY, ''],
  ])('%s', (_kind, working, times, type, expected) => {
    const first = read(projectWith(DEFAULT_TIMES, weekendException(working, times, type)))
    const xml = written(first)
    const reopened = read(xml)
    for (const output of [xml, written(reopened)]) {
      const rows = elementsOf(output, 'Exception')
      expect(rows).toHaveLength(1)
      expect(elementsOf(rows[0] ?? '', 'WorkingTimes').join('')).toBe(expected)
      expect(rows[0]).toContain(working)
    }
    expect(minutesOfDays(reopened, SATURDAY, MONDAY)).toBe(minutesOfDays(first, SATURDAY, MONDAY))
  })
})

// Spec: EX-4, AT-158
it.each([['no element', ''], ['an empty element', '<WorkingTimes/>']])('an imported working weekday with %s is written with the default hours', (_kind, times) => {
  const xml = written(read(projectWith(times)))
  for (const dayType of [2, 3, 4, 5, 6]) expect(weekDayOf(xml, dayType)).toContain(`${WORKING}${DEFAULT_TIMES}`)
  for (const dayType of [1, 7]) expect(elementsOf(weekDayOf(xml, dayType), 'WorkingTimes')).toEqual([])
})
