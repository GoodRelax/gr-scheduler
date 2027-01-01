// File: ImportDocument: Opens a file into the document or merges one in; a person's answers arrive as arguments.
// @unit      UF-19   (docs/spec/05-07-design.md, table T-075)
// @component ImportDocument, layer UseCase (table T-062)
// @purity    pure
// @publishes table T-064 row PI-10

import type { Document } from '../../entity/document-model/document/document'
import type { DocumentSettings } from '../../entity/document-model/document-settings/document-settings'
import {
  baselineTaskOf,
  DEFAULT_CALENDAR_VALUES,
  isNonRecurringException,
  isSameDay,
  type Assignment,
  type BaselineTask,
  type Calendar,
  type CommentBox,
  type Exception,
  type HighlightBox,
  type Project,
  type Resource,
  type ScheduleData,
  type Task,
  type TaskGroup,
  type WeekDay,
} from '../../entity/document-model/schedule/schedule'
import { emptyReport, isFitToScreenRequired } from './import-report'
import { builtMerge, mergedAnnotations, mergedTaskGroups, type MergeTally } from './merged-objects'

export type ImportFormat = 'grsJson' | 'mspdi'

export type OpenChoice = 'replace' | 'merge' | 'baseline'

export type TaskMapping = 'same' | 'different'

export interface TaskMappingDecision {
  readonly incomingTaskUid: number
  readonly mapping: TaskMapping
}

export type MergeMapping =
  | { readonly kind: 'allSame' }
  | { readonly kind: 'allDifferent' }
  | {
      readonly kind: 'eachCandidate'
      readonly decisions: readonly TaskMappingDecision[]
      readonly rest: TaskMapping | null
    }
  | { readonly kind: 'cancelImport' }

// Spec: MG-4, MG-12
// Why: a merge asks only how to match the tasks; the profile and documentSettings of the open document are kept unasked.
export interface MergeChoices {
  readonly mapping: MergeMapping | null
}

export interface SkippedPredecessorLink {
  readonly successorName: string | null
  readonly predecessorUid: number
}

export interface ImportRequest {
  readonly current: Document
  readonly incoming: Document
  readonly format: ImportFormat
  readonly skippedPredecessorLinks?: readonly SkippedPredecessorLink[]
  readonly choice: OpenChoice
  readonly isValidationPassed: boolean
  readonly isAnotherOpenInProgress: boolean
  readonly isUnsavedEditsDiscardConfirmed: boolean
  readonly merge: MergeChoices | null
  readonly defaultSettings: DocumentSettings
  readonly importSessionId: string
  // Spec: MG-4, MG-15
  // Why: PF-8 is compared by the date the incoming file wrote, before MG-15 converts it; absent, the incoming startDate is that date.
  readonly incomingStartDateAsWritten?: string
}

export interface OriginMatch {
  readonly incomingTaskUid: number
  readonly incomingTaskName: string | null
}

export interface MergeCandidate {
  readonly incomingTaskUid: number
  readonly incomingTaskName: string | null
  readonly currentTaskUid: number
  readonly currentTaskName: string | null
  // Why: present only when another incoming task lands on the same current task by origin (MG-3); the answer
  // for this candidate then picks which of the two is taken.
  readonly alsoMatchedByOrigin?: OriginMatch
}

export type SourceJudgment = 'sameMaster' | 'differentMaster' | 'undecidable' | 'notJudged'

export type ImportRefusal =
  | { readonly reason: 'mergeIntoReadOnlyTaskGroup'; readonly rule: 'MG-21'; readonly what: string }
  | { readonly reason: 'openInProgress'; readonly rule: 'OP-8'; readonly what: string }
  | { readonly reason: 'notValidated'; readonly rule: 'OP-5'; readonly what: string }
  | { readonly reason: 'unsavedEditsNotConfirmed'; readonly rule: 'OP-4'; readonly what: string }
  | { readonly reason: 'importCanceled'; readonly rule: 'MG-6'; readonly what: string }
  | { readonly reason: 'uidLimitReached'; readonly rule: 'MG-19'; readonly what: string }
  | {
      readonly reason: 'mappingNotChosen'
      readonly rule: 'FR-022'
      readonly what: string
      readonly candidates: readonly MergeCandidate[]
    }
  | {
      readonly reason: 'candidateNotDecided'
      readonly rule: 'MM-3'
      readonly what: string
      readonly candidates: readonly MergeCandidate[]
    }

export type UndoDisposition = 'oneStep' | 'notUndoable'

export interface AddedAsDifferent {
  readonly incomingTaskUid: number
  readonly taskUid: number
}

export interface DroppedReference {
  readonly what:
    | 'dependency'
    | 'assignment'
    | 'commentBox'
    | 'highlightBox'
    | 'parentTask'
  readonly owner: string
  readonly missing: string
}

export interface ImportReport {
  readonly choice: OpenChoice
  readonly undo: UndoDisposition
  readonly isHistoryDiscarded: boolean
  readonly isFitToScreenRequired: boolean
  readonly source: SourceJudgment
  readonly documentMergeCount: number
  readonly candidates: readonly MergeCandidate[]
  readonly overwrittenTaskUids: readonly number[]
  readonly addedTaskUids: readonly number[]
  readonly unidentifiedTaskCount: number
  readonly addedAsDifferent: readonly AddedAsDifferent[]
  readonly taskUidsOnlyInCurrent: readonly number[]
  readonly taskUidsMissingSinceLastImport: readonly number[]
  readonly taskUidsWithoutTaskGroup: readonly number[]
  readonly baselineTaskUidsNotDrawn: readonly number[]
  readonly skippedPredecessorLinks?: readonly SkippedPredecessorLink[]
  readonly droppedReferences: readonly DroppedReference[]
  // Spec: MG-4, RS-115
  // Why: the PF rows both documents held with other values, kept as the open document had them, in table T-224 order.
  readonly keptProfileRows: readonly string[]
}

export type ImportOutcome =
  | { readonly ok: false; readonly refusal: ImportRefusal }
  | { readonly ok: true; readonly document: Document; readonly report: ImportReport }

export const PROFILE_COLUMNS: readonly { readonly row: string; readonly key: keyof Project; readonly isTold: boolean }[] = [
  { row: 'PF-1', key: 'name', isTold: true },
  { row: 'PF-2', key: 'subject', isTold: true },
  { row: 'PF-3', key: 'category', isTold: true },
  { row: 'PF-4', key: 'company', isTold: true },
  { row: 'PF-5', key: 'manager', isTold: true },
  { row: 'PF-6', key: 'author', isTold: true },
  { row: 'PF-7', key: 'revision', isTold: false },
  { row: 'PF-8', key: 'startDate', isTold: true },
  // Why: MG-4 tells neither PF-7 nor PF-9; documents made apart almost always differ there (BGQA113, IMPS-2010).
  { row: 'PF-9', key: 'creationDate', isTold: false },
]

export const NO_ROWS: readonly never[] = []

const NO_PROJECT: Project = {}

export const NO_SETTINGS: DocumentSettings = {}

// Spec: T-056, JDG-3309
// Why: every list of ScheduleData is optional (no empty list is stored); the merge reads them as lists.
export interface MergeLists {
  readonly project: Project
  readonly calendars: readonly Calendar[]
  readonly tasks: readonly Task[]
  readonly resources: readonly Resource[]
  readonly assignments: readonly Assignment[]
  readonly taskGroups: readonly TaskGroup[]
  readonly commentBoxes: readonly CommentBox[]
  readonly highlightBoxes: readonly HighlightBox[]
}

/** @purity pure */
function mergeListsOf(data: ScheduleData): MergeLists {
  return {
    project: data.project ?? NO_PROJECT,
    calendars: data.calendars ?? NO_ROWS,
    tasks: data.tasks ?? NO_ROWS,
    resources: data.resources ?? NO_ROWS,
    assignments: data.assignments ?? NO_ROWS,
    taskGroups: data.taskGroups ?? NO_ROWS,
    commentBoxes: data.commentBoxes ?? NO_ROWS,
    highlightBoxes: data.highlightBoxes ?? NO_ROWS,
  }
}

// Spec: AT-21, S-71
/** @purity pure */
export function documentMergeCountOf(document: Document): number {
  return document.scheduleData.documentMergeCount ?? 0
}

/** @purity pure */
function canonicalText(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'undefined'
  if (Array.isArray(value)) return `[${value.map(canonicalText).join(',')}]`
  const held = value as Record<string, unknown>
  return `{${Object.keys(held)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${canonicalText(held[key])}`)
    .join(',')}}`
}

/** @purity pure */
export function indexBy<T, K>(rows: readonly T[], keyOf: (row: T) => K): Map<K, T> {
  const map = new Map<K, T>()
  for (const row of rows) {
    const key = keyOf(row)
    if (!map.has(key)) map.set(key, row)
  }
  return map
}

/** @purity pure */
function originKey(sourceProjectUid: string | undefined, sourceTaskUid: number): string {
  return `${sourceProjectUid ?? ''} ${sourceTaskUid}`
}

/** @purity pure */
export function assignmentKey(taskUid: number | undefined, resourceUid: number | undefined): string {
  return `${taskUid ?? ''} ${resourceUid ?? ''}`
}

// Spec: MG-5, EX-4
/** @purity pure */
function comparedDay(day: WeekDay | Exception): unknown {
  const { workingTimes = [], grs, ...rest } = day
  const isFilledOnExport = day.dayWorking === true && ('dayType' in day || isNonRecurringException(day))
  const spans = canonicalText(workingTimes.map((one) => [one.fromTime, one.toTime]))
  if (!isFilledOnExport || (workingTimes.length > 0 && spans !== canonicalText(DEFAULT_CALENDAR_VALUES['S-580']))) return day
  const { WorkingTimes: carried = '', ...others } = grs?.passthrough ?? {}
  return [rest, others, typeof carried === 'string' ? carried.trim() : carried]
}

// Spec: MG-5, IMPS-2116
// Why: the pass-through is compared too (FR-021), all but the DayType 0 rows, which copy the exception days.
/** @purity pure */
export function calendarContentKey(calendar: Calendar): string {
  const { uid: _uid, grs: { passthrough: { WeekDays: weekDays, ...others } } = { passthrough: {} }, ...content } = calendar
  const compared = { ...content, weekDays: content.weekDays?.map(comparedDay), exceptions: content.exceptions?.map(comparedDay) }
  return canonicalText([compared, others, Object.values(Object(weekDays)).flat().map(canonicalText).filter((row) => !/"DayType":"\s*[+-]?0+\s*"/.test(row))])
}

// Spec: MG-4, IV-2
// Why: the ids of the incoming annotations a merge drops, as what they point at holds no place (RS-112 and RS-113 skip them).
/** @purity pure */
export function annotationIdsDroppedByMerge(current: ScheduleData, incoming: ScheduleData): ReadonlySet<string> {
  const mine = mergeListsOf(current)
  const theirs = mergeListsOf(incoming)
  const tally: MergeTally = { highWater: 0, dropped: [] }
  const context = { index: currentIndexOf(mine), mergedUidOf: new Map(theirs.tasks.map((task) => [task.uid, task.uid])) }
  mergedAnnotations(mine, theirs, new Set(mergedTaskGroups(mine, theirs, context.mergedUidOf).map((group) => group.id)), context, tally)
  return new Set(tally.dropped.map((one) => one.owner))
}

// Spec: OP-6
// Why: a key the defaults leave out (viewTimeZone, additionalTimeZones) is kept as read; only a missing key defaults.
/** @purity pure */
function restoredSettings(fromFile: DocumentSettings, defaults: DocumentSettings): DocumentSettings {
  return { ...defaults, ...fromFile }
}

/** @purity pure */
export function refuse(refusal: ImportRefusal): ImportOutcome {
  return { ok: false, refusal }
}

/** @purity pure */
function answersOf(request: ImportRequest): MergeChoices {
  return request.merge ?? { mapping: null }
}

// Spec: OP-3, OP-5, OP-8, MR-18, RS-121
/** @purity pure */
export function importDocument(request: ImportRequest): ImportOutcome {
  if (request.isAnotherOpenInProgress) {
    return refuse({
      reason: 'openInProgress',
      rule: 'OP-8',
      what: 'another open or import is still running',
    })
  }

  if (!request.isValidationPassed) {
    return refuse({
      reason: 'notValidated',
      rule: 'OP-5',
      what: 'the file has not passed its check yet; nothing may be applied, not even in part',
    })
  }

  const outcome = importOutcomeOf(request)
  const skippedPredecessorLinks = request.skippedPredecessorLinks
  if (!outcome.ok || request.format !== 'mspdi' || !skippedPredecessorLinks?.length) return outcome
  return { ...outcome, report: { ...outcome.report, skippedPredecessorLinks } }
}

// Spec: OP-3
/** @purity pure */
function importOutcomeOf(request: ImportRequest): ImportOutcome {
  switch (request.choice) {
    case 'replace':
      return replacedDocument(request)
    case 'merge':
      return mergedDocument(request)
    case 'baseline':
      return baselinedDocument(request)
  }
}

// Spec: OP-3, OP-4, OP-6, FR-021
/** @purity pure */
function replacedDocument(request: ImportRequest): ImportOutcome {
  if (!request.isUnsavedEditsDiscardConfirmed) {
    return refuse({
      reason: 'unsavedEditsNotConfirmed',
      rule: 'OP-4',
      what: 'the current document may not be discarded until the person has confirmed',
    })
  }

  const documentSettings =
    request.format === 'mspdi'
      ? request.defaultSettings
      : restoredSettings(request.incoming.documentSettings ?? NO_SETTINGS, request.defaultSettings)
  const document: Document = { ...request.incoming, documentSettings }

  return {
    ok: true,
    document,
    report: {
      ...emptyReport('replace', documentMergeCountOf(document)),
      undo: 'notUndoable',
      isHistoryDiscarded: true,
      isFitToScreenRequired: isFitToScreenRequired(document),
    },
  }
}

// Spec: MR-16, OP-4, OP-9
/** @purity pure */
export function hasMspdiBaseline(format: ImportFormat, incoming: Document): boolean {
  return format === 'mspdi' && (incoming.scheduleData.baselineTasks?.length ?? 0) > 0
}

// Spec: OP-4, QN-22
/** @purity pure */
export function withoutBaseline(incoming: Document): Document {
  const { baselineTasks: _left, ...scheduleData } = incoming.scheduleData
  return { ...incoming, scheduleData }
}

// Spec: OP-9, MR-16
// Why: an MSPDI overlays its Baseline 0 only; a GRS JSON or GRS HTML overlays the plan of its tasks (BGQA137 Q7).
/** @purity pure */
function overlayCandidatesOf(request: ImportRequest): readonly BaselineTask[] {
  if (request.format === 'mspdi') return request.incoming.scheduleData.baselineTasks ?? NO_ROWS
  return (request.incoming.scheduleData.tasks ?? NO_ROWS).map(baselineTaskOf)
}

// Spec: OP-9, FR-015, S-46, IMPS-1447, IMPS-1448, IMPS-1451, IMPS-1453, IMPS-1455, IMPS-1456, IMPS-1457, UN-18
/** @purity pure */
function baselinedDocument(request: ImportRequest): ImportOutcome {
  const currentTaskUids = new Set((request.current.scheduleData.tasks ?? NO_ROWS).map((task) => task.uid))
  const baselineTasks: BaselineTask[] = []
  const notDrawn: number[] = []

  for (const candidate of overlayCandidatesOf(request)) {
    if (!currentTaskUids.has(candidate.uid)) {
      notDrawn.push(candidate.uid)
      continue
    }
    baselineTasks.push(candidate)
  }

  const { baselineTasks: _held, ...rest } = request.current.scheduleData
  const scheduleData: ScheduleData = baselineTasks.length === 0 ? rest : { ...rest, baselineTasks }
  const settings = request.current.documentSettings ?? NO_SETTINGS
  const documentSettings: DocumentSettings = {
    ...settings,
    scheduleCanvasElements: { ...settings.scheduleCanvasElements, isBaselineOutlineVisible: true },
  }
  const document: Document = { ...request.current, scheduleData, documentSettings }

  return {
    ok: true,
    document,
    report: {
      ...emptyReport('baseline', documentMergeCountOf(document)),
      undo: 'oneStep',
      isFitToScreenRequired: isFitToScreenRequired(document),
      baselineTaskUidsNotDrawn: notDrawn,
    },
  }
}

export interface CurrentIndex {
  readonly taskByUid: ReadonlyMap<number, Task>
  readonly taskUidByOrigin: ReadonlyMap<string, number>
  readonly sourceProjectUids: ReadonlySet<string>
  readonly calendarUidByContent: ReadonlyMap<string, number>
  readonly resourceUidByName: ReadonlyMap<string, number>
  readonly commentBoxIds: ReadonlySet<string>
  readonly highlightBoxIds: ReadonlySet<string>
}

// Spec: AT-210, MG-1, MG-3
/** @purity pure */
function originsOf(tasks: readonly Task[]): {
  readonly taskUidByOrigin: ReadonlyMap<string, number>
  readonly sourceProjectUids: ReadonlySet<string>
} {
  const taskUidByOrigin = new Map<string, number>()
  const sourceProjectUids = new Set<string>()
  for (const task of tasks) {
    const origin = task.grs.importOrigin
    if (origin === undefined) continue
    const key = originKey(origin.sourceProjectUid, origin.sourceTaskUid)
    if (!taskUidByOrigin.has(key)) taskUidByOrigin.set(key, task.uid)
    if (origin.sourceProjectUid !== undefined) sourceProjectUids.add(origin.sourceProjectUid)
  }
  return { taskUidByOrigin, sourceProjectUids }
}

/** @purity pure */
function currentIndexOf(current: MergeLists): CurrentIndex {
  const calendarUidByContent = new Map<string, number>()
  for (const calendar of current.calendars) {
    const key = calendarContentKey(calendar)
    if (!calendarUidByContent.has(key)) calendarUidByContent.set(key, calendar.uid)
  }

  const resourceUidByName = new Map<string, number>()
  for (const resource of current.resources) {
    if (resource.name === undefined) continue
    if (!resourceUidByName.has(resource.name)) resourceUidByName.set(resource.name, resource.uid)
  }

  return {
    taskByUid: indexBy(current.tasks, (task) => task.uid),
    ...originsOf(current.tasks),
    calendarUidByContent,
    resourceUidByName,
    commentBoxIds: new Set(current.commentBoxes.map((box) => box.id)),
    highlightBoxIds: new Set(current.highlightBoxes.map((box) => box.id)),
  }
}

// Spec: MG-1, AT-1, IMPS-903
/** @purity pure */
function judgedSource(incoming: Project, index: CurrentIndex): SourceJudgment {
  const uid = heldValue(incoming.uid)
  if (uid === undefined) return 'undecidable'
  return index.sourceProjectUids.has(uid) ? 'sameMaster' : 'differentMaster'
}

export type IncomingPlan =
  | { readonly kind: 'carried'; readonly currentTaskUid: number }
  | { readonly kind: 'candidate'; readonly currentTaskUid: number }
  | { readonly kind: 'fresh'; readonly isUnidentified?: true }

const UNIDENTIFIED_TASK: IncomingPlan = { kind: 'fresh', isUnidentified: true }

type TasksBySourceUid = ReadonlyMap<number, Task>

// Spec: MG-3, AT-107, AT-108
/** @purity pure */
function earlierImportsNewestFirst(tasks: readonly Task[]): readonly TasksBySourceUid[] {
  const byCount = new Map<number, Map<number, Task>>()
  for (const task of tasks) {
    const origin = task.grs.importOrigin
    if (origin === undefined) continue
    const held = byCount.get(origin.documentMergeCountWhenLastIncluded) ?? new Map<number, Task>()
    if (!held.has(origin.sourceTaskUid)) held.set(origin.sourceTaskUid, task)
    byCount.set(origin.documentMergeCountWhenLastIncluded, held)
  }
  return [...byCount].sort(/** @purity pure */ ([a], [b]) => b - a).map(/** @purity pure */ ([, held]) => held)
}

/** @purity pure */
function isSameNumberAndName(task: Task, held: TasksBySourceUid): boolean {
  const name = heldValue(task.name)
  return name !== undefined && held.get(task.uid)?.name === name
}

// Spec: MG-3
// Why: a task just drawn has no name, so two tasks without one count as named alike; else each return of a file adds it again.
/** @purity pure */
export function isNamedAlike(one: Pick<Task, 'name'>, other: Pick<Task, 'name'>): boolean {
  return heldValue(one.name) === heldValue(other.name)
}

// Spec: MG-3, T-764
// Why: an MSPDI export writes the actual days of a started task as its Start and Finish, so an exported copy agrees by the actual days alone.
/** @purity pure */
function hasSameDays(one: Task, other: Task): boolean {
  if (isSameDay(one.start, other.start) && isSameDay(one.finish, other.finish)) return true
  if (one.actualStart === undefined || other.actualStart === undefined) return false
  return isSameDay(one.actualStart, other.actualStart) &&
    isSameDay(one.actualStop, other.actualStop) && isSameDay(one.actualFinish, other.actualFinish)
}

/** @purity pure */
function isCopyOfCurrent(tasks: readonly Task[], current: ReadonlyMap<number, Task>): boolean {
  return tasks.length === current.size && tasks.every(/** @purity pure */ (task) => {
    const other = current.get(task.uid)
    return other !== undefined && isNamedAlike(task, other) && hasSameDays(task, other)
  })
}

// Spec: MG-3
// Why: an import holding another name under a number of the file came from another file, so an equal task in it is not the one that returned.
/** @purity pure */
function isWithoutOtherName(incoming: MergeLists, held: TasksBySourceUid): boolean {
  return incoming.tasks.every(/** @purity pure */ (task) => {
    const one = held.get(task.uid)
    return one === undefined || isNamedAlike(one, task)
  })
}

/** @purity pure */
function resourceNamesByTaskUid({ assignments, resources }: MergeLists): ReadonlyMap<number, ReadonlySet<string>> {
  const nameOf = new Map(resources.map(/** @purity pure */ ({ uid, name }) => [uid, name ?? `#${uid}`]))
  const names = new Map<number, Set<string>>()
  for (const { taskUid, resourceUid } of assignments) {
    if (taskUid === undefined || resourceUid === undefined) continue
    names.set(taskUid, (names.get(taskUid) ?? new Set()).add(nameOf.get(resourceUid) ?? `#${resourceUid}`))
  }
  return names
}

// Spec: MG-3, MG-8
// Why: an MSPDI merge keeps the look, the task group and the AI usage note of the task it overwrites, so they are no difference there.
/** @purity pure */
function overwrittenContentOf(
  task: Task, format: ImportFormat, names: ReadonlySet<string> | undefined, uidInFileOf: (uid: number) => number | undefined,
): string {
  const { uid: _uid, name, parentTaskUid, predecessorLinks, grs, ...columns } = task
  const { importOrigin: _origin, style, taskGroupId, aiUsageNote, ...others } = grs
  const links = (predecessorLinks ?? NO_ROWS).map(/** @purity pure */ (link) => canonicalText({ ...link, predecessorUid: uidInFileOf(link.predecessorUid) }))
  const parent = parentTaskUid === undefined ? null : uidInFileOf(parentTaskUid)
  const look = format === 'grsJson' ? [style, taskGroupId, aiUsageNote] : NO_ROWS
  return canonicalText([columns, heldValue(name), others, look, parent, links.sort(), [...names ?? NO_ROWS].sort()])
}

type ContentComparison = (task: Task, held: Task, fileUidOfHeld: ReadonlyMap<number, number>) => boolean

// Spec: MG-3
// Trap: the baseline of the file is no part of the content; QN-22 is answered after the candidates are shown, and a No takes it out of the file.
/** @purity pure */
function contentComparisonOf(incoming: MergeLists, current: MergeLists, format: ImportFormat): ContentComparison {
  const [namesInFile, namesHeld] = [resourceNamesByTaskUid(incoming), resourceNamesByTaskUid(current)]
  return /** @purity pure */ (task, held, fileUidOfHeld) =>
    isNamedAlike(task, held) && hasSameDays(task, held) &&
    overwrittenContentOf(task, format, namesInFile.get(task.uid), (uid) => uid) ===
      overwrittenContentOf(held, format, namesHeld.get(held.uid), (uid) => fileUidOfHeld.get(uid))
}

interface TaskSetMatch {
  readonly tasks: TasksBySourceUid
  readonly fileUidOfHeld: ReadonlyMap<number, number>
  readonly named: readonly Task[]
  readonly sameDaysCount: number
  readonly sameContentCount: number
}

/** @purity pure */
function matchOf(incoming: MergeLists, tasks: TasksBySourceUid): TaskSetMatch {
  const named = incoming.tasks.filter(/** @purity pure */ (task) => isSameNumberAndName(task, tasks))
  const fileUidOfHeld = new Map(incoming.tasks.flatMap(/** @purity pure */ ({ uid }) => {
    const held = tasks.get(uid)
    return held === undefined ? [] : [[held.uid, uid] as const]
  }))
  const sameDays = named.filter(/** @purity pure */ (task) => hasSameDays(task, tasks.get(task.uid) as Task))
  return { tasks, fileUidOfHeld, named, sameDaysCount: sameDays.length, sameContentCount: 0 }
}

// Spec: MG-3
// Why: the content is the slow part to compare, and where one set alone shares days with the file, its days decide already.
/** @purity pure */
function matchesOf(incoming: MergeLists, taskSets: readonly TasksBySourceUid[], hasSameContent: ContentComparison): readonly TaskSetMatch[] {
  const matches = taskSets.map((tasks) => matchOf(incoming, tasks)).filter((one) => one.named.length > 0)
  if (matches.filter((one) => one.sameDaysCount > 0).length < 2) return matches
  return matches.map(/** @purity pure */ (one) => ({
    ...one, sameContentCount: one.named.filter(/** @purity pure */ (task) => hasSameContent(task, one.tasks.get(task.uid) as Task, one.fileUidOfHeld)).length,
  }))
}

/** @purity pure */
function isRenumbered(task: Task): boolean {
  return task.grs.importOrigin !== undefined && task.grs.importOrigin.sourceTaskUid !== task.uid
}

// Spec: MG-3
// Why: only a file exported from this document can carry the number a merge gave a task; the days rule out a new task that took the same number.
/** @purity pure */
function isExportOfCurrent(tasks: readonly Task[], current: TasksBySourceUid): boolean {
  return tasks.some(/** @purity pure */ (task) => {
    const held = current.get(task.uid)
    return held !== undefined && isRenumbered(held) && isSameNumberAndName(task, current) && hasSameDays(task, held)
  })
}

// Spec: MG-3
// Why: an import overwritten in place is held both under its round and under the present numbers, and the same tasks are no rival of themselves.
/** @purity pure */
function isHeldWithin(one: TaskSetMatch, other: TaskSetMatch): boolean {
  return one.named.every(/** @purity pure */ ({ uid }) => one.tasks.get(uid)?.uid === other.tasks.get(uid)?.uid)
}

/** @purity pure */
function isCloser(one: TaskSetMatch, other: TaskSetMatch): boolean {
  return one.named.length >= other.named.length && one.sameDaysCount >= other.sameDaysCount &&
    one.sameDaysCount + one.sameContentCount > other.sameDaysCount + other.sameContentCount
}

/** @purity pure */
function isNoFarther(one: TaskSetMatch, other: TaskSetMatch): boolean {
  return one.named.length >= other.named.length && one.sameDaysCount >= other.sameDaysCount && one.sameContentCount >= other.sameContentCount
}

// Spec: MG-3
// Why: the only set left agrees by name alone, and the tasks it was once kept apart from are gone or renamed: the file may be theirs.
/** @purity pure */
function isLeftByDeletedOrRenamed(match: TaskSetMatch, index: CurrentIndex, taskSets: readonly TasksBySourceUid[]): boolean {
  return match.sameDaysCount === 0 && match.named.every(/** @purity pure */ (task) => {
    if (!index.taskByUid.has(task.uid)) return true
    return taskSets.some(/** @purity pure */ (one) => {
      const held = one.get(task.uid)
      return held !== undefined && !isNamedAlike(task, held) && hasSameDays(task, held)
    })
  })
}

// Spec: MG-3
// Why: with nothing to tell two sets apart, overwriting the one equal to the file in all a merge overwrites changes nothing, and adding the file would copy it again.
/** @purity pure */
function equalImportOf(incoming: MergeLists, matches: readonly TaskSetMatch[], imports: readonly TasksBySourceUid[], hasSameContent: ContentComparison): TaskSetMatch | undefined {
  return matches.find(/** @purity pure */ (one) => imports.includes(one.tasks) &&
    matches.every(/** @purity pure */ (other) => isNoFarther(one, other)) &&
    incoming.tasks.every(/** @purity pure */ (task) => {
      const held = one.tasks.get(task.uid)
      return held === undefined || hasSameContent(task, held, one.fileUidOfHeld)
    }))
}

/** @purity pure */
function candidatePlan(held: Task): IncomingPlan {
  return { kind: 'candidate', currentTaskUid: held.uid }
}

// Spec: MG-3, IMPS-903
// Why: a task of another import that shares the number alone is unrelated, and "same" would overwrite it.
/** @purity pure */
function planByCurrentUid(task: Task, index: CurrentIndex, imports: readonly TasksBySourceUid[], isExported: boolean): IncomingPlan {
  const held = index.taskByUid.get(task.uid)
  if (held === undefined) return imports.some((one) => isSameNumberAndName(task, one)) ? UNIDENTIFIED_TASK : { kind: 'fresh' }
  if (held.grs.importOrigin === undefined) return candidatePlan(held)
  return isNamedAlike(task, held) && (isExported || !isRenumbered(held)) ? candidatePlan(held) : UNIDENTIFIED_TASK
}

// Spec: MG-3
// Why: two tasks without a name may sit on one number, and neither the names nor the days of the others tell which of them the file means.
/** @purity pure */
function planInImport(
  task: Task, closest: TaskSetMatch, index: CurrentIndex, mayHoldReturned: readonly TasksBySourceUid[], hasSameContent: ContentComparison,
): IncomingPlan {
  const held = closest.tasks.get(task.uid)
  if (held !== undefined) {
    const own = index.taskByUid.get(task.uid)
    const isContested = own !== undefined && own.uid !== held.uid && heldValue(task.name) === undefined && isNamedAlike(task, own)
    return isContested && !hasSameContent(task, held, closest.fileUidOfHeld) ? UNIDENTIFIED_TASK : candidatePlan(held)
  }
  const returned = mayHoldReturned.filter((one) => isSameNumberAndName(task, one)).map((one) => one.get(task.uid) as Task)
  const unchanged = returned.find(/** @purity pure */ (one) => hasSameContent(task, one, closest.fileUidOfHeld))
  if (unchanged !== undefined) return candidatePlan(unchanged)
  return returned.length > 0 ? UNIDENTIFIED_TASK : { kind: 'fresh' }
}

// Spec: MG-3, IMPS-903
// Why: a file without a Project UID is matched to the set of tasks it agrees with best; where no set is plainly best,
// its tasks are added, because an added row is easier to put right than an overwritten one.
/** @purity pure */
function plansByClosestTaskSet(
  incoming: MergeLists, current: MergeLists, index: CurrentIndex, imports: readonly TasksBySourceUid[], format: ImportFormat,
): Map<number, IncomingPlan> {
  const isCopy = isCopyOfCurrent(incoming.tasks, index.taskByUid)
  const isExported = isCopy || isExportOfCurrent(incoming.tasks, index.taskByUid)
  const byNumber = new Map([...index.taskByUid].filter(/** @purity pure */ ([, task]) => isExported || !isRenumbered(task)))
  const hasSameContent = contentComparisonOf(incoming, current, format)
  const matches = matchesOf(incoming, [...imports, byNumber], hasSameContent)
  const closest = matches.find(/** @purity pure */ (one) =>
    matches.every(/** @purity pure */ (other) => isHeldWithin(other, one) || isCloser(one, other)) && !isLeftByDeletedOrRenamed(one, index, [byNumber, ...imports]))
    ?? equalImportOf(incoming, matches, imports, hasSameContent)
  if (isCopy || matches.length === 0 || closest?.tasks === byNumber) {
    return new Map(incoming.tasks.map((task) => [task.uid, planByCurrentUid(task, index, imports, isExported)]))
  }
  if (closest === undefined) return new Map(incoming.tasks.map((task) => [task.uid, UNIDENTIFIED_TASK]))
  const mayHoldReturned = imports.filter((one) => one !== closest.tasks && isWithoutOtherName(incoming, one))
  return new Map(incoming.tasks.map((task) => [task.uid, planInImport(task, closest, index, mayHoldReturned, hasSameContent)]))
}

// Spec: MG-3, FR-022, MG-2, IMPS-902, IMPS-903
// Trap: match origins only for the same master, or a different master becomes a silent identity.
// Why: in the same master an own task sharing the number alone is unrelated, and "same" would overwrite it.
/** @purity pure */
function plannedIncomingTasks(
  incoming: MergeLists,
  index: CurrentIndex,
  source: SourceJudgment,
  current: MergeLists,
  format: ImportFormat,
): Map<number, IncomingPlan> {
  const imports = source === 'undecidable' ? earlierImportsNewestFirst(current.tasks) : []
  if (imports.length > 0) return plansByClosestTaskSet(incoming, current, index, imports, format)
  const plans = new Map<number, IncomingPlan>()
  for (const task of incoming.tasks) {
    if (source === 'sameMaster') {
      const carried = index.taskUidByOrigin.get(originKey(incoming.project.uid, task.uid))
      if (carried !== undefined && index.taskByUid.has(carried)) {
        plans.set(task.uid, { kind: 'carried', currentTaskUid: carried })
        continue
      }
    }
    const held = index.taskByUid.get(task.uid)
    if (held !== undefined && (source !== 'sameMaster' || isNamedAlike(held, task))) {
      plans.set(task.uid, { kind: 'candidate', currentTaskUid: task.uid })
      continue
    }
    plans.set(task.uid, { kind: 'fresh' })
  }
  return plans
}

type ChosenMapping = Exclude<MergeMapping, { readonly kind: 'cancelImport' }>

// Spec: MG-2, MM-3
/** @purity pure */
function resolvedMapping(
  mapping: ChosenMapping,
  candidates: readonly MergeCandidate[],
): {
  readonly decided: ReadonlyMap<number, TaskMapping>
  readonly undecided: readonly MergeCandidate[]
} {
  const decided = new Map<number, TaskMapping>()
  const undecided: MergeCandidate[] = []

  if (mapping.kind !== 'eachCandidate') {
    const one: TaskMapping = mapping.kind === 'allSame' ? 'same' : 'different'
    for (const candidate of candidates) decided.set(candidate.incomingTaskUid, one)
    return { decided, undecided }
  }

  const answers = indexBy(mapping.decisions, (decision) => decision.incomingTaskUid)
  for (const candidate of candidates) {
    const answer = answers.get(candidate.incomingTaskUid)?.mapping ?? mapping.rest
    if (answer === null) {
      undecided.push(candidate)
      continue
    }
    decided.set(candidate.incomingTaskUid, answer)
  }
  return { decided, undecided }
}

const START_DATE_KEY: keyof Project = 'startDate'

// Spec: MG-4, IMPS-2010
// Why: an empty text holds no value, as clearing the field on the profile surface removes the column.
/** @purity pure */
export function heldValue<T>(value: T | undefined): T | undefined {
  return value === '' ? undefined : value
}

const DAY_LENGTH = 'YYYY-MM-DD'.length

// Spec: MG-4, T-224, MG-15, IMPS-2010
// Why: PF-1 to PF-6 compare as written; PF-8 by its day as each document wrote it, so the hours MG-15 moves never differ.
/** @purity pure */
function keptProfileRowsOf(current: Project, incoming: Project, incomingStartDateAsWritten: string | undefined): readonly string[] {
  const rows: string[] = []
  for (const column of PROFILE_COLUMNS) {
    if (!column.isTold) continue
    const mine = heldValue(current[column.key])
    const theirs = heldValue(column.key === START_DATE_KEY ? (incomingStartDateAsWritten ?? incoming.startDate) : incoming[column.key])
    if (mine === undefined || theirs === undefined) continue
    const isDiffering =
      column.key === START_DATE_KEY
        ? String(mine).slice(0, DAY_LENGTH) !== String(theirs).slice(0, DAY_LENGTH)
        : canonicalText(mine) !== canonicalText(theirs)
    if (isDiffering) rows.push(column.row)
  }
  return rows
}

// Spec: T-032, MG-5, IV-1
/** @purity pure */
export function uidKeptUnlessHeld(uid: number, held: ReadonlySet<number>, highWater: number): number {
  return held.has(uid) ? highWater + 1 : uid
}

/** @purity pure */
function canceledImport(answers: MergeChoices): ImportOutcome | null {
  if (answers.mapping !== null && answers.mapping.kind === 'cancelImport') {
    return refuse({ reason: 'importCanceled', rule: 'MG-6', what: 'the person stopped the import when asked how to match the tasks' })
  }
  return null
}

// Spec: MG-3
/** @purity pure */
function originMatchesByCurrentTask(
  incoming: MergeLists,
  plans: ReadonlyMap<number, IncomingPlan>,
): ReadonlyMap<number, OriginMatch> {
  const matches = new Map<number, OriginMatch>()
  for (const task of incoming.tasks) {
    const plan = plans.get(task.uid)
    if (plan?.kind !== 'carried') continue
    matches.set(plan.currentTaskUid, { incomingTaskUid: task.uid, incomingTaskName: task.name ?? null })
  }
  return matches
}

// Spec: MG-2, MG-3, FR-022
/** @purity pure */
function mergeCandidatesOf(
  incoming: MergeLists,
  plans: ReadonlyMap<number, IncomingPlan>,
  index: CurrentIndex,
): readonly MergeCandidate[] {
  const originMatches = originMatchesByCurrentTask(incoming, plans)
  const candidates: MergeCandidate[] = []
  for (const task of incoming.tasks) {
    const plan = plans.get(task.uid)
    if (plan === undefined || plan.kind !== 'candidate') continue
    const alsoMatchedByOrigin = originMatches.get(plan.currentTaskUid)
    candidates.push({
      incomingTaskUid: task.uid,
      incomingTaskName: task.name ?? null,
      currentTaskUid: plan.currentTaskUid,
      currentTaskName: index.taskByUid.get(plan.currentTaskUid)?.name ?? null,
      ...(alsoMatchedByOrigin === undefined ? {} : { alsoMatchedByOrigin }),
    })
  }
  return candidates
}

// Spec: T-032, MG-6
/** @purity pure */
export function mergeListsBothOf(request: ImportRequest): { readonly current: MergeLists; readonly incoming: MergeLists } {
  return { current: mergeListsOf(request.current.scheduleData), incoming: mergeListsOf(request.incoming.scheduleData) }
}

type AnswersOrRefusal<T> = { readonly refused: ImportOutcome } | ({ readonly refused: null } & T)

// Spec: FR-022, MG-2, MM-3
/** @purity pure */
function mappingAnswersOrRefusalOf(
  mapping: MergeMapping | null,
  candidates: readonly MergeCandidate[],
): AnswersOrRefusal<{ readonly decided: ReadonlyMap<number, TaskMapping> }> {
  if (candidates.length > 0 && mapping === null) {
    return {
      refused: refuse({
        reason: 'mappingNotChosen',
        rule: 'FR-022',
        what: 'how to match these tasks has to be answered before they can be merged',
        candidates,
      }),
    }
  }
  const resolution =
    mapping === null || mapping.kind === 'cancelImport'
      ? { decided: new Map<number, TaskMapping>(), undecided: [] as readonly MergeCandidate[] }
      : resolvedMapping(mapping, candidates)
  if (resolution.undecided.length > 0) {
    return {
      refused: refuse({
        reason: 'candidateNotDecided',
        rule: 'MM-3',
        what: 'one by one was chosen and these candidates have neither their own answer nor the answer for the rest',
        candidates: resolution.undecided,
      }),
    }
  }
  return { refused: null, decided: resolution.decided }
}

/** @purity pure */
function mergedDocument(request: ImportRequest): ImportOutcome {
  const { current, incoming } = mergeListsBothOf(request)
  const answers = answersOf(request)

  const canceled = canceledImport(answers)
  if (canceled !== null) return canceled

  const index = currentIndexOf(current)
  const source = judgedSource(incoming.project, index)
  const plans = plannedIncomingTasks(incoming, index, source, current, request.format)
  const candidates = mergeCandidatesOf(incoming, plans, index)

  const mapping = mappingAnswersOrRefusalOf(answers.mapping, candidates)
  if (mapping.refused !== null) return mapping.refused

  return builtMerge({
    request,
    index,
    answers,
    source,
    plans,
    candidates,
    decided: mapping.decided,
    keptProfileRows: keptProfileRowsOf(current.project, incoming.project, request.incomingStartDateAsWritten),
  })
}
