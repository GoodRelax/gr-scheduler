// File: ScheduleLayout: the fit: the zooms and the view place that show the whole schedule (FR-055).
// @unit      UF-143  (docs/spec/05-07-design.md, table T-075)
// @component ScheduleLayout, layer layoutEngine (table T-062)
// @purity    pure

import {
  SETTINGS_CONSTANTS,
  dayWidthPxOf,
  pinnedTaskGroupIdsOf,
  scrollPositionOf,
  storedViewPlaceOf,
  withDayWidthPx,
  withVerticalZoomRatio,
  type DocumentSettings,
  type StoredViewPlace,
  type DrawnSettings,
} from '../../document-model/document-settings/document-settings'
import { dateTextOf, type CalendarDay, type ScheduleData } from '../../document-model/schedule/schedule'
import { drawnSettingsOf, type ScreenRegions } from '../screen-regions/screen-regions'
import { drawnGroups } from './drawn-task-groups'
import { groupDepthThresholdOf } from './group-level-of-detail'
import { layoutFromSchedule, type ScheduleLayout } from './schedule-layout'
import { zoomYAtPlanHeightFloor } from './shape-cross-sections'
import { dateAtX, xFromDay } from './time-axis'

// Spec: FR-055, OP-10, S-75, S-76, S-629, S-630
export interface FitToScreen {
  readonly dayWidthPx: number
  readonly verticalZoomRatio: number
  readonly automaticallyShownDepth: number
  readonly scrollPosition: NonNullable<DocumentSettings['scrollPosition']>
  readonly floorVerticalZoomRatio: number
}

// Trap: the solve runs in multiples of this day width (the zoom of 1), so NotStoredZoom keeps its S-75 bounds
// as ratios; a bound in px would land the fit 3.75 times off.
const UNIT_DAY_WIDTH_PX = dayWidthPxOf({})

export interface NotStoredZoom {
  readonly step: number
  readonly min: number
  readonly max: number
}

/** @purity pure */
function landingZoomY(depth: number, settings: DrawnSettings, step: number): number {
  if (depth <= 1) return groupDepthThresholdOf(2, settings) / step
  return groupDepthThresholdOf(depth, settings)
}

/** @purity pure */
function deepestDrawnDepth(schedule: ScheduleData, settings: DocumentSettings, shownTaskUids: ReadonlySet<number> | null): number {
  let deepest = 0
  for (const row of drawnGroups(schedule, shownTaskUids, new Set(pinnedTaskGroupIdsOf(settings)))) {
    if (row.depth > deepest) deepest = row.depth
  }
  return Math.min(deepest, SETTINGS_CONSTANTS.maxGroupDepth)
}

// Spec: IMPS-1458
/** @purity pure */
function clampedZoom(value: number, zoom: NotStoredZoom): number {
  const lifted = Number.isFinite(zoom.min) ? Math.max(zoom.min, value) : value
  return Number.isFinite(zoom.max) ? Math.min(zoom.max, lifted) : lifted
}

const FIT_MARGIN_SIDES = 2

// Why: the labels follow zoomY and not zoomX, so the extent is near-linear in zoomX and a few
// secant steps land it; a fixed count keeps a stepped extent from running on.
const FIT_SOLVE_STEPS = 6

// Why: a width closer than half a pixel to the room draws the same picture.
const FIT_WIDTH_TOLERANCE_PX = 0.5

interface FitRun {
  readonly zoomX: number
  readonly run: ScheduleLayout
}

// Spec: FR-055, LF-16, IMPS-808
/** @purity pure */
function fitsTaskGroupArea(run: ScheduleLayout, regions: ScreenRegions): boolean {
  // Provisional: OPQ-9
  if (run.stackSafetyCapReached !== null) return false
  const remainderTop = run.scrollAreaY ?? regions.taskGroupArea.y
  return run.contentHeight <= regions.taskGroupArea.y + regions.taskGroupArea.height - remainderTop
}

// Spec: IMPS-808
/** @purity pure */
function deepestFittingDepth(
  deepest: number,
  runAtCap: (cap: number) => ScheduleLayout,
  fits: (run: ScheduleLayout) => boolean,
): number {
  for (let candidate = deepest; candidate >= 1; candidate--) {
    if (fits(runAtCap(candidate))) return candidate
  }
  return 1
}

/** @purity pure */
function nextFitZoomX(last: FitRun, before: FitRun | undefined, room: number): number {
  const width = last.run.contentWidth
  if (width <= 0) return last.zoomX
  if (before !== undefined && before.zoomX !== last.zoomX) {
    const slope = (width - before.run.contentWidth) / (last.zoomX - before.zoomX)
    if (slope > 0) return last.zoomX + (room - width) / slope
  }
  return (last.zoomX * room) / width
}

/** @purity pure */
function isWidthSettled(run: ScheduleLayout, room: number): boolean {
  const spare = room - run.contentWidth
  return run.contentWidth <= 0 || (spare >= 0 && spare <= FIT_WIDTH_TOLERANCE_PX)
}

// Spec: IMPS-804, IMPS-809
// Why: the widest run that fits; when none does (the labels alone are wider), the narrowest one.
/** @purity pure */
function widthFittedRun(
  runAtX: (zoomX: number) => ScheduleLayout,
  from: number,
  room: number,
  zoom: NotStoredZoom,
): FitRun {
  const tried: FitRun[] = [{ zoomX: from, run: runAtX(from) }]
  for (let step = 1; step < FIT_SOLVE_STEPS; step++) {
    const last = tried[tried.length - 1]!
    if (isWidthSettled(last.run, room)) break
    const next = clampedZoom(nextFitZoomX(last, tried[tried.length - 2], room), zoom)
    if (!(next > 0) || tried.some((one) => one.zoomX === next)) break
    tried.push({ zoomX: next, run: runAtX(next) })
  }
  const fitting = tried.filter((one) => one.run.contentWidth <= room)
  const pool = fitting.length > 0 ? fitting : tried
  const zoomX = (fitting.length > 0 ? Math.max : Math.min)(...pool.map((one) => one.zoomX))
  return pool.find((one) => one.zoomX === zoomX)!
}

// Spec: IMPS-804, IMPS-808, IMPS-809
/** @purity pure */
function landedFit(
  deepestFitting: number,
  landingAt: (depth: number) => number,
  solveAt: (depth: number, zoomY: number) => FitRun,
  fits: (run: ScheduleLayout) => boolean,
): { readonly zoomY: number; readonly depth: number; readonly fitted: FitRun } {
  for (let depth = deepestFitting; ; depth--) {
    const zoomY = landingAt(depth)
    const fitted = solveAt(depth, zoomY)
    if (depth <= 1 || fits(fitted.run)) return { zoomY, depth, fitted }
  }
}

// Spec: IMPS-810
/** @purity pure */
function fittedLeftEdge(
  chosen: ScheduleLayout,
  margin: number,
): { readonly day: CalendarDay; readonly offset: number } | null {
  if (chosen.contentX0 === null || !(chosen.pxPerDay > 0)) return null
  const leftX = chosen.contentX0 - margin
  const day = dateAtX(chosen, leftX)
  if (day === null) return null
  const into = (leftX - xFromDay(chosen, day)) / chosen.pxPerDay
  return { day, offset: into > 0 && into < 1 ? into : 0 }
}

/** @purity pure */
function fitOfEmpty(stored: StoredViewPlace, deepest: number, floorZoomY: number): FitToScreen {
  return {
    dayWidthPx: UNIT_DAY_WIDTH_PX,
    verticalZoomRatio: 1,
    automaticallyShownDepth: Math.max(1, deepest),
    scrollPosition: scrollPositionOf({ ...stored, leftEdgeDayFraction: 0 }),
    floorVerticalZoomRatio: floorZoomY,
  }
}

/** @purity pure */
function fitOfLanded(
  landed: { readonly zoomY: number; readonly depth: number; readonly fitted: FitRun },
  margin: number,
  stored: StoredViewPlace,
  floorZoomY: number,
): FitToScreen {
  const chosen = landed.fitted.run
  const left = fittedLeftEdge(chosen, margin)
  const topEdgeTaskGroupId =
    chosen.taskGroups.find((taskGroup) => taskGroup.isPinned !== true)?.taskGroupId ?? stored.topEdgeTaskGroupId
  return {
    dayWidthPx: landed.fitted.zoomX * UNIT_DAY_WIDTH_PX,
    verticalZoomRatio: landed.zoomY,
    automaticallyShownDepth: landed.depth,
    scrollPosition: scrollPositionOf({
      leftEdgeDay: left === null ? stored.leftEdgeDay : dateTextOf(left.day),
      leftEdgeDayFraction: left === null ? 0 : left.offset,
      topEdgeTaskGroupId,
      topEdgeTaskGroupFraction: 0,
    }),
    floorVerticalZoomRatio: floorZoomY,
  }
}

// Spec: FR-055, S-332, TV-1, WT-8, IMPS-805, IMPS-807, IMPS-809
// Temporary: spec clamps both axes to S-75/S-76 (FR-016); here only zoomX is (DFC-726). Until: DFC-726 is fixed.
// Why: the fit picks automaticallyShownDepth (the deepest that fits, S-629) and answers it beside the ratio.
// Temporary: CR-853 I-5: the ratio still lands on the depth's S-87/S-88 threshold, not 1. Until: CR-853 lands.
/** @purity pure */
export function fitZoom(
  schedule: ScheduleData,
  settings: DocumentSettings,
  regions: ScreenRegions,
  zoom: NotStoredZoom,
  taskGroupControlsHeightPx?: number,
  shownTaskUids: ReadonlySet<number> | null = null,
): FitToScreen {
  const drawn = drawnSettingsOf(settings)
  const floorZoomY = zoomYAtPlanHeightFloor(drawn)
  const deepest = deepestDrawnDepth(schedule, settings, shownTaskUids)
  const runAt = (zoomX: number, zoomY: number, cap: number): ScheduleLayout =>
    layoutFromSchedule(
      schedule, withVerticalZoomRatio(withDayWidthPx(settings, zoomX * UNIT_DAY_WIDTH_PX), zoomY), regions, cap,
      taskGroupControlsHeightPx, shownTaskUids,
    )

  const atUnity = runAt(1, floorZoomY, deepest)
  const stored = storedViewPlaceOf(settings)
  if (atUnity.taskGroups.length === 0 && atUnity.stackSafetyCapReached === null) {
    return fitOfEmpty(stored, deepest, floorZoomY)
  }
  const margin = regions.taskGroupArea.width * NOT_STORED_FIT_MARGIN['S-332']
  const room = regions.taskGroupArea.width - FIT_MARGIN_SIDES * margin
  const from = atUnity.contentWidth <= 0 ? 1 : clampedZoom(room / atUnity.contentWidth, zoom)
  const fits = (run: ScheduleLayout): boolean => fitsTaskGroupArea(run, regions)
  const landed = landedFit(
    deepestFittingDepth(deepest, (cap) => runAt(from, floorZoomY, cap), fits),
    (depth) => landingZoomY(depth, drawn, zoom.step),
    (depth, zoomY) =>
      widthFittedRun((zoomX) => runAt(zoomX, Math.max(zoomY, floorZoomY), depth), from, room, zoom),
    fits,
  )
  return fitOfLanded(landed, margin, stored, floorZoomY)
}

// <generated -- do not edit by hand>
// Single source of truth:
//   docs/spec/_source/settings.json (table T-206)
// Rebuild: npm run gen   ||   npm run gen:check fails on drift.
// Spec: T-206
const NOT_STORED_FIT_MARGIN: {
  readonly 'S-332': number
} = {
  'S-332': 0.025,
}
// </generated>
