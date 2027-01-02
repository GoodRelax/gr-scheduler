// File: t-450-the-search-window-follows-the-document.test: Table T-450 (FR-151) spec-only cases on the shipped build: the Search Window is not an S-99g surface, and its table follows the document.

import { expect, test, type Page } from '@playwright/test'

import { bare, specTable } from '../contract/spec-table'
import { VIEWPORT, press, settle } from '../use-case/uc-harness'
import { applied, documentWithTask, newDocument, opened } from './manual-scenarios-stage'
import { rowOf } from './sws-case'

test.use({ viewport: VIEWPORT, locale: 'ja-JP', channel: 'msedge' })
test.describe.configure({ timeout: 180_000 })

const T_103 = specTable('T-103')
const T_109 = specTable('T-109')
const roleOf = (id: string): string => `[data-role="${bare(rowOf(T_103, id).by['確定名（英）'] ?? '')}"]`
const SEARCH = roleOf('U-64')
const SAVE_AS = roleOf('U-54')
const CHOOSE_FORMAT = rowOf(T_109, 'IC-2').id
const UNDO = rowOf(T_109, 'IC-5').id

// Spec: SK-24
const OPEN_SEARCH = (() => {
  const said = (rowOf(specTable('T-036'), 'SK-24').cells[1] ?? '').replace(/`|\*/g, '').trim()
  return said
    .split(/\s*＋\s*/)
    .map((part) => (part === 'Ctrl' ? 'Control' : part.length === 1 ? part.toLowerCase() : part))
    .join('+')
})()

/** @purity non-pure */
async function isOpen(page: Page, selector: string): Promise<boolean> {
  return page.evaluate((wanted) => {
    const found = document.querySelector(wanted) as HTMLElement | null
    return found !== null && found.checkVisibility() && found.getBoundingClientRect().height > 0
  }, selector)
}

/** @purity non-pure */
async function listedTasks(page: Page): Promise<number[]> {
  return page.evaluate((search) => [...document.querySelectorAll(`${search} [data-search-task]`)].map((one) => Number(one.getAttribute('data-search-task'))).sort((a, b) => a - b), SEARCH)
}

/** @purity non-pure */
async function searchFor(page: Page, word: string): Promise<void> {
  await page.keyboard.press(OPEN_SEARCH)
  await settle(page)
  await page.keyboard.type(word)
  await settle(page)
}

// Spec: IMPS-1867
test('the Search Window stays open beside an open surface, and Esc closes the surface first, the window after', async ({ page }) => {
  await opened(page)
  await documentWithTask(page, 'Basic design')
  await searchFor(page, 'Basic')
  expect(await isOpen(page, SEARCH), 'premise: the Search Window is open').toBe(true)
  await press(page, CHOOSE_FORMAT)
  expect(await isOpen(page, SAVE_AS), 'premise: the Save As Dialog, an S-99g surface, is open').toBe(true)
  expect(await isOpen(page, SEARCH), 'opening a surface does not replace the Search Window').toBe(true)
  await page.keyboard.press('Escape')
  await settle(page)
  expect(await isOpen(page, SAVE_AS), 'the first Esc closes the surface').toBe(false)
  expect(await isOpen(page, SEARCH), 'the first Esc leaves the Search Window').toBe(true)
  await page.keyboard.press('Escape')
  await settle(page)
  expect(await isOpen(page, SEARCH), 'the next Esc closes the Search Window at the open-window step').toBe(false)
})

// Spec: IMPS-1868, IMPS-1869
test('the table is rebuilt on an edit, an undo and a replaced document while the Search Window stays open', async ({ page }) => {
  await opened(page)
  const uid = await documentWithTask(page, 'Basic design')
  await searchFor(page, 'Basic')
  expect(await listedTasks(page), 'premise: the matching task is listed').toEqual([uid])
  await applied(page, [{ type: 'editTask', taskUid: uid, set: { name: 'Integration test' } }], 'the task is renamed')
  expect(await listedTasks(page), 'after the edit the renamed task no longer matches').toEqual([])
  await press(page, UNDO)
  expect(await listedTasks(page), 'after the undo it is listed again').toEqual([uid])
  const made = await applied(
    page,
    [{ type: 'createTask', taskShape: 'rectangle', start: '2026-12-08T08:00:00', finish: '2026-12-10T17:00:00', taskGroupId: (await page.evaluate(() => (window as any).grSchedulerAgentApi.readDocument().scheduleData.taskGroups[0].id)) as string }],
    'a second task is made',
  )
  const second = made.createdUids![0]!
  await applied(page, [{ type: 'editTask', taskUid: second, set: { name: 'Basic review' } }], 'it is named to match')
  expect(await listedTasks(page), 'a new matching task joins the table').toEqual([uid, second].sort((a, b) => a - b))
  await newDocument(page)
  expect(await isOpen(page, SEARCH), 'premise: the Search Window is still open').toBe(true)
  expect(await listedTasks(page), 'the replaced document lists none of the old tasks').toEqual([])
})
