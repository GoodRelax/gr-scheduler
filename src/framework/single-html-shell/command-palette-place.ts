// File: SingleHtmlShell frame loop: holds the command palette's place (FR-053): moves it by the travel dragged, brings it back into the window, and returns it to the corner at the press when the press is interrupted.
// @unit      UF-231  (docs/spec/05-07-design.md, table T-075)
// @component SingleHtmlShell, layer Framework (table T-062)
// @purity    non-pure

import type { ScreenRegions } from '../../entity/layout-engine/screen-regions/screen-regions'
import type { IconId, ScreenPart } from '../../adapter/screen-renderer/screen-renderer'
import type { FrameEnvironment } from './frame-loop'

type PaletteCorner = { readonly x: number; readonly y: number }

export const PALETTE_GRAB_BAND_ENTRY: IconId = 'IC-53'

const SAME_CORNER_TOLERANCE_PX = 0.5

// Spec: IMPS-1818, IMPS-1819
/** @purity pure */
export function paletteCornerOf(
  draggedTo: { readonly x: number; readonly y: number } | null,
  regions: ScreenRegions,
  env: FrameEnvironment,
): { readonly x: number; readonly y: number } {
  if (draggedTo !== null) return draggedTo
  const band = bandSizeOf(env)
  const corner = { x: regions.taskGroupLanes.x + regions.taskGroupLanes.width - band.width, y: regions.taskGroupLanes.y }
  return paletteCornerInWindow(corner, band, windowSizeOf(env))
}

// Spec: S-535
// Why: a palette dragged back stands at the default corner again; a sum of travels misses the exact value by rounding only.
/** @purity pure */
function isSameCorner(a: PaletteCorner, b: PaletteCorner): boolean {
  return Math.abs(a.x - b.x) < SAME_CORNER_TOLERANCE_PX && Math.abs(a.y - b.y) < SAME_CORNER_TOLERANCE_PX
}

// Spec: FR-053, GR-19
/** @purity pure */
function windowSizeOf(env: FrameEnvironment): { readonly width: number; readonly height: number } {
  return { width: env.width, height: env.height }
}

// Spec: FR-053, GR-19, IMPS-1813, IMPS-1814, IMPS-1815, IMPS-1816
// Why: only the band's own box must stay inside the window; the rest of the palette may sit
// off-screen, since its size is content's to decide (S-135a note).
/** @purity pure */
export function paletteCornerInWindow(
  corner: { readonly x: number; readonly y: number },
  bandSize: { readonly width: number; readonly height: number },
  windowSize: { readonly width: number; readonly height: number },
): { readonly x: number; readonly y: number } {
  const maxX = Math.max(0, windowSize.width - bandSize.width)
  const maxY = Math.max(0, windowSize.height - bandSize.height)
  return {
    x: Math.min(Math.max(corner.x, 0), maxX),
    y: Math.min(Math.max(corner.y, 0), maxY),
  }
}

// Why: the size comes from dom-screen-surface.ts's own measurement (commandPaletteBandPx, wired
// the way appHeaderHeight is); 0 until the first report, never a guessed number.
/** @purity pure */
function bandSizeOf(env: FrameEnvironment): { readonly width: number; readonly height: number } {
  return env.commandPaletteBandPx ?? { width: 0, height: 0 }
}

// Spec: FR-053, IMPS-1811, IMPS-1812, IMPS-1814
/** @purity non-pure */
export function commandPalettePlaceOf() {
  let commandPaletteDraggedTo: PaletteCorner | null = null
  let commandPaletteCornerAtPress: PaletteCorner | null = null
  return {
    /** @purity semi-pure-mutable */
    corner: (regions: ScreenRegions, env: FrameEnvironment): PaletteCorner => paletteCornerOf(commandPaletteDraggedTo, regions, env),
    // Spec: S-535
    /** @purity semi-pure-mutable */
    isAtDefaultCorner: (regions: ScreenRegions, env: FrameEnvironment): boolean =>
      isSameCorner(paletteCornerOf(commandPaletteDraggedTo, regions, env), paletteCornerOf(null, regions, env)),
    /** @purity non-pure */
    holdCornerAtPress(on: ScreenPart | null, regions: ScreenRegions, env: FrameEnvironment): void {
      commandPaletteCornerAtPress = on?.entry === PALETTE_GRAB_BAND_ENTRY ? paletteCornerOf(commandPaletteDraggedTo, regions, env) : null
    },
    /** @purity non-pure */
    forgetCornerAtPress(): void {
      commandPaletteCornerAtPress = null
    },
    // Spec: IMPS-1812
    /** @purity non-pure */
    restoreCornerAtPress(): void {
      if (commandPaletteCornerAtPress !== null) commandPaletteDraggedTo = commandPaletteCornerAtPress
    },
    /** @purity non-pure */
    moveBy(by: { readonly dx: number; readonly dy: number }, regions: ScreenRegions, env: FrameEnvironment): void {
      // Trap: each travel is an increment on the last corner; measuring from the press overshoots.
      const from = paletteCornerOf(commandPaletteDraggedTo, regions, env)
      commandPaletteDraggedTo = paletteCornerInWindow({ x: from.x + by.dx, y: from.y + by.dy }, bandSizeOf(env), windowSizeOf(env))
    },
    // Why: the corner the band settles on, at the moment it is let go, is the same one FR-053
    // holds afterwards; a palette not being dragged is already inside the window, so this is a no-op then.
    /** @purity non-pure */
    bringIntoWindow(env: FrameEnvironment): void {
      if (commandPaletteDraggedTo !== null) commandPaletteDraggedTo = paletteCornerInWindow(commandPaletteDraggedTo, bandSizeOf(env), windowSizeOf(env))
    },
  }
}

export type CommandPalettePlace = ReturnType<typeof commandPalettePlaceOf>
