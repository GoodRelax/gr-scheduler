// File: t-240-the-actual-dummy-rules.test: T-240: the actual dummy when the actuals are hidden, how it is grabbed, and the day its finish handle points at.

import { afterEach, describe, expect, it } from 'vitest'

import { textOfDay } from '../../src/entity/document-model/schedule/schedule'
import { grabSizesOf, itemAtPointer } from '../../src/entity/layout-engine/item-hit-area/item-hit-area'
import { dateAtX } from '../../src/entity/layout-engine/schedule-layout/schedule-layout'
import type { ScreenRect } from '../../src/entity/layout-engine/screen-regions/screen-regions'
import {
  actualBoxOf,
  day,
  documentOf,
  drawnTaskOf,
  midY,
  restoreAnimationFrames,
  stage,
  type Stage,
} from './t-394-stage'

afterEach(restoreAnimationFrames)

const FRESH = 1
const STARTED = 2

const scene = (elements: Record<string, unknown> = {}): Stage =>
  stage(
    documentOf(
      [
        { uid: FRESH, part: { name: 'Basic design', start: day(6), finish: day(10) } },
        { uid: STARTED, part: { name: 'Detailed design', start: day(6), finish: day(10), actualStart: day(13), actualFinish: day(14) } },
      ],
      { scheduleCanvasElements: { isDependencyLineVisible: false, ...elements } },
    ),
  )

const DUMMY_GRABS = ['GA-5', 'GA-6', 'GA-17', 'GA-21', 'GA-22']

const dummyInkOf = (built: Stage): ScreenRect => {
  const ink = drawnTaskOf(built.geometry(), FRESH).dummies[0]?.ink
  if (ink === undefined) throw new Error('the fresh task draws no dummy')
  return ink
}

const grabAt = (built: Stage, x: number, y: number): string | null => itemAtPointer(built.geometry(), x, y, grabSizesOf())?.grab ?? null

describe('T-240 DM-14 -- while the actuals are hidden', () => {
  // Spec: DM-14
  it('the dummy is not drawn nor grabbed, its room is kept, and the plan switch does not change it', () => {
    const shown = scene()
    const ink = dummyInkOf(shown)
    const middle = { x: ink.x + ink.width * 0.75, y: ink.y + ink.height / 2 }
    expect(DUMMY_GRABS, 'premise: shown, the dummy end is grabbed there').toContain(grabAt(shown, middle.x, middle.y))
    expect(shown.svg()).toContain(`data-figure="task-${FRESH}-dummies"`)

    const hidden = scene({ isActualBarVisible: false })
    expect(drawnTaskOf(hidden.geometry(), FRESH).dummies).toEqual([])
    expect(hidden.svg()).not.toContain(`data-figure="task-${FRESH}-dummies"`)
    expect(DUMMY_GRABS).not.toContain(grabAt(hidden, middle.x, middle.y))
    const rowsOf = (built: Stage) => built.loop.current()?.layout.taskGroups ?? built.loop.current()?.layout
    expect(JSON.stringify(rowsOf(hidden))).toBe(JSON.stringify(rowsOf(shown)))

    const planHidden = scene({ isPlanBarVisible: false })
    expect(drawnTaskOf(planHidden.geometry(), FRESH).dummies.map((one) => one.ink)).toEqual(drawnTaskOf(shown.geometry(), FRESH).dummies.map((one) => one.ink))
  })
})

describe('T-240 -- the dummy is grabbed as an actual is', () => {
  // Spec: IMPS-436
  it('like the actual, the dummy is split at its middle: the left half grabs its start, the right half its finish', () => {
    const built = scene()
    const ink = dummyInkOf(built)
    const actual = actualBoxOf(built.geometry(), STARTED)
    const middle = (box: ScreenRect) => box.x + box.width / 2
    expect(grabAt(built, middle(actual) - 0.5, midY(actual))).toBe('GA-3')
    expect(grabAt(built, middle(actual) + 0.5, midY(actual))).toBe('GA-4')
    expect(grabAt(built, middle(ink) - 0.5, midY(ink))).toBe('GA-5')
    expect(grabAt(built, middle(ink) + 0.5, midY(ink))).toBe('GA-6')
  })
})

describe('T-240 IMPS-446 -- the day the finish handle of the dummy points at', () => {
  // Spec: IMPS-446
  it('the finish handle of the dummy of a task planned from Monday the 6th points at the 6th: the dummy actual starts there and S-129 is 1', () => {
    const built = scene()
    const handle = drawnTaskOf(built.geometry(), FRESH).dummies.find((one) => one.grab === 'GA-6')
    expect(handle, 'premise: the dummy has a finish handle').toBeDefined()
    const layout = built.loop.current()!.layout
    const pointed = dateAtX(layout, handle!.at.x)
    expect(pointed === null ? null : textOfDay(pointed).slice(0, 10)).toBe('2026-04-06')
  })
})
