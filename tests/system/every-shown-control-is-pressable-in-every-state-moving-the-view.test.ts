// File: every-shown-control-is-pressable-in-every-state-moving-the-view.test: Study 84 P9 on the shipped build: only moving the view (scroll and pan) changes no entrance's armed or faint state.

import { expect, test, type Browser, type Page } from '@playwright/test'
import { specTable } from '../contract/spec-table'
import { CLEARING_UP_MS, launchReferenceBrowser } from './live-app'
import { openDocument, openStage, settle, type Stage } from './cr-570-tree-state-stage'
import { documentOf } from './t-383-stage'
import { rowIdOf } from './w3-t1-stage'
import { rowOf } from './sws-case'

test.describe.configure({ timeout: 180_000 })

const icon = (id: string): string => rowOf(specTable('T-109'), id).id
const ROW = '[data-depth]'
// Spec: HF-10, HF-12, HF-16, HF-17, HF-20, HF-22, HF-23
const HEAD_ROW = ['IC-78', 'IC-92', 'IC-74', 'IC-173', 'IC-172', 'IC-93', 'IC-106'].map(icon)
const COLLAPSE_ALL = icon('IC-78')
const OTHER_HEAD = new Set(HEAD_ROW.filter((one) => one !== COLLAPSE_ALL))
const ROOT = rowIdOf(0)
const ROWS = 80

// Why: one root task group over 79 children, all drawn, so a scroll down takes the only top-level row off the screen
// Why: (the DFC-3856 condition); days wide enough that the four weeks of tasks leave room to pan sideways.
/** @purity pure */
function treeDocument(): string {
  return documentOf(ROWS, (doc) => {
    doc.scheduleData.taskGroups.forEach((group: Record<string, unknown>, index: number) => {
      if (index === 0) return
      group['parentTaskGroupId'] = ROOT
      group['siblingIndex'] = index - 1
    })
    doc.documentSettings.verticalZoom = { ratio: 1, automaticallyShownDepth: 5 }
    doc.documentSettings.dayWidthPx = 120
    doc.documentSettings.scrollPosition.leftEdgeDay = '2026-03-01'
  })
}

let browser: Browser | null = null

test.beforeAll(async () => {
  browser = await launchReferenceBrowser()
})

test.afterAll(async () => {
  test.setTimeout(CLEARING_UP_MS)
  await browser?.close()
})

// Spec: FR-029, IMPS-1108
// Why: the faint mark is aria-disabled or data-enabled=false; the pressed (armed) mark is data-pressed or aria-pressed.
/** @purity semi-pure-mutable */
async function armingOf(page: Page): Promise<Record<string, string>> {
  return page.evaluate((row: string) => {
    const out: Record<string, string> = {}
    for (const one of Array.from(document.querySelectorAll('[data-icon]'))) {
      const box = one.getBoundingClientRect()
      if (box.width === 0 || box.height === 0 || one.closest(row) !== null) continue
      const part = one.closest('[data-role]')?.getAttribute('data-role') ?? '(no part)'
      let key = `${part}/${one.getAttribute('data-icon') ?? ''}`
      for (let n = 2; key in out; n += 1) key = `${part}/${one.getAttribute('data-icon') ?? ''}#${String(n)}`
      out[key] = ['aria-disabled', 'data-enabled', 'data-pressed', 'aria-pressed'].map((name) => `${name}=${one.getAttribute(name) ?? '-'}`).join(' ')
    }
    return out
  }, ROW)
}

/** @purity semi-pure-mutable */
async function lanesPoint(page: Page): Promise<{ x: number; y: number }> {
  return page.evaluate((row: string) => {
    const right = Math.max(...Array.from(document.querySelectorAll(row)).map((one) => one.getBoundingClientRect().right))
    const bar = document.querySelector('[data-role="Scrollbars"][data-axis="vertical"]')?.getBoundingClientRect()
    const end = bar === undefined ? window.innerWidth : bar.left
    return { x: Math.round((right + end) / 2), y: Math.round(window.innerHeight * 0.7) }
  }, ROW)
}

/** @purity semi-pure-mutable */
async function rowsInView(page: Page): Promise<string[]> {
  return page.evaluate(
    (row: string) =>
      Array.from(document.querySelectorAll(row))
        .filter((one) => {
          const box = one.getBoundingClientRect()
          return box.height > 0 && box.bottom > 0 && box.top < window.innerHeight
        })
        .map((one) => one.getAttribute('data-group-id') ?? ''),
    ROW,
  )
}

/** @purity semi-pure-mutable */
async function planLefts(page: Page): Promise<Record<string, number>> {
  return page.evaluate(() =>
    Object.fromEntries(
      Array.from(document.querySelectorAll('[data-role="Schedule Canvas"] svg [data-figure$="-plan"]')).map((one) => [
        one.getAttribute('data-figure') ?? '',
        Math.round(one.getBoundingClientRect().left),
      ]),
    ),
  )
}

// Spec: MK-1
/** @purity non-pure */
async function scrollTaskGroups(page: Page, deltaY: number): Promise<void> {
  const before = await rowsInView(page)
  const at = await lanesPoint(page)
  await page.mouse.move(at.x, at.y)
  for (let notch = 0; notch < 3; notch += 1) {
    await page.mouse.wheel(0, deltaY)
    await settle(page)
  }
  const after = await rowsInView(page)
  expect(after, 'premise: the wheel scrolled the task groups').not.toEqual(before)
  if (deltaY > 0) expect(after, 'premise: the only top-level task group left the screen').not.toContain(ROOT)
}

// Spec: MK-5
/** @purity non-pure */
async function panSchedule(page: Page, deltaY: number): Promise<void> {
  const before = await planLefts(page)
  const at = await lanesPoint(page)
  await page.mouse.move(at.x, at.y)
  await page.keyboard.down('Control')
  await page.keyboard.down('Shift')
  for (let notch = 0; notch < 3; notch += 1) await page.mouse.wheel(0, deltaY)
  await page.keyboard.up('Shift')
  await page.keyboard.up('Control')
  await settle(page)
  const after = await planLefts(page)
  const moved = Object.keys(before).filter((name) => name in after && after[name] !== before[name])
  expect(moved.length, 'premise: the wheel panned the schedule sideways').toBeGreaterThan(0)
}

/** @purity pure */
function only(arming: Readonly<Record<string, string>>, keep: (one: string) => boolean): Record<string, string> {
  return Object.fromEntries(Object.entries(arming).filter(([key]) => keep(key.split('/').pop()?.replace(/#\d+$/, '') ?? '')))
}

interface ViewCase {
  readonly title: string
  readonly move: 'scroll' | 'pan'
  readonly keep: (one: string) => boolean
  readonly red?: string
}

const VIEW_CASES: readonly ViewCase[] = [
  {
    title: 'IMPS-1981: scrolling the only top-level task group off the screen and back leaves the head "Collapse all" (IC-78) as it was',
    move: 'scroll',
    keep: (one) => one === COLLAPSE_ALL,
  },
  { title: 'IMPS-1981: scrolling the task groups down and back up leaves the other four head entrances as they were', move: 'scroll', keep: (one) => OTHER_HEAD.has(one) },
  { title: 'IMPS-1108: scrolling the task groups down and back up leaves every other shown entrance as it was', move: 'scroll', keep: (one) => !HEAD_ROW.includes(one) },
  { title: 'IMPS-1981: panning the schedule right and back left leaves the seven head entrances as they were', move: 'pan', keep: (one) => HEAD_ROW.includes(one) },
  { title: 'IMPS-1108: panning the schedule right and back left leaves every other shown entrance as it was', move: 'pan', keep: (one) => !HEAD_ROW.includes(one) },
]

test.describe('P9 moving the view arms and slopes nothing', () => {
  for (const one of VIEW_CASES) {
    // Spec: IMPS-1981, IMPS-1979, IMPS-1108, IMPS-1109, IMPS-1116, HF-12, UN-8, MK-1, MK-5
    test(one.title, async () => {
      if (one.red !== undefined) test.fail(true, one.red)
      if (browser === null) throw new Error('the reference browser was not opened')
      const stage: Stage = await openStage(browser)
      try {
        const { page } = stage
        await openDocument(page, 'sweep-tree.json', treeDocument())
        const before = only(await armingOf(page), one.keep)
        expect(Object.keys(before).length, 'premise: entrances of this group are shown').toBeGreaterThan(0)
        const move = one.move === 'scroll' ? scrollTaskGroups : panSchedule
        await move(page, 400)
        expect(only(await armingOf(page), one.keep), `after the ${one.move} one way`).toEqual(before)
        await move(page, -400)
        expect(only(await armingOf(page), one.keep), `after the ${one.move} back`).toEqual(before)
      } finally {
        await stage.close()
      }
    })
  }
})
