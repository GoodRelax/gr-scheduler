// File: t-444-grab-lanes.test: FR-109 table T-444: the grab rows -- which half of a line-only shape a grab may take, and what a milestone never offers.

import { describe, expect, it } from 'vitest'

import {
  actualOf,
  answerAt,
  boxOf,
  markerOf,
  planOf,
  probesOf,
  sceneOf,
  STARTED_UID,
  UNSTARTED_UID,
  type Scene,
} from '../unit/cr-430-scene'

const MARK = { scheduleCanvasElements: { isProgressStatusMarkVisible: true } }
const PLAN_GRABS = new Set(['GA-10', 'GA-11', 'GA-14'])
const ACTUAL_GRABS = new Set(['GA-12', 'GA-13', 'GA-21', 'GA-22'])
const STEP = 0.5

const midLineOf = (scene: Scene, uid: number): number => {
  const task = uid === STARTED_UID ? scene.started : scene.unstarted
  const plan = boxOf(planOf(task))
  const actualBar = actualOf(task)
  const actualY = actualBar !== null && actualBar !== undefined
    ? boxOf(actualBar).middleY
    : (task.dummies[0]?.at.y ?? Number.NaN)
  const planLine = (planOf(task) as { from: { y: number } }).from.y
  expect(Number.isFinite(actualY), 'premise: an actual or a dummy is drawn').toBe(true)
  expect(plan.top, 'premise: the plan line is above the actual line').toBeLessThan(actualY)
  return (planLine + actualY) / 2
}

interface Hit {
  readonly y: number
  readonly grab: string
}

const hitsOf = (scene: Scene, uid: number): readonly Hit[] => {
  const task = uid === STARTED_UID ? scene.started : scene.unstarted
  const plan = boxOf(planOf(task))
  const out: Hit[] = []
  for (let y = plan.top - 30; y <= plan.bottom + 30; y += STEP) {
    for (let x = plan.left - 20; x <= plan.right + 20; x += 2) {
      const answer = answerAt(scene, x, y)
      if (answer.taskUid === uid && answer.grab !== null) out.push({ y, grab: answer.grab })
    }
  }
  return out
}

describe('T-444 the plan and actual grabs of a line-only shape keep to their side of the mid-line', () => {
  for (const shapeKind of ['arrow', 'endpointSpan'] as const) {
    const scene = sceneOf(shapeKind, MARK)
    for (const uid of [STARTED_UID, UNSTARTED_UID]) {
      const mid = midLineOf(scene, uid)
      const hits = hitsOf(scene, uid).filter((hit) => Math.abs(hit.y - mid) > 0.01)

      // Spec: IMPS-1690
      it(`${shapeKind} task ${uid}: a plan grab answers only above the mid-line`, () => {
        const plan = hits.filter((hit) => PLAN_GRABS.has(hit.grab))
        expect(plan.length, 'premise: the plan answers somewhere').toBeGreaterThan(0)
        expect(plan.filter((hit) => hit.y > mid)).toEqual([])
      })

      // Spec: IMPS-1691
      it(`${shapeKind} task ${uid}: an actual or dummy grab answers only below the mid-line`, () => {
        const actual = hits.filter((hit) => ACTUAL_GRABS.has(hit.grab))
        expect(actual.length, 'premise: the actual answers somewhere').toBeGreaterThan(0)
        expect(actual.filter((hit) => hit.y < mid)).toEqual([])
      })
    }
  }
})

describe('T-444 the marker grab of a line-only shape', () => {
  for (const shapeKind of ['arrow', 'endpointSpan'] as const) {
    // Spec: IMPS-1707
    it(`${shapeKind}: every point of the drawn marker answers the marker (GA-18)`, () => {
      const scene = sceneOf(shapeKind, MARK)
      const marker = markerOf(scene.started)
      expect(marker, 'premise: a marker is drawn').not.toBeNull()
      const { center, radius } = marker as { center: { x: number; y: number }; radius: number }
      const misses: string[] = []
      for (let dy = -radius * 0.95; dy <= radius * 0.95; dy += radius / 8) {
        for (let dx = -radius * 0.95; dx <= radius * 0.95; dx += radius / 8) {
          if (dx * dx + dy * dy > (radius * 0.95) ** 2) continue
          const answer = answerAt(scene, center.x + dx, center.y + dy)
          if (answer.grab !== 'GA-18' || answer.taskUid !== STARTED_UID) misses.push(`${dx.toFixed(1)},${dy.toFixed(1)}:${answer.grab}`)
        }
      }
      expect(misses).toEqual([])
    })
  }
})

const SLOPE_HANDLES = new Set(['GA-7', 'GA-8'])

describe('T-444 a rectangle and a milestone do not split their grabs into lanes', () => {
  for (const shapeKind of ['rectangle', 'milestone'] as const) {
    // Spec: IMPS-1693
    it(`${shapeKind}: a grab answering above the center line answers at the mirrored point below it too`, () => {
      const scene = sceneOf(shapeKind, MARK)
      const plan = boxOf(planOf(scene.started))
      const center = plan.middleY
      const broken: string[] = []
      let compared = 0
      for (let x = plan.left - 15; x <= plan.middleX; x += 1) {
        for (let d = 0.25; d <= plan.height / 2 + 6; d += 0.5) {
          const up = answerAt(scene, x, center - d)
          const down = answerAt(scene, x, center + d)
          if (up.taskUid !== STARTED_UID && down.taskUid !== STARTED_UID) continue
          if (SLOPE_HANDLES.has(up.grab ?? '') || SLOPE_HANDLES.has(down.grab ?? '')) continue
          compared += 1
          if (up.grab !== down.grab || up.taskUid !== down.taskUid) broken.push(`${x},${d}: ${up.grab} / ${down.grab}`)
        }
      }
      expect(compared, 'premise: the probes reached the task').toBeGreaterThan(100)
      expect(broken).toEqual([])
    })
  }
})

describe('T-444 a milestone has no resume icon to grab', () => {
  // Spec: IMPS-1732
  it('no point of a stopped milestone scene answers the resume icon (GA-20)', () => {
    const scene = sceneOf('milestone', MARK)
    const grabs = new Set(probesOf(scene).map((at) => answerAt(scene, at.x, at.y).grab))
    expect(grabs.has('GA-18'), 'premise: the probes reach the marker').toBe(true)
    expect(grabs.has('GA-20')).toBe(false)
    const rectangle = sceneOf('rectangle', MARK)
    const rectangleGrabs = new Set(probesOf(rectangle).map((at) => answerAt(rectangle, at.x, at.y).grab))
    expect(rectangleGrabs.has('GA-20'), 'premise: the same stopped Task as a bar offers GA-20').toBe(true)
  })
})
