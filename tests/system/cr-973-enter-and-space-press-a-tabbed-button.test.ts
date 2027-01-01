// File: cr-973-enter-and-space-press-a-tabbed-button.test: CR-973: Enter and Space press the button the Tab key moved the focus to, once, and leave every other Enter and Space as they were (IMPS-2370, IMPS-2371, IMPS-2372, IMPS-2373, IMPS-2374, SK-19).

import { expect, test, type Page } from '@playwright/test'

import { icon, launch, openByDrop, openThroughIc1, press, settle } from '../use-case/uc-harness'
import { taskGroupsDocument } from './w3-t1-stage'

const OPEN_AS = '[data-role="Open As Dialog"]'
const SAVE_AS = '[data-role="Save As Dialog"]'
const HELP = '[data-role="Help Window"]'
const PANEL = '[data-role="Properties Panel"]'
const NOTICE = '[data-role="Notification Area"] button'
const CONFIRMATION = '[data-role="Confirmation Message"]'
const PALETTE = '[data-role="Command Palette"]'
const DATE_GRID_LINES = 'IC-42'
const TAB_LIMIT = 250

const isFocused = (page: Page, selector: string): Promise<boolean> =>
  page.evaluate((one) => document.activeElement !== null && document.activeElement === document.querySelector(one), selector)

const tabTo = async (page: Page, selector: string): Promise<void> => {
  for (let at = 0; at < TAB_LIMIT; at++) {
    await page.keyboard.press('Tab')
    if (await isFocused(page, selector)) return
  }
  throw new Error(`Tab never reached ${selector}`)
}
const isPressed = (page: Page, id: string): Promise<string | null> => page.locator(icon(id, PALETTE)).getAttribute('data-pressed')
const start = async (page: Page): Promise<void> => {
  await launch(page)
  await openByDrop(page, 'plan.json', taskGroupsDocument({ rows: 3, title: 'Plan' }))
}

// Spec: SCN-730, IMPS-2370
for (const key of ['Enter', 'Space'] as const) {
  test.describe(`Scenario: SCN-730 ${key} presses the button the Tab key moved the focus to`, () => {
    test('a Command Palette button turns the date grid lines over, and the button keeps the focus for the next press', async ({ page }) => {
      await start(page)
      const before = await isPressed(page, DATE_GRID_LINES)
      await tabTo(page, icon(DATE_GRID_LINES, PALETTE))
      await page.keyboard.press(key)
      await settle(page)
      expect(await isPressed(page, DATE_GRID_LINES)).not.toBe(before)
      expect(await isFocused(page, icon(DATE_GRID_LINES, PALETTE)), 'IMPS-2374').toBe(true)
      await page.keyboard.press(key)
      await settle(page)
      expect(await isPressed(page, DATE_GRID_LINES)).toBe(before)
    })

    test('the Open As Dialog replaces the document, and the Save As Dialog and the Help Window close', async ({ page }) => {
      await start(page)
      await openThroughIc1(page, 'other.json', taskGroupsDocument({ rows: 1, title: 'Other' }), null)
      await tabTo(page, icon('IC-71', OPEN_AS))
      await page.keyboard.press(key)
      await settle(page)
      await expect(page.locator(OPEN_AS)).toHaveCount(0)
      await expect(page.locator('[data-role="Project Title"]')).toContainText('Other')
      for (const [entry, surface] of [['IC-2', SAVE_AS], ['IC-22', HELP]] as const) {
        await press(page, entry)
        await tabTo(page, icon('IC-52', surface))
        await page.keyboard.press(key)
        await settle(page)
        await expect(page.locator(surface)).toHaveCount(0)
      }
    })

    test('No answers the Confirmation Message', async ({ page }) => {
      await start(page)
      await press(page, 'IC-93')
      await page.keyboard.press('Enter')
      await press(page, 'IC-98')
      await expect(page.locator(CONFIRMATION)).toHaveCount(1)
      await tabTo(page, `${CONFIRMATION} [data-confirmation-answer="cancel"]`)
      await page.keyboard.press(key)
      await settle(page)
      await expect(page.locator(CONFIRMATION)).toHaveCount(0)
      await expect(page.locator('[data-role="Project Title"]')).toContainText('Plan')
    })
  })
}

// Spec: SCN-731, IMPS-2370, SK-19
test('Scenario: SCN-731 after a mouse press, Space presses no button and Enter closes the Properties Panel as before', async ({ page }) => {
  await start(page)
  await tabTo(page, icon(DATE_GRID_LINES, PALETTE))
  await press(page, 'IC-17')
  await expect(page.locator(PANEL)).toBeVisible()
  await press(page, DATE_GRID_LINES, PALETTE)
  const before = await isPressed(page, DATE_GRID_LINES)
  await page.locator(icon(DATE_GRID_LINES, PALETTE)).focus()
  await page.keyboard.press('Space')
  await settle(page)
  expect(await isPressed(page, DATE_GRID_LINES)).toBe(before)
  await expect(page.locator(PANEL)).toBeVisible()
  await page.keyboard.press('Enter')
  await settle(page)
  await expect(page.locator(PANEL)).toBeHidden()
  expect(await isPressed(page, DATE_GRID_LINES)).toBe(before)
})

// Spec: SCN-732, SK-19, NT-8
test('Scenario: SCN-732 Enter dismisses the standing notification first, and the next Enter presses the button', async ({ page }) => {
  await start(page)
  await openByDrop(page, 'broken.json', '{ not json').catch(() => undefined)
  await expect(page.locator(NOTICE)).toHaveCount(1)
  const before = await isPressed(page, DATE_GRID_LINES)
  await tabTo(page, icon(DATE_GRID_LINES, PALETTE))
  await page.keyboard.press('Enter')
  await settle(page)
  await expect(page.locator(NOTICE)).toHaveCount(0)
  expect(await isPressed(page, DATE_GRID_LINES)).toBe(before)
  await page.keyboard.press('Enter')
  await settle(page)
  expect(await isPressed(page, DATE_GRID_LINES)).not.toBe(before)
})

// Spec: SCN-733, IMPS-2372
test('Scenario: SCN-733 a key held down presses the button once', async ({ page }) => {
  await start(page)
  for (const key of ['Enter', 'Space']) {
    const before = await isPressed(page, DATE_GRID_LINES)
    if (!(await isFocused(page, icon(DATE_GRID_LINES, PALETTE)))) await tabTo(page, icon(DATE_GRID_LINES, PALETTE))
    for (let at = 0; at < 4; at++) await page.keyboard.down(key)
    await page.keyboard.up(key)
    await settle(page)
    expect(await isPressed(page, DATE_GRID_LINES), key).not.toBe(before)
  }
})

// Spec: SCN-734, IMPS-2371, IN-5a
test('Scenario: SCN-734 Space typed into a field stays a character, and Enter there settles the field', async ({ page }) => {
  await start(page)
  await tabTo(page, icon(DATE_GRID_LINES, PALETTE))
  const before = await isPressed(page, DATE_GRID_LINES)
  await page.keyboard.press('Control+f')
  await settle(page)
  await page.keyboard.type('a b')
  await page.keyboard.press('Enter')
  await settle(page)
  expect(await page.evaluate(() => (document.activeElement as HTMLInputElement).value)).toBe('a b')
  expect(await isPressed(page, DATE_GRID_LINES)).toBe(before)
})
