// CR-887 / CR-888: a name whose start is off the left edge of the Task Group Lanes is pulled to the edge, behind a mark.

import { describe, expect, it } from 'vitest'

import { pulledLabelOf } from '../../src/adapter/svg-renderer/pulled-labels'
import { svgFromSchedule } from '../../src/adapter/svg-renderer/svg-renderer'
import {
  SETTINGS_DEFAULTS,
  type DocumentSettings,
} from '../../src/entity/document-model/document-settings/document-settings'
import type { ScheduleData } from '../../src/entity/document-model/schedule/schedule'
import { emptySelection } from '../../src/entity/document-model/selection/selection'
import { geometryFromLayout, type LabelPull } from '../../src/entity/layout-engine/schedule-geometry/schedule-geometry'
import { layoutFromSchedule, type ScheduleLayout } from '../../src/entity/layout-engine/schedule-layout/schedule-layout'
import { regionsFromScreen } from '../../src/entity/layout-engine/screen-regions/screen-regions'
import {
  ASSIGNEE_GAP,
  EPS,
  LABEL_GAP,
  LABEL_PAD,
  MARKER_D,
  SCREEN,
  day,
  notStored,
  sceneOf,
  scheduleOf,
  taskOf,
  type DrawnTask,
  type Rect,
  type Scene,
  type SceneWish,
} from '../unit/cr-430-cross-section-scene'

// Spec: S-646
const MARK_OF_DIAMETER = notStored('S-646')

// Spec: IMPS-2034, IMPS-2041
// Why: the left edge of the Task Group Lanes the scene draws, the edge a label is pulled to.
const EDGE = regionsFromScreen(SCREEN, sceneOf({ tasks: [] }).settings).taskGroupArea.x

const MARKS_ON = { 'scheduleCanvasElements.isProgressStatusMarkVisible': true }

// Why: the view's left edge stands on the day given, so a Task that starts before it starts left of the lanes.
const viewFrom = (leftEdgeDay: string, offsetPercent = 0): Readonly<Record<string, unknown>> => ({
  scrollPosition: {
    type: 'fixed',
    leftEdgeDay: leftEdgeDay.slice(0, 10),
    leftEdgeDayOffsetPercent: offsetPercent,
    topEdgeTaskGroupId: 'g1',
    topEdgeTaskGroupOffsetPercent: 0,
  },
})

// Why: a started Task, so the label's reference (T-272 RF-1) is the actual, which spans the plan here.
const developmentPhase = (over: Readonly<Record<string, unknown>> = {}): ReturnType<typeof taskOf> =>
  taskOf({ uid: 1, name: '開発フェーズ', start: day(2), finish: day(28), actualStart: day(2), actualFinish: day(24), ...over })

const wishOf = (tasks: SceneWish['tasks'], settings: Readonly<Record<string, unknown>>, more: Partial<SceneWish> = {}): SceneWish => ({
  tasks,
  taskShape: 'rectangle',
  settings: { ...MARKS_ON, ...settings },
  ...more,
})

const textX = (svg: string, key: string): number | null => {
  const found = new RegExp(`<text x="(-?[\\d.]+)"[^>]*data-figure="${key}"`).exec(svg)
  return found === null ? null : Number(found[1])
}

const markOf = (svg: string, uid: number): readonly { readonly x: number; readonly y: number }[] | null => {
  const found = new RegExp(`<polygon points="([^"]+)"[^>]*data-figure="task-${uid}-pulled-mark"`).exec(svg)
  if (found === null) return null
  return found[1]!.split(' ').map((pair) => {
    const [x, y] = pair.split(',').map(Number)
    return { x: x!, y: y! }
  })
}

const markerCx = (svg: string, uid: number): number | null => {
  const found = new RegExp(`<circle cx="(-?[\\d.]+)"[^>]*data-figure="task-${uid}-marker"`).exec(svg)
  return found === null ? null : Number(found[1])
}

const labelOf = (scene: Scene, uid: number): Rect => {
  const label = scene.taskOf(uid).label
  if (label === null) throw new Error(`task ${uid} has no label`)
  return label
}

const laidOf = (scene: Scene, uid: number): ScheduleLayout['placements'][number] => {
  const found = scene.layout.placements.find((one) => one.taskUid === uid)
  if (found === undefined) throw new Error(`task ${uid} was not placed`)
  return found
}

const pullOf = (task: DrawnTask): LabelPull => {
  const pull = (task as unknown as { readonly labelPull?: LabelPull | null }).labelPull ?? null
  if (pull === null) throw new Error(`task ${task.taskUid} has no pull`)
  return pull
}

// Spec: IMPS-2034, IMPS-2035, IMPS-2036, IMPS-2037, IMPS-2038, IMPS-2039, IMPS-2040, IMPS-2041, IMPS-2042, IMPS-2043, FR-109
describe('CR-887 -- the name of a bar whose start is left of the lanes is pulled to the left edge', () => {
  it('Scenario: the name of a bar whose start is left of the lanes shows at the left edge', () => {
    const scene = sceneOf(wishOf([developmentPhase()], viewFrom(day(10))))
    expect(scene.placedOf(1).x).toBeLessThan(EDGE)
    const svg = scene.svg()
    const nameX = textX(svg, 'task-1-label')
    expect(nameX).not.toBeNull()
    expect(nameX!).toBeGreaterThanOrEqual(EDGE)
    const start = EDGE + LABEL_PAD + MARKER_D * MARK_OF_DIAMETER + LABEL_GAP
    expect(nameX!).toBeCloseTo(Math.round((start + pullOf(scene.taskOf(1)).lead) * 100) / 100, 1)
    const laid = labelOf(scene, 1)
    expect(svg).toMatch(new RegExp(`<text x="${nameX}" y="[\\d.]+"[^>]*data-figure="task-1-label"`))
    expect(laid.x).toBeLessThan(EDGE)
  })

  it('the shapes stay where they were laid out; only the label moves (IMPS-2035, IMPS-2038)', () => {
    const scene = sceneOf(wishOf([developmentPhase()], viewFrom(day(10))))
    const plan = /<[^>]*data-figure="task-1-plan"[^>]*>/.exec(scene.svg())
    expect(plan).not.toBeNull()
    expect(plan![0]).toContain(`${scene.placedOf(1).x}`)
    expect(scene.placedOf(1).x).toBeLessThan(EDGE)
  })

  it('Scenario: the pull does not jump while scrolling', () => {
    const scene = sceneOf(wishOf([developmentPhase()], viewFrom(day(10))))
    const pull = pullOf(scene.taskOf(1))
    const laidName = labelOf(scene, 1).x
    // Why: scrolling left by k px moves every laid-out x right by k; the edge stays.
    let before: number | null = null
    for (let k = 0; k <= 300; k += 1) {
      const moved: LabelPull = {
        ...pull,
        start: pull.start + k,
        end: pull.end + k,
        nameFloor: pull.nameFloor + k,
        assigneeAnchor: pull.assigneeAnchor === null ? null : pull.assigneeAnchor + k,
      }
      const pulled = pulledLabelOf(moved, EDGE)
      const nameX = pulled === null ? laidName + k : pulled.nameX
      if (before !== null) expect(Math.abs(nameX - before)).toBeLessThanOrEqual(1 + EPS)
      before = nameX
    }
    expect(pull.start + 300).toBeGreaterThan(EDGE)
  })

  it('the drawn name never jumps as the scene scrolls from before the bar start until the bar start is gone', () => {
    const pxPerDay = sceneOf(wishOf([developmentPhase()], viewFrom(day(10)))).layout.pxPerDay
    for (const marks of [true, false]) {
      let before: number | null = null
      let wasPulled = false
      for (let k = 0; k <= 150; k += 1) {
        const days = Math.floor(k / pxPerDay)
        const leftEdgeDay = new Date(Date.UTC(2026, 1, 27 + days)).toISOString().slice(0, 10)
        const percent = ((k - days * pxPerDay) / pxPerDay) * 100
        const scene = sceneOf(wishOf([developmentPhase()], {
          ...viewFrom(leftEdgeDay, percent),
          'scheduleCanvasElements.isProgressStatusMarkVisible': marks,
        }))
        const svg = scene.svg()
        const nameX = textX(svg, 'task-1-label')
        expect(nameX).not.toBeNull()
        if (before !== null) expect(Math.abs(nameX! - before)).toBeLessThanOrEqual(1 + 0.02)
        before = nameX
        const start = laidOf(scene, 1).actualX!
        const pull = pullOf(scene.taskOf(1))
        wasPulled ||= start < EDGE + pull.width
        expect(markOf(svg, 1) !== null).toBe(start < EDGE)
      }
      expect(wasPulled).toBe(true)
    }
  })

  it('a Task not started yet is pulled while the actual is hidden, its reference being the plan (T-272 RF-3)', () => {
    const scene = sceneOf(wishOf([taskOf({ uid: 1, name: '開発フェーズ', start: day(2), finish: day(28) })], {
      ...viewFrom(day(10)),
      'scheduleCanvasElements.isActualBarVisible': false,
    }))
    expect(scene.placedOf(1).x).toBeLessThan(EDGE)
    const svg = scene.svg()
    expect(textX(svg, 'task-1-label')!).toBeGreaterThanOrEqual(EDGE)
    expect(markOf(svg, 1)![0]!.x).toBeCloseTo(EDGE + LABEL_PAD, 1)
  })

  it('Scenario: the pull does not change the rows', () => {
    const tasks = [
      taskOf({ uid: 1, name: 'a', start: day(2), finish: day(12), actualStart: day(2), actualFinish: day(12) }),
      taskOf({ uid: 2, name: 'b', start: day(4), finish: day(14), actualStart: day(4), actualFinish: day(14) }),
      taskOf({ uid: 3, name: 'c', start: day(20), finish: day(26), actualStart: day(20), actualFinish: day(26) }),
    ]
    const shown = sceneOf(wishOf(tasks, viewFrom(day(1))))
    const scrolled = sceneOf(wishOf(tasks, viewFrom(day(6))))
    expect(scrolled.placedOf(1).x).toBeLessThan(EDGE)
    expect(new Set([1, 2, 3].map((uid) => laidOf(shown, uid).stack)).size).toBe(2)
    for (const uid of [1, 2, 3]) expect(laidOf(scrolled, uid).stack).toBe(laidOf(shown, uid).stack)
  })

  it('Scenario: a pulled name that reaches the next task in the row is not drawn', () => {
    const scene = sceneOf(wishOf([
      taskOf({ uid: 1, name: '開発フェーズ', start: day(2), finish: day(10), actualStart: day(2), actualFinish: day(10) }),
      taskOf({ uid: 2, name: '結合試験', start: day(11), finish: day(20), actualStart: day(11), actualFinish: day(20) }),
    ], viewFrom(day(10))))
    const first = laidOf(scene, 1)
    const second = laidOf(scene, 2)
    expect(first.stack).toBe(second.stack)
    expect(first.x).toBeLessThan(EDGE)
    expect(first.x + first.width).toBeGreaterThan(EDGE)
    expect(second.x).toBeGreaterThan(EDGE)
    const svg = scene.svg()
    expect(textX(svg, 'task-1-label')).toBeNull()
    expect(markerCx(svg, 1)).toBeNull()
    expect(markOf(svg, 1)).toBeNull()
    expect(textX(svg, 'task-2-label')).not.toBeNull()
  })

  it('a Task left of the pulled label in the same row never keeps it out (IMPS-2039)', () => {
    const scene = sceneOf(wishOf([
      taskOf({ uid: 1, name: 'x', start: day(2), finish: day(4), actualStart: day(2), actualFinish: day(4) }),
      taskOf({ uid: 2, name: '開発フェーズ', start: day(6), finish: day(28), actualStart: day(6), actualFinish: day(28) }),
    ], viewFrom(day(10))))
    expect(laidOf(scene, 1).stack).toBe(laidOf(scene, 2).stack)
    expect(textX(scene.svg(), 'task-2-label')!).toBeGreaterThanOrEqual(EDGE)
  })

  it('the pull stops once the reference end is left of the edge (IMPS-2037)', () => {
    const scene = sceneOf(wishOf([developmentPhase({ finish: day(8), actualFinish: day(8) })], viewFrom(day(12))))
    const svg = scene.svg()
    expect(markOf(svg, 1)).toBeNull()
    const nameX = textX(svg, 'task-1-label')
    if (nameX !== null) expect(nameX).toBeLessThan(EDGE)
  })

  it('Scenario: a milestone is not pulled', () => {
    const scene = sceneOf(wishOf([taskOf({ uid: 1, name: '出荷', milestone: true, start: day(3), finish: day(3) })], viewFrom(day(10))))
    const svg = scene.svg()
    const nameX = textX(svg, 'task-1-label')
    if (nameX !== null) expect(nameX).toBeLessThan(EDGE)
    expect(markOf(svg, 1)).toBeNull()
  })

  it('a name set right of the shape (LP-2) is not pulled', () => {
    const name = 'a name that is far too long to stand inside the short bar at this zoom'
    const scene = sceneOf(wishOf([
      taskOf({ uid: 1, name, start: day(6), finish: day(11), actualStart: day(6), actualFinish: day(11) }),
    ], viewFrom(day(10))))
    expect(laidOf(scene, 1).labelPlacement).toBe('right')
    expect(markOf(scene.svg(), 1)).toBeNull()
  })

  it('a line-only shape pulls its first tier too (LP-5)', () => {
    const scene = sceneOf({ ...wishOf([developmentPhase()], viewFrom(day(10))), taskShape: 'arrow' })
    const svg = scene.svg()
    expect(textX(svg, 'task-1-label')!).toBeGreaterThanOrEqual(EDGE)
    const mark = markOf(svg, 1)
    expect(mark).not.toBeNull()
    expect(mark![2]!.y - mark![1]!.y).toBeCloseTo(scene.placedOf(1).labelFontSize, 1)
  })

  it('the assignee label is pulled behind the mark, the marker and the name after it (IMPS-2035)', () => {
    const scene = sceneOf(wishOf([developmentPhase()], {
      ...viewFrom(day(10)),
      'scheduleCanvasElements.isAssigneeLabelVisible': true,
    }, { assignedTaskUids: [1] }))
    const svg = scene.svg()
    const assignee = scene.taskOf(1).assigneeLabel
    expect(assignee).not.toBeNull()
    const assigneeRight = textX(svg, 'task-1-oc2-label')
    expect(assigneeRight).not.toBeNull()
    const markRight = EDGE + LABEL_PAD + MARKER_D * MARK_OF_DIAMETER
    const left = assigneeRight! - assignee!.width
    expect(left).toBeCloseTo(markRight + LABEL_GAP, 0)
    expect(markerCx(svg, 1)!).toBeGreaterThan(assigneeRight! + ASSIGNEE_GAP - 0.01)
    expect(textX(svg, 'task-1-label')!).toBeGreaterThan(markerCx(svg, 1)!)
  })

  it('the hyperlink mark rides on the pulled name (IMPS-2030, IMPS-2035)', () => {
    const scene = sceneOf(wishOf([developmentPhase({ hyperlinkAddress: 'https://example.com/a' })], viewFrom(day(10))))
    const svg = scene.svg()
    const nameX = textX(svg, 'task-1-label')!
    const mark = /<a [^>]*data-figure="task-1-hyperlink"><g transform="translate\((-?[\d.]+) /.exec(svg)
    expect(mark).not.toBeNull()
    expect(Number(mark![1])).toBeGreaterThan(nameX)
  })

  it('a Task in a pinned task group is pulled too (IMPS-2040)', () => {
    const base = scheduleOf({ tasks: [
      developmentPhase(),
      taskOf({ uid: 2, name: 'b', start: day(12), finish: day(16) }),
      taskOf({ uid: 3, name: 'c', start: day(18), finish: day(22) }),
    ] })
    const groupOf: Readonly<Record<number, string>> = { 1: 'gp', 2: 'gh', 3: 'gs' }
    const schedule = {
      ...base,
      tasks: (base.tasks ?? []).map((one) => ({ ...one, grs: { ...one.grs, taskGroupId: groupOf[one.uid] } })),
      taskGroups: ['gp', 'gh', 'gs'].map((id, order) => ({ id, name: id, siblingIndex: order, style: { color: { type: 'theme' } } })),
    } as unknown as ScheduleData
    const settings = {
      ...SETTINGS_DEFAULTS,
      dayWidthPx: 30,
      taskPlacementDirection: 'topToBottom',
      pinnedTaskGroupIds: ['gp'],
      ...viewFrom(day(10)),
      scrollPosition: { ...(viewFrom(day(10))['scrollPosition'] as object), topEdgeTaskGroupId: 'gs' },
    } as unknown as DocumentSettings
    const regions = regionsFromScreen(SCREEN, settings)
    const layout = layoutFromSchedule(schedule, settings, regions)
    const geometry = geometryFromLayout(schedule, settings, layout, regions, emptySelection(), null)
    expect(geometry.pinnedBand?.pinnedTaskUids.has(1)).toBe(true)
    const svg = svgFromSchedule(schedule, settings, layout, geometry, regions, emptySelection(), 'screen',
      { themePreference: 'light', guideCursorMode: 'none' })
    expect(textX(svg, 'task-1-label')!).toBeGreaterThanOrEqual(regions.taskGroupArea.x)
    expect(markOf(svg, 1)![0]!.x).toBeCloseTo(regions.taskGroupArea.x + LABEL_PAD, 1)
  })

  it('Scenario: an exported picture pulls the name to its own left edge', () => {
    const wish = wishOf([developmentPhase()], viewFrom(day(10)))
    const scene = sceneOf(wish)
    const regions = regionsFromScreen(SCREEN, scene.settings)
    const svg = svgFromSchedule(
      scheduleOf(wish), scene.settings, scene.layout, scene.geometry as never, regions, scene.selection,
      'export', { themePreference: 'light', guideCursorMode: 'none' },
    )
    expect(textX(svg, 'task-1-label')!).toBeGreaterThanOrEqual(regions.taskGroupArea.x)
    expect(markOf(svg, 1)![0]!.x).toBeCloseTo(regions.taskGroupArea.x + LABEL_PAD, 1)
  })
})

// Spec: IMPS-2043, IMPS-2034, S-646, S-31, IMPS-1725
describe('CR-888 -- a pulled name carries a left-pointing mark', () => {
  it('Scenario: a pulled name carries a left-pointing mark', () => {
    const scene = sceneOf(wishOf([developmentPhase()], viewFrom(day(10))))
    const svg = scene.svg()
    const mark = markOf(svg, 1)
    expect(mark).not.toBeNull()
    const [tip, top, bottom] = mark!
    expect(tip!.x).toBeCloseTo(EDGE + LABEL_PAD, 1)
    expect(top!.x).toBeGreaterThan(tip!.x)
    expect(bottom!.x).toBeCloseTo(top!.x, 2)
    expect(bottom!.y - top!.y).toBeCloseTo(MARKER_D, 1)
    expect(top!.x - tip!.x).toBeCloseTo(MARKER_D * MARK_OF_DIAMETER, 1)
    const cy = /<circle cx="[\d.]+" cy="([\d.]+)"[^>]*data-figure="task-1-marker"/.exec(svg)
    expect(tip!.y).toBeCloseTo(Number(cy![1]), 1)
    expect(textX(svg, 'task-1-label')!).toBeGreaterThan(top!.x)
    expect(svg).toMatch(/<polygon points="[^"]+" fill="[^"]+" stroke="[^"]+" stroke-width="[\d.]+" stroke-linejoin="round" paint-order="stroke" data-figure="task-1-pulled-mark"/)
  })

  it('Scenario: a name that is not pulled carries no mark', () => {
    const scene = sceneOf(wishOf([developmentPhase()], viewFrom(day(1))))
    expect(markOf(scene.svg(), 1)).toBeNull()
  })

  it('a pulled label whose start is still inside the lanes draws no mark, and does not jump (IMPS-2043, IMPS-2034)', () => {
    const scene = sceneOf(wishOf([developmentPhase()], viewFrom(day(10))))
    const pull = pullOf(scene.taskOf(1))
    // Why: move the start just right of the edge, inside the pull's width.
    const k = EDGE - pull.start + 2
    const inside = pulledLabelOf({ ...pull, start: pull.start + k, end: pull.end + k, nameFloor: pull.nameFloor + k }, EDGE)
    expect(inside).not.toBeNull()
    expect(inside!.mark).toBeNull()
    expect(inside!.nameX).toBeCloseTo(EDGE + pull.width + pull.lead, 6)
  })
})
