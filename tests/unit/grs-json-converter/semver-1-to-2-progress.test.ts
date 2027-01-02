// File: semver-1-to-2-progress.test: step JCS-3 of the GRS JSON Version Converter fills and renames the progress of a 1.x task (CR-955: JCR-36 to JCR-41, SCN-460 to SCN-477, SCN-484 to SCN-487, SCN-532), and the beta GRS opens every result.

import { describe, expect, it } from 'vitest'

import { documentFromJson } from '../../../src/adapter/document-codec/json-codec'
import type { Document } from '../../../src/entity/document-model/document/document'
import { convertedDateTimeOf, textOfInstant } from '../../../src/entity/document-model/schedule/calendar-day'
import { progressStatus, type ScheduleData, type Task } from '../../../src/entity/document-model/schedule/schedule'
import {
  NoWorkingDayReached,
  actualMinutesOf,
  instantAfterWorkingMinutes,
  instantOnSide,
  workingCalendarOf,
} from '../../../src/entity/document-model/schedule/working-calendar'
import { withDateTimesConverted } from '../../../src/framework/single-html-shell/document-open-flow'
import { actualToPlannedDurationPercent } from '../../../src/use-case/edit-document/edit-document'
import { convertSemver1ToSemver2 } from '../../../tools/grs-json-converter/semver-1-to-2.mjs'
import { SCHEMA_TEXT, documentObject, taskRow } from '../cr-646-stage'
import { afterJcs4, betaOpenRefusals, reopenRefusals } from './beta-opens'

type Obj = Record<string, any>

const UID = 7
const PLAN = { start: '2026-12-14T08:00:00', finish: '2026-12-18T17:00:00' }
const OLD_KEYS = ['actualStart', 'stop', 'resume', 'resumeValid', 'actualFinish', 'percentComplete']
const NEW_KEYS = ['actualStart', 'actualStop', 'isSuspended', 'plannedResume', 'actualFinish']

// Why: the owner approved these sentences word for word (JDG-5046).
const NOTE = {
  N1: 'A task had progress but no Actual Start. The converter set the Actual Start to the Planned Start. For a milestone without a duration, or if the Planned Start was later than the Actual Finish (or than the Actual Stop, if the task had no Actual Finish), the converter set the Actual Start to the Actual Finish or the Actual Stop',
  N2: 'A started task had no Actual Stop. The converter calculated the Actual Stop from the % Complete. If the % Complete was missing or 0, or if the converter could not calculate the Actual Stop from the % Complete, the converter set the Actual Stop to the Actual Start',
  N3: 'DATA LOSS: A task had a % Complete but no actual dates, and the converter could not calculate dates from the % Complete, because the task is a milestone without a duration or the % Complete is over 100. The converter removed the % Complete and kept the task as not started',
  N4: 'DATA LOSS: The converter removed the Resume Date of a task, because only a suspended task with a confirmed Resume Date can have a Planned Resume',
  N5: 'DATA LOSS: The converter removed the Actual Stop of a finished task, because a finished task has only an Actual Start and an Actual Finish',
  N6: 'DATA LOSS: The converter removed the % Complete of a started task, because the % Complete was different from the Actual to Planned Duration. GRS calculates the Actual to Planned Duration from the dates of the task',
} as const
type NoteId = keyof typeof NOTE

const time = (fromTime: string, toTime: string): Obj => ({ fromTime, toTime })
const OFFICE = [time('08:00:00', '12:00:00'), time('13:00:00', '17:00:00')]
const week = (working: readonly number[], times: readonly Obj[] = OFFICE): Obj[] =>
  [1, 2, 3, 4, 5, 6, 7].map((dayType) => (working.includes(dayType) ? { dayType, dayWorking: true, workingTimes: times } : { dayType, dayWorking: false }))
const WEEKDAYS = [2, 3, 4, 5, 6]
const calendarOf = (part: Obj = {}): Obj => ({ uid: 1, name: 'Standard', isBaseCalendar: true, weekDays: week(WEEKDAYS), ...part })

const oldDocument = (tasks: readonly Obj[], calendars: readonly Obj[] | undefined = [calendarOf()], project: Obj = {}): Obj => {
  const document = documentObject({ tasks: tasks.map((one) => taskRow(one['uid'] ?? UID, { ...PLAN, ...one })), project })
  if (calendars.length > 0) document['scheduleData'].calendars = calendars
  else delete document['scheduleData'].calendars
  return { ...document, grsJsonVersion: '1.1.0' }
}

// Why: documentObject copies the whole startup template; one stage serves every shape of a long loop.
const onStage = (stage: Obj, part: Obj): Obj => {
  const { tasks, ...scheduleData } = stage['scheduleData']
  return { ...stage, scheduleData: { ...scheduleData, tasks: [{ ...tasks[0], ...part }] } }
}

const converted = (document: Obj): { doc: Obj; notes: string[] } => {
  const result = convertSemver1ToSemver2(document, '2.0.0')
  if (!result.ok) throw new Error(`JCS-3 refuses: ${result.message}`)
  return { doc: result.doc as Obj, notes: result.notes }
}
const notesOf = (ids: readonly NoteId[], where = String(UID)): string[] => ids.map((id) => `${NOTE[id]} (${where})`)
const progressOf = (task: Obj): Obj => Object.fromEntries(Object.entries(task).filter(([key]) => NEW_KEYS.includes(key) || OLD_KEYS.includes(key)))

const opened = (doc: Obj): { status: string; percent: number } => {
  expect(betaOpenRefusals(afterJcs4(doc))).toEqual([])
  const read = documentFromJson(JSON.stringify(afterJcs4(doc)), '2.0.0')
  if (!read.ok) throw new Error('unreadable')
  const task = (read.document.scheduleData.tasks ?? []).find((one: Task) => one.uid === UID) as Task
  return { status: progressStatus(task), percent: actualToPlannedDurationPercent(workingCalendarOf(read.document.scheduleData), task) }
}

interface Scenario {
  readonly name: string
  readonly task: Obj
  readonly project?: Obj
  readonly progress: Obj
  readonly notes: readonly NoteId[]
  readonly status: string
  readonly percent?: number
}

const SCENARIOS: readonly Scenario[] = [
  { name: 'SCN-460: an Actual Start alone', task: { actualStart: '2026-12-14T08:00:00' },
    progress: { actualStart: '2026-12-14T08:00:00', actualStop: '2026-12-14T08:00:00' }, notes: ['N2'], status: 'inProgress', percent: 0 },
  { name: 'SCN-461: an Actual Start and 40 %', task: { actualStart: '2026-12-14T08:00:00', percentComplete: 40 },
    progress: { actualStart: '2026-12-14T08:00:00', actualStop: '2026-12-15T17:00:00' }, notes: ['N2'], status: 'inProgress', percent: 40 },
  { name: 'SCN-462: 10 % alone', task: { percentComplete: 10 },
    progress: { actualStart: '2026-12-14T08:00:00', actualStop: '2026-12-14T12:00:00' }, notes: ['N1', 'N2'], status: 'inProgress', percent: 10 },
  { name: 'SCN-463: a milestone with 100 % alone', task: { milestone: true, finish: PLAN.start, percentComplete: 100 },
    progress: {}, notes: ['N3'], status: 'notStarted' },
  { name: 'SCN-464: an Actual Finish alone', task: { actualFinish: '2026-12-17T17:00:00' },
    progress: { actualStart: '2026-12-14T08:00:00', actualFinish: '2026-12-17T17:00:00' }, notes: ['N1'], status: 'finished', percent: 80 },
  { name: 'SCN-465: a stop alone', task: { stop: '2026-12-16T17:00:00' },
    progress: { actualStart: '2026-12-14T08:00:00', actualStop: '2026-12-16T17:00:00' }, notes: ['N1'], status: 'inProgress', percent: 60 },
  { name: 'SCN-466: a Planned Start after the Actual Finish', task: { start: '2026-12-21T08:00:00', finish: '2026-12-25T17:00:00', actualFinish: '2026-12-16T17:00:00' },
    progress: { actualStart: '2026-12-16T17:00:00', actualFinish: '2026-12-16T17:00:00' }, notes: ['N1'], status: 'finished', percent: 0 },
  { name: 'JCA-8: a Planned Start after the stop', task: { start: '2026-12-21T08:00:00', finish: '2026-12-25T17:00:00', stop: '2026-12-16T17:00:00' },
    progress: { actualStart: '2026-12-16T17:00:00', actualStop: '2026-12-16T17:00:00' }, notes: ['N1'], status: 'inProgress', percent: 0 },
  { name: 'SCN-467: a suspension with its resume date', task: { actualStart: '2026-12-14T08:00:00', stop: '2026-12-15T17:00:00', resume: '2026-12-17T08:00:00', resumeValid: true },
    progress: { actualStart: '2026-12-14T08:00:00', actualStop: '2026-12-15T17:00:00', isSuspended: true, plannedResume: '2026-12-17T08:00:00' }, notes: [], status: 'suspendedWithResumeDate' },
  { name: 'SCN-468: a resume date left on a suspension without one', task: { actualStart: '2026-12-14T08:00:00', stop: '2026-12-15T17:00:00', resume: '2026-12-17T08:00:00', resumeValid: false },
    progress: { actualStart: '2026-12-14T08:00:00', actualStop: '2026-12-15T17:00:00', isSuspended: true }, notes: ['N4'], status: 'suspendedWithoutResumeDate' },
  { name: 'SCN-469: the marks of a suspension on a finished task', task: { actualStart: '2026-12-14T08:00:00', stop: '2026-12-15T17:00:00', resume: '2026-12-16T08:00:00', resumeValid: false, actualFinish: '2026-12-18T17:00:00' },
    progress: { actualStart: '2026-12-14T08:00:00', actualFinish: '2026-12-18T17:00:00' }, notes: ['N4', 'N5'], status: 'finished' },
  { name: 'SCN-471: complete dates', task: { actualStart: '2026-12-14T08:00:00', stop: '2026-12-16T17:00:00', percentComplete: 60 },
    progress: { actualStart: '2026-12-14T08:00:00', actualStop: '2026-12-16T17:00:00' }, notes: [], status: 'inProgress', percent: 60 },
  { name: 'SCN-471: no progress', task: {}, progress: {}, notes: [], status: 'notStarted' },
  { name: 'SCN-472: a started, unfinished milestone', task: { milestone: true, finish: PLAN.start, actualStart: '2026-12-15T08:00:00' },
    progress: { actualStart: '2026-12-15T08:00:00', actualStop: '2026-12-15T08:00:00' }, notes: ['N2'], status: 'inProgress' },
  { name: 'SCN-473: an Actual Finish before the Actual Start', task: { actualStart: '2026-12-16T08:00:00', actualFinish: '2026-12-15T17:00:00' },
    progress: { actualStart: '2026-12-16T08:00:00', actualFinish: '2026-12-15T17:00:00' }, notes: [], status: 'finished' },
  { name: 'SCN-474: an Actual Start and 0 %', task: { actualStart: '2026-12-03T08:00:00', percentComplete: 0 },
    progress: { actualStart: '2026-12-03T08:00:00', actualStop: '2026-12-03T08:00:00' }, notes: ['N2'], status: 'inProgress' },
  { name: 'SCN-475: 100 % alone', task: { percentComplete: 100 },
    progress: { actualStart: '2026-12-14T08:00:00', actualStop: '2026-12-18T17:00:00' }, notes: ['N1', 'N2'], status: 'inProgress', percent: 100 },
  { name: 'SCN-476: 120 % alone', task: { percentComplete: 120 }, progress: {}, notes: ['N3'], status: 'notStarted' },
  { name: 'SCN-477: an Actual Start alone at 00:00', task: { start: '2026-12-14T00:00:00', finish: '2026-12-19T00:00:00', actualStart: '2026-12-14T00:00:00' },
    project: { defaultStartTime: '00:00:00', defaultFinishTime: '00:00:00' },
    progress: { actualStart: '2026-12-14T00:00:00', actualStop: '2026-12-14T00:00:00' }, notes: ['N2'], status: 'inProgress' },
  { name: 'JCA-4: an Actual Start and 120 %', task: { actualStart: '2026-12-14T08:00:00', percentComplete: 120 },
    progress: { actualStart: '2026-12-14T08:00:00', actualStop: '2026-12-14T08:00:00' }, notes: ['N2', 'N6'], status: 'inProgress', percent: 0 },
  { name: 'JCA-10: 0 % alone', task: { percentComplete: 0 }, progress: {}, notes: [], status: 'notStarted' },
  { name: 'JCA-5: an Actual Finish at the Planned Start', task: { start: '2026-12-14T08:00', actualFinish: '2026-12-14T08:00:00' },
    progress: { actualStart: '2026-12-14T08:00', actualFinish: '2026-12-14T08:00:00' }, notes: ['N1'], status: 'finished', percent: 0 },
  { name: 'JCA-1: a finished task whose stop is its Actual Finish', task: { actualStart: '2026-12-14T08:00:00', stop: '2026-12-18T17:00:00', actualFinish: '2026-12-18T17:00:00', percentComplete: 100 },
    progress: { actualStart: '2026-12-14T08:00:00', actualFinish: '2026-12-18T17:00:00' }, notes: [], status: 'finished', percent: 100 },
  { name: 'JCR-36: a suspension without a resume date', task: { actualStart: '2026-12-14T08:00:00', stop: '2026-12-15T17:00:00', resumeValid: false },
    progress: { actualStart: '2026-12-14T08:00:00', actualStop: '2026-12-15T17:00:00', isSuspended: true }, notes: [], status: 'suspendedWithoutResumeDate' },
  { name: 'SCN-484: 40 % alone on a milestone with a duration', task: { milestone: true, percentComplete: 40 },
    progress: { actualStart: '2026-12-14T08:00:00', actualStop: '2026-12-15T17:00:00' }, notes: ['N1', 'N2', 'N6'], status: 'inProgress', percent: 0 },
  { name: 'SCN-484: an Actual Finish alone on a milestone with a duration', task: { milestone: true, actualFinish: '2026-12-17T17:00:00' },
    progress: { actualStart: '2026-12-14T08:00:00', actualFinish: '2026-12-17T17:00:00' }, notes: ['N1'], status: 'finished' },
  { name: 'SCN-485: an Actual Start without a time alone', task: { actualStart: '2026-12-14' },
    progress: { actualStart: '2026-12-14', actualStop: '2026-12-14T08:00:00' }, notes: ['N2'], status: 'inProgress', percent: 0 },
  { name: 'SCN-486: a plan without times and an Actual Finish alone', task: { start: '2026-12-14', finish: '2026-12-18', actualFinish: '2026-12-17T17:00:00' },
    progress: { actualStart: '2026-12-14', actualFinish: '2026-12-17T17:00:00' }, notes: ['N1'], status: 'finished', percent: 80 },
  { name: 'SCN-486: a plan without times and 40 % alone', task: { start: '2026-12-14', finish: '2026-12-18', percentComplete: 40 },
    progress: { actualStart: '2026-12-14', actualStop: '2026-12-15T17:00:00' }, notes: ['N1', 'N2'], status: 'inProgress', percent: 40 },
  { name: 'SCN-486: a plan without times after an Actual Finish without a time', task: { start: '2026-12-14', finish: '2026-12-18', actualFinish: '2026-12-11' },
    progress: { actualStart: '2026-12-11T17:00:00', actualFinish: '2026-12-11' }, notes: ['N1'], status: 'finished', percent: 0 },
  { name: 'JCA-8: a stop without a time before the Planned Start', task: { stop: '2026-12-11' },
    progress: { actualStart: '2026-12-11T17:00:00', actualStop: '2026-12-11' }, notes: ['N1'], status: 'inProgress', percent: 0 },
  { name: 'JCR-41: a milestone of one day starts at the end of its day', task: { milestone: true, start: '2026-12-14', finish: '2026-12-14', actualStart: '2026-12-14' },
    progress: { actualStart: '2026-12-14', actualStop: '2026-12-14T17:00:00' }, notes: ['N2'], status: 'inProgress' },
  { name: 'JCR-41: a milestone of several days without times has a duration', task: { milestone: true, start: '2026-12-14', finish: '2026-12-18', actualFinish: '2026-12-17' },
    progress: { actualStart: '2026-12-14', actualFinish: '2026-12-17' }, notes: ['N1'], status: 'finished' },
  { name: 'JCR-41: a milestone that ends in the evening of its start has a duration', task: { milestone: true, start: '2026-12-14T09:00:00', finish: '2026-12-14', actualFinish: '2026-12-15T17:00:00' },
    progress: { actualStart: '2026-12-14T09:00:00', actualFinish: '2026-12-15T17:00:00' }, notes: ['N1'], status: 'finished' },
  { name: 'JCR-41: an Actual Finish without a time on the day of the Planned Start', task: { start: '2026-12-14T09:00:00', actualFinish: '2026-12-14' },
    progress: { actualStart: '2026-12-14T09:00:00', actualFinish: '2026-12-14' }, notes: ['N1'], status: 'finished' },
  { name: 'JCR-41: an Actual Start without a time on a Saturday', task: { actualStart: '2026-12-19' },
    progress: { actualStart: '2026-12-19', actualStop: '2026-12-19T08:00:00' }, notes: ['N2'], status: 'inProgress', percent: 0 },
  { name: 'JCR-40: 100 % on a finished task of no length', task: { finish: PLAN.start, actualStart: PLAN.start, actualFinish: '2026-12-15T17:00:00', percentComplete: 100 },
    progress: { actualStart: PLAN.start, actualFinish: '2026-12-15T17:00:00' }, notes: [], status: 'finished', percent: 100 },
  { name: 'SCN-487: a percentage other than the dates give', task: { actualStart: '2026-12-14T08:00:00', stop: '2026-12-16T17:00:00', percentComplete: 40 },
    progress: { actualStart: '2026-12-14T08:00:00', actualStop: '2026-12-16T17:00:00' }, notes: ['N6'], status: 'inProgress', percent: 60 },
  { name: 'SCN-487: the percentage the dates give', task: { actualStart: '2026-12-14T08:00:00', stop: '2026-12-16T17:00:00', percentComplete: 60 },
    progress: { actualStart: '2026-12-14T08:00:00', actualStop: '2026-12-16T17:00:00' }, notes: [], status: 'inProgress', percent: 60 },
  { name: 'SCN-487: an Actual Start and 150 %', task: { actualStart: '2026-12-14T08:00:00', percentComplete: 150 },
    progress: { actualStart: '2026-12-14T08:00:00', actualStop: '2026-12-14T08:00:00' }, notes: ['N2', 'N6'], status: 'inProgress', percent: 0 },
  { name: 'JCR-40: 0 % on a task with a length', task: { actualStart: '2026-12-14T08:00:00', stop: '2026-12-15T17:00:00', percentComplete: 0 },
    progress: { actualStart: '2026-12-14T08:00:00', actualStop: '2026-12-15T17:00:00' }, notes: ['N6'], status: 'inProgress', percent: 40 },
  { name: 'JCR-40: 100 % on a finished milestone', task: { milestone: true, finish: PLAN.start, actualStart: PLAN.start, actualFinish: PLAN.start, percentComplete: 100 },
    progress: { actualStart: PLAN.start, actualFinish: PLAN.start }, notes: [], status: 'finished', percent: 100 },
]

// Spec: JCR-36, JCR-37, JCR-38, JCR-40, JCR-41, IMPS-2290
describe('CR-955: the progress of one 1.x task, and what the beta GRS shows', () => {
  it.each(SCENARIOS)('$name', ({ task, project, progress, notes, status, percent }) => {
    const { doc, notes: told } = converted(oldDocument([task], [calendarOf()], project))
    expect(progressOf(doc['scheduleData'].tasks[0])).toEqual(progress)
    expect(told).toEqual(notesOf(notes))
    const shown = opened(doc)
    expect(shown.status).toBe(status)
    if (percent !== undefined) expect(shown.percent).toBe(percent)
  })
})

// Why: these are the 1,872 shapes the review of PR 321 passed through the beta reading path. A reversed actual of less than 0 working minutes is left out: the 1.x GRS refuses such a file too (IV-21).
const LATE_START = '2026-12-15T08:00:00'
const REVERSED_STOP = '2026-12-14T17:00:00'
const isKeptPair = (start: string | undefined, end: string | undefined): boolean =>
  start === undefined || end === undefined || end >= start || (start === LATE_START && end === REVERSED_STOP)
const combinations = (): Obj[] => {
  const shapes: Obj[] = []
  for (const milestone of [false, true])
    for (const actualStart of [undefined, PLAN.start, LATE_START])
      for (const stop of [undefined, '2026-12-16T17:00:00', REVERSED_STOP, '2026-12-10T17:00:00'])
        for (const actualFinish of [undefined, '2026-12-17T17:00:00', '2026-12-11T17:00:00'])
          for (const resume of [undefined, '2026-12-17T08:00:00'])
            for (const resumeValid of [undefined, true, false])
              for (const percentComplete of [undefined, 0, 1, 40, 100, 150]) {
                if (!isKeptPair(actualStart, actualFinish ?? stop)) continue
                const held = Object.entries({ actualStart, stop, actualFinish, resume, resumeValid, percentComplete }).filter(([, value]) => value !== undefined)
                shapes.push({ milestone, ...(milestone ? { finish: PLAN.start } : {}), ...Object.fromEntries(held) })
              }
  return shapes
}

// Why: judged from the values before and after alone, not from table 7, so a wrong row there shows here.
const lossesOf = (before: Obj, after: Obj, percentShown: number): NoteId[] => {
  const told: NoteId[] = []
  if (before['actualStart'] === undefined && after['actualStart'] !== undefined) told.push('N1')
  if (before['stop'] === undefined && after['actualStop'] !== undefined) told.push('N2')
  if (before['percentComplete'] > 0 && after['actualStart'] === undefined) told.push('N3')
  if (before['resume'] !== undefined && after['plannedResume'] === undefined) told.push('N4')
  if (before['stop'] !== undefined && after['actualStop'] === undefined && after['actualFinish'] !== before['stop']) told.push('N5')
  if (after['actualStart'] !== undefined && before['percentComplete'] !== undefined && before['percentComplete'] !== percentShown) told.push('N6')
  return told
}

// Spec: T-019, IMPS-2290, JCR-37, JCR-40
describe('CR-955: the 1,872 shapes of progress the review tried', () => {
  const shapes = combinations()
  const stages = { task: oldDocument([{}]), milestone: oldDocument([{ milestone: true, finish: PLAN.start }]) }
  const documentOf = (shape: Obj): Obj => onStage(shape['milestone'] === true ? stages.milestone : stages.task, shape)

  const within = workingCalendarOf(stages.task['scheduleData'] as ScheduleData)
  const percentOn = (task: Task): number => actualToPlannedDurationPercent(within, task)

  it('counts 1,872 shapes, 72 of them reversed', () => {
    expect(shapes).toHaveLength(1872)
    expect(shapes.filter((one) => (one['actualFinish'] ?? one['stop'] ?? '9') < (one['actualStart'] ?? ''))).toHaveLength(72)
  })

  it('the beta GRS refuses none of the converted files', () => {
    const refused = shapes.flatMap((shape) => {
      const refusals = betaOpenRefusals(afterJcs4(converted(documentOf(shape)).doc))
      return refusals.length === 0 ? [] : [`${JSON.stringify(shape)}: ${refusals.join('; ')}`]
    })
    expect(refused).toEqual([])
  }, 60_000)

  // Spec: SCN-484, MR-14
  it('a milestone with a duration is filled as a task that is no milestone, and the beta GRS opens it', () => {
    const stage = oldDocument([{ milestone: true }])
    const differing = shapes.filter((shape) => shape['milestone'] === false).flatMap((shape) => {
      const asTask = converted(documentOf(shape))
      const { doc, notes } = converted(onStage(stage, { ...shape, milestone: true }))
      // Why: a milestone has a planned duration of 0 (IMPS-461), so its percentage and N6 differ from those of a task.
      const seenOf = (one: { doc: Obj; notes: string[] }): string =>
        JSON.stringify([progressOf(one.doc['scheduleData'].tasks[0]), one.notes.filter((note) => !note.startsWith(NOTE.N6))])
      const refusals = betaOpenRefusals(afterJcs4(doc))
      return seenOf({ doc, notes }) === seenOf(asTask) && refusals.length === 0 ? [] : [`${JSON.stringify(shape)} -> ${seenOf({ doc, notes })}: ${refusals.join('; ')}`]
    })
    expect(differing).toEqual([])
  }, 60_000)

  it.each([
    ['a Planned Finish at the Planned Start', { finish: PLAN.start }],
    ['a Planned Start and Planned Finish on one day without a time', { start: '2026-12-14', finish: '2026-12-14' }],
    ['a Planned Finish that names no instant', { finish: '2026-12-18T17:00:00+15:00' }],
  ])('a milestone with %s has no duration: its percentage is removed', (_name, plan) => {
    const { doc, notes } = converted(oldDocument([{ milestone: true, percentComplete: 40, ...plan }]))
    expect(progressOf(doc['scheduleData'].tasks[0])).toEqual({})
    expect(notes).toEqual(notesOf(['N3']))
  })

  it('no date the task held changes, and every date added or taken out is told with the uid', () => {
    const silent = shapes.flatMap((shape) => {
      const document = documentOf(shape)
      const { doc, notes } = converted(document)
      const [before, after] = [document['scheduleData'].tasks[0], doc['scheduleData'].tasks[0]] as [Obj, Obj]
      const kept = { ...before, ...after }
      const isDateChanged = ['actualStart', 'actualFinish'].some((key) => before[key] !== undefined && after[key] !== before[key])
        || (before['stop'] !== undefined && after['actualStop'] !== undefined && after['actualStop'] !== before['stop'])
        || (before['resume'] !== undefined && after['plannedResume'] !== undefined && after['plannedResume'] !== before['resume'])
      const isOtherKeyChanged = Object.keys(kept).some((key) => ![...OLD_KEYS, ...NEW_KEYS].includes(key) && JSON.stringify(before[key]) !== JSON.stringify(after[key]))
      const isTold = JSON.stringify(notes) === JSON.stringify(notesOf(lossesOf(before, after, percentOn(after as Task))))
      return isDateChanged || isOtherKeyChanged || !isTold ? [`${JSON.stringify(shape)} -> ${JSON.stringify(progressOf(after))}: ${JSON.stringify(notes)}`] : []
    })
    expect(silent).toEqual([])
  }, 60_000)
})

// Spec: JCR-36, JCR-40
describe('CR-955: the places of the keys and the notes', () => {
  const keysOf = (task: Obj): string[] => {
    const document = oldDocument([])
    document['scheduleData'].tasks = [task]
    return Object.keys(converted(document).doc['scheduleData'].tasks[0])
  }

  it('JCR-36: the new keys stand together, in the order of table T-019, where the first old key stood', () => {
    expect(keysOf({ uid: 7, ...PLAN, percentComplete: 40, notes: 'n', resumeValid: true, resume: '2026-12-17T08:00:00', stop: '2026-12-15T17:00:00', actualStart: PLAN.start, grs: {} }))
      .toEqual(['uid', 'start', 'finish', 'actualStart', 'actualStop', 'isSuspended', 'plannedResume', 'notes', 'grs'])
  })

  it('JCR-36: a null old key counts as an absent one and is taken out', () => {
    const { doc, notes } = converted({ ...oldDocument([]), scheduleData: { tasks: [
      { uid: 7, ...PLAN, actualStart: null, stop: null, resume: null, resumeValid: null, actualFinish: null, percentComplete: null, grs: {} },
      { uid: 8, ...PLAN, actualStart: PLAN.start, stop: '2026-12-15T17:00:00', resume: null, resumeValid: null },
    ] } })
    expect(doc['scheduleData'].tasks).toEqual([
      { uid: 7, ...PLAN, grs: {} },
      { uid: 8, ...PLAN, actualStart: PLAN.start, actualStop: '2026-12-15T17:00:00' },
    ])
    expect(notes).toEqual([])
  })

  it('JCR-36: the text of a date that is written over keeps its spelling', () => {
    const { doc } = converted(oldDocument([{ actualStart: '2026-12-14T08:00', stop: '2026-12-15' }]))
    expect(progressOf(doc['scheduleData'].tasks[0])).toEqual({ actualStart: '2026-12-14T08:00', actualStop: '2026-12-15' })
  })

  it('JCR-37: grs.passthrough.ActualDuration fills nothing', () => {
    const { doc } = converted(oldDocument([{ actualStart: PLAN.start, grs: { passthrough: { ActualDuration: 'PT16H0M0S' } } }]))
    expect(progressOf(doc['scheduleData'].tasks[0])).toEqual({ actualStart: PLAN.start, actualStop: PLAN.start })
  })

  it('JCR-36: a suspension stays one although the calculated Actual Stop is after its resume date (CR-955 decision 9)', () => {
    const { doc, notes } = converted(oldDocument([{ actualStart: PLAN.start, percentComplete: 80, resume: '2026-12-16T08:00:00' }]))
    expect(progressOf(doc['scheduleData'].tasks[0])).toEqual({ actualStart: PLAN.start, actualStop: '2026-12-17T17:00:00', isSuspended: true, plannedResume: '2026-12-16T08:00:00' })
    expect(notes).toEqual(notesOf(['N2']))
    expect(opened(doc).status).toBe('suspendedWithResumeDate')
  })

  // Spec: JCR-33, JCR-35, JCR-40
  it('the notes of the slopes, of the cut texts and of the progress stand in that order', () => {
    const document = oldDocument([{ name: 'x'.repeat(9), percentComplete: 101, finish: '2026-12-14T17:00:00', grs: { startSlopeCalendarDays: 1 } }])
    const result = convertSemver1ToSemver2(document, '2.0.0', [{ place: '/scheduleData/tasks/*/name', maxLength: 8, isUrl: false }])
    const notes = result.ok ? result.notes : []
    expect(notes).toHaveLength(3)
    expect(notes[0]).toContain('The converter shortened the slopes of a task')
    expect(notes[1]).toContain('/scheduleData/tasks/0/name had 9 characters')
    expect(notes[2]).toBe(notesOf(['N3'])[0])
  })

  it('JCR-40: one line for each note, in the order N1 to N6 after the slope notes, with the count and at most five uids', () => {
    const { notes } = converted(oldDocument([
      { uid: 1, actualStart: PLAN.start, actualFinish: PLAN.finish, stop: '2026-12-15T17:00:00' },
      { uid: 2, resume: '2026-12-17T08:00:00' },
      { uid: 3, percentComplete: 101 },
      ...[4, 5, 6, 7, 8, 9].map((uid) => ({ uid, percentComplete: 50 })),
      { uid: 10, start: PLAN.start, finish: '2026-12-14T17:00:00', grs: { startSlopeCalendarDays: 1 } },
      { uid: 11, actualStart: PLAN.start, stop: '2026-12-15T17:00:00', percentComplete: 50 },
    ]))
    expect(notes[0]).toContain('The converter shortened the slopes of a task')
    expect(notes.slice(1)).toEqual([
      ...notesOf(['N1', 'N2'], '6 times; for example 4, 5, 6, 7, 8'),
      ...notesOf(['N3'], '3'),
      ...notesOf(['N4'], '2'),
      ...notesOf(['N5'], '1'),
      ...notesOf(['N6'], '11'),
    ])
  })
})

// Spec: JCR-38, JCR-41, IMPS-767, IMPS-412, IMPS-413, IMPS-421, IMPS-460, IMPS-762
describe('CR-955: the calculated Actual Stop is the one the GRS calendar gives', () => {
  const NIGHT = [time('22:00:00', '00:00:00'), time('00:00:00', '06:00:00')]
  const AROUND = [time('00:00:00', '00:00:00')]
  const holiday = (fromDate: string, toDate: string | undefined, part: Obj = {}): Obj =>
    ({ name: 'x', fromDate, ...(toDate === undefined ? {} : { toDate }), dayWorking: false, type: 1, ...part })
  const CALENDARS: readonly { readonly name: string; readonly calendars: readonly Obj[]; readonly project?: Obj }[] = [
    { name: 'the office week', calendars: [calendarOf()] },
    { name: 'no calendar (table T-209)', calendars: [] },
    { name: 'working days without working times', calendars: [calendarOf({ weekDays: [1, 2, 3, 4, 5, 6, 7].map((dayType) => ({ dayType, dayWorking: WEEKDAYS.includes(dayType) })) })] },
    { name: 'weekdays the calendar leaves out', calendars: [calendarOf({ weekDays: [{ dayType: 3, dayWorking: true, workingTimes: OFFICE }] })] },
    { name: 'around the clock', calendars: [calendarOf({ weekDays: week([1, 2, 3, 4, 5, 6, 7], AROUND) })] },
    { name: 'a night shift, its spans out of order', calendars: [calendarOf({ weekDays: week(WEEKDAYS, NIGHT) })] },
    { name: 'two sets of working times, used equally often', calendars: [calendarOf({ weekDays: week(WEEKDAYS).map((one) => (one['dayType'] === 2 || one['dayType'] === 3 ? { ...one, workingTimes: [time('09:00:00', '11:00:00')] } : one['dayType'] === 4 ? { dayType: 4, dayWorking: false } : one)) })], project: { weekStartDay: 5 } },
    { name: 'exceptions: a holiday, a worked Saturday with its own times, two recurring ones and one without a day', calendars: [calendarOf({ exceptions: [
      holiday('2026-12-16T00:00:00', '2026-12-16T23:59:00'),
      holiday('2026-12-21T00:00:00', '2026-12-21T23:59:00', { type: 9 }),
      holiday('2026-12-22T00:00:00', '2026-12-22T23:59:00', { period: 1 }),
      holiday('2026-12-19T00:00:00', undefined, { dayWorking: true, workingTimes: [time('10:00:00', '15:00:00')] }),
      holiday('2026-12-15T00:00:00', '2026-12-15T23:59:00', { type: 4 }),
      holiday('2026-12-17T00:00:00', '2026-12-17T23:59:00', { period: 2 }),
      { name: 'no day', dayWorking: false },
    ] })] },
    { name: 'the calendar project.calendarUid names, not the first one', calendars: [calendarOf(), calendarOf({ uid: 5, isBaseCalendar: false, weekDays: week([1, 7]) })], project: { calendarUid: 5 } },
    { name: 'the first base calendar where project.calendarUid names none', calendars: [calendarOf({ isBaseCalendar: false, weekDays: week([1]) }), calendarOf({ uid: 5, weekDays: week([4, 5]) }), calendarOf({ uid: 6 })], project: { calendarUid: 99 } },
    { name: 'the default calendar where no calendar is a base one', calendars: [calendarOf({ isBaseCalendar: false, weekDays: week([1]) })], project: { calendarUid: 99 } },
  ]
  const SPANS = [
    ['2026-12-14T08:00:00', '2026-12-18T17:00:00'],
    ['2026-12-12T09:30:00', '2026-12-20T10:15:00'],
    ['2026-12-14T00:00:00', '2026-12-22T00:00:00'],
    ['2026-12-15T07:07:00', '2026-12-15T19:41:00'],
    ['2026-12-19T00:00:00', '2026-12-20T00:00:00'],
    ['2026-12-14T08:00', '2027-03-01T12:00:59'],
    ['2026-12-14', '2026-12-18'],
    ['2026-12-12', '2026-12-20T10:15:00'],
    ['2026-12-14 09:00', '2026-12-19'],
  ] as const
  const STARTS = [undefined, '2026-12-13T10:00:00', '2026-12-15T16:59:00', '2026-12-16T23:30:00', '2026-12-15', '2026-12-19']

  it.each(CALENDARS)('$name', ({ calendars, project }) => {
    const differing: string[] = []
    const stage = oldDocument([{}], calendars, project)
    const within = workingCalendarOf(stage['scheduleData'] as ScheduleData)
    for (const [start, finish] of SPANS) for (const actualStart of STARTS) for (const percentComplete of [1, 7, 33, 50, 99, 100]) {
      const document = onStage(stage, { start, finish, percentComplete, ...(actualStart === undefined ? {} : { actualStart }) })
      const { doc, notes } = converted(document)
      const task = doc['scheduleData'].tasks[0]
      const at = (text: string, side: 'start' | 'finish'): number => instantOnSide(within, text, side) as number
      const from = actualStart ?? start
      const minutes = Math.round(actualMinutesOf(within, at(start, 'start'), at(task.finish, 'finish')) * percentComplete / 100)
      const expected = minutes === 0 ? (from.length === 10 ? textOfInstant(at(from, 'start')) : from) : textOfInstant(instantAfterWorkingMinutes(within, at(from, 'start'), minutes))
      const found = task.actualStop
      const isPercentChanged = actualToPlannedDurationPercent(within, task) !== percentComplete
      if (notes.some((note) => note.startsWith(NOTE.N6)) !== isPercentChanged) differing.push(`${start} to ${finish} from ${from}, ${percentComplete} %: N6 is wrong`)
      if (found !== expected) differing.push(`${start} to ${finish} from ${from}, ${percentComplete} %: ${found}, the GRS ${expected}`)
    }
    expect(differing).toEqual([])
  })

  it('JCR-38: where the calendar works no day, the Actual Stop is the Actual Start', () => {
    const calendars = [calendarOf({ weekDays: week([]) })]
    const document = oldDocument([{ start: '2026-12-14T00:00:00', finish: '2026-12-16T00:00:00', percentComplete: 100 }, { uid: 8, actualStart: '2026-12-14T16:00:00', percentComplete: 100 }], calendars)
    const within = workingCalendarOf(document['scheduleData'] as ScheduleData)
    expect(() => instantAfterWorkingMinutes(within, instantOnSide(within, '2026-12-14T16:00:00', 'start') as number, 960)).toThrow(NoWorkingDayReached)
    const [first, second] = converted(document).doc['scheduleData'].tasks
    expect(first.actualStop).toBe('2026-12-14T00:00:00')
    expect(second.actualStop).toBe('2026-12-14T16:00:00')
  })

  it.each([
    ['a Planned Start with an offset over 14 hours', { start: '2026-12-14T08:00:00+14:01', actualStart: LATE_START, percentComplete: 40 }, LATE_START],
    ['a Planned Finish with a small z and an Actual Start without a time', { finish: '2026-12-18T17:00:00z', actualStart: '2026-12-15', percentComplete: 40 }, LATE_START],
    ['a stop past 2149-12-31 and an Actual Start without a time', { actualStart: '2149-12-31', percentComplete: 40 }, '2149-12-31T08:00:00'],
    ['a Planned Finish with 60 minutes in its offset', { finish: '2026-12-18T17:00:00+09:60', actualStart: LATE_START, percentComplete: 40 }, LATE_START],
    ['a second over 59', { finish: '2026-12-18T17:00:60', actualStart: LATE_START, percentComplete: 40 }, LATE_START],
    ['a day no calendar holds', { finish: '2026-02-30T08:00:00', actualStart: LATE_START, percentComplete: 40 }, LATE_START],
    ['an Actual Start with an offset and no seconds', { actualStart: '2026-12-14T08:00Z', percentComplete: 40 }, '2026-12-14T08:00Z'],
    ['a stop before 1984-01-01 (table T-214)', { start: '1983-12-05T08:00:00', finish: '1983-12-09T17:00:00', actualStart: '1983-12-05T08:00:00', percentComplete: 40 }, '1983-12-05T08:00:00'],
    ['a stop past 2149-12-31 (table T-214)', { actualStart: '2149-12-31T16:00:00', percentComplete: 40 }, '2149-12-31T16:00:00'],
  ])('JCR-38: with %s the Actual Stop is the Actual Start', (_name, task, stop) => {
    const { doc, notes } = converted(oldDocument([task]))
    expect(doc['scheduleData'].tasks[0].actualStop).toBe(stop)
    expect(notes).toEqual(notesOf(['N2', 'N6']))
  })

  it('JCR-40: the percentage of a task whose plan cannot be read counts as 0', () => {
    expect(converted(oldDocument([{ start: '2026-12-14T08:00:00z', actualStart: LATE_START, percentComplete: 0 }])).notes).toEqual(notesOf(['N2']))
  })

  it('JCR-37: a Planned Start that cannot be compared does not become the Actual Start', () => {
    const { doc } = converted(oldDocument([{ start: '2026-12-14T08:00:00z', actualFinish: '2026-12-17T17:00:00' }]))
    expect(progressOf(doc['scheduleData'].tasks[0])).toEqual({ actualStart: '2026-12-17T17:00:00', actualFinish: '2026-12-17T17:00:00' })
  })
})

// Why: an AI or a person writes these texts; the GRS converts them when it opens the file, after the converter has read them.
const minutesAhead = (utcOffset: string): number => (utcOffset.startsWith('-') ? -1 : 1) * (Number(utcOffset.slice(1, 3)) * 60 + Number(utcOffset.slice(4)))
const readByGrs = (document: Obj): Obj => {
  const read = documentFromJson(JSON.stringify(afterJcs4(document)), '2.0.0')
  if (!read.ok) throw new Error(`unreadable: ${JSON.stringify(read)}`)
  const zone = read.document.scheduleData.scheduleDataTimeZone.utcOffset
  return withDateTimesConverted(read.document, `UTC${zone}`, minutesAhead(zone)).document as Obj
}
const inZone = (document: Obj, utcOffset: string): Obj =>
  ({ ...document, scheduleData: { ...document['scheduleData'], scheduleDataTimeZone: { utcOffset } } })

// Spec: JCR-37, JCR-40, JCR-41, IMPS-764
describe('CR-955: a date the GRS converts on opening counts as the instant the GRS reads', () => {
  const seenOf = (document: Obj): { progress: Obj; notes: string[]; percent: number; refusals: string[] } => {
    const { doc, notes } = converted(document)
    const open = readByGrs(doc)
    const percent = actualToPlannedDurationPercent(workingCalendarOf(open['scheduleData'] as ScheduleData), open['scheduleData'].tasks[0])
    return { progress: progressOf(doc['scheduleData'].tasks[0]), notes, percent, refusals: reopenRefusals(open as Document) }
  }

  it.each<[string, Obj, Obj, NoteId[], number]>([
    ['a stop with a Z', { stop: '2026-12-16T12:00:00Z' }, { actualStart: PLAN.start, actualStop: '2026-12-16T12:00:00Z' }, ['N1'], 50],
    ['an actual with an offset and 0 %', { ...{ start: '2026-12-14T08:00:00+00:00', finish: '2026-12-18T17:00:00+00:00' }, actualStart: '2026-12-14T17:00:00+09:00', actualFinish: '2026-12-19T02:00:00+09:00', percentComplete: 0 },
      { actualStart: '2026-12-14T17:00:00+09:00', actualFinish: '2026-12-19T02:00:00+09:00' }, ['N6'], 100],
    ['an Actual Start with a space after it and 0 %', { actualStart: '2026-12-14 ', percentComplete: 0 }, { actualStart: '2026-12-14 ', actualStop: PLAN.start }, ['N2'], 0],
    ['a stop with a space after it and 0 %', { actualStart: PLAN.start, stop: '2026-12-14 ', percentComplete: 0 }, { actualStart: PLAN.start, actualStop: '2026-12-14 ' }, ['N6'], 20],
    ['an Actual Start with fractional seconds and 40 %', { actualStart: '2026-12-14T08:00:00.500', percentComplete: 40 }, { actualStart: '2026-12-14T08:00:00.500', actualStop: '2026-12-15T17:00:00' }, ['N2'], 40],
  ])('%s', (_name, task, progress, notes, percent) => {
    expect(seenOf(inZone(oldDocument([task]), '+00:00'))).toEqual({ progress, notes: notesOf(notes), percent, refusals: [] })
  })

  it('SCN-532: in a document of UTC+09:00, dates with a Z give 50 % and 100 %, and each note names its own task', () => {
    const design = { uid: 1, stop: '2026-12-16T03:00:00Z' }
    const actual = { actualStart: '2026-12-13T23:00:00Z', actualFinish: '2026-12-18T08:00:00Z' }
    const { doc, notes } = converted(inZone(oldDocument([design, { uid: 2, ...actual, percentComplete: 0 }]), '+09:00'))
    expect(doc['scheduleData'].tasks.map(progressOf)).toEqual([{ actualStart: PLAN.start, actualStop: design.stop }, actual])
    expect(notes).toEqual([...notesOf(['N1'], '1'), ...notesOf(['N6'], '2')])
    const open = readByGrs(doc)
    const within = workingCalendarOf(open['scheduleData'] as ScheduleData)
    expect(open['scheduleData'].tasks.map((task: Task) => actualToPlannedDurationPercent(within, task))).toEqual([50, 100])
    expect(reopenRefusals(open as Document)).toEqual([])
  })

  it('a percentage alone is counted from a plan with offsets', () => {
    const plan = { start: '2026-12-13T23:00:00Z', finish: '2026-12-18T08:00:00Z' }
    expect(seenOf(inZone(oldDocument([{ ...plan, percentComplete: 40 }]), '+09:00')))
      .toEqual({ progress: { actualStart: plan.start, actualStop: '2026-12-15T17:00:00' }, notes: notesOf(['N1', 'N2']), percent: 40, refusals: [] })
  })

  it.each<[string, Obj]>([
    ['is missing', {}],
    ['has no offset', { scheduleDataTimeZone: {} }],
    ['has an offset outside the list', { scheduleDataTimeZone: { utcOffset: '+09:30' } }],
    ['has an offset without a colon', { scheduleDataTimeZone: { utcOffset: '+0900' } }],
  ])('JCR-41: where the time zone of the schedule data %s, a time with an offset is not read, and a date with one is', (_name, zone) => {
    const progressIn = (task: Obj): Obj => {
      const { scheduleDataTimeZone: _dropped, ...scheduleData } = oldDocument([task])['scheduleData']
      const { doc, notes } = converted({ ...oldDocument([task]), scheduleData: { ...scheduleData, ...zone } })
      return { ...progressOf(doc['scheduleData'].tasks[0]), notes }
    }
    const STOP = '2026-12-16T03:00:00Z'
    expect(progressIn({ stop: STOP, percentComplete: 0 })).toEqual({ actualStart: STOP, actualStop: STOP, notes: notesOf(['N1']) })
    expect(progressIn({ stop: '2026-12-16Z' })).toEqual({ actualStart: PLAN.start, actualStop: '2026-12-16Z', notes: notesOf(['N1']) })
    expect(progressIn({ stop: '2026-12-16T12:00:00.5' })).toEqual({ actualStart: PLAN.start, actualStop: '2026-12-16T12:00:00.5', notes: notesOf(['N1']) })
  })

  it('JCR-41: the converter reads the time zones the schema lists, and no other', () => {
    const listed: string[] = JSON.parse(SCHEMA_TEXT)['$defs'].StandardUtcOffset.enum
    const every = Array.from({ length: 29 * 4 }, (_, index) => index * 15 - 14 * 60)
      .map((ahead) => `${ahead < 0 ? '-' : '+'}${String(Math.floor(Math.abs(ahead) / 60)).padStart(2, '0')}:${String(Math.abs(ahead) % 60).padStart(2, '0')}`)
    const read = every.filter((utcOffset) => {
      const { doc } = converted(inZone(oldDocument([{ stop: '2026-12-17T03:00:00Z' }]), utcOffset))
      return doc['scheduleData'].tasks[0].actualStart === PLAN.start
    })
    expect(read.sort()).toEqual([...listed].sort())
  })

  it.each<[string, string, string, NoteId[]]>([
    ['the same instant with an offset', '2026-12-18T08:00:00Z', '2026-12-18T17:00:00', []],
    ['the same instant as a date without a time', '2026-12-18', '2026-12-18T17:00:00', []],
    ['another instant with the same clock time', '2026-12-18T17:00:00Z', '2026-12-18T17:00:00', ['N5']],
    ['the same text that cannot be read', '2026-12-18T17:00:00z', '2026-12-18T17:00:00z', []],
    ['another text that cannot be read', '2026-12-18T17:00:00z', '2026-12-18T17:00:00', ['N5']],
  ])('JCR-40: N5 compares the stop with the Actual Finish by instant: %s', (_name, stop, actualFinish, notes) => {
    expect(converted(inZone(oldDocument([{ actualStart: PLAN.start, stop, actualFinish }]), '+09:00')).notes).toEqual(notesOf(notes))
  })

  // Why: opening after converting and converting after opening must agree; a text the converter reads another way shows here.
  it('converting then opening gives what opening then converting gives, for every text and time zone', () => {
    const TEXTS = {
      actualStart: [undefined, '2026-12-14T17:00:00+09:00', '2026-12-14T08:00:00Z', ' 2026-12-14', '2026-12-14Z', '2026-12-14 08:00', '2026-12-14T08:00:30.250-0800'],
      stop: [undefined, '2026-12-16T12:00:00Z', '2026-12-17T02:00:00+09:00', '2026-12-16 ', '2026-12-16+05:30', '2026-12-16T12:00:00.999', '2026-12-18T01:00:00Z'],
      actualFinish: [undefined, '2026-12-17T17:00:00-08:00', '2026-12-17-08:00'],
      percentComplete: [undefined, 0, 40, 100],
      plan: [{}, { start: '2026-12-14T08:00:00+09:00', finish: '2026-12-18T17:00:00+09:00' }, { start: '2026-12-14 ', finish: '2026-12-18T17:00:00.5' }],
    }
    const shapes = [false, true].flatMap((milestone) => TEXTS.plan.flatMap((plan) => TEXTS.actualStart.flatMap((actualStart) => TEXTS.stop.flatMap((stop) =>
      TEXTS.actualFinish.flatMap((actualFinish) => TEXTS.percentComplete.map((percentComplete) =>
        ({ milestone, ...plan, ...Object.fromEntries(Object.entries({ actualStart, stop, actualFinish, percentComplete }).filter(([, value]) => value !== undefined)) })))))))
    expect(shapes).toHaveLength(3528)
    const openedIn = (utcOffset: string, task: Obj): Obj => {
      const ahead = minutesAhead(utcOffset)
      return Object.fromEntries(Object.entries(task).map(([key, value]) => [key, typeof value === 'string' ? convertedDateTimeOf(value, ahead, ahead).text ?? value : value]))
    }
    const differing = ['+00:00', '+09:00', '+05:30', '-08:00'].flatMap((utcOffset) => {
      const stage = inZone(oldDocument([{}]), utcOffset)
      const seen = (shape: Obj): string => {
        const { doc, notes } = converted(onStage(stage, shape))
        const task = openedIn(utcOffset, doc['scheduleData'].tasks[0])
        return JSON.stringify([progressOf(task), notes])
      }
      return shapes.flatMap((shape) => (seen(shape) === seen(openedIn(utcOffset, shape)) ? [] : [`${utcOffset} ${JSON.stringify(shape)}: ${seen(shape)}, not ${seen(openedIn(utcOffset, shape))}`]))
    })
    expect(differing.slice(0, 5)).toEqual([])
  }, 60_000)
})

// Spec: JCR-39, IMPS-2291, SCN-470
describe('SCN-470: the setting and the column of the percentage take their new names', () => {
  it('renames the label setting and the column in every window, keeps every other value, and tells nothing', () => {
    const document = oldDocument([{}])
    const settings = document['documentSettings']
    const elements = { isPlanBarVisible: true, isPercentCompleteLabelVisible: false, isProgressLineVisible: true }
    const filter = { type: 'values', column: 'percentComplete', hiddenValues: ['40'] }
    const windows = {
      searchWindow: { columnFilters: [{ type: 'values', column: 'taskName', hiddenValues: ['percentComplete'] }, filter], columnSort: { column: 'percentComplete', direction: 'ascending' } },
      delayDiagnosisReportWindow: { columnFilters: [filter], columnSort: { column: 'taskName', direction: 'descending' } },
    }
    Object.assign(settings, { scheduleCanvasElements: elements, tableWindows: windows })
    const { doc, notes } = converted(document)
    const newFilter = { ...filter, column: 'actualToPlannedDurationPercent' }
    expect(Object.entries(doc['documentSettings'].scheduleCanvasElements)).toEqual([
      ['isPlanBarVisible', true], ['isActualToPlannedDurationLabelVisible', false], ['isProgressLineVisible', true]])
    expect(doc['documentSettings'].tableWindows).toEqual({
      searchWindow: { columnFilters: [windows.searchWindow.columnFilters[0], newFilter], columnSort: { column: 'actualToPlannedDurationPercent', direction: 'ascending' } },
      delayDiagnosisReportWindow: { columnFilters: [newFilter], columnSort: { column: 'taskName', direction: 'descending' } },
    })
    expect(notes).toEqual([])
    expect(betaOpenRefusals(afterJcs4(doc))).toEqual([])
  })
})
