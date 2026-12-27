// File: PressA5HelpWindow: presses ledger rows waiting for a hand check on the shipped dist/index.html, spec-only
import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { VIEWPORT, launch, nextPaint, settle } from '../../use-case/uc-harness'
import { bare, bareAll, specTable } from '../../contract/spec-table'

type Language = 'ja' | 'en'
type Words = Readonly<Record<Language, string>>

const WORDS = JSON.parse(readFileSync(join(process.cwd(), 'docs', 'spec', '_source', 'display-words.json'), 'utf8')) as {
  readonly icons: readonly { readonly specTableRowId: string; readonly label: Words }[]
  readonly keyNotation: readonly { readonly part: string; readonly text: Words }[]
  readonly helpLinks: readonly { readonly link: string; readonly text: Words }[]
  readonly helpHeadings: readonly { readonly block: string; readonly text: Words }[]
  readonly helpNotes: readonly { readonly specTableRowId: string; readonly text: Words }[]
  readonly helpLegal: readonly { readonly part: string; readonly text: Words }[]
  readonly assignments?: unknown
}

const T_103 = specTable('T-103')
const T_109 = specTable('T-109')
const T_206 = specTable('T-206')
const T_236 = specTable('T-236')

const rowOf = (table: typeof T_109, id: string) => {
  const row = table.rows.find((one) => one.id === id)
  if (row === undefined) throw new Error(`table ${table.id} has no row ${id}`)
  return row
}
const roleOf = (id: string): string => `[data-role="${bare(rowOf(T_103, id).by['\u78BA\u5B9A\u540D\uFF08\u82F1\uFF09'] ?? '')}"]`
const settingOf = (id: string): string => bare(rowOf(T_206, id).by['\u65E2\u5B9A'] ?? '')
const numberOf = (cell: string): number => Number(/-?\d+(?:\.\d+)?/.exec(cell)?.[0] ?? 'NaN')

const HELP = roleOf('U-30')
const HEADER = roleOf('U-31')
const CANVAS = roleOf('U-32')
const TITLE_BAR = `${HELP} > [data-window-grab]`
const BODY = `${HELP} > div:nth-child(2)`

const S_202_COLUMNS = numberOf(settingOf('S-202'))
const S_350 = settingOf('S-350')
const S_459 = settingOf('S-459')
const S_583 = settingOf('S-583')
const S_436_EM = numberOf(settingOf('S-436'))
const S_437_PX = numberOf(settingOf('S-437'))
const S_503 = {
  light: bare(rowOf(T_236, 'S-503').by['\u660E\u308B\u3044\u30C6\u30FC\u30DE'] ?? ''),
  dark: bare(rowOf(T_236, 'S-503').by['\u6697\u3044\u30C6\u30FC\u30DE'] ?? ''),
}

const wordOf = <T extends { readonly text: Words }>(list: readonly T[], pick: (one: T) => boolean, what: string): Words => {
  const found = list.find(pick)
  if (found === undefined) throw new Error(`the dictionary has no words for ${what}`)
  return found.text
}
const ALTERNATIVE = wordOf(WORDS.keyNotation, (one) => one.part === 'alternative', 'keyNotation.alternative')
const LINK_DOWNLOAD = wordOf(WORDS.helpLinks, (one) => one.link === 'download', 'helpLinks.download')
const LINK_ABOUT = wordOf(WORDS.helpLinks, (one) => one.link === 'about', 'helpLinks.about')
const LINK_AGENT = wordOf(WORDS.helpLinks, (one) => one.link === 'agentApi', 'helpLinks.agentApi')
const NOTE_IC_54 = wordOf(WORDS.helpNotes, (one) => one.specTableRowId === 'IC-54', 'helpNotes IC-54')
const LICENSED_UNDER = wordOf(WORDS.helpLegal, (one) => one.part === 'licensedUnder', 'helpLegal.licensedUnder')
const FULL_TEXT = wordOf(WORDS.helpLegal, (one) => one.part === 'fullText', 'helpLegal.fullText')
const labelOf = (id: string): Words => {
  const found = WORDS.icons.find((one) => one.specTableRowId === id)
  if (found === undefined) throw new Error(`the dictionary has no label for ${id}`)
  return found.label
}

const hexToRgb = (hex: string): string => {
  const h = hex.replace('#', '')
  return `rgb(${parseInt(h.slice(0, 2), 16)}, ${parseInt(h.slice(2, 4), 16)}, ${parseInt(h.slice(4, 6), 16)})`
}

// Why: a box laid out at a fractional position reads back a fraction off.
const EDGE = 1.5

type Rect = { left: number; top: number; right: number; bottom: number }
const rectOf = (page: Page, selector: string): Promise<Rect | null> =>
  page.evaluate((wanted) => {
    const found = document.querySelector(wanted)
    if (found === null) return null
    const r = found.getBoundingClientRect()
    return { left: r.left, top: r.top, right: r.right, bottom: r.bottom }
  }, selector)
const said = (r: Rect | null): string => (r === null ? '(none)' : `[${r.left.toFixed(1)},${r.top.toFixed(1)}]-[${r.right.toFixed(1)},${r.bottom.toFixed(1)}]`)

const isHelpShown = (page: Page): Promise<boolean> =>
  page.evaluate((help) => {
    const found = document.querySelector(help)
    if (found === null) return false
    const r = found.getBoundingClientRect()
    return r.width > 0 && r.height > 0
  }, HELP)

const openHelp = async (page: Page): Promise<void> => {
  if (await isHelpShown(page)) return
  await page.mouse.move(VIEWPORT.width / 2, 14)
  await page.click(`${HEADER} [data-icon="IC-22"]`)
  await expect.poll(() => isHelpShown(page)).toBe(true)
  await settle(page)
}

const closeHelp = async (page: Page): Promise<void> => {
  if (!(await isHelpShown(page))) return
  await page.click(`${TITLE_BAR} [data-icon="IC-52"]`)
  await expect.poll(() => isHelpShown(page)).toBe(false)
  await settle(page)
}

const helpLanguage = (page: Page): Promise<string | null> => page.evaluate((help) => document.querySelector(help)?.getAttribute('data-language') ?? null, HELP)

const setHelpLanguage = async (page: Page, language: Language): Promise<void> => {
  if ((await helpLanguage(page)) === language) return
  await page.click(`${TITLE_BAR} [data-icon="IC-128"]`)
  await expect.poll(() => helpLanguage(page)).toBe(language)
  await settle(page)
}

const resize = async (page: Page, size: { width: number; height: number }): Promise<void> => {
  await page.setViewportSize(size)
  await settle(page)
}

// Spec: FR-036, IMPS-1173
const itemParts = (page: Page, row: string) =>
  page.evaluate(
    ({ help, row }) => {
      const item = document.querySelector(`${help} [data-row="${row}"]`)
      if (item === null) return null
      const spans = [...item.children] as HTMLElement[]
      const keys = spans[2] ?? null
      const r = item.getBoundingClientRect()
      return {
        description: spans[1]?.textContent ?? '',
        keysText: keys?.textContent ?? '',
        keysGlyphs: keys === null ? 0 : keys.querySelectorAll('*').length,
        keys: keys === null ? null : { left: keys.getBoundingClientRect().left, right: keys.getBoundingClientRect().right, top: keys.getBoundingClientRect().top },
        descriptionRight: spans[1]?.getBoundingClientRect().right ?? Number.NaN,
        descriptionTop: spans[1]?.getBoundingClientRect().top ?? Number.NaN,
        item: { left: r.left, right: r.right, top: r.top },
        font: Number.parseFloat(getComputedStyle(spans[1] ?? item).fontSize),
      }
    },
    { help: HELP, row },
  )

// Spec: FR-036, IMPS-1143, IMPS-1155
const HIDDEN_SURFACES = new Set(['Search Window', 'Delay Diagnosis Report', 'Properties Panel', 'Resource List', 'Holiday Settings', 'Open As Dialog', 'Difference Review Dialog', 'Help Window'])
// Spec: IMPS-1155
// Why: the T-109 column IMPS-1155 names is headed by the whole word of U-38, not by its first two letters as before.
const ARMED_COLUMN = '\u69CB\u3048\u3066\u3044\u308B\u56F3\u5F62'
// Why: IMPS-1143 as CR-849 amends it leaves IC-171 out too; T-109 has no IC-171 until CR-849 lands, so naming it
// now leaves nothing out today and keeps this press true on both sides of that merge.
const LEFT_OUT_IDS = new Set(['IC-52', 'IC-53', 'IC-75', 'IC-171'])
const listedT109Rows = (): string[] => {
  const out: string[] = []
  for (const row of T_109.rows) {
    const surfaces = bareAll(row.by['\u9762'] ?? '')
    if (LEFT_OUT_IDS.has(row.id)) continue
    if (surfaces.every((one) => HIDDEN_SURFACES.has(one))) continue
    if ((row.by[ARMED_COLUMN] ?? '').includes('AR-3')) continue
    out.push(row.id)
  }
  return out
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

// Spec: FR-036, IMPS-1174, IMPS-1179, IMPS-1180
test('DFC-648: two assignments of one help item stand apart by the dictionary separator, and the wheel is a glyph, not a digit', async () => {
  await openHelp(page)
  const report: string[] = []
  for (const language of ['ja', 'en'] as const) {
    await setHelpLanguage(page, language)
    for (const row of ['IC-12', 'IC-13', 'IC-14', 'IC-15']) {
      const parts = await itemParts(page, row)
      expect(parts, `${row} is an item of the help`).not.toBeNull()
      report.push(`${language} ${row} keys=${JSON.stringify(parts!.keysText)} glyphs=${parts!.keysGlyphs}`)
      expect(parts!.keysText.includes(ALTERNATIVE[language]), `${row} (${language}) joins its two assignments with ${JSON.stringify(ALTERNATIVE[language])}`).toBe(true)
      expect(parts!.keysText.split(ALTERNATIVE[language]).every((one) => one.trim() !== ''), `${row}: no assignment is empty`).toBe(true)
      // Why: a trailing digit would be the wheel drawn as a character; IMPS-1180 asks for the IC-102 glyph.
      expect(/[0-9]$/.test(parts!.keysText.trim()), `${row}: the wheel assignment does not end in a digit`).toBe(false)
      expect(parts!.keysGlyphs, `${row}: the wheel is drawn as a glyph element`).toBeGreaterThan(0)
    }
  }
  await setHelpLanguage(page, 'ja')
  test.info().annotations.push({ type: 'measured', description: report.join('; ') + ' (whether the glyph looks like a digit is left to the eye)' })
})

// Spec: FR-036, IMPS-1160
test('DFC-1004: the help title row stands outside the body, which alone scrolls; no body text shows over the title row', async () => {
  await closeHelp(page)
  const findings: string[] = []
  for (const size of [{ width: 1600, height: 600 }, { width: 1600, height: 1000 }]) {
    await resize(page, size)
    await openHelp(page)
    const structure = await page.evaluate(
      ({ help, title, body }) => {
        const titleEl = document.querySelector(title) as HTMLElement | null
        const bodyEl = document.querySelector(body) as HTMLElement | null
        if (titleEl === null || bodyEl === null) return null
        let scrollingAncestor = false
        for (let at = titleEl.parentElement; at !== null && at !== document.querySelector(help)?.parentElement; at = at.parentElement) {
          const style = getComputedStyle(at)
          if (/(auto|scroll)/.test(style.overflowY) && at.scrollHeight > at.clientHeight + 1) scrollingAncestor = true
        }
        return { scrollingAncestor, bodyOverflow: getComputedStyle(bodyEl).overflowY, bodyScrollable: bodyEl.scrollHeight - bodyEl.clientHeight }
      },
      { help: HELP, title: TITLE_BAR, body: BODY },
    )
    expect(structure, 'the help has a title row and a body').not.toBeNull()
    expect(structure!.scrollingAncestor, 'the title row is not inside a scrolling box').toBe(false)
    const titleBefore = await rectOf(page, TITLE_BAR)
    // Step: scroll the body down, then look at every point of the title row.
    await page.evaluate((body) => {
      const el = document.querySelector(body) as HTMLElement
      el.scrollTop = el.scrollHeight
    }, BODY)
    await nextPaint(page)
    const titleAfter = await rectOf(page, TITLE_BAR)
    const intruders = await page.evaluate(
      ({ title, body }) => {
        const t = (document.querySelector(title) as HTMLElement).getBoundingClientRect()
        const bodyEl = document.querySelector(body) as HTMLElement
        let count = 0
        for (let x = t.left + 2; x < t.right - 2; x += 20)
          for (let y = t.top + 1; y < t.bottom - 0.5; y += 3) {
            const hit = document.elementFromPoint(x, y)
            if (hit !== null && bodyEl.contains(hit)) count++
          }
        return { count, scrollTop: bodyEl.scrollTop }
      },
      { title: TITLE_BAR, body: BODY },
    )
    const firstHeading = await rectOf(page, `${HELP} [data-help-heading]`)
    findings.push(
      `${size.width}x${size.height}: body overflow-y ${structure!.bodyOverflow}, scrollable ${structure!.bodyScrollable}px, scrolled to ${intruders.scrollTop}; title ${said(titleBefore)} -> ${said(titleAfter)}; body points over title ${intruders.count}`,
    )
    expect(intruders.count, 'no point of the title row shows the body').toBe(0)
    expect(Math.abs((titleAfter?.top ?? 0) - (titleBefore?.top ?? 1)), 'the title row does not move with the body').toBeLessThanOrEqual(EDGE)
    await page.evaluate((body) => {
      ;(document.querySelector(body) as HTMLElement).scrollTop = 0
    }, BODY)
    await nextPaint(page)
    const headingAtTop = await rectOf(page, `${HELP} [data-help-heading]`)
    findings.push(`first heading at top ${said(headingAtTop)} (scrolled ${said(firstHeading)})`)
    expect(headingAtTop!.top, 'the title row does not cover the first heading').toBeGreaterThanOrEqual(titleAfter!.bottom - 0.5)
    await closeHelp(page)
  }
  await resize(page, VIEWPORT)
  test.info().annotations.push({ type: 'measured', description: findings.join('; ') })
})

// Spec: FR-036, IMPS-1150, IMPS-1153, IMPS-1168, T-256, S-202, T-335, WB-8, WB-9, IMPS-1169, IMPS-1170
test('DFC-1335: the help lays its blocks in S-202 framed columns in T-256 order, moves by its title bar, resizes by its corner and then scrolls both ways', async () => {
  await openHelp(page)
  const layout = await page.evaluate((help) => {
    const columns = [...document.querySelectorAll(`${help} [data-help-column]`)].map((one) => ({ id: one.getAttribute('data-help-column'), left: one.getBoundingClientRect().left }))
    const blocks = [...document.querySelectorAll(`${help} [data-help-block]`)].map((one) => {
      const style = getComputedStyle(one)
      return { block: one.getAttribute('data-help-block'), style: style.borderTopStyle, width: Number.parseFloat(style.borderTopWidth), sides: [style.borderTopStyle, style.borderRightStyle, style.borderBottomStyle, style.borderLeftStyle] }
    })
    return { columns, blocks }
  }, HELP)
  const order = [...layout.columns].sort((a, b) => a.left - b.left).map((one) => one.id)
  expect(layout.columns.length, `S-202 = ${S_202_COLUMNS} columns`).toBe(S_202_COLUMNS)
  expect(order, 'columns from the left in the row order of T-256').toEqual(['HC-1', 'HC-2', 'HC-4', 'HC-3'])
  for (const block of layout.blocks) {
    expect(block.sides.every((one) => one !== 'none'), `block ${block.block} is framed on all four sides`).toBe(true)
    expect(Math.abs(block.width - S_437_PX), `block ${block.block} frame is S-437 thick`).toBeLessThanOrEqual(0.3)
  }
  // Step: grab the title bar where no entrance is and drag.
  const before = await rectOf(page, HELP)
  const grab = await page.evaluate((title) => {
    const t = (document.querySelector(title) as HTMLElement).getBoundingClientRect()
    return { x: t.left + t.width * 0.4, y: t.top + t.height / 2 }
  }, TITLE_BAR)
  const move = { x: -30, y: -15 }
  await page.mouse.move(grab.x, grab.y)
  await page.mouse.down()
  for (let i = 1; i <= 5; i++) await page.mouse.move(grab.x + (move.x * i) / 5, grab.y + (move.y * i) / 5)
  await page.mouse.up()
  await settle(page)
  const moved = await rectOf(page, HELP)
  expect(Math.abs(moved!.left - before!.left - move.x), 'the help follows the title bar sideways').toBeLessThanOrEqual(EDGE)
  expect(Math.abs(moved!.top - before!.top - move.y), 'the help follows the title bar up').toBeLessThanOrEqual(EDGE)
  // Step: grab the bottom-right corner and pull it in.
  const corner = { x: moved!.right - 2, y: moved!.bottom - 2 }
  const pull = { x: -1350, y: -650 }
  await page.mouse.move(corner.x, corner.y)
  await page.mouse.down()
  for (let i = 1; i <= 6; i++) await page.mouse.move(corner.x + (pull.x * i) / 6, corner.y + (pull.y * i) / 6)
  await page.mouse.up()
  await settle(page)
  const resized = await rectOf(page, HELP)
  const scroll = await page.evaluate((body) => {
    const el = document.querySelector(body) as HTMLElement
    return { sideways: el.scrollWidth - el.clientWidth, down: el.scrollHeight - el.clientHeight, overflowX: getComputedStyle(el).overflowX, overflowY: getComputedStyle(el).overflowY }
  }, BODY)
  const columnsAfter = await page.evaluate((help) => document.querySelectorAll(`${help} [data-help-column]`).length, HELP)
  test.info().annotations.push({
    type: 'measured',
    description: `columns ${order.join(',')}; ${layout.blocks.length} blocks framed ${layout.blocks.map((b) => b.width).join('/')}px; box ${said(before)} -> moved ${said(moved)} -> resized ${said(resized)}; body overflow x ${scroll.sideways}px (${scroll.overflowX}) y ${scroll.down}px (${scroll.overflowY}); columns after resize ${columnsAfter}`,
  })
  expect(resized!.right - resized!.left, 'the corner narrows the help').toBeLessThan(moved!.right - moved!.left - 100)
  expect(resized!.bottom - resized!.top, 'the corner lowers the help').toBeLessThan(moved!.bottom - moved!.top - 100)
  expect(Math.abs(resized!.left - moved!.left), 'the opposite (left) edge stays').toBeLessThanOrEqual(EDGE)
  expect(Math.abs(resized!.top - moved!.top), 'the opposite (top) edge stays').toBeLessThanOrEqual(EDGE)
  expect(columnsAfter, 'the number of columns does not change (IMPS-1170)').toBe(S_202_COLUMNS)
  expect(scroll.sideways, 'the narrowed body scrolls sideways').toBeGreaterThan(0)
  expect(scroll.down, 'the lowered body scrolls down').toBeGreaterThan(0)
  expect(['auto', 'scroll']).toContain(scroll.overflowX)
  expect(['auto', 'scroll']).toContain(scroll.overflowY)
  await closeHelp(page)
})

// Spec: FR-069, IMPS-1085, IMPS-1086, IMPS-1088, IMPS-1091, FR-369, IMPS-1089
test('DFC-1351: the help shows the copyright as a link to S-459 and the licence name on one line, the full text folded', async () => {
  await openHelp(page)
  const legal = await page.evaluate(
    ({ help, repo }) => {
      const link = [...document.querySelectorAll(`${help} a`)].find((one) => one.getAttribute('href') === repo) as HTMLAnchorElement | undefined
      const details = document.querySelector(`${help} details`) as HTMLDetailsElement | null
      const summary = details?.querySelector('summary') ?? null
      const licence = link?.parentElement?.nextElementSibling ?? null
      return {
        linkText: link?.textContent ?? null,
        target: link?.target ?? null,
        rel: link?.rel ?? null,
        linkTop: link?.getBoundingClientRect().top ?? Number.NaN,
        licenceText: licence?.textContent ?? null,
        licenceTop: licence?.getBoundingClientRect().top ?? Number.NaN,
        summaryText: summary?.textContent ?? null,
        summaryTop: summary?.getBoundingClientRect().top ?? Number.NaN,
        open: details?.open ?? null,
      }
    },
    { help: HELP, repo: S_459 },
  )
  expect(legal.linkText, 'the copyright notice is a link to S-459').toMatch(/^Copyright \(c\) \d{4} \S+/)
  expect(legal.target).toBe('_blank')
  const language = (await helpLanguage(page)) as Language
  expect(legal.licenceText, `the licence name line (help language ${language})`).toBe(LICENSED_UNDER[language])
  expect(legal.summaryText, 'the entrance to the full text').toBe(FULL_TEXT[language])
  expect(Math.abs(legal.licenceTop - legal.linkTop), 'licence name on the copyright line').toBeLessThanOrEqual(EDGE)
  expect(Math.abs(legal.summaryTop - legal.linkTop), 'full-text entrance on the copyright line').toBeLessThanOrEqual(EDGE)
  expect(legal.open, 'the full text is folded when the help opens').toBe(false)
  // Step: the press opens a new tab and leaves the GRS page where it is.
  await page.context().route(/^https:\/\/github\.com\//, (route) => route.abort())
  const pageUrl = page.url()
  const [tab] = await Promise.all([page.context().waitForEvent('page'), page.click(`${HELP} a[href="${S_459}"]`)])
  const tabUrl = tab.url() === 'about:blank' ? await tab.waitForURL(/github/, { timeout: 5_000 }).then(() => tab.url()).catch(() => tab.url()) : tab.url()
  await tab.close()
  await page.context().unroute(/^https:\/\/github\.com\//)
  test.info().annotations.push({
    type: 'measured',
    description: `copyright ${JSON.stringify(legal.linkText)} target ${legal.target} rel ${JSON.stringify(legal.rel)} top ${legal.linkTop}; licence ${JSON.stringify(legal.licenceText)} top ${legal.licenceTop}; summary ${JSON.stringify(legal.summaryText)} top ${legal.summaryTop}; open=${legal.open}; pressed: new tab ${tabUrl}, page stays ${page.url() === pageUrl}`,
  })
  expect(page.url(), 'the GRS page itself does not move').toBe(pageUrl)
})

// Spec: FR-036, IMPS-1176, S-436
test('DFC-1365: every help assignment sits at the right end of its item row, at least S-436 after its description', async () => {
  await openHelp(page)
  const rows = await page.evaluate((help) => [...document.querySelectorAll(`${help} [data-row]`)].map((one) => one.getAttribute('data-row') ?? ''), HELP)
  const bad: string[] = []
  let checked = 0
  for (const row of rows) {
    const parts = await itemParts(page, row)
    if (parts === null || parts.keys === null || parts.keysText.trim() === '') continue
    checked++
    const atRight = Math.abs(parts.keys.right - parts.item.right) <= EDGE
    const sameLine = Math.abs(parts.keys.top - parts.descriptionTop) <= EDGE
    const gapOk = !sameLine || parts.keys.left - parts.descriptionRight >= S_436_EM * parts.font - 0.5
    if (!atRight || !gapOk) bad.push(`${row}: keys right ${parts.keys.right.toFixed(1)} vs item ${parts.item.right.toFixed(1)}, gap ${(parts.keys.left - parts.descriptionRight).toFixed(1)}px font ${parts.font}`)
  }
  test.info().annotations.push({ type: 'measured', description: `${checked} items with assignments; off the right end or under S-436: ${bad.length} ${bad.slice(0, 5).join('; ')}` })
  expect(checked).toBeGreaterThan(20)
  expect(bad).toEqual([])
})

// Spec: FR-036, IMPS-1142, IMPS-1143, IMPS-1151
test('DFC-1710: every help block carries its dictionary heading, and the left-out entrances are not drawn', async () => {
  await openHelp(page)
  const report: string[] = []
  for (const language of ['ja', 'en'] as const) {
    await setHelpLanguage(page, language)
    const blocks = await page.evaluate(
      (help) =>
        [...document.querySelectorAll(`${help} [data-help-block]`)].map((one) => ({
          block: one.getAttribute('data-help-block') ?? '',
          heading: one.querySelector('[data-help-heading]')?.textContent ?? null,
        })),
      HELP,
    )
    report.push(`${language}: ${blocks.map((b) => `${b.block}=${JSON.stringify(b.heading)}`).join(', ')}`)
    expect(blocks.map((b) => b.block).sort()).toEqual(WORDS.helpHeadings.map((h) => h.block).sort())
    for (const b of blocks) expect(b.heading, `block ${b.block} heading (${language})`).toBe(wordOf(WORDS.helpHeadings, (h) => h.block === b.block, b.block)[language])
  }
  await setHelpLanguage(page, 'ja')
  const leftOut = await page.evaluate((help) => ['IC-52', 'IC-53', 'IC-75'].filter((id) => document.querySelector(`${help} [data-row="${id}"]`) !== null), HELP)
  report.push(`left-out rows drawn: ${leftOut.length}`)
  test.info().annotations.push({ type: 'measured', description: report.join('; ') })
  expect(leftOut).toEqual([])
})

// Spec: FR-036, IMPS-1161, T-335, WB-3
test('DFC-1880: the maximized help fills the Schedule Canvas, from the App Header bottom to the window bottom, and leaves the header uncovered', async () => {
  await openHelp(page)
  await page.click(`${TITLE_BAR} [data-icon="IC-130"]`)
  await settle(page)
  const box = await rectOf(page, HELP)
  const header = await rectOf(page, HEADER)
  const viewport = page.viewportSize()!
  test.info().annotations.push({ type: 'measured', description: `maximized help ${said(box)}; header ${said(header)}; viewport ${viewport.width}x${viewport.height}` })
  expect(Math.abs(box!.left - 0)).toBeLessThanOrEqual(EDGE)
  expect(Math.abs(box!.right - viewport.width)).toBeLessThanOrEqual(EDGE)
  expect(Math.abs(box!.top - header!.bottom), 'the top edge is the App Header bottom').toBeLessThanOrEqual(EDGE)
  expect(Math.abs(box!.bottom - viewport.height)).toBeLessThanOrEqual(EDGE)
  await page.click(`${TITLE_BAR} [data-icon="IC-131"]`)
  await settle(page)
  await closeHelp(page)
})

// Spec: FR-036, IMPS-1165, T-025, MC-6, MC-11
test('DFC-2045: the help opened at its default size needs no scroll either way, ja and en, at 1920x1080 and 1280x627', async () => {
  const report: string[] = []
  const bad: string[] = []
  for (const size of [{ width: 1920, height: 1080 }, { width: 1280, height: 627 }]) {
    await closeHelp(page)
    await resize(page, size)
    await openHelp(page)
    for (const language of ['ja', 'en'] as const) {
      await setHelpLanguage(page, language)
      const s = await page.evaluate((body) => {
        const el = document.querySelector(body) as HTMLElement
        return { down: el.scrollHeight - el.clientHeight, sideways: el.scrollWidth - el.clientWidth, height: el.clientHeight }
      }, BODY)
      report.push(`${size.width}x${size.height} ${language}: overflow down ${s.down}px sideways ${s.sideways}px (body ${s.height}px)`)
      if (s.down > 1 || s.sideways > 1) bad.push(`${size.width}x${size.height} ${language}`)
    }
    await setHelpLanguage(page, 'ja')
  }
  await closeHelp(page)
  await resize(page, VIEWPORT)
  test.info().annotations.push({ type: 'measured', description: report.join('; ') + ' (MC-11 taken as the CSS window the spec names; the real 150% screen is a hand check)' })
  expect(bad).toEqual([])
})

// Spec: FR-036, IMPS-1156
test('DFC-2046: the IC-54 item adds its dictionary words in round brackets after the name', async () => {
  await openHelp(page)
  const report: string[] = []
  for (const language of ['ja', 'en'] as const) {
    await setHelpLanguage(page, language)
    const parts = await itemParts(page, 'IC-54')
    report.push(`${language}: ${JSON.stringify(parts?.description)}`)
    expect(NOTE_IC_54[language].startsWith('(') && NOTE_IC_54[language].endsWith(')'), 'the dictionary holds the brackets').toBe(true)
    expect(parts?.description).toBe(`${labelOf('IC-54')[language]} ${NOTE_IC_54[language]}`)
  }
  await setHelpLanguage(page, 'ja')
  test.info().annotations.push({ type: 'measured', description: report.join('; ') })
})

const linkLook = (page: Page, selector: string) =>
  page.evaluate((wanted) => {
    const a = document.querySelector(wanted) as HTMLAnchorElement | null
    if (a === null) return null
    const style = getComputedStyle(a)
    return { href: a.getAttribute('href'), text: a.textContent, target: a.target, color: style.color, line: style.textDecorationLine, top: a.getBoundingClientRect().top, bottom: a.getBoundingClientRect().bottom }
  }, selector)

// Spec: FR-036, IMPS-1145, IMPS-1146, S-350, S-583, S-503
test('DFC-3000: two help links over the basics block -- the download page then the overview page with ?lang= -- blue underlined, in a new tab', async () => {
  await openHelp(page)
  const report: string[] = []
  for (const language of ['ja', 'en'] as const) {
    await setHelpLanguage(page, language)
    const download = await linkLook(page, `${HELP} [data-help-link="download"] a`)
    const about = await linkLook(page, `${HELP} [data-help-link="about"] a`)
    const basics = await rectOf(page, `${HELP} [data-help-block="basics"]`)
    report.push(`${language}: ${JSON.stringify(download)} ${JSON.stringify(about)} basics top ${basics?.top}`)
    expect(download?.href).toBe(S_350)
    expect(S_350.endsWith('/'), 'S-350 ends with /').toBe(true)
    expect(about?.href).toBe(`${S_583}?lang=${language}`)
    expect(download?.text).toBe(LINK_DOWNLOAD[language])
    expect(about?.text).toBe(LINK_ABOUT[language])
    for (const link of [download, about]) {
      expect(link?.target).toBe('_blank')
      expect(link?.color).toBe(hexToRgb(S_503.light))
      expect(link?.line).toContain('underline')
    }
    expect(download!.top, 'download above overview').toBeLessThan(about!.top)
    expect(about!.bottom, 'both above the basics block').toBeLessThanOrEqual(basics!.top + 0.5)
  }
  await setHelpLanguage(page, 'ja')
  test.info().annotations.push({ type: 'measured', description: report.join('; ') })
})

// Spec: FR-036, IMPS-1146, IMPS-1157, FR-069
test('DFC-3001: no note mark in the help; the IC-20 item carries an unbracketed blue underlined link to S-350', async () => {
  await openHelp(page)
  const report: string[] = []
  for (const language of ['ja', 'en'] as const) {
    await setHelpLanguage(page, language)
    const text = await page.evaluate((help) => {
      const root = document.querySelector(help) as HTMLElement
      const clone = root.cloneNode(true) as HTMLElement
      clone.querySelectorAll('details > :not(summary)').forEach((one) => one.remove())
      return clone.textContent ?? ''
    }, HELP)
    const item = await page.evaluate((help) => {
      const row = document.querySelector(`${help} [data-row="IC-20"]`) as HTMLElement | null
      return row === null ? null : { text: row.textContent ?? '' }
    }, HELP)
    const link = await linkLook(page, `${HELP} [data-row="IC-20"] a`)
    report.push(`${language}: note marks ${(text.match(/\u203B/g) ?? []).length}, .mcpb ${text.includes('.mcpb')}, IC-20 ${JSON.stringify(item?.text)}, link ${JSON.stringify(link)}`)
    expect(text.includes('\u203B'), 'no note mark') .toBe(false)
    expect(text.includes('.mcpb')).toBe(false)
    expect(link?.href).toBe(S_350)
    expect(link?.text).toBe(LINK_AGENT[language])
    expect(link?.target).toBe('_blank')
    expect(link?.color).toBe(hexToRgb(S_503.light))
    expect(link?.line).toContain('underline')
    expect(item?.text.startsWith(labelOf('IC-20')[language]), 'the name comes first').toBe(true)
    expect(item?.text.includes(`(${LINK_AGENT[language]})`), 'the link is not in brackets').toBe(false)
  }
  await setHelpLanguage(page, 'ja')
  test.info().annotations.push({ type: 'measured', description: report.join('; ') })
})

// Spec: FR-036, IMPS-1146, FR-069, S-503
test('DFC-3002: the help copyright notice is drawn in S-503 with an underline, light and dark', async () => {
  await openHelp(page)
  const light = await linkLook(page, `${HELP} a[href="${S_459}"]`)
  await page.mouse.move(VIEWPORT.width / 2, 14)
  await page.click(`${HEADER} [data-icon="IC-16"]`)
  await settle(page)
  const dark = await linkLook(page, `${HELP} a[href="${S_459}"]`)
  await page.click(`${HEADER} [data-icon="IC-16"]`)
  await settle(page)
  test.info().annotations.push({ type: 'measured', description: `light ${light?.color} ${light?.line}; dark ${dark?.color} ${dark?.line}; S-503 ${S_503.light}/${S_503.dark}` })
  expect(light?.color).toBe(hexToRgb(S_503.light))
  expect(dark?.color).toBe(hexToRgb(S_503.dark))
  expect(light?.line).toContain('underline')
  expect(dark?.line).toContain('underline')
})

const summaryCenter = (page: Page) =>
  page.evaluate((help) => {
    const s = (document.querySelector(`${help} details > summary`) as HTMLElement).getBoundingClientRect()
    const range = document.createRange()
    const summary = document.querySelector(`${help} details > summary`) as HTMLElement
    range.selectNodeContents(summary)
    const text = range.getBoundingClientRect()
    const r = text.width > 0 ? text : s
    return { x: r.left + Math.min(r.width / 2, 20), y: r.top + r.height / 2 }
  }, HELP)
const isOpen = (page: Page): Promise<boolean> => page.evaluate((help) => (document.querySelector(`${help} details`) as HTMLDetailsElement).open, HELP)

// Spec: FR-069, IMPS-1085, FR-370
test('DFC-3473: pressing the full-text entrance where the help lies over the schedule opens the text, and a second press folds it', async () => {
  await openHelp(page)
  const at = await summaryCenter(page)
  const canvas = await rectOf(page, CANVAS)
  const overCanvas = canvas !== null && at.x >= canvas.left && at.x < canvas.right && at.y >= canvas.top && at.y < canvas.bottom
  await page.mouse.click(at.x, at.y)
  await settle(page)
  const opened = await isOpen(page)
  const again = await summaryCenter(page)
  await page.mouse.click(again.x, again.y)
  await settle(page)
  const folded = !(await isOpen(page))
  test.info().annotations.push({ type: 'measured', description: `pressed at (${at.x.toFixed(0)},${at.y.toFixed(0)}), over the Schedule Canvas box ${overCanvas}; opened ${opened}; second press folded ${folded}` })
  expect(overCanvas, 'the entrance lies over the schedule area').toBe(true)
  expect(opened).toBe(true)
  expect(folded).toBe(true)
})

// Spec: FR-370, FR-069, IMPS-1092, T-335, WB-3
test('DFC-3003: opening the full text stretches the help down to the window bottom with the scroll inside the help; folding gives the old box back', async () => {
  await closeHelp(page)
  await openHelp(page)
  const before = await rectOf(page, HELP)
  const at = await summaryCenter(page)
  await page.mouse.click(at.x, at.y)
  await settle(page)
  const stretched = await rectOf(page, HELP)
  const viewport = page.viewportSize()!
  const scroll = await page.evaluate(
    ({ body, help }) => {
      const el = document.querySelector(body) as HTMLElement
      return {
        down: el.scrollHeight - el.clientHeight,
        overflowY: getComputedStyle(el).overflowY,
        bodyRight: el.getBoundingClientRect().right,
        helpRight: (document.querySelector(help) as HTMLElement).getBoundingClientRect().right,
        page: document.scrollingElement!.scrollHeight - document.scrollingElement!.clientHeight,
      }
    },
    { body: BODY, help: HELP },
  )
  const again = await summaryCenter(page)
  await page.mouse.click(again.x, again.y)
  await settle(page)
  const folded = await rectOf(page, HELP)
  test.info().annotations.push({
    type: 'measured',
    description: `help ${said(before)} -> opened ${said(stretched)} (viewport bottom ${viewport.height}) -> folded ${said(folded)}; body scrolls ${scroll.down}px (${scroll.overflowY}), body right ${scroll.bodyRight.toFixed(1)} help right ${scroll.helpRight.toFixed(1)}, page overflow ${scroll.page}px`,
  })
  expect(Math.abs(stretched!.bottom - viewport.height), 'the bottom edge reaches the window bottom').toBeLessThanOrEqual(EDGE)
  expect(Math.abs(stretched!.top - before!.top), 'the top edge stays').toBeLessThanOrEqual(EDGE)
  expect(scroll.down, 'the full text scrolls inside the help body').toBeGreaterThan(0)
  expect(['auto', 'scroll']).toContain(scroll.overflowY)
  expect(Math.abs(scroll.bodyRight - scroll.helpRight), 'the scrolling body reaches the right side of the help').toBeLessThanOrEqual(2)
  expect(scroll.page, 'the page itself does not scroll').toBeLessThanOrEqual(0)
  for (const side of ['left', 'top', 'right', 'bottom'] as const) expect(Math.abs(folded![side] - before![side]), `folded ${side}`).toBeLessThanOrEqual(EDGE)
})

// Spec: FR-036, IMPS-1140
test('DFC-3004: the basics block lists MK-2, MK-5, MK-7 and none of MK-15, MK-16, MK-17', async () => {
  await openHelp(page)
  const rows = await page.evaluate((help) => [...document.querySelectorAll(`${help} [data-table="T-023"]`)].map((one) => one.getAttribute('data-row')), HELP)
  test.info().annotations.push({ type: 'measured', description: `T-023 rows in the help: ${rows.join(', ')}` })
  expect([...rows].sort()).toEqual(['MK-2', 'MK-5', 'MK-7'])
})

// Spec: FR-036, IMPS-1140, IMPS-1143, IMPS-1155
test('DFC-3005: the help lists exactly the T-109 rows FR-036 keeps, and no row outside T-109', async () => {
  await openHelp(page)
  const drawn = await page.evaluate((help) => [...document.querySelectorAll(`${help} [data-table="T-109"][data-row]`)].map((one) => one.getAttribute('data-row') ?? ''), HELP)
  const icons = await page.evaluate((help) => [...document.querySelectorAll(`${help} [data-icon]`)].map((one) => one.getAttribute('data-icon') ?? ''), HELP)
  const known = new Set(T_109.rows.map((row) => row.id))
  expect(T_109.rows.some((row) => (row.by[ARMED_COLUMN] ?? '').includes('AR-3')), 'premise: T-109 still has the column IMPS-1155 merges by').toBe(true)
  const expected = listedT109Rows()
  const missing = expected.filter((id) => !drawn.includes(id))
  const extra = drawn.filter((id) => !expected.includes(id))
  const unknown = [...drawn, ...icons].filter((id) => id.startsWith('IC-') && !known.has(id))
  test.info().annotations.push({ type: 'measured', description: `${drawn.length} T-109 items drawn, ${expected.length} expected; missing ${missing.join(',') || 'none'}; extra ${extra.join(',') || 'none'}; ids outside T-109 ${unknown.join(',') || 'none'}` })
  expect(unknown).toEqual([])
  expect(missing).toEqual([])
  expect(extra).toEqual([])
})

const TOOLTIP = '[data-role="Tooltip"] [role="tooltip"]'
const HINT_DELAY_MS = numberOf(bare(rowOf(specTable('T-212'), 'S-124').cells[2] ?? ''))
const PALETTE = roleOf('U-26')
const ROSTER = roleOf('U-49')
const SEARCH = roleOf('U-64')

const frontPointOf = (page: Page, selector: string) =>
  page.evaluate((wanted) => {
    for (const one of document.querySelectorAll(wanted)) {
      const r = one.getBoundingClientRect()
      for (const f of [0.5, 0.3, 0.7]) {
        const x = r.left + r.width * f
        const y = r.top + r.height * 0.5
        const hit = document.elementFromPoint(x, y)
        if (hit !== null && one.contains(hit)) return { x, y, left: r.left, right: r.right, bottom: r.bottom }
      }
    }
    return null
  }, selector)

const hintUnder = async (page: Page, selector: string) => {
  await page.mouse.move(1, VIEWPORT.height / 2)
  await expect(page.locator(TOOLTIP)).toHaveCount(0)
  const at = await frontPointOf(page, selector)
  if (at === null) throw new Error(`no point of ${selector} is in front`)
  await page.mouse.move(at.x, at.y)
  await page.waitForSelector(TOOLTIP, { timeout: HINT_DELAY_MS * 3 + 2_000 }).catch(() => undefined)
  const hints = await page.evaluate((tip) => [...document.querySelectorAll(tip)].map((one) => { const r = one.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, text: one.textContent ?? '' } }), TOOLTIP)
  return { at, hints }
}
const sitsUnder = (hint: { left: number; right: number; top: number }, target: { left: number; right: number; bottom: number }): boolean =>
  hint.top >= target.bottom - 1 && (Math.abs(hint.left - target.left) <= EDGE || Math.abs(hint.right - target.right) <= EDGE)

// Spec: IN-3, IN-7, UZ-7, UZ-13
test('DFC-1287: with the help and another window both open, each close entrance shows its own one explanation under itself', async () => {
  await openHelp(page)
  const report: string[] = []
  const pairs: Array<{ name: string; open: () => Promise<void>; other: string; close: () => Promise<void> }> = [
    {
      name: 'Resource List',
      open: async () => {
        await page.click(`${PALETTE} [data-icon="IC-62"]`)
        await page.waitForSelector(ROSTER)
      },
      other: `${ROSTER} [data-window-grab] [data-icon="IC-52"]`,
      close: async () => page.click(`${ROSTER} [data-window-grab] [data-icon="IC-52"]`),
    },
    {
      name: 'Search Window',
      open: async () => {
        await page.mouse.move(VIEWPORT.width / 2, 14)
        await page.click(`${HEADER} [data-icon="IC-117"]`)
        await page.waitForSelector(SEARCH)
      },
      other: `${SEARCH} [data-window-grab] [data-icon="IC-52"]`,
      close: async () => page.click(`${SEARCH} [data-window-grab] [data-icon="IC-52"]`),
    },
  ]
  for (const pair of pairs) {
    await pair.open()
    await settle(page)
    const onHelp = await hintUnder(page, `${TITLE_BAR} [data-icon="IC-52"]`)
    const onOther = await hintUnder(page, pair.other)
    report.push(`${pair.name}: help [x] -> ${onHelp.hints.length} hint(s) ${JSON.stringify(onHelp.hints)} for ${JSON.stringify(onHelp.at)}; its [x] -> ${onOther.hints.length} hint(s) ${JSON.stringify(onOther.hints)} for ${JSON.stringify(onOther.at)}`)
    expect(onHelp.hints.length, `${pair.name}: one explanation over the help [x]`).toBe(1)
    expect(sitsUnder(onHelp.hints[0]!, onHelp.at), `${pair.name}: the explanation stands under the help [x]`).toBe(true)
    expect(onOther.hints.length, `${pair.name}: one explanation over its [x]`).toBe(1)
    expect(sitsUnder(onOther.hints[0]!, onOther.at), `${pair.name}: the explanation stands under its own [x]`).toBe(true)
    expect(sitsUnder(onOther.hints[0]!, onHelp.at), `${pair.name}: not under the help [x]`).toBe(false)
    await page.mouse.move(1, VIEWPORT.height / 2)
    await pair.close()
    await settle(page)
  }
  test.info().annotations.push({ type: 'measured', description: report.join('; ') })
})
