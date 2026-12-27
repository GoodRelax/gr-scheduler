// CR-893 / IMPS-2066: the faster Delay Diagnosis gives, letter for letter, the report and fix rows recorded before CR-893.

import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import {
  diagnoseDelay,
  proposeDelayFixes,
  workingCalendarOf,
  type DelayDiagnosisReport,
  type DelayFixCheck,
  type ScheduleData,
} from '../../src/entity/document-model/schedule/schedule'
import {
  SEEDS,
  measuringDocument,
  measuringDocumentTimesTen,
  outcomeText,
  seededDocument,
  withStatusDateShifted,
  type DiagnosedFixture,
} from '../fixtures/delay-diagnosis-documents'

// Why: recorded from develop 73e9609b; CR-919 (JDG-3285, JDG-4842) renamed the report, so each record was written again only after
// the record of 73e9609b, translated name for name, equalled the new one.
// Trap: never record the reports again to make this green; a report that differs means the code is wrong (CR-893 section 5).
// Why: CR-940 (MSPDI, the owner's ruling) reads a finish-side 00:00:00 as the day before, so the seeds were recorded again;
// the records before CR-940 stay, and a test holds that every seed whose digest moved holds such a value.
interface MeasuringRecords {
  readonly statusDateShiftedByDays: Readonly<Record<string, string>>
  readonly fixRows: { readonly noneChecked: string; readonly everyRowChecked: string }
}

interface DigestRecords {
  readonly measuringDocumentTimesTen: string
  readonly seeds: Readonly<Record<string, string>>
  readonly seedsBeforeCr940: Readonly<Record<string, string>>
}

const MEASURING_RECORDS = JSON.parse(readFileSync('tests/fixtures/cr-893-measuring-document-reports.json', 'utf8')) as MeasuringRecords
const DIGEST_RECORDS = JSON.parse(readFileSync('tests/fixtures/cr-893-delay-report-digests.json', 'utf8')) as DigestRecords

const digestOf = (text: string): string => createHash('sha256').update(text).digest('hex')

const outcomeOf = (document: DiagnosedFixture): string =>
  outcomeText(() => diagnoseDelay(document, workingCalendarOf(document.scheduleData)))

// Why: a failure names the first letter that differs and the text around it, so the broken part of the report shows.
const firstDifferenceOf = (made: string, recorded: string): string => {
  let at = 0
  while (at < made.length && made[at] === recorded[at]) at += 1
  return at === made.length && at === recorded.length ? 'none' : `at ${at}: made ...${made.slice(at - 80, at + 80)}... recorded ...${recorded.slice(at - 80, at + 80)}...`
}

type FixedDocument = Parameters<typeof proposeDelayFixes>[0]

const AT_MIDNIGHT = /T00:00(:00)?$/

// Spec: WT-2, WT-4, WT-5, FR-054
// Why: the columns CR-940 reads on the finish side; a milestone's start side is its finish side.
const holdsFinishSideMidnight = (scheduleData: ScheduleData): boolean => {
  const isMidnight = (text: string | null | undefined): boolean => typeof text === 'string' && AT_MIDNIGHT.test(text)
  return isMidnight(scheduleData.project?.statusDate) || (scheduleData.tasks ?? []).some((task) =>
    [task.finish, task.actualFinish, task.stop, task.deadline, ...(task.milestone === true ? [task.start, task.actualStart, task.resume] : [])]
      .some(isMidnight))
}

const everyRowChecked = (rows: ReturnType<typeof proposeDelayFixes>): readonly DelayFixCheck[] =>
  rows.map((row) => ({ key: row.key, checked: true, choice: null, date: null }))

// Why: Kahn's order leaves a Task out only when the Task stands on a ring of links (VC-1) or links to itself (VC-2).
const hasRing = (tasks: NonNullable<ScheduleData['tasks']>): boolean => {
  const into = new Map(tasks.map((task) => [task.uid, (task.predecessorLinks ?? []).length]))
  const ready = tasks.filter((task) => into.get(task.uid) === 0).map((task) => task.uid)
  let taken = 0
  for (let uid = ready.pop(); uid !== undefined; uid = ready.pop()) {
    taken += 1
    for (const task of tasks) {
      for (const link of task.predecessorLinks ?? []) {
        if (link.predecessorUid !== uid) continue
        const left = (into.get(task.uid) ?? 0) - 1
        into.set(task.uid, left)
        if (left === 0) ready.push(task.uid)
      }
    }
  }
  return taken < tasks.length
}

// Why: the shapes CR-893 section 5 asks some seeded document to hold, read off the document itself.
const shapesOf = (scheduleData: ScheduleData): readonly string[] => {
  const tasks = scheduleData.tasks ?? []
  const links = tasks.flatMap((task) => task.predecessorLinks ?? [])
  const exceptions = (scheduleData.calendars ?? []).flatMap((calendar) => calendar.exceptions ?? [])
  const milestones = tasks.filter((task) => task.milestone === true)
  const shapes: Record<string, boolean> = {
    workingException: exceptions.some((one) => one.dayWorking === true),
    restException: exceptions.some((one) => one.dayWorking !== true),
    finishToFinish: links.some((link) => link.type === 0),
    startToFinish: links.some((link) => link.type === 2),
    negativeLag: links.some((link) => (link.linkLag ?? 0) < 0),
    dayLag: links.some((link) => link.lagFormat === 7 && (link.linkLag ?? 0) !== 0),
    dateWithoutTime: tasks.some((task) => task.start.length === 10 || task.finish.length === 10),
    milestonesOnOneDay: milestones.some((one) => milestones.some((other) => other !== one && other.finish === one.finish)),
    milestoneWithoutPredecessor: milestones.some((one) => (one.predecessorLinks ?? []).length === 0),
    taskWithoutStatedParent: tasks.some((task) => task.parentTaskUid === undefined),
    ringOfLinks: hasRing(tasks),
    nearTheFirstAcceptedDay: tasks.some((task) => task.start.startsWith('1984-0')),
    nearTheLastAcceptedDay: tasks.some((task) => task.start.startsWith('2149-1')),
    calendarWithoutWorkingDay: (scheduleData.calendars ?? []).some((calendar) => (calendar.weekDays ?? []).every((day) => day.dayWorking !== true)),
  }
  return Object.entries(shapes).filter(([, held]) => held).map(([name]) => name)
}

// Spec: IMPS-2066, SCN-122, FR-130, FR-155, NFR-016
describe('IMPS-2066 -- the Delay Diagnosis report is the report built without the indexes and the reads held per diagnosis', () => {
  const measuring = measuringDocument()

  it.each([-90, 0, 90])('Given the measuring document (MC-10) with its status date moved by %i days When the delay is diagnosed Then the report is the recorded report, letter for letter', (days) => {
    const made = outcomeOf(withStatusDateShifted(measuring, days))
    const recorded = MEASURING_RECORDS.statusDateShiftedByDays[String(days)] ?? ''
    expect(firstDifferenceOf(made, recorded)).toBe('none')
  })

  it('Given the measuring document When the fixes are proposed with no row checked and with every row checked Then the fix rows are the recorded rows, letter for letter', () => {
    const report = diagnoseDelay(measuring, workingCalendarOf(measuring.scheduleData)) as DelayDiagnosisReport
    const document = measuring as unknown as FixedDocument
    const noneChecked = proposeDelayFixes(document, report, [])
    const checked = proposeDelayFixes(document, report, everyRowChecked(noneChecked))
    expect(firstDifferenceOf(JSON.stringify(noneChecked), MEASURING_RECORDS.fixRows.noneChecked)).toBe('none')
    expect(firstDifferenceOf(JSON.stringify(checked), MEASURING_RECORDS.fixRows.everyRowChecked)).toBe('none')
  })

  it('Given the measuring document laid down ten times (10000 Tasks, the stand-in for MC-14) When the delay is diagnosed Then the report digest is the recorded digest', () => {
    expect(digestOf(outcomeOf(measuringDocumentTimesTen(measuring)))).toBe(DIGEST_RECORDS.measuringDocumentTimesTen)
  })

  it('Given 200 seeded small documents When the delay is diagnosed Then each report digest, or the failure that stops the diagnosis, is the recorded one', () => {
    const made = Object.fromEntries(SEEDS.map((seed) => {
      const outcome = outcomeOf(seededDocument(seed))
      return [String(seed), outcome.startsWith('{"failure"') ? outcome : digestOf(outcome)]
    }))
    expect(made).toEqual(DIGEST_RECORDS.seeds)
  })

  // Spec: IMPS-766, IMPS-909
  it('Given the 200 seeded documents When a digest differs from its record before CR-940 Then that document holds a finish-side 00:00:00', () => {
    const moved = SEEDS.filter((seed) => DIGEST_RECORDS.seeds[String(seed)] !== DIGEST_RECORDS.seedsBeforeCr940[String(seed)])
    expect(moved.length, 'premise: CR-940 moved some report').toBeGreaterThan(0)
    expect(moved.filter((seed) => !holdsFinishSideMidnight(seededDocument(seed).scheduleData))).toEqual([])
    expect(Object.keys(DIGEST_RECORDS.seedsBeforeCr940)).toEqual(Object.keys(DIGEST_RECORDS.seeds))
  })

  it('Given the 200 seeded documents When their shapes are read Then every shape CR-893 section 5 names is held by some document, and both kinds of failure are recorded', () => {
    const held = new Set(SEEDS.flatMap((seed) => shapesOf(seededDocument(seed).scheduleData)))
    expect([...held].sort()).toEqual([
      'calendarWithoutWorkingDay', 'dateWithoutTime', 'dayLag', 'finishToFinish', 'milestoneWithoutPredecessor', 'milestonesOnOneDay',
      'nearTheFirstAcceptedDay', 'nearTheLastAcceptedDay', 'negativeLag', 'restException', 'ringOfLinks', 'startToFinish',
      'taskWithoutStatedParent', 'workingException',
    ])
    const failures = Object.values(DIGEST_RECORDS.seeds).filter((one) => one.startsWith('{"failure"')).map((one) => (JSON.parse(one) as { failure: string }).failure)
    expect(new Set(failures)).toEqual(new Set(['NoWorkingDayReached', 'DaySpanTooWide']))
  })
})
