// File: cr-920-c7-the-exception-days-written-as-weekday-day-type-0.contract.test: CR-920 wave C7 contract: the exception days an MSPDI file writes as WeekDay DayType 0 are read, counted once and written back (IMPS-2116).

import { describe, expect, it } from 'vitest'

import { documentFromJson, jsonFromDocument, mspdiFromDocument } from '../../src/adapter/document-codec/document-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import { dayOf, isWorkingDay, workingCalendarOf, workingDaysBetween } from '../../src/entity/document-model/schedule/schedule'
import { editCalendar } from '../../src/use-case/edit-document/edit-calendar'
import { importDocument } from '../../src/use-case/import-document/import-document'
import { validateDocument } from '../fixtures/grs-document'
import { elementTexts, mspdiTask, mspdiText } from '../unit/cr-646-stage'
import { OPEN_CHOOSER, UTF8, keyOfRow, partName, shellStage, surfaceOfEntrance, type ShellStage } from './cr-610-file-flow-stage'

const HOLIDAY_SETTINGS = partName('U-65')
const UNDO = 'SK-6'

// Why: 2027-01-01 is a Friday, so the 1st works unless an exception says otherwise; the 2nd is a Saturday.
const NEW_YEAR = '2027-01-01'
const SATURDAY = '2027-01-02'
const NEXT_FRIDAY = '2027-01-08'

const period = (day: string, lastDay = day): string =>
  `<TimePeriod><FromDate>${day}T00:00:00</FromDate><ToDate>${lastDay}T23:59:00</ToDate></TimePeriod>`
const oldRow = (inside: string, dayWorking = '0'): string =>
  `<WeekDay><DayType>0</DayType><DayWorking>${dayWorking}</DayWorking>${inside}</WeekDay>`
const newRow = (day: string, name = 'Holiday'): string =>
  `<Exception><EnteredByOccurrences>0</EnteredByOccurrences>${period(day)}<Occurrences>1</Occurrences><Name>${name}</Name><Type>1</Type><DayWorking>0</DayWorking></Exception>`
const YEARLY =
  `<Exception><EnteredByOccurrences>1</EnteredByOccurrences>${period('2027-01-01', '2030-01-01')}<Occurrences>4</Occurrences><Name>Yearly</Name><Type>2</Type><DayWorking>0</DayWorking></Exception>`
const WORKING_SPAN = '<WorkingTimes><WorkingTime><FromTime>09:00:00</FromTime><ToTime>12:00:00</ToTime></WorkingTime></WorkingTimes>'

const SIX_SPANS = `<WorkingTimes>${'<WorkingTime><FromTime>08:00:00</FromTime><ToTime>09:00:00</ToTime></WorkingTime>'.repeat(6)}</WorkingTimes>`

/** @purity pure */
function mspdiFile(oldRows: string, exceptions: string): string {
  return mspdiText({ tasks: mspdiTask(1, '2026-12-28T08:00:00', '2027-01-08T17:00:00') })
    .replace('</WeekDays>', `${oldRows}</WeekDays>${exceptions}`)
}

const listed = (rows: string): string => `<Exceptions>${rows}</Exceptions>`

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
function toldOf(built: ShellStage): readonly string[] {
  return built.last().notifications.flatMap((one) => one.raisedNotifications.map((raised) => raised.reason))
}

/** @purity pure */
function written(document: Document): string {
  return mspdiFromDocument(document, '2027-01-30T00:00:00').text.replace(/>\s+</g, '><')
}

const exported = (built: ShellStage): string => written(built.loop.document())

/** @purity pure */
function weekDayRowsIn(xml: string): readonly string[] {
  return [...xml.matchAll(/<WeekDay>.*?<\/WeekDay>/gs)].map((one) => one[0])
}

/** @purity pure */
function isWorkingOn(built: ShellStage, day: string): boolean {
  const at = dayOf(day)
  if (at === null) throw new Error(`premise: ${day} is no day`)
  return isWorkingDay(workingCalendarOf(built.loop.document().scheduleData), at)
}

/** @purity pure */
function workingDaysOfTheWeek(built: ShellStage): number {
  const [from, to] = [dayOf(NEW_YEAR), dayOf(NEXT_FRIDAY)]
  if (from === null || to === null) throw new Error('premise: the week has no ends')
  return workingDaysBetween(workingCalendarOf(built.loop.document().scheduleData), from, to)
}

/** @purity non-pure */
async function holidaySettingsOpened(built: ShellStage): Promise<void> {
  await built.press(surfaceOfEntrance('IC-132'), 'IC-132')
}

/** @purity pure */
function shownExceptionDays(built: ShellStage): readonly string[] {
  const shown = built.last().holidaySettings?.holidaySettings.exceptions ?? []
  return shown.map((one) => one.from?.control.text ?? '')
}

/** @purity non-pure */
async function exceptionDeleted(built: ShellStage, places: readonly number[]): Promise<void> {
  await holidaySettingsOpened(built)
  for (const place of places) await built.press(HOLIDAY_SETTINGS, 'IC-136', { holidaySettingsTarget: String(place) })
  await built.press(HOLIDAY_SETTINGS, 'IC-138')
}

// Spec: IMPS-2116, AT-71, AT-81, AT-82, AT-159
describe('IMPS-2116 -- a calendar without Exceptions (Project 2003)', () => {
  it('IMPS-2116: each DayType 0 row is one exception day, counted and listed in Holiday Settings', async () => {
    const built = await openedWith(mspdiFile(oldRow(period(NEW_YEAR)) + oldRow(period('2027-01-05')), ''))
    expect(isWorkingOn(built, NEW_YEAR)).toBe(false)
    expect(isWorkingOn(built, '2027-01-05')).toBe(false)
    expect(isWorkingOn(built, '2027-01-04')).toBe(true)
    expect(workingDaysOfTheWeek(built), 'five working days less the two holidays').toBe(3)
    await holidaySettingsOpened(built)
    expect(shownExceptionDays(built).map((one) => one.replace(/\//g, '-'))).toEqual([NEW_YEAR, '2027-01-05'])
  })

  it('IMPS-2116: the day is written once, as an Exception, and no DayType 0 row is written', async () => {
    const built = await openedWith(mspdiFile(oldRow(period(NEW_YEAR)), ''))
    const xml = exported(built)
    expect(elementTexts(xml, 'DayType')).toEqual(['1', '2', '3', '4', '5', '6', '7'])
    expect(elementTexts(xml, 'FromDate')).toEqual([`${NEW_YEAR}T00:00:00`])
    expect(xml).toContain(`<Exceptions><Exception><EnteredByOccurrences>0</EnteredByOccurrences>${period(NEW_YEAR)}<Occurrences>1</Occurrences><Type>1</Type><DayWorking>0</DayWorking></Exception></Exceptions>`)
    expect(xml.match(/<Exceptions>/g)).toHaveLength(1)
  })

  it('IMPS-2116: a working DayType 0 row keeps its working times', async () => {
    const built = await openedWith(mspdiFile(oldRow(period(SATURDAY) + WORKING_SPAN, '1'), ''))
    expect(isWorkingOn(built, SATURDAY)).toBe(true)
    expect(built.loop.document().scheduleData.calendars?.[0]?.exceptions).toEqual([{
      fromDate: `${SATURDAY}T00:00:00`, toDate: `${SATURDAY}T23:59:00`, type: 1, dayWorking: true,
      workingTimes: [{ fromTime: '09:00:00', toTime: '12:00:00' }],
    }])
  })

  it('IMPS-2116: an Exceptions element with no Exception counts as none, and one Exceptions is written', async () => {
    const built = await openedWith(mspdiFile(oldRow(period(NEW_YEAR)), '<Exceptions></Exceptions>'))
    expect(isWorkingOn(built, NEW_YEAR)).toBe(false)
    expect(exported(built).match(/<Exceptions\b/g)).toHaveLength(1)
    expect(elementTexts(exported(built), 'FromDate')).toEqual([`${NEW_YEAR}T00:00:00`])
    expect(isWorkingOn(await openedWith(exported(built)), NEW_YEAR), 'the holiday stands after the written file is opened').toBe(false)
  })

  it('IMPS-2116: deleting the day leaves neither an Exception nor a DayType 0 row', async () => {
    const built = await openedWith(mspdiFile(oldRow(period(NEW_YEAR)), ''))
    await exceptionDeleted(built, [0])
    expect(exported(built)).not.toContain('<Exception')
    expect(elementTexts(exported(built), 'DayType')).not.toContain('0')
  })
})

// Spec: IMPS-2116, EX-4
describe('IMPS-2116 -- a DayType 0 row GRS cannot hold as an exception day is carried', () => {
  it.each([
    ['without a TimePeriod', ''],
    ['with a FromDate alone', '<TimePeriod><FromDate>2027-01-01T00:00:00</FromDate></TimePeriod>'],
    ['with a ToDate alone', '<TimePeriod><ToDate>2027-01-01T23:59:00</ToDate></TimePeriod>'],
  ])('IMPS-2116: a row %s counts no day off and is written back as read', async (_what, inside) => {
    const built = await openedWith(mspdiFile(oldRow(inside), ''))
    expect(isWorkingOn(built, NEW_YEAR)).toBe(true)
    expect(workingDaysOfTheWeek(built)).toBe(5)
    expect(weekDayRowsIn(exported(built)).at(-1)).toBe(oldRow(inside))
    expect(exported(built)).not.toContain('<Exceptions>')
  })

  // Why: CR-923 (IMPS-2117) reads this row as an exception day and carries only its working times.
  it('IMPS-2116: a row with six working times counts a day off and is written as an Exception that holds them', async () => {
    const built = await openedWith(mspdiFile(oldRow(period(NEW_YEAR) + SIX_SPANS), ''))
    expect(isWorkingOn(built, NEW_YEAR)).toBe(false)
    expect(workingDaysOfTheWeek(built)).toBe(4)
    expect(exported(built)).toContain(`<DayWorking>0</DayWorking>${SIX_SPANS}</Exception>`)
    expect(weekDayRowsIn(exported(built)).some((row) => row.includes('<DayType>0</DayType>'))).toBe(false)
  })

  it('IMPS-2116: a weekday row GRS cannot hold keeps the weekday rows carried, and no row is lost or written twice', async () => {
    const shifts = `<Calendar><UID>2</UID><Name>Shifts</Name><IsBaseCalendar>1</IsBaseCalendar><BaseCalendarUID>-1</BaseCalendarUID><WeekDays><WeekDay><DayType>2</DayType><DayWorking>1</DayWorking>${SIX_SPANS}</WeekDay>${oldRow(period(NEW_YEAR))}</WeekDays></Calendar>`
    const built = await openedWith(mspdiFile('', '').replace('</Calendars>', `${shifts}</Calendars>`))
    const written = exported(built).slice(exported(built).indexOf('<Name>Shifts'))
    expect(elementTexts(written, 'DayType')).toEqual(['2'])
    expect(elementTexts(written, 'FromDate')).toEqual([`${NEW_YEAR}T00:00:00`])
  })
})

// Spec: IMPS-2116, IV-14
describe('IMPS-2116 -- a DayType 0 row whose date cannot be read', () => {
  const badPeriod = (from: string, to: string): string => `<TimePeriod><FromDate>${from}</FromDate><ToDate>${to}</ToDate></TimePeriod>`
  const NEXT = '2027-01-01T23:59:00'

  it.each([
    ['FromDate', badPeriod('2027-13-01T00:00:00', NEXT)],
    ['ToDate', badPeriod('2027-01-01T00:00:00', 'later')],
  ])('IMPS-2116: an unreadable %s refuses the file with the notification an Exception raises', async (_what, inside) => {
    const told = async (text: string): Promise<readonly string[]> => {
      const built = await shellStage()
      await built.open(built.file('partner.xml', UTF8.encode(text)))
      expect(built.last().openModal, 'the file reached the replace-or-merge choice').toBeNull()
      return toldOf(built)
    }
    const old = await told(mspdiFile(oldRow(inside), ''))
    expect(old).toEqual(['IV-14'])
    expect(old).toEqual(await told(mspdiFile('', listed(newRow(NEW_YEAR).replace(period(NEW_YEAR), inside)))))
  })

  it('IMPS-2116: an unreadable date in a copy does not refuse the file', async () => {
    const copy = oldRow(badPeriod('2027-13-01T00:00:00', NEXT))
    const built = await openedWith(mspdiFile(copy, listed(newRow(NEW_YEAR))))
    expect(weekDayRowsIn(exported(built)).at(-1)).toBe(copy)
  })
})

// Spec: IMPS-2116, IV-17, IMPS-758
describe('IMPS-2116 -- a calendar with Exceptions (Project 2007 and later)', () => {
  const COPY = oldRow(period(NEW_YEAR))

  it('IMPS-2116: the file is not refused with IV-17, and the holiday is one exception day', async () => {
    const built = await openedWith(mspdiFile(COPY, listed(newRow(NEW_YEAR))))
    expect(toldOf(built)).toEqual([])
    expect(built.loop.document().scheduleData.calendars?.[0]?.exceptions).toHaveLength(1)
    expect(isWorkingOn(built, NEW_YEAR)).toBe(false)
    expect(workingDaysOfTheWeek(built)).toBe(4)
  })

  it('IMPS-2116: the copies are written back as read, in their order, after the rows for DayType 1 to 7', async () => {
    const second = oldRow(period(SATURDAY))
    const built = await openedWith(mspdiFile('', listed(newRow(NEW_YEAR))).replace('<WeekDays>', `<WeekDays>${second}${COPY}`))
    const xml = exported(built)
    expect(elementTexts(xml, 'DayType')).toEqual(['1', '2', '3', '4', '5', '6', '7', '0', '0'])
    expect(weekDayRowsIn(xml).slice(-2)).toEqual([second, COPY])
    expect(xml.match(/<WeekDays>/g)).toHaveLength(1)
    const reopened = await openedWith(xml)
    expect(workingDaysOfTheWeek(reopened), 'the written file opens and counts the same').toBe(workingDaysOfTheWeek(built))
    expect(exported(reopened)).toBe(xml)
  })

  it('IMPS-2116: a copy of a day the Exceptions do not name is not counted', async () => {
    const built = await openedWith(mspdiFile(COPY + oldRow(period('2027-01-05')), listed(YEARLY)))
    expect(isWorkingOn(built, '2027-01-05')).toBe(true)
    expect(isWorkingOn(built, NEW_YEAR), 'a repeating exception is not spread over days (IMPS-758)').toBe(true)
  })

  it('IMPS-2116: Exceptions GRS cannot read still make the DayType 0 rows copies, and both are written back once', async () => {
    const unread = listed(newRow(NEW_YEAR).replace('</Exception>', `${SIX_SPANS}</Exception>`))
    const built = await openedWith(mspdiFile(COPY, unread))
    // Why: CR-923 (IMPS-2117) reads the Exception and carries only its working times; the copies stay copies.
    expect(built.loop.document().scheduleData.calendars?.[0]?.exceptions).toHaveLength(1)
    expect(weekDayRowsIn(exported(built)).at(-1)).toBe(COPY)
    expect(exported(built)).toContain(unread)
    expect(exported(built).match(/<Exceptions>/g)).toHaveLength(1)
  })

  it('IMPS-2116: the copies survive a save to GRS JSON', async () => {
    const built = await openedWith(mspdiFile(COPY, listed(newRow(NEW_YEAR))))
    const json = jsonFromDocument(built.loop.document())
    expect(validateDocument(JSON.parse(json)).errors).toEqual([])
    const reopened = documentFromJson(json)
    if (!reopened.ok) throw new Error('the saved GRS JSON did not open')
    expect(written(reopened.document)).toBe(exported(built))
  })
})

// Spec: IMPS-2116, CM-39
describe('IMPS-2116 -- editing the exception days drops the copies', () => {
  const COPIES = oldRow(period(NEW_YEAR)) + oldRow(period(SATURDAY))
  const TWO = mspdiFile(COPIES, listed(newRow(NEW_YEAR) + newRow(SATURDAY)))

  it('CM-39: deleting every holiday does not bring the holidays back', async () => {
    const built = await openedWith(mspdiFile(oldRow(period(NEW_YEAR)), listed(newRow(NEW_YEAR))))
    await exceptionDeleted(built, [0])
    const xml = exported(built)
    expect(xml).not.toContain('<Exceptions')
    expect(elementTexts(xml, 'DayType')).toEqual(['1', '2', '3', '4', '5', '6', '7'])
    expect(isWorkingOn(await openedWith(xml), NEW_YEAR)).toBe(true)
  })

  it('CM-39: deleting one holiday keeps the other as an Exception and writes no DayType 0 row', async () => {
    const built = await openedWith(TWO)
    await exceptionDeleted(built, [1])
    expect(elementTexts(exported(built), 'FromDate')).toEqual([`${NEW_YEAR}T00:00:00`])
    expect(elementTexts(exported(built), 'DayType')).not.toContain('0')
  })

  it('CM-39: Undo brings the copies back with the holiday', async () => {
    const built = await openedWith(TWO)
    const before = exported(built)
    await exceptionDeleted(built, [1])
    expect(exported(built), 'premise: the holiday was deleted').not.toBe(before)
    await built.key(keyOfRow(UNDO))
    expect(exported(built)).toBe(before)
    expect(weekDayRowsIn(exported(built)).slice(-2).join('')).toBe(COPIES)
  })

  it('CM-39: changing only the working weekdays keeps the copies', async () => {
    const built = await openedWith(TWO)
    await holidaySettingsOpened(built)
    await built.press(HOLIDAY_SETTINGS, 'IC-133', { holidaySettingsTarget: '7' })
    await built.press(HOLIDAY_SETTINGS, 'IC-138')
    expect(isWorkingOn(built, '2027-01-09'), 'premise: Saturday works now').toBe(true)
    expect(weekDayRowsIn(exported(built)).slice(-2).join('')).toBe(COPIES)
  })
})

/** @purity pure */
function withExceptionsSet(document: Document, exceptions: readonly { readonly day: string; readonly dayWorking: boolean }[]): Document {
  const edited = editCalendar(document, {
    type: 'replaceCalendarRules',
    exceptions: exceptions.map((one) => ({ fromDate: one.day, toDate: one.day, type: 1, dayWorking: one.dayWorking })),
  })
  if (!edited.ok) throw new Error(`premise: CM-39 was refused: ${JSON.stringify(edited)}`)
  return edited.document
}

// Spec: IMPS-2116, EX-4
describe('IMPS-2116 -- the exception days are written in one Exceptions, in date order once edited', () => {
  const dayOff = (day: string): { readonly day: string; readonly dayWorking: boolean } => ({ day, dayWorking: false })

  it('IMPS-2116: a holiday added to a file with an empty Exceptions stays after the written file is opened', async () => {
    const built = await openedWith(mspdiFile('', '<Exceptions/>'))
    const xml = written(withExceptionsSet(built.loop.document(), [dayOff('2027-01-05')]))
    expect(xml.match(/<Exceptions\b/g)).toHaveLength(1)
    expect(isWorkingOn(await openedWith(xml), '2027-01-05')).toBe(false)
  })

  it('IMPS-2116: an earlier holiday added last is written first', async () => {
    const built = await openedWith(mspdiFile('', listed(newRow(NEW_YEAR))))
    const xml = written(withExceptionsSet(built.loop.document(), [dayOff(NEW_YEAR), dayOff('2026-05-01')]))
    expect(elementTexts(xml, 'FromDate')).toEqual(['2026-05-01T00:00:00', `${NEW_YEAR}T00:00:00`])
  })

  it('IMPS-2116: holidays read from DayType 0 rows are written in date order', async () => {
    const built = await openedWith(mspdiFile(oldRow(period('2027-01-05')) + oldRow(period(NEW_YEAR)), ''))
    expect(elementTexts(exported(built), 'FromDate')).toEqual([`${NEW_YEAR}T00:00:00`, '2027-01-05T00:00:00'])
  })

  it('IMPS-2116: an unedited calendar keeps the order of the file, and an overlapped day counts the same after a round trip', async () => {
    const working = newRow('2027-01-05').replace('<DayWorking>0<', '<DayWorking>1<')
    const long = newRow(NEW_YEAR).replace(period(NEW_YEAR), period(NEW_YEAR, '2027-01-10'))
    const built = await openedWith(mspdiFile('', listed(working + long)))
    expect(elementTexts(exported(built), 'FromDate')).toEqual(['2027-01-05T00:00:00', `${NEW_YEAR}T00:00:00`])
    expect(isWorkingOn(built, '2027-01-05')).toBe(true)
    expect(isWorkingOn(await openedWith(exported(built)), '2027-01-05')).toBe(true)
  })

  it('IMPS-2116: overlapping DayType 0 rows keep the order of the file, so the first listed still counts', async () => {
    const built = await openedWith(mspdiFile(oldRow(period('2027-01-05'), '1') + oldRow(period(NEW_YEAR, '2027-01-10')), ''))
    expect(isWorkingOn(built, '2027-01-05')).toBe(true)
    const reopened = await openedWith(exported(built))
    expect(elementTexts(exported(reopened), 'FromDate')).toEqual(['2027-01-05T00:00:00', `${NEW_YEAR}T00:00:00`])
    expect(isWorkingOn(reopened, '2027-01-05')).toBe(true)
  })

  it('CM-39: overlapping exception days keep the order they were given in', async () => {
    const built = await openedWith(mspdiFile('', listed(newRow('2027-01-08'))))
    const edited = editCalendar(built.loop.document(), {
      type: 'replaceCalendarRules',
      exceptions: [
        { fromDate: '2027-01-05', toDate: '2027-01-05', type: 1, dayWorking: true },
        { fromDate: NEW_YEAR, toDate: '2027-01-10', type: 1, dayWorking: false },
      ],
    })
    if (!edited.ok) throw new Error('premise: CM-39 was refused')
    expect(elementTexts(written(edited.document), 'FromDate')).toEqual(['2027-01-05T00:00:00', `${NEW_YEAR}T00:00:00`])
  })

  it('CM-39: sending the exception days back in the order of the file changes nothing', async () => {
    const built = await openedWith(mspdiFile(oldRow(period(NEW_YEAR)), listed(newRow('2027-01-05') + newRow(NEW_YEAR))))
    const document = built.loop.document()
    const edited = editCalendar(document, { type: 'replaceCalendarRules', exceptions: document.scheduleData.calendars?.[0]?.exceptions ?? [] })
    expect(edited.ok && edited.document).toBe(document)
  })
})

// Spec: IMPS-2116, MG-5
describe('IMPS-2116 -- the copies outside the edit command', () => {
  const COPY = oldRow(period(NEW_YEAR))

  it('IMPS-2116: a GRS JSON whose exception days were deleted by hand writes no copy', async () => {
    const built = await openedWith(mspdiFile(COPY, listed(newRow(NEW_YEAR))))
    const document = built.loop.document()
    const calendars = document.scheduleData.calendars?.map(({ exceptions: _deleted, ...rest }) => rest) ?? []
    const read = documentFromJson(jsonFromDocument({ ...document, scheduleData: { ...document.scheduleData, calendars } }))
    if (!read.ok) throw new Error('premise: the GRS JSON was refused')
    const xml = written(read.document)
    expect(xml).not.toContain('<Exceptions')
    expect(elementTexts(xml, 'DayType')).toEqual(['1', '2', '3', '4', '5', '6', '7'])
    expect(isWorkingOn(await openedWith(xml), NEW_YEAR)).toBe(true)
  })

  it.each([
    ['copies alone', COPY, 1],
    ['a weekday as well', COPY.replace('<DayType>0<', '<DayType>7<'), 2],
  ])('MG-5: merging a file whose calendar differs by %s', async (_what, row, expected) => {
    const built = await openedWith(mspdiFile('', listed(newRow(NEW_YEAR))))
    const other = mspdiFile('', listed(newRow(NEW_YEAR)))
    const changed = row.includes('<DayType>7<')
      ? other.replace(/<WeekDay><DayType>7<\/DayType>.*?<\/WeekDay>/s, '<WeekDay><DayType>7</DayType><DayWorking>1</DayWorking></WeekDay>')
      : other.replace('</WeekDays>', `${row}</WeekDays>`)
    expect(changed, 'premise: the calendars differ').not.toBe(other)
    const current = built.loop.document()
    const outcome = importDocument({
      current, incoming: (await openedWith(changed)).loop.document(), format: 'mspdi', choice: 'merge', isValidationPassed: true,
      isAnotherOpenInProgress: false, isUnsavedEditsDiscardConfirmed: true, defaultSettings: current.documentSettings ?? {}, importSessionId: 'cr-920-c7',
      merge: { mapping: { kind: 'allDifferent' } },
    })
    if (!outcome.ok) throw new Error(`premise: the merge was refused: ${JSON.stringify(outcome)}`)
    expect(outcome.document.scheduleData.tasks, 'premise: the file was merged').toHaveLength(2)
    expect(outcome.document.scheduleData.calendars).toHaveLength(expected)
  })
})
