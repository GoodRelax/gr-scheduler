// File: cr-915-wave-b-lines-clear-of-markers-and-labels.contract.test: CR-915 wave B spec-only cases: RP-1 spares a successor's label, LP-7 weighs the drawn diamonds, IMPS-2106 measures from the halo.

import { afterEach, describe, expect, it } from 'vitest'

import { grabSizesOf, itemAtPointer } from '../../src/entity/layout-engine/item-hit-area/item-hit-area'
import type { DrawnDependency, Point as ScreenPoint } from '../../src/entity/layout-engine/schedule-geometry/schedule-geometry'
import type { Document } from '../../src/entity/document-model/document/document'
import { displayRatioAt } from '../fixtures/display-scale'
import { documentOf, taskOf } from './cr-606-stage'
import { exportStage, restoreAnimationFrames } from './w3-t3-frame-stage'
import { specTable, unbroken } from './spec-table'
import { day, scheduleOf, settingNumber, stageOf, type Stage, type TaskSeed } from './t-038-layout-stage'

afterEach(restoreAnimationFrames)

const FS = 1
const SF = 2

const S_34 = settingNumber('T-201', 'S-34')
const S_302 = settingNumber('T-201', 'S-302')
const S_584 = settingNumber('T-201', 'S-584')
const S_301 = settingNumber('T-201', 'S-301')

// Why: with no assignment the label is the no-assignee mark alone (AS-2), which is label enough for the rules here.
const LABELS = {
  'scheduleCanvasElements.isAssigneeLabelVisible': true,
  'scheduleCanvasElements.isPercentCompleteLabelVisible': false,
  'scheduleCanvasElements.isProgressStatusMarkVisible': true,
}
const NO_LABEL = { ...LABELS, 'scheduleCanvasElements.isAssigneeLabelVisible': false }

const rowCell = (table: string, id: string): string => unbroken(specTable(table).rows.find((one) => one.id === id)?.cells.join(' | ') ?? '')
const RP_1 = rowCell('T-222', 'RP-1')
const LP_7 = rowCell('T-273', 'LP-7')

const linked = (predecessorUid: number, type: number) => ({ predecessorLinks: [{ predecessorUid, type, linkLag: 0, lagFormat: 7 }] })

/** @purity pure */
function lineOf(stage: Stage, from: number, to: number): DrawnDependency {
  const found = stage.geometry.dependencies.find((one) => one.predecessorUid === from && one.successorUid === to)
  if (found === undefined) throw new Error(`premise: the line ${from} -> ${to} is drawn`)
  return found
}

/** @purity pure */
function crossesBox(points: DrawnDependency['points'], box: { x: number; y: number; width: number; height: number }): boolean {
  for (let at = 1; at < points.length; at += 1) {
    const one = points[at - 1]!
    const other = points[at]!
    const isLevel = Math.abs(one.y - other.y) < 1e-9
    if (!isLevel || one.y <= box.y || one.y >= box.y + box.height) continue
    if (Math.max(one.x, other.x) > box.x && Math.min(one.x, other.x) < box.x + box.width) return true
  }
  return false
}

describe('CR-915 -- the manuscript these cases are driven by', () => {
  it('T-222 RP-1 and T-273 LP-7 still say what the cases press', () => {
    expect(RP_1).toContain('入口辺の手前に後続の担当と進捗のラベル')
    expect(LP_7).toContain('描いている予定の菱形と描いている基準の菱形のうち右端が右にあるほうの右端から `S-584` だけ右（隠した菱形は測らない')
    expect(LP_7).toContain('予定も実績も隠している間は、`IMPS-1710` のとおり予定の菱形の位置から測る')
  })
})

describe(`T-222 RP-1 (DFC-4026) -- ${RP_1}`, () => {
  const sameLane = (type: number, over: Readonly<Record<string, unknown>>): Stage => {
    const seeds: TaskSeed[] = type === FS
      ? [{ uid: 1, start: 2, finish: 4, name: 'a' }, { uid: 2, start: 20, finish: 22, name: 'b', extra: { percentComplete: 40, ...linked(1, FS) } }]
      : [{ uid: 1, start: 20, finish: 22, name: 'a' }, { uid: 2, start: 2, finish: 4, name: 'b', extra: { percentComplete: 40, ...linked(1, SF) } }]
    return stageOf(scheduleOf(seeds), over)
  }

  // Spec: RP-1, RP-4, JDG-1900
  it('FS in one lane with the successor label drawn before the start: no level line, the corridor of RP-4, clear of the label', () => {
    const stage = sameLane(FS, LABELS)
    expect(stage.placed(1).stack, 'premise: one lane').toBe(stage.placed(2).stack)
    const label = stage.drawn(2).assigneeLabel
    if (label === null) throw new Error('premise: the successor draws its label')
    const line = lineOf(stage, 1, 2)
    expect(line.pattern, RP_1).toBe('RP-4')
    expect(crossesBox(line.points, label), `the line ${JSON.stringify(line.points)} crosses the label ${JSON.stringify(label)}`).toBe(false)
  })

  // Spec: RP-1
  it('FS in one lane with no successor label: still one level line', () => {
    const stage = sameLane(FS, NO_LABEL)
    expect(stage.drawn(2).assigneeLabel, 'premise: no label').toBeNull()
    expect(lineOf(stage, 1, 2).pattern, RP_1).toBe('RP-1')
  })

  // Spec: RP-1, IMPS-1325
  it('SF in one lane enters the finish edge, where no label stands: still one level line', () => {
    const stage = sameLane(SF, LABELS)
    expect(stage.drawn(2).assigneeLabel, 'premise: the successor draws its label').not.toBeNull()
    expect(lineOf(stage, 1, 2).pattern, RP_1).toBe('RP-1')
  })
})

describe(`T-273 LP-7 (DFC-2706) -- ${LP_7}`, () => {
  const SCALES = [50, 100, 200] as const

  // Spec: LP-7, IMPS-1716, ZO-3
  it.each(SCALES)('display scale %i: the line leaving a milestone bends down left of its marker', (scale) => {
    const stage = stageOf(
      scheduleOf([
        { uid: 1, start: 6, finish: 6, name: 'gate', milestone: true, extra: { actualStart: day(6), actualFinish: day(6), percentComplete: 100 } },
        { uid: 2, start: 3, finish: 12, name: 'filler' },
        { uid: 3, start: 4, finish: 14, name: 'next', extra: linked(1, FS) },
      ]),
      { ...NO_LABEL, displayScaleRatio: scale / 100 },
    )
    const marker = stage.drawn(1).marker
    if (marker === null) throw new Error('premise: the milestone draws its marker')
    const line = lineOf(stage, 1, 3)
    expect(line.points.length, 'premise: the line bends down from the milestone').toBeGreaterThan(2)
    const bendX = line.points[1]!.x
    const half = (line.strokeWidth ?? 0) / 2
    expect(bendX + half, `${LP_7}: the bend at ${bendX}, the marker from ${marker.center.x - marker.radius}`).toBeLessThan(marker.center.x - marker.radius)
    const placed = stage.placed(1)
    expect(marker.center.x - marker.radius, LP_7).toBeCloseTo(placed.x + placed.width + S_584 * displayRatioAt(scale / 100), 6)
  })
})

// Why: the actual falls on the plan's day, so its smaller diamond ends left of the plan diamond (CR-915 13.7 Background).
const GATE: TaskSeed = { uid: 1, start: 6, finish: 6, name: 'Gate', milestone: true, extra: { actualStart: day(6), actualFinish: day(6), percentComplete: 100 } }
const KICKOFF: TaskSeed = { uid: 1, start: 6, finish: 6, name: 'Kickoff', milestone: true }
const AT_100 = { displayScaleRatio: 1 }
const PLAN_HIDDEN = { ...AT_100, 'scheduleCanvasElements.isPlanBarVisible': false }
const ACTUAL_HIDDEN = { ...AT_100, 'scheduleCanvasElements.isActualBarVisible': false }

const rightOf = (points: readonly ScreenPoint[]): number => Math.max(...points.map((one) => one.x))
const leftOf = (points: readonly ScreenPoint[]): number => Math.min(...points.map((one) => one.x))

/** @purity pure */
function figureOf(stage: Stage, which: 'plan' | 'actual' | 'dummy'): readonly ScreenPoint[] {
  const drawn = stage.drawn(1) as unknown as Record<string, unknown>
  const held = which === 'dummy' ? (drawn['dummies'] as readonly { readonly figure?: unknown }[] | undefined)?.[0]?.figure : drawn[which]
  const points = (held as { readonly points?: readonly ScreenPoint[] } | null | undefined)?.points
  if (points === undefined || points.length === 0) throw new Error(`premise: the ${which} diamond is drawn`)
  return points
}

/** @purity pure */
function markerLeftOf(stage: Stage): number {
  const marker = stage.drawn(1).marker
  if (marker === null) throw new Error('premise: the milestone draws its marker')
  return marker.center.x - marker.radius
}

describe(`CR-915 13.7 (BGQA85 Q2 b) -- the marker and the name follow the drawn diamonds: ${LP_7}`, () => {
  const SCALES = [50, 100, 200] as const

  // Spec: LP-7, FR-049, IMPS-1521
  it.each(SCALES)('display scale %i: with the plan hidden, they stand off the actual diamond, and the press finds them there', (scale) => {
    const ratio = displayRatioAt(scale / 100)
    const stage = stageOf(scheduleOf([GATE]), { ...NO_LABEL, ...PLAN_HIDDEN, displayScaleRatio: scale / 100 })
    const shown = stageOf(scheduleOf([GATE]), { ...NO_LABEL, displayScaleRatio: scale / 100 })
    expect(stage.drawn(1).plan, 'premise: the plan is not drawn').toBeNull()
    expect(rightOf(figureOf(shown, 'actual')), 'premise: the actual diamond ends left of the plan diamond').toBeLessThan(rightOf(figureOf(shown, 'plan')))
    expect(markerLeftOf(stage), LP_7).toBeCloseTo(rightOf(figureOf(stage, 'actual')) + S_584 * ratio, 6)
    const marker = stage.drawn(1).marker!
    expect(stage.placed(1).labelX, LP_7).toBeCloseTo(marker.center.x + marker.radius + S_301 * ratio, 6)
    expect(stage.placed(1).labelX, 'FR-049: a milestone moves when the plan is hidden').toBeLessThan(shown.placed(1).labelX)
    const label = stage.drawn(1).label
    if (label === null) throw new Error('premise: the name is drawn')
    const TASK = { kind: 'task', taskUid: 1 }
    expect(itemAtPointer(stage.geometry, marker.center.x, marker.center.y, grabSizesOf())?.item, 'the press on the marker').toEqual(TASK)
    const middle = { x: label.x + label.width / 2, y: label.y + label.height / 2 }
    expect(itemAtPointer(stage.geometry, middle.x, middle.y, grabSizesOf(), 'doubleClick')?.item, 'the double click on the name').toEqual(TASK)
  })

  // Spec: LP-7
  it('with the actual hidden, they stand off the plan diamond', () => {
    const stage = stageOf(scheduleOf([{ ...GATE, extra: { actualStart: day(7), actualFinish: day(7), percentComplete: 100 } }]), { ...NO_LABEL, ...ACTUAL_HIDDEN })
    expect(stage.drawn(1).actual, 'premise: the actual is not drawn').toBeNull()
    expect(markerLeftOf(stage), LP_7).toBeCloseTo(rightOf(figureOf(stage, 'plan')) + S_584 * displayRatioAt(1), 6)
  })

  // Spec: LP-7
  it('with both shown, they stand off the outer of the two diamonds', () => {
    for (const actualDay of [6, 7]) {
      const stage = stageOf(scheduleOf([{ ...GATE, extra: { actualStart: day(actualDay), actualFinish: day(actualDay), percentComplete: 100 } }]), { ...NO_LABEL, ...AT_100 })
      const outer = Math.max(rightOf(figureOf(stage, 'plan')), rightOf(figureOf(stage, 'actual')))
      expect(markerLeftOf(stage), `${LP_7} (actual on day ${actualDay})`).toBeCloseTo(outer + S_584 * displayRatioAt(1), 6)
    }
  })

  // Spec: LP-7, FR-043
  it('a milestone not yet started, with the plan hidden, stands them off the dummy diamond', () => {
    const stage = stageOf(scheduleOf([KICKOFF]), { ...NO_LABEL, ...PLAN_HIDDEN })
    expect(markerLeftOf(stage), LP_7).toBeCloseTo(rightOf(figureOf(stage, 'dummy')) + S_584 * displayRatioAt(1), 6)
  })

  // Spec: LP-7, IMPS-1716, IMPS-1710, IMPS-2106
  it.each([6, 7])('with both hidden (actual on day %i), the marker and the assignee label measure from where the plan diamond would stand', (actualDay) => {
    const both = { ...LABELS, ...AT_100, 'scheduleCanvasElements.isPlanBarVisible': false, 'scheduleCanvasElements.isActualBarVisible': false }
    const stage = stageOf(scheduleOf([{ ...GATE, extra: { actualStart: day(actualDay), actualFinish: day(actualDay), percentComplete: 100 } }]), both)
    expect(stage.drawn(1).plan, 'premise: the plan is not drawn').toBeNull()
    expect(stage.drawn(1).actual, 'premise: the actual is not drawn').toBeNull()
    const placed = stage.placed(1)
    expect(markerLeftOf(stage), LP_7).toBeCloseTo(placed.x + placed.width + S_584 * displayRatioAt(1), 6)
    const label = stage.drawn(1).assigneeLabel
    if (label === null) throw new Error('premise: the milestone draws its assignee label')
    const haloReach = (placed.labelFontSize * S_34) / 2
    expect(label.x + label.width + haloReach + S_302 * displayRatioAt(1), 'IMPS-1716').toBeCloseTo(placed.x, 6)
  })

  // Spec: IMPS-1716, IMPS-2106, S-302
  it('with the plan hidden, the assignee label stands S-302 left of the actual diamond, from its halo', () => {
    const stage = stageOf(scheduleOf([GATE]), { ...LABELS, ...PLAN_HIDDEN })
    const label = stage.drawn(1).assigneeLabel
    if (label === null) throw new Error('premise: the milestone draws its assignee label')
    const haloReach = (stage.placed(1).labelFontSize * S_34) / 2
    expect(label.x + label.width + haloReach + S_302 * displayRatioAt(1), 'IMPS-1716').toBeCloseTo(leftOf(figureOf(stage, 'actual')), 6)
  })
})

const GATE_DAY = '2026-04-08T08:00:00'

/** @purity pure */
function gateDocument(isPlanShown: boolean): Document {
  const built = documentOf({
    tasks: [taskOf(1, { name: 'Gate', milestone: true, start: GATE_DAY, finish: GATE_DAY, actualStart: GATE_DAY, actualFinish: GATE_DAY, percentComplete: 100 })],
  }) as unknown as { documentSettings?: Record<string, unknown> }
  const settings = built.documentSettings ?? {}
  const elements = (settings['scheduleCanvasElements'] ?? {}) as Record<string, unknown>
  const canvas = { ...elements, isPlanBarVisible: isPlanShown, isProgressStatusMarkVisible: true }
  return { ...built, documentSettings: { ...settings, scheduleCanvasElements: canvas } } as unknown as Document
}

describe('CR-915 13.7 (BGQA85 Q2 b) -- the exported picture puts the name where the screen does', () => {
  // Spec: LP-7, FR-080
  it('with the plan shown and hidden, the exported name starts at the drawn name, and hiding the plan moves both alike', async () => {
    const starts: number[] = []
    for (const isPlanShown of [true, false]) {
      const stage = exportStage(gateDocument(isPlanShown))
      const drawn = stage.loop.current()?.geometry.tasks.find((one) => one.taskUid === 1)?.label
      if (drawn === undefined || drawn === null) throw new Error('premise: the screen draws the name')
      await stage.take('IC-2')
      await stage.takeFormat('IO-3')
      const exported = Number(/<text x="([\d.]+)"[^>]*>Gate<\/text>/.exec(stage.writtenSvg())?.[1])
      expect(exported, `plan shown: ${isPlanShown}`).toBeCloseTo(drawn.x, 2)
      starts.push(exported)
    }
    expect(starts[1], 'FR-049: a milestone moves when the plan is hidden').toBeLessThan(starts[0]!)
  })
})

describe('IMPS-2106 (DFC-2707) -- S-302 is measured from the outer edge of the label halo', () => {
  const SCALES = [50, 75, 100, 200] as const

  // Spec: IMPS-2106, IMPS-1715, IMPS-1725, S-34, S-302
  it.each(SCALES)('display scale %i: the halo ends S-302 (drawn) left of the start, and the line coming down clears it', (scale) => {
    const stage = stageOf(
      scheduleOf([
        { uid: 1, start: 2, finish: 6, name: 'first' },
        { uid: 2, start: 5, finish: 9, name: 'filler' },
        { uid: 3, start: 14, finish: 18, name: 'after', extra: { percentComplete: 40, ...linked(1, FS) } },
        { uid: 4, start: 12, finish: 20, name: 'over' },
      ]),
      { ...LABELS, displayScaleRatio: scale / 100 },
    )
    const placed = stage.placed(3)
    const label = stage.drawn(3).assigneeLabel
    if (label === null) throw new Error('premise: the successor draws its label')
    const haloReach = (placed.labelFontSize * S_34) / 2
    const gap = S_302 * displayRatioAt(scale / 100)
    expect(label.x + label.width + haloReach + gap, 'IMPS-2106').toBeCloseTo(placed.x, 6)
    const line = lineOf(stage, 1, 3)
    expect(line.points.length, `premise: the line comes down to the successor (${line.pattern})`).toBeGreaterThan(2)
    const comingDown = line.points[line.points.length - 2]!.x
    expect(label.x + label.width + haloReach, 'JDG-1900: the halo stops short of the line').toBeLessThan(comingDown - (line.strokeWidth ?? 0) / 2)
  })
})
