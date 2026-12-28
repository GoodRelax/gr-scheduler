// File: document-differences: Compares the parts, tasks, and dependencies of two GRS JSON documents.

import { isDeepStrictEqual } from 'node:util'

type JsonRecord = Readonly<Record<string, unknown>>

// Why: the rows come from plain JSON, so the shape of each is read where it is used.
export interface ComparedSchedule {
  readonly tasks?: unknown
  readonly resources?: unknown
  readonly assignments?: unknown
  readonly project?: unknown
}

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

export interface ProjectFieldChange {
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
  readonly changedProjectFields: readonly ProjectFieldChange[]
}

const DEPENDENCY_FIELD = 'predecessorLinks'
const RESOURCE_NAMES_FIELD = 'resourceNames'
const UNLISTED_DOCUMENT_PARTS: readonly string[] = Object.freeze([
  'scheduleData', 'schedule', 'grsJsonVersion', 'schemaVersion', 'schemaVersionUtc', 'writerBuiltAt', 'buildVersionUtc', '$schema',
])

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
function rowsOf(rows: unknown): readonly JsonRecord[] {
  return Array.isArray(rows) ? rows.filter(isJsonRecord) : []
}

/** @purity pure */
function resourceNamesByTask({ resources, assignments }: ComparedSchedule): Map<number, string[]> {
  const names = new Map(rowsOf(resources).map((resource) => [Number(resource['uid']), String(resource['name'] ?? '')] as const))
  const byTask = new Map<number, string[]>()
  for (const assignment of rowsOf(assignments)) {
    const taskUid = Number(assignment['taskUid'])
    const name = names.get(Number(assignment['resourceUid']))
    if (name !== undefined) byTask.set(taskUid, [...(byTask.get(taskUid) ?? []), name].sort())
  }
  return byTask
}

// Spec: IMPS-2171
// Why: the assigned resources stand on the task as a field, so a change of them is told like any other field.
/** @purity pure */
function tasksByUid(schedule: ComparedSchedule): Map<number, JsonRecord> {
  const namesByTask = resourceNamesByTask(schedule)
  return new Map(rowsOf(schedule.tasks).map((task) => {
    const uid = Number(task['uid'])
    const names = namesByTask.get(uid)
    return [uid, names === undefined ? task : { ...task, [RESOURCE_NAMES_FIELD]: names }] as const
  }))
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
  const beforeSchedule = before['scheduleData'] ?? before['schedule']
  const afterSchedule = after['scheduleData']
  const scheduleParts = fieldChangesOf(
    isJsonRecord(beforeSchedule) ? beforeSchedule : {},
    isJsonRecord(afterSchedule) ? afterSchedule : {},
    'tasks',
  ).map(({ field }) => `scheduleData.${field}`)
  const { changeLog, ...originalParts } = before
  const beforeParts = changeLog === undefined || Object.hasOwn(originalParts, 'changeLogEntries')
    ? originalParts : { ...originalParts, changeLogEntries: changeLog }
  const documentParts = fieldChangesOf(beforeParts, after, 'documentStamp')
    .filter(({ field }) => !UNLISTED_DOCUMENT_PARTS.includes(field))
    .map(({ field }) => field)
  return [...documentParts, ...scheduleParts].sort()
}

// Why: the dry run and readDocumentDifferences answer in one shape, so a reader of either never meets two shapes under one name.
// Spec: IMPS-2171, IMPS-2172, IMPS-2178
/** @purity pure */
export function documentDifferencesOf(beforeSchedule: ComparedSchedule, afterSchedule: ComparedSchedule): DocumentDifferences {
  const before = tasksByUid(beforeSchedule)
  const after = tasksByUid(afterSchedule)
  const [projectBefore, projectAfter] = [beforeSchedule.project, afterSchedule.project].map((one) => isJsonRecord(one) ? one : {})
  return {
    ...taskDifferencesOf(before, after),
    ...dependencyDifferencesOf(before, after),
    changedProjectFields: fieldChangesOf(projectBefore ?? {}, projectAfter ?? {}, ''),
  }
}
