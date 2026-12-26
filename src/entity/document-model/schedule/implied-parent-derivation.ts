// File: Schedule: the parent of a Task that states none (table T-318), its candidates and how it is decided.
// @unit      UF-272  (docs/spec/05-07-design.md, table T-075)
// @component Schedule, layer documentModel (table T-062)
// @purity    pure

import { calendarDaysBetween, compareDays, type CalendarDay } from './calendar-day'
import type { ScheduleData, Task } from './schedule'

// Why: the planned days of a Task as the diagnosis reads them, passed in so this unit never imports the diagnosis.
export type PlannedDaysOf = (task: Task) => { readonly start: CalendarDay | null; readonly finish: CalendarDay | null }

export interface ParentDerivation {
  readonly parentUid: number | null
  readonly candidates: readonly number[]
}

export type ParentTaskResolution =
  | { readonly kind: 'stated'; readonly parentUid: number }
  | { readonly kind: 'derived'; readonly parentUid: number }
  // Why: enclosing is the IP-1 count (0 or 2 and up), the reason no parent is decided; candidates is IP-4's whole order.
  | { readonly kind: 'undecided'; readonly candidates: readonly number[]; readonly enclosing: number }
  | { readonly kind: 'root' }

const NO_TASKS: readonly Task[] = []

type PlannedDays = ReturnType<PlannedDaysOf>

/** @purity pure */
function endsBeforeStart(first: PlannedDays, second: PlannedDays): boolean {
  return first.finish !== null && second.start !== null && compareDays(first.finish, second.start) < 0
}

/** @purity pure */
export function parentTaskGroupIdsOf(schedule: ScheduleData): ReadonlyMap<string, string | null> {
  return new Map((schedule.taskGroups ?? []).map((group) => [group.id, group.parentTaskGroupId ?? null]))
}

// Spec: IP-1, IMPS-695
/** @purity pure */
function encloses(planned: PlannedDaysOf, parent: Task, child: Task): boolean {
  const outer = planned(parent)
  const inner = planned(child)
  if (parent.milestone === true || outer.start === null || outer.finish === null) return false
  if (inner.start === null || inner.finish === null) return false
  return compareDays(outer.start, inner.start) <= 0 && compareDays(inner.finish, outer.finish) <= 0
}

// Spec: IMPS-695, IMPS-696
// Why: a point holds no span, so a stated parent that is a milestone is read as no parent and the child is derived.
/** @purity pure */
export function statedParentUidOf(task: Task, byUid: ReadonlyMap<number, Task>): number | null {
  const parent = task.parentTaskUid === undefined ? undefined : byUid.get(task.parentTaskUid)
  return parent?.milestone === true ? null : (task.parentTaskUid ?? null)
}

// Spec: IP-1, IP-5
// Why: a parent is looked for only on the task group the task's own task group hangs under, never on another branch at
// that depth; a task group above that draws no span bar means the plan is built of rows alone, so the task is a root.
/** @purity pure */
export function parentRowsOf(schedule: ScheduleData, tasks: readonly Task[]): ReadonlyMap<number, readonly Task[]> {
  const aboveOf = parentTaskGroupIdsOf(schedule)
  const drawnOn = new Map<string, Task[]>()
  for (const task of tasks) drawnOn.set(task.grs.taskGroupId, [...(drawnOn.get(task.grs.taskGroupId) ?? []), task])
  const rows = new Map<number, readonly Task[]>()
  for (const task of tasks) {
    const above = aboveOf.get(task.grs.taskGroupId) ?? null
    const bars = above === null ? NO_TASKS : (drawnOn.get(above) ?? NO_TASKS)
    if (bars.some((bar) => bar.milestone !== true)) rows.set(task.uid, bars)
  }
  return rows
}

// Spec: FR-135, IP-2, IP-3, IMPS-694
/** @purity pure */
export function derivedParentsOf(planned: PlannedDaysOf, tasks: readonly Task[], byUid: ReadonlyMap<number, Task>,
                                 parentRowOf: ReadonlyMap<number, readonly Task[]>): ReadonlyMap<number, ParentDerivation> {
  const derived = new Map<number, ParentDerivation>()
  for (const task of tasks) {
    const row = parentRowOf.get(task.uid)
    // Why: a task with no row above holding a span bar is a root (IP-5), so no parent is derived (PND-605, JDG-823).
    if (statedParentUidOf(task, byUid) !== null || row === undefined) continue
    const candidates = row.filter((bar) => encloses(planned, bar, task)).map((bar) => bar.uid)
    derived.set(task.uid, { parentUid: candidates.length === 1 ? (candidates[0] ?? null) : null, candidates })
  }
  return derived
}

/** @purity pure */
export function parentTasksOf(tasks: readonly Task[], byUid: ReadonlyMap<number, Task>,
                              derivations: ReadonlyMap<number, ParentDerivation>): ReadonlyMap<number, number> {
  const parents = new Map<number, number>()
  for (const task of tasks) {
    const parent = statedParentUidOf(task, byUid) ?? derivations.get(task.uid)?.parentUid ?? null
    if (parent !== null && byUid.has(parent)) parents.set(task.uid, parent)
  }
  return parents
}

/** @purity pure */
function nearestEndDays(planned: PlannedDaysOf, bar: Task, child: Task): number {
  const outer = planned(bar)
  const inner = planned(child)
  const gaps = [[inner.start, outer.finish], [inner.finish, outer.start]]
    .flatMap(([a, b]) => (a === null || a === undefined || b === null || b === undefined
      ? [] : [Math.abs(calendarDaysBetween(a, b))]))
  return gaps.length === 0 ? Number.POSITIVE_INFINITY : Math.min(...gaps)
}

// Spec: IP-4, IMPS-1405
// Why: bars are the dated span bars of the child's parent row that do not descend from the child.
/** @purity pure */
export function orderedParentCandidates(planned: PlannedDaysOf, child: Task, bars: readonly Task[]): readonly number[] {
  /** @purity pure */
  const overlaps = (bar: Task): boolean => !endsBeforeStart(planned(child), planned(bar)) && !endsBeforeStart(planned(bar), planned(child))
  const rankOf = (bar: Task): number => (encloses(planned, bar, child) ? 0 : overlaps(bar) ? 1 : 2)
  return bars
    .map((bar, order) => ({ bar, order, rank: rankOf(bar), near: nearestEndDays(planned, bar, child) }))
    .sort((a, b) => a.rank - b.rank || (a.rank === 2 ? a.near - b.near : 0) || a.order - b.order)
    .map((one) => one.bar.uid)
}

// Spec: FR-135, IP-2, IP-4, IP-5, VO-4, IMPS-696, PTL-11, IMPS-693
// Why: null when the Task states a parent the document does not hold; candidatesOf runs only for an undecided child.
/** @purity pure */
export function parentTaskResolutionOf(task: Task, byUid: ReadonlyMap<number, Task>, derivation: ParentDerivation | undefined,
                                       candidatesOf: () => readonly number[]): ParentTaskResolution | null {
  // Why: FR-135 reads a stated milestone parent as no parent, so that child falls through to the derivation.
  const statedUid = statedParentUidOf(task, byUid)
  if (statedUid !== null) return byUid.has(statedUid) ? { kind: 'stated', parentUid: statedUid } : null
  if (derivation === undefined) return { kind: 'root' }
  return derivation.parentUid === null
    ? { kind: 'undecided', candidates: candidatesOf(), enclosing: derivation.candidates.length }
    : { kind: 'derived', parentUid: derivation.parentUid }
}
