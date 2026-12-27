// File: t-394-the-half-a-dependency-end-falls-in.test: T-394: which half of a task the armed dependency line answers (IMPS-321 .. IMPS-328), read from the frame geometry.

import { afterEach, describe, expect, it } from 'vitest'

import {
  dependencyEndAtPointer,
  grabSizesOf,
  itemAtPointer,
} from '../../src/entity/layout-engine/item-hit-area/item-hit-area'
import { day, documentOf, drawnTaskOf, midX, midY, planBoxOf, restoreAnimationFrames, stage } from './t-394-stage'

afterEach(restoreAnimationFrames)

const LABELLED = 1
const PLAIN = 2
const NO_PLAN = 3

// Why: the long name does not fit its two-day bar, so its label stands outside and widens what the task occupies (T-038).
const scene = () =>
  stage(
    documentOf([
      { uid: LABELLED, part: { name: 'Integration test of every subsystem together', start: day(6), finish: day(8) } },
      { uid: PLAIN, part: { name: 'B', start: day(13), finish: day(17) } },
      { uid: NO_PLAN, part: { name: 'C', start: null, finish: null, actualStart: day(6), actualFinish: day(9) } },
    ]),
  )

describe('T-394 -- the armed dependency line splits a task at the middle of its own plan bar', () => {
  // Spec: IMPS-322, IMPS-326
  it('the published dependencyEndAtPointer answers the start half left of the bar middle and the finish half right of it', () => {
    const geometry = scene().geometry()
    const bar = planBoxOf(geometry, PLAIN)
    const y = midY(bar)
    expect(dependencyEndAtPointer(geometry, midX(bar) - 0.5, y, null)).toEqual({ taskUid: PLAIN, edge: 'start' })
    expect(dependencyEndAtPointer(geometry, midX(bar) + 0.5, y, null)).toEqual({ taskUid: PLAIN, edge: 'finish' })
    expect(dependencyEndAtPointer(geometry, bar.x + 1, y, null)?.edge).toBe('start')
    expect(dependencyEndAtPointer(geometry, bar.x + bar.width - 1, y, null)?.edge).toBe('finish')
  })

  // Spec: IMPS-325
  it('a pointer exactly on the middle of the plan bar answers the finish half', () => {
    const geometry = scene().geometry()
    const bar = planBoxOf(geometry, PLAIN)
    expect(dependencyEndAtPointer(geometry, midX(bar), midY(bar), null)).toEqual({ taskUid: PLAIN, edge: 'finish' })
  })

  // Spec: IMPS-323
  it('the halves are not split at the middle of the occupied width: a point right of the bar middle but left of the occupied middle is the finish half', () => {
    const geometry = scene().geometry()
    const bar = planBoxOf(geometry, LABELLED)
    const label = drawnTaskOf(geometry, LABELLED).label
    expect(label, 'premise: the long name has a label').not.toBeNull()
    expect(label!.x, 'premise: the label stands right of the bar').toBeGreaterThanOrEqual(bar.x + bar.width)
    const occupiedMiddle = (bar.x + label!.x + label!.width) / 2
    const probe = midX(bar) + 1
    expect(probe, 'premise: the probe is left of the occupied middle').toBeLessThan(occupiedMiddle)
    expect(dependencyEndAtPointer(geometry, probe, midY(bar), null)).toEqual({ taskUid: LABELLED, edge: 'finish' })
  })

  // Spec: IMPS-321
  it('just outside the bar end, where an unarmed press grabs the end, the armed line answers no end', () => {
    const geometry = scene().geometry()
    const bar = planBoxOf(geometry, PLAIN)
    const outside = { x: bar.x - 2, y: midY(bar) }
    const grabbed = itemAtPointer(geometry, outside.x, outside.y, grabSizesOf())
    expect(grabbed?.item, 'premise: the end grab margin reaches this point').toEqual({ kind: 'task', taskUid: PLAIN })
    expect(dependencyEndAtPointer(geometry, outside.x, outside.y, null)).toBeNull()
  })

  // Spec: IMPS-324
  it('a task without plan dates answers no end, wherever its figures are drawn', () => {
    const geometry = scene().geometry()
    const drawn = drawnTaskOf(geometry, NO_PLAN)
    expect(drawn.hasPlanDates, 'premise: the task has no plan dates').toBe(false)
    const probes = [drawn.plan, drawn.actual].flatMap((bar) => {
      if (bar === null) return []
      const points = bar.form === 'outline' ? bar.points : [bar.from, bar.to]
      const xs = points.map((p) => p.x)
      const ys = points.map((p) => p.y)
      const x0 = Math.min(...xs)
      const x1 = Math.max(...xs)
      const y = (Math.min(...ys) + Math.max(...ys)) / 2
      return [{ x: x0 + (x1 - x0) * 0.25, y }, { x: (x0 + x1) / 2, y }, { x: x0 + (x1 - x0) * 0.75, y }]
    })
    expect(probes.length, 'premise: the task draws something to press').toBeGreaterThan(0)
    for (const at of probes) {
      expect(dependencyEndAtPointer(geometry, at.x, at.y, null), JSON.stringify(at)).toBeNull()
      expect(dependencyEndAtPointer(geometry, at.x, at.y, NO_PLAN), JSON.stringify(at)).toBeNull()
    }
  })

  // Spec: IMPS-327, IMPS-328
  it('the SL-1 name (itemAtPointer) answers the same task on both halves, and only the separate name tells the halves apart', () => {
    const geometry = scene().geometry()
    const bar = planBoxOf(geometry, PLAIN)
    const left = { x: bar.x + bar.width * 0.25, y: midY(bar) }
    const right = { x: bar.x + bar.width * 0.75, y: midY(bar) }
    const onLeft = itemAtPointer(geometry, left.x, left.y, grabSizesOf())
    const onRight = itemAtPointer(geometry, right.x, right.y, grabSizesOf())
    expect(onLeft?.item).toEqual({ kind: 'task', taskUid: PLAIN })
    expect(onRight?.item).toEqual(onLeft?.item)
    expect(Object.keys(onLeft ?? {})).not.toContain('edge')
    expect(dependencyEndAtPointer).not.toBe(itemAtPointer)
    expect(dependencyEndAtPointer(geometry, left.x, left.y, null)?.edge).toBe('start')
    expect(dependencyEndAtPointer(geometry, right.x, right.y, null)?.edge).toBe('finish')
  })
})
