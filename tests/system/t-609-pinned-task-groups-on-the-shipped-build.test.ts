// File: t-609-pinned-task-groups-on-the-shipped-build.test: FR-098 table T-609 on the shipped build: the order, height, room and ground of pinned task groups, read from the spec alone.

import { expect, test, type Browser, type Page } from '@playwright/test'
import { CLEARING_UP_MS, launchReferenceBrowser } from './live-app'
import { rowIdOf } from './w3-t1-stage'
import { specTable } from '../contract/spec-table'
import { apply, bandOf, documentOf, figureBox, hueAngleOf, openWith, rgbOf, themeRowAt } from './t-383-stage'

const PINNED = [3, 1]
const VERTICAL_BAR = '[data-role="Scrollbars"][data-axis="vertical"]'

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

// Why: the window opens at task group 10, so the task groups pinned (3, then 1) are out of the window until pinned.
/** @purity pure */
function scrolledDocument(): string {
  return documentOf(40, (doc) => {
    doc.documentSettings.scrollPosition.topEdgeTaskGroupId = rowIdOf(10)
  })
}

/** @purity non-pure */
async function pin(page: Page): Promise<void> {
  await apply(page, PINNED.map((index) => ({ type: 'pinTaskGroup', taskGroupId: rowIdOf(index) })))
}

/** @purity semi-pure-mutable */
async function headingBox(page: Page, index: number): Promise<{ top: number; height: number } | null> {
  return page.evaluate((id: string) => {
    const box = document.querySelector(`[data-depth][data-group-id="${id}"]`)?.getBoundingClientRect()
    return box === undefined ? null : { top: box.top, height: box.height }
  }, rowIdOf(index))
}

/** @purity semi-pure-mutable */
async function lanesTop(page: Page): Promise<number> {
  return page.evaluate(() =>
    Math.min(...Array.from(document.querySelectorAll('[data-role="Schedule Canvas"] svg rect[data-figure$="-band"]')).map((one) => one.getBoundingClientRect().top)),
  )
}

test.describe('T-609 pinned task groups', () => {
  test.setTimeout(180_000)

  // Spec: IMPS-781, IMPS-784
  test('IMPS-781 IMPS-784 pinned task groups stack in pin order, each heading level with its band', async () => {
    const stage = await openWith(need(), scrolledDocument())
    try {
      expect(await figureBox(stage.page, bandOf(1)), 'premise: task group 1 is out of the window').toBeNull()
      await pin(stage.page)
      const bands = []
      for (const index of PINNED) {
        const band = await figureBox(stage.page, bandOf(index))
        const heading = await headingBox(stage.page, index)
        expect(band, `task group ${String(index)} band is drawn`).not.toBeNull()
        expect(heading, `task group ${String(index)} heading is drawn`).not.toBeNull()
        expect(Math.abs((heading?.top ?? NaN) - (band?.y ?? NaN)), `task group ${String(index)}: heading and band at one height`).toBeLessThanOrEqual(1)
        bands.push(band?.y ?? NaN)
      }
      expect(bands[0] ?? NaN, 'pinned first (3) stands above pinned second (1), against the tree order').toBeLessThan(bands[1] ?? NaN)
    } finally {
      await stage.close()
    }
  })

  // Spec: IMPS-788
  test('IMPS-788 the pinned band takes its room inside the Task Group Lanes, not from them as the Scrollbars do', async () => {
    const stage = await openWith(need(), scrolledDocument())
    try {
      const top = await lanesTop(stage.page)
      const bar = await stage.page.evaluate((selector: string) => {
        const box = document.querySelector(selector)?.getBoundingClientRect()
        return box === undefined ? null : { top: box.top, height: box.height }
      }, VERTICAL_BAR)
      await pin(stage.page)
      const first = await figureBox(stage.page, bandOf(PINNED[0] ?? 0))
      expect(Math.abs((first?.y ?? NaN) - top), 'the band starts at the top of the lanes as they were').toBeLessThanOrEqual(1)
      expect(await lanesTop(stage.page), 'the lanes keep their top').toBeCloseTo(top, 0)
      const after = await stage.page.evaluate((selector: string) => {
        const box = document.querySelector(selector)?.getBoundingClientRect()
        return box === undefined ? null : { top: box.top, height: box.height }
      }, VERTICAL_BAR)
      expect(after, 'the vertical Scrollbars keep their place and length').toEqual(bar)
    } finally {
      await stage.close()
    }
  })

  // Spec: IMPS-791
  test('IMPS-791 a pinned task group lays a ground of S-151 at the S-214 depth', async () => {
    const stage = await openWith(need(), scrolledDocument())
    try {
      await pin(stage.page)
      const accent = rgbOf(themeRowAt('S-151', 'light', hueAngleOf('blue')))
      const depth = Number(/\d+/.exec(specTable('T-206').rows.find((row) => row.id === 'S-214')?.cells[1] ?? '')?.[0]) / 100
      const grounds = await stage.page.evaluate((id: string) => {
        const row = document.querySelector(`[data-depth][data-group-id="${id}"]`)
        return [row, ...Array.from(row?.querySelectorAll('*') ?? [])].map((one) => (one === null ? '' : getComputedStyle(one).backgroundColor))
      }, rowIdOf(PINNED[0] ?? 0))
      // Why: the host reports a translucent ground as rgba() or as color(srgb r g b / a) in 0..1.
      const tinted = grounds.flatMap((one) => {
        const rgba = /rgba\((\d+), (\d+), (\d+), ([\d.]+)\)/.exec(one)
        if (rgba !== null) return [{ rgb: [Number(rgba[1]), Number(rgba[2]), Number(rgba[3])], alpha: Number(rgba[4]) }]
        const srgb = /color\(srgb ([\d.]+) ([\d.]+) ([\d.]+) \/ ([\d.]+)\)/.exec(one)
        if (srgb === null) return []
        return [{ rgb: [1, 2, 3].map((at) => Math.round(Number(srgb[at]) * 255)), alpha: Number(srgb[4]) }]
      })
      const match = tinted.find((one) => one.rgb.every((v, i) => Math.abs(v - (accent[i] ?? -99)) <= 2))
      expect(match, `a ground of S-151 among ${JSON.stringify(grounds.filter((one) => one !== 'rgba(0, 0, 0, 0)'))}`).toBeDefined()
      expect(match?.alpha ?? NaN, 'at the S-214 depth').toBeCloseTo(depth, 2)
    } finally {
      await stage.close()
    }
  })
})
