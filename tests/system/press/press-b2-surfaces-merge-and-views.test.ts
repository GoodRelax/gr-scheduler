// File: press-b2-surfaces-merge-and-views.test: Press batch B2 on the shipped dist/index.html: the save and open surfaces (FR-096, OP-16, WB-10), help, merges, newer files, constants, table views.

import { expect, test, type Page } from '@playwright/test'
import { join } from 'node:path'
import { readRepoFile } from '../../spec-files'
import { dismissImportReport } from '../import-report'
import { minorAfter } from '../../fixtures/grs-json-version'
import { bare, specTable } from '../../contract/spec-table'
import { APP_URL, HOST_STUB, VIEWPORT, answerConfirmation, enableAgentApi, icon, nextPaint, openByDrop, passImportLimitations, press, proceedThroughQuestions, readDocument, readSample, savedFiles, settle } from '../../use-case/uc-harness'

type Words = { readonly ja: string; readonly en: string }
const WORDS = JSON.parse(readRepoFile(join(process.cwd(), 'docs', 'spec', '_source', 'display-words.json'), 'utf8')) as {
  readonly icons: readonly { readonly specTableRowId: string; readonly hint?: Words }[]
  readonly surfaces: readonly { readonly name: string; readonly heading: Words }[]
  readonly openChooser: readonly { readonly part: string; readonly text: Words }[]
  readonly reasons: readonly { readonly specTableRowId: string; readonly text: Words }[]
  readonly helpBlockNotes: readonly { readonly block: string; readonly text: Words }[]
  readonly defaultNames?: unknown
}

const hintOf = (id: string): string => WORDS.icons.find((one) => one.specTableRowId === id)?.hint?.en ?? `(no hint for ${id})`
const headingOf = (name: string): string => WORDS.surfaces.find((one) => one.name === name)?.heading.en ?? `(no heading for ${name})`
const openChooserWord = (part: string): string => WORDS.openChooser.find((one) => one.part === part)?.text.en ?? `(no word ${part})`
const reasonOf = (id: string): string => WORDS.reasons.find((one) => one.specTableRowId === id)?.text.en ?? `(no words for ${id})`

const CANVAS = '[data-role="Schedule Canvas"]'
const SAVE_AS = '[data-role="Save As Dialog"]'
const OPEN_AS = '[data-role="Open As Dialog"]'
const HELP = '[data-role="Help Window"]'
const REVIEW = '[data-role="Difference Review Dialog"]'
const NOTIFICATIONS = '[data-role="Notification Area"]'
const IMPORT_REPORT = '[data-role="Import Report Dialog"]'
const CONFIRMATION = '[data-role="Confirmation Message"]'
const TOOLTIP = '[data-role="Tooltip"]'

const SMALL_XML = readSample('sample-small-website-renewal.en.xml')

// Spec: T-024, IMPS-1033, IMPS-1039
// Why: the column header and its cell value are matched by escape so this file stays ASCII ("IC-2 ni dasu" / "dasu").
const FORMATS_IN_ORDER: readonly string[] = (() => {
  const table = specTable('T-024')
  const column = table.headings.find((one) => one.includes('IC-2')) ?? ''
  return table.rows.filter((row) => bare(row.by[column] ?? '') === '出す').map((row) => row.id)
})()

// Spec: S-517
const S_517_EM = Number(/[\d.]+/.exec(specTable('T-206').rows.find((row) => row.id === 'S-517')?.cells[1] ?? '')?.[0] ?? NaN)

// Spec: S-124, T-212
const S_124_ROW = specTable('T-212').rows.find((row) => row.id === 'S-124')
const S_124_KEY = bare(S_124_ROW?.cells[1] ?? '')
const S_124_MS = Number(/\d+/.exec(S_124_ROW?.cells[2] ?? '')?.[0] ?? NaN)

// Spec: HS-3
const sizeSpelling = (text: string): string => `${(Math.round(new TextEncoder().encode(text).byteLength / 100) / 10).toFixed(1)}[kB]`

interface Rect {
  readonly left: number
  readonly top: number
  readonly right: number
  readonly bottom: number
  readonly width: number
  readonly height: number
}

/** @purity semi-pure-mutable */
const rectOf = (page: Page, selector: string): Promise<Rect | null> =>
  page.evaluate((wanted: string) => {
    const r = document.querySelector(wanted)?.getBoundingClientRect()
    return r === undefined ? null : { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }
  }, selector)

/** @purity non-pure */
async function openPage(page: Page): Promise<void> {
  await page.addInitScript(HOST_STUB)
  await page.goto(APP_URL)
  await page.waitForSelector(CANVAS)
  await settle(page)
  await enableAgentApi(page)
}

/** @purity non-pure */
async function handNextOpen(page: Page, name: string, text: string): Promise<void> {
  await page.evaluate((given: { name: string; text: string }) => {
    ;(window as any).__grsNextOpen = given
  }, { name, text })
}

// Spec: IC-1, OP-3
/** @purity non-pure */
async function openWithIc1(page: Page, name: string, text: string, choice: 'IC-71' | 'IC-72' | 'IC-73'): Promise<void> {
  await handNextOpen(page, name, text)
  await press(page, 'IC-1')
  // Why: an MSPDI open shows U-72 before U-56 (OP-24).
  await passImportLimitations(page)
  await page.waitForSelector(OPEN_AS)
  await page.click(icon(choice, OPEN_AS))
  await page.waitForFunction(
    (selectors: readonly string[]) => document.querySelector(selectors[0]!) === null || document.querySelector(selectors[1]!) !== null,
    [OPEN_AS, `${CONFIRMATION} [data-confirmation-answer="proceed"]`],
  )
  await nextPaint(page)
  await settle(page)
  // Why: QN-22 may come before QN-5 (OP-4).
  await proceedThroughQuestions(page)
}

// Spec: IC-1, FR-360
// Why: a refused file never raises the Open As Dialog, so nothing is waited for but the paint.
/** @purity non-pure */
async function openWithIc1Refused(page: Page, name: string, text: string): Promise<void> {
  await handNextOpen(page, name, text)
  await press(page, 'IC-1')
  await nextPaint(page)
  await settle(page)
  await expect(page.locator(OPEN_AS), `FR-360: ${name} raised the Open As Dialog`).toHaveCount(0)
}

// Spec: SK-11
/** @purity non-pure */
async function saveWithKeys(page: Page): Promise<{ name: string; text: string }> {
  const before = (await savedFiles(page)).length
  await page.mouse.move(VIEWPORT.width / 2, VIEWPORT.height / 2)
  await page.keyboard.press('Control+s')
  await expect.poll(async () => (await savedFiles(page)).length, { message: 'SK-11 wrote a file' }).toBe(before + 1)
  await settle(page)
  return (await savedFiles(page))[before]!
}

// Spec: NT-8
/** @purity non-pure */
async function clearNotifications(page: Page): Promise<void> {
  for (let i = 0; i < 4 && (await page.locator(`${NOTIFICATIONS} button, ${IMPORT_REPORT} button`).count()) > 0; i++) {
    await page.keyboard.press('Escape')
    await settle(page)
  }
}

// Spec: WB-10, GR-24
/** @purity non-pure */
async function dragTitleBand(page: Page, surface: string, dx: number, dy: number): Promise<void> {
  const band = await rectOf(page, `${surface} [data-window-grab]`)
  if (band === null) throw new Error(`${surface} draws no title band`)
  const at = { x: band.left + 8, y: band.top + band.height / 2 }
  await page.mouse.move(at.x, at.y)
  await page.mouse.down()
  await page.mouse.move(at.x + dx / 2, at.y + dy / 2, { steps: 4 })
  await page.mouse.move(at.x + dx, at.y + dy, { steps: 4 })
  await page.mouse.up()
  await settle(page)
}

/** @purity non-pure */
async function dragLowerRightCorner(page: Page, surface: string, dx: number, dy: number): Promise<void> {
  const box = await rectOf(page, surface)
  if (box === null) throw new Error(`${surface} is not shown`)
  const at = { x: box.right - 1, y: box.bottom - 1 }
  await page.mouse.move(at.x, at.y)
  await page.mouse.down()
  await page.mouse.move(at.x + dx, at.y + dy, { steps: 6 })
  await page.mouse.up()
  await settle(page)
}

/** @purity semi-pure-mutable */
async function headingRow(page: Page, surface: string): Promise<{ title: string; icons: string[]; lastIsClose: boolean; closeAtRightEnd: boolean }> {
  return page.evaluate((wanted: string) => {
    const band = document.querySelector(`${wanted} [data-window-grab]`) as HTMLElement
    const icons = Array.from(band.querySelectorAll('[data-icon]')).map((one) => one.getAttribute('data-icon') ?? '')
    const close = band.querySelector('[data-icon="IC-52"]')
    const outer = document.querySelector(wanted)!.getBoundingClientRect()
    const last = Array.from(band.children).filter((one) => (one as HTMLElement).innerText.trim() !== '' || one.querySelector('svg'))
    return {
      title: (band.querySelector('span')?.textContent ?? '').trim(),
      icons,
      lastIsClose: last[last.length - 1] === close,
      closeAtRightEnd: close !== null && Math.abs(outer.right - close.getBoundingClientRect().right) <= 2,
    }
  }, surface)
}

test.describe('B2 the save and open surfaces and the help sentence', () => {
  test.describe.configure({ mode: 'serial' })
  test.setTimeout(90_000)

  let page: Page

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(120_000)
    page = await browser.newPage({ viewport: VIEWPORT, locale: 'en-US' })
    await openPage(page)
    await openByDrop(page, 'small.xml', SMALL_XML)
  })

  test.afterAll(async () => {
    await page.close()
  })

  // Spec: OP-16, U-56, HS-3, AT-3, FR-035, IC-71, IC-72, IC-73, IC-52, WB-10
  test('DFC-1324: the Open As Dialog stacks heading, file (size), document name, IC-71..73 with their hints and a cancel row in one column', async () => {
    await handNextOpen(page, 'small.xml', SMALL_XML)
    await press(page, 'IC-1')
    await passImportLimitations(page)
    await page.waitForSelector(OPEN_AS)
    const heading = await headingRow(page, OPEN_AS)
    expect(heading.title, 'OP-16 (1): the heading word').toBe(headingOf('Open As Dialog'))
    expect(heading.icons, 'WB-10: IC-52 is the only entrance on the title bar').toEqual(['IC-52'])
    expect(heading.closeAtRightEnd, 'WB-10: IC-52 at the right end').toBe(true)
    const rows = await page.evaluate((wanted: string) => {
      const band = document.querySelector(`${wanted} [data-window-grab]`) as HTMLElement
      const body = band.nextElementSibling as HTMLElement
      return Array.from(body.children).map((one) => {
        const r = one.getBoundingClientRect()
        const entrance = one.querySelector('[data-icon]')
        return { text: (one as HTMLElement).innerText.trim(), icon: entrance?.getAttribute('data-icon') ?? '', svg: one.querySelector('svg')?.innerHTML ?? '', top: r.top, bottom: r.bottom }
      })
    }, OPEN_AS)
    const closeSvg = await page.evaluate((wanted: string) => document.querySelector(`${wanted} [data-window-grab] [data-icon="IC-52"] svg`)?.innerHTML ?? '', OPEN_AS)
    expect(rows.length, `OP-16: four kinds of rows below the heading (${rows.map((one) => one.text).join(' / ')})`).toBe(6)
    expect(rows[0]!.text, 'OP-16 (2): the file row').toContain(openChooserWord('file'))
    expect(rows[0]!.text, 'OP-16 (2): the file name').toContain('small.xml')
    expect(rows[0]!.text, 'OP-16 (2) / HS-3: the size read, in parentheses').toContain(`(${sizeSpelling(SMALL_XML)})`)
    expect(rows[1]!.text, 'OP-16 (3): the document name row').toContain(openChooserWord('documentTitle'))
    expect(rows[1]!.text, 'OP-16 (3): AT-3 of the file read').toContain('Corporate Website Renewal Project')
    for (const [index, id] of (['IC-71', 'IC-72', 'IC-73'] as const).entries()) {
      expect(rows[2 + index]!.icon, `OP-16 (4): row ${String(index + 1)} holds ${id}`).toBe(id)
      expect(rows[2 + index]!.text, `OP-16 (4): ${id} carries its EZ-2 hint`).toBe(hintOf(id))
    }
    expect(rows[5]!.text, 'OP-16 (5): the cancel word').toBe(openChooserWord('cancel'))
    expect(rows[5]!.svg, 'OP-16 (5): the same shape as IC-52').toBe(closeSvg)
    for (let i = 1; i < rows.length; i++) expect(rows[i]!.top, `OP-16: row ${String(i + 1)} sits below row ${String(i)}`).toBeGreaterThanOrEqual(rows[i - 1]!.bottom - 0.5)
    await page.locator(OPEN_AS).locator('div', { hasText: openChooserWord('cancel') }).last().locator('button, [data-icon]').first().click()
    await settle(page)
    await expect(page.locator(OPEN_AS), 'OP-16 (5): the cancel row does what IC-52 does').toHaveCount(0)
  })

  // Spec: FR-096, IMPS-1039, IMPS-1040, IMPS-1041, IMPS-1042, IMPS-1044, S-517, WB-10
  test('DFC-1357: the Save As Dialog stacks the five formats in T-024 order, equal in size, S-517 apart, IC-52 at the right of the title bar', async () => {
    await press(page, 'IC-2')
    await page.waitForSelector(SAVE_AS)
    const heading = await headingRow(page, SAVE_AS)
    expect(heading.title, 'IMPS-1044: the heading word').toBe(headingOf('Save As Dialog'))
    expect(heading.icons, 'WB-10: IC-52 only').toEqual(['IC-52'])
    expect(heading.closeAtRightEnd, 'WB-10: IC-52 at the right end').toBe(true)
    const buttons = await page.evaluate((wanted: string) => {
      const all = Array.from(document.querySelectorAll(`${wanted} [data-format]`))
      const font = all[0] ? parseFloat(getComputedStyle(all[0].parentElement as Element).fontSize) : NaN
      return {
        font,
        boxes: all.map((one) => {
          const r = one.getBoundingClientRect()
          return { format: one.getAttribute('data-format') ?? '', left: r.left, top: r.top, bottom: r.bottom, width: r.width, height: r.height }
        }),
      }
    }, SAVE_AS)
    expect(buttons.boxes.map((one) => one.format), 'IMPS-1039: the order of table T-024').toEqual(FORMATS_IN_ORDER)
    const first = buttons.boxes[0]!
    for (const one of buttons.boxes) {
      expect(Math.abs(one.width - first.width), `IMPS-1041: ${one.format} as wide as the others`).toBeLessThanOrEqual(0.5)
      expect(Math.abs(one.height - first.height), `IMPS-1041: ${one.format} as tall as the others`).toBeLessThanOrEqual(0.5)
      expect(Math.abs(one.left - first.left), `IMPS-1040: ${one.format} is not beside another`).toBeLessThanOrEqual(0.5)
    }
    for (let i = 1; i < buttons.boxes.length; i++) {
      const gap = buttons.boxes[i]!.top - buttons.boxes[i - 1]!.bottom
      expect(Math.abs(gap - S_517_EM * buttons.font), `IMPS-1042: the gap above ${buttons.boxes[i]!.format} is S-517 (${String(S_517_EM)} em)`).toBeLessThanOrEqual(1)
    }
    await page.keyboard.press('Escape')
    await settle(page)
  })

  // Spec: WB-10, GR-24, U-54, U-56, IN-4
  test('DFC-1723: the save and open surfaces move by their title band, keep their size at the corner, and close on Esc', async () => {
    for (const [surface, open] of [
      [SAVE_AS, async (): Promise<void> => press(page, 'IC-2')],
      [OPEN_AS, async (): Promise<void> => {
        await handNextOpen(page, 'small.xml', SMALL_XML)
        await press(page, 'IC-1')
        await passImportLimitations(page)
      }],
    ] as const) {
      await open()
      await page.waitForSelector(surface)
      const before = await rectOf(page, surface)
      await dragTitleBand(page, surface, 120, 70)
      const moved = await rectOf(page, surface)
      expect(moved && before && Math.round(moved.left - before.left), `WB-10: ${surface} follows its title band across`).toBe(120)
      expect(moved && before && Math.round(moved.top - before.top), `WB-10: ${surface} follows its title band down`).toBe(70)
      await dragLowerRightCorner(page, surface, 80, 60)
      const after = await rectOf(page, surface)
      expect(after && moved && Math.abs(after.width - moved.width), `WB-10: ${surface} keeps its width`).toBeLessThanOrEqual(0.5)
      expect(after && moved && Math.abs(after.height - moved.height), `WB-10: ${surface} keeps its height`).toBeLessThanOrEqual(0.5)
      await page.keyboard.press('Escape')
      await settle(page)
      await expect(page.locator(surface), `IN-4: Esc closes ${surface}`).toHaveCount(0)
    }
  })

  // Spec: FR-036, T-255
  test('DFC-3395: the help says, under the browser block, that GRS sends the saved file nowhere', async () => {
    await press(page, 'IC-22')
    await page.waitForSelector(HELP)
    const sentence = WORDS.helpBlockNotes.find((one) => one.block === 'browser')?.text.en ?? '(no sentence)'
    expect(await page.locator(HELP).innerText(), 'FR-036: the dictionary sentence is in the help').toContain(sentence)
    await press(page, 'IC-52', HELP)
  })
})

test.describe('B2 merges, newer files and constants', () => {
  test.describe.configure({ mode: 'serial' })
  test.setTimeout(120_000)

  let page: Page
  let smallJson = ''

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(120_000)
    page = await browser.newPage({ viewport: VIEWPORT, locale: 'en-US' })
    await openPage(page)
    await openByDrop(page, 'small.xml', SMALL_XML)
    smallJson = (await saveWithKeys(page)).text
  })

  test.afterAll(async () => {
    await page.close()
  })

  /** @purity semi-pure-mutable */
  const toldLines = async (): Promise<string[]> =>
    (
      await page.evaluate(
        (selectors: readonly string[]) => selectors.map((one) => (document.querySelector(one) as HTMLElement | null)?.innerText ?? '').join('\n'),
        [NOTIFICATIONS, IMPORT_REPORT, REVIEW],
      )
    )
      .split('\n')
      .map((one) => one.trim())
      .filter((one) => one !== '')

  // Spec: FR-056, MG-7, MG-11, MG-14, RS-71, RS-72, RS-73, U-62, IC-95
  test('DFC-1021: a second merge that lacks one task tells RS-71 and RS-72 with counts and names the missing task under RS-73 in the Import Report Dialog', async () => {
    await openByDrop(page, 'small.json', smallJson)
    const full = JSON.parse(smallJson) as { scheduleData: { project: Record<string, any>; tasks: Array<Record<string, any>>; assignments?: Array<Record<string, any>> } }
    // Why: MG-11 names a missing task only when the file says which project it came from.
    full.scheduleData.project.uid = 'DFC-1021'
    const fullJson = JSON.stringify(full)
    const parents = new Set(full.scheduleData.tasks.map((one) => one.parentTaskUid).filter((one) => one !== undefined))
    const missing = [...full.scheduleData.tasks].reverse().find((one) => !parents.has(one.uid))!
    const less = JSON.parse(fullJson) as typeof full
    less.scheduleData.tasks = less.scheduleData.tasks.filter((one) => one.uid !== missing.uid)
    less.scheduleData.assignments = (less.scheduleData.assignments ?? []).filter((one) => one.taskUid !== missing.uid)
    // Why: MG-3 knows the second file's tasks by their origin, so only the first merge asks.
    for (const [name, text, asks] of [['first.json', fullJson, 1], ['second.json', JSON.stringify(less), 0]] as const) {
      await clearNotifications(page)
      await openWithIc1(page, name, text, 'IC-72')
      await expect(page.locator(REVIEW), `premise: the Difference Review Dialog asks about ${name} ${asks} time(s)`).toHaveCount(asks)
      if (asks === 1) await page.click(icon('IC-95', REVIEW))
      await settle(page)
    }
    const lines = await toldLines()
    const countAfter = (words: string): string => lines[lines.indexOf(words) + 1] ?? '(none)'
    expect(lines, 'RS-71 is told').toContain(reasonOf('RS-71'))
    expect(countAfter(reasonOf('RS-71')), 'RS-71: the number of overwritten tasks').toBe(String(less.scheduleData.tasks.length))
    expect(lines, 'RS-72 is told').toContain(reasonOf('RS-72'))
    expect(countAfter(reasonOf('RS-72')), 'RS-72: one task was kept').toBe('1')
    const report = await page.locator(IMPORT_REPORT).innerText()
    expect(report, 'MG-14: RS-73 in the Import Report Dialog').toContain(reasonOf('RS-73'))
    expect(report.slice(report.indexOf(reasonOf('RS-73'))), 'MG-14: the missing task is named under RS-73').toContain(String(missing.name))
    await clearNotifications(page)
  })

  // Spec: FR-073, IMPS-1004, IMPS-1005, FR-360, RS-64
  test('FR-360 (CR-865): a newer file with an unread column is refused with RS-64 before the Open As Dialog, and nothing is asked', async () => {
    const version = await page.evaluate(() => String((window as any).grSchedulerAgentApi.newestKnownGrsJsonVersion))
    const newer = (column: string): string => {
      const document = JSON.parse(smallJson) as { grsJsonVersion: string; scheduleData: { tasks: Array<Record<string, unknown>> } }
      document.grsJsonVersion = minorAfter(version)
      document.scheduleData.tasks[0]![column] = 'carried by this file only'
      return JSON.stringify(document)
    }
    for (const [name, column] of [['newer-a.json', 'columnOnlyInFileA'], ['newer-b.json', 'columnOnlyInFileB']] as const) {
      await clearNotifications(page)
      await openWithIc1Refused(page, name, newer(column))
      expect((await toldLines()).join('\n'), `FR-360: ${name} is refused with RS-64`).toContain(reasonOf('RS-64'))
      await expect(page.locator(REVIEW), `IMPS-1005: nothing is asked about ${name}`).toHaveCount(0)
    }
    await clearNotifications(page)
  })

  // Spec: OP-6, S-124, T-212, EZ-2
  test('DFC-995: a GRS JSON that carries the icon hint wait opens with the tool constant -- the hint comes after S-124, not the file value', async () => {
    expect(S_124_KEY, 'premise: table T-212 names the key of S-124').not.toBe('')
    const slow = JSON.parse(smallJson) as { documentSettings: Record<string, unknown> }
    slow.documentSettings[S_124_KEY] = 10_000
    await openWithIc1(page, 'old-constants.json', JSON.stringify(slow), 'IC-71')
    await clearNotifications(page)
    await page.mouse.move(VIEWPORT.width / 2, VIEWPORT.height / 2)
    await expect.poll(async () => (await page.locator(TOOLTIP).allInnerTexts()).join('').trim(), { message: 'premise: no hint is up' }).toBe('')
    const entrance = await rectOf(page, '[data-icon="IC-2"]')
    if (entrance === null) throw new Error('IC-2 is not drawn')
    await page.mouse.move(entrance.left + entrance.width / 2, entrance.top + entrance.height / 2)
    const started = Date.now()
    await page.waitForFunction(
      (selector: string) => Array.from(document.querySelectorAll(selector)).some((one) => (one.textContent ?? '').trim() !== ''),
      TOOLTIP,
      { timeout: 15_000, polling: 20 },
    )
    const waited = Date.now() - started
    expect(waited, `EZ-2 / OP-6: the hint waited ${String(waited)} ms; S-124 is ${String(S_124_MS)} ms, the file said 10000`).toBeLessThan(S_124_MS + 1_500)
    expect(waited, 'EZ-2: the hint still waits S-124').toBeGreaterThanOrEqual(S_124_MS - 60)
    await page.mouse.move(VIEWPORT.width / 2, VIEWPORT.height / 2)
  })
})

// Spec: S-543, EN-8, TV-12
// Why: the light theme column header is matched by escape so this file stays ASCII.
const FILTER_RED = ((): string => {
  const table = specTable('T-236')
  const column = table.headings.find((one) => one.includes('明るい')) ?? ''
  const hex = /#([0-9a-f]{6})/i.exec(table.rows.find((row) => row.id === 'S-543')?.by[column] ?? '')?.[1] ?? ''
  const at = (from: number): number => parseInt(hex.slice(from, from + 2), 16)
  return `rgb(${String(at(0))}, ${String(at(2))}, ${String(at(4))})`
})()

const RESOURCE_LIST = '[data-role="Resource List"]'
const SEARCH_WINDOW = '[data-role="Search Window"]'
const FILTER_BAND = '[data-role="Filtered by Checks Bar"]'

test.describe('B2 the table views saved and restored', () => {
  test.describe.configure({ mode: 'serial' })
  test.setTimeout(150_000)

  let page: Page

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(120_000)
    page = await browser.newPage({ viewport: VIEWPORT, locale: 'en-US' })
    await openPage(page)
    await openByDrop(page, 'small.xml', SMALL_XML)
  })

  test.afterAll(async () => {
    await page.close()
  })

  /** @purity semi-pure-mutable */
  const viewsOf = async (): Promise<unknown> => (await readDocument(page)).documentSettings['tableWindows'] ?? {}

  /** @purity semi-pure-mutable */
  const shownOf = (): Promise<{ drawn: number[] | null; filtering: string[] }> =>
    page.evaluate(() => {
      const shown = (window as any).grSchedulerAgentApi.readDrawnTasks() as { drawnTaskUids?: number[]; filteringTableWindows: string[] }
      return { drawn: shown.drawnTaskUids === undefined ? null : [...shown.drawnTaskUids].sort((a, b) => a - b), filtering: [...shown.filteringTableWindows].sort() }
    })

  // Spec: WB-2
  // Why: a minimized window draws its title bar only, so it holds neither an entry field nor a table.
  /** @purity semi-pure-mutable */
  const isMinimized = (window: string): Promise<boolean> =>
    page.evaluate((wanted: string) => {
      const one = document.querySelector(wanted)
      return one !== null && one.querySelector('input[type="text"], input:not([type]), table') === null
    }, window)

  /** @purity semi-pure-mutable */
  const paintsRed = (selector: string): Promise<boolean> =>
    page.evaluate(
      (asked: { selector: string; red: string }) => {
        const top = document.querySelector(asked.selector)
        if (top === null) return false
        return [top, ...Array.from(top.querySelectorAll('*'))].some((one) => [getComputedStyle(one).backgroundColor, getComputedStyle(one).fill, getComputedStyle(one).color].includes(asked.red))
      },
      { selector, red: FILTER_RED },
    )

  const wouldWarn = (): Promise<boolean> =>
    page.evaluate(() => {
      const asking = new Event('beforeunload', { cancelable: true })
      window.dispatchEvent(asking)
      return asking.defaultPrevented
    })

  // Spec: UZ-6, WB-8, GR-24
  // Why: the two minimized windows can lie over each other; a person drags the Search Window aside by a free point of its title band.
  /** @purity non-pure */
  const dragAside = async (window: string): Promise<void> => {
    const spot = await page.evaluate((wanted: string) => {
      const one = document.querySelector(wanted)
      const band = one?.querySelector('[data-window-grab]')?.getBoundingClientRect()
      if (one === null || one === undefined || band === undefined) return null
      const y = band.top + band.height / 2
      for (let x = band.left + 2; x < band.right - 2; x += 4) {
        const top = document.elementFromPoint(x, y)
        if (top !== null && one.contains(top) && top.closest('[data-icon]') === null && top.closest('input') === null) return { x, y }
      }
      return null
    }, window)
    if (spot === null) throw new Error(`no free point on the title band of ${window}`)
    await page.mouse.move(spot.x, spot.y)
    await page.mouse.down()
    await page.mouse.move(spot.x, (spot.y + 150) / 2, { steps: 4 })
    await page.mouse.move(spot.x, 150, { steps: 4 })
    await page.mouse.up()
    await settle(page)
  }

  /** @purity non-pure */
  const undo = async (): Promise<void> => {
    await page.mouse.move(VIEWPORT.width / 2, VIEWPORT.height / 2)
    await page.keyboard.press('Control+z')
    await settle(page)
  }

  // Spec: FR-151, T-372, TV-6, TV-8, TV-9, TV-12, OP-18, UN-20, FR-100, IC-143, IC-117, IC-62, U-67
  test('DFC-2329: views saved in the GRS JSON come back after a new start -- windows minimized, red entrances, the bar, the same tasks; a view change is an unsaved edit undone by one step', async () => {
    await press(page, 'IC-62')
    await expect(page.locator(RESOURCE_LIST), 'premise: IC-62 shows the Resource List').toBeVisible()
    await page.click(`${RESOURCE_LIST} tr[data-uid="2"] input[type="checkbox"]`)
    await settle(page)
    await press(page, 'IC-143', RESOURCE_LIST)
    await press(page, 'IC-117')
    await expect(page.locator(SEARCH_WINDOW), 'premise: IC-117 shows the Search Window').toBeVisible()
    await page.click(`${SEARCH_WINDOW} [data-search-shown-all]`)
    await settle(page)
    await press(page, 'IC-143', SEARCH_WINDOW)
    const filtered = await page.evaluate(() => {
      const api = (window as any).grSchedulerAgentApi
      const set = { columnFilters: [{ type: 'values', column: 'progressStatus', hiddenValues: ['finished'], isBlankHidden: false }] }
      return api.applyCommands({ expectedStamp: api.readStamp(), commands: [{ type: 'editTableWindow', tableWindow: 'searchWindow', set }] }).isAccepted
    })
    expect(filtered, 'premise: the status column of the search table is filtered').toBe(true)
    await settle(page)
    const views = await viewsOf()
    const shown = await shownOf()
    expect(shown.filtering, 'premise: both tables filter the schedule').toEqual(['resourceListWindow', 'searchWindow'])
    const saved = await saveWithKeys(page)
    await press(page, 'IC-98')
    if (await page.locator(CONFIRMATION).count()) await answerConfirmation(page, 'proceed')
    expect((await shownOf()).filtering, 'TV-9: a new document holds no view').toEqual([])
    await openWithIc1(page, saved.name, saved.text, 'IC-71')
    expect(await viewsOf(), 'T-372: the reopened document holds the same views').toEqual(views)
    expect(await isMinimized(RESOURCE_LIST), 'OP-18: the Resource List comes up minimized').toBe(true)
    expect(await isMinimized(SEARCH_WINDOW), 'OP-18: the Search Window comes up minimized').toBe(true)
    expect(await paintsRed(`${RESOURCE_LIST} [data-icon="IC-143"]`), 'TV-12: the resource list IC-143 is red').toBe(true)
    expect(await paintsRed(`${SEARCH_WINDOW} [data-icon="IC-143"]`), 'TV-12: the search IC-143 is red').toBe(true)
    expect(await paintsRed('[data-icon="IC-117"]'), 'TV-12: IC-117 is red').toBe(true)
    expect(await paintsRed('[data-icon="IC-62"]'), 'TV-12: IC-62 is red').toBe(true)
    await expect(page.locator(FILTER_BAND), 'TV-11: the Filtered by Checks Bar is shown').toHaveCount(1)
    expect(await shownOf(), 'OP-18: the same tasks are drawn').toEqual(shown)
    expect(await wouldWarn(), 'OP-18: opening is not an unsaved edit').toBe(false)
    await dismissImportReport(page)
    // Step: (3) one more resource row checked is an unsaved edit; one undo takes it back.
    await dragAside(SEARCH_WINDOW)
    await press(page, 'IC-129', RESOURCE_LIST)
    await page.click(`${RESOURCE_LIST} tr[data-uid="1"] input[type="checkbox"]`)
    await settle(page)
    expect(await wouldWarn(), 'UN-20 / FR-100: a row checked is an unsaved edit').toBe(true)
    await undo()
    expect(await viewsOf(), 'UN-20: one undo takes the row back').toEqual(views)
    expect(await wouldWarn(), 'FR-100: back at the opened document, nothing unsaved').toBe(false)
    // Step: (4) closing the Resource List releases its filter as an edit; undo brings it back minimized.
    await press(page, 'IC-52', RESOURCE_LIST)
    expect((await shownOf()).filtering, 'TV-8: closing the window releases its filter').toEqual(['searchWindow'])
    expect(await wouldWarn(), 'TV-8: the release is an unsaved edit').toBe(true)
    await undo()
    expect((await shownOf()).filtering, 'TV-8: undo filters again').toEqual(['resourceListWindow', 'searchWindow'])
    expect(await isMinimized(RESOURCE_LIST), 'TV-8: the window comes back minimized').toBe(true)
  })
})
