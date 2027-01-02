// File: dfc-1015-fr-019-a-hidden-end-task-group-shrinks-the-frame.test: DFC-1015: the highlight box draws around the task groups the screen shows, so hiding an end task group shrinks it (FR-019, UC-008 4a).

import { describe, expect, it } from 'vitest'

import { SETTINGS_DEFAULTS } from '../../src/entity/document-model/document-settings/document-settings'
import type { ScheduleData } from '../../src/entity/document-model/schedule/schedule'
import { emptySelection } from '../../src/entity/document-model/selection/selection'
import { geometryFromLayout } from '../../src/entity/layout-engine/schedule-geometry/schedule-geometry'
import { layoutFromSchedule } from '../../src/entity/layout-engine/schedule-layout/schedule-layout'
import { regionsFromScreen } from '../../src/entity/layout-engine/screen-regions/screen-regions'
import { SCREEN, day, scheduleOf, taskOf } from '../unit/cr-430-cross-section-scene'

const GROUPS = ['ga', 'gb', 'gc', 'gd', 'ge'] as const
type GroupId = (typeof GROUPS)[number]

const TASKS = GROUPS.map((_, index) => taskOf({ uid: index + 1, name: `task ${index + 1}`, start: day(3), finish: day(9) }))

const BOX = {
  id: 'h1',
  style: { fill: { color: { type: 'theme' }, opacityPercent: 50 }, stroke: { color: { type: 'theme' }, widthPx: 1 } },
  firstDay: '2026-03-02',
  lastDay: '2026-03-12',
  firstTaskGroupId: 'gb',
  lastTaskGroupId: 'gd',
}

interface Frame {
  readonly y: number
  readonly height: number
}

interface TaskGroupAt {
  readonly taskGroupId: string
  readonly y: number
  readonly height: number
}

const sceneWith = (hidden: readonly GroupId[], box: Readonly<Record<string, unknown>> = BOX) => {
  const base = scheduleOf({ tasks: TASKS, highlightBoxes: [box] })
  const schedule = {
    ...base,
    tasks: (base.tasks ?? []).map((one, index) => ({ ...one, grs: { ...one.grs, taskGroupId: GROUPS[index] } })),
    taskGroups: GROUPS.map((id, siblingIndex) => ({
      id,
      name: id,
      siblingIndex,
      ...(hidden.includes(id) ? { showMode: 'hidden' } : {}),
    })),
  } as unknown as ScheduleData
  const settings = {
    ...SETTINGS_DEFAULTS,
    dayWidthPx: 3.75 * 8,
    scrollPosition: { type: 'fixed', leftEdgeDay: day(1).slice(0, 10), leftEdgeDayOffsetPercent: 0, topEdgeTaskGroupId: GROUPS[0], topEdgeTaskGroupOffsetPercent: 0 },
    taskPlacementDirection: 'topToBottom',
  } as unknown as Parameters<typeof layoutFromSchedule>[1]
  const regions = regionsFromScreen(SCREEN, settings, 0)
  const layout = layoutFromSchedule(schedule, settings, regions)
  const geometry = geometryFromLayout(schedule, settings, layout, regions, emptySelection(), null)
  const rows = (layout as unknown as { taskGroups: readonly TaskGroupAt[] }).taskGroups
  const frames = (geometry as unknown as { highlightBoxes: readonly { box: Frame }[] }).highlightBoxes
  const rowOf = (id: GroupId): TaskGroupAt => {
    const found = rows.find((one) => one.taskGroupId === id)
    if (found === undefined) throw new Error(`task group ${id} is not drawn`)
    return found
  }
  return { rowOf, frame: frames[0]?.box, rows }
}

describe('DFC-1015: the frame closes round the task groups the screen shows (FR-019, UC-008 4a)', () => {
  it('FR-019 premise: with every task group shown the frame spans the stored top to the stored bottom task group', () => {
    const shown = sceneWith([])
    expect(shown.frame?.y).toBeCloseTo(shown.rowOf('gb').y, 3)
    const bottom = shown.rowOf('gd')
    expect((shown.frame?.y ?? 0) + (shown.frame?.height ?? 0)).toBeCloseTo(bottom.y + bottom.height, 3)
  })

  // Spec: IMPS-838
  it('FR-019 hiding the bottom end task group ends the frame at the last shown task group of the range (DFC-1015)', () => {
    const hidden = sceneWith(['gd'])
    const last = hidden.rowOf('gc')
    expect((hidden.frame?.y ?? 0) + (hidden.frame?.height ?? 0)).toBeCloseTo(last.y + last.height, 3)
  })

  it('FR-019 hiding the bottom end task group makes the frame shorter, never taller (DFC-1015)', () => {
    expect(sceneWith(['gd']).frame?.height).toBeLessThan(sceneWith([]).frame?.height ?? 0)
  })

  it('FR-019 hiding the top end task group starts the frame at the first shown task group of the range (DFC-1015)', () => {
    const hidden = sceneWith(['gb'])
    expect(hidden.frame?.y).toBeCloseTo(hidden.rowOf('gc').y, 3)
  })

  it('FR-019 the frame never reaches a task group outside the shown screen task groups (DFC-1015)', () => {
    const hidden = sceneWith(['gd'])
    const bottomOfScreen = Math.max(...hidden.rows.map((one) => one.y + one.height))
    expect((hidden.frame?.y ?? 0) + (hidden.frame?.height ?? 0)).toBeLessThanOrEqual(bottomOfScreen + 1e-6)
  })
})
