// File: ItemHitArea: the grab regions of a drawn Task, built only for the Tasks near the point (T-266, IMPS-2078).
// @unit      UF-255  (docs/spec/05-07-design.md, table T-075)
// @component ItemHitArea, layer layoutEngine (table T-062)
// @purity    pure

import type { BarGeometry, DrawnGeometry, Point, TaskGeometry } from '../schedule-geometry/schedule-geometry'
import type { ScreenRect } from '../screen-regions/screen-regions'
import {
  acrossOf,
  bandOfBar,
  bottomOf,
  boxOfMarker,
  boxOfPath,
  centerOf,
  cutCovers,
  cutRect,
  downOf,
  drawnOfBar,
  grown,
  isInsideOutline,
  isInsideRect,
  isScrolling,
  merged,
  rectOfSpans,
  rightOf,
  type BandCut,
  type Drawn,
  type GrabArea,
  type GrabSizes,
  type Region,
  type Span,
  type TypeName,
} from './item-hit-area'

type ShapeFamily = 'bar' | 'line' | 'milestone'

/** @purity pure */
function familyOf(kind: TaskGeometry['shapeKind']): ShapeFamily {
  if (kind === 'milestone') return 'milestone'
  return kind === 'arrow' || kind === 'dumbbell' ? 'line' : 'bar'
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
export function verticalDistanceOf(shape: TaskShape, y: number): number {
  let nearest = Number.POSITIVE_INFINITY
  for (const one of shape.drawn) {
    nearest = Math.min(nearest, Math.max(one.band.y - y, y - bottomOf(one.band), 0))
  }
  return nearest
}

type RegionSeed = {
  readonly grab: GrabArea
  readonly type: TypeName
  readonly taskUid: number
  readonly anchorX: number
  readonly isFinishSide?: true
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
function slopeRegionsOf(shape: TaskShape, sizes: GrabSizes): readonly (Region | null)[] {
  const uid = shape.task.taskUid
  const rows: readonly (readonly ['GA-7' | 'GA-8', number])[] = [
    ['GA-7', sizes['S-268']],
    ['GA-8', sizes['S-269']],
  ]
  return rows.map(/** @purity pure */ ([grab, side], index) => {
    const at = shape.task.slopeHandles[index]
    if (at === undefined) return null
    return taskRegion(
      { grab, type: 'slope', taskUid: uid, anchorX: at.x },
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
export function regionsOfTask(shape: TaskShape, sizes: GrabSizes): readonly (Region | null)[] {
  return [
    ...slopeRegionsOf(shape, sizes),
    markerRegionOf(shape, sizes),
    resumeRegionOf(shape, sizes),
    ...dummyRegionsOf(shape, sizes),
    ...actualRegionsOf(shape, sizes),
    ...planRegionsOf(shape, sizes),
    bodyRegionOf(shape),
  ]
}

/** @purity pure */
export function cutShape(shape: TaskShape, cut: BandCut): TaskShape {
  if (!isScrolling(cut, shape.task.taskUid)) return shape
  return {
    ...shape,
    markerBox: cutRect(shape.markerBox, cut, true),
    resumeBox: cutRect(shape.resumeBox, cut, true),
    drawn: shape.drawn.map((one) => cutCovers(one, cut, true)),
  }
}

// Spec: IMPS-2078, IMPS-1609
// Why: each region regionsOfTask makes stands within one box of the shape grown by the widest grab size -- a milestone's
// plan reaches S-278 of its width (GA-15), the marker reaches where it stands off (GA-18); near none, it claims nothing.
/** @purity pure */
function isShapeNear(shape: TaskShape, x: number, y: number, sizes: GrabSizes, reach: number): boolean {
  const plan = shape.planBand
  const widen = plan === null || shape.family !== 'milestone' ? 0 : (plan.width * Math.max(0, sizes['S-278'] - 1)) / 2
  const marker = shape.markerBox
  const standsOff = shape.task.marker?.standsOffX ?? null
  const boxes = [plan === null ? null : grown(plan, widen, 0), shape.actualBand, shape.dummyInk, shape.resumeBox,
    marker === null || standsOff === null ? marker : merged(marker, { x: standsOff, y: marker.y, width: 0, height: marker.height }),
    ...shape.task.slopeHandles.map(/** @purity pure */ (one) => ({ x: one.x, y: one.y, width: 0, height: 0 }))]
  return boxes.some(/** @purity pure */ (box) => box !== null && isInsideRect(x, y, grown(box, reach, reach)))
}

// Spec: IMPS-2078, IMPS-2074
// Why: the spans ScheduleGeometry sorted by top, each moved by its own vertical shift; a span that misses the point's
// y by more than the reach holds no region there. In the geometry's own order, so a tie keeps the Task met first.
// Trap: a geometry whose Tasks no longer match the spans one to one (a hand-built one) is read whole.
/** @purity pure */
function nearIndexesOf(geometry: DrawnGeometry, y: number, reach: number): readonly number[] {
  const order = geometry.taskOrder ?? []
  if (order.reduce(/** @purity pure */ (sum, one) => sum + one.index.spans.length, 0) !== geometry.tasks.length) {
    return geometry.tasks.map(/** @purity pure */ (_, at) => at)
  }
  const out: number[] = []
  for (const { index, shiftY } of order) {
    const low = y - reach - shiftY
    const high = y + reach - shiftY
    let from = 0
    let to = index.spans.length
    while (from < to) {
      const middle = (from + to) >> 1
      if (index.spans[middle]!.top < low - index.tallest) from = middle + 1
      else to = middle
    }
    for (let at = from; at < index.spans.length && index.spans[at]!.top <= high; at += 1) {
      if (index.spans[at]!.bottom >= low) out.push(index.spans[at]!.at)
    }
  }
  return out.sort(/** @purity pure */ (one, other) => one - other)
}

export type NearTasks = { readonly shapes: readonly TaskShape[]; readonly regions: readonly Region[] }

// Spec: IMPS-2078, IMPS-1493
/** @purity pure */
export function nearTasksOf(geometry: DrawnGeometry, sizes: GrabSizes, reach: number, x: number, y: number): NearTasks {
  const cut = geometry.pinnedBand ?? null
  const shapes: TaskShape[] = []
  const regions: Region[] = []
  for (const at of nearIndexesOf(geometry, y, reach)) {
    const task = geometry.tasks[at]!
    const shape = shapeOf(task)
    if (!isShapeNear(shape, x, y, sizes, reach)) continue
    const isCut = isScrolling(cut, task.taskUid)
    shapes.push(cutShape(shape, cut))
    for (const one of regionsOfTask(shape, sizes)) if (one !== null) regions.push(cutCovers(one, cut, isCut))
  }
  return { shapes, regions }
}
