// File: EditDocument: a task group's name, color, min height and hyperlink are edited (CM-107).
// @unit      UF-78  (docs/spec/05-07-design.md, table T-075)
// @component EditDocument, layer UseCase (table T-062)
// @purity    pure

import type { Document } from '../../entity/document-model/document/document'
import { isTaskGroupColor, type TaskGroup } from '../../entity/document-model/schedule/schedule'
import type { EditResult, Refusal } from './edit-document'
import { edited, editedRecord, hyperlinkRefusals, isSameValue, refused, reject, unwrittenEditRefusal, setGroupsOf } from './edit-document'
import type { EditTaskGroupSet, TaskGroupCommandOf } from './edit-task-group'
import { EDIT_TASK_GROUP_CLEARS, withTaskGroup } from './edit-task-group'

// Spec: T-108, CM-107
const GROUPS = setGroupsOf<EditTaskGroupSet>()()

const NOT_IMPLEMENTED_POINTER = '/allowedEditorGroupName'

// Spec: IMPS-2225, FR-111
// Why: an empty-text refusal names only a clear the command takes; this pointer's clear is refused too.
/** @purity pure */
export function acceptedTaskGroupClears(): readonly string[] {
  return EDIT_TASK_GROUP_CLEARS.filter((pointer) => pointer !== NOT_IMPLEMENTED_POINTER)
}

// Spec: CM-107, FR-111
// Why: GRS alone holds no group of people, so the key is not written or cleared by a command yet.
/** @purity pure */
export function isAllowedEditorGroupNameTouched(command: TaskGroupCommandOf<'editTaskGroup'>): boolean {
  return command.set?.allowedEditorGroupName !== undefined || (command.clear ?? []).includes(NOT_IMPLEMENTED_POINTER)
}

// Spec: CM-107, CV-9, AT-242, AT-59, AV-4
// Why: the rules judge the task group after the write; the Agent API hands commands over as data (AG-5).
/** @purity pure */
function lookRefusalsOf(taskGroup: TaskGroup): readonly Refusal[] {
  const refusals: Refusal[] = []
  const color = taskGroup.style?.color
  if (taskGroup.style !== undefined && !isTaskGroupColor(color)) {
    refusals.push(reject('CM-107', 'CV-9', 'style.color is not a theme, palette or custom color a task group takes'))
  }
  const height = taskGroup.minHeightPx
  if (height !== undefined && (!Number.isInteger(height) || height < 1)) {
    refusals.push(reject('CM-107', 'AT-59', `min height is not a whole number from 1: ${height}`))
  }
  return [...refusals, ...hyperlinkRefusals('CM-107', taskGroup.hyperlinkAddress)]
}

// Spec: CM-107, FR-035, FR-004, FR-111, IMPS-135
// Why: a height below the stacks is a floor, not refused; the name never follows the representative task's name.
/** @purity pure */
export function editTaskGroupFields(
  document: Document,
  command: TaskGroupCommandOf<'editTaskGroup'>,
  byId: ReadonlyMap<string, TaskGroup>,
): EditResult {
  const taskGroup = byId.get(command.taskGroupId)
  if (taskGroup === undefined) {
    return refused([reject('CM-107', 'FR-035', `no such task group: ${command.taskGroupId}`)])
  }
  if (isAllowedEditorGroupNameTouched(command)) {
    return refused([reject('CM-107', 'FR-111', 'allowedEditorGroupName is not implemented yet', 'notImplemented')])
  }
  const result = editedRecord(taskGroup, command, GROUPS, EDIT_TASK_GROUP_CLEARS)
  if (!result.ok) return refused([unwrittenEditRefusal('CM-107', result)])
  const refusals = lookRefusalsOf(result.record)
  if (refusals.length > 0) return refused(refusals)
  if (isSameValue(result.record, taskGroup)) return edited(document)
  return edited(withTaskGroup(document, result.record))
}
