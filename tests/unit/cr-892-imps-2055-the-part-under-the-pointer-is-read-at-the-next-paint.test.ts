// File: cr-892-imps-2055-the-part-under-the-pointer-is-read-at-the-next-paint.test: CR-892 / IMPS-2055: after a draw, the part under a still pointer is read at the host's next paint, once, never right after the write.

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { atNextPaint } from '../../src/framework/dom-screen-surface/window-frame-drawing'
import { frameValuesHoldOf, owePartReread } from '../../src/framework/single-html-shell/frame-run'

type Parts = Parameters<typeof owePartReread>[0]

let paints: (() => void)[] = []

beforeEach(() => {
  paints = []
  globalThis.requestAnimationFrame = ((run: FrameRequestCallback) => {
    paints.push(() => run(0))
    return paints.length
  }) as typeof requestAnimationFrame
})

afterEach(() => {
  delete (globalThis as { requestAnimationFrame?: unknown }).requestAnimationFrame
})

const paint = (): void => {
  const owed = paints
  paints = []
  for (const run of owed) run()
}

// Why: only what the read touches: a still pointer at (10, 20), no press, and a surface that counts its reads.
function partsCounting(log: string[] = []): { readonly parts: Parts; readonly reads: () => number } {
  let reads = 0
  const frameValues = frameValuesHoldOf()
  frameValues.hold({} as never)
  const parts = {
    frameValues,
    underPointer: { pointerAt: () => ({ x: 10, y: 20 }), holdPartStill: () => false },
    pointerPress: { pressed: () => null },
    screen: {
      atNextPaint,
      surface: {
        readScreenPartAt: () => {
          reads += 1
          log.push('part read')
          return null
        },
      },
    },
    beginHintTargetDwell: () => undefined,
    sendToSession: () => undefined,
  } as unknown as Parts
  return { parts, reads: () => reads }
}

// Spec: IMPS-2055, IMPS-2061, NFR-002, NFR-003, NFR-014
describe('IMPS-2055 -- the part under the pointer is read at the next paint', () => {
  it('Given a frame has drawn When the read is owed Then nothing is read until the host paints next', () => {
    const { parts, reads } = partsCounting()
    owePartReread(parts)
    expect(reads()).toBe(0)
    paint()
    expect(reads()).toBe(1)
  })

  it('Given the read is owed twice before the paint When the host paints Then the part is read once', () => {
    const { parts, reads } = partsCounting()
    owePartReread(parts)
    owePartReread(parts)
    expect(paints).toHaveLength(1)
    paint()
    expect(reads()).toBe(1)
  })

  it('Given the read was paid When it is owed again Then it is read again at the next paint', () => {
    const { parts, reads } = partsCounting()
    owePartReread(parts)
    paint()
    owePartReread(parts)
    paint()
    expect(reads()).toBe(2)
  })

  it('Given a table window owes its read and its write at the next paint When the part is owed after it Then the part is read before the table writes', () => {
    const log: string[] = []
    const { parts } = partsCounting(log)
    atNextPaint(() => {
      log.push('table read')
      return () => log.push('table write')
    })
    owePartReread(parts)
    expect(paints, 'one callback at the next paint').toHaveLength(1)
    paint()
    expect(log).toEqual(['table read', 'part read', 'table write'])
  })
})
