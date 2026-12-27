// File: t-243-t-038-hidden-and-resume-occupancy.test: DFC-3703 spec-only cases: FR-003 tables T-038 / T-243 and FR-049 table T-632 -- what the occupancy keeps and leaves out.

import { describe, expect, it } from 'vitest'

import { grabSizesOf, itemAtPointer } from '../../src/entity/layout-engine/item-hit-area/item-hit-area'
import { day, scheduleOf, settingNumber, stageOf, type Stage, type TaskSeed } from './t-038-layout-stage'

const DRAW_RATIO = settingNumber('T-206', 'S-236')
const S_32 = settingNumber('T-201', 'S-32')
const S_651 = settingNumber('T-206', 'S-651')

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
    expect(placed.occupiedX1).toBeCloseTo(Math.max(planEnd, placed.labelX + placed.labelTextWidth + placed.labelFontSize * S_651), 6)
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
  const actualCases = [
    ['actual hidden', { [ACTUAL]: false }],
    ['both hidden', { [PLAN]: false, [ACTUAL]: false }],
  ] as const

  // Why: LP-7 stands a milestone's marker, and its name after it, off the drawn plan diamond; with the plan hidden the
  // smaller basis diamond sets them (CR-915), so the milestone's name alone moves left, and OC-1 counts it where drawn.
  // Spec: IMPS-1949, IMPS-866, OC-1, LP-7
  it('IMPS-1949 / IMPS-866: plan hidden -- the stacks, the occupied spans, the names and the band height are those drawn', () => {
    const hidden = footprintOf(stageOf(schedule, { [PLAN]: false }))
    const shown = footprintOf(drawnAll)
    const MILESTONE = 4
    const others = (one: ReturnType<typeof footprintOf>) => ({ ...one, placements: one.placements.filter((placed) => placed.uid !== MILESTONE) })
    expect(others(hidden)).toEqual(others(shown))
    const hiddenMilestone = hidden.placements.find((placed) => placed.uid === MILESTONE)
    const shownMilestone = shown.placements.find((placed) => placed.uid === MILESTONE)
    if (hiddenMilestone === undefined || shownMilestone === undefined) throw new Error('premise: the milestone is laid out')
    expect(hiddenMilestone.stack, 'the milestone keeps its stack').toBe(shownMilestone.stack)
    expect(hiddenMilestone.occupiedX0, 'IMPS-1949: the hidden plan diamond keeps its left end').toBeCloseTo(shownMilestone.occupiedX0, 6)
    expect(hiddenMilestone.labelX, 'LP-7: the hidden plan diamond is not weighed').toBeLessThan(shownMilestone.labelX)
    expect(hiddenMilestone.occupiedX1 - hiddenMilestone.labelX, 'OC-1: the name counts where drawn, with its room after it')
      .toBeCloseTo(shownMilestone.occupiedX1 - shownMilestone.labelX, 6)
  })

  // Why: the right end is the drawn extent of what S-228 hid, or the moved name plus its room, whichever is farther.
  // Spec: IMPS-1949, IMPS-866, OC-1, IMPS-1950
  it.each(actualCases)('IMPS-1949 / IMPS-866: %s -- the room the hidden actual and dummy took while drawn stays in the occupied span', (_name, over) => {
    const hidden = stageOf(schedule, over)
    for (const uid of [1, 2, 3, 4]) {
      const shown = drawnAll.placed(uid)
      const kept = hidden.placed(uid)
      const label = hidden.drawn(uid).label
      if (label === null) throw new Error(`premise: task ${uid} draws its name`)
      const actual = drawnAll.drawn(uid).actual
      const heldRight = Math.max(
        shown.x + shown.width,
        ...(actual !== null && actual.form === 'outline' ? actual.points.map((one) => one.x) : []),
        ...drawnAll.drawn(uid).dummies.map((one) => one.ink.x + one.ink.width),
      )
      expect(kept.occupiedX0, `task ${uid}: the left end is the one drawn`).toBeCloseTo(shown.occupiedX0, 6)
      expect(kept.occupiedX1, `task ${uid}: the right end`).toBeCloseTo(
        Math.max(heldRight, label.x + label.width + kept.labelFontSize * S_651), 6)
    }
    expect(drawnAll.drawn(3).dummies.length, 'premise: the unstarted task drew a dummy to keep').toBeGreaterThan(0)
    expect(hidden.drawn(1).label?.x, 'premise: the stopped task\'s name moved right with the plan reference')
      .toBeGreaterThan(drawnAll.drawn(1).label?.x ?? Number.POSITIVE_INFINITY)
  })

  // Spec: IMPS-1949, IMPS-866
  it.each(actualCases)('IMPS-1949 / IMPS-866: %s -- while the stacks stay, the band height is the one drawn', (_name, over) => {
    const hidden = stageOf(schedule, over)
    const stacksOf = (stage: Stage) => stage.layout.placements.map((one) => [one.taskUid, one.stack])
    expect(stacksOf(hidden), 'premise: the moved names regroup nothing here').toEqual(stacksOf(drawnAll))
    expect(footprintOf(hidden).bands).toEqual(footprintOf(drawnAll).bands)
  })

  const lateSeeds = (shape: 'rectangle' | 'chevron'): TaskSeed[] => [
    { uid: 5, start: 5, finish: 8, name: 'A', shape, extra: { actualStart: day(6), actualFinish: day(30) } },
    { uid: 6, start: 14, finish: 16, name: 'B', shape: 'rectangle' },
  ]

  // Spec: IMPS-1949, IMPS-1950, OC-5
  it.each(['rectangle', 'chevron'] as const)('IMPS-1949: %s -- an actual running far past the plan and the name keeps its room while S-228 hides it', (shape) => {
    const late = scheduleOf(lateSeeds(shape))
    const shown = stageOf(late)
    const actual = shown.drawn(5).actual
    if (actual === null || actual.form !== 'outline') throw new Error('premise: the late actual is an outline')
    const actualRight = Math.max(...actual.points.map((one) => one.x))
    const next = shown.placed(6)
    expect(actualRight, 'premise: the actual runs past the next plan start').toBeGreaterThan(next.x)
    expect(shown.placed(5).stack, 'premise: the late actual keeps the next task off its stack').not.toBe(next.stack)
    for (const over of [{ [ACTUAL]: false }, { [PLAN]: false, [ACTUAL]: false }]) {
      const hidden = stageOf(late, over)
      const kept = hidden.placed(5)
      const label = hidden.drawn(5).label
      if (label === null) throw new Error('premise: the name is drawn')
      expect(label.x + label.width + kept.labelFontSize * S_651, 'premise: the moved name ends before the hidden actual').toBeLessThan(actualRight)
      expect(kept.occupiedX1, 'the hidden actual keeps its right end').toBeGreaterThanOrEqual(actualRight - 1e-9)
      expect(kept.stack, 'the next task stays off the hidden actual').not.toBe(hidden.placed(6).stack)
    }
  })

  // Spec: OC-2, IMPS-1946, IMPS-1717
  it('OC-2 / IMPS-1946: an arrow counts its percent label at both S-228 places in every view, and never starts right of its plan', () => {
    const arrow = scheduleOf([{ uid: 7, start: 10, finish: 20, name: 'Arrow', shape: 'arrow', extra: { actualStart: day(14), percentComplete: 40 } }])
    const labelOn = { 'scheduleCanvasElements.isPercentCompleteLabelVisible': true }
    const held = stageOf(arrow, labelOn).drawn(7).assigneeLabel
    if (held === null) throw new Error('premise: the percent label is drawn with everything shown')
    for (const over of [{}, { [ACTUAL]: false }, { [PLAN]: false }, { [PLAN]: false, [ACTUAL]: false }]) {
      const stage = stageOf(arrow, { ...labelOn, ...over })
      const placed = stage.placed(7)
      const drawn = stage.drawn(7).assigneeLabel
      if (drawn === null) throw new Error('premise: the percent label is drawn')
      expect(placed.occupiedX0, `${JSON.stringify(over)}: where drawn`).toBeLessThanOrEqual(drawn.x + 1e-9)
      expect(placed.occupiedX0, `${JSON.stringify(over)}: where held`).toBeLessThanOrEqual(held.x + 1e-9)
      expect(placed.occupiedX0, `${JSON.stringify(over)}: the plan's left end`).toBeLessThanOrEqual(placed.x + 1e-9)
    }
    const moved = stageOf(arrow, { ...labelOn, [ACTUAL]: false }).drawn(7).assigneeLabel
    expect(moved?.x ?? Number.POSITIVE_INFINITY, 'premise: S-228 off moves the label left to the plan start').toBeLessThan(held.x)
    for (const plan of [true, false]) {
      const leftOf = (actualShown: boolean) => stageOf(arrow, { ...labelOn, [PLAN]: plan, [ACTUAL]: actualShown }).placed(7).occupiedX0
      expect(leftOf(true), `plan ${plan}: S-228 leaves the label's room where it was`).toBeCloseTo(leftOf(false), 6)
      expect(leftOf(true), `plan ${plan}: the room reaches the S-228 off place`).toBeLessThanOrEqual((moved?.x ?? 0) + 1e-9)
    }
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

describe('T-038 OC-1 (CR-909) -- the name label counts where it is drawn, and S-651 of its size after it', () => {
  const views = [
    ['all shown', {}],
    ['plan hidden', { [PLAN]: false }],
    ['actual hidden', { [ACTUAL]: false }],
    ['both hidden', { [PLAN]: false, [ACTUAL]: false }],
    ['marks hidden', { [MARKS]: false }],
    ['marks and actual hidden', { [MARKS]: false, [ACTUAL]: false }],
  ] as const

  // Spec: OC-1, IMPS-1950, IMPS-2099
  it.each(views)('OC-1: %s -- the laid name starts where it is drawn and its room is inside the occupied span', (_name, over) => {
    const stage = stageOf(schedule, over)
    for (const uid of [1, 2, 3, 4]) {
      const placed = stage.placed(uid)
      const label = stage.drawn(uid).label
      if (label === null) throw new Error(`premise: task ${uid} draws its name`)
      expect(placed.labelX, `task ${uid}: laid where drawn`).toBeCloseTo(label.x, 6)
      expect(placed.occupiedX1, `task ${uid}: the room after the name`)
        .toBeGreaterThanOrEqual(label.x + label.width + placed.labelFontSize * S_651 - 1e-9)
    }
  })

  // Why: SCN-159's two tasks, unstarted, at a zoom where the name moved by S-228 reaches the next plan.
  const review = scheduleOf([
    { uid: 1, start: 41, finish: 45, name: '基本設計レビュー' },
    { uid: 2, start: 58, finish: 61, name: '結合試験準備' },
  ])
  const narrow = { dayWidthPx: 8 }

  // Spec: OC-1, IMPS-2099, IMPS-2100, ST-9, FR-383
  it('OC-1 / IMPS-2100: S-228 off moves the name past the plan, so the next task takes a new stack and the band grows', () => {
    const shown = stageOf(review, narrow)
    const hidden = stageOf(review, { ...narrow, [ACTUAL]: false })
    expect([shown.placed(1).stack, shown.placed(2).stack], 'premise: with the actual shown, one stack holds both').toEqual([0, 0])
    expect(hidden.placed(1).stack).not.toBe(hidden.placed(2).stack)
    expect(hidden.layout.taskGroups[0]?.stackCount).toBe(2)
    expect(hidden.layout.taskGroups[0]?.height ?? 0).toBeGreaterThan(shown.layout.taskGroups[0]?.height ?? Number.POSITIVE_INFINITY)
    for (const stage of [shown, hidden]) {
      const name = stage.drawn(1).label
      const next = stage.placed(2)
      const nextName = stage.drawn(2).label
      if (name === null || nextName === null) throw new Error('premise: both names are drawn')
      const crossesSpan = (x0: number, x1: number) => name.x + name.width > x0 && name.x < x1
      const sharesStack = stage.placed(1).stack === next.stack
      expect(sharesStack && crossesSpan(next.x, next.x + next.width), 'the name crosses the next plan in its stack').toBe(false)
      expect(sharesStack && crossesSpan(nextName.x, nextName.x + nextName.width), 'the name crosses the next name in its stack').toBe(false)
    }
  })
})
