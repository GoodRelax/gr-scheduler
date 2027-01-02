// File: t-336-enter-settles-a-name-under-the-minimized-help-more.test: FR-036 table T-336 on the shipped build: with the help minimized, Enter still settles an in-place name edit (SK-19, second rung).

import { expect, test, type Page } from '@playwright/test'

import { VIEWPORT, press, readDocument, settle } from '../use-case/uc-harness'
import { newDocument, opened, pull } from './manual-scenarios-stage'

test.use({ viewport: VIEWPORT, locale: 'en-US' })

const HELP = '[data-role="Help Window"]'
const NAME = 'Integration test'

// Why: IC-23 places a Task and opens its name for typing in place; Enter is the only key pressed after the text.
const placeAndName = async (page: Page): Promise<string | undefined> => {
  await press(page, 'IC-23')
  await pull(page, { x: 655, y: 88 }, { x: 768, y: 88 })
  await page.keyboard.type(NAME)
  await page.keyboard.press('Enter')
  await settle(page)
  const tasks = (await readDocument(page)).scheduleData.tasks
  expect(tasks, 'premise: one Task is placed').toHaveLength(1)
  return tasks[0]!['name'] as string | undefined
}

test('premise: with no help open, Enter settles the name typed in place', async ({ page }) => {
  await opened(page)
  await newDocument(page)
  expect(await placeAndName(page)).toBe(NAME)
})

// Spec: HN-3
test('HN-3: with the help minimized, Enter settles the name typed in place', async ({ page }) => {
  await opened(page)
  await newDocument(page)
  await press(page, 'IC-22')
  await expect(page.locator(HELP), 'premise: IC-22 opens the help').toHaveCount(1)
  const normal = (await page.locator(HELP).boundingBox())!
  await press(page, 'IC-129', HELP)
  const small = (await page.locator(HELP).boundingBox())!
  expect(small.height, 'premise: IC-129 leaves only the title bar (WB-2)').toBeLessThan(normal.height / 2)
  expect(await placeAndName(page)).toBe(NAME)
  await expect(page.locator(HELP), 'the minimized help stays').toHaveCount(1)
})
