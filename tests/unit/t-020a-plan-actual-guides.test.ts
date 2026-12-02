// T-020a: the dotted guides drawn from an actual back to its plan once the two part on the time axis (FR-084).

import { afterEach, describe, expect, it } from 'vitest'

import type { BarGeometry, Path, Point } from '../../src/entity/layout-engine/schedule-geometry/schedule-geometry'
import { settingRow } from '../fixtures/setting-number'
import {
  actualBoxOf,
  day,
  documentOf,
  drawnTaskOf,
  elementsOf,
  planBoxOf,
  restoreAnimationFrames,
  stage,
  type Stage,
  type TaskSeed,
} from './t-394-stage'

afterEach(restoreAnimationFrames)

const AFTER = 1
const BEFORE = 2
const OVERLAP = 3
const ARROW = 4
const MOVED_MILESTONE = 5
const SAME_DAY_MILESTONE = 6

const SEEDS: readonly TaskSeed[] = [
  { uid: AFTER, part: { name: 'Basic design', start: day(6), finish: day(8), actualStart: day(13), actualFinish: day(15) } },
  { uid: BEFORE, part: { name: 'Detailed design', start: day(20), finish: day(22), actualStart: day(9), actualFinish: day(11) } },
  { uid: OVERLAP, part: { name: 'Coding', start: day(6), finish: day(10), actualStart: day(8), actualFinish: day(13) } },
  { uid: ARROW, part: { name: 'Unit test', start: day(6), finish: day(8), actualStart: day(14), actualFinish: day(16), grs: { style: { taskShape: 'arrow' } } } },
  { uid: MOVED_MILESTONE, part: { name: 'Review', start: day(9), finish: day(9), milestone: true, actualStart: day(14), actualFinish: day(14) } },
  { uid: SAME_DAY_MILESTONE, part: { name: 'Release', start: day(9), finish: day(9), milestone: true, actualStart: day(9), actualFinish: day(9) } },
]

// Why: an arrow is a task style of its own; the blank style of a task is kept and only its shape is named.
const scene = (elements: Record<string, unknown> = {}): Stage =>
  stage(
    documentOf(SEEDS, { scheduleCanvasElements: { isDependencyLineVisible: false, ...elements } }, (draft) => {
      const arrow = draft['scheduleData'].tasks[ARROW - 1]
      arrow.grs.style = { ...arrow.grs.style, taskShape: 'arrow' }
    }),
  )

const guidesOf = (built: Stage, uid: number): readonly Path[] => drawnTaskOf(built.geometry(), uid).guides

const isHorizontal = (path: Path): boolean => path.length === 2 && Math.abs(path[0]!.y - path[1]!.y) < 0.01

const spanOf = (path: Path): { from: number; to: number } => ({
  from: Math.min(...path.map((one) => one.x)),
  to: Math.max(...path.map((one) => one.x)),
})

const centerOf = (bar: BarGeometry | null): Point => {
  if (bar === null) throw new Error('the figure is not drawn')
  const points = bar.form === 'outline' ? bar.points : [bar.from, bar.to]
  const xs = points.map((one) => one.x)
  const ys = points.map((one) => one.y)
  return { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 }
}

describe('T-020a -- when the guides are drawn', () => {
  // Spec: GD-1
  it('a parted plan and actual draw guides, overlapping ones draw none, and hiding the plan or the actual draws none', () => {
    const shown = scene()
    expect(guidesOf(shown, AFTER).length).toBeGreaterThan(0)
    expect(guidesOf(shown, BEFORE).length).toBeGreaterThan(0)
    expect(guidesOf(shown, OVERLAP)).toEqual([])
    for (const hidden of [{ isPlanBarVisible: false }, { isActualBarVisible: false }]) {
      const built = scene(hidden)
      for (const uid of [AFTER, BEFORE, ARROW, MOVED_MILESTONE]) expect(guidesOf(built, uid), `${JSON.stringify(hidden)} task ${uid}`).toEqual([])
      expect(built.svg()).not.toContain('-guide"')
    }
  })
})

describe('T-020a -- the shape of the guides', () => {
  // Spec: GD-2, GD-5
  it('a bar draws two level lines from the top and bottom of the actual, from its near end to the near end of the plan', () => {
    const built = scene()
    const geometry = built.geometry()
    for (const [uid, side] of [
      [AFTER, 'after'],
      [BEFORE, 'before'],
    ] as const) {
      const plan = planBoxOf(geometry, uid)
      const actual = actualBoxOf(geometry, uid)
      const guides = guidesOf(built, uid)
      expect(guides, `task ${uid}`).toHaveLength(2)
      expect(guides.every(isHorizontal)).toBe(true)
      expect(guides.map((one) => one[0]!.y).sort((a, b) => a - b)).toEqual([actual.y, actual.y + actual.height].map((y) => expect.closeTo(y, 1)))
      const expected =
        side === 'after' ? { from: plan.x + plan.width, to: actual.x } : { from: actual.x + actual.width, to: plan.x }
      for (const one of guides) {
        expect(spanOf(one).from, `task ${uid} near end`).toBeCloseTo(expected.from, 1)
        expect(spanOf(one).to, `task ${uid} near end`).toBeCloseTo(expected.to, 1)
      }
    }
  })

  // Spec: GD-3
  // Temporary: GD-3 says the guide leaves the end of the actual line; here it is drawn 8.6 px below that line (DFC-3882). Until: DFC-3882 is fixed.
  it.fails('DFC-3882 an arrow draws one level line from the end of its actual line to the near end of the plan', () => {
    const built = scene()
    const drawn = drawnTaskOf(built.geometry(), ARROW)
    expect(drawn.actual?.form, 'premise: the arrow actual is a line').toBe('line')
    const actual = drawn.actual as Extract<BarGeometry, { form: 'line' }>
    const plan = drawn.plan as Extract<BarGeometry, { form: 'line' }>
    const guides = guidesOf(built, ARROW)
    expect(guides).toHaveLength(1)
    expect(isHorizontal(guides[0]!)).toBe(true)
    expect(guides[0]![0]!.y).toBeCloseTo(actual.from.y, 1)
    const planRight = Math.max(plan.from.x, plan.to.x, ...(plan.head ?? []).map((one) => one.x))
    expect(spanOf(guides[0]!).from).toBeCloseTo(planRight, 0)
    expect(spanOf(guides[0]!).to).toBeCloseTo(Math.min(actual.from.x, actual.to.x), 1)
  })

  // Spec: GD-4
  it('a milestone done on another day is joined to its plan by one line; done on its day it draws none', () => {
    const built = scene()
    const moved = drawnTaskOf(built.geometry(), MOVED_MILESTONE)
    const guides = moved.guides
    expect(guides).toHaveLength(1)
    const planCenter = centerOf(moved.milestoneFigure ?? moved.plan)
    const actualCenter = centerOf(moved.actual)
    expect(actualCenter.x, 'premise: the actual milestone stands right of the plan one').toBeGreaterThan(planCenter.x)
    const xs = guides[0]!.map((one) => one.x)
    expect(Math.min(...xs)).toBeLessThanOrEqual(planCenter.x + 10)
    expect(Math.max(...xs)).toBeGreaterThanOrEqual(actualCenter.x - 10)
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(planCenter.x - 0.01)
    expect(Math.max(...xs)).toBeLessThanOrEqual(actualCenter.x + 0.01)
    expect(guidesOf(built, SAME_DAY_MILESTONE)).toEqual([])
  })
})

describe('T-020a -- how the guides are painted', () => {
  // Spec: GD-7
  it('the guides are painted after the plan bar and before the actual bar of their task', () => {
    const elements = elementsOf(scene().svg())
    for (const uid of [AFTER, BEFORE, ARROW]) {
      const indexOf = (name: string): number[] => elements.filter((one) => one.attrs['data-figure'] === `task-${uid}-${name}`).map((one) => one.at)
      const guides = indexOf('guide')
      expect(guides.length, `premise: task ${uid} paints its guides`).toBeGreaterThan(0)
      expect(Math.min(...guides), `task ${uid}`).toBeGreaterThan(Math.max(...indexOf('plan')))
      expect(Math.max(...guides), `task ${uid}`).toBeLessThan(Math.min(...indexOf('actual')))
    }
  })

  // Spec: IMPS-434
  it('a guide is S-103 wide, dashed by S-104 and drawn in the color of its actual bar (S-105)', () => {
    const weight = Number(settingRow('S-103')['value']['num'])
    const pattern = (settingRow('S-104')['value']['pair'] as string[]).map(Number)
    const elements = elementsOf(scene().svg())
    for (const uid of [AFTER, BEFORE]) {
      const guides = elements.filter((one) => one.attrs['data-figure'] === `task-${uid}-guide`)
      const actual = elements.find((one) => one.attrs['data-figure'] === `task-${uid}-actual`)
      expect(guides.length, `premise: task ${uid} paints guides`).toBeGreaterThan(0)
      for (const guide of guides) {
        expect(Number(guide.attrs['stroke-width'])).toBe(weight)
        expect((guide.attrs['stroke-dasharray'] ?? '').split(/[\s,]+/).map(Number)).toEqual(pattern)
        expect([actual?.attrs['stroke'], actual?.attrs['fill']]).toContain(guide.attrs['stroke'])
      }
    }
  })
})
