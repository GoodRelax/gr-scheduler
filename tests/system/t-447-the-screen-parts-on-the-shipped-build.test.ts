// FR-051 table T-447 on the shipped build: where the vertical Scrollbars and the Panel Divider stand, and the App Header size under the display scale.

import { expect, test, type Browser, type Page } from '@playwright/test'
import { specTable } from '../contract/spec-table'
import { CLEARING_UP_MS, launchReferenceBrowser } from './live-app'
import { openStage, pressEntrance, settle } from './cr-570-tree-state-stage'
import { rowOf } from './sws-case'
import { applyCommandsOf } from './w3-t1-stage'

const VERTICAL_BAR = '[data-role="Scrollbars"][data-axis="vertical"]'
const PROPERTIES = '[data-role="Properties Panel"]'
const DIVIDER = '[data-role="Panel Divider"]'
const OPEN_SETTINGS = rowOf(specTable('T-109'), 'IC-17').id
const EDGE_PX = 0.5
const TASK_GROUP_PANEL = '[data-role="Task Group Panel"]'

interface Edge {
  readonly left: number
  readonly right: number
  readonly top: number
  readonly bottom: number
}

let browser: Browser | null = null

test.beforeAll(async () => {
  browser = await launchReferenceBrowser()
})

test.afterAll(async () => {
  test.setTimeout(CLEARING_UP_MS)
  await browser?.close()
})

const need = (): Browser => {
  if (browser === null) throw new Error('no browser')
  return browser
}

/** @purity semi-pure-mutable */
async function edgesOf(page: Page, selector: string): Promise<readonly Edge[]> {
  return page.evaluate((asked: string) => Array.from(document.querySelectorAll(asked)).map((one) => {
    const r = one.getBoundingClientRect()
    return { left: r.left, right: r.right, top: r.top, bottom: r.bottom }
  }).filter((r) => r.right > r.left && r.bottom > r.top), selector)
}

/** @purity semi-pure-mutable */
async function lanesOf(page: Page): Promise<{ readonly left: number; readonly right: number }> {
  const bands = await edgesOf(page, '[data-role="Schedule Canvas"] svg rect[data-figure$="-band"]')
  expect(bands.length, 'premise: the task group bands of the Task Group Lanes are drawn').toBeGreaterThan(0)
  return { left: Math.min(...bands.map((b) => b.left)), right: Math.max(...bands.map((b) => b.right)) }
}

/** @purity semi-pure-mutable */
async function oneEdge(page: Page, selector: string): Promise<Edge> {
  const found = await edgesOf(page, selector)
  expect(found.length, `premise: ${selector} is on the screen`).toBe(1)
  return found[0] as Edge
}

test.describe('T-447 the vertical Scrollbars and the Panel Divider', () => {
  test.setTimeout(180_000)

  // Spec: IMPS-1768, IMPS-1769
  test('with the Properties Panel hidden, the vertical bar touches the right edge of the screen', async () => {
    const stage = await openStage(need())
    try {
      expect(await edgesOf(stage.page, PROPERTIES), 'premise: no Properties Panel on the screen').toEqual([])
      const bar = await oneEdge(stage.page, VERTICAL_BAR)
      const width = await stage.page.evaluate(() => document.documentElement.clientWidth)
      expect(Math.abs(bar.right - width), `bar ${JSON.stringify(bar)} against width ${String(width)}`).toBeLessThanOrEqual(EDGE_PX)
    } finally {
      await stage.close()
    }
  })

  // Spec: IMPS-1767, IMPS-1769
  test('with the Properties Panel shown, the vertical bar touches its left edge', async () => {
    // Temporary: DFC-3881 -- measured 2026-12-03, the bar ends at 1560 px and the panel starts at 1561 px.
    // Until: the vertical Scrollbars touch the Properties Panel (IMPS-1767).
    test.fail(true, 'DFC-3881: a 1 px gap between the vertical Scrollbars and the Properties Panel')
    const stage = await openStage(need())
    try {
      expect(await pressEntrance(stage.page, OPEN_SETTINGS), 'premise: IC-17 is on the screen').toBe(true)
      const panel = await oneEdge(stage.page, PROPERTIES)
      const bar = await oneEdge(stage.page, VERTICAL_BAR)
      expect(Math.abs(bar.right - panel.left), `bar ${JSON.stringify(bar)} against panel ${JSON.stringify(panel)}`).toBeLessThanOrEqual(EDGE_PX)
    } finally {
      await stage.close()
    }
  })

  // Spec: IMPS-1766
  test('the Panel Divider grip lies over the boundary and takes no room: the lanes start where the Task Group Panel ends', async () => {
    const stage = await openStage(need())
    try {
      for (const open of [false, true]) {
        if (open) expect(await pressEntrance(stage.page, OPEN_SETTINGS), 'premise: IC-17 is on the screen').toBe(true)
        const lanes = await lanesOf(stage.page)
        const panel = await oneEdge(stage.page, TASK_GROUP_PANEL)
        expect(Math.abs(lanes.left - panel.right), `lanes ${JSON.stringify(lanes)} against panel ${JSON.stringify(panel)}`).toBeLessThanOrEqual(EDGE_PX)
        const dividers = await edgesOf(stage.page, DIVIDER)
        expect(dividers.length, 'premise: a Panel Divider is drawn').toBeGreaterThan(0)
        expect(dividers.some((d) => d.left <= panel.right + EDGE_PX && d.right >= panel.right - EDGE_PX), 'premise: a grip lies over the boundary').toBe(true)
        if (open) {
          const bar = await oneEdge(stage.page, VERTICAL_BAR)
          const props = await oneEdge(stage.page, PROPERTIES)
          expect(lanes.right, 'the lanes reach the vertical bar').toBeGreaterThanOrEqual(bar.left - EDGE_PX)
          expect(bar.right).toBeLessThanOrEqual(props.left + EDGE_PX)
        }
      }
    } finally {
      await stage.close()
    }
  })
})

interface HeaderSizes {
  readonly brandingFont: number
  readonly titleFont: number
  readonly header: number
  readonly icons: readonly number[]
}

/** @purity semi-pure-mutable */
async function headerSizes(page: Page): Promise<HeaderSizes> {
  return page.evaluate(() => {
    const header = document.querySelector('[data-role="App Header"]') as HTMLElement
    const font = (role: string): number => {
      const one = document.querySelector(`[data-role="${role}"]`)
      return one === null ? Number.NaN : Number.parseFloat(getComputedStyle(one).fontSize)
    }
    return {
      brandingFont: font('Branding'),
      titleFont: font('Project Title'),
      header: header.getBoundingClientRect().height,
      icons: Array.from(header.querySelectorAll('[data-icon]')).map((one) => Math.round(one.getBoundingClientRect().width * 100) / 100),
    }
  })
}

test.describe('T-447 the App Header under the display scale', () => {
  test.setTimeout(180_000)

  // Spec: IMPS-1775
  test('the App Header keeps the size of its contents when the display scale S-234 changes', async () => {
    const stage = await openStage(need())
    try {
      const before = await headerSizes(stage.page)
      const lanesBefore = await lanesOf(stage.page)
      const answer = await applyCommandsOf(stage.page, [{ type: 'editDocumentSettings', set: { displayScaleRatio: 1.5 } }])
      expect(answer?.isAccepted, `premise: the display scale is written: ${JSON.stringify(answer)}`).toBe(true)
      await settle(stage.page)
      const lanesAfter = await lanesOf(stage.page)
      expect(lanesAfter.left, 'premise: the canvas did take the new scale').not.toBeCloseTo(lanesBefore.left, 0)
      const after = await headerSizes(stage.page)
      expect(before.icons.length, 'premise: the header holds entrances').toBeGreaterThan(0)
      expect(Number.isFinite(before.brandingFont) && Number.isFinite(before.titleFont), 'premise: Branding and Project Title').toBe(true)
      expect(after).toEqual(before)
    } finally {
      await stage.close()
    }
  })
})
