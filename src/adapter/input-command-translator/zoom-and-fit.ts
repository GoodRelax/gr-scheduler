// File: InputCommandTranslator: the schedule's zoom: one zoom step, and fitting the whole schedule.
// @unit      UF-92   (docs/spec/05-07-design.md, table T-075)
// @component InputCommandTranslator, layer Adapter (table T-062)
// @purity    pure

import { MINUTES_PER_CALENDAR_DAY, scheduleDataZoneKeyOf, wallTextInZone, textOfTypedFinishSide, instantOnSide, workingCalendarOf, dayOf, projectOf, type ScheduleData } from '../../entity/document-model/schedule/schedule'
import {
  xOfInstant,
  documentLayoutOf,
  fitZoom,
  fixedFitSpanOf,
  drawnTaskGroupDepthLimit,
  heightToNextTaskGroupOf,
  layoutInView,
  mayReachStackSafetyCap,
  taskGroupIdsAtZoomY,
  taskGroupAtHeightIn,
  type DocumentLayout,
  type TaskGroupPlacement,
} from '../../entity/layout-engine/schedule-layout/schedule-layout'
import { statusLineInstantOf } from '../../entity/layout-engine/schedule-geometry/schedule-geometry'
import type { ScreenRegions } from '../../entity/layout-engine/screen-regions/screen-regions'
import { drawnSettingsOf, regionAtPointer } from '../../entity/layout-engine/screen-regions/screen-regions'
import {
  SETTINGS_BOUNDS,
  SETTINGS_CONSTANTS,
  SETTINGS_DEFAULTS,
  automaticallyShownDepthOf,
  withVerticalZoomRatio,
  type DocumentSettings,
} from '../../entity/document-model/document-settings/document-settings'
import { actualToPlannedDurationPercentCounterOf, showModeWritesFor, type DocumentCommand } from '../../use-case/edit-document/edit-document'
import type { ShowModeEvent } from '../../use-case/edit-document/edit-document'
import { isPlaceNamed } from '../../use-case/show-range/show-range'
import {
  snapMinutesOfView,
  CONSUMED_ELSEWHERE,
  NOT_STORED_HOUR_WIDTH_CEILING,
  NOT_STORED_ROW_BAND_CEILING_SEARCH,
  NOT_STORED_VISIBLE_DAY_FLOOR,
  changed,
  changedInOrder,
  dayAnchorAt,
  isScrollPositionInForce,
  taskGroupsAtZoomY,
  scrolledAnchor,
  scrollingTaskGroupsOf,
  zoomYCeiling,
  type InputContext,
  type ScrollAnchor,
  type TranslatedInput,
  dayTextOf,
  heldScrollAnchorOf,
  scrollPositionOf,
  scrollPositionWrite,
  settingOr,
  settingsOf,
  scheduleDataOf,
} from './input-command-translator'
import type { WheelInput } from './input-source'
import { modifierCombosOf } from './shortcut-keys'

const DAY_WIDTH_AT_ZOOM_ONE = SETTINGS_DEFAULTS['dayWidthPx'] as number
const DEFAULT_VERTICAL_ZOOM = SETTINGS_DEFAULTS['verticalZoom.ratio'] as number

// Why: CR-853 section 0.3 item 2, landed early with CR-851: the vertical ratio runs 1 to 240 (the frozen beta schema).
const VERTICAL_ZOOM_RATIO_FLOOR = SETTINGS_BOUNDS['verticalZoom.ratio']?.min ?? DEFAULT_VERTICAL_ZOOM
const VERTICAL_ZOOM_RATIO_CEILING = SETTINGS_BOUNDS['verticalZoom.ratio']?.max ?? Number.POSITIVE_INFINITY

export interface VerticalZoomPlace {
  readonly ratio: number
  readonly depth: number
}

export interface ZoomOnScreen {
  readonly x: number
  readonly y: number
  readonly depth: number
}

export type TaskGroupAnchor = Pick<ScrollAnchor, 'scrollTaskGroupId' | 'scrollTaskGroupFraction'>

/** @purity pure */
export function storedZoomOf(settings: DocumentSettings): { readonly x: number; readonly y: number } {
  return {
    x: settingOr(settings, 'dayWidthPx') / DAY_WIDTH_AT_ZOOM_ONE,
    y: settings.verticalZoom?.ratio ?? DEFAULT_VERTICAL_ZOOM,
  }
}

/** @purity pure */
export function settingsAtZoom(settings: DocumentSettings, zoomX: number | null, zoomY: number | null): DocumentSettings {
  const atX = zoomX === null ? settings : { ...settings, dayWidthPx: zoomX * DAY_WIDTH_AT_ZOOM_ONE }
  return zoomY === null ? atX : { ...atX, verticalZoom: { ...settings.verticalZoom, ratio: zoomY } }
}

/** @purity pure */
export function settingsAtDepth(settings: DocumentSettings, depth: number): DocumentSettings {
  return { ...settings, verticalZoom: { ...settings.verticalZoom, automaticallyShownDepth: depth } }
}

// Spec: CM-111, CM-120, ZE-12
// Why: only a vertical zoom step and the fit write the depth (JDG-3675); every other zoom write keeps the stored one.
/** @purity pure */
export function zoomSetOf(zoomX: number, zoomY: number): readonly DocumentCommand[] {
  return zoomWritesAtDayWidth(zoomX * DAY_WIDTH_AT_ZOOM_ONE, zoomY)
}

/** @purity pure */
function zoomWritesAtDayWidth(dayWidthPx: number, ratio: number): readonly DocumentCommand[] {
  return [
    { type: 'editDocumentSettings', set: { dayWidthPx } },
    { type: 'editVerticalZoom', set: { verticalZoom: { ratio } } },
  ]
}

// Spec: CM-111, CM-120, ZE-12
/** @purity pure */
export function verticalZoomSetOf(zoomX: number, to: VerticalZoomPlace): readonly DocumentCommand[] {
  return [
    { type: 'editDocumentSettings', set: { dayWidthPx: zoomX * DAY_WIDTH_AT_ZOOM_ONE } },
    verticalZoomWriteOf(to),
  ]
}

// Spec: CM-120
/** @purity pure */
function verticalZoomWriteOf(to: VerticalZoomPlace): DocumentCommand {
  return { type: 'editVerticalZoom', set: { verticalZoom: { ratio: to.ratio, automaticallyShownDepth: to.depth } } }
}

// Spec: FR-031, FR-055, HF-8, CM-72, T-328, IMPS-219, IMPS-220, IMPS-221, UN-17
/** @purity pure */
export function fitWrites(context: InputContext): readonly (readonly DocumentCommand[])[] {
  return [fitCommands(context), [{ type: 'setTaskGroupShowModesToAutomaticExceptHidden' }]]
}

const ZOOM_IN_ASKED: ShowModeEvent = { type: 'verticalZoomInRequested' }

// Spec: T-328, MK-2, MK-4, IC-15, SK-16a, ZE-3, AT-153
// Why: a vertical zoom-in turns every hiddenUntilZoomIn to automatic, at the end of the range too; an undo step of its own.
/** @purity pure */
function zoomInConversionWrites(context: InputContext): readonly DocumentCommand[] {
  return showModeWritesFor(scheduleDataOf(context), ZOOM_IN_ASKED)
}

/** @purity pure */
function convertedForZoomIn(context: InputContext, conversion: readonly DocumentCommand[]): InputContext {
  if (conversion.length === 0) return context
  const scheduleData = scheduleAfterShowModeWrites(scheduleDataOf(context), conversion)
  return { ...context, document: { ...context.document, scheduleData } }
}

/** @purity pure */
function scheduleAfterShowModeWrites(schedule: ScheduleData, writes: readonly DocumentCommand[]): ScheduleData {
  const written = new Map(writes.flatMap((write) => (write.type === 'setTaskGroupShowMode' ? [[write.taskGroupId, write.showMode] as const] : [])))
  if (written.size === 0 || schedule.taskGroups === undefined) return schedule
  const taskGroups = schedule.taskGroups.map(/** @purity pure */ (one) => {
    const showMode = written.get(one.id)
    return showMode === undefined ? one : { ...one, showMode }
  })
  return { ...schedule, taskGroups }
}

// Why: a zoom-out writes no show mode (a hiddenUntilZoomIn stays hidden); a zoom-in writes its conversion first.
/** @purity pure */
function zoomedAfter(conversion: readonly DocumentCommand[], factor: number, zoom: readonly DocumentCommand[]): TranslatedInput {
  if (conversion.length > 0) return changedInOrder([conversion, zoom])
  return factor < 1 ? changedInOrder([zoom]) : changed(zoom)
}

// Spec: S-53, FR-016, IMPS-1459
/** @purity pure */
export function keyZoomFactor(context: InputContext, isIn: boolean): number {
  const step = context.zoomStep
  return isIn ? step : 1 / step
}

const HOURS_PER_DAY = 24

// Spec: FR-016, S-229, S-579, S-1, FR-158, IMPS-1462, IMPS-1463, IMPS-1464
// Trap: S-1 is divided as stored: the display ratio (FR-039) is on both sides, so the time-of-day ceiling ignores it.
/** @purity pure */
export function zoomXCeiling(context: InputContext, isTimeOfDayVisible: boolean): number | null {
  if (isTimeOfDayVisible) return (HOURS_PER_DAY * NOT_STORED_HOUR_WIDTH_CEILING['S-579']) / SETTINGS_CONSTANTS.pxPerDayAt1x
  const width = context.regions.taskGroupLanes.width
  const pxPerDayAt1x = drawnSettingsOf(settingsOf(context.document)).pxPerDayAt1x
  const ceiling = width / (NOT_STORED_VISIBLE_DAY_FLOOR['S-229'] * pxPerDayAt1x)
  if (!Number.isFinite(ceiling) || ceiling <= 0) return null
  return ceiling
}

/** @purity pure */
function tallestBandOf(taskGroups: readonly TaskGroupPlacement[]): number {
  let tallest = 0
  for (const taskGroup of taskGroups) if (taskGroup.height > tallest) tallest = taskGroup.height
  return tallest
}

/** @purity pure */
function bandZoomKeyOf(measuredWith: DocumentSettings, zoomY: number): string {
  const reading = verticalAxisReadingOf(measuredWith, zoomY)
  return `${reading.planHeight}|${reading.depthLimit}`
}

// Spec: FR-016, FR-018, FR-094, ZE-1
/** @purity pure */
function verticalAxisReadingOf(
  measuredWith: DocumentSettings,
  zoomY: number,
): { readonly planHeight: number; readonly depthLimit: number } {
  const drawn = drawnSettingsOf(settingsAtZoom(measuredWith, null, zoomY))
  return {
    planHeight: Math.max(drawn.actualMinPx / drawn.actualOfPlan, drawn.basePlanHeightPx * zoomY),
    depthLimit: drawnTaskGroupDepthLimit(drawn),
  }
}

// Spec: ZE-1, ZE-6
/** @purity pure */
function measuredAtScreenZoomX(context: InputContext, on: ZoomOnScreen): DocumentSettings {
  return settingsAtDepth(settingsAtZoom(settingsOf(context.document), on.x, null), on.depth)
}

// Spec: FR-016, FR-018, ZE-1
/** @purity pure */
function taskGroupIdsAtZoomYIn(context: InputContext, measuredWith: DocumentSettings, zoomY: number): readonly string[] {
  return taskGroupIdsAtZoomY(scheduleDataOf(context), measuredWith, context.regions, zoomY, context.taskGroupControlsHeightPx)
}

/** @purity pure */
function drawsSameTaskGroups(one: readonly string[], other: readonly string[]): boolean {
  return one.length === other.length && one.every((taskGroupId, at) => taskGroupId === other[at])
}

// Why: a depth that draws the same task groups changes nothing, so the step passes over it (CR-853 section 0.3 item 4).
/** @purity pure */
function effectiveDepthFrom(context: InputContext, on: ZoomOnScreen, direction: 1 | -1): number | null {
  const measuredWith = measuredAtScreenZoomX(context, on)
  const deepest = drawnSettingsOf(measuredWith).maxGroupDepth
  const first = on.depth + direction
  if (first < 1 || first > deepest) return null
  const now = taskGroupIdsAtZoomYIn(context, measuredWith, on.y)
  for (let depth = first; depth >= 1 && depth <= deepest; depth += direction) {
    if (!drawsSameTaskGroups(now, taskGroupIdsAtZoomYIn(context, settingsAtDepth(measuredWith, depth), on.y))) return depth
  }
  return null
}

// Spec: FR-018, FR-016, S-53, S-76, ZE-2
// Why: CR-853 section 0.3 item 4: above ratio 1 the ratio shrinks toward 1; at 1 the depth steps shallower.
/** @purity pure */
function verticalZoomOutOf(context: InputContext, on: ZoomOnScreen, factor: number): VerticalZoomPlace | null {
  if (on.y > VERTICAL_ZOOM_RATIO_FLOOR) return { ratio: verticalRatioWithinBounds(context, zoomTimesFrom(context, on, factor, 'y')), depth: on.depth }
  const depth = effectiveDepthFrom(context, on, -1)
  return depth === null ? null : { ratio: on.y, depth }
}

// Spec: FR-018, FR-016, S-53, S-76, ZE-3, IMPS-1459
// Why: CR-853 section 0.3 item 4: the depth steps deeper while a deeper one draws more; then the ratio grows.
/** @purity pure */
function verticalZoomInOf(context: InputContext, on: ZoomOnScreen, factor: number): VerticalZoomPlace | null {
  const depth = effectiveDepthFrom(context, on, 1)
  if (depth !== null) return { ratio: on.y, depth }
  const ratio = verticalRatioWithinBounds(context, zoomYWithinCeiling(context, on.x, on.y * factor))
  return ratio === on.y ? null : { ratio, depth: on.depth }
}

/** @purity pure */
function verticalZoomStepOf(context: InputContext, on: ZoomOnScreen, factor: number): VerticalZoomPlace | null {
  return factor > 1 ? verticalZoomInOf(context, on, factor) : verticalZoomOutOf(context, on, factor)
}

// Spec: FR-016, FR-031, T-262, ZE-2, ZE-3, ZE-4, ZE-5, MK-4, IC-14, IC-15, SK-16a, SK-16c, IMPS-1483
// Trap: never for MK-2; the date axis still moves there, so that input changes the picture.
/** @purity pure */
export function verticalZoomAnswer(
  context: InputContext,
  factor: number,
  pointerX: number | null,
  pointerY: number | null,
): TranslatedInput {
  const on = zoomOnScreen(context)
  const conversion = factor > 1 ? zoomInConversionWrites(context) : []
  const stepped = verticalZoomStepOf(convertedForZoomIn(context, conversion), on, factor)
  if (stepped === null && factor < 1) return { ...CONSUMED_ELSEWHERE, verticalZoomEndShown: { end: 'min', zoomY: on.y } }
  if (stepped === null) return { ...changedInOrder([conversion]), verticalZoomEndShown: { end: 'max', zoomY: on.y } }
  return zoomedAfter(conversion, factor, zoomWrites(context, null, stepped, pointerX, pointerY))
}

export type AgentVerticalZoomCommand =
  | { readonly type: 'verticalZoomIn' }
  | { readonly type: 'verticalZoomOut' }
  | { readonly type: 'verticalZoomTo'; readonly targetRatio: number }

/** @purity pure */
function writesOfAnswer(answer: TranslatedInput): readonly DocumentCommand[] {
  const action = answer.action
  return action !== null && action.kind === 'changeDocument' ? action.writes.flat() : []
}

// Spec: ZE-9, ZE-6, FR-018
// Why: every depth step of ZE-6's first sentence, until no deeper depth changes the drawn task groups.
/** @purity pure */
function deepestEffectiveDepthFrom(context: InputContext, on: ZoomOnScreen): number {
  let depth = on.depth
  for (let next = effectiveDepthFrom(context, { ...on, depth }, 1); next !== null; next = effectiveDepthFrom(context, { ...on, depth }, 1)) depth = next
  return depth
}

// Spec: ZE-9, ZE-10, ZE-11, ZE-12, IMPS-1469, S-76
/** @purity pure */
function verticalZoomToWrites(context: InputContext, targetRatio: number): readonly DocumentCommand[] {
  const on = zoomOnScreen(context)
  if (targetRatio === on.y) return []
  if (targetRatio < on.y) {
    const ratio = verticalRatioWithinBounds(context, targetRatio)
    return ratio === on.y ? [] : zoomWrites(context, null, { ratio, depth: on.depth }, null, null)
  }
  const conversion = zoomInConversionWrites(context)
  const converted = convertedForZoomIn(context, conversion)
  const depth = deepestEffectiveDepthFrom(converted, on)
  const ratio = verticalRatioWithinBounds(converted, zoomYWithinCeiling(converted, on.x, targetRatio))
  if (ratio === on.y && depth === on.depth) return conversion
  return [...conversion, ...zoomWrites(context, null, { ratio, depth }, null, null)]
}

// Spec: CM-117, CM-118, CM-119, ZE-7, ZE-8, ZE-9, ZE-10, ZE-11, ZE-12
// Why: the road of the vertical (+) and (-) (JDG-3675), counted from the screen drawn before the batch, with no ZE-5 message.
/** @purity pure */
export function agentVerticalZoomWrites(context: InputContext, command: AgentVerticalZoomCommand): readonly DocumentCommand[] {
  if (command.type === 'verticalZoomTo') return verticalZoomToWrites(context, command.targetRatio)
  return writesOfAnswer(verticalZoomAnswer(context, keyZoomFactor(context, command.type === 'verticalZoomIn'), null, null))
}

// Spec: FR-016, MK-2, FR-018, FR-031, T-328, IMPS-222, IMPS-223
// Why: the vertical half takes the same step as the vertical zoom; at its end the date axis still moves.
/** @purity pure */
export function bothAxesZoomAnswer(
  context: InputContext,
  factor: number,
  pointerX: number | null,
  pointerY: number | null,
): TranslatedInput {
  const on = zoomOnScreen(context)
  const conversion = factor > 1 ? zoomInConversionWrites(context) : []
  const stepped = verticalZoomStepOf(convertedForZoomIn(context, conversion), on, factor) ?? { ratio: on.y, depth: on.depth }
  return zoomedAfter(conversion, factor, zoomWrites(context, zoomTimes(context, factor, 'x'), stepped, pointerX, pointerY))
}

/** @purity pure */
function timeZoomStepOf(context: InputContext, on: ZoomOnScreen, factor: number): number {
  return zoomWithinBounds(context, zoomTimesFrom(context, on, factor, 'x'))
}

export interface ZoomEntranceEnds {
  readonly isTimeOutAtEnd: boolean
  readonly isTimeInAtEnd: boolean
  readonly isVerticalOutAtEnd: boolean
  readonly isVerticalInAtEnd: boolean
}

// Spec: FR-029, IC-12, IC-13, IC-14, IC-15, ZE-1, ZE-3, S-75, S-76, S-229, IMPS-1482
// Why: the steps the presses take (setZoom clamps zoomX alike), so faint and press never disagree.
/** @purity pure */
export function zoomEntranceEndsOf(context: InputContext): ZoomEntranceEnds {
  const on = zoomOnScreen(context)
  return {
    isTimeOutAtEnd: timeZoomStepOf(context, on, keyZoomFactor(context, false)) === on.x,
    isTimeInAtEnd: timeZoomStepOf(context, on, keyZoomFactor(context, true)) === on.x,
    isVerticalOutAtEnd: verticalZoomStepOf(context, on, keyZoomFactor(context, false)) === null,
    isVerticalInAtEnd: verticalZoomStepOf(context, on, keyZoomFactor(context, true)) === null,
  }
}

// Trap: void when ST-7 may cut the task groups, or once one task group's height reads another task group.
/** @purity pure */
function deepestFloorZoomYOf(context: InputContext, measuredWith: DocumentSettings): number | null {
  const top = floorZoomYOf(measuredWith)
  if (top === null || mayReachStackSafetyCap(scheduleDataOf(context), drawnSettingsOf(measuredWith))) return null
  return top
}

// Spec: FR-094, ZE-1
/** @purity pure */
function floorZoomYOf(measuredWith: DocumentSettings): number | null {
  const drawn = drawnSettingsOf(measuredWith)
  const floor = drawn.actualMinPx / drawn.actualOfPlan
  const top = floor / drawn.basePlanHeightPx
  if (!Number.isFinite(top) || !(top > 0) || drawn.basePlanHeightPx * top > floor) return null
  return top
}

// Spec: FR-016, PI-5, BC-2, IMPS-1466, IMPS-1476, IMPS-1477
/** @purity pure */
function tallestBandAtZoomY(
  context: InputContext,
  drawnZoomX: number,
  height: number,
): (zoomY: number) => boolean {
  const measuredWith = settingsAtDepth(settingsAtZoom(settingsOf(context.document), drawnZoomX, null), shownDepthIn(context))
  const asked = new Map<string, number>()
  // Why: only whether a band reaches the height is asked, so a band that cannot is not laid out.
  /** @purity non-pure */
  const tallestAt = (zoomY: number): number => {
    const key = bandZoomKeyOf(measuredWith, zoomY)
    const known = asked.get(key)
    if (known !== undefined) return known
    const tallest = tallestBandOf(taskGroupsAtZoomY(context, measuredWith, zoomY, height))
    asked.set(key, tallest)
    return tallest
  }
  const deepestFloor = deepestFloorZoomYOf(context, measuredWith)
  return /** @purity non-pure */ (zoomY: number): boolean => {
    if (deepestFloor !== null && zoomY <= deepestFloor && tallestAt(deepestFloor) < height) {
      return false
    }
    return tallestAt(zoomY) >= height
  }
}

// Spec: IMPS-1480
// Trap: never solve the band here; a second solver with its own interval or stop moves
// where the zoom stops with the zoom it started from (DFC-628).
/** @purity pure */
function zoomYWithinBand(context: InputContext, drawnZoomX: number, wanted: number, upTo: number): number {
  if (!(context.regions.taskGroupLanes.height > 0) || !Number.isFinite(wanted)) return wanted
  const remembered = context.taskGroupBandCeiling?.(drawnZoomX, upTo, wanted)
  const ceiling =
    remembered !== undefined && Number.isFinite(remembered)
      ? remembered
      : bandCeilingUpTo(context, drawnZoomX, upTo, wanted)
  return Math.min(wanted, ceiling)
}

// Spec: FR-016, T-253, PI-18
/** @purity pure */
export function taskGroupBandCeilingOf(
  context: InputContext,
  upTo: number = Number.POSITIVE_INFINITY,
  enough: number = Number.POSITIVE_INFINITY,
): number {
  return bandCeilingUpTo(context, zoomOnScreen(context).x, upTo, enough)
}

// Spec: FR-016, T-253, OC-10, PI-5, PI-18, BC-1, BC-3, BC-4, BC-5, IMPS-1466, IMPS-1467, IMPS-1479, IMPS-1480, IMPS-1468
// Why: no answer is below the last probe short of the band, so min(enough, ceiling) is settled there.
/** @purity pure */
function bandCeilingUpTo(
  context: InputContext,
  drawnZoomX: number,
  upTo: number,
  enough: number = Number.POSITIVE_INFINITY,
): number {
  const height = context.regions.taskGroupLanes.height
  const highest = verticalRatioCeilingOf(context)
  if (!(height > 0)) return highest
  const search = NOT_STORED_ROW_BAND_CEILING_SEARCH
  const reaches = tallestBandAtZoomY(context, drawnZoomX, height)
  let upper = context.zoomMin
  if (reaches(upper)) return upper
  let lower = upper
  for (;;) {
    if (upper >= enough) return upper
    if (upper >= highest) return highest
    if (upper >= upTo) return upper
    lower = upper
    const next = upper * search['S-238']
    upper = next >= highest ? highest : next
    if (reaches(upper)) break
  }
  while (upper - lower > search['S-239']) {
    if (lower >= upTo || lower >= enough) return lower
    const middle = (lower + upper) / 2
    if (middle <= lower || middle >= upper) break
    if (reaches(middle)) upper = middle
    else lower = middle
  }
  return upper
}

// Spec: FR-016, FR-018
/** @purity pure */
export function zoomTimes(context: InputContext, factor: number, axis: 'x' | 'y'): number {
  return zoomTimesFrom(context, zoomOnScreen(context), factor, axis)
}

// Trap: rounding the stepped zoom breaks FR-018 silently (it can cross a detail threshold).
// Spec: IMPS-1460, IMPS-1461, IMPS-771
/** @purity pure */
function zoomTimesFrom(
  context: InputContext,
  on: ZoomOnScreen,
  factor: number,
  axis: 'x' | 'y',
): number {
  if (axis === 'y') return zoomYWithinCeiling(context, on.x, on.y * factor)
  const stepped = on.x * factor
  const ceiling = zoomXCeiling(context, settingOr(settingsOf(context.document), 'isTimeOfDayVisible'))
  return ceiling === null ? stepped : Math.min(stepped, ceiling)
}

// Spec: FR-016, ZE-3, IMPS-1469
/** @purity pure */
function zoomYWithinCeiling(context: InputContext, drawnZoomX: number, stepped: number): number {
  const ceiling = zoomYCeiling(context)
  const wanted = ceiling === null ? stepped : Math.min(stepped, ceiling)
  return zoomYWithinBand(context, drawnZoomX, wanted, ceiling === null ? Number.POSITIVE_INFINITY : ceiling)
}

/** @purity pure */
function zoomCommands(context: InputContext, zoomX: number | null, vertical: VerticalZoomPlace | null): readonly DocumentCommand[] {
  const on = zoomOnScreen(context)
  const x = zoomX === null ? on.x : zoomX
  return vertical === null ? zoomSetOf(x, on.y) : verticalZoomSetOf(x, vertical)
}

// Spec: OP-10
/** @purity pure */
function placeSeated(context: InputContext): readonly DocumentCommand[] {
  const schedule = scheduleDataOf(context)
  const held = heldScrollAnchorOf(settingsOf(context.document))
  if (isPlaceNamed(schedule, held.scrollDate, held.scrollTaskGroupId)) return []
  const at = scrolledAnchor(context, 0, 0)
  if (!isPlaceNamed(schedule, at.scrollDate, at.scrollTaskGroupId)) return []
  return [scrollPositionWrite(at)]
}

/** @purity pure */
function zoomCenterX(context: InputContext, pointerX: number | null): number {
  const area = context.regions.taskGroupLanes
  return pointerX === null ? area.x + area.width / 2 : pointerX
}

/** @purity pure */
function zoomCenterY(context: InputContext, pointerY: number | null): number {
  const area = context.regions.taskGroupLanes
  return pointerY === null ? area.y + area.height / 2 : pointerY
}

/** @purity pure */
export function taskGroupPointIn(
  taskGroups: readonly TaskGroupPlacement[],
  anchor: TaskGroupAnchor,
): number | null {
  const at = taskGroups.findIndex((taskGroup) => taskGroup.taskGroupId === anchor.scrollTaskGroupId)
  if (at < 0) return null
  const taskGroup = taskGroups[at]
  if (taskGroup === undefined) return null
  const into = Number.isFinite(anchor.scrollTaskGroupFraction) ? anchor.scrollTaskGroupFraction : 0
  return taskGroup.y + into * heightToNextTaskGroupOf(taskGroup, taskGroups[at + 1])
}

/** @purity pure */
export function topEdgeIn(
  taskGroups: readonly TaskGroupPlacement[],
  anchor: TaskGroupAnchor,
): number | null {
  const marked = taskGroupPointIn(taskGroups, anchor)
  if (marked !== null) return marked
  const first = taskGroups[0]
  return first === undefined ? null : first.y
}

/** @purity pure */
function zoomWithinBounds(context: InputContext, value: number): number {
  return Math.max(context.zoomMin, Math.min(context.zoomMax, value))
}

/** @purity pure */
function verticalRatioCeilingOf(context: InputContext): number {
  return Math.min(context.zoomMax, VERTICAL_ZOOM_RATIO_CEILING)
}

/** @purity pure */
function verticalRatioWithinBounds(context: InputContext, value: number): number {
  return Math.max(VERTICAL_ZOOM_RATIO_FLOOR, Math.min(verticalRatioCeilingOf(context), value))
}

// Spec: IMPS-1589, IMPS-1458
/** @purity pure */
function dayHeldStill(
  context: InputContext,
  zoomX: number | null,
  centerX: number,
): Pick<ScrollAnchor, 'scrollDate' | 'scrollDateFraction'> | null {
  if (zoomX === null) return null
  const area = context.regions.taskGroupLanes
  const factor = zoomWithinBounds(context, zoomX) / zoomOnScreen(context).x
  if (!Number.isFinite(factor) || factor <= 0) return null
  return dayAnchorAt(context, centerX - (centerX - area.x) / factor)
}

export interface LaidAtZoom {
  readonly documentLayout: DocumentLayout
  readonly laidWith: {
    readonly schedule: ScheduleData
    readonly settings: DocumentSettings
    readonly regions: ScreenRegions
    readonly taskGroupControlsHeightPx: number | undefined
    readonly shownTaskUids: null
  }
}

// Spec: T-068, IMPS-2051, IMPS-2080
/** @purity pure */
function laidAtZoomOf(context: InputContext, settings: DocumentSettings, zoomY: number): LaidAtZoom {
  const laidWith = {
    schedule: scheduleDataOf(context),
    settings: withVerticalZoomRatio(settings, zoomY),
    regions: context.regions,
    taskGroupControlsHeightPx: context.taskGroupControlsHeightPx,
    shownTaskUids: null,
  }
  const documentLayout = documentLayoutOf(laidWith.schedule, laidWith.settings, laidWith.regions, undefined, laidWith.taskGroupControlsHeightPx,
                                          null, actualToPlannedDurationPercentCounterOf(laidWith.schedule))
  return { documentLayout, laidWith }
}

interface TaskGroupHeld {
  readonly anchor: TaskGroupAnchor | null
  readonly laid: LaidAtZoom | null
}

const NO_TASK_GROUP_HELD: TaskGroupHeld = { anchor: null, laid: null }

// Spec: IMPS-1484, IMPS-1485, IMPS-1589, IMPS-2080
/** @purity pure */
function taskGroupHeldStill(
  context: InputContext,
  zoomX: number | null,
  vertical: VerticalZoomPlace | null,
  centerY: number,
): TaskGroupHeld {
  if (vertical === null) return NO_TASK_GROUP_HELD
  const on = zoomOnScreen(context)
  const willBe = verticalRatioWithinBounds(context, vertical.ratio)
  if (!(willBe > 0) || (willBe === on.y && vertical.depth === on.depth)) return NO_TASK_GROUP_HELD
  const seat = scrolledAnchor(context, 0, 0)
  const held = taskGroupAtHeightIn(scrollingTaskGroupsOf(context.layout), centerY, seat)
  // Trap: lay the candidate out at the new zoomX too: Stack Tiers follow horizontal overlap (ST-2, ST-3).
  const laid = laidAtZoomOf(
    context,
    {
      ...settingsAtDepth(settingsAtZoom(settingsOf(context.document), zoomX === null ? on.x : zoomWithinBounds(context, zoomX), null), vertical.depth),
      scrollPosition: scrollPositionOf(seat),
    },
    willBe,
  )
  const after = layoutInView(laid.documentLayout, laid.laidWith.settings, context.regions).taskGroups.filter((taskGroup) => taskGroup.isPinned !== true)
  const reachedY = taskGroupPointIn(after, held)
  const topEdge = topEdgeIn(after, seat)
  if (reachedY === null || topEdge === null) return { anchor: null, laid }
  return { anchor: taskGroupAtHeightIn(after, topEdge + (reachedY - centerY), seat), laid }
}

interface ZoomWritesLaid {
  readonly writes: readonly DocumentCommand[]
  readonly laid: LaidAtZoom | null
}

// Spec: FR-016, OP-10, IMPS-1589
/** @purity pure */
function placeHeldStill(
  context: InputContext,
  zoomX: number | null,
  vertical: VerticalZoomPlace | null,
  centerX: number,
  centerY: number,
): ZoomWritesLaid {
  const day = dayHeldStill(context, zoomX, centerX)
  const { anchor: row, laid } = taskGroupHeldStill(context, zoomX, vertical, centerY)
  if (day === null && row === null) return { writes: placeSeated(context), laid }
  const seat = scrolledAnchor(context, 0, 0)
  const heldDay = day ?? seat
  const heldTaskGroup = row ?? seat
  const to: ScrollAnchor = {
    scrollDate: heldDay.scrollDate,
    scrollDateFraction: heldDay.scrollDateFraction,
    scrollTaskGroupId: heldTaskGroup.scrollTaskGroupId,
    scrollTaskGroupFraction: heldTaskGroup.scrollTaskGroupFraction,
  }
  if (!isPlaceNamed(scheduleDataOf(context), to.scrollDate, to.scrollTaskGroupId)) {
    return { writes: placeSeated(context), laid }
  }
  return { writes: isScrollPositionInForce(context, to) ? [] : [scrollPositionWrite(to)], laid }
}

/** @purity pure */
function zoomWritesLaid(
  context: InputContext,
  zoomX: number | null,
  vertical: VerticalZoomPlace | null,
  pointerX: number | null,
  pointerY: number | null,
): ZoomWritesLaid {
  const place = placeHeldStill(context, zoomX, vertical, zoomCenterX(context, pointerX), zoomCenterY(context, pointerY))
  return { writes: [...place.writes, ...zoomCommands(context, zoomX, vertical)], laid: place.laid }
}

// Spec: FR-016
/** @purity pure */
export function zoomWrites(...asked: Parameters<typeof zoomWritesLaid>): readonly DocumentCommand[] {
  return zoomWritesLaid(...asked).writes
}

type HeldNotch = Pick<WheelInput, 'x' | 'y' | 'notches' | 'modifiers'>

interface NotchesApplied {
  readonly on: ZoomOnScreen
  readonly zoomX: number | null
  readonly vertical: VerticalZoomPlace | null
  readonly conversion: readonly DocumentCommand[]
  readonly endShown: TranslatedInput['verticalZoomEndShown']
}

// Spec: IMPS-2080, IMPS-2057, IMPS-2056, MK-2, MK-3, MK-4
// Why: each notch steps from the zoom and depth the notches before it reached, as one written notch at a time would.
/** @purity pure */
function notchApplied(context: InputContext, before: NotchesApplied, notch: HeldNotch): NotchesApplied {
  const factor = Math.pow(context.zoomStep, -notch.notches)
  const { isCtrlOnly: isBoth, isShiftOnly: isTimeOnly } = modifierCombosOf(notch.modifiers)
  const conversion = before.conversion.length === 0 && factor > 1 && !isTimeOnly ? zoomInConversionWrites(context) : before.conversion
  const on = before.on
  const zoomX = isBoth || isTimeOnly ? zoomTimesFrom(context, on, factor, 'x') : null
  const stepped = isTimeOnly ? null : verticalZoomStepOf(convertedForZoomIn(context, conversion), on, factor)
  const vertical = stepped ?? (isBoth ? { ratio: on.y, depth: on.depth } : null)
  return {
    on: onScreenAfter(context, on, zoomX, vertical),
    zoomX: zoomX ?? before.zoomX,
    vertical: vertical ?? before.vertical,
    conversion,
    endShown: isBoth || isTimeOnly ? before.endShown : verticalEndShownOf(stepped, factor, on),
  }
}

/** @purity pure */
function onScreenAfter(context: InputContext, on: ZoomOnScreen, zoomX: number | null, vertical: VerticalZoomPlace | null): ZoomOnScreen {
  if (vertical === null) return { ...on, x: zoomX === null ? on.x : zoomWithinBounds(context, zoomX) }
  return { x: zoomX === null ? on.x : zoomWithinBounds(context, zoomX), y: verticalRatioWithinBounds(context, vertical.ratio), depth: vertical.depth }
}

/** @purity pure */
function verticalEndShownOf(stepped: VerticalZoomPlace | null, factor: number, on: ZoomOnScreen): TranslatedInput['verticalZoomEndShown'] {
  return stepped === null ? { end: factor < 1 ? 'min' : 'max', zoomY: on.y } : undefined
}

export interface WheelZoomNotchesAnswer {
  readonly translated: TranslatedInput
  readonly laid: LaidAtZoom | null
}

// Spec: IMPS-2080, IMPS-2057, IMPS-1589, IMPS-2093, IMPS-1484, OP-10, PI-18
// Why: the place is read off the drawn picture under the last notch's centre and laid out once, at the zoom and depth
// all the notches reached; the writes are commandFromInput's own for one notch. Over the App Header the lanes' centre holds.
/** @purity pure */
export function wheelZoomNotchesAnswer(notches: readonly HeldNotch[], context: InputContext): WheelZoomNotchesAnswer {
  const start: NotchesApplied = { on: zoomOnScreen(context), zoomX: null, vertical: null, conversion: [], endShown: undefined }
  const applied = notches.reduce((before: NotchesApplied, notch) => notchApplied(context, before, notch), start)
  const ended = applied.endShown === undefined ? {} : { verticalZoomEndShown: applied.endShown }
  const last = notches[notches.length - 1]
  if (last === undefined || (applied.zoomX === null && applied.vertical === null)) {
    return { translated: { ...changedInOrder([applied.conversion]), ...ended }, laid: null }
  }
  const isOverHeader = regionAtPointer(context.regions, last.x, last.y) === 'appHeader'
  const zoom = zoomWritesLaid(context, applied.zoomX, applied.vertical, isOverHeader ? null : last.x, isOverHeader ? null : last.y)
  return { translated: { ...changedInOrder([applied.conversion, zoom.writes]), ...ended }, laid: zoom.laid }
}

const FIT_ASKED: ShowModeEvent = { type: 'fitPressed' }

/** @purity pure */
function showModesReset(schedule: ScheduleData): ScheduleData {
  return scheduleAfterShowModeWrites(schedule, showModeWritesFor(schedule, FIT_ASKED))
}

// Spec: FR-055, OP-10, IMPS-805
// Why: with no stored date the fit has no origin day and places no left edge; any date (with a top edge) measures alike.
/** @purity pure */
function datedSettings(context: InputContext): DocumentSettings {
  const settings = settingsOf(context.document)
  const held = heldScrollAnchorOf(settings)
  if (dayOf(held.scrollDate) !== null) return settings
  const at = scrolledAnchor(context, 0, 0)
  const scrollTaskGroupId = held.scrollTaskGroupId ?? at.scrollTaskGroupId
  return { ...settings, scrollPosition: scrollPositionOf({ ...held, scrollDate: at.scrollDate ?? context.today, scrollTaskGroupId }) }
}

// Trap: keep the discard out of fitZoom: viewSettings in view-place.ts shares it; HF-8 forbids it at startup.
// Trap: only the fit command passes the drawn filter (TV-1); fittedAsDrawn answers the zoom OP-10 drew, which knows no filter.
// Spec: FR-055, HF-8, TV-1, IMPS-806
/** @purity pure */
function fittedNow(context: InputContext, shownTaskUids: ReadonlySet<number> | null = null) {
  return fitOf(context, showModesReset(scheduleDataOf(context)), datedSettings(context), shownTaskUids)
}

/** @purity pure */
function fitOf(
  context: InputContext,
  schedule: ScheduleData,
  settings: DocumentSettings,
  shownTaskUids: ReadonlySet<number> | null,
) {
  const bounds = { step: context.zoomStep, min: context.zoomMin, max: context.zoomMax }
  return fitZoom(schedule, settings, context.regions, bounds, context.taskGroupControlsHeightPx, shownTaskUids,
                 actualToPlannedDurationPercentCounterOf(schedule))
}

// Spec: OP-10, FR-055
/** @purity pure */
export function zoomOnScreen(context: InputContext): ZoomOnScreen {
  const settings = settingsOf(context.document)
  // Trap: keep ?? and not === true: an absent flag falls back to OP-10's base half.
  const held = heldScrollAnchorOf(settings)
  const atStoredZoom =
    context.isPictureAtStoredZoom ?? isPlaceNamed(scheduleDataOf(context), held.scrollDate, held.scrollTaskGroupId)
  if (atStoredZoom) return { ...storedZoomOf(settings), depth: shownDepthIn(context) }
  if (context.unstoredZoom !== undefined) return { ...storedZoomOf(context.unstoredZoom), depth: shownDepthIn(context) }
  const fitted = fittedAsDrawn(context)
  const depth = shownDepthIn(context, fitted.automaticallyShownDepth)
  return { x: fitted.dayWidthPx / DAY_WIDTH_AT_ZOOM_ONE, y: fitted.verticalZoomRatio, depth }
}

// Why: the frame's drawn depth first: a file without the key draws one the fit chose, which the document does not hold.
/** @purity pure */
function shownDepthIn(context: InputContext, fittedDepth: number | null = null): number {
  if (context.shownDepth !== undefined) return context.shownDepth
  const settings = settingsOf(context.document)
  if (fittedDepth !== null && automaticallyShownDepthOf(settings) === null) return fittedDepth
  return drawnTaskGroupDepthLimit(drawnSettingsOf(settings))
}

// Trap: keep the folds as viewSettings in view-place.ts drew them; only the asked fit discards (HF-8).
/** @purity pure */
function fittedAsDrawn(context: InputContext) {
  return fitOf(context, scheduleDataOf(context), datedSettings(context), null)
}

// Spec: FR-046, IC-44, IMPS-515, IMPS-516, IMPS-525, SK-20, WT-4
// Why: at a unit of a day today is written as if the author typed it (WT-4); at a finer unit the minute of the press is, on the clock of the schedule data's time zone.
/** @purity pure */
export function statusLineWrites(context: InputContext): readonly DocumentCommand[] {
  const project = projectOf(scheduleDataOf(context))
  if (project.statusDate !== undefined) return [{ type: 'editProject', clear: ['/statusDate'] }]
  const today = dayOf(context.today)
  const isDayUnit = snapMinutesOfView(context) === MINUTES_PER_CALENDAR_DAY
  const statusDate = !isDayUnit ? wallTextInZone(context.instantNow, scheduleDataZoneKeyOf(scheduleDataOf(context))) : today === null ? context.today : textOfTypedFinishSide(today, project)
  return [{ type: 'editProject', set: { statusDate } }, ...statusLineCentered(context, statusDate)]
}

// Why: a picture drawn at the fit stores no zoom; a place written alone moves the next picture to the stored zoom (DFC-2410).
/** @purity pure */
export function unstoredZoomWrites(context: InputContext): readonly DocumentCommand[] {
  if (context.isPictureAtStoredZoom ?? isPlaceSeatedIn(context)) return []
  const drawn = context.unstoredZoom
  if (drawn !== undefined) return zoomWritesAtDayWidth(drawn.dayWidthPx, drawn.verticalZoom.ratio)
  return zoomCommands(context, null, null)
}

/** @purity pure */
export function isPlaceSeatedIn(context: InputContext): boolean {
  const held = heldScrollAnchorOf(settingsOf(context.document))
  return isPlaceNamed(scheduleDataOf(context), held.scrollDate, held.scrollTaskGroupId)
}

// Spec: FR-046, OP-10, IMPS-527, IMPS-528, IMPS-766
/** @purity pure */
export function statusLineCentered(context: InputContext, date: string): readonly DocumentCommand[] {
  const schedule = scheduleDataOf(context)
  const instant = instantOnSide(workingCalendarOf(schedule), date, 'finish')
  if (instant === null) return []
  const lineX = xOfInstant(context.layout, statusLineInstantOf(instant, settingOr(settingsOf(context.document), 'isTimeOfDayVisible')))
  const area = context.regions.taskGroupLanes
  const onDay = dayAnchorAt(context, lineX - area.width / 2)
  const rows = isPlaceSeatedIn(context) ? heldScrollAnchorOf(settingsOf(context.document)) : scrolledAnchor(context, 0, 0)
  const to: ScrollAnchor = {
    scrollDate: onDay.scrollDate,
    scrollDateFraction: onDay.scrollDateFraction,
    scrollTaskGroupId: rows.scrollTaskGroupId,
    scrollTaskGroupFraction: rows.scrollTaskGroupFraction,
  }
  const zoom = unstoredZoomWrites(context)
  if (zoom.length > 0) return [...zoom, scrollPositionWrite(to)]
  return isScrollPositionInForce(context, to) ? [] : [scrollPositionWrite(to)]
}

// Spec: SK-18, FR-055, CM-120
/** @purity pure */
function fitCommands(context: InputContext): readonly DocumentCommand[] {
  const schedule = scheduleDataOf(context)
  const fitted = fittedNow(context, context.layout.shownTaskUids ?? null)
  const fittedPlace = heldScrollAnchorOf({ scrollPosition: fitted.scrollPosition })
  const at = scrolledAnchor(context, 0, 0)
  const place =
    isPlaceNamed(schedule, fittedPlace.scrollDate, fittedPlace.scrollTaskGroupId) ||
    !isPlaceNamed(schedule, at.scrollDate, at.scrollTaskGroupId)
      ? fittedPlace
      : at
  const fixed = fixedSpanAcrossOf(context)
  const placed: ScrollAnchor = {
    scrollDate: fixed?.scrollDate ?? place.scrollDate,
    scrollTaskGroupId: place.scrollTaskGroupId,
    scrollDateFraction: fixed === null ? place.scrollDateFraction : 0,
    scrollTaskGroupFraction: 0,
  }
  return [
    {
      type: 'editDocumentSettings',
      set: {
        dayWidthPx: fixed === null ? fitted.dayWidthPx : fixed.zoomX * DAY_WIDTH_AT_ZOOM_ONE,
        scrollPosition: scrollPositionOf(placed),
      },
    },
    verticalZoomWriteOf({ ratio: fitted.verticalZoomRatio, depth: fitted.automaticallyShownDepth }),
  ]
}

// Spec: FX-3, FX-1, S-75
/** @purity pure */
function fixedSpanAcrossOf(context: InputContext): { readonly zoomX: number; readonly scrollDate: string } | null {
  const settings = settingsOf(context.document)
  const span = fixedFitSpanOf(settings)
  if (span === null) return null
  const zoomX = context.regions.taskGroupLanes.width / span.days / drawnSettingsOf(settings).pxPerDayAt1x
  return { zoomX: Math.max(context.zoomMin, Math.min(context.zoomMax, zoomX)), scrollDate: dayTextOf(span.start) }
}
