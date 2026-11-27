// File: EditDocument: Pastes a copy of each chosen Task, and of no Task that was not chosen.
// @unit      UF-73   (docs/spec/05-07-design.md, table T-075)
// @component EditDocument, layer UseCase (table T-062)
// @purity    pure

import type { Document } from '../../entity/document-model/document/document'
import type { Assignment, ScheduleData, Task, WorkingCalendar } from '../../entity/document-model/schedule/schedule'
import {
  plannedInstantsOf,
  taskByUid,
  textOfInstant,
  withPredecessorLinks,
} from '../../entity/document-model/schedule/schedule'
import type { EditResult } from './edit-document'
import { acceptedEdit, listsOf, refusedEdit, reject, withOptional, withScheduleData } from './edit-document'
import type { PasteLanding, TaskCommandOf } from './edit-task'
import { wbsSubtreesOf } from './edit-task-group'
import { nearestDerivedTaskUid } from './task-group-order'
import { pastedCopyOf } from './task-plan-actual'

// Spec: CM-8, FR-033, DU-1
// Why: the one owner of the copies' UIDs, so the shell picks the copies (T-308 CY-8) without a second count.
/** @purity pure */
export function pastedUidsOf(data: ScheduleData, sourceUids: readonly number[]): ReadonlyMap<number, number> {
  const chosen = new Set(sourceUids)
  let mark = data.highestIssuedUid ?? 0
  const uidOf = new Map<number, number>()
  for (const one of listsOf(data).tasks) if (chosen.has(one.uid)) uidOf.set(one.uid, ++mark)
  return uidOf
}

// Spec: CY-5, FR-054
// Why: both instants move by the same minutes, so the copy keeps the source's time of day and length.
/** @purity pure */
function shiftedPlan(task: Task, placement: PasteLanding | undefined, within: WorkingCalendar): Task {
  const plan = plannedInstantsOf(within, task)
  if (placement === undefined || placement.shiftMinutes === 0 || plan === null) return task
  const minutes = placement.shiftMinutes
  return { ...task, start: textOfInstant(plan[0] + minutes), finish: textOfInstant(plan[1] + minutes) }
}

// Spec: CM-8, CM-28, DU-1, FR-033
// Why: a copy is a Task GRS adds, not one the partner sent, so it carries no importOrigin (FR-033).
/** @purity pure */
export function copiedTask(task: Task, chosen: ReadonlySet<number>, uidOf: ReadonlyMap<number, number>): Task {
  const { importOrigin: _notCopied, ...grs } = task.grs
  const parent = task.parentTaskUid === undefined ? undefined : uidOf.get(task.parentTaskUid)
  const links = (task.predecessorLinks ?? [])
    .filter((link) => chosen.has(link.predecessorUid))
    .map((link) => ({ ...link, predecessorUid: uidOf.get(link.predecessorUid) as number }))
  const copy: Task = { ...task, uid: uidOf.get(task.uid) as number, grs }
  return withPredecessorLinks(withOptional(copy, 'parentTaskUid', parent), links)
}

// Spec: DU-1, HM-12, FR-058
// Why: a copy whose parent was not copied takes the Task the nearest task group above its landing stands for.
/** @purity pure */
export function withInferredCopyParents(
  after: ScheduleData,
  sources: readonly Task[],
  paired: readonly Task[],
  uidOf: ReadonlyMap<number, number>,
): readonly Task[] {
  const byId = new Map(listsOf(after).taskGroups.map((one) => [one.id, one]))
  const copyUids = new Set(paired.map((one) => one.uid))
  const settled = [...paired]
  sources.forEach((source, at) => {
    if (source.parentTaskUid !== undefined && uidOf.has(source.parentTaskUid)) return
    const copy = settled[at] as Task
    const landing = byId.get(copy.grs.taskGroupId) ?? null
    const own = landing?.representativeTaskUid === copy.uid || landing?.representativeTaskUid === source.uid
    const parentId = landing?.parentTaskGroupId
    const above = parentId === undefined ? null : (byId.get(parentId) ?? null)
    const start = own ? above : landing
    const below = (uid: number): boolean => copyUids.has(uid) && wbsSubtreesOf(settled, [copy.uid]).has(uid)
    settled[at] = withOptional(copy, 'parentTaskUid', nearestDerivedTaskUid(after, byId, start, below))
  })
  return settled
}

// Spec: CM-8, CY-6
/** @purity pure */
function landedCopyOf(source: Task, chosen: ReadonlySet<number>, uidOf: ReadonlyMap<number, number>,
                      placement: PasteLanding | undefined, within: WorkingCalendar): Task {
  const copy = shiftedPlan(copiedTask(source, chosen, uidOf), placement, within)
  const taskGroupId = placement?.taskGroupIdBySourceTaskUid[source.uid] ?? source.grs.taskGroupId
  return { ...copy, grs: { ...copy.grs, taskGroupId } }
}

// Spec: CM-8, FR-033
/** @purity pure */
export function pasteTasks(
  document: Document,
  command: TaskCommandOf<'pasteTasks'>,
  within: WorkingCalendar,
): EditResult {
  const data = document.scheduleData
  const lists = listsOf(data)
  const missing = command.sourceTaskUids.filter((uid) => taskByUid(data, uid) === null)
  if (command.sourceTaskUids.length === 0 || missing.length > 0) {
    return refusedEdit([reject('CM-8', 'IV-2', `no Task with uid ${missing.join(', ') || '(none given)'}`)])
  }
  // STOP: spec does not decide who passes ST-7's cap (S-89) to FR-033's refusal. Looked in ST-1, T-038, T-067 (PND-179)
  const chosen: ReadonlySet<number> = new Set(command.sourceTaskUids)
  const uidOf = pastedUidsOf(data, command.sourceTaskUids)
  let mark = (data.highestIssuedUid ?? 0) + uidOf.size

  const sources = lists.tasks.filter((one) => chosen.has(one.uid))
  const paired = sources.map((one) =>
    pastedCopyOf(landedCopyOf(one, chosen, uidOf, command.placement, within), data, within))
  const assignmentCopies: Assignment[] = lists.assignments
    .filter((one) => one.taskUid !== undefined && chosen.has(one.taskUid))
    .map((one) => ({ ...one, uid: ++mark, taskUid: uidOf.get(one.taskUid as number) as number }))

  const after: ScheduleData = { ...data, tasks: [...lists.tasks, ...paired] }
  const copies = withInferredCopyParents(after, sources, paired, uidOf)
  return acceptedEdit(
    withScheduleData(document, {
      highestIssuedUid: mark,
      tasks: [...lists.tasks, ...copies],
      assignments: [...lists.assignments, ...assignmentCopies],
    }),
  )
}
