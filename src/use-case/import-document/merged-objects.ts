// File: ImportDocument: merges each kind of object (FR-087) and reports the tasks the merge left untouched.
// @unit      UF-281  (docs/spec/05-07-design.md, table T-075)
// @component ImportDocument, layer UseCase (table T-062)
// @purity    pure

import type { Document } from '../../entity/document-model/document/document'
import { SETTINGS_CONSTANTS, type DocumentSettings } from '../../entity/document-model/document-settings/document-settings'
import {
  type Assignment,
  type BaselineTask,
  blankTaskStyle,
  carriedUidsOf,
  highestUidIn,
  isOverMsProjectUrlLimit,
  type Calendar,
  type CommentBox,
  type HighlightBox,
  type ImportOrigin,
  type LeaderTarget,
  type PredecessorLink,
  type Project,
  type Resource,
  type ScheduleData,
  type Task,
  type TaskGroup,
  type TaskStyle,
  UID_CEILING,
  readOnlyTaskGroupIdsOf,
  taskGroupDepthOf,
  taskGroupRankById,
  withPredecessorLinks,
} from '../../entity/document-model/schedule/schedule'
import { mergeReportOf } from './import-report'
import {
  type AddedAsDifferent,
  assignmentKey,
  calendarContentKey,
  type CurrentIndex,
  type DroppedReference,
  heldValue,
  type ImportOutcome,
  type ImportRequest,
  documentMergeCountOf,
  type IncomingPlan,
  indexBy,
  isNamedAlike,
  type MergeCandidate,
  type MergeChoices,
  type MergeItemToDelete,
  type MergeLists,
  mergeListsBothOf,
  NO_ROWS,
  NO_SETTINGS,
  PROFILE_COLUMNS,
  refuse,
  type SourceJudgment,
  type TaskMapping,
  uidKeptUnlessHeld,
} from './import-document'

// Spec: MG-8, IV-22, AT-100, AT-101
// Why: the kept style keeps its look, but a shape of the wrong kind gives way to the default shape of the task's kind.
/** @purity pure */
function styleFollowingMilestone(kept: TaskStyle, task: Task): TaskStyle {
  const isMilestone = task.milestone === true
  if (isMilestone ? kept.milestoneShape !== undefined : kept.taskShape !== undefined) return kept
  const { taskShape: _shape, milestoneShape: _mark, ...look } = kept
  const blank = blankTaskStyle(isMilestone)
  return isMilestone ? { ...look, milestoneShape: blank.milestoneShape ?? 'diamond' } : { ...look, taskShape: blank.taskShape ?? 'rectangle' }
}

interface MergeInput {
  readonly request: ImportRequest
  readonly index: CurrentIndex
  readonly answers: MergeChoices
  readonly source: SourceJudgment
  readonly plans: ReadonlyMap<number, IncomingPlan>
  readonly candidates: readonly MergeCandidate[]
  readonly decided: ReadonlyMap<number, TaskMapping>
  readonly keptProfileRows: readonly string[]
}

// Why: one high-water mark moves through every step of a merge, so each step hands it on.
export interface MergeTally {
  highWater: number
  readonly dropped: DroppedReference[]
}

// Spec: MG-20, IMPS-2391
// Why: a carried row is written back with its own uid, so a row added with that uid would stand in the file as its double.
/** @purity pure */
function heldUidsOf(
  rows: readonly { readonly uid: number }[],
  carriedRows: Parameters<typeof carriedUidsOf>[0],
  pointedUids: readonly number[] = NO_ROWS,
): Set<number> {
  return new Set([...rows.map((row) => row.uid), ...carriedUidsOf(carriedRows), ...pointedUids])
}

/** @purity pure */
function highestUidBefore({ current, incoming }: ImportRequest): number {
  return Math.max(highestUidIn(current.scheduleData), highestUidIn(incoming.scheduleData))
}

/** @purity pure */
function uidLimitRefusalOf(request: ImportRequest, highestAfter: number): ImportOutcome {
  const highestBefore = highestUidBefore(request)
  const left = Math.max(0, UID_CEILING - highestBefore)
  const what = `the merge needs ${highestAfter - highestBefore} uid(s), but ${left} uid(s) are left, because the last uid is ${UID_CEILING}`
  return refuse({ reason: 'uidLimitReached', rule: 'MG-19', what })
}

/** @purity pure */
function withAncestorsOf<Key>(start: Key, parentOf: (key: Key) => Key | undefined): ReadonlySet<Key> {
  const path = new Set<Key>()
  for (let at: Key | undefined = start; at !== undefined && !path.has(at); at = parentOf(at)) path.add(at)
  return path
}

// Spec: MG-21, GP-1, GP-7
// Why: GRS refuses deleting a task alone in a task group with allowedEditorIds, so such a task leaves the copy with its task group.
// A task group whose tasks would all be refused leaves whole, so a long list stays short and loses nothing else.
/** @purity pure */
function itemsToDeleteOf({ tasks, taskGroups }: MergeLists, refusedUids: ReadonlySet<number>): readonly MergeItemToDelete[] {
  const taskByUid = indexBy(tasks, (task) => task.uid)
  const groupById = indexBy(taskGroups, (group) => group.id)
  const tasksUpFrom = (uid: number): ReadonlySet<number> => withAncestorsOf(uid, (at) => taskByUid.get(at)?.parentTaskUid)
  const groupsUpFrom = (id: string): ReadonlySet<string> => withAncestorsOf(id, (at) => groupById.get(at)?.parentTaskGroupId)
  const mixedUids = new Set(tasks.filter((task) => !refusedUids.has(task.uid)).flatMap((task) => [...tasksUpFrom(task.uid)]))
  const mixedGroupIds = new Set(tasks.filter((task) => mixedUids.has(task.uid)).flatMap((task) => [...groupsUpFrom(task.grs.taskGroupId)]))
  const refused = tasks.filter((task) => refusedUids.has(task.uid))
  const deletedIds = new Set(refused.map((task) => task.grs.taskGroupId)
    .filter((id) => !mixedGroupIds.has(id) || groupById.get(id)?.allowedEditorIds !== undefined))
  const isGroupGone = (id: string): boolean => [...groupsUpFrom(id)].some((one) => deletedIds.has(one))
  const isGoneWithAnother = (task: Task): boolean => [...tasksUpFrom(task.uid)].some((uid) =>
    (uid !== task.uid && refusedUids.has(uid)) || isGroupGone(taskByUid.get(uid)?.grs.taskGroupId ?? task.grs.taskGroupId))
  return [
    ...taskGroups.filter((group) => deletedIds.has(group.id) && !(group.parentTaskGroupId !== undefined && isGroupGone(group.parentTaskGroupId)))
      .map(/** @purity pure */ (group): MergeItemToDelete => ({ kind: 'taskGroup', taskGroupName: group.name ?? null })),
    ...refused.filter((task) => !isGoneWithAnother(task)).map(/** @purity pure */ (task): MergeItemToDelete =>
      ({ kind: 'task', taskName: task.name ?? null, taskGroupName: groupById.get(task.grs.taskGroupId)?.name ?? null })),
  ]
}

// Spec: MG-21, GP-1
/** @purity pure */
function readOnlyRefusalOf(incoming: MergeLists, refusedUids: ReadonlySet<number>): ImportOutcome | null {
  if (refusedUids.size === 0) return null
  const what = `the merge would write to task groups that have allowedEditorIds, by the tasks ${[...refusedUids].join(', ')} of the file`
  return refuse({ reason: 'mergeIntoReadOnlyTaskGroup', rule: 'MG-21', what, itemsToDelete: itemsToDeleteOf(incoming, refusedUids) })
}

// Spec: MG-23, S-125, IV-5
// Why: a tree past the limit would be saved into a file that GRS refuses to open.
/** @purity pure */
function tooDeepRefusalOf(taskGroups: readonly TaskGroup[]): ImportOutcome | null {
  const byId = indexBy(taskGroups, (group) => group.id)
  const limit = SETTINGS_CONSTANTS.maxGroupDepth
  const tooDeep = taskGroups.filter((group) => taskGroupDepthOf(byId, group) > limit)
  if (tooDeep.length === 0) return null
  const rankById = taskGroupRankById(taskGroups)
  const first = tooDeep.reduce((best, group) => ((rankById.get(group.id) ?? 0) < (rankById.get(best.id) ?? 0) ? group : best))
  const what = `the merge would put ${tooDeep.length} task group(s) past the deepest depth ${limit}, first the task group ${first.id}`
  return refuse({ reason: 'taskGroupTreeTooDeep', rule: 'MG-23', what, taskGroupName: first.name ?? null })
}

// Spec: T-032, MG-5, MG-20, FR-021
// Why: keep an incoming uid unless taken; re-issuing it would lose FR-021's round trip.
/** @purity pure */
function mergedCalendars(
  current: MergeLists,
  incoming: MergeLists,
  input: MergeInput,
  tally: MergeTally,
): { readonly calendars: readonly Calendar[]; readonly calendarUidOf: ReadonlyMap<number, number> } {
  const calendars: Calendar[] = [...current.calendars]
  const heldCalendarUids = heldUidsOf(current.calendars, input.request.current.scheduleData.passthroughCalendars)
  const calendarUidOf = new Map<number, number>()
  for (const calendar of incoming.calendars) {
    const held = input.index.calendarUidByContent.get(calendarContentKey(calendar))
    if (held !== undefined) {
      calendarUidOf.set(calendar.uid, held)
      continue
    }
    const uid = uidKeptUnlessHeld(calendar.uid, heldCalendarUids, tally.highWater)
    tally.highWater = Math.max(tally.highWater, uid)
    heldCalendarUids.add(uid)
    calendars.push({ ...calendar, uid })
    calendarUidOf.set(calendar.uid, uid)
  }
  return { calendars, calendarUidOf }
}

// Spec: T-032, MG-5, MG-20
/** @purity pure */
function mergedResources(
  current: MergeLists,
  incoming: MergeLists,
  input: MergeInput,
  calendarUidOf: ReadonlyMap<number, number>,
  tally: MergeTally,
): { readonly resources: readonly Resource[]; readonly resourceUidOf: ReadonlyMap<number, number> } {
  const resources: Resource[] = [...current.resources]
  const { passthroughResources, passthroughAssignments } = input.request.current.scheduleData
  const heldResourceUids = heldUidsOf(current.resources, passthroughResources, carriedUidsOf(passthroughAssignments, 'ResourceUID'))
  const resourceUidOf = new Map<number, number>()
  for (const resource of incoming.resources) {
    const held = resource.name === undefined ? undefined : input.index.resourceUidByName.get(resource.name)
    if (held !== undefined) {
      resourceUidOf.set(resource.uid, held)
      continue
    }
    const uid = uidKeptUnlessHeld(resource.uid, heldResourceUids, tally.highWater)
    tally.highWater = Math.max(tally.highWater, uid)
    heldResourceUids.add(uid)
    const { calendarUid: heldCalendar, ...rest } = resource
    const calendarUid = heldCalendar === undefined ? undefined : calendarUidOf.get(heldCalendar)
    resources.push(calendarUid === undefined ? { ...rest, uid } : { ...rest, uid, calendarUid })
    resourceUidOf.set(resource.uid, uid)
  }
  return { resources, resourceUidOf }
}

interface TaskUidMapping {
  readonly mergedUidOf: ReadonlyMap<number, number>
  readonly overwritten: readonly number[]
  readonly added: readonly number[]
  readonly addedAsDifferent: readonly AddedAsDifferent[]
}

// Spec: MG-3
// Why: a candidate answered "same" takes its current task even from a task carried there by origin; the one not
// taken is added as a separate task, so neither is dropped.
/** @purity pure */
function currentTasksTakenByUid(input: MergeInput): ReadonlySet<number> {
  const taken = new Set<number>()
  for (const candidate of input.candidates) {
    if (input.decided.get(candidate.incomingTaskUid) === 'same') taken.add(candidate.currentTaskUid)
  }
  return taken
}

// Spec: T-032, MG-2, MG-3, MG-20
// Why: resolved before writing, since a dependency or parent task may point at a later task.
/** @purity pure */
function mergedTaskUids(input: MergeInput, current: MergeLists, incoming: MergeLists, tally: MergeTally): TaskUidMapping {
  const mergedUidOf = new Map<number, number>()
  const overwritten: number[] = []
  const added: number[] = []
  const addedAsDifferent: AddedAsDifferent[] = []
  const takenByUid = currentTasksTakenByUid(input)
  const { baselineTasks, passthroughAssignments, passthroughTasks } = input.request.current.scheduleData
  const heldUids = heldUidsOf(current.tasks, passthroughTasks, carriedUidsOf(passthroughAssignments, 'TaskUID'))
  const baselineByUid = indexBy(baselineTasks ?? NO_ROWS, (row) => row.uid)
  for (const task of incoming.tasks) {
    const plan = input.plans.get(task.uid) ?? { kind: 'fresh' as const }
    const isCarriedOver = plan.kind === 'carried' && !takenByUid.has(plan.currentTaskUid)
    // Trap: every candidate is in decided only because mergedDocument refused unanswered ones.
    if (isCarriedOver || (plan.kind === 'candidate' && input.decided.get(task.uid) === 'same')) {
      mergedUidOf.set(task.uid, plan.currentTaskUid)
      overwritten.push(plan.currentTaskUid)
    } else if (plan.kind !== 'fresh') {
      tally.highWater += 1
      mergedUidOf.set(task.uid, tally.highWater)
      added.push(tally.highWater)
      addedAsDifferent.push({ incomingTaskUid: task.uid, taskUid: tally.highWater })
    } else {
      const baseline = baselineByUid.get(task.uid)
      const isBaselineOfOther = baseline !== undefined && !isNamedAlike(baseline, task)
      const uid = isBaselineOfOther ? tally.highWater + 1 : uidKeptUnlessHeld(task.uid, heldUids, tally.highWater)
      tally.highWater = Math.max(tally.highWater, uid)
      mergedUidOf.set(task.uid, uid)
      added.push(uid)
    }
  }
  return { mergedUidOf, overwritten, added, addedAsDifferent }
}

// Spec: T-050, IV-2
// Why: a reference the merge cannot resolve is dropped, not redirected; pointing it at whatever holds that uid
// here would decide FR-022.
/** @purity pure */
function mappedReference(
  held: number | undefined,
  uidOf: ReadonlyMap<number, number>,
  dropped: DroppedReference,
  tally: MergeTally,
): number | undefined {
  if (held === undefined) return undefined
  const mapped = uidOf.get(held)
  if (mapped === undefined) tally.dropped.push(dropped)
  return mapped
}

/** @purity pure */
function mergedPredecessorLinks(task: Task, uid: number, mergedUidOf: ReadonlyMap<number, number>, tally: MergeTally): readonly PredecessorLink[] {
  const links: PredecessorLink[] = []
  for (const link of task.predecessorLinks ?? NO_ROWS) {
    const owner = String(uid)
    const missing = { what: 'dependency', owner, missing: `predecessorUid ${link.predecessorUid}` } as const
    const predecessorUid = mappedReference(link.predecessorUid, mergedUidOf, missing, tally)
    if (predecessorUid !== undefined) links.push({ ...link, predecessorUid })
  }
  return links
}

interface MergeContext {
  readonly input: MergeInput
  readonly incomingProject: Project
  readonly documentMergeCount: number
  readonly uids: TaskUidMapping
  readonly taskGroupIdOf: ReadonlyMap<string, string>
}

// Spec: MG-17
// Why: an empty element may be MS Project writing back a link GRS sent as a title alone; it names no URL.
/** @purity pure */
function isUrlInFile(task: Task): boolean {
  const kept = task.grs.passthrough?.['HyperlinkAddress']
  return task.hyperlinkAddress !== undefined || (kept !== undefined && kept !== '')
}

// Spec: T-032, MG-17, EX-60
// Why: MS Project holds no URL that long, so a file without one never says the URL was removed; nothing is told.
/** @purity pure */
function isLongUrlKept(task: Task, held: unknown, context: MergeContext): held is string {
  return context.input.request.format === 'mspdi' && typeof held === 'string' && isOverMsProjectUrlLimit(held) && !isUrlInFile(task)
}

/** @purity pure */
function keptLongUrlOf(task: Task, uid: number, context: MergeContext): Partial<Pick<Task, 'hyperlinkAddress'>> {
  const held = context.input.index.taskByUid.get(uid)?.hyperlinkAddress
  return isLongUrlKept(task, held, context) ? { hyperlinkAddress: held } : {}
}

// Spec: MG-17, IMPS-2330
// Why: a URL kept in passthrough stays where the document held it.
/** @purity pure */
function keptLongPassthroughOf(task: Task, kept: Task, context: MergeContext): Partial<Pick<Task['grs'], 'passthrough'>> {
  const held = kept.grs.passthrough?.['HyperlinkAddress']
  return isLongUrlKept(task, held, context) ? { passthrough: { ...task.grs.passthrough, HyperlinkAddress: held } } : {}
}

// Spec: T-032, MG-8, AT-208, AT-210, FR-021
// Why: an MSPDI read of a task this document holds keeps the task's own GRS look and task group; every other
// merged task brings its own; each one records where it came from (importOrigin).
/** @purity pure */
function mergedGrsOf(task: Task, uid: number, context: MergeContext): Task['grs'] {
  const { request } = context.input
  const kept = context.input.index.taskByUid.get(uid)
  const sourceProjectUid = heldValue(context.incomingProject.uid)
  const importOrigin: ImportOrigin = {
    ...(sourceProjectUid === undefined ? {} : { sourceProjectUid }),
    sourceTaskUid: task.uid,
    importSessionId: request.importSessionId,
    documentMergeCountWhenLastIncluded: context.documentMergeCount,
  }
  if (request.format === 'grsJson' || kept === undefined) {
    return { ...task.grs, taskGroupId: context.taskGroupIdOf.get(task.grs.taskGroupId) ?? task.grs.taskGroupId, importOrigin }
  }
  const { aiUsageNote, style, taskGroupId } = kept.grs
  const { aiUsageNote: _ignored, ...incoming } = task.grs
  return {
    ...incoming,
    ...(aiUsageNote === undefined ? {} : { aiUsageNote }),
    ...keptLongPassthroughOf(task, kept, context),
    style: styleFollowingMilestone(style, task),
    taskGroupId,
    importOrigin,
  }
}

// Spec: T-032, MG-5, MG-8, IV-2
/** @purity pure */
function mergedTaskOf(task: Task, uid: number, context: MergeContext, tally: MergeTally): Task {
  const { mergedUidOf } = context.uids
  const owner = String(uid)
  const { parentTaskUid: heldParent, predecessorLinks: _links, ...rest } = task
  const parentTaskUid = mappedReference(heldParent, mergedUidOf,
    { what: 'parentTask', owner, missing: `parentTaskUid ${String(heldParent)}` }, tally)
  const merged: Task = {
    ...rest,
    ...keptLongUrlOf(task, uid, context),
    uid,
    ...(parentTaskUid === undefined ? {} : { parentTaskUid }),
    grs: mergedGrsOf(task, uid, context),
  }
  return withPredecessorLinks(merged, mergedPredecessorLinks(task, uid, mergedUidOf, tally))
}

// Spec: MG-8, MG-8a, MG-21
// Why: an overwrite may move a task, so the task group the task leaves is written too.
/** @purity pure */
function mergedTasks(
  current: MergeLists,
  incoming: MergeLists,
  context: MergeContext,
  tally: MergeTally,
): { readonly tasks: ReadonlyMap<number, Task>; readonly refusedUids: ReadonlySet<number> } {
  const tasks = indexBy(current.tasks, (task) => task.uid)
  const readOnlyIds = readOnlyTaskGroupIdsOf(context.input.request.current.scheduleData)
  const refusedUids = new Set<number>()
  for (const task of incoming.tasks) {
    const uid = context.uids.mergedUidOf.get(task.uid)
    if (uid === undefined) continue
    const held = context.input.index.taskByUid.get(uid)
    const merged = mergedTaskOf(task, uid, context, tally)
    if ((held !== undefined && readOnlyIds.has(held.grs.taskGroupId)) || readOnlyIds.has(merged.grs.taskGroupId)) refusedUids.add(task.uid)
    tasks.set(uid, merged)
  }
  return { tasks, refusedUids }
}

// Spec: T-032, MG-5, MG-20
/** @purity pure */
function mergedAssignments(
  current: MergeLists,
  incoming: MergeLists,
  input: MergeInput,
  uidOf: { readonly task: ReadonlyMap<number, number>; readonly resource: ReadonlyMap<number, number> },
  tally: MergeTally,
): readonly Assignment[] {
  const assignments: Assignment[] = [...current.assignments]
  const heldAssignmentUids = heldUidsOf(current.assignments, input.request.current.scheduleData.passthroughAssignments)
  const assignmentPairs = new Set(current.assignments.map((one) => assignmentKey(one.taskUid, one.resourceUid)))
  for (const assignment of incoming.assignments) {
    const taskUid = assignment.taskUid === undefined ? undefined : uidOf.task.get(assignment.taskUid)
    const resourceUid = assignment.resourceUid === undefined ? undefined : uidOf.resource.get(assignment.resourceUid)
    if ((assignment.taskUid !== undefined && taskUid === undefined) || (assignment.resourceUid !== undefined && resourceUid === undefined)) {
      const missing = `taskUid ${String(assignment.taskUid)} / resourceUid ${String(assignment.resourceUid)}`
      tally.dropped.push({ what: 'assignment', owner: String(assignment.uid), missing })
      continue
    }
    const pair = assignmentKey(taskUid, resourceUid)
    if (assignmentPairs.has(pair)) continue
    assignmentPairs.add(pair)
    const uid = uidKeptUnlessHeld(assignment.uid, heldAssignmentUids, tally.highWater)
    tally.highWater = Math.max(tally.highWater, uid)
    heldAssignmentUids.add(uid)
    const { taskUid: _task, resourceUid: _resource, ...rest } = assignment
    assignments.push({ ...rest, uid, ...(taskUid === undefined ? {} : { taskUid }), ...(resourceUid === undefined ? {} : { resourceUid }) })
  }
  return assignments
}

interface AnnotationContext {
  readonly index: CurrentIndex
  readonly mergedUidOf: ReadonlyMap<number, number>
  readonly taskGroupIdOf: ReadonlyMap<string, string>
}

// Spec: IMPS-833, RL-33, IV-2, MG-22
// Why: the leader follows its task's renumbered uid; a leader whose task group, task or highlight box the merge
// does not hold has no place left, so the box is dropped with its reference (beta holds no fallback point).
/** @purity pure */
function mergedLeaderTarget(
  box: CommentBox,
  taskGroupIds: ReadonlySet<string>,
  highlightBoxIds: ReadonlySet<string>,
  { mergedUidOf, taskGroupIdOf }: AnnotationContext,
): { readonly target: LeaderTarget } | { readonly missing: string } {
  const target = box.leaderTarget
  switch (target.type) {
    case 'freePoint': {
      const taskGroupId = taskGroupIdOf.get(target.taskGroupId) ?? target.taskGroupId
      return taskGroupIds.has(taskGroupId) ? { target: { ...target, taskGroupId } } : { missing: `taskGroupId ${target.taskGroupId}` }
    }
    case 'task': {
      const taskUid = mergedUidOf.get(target.taskUid)
      return taskUid === undefined ? { missing: `taskUid ${target.taskUid}` } : { target: { ...target, taskUid } }
    }
    case 'highlightBox':
      return highlightBoxIds.has(target.highlightBoxId) ? { target } : { missing: `highlightBoxId ${target.highlightBoxId}` }
  }
}

// Spec: T-032, FR-019, IV-2, MG-22
/** @purity pure */
export function mergedAnnotations(
  current: MergeLists,
  incoming: MergeLists,
  taskGroupIds: ReadonlySet<string>,
  context: AnnotationContext,
  tally: MergeTally,
): { readonly commentBoxes: readonly CommentBox[]; readonly highlightBoxes: readonly HighlightBox[] } {
  const highlightBoxes: HighlightBox[] = [...current.highlightBoxes]
  for (const box of incoming.highlightBoxes) {
    if (context.index.highlightBoxIds.has(box.id)) continue
    const firstTaskGroupId = context.taskGroupIdOf.get(box.firstTaskGroupId) ?? box.firstTaskGroupId
    const lastTaskGroupId = context.taskGroupIdOf.get(box.lastTaskGroupId) ?? box.lastTaskGroupId
    const missing = [firstTaskGroupId, lastTaskGroupId].find((id) => !taskGroupIds.has(id))
    if (missing !== undefined) {
      tally.dropped.push({ what: 'highlightBox', owner: box.id, missing: `taskGroupId ${missing}` })
      continue
    }
    highlightBoxes.push({ ...box, firstTaskGroupId, lastTaskGroupId })
  }
  const highlightBoxIds = new Set(highlightBoxes.map((box) => box.id))
  const commentBoxes: CommentBox[] = [...current.commentBoxes]
  for (const box of incoming.commentBoxes) {
    if (context.index.commentBoxIds.has(box.id)) continue
    const leader = mergedLeaderTarget(box, taskGroupIds, highlightBoxIds, context)
    if ('missing' in leader) {
      tally.dropped.push({ what: 'commentBox', owner: box.id, missing: leader.missing })
      continue
    }
    commentBoxes.push({ ...box, leaderTarget: leader.target })
  }
  return { commentBoxes, highlightBoxes }
}

/** @purity pure */
function taskGroupIdsOf(taskGroups: readonly TaskGroup[]): Set<string> {
  return new Set(taskGroups.map((group) => group.id))
}

// Spec: MG-18, AT-54
/** @purity pure */
function withRepresentative(group: TaskGroup, mergedUidOf: ReadonlyMap<number, number>): TaskGroup {
  const representativeTaskUid = group.representativeTaskUid === undefined ? undefined : mergedUidOf.get(group.representativeTaskUid)
  return representativeTaskUid === undefined ? group : { ...group, representativeTaskUid }
}

interface MergedTaskGroups {
  readonly taskGroups: readonly TaskGroup[]
  readonly taskGroupIdOf: ReadonlyMap<string, string>
}

export const NO_TASK_GROUP_IDS: ReadonlyMap<string, string> = new Map()

// Spec: MG-18, MG-22, MG-24
/** @purity pure */
function addedTaskGroupOf(group: TaskGroup, uids: TaskUidMapping, taskGroupIdOf: ReadonlyMap<string, string>): TaskGroup {
  const { parentTaskGroupId: parent, showMode: _shown, minHeightPx: _height, ...kept } = withRepresentative(group, uids.mergedUidOf)
  return {
    ...kept,
    id: taskGroupIdOf.get(group.id) ?? group.id,
    ...(parent === undefined ? {} : { parentTaskGroupId: taskGroupIdOf.get(parent) ?? parent }),
  }
}

// Spec: MG-18
// Why: an earlier GRS saved the representative with the uid of the file, so a task lying in the group of the same id counts too.
/** @purity pure */
function heldTaskGroupIdsOf(current: MergeLists, incoming: MergeLists, input: MergeInput, uids: TaskUidMapping): Map<string, string> {
  const overwritten = new Set(uids.overwritten)
  const heldIds = taskGroupIdsOf(current.taskGroups)
  const byRepresentative = indexBy(current.taskGroups, (group) => group.representativeTaskUid)
  const heldIdOf = new Map<string, string>()
  for (const { id, representativeTaskUid } of incoming.taskGroups) {
    const uid = representativeTaskUid === undefined ? undefined : uids.mergedUidOf.get(representativeTaskUid)
    if (uid === undefined || !overwritten.has(uid)) continue
    const isLyingInSameId = heldIds.has(id) && input.index.taskByUid.get(uid)?.grs.taskGroupId === id
    const heldId = byRepresentative.get(uid)?.id ?? (isLyingInSameId ? id : undefined)
    if (heldId !== undefined) heldIdOf.set(id, heldId)
  }
  return heldIdOf
}

// Spec: MG-18
/** @purity pure */
function taskGroupIdsToAdd(incoming: MergeLists, uids: TaskUidMapping, heldIdOf: ReadonlyMap<string, string>): ReadonlySet<string> {
  const added = new Set(uids.added)
  const groupById = indexBy(incoming.taskGroups, (group) => group.id)
  const toAdd = new Set<string>()
  for (const task of incoming.tasks) {
    if (!added.has(uids.mergedUidOf.get(task.uid) ?? task.uid)) continue
    let id: string | undefined = task.grs.taskGroupId
    while (id !== undefined && groupById.has(id) && !heldIdOf.has(id) && !toAdd.has(id)) {
      toAdd.add(id)
      id = groupById.get(id)?.parentTaskGroupId
    }
  }
  return toAdd
}

const UUID_HEAD_LENGTH = 'xxxxxxxx-xxxx-4xxx-yxxx-'.length
const UUID_TAIL_LENGTH = 12

// Spec: MG-18, MG-22, AT-51
// Why: a pure function may not mint a random UUID; the session id is one per import and the number one per task group.
/** @purity pure */
function newTaskGroupIdOf(importSessionId: string, number: number): string {
  return `${importSessionId.slice(0, UUID_HEAD_LENGTH)}${number.toString(16).padStart(UUID_TAIL_LENGTH, '0')}`
}

// Spec: MG-18, FR-058, UF-156
/** @purity pure */
function mergedMspdiTaskGroups(current: MergeLists, incoming: MergeLists, input: MergeInput, uids: TaskUidMapping): MergedTaskGroups {
  const taskGroupIdOf = heldTaskGroupIdsOf(current, incoming, input, uids)
  const toAdd = taskGroupIdsToAdd(incoming, uids, taskGroupIdOf)
  const heldIds = taskGroupIdsOf(current.taskGroups)
  const adding = incoming.taskGroups.filter((group) => toAdd.has(group.id))
  for (const group of adding) {
    const { id, representativeTaskUid } = withRepresentative(group, uids.mergedUidOf)
    const isIdTaken = heldIds.has(id) && representativeTaskUid !== undefined
    taskGroupIdOf.set(id, isIdTaken ? newTaskGroupIdOf(input.request.importSessionId, representativeTaskUid) : id)
  }
  return { taskGroups: [...current.taskGroups, ...adding.map((group) => addedTaskGroupOf(group, uids, taskGroupIdOf))], taskGroupIdOf }
}

// Spec: MG-22
/** @purity pure */
function taskGroupIdsSharedByTasks(current: MergeLists, incoming: MergeLists, input: MergeInput, uids: TaskUidMapping): ReadonlySet<string> {
  const overwritten = new Set(uids.overwritten)
  /** @purity pure */
  const overwrittenUidOf = (uid: number | undefined): number | undefined => {
    const mergedUid = uid === undefined ? undefined : uids.mergedUidOf.get(uid)
    return mergedUid !== undefined && overwritten.has(mergedUid) ? mergedUid : undefined
  }
  const shared = new Set<string>()
  for (const { uid, grs: { taskGroupId } } of incoming.tasks) {
    const held = overwrittenUidOf(uid)
    if (held !== undefined && input.index.taskByUid.get(held)?.grs.taskGroupId === taskGroupId) shared.add(taskGroupId)
  }
  const currentById = indexBy(current.taskGroups, (group) => group.id)
  for (const { id, representativeTaskUid } of incoming.taskGroups) {
    const held = overwrittenUidOf(representativeTaskUid)
    if (held !== undefined && currentById.get(id)?.representativeTaskUid === held) shared.add(id)
  }
  return shared
}

// Spec: MG-22, MG-3
// Why: ancestors are settled before names, because a task group matched by its name has a matched parent or none, so it adds no ancestor.
/** @purity pure */
function sameTaskGroupIdsOf(current: MergeLists, incoming: MergeLists, sharedByTasks: ReadonlySet<string>): ReadonlySet<string> {
  const currentById = indexBy(current.taskGroups, (group) => group.id)
  const incomingById = indexBy(incoming.taskGroups, (group) => group.id)
  const same = new Set<string>()
  for (const id of sharedByTasks) {
    const above = withAncestorsOf(id, (at) => currentById.get(at)?.parentTaskGroupId)
    for (const at of withAncestorsOf(id, (one) => incomingById.get(one)?.parentTaskGroupId)) if (above.has(at)) same.add(at)
  }
  /** @purity pure */
  const isSame = (id: string): boolean => {
    if (same.has(id)) return true
    const [mine, theirs] = [currentById.get(id), incomingById.get(id)]
    if (mine === undefined || theirs === undefined || !isNamedAlike(mine, theirs)) return false
    const parent = theirs.parentTaskGroupId
    return mine.parentTaskGroupId === parent && (parent === undefined || isSame(parent))
  }
  return new Set(incoming.taskGroups.map((group) => group.id).filter(isSame))
}

// Spec: MG-12, MG-22, MG-24, AT-51
/** @purity pure */
function mergedGrsJsonTaskGroups(current: MergeLists, incoming: MergeLists, input: MergeInput, uids: TaskUidMapping): MergedTaskGroups {
  const heldIds = taskGroupIdsOf(current.taskGroups)
  const sameIds = sameTaskGroupIdsOf(current, incoming, taskGroupIdsSharedByTasks(current, incoming, input, uids))
  const takenIds = new Set([...heldIds, ...taskGroupIdsOf(incoming.taskGroups)])
  const adding = incoming.taskGroups.filter((group) => !sameIds.has(group.id))
  const taskGroupIdOf = new Map<string, string>()
  let count = 0
  for (const { id } of adding) {
    if (!heldIds.has(id)) continue
    let newId = id
    while (takenIds.has(newId)) newId = newTaskGroupIdOf(input.request.importSessionId, (count += 1))
    takenIds.add(newId)
    taskGroupIdOf.set(id, newId)
  }
  return { taskGroups: [...current.taskGroups, ...adding.map((group) => addedTaskGroupOf(group, uids, taskGroupIdOf))], taskGroupIdOf }
}

// Spec: MG-13, AT-108
// Why: a tie leaves the last import unknown, and a wrong guess would tell the author to delete tasks of another file.
/** @purity pure */
function commonestImportCountOf(tasks: readonly Task[]): number | undefined {
  const heldBy = new Map<number, number>()
  for (const task of tasks) {
    const count = task.grs.importOrigin?.documentMergeCountWhenLastIncluded
    if (count !== undefined) heldBy.set(count, (heldBy.get(count) ?? 0) + 1)
  }
  const most = Math.max(0, ...heldBy.values())
  const commonest = [...heldBy.keys()].filter(/** @purity pure */ (count) => heldBy.get(count) === most)
  return commonest.length === 1 ? commonest[0] : undefined
}

// Spec: MG-2, MG-13
// Why: only the answers tell where a file without a Project UID came from; one "different" on that import makes it another file.
/** @purity pure */
function answeredImportCountOf(sameSource: readonly Task[], input: MergeInput, overwritten: ReadonlySet<number>): number | undefined {
  const count = commonestImportCountOf(sameSource.filter(/** @purity pure */ (task) => overwritten.has(task.uid)))
  const isAnotherFile = input.candidates.some(/** @purity pure */ ({ incomingTaskUid, currentTaskUid }) =>
    input.decided.get(incomingTaskUid) === 'different' &&
    sameSource.some(/** @purity pure */ (task) => task.uid === currentTaskUid && task.grs.importOrigin?.documentMergeCountWhenLastIncluded === count))
  return isAnotherFile ? undefined : count
}

// Spec: MG-11, MG-13, AT-106, AT-107, AT-108
/** @purity pure */
function taskUidsOfLastImport(current: MergeLists, incoming: MergeLists, input: MergeInput, uids: TaskUidMapping): ReadonlySet<number> {
  const projectUid = heldValue(incoming.project.uid)
  const sameSource = current.tasks.filter(/** @purity pure */ ({ grs: { importOrigin } }) =>
    importOrigin !== undefined && heldValue(importOrigin.sourceProjectUid) === projectUid)
  const lastCount = projectUid === undefined
    ? answeredImportCountOf(sameSource, input, new Set(uids.overwritten))
    : Math.max(0, ...sameSource.map(/** @purity pure */ (task) => task.grs.importOrigin?.documentMergeCountWhenLastIncluded ?? 0))
  const uidsInFile = new Set(incoming.tasks.map(/** @purity pure */ (task) => task.uid))
  return new Set(
    sameSource
      .filter(/** @purity pure */ ({ grs: { importOrigin } }) =>
        importOrigin !== undefined && importOrigin.documentMergeCountWhenLastIncluded === lastCount && !uidsInFile.has(importOrigin.sourceTaskUid))
      .map(/** @purity pure */ (task) => task.uid),
  )
}

// Spec: MG-7, MG-11
/** @purity pure */
function untouchedTaskReport(
  current: MergeLists,
  uids: TaskUidMapping,
  cameLastTime: ReadonlySet<number>,
): { readonly onlyInCurrent: readonly number[]; readonly missingSinceLastImport: readonly number[] } {
  const touched = new Set([...uids.overwritten, ...uids.added])
  const onlyInCurrent = current.tasks.map(/** @purity pure */ (task) => task.uid).filter(/** @purity pure */ (uid) => !touched.has(uid))
  return { onlyInCurrent, missingSinceLastImport: onlyInCurrent.filter(/** @purity pure */ (uid) => cameLastTime.has(uid)) }
}

// Spec: MG-12
/** @purity pure */
function mergedDocumentSettingsOf(input: MergeInput): DocumentSettings {
  return input.request.current.documentSettings ?? NO_SETTINGS
}

// Spec: T-032, MG-5, MG-8, MG-13, MG-8a, MG-18, MG-19, MG-21, MG-22, MG-23, IMPS-902
/** @purity pure */
export function builtMerge(input: MergeInput): ImportOutcome {
  const { request } = input
  const { current, incoming } = mergeListsBothOf(request)
  const tally: MergeTally = { highWater: highestUidBefore(request), dropped: [] }

  const documentMergeCount = documentMergeCountOf(request.current) + 1

  const { calendars, calendarUidOf } = mergedCalendars(current, incoming, input, tally)
  const { resources, resourceUidOf } = mergedResources(current, incoming, input, calendarUidOf, tally)
  const uids = mergedTaskUids(input, current, incoming, tally)
  const { taskGroups, taskGroupIdOf } = (request.format === 'mspdi' ? mergedMspdiTaskGroups : mergedGrsJsonTaskGroups)(current, incoming, input, uids)
  const taskGroupIds = taskGroupIdsOf(taskGroups)

  const context: MergeContext = { input, incomingProject: incoming.project, documentMergeCount, uids, taskGroupIdOf }
  const { tasks, refusedUids } = mergedTasks(current, incoming, context, tally)
  const assignments = mergedAssignments(current, incoming, input, { task: uids.mergedUidOf, resource: resourceUidOf }, tally)
  // Why: only the first refusal by row number is told (MG-23).
  const refusal = (tally.highWater > UID_CEILING ? uidLimitRefusalOf(request, tally.highWater) : null)
    ?? readOnlyRefusalOf(incoming, refusedUids) ?? tooDeepRefusalOf(taskGroups)
  if (refusal !== null) return refusal

  const annotations = mergedAnnotations(current, incoming, taskGroupIds, { index: input.index, mergedUidOf: uids.mergedUidOf, taskGroupIdOf }, tally)

  const parts: Partial<ScheduleData> = {
    project: mergedProject(current.project, incoming.project),
    calendars,
    baselineTasks: mergedBaselineTasks(request, uids.mergedUidOf),
    tasks: [...tasks.values()],
    resources,
    assignments,
    taskGroups,
    ...annotations,
  }
  const scheduleData = withoutEmptyLists({ ...request.current.scheduleData, ...parts, documentMergeCount, highestIssuedUid: tally.highWater })
  const document: Document = { ...request.current, scheduleData, documentSettings: mergedDocumentSettingsOf(input) }

  const untouched = untouchedTaskReport(current, uids, taskUidsOfLastImport(current, incoming, input, uids))
  const withoutTaskGroup = [...tasks.values()].filter((task) => !taskGroupIds.has(task.grs.taskGroupId)).map((task) => task.uid)

  return {
    ok: true,
    document,
    report: mergeReportOf(input, document, documentMergeCount, uids, untouched, withoutTaskGroup, tally.dropped),
  }
}

// Spec: OP-4, QN-22, MR-16
// Why: a merge of an MSPDI takes its Baseline 0 under the merged uids, and a current baseline task of the same uid gives way.
/** @purity pure */
function mergedBaselineTasks(request: ImportRequest, mergedUidOf: ReadonlyMap<number, number>): readonly BaselineTask[] {
  const held = request.current.scheduleData.baselineTasks ?? []
  if (request.format !== 'mspdi') return held
  const taken = (request.incoming.scheduleData.baselineTasks ?? []).flatMap(
    /** @purity pure */ (row) => {
      const uid = mergedUidOf.get(row.uid)
      return uid === undefined ? [] : [{ ...row, uid }]
    },
  )
  const takenUids = new Set(taken.map((row) => row.uid))
  return [...held.filter((row) => !takenUids.has(row.uid)), ...taken]
}

// Spec: T-056, JDG-3309
// Why: the schema stores no empty list, so a merged list that holds nothing leaves its key out.
/** @purity pure */
function withoutEmptyLists(data: ScheduleData): ScheduleData {
  const kept = Object.entries(data).filter(([, value]) => !(Array.isArray(value) && value.length === 0))
  return Object.fromEntries(kept) as ScheduleData
}

// Spec: MG-4, MG-9, MG-13, T-224
/** @purity pure */
function mergedProject(current: Project, incoming: Project): Project {
  const held: Record<string, unknown> = { ...current }
  for (const column of PROFILE_COLUMNS) {
    const value = heldValue(current[column.key]) ?? heldValue(incoming[column.key]) ?? current[column.key]
    if (value === undefined) delete held[column.key]
    else held[column.key] = value
  }
  return held as Project
}
