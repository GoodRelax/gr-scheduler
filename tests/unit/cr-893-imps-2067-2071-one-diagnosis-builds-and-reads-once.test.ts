// File: cr-893-imps-2067-2071-one-diagnosis-builds-and-reads-once.test: CR-893 / IMPS-2067, IMPS-2069 to IMPS-2071: one Delay Diagnosis builds the calendar index once and keeps nothing after.

import { describe, expect, it } from 'vitest'

import {
  diagnoseDelay,
  workingCalendarOf,
  workingSpansReader,
  type ScheduleData,
  type Task,
  type WorkingCalendar,
} from '../../src/entity/document-model/schedule/schedule'
import type { DelayFinding } from '../../src/entity/document-model/schedule/delay-diagnosis'
import { measuringDocument, reportText, type DiagnosedFixture } from '../fixtures/delay-diagnosis-documents'

const MEASURING = measuringDocument()

// Why: every build of the calendar index walks the exceptions with entries(), so the walks count the builds.
const withIndexBuildsCounted = (calendar: WorkingCalendar): { readonly calendar: WorkingCalendar; readonly builds: () => number } => {
  let walks = 0
  const exceptions = new Proxy([...calendar.exceptions], {
    get(target, key, receiver) {
      if (key === 'entries') walks += 1
      return Reflect.get(target, key, receiver)
    },
  })
  return { calendar: { ...calendar, exceptions }, builds: () => walks }
}

const findingsOf = (document: DiagnosedFixture, calendar = workingCalendarOf(document.scheduleData)): readonly DelayFinding[] => {
  const report = diagnoseDelay(document, calendar)
  if (!report.isDiagnosed) throw new Error('the document carries no status date')
  return report.findings
}

// Why: every read of a Task's planned finish goes through its finish key, so the reads of that key count the readings.
const withFinishReadsCounted = (tasks: readonly Task[]): { readonly tasks: readonly Task[]; readonly reads: () => number } => {
  let reads = 0
  const counted = tasks.map((task) => new Proxy(task, {
    get(target, key, receiver) {
      if (key === 'finish') reads += 1
      return Reflect.get(target, key, receiver)
    },
  }))
  return { tasks: counted, reads: () => reads }
}

const STYLE = { taskShape: 'rectangle' } as unknown as Task['grs']['style']

const taskOf = (uid: number, taskGroupId: string, start: string, finish: string, more: Partial<Task> = {}): Task =>
  ({ uid, name: `Task ${uid}`, start, finish, grs: { style: STYLE, taskGroupId }, ...more }) as Task

const scheduleOf = (tasks: readonly Task[], statusDate = '2026-06-30T17:00:00'): ScheduleData => ({
  scheduleDataTimeZone: { utcOffset: '+00:00' },
  project: { statusDate },
  taskGroups: [{ id: 'top' }, { id: 'below', parentTaskGroupId: 'top' }],
  tasks,
})

// Spec: IMPS-2067, IMPS-2071, NFR-016
describe('IMPS-2067 -- one Delay Diagnosis builds the index of the document calendar once', () => {
  it('Given the measuring document (MC-10) When the delay is diagnosed Then the calendar index is built as often as one reader of the calendar builds it', () => {
    const one = withIndexBuildsCounted(workingCalendarOf(MEASURING.scheduleData))
    workingSpansReader(one.calendar)
    const counted = withIndexBuildsCounted(workingCalendarOf(MEASURING.scheduleData))
    findingsOf(MEASURING, counted.calendar)
    expect(one.builds()).toBeGreaterThan(0)
    expect(counted.builds()).toBe(one.builds())
  })
})

// Spec: IMPS-2069, MP-1, MP-2, MP-3, NFR-016
describe('IMPS-2069 -- the predecessors of a milestone that has none are found from planned days read once per Task', () => {
  const milestonesOf = (count: number): readonly Task[] => Array.from({ length: count }, (_, at) =>
    taskOf(9000 + at, 'top', '2026-06-20T17:00:00', '2026-06-20T17:00:00', { milestone: true }))
  const finishReadsWith = (count: number): number => {
    const ordinary = withFinishReadsCounted((MEASURING.scheduleData.tasks ?? []).filter((task) => task.milestone !== true))
    const milestones = [...milestonesOf(count), ...(MEASURING.scheduleData.tasks ?? []).filter((task) => task.milestone === true)]
    findingsOf({ ...MEASURING, scheduleData: { ...MEASURING.scheduleData, tasks: [...ordinary.tasks, ...milestones] } })
    return ordinary.reads()
  }

  it('Given the measuring document When 40 more milestones with no predecessor stand at the top depth Then the planned finishes of the other Tasks are read as often as with 1 more', () => {
    expect(finishReadsWith(40)).toBe(finishReadsWith(1))
  })

  it('Given a milestone with no predecessor, an earlier milestone, two Tasks at its depth and one below When the milestone carries an actual finish Then VC-14 names the predecessors in the order of MP-3', () => {
    const tasks = [
      taskOf(1, 'below', '2026-05-01T08:00:00', '2026-06-05T17:00:00'),
      taskOf(2, 'top', '2026-06-02T08:00:00', '2026-06-04T17:00:00'),
      taskOf(3, 'top', '2026-06-10T17:00:00', '2026-06-10T17:00:00', { milestone: true, actualStart: '2026-06-10T17:00:00', actualFinish: '2026-06-10T17:00:00' }),
      taskOf(4, 'top', '2026-06-01T17:00:00', '2026-06-01T17:00:00', { milestone: true }),
      taskOf(5, 'top', '2026-06-03T08:00:00', '2026-06-08T17:00:00'),
    ]
    const vc14 = findingsOf({ scheduleData: scheduleOf(tasks) }).find((finding) => finding.findingReason === 'milestoneFinishedPredecessorUnfinished' && finding.taskUid === 3)
    expect(vc14?.values.predecessorUids).toEqual([4, 2, 5, 1])
  })
})

// Spec: IMPS-2070, VO-3, NFR-016
describe('IMPS-2070 -- VO-3 is answered from one index of the pairs and their link types', () => {
  it('Given a started milestone whose predecessors are 3000 open Tasks and an SS line from an open Task When the delay is diagnosed Then VO-3 names each FS predecessor once and not the SS one', () => {
    const peers = Array.from({ length: 3000 }, (_, at) => taskOf(at + 1, 'top', '2026-05-04T08:00:00', '2026-05-08T17:00:00'))
    const milestone = taskOf(5000, 'top', '2026-06-10T17:00:00', '2026-06-10T17:00:00', { milestone: true, actualStart: '2026-06-10T17:00:00' })
    const bySs = taskOf(5001, 'below', '2026-05-04T08:00:00', '2026-06-26T17:00:00', { actualStart: '2026-05-05T08:00:00', predecessorLinks: [{ predecessorUid: 5002, type: 3 }] })
    const ssOpen = taskOf(5002, 'below', '2026-05-04T08:00:00', '2026-06-26T17:00:00')
    const vo3 = findingsOf({ scheduleData: scheduleOf([...peers, milestone, bySs, ssOpen]) }).filter((finding) => finding.findingReason === 'successorStartedPredecessorUnfinished')
    expect(vo3.filter((finding) => finding.values.successorUid === 5000).map((finding) => finding.taskUid)).toEqual(peers.map((task) => task.uid))
    expect(vo3.some((finding) => finding.taskUid === 5002)).toBe(false)
  })
})

// Spec: IMPS-2071, IMPS-2066, NFR-016
describe('IMPS-2071 -- the indexes and reads of one diagnosis are not carried into the next', () => {
  it('Given a diagnosis of the measuring document When the document is replaced by one with the same date texts, a rest week and another status date Then its report is the report it gives on its own', () => {
    const calendar = MEASURING.scheduleData.calendars?.[0]
    const replaced: DiagnosedFixture = {
      ...MEASURING,
      scheduleData: {
        ...MEASURING.scheduleData,
        project: { ...MEASURING.scheduleData.project, statusDate: '2027-05-07T12:00:00' },
        calendars: calendar === undefined ? [] : [{
          ...calendar,
          exceptions: [...(calendar.exceptions ?? []), { name: 'Rest week', fromDate: '2027-04-26T00:00:00', toDate: '2027-04-30T23:59:00', dayWorking: false, type: 1 }],
        }],
      },
    }
    const diagnosed = (document: DiagnosedFixture): string => reportText(diagnoseDelay(document, workingCalendarOf(document.scheduleData)))
    const alone = diagnosed(replaced)
    const measured = diagnosed(MEASURING)
    expect(alone).not.toBe(measured)
    expect(diagnosed(replaced)).toBe(alone)
  })
})
