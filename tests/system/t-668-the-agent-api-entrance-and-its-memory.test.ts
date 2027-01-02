// File: t-668-the-agent-api-entrance-and-its-memory.test: T-668 / T-666 on the shipped build: the Agent API is closed until a person opens it, the screen shows it is open, and the browser remembers it per origin

import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test'
import { pathToFileURL } from 'node:url'
import { CLEARING_UP_MS, launchReferenceBrowser, readSettledDrawnSvg } from './live-app'
import { BASE_SCREEN, SHIPPED_BUILD, pressEntrance } from './cr-570-tree-state-stage'

const AGENT_API_ENTRANCE = 'IC-20'

let browser: Browser | null = null

test.beforeAll(async () => {
  browser = await launchReferenceBrowser()
})

test.afterAll(async () => {
  test.setTimeout(CLEARING_UP_MS)
  await browser?.close()
})

/** @purity non-pure */
async function freshContext(): Promise<BrowserContext> {
  if (browser === null) throw new Error('no browser')
  return browser.newContext({ viewport: BASE_SCREEN })
}

/** @purity non-pure */
async function opened(context: BrowserContext): Promise<Page> {
  const page = await context.newPage()
  await page.goto(pathToFileURL(SHIPPED_BUILD).href)
  await readSettledDrawnSvg(page)
  return page
}

/** @purity semi-pure-mutable */
async function isPublished(page: Page): Promise<boolean> {
  return page.evaluate(() => typeof (window as unknown as Record<string, unknown>)['grSchedulerAgentApi'] === 'object')
}

/** @purity semi-pure-mutable */
async function entranceLooksPressed(page: Page): Promise<string | null> {
  return page.getAttribute(`[data-icon="${AGENT_API_ENTRANCE}"]`, 'data-pressed')
}

test.describe('IMPS-1058 / IMPS-1068 -- closed by default, opened by a person, shown while open', () => {
  test.setTimeout(120_000)

  // Spec: IMPS-1058
  test('a first visit publishes no Agent API; pressing IC-20 publishes it', async () => {
    const context = await freshContext()
    try {
      const page = await opened(context)
      expect(await isPublished(page)).toBe(false)
      expect(await pressEntrance(page, AGENT_API_ENTRANCE), 'IC-20 is on the screen').toBe(true)
      expect(await isPublished(page)).toBe(true)
    } finally {
      await context.close()
    }
  })

  // Spec: IMPS-1068, AG-12
  // Why: a file page has no GoodRelax Scheduler Relay, so an open Agent API is unlinked: the dot, never pressed (CR-890, BGQA65).
  test('IC-20 shows open-but-unlinked exactly while the Agent API is open on a page no relay took', async () => {
    const context = await freshContext()
    try {
      const page = await opened(context)
      expect(await entranceLooksPressed(page)).toBe('false')
      await pressEntrance(page, AGENT_API_ENTRANCE)
      expect(await isPublished(page), 'premise: open').toBe(true)
      expect(await entranceLooksPressed(page)).toBe('false')
      expect(await page.getAttribute(`[data-icon="${AGENT_API_ENTRANCE}"]`, 'aria-pressed')).toBe('false')
      expect(await page.locator(`[data-icon="${AGENT_API_ENTRANCE}"] [data-agent-api-unlinked-dot="true"]`).count()).toBe(1)
      await pressEntrance(page, AGENT_API_ENTRANCE)
      expect(await isPublished(page), 'premise: closed again').toBe(false)
      expect(await entranceLooksPressed(page)).toBe('false')
      expect(await page.locator(`[data-icon="${AGENT_API_ENTRANCE}"] [data-agent-api-unlinked-dot="true"]`).count()).toBe(0)
    } finally {
      await context.close()
    }
  })
})

test.describe('IMPS-1069 -- the browser remembers the opening per origin', () => {
  test.setTimeout(120_000)

  // Spec: IMPS-1069
  test('a reload in the same browser comes back open; another browser profile comes up closed', async () => {
    const context = await freshContext()
    const other = await freshContext()
    try {
      const page = await opened(context)
      await pressEntrance(page, AGENT_API_ENTRANCE)
      expect(await isPublished(page), 'premise: opened by the person').toBe(true)
      await page.reload()
      await readSettledDrawnSvg(page)
      expect(await isPublished(page)).toBe(true)
      expect(await entranceLooksPressed(page)).toBe('false')
      expect(await page.locator(`[data-icon="${AGENT_API_ENTRANCE}"] [data-agent-api-unlinked-dot="true"]`).count()).toBe(1)
      const elsewhere = await opened(other)
      expect(await isPublished(elsewhere)).toBe(false)
    } finally {
      await context.close()
      await other.close()
    }
  })
})
