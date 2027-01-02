// File: t-627-highlight-and-comment-boxes-on-the-shipped-build.test: FR-019 / FR-320 .. FR-323 tables T-625, T-627 and T-628 on the shipped build: the highlight box outline, its theme entrance, its placing drag, and the comment leader.

import { expect, test, type Browser, type Page } from '@playwright/test'
import { bare, specTable } from '../contract/spec-table'
import { CLEARING_UP_MS, launchReferenceBrowser } from './live-app'
import { pressEntrance, settle } from './cr-570-tree-state-stage'
import { readDocumentOf, rowIdOf } from './w3-t1-stage'
import { PROPERTIES, apply, documentOf, openWith, rgbOf, themeRowAt } from './t-383-stage'

const BOX = 'aaaaaaaa-0000-4000-8000-000000000001'
const COMMENT = 'aaaaaaaa-0000-4000-8000-000000000002'
const ARM_HIGHLIGHT_BOX = specTable('T-109').rows.find((row) => row.cells.join(' ').includes('AR-6'))?.id ?? ''
const DAY_PX = 30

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

// Why: the boxes stand after the March tasks, so a press on them hits nothing else.
/** @purity pure */
function boxedDocument(boxStyle: unknown, boxes = true): string {
  return documentOf(
    6,
    (doc) => {
      if (!boxes) return
      doc.scheduleData.highlightBoxes = [{ id: BOX, style: boxStyle, firstDay: '2026-03-30', lastDay: '2026-04-03', firstTaskGroupId: rowIdOf(1), lastTaskGroupId: rowIdOf(3) }]
      doc.scheduleData.commentBoxes = [
        {
          id: COMMENT,
          text: 'Review point',
          style: { fill: { color: { type: 'theme' } }, stroke: { color: { type: 'theme' }, widthPx: 1 }, font: { color: { type: 'theme' }, sizePx: 12 } },
          leaderTarget: { type: 'freePoint', dateTime: '2026-04-01T08:00:00', taskGroupId: rowIdOf(4), taskGroupTopOffsetPercent: 50 },
          bodyOffsetPx: { dx: 40, dy: -40 },
        },
      ]
    },
    { dayWidthPx: DAY_PX },
  )
}

/** @purity semi-pure-mutable */
async function drawnOf(page: Page, prefix: string): Promise<{ figure: string; tag: string; stroke: string; points: string }[]> {
  return page.evaluate(
    (start: string) =>
      Array.from(document.querySelectorAll(`[data-role="Schedule Canvas"] svg [data-figure^="${start}"]`)).map((one) => ({
        figure: one.getAttribute('data-figure') ?? '',
        tag: one.tagName.toLowerCase(),
        stroke: one.getAttribute('stroke') ?? 'none',
        points: one.getAttribute('points') ?? one.getAttribute('d') ?? '',
      })),
    prefix,
  )
}

// Why: a highlight box is grabbed by its frame (HB-12), so it is pressed on its left edge; a comment box on its body.
/** @purity non-pure */
async function doubleClickFigure(page: Page, figure: string): Promise<void> {
  const at = await page.evaluate((name: string) => {
    const box = document.querySelector(`[data-role="Schedule Canvas"] svg [data-figure="${name}"]`)?.getBoundingClientRect()
    return box === undefined ? null : { x: name.startsWith('box-') ? box.x + 1 : box.x + box.width / 2, y: box.y + box.height / 2 }
  }, figure)
  expect(at, `premise: ${figure} is drawn`).not.toBeNull()
  if (at === null) return
  await page.mouse.dblclick(at.x, at.y)
  await page.waitForSelector(`${PROPERTIES}[data-showing="selection"]`, { timeout: 15_000 })
  await settle(page)
}

/** @purity pure */
function rangeOf(id: string): { min: number; max: number } {
  const cells = specTable('T-217').rows.find((row) => row.id === id)?.cells ?? []
  return { min: Number(bare(cells[3] ?? '')), max: Number(bare(cells[4] ?? '')) }
}

test.describe('T-625 T-627 T-628 the highlight box and the comment leader', () => {
  test.setTimeout(180_000)

  // Spec: IMPS-844
  test('IMPS-844 an outline with no color chosen is drawn in S-312, and the entries keep the T-217 ranges', async () => {
    const stage = await openWith(need(), boxedDocument({ fill: { color: { type: 'theme' }, opacityPercent: 30 }, stroke: { color: { type: 'theme' }, widthPx: 2 } }))
    try {
      for (const hue of ['blue', 'red']) {
        await apply(stage.page, [{ type: 'editDocumentSettings', set: { themeHue: hue } }])
        const strokes = (await drawnOf(stage.page, `box-${BOX}`)).filter((one) => one.stroke !== 'none')
        expect(strokes.length, 'premise: the outline is drawn').toBeGreaterThan(0)
        for (const one of strokes) expect(rgbOf(one.stroke), `${hue}: the outline is S-312`).toEqual(rgbOf(themeRowAt('S-312', 'light', 0)))
      }
      await doubleClickFigure(stage.page, `box-${BOX}-fill`)
      for (const [row, setting] of [['PR-23', 'S-369'], ['PR-24', 'S-371']] as const) {
        const entry = await stage.page.evaluate(
          ({ panel, id }: { panel: string; id: string }) => {
            const one = document.querySelector(`${panel} input[data-field-row="${id}"]`) as HTMLInputElement | null
            return one === null ? null : { min: Number(one.min), max: Number(one.max) }
          },
          { panel: PROPERTIES, id: row },
        )
        expect(entry, `${row} is in the panel`).toEqual(rangeOf(setting))
      }
    } finally {
      await stage.close()
    }
  })

  // Spec: IMPS-849
  test('IMPS-849 the theme entrance writes the fill and the outline back to null', async () => {
    const stage = await openWith(need(), boxedDocument({ fill: { color: { type: 'palette', name: 'red' }, opacityPercent: 30 }, stroke: { color: { type: 'palette', name: 'blue' }, widthPx: 2 } }))
    try {
      await doubleClickFigure(stage.page, `box-${BOX}-fill`)
      const fields = await stage.page.$$eval(`${PROPERTIES} [data-color-palette]`, (all) => all.map((one) => one.getAttribute('data-color-palette') ?? ''))
      expect(fields.length, 'premise: the fill and outline fields are shown').toBe(2)
      for (const field of fields) {
        await stage.page.click(`${PROPERTIES} [data-color-palette="${field}"] button[data-color-theme-entry]`)
        await settle(stage.page)
      }
      const style = (await readDocumentOf(stage.page)).scheduleData.highlightBoxes.find((one: { id: string }) => one.id === BOX).style
      expect(style.fill.color, 'the fill follows the theme').toEqual({ type: 'theme' })
      expect(style.stroke.color, 'the outline follows the theme').toEqual({ type: 'theme' })
    } finally {
      await stage.close()
    }
  })

  // Spec: IMPS-851
  test('IMPS-851 the leader is one straight line, chosen from no kinds, with no balloon tail', async () => {
    const stage = await openWith(need(), boxedDocument({ fill: { color: { type: 'theme' }, opacityPercent: 30 } }))
    try {
      const drawn = await drawnOf(stage.page, `comment-${COMMENT}`)
      const leaders = drawn.filter((one) => one.figure.endsWith('-leader'))
      expect(leaders.length, 'one leader').toBe(1)
      const leader = leaders[0]
      const corners = leader?.tag === 'line' ? 2 : (leader?.points.trim().split(/[\s,]+|[ML]/).filter((one) => one !== '').length ?? 0) / 2
      expect(corners, `the leader ${JSON.stringify(leader)} has two ends and no bend`).toBe(2)
      expect(drawn.filter((one) => one.figure === `comment-${COMMENT}`).map((one) => one.tag), 'the body is a plain box').toEqual(['rect'])
      await doubleClickFigure(stage.page, `comment-${COMMENT}`)
      const rows = await stage.page.$$eval(`${PROPERTIES} [data-field-row]`, (all) => [...new Set(all.map((one) => one.getAttribute('data-field-row') ?? ''))])
      const columns = rows.map((id) => specTable('T-016').rows.find((row) => row.id === id)?.cells[0] ?? '')
      expect(columns.filter((one) => /leader/i.test(one)), 'no field chooses a kind of leader').toEqual([])
    } finally {
      await stage.close()
    }
  })

  // Spec: IMPS-839
  test('IMPS-839 a press that moves less than S-208 places what a click places; one that moves past it drags', async () => {
    const limit = Number(/\d+/.exec(specTable('T-206').rows.find((row) => row.id === 'S-208')?.cells[1] ?? '')?.[0])
    expect(limit, 'premise: S-208 is a number').toBeGreaterThan(1)
    const placed: string[] = []
    for (const move of [0, limit - 1, limit + 3]) {
      const stage = await openWith(need(), boxedDocument(null, false))
      try {
        const start = await stage.page.evaluate(
          ({ id, day, days }: { id: string; day: number; days: number }) => {
            const band = document.querySelector(`[data-role="Schedule Canvas"] svg [data-figure="task-group-${id}-band"]`)?.getBoundingClientRect()
            return band === undefined ? null : { x: band.left + days * day - 3, y: band.top + band.height / 2 }
          },
          { id: rowIdOf(2), day: DAY_PX, days: 30 },
        )
        expect(start, 'premise: the lane is drawn').not.toBeNull()
        if (start === null) continue
        expect(await pressEntrance(stage.page, ARM_HIGHLIGHT_BOX), `${ARM_HIGHLIGHT_BOX} arms the highlight box`).toBe(true)
        await stage.page.mouse.move(start.x, start.y)
        await stage.page.mouse.down()
        if (move > 0) await stage.page.mouse.move(start.x + move, start.y, { steps: 4 })
        await stage.page.mouse.up()
        await settle(stage.page)
        const boxes = (await readDocumentOf(stage.page)).scheduleData.highlightBoxes ?? []
        placed.push(boxes.map((one: { firstDay: string; lastDay: string }) => `${one.firstDay}..${one.lastDay}`).join(' '))
      } finally {
        await stage.close()
      }
    }
    expect(placed[1], `a move under S-208 is a click: ${JSON.stringify(placed)}`).toBe(placed[0])
    expect(placed[2], `a move past S-208 is a drag that places a box: ${JSON.stringify(placed)}`).not.toBe(placed[0])
    expect(placed[2]?.split(' ').length, 'one box is dragged').toBe(1)
  })
})
