// File: cr-901-scn-130-132-the-app-header-meets-the-panels.test: CR-901 SCN-130 .. SCN-132 on the built dist/index.html: whatever the host's text size, zoom or window size, the Task Group Panel and the Schedule Canvas start where the App Header ends (FR-051, IMPS-1758, IMPS-1759, IMPS-2055).
import { expect, test, type CDPSession, type Page } from '@playwright/test'
import { bare, specTable } from '../contract/spec-table'
import { launch, nextPaint, settle } from '../use-case/uc-harness'

// Spec: SCN-132
const FIRST_WINDOW = { width: 1280, height: 627 }
test.use({ viewport: FIRST_WINDOW, locale: 'en-US' })

// Spec: SCN-130, SCN-131, SCN-132
// Why: the scenarios ask the gap under 0.5 CSS px.
const GAP_PX = 0.5

// Spec: U-31, U-22, U-67
const roleOf = (id: string): string => `[data-role="${bare(specTable('T-103').rows.find((one) => one.id === id)?.cells[0] ?? '')}"]`
const APP_HEADER = roleOf('U-31')
const TASK_GROUP_PANEL = roleOf('U-22')
const FILTER_BAND = roleOf('U-67')

interface Edges {
  readonly headerBottom: number
  readonly panelTop: number
  readonly canvasTop: number
}

// Spec: U-32
// Why: the Schedule Canvas is no element box (U-32); where it starts is where its topmost drawing, the Time Ruler ground, starts.
const edgesOf = (page: Page): Promise<Edges> =>
  page.evaluate(
    (asked: { header: string; panel: string }) => {
      const top = (selector: string): number => document.querySelector(selector)?.getBoundingClientRect().top ?? Number.NaN
      return {
        headerBottom: document.querySelector(asked.header)?.getBoundingClientRect().bottom ?? Number.NaN,
        panelTop: top(asked.panel),
        canvasTop: top('[data-figure="ruler-ground"]'),
      }
    },
    { header: APP_HEADER, panel: TASK_GROUP_PANEL },
  )

// Why: the panels follow the App Header at the next frame it draws; the reading is taken once the drawing holds still.
async function expectMet(page: Page, what: string): Promise<Edges> {
  await nextPaint(page)
  await settle(page)
  const edges = await edgesOf(page)
  expect(Math.abs(edges.panelTop - edges.headerBottom), `${what}: the Task Group Panel starts at the App Header bottom ${JSON.stringify(edges)}`).toBeLessThan(GAP_PX)
  expect(Math.abs(edges.canvasTop - edges.headerBottom), `${what}: the Schedule Canvas starts at the App Header bottom ${JSON.stringify(edges)}`).toBeLessThan(GAP_PX)
  return edges
}

// Spec: IMPS-1777, IMPS-2087, SCN-131, SCN-132
// Why: the App Header is one row whose height comes from its words (IMPS-1777); Header Commands that do not fit scroll
// sideways inside the row instead of wrapping (IMPS-2087). A browser zoom scales every CSS length alike.
// Why: so neither the zoom nor the window size moves the App Header bottom in CSS px (measured 29 px at 200 .. 2560 px
// wide and at 25 .. 500 %), and a panel that kept the first bottom would stay green.
// Why: only the host text size moves it, so at each zoom and each window size the host text size also goes to
// LARGER_TEXT_PX and back, and the panels must follow the App Header there too.
const LARGER_TEXT_PX = 24
const DEFAULT_TEXT_PX = 16
const tenths = (value: number): number => Math.round(value * 10) / 10

// Why: returns the App Header bottom at the default text size, after checking that the larger text moved it and the panels followed.
async function expectMetAlsoWhenTheHeaderMoves(page: Page, cdp: CDPSession, what: string): Promise<number> {
  const before = await expectMet(page, what)
  await cdp.send('Page.setFontSizes', { fontSizes: { standard: LARGER_TEXT_PX } })
  const moved = await expectMet(page, `${what}, host text ${String(LARGER_TEXT_PX)} px`)
  expect(tenths(moved.headerBottom), `premise: at ${what} the host text size moved the App Header bottom`).not.toBe(tenths(before.headerBottom))
  await cdp.send('Page.setFontSizes', { fontSizes: { standard: DEFAULT_TEXT_PX } })
  await expectMet(page, `${what}, host text back to ${String(DEFAULT_TEXT_PX)} px`)
  return tenths(before.headerBottom)
}

async function opened(page: Page): Promise<CDPSession> {
  const cdp = await page.context().newCDPSession(page)
  await launch(page)
  await expect(page.locator(FILTER_BAND), 'premise: the Filtered by Checks Bar (U-67) is not shown').toHaveCount(0)
  return cdp
}

// Spec: SCN-130, FR-051
test('SCN-130: the host text size changed to 24, 9, 12, 20 and 16 px while the document is open keeps the panels on the App Header bottom @UC-007.OK', async ({ page }) => {
  const cdp = await opened(page)
  await cdp.send('Page.setFontSizes', { fontSizes: { standard: 16 } })
  await expectMet(page, '16 px at the start')
  const heights = new Set<number>()
  for (const standard of [24, 9, 12, 20, 16]) {
    await cdp.send('Page.setFontSizes', { fontSizes: { standard } })
    const edges = await expectMet(page, `${String(standard)} px`)
    heights.add(Math.round(edges.headerBottom * 10) / 10)
  }
  expect(heights.size, 'premise: the host text size moved the App Header bottom at least once').toBeGreaterThan(1)
})

// Spec: SCN-131, FR-051
// Why: a browser zoom makes the CSS page smaller or larger and the device pixels per CSS pixel follow it; the device metrics
// override sets both at once, as the zoom does, on the page that stays open.
test('SCN-131: the browser zoom changed to 125, 200, 500, 50, 25 and 100 percent keeps the panels on the App Header bottom @UC-007.OK', async ({ page }) => {
  const cdp = await opened(page)
  await cdp.send('Page.setFontSizes', { fontSizes: { standard: DEFAULT_TEXT_PX } })
  await expectMet(page, '100 % at the start')
  const bottoms = new Set<number>()
  for (const percent of [125, 200, 500, 50, 25, 100]) {
    const scale = percent / 100
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: Math.round(FIRST_WINDOW.width / scale),
      height: Math.round(FIRST_WINDOW.height / scale),
      deviceScaleFactor: scale,
      mobile: false,
    })
    bottoms.add(await expectMetAlsoWhenTheHeaderMoves(page, cdp, `${String(percent)} %`))
  }
  expect([...bottoms], 'IMPS-1777: the zoom alone leaves the App Header bottom where it is in CSS px').toHaveLength(1)
})

// Spec: SCN-132, FR-051
test('SCN-132: the window resized to 843x520, 800x1150, 360x640, 2560x1300 and 1280x627 keeps the panels on the App Header bottom @UC-007.OK', async ({ page }) => {
  const cdp = await opened(page)
  await cdp.send('Page.setFontSizes', { fontSizes: { standard: DEFAULT_TEXT_PX } })
  await expectMet(page, '1280x627 at the start')
  const bottoms = new Set<number>()
  for (const [width, height] of [
    [843, 520],
    [800, 1150],
    [360, 640],
    [2560, 1300],
    [1280, 627],
  ] as const) {
    await page.setViewportSize({ width, height })
    bottoms.add(await expectMetAlsoWhenTheHeaderMoves(page, cdp, `${String(width)}x${String(height)}`))
  }
  expect([...bottoms], 'IMPS-2087: the window size alone leaves the App Header bottom where it is, the commands scroll instead of wrapping').toHaveLength(1)
})
