// File: cr-951-the-shown-text-is-the-document-text.test: every way in, every way to settle, every limited field: the text the field shows is the text the document holds

import { expect, test, type CDPSession, type Locator, type Page } from '@playwright/test'

import { bare, specTable } from '../contract/spec-table'
import { VIEWPORT, enableAgentApi, launch, readDocument, settle } from '../use-case/uc-harness'
import { taskBodyPoint } from './live-app'

test.use({ viewport: VIEWPORT, locale: 'ja-JP' })
test.describe.configure({ mode: 'parallel' })

// Spec: T-103
const PROPERTIES_PANEL = `[data-role="${bare(specTable('T-103').rows.find((one) => one.id === 'U-25')?.cells[0] ?? '')}"]`
const NOTIFICATION_AREA = '[data-role="Notification Area"]'

type Task = Record<string, unknown> & { readonly grs?: Record<string, unknown> }

interface Field {
  readonly row: string
  readonly limit: number
  readonly isUrl: boolean
  readonly source: string
  readonly read: (task: Task) => string
}

const textOf = (value: unknown): string => (typeof value === 'string' ? value : '')

// Spec: IMPS-2220, PR-1, PR-2, PR-51, PR-52, PR-58
// Why: the task name and the notes, the two hyperlink fields, and one other long field; source is the field a drag starts from.
const FIELDS: readonly Field[] = [
  { row: 'PR-1', limit: 512, isUrl: false, source: 'PR-58', read: (task) => textOf(task['name']) },
  { row: 'PR-2', limit: 65535, isUrl: false, source: 'PR-1', read: (task) => textOf(task['notes']) },
  { row: 'PR-52', limit: 512, isUrl: false, source: 'PR-1', read: (task) => textOf(task['hyperlink']) },
  { row: 'PR-51', limit: 512, isUrl: true, source: 'PR-1', read: (task) => textOf(task['hyperlinkAddress']) },
  { row: 'PR-58', limit: 1024, isUrl: false, source: 'PR-1', read: (task) => textOf(task.grs?.['aiUsageNote']) },
]

const WAYS_IN = ['type', 'paste', 'drag between fields', 'drop from outside', 'IME'] as const
const WAYS_TO_SETTLE = ['Enter', 'Tab', 'press outside', 'Esc', 'undo'] as const
type WayIn = (typeof WAYS_IN)[number]
type WayToSettle = (typeof WAYS_TO_SETTLE)[number]

// Why: an over-long entry leaves three characters of room, so each way in puts in five and the guard cuts two.
const ENTERED = 'QRSTU'
const URL_HEAD = 'https://example.com/'

// Why: near the top right of the field: the notes field reaches below the screen, and a point there meets nothing.
/** @purity semi-pure-mutable */
async function dropPointOf(target: Locator): Promise<{ x: number; y: number }> {
  const box = await target.boundingBox()
  if (box === null) throw new Error('the field is not drawn')
  return { x: box.x + box.width - 6, y: box.y + Math.min(box.height, 24) - 6 }
}

const fieldOf = (page: Page, row: string): Locator => page.locator(`${PROPERTIES_PANEL} [data-field-row="${row}"][data-field-kind]`)

/** @purity non-pure */
async function openTaskPanel(page: Page): Promise<number> {
  const at = await taskBodyPoint(page)
  if (at === null) throw new Error('premise: a task body can be double-clicked')
  await page.mouse.dblclick(at.x, at.y)
  await page.waitForSelector(`${PROPERTIES_PANEL}[data-showing="selection"]`)
  await settle(page)
  return Number(at.uid)
}

/** @purity semi-pure-mutable */
async function taskOf(page: Page, uid: number): Promise<Task> {
  const found = ((await readDocument(page)).scheduleData.tasks ?? []).find((one) => one['uid'] === uid)
  if (found === undefined) throw new Error(`the document has no task ${String(uid)}`)
  return found as Task
}

/** @purity pure */
function baseOf(field: Field, isOverLong: boolean): string {
  const length = isOverLong ? field.limit - 3 : URL_HEAD.length + 10
  return field.isUrl ? URL_HEAD + 'b'.repeat(length - URL_HEAD.length) : 'b'.repeat(length)
}

/** @purity non-pure */
async function caretAtEnd(target: Locator): Promise<void> {
  await target.evaluate((drawn: HTMLInputElement) => {
    drawn.focus()
    drawn.setSelectionRange(drawn.value.length, drawn.value.length)
  })
}

/** @purity non-pure */
async function dropFromOutside(page: Page, cdp: CDPSession, target: Locator, text: string): Promise<void> {
  const at = await dropPointOf(target)
  const data = { items: [{ mimeType: 'text/plain', data: text }], dragOperationsMask: 1 }
  for (const type of ['dragEnter', 'dragOver', 'drop'] as const) await cdp.send('Input.dispatchDragEvent', { type, ...at, data })
  await page.waitForTimeout(0)
}

/** @purity non-pure */
async function dragBetweenFields(page: Page, field: Field, text: string): Promise<void> {
  const source = fieldOf(page, field.source)
  await source.click()
  await source.fill(text)
  await source.evaluate((drawn: HTMLInputElement) => drawn.select())
  const from = await source.boundingBox()
  const to = await dropPointOf(fieldOf(page, field.row))
  if (from === null) throw new Error('the field dragged from is not drawn')
  await page.mouse.move(from.x + 12, from.y + from.height / 2)
  await page.mouse.down()
  await page.mouse.move(from.x + 40, from.y + from.height / 2, { steps: 4 })
  await page.mouse.move(to.x, to.y, { steps: 8 })
  await page.mouse.up()
}

/** @purity non-pure */
async function putIn(page: Page, cdp: CDPSession, field: Field, way: WayIn, text: string): Promise<void> {
  const target = fieldOf(page, field.row)
  if (way === 'type') return page.keyboard.type(text)
  if (way === 'paste') {
    await page.evaluate((copied: string) => navigator.clipboard.writeText(copied), text)
    return page.keyboard.press('Control+V')
  }
  if (way === 'drop from outside') return dropFromOutside(page, cdp, target, text)
  if (way === 'drag between fields') return dragBetweenFields(page, field, text)
  await cdp.send('Input.imeSetComposition', { text: 'へんかん', selectionStart: 4, selectionEnd: 4 })
  await cdp.send('Input.insertText', { text })
}

/** @purity semi-pure-mutable */
const isNoticeStanding = (page: Page): Promise<boolean> =>
  page.evaluate((area: string) => (document.querySelector(area)?.textContent ?? '').trim() !== '', NOTIFICATION_AREA)

/** @purity non-pure */
async function pressOutside(page: Page): Promise<void> {
  const box = await page.locator(PROPERTIES_PANEL).boundingBox()
  if (box === null) throw new Error('the panel is not drawn')
  await page.mouse.click(box.x + 4, box.y + 4)
}

// Spec: IN-4, IN-6
// Why: a standing notice takes the first Enter or Esc (IMPS-2222), so the person presses once more, as the notice asks.
/** @purity non-pure */
async function settleBy(page: Page, way: WayToSettle): Promise<void> {
  if (way === 'Tab') return page.keyboard.press('Tab')
  if (way === 'press outside') return pressOutside(page)
  if (way === 'undo') {
    await pressOutside(page)
    await settle(page)
    return page.keyboard.press('Control+Z')
  }
  const key = way === 'Enter' ? 'Enter' : 'Escape'
  const isTaken = await isNoticeStanding(page)
  await page.keyboard.press(key)
  if (!isTaken) return
  // Why: the person reads the notice close before pressing again; a press within the same frame meets the notice still standing.
  await settle(page)
  await page.keyboard.press(key)
}

// Spec: IMPS-2222, IMPS-2223, IMPS-2224, IN-4, IN-6
for (const field of FIELDS) {
  for (const way of WAYS_IN) {
    for (const isOverLong of [true, false]) {
      test.describe(`${field.row} -- ${way} -- ${isOverLong ? 'over the limit' : 'within the limit'}`, () => {
        for (const ending of WAYS_TO_SETTLE) {
          test(`settled by ${ending}: the field shows what the document holds`, async ({ page, context }) => {
            await context.grantPermissions(['clipboard-read', 'clipboard-write'])
            await launch(page)
            await enableAgentApi(page)
            const uid = await openTaskPanel(page)
            const cdp = await context.newCDPSession(page)
            const target = fieldOf(page, field.row)
            const original = field.read(await taskOf(page, uid))
            let before = ''
            // Trap: settled in an edit of its own: a typed text sets the host's own change, which hid PR 318 heavy 3.
            await test.step(`Given the field holds ${isOverLong ? 'three characters short of its limit' : 'a short text'}, settled`, async () => {
              await target.click()
              await target.fill(baseOf(field, isOverLong))
              await pressOutside(page)
              await settle(page)
              before = field.read(await taskOf(page, uid))
              expect(before, 'premise: the text is in the document').toBe(baseOf(field, isOverLong))
              await target.click()
              await caretAtEnd(target)
            })
            await test.step(`When five characters go in by ${way} and the edit is settled by ${ending}`, async () => {
              await putIn(page, cdp, field, way, ENTERED)
              await settle(page)
              await settleBy(page, ending)
              await settle(page)
            })
            await test.step('Then the text the field shows is the text the document holds, within the limit', async () => {
              const held = field.read(await taskOf(page, uid))
              expect(await fieldOf(page, field.row).inputValue(), 'shown = held').toBe(held)
              expect([...held].length).toBeLessThanOrEqual(field.limit)
              // Why: an over-long URL is left out whole (IMPS-2224); typed, the characters that fit go in one by one.
              // Why: with nothing put in, undo takes back the edit before it: the settled starting text, or for a drag the field dragged from.
              const isLeftOut = field.isUrl && isOverLong && way !== 'type'
              if (ending === 'undo' && isLeftOut && way !== 'drag between fields') expect(held, 'the edit before is taken back').toBe(original)
              else if (ending === 'Esc' || ending === 'undo' || isLeftOut) expect(held, 'taken back or left out').toBe(before)
              else expect(held, 'settled').not.toBe(before)
            })
          })
        }
      })
    }
  }
}

// Spec: IMPS-2223
// Why: a text from outside leaves the chosen characters where they are; only a drag from the same field moves them (PR 318, medium 3).
test('a long text dropped from outside on a field with chosen characters keeps them and goes in where it was dropped', async ({ page, context }) => {
  await launch(page)
  await enableAgentApi(page)
  const uid = await openTaskPanel(page)
  const cdp = await context.newCDPSession(page)
  const name = fieldOf(page, 'PR-1')
  const start = 'KEEPME' + 'k'.repeat(500)
  await test.step('Given the task name holds 506 characters, settled, and its first six are chosen', async () => {
    await name.click()
    await name.fill(start)
    await pressOutside(page)
    await settle(page)
    await name.click()
    await name.evaluate((drawn: HTMLInputElement) => drawn.setSelectionRange(0, 6))
  })
  await test.step('When 20 characters are dropped from outside on the middle of the field and Tab is pressed', async () => {
    const box = await name.boundingBox()
    if (box === null) throw new Error('the field is not drawn')
    const at = { x: box.x + box.width / 2, y: box.y + Math.min(box.height, 24) / 2 }
    const data = { items: [{ mimeType: 'text/plain', data: 'D'.repeat(20) }], dragOperationsMask: 1 }
    for (const type of ['dragEnter', 'dragOver', 'drop'] as const) await cdp.send('Input.dispatchDragEvent', { type, ...at, data })
    await settle(page)
    await page.keyboard.press('Tab')
    await settle(page)
  })
  await test.step('Then KEEPME stays at the head, six of the dropped characters stand after it, and the field shows what the document holds', async () => {
    const held = textOf((await taskOf(page, uid))['name'])
    expect(await name.inputValue()).toBe(held)
    expect(held.startsWith('KEEPME'), 'the chosen characters stay').toBe(true)
    expect(held.indexOf('DDDDDD'), 'the dropped text stands where it was dropped, not at the head').toBeGreaterThan(6)
    expect([...held].length).toBe(512)
  })
})
