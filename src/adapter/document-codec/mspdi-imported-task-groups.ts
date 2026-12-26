// File: DocumentCodec, MSPDI half: builds the task groups from the WBS tree of the imported tasks, names each task's group, walks rows in tree order, and tells which WBS the tree rebuilds.
// @unit      UF-156  (docs/spec/05-07-design.md, table T-075)
// @component DocumentCodec, layer Adapter (table T-062)
// @purity    pure

import type { Task, TaskGroup } from '../../entity/document-model/schedule/schedule'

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

/** @purity pure */
function importedNumberOf(task: Task, importedKey: string): string | undefined {
  const imported = task.grs.passthrough?.[importedKey]
  return typeof imported === 'string' ? imported : undefined
}

// Spec: DV-16
// Why: the imported number less its last step names the imported parent; "0" is the project summary, the root.
/** @purity pure */
function isTreeAsImported(imported: string, parentImported: string | undefined, level: number | undefined): boolean {
  const steps = imported === '0' ? [] : imported.split('.')
  return (parentImported === '0' ? '' : parentImported) === steps.slice(0, -1).join('.') && level === steps.length
}

// Spec: EX-2, DV-16, DV-17
// Why: the partner's WBS stays while tree parent, level and the parent's WBS hold; a rebuild takes the descendants and
// any kept task holding the new number along, and DV-6 numbers never repeat, so the walk ends.
/** @purity pure */
export function wbsRebuiltUids(tasks: readonly Task[], tree: WrittenTree, importedKey: string): ReadonlySet<number> {
  const importedNumbers = new Map<number, string>()
  for (const task of tasks) {
    const imported = importedNumberOf(task, importedKey)
    if (imported !== undefined) importedNumbers.set(task.uid, imported)
  }
  const children = new Map<number, number[]>()
  const carriers = new Map<string, number[]>()
  const queue: number[] = []
  for (const task of tasks) {
    if (!tree.numbers.has(task.uid)) continue
    const carried = task.grs.passthrough?.['WBS']
    if (typeof carried === 'string') carriers.set(carried, [...(carriers.get(carried) ?? []), task.uid])
    const imported = importedNumbers.get(task.uid)
    if (imported === undefined) continue
    if (task.parentTaskUid !== undefined) children.set(task.parentTaskUid, [...(children.get(task.parentTaskUid) ?? []), task.uid])
    const parent = task.parentTaskUid === undefined ? '' : importedNumbers.get(task.parentTaskUid)
    if (!isTreeAsImported(imported, parent, tree.levels.get(task.uid))) queue.push(task.uid)
  }
  return rebuiltFrom(queue, /** @purity pure */ (uid) => [...(children.get(uid) ?? []), ...(carriers.get(tree.numbers.get(uid) ?? '') ?? [])])
}

/** @purity pure */
function rebuiltFrom(seeds: readonly number[], alongWith: (uid: number) => readonly number[]): ReadonlySet<number> {
  const queue = [...seeds]
  const rebuilt = new Set<number>()
  for (let uid = queue.pop(); uid !== undefined; uid = queue.pop()) {
    if (rebuilt.has(uid)) continue
    rebuilt.add(uid)
    queue.push(...alongWith(uid))
  }
  return rebuilt
}
