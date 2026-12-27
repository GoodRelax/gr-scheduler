// File: t-242-t-633-the-watermark-on-the-built-page.test: DFC-3703 spec-only cases on the built page: FR-086 table T-633 and FR-020 table T-242 -- the watermark name, password and pictures.
import { expect, test, type Page } from '@playwright/test'
import { bare, specTable } from '../contract/spec-table'
import { VIEWPORT, enableAgentApi, launch, press, settle } from '../use-case/uc-harness'

test.use({ viewport: VIEWPORT, locale: 'en-US' })

const cellOf = (table: string, id: string, index: number): string => {
  const row = specTable(table).rows.find((one) => one.id === id)
  if (row === undefined) throw new Error(`table ${table} has no row ${id}`)
  return bare(row.cells[index] ?? '').replace(/`/g, '').trim()
}
// Spec: S-99a, S-100
const DEFAULT_NAME = cellOf('T-206', 'S-99a', 1)
const DEFAULT_PASSWORD = cellOf('T-207', 'S-100', 1)
const UNLOCK = '[data-role="Watermark Unlock"]'
const STAMP = /^(.+) (\d{4}-\d\d-\d\dT\d{2}:\d{2}:\d{2}Z)$/

const markTexts = (page: Page): Promise<readonly string[]> =>
  page.evaluate(() => [...document.querySelectorAll('[data-role="Watermark"] text')].map((one) => one.textContent ?? ''))

const exportedSvg = (page: Page): Promise<string> =>
  page.evaluate(async () => {
    const api = (window as unknown as { grSchedulerAgentApi: { exportSvg(): unknown } }).grSchedulerAgentApi
    const made = (await api.exportSvg()) as { isAccepted: boolean; exportedContent?: string }
    return made.isAccepted ? String(made.exportedContent ?? '') : ''
  })

// Why: IX-18 writes the build time into the picture's <metadata data-grs-built-at="..."/>, a UTC stamp that is not the watermark, so the watermark is looked for outside it.
const withoutBuildTime = (svg: string): string => svg.replace(/<metadata data-grs-built-at="[^"]*"\/>/, '')

const unlockWith = async (page: Page, password: string): Promise<void> => {
  await press(page, 'IC-41')
  await expect(page.locator(UNLOCK), 'premise: IC-41 raises the unlock surface (WM-6)').toHaveCount(1)
  await page.fill(UNLOCK + ' input[type="password"]', password)
  await page.click(UNLOCK + ' [data-confirmation-answer="proceed"]')
  await settle(page)
}

test('premise: the spec gives a default name and a default password', () => {
  expect(DEFAULT_NAME.length).toBeGreaterThan(0)
  expect(DEFAULT_PASSWORD.length).toBeGreaterThan(0)
})

// Spec: IMPS-867, IMPS-868
test('IMPS-867 / IMPS-868: a first opening asks for no name and draws every watermark with the S-99a default', async ({ page }) => {
  await launch(page)
  await expect(page.locator('[data-role="Confirmation Message"]'), 'no question stands before the Schedule Canvas').toHaveCount(0)
  await expect(page.locator(UNLOCK)).toHaveCount(0)
  const texts = await markTexts(page)
  expect(texts.length, 'premise: the watermark is drawn').toBeGreaterThan(0)
  for (const text of texts) expect(STAMP.exec(text)?.[1], text).toBe(DEFAULT_NAME)
})

// Spec: IMPS-869
test('IMPS-869: with no password set, the T-207 default unlocks; nothing stored holds the raw password', async ({ page }) => {
  await launch(page)
  await unlockWith(page, DEFAULT_PASSWORD + '-not')
  await expect(page.locator(UNLOCK), 'a wrong answer leaves the surface standing (WM-8)').toHaveCount(1)
  await page.keyboard.press('Escape')
  await settle(page)
  expect((await markTexts(page)).length, 'premise: the watermark is still on').toBeGreaterThan(0)
  await unlockWith(page, DEFAULT_PASSWORD)
  await expect(page.locator(UNLOCK)).toHaveCount(0)
  expect(await markTexts(page)).toEqual([])
  const stored = await page.evaluate(() => JSON.stringify({ ...localStorage }))
  expect(stored.includes(DEFAULT_PASSWORD), 'the raw password is not kept in localStorage').toBe(false)
})

// Spec: WM-2
test('WM-2: the exported picture carries the watermark while it is shown, and none once it is hidden on screen', async ({ page }) => {
  await launch(page)
  await enableAgentApi(page)
  const shown = await exportedSvg(page)
  expect(shown.length, 'premise: the picture is exported').toBeGreaterThan(0)
  const stamp = (await markTexts(page))[0] ?? ''
  expect(STAMP.test(stamp), 'premise: the screen shows the stamp').toBe(true)
  expect(shown).toContain(DEFAULT_NAME + ' ')
  expect(withoutBuildTime(shown)).toMatch(/data-role="Watermark"|\d{4}-\d\d-\d\dT\d{2}:\d{2}:\d{2}Z/)
  await unlockWith(page, DEFAULT_PASSWORD)
  const hidden = await exportedSvg(page)
  expect(hidden.length, 'premise: the picture is exported').toBeGreaterThan(0)
  expect(hidden, 'premise: IX-18 writes the build time').toContain('grs-built-at')
  expect(withoutBuildTime(hidden)).not.toMatch(/\d{4}-\d\d-\d\dT\d{2}:\d{2}:\d{2}Z/)
  expect(hidden).not.toContain('data-role="Watermark"')
})

// Spec: WM-3
test('WM-3: taking a picture with the watermark shown raises no question about it', async ({ page }) => {
  await launch(page)
  await enableAgentApi(page)
  expect((await markTexts(page)).length, 'premise: the watermark is shown').toBeGreaterThan(0)
  await exportedSvg(page)
  await press(page, 'IC-3')
  await settle(page)
  await expect(page.locator('[data-role="Confirmation Message"]')).toHaveCount(0)
  await expect(page.locator(UNLOCK)).toHaveCount(0)
})
