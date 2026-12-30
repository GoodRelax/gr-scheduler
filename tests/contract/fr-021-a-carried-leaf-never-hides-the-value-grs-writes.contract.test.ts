// File: fr-021-a-carried-leaf-never-hides-the-value-grs-writes.contract.test: FR-021 and MR-3 contract: a leaf carried from an MSPDI file never stands beside the value GRS writes under the same name.

import { describe, expect, it } from 'vitest'

import { documentFromMspdi, mspdiFromDocument } from '../../src/adapter/document-codec/document-codec'
import { PARENT_ORDERS } from '../../src/adapter/document-codec/mspdi-child-placement'
import { readXml, type XmlElement } from '../../src/adapter/document-codec/mspdi-xml'
import type { Document } from '../../src/entity/document-model/document/document'
import { editCalendar } from '../../src/use-case/edit-document/edit-calendar'
import { editDependency } from '../../src/use-case/edit-document/edit-dependency'
import { editProject } from '../../src/use-case/edit-document/edit-project'
import { editResource } from '../../src/use-case/edit-document/edit-resource'
import { editTask } from '../../src/use-case/edit-document/edit-task'
import { ERD_TEXT, asDocument, mspdiTask, mspdiText } from '../unit/cr-646-stage'

const START = '2026-04-06T08:00:00'
const FINISH = '2026-04-10T17:00:00'
const LAST_SAVED = '2026-04-30T09:00:00'
const SPAN = [{ fromTime: '09:00:00', toTime: '15:00:00' }]

const DAY = 1440

type Row = Record<string, any>

/** @purity pure */
function read(text: string): Document {
  const decoded = documentFromMspdi(text, asDocument())
  if (!decoded.ok) throw new Error(`the file was refused: ${JSON.stringify(decoded)}`)
  return decoded.document
}

/** @purity pure */
function written(document: Document): string {
  return mspdiFromDocument(document, LAST_SAVED).text
}

/** @purity pure */
function rootOf(text: string): XmlElement {
  const reading = readXml(text)
  if (!reading.ok) throw new Error(`the written file is no XML: ${JSON.stringify(reading.fault)}`)
  return reading.root
}

/** @purity pure */
function placed(element: XmlElement, path = element.name): readonly { readonly element: XmlElement; readonly path: string }[] {
  return [{ element, path }, ...element.children.flatMap((child) => placed(child, `${path}/${child.name}`))]
}

// Spec: MR-3
/** @purity pure */
function repeatedNames(text: string): readonly string[] {
  return placed(rootOf(text)).flatMap(({ element, path }) => {
    const names = element.children.map((child) => child.name)
    const repeated = names.filter((name, at) => names.indexOf(name) !== at)
    return repeated.filter((name) => PARENT_ORDERS.get(path)?.repeating.has(name) !== true).map((name) => `${path}/${name}`)
  })
}

/** @purity pure */
function textsAt(text: string, wanted: string): readonly string[] {
  return placed(rootOf(text)).filter(({ path }) => path === wanted).map(({ element }) => element.text)
}

// Section: every element GRS writes

/** @purity pure */
function filledTask(uid: number, more: Row): Row {
  const grs = { style: {}, taskGroupId: 'g', startSlopeElapsedMinutes: DAY, finishSlopeElapsedMinutes: DAY }
  return { uid, name: 'n', start: START, finish: FINISH, siblingIndex: uid, grs, ...more }
}

// Why: every column holds a value, so every element GRS writes is in the file and none is missed by the sweep.
/** @purity pure */
function filledDocument(sourceFormat: 'grs' | 'mspdi12'): { readonly scheduleData: Row } {
  const { scheduleData: held, ...rest } = asDocument() as unknown as { readonly scheduleData: Row }
  return {
    ...rest,
    scheduleData: {
      sourceFormat, highestIssuedUid: 100, scheduleDataTimeZone: held['scheduleDataTimeZone'], importedTopTaskOutlineLevel: 1,
      project: {
        uid: '1', name: 'a', title: 'a', subject: 'a', category: 'a', company: 'a', manager: 'a', author: 'a', creationDate: START,
        revision: 1, startDate: START, calendarUid: 1, defaultStartTime: '08:00:00', defaultFinishTime: '17:00:00',
        minutesPerDay: 480, minutesPerWeek: 2400, daysPerMonth: 20, weekStartDay: 1, statusDate: START,
      },
      calendars: [
        {
          uid: 1, name: 'c', isBaseCalendar: true,
          weekDays: [1, 2, 3, 4, 5, 6, 7].map((dayType) => ({ dayType, dayWorking: true, workingTimes: SPAN })),
          exceptions: [{
            name: 'x', type: 1, period: 1, dayWorking: true, workingTimes: SPAN,
            fromDate: '2026-05-01T00:00:00', toDate: '2026-05-01T23:59:00',
          }],
        },
        { uid: 2, name: 'd', isBaseCalendar: false, baseCalendarUid: 1 },
      ],
      tasks: [
        filledTask(3, {
          milestone: false, actualStart: START, actualFinish: START,
          calendarUid: 1, deadline: FINISH, hyperlink: 'h', hyperlinkAddress: 'https://example.com/', notes: 'n',
        }),
        filledTask(4, { actualStart: START, actualStop: START, predecessorLinks: [{ predecessorUid: 3, type: 1, linkLag: 480, lagFormat: 7 }] }),
      ],
      resources: [{ uid: 5, name: 'r', type: 1, isCostResource: false, calendarUid: 1 }],
      assignments: [{ uid: 6, taskUid: 3, resourceUid: 5 }],
    },
  }
}

interface Owner {
  readonly entity: string
  readonly path: string
  readonly rowOf: (scheduleData: Row) => Row
}

const OWNERS: readonly Owner[] = [
  { entity: 'Project', path: 'Project', rowOf: (data) => data['project'] },
  { entity: 'Calendar', path: 'Project/Calendars/Calendar', rowOf: (data) => data['calendars'][1] },
  { entity: 'WeekDay', path: 'Project/Calendars/Calendar/WeekDays/WeekDay', rowOf: (data) => data['calendars'][0].weekDays[0] },
  { entity: 'Exception', path: 'Project/Calendars/Calendar/Exceptions/Exception', rowOf: (data) => data['calendars'][0].exceptions[0] },
  { entity: 'Task', path: 'Project/Tasks/Task', rowOf: (data) => data['tasks'][0] },
  { entity: 'PredecessorLink', path: 'Project/Tasks/Task/PredecessorLink', rowOf: (data) => data['tasks'][1].predecessorLinks[0] },
  { entity: 'Resource', path: 'Project/Resources/Resource', rowOf: (data) => data['resources'][0] },
  { entity: 'Assignment', path: 'Project/Assignments/Assignment', rowOf: (data) => data['assignments'][0] },
]

/** @purity pure */
function namesWrittenAt(path: string, text: string): ReadonlySet<string> {
  return new Set(placed(rootOf(text)).filter((one) => one.path === path).flatMap((one) => one.element.children.map((child) => child.name)))
}

/** @purity pure */
function columnElementsOf(entity: string, path: string): readonly string[] {
  const { entities } = JSON.parse(ERD_TEXT) as { entities: { name: string; columns: { exchange?: string }[] }[] }
  const last = path.slice(path.lastIndexOf('/') + 1)
  const columns = entities.find((one) => one.name === entity)?.columns ?? []
  return columns.flatMap(({ exchange = '' }) => {
    const steps = exchange.split('/')
    const at = steps.lastIndexOf(last)
    return at < 0 ? [] : [steps[at + 1] ?? '']
  })
}

// Why: EX-29 leaves Resume out of every Task, so no row of the sweep can write it.
const NEVER_WRITTEN: ReadonlySet<string> = new Set(['Resume'])

// Spec: FR-021, MR-3, IMPS-878, EX-28, EX-29
describe.each(OWNERS)('FR-021 -- a leaf carried under $path', ({ entity, path, rowOf }) => {
  it('FR-021: the sweep covers every element table T-058 names for the row', () => {
    const names = columnElementsOf(entity, path).filter((name) => !NEVER_WRITTEN.has(name))
    expect(names.length).toBeGreaterThan(0)
    expect([...namesWrittenAt(path, written(filledDocument('mspdi12') as unknown as Document))]).toEqual(expect.arrayContaining([...names]))
  })

  it.each([
    ['an empty text', '', 'grs'], ['an empty text', '', 'mspdi12'],
    ['a text no column holds', 'unreadable', 'grs'], ['a text no column holds', 'unreadable', 'mspdi12'],
  ] as const)('MR-3: %s (%j) in a %s document never makes a second element of a name GRS writes', (_what, text, format) => {
    const names = namesWrittenAt(path, written(filledDocument(format) as unknown as Document))
    const repeated = [...names].flatMap((name) => {
      const document = filledDocument(format)
      rowOf(document.scheduleData)['grs'] = { ...rowOf(document.scheduleData)['grs'], passthrough: { [name]: text } }
      return repeatedNames(written(document as unknown as Document))
    })
    expect(repeated).toEqual([])
  })
})

// Section: a file is opened, edited, written, opened and written again

interface FileParts {
  readonly project?: string
  readonly task?: string
  readonly link?: string
  readonly weekDay?: string
  readonly exception?: string
  readonly resource?: string
}

/** @purity pure */
function file(parts: FileParts): string {
  const link = `<PredecessorLink><PredecessorUID>1</PredecessorUID><Type>1</Type>${parts.link ?? ''}</PredecessorLink>`
  const exceptions = parts.exception === undefined ? '' : `<Exceptions><Exception>${parts.exception}</Exception></Exceptions>`
  return mspdiText({
    projectLeaves: parts.project ?? '',
    tasks: mspdiTask(1, START, FINISH) + mspdiTask(2, START, FINISH, `${parts.task ?? ''}${link}`),
  })
    .replace('<WeekDay><DayType>7</DayType><DayWorking>0</DayWorking></WeekDay>', `<WeekDay><DayType>7</DayType>${parts.weekDay ?? '<DayWorking>0</DayWorking>'}</WeekDay>`)
    .replace('</WeekDays>', `</WeekDays>${exceptions}`)
    .replace('</Project>', `<Resources><Resource><UID>1</UID>${parts.resource ?? '<Name>r</Name>'}</Resource></Resources></Project>`)
}

type Edited = { readonly ok: true; readonly document: Document } | { readonly ok: false }

const TASK = 'Project/Tasks/Task'
const LINK = `${TASK}/PredecessorLink`
const WEEK_DAY = 'Project/Calendars/Calendar/WeekDays/WeekDay'
const EXCEPTION = 'Project/Calendars/Calendar/Exceptions/Exception'

const lagSet = (document: Document): Edited =>
  editDependency(document, { type: 'setDependencyLag', predecessorUid: 1, successorUid: 2, lag: { type: 'workingDays', workingDays: 2 } })
const everyDayWorks = (document: Document): Edited =>
  editCalendar(document, { type: 'replaceCalendarRules', workingDayTypes: [2, 3, 4, 5, 6, 7], workingTimes: SPAN })
const taskSet = (set: Row) => (document: Document): Edited => editTask(document, { type: 'editTask', taskUid: 2, set }, 'g')
const projectSet = (set: Row) => (document: Document): Edited => editProject(document, { type: 'editProject', set })

interface Case {
  readonly what: string
  readonly text: string
  readonly edit: (document: Document) => Edited
  readonly path: string
  readonly expected: readonly string[]
}

const EMPTY_ACTUALS = '<ActualStart/><ActualFinish/><Stop/><Resume/><ResumeValid/><PercentComplete/><ActualDuration/>'

const CASES: readonly Case[] = [
  { what: 'an empty LagFormat', text: file({ link: '<LinkLag>0</LinkLag><LagFormat/>' }), edit: lagSet, path: `${LINK}/LagFormat`, expected: ['7'] },
  { what: 'an empty LinkLag', text: file({ link: '<LinkLag/><LagFormat>7</LagFormat>' }), edit: lagSet, path: `${LINK}/LinkLag`, expected: ['9600'] },
  { what: 'LagFormat 53, which no column holds', text: file({ link: '<LinkLag>0</LinkLag><LagFormat>53</LagFormat>' }), edit: lagSet, path: `${LINK}/LagFormat`, expected: ['7'] },
  { what: 'an empty DayWorking', text: file({ weekDay: '<DayWorking/>' }), edit: everyDayWorks, path: `${WEEK_DAY}/DayWorking`, expected: ['0', '1', '1', '1', '1', '1', '1'] },
  { what: 'an empty WorkingTimes', text: file({ weekDay: '<DayWorking>0</DayWorking><WorkingTimes/>' }), edit: everyDayWorks, path: `${WEEK_DAY}/WorkingTimes/WorkingTime/FromTime`, expected: Array.from({ length: 6 }, () => '09:00:00') },
  {
    what: 'an empty WorkingTimes of an exception day',
    text: file({ exception: '<TimePeriod><FromDate>2026-05-02T00:00:00</FromDate><ToDate>2026-05-02T23:59:00</ToDate></TimePeriod><Type>1</Type><DayWorking>0</DayWorking><WorkingTimes/>' }),
    edit: (document) => editCalendar(document, {
      type: 'replaceCalendarRules',
      exceptions: (document.scheduleData.calendars?.[0]?.exceptions ?? []).map((one) => ({ ...one, dayWorking: true, workingTimes: SPAN })),
    }),
    path: `${EXCEPTION}/WorkingTimes/WorkingTime/FromTime`,
    expected: ['09:00:00'],
  },
  { what: 'empty Notes', text: file({ task: '<Notes/>' }), edit: taskSet({ notes: 'kept' }), path: `${TASK}/Notes`, expected: ['kept'] },
  { what: 'an empty HyperlinkAddress', text: file({ task: '<HyperlinkAddress/>' }), edit: taskSet({ hyperlinkAddress: 'https://example.com/' }), path: `${TASK}/HyperlinkAddress`, expected: ['https://example.com/'] },
  { what: 'an empty project Title', text: file({ project: '<Title/>' }), edit: projectSet({ title: 'kept' }), path: 'Project/Title', expected: ['kept'] },
  { what: 'an empty Revision', text: file({ project: '<Revision/>' }), edit: projectSet({ revision: 3 }), path: 'Project/Revision', expected: ['3'] },
  { what: 'an empty resource Name', text: file({ resource: '<Name/>' }), edit: (document) => editResource(document, { type: 'editResource', resourceUid: 1, set: { name: 'kept' } }), path: 'Project/Resources/Resource/Name', expected: ['kept'] },
]

// Spec: IMPS-934, MR-14
// Why: since CR-949 an empty date element is a date the document cannot use, so the task is left out; the old
// FR-021 cases of an empty Deadline and empty actuals have no task left to set a value on.
describe('IMPS-934 -- an empty date element leaves the task out', () => {
  it.each([
    ['an empty Deadline', '<Deadline/>'],
    ['empty actuals', EMPTY_ACTUALS],
    ['an empty ActualStart', '<ActualStart/>'],
  ])('%s: the task is not imported', (_what, task) => {
    const document = read(file({ task }))
    expect((document.scheduleData.tasks ?? []).map((one) => one.uid)).not.toContain(2)
  })
})

// Spec: FR-021, MR-3, EX-2
describe('FR-021 -- a value set in GRS survives the file it is written to', () => {
  it.each(CASES)('FR-021: $what gives way to the value set in GRS, which stays after the file is opened and written again', ({ text, edit, path, expected }) => {
    const edited = edit(read(text))
    if (!edited.ok) throw new Error(`premise: the edit was refused: ${JSON.stringify(edited)}`)
    const first = written(edited.document)
    expect(textsAt(first, path)).toEqual(expected)
    expect(repeatedNames(first)).toEqual([])
    const second = written(read(first))
    expect(textsAt(second, path)).toEqual(expected)
    expect(second).toBe(first)
  })

  it('FR-021: the empty elements GRS gave no value come back empty beside the one it did', () => {
    const edited = taskSet({ notes: 'kept' })(read(file({ task: '<HyperlinkAddress/><Notes/><Unknown>u</Unknown>', link: '<LagFormat/>', project: '<Title/>' })))
    if (!edited.ok) throw new Error('premise: the edit was refused')
    const first = written(edited.document)
    for (const text of [first, written(read(first))]) {
      expect(textsAt(text, `${TASK}/Notes`)).toEqual(['kept'])
      expect(textsAt(text, `${TASK}/HyperlinkAddress`)).toEqual([''])
      expect(textsAt(text, `${TASK}/Unknown`)).toEqual(['u'])
      expect(textsAt(text, `${LINK}/LagFormat`)).toEqual([''])
      expect(textsAt(text, 'Project/Title')).toEqual([''])
    }
  })

  it.each(CASES)('EX-2: $what comes back as read while nobody sets the value', ({ text }) => {
    const paths = placed(rootOf(text)).filter(({ element }) => element.children.length === 0 && element.text === '').map((one) => one.path)
    const first = written(read(text))
    for (const path of new Set(paths)) expect(textsAt(first, path).filter((one) => one === ''), path).toEqual(paths.filter((one) => one === path).map(() => ''))
    expect(repeatedNames(first)).toEqual([])
    expect(written(read(first))).toBe(first)
  })

  it('MR-2: a name the schema repeats keeps the carried element beside the one GRS writes', () => {
    const edited = taskSet({ grs: { startSlopeElapsedMinutes: DAY } })(read(file({ task: '<ExtendedAttribute/>' })))
    if (!edited.ok) throw new Error('premise: the edit was refused')
    expect(namesOfTask(written(edited.document)).filter((name) => name === 'ExtendedAttribute')).toHaveLength(2)
  })
})

/** @purity pure */
function namesOfTask(text: string): readonly string[] {
  return placed(rootOf(text)).filter((one) => one.path === TASK).flatMap((one) => one.element.children.map((child) => child.name))
}
