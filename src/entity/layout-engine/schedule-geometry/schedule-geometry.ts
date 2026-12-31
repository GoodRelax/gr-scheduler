// File: ScheduleGeometry: public entry; assembles the vertices of everything drawn on the schedule in one pass, and re-exports what the siblings hold.
// @unit      UF-6   (docs/spec/05-07-design.md, table T-075)
// @component ScheduleGeometry, layer layoutEngine (table T-062)
// @purity    pure
// @publishes table T-064 row PI-6

import {
  isCanvasElementVisible,
  isTimeOfDayVisibleOf,
  pinnedTaskGroupIdsOf,
  type DocumentSettings,
  type DrawnSettings,
} from '../../document-model/document-settings/document-settings'
import {
  defaultMinutesOf,
  edgeInstantOf,
  instantOnSide,
  MINUTES_PER_CALENDAR_DAY,
  instantOnSideReader,
  startSideOf,
  workingCalendarOf,
  type BaselineTask,
  type CalendarDay,
  type Color,
  type DateTimeSide,
  type ReadInstantOnSide,
  type progressMarkerOf,
  type ScheduleData,
  type Task,
  type TaskGroup,
  type WorkingCalendar,
  finishSideDayOf,
} from '../../document-model/schedule/schedule'
import { taskUidsIn, type Selection } from '../../document-model/selection/selection'
import {
  inTreeOrder,
  isDroppedByShowMode,
  isThinLineShape,
  thinEndHalfHeightOf,
  xFromDay,
  xOfInstant,
  type TaskGroupPlacement,
  type LayoutInView,
  type TaskPlacement,
} from '../schedule-layout/schedule-layout'
import { drawnSettingsOf, type ScreenRect, type ScreenRegions } from '../screen-regions/screen-regions'
import { anchorSnapsOf, commentGeometry, type AnchorSnap } from './comment-box'
import {
  dependencyShapeOf,
  drawnDependenciesOf,
  hasPlanDates,
  stackTierIndexesOf,
  lineIndexOf,
  linkEndIn,
  selectedLinksOf,
  type EndPlace,
  type LineIndex,
  type LinkEnd,
} from './dependency-route'
import { dualCursorGeometry, type DualCursorDates } from './dual-cursor'
import { highlightGeometry } from './highlight-box'
import { progressLineOf } from './progress-line'
import { baselineBarOf, dummyEndsByFromOf, taskGeometryOf, thinTierMiddle } from './task-figures'
import { parentTaskGeometryOf, type ParentTaskFamilies, type ParentTaskGeometry } from './parent-task-arrows'

export { anchorSnapsOf, commentAnchorPointOf, drawnTipLanePercentsOf, freeAnchorPointOf, leaderOf } from './comment-box'
export type { AnchorSnap, AnchorSnapPoint, AnchorTarget, AnchorTaskFigure } from './comment-box'
export { arrowHeadOf, selectedLinksOf } from './dependency-route'
export type { ParentTaskFamilies } from './parent-task-arrows'

export interface Point {
  readonly x: number
  readonly y: number
}

export type Path = readonly Point[]

export interface SpanDot {
  readonly at: Point
  readonly radius: number
}

// <generated -- do not edit by hand>
// Single source of truth:
//   docs/spec/_assets/fig-milestone-shapes.svg (figure F-044; the layer roles of LF-18, table T-221)
// Rebuild: npm run gen   ||   npm run gen:check fails on drift (tools/generate_milestone_shapes.py).
export type MilestoneLayerRole = 'body' | 'inner' | 'dot' | 'shade'
// </generated>

export type PathSegment =
  | { readonly command: 'M' | 'L'; readonly to: Point }
  | { readonly command: 'Q'; readonly control: Point; readonly to: Point }
  | {
      readonly command: 'A'
      readonly radiusX: number
      readonly radiusY: number
      readonly rotation: number
      readonly largeArc: boolean
      readonly sweep: boolean
      readonly to: Point
    }
  | { readonly command: 'Z' }

export interface MilestoneLayer {
  readonly role: MilestoneLayerRole
  readonly isEvenOddFill: boolean
  readonly segments: readonly PathSegment[]
}

export type BarGeometry =
  | {
      readonly form: 'outline'
      // Trap: a layered milestone joins its body rings by bridges walked there and back; read it with the non-zero rule.
      readonly points: Path
      readonly layers?: readonly MilestoneLayer[]
    }
  | {
      readonly form: 'line'
      readonly from: Point
      readonly to: Point
      readonly strokeWidth: number
      readonly head: Path | null
      readonly dots: readonly SpanDot[]
    }

export type ProgressSymbol = ReturnType<typeof progressMarkerOf>

export interface MarkerGeometry {
  readonly symbol: ProgressSymbol
  readonly center: Point
  readonly radius: number
  // Trap: an x on the screen, not a distance: the left end of the gap the marker keeps (moved with the figure).
  readonly standsOffX?: number
}

export interface ResumeGeometry {
  readonly arm: Path
  readonly head: Path
  readonly box: ScreenRect
  readonly dash: Path
  readonly isUndecided: boolean
}

export interface DummyGeometry {
  readonly grab: 'GA-5' | 'GA-6' | 'GA-17' | 'GA-21' | 'GA-22'
  readonly at: Point
  readonly ink: ScreenRect
  // Why: optional, not required: a hand-built geometry that only asks what a press hits need not draw one.
  readonly figure?: BarGeometry
}

export interface DeadlineGeometry {
  readonly outline: Path
  readonly haloWidth: number
}

// Spec: IMPS-2034, IMPS-2035, IMPS-2037, IMPS-2043
// Why: what pulling a label needs, none of it read off the view, so the layout stays the view's own (IMPS-2038, LC-3).
export interface LabelPull {
  readonly anchor: number
  readonly referenceStart: number
  readonly drawnEnd: number
  readonly nameFloor: number
  readonly lead: number
  readonly markerOffset: number | null
  readonly assigneeLeft: number | null
  readonly assigneeRoom: number
  readonly offset: number
  readonly mark: { readonly inset: number; readonly width: number; readonly height: number; readonly middleY: number }
}

// Spec: IMPS-2039, IMPS-2043, IMPS-2072
// Why: the pull as the drawing side resolved it against the visible range (IMPS-2052); the press reads it there too.
export interface PulledLabelDrawn {
  readonly mark: readonly Point[] | null
  readonly markBox: ScreenRect | null
  readonly isNamePulled: boolean
  readonly isAssigneePulled: boolean
  readonly isHidden: boolean
}

export interface TaskGeometry {
  readonly taskUid: number
  readonly shapeKind: TaskPlacement['shapeKind']
  readonly plan: BarGeometry | null
  readonly actual: BarGeometry | null
  readonly milestoneFigure: BarGeometry | null
  readonly isPlanOnOneDay: boolean
  readonly guides: readonly Path[]
  readonly marker: MarkerGeometry | null
  readonly resume: ResumeGeometry | null
  readonly dummies: readonly DummyGeometry[]
  readonly slopeHandles: readonly Point[]
  readonly label: ScreenRect | null
  readonly assigneeLabel: ScreenRect | null
  // Why: FR-009 / RT-4a; optional, read as true when absent: a hand-built geometry may not say.
  readonly hasPlanDates?: boolean
  // Why: FR-045 / T-304; optional, read as null when absent: a hand-built geometry may not say.
  readonly deadline?: DeadlineGeometry | null
  // Why: LF-15's band of this copy (one Task may be drawn in several); optional for hand-built geometry.
  readonly taskGroupId?: string
  // Why: IMPS-2034; what the drawing side pulls the label by, read off no view; optional, absent pulls nothing.
  readonly labelPull?: LabelPull | null
  // Why: IMPS-2072; set only by the drawing side once it pulled the label; absent, the label stands unpulled.
  readonly pulled?: PulledLabelDrawn
}

// Why: judged by the drawing frame (EL-1, EL-2, EL-20), so the click (EL-10 .. EL-12) never judges them again.
export interface FarEndGeometry {
  readonly isAcrossInTaskGroupLanes: boolean
  readonly isDownInTaskGroupPlace: boolean
  readonly taskGroupId: string
  readonly middleX: number
  readonly unplacedTaskGroupDepth: number | null
  readonly foldedRowId: string | null
}

export interface ContinuationGeometry {
  readonly dots: readonly Point[]
  readonly radius: number
  readonly farUid: number
  readonly far: FarEndGeometry
}

export type Elision = 'EL-3' | 'EL-4' | 'EL-5' | 'EL-6'

export type RoutePattern = 'RP-1' | 'RP-2' | 'RP-3' | 'RP-4' | 'RP-5' | 'RP-6' | 'RP-7' | 'RP-8'

// Spec: IMPS-2073, IMPS-2074, EL-1
// Why: the box EL-1 judges, where it stands, and what the click reads of the end; never whether it is seen.
export interface DependencyEndGeometry {
  readonly taskUid: number
  readonly standsIn: 'band' | 'document'
  readonly box: LinkEnd
  readonly place: EndPlace
  readonly taskGroupId: string
  readonly isOwnTaskGroupPinned: boolean
  readonly unplacedTaskGroupDepth: number | null
  readonly foldedRowId: string | null
}

// Spec: IMPS-2073, EL-4, EL-5
export interface DocumentLine {
  readonly pattern: RoutePattern
  readonly points: Path
  readonly wholeRouteHead: Path
  readonly predecessorOnly: { readonly line: Path; readonly dots: readonly Point[]; readonly radius: number }
  readonly successorOnly: { readonly line: Path; readonly dots: readonly Point[]; readonly radius: number; readonly head: Path }
}

// Spec: IMPS-2073, PI-6
export interface DependencyGeometry {
  readonly predecessorUid: number
  readonly successorUid: number
  readonly linkType: number
  readonly strokeWidth: number
  readonly predecessor: DependencyEndGeometry
  readonly successor: DependencyEndGeometry
  // Why: null for a band line (IMPS-2075): its route moves with the scroll, so the drawing frame routes it.
  readonly documentLine: DocumentLine | null
}

// Spec: IMPS-2077
// Why: one line as the drawing frame answers it; the drawing, the hit test, the marquee and the send all read this one.
export interface DrawnDependency {
  readonly predecessorUid: number
  readonly successorUid: number
  readonly linkType: number
  readonly pattern: RoutePattern
  readonly points: Path
  readonly elision: Elision
  readonly drawnPoints: Path
  readonly continuation: ContinuationGeometry | null
  // Why: optional, not required: a hand-built geometry that only asks what a press hits may give no ink.
  readonly strokeWidth?: number
  readonly head?: Path
  readonly wholeRouteHead?: Path
}

// Why: the look is already defaulted and clamped, so the renderer draws it as it stands.
export interface HighlightGeometry {
  readonly id: string
  readonly box: ScreenRect
  readonly cornerRadiusPx: number | null
  // Why: null when the style holds no stroke, and the box draws no outline (AT-241).
  readonly strokeWidthPx: number | null
  readonly fillColor: Color
  readonly fillOpacity: number
  readonly sideHandles: { readonly hasLeftRightPair: boolean; readonly hasTopBottomPair: boolean }
}

export interface CommentGeometry {
  readonly id: string
  readonly anchor: Point
  readonly body: ScreenRect
  readonly lines: readonly string[]
  readonly fontSize: number
  readonly strokeWidthPx: number
  readonly fillOpacity: number
  // Why: null when the box draws no frame or leader line (AT-148 left out).
  readonly strokeColor: Color | null
  readonly fillColor: Color
  readonly textColor: Color
}

export interface DualCursorGeometry {
  readonly cursorAX: number
  readonly cursorBX: number
  readonly top: number
  readonly bottom: number
}

interface BaselineOutline {
  readonly taskUid: number
  readonly bar: BarGeometry
  readonly box: ScreenRect
  readonly isPinned: boolean
}

type BandLink = Pick<DrawnDependency, 'predecessorUid' | 'successorUid' | 'elision'>

export interface TaskSpanIndex {
  readonly spans: readonly { readonly at: number; readonly top: number; readonly bottom: number }[]
  readonly tallest: number
}

// Spec: IMPS-2073, CE-1
// Trap: held while only the view place moves, so nothing here may read the view; geometryInView moves it per frame.
export interface ScheduleGeometry {
  readonly tasks: readonly TaskGeometry[]
  readonly baselineOutlines: readonly BaselineOutline[]
  readonly dependencies: readonly DependencyGeometry[]
  readonly progressLine: Path
  readonly statusLine: { readonly x: number; readonly top: number; readonly bottom: number } | null
  readonly dualCursor: DualCursorGeometry | null
  readonly highlightBoxes: readonly HighlightGeometry[]
  readonly commentBoxes: readonly CommentGeometry[]
  readonly parentTasks: ParentTaskGeometry
  readonly pinnedBand?: {
    readonly scrollTop: number
    readonly pinnedTaskUids: ReadonlySet<number>
  }
  readonly lineIndex: LineIndex
  readonly taskOrder: { readonly band: TaskSpanIndex; readonly document: TaskSpanIndex }
  readonly remade: ViewRemaking
}

// Spec: IMPS-2077, IMPS-2053
// Why: the picture of one frame: the held shapes moved to the view place, and that frame's dependency lines.
export interface DrawnGeometry extends Omit<ScheduleGeometry, 'dependencies' | 'lineIndex' | 'remade' | 'parentTasks' | 'taskOrder'> {
  readonly dependencies: readonly DrawnDependency[]
  // Why: optional, read as none when absent: a hand-built geometry draws no family.
  readonly parentTasks?: ParentTaskGeometry
  // Why: optional, read as the drawn lines when absent; SL-5 and EL-14 take every line, the undrawn ones too.
  readonly everyDependency?: readonly Pick<DependencyGeometry, 'predecessorUid' | 'successorUid'>[]
  // Why: IMPS-2038, IMPS-2072; the view edge the labels were pulled to; the document geometry is never pulled.
  readonly pulledTo?: number
  // Why: IMPS-2078; the held order with the vertical shift the view gave each part; absent, the hit test reads every Task.
  readonly taskOrder?: readonly { readonly index: TaskSpanIndex; readonly shiftY: number }[]
}

/** @purity pure */
export function point(x: number, y: number): Point {
  return { x, y }
}

export interface GeometryInputs {
  readonly settings: DrawnSettings
  readonly layout: LayoutInView
  readonly within: WorkingCalendar
  readonly taskByUid: ReadonlyMap<number, Task>
  readonly statusDate: CalendarDay | null
  readonly statusInstant?: number | null
  readonly isPlanVisible: boolean
  readonly isActualVisible: boolean
  readonly selectedTaskUids: ReadonlySet<number>
  readonly selectedLinks: ReadonlySet<string>
  // Trap: made once per call and only read after; holding it longer is a cache Chapter 5.6 must first record (R2.20).
  readonly dummyEndByFrom: ReadonlyMap<string, CalendarDay>
  readonly delayDiagnosis?: {
    readonly isShown: boolean
    readonly symbolByUid: ReadonlyMap<number, 'DG-1' | 'DG-2' | 'DG-3'>
  }
}

interface EndReading {
  readonly inputs: GeometryInputs
  readonly floor: number
  readonly placedAtByUid: ReadonlyMap<number, number>
  readonly taskGroupAtById: ReadonlyMap<string, number>
  readonly groupById: ReadonlyMap<string, TaskGroup>
  readonly groupOfTask: ReadonlyMap<number, string>
  readonly pinnedIds: ReadonlySet<string>
  readonly treePosition: ReadonlyMap<string, number>
}

// Why: the last placement of a Task wins, as the map of the planned placements always kept it.
/** @purity pure */
function placedAtByUidOf(inputs: GeometryInputs): ReadonlyMap<number, number> {
  const out = new Map<number, number>()
  inputs.layout.placements.forEach(/** @purity non-pure */ (one, at) => {
    const task = inputs.taskByUid.get(one.taskUid)
    if (task !== undefined && hasPlanDates(task)) out.set(one.taskUid, at)
  })
  return out
}

/** @purity pure */
function readingOf(schedule: ScheduleData, inputs: GeometryInputs, regions: ScreenRegions): EndReading {
  const groupOfTask = new Map<number, string>()
  for (const task of schedule.tasks ?? []) {
    if (!groupOfTask.has(task.uid)) groupOfTask.set(task.uid, task.grs.taskGroupId)
  }
  const taskGroups = schedule.taskGroups ?? []
  const groupById = new Map(taskGroups.map((group) => [group.id, group]))
  return {
    inputs,
    floor: inputs.layout.scrollAreaY ?? regions.taskGroupLanes.y,
    placedAtByUid: placedAtByUidOf(inputs),
    taskGroupAtById: new Map(inputs.layout.taskGroups.map((taskGroup, at) => [taskGroup.taskGroupId, at])),
    groupById,
    groupOfTask,
    pinnedIds: new Set(pinnedTaskGroupIdsOf(inputs.settings)),
    treePosition: new Map(inTreeOrder(taskGroups, groupById).map((group, at) => [group.id, at])),
  }
}

/** @purity pure */
function taskGroupPlacementOf(reading: EndReading, id: string): TaskGroupPlacement | undefined {
  const at = reading.taskGroupAtById.get(id)
  return at === undefined ? undefined : reading.inputs.layout.taskGroups[at]
}

interface EndFacts {
  readonly taskGroupId: string
  readonly unplacedTaskGroupDepth: number | null
  readonly foldedRowId: string | null
}

// Spec: IMPS-2074, EL-2, EL-20
// Why: an end on a scrolling task group or under one is in the document; an end in the band or on its floor is not.
/** @purity pure */
function endOf(reading: EndReading, taskUid: number, place: EndPlace, facts: EndFacts): DependencyEndGeometry {
  const { layout, settings } = reading.inputs
  const groups = layout.taskGroups
  const isBand = place.kind === 'placed'
    ? taskGroupPlacementOf(reading, layout.placements[place.placementAt]!.taskGroupId)?.isPinned === true
    : place.underTaskGroupAt === null || groups[place.underTaskGroupAt]?.isPinned === true
  return {
    taskUid,
    standsIn: isBand ? 'band' : 'document',
    box: linkEndIn(layout, settings, taskUid, place, reading.floor),
    place,
    taskGroupId: facts.taskGroupId,
    isOwnTaskGroupPinned: taskGroupPlacementOf(reading, facts.taskGroupId)?.isPinned === true,
    unplacedTaskGroupDepth: facts.unplacedTaskGroupDepth,
    foldedRowId: facts.foldedRowId,
  }
}

// Spec: EL-2, EL-20
// Why: the last scrolling task group the rule counts, or none: then the end stands on the floor of the band.
/** @purity pure */
function scrollingFloorOf(reading: EndReading, counts: (taskGroup: TaskGroupPlacement, at: number) => boolean): number | null {
  let floor: number | null = null
  reading.inputs.layout.taskGroups.forEach(/** @purity non-pure */ (one, at) => {
    if (one.isPinned !== true && counts(one, at)) floor = at
  })
  return floor
}

// Spec: EL-2
/** @purity pure */
function standingUnderOf(taskGroup: TaskGroupPlacement, reading: EndReading): number | null {
  const stop = reading.taskGroupAtById.get(taskGroup.taskGroupId) ?? -1
  if (taskGroup.isPinned !== true) return stop
  return scrollingFloorOf(reading, (_one, at) => stop < 0 || at < stop)
}

// Spec: EL-20, LC-9
/** @purity pure */
function unhiddenUnderOf(own: TaskGroup, reading: EndReading): number | null {
  const position = reading.treePosition
  const ownAt = position.get(own.id) ?? Number.POSITIVE_INFINITY
  return scrollingFloorOf(reading, (one) => (position.get(one.taskGroupId) ?? ownAt) < ownAt)
}

interface Climb {
  readonly taskGroup: TaskGroupPlacement | null
  readonly step: number
  readonly isFolded: boolean
}

// Spec: EL-2, EL-20, HF-7
/** @purity pure */
function climbOf(own: TaskGroup, reading: EndReading): Climb | null {
  const { settings } = reading.inputs
  const isFolded = isDroppedByShowMode(own, reading.groupById, reading.pinnedIds)
  let group: TaskGroup = own
  for (let step = 0; step < settings.maxGroupDepth; step += 1) {
    const parent: TaskGroup | undefined =
      group.parentTaskGroupId === undefined ? undefined : reading.groupById.get(group.parentTaskGroupId)
    if (parent === undefined) return { taskGroup: null, step, isFolded }
    const taskGroup = taskGroupPlacementOf(reading, parent.id)
    if (taskGroup !== undefined) return { taskGroup, step, isFolded }
    group = parent
  }
  return null
}

// Spec: EL-2, EL-20, IMPS-2360
// Why: an end that is not drawn stands where its bar's ends or its diamond would with the time of day hidden.
/** @purity pure */
function planEndsOf(task: Task, inputs: GeometryInputs): { readonly startInstant: number; readonly finishInstant: number } | null {
  /** @purity pure */
  const onSide: ReadInstantOnSide = (text, side) => instantOnSide(inputs.within, text, side)
  const defaults = defaultMinutesOf(inputs.within)
  const startInstant = edgeInstantOf(task.start, startSideOf(task), onSide, false, defaults)
  const finishInstant = edgeInstantOf(task.finish, 'finish', onSide, false, defaults)
  return startInstant === null || finishInstant === null ? null : { startInstant, finishInstant }
}

// Spec: EL-2, EL-10, EL-20, RT-4a, LC-1
// Why: a pin the band cannot hold and a task group past the stack safety cap are no group LOD row; RT-4a keeps them.
// Why: a fold or a hide on the way up makes the end an EL-20 end, a pinned task group too; it stands like an EL-2 end.
/** @purity pure */
function lodEndOf(task: Task, reading: EndReading): DependencyEndGeometry | null {
  const { layout } = reading.inputs
  const days = planEndsOf(task, reading.inputs)
  const taskGroupId = reading.groupOfTask.get(task.uid)
  const own = taskGroupId === undefined ? undefined : reading.groupById.get(taskGroupId)
  if (days === null || own === undefined || layout.stackSafetyCapReached !== null) return null
  const placedTaskGroup = taskGroupPlacementOf(reading, own.id)
  if (placedTaskGroup !== undefined) return filteredEndOf(task, own, placedTaskGroup, reading)
  const climb = climbOf(own, reading)
  if (climb === null) return null
  if (climb.taskGroup === null) return unparentedEndOf(task, own, climb, reading)
  if (!climb.isFolded && reading.pinnedIds.has(own.id)) return null
  const place: EndPlace = { kind: 'standing', ...days, underTaskGroupAt: standingUnderOf(climb.taskGroup, reading) }
  // Why: the own task group lies step + 1 levels below the drawn ancestor it stands under.
  const depth = climb.taskGroup.depth + climb.step + 1
  return endOf(reading, task.uid, place, { taskGroupId: own.id, unplacedTaskGroupDepth: depth, foldedRowId: climb.isFolded ? own.id : null })
}

// Spec: EL-20, TV-3, LC-9
// Why: with no drawn ancestor, a folded end or a filtered end stands at the last drawn task group before its own.
/** @purity pure */
function unparentedEndOf(task: Task, own: TaskGroup, climb: Climb, reading: EndReading): DependencyEndGeometry | null {
  const shown = reading.inputs.layout.shownTaskUids
  const isFiltered = shown !== undefined && shown !== null && !shown.has(task.uid)
  const days = planEndsOf(task, reading.inputs)
  // Why: the root holds no show mode, so a head Collapse Below leaves top-level hiddenUntilZoomIn ends, folded ones here.
  if (!(climb.isFolded || isFiltered) || days === null) return null
  const place: EndPlace = { kind: 'standing', ...days, underTaskGroupAt: unhiddenUnderOf(own, reading) }
  const facts = { taskGroupId: own.id, unplacedTaskGroupDepth: climb.isFolded ? climb.step + 1 : null, foldedRowId: climb.isFolded ? own.id : null }
  return endOf(reading, task.uid, place, facts)
}

// Spec: EL-20, TV-3
/** @purity pure */
function filteredEndOf(task: Task, own: TaskGroup, taskGroup: TaskGroupPlacement, reading: EndReading): DependencyEndGeometry | null {
  const shown = reading.inputs.layout.shownTaskUids
  const days = planEndsOf(task, reading.inputs)
  if (shown === undefined || shown === null || shown.has(task.uid) || days === null) return null
  const place: EndPlace = { kind: 'standing', ...days, underTaskGroupAt: standingUnderOf(taskGroup, reading) }
  return endOf(reading, task.uid, place, { taskGroupId: own.id, unplacedTaskGroupDepth: null, foldedRowId: null })
}

/** @purity pure */
function sightedEndOf(uid: number, reading: EndReading): DependencyEndGeometry | null {
  const placementAt = reading.placedAtByUid.get(uid)
  if (placementAt !== undefined) {
    const taskGroupId = reading.inputs.layout.placements[placementAt]!.taskGroupId
    return endOf(reading, uid, { kind: 'placed', placementAt }, { taskGroupId, unplacedTaskGroupDepth: null, foldedRowId: null })
  }
  const task = reading.inputs.taskByUid.get(uid)
  return task === undefined ? null : lodEndOf(task, reading)
}

// Spec: RT-4a, FR-009, T-303, EL-15, IMPS-385, NG-3, IMPS-1662, IMPS-2073, IMPS-2074, LC-10
/** @purity pure */
function dependenciesOf(schedule: ScheduleData, inputs: GeometryInputs, regions: ScreenRegions): DependencyGeometry[] {
  if (!isCanvasElementVisible(inputs.settings, 'isDependencyLineVisible') || !isCanvasElementVisible(inputs.settings, 'isPlanBarVisible')) return []
  const reading = readingOf(schedule, inputs, regions)
  const stackTiers = [{ index: stackTierIndexesOf(inputs.layout, inputs.settings).scrolling, shiftY: 0 }]
  const out: DependencyGeometry[] = []
  for (const successor of schedule.tasks ?? []) {
    const links = successor.predecessorLinks ?? []
    if (links.length === 0) continue
    const to = sightedEndOf(successor.uid, reading)
    if (to === null) continue
    for (const link of links) {
      const from = sightedEndOf(link.predecessorUid, reading)
      if (from === null) continue
      out.push(dependencyShapeOf(inputs, from, to, link.type, stackTiers))
    }
  }
  return out
}

// Spec: BL-2, XS-5, XS-6
/** @purity pure */
function planExtentOf(placed: TaskPlacement, settings: DrawnSettings): { readonly top: number; readonly height: number } {
  if (!isThinLineShape(placed.shapeKind)) return { top: placed.y, height: placed.planHeight }
  const half = thinEndHalfHeightOf(placed.shapeKind, settings)
  return { top: thinTierMiddle(placed, settings, false) - half, height: half * 2 }
}

// Spec: BL-2
/** @purity pure */
function baselineEdgeXOf(text: string | null, reading: DateTimeSide,
                         inputs: GeometryInputs, onSide: ReadInstantOnSide): number | null {
  const edge = edgeInstantOf(text, reading, onSide, isTimeOfDayVisibleOf(inputs.settings), defaultMinutesOf(inputs.within))
  return edge === null ? null : xOfInstant(inputs.layout, edge)
}

// Spec: BL-1, BL-2
/** @purity pure */
function baselineOutlineOf(baseline: BaselineTask, placed: TaskPlacement, isPinned: boolean,
                           inputs: GeometryInputs, onSide: ReadInstantOnSide): BaselineOutline | null {
  const reading = startSideOf({ milestone: baseline.milestone === true })
  const x = baselineEdgeXOf(baseline.start, reading, inputs, onSide)
  const right = baselineEdgeXOf(baseline.finish, 'finish', inputs, onSide)
  if (x === null || right === null) return null
  const { top, height } = planExtentOf(placed, inputs.settings)
  const taskUid = baseline.uid
  const isPointInTime = baseline.milestone === true
  const width = Math.max(right - x, inputs.settings.minShapeWidthPx)
  const bar = baselineBarOf(placed, x, x + width, top, height, isPointInTime, inputs.settings)
  const box = isPointInTime ? { x: x - height / 2, y: top, width: height, height } : { x, y: top, width, height }
  return { taskUid, bar, box, isPinned }
}

// Spec: FR-015, BL-1, BL-4, IMPS-1447, IMPS-1448, IMPS-1449
// Trap: never gate on isPlanBarVisible as dependenciesOf does: the overlay is drawn with the plan hidden.
/** @purity pure */
function baselineOutlinesOf(schedule: ScheduleData, inputs: GeometryInputs): BaselineOutline[] {
  const baselineTasks = schedule.baselineTasks ?? []
  if (!isCanvasElementVisible(inputs.settings, 'isBaselineOutlineVisible') || baselineTasks.length === 0) return []
  const placedByUid = new Map<number, TaskPlacement>()
  for (const placed of inputs.layout.placements) {
    if (!placedByUid.has(placed.taskUid)) placedByUid.set(placed.taskUid, placed)
  }
  const pinnedIds = new Set<string>()
  for (const taskGroup of inputs.layout.taskGroups) {
    if (taskGroup.isPinned === true) pinnedIds.add(taskGroup.taskGroupId)
  }
  const onSide = instantOnSideReader(inputs.within)
  const out: BaselineOutline[] = []
  for (const baseline of baselineTasks) {
    const placed = placedByUid.get(baseline.uid)
    if (placed === undefined) continue
    const outline = baselineOutlineOf(baseline, placed, pinnedIds.has(placed.taskGroupId), inputs, onSide)
    if (outline !== null) out.push(outline)
  }
  return out
}

// Spec: IMPS-521, IMPS-522
// Why: hidden, 00:00 is the left line of its day and any later time the right line, whatever the default times are.
/** @purity pure */
export function statusLineInstantOf(instant: number, isTimeOfDayVisible: boolean): number {
  return isTimeOfDayVisible ? instant : Math.ceil(instant / MINUTES_PER_CALENDAR_DAY) * MINUTES_PER_CALENDAR_DAY
}

// Spec: FR-046, FR-014, CU-1, FR-158, IMPS-514, IMPS-521, IMPS-522, IMPS-1444
/** @purity pure */
export function statusLineXOf(inputs: GeometryInputs, statusDate: CalendarDay): number {
  const instant = inputs.statusInstant ?? null
  if (instant === null) return xFromDay(inputs.layout, statusDate)
  return xOfInstant(inputs.layout, statusLineInstantOf(instant, isTimeOfDayVisibleOf(inputs.settings)))
}

// Spec: IMPS-526
/** @purity pure */
function statusLineOf(inputs: GeometryInputs, regions: ScreenRegions): ScheduleGeometry['statusLine'] {
  if (inputs.statusDate === null) return null
  const area = regions.taskGroupLanes
  return { x: statusLineXOf(inputs, inputs.statusDate), top: area.y, bottom: area.y + area.height }
}

type GeometryFacts = Omit<GeometryInputs, 'layout'>

// Spec: IMPS-2053, IMPS-2077
// Why: what a frame needs to remake the few things that join the band and the scroll; held with the shapes, never apart.
export interface ViewRemaking {
  readonly schedule: ScheduleData
  readonly storedSettings: DocumentSettings
  readonly inputs: GeometryInputs
  readonly dualCursor: DualCursorDates | null
  readonly parentTaskFamilies: ParentTaskFamilies | null
}

// Spec: CP-6, LC-10, LC-11, RV-5, SWS-4, IMPS-2051, IMPS-2073, CE-1, CA-4
// Trap: lay it from the document layout (DocumentLayout.laidOut) to hold it across a scroll; it reads no view place.
/** @purity pure */
export function scheduleGeometryOf(
  schedule: ScheduleData,
  storedSettings: DocumentSettings,
  layout: LayoutInView,
  regions: ScreenRegions,
  selection: Selection,
  dualCursor: DualCursorDates | null,
  delayDiagnosis?: GeometryInputs['delayDiagnosis'],
  parentTaskFamilies: ParentTaskFamilies | null = null,
): ScheduleGeometry {
  const settings = drawnSettingsOf(storedSettings)
  const within = workingCalendarOf(schedule)
  const facts: Omit<GeometryFacts, 'dummyEndByFrom'> = {
    settings,
    within,
    taskByUid: new Map((schedule.tasks ?? []).map((one) => [one.uid, one])),
    statusDate: finishSideDayOf(schedule.project?.statusDate, within),
    statusInstant: instantOnSide(within, schedule.project?.statusDate, 'finish'),
    isPlanVisible: isCanvasElementVisible(settings, 'isPlanBarVisible'),
    isActualVisible: isCanvasElementVisible(settings, 'isActualBarVisible'),
    selectedTaskUids: new Set(taskUidsIn(selection)),
    selectedLinks: selectedLinksOf(schedule, selection),
    ...(delayDiagnosis === undefined ? {} : { delayDiagnosis }),
  }
  const inputs: GeometryInputs = { ...facts, layout, dummyEndByFrom: dummyEndsByFromOf({ ...facts, layout }) }

  const tasks: TaskGeometry[] = []
  for (const placed of layout.placements) {
    const task = inputs.taskByUid.get(placed.taskUid)
    if (task !== undefined) {
      tasks.push({ ...taskGeometryOf(inputs, task, placed), hasPlanDates: hasPlanDates(task), taskGroupId: placed.taskGroupId })
    }
  }
  const highlights = highlightGeometry(schedule, layout)
  const dependencies = dependenciesOf(schedule, inputs, regions)
  return {
    tasks,
    baselineOutlines: baselineOutlinesOf(schedule, inputs),
    dependencies,
    progressLine: progressLineOf(inputs),
    statusLine: statusLineOf(inputs, regions),
    dualCursor: dualCursorGeometry(dualCursor, layout, regions),
    highlightBoxes: highlights,
    commentBoxes: commentGeometry(schedule, settings, layout, snapsForTips(schedule, tasks, highlights)),
    parentTasks: parentTaskGeometryOf(inputs, parentTaskFamilies),
    ...pinnedBandOf(layout, regions),
    lineIndex: lineIndexOf(dependencies, stackTierIndexesOf(layout, settings)),
    taskOrder: taskOrderOf(tasks, layout),
    remade: { schedule, storedSettings, inputs, dualCursor, parentTaskFamilies },
  }
}

// Why: the y of every point bandOfBar boxes (ItemHitArea), so the span holds the band the grab margins stand on.
/** @purity pure */
function barYsOf(bar: BarGeometry | null): readonly number[] {
  if (bar === null) return []
  if (bar.form === 'outline') return bar.points.map((one) => one.y)
  const half = bar.strokeWidth / 2
  return [bar.from.y - half, bar.to.y + half, ...(bar.head ?? []).map((one) => one.y),
    ...bar.dots.flatMap((dot) => [dot.at.y - dot.radius, dot.at.y + dot.radius])]
}

// Spec: IMPS-2078, FR-104
// Why: the shapes T-266's grab margins stand on (plan, actual, dummy, marker, resume mark) and the slope handles on them.
/** @purity pure */
function taskSpanOf(task: TaskGeometry, at: number): TaskSpanIndex['spans'][number] | null {
  const marker = task.marker
  const ink = task.dummies[0]?.ink ?? null
  const resume = task.resume?.box ?? null
  const ys = [
    ...barYsOf(task.plan), ...barYsOf(task.actual), ...task.slopeHandles.map((one) => one.y),
    ...(marker === null ? [] : [marker.center.y - marker.radius, marker.center.y + marker.radius]),
    ...(ink === null ? [] : [ink.y, ink.y + ink.height]), ...(resume === null ? [] : [resume.y, resume.y + resume.height]),
  ]
  return ys.length === 0 ? null : { at, top: Math.min(...ys), bottom: Math.max(...ys) }
}

/** @purity pure */
function taskOrderOf(tasks: readonly TaskGeometry[], layout: LayoutInView): ScheduleGeometry['taskOrder'] {
  const pinnedIds = pinnedTaskGroupIdsIn(layout)
  const band: TaskSpanIndex['spans'][number][] = []
  const scrolling: TaskSpanIndex['spans'][number][] = []
  tasks.forEach(/** @purity non-pure */ (task, at) => {
    const span = taskSpanOf(task, at) ?? { at, top: Infinity, bottom: -Infinity }
    ;(task.taskGroupId !== undefined && pinnedIds.has(task.taskGroupId) ? band : scrolling).push(span)
  })
  return { band: spanIndexOf(band), document: spanIndexOf(scrolling) }
}

/** @purity pure */
function spanIndexOf(unsorted: readonly TaskSpanIndex['spans'][number][]): TaskSpanIndex {
  const spans = [...unsorted].sort((one, other) => one.top - other.top || one.at - other.at)
  return { spans, tallest: spans.reduce((most, one) => Math.max(most, one.bottom - one.top), 0) }
}

/** @purity pure */
function pinnedTaskGroupIdsIn(layout: LayoutInView): ReadonlySet<string> {
  return new Set(layout.taskGroups.filter((one) => one.isPinned === true).map((one) => one.taskGroupId))
}

// Spec: IMPS-2053
// Trap: every field that holds a point on the screen moves; a size does not. A new point field on a figure goes here too.
/** @purity pure */
function movedPoint(one: Point, x: number, y: number): Point {
  return point(one.x + x, one.y + y)
}

/** @purity pure */
function movedPathBy(path: Path, x: number, y: number): Path {
  return path.map((one) => movedPoint(one, x, y))
}

/** @purity pure */
function movedRect<R extends ScreenRect | null>(rect: R, x: number, y: number): R {
  return (rect === null ? null : { ...rect, x: rect.x + x, y: rect.y + y }) as R
}

/** @purity pure */
function movedSegment(segment: PathSegment, x: number, y: number): PathSegment {
  if (segment.command === 'Z') return segment
  if (segment.command === 'Q') return { ...segment, control: movedPoint(segment.control, x, y), to: movedPoint(segment.to, x, y) }
  return { ...segment, to: movedPoint(segment.to, x, y) }
}

/** @purity pure */
function movedBar<B extends BarGeometry | null>(bar: B, x: number, y: number): B {
  if (bar === null) return bar
  if (bar.form === 'line') {
    const head = bar.head === null ? null : movedPathBy(bar.head, x, y)
    const dots = bar.dots.map((dot) => ({ ...dot, at: movedPoint(dot.at, x, y) }))
    return { ...bar, from: movedPoint(bar.from, x, y), to: movedPoint(bar.to, x, y), head, dots }
  }
  const layers = bar.layers?.map((layer) => ({ ...layer, segments: layer.segments.map((one) => movedSegment(one, x, y)) }))
  return { ...bar, points: movedPathBy(bar.points, x, y), ...(layers === undefined ? {} : { layers }) }
}

// Spec: IMPS-2053, IMPS-2074
/** @purity pure */
function movedTaskGeometry(task: TaskGeometry, x: number, y: number): TaskGeometry {
  const { marker, resume, deadline } = task
  return {
    ...task,
    plan: movedBar(task.plan, x, y),
    actual: movedBar(task.actual, x, y),
    milestoneFigure: movedBar(task.milestoneFigure, x, y),
    guides: task.guides.map((one) => movedPathBy(one, x, y)),
    marker: marker === null ? null : {
      ...marker, center: movedPoint(marker.center, x, y), ...(marker.standsOffX === undefined ? {} : { standsOffX: marker.standsOffX + x }),
    },
    resume: resume === null ? null : {
      ...resume, arm: movedPathBy(resume.arm, x, y), head: movedPathBy(resume.head, x, y), box: movedRect(resume.box, x, y), dash: movedPathBy(resume.dash, x, y),
    },
    dummies: task.dummies.map((dummy) => ({
      ...dummy, at: movedPoint(dummy.at, x, y), ink: movedRect(dummy.ink, x, y), ...(dummy.figure === undefined ? {} : { figure: movedBar(dummy.figure, x, y) }),
    })),
    slopeHandles: movedPathBy(task.slopeHandles, x, y),
    label: movedRect(task.label, x, y),
    assigneeLabel: movedRect(task.assigneeLabel, x, y),
    ...(task.labelPull === undefined ? {} : { labelPull: movedLabelPull(task.labelPull, x, y) }),
    ...(deadline === undefined || deadline === null ? {} : { deadline: { ...deadline, outline: movedPathBy(deadline.outline, x, y) } }),
  }
}

// Spec: IMPS-2034, IMPS-2038, IMPS-2053
/** @purity pure */
function movedLabelPull(pull: LabelPull | null, x: number, y: number): LabelPull | null {
  if (pull === null) return null
  return {
    ...pull,
    anchor: pull.anchor + x,
    referenceStart: pull.referenceStart + x,
    drawnEnd: pull.drawnEnd + x,
    nameFloor: pull.nameFloor + x,
    assigneeLeft: pull.assigneeLeft === null ? null : pull.assigneeLeft + x,
    mark: { ...pull.mark, middleY: pull.mark.middleY + y },
  }
}

// Spec: IMPS-2053, BL-1
/** @purity pure */
function movedBaselineOutline(outline: BaselineOutline, x: number, y: number): BaselineOutline {
  return { ...outline, bar: movedBar(outline.bar, x, y), box: movedRect(outline.box, x, y) }
}

interface ViewShift {
  readonly x: number
  readonly y: number
}

// Spec: IMPS-2051, IMPS-2053
// Why: read off the two layouts, which list the same placements and task groups in the same order.
/** @purity pure */
function viewShiftOf(laid: LayoutInView, layout: LayoutInView): ViewShift {
  const laidTask = laid.placements[0]
  const viewTask = layout.placements[0]
  const scrollingAt = laid.taskGroups.findIndex((one) => one.isPinned !== true)
  const laidGroup = laid.taskGroups[scrollingAt]
  const viewGroup = layout.taskGroups[scrollingAt]
  return {
    x: laidTask === undefined || viewTask === undefined ? 0 : viewTask.x - laidTask.x,
    y: laidGroup === undefined || viewGroup === undefined ? 0 : viewGroup.y - laidGroup.y,
  }
}

// Spec: IMPS-2053, IMPS-2074, PL-1
// Why: each vertex of the progress line stands on one task group's lane, so it moves as that task group moves.
/** @purity pure */
function progressLineInView(line: Path, layout: LayoutInView, shift: ViewShift): Path {
  const groups = layout.taskGroups
  const first = groups[0]
  const last = groups[groups.length - 1]
  if (line.length === 0 || first === undefined || last === undefined) return line
  const isBand = [first.isPinned === true, ...groups.flatMap((one) => one.stackTops.map(() => one.isPinned === true)), last.isPinned === true]
  return line.map((vertex, at) => point(vertex.x + shift.x, vertex.y + (isBand[at] === true ? 0 : shift.y)))
}

// Spec: IMPS-2051, IMPS-2053, IMPS-2073, IMPS-2074, IMPS-2075, IMPS-2076, IMPS-2077, CE-1
// Why: the held shapes move by the view place; what joins the band and the scroll is remade; the lines are judged here.
/** @purity pure */
export function geometryInView(
  geometry: ScheduleGeometry,
  layout: LayoutInView,
  regions: ScreenRegions,
  landedLink: { readonly predecessorUid: number; readonly successorUid: number } | null,
  isEveryLine = false,
): DrawnGeometry {
  const { remade, lineIndex } = geometry
  const laid = remade.inputs.layout
  const shift = viewShiftOf(laid, layout)
  const isHeld = layout === laid
  const inputs: GeometryInputs = isHeld ? remade.inputs : { ...remade.inputs, layout }
  const pinnedIds = pinnedTaskGroupIdsIn(layout)
  const tasks = isHeld ? geometry.tasks : geometry.tasks.map((task) =>
    movedTaskGeometry(task, shift.x, task.taskGroupId !== undefined && pinnedIds.has(task.taskGroupId) ? 0 : shift.y))
  const highlights = isHeld ? geometry.highlightBoxes : highlightGeometry(remade.schedule, layout)
  const frame = {
    inputs, layout, area: regions.taskGroupLanes, floor: layout.scrollAreaY ?? regions.taskGroupLanes.y, shiftX: shift.x, shiftY: shift.y,
    stackTiers: [{ index: lineIndex.bandStackTiers, shiftY: 0 }, { index: lineIndex.scrollingStackTiers, shiftY: shift.y }],
  }
  return {
    tasks,
    baselineOutlines: isHeld ? geometry.baselineOutlines : geometry.baselineOutlines.map((one) => movedBaselineOutline(one, shift.x, one.isPinned ? 0 : shift.y)),
    dependencies: drawnDependenciesOf(geometry.dependencies, lineIndex, frame, landedLink, isEveryLine),
    everyDependency: geometry.dependencies,
    progressLine: isHeld ? geometry.progressLine : progressLineInView(geometry.progressLine, layout, shift),
    statusLine: isHeld ? geometry.statusLine : statusLineOf(inputs, regions),
    dualCursor: isHeld ? geometry.dualCursor : dualCursorGeometry(remade.dualCursor, layout, regions),
    highlightBoxes: highlights,
    commentBoxes: isHeld ? geometry.commentBoxes
      : commentGeometry(remade.schedule, inputs.settings, layout, snapsForTips(remade.schedule, tasks, highlights)),
    parentTasks: isHeld ? geometry.parentTasks : parentTaskGeometryOf(inputs, remade.parentTaskFamilies),
    ...(geometry.pinnedBand === undefined ? {} : { pinnedBand: geometry.pinnedBand }),
    taskOrder: [{ index: geometry.taskOrder.band, shiftY: 0 }, { index: geometry.taskOrder.document, shiftY: shift.y }],
  }
}

// Spec: CP-6, LC-10, LC-11, RV-5, SWS-4
// Why: one picture laid and judged at once (a tentative line, a test); every line is judged, none is held. The export is a frame.
/** @purity pure */
export function geometryFromLayout(...laidFrom: Parameters<typeof scheduleGeometryOf>): DrawnGeometry {
  const [, , layout, regions] = laidFrom
  return geometryInView(scheduleGeometryOf(...laidFrom), layout, regions, null, true)
}

// Why: LF-15's eight points are listed only while some tip is snapped; otherwise nothing is paid per frame.
/** @purity pure */
function snapsForTips(
  schedule: ScheduleData,
  tasks: readonly TaskGeometry[],
  highlights: readonly HighlightGeometry[],
): readonly AnchorSnap[] {
  const isAnySnapped = (schedule.commentBoxes ?? []).some((box) => box.leaderTarget.type !== 'freePoint')
  return isAnySnapped ? anchorSnapsOf(tasks, highlights) : []
}

// Spec: IMPS-785
/** @purity pure */
function pinnedBandOf(layout: LayoutInView, regions: ScreenRegions): Pick<ScheduleGeometry, 'pinnedBand'> {
  const pinnedIds = new Set(layout.taskGroups.filter((taskGroup) => taskGroup.isPinned === true).map((taskGroup) => taskGroup.taskGroupId))
  if (pinnedIds.size === 0) return {}
  const pinnedTaskUids = new Set(
    layout.placements.filter((one) => pinnedIds.has(one.taskGroupId)).map((one) => one.taskUid),
  )
  return { pinnedBand: { scrollTop: layout.scrollAreaY ?? regions.taskGroupLanes.y, pinnedTaskUids } }
}

// Spec: FR-098, T-303, EL-4, EL-5, EL-19, PI-6, RT-6, IMPS-786, IMPS-787
/** @purity pure */
export function isLinkInBand(
  band: Pick<NonNullable<ScheduleGeometry['pinnedBand']>, 'pinnedTaskUids'> | null | undefined,
  link: BandLink,
  isWholeRoute: boolean,
): boolean {
  if (band === null || band === undefined) return false
  const pinnedTaskUids = band.pinnedTaskUids
  const elision = isWholeRoute ? 'EL-3' : link.elision
  if (elision === 'EL-4') return pinnedTaskUids.has(link.predecessorUid)
  if (elision === 'EL-5') return pinnedTaskUids.has(link.successorUid)
  return pinnedTaskUids.has(link.predecessorUid) && pinnedTaskUids.has(link.successorUid)
}
