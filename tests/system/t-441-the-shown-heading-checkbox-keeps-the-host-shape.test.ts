// File: t-441-the-shown-heading-checkbox-keeps-the-host-shape.test: FR-106 table T-441, row IMPS-1636 on the shipped build: the checkbox in the heading of the [Shown] column keeps the host checkbox shape.

import { expect, test, type Browser } from '@playwright/test'
import { CLEARING_UP_MS, launchReferenceBrowser } from './live-app'
import { PANEL, withSearch } from './cr-721-stage'

const SHOWN_COLUMN = 'SQ-10'
// Why: the host draws a checkbox with the arrow; 'auto' over a checkbox resolves to the same arrow.
const HOST_CHECKBOX_SHAPES = ['default', 'auto']

let browser: Browser | null = null

test.beforeAll(async () => {
  browser = await launchReferenceBrowser()
})

test.afterAll(async () => {
  test.setTimeout(CLEARING_UP_MS)
  await browser?.close()
})

test.describe('T-441 IMPS-1636', () => {
  test.setTimeout(180_000)

  // Spec: IMPS-1636
  test('over the [Shown] heading checkbox the pointer keeps the host checkbox shape, not the finger', async () => {
    if (browser === null) throw new Error('no browser')
    const stage = await withSearch(browser)
    try {
      const page = stage.page
      const box = await page.locator(`${PANEL} thead th[data-column="${SHOWN_COLUMN}"] input[type="checkbox"]`).boundingBox()
      expect(box, 'premise: the [Shown] heading holds a checkbox').not.toBeNull()
      if (box === null) return
      const shapes: string[] = []
      for (const [fx, fy] of [[0.5, 0.5], [0.25, 0.5], [0.75, 0.5], [0.5, 0.25], [0.5, 0.75]] as const) {
        const x = box.x + box.width * fx
        const y = box.y + box.height * fy
        await page.mouse.move(x, y)
        await page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))))
        shapes.push(await page.evaluate((at: { x: number; y: number }) => {
          const hit = document.elementFromPoint(at.x, at.y)
          return hit instanceof HTMLInputElement && hit.type === 'checkbox' ? getComputedStyle(hit).cursor : `(not the checkbox: ${hit?.tagName ?? 'nothing'})`
        }, { x, y }))
      }
      for (const shape of shapes) expect(HOST_CHECKBOX_SHAPES, `shapes seen: ${shapes.join(', ')}`).toContain(shape)
    } finally {
      await stage.close()
    }
  })
})
