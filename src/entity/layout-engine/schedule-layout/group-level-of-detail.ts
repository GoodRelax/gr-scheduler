// File: ScheduleLayout: how deep the drawn task groups go at the vertical zoom (table T-005a, L-3).
// @unit      UF-139  (docs/spec/05-07-design.md, table T-075)
// @component ScheduleLayout, layer layoutEngine (table T-062)
// @purity    pure

import {
  automaticallyShownDepthOf,
  verticalZoomRatioOf,
  type DrawnSettings,
} from '../../document-model/document-settings/document-settings'
import type { TaskGroup } from '../../document-model/schedule/schedule'

// Spec: FR-018, T-329, AT-153, IMPS-778, TD-6, TD-7, IMPS-1985
// Why: read over rows TD-1 to TD-3 let through, so a shown task group never beats HF-7 or HR-6; a shown task group
// and the path down to it stay drawn past the depth, and a pin alone keeps no path (it is no shown row of TD-2/TD-3).
/** @purity pure */
export function keptInViewByShowMode(unfoldedTaskGroups: readonly TaskGroup[]): ReadonlySet<string> {
  const byId = new Map(unfoldedTaskGroups.map((taskGroup) => [taskGroup.id, taskGroup]))
  const kept = new Set<string>()
  for (const taskGroup of unfoldedTaskGroups) {
    if (taskGroup.showMode !== 'shown') continue
    for (let at: TaskGroup | undefined = taskGroup; at !== undefined && !kept.has(at.id);) {
      kept.add(at.id)
      at = at.parentTaskGroupId === undefined ? undefined : byId.get(at.parentTaskGroupId)
    }
  }
  return kept
}

// Spec: LC-2, FR-018, S-629, S-87, S-88, FR-055, IMPS-773, IMPS-775, IMPS-776, TD-4, IMPS-1977, IMPS-811
// Why: a stored automaticallyShownDepth is drawn as stored (closed range, depth <= it); the opening and the fit
// store the one Zoom to Fit picks (view-place.ts, fitZoom).
// Why: with none stored, the depth the ratio reaches by the S-87/S-88 thresholds stands in; the frame draws a chosen one.
/** @purity pure */
export function drawnTaskGroupDepthLimit(settings: DrawnSettings): number {
  const stored = automaticallyShownDepthOf(settings)
  if (stored !== null) return Math.min(Math.max(1, Math.floor(stored)), settings.maxGroupDepth)
  const ratio = verticalZoomRatioOf(settings)
  let limit = 1
  for (let depth = 2; depth <= settings.maxGroupDepth; depth++) {
    if (ratio >= groupDepthThresholdOf(depth, settings)) limit = depth
  }
  return limit
}

// Spec: FR-018, IMPS-771, IMPS-776
/** @purity pure */
export function groupDepthThresholdOf(depth: number, settings: DrawnSettings): number {
  return settings.groupLevelOfDetailBase * Math.pow(settings.groupLevelOfDetailRatio, depth - 2)
}

export type AllOneLevelPress = 'expandAllOneLevel' | 'collapseAllOneLevel'

// Why: null is level 0, the panel head, which holds no value of its own (HR-2); a string is a task group id.
export type AllOneLevelTarget = string | null

// Spec: HR-10, HR-2, SCN-170
// Why: the one switch for BGQA82 question 1 example 3: false leaves level 0 unchosen, so HR-10 never folds the top
// and is faint when only the top is drawn; the press and both armings read it through allOneLevelPressOf.
export const COLLAPSE_ALL_ONE_LEVEL_CHOOSES_LEVEL_ZERO = true

// Why: a parent the document does not hold leaves the task group at the top, as inTreeOrder places it.
/** @purity pure */
function childrenByTargetOf(taskGroups: readonly TaskGroup[]): ReadonlyMap<AllOneLevelTarget, readonly TaskGroup[]> {
  const ids = new Set(taskGroups.map((taskGroup) => taskGroup.id))
  const childrenByTarget = new Map<AllOneLevelTarget, TaskGroup[]>()
  for (const taskGroup of taskGroups) {
    const parentId = taskGroup.parentTaskGroupId
    const target = parentId !== undefined && ids.has(parentId) ? parentId : null
    const siblings = childrenByTarget.get(target)
    if (siblings === undefined) childrenByTarget.set(target, [taskGroup])
    else siblings.push(taskGroup)
  }
  return childrenByTarget
}

// Spec: HR-9, HR-10, IMPS-1991
// Why: level 0 is always drawn (IMPS-1991); no chosen one is below another, so the press order changes nothing.
/** @purity pure */
export function allOneLevelTargetsOf(
  taskGroups: readonly TaskGroup[],
  treePlacedIds: ReadonlySet<string>,
  press: AllOneLevelPress,
): readonly AllOneLevelTarget[] {
  const childrenByTarget = childrenByTargetOf(taskGroups)
  /** @purity pure */
  const treeChildrenOf = (target: AllOneLevelTarget): readonly TaskGroup[] =>
    (childrenByTarget.get(target) ?? []).filter((child) => treePlacedIds.has(child.id))
  /** @purity pure */
  const isChosen = (target: AllOneLevelTarget): boolean => {
    const treeChildren = treeChildrenOf(target)
    if (press === 'expandAllOneLevel') return (childrenByTarget.get(target) ?? []).length > 0 && treeChildren.length === 0
    if (target === null && !COLLAPSE_ALL_ONE_LEVEL_CHOOSES_LEVEL_ZERO) return false
    return treeChildren.length > 0 && treeChildren.every((child) => treeChildrenOf(child.id).length === 0)
  }
  const candidates: readonly AllOneLevelTarget[] = [
    null,
    ...taskGroups.filter((taskGroup) => treePlacedIds.has(taskGroup.id)).map((taskGroup) => taskGroup.id),
  ]
  return candidates.filter(isChosen)
}

// Spec: HF-22, HF-23, IMPS-1979, IMPS-1980
// Why: armed when the press changes how many task groups are collapsed: HR-7 draws every child of a target, and HR-4
// hides every task group below a target that is neither collapsed nor pinned (a pin keeps drawing it, TD-2).
/** @purity pure */
export function isAllOneLevelArmed(
  taskGroups: readonly TaskGroup[],
  targets: readonly AllOneLevelTarget[],
  collapsedIds: ReadonlySet<string>,
  pinnedIds: ReadonlySet<string>,
  press: AllOneLevelPress,
): boolean {
  const childrenByTarget = childrenByTargetOf(taskGroups)
  if (press === 'expandAllOneLevel') {
    return targets.some((target) => (childrenByTarget.get(target) ?? []).some((child) => collapsedIds.has(child.id)))
  }
  // Trap: climbed guards a parentId ring; without it the walk never returns.
  /** @purity pure */
  const hasOneToHideBelow = (target: AllOneLevelTarget, climbed: Set<string>): boolean =>
    (childrenByTarget.get(target) ?? []).some(/** @purity pure */ (child) => {
      if (climbed.has(child.id)) return false
      climbed.add(child.id)
      return (!collapsedIds.has(child.id) && !pinnedIds.has(child.id)) || hasOneToHideBelow(child.id, climbed)
    })
  return targets.some((target) => hasOneToHideBelow(target, new Set()))
}
