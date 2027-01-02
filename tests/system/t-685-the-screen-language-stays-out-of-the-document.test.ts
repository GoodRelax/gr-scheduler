// File: t-685-the-screen-language-stays-out-of-the-document.test: Table T-685 (FR-038) spec-only cases on the shipped build: the screen language is not saved in the document, and a start reads the last choice.

import { expect, test, type Browser, type Page } from '@playwright/test'

import { VIEWPORT, launch, readDocument, settle } from '../use-case/uc-harness'
import { opened } from './manual-scenarios-stage'

test.setTimeout(180_000)

/** @purity non-pure */
async function screenLanguage(page: Page): Promise<string | null> {
  return page.getAttribute('[data-icon="IC-21"]', 'data-language')
}

/** @purity non-pure */
async function pressLanguage(page: Page): Promise<void> {
  await page.click('[data-icon="IC-21"]')
  await settle(page)
}

/** @purity non-pure */
async function pageIn(browser: Browser, locale: string): Promise<Page> {
  const context = await browser.newContext({ viewport: VIEWPORT, locale })
  return context.newPage()
}

// Spec: IMPS-1186
test('IMPS-1186: switching the screen language leaves the document exactly as it was', async ({ browser }) => {
  const page = await pageIn(browser, 'en-US')
  await opened(page)
  const before = await readDocument(page)
  const from = await screenLanguage(page)
  await pressLanguage(page)
  expect(await screenLanguage(page), 'premise: IC-21 switched the screen language').not.toBe(from)
  expect(await readDocument(page)).toEqual(before)
  await page.context().close()
})

// Spec: IMPS-1192
test('IMPS-1192: with nothing stored, a start follows the browser language', async ({ browser }) => {
  for (const [locale, language] of [['ja-JP', 'ja'], ['en-US', 'en']] as const) {
    const page = await pageIn(browser, locale)
    await launch(page)
    expect(await screenLanguage(page), locale).toBe(language)
    await page.context().close()
  }
})

// Spec: IMPS-1192
test('IMPS-1192: a start opens in the language chosen last, and in the browser language when the store cannot be read', async ({ browser }) => {
  const page = await pageIn(browser, 'en-US')
  await launch(page)
  expect(await screenLanguage(page), 'premise: the browser language starts it').toBe('en')
  await pressLanguage(page)
  expect(await screenLanguage(page), 'premise: IC-21 chose ja').toBe('ja')
  await page.reload()
  await page.waitForSelector('[data-role="Schedule Canvas"]')
  await settle(page)
  expect(await screenLanguage(page), 'the language chosen last').toBe('ja')
  await page.addInitScript(() => {
    Storage.prototype.getItem = () => {
      throw new DOMException('refused', 'SecurityError')
    }
  })
  await page.reload()
  await page.waitForSelector('[data-role="Schedule Canvas"]')
  await settle(page)
  expect(await screenLanguage(page), 'the store refuses, so the browser language').toBe('en')
  await page.context().close()
})
