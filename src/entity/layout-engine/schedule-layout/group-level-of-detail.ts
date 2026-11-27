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

// Spec: LC-2, FR-018, S-629, S-87, S-88, FR-055
// Why: a stored automaticallyShownDepth is drawn as stored (closed range, depth <= it); the opening and the fit
// store the one Zoom to Fit picks (view-place.ts, fitZoom).
// Why: with none stored, the depth the ratio reaches by the S-87/S-88 thresholds stands in (the fit lands there).
/** @purity pure */
export function groupDepthLimit(settings: DrawnSettings): number {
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
// Trap: never retype this: the fit lands the ratio on it and groupDepthLimit reads it back,
// so an ulp apart draws one depth shallower.
/** @purity pure */
export function groupDepthThresholdOf(depth: number, settings: DrawnSettings): number {
  return settings.groupLevelOfDetailBase * Math.pow(settings.groupLevelOfDetailRatio, depth - 2)
}
