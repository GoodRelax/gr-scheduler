// File: cr-920-c3-an-mspdi-value-grs-cannot-use-is-refused.contract.test: CR-920 wave C3 contract: an MSPDI file with a schedule value outside its set is refused and named by RS-109 (IMPS-2108).

import { describe, expect, it } from 'vitest'

import { mspdiFromDocument } from '../../src/adapter/document-codec/document-codec'
import { elementTexts, mspdiTask, mspdiText } from '../unit/cr-646-stage'
import { OPEN_CHOOSER, UTF8, reasonWords, shellStage, type ShellStage } from './cr-610-file-flow-stage'

const RS_109 = 'RS-109'

interface FileParts {
  readonly link?: string
  readonly weekDay?: string
  readonly exception?: string
  readonly resource?: string
}

const LINK = (type: string, lagFormat: string): string =>
  `<PredecessorLink><PredecessorUID>1</PredecessorUID><Type>${type}</Type><CrossProject>0</CrossProject><LinkLag>0</LinkLag><LagFormat>${lagFormat}</LagFormat></PredecessorLink>`
const WEEK_DAY = (dayType: string, dayWorking: string): string =>
  `<WeekDay><DayType>${dayType}</DayType><DayWorking>${dayWorking}</DayWorking></WeekDay>`
const HOLIDAY_WEEK_DAY =
  '<WeekDay><DayType>0</DayType><DayWorking>0</DayWorking><TimePeriod><FromDate>2026-04-08T00:00:00</FromDate><ToDate>2026-04-08T23:59:00</ToDate></TimePeriod></WeekDay>'
const EXCEPTION = (type: string, period: string, dayWorking: string): string =>
  `<Exceptions><Exception><EnteredByOccurrences>0</EnteredByOccurrences><TimePeriod><FromDate>2026-04-08T00:00:00</FromDate><ToDate>2026-04-08T23:59:00</ToDate></TimePeriod><Occurrences>1</Occurrences><Name>Holiday</Name><Type>${type}</Type><Period>${period}</Period><DayWorking>${dayWorking}</DayWorking></Exception></Exceptions>`

/** @purity pure */
function mspdiFile(parts: FileParts): string {
  const text = mspdiText({
    tasks:
      mspdiTask(1, '2026-04-06T08:00:00', '2026-04-10T17:00:00') +
      mspdiTask(5, '2026-04-13T08:00:00', '2026-04-17T17:00:00', parts.link ?? ''),
  })
  return text
    .replace('</WeekDays>', `${parts.weekDay ?? ''}</WeekDays>${parts.exception ?? ''}`)
    .replace('</Tasks>', `</Tasks>${parts.resource === undefined ? '' : `<Resources>${parts.resource}</Resources>`}`)
}

/** @purity non-pure */
async function openedWith(text: string): Promise<ShellStage> {
  const built = await shellStage()
  await built.open(built.file('partner.xml', UTF8.encode(text)))
  if (built.last().openModal !== null) {
    await built.press(OPEN_CHOOSER(), 'IC-71')
    if (built.last().confirmation !== null) await built.answer('proceed')
  }
  return built
}

/** @purity pure */
function toldOf(built: ShellStage): readonly { readonly reason: string; readonly text: string }[] {
  return built.last().notifications.flatMap((one) => one.raisedNotifications.map((raised) => ({ reason: raised.reason, text: one.text })))
}

/** @purity pure */
function isOnlyCarried(grs: unknown): boolean {
  return Object.keys(grs as object).every((key) => key === 'passthrough')
}

// Why: an empty element is carried as it came and an absent one is not, so what is only carried is left out of the comparison.
/** @purity pure */
function columnsOf(built: ShellStage): unknown {
  const { tasks, calendars, taskGroups = [] } = built.loop.document().scheduleData
  // Spec: IMPS-2450
  // Why: every reading gives a task group a new random id, so the place of the task group stands for its id.
  const placeOf = (id: unknown): number => {
    const place = taskGroups.findIndex((group) => group.id === id)
    expect(place, 'the task group that the task names is in the document').toBeGreaterThanOrEqual(0)
    return place
  }
  return JSON.parse(JSON.stringify({ tasks, calendars }, (key, value: unknown) =>
    (key === 'taskGroupId' ? placeOf(value) : (key === 'grs' && isOnlyCarried(value)) || value === '' ? undefined : value)))
}

/** @purity pure */
function rs109(element: string, value: string): string {
  return reasonWords(RS_109).text.ja.replace('{element}', element).replace('{value}', value)
}

/** @purity pure */
function exported(built: ShellStage): string {
  return mspdiFromDocument(built.loop.document(), '2026-04-30T00:00:00').text
}

// Spec: IMPS-2108, RS-109, AT-46, AT-48, AT-73, AT-74, AT-81, AT-82, AT-204
describe('IMPS-2108 -- a schedule value outside its set refuses the file', () => {
  it.each<[string, string, FileParts]>([
    ['PredecessorLink/Type', '4', { link: LINK('4', '7') }],
    ['PredecessorLink/LagFormat', '99', { link: LINK('1', '99') }],
    ['WeekDay/DayType', '9', { weekDay: WEEK_DAY('9', '0') }],
    ['WeekDay/DayType', '8', { weekDay: WEEK_DAY('8', '0') }],
    ['WeekDay/DayWorking', '2', { weekDay: WEEK_DAY('0', '2') }],
    ['Exception/DayWorking', 'maybe', { exception: EXCEPTION('1', '1', 'maybe') }],
    ['Exception/Type', '0', { exception: EXCEPTION('0', '1', '0') }],
    ['Exception/Type', '10', { exception: EXCEPTION('10', '1', '0') }],
    ['Exception/Period', '0', { exception: EXCEPTION('1', '0', '0') }],
    ['Exception/Period', 'weekly', { exception: EXCEPTION('9', 'weekly', '0') }],
  ])('Given %s holds %s When the person opens the file Then only that element and value are told and the open document stays', async (element, value, parts) => {
    const before = await shellStage()
    const built = await openedWith(mspdiFile(parts))
    expect(toldOf(built), 'RS-109 alone names the element and the value').toEqual([{ reason: RS_109, text: rs109(element, value) }])
    expect(built.last().openModal, 'the file reached the replace-or-merge choice').toBeNull()
    expect(built.loop.document()).toEqual(before.loop.document())
    expect(built.loop.hasUnsavedEdits()).toBe(false)
  })

  it('Given two values outside their sets When the person opens the file Then only the first in the order of the file is told', async () => {
    const built = await openedWith(mspdiFile({ weekDay: WEEK_DAY('9', '0'), link: LINK('4', '7') }))
    expect(toldOf(built)).toEqual([{ reason: RS_109, text: rs109('WeekDay/DayType', '9') }])
  })

  it('Given the tasks stand before the calendars When both hold such a value Then the value of the dependency is told', async () => {
    const text = mspdiFile({ weekDay: WEEK_DAY('9', '0'), link: LINK('4', '7') })
    const calendars = text.slice(text.indexOf('<Calendars>'), text.indexOf('</Calendars>') + '</Calendars>'.length)
    const built = await openedWith(text.replace(calendars, '').replace('</Tasks>', `</Tasks>${calendars}`))
    expect(toldOf(built)).toEqual([{ reason: RS_109, text: rs109('PredecessorLink/Type', '4') }])
  })

  it('Given a first file is refused When a second one is refused for another value Then the notification names the second value', async () => {
    const built = await openedWith(mspdiFile({ link: LINK('4', '7') }))
    await built.open(built.file('second.xml', UTF8.encode(mspdiFile({ exception: EXCEPTION('10', '1', '0') }))))
    expect(toldOf(built).at(-1)?.text).toBe(rs109('Exception/Type', '10'))
  })
})

// Spec: IMPS-2108, EX-4
describe('IMPS-2108 -- what the partner may write opens as before', () => {
  it.each(['3', '9', '20', '35', '44', '51', '53'])('Given LagFormat %s When the person opens the file Then it imports and is written back as read', async (lagFormat) => {
    const built = await openedWith(mspdiFile({ link: LINK('1', lagFormat) }))
    expect(toldOf(built).map((one) => one.reason)).not.toContain(RS_109)
    expect(built.loop.document().scheduleData.tasks?.map((one) => one.uid)).toEqual([1, 5])
    expect(elementTexts(exported(built), 'LagFormat')).toEqual([lagFormat])
  })

  it.each(['2', '8', '9', null])('Given an Exception of Type %s with Period 0 When the person opens the file Then it imports and the Period is written back as read', async (type) => {
    const exception = EXCEPTION(type ?? '9', '0', '0').replace(type === null ? '<Type>9</Type>' : '\0', '')
    const built = await openedWith(mspdiFile({ exception }))
    expect(toldOf(built).map((one) => one.reason)).not.toContain(RS_109)
    expect(elementTexts(exported(built), 'Period')).toEqual(['0'])
  })

  it.each<[string, FileParts, string]>([
    ['PredecessorLink/Type', { link: LINK('', '7') }, '<Type></Type>'],
    ['PredecessorLink/LagFormat', { link: LINK('1', '') }, '<LagFormat></LagFormat>'],
    ['WeekDay/DayType', { weekDay: WEEK_DAY('', '0') }, '<DayType></DayType>'],
    ['WeekDay/DayWorking', { weekDay: WEEK_DAY('7', '') }, '<DayWorking></DayWorking>'],
    ['Exception/DayWorking', { exception: EXCEPTION('1', '1', '') }, '<DayWorking></DayWorking>'],
    ['Exception/Type', { exception: EXCEPTION('', '1', '0') }, '<Type></Type>'],
    ['Exception/Period', { exception: EXCEPTION('1', '', '0') }, '<Period></Period>'],
  ])('Given an empty %s When the person opens the file Then GRS reads the file as if the element were absent', async (_element, parts, empty) => {
    const text = mspdiFile(parts)
    expect(text.split(empty), 'premise: the file holds the empty element once').toHaveLength(2)
    const built = await openedWith(text)
    const absent = await openedWith(text.replace(empty, ''))
    expect(toldOf(built)).toEqual(toldOf(absent))
    expect(toldOf(built).map((one) => one.reason)).not.toContain(RS_109)
    expect(columnsOf(built)).toEqual(columnsOf(absent))
  })

  it.each(['true', 'false'])('Given DayWorking %s When the person opens the file Then it imports', async (dayWorking) => {
    const built = await openedWith(mspdiFile({ exception: EXCEPTION('1', '1', dayWorking), weekDay: WEEK_DAY('7', dayWorking) }))
    expect(toldOf(built).map((one) => one.reason)).not.toContain(RS_109)
    expect(built.loop.document().scheduleData.tasks?.map((one) => one.uid)).toEqual([1, 5])
  })

  it('Given a calendar whose holiday is a WeekDay with DayType 0 When the person opens the file Then it imports and the holiday is written once, as an Exception (IMPS-2116)', async () => {
    const shifts = `<Calendar><UID>2</UID><Name>Shifts</Name><IsBaseCalendar>1</IsBaseCalendar><BaseCalendarUID>-1</BaseCalendarUID><WeekDays>${WEEK_DAY('2', '1')}${HOLIDAY_WEEK_DAY}</WeekDays></Calendar>`
    const built = await openedWith(mspdiFile({}).replace('</Calendars>', `${shifts}</Calendars>`))
    expect(toldOf(built)).toEqual([])
    expect(built.loop.document().scheduleData.tasks?.map((one) => one.uid)).toEqual([1, 5])
    const written = exported(built)
    expect(elementTexts(written, 'DayType')).not.toContain('0')
    expect(elementTexts(written, 'FromDate')).toEqual(['2026-04-08T00:00:00'])
  })

  it('Given the project calendar holds a WeekDay with DayType 0 When the person opens the file Then the value 0 is not told as unusable', async () => {
    const built = await openedWith(mspdiFile({ weekDay: HOLIDAY_WEEK_DAY }))
    expect(toldOf(built).map((one) => one.reason)).not.toContain(RS_109)
  })

  it('Given a Resource with Type 7 When the person opens the file Then it imports and is written back as read', async () => {
    const built = await openedWith(mspdiFile({ resource: '<Resource><UID>1</UID><ID>1</ID><Name>Ann</Name><Type>7</Type></Resource>' }))
    expect(toldOf(built).map((one) => one.reason)).not.toContain(RS_109)
    const written = exported(built)
    expect(elementTexts(written.slice(written.indexOf('<Resources>')), 'Type')).toEqual(['7'])
  })

  it('Given WeekStartDay 9 When the person opens the file Then it imports and is written back as read', async () => {
    const built = await openedWith(mspdiFile({}).replace('<WeekStartDay>1<', '<WeekStartDay>9<'))
    expect(toldOf(built).map((one) => one.reason)).not.toContain(RS_109)
    expect(elementTexts(exported(built), 'WeekStartDay')).toEqual(['9'])
  })
})
