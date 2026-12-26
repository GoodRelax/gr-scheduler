// File: Schedule: a task group's name from its label, and the names up to the top.
// @unit      UF-177  (docs/spec/05-07-design.md, table T-075)
// @component Schedule, layer documentModel (table T-062)
// @purity    pure

import type { ScheduleData, TaskGroup } from './schedule-entities'

// Spec: IMPS-915
// Why: an absent name is an empty title; the name never follows the representative task's name (JDG-3315).
/** @purity pure */
function nameOfTaskGroup(taskGroup: TaskGroup): string {
  return taskGroup.name ?? ''
}

// Spec: AT-53
/** @purity pure */
export function taskGroupNameOf(schedule: ScheduleData, taskGroupId: string): string {
  const taskGroup = (schedule.taskGroups ?? []).find((one) => one.id === taskGroupId)
  return taskGroup === undefined ? '' : nameOfTaskGroup(taskGroup)
}

// Spec: SQ-6, AT-53, AT-52
// Why: the index of task groups is made once for every path asked of one schedule; one index per ask made a search of N task groups N x N.
/** @purity pure */
export function taskGroupPathReaderOf(schedule: ScheduleData): (taskGroupId: string) => readonly string[] {
  const byId = new Map((schedule.taskGroups ?? []).map((taskGroup) => [taskGroup.id, taskGroup]))
  return /** @purity pure */ (taskGroupId) => {
    const path: string[] = []
    let taskGroup = byId.get(taskGroupId)
    // Why: the climb stops after as many steps as there are task groups, so a parent ring cannot hang it.
    while (taskGroup !== undefined && path.length <= byId.size) {
      path.push(nameOfTaskGroup(taskGroup))
      taskGroup = taskGroup.parentTaskGroupId === undefined ? undefined : byId.get(taskGroup.parentTaskGroupId)
    }
    return path.reverse()
  }
}
