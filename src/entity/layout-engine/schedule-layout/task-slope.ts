// File: ScheduleLayout: the drawn widths of the two slopes of a task, from the minutes the document holds, kept within the shape (FD-6).
// @unit      UF-313  (docs/spec/05-07-design.md, table T-075)
// @component ScheduleLayout, layer layoutEngine (table T-062)
// @purity    pure

import type { DrawnSettings } from '../../document-model/document-settings/document-settings'
import { MINUTES_PER_CALENDAR_DAY, type Task } from '../../document-model/schedule/schedule'
import type { ShapeKind, TaskPlacement } from './schedule-layout'

interface DrawnSlope {
  readonly startSlope: number
  readonly finishSlope: number
}

type PlanMinutesOf = (task: Task) => number | null

// Spec: FD-6, IV-12, RV-6
// Why: the slopes share the elapsed minutes from start to finish, not the day columns the bar covers, so FD-6 clips where IV-12 refuses.
/** @purity pure */
function slopeRoomOf(task: Task, span: number, pxPerDay: number, planMinutesOf: PlanMinutesOf, settings: DrawnSettings): number {
  if (task.grs.startSlopeElapsedMinutes === undefined && task.grs.finishSlopeElapsedMinutes === undefined) return span
  const minutes = planMinutesOf(task)
  const room = minutes === null ? span : Math.min(span, minutes * pxPerMinuteOf(pxPerDay))
  return Math.max(room, settings.minShapeWidthPx)
}

// Spec: IMPS-2118
/** @purity pure */
function pxPerMinuteOf(pxPerDay: number): number {
  return pxPerDay / MINUTES_PER_CALENDAR_DAY
}

// Spec: FD-5, FD-6, FD-6b
/** @purity pure */
function clampedSlope(task: Task, kind: ShapeKind, span: number, pxPerDay: number): DrawnSlope {
  if (kind !== 'rectangle' && kind !== 'chevron') return { startSlope: 0, finishSlope: 0 }
  const asPixels = (minutes: number | undefined): number => Math.max(0, (minutes ?? 0) * pxPerMinuteOf(pxPerDay))
  const rawIn = asPixels(task.grs.startSlopeElapsedMinutes)
  const rawOut = asPixels(task.grs.finishSlopeElapsedMinutes)
  if (rawIn + rawOut <= span) return { startSlope: rawIn, finishSlope: rawOut }
  if (kind === 'chevron') {
    const ratio = span / (rawIn + rawOut)
    return { startSlope: rawIn * ratio, finishSlope: rawOut * ratio }
  }
  const startSlope = Math.min(rawIn, span)
  return { startSlope, finishSlope: Math.min(rawOut, span - startSlope) }
}

// Spec: FD-4, FD-5, FD-6a
/** @purity pure */
export function placedSlopeOf(task: Task, slope: DrawnSlope):
  Pick<TaskPlacement, 'startSlopePx' | 'finishSlopePx' | 'isStartSlopeUnset' | 'isFinishSlopeUnset'> {
  return {
    startSlopePx: slope.startSlope,
    finishSlopePx: slope.finishSlope,
    isStartSlopeUnset: task.grs.startSlopeElapsedMinutes === undefined,
    isFinishSlopeUnset: task.grs.finishSlopeElapsedMinutes === undefined,
  }
}

// Spec: FD-5, FD-6, IMPS-2118
/** @purity pure */
export function drawnSlopeOf(task: Task, kind: ShapeKind, span: number, pxPerDay: number, planMinutesOf: PlanMinutesOf, settings: DrawnSettings): DrawnSlope {
  return clampedSlope(task, kind, slopeRoomOf(task, span, pxPerDay, planMinutesOf, settings), pxPerDay)
}
