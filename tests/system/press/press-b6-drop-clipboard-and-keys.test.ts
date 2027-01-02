// File: press-b6-drop-clipboard-and-keys.test: Press batch B6 on the shipped dist/index.html: dropping files (OP-2, OP-17, OP-19, OP-11), the clipboard picture (IO-6, RS-68), keys and the record (IR-3).

import { expect, test, type Page } from '@playwright/test'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { readRepoFile } from '../../spec-files'
import { APP_URL, HOST_STUB, VIEWPORT, acceptImportLimitations, answerConfirmation, passImportLimitations, enableAgentApi, icon, nextPaint, press, proceedThroughQuestions, readDocument, readSample, savedFiles, settle } from '../../use-case/uc-harness'

type Words = { readonly ja: string; readonly en: string }
const WORDS = JSON.parse(readRepoFile(join(process.cwd(), 'docs', 'spec', '_source', 'display-words.json'), 'utf8')) as {
  readonly icons: readonly { readonly specTableRowId: string; readonly hint?: Words }[]
  readonly reasons: readonly { readonly specTableRowId: string; readonly text: Words }[]
  readonly invariants: readonly { readonly specTableRowId: string; readonly text: Words }[]
  readonly questions: readonly { readonly specTableRowId: string; readonly text: Words }[]
  readonly dropCue: readonly { readonly part: string; readonly text: Words }[]
}
const reasonOf = (id: string): string => WORDS.reasons.find((one) => one.specTableRowId === id)?.text.en ?? `(no words for ${id})`

const CANVAS = '[data-role="Schedule Canvas"]'
const OPEN_AS = '[data-role="Open As Dialog"]'
const CONFIRMATION = '[data-role="Confirmation Message"]'
const NOTIFICATIONS = '[data-role="Notification Area"]'
const IMPORT_REPORT = '[data-role="Import Report Dialog"]'
const DROP_CUE = '[data-role="Drop Cue"]'
const TOOLTIP = '[data-role="Tooltip"]'
const PROJECT_TITLE = '[data-role="Project Title"]'

const SMALL_XML = readSample('sample-small-website-renewal.en.xml')
const SMALL_TITLE = 'Corporate Website Renewal Project'

/** @purity non-pure */
async function openPage(page: Page): Promise<void> {
  await page.addInitScript(HOST_STUB)
  await page.goto(APP_URL)
  await page.waitForSelector(CANVAS)
  await settle(page)
  await enableAgentApi(page)
}

// Spec: SK-11
/** @purity non-pure */
async function saveWithKeys(page: Page): Promise<{ name: string; text: string }> {
  const before = (await savedFiles(page)).length
  await page.mouse.move(VIEWPORT.width / 2, VIEWPORT.height / 2)
  await page.keyboard.press('Control+s')
  await expect.poll(async () => (await savedFiles(page)).length, { message: 'SK-11 wrote a file' }).toBe(before + 1)
  await settle(page)
  return (await savedFiles(page))[before]!
}

/** @purity non-pure */
async function editOneTask(page: Page, name: string): Promise<void> {
  const landed = await page.evaluate((newName: string) => {
    const api = (window as any).grSchedulerAgentApi
    const uid = api.readDocument().scheduleData.tasks[0].uid
    return api.applyCommands({ expectedStamp: api.readStamp(), commands: [{ type: 'editTask', taskUid: uid, set: { name: newName } }] }).isAccepted
  }, name)
  expect(landed, 'premise: the edit landed').toBe(true)
  await settle(page)
}

// Spec: NT-8
/** @purity non-pure */
async function clearNotifications(page: Page): Promise<void> {
  for (let i = 0; i < 4 && (await page.locator(`${NOTIFICATIONS} button, ${IMPORT_REPORT} button`).count()) > 0; i++) {
    await page.keyboard.press('Escape')
    await settle(page)
  }
}

/** @purity semi-pure-mutable */
const titleOf = async (page: Page): Promise<unknown> => (await readDocument(page)).scheduleData.project['title'] ?? null

// Why: CDP Input.dispatchDragEvent drops real files the way the browser does; a page-built DataTransfer has no file handle.
/** @purity non-pure */
async function dragFiles(page: Page, steps: readonly ('dragEnter' | 'dragOver' | 'drop')[], paths: readonly string[]): Promise<void> {
  const box = await page.locator(CANVAS).boundingBox()
  if (box === null) throw new Error('the Schedule Canvas is not drawn')
  const cdp = await page.context().newCDPSession(page)
  const data = { items: [], files: [...paths], dragOperationsMask: 1 }
  for (const type of steps) await cdp.send('Input.dispatchDragEvent', { type, x: box.x + box.width / 2, y: box.y + box.height / 2, data })
  await cdp.detach()
  await nextPaint(page)
  await settle(page)
}

const dropFiles = (page: Page, ...paths: readonly string[]): Promise<void> => dragFiles(page, ['dragEnter', 'dragOver', 'drop'], paths)

test.describe('B6 dropping files onto the page', () => {
  test.describe.configure({ mode: 'serial' })
  test.setTimeout(90_000)

  let page: Page
  const folder = mkdtempSync(join(tmpdir(), 'press-b6-'))
  const fileOf = (name: string, text: string): string => {
    const path = join(folder, name)
    writeFileSync(path, text, 'utf8')
    return path
  }
  let smallJson = ''

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(120_000)
    page = await browser.newPage({ viewport: VIEWPORT, locale: 'en-US' })
    await openPage(page)
  })

  test.afterAll(async () => {
    await page.close()
  })

  // Spec: OP-2, CHN-1, OP-19
  test('DFC-569: a GRS JSON and an MSPDI file dropped onto the page open (as a replace, without the Open As Dialog)', async () => {
    await dropFiles(page, fileOf('dropped.xml', SMALL_XML))
    // Why: a dropped MSPDI still shows U-72 first (OP-19, OP-24), and QN-22 may come before QN-5 (OP-4).
    await acceptImportLimitations(page)
    await expect(page.locator(OPEN_AS), 'OP-19: no Open As Dialog for a drop').toHaveCount(0)
    await proceedThroughQuestions(page)
    expect(await titleOf(page), 'OP-2: the dropped MSPDI opened').toBe(SMALL_TITLE)
    smallJson = (await saveWithKeys(page)).text
    const renamed = JSON.parse(smallJson) as { scheduleData: { project: Record<string, unknown> } }
    renamed.scheduleData.project['title'] = 'Dropped GRS JSON'
    await dropFiles(page, fileOf('dropped.json', JSON.stringify(renamed)))
    await expect(page.locator(OPEN_AS), 'OP-19: no Open As Dialog for a drop').toHaveCount(0)
    if (await page.locator(CONFIRMATION).count()) await answerConfirmation(page, 'proceed')
    expect(await titleOf(page), 'OP-2: the dropped GRS JSON opened').toBe('Dropped GRS JSON')
  })

  // Spec: OP-17, U-68, OP-2, FR-087, IC-1, EZ-2
  test('DFC-2316: while a file is dragged over the page the Drop Cue covers the Schedule Canvas with its words; the IC-1 hint says a drop opens; dropping opens', async () => {
    const hint = WORDS.icons.find((one) => one.specTableRowId === 'IC-1')?.hint?.en ?? '(no hint)'
    await page.mouse.move(VIEWPORT.width / 2, VIEWPORT.height / 2)
    const entrance = await page.locator(icon('IC-1')).boundingBox()
    if (entrance === null) throw new Error('IC-1 is not drawn')
    await page.mouse.move(entrance.x + entrance.width / 2, entrance.y + entrance.height / 2)
    await expect.poll(async () => (await page.locator(TOOLTIP).allInnerTexts()).join(' '), { message: 'EZ-2: the IC-1 hint' }).toContain(hint)
    await page.mouse.move(VIEWPORT.width / 2, VIEWPORT.height / 2)
    const renamed = JSON.parse(smallJson) as { scheduleData: { project: Record<string, unknown> } }
    renamed.scheduleData.project['title'] = 'Dragged over'
    const path = fileOf('dragged.json', JSON.stringify(renamed))
    await dragFiles(page, ['dragEnter', 'dragOver'], [path])
    await expect(page.locator(DROP_CUE), 'OP-17: the Drop Cue is up during the drag').toHaveCount(1)
    expect(await page.locator(DROP_CUE).innerText(), 'OP-17: the cue words').toContain(WORDS.dropCue.find((one) => one.part === 'dropToOpen')?.text.en ?? '(no words)')
    // Spec: U-32
    // Why: U-32 sets the Schedule Canvas range from the App Header's lower edge to the window bottom, full width, not the data-role element's box.
    const cue = await page.locator(DROP_CUE).boundingBox()
    const headerBox = await page.locator('[data-role="App Header"]').boundingBox()
    const range = headerBox === null ? null : { x: 0, y: headerBox.y + headerBox.height, width: VIEWPORT.width, height: VIEWPORT.height - (headerBox.y + headerBox.height) }
    expect(cue && range && Math.abs(cue.x - range.x) <= 1 && Math.abs(cue.y - range.y) <= 1 && Math.abs(cue.width - range.width) <= 1 && Math.abs(cue.height - range.height) <= 1, `OP-17: the cue covers the Schedule Canvas range (${JSON.stringify(cue)} vs ${JSON.stringify(range)})`).toBe(true)
    await dragFiles(page, ['drop'], [path])
    await expect(page.locator(DROP_CUE), 'OP-17: the cue leaves on the drop').toHaveCount(0)
    await expect(page.locator(OPEN_AS), 'OP-19: no Open As Dialog').toHaveCount(0)
    if (await page.locator(CONFIRMATION).count()) await answerConfirmation(page, 'proceed')
    expect(await titleOf(page), 'OP-2: the dropped file opened').toBe('Dragged over')
  })

  // Spec: OP-19, OP-4, QN-5, QN-22, OP-24, OP-11, RS-14, IO-7
  test('DFC-3619: one dropped GRS JSON, MSPDI or .html opens without the chooser; an unsaved edit is asked once with QN-5; two files open none and tell RS-14', async () => {
    const titled = (title: string): string => {
      const one = JSON.parse(smallJson) as { scheduleData: { project: Record<string, unknown> } }
      one.scheduleData.project['title'] = title
      return JSON.stringify(one)
    }
    const html =
      '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>GRS</title></head><body>' +
      `<script type="application/json" id="embedded-document">${titled('Dropped HTML')}</script></body></html>`
    for (const [name, text, title] of [
      ['one.json', titled('Dropped one JSON'), 'Dropped one JSON'],
      ['one.xml', SMALL_XML, SMALL_TITLE],
      ['one.html', html, 'Dropped HTML'],
    ] as const) {
      await dropFiles(page, fileOf(name, text))
      // Why: an MSPDI drop shows U-72 first (OP-24), and its Baseline 0 asks QN-22 even with nothing unsaved (OP-4).
      if (name.endsWith('.xml')) await acceptImportLimitations(page)
      await expect(page.locator(OPEN_AS), `OP-19: ${name} raised no Open As Dialog`).toHaveCount(0)
      if (name.endsWith('.xml')) {
        await expect(page.locator(CONFIRMATION), `OP-4: ${name} with a Baseline 0 asks once`).toHaveCount(1)
        expect(await page.locator(CONFIRMATION).innerText(), 'OP-4: the question is QN-22, not QN-5').toContain(WORDS.questions.find((one) => one.specTableRowId === 'QN-22')?.text.en ?? '(no QN-22)')
        await answerConfirmation(page, 'proceed')
      }
      await expect(page.locator(CONFIRMATION), `OP-19: ${name} with nothing unsaved asked nothing more`).toHaveCount(0)
      expect(await titleOf(page), `OP-19: ${name} opened as a replace`).toBe(title)
    }
    await editOneTask(page, 'Unsaved before the drop')
    await dropFiles(page, fileOf('asked.json', titled('Dropped after asking')))
    await expect(page.locator(CONFIRMATION), 'OP-19 / OP-4: an unsaved edit is asked once').toHaveCount(1)
    expect(await page.locator(CONFIRMATION).innerText(), 'OP-19: the question is QN-5').toContain(WORDS.questions.find((one) => one.specTableRowId === 'QN-5')?.text.en ?? '(no QN-5)')
    await answerConfirmation(page, 'proceed')
    await expect(page.locator(CONFIRMATION), 'OP-19: asked only once').toHaveCount(0)
    expect(await titleOf(page)).toBe('Dropped after asking')
    await clearNotifications(page)
    await dropFiles(page, fileOf('first-of-two.json', titled('First of two')), fileOf('second-of-two.json', titled('Second of two')))
    await expect(page.locator(OPEN_AS)).toHaveCount(0)
    expect(await titleOf(page), 'OP-11: two dropped files open none').toBe('Dropped after asking')
    expect(await page.locator(NOTIFICATIONS).innerText(), 'OP-11: RS-14 is told').toContain(reasonOf('RS-14'))
    await clearNotifications(page)
  })
})

test.describe('B6 the clipboard picture, keys and the record', () => {
  test.describe.configure({ mode: 'serial' })
  test.setTimeout(90_000)

  let page: Page

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(120_000)
    page = await browser.newPage({ viewport: VIEWPORT, locale: 'en-US' })
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
    await openPage(page)
    await page.evaluate((given: { name: string; text: string }) => {
      ;(window as any).__grsNextOpen = given
    }, { name: 'small.xml', text: SMALL_XML })
    await press(page, 'IC-1')
    // Why: an MSPDI open shows U-72 before U-56 (OP-24), and QN-22 may come before QN-5 (OP-4).
    await passImportLimitations(page)
    await page.click(icon('IC-71', OPEN_AS))
    await page.waitForFunction((selector: string) => document.querySelector(selector) === null, OPEN_AS)
    await proceedThroughQuestions(page)
    await settle(page)
  })

  test.afterAll(async () => {
    await page.close()
  })

  /** @purity semi-pure-mutable */
  const clipboardTypes = (): Promise<string[]> =>
    page.evaluate(async () => {
      const items = await navigator.clipboard.read()
      return items.flatMap((one) => [...one.types])
    })

  /** @purity non-pure */
  const emptyClipboard = (): Promise<void> => page.evaluate(() => navigator.clipboard.writeText(''))

  // Spec: FR-025, RS-68, NT-5, IO-6, IC-3
  test('DFC-1328: IC-3 tells RS-68 once the clipboard took the picture, and not when the host refuses', async () => {
    await clearNotifications(page)
    await emptyClipboard()
    await press(page, 'IC-3')
    await expect.poll(() => page.locator(NOTIFICATIONS).innerText(), { message: 'RS-68 is told after the copy' }).toContain(reasonOf('RS-68'))
    expect(await clipboardTypes(), 'IO-6: the clipboard holds a PNG').toContain('image/png')
    await clearNotifications(page)
    await page.evaluate(() => {
      const refusing = (): Promise<void> => Promise.reject(new DOMException('refused', 'NotAllowedError'))
      ;(window as any).__grsKeptWrite = navigator.clipboard.write.bind(navigator.clipboard)
      navigator.clipboard.write = refusing
    })
    await press(page, 'IC-3')
    await page.waitForTimeout(1_000)
    expect(await page.locator(NOTIFICATIONS).innerText(), 'FR-025 (MUST NOT): no RS-68 when the host refuses').not.toContain(reasonOf('RS-68'))
    await page.evaluate(() => {
      navigator.clipboard.write = (window as any).__grsKeptWrite
    })
    await clearNotifications(page)
  })

  // Spec: T-036, SK-4, SK-5, IO-6, IC-3, SK-9, SK-10, IO-2, IC-71
  test('DFC-627: on file:// IC-3 hands a PNG to the clipboard, Ctrl+C copies the selection, F2 edits the Project Title, Ctrl+O opens a GRS JSON', async () => {
    await emptyClipboard()
    await press(page, 'IC-3')
    await expect.poll(clipboardTypes, { message: 'IO-6: IC-3 answered with a PNG' }).toContain('image/png')
    await clearNotifications(page)
    const before = (await readDocument(page)).scheduleData.tasks.length
    await page.mouse.move(VIEWPORT.width / 2, VIEWPORT.height / 2)
    await page.keyboard.press('Control+a')
    await settle(page)
    await page.keyboard.press('Control+c')
    await settle(page)
    await page.keyboard.press('Control+v')
    await settle(page)
    expect((await readDocument(page)).scheduleData.tasks.length, 'SK-4: what Ctrl+C copied is pasted by Ctrl+V').toBe(before * 2)
    await page.keyboard.press('Control+z')
    await settle(page)
    await page.keyboard.press('F2')
    await settle(page)
    const editing = await page.evaluate((selector: string) => {
      const active = document.activeElement as HTMLInputElement | null
      return active !== null && active.tagName === 'INPUT' && active.closest(selector) !== null ? active.value : null
    }, PROJECT_TITLE)
    expect(editing, 'SK-9: F2 opens the Project Title field').toBe(SMALL_TITLE)
    await page.keyboard.press('Escape')
    await settle(page)
    const saved = await saveWithKeys(page)
    const renamed = JSON.parse(saved.text) as { scheduleData: { project: Record<string, unknown> } }
    renamed.scheduleData.project['title'] = 'Opened with Ctrl+O'
    await page.evaluate((given: { name: string; text: string }) => {
      ;(window as any).__grsNextOpen = given
    }, { name: 'ctrl-o.json', text: JSON.stringify(renamed) })
    await page.mouse.move(VIEWPORT.width / 2, VIEWPORT.height / 2)
    await page.keyboard.press('Control+o')
    await expect(page.locator(OPEN_AS), 'SK-10: Ctrl+O reads a file and asks how to open it').toHaveCount(1)
    await page.click(icon('IC-71', OPEN_AS))
    await settle(page)
    if (await page.locator(CONFIRMATION).count()) await answerConfirmation(page, 'proceed')
    expect(await titleOf(page), 'SK-10 / IO-2: the GRS JSON opened').toBe('Opened with Ctrl+O')
  })

  // Spec: IX-4, FR-025, RS-68, RS-42, FR-071
  test('DFC-1143: in a full-screen sized window (1536 x 864) IC-3 copies the picture -- RS-68, a PNG, no RS-42', async () => {
    await page.setViewportSize({ width: 1536, height: 864 })
    await settle(page)
    await clearNotifications(page)
    await emptyClipboard()
    await press(page, 'IC-3')
    await expect.poll(() => page.locator(NOTIFICATIONS).innerText(), { message: 'IX-4: the copy at 1536 x 864 succeeded' }).toContain(reasonOf('RS-68'))
    expect(await page.locator(NOTIFICATIONS).innerText(), 'IX-4: no RS-42 failure').not.toContain(reasonOf('RS-15'))
    expect(await clipboardTypes()).toContain('image/png')
    await clearNotifications(page)
    await page.setViewportSize(VIEWPORT)
    await settle(page)
  })

  // Spec: IR-3, FR-102, IC-76, IV-4, FR-023
  test('DFC-732: a refused import (a parent loop, IV-4) stays told while the record runs, and the record names IV-4 among the notification reasons', async () => {
    const saved = await saveWithKeys(page)
    const looped = JSON.parse(saved.text) as { scheduleData: { tasks: Array<Record<string, unknown>> } }
    const [a, b] = looped.scheduleData.tasks.filter((one) => one['parentTaskUid'] !== undefined).slice(0, 2)
    if (a === undefined || b === undefined) throw new Error('the fixture needs two child tasks')
    a['parentTaskUid'] = b['uid']
    b['parentTaskUid'] = a['uid']
    await clearNotifications(page)
    await press(page, 'IC-76')
    await page.evaluate((given: { name: string; text: string }) => {
      ;(window as any).__grsNextOpen = given
    }, { name: 'looped.json', text: JSON.stringify(looped) })
    await press(page, 'IC-1')
    await expect(page.locator(OPEN_AS), 'FR-023: the refused file asks nothing').toHaveCount(0)
    const loopWords = WORDS.invariants.find((one) => one.specTableRowId === 'IV-4')?.text.en ?? '(no IV-4 words)'
    await expect.poll(() => page.locator(NOTIFICATIONS).innerText(), { message: 'premise: the IV-4 refusal is told' }).toContain(loopWords)
    await page.evaluate(() => navigator.clipboard.writeText(''))
    await press(page, 'IC-76')
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText()), { message: 'IC-76: stopping hands the record over' }).not.toBe('')
    const record = await page.evaluate(() => navigator.clipboard.readText())
    const frames = record.split(/\r?\n/).filter((one) => /notificationReasons=/.test(one))
    expect(frames.some((one) => /notificationReasons=\S*IV-4/.test(one)), `IR-3: a frame names IV-4 among its notification reasons (${frames.at(-1) ?? 'no frame line'})`).toBe(true)
    await clearNotifications(page)
  })
})
