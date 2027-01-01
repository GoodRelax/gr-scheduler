// File: EditDocument: the commands of the TaskGroup aggregate.
// @unit      UF-12  (docs/spec/05-07-design.md, table T-075)
// @component EditDocument, layer UseCase (table T-062)
// @purity    pure

import type { Document } from '../../entity/document-model/document/document'
import { SETTINGS_CONSTANTS } from '../../entity/document-model/document-settings/document-settings'
import type { Assignment, CommentBox, ScheduleData, Task, TaskGroup } from '../../entity/document-model/schedule/schedule'
import { readOnlyTaskGroupIdsOf, taskGroupDepthOf, withPredecessorLinks, workingCalendarOf } from '../../entity/document-model/schedule/schedule'
import type { DocumentCommand, EditResult, Refusal, ScheduleDataParts } from './edit-document'
import { edited, listsOf, refused, reject, settingsOf, withOptional, withScheduleData } from './edit-document'
import { commentBoxesReleasedFrom, NO_DRAWN_TIPS, type DrawnTipLanePercents } from './edit-annotation'
import { documentWithTableWindowsKept } from './edit-document-settings'
import { createTaskGroup } from './task-group-naming'
import { editTaskGroupFields, isAllowedEditorGroupNameTouched } from './task-group-look'
import { setTaskGroupShowMode, setTaskGroupShowModesToAutomaticExceptHidden, showModeButtonPressed } from './task-group-folding'
import { moveTaskGroup, reorderTaskGroupSiblings, taskReparentedFromOutside, withCopiesAfterSource } from './task-group-order'
import { pastedCopyOf } from './task-plan-actual'
import { copiedTask, newlyIssuedUidsOf, withInferredCopyParents } from './task-paste'

export { tasksRankedByTheTaskGroupTree } from './task-group-order'

// <generated -- do not edit by hand>
// From docs/spec/_source/document-commands.json (table T-108, TaskGroupCommand).
// Spec: T-108
export type PressedTarget =
  | { readonly type: 'root' }
  | { readonly type: 'taskGroup'; readonly taskGroupId: NonNullable<TaskGroup['id']> }

// Spec: T-108, CM-107
export interface EditTaskGroupSet {
  readonly name?: NonNullable<TaskGroup['name']>
  readonly style?: NonNullable<TaskGroup['style']>
  readonly minHeightPx?: NonNullable<TaskGroup['minHeightPx']>
  readonly allowedEditorGroupName?: NonNullable<TaskGroup['allowedEditorGroupName']>
  readonly hyperlinkAddress?: NonNullable<TaskGroup['hyperlinkAddress']>
  readonly hyperlink?: NonNullable<TaskGroup['hyperlink']>
}
export type EditTaskGroupClear =
  | '/name'
  | '/style'
  | '/minHeightPx'
  | '/allowedEditorGroupName'
  | '/hyperlinkAddress'
  | '/hyperlink'
export const EDIT_TASK_GROUP_CLEARS: readonly EditTaskGroupClear[] = [
  '/name',
  '/style',
  '/minHeightPx',
  '/allowedEditorGroupName',
  '/hyperlinkAddress',
  '/hyperlink',
]

// Spec: T-108
export type TaskGroupCommand =
  | {
      readonly type: 'createTaskGroup'
      readonly id: NonNullable<TaskGroup['id']>
      readonly parentTaskGroupId?: NonNullable<TaskGroup['parentTaskGroupId']>
      readonly name?: NonNullable<TaskGroup['name']>
      readonly representativeTaskUid?: NonNullable<TaskGroup['representativeTaskUid']>
      readonly siblingIndex: NonNullable<TaskGroup['siblingIndex']>
      readonly showMode?: NonNullable<TaskGroup['showMode']>
    }
  | { readonly type: 'deleteTaskGroup'; readonly taskGroupId: NonNullable<TaskGroup['id']> }
  | {
      readonly type: 'pasteTaskGroupSubtree'
      readonly sourceTaskGroupId: NonNullable<TaskGroup['id']>
      readonly parentTaskGroupId?: NonNullable<TaskGroup['parentTaskGroupId']>
      readonly newTaskGroupIdBySourceTaskGroupId: Readonly<Record<string, string>>
      readonly showMode?: NonNullable<TaskGroup['showMode']>
    }
  | {
      readonly type: 'editTaskGroup'
      readonly taskGroupId: NonNullable<TaskGroup['id']>
      readonly set?: EditTaskGroupSet
      readonly clear?: readonly EditTaskGroupClear[]
    }
  | {
      readonly type: 'reorderTaskGroupSiblings'
      readonly parentTaskGroupId?: NonNullable<TaskGroup['parentTaskGroupId']>
      readonly orderedTaskGroupIds: readonly NonNullable<TaskGroup['id']>[]
    }
  | {
      readonly type: 'setTaskGroupShowMode'
      readonly taskGroupId: NonNullable<TaskGroup['id']>
      readonly showMode: NonNullable<TaskGroup['showMode']>
    }
  | { readonly type: 'expandOneLevel'; readonly pressedTarget: PressedTarget }
  | { readonly type: 'expandBelow'; readonly pressedTarget: PressedTarget }
  | { readonly type: 'collapseBelow'; readonly pressedTarget: PressedTarget }
  | { readonly type: 'retractIntoParent'; readonly pressedTarget: PressedTarget }
  | { readonly type: 'setTaskGroupShowModesToAutomaticExceptHidden' }
  | {
      readonly type: 'moveTaskGroup'
      readonly taskGroupId: NonNullable<TaskGroup['id']>
      readonly parentTaskGroupId?: NonNullable<TaskGroup['parentTaskGroupId']>
      readonly siblingIndex: NonNullable<TaskGroup['siblingIndex']>
      readonly showMode?: NonNullable<TaskGroup['showMode']>
    }
// </generated>

export type TaskGroupCommandOf<K extends TaskGroupCommand['type']> = Extract<
  TaskGroupCommand,
  { readonly type: K }
>

/** @purity pure */
export function withTaskGroup(document: Document, taskGroup: TaskGroup): Document {
  const taskGroups = listsOf(document.scheduleData).taskGroups
  return withScheduleData(document, {
    taskGroups: taskGroups.map((one) => (one.id === taskGroup.id ? taskGroup : one)),
  })
}

type EditLists = ReturnType<typeof listsOf>
type Deletion = Extract<DocumentCommand, { type: 'deleteTask' | 'deleteTaskGroup' }>

/** @purity pure */
function doomedRowsOf(schedule: ScheduleData, taskGroupId: string): DoomedRows | null {
  const subtree = subtreeOf(schedule.taskGroups ?? [], taskGroupId)
  if (subtree === null) return null
  const taskGroupIds = new Set(subtree.taskGroups.map((group) => group.id))
  const tasks = schedule.tasks ?? []
  const seeds = tasks.filter((task) => taskGroupIds.has(task.grs.taskGroupId)).map((task) => task.uid)
  return { taskGroupIds, taskUids: wbsSubtreesOf(tasks, seeds) }
}

// Spec: GP-7, CD-1, CD-2
/** @purity pure */
function hasReadOnlyDeletion(schedule: ScheduleData, command: Deletion, readOnlyIds: ReadonlySet<string>): boolean {
  const tasks = schedule.tasks ?? []
  const doomed = command.type === 'deleteTaskGroup'
    ? doomedRowsOf(schedule, command.taskGroupId)
    : { taskGroupIds: new Set<string>(), taskUids: wbsSubtreesOf(tasks, [command.taskUid]) }
  if (doomed === null) return false
  for (const id of doomed.taskGroupIds) if (readOnlyIds.has(id)) return true
  return tasks.some((task) => doomed.taskUids.has(task.uid) && readOnlyIds.has(task.grs.taskGroupId))
}

// Spec: GP-1, GP-5, GP-6
/** @purity pure */
function writtenTaskUidsOf({ tasks, assignments }: EditLists, command: DocumentCommand): readonly number[] {
  if ('successorUid' in command) return [command.successorUid]
  if ('taskUid' in command) return [command.taskUid]
  if (command.type === 'shiftScheduleByMinutes' || command.type === 'shiftScheduleToStartDay') return tasks.map((task) => task.uid)
  if (command.type !== 'deleteResources') return []
  const removed = new Set<number | undefined>(command.resourceUids)
  return assignments.flatMap(({ taskUid, resourceUid }) => (taskUid !== undefined && removed.has(resourceUid) ? [taskUid] : []))
}

// Spec: GP-1, HM-11, IMPS-286, IMPS-287
/** @purity pure */
function landingTaskGroupIdsOf({ tasks }: EditLists, command: DocumentCommand): readonly string[] {
  if (command.type === 'createTask' || command.type === 'moveTaskToTaskGroup') return [command.taskGroupId]
  if (command.type !== 'pasteTasks') return []
  const sources = new Set(command.sourceTaskUids)
  return tasks.filter((task) => sources.has(task.uid))
    .map((task) => command.placement?.taskGroupIdBySourceTaskUid[task.uid] ?? task.grs.taskGroupId)
}

// Why: only an agent is refused these two (FR-111, OPQ-99): another parent task through a foreign task group, and a new baseline.
/** @purity pure */
function taskUidsWrittenAroundTheTask(schedule: ScheduleData, command: DocumentCommand): readonly number[] {
  if (command.type === 'copyPlanToBaselineTasks') return command.taskUids ?? listsOf(schedule).tasks.map((task) => task.uid)
  if (command.type !== 'moveTaskGroup') return []
  const task = taskReparentedFromOutside(schedule, command)
  return task === null ? [] : [task.uid]
}

// Why: the height stays free (GP-1), and RS-62 judges the editor group name.
/** @purity pure */
function isGuardedLookTouched(command: TaskGroupCommandOf<'editTaskGroup'>): boolean {
  const touched = [...Object.keys(command.set ?? {}).map((key) => `/${key}`), ...(command.clear ?? [])]
  return touched.some((pointer) => pointer !== '/minHeightPx' && pointer !== '/allowedEditorGroupName')
}

/** @purity pure */
function hasReadOnlyTarget(schedule: ScheduleData, command: DocumentCommand, isAgent: boolean): boolean {
  const readOnlyIds = readOnlyTaskGroupIdsOf(schedule)
  if (readOnlyIds.size === 0) return false
  if (command.type === 'editTaskGroup') return readOnlyIds.has(command.taskGroupId) && isGuardedLookTouched(command)
  if (command.type === 'deleteTaskGroup' || (command.type === 'deleteTask' && isAgent)) {
    return isAgent && hasReadOnlyDeletion(schedule, command, readOnlyIds)
  }
  const lists = listsOf(schedule)
  if (landingTaskGroupIdsOf(lists, command).some((id) => readOnlyIds.has(id))) return true
  const written = new Set([...writtenTaskUidsOf(lists, command), ...(isAgent ? taskUidsWrittenAroundTheTask(schedule, command) : [])])
  return written.size > 0 && lists.tasks.some((task) => written.has(task.uid) && readOnlyIds.has(task.grs.taskGroupId))
}

// Spec: AV-4, GP-1, OPQ-96
// Why: the one place of the two names in the code; the manuscript of AV-4 prints the same two.
export const EDITOR_GROUP_REFUSAL_REASONS = {
  readOnly: 'taskGroupReadOnly',
  userOnly: 'allowedEditorGroupNameUserOnly',
} as const
export type EditorGroupRefusalReason = (typeof EDITOR_GROUP_REFUSAL_REASONS)[keyof typeof EDITOR_GROUP_REFUSAL_REASONS]

export const READ_ONLY_TASK_GROUP_REFUSAL = {
  reason: EDITOR_GROUP_REFUSAL_REASONS.readOnly,
  what: 'The task group is read-only (the task group has an allowed editor group).',
} as const

// Spec: GP-1, GP-7, IMPS-1994, RS-62
/** @purity pure */
export function editorGroupRefusalOf(schedule: ScheduleData, command: DocumentCommand, isAgent: boolean): Refusal | null {
  if (isAgent && command.type === 'editTaskGroup' && isAllowedEditorGroupNameTouched(command)) {
    return reject('CM-107', 'GP-1', 'Only a person can change the allowed editor group.', EDITOR_GROUP_REFUSAL_REASONS.userOnly)
  }
  if (!hasReadOnlyTarget(schedule, command, isAgent)) return null
  const rule = isAgent && (command.type === 'deleteTask' || command.type === 'deleteTaskGroup') ? 'GP-7' : 'GP-1'
  return reject(command.type, rule, READ_ONLY_TASK_GROUP_REFUSAL.what, READ_ONLY_TASK_GROUP_REFUSAL.reason)
}

export interface Subtree {
  readonly taskGroups: readonly TaskGroup[]
  readonly height: number
}

/** @purity pure */
export function subtreeOf(groups: readonly TaskGroup[], rootId: string): Subtree | null {
  const root = groups.find((one) => one.id === rootId)
  if (root === undefined) return null
  const taskGroups: TaskGroup[] = []
  const seen = new Set<string>()
  let level: readonly TaskGroup[] = [root]
  let height = 0
  while (level.length > 0) {
    height += 1
    for (const one of level) {
      taskGroups.push(one)
      seen.add(one.id)
    }
    const above = level
    level = groups.filter((one) => !seen.has(one.id) && above.some((up) => up.id === one.parentTaskGroupId))
  }
  return { taskGroups, height }
}

// Spec: CD-1, DU-1, IV-4, IMPS-245
// Why: a sweep, not a recursion, because task groups arrive in no parent-before-child order.
/** @purity pure */
export function wbsSubtreesOf(tasks: readonly Task[], seeds: Iterable<number>): ReadonlySet<number> {
  const held = new Set<number>(seeds)
  for (let grew = true; grew; ) {
    grew = false
    for (const task of tasks) {
      if (task.parentTaskUid === undefined || held.has(task.uid)) continue
      if (held.has(task.parentTaskUid)) {
        held.add(task.uid)
        grew = true
      }
    }
  }
  return held
}

// Spec: AT-54, CM-27, IMPS-237, IMPS-238, IMPS-241
// Why: a task group whose task goes stands on without a representative task; its name is not settled or copied.
/** @purity pure */
export function taskGroupsReleasedFrom(
  taskGroups: readonly TaskGroup[],
  doomedTaskUids: ReadonlySet<number>,
): readonly TaskGroup[] {
  let isChanged = false
  const released = taskGroups.map(/** @purity non-pure */ (one) => {
    if (one.representativeTaskUid === undefined || !doomedTaskUids.has(one.representativeTaskUid)) return one
    isChanged = true
    return withOptional(one, 'representativeTaskUid', undefined)
  })
  return isChanged ? released : taskGroups
}

type PastePlan =
  | { readonly ok: false; readonly refusals: readonly Refusal[] }
  | { readonly ok: true; readonly copied: Subtree; readonly idOf: ReadonlyMap<string, string> }

// Spec: CM-28, FR-033, FR-004, AT-51, IV-1, IV-2, IMPS-290
/** @purity pure */
function pastePlanOf(
  command: TaskGroupCommandOf<'pasteTaskGroupSubtree'>,
  byId: ReadonlyMap<string, TaskGroup>,
  groups: readonly TaskGroup[],
): PastePlan {
  const copied = subtreeOf(groups, command.sourceTaskGroupId)
  if (copied === null) {
    return { ok: false, refusals: [reject('CM-28', 'IV-2', `no such task group: ${command.sourceTaskGroupId}`)] }
  }
  const parentId = command.parentTaskGroupId
  const target = parentId === undefined ? null : byId.get(parentId)
  if (target === undefined) {
    return { ok: false, refusals: [reject('CM-28', 'IV-2', `no such task group to paste under: ${parentId}`)] }
  }
  const refusals: Refusal[] = []
  const under = target === null ? 0 : taskGroupDepthOf(byId, target)
  if (under + copied.height > SETTINGS_CONSTANTS.maxGroupDepth) {
    const reached = `the copy would reach depth ${under + copied.height}`
    refusals.push(reject('CM-28', 'FR-033', `${reached}, past the deepest depth ${SETTINGS_CONSTANTS.maxGroupDepth}`))
  }
  const idOf = new Map<string, string>()
  const taken = new Set<string>()
  for (const taskGroup of copied.taskGroups) {
    const fresh = command.newTaskGroupIdBySourceTaskGroupId[taskGroup.id]
    if (fresh === undefined) {
      refusals.push(reject('CM-28', 'AT-51', `no new id was given for the copy of ${taskGroup.id}`))
    } else if (byId.has(fresh) || taken.has(fresh)) {
      refusals.push(reject('CM-28', 'IV-1', `the id ${fresh} is already in use`))
    } else {
      taken.add(fresh)
      idOf.set(taskGroup.id, fresh)
    }
  }
  return refusals.length > 0 ? { ok: false, refusals } : { ok: true, copied, idOf }
}

// Spec: CM-28, DU-2, HM-12, AT-153
// Why: the copied root takes the command's show mode (absent: automatic) and the copies below keep their sources'; a copy
// whose representative Task is not copied represents none, so moving the copy never moves the original Task.
/** @purity pure */
function copiedTaskGroupOf(
  taskGroup: TaskGroup,
  command: TaskGroupCommandOf<'pasteTaskGroupSubtree'>,
  idOf: ReadonlyMap<string, string>,
  uidOf: ReadonlyMap<number, number>,
): TaskGroup {
  const isRoot = taskGroup.id === command.sourceTaskGroupId
  const heldParentId = taskGroup.parentTaskGroupId
  const parentId = isRoot || heldParentId === undefined ? command.parentTaskGroupId : (idOf.get(heldParentId) ?? heldParentId)
  const placed = withOptional({ ...taskGroup, id: idOf.get(taskGroup.id) as string }, 'parentTaskGroupId', parentId)
  const shown = isRoot ? withOptional(placed, 'showMode', command.showMode) : placed
  const representative = taskGroup.representativeTaskUid
  return withOptional(shown, 'representativeTaskUid', representative === undefined ? undefined : uidOf.get(representative))
}

interface CopiedTasks {
  readonly sources: readonly Task[]
  readonly paired: readonly Task[]
  readonly uidOf: ReadonlyMap<number, number>
  readonly mark: number
}

// Spec: CM-28, DU-1, AT-20
// Why: only the Tasks on the copied task groups; a WBS descendant on another task group is not copied.
/** @purity pure */
function copiedTasksOf(data: ScheduleData, idOf: ReadonlyMap<string, string>): CopiedTasks {
  const tasks = listsOf(data).tasks
  // Trap: sorted, so the same paste mints the same uids.
  const riders = tasks.filter((one) => idOf.has(one.grs.taskGroupId)).map((one) => one.uid)
  const { uidOf, mark } = newlyIssuedUidsOf(data, riders.sort((a, b) => a - b))
  const sources = tasks.filter((one) => uidOf.has(one.uid))
  const chosen = new Set(uidOf.keys())
  const within = workingCalendarOf(data)
  const paired = sources.map(/** @purity pure */ (one) => {
    const copy = copiedTask(one, chosen, uidOf)
    const placedCopy = { ...copy, grs: { ...copy.grs, taskGroupId: idOf.get(one.grs.taskGroupId) as string } }
    return pastedCopyOf(placedCopy, data, within)
  })
  return { sources, paired, uidOf, mark }
}

// Spec: CM-28, AT-20
/** @purity pure */
function copiedAssignmentsOf(
  assignments: readonly Assignment[],
  uidOf: ReadonlyMap<number, number>,
  from: number,
): { readonly rows: readonly Assignment[]; readonly mark: number } {
  let mark = from
  const rows: Assignment[] = []
  for (const one of assignments) {
    const fresh = one.taskUid === undefined ? undefined : uidOf.get(one.taskUid)
    if (fresh !== undefined) rows.push({ ...one, uid: ++mark, taskUid: fresh })
  }
  return { rows, mark }
}

// Spec: CM-28, FR-033, DU-1, DU-2, IMPS-285, IMPS-297
// Why: no paste is refused for the Tasks it carries; the task groups decide (pastePlanOf).
/** @purity pure */
function pasteTaskGroupSubtree(
  document: Document,
  command: TaskGroupCommandOf<'pasteTaskGroupSubtree'>,
  byId: ReadonlyMap<string, TaskGroup>,
): EditResult {
  const data = document.scheduleData
  const lists = listsOf(data)
  const plan = pastePlanOf(command, byId, lists.taskGroups)
  if (!plan.ok) return refused([...plan.refusals])
  const tasks = copiedTasksOf(data, plan.idOf)
  const copies = plan.copied.taskGroups.map((taskGroup) => copiedTaskGroupOf(taskGroup, command, plan.idOf, tasks.uidOf))
  const source = byId.get(command.sourceTaskGroupId) as TaskGroup
  const copiedRootId = plan.idOf.get(command.sourceTaskGroupId) as string
  const after: ScheduleData = {
    ...data,
    taskGroups: withCopiesAfterSource(lists.taskGroups, copies, source, copiedRootId),
    tasks: [...lists.tasks, ...tasks.paired],
  }
  const assignments = copiedAssignmentsOf(lists.assignments, tasks.uidOf, tasks.mark)
  return edited(withScheduleData(document, {
    highestIssuedUid: assignments.mark,
    taskGroups: after.taskGroups,
    tasks: [...lists.tasks, ...withInferredCopyParents(after, tasks.sources, tasks.paired, tasks.uidOf)],
    assignments: [...lists.assignments, ...assignments.rows],
  }))
}

interface DoomedRows {
  readonly taskGroupIds: ReadonlySet<string>
  readonly taskUids: ReadonlySet<number>
}

// Spec: CM-27, AT-42
/** @purity pure */
function tasksSurviving(tasks: readonly Task[], doomed: ReadonlySet<number>): readonly Task[] {
  return tasks
    .filter((task) => !doomed.has(task.uid))
    .map(/** @purity pure */ (task) => {
      const links = task.predecessorLinks
      if (links === undefined) return task
      const held = links.filter((one) => !doomed.has(one.predecessorUid))
      return held.length === links.length ? task : withPredecessorLinks(task, held)
    })
}

// Spec: CM-27, AT-114
/** @purity pure */
function isOnDoomedTaskGroup(box: CommentBox, doomed: ReadonlySet<string>): boolean {
  return box.leaderTarget.type === 'freePoint' && doomed.has(box.leaderTarget.taskGroupId)
}

// Spec: CM-27, FR-032, AT-119, AT-120
// Why: baselineTasks match by uid rather than by reference, and resources are kept.
/** @purity pure */
function scheduleDataPartsAfterDeletion(data: ScheduleData, doomed: DoomedRows, drawnTips: DrawnTipLanePercents): ScheduleDataParts {
  const lists = listsOf(data)
  const isDoomedBox = (one: { readonly firstTaskGroupId: string; readonly lastTaskGroupId: string }): boolean =>
    doomed.taskGroupIds.has(one.firstTaskGroupId) || doomed.taskGroupIds.has(one.lastTaskGroupId)
  const doomedHighlightBoxIds = new Set(lists.highlightBoxes.filter(isDoomedBox).map((one) => one.id))
  const keptTaskGroups = lists.taskGroups.filter((one) => !doomed.taskGroupIds.has(one.id))
  const commentBoxes = commentBoxesReleasedFrom(data, {
    taskUids: doomed.taskUids,
    highlightBoxIds: doomedHighlightBoxIds,
    isKeptTaskGroup: (id) => !doomed.taskGroupIds.has(id),
    drawnTipLanePercents: drawnTips,
  })
  return {
    taskGroups: taskGroupsReleasedFrom(keptTaskGroups, doomed.taskUids),
    tasks: tasksSurviving(lists.tasks, doomed.taskUids),
    assignments: lists.assignments.filter((one) => one.taskUid === undefined || !doomed.taskUids.has(one.taskUid)),
    commentBoxes: commentBoxes.filter((one) => !isOnDoomedTaskGroup(one, doomed.taskGroupIds)),
    highlightBoxes: lists.highlightBoxes.filter((one) => !doomedHighlightBoxIds.has(one.id)),
  }
}

// Spec: CM-27, S-126, S-630
// Why: a fixed scroll place needs its top-edge task group, so a place whose task group goes turns automatic.
/** @purity pure */
function withSettingsReleasedFrom(document: Document, doomed: ReadonlySet<string>): Document {
  const settings = settingsOf(document)
  const pinned = settings.pinnedTaskGroupIds
  const keptPins = pinned?.filter((one) => !doomed.has(one))
  const place = settings.scrollPosition
  const isPlaceLost = place?.type === 'fixed' && doomed.has(place.topEdgeTaskGroupId)
  if (keptPins?.length === pinned?.length && !isPlaceLost) return document
  const unpinned = withOptional(settings, 'pinnedTaskGroupIds', keptPins?.length === 0 ? undefined : keptPins)
  const next = isPlaceLost ? { ...unpinned, scrollPosition: { type: 'automatic' } as const } : unpinned
  return withOptional(document, 'documentSettings', Object.keys(next).length === 0 ? undefined : next)
}

// Spec: CM-27, FR-032, T-050
// Why: the Untitled task group that keeps the document holding one is made after the whole batch (document-change-plan.ts),
// so a batch that deletes the last task group and makes another leaves no Untitled one beside it.
/** @purity pure */
function deleteTaskGroup(document: Document, command: TaskGroupCommandOf<'deleteTaskGroup'>, drawnTips: DrawnTipLanePercents): EditResult {
  const doomed = doomedRowsOf(document.scheduleData, command.taskGroupId)
  if (doomed === null) {
    return refused([reject('CM-27', 'FR-032', `no such task group: ${command.taskGroupId}`)])
  }
  const released = withScheduleData(document, scheduleDataPartsAfterDeletion(document.scheduleData, doomed, drawnTips))
  return edited(documentWithTableWindowsKept(withSettingsReleasedFrom(released, doomed.taskGroupIds)))
}

// Spec: CM-26, CM-27, CM-28, CM-107, CM-35, CM-85, CM-113, CM-114, CM-115, CM-116, CM-72, CM-73, IMPS-233, IMPS-242, IMPS-243, IMPS-245, IMPS-266
// Trap: a command that changes nothing returns the same document object; a write is detected
// by the scheduleData reference.
/** @purity pure */
export function editTaskGroup(
  document: Document,
  command: TaskGroupCommand,
  // Why: the router hands every aggregate the default name; no task group name is settled any more (JDG-3315).
  _defaultTaskGroupName: string,
  drawnTips = NO_DRAWN_TIPS,
): EditResult {
  const byId = new Map(listsOf(document.scheduleData).taskGroups.map((one) => [one.id, one]))
  switch (command.type) {
    case 'createTaskGroup':
      return createTaskGroup(document, command, byId)
    case 'deleteTaskGroup':
      return deleteTaskGroup(document, command, drawnTips)
    case 'pasteTaskGroupSubtree':
      return pasteTaskGroupSubtree(document, command, byId)
    case 'editTaskGroup':
      return editTaskGroupFields(document, command, byId)
    case 'reorderTaskGroupSiblings':
      return reorderTaskGroupSiblings(document, command, byId)
    case 'setTaskGroupShowMode':
      return setTaskGroupShowMode(document, command, byId)
    case 'expandOneLevel':
    case 'expandBelow':
    case 'collapseBelow':
    case 'retractIntoParent':
      return showModeButtonPressed(document, command, byId)
    case 'setTaskGroupShowModesToAutomaticExceptHidden':
      return setTaskGroupShowModesToAutomaticExceptHidden(document)
    case 'moveTaskGroup':
      return moveTaskGroup(document, command, byId)
  }
}
