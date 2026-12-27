// File: ScheduleLayout: the vertical scroll: unpinned task groups and tasks move by the view place (OP-10a).
// @unit      UF-142  (docs/spec/05-07-design.md, table T-075)
// @component ScheduleLayout, layer layoutEngine (table T-062)
// @purity    pure

import { storedViewPlaceOf, type DocumentSettings } from '../../document-model/document-settings/document-settings'
import type { TaskGroupPlacement, TaskPlacement } from './schedule-layout'

type SlabOf = Pick<TaskGroupPlacement, 'taskGroupId' | 'y' | 'height'>

interface TaskGroupAnchor {
  readonly scrollTaskGroupId: string | null
  readonly scrollTaskGroupFraction: number
}

// Spec: OP-10a, S-176
// Why: the one measure a share of a task group is read against, so a top edge stored by one reader lands where
// another reads it: down to the next task group's top, or its own height when it is the last.
/** @purity pure */
export function heightToNextTaskGroupOf(taskGroup: SlabOf, below: SlabOf | undefined): number {
  return below === undefined ? taskGroup.height : below.y - taskGroup.y
}

// Spec: OP-10a, S-176, IMPS-955
/** @purity pure */
export function scrollOffsetOf(
  taskGroups: readonly TaskGroupPlacement[],
  settings: DocumentSettings,
  taskGroupLanesY: number,
): number {
  const place = storedViewPlaceOf(settings)
  const anchoredAt = taskGroups.findIndex((taskGroup) => taskGroup.taskGroupId === place.topEdgeTaskGroupId)
  if (anchoredAt < 0) return 0
  const held = Number.isFinite(place.topEdgeTaskGroupFraction) ? place.topEdgeTaskGroupFraction : 0
  const carriedRows = Math.floor(held)
  const reachedAt = Math.min(taskGroups.length - 1, Math.max(0, anchoredAt + carriedRows))
  const taskGroup = taskGroups[reachedAt]
  if (taskGroup === undefined) return 0
  return taskGroup.y + (held - carriedRows) * heightToNextTaskGroupOf(taskGroup, taskGroups[reachedAt + 1]) - taskGroupLanesY
}

/** @purity pure */
export function scrolledTaskGroups(taskGroups: readonly TaskGroupPlacement[], offsetY: number): readonly TaskGroupPlacement[] {
  if (offsetY === 0) return taskGroups
  return taskGroups.map(/** @purity pure */ (taskGroup) => {
    if (taskGroup.isPinned === true) return taskGroup
    return {
      ...taskGroup,
      y: taskGroup.y - offsetY,
      stackTops: taskGroup.stackTops.map((top) => top - offsetY),
    }
  })
}

/** @purity pure */
export function scrolledPlacements(
  placements: readonly TaskPlacement[],
  offsetY: number,
  pinnedIdsPlaced: ReadonlySet<string>,
): readonly TaskPlacement[] {
  if (offsetY === 0) return placements
  return placements.map((one) =>
    pinnedIdsPlaced.has(one.taskGroupId) ? one : { ...one, y: one.y - offsetY },
  )
}

// Spec: OP-10a, S-176
/** @purity pure */
export function taskGroupIndexAtTopEdge(taskGroups: readonly SlabOf[], y: number): number | null {
  for (let at = 0; at < taskGroups.length; at++) {
    const taskGroup = taskGroups[at]
    if (taskGroup === undefined) continue
    const next = taskGroups[at + 1]
    const end = next === undefined ? taskGroup.y + taskGroup.height : next.y
    if (y >= taskGroup.y && y < end) return at
  }
  return null
}

// Spec: OP-10a, S-78, S-176, IMPS-790, IMPS-955
// Why: the inverse of scrollOffsetOf, beside it: the wheel, the zoom and the jump (SJ-5) all turn a top edge into an anchor.
/** @purity pure */
export function taskGroupAtHeightIn(
  taskGroups: readonly SlabOf[],
  y: number,
  held: TaskGroupAnchor,
): TaskGroupAnchor {
  const at = taskGroupIndexAtTopEdge(taskGroups, y)
  if (at === null) return held
  const taskGroup = taskGroups[at]
  const below = taskGroups[at + 1]
  if (taskGroup === undefined) return held
  const slab = heightToNextTaskGroupOf(taskGroup, below)
  if (slab <= 0) return held
  const into = y - taskGroup.y
  if (into >= slab && below !== undefined) {
    return { scrollTaskGroupId: below.taskGroupId, scrollTaskGroupFraction: 0 }
  }
  // Why: into < slab here, so the share is below 1 but for rounding, which wraps to 0 as a day's fraction does.
  const share = into / slab
  return { scrollTaskGroupId: taskGroup.taskGroupId, scrollTaskGroupFraction: share < 1 ? share : 0 }
}

