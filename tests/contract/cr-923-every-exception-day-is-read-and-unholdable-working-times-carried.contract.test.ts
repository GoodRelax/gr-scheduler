// File: cr-923-every-exception-day-is-read-and-unholdable-working-times-carried.contract.test: CR-923 contract: every exception day of a calendar is read, and only working times GRS cannot hold are carried (IMPS-2117, IMPS-2116, EX-4).

import { describe, expect, it } from 'vitest'

import { documentFromJson, jsonFromDocument, mspdiFromDocument } from '../../src/adapter/document-codec/document-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import type { Exception } from '../../src/entity/document-model/schedule/schedule'
import { dayOf, isWorkingDay, daySerialOf, workingCalendarOf, workingSpansReader } from '../../src/entity/document-model/schedule/schedule'
import {
  calendarCommandOf,
  calendarDraftOf,
  type CalendarDraft,
  withExceptionDayTyped,
  withExceptionDeleted,
  withExceptionKindToggled,
  withExceptionNameTyped,
  withRangeTimeTyped,
} from '../../src/use-case/advance-screen-session/calendar-draft'
import { defaultWorkingTimesText } from '../../src/adapter/screen-renderer/holiday-settings'
import { emptyFileFlowValues, stepFileFlowValues } from '../../src/use-case/advance-screen-session/file-flow-values'
import { editCalendar } from '../../src/use-case/edit-document/edit-calendar'
import { mspdiTask, mspdiText } from '../unit/cr-646-stage'
import { OPEN_CHOOSER, UTF8, partName, shellStage, surfaceOfEntrance, type ShellStage } from './cr-610-file-flow-stage'

// Why: 2027-01-01 is a Friday and 2027-01-04, 2027-01-05, 2027-01-11 and 2027-01-12 are weekdays, so each works unless an exception says otherwise.
const NEW_YEAR = '2027-01-01'
const MONDAY = '2027-01-04'
const TUESDAY = '2027-01-05'
const SHIFT_DAY = '2027-01-11'
const MOVED_DAY = '2027-01-12'

// Why: the ranges of S-580 (08:00-12:00 and 13:00-17:00), as minutes of the day.
const DEFAULT_SPANS = [{ from: 480, to: 720 }, { from: 780, to: 1020 }]

const period = (day: string, lastDay = day): string =>
  `<TimePeriod><FromDate>${day}T00:00:00</FromDate><ToDate>${lastDay}T23:59:00</ToDate></TimePeriod>`

/** @purity pure */
function exceptionRow(day: string, dayWorking: '0' | '1', inside = '', name: string | null = 'Holiday'): string {
  const named = name === null ? '' : `<Name>${name}</Name>`
  return `<Exception><EnteredByOccurrences>0</EnteredByOccurrences>${period(day)}<Occurrences>1</Occurrences>${named}<Type>1</Type><DayWorking>${dayWorking}</DayWorking>${inside}</Exception>`
}

const spanOf = (from: string, to: string): string => `<WorkingTime><FromTime>${from}</FromTime><ToTime>${to}</ToTime></WorkingTime>`
const SIX_SPANS = `<WorkingTimes>${spanOf('08:00:00', '09:00:00').repeat(6)}</WorkingTimes>`

const READABLE = exceptionRow(MONDAY, '0')
const UNREADABLE = exceptionRow(NEW_YEAR, '0', SIX_SPANS)
const WORKING_UNREADABLE = exceptionRow(SHIFT_DAY, '1', SIX_SPANS, 'Shift')

/** @purity pure */
function mspdiFile(exceptions: string, oldRows = ''): string {
  return mspdiText({ tasks: mspdiTask(1, '2026-12-28T08:00:00', '2027-01-15T17:00:00') })
    .replace('</WeekDays>', `${oldRows}</WeekDays>${exceptions}`)
}

const listed = (rows: string): string => `<Exceptions>${rows}</Exceptions>`

const BACKGROUND = mspdiFile(listed(READABLE + UNREADABLE))

/** @purity pure */
function toldOf(built: ShellStage): readonly string[] {
  return built.last().notifications.flatMap((one) => one.raisedNotifications.map((raised) => raised.reason))
}

/** @purity non-pure */
async function openedWith(text: string): Promise<ShellStage> {
  const built = await shellStage()
  await built.open(built.file('partner.xml', UTF8.encode(text)))
  expect(built.last().openModal, `the file was refused: ${JSON.stringify(toldOf(built))}`).not.toBeNull()
  await built.press(OPEN_CHOOSER(), 'IC-71')
  if (built.last().confirmation !== null) await built.answer('proceed')
  expect(built.loop.document().scheduleData.tasks?.map((one) => one.uid)).toEqual([1])
  return built
}

/** @purity pure */
function written(document: Document): string {
  return mspdiFromDocument(document, '2027-01-30T00:00:00').text.replace(/>\s+</g, '><')
}

/** @purity non-pure */
async function reopened(document: Document): Promise<ShellStage> {
  return openedWith(written(document))
}

/** @purity pure */
function dayAt(day: string): NonNullable<ReturnType<typeof dayOf>> {
  const at = dayOf(day)
  if (at === null) throw new Error(`premise: ${day} is no day`)
  return at
}

const isWorkingOn = (document: Document, day: string): boolean => isWorkingDay(workingCalendarOf(document.scheduleData), dayAt(day))

/** @purity pure */
function spansOn(document: Document, day: string): readonly { readonly from: number; readonly to: number }[] {
  return workingSpansReader(workingCalendarOf(document.scheduleData))(daySerialOf(dayAt(day))).map(({ from, to }) => ({ from, to }))
}

const exceptionsOf = (document: Document): readonly Exception[] => document.scheduleData.calendars?.[0]?.exceptions ?? []

/** @purity pure */
function exceptionOn(document: Document, day: string): Exception {
  const found = exceptionsOf(document).find((one) => one.fromDate?.startsWith(day) === true)
  if (found === undefined) throw new Error(`premise: no exception day on ${day}`)
  return found
}

const carriesWorkingTimes = (one: Exception): boolean => one.grs?.passthrough['WorkingTimes'] !== undefined

/** @purity pure */
function exceptionsElementOf(xml: string): string {
  return /<Exceptions>.*?<\/Exceptions>/s.exec(xml)?.[0] ?? ''
}

/** @purity pure */
function writtenExceptionOn(xml: string, day: string): string {
  return [...exceptionsElementOf(xml).matchAll(/<Exception>.*?<\/Exception>/gs)].map((one) => one[0])
    .find((one) => one.includes(`<FromDate>${day}T`)) ?? ''
}

/** @purity pure */
function fromDatesOf(xml: string): readonly string[] {
  return [...exceptionsElementOf(xml).matchAll(/<FromDate>(\d{4}-\d{2}-\d{2})T/g)].map((one) => one[1] ?? '')
}

/** @purity pure */
function draftApplied(document: Document, edit: (draft: CalendarDraft) => CalendarDraft): Document {
  const result = editCalendar(document, calendarCommandOf(edit(calendarDraftOf(document.scheduleData)), document.scheduleData))
  if (!result.ok) throw new Error(`the Holiday Settings apply was refused: ${JSON.stringify(result)}`)
  return result.document
}

/** @purity pure */
function placeOf(draft: CalendarDraft, day: string): number {
  const place = draft.exceptions.findIndex((one) => one.fromDate?.startsWith(day) === true)
  if (place < 0) throw new Error(`premise: the draft has no exception day on ${day}`)
  return place
}

// Spec: IMPS-2117, AT-71, AT-81, IV-24, FR-021
describe('IMPS-2117 -- GRS reads every exception day of a calendar in which one exception day holds working times GRS cannot hold', () => {
  it('S-1: the readable exception day counts as a day off, and the Holiday Settings list both', async () => {
    const built = await openedWith(BACKGROUND)
    const document = built.loop.document()
    expect(isWorkingOn(document, MONDAY)).toBe(false)
    expect(isWorkingOn(document, NEW_YEAR)).toBe(false)
    await built.press(surfaceOfEntrance('IC-132'), 'IC-132')
    const shown = built.last().holidaySettings?.holidaySettings.exceptions ?? []
    expect(shown.map((one) => one.from?.control.text ?? '')).toHaveLength(2)
  })

  it('S-2: an unedited file writes its Exceptions back as read', async () => {
    const built = await openedWith(BACKGROUND)
    expect(exceptionsElementOf(written(built.loop.document()))).toBe(listed(READABLE + UNREADABLE))
  })

  it('S-3: a holiday added in GRS stays after the written file is opened again', async () => {
    const built = await openedWith(BACKGROUND)
    const added = editCalendar(built.loop.document(), {
      type: 'replaceCalendarRules',
      exceptions: [...exceptionsOf(built.loop.document()), { fromDate: TUESDAY, toDate: TUESDAY, type: 1, dayWorking: false }],
    })
    if (!added.ok) throw new Error('premise: the holiday was refused')
    const xml = written(added.document)
    expect(fromDatesOf(xml)).toEqual([NEW_YEAR, MONDAY, TUESDAY])
    expect(xml.match(/<Exceptions>/g)).toHaveLength(1)
    expect(writtenExceptionOn(xml, NEW_YEAR)).toContain(SIX_SPANS)
    const again = (await reopened(added.document)).loop.document()
    for (const day of [NEW_YEAR, MONDAY, TUESDAY]) expect(isWorkingOn(again, day), day).toBe(false)
    expect(writtenExceptionOn(written(again), NEW_YEAR)).toContain(SIX_SPANS)
  })

  it('S-6: switching a day off to working drops the carried working times', async () => {
    const built = await openedWith(BACKGROUND)
    const switched = draftApplied(built.loop.document(), (draft) => withExceptionKindToggled(draft, placeOf(draft, NEW_YEAR)))
    expect(isWorkingOn(switched, NEW_YEAR)).toBe(true)
    expect(spansOn(switched, NEW_YEAR)).toEqual(DEFAULT_SPANS)
    expect(carriesWorkingTimes(exceptionOn(switched, NEW_YEAR))).toBe(false)
    const row = writtenExceptionOn(written(switched), NEW_YEAR)
    expect(row).toContain('<DayWorking>1</DayWorking>')
    expect(row).not.toContain(SIX_SPANS)
    expect(row).toContain(`<WorkingTimes>${spanOf('08:00:00', '12:00:00')}${spanOf('13:00:00', '17:00:00')}</WorkingTimes>`)
    const again = await reopened(switched)
    expect(spansOn(again.loop.document(), NEW_YEAR)).toEqual(DEFAULT_SPANS)
  })

  it('S-6b: a working exception day that moves into the place of a deleted day off keeps the carried working times', async () => {
    // Why: the file holds the days in date order, so after the delete the working day stands where the day off stood.
    const built = await openedWith(mspdiFile(listed(UNREADABLE + READABLE + WORKING_UNREADABLE)))
    const deleted = draftApplied(built.loop.document(), (draft) => withExceptionDeleted(draft, placeOf(draft, MONDAY)))
    expect(exceptionsOf(deleted)).toHaveLength(2)
    expect(carriesWorkingTimes(exceptionOn(deleted, SHIFT_DAY))).toBe(true)
    const row = writtenExceptionOn(written(deleted), SHIFT_DAY)
    expect(row).toContain('<DayWorking>1</DayWorking>')
    expect(row).toContain(SIX_SPANS)
  })

  it('S-6c: deleting a day off does not drop the carried working times of a working day that carries the same text', async () => {
    const saturday = exceptionRow('2027-01-02', '1', SIX_SPANS, 'Shift')
    const built = await openedWith(mspdiFile(listed(UNREADABLE + saturday + READABLE)))
    const deleted = draftApplied(built.loop.document(), (draft) => withExceptionDeleted(draft, placeOf(draft, NEW_YEAR)))
    expect(carriesWorkingTimes(exceptionOn(deleted, '2027-01-02'))).toBe(true)
    const row = writtenExceptionOn(written(deleted), '2027-01-02')
    expect(row).toContain('<DayWorking>1</DayWorking>')
    expect(row).toContain(SIX_SPANS)
  })

  it('S-6d: a day off switched to working in the same apply as a rename and a move still drops the carried working times', async () => {
    const built = await openedWith(BACKGROUND)
    const edited = draftApplied(built.loop.document(), (draft) => {
      const place = placeOf(draft, NEW_YEAR)
      const named = withExceptionNameTyped(withExceptionKindToggled(draft, place), place, 'Shift')
      const friday = dayAt('2027-01-08')
      return withExceptionDayTyped(withExceptionDayTyped(named, place, 'start', friday), place, 'end', friday)
    })
    const moved = exceptionOn(edited, '2027-01-08')
    expect(moved.name).toBe('Shift')
    expect(isWorkingOn(edited, '2027-01-08')).toBe(true)
    expect(spansOn(edited, '2027-01-08')).toEqual(DEFAULT_SPANS)
    expect(carriesWorkingTimes(moved)).toBe(false)
  })

  it('S-6e: a day off switched to working and back before the apply keeps the carried working times', async () => {
    const built = await openedWith(BACKGROUND)
    const back = draftApplied(built.loop.document(), (draft) => {
      const place = placeOf(draft, NEW_YEAR)
      return withExceptionNameTyped(withExceptionKindToggled(withExceptionKindToggled(draft, place), place), place, 'Kept')
    })
    expect(isWorkingOn(back, NEW_YEAR)).toBe(false)
    expect(carriesWorkingTimes(exceptionOn(back, NEW_YEAR))).toBe(true)
  })

  it('IMPS-2117: the Agent API command switching a day to working without spans keeps the carry', async () => {
    const built = await openedWith(BACKGROUND)
    const document = built.loop.document()
    const exceptions = exceptionsOf(document).map((one) => (one.fromDate?.startsWith(NEW_YEAR) === true ? { ...one, dayWorking: true } : one))
    const given = editCalendar(document, { type: 'replaceCalendarRules', exceptions })
    if (!given.ok) throw new Error('premise: the command was refused')
    expect(isWorkingOn(given.document, NEW_YEAR)).toBe(true)
    expect(carriesWorkingTimes(exceptionOn(given.document, NEW_YEAR))).toBe(true)
  })

  it('S-7: a new working-time set applied with a renamed and moved working exception day does not reach the carried day', async () => {
    const built = await openedWith(mspdiFile(listed(READABLE + UNREADABLE + WORKING_UNREADABLE)))
    const edited = draftApplied(built.loop.document(), (draft) => {
      const place = placeOf(draft, SHIFT_DAY)
      const timed = [['start', '9:00'], ['end', '12:00']].reduce(
        (held, [side, text]) => withRangeTimeTyped(held, 0, side as 'start' | 'end', text as string), draft)
      const set = withRangeTimeTyped(timed, 1, 'end', '18:00')
      const named = withExceptionNameTyped(set, place, 'Shift')
      return withExceptionDayTyped(withExceptionDayTyped(named, place, 'start', dayAt(MOVED_DAY)), place, 'end', dayAt(MOVED_DAY))
    })
    const moved = exceptionOn(edited, MOVED_DAY)
    expect(moved.name).toBe('Shift')
    expect(moved.workingTimes).toBeUndefined()
    expect(isWorkingOn(edited, MOVED_DAY)).toBe(true)
    expect(spansOn(edited, MOVED_DAY)).toEqual(DEFAULT_SPANS)
    expect(spansOn(edited, '2027-01-13')).toEqual([{ from: 540, to: 720 }, { from: 780, to: 1080 }])
    const row = writtenExceptionOn(written(edited), MOVED_DAY)
    expect(row).toContain('<DayWorking>1</DayWorking>')
    expect(row).toContain(SIX_SPANS)
  })

  it('S-7b: switching a working exception day to a day off keeps the carried working times', async () => {
    const built = await openedWith(mspdiFile(listed(READABLE + UNREADABLE + WORKING_UNREADABLE)))
    const switched = draftApplied(built.loop.document(), (draft) => withExceptionKindToggled(draft, placeOf(draft, SHIFT_DAY)))
    expect(isWorkingOn(switched, SHIFT_DAY)).toBe(false)
    const row = writtenExceptionOn(written(switched), SHIFT_DAY)
    expect(row).toContain('<DayWorking>0</DayWorking>')
    expect(row).toContain(SIX_SPANS)
  })

  it('S-8: working times set through the Agent API command replace the carried working times', async () => {
    const built = await openedWith(BACKGROUND)
    const document = built.loop.document()
    const exceptions = exceptionsOf(document).map((one) => (one.fromDate?.startsWith(NEW_YEAR) === true
      ? { ...one, dayWorking: true, workingTimes: [{ fromTime: '09:00:00', toTime: '12:00:00' }] }
      : one))
    const given = editCalendar(document, { type: 'replaceCalendarRules', exceptions })
    if (!given.ok) throw new Error('premise: the command was refused')
    expect(carriesWorkingTimes(exceptionOn(given.document, NEW_YEAR))).toBe(false)
    const row = writtenExceptionOn(written(given.document), NEW_YEAR)
    expect(row.match(/<WorkingTimes>/g)).toHaveLength(1)
    expect(row).toContain(`<WorkingTimes>${spanOf('09:00:00', '12:00:00')}</WorkingTimes>`)
    expect(spansOn((await reopened(given.document)).loop.document(), NEW_YEAR)).toEqual([{ from: 540, to: 720 }])
  })

  it('S-8: spans given to a day that already works also replace the carried working times', async () => {
    const built = await openedWith(mspdiFile(listed(READABLE + UNREADABLE + WORKING_UNREADABLE)))
    const document = built.loop.document()
    const exceptions = exceptionsOf(document).map((one) => (one.fromDate?.startsWith(SHIFT_DAY) === true
      ? { ...one, workingTimes: [{ fromTime: '09:00:00', toTime: '12:00:00' }] }
      : one))
    const given = editCalendar(document, { type: 'replaceCalendarRules', exceptions })
    if (!given.ok) throw new Error('premise: the command was refused')
    expect(carriesWorkingTimes(exceptionOn(given.document, SHIFT_DAY))).toBe(false)
    expect(spansOn(given.document, SHIFT_DAY)).toEqual([{ from: 540, to: 720 }])
  })

  it('IMPS-2117: a day holding spans as columns and a carried WorkingTimes writes one WorkingTimes', async () => {
    const built = await openedWith(BACKGROUND)
    const document = built.loop.document()
    const held = exceptionOn(document, NEW_YEAR)
    const both = { ...held, dayWorking: true, workingTimes: [{ fromTime: '09:00:00', toTime: '12:00:00' }] }
    const calendars = (document.scheduleData.calendars ?? []).map((one, index) => (index === 0
      ? { ...one, exceptions: (one.exceptions ?? []).map((day) => (day === held ? both : day)) }
      : one))
    const row = writtenExceptionOn(written({ ...document, scheduleData: { ...document.scheduleData, calendars } }), NEW_YEAR)
    expect(row.match(/<WorkingTimes>/g)).toHaveLength(1)
    expect(row).not.toContain(SIX_SPANS)
  })
})

// Spec: IMPS-2117, IMPS-764, EX-4, JDG-3261
describe('IMPS-2117 -- GRS reads working times written in forms GRS did not read before', () => {
  it.each([
    ['09:00:00+09:00', '12:00:00+09:00'],
    ['09:00:00Z', '12:00:00Z'],
    ['09:00:00.000', '12:00:00.000'],
    ['09:00:00-14:00', '12:00:00.00+14:00'],
  ])('S-4: a time from %s to %s is read without the zone and the zero fraction', async (from, to) => {
    const built = await openedWith(mspdiFile(listed(exceptionRow(NEW_YEAR, '1', `<WorkingTimes>${spanOf(from, to)}</WorkingTimes>`))))
    const document = built.loop.document()
    expect(spansOn(document, NEW_YEAR)).toEqual([{ from: 540, to: 720 }])
    expect(writtenExceptionOn(written(document), NEW_YEAR)).toContain(`<WorkingTimes>${spanOf('09:00:00', '12:00:00')}</WorkingTimes>`)
  })

  it('S-4: a weekday time with a zone is read without the zone', async () => {
    const text = mspdiFile('').replace(/<FromTime>(\d{2}:\d{2}:\d{2})<\/FromTime>/g, '<FromTime>$1+09:00</FromTime>')
    expect(text).toContain('+09:00</FromTime>')
    const built = await openedWith(text)
    const xml = written(built.loop.document())
    expect(xml).not.toContain('+09:00')
    expect(spansOn(built.loop.document(), MONDAY)).toEqual(DEFAULT_SPANS)
  })

  it('IMPS-2117: a weekday WorkingTime with one side missing still refuses the file with IV-24', async () => {
    const built = await shellStage()
    const text = mspdiFile('').replace(/<ToTime>12:00:00<\/ToTime>/, '')
    expect(text).not.toBe(mspdiFile(''))
    await built.open(built.file('partner.xml', UTF8.encode(text)))
    expect(built.last().openModal).toBeNull()
    expect(toldOf(built)).toEqual(['IV-24'])
  })

  it.each([
    ['whose FromTime is " 09:00:00 "', `<WorkingTimes>${spanOf(' 09:00:00 ', '12:00:00')}</WorkingTimes>`],
    ['with a FromTime and no ToTime', '<WorkingTimes><WorkingTime><FromTime>09:00:00</FromTime></WorkingTime></WorkingTimes>'],
    ['whose FromTime is "09:00:00.500"', `<WorkingTimes>${spanOf('09:00:00.500', '12:00:00')}</WorkingTimes>`],
    ['whose zone lies outside -14:00 to +14:00', `<WorkingTimes>${spanOf('09:00:00+15:00', '12:00:00+15:00')}</WorkingTimes>`],
    ['holding a child other than WorkingTime', `<WorkingTimes>${spanOf('09:00:00', '12:00:00')}<Note>x</Note></WorkingTimes>`],
    ['holding a WorkingTime with a child other than FromTime and ToTime', '<WorkingTimes><WorkingTime><FromTime>09:00:00</FromTime><ToTime>12:00:00</ToTime><Note>x</Note></WorkingTime></WorkingTimes>'],
    ['holding six WorkingTime elements', SIX_SPANS],
  ])('S-4b: a WorkingTimes %s is carried and the day counts with the ranges of S-580', async (_what, inside) => {
    const built = await openedWith(mspdiFile(listed(exceptionRow(NEW_YEAR, '1', inside))))
    const document = built.loop.document()
    expect(isWorkingOn(document, NEW_YEAR)).toBe(true)
    expect(spansOn(document, NEW_YEAR)).toEqual(DEFAULT_SPANS)
    expect(writtenExceptionOn(written(document), NEW_YEAR)).toBe(exceptionRow(NEW_YEAR, '1', inside))
    const report = built.last().openModal as { readonly reportLines?: readonly { reason: string; names: readonly string[] }[] } | null
    expect(report?.reportLines?.find((one) => one.reason === 'RS-114')?.names).toEqual(['2027/01/01 Holiday'])
  })
})

// Spec: IMPS-2117, IMPS-2116, IV-14, FR-021
describe('IMPS-2117 -- the rest of the exception days', () => {
  it('S-9: a child of Exceptions that is not an Exception does not hide the exception days', async () => {
    const note = '<Note>kept</Note>'
    const built = await openedWith(mspdiFile(listed(READABLE + note + exceptionRow(NEW_YEAR, '0'))))
    const document = built.loop.document()
    expect(isWorkingOn(document, MONDAY)).toBe(false)
    expect(isWorkingOn(document, NEW_YEAR)).toBe(false)
    expect(exceptionsElementOf(written(document))).toBe(listed(READABLE + exceptionRow(NEW_YEAR, '0') + note))
  })

  it('S-10: a Project 2003 row with six working times becomes an exception day', async () => {
    const oldRow = `<WeekDay><DayType>0</DayType><DayWorking>0</DayWorking>${period(NEW_YEAR)}${SIX_SPANS}</WeekDay>`
    const built = await openedWith(mspdiFile('', oldRow))
    const document = built.loop.document()
    expect(isWorkingOn(document, NEW_YEAR)).toBe(false)
    const xml = written(document)
    expect(writtenExceptionOn(xml, NEW_YEAR)).toContain(SIX_SPANS)
    expect(xml).not.toContain('<DayType>0</DayType>')
  })

  it('S-11: a carried exception day survives a save to GRS JSON', async () => {
    const built = await openedWith(BACKGROUND)
    const json = jsonFromDocument(built.loop.document())
    const saved = documentFromJson(json)
    if (!saved.ok) throw new Error('the saved GRS JSON did not open')
    expect(writtenExceptionOn(written(saved.document), NEW_YEAR)).toContain(SIX_SPANS)
    expect(written(saved.document)).toBe(written(built.loop.document()))
  })

  it('S-12: a sibling exception day that breaks table T-220 now refuses the file', async () => {
    const built = await shellStage()
    const broken = exceptionRow(NEW_YEAR, '0').replace(`<FromDate>${NEW_YEAR}T00:00:00`, '<FromDate>1900-01-01T00:00:00')
    await built.open(built.file('partner.xml', UTF8.encode(mspdiFile(listed(UNREADABLE + broken)))))
    expect(built.last().openModal).toBeNull()
    expect(toldOf(built)).toEqual(['IV-14'])
  })
})

const REPORT_REASON = 'RS-114'

interface ReportLine {
  readonly reason: string
  readonly names: readonly (string | null)[]
  readonly text: string
}

/** @purity pure */
function reportLinesOf(built: ShellStage): readonly ReportLine[] {
  const report = built.last().openModal as { readonly reportLines?: readonly ReportLine[] } | null
  return report?.reportLines ?? []
}

const unreadTimesLine = (built: ShellStage): ReportLine | undefined => reportLinesOf(built).find((one) => one.reason === REPORT_REASON)

const countOfUnlisted = (built: ShellStage): number => toldOf(built).filter((one) => one === 'RS-15').length

/** @purity pure */
function yearlyRow(inside: string): string {
  return `<Exception><EnteredByOccurrences>1</EnteredByOccurrences>${period('2027-03-01', '2030-03-01')}<Occurrences>4</Occurrences><Name>Yearly</Name><Type>2</Type><DayWorking>1</DayWorking>${inside}</Exception>`
}

/** @purity pure */
function resourceCalendar(inside: string): string {
  return `<Calendar><UID>2</UID><Name>Crew</Name><IsBaseCalendar>0</IsBaseCalendar><BaseCalendarUID>1</BaseCalendarUID><Exceptions>${exceptionRow('2027-01-18', '1', inside, 'Crew day')}</Exceptions></Calendar>`
}

const READABLE_SPANS = `<WorkingTimes>${spanOf('09:00:00', '12:00:00')}</WorkingTimes>`

/** @purity pure */
function reportedFile(inside: string): string {
  const inventory = exceptionRow(MONDAY, '1', inside, 'Inventory').replace(period(MONDAY), period(MONDAY, '2027-01-08'))
  const rows = exceptionRow(SHIFT_DAY, '1', inside, null) + inventory + exceptionRow('2027-01-13', '0', inside) + yearlyRow(inside)
  return mspdiFile(listed(rows)).replace('</Calendars>', `${resourceCalendar(inside)}</Calendars>`)
}

/** @purity non-pure */
async function openedAs(text: string, entry: 'IC-71' | 'IC-72' | 'IC-73', built?: ShellStage): Promise<ShellStage> {
  const stage = built ?? await shellStage()
  await stage.open(stage.file('partner.xml', UTF8.encode(text)))
  expect(stage.last().openModal, `the file was refused: ${JSON.stringify(toldOf(stage))}`).not.toBeNull()
  await stage.press(OPEN_CHOOSER(), entry)
  if (stage.last().confirmation !== null) await stage.answer('proceed')
  return stage
}

// Spec: IMPS-2117, RS-114, U-62, OP-3, IMPS-758, IMPS-937
describe('RS-114 -- the person is shown each exception day element counted with the ranges of S-580', () => {
  it('S-5: a replace lists the working non-repeating exception days of the project calendar, one line each, by start day', async () => {
    const built = await openedAs(reportedFile(SIX_SPANS), 'IC-71')
    const line = unreadTimesLine(built)
    // Why: IMPS-2117 shows the start day as the start-day field of WC-4 shows it (2027/01/04).
    expect(line?.names).toEqual(['2027/01/04 Inventory', '2027/01/11'])
    expect(line?.text).toBe('時間帯を読めなかった下記の例外日を、8:00〜12:00 と 13:00〜17:00 の時間帯で数えます')
  })

  it('RS-114: the English words fill the S-580 ranges in the form BGQA107 showed', () => {
    expect(defaultWorkingTimesText('en')).toBe('8:00–12:00 and 13:00–17:00')
    expect(defaultWorkingTimesText('ja')).toBe('8:00〜12:00 と 13:00〜17:00')
  })

  it('S-5: the carried days add no RS-15; the repeating day tells only what it told before (IMPS-758)', async () => {
    const carried = await openedAs(reportedFile(SIX_SPANS), 'IC-71')
    const readable = await openedAs(reportedFile(READABLE_SPANS), 'IC-71')
    expect(unreadTimesLine(readable)).toBeUndefined()
    expect(countOfUnlisted(carried)).toBe(countOfUnlisted(readable))
  })

  it('RS-114: an empty WorkingTimes is no working time GRS cannot hold, so its day is not listed', async () => {
    const built = await openedAs(mspdiFile(listed(exceptionRow(SHIFT_DAY, '1', '<WorkingTimes></WorkingTimes>'))), 'IC-71')
    expect(unreadTimesLine(built)).toBeUndefined()
  })

  it('S-5: overlaying the same file as the previous plan shows no exception day', async () => {
    const built = await openedAs(reportedFile(SIX_SPANS), 'IC-73')
    expect(unreadTimesLine(built)).toBeUndefined()
  })

  it('S-5b: a merge shows no exception day', async () => {
    const built = await openedAs(mspdiFile(listed(WORKING_UNREADABLE)), 'IC-71')
    expect(unreadTimesLine(built)?.names).toEqual(['2027/01/11 Shift'])
    await built.press(partName('U-62'), null, { isImportReportDismiss: true })
    await openedAs(mspdiFile(listed(exceptionRow('2027-02-01', '1', SIX_SPANS))), 'IC-72', built)
    expect(reportLinesOf(built).map((one) => one.reason)).not.toContain(REPORT_REASON)
  })

  it('T-290: a landing with only exception days raises U-62, and closing U-62 empties them', () => {
    const days = [{ fromDate: `${SHIFT_DAY}T00:00:00`, name: null }]
    const landed = stepFileFlowValues(emptyFileFlowValues, {
      type: 'documentOpenApplied', droppedTaskNames: [], skippedPredecessorLinks: [], removedParentReferences: [], skippedBaselines: [], missingTaskNames: [], exceptionDaysWithUnreadTimes: days,
      reportedCounts: [], openedFileName: null, openChoice: 'replace', isHandedDocument: false,
    })
    expect(landed.effects).toContainEqual({ type: 'raiseFlowSurface', surfaceName: 'U-62' })
    expect(landed.state.exceptionDaysWithUnreadTimes).toEqual(days)
    const closed = stepFileFlowValues(landed.state, { type: 'flowSurfaceClosed', surfaceName: 'U-62' })
    expect(closed.state.exceptionDaysWithUnreadTimes).toEqual([])
  })
})
