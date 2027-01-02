// File: t-383-stage: Spec-only stage for tables T-381 .. T-385 and T-609 .. T-628 on the shipped build: a W3 fixture document, its figures and colors.

import { expect, type Browser, type Page } from '@playwright/test'
import { bare, specTable } from '../contract/spec-table'
import { validateDocument } from '../fixtures/grs-document'
import { grsJsonFileOf, heldDocumentOf } from '../fixtures/grs-json-file-document'
import { BASE_SCREEN, SHIPPED_BUILD, openDocument, openStage, pressEntrance, settle, type Stage } from './cr-570-tree-state-stage'
import { pathToFileURL } from 'node:url'
import { readSettledDrawnSvg, taskBodyPoint } from './live-app'
import { rowOf } from './sws-case'
import { applyCommandsOf, rowIdOf, taskGroupsDocument } from './w3-t1-stage'

export const PROPERTIES = '[data-role="Properties Panel"]'
export const CANVAS_SVG = '[data-role="Schedule Canvas"] svg'
export const LIGHT_DARK = rowOf(specTable('T-109'), 'IC-16').id
export const OPEN_SETTINGS = rowOf(specTable('T-109'), 'IC-17').id

// Why: every case edits the W3 fixture in place and the result must still be a document the schema takes.
/** @purity pure */
export function documentOf(rows: number, edit: (doc: any) => void, settings?: Readonly<Record<string, unknown>>): string {
  const doc = heldDocumentOf(JSON.parse(taskGroupsDocument({ rows, ...(settings === undefined ? {} : { settings }) })))
  edit(doc)
  expect(validateDocument(grsJsonFileOf(doc)).errors, 'the fixture is a document the schema accepts').toEqual([])
  return JSON.stringify(grsJsonFileOf(doc))
}

/** @purity non-pure */
export async function openWith(browser: Browser, text: string): Promise<Stage> {
  const stage = await openStage(browser)
  await openDocument(stage.page, 'p5-plan.json', text)
  return stage
}

// Why: the startup sample as shipped, with the host's standard font size set before the page is drawn.
/** @purity non-pure */
export async function openSample(browser: Browser, standardFontPx = 16): Promise<Stage> {
  const context = await browser.newContext({ viewport: BASE_SCREEN })
  const page = await context.newPage()
  const cdp = await context.newCDPSession(page)
  await cdp.send('Page.setFontSizes', { fontSizes: { standard: standardFontPx } })
  await page.goto(pathToFileURL(SHIPPED_BUILD).href)
  await readSettledDrawnSvg(page)
  expect(await pressEntrance(page, rowOf(specTable('T-109'), 'IC-20').id), 'the Agent API entrance is on the screen').toBe(true)
  return { page, close: () => context.close() }
}

/** @purity non-pure */
export async function openTaskPanel(page: Page): Promise<string> {
  const at = await taskBodyPoint(page)
  expect(at, 'premise: a task body can be double-clicked').not.toBeNull()
  if (at === null) return ''
  await page.mouse.dblclick(at.x, at.y)
  await page.waitForSelector(`${PROPERTIES}[data-showing="selection"]`)
  await settle(page)
  return at.uid
}

/** @purity non-pure */
export async function apply(page: Page, commands: readonly unknown[]): Promise<void> {
  const answer = await applyCommandsOf(page, commands)
  expect(answer?.isAccepted, `the commands are applied: ${JSON.stringify(answer).slice(0, 300)}`).toBe(true)
  await settle(page)
}

/** @purity non-pure */
export async function toggleLightDark(page: Page): Promise<void> {
  expect(await pressEntrance(page, LIGHT_DARK), `${LIGHT_DARK} is on the screen`).toBe(true)
  await settle(page)
}

/** @purity semi-pure-mutable */
export async function figureAttribute(page: Page, figure: string, attribute: string): Promise<string | null> {
  return page.evaluate(
    ({ svg, name, key }: { svg: string; name: string; key: string }) =>
      document.querySelector(`${svg} [data-figure="${name}"]`)?.getAttribute(key) ?? null,
    { svg: CANVAS_SVG, name: figure, key: attribute },
  )
}

/** @purity semi-pure-mutable */
export async function figureBox(page: Page, figure: string): Promise<{ x: number; y: number; width: number; height: number } | null> {
  return page.evaluate(
    ({ svg, name }: { svg: string; name: string }) => {
      const box = document.querySelector(`${svg} [data-figure="${name}"]`)?.getBoundingClientRect()
      return box === undefined ? null : { x: box.x, y: box.y, width: box.width, height: box.height }
    },
    { svg: CANVAS_SVG, name: figure },
  )
}

export const bandOf = (index: number): string => `task-group-${rowIdOf(index)}-band`

export type Rgb = readonly [number, number, number]

/** @purity pure */
export function hslToRgb(h: number, s: number, l: number): Rgb {
  const sat = s / 100
  const light = l / 100
  const k = (n: number): number => (n + h / 30) % 12
  const a = sat * Math.min(light, 1 - light)
  const f = (n: number): number => light - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))
  return [Math.round(f(0) * 255), Math.round(f(8) * 255), Math.round(f(4) * 255)]
}

/** @purity pure */
export function rgbToHsl([r8, g8, b8]: Rgb): { h: number; s: number; l: number } {
  const [r, g, b] = [r8 / 255, g8 / 255, b8 / 255]
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  if (max === min) return { h: 0, s: 0, l: l * 100 }
  const d = max - min
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return { h: h * 60, s: s * 100, l: l * 100 }
}

/** @purity pure */
export function hslPartsOf(css: string): { h: number; s: number; l: number } | null {
  const found = /^hsl\(\s*([\d.]+)(?:deg)?[ ,]+([\d.]+)%[ ,]+([\d.]+)%\s*\)$/.exec(css.trim())
  return found === null ? null : { h: Number(found[1]), s: Number(found[2]), l: Number(found[3]) }
}

/** @purity pure */
export function rgbOf(css: string): Rgb {
  const text = css.trim().toLowerCase()
  const hsl = hslPartsOf(text)
  if (hsl !== null) return hslToRgb(hsl.h, hsl.s, hsl.l)
  const hex = /^#([0-9a-f]{6})$/.exec(text)
  if (hex !== null) {
    const n = parseInt(hex[1] ?? '', 16)
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
  }
  const rgb = /^rgba?\(\s*(\d+)[ ,]+(\d+)[ ,]+(\d+)/.exec(text)
  if (rgb !== null) return [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])]
  if (text === 'white') return [255, 255, 255]
  if (text === 'black') return [0, 0, 0]
  throw new Error(`a color this stage cannot read: ${css}`)
}

// Spec: CF-6
/** @purity pure */
export function contrastOf(a: Rgb, b: Rgb): number {
  const lum = (c: Rgb): number => {
    const [r, g, bl] = c.map((v) => {
      const x = v / 255
      return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4
    }) as [number, number, number]
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl
  }
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x) as [number, number]
  return (hi + 0.05) / (lo + 0.05)
}

/** @purity pure */
export function cellOf(table: string, id: string, column: string): string {
  const cell = rowOf(specTable(table), id).by[column]
  if (cell === undefined) throw new Error(`table ${table} row ${id} has no column ${column}`)
  return cell
}

// Spec: T-305
/** @purity pure */
export function hueAngleOf(themeHue: string): number {
  const found = specTable('T-305').rows.find((row) => row.cells.some((cell) => cell.includes(`'${themeHue}'`)))
  const angle = Number(bare(found?.cells[found.cells.length - 1] ?? ''))
  if (!Number.isFinite(angle)) throw new Error(`table T-305 has no angle for ${themeHue}`)
  return angle
}

// Why: T-236 writes a hue-following row as hsl(H s% l%); this puts the angle in.
/** @purity pure */
export function themeRowAt(id: string, side: 'light' | 'dark', angle: number): string {
  const cell = bare(Object.values(rowOf(specTable('T-236'), id).by)[side === 'light' ? 2 : 3] ?? '')
  return cell.replace('H', String(angle))
}
