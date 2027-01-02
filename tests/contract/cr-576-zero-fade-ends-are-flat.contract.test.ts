// File: cr-576-zero-fade-ends-are-flat.contract.test: CR-576 wave 3 assertion 7: chevron ends by slope (null, 0, n), the actual bar, rectangles (FD-4, FD-5, FD-6a).

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import {
  SETTINGS_DEFAULTS,
  type DocumentSettings,
} from '../../src/entity/document-model/document-settings/document-settings'
import {
  blankTaskStyle,
  type Calendar,
  type ScheduleData,
  type Task,
  type TaskGroup,
} from '../../src/entity/document-model/schedule/schedule'
import { emptySelection, type Selection } from '../../src/entity/document-model/selection/selection'
import {
  geometryFromLayout,
  type Point,
  type TaskGeometry,
} from '../../src/entity/layout-engine/schedule-geometry/schedule-geometry'
import {
  layoutFromSchedule,
  type TaskPlacement,
} from '../../src/entity/layout-engine/schedule-layout/schedule-layout'
import { regionsFromScreen } from '../../src/entity/layout-engine/screen-regions/screen-regions'
import { bare, specTable, unbroken } from './spec-table'

const REQUIREMENTS = unbroken(readRepoFile(join(process.cwd(), 'docs', 'spec', '01-04-requirements.md'), 'utf8'))

// Spec: FD-5
const FD_5_PER_END =
  '`GRS` は、矢羽根では、開始側の切り込みの深さを `startSlopeElapsedMinutes` に、終了側の先端の深さを `finishSlopeElapsedMinutes` に、端ごとに置き換えること。'
const FD_5_MUST_NOT = '`GRS` は、一方の端のスロープの長さで、もう一方の端の形を変えないこと。'
const FD_5_NULL =
  '`GRS` は、スロープの長さが未設定（`null`）の矢羽根の端を、スロープの無い矢羽根と同じ深さ（`_assets/tbl-settings.md` の 表 T-201 の `S-43` ／ `S-44`）のまま描くこと。'
const FD_5_ZERO = '`GRS` は、スロープの長さが 0 の矢羽根の端を、平ら（深さ 0）に描くこと。'
const FD_5_BOTH_ZERO = '両端とも 0 の矢羽根は、外形が矩形になる'
// Spec: FD-6a
const FD_6A_NO_SLOPE = '`GRS` は、実績バーにスロープを当てないこと。'
const FD_6A_UNSET = '`GRS` は、矢羽根の実績バーを、スロープを未設定として描くこと。'
const FD_6A_NOT_FLAT = '予定の端を 0 にしても実績の端は平らにならない'
// Spec: FD-4
const FD_4 = '矩形で、どちらも 0 または未設定'
// Spec: FR-016
const FR_016_HANDLE = '未設定（`null`）の端の掴み点は 0 分の位置に立つ'

const verticalIn = (table: string, id: string) => {
  const found = specTable(table).rows.find((one) => one.id === id)
  if (found === undefined) throw new Error(`table ${table} has no row ${id}`)
  return found
}
const numberOf = (cell: string): number => {
  const found = /-?\d+(?:\.\d+)?/.exec(bare(cell).replace(/`/g, ''))
  const value = Number(found?.[0] ?? '')
  if (!Number.isFinite(value)) throw new Error(`no number in ${JSON.stringify(cell)}`)
  return value
}
const settingOf = (id: string, key: string): number => {
  const row = verticalIn('T-201', id)
  expect(bare(row.by['キー'] ?? ''), `table T-201 row ${id} is ${key}`).toBe(key)
  return numberOf(row.by['既定値'] ?? '')
}

// Spec: S-43, S-44, S-5, LF-6
const S_43 = settingOf('S-43', 'chevronNotchOfHeight')
const S_44 = settingOf('S-44', 'chevronNotchOfWidth')
const S_5 = settingOf('S-5', 'actualOfPlan')
const LF_6 = (() => {
  const cells = verticalIn('T-221', 'LF-6').cells
  return cells[cells.length - 2] ?? ''
})()

const settingsOf = (over: Readonly<Record<string, unknown>> = {}): DocumentSettings => {
  const out: Record<string, unknown> = {}
  for (const [key, value] of Object.entries({ ...SETTINGS_DEFAULTS, ...over })) {
    const dot = key.indexOf('.')
    if (dot < 0) {
      out[key] = value
      continue
    }
    const head = key.slice(0, dot)
    const nest = { ...((out[head] as Record<string, unknown>) ?? {}) }
    nest[key.slice(dot + 1)] = value
    out[head] = nest
  }
  return out as unknown as DocumentSettings
}

const EVERY_DAY_WORKED = {
  uid: 1,
  name: 'every day worked',
  isBaseCalendar: true,
  weekDays: [1, 2, 3, 4, 5, 6, 7].map((dayType) => ({ dayType, dayWorking: true })),
} as unknown as Calendar

const G1 = '00000000-0000-4000-8000-000000000001'

const day = (d: number): string => `2026-03-${String(d).padStart(2, '0')}T00:00:00`

// Why: IN_DAYS + OUT_DAYS stays inside the span, so FD-6b never trims them.
const START = 4
const FINISH = 24
const IN_DAYS = 3
const OUT_DAYS = 5

type Slope = number | null

const taskOf = (startSlopeDays: Slope, finishSlopeDays: Slope, withActual: boolean, shapeKind: string): Task =>
  ({
    uid: 1,
    start: day(START),
    finish: day(FINISH),
    ...(withActual ? { actualStart: day(START), actualStop: day(14) } : {}),
    grs: {
      ...(startSlopeDays === null ? {} : { startSlopeElapsedMinutes: startSlopeDays * 1440 }),
      ...(finishSlopeDays === null ? {} : { finishSlopeElapsedMinutes: finishSlopeDays * 1440 }),
      style: { ...blankTaskStyle(false), taskShape: shapeKind },
      taskGroupId: G1,
    },
  }) as unknown as Task

const scheduleOf = (one: Task): ScheduleData =>
  ({
    scheduleDataTimeZone: { utcOffset: '+00:00' },
    highestIssuedUid: 1000,
    project: { startDate: '2026-03-01T00:00:00', calendarUid: EVERY_DAY_WORKED.uid },
    calendars: [EVERY_DAY_WORKED],
    tasks: [one],
    taskGroups: [{ id: G1, name: 'g1', siblingIndex: 0 } as unknown as TaskGroup],
  }) as unknown as ScheduleData

const SCREEN = { width: 1280, height: 800, appHeaderHeight: 48, scrollbarThickness: 8, propertiesPanelWidthPx: 0 }
const SELECTED: Selection = { items: [{ kind: 'task', uid: 1 }], isOrdered: true }

interface Drawn {
  readonly placed: TaskPlacement
  readonly task: TaskGeometry
}

function drawn(shapeKind: string, startSlope: Slope, finishSlope: Slope, options: { actual?: boolean; selected?: boolean } = {}): Drawn {
  const schedule = scheduleOf(taskOf(startSlope, finishSlope, options.actual === true, shapeKind))
  const settings = settingsOf({
    dayWidthPx: 3,
    scrollPosition: {
      type: 'fixed',
      leftEdgeDay: '2026-03-01',
      leftEdgeDayOffsetPercent: 0,
      topEdgeTaskGroupId: G1,
      topEdgeTaskGroupOffsetPercent: 0,
    },
    taskPlacementDirection: 'topToBottom',
  })
  const regions = regionsFromScreen(SCREEN, settings, 0)
  const layout = layoutFromSchedule(schedule, settings, regions)
  const selection = options.selected === true ? SELECTED : emptySelection()
  const geometry = geometryFromLayout(schedule, settings, layout, regions, selection, null)
  const placed = layout.placements.find((one) => one.taskUid === 1)
  const task = geometry.tasks.find((one) => one.taskUid === 1)
  if (placed === undefined || task === undefined) throw new Error('premise: the task is drawn')
  return { placed, task }
}

const outlineOf = (bar: TaskGeometry['plan'], what: string): readonly Point[] => {
  expect(bar?.form, `premise: the ${what} is an outline`).toBe('outline')
  return bar !== null && bar.form === 'outline' ? bar.points : []
}

interface Ends {
  readonly start: number
  readonly end: number
  readonly left: number
  readonly right: number
}

// Why: measured at the middle crossing, not at a middle point, so a flat end reads 0 however it is written.
function endsOf(points: readonly Point[]): Ends {
  const ys = points.map((one) => one.y)
  const top = Math.min(...ys)
  const bottom = Math.max(...ys)
  const mid = (top + bottom) / 2
  const onEdge = points.filter((one) => Math.abs(one.y - top) < 1e-6 || Math.abs(one.y - bottom) < 1e-6)
  const left = Math.min(...onEdge.map((one) => one.x))
  const right = Math.max(...onEdge.map((one) => one.x))
  const crossings: number[] = []
  points.forEach((a, index) => {
    const b = points[(index + 1) % points.length] as Point
    if (Math.abs(a.y - mid) < 1e-6) crossings.push(a.x)
    if ((a.y - mid) * (b.y - mid) < 0) crossings.push(a.x + ((mid - a.y) * (b.x - a.x)) / (b.y - a.y))
  })
  return { start: Math.min(...crossings) - left, end: Math.max(...crossings) - right, left, right }
}

// Spec: LF-6
const defaultPlanDepth = (placed: TaskPlacement): number =>
  Math.min(placed.width * S_44, placed.planHeight * S_43)

describe('CR-576 -- the clauses this file quotes still stand', () => {
  it('FD-5, FD-6a, FD-4, FR-016 and LF-6 still say what the cases below test', () => {
    for (const clause of [
      FD_5_PER_END, FD_5_MUST_NOT, FD_5_NULL, FD_5_ZERO, FD_5_BOTH_ZERO,
      FD_6A_NO_SLOPE, FD_6A_UNSET, FD_6A_NOT_FLAT, FD_4, FR_016_HANDLE,
    ]) {
      expect(REQUIREMENTS, 'the specification no longer says this').toContain(clause)
    }
    for (const term of ['chevronNotchOfWidth', 'chevronNotchOfHeight', 'actualOfPlan']) {
      expect(LF_6, `LF-6 no longer names ${term}`).toContain(term)
    }
  })
})

const VALUES: readonly Slope[] = [null, 0, -1]
const CHEVRON_ROWS: ReadonlyArray<readonly [Slope, Slope]> = VALUES.flatMap((startSlope) =>
  VALUES.map((finishSlope) => [startSlope === -1 ? IN_DAYS : startSlope, finishSlope === -1 ? OUT_DAYS : finishSlope] as const),
)

describe('FD-5 (table T-012a) -- each chevron end on its own: null keeps the default depth, 0 is flat, n is n days', () => {
  it.each(CHEVRON_ROWS)('FD-5: chevron startSlope=%s finishSlope=%s -- both ends as FD-5 says, the other end unchanged', (startSlope, finishSlope) => {
    const { placed, task } = drawn('chevron', startSlope, finishSlope)
    const ends = endsOf(outlineOf(task.plan, 'plan chevron'))
    const plain = defaultPlanDepth(placed)
    if (startSlope !== null && startSlope > 0) expect(placed.startSlopePx, 'premise: the slope differs from S-43 / S-44').not.toBeCloseTo(plain, 1)
    if (finishSlope !== null && finishSlope > 0) expect(placed.finishSlopePx, 'premise: the slope differs from S-43 / S-44').not.toBeCloseTo(plain, 1)
    const expected = (slope: Slope, px: number): number => (slope === null ? plain : slope === 0 ? 0 : px)
    const say = (slope: Slope): string => (slope === null ? FD_5_NULL : slope === 0 ? FD_5_ZERO : FD_5_PER_END)
    expect(ends.start, `start notch: ${say(startSlope)} / ${FD_5_MUST_NOT}`).toBeCloseTo(expected(startSlope, placed.startSlopePx), 2)
    expect(ends.end, `end tip: ${say(finishSlope)} / ${FD_5_MUST_NOT}`).toBeCloseTo(expected(finishSlope, placed.finishSlopePx), 2)
  })

  it('FD-5: 両端とも 0 の矢羽根は、外形が矩形になる', () => {
    const points = outlineOf(drawn('chevron', 0, 0).task.plan, 'plan chevron')
    const ends = endsOf(points)
    for (const one of points) {
      expect(
        Math.abs(one.x - ends.left) < 1e-6 || Math.abs(one.x - ends.right) < 1e-6,
        `${FD_5_BOTH_ZERO}: every point stands on the left or the right side`,
      ).toBe(true)
    }
  })
})

describe('FD-6a (table T-012a) -- the actual bar of a chevron is drawn as unset', () => {
  // Spec: IMPS-1888, FR-160
  it.each(CHEVRON_ROWS)('FD-6a: plan startSlope=%s finishSlope=%s -- the actual keeps the default depth at both ends', (startSlope, finishSlope) => {
    const { placed, task } = drawn('chevron', startSlope, finishSlope, { actual: true })
    const ends = endsOf(outlineOf(task.actual, 'actual chevron'))
    const plain = defaultPlanDepth(placed) * S_5
    const why = startSlope === 0 || finishSlope === 0 ? `${FD_6A_UNSET} / ${FD_6A_NOT_FLAT}` : `${FD_6A_NO_SLOPE} / ${FD_6A_UNSET}`
    expect(ends.start, `actual start notch: ${why}`).toBeCloseTo(plain, 2)
    expect(ends.end, `actual end tip: ${why}`).toBeCloseTo(plain, 2)
  })

  it('FD-6a: the actual under a plan end of 0 is the same outline as under an unset plan end', () => {
    const unset = drawn('chevron', null, null, { actual: true })
    for (const [startSlope, finishSlope] of [[0, null], [null, 0], [0, 0]] as const) {
      const zero = drawn('chevron', startSlope, finishSlope, { actual: true })
      expect(zero.task.actual, `startSlope=${startSlope} finishSlope=${finishSlope}: ${FD_6A_NOT_FLAT}`).toEqual(unset.task.actual)
    }
  })
})

describe('FD-4 (table T-012a) -- on a rectangle, null and 0 are both no slope', () => {
  it('FD-4: 矩形で、どちらも 0 または未設定 -- the same rectangle, both ends flat', () => {
    const unset = drawn('rectangle', null, null)
    const unsetEnds = endsOf(outlineOf(unset.task.plan, 'plan rectangle'))
    expect(unsetEnds.start, FD_4).toBeCloseTo(0, 6)
    expect(unsetEnds.end, FD_4).toBeCloseTo(0, 6)
    for (const [startSlope, finishSlope] of [[0, 0], [0, null], [null, 0]] as const) {
      const other = drawn('rectangle', startSlope, finishSlope)
      expect(other.task.plan, `startSlope=${startSlope} finishSlope=${finishSlope}: ${FD_4}`).toEqual(unset.task.plan)
    }
  })

  it('FD-1 / FD-2 with FD-4: a rectangle sloped at one end draws the same whether the other end is null or 0', () => {
    expect(drawn('rectangle', 0, OUT_DAYS).task.plan, `FD-2 / ${FD_4}`).toEqual(drawn('rectangle', null, OUT_DAYS).task.plan)
    expect(drawn('rectangle', IN_DAYS, 0).task.plan, `FD-1 / ${FD_4}`).toEqual(drawn('rectangle', IN_DAYS, null).task.plan)
  })
})

describe('FR-016 -- the grab point of an unset end stands at 0 minutes', () => {
  it('FR-016: 未設定（null）の端の掴み点は 0 分の位置に立つ -- a chevron\'s handles do not follow the default depth', () => {
    const unset = drawn('chevron', null, null, { selected: true })
    expect(unset.task.slopeHandles.length, 'premise: the selected task shows its slope handles').toBeGreaterThan(0)
    expect(drawn('chevron', 0, 0, { selected: true }).task.slopeHandles, FR_016_HANDLE).toEqual(unset.task.slopeHandles)
    expect(drawn('chevron', null, OUT_DAYS, { selected: true }).task.slopeHandles, FR_016_HANDLE).toEqual(
      drawn('chevron', 0, OUT_DAYS, { selected: true }).task.slopeHandles,
    )
  })
})
