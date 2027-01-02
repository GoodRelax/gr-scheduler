// File: t-727-a-left-exit-route-is-the-mirrored-rule.test: Table T-727 (FR-009): a dependency that leaves its predecessor on the left takes the T-222 route with x mirrored.

import { afterEach, describe, expect, it } from 'vitest'

import { shell, taskGroupDocument, taskOf, type ShellBench } from './cr-541-stage'

const benches: ShellBench[] = []
afterEach(() => {
  for (const one of benches.splice(0)) one.restore()
})

// Spec: AT-46
// Why: MSPDI PredecessorLink/Type -- 0 FF, 1 FS, 2 SF, 3 SS; mirrored in x, FS becomes SF and FF becomes SS.
const FINISH_TO_FINISH = 0
const FINISH_TO_START = 1
const START_TO_FINISH = 2
const START_TO_START = 3

type Pt = { x: number; y: number }
const day = (date: string): string => `2026-${date}T00:00:00`

const benchOf = (predecessor: readonly [string, string], successor: readonly [string, string], type: number): ShellBench => {
  const built = shell(
    taskGroupDocument([{ id: 'g1', parentId: null }, { id: 'g2', parentId: null }], {}, {
      tasks: [
        taskOf(1, { start: day(predecessor[0]), finish: day(predecessor[1]), grs: { taskGroupId: 'g1' } }),
        taskOf(2, { start: day(successor[0]), finish: day(successor[1]), predecessorLinks: [{ predecessorUid: 1, type }], grs: { taskGroupId: 'g2' } }),
      ],
    }),
  )
  benches.push(built)
  return built
}

const planSpan = (built: ShellBench, uid: number): { left: number; right: number } => {
  const drawn = built.loop.current()?.geometry.tasks.find((one) => one.taskUid === uid) as { plan: { points: readonly Pt[] } } | undefined
  const xs = (drawn?.plan.points ?? []).map((one) => one.x)
  return { left: Math.min(...xs), right: Math.max(...xs) }
}
const routeOf = (built: ShellBench): { points: readonly Pt[]; head: readonly Pt[] } => {
  const found = (built.loop.current()?.geometry.dependencies ?? [])[0] as { points: readonly Pt[]; head: readonly Pt[] } | undefined
  if (found === undefined) throw new Error('no dependency line was drawn')
  return found
}
const near = (actual: readonly Pt[], wanted: readonly Pt[]): void => {
  expect(actual.length).toBe(wanted.length)
  actual.forEach((one, index) => {
    expect(one.x).toBeCloseTo(wanted[index]?.x ?? NaN, 2)
    expect(one.y).toBeCloseTo(wanted[index]?.y ?? NaN, 2)
  })
}

describe('T-727 -- the left exit', () => {
  // Spec: IMPS-1325
  it.each([
    [FINISH_TO_START, START_TO_FINISH],
    [FINISH_TO_FINISH, START_TO_START],
  ])('IMPS-1325: a left-exit line (type %i mirrored to %i) between mirrored tasks is the right-exit line with x mirrored', (rightType, leftType) => {
    const right = benchOf(['04-06', '04-10'], ['04-14', '04-18'], rightType)
    // Why: both pairs mirrored about 2026-04-20 00:00, so the left-exit line meets the edges the right-exit line meets, mirrored.
    const left = benchOf(['04-30', '05-04'], ['04-22', '04-26'], leftType)
    const axis = planSpan(right, 1).left + planSpan(left, 1).right
    expect(planSpan(right, 2).left + planSpan(left, 2).right, 'premise: one mirror axis for both tasks').toBeCloseTo(axis, 2)
    const mirrored = (points: readonly Pt[]): Pt[] => points.map((one) => ({ x: axis - one.x, y: one.y }))
    near(routeOf(left).points, mirrored(routeOf(right).points))
    // Why: the head is a filled triangle; the same three corners in another order draw the same figure.
    const corners = (points: readonly Pt[]): Pt[] => [...points].sort((a, b) => a.x - b.x || a.y - b.y)
    near(corners(routeOf(left).head), corners(mirrored(routeOf(right).head)))
  })
})
