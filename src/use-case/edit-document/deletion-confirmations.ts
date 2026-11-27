// File: EditDocument: counts what a deletion removes or frees, and decides whether table T-234 asks first.
// @unit      UF-162  (docs/spec/05-07-design.md, table T-075)
// @component EditDocument, layer UseCase (table T-062)
// @purity    pure

import type { Document } from '../../entity/document-model/document/document'
import type { DocumentCommand } from './edit-document'
import { listsOf } from './edit-document'
import { subtreeOf, wbsSubtreesOf } from './edit-task-group'

// Spec: T-234, NT-7
// Why: the question and the names only; the shell that raises it adds the manner (NT-7).
export interface DeletionQuestion {
  readonly question: 'QN-1' | 'QN-2' | 'QN-3' | 'QN-10' | 'QN-16'
  readonly items: readonly { readonly name: string | null; readonly isShownOnAnotherTaskGroup: boolean }[]
}

const UNASSIGNMENT_QUESTION: DeletionQuestion['question'] = 'QN-3'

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

// Spec: FR-032, T-234
/** @purity pure */
function deletionOwedBy(
  held: Document,
  commands: readonly DocumentCommand[],
  asked: DeletionQuestion['question'] | undefined,
): DeletionQuestion | null {
  const lists = listsOf(held.scheduleData)
  const lostTaskGroups = new Set<string>()
  const seeds = new Set<number>()
  let owed = false
  for (const command of commands) {
    if (command.type === 'deleteTaskGroup') {
      const rows = subtreeOf(lists.taskGroups, command.taskGroupId)
      if (rows === null) continue
      for (const one of rows.taskGroups) lostTaskGroups.add(one.id)
      owed = true
      continue
    }
    if (command.type !== 'deleteTask') continue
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
      isShownOnAnotherTaskGroup: lostTaskGroups.size > 0 && !lostTaskGroups.has(task.grs.taskGroupId),
    })
  }
  const question: DeletionQuestion['question'] = asked ?? (lostTaskGroups.size > 0 ? 'QN-1' : 'QN-2')
  return { question, items }
}

// Spec: FR-099, QN-3, CD-5
/** @purity pure */
export function confirmationOwedByResourceDeletion(
  uids: readonly number[],
  held: Document,
): DeletionQuestion | null {
  const lists = listsOf(held.scheduleData)
  const going = new Set(uids)
  const reached: number[] = []
  const seen = new Set<number>()
  let isFreeingAny = false
  for (const assignment of lists.assignments) {
    const resourceUid = assignment.resourceUid
    if (resourceUid === undefined || !going.has(resourceUid)) continue
    isFreeingAny = true
    const taskUid = assignment.taskUid
    if (taskUid === undefined || seen.has(taskUid)) continue
    seen.add(taskUid)
    reached.push(taskUid)
  }
  if (!isFreeingAny) return null
  const taskOfUid = new Map(lists.tasks.map((one) => [one.uid, one]))
  const items: DeletionQuestion['items'][number][] = []
  for (const taskUid of reached) {
    const task = taskOfUid.get(taskUid)
    if (task === undefined) continue
    items.push({ name: task.name ?? null, isShownOnAnotherTaskGroup: false })
  }
  return { question: UNASSIGNMENT_QUESTION, items }
}
