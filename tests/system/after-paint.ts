// File: after-paint: Waits on the page's own drawing instead of a guessed pause: the next paint, or a reading that holds across one.

import { expect, type Page } from '@playwright/test'

// Why: one frame may already be under way when the input lands, so the second one is the first drawn
// Why: wholly after it. Not for a page under page.clock.install, whose frames wait for the fake clock.
/** @purity non-pure */
export async function afterPaint(page: Page): Promise<void> {
  await page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))))
}

// Why: the page answers on its frames and timers, so a reading counts once two readings a paint apart agree.
/** @purity non-pure */
export async function settledReading<T>(page: Page, read: () => Promise<T>, message?: string): Promise<T> {
  let before = JSON.stringify(await read())
  await expect
    .poll(
      async () => {
        await afterPaint(page)
        const now = JSON.stringify(await read())
        const same = now === before
        before = now
        return same
      },
      { message: message ?? 'the reading held across a paint' },
    )
    .toBe(true)
  return read()
}

// Why: a cheap fingerprint of what one part shows -- its markup and its box -- so a wait can ask that it holds.
/** @purity semi-pure-mutable */
export async function shapeOf(page: Page, selector = 'body'): Promise<string> {
  return page.evaluate((wanted: string) => {
    const root = document.querySelector(wanted)
    if (root === null) return 'absent'
    const markup = root.outerHTML
    let hash = 2166136261
    for (let at = 0; at < markup.length; at += 1) hash = Math.imul(hash ^ markup.charCodeAt(at), 16777619)
    const box = root.getBoundingClientRect()
    return `${markup.length}:${hash >>> 0}:${box.x},${box.y},${box.width},${box.height}`
  }, selector)
}

/** @purity non-pure */
export async function settledShape(page: Page, selector = 'body'): Promise<void> {
  await settledReading(page, () => shapeOf(page, selector), `${selector} held still across a paint`)
}
