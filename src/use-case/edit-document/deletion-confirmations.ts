// File: EditDocument: counts what a deletion removes, and decides whether table T-234 asks first.
// @unit      UF-162  (docs/spec/05-07-design.md, table T-075)
// @component EditDocument, layer UseCase (table T-062)
// @purity    pure

import type { Document } from '../../entity/document-model/document/document'
import type { ScheduleData } from '../../entity/document-model/schedule/schedule'
import type { DocumentCommand } from './edit-document'
import { listsOf } from './edit-document'
import { subtreeOf, wbsSubtreesOf } from './edit-task-group'

// Why: the question and the names only; the shell that raises it adds the manner (NT-7).
export interface DeletionQuestion {
  readonly question: 'QN-1' | 'QN-2' | 'QN-3' | 'QN-10' | 'QN-16'
  readonly items: readonly {
    readonly name: string | null
    readonly isShownOnAnotherTaskGroup: boolean
    readonly taskGroupName?: string
  }[]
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

// Spec: GP-7, IMPS-258, IMPS-260, IMPS-261, IMPS-262
/** @purity pure */
function lostItemsOf(
  schedule: ScheduleData,
  lostTasks: ReadonlySet<number>,
  viewedTaskGroups: ReadonlySet<string>,
): DeletionQuestion['items'] {
  const { taskGroups, tasks } = listsOf(schedule)
  const nameOf = new Map(taskGroups.map((group) => [group.id, group.name]))
  return tasks.filter((task) => lostTasks.has(task.uid)).map(/** @purity pure */ ({ name = null, grs: { taskGroupId } }) => {
    if (viewedTaskGroups.has(taskGroupId)) return { name, isShownOnAnotherTaskGroup: false }
    return { name, isShownOnAnotherTaskGroup: true, taskGroupName: nameOf.get(taskGroupId) ?? '' }
  })
}

// Spec: IMPS-235, IMPS-236, IMPS-244, IMPS-258, IMPS-260, IMPS-261, IMPS-262, T-234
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
  const items = lostItemsOf(held.scheduleData, lostTasks, viewedTaskGroups)
  const question: DeletionQuestion['question'] = asked ?? (lostTaskGroups.size > 0 ? 'QN-1' : 'QN-2')
  return { question, items }
}
