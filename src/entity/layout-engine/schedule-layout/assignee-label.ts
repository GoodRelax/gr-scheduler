// File: ScheduleLayout: the assignee label: the primary work resource, and a mark when there are more (FR-059).
// @unit      UF-134  (docs/spec/05-07-design.md, table T-075)
// @component ScheduleLayout, layer layoutEngine (table T-062)
// @purity    pure

import type { ScheduleData } from '../../document-model/schedule/schedule'

const WORK_RESOURCE = 1

export const MORE_ASSIGNEES_MARK = ', …'

interface LabeledAssignee {
  readonly name: string
  readonly uid: number
}

// Spec: IMPS-917
/** @purity pure */
function labeledAssigneeOf(resource: NonNullable<ScheduleData['resources']>[number] | undefined): LabeledAssignee | null {
  if (resource === undefined) return null
  // Trap: test both AT-87 and AT-88; either alone draws some cost resources as people.
  if (resource.type !== WORK_RESOURCE) return null
  if (resource.isCostResource === true) return null
  const name = resource.name ?? ''
  return name === '' ? null : { name, uid: resource.uid }
}

// Spec: FR-059, AS-1, AS-13
// Why: the task's assignments in document order; the first one the label may show is the primary.
/** @purity pure */
export function labeledAssigneeUidOf(schedule: ScheduleData, taskUid: number): number | null {
  for (const assignment of schedule.assignments ?? []) {
    if (assignment.taskUid !== taskUid || assignment.resourceUid === undefined) continue
    const one = labeledAssigneeOf((schedule.resources ?? []).find((resource) => resource.uid === assignment.resourceUid))
    if (one !== null) return one.uid
  }
  return null
}

// Spec: FR-059, IMPS-917, IMPS-918
/** @purity pure */
export function assigneeLabelsOf(schedule: ScheduleData): ReadonlyMap<number, string> {
  const resourceByUid = new Map<number, NonNullable<ScheduleData['resources']>[number]>()
  for (const resource of schedule.resources ?? []) resourceByUid.set(resource.uid, resource)

  const onTask = new Map<number, LabeledAssignee[]>()
  for (const assignment of schedule.assignments ?? []) {
    const taskUid = assignment.taskUid
    if (taskUid === undefined || assignment.resourceUid === undefined) continue
    const one = labeledAssigneeOf(resourceByUid.get(assignment.resourceUid))
    if (one === null) continue
    const held = onTask.get(taskUid) ?? []
    held.push(one)
    onTask.set(taskUid, held)
  }

  const labels = new Map<number, string>()
  for (const [taskUid, held] of onTask) {
    const first = held[0]!
    const others = held.filter((one) => one.uid !== first.uid)
    labels.set(taskUid, others.length === 0 ? first.name : `${first.name}${MORE_ASSIGNEES_MARK}`)
  }
  return labels
}
