// File: cr-964-an-assignment-to-no-resource-is-not-written-back.contract.test: CR-964: GRS drops each MSPDI assignment whose ResourceUID is -65535 at reading and never writes one (IMPS-878, EX-41, SCN-701 to SCN-705).

import { describe, expect, it } from 'vitest'

import { documentFromMspdi, MSPDI_NAMESPACE, mspdiFromDocument } from '../../src/adapter/document-codec/mspdi-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import {
  editDocument,
  NOT_STORED_ZOOM_BOUNDS,
  type DocumentCommand,
  type SettingsLimits,
} from '../../src/use-case/edit-document/edit-document'
import { elementTexts, taskElementOf } from '../unit/cr-646-stage'

const LAST_SAVED = '2027-01-05T12:34:56'
const LIMITS: SettingsLimits = {
  zoomMin: NOT_STORED_ZOOM_BOUNDS['S-97'],
  zoomMax: NOT_STORED_ZOOM_BOUNDS['S-98'],
  taskGroupLanesWidthWithoutTaskGroupPanel: 982,
}
const CURRENT: Document = {
  grsJsonVersion: '2.0.0',
  scheduleData: { scheduleDataTimeZone: { utcOffset: '+00:00' } },
}
const DESIGN_UID = 1
const TESTING_UID = 2
const SATO_UID = 6

const DAY_HOURS = '<WorkingTimes><WorkingTime><FromTime>08:00:00</FromTime><ToTime>12:00:00</ToTime></WorkingTime>'
  + '<WorkingTime><FromTime>13:00:00</FromTime><ToTime>17:00:00</ToTime></WorkingTime></WorkingTimes>'
const WEEK_DAYS = [1, 2, 3, 4, 5, 6, 7].map((dayType) => (dayType === 1 || dayType === 7
  ? `<WeekDay><DayType>${dayType}</DayType><DayWorking>0</DayWorking></WeekDay>`
  : `<WeekDay><DayType>${dayType}</DayType><DayWorking>1</DayWorking>${DAY_HOURS}</WeekDay>`)).join('')

/** @purity pure */
function taskText(uid: number, name: string): string {
  return `<Task><UID>${uid}</UID><ID>${uid}</ID><Name>${name}</Name><OutlineNumber>${uid}</OutlineNumber><OutlineLevel>1</OutlineLevel>`
    + '<Start>2027-01-04T08:00:00</Start><Finish>2027-01-15T17:00:00</Finish><Duration>PT80H0M0S</Duration>'
    + '<Milestone>0</Milestone><Summary>0</Summary><PercentComplete>50</PercentComplete>'
    + '<ActualStart>2027-01-04T08:00:00</ActualStart><Stop>2027-01-08T17:00:00</Stop></Task>'
}

/** @purity pure */
function unassignedText(uid: number, taskUid: number): string {
  return `<Assignment><UID>${uid}</UID><TaskUID>${taskUid}</TaskUID><ResourceUID>-65535</ResourceUID>`
    + '<PercentWorkComplete>50</PercentWorkComplete><Units>1</Units><Work>PT80H0M0S</Work></Assignment>'
}

const MASTER_XML = `<?xml version="1.0" encoding="UTF-8"?><Project xmlns="${MSPDI_NAMESPACE}"><SaveVersion>12</SaveVersion>`
  + `<Name>master</Name><CalendarUID>1</CalendarUID><Calendars><Calendar><UID>1</UID><Name>Standard</Name>`
  + `<IsBaseCalendar>1</IsBaseCalendar><WeekDays>${WEEK_DAYS}</WeekDays></Calendar></Calendars>`
  + `<Tasks>${taskText(DESIGN_UID, 'Design')}${taskText(TESTING_UID, 'Testing')}</Tasks>`
  + `<Resources><Resource><UID>${SATO_UID}</UID><ID>1</ID><Name>Sato</Name><Type>1</Type></Resource></Resources>`
  + `<Assignments>${unassignedText(11, DESIGN_UID)}${unassignedText(12, TESTING_UID)}</Assignments></Project>`

/** @purity pure */
function imported(xml = MASTER_XML): Document {
  const read = documentFromMspdi(xml, CURRENT)
  if (!read.ok) throw new Error(JSON.stringify(read.faults))
  return read.document
}

/** @purity pure */
function edited(document: Document, command: DocumentCommand): Document {
  const result = editDocument(document, command, LIMITS, 'fixture task group')
  if (!result.ok) throw new Error(`${command.type} was refused: ${JSON.stringify(result.refusals)}`)
  return result.document
}

/** @purity pure */
function exported(document: Document): string {
  return mspdiFromDocument(document, LAST_SAVED).text
}

/** @purity pure */
function assignmentElements(xml: string): readonly string[] {
  return xml.match(/<Assignment>[\s\S]*?<\/Assignment>/g) ?? []
}

// Spec: EX-41, SCN-701, SCN-702, SCN-703
describe('CR-964: an assignment whose ResourceUID is -65535 is not written back', () => {
  it('EX-41 the export leaves out an assignment to no resource that a GRS JSON file still carries', () => {
    const document = imported()
    const mspdiElement = { UID: '11', TaskUID: String(DESIGN_UID), ResourceUID: '-65535', PercentWorkComplete: '50', Units: '1' }
    const holding: Document = { ...document, scheduleData: { ...document.scheduleData, passthroughAssignments: [{ mspdiElement }] } }
    expect(assignmentElements(exported(holding))).toEqual([])
  })

  it('SCN-701 the export after a progress change holds no assignment, and the task holds the new percent', () => {
    const changed = edited(imported(), {
      type: 'setTaskProgressStatus',
      taskUid: DESIGN_UID,
      progressStatus: 'inProgress',
      actualStart: '2027-01-04T08:00:00',
      actualStop: '2027-01-13T17:00:00',
    })
    const xml = exported(changed)
    expect(assignmentElements(xml)).toEqual([])
    expect(elementTexts(taskElementOf(xml, DESIGN_UID), 'PercentComplete')).toEqual(['80'])
  })

  it('SCN-702 the export after a deletion holds no assignment to the deleted task', () => {
    const xml = exported(edited(imported(), { type: 'deleteTask', taskUid: DESIGN_UID }))
    expect(xml).not.toContain('<Name>Design</Name>')
    expect(xml).not.toContain(`<TaskUID>${DESIGN_UID}</TaskUID>`)
  })

  it('SCN-703 the export after an assignee is given holds the one assignment to the assignee', () => {
    const xml = exported(edited(imported(), { type: 'createAssignment', taskUid: DESIGN_UID, resourceUid: SATO_UID }))
    const written = assignmentElements(xml)
    expect(written).toHaveLength(1)
    expect(elementTexts(written[0] ?? '', 'TaskUID')).toEqual([String(DESIGN_UID)])
    expect(elementTexts(written[0] ?? '', 'ResourceUID')).toEqual([String(SATO_UID)])
  })

  it('EX-41 the export holds no assignment to a task that became a parent', () => {
    const xml = exported(edited(imported(), { type: 'editTask', taskUid: TESTING_UID, set: { parentTaskUid: DESIGN_UID } }))
    expect(elementTexts(taskElementOf(xml, DESIGN_UID), 'Summary')).toEqual(['1'])
    expect(assignmentElements(xml)).toEqual([])
  })
})

// Spec: EX-5, EX-41
describe('CR-964: an assignment to no resource does not empty the Contact of the project summary task', () => {
  it('a GRS JSON file that holds only such an assignment to the summary writes the Contact as it came', () => {
    const document = imported()
    const withSummary = (resourceUid: string): Document => ({ ...document, scheduleData: {
      ...document.scheduleData,
      passthroughTasks: [{ mspdiElement: { UID: '0', ID: '0', Name: 'master', OutlineLevel: '0', Contact: 'Office' } }],
      passthroughAssignments: [{ mspdiElement: { UID: '13', TaskUID: '0', ResourceUID: resourceUid } }],
    } })
    const contactOf = (one: Document): readonly string[] => elementTexts(taskElementOf(exported(one), 0), 'Contact')
    expect(contactOf(withSummary('-65535'))).toEqual(['Office'])
    expect(contactOf(withSummary(String(SATO_UID)))).toEqual(['Sato'])
  })
})

// Spec: IMPS-878, MR-4, SCN-704
describe('CR-964: an assignment whose ResourceUID is -65535 is dropped at reading', () => {
  it('the master.xml sample holds two such assignments, and the document holds no assignment (precondition of SCN-701 to SCN-703)', () => {
    expect(MASTER_XML.match(/<ResourceUID>-65535<\/ResourceUID>/g)).toHaveLength(2)
    const { scheduleData } = imported()
    expect(scheduleData).not.toHaveProperty('assignments')
    expect(scheduleData).not.toHaveProperty('passthroughAssignments')
  })

  it('SCN-704 the document keeps the summary assignment to Sato alone', () => {
    const summaryTask = '<Task><UID>0</UID><ID>0</ID><Name>master</Name><OutlineNumber>0</OutlineNumber><OutlineLevel>0</OutlineLevel></Task>'
    const satoOnSummary = `<Assignment><UID>14</UID><TaskUID>0</TaskUID><ResourceUID>${SATO_UID}</ResourceUID></Assignment>`
    const xml = MASTER_XML.replace('<Tasks>', `<Tasks>${summaryTask}`)
      .replace('</Assignments>', `${unassignedText(13, 0)}${satoOnSummary}</Assignments>`)
    const document = imported(xml)
    expect(document.scheduleData.passthroughAssignments).toEqual([
      { mspdiElement: { UID: '14', TaskUID: '0', ResourceUID: String(SATO_UID) } },
    ])
    expect(JSON.stringify(document)).not.toContain('-65535')
  })
})
