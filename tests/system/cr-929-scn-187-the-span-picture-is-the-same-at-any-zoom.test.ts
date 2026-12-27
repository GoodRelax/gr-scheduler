// File: cr-929-scn-187-the-span-picture-is-the-same-at-any-zoom.test: CR-929 SCN-187 on the built dist/index.html: a document with a fixed span exports the same picture at every browser zoom, OS scale and host text size (FR-025, IX-12, IX-13, S-655, S-656, DFC-3594).

import { chromium, expect, test, type BrowserContext, type Page } from '@playwright/test'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { settingNumber } from '../fixtures/setting-number'
import { APP_URL, HOST_STUB, enableAgentApi, launch, openThroughIc1, settle } from '../use-case/uc-harness'
import { CLEARING_UP_MS, REFERENCE_CHANNEL } from './live-app'
import { taskGroupsDocument } from './w3-t1-stage'

// Spec: S-655
const S_655 = settingNumber('S-655')

// Spec: SCN-187
// Why: the seven pairs the scenario names -- OS scale 100 % with browser zoom 50 .. 200 %, and OS scale 150 % with 100 %.
const PAIRS: readonly { readonly os: number; readonly zoom: number }[] = [
  ...[0.5, 0.8, 1, 1.25, 1.5, 2].map((zoom) => ({ os: 1, zoom })),
  { os: 1.5, zoom: 1 },
]
const HOST_TEXT_PX: readonly number[] = [16, 24]
const SPAN = { type: 'fixed', firstDay: '2026-03-02', lastDay: '2026-03-29' }
// Why: the monitor's physical pixels; the window fills it, so it is this size divided by the OS scale in CSS px at zoom 100 %.
const MONITOR = { width: 1600, height: 900 }
// Why: a browser zoom is a factor of 1.2 per step in Chromium's stored zoom level.
const ZOOM_STEP = 1.2
// Spec: SCN-187, S-655
// Why: CR-929 case 5 asks the screen's band within 0.5 CSS px of S-655.
const GAP_PX = 0.5

interface Picture {
  readonly svg: string
  readonly pngWidth: number
  readonly pngHeight: number
  readonly devicePixelRatio: number
  readonly screenBand: number
}

// Spec: ZO-12
// Why: the watermark layer carries who opened the document and when, and each drawing names its clip paths afresh; neither is the picture.
/** @purity pure */
function withoutWatermark(svg: string): string {
  const at = svg.indexOf('<g data-zo="ZO-12">')
  let bare = svg
  if (at >= 0) {
    const tags = /<g[\s>]|<\/g>/g
    tags.lastIndex = at
    let depth = 0
    for (let found = tags.exec(svg); found !== null; found = tags.exec(svg)) {
      depth += found[0] === '</g>' ? -1 : 1
      if (depth === 0) {
        bare = svg.slice(0, at) + svg.slice(tags.lastIndex)
        break
      }
    }
  }
  return bare.replace(/(grs-[a-z-]+?)-[0-9a-z]{4,}(?=[")])/g, '$1')
}

/** @purity pure */
function sha256Of(text: string): string {
  return createHash('sha256').update(text).digest('hex')
}

// Spec: S-655
// Why: the Schedule Canvas starts under the band, and the Time Ruler ground is its topmost drawing (U-32).
/** @purity pure */
function bandOf(svg: string): number {
  return Number(/<rect\b[^>]*\sy="([\d.]+)"[^>]*data-figure="ruler-ground"/.exec(svg)?.[1] ?? NaN)
}

// Why: a real browser zoom and a real OS scale, as a person sets them: the zoom is the stored default of a fresh profile
// and the OS scale is the device scale the browser starts with -- an emulated device scale leaves the App Header at 29 px.
/** @purity non-pure */
async function contextAt(pair: { readonly os: number; readonly zoom: number }, profile: string): Promise<BrowserContext> {
  mkdirSync(join(profile, 'Default'))
  writeFileSync(
    join(profile, 'Default', 'Preferences'),
    JSON.stringify({ partition: { default_zoom_level: { x: Math.log(pair.zoom) / Math.log(ZOOM_STEP) } } }),
  )
  return chromium.launchPersistentContext(profile, {
    channel: REFERENCE_CHANNEL,
    headless: true,
    viewport: null,
    locale: 'en-US',
    args: [`--force-device-scale-factor=${String(pair.os)}`, `--window-size=${String(Math.round(MONITOR.width / pair.os))},${String(Math.round(MONITOR.height / pair.os))}`],
  })
}

// Spec: FR-025, IX-12, AM-13, IO-3, IO-4
/** @purity non-pure */
async function pictureAt(page: Page, hostTextPx: number): Promise<Picture> {
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Page.setFontSizes', { fontSizes: { standard: hostTextPx } })
  await settle(page)
  return page.evaluate(async () => {
    const api = (window as unknown as { grSchedulerAgentApi: { exportSvg(): Promise<any>; exportPng(): Promise<any> } }).grSchedulerAgentApi
    const svg = await api.exportSvg()
    const png = await api.exportPng()
    if (!svg.isAccepted || !png.isAccepted) throw new Error('an export was refused')
    const bytes = png.exportedContent as Uint8Array
    // Why: a PNG states its width and height as two big-endian words at bytes 16 and 20 of its IHDR chunk.
    const word = (at: number): number => ((bytes[at] ?? 0) << 24) + ((bytes[at + 1] ?? 0) << 16) + ((bytes[at + 2] ?? 0) << 8) + (bytes[at + 3] ?? 0)
    return {
      svg: String(svg.exportedContent),
      pngWidth: word(16),
      pngHeight: word(20),
      devicePixelRatio,
      screenBand: document.querySelector('[data-role="App Header"]')?.getBoundingClientRect().height ?? Number.NaN,
    }
  })
}

// Spec: SCN-187, FR-025, IX-12, IX-13, S-655, S-656, JDG-1471
test('SCN-187: a document with a fixed span exports the same SVG and PNG size at seven zoom and OS scale pairs and two host text sizes @UC-017.OK', async () => {
  test.setTimeout(PAIRS.length * HOST_TEXT_PX.length * 60_000)
  const text = taskGroupsDocument({ rows: 12, settings: { fitDayRange: SPAN } })
  const pictures: { readonly what: string; readonly picture: Picture }[] = []
  for (const pair of PAIRS) {
    const profile = mkdtempSync(join(tmpdir(), 'grs-scn-187-'))
    const context = await contextAt(pair, profile)
    try {
      await context.addInitScript(HOST_STUB)
      const page = context.pages()[0] ?? (await context.newPage())
      await page.goto(APP_URL)
      await page.waitForSelector('[data-role="Schedule Canvas"]')
      await settle(page)
      await openThroughIc1(page, 'scn-187-span.json', text)
      await enableAgentApi(page)
      for (const hostTextPx of HOST_TEXT_PX) {
        pictures.push({ what: `OS ${String(pair.os * 100)} %, zoom ${String(pair.zoom * 100)} %, host text ${String(hostTextPx)} px`, picture: await pictureAt(page, hostTextPx) })
      }
    } finally {
      await context.close()
      rmSync(profile, { recursive: true, force: true })
    }
  }
  const first = pictures[0]
  if (first === undefined) throw new Error('no picture was exported')
  const bands = new Set(pictures.map((one) => Math.round(one.picture.screenBand * 100) / 100))
  expect(bands.size, `premise: the screen measured more than one App Header height ${JSON.stringify([...bands])}`).toBeGreaterThan(1)
  for (const { what, picture } of pictures) {
    expect(sha256Of(withoutWatermark(picture.svg)), `${what}: the SVG without its watermark layer`).toBe(sha256Of(withoutWatermark(first.picture.svg)))
    expect([picture.pngWidth, picture.pngHeight], `${what}: the PNG width and height`).toEqual([first.picture.pngWidth, first.picture.pngHeight])
    expect(bandOf(picture.svg), `${what}: the band of the picture is S-655`).toBe(S_655)
  }
})

// Spec: S-655, IMPS-1759
// Why: CR-929 case 5 -- S-655 is what the screen measures at host text 16 px and device pixel ratio 1; this notifications the day the two part.
test('S-655: at host text 16 px and device pixel ratio 1 the screen App Header band stays within 0.5 CSS px of S-655 @UC-017.OK', async ({ page }) => {
  test.setTimeout(CLEARING_UP_MS)
  await page.setViewportSize(MONITOR)
  await launch(page)
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Page.setFontSizes', { fontSizes: { standard: 16 } })
  await settle(page)
  const reading = await page.evaluate(() => ({
    devicePixelRatio,
    band: document.querySelector('[data-role="App Header"]')?.getBoundingClientRect().height ?? Number.NaN,
  }))
  expect(reading.devicePixelRatio, 'premise: device pixel ratio 1').toBe(1)
  expect(Math.abs(reading.band - S_655), `the screen band ${String(reading.band)} px against S-655`).toBeLessThan(GAP_PX)
})
