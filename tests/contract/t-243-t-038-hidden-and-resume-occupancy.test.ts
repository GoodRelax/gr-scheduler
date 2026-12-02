// DFC-3703 spec-only cases: FR-003 tables T-038 / T-243 and FR-049 table T-632 -- what the occupancy keeps and leaves out.

import { describe, expect, it } from 'vitest'

import { grabSizesOf, itemAtPointer } from '../../src/entity/layout-engine/item-hit-area/item-hit-area'
import { day, scheduleOf, settingNumber, stageOf, type Stage, type TaskSeed } from './t-038-layout-stage'

const DRAW_RATIO = settingNumber('T-206', 'S-236')
const S_32 = settingNumber('T-201', 'S-32')

const PLAN = 'scheduleCanvasElements.isPlanBarVisible'
const ACTUAL = 'scheduleCanvasElements.isActualBarVisible'
const MARKS = 'scheduleCanvasElements.isProgressStatusMarkVisible'

const STOPPED = { actualStart: day(5), stop: day(8), resume: day(15), resumeValid: true }
const seeds: readonly TaskSeed[] = [
  { uid: 1, start: 5, finish: 10, name: 'Basic design', shape: 'rectangle', extra: STOPPED },
  { uid: 2, start: 5, finish: 20, name: 'Integration test', shape: 'arrow', extra: { actualStart: day(3), stop: day(9), resume: day(24), resumeValid: true } },
  { uid: 3, start: 6, finish: 18, name: 'Not started', shape: 'chevron' },
  { uid: 4, start: 12, finish: 12, name: 'Review', milestone: true },
]
const schedule = scheduleOf(seeds)

const footprintOf = (stage: Stage) => ({
  placements: stage.layout.placements.map((one) => ({
    uid: one.taskUid,
    stack: one.stack,
    occupiedX0: one.occupiedX0,
    occupiedX1: one.occupiedX1,
    labelX: one.labelX,
  })),
  bands: stage.layout.taskGroups.map((one) => ({ y: one.y, height: one.height, stackCount: one.stackCount })),
})

describe('T-038 OC-4 -- the resume icon is not in the occupied span', () => {
  // Spec: OC-4
  it('OC-4: a resume icon standing past the plan end leaves the occupied span at the plan end', () => {
    const stage = stageOf(scheduleOf([seeds[0] as TaskSeed]))
    const resume = stage.drawn(1).resume
    if (resume === null) throw new Error('premise: the resume icon is drawn')
    const placed = stage.placed(1)
    const planEnd = placed.x + placed.width
    expect(resume.box.x, 'premise: the icon stands right of the plan end').toBeGreaterThan(planEnd)
    expect(placed.occupiedX1).toBeCloseTo(Math.max(planEnd, placed.labelX + placed.labelTextWidth), 6)
    expect(placed.occupiedX1).toBeLessThan(resume.box.x)
  })
})

describe('T-243 IMPS-1948 / IMPS-1951 -- one switch for both marks, and no room kept for the icon', () => {
  // Spec: IMPS-1948
  it('IMPS-1948: S-63 shows and hides the progress marker and the resume icon together', () => {
    const shown = stageOf(schedule)
    const hidden = stageOf(schedule, { [MARKS]: false })
    for (const uid of [1, 2]) {
      expect(shown.drawn(uid).marker, `task ${uid}: premise, the marker is drawn`).not.toBeNull()
      expect(shown.drawn(uid).resume, `task ${uid}: premise, the icon is drawn`).not.toBeNull()
      expect(hidden.drawn(uid).marker, `task ${uid}: the marker follows S-63`).toBeNull()
      expect(hidden.drawn(uid).resume, `task ${uid}: the icon follows the same S-63`).toBeNull()
    }
  })

  // Spec: IMPS-1951
  it('IMPS-1951: the name label starts S-32 after the marker, with no room left in the row for the resume icon', () => {
    const stage = stageOf(schedule)
    for (const uid of [1, 2]) {
      const drawn = stage.drawn(uid)
      if (drawn.marker === null || drawn.label === null || drawn.resume === null) throw new Error(`premise: task ${uid} draws all three`)
      expect(drawn.label.x, `task ${uid}`).toBeCloseTo(drawn.marker.center.x + drawn.marker.radius + S_32 * DRAW_RATIO, 6)
      const later = stageOf(scheduleOf(seeds.map((one) => (one.uid === uid ? { ...one, extra: { ...one.extra, resume: day(40) } } : one))))
      expect(later.drawn(uid).label?.x, `task ${uid}: moving the icon does not move the name`).toBeCloseTo(drawn.label.x, 6)
    }
  })
})

describe('T-243 IMPS-1949 / T-632 IMPS-866 -- hidden plan and actual keep their occupancy and band height', () => {
  const drawnAll = stageOf(schedule)
  const cases = [
    ['plan hidden', { [PLAN]: false }],
    ['actual hidden', { [ACTUAL]: false }],
    ['both hidden', { [PLAN]: false, [ACTUAL]: false }],
  ] as const

  // Spec: IMPS-1949, IMPS-866
  it.each(cases)('IMPS-1949 / IMPS-866: %s -- the stacks, the occupied spans and the band height are those drawn', (_name, over) => {
    expect(footprintOf(stageOf(schedule, over))).toEqual(footprintOf(drawnAll))
  })

  // Spec: IMPS-866
  it('IMPS-866: what S-227 / S-228 hide is not drawn', () => {
    const noPlan = stageOf(schedule, { [PLAN]: false })
    const noActual = stageOf(schedule, { [ACTUAL]: false })
    for (const uid of [1, 2, 3, 4]) {
      expect(noPlan.drawn(uid).plan, `task ${uid}: no plan`).toBeNull()
      expect(noActual.drawn(uid).actual, `task ${uid}: no actual`).toBeNull()
    }
    expect(drawnAll.drawn(3).dummies.length, 'premise: the unstarted task draws its actual dummy').toBeGreaterThan(0)
    expect(noActual.drawn(3).dummies, 'the actual dummy hides with the actual').toEqual([])
  })

  // Spec: IMPS-866
  it('IMPS-866: a press where the hidden plan or actual stood does not hit the task', () => {
    const bare = scheduleOf([{ uid: 9, start: 5, finish: 20, shape: 'rectangle', extra: { actualStart: day(5), actualFinish: day(12) } }])
    const quiet = { [MARKS]: false }
    const shown = stageOf(bare, quiet)
    const placed = shown.placed(9)
    const midY = placed.y + placed.planHeight / 2
    const onPlanOnly = placed.x + placed.width - 4
    const actual = shown.drawn(9).actual
    if (actual === null || actual.form !== 'outline') throw new Error('premise: the actual is an outline')
    const xs = actual.points.map((one) => one.x)
    // Why: the actual answers a press at its ends (GA-3 / GA-4 of T-266), so the press lands on its finish.
    const onActual = Math.max(...xs)
    const hit = (stage: Stage, x: number) => itemAtPointer(stage.geometry, x, midY, grabSizesOf())
    expect(hit(shown, onPlanOnly)?.item, 'premise: the drawn plan is hit').toMatchObject({ kind: 'task', taskUid: 9 })
    expect(hit(stageOf(bare, { ...quiet, [PLAN]: false }), onPlanOnly), 'the hidden plan is out of the hit test').toBeNull()
    const onlyActual = stageOf(bare, { ...quiet, [PLAN]: false })
    expect(hit(onlyActual, onActual), 'premise: the shown actual finish is hit').toMatchObject({ item: { kind: 'task', taskUid: 9 }, grab: 'GA-4' })
    expect(hit(stageOf(bare, { ...quiet, [PLAN]: false, [ACTUAL]: false }), onActual), 'the hidden actual is out of the hit test').toBeNull()
  })

  // Spec: IMPS-866
  it('IMPS-866: an arrow keeps the height of its lowered actual whether or not it has one', () => {
    const withActual = stageOf(scheduleOf([seeds[1] as TaskSeed]))
    const without = stageOf(scheduleOf([{ ...(seeds[1] as TaskSeed), extra: {} }]))
    expect(without.layout.taskGroups[0]?.height).toBeCloseTo(withActual.layout.taskGroups[0]?.height ?? -1, 6)
  })
})
