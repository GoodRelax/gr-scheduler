// File: DocumentCodec, MSPDI half: maps task elements to and from Task (tree place, actuals, stop, constraint, WBS).
// @unit      UF-273  (docs/spec/05-07-design.md, table T-075)
// @component DocumentCodec, layer Adapter (table T-062)
// @purity    pure

import { SETTINGS_CONSTANTS } from '../../entity/document-model/document-settings/document-settings'
import {
  actualInstantsOf,
  actualMinutesOf,
  blankTaskStyle,
  type BaselineTask,
  instantOf,
  isoDurationTextOfMinutes,
  type MspdiElement,
  type Passthrough,
  plannedDurationMinutesOf,
  type PredecessorLink,
  type ScheduleData,
  type Task,
  tasksInTreeOrder,
  workingCalendarOf,
} from '../../entity/document-model/schedule/schedule'
import {
  GRS_NOTE_KEYS,
  mspdiElementOf,
  passthroughOf,
  type PlacedChild,
  writtenChildren,
} from './mspdi-child-placement'
import {
  type ClaimedFrame,
  slopeColumnsByFieldId,
  slopeOfPassthrough,
  writtenSlopeValues,
} from './mspdi-slope-frames'
import { taskGroupsFromTasks, wbsRebuiltUids } from './mspdi-imported-task-groups'
import { mspdiFault, type XmlElement } from './mspdi-xml'
import { baselineDatesOf, taskProgressOf, type MspdiCalendar } from './mspdi-progress-reading'
import type { SkippedPredecessorLink } from '../../use-case/import-document/import-document'
import {
  carriedReading,
  carriedRowsOf,
  childOf,
  type ColumnsReading,
  grsOfPassthrough,
  integerColumn,
  isProjectSummary,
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
  readColumns,
  rowsFromRoot,
  type RowsReading,
  splicedRows,
  type SummaryTarget,
  summaryTargetOf,
  TASK_COLUMNS,
  TASK_PLAN_COLUMNS,
  TASK_REBUILT,
  type TaskStructureFault,
  TASKS_ELEMENT,
  textColumn,
  writtenColumns,
  type WrittenElements,
} from './mspdi-codec'

// Section: tasks

interface TasksReading extends RowsReading<Task>, MspdiExclusions {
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
}

const ROOT_DEPTH = 1
const PREVIOUS_PLAN_NUMBER = 0

// Spec: MR-4, MR-11, MR-14, MR-15, MR-16, MR-18
/** @purity pure */
export function tasksFromRoot(root: XmlElement, calendar: MspdiCalendar): TasksReading | TaskStructureFault {
  const collection = childOf(root, TASKS_ELEMENT)
  const outlineBase = collection === null ? ROOT_DEPTH : outlineBaseOf(collection)
  const drafts = rowsFromRoot<TaskDraft>(root, TASKS_ELEMENT, PATHS.task, taskDraftOf)
  const placed = rowsPlacedInTree(drafts.rows, outlineBase)
  if ('fault' in placed) return placed
  const accepted = withStopsFromActualDurations(placed, calendar)
  if ('fault' in accepted) return accepted
  const groups = taskGroupsFromTasks(accepted.rows.map(({ row }) => row), SETTINGS_CONSTANTS.maxGroupDepth)
  const acceptedUids = new Set(accepted.rows.map(({ row }) => row.uid))
  const summaryTarget = summaryTargetOf(root)
  const slopeColumns = slopeColumnsByFieldId(root)
  const rows: Task[] = []
  const baselineTasks: BaselineTask[] = []
  const skippedPredecessorLinks: SkippedPredecessorLink[] = []
  for (const { draft, row } of accepted.rows) {
    const links = linksOfTask(draft.element, summaryTarget, acceptedUids, row.name)
    for (const skippedLink of links.skippedPredecessorLinks) skippedPredecessorLinks.push(skippedLink)
    const baselines = baselinesOfTask(draft.element, row, calendar)
    if (baselines.baselineTask !== undefined) baselineTasks.push(baselines.baselineTask)
    const carried = passthroughOf(draft.element, PATHS.task, [...draft.columns.consumed, ...TASK_REBUILT])
    const read = withImportedOutlineNumber(carried, draft.element)
    const withLinks = links.carried.length === 0 ? read : { ...read, PredecessorLink: links.carried }
    const withBaselines = baselines.carried.length === 0 ? withLinks : { ...withLinks, Baseline: baselines.carried }
    const slope = slopeOfPassthrough(withBaselines, slopeColumns)
    const { passthrough, ...slopes } = slope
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
  }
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

// Spec: MR-4, MR-11, EX-5
/** @purity pure */
function taskDraftOf(element: XmlElement) {
  if (isTrue(element, 'IsNull') || isProjectSummary(element)) return { kind: 'carried' } as const
  const columns = readColumns(element, 'Task', TASK_PLAN_COLUMNS)
  const { uid, name, start, finish } = columns.values
  const isEmptyRow = typeof start !== 'string' && typeof finish !== 'string' && (typeof name !== 'string' || name === '')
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
    if (depth > ROOT_DEPTH && (parent === undefined || parent.depth + 1 !== depth)) {
      return { reason: 'missingParentTask', fault: mspdiFault(at, `no parent at outline depth ${depth - 1}`) }
    }
    rows.push({ ...draft, ...(parent === undefined ? {} : { parentTaskUid: parent.uid }) })
    ancestors.push({ uid, depth })
  }
  return rows
}

// Spec: MR-5, MR-7, MR-11, MR-14, MR-15, IMPS-393
/** @purity pure */
export function withStopsFromActualDurations(
  drafts: readonly PlacedDraft[],
  calendar: MspdiCalendar,
): AcceptedTasks | TaskStructureFault {
  const rows: AcceptedTask[] = []
  const notices: MspdiNotice[] = []
  const excludedTaskUids = new Set<number>()
  const droppedTaskNames: (string | null)[] = []
  const siblingCounts = new Map<number | undefined, number>()
  for (const draft of drafts) {
    const { uid, element, columns, parentTaskUid } = draft
    const { start, finish, name, deadline } = columns.values
    const at = `/${PATHS.task}[uid=${uid}]`
    const actualDuration = minutesOfActualDuration(textColumn(element, 'ActualDuration'), at)
    notices.push(...actualDuration.notices)
    const progress = typeof start !== 'string' || typeof finish !== 'string' ? undefined : taskProgressOf({
      start,
      finish,
      deadline: typeof deadline === 'string' ? deadline : undefined,
      isMilestone: columns.values['milestone'] === true,
      actualStart: textColumn(element, 'ActualStart'),
      actualFinish: textColumn(element, 'ActualFinish'),
      stop: textColumn(element, 'Stop'),
      actualDurationMinutes: actualDuration.minutes ?? 0,
      completionPercent: integerColumn(element, 'PercentComplete'),
      resumeText: () => textColumn(element, 'Resume'),
    }, calendar)
    if (progress === undefined || typeof start !== 'string' || typeof finish !== 'string') {
      excludedTaskUids.add(uid)
      droppedTaskNames.push(typeof name === 'string' ? name : null)
      continue
    }
    if (parentTaskUid !== undefined && excludedTaskUids.has(parentTaskUid)) {
      return {
        reason: 'missingParentTask',
        fault: mspdiFault(at, `parent Task UID ${parentTaskUid} was excluded`),
      }
    }
    const siblingIndex = siblingCounts.get(parentTaskUid) ?? 0
    siblingCounts.set(parentTaskUid, siblingIndex + 1)
    rows.push({
      draft,
      row: {
        ...columns.values,
        uid,
        start,
        finish,
        ...progress,
        ...(parentTaskUid === undefined ? {} : { parentTaskUid }),
        siblingIndex,
      },
    })
  }
  return { rows, notices, excludedTaskUids, droppedTaskNames }
}

interface BaselinesReading {
  readonly baselineTask?: BaselineTask
  readonly carried: readonly MspdiElement[]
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
  if (dates === undefined) return { carried }
  return {
    carried,
    baselineTask: {
      uid: task.uid,
      ...(task.name === undefined ? {} : { name: task.name }),
      ...dates,
    },
  }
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

// Spec: MR-4, MR-15, MR-18, RS-121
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

type WorkingCalendar = ReturnType<typeof workingCalendarOf>

interface ActualDurationReading {
  readonly minutes: number | null
  readonly notices: readonly MspdiNotice[]
}

// Spec: MR-7, IMPS-756, IMPS-765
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
  readonly hasChildren: ReadonlySet<number>
  readonly frames: readonly ClaimedFrame[]
  readonly within: WorkingCalendar
}

interface WrittenTask {
  readonly element: XmlElement
  readonly notices: readonly MspdiNotice[]
}

interface WrittenChildren {
  readonly children: readonly PlacedChild[]
  readonly notices: readonly MspdiNotice[]
}

const NOTHING_WRITTEN: WrittenChildren = { children: [], notices: [] }

/** @purity pure */
export function writtenTasks(scheduleData: ScheduleData, frames: readonly ClaimedFrame[]): WrittenElements {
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
    hasChildren: new Set(ordered.flatMap((task) => (task.parentTaskUid === undefined ? [] : [task.parentTaskUid]))),
    frames,
    within: workingCalendarOf(scheduleData),
  }
  const rows = ordered.map((task, index) => ({ uid: task.uid, ...writtenTask(task, index, writing) }))
  const spliced = splicedRows(rows, carriedRowsOf(scheduleData.passthroughTasks, 'precedingTaskUid'), PATHS.task)
  return { elements: spliced.elements, notices: [...rows.flatMap((row) => row.notices), ...spliced.notices] }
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

// Spec: IMPS-1976
// Why: GRS writes these for a grs document and would write each twice if a merged task carried them too.
const CONSTRAINT_LEAVES: readonly string[] = ['ConstraintType', 'ConstraintDate']

/** @purity pure */
function isGrsSourced(scheduleData: ScheduleData): boolean {
  return (scheduleData.sourceFormat ?? 'grs') === 'grs'
}

/** @purity pure */
function writtenTask(task: Task, index: number, writing: TaskWriting): WrittenTask {
  const slope = writtenSlopeValues(task, writing.frames)
  const actual = writtenActualDuration(task, writing.within)
  const constraint = writtenConstraintOfGrs(task, writing)
  const named: PlacedChild[] = [
    ...writtenTaskColumns(task),
    // Why: ID, OutlineNumber, OutlineLevel and Summary are values of the order and the tree, not of the task (EX-2).
    leaf('ID', String(index + writing.base)),
    ...optionalLeaf('OutlineNumber', writing.numbers.get(task.uid)),
    ...optionalLeaf('OutlineLevel', writing.outlineLevels.get(task.uid)),
    leaf('Summary', writing.hasChildren.has(task.uid) ? '1' : '0'),
    ...actual.children,
    ...(task.predecessorLinks ?? []).map(writtenDependency),
    ...slope.appended,
    ...constraint.children,
  ]
  const carried = withRebuiltWbs(writtenTaskPassthrough(slope.passthrough, writing), task.uid, writing)
  return {
    element: { name: 'Task', text: '', children: writtenChildren(PATHS.task, named, carried) },
    notices: [...actual.notices, ...constraint.notices],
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

// Spec: IMPS-410, IMPS-422, IMPS-423
/** @purity pure */
function writtenTaskColumns(task: Task): PlacedChild[] {
  const countedFrom = task.grs.passthrough?.[GRS_NOTE_KEYS.stopCountedFrom]
  const isStopCounted = countedFrom !== undefined && countedFrom === (task.grs.passthrough?.['ActualDuration'] ?? '')
  return writtenColumns(task, isStopCounted ? TASK_COLUMNS.filter(([column]) => column !== 'actualStop') : TASK_COLUMNS)
}

// Spec: IMPS-1976, EX-18
// Why: a note ('#') is never left out here by name; the writer leaves every note out by its first character.
/** @purity pure */
function writtenTaskPassthrough(carried: Passthrough | undefined, writing: TaskWriting): Passthrough | undefined {
  if (carried === undefined || !isGrsSourced(writing.scheduleData)) return carried
  return withoutKeys(carried, CONSTRAINT_LEAVES)
}

const MUST_START_ON = '2'

// Spec: EX-11, EX-12, DV-8
// Why: a document read from MSPDI gets these when a task is edited, never on write (EX-2).
/** @purity pure */
function writtenConstraintOfGrs(task: Task, writing: TaskWriting): WrittenChildren {
  if (!isGrsSourced(writing.scheduleData) || instantOf(task.start) === null || instantOf(task.finish) === null) return NOTHING_WRITTEN
  const constraint = [leaf('ConstraintType', MUST_START_ON), leaf('ConstraintDate', task.start)]
  if (task.grs.passthrough?.['Duration'] !== undefined) return { children: constraint, notices: [] }
  try {
    const minutes = plannedDurationMinutesOf(writing.within, task)
    return { children: minutes === null ? constraint : [...constraint, leaf('Duration', isoDurationTextOfMinutes(minutes))], notices: [] }
  } catch (why) {
    const told = notice(
      `/Project/Tasks/Task[uid=${task.uid}]/Duration`,
      `could not be counted: ${why instanceof Error ? why.message : String(why)}`,
    )
    return { children: constraint, notices: [told] }
  }
}

/** @purity pure */
function withoutKeys(passthrough: Passthrough, names: readonly string[]): Passthrough | undefined {
  const kept = Object.fromEntries(Object.entries(passthrough).filter(([name]) => !names.includes(name)))
  return Object.keys(kept).length === 0 ? undefined : kept
}

// Spec: IMPS-416, IMPS-393, IMPS-394
/** @purity pure */
function writtenActualDuration(task: Task, within: WorkingCalendar): WrittenChildren {
  if (task.grs.passthrough?.['ActualDuration'] !== undefined) return NOTHING_WRITTEN
  const actual = actualInstantsOf(within, task)
  if (actual === null) return NOTHING_WRITTEN
  try {
    return { children: [leaf('ActualDuration', isoDurationTextOfMinutes(actualMinutesOf(within, actual[0], actual[1])))], notices: [] }
  } catch (why) {
    const told = notice(
      `/Project/Tasks/Task[uid=${task.uid}]/ActualDuration`,
      `could not be counted: ${why instanceof Error ? why.message : String(why)}`,
    )
    return { children: [], notices: [told] }
  }
}

// Spec: IMPS-362
/** @purity pure */
function writtenDependency(link: PredecessorLink): PlacedChild {
  const children = writtenChildren(PATHS.dependency, writtenColumns(link, LINK_COLUMNS), link.grs?.passthrough)
  return { element: { name: 'PredecessorLink', text: '', children } }
}
