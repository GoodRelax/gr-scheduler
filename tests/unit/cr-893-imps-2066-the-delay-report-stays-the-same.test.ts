// File: cr-893-imps-2066-the-delay-report-stays-the-same.test: CR-893 / IMPS-2066: the faster Delay Diagnosis gives, letter for letter, the report and fix rows recorded before CR-893.

import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import {
  diagnoseDelay,
  proposeDelayFixes,
  ringMembersOf,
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
// each answer that moved is recorded as before, after and the finish-side 00:00:00 that moved it.
// Why: CR-949 renamed stop to actualStop; the measuring records and the ten-times digest equal the old ones translated name for name.
// Why: CR-949 retired VO-2 and renamed the progress keys, so the seed digests were recorded again; the rest of each answer is unchanged.
// Why: some started seed Tasks hold neither actualStop nor actualFinish: the diagnosis reads them, though T-019 would not open them.
// Why: CR-953 (JDG-4974) changed the time left of BD-1; 38 seed digests were recorded again after every moved answer was traced to that rule.
// Why: CR-954 (AV-22) took the table number out of the failure texts, so only that prefix left the 16 records of a stopped diagnosis.
// Why: CR-958 (IMPS-767, BGQA148 question 2 = a) reads a date-only finish at the default finish time; 40 seed digests were recorded again, each
// answer that moved is in cr-958-moved-delay-reports.json. The measuring records, whose texts all hold a time, did not move.
// Why: CR-1003 (VS-6, BGQA193 question 1) compares progress points as instants and holds the allowed amount as days and minutes. The old and the
// new code answered every document here alike but for the VS-6 findings; each one that moved is in cr-1003-moved-delay-reports.json.
interface MeasuringRecords {
  readonly statusDateShiftedByDays: Readonly<Record<string, string>>
  readonly fixRows: { readonly noneChecked: string; readonly everyRowChecked: string }
}

interface DigestRecords {
  readonly measuringDocumentTimesTen: string
  readonly seeds: Readonly<Record<string, string>>
  readonly seedsBeforeCr940: Readonly<Record<string, string>>
  readonly seedsBeforeCr958: Readonly<Record<string, string>>
  readonly seedsBeforeCr1003: Readonly<Record<string, string>>
}

interface MovedAnswer { readonly what: string; readonly before: string; readonly after: string; readonly reason: readonly string[] }

interface MovedRecords { readonly seeds: readonly { readonly seed: number; readonly moves: readonly MovedAnswer[] }[] }

const MEASURING_RECORDS = JSON.parse(readFileSync('tests/fixtures/cr-893-measuring-document-reports.json', 'utf8')) as MeasuringRecords
const DIGEST_RECORDS = JSON.parse(readFileSync('tests/fixtures/cr-893-delay-report-digests.json', 'utf8')) as DigestRecords
const MOVED_RECORDS = JSON.parse(readFileSync('tests/fixtures/cr-940-moved-delay-reports.json', 'utf8')) as MovedRecords

interface MovedAgainRecords { readonly seeds: readonly { readonly seed: number; readonly moves: readonly Omit<MovedAnswer, 'reason'>[] }[] }

const MOVED_BY_CR958 = JSON.parse(readFileSync('tests/fixtures/cr-958-moved-delay-reports.json', 'utf8')) as MovedAgainRecords

const MOVED_BY_CR1003 = JSON.parse(readFileSync('tests/fixtures/cr-1003-moved-delay-reports.json', 'utf8')) as MovedAgainRecords

const VS_6_ANSWER = /^finding T\d+ parentProgressPointOutsideLeafDescendants$/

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

// Why: one readable answer per key, so a moved answer reads as its value before and after.
const answersOf = (outcome: string): ReadonlyMap<string, string> => {
  if (outcome.startsWith('{"failure"')) return new Map([['failure', (JSON.parse(outcome) as { failure: string }).failure]])
  const report = JSON.parse(outcome) as DelayDiagnosisReport & { readonly estimatedFinishes: readonly [number, string][] }
  const answers = new Map<string, string>()
  for (const one of report.delays) answers.set(`delay T${one.taskUid}`, `${one.progressStatus} ${one.delayWorkingDays}`)
  for (const one of report.findings) {
    const key = `finding T${one.taskUid} ${one.findingReason}`
    let named = key
    for (let count = 2; answers.has(named); count += 1) named = `${key} #${count}`
    answers.set(named, JSON.stringify(one.values))
  }
  for (const [uid, text] of report.estimatedFinishes) answers.set(`estimate T${uid}`, text)
  for (const one of report.endTaskDelays) answers.set(`end T${one.taskUid}`, String(one.endTaskDelayMinutes))
  for (const one of report.bottlenecks) answers.set(`bottleneck T${one.taskUid}`, `${one.internalDelayMinutes}/${one.delayContributionMinutes}`)
  return answers
}

const dayBefore = (text: string): string => {
  const day = new Date(`${text.slice(0, 10)}T00:00:00Z`)
  day.setUTCDate(day.getUTCDate() - 1)
  return day.toISOString().slice(0, 10)
}

const heldAt = (name: string, text: string | null | undefined): readonly string[] =>
  typeof text === 'string' && AT_MIDNIGHT.test(text) ? [`${name} ${text} ends ${dayBefore(text)}`] : []

// Spec: WT-2, WT-4, WT-5, FR-054
// Why: the finish-side 00:00:00 that can move the answer: the status date, or a column of a Task the answer names.
const reasonOf = (scheduleData: ScheduleData, moved: MovedAnswer): readonly string[] => {
  const named = new Set([Number(/T(\d+)/.exec(moved.what)?.[1])])
  for (const text of [moved.before, moved.after].filter((one) => one.startsWith('{'))) {
    for (const [key, value] of Object.entries(JSON.parse(text) as Record<string, unknown>)) if (key.endsWith('TaskUid')) named.add(value as number)
  }
  return [...heldAt('statusDate', scheduleData.project?.statusDate), ...(scheduleData.tasks ?? []).filter((task) => named.has(task.uid)).flatMap((task) =>
    (['finish', 'actualFinish', 'actualStop', 'deadline', ...(task.milestone === true ? ['start', 'actualStart', 'plannedResume'] as const : [])] as const)
      .flatMap((column) => heldAt(`T${task.uid}.${column}`, task[column])))]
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

// Spec: VC-1, VC-2, MR-10
/** @purity non-pure */
it('ringMembersOf separates multi-task rings from self dependencies and downstream tasks', () => {
  const first = 11
  const second = 12
  const downstream = 13
  const selfDependent = 14
  const isolated = 15
  const tasks = [first, second, downstream, selfDependent, isolated].map((uid) => ({ uid }))
  const successorsOf = new Map<number, readonly number[]>([
    [first, [first, second]],
    [second, [first, downstream]],
    [downstream, []],
    [selfDependent, [selfDependent]],
    [isolated, []],
  ])
  expect(ringMembersOf(tasks, successorsOf)).toEqual(new Set([first, second]))
  expect(ringMembersOf([], new Map())).toEqual(new Set())
})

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
  it('Given the seeded documents whose digest differs from its record before CR-940 When the delay is diagnosed Then each moved answer is the recorded answer after CR-940, and a finish-side 00:00:00 moved it', () => {
    const moved = SEEDS.filter((seed) => DIGEST_RECORDS.seedsBeforeCr958[String(seed)] !== DIGEST_RECORDS.seedsBeforeCr940[String(seed)])
    expect(MOVED_RECORDS.seeds.map((one) => one.seed)).toEqual(moved)
    expect(Object.keys(DIGEST_RECORDS.seedsBeforeCr940)).toEqual(Object.keys(DIGEST_RECORDS.seeds))
    for (const { seed, moves } of MOVED_RECORDS.seeds) {
      const document = seededDocument(seed)
      const answers = answersOf(outcomeOf(document))
      const movedAgain = new Map(MOVED_BY_CR958.seeds.find((one) => one.seed === seed)?.moves.map((one) => [one.what, one]))
      const movedLast = new Map(MOVED_BY_CR1003.seeds.find((one) => one.seed === seed)?.moves.map((one) => [one.what, one]))
      expect(moves.length, `premise: seed ${seed} records a move`).toBeGreaterThan(0)
      for (const one of moves) {
        expect(one.before, `seed ${seed} ${one.what}: premise`).not.toBe(one.after)
        const again = movedAgain.get(one.what)
        expect(again?.before ?? one.after, `seed ${seed} ${one.what}: CR-958 moves the answer CR-940 left`).toBe(one.after)
        const last = movedLast.get(one.what)
        expect(last?.before ?? one.after, `seed ${seed} ${one.what}: CR-1003 moves the answer CR-940 left`).toBe(one.after)
        expect(answers.get(one.what) ?? '-', `seed ${seed} ${one.what}`).toBe(last?.after ?? again?.after ?? one.after)
        expect(reasonOf(document.scheduleData, one), `seed ${seed} ${one.what}`).toEqual(one.reason)
        expect(one.reason.length, `seed ${seed} ${one.what}: a reason`).toBeGreaterThan(0)
      }
    }
  })

  // Spec: IMPS-767
  // Why: BGQA148 question 2 = a: a finish-side date without a time reads at the default finish time (17:00 here), as MS Project does, no longer
  // at the end of the day's last span, so only a document that holds one can move, and no late day moves.
  it('Given the seeded documents whose digest differs from its record before CR-958 When the delay is diagnosed Then each moved answer is the recorded one, and only a finish-side date without a time moved it', () => {
    const isDateOnly = (text: string | null | undefined): boolean => typeof text === 'string' && text.length === 10
    const holdsDateOnlyFinish = (seed: number): boolean => (seededDocument(seed).scheduleData.tasks ?? []).some((task) =>
      [task.finish, task.actualFinish, task.actualStop, ...(task.milestone === true ? [task.start, task.actualStart, task.plannedResume] : [])].some(isDateOnly))
    const moved = SEEDS.filter((seed) => DIGEST_RECORDS.seedsBeforeCr1003[String(seed)] !== DIGEST_RECORDS.seedsBeforeCr958[String(seed)])
    expect(MOVED_BY_CR958.seeds.map((one) => one.seed)).toEqual(moved)
    expect(moved.filter((seed) => !holdsDateOnlyFinish(seed))).toEqual([])
    for (const { seed, moves } of MOVED_BY_CR958.seeds) {
      const answers = answersOf(outcomeOf(seededDocument(seed)))
      expect(moves.length, `premise: seed ${seed} records a move`).toBeGreaterThan(0)
      for (const one of moves) {
        expect(one.before, `seed ${seed} ${one.what}: premise`).not.toBe(one.after)
        expect(answers.get(one.what) ?? '-', `seed ${seed} ${one.what}`).toBe(one.after)
        expect(one.what.startsWith('delay '), `seed ${seed} ${one.what}: no late day moves`).toBe(false)
      }
    }
  })

  // Spec: VS-6, IMPS-571
  it('Given the seeded documents whose digest differs from its record before CR-1003 When the delay is diagnosed Then each moved answer is the recorded one, and every one is a VS-6 finding', () => {
    const moved = SEEDS.filter((seed) => DIGEST_RECORDS.seeds[String(seed)] !== DIGEST_RECORDS.seedsBeforeCr1003[String(seed)])
    expect(MOVED_BY_CR1003.seeds.map((one) => one.seed)).toEqual(moved)
    for (const { seed, moves } of MOVED_BY_CR1003.seeds) {
      const answers = answersOf(outcomeOf(seededDocument(seed)))
      expect(moves.length, `premise: seed ${seed} records a move`).toBeGreaterThan(0)
      for (const one of moves) {
        expect(one.what, `seed ${seed}`).toMatch(VS_6_ANSWER)
        expect(one.before, `seed ${seed} ${one.what}: premise`).not.toBe(one.after)
        expect(answers.get(one.what) ?? '-', `seed ${seed} ${one.what}`).toBe(one.after)
      }
    }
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
