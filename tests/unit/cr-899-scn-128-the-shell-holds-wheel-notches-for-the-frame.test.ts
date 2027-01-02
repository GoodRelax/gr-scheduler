// File: cr-899-scn-128-the-shell-holds-wheel-notches-for-the-frame.test: CR-899 / SCN-128, IMPS-2080: the shell holds zoom notches until the frame starts, applies them first, and lays out once.

import { readFileSync } from 'node:fs'

import { afterEach, describe, expect, it, vi } from 'vitest'

import type { HumanInput, InputModifiers } from '../../src/adapter/input-command-translator/input-command-translator'
import { SEARCH_WINDOW_SURFACE, type ScreenPart, type ScreenSurface } from '../../src/adapter/screen-renderer/screen-renderer'
import type { Document } from '../../src/entity/document-model/document/document'
import { frameLoop, type FrameEnvironment, type FrameLoop, type ScreenWiring } from '../../src/framework/single-html-shell/frame-loop'
import { zoomStepAndBounds } from '../../src/framework/single-html-shell/view-place'
import { heldDocumentOf } from '../fixtures/grs-json-file-document'

const laidOut = vi.hoisted(() => ({ callers: [] as string[] }))

// Why: notes who asks for each whole document layout (LC-3 to LC-11) the place and the frame draw from.
vi.mock('../../src/entity/layout-engine/schedule-layout/schedule-layout', async (original) => {
  const real = await original<typeof import('../../src/entity/layout-engine/schedule-layout/schedule-layout')>()
  return {
    ...real,
    documentLayoutOf: (...args: Parameters<typeof real.documentLayoutOf>) => {
      laidOut.callers.push(String(new Error().stack).includes('wheelZoomNotchesAnswer') ? 'notches' : 'other')
      return real.documentLayoutOf(...args)
    },
  }
})

const MEASURING = heldDocumentOf(JSON.parse(readFileSync('tests/fixtures/measuring-document.json', 'utf8'))) as Document
const DOCUMENT: Document = {
  ...MEASURING,
  documentSettings: {
    ...MEASURING.documentSettings,
    scrollPosition: {
      type: 'fixed',
      leftEdgeDay: '2026-04-01',
      leftEdgeDayOffsetPercent: 0,
      topEdgeTaskGroupId: MEASURING.scheduleData.taskGroups?.[0]?.id ?? '',
      topEdgeTaskGroupOffsetPercent: 0,
    },
  },
}
const FULL_HD: FrameEnvironment = { width: 1920, height: 1080, appHeaderHeight: 56, scrollbarThickness: 17 }
const STEP = zoomStepAndBounds().zoomStep
const NO_KEYS: InputModifiers = { isCtrlPressed: false, isShiftPressed: false, isAltPressed: false, isMetaPressed: false }
const realRaf = (globalThis as { requestAnimationFrame?: unknown }).requestAnimationFrame

afterEach(() => {
  if (realRaf === undefined) delete (globalThis as { requestAnimationFrame?: unknown }).requestAnimationFrame
  else (globalThis as { requestAnimationFrame?: unknown }).requestAnimationFrame = realRaf
})

function stage(partAt: (x: number, y: number) => ScreenPart | null = () => null): { readonly loop: FrameLoop; send(input: HumanInput): void; paint(): void } {
  const waiting: ((time: number) => void)[] = []
  ;(globalThis as { requestAnimationFrame?: unknown }).requestAnimationFrame = (callback: (time: number) => void): number => waiting.push(callback)
  const paint = (): void => {
    for (let turn = 0; turn < 8 && waiting.length > 0; turn += 1) {
      for (const callback of waiting.splice(0, waiting.length)) callback(turn)
    }
  }
  const surface: ScreenSurface = { showScreenView: () => undefined, readFieldCommit: () => null, readScreenPartAt: partAt }
  const wiring: ScreenWiring = { surface, language: 'en' }
  const loop = frameLoop({ showBeneathPicture: () => undefined } as never, DOCUMENT, FULL_HD, wiring)
  paint()
  return { loop, send: (input) => loop.receiveInput(input), paint }
}

const areaOf = (loop: FrameLoop) => {
  const area = loop.current()?.regions.taskGroupLanes
  if (area === undefined) throw new Error('premise: a frame has run')
  return area
}
const notch = (x: number, y: number, modifiers: InputModifiers = { ...NO_KEYS, isCtrlPressed: true }): HumanInput =>
  ({ kind: 'wheel', x, y, modifiers, notches: -1, scrollPx: { x: 0, y: -100 } })
const dayWidthOf = (loop: FrameLoop): number => loop.document().documentSettings?.dayWidthPx ?? Number.NaN

// Spec: IMPS-2080, SCN-128, CS-1, CE-1, NC-4, FT-2
describe('CR-899 / SCN-128 -- the shell holds wheel zoom notches for the next frame', () => {
  it('two notches in one frame write once at the frame start and lay out once', () => {
    const { loop, send, paint } = stage()
    const area = areaOf(loop)
    const before = dayWidthOf(loop)
    const x = area.x + area.width * 0.4
    const y = area.y + area.height * 0.6
    send(notch(x, y))
    send({ kind: 'pointer', phase: 'move', button: 'left', x: x + 3, y, modifiers: NO_KEYS, clickCount: 0 })
    send(notch(x + 3, y))
    expect(dayWidthOf(loop), 'held: nothing written before the frame').toBe(before)
    laidOut.callers.length = 0
    paint()
    expect(dayWidthOf(loop)).toBeCloseTo(before * STEP * STEP, 6)
    expect(laidOut.callers, 'one layout for both notches, kept by the frame (CE-1)').toEqual(['notches'])
    expect(loop.current()?.layout.pxPerDay).toBeCloseTo(before * STEP * STEP, 6)
  })

  it('a key that arrives while notches are held lands after them', () => {
    const { loop, send } = stage()
    const area = areaOf(loop)
    const before = dayWidthOf(loop)
    send(notch(area.x + 100, area.y + 100))
    send({ kind: 'key', key: 'Shift', modifiers: { ...NO_KEYS, isShiftPressed: true } } as HumanInput)
    expect(dayWidthOf(loop), 'applied before the key, without waiting for the frame').toBeCloseTo(before * STEP, 6)
  })

  it('an Agent API read lands the held notches first, so its writes follow them', () => {
    const { loop, send } = stage()
    const area = areaOf(loop)
    const before = dayWidthOf(loop)
    send(notch(area.x + 100, area.y + 100))
    const snapshot = loop.agentApiSeams().source.readSnapshot()
    expect(snapshot.document.documentSettings?.dayWidthPx).toBeCloseTo(before * STEP, 6)
  })

  it('a zoom wheel over the search window goes to the browser: never held, nothing zoomed (IMPS-1516, SV-15)', () => {
    const { loop, send, paint } = stage(() => ({ part: SEARCH_WINDOW_SURFACE, entry: null }) as ScreenPart)
    const area = areaOf(loop)
    const before = dayWidthOf(loop)
    const shiftNotch = notch(area.x + 100, area.y + 100, { ...NO_KEYS, isShiftPressed: true })
    expect(loop.isBrowserDefaultStopped(shiftNotch)).toBe(false)
    send(shiftNotch)
    paint()
    expect(dayWidthOf(loop)).toBe(before)
  })
})
