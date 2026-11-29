// File: ArrangeTaskGroups: writes the show modes of use case UC-002 and stands a new task group up under its parent.
// @unit      UF-209  (docs/spec/05-07-design.md, table T-075)
// @component ArrangeTaskGroups, layer UseCase (table T-062)
// @purity    pure
// @publishes table T-064 row PI-43

import type { Document } from '../../entity/document-model/document/document'
import type { ScheduleData } from '../../entity/document-model/schedule/schedule'
import { showModeWritesFor, type DocumentCommand, type ShowModeEvent } from '../edit-document/edit-document'

// Provisional: OPQ-26
// Spec: UC-002, T-328
/** @purity pure */
export function taskGroupTreeWrites(document: Document, event: ShowModeEvent): readonly DocumentCommand[] {
  return showModeWritesFor(document.scheduleData, event)
}

// Spec: IC-93, HF-17
// Why: the head's add presses the root, which is no task group (table T-328 never names it by null).
const ROOT_PRESSED = { type: 'root' } as const

/** @purity pure */
function orderPastLastChild(schedule: ScheduleData, parentTaskGroupId: string | null): number {
  // Trap: one past the largest order, not the child count: orders may have gaps (AT-55).
  let lastOrder: number | null = null
  for (const taskGroup of schedule.taskGroups ?? []) {
    if ((taskGroup.parentTaskGroupId ?? null) !== parentTaskGroupId) continue
    const order = taskGroup.siblingIndex ?? 0
    if (lastOrder === null || order > lastOrder) lastOrder = order
  }
  return lastOrder === null ? 0 : lastOrder + 1
}

export interface TaskGroupStandUp {
  readonly newTaskGroupId: string
  readonly parentTaskGroupId: string | null
  readonly defaultTaskGroupName: string
}

// Provisional: OPQ-26
// Spec: UC-002, HF-14, HF-17, T-328, AT-153, CM-26, FR-098
// Why: the new task group is shown by its own show mode (CM-26), never by a zoom write (HF-14), and its siblings keep
// theirs; a hide on the pressed pin's path is lifted by table T-328 first, so the new task group is drawn (CR-862).
/** @purity pure */
export function taskGroupStandUpWrites(document: Document, standUp: TaskGroupStandUp): readonly DocumentCommand[] {
  const { newTaskGroupId, parentTaskGroupId } = standUp
  const pressedTarget = parentTaskGroupId === null ? ROOT_PRESSED : ({ type: 'taskGroup', taskGroupId: parentTaskGroupId } as const)
  // Trap: keep the show mode writes in the task group's bundle; a bundle of their own is a second undo step.
  return [
    ...taskGroupTreeWrites(document, { type: 'childTaskGroupAddPressed', pressedTarget }),
    {
      type: 'createTaskGroup',
      id: newTaskGroupId,
      ...(parentTaskGroupId === null ? {} : { parentTaskGroupId }),
      name: standUp.defaultTaskGroupName,
      siblingIndex: orderPastLastChild(document.scheduleData, parentTaskGroupId),
      showMode: 'shown',
    } as const,
  ]
}
