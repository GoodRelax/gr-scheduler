// File: SvgRenderer: the figures drawn for each Task, and the dependency lines between Tasks.
// @unit      UF-81   (docs/spec/05-07-design.md, table T-075)
// @component SvgRenderer, layer Adapter (table T-062)
// @purity    pure

import {
  SETTINGS_CONSTANTS,
  isCanvasElementVisible,
  type DrawnSettings,
} from '../../entity/document-model/document-settings/document-settings'
import type { TaskStyle } from '../../entity/document-model/schedule/schedule'
import type { Hit } from '../../entity/layout-engine/item-hit-area/item-hit-area'
import {
  arrowHeadOf,
  isLinkInBand,
  type BarGeometry,
  type MarkerGeometry,
  type Path,
  type Point,
  type DrawnGeometry,
} from '../../entity/layout-engine/schedule-geometry/schedule-geometry'
import {
  NOT_STORED_LABEL_SIZES,
  unnamedOutlineWidthOf,
  type ScheduleLayout,
} from '../../entity/layout-engine/schedule-layout/schedule-layout'
import type { ScreenRect } from '../../entity/layout-engine/screen-regions/screen-regions'
import {
  NOT_STORED_DELAY_MARK_SIZES,
  NOT_STORED_DEPENDENCY_SIZES,
  NOT_STORED_NAME_LABEL_WEIGHT,
  bandBaselineYOf,
  boxOfPoints,
  emphasizedWidthOf,
  escaped,
  figureKey,
  pointsOf,
  rounded,
  selectionFrameSvg,
  typefaceAttribute,
  type ChosenColor,
  type SchedulePicture,
  type ViewerValues,
} from './svg-renderer'

type Placed = ScheduleLayout['placements'][number]

type MarkerStroke = Pick<DrawnSettings, 'markerStroke'>
type BaselineOutline = DrawnGeometry['baselineOutlines'][number]
type TaskGeometry = DrawnGeometry['tasks'][number]
type DeadlineGeometry = NonNullable<TaskGeometry['deadline']>
type MilestoneLayer = NonNullable<Extract<BarGeometry, { readonly form: 'outline' }>['layers']>[number]
type PathSegment = MilestoneLayer['segments'][number]

export interface TaskFiguresInput {
  readonly geometry: DrawnGeometry
  readonly settings: DrawnSettings
  readonly picture: SchedulePicture
  readonly themed: (specTableRowId: string) => string
  readonly chosen: ChosenColor
  readonly placedOf: ReadonlyMap<number, Placed>
  readonly visualOf: ReadonlyMap<number, TaskStyle>
  readonly selected: ReadonlySet<number>
  readonly selectedLinks: ReadonlySet<string>
  readonly landingLink: string | null
  readonly pointerOnDummyTaskUid: number | null
  readonly pointerOnMarkerTaskUid: number | null
  readonly isOffScreenSkipped: boolean
  readonly drawnFrom: number
  readonly drawnTo: number
  readonly drawnLeftOf: number
  readonly drawnRightOf: number
}

export interface TaskFigureParts {
  readonly planParts: readonly string[]
  readonly guideParts: readonly string[]
  readonly actualParts: readonly string[]
  readonly markerParts: readonly string[]
  readonly labelParts: readonly string[]
  readonly planPartsPinned: readonly string[]
  readonly guidePartsPinned: readonly string[]
  readonly actualPartsPinned: readonly string[]
  readonly markerPartsPinned: readonly string[]
  readonly labelPartsPinned: readonly string[]
  readonly deadlineParts: readonly string[]
  readonly deadlinePartsPinned: readonly string[]
  readonly haloCuts: readonly HaloCut[]
  readonly handleParts: readonly string[]
  readonly selectionParts: readonly string[]
  readonly endOutlineParts: readonly string[]
}

export interface BaselineOutlineParts {
  readonly baselineParts: readonly string[]
  readonly baselinePartsPinned: readonly string[]
}

export interface DependencyLinksInput {
  readonly geometry: DrawnGeometry
  readonly settings: DrawnSettings
  readonly themed: (specTableRowId: string) => string
  readonly selectedLinks: ReadonlySet<string>
  readonly landingLink: string | null
  readonly haloCuts: readonly HaloCut[]
  readonly arrowId: string
  readonly dependencyHaloMaskId: string
  readonly width: number
  readonly height: number
  readonly isOffScreenSkipped: boolean
  readonly drawnFrom: number
  readonly drawnTo: number
  readonly drawnLeftOf: number
  readonly drawnRightOf: number
}

export interface DependencyLinkParts {
  readonly defsParts: readonly string[]
  readonly linkParts: readonly string[]
  readonly pinnedLinkParts: readonly string[]
  // Why: the selected line's own ink goes to ZO-10, in front of the labels; its halo stays in linkParts (ZO-4).
  readonly selectedLinkParts: readonly string[]; readonly pinnedSelectedLinkParts: readonly string[]
}

interface Paint {
  readonly stroke: string
  readonly fill: string
  readonly strokeWidth: number
}

/** @purity pure */
function cornersOfBar(bar: BarGeometry): Path {
  if (bar.form === 'outline') return bar.points
  const out = [bar.from, bar.to, ...(bar.head ?? [])]
  for (const dot of bar.dots) {
    out.push({ x: dot.at.x - dot.radius, y: dot.at.y - dot.radius })
    out.push({ x: dot.at.x + dot.radius, y: dot.at.y + dot.radius })
  }
  return out
}

// Why: the box a halo is not laid on, kept as numbers so each halo's mask takes only the boxes that meet it.
export interface HaloCut {
  readonly box: ScreenRect
  readonly key: string
}

// Spec: FR-009, HT-1, IMPS-380
// Why: the ink, not the corners: the outline's or the line's stroke reaches half its width past them (CR-684 X-2).
/** @purity pure */
function haloCutOf(bar: BarGeometry | null, outlineWidth: number, key: string): readonly HaloCut[] {
  const box = bar === null ? null : boxOfPoints(cornersOfBar(bar))
  if (bar === null || box === null) return []
  const half = (bar.form === 'outline' ? outlineWidth : bar.strokeWidth) / 2
  return [{ box: { x: box.x - half, y: box.y - half, width: box.width + half * 2, height: box.height + half * 2 }, key }]
}

/** @purity pure */
function barMaskRectSvg(box: ScreenRect, key: string): string {
  return (
    `<rect x="${rounded(box.x)}" y="${rounded(box.y)}"` +
    ` width="${rounded(box.width)}" height="${rounded(box.height)}" fill="black"` +
    `${figureKey(key)}/>`
  )
}

// Spec: FR-007, CV-6
// Why: the chosen values arrive already drawn for the theme and monochrome (CV-7); null keeps the theme's.
/** @purity pure */
function paintOf(
  chosenStroke: string | null,
  chosenFill: string | null,
  themedStroke: string,
  themedFill: string,
  strokeWidth: number,
): Paint {
  return {
    stroke: chosenStroke ?? themedStroke,
    fill: chosenFill ?? themedFill,
    strokeWidth,
  }
}

// Spec: ZO-13, DA-2, DA-3
/** @purity pure */
function deadlineSvg(deadline: DeadlineGeometry, themed: (specTableRowId: string) => string, key: string): string {
  return (
    `<polygon points="${pointsOf(deadline.outline)}" fill="${themed('S-364')}"` +
    ` stroke="${themed('S-146')}" stroke-width="${rounded(deadline.haloWidth)}"` +
    ` paint-order="stroke"${figureKey(key)}/>`
  )
}

/** @purity pure */
export function barBoxOf(placed: Placed): ScreenRect {
  const left = placed.actualX === null ? placed.x : Math.min(placed.x, placed.actualX)
  const right =
    placed.actualX === null
      ? placed.x + placed.width
      : Math.max(placed.x + placed.width, placed.actualX + placed.actualWidth)
  return { x: left, y: placed.y, width: right - left, height: placed.height }
}

// Spec: DA-7
/** @purity pure */
export function isCulled(box: ScreenRect | null, input: Pick<TaskFiguresInput,
  'isOffScreenSkipped' | 'drawnFrom' | 'drawnTo' | 'drawnLeftOf' | 'drawnRightOf'>): boolean {
  if (!input.isOffScreenSkipped || box === null) return false
  return (
    box.y + box.height < input.drawnFrom ||
    box.y > input.drawnTo ||
    box.x + box.width < input.drawnLeftOf ||
    box.x > input.drawnRightOf
  )
}

// Spec: IMPS-493, IMPS-494, IMPS-495, IMPS-505, IMPS-614
/** @purity pure */
function markColorsOf(
  symbol: MarkerGeometry['symbol'],
  themed: (specTableRowId: string) => string,
): { readonly ground: string; readonly ink: string } {
  switch (symbol) {
    case 'PM-4':
      return { ground: themed('S-326'), ink: themed('S-327') }
    case 'DG-1':
      return { ground: themed('S-389'), ink: themed('S-390') }
    case 'DG-2':
      return { ground: themed('S-387'), ink: themed('S-388') }
    case 'DG-3':
      return { ground: themed('S-385'), ink: themed('S-386') }
    default:
      return { ground: themed('S-162'), ink: themed('S-161') }
  }
}

// Spec: IMPS-498
/** @purity pure */
function markDotSvg(x: number, marker: MarkerGeometry, ink: string, named: string): string {
  const r = marker.radius * NOT_STORED_DELAY_MARK_SIZES['S-341']
  return (
    `<circle cx="${rounded(x)}" cy="${rounded(marker.center.y + r * NOT_STORED_DELAY_MARK_SIZES['S-330'])}"` +
    ` r="${rounded(marker.radius * NOT_STORED_DELAY_MARK_SIZES['S-331'])}" fill="${ink}"${named}/>`
  )
}

// Spec: IMPS-497, IMPS-498
/** @purity pure */
function bangSvg(x: number, marker: MarkerGeometry, ink: string, settings: MarkerStroke, named: string): string {
  const r = marker.radius * NOT_STORED_DELAY_MARK_SIZES['S-341']
  return (
    `<line x1="${rounded(x)}" y1="${rounded(marker.center.y - r)}` +
    `" x2="${rounded(x)}" y2="${rounded(marker.center.y + r * NOT_STORED_DELAY_MARK_SIZES['S-329'])}"` +
    ` stroke="${ink}" stroke-width="${rounded(settings.markerStroke * NOT_STORED_DELAY_MARK_SIZES['S-328'])}"${named}/>` +
    markDotSvg(x, marker, ink, named)
  )
}

/** @purity pure */
function questionSvg(marker: MarkerGeometry, ink: string, settings: MarkerStroke, named: string): string {
  const { center, radius } = marker
  const top = center.y - radius
  const hookY = top + radius * 2 * NOT_STORED_DELAY_MARK_SIZES['S-392']
  const hook = radius * 2 * NOT_STORED_DELAY_MARK_SIZES['S-393']
  const stemBottom = top + radius * 2 * NOT_STORED_DELAY_MARK_SIZES['S-394']
  return (
    `<path d="M${rounded(center.x - hook)} ${rounded(hookY)}` +
    ` A${rounded(hook)} ${rounded(hook)} 0 1 1 ${rounded(center.x)} ${rounded(hookY + hook)}` +
    ` L${rounded(center.x)} ${rounded(stemBottom)}"` +
    ` fill="none" stroke="${ink}" stroke-width="${rounded(settings.markerStroke * NOT_STORED_DELAY_MARK_SIZES['S-328'])}"${named}/>` +
    markDotSvg(center.x, marker, ink, named)
  )
}

/** @purity pure */
function flameSvg(marker: MarkerGeometry, ink: string, named: string): string {
  const side = marker.radius * 2 * NOT_STORED_DELAY_MARK_SIZES['S-396']
  return (
    `<path d="${NOT_STORED_DELAY_MARK_SIZES['S-395']}"` +
    ` transform="translate(${rounded(marker.center.x - side / 2)} ${rounded(marker.center.y - side / 2)})` +
    ` scale(${rounded(side)})" fill="${ink}"${named}/>`
  )
}

// Spec: PM-1, FR-013, S-341, S-601, IMPS-500, IMPS-501
// Why: PM-3's bar, with two head strokes from its right end that run back at 45 degrees.
/** @purity pure */
function arrowSvg(marker: MarkerGeometry, ink: string, settings: MarkerStroke, named: string): string {
  const { center, radius } = marker
  const half = radius * NOT_STORED_DELAY_MARK_SIZES['S-341']
  const head = half * NOT_STORED_DELAY_MARK_SIZES['S-601']
  const tip = center.x + half
  return (
    `<path d="M ${rounded(center.x - half)} ${rounded(center.y)} H ${rounded(tip)}` +
    ` M ${rounded(tip - head)} ${rounded(center.y - head)} L ${rounded(tip)} ${rounded(center.y)}` +
    ` L ${rounded(tip - head)} ${rounded(center.y + head)}" fill="none"` +
    ` stroke="${ink}" stroke-width="${rounded(settings.markerStroke * NOT_STORED_DELAY_MARK_SIZES['S-328'])}"${named}/>`
  )
}

// Spec: ZO-3, T-021, T-315, FR-013, IMPS-605, IMPS-606, IMPS-614, IMPS-499, IMPS-511, IMPS-512, PM-1a, PM-2, PM-3, FR-030, NFR-006
/** @purity pure */
function markSymbolSvg(marker: MarkerGeometry, ink: string, settings: MarkerStroke, named: string): string {
  const { center, radius } = marker
  const stroke = rounded(settings.markerStroke)
  const r = radius * NOT_STORED_DELAY_MARK_SIZES['S-341']
  switch (marker.symbol) {
    case 'PM-1':
      return arrowSvg(marker, ink, settings, named)
    case 'PM-1a':
      return `<circle cx="${rounded(center.x)}" cy="${rounded(center.y)}" r="${rounded(radius * 0.18)}" fill="${ink}"${named}/>`
    case 'PM-2':
      return (
        `<polyline points="${rounded(center.x - r)},${rounded(center.y)}` +
        ` ${rounded(center.x - r * 0.2)},${rounded(center.y + r * 0.7)}` +
        ` ${rounded(center.x + r)},${rounded(center.y - r * 0.7)}"` +
        ` fill="none" stroke="${ink}" stroke-width="${stroke}"${named}/>`
      )
    case 'PM-3':
      return (
        `<line x1="${rounded(center.x - r)}" y1="${rounded(center.y)}` +
        `" x2="${rounded(center.x + r)}" y2="${rounded(center.y)}"` +
        ` stroke="${ink}" stroke-width="${rounded(settings.markerStroke * NOT_STORED_DELAY_MARK_SIZES['S-328'])}"${named}/>`
      )
    case 'PM-4':
      return bangSvg(center.x, marker, ink, settings, named)
    case 'DG-1':
      return questionSvg(marker, ink, settings, named)
    case 'DG-2':
      return flameSvg(marker, ink, named)
    case 'DG-3': {
      const half = radius * NOT_STORED_DELAY_MARK_SIZES['S-391']
      return bangSvg(center.x - half, marker, ink, settings, named) + bangSvg(center.x + half, marker, ink, settings, named)
    }
  }
}

// Spec: ZO-3, T-021, FR-013, IMPS-491, IMPS-496, IMPS-502, IMPS-503, IMPS-506
/** @purity pure */
function markerSvg(
  marker: MarkerGeometry,
  themed: (specTableRowId: string) => string,
  faintness: number,
  settings: MarkerStroke,
  key: string,
): string {
  const { center, radius } = marker
  const named = figureKey(key)
  const { ground, ink } = markColorsOf(marker.symbol, themed)
  const disc =
    `<circle cx="${rounded(center.x)}" cy="${rounded(center.y)}" r="${rounded(radius)}"` +
    ` fill="${ground}" stroke="${ink}" stroke-width="${rounded(settings.markerStroke)}"${named}/>`
  const drawn = disc + markSymbolSvg(marker, ink, settings, named)
  // Trap: one group opacity, not one per shape: overlapping translucent shapes darken the symbol past S-131.
  if (marker.symbol !== 'PM-1a') return drawn
  return `<g opacity="${rounded(faintness)}"${named}>${drawn}</g>`
}

// Spec: FR-133, T-021, T-315, SQ-5, DT-1, RW-4
/** @purity pure */
export function markerGlyphSvg(symbol: MarkerGeometry['symbol'], themed: (specTableRowId: string) => string): string {
  const side = SETTINGS_CONSTANTS.markerSize
  const stroke = SETTINGS_CONSTANTS.markerStroke
  const marker = { symbol, center: { x: side / 2, y: side / 2 }, radius: (side - stroke) / 2 }
  const drawn = markerSvg(marker, themed, SETTINGS_CONSTANTS.dummyOpacity, { markerStroke: stroke }, `glyph-${symbol}`)
  return `<svg viewBox="0 0 ${rounded(side)} ${rounded(side)}" width="1em" height="1em" aria-hidden="true">${drawn}</svg>`
}

// Spec: FR-044, LF-13, S-308, S-310, IMPS-456, IMPS-458
// Why: faint on the same condition the geometry shrinks it by S-25 (LF-13), so size and faintness never part.
/** @purity pure */
export function resumeSvg(
  resume: NonNullable<DrawnGeometry['tasks'][number]['resume']>, ink: string, settings: DrawnSettings, key: string,
): string {
  const named = figureKey(key)
  const drawn =
    `<polyline points="${pointsOf(resume.arm)}" fill="none" stroke="${ink}"` +
    ` stroke-width="${rounded(settings.markerStroke)}"` +
    ` stroke-dasharray="${rounded(settings.resumeDashOn)} ${rounded(settings.resumeDashOff)}"` +
    `${named}/>` +
    `<polygon points="${pointsOf(resume.head)}" fill="${ink}"${named}/>`
  // Trap: one group opacity, not one per shape: the arrow head overlaps the arm and would darken where they meet.
  if (resume.isValid && !resume.isUndecided) return drawn
  return `<g opacity="${rounded(settings.resumeOpacityInvalid)}"${named}>${drawn}</g>`
}

// Spec: IMPS-697, IMPS-698, IMPS-1217, IMPS-1726, IMPS-1218
/** @purity pure */
function nameLabelInkOf(input: TaskFiguresInput, taskUid: number): { readonly ink: string; readonly weight: number } {
  const isParentShown = input.picture === 'screen' && input.geometry.parentTasks?.highlightedParentUid === taskUid
  if (isParentShown) return { ink: 'S-398', weight: NOT_STORED_DELAY_MARK_SIZES['S-399'] }
  return { ink: 'S-168', weight: NOT_STORED_NAME_LABEL_WEIGHT['S-245'] }
}

// Spec: ZO-5, FR-077, FR-039, IMPS-1725, CT-1, CT-2, IMPS-131
/** @purity pure */
function labelSvg(
  box: ScreenRect,
  text: string,
  fontSize: number,
  settings: DrawnSettings,
  ink: string,
  halo: string,
  key: string,
  anchor: 'start' | 'end' = 'start',
  weight: number | null = null,
  dates: string = '',
): string {
  // Trap: box.x is already the first glyph's x (T-273 adds S-31 or S-32 there); adding a pad here doubles it.
  const x = anchor === 'end' ? box.x + box.width : box.x
  const y = bandBaselineYOf(box, fontSize)
  const haloWidth = fontSize * settings.labelHaloOfFont
  const datesSize = rounded(fontSize * NOT_STORED_LABEL_SIZES['S-325'])
  const datesSpan =
    dates === '' ? '' : `<tspan font-size="${datesSize}">${escaped(dates)}</tspan>`
  return (
    `<text x="${rounded(x)}" y="${rounded(y)}" font-size="${rounded(fontSize)}"` +
    typefaceAttribute() +
    (weight === null ? '' : ` font-weight="${weight}"`) +
    (anchor === 'end' ? ' text-anchor="end"' : '') +
    ` fill="${ink}" stroke="${halo}" stroke-width="${rounded(haloWidth)}"` +
    // Trap: paint-order="stroke" puts the halo under the glyph; without it the label is painted in its own outline.
    ` stroke-linejoin="round" paint-order="stroke" xml:space="preserve"${figureKey(key)}>` +
    `${escaped(text)}${datesSpan}</text>`
  )
}

const SHADE_FILL_OPACITY = 0.35

/** @purity pure */
function pathDataOf(segments: readonly PathSegment[]): string {
  return segments
    .map(/** @purity pure */ (one) => {
      switch (one.command) {
        case 'Z':
          return 'Z'
        case 'Q':
          return `Q${rounded(one.control.x)} ${rounded(one.control.y)} ${rounded(one.to.x)} ${rounded(one.to.y)}`
        case 'A':
          return (
            `A${rounded(one.radiusX)} ${rounded(one.radiusY)} ${rounded(one.rotation)}` +
            ` ${one.largeArc ? 1 : 0} ${one.sweep ? 1 : 0} ${rounded(one.to.x)} ${rounded(one.to.y)}`
          )
        default:
          return `${one.command}${rounded(one.to.x)} ${rounded(one.to.y)}`
      }
    })
    .join(' ')
}

/** @purity pure */
function cornersOfRing(segments: readonly PathSegment[]): Path | null {
  const out: Point[] = []
  for (const [index, one] of segments.entries()) {
    if (one.command === 'Z' && index === segments.length - 1) break
    if (one.command !== (index === 0 ? 'M' : 'L')) return null
    out.push(one.to)
  }
  return out
}

// Spec: LF-18
// Why: a straight-edged body stays a polygon, as before; the lines and dots take innerInk, never a hole in the fill.
/** @purity pure */
function layerSvg(layer: MilestoneLayer, paint: Paint, innerInk: string, named: string): string {
  const width = rounded(paint.strokeWidth)
  const corners = layer.role === 'body' && !layer.isEvenOddFill ? cornersOfRing(layer.segments) : null
  if (corners !== null) {
    return (
      `<polygon points="${pointsOf(corners)}" data-layer="body" fill="${paint.fill}"` +
      ` stroke="${paint.stroke}" stroke-width="${width}"${named}/>`
    )
  }
  const head = `<path d="${pathDataOf(layer.segments)}" data-layer="${layer.role}"`
  switch (layer.role) {
    case 'body':
      return (
        `${head}${layer.isEvenOddFill ? ' fill-rule="evenodd"' : ''} fill="${paint.fill}"` +
        ` stroke="${paint.stroke}" stroke-width="${width}"${named}/>`
      )
    case 'inner':
      return (
        `${head} fill="none" stroke="${innerInk}" stroke-width="${width}"` +
        ` stroke-linecap="round" stroke-linejoin="round"${named}/>`
      )
    case 'dot':
      return `${head} fill="${innerInk}"${named}/>`
    case 'shade':
      return (
        `${head} fill="${innerInk}" fill-opacity="${SHADE_FILL_OPACITY}"` +
        ` stroke="${innerInk}" stroke-width="${width}" stroke-linejoin="round"${named}/>`
      )
  }
}

/** @purity pure */
function barSvg(bar: BarGeometry, paint: Paint, innerInk: string, key: string): string {
  const named = figureKey(key)
  if (bar.form === 'outline') {
    if (bar.layers !== undefined) {
      return bar.layers.map((layer) => layerSvg(layer, paint, innerInk, named)).join('')
    }
    return (
      `<polygon points="${pointsOf(bar.points)}" fill="${paint.fill}"` +
      ` stroke="${paint.stroke}" stroke-width="${rounded(paint.strokeWidth)}"${named}/>`
    )
  }
  const line =
    `<line x1="${rounded(bar.from.x)}" y1="${rounded(bar.from.y)}"` +
    ` x2="${rounded(bar.to.x)}" y2="${rounded(bar.to.y)}"` +
    ` stroke="${paint.stroke}" stroke-width="${rounded(bar.strokeWidth)}"${named}/>`
  const head =
    bar.head === null
      ? ''
      : `<polygon points="${pointsOf(bar.head)}" fill="${paint.stroke}"${named}/>`
  const dots = bar.dots
    .map(
      (dot) =>
        `<circle cx="${rounded(dot.at.x)}" cy="${rounded(dot.at.y)}"` +
        ` r="${rounded(dot.radius)}" fill="${paint.stroke}"${named}/>`,
    )
    .join('')
  return line + head + dots
}

// Spec: GD-6, S-19, S-300, PI-6
// Why: the triangle is arrowHeadOf's, the hit test's own head, laid on a rightward line through the marker's box.
/** @purity pure */
export function dependencyArrowSvg(
  id: string,
  settings: Pick<DrawnSettings, 'dependencyArrowLength' | 'dependencyArrowWidth'>,
  color: string,
): string {
  const length = settings.dependencyArrowLength
  const base = settings.dependencyArrowWidth
  const half = base / 2
  const corners = arrowHeadOf([{ x: 0, y: half }, { x: length, y: half }], length, base)
  return (
    `<defs><marker id="${id}" viewBox="0 0 ${rounded(length)} ${rounded(base)}"` +
    ` refX="${rounded(length)}" refY="${rounded(half)}"` +
    ` markerWidth="${rounded(length)}" markerHeight="${rounded(base)}"` +
    ` markerUnits="userSpaceOnUse" orient="auto">` +
    `<path d="${corners.map((one, index) => `${index === 0 ? 'M' : 'L'}${rounded(one.x)},${rounded(one.y)}`).join(' ')} Z"` +
    ` fill="${color}"/></marker></defs>`
  )
}

// Spec: FR-013, FR-075, FR-098, IMPS-1904, IMPS-1906, IMPS-379, IMPS-381, IMPS-1948, IMPS-491, IMPS-492, IMPS-785, IMPS-434
/** @purity pure */
export function taskFigureParts(input: TaskFiguresInput): TaskFigureParts {
  const {
    geometry,
    settings,
    picture,
    themed,
    chosen,
    placedOf,
    visualOf,
    selected,
    pointerOnDummyTaskUid,
    pointerOnMarkerTaskUid,
  } = input

  const planParts: string[] = []
  const guideParts: string[] = []
  const actualParts: string[] = []
  const markerParts: string[] = []
  const labelParts: string[] = []
  const planPartsPinned: string[] = []
  const guidePartsPinned: string[] = []
  const actualPartsPinned: string[] = []
  const markerPartsPinned: string[] = []
  const labelPartsPinned: string[] = []
  const deadlineParts: string[] = []
  const deadlinePartsPinned: string[] = []
  const haloCuts: HaloCut[] = []
  const handleParts: string[] = []
  const selectionParts: string[] = []
  const endOutlineParts: string[] = []
  const ended = endedTasksOf(input)

  for (const task of geometry.tasks) {
    const visual = visualOf.get(task.taskUid)
    const placed = placedOf.get(task.taskUid)
    const isPinnedTask = geometry.pinnedBand?.pinnedTaskUids.has(task.taskUid) === true
    const taskKey = `task-${task.taskUid}`
    const deadline = task.deadline ?? null
    // Trap: before the bar's cull, and culled by its own box: a far deadline stays on screen when its bar leaves (DA-7).
    if (deadline !== null && !isCulled(boxOfPoints(deadline.outline), input)) {
      ;(isPinnedTask ? deadlinePartsPinned : deadlineParts).push(deadlineSvg(deadline, themed, `${taskKey}-deadline`))
    }
    if (placed !== undefined && isCulled(barBoxOf(placed), input)) continue
    const outline = chosen(visual?.stroke?.color, 'outline')
    // Why: the width the layout laid the task with (VG-5); a task it did not place draws S-39, as BL-3 does.
    const outlineWidth = placed?.outlineWidth ?? unnamedOutlineWidthOf(settings)
    const plan = paintOf(
      outline,
      chosen(visual?.fill?.color, 'fill'),
      themed('S-156'),
      themed('S-155'),
      outlineWidth,
    )
    const actual = paintOf(
      outline,
      chosen(visual?.fill?.color, 'actual'),
      themed('S-158'),
      themed('S-157'),
      outlineWidth,
    )
    if (task.plan !== null) {
      ;(isPinnedTask ? planPartsPinned : planParts).push(
        barSvg(task.plan, plan, plan.stroke, `${taskKey}-plan`),
      )
    }
    for (const guide of task.guides) {
      ;(isPinnedTask ? guidePartsPinned : guideParts).push(
        `<polyline points="${pointsOf(guide)}" fill="none" stroke="${actual.stroke}"` +
          ` stroke-width="${rounded(settings.planActualGuideWeight)}"` +
          ` stroke-dasharray="${rounded(settings.planActualGuidePattern.on)}` +
          ` ${rounded(settings.planActualGuidePattern.off)}"${figureKey(`${taskKey}-guide`)}/>`,
      )
    }
    if (task.actual !== null) {
      ;(isPinnedTask ? actualPartsPinned : actualParts).push(
        barSvg(task.actual, actual, plan.fill, `${taskKey}-actual`),
      )
    }
    const dummy = drawnDummyOf(task, picture)
    // Why: the halo is laid over the faint dummy marks: cutting them out measured no faster (CR-704).
    haloCuts.push(
      ...haloCutOf(task.plan, outlineWidth, `${taskKey}-plan-mask`),
      ...haloCutOf(task.actual, outlineWidth, `${taskKey}-actual-mask`),
    )
    if (dummy !== null) {
      const marks = barSvg(dummy.figure, actual, plan.fill, `${taskKey}-dummies`)
      const faintness = pointerOnDummyTaskUid === task.taskUid ? 1 : settings.dummyOpacity
      ;(isPinnedTask ? actualPartsPinned : actualParts).push(
        `<g opacity="${rounded(faintness)}"${figureKey(`${taskKey}-dummies`)}>${marks}</g>`,
      )
    }
    if (ended.has(task.taskUid)) {
      if (task.plan !== null) {
        endOutlineParts.push(endOutlineSvg(task.plan, themed('S-159'), outlineWidth, `${taskKey}-end-outline`))
      }
    }
    if (selected.has(task.taskUid)) {
      selectionParts.push(...aroundTaskSvg(task, picture, themed('S-151'), `${taskKey}-frame`))
      handleParts.push(...fadeHandleParts(task, settings, themed))
    }
    const isPointerOnMarker = pointerOnMarkerTaskUid === task.taskUid
    ;(isPinnedTask ? markerPartsPinned : markerParts).push(...progressAndResumeMarkParts(task, input, isPointerOnMarker))
    ;(isPinnedTask ? labelPartsPinned : labelParts).push(...taskLabelParts(task, placed, input))
  }
  return {
    planParts,
    guideParts,
    actualParts,
    markerParts,
    labelParts,
    planPartsPinned,
    guidePartsPinned,
    actualPartsPinned,
    markerPartsPinned,
    labelPartsPinned,
    deadlineParts,
    deadlinePartsPinned,
    haloCuts,
    handleParts,
    selectionParts,
    endOutlineParts,
  }
}

// Spec: FR-075, IMPS-1904, IMPS-1906
/** @purity pure */
function fadeHandleParts(task: TaskGeometry, settings: DrawnSettings, themed: (specTableRowId: string) => string): readonly string[] {
  const half = settings.fadeHandleHalfPx
  return task.fadeHandles.map(/** @purity pure */ (foundAt) =>
    `<rect x="${rounded(foundAt.x - half)}" y="${rounded(foundAt.y - half)}"` +
    ` width="${rounded(half * 2)}" height="${rounded(half * 2)}" fill="${themed('S-527')}" stroke="${themed('S-528')}"` +
    ` stroke-width="${rounded(settings.fadeHandleStrokePx)}"${figureKey(`task-${task.taskUid}-fade-handle`)}/>`)
}

// Spec: FR-013, IMPS-1948, IMPS-491, IMPS-492
/** @purity pure */
function progressAndResumeMarkParts(task: TaskGeometry, input: TaskFiguresInput, isPointerOnMarker: boolean): readonly string[] {
  const { settings, themed } = input
  if (task.marker === null || !isCanvasElementVisible(settings, 'isProgressStatusMarkVisible')) return []
  const taskKey = `task-${task.taskUid}`
  const marker = markerSvg(task.marker, themed, isPointerOnMarker ? 1 : settings.dummyOpacity, settings, `${taskKey}-marker`)
  if (task.resume === null) return [marker]
  // Why: S-310 is S-161: the resume icon goes in and out with the marker (S-63), one family of signs.
  return [marker, resumeSvg(task.resume, themed('S-161'), settings, `${taskKey}-resume`)]
}

/** @purity pure */
function taskLabelParts(task: TaskGeometry, placed: Placed | undefined, input: TaskFiguresInput): readonly string[] {
  const { settings, themed } = input
  const taskKey = `task-${task.taskUid}`
  const out: string[] = []
  if (task.label !== null && placed !== undefined && placed.label !== '') {
    const name = placed.label.slice(0, placed.label.length - placed.labelDates.length)
    const ink = nameLabelInkOf(input, task.taskUid)
    out.push(labelSvg(
      task.label, name, placed.labelFontSize, settings, themed(ink.ink), themed('S-169'), `${taskKey}-label`, 'start', ink.weight, placed.labelDates,
    ))
  }
  if (placed !== undefined && task.assigneeLabel !== null && placed.outsideLabel !== '') {
    out.push(labelSvg(
      task.assigneeLabel, placed.outsideLabel, placed.labelFontSize, settings, themed('S-168'), themed('S-169'), `${taskKey}-oc2-label`, 'end',
    ))
  }
  return out
}

// Spec: LF-18, BL-2, SL-8
// Why: an unfilled outline of a milestone draws its body rings only, never the inner lines and dots.
/** @purity pure */
function bodyRingSvg(layer: MilestoneLayer, tail: string): string {
  const corners = cornersOfRing(layer.segments)
  return corners === null ? `<path d="${pathDataOf(layer.segments)}"${tail}` : `<polygon points="${pointsOf(corners)}"${tail}`
}

// Spec: BL-2, BL-3
// Why: the matched Task's shape, unfilled: a line keeps its line, head and dots.
/** @purity pure */
function baselineOutlineSvg(outline: BaselineOutline, ink: string): string {
  const { bar } = outline
  const key = figureKey(`task-${outline.taskUid}-baseline`)
  if (bar.form === 'outline') {
    if (bar.layers === undefined) return `<polygon points="${pointsOf(bar.points)}"${ink}${key}/>`
    return bar.layers
      .filter((layer) => layer.role === 'body')
      .map((layer) => bodyRingSvg(layer, `${ink}${key}/>`))
      .join('')
  }
  const line =
    `<line x1="${rounded(bar.from.x)}" y1="${rounded(bar.from.y)}"` +
    ` x2="${rounded(bar.to.x)}" y2="${rounded(bar.to.y)}"${ink}${key}/>`
  const head = bar.head === null ? '' : `<polygon points="${pointsOf(bar.head)}"${ink}${key}/>`
  const dots = bar.dots
    .map((dot) => `<circle cx="${rounded(dot.at.x)}" cy="${rounded(dot.at.y)}" r="${rounded(dot.radius)}"${ink}${key}/>`)
    .join('')
  return line + head + dots
}

// Spec: FR-015, T-339, ZO-15, BL-3, IMPS-1445
/** @purity pure */
export function baselineOutlineParts(input: TaskFiguresInput, dash: readonly [number, number]): BaselineOutlineParts {
  const baselineParts: string[] = []
  const baselinePartsPinned: string[] = []
  const ink =
    ` fill="none" stroke="${input.themed('S-443')}" stroke-width="${rounded(unnamedOutlineWidthOf(input.settings))}"` +
    ` stroke-dasharray="${rounded(dash[0])} ${rounded(dash[1])}"`
  for (const outline of input.geometry.baselineOutlines) {
    if (isCulled(outline.box, input)) continue
    ;(outline.isPinned ? baselinePartsPinned : baselineParts).push(baselineOutlineSvg(outline, ink))
  }
  return { baselineParts, baselinePartsPinned }
}

// Spec: GD-6
// Trap: the heads are minted before any cull: a <marker> must exist even when the first line is culled.
/** @purity pure */
function dependencyDefsOf(input: DependencyLinksInput): readonly string[] {
  const { settings, themed, arrowId } = input
  return [dependencyArrowSvg(arrowId, settings, themed('S-159'))]
}

/** @purity pure */
function isMeeting(a: ScreenRect, b: ScreenRect): boolean {
  return a.x <= b.x + b.width && b.x <= a.x + a.width && a.y <= b.y + b.height && b.y <= a.y + a.height
}

/** @purity pure */
function rectAttributes(box: ScreenRect): string {
  return `x="${rounded(box.x)}" y="${rounded(box.y)}" width="${rounded(box.width)}" height="${rounded(box.height)}"`
}

// Spec: FR-009, HT-1, IMPS-379
// Why: one small mask per halo: one picture-wide mask under every halo was rasterized once per halo (DFC-2314).
// Trap: the region must hold all the halo's ink: the default miter limit (4) lets a corner reach twice the
// stroke width past its point. Outside the picture the white stops, as the picture-wide mask's did.
/** @purity pure */
function haloMaskOf(
  input: Pick<DependencyLinksInput, 'haloCuts' | 'width' | 'height'>,
  route: ScreenRect,
  haloWidth: number,
  id: string,
): string | null {
  if (input.haloCuts.length === 0) return null
  const reach = haloWidth * 2 + 2
  const region = { x: route.x - reach, y: route.y - reach, width: route.width + reach * 2, height: route.height + reach * 2 }
  const met = input.haloCuts.filter((cut) => isMeeting(cut.box, region))
  const left = Math.max(0, region.x)
  const top = Math.max(0, region.y)
  const right = Math.min(Number(rounded(input.width)), region.x + region.width)
  const bottom = Math.min(Number(rounded(input.height)), region.y + region.height)
  const isWithinPicture = left === region.x && top === region.y &&
    right === region.x + region.width && bottom === region.y + region.height
  if (met.length === 0 && isWithinPicture) return null
  const white = right > left && bottom > top
    ? `<rect ${rectAttributes({ x: left, y: top, width: right - left, height: bottom - top })} fill="white"/>`
    : ''
  return (
    `<mask id="${id}" maskUnits="userSpaceOnUse" ${rectAttributes(region)}>` +
    white +
    met.map((cut) => barMaskRectSvg(cut.box, cut.key)).join('') +
    '</mask>'
  )
}

type Emphasis = 'none' | 'selected' | 'landing'

// Why: drawn back to front, so the landing line (order 0) is drawn last and the selected lines (order 1) just before it.
const EMPHASIS_DRAW_RANK: Readonly<Record<Emphasis, number>> = { none: 0, selected: 1, landing: 2 }

/** @purity pure */
function emphasisOf(link: DependencyLink, input: Pick<DependencyLinksInput, 'selectedLinks' | 'landingLink'>): Emphasis {
  const key = linkKeyOf(link)
  if (key === input.landingLink) return 'landing'
  return input.selectedLinks.has(key) ? 'selected' : 'none'
}

// Spec: SL-8, EL-9, EL-16, EL-19, S-159, S-447
/** @purity pure */
function inkOf(input: DependencyLinksInput, emphasis: Emphasis, halo: string): LinkInk {
  const own = input.settings.dependencyWidth
  const width = emphasis === 'none' ? own : emphasizedWidthOf(own)
  // Why: one head for every line: the color is the same, and markerUnits="userSpaceOnUse" keeps it off the width.
  return { halo, color: input.themed('S-159'), width, arrowId: input.arrowId, isWholeRoute: emphasis === 'landing' }
}

// Spec: GD-6, FR-009, EL-19, IMPS-375, IMPS-376, IMPS-377, IMPS-378, IMPS-2077
/** @purity pure */
export function dependencyLinkParts(input: DependencyLinksInput): DependencyLinkParts {
  const { geometry, settings, themed } = input
  const parts = { linkParts: [] as string[], pinnedLinkParts: [] as string[], selectedLinkParts: [] as string[], pinnedSelectedLinkParts: [] as string[] }
  if (!isCanvasElementVisible(settings, 'isDependencyLineVisible') || (geometry.everyDependency ?? geometry.dependencies).length === 0) return { defsParts: [], ...parts }
  const haloWidth = settings.dependencyWidth * NOT_STORED_DEPENDENCY_SIZES['S-224']
  const halo = `stroke="${themed('S-146')}" stroke-width="${rounded(haloWidth)}"`
  const masks: string[] = []
  const ranked = geometry.dependencies.map((link) => ({ link, emphasis: emphasisOf(link, input) }))
  ranked.sort((a, b) => EMPHASIS_DRAW_RANK[a.emphasis] - EMPHASIS_DRAW_RANK[b.emphasis])
  for (const { link, emphasis } of ranked) {
    const isWholeRoute = emphasis === 'landing'
    const drawnBox = boxOfPoints(isWholeRoute ? link.points : link.drawnPoints)
    if (drawnBox === null || isCulled(drawnBox, input)) continue
    const maskId = `${input.dependencyHaloMaskId}-${masks.length}`
    const mask = haloMaskOf(input, drawnBox, haloWidth, maskId)
    if (mask !== null) masks.push(mask)
    const ink = inkOf(input, emphasis, mask === null ? halo : `${halo} mask="url(#${maskId})"`)
    const isPinned = isLinkInBand(geometry.pinnedBand, link, ink.isWholeRoute)
    const drawn = dependencyLinkSvg(link, ink)
    // Spec: ZO-10, SL-8, FR-110
    // Why: only a selected line (SL-8) comes in front of the labels; its halo and the landing line (EL-16) stay in ZO-4.
    parts[isPinned ? 'pinnedLinkParts' : 'linkParts'].push(emphasis === 'selected' ? drawn.halo : drawn.halo + drawn.line)
    if (emphasis === 'selected') parts[isPinned ? 'pinnedSelectedLinkParts' : 'selectedLinkParts'].push(drawn.line)
  }
  return { defsParts: [...dependencyDefsOf(input), ...masks], ...parts }
}

type DependencyLink = DrawnGeometry['dependencies'][number]

interface LinkInk {
  readonly halo: string
  readonly color: string
  readonly width: number
  readonly arrowId: string
  readonly isWholeRoute: boolean
}

// Spec: GD-6, EL-9, EL-19, IMPS-382, IMPS-386
/** @purity pure */
function dependencyLinkSvg(link: DependencyLink, ink: LinkInk): { readonly halo: string; readonly line: string } {
  const points = pointsOf(ink.isWholeRoute ? link.points : link.drawnPoints)
  const linkKey = figureKey(`dep-${link.predecessorUid}-${link.successorUid}`)
  const head = link.head === undefined && !ink.isWholeRoute ? '' : ` marker-end="url(#${ink.arrowId})"`
  const mark = ink.isWholeRoute ? null : link.continuation
  const dots = mark === null ? [] : mark.dots.map(
    (dot) =>
      `<circle cx="${rounded(dot.x)}" cy="${rounded(dot.y)}"` +
      ` r="${rounded(mark.radius)}" fill="${ink.color}"${linkKey}/>`,
  )
  return {
    halo: `<polyline points="${points}" fill="none" ${ink.halo}${linkKey}/>`,
    line: `<polyline points="${points}" fill="none" stroke="${ink.color}" stroke-width="${rounded(ink.width)}"${head}${linkKey}/>${dots.join('')}`,
  }
}

// Spec: FR-009, SL-8, EL-16
// Why: one spelling of a line's key, so the selected set, the landing mark and the drawing cannot disagree.
/** @purity pure */
export function linkKeyOf(link: { readonly predecessorUid: number; readonly successorUid: number }): string {
  return `${link.predecessorUid}>${link.successorUid}`
}

// Spec: EL-16, EL-17, EP-12, T-280
// Why: read through ?. -- a caller older than the landing mark passes none, and none reads as hidden.
/** @purity pure */
export function landingLinkOf(viewer: ViewerValues): string | null {
  const mark = viewer.currentLandingMarkDisplayState
  // Why: a jump's mark (SJ-10) circles a shape and lands on no line.
  return mark?.kind === 'shown' && mark.landedLink !== null ? linkKeyOf(mark.landedLink) : null
}

// Why: the geometry judged EL-1 once and wrote it as the elision; an end it does not see is not drawn, so not outlined.
const SEEN_ENDS: Readonly<Record<DependencyLink['elision'], { readonly isPredecessorEndSeen: boolean; readonly isSuccessorEndSeen: boolean }>> = {
  'EL-3': { isPredecessorEndSeen: true, isSuccessorEndSeen: true },
  'EL-4': { isPredecessorEndSeen: true, isSuccessorEndSeen: false },
  'EL-5': { isPredecessorEndSeen: false, isSuccessorEndSeen: true },
  'EL-6': { isPredecessorEndSeen: false, isSuccessorEndSeen: false },
}

// Spec: SL-8, EL-16
// Why: a set, so a Task ending two such lines is outlined once; a line the geometry no longer holds outlines nothing.
/** @purity pure */
export function endedTasksOf(input: TaskFiguresInput): ReadonlySet<number> {
  const out = new Set<number>()
  if (input.selectedLinks.size === 0 && input.landingLink === null) return out
  for (const link of input.geometry.dependencies) {
    if (emphasisOf(link, input) === 'none') continue
    const seen = SEEN_ENDS[link.elision]
    if (seen.isPredecessorEndSeen) out.add(link.predecessorUid)
    if (seen.isSuccessorEndSeen) out.add(link.successorUid)
  }
  return out
}

// Spec: SL-8, T-023c, T-240, IMPS-231
// Why: around every drawn figure -- plan, actual and the actual's dummy -- the box SL-8 builds from the seen figures only.
/** @purity pure */
function aroundTaskSvg(
  task: DrawnGeometry['tasks'][number], picture: SchedulePicture, color: string, key: string,
): readonly string[] {
  const dummy = drawnDummyOf(task, picture)
  const box = boxOfPoints([
    ...(task.plan === null ? [] : cornersOfBar(task.plan)),
    ...(task.actual === null ? [] : cornersOfBar(task.actual)),
    ...(dummy === null ? [] : cornersOfBar(dummy.figure)),
  ])
  return box === null ? [] : [selectionFrameSvg(box, color, key)]
}

// Spec: T-240, PI-5, EP-14
// Why: the one test of whether a task's dummy is drawn, read by the drawing and by the frame around it (SL-8).
// Why: the export is dropped here, not in the geometry: one geometry answers both pictures, and it has no picture (EP-14).
// Trap: draw DummyGeometry.figure, never rebuild it here: the shape's formula lives once, in the geometry (PI-5).
/** @purity pure */
function drawnDummyOf(
  task: DrawnGeometry['tasks'][number], picture: SchedulePicture,
): { readonly ink: ScreenRect; readonly figure: BarGeometry } | null {
  const dummy = task.dummies[0]
  if (picture !== 'screen' || dummy === undefined || dummy.figure === undefined) return null
  return { ink: dummy.ink, figure: dummy.figure }
}

// Spec: ZO-2, CE-5, PI-19, IMPS-1660
// Why: the one test of whether the pointer is on a dummy's grab area, read by the drawing and by the held picture's key;
// the answering grab, not the ink box: where the marker answers inside the dummy's box, only the marker darkens.
/** @purity pure */
export function pointerOnDummyTaskUidOf(hovered: Hit | null): number | null {
  if (hovered === null || hovered.item.kind !== 'task' || !DUMMY_GRAB_ROWS.includes(hovered.grab)) return null
  return hovered.item.taskUid
}

// Spec: ZO-3, T-266, CE-5, PI-19, IMPS-492, IMPS-1660
// Why: the one test of whether the pointer is on a progress marker's grab area, read by the drawing and by the held picture's key.
/** @purity pure */
export function pointerOnMarkerTaskUidOf(hovered: Hit | null): number | null {
  if (hovered === null || hovered.item.kind !== 'task' || !MARKER_GRAB_ROWS.includes(hovered.grab)) return null
  return hovered.item.taskUid
}

// Spec: SL-8, EL-16, ZO-10
/** @purity pure */
function endOutlineSvg(plan: BarGeometry, color: string, planStroke: number, key: string): string {
  const ink = ` fill="none" stroke="${color}"`
  const named = figureKey(key)
  if (plan.form === 'outline') {
    const outline = `${ink} stroke-width="${rounded(emphasizedWidthOf(planStroke))}"${named}/>`
    if (plan.layers === undefined) return `<polygon points="${pointsOf(plan.points)}"${outline}`
    return plan.layers
      .filter((layer) => layer.role === 'body')
      .map((layer) => bodyRingSvg(layer, outline))
      .join('')
  }
  // Why: a head or a dot has no stroke of its own (width 0), so its edge is the addend alone.
  const edged = `${ink} stroke-width="${rounded(emphasizedWidthOf(0))}"${named}/>`
  const line =
    `<line x1="${rounded(plan.from.x)}" y1="${rounded(plan.from.y)}"` +
    ` x2="${rounded(plan.to.x)}" y2="${rounded(plan.to.y)}"` +
    `${ink} stroke-width="${rounded(emphasizedWidthOf(plan.strokeWidth))}"${named}/>`
  const head = plan.head === null ? '' : `<polygon points="${pointsOf(plan.head)}"${edged}`
  const dots = plan.dots.map((dot) => `<circle cx="${rounded(dot.at.x)}" cy="${rounded(dot.at.y)}" r="${rounded(dot.radius)}"${edged}`)
  return line + head + dots.join('')
}

const MARKER_GRAB_ROWS: readonly Hit['grab'][] = ['GA-18']

const DUMMY_GRAB_ROWS: readonly Hit['grab'][] = ['GA-5', 'GA-6', 'GA-17', 'GA-21', 'GA-22']
