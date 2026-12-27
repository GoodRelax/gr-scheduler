// File: t-623-the-record-keeps-the-newest-more.test: FR-102 table T-623 on the shipped build: a record longer than S-207 keeps the newest entries, says how many it dropped, and is not saved.

import { expect, test } from '@playwright/test'

import { bare, specTable } from '../contract/spec-table'
import { VIEWPORT, press, readDocument, settle } from '../use-case/uc-harness'
import { opened } from './manual-scenarios-stage'

test.use({ viewport: VIEWPORT, locale: 'en-US' })

// Spec: S-207
const LIMIT = Number(/\d+/.exec(bare(specTable('T-206').rows.find((one) => one.id === 'S-207')?.cells[1] ?? ''))?.[0] ?? NaN)

// Why: the clipboard of a headless browser cannot be read back; this stand-in keeps what the page hands it.
const CLIPBOARD_STAND_IN = `(() => {
  window.__grsClipboard = []
  const clipboard = {
    writeText: async (text) => { window.__grsClipboard.push(String(text)) },
    write: async (items) => {
      for (const item of items) for (const type of item.types) window.__grsClipboard.push(await (await item.getType(type)).text())
    },
    readText: async () => window.__grsClipboard[window.__grsClipboard.length - 1] ?? '',
  }
  Object.defineProperty(navigator, 'clipboard', { value: clipboard, configurable: true })
})()`

// Spec: IMPS-824
test('IMPS-824: past S-207 entries the record drops the oldest, heads itself with the dropped count, and the document holds none of it', async ({ page }) => {
  test.setTimeout(300_000)
  await page.addInitScript(CLIPBOARD_STAND_IN)
  await opened(page)
  expect(Number.isFinite(LIMIT), 'premise: table T-206 gives S-207').toBe(true)
  await press(page, 'IC-76')
  // Why: every pointer move is one input entry and its frame another, so this many moves pass S-207 well.
  for (let i = 0; i < LIMIT * 1.5; i += 1) await page.mouse.move(800 + (i % 200), 500 + (i % 7))
  await settle(page)
  await press(page, 'IC-76')
  await expect.poll(() => page.evaluate(() => (window as any).__grsClipboard.length), { message: 'premise: stopping hands the record to the clipboard (IMPS-822)' }).toBeGreaterThan(0)
  const text = await page.evaluate(() => (window as any).__grsClipboard.at(-1) as string)
  const lines = text.split(/\r?\n/).filter((one) => one.trim() !== '')
  // Why: an entry line is "<sequence> TAB <time> TAB <kind> TAB <what>"; the head is every line before the first entry.
  const isEntry = (one: string): boolean => /^\d+\t/.test(one)
  const head = lines.slice(0, Math.max(0, lines.findIndex(isEntry)))
  const entries = lines.filter(isEntry).map((one) => one.split('\t'))
  const sequence = (cells: readonly string[]): number => Number(cells[0])
  const shown = `head: ${JSON.stringify(head)}; first entry: ${entries[0]?.join(' | ')}`
  expect(entries.at(-1)?.at(-1), `premise: the last line is the stop line (IMPS-821): ${lines.at(-1)}`).toBe('stopped entrance=IC-76')
  expect(entries.some((cells) => cells.at(-1) === 'started entrance=IC-76'), `the oldest entry, the start line, was dropped (${shown})`).toBe(false)
  expect(entries.length, 'the record keeps at most S-207 entries').toBeLessThanOrEqual(LIMIT)
  expect(sequence(entries.at(-1)!) - sequence(entries[0]!) + 1, 'the kept entries are the newest run, none missing between').toBe(entries.length)
  const told = head.join(' ').match(/\d+/g)?.map(Number) ?? []
  const dropped = [sequence(entries[0]!) - 1, sequence(entries[0]!)]
  expect(told.some((one) => dropped.includes(one)), `the head tells how many entries were dropped (${shown})`).toBe(true)
  expect(JSON.stringify(await readDocument(page)).includes('entrance=IC-76'), 'the document holds no record').toBe(false)
})
