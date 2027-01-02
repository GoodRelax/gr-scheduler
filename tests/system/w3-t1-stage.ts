// File: w3-t1-stage: W3 spec-only stage on the shipped build: a document of N one-task task groups, opened through IC-1 / IC-71, read through the Agent API.

import { expect, test, type Browser, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { validateDocument } from '../fixtures/grs-document'
import { grsJsonFileOf, heldDocumentOf } from '../fixtures/grs-json-file-document'

const TEMPLATE = heldDocumentOf(JSON.parse(
  readFileSync(join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'), 'utf8'),
)) as { $schema: string; grsJsonVersion: string; scheduleData: Record<string, any>; documentSettings: Record<string, unknown>; documentStamp: unknown }

// Why: `settings` holds beta documentSettings keys (dayWidthPx, scrollPosition, ...), merged over the template's.
export interface TaskGroupsDocument {
  readonly rows: number
  readonly settings?: Readonly<Record<string, unknown>>
  readonly title?: string
  readonly parentTaskOf?: Readonly<Record<number, number>>
  readonly milestoneUids?: readonly number[]
}

export const rowIdOf = (index: number): string => `5c000000-0000-4000-8000-${String(700000000000 + index)}`
export const taskGroupLabelOf = (index: number): string => `Row ${String(index + 1).padStart(2, '0')}`
export const taskNameOf = (index: number): string => `Task ${String(index + 1).padStart(2, '0')}`

// Why: March 2026 runs Mon 2 .. Fri 6; every task takes Mon..Wed of the week after the previous one's start, wrapping at 4 weeks.
const startOf = (index: number): string => `2026-03-${String(2 + (index % 4) * 7).padStart(2, '0')}T08:00:00`
const finishOf = (index: number): string => `2026-03-${String(4 + (index % 4) * 7).padStart(2, '0')}T17:00:00`

/** @purity pure */
export function taskGroupsDocument(asked: TaskGroupsDocument): string {
  const indexes = Array.from({ length: asked.rows }, (_one, index) => index)
  const milestones = new Set(asked.milestoneUids ?? [])
  const parentOf = (uid: number): number | undefined => asked.parentTaskOf?.[uid]
  // Why: beta siblingIndex is the rank among the tasks of the same parent (the alpha wbsOrder was index + 1).
  const siblingIndexOf = (index: number): number =>
    indexes.filter((other) => other < index && parentOf(other + 1) === parentOf(index + 1)).length
  const theme = { type: 'theme' }
  const { statusDate: _statusDate, ...project } = TEMPLATE.scheduleData['project'] as Record<string, unknown>
  const { resources: _resources, assignments: _assignments, ...scheduleData } = TEMPLATE.scheduleData
  const built = {
    '$schema': TEMPLATE['$schema'],
    grsJsonVersion: TEMPLATE.grsJsonVersion,
    documentStamp: TEMPLATE.documentStamp,
    documentSettings: {
      ...TEMPLATE.documentSettings,
      scrollPosition: { type: 'fixed', leftEdgeDay: '2026-02-20', leftEdgeDayOffsetPercent: 0, topEdgeTaskGroupId: rowIdOf(0), topEdgeTaskGroupOffsetPercent: 0 },
      ...(asked.settings ?? {}),
    },
    scheduleData: {
      ...scheduleData,
      highestIssuedUid: 1000,
      project: { ...project, title: asked.title ?? 'Span plan' },
      tasks: indexes.map((index) => {
        const milestone = milestones.has(index + 1)
        const parentTaskUid = parentOf(index + 1)
        return {
          uid: index + 1,
          name: taskNameOf(index),
          start: startOf(index),
          finish: milestone ? startOf(index) : finishOf(index),
          milestone,
          ...(parentTaskUid === undefined ? {} : { parentTaskUid }),
          siblingIndex: siblingIndexOf(index),
          grs: {
            style: {
              ...(milestone ? { milestoneShape: 'diamond' } : { taskShape: 'rectangle' }),
              fill: { color: theme, opacityPercent: 100 },
              stroke: { color: theme, opacityPercent: 100, widthPx: 1 },
            },
            taskGroupId: rowIdOf(index),
          },
        }
      }),
      taskGroups: indexes.map((index) => ({
        id: rowIdOf(index),
        name: taskGroupLabelOf(index),
        siblingIndex: index,
        style: { color: theme },
      })),
    },
  }
  const checked = validateDocument(grsJsonFileOf(built))
  expect(checked.errors, 'the fixture is a document the schema accepts').toEqual([])
  return JSON.stringify(grsJsonFileOf(built))
}

/** @purity semi-pure-mutable */
export async function readDocumentOf(page: Page): Promise<any> {
  return heldDocumentOf(await page.evaluate(() => (window as unknown as { grSchedulerAgentApi: { readDocument(): object } }).grSchedulerAgentApi.readDocument()))
}

/** @purity non-pure */
export async function applyCommandsOf(page: Page, commands: readonly unknown[]): Promise<any> {
  return page.evaluate(async (list: readonly unknown[]) => {
    const api = (window as unknown as { grSchedulerAgentApi: { readStamp(): unknown; applyCommands(request: unknown): unknown } })
      .grSchedulerAgentApi
    return await api.applyCommands({ expectedStamp: api.readStamp(), commands: list })
  }, commands)
}

/** @purity semi-pure-mutable */
export async function exportSvgOf(page: Page): Promise<any> {
  return page.evaluate(async () => {
    const api = (window as unknown as { grSchedulerAgentApi: { exportSvg(): unknown } }).grSchedulerAgentApi
    return await api.exportSvg()
  })
}

export type ColorOfArguments = readonly [specTableRowId: string, hue: number, dark: boolean, monochrome: boolean]

// Why: svg-renderer.ts imports theme-hue-roster.json, which Node's ESM loader refuses without an import
// attribute; the dev server (Vite) serves it to a page, so colorOf runs there, on the same src.
/** @purity non-pure */
export async function colorsOnDevServer(browser: Browser, asked: readonly ColorOfArguments[]): Promise<string[]> {
  const origin = test.info().project.use.baseURL
  if (origin === undefined) throw new Error('playwright.config.ts names no baseURL (the dev server)')
  const page = await browser.newPage()
  try {
    await page.goto(`${origin}/src/adapter/svg-renderer/theme-hue-roster.json`)
    return await page.evaluate(
      async ({ address, list }: { address: string; list: readonly ColorOfArguments[] }) => {
        const renderer = (await import(address)) as { colorOf(...one: ColorOfArguments): string }
        return list.map((one) => renderer.colorOf(...one))
      },
      { address: '/src/adapter/svg-renderer/svg-renderer.ts', list: asked },
    )
  } finally {
    await page.close()
  }
}
