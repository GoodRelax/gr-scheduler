// FR-007 tables T-383, T-017a and T-017b on the shipped build: the chosen colors as drawn, read from the spec alone.

import { expect, test, type Browser, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { bare, specTable } from '../contract/spec-table'
import { CLEARING_UP_MS, launchReferenceBrowser, taskBodyPoint } from './live-app'
import { settle } from './cr-570-tree-state-stage'
import { applyCommandsOf } from './w3-t1-stage'
import {
  PROPERTIES,
  apply,
  contrastOf,
  documentOf,
  figureAttribute,
  hueAngleOf,
  openWith,
  rgbOf,
  rgbToHsl,
  toggleLightDark,
  type Rgb,
} from './t-383-stage'

const ROWS = 10
const PALETTE = specTable('T-294').rows.map((row) => ({ id: row.id, name: bare(row.cells[1] ?? ''), cells: row.cells.map((one) => one) }))
const SIDE = { light: { fill: 2, stroke: 3, actual: 4 }, dark: { fill: 6, stroke: 7, actual: 8 } } as const
// Why: T-305 writes each name as a quoted string literal, and the command takes the name without the quotes.
const HUES = specTable('T-305').rows.map((row) => bare(row.cells[0] ?? '').replace(/'/g, ''))
const COMMANDS = JSON.parse(readFileSync(join(process.cwd(), 'docs', 'spec', '_source', 'grs-commands.schema.json'), 'utf8'))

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

/** @purity pure */
function paletteCell(name: string, side: 'light' | 'dark', part: 'fill' | 'stroke' | 'actual'): string {
  const row = PALETTE.find((one) => one.name === name)
  if (row === undefined) throw new Error(`table T-294 has no ${name}`)
  return bare(row.cells[SIDE[side][part]] ?? '')
}

// Why: every task carries an actual, so the actual fill is drawn beside the plan fill it is measured against.
/** @purity pure */
function colorDocument(fillOf: (index: number) => unknown, settings?: Readonly<Record<string, unknown>>): string {
  return documentOf(ROWS, (doc) => {
    doc.scheduleData.tasks.forEach((task: any, index: number) => {
      task.actualStart = task.start
      task.percentComplete = 50
      task.grs.style.fill.color = fillOf(index) ?? { type: 'theme' }
    })
  }, settings)
}

/** @purity semi-pure-mutable */
async function drawn(page: Page, uid: number, part: 'plan' | 'actual', attribute: 'fill' | 'stroke'): Promise<string> {
  const value = await figureAttribute(page, `task-${String(uid)}-${part}`, attribute)
  expect(value, `premise: task ${String(uid)} draws its ${part} with a ${attribute}`).not.toBeNull()
  return value ?? ''
}

/** @purity semi-pure-mutable */
async function groundOf(page: Page): Promise<Rgb> {
  const css = await page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor)
  return rgbOf(css)
}

/** @purity pure */
function hueGap(a: number, b: number): number {
  const d = Math.abs(a - b) % 360
  return Math.min(d, 360 - d)
}

/** @purity pure */
function closeRgb(a: Rgb, b: Rgb): boolean {
  return a.every((v, i) => Math.abs(v - (b[i] ?? -99)) <= 1)
}

test.describe('T-383 and T-017 the chosen colors as drawn', () => {
  test.setTimeout(240_000)

  // Spec: IMPS-125
  test('IMPS-125 a primary custom color is taken and drawn as chosen', async () => {
    const stage = await openWith(need(), colorDocument(() => null))
    try {
      const answer = await applyCommandsOf(stage.page, [
        { type: 'editTaskStyle', taskUid: 1, set: { fill: { color: { type: 'custom', light: { hexColor: '#ff0000' } }, opacityPercent: 100 } } },
        { type: 'editTaskStyle', taskUid: 2, set: { fill: { color: { type: 'custom', light: { hexColor: '#0000ff' } }, opacityPercent: 100 } } },
      ])
      expect(answer?.isAccepted, `the primary colors are not refused: ${JSON.stringify(answer).slice(0, 200)}`).toBe(true)
      await settle(stage.page)
      expect(rgbOf(await drawn(stage.page, 1, 'plan', 'fill'))).toEqual([255, 0, 0])
      expect(rgbOf(await drawn(stage.page, 2, 'plan', 'fill'))).toEqual([0, 0, 255])
    } finally {
      await stage.close()
    }
  })

  // Spec: IMPS-126
  test('IMPS-126 a task with no color chosen follows the theme hue', async () => {
    const stage = await openWith(need(), colorDocument(() => null))
    try {
      for (const hue of ['blue', 'red', 'green']) {
        await apply(stage.page, [{ type: 'editDocumentSettings', set: { themeHue: hue } }])
        for (const attribute of ['fill', 'stroke'] as const) {
          const seen = rgbToHsl(rgbOf(await drawn(stage.page, 3, 'plan', attribute))).h
          expect(hueGap(seen, hueAngleOf(hue)), `${attribute} at ${hue}`).toBeLessThanOrEqual(2)
        }
      }
    } finally {
      await stage.close()
    }
  })

  // Spec: IMPS-127
  test('IMPS-127 a palette color overrides the theme and stays when the theme hue changes', async () => {
    const stage = await openWith(need(), colorDocument((index) => (index === 0 ? { type: 'palette', name: 'red' } : null)))
    try {
      for (const hue of ['blue', 'green', 'purple']) {
        await apply(stage.page, [{ type: 'editDocumentSettings', set: { themeHue: hue } }])
        expect(rgbOf(await drawn(stage.page, 1, 'plan', 'fill')), `red at theme ${hue}`).toEqual(rgbOf(paletteCell('red', 'light', 'fill')))
      }
    } finally {
      await stage.close()
    }
  })

  // Spec: IMPS-128
  test('IMPS-128 after light and dark are switched a palette name is drawn with its value on the new side', async () => {
    const names = ['red', 'blue', 'lightGray']
    const stage = await openWith(need(), colorDocument((index) => (index < names.length ? { type: 'palette', name: names[index] } : null)))
    try {
      for (const side of ['light', 'dark'] as const) {
        if (side === 'dark') await toggleLightDark(stage.page)
        expect(await stage.page.evaluate(() => getComputedStyle(document.documentElement).colorScheme), 'premise: the side').toBe(side)
        for (const [index, name] of names.entries()) {
          expect(rgbOf(await drawn(stage.page, index + 1, 'plan', 'fill')), `${name} ${side}`).toEqual(rgbOf(paletteCell(name, side, 'fill')))
        }
      }
    } finally {
      await stage.close()
    }
  })

  // Spec: IMPS-131, CT-1, CT-2, ZO-17
  test('IMPS-131 CT-1 CT-2 at every theme hue and side the label text stands on a halo of the ground at 4.5 : 1', async () => {
    const stage = await openWith(need(), colorDocument(() => null))
    try {
      for (const side of ['light', 'dark'] as const) {
        if (side === 'dark') await toggleLightDark(stage.page)
        for (const hue of HUES) {
          await apply(stage.page, [{ type: 'editDocumentSettings', set: { themeHue: hue } }])
          const label = await stage.page.evaluate(() => {
            // Why: ZO-17 draws the halo as its own text, so the glyphs give the fill and the halo gives the stroke.
            const one = document.querySelector('[data-role="Schedule Canvas"] svg [data-figure="task-1-label"]')
            const halo = document.querySelector('[data-role="Schedule Canvas"] svg [data-figure="task-1-label-halo"]')
            if (one === null || halo === null) return null
            const isBeneath = (halo.compareDocumentPosition(one) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0
            return { fill: one.getAttribute('fill') ?? '', stroke: halo.getAttribute('stroke') ?? '', width: Number(halo.getAttribute('stroke-width')), isBeneath }
          })
          expect(label, 'premise: the label is drawn').not.toBeNull()
          if (label === null) continue
          const ground = await groundOf(stage.page)
          expect(label.width, `${side} ${hue}: the halo has a width`).toBeGreaterThan(0)
          expect(label.isBeneath, `${side} ${hue}: the halo is under the glyphs`).toBe(true)
          expect(closeRgb(rgbOf(label.stroke), ground), `${side} ${hue}: the halo ${label.stroke} is the ground`).toBe(true)
          expect(contrastOf(rgbOf(label.fill), rgbOf(label.stroke)), `${side} ${hue}: text over the halo`).toBeGreaterThanOrEqual(4.5)
        }
      }
    } finally {
      await stage.close()
    }
  })

  // Spec: IMPS-132, IMPS-133
  test('IMPS-132 IMPS-133 at every theme hue the actual keeps the plan hue and stands farther from the ground', async () => {
    const stage = await openWith(need(), colorDocument(() => null))
    try {
      for (const side of ['light', 'dark'] as const) {
        if (side === 'dark') await toggleLightDark(stage.page)
        for (const hue of HUES) {
          await apply(stage.page, [{ type: 'editDocumentSettings', set: { themeHue: hue } }])
          const plan = rgbOf(await drawn(stage.page, 1, 'plan', 'fill'))
          const actual = rgbOf(await drawn(stage.page, 1, 'actual', 'fill'))
          const ground = await groundOf(stage.page)
          expect(hueGap(rgbToHsl(plan).h, rgbToHsl(actual).h), `${side} ${hue}: one hue`).toBeLessThanOrEqual(2)
          expect(contrastOf(actual, ground), `${side} ${hue}: the actual is the deeper`).toBeGreaterThan(contrastOf(plan, ground))
        }
      }
    } finally {
      await stage.close()
    }
  })

  // Spec: IMPS-134
  test('IMPS-134 no entrance chooses a hue for the actual apart from the plan', async () => {
    const stage = await openWith(need(), colorDocument(() => null, { dayWidthPx: 30 }))
    try {
      const at = await taskBodyPoint(stage.page)
      expect(at, 'premise: a task body can be double-clicked').not.toBeNull()
      if (at !== null) await stage.page.mouse.dblclick(at.x, at.y)
      await stage.page.waitForSelector(`${PROPERTIES}[data-showing="selection"]`)
      const fields = await stage.page.evaluate(
        (panel: string) => Array.from(document.querySelectorAll(`${panel} [data-color-palette]`)).map((one) => one.getAttribute('data-color-palette') ?? ''),
        PROPERTIES,
      )
      expect(fields.length, 'premise: the task panel has color fields').toBeGreaterThan(0)
      const columns = fields.map((id) => bare(specTable('T-016').rows.find((row) => row.id === id)?.cells[0] ?? ''))
      for (const column of columns) expect(column, 'a color field edits the shape, not the actual alone').toMatch(/^grs\.style\.(fill|stroke)\.color$/)
      const styleKeys = Object.keys(COMMANDS.$defs.editTaskStyle.properties.set.properties)
      expect(styleKeys.filter((key) => /actual/i.test(key)), 'the style command has no actual color').toEqual([])
    } finally {
      await stage.close()
    }
  })

  // Spec: CV-8
  test('CV-8 every palette name but white and transparent meets CT-4 and CT-5 on the ground, its own actual meets CT-3, and a custom value is not corrected', async () => {
    const names = PALETTE.map((one) => one.name).filter((name) => name !== 'white' && name !== 'transparent')
    expect(names.length, 'premise: table T-294 lists the palette').toBeGreaterThan(5)
    const stage = await openWith(need(), colorDocument((index) => (index < names.length ? { type: 'palette', name: names[index] } : { type: 'custom', light: { hexColor: '#ffff00' } })))
    try {
      for (const side of ['light', 'dark'] as const) {
        if (side === 'dark') await toggleLightDark(stage.page)
        const ground = await groundOf(stage.page)
        for (const [index, name] of names.entries()) {
          await apply(stage.page, [{ type: 'editTaskStyle', taskUid: index + 1, set: { stroke: { color: { type: 'palette', name }, opacityPercent: 100, widthPx: 1 } } }])
          const fill = rgbOf(await drawn(stage.page, index + 1, 'plan', 'fill'))
          const stroke = rgbOf(await drawn(stage.page, index + 1, 'plan', 'stroke'))
          expect(contrastOf(stroke, ground), `${side} ${name}: CT-4`).toBeGreaterThanOrEqual(3)
          expect(contrastOf(fill, ground), `${side} ${name}: CT-5`).toBeGreaterThanOrEqual(1.3)
          if (paletteCell(name, side, 'actual').startsWith('#')) {
            const actual = rgbOf(await drawn(stage.page, index + 1, 'actual', 'fill'))
            expect(contrastOf(actual, fill), `${side} ${name}: CT-3`).toBeGreaterThanOrEqual(3)
          }
        }
        if (side === 'light') expect(rgbOf(await drawn(stage.page, ROWS, 'plan', 'fill')), 'the custom yellow is not corrected').toEqual([255, 255, 0])
      }
    } finally {
      await stage.close()
    }
  })

  // Spec: CV-10
  test('CV-10 a custom fill derives its actual fill by the four steps', async () => {
    const customs = ['#3366cc', '#ccddee', '#808080', '#2a8f4a']
    const stage = await openWith(need(), colorDocument((index) => (index < customs.length ? { type: 'custom', light: { hexColor: customs[index] } } : null)))
    try {
      const plan = rgbToHsl(rgbOf(await drawn(stage.page, ROWS, 'plan', 'fill')))
      const actual = rgbToHsl(rgbOf(await drawn(stage.page, ROWS, 'actual', 'fill')))
      const [low, high] = ['S-415', 'S-416'].map((id) => Number(/\d+/.exec(specTable('T-206').rows.find((row) => row.id === id)?.cells[1] ?? '')?.[0])) as [number, number]
      expect([low, high].every(Number.isFinite), 'premise: S-415 and S-416 are numbers').toBe(true)
      for (const [index, hex] of customs.entries()) {
        const chosen = rgbOf(hex)
        const own = rgbToHsl(chosen)
        const sat = own.s === 0 ? 0 : Math.min(100, Math.max(0, own.s + actual.s - plan.s))
        const clamp = (l: number): number => Math.min(high, Math.max(low, l))
        const at = (l: number): Rgb => rgbOf(`hsl(${own.h.toFixed(4)} ${sat.toFixed(4)}% ${l.toFixed(4)}%)`)
        const second = at(clamp(own.l + actual.l - plan.l))
        const third = at(clamp(own.l - (actual.l - plan.l)))
        const extremes = [at(low), at(high)].sort((a, b) => contrastOf(b, chosen) - contrastOf(a, chosen))
        const expected = contrastOf(second, chosen) >= 3 ? second : contrastOf(third, chosen) >= 3 ? third : (extremes[0] as Rgb)
        const seen = rgbOf(await drawn(stage.page, index + 1, 'actual', 'fill'))
        expect(closeRgb(seen, expected), `${hex}: drawn ${JSON.stringify(seen)}, the four steps give ${JSON.stringify(expected)}`).toBe(true)
      }
    } finally {
      await stage.close()
    }
  })
})
