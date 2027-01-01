// File: EditDocument: Creates one Task with a plan span, in the shape the author armed.
// @unit      UF-72   (docs/spec/05-07-design.md, table T-075)
// @component EditDocument, layer UseCase (table T-062)
// @purity    pure

import type { Document } from '../../entity/document-model/document/document'
import {
  COLUMN_SHAPES,
  blankTaskStyle,
  nextIssuedUid,
  type Task,
  type TaskGroup,
  type TaskStyle,
  type WorkingCalendar,
} from '../../entity/document-model/schedule/schedule'
import type { EditResult, Refusal } from './edit-document'
import { acceptedEdit, listsOf, refusedEdit, reject, withScheduleData } from './edit-document'
import { zeroLengthPlanRefusals, planDateRefusals, type TaskCommandOf } from './edit-task'
import { planDatesEdited } from './task-plan-actual'

type ShapeChoice = Pick<TaskStyle, 'taskShape' | 'milestoneShape'>

// Spec: CM-6, FR-083, AT-100, AT-101
// Why: exactly one shape is armed; a milestone shape makes the Task a milestone (AT-100 cannot tell SH-1 from SH-2).
/** @purity pure */
function armedShapeOf(command: TaskCommandOf<'createTask'>): ShapeChoice | null {
  if (command.milestoneShape !== undefined) {
    return command.taskShape === undefined ? { milestoneShape: command.milestoneShape } : null
  }
  return command.taskShape === undefined ? null : { taskShape: command.taskShape }
}

// Spec: CM-6, AT-209, JDG-3310
// Why: GRS writes the theme fill and stroke at creation, so a new Task is drawn; the armed shape replaces the default.
/** @purity pure */
function createdTaskOf(command: TaskCommandOf<'createTask'>, uid: number, shape: ShapeChoice): Task {
  const milestone = shape.milestoneShape !== undefined
  const style: TaskStyle = { ...blankTaskStyle(milestone), ...shape }
  const grs = { style, taskGroupId: command.taskGroupId }
  return milestone
    ? { uid, start: command.start, finish: command.finish, milestone: true, grs }
    : { uid, start: command.start, finish: command.finish, grs }
}

// Spec: CM-6, AT-54, JDG-3315
// Why: a task group the id names nowhere is made on the top level, unnamed, standing for the new Task; it holds no
// siblingIndex, so it sorts after every indexed sibling, in array order: at the bottom, where it is appended.
/** @purity pure */
function taskGroupsWith(taskGroups: readonly TaskGroup[], id: string, uid: number): readonly TaskGroup[] {
  if (taskGroups.some((one) => one.id === id)) return taskGroups
  return [...taskGroups, { id, representativeTaskUid: uid }]
}

// Spec: CM-6, FR-001, IMPS-482, IMPS-1886, TC-11, TC-12, TC-2
/** @purity pure */
export function createTask(
  document: Document,
  command: TaskCommandOf<'createTask'>,
  within: WorkingCalendar,
): EditResult {
  const shape = armedShapeOf(command)
  if (shape === null) {
    return refusedEdit([reject('CM-6', 'FR-083', 'give exactly one of taskShape and milestoneShape')])
  }
  const faults = [
    ...planDateRefusals('CM-6', command.start, command.finish),
    ...zeroLengthPlanRefusals('CM-6', { start: command.start, finish: command.finish, milestone: shape.milestoneShape !== undefined }, within),
  ]
  if (faults.length > 0) return refusedEdit(faults)

  const data = document.scheduleData
  const lists = listsOf(data)
  const uid = nextIssuedUid(data)
  const created = planDatesEdited(createdTaskOf(command, uid, shape), data, within)
  return acceptedEdit(
    withScheduleData(document, {
      highestIssuedUid: uid,
      tasks: [...lists.tasks, created],
      taskGroups: taskGroupsWith(lists.taskGroups, command.taskGroupId, uid),
    }),
  )
}

// Trap: the uid column's own bound (2147483647, JDG-3564); the fallback is never reached while that column holds a max.
const UID_CEILING = COLUMN_SHAPES.Task['uid']?.max ?? Number.MAX_SAFE_INTEGER

// Spec: AT-20, TC-2, IMPS-2392, IV-1
/** @purity pure */
export function issuedUidRefusalOf(before: Document, after: Document, command: string): Refusal | null {
  const highestBefore = before.scheduleData.highestIssuedUid ?? 0
  const highestAfter = after.scheduleData.highestIssuedUid ?? 0
  if (highestAfter <= highestBefore) return null
  if (highestAfter > UID_CEILING) {
    const needed = highestAfter - highestBefore
    const left = Math.max(0, UID_CEILING - highestBefore)
    const what = `the new rows need ${needed} uid(s), but the document has ${left} uid(s) left, because the last uid is ${UID_CEILING}`
    return reject(command, 'AT-20', what, 'uidLimitReached')
  }

  const listsBefore = listsOf(before.scheduleData)
  const listsAfter = listsOf(after.scheduleData)
  for (const listName of ['tasks', 'resources', 'assignments', 'calendars'] as const) {
    const hasNewRow = listsAfter[listName].length > listsBefore[listName].length
    if (!hasNewRow) continue
    const seenUids = new Set<number>()
    for (const { uid } of listsAfter[listName]) {
      const isInIssuedRange = uid > highestBefore && uid <= highestAfter
      if (!isInIssuedRange) continue
      if (seenUids.has(uid)) return reject(command, 'IV-1', `the uid ${uid} is already in use in ${listName}`)
      seenUids.add(uid)
    }
  }
  return null
}
