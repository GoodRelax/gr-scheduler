// File: t-349-the-branding-is-a-plain-text-link.test: FR-051 table T-349, row BR-5 on the shipped build: the Branding is a text link outside the entrance roster.

import { expect, test, type Browser, type Page } from '@playwright/test'
import { specTable } from '../contract/spec-table'
import { settledReading } from './after-paint'
import { CLEARING_UP_MS, launchReferenceBrowser } from './live-app'
import { openStage } from './cr-570-tree-state-stage'
import { rowOf } from './sws-case'

const BRANDING = '[data-role="Branding"]'
const TOOLTIP = '[data-role="Tooltip"] [role="tooltip"]'
const HINT_DELAY_MS = Number(/\d+/.exec(rowOf(specTable('T-212'), 'S-124').cells[2] ?? '')?.[0])

let browser: Browser | null = null

test.beforeAll(async () => {
  browser = await launchReferenceBrowser()
})

test.afterAll(async () => {
  test.setTimeout(CLEARING_UP_MS)
  await browser?.close()
})

interface Look {
  readonly opacity: string
  readonly color: string
  readonly background: string
  readonly filter: string
  readonly transform: string
}

/** @purity semi-pure-mutable */
async function lookOf(page: Page): Promise<Look> {
  return page.evaluate((selector: string) => {
    const style = getComputedStyle(document.querySelector(selector) as Element)
    return { opacity: style.opacity, color: style.color, background: style.backgroundColor, filter: style.filter, transform: style.transform }
  }, BRANDING)
}

/** @purity non-pure */
async function restPointerAt(page: Page, x: number, y: number): Promise<void> {
  await page.mouse.move(1, 1)
  await expect(page.locator(TOOLTIP), 'the previous tooltip left with the pointer').toHaveCount(0)
  await page.mouse.move(x, y)
}

/** @purity non-pure */
async function tooltipAfterHover(page: Page, x: number, y: number): Promise<number> {
  await restPointerAt(page, x, y)
  // Why: EZ-2, S-124 -- elapsed time is what this case tests: past three S-124 waits the Branding has raised no tooltip.
  await page.waitForTimeout(HINT_DELAY_MS * 3)
  return page.locator(TOOLTIP).count()
}

test.describe('T-349 BR-5', () => {
  test.setTimeout(180_000)

  // Spec: BR-5
  test('the Branding is a text link with no entrance id, no tooltip, no key, no pressed or faint look', async () => {
    if (browser === null) throw new Error('no browser')
    const stage = await openStage(browser)
    try {
      const page = stage.page
      const facts = await page.evaluate((selector: string) => {
        const branding = document.querySelector(selector) as HTMLElement
        const header = document.querySelector('[data-role="App Header"]') as HTMLElement
        return {
          tag: branding.tagName,
          href: branding.getAttribute('href') ?? '',
          text: (branding.textContent ?? '').trim(),
          images: branding.querySelectorAll('img, svg, canvas').length,
          icon: branding.closest('[data-icon]')?.getAttribute('data-icon') ?? null,
          keys: branding.getAttribute('aria-keyshortcuts'),
          title: branding.getAttribute('title'),
          entrances: Array.from(header.querySelectorAll('[data-icon]')).map((one) => one.getAttribute('data-icon')),
          brandingInsideEntrance: Array.from(header.querySelectorAll('[data-icon]')).some((one) => one.contains(branding)),
        }
      }, BRANDING)
      expect(facts.tag).toBe('A')
      expect(facts.href.length, 'premise: the link leads somewhere').toBeGreaterThan(0)
      expect(facts.text.length).toBeGreaterThan(0)
      expect(facts.images).toBe(0)
      expect(facts.icon).toBeNull()
      expect(facts.brandingInsideEntrance).toBe(false)
      expect(facts.keys).toBeNull()
      expect(facts.title).toBeNull()
      expect(facts.entrances.length, 'premise: the header lists entrances').toBeGreaterThan(0)

      const entrance = await page.locator('[data-role="App Header"] [data-icon]').first().boundingBox()
      const branding = await page.locator(BRANDING).boundingBox()
      expect(entrance, 'premise: an entrance is on the screen').not.toBeNull()
      expect(branding, 'premise: the Branding is on the screen').not.toBeNull()
      if (entrance === null || branding === null) return
      await restPointerAt(page, entrance.x + entrance.width / 2, entrance.y + entrance.height / 2)
      // Why: the premise waits for the tooltip itself; three S-124 waits were not enough on a loaded GT-2 (DFC-3863).
      await expect(page.locator(TOOLTIP), 'premise: an entrance shows its tooltip').not.toHaveCount(0)
      expect(await tooltipAfterHover(page, branding.x + branding.width / 2, branding.y + branding.height / 2)).toBe(0)

      await page.mouse.move(1, 1)
      const resting = await settledReading(page, () => lookOf(page))
      await page.mouse.move(branding.x + branding.width / 2, branding.y + branding.height / 2)
      await page.mouse.down()
      const pressed = await lookOf(page)
      await page.mouse.move(1, 1)
      await page.mouse.up()
      expect(resting.opacity).toBe('1')
      expect(pressed).toEqual(resting)
    } finally {
      await stage.close()
    }
  })
})
