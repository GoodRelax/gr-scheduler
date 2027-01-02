// File: cr-918-imps-764-a-zoned-date-time-from-mspdi.test: CR-918 W4a with CR-920 (IMPS-764, EX-4, SCN-174, SCN-181): an MSPDI date-time with an offset opens converted and is written without it.

import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { documentFromJson, jsonFromDocument } from '../../src/adapter/document-codec/json-codec'
import { documentFromMspdi, mspdiFromDocument } from '../../src/adapter/document-codec/mspdi-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import type { Task } from '../../src/entity/document-model/schedule/schedule'
import { withDateTimesConverted } from '../../src/framework/single-html-shell/document-open-flow'
import { readRepoFile } from '../spec-files'

const TEMPLATE_TEXT = readRepoFile(join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'), 'utf8')
const KNOWN_VERSION = String((JSON.parse(TEMPLATE_TEXT) as Record<string, unknown>)['grsJsonVersion'])
const LAST_SAVED = '2027-01-25T10:00:00'
const TEST_FILE = join(process.cwd(), 'docs', 'spec', '08-10-test.md')

// Spec: SCN-174, SCN-181
const SCENARIOS = [
  'Scenario: SCN-174 MSPDI の日時が時差を持つとき、文書のタイムゾーンの時刻に換算してインポートする（CR-918）',
  'Scenario: SCN-181 換算してインポートした日時は、時差を書かずにエクスポートする（CR-918）',
]

// Why: the PC stands in UTC+09:00 (SCN-174), and an opened MSPDI takes the PC's standard time (IMPS-745).
const JAPAN = { key: 'UTC+09:00', utcOffset: '+09:00', minutes: 540 } as const
const OFFSET_MINUTES: Readonly<Record<string, number>> = { '+09:00': 540, Z: 0, '-05:00': -300 }

// Why: the moment the text names, told in UTC+09:00, computed apart from the conversion GRS runs.
const inJapan = (wallClock: string, zone: string): string =>
  new Date(Date.parse(`${wallClock}Z`) + (JAPAN.minutes - (OFFSET_MINUTES[zone] ?? NaN)) * 60_000).toISOString().slice(0, 19)

const opened = (text: string): Document => {
  const read = documentFromJson(text, KNOWN_VERSION)
  if (!read.ok) throw new Error('premise: the template opens')
  return read.document
}

interface TaskText {
  readonly uid: number
  readonly name: string
  readonly start: string
  readonly finish: string
  readonly more?: string
}

const taskXml = (task: TaskText): string => `
    <Task>
      <UID>${task.uid}</UID>
      <ID>${task.uid}</ID>
      <Name>${task.name}</Name>
      <OutlineNumber>${task.uid}</OutlineNumber>
      <OutlineLevel>1</OutlineLevel>
      <Start>${task.start}</Start>
      <Finish>${task.finish}</Finish>${task.more ?? ''}
    </Task>`

interface FileText {
  readonly project?: string
  readonly tasks: readonly TaskText[]
  readonly calendar?: string
  readonly assignment?: string
}

const PLAIN_PROJECT = `
  <CreationDate>2027-01-01T10:00:00</CreationDate>
  <StartDate>2027-01-04T08:00:00</StartDate>
  <StatusDate>2027-01-15T17:00:00</StatusDate>`

const PLAIN_CALENDAR = `
        <WeekDays>
          <WeekDay>
            <DayType>2</DayType>
            <DayWorking>1</DayWorking>
            <WorkingTimes>
              <WorkingTime>
                <FromTime>08:00:00</FromTime>
                <ToTime>17:00:00</ToTime>
              </WorkingTime>
            </WorkingTimes>
          </WeekDay>
        </WeekDays>
        <Exceptions>
          <Exception>
            <TimePeriod>
              <FromDate>2027-01-11T00:00:00</FromDate>
              <ToDate>2027-01-11T23:59:00</ToDate>
            </TimePeriod>
            <Name>Holiday</Name>
            <Type>1</Type>
            <DayWorking>0</DayWorking>
          </Exception>
        </Exceptions>`

const fileOf = (file: FileText): string => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Project xmlns="http://schemas.microsoft.com/project">
  <Name>master.xml</Name>${file.project ?? PLAIN_PROJECT}
  <CalendarUID>1</CalendarUID>
  <MinutesPerDay>480</MinutesPerDay>
  <Calendars>
    <Calendar>
      <UID>1</UID>
      <Name>Standard</Name>
      <IsBaseCalendar>1</IsBaseCalendar>
      <BaseCalendarUID>-1</BaseCalendarUID>${file.calendar ?? PLAIN_CALENDAR}
    </Calendar>
  </Calendars>
  <Tasks>${file.tasks.map(taskXml).join('')}
  </Tasks>
  <Resources>
    <Resource>
      <UID>1</UID>
      <ID>1</ID>
      <Name>Designer</Name>
      <Type>1</Type>
    </Resource>
  </Resources>
  <Assignments>
    <Assignment>
      <UID>1</UID>
      <TaskUID>1</TaskUID>
      <ResourceUID>1</ResourceUID>${file.assignment ?? ''}
    </Assignment>
  </Assignments>
</Project>
`

// Why: the codec keeps the text as the file writes it; the opening converts it once, to the document it lands in (IMPS-764).
const imported = (text: string): Document => {
  const read = documentFromMspdi(text, opened(TEMPLATE_TEXT))
  if (!read.ok) throw new Error(`premise: the file imports, was ${read.reason}: ${JSON.stringify(read.faults)}`)
  const inZone = { ...read.document, scheduleData: { ...read.document.scheduleData, scheduleDataTimeZone: { utcOffset: JAPAN.utcOffset } } } as Document
  return withDateTimesConverted(inZone, JAPAN.key, JAPAN.minutes).document
}

const taskNamed = (document: Document, name: string): Task => {
  const found = (document.scheduleData.tasks ?? []).find((task) => task.name === name)
  if (found === undefined) throw new Error(`premise: the document holds the task ${name}`)
  return found
}

// Why: the element of one task in the written file, found by its UID so the order of the children does not matter.
const writtenTask = (xml: string, uid: number): string => {
  const found = [...xml.matchAll(/<Task>([\s\S]*?)<\/Task>/g)].map((hit) => hit[1] ?? '')
    .find((body) => body.includes(`<UID>${uid}</UID>`))
  if (found === undefined) throw new Error(`premise: the written file holds the task with UID ${uid}`)
  return found
}

const textsOf = (xml: string, name: string): readonly string[] =>
  [...xml.matchAll(new RegExp(`<${name}>([^<]*)</${name}>`, 'g'))].map((hit) => hit[1] ?? '')

const ZONES = [
  ['+09:00', '+09:00'],
  ['Z', 'Z'],
  ['-05:00', '-05:00'],
] as const

describe('CR-918 SCN-174 and SCN-181 are still the scenarios these cases are built from', () => {
  it.each(SCENARIOS)('08-10 still holds %s', (scenario) => {
    expect(readRepoFile(TEST_FILE, 'utf8')).toContain(scenario)
  })
})

const STARTS = [
  { uid: 1, name: '基本設計', start: '2027-01-04T09:00:00+09:00', converted: '2027-01-04T09:00:00' },
  { uid: 2, name: '詳細設計', start: '2027-01-11T09:00:00Z', converted: '2027-01-11T18:00:00' },
  { uid: 3, name: '試験', start: '2027-01-18T09:00:00-05:00', converted: '2027-01-18T23:00:00' },
] as const

const MASTER_XML = fileOf({
  tasks: STARTS.map((one) => ({ uid: one.uid, name: one.name, start: one.start, finish: one.start.slice(0, 10).concat('T23:30:00') })),
})

describe('SCN-174: three task starts ending in +09:00, Z and -05:00 are imported as the moment in UTC+09:00', () => {
  // Spec: IMPS-764, SCN-174
  it('imports master.xml without refusing it', () => {
    expect(documentFromMspdi(MASTER_XML, opened(TEMPLATE_TEXT)).ok).toBe(true)
  })

  // Spec: IMPS-764, SCN-174
  it.each(STARTS)('takes the start of $name as $converted', (one) => {
    const task = taskNamed(imported(MASTER_XML), one.name)
    expect(task.start).toBe(one.converted)
    expect(task.grs.passthrough?.['Start'], 'the zoned element is not carried as well').toBeUndefined()
  })
})

describe('SCN-181: the three converted starts are exported without an offset', () => {
  // Spec: IMPS-764, EX-4, SCN-181
  it.each(STARTS)('writes the Start of $name once, as $converted with no offset, when exported unedited', (one) => {
    const written = writtenTask(mspdiFromDocument(imported(MASTER_XML), LAST_SAVED).text, one.uid)
    expect(textsOf(written, 'Start')).toEqual([one.converted])
  })
})

// Why: every date-time column a task row holds (grs-document.schema.json, Task, $ref DateTime) is read the same way.
const TASK_DATE_TIMES = [
  ['finish', 'Finish', '2027-01-08T17:00:00'],
  ['actualStart', 'ActualStart', '2027-01-04T08:00:00'],
  ['actualFinish', 'ActualFinish', '2027-01-08T17:00:00'],
  ['actualStop', 'Stop', '2027-01-06T17:00:00'],
  ['plannedResume', 'Resume', '2027-01-07T08:00:00'],
  ['deadline', 'Deadline', '2027-01-15T17:00:00'],
] as const

// Spec: MR-13
// Why: Resume is read only on a started task stopped before it with working time between; noon on Monday leaves the afternoon.
const SUSPENDED_BEFORE_RESUME = '\n      <ActualStart>2027-01-04T08:00:00</ActualStart>\n      <Stop>2027-01-04T12:00:00</Stop>'

describe('IMPS-764: each date-time column of a task is converted the same way', () => {
  const cases = TASK_DATE_TIMES.flatMap(([column, element, wallClock]) =>
    ZONES.map(([label, zone]) => ({ column, element, wallClock: inJapan(wallClock, zone), label, zoned: `${wallClock}${zone}` })))

  // Spec: IMPS-764, EX-4, EX-29
  it.each(cases)('$element ending in $label is held as $wallClock and written back once without the offset (Resume: never)', (one) => {
    const isFinish = one.element === 'Finish'
    const text = fileOf({
      tasks: [{
        uid: 1,
        name: '基本設計',
        start: '2027-01-04T08:00:00',
        finish: isFinish ? one.zoned : '2027-01-09T17:00:00',
        more: (isFinish ? '' : `\n      <${one.element}>${one.zoned}</${one.element}>`) + (one.element === 'Resume' ? SUSPENDED_BEFORE_RESUME : ''),
      }],
    })
    const document = imported(text)
    const task = taskNamed(document, '基本設計')
    expect((task as unknown as Record<string, unknown>)[one.column]).toBe(one.wallClock)
    expect(task.grs.passthrough?.[one.element], 'the zoned element is not carried as well').toBeUndefined()
    const written = writtenTask(mspdiFromDocument(document, LAST_SAVED).text, 1)
    // Why: EX-29 leaves Resume out of every Task, a suspended one too, so a read Resume is never written back.
    expect(textsOf(written, one.element)).toEqual(one.element === 'Resume' ? [] : [one.wallClock])
  })
})

describe('IMPS-764: the date-time columns of the project are converted the same way', () => {
  const PROJECT_DATE_TIMES = [
    ['creationDate', 'CreationDate', '2027-01-01T10:00:00'],
    ['startDate', 'StartDate', '2027-01-04T08:00:00'],
    ['statusDate', 'StatusDate', '2027-01-15T17:00:00'],
  ] as const
  const cases = PROJECT_DATE_TIMES.flatMap(([column, element, written]) =>
    ZONES.map(([label, zone]) => ({ column, element, written, wallClock: inJapan(written, zone), label, zoned: `${written}${zone}` })))

  // Spec: IMPS-764, EX-4
  it.each(cases)('$element ending in $label is held as $wallClock and written back once without the offset', (one) => {
    const project = PLAIN_PROJECT.replace(`<${one.element}>${one.written}</${one.element}>`, `<${one.element}>${one.zoned}</${one.element}>`)
    expect(project, 'premise: the zoned value is in the file').toContain(one.zoned)
    const document = imported(fileOf({ project, tasks: [{ uid: 1, name: '基本設計', start: '2027-01-04T08:00:00', finish: '2027-01-08T17:00:00' }] }))
    const held = document.scheduleData.project as unknown as Record<string, unknown>
    expect(held[one.column]).toBe(one.wallClock)
    expect(document.scheduleData.project?.grs?.passthrough?.[one.element], 'the zoned element is not carried as well').toBeUndefined()
    const written = mspdiFromDocument(document, LAST_SAVED).text
    const head = written.slice(0, written.indexOf('<Calendars>'))
    expect(textsOf(head, one.element)).toEqual([one.wallClock])
  })
})

describe('IMPS-764: the days of a calendar exception drop the offset and keep the day', () => {
  const cases = ([['FromDate', 'fromDate', '2027-01-11T00:00:00'], ['ToDate', 'toDate', '2027-01-11T23:59:00']] as const)
    .flatMap(([element, column, wallClock]) =>
      ZONES.map(([label, zone]) => ({ element, column, wallClock, label, zoned: `${wallClock}${zone}` })))

  // Spec: IMPS-764, IMPS-758, EX-4
  it.each(cases)('$element ending in $label is held as $wallClock and written back once without the offset', (one) => {
    const calendar = PLAIN_CALENDAR.replace(`<${one.element}>${one.wallClock}</${one.element}>`, `<${one.element}>${one.zoned}</${one.element}>`)
    expect(calendar, 'premise: the zoned value is in the file').toContain(one.zoned)
    const document = imported(fileOf({ calendar, tasks: [{ uid: 1, name: '基本設計', start: '2027-01-04T08:00:00', finish: '2027-01-08T17:00:00' }] }))
    const standard = (document.scheduleData.calendars ?? []).find((one) => one.uid === 1)
    const exception = standard?.exceptions?.[0] as unknown as Record<string, unknown> | undefined
    expect(exception?.[one.column]).toBe(one.wallClock)
    expect(standard?.grs?.passthrough?.['Exceptions'], 'the exceptions are read, not carried whole').toBeUndefined()
    const written = mspdiFromDocument(document, LAST_SAVED).text
    expect(textsOf(written, one.element)).toEqual([one.wallClock])
  })
})

describe('IMPS-764: an assignment holds no date-time column, so its dated element is carried, and EX-39 writes the Task date in its place', () => {
  // Spec: IMPS-764, EX-4, EX-39, FR-021
  it('drops the zoned Start of an assignment, and writes the Start of its Task instead of it', () => {
    const zoned = '2027-01-04T08:00:00+09:00'
    const document = imported(fileOf({
      tasks: [{ uid: 1, name: '基本設計', start: '2027-01-04T08:00:00', finish: '2027-01-08T17:00:00' }],
      assignment: `\n      <Start>${zoned}</Start>`,
    }))
    const assignment = document.scheduleData.assignments?.[0]
    expect(assignment).toBeDefined()
    expect(assignment?.grs?.passthrough?.['Start']).toBeUndefined()
    const written = mspdiFromDocument(document, LAST_SAVED).text
    const assignments = written.slice(written.indexOf('<Assignments>'))
    expect(textsOf(assignments, 'Start')).toEqual(['2027-01-04T08:00:00'])
  })
})

describe('CR-918 W4a and CR-923 read a time of day and a fraction of a second', () => {
  // Spec: IMPS-764, IMPS-2117
  // Why: CR-923 (IMPS-2117, the person's answer that asked the date-time and the time-of-day columns together) replaced
  // CR-918 W4a here: a zone on a FromTime of a week day is dropped as IMPS-764 drops it from a date-time, and export writes none.
  it('drops a zone on FromTime: the week day is read with the time and the time goes back without the zone (IMPS-2117)', () => {
    const calendar = PLAIN_CALENDAR.replace('<FromTime>08:00:00</FromTime>', '<FromTime>08:00:00+09:00</FromTime>')
    const document = imported(fileOf({ calendar, tasks: [{ uid: 1, name: '基本設計', start: '2027-01-04T08:00:00', finish: '2027-01-08T17:00:00' }] }))
    const standard = (document.scheduleData.calendars ?? []).find((one) => one.uid === 1)
    expect(standard?.weekDays).toEqual([{ dayType: 2, dayWorking: true, workingTimes: [{ fromTime: '08:00:00', toTime: '17:00:00' }] }])
    expect(standard?.grs?.passthrough?.['WeekDays']).toBeUndefined()
    expect(textsOf(mspdiFromDocument(document, LAST_SAVED).text, 'FromTime')).toEqual(['08:00:00'])
  })

  // Spec: IMPS-764, IMPS-2110
  it('drops the fraction of a second of a start and converts its offset (CR-920)', () => {
    const document = imported(fileOf({ tasks: [{ uid: 1, name: '基本設計', start: '2027-01-04T09:00:00.500+05:30', finish: '2027-01-08T17:00:00' }] }))
    expect(taskNamed(document, '基本設計').start).toBe('2027-01-04T12:30:00')
  })
})

describe('IMPS-764: the GRS JSON saved after the import holds no offset', () => {
  // Spec: IMPS-764
  it.each(ZONES)('writes a task start that came ending in %s into GRS JSON converted and without the offset', (zone) => {
    const document = imported(fileOf({ tasks: [{ uid: 1, name: '基本設計', start: `2027-01-04T09:00:00${zone}`, finish: '2027-01-08T17:00:00' }] }))
    const saved = jsonFromDocument(document, { grsJsonVersion: KNOWN_VERSION })
    expect(saved).toContain(`"${inJapan('2027-01-04T09:00:00', zone)}"`)
    expect(saved).not.toContain(`"2027-01-04T09:00:00${zone}"`)
  })
})

// Why: a date-time column the schema adds to a definition the codec reads fails here until a case above reads it.
describe('IMPS-764: the cases above cover every date-time column of the definitions MSPDI is read into', () => {
  const SCHEMA = JSON.parse(readRepoFile(join(process.cwd(), 'docs', 'spec', '_source', 'grs-document.schema.json'), 'utf8')) as {
    readonly $defs: Readonly<Record<string, { readonly properties?: Readonly<Record<string, { readonly $ref?: string }>> }>>
  }
  const READ_FROM_MSPDI = ['Project', 'Task', 'PredecessorLink', 'Resource', 'Assignment', 'Calendar', 'WeekDay', 'WorkingTime', 'Exception']
  const COVERED: Readonly<Record<string, readonly string[]>> = {
    Project: ['creationDate', 'startDate', 'statusDate'],
    Task: ['start', ...TASK_DATE_TIMES.map(([column]) => column)],
    Exception: ['fromDate', 'toDate'],
  }

  // Spec: IMPS-764
  it.each(READ_FROM_MSPDI)('%s: the schema types DateTime exactly the columns the cases read', (definition) => {
    const properties = SCHEMA.$defs[definition]?.properties
    expect(properties, `premise: the schema defines ${definition}`).toBeDefined()
    const dateTimes = Object.entries(properties ?? {})
      .filter(([, node]) => node.$ref === '#/$defs/DateTime')
      .map(([column]) => column)
    expect([...dateTimes].sort()).toEqual([...(COVERED[definition] ?? [])].sort())
  })
})
