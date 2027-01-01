// File: EditDocument: Runs the Task commands of table T-108 against the document.
// @unit      UF-11   (docs/spec/05-07-design.md, table T-075)
// @component EditDocument, layer UseCase (table T-062)
// @purity    pure

import { TEXT_COLUMN_LENGTHS, codePointCountOf, type Document } from '../../entity/document-model/document/document'
import { SETTINGS_CONSTANTS } from '../../entity/document-model/document-settings/document-settings'
import type { RememberedActual } from '../../entity/document-model/screen-state/screen-state'
import {
  plannedInstantsOf,
  compareDays,
  dayOf,
  instantOf,
  isPlanReversed,
  taskByUid,
  withPredecessorLinks,
  workingCalendarOf,
  type CalendarDay,
  type Task,
  type TaskStyle,
  type WorkingCalendar,
} from '../../entity/document-model/schedule/schedule'
import type { EditResult, Refusal } from './edit-document'
import {
  acceptedEdit,
  editedRecord,
  hyperlinkRefusals,
  isCommandDateTime,
  isCommandDay,
  isSameValue,
  listsOf,
  refusedEdit,
  reject,
  unwrittenEditRefusal,
  setGroupsOf,
  withCarriedPositionsKept,
  withScheduleData,
} from './edit-document'
import { commentBoxesReleasedFrom, NO_DRAWN_TIPS, type DrawnTipLanePercents } from './edit-annotation'
import { documentWithTableWindowsKept, type SettingsLimits } from './edit-document-settings'
import { taskGroupsReleasedFrom, tasksRankedByTheTaskGroupTree, wbsSubtreesOf } from './edit-task-group'
import { createTask } from './task-create'
import { pasteTasks } from './task-paste'
import {
  actualOrderRefusalOf,
  beginTaskActual,
  switchTaskToNextProgressStatusInDocument,
  planDatesEdited,
  setTaskProgressStatus,
} from './task-plan-actual'
import { editTaskStyle, slopeRefusals } from './task-appearance'
import { editTaskNotes } from './edit-task-notes'

export { switchTaskToNextProgressStatus, type CycleSurroundings, type CycledPlanActual } from './task-plan-actual'

// Spec: T-108
export type TaskCommandOf<K extends TaskCommand['type']> = Extract<TaskCommand, { readonly type: K }>

// Spec: AT-100
export type TaskShape = NonNullable<TaskStyle['taskShape']>

// Spec: AT-101
export type MilestoneShape = NonNullable<TaskStyle['milestoneShape']>

// Spec: T-019, CM-13
export type ProgressStatusPlacement = Omit<TaskCommandOf<'setTaskProgressStatus'>, 'type' | 'taskUid'>

export type ActualGrabHold = TaskCommandOf<'beginTaskActual'>['grabbedPoint']

// <generated -- do not edit by hand>
// From docs/spec/_source/document-commands.json (table T-108, TaskCommand).
// Spec: T-108
export interface PastePlacement {
  readonly shiftMinutes: number
  readonly taskGroupIdBySourceTaskUid: Readonly<Record<number, string>>
}

// Spec: T-108
export interface NotesReplacement {
  readonly oldText: string
  readonly newText: string
}

// Spec: T-108, CM-105
export interface EditTaskSet {
  readonly name?: NonNullable<Task['name']>
  readonly notes?: NonNullable<Task['notes']>
  readonly grs?: {
    readonly aiUsageNote?: NonNullable<NonNullable<Task['grs']>['aiUsageNote']>
    readonly startSlopeElapsedMinutes?: NonNullable<NonNullable<Task['grs']>['startSlopeElapsedMinutes']>
    readonly finishSlopeElapsedMinutes?: NonNullable<NonNullable<Task['grs']>['finishSlopeElapsedMinutes']>
  }
  readonly start?: NonNullable<Task['start']>
  readonly finish?: NonNullable<Task['finish']>
  readonly deadline?: NonNullable<Task['deadline']>
  readonly parentTaskUid?: NonNullable<Task['parentTaskUid']>
  readonly hyperlinkAddress?: NonNullable<Task['hyperlinkAddress']>
  readonly hyperlink?: NonNullable<Task['hyperlink']>
}
export type EditTaskClear =
  | '/name'
  | '/notes'
  | '/grs/aiUsageNote'
  | '/deadline'
  | '/parentTaskUid'
  | '/hyperlinkAddress'
  | '/hyperlink'
  | '/grs/startSlopeElapsedMinutes'
  | '/grs/finishSlopeElapsedMinutes'
export const EDIT_TASK_CLEARS: readonly EditTaskClear[] = [
  '/name',
  '/notes',
  '/grs/aiUsageNote',
  '/deadline',
  '/parentTaskUid',
  '/hyperlinkAddress',
  '/hyperlink',
  '/grs/startSlopeElapsedMinutes',
  '/grs/finishSlopeElapsedMinutes',
]

// Spec: T-108, CM-106
export interface EditTaskStyleSet {
  readonly taskShape?: NonNullable<TaskStyle['taskShape']>
  readonly milestoneShape?: NonNullable<TaskStyle['milestoneShape']>
  readonly fill?: NonNullable<TaskStyle['fill']>
  readonly stroke?: NonNullable<TaskStyle['stroke']>
}
export type EditTaskStyleClear = '/fill' | '/stroke'
export const EDIT_TASK_STYLE_CLEARS: readonly EditTaskStyleClear[] = ['/fill', '/stroke']

// Spec: T-108
export type TaskCommand =
  | {
      readonly type: 'createTask'
      readonly taskShape?: NonNullable<TaskStyle['taskShape']>
      readonly milestoneShape?: NonNullable<TaskStyle['milestoneShape']>
      readonly start: NonNullable<Task['start']>
      readonly finish: NonNullable<Task['finish']>
      readonly taskGroupId: NonNullable<NonNullable<Task['grs']>['taskGroupId']>
    }
  | { readonly type: 'deleteTask'; readonly taskUid: NonNullable<Task['uid']> }
  | {
      readonly type: 'pasteTasks'
      readonly sourceTaskUids: readonly NonNullable<Task['uid']>[]
      readonly placement?: PastePlacement
    }
  | {
      readonly type: 'editTask'
      readonly taskUid: NonNullable<Task['uid']>
      readonly set?: EditTaskSet
      readonly clear?: readonly EditTaskClear[]
    }
  | {
      readonly type: 'editTaskNotes'
      readonly taskUid: NonNullable<Task['uid']>
      readonly prependedText?: string
      readonly appendedText?: string
      readonly replacements?: readonly NotesReplacement[]
    }
  | {
      readonly type: 'setTaskProgressStatus'
      readonly taskUid: NonNullable<Task['uid']>
      readonly progressStatus: 'notStarted' | 'inProgress' | 'suspendedWithResumeDate' | 'suspendedWithoutResumeDate' | 'finished'
      readonly actualStart?: NonNullable<Task['actualStart']>
      readonly actualStop?: NonNullable<Task['actualStop']>
      readonly plannedResume?: NonNullable<Task['plannedResume']>
      readonly actualFinish?: NonNullable<Task['actualFinish']>
    }
  | {
      readonly type: 'beginTaskActual'
      readonly taskUid: NonNullable<Task['uid']>
      readonly grabbedPoint: 'barDummyStart' | 'barDummyFinish' | 'milestoneDummy' | 'arrowDummyStart' | 'arrowDummyFinish'
      readonly releasedPlace: { readonly start: string; readonly finish: string }
      readonly snapMinutes: number
    }
  | {
      readonly type: 'switchTaskToNextProgressStatus'
      readonly taskUid: NonNullable<Task['uid']>
      readonly actualToRestore?: RememberedActual
      readonly snapMinutes?: number
    }
  | {
      readonly type: 'moveTaskToTaskGroup'
      readonly taskUid: NonNullable<Task['uid']>
      readonly taskGroupId: NonNullable<NonNullable<Task['grs']>['taskGroupId']>
    }
  | {
      readonly type: 'editTaskStyle'
      readonly taskUid: NonNullable<Task['uid']>
      readonly set?: EditTaskStyleSet
      readonly clear?: readonly EditTaskStyleClear[]
    }

// Spec: T-108
// Why: another component declares these shapes; their field names are held against table T-108 here.
type SameFieldNames<TValue, TNames extends PropertyKey> = [keyof TValue] extends [TNames]
  ? ([TNames] extends [keyof TValue] ? true : false)
  : false
const SHAPE_FIELDS_MATCH: [
  SameFieldNames<RememberedActual, 'actualStart' | 'actualFinish' | 'actualStop'>,
] = [true]
void SHAPE_FIELDS_MATCH
// </generated>


/** @purity pure */
export function withTask(document: Document, next: Task): Document {
  const before = listsOf(document.scheduleData).tasks
  const at = before.findIndex((one) => one.uid === next.uid)
  const held = before[at]
  // Trap: same document when nothing changed (document-change-plan.ts compares references); grs compares by value.
  if (held !== undefined && isSameValue(held, next)) return document
  // Why: a copy and a write in place cost a drag of many Tasks far less than a map callback per Task (CR-983).
  const tasks = before.slice()
  for (let index = Math.max(at, 0); index < tasks.length; index += 1) {
    if (tasks[index]!.uid === next.uid) tasks[index] = next
  }
  return withScheduleData(document, { tasks })
}

// Spec: G-1, IV-22
/** @purity pure */
export function isMilestone(task: Task): boolean {
  return task.milestone === true
}

type DayCheck =
  | { readonly ok: true; readonly day: CalendarDay }
  | { readonly ok: false; readonly what: string }

// Spec: IV-14, T-214
/** @purity pure */
export function checkDay(text: string): DayCheck {
  const day = dayOf(text)
  if (day === null) return { ok: false, what: `is not a date: ${text}` }
  const min = dayOf(SETTINGS_CONSTANTS.importMinDate)
  const max = dayOf(SETTINGS_CONSTANTS.importMaxDate)
  if (min !== null && compareDays(day, min) < 0) {
    return { ok: false, what: `is before ${SETTINGS_CONSTANTS.importMinDate}: ${text}` }
  }
  if (max !== null && compareDays(day, max) > 0) {
    return { ok: false, what: `is after ${SETTINGS_CONSTANTS.importMaxDate}: ${text}` }
  }
  return { ok: true, day }
}

// Spec: IV-14, T-108, JDG-3261
/** @purity pure */
export function checkDateTime(text: string, held?: string): DayCheck {
  if (text !== held && !isCommandDateTime(text)) return { ok: false, what: `is not a date: ${text}` }
  return checkDay(text)
}

const NO_REFUSALS: readonly Refusal[] = []

// Why: comparing days alone let a finish earlier on the same day through, and the saved file would not open.
/** @purity pure */
function hasReversedPlanInstants(start: string, finish: string, held?: Pick<Task, 'milestone'>, within?: WorkingCalendar): boolean {
  if (within !== undefined) return isPlanReversed(within, { ...held, start, finish })
  if (isCommandDay(start.trim()) || isCommandDay(finish.trim())) return false
  const startInstant = instantOf(start)
  const finishInstant = instantOf(finish)
  return startInstant !== null && finishInstant !== null && finishInstant < startInstant
}

// Spec: IV-14, FR-012
/** @purity pure */
export function planDateRefusals(
  row: string, start: string, finish: string, held?: Pick<Task, 'start' | 'finish' | 'milestone'>, within?: WorkingCalendar,
): readonly Refusal[] {
  const from = checkDateTime(start, held?.start)
  const to = checkDateTime(finish, held?.finish)
  const faults: Refusal[] = []
  if (!from.ok) faults.push(reject(row, 'IV-14', `start ${from.what}`))
  if (!to.ok) faults.push(reject(row, 'IV-14', `finish ${to.what}`))
  if (!from.ok || !to.ok) return faults
  if (compareDays(to.day, from.day) < 0 || hasReversedPlanInstants(start, finish, held, within)) {
    faults.push(reject(row, 'FR-012', 'finish is before start'))
  }
  return faults
}

type PlanEnds = Pick<Task, 'start' | 'finish' | 'milestone'>

/** @purity pure */
function isZeroLengthPlan(within: WorkingCalendar, task: PlanEnds): boolean {
  const plan = plannedInstantsOf(within, task)
  return plan !== null && plan[0] === plan[1]
}

// Spec: FR-012, IMPS-2363, IMPS-2364, FA-11, RS-144
// Why: only an input that makes the plan 0 long is refused; a plan 0 long already (a file's) and a parent the delay fix sets on its children pass.
/** @purity pure */
export function zeroLengthPlanRefusals(row: string, next: PlanEnds, within: WorkingCalendar, held?: PlanEnds): readonly Refusal[] {
  if (next.milestone === true || !isZeroLengthPlan(within, next)) return NO_REFUSALS
  if (held !== undefined && isZeroLengthPlan(within, held)) return NO_REFUSALS
  return [reject(row, 'IMPS-2363', 'a task that is not a milestone needs a finish after its start')]
}

// Spec: IV-14, CM-105
/** @purity pure */
function deadlineRefusals(task: Task, held: Task): readonly Refusal[] {
  if (task.deadline === undefined) return NO_REFUSALS
  const checked = checkDateTime(task.deadline, held.deadline)
  return checked.ok ? NO_REFUSALS : [reject('CM-105', 'IV-14', `deadline ${checked.what}`)]
}

// Spec: IV-2, HM-4, CM-105
/** @purity pure */
function parentRefusals(document: Document, task: Task, setPointers: readonly string[]): readonly Refusal[] {
  const parent = task.parentTaskUid
  if (parent === undefined || !setPointers.includes('/parentTaskUid')) return NO_REFUSALS
  if (taskByUid(document.scheduleData, parent) === null) {
    return [reject('CM-105', 'IV-2', `no Task with uid ${parent}`)]
  }
  if (wbsSubtreesOf(listsOf(document.scheduleData).tasks, [task.uid]).has(parent)) {
    return [reject('CM-105', 'HM-4', `uid ${parent} is inside the subtree of ${task.uid}`, 'taskParentCycle')]
  }
  return NO_REFUSALS
}

// Spec: T-108, CM-105
const EDIT_TASK_GROUPS = setGroupsOf<EditTaskSet>()('/grs')

// Spec: AT-244, IMPS-2197, IMPS-2220, CM-105
// Why: the limit is the column's (IMPS-2225 refuses a longer text first); the least, one character, stays IMPS-2197's.
/** @purity pure */
function aiUsageNoteRefusals(text: string | undefined): readonly Refusal[] {
  if (text === undefined) return NO_REFUSALS
  const { min, max } = TEXT_COLUMN_LENGTHS['Task.grs.aiUsageNote']
  const length = typeof text === 'string' ? codePointCountOf(text) : 0
  if (length >= min && length <= max) return NO_REFUSALS
  return [reject('CM-105', 'IMPS-2197', `grs.aiUsageNote must hold ${min} to ${max} characters`, 'malformedRequest')]
}

// Spec: CM-105, FR-035, FR-012, FR-014, FR-016
// Why: rules judge the written row, so start or finish may come alone; moving either reprices (EX-11, EX-12).
/** @purity pure */
function editTaskFields(
  document: Document,
  command: TaskCommandOf<'editTask'>,
  task: Task,
  within: WorkingCalendar,
  isDelayFix: boolean,
): EditResult {
  const written = editedRecord(task, command, EDIT_TASK_GROUPS, EDIT_TASK_CLEARS)
  if (!written.ok) return refusedEdit([unwrittenEditRefusal('CM-105', written)])
  const next = written.record
  const isParentPlanFix = isDelayFix && listsOf(document.scheduleData).tasks.some((one) => one.parentTaskUid === task.uid)
  const faults = [
    ...planDateRefusals('CM-105', next.start, next.finish, task, within),
    ...(isParentPlanFix ? NO_REFUSALS : zeroLengthPlanRefusals('CM-105', next, within, task)),
    ...deadlineRefusals(next, task),
    ...aiUsageNoteRefusals(next.grs.aiUsageNote),
    ...slopeRefusals('CM-105', next, within),
    ...parentRefusals(document, next, written.setPointers),
    ...hyperlinkRefusals('CM-105', next.hyperlinkAddress),
  ]
  if (faults.length > 0) return refusedEdit(faults)
  const isPlanMoved = next.start !== task.start || next.finish !== task.finish
  const settled = isPlanMoved ? planDatesEdited(next, document.scheduleData, within) : next
  return acceptedEdit(withTask(document, settled))
}

// Spec: IMPS-833, CM-7, IMPS-233, IMPS-240, IMPS-242, IMPS-234
// Why: no IV-2 refusal (an earlier CM-7 of a select-all may take this subtree, AG-3); snapped tips go free (FR-031).
/** @purity pure */
function deleteTask(document: Document, uid: Task['uid'], drawnTips: DrawnTipLanePercents): EditResult {
  const data = document.scheduleData
  const lists = listsOf(data)
  const doomed = wbsSubtreesOf(lists.tasks, [uid])
  const tasks = lists.tasks
    .filter((one) => !doomed.has(one.uid))
    .map(/** @purity pure */ (one) => {
      const links = one.predecessorLinks ?? []
      return links.some((link) => doomed.has(link.predecessorUid))
        ? withPredecessorLinks(one, links.filter((link) => !doomed.has(link.predecessorUid)))
        : one
    })
  return acceptedEdit(
    documentWithTableWindowsKept(withScheduleData(document, {
      tasks,
      commentBoxes: commentBoxesReleasedFrom(data, {
        taskUids: doomed,
        highlightBoxIds: new Set(),
        isKeptTaskGroup: () => true,
        drawnTipLanePercents: drawnTips,
      }),
      assignments: lists.assignments.filter((one) => one.taskUid === undefined || !doomed.has(one.taskUid)),
      taskGroups: taskGroupsReleasedFrom(lists.taskGroups, doomed),
    })),
  )
}

// Spec: CM-19, FR-005
/** @purity pure */
function moveTaskToTaskGroup(document: Document, command: TaskCommandOf<'moveTaskToTaskGroup'>, task: Task): EditResult {
  if (!listsOf(document.scheduleData).taskGroups.some((one) => one.id === command.taskGroupId)) {
    return refusedEdit([reject('CM-19', 'IV-2', `no TaskGroup with id ${command.taskGroupId}`)])
  }
  if (task.grs.taskGroupId === command.taskGroupId) return acceptedEdit(document)
  const moved = withTask(document, { ...task, grs: { ...task.grs, taskGroupId: command.taskGroupId } })
  return acceptedEdit(withScheduleData(moved, { tasks: tasksRankedByTheTaskGroupTree(moved.scheduleData) }))
}

type HeldTaskCommand = Exclude<TaskCommand, { readonly type: 'createTask' | 'deleteTask' | 'pasteTasks' }>

// Spec: T-108
/** @purity pure */
function editHeldTask(document: Document, command: HeldTaskCommand, task: Task, within: WorkingCalendar, isDelayFix: boolean): EditResult {
  switch (command.type) {
    case 'editTask':
      return editTaskFields(document, command, task, within, isDelayFix)
    case 'setTaskProgressStatus':
      return setTaskProgressStatus(document, command, task, within)
    case 'beginTaskActual':
      return beginTaskActual(document, command, task, within)
    case 'switchTaskToNextProgressStatus':
      return switchTaskToNextProgressStatusInDocument(document, command, task, within)
    case 'moveTaskToTaskGroup':
      return moveTaskToTaskGroup(document, command, task)
    case 'editTaskStyle':
      return editTaskStyle(document, command, task)
    case 'editTaskNotes':
      return editTaskNotes(document, command, task)
  }
}

// Spec: T-108, IV-2, HM-10, HM-2, HM-3, IMPS-1402, IMPS-1421, IMPS-427, IMPS-428
/** @purity pure */
export function editTask(
  document: Document, command: TaskCommand, _defaultTaskGroupName: string, drawnTips = NO_DRAWN_TIPS, isDelayFix = false,
): EditResult {
  const within = workingCalendarOf(document.scheduleData)
  switch (command.type) {
    case 'createTask':
      return createTask(document, command, within)
    case 'deleteTask':
      return deleteTask(document, command.taskUid, drawnTips)
    case 'pasteTasks':
      return pasteTasks(document, command, within)
  }
  const task = taskByUid(document.scheduleData, command.taskUid)
  if (task === null) {
    return refusedEdit([reject(TABLE_T108_ROWS[command.type], 'IV-2', `no Task with uid ${command.taskUid}`)])
  }
  const result = editHeldTask(document, command, task, within, isDelayFix)
  const refusal = result.ok ? actualOrderRefusalOf(document, result.document, TABLE_T108_ROWS[command.type]) : null
  return refusal === null ? result : refusedEdit([refusal])
}

// Why: named so the Record reads as keyed over the generated union (check 69).
type TaskCommandType = TaskCommand['type']

const TABLE_T108_ROWS: Readonly<Record<TaskCommandType, string>> = {
  createTask: 'CM-6',
  editTaskNotes: 'CM-123',
  deleteTask: 'CM-7',
  pasteTasks: 'CM-8',
  editTask: 'CM-105',
  setTaskProgressStatus: 'CM-13',
  beginTaskActual: 'CM-14',
  switchTaskToNextProgressStatus: 'CM-15',
  moveTaskToTaskGroup: 'CM-19',
  editTaskStyle: 'CM-106',
}

// Why: the tasks leave a file before it opens, so GP-1, which guards the open document, does not judge them (CD-1, IMPS-936, IMPS-2015).
/** @purity pure */
export function withTaskSubtreesDropped(
  incoming: Document,
  droppedSeeds: ReadonlySet<number>,
  _limits: SettingsLimits,
  _defaultTaskGroupName: string,
): { readonly document: Document; readonly droppedNames: readonly (string | null)[] } {
  const tasks = listsOf(incoming.scheduleData).tasks
  const lost = wbsSubtreesOf(tasks, droppedSeeds)
  const droppedNames = tasks.filter((task) => lost.has(task.uid)).map((task) => task.name ?? null)
  let document = incoming
  for (const uid of droppedSeeds) {
    if (!listsOf(document.scheduleData).tasks.some((one) => one.uid === uid)) continue
    const result = withCarriedPositionsKept(document, deleteTask(document, uid, NO_DRAWN_TIPS))
    if (result.ok) document = result.document
  }
  return { document, droppedNames }
}
