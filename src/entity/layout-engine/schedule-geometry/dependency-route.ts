// File: ScheduleGeometry: the dependency lines: their routes and arrow heads (FR-009).
// @unit      UF-145  (docs/spec/05-07-design.md, table T-075)
// @component ScheduleGeometry, layer layoutEngine (table T-062)
// @purity    pure

import type { DrawnSettings } from '../../document-model/document-settings/document-settings'
import type { ScheduleData, Task } from '../../document-model/schedule/schedule'
import type { Selection } from '../../document-model/selection/selection'
import { isThinLineShape, unnamedOutlineWidthOf, type ScheduleLayout, type TaskPlacement } from '../schedule-layout/schedule-layout'
import { displayRatioOf } from '../screen-regions/screen-regions'
import {
  point,
  type ContinuationGeometry,
  type DependencyGeometry,
  type Elision,
  type FarEndGeometry,
  type GeometryInputs,
  type Path,
  type Point,
} from './schedule-geometry'
import { thinTierMiddle } from './task-figures'

export interface LinkEnd {
  readonly taskUid: number
  readonly x: number
  readonly width: number
  readonly top: number
  readonly bottom: number
  readonly middle: number
  readonly drawnBottom: number
}

export interface SightedEnd {
  readonly end: LinkEnd
  readonly far: FarEndGeometry
}

const CONTINUATION_DOT_COUNT = 3

/** @purity pure */
function exitsRight(linkType: number): boolean {
  return linkType === 1 || linkType === 0
}

/** @purity pure */
function sameSide(linkType: number): boolean {
  return linkType === 0 || linkType === 3
}

// Spec: VG-5
// Trap: shape-cross-sections.ts lays the tier by the same overhang (drawnEdgeOverhangOf); change both together.
/** @purity pure */
function drawnOverhangOf(placed: TaskPlacement, settings: DrawnSettings): number {
  const isLine = placed.shapeKind === 'arrow' || placed.shapeKind === 'dumbbell'
  return isLine ? 0 : (placed.outlineWidth ?? unnamedOutlineWidthOf(settings)) / 2
}

// Spec: FR-009, EL-1, IMPS-372, IMPS-373
/** @purity pure */
export function placedEndOf(placed: TaskPlacement, settings: DrawnSettings): LinkEnd {
  const thin = isThinLineShape(placed.shapeKind)
  const band = thin ? placed.height : placed.planHeight
  return {
    taskUid: placed.taskUid,
    x: placed.x,
    width: placed.width,
    top: placed.y,
    bottom: placed.y + band,
    middle: thin ? thinTierMiddle(placed, settings, false) : placed.y + placed.planHeight / 2,
    drawnBottom: placed.y + band + drawnOverhangOf(placed, settings),
  }
}

// Spec: EL-2
/** @purity pure */
export function standingEndOf(taskUid: number, x: number, width: number, y: number): LinkEnd {
  return { taskUid, x, width, top: y, bottom: y, middle: y, drawnBottom: y }
}

interface Anchored {
  readonly edge: number
  readonly middle: number
  readonly top: number
  readonly bottom: number
  readonly drawnBottom: number
}

interface LaneSpan {
  readonly top: number
  readonly bottom: number
}

// Spec: LF-5, LF-2
// Why: its Tasks' own edges, as LF-5 reads an adjacent successor's; an empty lane is a rectangle laid on its top.
/** @purity pure */
export function laneSpansOf(layout: ScheduleLayout, settings: DrawnSettings): readonly LaneSpan[] {
  const byLane = new Map<string, LaneSpan>()
  for (const placed of layout.placements) {
    const key = `${placed.taskGroupId}#${placed.stack}`
    const end = placedEndOf(placed, settings)
    const held = byLane.get(key) ?? end
    byLane.set(key, { top: Math.min(held.top, end.top), bottom: Math.max(held.bottom, end.bottom) })
  }
  const spans: LaneSpan[] = []
  for (const taskGroup of layout.taskGroups) {
    taskGroup.stackTops.forEach(/** @purity non-pure */ (laneTop, lane) => {
      const top = laneTop + settings.planStroke / 2
      spans.push(byLane.get(`${taskGroup.taskGroupId}#${lane}`) ?? { top, bottom: top + layout.rectangleHeight })
    })
  }
  return spans.sort((one, other) => one.top - other.top)
}

const SAME_HEIGHT_PX = 0.5

// Spec: LF-5, VG-2, VG-5, IMPS-1335
/** @purity pure */
function corridorY(from: Anchored, to: Anchored, course: 'sameLane' | 'down' | 'up', settings: DrawnSettings,
                   lanes: readonly LaneSpan[]): number {
  const gap = settings.stackGap + settings.dependencyWidth + settings.stackGap
  if (course === 'sameLane') return from.drawnBottom + gap / 2
  if (course === 'down') {
    const below = lanes.filter((lane) =>
      lane.top >= from.bottom - SAME_HEIGHT_PX && lane.top <= to.top + SAME_HEIGHT_PX)
    return (from.bottom + (below.length <= 1 ? to.top : below[0]!.top)) / 2
  }
  const above = lanes.filter((lane) =>
    lane.bottom <= from.top + SAME_HEIGHT_PX && lane.bottom >= to.bottom - SAME_HEIGHT_PX)
  return (from.top + (above.length <= 1 ? to.bottom : above[above.length - 1]!.bottom)) / 2
}

// Why: argued, NOT measured (JDG-138): an x of 1e9 px, a thousand years of days at the widest S-1 x S-236 x S-98,
// has an ulp near 1.2e-7 px, so a few rounded terms stay under this, and no screen resolves a millionth of a pixel.
const DRAWN_PX_ROUNDING = 1e-6

// Spec: T-222
// Trap: the spec's at-least is exact; this absorbs rounding only. A gap is a difference of two absolute edges, so once
// S-236 makes a day non-dyadic an equal run falls short by an ulp and RP-1 turned into RP-4 (DFC-616).
/** @purity pure */
export function isAtLeastDrawnPx(value: number, bound: number): boolean {
  return value >= bound - DRAWN_PX_ROUNDING
}

type Route = { readonly pattern: DependencyGeometry['pattern']; readonly points: Path }

// Spec: RP-2, RP-3, RP-4, RP-5
/** @purity pure */
function opposedPatternOf(isSameLane: boolean, isBelow: boolean, isX2ReachingX1: boolean): DependencyGeometry['pattern'] {
  if (isSameLane) return 'RP-4'
  if (isX2ReachingX1) return isBelow ? 'RP-2' : 'RP-3'
  return isBelow ? 'RP-4' : 'RP-5'
}

// Spec: IMPS-1326, IMPS-1335, RP-6, RP-7, RP-8, RT-2
/** @purity pure */
function sameSideRouteOf(from: Anchored, to: Anchored, x1: number, course: 'sameLane' | 'down' | 'up',
                         settings: DrawnSettings, lanes: readonly LaneSpan[]): Route {
  const exitRun = settings.dependencyLeadOut
  const x2 = to.edge + settings.dependencyLeadIn
  if (course === 'sameLane') {
    const outward = isAtLeastDrawnPx(Math.abs(x1 - x2), exitRun) ? x1 : x2 + exitRun
    const corridor = corridorY(from, to, course, settings, lanes)
    return {
      pattern: 'RP-8',
      points: [
        point(from.edge, from.middle),
        point(outward, from.middle),
        point(outward, corridor),
        point(x2, corridor),
        point(x2, to.middle),
        point(to.edge, to.middle),
      ],
    }
  }
  const back = Math.max(x1, x2)
  return {
    pattern: course === 'down' ? 'RP-6' : 'RP-7',
    points: [
      point(from.edge, from.middle),
      point(back, from.middle),
      point(back, to.middle),
      point(to.edge, to.middle),
    ],
  }
}

// Spec: IMPS-1326, IMPS-1335, IMPS-315, IMPS-374, IMPS-383, RP-1, RP-6, RP-7, RP-8, RT-2, RT-3, SWS-3, RT-1, IMPS-371
/** @purity pure */
function routeOf(from: Anchored, to: Anchored, linkType: number, settings: DrawnSettings,
                 lanes: readonly LaneSpan[]): Route {
  const entryRun = settings.dependencyLeadIn
  const exitRun = settings.dependencyLeadOut
  const x1 = from.edge + exitRun
  const isSameLane = Math.abs(from.middle - to.middle) < SAME_HEIGHT_PX
  const below = to.middle > from.middle
  const course = isSameLane ? 'sameLane' : below ? 'down' : 'up'

  if (sameSide(linkType)) return sameSideRouteOf(from, to, x1, course, settings, lanes)

  const x2 = to.edge - entryRun
  if (isSameLane && isAtLeastDrawnPx(to.edge - from.edge, entryRun)) {
    return { pattern: 'RP-1', points: [point(from.edge, from.middle), point(to.edge, to.middle)] }
  }
  const corridor = corridorY(from, to, course, settings, lanes)
  return {
    pattern: opposedPatternOf(isSameLane, below, isAtLeastDrawnPx(x2, x1)),
    points: [
      point(from.edge, from.middle),
      point(x1, from.middle),
      point(x1, corridor),
      point(x2, corridor),
      point(x2, to.middle),
      point(to.edge, to.middle),
    ],
  }
}

// Spec: SL-8, FR-009
/** @purity pure */
export function selectedLinksOf(schedule: ScheduleData, selection: Selection): ReadonlySet<string> {
  const picked = new Set<string>()
  for (const item of selection.items) {
    if (item.kind === 'dependency') picked.add(`${item.successorUid}#${item.ordinal}`)
  }
  const out = new Set<string>()
  if (picked.size === 0) return out
  for (const successor of schedule.tasks ?? []) {
    for (const [ordinal, link] of (successor.predecessorLinks ?? []).entries()) {
      if (picked.has(`${successor.uid}#${ordinal}`)) out.add(`${link.predecessorUid}>${successor.uid}`)
    }
  }
  return out
}

// Spec: S-19, S-300, GA-19
/** @purity pure */
function headingOf(points: Path): Point {
  for (let index = points.length - 1; index > 0; index -= 1) {
    const before = points[index - 1]!
    const run = Math.hypot(points[index]!.x - before.x, points[index]!.y - before.y)
    if (run !== 0) return point((points[index]!.x - before.x) / run, (points[index]!.y - before.y) / run)
  }
  return point(1, 0)
}

// Spec: IMPS-1335
/** @purity pure */
export function arrowHeadOf(points: Path, length: number, base: number): Path {
  const tip = points[points.length - 1]
  if (tip === undefined) return []
  const along = headingOf(points)
  const baseX = tip.x - along.x * length
  const baseY = tip.y - along.y * length
  const half = base / 2
  return [
    tip,
    point(baseX - along.y * half, baseY + along.x * half),
    point(baseX + along.y * half, baseY - along.x * half),
  ]
}

/** @purity pure */
function firstRiseOf(route: Path): number {
  for (let index = 1; index < route.length; index += 1) {
    const rise = route[index]!.y - route[index - 1]!.y
    if (rise !== 0) return Math.sign(rise)
  }
  return 0
}

// Spec: EL-7, EL-8
// Why: route starts at the seen end; outward is the side its run leaves by, never read off the route (S-298 may be 0).
/** @purity pure */
function shortLineOf(route: Path, isLevel: boolean, outward: number, run: number, ratio: number): Path {
  const start = route[0]
  if (start === undefined) return []
  const rise = firstRiseOf(route)
  if (isLevel || rise === 0) {
    return [start, point(start.x + outward * NOT_STORED_DEPENDENCY_SIZES['S-361'] * ratio, start.y)]
  }
  const bend = point(start.x + outward * run, start.y)
  return [start, bend, point(bend.x, bend.y + rise * NOT_STORED_DEPENDENCY_SIZES['S-360'] * ratio)]
}

// Spec: EL-9
/** @purity pure */
function continuationDotsOf(line: Path, ratio: number): Pick<ContinuationGeometry, 'dots' | 'radius'> {
  const diameter = NOT_STORED_DEPENDENCY_SIZES['S-362'] * ratio
  const tip = line[line.length - 1]
  const along = headingOf(line)
  const dots: Point[] = []
  if (tip === undefined) return { dots, radius: diameter / 2 }
  for (let index = 0; index < CONTINUATION_DOT_COUNT; index += 1) {
    const reach = diameter + diameter / 2 + index * (diameter + diameter)
    dots.push(point(tip.x + along.x * reach, tip.y + along.y * reach))
  }
  return { dots, radius: diameter / 2 }
}

// Spec: EL-9, EL-10, EL-11, EL-12, IMPS-386
/** @purity pure */
function continuationOf(line: Path, farEnd: SightedEnd, ratio: number): ContinuationGeometry {
  return { ...continuationDotsOf(line, ratio), farUid: farEnd.end.taskUid, far: farEnd.far }
}

// Spec: FR-135, EL-7, EL-9, TV-3
// Why: the vertical short line of EL-8 (S-360) and the dots of EL-9, from a seen end toward an end the filter does not draw.
/** @purity pure */
export function unseenEndStubOf(from: Point, toward: number, settings: DrawnSettings): {
  readonly line: Path
  readonly dots: readonly Point[]
  readonly radius: number
} {
  const ratio = displayRatioOf(settings)
  const line: Path = [from, point(from.x, from.y + toward * NOT_STORED_DEPENDENCY_SIZES['S-360'] * ratio)]
  return { line, ...continuationDotsOf(line, ratio) }
}

type ElidedParts = Pick<DependencyGeometry, 'drawnPoints' | 'continuation' | 'head'>

// Spec: EL-3, EL-4, EL-5, EL-6, IMPS-316, NG-3
/** @purity pure */
function elidedPartsOf(inputs: GeometryInputs, points: Path, isLevel: boolean, ends: {
  readonly elision: Elision
  readonly exitOutward: number
  readonly entryOutward: number
  readonly predecessor: SightedEnd
  readonly successor: SightedEnd
}): ElidedParts {
  const settings = inputs.settings
  const ratio = displayRatioOf(settings)
  /** @purity pure */
  const headOf = (drawn: Path): Path =>
    arrowHeadOf(drawn, settings.dependencyArrowLength, settings.dependencyArrowWidth)
  if (ends.elision === 'EL-3') return { drawnPoints: points, continuation: null, head: headOf(points) }
  if (ends.elision === 'EL-6') return { drawnPoints: [], continuation: null }
  if (ends.elision === 'EL-4') {
    const line = shortLineOf(points, isLevel, ends.exitOutward, settings.dependencyLeadOut, ratio)
    return { drawnPoints: line, continuation: continuationOf(line, ends.successor, ratio) }
  }
  const backward = shortLineOf([...points].reverse(), isLevel, ends.entryOutward, settings.dependencyLeadIn, ratio)
  const line = [...backward].reverse()
  return {
    drawnPoints: line,
    continuation: continuationOf(backward, ends.predecessor, ratio),
    head: headOf(line),
  }
}

// Spec: IMPS-1325, IMPS-384, RT-1
/** @purity pure */
export function routedDependency(inputs: GeometryInputs, predecessor: SightedEnd, successor: SightedEnd,
                          linkType: number, elision: Elision, lanes: readonly LaneSpan[]): DependencyGeometry {
  const from = predecessor.end
  const to = successor.end
  const right = exitsRight(linkType)
  const sign = right ? 1 : -1
  const entryRight = sameSide(linkType) ? right : !right
  /** @purity pure */
  const anchor = (end: LinkEnd, isRightEdge: boolean): Anchored => ({
    edge: sign * (isRightEdge ? end.x + end.width : end.x),
    middle: end.middle,
    top: end.top,
    bottom: end.bottom,
    drawnBottom: end.drawnBottom,
  })
  const settings = inputs.settings
  const route = routeOf(anchor(from, right), anchor(to, entryRight), linkType, settings, lanes)
  const points = route.points.map((vertex) => point(sign * vertex.x, vertex.y))
  const isSelected = inputs.selectedLinks.has(`${from.taskUid}>${to.taskUid}`)
  const ownWidth = settings.dependencyWidth
  return {
    predecessorUid: from.taskUid,
    successorUid: to.taskUid,
    linkType,
    pattern: route.pattern,
    points,
    elision,
    strokeWidth: isSelected ? ownWidth + NOT_STORED_DEPENDENCY_EMPHASIS_SIZES['S-447'] : ownWidth,
    wholeRouteHead: arrowHeadOf(points, settings.dependencyArrowLength, settings.dependencyArrowWidth),
    ...elidedPartsOf(inputs, points, route.pattern === 'RP-1', {
      elision,
      exitOutward: sign,
      entryOutward: entryRight ? 1 : -1,
      predecessor,
      successor,
    }),
  }
}

// Spec: FR-009, RT-4a
/** @purity pure */
export function hasPlanDates(task: Task): boolean {
  return typeof task.start === 'string' && typeof task.finish === 'string'
}

// Spec: RT-4a, FR-009
/** @purity pure */
export function plannedPlacementsOf(inputs: GeometryInputs): readonly TaskPlacement[] {
  return inputs.layout.placements.filter(/** @purity pure */ (one) => {
    const task = inputs.taskByUid.get(one.taskUid)
    return task !== undefined && hasPlanDates(task)
  })
}

// <generated -- do not edit by hand>
// Single source of truth:
//   docs/spec/_source/settings.json (table T-206)
// Rebuild: npm run gen   ||   npm run gen:check fails on drift.
// Spec: T-206
const NOT_STORED_DEPENDENCY_EMPHASIS_SIZES: {
  readonly 'S-447': number
} = {
  'S-447': 2,
}

// Spec: T-206
const NOT_STORED_DEPENDENCY_SIZES: {
  readonly 'S-224': number
  readonly 'S-360': number
  readonly 'S-361': number
  readonly 'S-362': number
} = {
  'S-224': 3,
  'S-360': 9.6,
  'S-361': 19.2,
  'S-362': 3.2,
}
// </generated>
