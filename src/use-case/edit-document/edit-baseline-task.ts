// File: EditDocument: the BaselineTask command of table T-108.
// @unit      UF-315  (docs/spec/05-07-design.md, table T-075)
// @component EditDocument, layer UseCase (table T-062)
// @purity    pure

import type { Document } from '../../entity/document-model/document/document'
import { baselineTaskOf, type Task } from '../../entity/document-model/schedule/schedule'
import type { EditResult } from './edit-document'
import { acceptedEdit, isSameValue, listsOf, refusedEdit, reject, withScheduleData } from './edit-document'

// <generated -- do not edit by hand>
// From docs/spec/_source/document-commands.json (table T-108, BaselineTaskCommand).
// Spec: T-108
export type BaselineTaskCommand =
  | { readonly type: 'copyPlanToBaselineTasks'; readonly taskUids?: readonly NonNullable<Task['uid']>[] }
// </generated>

// Spec: FR-385, IMPS-2129, IMPS-2130, IMPS-2131, IMPS-2132, IMPS-2133, IMPS-1999
// Why: the plan check of ApplyDocumentChange refuses an unreadable date the copy brings in (IMPS-2135).
/** @purity pure */
export function editBaselineTask(document: Document, command: BaselineTaskCommand): EditResult {
  const { tasks, baselineTasks: held } = listsOf(document.scheduleData)
  const { type, taskUids } = command
  if (taskUids?.length === 0) {
    return refusedEdit([reject(type, 'IMPS-2132', 'taskUids is empty; leave taskUids out to copy every task', 'malformedRequest')])
  }
  const named = taskUids === undefined ? null : new Set<number>(taskUids)
  const copied: readonly Task[] = named === null ? tasks : tasks.filter((task) => named.has(task.uid))
  if (named !== null && copied.length < named.size) {
    const found = new Set(copied.map((task) => task.uid))
    const missing = [...named].filter((uid) => !found.has(uid))
    return refusedEdit([reject(type, 'IMPS-2132', `no task has uid ${missing.join(', ')}`, 'notFound')])
  }
  const kept = named === null ? [] : held.filter((row) => !named.has(row.uid))
  const baselineTasks = [...kept, ...copied.map(baselineTaskOf)].sort((a, b) => a.uid - b.uid)
  if (isSameValue(held, baselineTasks)) return acceptedEdit(document)
  return acceptedEdit(withScheduleData(document, { baselineTasks }))
}
