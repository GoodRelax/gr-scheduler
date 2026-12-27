// File: ScheduleLayout: the pinned band: pinned task groups lifted to the top, the rest shifted below (FR-098).
// @unit      UF-141  (docs/spec/05-07-design.md, table T-075)
// @component ScheduleLayout, layer layoutEngine (table T-062)
// @purity    pure

import { pinnedTaskGroupIdsOf, type DrawnSettings } from '../../document-model/document-settings/document-settings'
import type { ScreenRect, ScreenRegions } from '../screen-regions/screen-regions'
import type { TaskGroupPlacement, LayoutInView, TaskPlacement } from './schedule-layout'

interface PinnedBand {
  readonly height: number
  readonly scrollAreaY: number
  readonly scrollingContentHeight: number
  readonly pinnedIdsPlaced: ReadonlySet<string>
  readonly droppedPinnedIds: ReadonlySet<string>
  readonly shiftByTaskGroupId: ReadonlyMap<string, number>
}

// Spec: FR-098, IMPS-781
/** @purity pure */
function pinnedTaskGroupPlacementsOf(
  taskGroupPlacements: readonly TaskGroupPlacement[],
  settings: DrawnSettings,
): ReadonlyMap<string, TaskGroupPlacement> {
  const placedById = new Map(taskGroupPlacements.map((taskGroup) => [taskGroup.taskGroupId, taskGroup] as const))
  const banded = new Map<string, TaskGroupPlacement>()
  for (const taskGroupId of pinnedTaskGroupIdsOf(settings)) {
    if (banded.has(taskGroupId)) continue
    const taskGroup = placedById.get(taskGroupId)
    if (taskGroup === undefined) continue
    banded.set(taskGroupId, taskGroup)
  }
  return banded
}

// Spec: FR-098, LF-14, IMPS-780, IMPS-781, IMPS-782, IMPS-783, IMPS-788
/** @purity pure */
export function pinnedBandOf(
  taskGroupPlacements: readonly TaskGroupPlacement[],
  settings: DrawnSettings,
  regions: ScreenRegions,
): PinnedBand {
  const banded = pinnedTaskGroupPlacementsOf(taskGroupPlacements, settings)

  const shiftByTaskGroupId = new Map<string, number>()
  const inBand = new Set<string>()
  const dropped = new Set<string>()
  const taskGroupLanesBottom = regions.taskGroupLanes.y + regions.taskGroupLanes.height
  let bandY = regions.taskGroupLanes.y
  for (const taskGroup of banded.values()) {
    if (dropped.size > 0 || bandY + taskGroup.height > taskGroupLanesBottom) {
      dropped.add(taskGroup.taskGroupId)
      continue
    }
    shiftByTaskGroupId.set(taskGroup.taskGroupId, bandY - taskGroup.y)
    inBand.add(taskGroup.taskGroupId)
    bandY += taskGroup.height + settings.taskGroupGapPx
  }
  const height = Math.max(0, bandY - regions.taskGroupLanes.y - settings.taskGroupGapPx)
  // Trap: inBand, not banded: with every pin dropped there is no band and no gap.
  const scrollAreaY = regions.taskGroupLanes.y + (inBand.size === 0 ? 0 : height + settings.taskGroupGapPx)

  let scrollY = scrollAreaY
  for (const taskGroup of taskGroupPlacements) {
    // Trap: banded, not inBand: a dropped pin must not come back as a scrolling task group.
    if (banded.has(taskGroup.taskGroupId)) continue
    shiftByTaskGroupId.set(taskGroup.taskGroupId, scrollY - taskGroup.y)
    scrollY += taskGroup.height + settings.taskGroupGapPx
  }
  const scrollingContentHeight = Math.max(0, scrollY - scrollAreaY - settings.taskGroupGapPx)

  return {
    height,
    scrollAreaY,
    scrollingContentHeight,
    pinnedIdsPlaced: inBand,
    droppedPinnedIds: dropped,
    shiftByTaskGroupId,
  }
}

// Spec: LF-14, SJ-8
/** @purity pure */
export function pinnedBandFieldsOf(band: PinnedBand): Pick<LayoutInView, 'pinnedBandHeight' | 'scrollAreaY' | 'droppedPinnedTaskGroupIds'> {
  return { pinnedBandHeight: band.height, scrollAreaY: band.scrollAreaY, droppedPinnedTaskGroupIds: band.droppedPinnedIds }
}

// Spec: FR-098, IMPS-780, IMPS-784
/** @purity pure */
export function liftedTaskGroups(
  taskGroupPlacements: readonly TaskGroupPlacement[],
  band: {
    readonly pinnedIdsPlaced: ReadonlySet<string>
    readonly droppedPinnedIds: ReadonlySet<string>
    readonly shiftByTaskGroupId: ReadonlyMap<string, number>
  },
): readonly TaskGroupPlacement[] {
  const kept = taskGroupPlacements.filter((taskGroup) => !band.droppedPinnedIds.has(taskGroup.taskGroupId))
  return kept.map(/** @purity pure */ (taskGroup) => {
    const shift = band.shiftByTaskGroupId.get(taskGroup.taskGroupId) ?? 0
    const isPinned = band.pinnedIdsPlaced.has(taskGroup.taskGroupId)
    if (shift === 0 && !isPinned) return taskGroup
    return {
      ...taskGroup,
      y: taskGroup.y + shift,
      stackTops: taskGroup.stackTops.map((top) => top + shift),
      isPinned,
    }
  })
}

/** @purity pure */
export function shiftedPlacements(
  placements: readonly TaskPlacement[],
  shiftByTaskGroupId: ReadonlyMap<string, number>,
  droppedPinnedIds: ReadonlySet<string>,
): readonly TaskPlacement[] {
  const kept = placements.filter((one) => !droppedPinnedIds.has(one.taskGroupId))
  return kept.map(/** @purity pure */ (one) => {
    const shift = shiftByTaskGroupId.get(one.taskGroupId) ?? 0
    return shift === 0 ? one : { ...one, y: one.y + shift }
  })
}

// Spec: SJ-8
// Why: a pin left out of the band (FR-098) is never shown; another undrawn task group takes any room below the pins as enough.
/** @purity pure */
export function hasRoomBelowPinsIn(layout: LayoutInView, taskGroupLanes: ScreenRect, taskGroupId: string | null): boolean {
  if (taskGroupId !== null && layout.droppedPinnedTaskGroupIds?.has(taskGroupId) === true) return false
  const room = taskGroupLanes.height - (layout.pinnedBandHeight ?? 0)
  const drawn = taskGroupId === null ? undefined : layout.taskGroups.find((taskGroup) => taskGroup.taskGroupId === taskGroupId)
  return drawn === undefined ? room > 0 : room >= drawn.height
}
