// File: t-392-aligning-keeps-the-period.test: T-392: aligning the chosen tasks to the last chosen one moves the other end by the same number of calendar days.

import { afterEach, describe, expect, it } from 'vitest'

import type { IconId } from '../../src/adapter/screen-renderer/screen-renderer'
import { documentOf, NO_MODIFIERS, planBoxOf, pointer, restoreAnimationFrames, stage } from './t-394-stage'

afterEach(restoreAnimationFrames)

const MOVED = 1
const ANCHOR = 2

// Spec: IC-37, IC-38
const ALIGN_BY_START: IconId = 'IC-37'
const ALIGN_BY_FINISH: IconId = 'IC-38'

const alignedOf = (entry: IconId): { start: string; finish: string } => {
  const built = stage(
    documentOf(
      [
        { uid: MOVED, part: { name: 'Basic design', start: '2026-04-06T08:00:00', finish: '2026-04-10T17:00:00' } },
        { uid: ANCHOR, part: { name: 'Detailed design', start: '2026-04-15T08:00:00', finish: '2026-04-17T17:00:00' } },
      ],
      { scheduleCanvasElements: { isDependencyLineVisible: false } },
    ),
    entry,
  )
  const centerOf = (uid: number) => {
    const box = planBoxOf(built.geometry(), uid)
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  }
  built.send(pointer('down', centerOf(MOVED)))
  built.send(pointer('up', centerOf(MOVED)))
  built.send(pointer('down', centerOf(ANCHOR), { ...NO_MODIFIERS, isShiftPressed: true }))
  built.send(pointer('up', centerOf(ANCHOR), { ...NO_MODIFIERS, isShiftPressed: true }))
  built.arm()
  const task = (built.loop.document().scheduleData.tasks ?? []).find((one) => one.uid === MOVED)!
  return { start: task.start, finish: task.finish }
}

describe('T-392 -- aligning keeps the period', () => {
  // Spec: IMPS-310
  it('aligned by start to Wednesday the 15th, the Monday-to-Friday task moves both ends nine calendar days, its finish onto Sunday the 19th', () => {
    expect(alignedOf(ALIGN_BY_START)).toEqual({ start: '2026-04-15T08:00:00', finish: '2026-04-19T17:00:00' })
  })

  // Spec: IMPS-310
  it('aligned by finish to Friday the 17th, the same task moves both ends seven calendar days', () => {
    expect(alignedOf(ALIGN_BY_FINISH)).toEqual({ start: '2026-04-13T08:00:00', finish: '2026-04-17T17:00:00' })
  })
})
