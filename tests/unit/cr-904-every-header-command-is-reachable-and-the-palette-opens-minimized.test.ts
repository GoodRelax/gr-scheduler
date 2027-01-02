// File: cr-904-every-header-command-is-reachable-and-the-palette-opens-minimized.test: Guard cases for CR-904: narrow windows reach every Header Command, keep the title's width, and open the palette minimized.

import { readFileSync } from 'node:fs'

import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  commandFromInput,
  isWheelBrowserDefaultStopped,
  wheelZoomNotchesAnswer,
  type InputContext,
} from '../../src/adapter/input-command-translator/input-command-translator'
import type { Document } from '../../src/entity/document-model/document/document'
import type { DocumentSettings } from '../../src/entity/document-model/document-settings/document-settings'
import { emptySelection } from '../../src/entity/document-model/selection/selection'
import { geometryFromLayout } from '../../src/entity/layout-engine/schedule-geometry/schedule-geometry'
import { layoutFromSchedule } from '../../src/entity/layout-engine/schedule-layout/schedule-layout'
import { regionsFromScreen } from '../../src/entity/layout-engine/screen-regions/screen-regions'
import { NOT_STORED_ZOOM_BOUNDS } from '../../src/use-case/edit-document/edit-document'
import { emptyScreenSession } from '../../src/use-case/advance-screen-session/advance-screen-session'

import type { AppHeaderItems } from '../../src/adapter/screen-renderer/screen-renderer'
import {
  HIDDEN_AFTER_MARK,
  HIDDEN_BEFORE_MARK,
  fillAppHeader,
  headerCommandsCss,
  markSurfaceStanding,
  remarkHeaderCommands,
  scrolledCommandsMark,
  titleStripWidthStyle,
  turnHeaderCommands,
  WIDEST_ENTRANCE_VAR,
} from '../../src/framework/dom-screen-surface/app-header-drawing'
import { isPaletteOpenedMinimized, paletteBandWatch } from '../../src/framework/dom-screen-surface/command-palette-drawing'
import { NOT_STORED_ICON_SIZES, anchorKey, chromeScaledPx, entranceOuterWidthPx } from '../../src/framework/dom-screen-surface/dom-screen-surface'
import { wheelLinePx } from '../../src/framework/dom-screen-surface/properties-panel-drawing'
import { stage, styleMap, type FakeElement } from '../fixtures/fake-browser'
import { stubResizeObserver } from '../fixtures/fake-resize-observer'
import { heldDocumentOf } from '../fixtures/grs-json-file-document'

const TITLE_STRIP_PX = 180
const OPENING_SHARE_PERCENT = 20
const ROW = 'Header Commands'

const ITEMS: AppHeaderItems = {
  brandingText: 'GRS',
  brandingSeatPx: 40,
  documentTitle: 'a document title longer than the width the header keeps for it',
  openedFileName: null,
  fileSavedAt: null,
  fileSavedByteLength: null,
  fileNeverSavedText: 'not saved',
  commands: [],
  language: 'ja',
}

interface Row {
  scrollLeft: number
  scrollWidth: number
  clientWidth: number
}

const rowOf = (scrollLeft: number, scrollWidth: number, clientWidth: number): HTMLElement & Row => {
  const marks = new Set<string>()
  return {
    scrollLeft,
    scrollWidth,
    clientWidth,
    setAttribute: (name: string) => void marks.add(name),
    removeAttribute: (name: string) => void marks.delete(name),
    hasAttribute: (name: string) => marks.has(name),
  } as unknown as HTMLElement & Row
}

const ENTRANCE_GAP_PX = 4

const ENTRANCES_EDGE_MEASURED = Array.from({ length: 27 }, (_, at) => 24 + (at % 4) * 2)

const ENTRANCES_WIDER_THAN_HALF_THE_ROW = Array.from({ length: 27 }, (_, at) => (at % 3 === 0 ? 40 : 26))

const ENTRANCES_UP_TO_30 = Array.from({ length: 27 }, (_, at) => (at % 3 === 0 ? 30 : 22))

// Why: a real row holds scrollLeft in device pixels and offsetWidth in whole CSS px; the boxes keep their fractions.
const rowWithEntrances = (widths: readonly number[], clientWidth: number, deviceScale = 1): HTMLElement & Row => {
  const lefts = widths.map((_, at) => widths.slice(0, at).reduce((sum, width) => sum + width + ENTRANCE_GAP_PX, 0))
  const scrollWidth = (lefts[lefts.length - 1] ?? 0) + (widths[widths.length - 1] ?? 0)
  const row = rowOf(0, scrollWidth, clientWidth)
  let held = 0
  Object.defineProperty(row, 'scrollLeft', { get: () => held, set: (to: number) => void (held = Math.round(to * deviceScale) / deviceScale) })
  const children = widths.map((width, at) => ({ offsetWidth: Math.round(width), getBoundingClientRect: () => ({ left: (lefts[at] ?? 0) - held }) }))
  return Object.assign(row, { children, getBoundingClientRect: () => ({ left: 0 }), lefts })
}

// Why: walks the row end to end one turn at a time and lists the entrances that show whole at some stop.
const wholeAtSomeStop = (widths: readonly number[], clientWidth: number, deltaY: number, deviceScale = 1): number[] => {
  const row = rowWithEntrances(widths, clientWidth, deviceScale)
  const range = row.scrollWidth - clientWidth
  const seen = new Set<number>()
  row.scrollLeft = deltaY > 0 ? 0 : range
  for (let turn = 0; turn <= widths.length * 100; turn += 1) {
    widths.forEach((width, at) => {
      const left = (row as unknown as { lefts: number[] }).lefts[at] ?? 0
      if (left >= row.scrollLeft - 1e-6 && left + width <= row.scrollLeft + clientWidth + 1e-6) seen.add(at)
    })
    if (Math.abs(row.scrollLeft - (deltaY > 0 ? range : 0)) < 1) break
    turnHeaderCommands(row, turnOf({ y: deltaY }).wheel)
  }
  return [...seen].sort((a, b) => a - b)
}

interface Turn {
  readonly wheel: WheelEvent
  readonly stops: { prevented: boolean; stopped: boolean }
}

const turnOf = (
  delta: { readonly x?: number; readonly y?: number },
  keys: { readonly ctrlKey?: boolean; readonly metaKey?: boolean; readonly shiftKey?: boolean; readonly altKey?: boolean } = {},
): Turn => {
  const stops = { prevented: false, stopped: false }
  const wheel = {
    deltaX: delta.x ?? 0,
    deltaY: delta.y ?? 0,
    deltaMode: 0,
    DOM_DELTA_PIXEL: 0,
    DOM_DELTA_LINE: 1,
    DOM_DELTA_PAGE: 2,
    ctrlKey: keys.ctrlKey ?? false,
    shiftKey: keys.shiftKey ?? false,
    altKey: keys.altKey ?? false,
    metaKey: keys.metaKey ?? false,
    preventDefault: () => void (stops.prevented = true),
    stopPropagation: () => void (stops.stopped = true),
  } as unknown as WheelEvent
  return { wheel, stops }
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('CR-904 / IMPS-2088, IMPS-2093 -- the wheel sends the overflowing row across', () => {
  // Spec: IMPS-2093, MK-1, SCN-140
  it('SCN-140: a plain turn over an overflowing row is added to scrollLeft, and neither the browser nor the lanes take it', () => {
    const row = rowOf(0, 600, 256)
    const { wheel, stops } = turnOf({ y: 100 })
    turnHeaderCommands(row, wheel)
    expect(row.scrollLeft).toBe(100)
    expect(stops).toEqual({ prevented: true, stopped: true })
  })

  // Spec: IMPS-2424, MK-5
  it.each([true, false])('IMPS-2424: a Command turn over the overflowing header sends the row only with Shift (%s)', (shiftKey) => {
    const row = rowOf(0, 600, 256)
    const { wheel, stops } = turnOf({ y: 30 }, { metaKey: true, shiftKey })
    turnHeaderCommands(row, wheel)
    expect(row.scrollLeft).toBe(shiftKey ? 30 : 0)
    expect(stops).toEqual({ prevented: shiftKey, stopped: shiftKey })
  })

  // Spec: IMPS-2093, MK-5
  it('a Ctrl + Shift turn sends the row too, by the larger of the two axes', () => {
    const row = rowOf(0, 600, 256)
    turnHeaderCommands(row, turnOf({ y: 30 }, { ctrlKey: true, shiftKey: true }).wheel)
    expect(row.scrollLeft).toBe(30)
    turnHeaderCommands(row, turnOf({ x: 50, y: 10 }).wheel)
    expect(row.scrollLeft).toBe(80)
  })

  // Spec: IMPS-2093, IMPS-2087
  it('the row is sent no further than its reach, and a turn at the end is still not handed to the lanes', () => {
    const row = rowOf(300, 600, 256)
    turnHeaderCommands(row, turnOf({ y: 400 }).wheel)
    expect(row.scrollLeft).toBe(344)
    const { wheel, stops } = turnOf({ y: 100 })
    turnHeaderCommands(row, wheel)
    expect(row.scrollLeft).toBe(344)
    expect(stops).toEqual({ prevented: true, stopped: true })
    turnHeaderCommands(row, turnOf({ y: -1000 }).wheel)
    expect(row.scrollLeft, 'one turn moves the shown width less 1 px at most (no entrances: nothing more to subtract)').toBe(89)
    turnHeaderCommands(row, turnOf({ y: -1000 }).wheel)
    expect(row.scrollLeft).toBe(0)
  })

  // Spec: IMPS-2093, SCN-140
  it('SCN-140: one Edge notch (deltaY 100) at a time stops where each of 27 entrances shows whole, the row 66 px wide', () => {
    for (const widths of [ENTRANCES_EDGE_MEASURED, ENTRANCES_WIDER_THAN_HALF_THE_ROW]) {
      expect(wholeAtSomeStop(widths, 66, 100), `widest ${String(Math.max(...widths))} px, forward`).toEqual(widths.map((_, at) => at))
      expect(wholeAtSomeStop(widths, 66, -100), `widest ${String(Math.max(...widths))} px, back`).toEqual(widths.map((_, at) => at))
    }
  })

  // Spec: IMPS-2093, IMPS-2091, SCN-140
  it('a row as wide as the widest entrance, or 1.4 times it, still shows each of 27 entrances whole at some stop, both ways', () => {
    for (const shown of [30, 42]) {
      expect(wholeAtSomeStop(ENTRANCES_UP_TO_30, shown, 100), `${String(shown)} px, forward`).toEqual(ENTRANCES_UP_TO_30.map((_, at) => at))
      expect(wholeAtSomeStop(ENTRANCES_UP_TO_30, shown, -100), `${String(shown)} px, back`).toEqual(ENTRANCES_UP_TO_30.map((_, at) => at))
    }
  })

  // Spec: IMPS-2093, IMPS-1515
  it('at an OS scale of 150 %, with stops in device pixels and boxes in fractions, every entrance still shows whole', () => {
    const third = (cssPx: number): number => Math.round(cssPx * 1.5) / 1.5
    const cases = [
      { widths: ENTRANCES_EDGE_MEASURED.map((width) => third(width + 0.4)), shown: 66 },
      { widths: ENTRANCES_WIDER_THAN_HALF_THE_ROW.map((width) => third(width + 0.4)), shown: 66 },
      { widths: ENTRANCES_UP_TO_30.map((width) => third(width + 0.4)), shown: third(30.4) },
      { widths: ENTRANCES_UP_TO_30.map((width) => third(width + 0.4)), shown: third(42.4) },
    ]
    for (const { widths, shown } of cases) {
      const all = widths.map((_, at) => at)
      expect(wholeAtSomeStop(widths, shown, 100, 1.5), `${String(shown)} px, forward`).toEqual(all)
      expect(wholeAtSomeStop(widths, shown, -100, 1.5), `${String(shown)} px, back`).toEqual(all)
    }
  })

  // Spec: IMPS-2093
  it('one turn moves the row at most the shown width less the widest entrance and 1 px; a smaller turn moves as it was turned', () => {
    const wide = rowWithEntrances([30, 24, 30, 24, 30, 24, 30, 24, 30], 66)
    turnHeaderCommands(wide, turnOf({ y: 100 }).wheel)
    expect(wide.scrollLeft).toBe(35)
    turnHeaderCommands(wide, turnOf({ y: 5 }).wheel)
    expect(wide.scrollLeft).toBe(40)
    turnHeaderCommands(wide, turnOf({ y: -100 }).wheel)
    expect(wide.scrollLeft).toBe(5)
  })

  // Spec: IMPS-2093, IMPS-2091
  it('when the shown width less the widest entrance is under half of it, one turn of any size brings the next entrance to the left edge', () => {
    for (const shown of [30, 42]) {
      const row = rowWithEntrances([30, 22, 22, 30, 22], shown)
      turnHeaderCommands(row, turnOf({ y: 1 }).wheel)
      expect(row.scrollLeft, `${String(shown)} px: a small turn`).toBe(34)
      turnHeaderCommands(row, turnOf({ y: 400 }).wheel)
      expect(row.scrollLeft, `${String(shown)} px: a large turn`).toBe(60)
      turnHeaderCommands(row, turnOf({ y: -100 }).wheel)
      expect(row.scrollLeft, `${String(shown)} px: back`).toBe(34)
      turnHeaderCommands(row, turnOf({ y: 0, x: 0 }).wheel)
      expect(row.scrollLeft, `${String(shown)} px: no turn, no step`).toBe(34)
    }
    const row = rowWithEntrances([30, 22, 22, 30, 22], 30)
    row.scrollLeft = 86
    turnHeaderCommands(row, turnOf({ y: 100 }).wheel)
    expect(row.scrollLeft, 'past the last left edge in reach, the row stops at its end').toBe(row.scrollWidth - 30)
  })

  // Spec: IMPS-2093, MK-2, MK-3, MK-4, SCN-141
  it('SCN-141: Ctrl, Shift and Alt turns are left to the zooms -- the row stays and nothing is stopped here', () => {
    for (const keys of [{ ctrlKey: true }, { shiftKey: true }, { altKey: true }]) {
      const row = rowOf(40, 600, 256)
      const { wheel, stops } = turnOf({ y: 100 }, keys)
      turnHeaderCommands(row, wheel)
      expect(row.scrollLeft, JSON.stringify(keys)).toBe(40)
      expect(stops, JSON.stringify(keys)).toEqual({ prevented: false, stopped: false })
    }
  })

  // Spec: IMPS-2093, IMPS-2005
  it('a row that does not overflow keeps the wheel for the lanes: nothing is moved or stopped', () => {
    const row = rowOf(0, 256, 256)
    const { wheel, stops } = turnOf({ y: 100 })
    turnHeaderCommands(row, wheel)
    expect(row.scrollLeft).toBe(0)
    expect(stops).toEqual({ prevented: false, stopped: false })
  })

  // Spec: IMPS-2093, IMPS-1515, IMPS-1518, IMPS-1519
  it('a turn counted in lines is sent by the same line length as everywhere else (wheelLinePx)', () => {
    const row = rowOf(0, 600, 256)
    const { wheel } = turnOf({ y: 2 })
    Object.assign(wheel, { deltaMode: 1 })
    turnHeaderCommands(row, wheel)
    expect(row.scrollLeft).toBe(2 * wheelLinePx(wheel, row))
    expect(wheelLinePx(wheel, row)).toBeGreaterThan(1)
  })

  // Spec: IMPS-2093, IMPS-2002
  it('while a surface stands, IMPS-2002 comes first: the row stays and nothing is stopped', () => {
    const built = stage()
    const header = built.host.createElement('div') as unknown as FakeElement
    fillAppHeader(built.host, header as unknown as HTMLElement, ITEMS, new Map())
    const row = header.children.find((one) => one.getAttribute('data-role') === ROW) as unknown as HTMLElement & Row
    Object.assign(row, { scrollLeft: 0, scrollWidth: 600, clientWidth: 256 })
    markSurfaceStanding(header as unknown as HTMLElement, true)
    const { wheel, stops } = turnOf({ y: 100 })
    turnHeaderCommands(row, wheel)
    expect([row.scrollLeft, stops.prevented, stops.stopped]).toEqual([0, false, false])
    markSurfaceStanding(header as unknown as HTMLElement, false)
    turnHeaderCommands(row, turnOf({ y: 100 }).wheel)
    expect(row.scrollLeft).toBe(100)
  })
})

describe('CR-904 / IMPS-2089, IMPS-2090 -- the hidden sides and the place kept', () => {
  // Spec: IMPS-2089, SCN-140
  it('SCN-140: a fade only on the side that hides an entrance', () => {
    const atStart = rowOf(0, 600, 256)
    scrolledCommandsMark(atStart)()
    expect([atStart.hasAttribute(HIDDEN_BEFORE_MARK), atStart.hasAttribute(HIDDEN_AFTER_MARK)]).toEqual([false, true])
    const between = rowOf(100, 600, 256)
    scrolledCommandsMark(between)()
    expect([between.hasAttribute(HIDDEN_BEFORE_MARK), between.hasAttribute(HIDDEN_AFTER_MARK)]).toEqual([true, true])
    const atEnd = rowOf(344, 600, 256)
    scrolledCommandsMark(atEnd)()
    expect([atEnd.hasAttribute(HIDDEN_BEFORE_MARK), atEnd.hasAttribute(HIDDEN_AFTER_MARK)]).toEqual([true, false])
    const fits = rowOf(0, 256, 256)
    scrolledCommandsMark(fits)()
    expect([fits.hasAttribute(HIDDEN_BEFORE_MARK), fits.hasAttribute(HIDDEN_AFTER_MARK)]).toEqual([false, false])
  })

  // Spec: IMPS-2090
  it('a rewrite that narrows the row brings the place back to the end of its reach', () => {
    const row = rowOf(344, 400, 256)
    scrolledCommandsMark(row)()
    expect(row.scrollLeft).toBe(144)
    expect(row.hasAttribute(HIDDEN_AFTER_MARK)).toBe(false)
  })

  // Spec: IMPS-2089, IMPS-1759
  it('a header whose box changes (a narrower window) marks the hidden sides anew at the next paint', () => {
    const paints: (() => void)[] = []
    vi.stubGlobal('requestAnimationFrame', (callback: () => void) => paints.push(callback))
    const built = stage()
    const header = built.host.createElement('div') as unknown as FakeElement
    fillAppHeader(built.host, header as unknown as HTMLElement, ITEMS, new Map())
    const row = header.children.find((one) => one.getAttribute('data-role') === ROW) as unknown as FakeElement & Row
    for (const paint of paints.splice(0)) paint()
    expect(row.hasAttribute(HIDDEN_AFTER_MARK)).toBe(false)
    Object.assign(row, { scrollLeft: 0, scrollWidth: 600, clientWidth: 256 })
    remarkHeaderCommands(header as unknown as HTMLElement)
    for (const paint of paints.splice(0)) paint()
    expect(row.hasAttribute(HIDDEN_AFTER_MARK)).toBe(true)
  })

  // Spec: IMPS-2089, IMPS-2087, S-138, S-235
  it('the slope is S-138 times S-235 wide, a mask over the row (no element to press), and the row draws no scrollbar', () => {
    const css = headerCommandsCss(ROW)
    const slopePx = chromeScaledPx(NOT_STORED_ICON_SIZES['S-138'])
    expect(css).toContain(`[data-role="${ROW}"]{scrollbar-width:none;}`)
    expect(css).toContain(`[data-role="${ROW}"]::-webkit-scrollbar{display:none;}`)
    const before = new RegExp(`\\[data-role="${ROW}"\\]\\[${HIDDEN_BEFORE_MARK}\\]\\{-webkit-mask-image:linear-gradient\\(to right,transparent,#000 ([0-9.]+)px\\)`).exec(css)
    const after = new RegExp(`\\[data-role="${ROW}"\\]\\[${HIDDEN_AFTER_MARK}\\]\\{-webkit-mask-image:linear-gradient\\(to left,transparent,#000 ([0-9.]+)px\\)`).exec(css)
    expect(Number(before?.[1])).toBeCloseTo(slopePx, 6)
    expect(Number(after?.[1])).toBeCloseTo(slopePx, 6)
  })

  // Spec: IMPS-2090, IMPS-2087
  it('the header keeps the same row across rewrites, so the place the viewer sent it to stays', () => {
    const paints: (() => void)[] = []
    vi.stubGlobal('requestAnimationFrame', (callback: () => void) => paints.push(callback))
    const built = stage()
    const header = built.host.createElement('div') as unknown as FakeElement
    fillAppHeader(built.host, header as unknown as HTMLElement, ITEMS, new Map())
    const row = header.children.find((one) => one.getAttribute('data-role') === ROW) as unknown as FakeElement & Row
    expect(row, 'premise: the header draws the Header Commands').toBeDefined()
    Object.assign(row, { scrollLeft: 120, scrollWidth: 600, clientWidth: 256 })
    fillAppHeader(built.host, header as unknown as HTMLElement, { ...ITEMS, language: 'en' }, new Map())
    expect(header.children.filter((one) => one.getAttribute('data-role') === ROW)).toEqual([row])
    expect(header.children[header.children.length - 1]).toBe(row)
    for (const paint of paints.splice(0)) paint()
    expect(row.scrollLeft).toBe(120)
    expect(styleMap(row).get('overflow-x')).toBe('auto')
  })
})

describe('CR-904 / IMPS-2091 -- the Project Title keeps S-648 times S-235', () => {
  // Spec: IMPS-2091, S-648, S-235, SCN-142
  it('SCN-142: the strip is S-648 times S-235 wide at least, or what the band leaves after the seat, the divider and one entrance', () => {
    const style = titleStripWidthStyle(40)
    const kept = chromeScaledPx(TITLE_STRIP_PX)
    const widest = `var(${WIDEST_ENTRANCE_VAR},${entranceOuterWidthPx()}px)`
    expect(style).toMatch(new RegExp(`^width:max\\(0px,min\\(${kept}px,calc\\(100% - [0-9.]+px - ${widest.replace(/[()]/g, '\\$&')}\\)\\)\\);$`))
    const others = Number(/calc\(100% - ([0-9.]+)px/.exec(style)?.[1])
    expect(others).toBeGreaterThan(40)
    expect(Number(/calc\(100% - ([0-9.]+)px/.exec(titleStripWidthStyle(80))?.[1])).toBeCloseTo(others + 40)
  })

  // Spec: IMPS-2091
  it('the Header Commands keep one entrance at least and give way first', () => {
    const built = stage()
    const header = built.host.createElement('div') as unknown as FakeElement
    fillAppHeader(built.host, header as unknown as HTMLElement, ITEMS, new Map())
    const row = header.children.find((one) => one.getAttribute('data-role') === ROW) as FakeElement
    const strip = header.children.find((one) => one.getAttribute('data-role') === 'Title And File Strip') as FakeElement
    expect(styleMap(row).get('flex')).toBe('0 1 auto')
    expect(styleMap(row).get('min-width'), 'the widest entrance, one plain entrance until it is read').toBe(`var(${WIDEST_ENTRANCE_VAR},${entranceOuterWidthPx()}px)`)
    expect(styleMap(strip).get('min-width'), 'the strip keeps its automatic minimum').toBeUndefined()
    expect(styleMap(strip).get('width')).toContain(`${chromeScaledPx(TITLE_STRIP_PX)}px`)
  })
})

describe('CR-904 / IMPS-2091 -- the widest entrance is read at the next paint', () => {
  // Spec: IMPS-2091, IMPS-2055
  it('the read at the next paint hands the widest entrance to the header, which the row and the strip keep', () => {
    const set = new Map<string, string>()
    const row = rowWithEntrances([30, 52, 30, 26], 66)
    Object.assign(row, { parentNode: { style: { setProperty: (name: string, value: string) => void set.set(name, value) } } })
    const write = scrolledCommandsMark(row)
    expect(set.size, 'nothing is written by the read').toBe(0)
    write()
    expect(set.get(WIDEST_ENTRANCE_VAR)).toBe('52px')
  })
})

describe('CR-904 / IMPS-2092 -- the palette opens minimized when it would cover the schedule', () => {
  const PALETTE = { width: 190, height: 169 }
  const BAND = { width: 190, height: 12 }

  const WINDOW = { width: 4000, height: 4000 }
  const squareLanes = (share: number) => {
    const side = Math.sqrt((PALETTE.width * PALETTE.height) / (share / 100))
    return { x: 0, y: 40, width: side, height: side }
  }

  // Spec: IMPS-2092, S-649, SCN-143
  it('SCN-143: S-649 is the border -- at 20 % it opens expanded, past it minimized', () => {
    expect(isPaletteOpenedMinimized(PALETTE, BAND, squareLanes(OPENING_SHARE_PERCENT), WINDOW)).toBe(false)
    expect(isPaletteOpenedMinimized(PALETTE, BAND, squareLanes(OPENING_SHARE_PERCENT + 0.1), WINDOW)).toBe(true)
  })

  // Spec: IMPS-2092, SCN-143
  it('SCN-143: the windows the owner measured -- 5.0 % and 10.2 % open expanded, 25.2 % and more open minimized', () => {
    for (const share of [5.0, 10.2]) expect(isPaletteOpenedMinimized(PALETTE, BAND, squareLanes(share), WINDOW), `${share} %`).toBe(false)
    for (const share of [25.2, 25.8, 60.5, 37.4]) expect(isPaletteOpenedMinimized(PALETTE, BAND, squareLanes(share), WINDOW), `${share} %`).toBe(true)
  })

  // Spec: IMPS-2092, S-535
  it('only the part of the box over the Task Group Lanes counts, the box standing at the lanes top right', () => {
    const lanes = { x: 0, y: 40, width: 1000, height: 100 }
    // Why: the box reaches 169 px below the lanes top, the lanes 100 px: 190 x 100 = 19 % of the lanes, under S-649.
    expect(isPaletteOpenedMinimized(PALETTE, BAND, lanes, WINDOW)).toBe(false)
    expect(isPaletteOpenedMinimized(PALETTE, BAND, { ...lanes, width: 940 }, WINDOW)).toBe(true)
  })

  // Spec: IMPS-2092, S-535, SCN-143
  it('SCN-143: a palette whose lower edge would leave the window opens minimized, though it covers little', () => {
    const lanes = { x: 0, y: 72, width: 4000, height: 4000 }
    expect(isPaletteOpenedMinimized(PALETTE, BAND, lanes, { width: 4000, height: 241 })).toBe(false)
    expect(isPaletteOpenedMinimized(PALETTE, BAND, lanes, { width: 4000, height: 209 })).toBe(true)
  })

  const boxAt = (width: number, height: number): HTMLElement =>
    ({ getBoundingClientRect: () => ({ left: 0, top: 0, right: width, bottom: height, x: 0, y: 0, width, height }) }) as unknown as HTMLElement

  const gripAnchors = (): Map<string, HTMLElement> => new Map([[anchorKey({ kind: 'icon', icon: 'IC-53' }), boxAt(BAND.width, BAND.height)]])

  const watchedOpening = (answer: boolean) => {
    const observers = stubResizeObserver()
    const paints: (() => void)[] = []
    vi.stubGlobal('requestAnimationFrame', (callback: () => void) => paints.push(callback))
    const layer = { style: { visibility: '' } } as unknown as HTMLElement
    const judged: boolean[] = []
    const rewatch = paletteBandWatch(() => undefined, layer, (isOverTheLine) => {
      judged.push(isOverTheLine({ x: 0, y: 40, width: 1000, height: 100 }, { width: 2000, height: 2000 }))
      return answer
    })
    const tell = (palette: HTMLElement): void => {
      observers.notify(palette, PALETTE.height)
      for (const paint of paints.splice(0)) paint()
    }
    return { layer, judged, rewatch, tell }
  }

  // Spec: IMPS-2092, SCN-143
  it('SCN-143: the palette stays hidden until judged, then is minimized without ever being seen expanded', () => {
    const { layer, judged, rewatch, tell } = watchedOpening(true)
    const expanded = boxAt(PALETTE.width, PALETTE.height)
    rewatch(expanded, gripAnchors(), false)
    expect(layer.style.visibility).toBe('hidden')
    tell(expanded)
    // Why: the box drawn (190 x 169) covers 19 % of a 1000 x 100 lanes: the judge is handed the whole box, not the band.
    expect(judged).toEqual([false])
    expect(layer.style.visibility, 'still hidden while the minimized palette is not drawn').toBe('hidden')
    rewatch(expanded, gripAnchors(), false)
    expect(layer.style.visibility).toBe('hidden')
    rewatch(boxAt(BAND.width, BAND.height), gripAnchors(), true)
    expect(layer.style.visibility).toBe('')
  })

  // Spec: IMPS-2092, SCN-143
  it('SCN-143: a palette judged to fit is shown at once, and later notifications (a smaller window) judge nothing again', () => {
    const { layer, judged, rewatch, tell } = watchedOpening(false)
    const expanded = boxAt(PALETTE.width, PALETTE.height)
    rewatch(expanded, gripAnchors(), false)
    tell(expanded)
    expect(layer.style.visibility).toBe('')
    const later = boxAt(PALETTE.width, PALETTE.height + 1)
    rewatch(later, gripAnchors(), false)
    tell(later)
    expect(judged).toHaveLength(1)
    expect(layer.style.visibility).toBe('')
  })

  // Spec: IMPS-2092
  it('a palette drawn with no grip to watch is shown at once, never left hidden for a notification that cannot come', () => {
    const { layer, judged, rewatch } = watchedOpening(true)
    rewatch(boxAt(PALETTE.width, PALETTE.height), new Map(), false)
    expect(layer.style.visibility).toBe('')
    expect(judged).toEqual([])
  })

  // Spec: IMPS-2092, IMPS-1843
  it('a page that opens with the palette not shown judges nothing; the palette shown later (IMPS-1843) is not judged', () => {
    const { layer, judged, rewatch, tell } = watchedOpening(true)
    rewatch(null, new Map(), false)
    const shownLater = boxAt(PALETTE.width, PALETTE.height)
    rewatch(shownLater, gripAnchors(), false)
    tell(shownLater)
    expect(judged).toEqual([])
    expect(layer.style.visibility).toBe('')
  })
})

const MEASURING = heldDocumentOf(JSON.parse(readFileSync('tests/fixtures/measuring-document.json', 'utf8'))) as Document
const SETTINGS: DocumentSettings = {
  ...MEASURING.documentSettings,
  scrollPosition: {
    type: 'fixed',
    leftEdgeDay: '2026-04-01',
    leftEdgeDayOffsetPercent: 0,
    topEdgeTaskGroupId: MEASURING.scheduleData.taskGroups?.[1]?.id ?? '',
    topEdgeTaskGroupOffsetPercent: 0,
  },
}
const REGIONS = regionsFromScreen({ width: 1920, height: 1080, appHeaderHeight: 56, scrollbarThickness: 17, propertiesPanelWidthPx: 0 }, SETTINGS, 0)
const LAYOUT = layoutFromSchedule(MEASURING.scheduleData, SETTINGS, REGIONS)
const CONTEXT: InputContext = {
  document: { ...MEASURING, documentSettings: SETTINGS },
  layout: LAYOUT,
  geometry: geometryFromLayout(MEASURING.scheduleData, SETTINGS, LAYOUT, REGIONS, emptySelection(), null),
  regions: REGIONS,
  screen: emptyScreenSession.screen,
  selection: emptySelection(),
  zoomStep: 1.25,
  zoomMin: NOT_STORED_ZOOM_BOUNDS['S-97'],
  zoomMax: NOT_STORED_ZOOM_BOUNDS['S-98'],
  pressed: null,
  isTextEntryUnsettled: false,
  isSurfaceStanding: false,
  dualCursorFollowing: null,
  today: '2026-04-01T00:00:00',
  instantNow: '2026-04-01T00:00:00Z',
  newTaskGroupId: 'task-group-minted-outside',
  newCommentBoxId: 'comment-box-minted-outside',
  newHighlightBoxId: 'highlight-box-minted-outside',
}

const KEYS = {
  ctrl: { isCtrlPressed: true, isShiftPressed: false, isAltPressed: false, isMetaPressed: false },
  shift: { isCtrlPressed: false, isShiftPressed: true, isAltPressed: false, isMetaPressed: false },
  alt: { isCtrlPressed: false, isShiftPressed: false, isAltPressed: true, isMetaPressed: false },
  plain: { isCtrlPressed: false, isShiftPressed: false, isAltPressed: false, isMetaPressed: false },
}

const wheelAt = (x: number, y: number, modifiers: (typeof KEYS)[keyof typeof KEYS], notches = -1) =>
  ({ kind: 'wheel' as const, x, y, modifiers, notches, scrollPx: { x: 0, y: notches * -100 } })

// Spec: IMPS-2424, SK-4, SK-5, SK-6, SK-7, SK-11
it.each([
  ['S', false, 'saveDocumentFile'],
  ['Z', false, 'undoEdit'],
  ['Z', true, 'redoEdit'],
  ['C', false, 'copySelection'],
  ['V', false, 'pasteClipboard'],
] as const)('IMPS-2424: Command and Control give the same action with %s and Shift %s', (key, isShiftPressed, action) => {
  for (const isMetaPressed of [true, false]) {
    const modifiers = { ...KEYS.plain, isCtrlPressed: !isMetaPressed, isMetaPressed, isShiftPressed }
    const answer = commandFromInput({ kind: 'key', key, modifiers }, CONTEXT)
    expect(answer).toEqual({ action: { kind: action }, isBrowserDefaultStopped: true })
  }
})

describe('CR-904 / IMPS-2093, IMPS-1589 -- the wheel over the App Header keeps MK-1 .. MK-4', () => {
  const header = { x: REGIONS.appHeader.x + 40, y: REGIONS.appHeader.y + 10 }
  const lanes = REGIONS.taskGroupLanes
  const lanesCentre = { x: lanes.x + lanes.width / 2, y: lanes.y + lanes.height / 2 }

  // Spec: IMPS-2424, MK-2
  it('IMPS-2424: a Command turn in the lanes zooms both axes as a Control turn does', () => {
    const command = wheelAt(lanesCentre.x, lanesCentre.y, { ...KEYS.plain, isMetaPressed: true })
    const control = wheelAt(lanesCentre.x, lanesCentre.y, KEYS.ctrl)
    expect(isWheelBrowserDefaultStopped(command, CONTEXT)).toBe(true)
    const answer = wheelZoomNotchesAnswer([command], CONTEXT).translated
    expect(answer.action?.kind).toBe('changeDocument')
    expect(answer).toEqual(wheelZoomNotchesAnswer([control], CONTEXT).translated)
  })

  // Spec: IMPS-2093, MK-2, MK-3, MK-4, MK-10, SCN-141
  it('SCN-141: Ctrl, Shift and Alt turns over the App Header zoom, and the browser default is stopped', () => {
    for (const [name, keys] of [['ctrl', KEYS.ctrl], ['shift', KEYS.shift], ['alt', KEYS.alt]] as const) {
      const input = wheelAt(header.x, header.y, keys)
      const answer = commandFromInput(input, CONTEXT)
      expect(answer.isBrowserDefaultStopped, name).toBe(true)
      expect(isWheelBrowserDefaultStopped(input, CONTEXT), name).toBe(true)
      expect(answer, name).toEqual(commandFromInput(wheelAt(lanesCentre.x, lanesCentre.y, keys), CONTEXT))
    }
  })

  // Spec: IMPS-1589, IMPS-2093
  it('the zoom from the App Header holds the centre of the Task Group Lanes, not the pointer x', () => {
    const fromLeft = commandFromInput(wheelAt(REGIONS.appHeader.x + 5, header.y, KEYS.ctrl), CONTEXT)
    const fromRight = commandFromInput(wheelAt(REGIONS.appHeader.x + REGIONS.appHeader.width - 5, header.y, KEYS.ctrl), CONTEXT)
    expect(fromLeft).toEqual(fromRight)
    expect(fromLeft).not.toEqual(commandFromInput(wheelAt(lanes.x + 5, lanesCentre.y, KEYS.ctrl), CONTEXT))
  })

  // Spec: IMPS-2080, IMPS-1589, IMPS-2093, MK-2, MK-3, MK-4
  it('held notches over the App Header (the path the shell zooms by) hold the centre of the Task Group Lanes, from either end', () => {
    const ends = [REGIONS.appHeader.x + 5, REGIONS.appHeader.x + REGIONS.appHeader.width - 5]
    for (const [name, keys] of [['ctrl', KEYS.ctrl], ['shift', KEYS.shift], ['alt', KEYS.alt]] as const) {
      const held = (x: number, y: number) => wheelZoomNotchesAnswer([wheelAt(x, y, keys), wheelAt(x, y, keys)], CONTEXT).translated
      const atCentre = held(lanesCentre.x, lanesCentre.y)
      for (const x of ends) expect(held(x, header.y), `${name} at ${String(x)}`).toEqual(atCentre)
      expect(held(lanes.x + 5, lanes.y + 5), `${name}: premise, the pointer moves the zoom over the lanes`).not.toEqual(atCentre)
    }
  })

  // Spec: IMPS-2093, IMPS-2005, MK-1
  it('a plain turn over the App Header that reaches the translator scrolls the Task Group Lanes as over the lanes', () => {
    const input = wheelAt(header.x, header.y, KEYS.plain, 1)
    expect(commandFromInput(input, CONTEXT)).toEqual(commandFromInput(wheelAt(lanesCentre.x, lanesCentre.y, KEYS.plain, 1), CONTEXT))
    expect(commandFromInput(input, CONTEXT).isBrowserDefaultStopped).toBe(true)
  })

  // Spec: IMPS-2002
  it('while a surface stands, the wheel over the App Header is left to the browser', () => {
    const input = wheelAt(header.x, header.y, KEYS.ctrl)
    expect(isWheelBrowserDefaultStopped(input, { ...CONTEXT, isSurfaceStanding: true })).toBe(false)
  })
})
