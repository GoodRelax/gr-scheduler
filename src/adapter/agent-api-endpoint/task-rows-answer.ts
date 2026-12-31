// File: AgentApiEndpoint: Builds the task reading and document check answers.
// @unit      UF-318  (docs/spec/05-07-design.md, table T-075)
// @component AgentApiEndpoint, layer Adapter (table T-062)
// @purity    pure

import type { Document } from '../../entity/document-model/document/document'
import { isTimeOfDayVisibleOf } from '../../entity/document-model/document-settings/document-settings'
import {
  convertedDateTimeOf,
  coveredDayReaderOf,
  dayOf,
  instantOf,
  isDelayed,
  scheduleDataZoneKeyOf,
  searchRowsOf,
  tasksFinishedBeforeStarted,
  tasksFinishedWithoutStart,
  tasksPastPlannedFinish,
  tasksPlannedBeforePredecessorFinish,
  tasksWithActualAfter,
  zoneClockOf,
  type Task,
} from '../../entity/document-model/schedule/schedule'
import { actualToPlannedDurationPercentCounterOf } from '../../use-case/edit-document/edit-document'
import { validateImportedDocument } from '../../use-case/validate-imported-document/validate-imported-document'
import { pageBoundsOf } from './agent-api-answers'
import type {
  CheckKind,
  DocumentCheck,
  ReadTask,
  ReadTaskColumnKey,
  ReadTaskPlanRange,
  ReadTaskProgressStatus,
  ReadTasksAnswer,
} from './agent-api-members'
import { searchAnswerOf, type TaskSearchRow } from './search-answer'

export interface ReadTasksConditions {
  readonly taskUids?: readonly number[] | undefined
  readonly progressStatuses?: readonly ReadTaskProgressStatus[] | undefined
  readonly overlapsRange?: ReadTaskPlanRange | undefined
  readonly isDelayedOnly?: boolean | undefined
  readonly columnKeys?: readonly ReadTaskColumnKey[] | undefined
}

type CheckedReadTasksConditions =
  | { readonly ok: true }
  | { readonly ok: false; readonly jsonPointer: string; readonly what: string }

const COLUMN_KEYS: Readonly<Record<ReadTaskColumnKey, true>> = {
  taskName: true,
  resourceNames: true,
  start: true,
  finish: true,
  actualToPlannedDurationPercent: true,
  actualStart: true,
  actualFinish: true,
  progressStatus: true,
  milestone: true,
  taskGroupPath: true,
  taskGroupId: true,
  notes: true,
  aiUsageNote: true,
}

const PROGRESS_STATUSES: Readonly<Record<ReadTaskProgressStatus, true>> = {
  notStarted: true,
  inProgress: true,
  finished: true,
  suspendedWithoutResumeDate: true,
  suspendedWithResumeDate: true,
}

const ALL_COLUMNS = Object.keys(COLUMN_KEYS) as readonly ReadTaskColumnKey[]

// Spec: AM-39
const DEFAULT_COLUMNS = ALL_COLUMNS.filter((key) => key !== 'notes' && key !== 'aiUsageNote')

const NO_ROWS: readonly never[] = []

/** @purity pure */
function listWhat(value: unknown, isMember: (one: unknown) => boolean): string | null {
  if (value === undefined) return null
  if (!Array.isArray(value)) return 'is not a list'
  const stranger = value.find((one: unknown) => !isMember(one))
  return stranger === undefined ? null : `holds ${JSON.stringify(stranger)}, which is not a value of the list`
}

/** @purity pure */
function isNameOf(table: Readonly<Record<string, true>>): (one: unknown) => boolean {
  return (one) => typeof one === 'string' && Object.hasOwn(table, one)
}

// Spec: IMPS-2158
/** @purity pure */
function rangeWhat(range: unknown): string | null {
  if (range === undefined) return null
  if (typeof range !== 'object' || range === null) return 'is not an object with start and finish'
  const { start, finish } = range as Partial<Record<keyof ReadTaskPlanRange, unknown>>
  const from = typeof start === 'string' ? instantOf(start) : null
  const to = typeof finish === 'string' ? instantOf(finish) : null
  if (from === null || to === null) return 'needs start and finish as date-times'
  return to > from ? null : 'needs a finish after the start'
}

// Spec: IMPS-2159
/** @purity pure */
function delayWhat(document: Document, isDelayedOnly: unknown): string | null {
  if (isDelayedOnly !== true || dayOf(document.scheduleData.project?.statusDate ?? null) !== null) return null
  return 'needs a status date in the document'
}

// Spec: IMPS-2158, IMPS-2159, IMPS-2160
/** @purity pure */
export function checkedConditionsOf(document: Document, conditions: ReadTasksConditions): CheckedReadTasksConditions {
  const faults: readonly (readonly [keyof ReadTasksConditions, string | null])[] = [
    ['taskUids', listWhat(conditions.taskUids, Number.isInteger)],
    ['progressStatuses', listWhat(conditions.progressStatuses, isNameOf(PROGRESS_STATUSES))],
    ['overlapsRange', rangeWhat(conditions.overlapsRange)],
    ['isDelayedOnly', delayWhat(document, conditions.isDelayedOnly)],
    ['columnKeys', listWhat(conditions.columnKeys, isNameOf(COLUMN_KEYS))],
  ]
  for (const [name, what] of faults) {
    if (what !== null) return { ok: false, jsonPointer: `/${name}`, what: `${name} ${what}` }
  }
  return { ok: true }
}

// Spec: IMPS-2158
/** @purity pure */
function isInRange(row: TaskSearchRow, range: ReadTaskPlanRange): boolean {
  const [from, to] = [instantOf(range.start), instantOf(range.finish)]
  const [start, finish] = [instantOf(row.start), instantOf(row.finish)]
  if (from === null || to === null || start === null || finish === null) return false
  return row.milestone || start === finish ? start >= from && start < to : start < to && finish > from
}

/** @purity pure */
function selectedTaskFieldsOf(row: TaskSearchRow, task: Task | undefined, keys: readonly ReadTaskColumnKey[]): ReadTask {
  const cells: Readonly<Record<ReadTaskColumnKey, unknown>> = { ...row, notes: task?.notes ?? null, aiUsageNote: task?.grs.aiUsageNote ?? null }
  return { taskUid: row.taskUid, ...Object.fromEntries(keys.map((key) => [key, cells[key]])) }
}

// Spec: FR-388, IMPS-2157, IMPS-2159, IMPS-2160, IMPS-2161, IMPS-2162, IMPS-2176
/** @purity pure */
export function matchingTasksPageOf(document: Document, conditions: ReadTasksConditions, offset: unknown, limit: unknown): ReadTasksAnswer {
  const { scheduleData } = document
  const { taskUids = NO_ROWS, progressStatuses = NO_ROWS, overlapsRange, columnKeys = NO_ROWS } = conditions
  const taskByUid = new Map((scheduleData.tasks ?? NO_ROWS).map((task) => [task.uid, task] as const))
  const namedUids = new Set(taskUids)
  const keptStatuses: ReadonlySet<string> = new Set(progressStatuses)
  const dayAt = coveredDayReaderOf(scheduleData.project)
  const statusDay = dayAt(scheduleData.project?.statusDate ?? null, 'finish')
  const matchingRows = searchAnswerOf(searchRowsOf(scheduleData, '', undefined, undefined, actualToPlannedDurationPercentCounterOf(scheduleData))).taskRows.filter(/** @purity pure */ (row) => {
    const task = taskByUid.get(row.taskUid)
    return (namedUids.size === 0 || namedUids.has(row.taskUid))
      && (keptStatuses.size === 0 || keptStatuses.has(row.progressStatus))
      && (overlapsRange === undefined || isInRange(row, overlapsRange))
      && (conditions.isDelayedOnly !== true || (task !== undefined && isDelayed(task, statusDay, dayAt)))
  })
  const { start, end } = pageBoundsOf(offset, limit)
  const keys = columnKeys.length === 0 ? DEFAULT_COLUMNS : columnKeys
  return {
    isAccepted: true,
    tasks: matchingRows.slice(start, end).map((row) => selectedTaskFieldsOf(row, taskByUid.get(row.taskUid), keys)),
    matchingTaskCount: matchingRows.length,
    offset: start,
    nextOffset: end < matchingRows.length ? end : null,
    missingTaskUids: [...namedUids].filter((uid) => !taskByUid.has(uid)),
  }
}

interface CheckResult {
  readonly problemCount: number
  readonly problemTaskUids: readonly number[]
}

// Why: null means the check could not run; a count of 0 means it ran and found nothing (IMPS-2168).
type RunCheck = (document: Document, readAt: string, unmatchedTaskUids: readonly number[]) => CheckResult | null

/** @purity pure */
function perTask(uids: readonly number[]): CheckResult {
  return { problemCount: uids.length, problemTaskUids: [...new Set(uids)] }
}

const TASK_POINTER = /^\/scheduleData\/tasks\/(\d+)(?:\/|$)/

// Spec: IMPS-2177
/** @purity pure */
function invalidPlacesOf(document: Document, unmatchedTaskUids: readonly number[]): CheckResult {
  const verdict = validateImportedDocument({ document, fileFormat: 'grsJson', byteLength: 0, emptyRowTaskUids: [] })
  const refusals = verdict.ok ? [] : verdict.refusals
  const uids = refusals.flatMap(/** @purity pure */ ({ at }) => {
    const index = TASK_POINTER.exec(at)?.[1]
    const uid = index === undefined ? undefined : document.scheduleData.tasks?.[Number(index)]?.uid
    return uid === undefined ? [] : [uid]
  })
  return {
    problemCount: refusals.length + unmatchedTaskUids.length,
    problemTaskUids: [...new Set([...uids, ...unmatchedTaskUids])].sort((a, b) => a - b),
  }
}

// Spec: IMPS-2165
/** @purity pure */
function nowInDocumentZone(document: Document, readAt: string): string {
  const zoneMinutes = zoneClockOf(scheduleDataZoneKeyOf(document.scheduleData)).offsetMinutes
  return convertedDateTimeOf(readAt, zoneMinutes, zoneMinutes).text ?? readAt
}

// Spec: AV-48, T-759
const CHECKS: Readonly<Record<CheckKind, RunCheck>> = {
  // Spec: IMPS-2163
  schemaViolation: () => perTask(NO_ROWS),
  documentInvalid: (document, _readAt, unmatchedTaskUids) => invalidPlacesOf(document, unmatchedTaskUids),
  actualFinishBeforeActualStart: ({ scheduleData }) => perTask(tasksFinishedBeforeStarted(scheduleData)),
  actualFinishWithoutActualStart: ({ scheduleData }) => perTask(tasksFinishedWithoutStart(scheduleData)),
  actualDateAfterNow: (document, readAt) =>
    perTask(tasksWithActualAfter(document.scheduleData, nowInDocumentZone(document, readAt), isTimeOfDayVisibleOf(document.documentSettings ?? {}))),
  // Why: this check alone follows a dependency to its task, which an invalid document may lack (IMPS-2166).
  plannedStartBeforePredecessorFinish: (document, _readAt, unmatchedTaskUids) =>
    invalidPlacesOf(document, unmatchedTaskUids).problemCount > 0 ? null : perTask(tasksPlannedBeforePredecessorFinish(document.scheduleData)),
  /** @purity pure */
  plannedFinishPassedWithoutActualFinish: ({ scheduleData }) => {
    const uids = tasksPastPlannedFinish(scheduleData)
    return uids === null ? null : perTask(uids)
  },
}

const CHECK_KINDS = Object.keys(CHECKS) as readonly CheckKind[]

// Spec: IMPS-2169
/** @purity pure */
export function checkKindsWhat(checkKinds: unknown): string | null {
  const what = listWhat(checkKinds, (one) => typeof one === 'string' && Object.hasOwn(CHECKS, one))
  return what === null ? null : `checkKinds ${what}`
}

/** @purity pure */
function chosenKindsOf(checkKinds: readonly CheckKind[] | undefined): readonly CheckKind[] {
  return checkKinds === undefined || checkKinds.length === 0 ? CHECK_KINDS : CHECK_KINDS.filter((kind) => checkKinds.includes(kind))
}

// Spec: FR-389, AV-49, IMPS-2168, IMPS-2177
// Why: GRS opens no document with a task outside table T-019, so only GRS CLI hands in unmatchedTaskUids.
/** @purity pure */
export function documentChecksOf(
  document: Document,
  checkKinds: readonly CheckKind[] | undefined,
  readAt: string,
  unmatchedTaskUids: readonly number[] = NO_ROWS,
): readonly DocumentCheck[] {
  return chosenKindsOf(checkKinds).map(/** @purity pure */ (checkKind) => {
    const result = CHECKS[checkKind](document, readAt, unmatchedTaskUids)
    return { checkKind, hasRun: result !== null, ...(result ?? { problemCount: null, problemTaskUids: NO_ROWS }) }
  })
}

// Spec: IMPS-2163, IMPS-2168
/** @purity pure */
export function checksOfUnreadFile(faultCount: number, checkKinds: readonly CheckKind[] | undefined): readonly DocumentCheck[] {
  return chosenKindsOf(checkKinds).map(/** @purity pure */ (checkKind) => {
    const hasRun = checkKind === 'schemaViolation'
    return { checkKind, hasRun, problemCount: hasRun ? faultCount : null, problemTaskUids: NO_ROWS }
  })
}
