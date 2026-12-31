// File: ScheduleGeometry: the figures of one task: its shapes, label boxes, marker, resume icon, dummies and slope handles (FR-043).
// @unit      UF-144  (docs/spec/05-07-design.md, table T-075)
// @component ScheduleGeometry, layer layoutEngine (table T-062)
// @purity    pure

import { isCanvasElementVisible, isTimeOfDayVisibleOf, type DrawnSettings } from '../../document-model/document-settings/document-settings'
import {
  progressStatus,
  progressMarkerOf,
  textOfDay,
  workingDayWalkerOf,
  type CalendarDay,
  type Task,
  type WorkingDayWalker,
  actualLastDay,
  coveredDayReaderOf,
  startColumnDayOf,
} from '../../document-model/schedule/schedule'
import {
  DEFAULT_MILESTONE_GLYPH,
  NOT_STORED_LABEL_SIZES,
  assigneeAnchorOf,
  deadlineHeadHalfWidthOf,
  dummyBandOf,
  isThinLineShape,
  labelLayoutOf,
  labelReferenceOf,
  markerDiameterOf,
  outwardStartOf,
  xFromDay,
  type LabelLayout,
  type LabelReference,
  type MilestoneGlyph,
  type ShapeKind,
  type TaskPlacement,
} from '../schedule-layout/schedule-layout'
import { displayRatioOf, type ScreenRect } from '../screen-regions/screen-regions'
import { guidesOf } from './plan-actual-guides'
import milestoneShapes from './milestone-shapes.json' with { type: 'json' }
import {
  point,
  type BarGeometry,
  type DeadlineGeometry,
  type DummyGeometry,
  type GeometryInputs,
  type LabelPull,
  type MarkerGeometry,
  type MilestoneLayer,
  type MilestoneLayerRole,
  type Path,
  type PathSegment,
  type Point,
  type ResumeGeometry,
  type TaskGeometry,
} from './schedule-geometry'

// Spec: FD-1, FD-2, FD-3, IMPS-1909
/** @purity pure */
function slopedOutline(x0: number, x1: number, top: number, height: number,
                      startSlope: number, finishSlope: number): Path {
  const bottom = top + height
  return [
    point(x0, bottom),
    point(x1 - finishSlope, bottom),
    point(x1, top),
    point(x0 + startSlope, top),
  ]
}

// Spec: GA-7, GA-8, FD-4, FD-5
/** @purity pure */
function slopeHandlePoints(placed: TaskPlacement, planTop: number): readonly Point[] {
  return [
    point(placed.x + placed.startSlopePx, planTop),
    point(placed.x + placed.width - placed.finishSlopePx, planTop + placed.planHeight),
  ]
}

// Spec: LF-6
/** @purity pure */
function chevronNotch(width: number, height: number, settings: DrawnSettings): number {
  return Math.min(width * settings.chevronNotchOfWidth, height * settings.chevronNotchOfHeight)
}

// Spec: SH-2, FD-5
/** @purity pure */
function chevronOutline(x0: number, x1: number, top: number, height: number,
                        startNotch: number, endTip: number): Path {
  const middle = top + height / 2
  const bottom = top + height
  return [
    point(x0, top),
    point(x1 - endTip, top),
    point(x1, middle),
    point(x1 - endTip, bottom),
    point(x0, bottom),
    point(x0 + startNotch, middle),
  ]
}

interface SlopeEnds {
  readonly startSlope: number | null
  readonly finishSlope: number | null
}

const UNSET_SLOPE: SlopeEnds = { startSlope: null, finishSlope: null }

// Spec: FD-5, LF-6
// Trap: each end from its own slope; one slope must never reshape the other end (FD-5 MUST NOT).
/** @purity pure */
function chevronBarOf(placed: TaskPlacement, x0: number, x1: number, top: number, height: number,
                      slope: SlopeEnds, isActual: boolean, settings: DrawnSettings): BarGeometry {
  const planNotch = chevronNotch(placed.width, placed.planHeight, settings)
  const unsloped = isActual ? planNotch * settings.actualOfPlan : planNotch
  // Trap: null, never 0, takes the plain depth: a 0 end is drawn flat (FD-5).
  const startNotch = slope.startSlope ?? unsloped
  const endTip = slope.finishSlope ?? unsloped
  return { form: 'outline', points: chevronOutline(x0, x1, top, height, startNotch, endTip) }
}

/** @purity pure */
function regularCorners(
  center: Point,
  radius: number,
  count: number,
  startTurn: number,
): Path {
  const out: Point[] = []
  for (let step = 0; step < count; step += 1) {
    const turn = startTurn + step / count
    const angle = turn * 2 * Math.PI
    out.push(point(center.x + radius * Math.sin(angle), center.y - radius * Math.cos(angle)))
  }
  return out
}

interface UnitShape {
  readonly layers: readonly MilestoneLayer[]
  readonly outline: Path
}

interface ShapeSource {
  readonly role: string
  readonly d: string
  readonly rule?: string
}

// Why: flattened only for the hit and the boxes; fine enough that a pointer never finds a corner.
const CURVE_STEPS_PER_TURN = 48

const PATH_ARITY: Readonly<Record<string, number>> = { M: 2, L: 2, H: 1, V: 1, Q: 4, A: 7, Z: 0 }

/** @purity pure */
function segmentOf(command: string, values: readonly number[], at: Point): PathSegment {
  const [a = 0, b = 0, c = 0, d = 0, e = 0, f = 0, g = 0] = values
  switch (command) {
    case 'M':
      return { command: 'M', to: point(a, b) }
    case 'H':
      return { command: 'L', to: point(a, at.y) }
    case 'V':
      return { command: 'L', to: point(at.x, a) }
    case 'Q':
      return { command: 'Q', control: point(a, b), to: point(c, d) }
    case 'A':
      return { command: 'A', radiusX: a, radiusY: b, rotation: c, largeArc: d !== 0, sweep: e !== 0, to: point(f, g) }
    case 'Z':
      return { command: 'Z' }
    default:
      return { command: 'L', to: point(a, b) }
  }
}

/** @purity pure */
function pathSegmentsOf(data: string): readonly PathSegment[] {
  const tokens = data.match(/[A-Za-z]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g) ?? []
  const out: PathSegment[] = []
  let at = point(0, 0)
  let start = at
  let command = ''
  let index = 0
  while (index < tokens.length) {
    if (/[A-Za-z]/.test(tokens[index]!)) {
      command = tokens[index]!
      index += 1
    }
    const arity = PATH_ARITY[command]
    const values = tokens.slice(index, index + (arity ?? 0)).map(Number)
    if (arity === undefined || values.length !== arity || values.some(Number.isNaN)) {
      throw new Error(`milestone-shapes.json: cannot read "${command}" in "${data}"`)
    }
    index += arity
    const segment = segmentOf(command, values, at)
    out.push(...(segment.command === 'A' ? quarterArcs(at, segment) : [segment]))
    if (segment.command === 'Z') {
      at = start
      command = ''
    } else {
      at = segment.to
      if (segment.command === 'M') start = at
      if (segment.command === 'M') command = 'L'
    }
  }
  return out
}

/** @purity pure */
function sampled(steps: number, pointAt: (fraction: number) => Point): Point[] {
  const out: Point[] = []
  for (let step = 1; step <= steps; step += 1) out.push(pointAt(step / steps))
  return out
}

/** @purity pure */
function quadraticPoints(from: Point, curve: { readonly control: Point; readonly to: Point }): Point[] {
  return sampled(CURVE_STEPS_PER_TURN / 4, /** @purity pure */ (t) => {
    const u = 1 - t
    return point(
      u * u * from.x + 2 * u * t * curve.control.x + t * t * curve.to.x,
      u * u * from.y + 2 * u * t * curve.control.y + t * t * curve.to.y,
    )
  })
}

type ArcSegment = Extract<PathSegment, { command: 'A' }>

interface ArcFrame {
  readonly center: Point
  readonly rx: number
  readonly ry: number
  readonly cos: number
  readonly sin: number
  readonly first: number
  readonly swept: number
}

// Why: the endpoint-to-center conversion of the SVG arc, so the hit outline follows the drawn curve.
/** @purity pure */
function arcFrameOf(from: Point, arc: ArcSegment): ArcFrame {
  const turn = (arc.rotation * Math.PI) / 180
  const cos = Math.cos(turn)
  const sin = Math.sin(turn)
  const halfX = (from.x - arc.to.x) / 2
  const halfY = (from.y - arc.to.y) / 2
  const x1 = cos * halfX + sin * halfY
  const y1 = -sin * halfX + cos * halfY
  const grow = Math.max(1, Math.sqrt((x1 * x1) / arc.radiusX ** 2 + (y1 * y1) / arc.radiusY ** 2))
  const rx = Math.abs(arc.radiusX) * grow
  const ry = Math.abs(arc.radiusY) * grow
  const across = rx * rx * y1 * y1 + ry * ry * x1 * x1
  const reach = Math.sqrt(Math.max(0, (rx * rx * ry * ry - across) / across))
  const factor = arc.largeArc === arc.sweep ? -reach : reach
  const cx1 = (factor * rx * y1) / ry
  const cy1 = (-factor * ry * x1) / rx
  const first = Math.atan2((y1 - cy1) / ry, (x1 - cx1) / rx)
  let swept = Math.atan2((-y1 - cy1) / ry, (-x1 - cx1) / rx) - first
  if (arc.sweep && swept < 0) swept += 2 * Math.PI
  if (!arc.sweep && swept > 0) swept -= 2 * Math.PI
  const center = point(cos * cx1 - sin * cy1 + (from.x + arc.to.x) / 2, sin * cx1 + cos * cy1 + (from.y + arc.to.y) / 2)
  return { center, rx, ry, cos, sin, first, swept }
}

/** @purity pure */
function onArc(frame: ArcFrame, fraction: number): Point {
  const angle = frame.first + frame.swept * fraction
  const ex = frame.rx * Math.cos(angle)
  const ey = frame.ry * Math.sin(angle)
  return point(frame.cos * ex - frame.sin * ey + frame.center.x, frame.sin * ex + frame.cos * ey + frame.center.y)
}

/** @purity pure */
function arcPoints(from: Point, arc: ArcSegment): Point[] {
  const frame = arcFrameOf(from, arc)
  const steps = Math.max(1, Math.ceil((Math.abs(frame.swept) * CURVE_STEPS_PER_TURN) / (2 * Math.PI)))
  return sampled(steps, (fraction) => onArc(frame, fraction))
}

// Trap: a half arc bulges once its ends are rounded to the drawn grid (the radius lands under half the chord); quarters never do.
/** @purity pure */
function quarterArcs(from: Point, arc: ArcSegment): readonly ArcSegment[] {
  const frame = arcFrameOf(from, arc)
  const pieces = Math.max(1, Math.ceil(Math.abs(frame.swept) / (Math.PI / 2) - 1e-9))
  return sampled(pieces, (fraction) => onArc(frame, fraction)).map((to, index) => ({
    ...arc,
    radiusX: frame.rx,
    radiusY: frame.ry,
    largeArc: false,
    to: index === pieces - 1 ? arc.to : to,
  }))
}

/** @purity pure */
function ringsOf(segments: readonly PathSegment[]): Point[][] {
  const rings: Point[][] = []
  let ring: Point[] = []
  let at = point(0, 0)
  for (const segment of segments) {
    if (segment.command === 'Z') {
      at = ring[0] ?? at
      continue
    }
    if (segment.command === 'M') {
      ring = [segment.to]
      rings.push(ring)
    } else if (segment.command === 'Q') {
      ring.push(...quadraticPoints(at, segment))
    } else if (segment.command === 'A') {
      ring.push(...arcPoints(at, segment))
    } else {
      ring.push(segment.to)
    }
    at = segment.to
  }
  return rings
}

/** @purity pure */
function oriented(ring: readonly Point[], isPositive: boolean): Point[] {
  let twiceArea = 0
  for (let index = 0, back = ring.length - 1; index < ring.length; back = index, index += 1) {
    twiceArea += ring[back]!.x * ring[index]!.y - ring[index]!.x * ring[back]!.y
  }
  return twiceArea > 0 === isPositive ? [...ring] : [...ring].reverse()
}

// Spec: LF-18, HT-1
// Trap: each later ring is reached from the first ring's start and walked back, so the bridges cancel under non-zero.
/** @purity pure */
function joinedRings(rings: readonly (readonly Point[])[]): Path {
  const first = rings[0]
  if (first === undefined) return []
  const out: Point[] = [...first]
  for (const ring of rings.slice(1)) out.push(first[0]!, ...ring, ring[0]!)
  return out
}

// Why: bodies stay apart, each painted over the one behind it; a run of lines or dots is one element.
/** @purity pure */
function mergedLayers(layers: readonly MilestoneLayer[]): readonly MilestoneLayer[] {
  const out: MilestoneLayer[] = []
  for (const layer of layers) {
    const last = out[out.length - 1]
    if (last !== undefined && layer.role !== 'body' && last.role === layer.role && last.isEvenOddFill === layer.isEvenOddFill) {
      out[out.length - 1] = { ...last, segments: [...last.segments, ...layer.segments] }
    } else {
      out.push(layer)
    }
  }
  return out
}

// Why: keyed over the generated union, so a role figure F-044 adds or drops stops the build here.
const LAYER_ROLES: Readonly<Record<MilestoneLayerRole, true>> = { body: true, inner: true, dot: true, shade: true }

/** @purity pure */
function isLayerRole(role: string): role is MilestoneLayerRole {
  return Object.hasOwn(LAYER_ROLES, role)
}

// Spec: LF-18, F-044
// Trap: an even-odd body keeps its first ring and turns the others into holes; a nested island would be lost.
/** @purity pure */
function unitShapeOf(source: readonly ShapeSource[]): UnitShape {
  const layers = mergedLayers(source.map(/** @purity pure */ (one) => {
    if (!isLayerRole(one.role)) throw new Error(`milestone-shapes.json: unknown role "${one.role}"`)
    return { role: one.role, isEvenOddFill: one.rule === 'evenodd', segments: pathSegmentsOf(one.d) }
  }))
  const rings = layers
    .filter((layer) => layer.role === 'body')
    .flatMap((layer) => ringsOf(layer.segments).map((ring, index) => oriented(ring, !layer.isEvenOddFill || index === 0)))
  return { layers, outline: joinedRings(rings) }
}

const UNIT_SHAPES: ReadonlyMap<string, UnitShape> = new Map(
  milestoneShapes.shapes.map((shape) => [shape.glyph, unitShapeOf(shape.layers)]),
)

// Spec: LF-10, S-48
// Why: the star alone is built here, not read from F-044: S-48 is a document setting, and F-044 draws its default.
/** @purity pure */
function starShapeOf(innerOfOuter: number): UnitShape {
  const origin = point(0, 0)
  const outer = regularCorners(origin, 1, 5, 0)
  const waist = regularCorners(origin, innerOfOuter, 5, 0.1)
  const corners = outer.flatMap((one, step) => [one, waist[step]!])
  const ys = corners.map((one) => one.y)
  const lift = (Math.min(...ys) + Math.max(...ys)) / 2
  const ring = corners.map((one) => point(one.x, one.y - lift))
  const segments: PathSegment[] = ring.map((one, index) => ({ command: index === 0 ? 'M' : 'L', to: one }))
  segments.push({ command: 'Z' })
  return { layers: [{ role: 'body', isEvenOddFill: false, segments }], outline: ring }
}

/** @purity pure */
function shapeOfGlyph(glyph: MilestoneGlyph, starInnerOfOuter: number): UnitShape {
  if (glyph === 'star') return starShapeOf(starInnerOfOuter)
  const shape = UNIT_SHAPES.get(glyph) ?? UNIT_SHAPES.get('diamond')
  if (shape === undefined) throw new Error(`milestone-shapes.json: no shape for "${glyph}"`)
  return shape
}

/** @purity pure */
function placedPoint(one: Point, center: Point, half: number): Point {
  return point(center.x + half * one.x, center.y + half * one.y)
}

/** @purity pure */
function placedSegment(segment: PathSegment, center: Point, half: number): PathSegment {
  /** @purity pure */
  const at = (one: Point): Point => placedPoint(one, center, half)
  switch (segment.command) {
    case 'Z':
      return segment
    case 'Q':
      return { command: 'Q', control: at(segment.control), to: at(segment.to) }
    case 'A':
      return { ...segment, radiusX: segment.radiusX * half, radiusY: segment.radiusY * half, to: at(segment.to) }
    default:
      return { command: segment.command, to: at(segment.to) }
  }
}

// Spec: LF-10, LF-18, DM-4, IMPS-1323, IMPS-1881, FR-079
/** @purity pure */
function milestoneBarOf(center: Point, side: number, glyph: MilestoneGlyph,
                        starInnerOfOuter: number): BarGeometry {
  const unit = shapeOfGlyph(glyph, starInnerOfOuter)
  const half = side / 2
  return {
    form: 'outline',
    points: unit.outline.map((one) => placedPoint(one, center, half)),
    layers: unit.layers.map((layer) => ({
      role: layer.role,
      isEvenOddFill: layer.isEvenOddFill,
      segments: layer.segments.map((segment) => placedSegment(segment, center, half)),
    })),
  }
}

// Spec: XS-5, XS-6
// Trap: repeats lineBar's XS-5 head height and XS-5 dot size; change both together.
/** @purity pure */
function lineEndHalfHeight(kind: 'arrow' | 'dumbbell', settings: DrawnSettings): number {
  return (kind === 'arrow' ? settings.thinArrowHeadHeightPx : settings.spanDotSizePx) / 2
}

// Spec: LF-7, LF-8, XS-5, IMPS-1688, IMPS-1699, IMPS-1698
/** @purity pure */
function lineBar(kind: ShapeKind, x0: number, x1: number, middle: number,
                 settings: DrawnSettings): BarGeometry {
  const stroke = settings.thinStrokeWidthPx
  if (kind === 'arrow') {
    // Trap: the head's length is capped by the span, its height never is: XS-5 holds the tiers still.
    const length = Math.min(settings.thinArrowHeadLengthPx, (x1 - x0) * settings.arrowHeadOfSpan)
    const half = lineEndHalfHeight('arrow', settings)
    return {
      form: 'line',
      from: point(x0, middle),
      to: point(x1 - length, middle),
      strokeWidth: stroke,
      head: [
        point(x1, middle),
        point(x1 - length, middle - half),
        point(x1 - length, middle + half),
      ],
      dots: [],
    }
  }
  const radius = lineEndHalfHeight('dumbbell', settings)
  return {
    form: 'line',
    from: point(x0, middle),
    to: point(x1, middle),
    strokeWidth: stroke,
    head: null,
    dots: [{ at: point(x0, middle), radius }, { at: point(x1, middle), radius }],
  }
}

// Spec: IMPS-1701
// Why: a head or an end dot says "it ended here"; a suspended Task's actual line stops flat on the stop day.
/** @purity pure */
function stoppedWhileSuspended(task: Task, bar: BarGeometry): BarGeometry {
  const state = progressStatus(task)
  if (bar.form !== 'line' || (state !== 'suspendedWithResumeDate' && state !== 'suspendedWithoutResumeDate')) return bar
  const end = bar.head?.[0] ?? bar.dots[bar.dots.length - 1]?.at ?? bar.to
  return { ...bar, to: end, head: null, dots: bar.dots.slice(0, -1) }
}

// Spec: XS-4, XS-5, XS-6, XS-7, IMPS-1681, IMPS-1684, IMPS-1694, IMPS-1696
// Trap: shape-cross-sections.ts reserves the same three tiers (shapeHeightOf, labelLiftOf); change them together.
/** @purity pure */
export function thinTierMiddle(placed: TaskPlacement, settings: DrawnSettings,
                        isActual: boolean): number {
  const stroke = settings.thinStrokeWidthPx
  const planMiddle = placed.y + stroke / 2
  return isActual ? planMiddle + stroke + settings.actualGapPx : planMiddle
}

// Spec: IMPS-1879, DM-8, FR-160
/** @purity pure */
function barOf(inputs: GeometryInputs, placed: TaskPlacement, x0: number, x1: number,
               top: number, height: number, isActual: boolean): BarGeometry {
  const settings = inputs.settings
  const kind = placed.shapeKind
  if (kind === 'milestone') {
    return milestoneBarOf(point((x0 + x1) / 2, top + height / 2), height, placed.milestoneGlyph,
                          settings.starInnerOfOuter)
  }
  if (kind === 'arrow' || kind === 'dumbbell') {
    // Trap: the tier, never top + height / 2: XS-5 and XS-6 stack the two lines by their own edges.
    return lineBar(kind, x0, x1, thinTierMiddle(placed, settings, isActual), settings)
  }
  // Trap: read the plan's slopes off the placement, never clamp again: LC-6 judged the fit with these numbers.
  const slope: SlopeEnds = isActual
    ? UNSET_SLOPE
    : {
        startSlope: placed.isStartSlopeUnset ? null : placed.startSlopePx,
        finishSlope: placed.isFinishSlopeUnset ? null : placed.finishSlopePx,
      }
  if (kind === 'chevron') return chevronBarOf(placed, x0, x1, top, height, slope, isActual, settings)
  return { form: 'outline', points: slopedOutline(x0, x1, top, height, slope.startSlope ?? 0, slope.finishSlope ?? 0) }
}

// Spec: BL-2, T-012, LF-6, LF-7, LF-10
// Why: the current Task's shape without its slopes: a slope is the current Task's own data (FR-075), never the pre-change plan's.
// Trap: a point in time or a span follows the pre-change milestone flag; when the current shape is of the other kind, take that kind's default (SH-1, AT-101).
/** @purity pure */
export function baselineBarOf(placed: TaskPlacement, x0: number, x1: number, top: number, height: number,
                              isPointInTime: boolean, settings: DrawnSettings): BarGeometry {
  const isMilestoneShape = placed.shapeKind === 'milestone'
  if (isPointInTime) {
    const glyph = isMilestoneShape ? placed.milestoneGlyph : DEFAULT_MILESTONE_GLYPH
    return milestoneBarOf(point(x0, top + height / 2), height, glyph, settings.starInnerOfOuter)
  }
  const kind = isMilestoneShape ? 'rectangle' : placed.shapeKind
  if (kind === 'arrow' || kind === 'dumbbell') return lineBar(kind, x0, x1, top + height / 2, settings)
  if (kind === 'chevron') {
    const notch = chevronNotch(x1 - x0, height, settings)
    return { form: 'outline', points: chevronOutline(x0, x1, top, height, notch, notch) }
  }
  return { form: 'outline', points: slopedOutline(x0, x1, top, height, 0, 0) }
}

// Spec: IMPS-604, IMPS-624, IMPS-609
/** @purity pure */
function diagnosedSymbolOf(inputs: GeometryInputs, taskUid: number): 'DG-1' | 'DG-2' | 'DG-3' | undefined {
  const diagnostics = inputs.delayDiagnosis
  if (diagnostics === undefined || !diagnostics.isShown) return undefined
  return diagnostics.symbolByUid.get(taskUid)
}

// Spec: IMPS-1710
/** @purity pure */
function drawnReferenceOf(inputs: GeometryInputs, placed: TaskPlacement): LabelReference {
  const settings = inputs.settings
  const plan = { x: placed.x, width: placed.width }
  const slope = { startSlope: placed.startSlopePx, finishSlope: placed.finishSlopePx }
  if (!inputs.isActualVisible) return labelReferenceOf(placed.shapeKind, plan, slope, null, settings)
  const diameter = markerDiameterOf(placed.shapeKind, placed.labelFontSize, settings)
  const band = placed.actualX === null
    ? dummyBandOf(placed.shapeKind, plan, diameter, dummyAxisOf(inputs))
    : { x: placed.actualX, width: placed.actualWidth }
  return labelReferenceOf(placed.shapeKind, plan, slope, band, settings)
}

// Why: with no floor, T-273 gives the lead and the marker from the end it sets the name by (IMPS-2035).
/** @purity pure */
function drawnLabelLayoutOf(inputs: GeometryInputs, task: Task,
                            placed: TaskPlacement, isFloored = true): LabelLayout {
  const settings = inputs.settings
  const reference = drawnReferenceOf(inputs, placed)
  const diameter = markerDiameterOf(placed.shapeKind, placed.labelFontSize, settings)
  return labelLayoutOf(
    placed.shapeKind,
    isFloored ? reference : { ...reference, nameFloor: Number.NEGATIVE_INFINITY },
    placed.labelTextWidth,
    diameter,
    isCanvasElementVisible(settings, 'isProgressStatusMarkVisible'),
    outwardStartOf(reference.x + reference.width, task, placed.shapeKind, diameter),
    settings,
    // Why: a hidden plan diamond is not drawn, so it is not weighed (LP-7 reads "drawn" as IMPS-1716 does).
    inputs.isPlanVisible ? placed.x + placed.width : null,
  )
}

// Spec: XS-3, XS-4
/** @purity pure */
function labelTierMiddleOf(placed: TaskPlacement, settings: DrawnSettings): number {
  if (placed.shapeKind !== 'arrow' && placed.shapeKind !== 'dumbbell') {
    return placed.y + placed.planHeight / 2
  }
  return labelTopOf(settings, placed, placed.labelFontSize) + placed.labelFontSize / 2
}

// Spec: LF-11, XS-3, XS-4, NG-4, IMPS-487
/** @purity pure */
function markerOf(inputs: GeometryInputs, task: Task,
                  placed: TaskPlacement): MarkerGeometry | null {
  const settings = inputs.settings
  if (!isCanvasElementVisible(settings, 'isProgressStatusMarkVisible')) return null
  const markerLeft = drawnLabelLayoutOf(inputs, task, placed).markerLeft
  if (markerLeft === null) return null
  const radius = markerDiameterOf(placed.shapeKind, placed.labelFontSize, settings) / 2
  return {
    symbol: progressMarkerOf(task, inputs.statusDate, diagnosedSymbolOf(inputs, task.uid), coveredDayReaderOf(inputs.within)),
    center: point(markerLeft + radius, labelTierMiddleOf(placed, settings)),
    radius,
    // Why: the x of the edge the marker stands off (T-273); optional, so a hand-built geometry may omit it.
    standsOffX: markerLeft - settings.progressMarkerEdgeGapPx,
  }
}

// Spec: DA-1, DA-2, DA-3, DA-4, DA-5
// Trap: gate on no toggle, unlike markerOf: hiding the plan or the markers must not hide the deadline (DA-1).
/** @purity pure */
function deadlineOf(placed: TaskPlacement, settings: DrawnSettings): DeadlineGeometry | null {
  const x = placed.deadlineX
  if (x === null) return null
  const d = markerDiameterOf(placed.shapeKind, placed.labelFontSize, settings)
  const m = d * NOT_STORED_DEADLINE_MARK_SIZES['S-644']
  const top = isThinLineShape(placed.shapeKind) ? labelTierMiddleOf(placed, settings) - d / 2 : placed.y
  const tipY = top + m
  const headY = tipY - m * NOT_STORED_DEADLINE_MARK_SIZES['S-366']
  const head = deadlineHeadHalfWidthOf(d)
  const shaft = (m * NOT_STORED_DEADLINE_MARK_SIZES['S-367']) / 2
  return {
    outline: [
      point(x - shaft, top),
      point(x - shaft, headY),
      point(x - head, headY),
      point(x, tipY),
      point(x + head, headY),
      point(x + shaft, headY),
      point(x + shaft, top),
    ],
    // Trap: never labelHaloOfFont (S-34): the mark's edge has its own ratio (DA-3, BGQA60).
    haloWidth: m * NOT_STORED_DEADLINE_MARK_SIZES['S-645'],
  }
}

// Spec: IMPS-1730, IMPS-766, FR-158
// Why: with the time hidden the bar can end inside its last day's column (IMPS-2360), and the mark still stands on the next day.
/** @purity pure */
function undecidedResumeXOf(inputs: GeometryInputs, task: Task, stopX: number): number {
  const lastDay = isTimeOfDayVisibleOf(inputs.settings) ? null : actualLastDay(task, inputs.within)
  return lastDay === null ? stopX : xFromDay(inputs.layout, lastDay) + inputs.layout.pxPerDay
}

// Spec: LF-13, XS-10, XS-12, S-25, IMPS-1897, IMPS-1901, OR-2, IMPS-1689, IMPS-1702, IMPS-1729, IMPS-1730, IMPS-458, WT-5
/** @purity pure */
function resumeOf(inputs: GeometryInputs, task: Task, placed: TaskPlacement,
                  settings: DrawnSettings): ResumeGeometry {
  const diameter = markerDiameterOf(placed.shapeKind, placed.labelFontSize, settings)
  const resumeDay = startColumnDayOf(task, task.plannedResume, inputs.within)
  const undecided = resumeDay === null
  const side = diameter * (undecided ? settings.resumeScaleUndecided : 1)
  const stopX = placed.actualX === null ? placed.x : placed.actualX + placed.actualWidth
  const x = resumeDay === null ? undecidedResumeXOf(inputs, task, stopX) : xFromDay(inputs.layout, resumeDay)
  const middle = isThinLineShape(placed.shapeKind)
    ? thinTierMiddle(placed, settings, true)
    : labelTierMiddleOf(placed, settings)
  const arm = side * settings.resumeArmOfMarker
  const head = side * settings.resumeHeadOfMarker
  return {
    // Trap: the stem follows `side`; an undecided resume shrinks the icon by S-25, GA-20 keeps `box` at the diameter.
    arm: [point(x, middle + side / 2), point(x, middle), point(x + arm, middle)],
    head: [
      point(x + arm, middle - head),
      point(x + arm + head, middle),
      point(x + arm, middle + head),
    ],
    box: { x, y: middle - diameter / 2, width: diameter, height: diameter },
    dash: undecided ? [] : [point(stopX, middle), point(x, middle)],
    isUndecided: undecided,
  }
}

// Spec: DM-3, FR-158
/** @purity pure */
function dummyAxisOf(inputs: GeometryInputs): { readonly pxPerDay: number; readonly isTimeOfDayVisible: boolean } {
  return { pxPerDay: inputs.layout.pxPerDay, isTimeOfDayVisible: isTimeOfDayVisibleOf(inputs.settings) }
}

// Spec: IMPS-446
// Why: the last day the writer puts (edit-task.ts), not the half-open end: a one-day dummy ends on its own day (JDG-15).
/** @purity pure */
function dummyLastDayOf(inputs: Omit<GeometryInputs, 'dummyEndByFrom'>, walker: WorkingDayWalker, from: CalendarDay): CalendarDay {
  return walker.lastDayForLength(from, inputs.settings.actualInitialWorkingDays)
}

// Spec: IMPS-446, DM-2, IMPS-2081
// Why: the last day of every dummy dummiesOf reaches, made once before the first Task is drawn (RVF-46); the test is
// dummiesOf's own, so no Task meets a walk it did not meet before.
// Trap: keyed by textOfDay, since two equal CalendarDay records are not one Map key.
/** @purity pure */
export function dummyEndsByFromOf(inputs: Omit<GeometryInputs, 'dummyEndByFrom'>): ReadonlyMap<string, CalendarDay> {
  const ends = new Map<string, CalendarDay>()
  if (!inputs.isActualVisible || isTimeOfDayVisibleOf(inputs.settings)) return ends
  const walker = workingDayWalkerOf(inputs.within)
  for (const placed of inputs.layout.placements) {
    if (placed.actualX !== null || placed.actualPlacement === 'sideways') continue
    const task = inputs.taskByUid.get(placed.taskUid)
    const from = task === undefined ? null : startColumnDayOf(task, task.start, inputs.within)
    if (from !== null && !ends.has(textOfDay(from))) ends.set(textOfDay(from), dummyLastDayOf(inputs, walker, from))
  }
  return ends
}

// Spec: IMPS-446
/** @purity pure */
function dummyEndOf(inputs: GeometryInputs, from: CalendarDay): CalendarDay {
  return inputs.dummyEndByFrom.get(textOfDay(from)) ?? dummyLastDayOf(inputs, workingDayWalkerOf(inputs.within), from)
}

// Spec: DM-14, DM-2, DM-7, IMPS-435, IMPS-442, IMPS-444, IMPS-445, T-240, NG-2, IMPS-430, IMPS-1708, DM-9
/** @purity pure */
function dummiesOf(inputs: GeometryInputs, task: Task, placed: TaskPlacement,
                   actualHeight: number): readonly DummyGeometry[] {
  // Trap: empties only what is drawn and grabbed; the room stays in the layout's dummyReach (DM-14, FR-049).
  if (!inputs.isActualVisible || placed.actualX !== null) return []
  // Why: the plan start itself, not the working day after it: the mark stands where the actual would start (DM-1).
  const from = startColumnDayOf(task, task.start, inputs.within)
  if (from === null) return []
  const diameter = markerDiameterOf(placed.shapeKind, placed.labelFontSize, inputs.settings)
  const drawn = dummyBandOf(placed.shapeKind, { x: placed.x, width: placed.width }, diameter, dummyAxisOf(inputs))
  const fromX = drawn.x
  const planMiddle = placed.y + placed.planHeight / 2

  if (placed.actualPlacement === 'sideways') {
    // Why: the same box and barOf call as a same-day actual milestone in taskGeometryOf (DM-12, FR-043).
    const side = actualHeight
    const ink: ScreenRect = {
      x: fromX - side / 2,
      y: planMiddle - side / 2,
      width: side,
      height: side,
    }
    const figure = barOf(inputs, placed, ink.x, ink.x + side, ink.y, side, true)
    return [{ grab: 'GA-17', at: point(fromX, planMiddle), ink, figure }]
  }

  const width = drawn.width
  const thin = isThinLineShape(placed.shapeKind)
  const band = thin ? inputs.settings.thinStrokeWidthPx : actualHeight
  // Trap: the band follows actualPlacement (LF-9); the plan's mid-line would put an SH-3 / SH-4 dummy on the plan line.
  const middle = thin
    ? thinTierMiddle(placed, inputs.settings, true)
    : planMiddle
  const top = middle - band / 2
  // Trap: every dummy of one Task shares this ink; item-hit-area.ts reads the first one only.
  const ink: ScreenRect = { x: fromX, y: top, width, height: band }
  // Why: one barOf call shared by both dummies: the mark is a one-day actual's shape (DM-2, DM-4).
  const figure = barOf(inputs, placed, fromX, fromX + width, top, band, true)
  // Why: with time of day shown the dummy's actual ends where the mark does (DM-2, JDG-2108); without, on its last day.
  const endX = isTimeOfDayVisibleOf(inputs.settings) ? fromX + width : xFromDay(inputs.layout, dummyEndOf(inputs, from))
  return [
    { grab: thin ? 'GA-21' : 'GA-5', at: point(fromX, middle), ink, figure },
    { grab: thin ? 'GA-22' : 'GA-6', at: point(endX, middle), ink, figure },
  ]
}

// Spec: T-012, OC-10, XS-4, DS-3, IMPS-1681, IMPS-1695, IMPS-1883, IMPS-1884, IMPS-1885
/** @purity pure */
function labelTopOf(settings: DrawnSettings, placed: TaskPlacement, height: number): number {
  if (!isThinLineShape(placed.shapeKind)) return placed.y + (placed.height - height) / 2
  const lift = NOT_STORED_LABEL_SIZES['S-196'] * displayRatioOf(settings)
  return placed.y - lift - height
}

// Spec: GR-10, LC-6, LP-1, LP-3
// Trap: use placed.labelFontSize, never a fresh formula: LC-5 measured with it, and FR-094's floors disagree.
/** @purity pure */
function labelBoxOf(inputs: GeometryInputs, task: Task, placed: TaskPlacement): ScreenRect | null {
  if (placed.label === '') return null
  const height = placed.labelFontSize
  return {
    x: drawnLabelLayoutOf(inputs, task, placed).nameX,
    y: labelTopOf(inputs.settings, placed, height),
    width: placed.labelTextWidth,
    height,
  }
}

// Spec: OC-2, FR-090, XS-3, XS-4, XS-8, SH-5, F-024, IMPS-1714, IMPS-1715, IMPS-1716, IMPS-1718, IMPS-926, IMPS-927, IMPS-924, S-227, IMPS-2106
/** @purity pure */
function outsideLabelBoxOf(inputs: GeometryInputs, placed: TaskPlacement): ScreenRect | null {
  if (placed.outsideLabel === '') return null
  const settings = inputs.settings
  const height = placed.labelFontSize
  const width = placed.outsideLabelWidth
  const drawnStart = inputs.isActualVisible && placed.actualX !== null
    ? Math.min(placed.x, placed.actualX)
    : placed.x
  // Why: a hidden plan diamond is not drawn, so it is not weighed (IMPS-1716 reads "drawn" as IMPS-1715 does).
  const anchor = assigneeAnchorOf(
    placed.shapeKind,
    drawnReferenceOf(inputs, placed),
    drawnStart,
    inputs.isPlanVisible ? placed.x : null,
  )
  return {
    x: anchor - settings.assigneeLabelGapPx - (height * settings.labelHaloOfFont) / 2 - width,
    y: labelTierMiddleOf(placed, settings) - height / 2,
    width,
    height,
  }
}

// Spec: IMPS-2034, IMPS-2037, IMPS-1709
/** @purity pure */
function drawnShapeEndOf(inputs: GeometryInputs, placed: TaskPlacement, dummies: readonly DummyGeometry[],
                         reference: LabelReference): number {
  const ends: number[] = []
  for (const { ink } of dummies) ends.push(ink.x + ink.width)
  if (inputs.isPlanVisible) ends.push(placed.x + placed.width)
  if (inputs.isActualVisible && placed.actualX !== null) {
    const side = placed.planHeight * inputs.settings.actualOfPlan
    ends.push(placed.actualPlacement === 'sideways' ? placed.actualX + side / 2 : placed.actualX + placed.actualWidth)
  }
  return ends.length === 0 ? reference.x + reference.width : Math.max(...ends)
}

// Spec: IMPS-2034, IMPS-2035, IMPS-2042, IMPS-2043, LP-1, LP-2, LP-3, LP-4, LP-5, LP-6, XS-3, XS-4, S-646
/** @purity pure */
function labelPullOf(inputs: GeometryInputs, task: Task, placed: TaskPlacement,
                     assigneeLabel: ScreenRect | null, dummies: readonly DummyGeometry[]): LabelPull | null {
  // Why: a milestone is a point, gone with its label once outside (IMPS-2042).
  if (placed.shapeKind === 'milestone') return null
  const unfloored = drawnLabelLayoutOf(inputs, task, placed, false)
  const { settings } = inputs
  const diameter = markerDiameterOf(placed.shapeKind, placed.labelFontSize, settings)
  const reference = drawnReferenceOf(inputs, placed)
  const isInside = isThinLineShape(placed.shapeKind) || unfloored.isFitting
  const anchor = isInside ? reference.x : reference.x + reference.width
  const markWidth = diameter * NOT_STORED_PULLED_NAME_MARK_SIZES['S-646']
  return {
    anchor,
    referenceStart: reference.x,
    drawnEnd: drawnShapeEndOf(inputs, placed, dummies, reference),
    nameFloor: isInside ? reference.nameFloor : Number.NEGATIVE_INFINITY,
    lead: unfloored.nameX - anchor,
    markerOffset: unfloored.markerLeft === null ? null : unfloored.markerLeft - anchor,
    assigneeLeft: assigneeLabel === null ? null : assigneeLabel.x,
    assigneeRoom: assigneeLabel === null ? 0 : assigneeLabel.width + settings.assigneeLabelGapPx + (placed.labelFontSize * settings.labelHaloOfFont) / 2,
    // Trap: the mark and S-32 count while the mark is not drawn too, or the label jumps where it appears (IMPS-2034).
    offset: settings.labelPadPx + markWidth + settings.labelGapPx,
    mark: { inset: settings.labelPadPx, width: markWidth, height: diameter, middleY: labelTierMiddleOf(placed, settings) },
  }
}

// Spec: LF-9, NG-2, IMPS-398, XS-2, XS-9
/** @purity pure */
function actualBarOf(inputs: GeometryInputs, task: Task, placed: TaskPlacement, actualHeight: number): BarGeometry | null {
  if (!inputs.isActualVisible || placed.actualX === null) return null
  const planTop = placed.y
  const x0 = placed.actualX
  if (placed.actualPlacement === 'sideways') {
    const side = placed.planHeight * inputs.settings.actualOfPlan
    const top = planTop + (placed.planHeight - side) / 2
    return barOf(inputs, placed, x0 - side / 2, x0 + side / 2, top, side, true)
  }
  const top = placed.actualPlacement === 'inside'
    ? planTop + (placed.planHeight - actualHeight) / 2
    : planTop + placed.planHeight + inputs.settings.actualGapPx
  return stoppedWhileSuspended(task, barOf(inputs, placed, x0, x0 + placed.actualWidth, top, actualHeight, true))
}

// Spec: LF-9, SWS-4, NG-1, NG-2, NG-5, NG-9, IMPS-398, IMPS-1661, IMPS-1674, IMPS-1709, IMPS-1728, IMPS-1731, IMPS-1738, XS-1, XS-2, XS-9, IMPS-1620, IMPS-456, IMPS-866, IMPS-1888
/** @purity pure */
export function taskGeometryOf(inputs: GeometryInputs, task: Task, placed: TaskPlacement): TaskGeometry {
  const settings = inputs.settings
  const actualHeight = placed.planHeight * settings.actualOfPlan
  const planTop = placed.y

  const plan = inputs.isPlanVisible
    ? barOf(inputs, placed, placed.x, placed.x + placed.width, planTop, placed.planHeight, false)
    : null

  const actual = actualBarOf(inputs, task, placed, actualHeight)

  const dummies = dummiesOf(inputs, task, placed, actualHeight)
  const marker = markerOf(inputs, task, placed)
  const assigneeLabel = outsideLabelBoxOf(inputs, placed)
  const state = progressStatus(task)
  const suspended = state === 'suspendedWithResumeDate' || state === 'suspendedWithoutResumeDate'

  return {
    taskUid: placed.taskUid,
    shapeKind: placed.shapeKind,
    plan,
    actual,
    milestoneFigure:
      placed.shapeKind === 'milestone'
        ? barOf(inputs, placed, placed.x, placed.x + placed.width, planTop, placed.planHeight, true)
        : null,
    isPlanOnOneDay: placed.isPlanOnOneDay,
    guides: guidesOf(inputs, task, placed, actualHeight, actual),
    marker,
    // Why: follows the state, not the symbol: a late suspended Task shows PM-4 and is still suspended.
    resume:
      marker !== null && suspended && inputs.isActualVisible && placed.shapeKind !== 'milestone'
        ? resumeOf(inputs, task, placed, settings)
        : null,
    dummies,
    // Trap: gate on the selection here, not only when drawing: itemAtPointer asks GA-7 / GA-8 of every Task
    // before GA-1 / GA-2, so handles on an unselected Task swallow a neighbor's plan-bar end.
    slopeHandles:
      placed.actualPlacement === 'inside' && inputs.selectedTaskUids.has(placed.taskUid)
        ? slopeHandlePoints(placed, planTop)
        : [],
    label: labelBoxOf(inputs, task, placed),
    assigneeLabel,
    deadline: deadlineOf(placed, settings),
    labelPull: labelPullOf(inputs, task, placed, assigneeLabel, dummies),
  }
}

// <generated -- do not edit by hand>
// Single source of truth:
//   docs/spec/_source/settings.json (table T-206)
// Rebuild: npm run gen   ||   npm run gen:check fails on drift.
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

// Spec: T-206
const NOT_STORED_PULLED_NAME_MARK_SIZES: {
  readonly 'S-646': number
} = {
  'S-646': 0.5,
}
// </generated>
