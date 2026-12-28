// File: t-700-the-display-settings-on-the-shipped-build.test: Table T-700 (FR-039) spec-only cases on the shipped build: the font size steps, the display ratio, the theme switch and the two fields.

import { expect, test, type Page } from '@playwright/test'

import { bare, specTable } from '../contract/spec-table'
import { displayRatioAt } from '../fixtures/display-scale'
import { VIEWPORT, dayAxis, elementBox, figureBox, openByDrop, press, readDocument, settle } from '../use-case/uc-harness'
import { applied, documentWithTask, opened } from './manual-scenarios-stage'
import { taskGroupsDocument } from './w3-t1-stage'

test.use({ viewport: VIEWPORT, locale: 'ja-JP' })
test.setTimeout(180_000)

const cellOf = (table: string, id: string, column?: string): string => {
  const row = specTable(table).rows.find((one) => one.id === id)
  if (row === undefined) throw new Error(`table ${table} has no row ${id}`)
  return column === undefined ? (row.cells[row.cells.length - 1] ?? '') : (row.by[column] ?? '')
}

const numberIn = (cell: string): number => {
  const value = Number(/-?\d+(?:\.\d+)?/.exec(bare(cell).replace(/`/g, ''))?.[0] ?? '')
  if (!Number.isFinite(value)) throw new Error(`no number in ${JSON.stringify(cell)}`)
  return value
}

// Spec: T-215, S-70
const STEP_PX: Readonly<Record<string, number>> = {
  small: numberIn(cellOf('T-215', 'S-121', '値')),
  medium: numberIn(cellOf('T-215', 'S-122', '値')),
  large: numberIn(cellOf('T-215', 'S-123', '値')),
}
// Spec: S-3
const RULER_TIMES = Number(/×\s*([\d.]+)/.exec(cellOf('T-201', 'S-3', '既定値'))?.[1] ?? '')

const drawnRatio = (displayScale: number): number => displayRatioAt(displayScale)

/** @purity non-pure */
async function rulerFontPx(page: Page): Promise<number> {
  return page.evaluate(() => Number(document.querySelector('[data-figure^="ruler-"][data-figure*="-label-"]')?.getAttribute('font-size') ?? 'NaN'))
}

/** @purity non-pure */
async function setDisplay(page: Page, set: Record<string, unknown>): Promise<void> {
  await applied(page, [{ type: 'editDocumentSettings', set }], `the document settings are ${JSON.stringify(set)}`)
  await settle(page)
}

/** @purity non-pure */
async function colorScheme(page: Page): Promise<string> {
  return page.evaluate(() => getComputedStyle(document.documentElement).colorScheme)
}

test.describe('T-700 -- the premises read from the manuscript', () => {
  test('T-215 holds three steps and S-3 multiplies them by a number', () => {
    expect(Object.values(STEP_PX).every((one) => one > 0)).toBe(true)
    expect(RULER_TIMES).toBeGreaterThan(1)
  })
})

// Spec: IMPS-1200, IMPS-1227
test('IMPS-1200 / IMPS-1227: the time ruler draws the T-215 step times S-3 times the drawn ratio, scaled once', async ({ page }) => {
  await opened(page)
  await documentWithTask(page, 'Basic design')
  const seen: string[] = []
  const expected: string[] = []
  for (const displayScale of [0.5, 1, 2]) {
    for (const preset of ['small', 'medium', 'large']) {
      await setDisplay(page, { displayScaleRatio: displayScale, fontSizePreset: preset })
      seen.push(`${displayScale} ${preset} ${(await rulerFontPx(page)).toFixed(1)}`)
      expected.push(`${displayScale} ${preset} ${(STEP_PX[preset]! * RULER_TIMES * drawnRatio(displayScale)).toFixed(1)}`)
    }
  }
  expect(seen).toEqual(expected)
})

// Spec: IMPS-1224
test('IMPS-1224: doubling the display scale doubles the T-252 dimensions it names and leaves DS-6 and DS-7 alone', async ({ page }) => {
  await opened(page)
  const uid = await documentWithTask(page, 'Basic design')
  const plan = await figureBox(page, `task-${uid}-plan`)
  await page.mouse.click(plan!.x + plan!.w / 2, plan!.y + plan!.h / 2)
  await settle(page)
  const read = async () => {
    const axis = await dayAxis(page)
    return {
      planHeight: (await figureBox(page, `task-${uid}-plan`))!.h,
      rulerFont: await rulerFontPx(page),
      dayPx: axis.xOf(1) - axis.xOf(0),
      panelWidth: (await elementBox(page, '[data-role="Task Group Panel"]'))!.w,
      headerHeight: (await elementBox(page, '[data-role="App Header"]'))!.h,
      paletteWidth: (await elementBox(page, '[data-role="Command Palette"]'))!.w,
      grabSquare: (await figureBox(page, `task-${uid}-slope-handle`))!.w,
    }
  }
  await setDisplay(page, { displayScaleRatio: 1 })
  const one = await read()
  await setDisplay(page, { displayScaleRatio: 2 })
  const two = await read()
  // Why: DS-1 (S-4, the ruler font), DS-4 (S-1) and DS-9 (S-79) are multiplied; DS-6 (App Header, palette) and DS-7 (grab points) are not.
  expect(two.planHeight / one.planHeight, 'DS-1 S-4').toBeCloseTo(2, 2)
  expect(two.rulerFont / one.rulerFont, 'DS-1 the ruler').toBeCloseTo(2, 2)
  expect(two.dayPx / one.dayPx, 'DS-4 S-1').toBeCloseTo(2, 2)
  expect(two.panelWidth / one.panelWidth, 'DS-9 S-79').toBeCloseTo(2, 2)
  expect(two.headerHeight, 'DS-6 App Header').toBeCloseTo(one.headerHeight, 1)
  expect(two.paletteWidth, 'DS-6 Command Palette').toBeCloseTo(one.paletteWidth, 1)
  expect(two.grabSquare, 'DS-7 a grab point').toBeCloseTo(one.grabSquare, 1)
})

// Spec: IMPS-1225
test('IMPS-1225: pressing IC-105 and IC-104 rewrites no stored dimension and no S-76', async ({ page }) => {
  await opened(page)
  await documentWithTask(page, 'Basic design')
  // Why: Agent API 2.0.0 moves the vertical ratio by verticalZoomTo (CM-119), not by editDocumentSettings.
  await applied(page, [{ type: 'verticalZoomTo', targetRatio: 1.3 }], 'the vertical ratio is 1.3')
  await settle(page)
  const stored = (settings: Record<string, any>) => ({
    dayWidthPx: settings['dayWidthPx'],
    verticalZoom: settings['verticalZoom']?.['ratio'],
    taskGroupPanelWidthPx: settings['taskGroupPanelWidthPx'],
  })
  const before = (await readDocument(page)).documentSettings
  expect(before['verticalZoom']?.['ratio'], 'premise: S-76 is not the default').toBe(1.3)
  await press(page, 'IC-105')
  await press(page, 'IC-105')
  const raised = (await readDocument(page)).documentSettings
  expect(raised['displayScaleRatio'], 'premise: IC-105 raised the display scale').not.toBe(before['displayScaleRatio'])
  expect(stored(raised)).toEqual(stored(before))
  await press(page, 'IC-104')
  await press(page, 'IC-104')
  await press(page, 'IC-104')
  expect(stored((await readDocument(page)).documentSettings)).toEqual(stored(before))
})

// Spec: IMPS-1254
test('IMPS-1254: the Task Group Lanes start where the drawn Task Group Panel ends, at every display scale', async ({ page }) => {
  await opened(page)
  await documentWithTask(page, 'Basic design')
  const seen: string[] = []
  const expected: string[] = []
  for (const displayScale of [0.5, 1, 2]) {
    await setDisplay(page, { displayScaleRatio: displayScale })
    const panel = (await elementBox(page, '[data-role="Task Group Panel"]'))!
    const band = await page.evaluate(() => document.querySelector('[data-figure^="task-group-"][data-figure$="-band"]')?.getBoundingClientRect().x ?? NaN)
    seen.push(`${displayScale}: ${Math.round(band)}`)
    expected.push(`${displayScale}: ${Math.round(panel.x + panel.w)}`)
  }
  expect(seen).toEqual(expected)
})

// Spec: IMPS-1207
test('IMPS-1207: a pressed light / dark switch lasts through a dropped document and a new document', async ({ page }) => {
  await opened(page)
  expect(await colorScheme(page), 'premise: the browser tells light').toBe('light')
  await press(page, 'IC-16')
  expect(await colorScheme(page), 'premise: IC-16 switched to dark').toBe('dark')
  await openByDrop(page, 't-700-other.json', taskGroupsDocument({ rows: 3 }))
  expect(await colorScheme(page)).toBe('dark')
  await press(page, 'IC-98')
  if ((await page.locator('[data-role="Confirmation Message"]').count()) > 0) await page.click('[data-role="Confirmation Message"] [data-confirmation-answer="proceed"]')
  await settle(page)
  expect(await colorScheme(page)).toBe('dark')
})

// Spec: IMPS-1213
test('IMPS-1213: the entrance that changes the font size stands in the Command Palette', async ({ page }) => {
  expect(bare(specTable('T-109').rows.find((one) => one.id === 'IC-99')?.cells[0] ?? ''), 'premise: T-109 places IC-99').toBe('Command Palette')
  await opened(page)
  const where = await page.evaluate(() => {
    const entrance = document.querySelector('[data-icon="IC-99"]')
    return { inPalette: entrance?.closest('[data-role="Command Palette"]') !== null, inHeader: entrance?.closest('[data-role="App Header"]') !== null }
  })
  expect(where).toEqual({ inPalette: true, inHeader: false })
  const before = (await readDocument(page)).documentSettings['fontSizePreset']
  await press(page, 'IC-99')
  expect((await readDocument(page)).documentSettings['fontSizePreset'], 'the palette entrance changes the font size').not.toBe(before)
})

// Spec: IMPS-1243
test('IMPS-1243: the display scale field and the font size field are named by the K-125 and K-85 words', async ({ page }) => {
  await opened(page)
  await press(page, 'IC-17')
  const nameOf = (row: string) =>
    page.evaluate((row) => {
      const holder = document.querySelector(`[data-role="Properties Panel"] div[data-field-row="${row}"]`)
      if (holder === null) return null
      const copy = holder.cloneNode(true) as Element
      for (const one of copy.querySelectorAll('select, input, option')) one.remove()
      return (copy.textContent ?? '').trim()
    }, row)
  expect({ displayScale: await nameOf('K-125'), fontSize: await nameOf('K-85') }).toEqual({
    displayScale: bare(cellOf('T-104', 'K-125')),
    fontSize: bare(cellOf('T-104', 'K-85')),
  })
})
