// Spec-only cases of table T-600 on the shipped build: the rows each ruler stage prints, their words and sizes, the hour stride and the zone rows.

import { expect, test, type Page } from '@playwright/test'

import { applied, opened } from './manual-scenarios-stage'
import { openByDrop, settle, specMismatch, VIEWPORT } from '../use-case/uc-harness'
import { scenarioDocument, settingDefault } from '../use-case/uc-scenario-document'

const DOCUMENT = scenarioDocument({
  groups: ['Lane'],
  leftEdgeDay: '2026-11-30',
  dayWidthPx: 40,
  tasks: [{ uid: 1, name: 'Basic design', group: 'Lane', start: '2026-12-07', finish: '2026-12-11' }],
})

interface Label {
  readonly row: string
  readonly text: string
  readonly y: number
  readonly size: number
  readonly family: string
  readonly serial: number
  readonly x: number
}

// Why: a ruler figure is named ruler-<row>-<part>-<serial>; the row names group what one row prints (foot is the band's lower edge).
function rulerLabels(page: Page): Promise<Label[]> {
  return page.evaluate(() =>
    [...document.querySelectorAll('[data-figure^="ruler-"][data-figure*="-label-"]')].map((one) => {
      const [, row, , serial] = /^ruler-(.+?)-(label)-(-?\d+)$/.exec(one.getAttribute('data-figure') ?? '') ?? []
      const style = getComputedStyle(one)
      return { row: row ?? '', text: one.textContent ?? '', y: Number(one.getAttribute('y')), size: parseFloat(style.fontSize), family: style.fontFamily, serial: Number(serial), x: Number(one.getAttribute('x')) }
    }),
  )
}

const rowNamesDrawn = (page: Page): Promise<string[]> =>
  page.evaluate(() => [...new Set([...document.querySelectorAll('[data-figure^="ruler-"]')].map((one) => /^ruler-(.+?)-(label|tick|rule)(-|$)/.exec(one.getAttribute('data-figure') ?? '')?.[1]).filter((one): one is string => one !== undefined && one !== 'foot'))].sort())

// Why: label rows in drawn order, top first, each as the texts it prints.
async function rowsTopDown(page: Page): Promise<string[][]> {
  const labels = await rulerLabels(page)
  const ys = [...new Set(labels.map((one) => one.y))].sort((a, b) => a - b)
  return ys.map((y) => labels.filter((one) => one.y === y).map((one) => one.text))
}

async function atDayWidth(page: Page, dayWidthPx: number, isTimeOfDayVisible = false): Promise<void> {
  await applied(page, [{ type: 'editDocumentSettings', set: { dayWidthPx, isTimeOfDayVisible } }], `the day is ${dayWidthPx} px wide`)
  await settle(page)
}

async function openedWithDocument(page: Page): Promise<void> {
  await page.setViewportSize(VIEWPORT)
  await opened(page)
  await openByDrop(page, 'ruler.json', DOCUMENT)
}

// Why: day widths that land in each stage of T-238 by the S-83 to S-85 thresholds at the default font (IMPS-706).
const STAGES = [
  { id: 'TM-1', dayWidthPx: 0.3, rows: 1 },
  { id: 'TM-2', dayWidthPx: 1.2, rows: 2 },
  { id: 'TM-3', dayWidthPx: 8, rows: 2 },
  { id: 'TM-4', dayWidthPx: 40, rows: 3 },
] as const

test.describe('T-600 -- the rows of the Time Ruler on the shipped build', () => {
  test.setTimeout(180_000)

  // Spec: IMPS-708
  test('IMPS-708: a stage draws exactly the rows T-238 prints, with no tick, rule or empty label for a row it does not print', async ({ page }) => {
    await openedWithDocument(page)
    for (const stage of STAGES) {
      await atDayWidth(page, stage.dayWidthPx)
      expect(await rowNamesDrawn(page), `${stage.id} draws ${stage.rows} rows`).toHaveLength(stage.rows)
      const rows = await rowsTopDown(page)
      expect(rows, `${stage.id} prints ${stage.rows} label rows`).toHaveLength(stage.rows)
      expect(rows.flat().filter((text) => text.trim() === ''), `${stage.id} prints no empty label`).toEqual([])
    }
  })

  // Spec: IMPS-709
  test('IMPS-709: only TM-3 and TM-4 fold year and month into yyyy-mm; TM-2 prints yyyy over m', async ({ page }) => {
    await openedWithDocument(page)
    await atDayWidth(page, 1.2)
    const month = await rowsTopDown(page)
    expect(month[0]!.every((text) => /^\d{4}$/.test(text)), `TM-2 row 1: ${month[0]}`).toBe(true)
    expect(month[1]!.every((text) => /^\d{1,2}$/.test(text)), `TM-2 row 2: ${month[1]}`).toBe(true)
    for (const dayWidthPx of [8, 40]) {
      await atDayWidth(page, dayWidthPx)
      const first = (await rowsTopDown(page))[0]!
      expect(first.every((text) => /^\d{4}-\d{2}$/.test(text)), `row 1 at ${dayWidthPx} px: ${first}`).toBe(true)
    }
  })

  // Spec: IMPS-710
  test('IMPS-710: no stage writes a month as a word, and the week row writes no weekday', async ({ page }) => {
    await openedWithDocument(page)
    for (const stage of STAGES) {
      await atDayWidth(page, stage.dayWidthPx)
      const rows = await rowsTopDown(page)
      const numeric = stage.id === 'TM-4' ? rows.slice(0, 2) : rows
      expect(numeric.flat().filter((text) => !/^[\d-]+$/.test(text)), `${stage.id} prints numbers only`).toEqual([])
    }
  })

  // Spec: IMPS-711
  test('IMPS-711: the TM-4 weekday row is S-219 times the size of the other rows, in the same font family', async ({ page }) => {
    await openedWithDocument(page)
    await atDayWidth(page, 40)
    const labels = await rulerLabels(page)
    const rows = [...new Set(labels.map((one) => one.y))].sort((a, b) => a - b)
    const of = (index: number): Label => labels.find((one) => one.y === rows[index])!
    expect(of(2).size / of(1).size).toBeCloseTo(parseFloat(settingDefault('T-206', 'S-219')), 2)
    expect(of(2).family).toBe(of(1).family)
    expect(of(0).size).toBe(of(1).size)
  })

  // Spec: IMPS-712
  test('IMPS-712: the hour stride is the finest of 1, 2 and 3 hours whose width holds a two-digit label', async ({ page }) => {
    // Temporary: at 15.00 px an hour under 13.13 px type the ruler strides 1 hour where F + S-135 = 15.13 px asks for 2 (DFC-3848). Until: DFC-3848 is fixed.
    specMismatch('DFC-3848: at 15.00 px an hour under 13.13 px type the code strides 1 hour; F + S-135 = 15.13 px asks for 2')
    await openedWithDocument(page)
    // Why: the width of a two-digit label by the S-83 note at 12 px type: 2 units x S-8 x S-30 + S-135, read at the effective size.
    const twoDigits = 2 * Number(settingDefault('T-201', 'S-8')) * parseFloat(settingDefault('T-201', 'S-30')) + parseFloat(settingDefault('T-201', 'S-135'))
    const seen: string[] = []
    const wrong: string[] = []
    for (const dayWidthPx of [340, 360, 380, 450]) {
      await atDayWidth(page, dayWidthPx, true)
      const hours = (await rulerLabels(page)).filter((one) => one.row === 'hour').sort((a, b) => a.serial - b.serial)
      expect(hours.length, `premise: ${dayWidthPx} px is the hour stage`).toBeGreaterThan(2)
      const stride = (hours[1]!.serial - hours[0]!.serial) / 60
      const hourPx = await page.evaluate(() => {
        const ticks = [...document.querySelectorAll('[data-figure^="ruler-dateWeekday-tick-"]')].map((one) => Number(one.getAttribute('x1'))).sort((a, b) => a - b)
        return (ticks[1]! - ticks[0]!) / 24
      })
      const normalized = hourPx / (hours[0]!.size / Number(settingDefault('T-201', 'S-8')))
      const expected = [1, 2, 3].find((step) => step * normalized >= twoDigits) ?? 3
      seen.push(`${dayWidthPx}: ${stride}`)
      if (stride !== expected) wrong.push(`${dayWidthPx} px (${hourPx.toFixed(2)} px an hour at ${hours[0]!.size} px type): stride ${stride}, expected ${expected}`)
    }
    expect(seen.length, 'premise: every width was read').toBe(4)
    expect(wrong).toEqual([])
  })

  // Spec: IMPS-714
  test('IMPS-714: a display time zone adds one row a third of the band high, printing its hours or its 0 o\'clock date', async ({ page }) => {
    await openedWithDocument(page)
    const groundHeight = async (): Promise<number> => Number(await page.getAttribute('[data-figure="ruler-ground"]', 'height'))
    await atDayWidth(page, 400, true)
    const band = await groundHeight()
    const before = await rulerLabels(page)
    await applied(page, [{ type: 'editDocumentSettings', set: { additionalTimeZones: [{ utcOffset: '+09:00', zoneNameType: 'standard' }] } }], 'a +09:00 clock is added')
    expect(await groundHeight()).toBeCloseTo(band + band / 3, 1)
    const added = (await rulerLabels(page)).filter((one) => !before.some((old) => old.row === one.row))
    expect(added.length, 'premise: the new row prints labels').toBeGreaterThan(0)
    expect(added.every((one) => /^\d{1,2}$/.test(one.text)), `at the hour stage it prints hours: ${added.map((one) => one.text)}`).toBe(true)
    const midnightUtc = before.filter((one) => one.row === 'hour' && one.text === '0')[0]!
    const zoneAtMidnight = added.find((one) => Math.abs(one.x - midnightUtc.x) < 1)
    expect(zoneAtMidnight?.text, 'UTC 0:00 is 9 o\'clock at +09:00').toBe('9')
    await atDayWidth(page, 40, true)
    const dayStage = (await rulerLabels(page)).filter((one) => !['yearMonth', 'day', 'weekday'].includes(one.row))
    expect(dayStage.length, 'premise: at the day stage the zone row still prints').toBeGreaterThan(0)
    expect(dayStage.every((one) => /^\d{1,2}\/\d{1,2}$/.test(one.text)), `at the day stage it prints m/d: ${dayStage.map((one) => one.text)}`).toBe(true)
  })
})
