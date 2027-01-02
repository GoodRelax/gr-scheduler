// File: t-423-t-424-the-diagnosis-reads-days-dates-and-words.contract.test: Contract cases for tables T-423 and T-424 (with T-310 VC-7): day comparisons, done, stages, words and amounts.

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

import { documentFromJson } from '../../src/adapter/document-codec/json-codec'
import { delayReportTableRows } from '../../src/adapter/screen-renderer/delay-diagnosis-report'
import type { Document } from '../../src/entity/document-model/document/document'
import { diagnoseDelay, progressStatus, workingCalendarOf, type DelayDiagnosisReport } from '../../src/entity/document-model/schedule/schedule'
import { actualToPlannedDurationPercent } from '../../src/use-case/edit-document/actual-to-planned-duration-percent'
import { estimatedFinishesOf } from '../../src/entity/document-model/schedule/delay-diagnosis'
import { taskGroupDocument, taskOf } from '../unit/cr-541-stage'
import { grsJsonFileOf } from '../fixtures/grs-json-file-document'
import { findingReasonRowOfName } from './cr-919-rows-of-names'
import { BEFORE_ALL, FINISH_OF, START_OF, documentOf as documentInRows } from './cr-731-stage'

type Loose = Record<string, unknown>

const FS = 1
const GROUP = '00000001-0000-4000-8000-000000000000'

const at = (day: string, hour: number, minute = 0): string => `${day}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00`
const after = (uid: number): Loose => ({ predecessorUid: uid, type: FS, linkLag: 0, lagFormat: 7 })

// Why: one task group on the template calendar (Monday to Friday, 08:00-12:00 and 13:00-17:00, nothing in May 2027).
function documentOf(statusDate: string, tasks: readonly Loose[], settings: Loose = {}): Document {
  const raw = taskGroupDocument([{ id: GROUP, parentId: null }], settings)
  raw.scheduleData.project.statusDate = statusDate
  raw.scheduleData.highestIssuedUid = 1000
  raw.scheduleData.tasks = tasks.map((task) => ({ ...task, grs: { ...(task['grs'] as Loose), taskGroupId: GROUP } }))
  const decoded = documentFromJson(JSON.stringify(grsJsonFileOf(raw)))
  if (!decoded.ok) throw new Error(`the schedule does not decode: ${JSON.stringify(decoded.faults)}`)
  return decoded.document
}

const diagnose = (document: Document): DelayDiagnosisReport =>
  diagnoseDelay(document, workingCalendarOf(document.scheduleData))

const count = (report: DelayDiagnosisReport, row: string, uid: number): number =>
  report.findings.filter((one) => findingReasonRowOfName(one.findingReason) === row && one.taskUid === uid).length

const WORDS = JSON.parse(readFileSync(resolve('docs/spec/_source/display-words.json'), 'utf8')) as Record<string, unknown>

// Spec: T-347
// Why: the report words are kept by part name in the dictionary; this finds the one entry of the given part.
function wordOf(part: string): { ja: string; en: string } {
  const found: Array<{ ja: string; en: string }> = []
  const walk = (node: unknown): void => {
    if (Array.isArray(node)) node.forEach(walk)
    else if (node !== null && typeof node === 'object') {
      const entry = node as Record<string, unknown>
      if (entry['part'] === part && typeof entry['text'] === 'object') found.push(entry['text'] as { ja: string; en: string })
      Object.values(entry).forEach(walk)
    }
  }
  walk(WORDS)
  if (found.length !== 1) throw new Error(`the dictionary holds ${found.length} entries of part ${part}`)
  return found[0]!
}

function reasonOf(document: Document, uid: number): string {
  const rows = delayReportTableRows(diagnose(document), document.scheduleData, document.documentSettings!, {
    word: '',
    isAsShown: false,
    language: 'ja',
  })
  const row = rows.find((one) => one.key === uid)
  if (row === undefined) throw new Error(`the report has no row for task ${uid}`)
  return row.cells.find((one) => one.column === 'DT-7')?.text ?? ''
}

const DAY = '2027-05-21'
const STATUS_AT_NOON = at(DAY, 12)

describe('T-423 IMPS-578 -- VC-4, VC-11 and VC-12 compare by day, not by instant', () => {
  // Spec: IMPS-578
  it('VC-4: a milestone whose start and finish fall on one day at two times is no contradiction; on two days it is', () => {
    const milestone = (finish: string): Document =>
      documentOf(STATUS_AT_NOON, [taskOf(1, { milestone: true, start: at('2027-05-10', 8), finish })])
    expect(count(diagnose(milestone(at('2027-05-10', 17))), 'VC-4', 1)).toBe(0)
    expect(count(diagnose(milestone(at('2027-05-11', 17))), 'VC-4', 1)).toBe(1)
  })

  // Spec: IMPS-578
  it('VC-11: a parent whose planned ends fall on the days of the child ends at other times is no contradiction', () => {
    const family = (childFinish: string): Document =>
      documentOf(STATUS_AT_NOON, [
        taskOf(1, { start: at('2027-05-03', 8), finish: at('2027-05-07', 17) }),
        taskOf(2, { start: at('2027-05-03', 9), finish: childFinish, parentTaskUid: 1 }),
      ])
    expect(count(diagnose(family(at('2027-05-07', 16))), 'VC-11', 1)).toBe(0)
    expect(count(diagnose(family(at('2027-05-06', 17))), 'VC-11', 1)).toBe(1)
  })

  // Spec: IMPS-578
  it('VC-12: a parent whose actual ends fall on the days of the child actual ends at other times is no contradiction', () => {
    const family = (childActualFinish: string): Document =>
      documentOf(STATUS_AT_NOON, [
        taskOf(1, { start: at('2027-05-03', 8), finish: at('2027-05-07', 17), actualStart: at('2027-05-03', 8), actualFinish: at('2027-05-07', 17) }),
        taskOf(2, { start: at('2027-05-03', 8), finish: at('2027-05-07', 17), actualStart: at('2027-05-03', 10), actualFinish: childActualFinish, parentTaskUid: 1 }),
      ])
    expect(count(diagnose(family(at('2027-05-07', 15))), 'VC-12', 1)).toBe(0)
    expect(count(diagnose(family(at('2027-05-06', 17))), 'VC-12', 1)).toBe(1)
  })
})

describe('T-423 IMPS-580 -- VS-5 compares an actual date with the status date by day', () => {
  // Spec: IMPS-580
  it('an actual end later on the status day is not after the status date; one on the next working day is', () => {
    const started = (actualStop: string): Document =>
      documentOf(STATUS_AT_NOON, [taskOf(1, { start: at('2027-05-17', 8), finish: at('2027-05-28', 17), actualStart: at('2027-05-17', 8), actualStop })])
    expect(count(diagnose(started(at(DAY, 17))), 'VS-5', 1)).toBe(0)
    expect(count(diagnose(started(at('2027-05-24', 17))), 'VS-5', 1)).toBe(1)
  })
})

describe('T-423 IMPS-583 -- VO-1 and VO-2 read "before the status date" by day', () => {
  // Spec: IMPS-583
  it('VO-1: a start earlier on the status day is not yet an omission; a start the day before is', () => {
    const unstarted = (start: string): Document => documentOf(STATUS_AT_NOON, [taskOf(1, { start, finish: at('2027-05-28', 17) })])
    expect(count(diagnose(unstarted(at(DAY, 8))), 'VO-1', 1)).toBe(0)
    expect(count(diagnose(unstarted(at('2027-05-20', 8))), 'VO-1', 1)).toBe(1)
  })

  // Spec: VO-2, T-019
  // Why: VO-2 is retired by CR-949.
  it('VO-2 is retired: a started task past its finish draws no VO-2, on the status day or the day before', () => {
    const started = (finish: string): Document =>
      documentOf(STATUS_AT_NOON, [taskOf(1, { start: at('2027-05-17', 8), finish, actualStart: at('2027-05-17', 8), actualStop: at('2027-05-17', 17) })])
    expect(count(diagnose(started(at(DAY, 10))), 'VO-2', 1)).toBe(0)
    expect(count(diagnose(started(at('2027-05-20', 17))), 'VO-2', 1)).toBe(0)
  })
})

describe('T-423 IMPS-566 -- the actual to planned duration percent does not make a task done', () => {
  // Why: the percent is counted from the dates (UF-75), so an actual stop on the planned finish makes it 100.
  const withHundred = (document: Document, uid: number): Document => ({
    ...document,
    scheduleData: {
      ...document.scheduleData,
      tasks: (document.scheduleData.tasks ?? []).map((task) => (task.uid === uid ? { ...task, actualStop: task.finish } : task)),
    },
  })

  // Spec: IMPS-566, FR-012
  it('a started task at 100 without actualFinish is still in progress, not finished', () => {
    const document = documentOf(STATUS_AT_NOON, [taskOf(1, { start: at('2027-05-10', 8), finish: at('2027-05-14', 17), actualStart: at('2027-05-10', 8), actualStop: at('2027-05-11', 17) })])
    const atHundred = withHundred(document, 1)
    const task = atHundred.scheduleData.tasks![0]!
    expect(actualToPlannedDurationPercent(workingCalendarOf(atHundred.scheduleData), task)).toBe(100)
    expect(progressStatus(task)).toBe('inProgress')
  })

  // Spec: IMPS-566
  it('a child at 100 without actualFinish is not a done child, so its open parent draws no VC-10', () => {
    const family = (secondChild: Loose): Document =>
      documentOf(STATUS_AT_NOON, [
        taskOf(1, { start: at('2027-05-03', 8), finish: at('2027-05-14', 17), actualStart: at('2027-05-03', 8), actualStop: at('2027-05-14', 17) }),
        taskOf(2, { start: at('2027-05-03', 8), finish: at('2027-05-07', 17), actualStart: at('2027-05-03', 8), actualFinish: at('2027-05-07', 17), parentTaskUid: 1 }),
        taskOf(3, { start: at('2027-05-10', 8), finish: at('2027-05-14', 17), actualStart: at('2027-05-10', 8), parentTaskUid: 1, ...secondChild }),
      ])
    expect(count(diagnose(family({ actualFinish: at('2027-05-14', 17) })), 'VC-10', 1), 'premise: two done children draw VC-10').toBe(1)
    expect(count(diagnose(withHundred(family({ actualStop: at('2027-05-11', 17) }), 3)), 'VC-10', 1)).toBe(0)
  })
})

describe('T-310 VC-7 (retired by CR-949) -- an unstarted task with a stop or a resume date never reaches the diagnosis', () => {
  // Spec: VC-7, T-019, IMPS-388, RS-120
  // Why: such a GRS JSON is refused as a whole, so VC-7 has nothing left to find.
  it.each([
    ['a stop', { actualStop: at('2027-05-12', 17) }],
    ['a resume date', { plannedResume: at('2027-05-24', 8), isSuspended: true }],
  ] as const)('unstarted with %s: the document is refused by table T-019', (_name, extra) => {
    expect(() => documentOf(STATUS_AT_NOON, [taskOf(1, { start: at('2027-05-24', 8), finish: at('2027-05-28', 17), ...extra })])).toThrow(
      /matches no progress status/,
    )
  })

  it('unstarted with neither: no VC-7 finding', () => {
    const document = documentOf(STATUS_AT_NOON, [taskOf(1, { start: at('2027-05-24', 8), finish: at('2027-05-28', 17) })])
    expect(count(diagnose(document), 'VC-7', 1)).toBe(0)
  })
})

// Why: DT-7 tells an omission as the finding pattern of the dictionary, the aspect first; each row of T-312 has its own aspect word (BGQA106).
describe('T-423 IMPS-569 / IMPS-581 -- an omission other than VO-5 is told by the aspect word of its own row', () => {
  const ASPECT_OF: Readonly<Record<string, string>> = {
    'VO-1': '実績開始が入力されていない',
    'VO-3': '後続が着手しているのに、実績終了が入力されていない',
    'VO-4': '親タスクが 1 つに決まらない',
  }
  const aspectOf = (reason: string): string => {
    const [head] = wordOf('finding').ja.split('{aspect}')
    const [, tail] = wordOf('finding').ja.split('{aspect}')
    const between = (tail ?? '').split('{values}')[0] ?? ''
    return reason.slice((head ?? '').length).split(between)[0] ?? ''
  }

  // Spec: IMPS-569, IMPS-581
  it('VO-1 (no actualStart after the start) is told as exactly its own aspect word', () => {
    const document = documentOf(STATUS_AT_NOON, [taskOf(1, { start: at('2027-05-17', 8), finish: at('2027-05-28', 17) })])
    expect(count(diagnose(document), 'VO-1', 1), 'premise: VO-1 stands').toBe(1)
    expect(aspectOf(reasonOf(document, 1))).toBe(ASPECT_OF['VO-1'])
  })

  // Spec: VO-2, T-019
  // Why: VO-2 is retired by CR-949; a started task holds actualStop or actualFinish, so the dictionary keeps no aspect for it.
  it('VO-2 (retired) draws no finding on a started task past its finish', () => {
    const document = documentOf(STATUS_AT_NOON, [
      taskOf(1, { start: at('2027-05-10', 8), finish: at('2027-05-14', 17), actualStart: at('2027-05-10', 8), actualStop: at('2027-05-12', 17) }),
    ])
    expect(count(diagnose(document), 'VO-2', 1)).toBe(0)
  })

  // Spec: IMPS-569, IMPS-581
  it('VO-3 (an FS successor started, the predecessor has no actualFinish) is told as exactly its own aspect word', () => {
    const document = documentOf(STATUS_AT_NOON, [
      taskOf(1, { start: at('2027-05-03', 8), finish: at('2027-05-07', 17), actualStart: at('2027-05-03', 8), actualStop: at('2027-05-07', 17) }),
      taskOf(2, { start: at('2027-05-10', 8), finish: at('2027-05-28', 17), actualStart: at('2027-05-10', 8), actualStop: at('2027-05-20', 17), predecessorLinks: [after(1)] }),
    ])
    expect(count(diagnose(document), 'VO-3', 1), 'premise: VO-3 stands on the predecessor').toBe(1)
    expect(aspectOf(reasonOf(document, 1))).toBe(ASPECT_OF['VO-3'])
  })

  // Spec: IMPS-569, IMPS-581, VO-4
  it('VO-4 (the row above holds a bar the task does not fit in, so no parent stands) is told as exactly its own aspect word', () => {
    const document = documentInRows([
      { uid: 1, start: START_OF('2027-05-10'), finish: FINISH_OF('2027-05-14') },
      { uid: 2, start: START_OF('2027-05-10'), finish: FINISH_OF('2027-05-12'), parent: 1 },
      { uid: 3, start: START_OF('2027-05-11'), finish: FINISH_OF('2027-05-14'), derivedUnder: 2 },
    ], { statusDate: BEFORE_ALL })
    expect(count(diagnose(document), 'VO-4', 3), 'premise: VO-4 stands').toBe(1)
    expect(aspectOf(reasonOf(document, 3))).toBe(ASPECT_OF['VO-4'])
  })

  // Spec: IMPS-581
  it('VO-5 is told by none of the four aspect words', () => {
    const document = documentOf(STATUS_AT_NOON, [
      taskOf(1, { start: at('2027-05-03', 8), finish: at('2027-05-07', 17), actualStart: at('2027-05-03', 8), actualFinish: at('2027-05-07', 17) }),
      taskOf(2, { milestone: true, start: at('2027-05-24', 17), finish: at('2027-05-24', 17), predecessorLinks: [after(1)] }),
    ])
    expect(count(diagnose(document), 'VO-5', 2), 'premise: VO-5 stands on the milestone').toBe(1)
    expect(count(diagnose(document), 'VO-1', 2), 'premise: no other omission on the milestone').toBe(0)
    expect(reasonOf(document, 2)).not.toBe('')
    for (const aspect of Object.values(ASPECT_OF)) expect(reasonOf(document, 2)).not.toContain(aspect)
  })
})

// Why: A started late and alone: planned 05-03..05-07 (2400 min), done 05-03..05-05 (1440 min), status 05-10 10:00.
// BD-1 puts its finish at 05-10 10:00 + 960 working minutes = 05-12 10:00, so DQ-3 and its push-out are 1080 minutes.
const LATE_ALONE: Loose = { start: at('2027-05-03', 8), finish: at('2027-05-07', 17), actualStart: at('2027-05-03', 8), actualStop: at('2027-05-05', 17) }
const STATUS_AT_TEN = at('2027-05-10', 10)

describe('T-424 IMPS-589 / IMPS-593 -- the four stages run in order, and only BD-1 sets the estimated finish', () => {
  // Spec: IMPS-589
  it('BD-1 estimates A, BD-2 carries it to the unstarted B, BD-3 lays the delay on A, BD-4 pushes out from A only', () => {
    const document = documentOf(STATUS_AT_TEN, [
      taskOf(1, { name: 'A', ...LATE_ALONE }),
      taskOf(2, { name: 'B', start: at('2027-05-10', 8), finish: at('2027-05-14', 17), predecessorLinks: [after(1)] }),
    ])
    const report = diagnose(document)
    const a = report.bottlenecks.find((one) => one.taskUid === 1)
    expect(a, 'A is the bottleneck').toBeDefined()
    expect(a!.internalDelayMinutes).toBe(1080)
    expect(a!.delayContributionMinutes).toBe(1080)
    expect(report.bottlenecks.some((one) => one.taskUid === 2), 'B is only swept along').toBe(false)
    expect(report.endTaskDelays.find((one) => one.taskUid === 2)?.endTaskDelayMinutes).toBe(1080)
    expect(estimatedFinishesOf(report).get(1)).toBe(at('2027-05-12', 10))
    expect(estimatedFinishesOf(report).get(2)).toBe(at('2027-05-19', 10))
  })

  // Spec: IMPS-593
  it('a started successor keeps its BD-1 estimate however late its FS predecessor runs', () => {
    const successor = taskOf(2, { name: 'B', start: at('2027-05-03', 8), finish: at('2027-05-14', 17), actualStart: at('2027-05-03', 8), actualStop: at('2027-05-07', 17), predecessorLinks: [after(1)] })
    const withPredecessor = (predecessor: Loose): Document => documentOf(STATUS_AT_TEN, [taskOf(1, { name: 'A', ...predecessor }), successor])
    const onTime = estimatedFinishesOf(diagnose(withPredecessor({ start: at('2027-04-26', 8), finish: at('2027-04-30', 17), actualStart: at('2027-04-26', 8), actualFinish: at('2027-04-30', 17) }))).get(2)
    const late = estimatedFinishesOf(diagnose(withPredecessor({ start: at('2027-04-26', 8), finish: at('2027-04-30', 17), actualStart: at('2027-04-26', 8), actualStop: at('2027-04-27', 17) }))).get(2)
    expect(onTime).toBe(at('2027-05-17', 10))
    expect(late).toBe(onTime)
  })
})

describe('T-424 IMPS-603 -- the quantities are shown in the TX-8 form', () => {
  const told = (isTimeOfDayVisible: boolean): string =>
    reasonOf(documentOf(STATUS_AT_TEN, [taskOf(1, { name: 'A', ...LATE_ALONE })], { isTimeOfDayVisible }), 1)

  // Spec: IMPS-603
  it('without the time of day the 1080 minutes are told as 3 working days, the part day rounded up', () => {
    const expected = wordOf('bottleneck').ja.replace('{days}', '3').replace('{inherited}', '0').replace('{own}', '3').replace('{ends}', '1')
    expect(told(false)).toBe(expected)
  })

  // Spec: IMPS-603
  it('with the time of day the same minutes are told in the TX-10 spelling with the word that carries no unit', () => {
    const expected = wordOf('bottleneckWhenTimeShown').ja.replace('{amount}', '2d 2h').replace('{inherited}', '0h').replace('{own}', '2d 2h').replace('{ends}', '1')
    expect(told(true)).toBe(expected)
  })
})
