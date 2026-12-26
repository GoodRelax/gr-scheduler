// File: SingleHtmlShell frame loop: draws the pointer shape of table T-269 for the grab area under the pointer.
// @unit      UF-157  (docs/spec/05-07-design.md, table T-075)
// @component SingleHtmlShell, layer Framework (table T-062)
// @purity    non-pure

import type { itemAtPointer } from '../../entity/layout-engine/item-hit-area/item-hit-area'
import { regionAtPointer } from '../../entity/layout-engine/screen-regions/screen-regions'
import { armedOf } from '../../use-case/advance-screen-session/advance-screen-session'
import { hasDraggedPastThreshold, type PointerPress } from '../../adapter/input-command-translator/input-command-translator'
import type { ScreenPart } from '../../adapter/screen-renderer/screen-renderer'
import type { FrameLoopHands, FrameValues } from './frame-loop'
import type { WindowGrab } from './tool-windows-hold'
import { dualCursorFollowingIn } from './screen-session-queries'

type PointerFallback = 'ew-resize' | 'move' | 'pointer' | 'grab'

type DrawnPointer = `url(data:image/svg+xml,${string}) ${number} ${number}, ${PointerFallback}`

export type PointerShape =
  | 'default'
  | 'copy'
  | 'grabbing'
  | 'grab'
  | 'pointer'
  | 'col-resize'
  | 'move'
  | 'ew-resize'
  | 'ns-resize'
  | 'nwse-resize'
  | 'nesw-resize'
  | 'crosshair'
  | 'not-allowed'
  | DrawnPointer

export type ShowPointerShape = (shape: PointerShape | null) => void

export type Grabbed = NonNullable<ReturnType<typeof itemAtPointer>>

export type GrabbedArea = Grabbed['grab']

export type PointerRow =
  | 'PK-1'
  | 'PK-3'
  | 'PK-4'
  | 'PK-5'
  | 'PK-7'
  | 'PK-8'
  | 'PK-9'
  | 'PK-10'
  | 'PK-11'
  | 'PK-12'
  | 'PK-13'
  | 'PK-14'
  | 'PK-15'
  | 'PK-16'
  | 'PK-17'
  | 'PK-18'
  | 'PK-19'

export type PointerFacing = 'start' | 'end'

type PointerGrabArea = GrabbedArea

interface PointerOfGrab {
  readonly row: PointerRow
  readonly facing: PointerFacing
  readonly ink?: PointerInk
}

const POINTER_BY_GRAB: Readonly<Record<PointerGrabArea, PointerOfGrab | null>> = {
  'GA-1': { row: 'PK-1', facing: 'start' },
  'GA-2': { row: 'PK-1', facing: 'end' },
  'GA-3': { row: 'PK-1', facing: 'start', ink: 'filled' },
  'GA-4': { row: 'PK-1', facing: 'end', ink: 'filled' },
  'GA-5': { row: 'PK-1', facing: 'start', ink: 'filled' },
  'GA-6': { row: 'PK-1', facing: 'end', ink: 'filled' },
  'GA-7': { row: 'PK-3', facing: 'start' },
  'GA-8': { row: 'PK-3', facing: 'end' },
  'GA-9': { row: 'PK-8', facing: 'start' },
  'GA-10': { row: 'PK-1', facing: 'start' },
  'GA-11': { row: 'PK-1', facing: 'end' },
  'GA-12': { row: 'PK-1', facing: 'start', ink: 'filled' },
  'GA-13': { row: 'PK-1', facing: 'end', ink: 'filled' },
  'GA-14': { row: 'PK-8', facing: 'start' },
  'GA-15': { row: 'PK-5', facing: 'start' },
  'GA-16': { row: 'PK-5', facing: 'start', ink: 'filled' },
  'GA-17': { row: 'PK-5', facing: 'start', ink: 'filled' },
  'GA-18': { row: 'PK-7', facing: 'start' },
  'GA-19': { row: 'PK-4', facing: 'end' },
  'GA-20': { row: 'PK-9', facing: 'start' },
  'GA-21': { row: 'PK-1', facing: 'start', ink: 'filled' },
  'GA-22': { row: 'PK-1', facing: 'end', ink: 'filled' },
  'GA-24': { row: 'PK-7', facing: 'start' },
  'GR-10': null,
  'GR-11': null,
  'GR-14': null,
  'GR-16': { row: 'PK-10', facing: 'start' },
  'PTL-10': { row: 'PK-17', facing: 'start' },
}

// Why: read by row ID: the map above is exhaustive over the grab rows, and a row outside it has none.
const POINTER_BY_ROW_ID: Readonly<Record<string, PointerOfGrab | null | undefined>> =
  POINTER_BY_GRAB

type PointerInk = 'hollow' | 'filled'

const POINTER_INKS: Readonly<
  Record<PointerInk, { readonly fill: string; readonly outline: string }>
> = {
  hollow: { fill: '#ffffff', outline: '#000000' },
  filled: { fill: '#000000', outline: '#ffffff' },
}

// Why: square shapes are drawn on one grid and stretched to their row's side, so a changed side keeps the drawing.
const POINTER_GRID = 24

// Why: the head's point and the shaft's far end sit inside the grid by more than the outline's half width.
const BOX_ARROW_START_PATH = 'M2 12 L11 3 V8 H22 V16 H11 V21 Z'

// Why: a thin shaft and a head 6 units across (PK-4), traced as one outline so the edge runs all the way round.
const LINE_ARROW_END_PATH = 'M2 11 H13 V9 L22 12 L13 15 V13 H2 Z'

const RESUME_ARROW_PATH = 'M2 3 H6 V10 H15 V6 L22 12 L15 18 V14 H6 V21 H2 Z'

const RESUME_ARROW_BEND = { x: 4, y: 12 }

const PARENT_LINK_PATH = 'M3 2 H21 V6 H3 Z M7 18 H17 V22 H7 Z M11 18 V12 H8 L12 7 L16 12 H13 V18 Z'

const URL_UNSAFE_LEFT_BY_ENCODING = /['()]/g

/** @purity pure */
function pointerCursor(
  picture: string,
  hotspotX: number,
  hotspotY: number,
  fallback: PointerFallback,
): DrawnPointer {
  const encoded = encodeURIComponent(picture).replace(
    URL_UNSAFE_LEFT_BY_ENCODING,
    (one) => `%${one.charCodeAt(0).toString(16).toUpperCase()}`,
  )
  return `url(data:image/svg+xml,${encoded}) ${hotspotX} ${hotspotY}, ${fallback}`
}

// Spec: IMPS-1640, IMPS-1642
/** @purity pure */
function squarePointer(
  side: number,
  path: string,
  ink: PointerInk,
  join: 'round' | 'miter',
  isMirrored: boolean,
  hotspot: { readonly x: number; readonly y: number },
  fallback: PointerFallback,
): DrawnPointer {
  const { fill, outline } = POINTER_INKS[ink]
  // Why: S-297 is in the image's own pixels, so the grid's units carry it back up by the stretch's ratio.
  const edge = (NOT_STORED_END_POINTER_SIZES['S-297'] * POINTER_GRID) / side
  const mirror = isMirrored ? ` transform='matrix(-1 0 0 1 ${POINTER_GRID} 0)'` : ''
  const picture =
    `<svg xmlns='http://www.w3.org/2000/svg' width='${side}' height='${side}' ` +
    `viewBox='0 0 ${POINTER_GRID} ${POINTER_GRID}'>` +
    `<path d='${path}'${mirror} fill='${fill}' stroke='${outline}' ` +
    `stroke-width='${edge}' stroke-linejoin='${join}'/></svg>`
  const across = (isMirrored ? POINTER_GRID - hotspot.x : hotspot.x) * (side / POINTER_GRID)
  const down = hotspot.y * (side / POINTER_GRID)
  return pointerCursor(picture, across, down, fallback)
}

// Spec: IMPS-1629
/** @purity pure */
function boxArrowPointer(ink: PointerInk, facing: PointerFacing): DrawnPointer {
  const side = NOT_STORED_END_POINTER_SIZES['S-249']
  const middle = POINTER_GRID / 2
  return squarePointer(
    side,
    BOX_ARROW_START_PATH,
    ink,
    'round',
    facing === 'end',
    { x: middle, y: middle },
    'ew-resize',
  )
}

// Spec: IMPS-1629
/** @purity pure */
function lineArrowPointer(): DrawnPointer {
  const side = NOT_STORED_END_POINTER_SIZES['S-249']
  const middle = POINTER_GRID / 2
  return squarePointer(
    side,
    LINE_ARROW_END_PATH,
    'hollow',
    'miter',
    false,
    { x: middle, y: middle },
    'pointer',
  )
}

// Spec: IMPS-1629
/** @purity pure */
function resumeArrowPointer(): DrawnPointer {
  return squarePointer(
    NOT_STORED_END_POINTER_SIZES['S-296'],
    RESUME_ARROW_PATH,
    'filled',
    'miter',
    false,
    RESUME_ARROW_BEND,
    'ew-resize',
  )
}

/** @purity pure */
function parentLinkPointer(): DrawnPointer {
  const side = NOT_STORED_END_POINTER_SIZES['S-249']
  const middle = POINTER_GRID / 2
  return squarePointer(side, PARENT_LINK_PATH, 'hollow', 'round', false, { x: middle, y: middle }, 'pointer')
}

// Spec: IMPS-1629
// Why: the triangle is set in by half the outline, so the edge stands inside S-294, not past it.
/** @purity pure */
function fadeTrianglePointer(facing: PointerFacing): DrawnPointer {
  const [across, down] = NOT_STORED_END_POINTER_SIZES['S-294']
  const half = NOT_STORED_END_POINTER_SIZES['S-297'] / 2
  const right = across - half
  const bottom = down - half
  const { fill, outline } = POINTER_INKS.hollow
  const corner = facing === 'start' ? { x: right, y: bottom } : { x: half, y: half }
  const points =
    facing === 'start'
      ? `${right},${bottom} ${half},${bottom} ${right},${half}`
      : `${half},${half} ${right},${half} ${half},${bottom}`
  const picture =
    `<svg xmlns='http://www.w3.org/2000/svg' width='${across}' height='${down}' ` +
    `viewBox='0 0 ${across} ${down}'>` +
    `<polygon points='${points}' fill='${fill}' stroke='${outline}' ` +
    `stroke-width='${NOT_STORED_END_POINTER_SIZES['S-297']}' stroke-linejoin='round'/></svg>`
  return pointerCursor(picture, corner.x, corner.y, 'ew-resize')
}

// Spec: IMPS-1629, IMPS-1643
// Why: S-295 is the circle across, outline and all, so the radius gives the outline back its half.
/** @purity pure */
function discPointer(ink: PointerInk, fallback: PointerFallback): DrawnPointer {
  const [hollowAcross, filledAcross] = NOT_STORED_END_POINTER_SIZES['S-295']
  const across = ink === 'hollow' ? hollowAcross : filledAcross
  const edge = NOT_STORED_END_POINTER_SIZES['S-297']
  const middle = across / 2
  const { fill, outline } = POINTER_INKS[ink]
  const picture =
    `<svg xmlns='http://www.w3.org/2000/svg' width='${across}' height='${across}' ` +
    `viewBox='0 0 ${across} ${across}'>` +
    `<circle cx='${middle}' cy='${middle}' r='${middle - edge / 2}' fill='${fill}' ` +
    `stroke='${outline}' stroke-width='${edge}'/></svg>`
  return pointerCursor(picture, middle, middle, fallback)
}

const NATIVE_POINTER_BY_ROW: Readonly<Record<Exclude<PointerRow, 'PK-1' | 'PK-3' | 'PK-4' | 'PK-5' | 'PK-9' | 'PK-17'>, PointerShape>> = {
  'PK-7': 'pointer',
  'PK-8': 'grab',
  'PK-10': 'col-resize',
  'PK-11': 'move',
  'PK-12': 'ew-resize',
  'PK-13': 'ns-resize',
  'PK-14': 'nwse-resize',
  'PK-15': 'nesw-resize',
  'PK-16': 'copy',
  'PK-18': 'not-allowed',
  'PK-19': 'grabbing',
}

// Spec: T-269, IMPS-1629, IMPS-1643
/** @purity pure */
export function pointerImageOf(
  row: PointerRow,
  facing: PointerFacing = 'start',
  ink: PointerInk = 'hollow',
): PointerShape {
  switch (row) {
    case 'PK-1':
      return boxArrowPointer(ink, facing)
    case 'PK-3':
      return fadeTrianglePointer(facing)
    case 'PK-4':
      return lineArrowPointer()
    case 'PK-5':
      return discPointer(ink, ink === 'hollow' ? 'move' : 'ew-resize')
    case 'PK-9':
      return resumeArrowPointer()
    case 'PK-17':
      return parentLinkPointer()
    default:
      return NATIVE_POINTER_BY_ROW[row]
  }
}

const WINDOW_GRAB_POINTERS: { readonly [R in Exclude<WindowGrab['region'], 'titleBand'>]: PointerRow } = {
  left: 'PK-12',
  right: 'PK-12',
  top: 'PK-13',
  bottom: 'PK-13',
  topLeft: 'PK-14',
  bottomRight: 'PK-14',
  topRight: 'PK-15',
  bottomLeft: 'PK-15',
  columnBorder: 'PK-10',
}

// Spec: IMPS-1634, IMPS-1638
// Why: the title band keeps the host's pointer (CR-621 decision 11); an edge or a border names its row.
/** @purity pure */
export function windowGrabPointerOf(on: ScreenPart | null): PointerShape | null {
  const region = on?.windowGrab?.region
  return region === undefined || region === 'titleBand' ? null : pointerImageOf(WINDOW_GRAB_POINTERS[region])
}

type HighlightBoxPart = NonNullable<Grabbed['boxPart']>

// Spec: HB-8, HB-9, HB-10, HB-11, HB-12, FR-106, IMPS-1637
// Why: GR-14 names one grab row for the whole box, so the row of table T-269 is read off the part the press found.
/** @purity pure */
function highlightBoxPointerRowOf(part: HighlightBoxPart | undefined): PointerRow | null {
  if (part === undefined) return 'PK-11'
  switch (part.kind) {
    case 'body':
      return 'PK-11'
    case 'corner':
      return (part.horizontal === 'left') === (part.vertical === 'top') ? 'PK-14' : 'PK-15'
    case 'edge':
      return part.side === 'left' || part.side === 'right' ? 'PK-12' : 'PK-13'
    default:
      return null
  }
}

// Spec: IN-2, FR-106, IMPS-1629, IMPS-1630, IMPS-1631, IMPS-1632, IMPS-1633, IMPS-1644, IMPS-1645, IMPS-1427, IMPS-1428, IMPS-2072
/** @purity pure */
export function pointerRowOf(hit: Grabbed | null, isArmed: boolean): PointerRow | null {
  if (isArmed || hit === null) return null
  if (hit.isPulled === true) return 'PK-7'
  if (hit.grab === 'GR-14' && hit.item.kind === 'highlightBox') return highlightBoxPointerRowOf(hit.boxPart)
  if (hit.grab === 'GR-14' && hit.item.kind === 'commentBox') return hit.boxPart?.kind === 'anchor' ? 'PK-11' : 'PK-8'
  if (hit.grab === 'PTL-10') return hit.item.kind === 'parentTaskLink' && !hit.item.isStated ? 'PK-18' : 'PK-17'
  return POINTER_BY_ROW_ID[hit.grab]?.row ?? null
}

// Spec: IMPS-1629
/** @purity pure */
function pointerFacingOf(hit: Grabbed): PointerFacing {
  return POINTER_BY_ROW_ID[hit.grab]?.facing ?? 'start'
}

// Spec: IMPS-1629, IMPS-1641
/** @purity pure */
function pointerInkOf(hit: Grabbed): PointerInk {
  return POINTER_BY_ROW_ID[hit.grab]?.ink ?? 'hollow'
}

export type PointerShapeHands = Pick<FrameLoopHands, 'readPressed' | 'readSession'>

// Spec: IMPS-2023, PK-8, PK-19
// Why: both are environment shapes, one spelling per row, so a held palm is told by its shape alone.
const PALM_POINTER = pointerImageOf('PK-8')
const CLOSED_HAND_POINTER = pointerImageOf('PK-19')

/** @purity non-pure */
export function pressedPointerShapeOf(hands: PointerShapeHands) {
  let pointerShapeOfPress: {
    readonly at: PointerPress['at']
    readonly shape: PointerShape | null
  } | null = null

  // Spec: IMPS-1628, IMPS-2023, IMPS-1258, IMPS-1270
  // Why: keyed on the press's own point and read off what it grabbed, so every rebuild keeps the shape;
  // a palm press turns into the closed hand once dragged past S-208 and keeps it until the release.
  /** @purity non-pure */
  function pointerShapeAt(
    frame: FrameValues,
    x: number,
    y: number,
    on: ScreenPart | null,
    hit: Grabbed | null,
  ): PointerShape | null {
    const pressed = hands.readPressed()
    if (pressed === null) {
      pointerShapeOfPress = null
      return pointerShapeUnder(hands, frame, { x, y }, on, hit)
    }
    if (pointerShapeOfPress === null || pointerShapeOfPress.at !== pressed.at) {
      const { at } = pressed
      pointerShapeOfPress = { at, shape: pointerShapeUnder(hands, frame, at, pressed.on, pressed.hit) }
    }
    if (pointerShapeOfPress.shape === PALM_POINTER && hasDraggedPastThreshold(pressed, { x, y })) {
      pointerShapeOfPress = { at: pointerShapeOfPress.at, shape: CLOSED_HAND_POINTER }
    }
    return pointerShapeOfPress.shape
  }

  return { pointerShapeAt }
}

export type PressedPointerShape = ReturnType<typeof pressedPointerShapeOf>

// Spec: IN-2, AR-4, IMPS-1426, PK-19
/** @purity semi-pure-mutable */
function pointerShapeUnder(
  hands: PointerShapeHands,
  frame: FrameValues,
  point: { readonly x: number; readonly y: number },
  on: ScreenPart | null,
  hit: Grabbed | null,
): PointerShape | null {
  const pressed = hands.readPressed()
  const session = hands.readSession()
  if (pressed !== null && pressed.pressRow === 'PTD-1') return CLOSED_HAND_POINTER
  if (pressed !== null && pressed.pressRow === 'PTD-7') return pointerImageOf('PK-16')
  if (on !== null) return null
  if (regionAtPointer(frame.regions, point.x, point.y) !== 'taskGroupLanes') return null
  if (dualCursorFollowingIn(session) !== null) return null
  const armed = armedOf(session.screen.currentArmModeState)
  if (armed?.kind === 'parentTaskArmed') return pointerImageOf('PK-17')
  const isArmedDependency = armed?.kind === 'dependencyArmed'
  const row = pointerRowOf(hit, isArmedDependency)
  if (row !== null && hit !== null) return pointerImageOf(row, pointerFacingOf(hit), pointerInkOf(hit))
  if (isArmedDependency) {
    // Why: over a grab area the plain arrow stays, as nothing an armed dependency hits may promise a move.
    if (hit !== null) return 'default'
    return 'crosshair'
  }
  if (hit !== null) return null
  if (armed === null) return 'default'
  return 'crosshair'
}

// <generated -- do not edit by hand>
// Single source of truth:
//   docs/spec/_source/settings.json (table T-206)
// Rebuild: npm run gen   ||   npm run gen:check fails on drift.
// Spec: T-206
const NOT_STORED_END_POINTER_SIZES: {
  readonly 'S-249': number
  readonly 'S-294': readonly [number, number]
  readonly 'S-295': readonly [number, number]
  readonly 'S-296': number
  readonly 'S-297': number
} = {
  'S-249': 16,
  'S-294': [10, 7.5],
  'S-295': [12, 8],
  'S-296': 12,
  'S-297': 0.47,
}
// </generated>
