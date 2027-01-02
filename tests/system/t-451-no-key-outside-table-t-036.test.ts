// File: t-451-no-key-outside-table-t-036.test: Spec-only cases of table T-451 on the shipped build: no key outside table T-036 acts, no keyboard path places a figure, and Enter keeps the panel under a question.

import { expect, test, type Page } from '@playwright/test'

import { applied, middle, opened, PANEL, pressAt } from './manual-scenarios-stage'
import { figureBox, openByDrop, press, readDocument, settle, VIEWPORT } from '../use-case/uc-harness'
import { scenarioDocument } from '../use-case/uc-scenario-document'

const DOCUMENT = scenarioDocument({
  groups: ['Lane'],
  statusDate: '2026-12-09',
  leftEdgeDay: '2026-11-30',
  dayWidthPx: 40,
  tasks: [
    { uid: 1, name: 'Basic design', group: 'Lane', start: '2026-12-01', finish: '2026-12-04', actualStart: '2026-12-01', actualStop: '2026-12-02' },
    { uid: 2, name: 'Detailed design', group: 'Lane', start: '2026-12-07', finish: '2026-12-11' },
  ],
})

// Spec: T-036
// Why: every letter, digit, F-key and navigation key, plain, with Ctrl and with Alt, less the assignments of T-036
// (N, P, F; F1, F2, F11; Ctrl + A, C, V, Z, Y, O, S, F, R) and the browser's own window keys (Ctrl + N, T, W, P).
function unassignedKeys(): string[] {
  const letters = 'abcdefghijklmnopqrstuvwxyz'.split('')
  const plain = [...letters.filter((one) => !'npf'.includes(one)), ...'0123456789'.split(''), 'F3', 'F4', 'F5', 'F6', 'F7', 'F8', 'F9', 'F10', 'F12', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', 'Space', 'Insert']
  const withCtrl = letters.filter((one) => !'acvzyosfrntwp'.includes(one)).map((one) => `Control+${one}`)
  const withAlt = letters.map((one) => `Alt+${one}`)
  return [...plain, ...withCtrl, ...withAlt]
}

// Why: the state a key could change -- the document (with its view), the open surfaces, the selection.
async function snapshot(page: Page): Promise<string> {
  const held = await readDocument(page)
  const surfaces = await page.evaluate(() => [...document.querySelectorAll('[data-role]')].map((one) => one.getAttribute('data-role')).sort().join('|'))
  const selection = await page.evaluate(() => JSON.stringify((window as any).grSchedulerAgentApi.readSelection()))
  return JSON.stringify({ document: held, surfaces, selection })
}

async function pressAndReadPrevented(page: Page, key: string): Promise<boolean> {
  await page.evaluate(() => {
    ;(window as any).__p8Prevented = false
    window.addEventListener('keydown', (event) => { (window as any).__p8Prevented ||= event.defaultPrevented }, { once: true })
  })
  await page.keyboard.press(key)
  return page.evaluate(() => (window as any).__p8Prevented as boolean)
}

async function openedWithDocument(page: Page): Promise<void> {
  await page.setViewportSize(VIEWPORT)
  await opened(page)
  await openByDrop(page, 'keys.json', DOCUMENT)
}

test.describe('T-451 -- the shortcut keys on the shipped build', () => {
  test.setTimeout(240_000)

  // Spec: IMPS-1874
  test('IMPS-1874: no key outside T-036 changes the document, a surface or the selection, nor stops the browser default', async ({ page }) => {
    await openedWithDocument(page)
    const held = await snapshot(page)
    const assignedStops = await pressAndReadPrevented(page, 'p')
    await settle(page)
    expect({ stops: assignedStops, changes: (await snapshot(page)) !== held }, 'premise: the sweep sees an assigned key (SK-14) act').toEqual({ stops: true, changes: true })
    await page.keyboard.press('p')
    await settle(page)
    const acted: string[] = []
    for (const key of unassignedKeys()) {
      const before = await snapshot(page)
      const prevented = await pressAndReadPrevented(page, key)
      await settle(page)
      if (prevented || (await snapshot(page)) !== before) acted.push(key + (prevented ? ' (default stopped)' : ' (state changed)'))
    }
    expect(acted).toEqual([])
  })

  // Spec: IMPS-1875
  test('IMPS-1875: with each placing tool armed, no key places a figure (SK-1 and SK-1a have no assignment)', async ({ page }) => {
    await openedWithDocument(page)
    const counts = async (): Promise<string> => {
      const data = (await readDocument(page)).scheduleData
      return JSON.stringify([data.tasks.length, (data.commentBoxes ?? []).length, (data.highlightBoxes ?? []).length])
    }
    const before = await counts()
    for (const tool of ['IC-25', 'IC-27', 'IC-35', 'IC-36']) {
      await press(page, tool)
      for (const key of ['Enter', 'Space', 'Insert', 'a', 'Control+v', 'Shift+Enter']) await page.keyboard.press(key)
      await settle(page)
      expect(await counts(), `no figure is placed by a key while ${tool} is armed`).toBe(before)
      await page.keyboard.press('Escape')
      await page.keyboard.press('Escape')
      await settle(page)
    }
  })

  // Spec: IMPS-1877
  test('IMPS-1877: while a question (U-55) stands over the Properties Panel, Enter does not close the panel', async ({ page }) => {
    await openedWithDocument(page)
    await applied(page, [{ type: 'editTask', taskUid: 1, set: { name: 'Basic design A' } }], 'an unsaved edit stands')
    await pressAt(page, middle((await figureBox(page, 'task-2-plan'))!))
    await expect(page.locator(PANEL), 'premise: the Properties Panel shows the pressed task').toHaveCount(1)
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
    await page.keyboard.press('n')
    await settle(page)
    await expect(page.locator('[data-role="Confirmation Message"]'), 'premise: SK-25 asks before the unsaved edit is dropped').toHaveCount(1)
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
    await page.keyboard.press('Enter')
    await settle(page)
    await expect(page.locator(PANEL)).toHaveCount(1)
  })
})
