// File: semver-1-to-2-finish-days.test: step JCS-3 of the GRS JSON Version Converter writes the time the 1.x GRS read in a finish-side date without one (CR-955: JCR-42, JCR-43, SCN-533, SCN-590 to SCN-594), and the beta GRS opens the result.

import { describe, expect, it } from 'vitest'

import { documentFromJson } from '../../../src/adapter/document-codec/json-codec'
import type { ScheduleData, Task } from '../../../src/entity/document-model/schedule/schedule'
import { actualMinutesOf, instantOnSide, workingCalendarOf } from '../../../src/entity/document-model/schedule/working-calendar'
import { withDateTimesConverted } from '../../../src/framework/single-html-shell/document-open-flow'
import { actualToPlannedDurationPercent } from '../../../src/use-case/edit-document/edit-document'
import { convertSemver1ToSemver2 } from '../../../tools/grs-json-converter/semver-1-to-2.mjs'
import { documentObject, taskRow } from '../cr-646-stage'
import { afterJcs4, betaOpenRefusals, reopenRefusals } from './beta-opens'

type Obj = Record<string, any>

// Why: the owner approved these sentences word for word (BGQA152 question 3).
const N7 = 'The finish or another end date of a task, or a date of a milestone, had no time. The converter wrote the time when the published beta ended the day, so the length of the task stays the same. If the written time is 00:00 of the next day, GRS shows the next day as the date'
const N8 = 'The status date had no time. The converter wrote the time when the published beta ended the day. If the written time is 00:00 of the next day, GRS shows the next day as the date'

const MIDNIGHT = '00:00:00'
const time = (fromTime: string, toTime: string): Obj => ({ fromTime, toTime })
const calendarOf = (working: readonly number[], times: readonly Obj[]): Obj => ({
  uid: 1, name: 'Standard', isBaseCalendar: true,
  weekDays: [1, 2, 3, 4, 5, 6, 7].map((dayType) => (working.includes(dayType) ? { dayType, dayWorking: true, workingTimes: times } : { dayType, dayWorking: false })),
})
const WEEKDAYS = [2, 3, 4, 5, 6]
const AROUND = { calendars: [calendarOf([1, 2, 3, 4, 5, 6, 7], [time(MIDNIGHT, MIDNIGHT)])], project: { defaultFinishTime: MIDNIGHT } }
const OFFICE = { calendars: [calendarOf(WEEKDAYS, [time('08:00:00', '12:00:00'), time('13:00:00', '17:00:00')])], project: { defaultFinishTime: '17:00:00' } }
const TILL_SIX = { calendars: [calendarOf(WEEKDAYS, [time('09:00:00', '18:00:00')])], project: { defaultFinishTime: '17:00:00' } }

interface Hours { readonly calendars: readonly Obj[]; readonly project: Obj }

const oldDocument = (hours: Hours, tasks: readonly Obj[], project: Obj = {}, scheduleData: Obj = {}): Obj => {
  const document = documentObject({ tasks: tasks.map((one) => taskRow(one['uid'], one)), project: { ...hours.project, ...project } })
  return { ...document, grsJsonVersion: '1.1.0', scheduleData: { ...document['scheduleData'], calendars: hours.calendars, ...scheduleData } }
}

const converted = (document: Obj): { doc: Obj; data: Obj; tasks: Obj[]; notes: string[] } => {
  const result = convertSemver1ToSemver2(document, '2.0.0')
  if (!result.ok) throw new Error(result.message)
  const doc = result.doc as Obj
  return { doc, data: doc['scheduleData'], tasks: doc['scheduleData'].tasks, notes: result.notes }
}

const openedTask = (doc: Obj, uid: number): { percent: number; plannedMinutes: number } => {
  expect(betaOpenRefusals(afterJcs4(doc))).toEqual([])
  const read = documentFromJson(JSON.stringify(afterJcs4(doc)), '2.0.0')
  if (!read.ok) throw new Error('unreadable')
  const within = workingCalendarOf(read.document.scheduleData as ScheduleData)
  const task = (read.document.scheduleData.tasks ?? []).find((one: Task) => one.uid === uid) as Task
  const [start, finish] = [instantOnSide(within, task.start, 'start') as number, instantOnSide(within, task.finish, 'finish') as number]
  return { percent: actualToPlannedDurationPercent(within, task), plannedMinutes: actualMinutesOf(within, start, finish) }
}

// Spec: IMPS-2121, IMPS-2292, JCR-33, JCR-42, JCR-43, T-350, T-214, WT-2, WT-4, WT-5
describe('CR-955: a finish-side date without a time keeps the length the published beta gave it', () => {
  it('SCN-590: around the clock, the finish and the stop take 00:00 of the next day, and the percentage and the length stay', () => {
    const trial = { uid: 1, start: '2027-01-06', finish: '2027-01-08', actualStart: '2027-01-06', stop: '2027-01-07', percentComplete: 67 }
    const { doc, tasks, notes } = converted(oldDocument(AROUND, [trial, { uid: 2, start: '2027-01-10', finish: '2027-01-10' }]))
    expect(tasks[0]).toMatchObject({ start: '2027-01-06', finish: '2027-01-09T00:00:00', actualStart: '2027-01-06', actualStop: '2027-01-08T00:00:00' })
    expect(tasks[1]).toMatchObject({ start: '2027-01-10', finish: '2027-01-11T00:00:00' })
    expect(notes).toEqual([`${N7} (2 times; 1, 2)`])
    expect(openedTask(doc, 1).percent).toBe(67)
    expect(openedTask(doc, 2).plannedMinutes).toBe(1440)
  })

  it('SCN-591: a milestone, a deadline, the status date and a baseline finish take it too; a task is named once and the status date without a uid', () => {
    const delivery = { uid: 1, milestone: true, start: '2027-01-08', finish: '2027-01-08' }
    const design = { uid: 2, start: '2027-01-06T00:00:00', finish: '2027-01-08T00:00:00', deadline: '2027-01-08' }
    const baselineTasks = [{ uid: 2, start: '2027-01-06', finish: '2027-01-08', milestone: false }]
    const { doc, data, tasks, notes } = converted(oldDocument(AROUND, [delivery, design], { statusDate: '2027-01-07' }, { baselineTasks }))
    expect(tasks[0]).toMatchObject({ start: '2027-01-09T00:00:00', finish: '2027-01-09T00:00:00' })
    expect(tasks[1]).toMatchObject({ start: design.start, finish: design.finish, deadline: '2027-01-09T00:00:00' })
    expect(data['baselineTasks']).toEqual([{ uid: 2, start: '2027-01-06', finish: '2027-01-09T00:00:00', milestone: false }])
    expect(data['project'].statusDate).toBe('2027-01-08T00:00:00')
    expect(notes).toEqual([`${N7} (2 times; 1, 2)`, N8])
    expect(betaOpenRefusals(afterJcs4(doc))).toEqual([])
  })

  it('SCN-592: a finish with a time, and a date alone that ends at the default finish time, keep their text without a note', () => {
    const { doc, tasks, notes } = converted(oldDocument(OFFICE, [{ uid: 1, start: '2027-01-06', finish: '2027-01-08' }, { uid: 2, start: '2027-01-06', finish: '2027-01-08T00:00:00' }], { statusDate: '2027-01-07' }))
    expect([tasks[0]?.['finish'], tasks[1]?.['finish'], doc['scheduleData'].project.statusDate]).toEqual(['2027-01-08', '2027-01-08T00:00:00', '2027-01-07'])
    expect(notes).toEqual([])
    expect(betaOpenRefusals(afterJcs4(doc))).toEqual([])
  })

  it('SCN-593: a day worked past the default finish time takes the end of its working time', () => {
    const { doc, tasks, notes } = converted(oldDocument(TILL_SIX, [{ uid: 1, start: '2027-01-06', finish: '2027-01-08' }]))
    expect(tasks[0]).toMatchObject({ start: '2027-01-06', finish: '2027-01-08T18:00:00' })
    expect(notes).toEqual([`${N7} (1)`])
    expect(openedTask(doc, 1).plannedMinutes).toBe(3 * 540)
  })

  it('SCN-594: the slopes of a plan with offsets are cut to its length', () => {
    const grs = { startSlopeCalendarDays: 3, finishSlopeCalendarDays: 3 }
    const document = oldDocument(OFFICE, [{ uid: 1, start: '2026-12-13T23:00:00Z', finish: '2026-12-18T08:00:00Z', grs }], {}, { scheduleDataTimeZone: { utcOffset: '+09:00' } })
    const { doc, tasks, notes } = converted(document)
    expect(tasks[0]).toMatchObject({ start: '2026-12-13T23:00:00Z', finish: '2026-12-18T08:00:00Z' })
    expect(tasks[0]?.['grs']).toMatchObject({ startSlopeElapsedMinutes: 4320, finishSlopeElapsedMinutes: 1980 })
    expect(notes).toHaveLength(1)
    expect(notes[0]).toMatch(/^The converter shortened the slopes of a task, .* \(1\)$/)
    const read = documentFromJson(JSON.stringify(afterJcs4(doc)), '2.0.0')
    if (!read.ok) throw new Error('unreadable')
    expect(reopenRefusals(withDateTimesConverted(read.document, 'UTC+09:00', 540).document)).toEqual([])
  })

  it('SCN-533: a task that ends with 2149-12-31 is written one minute early, and the beta GRS keeps it', () => {
    const { doc, tasks, notes } = converted(oldDocument(AROUND, [{ uid: 1, start: '2149-12-30', finish: '2149-12-31' }]))
    expect(tasks[0]).toMatchObject({ start: '2149-12-30', finish: '2149-12-31T23:59:00' })
    expect(notes).toEqual([`${N7} (1)`])
    expect(openedTask(doc, 1).plannedMinutes).toBe(2879)
  })

  it('JCR-43: a calculated Actual Stop at the end of 2149-12-31 is written one minute early too', () => {
    const task = { uid: 1, start: '2149-12-29T00:00:00', finish: '2149-12-30T00:00:00', actualStart: '2149-12-31', percentComplete: 100 }
    const { doc, tasks } = converted(oldDocument(AROUND, [task]))
    expect(tasks[0]).toMatchObject({ actualStart: '2149-12-31', actualStop: '2149-12-31T23:59:00' })
    expect(betaOpenRefusals(afterJcs4(doc))).toEqual([])
  })

  it('JCR-42: the slopes, the filled dates and the percentage are counted from the dates that are written', () => {
    const slopes = { uid: 1, start: '2027-01-06', finish: '2027-01-08', grs: { startSlopeCalendarDays: 2, finishSlopeCalendarDays: 2 } }
    const half = { uid: 2, start: '2027-01-06', finish: '2027-01-07', percentComplete: 50 }
    const late = { uid: 3, start: '2027-01-20', finish: '2027-01-21', actualFinish: '2027-01-08' }
    const { doc, tasks } = converted(oldDocument(AROUND, [slopes, half, late]))
    expect(tasks[0]?.['grs']).toMatchObject({ startSlopeElapsedMinutes: 2880, finishSlopeElapsedMinutes: 1440 })
    expect(tasks[1]).toMatchObject({ actualStart: '2027-01-06', actualStop: '2027-01-07T00:00:00' })
    expect(tasks[2]).toMatchObject({ actualStart: '2027-01-09T00:00:00', actualFinish: '2027-01-09T00:00:00' })
    expect(openedTask(doc, 2).percent).toBe(50)
  })

  it('JCR-42: every column of a milestone is on the finish side, and a suspension keeps its resume date with the time', () => {
    const milestone = { uid: 1, milestone: true, start: '2027-01-08', finish: '2027-01-08', actualStart: '2027-01-08', stop: '2027-01-08', resume: '2027-01-10' }
    const task = { uid: 2, start: '2027-01-06', finish: '2027-01-09T00:00:00', actualStart: '2027-01-06', stop: '2027-01-08T00:00:00', resume: '2027-01-10' }
    const { doc, tasks, notes } = converted(oldDocument(AROUND, [milestone, task]))
    const NINTH = '2027-01-09T00:00:00'
    expect(tasks[0]).toMatchObject({ start: NINTH, finish: NINTH, actualStart: NINTH, actualStop: NINTH, isSuspended: true, plannedResume: '2027-01-11T00:00:00' })
    expect(tasks[1]).toMatchObject({ start: '2027-01-06', actualStart: '2027-01-06', plannedResume: '2027-01-10' })
    expect(notes).toEqual([`${N7} (1)`])
    expect(betaOpenRefusals(afterJcs4(doc))).toEqual([])
  })

  it('JCR-42: a milestone of the baseline starts on the finish side', () => {
    const baselineTasks = [{ uid: 1, start: '2027-01-08', finish: '2027-01-08', milestone: true }]
    const { data } = converted(oldDocument(AROUND, [{ uid: 1, start: '2027-01-06', finish: '2027-01-09T00:00:00' }], {}, { baselineTasks }))
    expect(data['baselineTasks']).toEqual([{ uid: 1, start: '2027-01-09T00:00:00', finish: '2027-01-09T00:00:00', milestone: true }])
  })

  it.each<[string, Obj, Obj[]]>([
    ['only the stop of a task', { actualStart: '2027-01-06', stop: '2027-01-07' }, []],
    ['only the resume of a milestone', { milestone: true, start: '2027-01-06T00:00:00', finish: '2027-01-06T00:00:00', actualStart: '2027-01-06T00:00:00', stop: '2027-01-06T00:00:00', resume: '2027-01-07' }, []],
    ['only the finish of a BaselineTask', {}, [{ uid: 1, start: '2027-01-06', finish: '2027-01-07', milestone: false }]],
  ])('JCR-40: N7 names the uid where %s takes a time', (_name, part, baselineTasks) => {
    const { notes } = converted(oldDocument(AROUND, [{ uid: 1, start: '2027-01-06', finish: '2027-01-09T00:00:00', ...part }], {}, { baselineTasks }))
    expect(notes).toEqual([`${N7} (1)`])
  })

  it('JCR-33: the slopes are cut to a plan that JCR-43 wrote one minute shorter, and the beta GRS opens the file', () => {
    const grs = { startSlopeCalendarDays: 1, finishSlopeCalendarDays: 1 }
    const { doc, tasks, notes } = converted(oldDocument(AROUND, [{ uid: 1, start: '2149-12-30', finish: '2149-12-31', grs }]))
    expect(tasks[0]?.['grs']).toMatchObject({ startSlopeElapsedMinutes: 1440, finishSlopeElapsedMinutes: 1439 })
    expect(notes).toHaveLength(2)
    expect(notes[1]).toBe(`${N7} (1)`)
    expect(betaOpenRefusals(afterJcs4(doc))).toEqual([])
  })

  it('JCR-33: the plan of a milestone without a time starts at the end of its day, so its slopes become 0', () => {
    const grs = { startSlopeCalendarDays: 1, finishSlopeCalendarDays: 1 }
    const { tasks, notes } = converted(oldDocument(OFFICE, [{ uid: 1, milestone: true, start: '2027-01-08', finish: '2027-01-08', grs }]))
    expect(tasks[0]?.['grs']).toMatchObject({ startSlopeElapsedMinutes: 0, finishSlopeElapsedMinutes: 0 })
    expect(notes).toHaveLength(1)
  })

  it('JCR-42: a stop that table 7 removes is not told as a written time', () => {
    const task = { uid: 1, start: '2027-01-06', finish: '2027-01-09T00:00:00', actualStart: '2027-01-06', stop: '2027-01-08', actualFinish: '2027-01-09T00:00:00' }
    expect(converted(oldDocument(AROUND, [task])).notes).toEqual([])
  })

  it.each<[string, Hours, Obj, unknown, unknown]>([
    ['a date with an offset', AROUND, {}, '2027-01-08+09:00', '2027-01-09T00:00:00'],
    ['a date with spaces around it', AROUND, {}, ' 2027-01-08 ', '2027-01-09T00:00:00'],
    ['a date with spaces that ends at the default finish time', OFFICE, {}, ' 2027-01-08 ', ' 2027-01-08 '],
    ['a day no one works, read with the usual working times', OFFICE, {}, '2027-01-09', '2027-01-09'],
    ['a day no one works in a week till 18:00', TILL_SIX, {}, '2027-01-09', '2027-01-09T18:00:00'],
    ['no default finish time, which is 17:00 (S-483)', AROUND, { defaultFinishTime: undefined }, '2027-01-08', '2027-01-09T00:00:00'],
    ['no default finish time in a week till 17:00', OFFICE, { defaultFinishTime: null }, '2027-01-08', '2027-01-08'],
    ['a default finish time after the working time', OFFICE, { defaultFinishTime: '18:00:00' }, '2027-01-08', '2027-01-08T17:00:00'],
    ['a finish of 00:00:00', AROUND, {}, '2027-01-08T00:00:00', '2027-01-08T00:00:00'],
    ['a day no calendar holds', AROUND, {}, '2027-02-30', '2027-02-30'],
    ['a day whose next day has a year of five digits', AROUND, {}, '9999-12-31', '9999-12-31'],
    ['no deadline', AROUND, {}, null, null],
  ])('JCR-42: %s', (_name, hours, project, deadline, written) => {
    const { doc, notes } = converted(oldDocument({ ...hours, project: { ...hours.project, ...project } }, [], {}, {
      tasks: [{ uid: 1, start: '2027-01-06T09:00:00', finish: '2027-01-07T17:00:00', deadline }],
    }))
    expect(doc['scheduleData'].tasks[0].deadline).toBe(written)
    expect(notes).toEqual(written === deadline ? [] : [`${N7} (1)`])
  })

  it('JCR-40: N7 and N8 follow N6', () => {
    const task = { uid: 1, start: '2027-01-06', finish: '2027-01-08', actualStart: '2027-01-06', stop: '2027-01-07', percentComplete: 5 }
    const { notes } = converted(oldDocument(AROUND, [task], { statusDate: '2027-01-07' }))
    expect(notes).toHaveLength(3)
    expect(notes[0]).toContain('the % Complete was different')
    expect(notes.slice(1)).toEqual([`${N7} (1)`, N8])
  })
})
