// File: t-038-layout-stage: Test helper: one Task Group of hand-built Tasks, laid out and drawn through the public layout and geometry entries.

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
  type DrawnGeometry,
  type TaskGeometry,
} from '../../src/entity/layout-engine/schedule-geometry/schedule-geometry'
import {
  layoutFromSchedule,
  type LayoutInView,
  type TaskPlacement,
} from '../../src/entity/layout-engine/schedule-layout/schedule-layout'
import { actualToPlannedDurationPercentCounterOf } from '../../src/use-case/edit-document/actual-to-planned-duration-percent'
import { regionsFromScreen } from '../../src/entity/layout-engine/screen-regions/screen-regions'
import { bare, specTable } from './spec-table'

export const GROUP = '00000000-0000-4000-8000-000000000001'

// Why: the value column of each settings table, by position after the row ID: T-201 4th, the others 2nd.
const VALUE_COLUMN = { 'T-201': 3, 'T-205': 1, 'T-206': 1, 'T-207': 1 } as const

// Why: a setting row read at run time from its table, so the expectation follows the spec.
export function settingNumber(table: keyof typeof VALUE_COLUMN, id: string): number {
  const row = specTable(table).rows.find((one) => one.id === id)
  if (row === undefined) throw new Error(`table ${table} has no row ${id}`)
  const cell = row.cells[VALUE_COLUMN[table]] ?? ''
  const found = /-?\d+(?:\.\d+)?/.exec(bare(cell).replace(/`/g, ''))
  const value = Number(found?.[0] ?? '')
  if (!Number.isFinite(value)) throw new Error(`no number in ${table} ${id}: ${JSON.stringify(cell)}`)
  return value
}

export const day = (d: number): string => {
  const at = new Date(Date.UTC(2026, 2, 1) + (d - 1) * 86400000)
  return `${at.toISOString().slice(0, 10)}T00:00:00`
}

const EVERY_DAY_WORKED = {
  uid: 1,
  name: 'every day worked',
  isBaseCalendar: true,
  weekDays: [1, 2, 3, 4, 5, 6, 7].map((dayType) => ({ dayType, dayWorking: true })),
} as unknown as Calendar

export interface TaskSeed {
  readonly uid: number
  readonly start: number
  readonly finish: number
  readonly name?: string
  readonly shape?: 'rectangle' | 'chevron' | 'arrow' | 'dumbbell'
  readonly milestone?: boolean
  readonly milestoneShape?: string
  readonly extra?: Readonly<Record<string, unknown>>
  readonly grsExtra?: Readonly<Record<string, unknown>>
}

export function taskOf(seed: TaskSeed): Task {
  return {
    uid: seed.uid,
    ...(seed.name === undefined ? {} : { name: seed.name }),
    start: day(seed.start),
    finish: day(seed.finish),
    ...(seed.milestone === true ? { milestone: true } : {}),
    ...(seed.extra ?? {}),
    grs: {
      ...(seed.grsExtra ?? {}),
      style: {
        ...blankTaskStyle(seed.milestone === true),
        ...(seed.shape === undefined ? {} : { taskShape: seed.shape }),
        ...(seed.milestoneShape === undefined ? {} : { milestoneShape: seed.milestoneShape }),
      },
      taskGroupId: GROUP,
    },
  } as unknown as Task
}

export function scheduleOf(
  tasks: readonly TaskSeed[],
  more: Readonly<Record<string, unknown>> = {},
): ScheduleData {
  return {
    scheduleDataTimeZone: { utcOffset: '+00:00' },
    highestIssuedUid: 1000,
    project: { startDate: day(1), calendarUid: EVERY_DAY_WORKED.uid },
    calendars: [EVERY_DAY_WORKED],
    tasks: tasks.map(taskOf),
    taskGroups: [{ id: GROUP, name: 'g1', siblingIndex: 0 } as unknown as TaskGroup],
    ...more,
  } as unknown as ScheduleData
}

export function settingsOf(over: Readonly<Record<string, unknown>> = {}): DocumentSettings {
  const out: Record<string, unknown> = {}
  const merged = {
    ...SETTINGS_DEFAULTS,
    dayWidthPx: 20,
    taskPlacementDirection: 'topToBottom',
    scrollPosition: {
      type: 'fixed',
      leftEdgeDay: '2026-02-20',
      leftEdgeDayOffsetPercent: 0,
      topEdgeTaskGroupId: GROUP,
      topEdgeTaskGroupOffsetPercent: 0,
    },
    ...over,
  }
  for (const [key, value] of Object.entries(merged)) {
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

const SCREEN = { width: 1600, height: 900, appHeaderHeight: 48, scrollbarThickness: 8, propertiesPanelWidthPx: 0 }

export interface Stage {
  readonly layout: LayoutInView
  readonly geometry: DrawnGeometry
  placed(uid: number): TaskPlacement
  drawn(uid: number): TaskGeometry
}

export function stageOf(
  schedule: ScheduleData,
  over: Readonly<Record<string, unknown>> = {},
  selection: Selection = emptySelection(),
): Stage {
  const settings = settingsOf(over)
  const regions = regionsFromScreen(SCREEN, settings, 0)
  // Why: the screen hands the layout the UF-75 reader, so the Actual to Planned Duration Label shows its percent.
  const layout = layoutFromSchedule(schedule, settings, regions, undefined, undefined, null, actualToPlannedDurationPercentCounterOf(schedule))
  const geometry = geometryFromLayout(schedule, settings, layout, regions, selection, null)
  return {
    layout,
    geometry,
    placed(uid) {
      const found = layout.placements.find((one) => one.taskUid === uid)
      if (found === undefined) throw new Error(`premise: task ${uid} is laid out`)
      return found
    },
    drawn(uid) {
      const found = geometry.tasks.find((one) => one.taskUid === uid)
      if (found === undefined) throw new Error(`premise: task ${uid} is drawn`)
      return found
    },
  }
}
