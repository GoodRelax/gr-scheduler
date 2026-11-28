// DFC-615 spec-only cases: T-023 MK-5 -- Ctrl + Shift + wheel scrolls sideways only; the task group the view starts at, and the part of it, stay put at every display scale.

import { afterEach, describe, expect, it } from 'vitest'

import type { HumanInput } from '../../src/adapter/input-command-translator/input-command-translator'
import { DISPLAY_SCALE_STEPS } from '../fixtures/display-scale'
import { REQUIREMENTS, taskGroupDocument, shell, type TaskGroupSeed, type ShellBench } from '../unit/cr-541-stage'

// Spec: MK-5
const MK_5_ROW = '| MK-5 | Ctrl ＋ Shift ＋ ホイール | 横スクロール | — |'

const TASK_GROUP_COUNT = 60
const SEATED_TASK_GROUP = 'task-group-20'
const SEATED_TASK_GROUP_PART_PERCENT = 30
const NOTCHES = 12

const benches: ShellBench[] = []
afterEach(() => {
  for (const one of benches.splice(0)) one.restore()
})

const rows = (): TaskGroupSeed[] =>
  Array.from({ length: TASK_GROUP_COUNT }, (_unused, index) => ({ id: `task-group-${index + 1}`, parentId: null }))

// Why: the vertical zoom is a ratio of 1 or more with the depth GRS shows (JDG-3293, JDG-3697); the alpha zoomY below
// 1 (a coarser level of detail) is a ratio of 1 that shows one level.
const VERTICAL_ZOOMS = [
  { name: 'ratio 1', verticalZoom: { ratio: 1 } },
  { name: 'ratio 1, one level shown', verticalZoom: { ratio: 1, automaticallyShownDepth: 1 } },
  { name: 'ratio 2.5', verticalZoom: { ratio: 2.5 } },
] as const

const bench = (displayScaleRatio: number, verticalZoom: Readonly<Record<string, number>>): ShellBench => {
  const built = shell(
    taskGroupDocument(rows(), {
      displayScaleRatio,
      verticalZoom,
      scrollPosition: {
        type: 'fixed',
        leftEdgeDay: '2026-04-01',
        leftEdgeDayOffsetPercent: 0,
        topEdgeTaskGroupId: SEATED_TASK_GROUP,
        topEdgeTaskGroupOffsetPercent: SEATED_TASK_GROUP_PART_PERCENT,
      },
    }),
  )
  benches.push(built)
  return built
}

const sidewaysWheel = (built: ShellBench, direction: 1 | -1): HumanInput => {
  const area = built.loop.current()?.regions.taskGroupArea
  if (area === undefined) throw new Error('premise: a frame was drawn')
  return {
    kind: 'wheel',
    x: area.x + area.width / 2,
    y: area.y + area.height / 2,
    modifiers: { ctrl: true, shift: true, alt: false, meta: false },
    notches: direction,
    scrollPx: { x: 0, y: direction * 100 },
  }
}

const scrollOf = (built: ShellBench) =>
  (built.loop.document().documentSettings?.scrollPosition ?? {}) as unknown as Record<string, unknown>

describe('DFC-615 premise -- the clause these cases press still stands', () => {
  it(MK_5_ROW, () => {
    expect(REQUIREMENTS).toContain(MK_5_ROW)
  })
})

describe('T-023 MK-5 -- a sideways scroll leaves the task group anchor where it was', () => {
  it.each(DISPLAY_SCALE_STEPS.flatMap((scale) => VERTICAL_ZOOMS.map((zoom) => [scale, zoom.name, zoom.verticalZoom] as const)))(
    'display scale %d, vertical zoom %s: every notch moves the date and none moves the task group or the place inside it',
    (scale, _zoomName, verticalZoom) => {
      const built = bench(scale, verticalZoom)
      const start = { ...scrollOf(built) }
      const seen = new Set<unknown>()
      for (const direction of [1, -1] as const) {
        for (let notch = 0; notch < NOTCHES; notch++) {
          built.send(sidewaysWheel(built, direction))
          const now = scrollOf(built)
          expect(now['topEdgeTaskGroupId'], MK_5_ROW).toBe(start['topEdgeTaskGroupId'])
          expect(now['topEdgeTaskGroupOffsetPercent'], MK_5_ROW).toBe(start['topEdgeTaskGroupOffsetPercent'])
          seen.add(`${String(now['leftEdgeDay'])}/${String(now['leftEdgeDayOffsetPercent'])}`)
        }
      }
      expect(seen.size, 'premise: the sideways scroll moved the view across').toBeGreaterThan(1)
    },
  )
})
