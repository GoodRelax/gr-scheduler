// File: ItemHitArea: a label pulled to the lanes' left edge answers a press where it is drawn (IMPS-2072).
// @unit      UF-249  (docs/spec/05-07-design.md, table T-075)
// @component ItemHitArea, layer layoutEngine (table T-062)
// @purity    pure

import type { DrawnGeometry } from '../schedule-geometry/schedule-geometry'
import type { ScreenRect } from '../screen-regions/screen-regions'
import { grown, isCutAway, isInsideRect, isScrolling, rightOf, type GrabSizes, type Hit } from './item-hit-area'

type TaskGeometry = DrawnGeometry['tasks'][number]

// Spec: GA-18, S-284
/** @purity pure */
function markerBoxOf(task: TaskGeometry, sizes: GrabSizes): ScreenRect | null {
  const marker = task.marker
  if (marker === null) return null
  const side = marker.radius * 2
  return grown({ x: marker.center.x - marker.radius, y: marker.center.y - marker.radius, width: side, height: side },
    sizes['S-284'], sizes['S-284'])
}

// Spec: IMPS-2072, IMPS-2034, IMPS-1695
// Why: the pulled parts only, left to right, each gap as tall as the taller of its two neighbors.
/** @purity pure */
export function pulledLabelBoxesOf(task: TaskGeometry, sizes: GrabSizes): readonly ScreenRect[] {
  const pulled = task.pulled
  if (pulled === undefined || pulled.isHidden) return []
  const named = pulled.isNamePulled ? [markerBoxOf(task, sizes), task.label] : []
  const parts = [pulled.markBox, pulled.isAssigneePulled ? task.assigneeLabel : null, ...named]
    .filter(/** @purity pure */ (box): box is ScreenRect => box !== null)
  const gaps = parts.slice(1).map(/** @purity pure */ (box, index) => {
    const before = parts[index]!
    const taller = before.height >= box.height ? before : box
    return { x: rightOf(before), y: taller.y, width: box.x - rightOf(before), height: taller.height }
  })
  return [...parts, ...gaps.filter(/** @purity pure */ (gap) => gap.width > 0)]
}

// Spec: GA-7, GA-8, TY-1, ZO-10
/** @purity pure */
function isOnSlopeHandle(geometry: DrawnGeometry, x: number, y: number, sizes: GrabSizes): boolean {
  const sides = [sizes['S-268'], sizes['S-269']]
  return geometry.tasks.some(/** @purity pure */ (task) => task.slopeHandles.some(/** @purity pure */ (at, index) =>
    Math.abs(x - at.x) <= (sides[index] ?? 0) / 2 && Math.abs(y - at.y) <= (sides[index] ?? 0) / 2))
}

// Spec: IMPS-2072, GR-10, GR-11, GA-18, PE-1, PE-8, PE-10, MK-13, IMPS-1520, IMPS-1521, IMPS-2040, IMPS-2052, FR-098
// Why: inside the box the assignee label's text answers GR-11 and the marker's box the marker; the rest is GR-10.
// Trap: the selected Task's slope handles are drawn in front (ZO-10), so they answer first (IMPS-2072).
/** @purity pure */
export function pulledLabelHitOf(geometry: DrawnGeometry, sizes: GrabSizes, x: number, y: number): Hit | null {
  const cut = geometry.pinnedBand ?? null
  if (isOnSlopeHandle(geometry, x, y, sizes)) return null
  for (const task of geometry.tasks) {
    if (isCutAway(cut, isScrolling(cut, task.taskUid), y)) continue
    if (!pulledLabelBoxesOf(task, sizes).some(/** @purity pure */ (box) => isInsideRect(x, y, box))) continue
    const item = { kind: 'task', taskUid: task.taskUid } as const
    const assignee = task.pulled?.isAssigneePulled === true ? task.assigneeLabel : null
    if (assignee !== null && isInsideRect(x, y, assignee)) return { item, grab: 'GR-11', isPulled: true }
    const marker = markerBoxOf(task, sizes)
    if (marker !== null && isInsideRect(x, y, marker)) return { item, grab: 'GA-18', isPulled: true }
    return { item, grab: 'GR-10', isPulled: true }
  }
  return null
}
