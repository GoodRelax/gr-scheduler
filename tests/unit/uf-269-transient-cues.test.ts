// File: uf-269-transient-cues.test: UF-269: the cues shown for a moment -- the display scale message and the readout, the Drop Cue and the jump ripple.

import { describe, expect, it } from 'vitest'

import type { JumpRipple, ScreenView } from '../../src/adapter/screen-renderer/screen-renderer'
import { ROLE, startJumpRipple } from '../../src/framework/dom-screen-surface/dom-screen-surface'
import type { TooltipMarks } from '../../src/framework/dom-screen-surface/tooltips-drawing'
import {
  JUMP_RIPPLE_ROLE,
  REDUCED_MOTION_QUERY,
  showDropCue,
  showJumpRipple,
  showUnpressableWords,
} from '../../src/framework/dom-screen-surface/transient-cues-drawing'
import { stage, styleMap, type FakeElement, type Stage } from '../fixtures/fake-browser'
import { bare, specTable } from '../contract/spec-table'

const settingOf = (id: string): number => {
  const row = specTable('T-206').rows.find((one) => one.id === id)
  if (row === undefined) throw new Error(`table T-206 has no row ${id}`)
  return Number.parseFloat(bare(row.by['既定'] ?? ''))
}

const asElement = (node: FakeElement): HTMLElement => node as unknown as HTMLElement

const marksOf = (): TooltipMarks => ({
  anchorRights: new WeakMap(),
  points: new WeakMap(),
  columns: new WeakMap(),
  shownPointTips: new WeakMap(),
})

const viewOf = (part: Partial<ScreenView>): ScreenView => part as unknown as ScreenView

const RIPPLE: JumpRipple = {
  inner: { x: 140, y: 90, width: 60, height: 20 },
  lineWidth: 3,
  within: { x: 100, y: 50, width: 800, height: 400 },
  landing: 1,
}

interface Run {
  readonly keyframes: readonly Readonly<Record<string, unknown>>[]
  readonly options: Readonly<Record<string, unknown>>
  readonly handle: { onfinish: (() => void) | null }
}

// Why: the shared fake host has no defaultView and its elements no animate; this host lends both, for this file only.
function rippleHost(built: Stage, isMotionReduced: boolean): { readonly host: Document; readonly runs: Run[] } {
  const runs: Run[] = []
  const host = {
    createElement(tag: string): FakeElement {
      const element = built.host.createElement(tag) as unknown as FakeElement
      Object.defineProperty(element, 'animate', {
        value: (keyframes: Run['keyframes'], options: Run['options']): Run['handle'] => {
          const handle = { onfinish: null }
          runs.push({ keyframes, options, handle })
          return handle
        },
        configurable: true,
      })
      return element
    },
    defaultView: { matchMedia: (query: string) => ({ matches: isMotionReduced && query === REDUCED_MOTION_QUERY }) },
  }
  return { host: host as unknown as Document, runs }
}

// Spec: UF-269, DC-3, SJ-10
describe('startJumpRipple', () => {
  it('SJ-10: puts the ring, inside a clip of the lanes, into the layer and spreads it by S-559 for S-558 ms, S-557 times', () => {
    const built = stage()
    const { host, runs } = rippleHost(built, false)
    const layer = built.mount
    startJumpRipple(host, asElement(layer), RIPPLE, false)
    const clip = layer.children[0]
    const ring = clip?.children[0]
    expect(layer.children).toHaveLength(1)
    expect(clip === undefined ? null : styleMap(clip).get('left')).toBe('100px')
    expect(clip === undefined ? null : styleMap(clip).get('width')).toBe('800px')
    expect(ring?.getAttribute('data-role')).toBe(JUMP_RIPPLE_ROLE)
    expect(ring === undefined ? null : styleMap(ring).get('left')).toBe('40px')
    expect(runs).toHaveLength(1)
    expect(runs[0]?.keyframes.at(-1)).toEqual({ outlineOffset: `${settingOf('S-559')}px`, opacity: 0 })
    expect(runs[0]?.keyframes[0]).toEqual({ outlineOffset: '0px', opacity: 1 })
    expect(runs[0]?.options).toEqual({ duration: settingOf('S-558'), iterations: settingOf('S-557') })
  })

  it('SJ-10: the clip and its ring leave the layer once the last ripple has run', () => {
    const built = stage()
    const { host, runs } = rippleHost(built, false)
    startJumpRipple(host, asElement(built.mount), RIPPLE, false)
    runs[0]?.handle.onfinish?.()
    expect(built.mount.children).toHaveLength(0)
  })

  it('SJ-10: while the viewer asks for reduced motion, no ripple is put in the layer and nothing is animated', () => {
    const built = stage()
    const { host, runs } = rippleHost(built, true)
    startJumpRipple(host, asElement(built.mount), RIPPLE, false)
    expect(built.mount.children).toHaveLength(0)
    expect(runs).toHaveLength(0)
  })
})

describe('showJumpRipple', () => {
  it('SJ-10: a new landing marks the layer with it and starts one ripple', () => {
    const built = stage()
    const { host, runs } = rippleHost(built, false)
    showJumpRipple(host, asElement(built.mount), RIPPLE, false)
    expect(built.mount.getAttribute('data-landing')).toBe('1')
    expect(runs).toHaveLength(1)
  })

  it('SJ-10: the same landing again starts no second ripple and moves the clip to the new lanes', () => {
    const built = stage()
    const { host, runs } = rippleHost(built, false)
    showJumpRipple(host, asElement(built.mount), RIPPLE, false)
    showJumpRipple(host, asElement(built.mount), { ...RIPPLE, within: { x: 120, y: 50, width: 700, height: 400 } }, false)
    const clip = built.mount.children[0]
    expect(runs).toHaveLength(1)
    expect(built.mount.children).toHaveLength(1)
    expect(clip === undefined ? null : styleMap(clip).get('left')).toBe('120px')
    expect(clip === undefined ? null : styleMap(clip).get('width')).toBe('700px')
  })

  it('EL-17: no ripple in the view empties the layer and drops its landing', () => {
    const built = stage()
    const { host } = rippleHost(built, false)
    showJumpRipple(host, asElement(built.mount), RIPPLE, false)
    showJumpRipple(host, asElement(built.mount), undefined, false)
    expect(built.mount.children).toHaveLength(0)
    expect(built.mount.hasAttribute('data-landing')).toBe(false)
  })
})

describe('showDropCue', () => {
  it('OP-17: draws one Drop Cue over the area, its words inside, taking no press', () => {
    const built = stage()
    showDropCue(built.host, asElement(built.mount), { text: 'Drop to open', area: { x: 10, y: 20, width: 300, height: 200 } })
    const box = built.mount.children[0]
    expect(built.mount.children).toHaveLength(1)
    expect(box?.getAttribute('data-role')).toBe(ROLE.dropCue)
    expect(box === undefined ? null : styleMap(box).get('left')).toBe('10px')
    expect(box === undefined ? null : styleMap(box).get('height')).toBe('200px')
    expect(box === undefined ? null : styleMap(box).get('pointer-events')).toBe('none')
    expect(box?.children[0]?.textContent).toBe('Drop to open')
  })

  it('OP-17: a cue with new words and a new area rewrites the same box', () => {
    const built = stage()
    showDropCue(built.host, asElement(built.mount), { text: 'Drop to open', area: { x: 10, y: 20, width: 300, height: 200 } })
    const box = built.mount.children[0]
    showDropCue(built.host, asElement(built.mount), { text: 'Drop to merge', area: { x: 30, y: 20, width: 300, height: 200 } })
    expect(built.mount.children[0]).toBe(box)
    expect(box === undefined ? null : styleMap(box).get('left')).toBe('30px')
    expect(box?.children[0]?.textContent).toBe('Drop to merge')
  })

  it('OP-17: no cue in the view empties the layer', () => {
    const built = stage()
    showDropCue(built.host, asElement(built.mount), { text: 'Drop to open', area: { x: 10, y: 20, width: 300, height: 200 } })
    showDropCue(built.host, asElement(built.mount), undefined)
    expect(built.mount.children).toHaveLength(0)
  })
})

describe('showUnpressableWords', () => {
  const layersOf = (built: Stage) => {
    const scale = built.host.createElement('div') as unknown as FakeElement
    const readout = built.host.createElement('div') as unknown as FakeElement
    const tips = built.host.createElement('div') as unknown as FakeElement
    return { scale, readout, tips, point: { readout: asElement(readout), tips: asElement(tips), marks: marksOf() } }
  }

  it('SE-4: the display scale message is one box in its layer, holding the message', () => {
    const built = stage()
    const layers = layersOf(built)
    showUnpressableWords(built.host, asElement(layers.scale), layers.point, viewOf({ scaleMessage: '125%' }))
    expect(layers.scale.children).toHaveLength(1)
    expect(layers.scale.children[0]?.textContent).toBe('125%')
    showUnpressableWords(built.host, asElement(layers.scale), layers.point, viewOf({ scaleMessage: '150%' }))
    expect(layers.scale.children).toHaveLength(1)
    expect(layers.scale.children[0]?.textContent).toBe('150%')
  })

  it('SE-5: a view with no scale message empties its layer', () => {
    const built = stage()
    const layers = layersOf(built)
    showUnpressableWords(built.host, asElement(layers.scale), layers.point, viewOf({ scaleMessage: '125%' }))
    showUnpressableWords(built.host, asElement(layers.scale), layers.point, viewOf({}))
    expect(layers.scale.children).toHaveLength(0)
  })

  it('DC-3: the dual cursor readout draws one line per line of the readout in the readout layer', () => {
    const built = stage()
    const layers = layersOf(built)
    const view = viewOf({ dualCursorReadout: { lines: ['2026-09-01', '3 days'], at: { x: 40, y: 60 } } })
    showUnpressableWords(built.host, asElement(layers.scale), layers.point, view)
    const box = layers.readout.children[0]
    expect(layers.readout.children).toHaveLength(1)
    expect(box?.children.map((line) => line.textContent)).toEqual(['2026-09-01', '3 days'])
  })

  it('CU-3: with no readout, the guide cursor label is drawn as the one line of the readout', () => {
    const built = stage()
    const layers = layersOf(built)
    showUnpressableWords(built.host, asElement(layers.scale), layers.point, viewOf({ guideCursorLabel: { text: '2026-09-02', at: { x: 5, y: 6 } } } as Partial<ScreenView>))
    expect(layers.readout.children[0]?.children.map((line) => line.textContent)).toEqual(['2026-09-02'])
  })
})
