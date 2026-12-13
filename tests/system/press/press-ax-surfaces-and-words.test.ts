// Press (prebeta 2026-12): ledger rows at jissoku-machi pressed on the shipped build dist/index.html. Spec-only.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { bare, specTable } from '../../contract/spec-table'
import { readStateMachineView } from '../../contract/state-machine-manuscript'
import { taskBodyPoint } from '../live-app'
import { VIEWPORT, icon, launch, openByDrop, openThroughIc1, readDocument, settle } from '../../use-case/uc-harness'
import { cancelRelayConnectionDialog } from '../relay-connection-dialog'

test.describe.configure({ mode: 'serial', timeout: 180_000 })

const EN_NAME = '\u78ba\u5b9a\u540d\uff08\u82f1\uff09'
const nameOf = (id: string): string => bare(specTable('T-103').rows.find((one) => one.id === id)?.by[EN_NAME] ?? '')
const roleOf = (id: string): string => `[data-role="${nameOf(id)}"]`
const DEFAULT = '\u65e2\u5b9a'
const S_542_MS = Number(/\d+/.exec(specTable('T-206').rows.find((one) => one.id === 'S-542')?.by[DEFAULT] ?? '')?.[0] ?? '')

type Words = { ja: string; en: string }
const DICTIONARY = JSON.parse(readFileSync(join(process.cwd(), 'docs', 'spec', '_source', 'display-words.json'), 'utf8')) as Record<string, any>
const headingOf = (surface: string): Words | undefined => (DICTIONARY['surfaces'] as Array<{ name: string; heading: Words }>).find((one) => one.name === surface)?.heading
const reasonText = (id: string): Words => (DICTIONARY['reasons'] as Array<{ specTableRowId: string; text: Words }>).find((one) => one.specTableRowId === id)!.text

// Spec: T-280
type Carried = { name: string; rows?: string[] }
const OPEN_SURFACE_ROWS: string[] = (() => {
  const regions = (readStateMachineView() as { regions: Array<{ machines?: Array<{ name: string; states: Array<{ key: string; carries: Carried[] }> }> }> }).regions
  return (
    regions
      .flatMap((region) => region.machines ?? [])
      .find((machine) => machine.name === 'openSurfaceStateMachine')
      ?.states.find((state) => state.key === 'open')
      ?.carries.find((carried) => carried.name === 'surfaceName')?.rows ?? []
  )
})()

const HEADER = roleOf('U-31')
const PALETTE = roleOf('U-26')
const ROSTER = roleOf('U-49')
const SAVE_AS = roleOf('U-54')
const OPEN_AS = roleOf('U-56')
const SEARCH = roleOf('U-64')
const NOTICES = '[data-role="Notification Area"]'
const CARDS = `${NOTICES} [data-notice-box]`

let page: Page

// Why: IC-20 toggles, so it is pressed only while the Agent API is off.
const enableAgentApi = async (_page?: Page): Promise<void> => {
  if ((await page.evaluate(() => typeof (window as unknown as { grSchedulerAgentApi?: unknown }).grSchedulerAgentApi)) === 'object') return
  await page.click('[data-icon="IC-20"]')
  await cancelRelayConnectionDialog(page)
  await expect.poll(() => page.evaluate(() => typeof (window as unknown as { grSchedulerAgentApi?: unknown }).grSchedulerAgentApi)).toBe('object')
  await settle(page)
}

type Api = { readStamp(): unknown }
const stamp = (): Promise<string> => page.evaluate(() => JSON.stringify((window as unknown as { grSchedulerAgentApi: Api }).grSchedulerAgentApi.readStamp()))
const cards = (): Promise<number> => page.locator(CARDS).count()
const pressAt = async (x: number, y: number): Promise<void> => {
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.up()
  await settle(page)
}
const pressSelector = async (selector: string): Promise<void> => {
  const box = await page.locator(selector).first().boundingBox()
  expect(box, `${selector} is on the screen`).not.toBeNull()
  await pressAt(box!.x + box!.width / 2, box!.y + box!.height / 2)
}
const closeSurface = async (selector: string): Promise<void> => {
  if ((await page.locator(selector).count()) === 0) return
  await page.click(`${selector} [data-icon="IC-52"]`)
  await settle(page)
}
// Why: GRS JSON omits a property that has no value (never null), so an untitled document carries no title key.
const currentJson = async (title: string | null): Promise<string> => {
  const doc = await readDocument(page)
  const { title: _old, ...rest } = doc.scheduleData.project
  return JSON.stringify({ ...doc, scheduleData: { ...doc.scheduleData, project: title === null ? rest : { ...rest, title } } })
}

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage({ viewport: VIEWPORT, locale: 'ja-JP' })
  await launch(page)
  await enableAgentApi(page)
})
test.afterAll(async () => {
  await page.close()
})

// Spec: FR-029, T-280, PI-18, RS-27, IC-2, IC-52, U-56, U-54
test('DFC-703: while the Open As Dialog awaits, IC-2 changes no surface and puts up no card; closed by IC-52 it comes back on Ctrl+O; with nothing open IC-2 opens the Save As Dialog', async () => {
  const text = await currentJson('Press AX')
  await openThroughIc1(page, 'press-ax.json', text, null)
  await expect(page.locator(OPEN_AS), 'premise: U-56 awaits an answer').toHaveCount(1)
  const cards0 = await cards()
  await page.click(icon('IC-2', HEADER), { force: true })
  await settle(page)
  const whileAwaiting = { openAs: await page.locator(OPEN_AS).count(), saveAs: await page.locator(SAVE_AS).count(), cards: await cards() }
  await closeSurface(OPEN_AS)
  const closed = await page.locator(OPEN_AS).count()
  await page.evaluate((given) => {
    ;(window as unknown as { __grsNextOpen: unknown }).__grsNextOpen = given
  }, { name: 'press-ax.json', text })
  await page.mouse.move(VIEWPORT.width / 2, VIEWPORT.height / 2)
  await page.keyboard.press('Control+o')
  await page.waitForSelector(OPEN_AS, { timeout: 5_000 }).catch(() => undefined)
  await settle(page)
  const reopened = await page.locator(OPEN_AS).count()
  await closeSurface(OPEN_AS)
  await page.click(icon('IC-2', HEADER))
  await settle(page)
  const control = await page.locator(SAVE_AS).count()
  await closeSurface(SAVE_AS)
  test.info().annotations.push({
    type: 'measured',
    description: `U-56 awaiting, IC-2 pressed: U-56 ${whileAwaiting.openAs}, U-54 ${whileAwaiting.saveAs}, cards ${cards0} -> ${whileAwaiting.cards}; IC-52 closed it (${closed} left); Ctrl+O shows U-56 again: ${reopened}; nothing open, IC-2 opens U-54: ${control}`,
  })
  expect(whileAwaiting).toEqual({ openAs: 1, saveAs: 0, cards: cards0 })
  expect(closed).toBe(0)
  expect(reopened).toBe(1)
  expect(control).toBe(1)
})

// Spec: T-280, T-103, U-54, U-56, U-60, FR-038, FR-020
test('DFC-721: each surface of the T-280 surfaceName rows that a press opens carries its T-103 name (and its dictionary heading where it has one); FR-074 and FR-088 are no surface names', async () => {
  const opened: Array<{ row: string; role: string; count: number; heading: string; text: string }> = []
  const read = async (row: string): Promise<void> => {
    const role = nameOf(row)
    const count = await page.locator(`[data-role="${role}"]`).count()
    const text = count > 0 ? (await page.locator(`[data-role="${role}"]`).first().innerText()).replace(/\s+/g, ' ') : ''
    opened.push({ row, role, count, heading: headingOf(role)?.ja ?? '', text: text.slice(0, 80) })
  }
  await page.click(icon('IC-2', HEADER))
  await settle(page)
  await read('U-54')
  await closeSurface(SAVE_AS)
  await openThroughIc1(page, 'press-ax.json', await currentJson('Press AX'), null)
  await read('U-56')
  await closeSurface(OPEN_AS)
  await pressSelector(`${PALETTE} [data-icon="IC-41"]`)
  await page.waitForSelector(roleOf('U-60'), { timeout: 5_000 }).catch(() => undefined)
  await read('U-60')
  await page.keyboard.press('Escape')
  await settle(page)
  if ((await page.locator(roleOf('U-60')).count()) > 0) {
    await page.click(`${roleOf('U-60')} [data-confirmation-answer="cancel"]`)
    await settle(page)
  }
  const strayRoles = await page.evaluate(() => Array.from(document.querySelectorAll('[data-role="FR-074"], [data-role="FR-088"]')).length)
  test.info().annotations.push({ type: 'measured', description: `T-280 surfaceName rows ${JSON.stringify(OPEN_SURFACE_ROWS)}; opened ${JSON.stringify(opened)}; elements named FR-074/FR-088: ${strayRoles}` })
  expect(OPEN_SURFACE_ROWS).toEqual(expect.arrayContaining(['U-54', 'U-56', 'U-60']))
  expect(OPEN_SURFACE_ROWS).not.toContain('FR-074')
  expect(OPEN_SURFACE_ROWS).not.toContain('FR-088')
  for (const one of opened) {
    expect(one.count, `${one.row} opens as ${one.role}`).toBe(1)
    if (one.heading !== '') expect(one.text, `${one.row} shows its heading`).toContain(one.heading)
  }
  expect(strayRoles).toBe(0)
})

// Spec: FR-035, IMPS-313, IMPS-314, OP-16, U-56, IC-21, IC-71
test('DFC-1780: a document without a title shows Untitled in the Open As Dialog document-name row and as the tab heading, in either screen language', async () => {
  const button = `${HEADER} [data-icon="IC-21"]`
  await openThroughIc1(page, 'press-ax-untitled.json', await currentJson(null), null)
  await expect(page.locator(OPEN_AS), 'premise: U-56 awaits').toHaveCount(1)
  const rowJa = (await page.locator(OPEN_AS).innerText()).split('\n').map((one) => one.trim())
  await page.click(`${OPEN_AS} [data-icon="IC-71"]`)
  await settle(page)
  if ((await page.locator('[data-role="Confirmation"] [data-confirmation-answer="proceed"]').count()) > 0) {
    await page.click('[data-role="Confirmation"] [data-confirmation-answer="proceed"]')
    await settle(page)
  }
  await enableAgentApi(page)
  const stored = (await readDocument(page)).scheduleData.project['title']
  const tabJa = await page.title()
  const languageBefore = await page.getAttribute(button, 'data-language')
  for (let i = 0; i < 3 && (await page.getAttribute(button, 'data-language')) === languageBefore; i++) await pressSelector(button)
  const languageAfter = await page.getAttribute(button, 'data-language')
  const tabOther = await page.title()
  await openThroughIc1(page, 'press-ax-untitled.json', await currentJson(null), null)
  const rowOther = (await page.locator(OPEN_AS).innerText()).split('\n').map((one) => one.trim())
  await closeSurface(OPEN_AS)
  for (let i = 0; i < 3 && (await page.getAttribute(button, 'data-language')) !== languageBefore; i++) await pressSelector(button)
  test.info().annotations.push({
    type: 'measured',
    description: `stored title ${JSON.stringify(stored)}; U-56 lines (${languageBefore}) ${JSON.stringify(rowJa)}; tab "${tabJa}"; language ${languageBefore} -> ${languageAfter}: tab "${tabOther}", U-56 lines ${JSON.stringify(rowOther)}`,
  })
  expect(stored ?? null).toBeNull()
  expect(languageAfter, 'premise: the screen language changed').not.toBe(languageBefore)
  const nameRow = (lines: string[]): boolean => lines.some((one) => /[:\uff1a]\s*Untitled$/.test(one))
  expect(nameRow(rowJa), 'OP-16 row 3 names the document Untitled').toBe(true)
  expect(nameRow(rowOther), 'OP-16 row 3 names the document Untitled').toBe(true)
  expect(tabJa).toBe('Untitled')
  expect(tabOther).toBe('Untitled')
})

// Spec: FR-099, FR-029, IC-66, IC-63, RS-27, CM-42, RQ-4
test('DFC-541: after a resource is deleted from the Resource List, a second IC-66 press writes nothing and puts up no card naming the gone resource', async () => {
  const original = await readDocument(page)
  const sd = original.scheduleData as Record<string, any>
  const highest = Math.max(Number(sd['highestIssuedUid'] ?? 0), ...original.scheduleData.tasks.map((one) => Number(one['uid'])), ...(original.scheduleData.resources ?? []).map((one) => Number(one['uid'])))
  const spare = { uid: highest + 1, name: 'Press AX Spare', type: 1, isCostResource: false }
  const edited = { ...original, scheduleData: { ...original.scheduleData, highestIssuedUid: highest + 1, resources: [...(original.scheduleData.resources ?? []), spare] } }
  await openByDrop(page, 'press-ax-spare.json', JSON.stringify(edited))
  await enableAgentApi(page)
  if ((await page.locator(`${ROSTER} tbody tr`).count()) === 0) await pressSelector(`${PALETTE} [data-icon="IC-62"]`)
  await expect(page.locator(`${ROSTER} tbody tr`).first()).toBeVisible()
  await pressSelector(`${ROSTER} thead th[data-column="RQ-4"] [data-icon="IC-122"]`)
  await pressSelector(`${ROSTER} [data-search-filter-menu] [data-icon="IC-126"]`)
  await pressSelector(`${ROSTER} [data-search-filter-menu] input[data-search-filter-value="0"]`)
  await page.keyboard.press('Escape')
  await settle(page)
  await pressSelector(`${ROSTER} [data-icon="IC-63"]`)
  const before = ((await readDocument(page)).scheduleData.resources ?? []).map((one) => String(one['name']))
  await pressSelector(`${ROSTER} [data-icon="IC-66"]`)
  if ((await page.locator('[data-role="Confirmation"] [data-confirmation-answer="proceed"]').count()) > 0) {
    await page.click('[data-role="Confirmation"] [data-confirmation-answer="proceed"]')
    await settle(page)
  }
  const afterFirst = ((await readDocument(page)).scheduleData.resources ?? []).map((one) => String(one['name']))
  const enabled = await page.getAttribute(`${ROSTER} [data-icon="IC-66"]`, 'data-enabled')
  const cards0 = await cards()
  const stamp0 = await stamp()
  await page.click(`${ROSTER} [data-icon="IC-66"]`, { force: true })
  await settle(page)
  const cards1 = await cards()
  const stamp1 = await stamp()
  const notices = await page.locator(NOTICES).innerText().catch(() => '')
  const afterSecond = ((await readDocument(page)).scheduleData.resources ?? []).map((one) => String(one['name']))
  await closeSurface(ROSTER)
  test.info().annotations.push({
    type: 'measured',
    description: `resources ${before.length} -> ${afterFirst.length} after the first IC-66 (spare gone ${!afterFirst.includes(spare.name)}); IC-66 data-enabled ${String(enabled)}; second press: cards ${cards0} -> ${cards1}, stamp unchanged ${stamp1 === stamp0}, notices "${notices.replace(/\n/g, ' / ')}", resources ${afterSecond.length}`,
  })
  expect(before, 'premise: the spare is in the document').toContain(spare.name)
  expect(afterFirst, 'premise: the first press deleted the spare').not.toContain(spare.name)
  expect(enabled, 'the chosen set lost the gone resource, so IC-66 has nothing to delete').toBe('false')
  expect(cards1).toBe(cards0)
  expect(notices).not.toContain(spare.name)
  expect(stamp1).toBe(stamp0)
  expect(afterSecond).toEqual(afterFirst)
})

// Spec: FR-076, NT-2, NT-8, RS-27, RS-86, S-542, IV-12
test('DFC-2166: a faint entrance puts up no card (RS-27 not shown); a timed notice (RS-86) holds while the pointer is over it and leaves S-542 after the pointer goes', async () => {
  const cards0 = await cards()
  if ((await page.locator(ROSTER).count()) === 0) await page.click(`${PALETTE} [data-icon="IC-62"]`)
  await settle(page)
  await expect(page.locator(`${ROSTER} [data-icon="IC-64"]`)).toBeVisible()
  if ((await page.getAttribute(`${ROSTER} [data-icon="IC-64"]`, 'data-enabled')) === 'true') await pressSelector(`${ROSTER} [data-icon="IC-64"]`)
  const faint = await page.getAttribute(`${ROSTER} [data-icon="IC-64"]`, 'data-enabled')
  await page.click(`${ROSTER} [data-icon="IC-64"]`, { force: true })
  await settle(page)
  const cardsAfterFaint = await cards()
  await closeSurface(ROSTER)
  const at = await taskBodyPoint(page)
  expect(at, 'premise: a task body can be double-clicked').not.toBeNull()
  await page.mouse.dblclick(at!.x, at!.y)
  await settle(page)
  const fades = page.locator('[data-role="Properties Panel"] div[data-field-row="PR-14"] input[type="number"]')
  await fades.nth(0).fill('999')
  await page.keyboard.press('Enter')
  await settle(page)
  await fades.nth(1).fill('999')
  await page.keyboard.press('Enter')
  await settle(page)
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
  const timed = page.locator(`${NOTICES} [data-notice-box~="RS-86"]`)
  await expect(timed, 'premise: RS-86 is told').toHaveCount(1)
  const told = await timed.innerText()
  const box = (await timed.boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.waitForTimeout(S_542_MS + 1000)
  const heldWhileOver = await timed.count()
  await page.mouse.move(VIEWPORT.width - 5, VIEWPORT.height - 5)
  const leftAt = Date.now()
  await page.waitForTimeout(S_542_MS / 2)
  const stillAtHalf = await timed.count()
  await expect(timed).toHaveCount(0, { timeout: S_542_MS * 2 })
  const tookMs = Date.now() - leftAt
  await page.keyboard.press('Escape')
  await settle(page)
  test.info().annotations.push({
    type: 'measured',
    description: `faint IC-64 (data-enabled ${String(faint)}): cards ${cards0} -> ${cardsAfterFaint}; RS-86 "${told.replace(/\n/g, ' / ')}" held with the pointer over it for ${S_542_MS + 1000} ms: ${heldWhileOver}; after the pointer left: at ${S_542_MS / 2} ms ${stillAtHalf}, gone after about ${tookMs} ms (S-542 ${S_542_MS} ms)`,
  })
  expect(faint).toBe('false')
  expect(cardsAfterFaint).toBe(cards0)
  expect(told).toContain(reasonText('RS-86').ja)
  expect(heldWhileOver).toBe(1)
  expect(stillAtHalf).toBe(1)
  expect(tookMs).toBeGreaterThanOrEqual(S_542_MS * 0.9)
})

// Spec: SV-2, SV-5, IF-9
test('DFC-3302: a word composed through the browser IME stays in the same search field while composing, filters nothing until committed, and then filters as the word typed plainly', async () => {
  await page.mouse.move(VIEWPORT.width / 2, VIEWPORT.height / 2)
  if ((await page.locator(`${SEARCH} input[data-search-word]`).count()) === 0) {
    await page.keyboard.press('Control+f')
    await settle(page)
  }
  const field = `${SEARCH} input[data-search-word]`
  await expect(page.locator(`${SEARCH} tbody tr`).first()).toBeVisible()
  const rowTexts = (): Promise<string[]> =>
    page.evaluate((s) => {
      // Why: CR-892 (IMPS-2060) draws a row as one line in each pane; the lines with one data-row-at are one row.
      const lines = Array.from(document.querySelectorAll(`${s} tbody tr`)).filter((row) => row.getClientRects().length > 0)
      const rows = [...new Set(lines.map((one) => one.getAttribute('data-row-at')))].map((rowAt) => lines.filter((one) => one.getAttribute('data-row-at') === rowAt))
      return rows.map((row) => row.map((one) => one.textContent ?? '').join('').trim())
    }, SEARCH)
  // Why: CR-892 (IMPS-2059) draws only the rows near the view; the rows pane is as tall as every listed row.
  const listedCount = (): Promise<number> =>
    page.evaluate((s) => {
      const pane = document.querySelector(`${s} [data-table-pane="rows"]`)
      const line = document.querySelector(`${s} tbody tr`)
      const rowPx = line?.getBoundingClientRect().height ?? 0
      return pane === null || rowPx <= 0 ? 0 : Math.round(pane.getBoundingClientRect().height / rowPx)
    }, SEARCH)
  const all = await rowTexts()
  const allCount = await listedCount()
  const names = (await readDocument(page)).scheduleData.tasks.map((one) => String(one['name'] ?? '')).filter((one) => one.length >= 2)
  const word = names.map((one) => one.slice(0, 2)).find((part) => all.filter((row) => row.includes(part)).length < all.length) ?? ''
  expect(word, 'premise: a two-letter start of a task name narrows the list').not.toBe('')
  await page.click(field)
  await page.keyboard.press('Control+a')
  await page.keyboard.press('Backspace')
  await settle(page)
  await page.evaluate((s) => {
    ;(window as unknown as { __axField: Element | null }).__axField = document.querySelector(s)
  }, field)
  const cdp = await page.context().newCDPSession(page)
  const steps: Array<{ composing: string; same: boolean; value: string; rows: number }> = []
  // Why: the user's case (JDG-2809) composed kana for "dezain" before the commit, so the stages are kana, not the word.
  const kana = ['\u3067', '\u3067\u3056', '\u3067\u3056\u3044', '\u3067\u3056\u3044\u3093']
  for (const composing of kana) {
    await cdp.send('Input.imeSetComposition', { text: composing, selectionStart: composing.length, selectionEnd: composing.length })
    await settle(page)
    const same = await page.evaluate((s) => document.querySelector(s) === (window as unknown as { __axField: Element | null }).__axField, field)
    steps.push({ composing, same, value: await page.locator(field).inputValue(), rows: await listedCount() })
  }
  await cdp.send('Input.insertText', { text: word })
  await settle(page)
  const committed = { same: await page.evaluate((s) => document.querySelector(s) === (window as unknown as { __axField: Element | null }).__axField, field), value: await page.locator(field).inputValue() }
  const filtered = await rowTexts()
  const filteredCount = await listedCount()
  await cdp.detach()
  await page.click(field)
  await page.keyboard.press('Control+a')
  await page.keyboard.press('Backspace')
  await settle(page)
  await page.keyboard.type(word)
  await settle(page)
  const typed = await rowTexts()
  await page.keyboard.press('Control+a')
  await page.keyboard.press('Backspace')
  await settle(page)
  test.info().annotations.push({
    type: 'measured',
    description: `word "${word}" (CDP Input.imeSetComposition, then Input.insertText); rows before ${all.length}; composing ${JSON.stringify(steps)}; committed same field ${committed.same}, value "${committed.value}", rows ${filtered.length}; the same word typed without IME lists ${typed.length} rows, equal ${JSON.stringify(typed) === JSON.stringify(filtered)}`,
  })
  for (const one of steps) {
    expect(one.same, `composing "${one.composing}": the same field`).toBe(true)
    expect(one.value, `composing "${one.composing}": the field keeps the composed text`).toBe(one.composing)
    expect(one.rows, `composing "${one.composing}": nothing filtered yet`).toBe(allCount)
  }
  expect(committed).toEqual({ same: true, value: word })
  expect(filtered.length).toBeGreaterThan(0)
  expect(filteredCount).toBeLessThan(allCount)
  expect(filtered, 'the committed word filters as the same word typed without IME (SV-5)').toEqual(typed)
})
