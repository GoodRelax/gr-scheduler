// File: DocumentCodec, MSPDI half: maps task elements to and from Task (tree place, actuals, stop, constraint, WBS).
// @unit      UF-273  (docs/spec/05-07-design.md, table T-075)
// @component DocumentCodec, layer Adapter (table T-062)
// @purity    pure

import { SETTINGS_CONSTANTS } from '../../entity/document-model/document-settings/document-settings'
import {
  type Assignment,
  blankTaskStyle,
  type BaselineTask,
  instantOf,
  isoDurationTextOfMinutes,
  MINUTES_PER_CALENDAR_DAY,
  type MspdiElement,
  type Passthrough,
  type PredecessorLink,
  type Resource,
  ringMembersOf,
  type ScheduleData,
  type SkippedBaseline,
  startSideOf,
  type Task,
  tasksInTreeOrder,
  type WorkingCalendar,
} from '../../entity/document-model/schedule/schedule'
import {
  GRS_NOTE_KEYS,
  isHeldValues,
  mspdiElementOf,
  passthroughOf,
  type PlacedChild,
  writtenChildren,
  writtenMspdiElement,
} from './mspdi-child-placement'
import {
  type ClaimedFrame,
  type TaskSlopeFields,
  taskSlopeFieldsOf,
  taskSlopesOf,
  writtenSlopeValues,
} from './mspdi-slope-frames'
import { taskGroupsFromTasks, wbsRebuiltUids } from './mspdi-imported-task-groups'
import { mspdiFault, type XmlElement } from './mspdi-xml'
import { type CostFieldTests, isOmittedRow, withoutOmittedElements } from './read-omissions'
import { baselineDatesOf, taskProgressOf, type MspdiCalendar } from './mspdi-progress-reading'
import { FULL_ASSIGNMENT_PERCENT, isWrittenAsFixedDuration, mspdiDateTimeOf, mspdiProgressOf, type MspdiProgress, type NonWorkAssignment, nonWorkValuesOf, workTextOf } from './mspdi-progress-writing'
import {
  carriedIntegerOf,
  carriedReading,
  carriedRowsOf,
  childOf,
  type ColumnPairs,
  type ColumnsReading,
  grsOfPassthrough,
  integerColumn,
  isProjectSummary,
  isSummaryElement,
  isTrue,
  leaf,
  LINK_COLUMNS,
  minutesOfDuration,
  type MspdiExclusions,
  type MspdiNotice,
  notice,
  optionalLeaf,
  outlineBaseOf,
  PATHS,
  PROJECT_SUMMARY_UID,
  readColumns,
  rowsFromRoot,
  type RowsReading,
  splicedRows,
  type SummaryTarget,
  summaryTargetOf,
  TASK_PLAN_COLUMNS,
  TASK_REBUILT,
  type TaskStructureFault,
  TASKS_ELEMENT,
  textColumn,
  wholeNumberOf,
  writtenColumns,
  type WrittenElements,
} from './mspdi-codec'

// Spec: MR-18, RS-121
export interface SkippedPredecessorLink {
  readonly successorName: string | null
  readonly predecessorUid: number
}

// Spec: IMPS-2320, MR-15, RS-142
export interface RemovedParentReference {
  readonly childName: string | null
  readonly parentUid: number | null
}

export type { SkippedBaseline }

// Section: tasks

export interface TasksReading extends RowsReading<Task>, MspdiExclusions {
  readonly outlineBase: number
  readonly taskGroups: NonNullable<ScheduleData['taskGroups']>
  readonly baselineTasks: readonly BaselineTask[]
  readonly excludedTaskUids: ReadonlySet<number>
}

interface TaskDraft {
  readonly uid: number
  readonly element: XmlElement
  readonly columns: ColumnsReading
  readonly level: number | null
}

interface PlacedDraft extends TaskDraft {
  readonly parentTaskUid?: number
  readonly hasNoParentRow?: true
}

interface AcceptedTask {
  readonly draft: PlacedDraft
  readonly row: Omit<Task, 'grs'>
}

interface AcceptedTasks {
  readonly rows: readonly AcceptedTask[]
  readonly notices: readonly MspdiNotice[]
  readonly excludedTaskUids: ReadonlySet<number>
  readonly droppedTaskNames: readonly (string | null)[]
  readonly removedParentReferences: readonly RemovedParentReference[]
}

const ROOT_DEPTH = 1
const PREVIOUS_PLAN_NUMBER = 0

// Spec: MR-4, MR-11, MR-14, MR-15, MR-16, MR-18, IMPS-914, IMPS-1975, IMPS-1976
/** @purity pure */
export function tasksFromRoot(
  root: XmlElement, calendar: MspdiCalendar, project: NonNullable<ScheduleData['project']>, costFields: CostFieldTests,
): TasksReading | TaskStructureFault {
  const collection = childOf(root, TASKS_ELEMENT)
  const outlineBase = collection === null ? ROOT_DEPTH : outlineBaseOf(collection)
  const drafts = rowsFromRoot<TaskDraft>(root, TASKS_ELEMENT, PATHS.task, taskDraftOf, undefined, costFields)
  const placed = rowsPlacedInTree(drafts.rows, outlineBase)
  if ('fault' in placed) return placed
  const accepted = withStopsFromActualDurations(placed, calendar)
  const groups = taskGroupsFromTasks(accepted.rows.map(({ row }) => row), SETTINGS_CONSTANTS.maxGroupDepth)
  const acceptedUids = new Set(accepted.rows.map(({ row }) => row.uid))
  const summaryTarget = summaryTargetOf(root)
  const slopeFields = taskSlopeFieldsOf(root, project)
  const rows: Task[] = []
  const baselineTasks: BaselineTask[] = []
  const skippedPredecessorLinks: SkippedPredecessorLink[] = []
  const skippedBaselines: SkippedBaseline[] = []
  for (const { draft, row } of accepted.rows) {
    const links = linksOfTask(draft.element, summaryTarget, acceptedUids, fileNameOf(draft.element) ?? undefined)
    for (const skippedLink of links.skippedPredecessorLinks) skippedPredecessorLinks.push(skippedLink)
    const kept = withoutOmittedElements(draft.element, true, costFields)
    const baselines = baselinesOfTask(kept, row, calendar)
    if (baselines.baselineTask !== undefined) baselineTasks.push(baselines.baselineTask)
    if (baselines.skipped !== undefined) skippedBaselines.push({ taskName: fileNameOf(draft.element), ...baselines.skipped })
    const { passthrough, ...slopes } = importedTaskValuesOf(draft, kept, links, baselines, slopeFields)
    rows.push({
      ...row,
      ...(links.predecessorLinks.length === 0 ? {} : { predecessorLinks: links.predecessorLinks }),
      grs: {
        ...slopes,
        style: blankTaskStyle(row.milestone === true),
        taskGroupId: groups.taskGroupIdOfTask.get(row.uid) ?? '',
        ...(passthrough === undefined ? {} : { passthrough }),
      },
    })
  }
  return {
    rows,
    carried: carriedTasksOf(drafts, acceptedUids),
    notices: [...drafts.notices, ...accepted.notices],
    outlineBase,
    taskGroups: groups.taskGroups,
    baselineTasks,
    excludedTaskUids: accepted.excludedTaskUids,
    droppedTaskNames: accepted.droppedTaskNames,
    skippedPredecessorLinks,
    removedParentReferences: accepted.removedParentReferences,
    skippedBaselines,
  }
}

/** @purity pure */
function importedTaskValuesOf(
  draft: PlacedDraft,
  kept: XmlElement,
  links: LinksReading,
  baselines: BaselinesReading,
  slopeFields: TaskSlopeFields,
) {
  const carried = passthroughOf(kept, PATHS.task, [...draft.columns.consumed, ...TASK_REBUILT])
  const read = withImportedOutlineNumber(carried, draft.element)
  const withLinks = links.carried.length === 0 ? read : { ...read, PredecessorLink: links.carried }
  const withBaselines = baselines.carried.length === 0 ? withLinks : { ...withLinks, Baseline: baselines.carried }
  return taskSlopesOf(draft.element, withBaselines, slopeFields)
}

// Spec: AT-187
/** @purity pure */
function carriedTasksOf(
  drafts: RowsReading<TaskDraft>,
  acceptedUids: ReadonlySet<number>,
): RowsReading<Task>['carried'] {
  if (drafts.carried.length === 0 || drafts.rows.length === acceptedUids.size) return drafts.carried
  const precedingTaskUids = new Map<number, number | undefined>()
  let precedingTaskUid: number | undefined
  for (const { uid } of drafts.rows) {
    if (acceptedUids.has(uid)) precedingTaskUid = uid
    else precedingTaskUids.set(uid, precedingTaskUid)
  }
  return drafts.carried.map(/** @purity pure */ (carried) => {
    if (carried.precedingUid === undefined || !precedingTaskUids.has(carried.precedingUid)) return carried
    const precedingUid = precedingTaskUids.get(carried.precedingUid)
    return precedingUid === undefined ? { mspdiElement: carried.mspdiElement } : { ...carried, precedingUid }
  })
}

// Spec: IMPS-937, IMPS-2228, MR-18
// Why: a name over its column's limit stays in passthrough (IMPS-2228), yet the row is named, and listed by that name.
/** @purity pure */
function fileNameOf(element: XmlElement): string | null {
  return textColumn(element, 'Name')
}

// Spec: MR-4, MR-11, EX-5, IMPS-418, IMPS-419
/** @purity pure */
function taskDraftOf(element: XmlElement) {
  if (isTrue(element, 'IsNull') || isProjectSummary(element)) return { kind: 'carried' } as const
  const columns = readColumns(element, 'Task', TASK_PLAN_COLUMNS)
  const { uid, start, finish } = columns.values
  const name = fileNameOf(element)
  const isEmptyRow = typeof start !== 'string' && typeof finish !== 'string' && (name === null || name === '')
  if (typeof uid !== 'number' || isEmptyRow) return carriedReading(element, 'a task')
  const row: TaskDraft = { uid, element, columns, level: integerColumn(element, 'OutlineLevel') }
  return { kind: 'row', uid, row } as const
}

// Spec: MR-10, MR-15
/** @purity pure */
function rowsPlacedInTree(
  drafts: readonly TaskDraft[],
  outlineBase: number,
): readonly PlacedDraft[] | TaskStructureFault {
  const ancestors: { readonly uid: number; readonly depth: number }[] = []
  const seenUids = new Set<number>()
  const rows: PlacedDraft[] = []
  for (const draft of drafts) {
    const { uid, level } = draft
    const at = `/${PATHS.task}[uid=${uid}]`
    if (seenUids.has(uid)) {
      return { reason: 'duplicateTaskUid', fault: mspdiFault(at, `duplicate Task UID ${uid}`) }
    }
    seenUids.add(uid)
    const depth = level === null ? ROOT_DEPTH : Math.max(ROOT_DEPTH, level - outlineBase + ROOT_DEPTH)
    while (ancestors.length > 0 && (ancestors.at(-1)?.depth ?? 0) >= depth) ancestors.pop()
    const parent = ancestors.at(-1)
    const hasNoParentRow = depth > ROOT_DEPTH && (parent === undefined || parent.depth + 1 !== depth)
    rows.push({ ...draft, ...(parent === undefined ? {} : { parentTaskUid: parent.uid }), ...(hasNoParentRow ? { hasNoParentRow } : {}) })
    ancestors.push({ uid, depth })
  }
  // Why: MR-10 judges the file's own links, so a ring through a task MR-11 leaves out still refuses the file.
  return predecessorCycleFault(rows) ?? rows
}

// Spec: MR-5, MR-7, MR-11, MR-14, IMPS-393
/** @purity pure */
function draftProgressOf(
  { element, columns }: PlacedDraft,
  calendar: MspdiCalendar,
  at: string,
): { readonly read: ReturnType<typeof taskProgressOf> | undefined; readonly notices: readonly MspdiNotice[] } {
  const { start, finish, deadline } = columns.values
  const actualDuration = minutesOfActualDuration(textColumn(element, 'ActualDuration'), at)
  const fileDuration = fileDurationOf(textColumn(element, 'Duration'), at)
  const notices = [...fileDuration.notices, ...actualDuration.notices]
  if (typeof start !== 'string' || typeof finish !== 'string') return { read: undefined, notices }
  const read = taskProgressOf({
    start,
    finish,
    deadline: typeof deadline === 'string' ? deadline : undefined,
    isMilestone: columns.values['milestone'] === true,
    fileDurationMinutes: fileDuration.minutes,
    actualStart: textColumn(element, 'ActualStart'),
    actualFinish: textColumn(element, 'ActualFinish'),
    stop: textColumn(element, 'Stop'),
    actualDurationMinutes: actualDuration.minutes ?? 0,
    completionPercent: integerColumn(element, 'PercentComplete'),
    resumeText: () => textColumn(element, 'Resume'),
  }, calendar)
  return { read, notices }
}

// Spec: MR-5, MR-7, MR-11, MR-14, MR-15, IMPS-393, IMPS-423
/** @purity pure */
export function withStopsFromActualDurations(
  drafts: readonly PlacedDraft[],
  calendar: MspdiCalendar,
): AcceptedTasks {
  const rows: AcceptedTask[] = []
  const notices: MspdiNotice[] = []
  const excludedTaskUids = new Set<number>()
  const droppedTaskNames: (string | null)[] = []
  const removedParentReferences: RemovedParentReference[] = []
  const siblingCounts = new Map<number | undefined, number>()
  const parentOf = new Map(drafts.map((draft) => [draft.uid, draft.parentTaskUid] as const))
  for (const draft of drafts) {
    const { uid, columns } = draft
    const { start, finish } = columns.values
    const at = `/${PATHS.task}[uid=${uid}]`
    const progress = draftProgressOf(draft, calendar, at)
    notices.push(...progress.notices)
    if (progress.read === undefined || typeof start !== 'string' || typeof finish !== 'string') {
      excludedTaskUids.add(uid)
      droppedTaskNames.push(fileNameOf(draft.element))
      continue
    }
    const parentTaskUid = keptAncestorOf(draft.parentTaskUid, parentOf, excludedTaskUids)
    if (draft.hasNoParentRow === true) removedParentReferences.push({ childName: fileNameOf(draft.element), parentUid: null })
    else if (parentTaskUid !== draft.parentTaskUid) removedParentReferences.push({ childName: fileNameOf(draft.element), parentUid: draft.parentTaskUid ?? null })
    const siblingIndex = siblingCounts.get(parentTaskUid) ?? 0
    siblingCounts.set(parentTaskUid, siblingIndex + 1)
    rows.push({
      draft,
      row: {
        ...columns.values,
        uid,
        start,
        finish,
        ...progress.read,
        ...(parentTaskUid === undefined ? {} : { parentTaskUid }),
        siblingIndex,
      },
    })
  }
  return { rows, notices, excludedTaskUids, droppedTaskNames, removedParentReferences }
}

// Spec: IMPS-2320, MR-15
/** @purity pure */
function keptAncestorOf(parentTaskUid: number | undefined, parentOf: ReadonlyMap<number, number | undefined>, excluded: ReadonlySet<number>): number | undefined {
  let ancestor = parentTaskUid
  while (ancestor !== undefined && excluded.has(ancestor)) ancestor = parentOf.get(ancestor)
  return ancestor
}

interface BaselinesReading {
  readonly baselineTask?: BaselineTask
  readonly carried: readonly MspdiElement[]
  readonly skipped?: Omit<SkippedBaseline, 'taskName'>
}

// Spec: MR-2, MR-16, IMPS-878
/** @purity pure */
function baselinesOfTask(
  element: XmlElement,
  task: Pick<Task, 'uid' | 'name'>,
  calendar: MspdiCalendar,
): BaselinesReading {
  const carried: MspdiElement[] = []
  let firstPreviousPlan: XmlElement | undefined
  for (const child of element.children) {
    if (child.name !== 'Baseline') continue
    const number = integerColumn(child, 'Number')
    if (number === null) continue
    if (number === PREVIOUS_PLAN_NUMBER) {
      firstPreviousPlan ??= child
      continue
    }
    const baseline = mspdiElementOf(child, `${PATHS.task}/Baseline`)
    if (baseline !== undefined) carried.push(baseline)
  }
  if (firstPreviousPlan === undefined) return { carried }
  const start = textColumn(firstPreviousPlan, 'Start')
  const finish = textColumn(firstPreviousPlan, 'Finish')
  if (start === null || finish === null) return { carried }
  const dates = baselineDatesOf(start, finish, calendar)
  if (dates === undefined) return { carried, skipped: unusableValuesOf(start, finish, calendar) }
  return {
    carried,
    baselineTask: {
      uid: task.uid,
      ...(task.name === undefined ? {} : { name: task.name }),
      ...dates,
    },
  }
}

// Spec: MR-16, MR-18, RS-141
// Why: a pair whose two dates each read but do not make a span names both values, so the line never comes out empty.
/** @purity pure */
function unusableValuesOf(start: string, finish: string, calendar: MspdiCalendar): Omit<SkippedBaseline, 'taskName'> {
  const unusable = /** @purity pure */ (text: string): string | null => (baselineDatesOf(text, text, calendar) === undefined ? text : null)
  const shown = { start: unusable(start), finish: unusable(finish) }
  return shown.start === null && shown.finish === null ? { start, finish } : shown
}

// Spec: EX-2, DV-16, GK-3
// Why: the path the file gave the task, kept so a write tells a task GRS moved from one it did not (BGQA83 Q2).
/** @purity pure */
function withImportedOutlineNumber(read: Passthrough | undefined, element: XmlElement): Passthrough | undefined {
  const imported = textColumn(element, 'OutlineNumber')
  return imported === null ? read : { ...read, [GRS_NOTE_KEYS.importedOutlineNumber]: imported }
}

interface LinksReading {
  readonly predecessorLinks: readonly PredecessorLink[]
  readonly carried: readonly MspdiElement[]
  readonly skippedPredecessorLinks: readonly SkippedPredecessorLink[]
}

// Spec: MR-4, MR-15, MR-18, RS-121, DF-4, IMPS-345
/** @purity pure */
function linksOfTask(
  element: XmlElement,
  summaryTarget: SummaryTarget,
  acceptedUids: ReadonlySet<number>,
  successorName: string | undefined,
): LinksReading {
  const predecessorLinks: PredecessorLink[] = []
  const carried: MspdiElement[] = []
  const skippedPredecessorLinks: SkippedPredecessorLink[] = []
  for (const child of element.children) {
    if (child.name !== 'PredecessorLink') continue
    const isSummaryTarget = summaryTarget(child, 'PredecessorUID')
    const predecessorUid = integerColumn(child, 'PredecessorUID')
    if (!isSummaryTarget && predecessorUid !== null && !acceptedUids.has(predecessorUid)) {
      skippedPredecessorLinks.push({ successorName: successorName ?? null, predecessorUid })
      continue
    }
    const columns = readColumns(child, 'PredecessorLink', LINK_COLUMNS)
    const isHeld = typeof columns.values['predecessorUid'] === 'number' && typeof columns.values['type'] === 'number'
    if (isSummaryTarget || !isHeld) {
      carried.push(...[mspdiElementOf(child, PATHS.dependency)].filter((one) => one !== undefined))
      continue
    }
    const passthrough = passthroughOf(child, PATHS.dependency, columns.consumed)
    predecessorLinks.push({ ...columns.values, ...grsOfPassthrough(passthrough) } as PredecessorLink)
  }
  return { predecessorLinks, carried, skippedPredecessorLinks }
}

interface ActualDurationReading {
  readonly minutes: number | null
  readonly notices: readonly MspdiNotice[]
}

// Spec: MR-14, FR-303
// Why: an unreadable Duration is still a Duration, so NaN keeps it from MR-14's zero or absent one; it is told as ActualDuration is.
/** @purity pure */
function fileDurationOf(raw: string | null, at: string): ActualDurationReading {
  if (raw === null || raw.trim() === '') return { minutes: null, notices: [] }
  const minutes = minutesOfDuration(raw)
  if (minutes !== null) return { minutes, notices: [] }
  return { minutes: Number.NaN, notices: [notice(`${at}/Duration`, `is not a length this reader measures: ${raw}`)] }
}

// Spec: MR-7, IMPS-756, IMPS-765, FR-303
/** @purity pure */
function minutesOfActualDuration(raw: string | null, at: string): ActualDurationReading {
  if (raw === null || raw.trim() === '') return { minutes: null, notices: [] }
  const minutes = minutesOfDuration(raw)
  if (minutes === null) {
    return { minutes: null, notices: [notice(`${at}/ActualDuration`, `is not a length this reader measures: ${raw}`)] }
  }
  return { minutes: Math.trunc(minutes), notices: [] }
}

interface TaskWriting {
  readonly scheduleData: ScheduleData
  readonly base: number
  readonly outlineLevels: ReadonlyMap<number, number>
  readonly numbers: ReadonlyMap<number, string>
  readonly wbsRebuilt: ReadonlySet<number>
  readonly assignees: MspdiAssignees
  readonly baselinesByUid: ReadonlyMap<number, BaselineTask>
  readonly frames: readonly ClaimedFrame[]
  readonly within: WorkingCalendar
}

interface WrittenTask {
  readonly element: XmlElement
  readonly notices: readonly MspdiNotice[]
  readonly progress: MspdiProgress
}

interface WrittenTasks extends WrittenElements {
  readonly progressByUid: ReadonlyMap<number, MspdiProgress>
}

// Spec: EX-2, EX-5, EX-48, EX-50, EX-51
/** @purity pure */
export function writtenTasks(
  scheduleData: ScheduleData,
  frames: readonly ClaimedFrame[],
  assignees: MspdiAssignees,
  within: WorkingCalendar,
): WrittenTasks {
  const ordered = tasksInTreeOrder(scheduleData.tasks ?? [])
  const base = scheduleData.importedTopTaskOutlineLevel ?? 1
  const outlineLevels = new Map<number, number>()
  for (const [uid, depth] of taskDepths(ordered)) outlineLevels.set(uid, depth - 1 + base)
  const numbers = outlineNumbers(ordered, base)
  const writing: TaskWriting = {
    scheduleData,
    base,
    outlineLevels,
    numbers,
    wbsRebuilt: wbsRebuiltUids(ordered, { numbers, levels: outlineLevels }, GRS_NOTE_KEYS.importedOutlineNumber),
    assignees,
    baselinesByUid: new Map((scheduleData.baselineTasks ?? []).map((baseline) => [baseline.uid, baseline] as const)),
    frames,
    within,
  }
  const rows = ordered.map((task, index) => ({ uid: task.uid, ...writtenTask(task, index, writing) }))
  const carried = carriedRowsOf(scheduleData.passthroughTasks, 'precedingTaskUid').map(
    /** @purity pure */
    (row) => {
      if (!isSummaryElement(row.mspdiElement)) return row
      const { summaryContact } = assignees
      const contact = summaryContact.hasAssignments ? summaryContact.text : row.mspdiElement['Contact']
      if (contact === undefined || (typeof contact === 'string' && contact.trim().length === 0)) {
        const { Contact: _contact, ...mspdiElement } = row.mspdiElement
        return { ...row, mspdiElement }
      }
      return { ...row, mspdiElement: { ...row.mspdiElement, Contact: contact } }
    },
  )
  const spliced = splicedRows(rows, carried, PATHS.task)
  return {
    elements: spliced.elements,
    notices: [...rows.flatMap((row) => row.notices), ...spliced.notices],
    progressByUid: new Map(rows.map((row) => [row.uid, row.progress] as const)),
  }
}

/** @purity pure */
function taskDepths(tasks: readonly Task[]): ReadonlyMap<number, number> {
  const parents = new Map<number, number | undefined>()
  for (const task of tasks) parents.set(task.uid, task.parentTaskUid)
  const depths = new Map<number, number>()
  for (const task of tasks) {
    let depth = 1
    let foundAt = task.parentTaskUid
    // Trap: bounded by the task count, since a document in hand may hold a ring.
    for (let steps = 0; steps < tasks.length && foundAt !== undefined; steps += 1) {
      depth += 1
      foundAt = parents.get(foundAt)
    }
    depths.set(task.uid, depth)
  }
  return depths
}

// Spec: EX-2
/** @purity pure */
function outlineNumbers(tasks: readonly Task[], base: number): ReadonlyMap<number, string> {
  const paths = new Map<number, readonly number[]>()
  const numbers = new Map<number, string>()
  const counters = new Map<string, number>()
  for (const task of tasks) {
    const parentKey = task.parentTaskUid === undefined ? '' : String(task.parentTaskUid)
    const next = (counters.get(parentKey) ?? 0) + 1
    counters.set(parentKey, next)
    const parentPath = task.parentTaskUid === undefined ? [] : paths.get(task.parentTaskUid) ?? []
    const path = [...parentPath, next]
    paths.set(task.uid, path)
    const shown = path.slice(1 - base)
    numbers.set(task.uid, shown.length === 0 ? '0' : shown.join('.'))
  }
  return numbers
}

const EXCLUDED_TASK_PASSTHROUGH_CHILDREN: ReadonlySet<string> = new Set([
  'Start', 'Finish', 'ActualStart', 'ActualFinish', 'Stop', 'Resume', 'ResumeValid',
  'Duration', 'ActualDuration', 'RemainingDuration', 'PercentComplete',
  'PercentWorkComplete', 'PhysicalPercentComplete', 'CalendarUID', 'IgnoreResourceCalendar', 'Baseline',
])

const PINNED_TASK_LEAVES: ReadonlySet<string> = new Set([
  'ConstraintType', 'ConstraintDate', 'FreeSlack', 'TotalSlack', 'StartSlack', 'FinishSlack',
])

const MUST_START_ON = '2'

// Spec: EX-11
/** @purity pure */
function shouldPinStart(task: Task, progress: MspdiProgress, writing: TaskWriting): boolean {
  if ((writing.scheduleData.sourceFormat ?? 'grs') === 'grs') return true
  const start = mspdiDateTimeOf(task.start, writing.within, startSideOf(task))
  const finish = mspdiDateTimeOf(task.finish, writing.within, 'finish')
  return instantOf(progress.dates.start) !== instantOf(start) || instantOf(progress.dates.finish) !== instantOf(finish)
}

// Spec: EX-2, EX-11, EX-12, EX-49, EX-50
/** @purity pure */
function writtenTask(task: Task, index: number, writing: TaskWriting): WrittenTask {
  const slope = writtenSlopeValues(task, writing.frames)
  const progress = mspdiProgressOf(task, writing.within)
  const isPinned = shouldPinStart(task, progress, writing)
  const contact = writing.assignees.contactsByTaskUid.get(task.uid)
  const named: PlacedChild[] = [
    ...writtenTaskColumns(task, progress, writing),
    leaf('ID', String(index + writing.base)),
    ...optionalLeaf('OutlineNumber', writing.numbers.get(task.uid)),
    ...optionalLeaf('OutlineLevel', writing.outlineLevels.get(task.uid)),
    leaf('Summary', writing.assignees.parentUids.has(task.uid) ? '1' : '0'),
    ...optionalLeaf('Contact', contact),
    ...(task.predecessorLinks ?? []).map(writtenDependency),
    ...slope.appended,
    ...(isPinned ? [leaf('ConstraintType', MUST_START_ON), ...optionalLeaf('ConstraintDate', progress.dates.start)] : []),
  ]
  const isAssignedParent = writing.assignees.contactsByTaskUid.has(task.uid)
  const held = writtenTaskPassthrough(slope.passthrough, progress, isPinned, isAssignedParent)
  const carried = withRebuiltWbs(held, task.uid, writing)
  return {
    element: { name: 'Task', text: '', children: writtenChildren(PATHS.task, named, carried) },
    notices: progress.durations === undefined
      ? [notice(`/Project/Tasks/Task[uid=${task.uid}]/Duration`, 'the working duration could not be counted')]
      : [],
    progress,
  }
}

// Spec: EX-2, DV-16, DV-17
/** @purity pure */
function withRebuiltWbs(carried: Passthrough | undefined, uid: number, writing: TaskWriting): Passthrough | undefined {
  const number = writing.numbers.get(uid)
  const level = writing.outlineLevels.get(uid)
  if (carried === undefined || number === undefined || !writing.wbsRebuilt.has(uid)) return carried
  return { ...carried, WBS: number, ...(level === undefined ? {} : { WBSLevel: String(level) }) }
}

// Spec: EX-10, EX-51, EX-52
/** @purity pure */
function writtenBaselines(task: Task, baseline: BaselineTask | undefined, within: WorkingCalendar): PlacedChild[] {
  const original = task.grs.passthrough?.['Baseline']
  const baselines: PlacedChild[] = []
  const path = `${PATHS.task}/Baseline`
  if (baseline !== undefined) {
    const previousPlan = {
      Number: String(PREVIOUS_PLAN_NUMBER),
      Start: mspdiDateTimeOf(baseline.start, within, startSideOf(baseline)),
      Finish: mspdiDateTimeOf(baseline.finish, within, 'finish'),
    }
    baselines.push({ element: { name: 'Baseline', text: '', children: writtenChildren(path, [], previousPlan) } })
  }
  for (const held of [original ?? []].flat()) {
    if (!isHeldValues(held)) continue
    const raw = held['Number']
    const number = wholeNumberOf(typeof raw === 'string' ? raw : null)
    if (number !== null && number !== PREVIOUS_PLAN_NUMBER) {
      baselines.push({ element: writtenMspdiElement('Baseline', held, path) })
    }
  }
  return baselines
}

const FIXED_DURATION = '1'

// Spec: DV-25, EX-9, EX-12, EX-26, EX-27, EX-28, EX-31, EX-32, EX-33, EX-48, EX-49, EX-53, IMPS-410, IMPS-422
/** @purity pure */
function writtenTaskColumns(task: Task, progress: MspdiProgress, writing: TaskWriting): PlacedChild[] {
  const { dates, durations } = progress
  const columns = writtenColumns({
    ...task,
    start: dates.start,
    finish: dates.finish,
    deadline: task.deadline === undefined ? undefined : mspdiDateTimeOf(task.deadline, writing.within, 'finish'),
  }, TASK_PLAN_COLUMNS)
  return [
    ...columns,
    leaf('CalendarUID', String(writing.within.calendar.uid)),
    ...optionalLeaf('ActualStart', dates.actualStart),
    ...optionalLeaf('ActualFinish', dates.actualFinish),
    ...optionalLeaf('Stop', dates.actualStop),
    leaf('IgnoreResourceCalendar', '1'),
    ...(isWrittenAsFixedDuration(writing.assignees.workerlessMaterialTaskUids.has(task.uid), progress) ? [leaf('Type', FIXED_DURATION)] : []),
    ...writtenBaselines(task, writing.baselinesByUid.get(task.uid), writing.within),
    ...(durations === undefined ? [] : [
      leaf('ActualDuration', isoDurationTextOfMinutes(durations.mspdiActualDurationMinutes)),
      leaf('RemainingDuration', isoDurationTextOfMinutes(durations.remainingDurationMinutes)),
      leaf('Duration', isoDurationTextOfMinutes(durations.durationMinutes)),
      leaf('PercentComplete', String(durations.mspdiCompletionPercent)),
    ]),
  ]
}

const MINUTES_PER_HOUR = 60
const SECONDS_PER_MINUTE = 60

const MANUAL_DURATION_UNITS = [
  { letter: 'D', minutes: MINUTES_PER_CALENDAR_DAY, isTime: false, held: /^P[^T]*\d(?:\.\d+)?D/ },
  { letter: 'H', minutes: MINUTES_PER_HOUR, isTime: true, held: /T.*\d(?:\.\d+)?H/ },
  { letter: 'M', minutes: 1, isTime: true, held: /T.*\d(?:\.\d+)?M/ },
] as const

// Spec: EX-4, EX-12
/** @purity pure */
function manualDurationOf(original: string, durationMinutes: number): string {
  const originalMinutes = minutesOfDuration(original)
  if (originalMinutes === durationMinutes) return original
  const text = original.trim()
  if (originalMinutes === null) return isoDurationTextOfMinutes(durationMinutes)
  const hasSeconds = /T.*\d(?:\.\d+)?S/.test(text)
  const heldAt = MANUAL_DURATION_UNITS.map((unit) => unit.held.test(text))
  const smallestHeld = heldAt.lastIndexOf(true)
  let remainingMinutes = durationMinutes
  let dayPart = ''
  let timePart = ''
  MANUAL_DURATION_UNITS.forEach(/** @purity non-pure */ (unit, at) => {
    const count = Math.floor(remainingMinutes / unit.minutes)
    const isAdded = !hasSeconds && at > smallestHeld && count > 0
    if (!heldAt[at] && !isAdded) return
    remainingMinutes -= count * unit.minutes
    if (unit.isTime) timePart += `${count}${unit.letter}`
    else dayPart += `${count}${unit.letter}`
  })
  if (hasSeconds) timePart += `${remainingMinutes * SECONDS_PER_MINUTE}S`
  if (dayPart === '' && timePart === '') return isoDurationTextOfMinutes(durationMinutes)
  return `P${dayPart}${timePart === '' ? '' : `T${timePart}`}`
}

const MINUTE_PRECISION = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/

// Spec: EX-4, EX-12, IMPS-907
/** @purity pure */
function manualDateOf(original: string, written: string): string {
  if (typeof written !== 'string') return original
  if (instantOf(original) === instantOf(written) && instantOf(written) !== null) return original
  if (MINUTE_PRECISION.test(original) && written.endsWith(':00')) return written.slice(0, original.length)
  return written
}

// Spec: EX-3, EX-11, EX-12, EX-29, EX-30, EX-34, EX-51
/** @purity pure */
function writtenTaskPassthrough(
  carried: Passthrough | undefined,
  progress: MspdiProgress,
  isPinned: boolean,
  isAssignedParent: boolean,
): Passthrough | undefined {
  if (carried === undefined) return undefined
  const kept = Object.fromEntries(Object.entries(carried).filter(([name]) =>
    !EXCLUDED_TASK_PASSTHROUGH_CHILDREN.has(name) && !(isPinned && PINNED_TASK_LEAVES.has(name))
    && !(isAssignedParent && name === 'Contact')))
  if (isPinned) {
    const start = kept['ManualStart']
    const finish = kept['ManualFinish']
    const duration = kept['ManualDuration']
    if (typeof start === 'string') kept['ManualStart'] = manualDateOf(start, progress.dates.start)
    if (typeof finish === 'string') kept['ManualFinish'] = manualDateOf(finish, progress.dates.finish)
    if (typeof duration === 'string' && progress.durations !== undefined) {
      kept['ManualDuration'] = manualDurationOf(duration, progress.durations.durationMinutes)
    }
  }
  return Object.keys(kept).length === 0 ? undefined : kept
}

// Spec: IMPS-362
/** @purity pure */
function writtenDependency(link: PredecessorLink): PlacedChild {
  const children = writtenChildren(PATHS.dependency, writtenColumns(link, LINK_COLUMNS), link.grs?.passthrough)
  return { element: { name: 'PredecessorLink', text: '', children } }
}

const CONTACT_MAX_CODE_POINTS = 255

export type SummaryContact =
  | { readonly hasAssignments: false }
  | { readonly hasAssignments: true; readonly text: string | undefined }

// Spec: EX-50
/** @purity pure */
export function contactOf(names: readonly string[]): string | undefined {
  const contactNames = names.filter((name) => name.trim().length > 0)
  if (contactNames.length === 0) return undefined
  return Array.from(contactNames.join(', ')).slice(0, CONTACT_MAX_CODE_POINTS).join('')
}

// Spec: EX-5, MR-4
/** @purity pure */
export function summaryContactOf(scheduleData: ScheduleData, resourceNames: ReadonlyMap<number, string | undefined>): SummaryContact {
  const held = (scheduleData.passthroughAssignments ?? [])
    .filter((row) => carriedIntegerOf(row.mspdiElement, 'TaskUID') === PROJECT_SUMMARY_UID
      && !isOmittedRow('Assignment', (name) => carriedIntegerOf(row.mspdiElement, name)))
  if (held.length === 0) return { hasAssignments: false }
  const names: string[] = []
  for (const { mspdiElement } of held) {
    const uid = carriedIntegerOf(mspdiElement, 'ResourceUID')
    if (uid === null) continue
    const name = resourceNames.get(uid)
    if (name !== undefined) names.push(name)
  }
  return { hasAssignments: true, text: contactOf(names) }
}

// Spec: MR-10
/** @purity pure */
function filePredecessorUidsOf(element: XmlElement): readonly number[] {
  return element.children.filter((child) => child.name === 'PredecessorLink')
    .map((child) => integerColumn(child, 'PredecessorUID')).filter((uid): uid is number => uid !== null)
}

// Spec: MR-10, RS-140
/** @purity pure */
function ringTaskUidsOf(tasks: readonly PlacedDraft[]): ReadonlySet<number> {
  const successorsOf = new Map<number, number[]>()
  const selfDependencies = new Set<number>()
  for (const { uid } of tasks) successorsOf.set(uid, [])
  for (const { uid, element } of tasks) {
    for (const predecessorUid of filePredecessorUidsOf(element)) {
      if (predecessorUid === uid) selfDependencies.add(uid)
      else successorsOf.get(predecessorUid)?.push(uid)
    }
  }
  return new Set([...ringMembersOf(tasks, successorsOf), ...selfDependencies])
}

// Spec: MR-10, RS-140
// Why: a ring of predecessor links refuses an MSPDI file; a GRS JSON document keeps such a ring for VC-1 to find.
/** @purity pure */
function predecessorCycleFault(tasks: readonly PlacedDraft[]): TaskStructureFault | null {
  const onRing = ringTaskUidsOf(tasks)
  const ring = tasks.filter(/** @purity pure */ (task) => onRing.has(task.uid))
  const first = ring[0]
  if (first === undefined) return null
  return {
    reason: 'predecessorCycle',
    fault: mspdiFault(`/${PATHS.task}[uid=${String(first.uid)}]`, `Task UID ${ring.map((task) => String(task.uid)).join(', ')} close a ring of predecessor links`),
    loopTaskNames: ring.map(/** @purity pure */ (task) => fileNameOf(task.element)),
  }
}

export interface MspdiAssignees {
  readonly parentUids: ReadonlySet<number>
  // Why: an assigned parent whose assignees have no name holds undefined, so its carried Contact is left out too (EX-50).
  readonly contactsByTaskUid: ReadonlyMap<number, string | undefined>
  readonly unitsPercentByAssignmentUid: ReadonlyMap<number, number>
  readonly nonWorkAssignments: ReadonlyMap<number, NonWorkAssignment>
  readonly workerlessMaterialTaskUids: ReadonlySet<number>
  readonly summaryContact: SummaryContact
}

// Spec: EX-50, AS-13, IMPS-2228
// Why: a name over the column's limit stays in passthrough as Name (IMPS-2228); the Contact still names that resource.
/** @purity pure */
function resourceNamesOf(scheduleData: ScheduleData): ReadonlyMap<number, string | undefined> {
  const resourceNames = new Map((scheduleData.resources ?? []).map(/** @purity pure */ (resource) => {
    const carried = resource.grs?.passthrough['Name']
    return [resource.uid, resource.name ?? (typeof carried === 'string' ? carried : undefined)] as const
  }))
  for (const { mspdiElement } of scheduleData.passthroughResources ?? []) {
    const uid = carriedIntegerOf(mspdiElement, 'UID')
    const name = mspdiElement['Name']
    if (uid !== null && typeof name === 'string' && !resourceNames.has(uid)) resourceNames.set(uid, name)
  }
  return resourceNames
}

const MATERIAL_RESOURCE = 0

// Spec: EX-14, EX-38, AT-87, AT-88
/** @purity pure */
export function isNonWorkResource(resource: Resource | undefined): boolean {
  return resource !== undefined && (resource.type === MATERIAL_RESOURCE || resource.isCostResource === true)
}

// Spec: EX-14, AS-13
/** @purity pure */
function assignmentsByTaskUidOf(
  scheduleData: ScheduleData,
  resourceNames: ReadonlyMap<number, string | undefined>,
): ReadonlyMap<number, ReadonlyMap<number, Assignment>> {
  const assignmentsByTaskUid = new Map<number, Map<number, Assignment>>()
  for (const assignment of scheduleData.assignments ?? []) {
    const { taskUid, resourceUid } = assignment
    if (taskUid === undefined || resourceUid === undefined || !resourceNames.has(resourceUid)) continue
    const assignments = assignmentsByTaskUid.get(taskUid) ?? new Map<number, Assignment>()
    if (!assignments.has(resourceUid)) assignments.set(resourceUid, assignment)
    assignmentsByTaskUid.set(taskUid, assignments)
  }
  return assignmentsByTaskUid
}

// Spec: EX-14, EX-41, EX-50, AS-13
/** @purity pure */
export function mspdiAssigneesOf(scheduleData: ScheduleData): MspdiAssignees {
  const parentUids = new Set((scheduleData.tasks ?? []).flatMap((task) => task.parentTaskUid === undefined ? [] : [task.parentTaskUid]))
  const resourceNames = resourceNamesOf(scheduleData)
  const contactsByTaskUid = new Map<number, string | undefined>()
  const unitsPercentByAssignmentUid = new Map<number, number>()
  const nonWorkResources = new Map((scheduleData.resources ?? []).filter(isNonWorkResource).map((resource) => [resource.uid, resource] as const))
  const nonWorkAssignments = new Map<number, NonWorkAssignment>()
  const workerlessMaterialTaskUids = new Set<number>()
  for (const [taskUid, assignments] of assignmentsByTaskUidOf(scheduleData, resourceNames)) {
    if (parentUids.has(taskUid)) {
      const names = [...assignments.keys()].flatMap((resourceUid) => resourceNames.get(resourceUid) ?? [])
      contactsByTaskUid.set(taskUid, contactOf(names))
      continue
    }
    const workers = [...assignments].flatMap(([resourceUid, assignment]) => nonWorkResources.has(resourceUid) ? [] : [assignment])
    const hasMaterial = [...assignments.keys()].some((resourceUid) => nonWorkResources.has(resourceUid) && nonWorkResources.get(resourceUid)?.isCostResource !== true)
    if (hasMaterial && workers.length === 0) workerlessMaterialTaskUids.add(taskUid)
    for (const [resourceUid, { uid }] of assignments) {
      const resource = nonWorkResources.get(resourceUid)
      if (resource !== undefined) nonWorkAssignments.set(uid, { isCost: resource.isCostResource === true, isCostAlone: !hasMaterial && workers.length === 0 })
    }
    const sharePercent = Math.floor(FULL_ASSIGNMENT_PERCENT / workers.length)
    const remainderPercent = FULL_ASSIGNMENT_PERCENT - sharePercent * workers.length
    const [primary] = workers
    for (const assignment of workers) {
      unitsPercentByAssignmentUid.set(assignment.uid, sharePercent + (assignment === primary ? remainderPercent : 0))
    }
  }
  return { parentUids, contactsByTaskUid, unitsPercentByAssignmentUid, nonWorkAssignments, workerlessMaterialTaskUids, summaryContact: summaryContactOf(scheduleData, resourceNames) }
}

const ASSIGNMENT_DATE_COLUMNS: ColumnPairs = [
  ['start', 'Start'], ['finish', 'Finish'], ['actualStart', 'ActualStart'], ['actualFinish', 'ActualFinish'],
]

// Spec: EX-38, EX-39, DV-22, DV-23, DV-24
/** @purity pure */
function writtenAssignmentColumns(progress: MspdiProgress, unitsPercent: number): PlacedChild[] {
  const named = [
    leaf('Units', String(unitsPercent / FULL_ASSIGNMENT_PERCENT)),
    ...writtenColumns(progress.dates, ASSIGNMENT_DATE_COLUMNS),
  ]
  const durations = progress.durations
  if (durations === undefined) return named
  return [
    ...named,
    leaf('ActualWork', workTextOf(durations.mspdiActualDurationMinutes, unitsPercent)),
    leaf('RemainingWork', workTextOf(durations.remainingDurationMinutes, unitsPercent)),
    leaf('Work', workTextOf(durations.durationMinutes, unitsPercent)),
  ]
}

// Spec: EX-14, EX-38, EX-41
/** @purity pure */
export function rebuiltAssignmentColumns(
  assignment: Assignment,
  assignees: MspdiAssignees,
  progress: MspdiProgress,
  within: WorkingCalendar,
): readonly PlacedChild[] | undefined {
  const nonWork = assignees.nonWorkAssignments.get(assignment.uid)
  if (nonWork !== undefined) {
    const values = nonWorkValuesOf(nonWork, progress, assignment.grs?.passthrough ?? {}, within)
    return values === undefined ? undefined : [...writtenColumns(progress.dates, ASSIGNMENT_DATE_COLUMNS), ...values.map(([name, text]) => leaf(name, text))]
  }
  const unitsPercent = assignees.unitsPercentByAssignmentUid.get(assignment.uid)
  return unitsPercent === undefined ? undefined : writtenAssignmentColumns(progress, unitsPercent)
}
