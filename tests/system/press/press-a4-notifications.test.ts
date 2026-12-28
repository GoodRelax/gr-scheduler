// File: press-a4-notifications.test: Press (prebeta 2026-12): ledger rows at jissoku-machi pressed on the shipped build dist/index.html. Spec-only.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { specTable } from '../../contract/spec-table'
import { taskBodyPoint } from '../live-app'
import { VIEWPORT, answerConfirmation, enableAgentApi, launch, readDocument, settle } from '../../use-case/uc-harness'

test.describe.configure({ mode: 'serial' })

type Words = { ja: string; en: string }
const DICTIONARY = JSON.parse(readFileSync(join(process.cwd(), 'docs', 'spec', '_source', 'display-words.json'), 'utf8')) as Record<string, any>
const reason = (id: string): { text: Words; nextStep: Words } => (DICTIONARY['reasons'] as Array<{ specTableRowId: string; text: Words; nextStep: Words }>).find((one) => one.specTableRowId === id)!
const S_542_MS = Number(/\d+/.exec(specTable('T-206').rows.find((one) => one.id === 'S-542')?.by['\u65e2\u5b9a'] ?? '')?.[0] ?? '')

const AREA = '[data-role="Notification Area"]'
const box = (id: string): string => AREA + ' [data-notification-box~="' + id + '"]'
const PANEL = '[data-role="Properties Panel"]'

let page: Page
let copiedUid = ''

type Api = { readStamp(): unknown; applyCommands(request: unknown): { isAccepted: boolean; refusal?: { reason: string } } }
const stamp = (): Promise<string> => page.evaluate(() => JSON.stringify((window as unknown as { grSchedulerAgentApi: Api }).grSchedulerAgentApi.readStamp()))
const blur = (): Promise<void> => page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
// Why: NT-2 stops the clock while the pointer is over a notification box, so the pointer is parked on a corner outside the area.
const awayFromNotifications = async (): Promise<[number, number]> => {
  const area = await page.locator(AREA).boundingBox()
  const corners: Array<[number, number]> = [[VIEWPORT.width - 5, VIEWPORT.height - 5], [5, VIEWPORT.height - 5], [VIEWPORT.width - 5, 60]]
  return corners.find(([x, y]) => area === null || x < area.x || x > area.x + area.width || y < area.y || y > area.y + area.height) ?? corners[0]!
}
const taskUids = async (): Promise<string[]> => (await readDocument(page)).scheduleData.tasks.map((one) => String(one['uid']))

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage({ viewport: VIEWPORT, locale: 'ja-JP' })
  await launch(page)
  await enableAgentApi(page)
})
test.afterAll(async () => {
  await page.close()
})

// Spec: FR-076, RS-82, IV-2, NT-2, NT-8
test('DFC-2311 DFC-2305: a task copied, deleted, then pasted tells RS-82, which stays until OK, and the document is unchanged', async () => {
  const at = await taskBodyPoint(page)
  expect(at, 'premise: a task body can be pressed').not.toBeNull()
  copiedUid = at!.uid
  await page.mouse.click(at!.x, at!.y)
  await settle(page)
  await page.keyboard.press('Control+c')
  await page.keyboard.press('Delete')
  await settle(page)
  if ((await page.locator('[data-role="Confirmation Message"]').count()) > 0) await answerConfirmation(page, 'proceed')
  const gone = !(await taskUids()).includes(copiedUid)
  const before = await stamp()
  await page.keyboard.press('Control+v')
  await settle(page)
  const after = await stamp()
  const told = await page.locator(box('RS-82')).innerText().catch(() => '')
  await page.mouse.move(...(await awayFromNotifications()))
  await page.waitForTimeout(S_542_MS + 1000)
  const stays = await page.locator(box('RS-82')).count()
  test.info().annotations.push({ type: 'measured', description: `task ${copiedUid} copied and deleted (${gone}); Ctrl+V: stamp unchanged ${after === before}, notification "${told.replace(/\n/g, ' / ')}"; after ${S_542_MS + 1000} ms ${stays} RS-82 box stands` })
  expect(gone, 'premise: the copied task is deleted').toBe(true)
  expect(after).toBe(before)
  expect(told).toContain(reason('RS-82').text.ja)
  expect(stays).toBe(1)
  expect(await taskUids()).not.toContain(copiedUid)
})

// Spec: NT-3, NT-9
test('DFC-681: the same countless notification raised twice stacks as one box counting 2', async () => {
  await page.keyboard.press('Control+v')
  await settle(page)
  const boxes = await page.locator(box('RS-82')).count()
  const count = await page.locator(box('RS-82')).first().getAttribute('data-affected-count')
  const lines = (await page.locator(box('RS-82')).first().innerText()).split('\n').map((one) => one.trim())
  test.info().annotations.push({ type: 'measured', description: `after a second Ctrl+V: ${boxes} RS-82 box, data-affected-count ${String(count)}, lines ${JSON.stringify(lines)}` })
  expect(boxes).toBe(1)
  expect(count).toBe('2')
  expect(lines).toContain('2')
})

// Spec: IN-1, NT-8, WS-2, AG-9
test('DFC-686: a press released on a notification OK ends the press, so an Agent API write right after is not refused as a gesture', async () => {
  const ok = (await page.locator(box('RS-82') + ' button[data-notification]').first().boundingBox())!
  await page.mouse.move(ok.x + ok.width / 2, ok.y + ok.height / 2)
  await page.mouse.down()
  await page.mouse.up()
  const result = await page.evaluate(() => {
    const api = (window as unknown as { grSchedulerAgentApi: Api }).grSchedulerAgentApi
    return api.applyCommands({ expectedStamp: api.readStamp(), commands: [{ type: 'editDocumentSettings', set: { themeHue: 'green' } }] })
  })
  await settle(page)
  const left = await page.locator(box('RS-82')).count()
  const hue = (await readDocument(page)).documentSettings['themeHue']
  test.info().annotations.push({ type: 'measured', description: `pressed and released on OK; Agent API write right after: ${JSON.stringify(result)}; RS-82 boxes left ${left}; themeHue ${String(hue)}` })
  expect(left).toBe(0)
  expect(result.isAccepted).toBe(true)
  expect(hue).toBe('green')
})

// Spec: FR-076, RS-86, RS-87, IV-12, IV-14, NT-2, T-214
test('DFC-2305: slopes longer than the task tell RS-86, which leaves by itself; a date out of range tells RS-87 with the range filled in', async () => {
  test.setTimeout(120_000)
  // Why: a timed notification can come and go between two readings, so every notification box the area shows is recorded as it appears.
  await page.evaluate((area) => {
    const seen: Array<{ reason: string; text: string }> = []
    ;(window as unknown as { pressNotificationsSeen: typeof seen }).pressNotificationsSeen = seen
    const known = new WeakSet<Element>()
    const record = (): void => {
      for (const one of Array.from(document.querySelectorAll(area + ' [data-notification-box]'))) {
        if (known.has(one)) continue
        known.add(one)
        seen.push({ reason: one.getAttribute('data-notification-box') ?? '', text: (one as HTMLElement).innerText })
      }
    }
    new MutationObserver(record).observe(document.body, { childList: true, subtree: true })
  }, AREA)
  const seen = (): Promise<Array<{ reason: string; text: string }>> => page.evaluate(() => (window as unknown as { pressNotificationsSeen: Array<{ reason: string; text: string }> }).pressNotificationsSeen)
  const at = await taskBodyPoint(page)
  expect(at, 'premise: a task body can be double-clicked').not.toBeNull()
  await page.mouse.dblclick(at!.x, at!.y)
  await settle(page)
  // Spec: PR-14, PR-57, IMPS-2119
  const startSlope = page.locator(PANEL + ' input[data-field-row="PR-14"]')
  const finishSlope = page.locator(PANEL + ' input[data-field-row="PR-57"]')
  const task = (await readDocument(page)).scheduleData.tasks.find((one) => String(one['uid']) === at!.uid)!
  const spanMinutes = Math.round((Date.parse(`${String(task['finish'])}Z`) - Date.parse(`${String(task['start'])}Z`)) / 60_000)
  // Why: each slope alone fits the span, so only the second makes the sum exceed it (IV-12) and nothing else refuses it.
  const half = `${String(Math.floor(spanMinutes / 2) + 1)}m`
  await startSlope.fill(half)
  await page.keyboard.press('Enter')
  await settle(page)
  const before = await stamp()
  await finishSlope.fill(half)
  await page.keyboard.press('Enter')
  await settle(page)
  await blur()
  await page.mouse.move(...(await awayFromNotifications()))
  const afterSlope = await stamp()
  const slopeValue = `${spanMinutes} minutes span, slopes ${await startSlope.inputValue()} + ${await finishSlope.inputValue()}`
  await page.waitForTimeout(S_542_MS + 1000)
  const slopeLeft = await page.locator(box('RS-86')).count()
  const startField = page.locator(PANEL + ' div[data-field-row="PR-3"] input[type="date"]')
  const startBefore = await startField.inputValue()
  await startField.fill('2300-01-01')
  await page.keyboard.press('Enter')
  await settle(page)
  await blur()
  await settle(page)
  const startAfter = await startField.inputValue()
  const told = await seen()
  const slopeTold = told.find((one) => one.reason.split(' ').includes('RS-86'))?.text ?? ''
  const dateTold = told.find((one) => one.reason.split(' ').includes('RS-87'))?.text ?? ''
  const next = reason('RS-87').nextStep.ja
  const filled = new RegExp('^' + next.replace('{importMinDate}', '\\d{4}-\\d{2}-\\d{2}').replace('{importMaxDate}', '\\d{4}-\\d{2}-\\d{2}') + '$')
  const dateLines = dateTold.split('\n').map((one) => one.trim())
  test.info().annotations.push({ type: 'measured', description: `${slopeValue}, stamp unchanged ${afterSlope === before}; notifications seen ${JSON.stringify(told.map((one) => one.reason + ': ' + one.text.replace(/\n/g, ' / ')))}; after ${S_542_MS + 1000} ms ${slopeLeft} RS-86 box; start 2300-01-01 + Enter: field ${startBefore} -> ${startAfter}` })
  expect(slopeTold).toContain(reason('RS-86').text.ja)
  expect(afterSlope).toBe(before)
  expect(slopeLeft).toBe(0)
  expect(dateTold).toContain(reason('RS-87').text.ja)
  expect(dateTold).not.toContain('{')
  expect(dateLines.some((one) => filled.test(one))).toBe(true)
  expect((await readDocument(page)).scheduleData.tasks.some((one) => String(one['start'] ?? '').startsWith('2300')), 'IV-14: the refused date is not written').toBe(false)
})
