// File: cr-979-the-difference-review-box.test: IMPS-2383: when the box of the Difference Review is placed, and what a redraw keeps.

import { describe, expect, it } from 'vitest'
import type { ScreenView } from '../../src/adapter/screen-renderer/screen-renderer'
import { placeOpenModal, takeOverReviewBox } from '../../src/framework/dom-screen-surface/window-frame-drawing'
import { commandPalettePlaceOf } from '../../src/framework/single-html-shell/command-palette-place'

const WIDTH_PX = 600
const BOUNDS = {
  windowWidthPx: 1280, windowHeightPx: 720, propertiesPanelWidthPx: 0,
  minWidthPx: 240, maxWidthPx: 1057, maxHeightPx: 704, minLeftPx: 8, maxRightPx: 1065,
}

/** @purity pure */
function drawnBox(left = 0) {
  const style: Record<string, string> = {}
  return { style, querySelector: () => null, getBoundingClientRect: () => ({ left, width: WIDTH_PX, height: 500 }) }
}

/** @purity non-pure */
function placed(view: object, changedKeys: string[]) {
  const box = drawnBox()
  placeOpenModal({ firstElementChild: box } as unknown as Element, view as ScreenView, (name) => changedKeys.includes(name))
  return box.style
}

describe('placeOpenModal', () => {
  const review = (bounds: object) => ({ openModal: { candidates: [], bounds: { ...BOUNDS, ...bounds } } })

  // Spec: IMPS-2383
  it.each([
    ['stands at the middle of the window', {}, '340px'],
    ['stands left of the palette when the middle is taken', { maxRightPx: 705 }, '105px'],
    ['keeps the left margin when no room is left', { maxRightPx: 225 }, '8px'],
  ])('IMPS-2383: the review %s', (_case, bounds, left) => {
    expect(placed(review(bounds), ['differenceReviewSpace']).left).toBe(left)
  })

  // Spec: IMPS-2383
  it('IMPS-2383: a palette that moved places nothing', () => {
    expect(placed(review({ maxRightPx: 300 }), ['commandPalette'])).toEqual({})
  })

  // Spec: WB-10
  it('WB-10: a close-only titled surface stands where it was dragged, and only when the place or the surface changed', () => {
    const view = { openModal: { surface: 'Other' }, openModalAt: { x: 30, y: 40 } }
    expect(placed(view, ['openModalAt'])).toEqual({ left: '30px', top: '40px', transform: 'none' })
    expect(placed(view, [])).toEqual({})
    expect(placed({ ...view, openModalAt: null }, ['openModal'])).toEqual({})
  })
})

describe('takeOverReviewBox', () => {
  // Spec: IMPS-2383
  it('IMPS-2383: a redrawn review keeps the left edge, the width and the height it had', () => {
    const redrawn = drawnBox()
    takeOverReviewBox(drawnBox(105) as unknown as Element, redrawn as unknown as HTMLElement)
    expect(redrawn.style).toMatchObject({ left: '105px', width: '600px', height: '500px' })
    const first = drawnBox()
    takeOverReviewBox(null, first as unknown as HTMLElement)
    expect(first.style).toEqual({})
  })
})

describe('the default corner of the palette', () => {
  // Spec: S-535
  it('S-535: a palette dragged away is off the corner, and dragged back is on it again', () => {
    const regions = { taskGroupLanes: { x: 188, y: 60, width: 900.25, height: 500 } } as never
    const env = { width: 1280, height: 720, commandPaletteBandPx: { width: 206.75, height: 20 } } as never
    const place = commandPalettePlaceOf()
    expect(place.isAtDefaultCorner(regions, env)).toBe(true)
    place.moveBy({ dx: -160.1, dy: 80.2 }, regions, env)
    expect(place.isAtDefaultCorner(regions, env)).toBe(false)
    place.moveBy({ dx: 160.1, dy: -80.2 }, regions, env)
    expect(place.isAtDefaultCorner(regions, env)).toBe(true)
  })
})
