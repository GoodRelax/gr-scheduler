// File: t-449-the-command-palette-rows-on-the-shipped-build.test: Table T-449 (FR-053) spec-only cases on the shipped build: the band held and carried, the milestone list, minimize, size and scale.

import { expect, test, type Page } from '@playwright/test'

import { bare, specTable } from '../contract/spec-table'
import { VIEWPORT, answerConfirmation, press, readDocument, settle } from '../use-case/uc-harness'
import { applied, documentWithTask, frame, opened, type Point } from './manual-scenarios-stage'
import { rowOf } from './sws-case'

test.use({ viewport: VIEWPORT, locale: 'ja-JP', channel: 'msedge' })
test.describe.configure({ timeout: 180_000 })

const T_103 = specTable('T-103')
const T_109 = specTable('T-109')
const T_206 = specTable('T-206')
const roleOf = (id: string): string => `[data-role="${bare(rowOf(T_103, id).by['確定名（英）'] ?? '')}"]`
const PALETTE = roleOf('U-26')
const HELP = roleOf('U-30')
const CONFIRMATION = roleOf('U-55')

const GRAB_MARK = rowOf(T_109, 'IC-53').id
const MINIMIZE = rowOf(T_109, 'IC-75').id
const MILESTONE_LIST = rowOf(T_109, 'IC-50').id
const RECTANGLE = rowOf(T_109, 'IC-23').id
const OPEN_HELP = rowOf(T_109, 'IC-22').id
const NEW_DOCUMENT = rowOf(T_109, 'IC-98').id

// Spec: S-216, S-135a, S-235, S-143, S-138, S-141
const defaultOf = (id: string): string => bare(rowOf(T_206, id).by['既定'] ?? '').replace(/`/g, '')
const numberIn = (id: string): number => {
  const value = Number(/\d+(?:\.\d+)?/.exec(defaultOf(id))?.[0] ?? '')
  if (!Number.isFinite(value)) throw new Error(`table T-206 row ${id} states no number`)
  return value
}
const ALWAYS_SHOWN = numberIn('S-216')
const BAND_HEIGHT = numberIn('S-135a')
const PALETTE_SCALE = numberIn('S-235')
const SHAPE_BOX = numberIn('S-138')
const SHAPE_GAP = numberIn('S-141')
const RULE_GAP = Number(/×\s*(\d+)\s*px/.exec(defaultOf('S-143'))?.[1] ?? '')

// Why: SH-5 lists the milestone shapes by area; each T-109 row that arms AR-3 names one of them.
const MILESTONES_BY_AREA: readonly string[] = (() => {
  const shapes = bare(rowOf(specTable('T-012'), 'SH-5').cells[0] ?? '').split(/\s+/).filter((one) => one !== '')
  const arming = T_109.rows.filter((row) => (row.by['構えている図形'] ?? '').includes('AR-3'))
  // Why: CR-918 put a shape name inside a longer one (circle inside cylinder); a name seen only inside a longer printed one is not printed.
  const names = (shape: string, cell: string): boolean =>
    shapes.filter((longer) => longer !== shape && longer.includes(shape)).reduce((text, longer) => text.split(longer).join(''), cell).includes(shape)
  return shapes.map((shape) => {
    const found = arming.filter((row) => names(shape, row.by['何の入口か'] ?? ''))
    if (found.length !== 1) throw new Error(`table T-109 holds ${found.length} AR-3 rows for the SH-5 shape ${shape}`)
    return found[0]!.id
  })
})()

const GROUP_NAMES: readonly string[] = [...new Set(T_109.rows.map((row) => bare(row.by['群'] ?? '')).filter((one) => one !== '' && one !== '—'))]

// Why: half a pixel either way is subpixel layout, not a different place.
const SUBPIXEL = 0.5

type Rect = { left: number; top: number; right: number; bottom: number; width: number; height: number }

/** @purity non-pure */
async function rectOf(page: Page, selector: string): Promise<Rect | null> {
  return page.evaluate((wanted) => {
    const r = document.querySelector(wanted)?.getBoundingClientRect()
    return r === undefined ? null : { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }
  }, selector)
}

/** @purity non-pure */
async function mustRect(page: Page, selector: string): Promise<Rect> {
  const found = await rectOf(page, selector)
  expect(found, `premise: ${selector} is on the screen`).not.toBeNull()
  return found!
}

const BAND = `${PALETTE} [data-icon="${GRAB_MARK}"]`

/** @purity non-pure */
async function shownIcons(page: Page): Promise<string[]> {
  return page.evaluate((palette) => {
    return [...document.querySelectorAll(`${palette} [data-icon]`)]
      .filter((one) => {
        const r = one.getBoundingClientRect()
        return r.width > 0 && r.height > 0 && (one as HTMLElement).checkVisibility()
      })
      .map((one) => one.getAttribute('data-icon') ?? '')
  }, PALETTE)
}

/** @purity non-pure */
async function countOf(page: Page, icon: string): Promise<number> {
  return page.locator(`${PALETTE} [data-icon="${icon}"]`).count()
}

/** @purity non-pure */
async function pressInPalette(page: Page, icon: string): Promise<void> {
  await page.mouse.move(VIEWPORT.width / 2, 14)
  await page.click(`${PALETTE} [data-icon="${icon}"]`)
  await settle(page)
}

/** @purity non-pure */
async function bandGrabPoint(page: Page): Promise<Point> {
  const band = await mustRect(page, BAND)
  return { x: band.left + 24, y: band.top + band.height / 2 }
}

/** @purity non-pure */
async function carryBand(page: Page, by: Point): Promise<void> {
  const from = await bandGrabPoint(page)
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  for (let step = 1; step <= 10; step += 1) await page.mouse.move(from.x + (by.x * step) / 10, from.y + (by.y * step) / 10)
  await page.mouse.up()
  await settle(page)
}

/** @purity non-pure */
async function opacityOf(page: Page): Promise<number> {
  await frame(page)
  return page.evaluate((palette) => Number(getComputedStyle(document.querySelector(palette)!).opacity), PALETTE)
}

/** @purity non-pure */
async function storage(page: Page): Promise<string> {
  return page.evaluate(() => JSON.stringify([Object.entries(localStorage).sort(), Object.entries(sessionStorage).sort()]))
}

/** @purity non-pure */
async function paletteText(page: Page): Promise<string> {
  return page.evaluate((palette) => (document.querySelector(palette) as HTMLElement).innerText.trim(), PALETTE)
}

/** @purity non-pure */
async function contentUnion(page: Page): Promise<Rect> {
  return page.evaluate((palette) => {
    const whole = document.querySelector(palette)!
    const boxes = [...whole.querySelectorAll('*')]
      .filter((one) => one.children.length === 0 || one.tagName === 'BUTTON')
      .map((one) => one.getBoundingClientRect())
      .filter((r) => r.width > 0 && r.height > 0)
    const left = Math.min(...boxes.map((r) => r.left))
    const top = Math.min(...boxes.map((r) => r.top))
    const right = Math.max(...boxes.map((r) => r.right))
    const bottom = Math.max(...boxes.map((r) => r.bottom))
    return { left, top, right, bottom, width: right - left, height: bottom - top }
  }, PALETTE)
}

/** @purity non-pure */
async function entranceMeasure(page: Page): Promise<{ box: number; gaps: number[] }> {
  return page.evaluate(({ palette, icon }) => {
    const button = document.querySelector(`${palette} [data-icon="${icon}"]`) as HTMLElement
    const shape = button.querySelector('svg')!.getBoundingClientRect()
    const r = button.getBoundingClientRect()
    const style = getComputedStyle(button)
    const inner = { left: r.left + parseFloat(style.borderLeftWidth), right: r.right - parseFloat(style.borderRightWidth), top: r.top + parseFloat(style.borderTopWidth), bottom: r.bottom - parseFloat(style.borderBottomWidth) }
    return { box: shape.width, gaps: [shape.left - inner.left, inner.right - shape.right, shape.top - inner.top, inner.bottom - shape.bottom] }
  }, { palette: PALETTE, icon: RECTANGLE })
}

test.describe('FR-053 the band held and carried', () => {
  // Spec: IMPS-1810
  test('while the band is held, the palette follows the pointer before it is let go', async ({ page }) => {
    await opened(page)
    const before = await mustRect(page, PALETTE)
    const from = await bandGrabPoint(page)
    const by = { x: -300, y: 180 }
    await page.mouse.move(from.x, from.y)
    await page.mouse.down()
    for (let step = 1; step <= 10; step += 1) await page.mouse.move(from.x + (by.x * step) / 10, from.y + (by.y * step) / 10)
    await frame(page)
    const held = await mustRect(page, PALETTE)
    await page.mouse.up()
    await settle(page)
    expect(Math.abs(held.left - (before.left + by.x)), 'the palette moved with the pointer while held').toBeLessThanOrEqual(1)
    expect(Math.abs(held.top - (before.top + by.y)), 'the palette moved with the pointer while held').toBeLessThanOrEqual(1)
  })

  // Spec: IMPS-1815, IMPS-1845
  test('in a window lower than the palette, the band stays in and the rest of the palette keeps its size past the window', async ({ page }) => {
    await opened(page)
    const tall = await mustRect(page, PALETTE)
    const low = { width: VIEWPORT.width, height: Math.floor(tall.height * 0.8) }
    await page.setViewportSize(low)
    await settle(page)
    const band = await mustRect(page, BAND)
    const palette = await mustRect(page, PALETTE)
    expect(band.top, 'premise: the band top is in the window').toBeGreaterThanOrEqual(-SUBPIXEL)
    expect(band.bottom, 'premise: the band bottom is in the window').toBeLessThanOrEqual(low.height + SUBPIXEL)
    expect(Math.abs(palette.height - tall.height), 'the palette keeps the size its content gives').toBeLessThanOrEqual(SUBPIXEL)
    expect(palette.bottom, 'the part below the band reaches past the window').toBeGreaterThan(low.height)
  })

  // Spec: IMPS-1817
  test('a carried corner is written neither to the document nor to the browser, and a reload puts the palette back', async ({ page }) => {
    await opened(page)
    const start = await mustRect(page, PALETTE)
    const documentBefore = JSON.stringify(await readDocument(page))
    const storageBefore = await storage(page)
    await carryBand(page, { x: -400, y: 250 })
    const carried = await mustRect(page, PALETTE)
    expect(Math.abs(carried.left - (start.left - 400)), 'premise: the palette was carried').toBeLessThanOrEqual(1)
    expect(JSON.stringify(await readDocument(page)), 'the document holds no palette corner').toBe(documentBefore)
    expect(await storage(page), 'the browser storage holds no palette corner').toBe(storageBefore)
    await page.reload()
    await page.waitForSelector(PALETTE)
    await settle(page)
    const reopened = await mustRect(page, PALETTE)
    expect(Math.abs(reopened.left - start.left), 'the reopened palette is not at the carried corner').toBeLessThanOrEqual(1)
    expect(Math.abs(reopened.top - start.top), 'the reopened palette is not at the carried corner').toBeLessThanOrEqual(1)
  })
})

test.describe('FR-053 the milestone list', () => {
  // Spec: IMPS-1829, IMPS-1830, IMPS-1831
  test('at start the list is folded: the first S-216 shapes of SH-5 are shown and the rest are not', async ({ page }) => {
    await opened(page)
    const shown = await shownIcons(page)
    expect(MILESTONES_BY_AREA.length, 'premise: SH-5 has more shapes than S-216').toBeGreaterThan(ALWAYS_SHOWN)
    expect(shown.filter((one) => MILESTONES_BY_AREA.includes(one)), 'only the first S-216 shapes by area').toEqual(MILESTONES_BY_AREA.slice(0, ALWAYS_SHOWN))
  })

  // Spec: IMPS-1830, IMPS-1832, IMPS-1833
  test('one entrance opens the list to every shape and the same entrance folds it back; there is never a second', async ({ page }) => {
    await opened(page)
    expect(await countOf(page, MILESTONE_LIST), 'one fold entrance while folded').toBe(1)
    await pressInPalette(page, MILESTONE_LIST)
    expect((await shownIcons(page)).filter((one) => MILESTONES_BY_AREA.includes(one)), 'opened: every shape').toEqual([...MILESTONES_BY_AREA])
    expect(await countOf(page, MILESTONE_LIST), 'one fold entrance while open').toBe(1)
    await pressInPalette(page, MILESTONE_LIST)
    expect((await shownIcons(page)).filter((one) => MILESTONES_BY_AREA.includes(one)), 'folded again by the same entrance').toEqual(MILESTONES_BY_AREA.slice(0, ALWAYS_SHOWN))
  })

  // Spec: IMPS-1831
  test('the open list is screen state only: the document and the browser keep nothing, and a reload starts folded', async ({ page }) => {
    await opened(page)
    const documentBefore = JSON.stringify(await readDocument(page))
    const storageBefore = await storage(page)
    await pressInPalette(page, MILESTONE_LIST)
    expect((await shownIcons(page)).filter((one) => MILESTONES_BY_AREA.includes(one)).length, 'premise: the list is open').toBe(MILESTONES_BY_AREA.length)
    expect(JSON.stringify(await readDocument(page))).toBe(documentBefore)
    expect(await storage(page)).toBe(storageBefore)
    await page.reload()
    await page.waitForSelector(PALETTE)
    await settle(page)
    expect((await shownIcons(page)).filter((one) => MILESTONES_BY_AREA.includes(one)), 'S-142 starts folded').toEqual(MILESTONES_BY_AREA.slice(0, ALWAYS_SHOWN))
  })

  // Spec: IMPS-1834
  test('Esc does not fold the open list', async ({ page }) => {
    await opened(page)
    await pressInPalette(page, MILESTONE_LIST)
    await page.keyboard.press('Escape')
    await settle(page)
    expect((await shownIcons(page)).filter((one) => MILESTONES_BY_AREA.includes(one)), 'still open after Esc').toEqual([...MILESTONES_BY_AREA])
  })
})

test.describe('FR-053 minimized', () => {
  // Spec: IMPS-1841
  test('while minimized, the words of what is armed are not shown; restored, they are', async ({ page }) => {
    await opened(page)
    const idle = await paletteText(page)
    await pressInPalette(page, RECTANGLE)
    const armed = await paletteText(page)
    expect(armed, 'premise: the armed words change when an entrance is armed').not.toBe(idle)
    expect(armed, 'premise: the armed words are printed').not.toBe('')
    await pressInPalette(page, MINIMIZE)
    expect(await countOf(page, RECTANGLE), 'premise: minimized').toBe(0)
    expect(await paletteText(page), 'no armed words while minimized').toBe('')
    await pressInPalette(page, MINIMIZE)
    expect(await paletteText(page), 'premise: restored, the words are back').toBe(armed)
  })

  // Spec: IMPS-1842
  test('Esc does not undo the minimize', async ({ page }) => {
    await opened(page)
    await pressInPalette(page, MINIMIZE)
    const minimized = await shownIcons(page)
    expect(minimized, 'premise: minimized to the band').not.toContain(RECTANGLE)
    await page.keyboard.press('Escape')
    await settle(page)
    expect(await shownIcons(page), 'still minimized after Esc').toEqual(minimized)
  })
})

test.describe('FR-053 size and scale', () => {
  // Spec: IMPS-1845, IMPS-1846
  test('the palette is as big as what it holds: opened it grows by what it holds, minimized it is the band alone', async ({ page }) => {
    await opened(page)
    const read = async (): Promise<{ palette: Rect; content: Rect }> => ({ palette: await mustRect(page, PALETTE), content: await contentUnion(page) })
    const folded = await read()
    await pressInPalette(page, MILESTONE_LIST)
    const open = await read()
    await pressInPalette(page, MILESTONE_LIST)
    await pressInPalette(page, MINIMIZE)
    const minimized = await read()
    expect(open.content.width * open.content.height, 'premise: the open list holds more').toBeGreaterThan(folded.content.width * folded.content.height)
    expect(minimized.content.height, 'premise: minimized holds less').toBeLessThan(folded.content.height)
    const spare = (one: { palette: Rect; content: Rect }): [number, number] => [one.palette.width - one.content.width, one.palette.height - one.content.height]
    expect(Math.abs(spare(open)[0] - spare(folded)[0]), 'opened: the width follows the content').toBeLessThanOrEqual(1)
    expect(Math.abs(spare(open)[1] - spare(folded)[1]), 'opened: the height follows the content').toBeLessThanOrEqual(1)
    expect(minimized.palette.width, 'minimized: narrower with less to hold').toBeLessThan(folded.palette.width)
    const band = await mustRect(page, BAND)
    expect(minimized.palette.height - band.height, 'minimized: the palette is the band and its border').toBeLessThanOrEqual(2)
    expect(minimized.palette.height - band.height, 'minimized: the palette is the band and its border').toBeGreaterThanOrEqual(0)
  })

  // Spec: IMPS-1847
  test('the palette is faint while the pointer is on a part in front of it, even inside its box', async ({ page }) => {
    await opened(page)
    await documentWithTask(page, 'Basic design')
    const band = await bandGrabPoint(page)
    await page.mouse.move(band.x, band.y)
    const onPalette = await opacityOf(page)
    await page.mouse.move(VIEWPORT.width / 2, VIEWPORT.height - 4)
    const offPalette = await opacityOf(page)
    expect(offPalette, 'premise: IMPS-1804 lowers the opacity off the palette').toBeLessThan(onPalette)
    await press(page, NEW_DOCUMENT)
    const asked = await mustRect(page, CONFIRMATION)
    await answerConfirmation(page, 'cancel')
    const palette = await mustRect(page, PALETTE)
    await carryBand(page, { x: (asked.left + asked.right) / 2 - (palette.left + palette.right) / 2, y: (asked.top + asked.bottom) / 2 - (palette.top + palette.bottom) / 2 })
    await press(page, NEW_DOCUMENT)
    const confirmation = await mustRect(page, CONFIRMATION)
    const under = await mustRect(page, PALETTE)
    const at = { x: (Math.max(confirmation.left, under.left) + Math.min(confirmation.right, under.right)) / 2, y: (Math.max(confirmation.top, under.top) + Math.min(confirmation.bottom, under.bottom)) / 2 }
    const front = await page.evaluate(({ x, y, wanted }) => document.querySelector(wanted)?.contains(document.elementFromPoint(x, y)) ?? false, { ...at, wanted: CONFIRMATION })
    expect(front, 'premise: the Confirmation is the part under the pointer inside the palette box').toBe(true)
    await page.mouse.move(at.x, at.y)
    expect(await opacityOf(page), 'the pointer is over the Confirmation, not the palette').toBe(offPalette)
    await answerConfirmation(page, 'cancel')
  })

  // Spec: IMPS-1851, IMPS-1852
  test('the entrance shape box is S-138 x S-235 and nothing in the entrance follows the display scale', async ({ page }) => {
    await opened(page)
    await documentWithTask(page, 'Basic design')
    const atOne = await entranceMeasure(page)
    expect(Math.abs(atOne.box - SHAPE_BOX * PALETTE_SCALE), 'S-138 x S-235').toBeLessThanOrEqual(0.1)
    await applied(page, [{ type: 'editDocumentSettings', set: { displayScaleRatio: 2 } }], 'the display scale is 2')
    expect(await entranceMeasure(page), 'S-234 is not applied to the palette').toEqual(atOne)
  })

  // Spec: IMPS-1852
  test('the gap between the shape and the entrance frame is at least S-141 x S-235 on every side', async ({ page }) => {
    await opened(page)
    const { gaps } = await entranceMeasure(page)
    for (const gap of gaps) expect(gap, `gaps ${gaps.map((one) => one.toFixed(2)).join(' ')}`).toBeGreaterThanOrEqual(SHAPE_GAP * PALETTE_SCALE - 0.1)
  })

  // Spec: IMPS-1823, IMPS-1851, IMPS-1852
  test('the band is S-135a x S-235 high with IC-53 and IC-75 on it, minimized or not, at any display scale', async ({ page }) => {
    await opened(page)
    await documentWithTask(page, 'Basic design')
    const expected = BAND_HEIGHT * PALETTE_SCALE
    const check = async (when: string): Promise<void> => {
      const band = await mustRect(page, BAND)
      for (const icon of [GRAB_MARK, MINIMIZE]) expect(await countOf(page, icon), `premise: ${icon} is on the band ${when}`).toBe(1)
      expect(Math.abs(band.height - expected), `${when}: band ${band.height} px`).toBeLessThanOrEqual(SUBPIXEL)
    }
    await check('at start')
    await pressInPalette(page, MINIMIZE)
    await check('minimized')
    await pressInPalette(page, MINIMIZE)
    await applied(page, [{ type: 'editDocumentSettings', set: { displayScaleRatio: 2 } }], 'the display scale is 2')
    await check('at display scale 2')
  })

  // Spec: IMPS-1852
  test('the space around the rule between groups is S-143 x S-235 on every side', async ({ page }) => {
    await opened(page)
    const spaces = await page.evaluate((palette) => {
      const groups = [...document.querySelectorAll(`${palette} [data-role="Palette Groups"]`)]
      const out: number[][] = []
      for (const group of groups) {
        const rule = group.nextElementSibling
        const next = rule?.nextElementSibling
        if (rule === null || rule === undefined || next === null || next === undefined) continue
        const g = group.getBoundingClientRect()
        const l = rule.getBoundingClientRect()
        const n = next.getBoundingClientRect()
        out.push([l.top - g.bottom, n.top - l.bottom, l.left - g.left, g.right - l.right])
      }
      return out
    }, PALETTE)
    expect(spaces.length, 'premise: rules stand between the groups').toBeGreaterThan(1)
    for (const four of spaces) for (const space of four) expect(Math.abs(space - RULE_GAP * PALETTE_SCALE), `space ${space}`).toBeLessThanOrEqual(SUBPIXEL)
  })
})

test.describe('FR-053 the help', () => {
  // Spec: IMPS-1828
  test('the open help prints no group name of table T-109', async ({ page }) => {
    await opened(page)
    await press(page, OPEN_HELP)
    const printed = await page.evaluate((help) => {
      const words = new Set<string>()
      const root = document.querySelector(help)
      for (const element of root?.querySelectorAll('*') ?? []) {
        if (!(element as HTMLElement).checkVisibility?.()) continue
        const own = [...element.childNodes].filter((node) => node.nodeType === 3).map((node) => node.textContent ?? '').join('').trim()
        if (own !== '') words.add(own)
      }
      return [...words]
    }, HELP)
    expect(printed.length, 'premise: the help prints words').toBeGreaterThan(10)
    expect(GROUP_NAMES.length, 'premise: table T-109 names groups').toBeGreaterThan(1)
    expect(printed.filter((word) => GROUP_NAMES.includes(word))).toEqual([])
  })
})
