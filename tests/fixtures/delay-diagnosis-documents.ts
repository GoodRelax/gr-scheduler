// File: delay-diagnosis-documents: CR-893 / IMPS-2066: the documents whose Delay Diagnosis reports were recorded before the calculation was made faster.

import { readFileSync } from 'node:fs'

import type {
  DelayDiagnosisReport,
  PredecessorLink,
  ScheduleData,
  Task,
  TaskGroup,
  WeekDay,
  WorkingTime,
} from '../../src/entity/document-model/schedule/schedule'
import { heldDocumentOf } from './grs-json-file-document'

// Trap: the records hold digests of reports built from these documents; a change here breaks every digest, and
// recording the reports again from the new code is not the way back to green (CR-893 section 5).
export interface DiagnosedFixture {
  readonly scheduleData: ScheduleData
  readonly documentSettings?: { readonly delayDiagnosisSettings?: { readonly parentChildTaskProgressGapTolerance?: { readonly workingDays: number; readonly minutes: number } } }
}

export type MeasuringDocument = DiagnosedFixture & Readonly<Record<string, unknown>>

/** @purity non-pure */
export function measuringDocument(): MeasuringDocument {
  return heldDocumentOf(JSON.parse(readFileSync('tests/fixtures/measuring-document.json', 'utf8'))) as MeasuringDocument
}

const MINUTES_PER_DAY = 1440
const MILLISECONDS_PER_MINUTE = 60_000

/** @purity pure */
function textOfMinute(minute: number, dateOnly: boolean): string {
  const text = new Date(minute * MILLISECONDS_PER_MINUTE).toISOString().slice(0, 19)
  return dateOnly ? text.slice(0, 10) : text
}

/** @purity pure */
function minuteOfText(text: string): number {
  return Date.parse(`${text.length === 10 ? `${text}T00:00:00` : text}Z`) / MILLISECONDS_PER_MINUTE
}

// Why: the status date moved by whole days keeps its time of day, so only the day the report reads from changes.
/** @purity pure */
export function withStatusDateShifted(document: MeasuringDocument, days: number): MeasuringDocument {
  const project = document.scheduleData.project ?? {}
  const statusDate = project.statusDate
  if (statusDate === undefined) throw new Error('the measuring document carries no status date')
  const shifted = textOfMinute(minuteOfText(statusDate) + days * MINUTES_PER_DAY, false)
  return { ...document, scheduleData: { ...document.scheduleData, project: { ...project, statusDate: shifted } } }
}

const COPY_UID_STEP = 100_000

// Why: the stand-in for MC-14 until its generator exists (CR-893 section 7): the measuring document laid down ten
// times, each copy's uids moved by 100000 x its number and its task group ids marked with "-<number>".
/** @purity pure */
export function measuringDocumentTimesTen(document: MeasuringDocument): MeasuringDocument {
  const tasks: Task[] = []
  const taskGroups: TaskGroup[] = []
  for (let copy = 0; copy < 10; copy += 1) {
    const step = COPY_UID_STEP * copy
    const groupId = (id: string): string => `${id}-${copy}`
    for (const task of document.scheduleData.tasks ?? []) {
      tasks.push({
        ...task,
        uid: task.uid + step,
        ...(task.parentTaskUid === undefined ? {} : { parentTaskUid: task.parentTaskUid + step }),
        ...(task.predecessorLinks === undefined ? {}
          : { predecessorLinks: task.predecessorLinks.map((link) => ({ ...link, predecessorUid: link.predecessorUid + step })) }),
        grs: { ...task.grs, taskGroupId: groupId(task.grs.taskGroupId) },
      })
    }
    for (const group of document.scheduleData.taskGroups ?? []) {
      taskGroups.push({
        ...group,
        id: groupId(group.id),
        ...(group.parentTaskGroupId === undefined ? {} : { parentTaskGroupId: groupId(group.parentTaskGroupId) }),
        ...(group.representativeTaskUid === undefined ? {} : { representativeTaskUid: group.representativeTaskUid + step }),
      })
    }
  }
  return { ...document, scheduleData: { ...document.scheduleData, tasks, taskGroups } }
}

// Why: a seeded generator (mulberry32), so a seed names one document for good.
/** @purity non-pure */
function randomOf(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let mixed = state
    mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1)
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61)
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4_294_967_296
  }
}

interface Pick {
  readonly chance: (probability: number) => boolean
  readonly int: (from: number, to: number) => number
  readonly one: <T>(values: readonly T[]) => T
}

/** @purity non-pure */
function pickOf(seed: number): Pick {
  const next = randomOf(seed)
  /** @purity non-pure */
  const int = (from: number, to: number): number => from + Math.floor(next() * (to - from + 1))
  return {
    chance: (probability) => next() < probability,
    int,
    one: (values) => {
      const value = values[int(0, values.length - 1)]
      if (value === undefined) throw new Error('nothing to pick from')
      return value
    },
  }
}

// Why: the three windows the documents stand in: an ordinary year, and the two ends of the accepted range (S-119, S-120).
const WINDOWS = { ordinary: '2026-03-02', nearFirst: '1984-01-09', nearLast: '2149-09-15' } as const

const STYLE = { taskShape: 'rectangle' } as unknown as Task['grs']['style']

/** @purity non-pure */
function workingTimesOf(pick: Pick): readonly WorkingTime[] | undefined {
  if (pick.chance(0.6)) return undefined
  return pick.one([
    [{ fromTime: '09:00:00', toTime: '12:00:00' }, { fromTime: '13:00:00', toTime: '18:00:00' }],
    [{ fromTime: '07:30:00', toTime: '16:00:00' }],
    [{ fromTime: '22:00:00', toTime: '00:00:00' }],
  ])
}

/** @purity non-pure */
function weekDaysOf(pick: Pick, isWorkless: boolean): readonly WeekDay[] {
  return ([1, 2, 3, 4, 5, 6, 7] as const).map((dayType) => {
    const dayWorking = !isWorkless && (dayType === 1 || dayType === 7 ? pick.chance(0.15) : pick.chance(0.9))
    const workingTimes = dayWorking ? workingTimesOf(pick) : undefined
    return workingTimes === undefined ? { dayType, dayWorking } : { dayType, dayWorking, workingTimes }
  })
}

interface Window {
  readonly base: number
  readonly text: (minute: number) => string
}

/** @purity non-pure */
function exceptionsOf(pick: Pick, window: Window): NonNullable<NonNullable<ScheduleData['calendars']>[number]['exceptions']> {
  const count = pick.int(0, 4)
  return Array.from({ length: count }, (_, at) => {
    const from = window.base + pick.int(0, 80) * MINUTES_PER_DAY
    const dayWorking = pick.chance(0.4)
    const workingTimes = dayWorking ? workingTimesOf(pick) : undefined
    const type = pick.one([1, 1, 9, 2] as const)
    return {
      name: `Exception ${at}`,
      fromDate: textOfMinute(from, false),
      toDate: textOfMinute(from + pick.int(0, 3) * MINUTES_PER_DAY + MINUTES_PER_DAY - 1, false),
      dayWorking,
      type,
      ...(type === 1 && pick.chance(0.2) ? { period: 2 } : {}),
      ...(workingTimes === undefined ? {} : { workingTimes }),
    }
  })
}

const LINK_TYPES = [0, 1, 1, 1, 2, 3] as const

/** @purity non-pure */
function linkOf(pick: Pick, predecessorUid: number): PredecessorLink {
  const type = pick.one(LINK_TYPES)
  if (pick.chance(0.5)) return { predecessorUid, type }
  const lag = pick.one([0, 4800, -4800, 9600, -14400, 2400, 300, 7])
  const lagFormat = pick.one([7, 5, 3, 8, 19] as const)
  return { predecessorUid, type, linkLag: lag, lagFormat }
}

/** @purity non-pure */
function datedTaskOf(pick: Pick, window: Window, uid: number, taskGroupId: string, statusMinute: number): Task {
  const isMilestone = pick.chance(0.2)
  const startDay = pick.int(0, 70)
  const start = window.base + startDay * MINUTES_PER_DAY + pick.one([480, 480, 0, 540, 1020])
  const finish = isMilestone ? start + pick.one([0, 0, 0, 540]) : start + pick.int(0, 12) * MINUTES_PER_DAY + pick.one([540, 0, -480])
  const dateOnly = pick.chance(0.25)
  const task: Record<string, unknown> = {
    uid,
    name: `Task ${uid}`,
    start: window.text(start).slice(0, dateOnly ? 10 : 19),
    finish: window.text(finish).slice(0, dateOnly ? 10 : 19),
    milestone: isMilestone,
    grs: { style: STYLE, taskGroupId },
  }
  if (pick.chance(0.55)) Object.assign(task, actualsOf(pick, window, start, statusMinute))
  // Why: GRS JSON holds no percent since CR-949; the draw stays, so every later pick of a seed is the same as before.
  if (pick.chance(0.05)) pick.int(1, 60)
  return task as unknown as Task
}

/** @purity non-pure */
function actualsOf(pick: Pick, window: Window, start: number, statusMinute: number): Record<string, unknown> {
  const actualStart = start + pick.int(-3, 6) * MINUTES_PER_DAY
  const shape = pick.int(0, 4)
  const values: Record<string, unknown> = { actualStart: window.text(actualStart) }
  // Why: the percent draw stays (CR-949 dropped the column), so the picks after it are the same as before.
  pick.int(1, 99)
  if (shape === 0) Object.assign(values, { actualFinish: window.text(actualStart + pick.int(0, 9) * MINUTES_PER_DAY + 540) })
  if (shape === 1) Object.assign(values, { actualStop: window.text(Math.min(statusMinute, actualStart + pick.int(1, 5) * MINUTES_PER_DAY)) })
  if (shape === 2) {
    Object.assign(values, {
      actualStop: window.text(actualStart + pick.int(1, 4) * MINUTES_PER_DAY + 540),
      plannedResume: window.text(statusMinute + pick.int(-2, 8) * MINUTES_PER_DAY + 480),
      isSuspended: true,
    })
    // Spec: PA-3
    // Why: the resumeValid draw stays, so later picks are unchanged; each suspension keeps its plannedResume as recorded.
    pick.chance(0.7)
  }
  if (shape === 3 && pick.chance(0.3)) Object.assign(values, { actualFinish: window.text(actualStart - MINUTES_PER_DAY) })
  return values
}

/** @purity non-pure */
function taskGroupsOf(pick: Pick): readonly TaskGroup[] {
  const groups: TaskGroup[] = [{ id: 'g0', name: 'Top' }]
  const count = pick.int(2, 6)
  for (let at = 1; at <= count; at += 1) {
    const parent = groups[pick.int(0, groups.length - 1)]
    groups.push({ id: `g${at}`, name: `Group ${at}`, ...(parent === undefined || pick.chance(0.15) ? {} : { parentTaskGroupId: parent.id }) })
  }
  return groups
}

// Why: a parent is stated only on a Task drawn on the task group above, as the import and the editor give them.
/** @purity non-pure */
function withParentsAndLinks(pick: Pick, tasks: readonly Task[], groups: readonly TaskGroup[]): readonly Task[] {
  const aboveOf = new Map(groups.map((group) => [group.id, group.parentTaskGroupId]))
  return tasks.map((task, at) => {
    const above = aboveOf.get(task.grs.taskGroupId)
    const parents = tasks.filter((one) => one.grs.taskGroupId === above && one.milestone !== true)
    const parent = parents.length > 0 && pick.chance(0.4) ? pick.one(parents) : undefined
    const links: PredecessorLink[] = []
    const linkCount = task.milestone === true && pick.chance(0.5) ? 0 : pick.int(0, 3)
    for (let count = 0; count < linkCount; count += 1) {
      const predecessor = pick.chance(0.85) ? tasks[pick.int(0, Math.max(0, at - 1))] : tasks[pick.int(0, tasks.length - 1)]
      if (predecessor !== undefined) links.push(linkOf(pick, predecessor.uid))
    }
    return {
      ...task,
      ...(parent === undefined ? {} : { parentTaskUid: parent.uid }),
      ...(links.length === 0 ? {} : { predecessorLinks: links }),
    }
  })
}

/** @purity pure */
function withoutLinks(task: Task): Task {
  const { predecessorLinks: _links, ...bare } = task
  return bare
}

// Spec: IMPS-2066, SCN-122
// Why: each seed draws the shapes the measuring document has too few of (CR-893 section 5); the test of IMPS-2066
// reads every shape off the documents, so a shape no seed draws turns that test red.
/** @purity non-pure */
export function seededDocument(seed: number): DiagnosedFixture {
  const pick = pickOf(seed)
  const windowKey = seed % 17 === 3 ? 'nearFirst' : seed % 17 === 11 ? 'nearLast' : 'ordinary'
  const base = minuteOfText(WINDOWS[windowKey])
  const window: Window = { base, text: (minute) => textOfMinute(minute, false) }
  const groups = taskGroupsOf(pick)
  const statusMinute = base + pick.int(10, 60) * MINUTES_PER_DAY + pick.one([1020, 0, 720])
  const isWorkless = seed % 41 === 7
  const count = pick.int(5, 24)
  const dated = Array.from({ length: count }, (_, at) =>
    datedTaskOf(pick, window, at + 1, pick.one(groups).id, statusMinute))
  const sameDay = dated.find((task) => task.milestone === true)
  const tasks = sameDay !== undefined && pick.chance(0.5)
    ? [...dated, withoutLinks({ ...sameDay, uid: count + 1, name: `Task ${count + 1}` })]
    : dated
  // Why: now and then one Task spans wider than the accepted range, so counting its length stops (DaySpanTooWide).
  const wide = seed % 53 === 19 ? [{ ...dated[0], uid: count + 2, name: 'Too wide', start: '1983-06-01T08:00:00', finish: '2150-06-01T17:00:00', milestone: false } as Task] : []
  const statusText = textOfMinute(statusMinute, pick.chance(0.2))
  const scheduleData: ScheduleData = {
    scheduleDataTimeZone: { utcOffset: '+00:00' },
    project: {
      name: `Seed ${seed}`,
      calendarUid: 1,
      weekStartDay: pick.one([0, 1] as const),
      statusDate: statusText,
      ...(pick.chance(0.2) ? { minutesPerDay: pick.one([420, 450, 600]) } : {}),
    },
    calendars: [{ uid: 1, name: 'Standard', isBaseCalendar: true, weekDays: weekDaysOf(pick, isWorkless), exceptions: exceptionsOf(pick, window) }],
    tasks: [...withParentsAndLinks(pick, tasks, groups), ...wide],
    taskGroups: groups,
  }
  return pick.chance(0.3)
    ? { scheduleData, documentSettings: { delayDiagnosisSettings: { parentChildTaskProgressGapTolerance: { workingDays: pick.int(0, 5), minutes: 0 } } } }
    : { scheduleData }
}

export const SEEDS: readonly number[] = Array.from({ length: 200 }, (_, at) => 893_000 + at)

// Why: the report as JSON, a Map as its [key, value] pairs in their order, so the order of the estimates is compared too.
/** @purity pure */
export function reportText(report: DelayDiagnosisReport): string {
  return JSON.stringify(report, (_, value: unknown) => (value instanceof Map ? [...(value as Map<unknown, unknown>)] : value))
}

// Why: a diagnosis that stops records the kind of failure and its words, never a report.
/** @purity non-pure */
export function outcomeText(diagnose: () => DelayDiagnosisReport): string {
  try {
    return reportText(diagnose())
  } catch (error) {
    if (!(error instanceof Error)) throw error
    return JSON.stringify({ failure: error.name, message: error.message })
  }
}
