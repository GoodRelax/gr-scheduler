// DFC-699 guard (part 1): FR-016 / T-253 / FR-018 -- the vertical zoom stops at the first zoomY whose tallest drawn band fills the Task Group Lanes, also when that band belongs to a task group only a deeper detail level draws.

import { afterEach, describe, expect, it } from 'vitest'

import type { FrameValues } from '../../src/framework/single-html-shell/frame-loop'
import { keyOf, REQUIREMENTS, taskGroupDocument, shell, taskOf, type ShellBench } from '../unit/cr-541-stage'

// Spec: FR-016
const FR_016_FIRST_BAND_THAT_FILLS =
  '`GRS` は、縦軸（`zoomY`）の帯の側の上限を、いちばん高いタスクグループの帯の高さが初めて `Task Group Lanes` の高さ以上になった倍率にすること（表 T-253 の手順が調べるどの倍率も含まないほど狭い区間は見落としてよい）。'
// Spec: FR-018
const FR_018_DEEPER_TASK_GROUPS_BY_ZOOM = 'グループ'

const ROOT = 'task-group-root'
const DEEP = 'task-group-deep'
// Why: the alpha zoomY 0.02 drew the first detail level alone; the beta holds that as ratio 1 at depth 1 (JDG-3293, JDG-3697).
const START_VERTICAL_ZOOM = { ratio: 1, automaticallyShownDepth: 1 }
const PRESS_LIMIT = 200
const STACKED_TASKS = 36
const ROOT_TASK_UID = 100
// Why: T-253 searches to a tolerance, so the last press may creep a hair past the first zoomY that fills.
const FIRST_FILL_SLACK = 1.01

const benches: ShellBench[] = []
afterEach(() => {
  for (const one of benches.splice(0)) one.restore()
})

const frameOf = (built: ShellBench): FrameValues => {
  const frame = built.loop.current()
  if (frame === null) throw new Error('premise: a frame was drawn')
  return frame
}

// Spec: T-253
const deepTaskGroupBench = (): ShellBench => {
  const stacked = Array.from({ length: STACKED_TASKS }, (_unused, index) => taskOf(index + 1, { grs: { taskGroupId: DEEP } }))
  const tasks = [...stacked, taskOf(ROOT_TASK_UID, { grs: { taskGroupId: ROOT } })]
  const rows = [
    { id: ROOT, parentId: null },
    { id: DEEP, parentId: ROOT },
  ]
  const built = shell(taskGroupDocument(rows, { verticalZoom: START_VERTICAL_ZOOM }, { tasks }))
  benches.push(built)
  return built
}

const zoomYOf = (built: ShellBench): number => Number(built.loop.document().documentSettings?.verticalZoom?.ratio)
// Why: a beta zoom-in steps the shown depth first and the ratio after (FR-018), so a press moves one or the other.
const zoomPlaceOf = (built: ShellBench): string => JSON.stringify(built.loop.document().documentSettings?.verticalZoom ?? null)
const tallestBandOf = (built: ShellBench): number => Math.max(...frameOf(built).layout.taskGroups.map((taskGroup) => taskGroup.height))
const isDrawn = (built: ShellBench, taskGroupId: string): boolean =>
  frameOf(built).layout.taskGroups.some((taskGroup) => taskGroup.taskGroupId === taskGroupId)

// Spec: SK-16a
const stopsUpToTheEnd = (built: ShellBench): { readonly zoomY: number; readonly band: number }[] => {
  const stops = [{ zoomY: zoomYOf(built), band: tallestBandOf(built) }]
  for (let press = 0, previous = ''; press < PRESS_LIMIT && zoomPlaceOf(built) !== previous; press++) {
    previous = zoomPlaceOf(built)
    built.send(keyOf('+', { alt: true }))
    if (zoomPlaceOf(built) !== previous) stops.push({ zoomY: zoomYOf(built), band: tallestBandOf(built) })
  }
  return stops
}

describe('DFC-699 -- the manuscript still holds the rule this case presses', () => {
  it('FR-016 still gives the ceiling as the first band that fills the Task Group Lanes, and FR-018 still lets the detail level drop deeper task groups', () => {
    expect(REQUIREMENTS).toContain(FR_016_FIRST_BAND_THAT_FILLS)
    expect(REQUIREMENTS).toContain(FR_018_DEEPER_TASK_GROUPS_BY_ZOOM)
  })
})

describe('DFC-699 / FR-016, T-253, FR-018 -- the ceiling is found among the task groups each zoomY draws', () => {
  it('premise: the deep task group is not drawn at the first zoomY and the tallest band is short of the Task Group Lanes', () => {
    const built = deepTaskGroupBench()
    expect(isDrawn(built, ROOT)).toBe(true)
    expect(isDrawn(built, DEEP), 'FR-018: the deeper task group waits for a closer zoom').toBe(false)
    expect(tallestBandOf(built)).toBeLessThan(frameOf(built).regions.taskGroupArea.height)
  })

  // Spec: IMPS-1477
  it('the vertical zoom stops where the tallest band first fills the Task Group Lanes, not at a later zoomY', () => {
    const built = deepTaskGroupBench()
    const height = frameOf(built).regions.taskGroupArea.height
    const stops = stopsUpToTheEnd(built)
    const last = stops[stops.length - 1]
    expect(last?.band, 'FR-016: the zoom reaches the first band that fills the Task Group Lanes').toBeGreaterThanOrEqual(height - 1)
    const firstFill = stops.find((one) => one.band >= height - 1)
    expect(isDrawn(built, DEEP), 'premise: the deep task group came into the picture on the way').toBe(true)
    expect(last?.zoomY, 'FR-016: the ceiling is the first zoomY that fills').toBeLessThanOrEqual((firstFill?.zoomY ?? 0) * FIRST_FILL_SLACK)
  })
})
