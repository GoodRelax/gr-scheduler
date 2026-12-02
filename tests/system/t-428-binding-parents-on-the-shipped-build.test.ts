// T-428 on the shipped build: an unbindable child in a batch is told by an NT-1 notice, and the armed parent setting shows PK-17 over the whole canvas

import { expect, test, type Browser, type Page } from '@playwright/test'
import { bare, specTable } from '../contract/spec-table'
import { settledReading } from './after-paint'
import { CLEARING_UP_MS, launchReferenceBrowser } from './live-app'
import { openDocument, openStage, pressEntrance, reasonWords, settle, type Stage } from './cr-570-tree-state-stage'
import { selectedTaskUids } from './cr-721-stage'
import { rowOf } from './sws-case'
import { readDocumentOf, taskGroupsDocument } from './w3-t1-stage'

const NOTIFICATION_AREA = `[data-role="${bare(rowOf(specTable('T-103'), 'U-57').cells[0] ?? '')}"]`
const CANVAS = '[data-role="Schedule Canvas"]'
const ARM_PARENT_TASK = 'IC-142'

// Why: task 3 hangs under task 1, so task 1 cannot be bound under task 3 (RS-55); task 2 alone could.
const DOCUMENT = (): string => taskGroupsDocument({ rows: 3, parentTaskOf: { 3: 1 } })

let browser: Browser | null = null

test.beforeAll(async () => {
  browser = await launchReferenceBrowser()
})

test.afterAll(async () => {
  test.setTimeout(CLEARING_UP_MS)
  await browser?.close()
})

/** @purity non-pure */
async function stage(): Promise<Stage> {
  if (browser === null) throw new Error('no browser')
  const opened = await openStage(browser)
  await openDocument(opened.page, 't-428.json', DOCUMENT())
  return opened
}

/** @purity semi-pure-mutable */
async function barCenter(page: Page, uid: number): Promise<{ x: number; y: number }> {
  const at = await page.evaluate((wanted: number) => {
    const r = document.querySelector(`[data-figure="task-${wanted}-plan"]`)?.getBoundingClientRect()
    return r === undefined ? null : { x: r.x + r.width / 2, y: r.y + r.height / 2 }
  }, uid)
  if (at === null) throw new Error(`task ${uid} has no plan bar on the screen`)
  return at
}

/** @purity semi-pure-mutable */
async function parentOf(page: Page, uid: number): Promise<number | null> {
  const held = await readDocumentOf(page)
  return (held.scheduleData.tasks as { uid: number; parentTaskUid?: number }[]).find((one) => one.uid === uid)?.parentTaskUid ?? null
}

/** @purity semi-pure-mutable */
async function cursorAt(page: Page, x: number, y: number): Promise<string> {
  await page.mouse.move(x, y)
  const read = (): Promise<string> =>
    page.evaluate((at: { x: number; y: number }) => {
      for (let one: Element | null = document.elementFromPoint(at.x, at.y); one !== null; one = one.parentElement) {
        const cursor = getComputedStyle(one).cursor
        if (cursor !== 'auto' && cursor !== '') return cursor
      }
      return 'auto'
    }, { x, y })
  return settledReading(page, read)
}

/** @purity non-pure */
async function dragFrom(page: Page, from: number, to: number): Promise<void> {
  const start = await barCenter(page, from)
  const end = await barCenter(page, to)
  await page.mouse.move(start.x, start.y)
  await page.mouse.down()
  await page.mouse.move(end.x, end.y, { steps: 10 })
  await page.mouse.up()
  await settle(page)
}

test.describe('T-428 binding parents on the shipped build', () => {
  test.setTimeout(180_000)

  // Why: the control -- the same gesture with task 2 alone binds it, so the refusal below comes from task 1.
  test('control: task 2 alone dragged onto task 3 is bound under it', async () => {
    const opened = await stage()
    try {
      const page = opened.page
      const second = await barCenter(page, 2)
      await page.mouse.click(second.x, second.y)
      await settle(page)
      expect(await pressEntrance(page, ARM_PARENT_TASK)).toBe(true)
      await dragFrom(page, 2, 3)
      expect(await parentOf(page, 2)).toBe(3)
    } finally {
      await opened.close()
    }
  })

  // Temporary: DFC-3844 -- nothing is written, but no NT-1 notice with the RS-55 words stands in the Notification Area. Until: DFC-3844 is fixed.
  // Spec: IMPS-1422
  test.fail('children 1 and 2 dragged onto task 3: nothing is written and NT-1 tells RS-55', async () => {
    const opened = await stage()
    try {
      const page = opened.page
      const first = await barCenter(page, 1)
      const second = await barCenter(page, 2)
      await page.mouse.click(first.x, first.y)
      await page.keyboard.down('Shift')
      await page.mouse.click(second.x, second.y)
      await page.keyboard.up('Shift')
      await settle(page)
      expect(await selectedTaskUids(page), 'premise: tasks 1 and 2 are selected').toEqual([1, 2])
      expect(await pressEntrance(page, ARM_PARENT_TASK), 'IC-142 is on the screen').toBe(true)
      const before = JSON.stringify((await readDocumentOf(page)).scheduleData)
      await dragFrom(page, 2, 3)
      expect(JSON.stringify((await readDocumentOf(page)).scheduleData), 'nothing is written').toBe(before)
      const told = await page.evaluate((selector: string) => document.querySelector(selector)?.textContent ?? '', NOTIFICATION_AREA)
      expect(reasonWords('RS-55').some((words) => told.includes(words)), `RS-55 is told; the area said: ${told}`).toBe(true)
    } finally {
      await opened.close()
    }
  })

  // Spec: IMPS-1426
  test('armed, the pointer takes the PK-17 shape over a bar and over an empty spot of the canvas alike', async () => {
    const opened = await stage()
    try {
      const page = opened.page
      const canvas = await page.locator(CANVAS).boundingBox()
      if (canvas === null) throw new Error('premise: the canvas is drawn')
      const empty = { x: canvas.x + canvas.width * 0.7, y: canvas.y + canvas.height - 30 }
      const bar = await barCenter(page, 2)
      const unarmed = await cursorAt(page, empty.x, empty.y)
      expect(await pressEntrance(page, ARM_PARENT_TASK)).toBe(true)
      const armedEmpty = await cursorAt(page, empty.x, empty.y)
      const armedBar = await cursorAt(page, bar.x, bar.y)
      expect(armedEmpty, 'PK-17 is a drawn shape').toContain('url(')
      expect(armedBar).toBe(armedEmpty)
      expect(armedEmpty).not.toBe(unarmed)
    } finally {
      await opened.close()
    }
  })
})
