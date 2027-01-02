// File: dfc-697-a-display-scale-step-keeps-the-task-group-area-middle.contract.test: Guard cases for DFC-697: a display scale step holds the date and the task group at the Task Group Lanes middle.

import { afterEach, describe, expect, it } from 'vitest'

import type { FrameValues } from '../../src/framework/single-html-shell/frame-loop'
import { serialOf } from '../../src/entity/layout-engine/schedule-layout/time-axis'
import { DEFAULT_DISPLAY_SCALE, DISPLAY_SCALE_STEPS } from '../fixtures/display-scale'
import { keyOf, REQUIREMENTS, taskGroupDocument, shell, type TaskGroupSeed, type ShellBench } from '../unit/cr-541-stage'

// Spec: FR-039
const FR_039_HOLD_THE_MIDDLE =
  '表示の倍率が変わったとき、`GRS` は、`Task Group Lanes` の横の中点が指す日付と、縦の中点が指すタスクグループを動かさないこと。'

const TASK_GROUP_COUNT = 60
const SEATED_TASK_GROUP = 'task-group-20'
const SEATED_TASK_GROUP_PART = 0.3
const SEATED_DAY_PART = 0.25
// Why: a millionth of a day or of a task group is float noise from the anchor round trip,
// while every mutation the traps name moves the middle by whole px.
const DIGITS = 6

const benches: ShellBench[] = []
afterEach(() => {
  for (const one of benches.splice(0)) one.restore()
})

const rows = (): TaskGroupSeed[] =>
  Array.from({ length: TASK_GROUP_COUNT }, (_unused, index) => ({ id: `task-group-${index + 1}`, parentId: null }))

const bench = (displayScaleRatio: number): ShellBench => {
  const built = shell(
    taskGroupDocument(rows(), {
      displayScaleRatio,
      scrollPosition: {
        type: 'fixed',
        leftEdgeDay: '2026-04-01',
        leftEdgeDayOffsetPercent: SEATED_DAY_PART * 100,
        topEdgeTaskGroupId: SEATED_TASK_GROUP,
        topEdgeTaskGroupOffsetPercent: SEATED_TASK_GROUP_PART * 100,
      },
    }),
  )
  benches.push(built)
  return built
}

const frameOf = (built: ShellBench): FrameValues => {
  const frame = built.loop.current()
  if (frame === null) throw new Error('premise: a frame was drawn')
  return frame
}

/** @purity pure */
function daySerialAt(frame: FrameValues, x: number): number {
  const origin = frame.layout.originDay
  if (origin === null) throw new Error('premise: the picture has an origin day')
  return serialOf(origin) + (x - frame.layout.originX) / frame.layout.pxPerDay
}

/** @purity pure */
function taskGroupPartAt(frame: FrameValues, y: number): { readonly taskGroupId: string; readonly part: number } {
  const scrolling = frame.layout.taskGroups.filter((taskGroup) => taskGroup.isPinned !== true)
  for (let at = 0; at < scrolling.length; at++) {
    const taskGroup = scrolling[at]!
    const below = scrolling[at + 1]
    const slab = below === undefined ? taskGroup.height : below.y - taskGroup.y
    if (y >= taskGroup.y && y < taskGroup.y + slab) return { taskGroupId: taskGroup.taskGroupId, part: (y - taskGroup.y) / slab }
  }
  throw new Error(`premise: a scrolling task group stands at y ${y}`)
}

const middleOf = (frame: FrameValues) => {
  const area = frame.regions.taskGroupLanes
  return {
    day: daySerialAt(frame, area.x + area.width / 2),
    row: taskGroupPartAt(frame, area.y + area.height / 2),
  }
}

const SK_22 = keyOf('+', { isCtrlPressed: true, isShiftPressed: true })
const SK_23 = keyOf('-', { isCtrlPressed: true, isShiftPressed: true })
const LOWEST = DISPLAY_SCALE_STEPS[0]!
const HIGHEST = DISPLAY_SCALE_STEPS[DISPLAY_SCALE_STEPS.length - 1]!

describe('DFC-697 / FR-039 -- the manuscript still holds the rule these cases press', () => {
  it(FR_039_HOLD_THE_MIDDLE, () => {
    expect(REQUIREMENTS).toContain(FR_039_HOLD_THE_MIDDLE)
  })
})

describe('DFC-697 / FR-039, DS-1, DS-9, S-234 -- the middle of the Task Group Lanes holds its date and its task group', () => {
  // Spec: IMPS-1255
  it.each([
    ['SK-22 from the default step', DEFAULT_DISPLAY_SCALE, SK_22, true],
    ['SK-23 from the default step', DEFAULT_DISPLAY_SCALE, SK_23, true],
    // Why: at the lowest step the panel stands on the head run's floor (IMPS-1253, CR-916), so its width holds.
    ['SK-22 from the lowest step', LOWEST, SK_22, false],
    ['SK-23 from the highest step', HIGHEST, SK_23, true],
  ] as const)('%s', (_name, start, press, isPanelWidthMoved) => {
    const built = bench(start)
    const before = frameOf(built)
    const held = middleOf(before)
    built.send(press)
    const after = frameOf(built)
    expect(built.loop.document().documentSettings?.displayScaleRatio, 'premise: the press moved the step').not.toBe(start)
    const widthMoved = after.regions.taskGroupLanes.width !== before.regions.taskGroupLanes.width
    expect(widthMoved, 'premise: DS-9 moved the Task Group Lanes width unless the floor holds the panel').toBe(isPanelWidthMoved)
    expect(after.regions.taskGroupLanes.y, 'premise: DS-1 moved the Task Group Lanes top').not.toBe(before.regions.taskGroupLanes.y)
    const landed = middleOf(after)
    expect(landed.day, `${FR_039_HOLD_THE_MIDDLE} -- the date`).toBeCloseTo(held.day, DIGITS)
    expect(landed.row.taskGroupId, `${FR_039_HOLD_THE_MIDDLE} -- the task group`).toBe(held.row.taskGroupId)
    expect(landed.row.part, `${FR_039_HOLD_THE_MIDDLE} -- the place inside the task group`).toBeCloseTo(held.row.part, DIGITS)
  })
})
