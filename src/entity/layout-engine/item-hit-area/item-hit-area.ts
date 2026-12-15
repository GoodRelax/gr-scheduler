// File: ItemHitArea: what the pointer is on, by tables T-023d, T-266, T-267 and T-268.
// @unit      UF-7   (docs/spec/05-07-design.md, table T-075)
// @component ItemHitArea, layer layoutEngine (table T-062)
// @purity    pure
// @publishes table T-064 row PI-7
// The NOT_STORED_SIZES region at the bottom is generated from docs/spec/_source/settings.json by npm run gen; do not edit by hand.
// Trap: never quote the region's opening marker in a comment; the generator injects the block at the first one.

import {
  anchorSnapsOf,
  isLinkInBand,
  leaderOf,
  type AnchorSnap,
  type BarGeometry,
  type CommentGeometry,
  type DrawnDependency,
  type HighlightGeometry,
  type MarkerGeometry,
  type Path,
  type Point,
  type DrawnGeometry,
  type TaskGeometry,
} from '../schedule-geometry/schedule-geometry'
import type { ScreenRect } from '../screen-regions/screen-regions'
import { pulledLabelHitOf } from './pulled-label-hit'

export { dependencyEndAtPointer, dependencyStartOfHit } from './dependency-end'
export type { DependencyEnd } from './dependency-end'
export { isTaskDrawn, selectionWithinDrawn, selectionWithinDrawnTaskGroups } from './drawn-selection'
export { itemsInMarquee } from './marquee'

export type Item =
  | { readonly kind: 'task'; readonly taskUid: number }
  | { readonly kind: 'dependency'; readonly predecessorUid: number; readonly successorUid: number }
  | { readonly kind: 'highlightBox'; readonly id: string }
  | { readonly kind: 'commentBox'; readonly id: string }
  | { readonly kind: 'statusLine' }
  | { readonly kind: 'parentTaskLink'; readonly childUid: number; readonly isStated: boolean }

export type GrabArea =
  | 'GA-1' | 'GA-2' | 'GA-3' | 'GA-4' | 'GA-5' | 'GA-6' | 'GA-7' | 'GA-8'
  | 'GA-9' | 'GA-10' | 'GA-11' | 'GA-12' | 'GA-13' | 'GA-14' | 'GA-15' | 'GA-16'
  | 'GA-17' | 'GA-18' | 'GA-19' | 'GA-20' | 'GA-21' | 'GA-22' | 'GA-24'
  | 'GR-10' | 'GR-11' | 'GR-14' | 'GR-16'
  | 'PTL-10'

// Why: 'body' reads as "move the whole thing", which a highlight box answers on its frame alone.
export type BoxPart =
  | { readonly kind: 'body' }
  | { readonly kind: 'anchor' }
  | { readonly kind: 'leader' }
  | {
      readonly kind: 'corner'
      readonly horizontal: 'left' | 'right'
      readonly vertical: 'top' | 'bottom'
    }
  | { readonly kind: 'edge'; readonly side: 'left' | 'right' | 'top' | 'bottom' }

export interface Hit {
  readonly item: Item
  readonly grab: GrabArea
  // Why: optional, not required: only GR-14 holds more than one place; an absent part reads as the body.
  readonly boxPart?: BoxPart
  // Why: optional, not required: only a label pulled to the lanes' edge (IMPS-2072) says so; absent reads as unpulled.
  readonly isPulled?: boolean
}

export type PointerResolution = 'press' | 'doubleClick' | 'hint'

export interface HintHolder {
  readonly kind: 'task' | 'deadline' | 'baseline'
  readonly taskUid: number
}

export type GrabSizes = typeof NOT_STORED_SIZES

// Spec: DS-7, IMPS-1611
// Why: no display scale argument: DS-7 keeps every grab margin at its own size whatever the chart is drawn at.
/** @purity pure */
export function grabSizesOf(): GrabSizes {
  return NOT_STORED_SIZES
}

type Span = { readonly from: number; readonly to: number }

/** @purity pure */
export function isInsideRect(x: number, y: number, box: ScreenRect): boolean {
  return x >= box.x && x <= box.x + box.width && y >= box.y && y <= box.y + box.height
}

/** @purity pure */
function isNearPoint(x: number, y: number, at: Point, halfWidth: number, halfHeight: number): boolean {
  return Math.abs(x - at.x) <= halfWidth && Math.abs(y - at.y) <= halfHeight
}

/** @purity pure */
export function rightOf(box: ScreenRect): number {
  return box.x + box.width
}

/** @purity pure */
export function bottomOf(box: ScreenRect): number {
  return box.y + box.height
}

/** @purity pure */
function centerOf(box: ScreenRect): Point {
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

/** @purity pure */
export function grown(box: ScreenRect, across: number, down: number): ScreenRect {
  return {
    x: box.x - across,
    y: box.y - down,
    width: box.width + across * 2,
    height: box.height + down * 2,
  }
}

/** @purity pure */
function rectOfSpans(across: Span, down: Span): ScreenRect | null {
  if (across.to < across.from || down.to < down.from) return null
  return {
    x: across.from,
    y: down.from,
    width: across.to - across.from,
    height: down.to - down.from,
  }
}

/** @purity pure */
export function boxOfPath(points: Path): ScreenRect | null {
  if (points.length === 0) return null
  const xs = points.map((one) => one.x)
  const ys = points.map((one) => one.y)
  const x = Math.min(...xs)
  const y = Math.min(...ys)
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y }
}

/** @purity pure */
export function merged(a: ScreenRect | null, b: ScreenRect | null): ScreenRect | null {
  if (a === null) return b
  if (b === null) return a
  const x = Math.min(a.x, b.x)
  const y = Math.min(a.y, b.y)
  return {
    x,
    y,
    width: Math.max(rightOf(a), rightOf(b)) - x,
    height: Math.max(bottomOf(a), bottomOf(b)) - y,
  }
}

/** @purity pure */
function distanceToSegment(x: number, y: number, from: Point, to: Point): number {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const length = dx * dx + dy * dy
  if (length === 0) return Math.hypot(x - from.x, y - from.y)
  const along = Math.max(0, Math.min(1, ((x - from.x) * dx + (y - from.y) * dy) / length))
  return Math.hypot(x - (from.x + along * dx), y - (from.y + along * dy))
}

/** @purity pure */
function isOnPolyline(x: number, y: number, points: Path, reach: number): boolean {
  for (let index = 1; index < points.length; index += 1) {
    if (distanceToSegment(x, y, points[index - 1]!, points[index]!) <= reach) return true
  }
  return false
}

/** @purity pure */
function isInsideOutline(x: number, y: number, points: Path): boolean {
  let winding = 0
  for (let index = 0, back = points.length - 1; index < points.length; back = index, index += 1) {
    const a = points[back]!
    const b = points[index]!
    if (distanceToSegment(x, y, a, b) === 0) return true
    const side = (b.x - a.x) * (y - a.y) - (x - a.x) * (b.y - a.y)
    if (a.y <= y && b.y > y && side > 0) winding += 1
    if (a.y > y && b.y <= y && side < 0) winding -= 1
  }
  // Why: non-zero, not even-odd: a milestone's head over its torso overlaps, and both are drawn ink.
  return winding !== 0
}

// Spec: HT-1
// Trap: butt ends and square joins, not a distance: a round end reaches past the Task edge the line meets.
/** @purity pure */
function isOnTheStroke(x: number, y: number, points: Path, half: number): boolean {
  const last = points.length - 1
  for (let index = 1; index <= last; index += 1) {
    const from = points[index - 1]!
    const to = points[index]!
    const length = Math.hypot(to.x - from.x, to.y - from.y)
    if (length === 0) continue
    const along = ((x - from.x) * (to.x - from.x) + (y - from.y) * (to.y - from.y)) / length
    const across = Math.abs((x - from.x) * (to.y - from.y) - (y - from.y) * (to.x - from.x)) / length
    const before = index === 1 ? 0 : half
    const after = index === last ? 0 : half
    if (across <= half && along >= -before && along <= length + after) return true
  }
  return false
}

type ShapeFamily = 'bar' | 'line' | 'milestone'

/** @purity pure */
function familyOf(kind: TaskGeometry['shapeKind']): ShapeFamily {
  if (kind === 'milestone') return 'milestone'
  return kind === 'arrow' || kind === 'dumbbell' ? 'line' : 'bar'
}

// Spec: HT-1, XS-5, XS-6
// Why: the end mark counts: the reference points are read off the bar itself, not off this box.
/** @purity pure */
function bandOfBar(bar: BarGeometry | null): ScreenRect | null {
  if (bar === null) return null
  if (bar.form === 'outline') return boxOfPath(bar.points)
  const half = bar.strokeWidth / 2
  let box = boxOfPath([
    { x: bar.from.x, y: bar.from.y - half },
    { x: bar.to.x, y: bar.to.y + half },
    ...(bar.head ?? []),
  ])
  for (const dot of bar.dots) {
    const side = dot.radius * 2
    box = merged(box, { x: dot.at.x - dot.radius, y: dot.at.y - dot.radius, width: side, height: side })
  }
  return box
}

// Spec: GA-18
/** @purity pure */
function boxOfMarker(marker: MarkerGeometry | null): ScreenRect | null {
  if (marker === null) return null
  const side = marker.radius * 2
  return {
    x: marker.center.x - marker.radius,
    y: marker.center.y - marker.radius,
    width: side,
    height: side,
  }
}

type Drawn = {
  readonly band: ScreenRect
  /** @purity pure */
  readonly covers: (x: number, y: number) => boolean
}

// Spec: HT-1, IMPS-230
// Why: an outline answers inside its figure, a line inside its band; a notch is outside both.
/** @purity pure */
function drawnOfBar(bar: BarGeometry | null): Drawn | null {
  const band = bandOfBar(bar)
  if (bar === null || band === null) return null
  if (bar.form === 'outline') {
    return { band, covers: (x, y) => isInsideOutline(x, y, bar.points) }
  }
  return { band, covers: (x, y) => isInsideRect(x, y, band) }
}

/** @purity pure */
function drawnOfRect(box: ScreenRect | null): Drawn | null {
  if (box === null) return null
  return { band: box, covers: (x, y) => isInsideRect(x, y, box) }
}

export type TaskShape = {
  readonly task: TaskGeometry
  readonly family: ShapeFamily
  readonly planBand: ScreenRect | null
  readonly actualBand: ScreenRect | null
  readonly dummyInk: ScreenRect | null
  readonly markerBox: ScreenRect | null
  readonly resumeBox: ScreenRect | null
  readonly midline: number | null
  readonly drawn: readonly Drawn[]
}

// Spec: XS-7
// Why: the dummy stands in for the actual, whose row is kept whether or not one is drawn.
/** @purity pure */
function midlineOf(plan: ScreenRect | null, below: ScreenRect | null): number | null {
  if (plan === null || below === null) return null
  return (centerOf(plan).y + centerOf(below).y) / 2
}

// Spec: IMPS-230, IMPS-1612
// Trap: reads the first dummy's ink only; task-figures.ts gives every dummy of a Task the same one.
/** @purity pure */
export function shapeOf(task: TaskGeometry): TaskShape {
  const family = familyOf(task.shapeKind)
  const planBand = bandOfBar(task.plan)
  const actualBand = bandOfBar(task.actual)
  const dummyInk = task.dummies[0]?.ink ?? null
  const markerBox = boxOfMarker(task.marker)
  const resumeBox = task.resume === null ? null : task.resume.box
  const drawn = [
    drawnOfBar(task.plan),
    drawnOfBar(task.actual),
    drawnOfRect(dummyInk),
    drawnOfRect(markerBox),
    drawnOfRect(resumeBox),
  ].filter((one): one is Drawn => one !== null)
  return {
    task,
    family,
    planBand,
    actualBand,
    dummyInk,
    markerBox,
    resumeBox,
    midline: family === 'line' ? midlineOf(planBand, actualBand ?? dummyInk) : null,
    drawn,
  }
}

/** @purity pure */
export function isOnTheDrawnShape(shape: TaskShape, x: number, y: number): boolean {
  return shape.drawn.some((one) => one.covers(x, y))
}

// Spec: HT-2
// Why: the nearest drawn shape, not one box round them all, which would swallow the room between.
/** @purity pure */
function verticalDistanceOf(shape: TaskShape, y: number): number {
  let nearest = Number.POSITIVE_INFINITY
  for (const one of shape.drawn) {
    nearest = Math.min(nearest, Math.max(one.band.y - y, y - bottomOf(one.band), 0))
  }
  return nearest
}

type TypeName =
  | 'fade'
  | 'markerOutside'
  | 'resume'
  | 'dummy'
  | 'actualEnd'
  | 'dependencyContinuation'
  | 'dependency'
  | 'planEnd'
  | 'markerInside'
  | 'milestonePlan'
  | 'body'

// Trap: the two columns part in one place only, where the dependency line stands.
const ON_SHAPE_ORDER: readonly TypeName[] = [
  'fade', 'markerOutside', 'resume', 'dummy', 'actualEnd',
  'dependencyContinuation', 'dependency', 'planEnd', 'markerInside', 'milestonePlan', 'body',
]

const OFF_SHAPE_ORDER: readonly TypeName[] = [
  'fade', 'dependencyContinuation', 'dependency', 'markerOutside', 'resume', 'dummy',
  'actualEnd', 'planEnd', 'markerInside', 'milestonePlan', 'body',
]

// Why: a list of its own, not a swap: every other type falls behind both of these two.
const ON_MARKER_BOX_ORDER: readonly TypeName[] = [
  'dummy', 'actualEnd', 'markerOutside', 'markerInside', 'resume',
  'fade', 'dependencyContinuation', 'dependency', 'planEnd', 'milestonePlan', 'body',
]

type RegionSeed = {
  readonly grab: GrabArea
  readonly type: TypeName
  readonly taskUid: number
  readonly anchorX: number
  readonly isFinishSide?: true
}

type Region = {
  readonly grab: GrabArea
  readonly type: TypeName
  readonly item: Item
  readonly center: Point
  readonly anchorX: number
  readonly isFinishSide: boolean
  readonly taskUid: number | null
  readonly nearness?: readonly number[]
  /** @purity pure */
  readonly covers: (x: number, y: number) => boolean
}

/** @purity pure */
function taskRegion(seed: RegionSeed, across: Span, down: Span): Region | null {
  const rect = rectOfSpans(across, down)
  if (rect === null) return null
  return {
    grab: seed.grab,
    type: seed.type,
    item: { kind: 'task', taskUid: seed.taskUid },
    center: centerOf(rect),
    anchorX: seed.anchorX,
    isFinishSide: seed.isFinishSide === true,
    taskUid: seed.taskUid,
    covers: (x, y) => isInsideRect(x, y, rect),
  }
}

/** @purity pure */
function acrossOf(box: ScreenRect): Span {
  return { from: box.x, to: rightOf(box) }
}

/** @purity pure */
function downOf(box: ScreenRect): Span {
  return { from: box.y, to: bottomOf(box) }
}

/** @purity pure */
function bandSpan(band: ScreenRect, over: number): Span {
  return { from: band.y - over, to: bottomOf(band) + over }
}

// Spec: GA-1, GA-2, GA-3, GA-4, GA-5, GA-6
// Trap: outward and inward, never a two-sided reach: the outward figure lies past the drawn edge.
/** @purity pure */
function endSpan(edge: number, outward: number, inward: number, side: 'left' | 'right'): Span {
  return side === 'left'
    ? { from: edge - outward, to: edge + inward }
    : { from: edge - inward, to: edge + outward }
}

// Spec: GA-10, GA-11, GA-12, GA-13, GA-15, GA-21, GA-22
/** @purity pure */
function centeredSpan(at: number, width: number): Span {
  return { from: at - width / 2, to: at + width / 2 }
}

// Spec: XS-7, IMPS-1690, IMPS-1691, IMPS-1693
/** @purity pure */
function clippedToMidline(down: Span, midline: number | null, side: 'above' | 'below'): Span {
  if (midline === null) return down
  return side === 'above'
    ? { from: down.from, to: Math.min(down.to, midline) }
    : { from: Math.max(down.from, midline), to: down.to }
}

// Spec: GA-21, GA-22, IMPS-1617
/** @purity pure */
function clippedAcross(across: Span, at: number, side: 'left' | 'right'): Span {
  return side === 'left'
    ? { from: across.from, to: Math.min(across.to, at) }
    : { from: Math.max(across.from, at), to: across.to }
}

// Spec: GA-10, GA-11, GA-12, GA-13
// Why: the arrow head's own middle, not where the axis stops; a dot stands on the bar's own end.
/** @purity pure */
function lineEndOf(bar: BarGeometry, side: 'left' | 'right'): Point {
  if (bar.form === 'outline') {
    const box = boxOfPath(bar.points)
    if (box === null) return { x: 0, y: 0 }
    return { x: side === 'left' ? box.x : rightOf(box), y: centerOf(box).y }
  }
  if (side === 'left') return bar.from
  const head = boxOfPath(bar.head ?? [])
  return head === null ? bar.to : centerOf(head)
}

// Spec: GA-1, GA-2, GA-10, GA-11, GA-15, IMPS-1690
/** @purity pure */
function planRegionsOf(shape: TaskShape, sizes: GrabSizes): readonly (Region | null)[] {
  const band = shape.planBand
  const bar = shape.task.plan
  if (band === null || bar === null) return []
  const uid = shape.task.taskUid
  if (shape.family === 'milestone') {
    const middle = centerOf(band).x
    return [taskRegion(
      { grab: 'GA-15', type: 'milestonePlan', taskUid: uid, anchorX: middle },
      centeredSpan(middle, band.width * sizes['S-278']),
      bandSpan(band, sizes['S-279']),
    )]
  }
  if (shape.family === 'line') {
    const start = lineEndOf(bar, 'left')
    const finish = lineEndOf(bar, 'right')
    return [
      taskRegion(
        { grab: 'GA-10', type: 'planEnd', taskUid: uid, anchorX: start.x },
        centeredSpan(start.x, sizes['S-270']),
        clippedToMidline(bandSpan(band, sizes['S-271']), shape.midline, 'above'),
      ),
      taskRegion(
        { grab: 'GA-11', type: 'planEnd', taskUid: uid, anchorX: finish.x, isFinishSide: true },
        centeredSpan(finish.x, sizes['S-272']),
        clippedToMidline(bandSpan(band, sizes['S-273']), shape.midline, 'above'),
      ),
    ]
  }
  return [
    taskRegion(
      { grab: 'GA-1', type: 'planEnd', taskUid: uid, anchorX: band.x },
      endSpan(band.x, sizes['S-250'], sizes['S-251'], 'left'),
      bandSpan(band, sizes['S-252']),
    ),
    taskRegion(
      { grab: 'GA-2', type: 'planEnd', taskUid: uid, anchorX: rightOf(band), isFinishSide: true },
      endSpan(rightOf(band), sizes['S-253'], sizes['S-254'], 'right'),
      bandSpan(band, sizes['S-255']),
    ),
  ]
}

// Spec: GA-3
// Why: the marker's center caps the inward reach, so a marker standing on the actual's start keeps
// its right half, which HT-3 leaves to it.
/** @purity pure */
function actualStartInwardOf(shape: TaskShape, sizes: GrabSizes, half: number): number {
  const inward = Math.min(sizes['S-257'], half)
  const marker = shape.task.marker
  if (shape.actualBand === null || marker === null) return inward
  const toCenter = marker.center.x - shape.actualBand.x
  return toCenter >= 0 ? Math.min(inward, toCenter) : inward
}

// Spec: GA-3, GA-4, GA-12, GA-13, GA-16, IMPS-1691
/** @purity pure */
function actualRegionsOf(shape: TaskShape, sizes: GrabSizes): readonly (Region | null)[] {
  const band = shape.actualBand
  const bar = shape.task.actual
  if (band === null || bar === null) return []
  const uid = shape.task.taskUid
  if (shape.family === 'milestone') {
    const box = grown(band, sizes['S-280'], sizes['S-281'])
    return [taskRegion(
      { grab: 'GA-16', type: 'actualEnd', taskUid: uid, anchorX: centerOf(band).x, isFinishSide: true },
      acrossOf(box),
      downOf(box),
    )]
  }
  if (shape.family === 'line') {
    const start = lineEndOf(bar, 'left')
    const finish = lineEndOf(bar, 'right')
    return [
      taskRegion(
        { grab: 'GA-12', type: 'actualEnd', taskUid: uid, anchorX: start.x },
        centeredSpan(start.x, sizes['S-274']),
        clippedToMidline(bandSpan(band, sizes['S-275']), shape.midline, 'below'),
      ),
      taskRegion(
        { grab: 'GA-13', type: 'actualEnd', taskUid: uid, anchorX: finish.x, isFinishSide: true },
        centeredSpan(finish.x, sizes['S-276']),
        clippedToMidline(bandSpan(band, sizes['S-277']), shape.midline, 'below'),
      ),
    ]
  }
  const half = band.width / 2
  return [
    taskRegion(
      { grab: 'GA-3', type: 'actualEnd', taskUid: uid, anchorX: band.x },
      endSpan(band.x, sizes['S-256'], actualStartInwardOf(shape, sizes, half), 'left'),
      bandSpan(band, sizes['S-258']),
    ),
    taskRegion(
      { grab: 'GA-4', type: 'actualEnd', taskUid: uid, anchorX: rightOf(band), isFinishSide: true },
      endSpan(rightOf(band), sizes['S-259'], Math.min(sizes['S-260'], half), 'right'),
      bandSpan(band, sizes['S-261']),
    ),
  ]
}

// Spec: GA-5, GA-6, GA-17, GA-21, GA-22, IMPS-436, IMPS-437, IMPS-443, IMPS-447, IMPS-1612, IMPS-1613, IMPS-1615, IMPS-1616, IMPS-1617, IMPS-1618
// Why: the family decides, not the mark's own row, which the three of them do not share.
/** @purity pure */
function dummyRegionsOf(shape: TaskShape, sizes: GrabSizes): readonly (Region | null)[] {
  const ink = shape.dummyInk
  if (ink === null) return []
  const uid = shape.task.taskUid
  const middle = centerOf(ink).x
  if (shape.family === 'milestone') {
    const box = grown(ink, sizes['S-282'], sizes['S-283'])
    return [taskRegion(
      { grab: 'GA-17', type: 'dummy', taskUid: uid, anchorX: middle },
      acrossOf(box),
      downOf(box),
    )]
  }
  if (shape.family === 'line') {
    return [
      taskRegion(
        { grab: 'GA-21', type: 'dummy', taskUid: uid, anchorX: ink.x },
        clippedAcross(centeredSpan(ink.x, sizes['S-287']), middle, 'left'),
        clippedToMidline(bandSpan(ink, sizes['S-288']), shape.midline, 'below'),
      ),
      taskRegion(
        { grab: 'GA-22', type: 'dummy', taskUid: uid, anchorX: rightOf(ink), isFinishSide: true },
        clippedAcross(centeredSpan(rightOf(ink), sizes['S-289']), middle, 'right'),
        clippedToMidline(bandSpan(ink, sizes['S-290']), shape.midline, 'below'),
      ),
    ]
  }
  const half = ink.width / 2
  return [
    taskRegion(
      { grab: 'GA-5', type: 'dummy', taskUid: uid, anchorX: ink.x },
      endSpan(ink.x, sizes['S-262'], Math.min(sizes['S-263'], half), 'left'),
      bandSpan(ink, sizes['S-264']),
    ),
    taskRegion(
      { grab: 'GA-6', type: 'dummy', taskUid: uid, anchorX: rightOf(ink), isFinishSide: true },
      endSpan(rightOf(ink), sizes['S-265'], Math.min(sizes['S-266'], half), 'right'),
      bandSpan(ink, sizes['S-267']),
    ),
  ]
}

// Spec: GA-7, GA-8, IMPS-1903
// Trap: never test the selection here; task-figures.ts already empties an unselected Task.
/** @purity pure */
function fadeRegionsOf(shape: TaskShape, sizes: GrabSizes): readonly (Region | null)[] {
  const uid = shape.task.taskUid
  const rows: readonly (readonly ['GA-7' | 'GA-8', number])[] = [
    ['GA-7', sizes['S-268']],
    ['GA-8', sizes['S-269']],
  ]
  return rows.map(/** @purity pure */ ([grab, side], index) => {
    const at = shape.task.fadeHandles[index]
    if (at === undefined) return null
    return taskRegion(
      { grab, type: 'fade', taskUid: uid, anchorX: at.x },
      centeredSpan(at.x, side),
      centeredSpan(at.y, side),
    )
  })
}

// Spec: GA-18, TY-7, FR-013, IMPS-488, IMPS-489, IMPS-1627, IMPS-1707
// Why: read off the actual's own run, since the two places take different seats in the order.
/** @purity pure */
function markerRegionOf(shape: TaskShape, sizes: GrabSizes): Region | null {
  const box = shape.markerBox
  const marker = shape.task.marker
  if (box === null || marker === null) return null
  const actual = shape.actualBand
  const inside = actual !== null && marker.center.x >= actual.x && marker.center.x <= rightOf(actual)
  const grab = grown(box, sizes['S-284'], sizes['S-284'])
  const across = acrossOf(grab)
  return taskRegion(
    {
      grab: 'GA-18',
      type: inside ? 'markerInside' : 'markerOutside',
      taskUid: shape.task.taskUid,
      anchorX: marker.center.x,
    },
    { from: Math.min(across.from, marker.standsOffX ?? across.from), to: across.to },
    downOf(grab),
  )
}

// Spec: GA-20, XS-12, IMPS-1732
/** @purity pure */
function resumeRegionOf(shape: TaskShape, sizes: GrabSizes): Region | null {
  const box = shape.resumeBox
  if (box === null || shape.family === 'milestone') return null
  const grab = grown(box, sizes['S-286'], sizes['S-286'])
  return taskRegion(
    { grab: 'GA-20', type: 'resume', taskUid: shape.task.taskUid, anchorX: box.x },
    acrossOf(grab),
    clippedToMidline(downOf(grab), shape.midline, 'below'),
  )
}

// Spec: GA-9, GA-14
// Why: the drawn figure with no margin, so a notch belongs to whatever answers next.
/** @purity pure */
function bodyRegionOf(shape: TaskShape): Region | null {
  const band = shape.planBand
  const bar = shape.task.plan
  if (band === null || bar === null || shape.family === 'milestone') return null
  const seed: RegionSeed = {
    grab: shape.family === 'line' ? 'GA-14' : 'GA-9',
    type: 'body',
    taskUid: shape.task.taskUid,
    anchorX: centerOf(band).x,
  }
  if (bar.form === 'line') {
    return taskRegion(seed, acrossOf(band), clippedToMidline(downOf(band), shape.midline, 'above'))
  }
  const points = bar.points
  const region = taskRegion(seed, acrossOf(band), downOf(band))
  if (region === null) return null
  return { ...region, covers: (x, y) => isInsideOutline(x, y, points) }
}

// Spec: IMPS-1609
/** @purity pure */
function regionsOfTask(shape: TaskShape, sizes: GrabSizes): readonly (Region | null)[] {
  return [
    ...fadeRegionsOf(shape, sizes),
    markerRegionOf(shape, sizes),
    resumeRegionOf(shape, sizes),
    ...dummyRegionsOf(shape, sizes),
    ...actualRegionsOf(shape, sizes),
    ...planRegionsOf(shape, sizes),
    bodyRegionOf(shape),
  ]
}

// Spec: GA-19, HT-1, EL-16, EL-19
// Why: the painted ink over a shape, the edge and its margin elsewhere; a thick line spreads nothing.
/** @purity pure */
function dependencyRegionOf(
  line: DrawnDependency,
  sizes: GrabSizes,
  isOnShape: boolean,
  isWholeRoute: boolean,
): Region | null {
  const drawn = isWholeRoute ? line.points : line.drawnPoints
  const box = boxOfPath(drawn)
  if (box === null) return null
  const half = (line.strokeWidth ?? 0) / 2
  const reach = isOnShape ? half : half + sizes['S-285']
  const head = (isWholeRoute ? line.wholeRouteHead : line.head) ?? []
  return lineRegionOf(line, box, 'GA-19', 'dependency',
    (x, y) => isInsideOutline(x, y, head) || isOnTheStroke(x, y, drawn, reach))
}

// Why: the line and its continuation mark are one item (T-303), so both regions name it the same way.
/** @purity pure */
export function dependencyItemOf(line: DrawnDependency): Item {
  return { kind: 'dependency', predecessorUid: line.predecessorUid, successorUid: line.successorUid }
}

/** @purity pure */
function lineRegionOf(
  line: DrawnDependency,
  box: ScreenRect,
  grab: GrabArea,
  type: TypeName,
  covers: (x: number, y: number) => boolean,
): Region {
  return {
    grab, type, item: dependencyItemOf(line), center: centerOf(box), anchorX: rightOf(box),
    isFinishSide: false, taskUid: null, covers,
  }
}

// Spec: EL-13
/** @purity pure */
function nearnessOf(line: DrawnDependency, farUid: number, tasks: readonly TaskGeometry[], index: number): number[] {
  const first = line.points[0]
  const last = line.points[line.points.length - 1]
  if (first === undefined || last === undefined) return [index]
  const far = farUid === line.successorUid ? last : first
  const farStart = bandOfBar(tasks.find((one) => one.taskUid === farUid)?.plan ?? null)?.x ?? far.x
  return [Math.hypot(last.x - first.x, last.y - first.y), -farStart, -index]
}

// Spec: GA-24, HT-1, EL-13
/** @purity pure */
function continuationRegionOf(
  line: DrawnDependency,
  sizes: GrabSizes,
  isOnShape: boolean,
): Region | null {
  const mark = line.continuation
  const box = mark === null ? null : boxOfPath(mark.dots)
  if (mark === null || box === null) return null
  const reach = grown(box, mark.radius + sizes['S-363'], mark.radius + sizes['S-363'])
  return lineRegionOf(line, box, 'GA-24', 'dependencyContinuation', (x, y) =>
    isOnShape
      ? mark.dots.some((dot) => Math.hypot(x - dot.x, y - dot.y) <= mark.radius)
      : isInsideRect(x, y, reach))
}

/** @purity pure */
function isCovering(region: Region | null, x: number, y: number): region is Region {
  return region !== null && region.covers(x, y)
}

// Why: what a scrolling task group draws is cut at the top of the area below the band, so no point in the band reaches it.
export type BandCut = NonNullable<DrawnGeometry['pinnedBand']> | null

/** @purity pure */
export function isScrolling(cut: BandCut, taskUid: number): boolean {
  return cut !== null && !cut.pinnedTaskUids.has(taskUid)
}

// Spec: FR-098, T-303, EL-19
// Why: the band's own rule (isLinkInBand, PI-6), the one the drawing reads; a line and its mark go together.
/** @purity pure */
export function isLineScrolling(cut: BandCut, line: DrawnDependency, isWholeRoute: boolean): boolean {
  return cut !== null && !isLinkInBand(cut, line, isWholeRoute)
}

// Why: the line the landing mark is on, while it shows; the drawing draws it whole, so the band cuts it as a whole line.
type LandedLink = { readonly predecessorUid: number; readonly successorUid: number } | null

/** @purity pure */
function isLanded(landed: LandedLink, line: DrawnDependency): boolean {
  return landed !== null && landed.predecessorUid === line.predecessorUid && landed.successorUid === line.successorUid
}

/** @purity pure */
export function isCutAway(cut: BandCut, isCut: boolean, y: number): boolean {
  return cut !== null && isCut && y < cut.scrollTop
}

/** @purity pure */
function cutCovers<T extends { readonly covers: (x: number, y: number) => boolean }>(
  one: T,
  cut: BandCut,
  isCut: boolean,
): T {
  if (cut === null || !isCut) return one
  return { ...one, covers: (x, y) => !isCutAway(cut, true, y) && one.covers(x, y) }
}

/** @purity pure */
export function cutRect(box: ScreenRect | null, cut: BandCut, isCut: boolean): ScreenRect | null {
  if (box === null || cut === null || !isCut) return box
  return rectOfSpans(acrossOf(box), { from: Math.max(box.y, cut.scrollTop), to: bottomOf(box) })
}

/** @purity pure */
function cutShape(shape: TaskShape, cut: BandCut): TaskShape {
  if (!isScrolling(cut, shape.task.taskUid)) return shape
  return {
    ...shape,
    markerBox: cutRect(shape.markerBox, cut, true),
    resumeBox: cutRect(shape.resumeBox, cut, true),
    drawn: shape.drawn.map((one) => cutCovers(one, cut, true)),
  }
}

type LineRegions = {
  readonly line: DrawnDependency
  readonly index: number
  readonly region: Region | null
  readonly mark: Region | null
}

// Spec: IMPS-2052
// Why: the lines are the frame's own (IMPS-2076), built once per drawn geometry; the Tasks are asked per point (near).
export interface PointerWalk {
  readonly geometry: DrawnGeometry
  readonly landed: LandedLink
  readonly sizes: GrabSizes
  readonly reach: number
  readonly linesOnShape: readonly LineRegions[]
  readonly linesOffShape: readonly LineRegions[]
}

/** @purity pure */
function linesOf(geometry: DrawnGeometry, sizes: GrabSizes, isOnShape: boolean, landed: LandedLink): readonly LineRegions[] {
  const cut = geometry.pinnedBand ?? null
  return geometry.dependencies.map(/** @purity pure */ (line, index) => {
    const isWholeRoute = isLanded(landed, line)
    const region = dependencyRegionOf(line, sizes, isOnShape, isWholeRoute)
    const mark = isWholeRoute ? null : continuationRegionOf(line, sizes, isOnShape)
    const isCut = isLineScrolling(cut, line, isWholeRoute)
    return {
      line,
      index,
      region: region === null ? null : cutCovers(region, cut, isCut),
      mark: mark === null ? null : cutCovers(mark, cut, isCut),
    }
  })
}

// Spec: IMPS-1492, IMPS-1493
/** @purity pure */
export function pointerWalkOf(geometry: DrawnGeometry, sizes: GrabSizes, landed: LandedLink = null): PointerWalk {
  return {
    geometry,
    landed,
    sizes,
    reach: Math.max(...Object.values(sizes)),
    linesOnShape: linesOf(geometry, sizes, true, landed),
    linesOffShape: linesOf(geometry, sizes, false, landed),
  }
}

// Spec: IMPS-2052, IMPS-1609
// Why: each region regionsOfTask makes stands within one box of the shape grown by the widest grab size -- a milestone's
// plan reaches S-278 of its width (GA-15), the marker reaches where it stands off (GA-18); near none, it claims nothing.
/** @purity pure */
function isShapeNear(shape: TaskShape, x: number, y: number, walk: PointerWalk): boolean {
  const plan = shape.planBand
  const widen = plan === null || shape.family !== 'milestone' ? 0 : (plan.width * Math.max(0, walk.sizes['S-278'] - 1)) / 2
  const marker = shape.markerBox
  const standsOff = shape.task.marker?.standsOffX ?? null
  const boxes = [plan === null ? null : grown(plan, widen, 0), shape.actualBand, shape.dummyInk, shape.resumeBox,
    marker === null || standsOff === null ? marker : merged(marker, { x: standsOff, y: marker.y, width: 0, height: marker.height }),
    ...shape.task.fadeHandles.map(/** @purity pure */ (one) => ({ x: one.x, y: one.y, width: 0, height: 0 }))]
  return boxes.some(/** @purity pure */ (box) => box !== null && isInsideRect(x, y, grown(box, walk.reach, walk.reach)))
}

type NearTasks = { readonly shapes: readonly TaskShape[]; readonly regions: readonly Region[] }

// Spec: IMPS-2052, IMPS-1493
/** @purity pure */
function nearTasksOf(walk: PointerWalk, x: number, y: number): NearTasks {
  const cut = walk.geometry.pinnedBand ?? null
  const shapes: TaskShape[] = []
  const regions: Region[] = []
  for (const task of walk.geometry.tasks) {
    const shape = shapeOf(task)
    if (!isShapeNear(shape, x, y, walk)) continue
    const isCut = isScrolling(cut, task.taskUid)
    shapes.push(cutShape(shape, cut))
    for (const one of regionsOfTask(shape, walk.sizes)) if (one !== null) regions.push(cutCovers(one, cut, isCut))
  }
  return { shapes, regions }
}

// Trap: the nearness walks every shape, so it is asked only of a mark that covers the point.
/** @purity pure */
function claimingRegions(walk: PointerWalk, near: NearTasks, x: number, y: number, isOnShape: boolean): readonly Region[] {
  const out = near.regions.filter((region) => region.covers(x, y))
  const isInkOnlyInPlanEndGrab = !isOnShape && out.some((region) => region.type === 'planEnd')
  for (const { line, index, region, mark } of isOnShape ? walk.linesOnShape : walk.linesOffShape) {
    const answering = isInkOnlyInPlanEndGrab ? walk.linesOnShape[index]?.region ?? null : region
    if (isCovering(answering, x, y)) out.push(answering)
    if (mark !== null && line.continuation !== null && mark.covers(x, y)) {
      out.push({ ...mark, nearness: nearnessOf(line, line.continuation.farUid, walk.geometry.tasks, index) })
    }
  }
  return out
}

// Spec: HT-1
// Why: the Tasks under the pointer, never the one drawn last, nor a neighbor stacked over it.
/** @purity pure */
function keptOnTheShape(regions: readonly Region[], covered: readonly TaskShape[]): readonly Region[] {
  const uids = new Set(covered.map((one) => one.task.taskUid))
  return regions.filter((one) => one.taskUid === null || uids.has(one.taskUid))
}

// Spec: HT-2
// Trap: a dependency line is not a Task, so it never falls out here; each place a claimed Task is drawn is read, the last one standing.
/** @purity pure */
function keptByVerticalNearness(
  regions: readonly Region[],
  tasks: readonly TaskGeometry[],
  y: number,
): readonly Region[] {
  const claimed = new Set(
    regions.map((one) => one.taskUid).filter((uid): uid is number => uid !== null),
  )
  if (claimed.size < 2) return regions
  const distances = new Map<number, number>()
  for (const task of tasks) {
    if (claimed.has(task.taskUid)) distances.set(task.taskUid, verticalDistanceOf(shapeOf(task), y))
  }
  const nearest = Math.min(...distances.values())
  return regions.filter((one) => one.taskUid === null || distances.get(one.taskUid) === nearest)
}

// Spec: HT-3, IMPS-1626, IMPS-1627, IMPS-1609
/** @purity pure */
function orderFor(isOnShape: boolean, isOnMarkerBox: boolean): readonly TypeName[] {
  if (isOnMarkerBox) return ON_MARKER_BOX_ORDER
  return isOnShape ? ON_SHAPE_ORDER : OFF_SHAPE_ORDER
}

// Spec: EL-13
/** @purity pure */
function nearnessOrder(one: readonly number[] | undefined, held: readonly number[] | undefined): number {
  if (one === undefined || held === undefined) return 0
  for (let index = 0; index < one.length; index += 1) {
    const step = (one[index] ?? 0) - (held[index] ?? 0)
    if (step !== 0) return step
  }
  return 0
}

// Spec: HT-4, IMPS-1608, IMPS-1609
// Trap: never the painting order; FR-110 owns that, and this step is forbidden to read it.
/** @purity pure */
function beats(one: Region, held: Region, order: readonly TypeName[], x: number, y: number): boolean {
  const mine = order.indexOf(one.type)
  const theirs = order.indexOf(held.type)
  if (mine !== theirs) return mine < theirs
  const near = Math.hypot(x - one.center.x, y - one.center.y)
  const far = Math.hypot(x - held.center.x, y - held.center.y)
  if (near !== far) return near < far
  const rank = nearnessOrder(one.nearness, held.nearness)
  if (rank !== 0) return rank < 0
  if (one.anchorX !== held.anchorX) return one.anchorX > held.anchorX
  return one.isFinishSide && !held.isFinishSide
}

// Spec: IMPS-1626
/** @purity pure */
function bestOf(regions: readonly Region[], order: readonly TypeName[], x: number, y: number): Hit | null {
  let held: Region | null = null
  for (const one of regions) {
    if (held === null || beats(one, held, order, x, y)) held = one
  }
  return held === null ? null : { item: held.item, grab: held.grab }
}

/** @purity pure */
function isInsideOrNull(box: ScreenRect | null, x: number, y: number): boolean {
  return box !== null && isInsideRect(x, y, box)
}

// Spec: GR-23, T-267, IMPS-1621, IMPS-1625, IMPS-1742, IMPS-1692, IMPS-1608
/** @purity pure */
function scheduleShapeHitOf(walk: PointerWalk, near: NearTasks, covered: readonly TaskShape[], x: number, y: number): Hit | null {
  const isOnShape = covered.length > 0
  const claiming = claimingRegions(walk, near, x, y, isOnShape)
  const kept = isOnShape
    ? keptOnTheShape(claiming, covered)
    : keptByVerticalNearness(claiming, walk.geometry.tasks, y)
  const isOnMarkerBox = near.shapes.some(
    (one) => isInsideOrNull(one.markerBox, x, y) || isInsideOrNull(one.resumeBox, x, y),
  )
  return bestOf(kept, orderFor(isOnShape, isOnMarkerBox), x, y)
}

// Spec: GR-10, GR-11
// Trap: the row order, not the Task order: GR-10 answers for every Task before GR-11 answers for any.
/** @purity pure */
function labelHitOf(geometry: DrawnGeometry, x: number, y: number): Hit | null {
  const cut = geometry.pinnedBand ?? null
  const tasks = geometry.tasks.filter((task) => !isCutAway(cut, isScrolling(cut, task.taskUid), y))
  for (const task of tasks) {
    if (task.label !== null && isInsideRect(x, y, task.label)) {
      return { item: { kind: 'task', taskUid: task.taskUid }, grab: 'GR-10' }
    }
  }
  for (const task of tasks) {
    if (task.assigneeLabel !== null && isInsideRect(x, y, task.assigneeLabel)) {
      return { item: { kind: 'task', taskUid: task.taskUid }, grab: 'GR-11' }
    }
  }
  return null
}

// Spec: HB-8, HB-9, HB-10, HB-11, IMPS-1531, IMPS-1562
// Trap: keep T-246's printed order, the upper (or left) point first in a row: a tie keeps the first point met.
/** @purity pure */
function grabPointsOf(box: HighlightGeometry): readonly { readonly at: Point; readonly part: BoxPart }[] {
  const { x, y } = box.box
  const right = rightOf(box.box)
  const bottom = bottomOf(box.box)
  const middleX = x + box.box.width / 2
  const middleY = y + box.box.height / 2
  const corner = (horizontal: 'left' | 'right', vertical: 'top' | 'bottom'): BoxPart =>
    ({ kind: 'corner', horizontal, vertical })
  const points = [
    { at: { x, y }, part: corner('left', 'top') },
    { at: { x: right, y: bottom }, part: corner('right', 'bottom') },
    { at: { x: right, y }, part: corner('right', 'top') },
    { at: { x, y: bottom }, part: corner('left', 'bottom') },
  ]
  if (box.sideHandles.hasLeftRightPair) {
    points.push({ at: { x, y: middleY }, part: { kind: 'edge', side: 'left' } })
    points.push({ at: { x: right, y: middleY }, part: { kind: 'edge', side: 'right' } })
  }
  if (box.sideHandles.hasTopBottomPair) {
    points.push({ at: { x: middleX, y }, part: { kind: 'edge', side: 'top' } })
    points.push({ at: { x: middleX, y: bottom }, part: { kind: 'edge', side: 'bottom' } })
  }
  return points
}

// Spec: GR-14, HB-8, HB-9, HB-10, HB-11, IMPS-1532, IMPS-1562
// Why: the nearest point, not the first: on a one-day, one-task-group box at low zoom the eight reaches overlap.
/** @purity pure */
function nearestGrabPointOf(box: HighlightGeometry, x: number, y: number, reach: number): BoxPart | null {
  let found: BoxPart | null = null
  let nearest = Number.POSITIVE_INFINITY
  for (const { at, part } of grabPointsOf(box)) {
    if (!isNearPoint(x, y, at, reach, reach)) continue
    const distance = Math.hypot(x - at.x, y - at.y)
    if (distance < nearest) {
      nearest = distance
      found = part
    }
  }
  return found
}

// Spec: GR-14, HT-1, IMPS-1534, IMPS-1535
// Why: a closed polyline, not a rectangle with a hole, so that a reach of nothing still leaves the
// drawn line itself answering over a Task.
/** @purity pure */
function isOnTheFrame(x: number, y: number, box: ScreenRect, reach: number): boolean {
  const corners: Path = [
    { x: box.x, y: box.y },
    { x: rightOf(box), y: box.y },
    { x: rightOf(box), y: bottomOf(box) },
    { x: box.x, y: bottomOf(box) },
    { x: box.x, y: box.y },
  ]
  return isOnPolyline(x, y, corners, reach)
}

/** @purity pure */
function commentHit(box: CommentGeometry, boxPart: BoxPart): Hit {
  return { item: { kind: 'commentBox', id: box.id }, grab: 'GR-14', boxPart }
}

/** @purity pure */
function highlightHit(box: HighlightGeometry, boxPart: BoxPart): Hit {
  return { item: { kind: 'highlightBox', id: box.id }, grab: 'GR-14', boxPart }
}

// Spec: GR-14, ZO-9, IMPS-1537, IMPS-1549, IMPS-1550, IMPS-1551, IMPS-1560, IMPS-834
/** @purity pure */
function commentBoxHitOf(boxes: readonly CommentGeometry[], x: number, y: number, sizes: GrabSizes): Hit | null {
  // Why: the tip before the body, or the body takes its place; front first, as a later box is drawn in front.
  const comments = [...boxes].reverse()
  for (const box of comments) {
    if (isNearPoint(x, y, box.anchor, sizes['S-292'], sizes['S-292'])) {
      return commentHit(box, { kind: 'anchor' })
    }
  }
  for (const box of comments) {
    if (isInsideRect(x, y, box.body)) return commentHit(box, { kind: 'body' })
  }
  for (const box of comments) {
    // Why: a box whose anchor sits inside it draws no leader (LF-17), so none answers.
    const leader = leaderOf(box)
    if (leader !== null && isOnPolyline(x, y, leader, sizes['S-291'])) return commentHit(box, { kind: 'leader' })
  }
  return null
}

// Spec: GR-14, ZO-8, ZO-9, IMPS-1530, IMPS-1531, IMPS-1532, IMPS-1536, IMPS-1561, IMPS-1564, IMPS-1567, IMPS-1569, IMPS-834, IMPS-2072
/** @purity pure */
function noteHitOf(
  geometry: DrawnGeometry,
  x: number,
  y: number,
  sizes: GrabSizes,
  isOnShape: boolean,
): Hit | null {
  const comment = commentBoxHitOf(geometry.commentBoxes, x, y, sizes)
  if (comment !== null) return comment
  const highlights = [...geometry.highlightBoxes].reverse()
  for (const box of highlights) {
    const grabPoint = nearestGrabPointOf(box, x, y, sizes['S-230'])
    if (grabPoint !== null) return highlightHit(box, grabPoint)
  }
  if (pulledLabelHitOf(geometry, sizes, x, y) !== null) return null
  for (const box of highlights) {
    // Why: HB-12 measures the reach from the drawn line's edge, so it starts at half the drawn width (0 with no line).
    const half = (box.strokeWidthPx ?? 0) / 2
    if (isOnTheFrame(x, y, box.box, isOnShape ? half : half + sizes['S-293'])) {
      return highlightHit(box, { kind: 'body' })
    }
  }
  return null
}

// Spec: GR-16
/** @purity pure */
function statusLineHitOf(geometry: DrawnGeometry, x: number, y: number, sizes: GrabSizes): Hit | null {
  const status = geometry.statusLine
  if (status === null) return null
  const on = Math.abs(x - status.x) <= sizes['S-137'] && y >= status.top && y <= status.bottom
  return on ? { item: { kind: 'statusLine' }, grab: 'GR-16' } : null
}

// Spec: FR-135, S-485, PTL-10, PTL-12, IMPS-1411
/** @purity pure */
function parentTaskLinkHitOf(geometry: DrawnGeometry, x: number, y: number): Hit | null {
  for (const arrow of geometry.parentTasks?.arrows ?? []) {
    if (isOnPolyline(x, y, arrow.hitPoints, arrow.hitWidth / 2)) {
      return { item: { kind: 'parentTaskLink', childUid: arrow.childUid, isStated: arrow.isStated }, grab: 'PTL-10' }
    }
  }
  return null
}

// Spec: GR-26, DA-2, DA-6
/** @purity pure */
function deadlineHintOf(geometry: DrawnGeometry, x: number, y: number): HintHolder | null {
  const cut = geometry.pinnedBand ?? null
  const found = geometry.tasks.find(/** @purity pure */ (task) => {
    const box = cutRect(task.deadline ? boxOfPath(task.deadline.outline) : null, cut, isScrolling(cut, task.taskUid))
    return box !== null && isInsideRect(x, y, box)
  })
  return found === undefined ? null : { kind: 'deadline', taskUid: found.taskUid }
}

// Spec: GR-27, BL-2, HT-1
/** @purity pure */
function baselineHintOf(geometry: DrawnGeometry, x: number, y: number): HintHolder | null {
  const cut = geometry.pinnedBand ?? null
  for (const outline of geometry.baselineOutlines) {
    if (isCutAway(cut, !outline.isPinned, y)) continue
    const drawn = drawnOfBar(outline.bar)
    if (drawn === null || !drawn.covers(x, y)) continue
    return { kind: 'baseline', taskUid: outline.taskUid }
  }
  return null
}

// Spec: EZ-6, GR-26, GR-27, IMPS-1494, IMPS-1526, IMPS-1527, BL-5, NG-10
// Why: the press rows in their printed order with the two hint rows set between; the first row holding the point answers, and one with no hint answers none.
/** @purity pure */
function hintPastNotesOf(walk: PointerWalk, pressed: Hit | null, x: number, y: number): HintHolder | null {
  const deadline = deadlineHintOf(walk.geometry, x, y)
  if (deadline !== null) return deadline
  if (pressed === null) return baselineHintOf(walk.geometry, x, y)
  return pressed.item.kind === 'task' ? { kind: 'task', taskUid: pressed.item.taskUid } : null
}

export interface PointerAnswers {
  readonly hit: Hit | null
  readonly hint: HintHolder | null
}

// Spec: T-023d, EZ-6, IMPS-1493, IMPS-1520, IMPS-1524, IMPS-1525, IMPS-1598, MK-9a, IMPS-1415, IMPS-2072
// Why: one walk answers the press and the hint rows; a pulled label's box answers a press only (IMPS-1520, IMPS-1526).
// Trap: keep the printed order -- the notes, the schedule shapes, the status line; sorting by row ID reverses it.
/** @purity pure */
export function answersAtPointer(walk: PointerWalk, x: number, y: number): PointerAnswers {
  const near = nearTasksOf(walk, x, y)
  const covered = near.shapes.filter((one) => isOnTheDrawnShape(one, x, y))
  const note = noteHitOf(walk.geometry, x, y, walk.sizes, covered.length > 0)
  if (note !== null) return { hit: note, hint: null }
  const shape = scheduleShapeHitOf(walk, near, covered, x, y)
  return {
    hit: pulledLabelHitOf(walk.geometry, walk.sizes, x, y) ?? shape ?? statusLineHitOf(walk.geometry, x, y, walk.sizes) ?? parentTaskLinkHitOf(walk.geometry, x, y),
    hint: hintPastNotesOf(walk, shape, x, y),
  }
}

// Spec: GR-14, AR-5, LF-15, IMPS-1553, IMPS-1555
// Why: the snap reach is the tip's own reach (S-292), so a tip grabbed and dropped in place snaps back to its point;
// a tie keeps the earlier point of anchorSnapsOf's list (tasks before highlight boxes, then AT-167's order).
/** @purity pure */
export function anchorSnapAt(
  geometry: Pick<DrawnGeometry, 'tasks' | 'highlightBoxes'>,
  x: number,
  y: number,
  sizes: GrabSizes,
): AnchorSnap | null {
  const reach = sizes['S-292']
  let best: AnchorSnap | null = null
  let bestDistance = Number.POSITIVE_INFINITY
  for (const snap of anchorSnapsOf(geometry.tasks, geometry.highlightBoxes)) {
    if (!isNearPoint(x, y, snap.at, reach, reach)) continue
    const distance = Math.hypot(snap.at.x - x, snap.at.y - y)
    if (distance < bestDistance) {
      best = snap
      bestDistance = distance
    }
  }
  return best
}

export function itemAtPointer(geometry: DrawnGeometry, x: number, y: number, sizes: GrabSizes, resolving: 'hint', landed?: LandedLink): HintHolder | null
export function itemAtPointer(geometry: DrawnGeometry, x: number, y: number, sizes: GrabSizes, resolving?: 'press' | 'doubleClick', landed?: LandedLink): Hit | null
// Spec: IMPS-1521, IMPS-1522, IMPS-1523, IMPS-327
/** @purity pure */
export function itemAtPointer(
  geometry: DrawnGeometry,
  x: number,
  y: number,
  sizes: GrabSizes,
  resolving: PointerResolution = 'press',
  landed: LandedLink = null,
): Hit | HintHolder | null {
  if (resolving === 'doubleClick') {
    // Why: a comment box is drawn in front of the labels (ZO-9, ZO-5), so where it covers one it answers (MK-13).
    const label = commentBoxHitOf(geometry.commentBoxes, x, y, sizes) ?? labelHitOf(geometry, x, y)
    if (label !== null) return label
  }
  const answers = answersAtPointer(pointerWalkOf(geometry, sizes, landed), x, y)
  return resolving === 'hint' ? answers.hint : answers.hit
}

// <generated -- do not edit by hand>
// Single source of truth:
//   docs/spec/_source/settings.json (table T-206)
// Rebuild: npm run gen   ||   npm run gen:check fails on drift.
// Spec: T-206
const NOT_STORED_SIZES: {
  readonly 'S-250': number
  readonly 'S-251': number
  readonly 'S-252': number
  readonly 'S-253': number
  readonly 'S-254': number
  readonly 'S-255': number
  readonly 'S-256': number
  readonly 'S-257': number
  readonly 'S-258': number
  readonly 'S-259': number
  readonly 'S-260': number
  readonly 'S-261': number
  readonly 'S-262': number
  readonly 'S-263': number
  readonly 'S-264': number
  readonly 'S-265': number
  readonly 'S-266': number
  readonly 'S-267': number
  readonly 'S-268': number
  readonly 'S-269': number
  readonly 'S-270': number
  readonly 'S-271': number
  readonly 'S-272': number
  readonly 'S-273': number
  readonly 'S-274': number
  readonly 'S-275': number
  readonly 'S-276': number
  readonly 'S-277': number
  readonly 'S-278': number
  readonly 'S-279': number
  readonly 'S-280': number
  readonly 'S-281': number
  readonly 'S-282': number
  readonly 'S-283': number
  readonly 'S-284': number
  readonly 'S-285': number
  readonly 'S-286': number
  readonly 'S-287': number
  readonly 'S-288': number
  readonly 'S-289': number
  readonly 'S-290': number
  readonly 'S-137': number
  readonly 'S-230': number
  readonly 'S-293': number
  readonly 'S-291': number
  readonly 'S-292': number
  readonly 'S-363': number
} = {
  'S-250': 12,
  'S-251': 0,
  'S-252': 0,
  'S-253': 12,
  'S-254': 0,
  'S-255': 0,
  'S-256': 0,
  'S-257': 12,
  'S-258': 0,
  'S-259': 0,
  'S-260': 12,
  'S-261': 0,
  'S-262': 0,
  'S-263': 12,
  'S-264': 0,
  'S-265': 0,
  'S-266': 12,
  'S-267': 0,
  'S-268': 8,
  'S-269': 8,
  'S-270': 12,
  'S-271': 0,
  'S-272': 12,
  'S-273': 0,
  'S-274': 12,
  'S-275': 0,
  'S-276': 12,
  'S-277': 0,
  'S-278': 1.15,
  'S-279': 0,
  'S-280': 0,
  'S-281': 0,
  'S-282': 0,
  'S-283': 0,
  'S-284': 0,
  'S-285': 2,
  'S-286': 0,
  'S-287': 12,
  'S-288': 0,
  'S-289': 12,
  'S-290': 0,
  'S-137': 6,
  'S-230': 6,
  'S-293': 3,
  'S-291': 3,
  'S-292': 6,
  'S-363': 4,
}
// </generated>
