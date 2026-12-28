// File: codex-uat-codec-stage: Shared stage for the UAT-before-beta codec regressions: JSON, MSPDI and the opening check.

import { documentFromJson, documentFromMspdi } from '../../src/adapter/document-codec/document-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import {
  blankTaskStyle, type Task, type TaskGroup,
} from '../../src/entity/document-model/schedule/schedule'
import emptyDocumentRoot from '../../src/framework/single-html-shell/empty-document.json'
import manifest from '../../src/framework/single-html-shell/startup-template-manifest.json'
import { validateImportedDocument } from '../../src/use-case/validate-imported-document/validate-imported-document'

export const VERSION = manifest.grsJsonVersion
export const GROUP_A: TaskGroup = { id: '11111111-1111-4111-8111-111111111111', name: 'A', siblingIndex: 0 }
export const GROUP_B: TaskGroup = { id: '22222222-2222-4222-8222-222222222222', name: 'B', siblingIndex: 1 }
export const BOX_ID = '33333333-3333-4333-8333-333333333333'
export const SAVED_AT = '2026-12-28T09:00:00'
export const CALM = {
  isGestureInFlight: false, isEditingInPlace: false, isQuestionAsked: false, isDeliveringNotices: false,
}
export const EMPTY_HISTORY = { done: [], undone: [] }

export function readJson(text: string): Document {
  const read = documentFromJson(text, VERSION)
  if (!read.ok) throw new Error(`GRS JSON refused: ${JSON.stringify(read)}`)
  return read.document
}

export function documentWithGroups(taskGroups: readonly TaskGroup[] = [GROUP_A]): Document {
  const document = readJson(JSON.stringify(emptyDocumentRoot))
  return { ...document, scheduleData: { ...document.scheduleData, taskGroups } }
}

export function withTask(fields: Partial<Task>, utcOffset: '+00:00' | '+09:00' = '+00:00'): Document {
  const document = documentWithGroups()
  const task: Task = {
    uid: 1, name: 'T1', siblingIndex: 0, milestone: false, percentComplete: 0,
    start: '2026-12-01T08:00:00', finish: '2026-12-01T17:00:00',
    grs: { style: blankTaskStyle(false), taskGroupId: GROUP_A.id },
    ...fields,
  }
  return {
    ...document,
    scheduleData: {
      ...document.scheduleData, scheduleDataTimeZone: { utcOffset }, highestIssuedUid: 1, tasks: [task],
    },
  }
}

export function taskOf(document: Document): Task {
  const task = document.scheduleData.tasks?.find((row) => row.uid === 1)
  if (task === undefined) throw new Error('Task 1 is missing')
  return task
}

export function checkOpen(document: Document, text: string, fileFormat: 'grsJson' | 'mspdi' = 'grsJson') {
  return validateImportedDocument({
    document, byteLength: new TextEncoder().encode(text).length, emptyRowTaskUids: [], fileFormat,
  })
}

export const WEEK_DAYS = [1, 2, 3, 4, 5, 6, 7].map((dayType) =>
  dayType === 1 || dayType === 7
    ? `<WeekDay><DayType>${dayType}</DayType><DayWorking>0</DayWorking></WeekDay>`
    : `<WeekDay><DayType>${dayType}</DayType><DayWorking>1</DayWorking><WorkingTimes>` +
      '<WorkingTime><FromTime>08:00:00</FromTime><ToTime>12:00:00</ToTime></WorkingTime>' +
      '<WorkingTime><FromTime>13:00:00</FromTime><ToTime>17:00:00</ToTime></WorkingTime>' +
      '</WorkingTimes></WeekDay>',
).join('')

export function mspdiText(start: string, finish: string, duration: string, extra: string, definitions = ''): string {
  return [
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
    '<Project xmlns="http://schemas.microsoft.com/project">',
    '<SaveVersion>14</SaveVersion><Name>Side times</Name>',
    '<StartDate>2026-04-06T08:00:00</StartDate><CalendarUID>1</CalendarUID>',
    '<MinutesPerDay>480</MinutesPerDay><WeekStartDay>1</WeekStartDay>',
    definitions,
    '<Calendars><Calendar><UID>1</UID><Name>Standard</Name><IsBaseCalendar>1</IsBaseCalendar>',
    `<BaseCalendarUID>-1</BaseCalendarUID><WeekDays>${WEEK_DAYS}</WeekDays></Calendar></Calendars>`,
    '<Tasks><Task><UID>1</UID><ID>1</ID><Name>M1</Name><OutlineNumber>1</OutlineNumber><OutlineLevel>1</OutlineLevel>',
    `<Start>${start}</Start><Finish>${finish}</Finish><Duration>${duration}</Duration>`,
    `<DurationFormat>7</DurationFormat><Milestone>0</Milestone><Summary>0</Summary>${extra}</Task></Tasks>`,
    '</Project>',
  ].join('\n')
}

export function readMspdi(text: string, current = documentWithGroups()) {
  const read = documentFromMspdi(text, current)
  if (!read.ok) throw new Error(`MSPDI refused by the codec: ${JSON.stringify(read)}`)
  return read
}
