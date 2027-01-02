// File: dfc-3856-the-root-head-on-the-frozen-owner-plan.test: DFC-3856 and BGQA17 on the shipped build: the five head controls of the Task Group Panel on the plan the owner saw.

import { expect, test, type Browser, type Page } from '@playwright/test'
import { join } from 'node:path'
import { readRepoFile } from '../spec-files'
import { bare, specTable } from '../contract/spec-table'
import { heldDocumentOf } from '../fixtures/grs-json-file-document'
import { CLEARING_UP_MS, launchReferenceBrowser, readDrawnSvg } from './live-app'
import { entranceRuledBy, keyOf, openStage, pressEntrance, settle, type Stage } from './cr-570-tree-state-stage'
import { rowOf } from './sws-case'

// Why: the plan the owner saw on 2026-12-03 06:02:00, frozen but for its version line (CR-905), the CR-955 key conversion and the CR-961 key names; 89 task groups, 71 folded.
const FROZEN_PLAN = readRepoFile(join(process.cwd(), 'plan', 'snapshots', 'gr-scheduler-plan-2026-12-03T0602.json'), 'utf8')

const roleOf = (id: string): string => `[data-role="${bare(rowOf(specTable('T-103'), id).cells[0] ?? '')}"]`
const SEARCH_WINDOW = roleOf('U-64')
const OPEN = rowOf(specTable('T-109'), 'IC-1').id
const REPLACE = rowOf(specTable('T-109'), 'IC-71').id
const ENTER = rowOf(specTable('T-109'), 'IC-143').id
const COLLAPSE_EVERY = entranceRuledBy('HF-12')
const OPEN_TOP_LEVEL = entranceRuledBy('HF-16')
const OPEN_EVERY = entranceRuledBy('HF-10')
const ADD_TOP = entranceRuledBy('HF-17')
const DELETE_EVERY = entranceRuledBy('HF-20')
const HEAD = [COLLAPSE_EVERY, OPEN_TOP_LEVEL, OPEN_EVERY, ADD_TOP, DELETE_EVERY] as const

type HeadState = Readonly<Record<string, boolean>>

/** @purity pure */
function headState(collapseEvery: boolean, openTopLevel: boolean, openEvery: boolean): HeadState {
  return { [COLLAPSE_EVERY]: collapseEvery, [OPEN_TOP_LEVEL]: openTopLevel, [OPEN_EVERY]: openEvery, [ADD_TOP]: true, [DELETE_EVERY]: true }
}

/** @purity semi-pure-mutable */
async function readHead(page: Page): Promise<HeadState> {
  const read = await page.evaluate((icons: readonly string[]) => icons.map((icon) => {
    const entry = document.querySelector(`[data-role="Task Group Panel"] [data-icon="${icon}"]`)
    return [icon, entry?.getAttribute('data-enabled') === 'true'] as const
  }), [...HEAD])
  return Object.fromEntries(read)
}

/** @purity semi-pure-mutable */
async function showModes(page: Page): Promise<string> {
  const held = heldDocumentOf(await page.evaluate(() => (window as unknown as { grSchedulerAgentApi: { readDocument(): object } }).grSchedulerAgentApi.readDocument()))
  return JSON.stringify((held.scheduleData.taskGroups ?? []).map((one: { showMode?: string }) => one.showMode ?? 'automatic'))
}

/** @purity semi-pure-mutable */
async function isTopRowOnScreen(page: Page, name: string): Promise<boolean> {
  return page.evaluate((wanted: string) => {
    const panel = document.querySelector('[data-role="Task Group Panel"]')?.getBoundingClientRect()
    const tree = document.querySelector('[data-role="Task Group Title Tree"]')
    if (panel === undefined || tree === null) return false
    return Array.from(tree.querySelectorAll('*')).some((one) => {
      if ((one as HTMLElement).innerText?.trim() !== wanted) return false
      const box = one.getBoundingClientRect()
      return box.height > 0 && box.bottom > panel.top && box.top < panel.bottom
    })
  }, name)
}

const PLAN = heldDocumentOf(JSON.parse(FROZEN_PLAN)) as { scheduleData: { project: { title: string }; taskGroups: { name: string; parentTaskGroupId?: string }[] } }
const PLAN_TITLE = PLAN.scheduleData.project.title
const TOP_LEVEL_NAMES = PLAN.scheduleData.taskGroups.filter((one) => one.parentTaskGroupId === undefined).map((one) => one.name)

/** @purity non-pure */
async function scrollTopLevelRowsAway(page: Page): Promise<void> {
  for (let turn = 0; turn < 12; turn += 1) {
    const onScreen = await Promise.all(TOP_LEVEL_NAMES.map((name) => isTopRowOnScreen(page, name)))
    if (!onScreen.includes(true)) return
    await page.mouse.move(1200, 700)
    await page.mouse.wheel(0, 500)
    await settle(page)
  }
  throw new Error('the top-level rows stayed on the screen after twelve turns of the wheel')
}

let browser: Browser | null = null

test.beforeAll(async () => {
  browser = await launchReferenceBrowser()
})

test.afterAll(async () => {
  test.setTimeout(CLEARING_UP_MS)
  await browser?.close()
})

// Spec: OP-3, IC-1, IC-71
/** @purity non-pure */
async function openedOnTheFrozenPlan(): Promise<Stage> {
  if (browser === null) throw new Error('no browser')
  const stage = await openStage(browser)
  const { page } = stage
  await page.evaluate((next: { name: string; text: string }) => {
    ;((window as unknown as Record<string, { next: unknown }>)['grsCr570'] as { next: unknown }).next = next
  }, { name: 'gr-scheduler-plan.json', text: FROZEN_PLAN })
  const drawnBefore = await readDrawnSvg(page)
  expect(await pressEntrance(page, OPEN), 'IC-1 is on the screen').toBe(true)
  const isReplaceAsked = await page
    .waitForSelector(`[data-icon="${REPLACE}"]`, { state: 'visible', timeout: 5_000 })
    .then(() => true, () => false)
  if (isReplaceAsked) expect(await pressEntrance(page, REPLACE)).toBe(true)
  await expect.poll(() => readDrawnSvg(page), { message: 'the frozen plan was opened and drawn', timeout: 30_000 }).not.toBe(drawnBefore)
  await settle(page)
  expect(await page.evaluate(() => document.body.innerText), 'the frozen plan is the document on the screen').toContain(PLAN_TITLE)
  return stage
}

test.describe('BGQA17 the root head controls on the plan the owner saw', () => {
  test.setTimeout(400_000)

  test('HF-16: right after opening, Open Top Level is faint while Collapse Every and Open Every can be pressed', async () => {
    const stage = await openedOnTheFrozenPlan()
    try {
      const { page } = stage
      // Spec: HF-10, HF-12, HF-16, IMPS-1990
      expect(await readHead(page), 'the three top-level task groups are drawn, 71 below them are folded').toEqual(headState(true, false, true))
      const before = await showModes(page)
      await pressEntrance(page, OPEN_TOP_LEVEL)
      // Spec: IMPS-1108
      expect(await showModes(page), 'a press of the faint Open Top Level changes nothing').toBe(before)
    } finally {
      await stage.close()
    }
  })

  test('HF-10: after Open Every, Open Every and Open Top Level are faint and Collapse Every can be pressed', async () => {
    const stage = await openedOnTheFrozenPlan()
    try {
      const { page } = stage
      const before = await showModes(page)
      await pressEntrance(page, OPEN_EVERY)
      expect(await showModes(page), 'HR-1: Open Every opened the folded task groups').not.toBe(before)
      expect(await readHead(page), 'nothing is left to open').toEqual(headState(true, false, false))
    } finally {
      await stage.close()
    }
  })

  test('IMPS-1981: after Open Every and a scroll that takes every top-level row away, Collapse Every can still be pressed and folds', async () => {
    const stage = await openedOnTheFrozenPlan()
    try {
      const { page } = stage
      await pressEntrance(page, OPEN_EVERY)
      await scrollTopLevelRowsAway(page)
      // Spec: IMPS-1108, HF-12
      expect(await readHead(page), 'the scroll changes no head control (the owner saw all three faint)').toEqual(headState(true, false, false))
      const before = await showModes(page)
      await pressEntrance(page, COLLAPSE_EVERY)
      expect(await showModes(page), 'HR-2: Collapse Every folded the task groups').not.toBe(before)
    } finally {
      await stage.close()
    }
  })

  test('HF-12: after Collapse Every, Collapse Every is faint, and Open Top Level brings back the top level alone', async () => {
    const stage = await openedOnTheFrozenPlan()
    try {
      const { page } = stage
      await pressEntrance(page, COLLAPSE_EVERY)
      expect(await readHead(page), 'every top-level task group is folded into the head').toEqual(headState(false, true, true))
      const folded = await showModes(page)
      await pressEntrance(page, OPEN_TOP_LEVEL)
      // Spec: HF-16, HR-7, IMPS-1990
      expect(await showModes(page), 'Open Top Level brought the top-level task groups back').not.toBe(folded)
      expect(await readHead(page), 'the top level is drawn again and the levels below stay folded').toEqual(headState(true, false, true))
    } finally {
      await stage.close()
    }
  })

  test('TV-11: with the Schedule Filter on, every head control is uncovered and keeps its state', async () => {
    const stage = await openedOnTheFrozenPlan()
    try {
      const { page } = stage
      const before = await readHead(page)
      await page.keyboard.press(keyOf('SK-24'))
      await settle(page)
      await page.click(`${SEARCH_WINDOW} [data-search-shown-all]`)
      await settle(page)
      await page.click(`${SEARCH_WINDOW} [data-icon="${ENTER}"]`)
      await settle(page)
      expect(await readHead(page), 'the filter changes no head control').toEqual(before)
      const covered = await page.evaluate((icons: readonly string[]) => icons.filter((icon) => {
        const entry = document.querySelector(`[data-role="Task Group Panel"] [data-icon="${icon}"]`)
        const box = entry?.getBoundingClientRect()
        if (entry === null || entry === undefined || box === undefined) return true
        const top = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)
        return top === null || !(top === entry || entry.contains(top))
      }), [...HEAD])
      expect(covered, 'HF-10: no head control is covered by the Filtered by Checks Bar').toEqual([])
    } finally {
      await stage.close()
    }
  })
})
