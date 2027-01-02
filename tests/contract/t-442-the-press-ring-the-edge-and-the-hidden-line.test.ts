// File: t-442-the-press-ring-the-edge-and-the-hidden-line.test: FR-107 table T-442: the milestone press ring and where it keeps the actual, the stop at the last task group, and a hidden dependency line.

import { afterEach, describe, expect, it } from 'vitest'

import type { Point } from '../../src/entity/layout-engine/schedule-geometry/schedule-geometry'
import { boxOfBar, midY, pointAnswering, scanGrabAreas } from '../unit/cr-430-bench'
import {
  BAR_UID,
  DONE_UID,
  FRESH_ARROW_UID,
  FRESH_MILESTONE_UID,
  FRESH_UID,
  NO_MODIFIERS,
  WIDE_UID,
  april,
  benchDocument,
  dayPart,
  dragTo,
  drawnTask,
  frameOf,
  pointer,
  pressAndRelease,
  restoreAnimationFrames,
  stage,
  taskIn,
  xOfDay,
  type Stage,
} from '../unit/cr-430-stage'

afterEach(restoreAnimationFrames)

const MARK = { scheduleCanvasElements: { isProgressStatusMarkVisible: true } }

const at = (one: Stage, uid: number, grab: string): Point => {
  const frame = frameOf(one.loop)
  return pointAnswering(scanGrabAreas(frame.geometry, uid, frame.taskGroupLanes), grab)
}

const actualOf = (one: Stage, uid: number) => {
  const task = taskIn(one.loop, uid)
  return { start: dayPart(task.actualStart), finish: dayPart(task.actualFinish), actualStop: dayPart(task.actualStop) }
}

describe('T-442 the press ring of a milestone', () => {
  // Spec: IMPS-1669, IMPS-1667
  it('rings unstarted -> finished -> unstarted -> finished, giving back the remembered day, which the document never holds', () => {
    const one = stage(benchDocument(MARK))
    expect(actualOf(one, FRESH_MILESTONE_UID), 'premise: the milestone has not started').toEqual({ start: null, finish: null, actualStop: null })
    pressAndRelease(one, at(one, FRESH_MILESTONE_UID, 'GA-18'))
    const first = actualOf(one, FRESH_MILESTONE_UID)
    expect(first.finish, 'unstarted -> finished').not.toBeNull()
    expect(first.actualStop).toBeNull()

    dragTo(one, at(one, FRESH_MILESTONE_UID, 'GA-16'), xOfDay(one.loop, april(21)))
    const moved = actualOf(one, FRESH_MILESTONE_UID)
    expect(moved.finish, 'premise: the actual now stands on another day than a fresh press puts').toBe('2026-04-21')
    expect(moved.finish).not.toBe(first.finish)

    pressAndRelease(one, at(one, FRESH_MILESTONE_UID, 'GA-18'))
    expect(actualOf(one, FRESH_MILESTONE_UID), 'finished -> unstarted').toEqual({ start: null, finish: null, actualStop: null })
    expect(JSON.stringify(one.loop.document()), 'the remembered actual is not in the document').not.toContain('2026-04-21')

    pressAndRelease(one, at(one, FRESH_MILESTONE_UID, 'GA-18'))
    expect(actualOf(one, FRESH_MILESTONE_UID), 'unstarted -> finished gives the remembered actual back').toEqual(moved)
  })
})

const groupOf = (one: Stage, uid: number): string => taskIn(one.loop, uid).grs.taskGroupId
const orderOf = (one: Stage): readonly string[] =>
  [...(one.loop.document().scheduleData.taskGroups ?? [])]
    .sort((a, b) => (a.siblingIndex ?? 0) - (b.siblingIndex ?? 0))
    .map((group) => group.id)

describe('T-442 a selection moved past the last task group', () => {
  // Spec: IMPS-1650
  it('stops the whole selection where its lowest Task meets the last drawn task group', () => {
    const one = stage(benchDocument(MARK))
    const order = orderOf(one)
    const indexOf = (uid: number): number => order.indexOf(groupOf(one, uid))
    const lastIndex = order.length - 1
    expect(indexOf(FRESH_ARROW_UID), 'premise: the last task group holds Task 10').toBe(lastIndex)
    const lower = WIDE_UID
    const upper = DONE_UID
    expect(lastIndex - indexOf(lower), 'premise: one task group below the lower Task').toBe(1)
    const upperBefore = indexOf(upper)

    pressAndRelease(one, at(one, upper, 'GA-9'))
    const from = at(one, lower, 'GA-9')
    const rowPitch = midY(boxOfBar(drawnTask(one.loop, FRESH_ARROW_UID).plan, 'Task 10')) -
      midY(boxOfBar(drawnTask(one.loop, lower).plan, 'the lower Task'))
    expect(rowPitch, 'premise: the task groups are stacked downwards').toBeGreaterThan(0)
    const shift = { ...NO_MODIFIERS, isShiftPressed: true }
    one.send(pointer('down', from.x, from.y, shift))
    one.send(pointer('move', from.x, from.y + rowPitch * 3, shift))
    one.send(pointer('up', from.x, from.y + rowPitch * 3, shift))

    expect(indexOf(lower), 'the lower Task stops in the last task group').toBe(lastIndex)
    expect(indexOf(upper), 'the upper Task moves by the same one task group').toBe(upperBefore + 1)
  })
})

const linkPoint = (one: Stage): Point => {
  const line = frameOf(one.loop).geometry.dependencies.find((d) => d.predecessorUid === BAR_UID && d.successorUid === FRESH_UID)
  expect(line, 'premise: the bench draws the line from Task 1 to Task 3').toBeDefined()
  const points = line?.drawnPoints ?? []
  let best: Point | null = null
  let longest = 0
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1]!
    const b = points[i]!
    const length = Math.hypot(b.x - a.x, b.y - a.y)
    if (length > longest) {
      longest = length
      best = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
    }
  }
  expect(best, 'premise: the line has a segment').not.toBeNull()
  return best as Point
}

const linkCount = (one: Stage): number => (taskIn(one.loop, FRESH_UID).predecessorLinks ?? []).length
const DELETE = { kind: 'key', key: 'Delete', modifiers: { ...NO_MODIFIERS } } as const

describe('T-442 a hidden dependency line', () => {
  // Spec: IMPS-1662
  it('cannot be picked and deleted while the lines are hidden, where a shown line would be', () => {
    const shown = stage(benchDocument(MARK))
    const point = linkPoint(shown)
    expect(linkCount(shown), 'premise: Task 3 has its predecessor').toBe(1)
    pressAndRelease(shown, point)
    shown.send(DELETE as never)
    expect(linkCount(shown), 'premise: a shown line pressed and deleted goes').toBe(0)
    restoreAnimationFrames()

    const hidden = stage(benchDocument({ scheduleCanvasElements: { isProgressStatusMarkVisible: true, isDependencyLineVisible: false } }))
    pressAndRelease(hidden, point)
    hidden.send(DELETE as never)
    expect(linkCount(hidden)).toBe(1)
  })
})
