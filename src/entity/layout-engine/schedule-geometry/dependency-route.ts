// File: ScheduleGeometry: the dependency lines: their routes and arrow heads (FR-009).
// @unit      UF-145  (docs/spec/05-07-design.md, table T-075)
// @component ScheduleGeometry, layer layoutEngine (table T-062)
// @purity    pure

import type { DrawnSettings } from '../../document-model/document-settings/document-settings'
import type { CalendarDay, ScheduleData, Task } from '../../document-model/schedule/schedule'
import type { Selection } from '../../document-model/selection/selection'
import {
  isThinLineShape,
  unnamedOutlineWidthOf,
  xFromDay,
  type LayoutInView,
  type TaskPlacement,
} from '../schedule-layout/schedule-layout'
import { displayRatioOf, type ScreenRect } from '../screen-regions/screen-regions'
import {
  point,
  type ContinuationGeometry,
  type DependencyEndGeometry,
  type DependencyGeometry,
  type DrawnDependency,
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
  readonly hasLabelBeforeStart: boolean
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
    hasLabelBeforeStart: placed.outsideLabel !== '',
  }
}

// Spec: EL-2
/** @purity pure */
export function standingEndOf(taskUid: number, x: number, width: number, y: number): LinkEnd {
  return { taskUid, x, width, top: y, bottom: y, middle: y, drawnBottom: y, hasLabelBeforeStart: false }
}

interface Anchored {
  readonly edge: number
  readonly middle: number
  readonly top: number
  readonly bottom: number
  readonly drawnBottom: number
  readonly hasLabelBeforeEdge: boolean
}

interface StackTierSpan {
  readonly top: number
  readonly bottom: number
  readonly order: number
}

// Spec: LF-5, IMPS-2074, IMPS-2075
// Why: sorted by top, as LF-5 reads them; tallest bounds how far below a bottom its top may sit.
export interface StackTierIndex {
  readonly spans: readonly StackTierSpan[]
  readonly tallest: number
}

export interface ShiftedStackTiers {
  readonly index: StackTierIndex
  readonly shiftY: number
}

export type StackTiers = readonly ShiftedStackTiers[]

// Spec: LF-5, LF-2, IMPS-2074
// Why: its Tasks' own edges, as LF-5 reads an adjacent successor's; an empty Stack Tier is a rectangle laid on its top.
/** @purity pure */
export function stackTierIndexesOf(layout: LayoutInView, settings: DrawnSettings): { readonly band: StackTierIndex; readonly scrolling: StackTierIndex } {
  const byStackTier = new Map<string, Omit<StackTierSpan, 'order'>>()
  for (const placed of layout.placements) {
    const key = `${placed.taskGroupId}#${placed.stack}`
    const end = placedEndOf(placed, settings)
    const held = byStackTier.get(key) ?? end
    byStackTier.set(key, { top: Math.min(held.top, end.top), bottom: Math.max(held.bottom, end.bottom) })
  }
  const band: StackTierSpan[] = []
  const scrolling: StackTierSpan[] = []
  for (const taskGroup of layout.taskGroups) {
    taskGroup.stackTops.forEach(/** @purity non-pure */ (stackTierTop, stackTier) => {
      const top = stackTierTop + settings.planStrokePx / 2
      const span = byStackTier.get(`${taskGroup.taskGroupId}#${stackTier}`) ?? { top, bottom: top + layout.rectangleHeight }
      const into = taskGroup.isPinned === true ? band : scrolling
      into.push({ ...span, order: band.length + scrolling.length })
    })
  }
  return { band: stackTierIndexOf(band), scrolling: stackTierIndexOf(scrolling) }
}

/** @purity pure */
function stackTierIndexOf(spans: StackTierSpan[]): StackTierIndex {
  spans.sort((one, other) => one.top - other.top || one.order - other.order)
  return { spans, tallest: spans.reduce((most, one) => Math.max(most, one.bottom - one.top), 0) }
}

/** @purity pure */
function firstAtLeast(spans: readonly StackTierSpan[], top: number, isStrict = false): number {
  let low = 0
  let high = spans.length
  while (low < high) {
    const middle = (low + high) >> 1
    const at = spans[middle]!.top
    if (at < top || (isStrict && at === top)) low = middle + 1
    else high = middle
  }
  return low
}

interface Found {
  readonly count: number
  readonly span: StackTierSpan | null
}

// Spec: LF-5, IMPS-2075
// Why: LF-5 asks only whether two or more Stack Tiers lie between, so the walk stops at the second.
/** @purity pure */
function stackTiersDownOf(stackTiers: StackTiers, low: number, high: number): Found {
  let count = 0
  let span: StackTierSpan | null = null
  for (const { index, shiftY } of stackTiers) {
    for (let at = firstAtLeast(index.spans, low - shiftY), seen = 0; at < index.spans.length && seen < 2; at += 1, seen += 1) {
      const one = index.spans[at]!
      if (one.top + shiftY > high) break
      count += 1
      if (span === null || one.top + shiftY < span.top) span = { ...one, top: one.top + shiftY, bottom: one.bottom + shiftY }
    }
  }
  return { count, span }
}

// Spec: LF-5, IMPS-2075
// Why: the last Stack Tier by top whose bottom lies between; ties go to the later Stack Tier, as the one sorted list ordered them.
/** @purity pure */
function stackTiersUpOf(stackTiers: StackTiers, low: number, high: number): Found {
  let count = 0
  let span: StackTierSpan | null = null
  for (const { index, shiftY } of stackTiers) {
    const floor = firstAtLeast(index.spans, low - index.tallest - shiftY)
    for (let at = firstAtLeast(index.spans, high - shiftY, true) - 1, found = 0; at >= floor && found < 2; at -= 1) {
      const one = index.spans[at]!
      const top = one.top + shiftY
      const bottom = one.bottom + shiftY
      if (bottom > high || bottom < low) continue
      found += 1
      count += 1
      if (found === 1 && (span === null || top > span.top || (top === span.top && one.order > span.order))) span = { top, bottom, order: one.order }
    }
  }
  return { count, span }
}

const SAME_HEIGHT_PX = 0.5

// Spec: LF-5, VG-2, VG-5, IMPS-1335
/** @purity pure */
function corridorY(from: Anchored, to: Anchored, course: 'sameStackTier' | 'down' | 'up', settings: DrawnSettings,
                   stackTiers: StackTiers): number {
  const gap = settings.stackGapPx + settings.dependencyWidthPx + settings.stackGapPx
  if (course === 'sameStackTier') return from.drawnBottom + gap / 2
  if (course === 'down') {
    const below = stackTiersDownOf(stackTiers, from.bottom - SAME_HEIGHT_PX, to.top + SAME_HEIGHT_PX)
    return (from.bottom + (below.count <= 1 || below.span === null ? to.top : below.span.top)) / 2
  }
  const above = stackTiersUpOf(stackTiers, to.bottom - SAME_HEIGHT_PX, from.top + SAME_HEIGHT_PX)
  return (from.top + (above.count <= 1 || above.span === null ? to.bottom : above.span.bottom)) / 2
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

type Route = { readonly pattern: DrawnDependency['pattern']; readonly points: Path }

// Spec: RP-2, RP-3, RP-4, RP-5
/** @purity pure */
function opposedPatternOf(isSameStackTier: boolean, isBelow: boolean, isX2ReachingX1: boolean): DrawnDependency['pattern'] {
  if (isSameStackTier) return 'RP-4'
  if (isX2ReachingX1) return isBelow ? 'RP-2' : 'RP-3'
  return isBelow ? 'RP-4' : 'RP-5'
}

// Spec: IMPS-1326, IMPS-1335, RP-6, RP-7, RP-8, RT-2
/** @purity pure */
function sameSideRouteOf(from: Anchored, to: Anchored, x1: number, course: 'sameStackTier' | 'down' | 'up',
                         settings: DrawnSettings, stackTiers: StackTiers): Route {
  const exitRun = settings.dependencyLeadOutPx
  const x2 = to.edge + settings.dependencyLeadInPx
  if (course === 'sameStackTier') {
    const outward = isAtLeastDrawnPx(Math.abs(x1 - x2), exitRun) ? x1 : x2 + exitRun
    const corridor = corridorY(from, to, course, settings, stackTiers)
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
                 stackTiers: StackTiers): Route {
  const entryRun = settings.dependencyLeadInPx
  const exitRun = settings.dependencyLeadOutPx
  const x1 = from.edge + exitRun
  const isSameStackTier = Math.abs(from.middle - to.middle) < SAME_HEIGHT_PX
  const below = to.middle > from.middle
  const course = isSameStackTier ? 'sameStackTier' : below ? 'down' : 'up'

  if (sameSide(linkType)) return sameSideRouteOf(from, to, x1, course, settings, stackTiers)

  const x2 = to.edge - entryRun
  if (isSameStackTier && !to.hasLabelBeforeEdge && isAtLeastDrawnPx(to.edge - from.edge, entryRun)) {
    return { pattern: 'RP-1', points: [point(from.edge, from.middle), point(to.edge, to.middle)] }
  }
  const corridor = corridorY(from, to, course, settings, stackTiers)
  return {
    pattern: opposedPatternOf(isSameStackTier, below, isAtLeastDrawnPx(x2, x1)),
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

type ElidedParts = Pick<DrawnDependency, 'drawnPoints' | 'continuation' | 'head'>

type RouteReading = Pick<GeometryInputs, 'settings' | 'selectedLinks'>

interface OneEndParts {
  readonly line: Path
  readonly dots: readonly Point[]
  readonly radius: number
}

// Spec: EL-4, EL-7, EL-8, EL-9
/** @purity pure */
function predecessorOnlyOf(points: Path, isLevel: boolean, exitOutward: number, settings: DrawnSettings): OneEndParts {
  const ratio = displayRatioOf(settings)
  const line = shortLineOf(points, isLevel, exitOutward, settings.dependencyLeadOutPx, ratio)
  return { line, ...continuationDotsOf(line, ratio) }
}

// Spec: EL-5, EL-7, EL-8, EL-9
// Why: the short line is walked back from the successor, so the dots run on past its start, away from the head.
/** @purity pure */
function successorOnlyOf(points: Path, isLevel: boolean, entryOutward: number, settings: DrawnSettings): OneEndParts & { readonly head: Path } {
  const ratio = displayRatioOf(settings)
  const backward = shortLineOf([...points].reverse(), isLevel, entryOutward, settings.dependencyLeadInPx, ratio)
  const line = [...backward].reverse()
  return { line, ...continuationDotsOf(backward, ratio), head: headOf(line, settings) }
}

/** @purity pure */
function headOf(drawn: Path, settings: DrawnSettings): Path {
  return arrowHeadOf(drawn, settings.dependencyArrowLengthPx, settings.dependencyArrowWidthPx)
}

// Spec: EL-3, EL-4, EL-5, EL-6, IMPS-316, NG-3
/** @purity pure */
function elidedPartsOf(settings: DrawnSettings, points: Path, isLevel: boolean, ends: {
  readonly elision: Elision
  readonly exitOutward: number
  readonly entryOutward: number
  readonly predecessor: SightedEnd
  readonly successor: SightedEnd
}): ElidedParts {
  if (ends.elision === 'EL-3') return { drawnPoints: points, continuation: null, head: headOf(points, settings) }
  if (ends.elision === 'EL-6') return { drawnPoints: [], continuation: null }
  if (ends.elision === 'EL-4') {
    const only = predecessorOnlyOf(points, isLevel, ends.exitOutward, settings)
    return { drawnPoints: only.line, continuation: { dots: only.dots, radius: only.radius, farUid: ends.successor.end.taskUid, far: ends.successor.far } }
  }
  const only = successorOnlyOf(points, isLevel, ends.entryOutward, settings)
  return {
    drawnPoints: only.line,
    continuation: { dots: only.dots, radius: only.radius, farUid: ends.predecessor.end.taskUid, far: ends.predecessor.far },
    head: only.head,
  }
}

interface Course {
  readonly sign: number
  readonly entryRight: boolean
  readonly pattern: DrawnDependency['pattern']
  readonly points: Path
}

// Spec: IMPS-1325, IMPS-384, RT-1
/** @purity pure */
function courseOf(settings: DrawnSettings, from: LinkEnd, to: LinkEnd, linkType: number, stackTiers: StackTiers): Course {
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
    hasLabelBeforeEdge: end.hasLabelBeforeStart && !isRightEdge,
  })
  const route = routeOf(anchor(from, right), anchor(to, entryRight), linkType, settings, stackTiers)
  return { sign, entryRight, pattern: route.pattern, points: route.points.map((vertex) => point(sign * vertex.x, vertex.y)) }
}

// Spec: SL-8, S-447
/** @purity pure */
function strokeWidthOf(inputs: RouteReading, predecessorUid: number, successorUid: number): number {
  const ownWidth = inputs.settings.dependencyWidthPx
  return inputs.selectedLinks.has(`${predecessorUid}>${successorUid}`) ? ownWidth + NOT_STORED_DEPENDENCY_EMPHASIS_SIZES['S-447'] : ownWidth
}

// Spec: IMPS-1325, IMPS-384, RT-1, IMPS-2075
/** @purity pure */
export function routedDependency(inputs: RouteReading, predecessor: SightedEnd, successor: SightedEnd,
                          linkType: number, elision: Elision, stackTiers: StackTiers): DrawnDependency {
  const settings = inputs.settings
  const course = courseOf(settings, predecessor.end, successor.end, linkType, stackTiers)
  const points = course.points
  return {
    predecessorUid: predecessor.end.taskUid,
    successorUid: successor.end.taskUid,
    linkType,
    pattern: course.pattern,
    points,
    elision,
    strokeWidth: strokeWidthOf(inputs, predecessor.end.taskUid, successor.end.taskUid),
    wholeRouteHead: headOf(points, settings),
    ...elidedPartsOf(settings, points, course.pattern === 'RP-1', {
      elision,
      exitOutward: course.sign,
      entryOutward: course.entryRight ? 1 : -1,
      predecessor,
      successor,
    }),
  }
}

// Spec: IMPS-2073, IMPS-2074, LC-10
// Why: only a line with both ends in the document holds a route here; a band line is routed by the drawing frame.
/** @purity pure */
export function dependencyShapeOf(inputs: RouteReading, predecessor: DependencyEndGeometry, successor: DependencyEndGeometry,
                                  linkType: number, documentStackTiers: StackTiers): DependencyGeometry {
  const settings = inputs.settings
  const strokeWidth = strokeWidthOf(inputs, predecessor.taskUid, successor.taskUid)
  const shape = { predecessorUid: predecessor.taskUid, successorUid: successor.taskUid, linkType, strokeWidth, predecessor, successor }
  if (predecessor.standsIn === 'band' || successor.standsIn === 'band') return { ...shape, documentLine: null }
  const course = courseOf(settings, predecessor.box, successor.box, linkType, documentStackTiers)
  const isLevel = course.pattern === 'RP-1'
  return {
    ...shape,
    documentLine: {
      pattern: course.pattern,
      points: course.points,
      wholeRouteHead: headOf(course.points, settings),
      predecessorOnly: predecessorOnlyOf(course.points, isLevel, course.sign, settings),
      successorOnly: successorOnlyOf(course.points, isLevel, course.entryRight ? 1 : -1, settings),
    },
  }
}

// Spec: IMPS-2074
// Why: ends are kept as where they stand, so the drawing frame reads them off its own placed layout, to the bit.
export type EndPlace =
  | { readonly kind: 'placed'; readonly placementAt: number }
  | { readonly kind: 'standing'; readonly start: CalendarDay; readonly finish: CalendarDay; readonly underTaskGroupAt: number | null }

// Spec: IMPS-1880
/** @purity pure */
export function planSpanWidthOf(layout: LayoutInView, x: number, finish: CalendarDay, settings: DrawnSettings): number {
  return Math.max(xFromDay(layout, finish) + layout.pxPerDay - x, settings.minShapeWidthPx)
}

// Spec: EL-2, EL-20, IMPS-2074
/** @purity pure */
export function linkEndIn(layout: LayoutInView, settings: DrawnSettings, taskUid: number, place: EndPlace, floor: number): LinkEnd {
  if (place.kind === 'placed') return placedEndOf(layout.placements[place.placementAt]!, settings)
  const under = place.underTaskGroupAt === null ? undefined : layout.taskGroups[place.underTaskGroupAt]
  const x = xFromDay(layout, place.start)
  const y = under === undefined ? floor : under.y + under.height
  return standingEndOf(taskUid, x, planSpanWidthOf(layout, x, place.finish, settings), y)
}

/** @purity pure */
function overlapOf(from: number, to: number, lower: number, upper: number): number {
  return Math.min(to, upper) - Math.max(from, lower)
}

// Spec: EL-1, EL-2, FR-098, LF-14
// Why: an EL-2 end stands on a zero-height line, so it is never inside its task group's place down.
/** @purity pure */
export function farEndIn(end: LinkEnd, facts: DependencyEndGeometry, area: ScreenRect, floor: number): FarEndGeometry {
  const isPinned = facts.isOwnTaskGroupPinned
  const top = isPinned ? area.y : floor
  const bottom = isPinned ? floor : area.y + area.height
  return {
    isAcrossInTaskGroupLanes: overlapOf(end.x, end.x + end.width, area.x, area.x + area.width) > 0,
    isDownInTaskGroupPlace: overlapOf(end.top, end.bottom, top, bottom) > 0,
    taskGroupId: facts.taskGroupId,
    middleX: (end.x + (end.x + end.width)) / 2,
    unplacedTaskGroupDepth: facts.unplacedTaskGroupDepth,
    foldedRowId: facts.foldedRowId,
  }
}

// Spec: EL-1
/** @purity pure */
export function isSeen(far: FarEndGeometry): boolean {
  return far.isAcrossInTaskGroupLanes && far.isDownInTaskGroupPlace
}

// Spec: IMPS-316
/** @purity pure */
export function elisionOf(isPredecessorSeen: boolean, isSuccessorSeen: boolean): Elision {
  if (isPredecessorSeen) return isSuccessorSeen ? 'EL-3' : 'EL-4'
  return isSuccessorSeen ? 'EL-5' : 'EL-6'
}

/** @purity pure */
function movedPath(path: Path, shiftX: number, shiftY: number): Path {
  return path.map((one) => point(one.x + shiftX, one.y + shiftY))
}

// Spec: IMPS-2075, IMPS-2076, IMPS-2077
// Why: an end's key in the index is its line's place times two, plus one for the successor.
export interface LineFrame {
  readonly inputs: RouteReading
  readonly layout: LayoutInView
  readonly area: ScreenRect
  readonly floor: number
  readonly shiftX: number
  readonly shiftY: number
  readonly stackTiers: StackTiers
}

/** @purity pure */
function sightedIn(frame: LineFrame, end: DependencyEndGeometry): SightedEnd {
  const seen = linkEndIn(frame.layout, frame.inputs.settings, end.taskUid, end.place, frame.floor)
  return { end: seen, far: farEndIn(seen, end, frame.area, frame.floor) }
}

// Spec: IMPS-2073, IMPS-2075, IMPS-2076, EL-19
// Why: a document line moves its stored parts by the shift; a band line, or the landed line, is routed in the frame.
/** @purity pure */
function drawnDependencyOf(frame: LineFrame, shape: DependencyGeometry, isLanded: boolean,
                           isEndSeen: (side: number, end: SightedEnd) => boolean): DrawnDependency {
  const predecessor = sightedIn(frame, shape.predecessor)
  const successor = sightedIn(frame, shape.successor)
  const elision = elisionOf(isEndSeen(0, predecessor), isEndSeen(1, successor))
  const line = shape.documentLine
  if (line === null || isLanded) return routedDependency(frame.inputs, predecessor, successor, shape.linkType, elision, frame.stackTiers)
  /** @purity pure */
  const moved = (path: Path): Path => movedPath(path, frame.shiftX, frame.shiftY)
  const points = moved(line.points)
  const drawn = {
    predecessorUid: shape.predecessorUid, successorUid: shape.successorUid, linkType: shape.linkType, pattern: line.pattern,
    points, elision, strokeWidth: shape.strokeWidth, wholeRouteHead: moved(line.wholeRouteHead),
  }
  if (elision === 'EL-3') return { ...drawn, drawnPoints: points, continuation: null, head: drawn.wholeRouteHead }
  if (elision === 'EL-6') return { ...drawn, drawnPoints: [], continuation: null }
  const only = elision === 'EL-4' ? line.predecessorOnly : line.successorOnly
  const far = elision === 'EL-4' ? successor : predecessor
  const continuation = { dots: moved(only.dots), radius: only.radius, farUid: far.end.taskUid, far: far.far }
  if (elision === 'EL-4') return { ...drawn, drawnPoints: moved(only.line), continuation }
  return { ...drawn, drawnPoints: moved(only.line), continuation, head: moved(line.successorOnly.head) }
}

interface IndexedEnd {
  readonly key: number
  readonly top: number
  readonly bottom: number
  readonly x: number
  readonly width: number
}

interface EndIndex {
  readonly ends: readonly IndexedEnd[]
  readonly tallest: number
}

// Spec: IMPS-2075, IMPS-2076
export interface LineIndex {
  readonly bandEnds: EndIndex
  readonly documentEnds: EndIndex
  readonly bandStackTiers: StackTierIndex
  readonly scrollingStackTiers: StackTierIndex
  readonly linesByKey: ReadonlyMap<string, readonly number[]>
}

/** @purity pure */
function endIndexOf(ends: IndexedEnd[]): EndIndex {
  ends.sort((one, other) => one.top - other.top || one.key - other.key)
  return { ends, tallest: ends.reduce((most, one) => Math.max(most, one.bottom - one.top), 0) }
}

// Spec: IMPS-2075, IMPS-2076, EL-1, EL-2
// Why: placed ends sorted by y stand in for IMPS-2075's band-line list; a standing end has no height, so EL-1 never sees it.
/** @purity pure */
export function lineIndexOf(shapes: readonly DependencyGeometry[], stackTiers: { readonly band: StackTierIndex; readonly scrolling: StackTierIndex }): LineIndex {
  const band: IndexedEnd[] = []
  const scrolling: IndexedEnd[] = []
  const linesByKey = new Map<string, number[]>()
  shapes.forEach(/** @purity non-pure */ (shape, at) => {
    const key = `${shape.predecessorUid}>${shape.successorUid}`
    linesByKey.set(key, [...(linesByKey.get(key) ?? []), at])
    ;[shape.predecessor, shape.successor].forEach(/** @purity non-pure */ (end, side) => {
      if (end.place.kind !== 'placed') return
      const box = end.box
      ;(end.standsIn === 'band' ? band : scrolling).push({ key: at * 2 + side, top: box.top, bottom: box.bottom, x: box.x, width: box.width })
    })
  })
  return { bandEnds: endIndexOf(band), documentEnds: endIndexOf(scrolling), bandStackTiers: stackTiers.band, scrollingStackTiers: stackTiers.scrolling, linesByKey }
}

// Why: a pixel of room each way: the stored box moved by the shift may differ from the placed box in the last bit.
const VIEW_ROOM_PX = 1

// Spec: IMPS-2076, IMPS-2052
/** @purity pure */
function endsInView(index: EndIndex, frame: LineFrame, shiftY: number, into: Set<number>): void {
  const { area, shiftX } = frame
  const low = area.y - VIEW_ROOM_PX - shiftY
  const high = area.y + area.height + VIEW_ROOM_PX - shiftY
  let from = 0
  let to = index.ends.length
  while (from < to) {
    const middle = (from + to) >> 1
    if (index.ends[middle]!.top < low - index.tallest) from = middle + 1
    else to = middle
  }
  for (let at = from; at < index.ends.length && index.ends[at]!.top < high; at += 1) {
    const one = index.ends[at]!
    const x = one.x + shiftX
    if (one.bottom > low && x < area.x + area.width + VIEW_ROOM_PX && x + one.width > area.x - VIEW_ROOM_PX) into.add(one.key)
  }
}

// Spec: IMPS-2075, IMPS-2076, IMPS-2077, EL-6, EL-19, EL-15
// Why: in the shapes' order; isEveryLine judges every line (a tentative line, a test), a frame only the ends in view and landed.
/** @purity pure */
export function drawnDependenciesOf(shapes: readonly DependencyGeometry[], index: LineIndex, frame: LineFrame,
                                    landed: { readonly predecessorUid: number; readonly successorUid: number } | null,
                                    isEveryLine: boolean): DrawnDependency[] {
  const landedAt = new Set(landed === null ? [] : index.linesByKey.get(`${landed.predecessorUid}>${landed.successorUid}`) ?? [])
  const seenKeys = new Set<number>()
  if (!isEveryLine) {
    endsInView(index.bandEnds, frame, 0, seenKeys)
    endsInView(index.documentEnds, frame, frame.shiftY, seenKeys)
  }
  const taken = isEveryLine ? shapes.map((_shape, at) => at) : [...new Set([...[...seenKeys].map((key) => key >> 1), ...landedAt])].sort((a, b) => a - b)
  return taken.map((at) => drawnDependencyOf(frame, shapes[at]!, landedAt.has(at),
    (side, end) => (isEveryLine || seenKeys.has(at * 2 + side)) && isSeen(end.far)))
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
