// File: ScheduleGeometry: the vertices of the progress line at the status date (FR-014).
// @unit      UF-147  (docs/spec/05-07-design.md, table T-075)
// @component ScheduleGeometry, layer layoutEngine (table T-062)
// @purity    pure

import { isCanvasElementVisible, isTimeOfDayVisibleOf } from '../../document-model/document-settings/document-settings'
import {
  coveredDayReaderOf,
  defaultMinutesOf,
  edgeInstantOf,
  instantOnSide,
  progressStatus,
  progressPointDayOf,
  startSideOf,
  type CalendarDay,
  type Task,
} from '../../document-model/schedule/schedule'
import { xFromDay, xOfInstant, type TaskPlacement } from '../schedule-layout/schedule-layout'
import { point, statusLineXOf, type GeometryInputs, type Path, type Point } from './schedule-geometry'

// Spec: IMPS-1439, PL-3, PL-4, PL-5, IMPS-2360
// Why: the day comes from progressPointDayOf, which VS-6 reads too; the in-progress x stays the drawn actual bar's end.
// Trap: an in-progress task with no stop has no day there, yet its zero-width actual bar still places a vertex.
/** @purity pure */
function vertexXOf(inputs: GeometryInputs, task: Task, placed: TaskPlacement,
                   statusDate: CalendarDay): number | null {
  if (progressStatus(task) === 'inProgress') {
    return placed.actualX === null ? null : placed.actualX + placed.actualWidth
  }
  const day = progressPointDayOf(task, statusDate, coveredDayReaderOf(inputs.within))
  if (day === null) return null
  if (isTimeOfDayVisibleOf(inputs.settings)) return xFromDay(inputs.layout, day)
  // Why: a vertex off an actual bar marks the resume of a suspended task or the planned start (PL-3, PL-4), where IMPS-2360 puts it.
  const text = progressStatus(task) === 'suspendedWithResumeDate' ? task.plannedResume : task.start
  const at = edgeInstantOf(text, startSideOf(task), (held, side) => instantOnSide(inputs.within, held, side), false, defaultMinutesOf(inputs.within))
  return at === null ? null : xOfInstant(inputs.layout, at)
}

// Spec: IMPS-1440, IMPS-1442
/** @purity pure */
function leftmostVertexXOf(inputs: GeometryInputs, placements: readonly TaskPlacement[],
                           statusDate: CalendarDay): number | null {
  let x: number | null = null
  for (const placed of placements) {
    const task = inputs.taskByUid.get(placed.taskUid)
    if (task === undefined) continue
    const vertex = vertexXOf(inputs, task, placed, statusDate)
    if (vertex !== null && (x === null || vertex < x)) x = vertex
  }
  return x
}

// Spec: FR-014, LF-12, IMPS-1440, IMPS-1441, IMPS-1442, IMPS-1443, SWS-5
/** @purity pure */
export function progressLineOf(inputs: GeometryInputs): Path {
  const { layout, settings, statusDate } = inputs
  if (!isCanvasElementVisible(settings, 'isProgressLineVisible') || statusDate === null) return []
  const first = layout.taskGroups[0]
  const last = layout.taskGroups[layout.taskGroups.length - 1]
  if (first === undefined || last === undefined) return []

  const baseX = statusLineXOf(inputs, statusDate)
  const half = layout.rectangleHeight / 2
  // Why: bucketed by task group and Stack Tier: by task group alone each Stack Tier rescans its task group, quadratic once Tasks overlap (NFR-013).
  const byStackTier = new Map<string, TaskPlacement[][]>()
  for (const placed of layout.placements) {
    const stackTiers = byStackTier.get(placed.taskGroupId) ?? []
    const held = stackTiers[placed.stack] ?? []
    held.push(placed)
    stackTiers[placed.stack] = held
    byStackTier.set(placed.taskGroupId, stackTiers)
  }

  const points: Point[] = [point(baseX, first.y - settings.progressLineOverhangPx)]
  for (const taskGroup of layout.taskGroups) {
    const stackTiers = byStackTier.get(taskGroup.taskGroupId)
    // Trap: sort by top, not Stack Tier index: with S-58 'up' the index descends in y and the line zig-zags.
    const stackTiersByTop = taskGroup.stackTops
      .map((top, stackTier) => ({ top, stackTier }))
      .sort((a, b) => a.top - b.top)
    for (const { top, stackTier } of stackTiersByTop) {
      const x = leftmostVertexXOf(inputs, stackTiers?.[stackTier] ?? [], statusDate)
      points.push(point(x ?? baseX, top + half))
    }
  }
  points.push(point(baseX, last.y + last.height + settings.progressLineOverhangPx))
  return points
}
