// File: dfc-3853-dfc-3854-the-head-under-the-filter-band-and-the-shape-of-a-held-drag.test: DFC-3853, DFC-3854, DFC-3856 and DFC-3857 on the shipped build: the head under the band, a held drag, scrolled, fixed width.

import { expect, test, type Browser, type Page } from '@playwright/test'
import { join } from 'node:path'
import { readRepoFile } from '../spec-files'
import { bare, specTable } from '../contract/spec-table'
import { validateDocument } from '../fixtures/grs-document'
import { grsJsonFileOf, heldDocumentOf } from '../fixtures/grs-json-file-document'
import { CLEARING_UP_MS, launchReferenceBrowser, readDrawnSvg, taskBodyPoint } from './live-app'
import { entranceRuledBy, keyOf, openStage, pressEntrance, settle, type Stage } from './cr-570-tree-state-stage'
import { rowOf } from './sws-case'

const roleOf = (id: string): string => `[data-role="${bare(rowOf(specTable('T-103'), id).cells[0] ?? '')}"]`
const SEARCH_WINDOW = roleOf('U-64')
const BAND = roleOf('U-67')
const TASK_GROUP_PANEL = '[data-role="Task Group Panel"]'
const ENTER = rowOf(specTable('T-109'), 'IC-143').id
const OPEN = rowOf(specTable('T-109'), 'IC-1').id
const REPLACE = rowOf(specTable('T-109'), 'IC-71').id
const OPEN_SEARCH = keyOf('SK-24')
const HEAD = ['HF-12', 'HF-16', 'HF-10', 'HF-17', 'HF-20'].map((rule) => ({ rule, icon: entranceRuledBy(rule) }))

const TEMPLATE = heldDocumentOf(JSON.parse(
  readRepoFile(join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'), 'utf8'),
)) as { $schema: string; grsJsonVersion: string; scheduleData: Record<string, unknown>; documentSettings: Record<string, unknown>; documentStamp: unknown }

const TASK_GROUP_A = '5c000000-0000-4000-8000-000000039001'
const TASK_GROUP_B = '5c000000-0000-4000-8000-000000039002'
const TASK_STYLE = (TEMPLATE.scheduleData['tasks'] as { grs: { style: unknown } }[])[0]?.grs.style
const day = (dayOfMonth: number): string => `2026-01-${String(dayOfMonth).padStart(2, '0')}T00:00:00`

/** @purity pure */
function fixture(): string {
  const task = (uid: number, from: number, to: number, taskGroupId: string): Record<string, unknown> => ({
    uid,
    name: `Task ${uid}`,
    start: day(from),
    finish: day(to),
    siblingIndex: uid,
    grs: { style: TASK_STYLE, taskGroupId },
  })
  const style = { color: { type: 'theme' } }
  const built = {
    '$schema': TEMPLATE['$schema'],
    grsJsonVersion: TEMPLATE.grsJsonVersion,
    documentStamp: TEMPLATE.documentStamp,
    documentSettings: {
      ...TEMPLATE.documentSettings,
      dayWidthPx: 24,
      scrollPosition: { type: 'fixed', leftEdgeDay: '2025-12-29', leftEdgeDayOffsetPercent: 0, topEdgeTaskGroupId: TASK_GROUP_A, topEdgeTaskGroupOffsetPercent: 0 },
    },
    scheduleData: {
      ...TEMPLATE.scheduleData,
      highestIssuedUid: 3000,
      tasks: [task(1, 5, 16, TASK_GROUP_A), task(2, 12, 23, TASK_GROUP_B)],
      // Why: the template's resources and assignments name its own 1000 tasks; an assignment of a task that is gone refuses the open.
      resources: [{ uid: 2001, name: 'Sato Hanako', type: 1, isCostResource: false }],
      assignments: [{ uid: 2101, taskUid: 1, resourceUid: 2001 }],
      taskGroups: [
        { id: TASK_GROUP_A, name: 'Row A', siblingIndex: 0, style },
        { id: TASK_GROUP_B, name: 'Row B', siblingIndex: 1, style },
      ],
    },
  }
  expect(validateDocument(grsJsonFileOf(built)).errors, 'the fixture is a document the schema accepts').toEqual([])
  return JSON.stringify(grsJsonFileOf(built))
}

const ROOT = '5c000000-0000-4000-8000-000000038550'
const childIdOf = (n: number): string => `5c000000-0000-4000-8000-0000000386${String(n).padStart(2, '0')}`
const CHILDREN = 30

// Why: one top-level task group over many shown children, so scrolling down takes the top level's own row off the screen
// while every task group stays drawn (T-329); only scrolled away is not "not drawn" (IMPS-1981).
/** @purity pure */
function deepFixture(): string {
  const built = heldDocumentOf(JSON.parse(fixture())) as { scheduleData: Record<string, unknown>; documentSettings: Record<string, unknown> }
  const style = { color: { type: 'theme' } }
  const tasks: Record<string, unknown>[] = []
  const taskGroups: Record<string, unknown>[] = [{ id: ROOT, name: 'Row Root', siblingIndex: 0, style, showMode: 'shown' }]
  for (let n = 0; n < CHILDREN; n += 1) {
    taskGroups.push({ id: childIdOf(n), name: `Row ${n}`, parentTaskGroupId: ROOT, siblingIndex: n, style, showMode: 'shown' })
    for (let k = 0; k < 2; k += 1) {
      const uid = 10 + n * 2 + k
      tasks.push({ uid, name: `Task ${uid}`, start: day(5 + k), finish: day(9 + k), siblingIndex: uid, grs: { style: TASK_STYLE, taskGroupId: childIdOf(n) } })
    }
  }
  built.scheduleData['tasks'] = tasks
  built.scheduleData['taskGroups'] = taskGroups
  built.scheduleData['assignments'] = [{ uid: 2101, taskUid: 10, resourceUid: 2001 }]
  const position = built.documentSettings['scrollPosition'] as Record<string, unknown>
  built.documentSettings['scrollPosition'] = { ...position, topEdgeTaskGroupId: ROOT }
  expect(validateDocument(grsJsonFileOf(built)).errors, 'the deep fixture is a document the schema accepts').toEqual([])
  return JSON.stringify(grsJsonFileOf(built))
}

interface Box {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

/** @purity semi-pure-mutable */
async function boxOf(page: Page, selector: string): Promise<Box | null> {
  return page.evaluate((wanted: string) => {
    const r = document.querySelector(wanted)?.getBoundingClientRect()
    return r === undefined ? null : { x: r.x, y: r.y, width: r.width, height: r.height }
  }, selector)
}

/** @purity non-pure */
async function press(page: Page, selector: string): Promise<void> {
  const box = await boxOf(page, selector)
  if (box === null) throw new Error(`${selector} is not on the screen`)
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.up()
  await settle(page)
}

// Spec: TV-2, TV-5
// Why: every row starts unchecked; the heading box checks every listed row, then IC-143 turns the filter on.
/** @purity non-pure */
async function filterOnEveryTask(page: Page): Promise<void> {
  await page.keyboard.press(OPEN_SEARCH)
  await settle(page)
  await press(page, `${SEARCH_WINDOW} [data-search-shown-all]`)
  await press(page, `${SEARCH_WINDOW} [data-icon="${ENTER}"]`)
}

/** @purity semi-pure-mutable */
async function isPressable(page: Page, icon: string): Promise<boolean> {
  return page.evaluate((wanted: string) => {
    const entry = document.querySelector(`${'[data-role="Task Group Panel"]'} [data-icon="${wanted}"]`)
    const r = entry?.getBoundingClientRect()
    if (entry === null || entry === undefined || r === undefined || r.width === 0) return false
    const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
    return top !== null && (top === entry || entry.contains(top))
  }, icon)
}

// Why: the browser shows the capturing element's cursor while the pointer is captured; the case names that
// element by the event the browser fires, so it never assumes which element the shell captures on.
/** @purity non-pure */
async function watchCapture(page: Page): Promise<void> {
  await page.evaluate(() => {
    const held = window as unknown as { grsCaptureHolder: Element | null }
    held.grsCaptureHolder = null
    document.addEventListener('gotpointercapture', (event) => {
      held.grsCaptureHolder = event.target as Element
    }, true)
    document.addEventListener('lostpointercapture', () => {
      held.grsCaptureHolder = null
    }, true)
  })
}

interface ShownCursor {
  readonly underPointer: string
  readonly captureHolder: string | null
}

/** @purity semi-pure-mutable */
async function shownCursor(page: Page, at: { x: number; y: number }): Promise<ShownCursor> {
  return page.evaluate((p: { x: number; y: number }) => {
    const under = document.elementFromPoint(p.x, p.y)
    const holder = (window as unknown as { grsCaptureHolder: Element | null }).grsCaptureHolder
    return {
      underPointer: under === null ? '' : getComputedStyle(under).cursor,
      captureHolder: holder === null ? null : getComputedStyle(holder).cursor,
    }
  }, at)
}

// Spec: U-50, S-56
// Why: a point of the Task Group Lanes that no figure covers, below the two rows, so a Ctrl press there is PTD-1.
/** @purity semi-pure-mutable */
async function emptyLanePoint(page: Page): Promise<{ x: number; y: number }> {
  const point = await page.evaluate(() => {
    const svg = document.querySelector('[data-role="Schedule Canvas"] svg')?.getBoundingClientRect()
    const panel = document.querySelector('[data-role="Task Group Panel"]')?.getBoundingClientRect()
    if (svg === undefined || panel === undefined) return null
    for (let y = svg.bottom - 120; y > svg.top + 200; y -= 20) {
      const x = panel.right + 300
      const under = document.elementFromPoint(x, y)
      const figure = under?.closest('[data-figure]')?.getAttribute('data-figure') ?? ''
      if (under !== null && under.closest('[data-role="Schedule Canvas"]') !== null && !/^task-\d+/.test(figure)) return { x, y }
    }
    return null
  })
  if (point === null) throw new Error('no empty point of the Task Group Lanes was found')
  return point
}

let browser: Browser | null = null

test.beforeAll(async () => {
  browser = await launchReferenceBrowser()
})

test.afterAll(async () => {
  test.setTimeout(CLEARING_UP_MS)
  await browser?.close()
})

/** @purity non-pure */
async function opened(text: string = fixture()): Promise<Stage> {
  if (browser === null) throw new Error('no browser')
  const stage = await openStage(browser)
  await openFixture(stage.page, text)
  return stage
}

// Spec: OP-3, IC-1, IC-71
// Why: an untouched startup document opens the picked file at once; IC-71 is asked only when there is something to replace.
/** @purity non-pure */
async function openFixture(page: Page, text: string): Promise<void> {
  await page.evaluate((next: { name: string; text: string }) => {
    ;((window as unknown as Record<string, { next: unknown }>)['grsCr570'] as { next: unknown }).next = next
  }, { name: 'dfc-3853.json', text })
  const drawnBefore = await readDrawnSvg(page)
  expect(await pressEntrance(page, OPEN), 'IC-1 is on the screen').toBe(true)
  const isReplaceAsked = await page
    .waitForSelector(`[data-icon="${REPLACE}"]`, { state: 'visible', timeout: 5_000 })
    .then(() => true, () => false)
  if (isReplaceAsked) expect(await pressEntrance(page, REPLACE)).toBe(true)
  await expect.poll(() => readDrawnSvg(page), { message: 'the fixture was opened and drawn', timeout: 30_000 }).not.toBe(drawnBefore)
  await settle(page)
  const names = await page.evaluate(() => document.body.innerText)
  expect(names, 'the fixture is the document on the screen').toContain('Row ')
}

test.describe('DFC-3853 the Task Group Panel head under the Filtered by Checks Bar', () => {
  test.setTimeout(400_000)

  test('TV-11: with the Schedule Filter on, the Task Group Panel starts at the band\'s lower edge and every head control can be pressed', async () => {
    const stage = await opened()
    try {
      const { page } = stage
      for (const { rule, icon } of HEAD) {
        expect(await isPressable(page, icon), `${rule} (${icon}) can be pressed before the filter`).toBe(true)
      }
      await filterOnEveryTask(page)
      const band = await boxOf(page, BAND)
      expect(band, 'U-67 stands while the filter is on').not.toBeNull()
      const bandBottom = (band?.y ?? 0) + (band?.height ?? 0)
      const panel = await boxOf(page, TASK_GROUP_PANEL)
      // Spec: U-32, TV-11
      expect(panel?.y ?? 0, 'the panel starts where the Schedule Canvas starts, below the band').toBeGreaterThanOrEqual(bandBottom - 0.5)
      for (const { rule, icon } of HEAD) {
        // Spec: HF-10
        expect(await isPressable(page, icon), `${rule} (${icon}) is not covered by the band`).toBe(true)
        const entry = await boxOf(page, `${TASK_GROUP_PANEL} [data-icon="${icon}"]`)
        expect(entry?.y ?? 0, `${rule} (${icon}) sits below the band`).toBeGreaterThanOrEqual(bandBottom - 0.5)
      }
    } finally {
      await stage.close()
    }
  })
})

test.describe('DFC-3854 the pointer shape while a press is held', () => {
  test.setTimeout(400_000)

  test('IN-2: during a Ctrl drag pan (PTD-1) the element holding the pointer shows the grabbing hand after the pointer moves', async () => {
    const stage = await opened()
    try {
      const { page } = stage
      await watchCapture(page)
      const at = await emptyLanePoint(page)
      await page.mouse.move(at.x, at.y)
      await page.keyboard.down('Control')
      await page.mouse.down()
      await settle(page)
      for (let step = 1; step <= 3; step += 1) {
        const now = { x: at.x - step * 30, y: at.y - step * 10 }
        await page.mouse.move(now.x, now.y)
        await settle(page)
        const shown = await shownCursor(page, now)
        expect(shown.captureHolder, 'the press holds the pointer capture').not.toBeNull()
        expect(shown.underPointer, `step ${step}: the shape under the pointer`).toBe('grabbing')
        expect(shown.captureHolder, `step ${step}: the shape the browser shows while the pointer is captured`).toBe('grabbing')
      }
      await page.mouse.up()
      await page.keyboard.up('Control')
    } finally {
      await stage.close()
    }
  })

  // Why: 4 px stays within S-208; past it IMPS-2023 turns the palm into PK-19, read on screen by the JDG-4529 tests.
  test('IMPS-1628, IMPS-2023: a held press on a task body keeps the grab shape on the element holding the pointer while it moves within S-208', async () => {
    const stage = await opened()
    try {
      const { page } = stage
      await watchCapture(page)
      const body = await taskBodyPoint(page)
      if (body === null) throw new Error('no task body point')
      await page.mouse.move(body.x, body.y)
      await settle(page)
      const grabbed = (await shownCursor(page, body)).underPointer
      expect(grabbed, 'a task body shows a grab shape (GA-9)').not.toMatch(/^(auto|default)$/)
      await page.mouse.down()
      await settle(page)
      const now = { x: body.x + 4, y: body.y }
      await page.mouse.move(now.x, now.y)
      await settle(page)
      const shown = await shownCursor(page, now)
      expect(shown.captureHolder, 'the press holds the pointer capture').not.toBeNull()
      expect(shown.captureHolder, 'the shape the browser shows while the pointer is captured').toBe(grabbed)
      await page.keyboard.press('Escape')
      await page.mouse.up()
    } finally {
      await stage.close()
    }
  })
})

// Spec: AM-3
/** @purity semi-pure-mutable */
async function showModesOf(page: Page): Promise<string> {
  const held = heldDocumentOf(await page.evaluate(() => (window as unknown as { grSchedulerAgentApi: { readDocument(): object } }).grSchedulerAgentApi.readDocument()))
  return JSON.stringify((held.scheduleData.taskGroups ?? []).map((one: { showMode?: string }) => one.showMode ?? 'automatic'))
}

/** @purity semi-pure-mutable */
async function isOnScreen(page: Page, name: string): Promise<boolean> {
  return page.evaluate((wanted: string) => {
    const tree = document.querySelector('[data-role="Task Group Title Tree"]')
    const panel = document.querySelector('[data-role="Task Group Panel"]')?.getBoundingClientRect()
    if (tree === null || panel === undefined) return false
    return Array.from(tree.querySelectorAll('*')).some((one) => {
      if ((one as HTMLElement).innerText?.trim() !== wanted) return false
      const box = one.getBoundingClientRect()
      return box.height > 0 && box.bottom > panel.top && box.top < panel.bottom
    })
  }, name)
}

test.describe('DFC-3856 the Task Group Panel head while the task groups are scrolled', () => {
  test.setTimeout(400_000)

  test('IMPS-1981: scrolling the top level row off the screen leaves Collapse Every Task Group pressable, and the press folds', async () => {
    const stage = await opened(deepFixture())
    try {
      const { page } = stage
      const collapseEvery = HEAD.find((one) => one.rule === 'HF-12')?.icon ?? ''
      const isEnabled = (): Promise<string | null> =>
        page.evaluate((icon: string) => document.querySelector(`[data-role="Task Group Panel"] [data-icon="${icon}"]`)?.getAttribute('data-enabled') ?? null, collapseEvery)
      expect(await isEnabled(), 'HF-12 is pressable with every task group shown').toBe('true')
      for (let turn = 0; turn < 8 && (await isOnScreen(page, 'Row Root')); turn += 1) {
        await page.mouse.move(1200, 700)
        await page.mouse.wheel(0, 400)
        await settle(page)
      }
      expect(await isOnScreen(page, 'Row Root'), 'the premise: the top level row has scrolled away').toBe(false)
      // Spec: IMPS-1108, HF-12, HR-2
      expect(await isEnabled(), 'scrolling changes nothing a press of HF-12 would write, so it stays pressable').toBe('true')
      const before = await showModesOf(page)
      expect(await pressEntrance(page, collapseEvery), 'HF-12 is on the screen').toBe(true)
      expect(await showModesOf(page), 'the press folded the task groups (HR-2)').not.toBe(before)
    } finally {
      await stage.close()
    }
  })
})

// Why: a fixed panel width lays no divider to grab (GR-22), so nothing about the panel may hang on the divider.
/** @purity pure */
function fixedWidthFixture(widthPx: number): string {
  const built = heldDocumentOf(JSON.parse(fixture())) as { documentSettings: Record<string, unknown> }
  built.documentSettings['isTaskGroupPanelWidthFixed'] = true
  built.documentSettings['taskGroupPanelWidthPx'] = widthPx
  return JSON.stringify(grsJsonFileOf(built))
}

test.describe('DFC-3857 the Task Group Panel head with a fixed panel width', () => {
  test.setTimeout(400_000)

  for (const widthPx of [50, 188, 1700]) {
    test(`HF-10: with the panel width fixed at ${widthPx} px, the panel has its size and every head control can be pressed`, async () => {
      const stage = await opened(fixedWidthFixture(widthPx))
      try {
        const { page } = stage
        const panel = await boxOf(page, TASK_GROUP_PANEL)
        // Spec: S-533, S-79, T-368
        expect(panel?.width ?? 0, 'the Task Group Panel takes its fixed width').toBeGreaterThan(0)
        expect(panel?.height ?? 0, 'the Task Group Panel reaches down the screen').toBeGreaterThan(0)
        for (const { rule, icon } of HEAD) {
          expect(await isPressable(page, icon), `${rule} (${icon}) has a size and is on top`).toBe(true)
        }
      } finally {
        await stage.close()
      }
    })
  }
})
