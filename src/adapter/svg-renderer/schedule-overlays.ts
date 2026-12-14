// File: SvgRenderer: the overlays that belong to no Task: lines, cursors, annotations, watermark.
// @unit      UF-83   (docs/spec/05-07-design.md, table T-075)
// @component SvgRenderer, layer Adapter (table T-062)
// @purity    pure

import {
  isCanvasElementVisible,
  type DrawnSettings,
} from '../../entity/document-model/document-settings/document-settings'
import { scheduleViolations, type Color, type CommentBox, type HighlightBox, type ScheduleData } from '../../entity/document-model/schedule/schedule'
import {
  leaderOf,
  type CommentGeometry,
  type HighlightGeometry,
  type Point,
  type DrawnGeometry,
} from '../../entity/layout-engine/schedule-geometry/schedule-geometry'
import {
  cursorInstantAtX,
  landedShapeBoxOf,
  xOfInstant,
  type LandedTarget,
  type ScheduleLayout,
} from '../../entity/layout-engine/schedule-layout/schedule-layout'
import {
  regionAtPointer,
  type ScreenRect,
  type ScreenRegions,
} from '../../entity/layout-engine/screen-regions/screen-regions'
import {
  NOT_STORED_DUAL_CURSOR_SIZES,
  NOT_STORED_JUMP_LANDING_RING_SIZES,
  NOT_STORED_SELECTION_SIZES,
  WATERMARK_MARKS,
  bandBaselineYOf,
  emphasizedWidthOf,
  escaped,
  figureKey,
  pointsOf,
  rounded,
  selectedLineWidth,
  selectionFrameSvg,
  typefaceAttribute,
  type ChosenColor,
  type DualCursorFollow,
  type SchedulePicture,
  pictureId,
  type PictureDrawing,
  type SvgInputs,
  type Watermark,
} from './svg-renderer'
import { dependencyArrowSvg } from './schedule-task-figures'

// Why: the screen values the picture reads, spelled here so the renderer
// depends on no use case; ScreenValues satisfies it as it stands.
export interface ViewerValues {
  readonly themePreference: 'light' | 'dark'
  readonly guideCursorMode: 'none' | 'crosshair' | 'single-vertical'
  // Why: optional -- a viewer built before the landing mark carries none, and none reads as hidden.
  readonly currentLandingMarkDisplayState?:
    | { readonly kind: 'hidden' }
    | { readonly kind: 'shown'; readonly landedBy: 'continuationMark' | 'jump'; readonly landedLink: { readonly predecessorUid: number;
        readonly successorUid: number } | null; readonly landedTarget: LandedTarget; readonly landedRelatedTasks?: readonly number[] }
}

export interface JumpLandingRing {
  readonly inner: ScreenRect
  readonly lineWidth: number
  readonly cornerRadius: number
}

export interface OverlaysInput {
  readonly geometry: DrawnGeometry
  readonly settings: DrawnSettings
  readonly guideCursorMode: ViewerValues['guideCursorMode']
  readonly layout: ScheduleLayout
  readonly regions: ScreenRegions
  readonly themed: (specTableRowId: string) => string
  readonly chosen: ChosenColor
  readonly isOperationStateDrawn: boolean
  readonly guideCursorPoint: Point | null
  readonly following: DualCursorFollow | null
  readonly isStatusLineSelected: boolean
  readonly strokeOfBox: ReadonlyMap<HighlightBox['id'], Color | undefined>
  readonly selectedBoxes: ReadonlySet<HighlightBox['id']>
  readonly selectedComments: ReadonlySet<CommentBox['id']>
  // Why: optional, so a caller with no document draws no hyperlink mark (IMPS-2030, IMPS-2032).
  readonly schedule?: ScheduleData
  readonly picture?: SchedulePicture
}

export interface OverlayParts {
  readonly fillParts: readonly string[]
  readonly linkParts: readonly string[]
  readonly progressLineParts: readonly string[]
  readonly annotationParts: readonly string[]
  readonly selectionParts: readonly string[]
}

const WATERMARK_ROLE = 'Watermark'

const JUMP_LANDING_RING_ROLE = 'Jump Landing Ring'

const RELATED_TASK_RING_ROLE = 'Jump Related Ring'

const UNDECIDED_PARENT_MARK = '?'

// Spec: FR-135, S-398, S-485, S-486, SL-8, VO-4, IP-4, IMPS-1410, IMPS-1413, IMPS-1414, IMPS-1416
/** @purity pure */
export function parentTaskParts(
  geometry: DrawnGeometry,
  settings: DrawnSettings,
  themed: (specTableRowId: string) => string,
  isOperationStateDrawn: boolean,
): readonly string[] {
  const drawing = geometry.parentTasks
  if (!isOperationStateDrawn || drawing === undefined) return []
  const parts: string[] = []
  const ink = themed('S-398')
  for (const arrow of drawing.arrows) {
    const width = arrow.isSelected ? emphasizedWidthOf(settings.dependencyWidth) : settings.dependencyWidth
    const dash = arrow.dash === null ? '' : ` stroke-dasharray="${rounded(arrow.dash[0])} ${rounded(arrow.dash[1])}"`
    const key = `parent-task-${arrow.childUid}`
    const radius = arrow.continuationRadius ?? 0
    const dots = (arrow.continuationDots ?? []).map(
      (dot) => `<circle cx="${rounded(dot.x)}" cy="${rounded(dot.y)}" r="${rounded(radius)}" fill="${ink}"${figureKey(key)}/>`,
    )
    const head = arrow.head.length === 0 ? '' : `<polygon points="${pointsOf(arrow.head)}" fill="${ink}"${figureKey(`${key}-head`)}/>`
    parts.push(
      `<polyline points="${pointsOf(arrow.points)}" fill="none" stroke="${ink}"` +
        ` stroke-width="${rounded(width)}"${dash}${figureKey(key)}/>` +
        head +
        dots.join(''),
    )
  }
  const query = themed('S-389')
  for (const one of drawing.queries) {
    const dash = ` stroke-dasharray="${rounded(one.dash[0])} ${rounded(one.dash[1])}"`
    for (const candidate of one.candidates) {
      const { box } = candidate
      parts.push(
        `<rect x="${rounded(box.x)}" y="${rounded(box.y)}" width="${rounded(box.width)}"` +
          ` height="${rounded(box.height)}" fill="none" stroke="${query}"` +
          ` stroke-width="${rounded(settings.dependencyWidth)}"${dash}${figureKey(`wbs-candidate-${candidate.uid}`)}/>` +
          `<text x="${rounded(candidate.labelAt.x)}" y="${rounded(candidate.labelAt.y)}"` +
          ` font-size="${rounded(one.fontSize)}" fill="${query}" text-anchor="middle"` +
          ` dominant-baseline="central"${typefaceAttribute()}>${candidate.order}</text>`,
      )
    }
    parts.push(
      `<text x="${rounded(one.markAt.x)}" y="${rounded(one.markAt.y)}" font-size="${rounded(one.fontSize)}"` +
        ` fill="${query}" text-anchor="middle" dominant-baseline="central"${typefaceAttribute()}` +
        `${figureKey(`wbs-undecided-${one.childUid}`)}>${escaped(UNDECIDED_PARENT_MARK)}</text>`,
    )
  }
  return parts
}

// Spec: WM-14, S-102, S-640
// Why: a dark ground loses the faint mark to video compression sooner, so the dark theme keeps its own opacity.
/** @purity pure */
function watermarkOpacityOf(isDarkTheme: boolean): string {
  return isDarkTheme ? WATERMARK_MARKS['S-640'] : WATERMARK_MARKS['S-102']
}

// Spec: FR-020, T-207, EP-7, IMPS-872, WM-13, WM-14, WM-15, S-102, S-640
/** @purity pure */
export function watermarkSvg(
  area: ScreenRect,
  pictureWidth: number,
  mark: Watermark,
  ink: string,
  clipId: string,
  isDarkTheme: boolean,
): string {
  const size = Number(WATERMARK_MARKS['S-221']) * pictureWidth
  const step = Number(WATERMARK_MARKS['S-222']) * size
  if (!(size > 0) || !(step > 0) || area.width <= 0 || area.height <= 0) return ''
  const centerX = area.x + area.width / 2
  const centerY = area.y + area.height / 2
  const reach = Math.hypot(area.width, area.height) / 2
  const text = escaped(`${mark.openedBy} ${mark.stampedAt}`)
  const typeface = typefaceAttribute()
  const marks: string[] = []
  for (let y = centerY - reach; y <= centerY + reach; y += step) {
    for (let x = centerX - reach; x <= centerX + reach; x += step) {
      marks.push(
        `<text x="${rounded(x)}" y="${rounded(y)}"${typeface} xml:space="preserve">${text}</text>`,
      )
    }
  }
  // Trap: the clip sits on the outer, unrotated group; on the rotated one it would turn too.
  // Trap: without pointer-events="none" the text lies over grab points and takes the press meant for them (WM-15).
  return (
    `<g data-role="${WATERMARK_ROLE}" clip-path="url(#${clipId})" pointer-events="none"` +
    ` opacity="${watermarkOpacityOf(isDarkTheme)}" fill="${ink}"` +
    ` font-size="${rounded(size)}" text-anchor="middle">` +
    `<g transform="rotate(${WATERMARK_MARKS['S-220']} ${rounded(centerX)}` +
    ` ${rounded(centerY)})">` +
    marks.join('') +
    '</g></g>'
  )
}

// Spec: FR-019, HB-8, HB-9, HB-10, HB-11
// Why: the drawn points must be the ones that answer, so the midpoints follow the geometry's sideHandles.
/** @purity pure */
function grabPointsOfBox(box: HighlightGeometry): readonly Point[] {
  const { x, y, width, height } = box.box
  const points: Point[] = [
    { x, y },
    { x: x + width, y: y + height },
    { x: x + width, y },
    { x, y: y + height },
  ]
  if (box.sideHandles.hasLeftRightPair) points.push({ x, y: y + height / 2 }, { x: x + width, y: y + height / 2 })
  if (box.sideHandles.hasTopBottomPair) points.push({ x: x + width / 2, y }, { x: x + width / 2, y: y + height })
  return points
}

// Spec: IMPS-1564, IMPS-1565
// Why: a fixed screen size, never scaled: the reach the square shows (S-230) is in screen px too.
/** @purity pure */
function grabPointSquares(box: HighlightGeometry, ground: string, edge: string): readonly string[] {
  const side = NOT_STORED_SELECTION_SIZES['S-372']
  return grabPointsOfBox(box).map(
    (at, index) =>
      `<rect x="${rounded(at.x - side / 2)}" y="${rounded(at.y - side / 2)}"` +
      ` width="${rounded(side)}" height="${rounded(side)}" fill="${ground}" stroke="${edge}"` +
      ` stroke-width="${rounded(NOT_STORED_SELECTION_SIZES['S-174'])}"` +
      `${figureKey(`box-${box.id}-grab-${index}`)}/>`,
  )
}

// Spec: FR-019, AT-146, AT-151, ZO-14, IMPS-845, IMPS-846
// Provisional: OPQ-12
// Why: an opacity-0 fill is the beta form of the old transparent (JDG-3276), so it draws no rect at all.
/** @purity pure */
function highlightFillSvg(
  box: HighlightGeometry,
  chosen: ChosenColor,
  themed: (specTableRowId: string) => string,
  rounding: string,
): readonly string[] {
  if (box.fillOpacity === 0) return []
  const fill = chosen(box.fillColor, 'fill') ?? themed('S-155')
  return [
    `<rect x="${rounded(box.box.x)}" y="${rounded(box.box.y)}"` +
      ` width="${rounded(box.box.width)}" height="${rounded(box.box.height)}"` +
      rounding +
      ` fill="${fill}" fill-opacity="${rounded(box.fillOpacity)}" stroke="none"` +
      `${figureKey(`box-${box.id}-fill`)}/>`,
  ]
}

// Spec: FR-019, AT-121, AT-241
// Why: a box whose style holds no stroke draws no outline (AT-241); its fill and grab points stay.
/** @purity pure */
function highlightFrameSvg(box: HighlightGeometry, stroke: string, rounding: string): readonly string[] {
  if (box.strokeWidthPx === null) return []
  return [
    `<rect x="${rounded(box.box.x)}" y="${rounded(box.box.y)}"` +
      ` width="${rounded(box.box.width)}" height="${rounded(box.box.height)}"` +
      rounding +
      ` fill="none" stroke="${stroke}"` +
      ` stroke-width="${rounded(box.strokeWidthPx)}"${figureKey(`box-${box.id}`)}/>`,
  ]
}

// Spec: FR-019, ZO-8, ZO-10, ZO-14, IMPS-1568, IMPS-844
/** @purity pure */
function highlightBoxSvg(
  box: HighlightGeometry,
  input: OverlaysInput,
  annotationColor: string,
): { readonly fill: readonly string[]; readonly frame: readonly string[]; readonly selection: readonly string[] } {
  const { chosen, themed, strokeOfBox } = input
  const stroke = chosen(strokeOfBox.get(box.id), 'outline') ?? annotationColor
  const radius = box.cornerRadiusPx
  const rounding = radius !== null && radius > 0 ? ` rx="${rounded(radius)}"` : ''
  const frame = highlightFrameSvg(box, stroke, rounding)
  const selection = [
    selectionFrameSvg(box.box, themed('S-151'), `box-${box.id}-frame`),
    ...grabPointSquares(box, themed('S-146'), themed('S-151')),
  ]
  return { fill: highlightFillSvg(box, chosen, themed, rounding), frame, selection }
}

// Spec: FR-019, CV-6, LF-17, IMPS-853, IMPS-854, IMPS-855, IMPS-850
// Why: one color and one width for the frame and the leader, which read as one line from the note to its point;
// transparency is laid on the fill alone.
/** @purity pure */
function commentBoxSvg(box: CommentGeometry, input: OverlaysInput, annotationColor: string): readonly string[] {
  const { chosen, themed, settings } = input
  // Why: a box with no stroke (null) draws no frame and no leader (AT-148).
  const stroke = box.strokeColor === null ? 'none' : (chosen(box.strokeColor, 'outline') ?? annotationColor)
  const fill = chosen(box.fillColor, 'fill') ?? themed('S-146')
  const ink = chosen(box.textColor, 'outline') ?? themed('S-147')
  const width = rounded(box.strokeWidthPx)
  const [from, to] = leaderOf(box) ?? []
  const parts: string[] = []
  if (from !== undefined && to !== undefined && box.strokeColor !== null) {
    parts.push(
      `<line x1="${rounded(from.x)}" y1="${rounded(from.y)}" x2="${rounded(to.x)}" y2="${rounded(to.y)}"` +
        ` stroke="${stroke}" stroke-width="${width}"${figureKey(`comment-${box.id}-leader`)}/>`,
    )
  }
  parts.push(
    `<rect x="${rounded(box.body.x)}" y="${rounded(box.body.y)}"` +
      ` width="${rounded(box.body.width)}" height="${rounded(box.body.height)}"` +
      ` fill="${fill}" fill-opacity="${rounded(box.fillOpacity)}" stroke="${stroke}" stroke-width="${width}"` +
      `${figureKey(`comment-${box.id}`)}/>`,
  )
  for (const [index, line] of box.lines.entries()) {
    parts.push(
      `<text x="${rounded(box.body.x + settings.commentBoxPad)}"` +
        ` y="${rounded(box.body.y + settings.commentBoxPad + (index + 1) * box.fontSize)}"` +
        ` font-size="${rounded(box.fontSize)}"${typefaceAttribute()} fill="${ink}"` +
        ` xml:space="preserve"${figureKey(`comment-${box.id}-line-${index}`)}>` +
        `${escaped(line)}</text>`,
    )
  }
  return parts
}

// Spec: IMPS-1544, IMPS-1545, IMPS-1546
// Why: a fixed screen size, never scaled: the reach it shows (S-292) is in screen px too.
/** @purity pure */
function commentHandleSvg(box: CommentGeometry, ground: string, edge: string): string {
  const side = NOT_STORED_SELECTION_SIZES['S-376']
  return (
    `<rect x="${rounded(box.anchor.x - side / 2)}" y="${rounded(box.anchor.y - side / 2)}"` +
    ` width="${rounded(side)}" height="${rounded(side)}" fill="${ground}" stroke="${edge}"` +
    ` stroke-width="${rounded(NOT_STORED_SELECTION_SIZES['S-174'])}"${figureKey(`comment-${box.id}-handle`)}/>`
  )
}

// Spec: ZO-8, CU-2, DC-3, CA-1, PI-19
// Why: the reading that owns the point, so the drawn guide and the dual cursor readout agree on the edge (DFC-1053).
/** @purity pure */
export function guideCursorPointOf(
  regions: ScreenRegions,
  guideCursorMode: ViewerValues['guideCursorMode'],
  pointer: Point | null,
): Point | null {
  if (guideCursorMode === 'none' || pointer === null) return null
  if (regionAtPointer(regions, pointer.x, pointer.y) !== 'taskGroupArea') return null
  return { x: pointer.x, y: pointer.y }
}

// Spec: CU-2, DC-2, DC-8, IMPS-859
/** @purity pure */
function dualCursorLines(input: OverlaysInput): readonly string[] {
  const { geometry, layout, themed, following } = input
  const cursors = geometry.dualCursor
  if (cursors === null) return []
  const color = themed('S-195')
  const followedAt =
    following === null || following.x === null ? null : cursorInstantAtX(layout, following.x, input.settings)
  const followedX = followedAt === null ? null : xOfInstant(layout, followedAt)
  const lines: string[] = []
  for (const side of ['cursorA', 'cursorB'] as const) {
    const isFollowing = following !== null && following.side === side
    const standing = side === 'cursorA' ? cursors.cursorAX : cursors.cursorBX
    const x = isFollowing && followedX !== null ? followedX : standing
    const width = selectedLineWidth(NOT_STORED_DUAL_CURSOR_SIZES['S-194'], isFollowing)
    lines.push(
      `<line x1="${rounded(x)}" y1="${rounded(cursors.top)}"` +
        ` x2="${rounded(x)}" y2="${rounded(cursors.bottom)}"` +
        ` stroke="${color}" stroke-width="${rounded(width)}"` +
        `${figureKey(`dual-cursor-${side}`)}/>`,
    )
  }
  return lines
}

// Spec: IMPS-529, EP-6
/** @purity pure */
function statusLineSvg(input: OverlaysInput): string | null {
  const { geometry, themed, isStatusLineSelected } = input
  const status = geometry.statusLine
  if (status === null) return null
  // Why: S-438 is the chosen line's own width, not S-333 times S-178: the two are picked apart in px.
  const statusWidth = NOT_STORED_DUAL_CURSOR_SIZES[isStatusLineSelected ? 'S-438' : 'S-333']
  return (
    `<line x1="${rounded(status.x)}" y1="${rounded(status.top)}"` +
    ` x2="${rounded(status.x)}" y2="${rounded(status.bottom)}"` +
    ` stroke="${themed('S-163')}" stroke-width="${rounded(statusWidth)}"` +
    `${figureKey('status-line')}/>`
  )
}

// Spec: EP-6
/** @purity pure */
function guideCursorLines(input: OverlaysInput): readonly string[] {
  const { regions, themed, isOperationStateDrawn, guideCursorPoint, guideCursorMode } = input
  if (!isOperationStateDrawn || guideCursorPoint === null) return []
  const area = regions.taskGroupArea
  const guideColor = themed('S-195')
  const guideWidth = NOT_STORED_DUAL_CURSOR_SIZES['S-194']
  const vertical = (x: number): string =>
    `<line x1="${rounded(x)}" y1="${rounded(area.y)}"` +
    ` x2="${rounded(x)}" y2="${rounded(area.y + area.height)}"` +
    ` stroke="${guideColor}" stroke-width="${rounded(guideWidth)}"` +
    `${figureKey('guide-cursor-vertical')}/>`
  if (guideCursorMode === 'crosshair') {
    return [
      vertical(guideCursorPoint.x),
      `<line x1="${rounded(area.x)}" y1="${rounded(guideCursorPoint.y)}"` +
        ` x2="${rounded(area.x + area.width)}" y2="${rounded(guideCursorPoint.y)}"` +
        ` stroke="${guideColor}" stroke-width="${rounded(guideWidth)}"` +
        `${figureKey('guide-cursor-horizontal')}/>`,
    ]
  }
  return guideCursorMode === 'single-vertical' ? [vertical(guideCursorPoint.x)] : []
}

// Spec: ZO-16, FR-110, IMPS-1544, IMPS-1547, IMPS-1548, IMPS-1565, IMPS-1566, IMPS-529, IMPS-844, EP-6
/** @purity pure */
export function overlayParts(input: OverlaysInput): OverlayParts {
  const { geometry, settings, themed, selectedBoxes, selectedComments } = input
  const fillParts: string[] = []
  const linkParts: string[] = []
  const progressLineParts: string[] = []
  const annotationParts: string[] = []
  const selectionParts: string[] = []
  const annotationColor = themed('S-312')

  if (geometry.progressLine.length > 0 && isCanvasElementVisible(settings, 'isProgressLineVisible')) {
    progressLineParts.push(
      `<polyline points="${pointsOf(geometry.progressLine)}" fill="none"` +
        ` stroke="${themed('S-160')}" stroke-width="${rounded(settings.progressLineWidth)}"` +
        `${figureKey('progress-line')}/>`,
    )
  }

  const statusLine = statusLineSvg(input)
  if (statusLine !== null) linkParts.push(statusLine)
  linkParts.push(...dualCursorLines(input))
  linkParts.push(...guideCursorLines(input))

  for (const box of geometry.highlightBoxes) {
    const drawn = highlightBoxSvg(box, input, annotationColor)
    fillParts.push(...drawn.fill)
    linkParts.push(...drawn.frame)
    if (selectedBoxes.has(box.id)) selectionParts.push(...drawn.selection)
  }

  for (const box of geometry.commentBoxes) {
    annotationParts.push(...commentBoxSvg(box, input, annotationColor))
    if (selectedComments.has(box.id)) {
      selectionParts.push(
        selectionFrameSvg(box.body, themed('S-151'), `comment-${box.id}-frame`),
        commentHandleSvg(box, themed('S-146'), themed('S-151')),
      )
    }
  }
  annotationParts.push(...hyperlinkMarkParts(input))
  return { fillParts, linkParts, progressLineParts, annotationParts, selectionParts }
}

// Spec: IMPS-2030, IMPS-2032, IV-25
interface DrawnHyperlink {
  readonly address: string
}

type LinkedRow = { readonly hyperlinkAddress?: string }

// Spec: IV-25
// Why: the places of the addresses that run in the page, as the document invariant reads them.
/** @purity pure */
function runningHyperlinksOf(schedule: ScheduleData): ReadonlySet<string> {
  return new Set(scheduleViolations(schedule, {}, ['IV-25']).map(/** @purity pure */ (one) => one.at))
}

/** @purity pure */
function drawnHyperlinksOf<TKey>(
  schedule: ScheduleData, running: ReadonlySet<string>, list: 'tasks' | 'commentBoxes', keyOf: (row: never) => TKey,
): ReadonlyMap<TKey, DrawnHyperlink> {
  const drawn = new Map<TKey, DrawnHyperlink>()
  for (const [index, row] of ((schedule[list] ?? []) as readonly LinkedRow[]).entries()) {
    const address = row.hyperlinkAddress?.trim() ?? ''
    if (address === '' || running.has(`/scheduleData/${list}/${index}/hyperlinkAddress`)) continue
    drawn.set(keyOf(row as never), { address })
  }
  return drawn
}

// Spec: IMPS-2031, EZ-2
// Why: a new tab that hears neither this page nor the press; the input source leaves the press to the browser.
const HYPERLINK_LINK_ATTRIBUTES = 'target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer" data-grs-hyperlink="icon"'

// Why: the paths of table T-109 IC-171 (figure F-019) on its 24-unit grid: a square with an arrow out of its top right.
const HYPERLINK_GLYPH_PATHS: readonly string[] = [
  'M10 5 H6 a2 2 0 0 0 -2 2 v11 a2 2 0 0 0 2 2 h11 a2 2 0 0 0 2 -2 v-4',
  'M14 4 H20 V10',
  'M20 4 L11 13',
]

const HYPERLINK_GLYPH_GRID = 24

const TASK_MARK_OF_FONT = 0.7
const COMMENT_MARK_OF_FONT = 0.9

// Spec: IC-171, IMPS-2030, IMPS-2031, IMPS-2032
// Why: on the screen the mark is the browser's own link; the exported picture draws the same mark without one.
/** @purity pure */
function hyperlinkMarkSvg(link: DrawnHyperlink, box: ScreenRect, ink: string, picture: SchedulePicture, key: string): string {
  const paths = HYPERLINK_GLYPH_PATHS.map(/** @purity pure */ (d) =>
    `<path d="${d}" fill="none" stroke="${ink}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`,
  ).join('')
  const glyph =
    `<g transform="translate(${rounded(box.x)} ${rounded(box.y)}) scale(${rounded(box.width / HYPERLINK_GLYPH_GRID)})">` +
    `<rect width="${HYPERLINK_GLYPH_GRID}" height="${HYPERLINK_GLYPH_GRID}" fill="transparent"/>${paths}</g>`
  if (picture !== 'screen') return `<g${figureKey(key)}>${glyph}</g>`
  return `<a href="${escaped(link.address)}" ${HYPERLINK_LINK_ATTRIBUTES} style="cursor:pointer"${figureKey(key)}>${glyph}</a>`
}

// Spec: IMPS-2030, IMPS-2032
// Why: a task's mark on its name label's top right, its middle on the glyphs' top; a comment's on the box's corner.
/** @purity pure */
function hyperlinkMarkParts(input: OverlaysInput): readonly string[] {
  const { schedule, geometry, layout, themed } = input
  if (schedule === undefined) return []
  const picture = input.picture ?? 'screen'
  const parts: string[] = []
  const running = runningHyperlinksOf(schedule)
  const ofTask = drawnHyperlinksOf(schedule, running, 'tasks', /** @purity pure */ (row: { readonly uid: number }) => row.uid)
  const figures = new Map(geometry.tasks.map(/** @purity pure */ (one) => [one.taskUid, one]))
  for (const placed of layout.placements) {
    const { taskUid } = placed
    const link = ofTask.get(taskUid)
    const task = figures.get(taskUid)
    if (link === undefined || task?.label === null || task === undefined || placed.label === '') continue
    const size = placed.labelFontSize * TASK_MARK_OF_FONT
    const top = bandBaselineYOf(task.label, placed.labelFontSize) - placed.labelFontSize * 0.75 - size / 2
    const box = { x: task.label.x + task.label.width + 1, y: top, width: size, height: size }
    parts.push(hyperlinkMarkSvg(link, box, themed('S-168'), picture, `task-${taskUid}-hyperlink`))
  }
  const ofComment = drawnHyperlinksOf(schedule, running, 'commentBoxes', /** @purity pure */ (row: { readonly id: string }) => row.id)
  for (const box of geometry.commentBoxes) {
    const link = ofComment.get(box.id)
    if (link === undefined) continue
    const size = box.fontSize * COMMENT_MARK_OF_FONT
    const at = { x: box.body.x + box.body.width - size / 2, y: box.body.y - size / 2, width: size, height: size }
    parts.push(hyperlinkMarkSvg(link, at, input.chosen(box.textColor, 'outline') ?? themed('S-147'), picture, `comment-${box.id}-hyperlink`))
  }
  return parts
}

// Spec: SJ-10, S-555, S-556, S-588, S-227
// Why: the one box the ring is drawn on and the ripple starts from, so the two cannot part; a task whose
// plan figure is not drawn (no plan dates, or the plan hidden) gets none.
/** @purity pure */
export function jumpLandingRingOf(layout: ScheduleLayout, geometry: DrawnGeometry, target: LandedTarget): JumpLandingRing | null {
  if (target.kind === 'task') {
    const figure = geometry.tasks.find((one) => one.taskUid === target.taskUid)
    if (figure === undefined || figure.plan === null || figure.hasPlanDates === false) return null
  }
  const box = landedShapeBoxOf(layout, geometry, target)
  if (box === null) return null
  const gap = NOT_STORED_JUMP_LANDING_RING_SIZES['S-555']
  return {
    inner: { x: box.x - gap, y: box.y - gap, width: box.width + 2 * gap, height: box.height + 2 * gap },
    lineWidth: NOT_STORED_JUMP_LANDING_RING_SIZES['S-556'],
    cornerRadius: NOT_STORED_JUMP_LANDING_RING_SIZES['S-588'],
  }
}

type RingInput = Pick<OverlaysInput, 'geometry' | 'layout' | 'themed'> & { readonly isMonochrome: boolean }

// Spec: SJ-10, ZO-8, EP-12, FR-098, S-587
// Why: a ring around a task below the pinned band scrolls under it, so it is handed back apart from one that stands in the band.
/** @purity pure */
export function jumpLandingRingParts(
  viewer: ViewerValues,
  input: RingInput & Pick<OverlaysInput, 'isOperationStateDrawn'>,
): { readonly pinned: readonly string[]; readonly scrolling: readonly string[] } {
  const mark = viewer.currentLandingMarkDisplayState
  if (!input.isOperationStateDrawn || mark?.kind !== 'shown' || mark.landedBy !== 'jump') return { pinned: [], scrolling: [] }
  const ring = jumpLandingRingOf(input.layout, input.geometry, mark.landedTarget)
  const related = relatedTaskRingParts(mark.landedRelatedTasks ?? [], input)
  if (ring === null) return related
  const svg = ringSvg(ring, input.themed('S-587'), input.isMonochrome, JUMP_LANDING_RING_ROLE, 'jump-landing')
  const target = mark.landedTarget
  const isPinned = target.kind === 'task' && isPinnedTask(input, target.taskUid)
  const placed = isPinned || target.kind === 'commentBox' ? { pinned: [svg], scrolling: [] } : { pinned: [], scrolling: [svg] }
  return { pinned: [...related.pinned, ...placed.pinned], scrolling: [...related.scrolling, ...placed.scrolling] }
}

/** @purity pure */
function isPinnedTask(input: Pick<OverlaysInput, 'geometry'>, taskUid: number): boolean {
  return input.geometry.pinnedBand?.pinnedTaskUids.has(taskUid) === true
}

// Spec: SJ-10, S-556, S-588
// Why: a line `outward` of the inner edge keeps the band's rounding: further out rounds more, further in less.
/** @purity pure */
function ringLineSvg(ring: JumpLandingRing, outward: number, width: number, stroke: string, role: string, key: string): string {
  const radius = Math.max(0, ring.cornerRadius + outward - ring.lineWidth / 2)
  return (
    `<rect x="${rounded(ring.inner.x - outward)}" y="${rounded(ring.inner.y - outward)}"` +
    ` width="${rounded(ring.inner.width + 2 * outward)}" height="${rounded(ring.inner.height + 2 * outward)}"` +
    ` rx="${rounded(radius)}" ry="${rounded(radius)}"` +
    ` fill="none" stroke="${stroke}" stroke-width="${rounded(width)}"` +
    ` data-role="${role}"${figureKey(key)}/>`
  )
}

// Spec: SJ-10, FR-041, S-556
/** @purity pure */
function ringSvg(ring: JumpLandingRing, stroke: string, isMonochrome: boolean, role: string, key: string): string {
  const width = ring.lineWidth
  if (!isMonochrome) return ringLineSvg(ring, width / 2, width, stroke, role, key)
  const third = width / 3
  return (
    ringLineSvg(ring, width - third / 2, third, stroke, role, key) + ringLineSvg(ring, third / 2, third, stroke, role, key)
  )
}

// Spec: RW-13, SJ-10, S-573, TV-3, EL-17
// Why: SJ-10's ring in S-573 and with no ripple; a related task the picture does not draw gets none (RW-13).
/** @purity pure */
function relatedTaskRingParts(
  taskUids: readonly number[],
  input: RingInput,
): { readonly pinned: readonly string[]; readonly scrolling: readonly string[] } {
  const pinned: string[] = []
  const scrolling: string[] = []
  for (const taskUid of taskUids) {
    const ring = jumpLandingRingOf(input.layout, input.geometry, { kind: 'task', taskUid })
    if (ring === null) continue
    const svg = ringSvg(ring, input.themed('S-573'), input.isMonochrome, RELATED_TASK_RING_ROLE, `jump-related-${taskUid}`)
    if (isPinnedTask(input, taskUid)) pinned.push(svg)
    else scrolling.push(svg)
  }
  return { pinned, scrolling }
}

export interface DefsAndLayer { readonly defsParts: readonly string[]; readonly layerParts: readonly string[] }

// Spec: ZO-12
/** @purity pure */
function watermarkParts(
  area: ScreenRect, width: number, watermark: Watermark | null, themed: (specTableRowId: string) => string, isDarkTheme: boolean,
): DefsAndLayer {
  if (watermark === null) return { defsParts: [], layerParts: [] }
  const box = `x="${rounded(area.x)}" y="${rounded(area.y)}" width="${rounded(area.width)}" height="${rounded(area.height)}"`
  const clipId = `grs-watermark-clip-${pictureId(`${rounded(area.x)}x${rounded(area.y)}|${rounded(area.width)}x${rounded(area.height)}`)}`
  return { defsParts: [`<clipPath id="${clipId}"><rect ${box}/></clipPath>`], layerParts: [watermarkSvg(area, width, watermark, themed('S-223'), clipId, isDarkTheme)] }
}

// Spec: ZO-11
// Why: FR-009 calls it a tentative dependency line, so it takes the line's own color, width and head.
// Trap: the head is a definition, not ink: inside ZO-11's group it would sit in a drawn layer.
/** @purity pure */
function tentativeLinkParts(
  link: DrawnGeometry['dependencies'][number] | null, settings: DrawnSettings, themed: (specTableRowId: string) => string, width: number, height: number,
): DefsAndLayer {
  if (link === null) return { defsParts: [], layerParts: [] }
  const arrowId = `grs-tentative-arrow-${pictureId(`${rounded(width)}x${rounded(height)}`)}`
  const arrow = dependencyArrowSvg(arrowId, settings, themed('S-159'))
  const line =
    `<polyline points="${pointsOf(link.points)}" fill="none" stroke="${themed('S-159')}"` +
    ` stroke-width="${rounded(settings.dependencyWidth)}" marker-end="url(#${arrowId})"/>`
  return { defsParts: [arrow], layerParts: [line] }
}

// Spec: ZO-11, ZO-12
/** @purity pure */
export function tentativeAndWatermarkOf(inputs: SvgInputs, drawn: PictureDrawing): { readonly tentative: DefsAndLayer; readonly watermark: DefsAndLayer } {
  const { drawing, dark, width, height } = drawn
  const tentativeLink = inputs[13] ?? null
  return {
    tentative: tentativeLinkParts(drawing.isOperationStateDrawn ? tentativeLink : null, drawing.settings, drawing.themed, width, height),
    watermark: watermarkParts(drawing.area, width, inputs[12] ?? null, drawing.themed, dark),
  }
}

