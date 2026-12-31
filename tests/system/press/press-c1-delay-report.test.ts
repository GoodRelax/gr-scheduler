// File: press-c1-delay-report.test: Press (prebeta 2026-12): ledger rows at jissoku-machi pressed on the shipped build dist/index.html. Spec-only.

import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { VIEWPORT, enableAgentApi, launch, nextPaint, readDocument, settle } from '../../use-case/uc-harness'
import { bare, specTable, unbroken } from '../../contract/spec-table'
import { scrollTableBox, tableBoxScroll, throughTableBox } from '../table-window-rows'

test.describe.configure({ mode: 'serial', timeout: 180_000 })

const roleOf = (id: string): string => `[data-role="${bare(specTable('T-103').rows.find((one) => one.id === id)?.cells[0] ?? '')}"]`
const REPORT = roleOf('U-66')
const PANEL = roleOf('U-64')
const TOOLTIP = '[data-role="Tooltip"]'
const CANVAS_SVG = '[data-role="Schedule Canvas"] svg'
const FOOTER = '[data-role="Delay Fix Footer"]'

type Words = { readonly ja: string; readonly en: string }
const WORDS = JSON.parse(readFileSync(resolve('docs/spec/_source/display-words.json'), 'utf8')) as Record<string, unknown>
const wordOf = (group: string, key: string): Words => {
  const list = WORDS[group] as readonly Record<string, any>[] | undefined
  const found = (list ?? []).find((one) => one['part'] === key || one['specTableRowId'] === key || one['line'] === key || one['weekday'] === key)
  const words = (found?.['text'] ?? found?.['label']) as Words | undefined
  if (words === undefined) throw new Error(`the dictionary has no ${group}/${key}`)
  return words
}
const listOf = (group: string): readonly Record<string, any>[] => (WORDS[group] as readonly Record<string, any>[] | undefined) ?? []
const escaped = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const patternOf = (pattern: string): RegExp => new RegExp('^' + pattern.split(/\{[a-z]+\}/i).map(escaped).join('(.+?)') + '$')
const headOf = (pattern: string): string => pattern.split('{')[0] ?? pattern

const STATUS_IDS = ['DG-1', 'DK-1', 'DK-2', 'DG-2', 'DG-3', 'DG-4', 'DX-9']
const statusOf = (word: string): string | undefined => STATUS_IDS.find((id) => wordOf('delayReportStatuses', id).ja === word || wordOf('delayReportStatuses', id).en === word)
const GROUND: Record<string, string> = { 'DG-1': 'S-389', 'DG-2': 'S-387', 'DG-3': 'S-385', 'DG-4': 'S-326' }

const cellOf = (table: string, id: string, heading: string): string => unbroken(specTable(table).rows.find((one) => one.id === id)?.by[heading] ?? '')
// Spec: T-236
const lightColorOf = (id: string): string => {
  const said = cellOf('T-236', id, '\u660e\u308b\u3044\u30c6\u30fc\u30de')
  const sameAs = /`(S-\d+)`/.exec(said)
  if (!/#[0-9a-f]{6}/i.test(said) && sameAs !== null) return lightColorOf(sameAs[1] ?? '')
  const hex = /#([0-9a-f]{6})/i.exec(said)?.[1] ?? ''
  if (hex === '') throw new Error('T-236 has no light color for ' + id)
  const at = (from: number): number => parseInt(hex.slice(from, from + 2), 16)
  return `rgb(${at(0)}, ${at(2)}, ${at(4)})`
}
const pxSetting = (table: string, id: string, heading: string): number => Number(/(\d+(?:\.\d+)?)/.exec(bare(cellOf(table, id, heading)))?.[1] ?? 'NaN')

let page: Page

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage({ viewport: VIEWPORT, locale: 'ja-JP', colorScheme: 'light' })
  await launch(page)
})
test.afterAll(async () => {
  await page.close()
})

const measured = (description: string): void => {
  test.info().annotations.push({ type: 'measured', description })
}

interface Box {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}
const boxOf = (selector: string): Promise<Box | null> =>
  page.evaluate((wanted: string) => {
    const element = document.querySelector(wanted)
    if (element === null || element.getClientRects().length === 0) return null
    const r = element.getBoundingClientRect()
    return { x: r.x, y: r.y, width: r.width, height: r.height }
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
const pressEntrance = async (id: string): Promise<void> => {
  await page.mouse.move(VIEWPORT.width / 2, 14)
  await nextPaint(page)
  await pressSelector(`[data-icon="${id}"]`)
}
const isPressed = async (id: string): Promise<boolean> => (await page.getAttribute(`[data-icon="${id}"]`, 'data-pressed')) === 'true'
const reportOpen = async (): Promise<boolean> => (await page.locator(REPORT).count()) > 0

// Spec: FR-130, RW-1, IC-107, IC-168
const diagnosed = async (): Promise<void> => {
  if (await reportOpen()) await pressSelector(`${REPORT} [data-icon="IC-168"]`)
  else await pressEntrance('IC-107')
  await expect(page.locator(REPORT)).toHaveCount(1)
  await settle(page)
}

const showTable = async (id: 'IC-154' | 'IC-155'): Promise<void> => {
  if (!(await reportOpen())) await diagnosed()
  await pressSelector(`${REPORT} [data-icon="${id}"]`)
}

const columnIndexes = (): Promise<Record<string, number>> =>
  page.evaluate((report: string) => {
    const out: Record<string, number> = {}
    Array.from(document.querySelectorAll(`${report} thead th`)).forEach((one, at) => (out[one.getAttribute('data-column') ?? ''] = at))
    return out
  }, REPORT)

const headingBoxes = (): Promise<{ readonly column: string; readonly text: string; readonly box: Box }[]> =>
  page.evaluate((report: string) =>
    Array.from(document.querySelectorAll(`${report} thead th`)).map((cell) => {
      const r = cell.getBoundingClientRect()
      return {
        column: cell.getAttribute('data-column') ?? '',
        text: (cell.textContent ?? '').trim() || (cell.getAttribute('title') ?? '') || (cell.getAttribute('aria-label') ?? ''),
        box: { x: r.x, y: r.y, width: r.width, height: r.height },
      }
    }), REPORT)

interface ShownRow {
  readonly uid: string
  readonly status: string
  readonly name: string
  readonly reason: string
  readonly planned: string
  readonly actual: string
}
const reportRows = async (): Promise<ShownRow[]> => {
  const read = await throughTableBox(page, REPORT, drawnReportRows)
  const byRow = new Map(read.map((one) => [one.rowAt, one]))
  return [...byRow.keys()].sort((a, b) => a - b).map((rowAt) => {
    const { rowAt: _rowAt, ...row } = byRow.get(rowAt)!
    return row
  })
}
const drawnReportRows = async (): Promise<(ShownRow & { readonly rowAt: number })[]> => {
  const at = await columnIndexes()
  return page.evaluate(
    ({ report, at }: { report: string; at: Record<string, number> }) =>
      ((lines: Element[]) => [...new Set(lines.map((one) => one.getAttribute('data-row-at')))].map((rowAt) => lines.filter((one) => one.getAttribute('data-row-at') === rowAt)).map((group) => ({ rowAt: Number(group[0]?.getAttribute('data-row-at') ?? -1), children: group.flatMap((one) => Array.from(one.children)), querySelector: (asked: string) => group.map((one) => one.querySelector(asked)).find((one) => one !== null) ?? null })))(Array.from(document.querySelectorAll(`${report} tbody tr`))).map((row) => {
        const cell = (id: string): string => ((row.children[at[id] ?? -1] as HTMLElement | undefined)?.textContent ?? '').trim()
        return {
          rowAt: row.rowAt,
          uid: row.querySelector('[data-search-task]')?.getAttribute('data-search-task') ?? '',
          status: cell('DT-1'),
          name: cell('DT-4'),
          reason: cell('DT-7'),
          planned: cell('DT-5'),
          actual: cell('DT-6'),
        }
      }),
    { report: REPORT, at },
  )
}

// Why: the name is a link on its text only; a long table first scrolls the row into view.
const jumpTo = async (uid: string): Promise<void> => {
  const scroll = await tableBoxScroll(page, REPORT)
  for (let top = 0; top < scroll.height; top += Math.max(1, scroll.view)) {
    await scrollTableBox(page, REPORT, top)
    if ((await page.locator(`${REPORT} tbody [data-search-task="${uid}"]`).count()) > 0) break
  }
  const at = await page.evaluate(({ report, uid }: { report: string; uid: string }) => {
    const cell = document.querySelector(`${report} tbody [data-search-task="${uid}"]`)
    const box = cell?.closest('[data-table-box]')
    if (cell !== null && cell !== undefined && box !== null && box !== undefined) {
      box.scrollTop += cell.getBoundingClientRect().top - box.getBoundingClientRect().top - box.clientHeight / 2
    }
    const r = cell?.getBoundingClientRect()
    return r === undefined ? null : { x: r.x + Math.min(r.width / 2, 24), y: r.y + r.height / 2 }
  }, { report: REPORT, uid })
  expect(at, `the row of ${uid} is listed`).not.toBeNull()
  await settle(page)
  if (at !== null) await pressAt(at.x, at.y)
}

let nextTarget = ''
let markedUid = ''

// Why: the right part of the marker, where no bar grab overlaps it (HT-3).
const pressMarker = async (uid: string): Promise<void> => {
  const look = await markerLook(uid)
  expect(look.box, `the marker of ${uid} is drawn`).not.toBeNull()
  if (look.box !== null) await pressAt(look.box.x + look.box.width * 0.85, look.box.y + look.box.height / 2)
}

const rowLook = (uid: string): Promise<{ readonly listed: boolean; readonly visible: boolean; readonly look: string }> =>
  page.evaluate(({ report, uid }: { report: string; uid: string }) => {
    const row = document.querySelector(`${report} tbody [data-search-task="${uid}"]`)?.closest('tr')
    if (row === null || row === undefined) return { listed: false, visible: false, look: '' }
    const styleOf = (one: Element): string => {
      const style = getComputedStyle(one)
      return [style.outline, style.boxShadow, style.backgroundColor, style.borderTopColor, style.borderBottomColor].join(';')
    }
    const r = row.getBoundingClientRect()
    const box = row.closest('[data-table-box]')?.getBoundingClientRect()
    return {
      listed: true,
      visible: box !== undefined && r.top >= box.top - 1 && r.bottom <= box.bottom + 1,
      look: Array.from(row.attributes).map((one) => `${one.name}=${one.value}`).join(' ') + ' | ' + styleOf(row) + ' | ' + Array.from(row.children).map(styleOf).join(' / '),
    }
  }, { report: REPORT, uid })

const scrollTableToEnd = async (): Promise<void> => {
  await page.evaluate((report: string) => {
    const box = document.querySelector(`${report} [data-table-box]`)
    if (box !== null) box.scrollTop = box.scrollHeight
  }, REPORT)
  await settle(page)
}

const markerLook = (uid: string): Promise<{ readonly fills: string[]; readonly strokes: string[]; readonly widths: string[]; readonly edges: Record<string, string>; readonly box: Box | null; readonly hit: boolean }> =>
  page.evaluate((uid: string) => {
    const fills = new Set<string>()
    const strokes = new Set<string>()
    const widths = new Set<string>()
    const edges: Record<string, string> = {}
    const marker = document.querySelector(`[data-figure="task-${uid}-marker"]`)
    for (const one of marker === null ? [] : [marker, ...marker.querySelectorAll('*')]) {
      const style = getComputedStyle(one)
      fills.add(style.fill)
      if (style.fill !== 'none' && style.stroke !== 'none' && one.tagName !== 'g') edges[style.fill] = `${style.strokeWidth}|${(one as SVGGraphicsElement).getBBox().width}`
      if (style.stroke !== 'none' && one.tagName !== 'g') {
        strokes.add(style.stroke)
        widths.add(style.strokeWidth)
      }
    }
    const r = marker?.getBoundingClientRect()
    const hit = r === undefined ? null : document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
    return {
      fills: [...fills],
      strokes: [...strokes],
      widths: [...widths],
      edges,
      box: r === undefined ? null : { x: r.x, y: r.y, width: r.width, height: r.height },
      hit: hit !== null && hit.closest('[data-role="Schedule Canvas"]') !== null,
    }
  }, uid)

// Why: the palette and the windows lie over the lanes; the tip needs a point of the bar itself.
const freePoint = (selector: string): Promise<number | null> =>
  page.evaluate((selector: string) => {
    const figure = document.querySelector(selector)
    const r = figure?.getBoundingClientRect()
    if (figure === null || figure === undefined || r === undefined) return null
    const y = r.y + r.height / 2
    for (let x = Math.max(r.x + 4, 4); x < Math.min(r.x + r.width - 4, innerWidth - 4); x += 6) {
      const hit = document.elementFromPoint(x, y)
      if (hit !== null && (figure.contains(hit) || hit === figure)) return x
    }
    return null
  }, selector)

const hoverFor = async (selector: string): Promise<string> => {
  const box = await boxOf(selector)
  if (box === null) throw new Error(`${selector} is not on the screen`)
  await page.mouse.move(VIEWPORT.width / 2, VIEWPORT.height - 30)
  await settle(page)
  const free = await page.evaluate(({ selector, box }: { selector: string; box: { x: number; y: number; width: number; height: number } }) => {
    const figure = document.querySelector(selector)
    const y = box.y + box.height / 2
    for (let x = Math.max(box.x + 4, 4); x < Math.min(box.x + box.width - 4, innerWidth - 4); x += 6) {
      const hit = document.elementFromPoint(x, y)
      if (hit !== null && figure !== null && (figure.contains(hit) || hit === figure)) return x
    }
    return null
  }, { selector, box })
  const x = free ?? box.x + box.width / 2
  await page.mouse.move(x - 3, box.y + box.height / 2)
  await page.mouse.move(x, box.y + box.height / 2)
  await expect
    .poll(() => page.locator(TOOLTIP).innerText().catch(() => ''), {
      timeout: 8_000,
      message: `a tip over ${selector}: under the pointer ${await page.evaluate(({ x, y }: { x: number; y: number }) => document.elementFromPoint(x, y)?.outerHTML.slice(0, 120) ?? 'none', { x, y: box.y + box.height / 2 })}`,
    })
    .not.toBe('')
  return page.locator(TOOLTIP).innerText()
}

const setLanguage = async (language: 'ja' | 'en'): Promise<void> => {
  const button = '[data-role="App Header"] [data-icon="IC-21"]'
  for (let i = 0; i < 3 && (await page.getAttribute(button, 'data-language')) !== language; i++) await pressSelector(button)
  expect(await page.getAttribute(button, 'data-language')).toBe(language)
}

const filterLabels = (): Promise<{ readonly label: string; readonly checked: boolean }[]> =>
  page.evaluate((report: string) =>
    Array.from(document.querySelectorAll<HTMLInputElement>(`${report} [data-search-filter-menu] input[type="checkbox"][data-search-filter-value]`)).map((mark) => ({
      label: (mark.closest('label')?.textContent ?? '').trim(),
      checked: mark.checked,
    })), REPORT)

const openFilter = async (column: string): Promise<void> => {
  // Why: a column widened by an earlier press (DFC-2602) pushes the last columns past the window's right edge.
  await page.locator(`${REPORT} thead th[data-column="${column}"] [data-icon="IC-122"]`).scrollIntoViewIfNeeded()
  await pressSelector(`${REPORT} thead th[data-column="${column}"] [data-icon="IC-122"]`)
  await expect(page.locator(`${REPORT} [data-search-filter-menu]`)).toHaveCount(1)
}
const closeFilter = async (): Promise<void> => {
  if ((await page.locator(`${REPORT} [data-search-filter-menu]`).count()) > 0) {
    await page.keyboard.press('Escape')
    await settle(page)
  }
}
const clearFilters = async (): Promise<void> => {
  await closeFilter()
  if ((await page.getAttribute(`${REPORT} [data-icon="IC-153"]`, 'data-enabled')) === 'true') await pressSelector(`${REPORT} [data-icon="IC-153"]`)
}

const apiDocument = async (): Promise<Record<string, any>> => {
  if ((await page.evaluate(() => typeof (window as any).grSchedulerAgentApi)) !== 'object') await enableAgentApi(page)
  return (await readDocument(page)) as unknown as Record<string, any>
}
const taskOf = async (uid: string): Promise<string> => {
  const doc = await apiDocument()
  const task = (doc['scheduleData']['tasks'] as Record<string, any>[]).find((one) => String(one['uid']) === uid) ?? {}
  return JSON.stringify([task['actualStart'], task['actualFinish'], task['actualStop'], task['plannedResume'], task['isSuspended']])
}

// Spec: T-029a, DC-3, CU-3, IC-45
test('DFC-1345: the Dual Cursor reads Left and Right by date order, then the interval as y m d and n days', async () => {
  const days = wordOf('dualCursorReadout', 'days').ja
  const left = headOf(wordOf('dualCursorReadout', 'left').ja)
  const right = headOf(wordOf('dualCursorReadout', 'right').ja)
  const span = headOf(wordOf('dualCursorReadout', 'span').ja)
  const weekdays = listOf('weekdays').map((one) => (one['text'] as Words).ja)
  const readout = (): Promise<string> =>
    page.evaluate(({ left, span }: { left: string; span: string }) => {
      const found = Array.from(document.querySelectorAll('body *')).filter((one) => {
        const text = (one as HTMLElement).innerText ?? ''
        return text.includes(left) && text.includes(span)
      })
      return (found[found.length - 1] as HTMLElement | undefined)?.innerText ?? ''
    }, { left, span })
  const canvas = await boxOf('[data-role="Schedule Canvas"]')
  if (canvas === null) throw new Error('no Schedule Canvas')
  await pressEntrance('IC-45')
  const middle = canvas.x + canvas.width / 2
  const y = canvas.y + canvas.height / 2
  const reads: string[] = []
  for (const x of [middle - 300, middle + 400]) {
    await page.mouse.move(x - 5, y)
    await page.mouse.move(x, y)
    await settle(page)
    reads.push(await readout())
  }
  await page.keyboard.press('Escape')
  await settle(page)
  measured(reads.map((one) => one.replace(/\n/g, ' | ')).join(' ;; '))
  const dateRe = new RegExp(`^(\\d{4})/(\\d{2})/(\\d{2}) \\((${weekdays.map(escaped).join('|')})\\)$`)
  for (const text of reads) {
    const lines = text.split('\n').map((one) => one.trim()).filter((one) => one !== '')
    expect(lines.length, 'three lines').toBe(3)
    expect(lines[0]?.startsWith(left)).toBe(true)
    expect(lines[1]?.startsWith(right)).toBe(true)
    expect(lines[2]?.startsWith(span)).toBe(true)
    const a = dateRe.exec((lines[0] ?? '').slice(left.length).trim())
    const b = dateRe.exec((lines[1] ?? '').slice(right.length).trim())
    expect(a, 'CU-3 date form on the left line').not.toBeNull()
    expect(b, 'CU-3 date form on the right line').not.toBeNull()
    const dayOf = (m: RegExpExecArray | null): number => Date.UTC(Number(m?.[1]), Number(m?.[2]) - 1, Number(m?.[3])) / 86_400_000
    const n = dayOf(b) - dayOf(a)
    expect(n, 'the earlier date is on the left').toBeGreaterThanOrEqual(0)
    const weekdayOf = (m: RegExpExecArray | null): string => weekdays[new Date(dayOf(m) * 86_400_000).getUTCDay()] ?? ''
    expect(a?.[4]).toBe(weekdayOf(a))
    const interval = patternOf(days).exec((lines[2] ?? '').slice(span.length).trim())
    expect(interval, 'the interval reads y m d (n days)').not.toBeNull()
    expect(Number(interval?.[4])).toBe(n)
  }
})

// Spec: FR-133, IMPS-610, IMPS-611, S-63, IC-40
test('DFC-1229: with the markers turned off, the diagnosis draws them anyway and does not write S-63', async () => {
  const before = await page.evaluate(() => document.querySelectorAll('[data-figure$="-marker"]').length)
  await pressEntrance('IC-40')
  const off = await page.evaluate(() => document.querySelectorAll('[data-figure$="-marker"]').length)
  await diagnosed()
  const during = await page.evaluate(() => document.querySelectorAll('[data-figure$="-marker"]').length)
  const pressedDuring = await isPressed('IC-40')
  const stored = (await apiDocument())['documentSettings']['scheduleCanvasElements']['isProgressStatusMarkVisible']
  await pressEntrance('IC-40')
  const reportAfterEnd = await reportOpen()
  if ((await page.evaluate(() => document.querySelectorAll('[data-figure$="-marker"]').length)) === 0) await pressEntrance('IC-40')
  measured(`markers: shown ${before}, after IC-40 off ${off}, during the diagnosis ${during}; IC-40 pressed during ${pressedDuring}; stored isProgressStatusMarkVisible ${stored}; report after IC-40 ${reportAfterEnd}`)
  expect(off, 'premise: IC-40 hid the markers').toBe(0)
  expect(during, 'the diagnosis draws the markers').toBeGreaterThan(0)
  expect(pressedDuring, 'IC-40 still reads off').toBe(false)
  expect(stored, 'S-63 is not written').toBe(false)
  expect(reportAfterEnd, 'IMPS-554: IC-40 ends the diagnosis').toBe(false)
})

// Spec: FR-013, IMPS-496, S-24, S-327, S-386, S-388, S-390, T-315
test('DFC-1480: the four marker states draw their edge and symbol in the one dark color S-327, at the width S-24', async () => {
  await diagnosed()
  const rows = await reportRows()
  const dark = lightColorOf('S-327')
  const width = pxSetting('T-201', 'S-24', '\u65e2\u5b9a\u5024')
  const diameter = pxSetting('T-201', 'S-22', '\u65e2\u5b9a\u5024')
  const seen: string[] = []
  const looks: { id: string; fills: string[]; strokes: string[]; widths: string[]; edges: Record<string, string> }[] = []
  for (const id of ['DG-1', 'DG-2', 'DG-3', 'DG-4']) {
    let row: ShownRow | undefined
    let look = await markerLook('')
    for (const one of rows.filter((candidate) => statusOf(candidate.status) === id).slice(0, 6)) {
      await jumpTo(one.uid)
      look = await markerLook(one.uid)
      if (look.box !== null) {
        row = one
        break
      }
    }
    if (row === undefined) continue
    looks.push({ id, ...look })
    seen.push(`${id} uid ${row.uid}: fills ${look.fills.join('/')} strokes ${look.strokes.join('/')} widths ${look.widths.join('/')} edge ${JSON.stringify(look.edges)}`)
  }
  measured(`S-327 ${dark}, S-24 ${width} on the S-22 ${diameter} marker (edge|drawn diameter below); ${seen.join('; ')}`)
  expect(looks.map((one) => one.id), 'premise: the start-up sample shows all four states').toEqual(['DG-1', 'DG-2', 'DG-3', 'DG-4'])
  for (const look of looks) {
    expect(look.fills, `${look.id} ground`).toContain(lightColorOf(GROUND[look.id] ?? ''))
    expect(look.strokes, `${look.id} edge and symbol`).toEqual([dark])
    const [edge = 'NaN', drawn = 'NaN'] = (look.edges[lightColorOf(GROUND[look.id] ?? '')] ?? '').split('|')
    expect(Math.abs(Number.parseFloat(edge) - (width * Number.parseFloat(drawn)) / diameter), `${look.id} edge ${edge} on a ${drawn} marker`).toBeLessThanOrEqual(0.05)
  }
})

// Spec: FR-134, IMPS-628, IMPS-630, RW-4, U-66
test('DFC-1481: the report is a window with the summary over the task table, and a name pressed jumps to its task', async () => {
  await diagnosed()
  await showTable('IC-154')
  const layout = await page.evaluate((report: string) => {
    const window = document.querySelector(report)
    const table = window?.querySelector('table')
    const summary = Array.from(window?.querySelectorAll('*') ?? []).find((one) => one.children.length > 0 && /\u57fa\u6e96\u65e5|Status Date/.test(one.textContent ?? '') && !one.contains(table ?? null) && !(one as Element).contains(window?.querySelector('[data-icon="IC-168"]') ?? null))
    return {
      table: table !== null && table !== undefined,
      summaryAbove: summary !== undefined && table !== null && table !== undefined && summary.getBoundingClientRect().bottom <= (table.closest('[data-table-box]') ?? table).getBoundingClientRect().top + 1,
      summaryText: (summary?.textContent ?? '').slice(0, 160),
      copy: window?.querySelector('[data-icon="IC-108"]') !== null,
      write: window?.querySelector('[data-icon="IC-140"]') !== null,
    }
  }, REPORT)
  const rows = await reportRows()
  const target = rows[rows.length - 1]?.uid ?? ''
  const before = await boxOf(`[data-figure="task-${target}-plan"]`)
  if (target !== '') await jumpTo(target)
  const after = await boxOf(`[data-figure="task-${target}-plan"], [data-figure="task-${target}-marker"]`)
  const ring = await boxOf('[data-role="Jump Landing Ring"]')
  const chosen = await page.evaluate(() => JSON.stringify(((window as any).grSchedulerAgentApi?.readSelection()?.selectedItems ?? []).map((one: Record<string, unknown>) => one['taskUid'])))
  measured(`table ${layout.table}; summary above the table ${layout.summaryAbove} ("${layout.summaryText}"); IC-108 ${layout.copy}, IC-140 ${layout.write}; jumped to the last row's uid ${target}: drawn before ${before !== null}, after ${after !== null}; ring ${ring !== null}; selection ${chosen}`)
  expect(layout.table).toBe(true)
  expect(layout.summaryAbove).toBe(true)
  expect(layout.copy && layout.write).toBe(true)
  expect(target, 'premise: a listed task').not.toBe('')
  expect(after, 'the jump brings the task onto the screen').not.toBeNull()
  expect(ring, 'SJ-10: the landing ring').not.toBeNull()
})

// Spec: T-347, DT-1, DT-7, RW-4, FR-038
test('DFC-1771: the headings, statuses and summary of the window are the dictionary words of the screen language', async () => {
  await showTable('IC-154')
  const read = async (lang: 'ja' | 'en'): Promise<{ wrong: string[]; summary: string }> => {
    const wrong: string[] = []
    for (const one of await headingBoxes()) {
      const want = listOf('delayReportColumns').find((word) => word['specTableRowId'] === one.column)?.['text'] as Words | undefined
      if (want === undefined || !one.text.startsWith(want[lang])) wrong.push(`${one.column}="${one.text}"`)
    }
    for (const row of await reportRows()) {
      const ok = STATUS_IDS.some((id) => wordOf('delayReportStatuses', id)[lang] === row.status)
      if (!ok) wrong.push(`status "${row.status}"`)
    }
    const summary = await page.evaluate((report: string) => (document.querySelector(report)?.textContent ?? '').replace(/\s+/g, ' '), REPORT)
    for (const part of ['statusDate', 'unreliable']) if (!summary.includes(headOf(wordOf('delayReportSummary', part)[lang]).trim())) wrong.push(`summary ${part}`)
    return { wrong: [...new Set(wrong)], summary: summary.slice(0, 120) }
  }
  const ja = await read('ja')
  await setLanguage('en')
  const en = await read('en')
  await setLanguage('ja')
  measured(`ja mismatches: ${ja.wrong.join(', ') || 'none'}; en mismatches: ${en.wrong.join(', ') || 'none'}`)
  expect(ja.wrong).toEqual([])
  expect(en.wrong).toEqual([])
})

// Spec: T-347, DT-7, DX-3, T-316, FR-038
test('DFC-1940: the reason column tells the aspects and walls in words, never by row ID', async () => {
  await showTable('IC-154')
  const rows = await reportRows()
  const ids = rows.filter((one) => /\b(VC|VS|VO|DW|DG|DX|DT|IP|MP)-\d+\b/.test(one.reason))
  const unreliable = rows.filter((one) => statusOf(one.status) === 'DG-1')
  const words = [
    ...listOf('delayReportAspects').map((one) => (one['text'] as Words).ja),
    ...listOf('delayReportWalls').map((one) => (one['text'] as Words).ja),
    wordOf('delayReportReasons', 'milestoneAchieved').ja,
    headOf(wordOf('delayReportReasons', 'parentProgressOutside').ja),
  ]
  const unworded = unreliable.filter((one) => !words.some((word) => one.reason.startsWith(word)))
  // Spec: IMPS-569, IMPS-581, VO-2
  // Why: CR-949 retired VO-2 (a started task always holds actualStop or actualFinish), so three omission rows remain.
  const omissionWords = ['VO-1', 'VO-3', 'VO-4'].map((id) => wordOf('delayReportAspects', id).ja)
  const omitted = rows.filter((one) => statusOf(one.status) === 'DK-2')
  const unwordedOmissions = omitted.filter((one) => !omissionWords.some((word) => one.reason.startsWith(word)))
  measured(`${rows.length} rows; reasons with a row ID: ${ids.length}; DG-1 rows ${unreliable.length}, not opening with a dictionary word: ${unworded.map((one) => one.reason).slice(0, 3).join(' | ') || 'none'}`)
  expect(unreliable.length, 'premise: DG-1 rows').toBeGreaterThan(0)
  expect(ids.map((one) => one.reason)).toEqual([])
  expect(unworded.map((one) => one.reason)).toEqual([])
  expect(new Set(omissionWords).size, 'each omission row has its own word').toBe(3)
  expect(listOf('delayReportAspects').some((one) => one['specTableRowId'] === 'VO-2'), 'VO-2: the retired row has no word').toBe(false)
  expect(omitted.length, 'premise: omission rows').toBeGreaterThan(0)
  expect(unwordedOmissions.map((one) => one.reason)).toEqual([])
})

// Spec: DT-1, RW-4, FR-133, T-315
test('DFC-1941: the status cells and the summary draw the marker pictures in their grounds; suspicion, omission and the settled keep a blank picture width', async () => {
  await showTable('IC-154')
  const at = await columnIndexes()
  const cells = await page.evaluate(
    ({ report, column }: { report: string; column: number }) =>
      ((lines: Element[]) => [...new Set(lines.map((one) => one.getAttribute('data-row-at')))].map((rowAt) => lines.filter((one) => one.getAttribute('data-row-at') === rowAt)).map((group) => ({ rowAt: Number(group[0]?.getAttribute('data-row-at') ?? -1), children: group.flatMap((one) => Array.from(one.children)), querySelector: (asked: string) => group.map((one) => one.querySelector(asked)).find((one) => one !== null) ?? null })))(Array.from(document.querySelectorAll(`${report} tbody tr`))).map((row) => {
        const cell = row.children[column] as HTMLElement
        const svg = cell.querySelector('svg')
        const text = Array.from(cell.childNodes).find((one) => one.nodeType === Node.TEXT_NODE)
        const range = document.createRange()
        if (text !== undefined) range.selectNodeContents(text)
        const fills = new Set<string>()
        for (const one of svg === null ? [] : svg.querySelectorAll('*')) fills.add(getComputedStyle(one).fill)
        return {
          word: (cell.textContent ?? '').trim(),
          glyph: svg !== null,
          fills: [...fills],
          textLeft: text === undefined ? -1 : Math.round(range.getBoundingClientRect().left - cell.getBoundingClientRect().left),
        }
      }),
    { report: REPORT, column: at['DT-1'] ?? -1 },
  )
  const byStatus = new Map<string, { glyph: boolean; fills: string[] }>()
  for (const cell of cells) byStatus.set(statusOf(cell.word) ?? cell.word, { glyph: cell.glyph, fills: cell.fills })
  const lefts = new Set(cells.map((one) => one.textLeft))
  const summary = await page.evaluate((report: string) => {
    let line = document.querySelector(`${report} [data-table-box]`)?.previousElementSibling ?? null
    while (line !== null && line.querySelector('svg') === null) line = line.previousElementSibling
    return Array.from(line?.children ?? []).map((item) => {
      const first = item.firstElementChild as HTMLElement | null
      return { text: (item.textContent ?? '').trim(), glyph: item.querySelector('svg') !== null, lead: first === null ? 0 : first.getBoundingClientRect().width, font: Number.parseFloat(getComputedStyle(item).fontSize) }
    })
  }, REPORT)
  measured(`statuses ${[...byStatus.entries()].map(([id, one]) => `${id}:${one.glyph ? 'glyph' : 'none'}`).join(',')}; word lefts ${[...lefts].join('/')}; summary ${summary.map((one) => `${one.text.slice(0, 14)}:${one.glyph ? 'glyph' : `lead ${Math.round(one.lead)}px`}`).join(', ')}`)
  for (const [id, one] of byStatus) {
    if (id === 'DK-1' || id === 'DK-2' || id === 'DX-9') expect(one.glyph, `${id} draws no picture`).toBe(false)
    else {
      expect(one.glyph, `${id} draws its picture`).toBe(true)
      expect(one.fills, `${id} picture ground`).toContain(lightColorOf(GROUND[id] ?? ''))
    }
  }
  expect(lefts.size, 'every status word starts at the same place').toBe(1)
  for (const id of ['DG-1', 'DG-2', 'DG-3', 'DG-4']) {
    const item = summary.find((one) => one.text.startsWith(wordOf('delayReportStatuses', id).ja))
    if (byStatus.has(id)) expect(item?.glyph, `summary ${id} carries the picture`).toBe(true)
  }
  for (const id of ['DK-1', 'DK-2', 'DX-9']) {
    const item = summary.find((one) => one.text.startsWith(wordOf('delayReportStatuses', id).ja))
    if (item !== undefined) expect(Math.abs(item.lead - item.font), `summary ${id} keeps one picture width`).toBeLessThanOrEqual(1)
  }
})

// Spec: DT-5, DT-6, TL-5
test('DFC-1882: the planned and actual date ranges join with " - "; an actual still running reads "yyyy/mm/dd -"', async () => {
  await showTable('IC-154')
  const rows = await reportRows()
  const day = '\\d{4}/\\d{2}/\\d{2}'
  const planned = rows.filter((one) => !new RegExp(`^${day}( - ${day})?$`).test(one.planned))
  const actual = rows.filter((one) => one.actual !== '' && !new RegExp(`^${day}( - (${day})?)?$`).test(one.actual.replace(/ -$/, ' - ')))
  const running = rows.filter((one) => / -$/.test(one.actual))
  const tilde = rows.filter((one) => /[\u301c\uff5e~]/.test(one.planned + one.actual))
  measured(`${rows.length} rows; planned off form ${planned.length}, actual off form ${actual.length}, running "${running[0]?.actual ?? ''}" x${running.length}, tilde ${tilde.length}; e.g. "${rows[0]?.planned}" / "${rows[0]?.actual}"`)
  expect(planned.map((one) => one.planned)).toEqual([])
  expect(actual.map((one) => one.actual)).toEqual([])
  expect(tilde.length).toBe(0)
  expect(running.length, 'premise: a running task is listed').toBeGreaterThan(0)
})

// Spec: DT-7, DX-10, FR-047, TL-12, EZ-6, IMPS-542
test('DFC-1772: a Delayed row of the report gives its delay days as "n days late"', async () => {
  await showTable('IC-154')
  const rows = await reportRows()
  const late = patternOf(wordOf('delayReportReasons', 'late').ja)
  const delayed = rows.filter((one) => statusOf(one.status) === 'DG-4')
  const off = delayed.filter((one) => !late.test(one.reason))
  measured(`${delayed.length} Delayed rows; e.g. "${delayed[0]?.reason ?? ''}"; not in the late words: ${off.length}`)
  expect(delayed.length, 'premise: Delayed rows').toBeGreaterThan(0)
  expect(off.map((one) => one.reason)).toEqual([])
})

// Spec: FR-047, IMPS-541, IMPS-542, TL-12, DX-10
test('DFC-1013: the tip of a delayed task tells its delay days in one line, the same as the report; no day count is drawn, and an undelayed task has no such line', async () => {
  await showTable('IC-154')
  const rows = await reportRows()
  const late = patternOf(wordOf('delayReportReasons', 'late').ja)
  let row: ShownRow | undefined
  for (const one of rows.filter((candidate) => statusOf(candidate.status) === 'DG-4' && late.test(candidate.reason))) {
    await jumpTo(one.uid)
    const plan = await boxOf(`${CANVAS_SVG} [data-figure="task-${one.uid}-plan"]`)
    if (plan !== null && plan.width > 8 && (await freePoint(`${CANVAS_SVG} [data-figure="task-${one.uid}-plan"]`)) !== null) {
      row = one
      break
    }
  }
  expect(row, 'premise: a Delayed task bar').toBeDefined()
  const n = late.exec(row?.reason ?? '')?.[1]
  const tip = await hoverFor(`${CANVAS_SVG} [data-figure="task-${row?.uid}-plan"]`)
  const tl12 = new RegExp(`^${escaped(wordOf('delayReportStatuses', 'DG-4').ja)}:\\s+(\\d+)\\s+${escaped(wordOf('propertyField', 'workingDaysUnit').ja)}$`)
  const lines = tip.split('\n').map((one) => one.replace(/\s+/g, ' ').trim()).filter((one) => tl12.test(one))
  const listed = new Set(rows.map((one) => one.uid))
  const quiet = await page.evaluate(({ svg, listed }: { svg: string; listed: string[] }) => {
    for (const one of document.querySelectorAll(`${svg} [data-figure$="-plan"]`)) {
      const uid = /^task-(\d+)-plan$/.exec(one.getAttribute('data-figure') ?? '')?.[1]
      const r = one.getBoundingClientRect()
      if (uid !== undefined && !listed.includes(uid) && r.width > 12 && r.x > 300 && r.y > 120 && r.bottom < innerHeight - 60) return `[data-figure="task-${uid}-plan"]`
    }
    return ''
  }, { svg: CANVAS_SVG, listed: [...listed] })
  const quietTip = quiet === '' ? '' : await hoverFor(`${CANVAS_SVG} ${quiet}`)
  const quietLines = quietTip.split('\n').map((one) => one.replace(/\s+/g, ' ').trim()).filter((one) => tl12.test(one))
  const drawn = await page.evaluate((svg: string) => document.querySelector(svg)?.textContent ?? '', CANVAS_SVG)
  const word = headOf(wordOf('delayReportReasons', 'late').ja.replace('{days}', '')).trim()
  const lateWordDrawn = new RegExp(`\\d+\\s*${escaped(wordOf('delayReportReasons', 'late').ja.replace('{days}', '').trim())}`).test(drawn)
  measured(`uid ${row?.uid}: report "${row?.reason}", tip lines ${JSON.stringify(lines)}; undelayed ${quiet}: TL-12 lines ${quietLines.length}; late words drawn in the SVG ${lateWordDrawn} (${word})`)
  expect(lines.length, 'one line').toBe(1)
  expect(tl12.exec(lines[0] ?? '')?.[1], 'the same days as the report').toBe(n)
  expect(quiet, 'premise: an undelayed task is drawn').not.toBe('')
  expect(quietLines.length).toBe(0)
  expect(lateWordDrawn, 'IMPS-542: the days are not drawn').toBe(false)
  await page.mouse.move(VIEWPORT.width / 2, VIEWPORT.height - 30)
})

// Spec: RW-9, GR-28, S-476, S-478, S-481, SV-18, S-425
test('DFC-1714: the report columns start at their T-206 widths, and the heading border resizes the column it closes', async () => {
  await showTable('IC-154')
  const widths = Object.fromEntries((await headingBoxes()).map((one) => [one.column, Math.round(one.box.width)]))
  const want = { 'DT-2': pxSetting('T-206', 'S-476', '\u65e2\u5b9a'), 'DT-4': pxSetting('T-206', 'S-478', '\u65e2\u5b9a'), 'DT-7': pxSetting('T-206', 'S-481', '\u65e2\u5b9a') }
  const drag = async (column: string, dx: number, cancel: boolean): Promise<{ held: number; after: number }> => {
    const cell = (await headingBoxes()).find((one) => one.column === column)
    if (cell === undefined) throw new Error(`no ${column}`)
    const from = { x: cell.box.x + cell.box.width - 1, y: cell.box.y + cell.box.height / 2 }
    await page.mouse.move(from.x - 20, from.y)
    await page.mouse.move(from.x, from.y)
    await settle(page)
    await page.mouse.down()
    await page.mouse.move(from.x + dx / 2, from.y, { steps: 4 })
    await page.mouse.move(from.x + dx, from.y, { steps: 4 })
    await nextPaint(page)
    const held = (await headingBoxes()).find((one) => one.column === column)?.box.width ?? 0
    if (cancel) await page.keyboard.press('Escape')
    await page.mouse.up()
    await settle(page)
    return { held, after: (await headingBoxes()).find((one) => one.column === column)?.box.width ?? 0 }
  }
  const start = widths['DT-2'] ?? 0
  // Step: one still press on the border first; after the earlier tip the first press there only took the focus
  await drag('DT-2', 0, false)
  const wider = await drag('DT-2', 40, false)
  const cancelled = await drag('DT-2', 60, true)
  const floor = await drag('DT-2', -600, false)
  measured(`widths DT-2 ${widths['DT-2']} DT-4 ${widths['DT-4']} DT-7 ${widths['DT-7']} (T-206 ${JSON.stringify(want)}); DT-2 +40: held ${Math.round(wider.held)} after ${Math.round(wider.after)}; +60 then Esc: held ${Math.round(cancelled.held)} after ${Math.round(cancelled.after)}; -600: ${Math.round(floor.after)}`)
  expect(widths['DT-2']).toBe(want['DT-2'])
  expect(widths['DT-4']).toBe(want['DT-4'])
  expect(widths['DT-7']).toBe(want['DT-7'])
  expect(Math.abs(wider.after - start - 40)).toBeLessThanOrEqual(1)
  expect(Math.abs(cancelled.held - wider.after - 60), 'the width follows while held').toBeLessThanOrEqual(1)
  expect(Math.abs(cancelled.after - wider.after), 'Esc puts the width back').toBeLessThanOrEqual(1)
  expect(floor.after, 'the width stops at its floor').toBeGreaterThan(0)
  expect(floor.after).toBeLessThan(wider.after)
})

// Spec: SV-7, RW-11, DT-1
test('DFC-2610: an unchecked status value stays in the list and can be checked again; the other lists do not shrink', async () => {
  await showTable('IC-154')
  await clearFilters()
  await openFilter('DT-3')
  const otherBefore = (await filterLabels()).length
  await closeFilter()
  await openFilter('DT-1')
  const before = await filterLabels()
  await page.locator(`${REPORT} [data-search-filter-menu] input[type="checkbox"][data-search-filter-value]`).nth(0).click()
  await settle(page)
  const unchecked = await filterLabels()
  await closeFilter()
  await openFilter('DT-3')
  const otherAfter = (await filterLabels()).length
  await closeFilter()
  await openFilter('DT-1')
  await page.locator(`${REPORT} [data-search-filter-menu] input[type="checkbox"][data-search-filter-value]`).nth(0).click()
  await settle(page)
  const again = await filterLabels()
  await clearFilters()
  measured(`DT-1 list ${before.map((one) => one.label).join(' / ')}; after unchecking the first value: ${unchecked.map((one) => `${one.label}${one.checked ? '' : '(off)'}`).join(' / ')}; DT-3 list ${otherBefore} -> ${otherAfter}; checked again ${again.map((one) => `${one.label}${one.checked ? '' : '(off)'}`).join(' / ')}`)
  const value = before[0]?.label ?? ''
  expect(value, 'premise: the list holds values').not.toBe('')
  expect(unchecked.find((one) => one.label === value)?.checked, 'the value stays listed, unchecked').toBe(false)
  expect(otherAfter, 'the other column list keeps its values').toBe(otherBefore)
  expect(again.find((one) => one.label === value)?.checked, 'it can be checked again').toBe(true)
})

// Spec: SV-7, DT-2
test('DFC-2613: the assignee filter lists an empty value as the blank word', async () => {
  await showTable('IC-154')
  await openFilter('DT-2')
  const labels = await filterLabels()
  await closeFilter()
  const blank = wordOf('searchWindow', 'blank').ja
  measured(`DT-2 list (${labels.length}): ${labels.map((one) => one.label).slice(0, 8).join(' / ')}`)
  expect(labels.map((one) => one.label)).toContain(blank)
  expect(labels.filter((one) => one.label === '').length, 'no empty label').toBe(0)
})

// Spec: RW-5, WB-11, UZ-6
test('DFC-1711: with the search window opened later it stands in front of the report; pressing the report brings the report in front', async () => {
  await page.mouse.move(VIEWPORT.width / 2, VIEWPORT.height / 2)
  await page.keyboard.press('Control+f')
  await settle(page)
  const front = async (): Promise<string> => {
    const a = await boxOf(REPORT)
    const b = await boxOf(PANEL)
    if (a === null || b === null) return 'missing'
    const x = (Math.max(a.x, b.x) + Math.min(a.x + a.width, b.x + b.width)) / 2
    const y = (Math.max(a.y, b.y) + Math.min(a.y + a.height, b.y + b.height)) / 2
    return page.evaluate(({ x, y, report, panel }: { x: number; y: number; report: string; panel: string }) => {
      const hit = document.elementFromPoint(x, y)
      return hit?.closest(panel) !== null && hit?.closest(panel) !== undefined ? 'search' : hit?.closest(report) !== null && hit?.closest(report) !== undefined ? 'report' : (hit?.tagName ?? 'none')
    }, { x, y, report: REPORT, panel: PANEL })
  }
  const afterSearch = await front()
  const grab = await boxOf(`${PANEL} [data-window-grab]`)
  if (grab !== null) {
    const from = { x: grab.x + 4, y: grab.y + grab.height / 2 }
    await page.mouse.move(from.x, from.y)
    await page.mouse.down()
    await page.mouse.move(from.x + 250, from.y - 150, { steps: 4 })
    await page.mouse.move(from.x + 500, from.y - 300, { steps: 4 })
    await page.mouse.up()
    await settle(page)
  }
  const afterMove = await front()
  const reportBox = await boxOf(REPORT)
  const panelBox = await boxOf(PANEL)
  const spot = await page.evaluate(({ report, panel }: { report: string; panel: string }) => {
    const r = document.querySelector(report)?.getBoundingClientRect()
    if (r === undefined) return null
    for (let y = r.top + 4; y < r.bottom - 4; y += 6) {
      for (let x = r.left + 4; x < r.right - 4; x += 12) {
        const hit = document.elementFromPoint(x, y)
        if (hit !== null && hit.closest(report) !== null && hit.closest(panel) === null && hit.closest('button, input, a, [data-icon], th, td, [data-search-task]') === null) return { x, y }
      }
    }
    return null
  }, { report: REPORT, panel: PANEL })
  if (spot !== null) await pressAt(spot.x, spot.y)
  const afterPress = await front()
  await page.keyboard.press('Escape')
  await settle(page)
  if ((await page.locator(PANEL).count()) > 0) {
    await page.keyboard.press('Escape')
    await settle(page)
  }
  if (!(await reportOpen())) await diagnosed()
  measured(`report ${JSON.stringify(reportBox)}, search ${JSON.stringify(panelBox)}; in front after Ctrl+F: ${afterSearch}, after moving the search window ${afterMove}; after pressing the report at ${JSON.stringify(spot)}: ${afterPress}`)
  expect(afterSearch).toBe('search')
  expect(afterMove, 'premise: the windows still overlap with the search in front').toBe('search')
  expect(spot, 'premise: a bare spot of the report').not.toBeNull()
  expect(afterPress).toBe('report')
})

// Spec: IC-155, IC-157, IC-158, FM-1, FM-3, RW-12, T-374
test('DFC-2601: the fix proposals use the words of Fix -- the switch, the heading, the method column, the count and both buttons', async () => {
  await showTable('IC-155')
  const label = (id: string): Promise<string> => page.locator(`${REPORT} [data-icon="${id}"]`).innerText().then((one) => one.trim())
  const heads = Object.fromEntries((await headingBoxes()).map((one) => [one.column, one.text]))
  const strip = (await page.locator(FOOTER).innerText()).replace(/\s+/g, ' ')
  const ja = { switch: await label('IC-155'), overwrite: await label('IC-157'), backup: await label('IC-158') }
  await setLanguage('en')
  const enBackup = await label('IC-158')
  await setLanguage('ja')
  const count = wordOf('delayFixes', 'fixCount').ja
  measured(`IC-155 "${ja.switch}", FM-1 "${heads['FM-1']}", FM-3 "${heads['FM-3']}", strip "${strip.slice(0, 120)}", IC-157 "${ja.overwrite}", IC-158 "${ja.backup}" / en "${enBackup}"`)
  expect(ja.switch.startsWith(wordOf('icons', 'IC-155').ja)).toBe(true)
  expect(heads['FM-1']).toBe(wordOf('delayFixColumns', 'FM-1').ja)
  expect(heads['FM-3']?.startsWith(wordOf('delayFixColumns', 'FM-3').ja)).toBe(true)
  expect(new RegExp(escaped(count.split('{n}')[0] ?? '') + '\\d+' + escaped(count.split('{n}')[1] ?? '')).test(strip)).toBe(true)
  expect(ja.overwrite).toBe(wordOf('icons', 'IC-157').ja)
  expect(ja.backup).toBe(wordOf('icons', 'IC-158').ja)
  expect(enBackup).toBe(wordOf('icons', 'IC-158').en)
})

// Spec: FM-6, RW-11
test('DFC-3356: the proposals and log heading of the edited field reads Property, not Column', async () => {
  await showTable('IC-155')
  const heads = Object.fromEntries((await headingBoxes()).map((one) => [one.column, one.text]))
  measured(`FM-6 heading "${heads['FM-6']}"`)
  expect(heads['FM-6']?.startsWith(wordOf('delayFixColumns', 'FM-6').ja)).toBe(true)
})

// Spec: FM-1, IMPS-688, IMPS-689, IMPS-690, GR-28
test('DFC-2602: the Fix column shows its whole name and its border resizes it', async () => {
  await showTable('IC-155')
  const look = await page.evaluate((report: string) => {
    const head = document.querySelector(`${report} thead th[data-column="FM-1"]`) as HTMLElement | null
    if (head === null) return null
    const range = document.createRange()
    const text = Array.from(head.querySelectorAll('*')).concat([head]).flatMap((one) => Array.from(one.childNodes)).find((one) => one.nodeType === Node.TEXT_NODE && (one.textContent ?? '').trim() !== '')
    if (text !== undefined) range.selectNodeContents(text)
    const word = range.getBoundingClientRect()
    const cell = head.getBoundingClientRect()
    return { word: (text?.textContent ?? '').trim(), wordLeft: word.left, wordRight: word.right, cellLeft: cell.left, cellRight: cell.right, clipped: head.scrollWidth > head.clientWidth + 0.5 }
  }, REPORT)
  const cell = (await headingBoxes()).find((one) => one.column === 'FM-1')
  let after = 0
  if (cell !== undefined) {
    const from = { x: cell.box.x + cell.box.width - 1, y: cell.box.y + cell.box.height / 2 }
    await page.mouse.move(from.x, from.y)
    await page.mouse.down()
    await page.mouse.move(from.x + 15, from.y, { steps: 3 })
    await page.mouse.move(from.x + 30, from.y, { steps: 3 })
    await page.mouse.up()
    await settle(page)
    after = (await headingBoxes()).find((one) => one.column === 'FM-1')?.box.width ?? 0
  }
  measured(`FM-1 "${look?.word}" word ${Math.round(look?.wordLeft ?? 0)}..${Math.round(look?.wordRight ?? 0)} in cell ${Math.round(look?.cellLeft ?? 0)}..${Math.round(look?.cellRight ?? 0)}, clipped ${look?.clipped}; width ${Math.round(cell?.box.width ?? 0)} -> ${Math.round(after)} after +30`)
  expect(look?.word).toBe(wordOf('delayFixColumns', 'FM-1').ja)
  expect(look?.clipped).toBe(false)
  expect((look?.wordRight ?? 0) <= (look?.cellRight ?? 0) + 0.5).toBe(true)
  expect(Math.abs(after - (cell?.box.width ?? 0) - 30)).toBeLessThanOrEqual(1)
})

// Spec: RW-12, IC-166, IC-157, IC-158
test('DFC-2604: the strip under the proposals packs left: the count, Check All Recommended, Overwrite and Fix, Back Up and Fix', async () => {
  await showTable('IC-155')
  const items = await page.evaluate(({ footer }: { footer: string }) => {
    const strip = document.querySelector(footer)
    const stripBox = strip?.getBoundingClientRect()
    const box = (selector: string): { left: number; right: number } | null => {
      const r = strip?.querySelector(selector)?.getBoundingClientRect()
      return r === undefined ? null : { left: r.left, right: r.right }
    }
    const walker = document.createTreeWalker(strip ?? document.body, NodeFilter.SHOW_TEXT)
    let textNode: Node | null = walker.nextNode()
    while (textNode !== null && (!/\d/.test(textNode.textContent ?? '') || textNode.parentElement?.closest('[data-icon]') !== null)) textNode = walker.nextNode()
    const range = document.createRange()
    if (textNode !== null) range.selectNodeContents(textNode)
    const t = textNode === null ? undefined : range.getBoundingClientRect()
    return { strip: stripBox === undefined ? null : { left: stripBox.left, right: stripBox.right }, count: t === undefined ? null : { left: t.left, right: t.right }, check: box('[data-icon="IC-166"]'), overwrite: box('[data-icon="IC-157"]'), backup: box('[data-icon="IC-158"]') }
  }, { footer: FOOTER })
  const order = [items.count, items.check, items.overwrite, items.backup]
  const gaps = order.slice(1).map((one, at) => Math.round((one?.left ?? 0) - (order[at]?.right ?? 0)))
  measured(`strip ${JSON.stringify(items.strip)}; count ${JSON.stringify(items.count)}, IC-166 ${JSON.stringify(items.check)}, IC-157 ${JSON.stringify(items.overwrite)}, IC-158 ${JSON.stringify(items.backup)}; gaps ${gaps.join(',')}`)
  expect(order.every((one) => one !== null)).toBe(true)
  for (const gap of gaps) {
    expect(gap, 'left to right in this order').toBeGreaterThanOrEqual(0)
    expect(gap, 'packed, not spread').toBeLessThanOrEqual(32)
  }
  expect((items.count?.left ?? 0) - (items.strip?.left ?? 0), 'starting at the left').toBeLessThanOrEqual(32)
})

// Spec: SV-8, SV-7, FM-7
test('DFC-2801: sorting Before descending keeps the blank value last, in the list and in the rows', async () => {
  await showTable('IC-155')
  const blank = wordOf('searchWindow', 'blank').ja
  await openFilter('FM-7')
  await pressSelector(`${REPORT} [data-search-filter-menu] [data-icon="IC-124"]`)
  const labels = (await filterLabels()).map((one) => one.label)
  await closeFilter()
  const at = await columnIndexes()
  const cells = await page.evaluate(({ report, column }: { report: string; column: number }) => ((lines: Element[]) => [...new Set(lines.map((one) => one.getAttribute('data-row-at')))].map((rowAt) => lines.filter((one) => one.getAttribute('data-row-at') === rowAt)).map((group) => ({ rowAt: Number(group[0]?.getAttribute('data-row-at') ?? -1), children: group.flatMap((one) => Array.from(one.children)), querySelector: (asked: string) => group.map((one) => one.querySelector(asked)).find((one) => one !== null) ?? null })))(Array.from(document.querySelectorAll(`${report} tbody tr`))).map((row) => ((row.children[column] as HTMLElement | undefined)?.textContent ?? '').trim()), { report: REPORT, column: at['FM-7'] ?? -1 })
  const firstBlank = cells.indexOf(blank)
  const afterBlank = firstBlank < 0 ? [] : cells.slice(firstBlank).filter((one) => one !== blank)
  await clearFilters()
  measured(`FM-7 descending list: ${labels.join(' / ')}; rows ${cells.length}, first blank at ${firstBlank}, non-blank after it ${afterBlank.length}`)
  expect(labels, 'premise: a blank value').toContain(blank)
  expect(labels[labels.length - 1]).toBe(blank)
  expect(afterBlank).toEqual([])
})

// Spec: RW-19, RW-14, PE-8, IMPS-561
test('DFC-2611: with the report open, pressing a ? marker shows that row with the current-row mark and does not cycle the state', async () => {
  await showTable('IC-154')
  await diagnosed()
  const rows = await reportRows()
  const unreliable = rows.filter((one) => statusOf(one.status) === 'DG-1')
  let target = ''
  for (const one of unreliable) {
    await jumpTo(one.uid)
    const look = await markerLook(one.uid)
    if (look.box !== null && look.hit && look.fills.includes(lightColorOf('S-389'))) {
      target = one.uid
      break
    }
  }
  expect(target, 'premise: a ? marker is drawn').not.toBe('')
  const before = await taskOf(target)
  const plain = (await rowLook(target)).look
  const other = rows.find((one) => one.uid !== target)?.uid ?? ''
  const otherBefore = (await rowLook(other)).look
  await scrollTableToEnd()
  await pressMarker(target)
  const current = await rowLook(target)
  const otherAfter = (await rowLook(other)).look
  const after = await taskOf(target)
  const stillMarked = (await markerLook(target)).fills.includes(lightColorOf('S-389'))
  markedUid = target
  measured(`pressed the ? of uid ${target} with the table scrolled to its end: row listed ${current.listed}, in view ${current.visible}; row look "${plain.slice(0, 160)}" -> "${current.look.slice(0, 160)}"; another row unchanged ${otherAfter === otherBefore}; actual values ${before} -> ${after}; ? kept ${stillMarked}`)
  expect(current.listed && current.visible, 'the row is shown in the table').toBe(true)
  expect(current.look, 'the row carries the current-row mark').not.toBe(plain)
  expect(otherAfter, 'another row is not marked').toBe(otherBefore)
  expect(after, 'the state does not cycle').toBe(before)
  expect(stillMarked, 'IMPS-561: the ? stays').toBe(true)
})

// Spec: RW-19, IMPS-560, FR-130, IMPS-556, IC-168
test('DFC-3301: a second press on the marked row cycles the state, the task then shows its ordinary mark, and the diagnosis is not rebuilt by itself', async () => {
  const rows = await reportRows()
  const target = markedUid
  expect(target, 'premise: a row carries the current-row mark').not.toBe('')
  const before = await taskOf(target)
  await pressMarker(target)
  await expect.poll(() => taskOf(target), { timeout: 5_000 }).not.toBe(before)
  const after = await taskOf(target)
  const ordinary = await markerLook(target)
  const rowsAfter = await reportRows()
  await pressSelector(`${REPORT} [data-icon="IC-168"]`)
  const rediagnosed = await markerLook(target)
  const dg = ['S-389', 'S-387', 'S-385'].map(lightColorOf)
  measured(`uid ${target}: actual ${before} -> ${after}; marker after cycling ${ordinary.fills.join(',')}; report rows ${rows.length} -> ${rowsAfter.length}; after IC-168 ${rediagnosed.fills.join(',')}`)
  expect(after, 'the second press cycles the state').not.toBe(before)
  expect(ordinary.fills.some((one) => dg.includes(one)), 'IMPS-560: the ordinary mark, no DG ground').toBe(false)
  expect(rowsAfter.map((one) => one.uid + one.status), 'IMPS-556: the report keeps the diagnosed rows').toEqual(rows.map((one) => one.uid + one.status))
})

// Spec: FR-130, IMPS-551, IMPS-553, RW-1, IC-107
test('DFC-2682: with the report open, Delay Diagnosis closes the window alone; the marks stay and the entrance reads off', async () => {
  await showTable('IC-154')
  for (const one of (await reportRows()).filter((row) => statusOf(row.status) === 'DG-1').slice(1, 12)) {
    await jumpTo(one.uid)
    const look = await markerLook(one.uid)
    if (look.box !== null && look.hit && look.fills.includes(lightColorOf('S-389'))) {
      nextTarget = one.uid
      break
    }
  }
  await page.mouse.move(VIEWPORT.width / 2, 14)
  const marksBefore = await page.evaluate(() => document.querySelectorAll('[data-figure$="-marker"]').length)
  const dgBefore = await page.evaluate((grounds: string[]) => Array.from(document.querySelectorAll('[data-figure$="-marker"], [data-figure$="-marker"] *')).filter((one) => grounds.includes(getComputedStyle(one).fill)).length, ['S-389', 'S-387', 'S-385'].map(lightColorOf))
  await pressEntrance('IC-107')
  const open = await reportOpen()
  const pressed = await isPressed('IC-107')
  const dgAfter = await page.evaluate((grounds: string[]) => Array.from(document.querySelectorAll('[data-figure$="-marker"], [data-figure$="-marker"] *')).filter((one) => grounds.includes(getComputedStyle(one).fill)).length, ['S-389', 'S-387', 'S-385'].map(lightColorOf))
  measured(`markers ${marksBefore}; DG-ground parts ${dgBefore} -> ${dgAfter}; window open after IC-107 ${open}; IC-107 pressed ${pressed}`)
  expect(open).toBe(false)
  expect(pressed).toBe(false)
  expect(dgBefore, 'premise: DG marks are drawn').toBeGreaterThan(0)
  expect(dgAfter, 'the marks stay').toBe(dgBefore)
})

// Spec: RW-19, RW-1, PE-8
test('DFC-3300: with the report closed, pressing a ? marker cycles the state as usual and opens no window', async () => {
  const target = nextTarget
  expect(target, 'premise: a ? marker is drawn').not.toBe('')
  expect((await markerLook(target)).fills, 'premise: it is drawn with ?').toContain(lightColorOf('S-389'))
  const before = await taskOf(target)
  await pressMarker(target)
  await expect.poll(() => taskOf(target), { timeout: 5_000 }).not.toBe(before)
  const after = await taskOf(target)
  const open = await reportOpen()
  measured(`report closed; pressed the ? of uid ${target}: actual ${before} -> ${after}; window opened ${open}`)
  expect(after, 'the state cycles').not.toBe(before)
  expect(open, 'no window opens').toBe(false)
})

// Spec: FR-130, IMPS-552, RW-1, IC-52, IC-107
test('DFC-2615: after closing the report with its close button, Delay Diagnosis runs the diagnosis again and opens the window', async () => {
  await pressEntrance('IC-107')
  await expect(page.locator(REPORT)).toHaveCount(1)
  await pressSelector(`${REPORT} [data-icon="IC-52"]`)
  const closed = !(await reportOpen())
  const marks = await page.evaluate((ground: string) => Array.from(document.querySelectorAll('[data-figure$="-marker"], [data-figure$="-marker"] *')).filter((one) => getComputedStyle(one).fill === ground).length, lightColorOf('S-389'))
  await pressEntrance('IC-107')
  const reopened = await reportOpen()
  const pressed = await isPressed('IC-107')
  const rows = reopened ? (await reportRows()).length : 0
  measured(`closed by IC-52 ${closed} with ? parts ${marks}; after IC-107: window ${reopened}, IC-107 pressed ${pressed}, rows ${rows}`)
  expect(closed).toBe(true)
  expect(marks, 'the marks stay while only the window is closed').toBeGreaterThan(0)
  expect(reopened).toBe(true)
  expect(pressed).toBe(true)
  expect(rows).toBeGreaterThan(0)
})
