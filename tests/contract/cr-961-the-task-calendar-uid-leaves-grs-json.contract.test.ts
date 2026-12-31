// File: Task calendar omission: Verifies the MSPDI codec, merge, and legacy GRS JSON converters.

import { expect, it } from 'vitest'

import omissionsManuscript from '../../docs/spec/_source/mspdi-read-omissions.json'
import { jsonFromDocument } from '../../src/adapter/document-codec/document-codec'
import readOmissions from '../../src/adapter/document-codec/mspdi-read-omissions.json'
import { MSPDI_NAMESPACE, documentFromMspdi, mspdiFromDocument } from '../../src/adapter/document-codec/mspdi-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import { importDocument } from '../../src/use-case/import-document/import-document'
import { ALPHA_SCHEMA_VERSION, convertAlphaToBeta } from '../../tools/grs-json-converter/alpha-to-beta.mjs'
import { convertSemver1ToSemver2 } from '../../tools/grs-json-converter/semver-1-to-2.mjs'
import { childrenNamed, nodeAt, parseXml, textAt, type XmlNode } from '../unit/cr-429-mspdi-schema'

const EMPTY_DOCUMENT: Document = {
  grsJsonVersion: '2.1.0',
  scheduleData: { scheduleDataTimeZone: { utcOffset: '+00:00' } },
}
const PROJECT_CALENDAR_UID = 1
const RESOURCE_CALENDAR_UID = 2
const NO_CALENDAR_UID = -1
const MISSING_CALENDAR_UID = 99
const SUMMARY_UID = 0
const DESIGN_UID = 3
const TESTING_UID = 4
const RESOURCE_UID = 5
const EMPTY_TASK_UID = 6
const EMPTY_TASK_CALENDAR_UID = 7
const DESIGN_NAME = 'Design'
const TESTING_NAME = 'Testing'
const RESOURCE_CALENDAR_NAME = 'Resource calendar'
const OPEN_CALENDAR_NAME = 'Open document calendar'
const TASK_START = '2027-01-04T08:00:00'
const TASK_FINISH = '2027-01-04T17:00:00'
const WEEKDAY_TYPES = [2, 3, 4, 5, 6] as const
const WORK_WEEK_XML = WEEKDAY_TYPES.map((dayType) =>
  `<WeekDay><DayType>${dayType}</DayType><DayWorking>1</DayWorking>` +
  '<WorkingTimes><WorkingTime><FromTime>08:00:00</FromTime><ToTime>17:00:00</ToTime></WorkingTime></WorkingTimes></WeekDay>',
).join('')

/** @purity pure */
function calendarXml(uid: number, name: string): string {
  return `<Calendar><UID>${uid}</UID><Name>${name}</Name><IsBaseCalendar>1</IsBaseCalendar>` +
    `<BaseCalendarUID>${NO_CALENDAR_UID}</BaseCalendarUID><WeekDays>${WORK_WEEK_XML}</WeekDays></Calendar>`
}

/** @purity pure */
function taskXml(uid: number, name: string, calendarUid: number, outlineNumber: number): string {
  return `<Task><UID>${uid}</UID><ID>${outlineNumber}</ID><Name>${name}</Name><OutlineNumber>${outlineNumber}</OutlineNumber>` +
    `<OutlineLevel>1</OutlineLevel><Start>${TASK_START}</Start><Finish>${TASK_FINISH}</Finish><Milestone>0</Milestone><Summary>0</Summary>` +
    `<ConstraintType>2</ConstraintType><CalendarUID>${calendarUid}</CalendarUID><ConstraintDate>${TASK_START}</ConstraintDate></Task>`
}

/** @purity pure */
function mspdiWithDesignCalendar(designCalendarUid = RESOURCE_CALENDAR_UID): string {
  return `<Project xmlns="${MSPDI_NAMESPACE}">
  <SaveVersion>12</SaveVersion>
  <Name>Calendar exchange</Name>
  <CalendarUID>${PROJECT_CALENDAR_UID}</CalendarUID>
  <Calendars>${calendarXml(PROJECT_CALENDAR_UID, 'Project calendar')}${calendarXml(RESOURCE_CALENDAR_UID, RESOURCE_CALENDAR_NAME)}</Calendars>
  <Tasks>
    <Task><UID>${SUMMARY_UID}</UID><ID>0</ID><Name>Project summary</Name><OutlineNumber>0</OutlineNumber><OutlineLevel>0</OutlineLevel><Summary>1</Summary><CalendarUID>${RESOURCE_CALENDAR_UID}</CalendarUID></Task>
    ${taskXml(DESIGN_UID, DESIGN_NAME, designCalendarUid, 1)}
    ${taskXml(TESTING_UID, TESTING_NAME, NO_CALENDAR_UID, 2)}
    <Task><UID>${EMPTY_TASK_UID}</UID><IsNull>1</IsNull><CalendarUID>${EMPTY_TASK_CALENDAR_UID}</CalendarUID></Task>
  </Tasks>
  <Resources><Resource><UID>${RESOURCE_UID}</UID><ID>1</ID><Name>Analyst</Name><Type>1</Type><CalendarUID>${RESOURCE_CALENDAR_UID}</CalendarUID></Resource></Resources>
</Project>`
}

/** @purity pure */
function importedDocument(text: string, current: Document): Document {
  const reading = documentFromMspdi(text, current)
  if (!reading.ok) throw new Error(`MSPDI import was refused: ${JSON.stringify(reading.faults)}`)
  return reading.document
}

/** @purity pure */
function taskRowsOf(project: XmlNode): readonly XmlNode[] {
  const tasks = nodeAt(project, 'Tasks')
  return tasks === null ? [] : childrenNamed(tasks, 'Task')
}

/** @purity pure */
function writtenProjectOf(document: Document): XmlNode {
  return parseXml(mspdiFromDocument(document, TASK_FINISH).text)
}

// Spec: IMPS-878
it.each([
  { scenario: 'SCN-665', uid: DESIGN_UID, name: DESIGN_NAME, calendarUid: RESOURCE_CALENDAR_UID },
  { scenario: 'SCN-666', uid: TESTING_UID, name: TESTING_NAME, calendarUid: NO_CALENDAR_UID },
])('$scenario drops Task/CalendarUID $calendarUid from GRS JSON', ({ uid, name }) => {
  const document = importedDocument(mspdiWithDesignCalendar(), EMPTY_DOCUMENT)
  const written = JSON.parse(jsonFromDocument(document)) as Pick<Document, 'scheduleData'>
  const task = written.scheduleData.tasks?.find((row) => row.uid === uid)
  expect(task).toMatchObject({ uid, name })
  const taskJson = JSON.stringify(task)
  expect(taskJson).not.toContain('"calendarUid"')
  expect(taskJson).not.toContain('"CalendarUID"')
})

// Spec: IMPS-878, DF-3
it.each([
  { name: 'project summary', uid: SUMMARY_UID, calendarUid: RESOURCE_CALENDAR_UID },
  { name: 'IsNull task', uid: EMPTY_TASK_UID, calendarUid: EMPTY_TASK_CALENDAR_UID },
])('carries the $name with its own CalendarUID in GRS JSON and MSPDI', ({ uid, calendarUid }) => {
  const source = mspdiWithDesignCalendar()
  const document = importedDocument(source, EMPTY_DOCUMENT)
  const written = JSON.parse(jsonFromDocument(document)) as Pick<Document, 'scheduleData'>
  const uidText = String(uid)
  expect(written.scheduleData.tasks?.map((task) => task.uid)).not.toContain(uid)
  expect(written.scheduleData.passthroughTasks).toHaveLength(2)
  const carried = written.scheduleData.passthroughTasks?.filter((row) => row.mspdiElement['UID'] === uidText)
  expect(carried).toEqual([expect.objectContaining({
    mspdiElement: expect.objectContaining({ UID: uidText, CalendarUID: String(calendarUid) }),
  })])

  const original = taskRowsOf(parseXml(source)).find((row) => textAt(row, 'UID') === uidText)
  const exported = taskRowsOf(writtenProjectOf(document)).filter((row) => textAt(row, 'UID') === uidText)
  expect(exported).toHaveLength(1)
  expect(original).toBeDefined()
  expect(exported[0]?.children.map(({ name, text }) => [name, text])).toEqual(
    original?.children.map(({ name, text }) => [name, text]),
  )
})

// Spec: AT-18, AT-89
it('AT-18 / AT-89 reads, stores, and writes Project and Resource CalendarUID values', () => {
  const document = importedDocument(mspdiWithDesignCalendar(), EMPTY_DOCUMENT)
  const written = JSON.parse(jsonFromDocument(document)) as Pick<Document, 'scheduleData'>
  expect(written.scheduleData.project?.calendarUid).toBe(PROJECT_CALENDAR_UID)
  expect(written.scheduleData.resources).toMatchObject([{ uid: RESOURCE_UID, calendarUid: RESOURCE_CALENDAR_UID }])

  const project = writtenProjectOf(document)
  expect(childrenNamed(project, 'CalendarUID').map((child) => child.text)).toEqual([String(PROJECT_CALENDAR_UID)])
  const resource = nodeAt(project, 'Resources/Resource')
  if (resource === null) throw new Error('The resource row is missing')
  expect(textAt(resource, 'UID')).toBe(String(RESOURCE_UID))
  expect(childrenNamed(resource, 'CalendarUID').map((child) => child.text)).toEqual([String(RESOURCE_CALENDAR_UID)])
})

// Spec: EX-48
it('SCN-667 writes the project CalendarUID once in schema order for each document task', () => {
  const project = writtenProjectOf(importedDocument(mspdiWithDesignCalendar(), EMPTY_DOCUMENT))
  const projectCalendarUid = textAt(project, 'CalendarUID')
  expect(projectCalendarUid).toBe(String(PROJECT_CALENDAR_UID))
  const carriedUids = [String(SUMMARY_UID), String(EMPTY_TASK_UID)]
  const writtenTasks = taskRowsOf(project).filter((row) => !carriedUids.includes(textAt(row, 'UID') ?? ''))
  expect(writtenTasks.map((row) => textAt(row, 'UID'))).toEqual([String(DESIGN_UID), String(TESTING_UID)])

  const orderedNames = ['ConstraintType', 'CalendarUID', 'ConstraintDate']
  for (const task of writtenTasks) {
    expect(childrenNamed(task, 'CalendarUID').map((child) => child.text)).toEqual([projectCalendarUid])
    expect(task.children.map((child) => child.name).filter((name) => orderedNames.includes(name))).toEqual(orderedNames)
  }
})

// Spec: MG-5, IMPS-878
it('MG-5 / IMPS-878 merges without a dropped task calendar reference and renumbers the resource calendar', () => {
  const incoming = importedDocument(mspdiWithDesignCalendar(MISSING_CALENDAR_UID), EMPTY_DOCUMENT)
  const resourceCalendar = incoming.scheduleData.calendars?.find((calendar) => calendar.uid === RESOURCE_CALENDAR_UID)
  if (resourceCalendar === undefined) throw new Error('The incoming resource calendar is missing')
  const current: Document = {
    ...EMPTY_DOCUMENT,
    scheduleData: {
      ...EMPTY_DOCUMENT.scheduleData,
      calendars: [{ ...resourceCalendar, name: OPEN_CALENDAR_NAME }],
    },
  }

  const merged = importDocument({
    current,
    incoming,
    format: 'mspdi',
    choice: 'merge',
    isValidationPassed: true,
    isAnotherOpenInProgress: false,
    isUnsavedEditsDiscardConfirmed: true,
    merge: null,
    defaultSettings: {},
    importSessionId: '96100000-0000-4000-8000-000000000001',
  })
  if (!merged.ok) throw new Error(`MSPDI merge was refused: ${JSON.stringify(merged.refusal)}`)
  expect(merged.report.droppedReferences).toEqual([])

  const { calendars, resources, tasks } = merged.document.scheduleData
  expect(tasks?.map((task) => task.uid)).toEqual([DESIGN_UID, TESTING_UID])
  const taskJson = JSON.stringify(tasks)
  expect(taskJson).not.toContain('"calendarUid"')
  expect(taskJson).not.toContain('"CalendarUID"')
  expect(calendars?.find((calendar) => calendar.uid === RESOURCE_CALENDAR_UID)?.name).toBe(OPEN_CALENDAR_NAME)
  const mergedCalendar = calendars?.find((calendar) => calendar.name === RESOURCE_CALENDAR_NAME)
  if (mergedCalendar === undefined) throw new Error('The merged resource calendar is missing')
  expect(mergedCalendar.uid).not.toBe(RESOURCE_CALENDAR_UID)
  expect(resources?.find((resource) => resource.uid === RESOURCE_UID)?.calendarUid).toBe(mergedCalendar.uid)
})

const DESIGN_PLAN = { uid: DESIGN_UID, name: DESIGN_NAME, start: TASK_START, finish: TASK_FINISH } as const
const RETIRED_PASSTHROUGH = { CalendarUID: String(RESOURCE_CALENDAR_UID), '#StopCountedFrom': 'PT4H0M0S' } as const
const FUTURE_NOTE = { '#FutureNote': 'keep' } as const
const OMISSION_NOTE_PREFIX = 'DATA LOSS: The converter dropped Task'
const TASK_OMISSION_NOTES = [
  `${OMISSION_NOTE_PREFIX}.calendarUid (${DESIGN_UID})`,
  `${OMISSION_NOTE_PREFIX} MSPDI passthrough values (1 row)`,
].sort()

/** @purity non-pure */
function expectConvertedDesign(document: Record<string, unknown>): void {
  const { tasks } = document.scheduleData as { readonly tasks: readonly unknown[] }
  expect(tasks).toHaveLength(1)
  const [task] = tasks
  expect(task).toMatchObject(DESIGN_PLAN)
  expect(task).not.toHaveProperty('calendarUid')
  expect(task).toHaveProperty('grs.passthrough', FUTURE_NOTE)
}

// Spec: FR-073, JCR-32
it('SCN-668 drops the retired 1.x task values and reports the column and affected passthrough row', () => {
  const converted = convertSemver1ToSemver2({
    grsJsonVersion: '1.1.0',
    scheduleData: {
      tasks: [{
        ...DESIGN_PLAN,
        calendarUid: RESOURCE_CALENDAR_UID,
        grs: { passthrough: RETIRED_PASSTHROUGH },
      }],
    },
  }, EMPTY_DOCUMENT.grsJsonVersion)
  if (!converted.ok) throw new Error(converted.message)
  expect(converted.doc).toHaveProperty('scheduleData.tasks', [DESIGN_PLAN])
  expect(converted.notes.filter((note) => note.startsWith(OMISSION_NOTE_PREFIX)).sort()).toEqual(TASK_OMISSION_NOTES)
})

// Spec: FR-073, EX-17
it('SCN-669 keeps #FutureNote through 1.x conversion', () => {
  const converted = convertSemver1ToSemver2({
    grsJsonVersion: '1.1.0',
    scheduleData: { tasks: [{ ...DESIGN_PLAN, grs: { passthrough: FUTURE_NOTE } }] },
  }, EMPTY_DOCUMENT.grsJsonVersion)
  if (!converted.ok) throw new Error(converted.message)
  expectConvertedDesign(converted.doc)
  expect(converted.notes.filter((note) => note.startsWith(OMISSION_NOTE_PREFIX))).toEqual([])
})

const EARLY_BETA_VERSION = '2026-11-29T06:07:34Z'
const ALPHA_GROUP_ID = '96100000-0000-4000-8000-000000000002'

// Spec: FR-073
it.each([
  { fields: 'populated retired fields', calendarUid: RESOURCE_CALENDAR_UID, carry: RETIRED_PASSTHROUGH, expectedNotes: TASK_OMISSION_NOTES },
  { fields: 'a null task calendar', calendarUid: null, carry: {}, expectedNotes: [] },
])('FR-073 checks alpha task omissions and notes for $fields', ({ calendarUid, carry, expectedNotes }) => {
  const converted = convertAlphaToBeta({
    schemaVersion: ALPHA_SCHEMA_VERSION,
    schedule: {
      project: { scheduleDataTimeZone: 'UTC+00:00', calendarUid: RESOURCE_CALENDAR_UID },
      calendars: [{ uid: RESOURCE_CALENDAR_UID, isBaseCalendar: true }],
      tasks: [{ ...DESIGN_PLAN, calendarUid, carry: { ...carry, ...FUTURE_NOTE } }],
      resources: [],
      assignments: [],
      taskGroups: [{ id: ALPHA_GROUP_ID, name: 'Planning' }],
      taskGroupMembers: [{ taskUid: DESIGN_UID, taskGroupId: ALPHA_GROUP_ID }],
      taskVisuals: [],
    },
    documentSettings: {},
  }, EARLY_BETA_VERSION)
  if (!converted.ok) throw new Error(converted.message)
  expectConvertedDesign(converted.beta)
  expect(converted.notes.filter((note) => note.startsWith(OMISSION_NOTE_PREFIX)).sort()).toEqual(expectedNotes)
})

// Spec: IMPS-878
it('uses the manuscript omission paths, scopes, former columns, and retired note keys', () => {
  expect(readOmissions.omittedElements).toEqual(omissionsManuscript.omittedElements)
})
