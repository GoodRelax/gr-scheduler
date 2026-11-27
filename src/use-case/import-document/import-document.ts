// File: ImportDocument: Opens a file into the document or merges one in; a person's answers arrive as arguments.
// @unit      UF-19   (docs/spec/05-07-design.md, table T-075)
// @component ImportDocument, layer UseCase (table T-062)
// @purity    pure
// @publishes table T-064 row PI-10

import type { Document } from '../../entity/document-model/document/document'
import type { DocumentSettings } from '../../entity/document-model/document-settings/document-settings'
import type {
  Assignment,
  BaselineTask,
  Calendar,
  CommentBox,
  HighlightBox,
  ImportOrigin,
  LeaderTarget,
  PredecessorLink,
  Project,
  Resource,
  ScheduleData,
  Task,
  TaskGroup,
  TaskStyle,
} from '../../entity/document-model/schedule/schedule'
import { blankTaskStyle, withPredecessorLinks } from '../../entity/document-model/schedule/schedule'

export type ImportFormat = 'grsJson' | 'mspdi'

export type OpenChoice = 'replace' | 'merge' | 'baseline'

export type ConflictChoice = 'overwrite' | 'keepExisting' | 'cancelImport'

export type TaskMapping = 'same' | 'different'

export interface TaskMappingDecision {
  readonly incomingTaskUid: number
  readonly mapping: TaskMapping
}

// Spec: T-032a, MM-3, MG-9
export type MergeMapping =
  | { readonly kind: 'allSame' }
  | { readonly kind: 'allDifferent' }
  | {
      readonly kind: 'eachCandidate'
      readonly decisions: readonly TaskMappingDecision[]
      readonly rest: TaskMapping | null
    }
  | { readonly kind: 'cancelImport' }

// Spec: FR-022, MG-4, MG-12
export interface MergeChoices {
  readonly mapping: MergeMapping | null
  readonly profileConflict: ConflictChoice | null
  readonly settingsConflict: ConflictChoice | null
}

// Spec: T-024a, OP-4, OP-5, OP-8
export interface ImportRequest {
  readonly current: Document
  readonly incoming: Document
  readonly format: ImportFormat
  readonly choice: OpenChoice
  readonly validationPassed: boolean
  readonly anotherOpenInProgress: boolean
  readonly unsavedEditsDiscardConfirmed: boolean
  readonly merge: MergeChoices | null
  readonly defaultSettings: DocumentSettings
  readonly importSessionId: string
}

// Spec: FR-022, MG-10
export interface MergeCandidate {
  readonly incomingTaskUid: number
  readonly incomingTaskName: string | null
  readonly currentTaskUid: number
  readonly currentTaskName: string | null
}

export type SourceJudgment = 'sameMaster' | 'differentMaster' | 'undecidable' | 'notJudged'

// Spec: T-024a, T-032
export type ImportRefusal =
  | { readonly reason: 'openInProgress'; readonly rule: 'OP-8'; readonly what: string }
  | { readonly reason: 'notValidated'; readonly rule: 'OP-5'; readonly what: string }
  | { readonly reason: 'unsavedEditsNotConfirmed'; readonly rule: 'OP-4'; readonly what: string }
  | { readonly reason: 'importCanceled'; readonly rule: 'MG-6'; readonly what: string }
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
  | {
      readonly reason: 'profileConflictNotChosen'
      readonly rule: 'MG-4'
      readonly what: string
      readonly rows: readonly string[]
    }
  | {
      readonly reason: 'settingsConflictNotChosen'
      readonly rule: 'MG-12'
      readonly what: string
      readonly keys: readonly string[]
    }

export type UndoDisposition = 'oneStep' | 'notUndoable'

export interface AddedAsDifferent {
  readonly incomingTaskUid: number
  readonly taskUid: number
}

// Spec: T-050, IV-2
export interface DroppedReference {
  readonly what:
    | 'dependency'
    | 'assignment'
    | 'commentBox'
    | 'highlightBox'
    | 'parentTask'
    | 'calendar'
  readonly owner: string
  readonly missing: string
}

// Spec: OP-10, MG-7, MG-11, FR-015
export interface ImportReport {
  readonly choice: OpenChoice
  readonly undo: UndoDisposition
  readonly discardsHistory: boolean
  readonly fitToScreenRequired: boolean
  readonly source: SourceJudgment
  readonly importSequence: number
  readonly candidates: readonly MergeCandidate[]
  readonly overwrittenTaskUids: readonly number[]
  readonly addedTaskUids: readonly number[]
  readonly addedAsDifferent: readonly AddedAsDifferent[]
  readonly taskUidsOnlyInCurrent: readonly number[]
  readonly taskUidsMissingSinceLastImport: readonly number[]
  readonly taskUidsWithoutTaskGroup: readonly number[]
  readonly baselineTaskUidsNotDrawn: readonly number[]
  readonly droppedReferences: readonly DroppedReference[]
}

export type ImportOutcome =
  | { readonly ok: false; readonly refusal: ImportRefusal }
  | { readonly ok: true; readonly document: Document; readonly report: ImportReport }

// Spec: T-224, MG-4
const PROFILE_COLUMNS: readonly { readonly row: string; readonly key: keyof Project }[] = [
  { row: 'PF-1', key: 'name' },
  { row: 'PF-2', key: 'subject' },
  { row: 'PF-3', key: 'category' },
  { row: 'PF-4', key: 'company' },
  { row: 'PF-5', key: 'manager' },
  { row: 'PF-6', key: 'author' },
  { row: 'PF-7', key: 'revision' },
  { row: 'PF-8', key: 'startDate' },
  // Why: PF-9 is asked about too; narrowing to editable rows would be this file deciding.
  { row: 'PF-9', key: 'creationDate' },
]

const NO_ROWS: readonly never[] = []

const NO_PROJECT: Project = {}

const NO_SETTINGS: DocumentSettings = {}

// Spec: T-056, JDG-3309
// Why: every list of ScheduleData is optional (no empty list is stored); the merge reads them as lists.
interface MergeLists {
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

// Spec: AT-21
// Why: the import counter sits on scheduleData in beta (mspdiImportCount); absent reads as none yet.
/** @purity pure */
function importSequenceOf(document: Document): number {
  return document.scheduleData.mspdiImportCount ?? 0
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
function indexBy<T, K>(rows: readonly T[], keyOf: (row: T) => K): Map<K, T> {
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
function assignmentKey(taskUid: number | undefined, resourceUid: number | undefined): string {
  return `${taskUid ?? ''} ${resourceUid ?? ''}`
}

// Spec: MG-5
// Why: the pass-through is compared too, because FR-021's round trip makes it content.
/** @purity pure */
function calendarContentKey(calendar: Calendar): string {
  const { uid: _uid, ...content } = calendar
  return canonicalText(content)
}

// Spec: OP-6
/** @purity pure */
function restoredSettings(fromFile: DocumentSettings, defaults: DocumentSettings): DocumentSettings {
  const read = fromFile as unknown as Readonly<Record<string, unknown>>
  const restored = Object.entries(defaults).map(([key, fallback]): [string, unknown] =>
    [key, Object.hasOwn(read, key) ? read[key] : fallback])
  return Object.fromEntries(restored) as unknown as DocumentSettings
}

// Spec: OP-10, S-79
// Trap: an automatic scroll place means no place chosen yet; OP-6's defaulting must not fill it.
/** @purity pure */
function fitToScreenRequired(document: Document): boolean {
  const place = document.documentSettings?.scrollPosition
  if (place === undefined || place.type === 'automatic') return true
  return !(document.scheduleData.taskGroups ?? NO_ROWS).some((group) => group.id === place.topEdgeTaskGroupId)
}

/** @purity pure */
function refuse(refusal: ImportRefusal): ImportOutcome {
  return { ok: false, refusal }
}

/** @purity pure */
function emptyReport(choice: OpenChoice, importSequence: number): ImportReport {
  return {
    choice,
    undo: 'oneStep',
    discardsHistory: false,
    fitToScreenRequired: false,
    source: 'notJudged',
    importSequence,
    candidates: [],
    overwrittenTaskUids: [],
    addedTaskUids: [],
    addedAsDifferent: [],
    taskUidsOnlyInCurrent: [],
    taskUidsMissingSinceLastImport: [],
    taskUidsWithoutTaskGroup: [],
    baselineTaskUidsNotDrawn: [],
    droppedReferences: [],
  }
}

/** @purity pure */
function answersOf(request: ImportRequest): MergeChoices {
  return request.merge ?? { mapping: null, profileConflict: null, settingsConflict: null }
}

// Spec: T-024a, OP-3, OP-5, OP-8
/** @purity pure */
export function importDocument(request: ImportRequest): ImportOutcome {
  if (request.anotherOpenInProgress) {
    return refuse({
      reason: 'openInProgress',
      rule: 'OP-8',
      what: 'another open or import is still running',
    })
  }

  if (!request.validationPassed) {
    return refuse({
      reason: 'notValidated',
      rule: 'OP-5',
      what: "FR-023's validation has not passed; nothing may be applied, not even in part",
    })
  }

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
  if (!request.unsavedEditsDiscardConfirmed) {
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
      ...emptyReport('replace', importSequenceOf(document)),
      undo: 'notUndoable',
      discardsHistory: true,
      fitToScreenRequired: fitToScreenRequired(document),
    },
  }
}

// Spec: AT-134, AT-135, AT-136, AT-137, AT-138
/** @purity pure */
function baselineTaskOf(task: Task): BaselineTask {
  return {
    uid: task.uid,
    ...(task.name === undefined ? {} : { name: task.name }),
    start: task.start,
    finish: task.finish,
    ...(task.milestone === undefined ? {} : { milestone: task.milestone }),
  }
}

// Spec: OP-9, FR-015, S-46
/** @purity pure */
function baselinedDocument(request: ImportRequest): ImportOutcome {
  const currentTaskUids = new Set((request.current.scheduleData.tasks ?? NO_ROWS).map((task) => task.uid))
  const baselineTasks: BaselineTask[] = []
  const notDrawn: number[] = []

  for (const task of request.incoming.scheduleData.tasks ?? NO_ROWS) {
    if (!currentTaskUids.has(task.uid)) {
      notDrawn.push(task.uid)
      continue
    }
    baselineTasks.push(baselineTaskOf(task))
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
      ...emptyReport('baseline', importSequenceOf(document)),
      undo: 'oneStep',
      fitToScreenRequired: fitToScreenRequired(document),
      baselineTaskUidsNotDrawn: notDrawn,
    },
  }
}

interface CurrentIndex {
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

// Spec: MG-1, AT-1
/** @purity pure */
function judgedSource(incoming: Project, index: CurrentIndex): SourceJudgment {
  if (incoming.uid === undefined) return 'undecidable'
  return index.sourceProjectUids.has(incoming.uid) ? 'sameMaster' : 'differentMaster'
}

type IncomingPlan =
  | { readonly kind: 'carried'; readonly currentTaskUid: number }
  | { readonly kind: 'candidate'; readonly currentTaskUid: number }
  | { readonly kind: 'fresh' }

// Spec: MG-3, FR-022
// Trap: match origins only for the same master, or a different master becomes a silent identity.
/** @purity pure */
function plannedIncomingTasks(
  incoming: MergeLists,
  index: CurrentIndex,
  source: SourceJudgment,
): Map<number, IncomingPlan> {
  const plans = new Map<number, IncomingPlan>()
  for (const task of incoming.tasks) {
    if (source === 'sameMaster') {
      const carried = index.taskUidByOrigin.get(originKey(incoming.project.uid, task.uid))
      if (carried !== undefined && index.taskByUid.has(carried)) {
        plans.set(task.uid, { kind: 'carried', currentTaskUid: carried })
        continue
      }
    }
    if (index.taskByUid.has(task.uid)) {
      plans.set(task.uid, { kind: 'candidate', currentTaskUid: task.uid })
      continue
    }
    plans.set(task.uid, { kind: 'fresh' })
  }
  return plans
}

type ChosenMapping = Exclude<MergeMapping, { readonly kind: 'cancelImport' }>

// Spec: T-032a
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

// Spec: MG-4, T-224
/** @purity pure */
function conflictingProfileRows(current: Project, incoming: Project): readonly string[] {
  const rows: string[] = []
  for (const column of PROFILE_COLUMNS) {
    const mine = current[column.key]
    const theirs = incoming[column.key]
    if (mine === undefined || theirs === undefined) continue
    if (canonicalText(mine) !== canonicalText(theirs)) rows.push(column.row)
  }
  return rows
}

// Spec: MG-12, OP-6
/** @purity pure */
function conflictingSettingsKeys(
  current: DocumentSettings,
  incoming: DocumentSettings,
): readonly string[] {
  const mine = current as unknown as Record<string, unknown>
  const theirs = incoming as unknown as Record<string, unknown>
  const differing: string[] = []
  for (const key of new Set([...Object.keys(mine), ...Object.keys(theirs)])) {
    if (!(key in mine) || !(key in theirs)) continue
    if (canonicalText(mine[key]) !== canonicalText(theirs[key])) differing.push(key)
  }
  return differing.sort()
}

// Spec: T-032, MG-5, IV-1
/** @purity pure */
function uidKeptUnlessHeld(uid: number, held: ReadonlySet<number>, highWater: number): number {
  return held.has(uid) ? highWater + 1 : uid
}

// Spec: IV-1, AT-20
// Why: every row is scanned; an imported highestIssuedUid may be lower than its rows.
/** @purity pure */
function highWaterOf(current: ScheduleData, incoming: ScheduleData): number {
  let top = Math.max(current.highestIssuedUid ?? 0, incoming.highestIssuedUid ?? 0)
  for (const lists of [mergeListsOf(current), mergeListsOf(incoming)]) {
    for (const task of lists.tasks) top = Math.max(top, task.uid)
    for (const resource of lists.resources) top = Math.max(top, resource.uid)
    for (const assignment of lists.assignments) top = Math.max(top, assignment.uid)
    for (const calendar of lists.calendars) top = Math.max(top, calendar.uid)
  }
  return top
}

/** @purity pure */
function canceledImport(answers: MergeChoices): ImportOutcome | null {
  if (answers.mapping !== null && answers.mapping.kind === 'cancelImport') {
    return refuse({ reason: 'importCanceled', rule: 'MG-6', what: 'MM-4: the person stopped the import' })
  }
  if (answers.profileConflict === 'cancelImport' || answers.settingsConflict === 'cancelImport') {
    return refuse({ reason: 'importCanceled', rule: 'MG-6', what: 'MG-4: the person stopped the import' })
  }
  return null
}

/** @purity pure */
function mergeCandidatesOf(
  incoming: MergeLists,
  plans: ReadonlyMap<number, IncomingPlan>,
  index: CurrentIndex,
): readonly MergeCandidate[] {
  const candidates: MergeCandidate[] = []
  for (const task of incoming.tasks) {
    const plan = plans.get(task.uid)
    if (plan === undefined || plan.kind !== 'candidate') continue
    candidates.push({
      incomingTaskUid: task.uid,
      incomingTaskName: task.name ?? null,
      currentTaskUid: plan.currentTaskUid,
      currentTaskName: index.taskByUid.get(plan.currentTaskUid)?.name ?? null,
    })
  }
  return candidates
}

// Spec: T-032, MG-6
/** @purity pure */
function mergedDocument(request: ImportRequest): ImportOutcome {
  const current = mergeListsOf(request.current.scheduleData)
  const incoming = mergeListsOf(request.incoming.scheduleData)
  const answers = answersOf(request)
  const mapping = answers.mapping

  const canceled = canceledImport(answers)
  if (canceled !== null) return canceled

  const index = currentIndexOf(current)
  const source = judgedSource(incoming.project, index)
  const plans = plannedIncomingTasks(incoming, index, source)
  const candidates = mergeCandidatesOf(incoming, plans, index)

  if (candidates.length > 0 && mapping === null) {
    return refuse({
      reason: 'mappingNotChosen',
      rule: 'FR-022',
      what: 'table T-032a has to be answered before these tasks can be merged',
      candidates,
    })
  }

  const resolution =
    mapping === null || mapping.kind === 'cancelImport'
      ? { decided: new Map<number, TaskMapping>(), undecided: [] as readonly MergeCandidate[] }
      : resolvedMapping(mapping, candidates)
  if (resolution.undecided.length > 0) {
    return refuse({
      reason: 'candidateNotDecided',
      rule: 'MM-3',
      what: 'MM-3 was chosen and these candidates have neither an answer nor the rest answer',
      candidates: resolution.undecided,
    })
  }

  const profileRows = conflictingProfileRows(current.project, incoming.project)
  if (profileRows.length > 0 && answers.profileConflict === null) {
    return refuse({
      reason: 'profileConflictNotChosen',
      rule: 'MG-4',
      what: 'the project profile conflicts and MG-4 has not been answered',
      rows: profileRows,
    })
  }

  const settingsKeys =
    request.format === 'grsJson'
      ? conflictingSettingsKeys(request.current.documentSettings ?? NO_SETTINGS, request.incoming.documentSettings ?? NO_SETTINGS)
      : []
  if (settingsKeys.length > 0 && answers.settingsConflict === null) {
    return refuse({
      reason: 'settingsConflictNotChosen',
      rule: 'MG-12',
      what: 'documentSettings conflicts; MG-12 is answered for the whole group at once',
      keys: settingsKeys,
    })
  }

  return builtMerge({
    request,
    index,
    answers,
    source,
    plans,
    candidates,
    decided: resolution.decided,
    profileRows,
    settingsConflicted: settingsKeys.length > 0,
  })
}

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
  readonly profileRows: readonly string[]
  readonly settingsConflicted: boolean
}

// Why: one high-water mark moves through every step of a merge, so each step hands it on.
interface MergeTally {
  highWater: number
  readonly dropped: DroppedReference[]
}

// Spec: T-032, MG-5, FR-021
// Why: keep an incoming uid unless taken; re-issuing it would lose FR-021's round trip.
/** @purity pure */
function mergedCalendars(
  current: MergeLists,
  incoming: MergeLists,
  index: CurrentIndex,
  tally: MergeTally,
): { readonly calendars: readonly Calendar[]; readonly calendarUidOf: ReadonlyMap<number, number> } {
  const calendars: Calendar[] = [...current.calendars]
  const heldCalendarUids = new Set(current.calendars.map((one) => one.uid))
  const calendarUidOf = new Map<number, number>()
  for (const calendar of incoming.calendars) {
    const held = index.calendarUidByContent.get(calendarContentKey(calendar))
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

// Spec: T-032, MG-5
/** @purity pure */
function mergedResources(
  current: MergeLists,
  incoming: MergeLists,
  index: CurrentIndex,
  calendarUidOf: ReadonlyMap<number, number>,
  tally: MergeTally,
): { readonly resources: readonly Resource[]; readonly resourceUidOf: ReadonlyMap<number, number> } {
  const resources: Resource[] = [...current.resources]
  const heldResourceUids = new Set(current.resources.map((one) => one.uid))
  const resourceUidOf = new Map<number, number>()
  for (const resource of incoming.resources) {
    const held = resource.name === undefined ? undefined : index.resourceUidByName.get(resource.name)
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

// Spec: T-032, MG-2, MG-3
// Why: resolved before writing, since a dependency or parent task may point at a later task.
// STOP: spec does not decide two incoming tasks landing on one current task. Looked in T-032, MG-2, MG-3 (PND-487)
/** @purity pure */
function mergedTaskUids(input: MergeInput, incoming: MergeLists, tally: MergeTally): TaskUidMapping {
  const mergedUidOf = new Map<number, number>()
  const overwritten: number[] = []
  const added: number[] = []
  const addedAsDifferent: AddedAsDifferent[] = []
  for (const task of incoming.tasks) {
    const plan = input.plans.get(task.uid) ?? { kind: 'fresh' as const }
    // Trap: every candidate is in decided only because mergedDocument refused unanswered ones.
    if (plan.kind === 'carried' || (plan.kind === 'candidate' && input.decided.get(task.uid) === 'same')) {
      mergedUidOf.set(task.uid, plan.currentTaskUid)
      overwritten.push(plan.currentTaskUid)
    } else if (plan.kind === 'candidate') {
      tally.highWater += 1
      mergedUidOf.set(task.uid, tally.highWater)
      added.push(tally.highWater)
      addedAsDifferent.push({ incomingTaskUid: task.uid, taskUid: tally.highWater })
    } else {
      mergedUidOf.set(task.uid, task.uid)
      added.push(task.uid)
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
  readonly importSequence: number
  readonly calendarUidOf: ReadonlyMap<number, number>
  readonly uids: TaskUidMapping
}

// Spec: T-032, MG-8, AT-208, AT-210, FR-021
// Why: an MSPDI read of a task this document holds keeps the task's own GRS look and task group; every other
// merged task brings its own; each one records where it came from (importOrigin).
/** @purity pure */
function mergedGrsOf(task: Task, uid: number, context: MergeContext): Task['grs'] {
  const { request } = context.input
  const kept = context.input.index.taskByUid.get(uid)
  const importOrigin: ImportOrigin = {
    ...(context.incomingProject.uid === undefined ? {} : { sourceProjectUid: context.incomingProject.uid }),
    sourceTaskUid: task.uid,
    importSessionId: request.importSessionId,
    mspdiImportCountWhenLastIncluded: context.importSequence,
  }
  if (request.format === 'grsJson' || kept === undefined) return { ...task.grs, importOrigin }
  return { ...task.grs, style: styleFollowingMilestone(kept.grs.style, task), taskGroupId: kept.grs.taskGroupId, importOrigin }
}

// Spec: T-032, MG-5, MG-8, IV-2
/** @purity pure */
function mergedTaskOf(task: Task, uid: number, context: MergeContext, tally: MergeTally): Task {
  const { mergedUidOf } = context.uids
  const owner = String(uid)
  const { parentTaskUid: heldParent, calendarUid: heldCalendar, predecessorLinks: _links, ...rest } = task
  const parentTaskUid = mappedReference(heldParent, mergedUidOf,
    { what: 'parentTask', owner, missing: `parentTaskUid ${String(heldParent)}` }, tally)
  const calendarUid = mappedReference(heldCalendar, context.calendarUidOf,
    { what: 'calendar', owner, missing: `calendarUid ${String(heldCalendar)}` }, tally)
  const merged: Task = {
    ...rest,
    uid,
    ...(parentTaskUid === undefined ? {} : { parentTaskUid }),
    ...(calendarUid === undefined ? {} : { calendarUid }),
    grs: mergedGrsOf(task, uid, context),
  }
  return withPredecessorLinks(merged, mergedPredecessorLinks(task, uid, mergedUidOf, tally))
}

// Spec: T-032, MG-5
/** @purity pure */
function mergedAssignments(
  current: MergeLists,
  incoming: MergeLists,
  uidOf: { readonly task: ReadonlyMap<number, number>; readonly resource: ReadonlyMap<number, number> },
  tally: MergeTally,
): readonly Assignment[] {
  const assignments: Assignment[] = [...current.assignments]
  const heldAssignmentUids = new Set(current.assignments.map((one) => one.uid))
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

// Spec: FR-019, RL-33, IV-2
// Why: the leader follows its task's renumbered uid; a leader whose task group, task or highlight box the merge
// does not hold has no place left, so the box is dropped with its reference (beta holds no fallback point).
/** @purity pure */
function mergedLeaderTarget(
  box: CommentBox,
  taskGroupIds: ReadonlySet<string>,
  highlightBoxIds: ReadonlySet<string>,
  mergedUidOf: ReadonlyMap<number, number>,
): { readonly target: LeaderTarget } | { readonly missing: string } {
  const target = box.leaderTarget
  switch (target.type) {
    case 'freePoint':
      return taskGroupIds.has(target.taskGroupId) ? { target } : { missing: `taskGroupId ${target.taskGroupId}` }
    case 'task': {
      const taskUid = mergedUidOf.get(target.taskUid)
      return taskUid === undefined ? { missing: `taskUid ${target.taskUid}` } : { target: { ...target, taskUid } }
    }
    case 'highlightBox':
      return highlightBoxIds.has(target.highlightBoxId) ? { target } : { missing: `highlightBoxId ${target.highlightBoxId}` }
  }
}

// Spec: T-032, FR-019, IV-2
/** @purity pure */
function mergedAnnotations(
  current: MergeLists,
  incoming: MergeLists,
  taskGroupIds: ReadonlySet<string>,
  context: { readonly index: CurrentIndex; readonly mergedUidOf: ReadonlyMap<number, number> },
  tally: MergeTally,
): { readonly commentBoxes: readonly CommentBox[]; readonly highlightBoxes: readonly HighlightBox[] } {
  const highlightBoxes: HighlightBox[] = [...current.highlightBoxes]
  for (const box of incoming.highlightBoxes) {
    if (context.index.highlightBoxIds.has(box.id)) continue
    const missing = [box.firstTaskGroupId, box.lastTaskGroupId].find((id) => !taskGroupIds.has(id))
    if (missing !== undefined) {
      tally.dropped.push({ what: 'highlightBox', owner: box.id, missing: `taskGroupId ${missing}` })
      continue
    }
    highlightBoxes.push(box)
  }
  const highlightBoxIds = new Set(highlightBoxes.map((box) => box.id))
  const commentBoxes: CommentBox[] = [...current.commentBoxes]
  for (const box of incoming.commentBoxes) {
    if (context.index.commentBoxIds.has(box.id)) continue
    const leader = mergedLeaderTarget(box, taskGroupIds, highlightBoxIds, context.mergedUidOf)
    if ('missing' in leader) {
      tally.dropped.push({ what: 'commentBox', owner: box.id, missing: leader.missing })
      continue
    }
    commentBoxes.push(leader.target === box.leaderTarget ? box : { ...box, leaderTarget: leader.target })
  }
  return { commentBoxes, highlightBoxes }
}

/** @purity pure */
function mergedTaskGroups(current: MergeLists, incoming: MergeLists): readonly TaskGroup[] {
  const taskGroups: TaskGroup[] = [...current.taskGroups]
  const taskGroupIds = new Set(current.taskGroups.map((group) => group.id))
  for (const group of incoming.taskGroups) {
    if (taskGroupIds.has(group.id)) continue
    taskGroupIds.add(group.id)
    taskGroups.push(group)
  }
  return taskGroups
}

// Spec: MG-7, MG-11, AT-108
/** @purity pure */
function untouchedTaskReport(
  current: MergeLists,
  uids: TaskUidMapping,
  previousSeq: number,
): { readonly onlyInCurrent: readonly number[]; readonly missingSinceLastImport: readonly number[] } {
  const touched = new Set([...uids.overwritten, ...uids.added])
  const onlyInCurrent: number[] = []
  const missingSinceLastImport: number[] = []
  for (const task of current.tasks) {
    if (touched.has(task.uid)) continue
    onlyInCurrent.push(task.uid)
    const origin = task.grs.importOrigin
    if (previousSeq > 0 && origin !== undefined && origin.mspdiImportCountWhenLastIncluded === previousSeq) {
      missingSinceLastImport.push(task.uid)
    }
  }
  return { onlyInCurrent, missingSinceLastImport }
}

// Spec: T-032, MG-5, MG-8, MG-13
/** @purity pure */
function builtMerge(input: MergeInput): ImportOutcome {
  const { request, answers } = input
  const current = mergeListsOf(request.current.scheduleData)
  const incoming = mergeListsOf(request.incoming.scheduleData)
  const tally: MergeTally = { highWater: highWaterOf(request.current.scheduleData, request.incoming.scheduleData), dropped: [] }

  const previousSeq = importSequenceOf(request.current)
  const importSequence = previousSeq + 1

  const { calendars, calendarUidOf } = mergedCalendars(current, incoming, input.index, tally)
  const { resources, resourceUidOf } = mergedResources(current, incoming, input.index, calendarUidOf, tally)
  const taskGroups = mergedTaskGroups(current, incoming)
  const taskGroupIds = new Set(taskGroups.map((group) => group.id))

  const uids = mergedTaskUids(input, incoming, tally)
  const context: MergeContext = { input, incomingProject: incoming.project, importSequence, calendarUidOf, uids }
  const tasks = indexBy(current.tasks, (task) => task.uid)
  for (const task of incoming.tasks) {
    const uid = uids.mergedUidOf.get(task.uid)
    if (uid !== undefined) tasks.set(uid, mergedTaskOf(task, uid, context, tally))
  }

  const assignments = mergedAssignments(current, incoming, { task: uids.mergedUidOf, resource: resourceUidOf }, tally)
  const annotations = mergedAnnotations(current, incoming, taskGroupIds, { index: input.index, mergedUidOf: uids.mergedUidOf }, tally)

  const settings = request.current.documentSettings ?? NO_SETTINGS
  const documentSettings =
    input.settingsConflicted && answers.settingsConflict === 'overwrite'
      ? { ...settings, ...request.incoming.documentSettings }
      : settings

  const parts: Partial<ScheduleData> = {
    project: mergedProject(input, current.project, incoming.project),
    calendars,
    tasks: [...tasks.values()],
    resources,
    assignments,
    taskGroups,
    ...annotations,
  }
  const scheduleData = withoutEmptyLists({ ...request.current.scheduleData, ...parts, mspdiImportCount: importSequence, highestIssuedUid: tally.highWater })
  const document: Document = { ...request.current, scheduleData, documentSettings }

  const untouched = untouchedTaskReport(current, uids, previousSeq)
  const withoutTaskGroup = [...tasks.values()].filter((task) => !taskGroupIds.has(task.grs.taskGroupId)).map((task) => task.uid)

  return {
    ok: true,
    document,
    report: {
      ...emptyReport('merge', importSequence),
      undo: 'oneStep',
      fitToScreenRequired: fitToScreenRequired(document),
      source: input.source,
      candidates: input.candidates,
      overwrittenTaskUids: uids.overwritten,
      addedTaskUids: uids.added,
      addedAsDifferent: uids.addedAsDifferent,
      taskUidsOnlyInCurrent: untouched.onlyInCurrent,
      taskUidsMissingSinceLastImport: untouched.missingSinceLastImport,
      taskUidsWithoutTaskGroup: withoutTaskGroup,
      droppedReferences: tally.dropped,
    },
  }
}

// Spec: T-056, JDG-3309
// Why: the schema stores no empty list, so a merged list that holds nothing leaves its key out.
/** @purity pure */
function withoutEmptyLists(data: ScheduleData): ScheduleData {
  const kept = Object.entries(data).filter(([, value]) => !(Array.isArray(value) && value.length === 0))
  return Object.fromEntries(kept) as unknown as ScheduleData
}

// Spec: MG-4, MG-9, MG-13, T-224
/** @purity pure */
function mergedProject(input: MergeInput, current: Project, incoming: Project): Project {
  const conflicting = new Set(input.profileRows)
  const overwrite = input.answers.profileConflict === 'overwrite'

  const held: Record<string, unknown> = { ...current }
  for (const column of PROFILE_COLUMNS) {
    const mine = current[column.key]
    const theirs = incoming[column.key]
    const value = conflicting.has(column.row) ? (overwrite ? theirs : mine) : (mine ?? theirs)
    if (value === undefined) delete held[column.key]
    else held[column.key] = value
  }
  return held as unknown as Project
}
