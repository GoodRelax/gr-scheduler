// File: cr-887-cr-888-a-name-off-the-left-edge-is-pulled-to-the-edge.contract.test: CR-887 / CR-888: a name whose start is off the left edge of the Task Group Lanes is pulled to the edge, behind a mark.

import { describe, expect, it } from 'vitest'

import { pulledLabelOf } from '../../src/adapter/svg-renderer/pulled-labels'
import { screenPulledGeometryOf, svgFromSchedule } from '../../src/adapter/svg-renderer/svg-renderer'
import {
  SETTINGS_DEFAULTS,
  type DocumentSettings,
} from '../../src/entity/document-model/document-settings/document-settings'
import type { ScheduleData } from '../../src/entity/document-model/schedule/schedule'
import { emptySelection } from '../../src/entity/document-model/selection/selection'
import { dependencyEndAtPointer, grabSizesOf, itemAtPointer } from '../../src/entity/layout-engine/item-hit-area/item-hit-area'
import { geometryFromLayout, type LabelPull } from '../../src/entity/layout-engine/schedule-geometry/schedule-geometry'
import { layoutFromSchedule, type LayoutInView } from '../../src/entity/layout-engine/schedule-layout/schedule-layout'
import { regionsFromScreen } from '../../src/entity/layout-engine/screen-regions/screen-regions'
import {
  ASSIGNEE_GAP,
  EPS,
  LABEL_GAP,
  LABEL_PAD_PX,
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
const EDGE = regionsFromScreen(SCREEN, sceneOf({ tasks: [] }).settings, 0).taskGroupLanes.x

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

const laidOf = (scene: Scene, uid: number): LayoutInView['placements'][number] => {
  const found = scene.layout.placements.find((one) => one.taskUid === uid)
  if (found === undefined) throw new Error(`task ${uid} was not placed`)
  return found
}

// Why: scrolling left by k px moves every laid-out x right by k; the edge stays.
const movedBy = (pull: LabelPull, k: number): LabelPull => ({
  ...pull,
  anchor: pull.anchor + k,
  referenceStart: pull.referenceStart + k,
  drawnEnd: pull.drawnEnd + k,
  nameFloor: pull.nameFloor + k,
  assigneeLeft: pull.assigneeLeft === null ? null : pull.assigneeLeft + k,
})

const pullOf = (task: DrawnTask): LabelPull => {
  const pull = (task as unknown as { readonly labelPull?: LabelPull | null }).labelPull ?? null
  if (pull === null) throw new Error(`task ${task.taskUid} has no pull`)
  return pull
}

// Why: three task groups, the first pinned (FR-098), the view scrolled so the band shows over the third.
const pinnedPicture = () => {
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
  const regions = regionsFromScreen(SCREEN, settings, 0)
  const layout = layoutFromSchedule(schedule, settings, regions)
  const geometry = geometryFromLayout(schedule, settings, layout, regions, emptySelection(), null)
  return { schedule, settings, layout, geometry, regions }
}

interface Frame {
  readonly scene: Scene
  readonly svg: string
}

// Why: the view's left edge walks right one pixel a frame from the day given, as a scroll does.
const scrolledFrames = (tasks: SceneWish['tasks'], fromDay: number, pixels: number,
                        settings: Readonly<Record<string, unknown>> = {}, more: Partial<SceneWish> = {}): readonly Frame[] => {
  const pxPerDay = sceneOf(wishOf(tasks, viewFrom(day(fromDay)), more)).layout.pxPerDay
  const frames: Frame[] = []
  for (let k = 0; k <= pixels; k += 1) {
    const days = Math.floor(k / pxPerDay)
    const leftEdgeDay = new Date(Date.UTC(2026, 2, fromDay + days)).toISOString().slice(0, 10)
    const scene = sceneOf(wishOf(tasks, { ...viewFrom(leftEdgeDay, ((k - days * pxPerDay) / pxPerDay) * 100), ...settings }, more))
    frames.push({ scene, svg: scene.svg() })
  }
  return frames
}

const placeOf = (svg: string, key: string): number | null =>
  key === 'task-1-marker' ? markerCx(svg, 1) : textX(svg, key)

const expectNoJump = (frames: readonly Frame[], keys: readonly string[]): void => {
  for (const key of keys) {
    for (let index = 1; index < frames.length; index += 1) {
      const before = placeOf(frames[index - 1]!.svg, key)
      const after = placeOf(frames[index]!.svg, key)
      expect(after === null, `${key} is drawn in frame ${index}`).toBe(before === null)
      if (before !== null && after !== null) expect(Math.abs(after - before), `${key} in frame ${index}`).toBeLessThanOrEqual(1 + 0.02)
    }
  }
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
    const position = EDGE + LABEL_PAD_PX + MARKER_D * MARK_OF_DIAMETER + LABEL_GAP
    expect(nameX!).toBeCloseTo(Math.round((position + pullOf(scene.taskOf(1)).lead) * 100) / 100, 1)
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
    let before: number | null = null
    for (let k = 0; k <= 300; k += 1) {
      const pulled = pulledLabelOf(movedBy(pull, k), EDGE)
      const nameX = pulled?.nameX ?? laidName + k
      if (before !== null) expect(Math.abs(nameX - before)).toBeLessThanOrEqual(1 + EPS)
      before = nameX
    }
    expect(pull.referenceStart + 300).toBeGreaterThan(EDGE)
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
        wasPulled ||= pull.anchor < EDGE + pull.offset + pull.assigneeRoom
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
    expect(markOf(svg, 1)![0]!.x).toBeCloseTo(EDGE + LABEL_PAD_PX, 1)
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

  it('a name set right of the shape (LP-2) is pulled from its reference end, without a jump (IMPS-2034, IMPS-2035)', () => {
    const name = 'a name that is far too long to stand inside the short bar at this zoom'
    const short = [taskOf({ uid: 1, name, start: day(6), finish: day(11), actualStart: day(6), actualFinish: day(11) })]
    const frames = scrolledFrames(short, 9, 80)
    expect(laidOf(frames[0]!.scene, 1).labelPlacement).toBe('right')
    expectNoJump(frames, ['task-1-label', 'task-1-marker'])
    const last = frames[frames.length - 1]!
    expect(markOf(last.svg, 1)).not.toBeNull()
    expect(textX(last.svg, 'task-1-label')!).toBeGreaterThan(EDGE)
    expect(laidOf(last.scene, 1).labelPlacement).toBe('right')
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
    const markRight = EDGE + LABEL_PAD_PX + MARKER_D * MARK_OF_DIAMETER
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
    const { schedule, settings, layout, geometry, regions } = pinnedPicture()
    expect(geometry.pinnedBand?.pinnedTaskUids.has(1)).toBe(true)
    const svg = svgFromSchedule(schedule, settings, layout, geometry, regions, emptySelection(), 'screen',
      { themePreference: 'light', guideCursorMode: 'none' })
    expect(textX(svg, 'task-1-label')!).toBeGreaterThanOrEqual(regions.taskGroupLanes.x)
    expect(markOf(svg, 1)![0]!.x).toBeCloseTo(regions.taskGroupLanes.x + LABEL_PAD_PX, 1)
  })

  it('Scenario: an exported picture pulls the name to its own left edge', () => {
    const wish = wishOf([developmentPhase()], viewFrom(day(10)))
    const scene = sceneOf(wish)
    const regions = regionsFromScreen(SCREEN, scene.settings, 0)
    const svg = svgFromSchedule(
      scheduleOf(wish), scene.settings, scene.layout, scene.geometry as never, regions, scene.selection,
      'export', { themePreference: 'light', guideCursorMode: 'none' },
    )
    expect(textX(svg, 'task-1-label')!).toBeGreaterThanOrEqual(regions.taskGroupLanes.x)
    expect(markOf(svg, 1)![0]!.x).toBeCloseTo(regions.taskGroupLanes.x + LABEL_PAD_PX, 1)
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
    expect(tip!.x).toBeCloseTo(EDGE + LABEL_PAD_PX, 1)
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
    const k = EDGE - pull.referenceStart + 2
    const inside = pulledLabelOf(movedBy(pull, k), EDGE)
    expect(inside).not.toBeNull()
    expect(inside!.mark).toBeNull()
    expect(inside!.nameX).toBeCloseTo(EDGE + pull.offset + pull.assigneeRoom + pull.lead, 6)
  })
})

// Spec: IMPS-2034, IMPS-2035, IMPS-2037, IMPS-2043, IMPS-1715, IMPS-1709, RF-1, LP-2
describe('CR-894 -- the rest of the pulled label (BGQA68)', () => {
  it('Scenario: the name of a task not started yet is pulled while its plan bar shows', () => {
    const scene = sceneOf(wishOf([taskOf({ uid: 1, name: '開発フェーズ', start: day(2), finish: day(28) })], viewFrom(day(10))))
    expect(scene.placedOf(1).x).toBeLessThan(EDGE)
    const svg = scene.svg()
    expect(textX(svg, 'task-1-label')!).toBeGreaterThanOrEqual(EDGE)
    expect(markOf(svg, 1)).not.toBeNull()
  })

  it('Scenario: a name is still pulled after a short actual has left the left edge', () => {
    const scene = sceneOf(wishOf([developmentPhase({ actualFinish: day(5) })], viewFrom(day(10))))
    const laid = laidOf(scene, 1)
    expect(laid.actualX! + laid.actualWidth).toBeLessThan(EDGE)
    expect(textX(scene.svg(), 'task-1-label')!).toBeGreaterThanOrEqual(EDGE)
  })

  it('Scenario: the pull stops when every drawn bar has left the left edge', () => {
    const scene = sceneOf(wishOf([taskOf({ uid: 1, name: '開発フェーズ', start: day(2), finish: day(6) })], viewFrom(day(10))))
    expect(pullOf(scene.taskOf(1)).drawnEnd).toBeLessThan(EDGE)
    const svg = scene.svg()
    const nameX = textX(svg, 'task-1-label')
    if (nameX !== null) expect(nameX).toBeLessThan(EDGE)
    expect(markOf(svg, 1)).toBeNull()
  })

  it('Scenario: the assignee label does not jump for a task that started late', () => {
    const late = [developmentPhase({ start: day(10), actualStart: day(14) })]
    const shown = { 'scheduleCanvasElements.isAssigneeLabelVisible': true }
    const frames = scrolledFrames(late, 8, 240, shown, { assignedTaskUids: [1] })
    const keys = ['task-1-oc2-label', 'task-1-marker', 'task-1-label']
    expectNoJump(frames, keys)
    const last = frames[frames.length - 1]!
    expect(laidOf(last.scene, 1).actualX!).toBeLessThan(EDGE)
    const assigneeLeft = textX(last.svg, 'task-1-oc2-label')! - last.scene.taskOf(1).assigneeLabel!.width
    const mark = markOf(last.svg, 1)!
    expect(mark[1]!.x).toBeLessThan(assigneeLeft)
    expect(assigneeLeft).toBeLessThan(markerCx(last.svg, 1)!)
    expect(markerCx(last.svg, 1)!).toBeLessThan(textX(last.svg, 'task-1-label')!)
  })
})

// Spec: IMPS-2072, IMPS-2039, IMPS-2040, IMPS-1528, GR-10, GR-11
describe('CR-894 -- where a pulled label answers (IMPS-2072)', () => {
  const pulledScene = (scene: Scene) => {
    const regions = regionsFromScreen(SCREEN, scene.settings, 0)
    return screenPulledGeometryOf(scene.geometry as never, scene.layout, regions)
  }
  // Why: the same frame unpulled, whose hits are the ones IMPS-1521, PE-8 and PE-10 give.
  const scene894 = (frame: Frame) => frame.scene.geometry as never as Parameters<typeof itemAtPointer>[0]
  const middle = (box: Rect | null): { readonly x: number; readonly y: number } => {
    if (box === null) throw new Error('nothing drawn there')
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  }

  it('the pulled assignee label answers GR-11 where it is drawn', () => {
    const scene = sceneOf(wishOf([developmentPhase()], {
      ...viewFrom(day(10)),
      'scheduleCanvasElements.isAssigneeLabelVisible': true,
    }, { assignedTaskUids: [1] }))
    const geometry = pulledScene(scene)
    const at = middle(geometry.tasks[0]!.assigneeLabel)
    expect(at.x).toBeGreaterThan(EDGE)
    expect(itemAtPointer(geometry, at.x, at.y, grabSizesOf())).toEqual({ item: { kind: 'task', taskUid: 1 }, grab: 'GR-11', isPulled: true })
  })

  it('with the assignee label alone pulled, the marker and the name keep their own hits', () => {
    const shown = { 'scheduleCanvasElements.isAssigneeLabelVisible': true }
    const late = [developmentPhase({ start: day(10), actualStart: day(14) })]
    const found = scrolledFrames(late, 9, 120, shown, { assignedTaskUids: [1] })
      .map((frame) => ({ frame, geometry: pulledScene(frame.scene) }))
      .find(({ geometry }) => geometry.tasks[0]!.pulled?.isAssigneePulled === true && geometry.tasks[0]!.pulled.isNamePulled === false)
    expect(found, 'premise: a frame pulls the assignee label alone').not.toBeUndefined()
    const task = found!.geometry.tasks[0]!
    const assignee = middle(task.assigneeLabel)
    expect(itemAtPointer(found!.geometry, assignee.x, assignee.y, grabSizesOf())?.grab).toBe('GR-11')
    const name = middle(task.label)
    expect(itemAtPointer(found!.geometry, name.x, name.y, grabSizesOf())?.isPulled).toBeUndefined()
    const marker = task.marker!.center
    const laid = itemAtPointer(scene894(found!.frame), marker.x, marker.y, grabSizesOf())
    expect(itemAtPointer(found!.geometry, marker.x, marker.y, grabSizesOf())).toEqual(laid)
  })

  it('the box of a pulled name is the text row, not the bounds of the whole label (IMPS-2072)', () => {
    const geometry = pulledScene(sceneOf(wishOf([developmentPhase()], viewFrom(day(10)))))
    const task = geometry.tasks[0]!
    const label = task.label!
    const above = { x: label.x + label.width - 2, y: label.y - 1 }
    expect(itemAtPointer(geometry, above.x, above.y, grabSizesOf())?.isPulled).toBeUndefined()
    expect(itemAtPointer(geometry, above.x, above.y + 2, grabSizesOf())?.isPulled).toBe(true)
  })

  it('a pulled label kept out by IMPS-2039 answers no press', () => {
    const scene = sceneOf(wishOf([
      taskOf({ uid: 1, name: '開発フェーズ', start: day(2), finish: day(10), actualStart: day(2), actualFinish: day(10) }),
      taskOf({ uid: 2, name: '結合試験', start: day(11), finish: day(20), actualStart: day(11), actualFinish: day(20) }),
    ], viewFrom(day(10))))
    const geometry = pulledScene(scene)
    const first = geometry.tasks.find((one) => one.taskUid === 1)!
    expect(first.pulled?.isHidden).toBe(true)
    expect(first.label).toBeNull()
    const y = laidOf(scene, 1).y + laidOf(scene, 1).planHeight / 2
    for (let x = EDGE; x < EDGE + 60; x += 2) expect(itemAtPointer(geometry, x, y, grabSizesOf())?.isPulled).toBeUndefined()
  })

  it('the mark counts with the name for the tool that draws a dependency line (IMPS-1528)', () => {
    const geometry = pulledScene(sceneOf(wishOf([developmentPhase()], viewFrom(day(10)))))
    const mark = geometry.tasks[0]!.pulled!.mark!
    const at = { x: (mark[0]!.x + mark[1]!.x) / 2, y: mark[0]!.y }
    expect(itemAtPointer(geometry, at.x, at.y, grabSizesOf())?.grab).toBe('GR-10')
    expect(dependencyEndAtPointer(geometry, at.x, at.y, null)?.taskUid).toBe(1)
  })

  it('a pulled name in a pinned task group answers too (IMPS-2040)', () => {
    const { layout, geometry, regions } = pinnedPicture()
    const pulled = screenPulledGeometryOf(geometry, layout, regions)
    const at = middle(pulled.tasks.find((one) => one.taskUid === 1)!.label)
    expect(itemAtPointer(pulled, at.x, at.y, grabSizesOf())).toEqual({ item: { kind: 'task', taskUid: 1 }, grab: 'GR-10', isPulled: true })
  })

  it('the frame and its picture pull once: a geometry pulled to the edge comes back as it is', () => {
    const scene = sceneOf(wishOf([developmentPhase()], viewFrom(day(10))))
    const geometry = pulledScene(scene)
    const regions = regionsFromScreen(SCREEN, scene.settings, 0)
    expect(screenPulledGeometryOf(geometry, scene.layout, regions)).toBe(geometry)
    const once = svgFromSchedule(scheduleOf(wishOf([developmentPhase()], viewFrom(day(10)))), scene.settings, scene.layout,
      geometry, regions, scene.selection, 'screen', { themePreference: 'light', guideCursorMode: 'none' })
    expect(once).toBe(scene.svg())
  })
})
