// File: ScheduleLayout: public entry; places task groups and tasks in one pass of table T-068, and re-exports what the siblings hold.
// @unit      UF-5   (docs/spec/05-07-design.md, table T-075)
// @component ScheduleLayout, layer layoutEngine (table T-062)
// @purity    pure
// @publishes table T-064 row PI-5

import {
  isCanvasElementVisible,
  isTimeOfDayVisibleOf,
  pinnedTaskGroupIdsOf,
  taskPlacementDirectionOf,
  withVerticalZoomRatio,
  type DocumentSettings,
  type DrawnSettings,
} from '../../document-model/document-settings/document-settings'
import {
  actualEndOf,
  dayFromSerial,
  dayOf,
  defaultMinutesOf,
  edgeInstantOf,
  instantOnSideReader,
  MINUTES_PER_CALENDAR_DAY,
  daySerialOf,
  shownInstantReader,
  startSideOf,
  workingCalendarOf,
  workingDayWalkerOf,
  type CalendarDay,
  type DateTimeSide,
  type ReadInstantOnSide,
  type ScheduleData,
  type StoredText,
  type Task,
  type TaskGroup,
  type TaskStyle,
  type WorkingCalendar,
} from '../../document-model/schedule/schedule'
import {
  displayRatioOf,
  drawnSettingsOf,
  taskGroupControlLatticeHeightPx,
  type ScreenRect,
  type ScreenRegions,
} from '../screen-regions/screen-regions'
import { assigneeLabelsOf } from './assignee-label'
import { placedTaskGroupsOf } from './placed-task-groups'
import { drawnTaskGroupDepthLimit, keptInViewByShowMode } from './group-level-of-detail'
import {
  assigneeAnchorOf,
  assigneeHaloReachOf,
  dummyBandOf,
  labelLayoutOf,
  labelReferenceOf,
  outwardStartOf,
  type LabelLayout,
  type LabelReference,
} from './label-placement'
import { labelWidth } from './label-width'
import { nameLabelOf, nameLabelWidthOf, isPlanSpanningYears } from './name-label'
import { outsideLabelOf, percentLabelOf } from './percent-label'
import { liftedTaskGroups, pinnedBandFieldsOf, pinnedBandOf, shiftedPlacements } from './pinned-band'
import { drawnSlopeOf, placedSlopeOf } from './task-slope'
import { scrollOffsetOf, scrolledPlacements, scrolledTaskGroups } from './task-group-scroll'
import {
  actualPlacementOf,
  actualReachOf,
  drawnEdgeOverhangOf,
  drawnExtentOf,
  labelFontSize,
  labelLiftOf,
  isThinLineShape,
  markerDiameterOf,
  outlineWidthOf,
  planHeightOf,
  shapeHeightOf,
  unnamedOutlineWidthOf,
} from './shape-cross-sections'
import { dateAtX, rulerTierOf, serialOf, snapMinutesOf, snappedInstantAtX, timeAxisOf } from './time-axis'

export {
  dateAtX,
  fixedFitSpanOf,
  rulerTierOf,
  shownSpanOf,
  snapMinutesOf,
  snappedInstantAtX,
  thresholdPxPerDayOf,
  tickStrideOf,
  timeAxisOf,
  xFromDay,
  xOfInstant,
} from './time-axis'
export type { TimeAxis } from './time-axis'
export { charUnits, labelUnits, labelWidth } from './label-width'
export { MORE_ASSIGNEES_MARK, labeledAssigneeUidOf } from './assignee-label'
export {
  isThinLineShape,
  markerDiameterOf,
  thinEndHalfHeightOf,
  unnamedOutlineWidthOf,
  zoomYAtRectangleLabelFont,
} from './shape-cross-sections'
export { drawnTaskGroupDepthLimit, groupDepthThresholdOf, keptInViewByShowMode } from './group-level-of-detail'
export { allOneLevelPressOf, inTreeOrder, isDroppedByShowMode } from './placed-task-groups'
export {
  NOT_STORED_SIZES,
  assigneeAnchorOf,
  dummyBandOf,
  labelLayoutOf,
  labelReferenceOf,
  outwardStartOf,
  hasUndecidedResume,
} from './label-placement'
export type { LabelLayout, LabelReference } from './label-placement'
export { fitZoom } from './fit-zoom'
export { hasRoomBelowPinsIn } from './pinned-band'
export { heightToNextTaskGroupOf, taskGroupAtHeightIn, taskGroupIndexAtTopEdge } from './task-group-scroll'
export { clockTextOf, lengthTextOf, isPlanSpanningYears, planDateText } from './name-label'
export type { FitToScreen, NotStoredZoom } from './fit-zoom'

export type RulerTier = 'year' | 'yearMonth' | 'yearMonthWeek' | 'yearMonthDayWeekday' | 'dayHour'

export type LabelPlacement = 'inside' | 'right'

export type MilestoneGlyph = NonNullable<TaskStyle['milestoneShape']>

export type ShapeKind = NonNullable<TaskStyle['taskShape']> | 'milestone'

export interface TaskPlacement {
  readonly taskUid: number
  readonly taskGroupId: string
  readonly shapeKind: ShapeKind
  readonly milestoneGlyph: MilestoneGlyph
  readonly stack: number
  readonly x: number
  readonly width: number
  readonly isPlanOnOneDay: boolean
  readonly y: number
  readonly height: number
  readonly planHeight: number
  readonly actualPlacement: 'inside' | 'below' | 'sideways'
  readonly actualX: number | null
  readonly actualWidth: number
  // Trap: not actualX + actualWidth: a milestone's figure is centered on a zero-width span.
  readonly actualReach: number | null
  readonly dummyReach: number | null
  // Trap: an unset (null) slope reads 0 here; a chevron end tells unset from 0 only by isStartSlopeUnset / isFinishSlopeUnset.
  readonly startSlopePx: number
  readonly finishSlopePx: number
  readonly isStartSlopeUnset: boolean
  readonly isFinishSlopeUnset: boolean
  // Trap: the marker the Stack Tier packing reads, whatever is shown; the drawn one follows RF-1 and reads the toggles itself.
  readonly markerAnchorX: number | null
  readonly labelPlacement: LabelPlacement
  // Trap: already past the marker and a PA-4 icon; do not add them again.
  readonly labelX: number
  readonly label: string
  // Trap: the tail of label drawn at labelFontSize x S-325, its leading space included; label ends with it.
  readonly labelDates: string
  // Trap: the name at labelFontSize plus labelDates at labelFontSize x S-325; T-273 and OC-1 read this sum.
  readonly labelTextWidth: number
  readonly labelFontSize: number
  readonly outsideLabel: string
  readonly outsideLabelWidth: number
  readonly occupiedX0: number
  readonly occupiedX1: number
  readonly deadlineX: number | null
  // Why: optional, so a placement built without it still lays out; absent reads S-39 (drawnExtentOf).
  readonly outlineWidth?: number
}

export interface TaskGroupPlacement {
  readonly taskGroupId: string
  readonly depth: number
  readonly y: number
  readonly height: number
  readonly stackCount: number
  // Trap: indexed by Stack Tier, not sorted by y: with S-58 'up' it descends.
  readonly stackTops: readonly number[]
  readonly isPinned?: boolean
}

export interface LayoutInView {
  readonly pxPerDay: number
  readonly tier: RulerTier
  readonly originDay: CalendarDay | null
  // Trap: axis readers start here, not at the Task Group Lanes edge: S-177 puts that edge inside the day.
  readonly originX: number
  readonly rectangleHeight: number
  readonly taskGroups: readonly TaskGroupPlacement[]
  readonly placements: readonly TaskPlacement[]
  readonly contentWidth: number
  readonly contentHeight: number
  readonly contentX0: number | null
  readonly pinnedBandHeight?: number
  readonly scrollAreaY?: number
  readonly droppedPinnedTaskGroupIds?: ReadonlySet<string>
  readonly stackSafetyCapReached: StackSafetyCapStop | null
  readonly shownTaskUids?: ReadonlySet<number> | null
  // Why: the day of the earliest start of the laid Tasks (IMPS-2051), kept past layoutInView, which moves originDay.
  readonly firstLaidDay?: CalendarDay | null
}

// Spec: LC-3, IMPS-2051
// Trap: laidOut stands at its own origin (documentOriginOf) and no scroll; only layoutInView applies the view place.
export interface DocumentLayout {
  readonly laidOut: LayoutInView
  readonly scrollAreaY: number
  readonly pinnedIdsPlaced: ReadonlySet<string>
}

// Spec: LC-3, IMPS-2051
// Why: the first dated start's day, near the content, whatever the view place: no Stack Tier depends on where the view stood.
/** @purity pure */
function documentOriginOf(
  regions: ScreenRegions,
  firstEdge: number | null,
  pxPerDay: number,
): Pick<LayoutInView, 'originDay' | 'originX'> & { readonly originSerial: number; readonly undatedX: number } {
  const originSerial = firstEdge === null ? 0 : Math.floor(firstEdge)
  const originX = regions.taskGroupLanes.x
  const undatedX = firstEdge === null ? originX : xAtEdge(firstEdge, originSerial, pxPerDay, originX)
  return { originDay: firstEdge === null ? null : dayFromSerial(originSerial), originSerial, originX, undatedX }
}

export interface StackSafetyCapStop {
  readonly taskGroupId: string
  readonly cap: number
}

// Trap: lives for one layoutFromSchedule run; kept longer it answers from a stale calendar.
export interface DayReader {
  day(text: StoredText): CalendarDay | null
  walk(from: CalendarDay, workingDays: number): CalendarDay
  shown(text: StoredText, side: DateTimeSide): number | null
}

// Why: the left and right edges as a fractional day serial: a whole column without time of day, the instant with it.
// Why: reading is the side a date without a time is read on (FR-054, T-350): a milestone's start and the deadline finish.
interface EdgeReader {
  edge(text: StoredText, reading: DateTimeSide): number | null
  planMinutes(task: Task): number | null
  readonly isTimeOfDayVisible: boolean
}

// Spec: DC-2, DC-3, CU-3, T-378, TX-6, FR-158, IMPS-1604
// Why: on the day unit (SG-1) the line stands on the day the point is in, as without time of day; finer, on the snapped instant.
/** @purity pure */
export function cursorInstantAtX(
  axis: Pick<LayoutInView, 'pxPerDay' | 'originDay' | 'originX'>,
  x: number,
  settings: DocumentSettings,
): number | null {
  const snap = snapMinutesOf(axis.pxPerDay, settings)
  if (snap < MINUTES_PER_CALENDAR_DAY) return snappedInstantAtX(axis, x, snap)
  const day = dateAtX(axis, x)
  return day === null ? null : daySerialOf(day) * MINUTES_PER_CALENDAR_DAY
}

/** @purity pure */
function edgeSlotOf(reading: DateTimeSide): number {
  return reading === 'start' ? 0 : 1
}

// Why: one date text a Task holds, with the side it is read on: the start and the actual start on the Task's start
// side, the finish, the actual end and the deadline on the finish side (DA-4).
interface EdgeAsk {
  readonly text: StoredText
  readonly reading: DateTimeSide
}

// Why: only the edges the run reads: actualSpanOf reads the actual end only after an actual start.
/** @purity pure */
function edgeAsksOf(task: Task): readonly EdgeAsk[] {
  const startSide = startSideOf(task)
  const plan: readonly EdgeAsk[] = [
    { text: task.start, reading: startSide },
    { text: task.finish, reading: 'finish' },
    { text: task.actualStart, reading: startSide },
    { text: task.deadline, reading: 'finish' },
  ]
  return task.actualStart === null || task.actualStart === undefined ? plan : [...plan, { text: actualEndOf(task), reading: 'finish' }]
}

// Why: day() is asked for the plan's start and finish alone (isPlanOnOneDay, nameLabelOf).
/** @purity pure */
function daysByTextOf(tasks: readonly Task[]): ReadonlyMap<string, CalendarDay | null> {
  const days = new Map<string, CalendarDay | null>()
  for (const text of tasks.flatMap((task) => [task.start, task.finish])) {
    if (!days.has(text ?? '')) days.set(text ?? '', dayOf(text))
  }
  return days
}

/** @purity pure */
function edgesBySlotOf(asks: readonly EdgeAsk[],
                       edgeOf: (ask: EdgeAsk) => number | null): readonly ReadonlyMap<string, number | null>[] {
  const edges = [0, 1].map(() => new Map<string, number | null>())
  for (const ask of asks) {
    const slot = edges[edgeSlotOf(ask.reading)]!
    const key = ask.text ?? ''
    if (!slot.has(key)) slot.set(key, edgeOf(ask))
  }
  return edges
}

// Spec: LC-3, IMPS-2051
// Why: an undated Task stands on the earliest start of the laid Tasks (undatedX), never at the view's left edge.
/** @purity pure */
function firstDatedEdgeOf(reader: EdgeReader, rows: readonly { readonly id: string }[],
                          membersByGroup: ReadonlyMap<string, readonly Task[]>, shownTaskUids: ReadonlySet<number> | null): number | null {
  let first = Number.POSITIVE_INFINITY
  for (const task of laidTasksOf(rows, membersByGroup, shownTaskUids)) {
    first = Math.min(first, reader.edge(task.start, startSideOf(task)) ?? Number.POSITIVE_INFINITY)
  }
  return Number.isFinite(first) ? first : null
}

// Why: the Tasks layoutFromSchedule lays: the members of the drawn rows that the filter keeps (TV-3, FR-003).
/** @purity pure */
function laidTasksOf(rows: readonly { readonly id: string }[], membersByGroup: ReadonlyMap<string, readonly Task[]>,
                     shownTaskUids: ReadonlySet<number> | null): readonly Task[] {
  return rows.flatMap((row) => membersByGroup.get(row.id) ?? []).filter((task) => shownTaskUids === null || shownTaskUids.has(task.uid))
}

// Why: every day and edge the laid Tasks read is made once, before the first Task is laid (RVF-46, BGQA16 question 4
// answer a, IMPS-2081), so the reader only looks them up; a text no laid Task holds is read afresh and answers the same.
/** @purity pure */
function dayReaderFor(within: WorkingCalendar, isTimeOfDayVisible: boolean, shown: ReadInstantOnSide,
                      laidTasks: readonly Task[]): DayReader & EdgeReader {
  const onSide = instantOnSideReader(within)
  const walker = workingDayWalkerOf(within)
  const defaults = defaultMinutesOf(within)
  const asks = laidTasks.flatMap(edgeAsksOf)
  const days = daysByTextOf(laidTasks)
  /** @purity pure */
  const day = (text: StoredText): CalendarDay | null => {
    const held = days.get(text ?? '')
    return held !== undefined ? held : dayOf(text)
  }
  /** @purity pure */
  const edgeOf = (ask: EdgeAsk): number | null => {
    const instant = edgeInstantOf(ask.text ?? null, ask.reading, onSide, isTimeOfDayVisible, defaults)
    return instant === null ? null : instant / MINUTES_PER_CALENDAR_DAY
  }
  const edges = edgesBySlotOf(asks, edgeOf)
  return {
    /** @purity pure */
    edge(text: StoredText, reading: DateTimeSide): number | null {
      const held = edges[edgeSlotOf(reading)]?.get(text ?? '')
      return held !== undefined ? held : edgeOf({ text, reading })
    },
    /** @purity pure */
    planMinutes(task: Task): number | null {
      const start = onSide(task.start, startSideOf(task))
      const finish = onSide(task.finish, 'finish')
      return start === null || finish === null ? null : finish - start
    },
    shown,
    isTimeOfDayVisible,
    day,
    /** @purity pure */
    walk(from: CalendarDay, workingDays: number): CalendarDay {
      return walker.dateFromWorkingDays(from, workingDays)
    },
  }
}

const NO_ASSIGNEE_MARK = '-'

// Spec: VG-2, VG-5, LF-2, DS-10, IMPS-1902, VG-1, VG-4
/** @purity pure */
function verticalGapOf(settings: DrawnSettings): number {
  return settings.stackGapPx + settings.dependencyWidthPx + settings.stackGapPx
}

// Why: the milestone flag decides the kind (AT-100 holds a shape for a span only); a span without one is a rectangle.
/** @purity pure */
function shapeKindOf(task: Task): ShapeKind {
  return task.milestone === true ? 'milestone' : (task.grs.style.taskShape ?? 'rectangle')
}

// Spec: IMPS-1895
export const DEFAULT_MILESTONE_GLYPH: MilestoneGlyph = 'diamond'

// Spec: AT-101
/** @purity pure */
function milestoneGlyphOf(task: Task): MilestoneGlyph {
  return task.grs.style.milestoneShape ?? DEFAULT_MILESTONE_GLYPH
}

// Spec: IMPS-772
// Why: from the mark of the start to the mark of the finish, as the actual bar is drawn (RV-1, RV-6).
/** @purity pure */
function spanWidthOf(task: Task, pxPerDay: number, reader: EdgeReader): number {
  const from = reader.edge(task.start, startSideOf(task))
  const to = reader.edge(task.finish, 'finish')
  if (from === null || to === null) return 0
  return Math.max(0, to - from) * pxPerDay
}

/** @purity pure */
function xAtEdge(edge: number, originSerial: number, pxPerDay: number, originX: number): number {
  return originX + (edge - originSerial) * pxPerDay
}

/** @purity pure */
function isPlanOnOneDay(task: Task, reader: DayReader): boolean {
  const from = reader.day(task.start)
  const toDay = reader.day(task.finish)
  if (from === null || toDay === null) return false
  return serialOf(from) === serialOf(toDay)
}

// Spec: IMPS-772, IMPS-1880
/** @purity pure */
function shapeWidthOf(
  spanWidth: number,
  shapeKind: ShapeKind,
  settings: DrawnSettings,
): number {
  if (shapeKind === 'milestone') return planHeightOf(shapeKind, settings)
  return Math.max(spanWidth, settings.minShapeWidthPx)
}

// Spec: IMPS-397, IMPS-395, IMPS-405
/** @purity pure */
function actualSpanOf(
  task: Task,
  reader: EdgeReader,
  originSerial: number,
  pxPerDay: number,
  originX: number,
): { readonly x: number; readonly width: number } | null {
  const from = reader.edge(task.actualStart, startSideOf(task))
  if (from === null) return null
  const to = reader.edge(actualEndOf(task), 'finish')
  return {
    x: xAtEdge(from, originSerial, pxPerDay, originX),
    width: Math.max(0, to === null ? 0 : to - from) * pxPerDay,
  }
}

// Spec: DA-4, RV-6
// Why: the tip stands where a plan right end, or a milestone's diamond, of the same date-time would (IMPS-2360).
/** @purity pure */
function deadlineXOf(edge: number | null, originSerial: number, pxPerDay: number, originX: number): number | null {
  return edge === null ? null : xAtEdge(edge, originSerial, pxPerDay, originX)
}

// Spec: DA-2, OC-9
// Why: one width for the drawn head and the room OC-9 counts, so the two cannot drift apart.
// The head's width is a ratio of the box height m = d x S-644, not of the diameter d (CR-885).
/** @purity pure */
export function deadlineHeadHalfWidthOf(markerDiameter: number): number {
  const boxHeight = markerDiameter * NOT_STORED_DEADLINE_MARK_SIZES['S-644']
  return (boxHeight * NOT_STORED_DEADLINE_MARK_SIZES['S-365']) / 2
}

// Spec: OC-9, DA-2, IMPS-1946, OC-3, OC-4, OC-5, OC-6, IMPS-1947
/** @purity pure */
function occupiedSpanOf(
  labeled: { readonly x0: number; readonly x1: number },
  spread: { readonly x: number; readonly width: number } | null,
  deadlineX: number | null,
  markerDiameter: number,
): { readonly x0: number; readonly x1: number } {
  const x0 = spread === null ? labeled.x0 : Math.min(labeled.x0, spread.x)
  const x1 = spread === null ? labeled.x1 : Math.max(labeled.x1, spread.x + spread.width)
  if (deadlineX === null) return { x0, x1 }
  const half = deadlineHeadHalfWidthOf(markerDiameter)
  return { x0: Math.min(x0, deadlineX - half), x1: Math.max(x1, deadlineX + half) }
}

// Spec: DM-3, FR-158
/** @purity pure */
export function dummyInkWidthOf(
  markerDiameter: number,
  axis: { readonly pxPerDay: number; readonly isTimeOfDayVisible: boolean },
): number {
  const mark = Math.min(markerDiameter * NOT_STORED_DUMMY_SIZES['S-247'], NOT_STORED_DUMMY_SIZES['S-180'])
  if (!axis.isTimeOfDayVisible) return mark
  return Math.max(mark, (axis.pxPerDay * NOT_STORED_DUMMY_SIZES['S-585']) / MINUTES_PER_CALENDAR_DAY)
}

/** @purity pure */
function dummyReachOf(
  shapeKind: ShapeKind,
  band: { readonly x: number; readonly width: number },
  settings: DrawnSettings,
): number {
  if (actualPlacementOf(shapeKind) === 'sideways') {
    return band.x + (planHeightOf(shapeKind, settings) * settings.actualOfPlan) / 2
  }
  return band.x + band.width
}

// Spec: LF-3, HF-19, FR-085
// Why: the task group name's box is a floor too, or a zoomed-down task group loses the name that tells it apart.
// Trap: never add the task group controls' lattice here: it floors no band (HF-19); LF-16 reserves it.
// Trap: takes the DRAWN settings; the stored ones would miss the display ratio (FR-039).
/** @purity pure */
function bandFloorOf(depth: number, drawn: DrawnSettings): number {
  return depth === 1 ? drawn.taskGroupTitleFontPx * drawn.taskGroupTitleTopScale : drawn.taskGroupTitleFontPx
}

// Spec: DS-13, FR-042, IMPS-1322, IMPS-186, IMPS-187, IMPS-188
// Why: no vertical zoom: the floor the author typed is never drawn lower than typed.
/** @purity pure */
function drawnMinHeightPxOf(minHeight: number | undefined, drawn: DrawnSettings): number {
  return (minHeight ?? 0) * displayRatioOf(drawn)
}

// Spec: LF-2, VG-2, VG-1, VG-7, ST-9, IMPS-1685, SWS-2
// Why: a task group with no Task still stacks one rectangle-high Stack Tier, or placing its first Task shifts every task group below.
/** @purity pure */
function packedStackTiersOf(stackTierHeights: readonly number[], emptyStackTier: number, stackTierGap: number): number {
  if (stackTierHeights.length === 0) return emptyStackTier + stackTierGap
  return stackTierHeights.reduce((sum, h) => sum + h + stackTierGap, 0)
}

// Spec: LF-16, HF-19, IMPS-1334
// Trap: the pinned band gets none: LF-16 reserves only below the last scrolling task group.
/** @purity pure */
function lastTaskGroupReserveOf(
  scrollingTaskGroups: readonly TaskGroupPlacement[],
  taskGroupControlsHeightPx: number | undefined,
): number {
  const last = scrollingTaskGroups[scrollingTaskGroups.length - 1]
  if (last === undefined) return 0
  const lattice = Math.max(taskGroupControlLatticeHeightPx(), taskGroupControlsHeightPx ?? 0)
  return Math.max(0, lattice - last.height)
}

/** @purity pure */
function membersByGroupOf(schedule: ScheduleData): ReadonlyMap<string, readonly Task[]> {
  const membersByGroup = new Map<string, Task[]>()
  for (const task of schedule.tasks ?? []) {
    const groupMembers = membersByGroup.get(task.grs.taskGroupId)
    if (groupMembers === undefined) membersByGroup.set(task.grs.taskGroupId, [task])
    else groupMembers.push(task)
  }
  return membersByGroup
}

// Spec: OC-2, AS-2, IMPS-919, IMPS-928
/** @purity pure */
function shownOutsideLabelOf(task: Task, settings: DrawnSettings, assigneeLabels: ReadonlyMap<number, string>,
                             percentOf: ((task: Task) => number) | null): string {
  const assigneeLabel = isCanvasElementVisible(settings, 'isAssigneeLabelVisible')
    ? (assigneeLabels.get(task.uid) ?? NO_ASSIGNEE_MARK)
    : ''
  const percentLabel = isCanvasElementVisible(settings, 'isActualToPlannedDurationLabelVisible') ? percentLabelOf(task, percentOf) : ''
  return outsideLabelOf(assigneeLabel, percentLabel)
}

// Spec: LP-1, LP-2, LP-4, LP-7
/** @purity pure */
function nameLabelLayoutOf(task: Task, kind: ShapeKind, reference: LabelReference, referenceEnd: number, text: number,
                         markerDiameter: number, settings: DrawnSettings, planDiamondRight: number | null): LabelLayout {
  const hasShownMarks = isCanvasElementVisible(settings, 'isProgressStatusMarkVisible')
  const outwardStart = outwardStartOf(referenceEnd, task, kind, markerDiameter)
  return labelLayoutOf(kind, reference, text, markerDiameter, hasShownMarks, outwardStart, settings, planDiamondRight)
}

// Spec: OC-1, OC-2, IMPS-1949, IMPS-1946, FR-383
/** @purity pure */
function labeledLeftOf(
  kind: ShapeKind,
  references: { readonly held: LabelReference; readonly planOnly: LabelReference },
  at: { readonly x: number; readonly actual: { readonly x: number } | null; readonly nameX: number; readonly outsideWidth: number },
): number {
  const { x, actual } = at
  // Trap: weigh the plan diamond whatever S-227 says, as Math.min(x, actual.x) does: a toggle must not move a Stack Tier (T-038).
  const heldAnchor = assigneeAnchorOf(kind, references.held, actual === null ? x : Math.min(x, actual.x), x)
  const planOnlyAnchor = assigneeAnchorOf(kind, references.planOnly, x, x)
  return Math.min(Math.min(heldAnchor, planOnlyAnchor) - at.outsideWidth, x, at.nameX)
}

// Spec: OC-3, IMPS-1950, OC-1
/** @purity pure */
function labeledRightOf(kind: ShapeKind, planRight: number, referenceEnd: number, nameRight: number): number {
  return isThinLineShape(kind) ? Math.max(planRight, nameRight) : Math.max(planRight, referenceEnd, nameRight)
}

// Spec: LF-2, VG-6, ST-9
/** @purity pure */
function stackTierHeightsOf(
  measured: readonly { readonly kind: ShapeKind; readonly outline: number }[],
  stackTierOf: readonly number[],
  stackTiers: readonly unknown[],
  emptyStackTier: number,
  settings: DrawnSettings,
): number[] {
  // Trap: no Math.max(...) over the Stack Tiers: spreading a huge list throws RangeError.
  const stackTierHeights = stackTiers.map(() => 0)
  measured.forEach(/** @purity non-pure */ (item, index) => {
    const reserved = drawnExtentOf(item.kind, settings, item.outline)
    const stackTier = stackTierOf[index]!
    if (reserved > stackTierHeights[stackTier]!) stackTierHeights[stackTier] = reserved
  })
  for (let step = 0; step < stackTierHeights.length; step++) {
    if (stackTierHeights[step] === 0) stackTierHeights[step] = emptyStackTier
  }
  return stackTierHeights
}

// Spec: ST-5, LF-2
/** @purity pure */
function stackTierTopsOf(stackTierHeights: readonly number[], y: number, stackTierGap: number, settings: DrawnSettings): number[] {
  const upward = taskPlacementDirectionOf(settings) === 'bottomToTop'
  const tops = new Array<number>(stackTierHeights.length)
  let stackTierTop = y
  for (let slot = 0; slot < stackTierHeights.length; slot++) {
    const stackTier = upward ? stackTierHeights.length - 1 - slot : slot
    tops[stackTier] = stackTierTop
    stackTierTop += stackTierHeights[stackTier]! + stackTierGap
  }
  return tops
}

// Spec: T-068, LC-3, IMPS-2051, VG-6, IMPS-1322, IMPS-1941, IMPS-1945, IMPS-1949, IMPS-1950, OC-1, OC-2, FR-383, IMPS-2099, IMPS-2100, S-651, OC-6, OC-8, ST-1, ST-10, ST-3, ST-4, ST-5, ST-6, ST-8, ST-9, IMPS-770, IMPS-777, IMPS-779, TD-4, TD-5, IMPS-543, IMPS-171, IMPS-172, IMPS-173, IMPS-174, IMPS-179, IMPS-792, AS-2, IMPS-919, IMPS-1685, IMPS-1915, IMPS-928, IMPS-866, NG-6, NG-8
/** @purity pure */
export function documentLayoutOf(
  schedule: ScheduleData,
  storedSettings: DocumentSettings,
  regions: ScreenRegions,
  groupDepthCap?: number,
  taskGroupControlsHeightPx?: number,
  shownTaskUids: ReadonlySet<number> | null = null,
  // Why: the UF-75 reader of the use case layer; without it the Actual to Planned Duration Label shows no percent.
  percentOf: ((task: Task) => number) | null = null,
  onlyTaskGroupIds: ReadonlySet<string> | null = null,
): DocumentLayout {
  const settings = drawnSettingsOf(storedSettings)
  const { pxPerDay } = timeAxisOf(storedSettings, regions)
  const rows = taskGroupRowsOf(schedule, settings, groupDepthCap, shownTaskUids)

  const membersByGroup = membersByGroupOf(schedule)
  const assigneeLabels = assigneeLabelsOf(schedule)

  const within = workingCalendarOf(schedule)
  const reader = dayReaderFor(within, isTimeOfDayVisibleOf(settings), shownInstantReader(schedule, storedSettings.viewTimeZone), laidTasksOf(rows, membersByGroup, shownTaskUids))
  const { originDay, originSerial, originX, undatedX } = documentOriginOf(regions, firstDatedEdgeOf(reader, rows, membersByGroup, shownTaskUids), pxPerDay)
  // Trap: S-232 alone decides; never tie it to isPlanBarVisible (S-227), or hiding the plan moves the name (FR-049).
  const isYearShownInDates = isCanvasElementVisible(settings, 'isPlanDatesVisible') ? isPlanSpanningYears(schedule, reader) : null
  const isActualShown = isCanvasElementVisible(settings, 'isActualBarVisible')
  const isPlanShown = isCanvasElementVisible(settings, 'isPlanBarVisible')
  const placements: TaskPlacement[] = []
  const taskGroupPlacements: TaskGroupPlacement[] = []

  let y = regions.taskGroupLanes.y
  // Trap: infinite seeds, not 0: 0 stretches the width to x = 0 when all content sits left of the origin.
  let widest = Number.NEGATIVE_INFINITY
  let leftmost = Number.POSITIVE_INFINITY
  const emptyStackTier = drawnExtentOf('rectangle', settings)
  const stackTierGap = verticalGapOf(settings)
  let capStop: StackSafetyCapStop | null = null

  for (const row of onlyTaskGroupIds === null ? rows : rows.filter((one) => onlyTaskGroupIds.has(one.id))) {
    const tasksToPlace = (membersByGroup.get(row.id) ?? [])
      // Why: TV-3 and FR-003 -- a task the filter leaves out is not laid, so the Stack Tiers stack what is drawn.
      .filter((text) => shownTaskUids === null || shownTaskUids.has(text.uid))
      .map(/** @purity pure */ (task) => {
        const kind = shapeKindOf(task)
        const span = spanWidthOf(task, pxPerDay, reader)
        const glyph = milestoneGlyphOf(task)
        const oneDay = isPlanOnOneDay(task, reader)
        return { task, kind, glyph, span, oneDay, outline: outlineWidthOf(task.grs.style.stroke, settings), width: shapeWidthOf(span, kind, settings) }
      })
      .sort(
        (a, b) =>
          (a.task.start ?? '').localeCompare(b.task.start ?? '') ||
          (b.task.finish ?? '').localeCompare(a.task.finish ?? '') ||
          a.task.uid - b.task.uid,
      )

    const stackTiers: { x0: number; x1: number }[][] = []
    const stackTierMaxX1: number[] = []
    const stackTierMinX0: number[] = []
    const stackTierOf: number[] = []
    const measured = tasksToPlace.map(/** @purity pure */ ({ task, kind, glyph, span, oneDay, outline, width }) => {
      const from = reader.edge(task.start, startSideOf(task))
      const foundAt = from === null ? undatedX : xAtEdge(from, originSerial, pxPerDay, originX)
      const x = kind === 'milestone' ? foundAt - width / 2 : foundAt
      const named = nameLabelOf(task, reader, isYearShownInDates, settings)
      const font = labelFontSize(kind, settings)
      const text = nameLabelWidthOf(named, font, settings)
      const slope = drawnSlopeOf(task, kind, span, pxPerDay, reader.planMinutes, settings)
      const actual = actualSpanOf(task, reader, originSerial, pxPerDay, originX)
      const actualReach = actual === null ? null : actualReachOf(kind, actual, settings)
      const markerDiameter = markerDiameterOf(kind, font, settings)
      const dummyBand = dummyBandOf(kind, { x, width }, markerDiameter, { pxPerDay, isTimeOfDayVisible: reader.isTimeOfDayVisible })
      const dummyReach = actualReach !== null || from === null ? null : dummyReachOf(kind, dummyBand, settings)
      const planRight = x + width
      const heldReference = labelReferenceOf(kind, { x, width }, slope, actual ?? dummyBand, settings)
      const planOnlyReference = labelReferenceOf(kind, { x, width }, slope, null, settings)
      const drawnReference = isActualShown ? heldReference : planOnlyReference
      const referenceEnd = drawnReference.x + drawnReference.width
      const laid = nameLabelLayoutOf(task, kind, drawnReference, referenceEnd, text, markerDiameter, settings,
                                     isPlanShown ? planRight : null)
      const markerAnchorX = laid.markerLeft
      const placement: LabelPlacement = laid.isFitting ? 'inside' : 'right'
      const labelX = laid.nameX
      const nameRoom = font * NOT_STORED_LABEL_SIZES['S-651']
      const labeledX1 = labeledRightOf(kind, planRight, heldReference.x + heldReference.width, laid.nameX + text + nameRoom)
      // Trap: never condition this on planActualDisplay: a toggle must not move a Task (T-038). OC-6 counts a lowered actual too.
      const spread = actual !== null && actualPlacementOf(kind) !== 'sideways' ? actual : null
      const outsideLabel = shownOutsideLabelOf(task, settings, assigneeLabels, percentOf)
      const outsideLabelWidth = labelWidth(outsideLabel, font, settings)
      const outsideWidth =
        outsideLabel === '' ? 0 : settings.assigneeLabelGapPx + assigneeHaloReachOf(font, settings) + outsideLabelWidth
      const deadlineX = deadlineXOf(reader.edge(task.deadline, 'finish'), originSerial, pxPerDay, originX)
      const references = { held: heldReference, planOnly: planOnlyReference }
      const labeledX0 = labeledLeftOf(kind, references, { x, actual, nameX: laid.nameX, outsideWidth })
      const labeled = { x0: labeledX0, x1: labeledX1 }
      // Why: OC-8 is never counted: the late count is shown only in the EZ-6 tip (TL-12), never drawn.
      const occupied = occupiedSpanOf(labeled, spread, deadlineX, markerDiameter)
      return { task, kind, glyph, oneDay, outline, x, width, named, font, placement, actual, labelX,
               actualReach, dummyReach, slope, outsideLabel, outsideLabelWidth,
               occupiedX0: occupied.x0, occupiedX1: occupied.x1, markerAnchorX, text, deadlineX }
    })

    for (const item of measured) {
      let stackTier = -1
      for (let step = 0; step < stackTiers.length; step++) {
        if (item.occupiedX0 >= stackTierMaxX1[step]! || item.occupiedX1 <= stackTierMinX0[step]!) {
          stackTier = step
          break
        }
        if (stackTiers[step]!.every((quoted) => item.occupiedX1 <= quoted.x0 || item.occupiedX0 >= quoted.x1)) {
          stackTier = step
          break
        }
      }
      if (stackTier < 0) {
        // Trap: break before the task group is placed: a partial task group leaves stackTierOf shorter than measured.
        if (stackTiers.length >= settings.stackSafetyCap) {
          capStop = { taskGroupId: row.id, cap: settings.stackSafetyCap }
          break
        }
        stackTier = stackTiers.length
        stackTiers.push([])
        stackTierMaxX1.push(Number.NEGATIVE_INFINITY)
        stackTierMinX0.push(Number.POSITIVE_INFINITY)
      }
      stackTiers[stackTier]!.push({ x0: item.occupiedX0, x1: item.occupiedX1 })
      stackTierMaxX1[stackTier] = Math.max(stackTierMaxX1[stackTier]!, item.occupiedX1)
      stackTierMinX0[stackTier] = Math.min(stackTierMinX0[stackTier]!, item.occupiedX0)
      stackTierOf.push(stackTier)
    }
    if (capStop !== null) break

    const stackTierHeights = stackTierHeightsOf(measured, stackTierOf, stackTiers, emptyStackTier, settings)
    const packed = packedStackTiersOf(stackTierHeights, emptyStackTier, stackTierGap)
    const height = Math.max(packed, emptyStackTier, drawnMinHeightPxOf(row.minHeightPx, settings), bandFloorOf(row.depth, settings))

    const tops = stackTierTopsOf(stackTierHeights, y, stackTierGap, settings)

    measured.forEach(/** @purity non-pure */ (item, index) => {
      const stackTier = stackTierOf[index]!
      const { startSlopePx, finishSlopePx, isStartSlopeUnset, isFinishSlopeUnset } = placedSlopeOf(item.task, item.slope)
      placements.push({
        taskUid: item.task.uid,
        taskGroupId: row.id,
        shapeKind: item.kind,
        milestoneGlyph: item.glyph,
        stack: stackTier,
        x: item.x,
        width: item.width,
        isPlanOnOneDay: item.oneDay,
        startSlopePx, finishSlopePx, isStartSlopeUnset, isFinishSlopeUnset,
        y: tops[stackTier]! + drawnEdgeOverhangOf(item.kind, item.outline) + labelLiftOf(item.kind, settings),
        outlineWidth: item.outline,
        height: shapeHeightOf(item.kind, settings),
        planHeight: planHeightOf(item.kind, settings),
        actualPlacement: actualPlacementOf(item.kind),
        actualX: item.actual === null ? null : item.actual.x,
        actualWidth: item.actual === null ? 0 : item.actual.width,
        actualReach: item.actualReach,
        dummyReach: item.dummyReach,
        markerAnchorX: item.markerAnchorX,
        labelPlacement: item.placement,
        labelX: item.labelX,
        label: item.named.name + item.named.labelDates,
        labelDates: item.named.labelDates,
        labelTextWidth: item.text,
        labelFontSize: item.font,
        outsideLabel: item.outsideLabel,
        outsideLabelWidth: item.outsideLabelWidth,
        occupiedX0: item.occupiedX0, occupiedX1: item.occupiedX1, deadlineX: item.deadlineX,
      })
      widest = Math.max(widest, item.occupiedX1)
      leftmost = Math.min(leftmost, item.occupiedX0)
    })

    taskGroupPlacements.push({
      taskGroupId: row.id,
      depth: row.depth,
      y,
      height,
      stackCount: stackTiers.length,
      stackTops: tops.length === 0 ? [y] : tops,
    })
    y += height + settings.taskGroupGapPx
  }

  const band = pinnedBandOf(taskGroupPlacements, settings, regions)
  const lifted = liftedTaskGroups(taskGroupPlacements, band)
  const shifted = shiftedPlacements(placements, band.shiftByTaskGroupId, band.droppedPinnedIds)

  const scrollingTaskGroups = lifted.filter((taskGroup) => taskGroup.isPinned !== true)
  const contentHeight =
    Math.max(0, band.scrollingContentHeight) + lastTaskGroupReserveOf(scrollingTaskGroups, taskGroupControlsHeightPx)
  const nothingPlaced = leftmost === Number.POSITIVE_INFINITY
  const contentWidth = nothingPlaced ? 0 : Math.max(0, widest - leftmost)
  const contentX0 = nothingPlaced ? null : leftmost

  return {
    laidOut: {
      pxPerDay,
      tier: rulerTierOf(pxPerDay, storedSettings),
      originDay,
      originX,
      firstLaidDay: originDay,
      rectangleHeight: planHeightOf('rectangle', settings),
      taskGroups: lifted,
      placements: shifted,
      contentWidth, contentHeight, contentX0,
      ...pinnedBandFieldsOf(band),
      stackSafetyCapReached: capStop,
      shownTaskUids,
    },
    scrollAreaY: band.scrollAreaY, pinnedIdsPlaced: band.pinnedIdsPlaced,
  }
}

// Spec: T-068, LC-3, IMPS-2051
/** @purity pure */
export function layoutFromSchedule(...laidFrom: Parameters<typeof documentLayoutOf>): LayoutInView {
  const [, storedSettings, regions] = laidFrom
  return layoutInView(documentLayoutOf(...laidFrom), storedSettings, regions)
}

// Spec: LC-3, IMPS-2051, IMPS-2053, OP-10a
/** @purity pure */
export function layoutInView(documentLayout: DocumentLayout, storedSettings: DocumentSettings, regions: ScreenRegions): LayoutInView {
  const laid = documentLayout.laidOut
  const axis = timeAxisOf(storedSettings, regions)
  const laidSerial = laid.originDay === null ? 0 : serialOf(laid.originDay)
  const viewSerial = axis.originDay === null ? 0 : serialOf(axis.originDay)
  const acrossX = axis.originX - laid.originX + (laidSerial - viewSerial) * laid.pxPerDay
  const scrolling = laid.taskGroups.filter((taskGroup) => taskGroup.isPinned !== true)
  const scrollOffsetY = scrollOffsetOf(scrolling, drawnSettingsOf(storedSettings), documentLayout.scrollAreaY)
  return {
    ...laid,
    originDay: axis.originDay,
    originX: axis.originX,
    taskGroups: scrolledTaskGroups(laid.taskGroups, scrollOffsetY),
    placements: scrolledPlacements(movedAcross(laid.placements, acrossX), scrollOffsetY, documentLayout.pinnedIdsPlaced),
    contentX0: laid.contentX0 === null ? null : laid.contentX0 + acrossX,
  }
}

// Spec: IMPS-2051
// Trap: every field that holds an x on the screen moves; a width does not. A new x field on TaskPlacement goes here too.
/** @purity pure */
function movedAcross(placements: readonly TaskPlacement[], acrossX: number): readonly TaskPlacement[] {
  if (acrossX === 0) return placements
  const moved = (x: number | null): number | null => (x === null ? null : x + acrossX)
  return placements.map(/** @purity pure */ (one) => ({
    ...one,
    x: one.x + acrossX,
    actualX: moved(one.actualX),
    actualReach: moved(one.actualReach),
    dummyReach: moved(one.dummyReach),
    markerAnchorX: moved(one.markerAnchorX),
    labelX: one.labelX + acrossX,
    occupiedX0: one.occupiedX0 + acrossX,
    occupiedX1: one.occupiedX1 + acrossX,
    deadlineX: moved(one.deadlineX),
  }))
}

/** @purity pure */
export function taskPlacement(layout: LayoutInView, taskUid: number): TaskPlacement | null {
  return layout.placements.find((part) => part.taskUid === taskUid) ?? null
}

export type LandedTarget = { readonly kind: 'task'; readonly taskUid: number } | { readonly kind: 'commentBox'; readonly commentBoxId: string }

// Spec: SJ-5, SJ-6, SJ-10
// Why: one box for where a jump lands and what its mark circles: the laid-out plan figure, or a comment box's body.
/** @purity pure */
export function landedShapeBoxOf(
  layout: LayoutInView,
  geometry: { readonly commentBoxes: readonly { readonly id: string; readonly body: ScreenRect }[] },
  target: LandedTarget,
): ScreenRect | null {
  if (target.kind === 'commentBox') return geometry.commentBoxes.find((one) => one.id === target.commentBoxId)?.body ?? null
  const placed = taskPlacement(layout, target.taskUid)
  return placed === null ? null : { x: placed.x, y: placed.y, width: placed.width, height: placed.planHeight }
}

// Spec: FR-018, T-068
/** @purity pure */
function taskGroupRowsOf(
  schedule: ScheduleData,
  settings: DrawnSettings,
  groupDepthCap: number | undefined,
  shownTaskUids: ReadonlySet<number> | null,
): readonly (TaskGroup & { depth: number })[] {
  const depthLimit = Math.min(groupDepthCap ?? drawnTaskGroupDepthLimit(settings), settings.maxGroupDepth)
  const pinnedIds = new Set(pinnedTaskGroupIdsOf(settings))
  const unfoldedTaskGroups = placedTaskGroupsOf(schedule, shownTaskUids, pinnedIds)
  const keptOpenIds = keptInViewByShowMode(unfoldedTaskGroups)
  return unfoldedTaskGroups.filter(
    (glyph) => glyph.depth <= depthLimit || pinnedIds.has(glyph.id) || keptOpenIds.has(glyph.id),
  )
}

// Spec: ST-7
/** @purity pure */
export function mayReachStackSafetyCap(schedule: ScheduleData, drawn: DrawnSettings): boolean {
  const members = new Map<string, number>()
  for (const one of schedule.tasks ?? []) {
    const count = (members.get(one.grs.taskGroupId) ?? 0) + 1
    if (count > drawn.stackSafetyCap) return true
    members.set(one.grs.taskGroupId, count)
  }
  return false
}

// Spec: FR-016, FR-018, ST-7, T-068
// Why: with no pin and no task group over the stack cap, no row is taken away, so no task need be stacked.
/** @purity pure */
export function taskGroupIdsAtZoomY(
  schedule: ScheduleData,
  settings: DocumentSettings,
  regions: ScreenRegions,
  zoomY: number,
  taskGroupControlsHeightPx?: number,
): readonly string[] {
  const drawn = drawnSettingsOf(withVerticalZoomRatio(settings, zoomY))
  if (pinnedTaskGroupIdsOf(drawn).length === 0 && !mayReachStackSafetyCap(schedule, drawn)) {
    return taskGroupRowsOf(schedule, drawn, undefined, null).map((row) => row.id)
  }
  return taskGroupPlacesAtZoomY(schedule, settings, regions, zoomY, taskGroupControlsHeightPx).map((one) => one.taskGroupId)
}

const BAND_ROUNDING_ROOM = 1 + 1e-9

// Spec: FR-016, BC-2, LF-2, LF-3, DS-13, ST-7
// Why: a band holds at most one Stack Tier per Task; null rules none out (a pin or ST-7 reads other rows).
/** @purity pure */
function taskGroupIdsMaybeAsTallAs(heightPx: number, schedule: ScheduleData, storedSettings: DocumentSettings): ReadonlySet<string> | null {
  const settings = drawnSettingsOf(storedSettings)
  if (pinnedTaskGroupIdsOf(settings).length > 0 || mayReachStackSafetyCap(schedule, settings)) return null
  const taskCounts = new Map<string, number>()
  let widestOutline = unnamedOutlineWidthOf(settings)
  for (const { grs } of schedule.tasks ?? []) {
    taskCounts.set(grs.taskGroupId, (taskCounts.get(grs.taskGroupId) ?? 0) + 1)
    widestOutline = Math.max(widestOutline, outlineWidthOf(grs.style.stroke, settings))
  }
  const kinds = Object.keys(settings.shapeHeightOf) as readonly ShapeKind[]
  const tallestStackTier = Math.max(...kinds.map((kind) => drawnExtentOf(kind, settings, widestOutline))) + verticalGapOf(settings)
  const floor = Math.max(bandFloorOf(1, settings), bandFloorOf(2, settings))
  const maybe = new Set<string>()
  for (const { id, minHeightPx } of schedule.taskGroups ?? []) {
    const stacked = Math.max(1, taskCounts.get(id) ?? 0) * tallestStackTier
    const tallest = Math.max(stacked, floor, drawnMinHeightPxOf(minHeightPx, settings))
    if (tallest * BAND_ROUNDING_ROOM >= heightPx) maybe.add(id)
  }
  return maybe
}

// Spec: FR-016, T-068, IMPS-1486
/** @purity pure */
export function taskGroupPlacesAtZoomY(
  schedule: ScheduleData,
  settings: DocumentSettings,
  regions: ScreenRegions,
  zoomY: number,
  taskGroupControlsHeightPx?: number,
  onlyHeightsAtLeastPx?: number,
): readonly TaskGroupPlacement[] {
  const zoomed = withVerticalZoomRatio(settings, zoomY)
  const onlyIds = onlyHeightsAtLeastPx === undefined ? null : taskGroupIdsMaybeAsTallAs(onlyHeightsAtLeastPx, schedule, zoomed)
  if (onlyIds?.size === 0) return []
  return layoutFromSchedule(schedule, zoomed, regions, undefined, taskGroupControlsHeightPx, null, null, onlyIds).taskGroups
}

// <generated -- do not edit by hand>
// Single source of truth:
//   docs/spec/_source/settings.json (table T-206)
// Rebuild: npm run gen   ||   npm run gen:check fails on drift.
// Spec: T-206
const NOT_STORED_DUMMY_SIZES: {
  readonly 'S-180': number
  readonly 'S-247': number
  readonly 'S-585': number
} = {
  'S-180': 30,
  'S-247': 0.5,
  'S-585': 60,
}

// Spec: T-206
export const NOT_STORED_LABEL_SIZES: {
  readonly 'S-196': number
  readonly 'S-233': number
  readonly 'S-325': number
  readonly 'S-650': number
  readonly 'S-651': number
} = {
  'S-196': 1.25,
  'S-233': 1.5,
  'S-325': 0.85,
  'S-650': 1.09,
  'S-651': 0.5,
}

// Spec: T-206
const NOT_STORED_DEADLINE_MARK_SIZES: {
  readonly 'S-365': number
  readonly 'S-366': number
  readonly 'S-367': number
  readonly 'S-644': number
  readonly 'S-645': number
} = {
  'S-365': 0.75,
  'S-366': 0.5,
  'S-367': 0.25,
  'S-644': 0.5,
  'S-645': 0.2,
}
// </generated>
