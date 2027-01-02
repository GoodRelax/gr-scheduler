// File: uc-harness: Shared mechanics for the use-case tests of table T-334 row VT-1 (place TS-1).
import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { AGENT_API_ENTRANCE_ROW, cancelRelayDialog } from '../system/relay-dialog'
import { heldDocumentOf } from '../fixtures/grs-json-file-document'

export const APP_URL = pathToFileURL(resolve('dist/index.html')).href
export const VIEWPORT = { width: 1920, height: 1080 }

// Why: a headless browser has no file picker and no file handles; these stand in for the host
// dialogs, record what is written (__grsSaved) and hand over the next file (__grsNextOpen).
// Why: a file once opened or dropped reads back what was last written to it, as a real file does, so the
// compare before a save of the opened file (IMPS-2140, IMPS-2144) sees it; other chosen names start empty.
// Why: the page reads its opened file just before a save chooser (IMPS-2144); that file, chosen again, comes
// back with its last written text, as from a chooser that does not empty it -- a save target the page wrote.
export const HOST_STUB = `(() => {
  const saved = []
  window.__grsSaved = saved
  window.__grsNextOpen = null
  const openedFiles = new Map()
  const lastWritten = new Map()
  let readBeforeChooser = null
  const fileHandle = (name, text) => ({
    kind: 'file',
    name,
    getFile: async () => {
      readBeforeChooser = name
      return new File([openedFiles.has(name) ? openedFiles.get(name) : text], name)
    },
    queryPermission: async () => 'granted',
    requestPermission: async () => 'granted',
    isSameEntry: async (other) => Boolean(other) && other.name === name,
    createWritable: async () => {
      const parts = []
      return {
        write: async (chunk) => {
          if (typeof chunk === 'string') parts.push(chunk)
          else if (chunk instanceof Blob) parts.push(await chunk.text())
          else if (chunk && chunk.type === 'write') parts.push(typeof chunk.data === 'string' ? chunk.data : await new Blob([chunk.data]).text())
          else parts.push(await new Blob([chunk]).text())
        },
        close: async () => {
          text = parts.join('')
          if (openedFiles.has(name)) openedFiles.set(name, text)
          lastWritten.set(name, text)
          readBeforeChooser = null
          saved.push({ name, text })
        },
        abort: async () => {},
      }
    },
  })
  const openedHandle = (name, text) => {
    openedFiles.set(name, text)
    return fileHandle(name, text)
  }
  window.__grsFileHandle = fileHandle
  window.showOpenFilePicker = async () => {
    const next = window.__grsNextOpen
    if (!next) throw new DOMException('aborted', 'AbortError')
    window.__grsNextOpen = null
    return [openedHandle(next.name, next.text)]
  }
  window.showSaveFilePicker = async (options) => {
    const chosen = (options && options.suggestedName) || 'saved'
    const kept = chosen === readBeforeChooser && lastWritten.has(chosen) ? lastWritten.get(chosen) : ''
    readBeforeChooser = null
    return fileHandle(chosen, kept)
  }
  const original = DataTransferItem.prototype.getAsFileSystemHandle
  DataTransferItem.prototype.getAsFileSystemHandle = async function () {
    const file = this.getAsFile()
    if (!file) return original ? original.call(this) : null
    return openedHandle(file.name, await file.text())
  }
})()`

export type GrsDocument = {
  scheduleData: {
    project: Record<string, unknown>
    tasks: Array<Record<string, any>>
    resources?: Array<Record<string, any>>
    assignments?: Array<Record<string, any>>
    taskGroups: Array<Record<string, any>>
    commentBoxes?: Array<Record<string, any>>
    highlightBoxes?: Array<Record<string, any>>
    [key: string]: unknown
  }
  documentSettings: Record<string, any>
  documentStamp: Record<string, any>
  changeLogEntries?: Array<Record<string, any>>
}

export type Box = { x: number; y: number; w: number; h: number }

export const readSample = (name: string): string => readFileSync(resolve('sample-schedule', name), 'utf8')

// Trap: a fixed wait misreads a cold first paint; wait until one reading repeats.
// Trap: a loaded machine can hold an input's frame past 150 ms, so each reading follows a paint (DFC-3863).
export const settle = async (page: Page, probe?: () => Promise<unknown>): Promise<void> => {
  const read = probe ?? (() => page.evaluate(() => document.querySelectorAll('[data-figure]').length + ':' + document.body.innerText.length))
  await nextPaint(page)
  let last = JSON.stringify(await read())
  for (let i = 0; i < 40; i++) {
    // Why: 150 ms is the span two equal readings must cover -- this loop is the wait on a condition, not a guess.
    await page.waitForTimeout(150)
    await nextPaint(page)
    const now = JSON.stringify(await read())
    if (now === last) return
    last = now
  }
}

// Spec: MK-13, IMPS-2340
// Why: presses up to 500 ms apart are one run, and a run on the marker moves the state once; the pause parts two presses.
const PAST_THE_DOUBLE_CLICK_MS = 700
export const waitPastDoubleClick = (page: Page): Promise<void> => page.waitForTimeout(PAST_THE_DOUBLE_CLICK_MS)

// Why: two animation frames, so the frame drawn after the last input has been painted.
export const nextPaint = (page: Page): Promise<void> =>
  page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))))

export const launch = async (page: Page): Promise<void> => {
  await page.addInitScript(HOST_STUB)
  await page.goto(APP_URL)
  await page.waitForSelector('[data-role="Schedule Canvas"]')
  await settle(page)
}

export const icon = (id: string, within = ''): string => (within ? within + ' ' : '') + '[data-icon="' + id + '"]'

// Trap: the hint of the last pressed entry covers its neighbor until the pointer leaves it.
export const press = async (page: Page, id: string, within = ''): Promise<void> => {
  await page.mouse.move(VIEWPORT.width / 2, 14)
  await nextPaint(page)
  await page.click(icon(id, within))
  await settle(page)
  if (id === AGENT_API_ENTRANCE_ROW) await cancelRelayDialog(page)
}

// Spec: IC-20, FR-065
export const enableAgentApi = async (page: Page): Promise<void> => {
  await page.click(icon(AGENT_API_ENTRANCE_ROW))
  await expect.poll(() => page.evaluate(() => typeof (window as any).grSchedulerAgentApi)).toBe('object')
  await cancelRelayDialog(page)
}

// Why: the page answers in the shape of a file (IMPS-2438); the cases read the shape GRS holds, so each task group tells its parent and its place.
export const readDocument = async (page: Page): Promise<GrsDocument> =>
  heldDocumentOf(await page.evaluate(() => (window as any).grSchedulerAgentApi.readDocument() as object))

// Why: FR-012 counts the Actual to Planned Duration and stores none, so readTasks hands the counted value.
export const countedPercentOf = (page: Page, uid: number): Promise<number> =>
  page.evaluate((one) => (window as any).grSchedulerAgentApi.readTasks([one], undefined, undefined, false, ['actualToPlannedDurationPercent'], 0, 1).tasks[0].actualToPlannedDurationPercent, uid)

export const answerConfirmation = async (page: Page, answer: 'proceed' | 'cancel'): Promise<void> => {
  const button = page.locator('[data-role="Confirmation Message"] [data-confirmation-answer="' + answer + '"]')
  await button.click()
  await settle(page)
}

const DROP_ANSWER_MS = 2_000

// Spec: FR-087, OP-2
export const dropFile = async (page: Page, name: string, text: string): Promise<void> => {
  await page.evaluate(
    ({ name, text }) => {
      const transfer = new DataTransfer()
      transfer.items.add(new File([text], name))
      const target = document.querySelector('[data-role="Schedule Canvas"]') as Element
      ;(window as unknown as { __grsDropChanged: boolean }).__grsDropChanged = false
      new MutationObserver((_records, observer) => {
        ;(window as unknown as { __grsDropChanged: boolean }).__grsDropChanged = true
        observer.disconnect()
      }).observe(document.body, { childList: true, subtree: true, attributes: true, characterData: true })
      for (const type of ['dragenter', 'dragover', 'drop']) target.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: transfer }))
    },
    { name, text },
  )
  // Why: a dropped file opens as a replace without U-56 (OP-19), so the wait is for the open itself -- the page
  // changing; a drop that changes nothing is left to the caller's own assertion once DROP_ANSWER_MS has passed.
  await page
    .waitForFunction(() => (window as unknown as { __grsDropChanged: boolean }).__grsDropChanged, undefined, { timeout: DROP_ANSWER_MS })
    .catch(() => undefined)
  await settle(page)
  await acceptLimitations(page, IMPORT_LIMITATIONS)
}

const IMPORT_LIMITATIONS = 'MSPDI Import Limitations Dialog'
const EXPORT_LIMITATIONS = 'MSPDI Export Limitations Dialog'
const PROCEED_SELECTOR = '[data-confirmation-answer="proceed"]'
const ASKED_PROCEED = '[data-role="Confirmation Message"] ' + PROCEED_SELECTOR
const QUESTION_ROUNDS = 3

// Spec: OP-24, IMPS-1033, U-72, U-73
// Why: an MSPDI open or write stops at its limitations dialog first; the author reads the list and presses OK (BGQA136 Q2).
const acceptLimitations = async (page: Page, surface: string): Promise<void> => {
  const ok = page.locator('[data-role="' + surface + '"] ' + PROCEED_SELECTOR)
  if ((await ok.count()) === 0) return
  await ok.click()
  await settle(page)
}

const LIMITATIONS_WAIT_MS = 5_000

// Spec: OP-24, U-72
// Why: an MSPDI file opened through IC-1 shows U-72 before U-56; callers that may open GRS JSON check the name first.
export const passImportLimitations = async (page: Page): Promise<void> => {
  await page.waitForSelector('[data-role="Open As Dialog"], [data-role="' + IMPORT_LIMITATIONS + '"]', { timeout: LIMITATIONS_WAIT_MS }).catch(() => undefined)
  await acceptLimitations(page, IMPORT_LIMITATIONS)
}

// Spec: OP-19, OP-24, U-72
// Why: a drop of an MSPDI file asks no U-56 but still shows U-72 first, so the wait is for U-72 itself.
export const acceptImportLimitations = async (page: Page): Promise<void> => {
  await page.waitForSelector('[data-role="' + IMPORT_LIMITATIONS + '"]')
  await acceptLimitations(page, IMPORT_LIMITATIONS)
}

// Spec: IMPS-1033, U-73
// Why: every MSPDI write shows U-73, so the wait is for the dialog before its OK is pressed.
export const acceptExportLimitations = async (page: Page): Promise<void> => {
  await page.waitForSelector('[data-role="' + EXPORT_LIMITATIONS + '"]')
  await acceptLimitations(page, EXPORT_LIMITATIONS)
}

// Spec: NT-7, QN-5, QN-22
// Why: an MSPDI with Baseline 0 asks QN-22, and an unsaved document then asks QN-5; the author answers Yes to each.
export const proceedThroughQuestions = async (page: Page): Promise<void> => {
  for (let round = 0; round < QUESTION_ROUNDS; round += 1) {
    if ((await page.locator(ASKED_PROCEED).count()) === 0) return
    await answerConfirmation(page, 'proceed')
  }
}

// Spec: OP-2, OP-4, OP-19
// Why: a drop only replaces; to merge or overlay, open the file through IC-1 (openThroughIc1).
export const openByDrop = async (page: Page, name: string, text: string): Promise<void> => {
  await dropFile(page, name, text)
  await proceedThroughQuestions(page)
  await settle(page)
}

// Spec: OP-3, OP-4, IC-1, IC-71, IC-72, IC-73
// Why: the file dialog keeps the three choices of U-56 (OP-19); null leaves U-56 standing.
export const openThroughIc1 = async (
  page: Page,
  name: string,
  text: string,
  choice: 'IC-71' | 'IC-72' | 'IC-73' | null = 'IC-71',
): Promise<void> => {
  await page.evaluate(
    (given: { name: string; text: string }) => {
      ;(window as unknown as { __grsNextOpen: unknown }).__grsNextOpen = given
    },
    { name, text },
  )
  await press(page, 'IC-1')
  await passImportLimitations(page)
  await page.waitForSelector('[data-role="Open As Dialog"]')
  if (choice === null) return
  await page.click(icon(choice, '[data-role="Open As Dialog"]'))
  await page.waitForFunction(
    () => document.querySelector('[data-role="Open As Dialog"]') === null || document.querySelector('[data-role="Confirmation Message"] [data-confirmation-answer="proceed"]') !== null,
  )
  await nextPaint(page)
  await proceedThroughQuestions(page)
  await settle(page)
}

// Spec: NT-8
// Why: the author reads a notification and presses its OK before the next step.
export const dismissStandingNotification = async (page: Page, reason: string): Promise<void> => {
  const dismiss = page.locator('[data-notification-box~="' + reason + '"] button[data-notification]')
  if ((await dismiss.count()) === 0) return
  await dismiss.first().click()
  await settle(page)
}

export const figureBox = (page: Page, figure: string): Promise<Box | null> =>
  page.evaluate((figure) => {
    const element = document.querySelector('[data-figure="' + figure + '"]')
    if (!element) return null
    const r = element.getBoundingClientRect()
    return { x: r.x, y: r.y, w: r.width, h: r.height }
  }, figure)

export const elementBox = (page: Page, selector: string): Promise<Box | null> =>
  page.evaluate((selector) => {
    const element = document.querySelector(selector)
    if (!element) return null
    const r = element.getBoundingClientRect()
    return { x: r.x, y: r.y, w: r.width, h: r.height }
  }, selector)

// Why: each move is one drawn frame (0.4 s on the large sample, twice that in a loaded GT-2); a case that needs
// only the drop passes DROP_STEPS, whose first move goes half the way, past any drag threshold (DFC-2313).
export const DROP_STEPS = 2
export const drag = async (page: Page, from: { x: number; y: number }, to: { x: number; y: number }, modifiers: Array<'Control' | 'Shift' | 'Alt'> = [], steps = 8): Promise<void> => {
  for (const key of modifiers) await page.keyboard.down(key)
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  for (let i = 1; i <= steps; i++) await page.mouse.move(from.x + ((to.x - from.x) * i) / steps, from.y + ((to.y - from.y) * i) / steps)
  await page.mouse.up()
  for (const key of modifiers) await page.keyboard.up(key)
  await settle(page)
}

// Why: ruler tick figures carry their day number since 1970-01-01, so they give the time axis.
export const dayAxis = async (page: Page): Promise<{ xOf: (day: number) => number; dayOf: (x: number) => number }> => {
  const ticks = await page.evaluate(() =>
    [...document.querySelectorAll('[data-figure*="-tick-"]')]
      .map((e) => ({ day: Number((e.getAttribute('data-figure') ?? '').split('-tick-')[1]), x: e.getBoundingClientRect().x }))
      .filter((t) => Number.isFinite(t.day)),
  )
  if (ticks.length < 2) throw new Error('fewer than two ruler ticks are drawn')
  ticks.sort((a, b) => a.day - b.day)
  const a = ticks[0]!
  const b = ticks[ticks.length - 1]!
  const perDay = (b.x - a.x) / (b.day - a.day)
  return { xOf: (day) => a.x + (day - a.day) * perDay, dayOf: (x) => a.day + (x - a.x) / perDay }
}

export const dayNumber = (isoDate: string): number => Math.round(Date.parse(isoDate.slice(0, 10) + 'T00:00:00Z') / 86400000)

export const bandAt = (page: Page, y: number): Promise<string | null> =>
  page.evaluate((y) => {
    for (const e of document.querySelectorAll('[data-figure^="task-group-"][data-figure$="-band"]')) {
      const r = e.getBoundingClientRect()
      if (r.y <= y && y < r.y + r.height) return (e.getAttribute('data-figure') ?? '').slice(11, -5)
    }
    return null
  }, y)

export const taskGroupSelector = (taskGroupId: string): string => '[data-role="Task Group Title Tree"] [data-group-id="' + taskGroupId + '"]'

export const idOfTaskGroupNamed = (page: Page, name: string): Promise<string | null> =>
  page.evaluate((name) => {
    for (const row of document.querySelectorAll('[data-role="Task Group Title Tree"] [data-group-id]')) {
      const span = row.querySelector(':scope > span')
      if (span && span.textContent === name) return row.getAttribute('data-group-id')
    }
    return null
  }, name)

// Trap: task group controls are drawn only while the pointer is over the task group name (HF-6).
export const revealTaskGroup = async (page: Page, taskGroupId: string): Promise<void> => {
  const row = page.locator(taskGroupSelector(taskGroupId))
  for (const direction of [1, -1]) {
    for (let i = 0; i < 25 && (await row.count()) === 0; i++) {
      await page.mouse.move(VIEWPORT.width / 2, VIEWPORT.height / 2)
      await page.mouse.wheel(0, direction * 300)
      await settle(page)
    }
  }
  const box = (await row.count()) ? await row.boundingBox() : null
  if (box && box.y + box.height > VIEWPORT.height) {
    await page.mouse.move(VIEWPORT.width / 2, VIEWPORT.height / 2)
    await page.mouse.wheel(0, box.y + box.height - VIEWPORT.height + 200)
    await settle(page)
  }
}

export const pressRowControl = async (page: Page, taskGroupId: string, id: string): Promise<void> => {
  await revealTaskGroup(page, taskGroupId)
  const row = page.locator(taskGroupSelector(taskGroupId))
  await row.locator(':scope > span').first().hover()
  await row.locator(icon(id)).click()
  await settle(page)
}

export const notificationText = (page: Page): Promise<string> => page.locator('[data-role="Notification Area"]').innerText()

export const savedFiles = (page: Page): Promise<Array<{ name: string; text: string }>> => page.evaluate(() => (window as any).__grsSaved)

// Why: GRS_UC_SHOW_MISMATCH=1 runs a known mismatch as an ordinary case, so its failing assertion is shown.
export const specMismatch = (reason: string): void => test.fail(process.env['GRS_UC_SHOW_MISMATCH'] !== '1', reason)
