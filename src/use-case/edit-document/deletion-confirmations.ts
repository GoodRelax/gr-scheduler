// File: EditDocument: counts what a deletion removes, and decides whether table T-234 asks first.
// @unit      UF-162  (docs/spec/05-07-design.md, table T-075)
// @component EditDocument, layer UseCase (table T-062)
// @purity    pure

import type { Document } from '../../entity/document-model/document/document'
import type { DocumentCommand } from './edit-document'
import { listsOf } from './edit-document'
import { subtreeOf, wbsSubtreesOf } from './edit-task-group'

// Why: the question and the names only; the shell that raises it adds the manner (NT-7).
export interface DeletionQuestion {
  readonly question: 'QN-1' | 'QN-2' | 'QN-3' | 'QN-10' | 'QN-16'
  readonly items: readonly { readonly name: string | null; readonly isShownOnAnotherTaskGroup: boolean }[]
}

const DEPTH_CAP_QUESTION: DeletionQuestion['question'] = 'QN-16'

// Spec: FR-032, T-234, HF-15, QN-16
/** @purity pure */
export function confirmationOwedBy(
  commands: readonly DocumentCommand[],
  held: Document,
  asked: DeletionQuestion['question'] | undefined,
): DeletionQuestion | null {
  // Why: a lift past the depth cap is always asked, and names no task group (T-234).
  if (asked === DEPTH_CAP_QUESTION) return { question: asked, items: [] }
  return deletionOwedBy(held, commands, asked)
}

// Spec: IMPS-235, IMPS-236, IMPS-244, IMPS-258, IMPS-260, IMPS-262, T-234
/** @purity pure */
function deletionOwedBy(
  held: Document,
  commands: readonly DocumentCommand[],
  asked: DeletionQuestion['question'] | undefined,
): DeletionQuestion | null {
  const lists = listsOf(held.scheduleData)
  const lostTaskGroups = new Set<string>()
  // Why: the task groups the deleted things stand on; a lost Task on any other is shown elsewhere (IMPS-260, IMPS-262).
  const viewedTaskGroups = new Set<string>()
  const seeds = new Set<number>()
  let owed = false
  for (const command of commands) {
    if (command.type === 'deleteTaskGroup') {
      const rows = subtreeOf(lists.taskGroups, command.taskGroupId)
      if (rows === null) continue
      for (const one of rows.taskGroups) {
        lostTaskGroups.add(one.id)
        viewedTaskGroups.add(one.id)
      }
      owed = true
      continue
    }
    if (command.type !== 'deleteTask') continue
    const deleted = lists.tasks.find((one) => one.uid === command.taskUid)
    if (deleted !== undefined) viewedTaskGroups.add(deleted.grs.taskGroupId)
    if (!lists.tasks.some((one) => one.parentTaskUid === command.taskUid)) continue
    seeds.add(command.taskUid)
    owed = true
  }
  if (!owed) return null
  for (const task of lists.tasks) {
    if (lostTaskGroups.has(task.grs.taskGroupId)) seeds.add(task.uid)
  }
  const lostTasks = wbsSubtreesOf(lists.tasks, seeds)
  const items: DeletionQuestion['items'][number][] = []
  for (const task of lists.tasks) {
    if (!lostTasks.has(task.uid)) continue
    items.push({
      name: task.name ?? null,
      isShownOnAnotherTaskGroup: !viewedTaskGroups.has(task.grs.taskGroupId),
    })
  }
  const question: DeletionQuestion['question'] = asked ?? (lostTaskGroups.size > 0 ? 'QN-1' : 'QN-2')
  return { question, items }
}
