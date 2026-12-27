// File: cr-389-full-screen-is-asked-of-the-browser.test: CR-389 / FR-071: the shipped build asks the browser for full screen, and the pressed look of IC-11 follows the browser.

import { expect, test, type Browser, type Page } from '@playwright/test'
import { existsSync } from 'node:fs'
import { readRepoFile } from '../spec-files'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { specTable } from '../contract/spec-table'
import { CLEARING_UP_MS, launchReferenceBrowser, nextPaint, readSettledDrawnSvg, screenOf } from './live-app'
import { rowOf } from './sws-case'

const BASE_SCREEN = screenOf(rowOf(specTable('T-025'), 'MC-6'))
const SHIPPED_BUILD = join(process.cwd(), 'dist', 'index.html')
const FULL_SCREEN_ENTRY = 'IC-11'
const ENTRY = `[data-icon="${FULL_SCREEN_ENTRY}"]`

// Spec: FR-038, RS-59
const RS_59_WORDS: readonly string[] = ((): readonly string[] => {
  const raw = JSON.parse(
    readRepoFile(join(process.cwd(), 'docs', 'spec', '_source', 'display-words.json'), 'utf8'),
  ) as { readonly reasons: readonly { readonly specTableRowId: string; readonly text: { readonly ja: string; readonly en: string } }[] }
  const found = raw.reasons.find((one) => one.specTableRowId === 'RS-59')
  if (found === undefined) throw new Error('the dictionary manuscript holds no reason RS-59')
  return [found.text.ja, found.text.en]
})()

// Spec: FR-071
// Why: headless Chromium can refuse requestFullscreen (no window to fill, no activation from a driven key),
// Why: so these cases stand in for the browser: they count each ask and fire fullscreenchange when they accept.
const STAND_IN_BROWSER = `
  window.__grsFullScreen = { requests: 0, exits: 0, refuse: false, element: null }
  window.__grsKeys = []
  window.addEventListener('keydown', (event) => { window.__grsKeys.push(event) }, false)
  const tell = (element) => {
    window.__grsFullScreen.element = element
    document.dispatchEvent(new Event('fullscreenchange'))
  }
  Object.defineProperty(Document.prototype, 'fullscreenElement', {
    configurable: true,
    get() { return window.__grsFullScreen.element },
  })
  Object.defineProperty(Document.prototype, 'fullscreenEnabled', { configurable: true, get() { return true } })
  Element.prototype.requestFullscreen = function () {
    const state = window.__grsFullScreen
    state.requests += 1
    if (state.refuse) return Promise.reject(new TypeError('refused by the stand-in browser'))
    const element = this
    return new Promise((resolve) => setTimeout(() => { tell(element); resolve() }, 0))
  }
  Document.prototype.exitFullscreen = function () {
    window.__grsFullScreen.exits += 1
    return new Promise((resolve) => setTimeout(() => { tell(null); resolve() }, 0))
  }
`

interface Seen {
  readonly requests: number
  readonly exits: number
  readonly isDocumentElement: boolean
  readonly isHeld: boolean
  readonly isPressed: boolean
  readonly notifications: string
  readonly f11Prevented: readonly boolean[]
}

let browser: Browser | null = null

test.beforeAll(async () => {
  if (!existsSync(SHIPPED_BUILD)) {
    throw new Error('the shipped build this file drives is not there; run `npx vite build` first (dist/index.html)')
  }
  browser = await launchReferenceBrowser()
})

test.afterAll(async () => {
  test.setTimeout(CLEARING_UP_MS)
  await browser?.close()
})

/** @purity non-pure */
async function openTheApp(standIn: boolean): Promise<{ page: Page; close(): Promise<void> }> {
  if (browser === null) throw new Error('the reference browser was not opened')
  const context = await browser.newContext({ viewport: BASE_SCREEN })
  const page = await context.newPage()
  if (standIn) await page.addInitScript(STAND_IN_BROWSER)
  await page.goto(pathToFileURL(SHIPPED_BUILD).href)
  await readSettledDrawnSvg(page)
  return {
    page,
    /** @purity non-pure */
    async close(): Promise<void> {
      await context.close()
    },
  }
}

// Spec: FR-071, IC-11
/** @purity semi-pure-mutable */
async function look(page: Page): Promise<Seen> {
  return page.evaluate((selector: string) => {
    const state = (window as unknown as { __grsFullScreen?: { requests: number; exits: number } }).__grsFullScreen
    const keys = (window as unknown as { __grsKeys?: KeyboardEvent[] }).__grsKeys ?? []
    const entry = document.querySelector(selector)
    return {
      requests: state?.requests ?? -1,
      exits: state?.exits ?? -1,
      isDocumentElement: document.fullscreenElement === document.documentElement,
      isHeld: document.fullscreenElement !== null,
      isPressed: entry !== null && entry.getAttribute('aria-pressed') === 'true',
      notifications: [...document.querySelectorAll('[data-role="Notification Area"]')]
        .map((one) => one.textContent ?? '')
        .join(' '),
      f11Prevented: keys.filter((one) => one.key === 'F11').map((one) => one.defaultPrevented),
    }
  }, ENTRY)
}

/** @purity non-pure */
async function pressEntry(page: Page): Promise<Seen> {
  await page.click(ENTRY, { timeout: 8_000 })
  return settledLook(page)
}

// Why: the look is read once two readings a frame apart agree, so a fullscreenchange still on its way is not missed.
/** @purity non-pure */
async function settledLook(page: Page): Promise<Seen> {
  let last = ''
  await expect
    .poll(async () => {
      await nextPaint(page)
      const now = JSON.stringify(await look(page))
      const same = now === last
      last = now
      return same
    })
    .toBe(true)
  return look(page)
}

const toldRs59 = (seen: Seen): boolean => RS_59_WORDS.some((words) => seen.notifications.includes(words))

// Why: a real browser answers an ask after its own switch, which can leave several frames unchanged first;
// Why: the answer is waited for before the look is settled (DFC-3863).
const BROWSER_ANSWER_MS = 10_000

/** @purity non-pure */
async function pressEntryUntil(page: Page, isAnswered: (seen: Seen) => boolean): Promise<Seen> {
  await page.click(ENTRY, { timeout: 8_000 })
  await expect.poll(async () => isAnswered(await look(page)), { timeout: BROWSER_ANSWER_MS }).toBe(true)
  return settledLook(page)
}

// Spec: IMPS-812
test('FR-071 (MUST): IC-11 asks the browser to enter, the look follows fullscreenchange, and a second press leaves', async () => {
  test.setTimeout(180_000)
  const opened = await openTheApp(true)
  try {
    const before = await look(opened.page)
    expect(before, 'premise: not full screen, IC-11 not pressed').toMatchObject({ isHeld: false, isPressed: false })
    const entered = await pressEntry(opened.page)
    expect(entered).toMatchObject({ requests: 1, exits: 0, isDocumentElement: true, isPressed: true })
    const left = await pressEntry(opened.page)
    expect(left).toMatchObject({ requests: 1, exits: 1, isHeld: false, isPressed: false })
  } finally {
    await opened.close()
  }
})

test('FR-071: full screen left by the browser itself brings the look of IC-11 back without an ask', async () => {
  test.setTimeout(180_000)
  const opened = await openTheApp(true)
  try {
    expect(await pressEntry(opened.page)).toMatchObject({ isDocumentElement: true, isPressed: true })
    await opened.page.evaluate(() => {
      ;(window as unknown as { __grsFullScreen: { element: Element | null } }).__grsFullScreen.element = null
      document.dispatchEvent(new Event('fullscreenchange'))
    })
    expect(await settledLook(opened.page)).toMatchObject({ requests: 1, exits: 0, isHeld: false, isPressed: false })
  } finally {
    await opened.close()
  }
})

test('FR-071 (MUST): the F11 keydown has its default prevented and asks the browser to enter', async () => {
  test.setTimeout(180_000)
  const opened = await openTheApp(true)
  try {
    await opened.page.keyboard.press('F11')
    const seen = await settledLook(opened.page)
    expect(seen.f11Prevented, 'SK-15: every F11 keydown had its default prevented').toEqual([true])
    expect(seen).toMatchObject({ requests: 1, exits: 0, isDocumentElement: true, isPressed: true })
  } finally {
    await opened.close()
  }
})

test('FR-071 (MUST): a refused ask tells RS-59 and IC-11 is not drawn pressed', async () => {
  test.setTimeout(180_000)
  const opened = await openTheApp(true)
  try {
    await opened.page.evaluate(() => {
      ;(window as unknown as { __grsFullScreen: { refuse: boolean } }).__grsFullScreen.refuse = true
    })
    const seen = await pressEntry(opened.page)
    expect(seen).toMatchObject({ requests: 1, isHeld: false, isPressed: false })
    expect(toldRs59(seen), `RS-59 is told; the Notification Area reads: ${seen.notifications}`).toBe(true)
  } finally {
    await opened.close()
  }
})

test('FR-071 in the real browser: IC-11 enters full screen or tells RS-59, and the look agrees with the browser', async () => {
  test.setTimeout(180_000)
  const opened = await openTheApp(false)
  try {
    const seen = await pressEntryUntil(opened.page, (now) => now.isDocumentElement || toldRs59(now)).catch(() => look(opened.page))
    expect(seen.isDocumentElement || toldRs59(seen), `entered or told RS-59: ${JSON.stringify(seen)}`).toBe(true)
    expect(seen.isPressed, 'the pressed look of IC-11 is document.fullscreenElement').toBe(seen.isHeld)
    // Why: the second half needs the browser to have accepted; a refusal was already held to RS-59 above.
    if (seen.isDocumentElement) {
      expect(await pressEntryUntil(opened.page, (now) => !now.isHeld).catch(() => look(opened.page))).toMatchObject({ isHeld: false, isPressed: false })
    }
  } finally {
    await opened.close()
  }
})
