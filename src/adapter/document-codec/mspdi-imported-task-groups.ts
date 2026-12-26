// File: DocumentCodec, MSPDI half: builds the task groups from the WBS tree of the imported tasks, names each task's group, walks rows in tree order, and tells which WBS the tree rebuilds.
// @unit      UF-156  (docs/spec/05-07-design.md, table T-075)
// @component DocumentCodec, layer Adapter (table T-062)
// @purity    pure

import { taskMapOf, type Task, type TaskGroup } from '../../entity/document-model/schedule/schedule'

export interface WbsRow {
  readonly uid: number
  readonly name?: string
  readonly parentTaskUid?: number
}

export interface ImportedTaskGroups {
  readonly taskGroups: readonly TaskGroup[]
  readonly taskGroupIdOfTask: ReadonlyMap<number, string>
}

const NAME_MAX_LENGTH = 512

// Spec: FR-058, IMPS-911, IMPS-912, IMPS-913
/** @purity pure */
export function taskGroupsFromTasks(rows: readonly WbsRow[], maxGroupDepth: number): ImportedTaskGroups {
  const depths = new Map<number, number>()
  const parentUids = new Set<number>()
  for (const row of rows) if (row.parentTaskUid !== undefined) parentUids.add(row.parentTaskUid)
  const ownGroupOfTask = new Map<number, string>()
  const taskGroups: TaskGroup[] = []
  const siblingCounts = new Map<string, number>()
  for (const row of rows) {
    const depth = (row.parentTaskUid === undefined ? 0 : depths.get(row.parentTaskUid) ?? 0) + 1
    depths.set(row.uid, depth)
    if (depth > maxGroupDepth) continue
    if (row.parentTaskUid !== undefined && !parentUids.has(row.uid)) continue
    const parentId = row.parentTaskUid === undefined ? undefined : ownGroupOfTask.get(row.parentTaskUid)
    const id = rowIdOfTask(row.uid)
    ownGroupOfTask.set(row.uid, id)
    const siblingIndex = siblingCounts.get(parentId ?? '') ?? 0
    siblingCounts.set(parentId ?? '', siblingIndex + 1)
    taskGroups.push(taskGroupOfRow(row, id, parentId, siblingIndex))
  }
  return { taskGroups, taskGroupIdOfTask: taskGroupIdsOf(rows, ownGroupOfTask) }
}

// Spec: FR-058
// Why: the name is copied at this import only; a later rename of the task does not follow it.
/** @purity pure */
function taskGroupOfRow(row: WbsRow, id: string, parentId: string | undefined, siblingIndex: number): TaskGroup {
  const name = row.name
  const isNameKept = name !== undefined && name !== '' && [...name].length <= NAME_MAX_LENGTH
  return {
    id,
    ...(isNameKept ? { name } : {}),
    ...(parentId === undefined ? {} : { parentTaskGroupId: parentId }),
    siblingIndex,
    representativeTaskUid: row.uid,
  }
}

// Why: a task outside every group's subtree (a parent ring) falls back to a group id of its own uid.
/** @purity pure */
function taskGroupIdsOf(rows: readonly WbsRow[], ownGroupOfTask: ReadonlyMap<number, string>): ReadonlyMap<number, string> {
  const parentOf = new Map(rows.map((row) => [row.uid, row.parentTaskUid]))
  const ids = new Map<number, string>()
  for (const row of rows) {
    ids.set(row.uid, ownGroupOfTask.get(row.uid) ?? deepestAncestorTaskGroup(row, parentOf, ownGroupOfTask)
      ?? rowIdOfTask(row.uid))
  }
  return ids
}

// Spec: IMPS-911
/** @purity pure */
function deepestAncestorTaskGroup(
  row: WbsRow,
  parentOf: ReadonlyMap<number, number | undefined>,
  ownGroupOfTask: ReadonlyMap<number, string>,
): string | undefined {
  let at = row.parentTaskUid
  // Trap: bounded by the task count, since a parentTaskUid ring is refused only after this runs.
  for (let steps = 0; steps < parentOf.size && at !== undefined; steps += 1) {
    const id = ownGroupOfTask.get(at)
    if (id !== undefined) return id
    at = parentOf.get(at)
  }
  return undefined
}

// Why: derived from the task UID, since a pure function may not mint a random UUID; importing twice gives the same ids.
/** @purity pure */
function rowIdOfTask(uid: number): string {
  const scalar = Math.trunc(uid)
  const sign = scalar < 0 ? 'f' : '0'
  const digits = Math.abs(scalar).toString(16).padStart(11, '0').slice(-11)
  return `00000000-0000-4000-8000-${sign}${digits}`
}

/** @purity pure */
function childrenByParent<Row, Key>(
  rows: readonly Row[],
  keyOf: (row: Row) => Key,
  parentOf: (row: Row) => Key | undefined,
): Map<Key | undefined, Row[]> {
  const known = new Set(rows.map(keyOf))
  const family = new Map<Key | undefined, Row[]>()
  for (const row of rows) {
    const parentKey = parentOf(row)
    const parent = parentKey !== undefined && known.has(parentKey) ? parentKey : undefined
    const kin = family.get(parent)
    if (kin === undefined) family.set(parent, [row])
    else kin.push(row)
  }
  return family
}

// Why: a walk, not a flat sort, so a child follows its parent; a row on a ring is appended, not dropped.
/** @purity pure */
export function rowsInTreeOrder<Row, Key>(
  rows: readonly Row[],
  keyOf: (row: Row) => Key,
  parentOf: (row: Row) => Key | undefined,
  rankOf: (row: Row) => number | undefined,
): readonly Row[] {
  if (rows.length < 2) return rows
  const family = childrenByParent(rows, keyOf, parentOf)
  const rank = (row: Row): number => rankOf(row) ?? Number.MAX_SAFE_INTEGER
  for (const kin of family.values()) kin.sort((a, b) => rank(a) - rank(b))
  const out: Row[] = []
  const seen = new Set<Key>()
  const stack: Row[] = [...(family.get(undefined) ?? [])].reverse()
  for (let row = stack.pop(); row !== undefined; row = stack.pop()) {
    const key = keyOf(row)
    if (seen.has(key)) continue
    seen.add(key)
    out.push(row)
    stack.push(...[...(family.get(key) ?? [])].reverse().filter((child) => !seen.has(keyOf(child))))
  }
  return [...out, ...rows.filter((row) => !seen.has(keyOf(row)))]
}

/** @purity pure */
export function tasksInTreeOrder(tasks: readonly Task[]): readonly Task[] {
  return rowsInTreeOrder(tasks, (task) => task.uid, (task) => task.parentTaskUid, (task) => task.siblingIndex)
}

export interface WrittenTree {
  readonly numbers: ReadonlyMap<number, string>
  readonly levels: ReadonlyMap<number, number>
}

// Spec: EX-2, DV-16, DV-17
// Why: a task keeps its partner's WBS while its tree parent and level are as imported and its parent's WBS is kept;
// a rebuilt task takes its descendants along, and a kept task holding a rebuilt number is rebuilt with its own.
// Rebuilt numbers are DV-6 numbers, which never repeat, so the walk ends; a repeat the file wrote itself stays.
/** @purity pure */
export function wbsRebuiltUids(tasks: readonly Task[], tree: WrittenTree, importedKey: string): ReadonlySet<number> {
  /** @purity pure */
  const importedOf = (task: Task | undefined): string | undefined => {
    const imported = task?.grs.passthrough?.[importedKey]
    return typeof imported === 'string' ? imported : undefined
  }
  const byUid = taskMapOf(tasks)
  const children = new Map<number, number[]>()
  const carriers = new Map<string, number[]>()
  const queue: number[] = []
  for (const task of tasks) {
    if (!tree.numbers.has(task.uid)) continue
    const carried = task.grs.passthrough?.['WBS']
    if (typeof carried === 'string') carriers.set(carried, [...(carriers.get(carried) ?? []), task.uid])
    const imported = importedOf(task)
    if (imported === undefined) continue
    if (task.parentTaskUid !== undefined) children.set(task.parentTaskUid, [...(children.get(task.parentTaskUid) ?? []), task.uid])
    const steps = imported === '0' ? [] : imported.split('.')
    const parent = task.parentTaskUid === undefined ? '' : importedOf(byUid.get(task.parentTaskUid))
    const isAsImported = (parent === '0' ? '' : parent) === steps.slice(0, -1).join('.') && tree.levels.get(task.uid) === steps.length
    if (!isAsImported) queue.push(task.uid)
  }
  const rebuilt = new Set<number>()
  for (let uid = queue.pop(); uid !== undefined; uid = queue.pop()) {
    if (rebuilt.has(uid)) continue
    rebuilt.add(uid)
    queue.push(...(children.get(uid) ?? []), ...(carriers.get(tree.numbers.get(uid) ?? '') ?? []))
  }
  return rebuilt
}
