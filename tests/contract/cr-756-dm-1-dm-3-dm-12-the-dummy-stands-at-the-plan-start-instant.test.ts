// File: cr-756-dm-1-dm-3-dm-12-the-dummy-stands-at-the-plan-start-instant.test: CR-756 spec-only cases: with time of day shown the dummy stands at the plan start instant and is max(mark, S-585) wide.

import { afterEach, describe, expect, it } from 'vitest'

import { dummyBandOf } from '../../src/entity/layout-engine/schedule-layout/label-placement'
import { dummyInkWidthOf } from '../../src/entity/layout-engine/schedule-layout/schedule-layout'
import { snapMinutesOf } from '../../src/entity/layout-engine/schedule-layout/time-axis'
import { drawnTask, frameOf, planBox, restoreAnimationFrames } from '../unit/cr-430-stage'
import { boxOfBar, markerBoxOf } from '../unit/cr-430-bench'
import { specTable } from './spec-table'
import {
  MILESTONE_AT,
  MINUTES_PER_DAY,
  PLAN_START,
  REQUIREMENTS,
  S_180_PX,
  S_585_MINUTES,
  TIMED_MILESTONE_UID,
  TIMED_UID,
  inkOf,
  pxPerDayOf,
  settingsRowDefault,
  stageOf,
  xOfInstant,
} from './cr-756-stage'

afterEach(restoreAnimationFrames)

const DM_1_THE_INSTANT =
  '時刻を表示している間（`FR-158`）、`GRS` は、ダミーを予定の開始の瞬間の位置に描くこと（予定バーの左端と同じ読み —— `05-07-design.md` の 表 T-069 の `RV-6`、日付だけの字は `FR-054` の 表 T-350 の開始の側）。'
const DM_1_NOT_ROUNDED_TO_MIDNIGHT =
  '時刻を表示している間（`FR-158`）、`GRS` は、ダミーを予定の開始の瞬間の位置に描くこと'
const DM_1_NOT_THE_NEXT_WORKING_DAY =
  '`GRS` は、ダミーを予定の開始日の位置に描くこと。'
const DM_3_THE_LARGER_OF_TWO =
  '時刻を表示している間（`FR-158`）、`GRS` は、ダミーを描く幅を、`_assets/tbl-settings.md` の 表 T-206 の `S-585` の時間が時間軸で占める幅（暦の上の経過時間 —— 1 日の幅 × `S-585` ÷ 1440）と、1 文目の幅（径 × `S-247` と `S-180` の小さい方 —— 以下、印の幅）の大きい方とすること。'
const DM_3_S_180_DOES_NOT_CUT =
  '`GRS` は、`S-585` の幅を `S-180` で切らないこと。'
const DM_3_THE_LEFT_EDGE =
  '`GRS` は、ダミーを描く幅の左端を `DM-1` の位置に揃えること。'
const DM_3_NOT_CUT_BY_A_DAY =
  '`GRS` は、印の幅を 1 日ぶんの幅で切らないこと。'
const DM_12_THE_MILESTONE_INSTANT =
  '時刻を表示している間（`FR-158`）、`GRS` は、形状を問わずダミーを予定の開始の瞬間に立てること（`DM-1`）。時刻を表示している間（`FR-158`）、`GRS` は、マイルストーンのダミーを予定の図形の中心と同じ瞬間に立てること（`05-07-design.md` の 表 T-069 の `RV-6`）。'
const DM_12_NOT_THE_HOUR_WIDTH = '時刻を表示している間（`FR-158`）、`GRS` は、マイルストーンのダミーの大きさを `DM-9` のままとすること。'

const dmCell = (id: string): string => specTable('T-240').rows.find((one) => one.id === id)?.by['規則'] ?? ''

// Why: day, hour, half-hour grid and far past S-180: the four arms of DM-3 (T-378 SG-1, then SG-2 from the hour tier up -- CR-850 folded SG-3 into SG-2).
const DAY_TIER = 100
const HOUR_TIER = 400
const HALF_HOUR_TIER = 1200
const FAR_ZOOM = 2400

const hourWidth = (pxPerDay: number): number => (pxPerDay * S_585_MINUTES) / MINUTES_PER_DAY

// Spec: DM-3
const markWidthAt = (pxPerDay: number): number => inkOf(stageOf({ isTimeOfDayVisible: false, pxPerDay }), TIMED_UID).width

describe('CR-756 -- the manuscript still says what these cases press', () => {
  it.each([
    ['DM-1', DM_1_THE_INSTANT],
    ['DM-1', DM_1_NOT_ROUNDED_TO_MIDNIGHT],
    ['DM-1', DM_1_NOT_THE_NEXT_WORKING_DAY],
    ['DM-3', DM_3_THE_LARGER_OF_TWO],
    ['DM-3', DM_3_S_180_DOES_NOT_CUT],
    ['DM-3', DM_3_THE_LEFT_EDGE],
    ['DM-3', DM_3_NOT_CUT_BY_A_DAY],
    ['DM-12', DM_12_THE_MILESTONE_INSTANT],
    ['DM-12', DM_12_NOT_THE_HOUR_WIDTH],
  ])('table T-240 %s: %s', (id, clause) => {
    expect(dmCell(id)).toContain(clause)
    expect(REQUIREMENTS).toContain(clause)
  })

  it('table T-206 S-585 is 60 minutes, and the zooms below fall on SG-1 and SG-2 (the half-hour grid tier is SG-2 too)', () => {
    expect(S_585_MINUTES).toBe(60)
    const tierOf = (pxPerDay: number): number => {
      const one = stageOf({ isTimeOfDayVisible: true, pxPerDay })
      return snapMinutesOf(pxPerDayOf(one), one.loop.document().documentSettings ?? {})
    }
    expect(tierOf(DAY_TIER)).toBe(MINUTES_PER_DAY)
    expect(tierOf(HOUR_TIER)).toBe(15)
    expect(tierOf(HALF_HOUR_TIER)).toBe(15)
    expect(hourWidth(FAR_ZOOM)).toBeGreaterThan(S_180_PX)
  })
})

describe(`T-240 DM-1: ${DM_1_THE_INSTANT}`, () => {
  it.each([HOUR_TIER, HALF_HOUR_TIER, DAY_TIER])('at %s px/day the mark stands on the plan bar left edge, the 10:30 instant', (pxPerDay) => {
    const one = stageOf({ isTimeOfDayVisible: true, pxPerDay })
    const ink = inkOf(one, TIMED_UID)
    expect(ink.x, DM_1_THE_INSTANT).toBeCloseTo(planBox(one.loop, TIMED_UID).x0, 6)
    expect(ink.x, DM_1_THE_INSTANT).toBeCloseTo(xOfInstant(one, PLAN_START), 6)
  })

  it.each([HOUR_TIER, DAY_TIER])(`at %s px/day ${DM_1_NOT_ROUNDED_TO_MIDNIGHT}`, (pxPerDay) => {
    const one = stageOf({ isTimeOfDayVisible: true, pxPerDay })
    const midnight = xOfInstant(one, '2026-04-06T00:00:00')
    expect(inkOf(one, TIMED_UID).x - midnight, DM_1_NOT_ROUNDED_TO_MIDNIGHT).toBeCloseTo((pxPerDay * 630) / MINUTES_PER_DAY, 6)
  })

  // Why: IMPS-2360 (CR-958): a start of 10:30 stands 10.5 / 24 into its day column with the time hidden too, on the plan bar's left edge.
  it(`time of day hidden: the mark stands on the plan bar left edge, in the column of the plan start (${DM_1_NOT_THE_NEXT_WORKING_DAY})`, () => {
    const one = stageOf({ isTimeOfDayVisible: false, pxPerDay: HOUR_TIER })
    const ink = inkOf(one, TIMED_UID)
    expect(ink.x, DM_3_THE_LEFT_EDGE).toBeCloseTo(planBox(one.loop, TIMED_UID).x0, 6)
    const shown = stageOf({ isTimeOfDayVisible: true, pxPerDay: HOUR_TIER })
    expect(ink.x, DM_1_NOT_THE_NEXT_WORKING_DAY).toBeCloseTo(xOfInstant(shown, PLAN_START), 6)
  })
})

describe(`T-240 DM-3: ${DM_3_THE_LARGER_OF_TWO}`, () => {
  it.each([HOUR_TIER, HALF_HOUR_TIER])('at %s px/day the mark is S-585 of calendar time wide, from the plan start instant', (pxPerDay) => {
    const one = stageOf({ isTimeOfDayVisible: true, pxPerDay })
    const ink = inkOf(one, TIMED_UID)
    expect(hourWidth(pxPerDay), 'premise: the hour is wider than the mark').toBeGreaterThan(markWidthAt(pxPerDay))
    expect(ink.width, DM_3_THE_LARGER_OF_TWO).toBeCloseTo(hourWidth(pxPerDayOf(one)), 6)
    expect(ink.x + ink.width, DM_3_THE_LARGER_OF_TWO).toBeCloseTo(xOfInstant(one, '2026-04-06T11:30:00'), 6)
  })

  it(`at ${String(FAR_ZOOM)} px/day: ${DM_3_S_180_DOES_NOT_CUT}`, () => {
    const one = stageOf({ isTimeOfDayVisible: true, pxPerDay: FAR_ZOOM })
    const width = inkOf(one, TIMED_UID).width
    expect(width, DM_3_S_180_DOES_NOT_CUT).toBeGreaterThan(S_180_PX)
    expect(width, DM_3_S_180_DOES_NOT_CUT).toBeCloseTo(hourWidth(pxPerDayOf(one)), 6)
  })

  it(`at ${String(DAY_TIER)} px/day the hour is narrower than the mark, so the mark keeps its width: ${DM_3_NOT_CUT_BY_A_DAY}`, () => {
    expect(hourWidth(DAY_TIER), 'premise').toBeLessThan(markWidthAt(DAY_TIER))
    const one = stageOf({ isTimeOfDayVisible: true, pxPerDay: DAY_TIER })
    expect(inkOf(one, TIMED_UID).width, DM_3_THE_LARGER_OF_TWO).toBeCloseTo(markWidthAt(DAY_TIER), 6)
  })

  it('time of day hidden: the width does not follow the zoom (JDG-2059 keeps JDG-177)', () => {
    expect(markWidthAt(FAR_ZOOM)).toBeCloseTo(markWidthAt(DAY_TIER), 6)
    expect(markWidthAt(FAR_ZOOM)).toBeLessThanOrEqual(S_180_PX)
  })
})

describe('PI-5 dummyBandOf and dummyInkWidthOf: one reading of the band', () => {
  const MARKER_DIAMETER = 14
  const markOnly = Math.min(MARKER_DIAMETER * settingsRowDefault('S-247'), S_180_PX)

  it.each([
    { pxPerDay: DAY_TIER, isTimeOfDayVisible: true, width: Math.max(markOnly, hourWidth(DAY_TIER)) },
    { pxPerDay: HOUR_TIER, isTimeOfDayVisible: true, width: hourWidth(HOUR_TIER) },
    { pxPerDay: FAR_ZOOM, isTimeOfDayVisible: true, width: hourWidth(FAR_ZOOM) },
    { pxPerDay: FAR_ZOOM, isTimeOfDayVisible: false, width: markOnly },
  ])('$pxPerDay px/day, time shown $showsTimeOfDay: the band starts on the plan x and is $width wide', ({ pxPerDay, isTimeOfDayVisible, width }) => {
    const axis = { pxPerDay, isTimeOfDayVisible }
    expect(dummyInkWidthOf(MARKER_DIAMETER, axis), DM_3_THE_LARGER_OF_TWO).toBeCloseTo(width, 6)
    const band = dummyBandOf('rectangle', { x: 321, width: 900 }, MARKER_DIAMETER, axis)
    expect(band.x, DM_3_THE_LEFT_EDGE).toBe(321)
    expect(band.width, DM_3_S_180_DOES_NOT_CUT).toBeCloseTo(width, 6)
  })

  it(`a milestone's band is the plan figure's centre and takes no hour: ${DM_12_NOT_THE_HOUR_WIDTH}`, () => {
    const band = dummyBandOf('milestone', { x: 500, width: 0 }, MARKER_DIAMETER, { pxPerDay: FAR_ZOOM, isTimeOfDayVisible: true })
    expect(band.x, DM_12_THE_MILESTONE_INSTANT).toBe(500)
    expect(band.width, DM_12_NOT_THE_HOUR_WIDTH).toBe(0)
  })
})

describe(`T-240 DM-12: ${DM_12_THE_MILESTONE_INSTANT}`, () => {
  it.each([HOUR_TIER, DAY_TIER])('at %s px/day the milestone dummy is centred on the 15:00 plan figure', (pxPerDay) => {
    const one = stageOf({ isTimeOfDayVisible: true, pxPerDay })
    const drawn = drawnTask(one.loop, TIMED_MILESTONE_UID)
    const figure = boxOfBar(drawn.milestoneFigure ?? drawn.plan, 'the plan milestone figure')
    const ink = inkOf(one, TIMED_MILESTONE_UID)
    const centre = ink.x + ink.width / 2
    expect(centre, DM_12_THE_MILESTONE_INSTANT).toBeCloseTo((figure.x0 + figure.x1) / 2, 6)
    expect(centre, DM_12_THE_MILESTONE_INSTANT).toBeCloseTo(xOfInstant(one, MILESTONE_AT), 6)
  })

  it(`at ${String(FAR_ZOOM)} px/day: ${DM_12_NOT_THE_HOUR_WIDTH}`, () => {
    const one = stageOf({ isTimeOfDayVisible: true, pxPerDay: FAR_ZOOM })
    const ink = inkOf(one, TIMED_MILESTONE_UID)
    expect(ink.width, 'DM-9: the same square as the actual milestone figure').toBeCloseTo(ink.height, 6)
    expect(ink.width, DM_12_NOT_THE_HOUR_WIDTH).toBeLessThan(hourWidth(pxPerDayOf(one)))
  })
})

describe('JDG-27 / RF-1: the progress marker stands right of the drawn mark, as it does with time hidden', () => {
  it.each([HOUR_TIER, DAY_TIER])('at %s px/day the gap from the mark to the marker is the same shown or hidden', (pxPerDay) => {
    const gapOf = (isTimeOfDayVisible: boolean): number => {
      // Why: a day of room left of the plan start, so the marker stands where the geometry put it, not pulled (IMPS-2034).
      const one = stageOf({ isTimeOfDayVisible, pxPerDay, scrollDate: '2026-04-05' })
      const ink = inkOf(one, TIMED_UID)
      const marker = markerBoxOf(drawnTask(one.loop, TIMED_UID))
      if (marker === null) throw new Error('premise: the marker is drawn (S-63)')
      expect(frameOf(one.loop).pxPerDay).toBeCloseTo(pxPerDay, 6)
      return marker.x0 - (ink.x + ink.width)
    }
    const hidden = gapOf(false)
    expect(hidden, 'premise: the marker is right of the mark').toBeGreaterThanOrEqual(0)
    expect(gapOf(true), DM_1_THE_INSTANT).toBeCloseTo(hidden, 6)
  })
})
