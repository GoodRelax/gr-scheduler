// File: press-b2-file-status-and-save-target.test: Press batch B2 on the shipped dist/index.html: header file status (T-341), save target (FR-060, SX-1, FR-095), QN-5, T-342 and FR-100.

import { expect, test, type Page } from '@playwright/test'
import { join } from 'node:path'
import { readRepoFile } from '../../spec-files'
import { APP_URL, HOST_STUB, VIEWPORT, answerConfirmation, enableAgentApi, icon, nextPaint, openByDrop, passImportLimitations, press, proceedThroughQuestions, readDocument, readSample, savedFiles, settle } from '../../use-case/uc-harness'

const WORDS = JSON.parse(readRepoFile(join(process.cwd(), 'docs', 'spec', '_source', 'display-words.json'), 'utf8')) as {
  readonly fileStatus: readonly { readonly state: string; readonly text: { readonly ja: string; readonly en: string } }[]
  readonly questions: readonly { readonly specTableRowId: string; readonly text: { readonly ja: string; readonly en: string } }[]
}

// Spec: HS-5, IMPS-991
const NOT_WRITTEN_YET = WORDS.fileStatus.find((one) => one.state === 'neverSaved')?.text.en ?? ''
// Spec: QN-5
const QN_5 = WORDS.questions.find((one) => one.specTableRowId === 'QN-5')?.text.en ?? ''

const CANVAS = '[data-role="Schedule Canvas"]'
const FILE_NAME = '[data-role="Opened File Name"]'
const FILE_SAVED_AT = '[data-role="File Saved At"]'
const OPEN_AS = '[data-role="Open As Dialog"]'
const SAVE_AS = '[data-role="Save As Dialog"]'
const CONFIRMATION = '[data-role="Confirmation Message"]'
const PANEL_DIVIDER = '[data-role="Panel Divider"]'

// Spec: HS-1, HS-2, HS-3
const LOWER_LINE = /^(\d{4}\/\d{2}\/\d{2} \d{2}:\d{2}:\d{2}) {2}(\d+\.\d\[kB\])$/

// Why: a small MSPDI sample opens fast; its GRS JSON is what the app itself writes for it.
const SMALL_XML = readSample('sample-small-website-renewal.en.xml')

// Why: the host stub hands every save picker the suggested name; this counts the asks, so a save that asks is told from one that does not.
const PICKER_COUNTER = `(() => {
  const handed = window.showSaveFilePicker
  window.__grsPickerAsks = []
  window.showSaveFilePicker = async (options) => {
    window.__grsPickerAsks.push((options && options.suggestedName) || '')
    return handed(options)
  }
})()`

// Spec: HS-3
const sizeSpelling = (text: string): string => `${(Math.round(new TextEncoder().encode(text).byteLength / 100) / 10).toFixed(1)}[kB]`

/** @purity non-pure */
async function openPage(page: Page): Promise<void> {
  await page.addInitScript(HOST_STUB)
  await page.addInitScript(PICKER_COUNTER)
  await page.goto(APP_URL)
  await page.waitForSelector(CANVAS)
  await settle(page)
  await enableAgentApi(page)
}

/** @purity semi-pure-mutable */
const pickerAsks = (page: Page): Promise<string[]> => page.evaluate(() => (window as any).__grsPickerAsks as string[])

/** @purity semi-pure-mutable */
const header = async (page: Page): Promise<{ name: string; lower: string }> => ({
  name: (await page.locator(FILE_NAME).innerText()).trim(),
  lower: (await page.locator(FILE_SAVED_AT).innerText()).trim(),
})

// Spec: HS-2, IMPS-992
// Why: the reader's local time is the page's, so a UTC stamp is spelled inside the page.
/** @purity semi-pure-mutable */
const localSpelling = (page: Page, utc: string): Promise<string> =>
  page.evaluate((iso: string) => {
    const at = new Date(iso)
    const two = (n: number): string => String(n).padStart(2, '0')
    return `${at.getFullYear()}/${two(at.getMonth() + 1)}/${two(at.getDate())} ${two(at.getHours())}:${two(at.getMinutes())}:${two(at.getSeconds())}`
  }, utc)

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

// Spec: IC-1, OP-3
/** @purity non-pure */
async function openWithIc1(page: Page, name: string, text: string, choice: 'IC-71' | 'IC-72' | 'IC-73'): Promise<void> {
  await page.evaluate((given: { name: string; text: string }) => {
    ;(window as any).__grsNextOpen = given
  }, { name, text })
  await press(page, 'IC-1')
  // Why: an MSPDI open shows U-72 before U-56 (OP-24).
  await passImportLimitations(page)
  await page.waitForSelector(OPEN_AS)
  await page.click(icon(choice, OPEN_AS))
  await page.waitForFunction(
    (selectors: readonly string[]) => document.querySelector(selectors[0]!) === null || document.querySelector(selectors[1]!) !== null,
    [OPEN_AS, `${CONFIRMATION} [data-confirmation-answer="proceed"]`],
  )
  await nextPaint(page)
  await settle(page)
  // Why: an MSPDI overlay with Baseline 0 asks QN-23 before the baseline is replaced (MR-16, NT-7).
  await proceedThroughQuestions(page)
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

// Why: the page's own beforeunload answer -- what the host asks the page before it lets the tab go.
/** @purity semi-pure-mutable */
const wouldWarn = (page: Page): Promise<boolean> =>
  page.evaluate(() => {
    const asking = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(asking)
    return asking.defaultPrevented
  })

test.describe('B2 the header file status and the save target', () => {
  test.describe.configure({ mode: 'serial' })
  test.setTimeout(90_000)

  let page: Page
  let smallJson = ''

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(120_000)
    page = await browser.newPage({ viewport: VIEWPORT, locale: 'en-US' })
    await openPage(page)
    await openByDrop(page, 'small.xml', SMALL_XML)
  })

  test.afterAll(async () => {
    await page.close()
  })

  // Spec: FR-101, HS-1, HS-2, HS-11, HS-12, AT-140, AM-4
  test('DFC-459: after Ctrl+S the lower line, the written fileSavedAt and readStamp carry the same second', async () => {
    const saved = await saveWithKeys(page)
    smallJson = saved.text
    const written = JSON.parse(saved.text) as { documentStamp: { fileSavedAt?: string } }
    const utc = written.documentStamp.fileSavedAt ?? ''
    expect(utc, 'HS-11: the written bytes carry AT-140 as a UTC time to the second').toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/)
    const lower = (await header(page)).lower
    expect(LOWER_LINE.exec(lower)?.[1], 'FR-101: the lower line shows the same moment in local time').toBe(await localSpelling(page, utc))
    const stamp = (await page.evaluate(() => (window as any).grSchedulerAgentApi.readStamp())) as { fileSavedAt?: string }
    expect(stamp.fileSavedAt, 'HS-12: readStamp hands the time the lower line shows').toBe(utc)
  })

  // Spec: FR-101, HS-1, HS-2, HS-3, HS-4
  test('DFC-723: the save time is spelled yyyy/mm/dd hh:mm:ss in local time, two spaces, then the size', async () => {
    const saved = await saveWithKeys(page)
    const lower = (await header(page)).lower
    const parts = LOWER_LINE.exec(lower)
    expect(parts, `HS-1 / HS-2: the lower line is "${lower}"`).not.toBeNull()
    const utc = (JSON.parse(saved.text) as { documentStamp: { fileSavedAt: string } }).documentStamp.fileSavedAt
    expect(parts?.[1], 'IMPS-992: local time, not UTC').toBe(await localSpelling(page, utc))
    expect(parts?.[2], 'HS-3 / HS-4: the size of the bytes written').toBe(sizeSpelling(saved.text))
  })

  // Spec: FR-096, SX-1, FR-060, IMPS-969, HS-1
  test('DFC-1366: a GRS JSON written through IC-2 is a save -- header, no unsaved edit, and the next Ctrl+S overwrites it without asking', async () => {
    await editOneTask(page, 'Edited before IC-2')
    expect(await wouldWarn(page), 'premise: an unsaved edit').toBe(true)
    const before = (await savedFiles(page)).length
    await press(page, 'IC-2')
    await page.click(`${SAVE_AS} [data-format="IO-2"]`)
    await expect.poll(async () => (await savedFiles(page)).length).toBe(before + 1)
    await settle(page)
    const written = (await savedFiles(page))[before]!
    const shown = await header(page)
    expect(shown.name, 'SX-1: the header names the written file').toBe(written.name)
    expect(LOWER_LINE.exec(shown.lower)?.[2], 'SX-1: the header shows the written size').toBe(sizeSpelling(written.text))
    expect(await wouldWarn(page), 'SX-1: no unsaved edit is left').toBe(false)
    const asks = (await pickerAsks(page)).length
    const again = await saveWithKeys(page)
    expect(again.name, 'SX-1: the next SK-11 writes the IC-2 file').toBe(written.name)
    expect((await pickerAsks(page)).length, 'SX-1 / DI-5: the next SK-11 asks no picker').toBe(asks)
  })

  // Spec: FR-060, IMPS-968, HS-6
  test('DFC-1224: after a merge (IC-72) and an overlay (IC-73), Ctrl+S still writes the earlier save target', async () => {
    const target = await saveWithKeys(page)
    const shownBefore = await header(page)
    const asks = (await pickerAsks(page)).length
    await openWithIc1(page, 'merged-in.json', smallJson, 'IC-72')
    if (await page.locator('[data-role="Difference Review Dialog"]').count()) {
      await page.click(icon('IC-95', '[data-role="Difference Review Dialog"]'))
      await settle(page)
    }
    await page.keyboard.press('Escape')
    await settle(page)
    expect((await header(page)).name, 'HS-6: a merge leaves the two lines alone').toBe(shownBefore.name)
    const afterMerge = await saveWithKeys(page)
    expect(afterMerge.name, 'FR-060: after a merge SK-11 writes the earlier target, not the merged file').toBe(target.name)
    await openWithIc1(page, 'overlaid.json', smallJson, 'IC-73')
    await page.keyboard.press('Escape')
    await settle(page)
    const afterOverlay = await saveWithKeys(page)
    expect(afterOverlay.name, 'FR-060: after an overlay SK-11 writes the earlier target').toBe(target.name)
    expect((await pickerAsks(page)).length, 'FR-060: no picker was asked').toBe(asks)
  })

  // Spec: FR-101, HS-6, HS-5, HS-3
  test('DFC-783: after a replace-open the lower line shows the opened AT-140 and the size read; an empty AT-140 shows the not-written words', async () => {
    const stamped = JSON.parse(smallJson) as { documentStamp: Record<string, unknown> }
    stamped.documentStamp['fileSavedAt'] = '2026-01-02T03:04:05Z'
    const text = JSON.stringify(stamped)
    await openWithIc1(page, 'stamped.json', text, 'IC-71')
    if (await page.locator(CONFIRMATION).count()) await answerConfirmation(page, 'proceed')
    const shown = await header(page)
    expect(shown.name).toBe('stamped.json')
    expect(shown.lower, 'HS-6: the opened AT-140 in local time and the size read').toBe(`${await localSpelling(page, '2026-01-02T03:04:05Z')}  ${sizeSpelling(text)}`)
    const bare = JSON.parse(smallJson) as { documentStamp: Record<string, unknown> }
    delete bare.documentStamp['fileSavedAt']
    await openWithIc1(page, 'never-written.json', JSON.stringify(bare), 'IC-71')
    if (await page.locator(CONFIRMATION).count()) await answerConfirmation(page, 'proceed')
    expect((await header(page)).lower, 'HS-6 / HS-5: an empty AT-140 shows the not-written words').toBe(NOT_WRITTEN_YET)
  })

  // Spec: FR-095, IMPS-1055, FR-060, IMPS-971
  test('DFC-1420: after opening a file and starting new (IC-98), Ctrl+S asks for a place instead of overwriting', async () => {
    await openWithIc1(page, 'opened-before-new.json', smallJson, 'IC-71')
    if (await page.locator(CONFIRMATION).count()) await answerConfirmation(page, 'proceed')
    await press(page, 'IC-98')
    if (await page.locator(CONFIRMATION).count()) await answerConfirmation(page, 'proceed')
    const asks = (await pickerAsks(page)).length
    const saved = await saveWithKeys(page)
    expect((await pickerAsks(page)).length, 'IMPS-1055: the first SK-11 after a new start asks for a place').toBe(asks + 1)
    expect(saved.name, 'IMPS-1055: nothing is written to the file opened before').not.toBe('opened-before-new.json')
  })

  // Spec: FR-096, IMPS-1036, FN-5
  test('DFC-1422: a document with no title proposes schedule.json', async () => {
    await press(page, 'IC-98')
    if (await page.locator(CONFIRMATION).count()) await answerConfirmation(page, 'proceed')
    expect((await readDocument(page)).scheduleData.project['title'] ?? null, 'premise: the empty document has no title').toBeNull()
    const asks = (await pickerAsks(page)).length
    await saveWithKeys(page)
    expect((await pickerAsks(page))[asks], 'FN-5: the proposed name').toBe('schedule.json')
  })

  // Spec: FR-095, IMPS-1056, FR-101, HS-5
  test('DFC-1700: after opening a file and starting new, both header lines go back to not written', async () => {
    await openWithIc1(page, 'shown-then-dropped.json', smallJson, 'IC-71')
    if (await page.locator(CONFIRMATION).count()) await answerConfirmation(page, 'proceed')
    expect((await header(page)).name, 'premise: the upper line names the opened file').toBe('shown-then-dropped.json')
    await press(page, 'IC-98')
    if (await page.locator(CONFIRMATION).count()) await answerConfirmation(page, 'proceed')
    const shown = await header(page)
    expect(shown.name, 'IMPS-1056: the upper line is empty').toBe('')
    expect(shown.lower, 'IMPS-1056 / HS-5: the lower line shows the not-written words').toBe(NOT_WRITTEN_YET)
  })

  // Spec: FR-095, T-342, BK-1, BK-2, UC-011
  test('DFC-2201: IC-98 with an unsaved edit asks, and yes leaves the empty document of T-342 (no task, one task group)', async () => {
    await openWithIc1(page, 'before-empty.json', smallJson, 'IC-71')
    if (await page.locator(CONFIRMATION).count()) await answerConfirmation(page, 'proceed')
    await editOneTask(page, 'Edited before N')
    await press(page, 'IC-98')
    await expect(page.locator(CONFIRMATION), 'IMPS-1053: an unsaved edit is asked about').toHaveCount(1)
    await answerConfirmation(page, 'proceed')
    const document = await readDocument(page)
    expect(document.scheduleData.tasks ?? [], 'BK-1: no task').toEqual([])
    expect(document.scheduleData.taskGroups, 'BK-2: one task group').toHaveLength(1)
  })

  // Spec: QN-5, FR-095, IMPS-1054, OP-4, OP-13
  test('DFC-1421: with nothing unsaved IC-98, a replace (IC-71) and Ctrl+R ask nothing; with an edit the question is the QN-5 sentence', async () => {
    await openWithIc1(page, 'reread.json', smallJson, 'IC-71')
    if (await page.locator(CONFIRMATION).count()) await answerConfirmation(page, 'proceed')
    expect(await wouldWarn(page), 'premise: nothing unsaved after a replace').toBe(false)
    await openWithIc1(page, 'reread.json', smallJson, 'IC-71')
    await expect(page.locator(CONFIRMATION), 'IMPS-1054: a replace with nothing unsaved asks nothing').toHaveCount(0)
    await page.mouse.move(VIEWPORT.width / 2, VIEWPORT.height / 2)
    await page.keyboard.press('Control+r')
    await settle(page)
    await expect(page.locator(CONFIRMATION), 'IMPS-1054: Ctrl+R with nothing unsaved asks nothing').toHaveCount(0)
    await press(page, 'IC-98')
    await expect(page.locator(CONFIRMATION), 'IMPS-1054: IC-98 with nothing unsaved asks nothing').toHaveCount(0)
    await openWithIc1(page, 'reread.json', smallJson, 'IC-71')
    await editOneTask(page, 'Edited before the question')
    await press(page, 'IC-98')
    await expect(page.locator(CONFIRMATION), 'QN-5 stands with an unsaved edit').toHaveCount(1)
    expect(await page.locator(CONFIRMATION).innerText(), 'QN-5: the dictionary sentence').toContain(QN_5)
    await answerConfirmation(page, 'cancel')
  })
})

test.describe('B2 leaving the page with and without unsaved edits', () => {
  test.describe.configure({ mode: 'serial' })
  test.setTimeout(90_000)

  let page: Page

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(120_000)
    page = await browser.newPage({ viewport: VIEWPORT, locale: 'en-US' })
    await openPage(page)
    await openByDrop(page, 'small.xml', SMALL_XML)
  })

  test.afterAll(async () => {
    if (!page.isClosed()) await page.close()
  })

  // Spec: FR-100, IMPS-980, OP-9
  test('DFC-784: after an overlay open (IC-73) leaving the page raises the host warning', async () => {
    expect(await wouldWarn(page), 'premise: nothing unsaved after the open').toBe(false)
    await openWithIc1(page, 'overlay.xml', SMALL_XML, 'IC-73')
    expect(await wouldWarn(page), 'IMPS-980: an overlay counts as an unsaved edit, so the page asks the host to warn').toBe(true)
  })

  // Spec: FR-100, IMPS-977, IMPS-979
  test('DFC-638: a Panel Divider press without a move, and a pull past the floor at the floor, leave nothing unsaved; leaving raises no warning', async () => {
    await saveWithKeys(page)
    expect(await wouldWarn(page), 'premise: nothing unsaved after a save').toBe(false)
    const at = await page.evaluate((selector: string) => {
      const box = document.querySelector(selector)?.getBoundingClientRect()
      return box === undefined ? null : { x: box.x + box.width / 2, y: box.y + box.height / 2 }
    }, PANEL_DIVIDER)
    if (at === null) throw new Error('the Panel Divider is not drawn')
    const widthOf = async (): Promise<unknown> => (await readDocument(page)).documentSettings['taskGroupPanelWidthPx']
    const kept = await widthOf()
    await page.mouse.move(at.x, at.y)
    await page.mouse.down()
    await page.mouse.up()
    await settle(page)
    expect(await widthOf(), 'premise: a press without a move keeps the width').toEqual(kept)
    expect(await wouldWarn(page), 'IMPS-979: a press without a move leaves nothing unsaved').toBe(false)
    // Step: pull far left once, so the width rests on its floor, and save that.
    const pull = async (): Promise<void> => {
      await page.mouse.move(at.x, at.y)
      await page.mouse.down()
      for (let i = 1; i <= 8; i++) await page.mouse.move(at.x - i * 60, at.y)
      await page.mouse.up()
      await settle(page)
    }
    await pull()
    await saveWithKeys(page)
    const floor = await widthOf()
    const atFloor = await page.evaluate((selector: string) => {
      const box = document.querySelector(selector)?.getBoundingClientRect()
      return box === undefined ? null : { x: box.x + box.width / 2, y: box.y + box.height / 2 }
    }, PANEL_DIVIDER)
    if (atFloor === null) throw new Error('the Panel Divider is not drawn')
    at.x = atFloor.x
    at.y = atFloor.y
    await pull()
    expect(await widthOf(), 'premise: a pull past the floor at the floor keeps the width').toEqual(floor)
    expect(await wouldWarn(page), 'IMPS-977 / IMPS-979: a pull that changes nothing leaves nothing unsaved, so no host warning').toBe(false)
  })
})
