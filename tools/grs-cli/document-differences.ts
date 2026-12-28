// File: document-differences: Compares the parts, tasks, and dependencies of two GRS JSON documents.

import { isDeepStrictEqual } from 'node:util'

type JsonRecord = Readonly<Record<string, unknown>>

export interface TaskIdentity {
  readonly taskUid: number
  readonly taskName: string | null
}

export interface TaskFieldChange {
  readonly taskUid: number
  readonly field: string
  readonly before?: unknown
  readonly after?: unknown
}

export interface DependencyIdentity {
  readonly predecessorUid: number
  readonly successorUid: number
  readonly type: number
}

export interface DependencyFieldChange extends DependencyIdentity {
  readonly field: string
  readonly before?: unknown
  readonly after?: unknown
}

export interface DocumentDifferences {
  readonly addedTasks: readonly TaskIdentity[]
  readonly deletedTasks: readonly TaskIdentity[]
  readonly changedTasks: readonly TaskFieldChange[]
  readonly addedDependencies: readonly DependencyIdentity[]
  readonly deletedDependencies: readonly DependencyIdentity[]
  readonly changedDependencies: readonly DependencyFieldChange[]
}

const DEPENDENCY_FIELD = 'predecessorLinks'
// Why: the schedule data is listed part by part, the version has its own grsJsonVersion key in the answer, and the writer's build time is not a change a caller makes.
const UNLISTED_DOCUMENT_PARTS: ReadonlySet<string> = new Set(['scheduleData', 'grsJsonVersion', 'writerBuiltAt', '$schema'])

/** @purity pure */
function isJsonRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** @purity pure */
function taskIdentityOf(task: JsonRecord): TaskIdentity {
  return { taskUid: Number(task['uid']), taskName: typeof task['name'] === 'string' ? task['name'] : null }
}

/** @purity pure */
function fieldChangesOf(before: JsonRecord, after: JsonRecord, skipped: string): Array<{ field: string; before?: unknown; after?: unknown }> {
  const changes: Array<{ field: string; before?: unknown; after?: unknown }> = []
  for (const field of new Set([...Object.keys(before), ...Object.keys(after)])) {
    if (field === skipped || isDeepStrictEqual(before[field], after[field])) continue
    changes.push({ field, before: before[field], after: after[field] })
  }
  return changes
}

/** @purity pure */
function tasksByUid(tasks: readonly unknown[]): Map<number, JsonRecord> {
  const byUid = new Map<number, JsonRecord>()
  for (const task of tasks) if (isJsonRecord(task)) byUid.set(Number(task['uid']), task)
  return byUid
}

/** @purity pure */
function dependencyKeyOf(dependency: DependencyIdentity): string {
  return `${dependency.predecessorUid}>${dependency.successorUid}:${dependency.type}`
}

/** @purity pure */
function dependenciesOf(tasks: ReadonlyMap<number, JsonRecord>): Map<string, { identity: DependencyIdentity; link: JsonRecord }> {
  const byKey = new Map<string, { identity: DependencyIdentity; link: JsonRecord }>()
  for (const [successorUid, task] of tasks) {
    const links = task[DEPENDENCY_FIELD]
    if (!Array.isArray(links)) continue
    for (const link of links) {
      if (!isJsonRecord(link)) continue
      const identity = { predecessorUid: Number(link['predecessorUid']), successorUid, type: Number(link['type']) }
      byKey.set(dependencyKeyOf(identity), { identity, link })
    }
  }
  return byKey
}

/** @purity pure */
function taskDifferencesOf(before: ReadonlyMap<number, JsonRecord>, after: ReadonlyMap<number, JsonRecord>): Pick<DocumentDifferences, 'addedTasks' | 'deletedTasks' | 'changedTasks'> {
  const changedTasks: TaskFieldChange[] = []
  for (const [taskUid, beforeTask] of before) {
    const afterTask = after.get(taskUid)
    if (afterTask === undefined) continue
    for (const change of fieldChangesOf(beforeTask, afterTask, DEPENDENCY_FIELD)) changedTasks.push({ taskUid, ...change })
  }
  return {
    addedTasks: [...after].filter(([taskUid]) => !before.has(taskUid)).map(([, task]) => taskIdentityOf(task)),
    deletedTasks: [...before].filter(([taskUid]) => !after.has(taskUid)).map(([, task]) => taskIdentityOf(task)),
    changedTasks,
  }
}

/** @purity pure */
function dependencyDifferencesOf(before: ReadonlyMap<number, JsonRecord>, after: ReadonlyMap<number, JsonRecord>): Pick<DocumentDifferences, 'addedDependencies' | 'deletedDependencies' | 'changedDependencies'> {
  const beforeLinks = dependenciesOf(before)
  const afterLinks = dependenciesOf(after)
  const changedDependencies: DependencyFieldChange[] = []
  for (const [key, { identity, link }] of beforeLinks) {
    const afterLink = afterLinks.get(key)
    if (afterLink === undefined) continue
    for (const change of fieldChangesOf(link, afterLink.link, '')) changedDependencies.push({ ...identity, ...change })
  }
  return {
    addedDependencies: [...afterLinks].filter(([key]) => !beforeLinks.has(key)).map(([, one]) => one.identity),
    deletedDependencies: [...beforeLinks].filter(([key]) => !afterLinks.has(key)).map(([, one]) => one.identity),
    changedDependencies,
  }
}

/** @purity pure */
export function changedPartsOf(before: unknown, after: unknown): readonly string[] {
  if (!isJsonRecord(before) || !isJsonRecord(after)) return []
  const beforeSchedule = before['scheduleData']
  const afterSchedule = after['scheduleData']
  const scheduleParts = fieldChangesOf(
    isJsonRecord(beforeSchedule) ? beforeSchedule : {},
    isJsonRecord(afterSchedule) ? afterSchedule : {},
    'tasks',
  ).map(({ field }) => `scheduleData.${field}`)
  const documentParts = fieldChangesOf(before, after, 'documentStamp')
    .filter(({ field }) => !UNLISTED_DOCUMENT_PARTS.has(field))
    .map(({ field }) => field)
  return [...documentParts, ...scheduleParts].sort()
}

// Why: the dry run and readDocumentDifferences (CR-946) answer in one shape, so a reader of either never meets two shapes under one name.
/** @purity pure */
export function documentDifferencesOf(beforeTasks: readonly unknown[], afterTasks: readonly unknown[]): DocumentDifferences {
  const before = tasksByUid(beforeTasks)
  const after = tasksByUid(afterTasks)
  return { ...taskDifferencesOf(before, after), ...dependencyDifferencesOf(before, after) }
}
