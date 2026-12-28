// File: t-444-label-placement-rows.test: FR-109 table T-444: where the labels, tiers and resume icons of one Task stand, read from the drawn geometry.

import { describe, expect, it } from 'vitest'

import type { DrawnGeometry } from '../../src/entity/layout-engine/schedule-geometry/schedule-geometry'
import type { TaskPlacement } from '../../src/entity/layout-engine/schedule-layout/schedule-layout'
import { regionsFromScreen } from '../../src/entity/layout-engine/screen-regions/screen-regions'
import { bare, specTable } from './spec-table'
import {
  ACTUAL_H,
  EPS,
  GAP_ACTUAL,
  GAP_TIER_1,
  H,
  LABEL_GAP,
  LABEL_PAD_PX,
  MARKER_D,
  RATIO,
  S_233,
  S_25,
  S_260,
  S_302,
  S_305,
  SCREEN,
  SPAN_DOT,
  THIN_HEAD_HEIGHT,
  THIN_STROKE,
  bandOf,
  bandOfRect,
  day,
  sceneOf,
  stored,
  taskOf,
  tierOneFontOf,
  type Band,
  type Scene,
} from '../unit/cr-430-cross-section-scene'

// Spec: S-584
const EDGE_GAP = stored('S-584') * RATIO
const ASSIGNEE_GAP = S_302 * RATIO
// Spec: IMPS-2106, S-34
const HALO_REACH_OF_FONT = stored('S-34') / 2

const MARK = { 'scheduleCanvasElements.isProgressStatusMarkVisible': true }
const NO_MARK = { 'scheduleCanvasElements.isProgressStatusMarkVisible': false }
const NO_ACTUAL = { 'scheduleCanvasElements.isActualBarVisible': false }
const NO_PLAN = { 'scheduleCanvasElements.isPlanBarVisible': false }
const LABELS = {
  'scheduleCanvasElements.isAssigneeLabelVisible': true,
  'scheduleCanvasElements.isPercentCompleteLabelVisible': true,
}

const SHORT = 'ab'
const MEDIUM = 'a medium name'
const LONG = 'a name that is far too long to stand inside a narrow bar'
const LINE_SHAPES = ['arrow', 'dumbbell'] as const
type Shape = 'rectangle' | 'arrow' | 'dumbbell'

const one = (
  shape: Shape,
  over: Readonly<Record<string, unknown>>,
  settings: Readonly<Record<string, unknown>> = MARK,
  name: string = SHORT,
): Scene =>
  sceneOf({
    tasks: [taskOf({ name, start: day(2), finish: day(28), ...over })],
    taskShape: shape,
    assignedTaskUids: [1],
    settings: { ...MARK, ...settings },
  })

const placementOf = (scene: Scene, uid = 1): TaskPlacement => scene.placedOf(uid) as unknown as TaskPlacement

const must = <T>(value: T | null | undefined, what: string): T => {
  expect(value, `premise: ${what}`).not.toBeNull()
  expect(value, `premise: ${what}`).not.toBeUndefined()
  return value as T
}

const WIDE = { actualStart: day(2), actualFinish: day(26), percentComplete: 60 }
const NARROW = { actualStart: day(2), actualFinish: day(5), percentComplete: 20 }
const UNDECIDED = { actualStart: day(2), stop: day(6), resumeValid: false, percentComplete: 20 }
const DATED = { actualStart: day(2), stop: day(6), resume: day(12), resumeValid: true, percentComplete: 20 }

const planBand = (scene: Scene): Band => bandOf(must(scene.taskOf(1).plan, 'a plan is drawn'))
const actualBand = (scene: Scene): Band => bandOf(must(scene.taskOf(1).actual, 'an actual is drawn'))
const labelBand = (scene: Scene): Band => bandOfRect(must(scene.taskOf(1).label, 'a name is drawn'))
const markerLeft = (scene: Scene): number => {
  const marker = must(scene.taskOf(1).marker, 'a marker is drawn')
  return marker.center.x - marker.radius
}
const markerRight = (scene: Scene): number => {
  const marker = must(scene.taskOf(1).marker, 'a marker is drawn')
  return marker.center.x + marker.radius
}
const tierTopOf = (scene: Scene): number => {
  const placed = placementOf(scene, 1)
  const group = must(scene.layout.taskGroups.find((g) => g.taskGroupId === placed.taskGroupId), 'the task group')
  return must(group.stackTops[placed.stack], 'the stack top')
}
const groupOf = (scene: Scene) =>
  must(scene.layout.taskGroups.find((g) => g.taskGroupId === placementOf(scene, 1).taskGroupId), 'the task group')

const overlaps = (a0: number, a1: number, b0: number, b1: number): boolean => a0 < b1 - EPS && b0 < a1 - EPS

describe('T-444 the three tiers of a line-only shape (XS-4 .. XS-7)', () => {
  for (const shape of LINE_SHAPES) {
    // Spec: IMPS-1681, IMPS-1687
    it(`${shape}: stacks the label row, then the plan line, then the actual line`, () => {
      const scene = one(shape, WIDE, LABELS)
      const drawn = scene.taskOf(1)
      const label = labelBand(scene)
      const assignee = bandOfRect(must(drawn.assigneeLabel, 'an assignee label'))
      const marker = must(drawn.marker, 'a marker')
      const plan = planBand(scene)
      const actual = actualBand(scene)
      for (const bottom of [label.bottom, assignee.bottom, marker.center.y + marker.radius]) {
        expect(bottom).toBeLessThanOrEqual(plan.top + EPS)
      }
      expect(plan.bottom).toBeLessThanOrEqual(actual.top + EPS)
    })

    // Spec: IMPS-1704, IMPS-1687
    it(`${shape}: counts tier 1 by the font size f of XS-4`, () => {
      const scene = one(shape, WIDE)
      const f = tierOneFontOf(placementOf(scene, 1).planHeight, shape === 'dumbbell' ? 'endpointSpan' : shape)
      const label = labelBand(scene)
      expect(label.height).toBeCloseTo(f, 6)
      expect(label.top).toBeCloseTo(tierTopOf(scene), 6)
      expect(planBand(scene).top).toBeCloseTo(tierTopOf(scene) + f + GAP_TIER_1, 6)
    })

    // Spec: IMPS-1705
    it(`${shape}: does not count tier 1 by the S-233 ratio of the font size`, () => {
      const scene = one(shape, WIDE)
      const f = labelBand(scene).height
      expect(S_233, 'premise: S-233 is not 1, so the two counts differ').not.toBeCloseTo(1, 3)
      expect(planBand(scene).top - tierTopOf(scene)).not.toBeCloseTo(f * S_233 + GAP_TIER_1, 3)
    })

    // Spec: IMPS-1695
    it(`${shape}: measures tier 1 to tier 2 from the font box bottom to the plan line top edge`, () => {
      const scene = one(shape, WIDE)
      expect(planBand(scene).top - labelBand(scene).bottom).toBeCloseTo(GAP_TIER_1, 6)
    })

    // Spec: IMPS-1697
    it(`${shape}: makes the three tiers f + S-196 + line + S-10 + line + (end mark - line) / 2 tall`, () => {
      const scene = one(shape, WIDE)
      const f = labelBand(scene).height
      const endMark = shape === 'dumbbell' ? SPAN_DOT : THIN_HEAD_HEIGHT
      const expected = f + GAP_TIER_1 + THIN_STROKE + GAP_ACTUAL + THIN_STROKE + (endMark - THIN_STROKE) / 2
      const actual = must(scene.taskOf(1).actual, 'an actual line')
      if (actual.form !== 'line') throw new Error('premise: a line-only actual is a line')
      const marks = shape === 'dumbbell'
        ? (actual.dots ?? []).map((dot) => dot.at.y + dot.radius)
        : (actual.head ?? []).map((pt) => pt.y)
      expect(marks.length, 'premise: the actual carries its end mark').toBeGreaterThan(0)
      expect(Math.max(...marks) - tierTopOf(scene)).toBeCloseTo(expected, 6)
    })

    // Spec: IMPS-1700
    it(`${shape}: keeps the third tier whether the actual is hidden or absent`, () => {
      const shown = one(shape, WIDE)
      const hidden = one(shape, WIDE, NO_ACTUAL)
      const none = one(shape, {})
      expect(hidden.taskOf(1).actual, 'premise: the hidden actual is not drawn').toBeNull()
      expect(none.taskOf(1).actual, 'premise: no actual').toBeNull()
      for (const scene of [hidden, none]) {
        expect(planBand(scene).top - tierTopOf(scene)).toBeCloseTo(planBand(shown).top - tierTopOf(shown), 6)
        expect(groupOf(scene).height).toBeCloseTo(groupOf(shown).height, 6)
      }
    })
  }

  // Spec: IMPS-1699
  it('arrow: holds the tiers where they are when a short arrow caps its head width', () => {
    const long = one('arrow', WIDE)
    const short = one('arrow', { actualStart: day(2), actualFinish: day(2), percentComplete: 50 }, { dayWidthPx: 4 })
    const head = must(short.taskOf(1).actual, 'a short actual')
    if (head.form !== 'line' || head.head === null) throw new Error('premise: the short actual is an arrow with a head')
    const headLength = Math.max(...(head.head ?? []).map((pt) => pt.x)) - Math.min(...(head.head ?? []).map((pt) => pt.x))
    expect(headLength, 'premise: the head is capped below S-305').toBeLessThan(S_305 * RATIO - EPS)
    expect(planBand(short).top - tierTopOf(short)).toBeCloseTo(planBand(long).top - tierTopOf(long), 6)
    expect(actualBand(short).top - tierTopOf(short)).toBeCloseTo(actualBand(long).top - tierTopOf(long), 6)
  })

  // Spec: IMPS-1698
  it('dumbbell: plan and actual starting the same day keep their tiers and their dots may overlap across S-10', () => {
    const scene = one('dumbbell', { actualStart: day(2), actualFinish: day(20), percentComplete: 50 })
    const plan = must(scene.taskOf(1).plan, 'a plan line')
    const actual = must(scene.taskOf(1).actual, 'an actual line')
    if (plan.form !== 'line' || actual.form !== 'line') throw new Error('premise: both are lines')
    const planStart = must((plan.dots ?? []).find((dot) => Math.abs(dot.at.x - bandOf(plan).left) <= EPS), 'a dot at the plan start')
    const actualStart = must((actual.dots ?? []).find((dot) => Math.abs(dot.at.x - bandOf(actual).left) <= EPS), 'a dot at the actual start')
    expect(planStart.at.x).toBeCloseTo(actualStart.at.x, 6)
    expect(planStart.radius * 2).toBeCloseTo(SPAN_DOT, 6)
    expect(actualStart.at.y - planStart.at.y).toBeCloseTo(THIN_STROKE + GAP_ACTUAL, 6)
    expect(actualStart.at.y - actualStart.radius).toBeLessThan(planStart.at.y + planStart.radius)
  })
})

describe('T-444 the tiers of table T-271', () => {
  // Spec: IMPS-1684
  it('rectangle: plan h, actual h x S-5 and marker S-22 share one center (XS-1 .. XS-3)', () => {
    const scene = one('rectangle', WIDE)
    const plan = planBand(scene)
    const actual = actualBand(scene)
    const marker = must(scene.taskOf(1).marker, 'a marker')
    expect(plan.height).toBeCloseTo(H, 6)
    expect(actual.height).toBeCloseTo(ACTUAL_H, 6)
    expect(actual.center).toBeCloseTo(plan.center, 6)
    expect(marker.radius * 2).toBeCloseTo(MARKER_D, 6)
    expect(marker.center.y).toBeCloseTo(plan.center, 6)
    expect(labelBand(scene).center).toBeCloseTo(plan.center, 6)
  })

  // Spec: IMPS-1684
  it('arrow: tier 1 at the band top, the plan line S-196 below it and the actual line S-10 below that (XS-4 .. XS-6)', () => {
    const scene = one('arrow', WIDE)
    const plan = planBand(scene)
    const actual = actualBand(scene)
    expect(labelBand(scene).top).toBeCloseTo(tierTopOf(scene), 6)
    expect(plan.height).toBeCloseTo(THIN_STROKE, 6)
    expect(plan.top).toBeCloseTo(labelBand(scene).bottom + GAP_TIER_1, 6)
    expect(actual.height).toBeCloseTo(THIN_STROKE, 6)
    expect(actual.top).toBeCloseTo(plan.bottom + GAP_ACTUAL, 6)
  })

  // Spec: IMPS-1684
  it('milestone: the plan diamond h wide and tall and the actual diamond h x S-5 on its center (XS-8, XS-9)', () => {
    const scene = sceneOf({
      tasks: [taskOf({ name: SHORT, start: day(6), finish: day(6), milestone: true, actualStart: day(6), actualFinish: day(6), percentComplete: 100 })],
      settings: MARK,
    })
    const plan = bandOf(must(scene.taskOf(1).plan, 'a plan diamond'))
    const actual = actualBand(scene)
    expect(plan.height).toBeCloseTo(H, 6)
    expect(plan.right - plan.left).toBeCloseTo(H, 6)
    expect(actual.height).toBeCloseTo(ACTUAL_H, 6)
    expect(actual.right - actual.left).toBeCloseTo(ACTUAL_H, 6)
    expect(actual.center).toBeCloseTo(plan.center, 6)
  })

  // Spec: IMPS-1706
  it('arrow in the top task group: the f box of tier 1 stays inside the lanes and the ruler is drawn over it', () => {
    const scene = one('arrow', WIDE)
    const regions = regionsFromScreen(SCREEN, scene.settings, 0) as unknown as {
      readonly taskGroupLanes: { readonly y: number }
      readonly timeRuler: { readonly y: number; readonly height: number }
    }
    expect(groupOf(scene).taskGroupId, 'premise: the task stands in the top task group').toBe(scene.layout.taskGroups[0]?.taskGroupId)
    expect(labelBand(scene).top).toBeGreaterThanOrEqual(regions.taskGroupLanes.y - EPS)
    expect(regions.timeRuler.y + regions.timeRuler.height).toBeLessThanOrEqual(regions.taskGroupLanes.y + EPS)
    const svg = scene.svg()
    const label = svg.indexOf('data-figure="task-1-label"')
    const ruler = svg.indexOf('data-figure="ruler-ground"')
    expect(label, 'premise: the name is drawn').toBeGreaterThan(-1)
    expect(ruler, 'the ruler is drawn after the name, so it covers the overflow').toBeGreaterThan(label)
  })
})

describe('T-444 the resume icon of a line-only shape', () => {
  // Spec: IMPS-1702
  it('arrow: the stem runs from the actual line down into the VG-2 gap below the three tiers', () => {
    const scene = one('arrow', DATED)
    const resume = must(scene.taskOf(1).resume, 'a resume icon')
    const stem = resume.arm as readonly { x: number; y: number }[]
    const stemX = must(stem[0], 'the stem').x
    const stemYs = stem.filter((pt) => Math.abs(pt.x - stemX) <= EPS).map((pt) => pt.y)
    const actualY = actualBand(scene).center
    const tiersBottom = Math.max(actualBand(scene).bottom, planBand(scene).bottom + THIN_HEAD_HEIGHT / 2)
    const group = groupOf(scene)
    expect(Math.min(...stemYs)).toBeCloseTo(actualY, 6)
    expect(Math.max(...stemYs)).toBeGreaterThan(tiersBottom)
    expect(Math.max(...stemYs)).toBeLessThanOrEqual(group.y + group.height + EPS)
  })

  // Spec: IMPS-1703
  it('arrow: the stem is not counted as a drawn edge, so the task group keeps its height', () => {
    const running = one('arrow', { actualStart: day(2), actualFinish: day(6), percentComplete: 20 })
    for (const stopped of [one('arrow', DATED), one('arrow', UNDECIDED)]) {
      expect(stopped.taskOf(1).resume, 'premise: a resume icon is drawn').not.toBeNull()
      expect(groupOf(stopped).height).toBeCloseTo(groupOf(running).height, 6)
    }
  })

  // Spec: IMPS-1689
  it('rectangle and arrow: an undecided resume icon is drawn S-25 the size of a dated one; its GA-20 grab box keeps the full size', () => {
    const extentOf = (resume: { readonly arm?: readonly { x: number; y: number }[]; readonly head?: readonly { x: number; y: number }[] }) => {
      const arm = resume.arm ?? []
      const head = resume.head ?? []
      const barX = must(arm[0], 'the bar').x
      const bar = arm.filter((pt) => Math.abs(pt.x - barX) <= EPS).map((pt) => pt.y)
      const heads = head.map((pt) => pt.y)
      return {
        width: Math.max(...[...arm, ...head].map((pt) => pt.x)) - barX,
        bar: Math.max(...bar) - Math.min(...bar),
        head: Math.max(...heads) - Math.min(...heads),
      }
    }
    for (const shape of ['rectangle', 'arrow'] as const) {
      const dated = must(one(shape, DATED).taskOf(1).resume, 'a dated resume icon')
      const undecided = must(one(shape, UNDECIDED).taskOf(1).resume, 'an undecided resume icon')
      expect(undecided.isUndecided, 'premise: the icon is undecided').toBe(true)
      const big = extentOf(dated)
      const small = extentOf(undecided)
      expect(small.width).toBeCloseTo(big.width * S_25, 3)
      expect(small.bar).toBeCloseTo(big.bar * S_25, 3)
      expect(small.head).toBeCloseTo(big.head * S_25, 3)
      expect(undecided.box?.width).toBeCloseTo(dated.box?.width ?? Number.NaN, 6)
    }
  })
})

describe('T-444 hiding the plan and the actual', () => {
  // Spec: IMPS-1709
  it('draws no shape while both the plan and the actual are hidden', () => {
    const tasks = [
      one('rectangle', NARROW, { ...NO_ACTUAL, ...NO_PLAN }),
      one('arrow', NARROW, { ...NO_ACTUAL, ...NO_PLAN }),
      one('rectangle', {}, { ...NO_ACTUAL, ...NO_PLAN }),
      sceneOf({ tasks: [taskOf({ name: SHORT, start: day(6), finish: day(6), milestone: true })], settings: { ...NO_ACTUAL, ...NO_PLAN } }),
    ]
    for (const scene of tasks) {
      const drawn = scene.taskOf(1)
      expect(drawn.plan).toBeNull()
      expect(drawn.actual).toBeNull()
      expect(drawn.dummies).toEqual([])
      expect(scene.svg()).not.toMatch(/data-figure="task-1-(plan|actual|dumm)/)
    }
  })

  // Spec: IMPS-1710
  it('puts the labels at the plan (RF-3) while both the plan and the actual are hidden', () => {
    const atActual = one('rectangle', NARROW, MARK, LONG)
    const atPlan = one('rectangle', NARROW, NO_ACTUAL, LONG)
    const bothHidden = one('rectangle', NARROW, { ...NO_ACTUAL, ...NO_PLAN }, LONG)
    expect(markerLeft(atPlan), 'premise: the plan and the actual give different places').not.toBeCloseTo(markerLeft(atActual), 3)
    expect(markerLeft(bothHidden)).toBeCloseTo(markerLeft(atPlan), 6)
    expect(labelBand(bothHidden).left).toBeCloseTo(labelBand(atPlan).left, 6)
    expect(labelBand(bothHidden).top).toBeCloseTo(labelBand(atPlan).top, 6)
  })
})

interface Frame {
  readonly basisWidth: number
  readonly need: number
  readonly fits: boolean
}

const DAY_WIDTHS = Array.from({ length: 129 }, (_, at) => 8 + at * 0.25)

const fitFrames = (
  build: (dayWidthPx: number) => Scene,
  basisOf: (scene: Scene) => { readonly left: number; readonly width: number },
  marked: boolean,
): readonly Frame[] =>
  DAY_WIDTHS.map((dayWidthPx) => {
    const scene = build(dayWidthPx)
    const basis = basisOf(scene)
    const nameWidth = placementOf(scene, 1).labelTextWidth
    const need = (marked ? EDGE_GAP + MARKER_D + LABEL_GAP : LABEL_PAD_PX) + nameWidth + S_260
    const fits = marked
      ? Math.abs(markerLeft(scene) - (basis.left + EDGE_GAP)) <= EPS
      : Math.abs(labelBand(scene).left - (basis.left + LABEL_PAD_PX)) <= EPS
    return { basisWidth: basis.width, need, fits }
  })

const expectFitRule = (frames: readonly Frame[]): void => {
  const clear = frames.filter((frame) => Math.abs(frame.basisWidth - frame.need) > 0.5)
  expect(clear.some((frame) => frame.fits), 'premise: some frames fit').toBe(true)
  expect(clear.some((frame) => !frame.fits), 'premise: some frames do not fit').toBe(true)
  for (const frame of clear) {
    expect(frame.fits, `basis ${frame.basisWidth.toFixed(2)} px against ${frame.need.toFixed(2)} px`).toBe(
      frame.need <= frame.basisWidth,
    )
  }
}

const actualBasis = (scene: Scene) => {
  const band = actualBand(scene)
  return { left: band.left, width: band.right - band.left }
}

const DAY = 1440

describe('T-444 when the labels fit inside the basis', () => {
  // Spec: IMPS-1711, IMPS-1712
  it('fits exactly when S-584 + marker + S-32 + name + S-260 is no wider than the basis, nothing held on the start side', () => {
    expectFitRule(fitFrames((w) => one('rectangle', NARROW, { dayWidthPx: w }, MEDIUM), actualBasis, true))
  })

  // Spec: IMPS-1711, IMPS-1712
  it('without a marker, fits exactly when S-31 + name + S-260 is no wider than the basis', () => {
    expectFitRule(fitFrames((w) => one('rectangle', NARROW, { ...NO_MARK, dayWidthPx: w }, MEDIUM), actualBasis, false))
  })

  // Spec: IMPS-1736, IMPS-1737
  it('a stopped task judges the fit on the actual width as it is, without the resume icon', () => {
    for (const stop of [UNDECIDED, DATED]) {
      const frames = fitFrames((w) => one('rectangle', stop, { dayWidthPx: w }, MEDIUM), actualBasis, true)
      expectFitRule(frames)
    }
  })

  // Spec: IMPS-1722
  it('with the plan as basis, counts the fit on the width less the slopes', () => {
    const sloped = { grs: { startSlopeElapsedMinutes: 2 * DAY, finishSlopeElapsedMinutes: DAY } }
    const build = (w: number): Scene =>
      sceneOf({
        tasks: [taskOf({ name: MEDIUM, start: day(2), finish: day(9), ...sloped })],
        taskShape: 'rectangle',
        settings: { ...MARK, ...NO_ACTUAL, dayWidthPx: w },
      })
    expectFitRule(
      fitFrames(build, (scene) => {
        const band = planBand(scene)
        const placed = placementOf(scene, 1)
        return { left: band.left, width: band.right - band.left - placed.startSlopePx - placed.finishSlopePx }
      }, true),
    )
  })
})

describe('T-444 the name and the slopes', () => {
  const sloped = (startSlope: number, settings: Readonly<Record<string, unknown>>, name: string = SHORT, dayWidthPx = 30): Scene =>
    sceneOf({
      tasks: [taskOf({ name, start: day(2), finish: day(20), grs: { startSlopeElapsedMinutes: startSlope * DAY, finishSlopeElapsedMinutes: 2 * DAY } })],
      taskShape: 'rectangle',
      settings: { ...NO_ACTUAL, ...settings, dayWidthPx },
    })

  // Spec: IMPS-1680
  it('never lays the name over a slope, inside or outside, with or without a marker', () => {
    for (const settings of [MARK, NO_MARK]) {
      for (const [name, width] of [[SHORT, 30], [LONG, 30], [LONG, 6], [MEDIUM, 10]] as const) {
        const scene = sloped(3, settings, name, width)
        const plan = planBand(scene)
        const placed = placementOf(scene, 1)
        const label = labelBand(scene)
        expect(overlaps(label.left, label.right, plan.left, plan.left + placed.startSlopePx)).toBe(false)
        expect(overlaps(label.left, label.right, plan.right - placed.finishSlopePx, plan.right)).toBe(false)
      }
    }
  })

  // Spec: IMPS-1723
  it('without a marker, writes the name from where startSlope ends', () => {
    const scene = sloped(3, NO_MARK)
    expect(placementOf(scene, 1).startSlopePx, 'premise: the slope is wider than S-31').toBeGreaterThan(LABEL_PAD_PX)
    expect(labelBand(scene).left).toBeCloseTo(planBand(scene).left + placementOf(scene, 1).startSlopePx, 6)
  })

  // Spec: IMPS-1724
  it('with a marker, writes the name from the farther of the startSlope end and the marker right + S-32', () => {
    const wideSlope = sloped(3, MARK)
    const thinSlope = sloped(1, MARK, SHORT, 8)
    for (const scene of [wideSlope, thinSlope]) {
      const slopeEnd = planBand(scene).left + placementOf(scene, 1).startSlopePx
      expect(labelBand(scene).left).toBeCloseTo(Math.max(slopeEnd, markerRight(scene) + LABEL_GAP), 6)
    }
    expect(planBand(wideSlope).left + placementOf(wideSlope, 1).startSlopePx, 'premise: the slope wins here').toBeGreaterThan(markerRight(wideSlope) + LABEL_GAP)
    expect(planBand(thinSlope).left + placementOf(thinSlope, 1).startSlopePx, 'premise: the marker wins here').toBeLessThan(markerRight(thinSlope) + LABEL_GAP)
  })
})

describe('T-444 the assignee and percent label', () => {
  const milestone = (plan: number, actual: number, settings: Readonly<Record<string, unknown>> = {}): Scene =>
    sceneOf({
      tasks: [
        taskOf({ name: SHORT, start: day(plan), finish: day(plan), milestone: true, actualStart: day(actual), actualFinish: day(actual), percentComplete: 100, predecessorLinks: [{ predecessorUid: 2, type: 1 }] }),
        taskOf({ uid: 2, name: SHORT, start: day(2), finish: day(9) }),
      ],
      assignedTaskUids: [1],
      settings: { ...MARK, ...LABELS, ...settings },
    })
  const assigneeOf = (scene: Scene): Band => bandOfRect(must(scene.taskOf(1).assigneeLabel, 'an assignee label'))
  const gapOf = (scene: Scene): number => ASSIGNEE_GAP + placementOf(scene, 1).labelFontSize * HALO_REACH_OF_FONT
  const lastBendOf = (scene: Scene): { readonly x: number; readonly y: number } => {
    const line = must((scene.geometry as DrawnGeometry).dependencies.find((one) => one.successorUid === 1), 'a dependency line into the milestone')
    expect(line.points.length, 'premise: the line bends before the diamond').toBeGreaterThanOrEqual(3)
    return must(line.points[line.points.length - 2], 'the last bend')
  }

  // Spec: IMPS-1716, SCN-94, IMPS-2106
  it('milestone: a plan earlier than its actual hangs the label S-302 left of the left end of the plan diamond', () => {
    const scene = milestone(6, 8)
    expect(planBand(scene).right, 'premise: the plan diamond stands left of the actual one').toBeLessThan(actualBand(scene).left)
    expect(assigneeOf(scene).right).toBeCloseTo(planBand(scene).left - gapOf(scene), 6)
  })

  // Spec: IMPS-1716
  it('milestone: an actual earlier than its plan hangs the label S-302 left of the left end of the basis diamond', () => {
    const scene = milestone(8, 6)
    expect(actualBand(scene).right, 'premise: the actual diamond stands left of the plan one').toBeLessThan(planBand(scene).left)
    expect(assigneeOf(scene).right).toBeCloseTo(actualBand(scene).left - gapOf(scene), 6)
  })

  // Spec: IMPS-1716
  it('milestone: plan and actual on the same day hang the label from the left end that stands further left', () => {
    const scene = milestone(6, 6)
    const plan = planBand(scene)
    const actual = actualBand(scene)
    expect(Math.abs(plan.left - actual.left), 'premise: the two diamonds differ in size').toBeGreaterThan(1)
    expect(assigneeOf(scene).right).toBeCloseTo(Math.min(plan.left, actual.left) - gapOf(scene), 6)
  })

  // Spec: IMPS-1716, S-227
  it('milestone: with the plan hidden, a plan earlier than its actual is not weighed and the label hangs from the basis diamond', () => {
    const scene = milestone(6, 8, NO_PLAN)
    expect(scene.taskOf(1).plan, 'premise: the plan is not drawn').toBeNull()
    expect(assigneeOf(scene).right).toBeCloseTo(actualBand(scene).left - gapOf(scene), 6)
  })

  // Spec: IMPS-1716, IMPS-373, S-76
  it('milestone: at any vertical scale the last bend of the dependency line stands outside the label box', () => {
    for (const ratio of [1, 2, 4, 8]) {
      const scene = milestone(10, 13, { 'verticalZoom.ratio': ratio })
      const label = assigneeOf(scene)
      const bend = lastBendOf(scene)
      expect(planBand(scene).right - planBand(scene).left, `premise: the diamond grows at ratio ${String(ratio)}`).toBeGreaterThan(0)
      const isInside = bend.x > label.left + EPS && bend.x < label.right - EPS && bend.y > label.top + EPS && bend.y < label.bottom - EPS
      expect(isInside, `the bend (${String(bend.x)}, ${String(bend.y)}) at ratio ${String(ratio)}`).toBe(false)
    }
  })

  for (const shape of LINE_SHAPES) {
    // Spec: IMPS-1717
    it(`${shape}: stands on tier 1, S-302 left of the basis start`, () => {
      const scene = one(shape, { actualStart: day(4), actualFinish: day(20), percentComplete: 30 }, LABELS)
      const label = bandOfRect(must(scene.taskOf(1).assigneeLabel, 'an assignee label'))
      expect(label.right).toBeCloseTo(actualBand(scene).left - ASSIGNEE_GAP - placementOf(scene, 1).labelFontSize * HALO_REACH_OF_FONT, 6)
      expect(label.top).toBeCloseTo(tierTopOf(scene), 6)
      expect(label.bottom).toBeLessThanOrEqual(planBand(scene).top + EPS)
    })

    // Spec: IMPS-1718
    it(`${shape}: tier 1 reads assignee : percent, then the marker, then the name, left to right`, () => {
      const scene = one(shape, WIDE, LABELS)
      const assignee = bandOfRect(must(scene.taskOf(1).assigneeLabel, 'an assignee label'))
      const name = labelBand(scene)
      expect(placementOf(scene, 1).outsideLabel, 'premise: the label holds assignee : percent').toContain(' : ')
      expect(assignee.right).toBeLessThanOrEqual(markerLeft(scene) + EPS)
      expect(markerRight(scene)).toBeLessThanOrEqual(name.left + EPS)
      const marker = must(scene.taskOf(1).marker, 'a marker')
      for (const top of [assignee.top, name.top, marker.center.y - marker.radius]) {
        expect(top).toBeGreaterThanOrEqual(tierTopOf(scene) - EPS)
        expect(top).toBeLessThan(planBand(scene).top)
      }
    })
  }
})

const textTag = (svg: string, figure: string): string =>
  must(svg.match(new RegExp(`<text[^>]*data-figure="${figure}"[^>]*>`))?.[0], `a text drawn as ${figure}`)
const attr = (tag: string, name: string): string => must(new RegExp(` ${name}="([^"]*)"`).exec(tag)?.[1], `${name} on ${tag}`)
const lightnessOf = (hex: string): number => {
  const m = must(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex), `a hex colour, not ${hex}`)
  const [r, g, b] = [m[1], m[2], m[3]].map((part) => parseInt(part ?? '0', 16) / 255) as [number, number, number]
  return (Math.max(r, g, b) + Math.min(r, g, b)) / 2
}
const GROUND = bare(specTable('T-236').rows.find((row) => row.id === 'S-146')?.by['明るいテーマ'] ?? '').replace(/`/g, '')

describe('T-444 the ink of the name and the labels', () => {
  // Spec: IMPS-1725
  it('draws the name and the assignee label in one dark ink with a halo of the ground colour S-146 beneath', () => {
    const svg = one('rectangle', WIDE, LABELS).svg()
    const name = textTag(svg, 'task-1-label')
    const assignee = textTag(svg, 'task-1-oc2-label')
    expect(GROUND, 'premise: the light ground colour is read').toMatch(/^#[0-9a-f]{6}$/i)
    for (const tag of [name, assignee]) {
      expect(attr(tag, 'fill')).toBe(attr(name, 'fill'))
      expect(lightnessOf(attr(tag, 'fill'))).toBeLessThan(0.3)
      expect(attr(tag, 'stroke').toLowerCase()).toBe(GROUND.toLowerCase())
      expect(attr(tag, 'paint-order')).toBe('stroke')
    }
  })

  // Spec: IMPS-1726
  it('keeps the ink of the name the same inside the dark actual as outside it', () => {
    const inside = one('rectangle', WIDE, MARK, SHORT)
    const outside = one('rectangle', NARROW, MARK, LONG)
    expect(labelBand(inside).left, 'premise: the name stands inside the actual').toBeLessThan(actualBand(inside).right)
    expect(labelBand(outside).left, 'premise: the name stands outside the actual').toBeGreaterThan(actualBand(outside).right)
    const a = textTag(inside.svg(), 'task-1-label')
    const b = textTag(outside.svg(), 'task-1-label')
    expect(attr(a, 'fill')).toBe(attr(b, 'fill'))
    expect(attr(a, 'stroke')).toBe(attr(b, 'stroke'))
  })
})

describe('T-444 the labels of two Tasks', () => {
  // Spec: IMPS-1727, IMPS-1686
  it('does not shift a label put outside to the right when it meets another Task; stacking keeps them apart', () => {
    const first = { uid: 1, name: LONG, start: day(2), finish: day(4), actualStart: day(2), actualFinish: day(3), percentComplete: 50 }
    const alone = sceneOf({ tasks: [taskOf(first)], taskShape: 'rectangle', settings: MARK })
    const both = sceneOf({
      tasks: [taskOf(first), taskOf({ uid: 2, name: SHORT, start: day(6), finish: day(20) })],
      taskShape: 'rectangle',
      settings: MARK,
    })
    const label = labelBand(both)
    expect(label.left, 'premise: the label stands outside its own shape').toBeGreaterThan(actualBand(both).right)
    expect(label.left).toBeCloseTo(labelBand(alone).left, 6)
    expect(markerLeft(both)).toBeCloseTo(markerLeft(alone), 6)
    expect(placementOf(both, 2).stack).not.toBe(placementOf(both, 1).stack)
  })
})

describe('T-444 when a resume icon is drawn', () => {
  // Spec: IMPS-1728
  it('draws the resume icon only while the Task is stopped', () => {
    expect(one('rectangle', WIDE).taskOf(1).resume).toBeNull()
    expect(one('rectangle', { actualStart: day(2), actualFinish: day(9), resumeValid: false, percentComplete: 100 }).taskOf(1).resume).toBeNull()
    expect(one('rectangle', UNDECIDED).taskOf(1).resume).not.toBeNull()
    expect(one('rectangle', DATED).taskOf(1).resume).not.toBeNull()
  })

  // Spec: IMPS-1729
  it('always stands the resume icon right of the actual', () => {
    for (const shape of ['rectangle', 'arrow', 'dumbbell'] as const) {
      for (const stop of [UNDECIDED, DATED]) {
        const scene = one(shape, stop, MARK, LONG)
        const box = bandOfRect(must(must(scene.taskOf(1).resume, 'a resume icon').box, 'its box'))
        expect(box.left).toBeGreaterThanOrEqual(actualBand(scene).right - EPS)
      }
    }
  })

  // Spec: IMPS-1731
  it('never draws a resume icon on a milestone', () => {
    for (const stop of [{ stop: day(6), resumeValid: false }, { stop: day(6), resume: day(9), resumeValid: true }]) {
      const scene = sceneOf({
        tasks: [taskOf({ name: SHORT, start: day(6), finish: day(6), milestone: true, actualStart: day(6), percentComplete: 20, ...stop })],
        settings: MARK,
      })
      expect(scene.taskOf(1).resume).toBeNull()
    }
  })

  // Spec: IMPS-1738
  it('draws neither the resume icon nor its dash while the actual is hidden', () => {
    for (const stop of [UNDECIDED, DATED]) {
      expect(one('rectangle', stop).taskOf(1).resume, 'premise: shown, the icon is drawn').not.toBeNull()
      const hidden = one('rectangle', stop, NO_ACTUAL)
      expect(hidden.taskOf(1).resume).toBeNull()
      expect(hidden.svg()).not.toMatch(/data-figure="task-1-resume/)
    }
  })
})
