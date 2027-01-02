// File: press-a6-palette.test: Press (prebeta 2026-12): ledger rows at jissoku-machi pressed on the shipped build dist/index.html. Spec-only.
import { expect, test, type Page } from '@playwright/test'
import { join } from 'node:path'
import { bare, specTable } from '../../contract/spec-table'
import { readRepoFile } from '../../spec-files'
import { VIEWPORT, drag, icon, launch, nextPaint, openByDrop, openThroughIc1, press, readSample, settle } from '../../use-case/uc-harness'
import { rowOf } from '../sws-case'

test.describe.configure({ mode: 'serial' })

const EN_NAME = '\u78ba\u5b9a\u540d\uff08\u82f1\uff09'
const DEFAULT = '\u65e2\u5b9a'
const VALUE = '\u5024'
const LIGHT = '\u660e\u308b\u3044\u30c6\u30fc\u30de'
const roleOf = (id: string): string => `[data-role="${bare(rowOf(specTable('T-103'), id).by[EN_NAME] ?? '')}"]`
const numberIn = (cell: string): number => Number(/-?\d+(?:\.\d+)?/.exec(bare(cell).replace(/`/g, ''))?.[0] ?? 'NaN')

// Spec: U-26, U-31, U-49, U-54, U-56, U-22, U-24, U-25
const PALETTE = roleOf('U-26')
const HEADER = roleOf('U-31')
const RESOURCE_LIST = roleOf('U-49')
const SAVE_AS = roleOf('U-54')
const OPEN_AS = roleOf('U-56')
const TASK_GROUP_PANEL = roleOf('U-22')
const DIVIDER = roleOf('U-24')
const PROPERTIES = roleOf('U-25')
const UNLOCK = '[data-role="Watermark Unlock"]'
const WATERMARK = '[data-role="Watermark"]'

// Spec: S-135a, S-235, S-143, S-141, S-183, S-100
const BAND_PX = numberIn(rowOf(specTable('T-206'), 'S-135a').by[DEFAULT] ?? '')
const PALETTE_SCALE = numberIn(rowOf(specTable('T-206'), 'S-235').by[DEFAULT] ?? '')
const RULE_SPACE_PX = Number(/\u00d7\s*(\d+)\s*px/.exec(bare(rowOf(specTable('T-206'), 'S-143').by[DEFAULT] ?? ''))?.[1] ?? 'NaN')
const SHAPE_GAP_PX = numberIn(rowOf(specTable('T-206'), 'S-141').by[DEFAULT] ?? '')
const ARMED_FILL = bare(rowOf(specTable('T-236'), 'S-183').by[LIGHT] ?? '').replace(/`/g, '').trim()
const PASSWORD = bare(rowOf(specTable('T-207'), 'S-100').by[VALUE] ?? '').replace(/`/g, '').trim()
const STATE_MINIMIZED = 'minimized'
const MACHINE_INPUTS = readRepoFile(join(process.cwd(), 'docs', 'spec', '_assets', 'tbl-state-machines.md'), 'utf8')
const SUBPIXEL = 0.5

// Spec: FR-038
const WORDS = JSON.parse(readRepoFile(join(process.cwd(), 'docs', 'spec', '_source', 'display-words.json'), 'utf8')) as {
  readonly icons: readonly { readonly specTableRowId: string; readonly label?: { readonly ja: string; readonly en: string } }[]
}

let page: Page

const pressIn = async (within: string, id: string): Promise<void> => {
  await page.mouse.move(VIEWPORT.width / 2, VIEWPORT.height / 2)
  await nextPaint(page)
  await page.click(icon(id, within))
  await settle(page)
}

const clipboard = (): Promise<string[]> => page.evaluate(() => (window as unknown as { __a6Clip: string[] }).__a6Clip)

const hexToRgb = (hex: string): string => `rgb(${[1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16)).join(', ')})`
const backgroundOf = (selector: string): Promise<string> => page.evaluate((s) => getComputedStyle(document.querySelector(s) as Element).backgroundColor, selector)
const attributeOf = (selector: string, name: string): Promise<string | null> => page.evaluate(({ s, n }) => document.querySelector(s)?.getAttribute(n) ?? null, { s: selector, n: name })
const watermarkShown = (): Promise<number> => page.evaluate((s) => document.querySelectorAll(`${s} text`).length, WATERMARK)

const unlockWatermark = async (): Promise<void> => {
  await pressIn(PALETTE, 'IC-41')
  await expect(page.locator(UNLOCK), 'premise: IC-41 asks the unlock password').toHaveCount(1)
  await page.fill(`${UNLOCK} input[type="password"]`, PASSWORD)
  await page.click(`${UNLOCK} [data-confirmation-answer="proceed"]`)
  await settle(page)
}

// Spec: OP-16, IC-52
const closeOpenAs = async (): Promise<void> => {
  await page.click(icon('IC-52', OPEN_AS))
  await settle(page)
  await expect(page.locator(OPEN_AS), 'premise: the cancel row closes U-56').toHaveCount(0)
}

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage({ viewport: VIEWPORT, locale: 'en-US' })
  await page.addInitScript(() => {
    const held: string[] = []
    ;(window as unknown as { __a6Clip: string[] }).__a6Clip = held
    // Why: a driven browser has no OS clipboard to read back; the page's own hand-over is kept instead (CHN-9).
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (text: string) => void held.push(text), write: async () => undefined, readText: async () => '' } })
  })
  await launch(page)
})
test.afterAll(async () => {
  await page.close()
})

// Spec: IMPS-1823, IMPS-1852, S-135a, S-143, S-141
test('DFC-3849 (1): the palette band is S-135a x S-235 high, the rule between groups has S-143 x S-235 around it, the entrance frame S-141 x S-235 inside', async () => {
  const measured = await page.evaluate((palette) => {
    const band = document.querySelector(`${palette} [data-icon="IC-53"]`)?.getBoundingClientRect().height ?? 0
    const spaces: number[][] = []
    for (const group of document.querySelectorAll(`${palette} [data-role="Palette Groups"]`)) {
      const rule = group.nextElementSibling
      const next = rule?.nextElementSibling
      if (!rule || !next) continue
      const g = group.getBoundingClientRect()
      const l = rule.getBoundingClientRect()
      const n = next.getBoundingClientRect()
      spaces.push([l.top - g.bottom, n.top - l.bottom])
    }
    const gaps: number[] = []
    for (const button of document.querySelectorAll(`${palette} [data-role="Palette Commands"] button[data-icon]`)) {
      const shape = button.querySelector('svg')?.getBoundingClientRect()
      if (!shape) continue
      const r = button.getBoundingClientRect()
      const s = getComputedStyle(button)
      gaps.push(shape.top - (r.top + parseFloat(s.borderTopWidth)), r.bottom - parseFloat(s.borderBottomWidth) - shape.bottom, shape.left - (r.left + parseFloat(s.borderLeftWidth)), r.right - parseFloat(s.borderRightWidth) - shape.right)
    }
    return { band, spaces, gaps }
  }, PALETTE)
  expect(Math.abs(measured.band - BAND_PX * PALETTE_SCALE), `IMPS-1823: band ${measured.band}`).toBeLessThanOrEqual(SUBPIXEL)
  expect(measured.spaces.length, 'premise: rules stand between groups').toBeGreaterThan(0)
  for (const pair of measured.spaces) for (const space of pair) expect(Math.abs(space - RULE_SPACE_PX * PALETTE_SCALE), `IMPS-1852: space ${space}`).toBeLessThanOrEqual(SUBPIXEL)
  const narrowest = Math.min(...measured.gaps)
  expect(narrowest, 'IMPS-1852: S-141 x S-235 at least').toBeGreaterThanOrEqual(SHAPE_GAP_PX * PALETTE_SCALE - 0.1)
  test.info().annotations.push({ type: 'measured', description: `band ${measured.band.toFixed(2)} px (want ${(BAND_PX * PALETTE_SCALE).toFixed(2)}); rule spaces ${[...new Set(measured.spaces.flat().map((n) => n.toFixed(2)))].join('/')} px (want ${(RULE_SPACE_PX * PALETTE_SCALE).toFixed(2)}); narrowest shape gap ${narrowest.toFixed(2)} px over ${measured.gaps.length / 4} entrances (want >= ${(SHAPE_GAP_PX * PALETTE_SCALE).toFixed(2)})` })
})

// Spec: IMPS-1780, FR-052
test('DFC-3849 (2): with the Properties Panel open, the task group panel pulled wide stops short of it and the lanes keep a width', async () => {
  await press(page, 'IC-17')
  await expect(page.locator(PROPERTIES), 'premise: IC-17 opens the Properties Panel').toHaveCount(1)
  const divider = await page.locator(`${DIVIDER}[data-panel="taskGroupPanel"]`).boundingBox()
  if (divider === null) throw new Error('premise: the Panel Divider is on the screen')
  await drag(page, { x: divider.x + divider.width / 2, y: divider.y + 300 }, { x: VIEWPORT.width - 5, y: divider.y + 300 })
  const read = await page.evaluate(({ tgp, props }) => {
    const a = document.querySelector(tgp)?.getBoundingClientRect()
    const b = document.querySelector(props)?.getBoundingClientRect()
    return { panelRight: a?.right ?? 0, propertiesLeft: b?.left ?? 0 }
  }, { tgp: TASK_GROUP_PANEL, props: PROPERTIES })
  try {
    expect(read.panelRight, 'IMPS-1780: the two panels do not overlap').toBeLessThanOrEqual(read.propertiesLeft + SUBPIXEL)
    expect(read.propertiesLeft - read.panelRight, 'IMPS-1780: the lanes keep a width between them').toBeGreaterThan(0)
  } finally {
    await page.keyboard.press('Control+z')
    await settle(page)
    await press(page, 'IC-52', PROPERTIES)
  }
  test.info().annotations.push({ type: 'measured', description: `divider pulled to x=${VIEWPORT.width - 5}: task group panel right ${read.panelRight.toFixed(1)}, Properties Panel left ${read.propertiesLeft.toFixed(1)}` })
})

// Spec: GR-19, UZ-5, UZ-8
test('DFC-1001: the palette band carried up over the App Header stays grabbable and comes back down', async () => {
  const band = await page.locator(`${PALETTE} [data-icon="IC-53"]`).boundingBox()
  const header = await page.locator(HEADER).boundingBox()
  if (band === null || header === null) throw new Error('premise: the band and the App Header are on the screen')
  const grip = { x: band.x + 30, y: band.y + band.height / 2 }
  const up = band.y + band.height / 2 - (header.y + header.height / 2)
  await drag(page, grip, { x: grip.x, y: grip.y - up })
  const over = await page.locator(`${PALETTE} [data-icon="IC-53"]`).boundingBox()
  if (over === null) throw new Error('premise: the band is still drawn')
  const center = { x: over.x + 30, y: over.y + over.height / 2 }
  expect(center.y, 'premise: the band now lies inside the App Header').toBeLessThan(header.y + header.height)
  const front = await page.evaluate(({ at, palette }) => document.elementFromPoint(at.x, at.y)?.closest(palette) !== null, { at: center, palette: PALETTE })
  expect(front, 'GR-19 / UZ-5: the band is the front over the App Header').toBe(true)
  await drag(page, center, { x: center.x, y: center.y + up })
  const back = await page.locator(`${PALETTE} [data-icon="IC-53"]`).boundingBox()
  expect(Math.abs((back?.y ?? 0) - band.y), 'GR-19: the band was grabbed again and carried back').toBeLessThanOrEqual(1)
  test.info().annotations.push({ type: 'measured', description: `band top ${band.y.toFixed(1)} -> ${over.y.toFixed(1)} (App Header 0..${(header.y + header.height).toFixed(1)}); front at the band center is the palette: ${front}; carried back to ${back?.y.toFixed(1)}` })
})

// Spec: FR-053, IMPS-820, IC-76
test('DFC-785: while recording, the minimized band carries IC-76 pressed left of the grip; pressing it stops the record and it leaves', async () => {
  await pressIn(PALETTE, 'IC-75')
  expect(await page.locator(`${PALETTE} [data-icon="IC-53"] [data-icon="IC-76"]`).count(), 'FR-053: not recording, the band carries no IC-76').toBe(0)
  await pressIn(PALETTE, 'IC-75')
  await pressIn(PALETTE, 'IC-76')
  await pressIn(PALETTE, 'IC-75')
  const onBand = `${PALETTE} [data-icon="IC-53"] [data-icon="IC-76"]`
  await expect(page.locator(onBand), 'FR-053: IC-76 is on the minimized band').toHaveCount(1)
  const geometry = await page.evaluate((palette) => {
    const bandEl = document.querySelector(`${palette} [data-icon="IC-53"]`) as Element
    const grip = [...bandEl.children].find((one) => one.tagName.toLowerCase() === 'svg')?.getBoundingClientRect()
    const rec = bandEl.querySelector('[data-icon="IC-76"]')
    return { recRight: rec?.getBoundingClientRect().right ?? 0, gripLeft: grip?.left ?? 0, pressed: rec?.getAttribute('data-pressed') ?? '' }
  }, PALETTE)
  expect(geometry.pressed, 'FR-053: pressed').toBe('true')
  expect(geometry.recRight, 'FR-053: left of the grip mark').toBeLessThanOrEqual(geometry.gripLeft + SUBPIXEL)
  const before = (await clipboard()).length
  await pressIn(PALETTE, 'IC-76')
  await expect(page.locator(onBand), 'FR-053: stopped, IC-76 leaves the band').toHaveCount(0)
  const record = (await clipboard()).slice(before).join('\n')
  expect(record, 'IMPS-821: the record ends with the stop line').toMatch(/stopped entrance=IC-76\s*$/)
  await pressIn(PALETTE, 'IC-75')
  test.info().annotations.push({ type: 'measured', description: `minimized and recording: IC-76 on the band, data-pressed=${geometry.pressed}, right ${geometry.recRight.toFixed(1)} <= grip left ${geometry.gripLeft.toFixed(1)}; pressed again: gone from the band, record handed over (${record.split('\n').length} lines)` })
})

// Spec: FR-102, T-280, IMPS-821, IMPS-823
test('DFC-707: a hidden palette is never recorded as minimized, and shown again it comes back expanded', async () => {
  const before = (await clipboard()).length
  await pressIn(PALETTE, 'IC-76')
  await pressIn(PALETTE, 'IC-75')
  await page.mouse.move(VIEWPORT.width / 2, VIEWPORT.height / 2)
  await page.keyboard.press('p')
  await settle(page)
  expect(await page.locator(PALETTE).count(), 'premise: P hides the palette (SK-14)').toBe(0)
  await page.mouse.move(VIEWPORT.width / 2 - 40, VIEWPORT.height / 2 + 20)
  await settle(page)
  await page.keyboard.press('p')
  await settle(page)
  const expanded = await page.locator(`${PALETTE} [data-role="Palette Commands"]`).count()
  expect(expanded, 'T-280: hidden holds no child state, so the palette comes back expanded').toBeGreaterThan(0)
  await pressIn(PALETTE, 'IC-76')
  const record = (await clipboard()).slice(before).join('\n')
  const rows = record.split('\n').map((line) => line.split('\t'))
  const keys = rows.map((row, at) => (row[2] === 'in.key' ? at : -1)).filter((at) => at >= 0)
  expect(keys.length, `premise: the two P presses are in the record\n${record}`).toBeGreaterThanOrEqual(2)
  const flagOf = (row: string[]): string => new RegExp(`(?:^| )${STATE_MINIMIZED}=(\\w+)`).exec(row[3] ?? '')?.[1] ?? ''
  const frames = (from: number, to: number): string[] => rows.slice(from, to).filter((row) => row[2] === 'frame').map(flagOf)
  const whileMinimized = frames(0, keys[0] ?? 0)
  const whileHidden = frames((keys[0] ?? 0) + 1, keys[1] ?? 0)
  expect(whileMinimized, 'premise: the frames while minimized say so').toContain('true')
  expect(whileHidden.length, 'premise: frames were drawn while hidden').toBeGreaterThan(0)
  expect(whileHidden, 'T-280 hidden: no frame while hidden reads minimized=true').not.toContain('true')
  test.info().annotations.push({ type: 'measured', description: `frames before the first P: ${JSON.stringify(whileMinimized)}; frames between the two P presses: ${JSON.stringify(whileHidden)}; shown again expanded: ${expanded > 0}. The field name is T-280's state name "${STATE_MINIMIZED}" (T-263 names no spelling)` })
})

// Spec: FR-029, EN-5, S-183, S-144, IC-41
test('DFC-724: IC-41 is filled with S-183 while the watermark shows, unfilled once it is hidden, filled again when it comes back', async () => {
  const entry = `${PALETTE} [data-icon="IC-41"]`
  expect(await watermarkShown(), 'premise: the watermark shows at start').toBeGreaterThan(0)
  const shownFill = await backgroundOf(entry)
  expect(shownFill, 'EN-5: S-183 while shown').toBe(hexToRgb(ARMED_FILL))
  await unlockWatermark()
  expect(await watermarkShown(), 'premise: the watermark is hidden').toBe(0)
  const hiddenFill = await backgroundOf(entry)
  expect(hiddenFill, 'EN-5: not filled while hidden').not.toBe(hexToRgb(ARMED_FILL))
  await pressIn(PALETTE, 'IC-41')
  await expect(page.locator(UNLOCK), 'FR-020: showing it again asks nothing').toHaveCount(0)
  expect(await watermarkShown(), 'premise: the watermark is back').toBeGreaterThan(0)
  const backFill = await backgroundOf(entry)
  expect(backFill, 'EN-5: filled again').toBe(hexToRgb(ARMED_FILL))
  test.info().annotations.push({ type: 'measured', description: `IC-41 fill: shown ${shownFill}, hidden ${hiddenFill}, shown again ${backFill}; S-183 ${hexToRgb(ARMED_FILL)}` })
})

// Spec: FR-029, T-280, RS-27, IC-41
test('DFC-2260: while the Open As Dialog awaits, IC-41 is faint with the watermark shown and pressing it changes nothing; with the watermark hidden it is not faint', async () => {
  const name = 'Three-Year Product Plan.json'
  const surfaceEntrances = (MACHINE_INPUTS.split(/\r?\n/).find((line) => line.startsWith('| `screen/surfaceEntryPressed` |')) ?? '').split('|')[2] ?? ''
  expect(surfaceEntrances, 'premise: T-280 names the surface entrances').toContain('IC-2')
  await openThroughIc1(page, name, readSample(name), null)
  await expect(page.locator(OPEN_AS), 'premise: U-56 awaits').toHaveCount(1)
  const resource = await attributeOf(`${PALETTE} [data-icon="IC-62"]`, 'data-enabled')
  const watermark = await attributeOf(`${PALETTE} [data-icon="IC-41"]`, 'data-enabled')
  expect(watermark, 'FR-029: IC-41 faint while the watermark shows').toBe('false')
  await page.click(icon('IC-41', PALETTE), { force: true })
  await settle(page)
  const afterWatermark = { openAs: await page.locator(OPEN_AS).count(), unlock: await page.locator(UNLOCK).count() }
  expect(afterWatermark, 'T-280 watermarkEntryPressed x open (U-56): RS-27, U-56 stays, no U-60').toEqual({ openAs: 1, unlock: 0 })
  const afterResource = 'not pressed'
  const notificationWhileOpen = await page.evaluate(() => document.querySelector('[data-role="Notification Area"]')?.textContent?.trim() ?? '')
  await closeOpenAs()
  await unlockWatermark()
  await openThroughIc1(page, name, readSample(name), null)
  const watermarkHidden = await attributeOf(`${PALETTE} [data-icon="IC-41"]`, 'data-enabled')
  expect(watermarkHidden, 'FR-029: with the watermark hidden IC-41 can still show it, so it is not faint').toBe('true')
  await closeOpenAs()
  const closed = [await attributeOf(`${PALETTE} [data-icon="IC-62"]`, 'data-enabled'), await attributeOf(`${PALETTE} [data-icon="IC-41"]`, 'data-enabled')]
  expect(closed, 'FR-029: nothing open, neither is faint').toEqual(['true', 'true'])
  await pressIn(PALETTE, 'IC-41')
  test.info().annotations.push({ type: 'measured', description: `U-56 open, watermark shown: IC-41 enabled=${watermark}, pressed: ${JSON.stringify(afterWatermark)}; IC-62 enabled=${resource} (${afterResource}) (T-280 surface entrances today: ${surfaceEntrances.trim()}; the Resource List U-49 is a T-335 window, so the ledger's IC-62 half no longer stands); watermark hidden: IC-41 enabled=${watermarkHidden}; closed: ${closed.join('/')}; notification standing while U-56 waited: ${JSON.stringify(notificationWhileOpen)}; U-56 closed with its own IC-52 (OP-16 row 5). Difference Review Dialog (U-61) not pressed` })
})

// Spec: T-280, S-99g, SK-12, IC-41
test('DFC-705: an open surface is replaced by the surface of another entrance, and the same entrance again changes nothing', async () => {
  expect(await watermarkShown(), 'premise: the watermark shows').toBeGreaterThan(0)
  await page.mouse.move(VIEWPORT.width / 2, VIEWPORT.height / 2)
  await page.keyboard.press('Control+Shift+E')
  await settle(page)
  await expect(page.locator(SAVE_AS), 'premise: SK-12 opens the Save As Dialog').toHaveCount(1)
  await page.keyboard.press('Control+Shift+E')
  await settle(page)
  const again = await page.locator(SAVE_AS).count()
  expect(again, 'T-280: the same surface again changes nothing').toBe(1)
  await page.click(icon('IC-41', PALETTE))
  await settle(page)
  const replaced = { saveAs: await page.locator(SAVE_AS).count(), unlock: await page.locator(UNLOCK).count() }
  expect(replaced, 'T-280 watermarkEntryPressed x open: U-54 is replaced by U-60').toEqual({ saveAs: 0, unlock: 1 })
  // Why: a level above the open surface can take the Esc (IN-4); Cancel closes U-60, which would cover the next case.
  await page.click(`${UNLOCK} [data-confirmation-answer="cancel"]`)
  await settle(page)
  await expect(page.locator(UNLOCK), 'Cancel closes the Watermark Unlock (U-60)').toHaveCount(0)
  test.info().annotations.push({ type: 'measured', description: `Save As Dialog open, Ctrl+Shift+E again: ${again} surface; IC-41 pressed: Save As Dialog ${replaced.saveAs}, Watermark Unlock ${replaced.unlock}. The ledger's roster step is not a surface today (U-49 is a T-335 window)` })
})

// Spec: F-019, IC-99, IC-127
test('DFC-1346: IC-99 and IC-127 draw the same Aa glyph of figure F-019', async () => {
  const figure = readRepoFile(join(process.cwd(), 'docs', 'spec', '_assets', 'fig-icons.svg'), 'utf8')
  const glyphOf = (id: string): string[] => {
    const before = figure.split(`>${id}</text>`)[0] ?? ''
    const group = before.slice(before.lastIndexOf('<g '))
    return [...group.matchAll(/<(path|circle|rect|line|polyline|polygon)\b([^>]*)\/?>/g)].map((m) => `${m[1]} ${[...(m[2] ?? '').matchAll(/\b(d|cx|cy|r|x|y|width|height|points|x1|y1|x2|y2)="([^"]*)"/g)].map((a) => `${a[1]}=${a[2]}`).join(' ')}`)
  }
  await pressIn(PALETTE, 'IC-62')
  await expect(page.locator(RESOURCE_LIST), 'premise: IC-62 opens the Resource List').toHaveCount(1)
  const drawn = await page.evaluate(({ palette, list }) => {
    const read = (selector: string): string[] => {
      const svg = document.querySelector(`${selector} svg`)
      if (!svg) return []
      return [...svg.querySelectorAll('path, circle, rect, line, polyline, polygon')].map((one) => {
        const names = ['d', 'cx', 'cy', 'r', 'x', 'y', 'width', 'height', 'points', 'x1', 'y1', 'x2', 'y2']
        return `${one.tagName.toLowerCase()} ${names.filter((n) => one.hasAttribute(n)).map((n) => `${n}=${one.getAttribute(n)}`).join(' ')}`
      })
    }
    return { ic99: read(`${palette} [data-icon="IC-99"]`), ic127: read(`${list} [data-icon="IC-127"]`) }
  }, { palette: PALETTE, list: RESOURCE_LIST })
  expect(drawn.ic99, 'F-019: IC-99').toEqual(glyphOf('IC-99'))
  expect(drawn.ic127, 'F-019: IC-127').toEqual(glyphOf('IC-127'))
  expect(drawn.ic99, 'CR-627: the same Aa').toEqual(drawn.ic127)
  test.info().annotations.push({ type: 'measured', description: `IC-99 ${JSON.stringify(drawn.ic99)}; IC-127 ${JSON.stringify(drawn.ic127)}` })
})

// Spec: IC-127, IC-99, T-109
test('DFC-1881: the IC-127 entrance is named Font Size, the same name as IC-99', async () => {
  const label = (id: string): string => WORDS.icons.find((one) => one.specTableRowId === id)?.label?.en ?? ''
  const named = await attributeOf(`${RESOURCE_LIST} [data-icon="IC-127"]`, 'aria-label')
  const palette = await attributeOf(`${PALETTE} [data-icon="IC-99"]`, 'aria-label')
  expect(named, 'T-109 IC-127 label').toBe(label('IC-127'))
  expect(named, 'the same name as IC-99').toBe(palette)
  await pressIn(RESOURCE_LIST, 'IC-52')
  test.info().annotations.push({ type: 'measured', description: `IC-127 aria-label ${JSON.stringify(named)}, IC-99 aria-label ${JSON.stringify(palette)}` })
})

// Spec: FR-095, SK-25, IC-98, T-342, IMPS-1054
test('DFC-1322: N and IC-98 start an empty document with no task; with nothing unsaved no question stands', async () => {
  const tasksDrawn = (): Promise<number> => page.evaluate(() => document.querySelectorAll('[data-figure$="-plan"]').length)
  const groupRows = (): Promise<number> => page.evaluate(() => new Set([...document.querySelectorAll('[data-role="Task Group Title Tree"] [data-group-id]')].map((one) => one.getAttribute('data-group-id'))).size)
  expect(await tasksDrawn(), 'premise: the template holds tasks').toBeGreaterThan(0)
  await page.mouse.move(VIEWPORT.width / 2, VIEWPORT.height / 2)
  await page.keyboard.press('n')
  await settle(page)
  const afterKey = { question: await page.locator('[data-role="Confirmation Message"]').count(), tasks: await tasksDrawn(), groups: await groupRows() }
  expect(afterKey, 'FR-095 / T-342: empty, one task group, IMPS-1054 asks nothing').toEqual({ question: 0, tasks: 0, groups: 1 })
  const name = 'Three-Year Product Plan.json'
  await openByDrop(page, name, readSample(name))
  expect(await tasksDrawn(), 'premise: a document with tasks again').toBeGreaterThan(0)
  await press(page, 'IC-98')
  const afterEntrance = { question: await page.locator('[data-role="Confirmation Message"]').count(), tasks: await tasksDrawn(), groups: await groupRows() }
  expect(afterEntrance, 'FR-095: IC-98 takes the same road').toEqual({ question: 0, tasks: 0, groups: 1 })
  test.info().annotations.push({ type: 'measured', description: `N: ${JSON.stringify(afterKey)}; IC-98 after reopening the sample: ${JSON.stringify(afterEntrance)}` })
})
