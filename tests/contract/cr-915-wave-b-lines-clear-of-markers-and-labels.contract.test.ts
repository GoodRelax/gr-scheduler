// CR-915 wave B spec-only cases: RP-1 spares a successor's label, LP-7 weighs the outer diamond, IMPS-2106 measures from the halo.

import { describe, expect, it } from 'vitest'

import type { DrawnDependency } from '../../src/entity/layout-engine/schedule-geometry/schedule-geometry'
import { displayRatioAt } from '../fixtures/display-scale'
import { specTable, unbroken } from './spec-table'
import { day, scheduleOf, settingNumber, stageOf, type Stage, type TaskSeed } from './t-038-layout-stage'

const FS = 1
const SF = 2

const S_34 = settingNumber('T-201', 'S-34')
const S_302 = settingNumber('T-201', 'S-302')
const S_584 = settingNumber('T-201', 'S-584')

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
    expect(LP_7).toContain('予定の菱形（隠していても）')
    expect(LP_7).toContain('右端が右にあるほうの右端から `S-584` だけ右')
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

  // Spec: LP-7, S-227, FR-049
  it.each(SCALES)('display scale %i: hiding the plan moves neither the marker nor the name', (scale) => {
    const schedule = scheduleOf([
      { uid: 1, start: 6, finish: 6, name: 'gate', milestone: true, extra: { actualStart: day(6), actualFinish: day(6), percentComplete: 100 } },
    ])
    const shown = stageOf(schedule, { ...NO_LABEL, displayScaleRatio: scale / 100 })
    const hidden = stageOf(schedule, { ...NO_LABEL, displayScaleRatio: scale / 100, 'scheduleCanvasElements.isPlanBarVisible': false })
    const shownMarker = shown.drawn(1).marker
    const hiddenMarker = hidden.drawn(1).marker
    if (shownMarker === null || hiddenMarker === null) throw new Error('premise: the milestone draws its marker')
    expect(hidden.drawn(1).plan, 'premise: the plan is not drawn').toBeNull()
    expect(hiddenMarker.center.x, LP_7).toBeCloseTo(shownMarker.center.x, 6)
    expect(hidden.placed(1).labelX, LP_7).toBeCloseTo(shown.placed(1).labelX, 6)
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
