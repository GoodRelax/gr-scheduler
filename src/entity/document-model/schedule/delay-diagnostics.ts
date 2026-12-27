// File: Schedule: the Delay Diagnosis report, built from the progress checks, bottlenecks, unstated parents and milestones.
// @unit      UF-184  (docs/spec/05-07-design.md, table T-075)
// @component Schedule, layer documentModel (table T-062)
// @purity    pure
// Generated region at the end: docs/spec/_source/settings.json (table T-206). Do not edit by hand; npm run gen.

import { SETTINGS_CONSTANTS, SETTINGS_DEFAULTS, type DocumentSettings } from '../document-settings/document-settings'
import {
  MINUTES_PER_CALENDAR_DAY,
  compareDays,
  dayOf,
  serial,
  textOfInstant,
  type CalendarDay,
  type StoredText,
} from './calendar-day'
import { planActualState } from './plan-actual-state'
import { taskMapOf, type PredecessorLink, type ScheduleData, type Task } from './schedule'
import {
  derivedParentsOf,
  orderedParentCandidates,
  parentRowsOf,
  parentTaskGroupIdsOf,
  parentTaskResolutionOf,
  parentTasksOf,
  type ParentDerivation,
  type ParentTaskResolution,
} from './implied-parent-derivation'
import { contradictionsOf, omissionsOf, suspicionsOf } from './progress-validity-checks'
import { flowsOf, markerStatesOf, pushOutsOf, wallsOf } from './bottleneck-detection'
export { diagnosedMarkerRowsOf } from './bottleneck-detection'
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
export type FindingKind = 'contradiction' | 'suspicion' | 'omission'

// Spec: AV-25, AV-30, JDG-3285
export type FindingReason = keyof typeof FINDING_ROW_OF_REASON
export type FindingRow = (typeof FINDING_ROW_OF_REASON)[FindingReason]
export type DiagnosisBlockerCause = keyof typeof BLOCKER_ROW_OF_CAUSE

/** @purity pure */
export function findingReasonsInRowOrder(): readonly FindingReason[] {
  return Object.keys(FINDING_ROW_OF_REASON) as FindingReason[]
}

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

// Why: the fields of AV-9 but fixProposals and fixLogEntries, which the Agent API adds from the fix tables.
export interface DelayDiagnosticsReport {
  readonly isDiagnosed: boolean
  readonly statusDate: string | null
  readonly findings: readonly DelayFinding[]
  readonly bottlenecks: readonly Bottleneck[]
  readonly endTaskDelays: readonly EndTaskDelay[]
  readonly diagnosisBlockers: readonly DiagnosisBlocker[]
  readonly unreliableTaskCount: number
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

export const FINISH_TO_FINISH = 0
export const FINISH_TO_START = 1
export const START_TO_FINISH = 2
export const START_TO_START = 3

type ScalarColumn = {
  [K in keyof Task]-?: NonNullable<Task[K]> extends string | number | boolean ? K : never
}[keyof Task]

// Why: the two groups the report reads, not a ScheduleDocument, whose component imports this one and would close a cycle.
interface DiagnosedDocument {
  readonly scheduleData: ScheduleData
  readonly documentSettings?: Pick<DocumentSettings, 'delayDiagnosisSettings'>
}

export const NO_ROWS: readonly never[] = []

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
export interface Link {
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

export interface Facts extends Structure {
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
export interface Flow {
  readonly earliestStart: number
  readonly estimatedFinish: number
  readonly inheritedDelayMinutes: number
  readonly selfDelayMinutes: number
  readonly drivers: readonly number[]
}

export interface Walls {
  readonly walls: readonly DiagnosisBlocker[]
  readonly unreliable: ReadonlySet<number>
  readonly cut: ReadonlySet<number>
  readonly undiagnosable: ReadonlySet<number>
}

export interface PushOuts {
  readonly terminals: readonly EndTaskDelay[]
  readonly quantities: readonly DelayQuantities[]
}

// Spec: IMPS-565, IMPS-566
/** @purity pure */
export function isFinished(task: Task): boolean {
  return planActualState(task) === 'finished'
}

/** @purity pure */
export function isStarted(task: Task): boolean {
  return planActualState(task) !== 'notStarted'
}

// Spec: VC-13, VO-1, T-018
// Why: a link binds one end of the predecessor to one end of the successor; SS and SF bind the predecessor's start.
/** @purity pure */
export function hasBindingEndHappened(predecessor: Task, linkType: number): boolean {
  const bindsByStart = linkType === START_TO_START || linkType === START_TO_FINISH
  return bindsByStart ? isStarted(predecessor) : isFinished(predecessor)
}

// Spec: VC-13, AV-25
/** @purity pure */
export function bindsPredecessorFinish(linkType: number): boolean {
  return linkType !== START_TO_START && linkType !== START_TO_FINISH
}

// Spec: VS-3, VO-1, BD-2
/** @purity pure */
export function bindsSuccessorStart(linkType: number): boolean {
  return linkType === FINISH_TO_START || linkType === START_TO_START
}

/** @purity pure */
export function isBefore(a: CalendarDay | null, b: CalendarDay | null): boolean {
  return a !== null && b !== null && compareDays(a, b) < 0
}

/** @purity pure */
export function sameDay(a: CalendarDay | null, b: CalendarDay | null): boolean {
  if (a === null || b === null) return a === b
  return compareDays(a, b) === 0
}

export interface EndsReader {
  readonly day: (text: StoredText, side: DateTimeSide) => CalendarDay | null
  readonly startDay: (text: StoredText) => CalendarDay | null
  readonly planned: (task: Task) => Ends
  readonly actual: (task: Task) => Ends
}

// Spec: FR-054, T-310, IP-1, IMPS-2068, IMPS-2069, IMPS-2071
// Why: each Task's planned days are read once per reader, and a reader lives for one diagnosis or one answer.
/** @purity pure */
export function endsReaderOf(day: EndsReader['day']): EndsReader {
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
export function extremeEnd(children: readonly Task[], endsOf: (task: Task) => Ends, side: keyof Ends,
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
export function plannedInstants(facts: Facts, task: Task): Instants {
  return { start: facts.onSide(task.start, startSideOf(task)), finish: facts.onSide(task.finish, 'finish') }
}

// Spec: VS-4, FR-054
/** @purity pure */
export function actualInstants(facts: Facts, task: Task): Instants {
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
export function columnsOf(task: Task, names: readonly ScalarColumn[]): Record<string, FindingValue> {
  const values: Record<string, FindingValue> = {}
  for (const name of names) values[name] = task[name] ?? null
  return values
}

// Spec: IMPS-562
// Why: fixStageIndex counts from 0 (BGQA91 question 1, JDG-3776), the layer of tables T-310 and T-311 from 1.
/** @purity pure */
export function findingOf(reason: FindingReason, task: Task, values: Record<string, FindingValue>,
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
export function successorMapOf(edges: readonly { readonly from: number; readonly to: number }[]): ReadonlyMap<number, readonly number[]> {
  return new Map([...groupBy(edges, (edge) => edge.from)].map(([from, held]) => [from, held.map((edge) => edge.to)]))
}

/** @purity pure */
function structureOf(schedule: ScheduleData, ends: EndsReader = endsReaderOf(dayOnSideReader())): Structure {
  const tasks = schedule.tasks ?? NO_ROWS
  const byUid = taskMapOf(tasks)
  const taskGroupDepthByTask = taskGroupDepthByTaskOf(schedule)
  const tasksAtDepth = groupBy(tasks, (task) => taskGroupDepthByTask.get(task.uid))
  const parentRowOf = parentRowsOf(schedule, tasks)
  const derivations = derivedParentsOf(ends.planned, tasks, byUid, parentRowOf)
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
export function linkHolds(facts: Facts, dependency: PredecessorLink, predecessor: Instants, successor: Instants): boolean | null {
  const sides = boundSides(dependency.type, predecessor, successor)
  const lagMinutes = lagMinutesOf(dependency)
  if (sides === null || sides[0] === null || sides[1] === null || lagMinutes === null) return null
  return sides[0] >= laggedInstant(facts.walk, sides[1], lagMinutes)
}

// Spec: VC-1
/** @purity pure */
export function ringMembersOf(tasks: readonly Task[], successorsOf: ReadonlyMap<number, readonly number[]>): ReadonlySet<number> {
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

// Spec: T-316, DW-1, DW-2, DW-3, AV-30
// Why: the screen words a blocker by its row of table T-316; the Agent API answers with the name (JDG-4475).
/** @purity pure */
export function blockerRowOf(cause: DiagnosisBlockerCause): (typeof BLOCKER_ROW_OF_CAUSE)[DiagnosisBlockerCause] {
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
    unreliableTaskCount: 0, diagnosisMarks: [], finishedDelayContributions: [], derivedParentTasks: [], delays: [],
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
    unreliableTaskCount: facts.tasks.filter((task) => doubted.has(task.uid)).length,
    diagnosisMarks: markerStatesOf(facts, doubted, bottlenecks),
    finishedDelayContributions: pushing.filter((one) => !isOpen(one.taskUid)),
    derivedParentTasks: [...facts.derivations]
      .flatMap(([uid, one]) => (one.parentUid === null ? [] : [{ taskUid: uid, parentTaskUid: one.parentUid }])),
    delays: lateDaysOf(facts),
    estimatedFinishes: estimatedFinishTextsOf(flows, undiagnosable),
  }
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
  return orderedParentCandidates(ends.planned, child, bars)
}

// Spec: FR-135, IP-2, IP-4, IP-5, VO-4, IMPS-696, PTL-11, IMPS-693
// Why: read off the same derivation the report uses, so the arrows and the diagnosis never disagree on a parent.
// Why: onlyTaskUid answers one Task (PTL-15), so a panel showing one child does not order every undecided child's candidates.
/** @purity pure */
export function parentTaskResolutionsOf(document: DiagnosedDocument, onlyTaskUid?: number): ReadonlyMap<number, ParentTaskResolution> {
  const { tasks, byUid, derivations } = structureOf(document.scheduleData)
  const resolutions = new Map<number, ParentTaskResolution>()
  for (const task of onlyTaskUid === undefined ? tasks : tasks.filter((one) => one.uid === onlyTaskUid)) {
    const resolution = parentTaskResolutionOf(task, byUid, derivations.get(task.uid), () => parentCandidatesOf(document, task.uid))
    if (resolution !== null) resolutions.set(task.uid, resolution)
  }
  return resolutions
}

// <generated -- do not edit by hand>
// Single source of truth:
//   docs/spec/_source/settings.json (table T-206)
//   docs/spec/01-04-requirements.md (tables T-310, T-311, T-312, T-316)
// Rebuild: npm run gen   ||   npm run gen:check fails on drift.
// Spec: T-206
const NOT_STORED_BOTTLENECK_THRESHOLD: {
  readonly 'S-397': number
} = {
  'S-397': 1,
}

// Spec: T-310, T-311, T-312, AV-25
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

// Spec: T-316, AV-30
const BLOCKER_ROW_OF_CAUSE = {
  contradiction: 'DW-1',
  derivedParentUndetermined: 'DW-2',
  milestoneWithoutPredecessor: 'DW-3',
} as const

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
