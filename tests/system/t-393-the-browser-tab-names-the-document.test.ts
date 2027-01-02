// File: t-393-the-browser-tab-names-the-document.test: T-393 on the built page: the browser tab heading names the open document, and `Untitled` stays one word in either screen language.

import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { VIEWPORT, launch, openByDrop, press, settle } from '../use-case/uc-harness'
import { grsJsonFileOf, heldDocumentOf } from '../fixtures/grs-json-file-document'

test.use({ viewport: VIEWPORT, locale: 'en-US' })

const TEMPLATE = heldDocumentOf(JSON.parse(readFileSync(resolve('src', 'framework', 'single-html-shell', 'startup-template.json'), 'utf8'))) as Record<string, any>

const documentTitled = (title: string | null): string => {
  const document = structuredClone(TEMPLATE)
  if (title === null) delete document.scheduleData.project.title
  else document.scheduleData.project.title = title
  return JSON.stringify(grsJsonFileOf(document))
}

// Spec: IMPS-311
test('T-393 the tab heading follows the title of the document that is open', async ({ page }) => {
  await launch(page)
  await openByDrop(page, 'basic.json', documentTitled('Basic design plan'))
  await expect.poll(() => page.title()).toContain('Basic design plan')
  await openByDrop(page, 'integration.json', documentTitled('Integration test plan'))
  await expect.poll(() => page.title()).toContain('Integration test plan')
  expect(await page.title()).not.toContain('Basic design plan')
})

// Spec: IMPS-314
test('T-393 a document without a title keeps the tab heading Untitled when the screen language is switched', async ({ page }) => {
  await launch(page)
  await openByDrop(page, 'untitled.json', documentTitled(null))
  await expect.poll(() => page.title()).toBe('Untitled')
  const headerBefore = await page.locator('[data-role="App Header"]').innerText()
  await press(page, 'IC-21')
  await settle(page)
  const headerAfter = await page.locator('[data-role="App Header"]').innerText()
  const canvasLanguage = await page.evaluate(() => document.documentElement.lang)
  expect(headerAfter !== headerBefore || canvasLanguage !== 'en', 'premise: the screen language switched').toBe(true)
  expect(await page.title()).toBe('Untitled')
})
