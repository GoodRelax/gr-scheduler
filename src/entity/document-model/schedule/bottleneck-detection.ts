// File: Schedule: the bottleneck detection (tables T-313, T-314, T-316), read off the facts UF-184 indexes: the walls that stop a delay, the flow of delay and its push-outs, and the diagnosis marks.
// @unit      UF-271   (docs/spec/05-07-design.md, table T-075)
// @component Schedule, layer documentModel (table T-062)
// @purity    pure

import { SETTINGS_CONSTANTS } from '../document-settings/document-settings'
import { MINUTES_PER_CALENDAR_DAY, daySerialOf, type CalendarDay } from './calendar-day'
import {
  FINISH_TO_FINISH,
  FINISH_TO_START,
  NO_ROWS,
  START_TO_FINISH,
  START_TO_START,
  bindsSuccessorStart,
  endsReaderOf,
  isBefore,
  isFinished,
  isStarted,
  laggedInstant,
  plannedInstants,
  type Bottleneck,
  type DelayContribution,
  type DelayDiagnosisReport,
  type DelayFinding,
  type DelayMarkerRow,
  type DiagnosisBlocker,
  type DiagnosisMark,
  type EndTaskDelay,
  type EndsReader,
  type Facts,
  type Flow,
  type Link,
  type PushOuts,
  type TaskDiagnosisMark,
  type Walls,
} from './delay-diagnosis'
import { progressStatus } from './progress-status'
import { taskMapOf, type ScheduleData, type Task } from './schedule'
import { isDelayed } from './task-delay'
import { dayOnSideReader, startSideOf } from './working-calendar'

// Spec: DW-1
/** @purity pure */
function downstreamOf(uid: number, successorsOf: ReadonlyMap<number, readonly number[]>): readonly number[] {
  const seen = new Set([uid])
  const reached: number[] = []
  /** @purity pure */
  const reach = (from: number): void => {
    for (const next of successorsOf.get(from) ?? []) {
      if (seen.has(next)) continue
      seen.add(next)
      reached.push(next)
    }
  }
  reach(uid)
  for (let index = 0; index < reached.length; index += 1) reach(reached[index] ?? uid)
  return reached
}

// Spec: IMPS-599, IMPS-1433, DW-1, DW-2
/** @purity pure */
export function wallsOf(facts: Facts, contradictions: readonly DelayFinding[]): Walls {
  const walls: DiagnosisBlocker[] = []
  const unreliable = new Set<number>()
  const cut = new Set<number>()
  const undiagnosable = new Set<number>()
  /** @purity pure */
  const mark = (row: DiagnosisBlocker['causeType'], causeUid: number, reach: readonly number[]): void => {
    const range = [causeUid, ...reach]
    // Why: DW-2 stops only the climb to an ancestor; the task's own values still compute, so it paints no purple and
    // its VO-4 finding is the mark (CR-863).
    if (row !== 'derivedParentUndetermined') for (const uid of range) unreliable.add(uid)
    walls.push({ causeType: row, causeTaskUid: causeUid, stoppedTaskCount: range.length, stoppedTaskUids: range })
  }
  for (const causeUid of new Set(contradictions.map((finding) => finding.taskUid))) {
    const reach = downstreamOf(causeUid, facts.successorsOf)
    for (const uid of [causeUid, ...reach]) cut.add(uid)
    mark('contradiction', causeUid, reach)
  }
  for (const [uid, derivation] of facts.derivations) {
    if (derivation.parentUid === null) mark('derivedParentUndetermined', uid, derivation.candidates)
  }
  for (const task of facts.tasks) {
    if (task.milestone !== true || (facts.linksOf.get(task.uid) ?? []).length > 0 || facts.originUids.has(task.uid)) continue
    undiagnosable.add(task.uid)
    mark('milestoneWithoutPredecessor', task.uid, [])
  }
  return { walls, unreliable, cut, undiagnosable }
}

/** @purity pure */
function flowOrder(facts: Facts, nodes: ReadonlySet<number>): readonly number[] {
  const into = new Map<number, number>()
  const out = new Map<number, number[]>()
  /** @purity pure */
  const edge = (from: number, to: number): void => {
    if (from === to || !nodes.has(from) || !nodes.has(to)) return
    into.set(to, (into.get(to) ?? 0) + 1)
    out.set(from, [...(out.get(from) ?? []), to])
  }
  for (const uid of nodes) {
    for (const link of facts.linksOf.get(uid) ?? []) edge(link.predecessorUid, uid)
    const parent = facts.parentOf.get(uid)
    if (parent !== undefined) edge(uid, parent)
  }
  const order: number[] = []
  const ready = [...nodes].filter((uid) => (into.get(uid) ?? 0) === 0)
  for (let at = ready.shift(); at !== undefined; at = ready.shift()) {
    order.push(at)
    for (const to of out.get(at) ?? []) {
      const left = (into.get(to) ?? 0) - 1
      into.set(to, left)
      if (left === 0) ready.push(to)
    }
  }
  return order
}

// Spec: BD-1, BD-2
/** @purity pure */
function laterInstant(a: number, b: number): number {
  return Math.max(a, b)
}

// Spec: BD-2
// Why: the predecessor's start is actualStart's once started, else its earliest start; its finish is BD-1's.
/** @purity pure */
function boundOf(facts: Facts, link: Link, flows: ReadonlyMap<number, Flow>, length: number): number | null {
  const predecessor = facts.byUid.get(link.predecessorUid)
  const flow = flows.get(link.predecessorUid)
  if (predecessor === undefined || flow === undefined) return null
  const began = isStarted(predecessor)
    ? (facts.onSide(predecessor.actualStart, startSideOf(predecessor)) ?? flow.earliestStart) : flow.earliestStart
  const lagged = (at: number): number => laggedInstant(facts.walk, at, link.lagMinutes ?? 0)
  const startFor = (last: number): number => facts.walk(last, -length)
  switch (link.linkType) {
    case FINISH_TO_START: return lagged(flow.estimatedFinish)
    case START_TO_START: return lagged(began)
    case FINISH_TO_FINISH: return startFor(lagged(flow.estimatedFinish))
    case START_TO_FINISH: return startFor(lagged(began))
    default: return null
  }
}

// Spec: BD-1, FR-011, IMPS-594
// Why: a started task without a stop has worked at least up to the FR-011 floor (S-129 working days).
/** @purity pure */
function remainingMinutesOf(facts: Facts, task: Task, actualStart: number, length: number): number {
  const floorEnd = task.milestone === true ? actualStart
    : facts.reader.instantAfter(actualStart, SETTINGS_CONSTANTS.actualInitialWorkingDays * facts.minutesPerDay)
  const actualLength = facts.reader.actualMinutes(actualStart, facts.onSide(task.actualStop, 'finish') ?? floorEnd)
  const plannedMinutesLeft = length - actualLength
  // Why: a task that used up its planned minutes is still not finished; its true rest is unknown, so the shorter of 1d (FR-054) and the plan stands in.
  return plannedMinutesLeft > 0 ? plannedMinutesLeft : Math.min(facts.minutesPerDay, length)
}

// Spec: BD-1, PS-4, WT-5
// Why: the work up to the status date's instant is already in the actual, so the remaining minutes run from it.
/** @purity pure */
function startedFinishOf(facts: Facts, task: Task, actualStart: number, finish: number, length: number): number {
  const remaining = remainingMinutesOf(facts, task, actualStart, length)
  const projected = facts.walk(facts.statusInstant, remaining)
  const resume = progressStatus(task) === 'suspendedWithResumeDate' ? facts.onSide(task.plannedResume, startSideOf(task)) : null
  const resumed = resume !== null && resume > facts.statusInstant
    ? laterInstant(projected, facts.walk(resume, remaining)) : projected
  return laterInstant(finish, resumed)
}

// Spec: BD-1, BD-2, IMPS-593
/** @purity pure */
function estimatedFinishOf(facts: Facts, task: Task, children: readonly Flow[],
                           earliestStart: number, finish: number, length: number): number {
  const childFinishes = children.map((flow) => flow.estimatedFinish)
  if (childFinishes.length > 0) return childFinishes.reduce(laterInstant)
  const actualFinish = isFinished(task) ? facts.onSide(task.actualFinish, 'finish') : null
  if (actualFinish !== null) return actualFinish
  const achieved = facts.onSide(facts.achievedOnOf.get(task.uid) ?? null, 'finish')
  if (achieved !== null) return achieved
  const actualStart = facts.onSide(task.actualStart, startSideOf(task))
  if (actualStart !== null) return startedFinishOf(facts, task, actualStart, finish, length)
  // Why: a task not started may start on the status date's own day (00:00), whose work is not in any actual yet.
  const statusDayStart = daySerialOf(facts.statusDate) * MINUTES_PER_CALENDAR_DAY
  return facts.walk(laterInstant(earliestStart, statusDayStart), length)
}

interface Bound {
  readonly link: Link
  readonly uid: number
  readonly at: number | null
}

// Spec: BD-2
// Why: a task that started was not held by an FS or SS bound later than its start; that wait is its own.
/** @purity pure */
function holdingBoundsOf(facts: Facts, task: Task, flows: ReadonlyMap<number, Flow>, length: number): readonly Bound[] {
  const actualStart = facts.onSide(task.actualStart, startSideOf(task))
  const isHeldBy = (bound: Bound): boolean =>
    actualStart === null || !bindsSuccessorStart(bound.link.linkType) || bound.at === null || actualStart >= bound.at
  return (facts.linksOf.get(task.uid) ?? [])
    .map((link) => ({ link, uid: link.predecessorUid, at: boundOf(facts, link, flows, length) }))
    .filter(isHeldBy)
}

// Spec: BD-2, BD-3, T-314, IMPS-590, IMPS-591, IMPS-595
/** @purity pure */
function flowOf(facts: Facts, task: Task, flows: ReadonlyMap<number, Flow>): Flow | null {
  const { start, finish } = plannedInstants(facts, task)
  const length = facts.reader.plannedLengthMinutes(task)
  if (start === null || finish === null || length === null) return null
  const bounds = holdingBoundsOf(facts, task, flows, length)
  // Why: a task not started is not pushed to the status date here; BD-1 counts that wait as its own delay.
  let earliestStart = start
  for (const bound of bounds) if (bound.at !== null) earliestStart = laterInstant(earliestStart, bound.at)
  const drivers = earliestStart > start ? bounds.filter((bound) => bound.at === earliestStart).map((bound) => bound.uid) : []
  const children = facts.childrenOf.get(task.uid) ?? []
  const childFlows = children.map((child) => flows.get(child.uid)).filter((flow): flow is Flow => flow !== undefined)
  const estimatedFinish = estimatedFinishOf(facts, task, childFlows, earliestStart, finish, length)
  const expected = facts.walk(earliestStart, length)
  return {
    earliestStart,
    estimatedFinish,
    dependencyDelayMinutes: facts.reader.minutesBetween(start, earliestStart),
    internalDelayMinutes: children.length > 0 ? 0 : Math.max(0, facts.reader.minutesBetween(expected, estimatedFinish)),
    drivers,
  }
}

// Spec: IMPS-599
/** @purity pure */
export function flowsOf(facts: Facts, cut: ReadonlySet<number>): ReadonlyMap<number, Flow> {
  const nodes = new Set(facts.tasks.filter((task) => !cut.has(task.uid)).map((task) => task.uid))
  const flows = new Map<number, Flow>()
  for (const uid of flowOrder(facts, nodes)) {
    const task = facts.byUid.get(uid)
    const flow = task === undefined ? null : flowOf(facts, task, flows)
    if (flow !== null) flows.set(uid, flow)
  }
  return flows
}

// Spec: BD-4
/** @purity pure */
function spreadFrom(terminalUid: number, delay: number, flows: ReadonlyMap<number, Flow>): ReadonlyMap<number, number> {
  const given = new Map<number, number>()
  const pending = [{ uid: terminalUid, left: delay }]
  for (let at = pending.pop(); at !== undefined; at = pending.pop()) {
    const flow = flows.get(at.uid)
    if (at.left <= 0 || given.has(at.uid) || flow === undefined) continue
    const share = Math.min(flow.internalDelayMinutes, at.left)
    given.set(at.uid, share)
    for (const driver of flow.drivers) pending.push({ uid: driver, left: at.left - share })
  }
  return given
}

// Spec: BD-4, DQ-4, DX-5, IMPS-590, IMPS-591
/** @purity pure */
export function pushOutsOf(facts: Facts, flows: ReadonlyMap<number, Flow>, undiagnosable: ReadonlySet<number>): PushOuts {
  const terminals: EndTaskDelay[] = []
  const totals = new Map<number, { minutes: number; reached: number }>()
  for (const task of facts.tasks) {
    const flow = flows.get(task.uid)
    const finish = facts.onSide(task.finish, 'finish')
    const isTerminal = task.milestone === true || (facts.successorsOf.get(task.uid) ?? []).length === 0
    if (flow === undefined || finish === null || undiagnosable.has(task.uid) || !isTerminal) continue
    const delay = Math.max(0, facts.reader.minutesBetween(finish, flow.estimatedFinish))
    const givenTo = [...spreadFrom(task.uid, delay, flows)]
      .filter(([, minutes]) => minutes > 0)
      .map(([uid, minutes]): DelayContribution => ({ taskUid: uid, delayContributionMinutes: minutes }))
    for (const share of givenTo) {
      const held = totals.get(share.taskUid) ?? { minutes: 0, reached: 0 }
      totals.set(share.taskUid, { minutes: held.minutes + share.delayContributionMinutes, reached: held.reached + 1 })
    }
    terminals.push({ taskUid: task.uid, taskName: task.name ?? null, endTaskDelayMinutes: delay, delayContributions: givenTo })
  }
  const quantities = facts.tasks.flatMap(/** @purity pure */ (task) => {
    const flow = flows.get(task.uid)
    if (flow === undefined || undiagnosable.has(task.uid)) return []
    const total = totals.get(task.uid) ?? { minutes: 0, reached: 0 }
    return [{
      taskUid: task.uid, taskName: task.name ?? null, dependencyDelayMinutes: flow.dependencyDelayMinutes,
      internalDelayMinutes: flow.internalDelayMinutes, delayContributionMinutes: total.minutes, reachedEndTaskCount: total.reached,
    }]
  })
  return { terminals, quantities }
}

/** @purity pure */
export function markerStatesOf(facts: Facts, unreliable: ReadonlySet<number>, bottlenecks: readonly Bottleneck[]): readonly TaskDiagnosisMark[] {
  const red = new Set(bottlenecks.map((one) => one.taskUid))
  const pink = new Set(bottlenecks.flatMap((one) => one.bottleneckAncestorTaskUids))
  return facts.tasks.flatMap(/** @purity pure */ (task): TaskDiagnosisMark[] => {
    const mark: DiagnosisMark | null = unreliable.has(task.uid) ? 'unreliable'
      : red.has(task.uid) ? 'bottleneck'
        : pink.has(task.uid) ? 'bottleneckPath'
          : isDelayed(task, facts.statusDate, facts.ends.day) ? 'delay' : null
    return mark === null ? [] : [{ taskUid: task.uid, diagnosisMark: mark }]
  })
}

const MARKER_ROW_OF_MARK: Readonly<Record<DiagnosisMark, DelayMarkerRow>> = {
  unreliable: 'DG-1',
  bottleneck: 'DG-2',
  bottleneckPath: 'DG-3',
  delay: 'DG-4',
}

// Spec: T-315, DG-1, DG-2, DG-3, DG-4, AV-31
// Why: the screen draws and words a mark by its row of table T-315; the Agent API answers with the name (JDG-4398).
/** @purity pure */
export function markerRowOf(mark: DiagnosisMark): DelayMarkerRow {
  return MARKER_ROW_OF_MARK[mark]
}

// Spec: FR-133, VO-1, IMPS-615, IMPS-617, IMPS-618, IMPS-619
/** @purity pure */
function isNotDueYet(ends: EndsReader, task: Task, statusDayOnSide: CalendarDay): boolean {
  return !isStarted(task) && isBefore(statusDayOnSide, ends.planned(task).start)
}

// Spec: FR-133, T-315, IMPS-615, IMPS-616, IMPS-620, IMPS-621, IMPS-623
// Why: only the drawn mark drops, so diagnosisMarks (DX-8) stays; DG-4 is left out, the geometry draws it as PM-4.
/** @purity pure */
export function diagnosedMarkerRowsOf(report: DelayDiagnosisReport, schedule: ScheduleData): ReadonlyMap<number, 'DG-1' | 'DG-2' | 'DG-3'> {
  const rows = new Map<number, 'DG-1' | 'DG-2' | 'DG-3'>()
  const ends = endsReaderOf(dayOnSideReader(schedule.project ?? {}))
  const statusDayOnSide = ends.day(report.statusDate, 'finish') ?? ends.day(report.statusDate, 'start')
  const pink = new Set(report.bottlenecks.flatMap((one) => one.bottleneckAncestorTaskUids))
  const byUid = taskMapOf(schedule.tasks ?? NO_ROWS)
  for (const { taskUid: uid, diagnosisMark } of report.diagnosisMarks) {
    const row = markerRowOf(diagnosisMark)
    if (row === 'DG-4') continue
    const task = byUid.get(uid)
    const isHeldBack = row !== 'DG-3' && statusDayOnSide !== null && task !== undefined && isNotDueYet(ends, task, statusDayOnSide)
    if (!isHeldBack) rows.set(uid, row)
    else if (pink.has(uid)) rows.set(uid, 'DG-3')
  }
  return rows
}
