// File: t-428-family-arrows-sit-with-the-dependency-lines-more.test: FR-135 table T-428: the family arrow, the "?" mark and the numbered candidate frames are drawn in the dependency-line tier (T-020 ZO-4).

import { afterEach, describe, expect, it } from 'vitest'

import { day, documentOf, groupIdOf, link, pointer, restoreAnimationFrames, stage, type Stage, type TaskSeed } from './t-394-stage'

afterEach(restoreAnimationFrames)

// Spec: IC-141
const PARENT_DISPLAY_ENTRY = 'IC-141'

// Why: Task 3 is stated a child of Task 1; Task 5 sits in a child task group and is only partly over either bar above, so its parent is undecided (IP-3).
const SEEDS: readonly TaskSeed[] = [
  { uid: 1, part: { name: 'First half', start: day(6), finish: day(12), actualStart: day(6), stop: day(8), resumeValid: true } },
  { uid: 2, part: { name: 'Second half', start: day(14), finish: day(20) } },
  { uid: 3, part: { name: 'Stated child', start: day(7), finish: day(9), parentTaskUid: 1 } },
  { uid: 4, part: { name: 'After', start: day(22), finish: day(24), predecessorLinks: [link(5, 1)] } },
  { uid: 5, part: { name: 'Across', start: day(10), finish: day(16) } },
]

const scene = (): Stage => {
  const one = stage(
    documentOf(SEEDS, {}, (draft) => {
      const groups = draft['scheduleData'].taskGroups
      groups[4].parentTaskGroupId = groupIdOf(2)
      groups[4].siblingIndex = 0
      groups[4].showMode = 'shown'
      groups[2].siblingIndex = 1
      groups[3].siblingIndex = 2
    }),
    PARENT_DISPLAY_ENTRY,
  )
  one.arm()
  return one
}

const hover = (one: Stage, uid: number): string => {
  const plan = one.geometry().tasks.find((t) => t.taskUid === uid)!.plan!
  const points = plan.form === 'outline' ? plan.points : [plan.from, plan.to]
  const xs = points.map((p) => p.x)
  one.send(pointer('move', { x: (Math.min(...xs) + Math.max(...xs)) / 2 + 3, y: points.reduce((s, p) => s + p.y, 0) / points.length }))
  return one.svg()
}

const positionsOf = (svg: string, figure: RegExp): readonly number[] =>
  [...svg.matchAll(/data-figure="([^"]*)"/g)].filter((hit) => figure.test(hit[1] ?? '')).map((hit) => hit.index ?? 0)

const BEHIND = /^task-\d+-(plan|actual|dummies)$/
const LINES = /^dep-\d+-\d+$/
const IN_FRONT = /^task-\d+-(marker|label)$/

const expectInTheLineTier = (svg: string, figure: RegExp, what: string): void => {
  const drawn = positionsOf(svg, figure)
  expect(drawn.length, `premise: ${what} is drawn`).toBeGreaterThan(0)
  expect(positionsOf(svg, LINES).length, 'premise: a dependency line is drawn').toBeGreaterThan(0)
  expect(Math.min(...drawn), `${what} after every bar`).toBeGreaterThan(Math.max(...positionsOf(svg, BEHIND)))
  expect(Math.max(...drawn), `${what} before every mark and label`).toBeLessThan(Math.min(...positionsOf(svg, IN_FRONT)))
}

describe('T-428 the parent-task pictures share the dependency-line tier', () => {
  // Spec: IMPS-1412
  it('the family arrow of a stated parent stands in front of the bars and behind the marks and labels, like a dependency line', () => {
    expectInTheLineTier(hover(scene(), 3), /^parent-task-\d+/, 'the family arrow')
  })

  // Spec: IMPS-1412
  it('the "?" of an undecided parent and the numbered candidate frames stand in the same tier', () => {
    const svg = hover(scene(), 5)
    expectInTheLineTier(svg, /^wbs-undecided-\d+/, 'the "?" mark')
    expectInTheLineTier(svg, /^wbs-candidate-\d+/, 'a candidate frame')
  })
})
