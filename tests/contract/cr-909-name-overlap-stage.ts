// Test helper: CR-909 scenes of one Task Group, laid out and drawn, and the boxes FR-383 keeps a name clear of.

import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

import { SETTINGS_DEFAULTS, type DocumentSettings } from '../../src/entity/document-model/document-settings/document-settings'
import { blankTaskStyle, type ScheduleData, type Task } from '../../src/entity/document-model/schedule/schedule'
import { emptySelection } from '../../src/entity/document-model/selection/selection'
import { screenPulledGeometryOf } from '../../src/adapter/svg-renderer/svg-renderer'
import {
  geometryFromLayout,
  geometryInView,
  scheduleGeometryOf,
  type BarGeometry,
  type DrawnGeometry,
  type TaskGeometry,
} from '../../src/entity/layout-engine/schedule-geometry/schedule-geometry'
import { layoutFromSchedule, type ScheduleLayout } from '../../src/entity/layout-engine/schedule-layout/schedule-layout'
import { regionsFromScreen, type ScreenRect } from '../../src/entity/layout-engine/screen-regions/screen-regions'
import { settingNumber } from './t-038-layout-stage'

export const GROUP = '00000000-0000-4000-8000-0000000009a9'
const SCREEN = { width: 1600, height: 900, appHeaderHeight: 48, scrollbarThickness: 8, propertyPanelWidth: 0 }
const S_651 = settingNumber('T-206', 'S-651')

// Why: SCN-158 names its names: every Task name of the six sample documents, read in file order.
export function sampleNames(): readonly string[] {
  const folder = join(process.cwd(), 'sample-schedule')
  const names: string[] = []
  for (const file of readdirSync(folder).filter((one) => one.endsWith('.xml')).sort()) {
    const text = readFileSync(join(folder, file), 'utf8')
    for (const task of text.matchAll(/<Task>[\s\S]*?<\/Task>/g)) {
      const name = /<Name>([^<]*)<\/Name>/.exec(task[0])?.[1]
      if (name !== undefined && name !== '') names.push(name.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>'))
    }
  }
  return names
}

export function seededRandom(seed: number): () => number {
  let state = seed
  return () => {
    state = (state * 1103515245 + 12345) % 2147483648
    return state / 2147483648
  }
}

export const dayText = (offset: number): string => new Date(Date.UTC(2026, 3, 1) + offset * 86400000).toISOString().slice(0, 10)

export interface SceneTask {
  readonly uid: number
  readonly name: string
  readonly start: string
  readonly finish: string
  readonly shape: 'rectangle' | 'chevron' | 'arrow' | 'dumbbell' | 'milestone'
  readonly extra?: Readonly<Record<string, unknown>>
}

export function taskOf(seed: SceneTask): Task {
  const milestone = seed.shape === 'milestone'
  const style = milestone ? blankTaskStyle(true) : { ...blankTaskStyle(false), taskShape: seed.shape }
  return {
    uid: seed.uid,
    name: seed.name,
    start: `${seed.start}T00:00:00`,
    finish: `${seed.finish}T${milestone ? '00:00:00' : '17:00:00'}`,
    ...(milestone ? { milestone: true } : {}),
    ...(seed.extra ?? {}),
    grs: { style, taskGroupId: GROUP },
  } as unknown as Task
}

export function scheduleOf(tasks: readonly SceneTask[]): ScheduleData {
  return {
    scheduleDataTimeZone: { utcOffset: '+00:00' },
    highestIssuedUid: 1000,
    project: { startDate: `${dayText(-30)}T00:00:00` },
    tasks: tasks.map(taskOf),
    taskGroups: [{ id: GROUP, name: 'g', siblingIndex: 0 }],
  } as unknown as ScheduleData
}

export function settingsOf(over: Readonly<Record<string, unknown>>, leftEdgeDay: string): DocumentSettings {
  const out: Record<string, unknown> = {}
  const merged: Record<string, unknown> = {
    ...SETTINGS_DEFAULTS,
    taskPlacementDirection: 'topToBottom',
    scrollPosition: { type: 'fixed', leftEdgeDay, leftEdgeDayOffsetPercent: 0, topEdgeTaskGroupId: GROUP, topEdgeTaskGroupOffsetPercent: 0 },
    ...over,
  }
  for (const [key, value] of Object.entries(merged)) {
    const dot = key.indexOf('.')
    if (dot < 0) {
      out[key] = value
      continue
    }
    const head = key.slice(0, dot)
    out[head] = { ...((out[head] as Record<string, unknown>) ?? {}), [key.slice(dot + 1)]: value }
  }
  return out as unknown as DocumentSettings
}

export interface Drawn {
  readonly layout: ScheduleLayout
  readonly geometry: DrawnGeometry
}

export function drawnOf(schedule: ScheduleData, settings: DocumentSettings): Drawn {
  const regions = regionsFromScreen(SCREEN, settings)
  const layout = layoutFromSchedule(schedule, settings, regions)
  return { layout, geometry: geometryFromLayout(schedule, settings, layout, regions, emptySelection(), null) }
}

// Why: the pieces a frame and exportScene compose (export-scene.ts), with the names pulled to the left edge (IMPS-2034).
export function framedOf(schedule: ScheduleData, settings: DocumentSettings): Drawn {
  const regions = regionsFromScreen(SCREEN, settings)
  const layout = layoutFromSchedule(schedule, settings, regions)
  const shapes = scheduleGeometryOf(schedule, settings, layout, regions, emptySelection(), null)
  return { layout, geometry: screenPulledGeometryOf(geometryInView(shapes, layout, regions, null), layout, regions) }
}

export interface Box {
  readonly x0: number
  readonly x1: number
  readonly y0: number
  readonly y1: number
}

export type Part = 'name' | 'assignee' | 'shape' | 'lowered actual' | 'marker' | 'dummy' | 'deadline'

const rectBox = (rect: ScreenRect): Box => ({ x0: rect.x, x1: rect.x + rect.width, y0: rect.y, y1: rect.y + rect.height })

const pathBox = (points: readonly { readonly x: number; readonly y: number }[], across = 0): Box | null => {
  if (points.length === 0) return null
  const xs = points.map((one) => one.x)
  const ys = points.map((one) => one.y)
  return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys) - across, y1: Math.max(...ys) + across }
}

const barBox = (bar: BarGeometry | null): Box | null => {
  if (bar === null) return null
  if (bar.form === 'outline') return pathBox(bar.points)
  const line = bar as { readonly from: { x: number; y: number }; readonly to: { x: number; y: number }; readonly strokeWidth?: number }
  return pathBox([line.from, line.to], (line.strokeWidth ?? 1) / 2)
}

// Why: the estimated name box FR-093 and OC-1 lay by: the drawn label with S-651 of its size after it (SCN-158, stage 1).
export function nameBoxOf(task: TaskGeometry, isRoomKept = true): Box | null {
  if (task.label === null || task.pulled?.isHidden === true) return null
  const box = rectBox(task.label)
  return isRoomKept ? { ...box, x1: box.x1 + task.label.height * S_651 } : box
}

export function partsOf(task: TaskGeometry): readonly { readonly part: Part; readonly box: Box }[] {
  const parts: { part: Part; box: Box }[] = []
  const name = nameBoxOf(task)
  if (name !== null) parts.push({ part: 'name', box: name })
  if (task.assigneeLabel !== null) parts.push({ part: 'assignee', box: rectBox(task.assigneeLabel) })
  for (const bar of [task.plan, task.milestoneFigure]) {
    const box = barBox(bar)
    if (box !== null) parts.push({ part: 'shape', box })
  }
  const actual = barBox(task.actual)
  // Why: OC-6 counts the lowered actual of a line-only shape across only, so it is told apart from the other shapes.
  const isLowered = task.shapeKind === 'arrow' || task.shapeKind === 'dumbbell'
  if (actual !== null) parts.push({ part: isLowered ? 'lowered actual' : 'shape', box: actual })
  if (task.marker !== null) {
    const { center, radius } = task.marker
    parts.push({ part: 'marker', box: { x0: center.x - radius, x1: center.x + radius, y0: center.y - radius, y1: center.y + radius } })
  }
  for (const dummy of task.dummies) parts.push({ part: 'dummy', box: rectBox(dummy.ink) })
  const deadline = task.deadline === undefined || task.deadline === null ? null : pathBox(task.deadline.outline)
  if (deadline !== null) parts.push({ part: 'deadline', box: deadline })
  return parts
}

const SLACK = 0.01

export const crosses = (a: Box, b: Box): boolean =>
  Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > SLACK && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > SLACK

export interface Crossing {
  readonly nameUid: number
  readonly otherUid: number
  readonly part: Part
}

// Spec: FR-383
export function crossingsOf(geometry: DrawnGeometry, isRoomKept = true): readonly Crossing[] {
  const found: Crossing[] = []
  for (const task of geometry.tasks) {
    const name = nameBoxOf(task, isRoomKept && task.pulled?.isNamePulled !== true)
    if (name === null) continue
    for (const other of geometry.tasks) {
      if (other.taskUid === task.taskUid) continue
      for (const { part, box } of partsOf(other)) {
        if (crosses(name, box)) found.push({ nameUid: task.taskUid, otherUid: other.taskUid, part })
      }
    }
  }
  return found
}
