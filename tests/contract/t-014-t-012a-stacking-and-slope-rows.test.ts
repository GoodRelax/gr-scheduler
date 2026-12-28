// File: t-014-t-012a-stacking-and-slope-rows.test: DFC-3703 spec-only cases: FR-003 table T-014 (ST-4, ST-8) and FR-075 table T-012a (FD-3, IMPS-1909).

import { describe, expect, it } from 'vitest'

import type { Point } from '../../src/entity/layout-engine/schedule-geometry/schedule-geometry'
import type { TaskPlacement } from '../../src/entity/layout-engine/schedule-layout/schedule-layout'
import { scheduleOf, settingNumber, stageOf, type TaskSeed } from './t-038-layout-stage'

const overlaps = (a: TaskPlacement, b: TaskPlacement): boolean => a.occupiedX0 < b.occupiedX1 && b.occupiedX0 < a.occupiedX1

describe('T-014 ST-4 -- a milestone is stacked by the same rule as a bar', () => {
  const stage = stageOf(
    scheduleOf([
      { uid: 1, start: 5, finish: 10 },
      { uid: 2, start: 6, finish: 12 },
      { uid: 3, start: 7, finish: 7, milestone: true },
      { uid: 4, start: 20, finish: 20, milestone: true },
      { uid: 5, start: 7, finish: 7 },
    ]),
  )

  // Spec: ST-4
  it('ST-4: an overlapped milestone goes to the shallowest free stack, a free one to stack 0, as a one-day bar does', () => {
    const one = stage.placed(1)
    const two = stage.placed(2)
    const milestone = stage.placed(3)
    expect(overlaps(milestone, one) && overlaps(milestone, two), 'premise: the milestone overlaps both bars').toBe(true)
    expect(milestone.stack).toBe(2)
    expect(stage.placed(4).stack, 'nothing overlaps the second milestone').toBe(0)
    const bar = stageOf(scheduleOf([{ uid: 1, start: 5, finish: 10 }, { uid: 2, start: 6, finish: 12 }, { uid: 5, start: 7, finish: 7 }]))
    expect(bar.placed(5).stack, 'a one-day bar on the same day takes the same stack').toBe(milestone.stack)
  })
})

describe('T-014 ST-8 -- the last stack is never reused to let tasks overlap', () => {
  const cap = settingNumber('T-205', 'S-89')
  const seeds: readonly TaskSeed[] = Array.from({ length: cap + 1 }, (_, index) => ({ uid: index + 1, start: 5, finish: 10 }))
  const stage = stageOf(scheduleOf(seeds), { dayWidthPx: 4 })

  // Spec: ST-8
  it('ST-8: one task more than S-89 that all overlap -- the cap is told and no stack holds two of them', () => {
    expect(stage.layout.stackSafetyCapReached, 'premise: the safety cap is reached').not.toBeNull()
    const byStack = new Map<number, number>()
    for (const one of stage.layout.placements) byStack.set(one.stack, (byStack.get(one.stack) ?? 0) + 1)
    for (const [stack, count] of byStack) expect(count, `stack ${stack}`).toBe(1)
    expect(Math.max(...stage.layout.placements.map((one) => one.stack)), 'no stack past S-89').toBeLessThan(cap)
  })
})

describe('T-012a FD-3 / IMPS-1909 -- both slopes draw a parallelogram, joined point 1 to point 4', () => {
  const SLOPE = 4
  const stage = stageOf(
    scheduleOf([{ uid: 1, start: 5, finish: 24, shape: 'rectangle', grsExtra: { startSlopeElapsedMinutes: SLOPE * 1440, finishSlopeElapsedMinutes: SLOPE * 1440 } }]),
  )
  const placed = stage.placed(1)
  const plan = stage.drawn(1).plan
  const points: readonly Point[] = plan !== null && plan.form === 'outline' ? plan.points : []
  const top = placed.y
  const bottom = placed.y + placed.planHeight
  const start = placed.x
  const end = placed.x + placed.width
  const slopePx = SLOPE * stage.layout.pxPerDay

  // Spec: FD-3
  it('FD-3: equal startSlope and finishSlope draw a parallelogram -- top and bottom of one length, the slanted sides parallel', () => {
    expect(points).toHaveLength(4)
    const ys = points.map((one) => one.y)
    expect(Math.min(...ys)).toBeCloseTo(top, 6)
    expect(Math.max(...ys)).toBeCloseTo(bottom, 6)
    const onTop = points.filter((one) => Math.abs(one.y - top) < 1e-6).map((one) => one.x)
    const onBottom = points.filter((one) => Math.abs(one.y - bottom) < 1e-6).map((one) => one.x)
    expect(Math.max(...onTop) - Math.min(...onTop)).toBeCloseTo(Math.max(...onBottom) - Math.min(...onBottom), 6)
    expect(Math.min(...onTop) - Math.min(...onBottom), 'the left side leans by startSlope').toBeCloseTo(slopePx, 6)
    expect(Math.max(...onTop) - Math.max(...onBottom), 'the right side leans by finishSlope, parallel to the left').toBeCloseTo(slopePx, 6)
  })

  // Spec: IMPS-1909
  it('IMPS-1909: the outline is the four points of the T-012a table, joined from point 1 to point 4 in order', () => {
    const expected = [
      { x: start, y: bottom },
      { x: end - slopePx, y: bottom },
      { x: end, y: top },
      { x: start + slopePx, y: top },
    ]
    const first = points.findIndex((one) => Math.abs(one.x - start) < 1e-6 && Math.abs(one.y - bottom) < 1e-6)
    expect(first, 'point 1 is on the outline').toBeGreaterThanOrEqual(0)
    const walked = points.map((_, index) => points[(first + index) % points.length] as Point)
    walked.forEach((one, index) => {
      expect(one.x, `point ${index + 1} x`).toBeCloseTo(expected[index]?.x ?? NaN, 6)
      expect(one.y, `point ${index + 1} y`).toBeCloseTo(expected[index]?.y ?? NaN, 6)
    })
  })
})
