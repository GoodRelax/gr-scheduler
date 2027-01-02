// File: dfc-667-a-stray-child-of-an-mspdi-list-is-carried.test: DFC-667: a child of an MSPDI list that is not the list's row is carried back, not dropped (DF-2, DF-3, FR-021).

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { documentFromJson, jsonFromDocument } from '../../src/adapter/document-codec/document-codec'
import {
  MSPDI_NAMESPACE,
  documentFromMspdi,
  mspdiFromDocument,
} from '../../src/adapter/document-codec/mspdi-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import { unbroken } from '../contract/spec-table'
import { validateDocument } from '../fixtures/grs-document'

const LAST_SAVED_AT = '2026-12-25T09:00:00'

const DF_2_SENTENCE = unbroken(
  '`GRS` は、`IMPS-878` で残した項目のうち解釈しない要素を、その要素の親の `grs.passthrough` に原形のまま置くこと',
)
const DF_3_SENTENCE = unbroken(
  'リストの中の、行の要素でない子（値を持たない空の要素など）は、**そのリストを束ねている `Project` の `grs.passthrough` の、リストと同じ名の鍵に付く** —— 交換相手の木では `Tasks` と `Resources` を束ねているのが `Project` である',
)
const NR_6_SENTENCE = unbroken('名前の違う子どうしの順は比べない。')

const REQUIREMENTS = unbroken(readRepoFile(join(process.cwd(), 'docs', 'spec', '01-04-requirements.md'), 'utf8'))
const DESIGN = unbroken(readRepoFile(join(process.cwd(), 'docs', 'spec', '05-07-design.md'), 'utf8'))

const TEMPLATE_TEXT = readRepoFile(
  join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'),
  'utf8',
)

function templateDocument(): Document {
  const read = documentFromJson(TEMPLATE_TEXT)
  if (!read.ok) throw new Error('the bundled template is not a GRS JSON document')
  return read.document
}

const CURRENT = templateDocument()

const WEEK_DAYS = [1, 2, 3, 4, 5, 6, 7]
  .map((dayType) => `<WeekDay><DayType>${dayType}</DayType><DayWorking>${dayType === 1 || dayType === 7 ? 0 : 1}</DayWorking></WeekDay>`)
  .join('')

const CALENDAR_XML =
  `<Calendar><UID>1</UID><Name>Standard</Name><IsBaseCalendar>1</IsBaseCalendar><BaseCalendarUID>-1</BaseCalendarUID><WeekDays>${WEEK_DAYS}</WeekDays></Calendar>`

const taskXml = (uid: number, start: string, finish: string): string =>
  `<Task><UID>${uid}</UID><ID>${uid}</ID><Name>Task ${uid}</Name><OutlineNumber>${uid}</OutlineNumber>` +
  `<OutlineLevel>1</OutlineLevel><Start>${start}</Start><Finish>${finish}</Finish><Milestone>0</Milestone><Summary>0</Summary></Task>`

const TASK_1_XML = taskXml(1, '2026-04-06T08:00:00', '2026-04-10T17:00:00')
const TASK_2_XML = taskXml(2, '2026-04-13T08:00:00', '2026-04-17T17:00:00')
const RESOURCE_XML = '<Resource><UID>1</UID><ID>1</ID><Name>Person</Name><Type>1</Type></Resource>'
const ASSIGNMENT_XML = '<Assignment><UID>8</UID><TaskUID>2</TaskUID><ResourceUID>1</ResourceUID><Units>1</Units></Assignment>'

// Why: one stray leaf and one stray element with children, in front of, between and behind the rows.
interface Strays {
  readonly calendars: string
  readonly tasksFront: string
  readonly tasksMiddle: string
  readonly resources: string
  readonly assignments: string
}

const NO_STRAYS: Strays = { calendars: '', tasksFront: '', tasksMiddle: '', resources: '', assignments: '' }

const STRAYS: Strays = {
  calendars: '<CalendarNote>kept with the calendars</CalendarNote>',
  tasksFront: '<Foo>bar</Foo>',
  tasksMiddle: '<Bundle><Part>one</Part><Part2>two</Part2></Bundle>',
  resources: '<ResourceNote>kept with the resources</ResourceNote>',
  assignments: '<AssignmentNote>kept with the assignments</AssignmentNote>',
}

function fileOf(strays: Strays): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<Project xmlns="${MSPDI_NAMESPACE}">
  <SaveVersion>12</SaveVersion>
  <Name>Stray children</Name>
  <CalendarUID>1</CalendarUID>
  <Calendars>${CALENDAR_XML}${strays.calendars}</Calendars>
  <Tasks>${strays.tasksFront}${TASK_1_XML}${strays.tasksMiddle}${TASK_2_XML}</Tasks>
  <Resources>${RESOURCE_XML}${strays.resources}</Resources>
  <Assignments>${strays.assignments}${ASSIGNMENT_XML}</Assignments>
</Project>
`
}

function accepted(text: string): { readonly document: Document; readonly notices: readonly unknown[] } {
  const read = documentFromMspdi(text, CURRENT)
  if (!read.ok) throw new Error(`expected a document, was refused: ${JSON.stringify(read.faults)}`)
  return { document: read.document, notices: read.notices }
}

const written = (document: Document): string => mspdiFromDocument(document, LAST_SAVED_AT).text

function listBody(text: string, list: string): string {
  return new RegExp(`<${list}>([\\s\\S]*?)</${list}>`).exec(text)?.[1] ?? ''
}

const squeezed = (xml: string): string => xml.replace(/>\s+</g, '><').trim()

const STRAY_TEXTS = Object.values(STRAYS)

// Why: the XSD NR-4 needs is outside git, so strays are taken out and the rest compared byte for byte (NR-6:
// the order of differently named children is open, so each stray is looked for inside its own list).
function withoutStrays(xml: string): string {
  return STRAY_TEXTS.reduce((text, stray) => text.replace(stray, ''), squeezed(xml))
}

describe('DFC-667 -- the sentences this file rests on are in the specification', () => {
  it.each([
    ['DF-2', DF_2_SENTENCE, REQUIREMENTS],
    ['DF-3', DF_3_SENTENCE, REQUIREMENTS],
    ['NR-6', NR_6_SENTENCE, DESIGN],
  ])('%s', (_row, sentence, text) => {
    expect(text).toContain(sentence)
  })
})

// Spec: DF-2, DF-3, FR-021, IMPS-878, NR-6
describe('DFC-667 -- a child of a list that is not its row survives an untouched round trip', () => {
  const source = fileOf(STRAYS)
  const { document } = accepted(source)
  const back = written(document)

  it('Given a file whose four lists hold stray children, When it is imported and exported untouched, Then the export is the export of the file without them, plus the strays', () => {
    expect(withoutStrays(back)).toBe(squeezed(written(accepted(fileOf(NO_STRAYS)).document)))
  })

  it.each([
    ['Calendars', [STRAYS.calendars]],
    ['Tasks', [STRAYS.tasksFront, STRAYS.tasksMiddle]],
    ['Resources', [STRAYS.resources]],
    ['Assignments', [STRAYS.assignments]],
  ])('Then each stray child of <%s> is written back inside the same list, unchanged', (list, strays) => {
    const body = squeezed(listBody(back, list))
    for (const stray of strays) expect(body).toContain(stray)
  })

  it('Then the rows themselves still become rows, and the strays stay out of the row lists', () => {
    expect(document.scheduleData.tasks?.map((task) => task.uid)).toEqual([1, 2])
    expect(document.scheduleData.resources?.map((resource) => resource.uid)).toEqual([1])
    expect(document.scheduleData.assignments?.map((assignment) => assignment.uid)).toEqual([8])
    expect(document.scheduleData.calendars?.map((calendar) => calendar.uid)).toEqual([1])
    expect(document.scheduleData.passthroughTasks).toBeUndefined()
  })

  it('Then the strays are held by the project, the element that holds the lists (DF-3)', () => {
    const held = document.scheduleData.project?.grs?.passthrough ?? {}
    expect(held['Tasks']).toEqual({ Foo: 'bar', Bundle: { Part: 'one', Part2: 'two' } })
    expect(held['Calendars']).toEqual({ CalendarNote: 'kept with the calendars' })
    expect(held['Resources']).toEqual({ ResourceNote: 'kept with the resources' })
    expect(held['Assignments']).toEqual({ AssignmentNote: 'kept with the assignments' })
  })

  it('Then each list is written once', () => {
    for (const list of ['Calendars', 'Tasks', 'Resources', 'Assignments']) {
      expect(back.match(new RegExp(`<${list}>`, 'g'))?.length).toBe(1)
    }
  })

  it('Then carrying the strays raises no notice the same file without them does not raise (no notice row is named for it)', () => {
    expect(accepted(source).notices).toEqual(accepted(fileOf(NO_STRAYS)).notices)
  })
})

// Spec: DF-2, FR-021
describe('DFC-667 -- the carried strays survive a save to GRS JSON and back', () => {
  const source = fileOf(STRAYS)
  const json = jsonFromDocument(accepted(source).document)

  it('Given the imported document, When it is saved as GRS JSON, Then the JSON meets the GRS JSON schema', () => {
    expect(validateDocument(JSON.parse(json)).errors).toEqual([])
  })

  it('When the GRS JSON is opened and exported to MSPDI, Then the export is the same as the export made before the save', () => {
    const reopened = documentFromJson(json)
    if (!reopened.ok) throw new Error('the saved GRS JSON did not open')
    expect(written(reopened.document)).toBe(written(accepted(source).document))
  })
})

// Spec: DF-2, FR-021
describe('DFC-667 -- a list that holds only strays is still written', () => {
  it('Given <Resources> with no Resource but one stray child, When it is imported and exported, Then <Resources> comes back with the stray', () => {
    const source = fileOf(STRAYS).replace(RESOURCE_XML, '').replace(ASSIGNMENT_XML, '').replace(STRAYS.assignments, '')
      .replace('<Assignments></Assignments>', '')
    const back = written(accepted(source).document)
    expect(squeezed(listBody(back, 'Resources'))).toBe(STRAYS.resources)
    expect(back.match(/<Assignments>/g)).toBeNull()
  })
})

function fileWithTasks(tasks: string): string {
  return fileOf(NO_STRAYS).replace(/<Tasks>[\s\S]*?<\/Tasks>/, `<Tasks>${tasks}</Tasks>`)
}

// Spec: DF-2, NR-6
describe('DFC-667 -- strays of one name keep their order', () => {
  it('Given two stray elements of one name around a task, When the file is imported and exported, Then both come back in their order', () => {
    const first = '<Bundle><Part>first</Part></Bundle>'
    const second = '<Bundle><Part>second</Part></Bundle>'
    const back = squeezed(listBody(written(accepted(fileWithTasks(`${first}${TASK_1_XML}${second}${TASK_2_XML}`)).document), 'Tasks'))
    expect(back).toContain(`${first}${second}`)
  })
})

// Spec: MR-3, RS-60
describe('DFC-667 -- two stray leaves of one name follow MR-3', () => {
  it('Given two stray leaves of one name, When the file is imported, Then the first is carried back, the second is dropped, and the drop is counted', () => {
    const read = documentFromMspdi(fileWithTasks(`<Foo>first</Foo>${TASK_1_XML}<Foo>second</Foo>${TASK_2_XML}`), CURRENT)
    if (!read.ok) throw new Error('the file was refused')
    expect(read.duplicateLeaves).toBe(1)
    const back = squeezed(listBody(written(read.document), 'Tasks'))
    expect(back).toContain('<Foo>first</Foo>')
    expect(back).not.toContain('second')
  })
})

// Spec: DF-2, FR-021
describe('DFC-667 -- strays stay when tasks are added or removed', () => {
  const { document } = accepted(fileOf(STRAYS))
  const withTasks = (tasks: Document['scheduleData']['tasks']): Document => {
    const { tasks: _read, ...rest } = document.scheduleData
    return { ...document, scheduleData: tasks === undefined ? rest : { ...rest, tasks } }
  }
  const taskOne = document.scheduleData.tasks?.[0]
  if (taskOne === undefined) throw new Error('the file read no task')

  it.each([
    ['a task is removed', withTasks(document.scheduleData.tasks?.slice(1)), 1],
    ['a task is added', withTasks([...document.scheduleData.tasks ?? [], { ...taskOne, uid: 3, name: 'Task 3' }]), 3],
    ['every task is removed', withTasks(undefined), 0],
  ])('When %s and the document is exported, Then the strays are still inside the one <Tasks>', (_change, changed, rows) => {
    const back = written(changed)
    expect(back.match(/<Tasks>/g)?.length).toBe(1)
    const body = squeezed(listBody(back, 'Tasks'))
    expect(body).toContain(STRAYS.tasksFront)
    expect(body).toContain(STRAYS.tasksMiddle)
    expect(body.match(/<Task>/g)?.length ?? 0).toBe(rows)
  })
})

// Spec: DF-2, FR-021, IMPS-758, IMPS-759
describe('DFC-667 -- strays under the lists of a calendar are carried back', () => {
  const HOURS = '<WorkingTime><FromTime>08:00:00</FromTime><ToTime>17:00:00</ToTime></WorkingTime>'
  const workingDay = (dayType: number, times: string): string =>
    `<WeekDay><DayType>${dayType}</DayType><DayWorking>1</DayWorking><WorkingTimes>${times}</WorkingTimes></WeekDay>`
  const EXCEPTION_XML =
    '<Exception><EnteredByOccurrences>0</EnteredByOccurrences><TimePeriod><FromDate>2026-04-29T00:00:00</FromDate>' +
    '<ToDate>2026-04-29T23:59:00</ToDate></TimePeriod><Occurrences>1</Occurrences><Name>Holiday</Name><Type>1</Type>' +
    '<DayWorking>0</DayWorking></Exception>'

  it.each([
    ['WeekDays', '<WeekNote>w</WeekNote>', (stray: string) => `<WeekDays>${workingDay(2, HOURS)}${stray}</WeekDays>`],
    ['Exceptions', '<ExceptionNote>e</ExceptionNote>', (stray: string) => `<WeekDays>${WEEK_DAYS}</WeekDays><Exceptions>${EXCEPTION_XML}${stray}</Exceptions>`],
    ['WorkingTimes', '<TimeNote>t</TimeNote>', (stray: string) => `<WeekDays>${workingDay(2, `${HOURS}${stray}`)}</WeekDays>`],
  ])('Given a stray child of <%s>, When the file is imported and exported, Then it comes back inside the same list', (list, stray, lists) => {
    const calendar = CALENDAR_XML.replace(`<WeekDays>${WEEK_DAYS}</WeekDays>`, lists(stray))
    const source = fileOf(NO_STRAYS).replace(CALENDAR_XML, calendar)
    const back = written(accepted(source).document)
    expect(squeezed(listBody(back, list))).toContain(stray)
    expect(written(accepted(back).document)).toBe(back)
  })
})
