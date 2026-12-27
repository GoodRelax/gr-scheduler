// File: cr-920-c1-an-embedded-document-with-offsets-converts-at-startup.test: CR-920 C1 spec-only system test on the built dist/index.html: BT-1 opens an embedded document with offsets converted (IMPS-2110).
import { expect, test, type Page } from '@playwright/test'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { VIEWPORT, enableAgentApi, launch, press, readDocument, savedFiles, settle } from '../use-case/uc-harness'

test.use({ viewport: VIEWPORT, locale: 'en-US' })

const CONTAINER = /(<script[^>]*id="embedded-document"[^>]*>)([\s\S]*?)(<\/script>)/

// Spec: IC-2, T-024
const writtenHtml = async (page: Page): Promise<string> => {
  const before = (await savedFiles(page)).length
  await press(page, 'IC-2')
  await page.click('[data-role="Save As Dialog"] [data-format="IO-7"]')
  await expect.poll(async () => (await savedFiles(page)).length).toBe(before + 1)
  await settle(page)
  return (await savedFiles(page))[before]!.text
}

// Spec: BT-1
const startFrom = async (page: Page, html: string): Promise<void> => {
  const path = join(mkdtempSync(join(tmpdir(), 'grs-cr-920-')), 'handed.html')
  writeFileSync(path, html)
  await page.goto(pathToFileURL(path).href)
  await page.waitForSelector('[data-role="Schedule Canvas"]')
  await settle(page)
}

// Spec: BT-1, IMPS-764, IMPS-2110, RS-112
test('BT-1 with IMPS-2110: an embedded start with a fraction and a finish in UTC open in UTC+09:00, and RS-112 counts 2', async ({ page }) => {
  await launch(page)
  const html = await writtenHtml(page)
  const found = CONTAINER.exec(html)
  expect(found, 'precondition: the written .html holds the embedded document').not.toBeNull()
  const root = JSON.parse(found![2]!) as { scheduleData: { scheduleDataTimeZone?: unknown; tasks: { start: string; finish: string }[] } }
  root.scheduleData.scheduleDataTimeZone = { utcOffset: '+09:00' }
  const task = root.scheduleData.tasks[0]!
  const [start, finish] = [task.start, task.finish]
  task.start = `${start}.500`
  task.finish = new Date(`${finish}+09:00`).toISOString()
  const embedded = JSON.stringify(root).replaceAll('<', '\\u003c')
  await startFrom(page, html.replace(CONTAINER, (_all, open: string, _text: string, close: string) => open + embedded + close))
  const told = await page.locator('body').innerText()
  expect(told).toContain('GRS converted 2 date-times with a time zone offset or fractional seconds to the time zone of the document (UTC+09:00)')
  await enableAgentApi(page)
  const opened = (await readDocument(page)).scheduleData.tasks?.[0]
  expect([opened?.start, opened?.finish]).toEqual([start, finish])
})
