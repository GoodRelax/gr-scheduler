// File: cr-944-scn-205-a-press-on-the-scroll-track-pages-one-screen.contract.test: CR-944 SCN-205 / IMPS-2124: a press on the Scroll Track outside the thumb, let go unmoved, pages one screen toward the press and stops where the thumb can reach.

/* eslint-disable @typescript-eslint/no-explicit-any -- the fake host patches a browser global and the documents are loose shapes */

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import type { HumanInput, PointerInput, PointerPhase } from '../../src/adapter/input-command-translator/input-command-translator'
import type { ScreenPart, ScreenSurface, ScreenView } from '../../src/adapter/screen-renderer/screen-renderer'
import type { Document } from '../../src/entity/document-model/document/document'
import { frameLoop, type FrameEnvironment, type FrameLoop } from '../../src/framework/single-html-shell/frame-loop'
import { heldDocumentOf } from '../fixtures/grs-json-file-document'

const REQUIREMENTS = readRepoFile(join(process.cwd(), 'docs', 'spec', 'spec-ch4-09.md'), 'utf8')
const PAGES =
  '`Scroll Thumb` の外の `Scroll Track` を押し、押してから離すまでの間に一度も、押した点から横にも縦にも `_assets/tbl-settings.md` の 表 T-206 の `S-208` を超えずに離したとき、`GRS` は、表示位置を、押した点の側へ 1 画面ぶん送ること'
const STOPS = '`GRS` は、送った表示位置を、`Scroll Thumb` を引いて届く範囲の端で止めること。'

const TEMPLATE_PATH = join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json')

// Why: a wide day, so the whole runs several screens and a page has room both ways.
const WIDE_DAY_PX = 80

const PULL = 10

// Why: a tall vertical zoom, so the task groups run several screens and the vertical thumb has room.
const TALL_RATIO = 4

// Spec: OP-10, S-75, S-77
function placedDocument(verticalRatio = 1): Document {
  const held = heldDocumentOf(JSON.parse(readRepoFile(TEMPLATE_PATH, 'utf8'))) as any
  const first = held.scheduleData.taskGroups.find((one: any) => one.parentTaskGroupId === undefined && one.siblingIndex === 0)
  held.documentSettings = {
    ...held.documentSettings,
    dayWidthPx: WIDE_DAY_PX,
    verticalZoom: { ratio: verticalRatio, automaticallyShownDepth: 4 },
    scrollPosition: {
      type: 'fixed',
      leftEdgeDay: String(held.scheduleData.project.startDate).slice(0, 10),
      leftEdgeDayOffsetPercent: 0,
      topEdgeTaskGroupId: first.id,
      topEdgeTaskGroupOffsetPercent: 0,
    },
  }
  return held as Document
}

const SCREEN: FrameEnvironment = { width: 1400, height: 800, appHeaderHeight: 40, scrollbarThickness: 12 }

const realRaf = (globalThis as any).requestAnimationFrame

afterEach(() => {
  if (realRaf === undefined) delete (globalThis as any).requestAnimationFrame
  else (globalThis as any).requestAnimationFrame = realRaf
})

interface Stage {
  readonly loop: FrameLoop
  last(): ScreenView
  send(input: HumanInput): void
}

// Why: the side that drew the track answers it; a press inside the thumb answers the same part (the thumb is inside the track).
function stage(verticalRatio = 1): Stage {
  const views: ScreenView[] = []
  const last = (): ScreenView => {
    const view = views[views.length - 1]
    if (view === undefined) throw new Error('the surface was given no description')
    return view
  }
  const surface: ScreenSurface = {
    showScreenView: (view) => void views.push(view),
    readFieldCommit: () => null,
    readScreenPartAt: (x, y): ScreenPart | null => {
      if (views.length === 0) return null
      const bar = last().frame.scrollbars.find((one) => x >= one.track.x && x < one.track.x + one.track.width && y >= one.track.y && y < one.track.y + one.track.height)
      if (bar === undefined) return null
      return { part: 'Scrollbars', entry: null, format: null, taskGroupId: null, resourceUid: null, dividerPanel: null, notificationDismissKey: null, scrollbarAxis: bar.axis }
    },
  }
  const waiting: ((time: number) => void)[] = []
  ;(globalThis as any).requestAnimationFrame = (callback: (time: number) => void): number => waiting.push(callback)
  const frames = (): void => {
    for (let turn = 0; turn < 8 && waiting.length > 0; turn += 1) for (const callback of waiting.splice(0, waiting.length)) callback(turn)
  }
  const loop = frameLoop({ showBeneathPicture: () => undefined } as any, placedDocument(verticalRatio), SCREEN, { surface, language: 'en' })
  frames()
  return {
    loop,
    last,
    send: (input) => {
      loop.receiveInput(input)
      frames()
    },
  }
}

const pointer = (phase: PointerPhase, x: number, y: number, button: PointerInput['button'] = 'left'): PointerInput => ({
  kind: 'pointer',
  phase,
  button,
  x,
  y,
  modifiers: { isCtrlPressed: false, isShiftPressed: false, isAltPressed: false, isMetaPressed: false },
  clickCount: 1,
})

function barOf(one: Stage, axis: 'horizontal' | 'vertical' = 'horizontal'): ScreenView['frame']['scrollbars'][number] {
  const bar = one.last().frame.scrollbars.find((each) => each.axis === axis)
  if (bar === undefined) throw new Error(`SC-4 draws no ${axis} bar`)
  return bar
}

// Spec: S-77, S-177, S-78, S-176
function placeOf(loop: FrameLoop): string {
  const place = (loop.document() as any).documentSettings.scrollPosition ?? {}
  return JSON.stringify([place.leftEdgeDay ?? null, place.leftEdgeDayOffsetPercent ?? null, place.topEdgeTaskGroupId ?? null, place.topEdgeTaskGroupOffsetPercent ?? null])
}

/** @purity semi-pure-mutable */
function rightOfThumb(one: Stage): { readonly x: number; readonly y: number } {
  const bar = barOf(one)
  return { x: (bar.thumb.x + bar.thumb.width + bar.track.x + bar.track.width) / 2, y: bar.track.y + bar.track.height / 2 }
}

/** @purity non-pure */
function pressTrack(one: Stage, side: 'right' | 'left', drag = 0): void {
  const bar = barOf(one)
  const x = side === 'right' ? (bar.thumb.x + bar.thumb.width + bar.track.x + bar.track.width) / 2 : (bar.track.x + bar.thumb.x) / 2
  const y = bar.track.y + bar.track.height / 2
  one.send(pointer('down', x, y))
  if (drag !== 0) one.send(pointer('move', x + drag, y))
  one.send(pointer('up', x + drag, y))
}

describe('IMPS-2124 (CR-944) -- the manuscript these cases are driven by', () => {
  it.each([PAGES, STOPS])('the requirements still say: %s', (clause) => {
    expect(REQUIREMENTS).toContain(clause)
  })
})

describe('Scenario: SCN-205 a press on the Scroll Track pages one screen and stops at the end (CR-944)', () => {
  it('a press right of the thumb moves the view one screen right, and a press left of it brings the view back', () => {
    const one = stage()
    const before = barOf(one)
    const placeBefore = placeOf(one.loop)
    const scheduleBefore = JSON.stringify(one.loop.document().scheduleData)
    expect(before.thumb.x + before.thumb.width, 'premise: room right of the thumb').toBeLessThan(before.track.x + before.track.width - 2 * before.thumb.width)
    pressTrack(one, 'right')
    const after = barOf(one)
    expect(Math.abs(after.thumb.x - (before.thumb.x + before.thumb.width)), PAGES).toBeLessThan(1)
    expect(JSON.stringify(one.loop.document().scheduleData), 'no plan or actual moves').toBe(scheduleBefore)
    pressTrack(one, 'left')
    expect(placeOf(one.loop), PAGES).toBe(placeBefore)
  })

  it('pages up to the end of the track and no further', () => {
    const one = stage()
    for (let turn = 0; turn < 200; turn += 1) {
      const bar = barOf(one)
      if (bar.thumb.x + bar.thumb.width >= bar.track.x + bar.track.width - 1) break
      pressTrack(one, 'right')
    }
    const atEnd = barOf(one)
    expect(atEnd.thumb.x + atEnd.thumb.width, 'premise: the thumb reached the end').toBeGreaterThanOrEqual(atEnd.track.x + atEnd.track.width - 1)
    const placeAtEnd = placeOf(one.loop)
    pressTrack(one, 'right')
    expect(placeOf(one.loop), STOPS).toBe(placeAtEnd)
  })

  // Why: one stage at a time: each stage takes the global requestAnimationFrame, so the clean page is read first.
  it('a press that wobbles within S-208 before the release pages exactly one screen, the wobble not added', () => {
    const clean = stage()
    pressTrack(clean, 'right')
    const paged = placeOf(clean.loop)
    const one = stage()
    const at = rightOfThumb(one)
    one.send(pointer('down', at.x, at.y))
    one.send(pointer('move', at.x + 2, at.y))
    one.send(pointer('up', at.x + 2, at.y))
    expect(placeOf(one.loop), PAGES).toBe(paged)
  })

  it('a press pulled past S-208 and brought back to the press point drags as the thumb and pages nothing', () => {
    const one = stage()
    const before = placeOf(one.loop)
    const at = rightOfThumb(one)
    one.send(pointer('down', at.x, at.y))
    one.send(pointer('move', at.x + 3 * PULL, at.y))
    one.send(pointer('move', at.x, at.y))
    one.send(pointer('up', at.x, at.y))
    expect(placeOf(one.loop)).toBe(before)
  })

  it('a right-button press on the track pages nothing', () => {
    const one = stage()
    const before = placeOf(one.loop)
    const at = rightOfThumb(one)
    one.send(pointer('down', at.x, at.y, 'right'))
    one.send(pointer('up', at.x, at.y, 'right'))
    expect(placeOf(one.loop)).toBe(before)
  })

  it('the vertical bar: a press below the thumb pages one screen down, a press above it brings the view back', () => {
    const one = stage(TALL_RATIO)
    const bar = barOf(one, 'vertical')
    expect(bar.thumb.y + bar.thumb.height, 'premise: room below the thumb').toBeLessThan(bar.track.y + bar.track.height - bar.thumb.height)
    const before = placeOf(one.loop)
    const x = bar.track.x + bar.track.width / 2
    const below = (bar.thumb.y + bar.thumb.height + bar.track.y + bar.track.height) / 2
    one.send(pointer('down', x, below))
    one.send(pointer('up', x, below))
    const moved = barOf(one, 'vertical')
    expect(Math.abs(moved.thumb.y - (bar.thumb.y + bar.thumb.height)), PAGES).toBeLessThan(1)
    const above = (moved.track.y + moved.thumb.y) / 2
    one.send(pointer('down', x, above))
    one.send(pointer('up', x, above))
    expect(placeOf(one.loop), PAGES).toBe(before)
  })

  // Why: one stage at a time: each stage takes the global requestAnimationFrame, so a second stage would run the first one's frames.
  // Why: 10 px, past S-208 yet short of the track start, since the thumb of this long document is narrow and 100 px would stop both at the start.
  it('a press on the track dragged past S-208 moves the view as a thumb drag of the same length does (GR-21)', () => {
    const placeAfter = (grip: 'track' | 'thumb'): string => {
      const one = stage()
      pressTrack(one, 'right')
      pressTrack(one, 'right')
      if (grip === 'track') pressTrack(one, 'right', -PULL)
      else {
        const bar = barOf(one)
        const at = { x: bar.thumb.x + bar.thumb.width / 2, y: bar.track.y + bar.track.height / 2 }
        one.send(pointer('down', at.x, at.y))
        one.send(pointer('move', at.x - PULL, at.y))
        one.send(pointer('up', at.x - PULL, at.y))
      }
      return placeOf(one.loop)
    }
    const byThumb = placeAfter('thumb')
    expect(placeAfter('track')).toBe(byThumb)
    expect(byThumb, 'premise: the pull moved the view off the start').not.toBe(placeOf(stage().loop))
  })

})
