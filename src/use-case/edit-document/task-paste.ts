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
import type { EditResult, Refusal } from './edit-document'
import { acceptedEdit, listsOf, refusedEdit, reject, withOptional, withScheduleData } from './edit-document'
import type { PastePlacement, TaskCommandOf } from './edit-task'
import { wbsSubtreesOf } from './edit-task-group'
import { nearestDerivedTaskUid } from './task-group-order'
import { pastedCopyOf } from './task-plan-actual'

// Spec: CM-8, CM-28, DU-1
// Why: the one count of a paste's new UIDs, up from the highest issued one in the order handed in; mark is the last.
/** @purity pure */
export function newlyIssuedUidsOf(data: ScheduleData, uids: readonly number[]):
  { readonly uidOf: ReadonlyMap<number, number>; readonly mark: number } {
  let mark = data.highestIssuedUid ?? 0
  const uidOf = new Map<number, number>()
  for (const uid of uids) uidOf.set(uid, ++mark)
  return { uidOf, mark }
}

// Spec: IMPS-2392, IV-1
/** @purity pure */
export function reusedUidRefusalOf(before: Document, after: Document, command: string): Refusal | null {
  const highestBefore = before.scheduleData.highestIssuedUid ?? 0
  const highestAfter = after.scheduleData.highestIssuedUid ?? 0
  if (highestAfter <= highestBefore) return null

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

// Spec: CM-8, FR-033, DU-1, IMPS-295
// Why: the one owner of the copies' UIDs, so the shell picks the copies (T-308 CY-8) without a second count.
/** @purity pure */
export function pastedUidsOf(data: ScheduleData, sourceUids: readonly number[]): ReadonlyMap<number, number> {
  const chosen = new Set(sourceUids)
  return newlyIssuedUidsOf(data, listsOf(data).tasks.filter((one) => chosen.has(one.uid)).map((one) => one.uid)).uidOf
}

// Spec: CY-5, FR-054
// Why: both instants move by the same minutes, so the copy keeps the source's time of day and length.
/** @purity pure */
function shiftedPlan(task: Task, placement: PastePlacement | undefined, within: WorkingCalendar): Task {
  const plan = plannedInstantsOf(within, task)
  if (placement === undefined || placement.shiftMinutes === 0 || plan === null) return task
  const minutes = placement.shiftMinutes
  return { ...task, start: textOfInstant(plan[0] + minutes), finish: textOfInstant(plan[1] + minutes) }
}

// Spec: CM-8, CM-28, DU-1, FR-033, IMPS-291, IMPS-292, IMPS-294, IMPS-2227
// Why: a copy is a Task GRS adds, not one the partner sent, so it carries no importOrigin (FR-033).
/** @purity pure */
export function copiedTask(task: Task, chosen: ReadonlySet<number>, uidOf: ReadonlyMap<number, number>): Task {
  const { importOrigin: _origin, aiUsageNote: _note, ...grs } = task.grs
  const parent = task.parentTaskUid === undefined ? undefined : uidOf.get(task.parentTaskUid)
  const links = (task.predecessorLinks ?? [])
    .filter((link) => chosen.has(link.predecessorUid))
    .map((link) => ({ ...link, predecessorUid: uidOf.get(link.predecessorUid) as number }))
  const copy: Task = { ...task, uid: uidOf.get(task.uid) as number, grs }
  return withPredecessorLinks(withOptional(copy, 'parentTaskUid', parent), links)
}

// Spec: DU-1, HM-12, FR-058, IMPS-294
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
  sources.forEach(/** @purity non-pure */ (source, at) => {
    if (source.parentTaskUid !== undefined && uidOf.has(source.parentTaskUid)) return
    const copy = settled[at] as Task
    const targetTaskGroup = byId.get(copy.grs.taskGroupId) ?? null
    const own = targetTaskGroup?.representativeTaskUid === copy.uid || targetTaskGroup?.representativeTaskUid === source.uid
    const parentId = targetTaskGroup?.parentTaskGroupId
    const above = parentId === undefined ? null : (byId.get(parentId) ?? null)
    const start = own ? above : targetTaskGroup
    const below = (uid: number): boolean => copyUids.has(uid) && wbsSubtreesOf(settled, [copy.uid]).has(uid)
    settled[at] = withOptional(copy, 'parentTaskUid', nearestDerivedTaskUid(after, byId, start, below))
  })
  return settled
}

// Spec: CM-8, CY-6
/** @purity pure */
function placedCopyOf(source: Task, chosen: ReadonlySet<number>, uidOf: ReadonlyMap<number, number>,
                      placement: PastePlacement | undefined, within: WorkingCalendar): Task {
  const copy = shiftedPlan(copiedTask(source, chosen, uidOf), placement, within)
  const taskGroupId = placement?.taskGroupIdBySourceTaskUid[source.uid] ?? source.grs.taskGroupId
  return { ...copy, grs: { ...copy.grs, taskGroupId } }
}

// Spec: CM-8, FR-033, IMPS-286, IMPS-293, IMPS-296, IMPS-297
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
  const chosen: ReadonlySet<number> = new Set(command.sourceTaskUids)
  const uidOf = pastedUidsOf(data, command.sourceTaskUids)
  let mark = (data.highestIssuedUid ?? 0) + uidOf.size

  const sources = lists.tasks.filter((one) => chosen.has(one.uid))
  const paired = sources.map((one) =>
    pastedCopyOf(placedCopyOf(one, chosen, uidOf, command.placement, within), data, within))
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
