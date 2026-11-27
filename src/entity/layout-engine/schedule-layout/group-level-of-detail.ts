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
// Why: read over rows TD-1 to TD-3 let through, so a shown task group never beats HF-7 or HR-6.
// Temporary: CR-851 showMode: JDG-3662, JDG-3680 (a shown group and the path down to it stay drawn past the depth),
// written here first. Until: the showMode seat checks this rule against JDG-3662..3685.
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

// Spec: LC-2, FR-018, S-629
// Temporary: CR-851 showMode: a stored automaticallyShownDepth wins (JDG-3665); without one the alpha rule over the
// vertical ratio stands in for the Zoom to Fit choice of JDG-3669. Until: the showMode seat lands JDG-3667..3669.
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
