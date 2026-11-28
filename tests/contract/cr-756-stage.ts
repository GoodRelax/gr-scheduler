// CR-756 spec-only stage: the manuscript, a document with timed plans on the default calendar, and a frame loop.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import type { Document } from '../../src/entity/document-model/document/document'
import { blankTaskStyle, type Task } from '../../src/entity/document-model/schedule/schedule'
import type { DummyGeometry } from '../../src/entity/layout-engine/schedule-geometry/schedule-geometry'
import { drawnTask, frameOf, planBox, stage, type Stage } from '../unit/cr-430-stage'
import { specTable, unbroken } from './spec-table'

export type Loose = Record<string, any>

export const REQUIREMENTS = unbroken(
  readRepoFile(join(process.cwd(), 'docs', 'spec', '01-04-requirements.md'), 'utf8').replace(/\r\n/g, '\n'),
)

const TEMPLATE = JSON.parse(
  readRepoFile(join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'), 'utf8'),
) as Loose

// Spec: T-206, S-585
export function settingsRowDefault(id: string): number {
  const row = specTable('T-206').rows.find((one) => one.id === id)
  if (row === undefined) throw new Error(`table T-206 has no row ${id}`)
  const found = /\d+(?:\.\d+)?/.exec(row.cells[1] ?? '')
  if (found === null) throw new Error(`table T-206 row ${id} states no number: ${row.cells[1] ?? ''}`)
  return Number(found[0])
}

export const S_585_MINUTES = settingsRowDefault('S-585')
export const S_180_PX = settingsRowDefault('S-180')
export const MINUTES_PER_DAY = 24 * 60

export const TIMED_UID = 1
export const TIMED_MILESTONE_UID = 2
// Why: an 08:00 plan start is the ruler every other x is read against (RV-6).
export const RULER_UID = 3

export const PLAN_START = '2026-04-06T10:30:00'
export const MILESTONE_AT = '2026-04-06T15:00:00'
const RULER_START = '2026-04-06T08:00:00'

// Why: beta writes no null column -- an absent value is an absent key (JDG-3309).
const task = (over: Partial<Task> & { readonly uid: number }): Task =>
  ({
    name: `task ${String(over.uid)}`,
    siblingIndex: over.uid,
    percentComplete: 0,
    ...over,
  }) as unknown as Task

// Why: beta keeps a task's task group and look on the task (grs.taskGroupId, grs.style; RN-092, RN-094).
const TASKS = (rows: readonly string[]): readonly Task[] => [
  task({ uid: TIMED_UID, start: PLAN_START, finish: '2026-04-10T17:00:00', grs: { style: blankTaskStyle(false), taskGroupId: rows[0]! } }),
  task({
    uid: TIMED_MILESTONE_UID,
    start: MILESTONE_AT,
    finish: MILESTONE_AT,
    milestone: true,
    grs: { style: blankTaskStyle(true), taskGroupId: rows[1]! },
  }),
  task({ uid: RULER_UID, start: RULER_START, finish: '2026-04-10T17:00:00', grs: { style: blankTaskStyle(false), taskGroupId: rows[2]! } }),
]

const UIDS = [TIMED_UID, TIMED_MILESTONE_UID, RULER_UID] as const

// Spec: S-580, FR-054, FR-158
export function documentOf(options: {
  readonly isTimeOfDayVisible: boolean
  readonly pxPerDay: number
  readonly scrollDate?: string
}): Document {
  const template = structuredClone(TEMPLATE)
  const rows = UIDS.map((uid) => `75600000-0000-4000-8000-${String(uid).padStart(12, '0')}`)
  const tasks = TASKS(rows)
  const settings = template['documentSettings'] as Loose
  const { statusDate: _statusDate, ...project } = template['scheduleData'].project as Loose
  return {
    '$schema': template['$schema'],
    schemaVersionUtc: template['schemaVersionUtc'],
    documentStamp: template['documentStamp'],
    documentSettings: {
      ...settings,
      isTimeOfDayVisible: options.isTimeOfDayVisible,
      scheduleCanvasElements: {
        ...settings['scheduleCanvasElements'],
        isProgressStatusMarkVisible: true, // Spec: S-63
        isActualBarVisible: true, // Spec: S-228
      },
      scrollPosition: {
        type: 'fixed',
        leftEdgeDay: (options.scrollDate ?? '2026-04-06').slice(0, 10),
        leftEdgeDayOffsetPercent: 0,
        topEdgeTaskGroupId: rows[0],
        topEdgeTaskGroupOffsetPercent: 0,
      },
      // Why: FR-017 and FR-039 -- the drawn day width is the stored dayWidthPx times displayScaleRatio, so pxPerDay is the drawn one.
      dayWidthPx: options.pxPerDay / (settings['displayScaleRatio'] as number),
    },
    scheduleData: {
      scheduleDataTimeZone: template['scheduleData'].scheduleDataTimeZone,
      highestIssuedUid: 100,
      project,
      calendars: template['scheduleData'].calendars,
      tasks,
      taskGroups: rows.map((id, siblingIndex) => ({
        id,
        name: `row ${String(siblingIndex)}`,
        siblingIndex,
        showMode: 'automatic',
      })),
    },
  } as unknown as Document
}

export function stageOf(options: Parameters<typeof documentOf>[0]): Stage {
  return stage(documentOf(options))
}

export function dummiesOf(one: Stage, uid: number): readonly DummyGeometry[] {
  return drawnTask(one.loop, uid).dummies
}

// Spec: DM-2
export function inkOf(one: Stage, uid: number): { readonly x: number; readonly width: number; readonly y: number; readonly height: number } {
  const [first] = dummiesOf(one, uid)
  if (first === undefined) throw new Error(`Task ${String(uid)} draws no dummy`)
  return first.ink
}

export function pxPerDayOf(one: Stage): number {
  return frameOf(one.loop).pxPerDay
}

// Spec: RV-6, FR-017
export function xOfInstant(one: Stage, iso: string): number {
  const ruler = planBox(one.loop, RULER_UID).x0
  const minutes = (Date.parse(`${iso}Z`) - Date.parse(`${RULER_START}Z`)) / 60_000
  return ruler + (minutes / MINUTES_PER_DAY) * pxPerDayOf(one)
}

// Spec: T-350
export function minuteOf(text: string | null | undefined): string | null {
  return text === null || text === undefined ? null : text.slice(0, 16)
}
