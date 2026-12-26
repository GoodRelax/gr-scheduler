// File: Schedule: the Delay Diagnosis report, built from the progress checks, bottlenecks, unstated parents and milestones.
// @unit      UF-184  (docs/spec/05-07-design.md, table T-075)
// @component Schedule, layer documentModel (table T-062)
// @purity    pure
// Generated region at the end: docs/spec/_source/settings.json (table T-206). Do not edit by hand; npm run gen.

import { SETTINGS_CONSTANTS, SETTINGS_DEFAULTS, type DocumentSettings } from '../document-settings/document-settings'
import {
  MINUTES_PER_CALENDAR_DAY,
  calendarDaysBetween,
  compareDays,
  dayOf,
  serial,
  textOfDay,
  textOfInstant,
  type CalendarDay,
  type StoredText,
} from './calendar-day'
import { planActualState, progressPointDayOf } from './plan-actual-state'
import { taskMapOf, type PredecessorLink, type ScheduleData, type Task } from './schedule'
import { delayStart, delayWorkingDays, isDelayed, type DelayedProgressStatus } from './task-delay'
import {
  NoWorkingDayReached,
  TENTHS_OF_A_MINUTE,
  dayOnSideReader,
  minutesPerWorkingDayOf,
  projectOf,
  startSideOf,
  workingCalendarReaderOf,
  workingSpansReader,
  type DateTimeSide,
  type InstantOnSide,
  type MinuteSpan,
  type WorkingCalendar,
  type WorkingCalendarReader,
} from './working-calendar'

export type DelayMarkerRow = 'DG-1' | 'DG-2' | 'DG-3' | 'DG-4'
// Spec: AV-31, DG-1, DG-2, DG-3, DG-4
export type DiagnosisMark = 'unreliable' | 'bottleneck' | 'bottleneckPath' | 'delay'
// Spec: AV-30, DW-1, DW-2, DW-3
export type DiagnosisBlockerCause = 'contradiction' | 'derivedParentUndetermined' | 'milestoneWithoutPredecessor'
export type FindingKind = 'contradiction' | 'suspicion' | 'omission'

// Spec: AV-25, T-310, T-311, T-312, JDG-4475
// Why: the Agent API answers the name (JDG-3285); the row keys FINDING_LAYERS and the screen words; VC-13 has two names.
const FINDING_ROW_OF_REASON = {
  dependencyCycle: 'VC-1',
  selfDependency: 'VC-2',
  duplicateDependency: 'VC-3',
  milestoneStartDiffersFromFinish: 'VC-4',
  percentCompleteWithoutActualStart: 'VC-5',
  actualFinishWithoutActualStart: 'VC-6',
  stopOrResumeWithoutActualStart: 'VC-7',
  parentFinishedChildUnfinished: 'VC-9',
  childrenFinishedParentUnfinished: 'VC-10',
  parentPlanDatesDifferFromChildren: 'VC-11',
  parentActualDatesDifferFromChildren: 'VC-12',
  successorFinishedPredecessorUnfinished: 'VC-13',
  successorFinishedPredecessorNotStarted: 'VC-13',
  milestoneFinishedPredecessorUnfinished: 'VC-14',
  planDatesViolateDependency: 'VC-15',
  dependencyBetweenParentAndChild: 'VS-1',
  milestoneHasChildren: 'VS-2',
  successorStartedPredecessorNotStarted: 'VS-3',
  actualDatesViolateDependency: 'VS-4',
  actualDateAfterStatusDate: 'VS-5',
  parentProgressPointOutsideLeafDescendants: 'VS-6',
  actualStartMissing: 'VO-1',
  finishPassedWithoutActualFinishOrStop: 'VO-2',
  successorStartedPredecessorUnfinished: 'VO-3',
  derivedParentUndetermined: 'VO-4',
  milestoneAchievedWithoutActualFinish: 'VO-5',
} as const

export type FindingReason = keyof typeof FINDING_ROW_OF_REASON
export type FindingRow = (typeof FINDING_ROW_OF_REASON)[FindingReason]

export const FINDING_REASONS: readonly FindingReason[] = Object.keys(FINDING_ROW_OF_REASON) as FindingReason[]

// Spec: T-310, T-311, T-312, DX-3
/** @purity pure */
export function findingRowOf(reason: FindingReason): FindingRow {
  return FINDING_ROW_OF_REASON[reason]
}
export type FindingValue = string | number | boolean | null | readonly number[]
// Spec: AV-9, AV-25, AV-26, AV-27, AV-28, AV-29, AV-30, AV-31, AV-32, AV-33
export type FindingValues = Readonly<Record<string, FindingValue>>

export interface DelayFinding {
  readonly findingReason: FindingReason
  readonly findingType: FindingKind
  readonly fixStageIndex: number | null
  readonly taskUid: number
  readonly taskName: string | null
  readonly values: FindingValues
  readonly suggestedActualFinish: string | null
}

export interface DelayQuantities {
  readonly taskUid: number
  readonly taskName: string | null
  readonly dependencyDelayMinutes: number
  readonly internalDelayMinutes: number
  readonly delayContributionMinutes: number
  readonly reachedEndTaskCount: number
}

export interface Bottleneck extends DelayQuantities {
  readonly bottleneckAncestorTaskUids: readonly number[]
}

export interface EndTaskDelay {
  readonly taskUid: number
  readonly taskName: string | null
  readonly endTaskDelayMinutes: number
  readonly delayContributions: readonly DelayContribution[]
}

export interface DelayContribution {
  readonly taskUid: number
  readonly delayContributionMinutes: number
}

export interface DiagnosisBlocker {
  readonly causeType: DiagnosisBlockerCause
  readonly causeTaskUid: number
  readonly stoppedTaskCount: number
  readonly stoppedTaskUids: readonly number[]
}

export interface TaskDiagnosisMark {
  readonly taskUid: number
  readonly diagnosisMark: DiagnosisMark
}

export interface DerivedParentTask {
  readonly taskUid: number
  readonly parentTaskUid: number
}

export interface TaskDelay {
  readonly taskUid: number
  readonly progressStatus: DelayedProgressStatus
  readonly delayWorkingDays: number
}

// Why: the fields of AV-9 but fixProposals and fixLog, which the Agent API adds from the fix tables.
export interface DelayDiagnosticsReport {
  readonly isDiagnosed: boolean
  readonly statusDate: string | null
  readonly findings: readonly DelayFinding[]
  readonly bottlenecks: readonly Bottleneck[]
  readonly endTaskDelays: readonly EndTaskDelay[]
  readonly diagnosisBlockers: readonly DiagnosisBlocker[]
  readonly unreliableCount: number
  readonly diagnosisMarks: readonly TaskDiagnosisMark[]
  readonly finishedDelayContributions: readonly DelayQuantities[]
  readonly derivedParentTasks: readonly DerivedParentTask[]
  readonly delays: readonly TaskDelay[]
}

// Spec: DQ-1, DT-10
// Why: DQ-1 per Task beside DelayDiagnosticsReport, not in it: the Agent API answer keeps its fields (CR-856
// decision 7) and answeredDiagnosisOf drops this key; only the report table (T-347) reads it.
export interface EstimatedDelayDiagnosticsReport extends DelayDiagnosticsReport {
  readonly estimatedFinishes: ReadonlyMap<number, string>
}

const NO_ESTIMATED_FINISHES: ReadonlyMap<number, string> = new Map()

// Spec: DQ-1, DT-10
// Why: a report built by hand, or one not diagnosed, carries no estimate, so every DT-10 cell is empty.
/** @purity pure */
export function estimatedFinishesOf(report: DelayDiagnosticsReport): ReadonlyMap<number, string> {
  return 'estimatedFinishes' in report ? (report as EstimatedDelayDiagnosticsReport).estimatedFinishes : NO_ESTIMATED_FINISHES
}

const FINISH_TO_FINISH = 0
const FINISH_TO_START = 1
const START_TO_FINISH = 2
const START_TO_START = 3

type ScalarColumn = {
  [K in keyof Task]-?: NonNullable<Task[K]> extends string | number | boolean ? K : never
}[keyof Task]

// Why: the two groups the report reads, not a ScheduleDocument, whose component imports this one and would close a cycle.
interface DiagnosedDocument {
  readonly scheduleData: ScheduleData
  readonly documentSettings?: Pick<DocumentSettings, 'delayDiagnosisSettings'>
}

const NO_ROWS: readonly never[] = []

// Spec: S-487
/** @purity pure */
export function parentTaskProgressToleranceOf(settings: Pick<DocumentSettings, 'delayDiagnosisSettings'> | undefined): number {
  const held = settings?.delayDiagnosisSettings?.parentTaskProgressToleranceWorkingDays
  const fallback = SETTINGS_DEFAULTS['delayDiagnosisSettings.parentTaskProgressToleranceWorkingDays']
  return typeof held === 'number' ? held : typeof fallback === 'number' ? fallback : 0
}

/** @purity pure */
function membershipOf(schedule: ScheduleData): readonly { readonly taskUid: number; readonly taskGroupId: string }[] {
  return (schedule.tasks ?? NO_ROWS).map((task) => ({ taskUid: task.uid, taskGroupId: task.grs.taskGroupId }))
}

// Why: lagMinutes is null for a lag whose format FR-009 does not read; VC-15 skips it, BD-2 flows it as 0.
interface Link {
  readonly predecessorUid: number
  readonly linkType: number
  readonly lagMinutes: number | null
}

interface Ends {
  readonly start: CalendarDay | null
  readonly finish: CalendarDay | null
}

interface EndOfChildren {
  readonly text: string | null
  readonly day: CalendarDay | null
}

interface Instants {
  readonly start: number | null
  readonly finish: number | null
}

interface ParentDerivation {
  readonly parentUid: number | null
  readonly candidates: readonly number[]
}

interface Structure {
  readonly ends: EndsReader
  readonly tasks: readonly Task[]
  readonly byUid: ReadonlyMap<number, Task>
  readonly taskGroupDepthByTask: ReadonlyMap<number, number>
  readonly tasksAtDepth: ReadonlyMap<number, readonly Task[]>
  readonly parentRowOf: ReadonlyMap<number, readonly Task[]>
  readonly derivations: ReadonlyMap<number, ParentDerivation>
  readonly parentOf: ReadonlyMap<number, number>
}

export type WorkingTimeWalk = (from: number, minutes: number) => number

interface Facts extends Structure {
  readonly calendar: WorkingCalendar
  readonly reader: WorkingCalendarReader
  readonly onSide: InstantOnSide
  readonly walk: WorkingTimeWalk
  readonly minutesPerDay: number
  readonly statusDate: CalendarDay
  // Why: the day VS-5, VO-1 and VO-2 compare by (FR-054, WT-4); the delay days still count from statusDate.
  readonly statusDayOnSide: CalendarDay
  readonly statusInstant: number
  readonly explicitChildrenOf: ReadonlyMap<number, readonly Task[]>
  readonly childrenOf: ReadonlyMap<number, readonly Task[]>
  readonly linksOf: ReadonlyMap<number, readonly Link[]>
  readonly successorsOf: ReadonlyMap<number, readonly number[]>
  readonly finishToStartPredecessorsOf: ReadonlyMap<number, ReadonlySet<number>>
  readonly achievedOnOf: ReadonlyMap<number, string>
  readonly originUids: ReadonlySet<number>
}

// Why: instants and working minutes (FR-054); the quantities are counted in minutes, never in days.
interface Flow {
  readonly earliestStart: number
  readonly estimatedFinish: number
  readonly inheritedDelayMinutes: number
  readonly selfDelayMinutes: number
  readonly drivers: readonly number[]
}

interface Walls {
  readonly walls: readonly DiagnosisBlocker[]
  readonly unreliable: ReadonlySet<number>
  readonly cut: ReadonlySet<number>
  readonly undiagnosable: ReadonlySet<number>
}

interface PushOuts {
  readonly terminals: readonly EndTaskDelay[]
  readonly quantities: readonly DelayQuantities[]
}

// Spec: IMPS-565, IMPS-566
/** @purity pure */
function isFinished(task: Task): boolean {
  return planActualState(task) === 'finished'
}

/** @purity pure */
function isStarted(task: Task): boolean {
  return planActualState(task) !== 'notStarted'
}

// Spec: VC-13, VO-1, T-018
// Why: a link binds one end of the predecessor to one end of the successor; SS and SF bind the predecessor's start.
/** @purity pure */
function hasBindingEndHappened(predecessor: Task, linkType: number): boolean {
  const bindsByStart = linkType === START_TO_START || linkType === START_TO_FINISH
  return bindsByStart ? isStarted(predecessor) : isFinished(predecessor)
}

// Spec: VC-13, AV-25
// Why: FS and FF bind the predecessor's finish, SS and SF its start; VC-13 names the two apart.
/** @purity pure */
function bindsPredecessorFinish(linkType: number): boolean {
  return linkType !== START_TO_START && linkType !== START_TO_FINISH
}

// Spec: VS-3, VO-1, BD-2
/** @purity pure */
function bindsSuccessorStart(linkType: number): boolean {
  return linkType === FINISH_TO_START || linkType === START_TO_START
}

/** @purity pure */
function isBefore(a: CalendarDay | null, b: CalendarDay | null): boolean {
  return a !== null && b !== null && compareDays(a, b) < 0
}

/** @purity pure */
function sameDay(a: CalendarDay | null, b: CalendarDay | null): boolean {
  if (a === null || b === null) return a === b
  return compareDays(a, b) === 0
}

interface EndsReader {
  readonly day: (text: StoredText, side: DateTimeSide) => CalendarDay | null
  readonly startDay: (text: StoredText) => CalendarDay | null
  readonly planned: (task: Task) => Ends
  readonly actual: (task: Task) => Ends
}

// Spec: FR-054, T-310, IP-1, IMPS-2068, IMPS-2069, IMPS-2071
// Why: each Task's planned days are read once per reader, and a reader lives for one diagnosis or one answer.
/** @purity pure */
function endsReaderOf(day: EndsReader['day']): EndsReader {
  const planned = new Map<Task, Ends>()
  return {
    day,
    startDay: (text) => day(text, 'start'),
    /** @purity non-pure */
    planned: (task) => {
      const held = planned.get(task) ?? { start: day(task.start, startSideOf(task)), finish: day(task.finish, 'finish') }
      planned.set(task, held)
      return held
    },
    actual: (task) => ({ start: day(task.actualStart, startSideOf(task)), finish: day(task.actualFinish, 'finish') }),
  }
}

// Spec: VC-11, VC-12, FR-054
/** @purity pure */
function extremeEnd(children: readonly Task[], endsOf: (task: Task) => Ends, side: keyof Ends,
                    column: 'start' | 'finish' | 'actualStart' | 'actualFinish', isLatest: boolean): EndOfChildren {
  let best: EndOfChildren = { text: null, day: null }
  for (const child of children) {
    const day = endsOf(child)[side]
    if (day === null) continue
    if (best.day === null || (isLatest ? compareDays(day, best.day) > 0 : compareDays(day, best.day) < 0)) {
      best = { text: child[column] ?? null, day }
    }
  }
  return best
}

// Spec: VC-15, FR-054
/** @purity pure */
function plannedInstants(facts: Facts, task: Task): Instants {
  return { start: facts.onSide(task.start, startSideOf(task)), finish: facts.onSide(task.finish, 'finish') }
}

// Spec: VS-4, FR-054
/** @purity pure */
function actualInstants(facts: Facts, task: Task): Instants {
  return { start: facts.onSide(task.actualStart, startSideOf(task)), finish: facts.onSide(task.actualFinish, 'finish') }
}

// Spec: VC-15, T-018
// Why: the successor's side first, then the predecessor's, as the four formulas of VC-15 read.
/** @purity pure */
function boundSides<T>(linkType: number, predecessor: { readonly start: T; readonly finish: T },
                       successor: { readonly start: T; readonly finish: T }): readonly [T, T] | null {
  switch (linkType) {
    case FINISH_TO_START: return [successor.start, predecessor.finish]
    case START_TO_START: return [successor.start, predecessor.start]
    case FINISH_TO_FINISH: return [successor.finish, predecessor.finish]
    case START_TO_FINISH: return [successor.finish, predecessor.start]
    default: return null
  }
}

/** @purity pure */
export function extremeText(texts: readonly (string | null | undefined)[], isLatest: boolean,
                            dayAt: (text: StoredText) => CalendarDay | null = dayOf): string | null {
  let best: string | null = null
  for (const text of texts) {
    const day = dayAt(text)
    if (day === null) continue
    const held = dayAt(best)
    if (held === null || (isLatest ? compareDays(day, held) > 0 : compareDays(day, held) < 0)) best = text ?? null
  }
  return best
}

/** @purity pure */
export function groupBy<TKey, TValue>(
  values: readonly TValue[],
  keyOf: (value: TValue) => TKey | undefined,
): ReadonlyMap<TKey, readonly TValue[]> {
  const grouped = new Map<TKey, TValue[]>()
  for (const value of values) {
    const key = keyOf(value)
    if (key === undefined) continue
    const held = grouped.get(key)
    if (held === undefined) grouped.set(key, [value])
    else held.push(value)
  }
  return grouped
}

/** @purity pure */
function columnsOf(task: Task, names: readonly ScalarColumn[]): Record<string, FindingValue> {
  const values: Record<string, FindingValue> = {}
  for (const name of names) values[name] = task[name] ?? null
  return values
}

// Spec: IMPS-562
/** @purity pure */
// Why: fixStageIndex counts from 0 (BGQA91 question 1, JDG-3776), the layer of tables T-310 and T-311 from 1.
/** @purity pure */
function findingOf(reason: FindingReason, task: Task, values: Record<string, FindingValue>,
                   suggestedActualFinish: string | null = null): DelayFinding {
  const row = findingRowOf(reason)
  const findingType: FindingKind = row.startsWith('VC') ? 'contradiction'
    : row.startsWith('VS') ? 'suspicion' : 'omission'
  const layer = FINDING_LAYERS[row]
  return {
    findingReason: reason, findingType, fixStageIndex: layer === undefined ? null : layer - 1,
    taskUid: task.uid, taskName: task.name ?? null, values, suggestedActualFinish,
  }
}

/** @purity pure */
function parentTaskGroupIdsOf(schedule: ScheduleData): ReadonlyMap<string, string | null> {
  return new Map((schedule.taskGroups ?? NO_ROWS).map((group) => [group.id, group.parentTaskGroupId ?? null]))
}

// Spec: IP-1, MP-1
/** @purity pure */
function taskGroupDepthByTaskOf(schedule: ScheduleData): ReadonlyMap<number, number> {
  const parentOf = parentTaskGroupIdsOf(schedule)
  /** @purity pure */
  const depthOf = (taskGroupId: string): number => {
    let depth = 0
    for (let at = parentOf.get(taskGroupId) ?? null; at !== null && depth < parentOf.size; depth += 1) {
      at = parentOf.get(at) ?? null
    }
    return depth
  }
  return new Map(membershipOf(schedule).map((member) => [member.taskUid, depthOf(member.taskGroupId)]))
}

// Spec: IP-1, IMPS-695
/** @purity pure */
function encloses(ends: EndsReader, parent: Task, child: Task): boolean {
  const outer = ends.planned(parent)
  const inner = ends.planned(child)
  if (parent.milestone === true || outer.start === null || outer.finish === null) return false
  if (inner.start === null || inner.finish === null) return false
  return compareDays(outer.start, inner.start) <= 0 && compareDays(inner.finish, outer.finish) <= 0
}

// Spec: IMPS-695, IMPS-696
// Why: a point holds no span, so a stated parent that is a milestone is read as no parent and the child is derived.
/** @purity pure */
function statedParentUidOf(task: Task, byUid: ReadonlyMap<number, Task>): number | null {
  const parent = task.parentTaskUid === undefined ? undefined : byUid.get(task.parentTaskUid)
  return parent?.milestone === true ? null : (task.parentTaskUid ?? null)
}

// Spec: IP-1, IP-5
// Why: a parent is looked for only on the task group the task's own task group hangs under, never on another branch at
// that depth; a task group above that draws no span bar means the plan is built of rows alone, so the task is a root.
/** @purity pure */
function parentRowsOf(schedule: ScheduleData, tasks: readonly Task[]): ReadonlyMap<number, readonly Task[]> {
  const aboveOf = parentTaskGroupIdsOf(schedule)
  const drawnOn = groupBy(tasks, (task) => task.grs.taskGroupId)
  const rows = new Map<number, readonly Task[]>()
  for (const task of tasks) {
    const above = aboveOf.get(task.grs.taskGroupId) ?? null
    const bars = above === null ? NO_ROWS : (drawnOn.get(above) ?? NO_ROWS)
    if (bars.some((bar) => bar.milestone !== true)) rows.set(task.uid, bars)
  }
  return rows
}

// Spec: FR-135, IP-2, IP-3, IMPS-694
/** @purity pure */
function derivedParentsOf(ends: EndsReader, tasks: readonly Task[], byUid: ReadonlyMap<number, Task>,
                          parentRowOf: ReadonlyMap<number, readonly Task[]>): ReadonlyMap<number, ParentDerivation> {
  const derived = new Map<number, ParentDerivation>()
  for (const task of tasks) {
    const row = parentRowOf.get(task.uid)
    // Why: a task with no row above holding a span bar is a root (IP-5), so no parent is derived (PND-605, JDG-823).
    if (statedParentUidOf(task, byUid) !== null || row === undefined) continue
    const candidates = row.filter((bar) => encloses(ends, bar, task)).map((bar) => bar.uid)
    derived.set(task.uid, { parentUid: candidates.length === 1 ? (candidates[0] ?? null) : null, candidates })
  }
  return derived
}

/** @purity pure */
function parentTasksOf(tasks: readonly Task[], byUid: ReadonlyMap<number, Task>,
                      derivations: ReadonlyMap<number, ParentDerivation>): ReadonlyMap<number, number> {
  const parents = new Map<number, number>()
  for (const task of tasks) {
    const parent = statedParentUidOf(task, byUid) ?? derivations.get(task.uid)?.parentUid ?? null
    if (parent !== null && byUid.has(parent)) parents.set(task.uid, parent)
  }
  return parents
}

// Spec: DG-3, DX-4, IMPS-607, IMPS-608
/** @purity pure */
function ancestorsOf(uid: number, parentOf: ReadonlyMap<number, number>): readonly number[] {
  const chain: number[] = []
  const seen = new Set([uid])
  for (let at = parentOf.get(uid); at !== undefined && !seen.has(at); at = parentOf.get(at)) {
    seen.add(at)
    chain.unshift(at)
  }
  return chain
}

// Spec: MP-1, FR-054
/** @purity pure */
function latestMilestones(ends: EndsReader, tasks: readonly Task[]): readonly Task[] {
  const milestones = tasks.filter((task) => task.milestone === true)
  const latest = extremeEnd(milestones, ends.planned, 'finish', 'finish', true)
  return milestones.filter((task) => sameDay(ends.planned(task).finish, latest.day))
}

// Spec: MP-1, MP-2, MP-3, IMPS-1438, IMPS-1430, IMPS-2069
/** @purity pure */
function milestoneLinksOf(milestone: Task, structure: Structure): readonly Link[] {
  const { ends, taskGroupDepthByTask, tasksAtDepth, parentOf } = structure
  const depth = taskGroupDepthByTask.get(milestone.uid)
  const due = ends.planned(milestone).finish
  if (depth === undefined || due === null) return []
  const before = (task: Task): boolean => isBefore(ends.planned(task).finish, due)
  const peers = (tasksAtDepth.get(depth) ?? []).filter((task) => task.uid !== milestone.uid && before(task))
  const previous = latestMilestones(ends, peers)
  const bound = previous[0] === undefined ? null : ends.planned(previous[0]).finish
  const afterPrevious = (task: Task): boolean => bound === null || isBefore(bound, ends.planned(task).finish)
  /** @purity pure */
  const unowned = (task: Task): boolean => {
    const parent = parentOf.get(task.uid)
    return parent === undefined || taskGroupDepthByTask.get(parent) !== depth
  }
  const below = (tasksAtDepth.get(depth + 1) ?? []).filter((task) => before(task) && unowned(task))
  return [...previous, ...peers.filter(afterPrevious), ...below.filter(afterPrevious)]
    .map((task) => ({ predecessorUid: task.uid, linkType: FINISH_TO_START, lagMinutes: 0 }))
}

// Why: 7, 5 and 3 are the d, h and m formats FR-009 reads (mspdi_pj12.xsd LagFormat); the value is always tenths of a minute.
const READ_LAG_FORMATS: ReadonlySet<number> = new Set([7, 5, 3])

// Spec: VC-15, BD-2, FR-009, AT-47, IMPS-359, IMPS-360
// Trap: null means the format is not read, never "no lag"; a zero lag is zero whatever its format.
// Why: rounding down never makes a bound later, so a lag with a fraction of a minute cannot raise a contradiction.
/** @purity pure */
export function lagMinutesOf(dependency: PredecessorLink): number | null {
  const lag = dependency.linkLag ?? 0
  if (lag === 0) return 0
  if (dependency.lagFormat === undefined || !READ_LAG_FORMATS.has(dependency.lagFormat)) return null
  return Math.floor(lag / TENTHS_OF_A_MINUTE)
}

// Spec: IMPS-932
/** @purity pure */
function acceptedSerialOf(text: string): number {
  const day = dayOf(text)
  if (day === null) throw new Error(`table T-214: ${text} is not a day`)
  return serial(day)
}

const ACCEPTED_SERIALS = {
  from: acceptedSerialOf(SETTINGS_CONSTANTS.importMinDate),
  to: acceptedSerialOf(SETTINGS_CONSTANTS.importMaxDate),
}

// Spec: BD-1, BD-2, VC-15, FR-054
// Why: BD-1, BD-2 and the lag advance by the document calendar's working time; FR-011 counts a non-working day an end
// stands on (instantAfterWorkingMinutes), and that rule belongs to the actual length alone.
// Trap: the calendar is indexed once per walker; built per call it would parse the calendar again for every task.
/** @purity pure */
export function workingTimeWalkOf(calendar: WorkingCalendar,
                                  spansOf: (atSerial: number) => readonly MinuteSpan[] = workingSpansReader(calendar)): WorkingTimeWalk {
  return /** @purity semi-pure-immutable */ (from, minutes) => {
    if (minutes === 0) return from
    const forward = minutes > 0
    let remaining = Math.abs(minutes)
    for (let at = Math.floor((forward ? from : from - 1) / MINUTES_PER_CALENDAR_DAY);
      at >= ACCEPTED_SERIALS.from && at <= ACCEPTED_SERIALS.to; at += forward ? 1 : -1) {
      const base = at * MINUTES_PER_CALENDAR_DAY
      for (const span of forward ? spansOf(at) : [...spansOf(at)].reverse()) {
        const lo = forward ? Math.max(span.from, from - base) : span.from
        const hi = forward ? span.to : Math.min(span.to, from - base)
        if (hi <= lo) continue
        if (hi - lo >= remaining) return base + (forward ? lo + remaining : hi - remaining)
        remaining -= hi - lo
      }
    }
    throw new NoWorkingDayReached(calendar.calendar.uid)
  }
}

// Spec: VC-15, BD-2
/** @purity pure */
export function laggedInstant(walk: WorkingTimeWalk, at: number, lagMinutes: number): number {
  return walk(at, lagMinutes)
}

/** @purity pure */
function statedLinksOf(task: Task, byUid: ReadonlyMap<number, Task>): readonly Link[] {
  return (task.predecessorLinks ?? NO_ROWS)
    .filter((dependency) => byUid.has(dependency.predecessorUid))
    .map((dependency) => ({
      predecessorUid: dependency.predecessorUid,
      linkType: dependency.type,
      lagMinutes: lagMinutesOf(dependency),
    }))
}

// Spec: MP-4, IMPS-1429, IMPS-1432, IMPS-1434, IMPS-1435
/** @purity pure */
function achievedOn(milestone: Task, links: readonly Link[], structure: Structure): string | null {
  if (milestone.milestone !== true || milestone.actualFinish !== undefined || links.length === 0) return null
  const predecessors = links.map((link) => structure.byUid.get(link.predecessorUid))
  if (!predecessors.every((task) => task !== undefined && isFinished(task))) return null
  return extremeText(predecessors.map((task) => task?.actualFinish ?? null), true, structure.ends.startDay)
}

/** @purity pure */
function successorMapOf(edges: readonly { readonly from: number; readonly to: number }[]): ReadonlyMap<number, readonly number[]> {
  return new Map([...groupBy(edges, (edge) => edge.from)].map(([from, held]) => [from, held.map((edge) => edge.to)]))
}

/** @purity pure */
function structureOf(schedule: ScheduleData, ends: EndsReader = endsReaderOf(dayOnSideReader())): Structure {
  const tasks = schedule.tasks ?? NO_ROWS
  const byUid = taskMapOf(tasks)
  const taskGroupDepthByTask = taskGroupDepthByTaskOf(schedule)
  const tasksAtDepth = groupBy(tasks, (task) => taskGroupDepthByTask.get(task.uid))
  const parentRowOf = parentRowsOf(schedule, tasks)
  const derivations = derivedParentsOf(ends, tasks, byUid, parentRowOf)
  return { ends, tasks, byUid, taskGroupDepthByTask, tasksAtDepth, parentRowOf, derivations, parentOf: parentTasksOf(tasks, byUid, derivations) }
}

/** @purity pure */
function membersByTaskGroup(schedule: ScheduleData): ReadonlyMap<string, readonly number[]> {
  const members = new Map<string, number[]>()
  for (const member of membershipOf(schedule)) members.set(member.taskGroupId, [...(members.get(member.taskGroupId) ?? []), member.taskUid])
  return members
}

// Spec: DW-3, FR-136, IMPS-1433
// Why: a milestone with no predecessor that heads its own task group by date starts that row; no Task drawn on the row
// starts before it, so a missing predecessor there is the shape of a kickoff, not a forgotten line.
/** @purity pure */
function originUidsOf(schedule: ScheduleData, { byUid, ends }: Structure,
                      linksOf: ReadonlyMap<number, readonly Link[]>): ReadonlySet<number> {
  const members = membersByTaskGroup(schedule)
  const origins = new Set<number>()
  for (const member of membershipOf(schedule)) {
    const milestone = byUid.get(member.taskUid)
    if (milestone?.milestone !== true || (linksOf.get(milestone.uid) ?? []).length > 0) continue
    const due = ends.planned(milestone).start
    if (due === null) continue
    const rowmates = (members.get(member.taskGroupId) ?? []).map((uid) => byUid.get(uid))
    if (!rowmates.some((task) => task !== undefined && isBefore(ends.planned(task).start, due))) origins.add(milestone.uid)
  }
  return origins
}

// Spec: IMPS-1432, IMPS-2067, IMPS-2070
/** @purity pure */
function factsOf(schedule: ScheduleData, calendar: WorkingCalendar, reader: WorkingCalendarReader, statusDate: CalendarDay): Facts {
  const structure = structureOf(schedule, endsReaderOf(reader.dayOnSide))
  const project = projectOf(schedule)
  const minutesPerDay = minutesPerWorkingDayOf(project)
  // Why: the status date is a finish-side column (WT-4); one whose time cannot be read is read at the start of its day.
  const statusInstant = reader.onSide(project.statusDate, 'finish') ?? serial(statusDate) * MINUTES_PER_CALENDAR_DAY
  const statusDayOnSide = reader.dayOnSide(project.statusDate, 'finish') ?? statusDate
  const { tasks, byUid, parentOf } = structure
  const explicitChildrenOf = groupBy(tasks, (task) => task.parentTaskUid ?? undefined)
  const childrenOf = groupBy(tasks, (task) => parentOf.get(task.uid))
  const linksOf = new Map<number, readonly Link[]>()
  const achievedOnOf = new Map<number, string>()
  const finishToStartPredecessorsOf = new Map<number, Set<number>>()
  for (const task of tasks) {
    const stated = statedLinksOf(task, byUid)
    const links = task.milestone === true && (task.predecessorLinks ?? NO_ROWS).length === 0 ? milestoneLinksOf(task, structure) : stated
    linksOf.set(task.uid, links)
    const finishToStart = new Set(links.filter((one) => one.linkType === FINISH_TO_START).map((one) => one.predecessorUid))
    if (finishToStart.size > 0) finishToStartPredecessorsOf.set(task.uid, finishToStart)
    const achieved = achievedOn(task, links, structure)
    if (achieved !== null) achievedOnOf.set(task.uid, achieved)
  }
  const successorsOf = successorMapOf(tasks.flatMap((task) => (linksOf.get(task.uid) ?? [])
    .map((link) => ({ from: link.predecessorUid, to: task.uid }))))
  return {
    ...structure, calendar, reader, onSide: reader.onSide, walk: workingTimeWalkOf(calendar, reader.spansAt), minutesPerDay, statusDate, statusDayOnSide,
    statusInstant, explicitChildrenOf, childrenOf, linksOf, successorsOf, finishToStartPredecessorsOf, achievedOnOf,
    originUids: originUidsOf(schedule, structure, linksOf),
  }
}

// Why: every document compares instants; the same instant never breaks a link, a minute earlier does (VC-15).
// Spec: VC-15, VS-4, FR-009, FR-054
/** @purity pure */
function linkHolds(facts: Facts, dependency: PredecessorLink, predecessor: Instants, successor: Instants): boolean | null {
  const sides = boundSides(dependency.type, predecessor, successor)
  const lagMinutes = lagMinutesOf(dependency)
  if (sides === null || sides[0] === null || sides[1] === null || lagMinutes === null) return null
  return sides[0] >= laggedInstant(facts.walk, sides[1], lagMinutes)
}

// Spec: VC-1
/** @purity pure */
function ringMembersOf(tasks: readonly Task[], successorsOf: ReadonlyMap<number, readonly number[]>): ReadonlySet<number> {
  const indexOf = new Map<number, number>()
  const lowOf = new Map<number, number>()
  const stack: number[] = []
  const onStack = new Set<number>()
  const members = new Set<number>()
  /** @purity pure */
  const enter = (uid: number): void => {
    indexOf.set(uid, indexOf.size)
    lowOf.set(uid, indexOf.size - 1)
    stack.push(uid)
    onStack.add(uid)
  }
  /** @purity pure */
  const lower = (uid: number, to: number): void => {
    lowOf.set(uid, Math.min(lowOf.get(uid) ?? 0, to))
  }
  /** @purity pure */
  const close = (uid: number): void => {
    if (lowOf.get(uid) !== indexOf.get(uid)) return
    const component: number[] = []
    for (let at = stack.pop(); at !== undefined; at = at === uid ? undefined : stack.pop()) {
      onStack.delete(at)
      component.push(at)
    }
    if (component.length > 1) for (const one of component) members.add(one)
  }
  for (const root of tasks) {
    if (indexOf.has(root.uid)) continue
    enter(root.uid)
    const walk: { readonly uid: number; next: number }[] = [{ uid: root.uid, next: 0 }]
    for (let frame = walk.at(-1); frame !== undefined; frame = walk.at(-1)) {
      const to = (successorsOf.get(frame.uid) ?? []).filter((one) => one !== frame.uid)[frame.next]
      frame.next += 1
      if (to !== undefined && !indexOf.has(to)) {
        enter(to)
        walk.push({ uid: to, next: 0 })
      } else if (to !== undefined) {
        if (onStack.has(to)) lower(frame.uid, indexOf.get(to) ?? 0)
      } else {
        walk.pop()
        const parent = walk.at(-1)
        if (parent !== undefined) lower(parent.uid, lowOf.get(frame.uid) ?? 0)
        close(frame.uid)
      }
    }
  }
  return members
}

// Spec: VC-1, VC-2, VC-3
/** @purity pure */
function dependencyShapeContradictions(facts: Facts): readonly DelayFinding[] {
  const successorsOf = successorMapOf(facts.tasks
    .flatMap((task) => (task.predecessorLinks ?? NO_ROWS).map((dependency) => ({ from: dependency.predecessorUid, to: task.uid }))))
  const rings = ringMembersOf(facts.tasks, successorsOf)
  const found: DelayFinding[] = []
  for (const task of facts.tasks) {
    const links = task.predecessorLinks ?? NO_ROWS
    const inRing = links.map((one) => one.predecessorUid).filter((uid) => uid !== task.uid && rings.has(uid))
    if (rings.has(task.uid)) found.push(findingOf('dependencyCycle', task, { predecessorUids: inRing }))
    // Why: VC-3 counts the lines of one direction only, and they all stand in the successor's own list (JDG-1972).
    const linesFrom = (other: number): number => links.filter((one) => one.predecessorUid === other).length
    const reported = new Set<number>()
    for (const dependency of task.predecessorLinks ?? NO_ROWS) {
      const other = dependency.predecessorUid
      if (other === task.uid) found.push(findingOf('selfDependency', task, { predecessorUid: other }))
      else if (!reported.has(other) && linesFrom(other) > 1) {
        reported.add(other)
        found.push(findingOf('duplicateDependency', task, { predecessorUid: other }))
      }
    }
  }
  return found
}

// Spec: VC-4, VC-5, VC-6, VC-7, IMPS-578
/** @purity pure */
function columnContradictions(facts: Facts, task: Task): readonly DelayFinding[] {
  const found: DelayFinding[] = []
  const ends = facts.ends.planned(task)
  if (task.milestone === true && ends.start !== null && ends.finish !== null && !sameDay(ends.start, ends.finish)) {
    found.push(findingOf('milestoneStartDiffersFromFinish', task, columnsOf(task, ['milestone', 'start', 'finish'])))
  }
  const progress = task.percentComplete ?? 0
  if (progress > 0 && task.actualStart === undefined) {
    found.push(findingOf('percentCompleteWithoutActualStart', task, columnsOf(task, ['percentComplete', 'actualStart'])))
  }
  if (task.actualFinish !== undefined && task.actualStart === undefined) {
    found.push(findingOf('actualFinishWithoutActualStart', task, columnsOf(task, ['actualFinish', 'actualStart'])))
  }
  if (progress === 0 && task.actualStart === undefined && (task.stop !== undefined || task.resume !== undefined)) {
    found.push(findingOf('stopOrResumeWithoutActualStart', task, columnsOf(task, ['percentComplete', 'actualStart', 'stop', 'resume'])))
  }
  return found
}

// Spec: VC-9, VC-10, VC-11, VC-12, FR-054
/** @purity pure */
function parentContradictions(ends: EndsReader, parent: Task, children: readonly Task[]): readonly DelayFinding[] {
  if (children.length === 0) return []
  const found: DelayFinding[] = []
  const childUids = children.map((child) => child.uid)
  const open = children.filter((child) => !isFinished(child)).map((child) => child.uid)
  if (isFinished(parent) && open.length > 0) {
    found.push(findingOf('parentFinishedChildUnfinished', parent, { ...columnsOf(parent, ['actualFinish']), childTaskUids: open }))
  }
  if (open.length === 0 && !isFinished(parent)) {
    found.push(findingOf('childrenFinishedParentUnfinished', parent, { ...columnsOf(parent, ['actualFinish']), childTaskUids: childUids }))
  }
  found.push(...plannedSpanContradictions(ends, parent, children), ...actualSpanContradictions(ends, parent, children, open.length === 0))
  return found
}

// Spec: VC-11, FR-054, IMPS-578
/** @purity pure */
function plannedSpanContradictions(ends: EndsReader, parent: Task, children: readonly Task[]): readonly DelayFinding[] {
  const childStart = extremeEnd(children, ends.planned, 'start', 'start', false)
  const childFinish = extremeEnd(children, ends.planned, 'finish', 'finish', true)
  const planned = ends.planned(parent)
  if (childStart.text === null && childFinish.text === null) return []
  if (sameDay(planned.start, childStart.day) && sameDay(planned.finish, childFinish.day)) return []
  return [findingOf('parentPlanDatesDifferFromChildren', parent, {
    ...columnsOf(parent, ['start', 'finish']), childStart: childStart.text, childFinish: childFinish.text,
  })]
}

// Spec: VC-12, FR-054, IMPS-578
/** @purity pure */
function actualSpanContradictions(ends: EndsReader, parent: Task, children: readonly Task[], isEveryChildFinished: boolean): readonly DelayFinding[] {
  const childActualStart = extremeEnd(children, ends.actual, 'start', 'actualStart', false)
  const childActualFinish = isEveryChildFinished
    ? extremeEnd(children, ends.actual, 'finish', 'actualFinish', true) : { text: null, day: null }
  const actual = ends.actual(parent)
  if (sameDay(actual.start, childActualStart.day) && sameDay(actual.finish, childActualFinish.day)) return []
  return [findingOf('parentActualDatesDifferFromChildren', parent, {
    ...columnsOf(parent, ['actualStart', 'actualFinish']),
    childActualStart: childActualStart.text, childActualFinish: childActualFinish.text,
  })]
}

// Spec: VC-13, VC-14, VC-15
/** @purity pure */
function orderContradictions(facts: Facts, task: Task): readonly DelayFinding[] {
  const found: DelayFinding[] = []
  for (const dependency of task.predecessorLinks ?? NO_ROWS) {
    const predecessor = facts.byUid.get(dependency.predecessorUid)
    if (predecessor === undefined || predecessor === task) continue
    const predecessorUid = predecessor.uid
    if (isFinished(task) && !hasBindingEndHappened(predecessor, dependency.type)) {
      found.push(findingOf(bindsPredecessorFinish(dependency.type) ? 'successorFinishedPredecessorUnfinished' : 'successorFinishedPredecessorNotStarted', task, {
        predecessorUid, linkType: dependency.type, predecessorActualStart: predecessor.actualStart ?? null,
        predecessorActualFinish: predecessor.actualFinish ?? null, ...columnsOf(task, ['actualFinish']),
      }))
    }
    if (linkHolds(facts, dependency, plannedInstants(facts, predecessor), plannedInstants(facts, task)) === false) {
      found.push(findingOf('planDatesViolateDependency', task, {
        predecessorUid, linkType: dependency.type, linkLag: dependency.linkLag ?? null, ...columnsOf(task, ['start', 'finish']),
        predecessorStart: predecessor.start, predecessorFinish: predecessor.finish,
      }))
    }
  }
  if (task.milestone === true && task.actualFinish !== undefined) {
    const open = (facts.linksOf.get(task.uid) ?? []).map((link) => facts.byUid.get(link.predecessorUid))
      .filter((one): one is Task => one !== undefined && !isFinished(one)).map((one) => one.uid)
    if (open.length > 0) found.push(findingOf('milestoneFinishedPredecessorUnfinished', task, { ...columnsOf(task, ['actualFinish']), predecessorUids: open }))
  }
  return found
}

// Spec: IMPS-562
/** @purity pure */
function contradictionsOf(facts: Facts): readonly DelayFinding[] {
  return [
    ...dependencyShapeContradictions(facts),
    ...facts.tasks.flatMap((task) => columnContradictions(facts, task)),
    // Why: FR-135 reads no milestone as a parent; VS-2 alone tells that pair.
    ...facts.tasks.filter((task) => task.milestone !== true)
      .flatMap((task) => parentContradictions(facts.ends, task, facts.explicitChildrenOf.get(task.uid) ?? [])),
    ...facts.tasks.flatMap((task) => orderContradictions(facts, task)),
  ]
}

// Spec: VS-1, VS-3, VS-4
/** @purity pure */
function linkSuspicions(facts: Facts, task: Task): readonly DelayFinding[] {
  const found: DelayFinding[] = []
  for (const dependency of task.predecessorLinks ?? NO_ROWS) {
    const predecessor = facts.byUid.get(dependency.predecessorUid)
    if (predecessor === undefined || predecessor === task) continue
    const predecessorUid = predecessor.uid
    if (predecessor.parentTaskUid === task.uid || task.parentTaskUid === predecessorUid) {
      found.push(findingOf('dependencyBetweenParentAndChild', task, { predecessorUid, ...columnsOf(task, ['parentTaskUid']) }))
    }
    if (bindsSuccessorStart(dependency.type) && !isStarted(predecessor) && isStarted(task)) {
      found.push(findingOf('successorStartedPredecessorNotStarted', task, { predecessorUid, ...columnsOf(task, ['actualStart']) }))
    }
    if (linkHolds(facts, dependency, actualInstants(facts, predecessor), actualInstants(facts, task)) === false) {
      found.push(findingOf('actualDatesViolateDependency', task, {
        predecessorUid, linkType: dependency.type, ...columnsOf(task, ['actualStart', 'actualFinish']),
        predecessorActualStart: predecessor.actualStart ?? null, predecessorActualFinish: predecessor.actualFinish ?? null,
      }))
    }
  }
  return found
}

// Spec: VS-6
// Why: only descendants with no child count: a middle parent's own stray point would hide its ancestor's (CR-651).
/** @purity pure */
function leafDescendantsOf(facts: Facts, parentUid: number): readonly Task[] {
  const leaves: Task[] = []
  const queued = new Set([parentUid])
  const pending: Task[] = []
  /** @purity pure */
  const enqueueChildrenOf = (uid: number): readonly Task[] => {
    const children = facts.explicitChildrenOf.get(uid) ?? []
    pending.push(...children.filter((child) => !queued.has(child.uid)))
    for (const child of children) queued.add(child.uid)
    return children
  }
  enqueueChildrenOf(parentUid)
  for (let task = pending.pop(); task !== undefined; task = pending.pop()) {
    if (enqueueChildrenOf(task.uid).length === 0) leaves.push(task)
  }
  return leaves
}

interface PointOfTask {
  readonly uid: number
  readonly day: CalendarDay
}

// Spec: VS-6, T-022, FR-014, S-487, IMPS-571
// Why: a leaf with no vertex is read at the status date, as the progress line passes there (FR-014).
/** @purity pure */
function progressSpreadSuspicion(facts: Facts, parent: Task, toleranceDays: number): readonly DelayFinding[] {
  const children = facts.explicitChildrenOf.get(parent.uid) ?? []
  if (parent.milestone === true || children.length === 0) return []
  const parentPoint = progressPointDayOf(parent, facts.statusDate, facts.ends.startDay)
  if (parentPoint === null) return []
  let leftmost: PointOfTask | null = null
  let rightmost: PointOfTask | null = null
  for (const leaf of leafDescendantsOf(facts, parent.uid)) {
    const one = { uid: leaf.uid, day: progressPointDayOf(leaf, facts.statusDate, facts.ends.startDay) ?? facts.statusDate }
    if (leftmost === null || compareDays(one.day, leftmost.day) < 0) leftmost = one
    if (rightmost === null || compareDays(one.day, rightmost.day) > 0) rightmost = one
  }
  if (leftmost === null || rightmost === null) return []
  // Why: a progress point is a day (RV-1's day), so the minutes run from the start of one day to the start of the other.
  const minutesBetween = (from: CalendarDay, to: CalendarDay): number => facts.reader.minutesBetween(serial(from) * MINUTES_PER_CALENDAR_DAY, serial(to) * MINUTES_PER_CALENDAR_DAY)
  const left = minutesBetween(parentPoint, leftmost.day)
  const right = minutesBetween(rightmost.day, parentPoint)
  const tolerance = toleranceDays * facts.minutesPerDay
  if (left <= tolerance && right <= tolerance) return []
  return [findingOf('parentProgressPointOutsideLeafDescendants', parent, {
    parentPointDay: textOfDay(parentPoint),
    leftmostPointDay: textOfDay(leftmost.day),
    leftmostTaskUid: leftmost.uid,
    rightmostPointDay: textOfDay(rightmost.day),
    rightmostTaskUid: rightmost.uid,
    outsideMinutes: Math.max(left, right),
    parentTaskProgressToleranceWorkingDays: toleranceDays,
  })]
}

// Spec: IMPS-562, IMPS-571, IMPS-580
/** @purity pure */
function suspicionsOf(facts: Facts, toleranceDays: number): readonly DelayFinding[] {
  const found: DelayFinding[] = []
  for (const task of facts.tasks) {
    found.push(...linkSuspicions(facts, task))
    const children = facts.explicitChildrenOf.get(task.uid) ?? []
    if (task.milestone === true && children.length > 0) {
      found.push(findingOf('milestoneHasChildren', task, { ...columnsOf(task, ['milestone']), childTaskUids: children.map((one) => one.uid) }))
    }
    const actual = facts.ends.actual(task)
    const actualDays = [actual.start, facts.ends.day(task.stop, 'finish'), actual.finish]
    if (actualDays.some((day) => isBefore(facts.statusDayOnSide, day))) {
      found.push(findingOf('actualDateAfterStatusDate', task, columnsOf(task, ['actualStart', 'stop', 'actualFinish'])))
    }
    found.push(...progressSpreadSuspicion(facts, task, toleranceDays))
  }
  return found
}

// Spec: VO-1, VO-2, FR-054, IMPS-583
/** @purity pure */
function rowOmissions(facts: Facts, task: Task): readonly DelayFinding[] {
  const found: DelayFinding[] = []
  const isStartFree = (facts.linksOf.get(task.uid) ?? []).filter((link) => bindsSuccessorStart(link.linkType))
    .every(/** @purity pure */ (link) => {
      const predecessor = facts.byUid.get(link.predecessorUid)
      return predecessor !== undefined && hasBindingEndHappened(predecessor, link.linkType)
    })
  const ends = facts.ends.planned(task)
  if (isBefore(ends.start, facts.statusDayOnSide) && task.actualStart === undefined && isStartFree) {
    found.push(findingOf('actualStartMissing', task, columnsOf(task, ['start', 'actualStart'])))
  }
  if (isBefore(ends.finish, facts.statusDayOnSide) && task.actualStart !== undefined
    && task.actualFinish === undefined && task.stop === undefined) {
    found.push(findingOf('finishPassedWithoutActualFinishOrStop', task, columnsOf(task, ['finish', 'actualStart', 'actualFinish', 'stop'])))
  }
  return found
}

// Spec: VO-3, IMPS-2070
/** @purity pure */
function successorOmissions(facts: Facts, task: Task): readonly DelayFinding[] {
  if (task.actualFinish !== undefined) return []
  return [...new Set(facts.successorsOf.get(task.uid) ?? [])].flatMap(/** @purity pure */ (successorUid) => {
    const successor = facts.byUid.get(successorUid)
    const byFinishToStart = facts.finishToStartPredecessorsOf.get(successorUid)?.has(task.uid) === true
    return successor !== undefined && byFinishToStart && isStarted(successor)
      ? [findingOf('successorStartedPredecessorUnfinished', task, { ...columnsOf(task, ['actualFinish']), successorUid })] : []
  })
}

// Spec: IMPS-562, IMPS-699, IMPS-1436, IMPS-1437
/** @purity pure */
function omissionsOf(facts: Facts): readonly DelayFinding[] {
  const found: DelayFinding[] = []
  for (const task of facts.tasks) {
    found.push(...rowOmissions(facts, task), ...successorOmissions(facts, task))
    const derivation = facts.derivations.get(task.uid)
    if (derivation !== undefined && derivation.parentUid === null) {
      found.push(findingOf('derivedParentUndetermined', task, { ...columnsOf(task, ['parentTaskUid']), candidateParentTaskUids: derivation.candidates }))
    }
    const achieved = facts.achievedOnOf.get(task.uid)
    if (achieved !== undefined) found.push(findingOf('milestoneAchievedWithoutActualFinish', task, columnsOf(task, ['actualFinish']), achieved))
  }
  return found
}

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
function wallsOf(facts: Facts, contradictions: readonly DelayFinding[]): Walls {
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
  // Why: BD-2 flows a lag whose format FR-009 does not read as zero; the diagnostics never count that unit.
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
    : facts.reader.instantAfter(actualStart, SETTINGS_CONSTANTS.actualInitialDuration * facts.minutesPerDay)
  const actualLength = facts.reader.actualMinutes(actualStart, facts.onSide(task.stop, 'finish') ?? floorEnd)
  // Why: a task that used up its planned minutes is still not finished, so at least one day (1d, FR-054) is left.
  return Math.max(facts.minutesPerDay, length - actualLength)
}

// Spec: BD-1, PS-4
// Why: the work up to the status date's instant is already in the actual, so the remaining minutes run from it.
/** @purity pure */
function startedFinishOf(facts: Facts, task: Task, actualStart: number, finish: number, length: number): number {
  const remaining = remainingMinutesOf(facts, task, actualStart, length)
  const projected = facts.walk(facts.statusInstant, remaining)
  const resume = planActualState(task) === 'suspendedResumePlanned' ? facts.onSide(task.resume, 'start') : null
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
  const statusDayStart = serial(facts.statusDate) * MINUTES_PER_CALENDAR_DAY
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
    inheritedDelayMinutes: facts.reader.minutesBetween(start, earliestStart),
    selfDelayMinutes: children.length > 0 ? 0 : Math.max(0, facts.reader.minutesBetween(expected, estimatedFinish)),
    drivers,
  }
}

// Spec: IMPS-599
/** @purity pure */
function flowsOf(facts: Facts, cut: ReadonlySet<number>): ReadonlyMap<number, Flow> {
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
    const share = Math.min(flow.selfDelayMinutes, at.left)
    given.set(at.uid, share)
    for (const driver of flow.drivers) pending.push({ uid: driver, left: at.left - share })
  }
  return given
}

// Spec: BD-4, DQ-4, DX-5, IMPS-590, IMPS-591
/** @purity pure */
function pushOutsOf(facts: Facts, flows: ReadonlyMap<number, Flow>, undiagnosable: ReadonlySet<number>): PushOuts {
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
      taskUid: task.uid, taskName: task.name ?? null, dependencyDelayMinutes: flow.inheritedDelayMinutes,
      internalDelayMinutes: flow.selfDelayMinutes, delayContributionMinutes: total.minutes, reachedEndTaskCount: total.reached,
    }]
  })
  return { terminals, quantities }
}

/** @purity pure */
function markerStatesOf(facts: Facts, unreliable: ReadonlySet<number>, bottlenecks: readonly Bottleneck[]): readonly TaskDiagnosisMark[] {
  const red = new Set(bottlenecks.map((one) => one.taskUid))
  const pink = new Set(bottlenecks.flatMap((one) => one.bottleneckAncestorTaskUids))
  return facts.tasks.flatMap(/** @purity pure */ (task): TaskDiagnosisMark[] => {
    const mark: DiagnosisMark | null = unreliable.has(task.uid) ? 'unreliable'
      : red.has(task.uid) ? 'bottleneck'
        : pink.has(task.uid) ? 'bottleneckPath'
          : isDelayed(task, facts.statusDate, facts.ends.startDay) ? 'delay' : null
    return mark === null ? [] : [{ taskUid: task.uid, diagnosisMark: mark }]
  })
}

const BLOCKER_ROW_OF_CAUSE: Readonly<Record<DiagnosisBlockerCause, 'DW-1' | 'DW-2' | 'DW-3'>> = {
  contradiction: 'DW-1',
  derivedParentUndetermined: 'DW-2',
  milestoneWithoutPredecessor: 'DW-3',
}

// Spec: T-316, DW-1, DW-2, DW-3, AV-30
// Why: the screen words a blocker by its row of table T-316; the Agent API answers with the name (JDG-4475).
/** @purity pure */
export function blockerRowOf(cause: DiagnosisBlockerCause): 'DW-1' | 'DW-2' | 'DW-3' {
  return BLOCKER_ROW_OF_CAUSE[cause]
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
export function diagnosedMarkerRowsOf(report: DelayDiagnosticsReport, schedule: ScheduleData): ReadonlyMap<number, 'DG-1' | 'DG-2' | 'DG-3'> {
  const rows = new Map<number, 'DG-1' | 'DG-2' | 'DG-3'>()
  const ends = endsReaderOf(dayOnSideReader())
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

// Spec: VO-3, VO-5, VS-6, DG-1, IMPS-1436, IMPS-579, IMPS-582
// Why: the tasks these rows name are DG-1 but no wall; the doubt reaches only one recorded date, so the flow goes on.
/** @purity pure */
function uidsWith(findings: readonly DelayFinding[], reason: 'successorStartedPredecessorUnfinished' | 'milestoneAchievedWithoutActualFinish' | 'parentProgressPointOutsideLeafDescendants'): ReadonlySet<number> {
  return new Set(findings.filter((one) => one.findingReason === reason).map((one) => one.taskUid))
}

/** @purity pure */
function emptyReport(statusDate: string | null): DelayDiagnosticsReport {
  return {
    isDiagnosed: false, statusDate, findings: [], bottlenecks: [], endTaskDelays: [], diagnosisBlockers: [],
    unreliableCount: 0, diagnosisMarks: [], finishedDelayContributions: [], derivedParentTasks: [], delays: [],
  }
}

// Spec: DQ-1, DT-10, T-316, IMPS-599
// Why: a Task a wall stopped has no estimate (DW-1 cuts it from the flow, DW-3 cannot diagnose it), so its DT-10 is empty.
/** @purity pure */
function estimatedFinishTextsOf(flows: ReadonlyMap<number, Flow>, undiagnosable: ReadonlySet<number>): ReadonlyMap<number, string> {
  return new Map([...flows].filter(([uid]) => !undiagnosable.has(uid)).map(([uid, flow]) => [uid, textOfInstant(flow.estimatedFinish)]))
}

// Spec: DX-10, PM-4, T-021b
/** @purity pure */
function lateDaysOf(facts: Facts): readonly TaskDelay[] {
  return facts.tasks.flatMap(/** @purity pure */ (task): TaskDelay[] => {
    const start = delayStart(task)
    if (start === null || !isDelayed(task, facts.statusDate, facts.ends.startDay)) return []
    return [{ taskUid: task.uid, progressStatus: start.progressStatus, delayWorkingDays: delayWorkingDays(facts.calendar, task, facts.statusDate, facts.reader.workingDaysBetween, facts.ends.startDay) }]
  })
}

// Spec: DG-2, DX-9, S-397, TX-8, IMPS-592
// Why: S-397 counts working days, and TX-8 shows a push-out rounded up to whole days (30 minutes is 1d),
// so a push-out counts against S-397 as the days it is shown with; any minute that pushes is at least 1d.
/** @purity pure */
function pushOutWorkingDaysOf(quantities: DelayQuantities, minutesPerDay: number): number {
  return Math.ceil(quantities.delayContributionMinutes / minutesPerDay)
}

// Spec: FR-130, FR-131, FR-132, FR-133, FR-134, DX-1, IMPS-625, TV-10, IMPS-589, IMPS-600, IMPS-601, IMPS-547, IMPS-550, IMPS-579, IMPS-582, IMPS-1431, DT-10, IMPS-2066
/** @purity pure */
export function diagnoseDelay(document: DiagnosedDocument, calendar: WorkingCalendar,
                              bottleneckMinPushOutDays = NOT_STORED_BOTTLENECK_THRESHOLD['S-397']): DelayDiagnosticsReport | EstimatedDelayDiagnosticsReport {
  const project = projectOf(document.scheduleData)
  // Why: one reader per diagnosis, never held between two (IMPS-2071): a document replaced in between reads afresh.
  const reader = workingCalendarReaderOf(calendar)
  const statusDate = reader.dayOnSide(project.statusDate, 'start')
  if (statusDate === null) return emptyReport(project.statusDate ?? null)
  const facts = factsOf(document.scheduleData, calendar, reader, statusDate)
  const contradictions = contradictionsOf(facts)
  const { walls, unreliable, cut, undiagnosable } = wallsOf(facts, contradictions)
  const flows = flowsOf(facts, cut)
  const { terminals, quantities } = pushOutsOf(facts, flows, undiagnosable)
  const pushing = quantities.filter((one) => pushOutWorkingDaysOf(one, facts.minutesPerDay) >= bottleneckMinPushOutDays)
  /** @purity pure */
  const isOpen = (uid: number): boolean => {
    const task = facts.byUid.get(uid)
    return task !== undefined && !isFinished(task)
  }
  const omissions = omissionsOf(facts)
  const suspicions = suspicionsOf(facts, parentTaskProgressToleranceOf(document.documentSettings))
  const omittedFinishUids = uidsWith(omissions, 'successorStartedPredecessorUnfinished')
  const doubted = new Set([
    ...unreliable, ...omittedFinishUids, ...uidsWith(omissions, 'milestoneAchievedWithoutActualFinish'), ...uidsWith(suspicions, 'parentProgressPointOutsideLeafDescendants'),
  ])
  const bottlenecks = pushing.filter((one) => isOpen(one.taskUid) && !omittedFinishUids.has(one.taskUid))
    .map((one) => ({ ...one, bottleneckAncestorTaskUids: ancestorsOf(one.taskUid, facts.parentOf) }))
  return {
    isDiagnosed: true,
    statusDate: project.statusDate ?? null,
    findings: [...contradictions, ...suspicions, ...omissions],
    bottlenecks,
    endTaskDelays: terminals,
    diagnosisBlockers: walls,
    unreliableCount: facts.tasks.filter((task) => doubted.has(task.uid)).length,
    diagnosisMarks: markerStatesOf(facts, doubted, bottlenecks),
    finishedDelayContributions: pushing.filter((one) => !isOpen(one.taskUid)),
    derivedParentTasks: [...facts.derivations]
      .flatMap(([uid, one]) => (one.parentUid === null ? [] : [{ taskUid: uid, parentTaskUid: one.parentUid }])),
    delays: lateDaysOf(facts),
    estimatedFinishes: estimatedFinishTextsOf(flows, undiagnosable),
  }
}

/** @purity pure */
function nearestEndDays(ends: EndsReader, bar: Task, child: Task): number {
  const outer = ends.planned(bar)
  const inner = ends.planned(child)
  const gaps = [[inner.start, outer.finish], [inner.finish, outer.start]]
    .flatMap(([a, b]) => (a === null || a === undefined || b === null || b === undefined
      ? [] : [Math.abs(calendarDaysBetween(a, b))]))
  return gaps.length === 0 ? Number.POSITIVE_INFINITY : Math.min(...gaps)
}

// Spec: IP-4, IMPS-1405
/** @purity pure */
export function parentCandidatesOf(document: DiagnosedDocument, taskUid: number): readonly number[] {
  const { ends, byUid, parentRowOf, parentOf } = structureOf(document.scheduleData)
  const child = byUid.get(taskUid)
  if (child === undefined) return []
  const bars = (parentRowOf.get(taskUid) ?? NO_ROWS).filter((bar) => bar.milestone !== true
    && ends.planned(bar).start !== null && ends.planned(bar).finish !== null
    && !ancestorsOf(bar.uid, parentOf).includes(taskUid))
  /** @purity pure */
  const overlaps = (bar: Task): boolean => {
    const outer = ends.planned(bar)
    const inner = ends.planned(child)
    return !isBefore(inner.finish, outer.start) && !isBefore(outer.finish, inner.start)
  }
  const rankOf = (bar: Task): number => (encloses(ends, bar, child) ? 0 : overlaps(bar) ? 1 : 2)
  return bars
    .map((bar, order) => ({ bar, order, rank: rankOf(bar), near: nearestEndDays(ends, bar, child) }))
    .sort((a, b) => a.rank - b.rank || (a.rank === 2 ? a.near - b.near : 0) || a.order - b.order)
    .map((one) => one.bar.uid)
}

export type ParentTaskResolution =
  | { readonly kind: 'stated'; readonly parentUid: number }
  | { readonly kind: 'derived'; readonly parentUid: number }
  // Why: enclosing is the IP-1 count (0 or 2 and up), the reason no parent is decided; candidates is IP-4's whole order.
  | { readonly kind: 'undecided'; readonly candidates: readonly number[]; readonly enclosing: number }
  | { readonly kind: 'root' }

// Spec: FR-135, IP-2, IP-4, IP-5, VO-4, IMPS-696, PTL-11, IMPS-693
// Why: read off the same derivation the report uses, so the arrows and the diagnosis never disagree on a parent.
// Why: onlyTaskUid answers one Task (PTL-15), so a panel showing one child does not order every undecided child's candidates.
/** @purity pure */
export function parentTaskResolutionsOf(document: DiagnosedDocument, onlyTaskUid?: number): ReadonlyMap<number, ParentTaskResolution> {
  const { tasks, byUid, derivations } = structureOf(document.scheduleData)
  const resolutions = new Map<number, ParentTaskResolution>()
  for (const task of onlyTaskUid === undefined ? tasks : tasks.filter((one) => one.uid === onlyTaskUid)) {
    // Why: FR-135 reads a stated milestone parent as no parent, so that child falls through to the derivation.
    const statedUid = statedParentUidOf(task, byUid)
    if (statedUid !== null) {
      if (byUid.has(statedUid)) resolutions.set(task.uid, { kind: 'stated', parentUid: statedUid })
      continue
    }
    const derivation = derivations.get(task.uid)
    if (derivation === undefined) {
      resolutions.set(task.uid, { kind: 'root' })
      continue
    }
    resolutions.set(task.uid, derivation.parentUid === null
      ? { kind: 'undecided', candidates: parentCandidatesOf(document, task.uid), enclosing: derivation.candidates.length }
      : { kind: 'derived', parentUid: derivation.parentUid })
  }
  return resolutions
}

// <generated -- do not edit by hand>
// Single source of truth:
//   docs/spec/_source/settings.json (table T-206)
//   docs/spec/01-04-requirements.md (tables T-310, T-311)
// Rebuild: npm run gen   ||   npm run gen:check fails on drift.
// Spec: T-206
const NOT_STORED_BOTTLENECK_THRESHOLD: {
  readonly 'S-397': number
} = {
  'S-397': 1,
}

// Spec: T-310, T-311, DX-3
const FINDING_LAYERS: Readonly<Record<string, number>> = {
  'VC-1': 1,
  'VC-2': 1,
  'VC-3': 1,
  'VC-4': 2,
  'VC-5': 3,
  'VC-6': 3,
  'VC-7': 3,
  'VC-9': 4,
  'VC-10': 4,
  'VC-11': 4,
  'VC-12': 4,
  'VC-13': 5,
  'VC-14': 5,
  'VC-15': 5,
  'VS-1': 1,
  'VS-2': 2,
  'VS-3': 5,
  'VS-4': 5,
  'VS-5': 6,
  'VS-6': 4,
}
// </generated>
