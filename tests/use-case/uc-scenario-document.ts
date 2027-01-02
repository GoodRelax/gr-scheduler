// File: uc-scenario-document: Builds the small GRS JSON documents that hold the exact Given values of the Chapter 8 scenarios.
import { expect, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { bare, specTable } from '../contract/spec-table'
import { validateDocument } from '../fixtures/grs-document'
import { grsJsonFileOf, heldDocumentOf } from '../fixtures/grs-json-file-document'

// Why: the names of the scenarios, written as escapes so the code stays ASCII.
export const NAME = {
  basicDesign: '\u57fa\u672c\u8a2d\u8a08',
  detailedDesign: '\u8a73\u7d30\u8a2d\u8a08',
  design: '\u8a2d\u8a08',
  integrationTest: '\u7d50\u5408\u8a66\u9a13',
  systemTest: '\u7dcf\u5408\u8a66\u9a13',
  test: '\u8a66\u9a13',
  shipping: '\u51fa\u8377',
  manufacturing: '\u88fd\u9020',
  screenDesign: '\u753b\u9762\u8a2d\u8a08',
  migrationPlan: '\u79fb\u884c\u8a08\u753b',
  integrationDesign: '\u7d50\u5408\u8a2d\u8a08',
} as const

const TEMPLATE = heldDocumentOf(JSON.parse(readFileSync(resolve('src', 'framework', 'single-html-shell', 'startup-template.json'), 'utf8'))) as {
  $schema: string
  grsJsonVersion: string
  scheduleData: Record<string, any>
  documentSettings: Record<string, any>
  documentStamp: unknown
}

export interface ScenarioTask {
  readonly uid: number
  readonly name: string
  readonly group: string
  readonly start: string
  readonly finish: string
  readonly actualStart?: string
  readonly actualFinish?: string
  readonly actualStop?: string
  readonly parent?: number
  readonly predecessors?: readonly number[]
  readonly shape?: 'rectangle' | 'chevron' | 'arrow' | 'dumbbell'
}

export interface ScenarioDocument {
  readonly groups: readonly string[]
  readonly tasks: readonly ScenarioTask[]
  readonly statusDate?: string
  readonly leftEdgeDay?: string
  readonly dayWidthPx?: number
  readonly canvas?: Record<string, boolean>
  readonly groupIdBase?: number
  readonly extra?: (scheduleData: Record<string, any>, groupIdOf: (name: string) => string) => void
}

export const groupIdFor = (index: number): string => '5c000000-0000-4000-8000-' + String(8000 + index).padStart(12, '0')

// Why: beta reads T00:00:00 as the end of the day before (JDG-3342), so a day runs from its 08:00 to its 17:00 (T-350 WT-1..WT-4).
const opening = (day: string): string => day + 'T08:00:00'
const closing = (day: string): string => day + 'T17:00:00'

/** @purity pure */
export function scenarioDocument(given: ScenarioDocument): string {
  const base = given.groupIdBase ?? 0
  const groupIdOf = (name: string): string => groupIdFor(base + given.groups.indexOf(name))
  const theme = { type: 'theme' }
  const { statusDate: _statusDate, ...project } = TEMPLATE.scheduleData['project'] as Record<string, unknown>
  const { resources: _resources, assignments: _assignments, ...scheduleData } = TEMPLATE.scheduleData
  // Why: one calendar of Monday to Friday with no shutdown, so a working day is any weekday (FR-054).
  const calendars = (TEMPLATE.scheduleData['calendars'] as Array<Record<string, unknown>>).map(({ exceptions: _exceptions, ...calendar }) => calendar)
  const siblingIndexOf = (task: ScenarioTask): number => given.tasks.filter((other) => other.uid < task.uid && other.parent === task.parent).length
  const tasks = given.tasks.map((task) => ({
    uid: task.uid,
    name: task.name,
    start: opening(task.start),
    finish: closing(task.finish),
    ...(task.actualStart === undefined ? {} : { actualStart: opening(task.actualStart) }),
    ...(task.actualFinish === undefined ? {} : { actualFinish: closing(task.actualFinish) }),
    ...(task.actualStop === undefined ? {} : { actualStop: closing(task.actualStop) }),
    ...(task.parent === undefined ? {} : { parentTaskUid: task.parent }),
    ...(task.predecessors === undefined ? {} : { predecessorLinks: task.predecessors.map((predecessorUid) => ({ predecessorUid, type: 1 })) }),
    siblingIndex: siblingIndexOf(task),
    grs: {
      style: { taskShape: task.shape ?? 'rectangle', fill: { color: theme, opacityPercent: 100 }, stroke: { color: theme, opacityPercent: 100, widthPx: 1 } },
      taskGroupId: groupIdOf(task.group),
    },
  }))
  const built = {
    $schema: TEMPLATE.$schema,
    grsJsonVersion: TEMPLATE.grsJsonVersion,
    documentStamp: TEMPLATE.documentStamp,
    documentSettings: {
      ...TEMPLATE.documentSettings,
      ...(given.dayWidthPx === undefined ? {} : { dayWidthPx: given.dayWidthPx }),
      scheduleCanvasElements: { ...TEMPLATE.documentSettings['scheduleCanvasElements'], ...(given.canvas ?? {}) },
      ...(given.leftEdgeDay === undefined
        ? {}
        : { scrollPosition: { type: 'fixed', leftEdgeDay: given.leftEdgeDay, leftEdgeDayOffsetPercent: 0, topEdgeTaskGroupId: groupIdFor(base), topEdgeTaskGroupOffsetPercent: 0 } }),
    },
    scheduleData: {
      ...scheduleData,
      highestIssuedUid: 5000,
      calendars,
      project: { ...project, title: 'Scenario plan', startDate: opening('2026-12-28'), ...(given.statusDate === undefined ? {} : { statusDate: closing(given.statusDate) }) },
      tasks,
      taskGroups: given.groups.map((name, index) => ({ id: groupIdFor(base + index), name, siblingIndex: index, style: { color: theme } })),
    },
  }
  given.extra?.(built.scheduleData, groupIdOf)
  const checked = validateDocument(grsJsonFileOf(built))
  expect(checked.errors, 'the scenario document is one the schema accepts').toEqual([])
  return JSON.stringify(grsJsonFileOf(built))
}

// Spec: T-201, T-206
export const settingDefault = (table: 'T-201' | 'T-206', id: string): string => {
  const heading = table === 'T-201' ? '\u65e2\u5b9a\u5024' : '\u65e2\u5b9a'
  const cell = specTable(table).rows.find((one) => one.id === id)?.by[heading]
  if (cell === undefined) throw new Error(table + ' has no default for ' + id)
  return bare(cell)
}

// Spec: T-236
export const lightColorOf = (id: string): string => {
  const row = specTable('T-236').rows.find((one) => one.id === id)
  const hex = /#([0-9a-f]{6})/i.exec(row?.by['\u660e\u308b\u3044\u30c6\u30fc\u30de'] ?? '')?.[1] ?? ''
  if (hex === '') throw new Error('T-236 has no light color for ' + id)
  const at = (from: number): number => parseInt(hex.slice(from, from + 2), 16)
  return 'rgb(' + at(0) + ', ' + at(2) + ', ' + at(4) + ')'
}

export const roleOf = (id: string): string => '[data-role="' + bare(specTable('T-103').rows.find((one) => one.id === id)?.cells[0] ?? '') + '"]'

// Why: the marker states of T-315 are told apart on the screen by the ground color of each drawn marker.
export const markerFills = (page: Page, uid: number): Promise<string[]> =>
  page.evaluate((uid) => {
    const fills = new Set<string>()
    for (const marker of document.querySelectorAll('[data-figure="task-' + uid + '-marker"]')) {
      for (const one of [marker, ...marker.querySelectorAll('*')]) fills.add(getComputedStyle(one).fill)
    }
    return [...fills]
  }, uid)

export const allMarkerFills = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const fills = new Set<string>()
    for (const marker of document.querySelectorAll('[data-figure$="-marker"]')) {
      for (const one of [marker, ...marker.querySelectorAll('*')]) fills.add(getComputedStyle(one).fill)
    }
    return [...fills]
  })
