// File: PressA5Header: presses ledger rows waiting for a hand check on the shipped dist/index.html, spec-only
import { expect, test, type Page } from '@playwright/test'
import { VIEWPORT, answerConfirmation, dropFile, enableAgentApi, launch, readDocument, readSample, savedFiles, settle } from '../../use-case/uc-harness'
import { bare, bareAll, specTable } from '../../contract/spec-table'
import { grsJsonFileOf, heldDocumentOf } from '../../fixtures/grs-json-file-document'

const T_103 = specTable('T-103')
const T_109 = specTable('T-109')
const T_206 = specTable('T-206')
const T_236 = specTable('T-236')
const T_206_COLORS = specTable('T-294')

const rowOf = (table: typeof T_109, id: string) => {
  const row = table.rows.find((one) => one.id === id)
  if (row === undefined) throw new Error(`table ${table.id} has no row ${id}`)
  return row
}
const roleOf = (id: string, which = 0): string => `[data-role="${bareAll(rowOf(T_103, id).by['\u78BA\u5B9A\u540D\uFF08\u82F1\uFF09'] ?? '')[which]}"]`
const numberOf = (cell: string): number => Number(/-?\d+(?:\.\d+)?/.exec(cell)?.[0] ?? 'NaN')
const setting = (id: string): number => numberOf(bare(rowOf(T_206, id).by['\u65E2\u5B9A'] ?? ''))
const settingText = (id: string): string => bare(rowOf(T_206, id).by['\u65E2\u5B9A'] ?? '')
const colorOf = (id: string, theme: '\u660E\u308B\u3044\u30C6\u30FC\u30DE' | '\u6697\u3044\u30C6\u30FC\u30DE' = '\u660E\u308B\u3044\u30C6\u30FC\u30DE'): string => bare(rowOf(T_236, id).by[theme] ?? '')
const hexToRgb = (hex: string): string => {
  const h = hex.replace('#', '')
  return `rgb(${parseInt(h.slice(0, 2), 16)}, ${parseInt(h.slice(2, 4), 16)}, ${parseInt(h.slice(4, 6), 16)})`
}

// Spec: S-149, S-319
const ruleColor = (): string => {
  const hue = Number(/\u8272\u76F8 (\d+)/.exec(rowOf(T_206_COLORS, 'S-319').cells.join(' '))?.[1] ?? 'NaN')
  const [, s, l] = (/hsl\(H (\d+)% (\d+)%\)/.exec(colorOf('S-149')) ?? []).map(Number)
  const c = (1 - Math.abs((2 * l!) / 100 - 1)) * (s! / 100)
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1))
  const m = l! / 100 - c / 2
  const sector = Math.floor(hue / 60)
  const [r, g, b] = [[c, x, 0], [x, c, 0], [0, c, x], [0, x, c], [x, 0, c], [c, 0, x]][sector]!
  return `rgb(${Math.round((r! + m) * 255)}, ${Math.round((g! + m) * 255)}, ${Math.round((b! + m) * 255)})`
}

const HEADER = roleOf('U-31')
const TITLE = roleOf('U-27')
const COMMANDS = roleOf('U-35', 0)
const BRANDING = roleOf('U-35', 1)
const PALETTE = roleOf('U-26')
const ROSTER = roleOf('U-49')
const NOTIFICATIONS = '[data-role="Notification Area"]'

const S_235 = setting('S-235')
const S_459 = settingText('S-459')

// Why: a box laid out at a fractional position reads back a fraction off.
const EDGE = 0.75

// Spec: FR-039, FR-053
const headerRowsInTableOrder = (): string[] => T_109.rows.filter((row) => bareAll(row.by['\u9762'] ?? '').includes('App Header')).map((row) => row.id)

const headerIcons = (page: Page): Promise<string[]> =>
  page.evaluate((commands) => [...document.querySelectorAll(`${commands} > [data-icon]`)].map((one) => one.getAttribute('data-icon') ?? ''), COMMANDS)

const box = (page: Page, selector: string) =>
  page.evaluate((wanted) => {
    const found = document.querySelector(wanted)
    if (found === null) return null
    const r = found.getBoundingClientRect()
    return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }
  }, selector)

const ensureAgentApi = async (page: Page): Promise<void> => {
  if ((await page.evaluate(() => typeof (window as any).grSchedulerAgentApi)) !== 'object') await enableAgentApi(page)
}

const isEnabled = (page: Page, selector: string): Promise<string | null> => page.evaluate((wanted) => document.querySelector(wanted)?.getAttribute('data-enabled') ?? null, selector)

// Why: a faint entrance may refuse a plain locator click, so the press goes to the point the pointer would.
const pressAt = async (page: Page, selector: string): Promise<void> => {
  const b = await box(page, selector)
  if (b === null) throw new Error(`no ${selector} to press`)
  await page.mouse.click(b.left + b.width / 2, b.top + b.height / 2)
  await page.mouse.move(VIEWPORT.width / 2, VIEWPORT.height - 20)
  await settle(page)
}

test.describe.configure({ mode: 'serial' })
let page: Page
test.beforeAll(async ({ browser }) => {
  page = await browser.newPage({ viewport: VIEWPORT })
  await launch(page)
})
test.afterAll(async () => {
  await page.close()
})

// Spec: T-109, FR-039
test('DFC-1343: the App Header entrances stand from the left in the row order of table T-109', async () => {
  const drawn = await headerIcons(page)
  const expected = headerRowsInTableOrder()
  test.info().annotations.push({ type: 'measured', description: `header left to right: ${drawn.join(' ')}` })
  expect(drawn).toEqual(expected)
  expect(drawn.indexOf('IC-104'), 'the display-scale entrances stand right of IC-10').toBe(drawn.indexOf('IC-10') + 1)
})

// Spec: T-109, FR-053
test('DFC-1653: the App Header order is the group blocks of T-109 in first-appearance order, rows in table order inside a block', async () => {
  const rows = T_109.rows.filter((row) => bareAll(row.by['\u9762'] ?? '').includes('App Header'))
  const blocks: string[] = []
  for (const row of rows) {
    const group = (row.by['\u7FA4'] ?? '').trim() || `(${row.id})`
    if (!blocks.includes(group)) blocks.push(group)
  }
  const expected = blocks.flatMap((group) => rows.filter((row) => ((row.by['\u7FA4'] ?? '').trim() || `(${row.id})`) === group).map((row) => row.id))
  const drawn = await headerIcons(page)
  test.info().annotations.push({ type: 'measured', description: `${blocks.length} group blocks; drawn ${drawn.join(' ')}` })
  expect(drawn).toEqual(expected)
  expect(drawn[0]).toBe('IC-7')
})

// Spec: T-109, FR-051
test('DFC-3006: the App Header holds exactly the T-109 App Header rows, the AI group being IC-115 then IC-20', async () => {
  const drawn = await headerIcons(page)
  const expected = headerRowsInTableOrder()
  const known = new Set(T_109.rows.map((row) => row.id))
  const outside = drawn.filter((id) => !known.has(id))
  const missing = expected.filter((id) => !drawn.includes(id))
  const ai = T_109.rows.filter((row) => row.id === 'IC-115' || row.id === 'IC-20').map((row) => (row.by['\u7FA4'] ?? '').trim())
  const aiDrawn = drawn.filter((id) => T_109.rows.some((row) => row.id === id && (row.by['\u7FA4'] ?? '').trim() === ai[0]))
  test.info().annotations.push({ type: 'measured', description: `${drawn.length} entrances; outside T-109 ${outside.join(',') || 'none'}; missing ${missing.join(',') || 'none'}; group ${ai[0]} drawn ${aiDrawn.join(' ')}` })
  expect(outside).toEqual([])
  expect(missing).toEqual([])
  expect(aiDrawn).toEqual(['IC-115', 'IC-20'])
})

// Spec: FR-029, IMPS-1104, IMPS-1105, S-138, S-141, S-237, S-235
test('DFC-623: every glyph entrance of the App Header is S-138 x S-235 + 2 x (S-141 x S-235 + drawn frame) wide, the frame drawn max(1px, S-237 x S-235)', async () => {
  // Why: IMPS-1104 draws a frame under 1px after S-235 at 1px and counts the drawn frame in the outer width (DFC-3926).
  const frame = Math.max(1, setting('S-237') * S_235)
  const width = setting('S-138') * S_235 + 2 * (setting('S-141') * S_235 + frame)
  const read = await page.evaluate((commands) => {
    return [...document.querySelectorAll(`${commands} > [data-icon]`)]
      .filter((one) => (one.textContent ?? '').trim() === '')
      .map((one) => {
        const style = getComputedStyle(one)
        return { icon: one.getAttribute('data-icon') ?? '', width: one.getBoundingClientRect().width, frame: Number.parseFloat(style.borderLeftWidth) }
      })
  }, COMMANDS)
  const widths = [...new Set(read.map((one) => one.width.toFixed(2)))]
  const frames = [...new Set(read.map((one) => one.frame.toFixed(2)))]
  test.info().annotations.push({ type: 'measured', description: `${read.length} glyph entrances; widths ${widths.join(', ')}px (spec ${width.toFixed(2)}); frames ${frames.join(', ')}px (spec ${frame.toFixed(2)})` })
  expect(read.length).toBeGreaterThan(20)
  for (const one of read) {
    expect(Math.abs(one.width - width), `${one.icon} outer width`).toBeLessThanOrEqual(0.1)
    expect(Math.abs(one.frame - frame), `${one.icon} frame`).toBeLessThanOrEqual(0.1)
  }
})

// Spec: FR-051, BR-1, BR-2, BR-4, BR-5
test('DFC-1352: the Branding GRS stands left of the title in its seat, S-490 x S-235 in S-147, and opens S-459 in a new tab', async () => {
  const look = await page.evaluate((branding) => {
    const a = document.querySelector(branding) as HTMLAnchorElement
    const style = getComputedStyle(a)
    const seat = (a.parentElement as HTMLElement).getBoundingClientRect()
    return { text: a.textContent, href: a.getAttribute('href'), target: a.target, rel: a.rel, size: Number.parseFloat(style.fontSize), weight: style.fontWeight, color: style.color, cursor: style.cursor, seatLeft: seat.left, seatWidth: seat.width, icon: a.closest('[data-icon]') !== null }
  }, BRANDING)
  const title = await box(page, TITLE)
  test.info().annotations.push({ type: 'measured', description: JSON.stringify({ ...look, titleLeft: title?.left }) })
  expect(look.text).toBe('GRS')
  expect(Math.abs(look.size - setting('S-490') * S_235)).toBeLessThanOrEqual(0.05)
  expect(look.weight).toBe('400')
  expect(look.color).toBe(hexToRgb(colorOf('S-147')))
  expect(Math.abs(look.seatLeft - setting('S-226') * S_235)).toBeLessThanOrEqual(EDGE)
  expect(Math.abs(look.seatWidth - setting('S-490') * setting('S-462') * S_235)).toBeLessThanOrEqual(EDGE)
  expect(look.seatLeft + look.seatWidth).toBeLessThanOrEqual(title!.left)
  expect(look.href).toBe(S_459)
  expect(look.target).toBe('_blank')
  expect(look.rel).toContain('noreferrer')
  expect(look.cursor).toBe('pointer')
  expect(look.icon, 'Branding is no entrance of T-109').toBe(false)
  await page.context().route(/^https:\/\/github\.com\//, (route) => route.abort())
  const pageUrl = page.url()
  const [tab] = await Promise.all([page.context().waitForEvent('page'), page.click(BRANDING)])
  await tab.close()
  await page.context().unroute(/^https:\/\/github\.com\//)
  expect(page.url(), 'the GRS page stays').toBe(pageUrl)
})

// Spec: FR-039, S-463
test('DFC-1353: the Project Title is drawn S-463 bold, in the header and in its in-place field', async () => {
  const header = await page.evaluate((title) => getComputedStyle(document.querySelector(title) as Element).fontWeight, TITLE)
  await page.mouse.move(VIEWPORT.width / 2, VIEWPORT.height / 2)
  await page.keyboard.press('F2')
  await page.waitForSelector('input[data-field-row="U-27"]')
  const field = await page.evaluate(() => getComputedStyle(document.querySelector('input[data-field-row="U-27"]') as Element).fontWeight)
  await page.keyboard.press('Escape')
  await settle(page)
  test.info().annotations.push({ type: 'measured', description: `title weight ${header}, in-place field weight ${field}, S-463 ${setting('S-463')} (the exported picture is the other seat's)` })
  expect(header).toBe(String(setting('S-463')))
  expect(field).toBe(String(setting('S-463')))
})

// Spec: FR-039, S-529, S-245, S-463
test('DFC-1659: no text but the Project Title and the shape name labels is drawn heavier than S-529', async () => {
  const weights = await page.evaluate(() => {
    const out: Array<{ where: string; weight: string; text: string }> = []
    for (const one of document.querySelectorAll('body *')) {
      if (one.closest('script, style') !== null) continue
      if (![...one.childNodes].some((node) => node.nodeType === 3 && (node.textContent ?? '').trim() !== '')) continue
      const r = one.getBoundingClientRect()
      if (r.width === 0 || r.height === 0) continue
      const weight = getComputedStyle(one).fontWeight
      if (weight === '400') continue
      out.push({ where: (one.closest('[data-figure]')?.getAttribute('data-figure') ?? one.closest('[data-role]')?.getAttribute('data-role') ?? one.tagName).replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, '#'), weight, text: (one.textContent ?? '').slice(0, 20) })
    }
    return out
  })
  const kinds = [...new Set(weights.map((one) => `${one.weight} ${one.where.replace(/\d+/g, '#')}`))]
  test.info().annotations.push({ type: 'measured', description: `text heavier than 400: ${kinds.join('; ')}` })
  const others = weights.filter((one) => !(one.where === 'Project Title' && one.weight === String(setting('S-463'))) && !(one.weight === String(setting('S-245')) && /label/i.test(one.where)))
  expect(others).toEqual([])
})

const FILE_NAME = roleOf('U-58')
const FILE_SAVED_AT = roleOf('U-59')
const OPENED_NAME = 'press-a5-plan.json'
const OPENED_STAMP = '2026-08-21T03:04:05Z'
const openedText = (): string => {
  const doc = heldDocumentOf(JSON.parse(readSample('Three-Year Product Plan.json'))) as { documentStamp: Record<string, unknown> }
  doc.documentStamp['fileSavedAt'] = OPENED_STAMP
  return JSON.stringify(grsJsonFileOf(doc), null, 1)
}
const kiloBytes = (text: string): string => `${(Math.round(Buffer.byteLength(text, 'utf8') / 100) / 10).toFixed(1)}[kB]`
const localStamp = (page: Page, iso: string): Promise<string> =>
  page.evaluate((iso) => {
    const d = new Date(iso)
    const two = (n: number): string => String(n).padStart(2, '0')
    return `${d.getFullYear()}/${two(d.getMonth() + 1)}/${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`
  }, iso)
const statusText = (page: Page) =>
  page.evaluate(({ name, at }) => ({ name: document.querySelector(name)?.textContent ?? null, at: document.querySelector(at)?.textContent ?? null }), { name: FILE_NAME, at: FILE_SAVED_AT })

const ensureOpened = async (page: Page): Promise<string> => {
  const text = openedText()
  if ((await statusText(page)).name === OPENED_NAME) return text
  await dropFile(page, OPENED_NAME, text)
  if (await page.locator('[data-role="Confirmation Message"] [data-confirmation-answer="proceed"]').count()) await answerConfirmation(page, 'proceed')
  await expect.poll(async () => (await statusText(page)).name).toBe(OPENED_NAME)
  await settle(page)
  return text
}

// Spec: FR-101, HS-1, HS-2, HS-3, HS-6, HS-8, FR-060
test('DFC-1354: the header shows the opened file name over its time and size, keeps its height, and a save moves the time and size', async () => {
  const before = await box(page, HEADER)
  const text = await ensureOpened(page)
  const opened = await statusText(page)
  const after = await box(page, HEADER)
  const rows = await Promise.all([box(page, FILE_NAME), box(page, FILE_SAVED_AT)])
  const expectedLower = `${await localStamp(page, OPENED_STAMP)}  ${kiloBytes(text)}`
  await page.mouse.move(VIEWPORT.width / 2, VIEWPORT.height / 2)
  await page.keyboard.press('Control+s')
  await expect.poll(async () => (await savedFiles(page)).length).toBeGreaterThan(0)
  await settle(page)
  const saved = (await savedFiles(page)).at(-1)!
  const afterSave = await statusText(page)
  test.info().annotations.push({
    type: 'measured',
    description: `header ${before?.height}px -> ${after?.height}px with the file status; opened: ${JSON.stringify(opened)} (expected lower ${JSON.stringify(expectedLower)}); rows ${JSON.stringify(rows.map((r) => r && [r.top, r.bottom]))}; Ctrl+S wrote ${saved.name} ${Buffer.byteLength(saved.text, 'utf8')} bytes; status then ${JSON.stringify(afterSave)}`,
  })
  expect(opened.name).toBe(OPENED_NAME)
  expect(opened.at).toBe(expectedLower)
  expect(Math.abs(after!.height - before!.height), 'HS-8: the header height does not change').toBeLessThanOrEqual(0.5)
  for (const r of rows) {
    expect(r!.top).toBeGreaterThanOrEqual(after!.top - 0.5)
    expect(r!.bottom).toBeLessThanOrEqual(after!.bottom + 0.5)
  }
  expect(saved.name).toBe(OPENED_NAME)
  expect(afterSave.name).toBe(OPENED_NAME)
  expect(afterSave.at).toMatch(/^\d{4}\/\d{2}\/\d{2} \d{2}:\d{2}:\d{2}  \d+\.\d\[kB\]$/)
  expect(afterSave.at!.endsWith(`  ${kiloBytes(saved.text)}`), 'HS-4: the size is the bytes written').toBe(true)
  expect(afterSave.at!.startsWith(await localStamp(page, OPENED_STAMP)), 'the time moved to the save').toBe(false)
})

// Spec: FR-101, HS-7, S-235, S-449, S-210
test('DFC-1423: the two file-status rows are the host ground size x S-235 x S-449 (upper) and x S-210 (lower)', async () => {
  await ensureOpened(page)
  const sizes = await page.evaluate(
    ({ name, at }) => ({
      ground: Number.parseFloat(getComputedStyle(document.documentElement).fontSize),
      upper: Number.parseFloat(getComputedStyle(document.querySelector(name) as Element).fontSize),
      lower: Number.parseFloat(getComputedStyle(document.querySelector(at) as Element).fontSize),
    }),
    { name: FILE_NAME, at: FILE_SAVED_AT },
  )
  const upper = sizes.ground * S_235 * setting('S-449')
  const lower = sizes.ground * S_235 * setting('S-210')
  test.info().annotations.push({ type: 'measured', description: `ground ${sizes.ground}px; upper ${sizes.upper}px (spec ${upper.toFixed(3)}); lower ${sizes.lower}px (spec ${lower.toFixed(3)})` })
  expect(Math.abs(sizes.upper - upper)).toBeLessThanOrEqual(0.05)
  expect(Math.abs(sizes.lower - lower)).toBeLessThanOrEqual(0.05)
  expect(sizes.lower).toBeLessThanOrEqual(sizes.upper)
})

const titleField = 'input[data-field-row="U-27"]'
const fieldCount = (page: Page): Promise<number> => page.locator(titleField).count()

// Spec: FR-035, MK-13, SK-9
test('DFC-1721: a double click on the Project Title opens its in-place field with all selected; one click or a double click beside it does not', async () => {
  const title = await box(page, TITLE)
  const at = { x: title!.left + Math.min(20, title!.width / 2), y: title!.top + title!.height / 2 }
  await page.mouse.click(at.x, at.y)
  await settle(page)
  const afterOne = await fieldCount(page)
  await page.mouse.dblclick(at.x, at.y)
  await page.waitForSelector(titleField, { timeout: 5_000 }).catch(() => undefined)
  const afterTwo = await fieldCount(page)
  const selection = afterTwo
    ? await page.evaluate((field) => {
        const input = document.querySelector(field) as HTMLInputElement
        return { start: input.selectionStart, end: input.selectionEnd, length: input.value.length, focused: document.activeElement === input }
      }, titleField)
    : null
  await page.keyboard.press('Escape')
  await settle(page)
  const commands = await box(page, COMMANDS)
  const blank = { x: commands!.left - 4, y: commands!.top + commands!.height / 2 }
  const blankIs = await page.evaluate(({ x, y, title }) => {
    const hit = document.elementFromPoint(x, y)
    return { role: hit?.closest('[data-role]')?.getAttribute('data-role') ?? null, onTitle: hit !== null && (document.querySelector(title)?.contains(hit) ?? false) }
  }, { ...blank, title: TITLE })
  await page.mouse.dblclick(blank.x, blank.y)
  await settle(page)
  const afterBlank = await fieldCount(page)
  if (afterBlank) await page.keyboard.press('Escape')
  test.info().annotations.push({ type: 'measured', description: `one click: ${afterOne} field; double click: ${afterTwo} field, selection ${JSON.stringify(selection)}; double click at (${blank.x.toFixed(0)},${blank.y.toFixed(0)}) on ${JSON.stringify(blankIs)}: ${afterBlank} field` })
  expect(afterOne).toBe(0)
  expect(afterTwo).toBe(1)
  expect(selection).toEqual({ start: 0, end: selection!.length, length: selection!.length, focused: true })
  expect(blankIs.onTitle).toBe(false)
  expect(afterBlank).toBe(0)
})

// Spec: FR-051, BR-2, BR-7, HS-9, HS-10, S-226, S-492, S-493
test('DFC-1900: a full-height divider parts GRS from the title by S-226 x S-235 each side; the file name shows whole; a long title never covers the lower row', async () => {
  await ensureOpened(page)
  const header = await box(page, HEADER)
  const seat = await page.evaluate((branding) => (document.querySelector(branding) as HTMLElement).parentElement!.getBoundingClientRect().right, BRANDING)
  const divider = await page.evaluate(() => {
    const d = document.querySelector('[data-role="Branding Divider"]') as HTMLElement
    const r = d.getBoundingClientRect()
    return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, color: getComputedStyle(d).backgroundColor }
  })
  const title = await box(page, TITLE)
  const nameShown = await page.evaluate((name) => {
    const el = document.querySelector(name) as HTMLElement
    return { text: el.textContent, scroll: el.scrollWidth, client: el.clientWidth }
  }, FILE_NAME)
  const gap = setting('S-226') * S_235
  test.info().annotations.push({
    type: 'measured',
    description: `seat right ${seat.toFixed(2)}; divider ${divider.left.toFixed(2)}..${divider.right.toFixed(2)} x ${divider.top}..${divider.bottom} ${divider.color}; title left ${title?.left.toFixed(2)}; header ${header?.top}..${header?.bottom}; file name ${JSON.stringify(nameShown)}`,
  })
  expect(Math.abs(divider.width - setting('S-492'))).toBeLessThanOrEqual(0.1)
  expect(divider.color).toBe(ruleColor())
  expect(Math.abs(divider.top - header!.top)).toBeLessThanOrEqual(0.5)
  expect(Math.abs(divider.bottom - header!.bottom)).toBeLessThanOrEqual(1.5)
  expect(Math.abs(divider.left - seat - gap), 'gap left of the divider').toBeLessThanOrEqual(EDGE)
  expect(Math.abs(title!.left - divider.right - gap), 'gap right of the divider').toBeLessThanOrEqual(EDGE)
  expect(nameShown.text).toBe(OPENED_NAME)
  expect(nameShown.scroll).toBeLessThanOrEqual(nameShown.client + 1)
  // Step: type a title far wider than the strip, then look at the lower row and the end of the name.
  await page.mouse.move(VIEWPORT.width / 2, VIEWPORT.height / 2)
  await page.keyboard.press('F2')
  await page.waitForSelector(titleField)
  await page.keyboard.press('Control+a')
  await page.keyboard.type('Long title '.repeat(40))
  await page.keyboard.press('Enter')
  await settle(page)
  const covered = await page.evaluate(({ at, name, title }) => {
    const pointIn = (selector: string, fx: number): boolean => {
      const r = (document.querySelector(selector) as HTMLElement).getBoundingClientRect()
      const hit = document.elementFromPoint(r.left + r.width * fx, r.top + r.height / 2)
      return hit !== null && (document.querySelector(selector)?.contains(hit) ?? false)
    }
    const t = ((document.querySelector(title) as HTMLElement).closest('[data-role="Project Title Ground"]') ?? document.querySelector(title)!).getBoundingClientRect()
    const a = (document.querySelector(at) as HTMLElement).getBoundingClientRect()
    return { lowerLeft: pointIn(at, 0.05), lowerRight: pointIn(at, 0.95), nameEnd: pointIn(name, 0.97), titleRight: t.right, lowerLeftEdge: a.left }
  }, { at: FILE_SAVED_AT, name: FILE_NAME, title: TITLE })
  await page.keyboard.press('Control+z')
  await settle(page)
  test.info().annotations.push({ type: 'measured', description: `long title: ${JSON.stringify(covered)}` })
  expect(covered.lowerLeft && covered.lowerRight, 'the lower row stays uncovered').toBe(true)
  expect(covered.nameEnd, 'the end of the file name stays visible').toBe(true)
  expect(covered.titleRight).toBeLessThanOrEqual(covered.lowerLeftEdge + 0.5)
})

type Zoom = { dayWidthPx: number; vertical: string }
const zoomOf = async (page: Page): Promise<Zoom> => {
  const doc = await readDocument(page)
  return { dayWidthPx: Number(doc.documentSettings['dayWidthPx']), vertical: JSON.stringify(doc.documentSettings['verticalZoom']) }
}
const ZOOMS: ReadonlyArray<{ id: string; back: string }> = [
  { id: 'IC-12', back: 'IC-13' },
  { id: 'IC-13', back: 'IC-12' },
  { id: 'IC-14', back: 'IC-15' },
  { id: 'IC-15', back: 'IC-14' },
]
const notificationCards = (page: Page): Promise<number> => page.locator(`${NOTIFICATIONS} [data-notification-box]`).count()

// Spec: FR-029, IMPS-1108, IMPS-1112, ZE-1, ZE-2, ZE-3, S-75, S-229
test('DFC-567: each zoom entrance fades at its end and changes nothing there; a roster entrance with nothing to change fades and carries RS-27 without a card', async () => {
  test.setTimeout(300_000)
  await ensureAgentApi(page)
  await settle(page)
  const header = (id: string): string => `${COMMANDS} > [data-icon="${id}"]`
  const report: string[] = []
  const middle = await Promise.all(ZOOMS.map((z) => isEnabled(page, header(z.id))))
  report.push(`at start ${ZOOMS.map((z, i) => `${z.id}=${middle[i]}`).join(' ')}`)
  for (const z of ZOOMS) {
    let presses = 0
    while ((await isEnabled(page, header(z.id))) === 'true' && presses < 300) {
      await pressAt(page, header(z.id))
      presses++
    }
    const atEnd = await zoomOf(page)
    const faint = await isEnabled(page, header(z.id))
    await pressAt(page, header(z.id))
    const afterPress = await zoomOf(page)
    await pressAt(page, header(z.back))
    const back = await isEnabled(page, header(z.id))
    report.push(`${z.id}: faint after ${presses} presses (${faint}), end zoom ${JSON.stringify(atEnd)}, press at end changed ${JSON.stringify(afterPress) !== JSON.stringify(atEnd)}, one ${z.back} back -> ${back}`)
    expect(faint, `${z.id} slopes at its end`).toBe('false')
    expect(afterPress, `${z.id} pressed at its end changes no zoom`).toEqual(atEnd)
    expect(back, `${z.id} comes back after one ${z.back}`).toBe('true')
  }
  // Step: the roster on the opened document -- nobody is chosen, so IC-64 and IC-66 have nothing to change.
  await page.click(`${PALETTE} [data-icon="IC-62"]`)
  await page.waitForSelector(ROSTER)
  await settle(page)
  const roster = (id: string): string => `${ROSTER} [data-icon="${id}"]`
  const states = async (): Promise<string> => (await Promise.all(['IC-63', 'IC-64', 'IC-65', 'IC-66'].map(async (id) => `${id}=${await isEnabled(page, roster(id))}`))).join(' ')
  report.push(`roster at open ${await states()}`)
  expect(await isEnabled(page, roster('IC-64'))).toBe('false')
  expect(await isEnabled(page, roster('IC-66'))).toBe('false')
  // Why: RS-27 is shown as "not shown" in table T-233, so a faint press puts up no notification card (IMPS-1132).
  const cards0 = await notificationCards(page)
  const chosen0 = await states()
  await pressAt(page, roster('IC-64'))
  report.push(`faint IC-64 pressed: cards ${cards0} -> ${await notificationCards(page)}, ${await states()}`)
  expect(await notificationCards(page)).toBe(cards0)
  expect(await states()).toBe(chosen0)
  if ((await isEnabled(page, roster('IC-63'))) === 'true') {
    await pressAt(page, roster('IC-63'))
    report.push(`after IC-63 (choose all) ${await states()}`)
    expect(await isEnabled(page, roster('IC-63')), 'all chosen: IC-63 slopes').toBe('false')
    expect(await isEnabled(page, roster('IC-64')), 'all chosen: IC-64 is dark').toBe('true')
    const chosen1 = await states()
    const cards1 = await notificationCards(page)
    await pressAt(page, roster('IC-63'))
    expect(await states(), 'a faint IC-63 changes no choice').toBe(chosen1)
    expect(await notificationCards(page)).toBe(cards1)
    await pressAt(page, roster('IC-64'))
    report.push(`after IC-64 (clear) ${await states()}`)
    expect(await isEnabled(page, roster('IC-64')), 'a dark IC-64 clears the choice').toBe('false')
  }
  await page.click(`${ROSTER} [data-window-grab] [data-icon="IC-52"]`)
  await settle(page)
  test.info().annotations.push({ type: 'measured', description: report.join('; ') })
})

const TREE = '[data-role="Task Group Title Tree"]'

// Spec: HF-12, FR-029, IMPS-1108, IMPS-1109, IMPS-1132
test('DFC-3840: with a pinned top-level task group still drawn, the head fold-all slopes after folding and a second press writes nothing', async () => {
  await ensureAgentApi(page)
  const head = '[data-role="Task Group Panel"] [data-icon="IC-78"]'
  const top = await page.evaluate((tree) => document.querySelector(`${tree} [data-group-id][data-depth="1"]`)?.getAttribute('data-group-id') ?? null, TREE)
  expect(top, 'a top-level task group is drawn').not.toBeNull()
  const row = `${TREE} [data-group-id="${top}"]`
  await page.hover(`${row} > span`)
  await pressAt(page, `${row} [data-role="Pin Button"]`)
  const pinned = await page.evaluate((row) => document.querySelector(row)?.getAttribute('data-pinned') ?? null, row)
  const before = await isEnabled(page, head)
  await pressAt(page, head)
  const stillDrawn = await page.locator(row).count()
  const faint = await isEnabled(page, head)
  const doc0 = JSON.stringify((await readDocument(page)).scheduleData.taskGroups)
  const cards0 = await notificationCards(page)
  await pressAt(page, head)
  const doc1 = JSON.stringify((await readDocument(page)).scheduleData.taskGroups)
  const cards1 = await notificationCards(page)
  test.info().annotations.push({ type: 'measured', description: `pinned ${pinned}; IC-78 before ${before}, after one press ${faint}; pinned row still drawn ${stillDrawn}; second press changed task groups ${doc0 !== doc1}; notification cards ${cards0} -> ${cards1}` })
  expect(pinned).toBe('true')
  expect(stillDrawn).toBe(1)
  expect(faint, 'IC-78 slopes once nothing is left to fold').toBe('false')
  expect(doc1).toBe(doc0)
  expect(cards1).toBe(cards0)
})
