// Test helper: CR-909 scenes of one Task Group as documents -- no renderer, so a Playwright file can load it too.

import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

import { SETTINGS_DEFAULTS, type DocumentSettings } from '../../src/entity/document-model/document-settings/document-settings'
import { blankTaskStyle, type ScheduleData, type Task } from '../../src/entity/document-model/schedule/schedule'

export const GROUP = '00000000-0000-4000-8000-0000000009a9'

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

export const SHOWN = 'scheduleCanvasElements.'
export const ACTUAL_OFF = { [`${SHOWN}isActualBarVisible`]: false }
export const DEFAULT_DAY_WIDTH = SETTINGS_DEFAULTS['dayWidthPx'] as number
// Why: SCN-158's least, default and greatest zoom: a quarter, one and four times the default day width.
export const ZOOMS = [DEFAULT_DAY_WIDTH / 4, DEFAULT_DAY_WIDTH, DEFAULT_DAY_WIDTH * 4] as const
const SCENE_COUNT = 500
const SHAPES = ['rectangle', 'chevron', 'arrow', 'dumbbell', 'milestone'] as const

const extraOf = (kind: string, shape: SceneTask['shape'], start: number, length: number): Record<string, unknown> => {
  const point = shape === 'milestone'
  if (kind === 'early') {
    return { actualStart: `${dayText(start - 2)}T00:00:00`, stop: `${dayText(point ? start - 2 : start + Math.max(0, length - 3))}T17:00:00`, resumeValid: true }
  }
  if (kind === 'late') {
    return { actualStart: `${dayText(start + 2)}T00:00:00`, stop: `${dayText(point ? start + 2 : start + length + 3)}T17:00:00`, resumeValid: true }
  }
  if (kind === 'partial') return { actualStart: `${dayText(start)}T00:00:00`, stop: `${dayText(start + Math.floor(length / 3))}T17:00:00` }
  if (kind === 'deadline') return { deadline: `${dayText(start + length + 2)}T17:00:00` }
  return {}
}

export interface SweepScene {
  readonly number: number
  readonly schedule: ScheduleData
  readonly toggles: Readonly<Record<string, boolean>>
}

// Why: one seed, so scene n is the same scene on every run and a failure names it.
export const SWEEP_SCENES: readonly SweepScene[] = (() => {
  const names = sampleNames()
  const random = seededRandom(909)
  const pick = <T,>(from: readonly T[]): T => from[Math.floor(random() * from.length)]!
  return Array.from({ length: SCENE_COUNT }, (_, number) => {
    const tasks = Array.from({ length: 7 }, (_unused, at): SceneTask => {
      const shape = pick(SHAPES)
      const start = Math.floor(random() * 40)
      const length = shape === 'milestone' ? 0 : Math.floor(random() * 12)
      const kind = pick(['none', 'none', 'early', 'late', 'partial', 'deadline'])
      const extra = { percentComplete: Math.floor(random() * 100), ...extraOf(kind, shape, start, length) }
      return { uid: at + 1, name: pick(names), start: dayText(start), finish: dayText(start + length), shape, extra }
    })
    const toggles = {
      [`${SHOWN}isPlanBarVisible`]: random() < 0.8,
      [`${SHOWN}isActualBarVisible`]: random() < 0.5,
      [`${SHOWN}isProgressStatusMarkVisible`]: random() < 0.5,
      [`${SHOWN}isAssigneeLabelVisible`]: random() < 0.3,
      [`${SHOWN}isPercentCompleteLabelVisible`]: random() < 0.3,
      [`${SHOWN}isPlanDatesVisible`]: random() < 0.3,
    }
    return { number, schedule: scheduleOf(tasks), toggles }
  })
})()

export const SWEEP_VIEWS: readonly (readonly [string, (scene: SweepScene) => Readonly<Record<string, unknown>>, readonly number[]])[] = [
  ['the default toggles', () => ({}), ZOOMS],
  ['S-228 off', () => ACTUAL_OFF, ZOOMS],
  ['S-227 and S-63 off', () => ({ [`${SHOWN}isPlanBarVisible`]: false, [`${SHOWN}isProgressStatusMarkVisible`]: false }), [DEFAULT_DAY_WIDTH]],
  ['random toggles', (scene) => scene.toggles, ZOOMS],
]
