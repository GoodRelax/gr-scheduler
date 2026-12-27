// File: press-c2-resource-list.test: Press (prebeta 2026-12): ledger rows at jissoku-machi pressed on the shipped build dist/index.html. Spec-only.

import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { VIEWPORT, launch, openByDrop, settle } from '../../use-case/uc-harness'
import { bare, specTable, unbroken } from '../../contract/spec-table'
import { cancelRelayConnectionDialog } from '../relay-connection-dialog'

test.describe.configure({ mode: 'serial', timeout: 180_000 })

const roleOf = (id: string): string => `[data-role="${bare(specTable('T-103').rows.find((one) => one.id === id)?.cells[0] ?? '')}"]`
const P = roleOf('U-64')
const RL = roleOf('U-49')
const REPORT = roleOf('U-66')
const BAND = roleOf('U-67')
const CANVAS_SVG = '[data-role="Schedule Canvas"] svg'

const cellOf = (table: string, id: string, heading: string): string =>
  unbroken(specTable(table).rows.find((one) => one.id === id)?.by[heading] ?? '')
const rgbOf = (hex: string): string => {
  const n = Number.parseInt(hex.replace('#', ''), 16)
  return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`
}
const RED = rgbOf(/#[0-9a-f]{6}/i.exec(cellOf('T-236', 'S-543', '\u660e\u308b\u3044\u30c6\u30fc\u30de'))?.[0] ?? '')

type Words = { readonly ja: string; readonly en: string }
const WORDS = JSON.parse(readFileSync(resolve('docs/spec/_source/display-words.json'), 'utf8')) as Record<
  string,
  readonly { readonly part?: string; readonly specTableRowId?: string; readonly name?: string; readonly text?: Words; readonly heading?: Words }[]
>
const wordOf = (group: string, key: string): Words => {
  const found = (WORDS[group] ?? []).find((one) => one.part === key || one.specTableRowId === key || one.name === key)
  const words = found?.text ?? found?.heading
  if (words === undefined) throw new Error(`the dictionary has no ${group}/${key}`)
  return words
}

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

const dragFromTo = async (from: { x: number; y: number }, to: { x: number; y: number }): Promise<void> => {
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 4 })
  await page.mouse.move(to.x, to.y, { steps: 4 })
  await page.mouse.up()
  await settle(page)
}

// Why: which window is in front is read where both are drawn -- the element the browser hits there.
const frontAt = (x: number, y: number): Promise<string> =>
  page.evaluate(
    (at: { x: number; y: number }) => document.elementFromPoint(at.x, at.y)?.closest('[data-role="Search Window"], [data-role="Resource List"], [data-role="Delay Diagnosis Report"]')?.getAttribute('data-role') ?? '',
    { x, y },
  )

const openResourceList = async (): Promise<void> => {
  await pressSelector('[data-role="Command Palette"] [data-icon="IC-62"]')
  await expect(page.locator(`${RL} tbody tr`).first()).toBeVisible()
}

const openPanel = async (): Promise<void> => {
  await page.keyboard.press('Control+f')
  await settle(page)
  await expect(page.locator(`${P} tbody tr`).first()).toBeVisible()
}

const columnWords = (window: string, column: string): Promise<string[]> =>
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

const isRed = (selector: string): Promise<boolean> =>
  page.evaluate(
    (asked: { selector: string; red: string }) => {
      const top = document.querySelector(asked.selector)
      if (top === null) return false
      return [top, ...Array.from(top.querySelectorAll('*'))].some((one) => getComputedStyle(one).backgroundColor === asked.red || getComputedStyle(one).fill === asked.red)
    },
    { selector, red: RED },
  )

const bandText = async (): Promise<string> => ((await page.locator(BAND).count()) > 0 ? (await page.locator(BAND).innerText()).replace(/\s+/g, ' ') : '')

const drawnTaskUids = (): Promise<string[]> =>
  page.evaluate((selector: string) => {
    const out = new Set<string>()
    for (const one of Array.from(document.querySelectorAll(`${selector} [data-figure$="-plan"]`))) {
      const uid = /^task-(\d+)-plan$/.exec(one.getAttribute('data-figure') ?? '')?.[1]
      if (uid !== undefined) out.add(uid)
    }
    return [...out]
  }, CANVAS_SVG)

const enableAgentApi = async (): Promise<void> => {
  if ((await page.evaluate(() => typeof (window as unknown as { grSchedulerAgentApi?: unknown }).grSchedulerAgentApi)) === 'object') return
  await page.click('[data-icon="IC-20"]')
  await cancelRelayConnectionDialog(page)
  await expect.poll(() => page.evaluate(() => typeof (window as unknown as { grSchedulerAgentApi?: unknown }).grSchedulerAgentApi)).toBe('object')
  await settle(page)
}

type Doc = { scheduleData: { tasks: { uid: number; name?: string }[]; resources?: { uid: number; name: string }[]; assignments?: { taskUid: number; resourceUid: number }[]; highestIssuedUid?: number } }
const readDocument = (): Promise<Doc> => page.evaluate(() => (window as unknown as { grSchedulerAgentApi: { readDocument(): Doc } }).grSchedulerAgentApi.readDocument())

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage({ viewport: VIEWPORT, locale: 'ja-JP' })
  await launch(page)
})
test.afterAll(async () => {
  await page.close()
})

// Spec: AS-8, RQ-2
test('DFC-3433: the startup document holds no two resources of the same name', async () => {
  await openResourceList()
  const names = (await columnWords(RL, 'RQ-2')).filter((one) => one !== wordOf('resourceList', 'unassigned').ja)
  const twice = names.filter((one, at) => names.indexOf(one) !== at)
  test.info().annotations.push({ type: 'measured', description: `${names.length} resources: ${names.join(', ')}; repeated ${twice.length}` })
  expect(names.length).toBeGreaterThan(1)
  expect(twice).toEqual([])
})

// Spec: RO-1, RO-2, RO-3, T-371, SV-10, SV-11, SV-12, SV-7
test('DFC-2320: the Resource List is a table window -- it moves, resizes and minimizes, heads the T-371 columns, and each column but RQ-1 has a filter', async () => {
  const columns = await page.evaluate((asked: string) => {
    return Array.from(document.querySelectorAll(`${asked} thead th`)).map((one) => ({
      column: one.getAttribute('data-column') ?? '',
      word: (one.textContent ?? '').trim() || (one.getAttribute('title') ?? ''),
      funnel: one.querySelector('[data-icon="IC-122"]') !== null,
    }))
  }, RL)
  const start = await boxOf(RL)
  const bar = await boxOf(`${RL} [data-window-grab]`)
  if (start === null || bar === null) throw new Error('no Resource List')
  await dragFromTo({ x: bar.x + bar.width / 2, y: bar.y + bar.height / 2 }, { x: bar.x + bar.width / 2 + 100, y: bar.y + bar.height / 2 - 120 })
  const moved = await boxOf(RL)
  if (moved === null) throw new Error('lost')
  await dragFromTo({ x: moved.right - 2, y: moved.y + moved.height / 2 }, { x: moved.right + 58, y: moved.y + moved.height / 2 })
  const resized = await boxOf(RL)
  await pressSelector(`${RL} [data-icon="IC-129"]`)
  const minimizedRows = await page.locator(`${RL} tbody tr`).count()
  const minimized = await boxOf(RL)
  await pressSelector(`${RL} [data-icon="IC-129"]`)
  const restoredRows = await page.locator(`${RL} tbody tr`).count()
  test.info().annotations.push({
    type: 'measured',
    description: `columns ${columns.map((one) => `${one.column}=${one.word}${one.funnel ? '(IC-122)' : ''}`).join(' | ')}; box ${JSON.stringify(start)}; moved by (${((moved.x - start.x)).toFixed(0)},${(moved.y - start.y).toFixed(0)}); width ${moved.width.toFixed(0)}->${resized?.width.toFixed(0)}; minimized rows ${minimizedRows} height ${minimized?.height.toFixed(0)}; restored rows ${restoredRows}`,
  })
  expect(columns.map((one) => one.column)).toEqual(specTable('T-371').rows.map((one) => one.id))
  for (const one of columns) expect(one.word, one.column).toBe(wordOf('resourceListColumns', one.column).ja)
  expect(columns.filter((one) => one.column !== 'RQ-1').every((one) => one.funnel), 'every column but RQ-1 has IC-122').toBe(true)
  expect(Math.round(moved.x - start.x)).toBe(100)
  expect(Math.round(moved.y - start.y)).toBe(-120)
  expect(Math.round((resized?.width ?? 0) - moved.width)).toBe(60)
  expect(minimizedRows, 'WB-2: a minimized window draws no body').toBe(0)
  expect(restoredRows).toBeGreaterThan(0)
})

// Spec: RO-10, RQ-4, SV-7, IC-63, IC-66
test('DFC-2320: filtering Assigned Task Count to 0, selecting all and deleting removes only the resource without tasks', async () => {
  await enableAgentApi()
  const original = await readDocument()
  const highest = Math.max(original.scheduleData.highestIssuedUid ?? 0, ...original.scheduleData.tasks.map((one) => one.uid), ...(original.scheduleData.resources ?? []).map((one) => one.uid))
  const spare = { uid: highest + 1, name: 'Press Spare Resource', type: 1, isCostResource: false }
  const edited = { ...original, scheduleData: { ...original.scheduleData, highestIssuedUid: highest + 1, resources: [...(original.scheduleData.resources ?? []), spare] } }
  await openByDrop(page, 'press-c2-spare.json', JSON.stringify(edited))
  await enableAgentApi()
  const before = (await readDocument()).scheduleData.resources ?? []
  expect(before.map((one) => one.name), 'premise: the spare resource is in the document').toContain(spare.name)
  if ((await page.locator(`${RL} tbody tr`).count()) === 0) await openResourceList()
  await pressSelector(`${RL} thead th[data-column="RQ-4"] [data-icon="IC-122"]`)
  await pressSelector(`${RL} [data-search-filter-menu] [data-icon="IC-126"]`)
  await pressSelector(`${RL} [data-search-filter-menu] input[data-search-filter-value="0"]`)
  await page.keyboard.press('Escape')
  await settle(page)
  const listed = await columnWords(RL, 'RQ-2')
  await pressSelector(`${RL} [data-icon="IC-63"]`)
  await pressSelector(`${RL} [data-icon="IC-66"]`)
  if ((await page.locator('[data-role="Confirmation Message"] [data-confirmation-answer="proceed"]').count()) > 0) {
    await page.click('[data-role="Confirmation Message"] [data-confirmation-answer="proceed"]')
    await settle(page)
  }
  const after = (await readDocument()).scheduleData.resources ?? []
  const removed = before.filter((one) => !after.some((kept) => kept.uid === one.uid)).map((one) => one.name)
  test.info().annotations.push({ type: 'measured', description: `RQ-4 = 0 listed ${listed.join(', ')}; resources ${before.length} -> ${after.length}; removed ${removed.join(', ')}` })
  expect(listed).toContain(spare.name)
  expect(removed).toEqual([spare.name])
})

// Spec: TV-1, TV-11, TV-12, TV-13, TV-8, RO-1
test('DFC-2327: each table filters by its own Visibility; the product is drawn, the bar names both tables, the eyes go red, closing and the bar turn them off', async () => {
  await launch(page)
  await openResourceList()
  const resources = await page.evaluate((asked: string) => {
    const lines = Array.from(document.querySelectorAll(`${asked} tbody tr`))
    const rows = [...new Set(lines.map((one) => one.getAttribute('data-row-at')))].map((rowAt) => lines.filter((one) => one.getAttribute('data-row-at') === rowAt))
    return rows.map((row) => ({
      key: row.map((one) => one.querySelector('input[data-visibility-key]')).find((one) => one !== null)?.getAttribute('data-visibility-key') ?? '',
      cells: row.flatMap((one) => Array.from(one.children)).map((one) => (one.textContent ?? '').trim()),
    }))
  }, RL)
  const heads = await page.evaluate((asked: string) => Array.from(document.querySelectorAll(`${asked} thead th`)).map((one) => one.getAttribute('data-column') ?? ''), RL)
  const nameAt = heads.indexOf('RQ-2')
  const countAt = heads.indexOf('RQ-4')
  const chosen = resources.filter((one) => Number(one.cells[countAt]) > 1 && one.cells[nameAt] !== wordOf('resourceList', 'unassigned').ja).sort((a, b) => Number(a.cells[countAt]) - Number(b.cells[countAt]))[0]
  if (chosen === undefined) throw new Error('premise: a resource carries tasks')
  const name = chosen.cells[nameAt] ?? ''
  const count = Number(chosen.cells[countAt])
  await pressSelector(`${RL} tbody input[data-visibility-key="${chosen.key}"]`)
  await pressSelector(`${RL} [data-icon="IC-143"]`)
  const total = (await readTaskCount()) ?? 0
  const bandResource = await bandText()
  const redAfterResource = { eye: await isRed(`${RL} [data-icon="IC-143"]`), palette: await isRed('[data-role="Command Palette"] [data-icon="IC-62"]'), search: await isRed('[data-icon="IC-117"]') }
  // Step: move the list aside so the search window opened next does not hide it.
  const bar = await boxOf(`${RL} [data-window-grab]`)
  if (bar === null) throw new Error('no title bar')
  await dragFromTo({ x: bar.x + bar.width / 2, y: bar.y + bar.height / 2 }, { x: bar.x + bar.width / 2 + 900, y: bar.y + bar.height / 2 - 300 })
  const aside = await boxOf(RL)
  expect(Math.round((aside?.x ?? 0) - bar.x), 'premise: the list moved aside').toBe(900)
  await openPanel()
  await page.locator(`${P} input[data-search-word]`).fill(name)
  await settle(page)
  const byWord = await page.evaluate((asked: string) => Array.from(document.querySelectorAll(`${asked} tbody input[data-visibility-key]`)).map((one) => one.getAttribute('data-visibility-key') ?? ''), P)
  const ofResource = await page.evaluate(
    (asked: { window: string; name: string }) => {
      const heads = Array.from(document.querySelectorAll(`${asked.window} thead th`)).map((one) => one.getAttribute('data-column') ?? '')
      const lines = Array.from(document.querySelectorAll(`${asked.window} tbody tr`))
      return [...new Set(lines.map((one) => one.getAttribute('data-row-at')))]
        .map((rowAt) => lines.filter((one) => one.getAttribute('data-row-at') === rowAt))
        .filter((row) => (row.flatMap((one) => Array.from(one.children))[heads.indexOf('SQ-2')]?.textContent ?? '').split(', ').includes(asked.name))
        .map((row) => row.map((one) => one.querySelector('input[data-visibility-key]')).find((one) => one !== null)?.getAttribute('data-visibility-key') ?? '')
    },
    { window: P, name },
  )
  const dropped = ofResource[0] ?? ''
  await pressSelector(`${P} thead input[data-search-shown-all]`)
  await pressSelector(`${P} tbody input[data-visibility-key="${dropped}"]`)
  await pressSelector(`${P} [data-icon="IC-143"]`)
  const bandBoth = await bandText()
  const drawnBoth = await drawnTaskUids()
  const strays = drawnBoth.filter((uid) => !byWord.includes(uid) || uid === dropped)
  await pressSelector(`${RL} [data-icon="IC-52"]`)
  const bandAfterClose = await bandText()
  const redAfterClose = { palette: await isRed('[data-role="Command Palette"] [data-icon="IC-62"]'), search: await isRed(`${P} [data-icon="IC-143"]`) }
  await pressSelector(`${BAND} button, ${BAND} [role="button"], ${BAND} a`)
  const bandAfterOff = await page.locator(BAND).count()
  const redAfterOff = await isRed(`${P} [data-icon="IC-143"]`)
  test.info().annotations.push({
    type: 'measured',
    description: `resource "${name}" (${count} tasks): bar "${bandResource}", red eye ${String(redAfterResource.eye)} palette ${String(redAfterResource.palette)} IC-117 ${String(redAfterResource.search)}; search word listed ${byWord.length} (${ofResource.length} of the resource), ${dropped} unchecked: bar "${bandBoth}", drawn ${drawnBoth.length}, strays ${strays.length}; after closing the list: bar "${bandAfterClose}", IC-62 red ${String(redAfterClose.palette)}, search eye red ${String(redAfterClose.search)}; after the bar entry: bar ${bandAfterOff}, search eye red ${String(redAfterOff)}`,
  })
  const bar1 = wordOf('searchWindow', 'scheduleFilterBar').ja
  const sep = wordOf('searchWindow', 'tableNameSeparator').ja
  const listName = wordOf('surfaces', 'Resource List').ja
  const searchName = wordOf('surfaces', 'Search Window').ja
  expect(bandResource).toContain(bar1.replace('{tables}', listName).replace('{total}', String(total)).replace('{shown}', String(count)))
  expect(redAfterResource).toEqual({ eye: true, palette: true, search: false })
  expect(bandBoth).toContain(bar1.replace('{tables}', searchName + sep + listName).replace('{total}', String(total)).replace('{shown}', String(count - 1)))
  expect(strays, 'only the product is drawn').toEqual([])
  expect(bandAfterClose).toContain(bar1.replace('{tables}', searchName).replace('{total}', String(total)).split('{shown}')[0] ?? '')
  expect(redAfterClose).toEqual({ palette: false, search: true })
  expect(bandAfterOff).toBe(0)
  expect(redAfterOff).toBe(false)
})

const readTaskCount = async (): Promise<number | null> => {
  await enableAgentApi()
  return (await readDocument()).scheduleData.tasks.length
}

// Spec: WB-11, RO-6, SV-2, SV-14, UZ-6
test('DFC-2416: a press anywhere brings a table window to the front; Ctrl+F raises the search window; Esc closes the next front one', async () => {
  // Why: DFC-2327 enabled the Agent API, so the reload restores it with RS-105 (S-99b), and Esc takes a notification first (IN-4).
  await page.evaluate(() => localStorage.clear())
  await launch(page)
  await openResourceList()
  await openPanel()
  const panel = await boxOf(P)
  if (panel === null) throw new Error('no panel')
  const overlap = { x: panel.x + panel.width / 2, y: panel.bottom - 30 }
  const first = await frontAt(overlap.x, overlap.y)
  const bar = await boxOf(`${P} [data-window-grab]`)
  if (bar === null) throw new Error('no bar')
  await dragFromTo({ x: bar.x + bar.width / 2, y: bar.y + bar.height / 2 }, { x: bar.x + bar.width / 2, y: bar.y + bar.height / 2 - 100 })
  expect(Math.round(((await boxOf(P))?.y ?? 0) - panel.y), 'premise: the search window moved up').toBe(-100)
  const listStrip = { x: panel.x + panel.width / 2, y: panel.bottom - 20 }
  await pressAt(listStrip.x, listStrip.y)
  const overlapNow = { x: panel.x + panel.width / 2, y: panel.y + 200 }
  const afterListPress = await frontAt(overlapNow.x, overlapNow.y)
  await page.keyboard.press('Control+f')
  await settle(page)
  const afterCtrlF = await frontAt(overlapNow.x, overlapNow.y)
  await page.keyboard.type('zq')
  await settle(page)
  const typed = await page.inputValue(`${P} input[data-search-word]`)
  await pressSelector('[data-icon="IC-107"]')
  await expect(page.locator(`${REPORT} tbody tr`).first()).toBeVisible()
  const reportFront = await frontAt(overlapNow.x, overlapNow.y)
  const movedBar = await boxOf(`${P} [data-window-grab]`)
  if (movedBar === null) throw new Error('no bar')
  await pressAt(movedBar.x + movedBar.width / 2, movedBar.y + movedBar.height / 2)
  const searchAgain = await frontAt(overlapNow.x, overlapNow.y)
  await pressSelector(`${P} [data-icon="IC-52"]`)
  await page.keyboard.press('Escape')
  await settle(page)
  const left = { report: await page.locator(`${REPORT} [data-table-box]`).count(), list: await page.locator(`${RL} [data-table-box]`).count() }
  test.info().annotations.push({
    type: 'measured',
    description: `list then search: front ${first}; pressed the list strip: ${afterListPress}; Ctrl+F: ${afterCtrlF}, typed "${typed}"; report opened: ${reportFront}; pressed the search title bar: ${searchAgain}; closed the search window, Esc: report body ${left.report}, list body ${left.list}`,
  })
  expect(first).toBe('Search Window')
  expect(afterListPress).toBe('Resource List')
  expect(afterCtrlF).toBe('Search Window')
  expect(typed).toBe('zq')
  expect(reportFront).toBe('Delay Diagnosis Report')
  expect(searchAgain).toBe('Search Window')
  expect(left, 'Esc closes the window that was next in front (the report)').toEqual({ report: 0, list: 1 })
})

// Spec: T-337, GR-25, WB-11
test('DFC-2420: on two windows stacked in the same box, a pull just inside the front left edge is the front window\'s, and it stays in front', async () => {
  await launch(page)
  await openResourceList()
  await openPanel()
  const panel = await boxOf(P)
  const list = await boxOf(RL)
  if (panel === null || list === null) throw new Error('no windows')
  expect(Math.round(panel.x), 'premise: the same box').toBe(Math.round(list.x))
  const y = panel.y + 8
  await dragFromTo({ x: panel.x + 2, y }, { x: panel.x + 42, y })
  const panelAfter = await boxOf(P)
  const listAfter = await boxOf(RL)
  const front = await frontAt(panel.x + panel.width / 2, panel.y + panel.height / 2)
  test.info().annotations.push({ type: 'measured', description: `pulled x ${panel.x + 2}->${panel.x + 42} at y ${y.toFixed(0)}: search ${JSON.stringify(panel)} -> ${JSON.stringify(panelAfter)}; list x ${list.x}->${listAfter?.x} w ${list.width}->${listAfter?.width}; front ${front}` })
  expect(Math.round((panelAfter?.x ?? 0) - panel.x), 'the front window changed').toBe(40)
  expect(listAfter, 'the back window did not').toEqual(list)
  expect(front).toBe('Search Window')
})

// Spec: RO-3, RW-3, SV-2
test('DFC-2415: in a 960px browser window the Resource List input row fits its window, and typing does not shift the table', async () => {
  await page.setViewportSize({ width: 960, height: 800 })
  await launch(page)
  await openResourceList()
  const window = await boxOf(RL)
  const row = await page.evaluate((asked: string) => {
    const field = document.querySelector(`${asked} input[data-search-word]`) as HTMLElement
    const line = field.parentElement as HTMLElement
    const r = line.getBoundingClientRect()
    return { right: r.right, fieldRight: field.getBoundingClientRect().right, scroll: line.scrollWidth - line.clientWidth }
  }, RL)
  const headBefore = await boxOf(`${RL} thead th`)
  await page.locator(`${RL} input[data-search-word]`).click()
  await page.keyboard.type('Developer')
  await settle(page)
  const headAfter = await boxOf(`${RL} thead th`)
  const box = await boxOf(`${RL} thead input[data-search-shown-all]`)
  const hit = box === null ? false : await page.evaluate((at: { x: number; y: number }) => document.elementFromPoint(at.x, at.y)?.matches('input[data-search-shown-all]') ?? false, { x: box.x + box.width / 2, y: box.y + box.height / 2 })
  const scrolledWindow = await page.evaluate((asked: string) => (document.querySelector(asked) as HTMLElement).scrollLeft, RL)
  await page.setViewportSize(VIEWPORT)
  test.info().annotations.push({ type: 'measured', description: `window ${window?.x.toFixed(0)}..${window?.right.toFixed(0)}; input row right ${row.right.toFixed(1)} field right ${row.fieldRight.toFixed(1)}; first heading x ${headBefore?.x.toFixed(1)} -> ${headAfter?.x.toFixed(1)}; window scrollLeft ${scrolledWindow}; heading box hit ${String(hit)}` })
  expect(row.fieldRight).toBeLessThanOrEqual((window?.right ?? 0) + 0.5)
  expect(row.right).toBeLessThanOrEqual((window?.right ?? 0) + 0.5)
  expect(headAfter?.x).toBe(headBefore?.x)
  expect(scrolledWindow).toBe(0)
  expect(hit).toBe(true)
})
