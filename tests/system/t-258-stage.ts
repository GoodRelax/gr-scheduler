// File: t-258-stage: The documents and presses the t-258 / t-683 system cases share: a GRS JSON built from the startup template.

import { expect, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { validateDocument } from '../fixtures/grs-document'
import { grsJsonFileOf, heldDocumentOf } from '../fixtures/grs-json-file-document'

const TEMPLATE = heldDocumentOf(JSON.parse(readFileSync(join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'), 'utf8'))) as {
  $schema: string
  grsJsonVersion: string
  scheduleData: Record<string, any>
  documentSettings: Record<string, unknown>
  documentStamp: unknown
}

export const groupId = (n: number): string => `5c258000-0000-4000-8000-${String(n).padStart(12, '0')}`
const THEME = { type: 'theme' }

export interface Seat {
  readonly uid: number
  readonly name: string
  readonly group: number
  readonly parent?: number
  readonly start?: string
  readonly finish?: string
}

/** @purity pure */
export function documentOf(groups: readonly { n: number; parent?: number; name: string }[], seats: readonly Seat[], extra: Record<string, unknown> = {}): string {
  const project = Object.fromEntries(Object.entries(TEMPLATE.scheduleData['project']).filter(([key]) => key !== 'statusDate'))
  const built = {
    $schema: TEMPLATE.$schema,
    grsJsonVersion: TEMPLATE.grsJsonVersion,
    documentStamp: TEMPLATE.documentStamp,
    documentSettings: {
      ...TEMPLATE.documentSettings,
      dayWidthPx: 22.5,
      scrollPosition: { type: 'fixed', leftEdgeDay: '2025-12-29', leftEdgeDayOffsetPercent: 0, topEdgeTaskGroupId: groupId(groups[0]?.n ?? 1), topEdgeTaskGroupOffsetPercent: 0 },
    },
    scheduleData: {
      scheduleDataTimeZone: TEMPLATE.scheduleData['scheduleDataTimeZone'],
      sourceFormat: 'grs',
      highestIssuedUid: 100,
      project,
      calendars: TEMPLATE.scheduleData['calendars'],
      tasks: seats.map((one, index) => ({
        uid: one.uid,
        name: one.name,
        start: one.start ?? '2026-01-05T08:00:00',
        finish: one.finish ?? '2026-01-07T17:00:00',
        milestone: false,
        siblingIndex: index,
        ...(one.parent === undefined ? {} : { parentTaskUid: one.parent }),
        grs: {
          style: { taskShape: 'rectangle', fill: { color: THEME, opacityPercent: 100 }, stroke: { color: THEME, opacityPercent: 100, widthPx: 1 } },
          taskGroupId: groupId(one.group),
        },
      })),
      taskGroups: groups.map((one, index) => ({
        id: groupId(one.n),
        name: one.name,
        ...(one.parent === undefined ? {} : { parentTaskGroupId: groupId(one.parent) }),
        siblingIndex: index,
        style: { color: THEME },
        showMode: 'shown',
      })),
      ...extra,
    },
  }
  expect(validateDocument(grsJsonFileOf(built)).errors, 'the fixture is a document the schema accepts').toEqual([])
  return JSON.stringify(grsJsonFileOf(built))
}

// Why: the row entrances are drawn only while the pointer is over the task group name (HF-6).
/** @purity non-pure */
export async function pressRowEntrance(page: Page, taskGroupId: string, icon: string): Promise<void> {
  const row = page.locator(`[data-role="Task Group Title Tree"] [data-group-id="${taskGroupId}"]`)
  await row.locator(':scope > span').first().hover()
  await row.locator(`[data-icon="${icon}"]`).first().click()
}
