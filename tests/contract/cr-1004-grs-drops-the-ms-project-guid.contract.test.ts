// File: cr-1004-grs-drops-the-ms-project-guid.contract.test: CR-1004 cut A: no road into GRS and no road out keeps the GUID of MS Project (IMPS-2451, EX-62, SCN-1032).
import { describe, expect, it } from 'vitest'

import { installAgentApi } from '../../src/adapter/agent-api-endpoint/agent-api-endpoint'
import { documentFromEmbeddedHtml } from '../../src/adapter/document-codec/embedded-html-codec'
import { documentFromJson, jsonFromDocument } from '../../src/adapter/document-codec/json-codec'
import { documentFromMspdi, MSPDI_NAMESPACE, mspdiFromDocument } from '../../src/adapter/document-codec/mspdi-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import type { Passthrough, ScheduleData } from '../../src/entity/document-model/schedule/schedule'
import { betaOpenRefusals } from '../unit/grs-json-converter/beta-opens'
import { here, jsonBytes, replaceWith, shellStage } from './cr-610-file-flow-stage'

const LAST_SAVED = '2027-01-05T12:34:56'
const START = '2027-01-04T08:00:00'
const FINISH = '2027-01-04T17:00:00'
const OUTLINE_GUID = 'AAAAAAAA-0000-4000-8000-000000000001'
const LOOKUP_GUID = 'AAAAAAAA-0000-4000-8000-000000000002'
// Why: a made-up node part that no network card has, so a leak is found by the node alone, whatever key holds it.
const MADE_UP_NODE = '0123456789AB'

/** @purity pure */
function guidElement(serial: number, name = 'GUID'): string {
  return `<${name}>${String(serial).padStart(8, '0')}-AAAA-11F0-8000-${MADE_UP_NODE}</${name}>`
}

/** @purity pure */
function mspdiText(guidOf: (serial: number, name?: string) => string = guidElement): string {
  const dates = `<Start>${START}</Start><Finish>${FINISH}</Finish>`
  const day = '<WorkingTimes><WorkingTime><FromTime>08:00:00</FromTime><ToTime>17:00:00</ToTime></WorkingTime></WorkingTimes>'
  const weekDays = [2, 3, 4, 5, 6].map((dayType) => `<WeekDay><DayType>${dayType}</DayType><DayWorking>1</DayWorking>${day}</WeekDay>`).join('')
  return `<Project xmlns="${MSPDI_NAMESPACE}"><SaveVersion>14</SaveVersion>${guidOf(1)}<Name>Shop</Name><CalendarUID>1</CalendarUID>`
    + `<OutlineCodes><OutlineCode><Guid>${OUTLINE_GUID}</Guid><FieldID>188744096</FieldID></OutlineCode></OutlineCodes>`
    + `<ExtendedAttributes><ExtendedAttribute><FieldID>188743731</FieldID><FieldName>Text1</FieldName><CFType>7</CFType>`
    + `<Guid>${OUTLINE_GUID}</Guid><Ltuid>${LOOKUP_GUID}</Ltuid>${guidOf(14, 'SecondaryGuid')}</ExtendedAttribute></ExtendedAttributes>`
    + `<Calendars><Calendar><UID>1</UID>${guidOf(2)}<Name>Standard</Name><IsBaseCalendar>1</IsBaseCalendar><WeekDays>${weekDays}</WeekDays></Calendar>`
    + `<Calendar><UID>0</UID>${guidOf(3)}<Name>Carried</Name></Calendar></Calendars>`
    + `<Tasks><Task><UID>0</UID>${guidOf(4)}<ID>0</ID><Name>Shop</Name><OutlineNumber>0</OutlineNumber><OutlineLevel>0</OutlineLevel></Task>`
    + `<Task><UID>3</UID>${guidOf(5)}<ID>1</ID><Name>Design</Name><WBS>1</WBS><OutlineNumber>1</OutlineNumber><OutlineLevel>1</OutlineLevel>${dates}</Task>`
    + `<Task>${guidOf(6)}<Work>PT8H0M0S</Work></Task><Task>${guidOf(7)}</Task></Tasks>`
    + `<Resources><Resource><UID>0</UID>${guidOf(8)}${guidOf(15, 'ActiveDirectoryGUID')}${guidOf(16, 'AssnOwnerGuid')}</Resource><Resource><UID>6</UID>${guidOf(9)}<Name>Analyst</Name><Type>1</Type>${guidOf(17, 'ActiveDirectoryGUID')}${guidOf(18, 'AssnOwnerGuid')}</Resource></Resources>`
    + `<Assignments><Assignment><UID>11</UID>${guidOf(10)}<TaskUID>3</TaskUID><ResourceUID>6</ResourceUID>${guidOf(19, 'AssnOwnerGuid')}</Assignment>`
    + `<Assignment><UID>12</UID>${guidOf(11)}<TaskUID>3</TaskUID></Assignment>`
    + `<Assignment><UID>13</UID>${guidOf(12)}<TaskUID>3</TaskUID><ResourceUID>-65535</ResourceUID></Assignment>`
    + `<Assignment><UID>14</UID>${guidOf(13)}<TaskUID>0</TaskUID><ResourceUID>6</ResourceUID>${guidOf(20, 'AssnOwnerGuid')}</Assignment></Assignments></Project>`
}

/** @purity semi-pure-mutable */
function readingOf(text: string): Extract<ReturnType<typeof documentFromMspdi>, { readonly ok: true }> {
  const read = documentFromMspdi(text, here())
  if (!read.ok) throw new Error(JSON.stringify(read.faults))
  return read
}

/** @purity pure */
function expectNoGuid(text: string): void {
  expect(text.match(/["<](GUID|AssnOwnerGuid|ActiveDirectoryGUID|SecondaryGuid)[">]/g) ?? []).toEqual([])
  expect(text).not.toContain(MADE_UP_NODE)
}

const GUID_TEXT = `00000099-AAAA-11F0-8000-${MADE_UP_NODE}`
const GUID: Passthrough = { GUID: GUID_TEXT }
const ASSIGNMENT_GUIDS: Passthrough = { ...GUID, AssnOwnerGuid: GUID_TEXT }
const RESOURCE_GUIDS: Passthrough = { ...ASSIGNMENT_GUIDS, ActiveDirectoryGUID: GUID_TEXT }

type HeldKey = 'calendars' | 'tasks' | 'resources' | 'assignments'
type CarriedKey = 'passthroughCalendars' | 'passthroughTasks' | 'passthroughResources' | 'passthroughAssignments'

/** @purity pure */
function guidsOf(key: HeldKey | CarriedKey): Passthrough {
  if (/resources/i.test(key)) return RESOURCE_GUIDS
  return /assignments/i.test(key) ? ASSIGNMENT_GUIDS : GUID
}

// Why: GRS JSON holds the custom field definitions as one object, or as a list when the file has two or more.
/** @purity pure */
function customFieldsWithGuid(isList: boolean): Passthrough {
  const definition = { FieldID: '188743731', FieldName: 'Text1', CFType: '7', Guid: OUTLINE_GUID, Ltuid: LOOKUP_GUID }
  const withGuid = { ...definition, SecondaryGuid: GUID_TEXT }
  return { ExtendedAttributes: { ExtendedAttribute: isList ? [withGuid, definition] : withGuid } }
}

// Why: a GRS before CR-1004 saved every held row and every carried row with its GUID.
/** @purity pure */
function withGuids(document: Document): Document {
  const data = document.scheduleData
  const held = (key: HeldKey) => ({ [key]: (data[key] ?? []).map((row) => ({ ...row, grs: { ...row.grs, passthrough: { ...guidsOf(key), ...row.grs?.passthrough } } })) })
  const carried = (key: CarriedKey) => ({ [key]: [...(data[key] ?? []).map((row) => ({ ...row, mspdiElement: { ...guidsOf(key), ...row.mspdiElement } })), { mspdiElement: guidsOf(key) }] })
  return { ...document, scheduleData: {
    ...data,
    project: { ...data.project, grs: { passthrough: { ...GUID, ...data.project?.grs?.passthrough } } },
    ...held('calendars'), ...held('tasks'), ...held('resources'), ...held('assignments'),
    ...carried('passthroughCalendars'), ...carried('passthroughTasks'), ...carried('passthroughResources'), ...carried('passthroughAssignments'),
  } as ScheduleData }
}

/** @purity pure */
function guidCountOf(document: Document): number {
  return JSON.stringify(document).split('"GUID"').length - 1
}

// Spec: IMPS-2451, EX-62, FR-021, FR-057
describe('SCN-1032: the GUID of MS Project reaches neither GRS JSON nor MSPDI', () => {
  it('opens an MSPDI without the GUID of any row, saves GRS JSON without one and exports MSPDI without one', () => {
    expect(mspdiText().split('<GUID>')).toHaveLength(14)
    const { document } = readingOf(mspdiText())
    const saved = jsonFromDocument(document)
    expectNoGuid(JSON.stringify(document))
    expectNoGuid(saved)
    expect(betaOpenRefusals(JSON.parse(saved)), 'the saved file opens again').toEqual([])
    const exported = mspdiFromDocument(document, LAST_SAVED).text
    expectNoGuid(exported)
    const task = /<Task>(?:(?!<\/Task>).)*<UID>3<\/UID>.*?<\/Task>/s.exec(exported)?.[0]
    for (const kept of ['<Name>Design</Name>', `<Start>${START}</Start>`, `<Finish>${FINISH}</Finish>`]) expect(task).toContain(kept)
  })

  it('keeps every other carried element of a row that held a GUID, and keeps no row that held the GUID alone', () => {
    const { scheduleData } = readingOf(mspdiText()).document
    expect(scheduleData.tasks?.[0]?.grs.passthrough).toMatchObject({ WBS: '1' })
    expect(scheduleData.passthroughTasks?.map((row) => row.mspdiElement)).toEqual([expect.objectContaining({ UID: '0', Name: 'Shop' }), { Work: 'PT8H0M0S' }])
    expect(scheduleData.passthroughResources?.map((row) => row.mspdiElement)).toEqual([{ UID: '0' }])
    expect(scheduleData.passthroughCalendars?.map((row) => row.mspdiElement)).toEqual([{ UID: '0', Name: 'Carried' }])
    expect(scheduleData.passthroughAssignments?.map((row) => row.mspdiElement)).toEqual([{ UID: '14', TaskUID: '0', ResourceUID: '6' }])
  })

  it('reads the same document, and tells the same things, as from the same MSPDI without a GUID', () => {
    const { document, ...told } = readingOf(mspdiText())
    const { document: plain, ...plainTold } = readingOf(mspdiText(() => ''))
    const ids = plain.scheduleData.taskGroups!.map((group) => group.id)
    const [ownId] = document.scheduleData.taskGroups!.map((group) => group.id)
    expect(JSON.parse(JSON.stringify(document).replaceAll(ownId!, ids[0]!))).toEqual(JSON.parse(JSON.stringify(plain)))
    expect(told).toEqual(plainTold)
  })

  it('leaves the GUIDs of a custom field definition and an outline code as they came (BGQA195 question 5 decides)', () => {
    const exported = mspdiFromDocument(readingOf(mspdiText()).document, LAST_SAVED).text
    expect(exported.split(`<Guid>${OUTLINE_GUID}</Guid>`)).toHaveLength(3)
    expect(exported).toContain(`<Ltuid>${LOOKUP_GUID}</Ltuid>`)
  })
})

// Spec: IMPS-2451
describe('IMPS-2451: GRS drops the GUID from the GRS JSON that an earlier GRS saved', () => {
  const earlier = withGuids(readingOf(mspdiText()).document)

  it('reads the JSON without a GUID, and drops a row that held the GUID alone', () => {
    expect(guidCountOf(earlier)).toBeGreaterThanOrEqual(12)
    const read = documentFromJson(jsonFromDocument(earlier), earlier.grsJsonVersion)
    if (!read.ok) throw new Error(JSON.stringify(read.faults))
    expectNoGuid(jsonFromDocument(read.document))
    const plain = documentFromJson(jsonFromDocument(readingOf(mspdiText()).document), earlier.grsJsonVersion)
    if (!plain.ok) throw new Error(JSON.stringify(plain.faults))
    const { taskGroups: _own, tasks, ...rest } = read.document.scheduleData
    const { taskGroups: _other, tasks: plainTasks, ...plainRest } = plain.document.scheduleData
    expect(rest).toEqual(plainRest)
    expect(tasks?.map((task) => task.grs.passthrough)).toEqual(plainTasks?.map((task) => task.grs.passthrough))
  })

  it.each([false, true])('drops the SecondaryGuid alone from the custom field definitions, held as a list: %s', (isList) => {
    const base = readingOf(mspdiText()).document
    const document = { ...base, scheduleData: { ...base.scheduleData, project: { ...base.scheduleData.project, grs: { passthrough: customFieldsWithGuid(isList) } } } }
    const read = documentFromJson(jsonFromDocument(document), base.grsJsonVersion)
    if (!read.ok) throw new Error(JSON.stringify(read.faults))
    const definition = { FieldID: '188743731', FieldName: 'Text1', CFType: '7', Guid: OUTLINE_GUID, Ltuid: LOOKUP_GUID }
    expect(read.document.scheduleData.project?.grs?.passthrough).toEqual({ ExtendedAttributes: { ExtendedAttribute: isList ? [definition, definition] : definition } })
    expectNoGuid(mspdiFromDocument(document, LAST_SAVED).text)
  })

  it('leaves out an empty passthrough, an empty grs and an empty passthrough list', () => {
    const base = here()
    const document = { ...base, scheduleData: { ...base.scheduleData, project: { ...base.scheduleData.project, grs: { passthrough: GUID } }, passthroughResources: [{ mspdiElement: GUID }] } }
    const read = documentFromJson(jsonFromDocument(document), base.grsJsonVersion)
    if (!read.ok) throw new Error(JSON.stringify(read.faults))
    expect(read.document.scheduleData.project).not.toHaveProperty('grs')
    expect(read.document.scheduleData).not.toHaveProperty('passthroughResources')
  })

  it('reads the document inside an exported .html without a GUID', () => {
    const html = `<html><script type="application/json" id="grs-document">${jsonFromDocument(earlier).replaceAll('<', '\\u003c')}</script></html>`
    const read = documentFromEmbeddedHtml(html, ['grs-document'], earlier.grsJsonVersion)
    if (!read.ok) throw new Error(JSON.stringify(read))
    expectNoGuid(JSON.stringify(read.document))
  })

  it('opens the file on the page without a notification about the GUID, and the Agent API hands none out', async () => {
    const built = await shellStage()
    await replaceWith(built, built.file('earlier.json', jsonBytes(earlier)))
    expectNoGuid(JSON.stringify(built.loop.document()))
    const api = installAgentApi({ ...built.loop.agentApiSeams(), writerName: 'Agent', schemaVersion: earlier.grsJsonVersion } as never)
    const exported = api.exportJson()
    expectNoGuid(JSON.stringify(exported))
    expectNoGuid(JSON.stringify(built.last().notifications))
  })
})

// Spec: EX-62
it('EX-62: GRS writes no GUID to MSPDI although the document holds one', () => {
  const document = withGuids(readingOf(mspdiText()).document)
  const exported = mspdiFromDocument(document, LAST_SAVED).text
  expectNoGuid(exported)
  expect(exported).toBe(mspdiFromDocument(readingOf(mspdiText()).document, LAST_SAVED).text)
})
