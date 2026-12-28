// File: DocumentCodec, MSPDI half: maps task elements to and from Task (tree place, actuals, stop, constraint, WBS).
// @unit      UF-273  (docs/spec/05-07-design.md, table T-075)
// @component DocumentCodec, layer Adapter (table T-062)
// @purity    pure

import { SETTINGS_CONSTANTS } from '../../entity/document-model/document-settings/document-settings'
import {
  actualInstantsOf,
  actualMinutesOf,
  blankTaskStyle,
  instantAfterWorkingMinutes,
  instantOf,
  instantOnSide,
  isoDurationTextOfMinutes,
  type MspdiElement,
  type Passthrough,
  plannedDurationMinutesOf,
  type PredecessorLink,
  type ScheduleData,
  startSideOf,
  type Task,
  tasksInTreeOrder,
  textOfInstant,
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
  type SlopeColumn,
  slopeColumnsByFieldId,
  slopeOfPassthrough,
  writtenSlopeValues,
} from './mspdi-slope-frames'
import { taskGroupsFromTasks, wbsRebuiltUids } from './mspdi-imported-task-groups'
import type { XmlElement } from './mspdi-xml'
import {
  carriedReading,
  carriedRowsOf,
  childOf,
  type ExportRun,
  grsOfPassthrough,
  type ImportRun,
  integerColumn,
  isProjectSummary,
  isTrue,
  leaf,
  LINK_COLUMNS,
  minutesOfDuration,
  notice,
  optionalLeaf,
  outlineBaseOf,
  PATHS,
  readColumns,
  rowsFromRoot,
  type RowsReading,
  scheduleDatesForCounting,
  splicedRows,
  type SummaryTarget,
  summaryTargetOf,
  TASK_COLUMNS,
  TASK_REBUILT,
  TASKS_ELEMENT,
  textColumn,
  writtenColumns,
} from './mspdi-codec'

// Section: tasks

interface TasksReading extends RowsReading<Task> {
  readonly outlineBase: number
  readonly taskGroups: NonNullable<ScheduleData['taskGroups']>
}

interface TaskDraft {
  readonly row: Omit<Task, 'grs'> & { readonly grs: Omit<Task['grs'], 'taskGroupId'> }
  readonly uid: number
}

interface TaskTree {
  readonly levels: number[]
  readonly uids: number[]
}

// Spec: DF-3, FR-021, MR-4, FR-058, IMPS-874, IMPS-914, IMPS-1975, IMPS-1976
/** @purity pure */
export function tasksFromRoot(root: XmlElement, run: ImportRun): TasksReading {
  const collection = childOf(root, TASKS_ELEMENT)
  if (collection === null) return { rows: [], carried: [], outlineBase: 1, taskGroups: [] }
  const outlineBase = outlineBaseOf(collection)
  const ofFile: TaskColumnsOfFile = { slopeColumns: slopeColumnsByFieldId(root), summaryTarget: summaryTargetOf(root) }
  const tree: TaskTree = { levels: [], uids: [] }
  const drafts = rowsFromRoot<TaskDraft['row']>(root, TASKS_ELEMENT, PATHS.task, run, /** @purity non-pure */ (element, path) => {
    // Why: the summary is not stacked on levels, so the file's OutlineLevel 1 tasks find no parent.
    if (isTrue(element, 'IsNull') || isProjectSummary(element)) return { kind: 'carried' }
    const draft = taskDraftOf(element, path, ofFile)
    if (draft === null) return carriedReading(element, 'a task')
    return { kind: 'row', uid: draft.uid, row: placedInTree(draft, integerColumn(element, 'OutlineLevel'), outlineBase, tree) }
  })
  const groups = taskGroupsFromTasks(drafts.rows, SETTINGS_CONSTANTS.maxGroupDepth)
  const rows = drafts.rows.map((draft): Task => ({
    ...draft,
    grs: { ...draft.grs, taskGroupId: groups.taskGroupIdOfTask.get(draft.uid) ?? '' },
  }))
  return { rows, carried: drafts.carried, outlineBase, taskGroups: groups.taskGroups }
}

/** @purity pure */
function placedInTree(draft: TaskDraft, level: number | null, outlineBase: number, tree: TaskTree): TaskDraft['row'] {
  const shifted = level === null ? 1 : level - outlineBase + 1
  const depth = shifted < 1 ? 1 : shifted
  const parentIndex = lastIndexShallowerThan(tree.levels, depth)
  const parentTaskUid = parentIndex === null ? undefined : tree.uids[parentIndex]
  const siblingIndex = countOfChildrenSoFar(tree.levels, parentIndex, depth)
  tree.levels.push(depth)
  tree.uids.push(draft.uid)
  return { ...draft.row, ...(parentTaskUid === undefined ? {} : { parentTaskUid }), siblingIndex }
}

/** @purity pure */
function lastIndexShallowerThan(levels: readonly number[], depth: number): number | null {
  for (let index = levels.length - 1; index >= 0; index -= 1) {
    const level = levels[index]
    if (level !== undefined && level < depth) return index
  }
  return null
}

/** @purity pure */
function countOfChildrenSoFar(levels: readonly number[], parentIndex: number | null, depth: number): number {
  let counted = 0
  const from = parentIndex === null ? 0 : parentIndex + 1
  for (let index = from; index < levels.length; index += 1) {
    const level = levels[index]
    if (level === undefined) continue
    if (level < depth) break
    if (level === depth) counted += 1
  }
  return counted
}

interface TaskColumnsOfFile {
  readonly slopeColumns: ReadonlyMap<number, SlopeColumn>
  readonly summaryTarget: SummaryTarget
}

// Spec: IMPS-418, IMPS-419, IMPS-478, IMPS-479, EX-5, AT-24, AT-28, AT-29
// Why: only an empty row (EX-5) is carried whole; a named row without a start or finish stays for FR-023 to refuse (RS-81).
/** @purity pure */
function taskDraftOf(element: XmlElement, path: string, ofFile: TaskColumnsOfFile): TaskDraft | null {
  const columns = readColumns(element, 'Task', TASK_COLUMNS)
  const { uid, name, start, finish } = columns.values
  const isEmptyRow = typeof start !== 'string' && typeof finish !== 'string' && (typeof name !== 'string' || name === '')
  if (typeof uid !== 'number' || isEmptyRow) return null
  const links = linksOfTask(element, ofFile.summaryTarget)
  const read = withImportedOutlineNumber(passthroughOf(element, path, [...columns.consumed, ...TASK_REBUILT]), element)
  const withLinks = links.carried.length === 0 ? read : { ...read, PredecessorLink: links.carried }
  const slope = slopeOfPassthrough(withLinks, ofFile.slopeColumns)
  const { passthrough, ...slopes } = slope
  return {
    uid,
    row: {
      ...(columns.values as Pick<Task, 'uid' | 'start' | 'finish'>),
      ...(links.predecessorLinks.length === 0 ? {} : { predecessorLinks: links.predecessorLinks }),
      // Why: no MSPDI element holds a look, so every Task holds the blank style (IV-23).
      grs: {
        ...slopes,
        style: blankTaskStyle(columns.values['milestone'] === true),
        ...(passthrough === undefined ? {} : { passthrough }),
      },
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
}

// Spec: MR-4, IMPS-362, DF-4, IMPS-345
/** @purity pure */
function linksOfTask(element: XmlElement, summaryTarget: SummaryTarget): LinksReading {
  const predecessorLinks: PredecessorLink[] = []
  const carried: MspdiElement[] = []
  for (const child of element.children) {
    if (child.name !== 'PredecessorLink') continue
    const columns = readColumns(child, 'PredecessorLink', LINK_COLUMNS)
    const isHeld = typeof columns.values['predecessorUid'] === 'number' && typeof columns.values['type'] === 'number'
    if (summaryTarget(child, 'PredecessorUID') || !isHeld) {
      carried.push(...[mspdiElementOf(child, PATHS.dependency)].filter((one) => one !== undefined))
      continue
    }
    const passthrough = passthroughOf(child, PATHS.dependency, columns.consumed)
    predecessorLinks.push({ ...columns.values, ...grsOfPassthrough(passthrough) } as PredecessorLink)
  }
  return { predecessorLinks, carried }
}

type WorkingCalendar = ReturnType<typeof workingCalendarOf>

// Spec: FR-011, AT-141
/** @purity pure */
function stopCountedFrom(task: Task, within: WorkingCalendar, run: ImportRun): string | undefined {
  const start = instantOnSide(within, task.actualStart, startSideOf(task))
  if (task.actualFinish !== undefined || start === null) return undefined
  const at = `/Project/Tasks/Task[uid=${task.uid}]`
  const carried = task.grs.passthrough?.['ActualDuration']
  const minutes = minutesOfActualDuration(typeof carried === 'string' ? carried : null, at, run)
  if (minutes === null) return undefined
  try {
    return textOfInstant(instantAfterWorkingMinutes(within, start, minutes))
  } catch (why) {
    run.notices.push(notice(`${at}/Stop`, `could not be counted: ${why instanceof Error ? why.message : String(why)}`))
    return undefined
  }
}

// Spec: IMPS-420, IMPS-423
/** @purity non-pure */
export function withStopsFromActualDurations(scheduleData: ScheduleData, run: ImportRun): ScheduleData {
  if (scheduleData.tasks === undefined) return scheduleData
  const { workingCalendar, taskWithDatesAsRead } = scheduleDatesForCounting(scheduleData)
  const tasks = scheduleData.tasks.map(/** @purity non-pure */ (task) => {
    if (task.stop !== undefined) return task
    const stop = stopCountedFrom(taskWithDatesAsRead(task), workingCalendar, run)
    return stop === undefined ? task : withStopCountedFrom({ ...task, stop })
  })
  return { ...scheduleData, tasks }
}

// Spec: IMPS-423, GK-2
// Why: the stop stays unwritten only while the ActualDuration it was counted from is still carried unchanged.
/** @purity pure */
function withStopCountedFrom(task: Task): Task {
  const passthrough = { ...task.grs.passthrough, [GRS_NOTE_KEYS.stopCountedFrom]: task.grs.passthrough?.['ActualDuration'] ?? '' }
  return { ...task, grs: { ...task.grs, passthrough } }
}

// Spec: IMPS-756, FR-303
/** @purity pure */
function minutesOfActualDuration(raw: string | null, at: string, run: ImportRun): number | null {
  if (raw === null || raw.trim() === '') return null
  const minutes = minutesOfDuration(raw)
  if (minutes === null) {
    run.notices.push(notice(`${at}/ActualDuration`, `is not a length this reader measures: ${raw}`))
    return null
  }
  return Math.round(minutes)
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
  readonly run: ExportRun
}

/** @purity pure */
export function writtenTasks(scheduleData: ScheduleData, frames: readonly ClaimedFrame[], run: ExportRun): readonly XmlElement[] {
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
    run,
  }
  const rows = ordered.map((task, index) => ({ uid: task.uid, element: writtenTask(task, index, writing) }))
  return splicedRows(rows, carriedRowsOf(scheduleData.passthroughTasks, 'precedingTaskUid'), PATHS.task, run)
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
function writtenTask(task: Task, index: number, writing: TaskWriting): XmlElement {
  const slope = writtenSlopeValues(task, writing.frames)
  const named: PlacedChild[] = [
    ...writtenTaskColumns(task),
    // Why: ID, OutlineNumber, OutlineLevel and Summary are values of the order and the tree, not of the task (EX-2).
    leaf('ID', String(index + writing.base)),
    ...optionalLeaf('OutlineNumber', writing.numbers.get(task.uid)),
    ...optionalLeaf('OutlineLevel', writing.outlineLevels.get(task.uid)),
    leaf('Summary', writing.hasChildren.has(task.uid) ? '1' : '0'),
    ...writtenActualDuration(task, writing.within, writing.run),
    ...(task.predecessorLinks ?? []).map(writtenDependency),
    ...slope.appended,
    ...writtenConstraintOfGrs(task, writing),
  ]
  const carried = withRebuiltWbs(writtenTaskPassthrough(slope.passthrough, writing), task.uid, writing)
  return { name: 'Task', text: '', children: writtenChildren(PATHS.task, named, carried) }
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
  return writtenColumns(task, isStopCounted ? TASK_COLUMNS.filter(([column]) => column !== 'stop') : TASK_COLUMNS)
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
function writtenConstraintOfGrs(task: Task, writing: TaskWriting): PlacedChild[] {
  if (!isGrsSourced(writing.scheduleData) || instantOf(task.start) === null || instantOf(task.finish) === null) return []
  const constraint = [leaf('ConstraintType', MUST_START_ON), leaf('ConstraintDate', task.start)]
  if (task.grs.passthrough?.['Duration'] !== undefined) return constraint
  try {
    const minutes = plannedDurationMinutesOf(writing.within, task)
    return minutes === null ? constraint : [...constraint, leaf('Duration', isoDurationTextOfMinutes(minutes))]
  } catch (why) {
    writing.run.notices.push(notice(
      `/Project/Tasks/Task[uid=${task.uid}]/Duration`,
      `could not be counted: ${why instanceof Error ? why.message : String(why)}`,
    ))
    return constraint
  }
}

/** @purity pure */
function withoutKeys(passthrough: Passthrough, names: readonly string[]): Passthrough | undefined {
  const kept = Object.fromEntries(Object.entries(passthrough).filter(([name]) => !names.includes(name)))
  return Object.keys(kept).length === 0 ? undefined : kept
}

// Spec: IMPS-416, IMPS-393, IMPS-394
/** @purity pure */
function writtenActualDuration(task: Task, within: WorkingCalendar, run: ExportRun): PlacedChild[] {
  if (task.grs.passthrough?.['ActualDuration'] !== undefined) return []
  const actual = actualInstantsOf(within, task)
  if (actual === null) return []
  try {
    return [leaf('ActualDuration', isoDurationTextOfMinutes(actualMinutesOf(within, actual[0], actual[1])))]
  } catch (why) {
    run.notices.push(notice(
      `/Project/Tasks/Task[uid=${task.uid}]/ActualDuration`,
      `could not be counted: ${why instanceof Error ? why.message : String(why)}`,
    ))
    return []
  }
}

// Spec: IMPS-362
/** @purity pure */
function writtenDependency(link: PredecessorLink): PlacedChild {
  const children = writtenChildren(PATHS.dependency, writtenColumns(link, LINK_COLUMNS), link.grs?.passthrough)
  return { element: { name: 'PredecessorLink', text: '', children } }
}
