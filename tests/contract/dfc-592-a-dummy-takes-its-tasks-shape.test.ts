// File: dfc-592-a-dummy-takes-its-tasks-shape.test: contract cases that a dummy is drawn in the same figure as a 1-working-day actual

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
  type TaskStyle,
} from '../../src/entity/document-model/schedule/schedule'
import { emptySelection } from '../../src/entity/document-model/selection/selection'
import { geometryFromLayout } from '../../src/entity/layout-engine/schedule-geometry/schedule-geometry'
import { layoutFromSchedule } from '../../src/entity/layout-engine/schedule-layout/schedule-layout'
import { regionsFromScreen } from '../../src/entity/layout-engine/screen-regions/screen-regions'
import { svgFromSchedule } from '../../src/adapter/svg-renderer/svg-renderer'

// Spec: S-75
const DAY_WIDTH_AT_ZOOM_ONE = SETTINGS_DEFAULTS['dayWidthPx'] as number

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
  weekDays: ([1, 2, 3, 4, 5, 6, 7] as const).map((dayType) => ({ dayType, dayWorking: true })),
} as Calendar

type TaskShape = NonNullable<TaskStyle['taskShape']>

const task = (over: Readonly<Record<string, unknown>>, taskShape: TaskShape): Task =>
  ({
    uid: 1,
    ...over,
    grs: { style: { ...blankTaskStyle(false), taskShape }, taskGroupId: 'g1' },
  }) as unknown as Task

const scheduleOf = (one: Task): ScheduleData =>
  ({
    scheduleDataTimeZone: { utcOffset: '+00:00' },
    highestIssuedUid: 1000,
    project: { startDate: '2026-03-01T00:00:00', calendarUid: EVERY_DAY_WORKED.uid },
    calendars: [EVERY_DAY_WORKED],
    tasks: [one],
    taskGroups: [{ id: 'g1', name: 'g1', siblingIndex: 0, style: { color: { type: 'theme' } } }],
  }) as unknown as ScheduleData

const SCREEN = { width: 1280, height: 800, appHeaderHeight: 48, scrollbarThickness: 8, propertiesPanelWidthPx: 0 }

const day = (d: number): string => `2026-03-${String(d).padStart(2, '0')}T00:00:00`

const draw = (schedule: ScheduleData): string => {
  const settings = settingsOf({
    dayWidthPx: 3 * DAY_WIDTH_AT_ZOOM_ONE,
    scrollPosition: {
      type: 'fixed',
      leftEdgeDay: day(1).slice(0, 10),
      leftEdgeDayOffsetPercent: 0,
      topEdgeTaskGroupId: 'g1',
      topEdgeTaskGroupOffsetPercent: 0,
    },
    taskPlacementDirection: 'topToBottom',
  })
  const regions = regionsFromScreen(SCREEN, settings, 0)
  const layout = layoutFromSchedule(schedule, settings, regions)
  const geometry = geometryFromLayout(schedule, settings, layout, regions, emptySelection(), null)
  return svgFromSchedule(schedule, settings, layout, geometry, regions, emptySelection(), 'screen', { themePreference: 'light', guideCursorMode: 'none' })
}

const notStarted = (taskShape: TaskShape): string =>
  draw(scheduleOf(task({ start: day(4), finish: day(14) }, taskShape)))

const oneWorkingDayActual = (taskShape: TaskShape): string =>
  draw(
    scheduleOf(
      task({
        start: day(4),
        finish: day(14),
        actualStart: day(6),
        actualFinish: day(6),
        percentComplete: 100,
      }, taskShape),
    ),
  )

const signatureOf = (svg: string, figure: string): readonly string[] =>
  [...svg.matchAll(/<([a-zA-Z][\w-]*)\b[^>]*>/g)]
    .filter((hit) => hit[1] !== 'g' && hit[0].includes(`data-figure="${figure}"`))
    .map((hit) => {
      const points = /\spoints="([^"]*)"/.exec(hit[0])
      return points === null
        ? (hit[1] as string)
        : `${hit[1] as string}/${(points[1] as string).trim().split(/\s+/).length}`
    })

const SHAPES = [
  { row: 'SH-1', taskShape: 'rectangle' },
  { row: 'SH-2', taskShape: 'chevron' },
  { row: 'SH-3', taskShape: 'arrow' },
  { row: 'SH-4', taskShape: 'dumbbell' },
] as const

describe('T-240 DM-4: ⭐ 印は、長さ 1 稼働日の実績と同じ形で描くこと（MUST）', () => {
  for (const { row, taskShape } of SHAPES) {
    it(`T-012 ${row} (${taskShape}): the dummy is the same figure as a 1-working-day actual`, () => {
      const actual = signatureOf(oneWorkingDayActual(taskShape), 'task-1-actual')
      const dummy = signatureOf(notStarted(taskShape), 'task-1-dummies')
      expect(actual.length, `${row}: a 1-working-day actual is drawn`).toBeGreaterThan(0)
      expect(dummy.length, `${row}: T-240 DM-2 one dummy mark is drawn`).toBeGreaterThan(0)
      expect(dummy, `T-240 DM-4 for T-012 ${row}`).toEqual(actual)
    })
  }
})
