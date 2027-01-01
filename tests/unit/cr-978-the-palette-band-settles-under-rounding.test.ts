// File: cr-978-the-palette-band-settles-under-rounding.test: CR-978: a width read that shifts by the browser's rounding with the palette's corner settles the Command Palette band once, at every window width and scale (IMPS-2085, SCN-751).

import { afterEach, describe, expect, it, vi } from 'vitest'

import { anchorKey } from '../../src/framework/dom-screen-surface/dom-screen-surface'
import { paletteBandWatch, type PaletteBandPx } from '../../src/framework/dom-screen-surface/command-palette-drawing'
import { stubResizeObserver } from '../fixtures/fake-resize-observer'

const GRIP_ICON = 'IC-53'
const BAND_HEIGHT_PX = 169
const PALETTE_WIDTH_PX = 190
const GRIP_END_PX = 183.25
// Why: a browser lays boxes out in 1/64 of a screen pixel and answers a rectangle in 32-bit floats.
const LAYOUT_UNITS_PER_SCREEN_PX = 64
const SCALES = [0.5, 0.75, 0.9, 0.9375, 1, 1.1, 1.25, 1.3125, 1.5, 1.875, 2, 2.625, 3.0625]
const LANES_RIGHT_ENDS = Array.from({ length: 600 }, (_, at) => 900 + at * 5)
const DRAWS_TO_SETTLE = 3
const DRAWS_TRIED = 12

function boxAt(left: number, top: number, right: number, bottom: number): HTMLElement {
  return { getBoundingClientRect: () => ({ left, top, right, bottom, x: left, y: top, width: right - left, height: bottom - top }) } as unknown as HTMLElement
}

const gripAnchors = (grip: HTMLElement): Map<string, HTMLElement> => new Map([[anchorKey({ kind: 'icon', icon: GRIP_ICON }), grip]])

// Why: the corner and the grip end keep a whole number of layout units between them; only the 32-bit answer shifts with the corner.
function layoutUnits(cssPx: number, scale: number): number {
  return Math.floor(cssPx * scale * LAYOUT_UNITS_PER_SCREEN_PX)
}

function rectSide(units: number, scale: number): number {
  return Math.fround(Math.fround(units / LAYOUT_UNITS_PER_SCREEN_PX) * Math.fround(1 / scale))
}

// Why: the page's own round trip: the band told places the corner at the lanes' right end (S-535), and the palette is drawn anew there.
function drawsUntilStill(lanesRight: number, scale: number): number {
  const observers = stubResizeObserver()
  vi.stubGlobal('requestAnimationFrame', (callback: () => void) => callback())
  let band: PaletteBandPx = { width: 0, height: 0 }
  let isTold = false
  const rewatch = paletteBandWatch((bandPx) => {
    band = bandPx
    isTold = true
  })
  for (let draws = 1; draws <= DRAWS_TRIED; draws += 1) {
    isTold = false
    const corner = layoutUnits(lanesRight - band.width, scale)
    const side = (cssPx: number): number => rectSide(corner + layoutUnits(cssPx, scale), scale)
    const palette = boxAt(side(0), 0, side(PALETTE_WIDTH_PX), BAND_HEIGHT_PX)
    const grip = boxAt(side(0), 0, side(GRIP_END_PX), BAND_HEIGHT_PX)
    rewatch(palette, gripAnchors(grip))
    observers.notify(palette, BAND_HEIGHT_PX)
    if (!isTold) return draws
  }
  return Number.POSITIVE_INFINITY
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('CR-978 / IMPS-2085 -- a rounding difference is not a changed band', () => {
  // Spec: IMPS-2085, S-535, SCN-751
  it.each(SCALES)('SCN-751: the palette is drawn anew a fixed number of times at scale %s, at every lanes width', (scale) => {
    const endless = LANES_RIGHT_ENDS.filter((lanesRight) => drawsUntilStill(lanesRight, scale) > DRAWS_TO_SETTLE)
    expect(endless).toEqual([])
  })

  // Spec: IMPS-2085
  it('keeps the band told before under 0.5 CSS px of difference, measured from the band told and not from the last read', () => {
    const observers = stubResizeObserver()
    vi.stubGlobal('requestAnimationFrame', (callback: () => void) => callback())
    const bands: PaletteBandPx[] = []
    const rewatch = paletteBandWatch((bandPx) => bands.push(bandPx))
    const read = (width: number, height: number): void => {
      const palette = boxAt(0, 0, width, height)
      rewatch(palette, gripAnchors(boxAt(0, 0, width, height)))
      observers.notify(palette, height)
    }
    read(183, 17)
    read(183.25, 17.25)
    read(182.75, 16.75)
    expect(bands).toEqual([{ width: 183, height: 17 }])
    // Step: small steps one way add up, and the band follows once the sum reaches 0.5
    read(183.25, 17)
    read(183.5, 17)
    expect(bands).toEqual([{ width: 183, height: 17 }, { width: 183.5, height: 17 }])
    // Step: one side alone is enough
    read(183.5, 17.5)
    expect(bands).toHaveLength(3)
  })
})
