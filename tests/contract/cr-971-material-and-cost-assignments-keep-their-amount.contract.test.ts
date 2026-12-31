// File: cr-971-material-and-cost-assignments-keep-their-amount.contract.test: CR-971: MSPDI export writes the amount of a material or cost resource back and shares 100 % among the work resources alone (EX-14, EX-38, SCN-706, SCN-707).

import { describe, expect, it } from 'vitest'

import { documentFromMspdi, MSPDI_NAMESPACE, mspdiFromDocument } from '../../src/adapter/document-codec/mspdi-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import { editDocument, NOT_STORED_ZOOM_BOUNDS, type SettingsLimits } from '../../src/use-case/edit-document/edit-document'
import { elementTexts, taskElementOf } from '../unit/cr-646-stage'

const LAST_SAVED = '2027-01-05T12:34:56'
const LIMITS: SettingsLimits = {
  zoomMin: NOT_STORED_ZOOM_BOUNDS['S-97'],
  zoomMax: NOT_STORED_ZOOM_BOUNDS['S-98'],
  taskGroupLanesWidthWithoutTaskGroupPanel: 982,
}
const CURRENT: Document = { grsJsonVersion: '2.0.0', scheduleData: { scheduleDataTimeZone: { utcOffset: '+00:00' } } }
const TASK_UID = 1
const SATO = 6
const SUZUKI = 7
const CONCRETE = 8
const TRAVEL = 9

const DAY_HOURS = '<WorkingTimes><WorkingTime><FromTime>08:00:00</FromTime><ToTime>12:00:00</ToTime></WorkingTime>'
  + '<WorkingTime><FromTime>13:00:00</FromTime><ToTime>17:00:00</ToTime></WorkingTime></WorkingTimes>'
const WEEK_DAYS = [1, 2, 3, 4, 5, 6, 7].map((dayType) => (dayType === 1 || dayType === 7
  ? `<WeekDay><DayType>${dayType}</DayType><DayWorking>0</DayWorking></WeekDay>`
  : `<WeekDay><DayType>${dayType}</DayType><DayWorking>1</DayWorking>${DAY_HOURS}</WeekDay>`)).join('')
const RESOURCES = [
  `<Resource><UID>${SATO}</UID><ID>1</ID><Name>Sato</Name><Type>1</Type></Resource>`,
  `<Resource><UID>${SUZUKI}</UID><ID>2</ID><Name>Suzuki</Name><Type>1</Type></Resource>`,
  `<Resource><UID>${CONCRETE}</UID><ID>3</ID><Name>Concrete</Name><Type>0</Type><MaterialLabel>m3</MaterialLabel></Resource>`,
  `<Resource><UID>${TRAVEL}</UID><ID>4</ID><Name>Travel</Name><Type>1</Type><IsCostResource>1</IsCostResource></Resource>`,
].join('')

/** @purity pure */
function assignmentText(uid: number, resourceUid: number, units: string, work: string): string {
  return `<Assignment><UID>${uid}</UID><TaskUID>${TASK_UID}</TaskUID><ResourceUID>${resourceUid}</ResourceUID>`
    + `<RemainingWork>${work}</RemainingWork><Start>2027-01-04T08:00:00</Start><Finish>2027-01-08T17:00:00</Finish><Units>${units}</Units><Work>${work}</Work></Assignment>`
}

/** @purity pure */
function imported(assignments: readonly string[]): Document {
  const xml = `<?xml version="1.0" encoding="UTF-8"?><Project xmlns="${MSPDI_NAMESPACE}"><SaveVersion>12</SaveVersion>`
    + `<Name>master</Name><CalendarUID>1</CalendarUID><Calendars><Calendar><UID>1</UID><Name>Standard</Name>`
    + `<IsBaseCalendar>1</IsBaseCalendar><WeekDays>${WEEK_DAYS}</WeekDays></Calendar></Calendars>`
    + `<Tasks><Task><UID>${TASK_UID}</UID><ID>1</ID><Name>Base</Name><OutlineNumber>1</OutlineNumber><OutlineLevel>1</OutlineLevel>`
    + `<Start>2027-01-04T08:00:00</Start><Finish>2027-01-08T17:00:00</Finish><Duration>PT40H0M0S</Duration><PercentComplete>0</PercentComplete></Task></Tasks>`
    + `<Resources>${RESOURCES}</Resources><Assignments>${assignments.join('')}</Assignments></Project>`
  const read = documentFromMspdi(xml, CURRENT)
  if (!read.ok) throw new Error(JSON.stringify(read.faults))
  return read.document
}

/** @purity pure */
function writtenOf(document: Document, resourceUid: number): Readonly<Record<string, readonly string[]>> {
  const rows = mspdiFromDocument(document, LAST_SAVED).text.match(/<Assignment>[\s\S]*?<\/Assignment>/g) ?? []
  const row = rows.find((one) => one.includes(`<ResourceUID>${resourceUid}</ResourceUID>`)) ?? ''
  return Object.fromEntries(['Units', 'Work', 'ActualWork', 'RemainingWork'].map((name) => [name, elementTexts(row, name)]))
}

const CONCRETE_10 = assignmentText(11, CONCRETE, '10', 'PT10H0M0S')

// Spec: EX-14, EX-38, IMPS-878
describe('CR-971: a material or cost assignment keeps its amount', () => {
  it('SCN-706 a progress of half the duration splits the amount of the material and changes neither Units nor Work', () => {
    const document = imported([CONCRETE_10])
    expect(writtenOf(document, CONCRETE)).toEqual({ Units: ['10'], Work: ['PT10H0M0S'], ActualWork: ['PT0H0M0S'], RemainingWork: ['PT10H0M0S'] })
    const result = editDocument(document, {
      type: 'setTaskProgressStatus', taskUid: TASK_UID, progressStatus: 'inProgress',
      actualStart: '2027-01-04T08:00:00', actualStop: '2027-01-06T12:00:00',
    }, LIMITS, 'fixture task group')
    if (!result.ok) throw new Error(JSON.stringify(result.refusals))
    expect(elementTexts(taskElementOf(mspdiFromDocument(result.document, LAST_SAVED).text, TASK_UID), 'PercentComplete')).toEqual(['50'])
    expect(writtenOf(result.document, CONCRETE)).toEqual({ Units: ['10'], Work: ['PT10H0M0S'], ActualWork: ['PT5H0M0S'], RemainingWork: ['PT5H0M0S'] })
  })

  it('EX-38 a finished task uses the whole amount of the material', () => {
    const result = editDocument(imported([CONCRETE_10]), {
      type: 'setTaskProgressStatus', taskUid: TASK_UID, progressStatus: 'finished',
      actualStart: '2027-01-04T08:00:00', actualFinish: '2027-01-07T17:00:00',
    }, LIMITS, 'fixture task group')
    if (!result.ok) throw new Error(JSON.stringify(result.refusals))
    expect(writtenOf(result.document, CONCRETE)).toEqual({ Units: ['10'], Work: ['PT10H0M0S'], ActualWork: ['PT10H0M0S'], RemainingWork: ['PT0H0M0S'] })
  })

  it('SCN-707 the work resource beside a material and a cost keeps 100 % and all the hours of the task', () => {
    const document = imported([CONCRETE_10, assignmentText(12, SATO, '1', 'PT40H0M0S'), assignmentText(13, TRAVEL, '1', 'PT0H0M0S')])
    expect(writtenOf(document, SATO)).toMatchObject({ Units: ['1'], Work: ['PT40H0M0S'] })
    expect(writtenOf(document, TRAVEL)).toMatchObject({ Units: ['1'], Work: ['PT0H0M0S'] })
  })

  it('EX-14 two work resources share 100 % and the first of them takes the remainder, though a material comes first', () => {
    const third = assignmentText(14, 5, '1', 'PT40H0M0S')
    const document = imported([CONCRETE_10, assignmentText(12, SATO, '1', 'PT40H0M0S'), assignmentText(13, SUZUKI, '1', 'PT40H0M0S'), third])
    const people = [...(document.scheduleData.resources ?? []), { uid: 5, name: 'Tanaka', type: 1 as const }]
    const withThree: Document = { ...document, scheduleData: { ...document.scheduleData, resources: people } }
    expect([SATO, SUZUKI, 5].map((uid) => writtenOf(withThree, uid)['Units'])).toEqual([['0.34'], ['0.33'], ['0.33']])
  })

  it('EX-38 a material assignment without the original values holds Units 1 and no work', () => {
    const document = imported([])
    const assignments = [{ uid: 11, taskUid: TASK_UID, resourceUid: CONCRETE }]
    const assigned: Document = { ...document, scheduleData: { ...document.scheduleData, assignments } }
    expect(writtenOf(assigned, CONCRETE)).toEqual({ Units: ['1'], Work: [], ActualWork: [], RemainingWork: [] })
  })

  it('IMPS-878 the document keeps Units and Work of the material alone', () => {
    const document = imported([CONCRETE_10, assignmentText(12, SATO, '1', 'PT40H0M0S')])
    expect(document.scheduleData.assignments?.map((row) => row.grs?.passthrough)).toEqual([{ Units: '10', Work: 'PT10H0M0S' }, undefined])
  })
})
