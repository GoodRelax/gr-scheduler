// CR-909 / FR-383, SCN-158 .. SCN-161 (stage 1): estimated name boxes of a crowded Task Group cross no other task's boxes.

import { describe, expect, it } from 'vitest'

import { SETTINGS_DEFAULTS } from '../../src/entity/document-model/document-settings/document-settings'
import type { ScheduleData } from '../../src/entity/document-model/schedule/schedule'
import {
  crossingsOf,
  dayText,
  drawnOf,
  framedOf,
  GROUP,
  sampleNames,
  scheduleOf,
  seededRandom,
  settingsOf,
  type Crossing,
  type SceneTask,
} from './cr-909-name-overlap-stage'

const SHOWN = 'scheduleCanvasElements.'
const ACTUAL_OFF = { [`${SHOWN}isActualBarVisible`]: false }
const DEFAULT_DAY_WIDTH = SETTINGS_DEFAULTS['dayWidthPx'] as number
// Why: SCN-158's least, default and greatest zoom: a quarter, one and four times the default day width.
const ZOOMS = [DEFAULT_DAY_WIDTH / 4, DEFAULT_DAY_WIDTH, DEFAULT_DAY_WIDTH * 4] as const
const SCENE_COUNT = 500
const SHAPES = ['rectangle', 'chevron', 'arrow', 'dumbbell', 'milestone'] as const

const extraOf = (kind: string, shape: SceneTask['shape'], start: number, length: number): Record<string, unknown> => {
  const point = shape === 'milestone'
  if (kind === 'early') {
    return { actualStart: `${dayText(start - 2)}T00:00:00`, stop: `${dayText(point ? start - 2 : start + Math.max(0, length - 3))}T17:00:00`, resumeValid: true }
  }
  if (kind === 'late') {
    return { actualStart: `${dayText(start + 2)}T00:00:00`, stop: `${dayText(point ? start + 2 : start + length + 3)}T17:00:00`, resumeValid: true }
  }
  if (kind === 'partial') return { actualStart: `${dayText(start)}T00:00:00`, stop: `${dayText(start + Math.floor(length / 3))}T17:00:00` }
  if (kind === 'deadline') return { deadline: `${dayText(start + length + 2)}T17:00:00` }
  return {}
}

interface Scene {
  readonly number: number
  readonly schedule: ScheduleData
  readonly toggles: Readonly<Record<string, boolean>>
}

// Why: one seed, so scene n is the same scene on every run and a failure names it.
const scenes: readonly Scene[] = (() => {
  const names = sampleNames()
  const random = seededRandom(909)
  const pick = <T,>(from: readonly T[]): T => from[Math.floor(random() * from.length)]!
  return Array.from({ length: SCENE_COUNT }, (_, number) => {
    const tasks = Array.from({ length: 7 }, (_unused, at): SceneTask => {
      const shape = pick(SHAPES)
      const start = Math.floor(random() * 40)
      const length = shape === 'milestone' ? 0 : Math.floor(random() * 12)
      const kind = pick(['none', 'none', 'early', 'late', 'partial', 'deadline'])
      const extra = { percentComplete: Math.floor(random() * 100), ...extraOf(kind, shape, start, length) }
      return { uid: at + 1, name: pick(names), start: dayText(start), finish: dayText(start + length), shape, extra }
    })
    const toggles = {
      [`${SHOWN}isPlanBarVisible`]: random() < 0.8,
      [`${SHOWN}isActualBarVisible`]: random() < 0.5,
      [`${SHOWN}isProgressStatusMarkVisible`]: random() < 0.5,
      [`${SHOWN}isAssigneeLabelVisible`]: random() < 0.3,
      [`${SHOWN}isPercentCompleteLabelVisible`]: random() < 0.3,
      [`${SHOWN}isPlanDatesVisible`]: random() < 0.3,
    }
    return { number, schedule: scheduleOf(tasks), toggles }
  })
})()

const VIEWS: readonly (readonly [string, (scene: Scene) => Readonly<Record<string, unknown>>, readonly number[]])[] = [
  ['the default toggles', () => ({}), ZOOMS],
  ['S-228 off', () => ACTUAL_OFF, ZOOMS],
  ['S-227 and S-63 off', () => ({ [`${SHOWN}isPlanBarVisible`]: false, [`${SHOWN}isProgressStatusMarkVisible`]: false }), [DEFAULT_DAY_WIDTH]],
  ['random toggles', (scene) => scene.toggles, ZOOMS],
]

const crossingsIn = (view: (scene: Scene) => Readonly<Record<string, unknown>>, zooms: readonly number[]): readonly string[] => {
  const found: string[] = []
  for (const scene of scenes) {
    for (const dayWidthPx of zooms) {
      const drawn = drawnOf(scene.schedule, settingsOf({ ...view(scene), dayWidthPx }, dayText(-5)))
      const told = (one: Crossing) => `scene ${scene.number} at ${dayWidthPx}px/day: task ${one.nameUid}'s name over task ${one.otherUid}'s ${one.part}`
      found.push(...crossingsOf(drawn.geometry).map(told))
    }
  }
  return found
}

describe('SCN-158 (stage 1) -- the names of seven tasks in one Task Group cross nothing of another task', () => {
  // Spec: FR-383, IMPS-2099, IMPS-2100, OC-1, OC-2, FR-093
  it.each(VIEWS)('FR-383 / IMPS-2099: %s -- no name box crosses another task\'s name, label, shape, marker, dummy or deadline', (_name, view, zooms) => {
    expect(crossingsIn(view, zooms).filter((one) => !one.endsWith('lowered actual'))).toEqual([])
  })

  const framedCrossings = (isPulled: boolean): readonly string[] => {
    const found: string[] = []
    for (const scene of scenes) {
      const settings = settingsOf({ ...scene.toggles, dayWidthPx: DEFAULT_DAY_WIDTH * 4 }, dayText(12))
      const framed = isPulled ? framedOf(scene.schedule, settings) : drawnOf(scene.schedule, settings)
      found.push(...crossingsOf(framed.geometry).filter((one) => one.part !== 'lowered actual')
        .map((one) => `scene ${scene.number}: task ${one.nameUid}'s name over task ${one.otherUid}'s ${one.part}`))
    }
    return found
  }

  // Why: exportScene draws from the same layoutFromSchedule and the same shapes, moved into its view (export-scene.ts).
  // Spec: IMPS-2101, FR-383, FR-080
  it('IMPS-2101: with the left edge inside the scenes, the laid names cross nothing before any pull', () => {
    expect(framedCrossings(false)).toEqual([])
  })

  // Why: it.fails -- IMPS-2039 hides a pulled name only for a task whose left end stands right of the edge, so a
  // pulled name can land on a task that starts left of the edge and runs past it; FR-383 forbids it. Goes to the ledger.
  // Spec: IMPS-2102, IMPS-2039, FR-383
  it.fails('IMPS-2102: a name pulled to the left edge crosses nothing', () => {
    expect(framedCrossings(true)).toEqual([])
  })

  // Why: it.fails -- OC-6 (MUST NOT) counts the lowered actual of an arrow or a dumbbell across not at all, so a
  // lowered actual that runs past its plan end may lie under the next name; FR-383 forbids it. The clash goes to the ledger.
  // Spec: FR-383, OC-6
  it.fails('FR-383 / OC-6: no name box crosses a lowered actual that runs past its plan end', () => {
    const found = VIEWS.flatMap(([, view, zooms]) => crossingsIn(view, zooms))
    expect(found.filter((one) => one.endsWith('lowered actual'))).toEqual([])
  })
})

describe('SCN-159 .. SCN-161 (stage 1) -- the scenes BGQA78 drew, in the estimated boxes', () => {
  const unstarted: readonly SceneTask[] = [
    { uid: 1, name: '基本設計レビュー', start: '2026-04-10', finish: '2026-04-14', shape: 'rectangle' },
    { uid: 2, name: '詳細設計', start: '2026-04-17', finish: '2026-04-24', shape: 'rectangle' },
    { uid: 3, name: '結合試験準備', start: '2026-04-27', finish: '2026-04-30', shape: 'rectangle' },
    { uid: 4, name: '受入試験', start: '2026-05-04', finish: '2026-05-07', shape: 'rectangle' },
  ]

  // Spec: FR-383, IMPS-2099, OC-1
  it.each(ZOOMS.flatMap((zoom) => [[zoom, true], [zoom, false]] as const))(
    'SCN-159: at %fpx/day with the actual shown %s, no name of the unstarted tasks crosses another task', (dayWidthPx, shown) => {
      const over = shown ? { dayWidthPx } : { ...ACTUAL_OFF, dayWidthPx }
      expect(crossingsOf(drawnOf(scheduleOf(unstarted), settingsOf(over, '2026-04-08')).geometry)).toEqual([])
    })

  // Spec: OC-1, IMPS-2100
  it('SCN-159: S-228 off moves the review name past its plan, and the stacks regroup rather than overlap', () => {
    const stacksAt = (over: Readonly<Record<string, unknown>>) =>
      drawnOf(scheduleOf(unstarted), settingsOf({ dayWidthPx: DEFAULT_DAY_WIDTH * 2, ...over }, '2026-04-08')).layout.taskGroups[0]?.stackCount
    expect(stacksAt(ACTUAL_OFF)).toBeGreaterThan(stacksAt({}) ?? Number.POSITIVE_INFINITY)
  })

  // Spec: FR-383, FR-093, IMPS-2098
  it('SCN-160: the long English name keeps clear of the next bar in its stack', () => {
    const tasks: readonly SceneTask[] = [
      { uid: 1, name: 'Change Communication - FY2027 H1', start: '2026-04-11', finish: '2026-04-13', shape: 'rectangle' },
      { uid: 2, name: 'Reconciliation Rules Design', start: '2026-04-23', finish: '2026-04-27', shape: 'rectangle' },
      { uid: 3, name: 'Program Management', start: '2026-04-29', finish: '2026-04-29', shape: 'milestone' },
      { uid: 4, name: 'SEO Keyword Mapping', start: '2026-05-08', finish: '2026-05-09', shape: 'rectangle' },
    ]
    for (const dayWidthPx of ZOOMS) {
      expect(crossingsOf(drawnOf(scheduleOf(tasks), settingsOf({ dayWidthPx }, '2026-04-08')).geometry), `${dayWidthPx}px/day`).toEqual([])
    }
  })

  // Why: the owner's own document (BGQA78 free note), as it stores its toggles: actual, marks and dates off, bottom to top.
  const ownerCase = (): ScheduleData => {
    const style = {
      taskShape: 'rectangle',
      fill: { color: { type: 'theme' }, opacityPercent: 100 },
      stroke: { color: { type: 'theme' }, opacityPercent: 100, widthPx: 1 },
    }
    return {
      scheduleDataTimeZone: { utcOffset: '+09:00' },
      highestIssuedUid: 2,
      project: { calendarUid: 1, weekStartDay: 1 },
      calendars: [{ uid: 1, name: 'Standard', isBaseCalendar: true, weekDays: [1, 2, 3, 4, 5, 6, 7].map((dayType) => ({ dayType, dayWorking: dayType !== 1 && dayType !== 7 })) }],
      tasks: [
        { uid: 1, name: 'テストと準備と考え事と', start: '2027-02-26T08:00:00', finish: '2027-04-07T17:00:00', percentComplete: 0, grs: { style, taskGroupId: GROUP } },
        { uid: 2, name: 'テスト', start: '2027-02-15T08:00:00', finish: '2027-02-22T17:00:00', percentComplete: 0, grs: { style, taskGroupId: GROUP } },
      ],
      taskGroups: [{ id: GROUP, name: 'Untitled', siblingIndex: 0 }],
    } as unknown as ScheduleData
  }
  const ownerToggles = {
    taskPlacementDirection: 'bottomToTop',
    dayWidthPx: DEFAULT_DAY_WIDTH,
    [`${SHOWN}isActualBarVisible`]: false,
    [`${SHOWN}isProgressStatusMarkVisible`]: false,
    [`${SHOWN}isPlanDatesVisible`]: false,
  }

  // Spec: FR-383, OC-1, IMPS-2100
  it('SCN-161: the short task\'s name stays clear of the long task, which takes the other stack', () => {
    const drawn = drawnOf(ownerCase(), settingsOf(ownerToggles, '2027-02-01'))
    expect(crossingsOf(drawn.geometry)).toEqual([])
    const stackOf = (uid: number) => drawn.layout.placements.find((one) => one.taskUid === uid)?.stack
    expect(stackOf(1)).not.toBe(stackOf(2))
  })
})
