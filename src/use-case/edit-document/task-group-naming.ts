// File: EditDocument: a task group is made, with or without a name and a representative task.
// @unit      UF-77  (docs/spec/05-07-design.md, table T-075)
// @component EditDocument, layer UseCase (table T-062)
// @purity    pure

import type { Document } from '../../entity/document-model/document/document'
import { SETTINGS_CONSTANTS } from '../../entity/document-model/document-settings/document-settings'
import { taskByUid, taskGroupDepthOf, type TaskGroup } from '../../entity/document-model/schedule/schedule'
import type { EditResult, Refusal } from './edit-document'
import { refused, edited, listsOf, reject, withScheduleData } from './edit-document'
import type { TaskGroupCommandOf } from './edit-task-group'
import { withShowMode } from './task-group-folding'

// Spec: CM-26, FR-085
/** @purity pure */
function parentRefusalOf(
  parentTaskGroupId: string | undefined,
  byId: ReadonlyMap<string, TaskGroup>,
): Refusal | null {
  if (parentTaskGroupId === undefined) return null
  const parent = byId.get(parentTaskGroupId)
  if (parent === undefined) return reject('CM-26', 'FR-085', `no such parent task group: ${parentTaskGroupId}`, 'notFound')
  if (taskGroupDepthOf(byId, parent) < SETTINGS_CONSTANTS.maxGroupDepth) return null
  return reject('CM-26', 'FR-085', `the parent is already at the deepest depth allowed (${SETTINGS_CONSTANTS.maxGroupDepth})`)
}

// Spec: CM-26, FR-085, AT-55, AT-54, IMPS-1952, IMPS-1953, IMPS-1954, IMPS-915
// Why: a task group may hold neither a name nor a representative task (JDG-3315: no name is forced); the
// show mode is the command's (absent: automatic, JDG-3684).
/** @purity pure */
export function createTaskGroup(
  document: Document,
  command: TaskGroupCommandOf<'createTaskGroup'>,
  byId: ReadonlyMap<string, TaskGroup>,
): EditResult {
  const data = document.scheduleData
  const refusals: Refusal[] = []
  if (byId.has(command.id)) {
    refusals.push(reject('CM-26', 'IV-1', `a task group already holds the id ${command.id}`))
  }
  if (!Number.isInteger(command.siblingIndex) || command.siblingIndex < 0) {
    refusals.push(reject('CM-26', 'AT-55', `siblingIndex is not a whole number from 0: ${command.siblingIndex}`))
  }
  const representative = command.representativeTaskUid
  if (representative !== undefined && taskByUid(data, representative) === null) {
    refusals.push(reject('CM-26', 'IV-2', `no Task holds the uid ${representative}`))
  }
  const parentRefusal = parentRefusalOf(command.parentTaskGroupId, byId)
  if (parentRefusal !== null) refusals.push(parentRefusal)
  if (refusals.length > 0) return refused(refusals)

  // Why: the command's fields are exactly the stored keys of the new task group, absent ones absent.
  const { type: _type, ...taskGroup } = command
  return edited(withScheduleData(document, { taskGroups: [...listsOf(data).taskGroups, withShowMode(taskGroup, taskGroup.showMode)] }))
}
