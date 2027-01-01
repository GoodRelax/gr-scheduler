// File: live-app: The running application, judged live: which browser, which screen, and how the drawing is read.

import { chromium, type Browser, type Page } from '@playwright/test'
import { bare, specTable, type SpecRow } from '../contract/spec-table'

// Spec: T-025
export const REFERENCE_CHANNEL = 'msedge'

// Spec: FR-080
/** @purity pure */
export function screenOf(row: SpecRow): { width: number; height: number } {
  // Why: written as an escape, not the character itself, to keep this file ASCII.
  const found = /(\d+)\s*[x\u00d7]\s*(\d+)/.exec(row.cells[row.cells.length - ('traces' in row.by ? 2 : 1)] ?? '')
  const width = Number(found?.[1] ?? '')
  const height = Number(found?.[2] ?? '')
  if (!Number.isInteger(width) || !Number.isInteger(height)) {
    throw new Error(`table T-025 row ${row.id} states no screen size this file can read`)
  }
  return { width, height }
}

// Trap: this selector must match the "Schedule Canvas" role the shell
// marks the drawing with; drifting apart breaks every case here silently.
export const DRAWN_SVG = '[data-role="Schedule Canvas"] svg'

// Why: closing this browser channel measured much slower than a hook's
// default timeout, so the allowance is set explicitly here.
export const CLEARING_UP_MS = 300_000

// Why: the default failure message suggests installing the bundled
// browser, which is the wrong fix here.
/** @purity non-pure */
export async function launchReferenceBrowser(language?: 'en' | 'en-GB' | 'ja'): Promise<Browser> {
  // Why: the order of the parts of a date entry follows the browser's own language: the flag on Windows, LANG on Linux.
  const place = language === 'ja' ? 'ja_JP' : language === 'en-GB' ? 'en_GB' : language === 'en' ? 'en_US' : null
  const env = { ...process.env, LANG: `${place ?? ''}.UTF-8`, LANGUAGE: place ?? '', LC_ALL: `${place ?? ''}.UTF-8` } as Record<string, string>
  const spoken = place === null ? {} : { args: [`--lang=${place.replace('_', '-')}`], env }
  try {
    return await chromium.launch({ channel: REFERENCE_CHANNEL, ...spoken })
  } catch (cause) {
    throw new Error(
      `the browser channel ${JSON.stringify(REFERENCE_CHANNEL)} that table T-025 row MC-5 ` +
        'allows as the reference could not be started on this machine',
      { cause },
    )
  }
}

/** @purity semi-pure-mutable */
export async function readDrawnSvg(page: Page): Promise<string | null> {
  return page.evaluate(
    /** @purity semi-pure-mutable */
    (selector: string) => document.querySelector(selector)?.outerHTML ?? null,
    DRAWN_SVG,
  )
}

// Why: two animation frames, so the frame drawn after the last input has been painted -- a wait on the paint,
// not a guess at how long the page needs.
/** @purity non-pure */
export async function nextPaint(page: Page): Promise<void> {
  await page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))))
}

// Spec: S-56, U-50
// Why: the drawing reaches canvasPaddingPx past the Task Group Lanes, where a press answers nothing.
const CANVAS_PADDING_PX = Number(/\d+/.exec(bare(specTable('T-201').rows.find((one) => one.id === 'S-56')?.by['既定値'] ?? ''))?.[0] ?? '')

// Spec: MK-13, T-266, RV-6, FR-051
// Why: MK-13 opens the panel only from a Task's own body, label or actual; a marker, resume icon, dependency
// or status line over the bar answers first in T-266 (RV-6 moved one bar middle onto a resume icon).
/** @purity semi-pure-mutable */
export async function taskBodyPoint(page: Page): Promise<{ uid: string; x: number; y: number } | null> {
  if (!Number.isFinite(CANVAS_PADDING_PX)) throw new Error('table T-201 row S-56 states no number')
  return page.evaluate(
    /** @purity semi-pure-mutable */
    ({ selector, padding }: { selector: string; padding: number }) => {
      const bars = Array.from(document.querySelectorAll('[data-role="Scrollbars"]'))
        .map((one) => one.getBoundingClientRect())
        .filter((box) => box.height > box.width)
      const reach = Math.min(Infinity, ...bars.map((box) => box.left - padding))
      const drawing = document.querySelector(selector)
      const figures = Array.from(drawing?.querySelectorAll('[data-figure]') ?? [])
      const isGround = (name: string): boolean =>
        /^(task-group-|ruler-)/.test(name) || name === 'non-working-days' || name.endsWith('-mask')
      const along = [0.5, 0.4, 0.6, 0.3, 0.7, 0.2, 0.8]
      for (const plan of Array.from(drawing?.querySelectorAll('[data-figure$="-plan"]') ?? [])) {
        const uid = /^task-(\d+)-plan$/.exec(plan.getAttribute('data-figure') ?? '')?.[1]
        const box = plan.getBoundingClientRect()
        // Why: wide and tall enough that a press inside it is not on an end grab.
        if (uid === undefined || box.width < 30 || box.height < 6) continue
        const own = new Set([`task-${uid}-plan`, `task-${uid}-actual`, `task-${uid}-label`])
        const others = figures
          .filter((one) => {
            const name = one.getAttribute('data-figure') ?? ''
            return !own.has(name) && !isGround(name)
          })
          .map((one) => one.getBoundingClientRect())
        const y = box.top + box.height / 2
        for (const share of along) {
          const x = box.left + box.width * share
          const covered = others.some((one) => x >= one.left && x <= one.right && y >= one.top && y <= one.bottom)
          if (covered || x >= reach || document.elementFromPoint(x, y) !== plan) continue
          return { uid, x, y }
        }
      }
      return null
    },
    { selector: DRAWN_SVG, padding: CANVAS_PADDING_PX },
  )
}

// Spec: MK-13, IMPS-2340
// Why: the middle of a bar can hold its progress marker, dummy or name, and a double click on the marker opens nothing,
// so the point farthest from all three and from the two ends is taken.
/** @purity semi-pure-mutable */
export async function barPointOf(page: Page, uids: readonly number[]): Promise<{ uid: number; x: number; y: number } | null> {
  return page.evaluate(
    /** @purity semi-pure-mutable */
    ({ selector, uids }: { selector: string; uids: readonly number[] }) => {
      const drawing = document.querySelector(selector)
      const leastClearPx = 1
      for (const uid of uids) {
        const plan = drawing?.querySelector(`[data-figure="task-${uid}-plan"]`)?.getBoundingClientRect()
        if (plan === undefined || plan.width <= 0) continue
        const y = plan.top + plan.height / 2
        const parts = ['marker', 'dummies', 'label']
          .flatMap((part) => Array.from(drawing?.querySelectorAll(`[data-figure="task-${uid}-${part}"]`) ?? []))
          .map((one) => one.getBoundingClientRect())
          .filter((one) => y >= one.top - leastClearPx && y <= one.bottom + leastClearPx)
        const clearOf = (x: number): number => Math.min(x - plan.left, plan.right - x, ...parts.map((one) => Math.max(one.left - x, x - one.right)))
        const places = Array.from({ length: Math.floor(plan.width * 2) }, (_none, step) => plan.left + step / 2)
          .map((x) => ({ x, clear: clearOf(x) }))
          .filter((one) => one.clear >= leastClearPx)
          .sort((a, b) => b.clear - a.clear)
        const isOnTheBar = (x: number): boolean =>
          [`task-${uid}-plan`, `task-${uid}-actual`].includes(document.elementFromPoint(x, y)?.closest('[data-figure]')?.getAttribute('data-figure') ?? '')
        const found = places.find((one) => isOnTheBar(one.x))
        if (found !== undefined) return { uid, x: found.x, y }
      }
      return null
    },
    { selector: DRAWN_SVG, uids },
  )
}

// Why: the shell may legitimately draw twice while the screen size
// settles, so this waits for two identical readings, not a fixed delay.
/** @purity semi-pure-mutable */
export async function readSettledDrawnSvg(page: Page): Promise<string> {
  const quietMs = 250
  const deadline = Date.now() + 30_000
  await page.waitForSelector(DRAWN_SVG, { state: 'attached' })
  // Trap: a loaded machine can hold an input's frame past quietMs, so each reading follows a paint (DFC-3863).
  await nextPaint(page)
  let previous = await readDrawnSvg(page)
  while (Date.now() < deadline) {
    // Why: quietMs is the span two equal readings must cover -- this loop is the wait on a condition, not a guess.
    await page.waitForTimeout(quietMs)
    await nextPaint(page)
    const current = await readDrawnSvg(page)
    if (current !== null && current === previous) return current
    previous = current
  }
  throw new Error(`the drawing at ${DRAWN_SVG} was still changing after 30s`)
}

// Spec: IN-2, IMPS-1270, IMPS-1628
// Why: while a press holds the pointer, the browser shows the cursor of the element holding the capture, not of the
// element under the pointer (DFC-3854); a reading of the element under the pointer alone missed a drag's arrow.
// Trap: the capture is seen through gotpointercapture, so the first call (or watchPointerCapture) comes before the press.
/** @purity semi-pure-mutable */
export async function shownCursorAt(page: Page, at: { readonly x: number; readonly y: number }): Promise<string> {
  await watchPointerCapture(page)
  return page.evaluate((point: { x: number; y: number }) => {
    const holder = (window as unknown as { grsPointerCaptureHolder?: Element | null }).grsPointerCaptureHolder ?? null
    for (let one: Element | null = holder ?? document.elementFromPoint(point.x, point.y); one !== null; one = one.parentElement) {
      const cursor = getComputedStyle(one).cursor
      if (cursor !== 'auto' && cursor !== '') return cursor
    }
    return 'auto'
  }, { x: at.x, y: at.y })
}

/** @purity non-pure */
export async function watchPointerCapture(page: Page): Promise<void> {
  await page.evaluate(() => {
    const held = window as unknown as { grsPointerCaptureHolder?: Element | null }
    if (held.grsPointerCaptureHolder !== undefined) return
    held.grsPointerCaptureHolder = null
    document.addEventListener('gotpointercapture', (event) => {
      held.grsPointerCaptureHolder = event.target as Element
    }, true)
    document.addEventListener('lostpointercapture', () => {
      held.grsPointerCaptureHolder = null
    }, true)
  })
}
