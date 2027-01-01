// File: press-c2-search-window.test: Press (prebeta 2026-12): ledger rows at jissoku-machi pressed on the shipped build dist/index.html. Spec-only.

import { chromium, expect, test, type Browser, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { VIEWPORT, launch, nextPaint, settle } from '../../use-case/uc-harness'
import { bare, specTable, unbroken } from '../../contract/spec-table'
import { shownCursorAt, taskBodyPoint, watchPointerCapture } from '../live-app'
import { listedRowCount, throughTableBox } from '../table-window-rows'
import { cancelRelayDialog } from '../relay-dialog'

test.describe.configure({ mode: 'serial', timeout: 180_000 })

const roleOf = (id: string): string => `[data-role="${bare(specTable('T-103').rows.find((one) => one.id === id)?.cells[0] ?? '')}"]`
const P = roleOf('U-64')
const REPORT = roleOf('U-66')
const BAND = roleOf('U-67')
const TOOLTIP = '[data-role="Tooltip"]'
const CANVAS_SVG = '[data-role="Schedule Canvas"] svg'

const cellOf = (table: string, id: string, heading: string): string =>
  unbroken(specTable(table).rows.find((one) => one.id === id)?.by[heading] ?? '')
const pxOf = (table: string, id: string, heading: string): number => Number(/(\d+(?:\.\d+)?)\s*px/.exec(cellOf(table, id, heading))?.[1] ?? 'NaN')
const rgbOf = (hex: string): string => {
  const n = Number.parseInt(hex.replace('#', ''), 16)
  return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`
}

type Words = { readonly ja: string; readonly en: string }
const WORDS = JSON.parse(readFileSync(resolve('docs/spec/_source/display-words.json'), 'utf8')) as Record<
  string,
  readonly { readonly part?: string; readonly specTableRowId?: string; readonly name?: string; readonly text?: Words; readonly heading?: Words; readonly label?: Words }[]
>
const wordOf = (group: string, key: string): Words => {
  const found = (WORDS[group] ?? []).find((one) => one.part === key || one.specTableRowId === key || one.name === key)
  const words = found?.text ?? found?.heading ?? found?.label
  if (words === undefined) throw new Error(`the dictionary has no ${group}/${key}`)
  return words
}

const PROGRESS_ASCENDING = ['PS-1', 'PS-5', 'PS-2', 'PS-4', 'PS-3']
const STATUS_RANK = new Map(PROGRESS_ASCENDING.map((id, at) => [wordOf('progressStatuses', id).ja, at]))
const DIAGNOSIS_ASCENDING = ['DG-1', 'DK-1', 'DK-2', 'DG-2', 'DG-3', 'DG-4', 'DX-9']
const DIAGNOSIS_RANK = new Map(DIAGNOSIS_ASCENDING.map((id, at) => [wordOf('delayReportStatuses', id).ja, at]))

interface Box {
  readonly x: number
  readonly y: number
  readonly right: number
  readonly bottom: number
  readonly width: number
  readonly height: number
}

let page: Page

const boxOf = (selector: string): Promise<Box | null> =>
  page.evaluate((wanted: string) => {
    const element = document.querySelector(wanted)
    if (element === null || element.getClientRects().length === 0) return null
    const r = element.getBoundingClientRect()
    return { x: r.x, y: r.y, right: r.right, bottom: r.bottom, width: r.width, height: r.height }
  }, selector)

const pressAt = async (x: number, y: number): Promise<void> => {
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.up()
  await settle(page)
}

const pressSelector = async (selector: string): Promise<void> => {
  const box = await boxOf(selector)
  expect(box, `${selector} is on the screen`).not.toBeNull()
  if (box !== null) await pressAt(box.x + box.width / 2, box.y + box.height / 2)
}

const hoverSelector = async (selector: string): Promise<void> => {
  const box = await boxOf(selector)
  if (box === null) throw new Error(`${selector} is not on the screen`)
  await page.mouse.move(box.x + box.width / 2 - 3, box.y + box.height / 2)
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await settle(page)
}

const dragFromTo = async (from: { x: number; y: number }, to: { x: number; y: number }): Promise<void> => {
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 4 })
  await page.mouse.move(to.x, to.y, { steps: 4 })
  await page.mouse.up()
  await settle(page)
}

const headings = (window = P): Promise<{ readonly column: string; readonly box: Box }[]> =>
  page.evaluate((asked: string) => {
    return Array.from(document.querySelectorAll(`${asked} thead th`)).map((cell) => {
      const r = cell.getBoundingClientRect()
      return { column: cell.getAttribute('data-column') ?? '', box: { x: r.x, y: r.y, right: r.right, bottom: r.bottom, width: r.width, height: r.height } }
    })
  }, window)

const headingOf = async (column: string, window = P): Promise<Box> => {
  const found = (await headings(window)).find((one) => one.column === column)
  if (found === undefined) throw new Error(`${window} draws no ${column} heading`)
  return found.box
}

const columnWords = (column: string, window = P): Promise<string[]> =>
  page.evaluate(
    (asked: { window: string; column: string }) => {
      const heads = Array.from(document.querySelectorAll(`${asked.window} thead th`))
      const at = heads.findIndex((one) => one.getAttribute('data-column') === asked.column)
      const lines = Array.from(document.querySelectorAll(`${asked.window} tbody tr`))
      return [...new Set(lines.map((one) => one.getAttribute('data-row-at')))]
        .map((rowAt) => lines.filter((one) => one.getAttribute('data-row-at') === rowAt))
        .filter((row) => (row[0]?.getClientRects().length ?? 0) > 0)
        .map((row) => (row.flatMap((one) => Array.from(one.children))[at]?.textContent ?? '').trim())
    },
    { window, column },
  )

const everyColumnWord = async (column: string): Promise<string[]> => {
  const read = await throughTableBox(page, P, () =>
    page.evaluate(
      (asked: { window: string; column: string }) => {
        const at = Array.from(document.querySelectorAll(`${asked.window} thead th`)).findIndex((one) => one.getAttribute('data-column') === asked.column)
        const lines = Array.from(document.querySelectorAll(`${asked.window} tbody tr`))
        return [...new Set(lines.map((one) => one.getAttribute('data-row-at')))].map((rowAt): [string, string] => [
          rowAt ?? '',
          (lines.filter((one) => one.getAttribute('data-row-at') === rowAt).flatMap((one) => Array.from(one.children))[at]?.textContent ?? '').trim(),
        ])
      },
      { window: P, column },
    ),
  )
  return [...new Map(read).values()]
}

const everyListedUid = async (): Promise<string[]> => {
  const read = await throughTableBox(page, P, () =>
    page.evaluate((asked: string) => {
      const lines = Array.from(document.querySelectorAll(`${asked} tbody tr`))
      return [...new Set(lines.map((one) => one.getAttribute('data-row-at')))].map((rowAt): [number, string] => [
        Number(rowAt),
        lines.filter((one) => one.getAttribute('data-row-at') === rowAt).map((one) => one.querySelector('[data-search-task]')).find((one) => one !== null)?.getAttribute('data-search-task') ?? '',
      ])
    }, P),
  )
  return [...new Map(read).entries()].sort((a, b) => a[0] - b[0]).map((one) => one[1])
}

const checkedUids = (): Promise<string[]> =>
  page.evaluate((asked: string) => {
    return Array.from(document.querySelectorAll<HTMLInputElement>(`${asked} tbody input[data-visibility-key]`))
      .filter((one) => one.checked)
      .map((one) => one.getAttribute('data-visibility-key') ?? '')
  }, P)

// Why: CR-892 (IMPS-2059) draws only the rows near the view; the last row's place counts every listed row.
const rowCount = (): Promise<number> => listedRowCount(page, P)

const everyCheckedUid = async (): Promise<string[]> => [...new Set(await throughTableBox(page, P, checkedUids))]

const filterMarks = (): Promise<{ readonly value: string; readonly label: string; readonly checked: boolean }[]> =>
  page.evaluate((asked: string) => {
    return Array.from(document.querySelectorAll<HTMLInputElement>(`${asked} [data-search-filter-menu] input[type="checkbox"]`)).map((mark) => ({
      value: mark.getAttribute('data-search-filter-value') ?? '',
      label: (mark.closest('label')?.textContent ?? '').trim(),
      checked: mark.checked,
    }))
  }, P)

const menuCount = (): Promise<number> => page.locator(`${P} [data-search-filter-menu]`).count()
// Spec: IF-9
// Why: the question IF-9 answers -- is the focus in a field that takes typed text -- read off the page.
const focusedTextField = (): Promise<boolean> =>
  page.evaluate(() => {
    const at = document.activeElement
    if (at instanceof HTMLTextAreaElement) return true
    if (at instanceof HTMLInputElement) return ['text', 'search', ''].includes(at.type)
    return at instanceof HTMLElement && at.isContentEditable
  })

// Why: the table scrolls sideways, and a heading near the right edge can lie under the table's vertical scrollbar
// (measured in Chromium on Linux: SQ-13's IC-122 at x 947 in a 960 px window), so the heading is scrolled into view first.
const openFilter = async (column: string): Promise<void> => {
  await page.evaluate((asked: string) => document.querySelector(asked)?.scrollIntoView({ block: 'nearest', inline: 'nearest' }), `${P} thead th[data-column="${column}"]`)
  await pressSelector(`${P} thead th[data-column="${column}"] [data-icon="IC-122"]`)
  await expect(page.locator(`${P} [data-search-filter-menu]`)).toHaveCount(1)
}

const closeFilterByEsc = async (): Promise<void> => {
  if ((await menuCount()) > 0) {
    await page.keyboard.press('Escape')
    await settle(page)
  }
}

const isEnabled = (selector: string): Promise<boolean> =>
  page.evaluate((wanted: string) => document.querySelector(wanted)?.getAttribute('data-enabled') === 'true', selector)

const clearViews = async (): Promise<void> => {
  await closeFilterByEsc()
  if (await isEnabled(`${P} [data-icon="IC-153"]`)) await pressSelector(`${P} [data-icon="IC-153"]`)
}

const openPanel = async (): Promise<void> => {
  if ((await page.locator(P).count()) === 0 || (await page.locator(`${P} tbody`).count()) === 0) {
    await page.mouse.move(VIEWPORT.width / 2, VIEWPORT.height / 2)
    await page.keyboard.press('Control+f')
    await settle(page)
  }
  await expect(page.locator(`${P} tbody tr`).first()).toBeVisible()
}

const typeWord = async (word: string): Promise<void> => {
  const field = page.locator(`${P} input[data-search-word]`)
  await field.click()
  await page.keyboard.press('Control+a')
  if (word === '') await page.keyboard.press('Backspace')
  else await page.keyboard.type(word)
  await settle(page)
}

const tooltipOver = async (selector: string): Promise<string> => {
  await hoverSelector(selector)
  await expect.poll(() => page.locator(TOOLTIP).innerText(), { timeout: 5_000 }).not.toBe('')
  return page.locator(TOOLTIP).innerText()
}

const drawnTaskUids = (): Promise<string[]> =>
  page.evaluate((selector: string) => {
    const out = new Set<string>()
    for (const one of Array.from(document.querySelectorAll(`${selector} [data-figure$="-plan"]`))) {
      const uid = /^task-(\d+)-plan$/.exec(one.getAttribute('data-figure') ?? '')?.[1]
      if (uid !== undefined) out.add(uid)
    }
    return [...out]
  }, CANVAS_SVG)

const setLanguage = async (language: 'ja' | 'en'): Promise<void> => {
  const button = '[data-role="App Header"] [data-icon="IC-21"]'
  for (let i = 0; i < 3 && (await page.getAttribute(button, 'data-language')) !== language; i++) await pressSelector(button)
  expect(await page.getAttribute(button, 'data-language')).toBe(language)
}

// Why: a cell or heading word cut by the ellipsis is wider inside than its box.
const clippedStatus = (): Promise<string[]> =>
  page.evaluate((asked: string) => {
    const heads = Array.from(document.querySelectorAll(`${asked} thead th`))
    const at = heads.findIndex((one) => one.getAttribute('data-column') === 'SQ-5')
    const out: string[] = []
    const head = heads[at] as HTMLElement
    const word = head.querySelector('span')
    if (word !== null && word.scrollWidth > word.clientWidth + 0.5) out.push(`heading "${word.textContent ?? ''}"`)
    if (head.scrollWidth > head.clientWidth + 0.5) out.push('heading cell')
    const lines = Array.from(document.querySelectorAll(`${asked} tbody tr`))
    const rows = [...new Set(lines.map((one) => one.getAttribute('data-row-at')))].map((rowAt) =>
      lines.filter((one) => one.getAttribute('data-row-at') === rowAt).flatMap((one) => Array.from(one.children)))
    for (const row of rows) {
      const cell = row[at] as HTMLElement | undefined
      if (cell !== undefined && cell.scrollWidth > cell.clientWidth + 0.5) out.push(`"${cell.textContent ?? ''}"`)
    }
    return out
  }, P)

let browser: Browser

// Why: Playwright hides the scrollbars by default; the table's vertical scrollbar is part of what SV-18 measures.
test.beforeAll(async () => {
  browser = await chromium.launch({ ignoreDefaultArgs: ['--hide-scrollbars'] })
  page = await browser.newPage({ viewport: VIEWPORT, locale: 'ja-JP' })
  await launch(page)
  await openPanel()
})
test.afterAll(async () => {
  await page.close()
  await browser.close()
})

// Spec: TV-2, TV-5, SQ-10, SV-7
test('DFC-3303: every Visibility box starts unchecked, SQ-10 has no IC-122, and IC-143 is off with its reason', async () => {
  const boxes = await page.evaluate((asked: string) => {
    const all = Array.from(document.querySelectorAll<HTMLInputElement>(`${asked} tbody input[data-visibility-key]`))
    const head = document.querySelector<HTMLInputElement>(`${asked} thead input[data-search-shown-all]`)
    return { rows: all.length, checked: all.filter((one) => one.checked).length, head: head?.checked ?? null }
  }, P)
  const funnelOnSq10 = await page.locator(`${P} thead th[data-column="SQ-10"] [data-icon="IC-122"]`).count()
  const eyeOn = await isEnabled(`${P} [data-icon="IC-143"]`)
  const reason = await tooltipOver(`${P} [data-icon="IC-143"]`)
  test.info().annotations.push({
    type: 'measured',
    description: `rows ${boxes.rows}, checked ${boxes.checked}, heading box checked=${String(boxes.head)}, IC-122 on SQ-10: ${funnelOnSq10}, IC-143 enabled=${String(eyeOn)}, tooltip "${reason.replace(/\s+/g, ' ')}"`,
  })
  expect(boxes.rows).toBeGreaterThan(0)
  expect(boxes.checked, 'TV-2: no row is checked at first').toBe(0)
  expect(boxes.head, 'SQ-10: the heading box starts empty').toBe(false)
  expect(funnelOnSq10, 'SV-7: no IC-122 on the Visibility column').toBe(0)
  expect(eyeOn, 'TV-5: IC-143 is off while no row is checked').toBe(false)
  expect(reason, 'TV-5: the reason is in the hint').toContain(wordOf('searchWindow', 'nothingChecked').ja)
})

// Spec: SQ-10, TV-5
test('DFC-3304: the heading box checks the listed rows first, then unchecks every row; IC-143 is pressable while any is checked', async () => {
  const total = await rowCount()
  const word = (await columnWords('SQ-2')).find((one) => one !== '')?.split(', ')[0] ?? ''
  expect(word, 'premise: some task has an assignee').not.toBe('')
  await typeWord(word)
  const listed = await everyListedUid()
  expect(listed.length, 'premise: the word narrows the table').toBeLessThan(total)
  await pressSelector(`${P} thead input[data-search-shown-all]`)
  const afterFirst = await everyCheckedUid()
  const eyeAfterFirst = await isEnabled(`${P} [data-icon="IC-143"]`)
  await typeWord('')
  expect(await rowCount()).toBe(total)
  const stillChecked = await everyCheckedUid()
  await pressSelector(`${P} thead input[data-search-shown-all]`)
  const afterSecond = await everyCheckedUid()
  const eyeAfterSecond = await isEnabled(`${P} [data-icon="IC-143"]`)
  test.info().annotations.push({
    type: 'measured',
    description: `word "${word}" listed ${listed.length}/${total}; 1st press checked ${afterFirst.length} (IC-143 enabled=${String(eyeAfterFirst)}); after clearing the word ${stillChecked.length} checked; 2nd press left ${afterSecond.length} checked (IC-143 enabled=${String(eyeAfterSecond)})`,
  })
  expect([...afterFirst].sort()).toEqual([...listed].sort())
  expect(eyeAfterFirst, 'a checked row makes IC-143 pressable').toBe(true)
  expect(stillChecked.length, 'unlisted rows were not changed').toBe(listed.length)
  expect(afterSecond, 'the second press unchecks every row, listed or not').toEqual([])
  expect(eyeAfterSecond).toBe(false)
})

// Spec: TV-1, TV-5, TV-8, TV-11, SV-12, SV-14
test('DFC-2076: only the checked tasks are drawn after IC-143, the bar shows, minimizing keeps it, closing ends it', async () => {
  const total = await rowCount()
  const word = (await columnWords('SQ-2')).find((one) => one !== '')?.split(', ')[0] ?? ''
  await typeWord(word)
  await pressSelector(`${P} thead input[data-search-shown-all]`)
  const checked = await everyCheckedUid()
  await pressSelector(`${P} [data-icon="IC-143"]`)
  const drawn = await drawnTaskUids()
  const bandText = (await page.locator(BAND).count()) > 0 ? await page.locator(BAND).innerText() : ''
  const strays = drawn.filter((uid) => !checked.includes(uid))
  await pressSelector(`${P} [data-icon="IC-129"]`)
  const bandWhileMinimized = await page.locator(BAND).count()
  const straysWhileMinimized = (await drawnTaskUids()).filter((uid) => !checked.includes(uid))
  await pressSelector(`${P} [data-icon="IC-129"]`)
  await pressSelector(`${P} [data-icon="IC-52"]`)
  const bandAfterClose = await page.locator(BAND).count()
  const drawnAfterClose = await drawnTaskUids()
  test.info().annotations.push({
    type: 'measured',
    description: `checked ${checked.length} of ${total}; drawn after IC-143 ${drawn.length} (strays ${strays.length}); bar "${bandText.replace(/\s+/g, ' ')}"; minimized: bar ${bandWhileMinimized}, strays ${straysWhileMinimized.length}; after IC-52: bar ${bandAfterClose}, drawn ${drawnAfterClose.length} (unchecked drawn ${drawnAfterClose.filter((uid) => !checked.includes(uid)).length})`,
  })
  expect(checked.length).toBeGreaterThan(0)
  expect(strays, 'TV-1: no unchecked task is drawn').toEqual([])
  const expectedBand = wordOf('searchWindow', 'scheduleFilterBar')
    .ja.replace('{tables}', wordOf('surfaces', 'Search Window').ja)
    .replace('{total}', String(total))
    .replace('{shown}', String(checked.length))
  expect(bandText, 'TV-11: the bar').toContain(expectedBand)
  expect(bandWhileMinimized, 'SV-12 / TV-8: minimizing keeps the filter').toBe(1)
  expect(straysWhileMinimized).toEqual([])
  expect(bandAfterClose, 'SV-14 / TV-8: closing ends the filter').toBe(0)
  expect(drawnAfterClose.some((uid) => !checked.includes(uid)), 'every task is drawn again').toBe(true)
})

// Spec: SJ-0, TV-5, SV-14
test('DFC-2077: a jump to an undrawn task checks its row and draws it (SJ-0); the values survive closing the panel', async () => {
  await openPanel()
  const kept = await everyCheckedUid()
  await pressSelector(`${P} [data-icon="IC-143"]`)
  await typeWord('')
  const unchecked = await page.evaluate((asked: string) => {
    const rows = Array.from(document.querySelectorAll(`${asked} tbody tr`))
    const found = rows.find((row) => {
      const box = row.querySelector<HTMLInputElement>('input[data-visibility-key]')
      const cell = row.querySelector('[data-search-task]')
      if (box === null || box.checked || cell === null) return false
      const r = cell.getBoundingClientRect()
      return r.height > 0 && r.bottom < window.innerHeight
    })
    return found?.querySelector('[data-search-task]')?.getAttribute('data-search-task') ?? ''
  }, P)
  expect(unchecked, 'premise: a listed row is unchecked').not.toBe('')
  const drawnBefore = (await drawnTaskUids()).includes(unchecked)
  await pressSelector(`${P} [data-search-task="${unchecked}"]`)
  const nowChecked = await everyCheckedUid()
  const drawnAfter = (await drawnTaskUids()).includes(unchecked)
  test.info().annotations.push({
    type: 'measured',
    description: `values kept after close/reopen: ${kept.length}; jumped to unchecked uid ${unchecked}: drawn before ${String(drawnBefore)}, checked after ${String(nowChecked.includes(unchecked))}, drawn after ${String(drawnAfter)}; checked ${kept.length} -> ${nowChecked.length}`,
  })
  expect(kept.length, 'SV-14: the Visibility values stay after closing').toBeGreaterThan(0)
  expect(drawnBefore, 'premise: the target is not drawn').toBe(false)
  expect(nowChecked, 'SJ-0: the target row is checked').toContain(unchecked)
  expect(nowChecked.length).toBe(kept.length + 1)
  expect(drawnAfter, 'SJ-0: the target is drawn').toBe(true)
    await pressSelector(`${P} [data-icon="IC-143"]`)
  await pressSelector(`${P} thead input[data-search-shown-all]`)
  expect(await everyCheckedUid()).toEqual([])
})

// Spec: SQ-5, SQ-1, SV-7, SV-13, T-331
test('DFC-1470: the search words reach the screen -- headings, state words, (Blanks), and IC-131 while maximized', async () => {
  await typeWord('')
  const heads = await page.evaluate((asked: string) => {
    return Array.from(document.querySelectorAll(`${asked} thead th`)).map((one) => ({
      column: one.getAttribute('data-column') ?? '',
      text: (one.textContent ?? '').trim() || (one.getAttribute('title') ?? ''),
    }))
  }, P)
  const states = new Set(await columnWords('SQ-5'))
  const known = new Set([...STATUS_RANK.keys()])
  await openFilter('SQ-2')
  const blank = (await filterMarks()).map((one) => one.label)
  await closeFilterByEsc()
  await pressSelector(`${P} [data-icon="IC-130"]`)
  const restore = await page.getAttribute(`${P} [data-icon="IC-131"]`, 'aria-label').catch(() => null)
  await pressSelector(`${P} [data-icon="IC-131"]`)
  test.info().annotations.push({
    type: 'measured',
    description: `headings ${heads.map((one) => `${one.column}=${one.text}`).join(' | ')}; states ${[...states].join(', ')}; SQ-2 filter last item "${blank[blank.length - 1] ?? ''}"; IC-131 label "${String(restore)}"`,
  })
  for (const head of heads) expect(head.text, `${head.column} heading`).toBe(wordOf('searchColumns', head.column).ja)
  expect([...states].filter((one) => !known.has(one)), 'every state word is a dictionary word').toEqual([])
  expect(states.size).toBeGreaterThan(1)
  expect(blank[blank.length - 1], 'SV-7: empty cells are one (Blanks) item').toBe(wordOf('searchWindow', 'blank').ja)
  expect(restore, 'SV-13: IC-131 names itself').toBe(wordOf('icons', 'IC-131').ja)
})

// Spec: FR-039, S-529
test('DFC-2164: the table headings are drawn at the S-529 weight, not bold', async () => {
  const weight = Number(/\d+/.exec(cellOf('T-206', 'S-529', '\u65e2\u5b9a'))?.[0] ?? 'NaN')
  const weights = await page.evaluate((asked: string) => {
    return Array.from(document.querySelectorAll(`${asked} thead th, ${asked} thead th span`)).map((one) => getComputedStyle(one).fontWeight)
  }, P)
  const body = await page.evaluate((asked: string) => getComputedStyle(document.querySelector(`${asked} tbody td`) as Element).fontWeight, P)
  test.info().annotations.push({ type: 'measured', description: `S-529 ${weight}; heading weights ${[...new Set(weights)].join(',')} over ${weights.length} elements; body cell ${body}` })
  expect(weight).toBe(400)
  expect([...new Set(weights)]).toEqual([String(weight)])
})

// Spec: SV-6
test('DFC-1361: after the table scrolls 600px the heading cells still answer elementFromPoint and are opaque', async () => {
  const scrolled = await page.evaluate((asked: string) => {
    let box = document.querySelector<HTMLElement>(`${asked} [data-table-box]`)
    while (box !== null && box.scrollHeight <= box.clientHeight) box = box.parentElement
    if (box === null) return 0
    box.scrollTop = 600
    return box.scrollTop
  }, P)
  await settle(page)
  const hits = await page.evaluate((asked: string) => {
    return ['SQ-1', 'SQ-2', 'SQ-3'].map((column) => {
      const th = document.querySelector(`${asked} thead th[data-column="${column}"]`) as HTMLElement
      const r = th.getBoundingClientRect()
      const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
      return { column, onHeading: hit !== null && th.contains(hit), ground: getComputedStyle(th).backgroundColor }
    })
  }, P)
  await page.evaluate((asked: string) => {
    let box = document.querySelector<HTMLElement>(`${asked} [data-table-box]`)
    while (box !== null && box.scrollHeight <= box.clientHeight) box = box.parentElement
    if (box !== null) box.scrollTop = 0
  }, P)
  await settle(page)
  test.info().annotations.push({ type: 'measured', description: `scrolled ${scrolled}px; ${hits.map((one) => `${one.column} hit=${String(one.onHeading)} bg=${one.ground}`).join('; ')}` })
  expect(scrolled).toBeGreaterThanOrEqual(600)
  for (const one of hits) {
    expect(one.onHeading, `${one.column}: the heading is on top`).toBe(true)
    expect(one.ground, `${one.column}: opaque ground`).not.toMatch(/rgba\(.*,\s*0\)|transparent/)
  }
})

// Spec: SV-7
test('DFC-1645: the filter opens as a dropdown under its heading cell, from IC-122 and from the heading word', async () => {
  const head = await headingOf('SQ-11')
  await pressSelector(`${P} thead th[data-column="SQ-11"] span`)
  const byWord = await boxOf(`${P} [data-search-filter-menu]`)
  await closeFilterByEsc()
  await openFilter('SQ-11')
  const byIcon = await boxOf(`${P} [data-search-filter-menu]`)
  const wordField = await boxOf(`${P} input[data-search-word]`)
  const panel = await boxOf(P)
  await closeFilterByEsc()
  test.info().annotations.push({
    type: 'measured',
    description: `SQ-11 heading x=${head.x.toFixed(1)} bottom=${head.bottom.toFixed(1)} w=${head.width.toFixed(1)}; by word: ${JSON.stringify(byWord)}; by IC-122: ${JSON.stringify(byIcon)}; panel width ${panel?.width.toFixed(1) ?? ''}`,
  })
  expect(byWord, 'the heading word opens the filter').not.toBeNull()
  expect(byIcon).not.toBeNull()
  for (const menu of [byWord, byIcon]) {
    if (menu === null || wordField === null || panel === null) continue
    expect(Math.abs(menu.x - head.x), 'left edge at the heading cell').toBeLessThanOrEqual(1)
    expect(Math.abs(menu.y - head.bottom), 'top edge at the heading row bottom').toBeLessThanOrEqual(1)
    expect(menu.width, 'not narrower than the cell').toBeGreaterThanOrEqual(head.width - 1)
    expect(menu.width, 'not a band across the panel').toBeLessThan(panel.width - 2)
  }
})

// Spec: SV-7, SV-8, SV-14, IN-4, IF-9
test('DFC-1362: IC-122 opens the filter, a value toggles rows, IC-124 sorts, the first Esc closes only the filter, the next leaves the field, the third closes the panel', async () => {
  const total = await rowCount()
  await openFilter('SQ-5')
  const marks = await filterMarks()
  const done = wordOf('progressStatuses', 'PS-2').ja
  const target = marks.find((one) => one.label === done)
  expect(target, 'premise: the finished value is listed').toBeDefined()
  const withValue = (await everyColumnWord('SQ-5')).filter((one) => one === done).length
  await pressSelector(`${P} [data-search-filter-menu] input[data-search-filter-value="${target?.value ?? ''}"]`)
  const narrowed = await rowCount()
  await pressSelector(`${P} [data-search-filter-menu] input[data-search-filter-value="${target?.value ?? ''}"]`)
  const back = await rowCount()
  await pressSelector(`${P} [data-search-filter-menu] [data-icon="IC-124"]`)
  const first = (await columnWords('SQ-5'))[0] ?? ''
  const present = [...new Set(await columnWords('SQ-5'))]
  const last = present.sort((a, b) => (STATUS_RANK.get(b) ?? -1) - (STATUS_RANK.get(a) ?? -1))[0] ?? ''
  await page.keyboard.press('Escape')
  await settle(page)
  const menusAfterEsc = await menuCount()
  const panelAfterEsc = await page.locator(P).count()
  const focusInside = await page.evaluate((asked: string) => document.querySelector(asked)?.contains(document.activeElement) ?? false, P)
  const fieldAfterEsc = await focusedTextField()
  await page.keyboard.press('Escape')
  await settle(page)
  const panelAfterSecond = await page.locator(`${P} [data-table-box]`).count()
  const fieldAfterSecond = await focusedTextField()
  const focusInsideAfterSecond = await page.evaluate((asked: string) => document.querySelector(asked)?.contains(document.activeElement) ?? false, P)
  await page.keyboard.press('Escape')
  await settle(page)
  const panelAfterThird = await page.locator(`${P} [data-table-box]`).count()
  test.info().annotations.push({
    type: 'measured',
    description: `${marks.length} values; ${total} rows, without "${done}" ${narrowed} (${withValue} had it), re-checked ${back}; IC-124 first row "${first}" (expected "${last}"); 1st Esc: menus ${menusAfterEsc}, panel ${panelAfterEsc}, focus in panel ${String(focusInside)}, focus in a text field ${String(fieldAfterEsc)}; 2nd Esc: panel ${panelAfterSecond}, focus in a text field ${String(fieldAfterSecond)}, focus in panel ${String(focusInsideAfterSecond)}; 3rd Esc: panel ${panelAfterThird}`,
  })
  expect(narrowed).toBe(total - withValue)
  expect(back).toBe(total)
  expect(first, 'SV-8: descending puts the last state first').toBe(last)
  expect(menusAfterEsc, 'the first Esc closes the filter').toBe(0)
  expect(panelAfterEsc, 'the first Esc keeps the panel').toBe(1)
  expect(focusInside, 'the focus stays in the panel').toBe(true)
  // Why: the closed filter hands the focus back to the word field (SV-2); while it is there IN-4 takes the next Esc
  // as the field's own edit, which leaves the field for the panel, so the panel closes on the third (CR-874).
  expect(fieldAfterEsc, 'premise of IN-4: after the filter closes the focus is in a text field').toBe(true)
  expect(panelAfterSecond, 'IN-4: the second Esc leaves the field and keeps the panel').toBe(1)
  expect(fieldAfterSecond, 'IN-4: the second Esc takes the focus out of the field').toBe(false)
  expect(focusInsideAfterSecond, 'IN-4: the focus left the field for the panel').toBe(true)
  expect(panelAfterThird, 'SV-14: the third Esc closes the panel').toBe(0)
  await openPanel()
  await clearViews()
})

// Spec: SV-7, S-183, S-146
test('DFC-2326: a filtered heading is painted S-183 with its word in S-146; a sorted-only heading is not', async () => {
  const green = rgbOf(bare(cellOf('T-236', 'S-183', '\u660e\u308b\u3044\u30c6\u30fc\u30de')))
  const ground = rgbOf(bare(cellOf('T-236', 'S-146', '\u660e\u308b\u3044\u30c6\u30fc\u30de')))
  const paint = (column: string): Promise<{ fill: string; word: string }> =>
    page.evaluate(
      (asked: { window: string; column: string }) => {
        const cell = document.querySelector(`${asked.window} thead th[data-column="${asked.column}"]`) as Element
        const word = cell.querySelector('span')
        return { fill: getComputedStyle(cell).backgroundColor, word: word === null ? '' : getComputedStyle(word).color }
      },
      { window: P, column },
    )
  await openFilter('SQ-5')
  const done = (await filterMarks()).find((one) => one.label === wordOf('progressStatuses', 'PS-2').ja)
  await pressSelector(`${P} [data-search-filter-menu] input[data-search-filter-value="${done?.value ?? ''}"]`)
  await closeFilterByEsc()
  await openFilter('SQ-11')
  await pressSelector(`${P} [data-search-filter-menu] [data-icon="IC-123"]`)
  await closeFilterByEsc()
  const filtered = await paint('SQ-5')
  const sorted = await paint('SQ-11')
  test.info().annotations.push({ type: 'measured', description: `S-183 ${green}, S-146 ${ground}; SQ-5 filtered fill ${filtered.fill} word ${filtered.word}; SQ-11 sorted fill ${sorted.fill}` })
  expect(filtered.fill).toBe(green)
  expect(filtered.word).toBe(ground)
  expect(sorted.fill).not.toBe(green)
  await clearViews()
})

// Spec: SV-7
test('DFC-2609: the value list of a column sorted descending runs descending; with another column sorted it runs ascending', async () => {
  const labelsOf = async (column: string): Promise<string[]> => {
    await openFilter(column)
    const labels = (await filterMarks()).map((one) => one.label)
    await closeFilterByEsc()
    return labels
  }
  const ascending = await labelsOf('SQ-5')
  await openFilter('SQ-5')
  await pressSelector(`${P} [data-search-filter-menu] [data-icon="IC-124"]`)
  await closeFilterByEsc()
  const descending = await labelsOf('SQ-5')
  await openFilter('SQ-11')
  await pressSelector(`${P} [data-search-filter-menu] [data-icon="IC-124"]`)
  await closeFilterByEsc()
  const otherSorted = await labelsOf('SQ-5')
  await clearViews()
  test.info().annotations.push({ type: 'measured', description: `SQ-5 list unsorted: ${ascending.join(' > ')}; SQ-5 desc: ${descending.join(' > ')}; SQ-11 desc: ${otherSorted.join(' > ')}` })
  const rank = (labels: string[]): number[] => labels.map((one) => STATUS_RANK.get(one) ?? -1)
  expect(rank(ascending)).toEqual([...rank(ascending)].sort((a, b) => a - b))
  expect(descending).toEqual([...ascending].reverse())
  expect(otherSorted).toEqual(ascending)
})

// Spec: SV-1, IC-153
test('DFC-2325: IC-153 stands just left of IC-143, is off with nothing to clear, and clears filters and sort but not the word or checks', async () => {
  const order = await page.evaluate((asked: string) => {
    const bar = document.querySelector(`${asked} [data-window-grab]`) as Element
    return Array.from(bar.querySelectorAll('[data-icon]')).map((one) => one.getAttribute('data-icon') ?? '')
  }, P)
  const offAtFirst = !(await isEnabled(`${P} [data-icon="IC-153"]`))
  const defaultOrder = await everyListedUid()
  const word = (await columnWords('SQ-2')).find((one) => one !== '')?.split(', ')[0] ?? ''
  await typeWord(word.slice(0, 3))
  const listedByWord = await everyListedUid()
  await pressSelector(`${P} tbody input[data-visibility-key="${listedByWord[0] ?? ''}"]`)
  await openFilter('SQ-5')
  const marks = await filterMarks()
  await pressSelector(`${P} [data-search-filter-menu] input[data-search-filter-value="${marks[marks.length - 1]?.value ?? ''}"]`)
  await closeFilterByEsc()
  await openFilter('SQ-14')
  const types = await filterMarks()
  await pressSelector(`${P} [data-search-filter-menu] input[data-search-filter-value="${types[types.length - 1]?.value ?? ''}"]`)
  await pressSelector(`${P} [data-search-filter-menu] [data-icon="IC-124"]`)
  await closeFilterByEsc()
  const onWithViews = await isEnabled(`${P} [data-icon="IC-153"]`)
  await pressSelector(`${P} [data-icon="IC-153"]`)
  const greens = await page.evaluate((asked: string) => {
    const green = Array.from(document.querySelectorAll(`${asked} thead th`)).map((one) => getComputedStyle(one).backgroundColor)
    return green
  }, P)
  const wordAfter = await page.inputValue(`${P} input[data-search-word]`)
  const after = await everyListedUid()
  const checkedAfter = await everyCheckedUid()
  const offAfter = !(await isEnabled(`${P} [data-icon="IC-153"]`))
  test.info().annotations.push({
    type: 'measured',
    description: `title bar icons ${order.join(',')}; IC-153 off at first ${String(offAtFirst)}; on with 2 filters + sort ${String(onWithViews)}; after press: word "${wordAfter}", rows ${after.length} (by word ${listedByWord.length}), order as default ${String(JSON.stringify(after) === JSON.stringify(defaultOrder.filter((uid) => listedByWord.includes(uid))))}, checked ${checkedAfter.length}, off again ${String(offAfter)}, heading fills ${[...new Set(greens)].join(',')}`,
  })
  expect(order.indexOf('IC-153') + 1, 'IC-153 is just left of IC-143').toBe(order.indexOf('IC-143'))
  expect(offAtFirst).toBe(true)
  expect(onWithViews).toBe(true)
  expect(wordAfter, 'the word stays').toBe(word.slice(0, 3))
  expect(after, 'the filters are off and the default order is back').toEqual(defaultOrder.filter((uid) => listedByWord.includes(uid)))
  expect(checkedAfter, 'the Visibility checks stay').toEqual([listedByWord[0]])
  expect(offAfter).toBe(true)
  expect(greens).not.toContain(rgbOf(bare(cellOf('T-236', 'S-183', '\u660e\u308b\u3044\u30c6\u30fc\u30de'))))
  await pressSelector(`${P} tbody input[data-visibility-key="${listedByWord[0] ?? ''}"]`)
  await typeWord('')
})

// Spec: SV-7, IF-9
test('DFC-1290: IC-122 on a date column opens its filter and the chosen date range narrows the table', async () => {
  const total = await rowCount()
  await openFilter('SQ-3')
  await page.locator(`${P} [data-search-filter-menu] input[type="date"][data-search-filter-bound="since"]`).fill('2027-01-01')
  await settle(page)
  await page.locator(`${P} [data-search-filter-menu] input[type="date"][data-search-filter-bound="until"]`).fill('2027-06-30')
  await settle(page)
  const dates = await columnWords('SQ-3')
  await clearViews()
  const outside = dates.filter((one) => one === '' || one < '2027/01/01' || one > '2027/06/30')
  test.info().annotations.push({ type: 'measured', description: `${total} rows; SQ-3 from 2027-01-01 to 2027-06-30 left ${dates.length}, outside the range ${outside.length}` })
  expect(dates.length).toBeGreaterThan(0)
  expect(dates.length).toBeLessThan(total)
  expect(outside).toEqual([])
})

// Spec: SV-7, FR-038
test('DFC-1291: each date input of a date filter has its word on its left, in ja and en, in both tables', async () => {
  const read = (): Promise<{ word: string; wordRight: number; inputLeft: number }[]> =>
    page.evaluate((asked: string) => {
      return Array.from(document.querySelectorAll(`${asked} [data-search-filter-menu] input[type="date"]`)).map((input) => {
        const word = input.previousElementSibling
        return { word: (word?.textContent ?? '').trim(), wordRight: word?.getBoundingClientRect().right ?? 1e9, inputLeft: input.getBoundingClientRect().left }
      })
    }, P)
  const seen: string[] = []
  const check = async (language: 'ja' | 'en', column: string): Promise<void> => {
    await openFilter(column)
    const fields = await read()
    await closeFilterByEsc()
    seen.push(`${language} ${column}: ${fields.map((one) => `${one.word}(${(one.inputLeft - one.wordRight).toFixed(1)}px)`).join(', ')}`)
    expect(fields.map((one) => one.word), `${language} ${column}`).toEqual([wordOf('searchWindow', 'dateFrom')[language], wordOf('searchWindow', 'dateTo')[language]])
    for (const one of fields) expect(one.wordRight, 'the word is on the left of its input').toBeLessThanOrEqual(one.inputLeft + 0.5)
  }
  try {
    await check('ja', 'SQ-3')
    await check('ja', 'SQ-13')
    await pressSelector(`${P} [data-icon="IC-119"]`)
    await check('ja', 'SQ-9')
    await setLanguage('en')
    await check('en', 'SQ-9')
    await pressSelector(`${P} [data-icon="IC-118"]`)
    await check('en', 'SQ-3')
  } finally {
    test.info().annotations.push({ type: 'measured', description: seen.join('; ') })
    await setLanguage('ja')
    if ((await page.getAttribute(`${P} [data-icon="IC-118"]`, 'data-pressed')) !== 'true') await pressSelector(`${P} [data-icon="IC-118"]`)
  }
})

// Spec: SQ-10, SV-7, IC-122
test('DFC-2324: the Visibility column is headed by the dictionary word in ja and en and carries no filter', async () => {
  const headingWord = (): Promise<string> =>
    page.evaluate((asked: string) => {
      const th = document.querySelector(`${asked} thead th[data-column="SQ-10"]`) as Element
      return (th.textContent ?? '').trim() || (th.getAttribute('title') ?? '') || (th.getAttribute('aria-label') ?? '')
    }, P)
  const ja = await headingWord()
  await setLanguage('en')
  const en = await headingWord()
  const funnels = await page.locator(`${P} thead th[data-column="SQ-10"] [data-icon="IC-122"]`).count()
  await setLanguage('ja')
  test.info().annotations.push({ type: 'measured', description: `SQ-10 heading ja "${ja}", en "${en}", IC-122 on it ${funnels}` })
  expect(ja).toBe(wordOf('searchColumns', 'SQ-10').ja)
  expect(en).toBe(wordOf('searchColumns', 'SQ-10').en)
  expect(funnels).toBe(0)
})

// Spec: SV-18
test('DFC-2322: the status column is measured per text size and language and never cuts its heading or values', async () => {
  const widths: string[] = []
  const steps = specTable('T-333').rows.length
  const seen = new Set<number>()
  try {
    for (let step = 0; step < steps; step++) {
      const width = (await headingOf('SQ-5')).width
      const clipped = await clippedStatus()
      widths.push(`step${step} ${width.toFixed(1)}px clipped ${clipped.length}`)
      expect(clipped, `ja step ${step}`).toEqual([])
      seen.add(Math.round(width))
      await pressSelector(`${P} [data-icon="IC-127"]`)
    }
    await setLanguage('en')
    const enWidth = (await headingOf('SQ-5')).width
    const enClipped = await clippedStatus()
    widths.push(`en ${enWidth.toFixed(1)}px clipped ${enClipped.length}`)
    expect(enClipped, 'en').toEqual([])
  } finally {
    test.info().annotations.push({ type: 'measured', description: widths.join('; ') })
    await setLanguage('ja')
  }
  expect(seen.size, 'the width follows the text size').toBe(steps)
})

// Spec: SQ-14, IMPS-1872, DT-9, SV-8
test('DFC-2607: a Task Type column stands just left of the task column in the search table and the diagnosis table, filtered by Task / Milestone', async () => {
  const searchColumns = (await headings()).map((one) => one.column)
  await openFilter('SQ-14')
  const values = (await filterMarks()).map((one) => one.label)
  await closeFilterByEsc()
  const words = new Set(await columnWords('SQ-14'))
  await pressSelector('[data-icon="IC-107"]')
  await expect(page.locator(`${REPORT} tbody tr`).first()).toBeVisible()
  const reportColumns = (await headings(REPORT)).map((one) => one.column)
  await pressSelector(`${REPORT} [data-icon="IC-129"]`)
  test.info().annotations.push({ type: 'measured', description: `search ${searchColumns.join(',')}; SQ-14 values ${values.join('/')}; cells ${[...words].join('/')}; report ${reportColumns.join(',')}` })
  expect(searchColumns.indexOf('SQ-14') + 1).toBe(searchColumns.indexOf('SQ-1'))
  expect(reportColumns.indexOf('DT-9') + 1).toBe(reportColumns.indexOf('DT-4'))
  expect(values).toEqual([wordOf('taskTypes', 'task').ja, wordOf('taskTypes', 'milestone').ja])
  expect([...words].sort()).toEqual([wordOf('taskTypes', 'task').ja, wordOf('taskTypes', 'milestone').ja].sort())
})

// Spec: SQ-15, SV-8
// Why: the tasks with no diagnosis result have empty cells, which SV-8 puts last.
test('DFC-1870: after a diagnosis the Diagnosis column offers Bottleneck and sorts ascending in the SV-8 order', async () => {
  await openFilter('SQ-15')
  const values = (await filterMarks()).map((one) => one.label)
  await pressSelector(`${P} [data-search-filter-menu] [data-icon="IC-123"]`)
  await closeFilterByEsc()
  const runs: string[] = []
  for (const one of await everyColumnWord('SQ-15')) if (runs[runs.length - 1] !== one) runs.push(one)
  await clearViews()
  test.info().annotations.push({ type: 'measured', description: `values ${values.join(' > ')}; ascending runs ${runs.join(' > ')}` })
  expect(values).toContain(wordOf('delayReportStatuses', 'DG-2').ja)
  expect(runs).toContain(wordOf('delayReportStatuses', 'DG-2').ja)
  const ranks = runs.map((one) => (one === '' ? DIAGNOSIS_RANK.size : DIAGNOSIS_RANK.get(one) ?? -1))
  expect(ranks).not.toContain(-1)
  expect(ranks).toEqual([...ranks].sort((a, b) => a - b))
  expect(runs.length, 'every value forms one run').toBe(new Set(runs).size)
})

// Spec: SQ-5, SQ-15, RW-1, IMPS-2401
test('DFC-2606: the Diagnosis column keeps the last diagnosis after the diagnosis ends, and the Progress Status column never shows one', async () => {
  const diagnosed = await everyColumnWord('SQ-15')
  const leading = diagnosed.find((one) => one !== '') ?? ''
  const progressDuring = new Set(await everyColumnWord('SQ-5'))
  await pressSelector('[data-icon="IC-40"]')
  const kept = await everyColumnWord('SQ-15')
  const progressAfter = new Set(await everyColumnWord('SQ-5'))
  await pressSelector('[data-icon="IC-40"]')
  const glyph = await page.evaluate(
    (asked: { window: string; word: string }) => {
      const heads = Array.from(document.querySelectorAll(`${asked.window} thead th`))
      const at = heads.findIndex((one) => one.getAttribute('data-column') === 'SQ-15')
      const lines = Array.from(document.querySelectorAll(`${asked.window} tbody tr`))
      const rows = [...new Set(lines.map((one) => one.getAttribute('data-row-at')))].map((rowAt) =>
        lines.filter((one) => one.getAttribute('data-row-at') === rowAt).flatMap((one) => Array.from(one.children)))
      const cell = rows.map((row) => row[at]).find((one) => (one?.textContent ?? '').trim() === asked.word)
      return cell?.querySelector('svg') !== null && cell !== undefined
    },
    { window: P, word: leading },
  )
  test.info().annotations.push({
    type: 'measured',
    description: `Diagnosis while shown: ${[...new Set(diagnosed)].join(', ')}; after IC-40 ended it (RW-1): ${[...new Set(kept)].join(', ')}; "${leading}" has a glyph ${String(glyph)}`,
  })
  expect(leading, 'premise: the last diagnosis gave a task a value').not.toBe('')
  expect(kept, 'IMPS-2401: ending the diagnosis keeps its result').toEqual(diagnosed)
  for (const words of [progressDuring, progressAfter]) expect([...words].filter((one) => !STATUS_RANK.has(one)), 'SQ-5 holds the five progress statuses alone').toEqual([])
  expect(glyph, 'the value leads with its glyph').toBe(true)
})

// Spec: SV-7
test('DFC-2323: a press on a task outside the open filter closes the filter and selects the task with the same press', async () => {
  await page.click('[data-icon="IC-20"]')
  await cancelRelayDialog(page)
  await expect.poll(() => page.evaluate(() => typeof (window as unknown as { grSchedulerAgentApi?: unknown }).grSchedulerAgentApi)).toBe('object')
  await settle(page)
  await openFilter('SQ-5')
  const point = await taskBodyPoint(page)
  expect(point, 'premise: a task bar is pressable above the panel').not.toBeNull()
  if (point === null) return
  await pressAt(point.x, point.y)
  const menus = await menuCount()
  const selected = await page.evaluate(() => {
    const api = (window as unknown as { grSchedulerAgentApi: { readSelection(): { selectedItems?: { type: string; taskUid?: number }[] } } }).grSchedulerAgentApi
    return (api.readSelection().selectedItems ?? []).filter((one) => one.type === 'task').map((one) => String(one.taskUid))
  })
  test.info().annotations.push({ type: 'measured', description: `pressed task ${point.uid} at (${point.x.toFixed(0)},${point.y.toFixed(0)}); menus after ${menus}; selected ${selected.join(',')}` })
  expect(menus).toBe(0)
  expect(selected).toEqual([point.uid])
})

test.describe('the column borders and the window frame', () => {
  test.beforeAll(async () => {
    await launch(page)
    await openPanel()
  })

  // Spec: FR-106, PK-10, PK-12, GR-28, GR-25
  test('DFC-2430: the pointer is col-resize across the SQ-5 border band and while held; ew-resize just inside the right edge', async () => {
    const band = pxOf('T-206', 'S-465', '\u65e2\u5b9a')
    const head = await headingOf('SQ-5')
    const y = head.y + head.height / 2
    const shapes: string[] = []
    for (const dx of [-band, -3, 0, 3, band]) {
      await page.mouse.move(head.right + dx, y)
      await nextPaint(page)
      shapes.push(`${dx}:${await shownCursorAt(page, { x: head.right + dx, y })}`)
    }
    await watchPointerCapture(page)
    await page.mouse.move(head.right, y)
    await page.mouse.down()
    await page.mouse.move(head.right + 40, y, { steps: 4 })
    await nextPaint(page)
    const held = await shownCursorAt(page, { x: head.right + 40, y })
    await page.mouse.up()
    await settle(page)
    const panel = await boxOf(P)
    if (panel === null) throw new Error('no panel')
    const edge = { x: panel.right - 2, y: panel.y + panel.height / 2 }
    await page.mouse.move(edge.x, edge.y)
    await nextPaint(page)
    const edgeShape = await shownCursorAt(page, edge)
    test.info().annotations.push({ type: 'measured', description: `S-465 ${band}px; SQ-5 border ${shapes.join(' ')}; held ${held}; right edge inside 2px ${edgeShape}` })
    for (const one of shapes) expect(one.split(':')[1], `border offset ${one}`).toBe('col-resize')
    expect(held).toBe('col-resize')
    expect(edgeShape).toBe('ew-resize')
  })

  // Spec: FR-106, PK-7, SV-7
  test('DFC-2433: outside the border band the heading cell shows the finger -- the gap, the word and IC-122', async () => {
    const band = pxOf('T-206', 'S-465', '\u65e2\u5b9a')
    const head = await headingOf('SQ-5')
    const y = head.y + head.height / 2
    const icon = await boxOf(`${P} thead th[data-column="SQ-5"] [data-icon="IC-122"]`)
    const word = await boxOf(`${P} thead th[data-column="SQ-5"] span`)
    if (icon === null || word === null) throw new Error('premise: the heading draws its word and IC-122')
    const points = [
      { name: 'gap', x: head.right - band - 1.5, y },
      { name: 'IC-122', x: icon.x + icon.width / 2, y },
      { name: 'word', x: word.x + Math.min(word.width / 2, 10), y },
      { name: 'top padding', x: (word.right + icon.x) / 2, y: head.y + 1 },
    ]
    const shapes: string[] = []
    for (const one of points) {
      await page.mouse.move(one.x, one.y)
      await nextPaint(page)
      shapes.push(`${one.name}:${await shownCursorAt(page, one)}`)
    }
    test.info().annotations.push({ type: 'measured', description: shapes.join(' ') })
    for (const one of shapes) expect(one.split(':')[1], one).toBe('pointer')
  })

  // Spec: SV-7, GR-28, S-465
  test('DFC-2431: IC-122 stands S-465 plus the padding inside the border, and every point of the band drags the width', async () => {
    const band = pxOf('T-206', 'S-465', '\u65e2\u5b9a')
    const results: string[] = []
    const head = await headingOf('SQ-5')
    const icon = await boxOf(`${P} thead th[data-column="SQ-5"] [data-icon="IC-122"]`)
    const fontPx = await page.evaluate((asked: string) => Number.parseFloat(getComputedStyle(document.querySelector(`${asked} thead th[data-column="SQ-5"]`) as Element).fontSize), P)
    if (icon === null) throw new Error('no IC-122')
    const gap = head.right - icon.right
    for (const dx of [-band, -3, 0, band - 1]) {
      const before = await headingOf('SQ-5')
      const y = before.y + before.height / 2
      await dragFromTo({ x: before.right + dx, y }, { x: before.right + dx + 30, y })
      const after = await headingOf('SQ-5')
      const menus = await menuCount()
      results.push(`${dx}: ${before.width.toFixed(1)}->${after.width.toFixed(1)} menus ${menus}`)
      expect(after.width - before.width, `drag at ${dx}`).toBeGreaterThan(20)
      expect(menus).toBe(0)
      await closeFilterByEsc()
    }
    test.info().annotations.push({ type: 'measured', description: `IC-122 right edge ${gap.toFixed(1)}px from the border (S-465 ${band} + 0.25em ${(fontPx * 0.25).toFixed(2)}); ${results.join('; ')}` })
    expect(gap).toBeGreaterThanOrEqual(band + fontPx * 0.25 - 0.5)
  })

  // Spec: SV-18
  test('DFC-2600: while the border is held the column width follows each pointer move before the release', async () => {
    // Why: the columns left of SQ-2 reach past the window's right edge, so the table is sent sideways until the border has room to move.
    const sendTableTo = (leftPx: number): Promise<void> =>
      page.evaluate((asked: { window: string; leftPx: number }) => {
        const box = document.querySelector(`${asked.window} [data-table-box]`)
        if (box !== null) box.scrollLeft = asked.leftPx
      }, { window: P, leftPx })
    await sendTableTo(Math.max(0, (await headingOf('SQ-2')).right - ((await boxOf(P))?.right ?? 0) + 80))
    await settle(page)
    const start = await headingOf('SQ-2')
    const y = start.y + start.height / 2
    await page.mouse.move(start.right - 1, y)
    await page.mouse.down()
    const lags: number[] = []
    let followed = 0
    for (let i = 1; i <= 10; i++) {
      const t0 = Date.now()
      await page.mouse.move(start.right - 1 + i * 5, y)
      await expect.poll(async () => Math.round((await headingOf('SQ-2')).width - start.width), { timeout: 5_000 }).toBe(i * 5)
      lags.push(Date.now() - t0)
      followed++
    }
    await page.mouse.up()
    await settle(page)
    const after = await headingOf('SQ-2')
    await sendTableTo(0)
    await settle(page)
    lags.sort((a, b) => a - b)
    test.info().annotations.push({
      type: 'measured',
      description: `1000 rows, SQ-2 border +5px x10 while held: followed ${followed}/10, width ${start.width.toFixed(1)}->${after.width.toFixed(1)}; move-to-width lag min ${lags[0]}ms median ${lags[5]}ms max ${lags[9]}ms (includes the poll step)`,
    })
    expect(Math.round(after.width - start.width)).toBe(50)
  })

  // Spec: SV-18
  test('DFC-2614: a border pulled far right stops at the left edge of the vertical scrollbar', async () => {
    const head = await headingOf('SQ-1')
    const y = head.y + head.height / 2
    await dragFromTo({ x: head.right - 1, y }, { x: head.right + 1500, y })
    const after = await headingOf('SQ-1')
    const area = await page.evaluate((asked: string) => {
      let box = document.querySelector<HTMLElement>(`${asked} [data-table-box]`)
      while (box !== null && box.scrollHeight <= box.clientHeight) box = box.parentElement
      if (box === null) return null
      const r = box.getBoundingClientRect()
      return { inner: r.left + box.clientLeft + box.clientWidth, outer: r.right, bar: box.offsetWidth - box.clientWidth }
    }, P)
    test.info().annotations.push({ type: 'measured', description: `SQ-1 right ${head.right.toFixed(1)} -> ${after.right.toFixed(1)}; table box client right ${area?.inner.toFixed(1)}, box right ${area?.outer.toFixed(1)}, scrollbar ${area?.bar}px` })
    expect(area).not.toBeNull()
    if (area === null) return
    expect(area.bar, 'premise: a vertical scrollbar is shown').toBeGreaterThan(0)
    expect(after.right).toBeLessThanOrEqual(area.inner + 1)
    expect(after.right).toBeGreaterThan(area.inner - 3)
  })

  // Spec: GR-24, GR-25, FR-106, PK-13, PK-14
  test('DFC-2432: just inside the top edge the pointer is ns-resize (nwse-resize at the top-left corner) and a pull changes the height', async () => {
    const panel = await boxOf(P)
    if (panel === null) throw new Error('no panel')
    const top = { x: panel.x + panel.width / 2, y: panel.y + 2 }
    await page.mouse.move(top.x, top.y)
    await nextPaint(page)
    const topShape = await shownCursorAt(page, top)
    const corner = { x: panel.x + 2, y: panel.y + 2 }
    await page.mouse.move(corner.x, corner.y)
    await nextPaint(page)
    const cornerShape = await shownCursorAt(page, corner)
    await dragFromTo({ x: top.x, y: panel.y + 3 }, { x: top.x, y: panel.y + 3 - 40 })
    const after = await boxOf(P)
    test.info().annotations.push({ type: 'measured', description: `top inside 2px ${topShape}; top-left corner inside ${cornerShape}; pulled up 40: y ${panel.y.toFixed(1)}->${after?.y.toFixed(1)}, height ${panel.height.toFixed(1)}->${after?.height.toFixed(1)}, bottom ${panel.bottom.toFixed(1)}->${after?.bottom.toFixed(1)}` })
    expect(topShape).toBe('ns-resize')
    expect(cornerShape).toBe('nwse-resize')
    expect(Math.round((after?.height ?? 0) - panel.height)).toBe(40)
    expect(Math.abs((after?.bottom ?? 0) - panel.bottom)).toBeLessThanOrEqual(1)
  })

  // Spec: S-426, GR-25, SV-11, S-423
  test('DFC-1286: the edge band is S-426 inside and outside; the right edge and the top-right corner resize', async () => {
    const edge = pxOf('T-206', 'S-426', '\u65e2\u5b9a')
    const results: string[] = []
    for (const dx of [-(edge - 1), edge - 1]) {
      const panel = await boxOf(P)
      if (panel === null) throw new Error('no panel')
      const y = panel.y + panel.height / 2
      await dragFromTo({ x: panel.right + dx, y }, { x: panel.right + dx + 50, y })
      const after = await boxOf(P)
      results.push(`right edge ${dx}: width ${panel.width.toFixed(1)}->${after?.width.toFixed(1)}`)
      expect(Math.round((after?.width ?? 0) - panel.width), `right edge at ${dx}`).toBe(50)
    }
    const panel = await boxOf(P)
    if (panel === null) throw new Error('no panel')
    await dragFromTo({ x: panel.right + 2, y: panel.y - 2 }, { x: panel.right - 40, y: panel.y + 30 })
    const after = await boxOf(P)
    results.push(`top-right corner: ${panel.width.toFixed(1)}x${panel.height.toFixed(1)} -> ${after?.width.toFixed(1)}x${after?.height.toFixed(1)}`)
    test.info().annotations.push({ type: 'measured', description: `S-426 ${edge}px; ${results.join('; ')}` })
    expect(edge).toBe(6)
    expect(Math.round((after?.width ?? 0) - panel.width)).toBe(-42)
    expect(Math.round((after?.height ?? 0) - panel.height)).toBe(-32)
  })
})
