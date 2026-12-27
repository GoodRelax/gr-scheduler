// File: t-396-the-actual-bar.test: T-396: the actual bar takes no S-49 floor, and a progress status mark is pressed without selecting its task first.

import { afterEach, describe, expect, it } from 'vitest'

import { progressStatus } from '../../src/entity/document-model/schedule/schedule'
import { settingNumber } from '../fixtures/setting-number'
import {
  actualBoxOf,
  day,
  dayWidthFor,
  documentOf,
  drawnTaskOf,
  planBoxOf,
  pointer,
  restoreAnimationFrames,
  stage,
} from './t-394-stage'

afterEach(restoreAnimationFrames)

describe('T-396 -- the actual bar', () => {
  // Spec: IMPS-405
  it('zoomed out until one day is narrower than S-49, the plan bar keeps its floor and the one-day actual does not take it', () => {
    const built = stage(
      documentOf(
        [{ uid: 1, part: { name: 'Basic design', start: day(6), finish: day(7), actualStart: day(13), actualFinish: day(14) } }],
        { dayWidthPx: dayWidthFor(1), scheduleCanvasElements: { isDependencyLineVisible: false } },
      ),
    )
    const geometry = built.geometry()
    const plan = planBoxOf(geometry, 1)
    const actual = actualBoxOf(geometry, 1)
    const pxPerDay = built.loop.current()!.layout.pxPerDay
    const floor = settingNumber('S-49') * 0.625
    expect(pxPerDay * 2, 'premise: one day is drawn narrower than the S-49 floor').toBeLessThan(floor)
    expect(plan.width, 'premise: the plan bar keeps the floor').toBeGreaterThanOrEqual(floor - 0.01)
    expect(actual.width).toBeLessThan(floor - 0.5)
  })
})

describe('T-396 -- the progress status mark', () => {
  // Spec: IMPS-432
  it('one press on the mark of an unselected, not started task moves its state on', () => {
    const built = stage(
      documentOf([
        { uid: 1, part: { name: 'Basic design', start: day(6), finish: day(10) } },
        { uid: 2, part: { name: 'Detailed design', start: day(13), finish: day(17) } },
      ]),
    )
    const before = (built.loop.document().scheduleData.tasks ?? []).find((one) => one.uid === 1)!
    expect(progressStatus(before), 'premise: the task is not started').toBe('notStarted')
    const other = planBoxOf(built.geometry(), 2)
    built.send(pointer('down', { x: other.x + other.width / 2, y: other.y + other.height / 2 }))
    built.send(pointer('up', { x: other.x + other.width / 2, y: other.y + other.height / 2 }))
    const marker = drawnTaskOf(built.geometry(), 1).marker
    expect(marker, 'premise: the task draws its mark').not.toBeNull()
    built.send(pointer('down', marker!.center))
    built.send(pointer('up', marker!.center))
    const after = (built.loop.document().scheduleData.tasks ?? []).find((one) => one.uid === 1)!
    expect(progressStatus(after)).not.toBe('notStarted')
  })
})
