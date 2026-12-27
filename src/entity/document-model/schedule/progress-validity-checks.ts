// File: Schedule: the findings of the progress checks (tables T-310 to T-312), read off the facts UF-184 indexes: contradictions, suspicions and omissions.
// @unit      UF-270   (docs/spec/05-07-design.md, table T-075)
// @component Schedule, layer documentModel (table T-062)
// @purity    pure

import { MINUTES_PER_CALENDAR_DAY, compareDays, serial, textOfDay, type CalendarDay } from './calendar-day'
import {
  NO_ROWS,
  actualInstants,
  bindsPredecessorFinish,
  bindsSuccessorStart,
  columnsOf,
  extremeEnd,
  findingOf,
  hasBindingEndHappened,
  isBefore,
  isFinished,
  isStarted,
  linkHolds,
  plannedInstants,
  ringMembersOf,
  sameDay,
  successorMapOf,
  type DelayFinding,
  type EndsReader,
  type Facts,
} from './delay-diagnostics'
import { progressPointDayOf } from './plan-actual-state'
import type { Task } from './schedule'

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
export function contradictionsOf(facts: Facts): readonly DelayFinding[] {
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
export function suspicionsOf(facts: Facts, toleranceDays: number): readonly DelayFinding[] {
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
export function omissionsOf(facts: Facts): readonly DelayFinding[] {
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
