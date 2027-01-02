// File: cr-953-the-remaining-time-of-a-started-task.contract.test: CR-953 (JDG-4974) spec-only contract: a started, unfinished task has its planned time left while any is left, then the shorter of 1d and its planned length (T-313 BD-1, SCN-420 to SCN-424).

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { documentFromJson } from '../../src/adapter/document-codec/json-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import { estimatedFinishesOf } from '../../src/entity/document-model/schedule/delay-diagnosis'
import { diagnoseDelay, plannedLengthMinutesOf, workingCalendarOf, type DelayDiagnosisReport, type Task } from '../../src/entity/document-model/schedule/schedule'
import { taskGroupDocument, taskOf } from '../unit/cr-541-stage'
import { grsJsonFileOf } from '../fixtures/grs-json-file-document'
import { specTable, unbroken } from './spec-table'

const BD_1_TIME_LEFT =
  'タスクが着手済みで未完了で、計画期間 − 実績の期間が 0 より大きい間、`GRS` は診断に使う残りの期間を `計画期間 − 実績の期間` とすること（計画期間は `FR-012` の `IMPS-460`・`IMPS-461` の予定の期間、実績の期間は `FR-011`、単位は稼働時間の分）。'
const BD_1_USED_UP =
  'タスクが着手済みで未完了で、計画期間 − 実績の期間が 0 以下の間、`GRS` は診断に使う残りの期間を `min(1d, 計画期間)` とすること（`FR-054` の `1d`）。'
const SCENARIOS = readRepoFile(join(process.cwd(), 'docs', 'spec', '08-10-test.md'), 'utf8')

const UID = 953
const ROW_ID = '95300000-0000-4000-8000-000000000001'

// Why: June 2027 has Monday the 7th; the times below are the ones the scenarios print.
const june = (date: number, hhmm: string): string => `2027-06-${String(date).padStart(2, '0')}T${hhmm}:00`

// Why: workedTo is the last instant of the actual and the status date, so the diagnosis is made at the moment the work has reached.
interface Started {
  readonly start: string
  readonly finish: string
  readonly actualStart: string
  readonly workedTo: string
}

function documentOf(name: string, one: Started): Document {
  const raw = taskGroupDocument([{ id: ROW_ID, parentId: null }])
  raw['scheduleData'].project.statusDate = one.workedTo
  raw['scheduleData'].highestIssuedUid = 1000
  raw['scheduleData'].tasks = [
    taskOf(UID, { name, start: one.start, finish: one.finish, actualStart: one.actualStart, actualStop: one.workedTo, grs: { taskGroupId: ROW_ID } }),
  ]
  const decoded = documentFromJson(JSON.stringify(grsJsonFileOf(raw)))
  if (!decoded.ok) throw new Error(`premise: the schedule does not decode: ${JSON.stringify(decoded.faults).slice(0, 400)}`)
  return decoded.document
}

interface Answer {
  readonly estimatedFinish: string | undefined
  readonly internalDelayMinutes: number
  readonly endTaskDelayMinutes: number | undefined
  readonly isBottleneck: boolean
}

// Spec: BD-1, DQ-1, DQ-3
// Why: the report names DQ-3 only for a bottleneck, and one minute already makes one (S-397), so an absent row reads as 0.
function answerOf(name: string, one: Started): Answer {
  const document = documentOf(name, one)
  const report: DelayDiagnosisReport = diagnoseDelay(document, workingCalendarOf(document.scheduleData))
  const bottleneck = report.bottlenecks.find((row) => row.taskUid === UID)
  return {
    estimatedFinish: estimatedFinishesOf(report).get(UID),
    internalDelayMinutes: bottleneck?.internalDelayMinutes ?? 0,
    endTaskDelayMinutes: report.endTaskDelays.find((row) => row.taskUid === UID)?.endTaskDelayMinutes,
    isBottleneck: bottleneck !== undefined,
  }
}

const MEETING = { start: june(7, '10:00'), finish: june(7, '10:30'), actualStart: june(7, '10:00') }
const DETAILED_DESIGN = { start: june(7, '08:00'), finish: june(9, '17:00'), actualStart: june(7, '08:00') }

describe('CR-953 -- the manuscript and the calendar these cases read', () => {
  it('T-313 BD-1 holds the two sentences of the time left', () => {
    const cell = unbroken(specTable('T-313').rows.find((row) => row.id === 'BD-1')?.by['何をするか'] ?? '')
    expect(cell).toContain(BD_1_TIME_LEFT)
    expect(cell).toContain(BD_1_USED_UP)
    expect(cell).not.toContain('max(1d')
  })

  it.each(['SCN-420', 'SCN-421', 'SCN-422', 'SCN-423', 'SCN-424'])('%s is a scenario of the specification', (id) => {
    expect(SCENARIOS).toContain(`Scenario: ${id} `)
  })

  it('the calendar works Monday to Friday, 08:00-12:00 and 13:00-17:00, and a day is 480 minutes', () => {
    const { scheduleData } = documentOf('Meeting', { ...MEETING, workedTo: june(7, '10:10') })
    const calendar = (scheduleData.calendars ?? []).find((one) => one.uid === scheduleData.project?.calendarUid)
    const working = (calendar?.weekDays ?? []).filter((day) => day.dayWorking === true)
    expect(working.map((day) => day.dayType)).toEqual([2, 3, 4, 5, 6])
    const within = workingCalendarOf(scheduleData)
    const plannedMinutes = (start: string, finish: string): number | null =>
      plannedLengthMinutesOf(within, { ...(scheduleData.tasks ?? [])[0], start, finish } as Task)
    expect(plannedMinutes(june(7, '00:00'), june(7, '08:00'))).toBe(0)
    expect(plannedMinutes(june(7, '08:00'), june(7, '12:00'))).toBe(240)
    expect(plannedMinutes(june(7, '12:00'), june(7, '13:00'))).toBe(0)
    expect(plannedMinutes(june(7, '13:00'), june(7, '17:00'))).toBe(240)
    expect(plannedMinutes(june(7, '17:00'), june(7, '23:59'))).toBe(0)
    expect(scheduleData.project?.minutesPerDay ?? 480).toBe(480)
  })
})

describe('CR-953 -- the time left of a started, unfinished task (BD-1)', () => {
  // Spec: SCN-420
  it('SCN-420 Given the 30-minute "Meeting" worked for 10 minutes When the delay is diagnosed at 10:10 Then 20 minutes are left, it ends at 10:30 with no delay of its own, and it is no bottleneck', () => {
    expect(answerOf('Meeting', { ...MEETING, workedTo: june(7, '10:10') }))
      .toEqual({ estimatedFinish: june(7, '10:30'), internalDelayMinutes: 0, endTaskDelayMinutes: 0, isBottleneck: false })
  })

  // Spec: SCN-421
  it('SCN-421 Given the 30-minute "Meeting" still open at 11:15 When the delay is diagnosed Then its planned 30 minutes are left, not one day: it ends at 11:45 with a delay of its own of 75 minutes', () => {
    expect(answerOf('Meeting', { ...MEETING, workedTo: june(7, '11:15') }))
      .toEqual({ estimatedFinish: june(7, '11:45'), internalDelayMinutes: 75, endTaskDelayMinutes: 75, isBottleneck: true })
  })

  // Spec: SCN-424
  it('SCN-424 Given the 30-minute "Meeting" that used up exactly its 30 minutes at 10:30 When the delay is diagnosed Then its planned 30 minutes are left: it ends at 11:00 with a delay of its own of 30 minutes', () => {
    expect(answerOf('Meeting', { ...MEETING, workedTo: june(7, '10:30') }))
      .toEqual({ estimatedFinish: june(7, '11:00'), internalDelayMinutes: 30, endTaskDelayMinutes: 30, isBottleneck: true })
  })

  // Spec: SCN-422
  it('SCN-422 Given the three-day "Detailed design" with 1200 of its 1440 minutes worked When the delay is diagnosed Then 240 minutes are left, less than one day: it ends on its planned finish with no delay of its own, and it is no bottleneck', () => {
    expect(answerOf('Detailed design', { ...DETAILED_DESIGN, workedTo: june(9, '12:00') }))
      .toEqual({ estimatedFinish: june(9, '17:00'), internalDelayMinutes: 0, endTaskDelayMinutes: 0, isBottleneck: false })
  })

  // Spec: SCN-423
  it('SCN-423 Given the three-day "Detailed design" still open after 1920 minutes When the delay is diagnosed Then one day is left: it ends on 2027-06-11 17:00 with a delay of its own of 960 minutes', () => {
    expect(answerOf('Detailed design', { ...DETAILED_DESIGN, workedTo: june(10, '17:00') }))
      .toEqual({ estimatedFinish: june(11, '17:00'), internalDelayMinutes: 960, endTaskDelayMinutes: 960, isBottleneck: true })
  })
})

// Spec: BD-1
// Why: a task on schedule ends on its planned finish however little is left, which hides a wrong rest; these start late, so the estimate is the status date plus the rest.
describe('CR-953 -- the edge between time left and time used up, read where the planned finish cannot hide the rest', () => {
  const LATE_MEETING = { ...MEETING, actualStart: june(7, '14:00') }
  const LATE_DAY = { start: june(7, '08:00'), finish: june(7, '17:00'), actualStart: june(8, '08:00') }

  it.each([
    { what: '10 of 30 minutes worked', task: LATE_MEETING, workedTo: june(7, '14:10'), left: 20, ends: june(7, '14:30') },
    { what: '29 of 30 minutes worked', task: LATE_MEETING, workedTo: june(7, '14:29'), left: 1, ends: june(7, '14:30') },
    { what: '30 of 30 minutes worked', task: LATE_MEETING, workedTo: june(7, '14:30'), left: 30, ends: june(7, '15:00') },
    { what: '31 of 30 minutes worked', task: LATE_MEETING, workedTo: june(7, '14:31'), left: 30, ends: june(7, '15:01') },
    { what: '479 of 480 minutes worked', task: LATE_DAY, workedTo: june(8, '16:59'), left: 1, ends: june(8, '17:00') },
    { what: '480 of 480 minutes worked', task: LATE_DAY, workedTo: june(8, '17:00'), left: 480, ends: june(9, '17:00') },
  ])('Given a late start and $what When the delay is diagnosed Then $left minutes are left and the task ends at $ends', ({ task, workedTo, ends }) => {
    expect(answerOf('Late', { ...task, workedTo }).estimatedFinish).toBe(ends)
  })
})
