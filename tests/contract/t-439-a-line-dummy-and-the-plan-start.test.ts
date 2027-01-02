// File: t-439-a-line-dummy-and-the-plan-start.test: FR-104 table T-439, row IMPS-1618: a line-only dummy never shares ground with the plan start (GA-10).

import { describe, expect, it } from 'vitest'

import { answerAt, boxOf, planOf, sceneOf, UNSTARTED_UID } from '../unit/cr-430-scene'

describe('T-439 IMPS-1618', () => {
  for (const shapeKind of ['arrow', 'endpointSpan'] as const) {
    // Spec: IMPS-1618
    it(`${shapeKind}: around the plan start of an unstarted task, GA-10 and the dummy grabs never answer on the same side`, () => {
      const scene = sceneOf(shapeKind, { scheduleCanvasElements: { isProgressStatusMarkVisible: true } })
      const plan = planOf(scene.unstarted) as { from: { x: number; y: number } }
      const dummy = scene.unstarted.dummies[0]
      expect(dummy, 'premise: the unstarted task draws a dummy').toBeDefined()
      const mid = (plan.from.y + (dummy?.at.y ?? Number.NaN)) / 2
      const box = boxOf(planOf(scene.unstarted))
      const seen = { plan: 0, dummy: 0 }
      for (let x = plan.from.x - 12; x <= plan.from.x + 12; x += 0.5) {
        for (let y = box.top - 12; y <= (dummy?.at.y ?? 0) + 12; y += 0.25) {
          if (Math.abs(y - mid) < 0.01) continue
          const answer = answerAt(scene, x, y)
          if (answer.taskUid !== UNSTARTED_UID) continue
          if (answer.grab === 'GA-10') {
            seen.plan += 1
            expect(y, `GA-10 at ${x},${y}`).toBeLessThan(mid)
          }
          if (answer.grab === 'GA-21' || answer.grab === 'GA-22') {
            seen.dummy += 1
            expect(y, `${answer.grab} at ${x},${y}`).toBeGreaterThan(mid)
          }
        }
      }
      expect(seen.plan, 'premise: GA-10 answers there').toBeGreaterThan(0)
      expect(seen.dummy, 'premise: the dummy answers there').toBeGreaterThan(0)
    })
  }
})
