// File: t-271-the-mid-line-and-the-line-resume-icon.test: FR-109 table T-271, rows XS-7 and XS-12: the mid-line that splits the grabs of a line-only shape, and its resume icon.

import { describe, expect, it } from 'vitest'

import { answerAt, isoPlus, planOf, PLAN_START, sceneOf } from '../unit/cr-430-scene'
import { EPS, bandOf, bandOfRect, day, sceneOf as crossSection, taskOf } from '../unit/cr-430-cross-section-scene'

const MARK = { scheduleCanvasElements: { isProgressStatusMarkVisible: true } }
// Why: a finished actual keeps its arrow head, whose height widens the band of the actual line (XS-6).
const FINISHED = { stop: null, resume: null, resumeValid: false, actualFinish: isoPlus(PLAN_START, 8) }

describe('T-271 XS-7 the mid-line between the two line centers', () => {
  for (const shapeKind of ['arrow', 'endpointSpan'] as const) {
    // Spec: XS-7
    it(`${shapeKind}: just above the midpoint of the two line centers the plan start answers, just below the actual start`, () => {
      const scene = sceneOf(shapeKind, MARK, FINISHED)
      const plan = planOf(scene.started) as { from: { x: number; y: number } }
      const actual = scene.started.actual as unknown as { from: { x: number; y: number } }
      expect(actual.from.x, 'premise: plan and actual start on one day').toBeCloseTo(plan.from.x, 6)
      const mid = (plan.from.y + actual.from.y) / 2
      for (const x of [plan.from.x - 1, plan.from.x, plan.from.x + 1]) {
        expect(answerAt(scene, x, mid - 0.25).grab).toBe('GA-10')
        expect(answerAt(scene, x, mid + 0.25).grab).toBe('GA-12')
      }
    })
  }
})

describe('T-271 XS-12 the resume icon of a line-only shape', () => {
  const stopped = (shape: 'arrow' | 'dumbbell', over: Readonly<Record<string, unknown>>) =>
    crossSection({
      tasks: [taskOf({ name: 'ab', start: day(2), finish: day(28), actualStart: day(2), stop: day(6), percentComplete: 20, ...over })],
      taskShape: shape,
      settings: { 'scheduleCanvasElements.isProgressStatusMarkVisible': true },
    })

  for (const shape of ['arrow', 'dumbbell'] as const) {
    for (const [what, over, standsOn] of [
      ['dated', { resume: day(12), resumeValid: true }, 12],
      ['undecided', { resumeValid: false }, 7],
    ] as const) {
      // Spec: XS-12
      it(`${shape}, ${what}: the arm lies on the actual line, the bar drops from it at the left edge of the resume day, the box is the name size`, () => {
        const scene = stopped(shape, over)
        const drawn = scene.taskOf(1)
        const resume = drawn.resume
        expect(resume, 'premise: a resume icon is drawn').not.toBeNull()
        const arm = (resume?.arm ?? []) as readonly { x: number; y: number }[]
        const actualY = bandOf(drawn.actual as never).center
        const plan = bandOf(drawn.plan as never)
        const dayLeft = plan.left + (standsOn - 2) * scene.layout.pxPerDay
        const bar = arm.filter((pt) => Math.abs(pt.x - dayLeft) <= EPS)
        expect(bar.length, 'the bar stands at the left edge of the resume day').toBeGreaterThanOrEqual(2)
        expect(Math.min(...bar.map((pt) => pt.y))).toBeCloseTo(actualY, 6)
        expect(Math.max(...bar.map((pt) => pt.y))).toBeGreaterThan(actualY)
        const across = arm.filter((pt) => pt.x > dayLeft + EPS)
        expect(across.length, 'the arm runs right of the bar').toBeGreaterThan(0)
        for (const pt of across) expect(pt.y).toBeCloseTo(actualY, 6)
        const box = bandOfRect(resume?.box as never)
        const name = bandOfRect(drawn.label as never)
        if (what === 'dated') {
          expect(box.height).toBeCloseTo(name.height, 6)
          expect(box.right - box.left).toBeCloseTo(name.height, 6)
        }
        expect(box.left).toBeCloseTo(dayLeft, 6)
        expect(box.center).toBeCloseTo(actualY, 6)
      })
    }
  }
})
