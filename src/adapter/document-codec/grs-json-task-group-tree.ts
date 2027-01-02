// File: DocumentCodec: turns the task group tree and the task order of a GRS JSON file into the parents and places GRS holds, and back (IMPS-2435).
// @unit      UF-327  (docs/spec/05-07-design.md, table T-075)
// @component DocumentCodec, layer Adapter (table T-062)
// @purity    pure

import { SETTINGS_CONSTANTS } from '../../entity/document-model/document-settings/document-settings'
import { rowsInTreeOrder, tasksInTreeOrder, type Task, type TaskGroup } from '../../entity/document-model/schedule/schedule'
import {
  MEMORY_ONLY_KEYS,
  withoutKeys,
  type FileRuleFault,
  type FileTask,
  type FileTaskGroup,
  type TaskGroupTreeNode,
} from './grs-json-file-shape'
import { isObject } from './mspdi-codec'

const TREE_AT = '/scheduleData/taskGroupTree'

const NO_NODES: readonly never[] = []

interface ListBelow {
  readonly nodes: readonly unknown[]
  readonly at: string
}

/** @purity pure */
function listsBelow(level: readonly ListBelow[]): readonly ListBelow[] {
  return level.flatMap(({ nodes, at }) => nodes.flatMap(/** @purity pure */ (node, index) => {
    const children = isObject(node) ? node['children'] : undefined
    return Array.isArray(children) && children.length > 0 ? [{ nodes: children as readonly unknown[], at: `${at}/${index}/children` }] : []
  }))
}

// Spec: IV-5, S-125
// Why: judged on the raw file, level by level, so the recursive schema walk never meets a tree deeper than the cap.
/** @purity pure */
export function treeDepthFaultsOf(parsed: unknown): readonly FileRuleFault[] {
  const data = isObject(parsed) ? parsed['scheduleData'] : undefined
  const tree = isObject(data) ? data['taskGroupTree'] : undefined
  if (!Array.isArray(tree)) return []
  const cap = SETTINGS_CONSTANTS.maxGroupDepth
  let level: readonly ListBelow[] = [{ nodes: tree as readonly unknown[], at: TREE_AT }]
  for (let depth = 1; depth <= cap && level.length > 0; depth += 1) level = listsBelow(level)
  return level.flatMap(({ nodes, at }) => nodes.map(/** @purity pure */ (node, index) => {
    const id = isObject(node) && typeof node['taskGroupId'] === 'string' ? node['taskGroupId'] : ''
    const subject = id === '' ? 'an item without a taskGroupId' : `task group ${id}`
    return { rule: 'IV-5' as const, at: `${at}/${index}`, what: `${subject} sits at depth ${cap + 1}, past maxGroupDepth (${cap})`, taskGroupId: id }
  }))
}

interface PlacedNode {
  readonly id: string
  readonly parent: string | null
  readonly siblingIndex: number
  readonly at: string
}

interface PlacesInTree {
  readonly placeById: ReadonlyMap<string, Pick<TaskGroup, 'parentTaskGroupId' | 'siblingIndex'>>
  readonly faults: readonly FileRuleFault[]
}

/** @purity pure */
function nodesFromTop(nodes: readonly TaskGroupTreeNode[], parent: string | null, at: string): readonly PlacedNode[] {
  return nodes.flatMap(/** @purity pure */ ({ taskGroupId: id, children }, siblingIndex) => [
    { id, parent, siblingIndex, at: `${at}/${siblingIndex}` },
    ...nodesFromTop(children ?? NO_NODES, id, `${at}/${siblingIndex}/children`),
  ])
}

// Spec: IV-27, AT-52, AT-55
/** @purity pure */
function placesInTree(tree: readonly TaskGroupTreeNode[], heldIds: ReadonlySet<string>): PlacesInTree {
  const placed = nodesFromTop(tree, null, TREE_AT)
  const firstAtById = new Map(placed.map(({ id, at }) => [id, at] as const).reverse())
  const faults = placed.flatMap(/** @purity pure */ ({ id, at }): readonly FileRuleFault[] => {
    if (firstAtById.get(id) !== at) return [{ rule: 'IV-27', at, what: `taskGroupTree names the task group ${id} twice`, taskGroupId: id }]
    return heldIds.has(id) ? [] : [{ rule: 'IV-27', at, what: `no task group in taskGroups has the id ${id}`, taskGroupId: id }]
  })
  const placeById = new Map(placed.map(({ id, parent, siblingIndex }) =>
    [id, { ...(parent === null ? {} : { parentTaskGroupId: parent }), siblingIndex }] as const))
  return { placeById, faults }
}

/** @purity pure */
function unplacedFault(id: string, index: number): FileRuleFault {
  return { rule: 'IV-26', at: `/scheduleData/taskGroups/${index}`, what: `taskGroupTree does not name the task group ${id}`, taskGroupId: id }
}

// Spec: IMPS-1317, IMPS-2440, IV-26, IV-20
/** @purity pure */
export function missingTreeFaultsOf(parsed: unknown): readonly FileRuleFault[] {
  const data = isObject(parsed) ? parsed['scheduleData'] : undefined
  if (!isObject(data) || data['taskGroupTree'] !== undefined || !Array.isArray(data['taskGroups'])) return []
  return data['taskGroups'].map(/** @purity pure */ (group: unknown, index) => unplacedFault(isObject(group) ? String(group['id']) : '', index))
}

// Spec: IMPS-2435, IV-26, IV-27
/** @purity pure */
export function taskGroupsPlacedByTree(
  taskGroups: readonly FileTaskGroup[],
  tree: readonly TaskGroupTreeNode[] | undefined,
): { readonly taskGroups: readonly TaskGroup[]; readonly faults: readonly FileRuleFault[] } {
  const { placeById, faults } = placesInTree(tree ?? NO_NODES, new Set(taskGroups.map((group) => group.id)))
  const unplaced = taskGroups.flatMap(/** @purity pure */ ({ id }, index) => (placeById.has(id) ? [] : [unplacedFault(id, index)]))
  return { taskGroups: taskGroups.map((group) => ({ ...group, ...placeById.get(group.id) })), faults: [...unplaced, ...faults] }
}

// Spec: IMPS-2435, AT-26
/** @purity pure */
export function tasksPlacedByOrder(tasks: readonly FileTask[]): readonly Task[] {
  const countByParent = new Map<number | undefined, number>()
  return tasks.map(/** @purity pure */ (task) => {
    const siblingIndex = countByParent.get(task.parentTaskUid) ?? 0
    countByParent.set(task.parentTaskUid, siblingIndex + 1)
    return { ...task, siblingIndex }
  })
}

/** @purity pure */
export function taskGroupsInTreeOrder(taskGroups: readonly TaskGroup[]): readonly TaskGroup[] {
  return rowsInTreeOrder(taskGroups, (group) => group.id, (group) => group.parentTaskGroupId, (group) => group.siblingIndex)
}

// Spec: IMPS-2435
// Why: a parent no group holds reads as none, and an id two groups share stands once, so the file is refused for the id (IV-1).
/** @purity pure */
export function treeOfTaskGroups(inTreeOrder: readonly TaskGroup[]): readonly TaskGroupTreeNode[] {
  const childrenById = new Map<string, TaskGroup[]>(inTreeOrder.map((group) => [group.id, []]))
  const top: TaskGroup[] = []
  for (const group of new Map(inTreeOrder.map((one) => [one.id, one])).values()) {
    const siblings = group.parentTaskGroupId === undefined ? undefined : childrenById.get(group.parentTaskGroupId)
    ;(siblings ?? top).push(group)
  }
  /** @purity pure */
  const nodeOf = ({ id }: TaskGroup): TaskGroupTreeNode => {
    const children = childrenById.get(id) ?? []
    return { taskGroupId: id, ...(children.length === 0 ? {} : { children: children.map(nodeOf) }) }
  }
  return top.map(nodeOf)
}

/** @purity pure */
export function tasksWritten(tasks: readonly Task[]): readonly FileTask[] {
  return tasksInTreeOrder(tasks).map((task) => withoutKeys(task, MEMORY_ONLY_KEYS.Task))
}
