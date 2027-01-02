// File: EditDocument: sibling task groups' order and parent change, and the WBS order follows the task groups.
// @unit      UF-80  (docs/spec/05-07-design.md, table T-075)
// @component EditDocument, layer UseCase (table T-062)
// @purity    pure

import type { Document } from '../../entity/document-model/document/document'
import { SETTINGS_CONSTANTS } from '../../entity/document-model/document-settings/document-settings'
import type { ScheduleData, Task, TaskGroup } from '../../entity/document-model/schedule/schedule'
import { bySiblingIndex, readOnlyTaskGroupIdsOf, taskByUid, taskGroupDepthOf, taskGroupRankById } from '../../entity/document-model/schedule/schedule'
import type { EditResult, KeptParentTaskMove, Refusal } from './edit-document'
import { refused, edited, listsOf, reject, withOptional, withScheduleData } from './edit-document'
import type { Subtree, TaskGroupCommandOf } from './edit-task-group'
import { subtreeOf, wbsSubtreesOf } from './edit-task-group'
import { withShowMode } from './task-group-folding'

// Spec: ST-2
/** @purity pure */
function compareByStackOrder(left: Task, right: Task): number {
  if (left.start !== right.start) return left.start < right.start ? -1 : 1
  if (left.finish !== right.finish) return left.finish < right.finish ? 1 : -1
  return left.uid - right.uid
}

// Spec: HM-9, AT-26
/** @purity pure */
export function tasksRankedByTheTaskGroupTree(data: ScheduleData): readonly Task[] {
  const tasks = listsOf(data).tasks
  if (tasks.length === 0) return tasks
  const rankById = taskGroupRankById(listsOf(data).taskGroups)
  /** @purity pure */
  const rankOf = (task: Task): number => rankById.get(task.grs.taskGroupId) ?? rankById.size
  const family = new Map<number | undefined, Task[]>()
  for (const task of tasks) {
    const kin = family.get(task.parentTaskUid)
    if (kin === undefined) family.set(task.parentTaskUid, [task])
    else kin.push(task)
  }
  const placeOf = new Map<number, number>()
  for (const kin of family.values()) {
    const ordered = [...kin].sort(/** @purity pure */ (a, b) => {
      const byTaskGroup = rankOf(a) - rankOf(b)
      return byTaskGroup !== 0 ? byTaskGroup : compareByStackOrder(a, b)
    })
    ordered.forEach((task, at) => placeOf.set(task.uid, at))
  }
  return tasks.map(/** @purity pure */ (task) => {
    const at = placeOf.get(task.uid)
    return at === undefined || task.siblingIndex === at ? task : { ...task, siblingIndex: at }
  })
}

/** @purity pure */
function withWbsOrderFollowingTheTaskGroups(document: Document, taskGroups: readonly TaskGroup[]): Document {
  const moved = withScheduleData(document, { taskGroups })
  return withScheduleData(moved, { tasks: tasksRankedByTheTaskGroupTree(moved.scheduleData) })
}

// Spec: CM-35, FR-005, HM-8
/** @purity pure */
export function reorderTaskGroupSiblings(
  document: Document,
  command: TaskGroupCommandOf<'reorderTaskGroupSiblings'>,
  byId: ReadonlyMap<string, TaskGroup>,
): EditResult {
  const groups = listsOf(document.scheduleData).taskGroups
  const parentId = command.parentTaskGroupId
  const refusals: Refusal[] = []
  if (parentId !== undefined && !byId.has(parentId)) {
    refusals.push(reject('CM-35', 'FR-005', `no such parent task group: ${parentId}`))
  }
  const siblings = groups.filter((one) => one.parentTaskGroupId === parentId)
  const ordered = command.orderedTaskGroupIds
  const asked = new Set(ordered)
  if (asked.size !== ordered.length) {
    refusals.push(reject('CM-35', 'HM-8', 'the same task group is named twice'))
  }
  if (asked.size !== siblings.length || !siblings.every((one) => asked.has(one.id))) {
    refusals.push(
      reject('CM-35', 'HM-8', 'the list must name every child of that parent, and no other task group'),
    )
  }
  if (refusals.length > 0) return refused(refusals)

  const rank = new Map(ordered.map((id, at) => [id, at]))
  const next = groups.map(/** @purity pure */ (one) => {
    const place = rank.get(one.id)
    return place === undefined || place === one.siblingIndex ? one : { ...one, siblingIndex: place }
  })
  if (isEveryRowKept(next, groups)) return edited(document)
  return edited(withWbsOrderFollowingTheTaskGroups(document, next))
}

/** @purity pure */
function isEveryRowKept<T>(next: readonly T[], held: readonly T[]): boolean {
  return next.every((one, at) => one === held[at])
}

// Trap: ranked by `siblingIndex`, not by the array: a bundle of moves (QN-16) leaves the array out of tree order.
/** @purity pure */
function siblingsInOrder(groups: readonly TaskGroup[], parentId: string | undefined, without: string): readonly TaskGroup[] {
  return groups.filter((one) => one.id !== without && one.parentTaskGroupId === parentId).sort(bySiblingIndex)
}

// Spec: CM-73, FR-005, HM-4, HM-3a
/** @purity pure */
function moveRefusalsOf(
  command: TaskGroupCommandOf<'moveTaskGroup'>,
  byId: ReadonlyMap<string, TaskGroup>,
  carried: Subtree,
): readonly Refusal[] {
  const refusals: Refusal[] = []
  const parentId = command.parentTaskGroupId
  const parent = parentId === undefined ? null : byId.get(parentId)
  if (parent === undefined) {
    refusals.push(reject('CM-73', 'FR-005', `no such parent task group: ${parentId}`))
  }
  if (parentId !== undefined && carried.taskGroups.some((one) => one.id === parentId)) {
    refusals.push(reject('CM-73', 'HM-4', 'a task group may not be moved under itself or its own descendant'))
  }
  const under = parent === undefined || parent === null ? 0 : taskGroupDepthOf(byId, parent)
  if (under + carried.height > SETTINGS_CONSTANTS.maxGroupDepth) {
    const reached = `the move would reach depth ${under + carried.height}`
    refusals.push(reject('CM-73', 'HM-3a', `${reached}, past the deepest depth ${SETTINGS_CONSTANTS.maxGroupDepth}`))
  }
  return refusals
}

// Spec: CM-73, AT-52, AT-55, AT-153
// Why: the moved task group takes its new parent and place, and the command's show mode when given (absent: kept).
/** @purity pure */
function movedTaskGroupOf(moved: TaskGroup, command: TaskGroupCommandOf<'moveTaskGroup'>, at: number): TaskGroup {
  const placed = withOptional(moved, 'parentTaskGroupId', command.parentTaskGroupId)
  const shown = command.showMode === undefined ? placed : withShowMode(placed, command.showMode)
  const next = shown.siblingIndex === at ? shown : { ...shown, siblingIndex: at }
  return next.parentTaskGroupId === moved.parentTaskGroupId && next.showMode === moved.showMode && next.siblingIndex === moved.siblingIndex
    ? moved
    : next
}

// Spec: CM-73, FR-005, HM-5, HM-6
/** @purity pure */
export function moveTaskGroup(
  document: Document,
  command: TaskGroupCommandOf<'moveTaskGroup'>,
  byId: ReadonlyMap<string, TaskGroup>,
): EditResult {
  const groups = listsOf(document.scheduleData).taskGroups
  const moved = byId.get(command.taskGroupId)
  const carried = subtreeOf(groups, command.taskGroupId)
  if (moved === undefined || carried === null) {
    return refused([reject('CM-73', 'FR-005', `no such task group: ${command.taskGroupId}`)])
  }
  const refusals = moveRefusalsOf(command, byId, carried)
  if (refusals.length > 0) return refused(refusals)

  const targetIndex = Math.max(0, Math.trunc(command.siblingIndex))
  const stays = siblingsInOrder(groups, command.parentTaskGroupId, command.taskGroupId)
  const placed = [...stays.slice(0, targetIndex), moved, ...stays.slice(targetIndex)]
  const rank = new Map(placed.map((one, at) => [one.id, at]))
  const left = siblingsInOrder(groups, moved.parentTaskGroupId, command.taskGroupId)
  const leftRank = new Map(left.map((one, at) => [one.id, at]))
  const next = groups.map(/** @purity pure */ (one) => {
    if (one.id === command.taskGroupId) return movedTaskGroupOf(one, command, rank.get(one.id) ?? targetIndex)
    const place = rank.get(one.id) ?? leftRank.get(one.id)
    return place === undefined || place === one.siblingIndex ? one : { ...one, siblingIndex: place }
  })
  if (isEveryRowKept(next, groups)) return edited(document)
  const parentId = command.parentTaskGroupId
  return movedWithTheWbs(document, next, byId, moved, parentId === undefined ? null : (byId.get(parentId) ?? null))
}

// Spec: HM-1, HM-4
// Why: byId is the pre-move task group index moveTaskGroup already holds; the WBS walk reads the task groups as they stood.
/** @purity pure */
function movedWithTheWbs(
  document: Document,
  taskGroups: readonly TaskGroup[],
  byId: ReadonlyMap<string, TaskGroup>,
  moved: TaskGroup,
  parent: TaskGroup | null,
): EditResult {
  const tasks = listsOf(document.scheduleData).tasks
  const reached = parentTaskAfterTheMove(document.scheduleData, byId, moved, parent)
  const taskUid = moved.representativeTaskUid
  if (reached === null || taskUid === undefined) {
    const keptParentTaskMoves = keptParentTaskMovesOf(document.scheduleData, byId, moved, parent)
    return edited(withWbsOrderFollowingTheTaskGroups(document, taskGroups), { keptParentTaskMoves })
  }
  const parentTaskUid = reached.parentTaskUid
  if (parentTaskUid !== undefined && wbsSubtreesOf(tasks, [taskUid]).has(parentTaskUid)) {
    return refused([reject('CM-73', 'HM-4', `Task ${parentTaskUid} sits inside the WBS subtree of Task ${taskUid}`, 'taskParentCycle')])
  }
  const reparented = tasks.map((one) => (one.uid === taskUid ? withOptional(one, 'parentTaskUid', parentTaskUid) : one))
  return edited(withWbsOrderFollowingTheTaskGroups(withScheduleData(document, { tasks: reparented }), taskGroups))
}

// Spec: HM-1, HM-7, HM-12, GP-8
// Why: null when the move changes no parent task (no representative task, a task on a read-only task group, or a reorder); an absent parentTaskUid is the root.
/** @purity pure */
function parentTaskAfterTheMove(
  data: ScheduleData,
  byId: ReadonlyMap<string, TaskGroup>,
  moved: TaskGroup,
  parent: TaskGroup | null,
): { readonly parentTaskUid: number | undefined } | null {
  const task = moved.representativeTaskUid === undefined ? null : taskByUid(data, moved.representativeTaskUid)
  if (task === null || readOnlyTaskGroupIdsOf(data).has(task.grs.taskGroupId)) return null
  if (parent?.id === moved.parentTaskGroupId) return null
  return { parentTaskUid: nearestDerivedTaskUid(data, byId, parent) }
}

// Spec: HM-12, HM-13, HM-8, GP-8
// Why: empty unless the task is on a read-only task group and its task group changes parent; the walk is the one HM-12 would have taken.
/** @purity pure */
function keptParentTaskMovesOf(
  data: ScheduleData,
  byId: ReadonlyMap<string, TaskGroup>,
  moved: TaskGroup,
  parent: TaskGroup | null,
): readonly KeptParentTaskMove[] {
  const task = moved.representativeTaskUid === undefined ? null : taskByUid(data, moved.representativeTaskUid)
  if (task === null || parent?.id === moved.parentTaskGroupId) return []
  if (!readOnlyTaskGroupIdsOf(data).has(task.grs.taskGroupId)) return []
  const isOtherParentReached = nearestDerivedTaskUid(data, byId, parent) !== task.parentTaskUid
  return [{ taskGroupId: moved.id, taskUid: task.uid, isOtherParentReached }]
}

// Spec: HM-12, DU-1
// Why: undefined is the root; a copy's walk passes the task groups of its own WBS descendants (DU-1), so no loop forms.
/** @purity pure */
export function nearestDerivedTaskUid(
  data: ScheduleData,
  byId: ReadonlyMap<string, TaskGroup>,
  targetTaskGroup: TaskGroup | null,
  passes: (uid: number) => boolean = () => false,
): number | undefined {
  let taskGroup = targetTaskGroup
  for (let guard = 0; taskGroup !== null && guard <= byId.size; guard++) {
    const uid = taskGroup.representativeTaskUid
    if (uid !== undefined && !passes(uid) && taskByUid(data, uid) !== null) return uid
    const parentId = taskGroup.parentTaskGroupId
    taskGroup = parentId === undefined ? null : (byId.get(parentId) ?? null)
  }
  return undefined
}

// Why: a copy that lands beside its source stands right after it; the later siblings step down one (IMPS-300, AT-55).
/** @purity pure */
export function withCopiesAfterSource(
  groups: readonly TaskGroup[],
  copies: readonly TaskGroup[],
  source: TaskGroup,
  copiedRootId: string,
): readonly TaskGroup[] {
  const at = groups.indexOf(source)
  const root = copies.find((one) => one.id === copiedRootId)
  if (at < 0 || root === undefined || root.parentTaskGroupId !== source.parentTaskGroupId) return [...groups, ...copies]
  const held = source.siblingIndex
  if (held === undefined) return [...groups.slice(0, at + 1), ...copies, ...groups.slice(at + 1)]
  const stepped = groups.map(/** @purity pure */ (one, index) => {
    const own = one.siblingIndex
    const isLater = own !== undefined && (own > held || (own === held && index > at))
    return isLater && one.parentTaskGroupId === source.parentTaskGroupId ? { ...one, siblingIndex: own + 1 } : one
  })
  const placed = copies.map(/** @purity pure */ (one) => (one === root ? { ...one, siblingIndex: held + 1 } : one))
  return [...stepped.slice(0, at + 1), ...placed, ...stepped.slice(at + 1)]
}
