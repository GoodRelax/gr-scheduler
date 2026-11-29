// File: ItemHitArea: the selection narrowed to the Tasks that are drawn (table T-023c, FR-049).
// @unit      UF-169  (docs/spec/05-07-design.md, table T-075)
// @component ItemHitArea, layer layoutEngine (table T-062)
// @purity    pure

import { pinnedTaskGroupIdsOf, type DocumentSettings } from '../../document-model/document-settings/document-settings'
import type { ScheduleData } from '../../document-model/schedule/schedule'
import type { Selection } from '../../document-model/selection/selection'
import type { ScheduleGeometry, TaskGeometry } from '../schedule-geometry/schedule-geometry'
import type { ScheduleLayout } from '../schedule-layout/schedule-layout'

// Spec: T-023c, FR-049, T-240, IMPS-226
// Trap: never milestoneFigure: task-figures.ts builds it with the plan hidden too.
/** @purity pure */
export function isTaskDrawn(task: TaskGeometry): boolean {
  return task.plan !== null || task.actual !== null || task.dummies.length > 0
}

// Spec: T-023c, SL-7b, IMPS-226, IMPS-228, IMPS-229
// Trap: the same object when nothing leaves; the shell compares selections by identity.
/** @purity pure */
export function selectionWithinDrawn(selection: Selection, geometry: ScheduleGeometry): Selection {
  const chosenTaskUids = new Set<number>()
  for (const item of selection.items) {
    if (item.kind === 'task') chosenTaskUids.add(item.uid)
  }
  if (chosenTaskUids.size === 0) return selection
  const drawnTaskUids = new Set<number>()
  for (const task of geometry.tasks) {
    if (chosenTaskUids.has(task.taskUid) && isTaskDrawn(task)) drawnTaskUids.add(task.taskUid)
  }
  if (drawnTaskUids.size === chosenTaskUids.size) return selection
  const items = selection.items.filter((item) => item.kind !== 'task' || drawnTaskUids.has(item.uid))
  return { items, isOrdered: selection.isOrdered }
}

// Spec: T-023c, FR-098, ST-7, IMPS-228
// Why: a pin the band cannot hold and a task group past the stack safety cap are no row T-023c names.
/** @purity pure */
export function selectionWithinDrawnTaskGroups(
  selection: Selection,
  geometry: ScheduleGeometry,
  layout: ScheduleLayout,
  schedule: ScheduleData,
  settings: DocumentSettings,
  isPreviewed: boolean,
): Selection {
  // Why: none under a preview; it may yet be dropped, and pruning under it ends the drag's selection.
  if (isPreviewed) return selection
  const within = selectionWithinDrawn(selection, geometry)
  if (within === selection) return selection
  const laidOut = new Set(layout.taskGroups.map((taskGroup) => taskGroup.taskGroupId))
  const pinned = new Set(pinnedTaskGroupIdsOf(settings))
  const inGeometry = new Set(geometry.tasks.map((task) => task.taskUid))
  const isLeftOutUnnamed = (taskGroupId: string): boolean =>
    !laidOut.has(taskGroupId) && (layout.stackSafetyCapReached !== null || pinned.has(taskGroupId))
  const undecided = new Set(
    (schedule.tasks ?? [])
      .filter((task) => isLeftOutUnnamed(task.grs.taskGroupId) && !inGeometry.has(task.uid))
      .map((task) => task.uid),
  )
  if (undecided.size === 0) return within
  const kept = new Set(within.items.flatMap((item) => (item.kind === 'task' ? [item.uid] : [])))
  const items = selection.items.filter(
    (item) => item.kind !== 'task' || kept.has(item.uid) || undecided.has(item.uid),
  )
  return items.length === selection.items.length ? selection : { items, isOrdered: selection.isOrdered }
}
