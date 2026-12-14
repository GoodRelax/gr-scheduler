// File: SvgRenderer: the picture beneath as keyed pieces, built past the drawn range and moved by the view (IMPS-2053, IMPS-2054).
// @unit      UF-254  (docs/spec/05-07-design.md, table T-075)
// @component SvgRenderer, layer Adapter (table T-062)
// @purity    pure

import type { DrawnGeometry } from '../../entity/layout-engine/schedule-geometry/schedule-geometry'
import { xFromDay, type ScheduleLayout } from '../../entity/layout-engine/schedule-layout/schedule-layout'
import type { ScreenRect, ScreenRegions } from '../../entity/layout-engine/screen-regions/screen-regions'
import { pulledFiguresOf } from './pulled-labels'
import { gridParts, rulerMarksShownAt, type PictureReach, type RulerPlan } from './schedule-grid'
import { jumpLandingRingParts, overlayParts, parentTaskParts, tentativeAndWatermarkOf } from './schedule-overlays'
import {
  barBoxOf,
  dependencyLinkParts,
  endedTasksOf,
  isCulled,
  taskFigureParts,
  type HaloCut,
  type TaskFigureParts,
} from './schedule-task-figures'
import {
  baselinePartsOf,
  beneathLayersOf,
  boxOfPoints,
  groundClipped,
  pictureDrawingOf,
  pictureHeadOf,
  rulerPlanFor,
  type PictureDrawing,
  type PictureSource,
  type SvgInputs,
} from './svg-renderer'

// Spec: IF-1, IMPS-2074
export type PieceCoordinateSpace = 'document' | 'band' | 'screen'

// Spec: IF-1, IMPS-2054
// Why: clip names the cut the piece stands in: the lanes' ground, the ground and the rest below the pinned band, or none.
export interface PicturePiece {
  readonly key: string
  readonly layer: string
  readonly space: PieceCoordinateSpace
  readonly clip: 'lanes' | 'belowBand' | 'none'
  readonly svg: string
}

// Spec: IF-1, IMPS-2053
export interface PictureShift {
  readonly x: number
  readonly y: number
}

// Why: a piece as a source holds it: the box DA-7 culls it by (built place) and the task it draws, if any.
interface SourcePiece {
  readonly key: string
  readonly space: PieceCoordinateSpace
  readonly svg: string
  readonly box: ScreenRect | null
  readonly taskAt: number | null
}

type Sources = Partial<Record<PictureSource, readonly SourcePiece[]>>

interface StillCut {
  readonly cut: HaloCut
  readonly space: PieceCoordinateSpace
  readonly taskAt: number
  readonly barBox: ScreenRect | null
}

// Spec: IMPS-2053
// Why: the view place the pieces were built on, read off the layout as the time axis and the first scrolling task group.
interface PictureAnchor {
  readonly originDay: ScheduleLayout['originDay']
  readonly originX: number
  readonly pxPerDay: number
  readonly scrollingAt: number
  readonly scrollingY: number
  readonly heights: number
  readonly regions: ScreenRegions
}

// Spec: CA-1, IMPS-2053, IMPS-2038
// Why: what a frame takes over unbuilt; the tasks pulled at the anchor are built each frame instead (IMPS-2038).
interface StillPicture {
  readonly sources: Sources
  readonly defs: readonly SourcePiece[]
  readonly cuts: readonly StillCut[]
  readonly ruler: RulerPlan
  readonly taskAts: readonly number[]
  readonly builtEachFrame: ReadonlySet<number>
}

// Spec: IF-1, CA-1, IMPS-2053, IMPS-2054
export interface BeneathPicture {
  readonly head: string
  readonly groundClipId: string
  readonly scrollClipId: string | null
  readonly pieces: readonly PicturePiece[]
  readonly anchor: PictureAnchor
  readonly reach: PictureReach
  readonly still: StillPicture
}

type TaskField = Exclude<keyof TaskFigureParts, 'haloCuts'>

// Why: where each list of a task's figures goes, pinned or scrolling; the three without a pinned list keep one source.
const TASK_SOURCES: readonly (readonly [TaskField, PictureSource, PictureSource])[] = [
  ['planParts', 'plan', 'planPinned'], ['planPartsPinned', 'plan', 'planPinned'],
  ['guideParts', 'guide', 'guidePinned'], ['guidePartsPinned', 'guide', 'guidePinned'],
  ['actualParts', 'actual', 'actualPinned'], ['actualPartsPinned', 'actual', 'actualPinned'],
  ['markerParts', 'marker', 'markerPinned'], ['markerPartsPinned', 'marker', 'markerPinned'],
  ['labelParts', 'label', 'labelPinned'], ['labelPartsPinned', 'label', 'labelPinned'],
  ['deadlineParts', 'deadline', 'deadlinePinned'], ['deadlinePartsPinned', 'deadline', 'deadlinePinned'],
  ['endOutlineParts', 'endOutline', 'endOutline'], ['selectionParts', 'taskSelection', 'taskSelection'],
  ['handleParts', 'handle', 'handle'],
]

const NO_REACH: PictureReach = { x: 0, y: 0 }

// Why: an element count of a part; text and attribute values arrive escaped (escaped), so every '<' opens a tag.
/** @purity pure */
function topElementCountOf(svg: string): number {
  let depth = 0
  let count = 0
  for (let at = svg.indexOf('<'); at !== -1; at = svg.indexOf('<', at + 1)) {
    if (svg[at + 1] === '/') {
      depth -= 1
      continue
    }
    if (depth === 0) count += 1
    if (svg[svg.indexOf('>', at) - 1] !== '/') depth += 1
  }
  return count
}

// Spec: IF-1, UF-49
// Why: one piece is one child of its holder, so a piece of more elements is grouped.
/** @purity pure */
function oneElementOf(parts: readonly string[]): string {
  const joined = parts.join('')
  return joined === '' || topElementCountOf(joined) === 1 ? joined : `<g>${joined}</g>`
}

/** @purity pure */
function figureKeyIn(svg: string): string | null {
  return /data-figure="([^"]*)"/.exec(svg)?.[1] ?? null
}

/** @purity pure */
function stringPieces(parts: readonly string[], space: PieceCoordinateSpace, head: string): readonly SourcePiece[] {
  return parts.filter((one) => one !== '').map(/** @purity pure */ (svg, at) => ({
    key: `${head}|${figureKeyIn(svg) ?? at}`, space, svg: oneElementOf([svg]), box: null, taskAt: null,
  }))
}

/** @purity pure */
function pushed(into: Map<PictureSource, SourcePiece[]>, source: PictureSource, piece: SourcePiece): void {
  const list = into.get(source)
  if (list === undefined) into.set(source, [piece])
  else list.push(piece)
}

interface TaskPieces {
  readonly sources: Map<PictureSource, SourcePiece[]>
  readonly cuts: StillCut[]
}

// Spec: IMPS-2054, DA-7, IMPS-2053
// Why: one task's figures, keyed by the task's uid in each source; every piece but the deadline culls by the bar's box.
/** @purity pure */
function addTaskPieces(
  out: TaskPieces, drawing: PictureDrawing['drawing'], geometry: DrawnGeometry, at: number, space: 'still' | 'screen',
  emphasis: Pick<PictureDrawing['drawing'], 'selectedLinks' | 'landingLink'>,
): void {
  const task = geometry.tasks[at]
  if (task === undefined) return
  const isPinned = geometry.pinnedBand?.pinnedTaskUids.has(task.taskUid) === true
  const placed = drawing.placedOf.get(task.taskUid)
  const figures = taskFigureParts({ ...drawing, ...emphasis, geometry: { ...geometry, tasks: [task] } })
  const pieceSpace: PieceCoordinateSpace = space === 'screen' ? 'screen' : isPinned ? 'band' : 'document'
  const barBox = placed === undefined ? null : barBoxOf(placed)
  for (const [field, scrolling, pinned] of TASK_SOURCES) {
    const svg = oneElementOf(figures[field])
    if (svg === '') continue
    const source = isPinned ? pinned : scrolling
    const box = field.startsWith('deadline') ? boxOfPoints(task.deadline?.outline ?? []) : barBox
    pushed(out.sources, source, { key: `${source}|task-${task.taskUid}`, space: pieceSpace, svg, box, taskAt: at })
  }
  for (const cut of figures.haloCuts) out.cuts.push({ cut, space: pieceSpace, taskAt: at, barBox })
}

// Spec: IMPS-2053, OD-6
/** @purity pure */
function gridBoxOf(svg: string): ScreenRect | null {
  const at = /** @purity pure */ (name: string): number => Number(new RegExp(` ${name}="([-\\d.]+)"`).exec(svg)?.[1] ?? Number.NaN)
  const box = svg.startsWith('<rect')
    ? { x: at('x'), y: at('y'), width: at('width'), height: at('height') }
    : svg.startsWith('<line')
      ? { x: Math.min(at('x1'), at('x2')), y: Math.min(at('y1'), at('y2')), width: Math.abs(at('x2') - at('x1')), height: Math.abs(at('y2') - at('y1')) }
      : null
  return box !== null && Object.values(box).every(Number.isFinite) ? box : null
}

// Spec: CA-1, IMPS-2053, IMPS-2054, IMPS-2038, FR-015
// Why: built once on the anchor and moved after; a pulled task and a line's ended task are left to each frame.
/** @purity pure */
function stillPictureOf(inputs: SvgInputs, built: PictureDrawing): StillPicture {
  const { drawing } = built
  const geometry = drawing.geometry
  const pieces: TaskPieces = { sources: new Map(), cuts: [] }
  const builtEachFrame = new Set<number>()
  const taskAts: number[] = []
  const noEmphasis = { selectedLinks: new Set<string>(), landingLink: null }
  for (const [at, task] of geometry.tasks.entries()) {
    if (task.pulled !== undefined) {
      builtEachFrame.add(at)
      continue
    }
    taskAts.push(at)
    addTaskPieces(pieces, drawing, geometry, at, 'still', noEmphasis)
  }
  const grid = gridParts(drawing)
  pieces.sources.set('grid', grid.bandParts.map(/** @purity pure */ (svg, at) => ({
    key: `grid|${figureKeyIn(svg) ?? at}`, space: grid.scrollingAt.has(at) ? 'document' : 'band', svg, box: gridBoxOf(svg), taskAt: null,
  })))
  for (const [at, outline] of geometry.baselineOutlines.entries()) {
    const parts = baselinePartsOf({ ...drawing, geometry: { ...geometry, baselineOutlines: [outline] } })
    const svg = oneElementOf([...parts.baselinePartsPinned, ...parts.baselineParts])
    if (svg === '') continue
    const source: PictureSource = outline.isPinned ? 'baselinePinned' : 'baseline'
    pushed(pieces.sources, source, { key: `${source}|${at}`, space: outline.isPinned ? 'band' : 'document', svg, box: outline.box, taskAt: null })
  }
  const { watermark } = tentativeAndWatermarkOf(inputs, built)
  pieces.sources.set('watermark', [...stringPieces(watermark.layerParts, 'screen', 'watermark')])
  const [groundClip = ''] = groundClipped(drawing, ['-'])
  return {
    sources: Object.fromEntries(pieces.sources) as Sources,
    defs: stringPieces([...built.scrollClip, groundClip, ...watermark.defsParts], 'screen', 'defs-still'),
    cuts: pieces.cuts,
    ruler: rulerPlanFor(inputs, built),
    taskAts,
    builtEachFrame,
  }
}

// Spec: CA-1, IMPS-2053
/** @purity pure */
function anchorOf(layout: ScheduleLayout, regions: ScreenRegions): PictureAnchor {
  const scrollingAt = layout.taskGroups.findIndex(/** @purity pure */ (one) => one.isPinned !== true)
  return {
    originDay: layout.originDay,
    originX: layout.originX,
    pxPerDay: layout.pxPerDay,
    scrollingAt,
    scrollingY: layout.taskGroups[scrollingAt]?.y ?? 0,
    heights: layout.taskGroups.reduce(/** @purity pure */ (sum, one) => sum + one.height, 0),
    regions,
  }
}

/** @purity pure */
function isSameRect(a: ScreenRect, b: ScreenRect): boolean {
  return a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height
}

// Spec: CA-1, IMPS-2053, IF-1
// Why: the one judge of a rebuild (PI-19): null once the drawn range leaves the built range or the zoom or regions differ.
/** @purity pure */
export function beneathPictureShiftOf(picture: BeneathPicture, layout: ScheduleLayout, regions: ScreenRegions): PictureShift | null {
  const { anchor, reach } = picture
  const heights = layout.taskGroups.reduce(/** @purity pure */ (sum, one) => sum + one.height, 0)
  const isSameRegions = (['scheduleCanvas', 'timeRuler', 'taskGroupArea'] as const).every(
    /** @purity pure */ (name) => isSameRect(anchor.regions[name], regions[name]),
  )
  if (layout.pxPerDay !== anchor.pxPerDay || heights !== anchor.heights || !isSameRegions) return null
  const x = anchor.originDay === null ? layout.originX - anchor.originX : xFromDay(layout, anchor.originDay) - anchor.originX
  const y = (layout.taskGroups[anchor.scrollingAt]?.y ?? anchor.scrollingY) - anchor.scrollingY
  if (Math.abs(x) > reach.x || Math.abs(y) > reach.y) return null
  return { x, y }
}

/** @purity pure */
function movedBox(box: ScreenRect, space: PieceCoordinateSpace, shift: PictureShift): ScreenRect {
  if (space === 'screen') return box
  return { ...box, x: box.x + shift.x, y: box.y + (space === 'document' ? shift.y : 0) }
}

// Why: the still list (in task order) with the frame's pieces put back in that order, the culled and the rebuilt left out.
/** @purity pure */
function mergedByTask(
  still: readonly SourcePiece[], built: readonly SourcePiece[], isShown: (piece: SourcePiece) => boolean,
): readonly SourcePiece[] {
  const out: SourcePiece[] = []
  let next = 0
  for (const piece of still) {
    if (!isShown(piece)) continue
    while (next < built.length && (built[next]?.taskAt ?? 0) < (piece.taskAt ?? 0)) out.push(built[next++] as SourcePiece)
    out.push(piece)
  }
  return [...out, ...built.slice(next)]
}

// Spec: IMPS-2038, IMPS-2039, IMPS-2043, SL-8
// Why: the tasks built this frame: pulled at the anchor or now, and the tasks a selected or landing line ends on.
/** @purity pure */
function tasksBuiltNow(still: StillPicture, drawn: PictureDrawing): readonly number[] {
  const { geometry } = drawn.drawing
  const ats = new Set(still.builtEachFrame)
  for (const at of still.taskAts) if (geometry.tasks[at]?.pulled !== undefined) ats.add(at)
  const ended = endedTasksOf(drawn.drawing)
  if (ended.size > 0) for (const [at, task] of geometry.tasks.entries()) if (ended.has(task.taskUid)) ats.add(at)
  return [...ats].sort(/** @purity pure */ (a, b) => a - b)
}

// Spec: IMPS-2053, IMPS-2054, IMPS-2076, IMPS-2077, IMPS-2038, T-020
// Why: the still pieces the frame's drawn range takes (moved), and the pieces built for this frame on its view.
/** @purity pure */
function shownSourcesOf(inputs: SvgInputs, still: StillPicture, drawn: PictureDrawing, shift: PictureShift): {
  readonly sources: Sources; readonly defs: readonly SourcePiece[]
} {
  const { drawing } = drawn
  const geometry = drawing.geometry
  const rebuilt = tasksBuiltNow(still, drawn)
  const rebuiltSet = new Set(rebuilt)
  const now: TaskPieces = { sources: new Map(), cuts: [] }
  for (const at of rebuilt) addTaskPieces(now, drawing, geometry, at, 'screen', drawing)
  const pulled = pulledFiguresOf({
    ...drawing, pullEdge: drawing.area.x,
    geometry: { ...geometry, tasks: rebuilt.flatMap(/** @purity pure */ (at) => geometry.tasks[at] ?? []) },
  })
  /** @purity pure */
  const isShown = (piece: SourcePiece): boolean =>
    !(piece.taskAt !== null && rebuiltSet.has(piece.taskAt)) && !isCulled(piece.box === null ? null : movedBox(piece.box, piece.space, shift), drawing)
  const cuts = [
    ...still.cuts.filter(/** @purity pure */ (one) => !rebuiltSet.has(one.taskAt) &&
      !isCulled(one.barBox === null ? null : movedBox(one.barBox, one.space, shift), drawing))
      .map(/** @purity pure */ (one) => ({ ...one, cut: { ...one.cut, box: movedBox(one.cut.box, one.space, shift) } })),
    ...now.cuts,
  ].sort(/** @purity pure */ (a, b) => a.taskAt - b.taskAt).map(/** @purity pure */ (one) => one.cut)
  const links = dependencyLinkParts({
    ...drawing, haloCuts: cuts, arrowId: drawn.arrowId, dependencyHaloMaskId: drawn.haloMaskIdOf(cuts.length),
    width: drawn.width, height: drawn.height,
  })
  const overlays = overlayParts(drawing)
  const ring = jumpLandingRingParts(inputs[7], drawing)
  const { tentative } = tentativeAndWatermarkOf(inputs, drawn)
  const sources: Record<string, readonly SourcePiece[]> = {}
  for (const [source, list] of Object.entries(still.sources) as [PictureSource, readonly SourcePiece[]][]) {
    sources[source] = mergedByTask(list, now.sources.get(source) ?? [], isShown)
  }
  for (const [source, list] of now.sources) if (sources[source] === undefined) sources[source] = list
  const frame = (parts: readonly string[], source: PictureSource): readonly SourcePiece[] => stringPieces(parts, 'screen', source)
  Object.assign(sources, {
    fills: frame(overlays.fillParts, 'fills'), linkPinned: frame(links.pinnedLinkParts, 'linkPinned'), link: frame(links.linkParts, 'link'),
    parentTask: frame(parentTaskParts(geometry, drawing.settings, drawing.themed, drawing.isOperationStateDrawn), 'parentTask'),
    overlayLines: frame(overlays.linkParts, 'overlayLines'), ringPinned: frame(ring.pinned, 'ringPinned'), ring: frame(ring.scrolling, 'ring'),
    resumePinned: frame(pulled.resumePartsPinned, 'resumePinned'), resume: frame(pulled.resumeParts, 'resume'),
    markPinned: frame(pulled.markPartsPinned, 'markPinned'), mark: frame(pulled.markParts, 'mark'),
    progressLine: frame(overlays.progressLineParts, 'progressLine'), annotations: frame(overlays.annotationParts, 'annotations'),
    selectedLinkPinned: frame(links.pinnedSelectedLinkParts, 'selectedLinkPinned'), selectedLink: frame(links.selectedLinkParts, 'selectedLink'),
    overlaySelection: frame(overlays.selectionParts, 'overlaySelection'), tentative: frame(tentative.layerParts, 'tentative'),
  })
  return { sources, defs: [...still.defs, ...stringPieces([...links.defsParts, ...tentative.defsParts], 'screen', 'defs')] }
}

// Spec: IF-1, IMPS-2054, T-020
// Why: the layers in table T-020's order; the ruler after every row; a key repeated in a layer takes a count.
/** @purity pure */
function piecesOf(shown: { readonly sources: Sources; readonly defs: readonly SourcePiece[] }, still: StillPicture, drawn: PictureDrawing,
                  shiftX: number): readonly PicturePiece[] {
  const out: PicturePiece[] = shown.defs.map(/** @purity pure */ (one) => ({ key: one.key, layer: 'defs', space: one.space, clip: 'none', svg: one.svg }))
  const scrollingClip = drawn.hasPinnedTaskGroups ? 'belowBand' : 'lanes'
  for (const layer of beneathLayersOf(shown.sources)) {
    const slots = [[layer.first, 'lanes'], [layer.scrolling, scrollingClip], [layer.after, 'lanes']] as const
    for (const [list, clip] of slots) {
      for (const one of list) out.push({ key: `${layer.row}|${one.key}`, layer: layer.row, space: one.space, clip, svg: one.svg })
    }
  }
  for (const mark of rulerMarksShownAt(still.ruler, shiftX)) {
    out.push({ key: `ruler|${mark.key}`, layer: 'ruler', space: mark.isMoved ? 'band' : 'screen', clip: 'none', svg: mark.svg })
  }
  const seen = new Map<string, number>()
  return out.map(/** @purity pure */ (one) => {
    const count = seen.get(one.key) ?? 0
    seen.set(one.key, count + 1)
    return count === 0 ? one : { ...one, key: `${one.key}#${count}` }
  })
}

// Spec: IF-1, IMPS-2053, IMPS-2054, CA-1, FR-080
// Why: held is moved while beneathPictureShiftOf allows, else built past the drawn range; with none held, on it.
// Trap: the screen picture only; the export stays svgFromSchedule (FR-080).
/** @purity pure */
export function beneathPictureFromSchedule(inputs: SvgInputs, held: BeneathPicture | null): BeneathPicture {
  const [, , layout, , regions] = inputs
  const kept = held === null ? null : beneathPictureShiftOf(held, layout, regions)
  const drawn = pictureDrawingOf(inputs)
  if (held !== null && kept !== null) {
    return { ...held, pieces: piecesOf(shownSourcesOf(inputs, held.still, drawn, kept), held.still, drawn, kept.x) }
  }
  const area = regions.taskGroupArea
  const reach = held !== null ? { x: area.width, y: area.height } : NO_REACH
  const built = pictureDrawingOf(inputs, reach)
  const still = stillPictureOf(inputs, built)
  const atAnchor = { x: 0, y: 0 }
  return {
    head: pictureHeadOf(inputs, drawn),
    groundClipId: /id="([^"]*)"/.exec(still.defs.find(/** @purity pure */ (one) => one.key.startsWith('defs-still|') && one.svg.includes('grs-ground-clip-'))?.svg ?? '')?.[1] ?? '',
    scrollClipId: drawn.hasPinnedTaskGroups ? drawn.scrollClipId : null,
    pieces: piecesOf(shownSourcesOf(inputs, still, drawn, atAnchor), still, drawn, 0),
    anchor: anchorOf(layout, regions),
    reach,
    still,
  }
}

// Spec: IF-1, IMPS-2054
/** @purity pure */
function pieceRunsOf(pieces: readonly PicturePiece[]): readonly (readonly PicturePiece[])[] {
  const runs: PicturePiece[][] = []
  let last = ''
  for (const piece of pieces) {
    const signature = `${piece.layer}|${piece.clip}|${piece.space}`
    const run = runs[runs.length - 1]
    if (run !== undefined && signature === last) run.push(piece)
    else runs.push([piece])
    last = signature
  }
  return runs
}

// Spec: IF-1, IMPS-2053
/** @purity pure */
function pieceMoveOf(space: PieceCoordinateSpace, shift: PictureShift): string | null {
  if (space === 'screen') return null
  const y = space === 'document' ? shift.y : 0
  if (shift.x === 0 && y === 0) return null
  return `translate(${Math.round(shift.x * 100) / 100} ${Math.round(y * 100) / 100})`
}

// Spec: IF-1, IMPS-2053, IMPS-2054, IR-4
// Why: the picture as one string, held the same way the surface holds it, for a record and for a check.
/** @purity pure */
export function beneathPictureSvgOf(picture: BeneathPicture, shift: PictureShift): string {
  const layers = new Map<string, string[]>()
  for (const run of pieceRunsOf(picture.pieces)) {
    const first = run[0] as PicturePiece
    const move = pieceMoveOf(first.space, shift)
    const inner = `<g${move === null ? '' : ` transform="${move}"`}>${run.map(/** @purity pure */ (one) => one.svg).join('')}</g>`
    const held = first.clip === 'belowBand' && picture.scrollClipId !== null ? `<g clip-path="url(#${picture.scrollClipId})">${inner}</g>` : inner
    const layer = layers.get(first.layer) ?? []
    layer.push(held)
    layers.set(first.layer, layer)
  }
  const body = [...layers.entries()].map(/** @purity pure */ ([layer, held]) => (layer.startsWith('ZO-')
    ? `<g clip-path="url(#${picture.groundClipId})"><g data-zo="${layer}">${held.join('')}</g></g>`
    : `<g data-picture="${layer}">${held.join('')}</g>`))
  return `${picture.head}${body.join('')}</svg>`
}
