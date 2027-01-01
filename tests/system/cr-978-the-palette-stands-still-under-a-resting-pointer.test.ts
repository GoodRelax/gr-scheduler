// File: cr-978-the-palette-stands-still-under-a-resting-pointer.test: CR-978 on the dev server: SCN-751 / IMPS-2085 -- a Command Palette under a resting pointer is neither drawn anew nor faint, at screen scales and window widths that once redrew it without end.

import { chromium, expect, test } from '@playwright/test'

import { REFERENCE_CHANNEL } from './live-app'

// Why: measured 2027-01-01 on develop 39329e5fc: each pair redrew the palette every second frame.
const ONCE_ENDLESS = [
  { scale: 1.3125, windowWidth: 1300 },
  { scale: 1.3125, windowWidth: 1500 },
  { scale: 1.875, windowWidth: 2152 },
  { scale: 2.625, windowWidth: 1300 },
]
const WATCHED_MS = 400
const SETTLING_MS = 400

for (const { scale, windowWidth } of ONCE_ENDLESS) {
  test(`SCN-751 UC-007: at screen scale ${scale} and window width ${windowWidth} the palette under a resting pointer stands still @UC-007.OK`, async ({ baseURL }) => {
    // Trap: the context's deviceScaleFactor leaves the layout's rounding at scale 1, so only the browser's own switch brings the defect back.
    const browser = await chromium.launch({ channel: REFERENCE_CHANNEL, args: [`--force-device-scale-factor=${scale}`, `--window-size=${windowWidth},900`] })
    try {
      const page = await (await browser.newContext({ viewport: null, locale: 'ja-JP' })).newPage()
      await page.goto(baseURL ?? '')
      await page.locator('[data-role="Command Palette"]').waitFor()
      await page.waitForTimeout(SETTLING_MS)
      // Why: read in one pass of the page; a palette redrawn without end leaves the locator an element already taken off.
      const corner = await page.evaluate(() => {
        const box = document.querySelector('[data-role="Command Palette"]')?.getBoundingClientRect()
        return box === undefined ? null : { x: box.left, y: box.top }
      })
      if (corner === null) throw new Error('the page draws no palette')
      await page.mouse.move(corner.x + 20, corner.y + 40)
      await page.waitForTimeout(SETTLING_MS)
      const seen = await page.evaluate(async (watchedMs) => {
        const shown = (): Element => document.querySelector('[data-role="Command Palette"]') as Element
        let redraws = 0
        const watch = new MutationObserver((changes) => (redraws += changes.length))
        watch.observe(shown().parentElement as Element, { childList: true })
        const opacities = new Set<string>()
        const from = performance.now()
        while (performance.now() - from < watchedMs) {
          await new Promise((next) => requestAnimationFrame(next))
          opacities.add(getComputedStyle(shown()).opacity)
        }
        watch.disconnect()
        return { redraws, opacities: [...opacities] }
      }, WATCHED_MS)
      expect(seen).toEqual({ redraws: 0, opacities: ['1'] })
    } finally {
      await browser.close()
    }
  })
}
