// File: cr-701-a-plan-end-released-on-a-saturday-asks-nothing.test: CR-701 on the shipped build: a plan end released on a Saturday asks nothing; the end stays on the Saturday and the calendar and its shade do not change.

import { expect, test, type Browser, type Page } from '@playwright/test'
import { readRepoFile } from '../spec-files'
import { join } from 'node:path'
import { bare, specTable, unbroken } from '../contract/spec-table'
import { validateDocument } from '../fixtures/grs-document'
import { grsJsonFileOf, heldDocumentOf } from '../fixtures/grs-json-file-document'
import { CLEARING_UP_MS, launchReferenceBrowser } from './live-app'
import { openDocument, openStage, settle, type Stage } from './cr-570-tree-state-stage'
import { rowOf } from './sws-case'

const REQUIREMENTS = unbroken(readRepoFile(join(process.cwd(), 'docs', 'spec', '01-04-requirements.md'), 'utf8'))

// Why: each constant ends exactly at its marker, cut from the manuscript as check 39 reads it.
const FR_031_ONLY_THESE = '確認ダイアログを増やす代わりに「元に戻す」が要る。'
const FR_031_NO_OTHER = '`GRS` は、確認を求める場面を、「元に戻す」で取り戻せないものを失う場面（連鎖して消える範囲が大きく、「元に戻す」で戻せても「何が消えたか」を人が把握できない場合も、「元に戻す」の履歴ごと捨てる場合も、相手のファイルを上書きする場合も含む）だけとすること。'
// Why: CR-710 widened the clause from the released day to the released place (day or time).
const FR_103_NO_SNAP = '`GRS` は、掴んだ端点を置いた所を、稼働日・稼働時間へ寄せないこと。'

// Spec: T-103
test.describe('CR-701 the manuscript these cases are driven by', () => {
  for (const clause of [FR_031_ONLY_THESE, FR_031_NO_OTHER, FR_103_NO_SNAP]) {
    test(`01-04 still says: ${clause.slice(-40)}`, () => {
      expect(REQUIREMENTS).toContain(clause)
    })
  }
})

const CONFIRMATION = `[data-role="${bare(rowOf(specTable('T-103'), 'U-55').cells[0] ?? '')}"]`

const TEMPLATE = heldDocumentOf(JSON.parse(
  readRepoFile(join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'), 'utf8'),
)) as { $schema: string; grsJsonVersion: string; scheduleData: Record<string, any>; documentSettings: Record<string, unknown>; documentStamp: unknown }

// Why: January 2026 runs Mon 5 .. Fri 9, Sat 10; the template calendar works Mon-Fri and has no January exception.
const day = (dayOfMonth: number, time = '08:00:00'): string => `2026-01-${String(dayOfMonth).padStart(2, '0')}T${time}`
const ROW = '5c000000-0000-4000-8000-000000006680'
// Why: the Command Palette opens over the left of the canvas; the view starts two weeks early so the bar lies clear of it.
const CLEAR_OF_THE_PALETTE = '2025-12-20'
const THEME = { type: 'theme' }

/** @purity pure */
function fixture(): string {
  const project = Object.fromEntries(Object.entries(TEMPLATE.scheduleData['project']).filter(([key]) => key !== 'statusDate'))
  const built = {
    '$schema': TEMPLATE['$schema'],
    grsJsonVersion: TEMPLATE.grsJsonVersion,
    documentStamp: TEMPLATE.documentStamp,
    documentSettings: {
      ...TEMPLATE.documentSettings,
      dayWidthPx: 22.5,
      scrollPosition: { type: 'fixed', leftEdgeDay: CLEAR_OF_THE_PALETTE, leftEdgeDayOffsetPercent: 0, topEdgeTaskGroupId: ROW, topEdgeTaskGroupOffsetPercent: 0 },
    },
    scheduleData: {
      scheduleDataTimeZone: TEMPLATE.scheduleData['scheduleDataTimeZone'],
      sourceFormat: 'grs',
      calendars: TEMPLATE.scheduleData['calendars'],
      project,
      highestIssuedUid: 100,
      tasks: [
        {
          uid: 1,
          name: 'Alpha',
          start: day(5),
          finish: day(7, '17:00:00'),
          milestone: false,
          siblingIndex: 0,
          grs: {
            style: { taskShape: 'rectangle', fill: { color: THEME, opacityPercent: 100 }, stroke: { color: THEME, opacityPercent: 100, widthPx: 1 } },
            taskGroupId: ROW,
          },
        },
      ],
      taskGroups: [{ id: ROW, name: 'Row A', siblingIndex: 0, style: { color: THEME } }],
    },
  }
  const checked = validateDocument(grsJsonFileOf(built))
  expect(checked.errors, 'the fixture is a document the schema accepts').toEqual([])
  return JSON.stringify(grsJsonFileOf(built))
}

interface Held {
  readonly finish: string
  readonly exceptions: string
  readonly stamp: unknown
}

/** @purity semi-pure-mutable */
async function readHeld(page: Page): Promise<Held> {
  return page.evaluate(() => {
    const api = (window as unknown as { grSchedulerAgentApi: { readDocument(): any } }).grSchedulerAgentApi
    const held = api.readDocument()
    return {
      finish: String(held.scheduleData.tasks[0].finish).slice(0, 10),
      exceptions: JSON.stringify(held.scheduleData.calendars.map((one: { exceptions: unknown }) => one.exceptions)),
      stamp: held.documentStamp,
    }
  })
}

interface Box {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

/** @purity semi-pure-mutable */
async function planBox(page: Page): Promise<Box> {
  const box = await page.evaluate(() => {
    const r = document.querySelector('[data-figure="task-1-plan"]')?.getBoundingClientRect()
    return r === undefined ? null : { x: r.x, y: r.y, width: r.width, height: r.height }
  })
  if (box === null) throw new Error('the plan bar of task 1 is not drawn')
  return box
}

// Why: the shade is one path of runs "M x0 top H x1 V bottom H x0 Z", read here in page coordinates.
/** @purity semi-pure-mutable */
async function shadeRuns(page: Page): Promise<readonly (readonly [number, number])[]> {
  return page.evaluate(() => {
    const left = document.querySelector('[data-role="Schedule Canvas"] svg')?.getBoundingClientRect().x ?? 0
    const d = document.querySelector('[data-figure="non-working-days"]')?.getAttribute('d') ?? ''
    return Array.from(d.matchAll(/M(-?[\d.]+) [-\d.]+ H(-?[\d.]+)/g)).map((one) => [Number(one[1]) + left, Number(one[2]) + left] as const)
  })
}

/** @purity semi-pure-mutable */
async function isShadedAt(page: Page, x: number): Promise<boolean> {
  return (await shadeRuns(page)).some(([from, to]) => from <= x && x <= to)
}

interface Days {
  readonly perDay: number
  readonly friday: number
  readonly saturday: number
}

// Why: the run of shade that ends where the Monday bar starts is Saturday 3 and Sunday 4, two day columns wide.
/** @purity semi-pure-mutable */
async function daysFrom(page: Page, bar: Box): Promise<Days> {
  const runs = await shadeRuns(page)
  const weekend = runs.find(([, to]) => Math.abs(to - bar.x) < 1)
  if (weekend === undefined) throw new Error(`no shaded weekend ends at the bar start ${bar.x}`)
  const perDay = (weekend[1] - weekend[0]) / 2
  return { perDay, friday: bar.x + 4.5 * perDay, saturday: bar.x + 5.5 * perDay }
}

// Why: the end is moved by whole day columns from where it was grabbed, so the finish moves by that many days
// whichever edge of its day the end is drawn on; Wednesday + 2 is Friday, + 3 is Saturday.
/** @purity non-pure */
async function dragPlanEndBy(page: Page, days: Days, count: number): Promise<void> {
  const bar = await planBox(page)
  const y = bar.y + bar.height / 2
  const from = bar.x + bar.width - 2
  await page.mouse.move(from, y)
  await page.mouse.down()
  await page.mouse.move(from + count * days.perDay, y, { steps: 8 })
  await page.mouse.up()
  await settle(page)
}

/** @purity semi-pure-mutable */
async function questionText(page: Page): Promise<string | null> {
  return page.evaluate((selector: string) => {
    const found = document.querySelector(selector)
    return found === null ? null : (found.textContent ?? '')
  }, CONFIRMATION)
}

let browser: Browser | null = null

// Spec: T-103
test.beforeAll(async () => {
  browser = await launchReferenceBrowser()
})

// Spec: T-103
test.afterAll(async () => {
  test.setTimeout(CLEARING_UP_MS)
  await browser?.close()
})

/** @purity non-pure */
async function stage(): Promise<{ stage: Stage; days: Days; before: Held }> {
  if (browser === null) throw new Error('no browser')
  const opened = await openStage(browser)
  await openDocument(opened.page, 'cr-701.json', fixture())
  const days = await daysFrom(opened.page, await planBox(opened.page))
  const before = await readHeld(opened.page)
  expect(before.finish).toBe('2026-01-07')
  expect(await isShadedAt(opened.page, days.saturday), 'the Saturday is shaded before the drag').toBe(true)
  expect(await isShadedAt(opened.page, days.friday), 'the Friday is not shaded').toBe(false)
  return { stage: opened, days, before }
}

// Spec: FR-031, FR-103
test.describe('FR-031 / FR-103 on the shipped build: a rest-day release is not asked', () => {
  test.setTimeout(180_000)

  test(`FR-031 (MUST NOT): ${FR_031_NO_OTHER} -- a plan end released on a Friday asks nothing`, async () => {
    const { stage: opened, days } = await stage()
    try {
      await dragPlanEndBy(opened.page, days, 2)
      expect(await questionText(opened.page)).toBeNull()
      expect((await readHeld(opened.page)).finish).toBe('2026-01-09')
    } finally {
      await opened.close()
    }
  })

  test(`FR-031 (MUST): ${FR_031_ONLY_THESE.slice(-30)} -- a plan end released on a Saturday loses nothing, so it asks nothing`, async () => {
    const { stage: opened, days, before } = await stage()
    try {
      await dragPlanEndBy(opened.page, days, 3)
      expect(await questionText(opened.page), 'no question stands after the release').toBeNull()
      const placed = await readHeld(opened.page)
      expect(placed.finish, 'the end is written at the release').toBe('2026-01-10')
      expect(placed.exceptions, 'the calendar is not changed').toBe(before.exceptions)
    } finally {
      await opened.close()
    }
  })

  test(`FR-103 (MUST NOT): ${FR_103_NO_SNAP.slice(-22)} -- the end stays on the Saturday and the Saturday keeps its shade`, async () => {
    const { stage: opened, days, before } = await stage()
    try {
      await dragPlanEndBy(opened.page, days, 3)
      const placed = await readHeld(opened.page)
      expect(placed.finish, 'not Friday, not Monday').toBe('2026-01-10')
      expect(await isShadedAt(opened.page, days.saturday), 'the Saturday keeps its shade').toBe(true)
      await opened.page.keyboard.press('Control+z')
      await settle(opened.page)
      const undone = await readHeld(opened.page)
      expect(undone.finish, 'one undo puts the end back').toBe('2026-01-07')
      expect(undone.exceptions, 'and there is no calendar change to undo').toBe(before.exceptions)
    } finally {
      await opened.close()
    }
  })
})
