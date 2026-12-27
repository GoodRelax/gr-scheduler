// File: cr-671-document-name-choosers-fit-the-panel.test: CR-671 on the shipped build: FR-006 choosers of document names (PR-15, PR-16) fit the panel, cut with an ellipsis, keep the value.

import { existsSync } from 'node:fs'
import { readRepoFile } from '../spec-files'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

import { expect, test, type Browser, type Page } from '@playwright/test'
import { bare, specTable, unbroken } from '../contract/spec-table'
import { settledReading } from './after-paint'
import { CLEARING_UP_MS, DRAWN_SVG, launchReferenceBrowser, readSettledDrawnSvg, screenOf } from './live-app'
import { rowOf } from './sws-case'

const REQUIREMENTS = unbroken(readRepoFile(join(process.cwd(), 'docs', 'spec', '01-04-requirements.md'), 'utf8'))

// Why: each constant ends exactly at its marker, cut from the manuscript as check 39 reads it.
const FR_006_FITS =
  '`GRS` は、表 T-016 の `入力の型` が `選択` の入力欄のうち、候補を文書の中の名から集めるもの（候補がスキーマの選択肢ではなく文書の中の名であるもの）に `IMPS-41` を当てないこと。`GRS` は、候補を文書の中の名から集める選択の入力欄をパネルの幅の中に収めること'
const FR_006_NO_OVERFLOW = '`GRS` は、候補を文書の中の名から集める選択の入力欄をパネルの右へはみ出させないこと'
const FR_006_ELLIPSIS = '`GRS` は、候補を文書の中の名から集める選択の欄の幅に入り切らない名を、欄の中で後ろを省き、省いたことを「…」で示すこと'
const FR_006_VALUE_KEPT = '`GRS` は、名を省くことで値を変えないこと'
const FR_006_FLOOR = '`GRS` は、1 つの入力欄に、値を出すのに要る幅（`FR-093` の概算に、入力欄の字の大きさへ `_assets/tbl-settings.md` の 表 T-206 の `S-199` を掛けた幅を足した幅）より狭い幅を割らないこと'

const SHIPPED_BUILD = join(process.cwd(), 'dist', 'index.html')
const SCREEN = screenOf(rowOf(specTable('T-025'), 'MC-6'))

// Spec: U-25, U-24
const roleOf = (id: string): string =>
  `[data-role="${bare(specTable('T-103').rows.find((one) => one.id === id)?.by['確定名（英）'] ?? '')}"]`
const PROPERTIES_PANEL = roleOf('U-25')
const PANEL_DIVIDER = roleOf('U-24')

// Spec: S-602, S-248
const settingPx = (id: string): number => {
  const found = /(\d+(?:\.\d+)?)/.exec(bare(specTable('T-206').rows.find((one) => one.id === id)?.by['既定'] ?? ''))
  if (found === null) throw new Error(`table T-206 row ${id} states no number`)
  return Number(found[1])
}
const S_602 = settingPx('S-602')
const S_248 = settingPx('S-248')

type Loose = Record<string, unknown>
const TEMPLATE = JSON.parse(
  readRepoFile(join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'), 'utf8'),
) as { readonly scheduleData: { readonly tasks: readonly Loose[]; readonly assignments: readonly Loose[]; readonly resources: readonly Loose[] } }

// Why: the first Task of the startup document with both a parent task and an assignee.
const SUBJECT = ((): { uid: number; parentUid: number; parentName: string; assigneeName: string; assigneeShown: string } => {
  const { tasks, assignments, resources } = TEMPLATE.scheduleData
  for (const task of tasks) {
    const parentUid = task['parentTaskUid']
    const assignment = assignments.find((one) => one['taskUid'] === task['uid'])
    if (typeof parentUid !== 'number' || assignment === undefined || task['milestone'] === true) continue
    const parent = tasks.find((one) => one['uid'] === parentUid)
    const person = resources.find((one) => one['uid'] === assignment['resourceUid'])
    // Why: AS-5 shows the primary (the first assignment, AS-13) and FR-059's mark when others sit too.
    const seatedCount = assignments.filter((one) => one['taskUid'] === task['uid']).length
    return {
      uid: task['uid'] as number,
      parentUid,
      parentName: String(parent?.['name'] ?? ''),
      assigneeName: String(person?.['name'] ?? ''),
      assigneeShown: `${String(person?.['name'] ?? '')}${seatedCount > 1 ? ', \u2026' : ''}`,
    }
  }
  throw new Error('premise: the startup document holds a Task with a parent and an assignee')
})()

const MILESTONE_UIDS = TEMPLATE.scheduleData.tasks.filter((one) => one['milestone'] === true).map((one) => one['uid'] as number)

const SUBPIXEL = 0.5

// Why: the panel's own box leaves out the one-pixel Panel Divider line that the stated width counts.
const PANEL_EDGE_PX = 1.5

let browser: Browser | null = null

test.beforeAll(async () => {
  if (!existsSync(SHIPPED_BUILD)) throw new Error('build the shipped app first (dist/index.html)')
  browser = await launchReferenceBrowser()
})

test.afterAll(async () => {
  test.setTimeout(CLEARING_UP_MS)
  await browser?.close()
})

/** @purity non-pure */
async function openOn(page: Page, uids: readonly number[]): Promise<number> {
  const at = await page.evaluate(
    ({ svg, uids }: { svg: string; uids: readonly number[] }) => {
      const drawing = document.querySelector(svg)
      for (const uid of uids) {
        const plan = drawing?.querySelector(`[data-figure="task-${uid}-plan"]`)
        if (plan === null || plan === undefined) continue
        const box = plan.getBoundingClientRect()
        const x = box.left + box.width / 2
        const y = box.top + box.height / 2
        const under = document.elementFromPoint(x, y)?.closest('[data-figure]')?.getAttribute('data-figure') ?? ''
        if (box.width <= 0 || !under.startsWith(`task-${uid}-`)) continue
        return { uid, x, y }
      }
      return null
    },
    { svg: DRAWN_SVG, uids },
  )
  expect(at, `premise: one of the Tasks ${uids.slice(0, 5).join(', ')} is drawn where it can be double-clicked`).not.toBeNull()
  if (at === null) return -1
  await page.mouse.dblclick(at.x, at.y)
  await page.waitForSelector(`${PROPERTIES_PANEL} [data-field-row]`)
  await settledReading(page, () => fieldRowBoxes(page))
  return at.uid
}

/** @purity semi-pure-mutable */
async function fieldRowBoxes(page: Page): Promise<readonly number[][]> {
  return page.evaluate((panel: string) => {
    return [...document.querySelectorAll(`${panel} [data-field-row]`)].map((one) => {
      const box = one.getBoundingClientRect()
      return [box.left, box.top, box.width, box.height]
    })
  }, PROPERTIES_PANEL)
}

// Why: the divider nearest the panel's left edge is the one FR-052 lets the author drag; past the floor it stops at S-248.
/** @purity non-pure */
async function narrowToTheFloor(page: Page): Promise<void> {
  const at = await page.evaluate(
    ({ panel, divider }: { panel: string; divider: string }) => {
      const left = document.querySelector(panel)?.getBoundingClientRect().left ?? Number.NaN
      let best: { x: number; y: number; off: number } | null = null
      for (const band of Array.from(document.querySelectorAll(divider))) {
        const box = band.getBoundingClientRect()
        if (box.width <= 0 || box.height <= 0) continue
        const x = box.left + box.width / 2
        const off = Math.abs(x - left)
        if (best === null || off < best.off) best = { x, y: box.top + box.height / 2, off }
      }
      return best
    },
    { panel: PROPERTIES_PANEL, divider: PANEL_DIVIDER },
  )
  expect(at, 'premise: a Panel Divider stands at the panel edge').not.toBeNull()
  if (at === null) return
  await page.mouse.move(at.x, at.y)
  await page.mouse.down()
  await page.mouse.move(SCREEN.width - 2, at.y, { steps: 16 })
  await page.mouse.up()
  await settledReading(page, () => fieldRowBoxes(page))
}

interface Chooser {
  readonly row: string
  readonly right: number
  readonly width: number
  readonly textOverflow: string
  readonly value: string
  readonly shownText: string
  readonly shownTextWidth: number
  readonly longestOptionWidth: number
  readonly contentWidth: number
}

interface Reading {
  readonly panelWidth: number
  readonly innerRight: number
  readonly choosers: readonly Chooser[]
}

/** @purity semi-pure-mutable */
async function readPanel(page: Page, rows: readonly string[]): Promise<Reading> {
  return page.evaluate(
    ({ panel, rows }: { panel: string; rows: readonly string[] }) => {
      const root = document.querySelector(panel) as HTMLElement | null
      if (root === null) throw new Error('the Properties Panel is not drawn')
      const frame = root.getBoundingClientRect()
      const innerRight = frame.right - (Number.parseFloat(getComputedStyle(root).borderRightWidth) || 0)
      const measure = document.createElement('canvas').getContext('2d')
      const textWidth = (text: string, of: Element): number => {
        if (measure === null) return Number.NaN
        measure.font = getComputedStyle(of).font
        return measure.measureText(text).width
      }
      const choosers: Chooser[] = []
      for (const row of rows) {
        // Why: PR-15 is a task reference since CR-676 (PTL-15, kind renamed by JDG-1613); the Task it jumps to is its value.
        const found = root.querySelectorAll(`select[data-field-row="${row}"], input[data-field-combo][data-field-row="${row}"], [data-field-row="${row}"] select, [data-field-row="${row}"][data-field-kind="taskReference"], [data-assignee-field="${row}"] > button > span:first-child`)
        for (const one of Array.from(found)) {
          const link = one.getAttribute('data-field-kind') === 'taskReference' ? (one as HTMLElement) : null
          const element = one as HTMLSelectElement | HTMLInputElement
          const box = element.getBoundingClientRect()
          const style = getComputedStyle(element)
          const isSelect = element instanceof HTMLSelectElement
          const words = one.closest('[data-assignee-field]') !== null ? (one.textContent ?? '') : null
          const shown = link !== null ? (link.textContent ?? '') : isSelect ? (element.selectedOptions[0]?.textContent ?? '') : (words ?? element.value)
          const options = isSelect ? Array.from(element.options).map((option) => option.textContent ?? '') : [shown]
          const padding = (Number.parseFloat(style.paddingLeft) || 0) + (Number.parseFloat(style.paddingRight) || 0)
          choosers.push({
            row,
            right: box.right,
            width: box.width,
            textOverflow: style.textOverflow,
            value: link !== null ? (link.getAttribute('data-link-task-uid') ?? '') : (words ?? element.value),
            shownText: shown,
            shownTextWidth: textWidth(shown, element),
            longestOptionWidth: Math.max(0, ...options.map((text) => textWidth(text, element))),
            contentWidth: element.clientWidth - padding,
          })
        }
      }
      return { panelWidth: frame.width, innerRight, choosers }
    },
    { panel: PROPERTIES_PANEL, rows },
  )
}

const DOCUMENT_NAME_TASK_GROUPS = ['PR-15', 'PR-16'] as const

test('CR-671 the manuscript this file is driven by: FR-006 still reads this way', () => {
  for (const clause of [FR_006_FITS, FR_006_NO_OVERFLOW, FR_006_ELLIPSIS, FR_006_VALUE_KEPT, FR_006_FLOOR]) {
    expect(REQUIREMENTS, clause).toContain(clause)
  }
  // Why: CR-676 made PR-15 a link (table T-351 PTL-15 to PTL-17); PTL-15 cuts its name as FR-006's chooser does.
  for (const row of ['PR-16', 'PR-17']) {
    expect(bare(specTable('T-016').rows.find((one) => one.id === row)?.by['入力の型'] ?? ''), `${row} is a choice`).toBe('選択')
  }
  expect(bare(specTable('T-016').rows.find((one) => one.id === 'PR-15')?.by['入力の型'] ?? ''), 'PR-15 is a task reference (JDG-1613)').toBe('タスクの参照')
})

const CASES = [
  { theme: 'light', locale: 'ja-JP' },
  { theme: 'dark', locale: 'ja-JP' },
  { theme: 'light', locale: 'en-US' },
  { theme: 'dark', locale: 'en-US' },
] as const

for (const { theme, locale } of CASES) {
  // Spec: IMPS-62, IMPS-63, IMPS-65
  test(`FR-006 (MUST, MUST NOT), ${theme}, ${locale}: PR-15 and PR-16 stay inside the panel at S-602 and at S-248, cut with an ellipsis, value kept`, async () => {
    test.setTimeout(180_000)
    if (browser === null) throw new Error('the reference browser was not opened')
    const context = await browser.newContext({ viewport: SCREEN, colorScheme: theme, locale })
    try {
      const page = await context.newPage()
      await page.goto(pathToFileURL(SHIPPED_BUILD).href)
      await readSettledDrawnSvg(page)
      await openOn(page, [SUBJECT.uid])
      for (const where of ['S-602', 'S-248'] as const) {
        if (where === 'S-248') await narrowToTheFloor(page)
        const read = await readPanel(page, DOCUMENT_NAME_TASK_GROUPS)
        expect(
          Math.abs(read.panelWidth - (where === 'S-602' ? S_602 : S_248)),
          `premise: the panel is ${where} wide (its divider line aside)`,
        ).toBeLessThanOrEqual(PANEL_EDGE_PX)
        for (const row of DOCUMENT_NAME_TASK_GROUPS) {
          const found = read.choosers.filter((one) => one.row === row)
          expect(found.length, `premise (${where}): ${row} draws a chooser`).toBeGreaterThan(0)
        }
        for (const chooser of read.choosers) {
          const label = `${chooser.row} at ${where}`
          expect(chooser.right, `${label}: ${FR_006_NO_OVERFLOW}`).toBeLessThanOrEqual(read.innerRight + SUBPIXEL)
          expect(chooser.textOverflow, `${label}: ${FR_006_ELLIPSIS}`).toBe('ellipsis')
        }
        const parent = read.choosers.find((one) => one.row === 'PR-15')
        expect(parent?.value, `PR-15 at ${where}: ${FR_006_VALUE_KEPT}`).toBe(String(SUBJECT.parentUid))
        expect(parent?.shownText, 'PR-15: the link keeps the whole name').toBe(SUBJECT.parentName)
        const assignee = read.choosers.find((one) => one.row === 'PR-16')
        expect(assignee?.shownText, 'PR-16: the closed field keeps the whole primary name (AS-5)').toBe(SUBJECT.assigneeShown)
        if (where === 'S-248') {
          expect(
            (parent?.shownTextWidth ?? 0) > (parent?.contentWidth ?? 0),
            'premise: at the floor the parent name is wider than its field, so the cut is exercised',
          ).toBe(true)
        }
      }
    } finally {
      await context.close()
    }
  })
}

test(`FR-006 "${FR_006_FLOOR}" -- a schema chooser (PR-17) keeps the needed width at S-248`, async () => {
  test.setTimeout(180_000)
  if (browser === null) throw new Error('the reference browser was not opened')
  const context = await browser.newContext({ viewport: SCREEN })
  try {
    const page = await context.newPage()
    await page.goto(pathToFileURL(SHIPPED_BUILD).href)
    await readSettledDrawnSvg(page)
    await openOn(page, MILESTONE_UIDS)
    await narrowToTheFloor(page)
    const read = await readPanel(page, ['PR-17'])
    const glyph = read.choosers[0]
    expect(glyph, 'premise: a milestone draws the PR-17 chooser').toBeDefined()
    expect(glyph?.contentWidth ?? 0, 'PR-17 is not narrowed below its longest choice').toBeGreaterThanOrEqual(
      (glyph?.longestOptionWidth ?? Number.POSITIVE_INFINITY) - SUBPIXEL,
    )
  } finally {
    await context.close()
  }
})
