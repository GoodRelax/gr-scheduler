// File: press-a4-settings.test: Press (prebeta 2026-12): ledger rows at jissoku-machi pressed on the shipped build dist/index.html. Spec-only.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { bare, specTable } from '../../contract/spec-table'
import { taskBodyPoint } from '../live-app'
import { VIEWPORT, answerConfirmation, enableAgentApi, launch, press, readDocument, settle } from '../../use-case/uc-harness'

test.describe.configure({ mode: 'serial' })

type Words = { ja: string; en: string }
const DICTIONARY = JSON.parse(readFileSync(join(process.cwd(), 'docs', 'spec', '_source', 'display-words.json'), 'utf8')) as Record<string, any>
const settingLabel = (id: string): Words => (DICTIONARY['settings'] as Array<{ specTableRowId: string; label: Words }>).find((one) => one.specTableRowId === id)!.label
const part = (section: string, name: string): Words => (DICTIONARY[section] as Array<{ part: string; text: Words }>).find((one) => one.part === name)!.text
const reasonWords = (id: string): Words => (DICTIONARY['reasons'] as Array<{ specTableRowId: string; text: Words }>).find((one) => one.specTableRowId === id)!.text
const zonePlace = (id: string): Words => (DICTIONARY['timeZones'] as Array<{ specTableRowId: string; label: Words }>).find((one) => one.specTableRowId === id)!.label
// Why: a vertical bar in a dictionary word is a break mark (FR-006), not a character on screen.
const unmarked = (word: string): string => word.replace(/\|/g, '')

type Zone = { id: string; key: string; offset: string; kind: string; abbreviation: string }
const ZONES: Zone[] = specTable('T-376').rows.map((row) => ({
  id: row.id,
  key: bare(row.cells[0] ?? ''),
  // Why: the table writes the minus sign as U+2212; the name on screen spells offsets in ASCII.
  offset: (row.cells[1] ?? '').replace('\u2212', '-'),
  kind: row.cells[2] ?? '',
  abbreviation: row.cells[3] ?? '',
}))
const STANDARD_KIND = ZONES.find((one) => one.key === 'UTC+00:00')!.kind
const zoneHeadOf = (zone: Zone): string => (zone.abbreviation === '\u2014' ? 'UTC ' + zone.offset : 'UTC ' + zone.offset + ' ' + zone.abbreviation)

const THEME_HUES = specTable('T-305').rows.map((row) => bare(row.cells[0] ?? '').replace(/'/g, ''))
const SWATCHES_PER_ROW = Number(/\d+/.exec(specTable('T-206').rows.find((one) => one.id === 'S-368')?.by['\u65e2\u5b9a'] ?? '')?.[0] ?? '')

const PANEL = '[data-role="Properties Panel"]'
const row = (id: string): string => PANEL + ' div[data-field-row="' + id + '"]'

let page: Page

type Api = {
  readStamp(): unknown
  applyCommands(request: unknown): { isAccepted: boolean; refusal?: { reason: string } }
}

const blur = (): Promise<void> => page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())

const apply = async (commands: unknown[]): Promise<{ isAccepted: boolean; refusal?: { reason: string } }> => {
  await blur()
  return page.evaluate((commands) => {
    const api = (window as unknown as { grSchedulerAgentApi: Api }).grSchedulerAgentApi
    return api.applyCommands({ expectedStamp: api.readStamp(), commands })
  }, commands)
}

const stamp = (): Promise<string> => page.evaluate(() => JSON.stringify((window as unknown as { grSchedulerAgentApi: Api }).grSchedulerAgentApi.readStamp()))

const showing = (): Promise<string | null> =>
  page.evaluate((panel) => {
    const one = document.querySelector(panel)
    return one === null || getComputedStyle(one).display === 'none' ? 'hidden' : one.getAttribute('data-showing')
  }, PANEL)

const openSettings = async (): Promise<void> => {
  if ((await showing()) !== 'documentSettings') await press(page, 'IC-17')
  await page.waitForSelector(PANEL + '[data-showing="documentSettings"]')
}

const undo = async (): Promise<void> => {
  await blur()
  await page.keyboard.press('Control+z')
  await settle(page)
}

const nameOf = (id: string): Promise<string> => page.locator(row(id)).first().evaluate((one) => (one.firstElementChild?.textContent ?? '').trim())

// Why: a line starts where a character's top moves down; returns the text of each drawn line of a row name.
const nameLines = (id: string): Promise<string[]> =>
  page.locator(row(id)).first().evaluate((one) => {
    const name = one.firstElementChild as HTMLElement
    const lines: string[] = []
    let lastTop = Number.NaN
    const range = document.createRange()
    for (const node of Array.from(name.childNodes)) {
      if (node.nodeType !== Node.TEXT_NODE) continue
      const text = node as Text
      for (let at = 0; at < text.data.length; at += 1) {
        range.setStart(text, at)
        range.setEnd(text, at + 1)
        const rects = Array.from(range.getClientRects()).filter((r) => r.width > 0)
        const top = rects.length === 0 ? lastTop : rects[rects.length - 1]!.top
        if (lines.length === 0 || top > lastTop + 2) lines.push('')
        lines[lines.length - 1] = (lines[lines.length - 1] ?? '') + (text.data[at] ?? '')
        lastTop = top
      }
    }
    return lines.map((line) => line.trim())
  })

const sideScroll = (): Promise<{ scrollWidth: number; clientWidth: number; scrollers: number }> =>
  page.evaluate((panel) => {
    const root = document.querySelector(panel) as HTMLElement
    const scrollers = [root, ...Array.from(root.querySelectorAll('*'))].filter(
      (one) => one.scrollWidth > one.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(one).overflowX),
    ).length
    return { scrollWidth: root.scrollWidth, clientWidth: root.clientWidth, scrollers }
  }, PANEL)

const fitDays = async (): Promise<{ type: string | null; first: string | null; last: string | null }> => {
  const range = (await readDocument(page)).documentSettings['fitDayRange'] as Record<string, string> | undefined
  return { type: range?.['type'] ?? null, first: range?.['firstDay']?.slice(0, 10) ?? null, last: range?.['lastDay']?.slice(0, 10) ?? null }
}

const dateInputs = (id: string): Promise<Array<{ value: string; disabled: boolean }>> =>
  page.locator(row(id) + ' input[type="date"]').evaluateAll((all) => all.map((one) => ({ value: (one as HTMLInputElement).value, disabled: (one as HTMLInputElement).disabled })))

const slashed = (iso: string): string => iso.slice(0, 10).replace(/-/g, '/')

const earliestStart = async (): Promise<string> => {
  const starts = (await readDocument(page)).scheduleData.tasks.map((one) => String(one['start'] ?? '')).filter((one) => one !== '')
  return starts.sort()[0]!
}

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage({ viewport: VIEWPORT, locale: 'ja-JP' })
  await launch(page)
  await enableAgentApi(page)
  await openSettings()
})
test.afterAll(async () => {
  await page.close()
})

// Spec: FR-072, IMPS-90, IMPS-91, IC-52
test('DFC-2516: the settings panel heads with a row holding only IC-52, at its right end, and pressing it closes the panel', async () => {
  const head = await page.evaluate((panel) => {
    const root = document.querySelector(panel) as HTMLElement
    const first = root.firstElementChild as HTMLElement
    const style = getComputedStyle(root)
    const entry = first.querySelector('[data-icon="IC-52"]')?.getBoundingClientRect()
    const box = root.getBoundingClientRect()
    return {
      icons: Array.from(first.querySelectorAll('[data-icon]')).map((one) => one.getAttribute('data-icon')),
      buttons: first.querySelectorAll('button').length,
      entryRight: entry?.right ?? Number.NaN,
      contentRight: box.left + (Number.parseFloat(style.borderLeftWidth) || 0) + root.clientWidth - (Number.parseFloat(style.paddingRight) || 0),
      entryTop: entry?.top ?? Number.NaN,
      contentTop: box.top + (Number.parseFloat(style.paddingTop) || 0),
    }
  }, PANEL)
  await press(page, 'IC-52', PANEL)
  const after = await showing()
  test.info().annotations.push({ type: 'measured', description: `first row icons ${JSON.stringify(head.icons)} (${head.buttons} buttons); IC-52 right ${head.entryRight.toFixed(1)} vs content right ${head.contentRight.toFixed(1)}, top ${head.entryTop.toFixed(1)} vs ${head.contentTop.toFixed(1)}; after pressing IC-52 the panel shows "${after}"` })
  expect(head.icons).toEqual(['IC-52'])
  expect(head.buttons).toBe(1)
  expect(Math.abs(head.entryRight - head.contentRight)).toBeLessThanOrEqual(1)
  expect(head.entryTop - head.contentTop).toBeLessThanOrEqual(1)
  expect(after).not.toBe('documentSettings')
  expect(after).not.toBe('selection')
})

// Spec: FR-072, IC-17
test('DFC-1325: with a task shown in the panel, IC-17 opens the settings and IC-17 again closes the panel, not back to the task', async () => {
  const at = await taskBodyPoint(page)
  expect(at, 'premise: a task body can be double-clicked').not.toBeNull()
  await page.mouse.dblclick(at!.x, at!.y)
  await settle(page)
  const first = await showing()
  await press(page, 'IC-17')
  const second = await showing()
  await press(page, 'IC-17')
  const third = await showing()
  test.info().annotations.push({ type: 'measured', description: `double-click task ${at!.uid}: panel "${first}"; IC-17: "${second}"; IC-17 again: "${third}"` })
  expect(first, 'premise: the task is shown').toBe('selection')
  expect(second).toBe('documentSettings')
  expect(third).not.toBe('selection')
  expect(third).not.toBe('documentSettings')
  await openSettings()
})

// Spec: FR-072, T-369, FO-1, FO-12, FR-041, IMPS-155, IMPS-162, T-305, S-368
test('DFC-2185: the theme color is the T-305 palette in rows of S-368, and the fields run theme color, zoom, font, task group width x3, base date, fit span, tolerance', async () => {
  const order = await page.evaluate((panel) => Array.from(document.querySelectorAll(panel + ' > div[data-field-row]')).map((one) => one.getAttribute('data-field-row')), PANEL)
  const swatches = await page.locator(row('K-60') + ' [data-color-choice]').evaluateAll((all) =>
    all.map((one) => ({ value: one.getAttribute('data-color-choice'), top: Math.round(one.getBoundingClientRect().top) })),
  )
  const rows = [...new Set(swatches.map((one) => one.top))].map((top) => swatches.filter((one) => one.top === top).length)
  const wanted = ['K-60', 'K-125', 'K-85', 'K-143', 'K-71', 'WF-3', 'IC-44', 'K-142', 'K-141', 'FX-6', 'K-140']
  const positions = wanted.map((id) => order.indexOf(id))
  test.info().annotations.push({ type: 'measured', description: `swatches ${JSON.stringify(swatches.map((one) => one.value))} in rows ${JSON.stringify(rows)}; field order positions ${JSON.stringify(positions)} for ${wanted.join(',')}` })
  expect(swatches.map((one) => one.value)).toEqual(THEME_HUES)
  expect(rows).toEqual(THEME_HUES.length === 10 ? [SWATCHES_PER_ROW, SWATCHES_PER_ROW] : rows)
  expect(positions.every((one) => one >= 0)).toBe(true)
  expect([...positions].sort((a, b) => a - b)).toEqual(positions)
})

// Spec: FR-041, IMPS-162, T-369, FO-14, FO-16, IC-162
test('DFC-2517: the theme color row holds only its swatches; IC-162 stands only in the time shift row', async () => {
  const themeRow = await page.locator(row('K-60')).evaluate((one) => ({
    icons: one.querySelectorAll('[data-icon]').length,
    others: Array.from(one.querySelectorAll('button')).filter((b) => !b.hasAttribute('data-color-choice')).length,
  }))
  const shiftEntries = await page.evaluate((panel) => Array.from(document.querySelectorAll(panel + ' button[data-field-row="IC-162"], ' + panel + ' [data-icon="IC-162"]')).map((one) => one.closest('div[data-field-row]')?.getAttribute('data-field-row') ?? 'none'), PANEL)
  test.info().annotations.push({ type: 'measured', description: `theme row: ${themeRow.icons} icon entries, ${themeRow.others} non-swatch buttons; IC-162 entries stand in rows ${JSON.stringify(shiftEntries)}` })
  expect(themeRow.icons).toBe(0)
  expect(themeRow.others).toBe(0)
  expect(shiftEntries).toEqual(['IC-162'])
})

// Spec: FR-041, IMPS-161, T-104, K-60, FR-038
test('DFC-1334: the theme row is named with the dictionary word of K-60 (ja)', async () => {
  const name = await nameOf('K-60')
  test.info().annotations.push({ type: 'measured', description: `K-60 row name "${name}"` })
  expect(name).toBe(unmarked(settingLabel('K-60').ja))
})

// Spec: FR-041, IMPS-156, IMPS-157, CM-111
test('DFC-862: pressing a theme swatch writes that hue to the document, and one undo takes it back', async () => {
  const before = String((await readDocument(page)).documentSettings['themeHue'])
  const target = THEME_HUES.find((one) => one !== before)!
  await page.click(row('K-60') + ' [data-color-choice="' + target + '"]')
  await settle(page)
  const after = String((await readDocument(page)).documentSettings['themeHue'])
  await undo()
  const undone = String((await readDocument(page)).documentSettings['themeHue'])
  test.info().annotations.push({ type: 'measured', description: `themeHue ${before} -> pressed ${target} -> ${after}; after Ctrl+Z ${undone}` })
  expect(after).toBe(target)
  expect(undone).toBe(before)
})

// Spec: FR-041, IMPS-163, K-60
test('DFC-863: the settings face shows the project theme hue: the swatch equal to the document themeHue is the one marked', async () => {
  const chosen = (): Promise<string[]> => page.locator(row('K-60') + ' [data-color-choice][aria-pressed="true"]').evaluateAll((all) => all.map((one) => one.getAttribute('data-color-choice') ?? ''))
  const before = String((await readDocument(page)).documentSettings['themeHue'])
  const markedBefore = await chosen()
  const target = THEME_HUES.find((one) => one !== before)!
  expect((await apply([{ type: 'editDocumentSettings', set: { themeHue: target } }])).isAccepted, 'premise: the Agent API sets the hue').toBe(true)
  await settle(page)
  const markedAfter = await chosen()
  await apply([{ type: 'editDocumentSettings', set: { themeHue: before } }])
  await settle(page)
  test.info().annotations.push({ type: 'measured', description: `document ${before}: marked ${JSON.stringify(markedBefore)}; document set to ${target}: marked ${JSON.stringify(markedAfter)}` })
  expect(markedBefore).toEqual([before])
  expect(markedAfter).toEqual([target])
})

// Spec: FR-041, IMPS-159, IMPS-168, IC-100
test('DFC-1879: in monochrome the theme swatches are drawn grey too', async () => {
  const colors = (): Promise<string[]> => page.locator(row('K-60') + ' [data-color-choice]').evaluateAll((all) => all.map((one) => getComputedStyle(one).backgroundColor))
  const isGrey = (color: string): boolean => {
    const [r, g, b] = (color.match(/\d+(\.\d+)?/g) ?? []).map(Number)
    return Math.max(Math.abs(r! - g!), Math.abs(g! - b!), Math.abs(r! - b!)) <= 1
  }
  const before = await colors()
  await press(page, 'IC-100')
  const mono = await colors()
  const monochrome = (await readDocument(page)).documentSettings['isThemeMonochrome']
  await press(page, 'IC-100')
  test.info().annotations.push({ type: 'measured', description: `colour: ${before.join(' ')}; monochrome (isThemeMonochrome=${String(monochrome)}): ${mono.join(' ')}` })
  expect(before.some((one) => !isGrey(one)), 'premise: the swatches are coloured before').toBe(true)
  expect(monochrome).toBe(true)
  expect(mono.every(isGrey)).toBe(true)
})

// Spec: FR-006, IMPS-68, S-171
test('DFC-2519: at its default width the settings panel has no sideways scroll (ja)', async () => {
  const fit = await sideScroll()
  const width = await page.locator(PANEL).evaluate((one) => one.getBoundingClientRect().width)
  test.info().annotations.push({ type: 'measured', description: `ja: panel ${width.toFixed(1)} px wide, scrollWidth ${fit.scrollWidth} vs clientWidth ${fit.clientWidth}, ${fit.scrollers} sideways scrollers` })
  expect(fit.scrollWidth).toBeLessThanOrEqual(fit.clientWidth)
  expect(fit.scrollers).toBe(0)
})

// Spec: FR-006, IMPS-36, IMPS-37, IMPS-38, IMPS-39, FR-038
test('DFC-2520: a two-line item name breaks only at a dictionary break mark, never inside a word', async () => {
  const names = await page.evaluate((panel) => {
    const out: Array<{ row: string; name: string; ends: number[]; starts: number[]; widest: number; column: number }> = []
    for (const one of Array.from(document.querySelectorAll(panel + ' div[data-field-row]'))) {
      const name = one.firstElementChild as HTMLElement | null
      if (name === null || name.tagName !== 'SPAN') continue
      const pieces: string[] = ['']
      const texts: Text[] = []
      for (const node of Array.from(name.childNodes)) {
        if (node.nodeName === 'WBR') pieces.push('')
        else if (node.nodeType === Node.TEXT_NODE) {
          texts.push(node as Text)
          pieces[pieces.length - 1] += (node as Text).data
        }
      }
      if (pieces.length < 2) continue
      const ends: number[] = []
      let sum = 0
      for (const piece of pieces.slice(0, -1)) ends.push((sum += piece.length))
      const range = document.createRange()
      const tops: number[] = []
      for (const text of texts) {
        for (let at = 0; at < text.data.length; at += 1) {
          range.setStart(text, at)
          range.setEnd(text, at + 1)
          const rects = Array.from(range.getClientRects()).filter((r) => r.width > 0)
          tops.push(rects.length === 0 ? Number.NaN : rects[rects.length - 1]!.top)
        }
      }
      const starts: number[] = []
      let last = Number.NaN
      tops.forEach((top, at) => {
        if (Number.isNaN(top)) return
        if (!Number.isNaN(last) && top > last + 2) starts.push(at)
        last = top
      })
      const probe = document.createElement('span')
      probe.style.whiteSpace = 'nowrap'
      probe.style.position = 'absolute'
      probe.style.visibility = 'hidden'
      name.appendChild(probe)
      const widest = Math.max(...pieces.map((piece) => ((probe.textContent = piece.trim()), probe.getBoundingClientRect().width)))
      probe.remove()
      out.push({ row: one.getAttribute('data-field-row') ?? '', name: pieces.join(''), ends, starts, widest, column: name.clientWidth })
    }
    return out
  }, PANEL)
  const wrapped = names.filter((one) => one.starts.length > 0)
  const strays = wrapped.filter((one) => one.widest <= one.column && one.starts.some((start) => !one.ends.includes(start)))
  test.info().annotations.push({ type: 'measured', description: `${names.length} marked names, ${wrapped.length} drawn on 2+ lines (${wrapped.map((one) => one.row + '@' + one.starts.join('/')).join(', ')}); breaks off a mark: ${strays.length}` })
  expect(wrapped.length, 'premise: some marked name takes two lines at the default width').toBeGreaterThan(0)
  expect(strays.map((one) => one.row + ' ' + one.name + ' breaks at ' + one.starts.join('/') + ', marks at ' + one.ends.join('/'))).toEqual([])
})

// Spec: FR-006, IMPS-37, FO-12
test('DFC-2963: K-140 takes two lines split at its middle mark, and the read-only heading is the short dictionary word', async () => {
  const pieces = settingLabel('K-140').ja.split('|')
  const lines = await nameLines('K-140')
  const heading = (await page.locator(PANEL + ' [data-read-only-heading]').innerText()).trim()
  test.info().annotations.push({ type: 'measured', description: `K-140 lines ${JSON.stringify(lines)}; heading "${heading}"` })
  expect(lines).toEqual([pieces.slice(0, 2).join(''), pieces.slice(2).join('')])
  expect(heading).toBe(part('readOnlySettings', 'heading').ja)
})

// Spec: T-380, RN-3
test('DFC-2965: the left edge and the top edge are one read-only row each, a date-time and a task group with its percent from the top', async () => {
  const read = (id: string): Promise<{ name: string; value: string } | null> =>
    page.evaluate((selector) => {
      const one = document.querySelector(selector)
      return one === null ? null : { name: (one.firstElementChild?.textContent ?? '').trim(), value: (one.lastElementChild?.textContent ?? '').trim() }
    }, row(id))
  const left = await read('K-69')
  const top = await read('K-70')
  const parts = await Promise.all(['K-120', 'K-121'].map((id) => page.locator(row(id)).count()))
  const fromTop = new RegExp('^.+' + part('readOnlySettings', 'groupFromTop').ja.replace('{name}', '').replace('{percent}', '\\d+%').replace(/[()\uff08\uff09]/g, (c) => '\\' + c) + '$')
  test.info().annotations.push({ type: 'measured', description: `left edge ${JSON.stringify(left)}; top edge ${JSON.stringify(top)}; K-120/K-121 rows ${JSON.stringify(parts)}` })
  expect(left?.name).toBe(unmarked(part('readOnlySettings', 'viewLeftEdge').ja))
  expect(left?.value === part('readOnlySettings', 'notSet').ja || /^\d{4}\/\d{2}\/\d{2} \d{2}:\d{2}$/.test(left?.value ?? '')).toBe(true)
  expect(top?.name).toBe(unmarked(part('readOnlySettings', 'viewTopEdge').ja))
  expect(top?.value === part('readOnlySettings', 'notSetFromTop').ja || fromTop.test(top?.value ?? '')).toBe(true)
  expect(parts).toEqual([0, 0])
})

// Spec: FR-072, T-380, RN-1, RN-8
test('DFC-2527: the read-only rows stand in the six T-380 groups, every row named, no raw true/false/auto/up or long decimals', async () => {
  const groups = await page.locator(PANEL + ' details[data-read-only-group]').evaluateAll((all) =>
    all.map((one) => ({
      group: one.getAttribute('data-read-only-group') ?? '',
      summary: (one.querySelector('summary')?.textContent ?? '').trim(),
      rows: Array.from(one.querySelectorAll('div[data-field-row]')).map((r) => ({ name: (r.firstElementChild?.textContent ?? '').trim(), value: (r.lastElementChild?.textContent ?? '').trim() })),
    })),
  )
  const wantedGroups = ['groupShowHide', 'groupLabels', 'groupView', 'groupGridLinesAndColor', 'groupRulerAndStack', 'groupTableViews']
  const allRows = groups.flatMap((one) => one.rows)
  const raw = allRows.filter((one) => one.name === '' || one.value === '' || /^(true|false|auto|up|down|null|undefined)$/.test(one.value) || /\d\.\d{3,}/.test(one.value) || /\d{4}-\d{2}-\d{2}T/.test(one.value))
  test.info().annotations.push({ type: 'measured', description: `groups ${JSON.stringify(groups.map((one) => one.group + ':' + one.rows.length))}; rows ${allRows.length}; raw or unnamed ${JSON.stringify(raw)}` })
  expect(groups.map((one) => one.group)).toEqual(wantedGroups)
  expect(groups.map((one) => one.summary)).toEqual(wantedGroups.map((one) => part('readOnlySettings', one).ja))
  expect(raw).toEqual([])
})

// Spec: FR-159, WH-1, FO-17, PF-8
test('DFC-2970: the whole schedule shift says "first task start" with the earliest task start, a name apart from the project start (PF-8)', async () => {
  const readout = (await page.locator(PANEL + ' [data-field-readout="FO-17"]').innerText()).trim()
  const projectStart = await nameOf('PF-8')
  const earliest = await earliestStart()
  const wanted = part('wholeScheduleShiftField', 'currentStart').ja.replace('{date}', slashed(earliest))
  test.info().annotations.push({ type: 'measured', description: `FO-17 readout "${readout}" (earliest task start ${earliest}); PF-8 name "${projectStart}"` })
  expect(readout).toBe(wanted)
  expect(readout.startsWith(projectStart)).toBe(false)
})

// Spec: FR-052, T-368, WF-1, WF-4, GR-22, S-533
test('DFC-2168: fixing the task group panel width takes the typed px, shows the current width, and the divider no longer drags it', async () => {
  const panelWidth = (): Promise<number> => page.locator('[data-role="Task Group Panel"]').evaluate((one) => one.getBoundingClientRect().width)
  const widthInput = row('K-71') + ' input[type="number"]'
  const lockedBefore = await page.locator(widthInput).isDisabled()
  await page.click(row('K-143') + ' input[type="checkbox"]')
  await settle(page)
  const lockedAfter = await page.locator(widthInput).isDisabled()
  await page.fill(widthInput, '250')
  await page.keyboard.press('Enter')
  await settle(page)
  const settings = (await readDocument(page)).documentSettings
  const drawn = await panelWidth()
  const current = (await page.locator(PANEL + ' [data-field-readout="WF-3"]').innerText()).trim()
  const divider = await page.evaluate(() => {
    const edge = document.querySelector('[data-role="Task Group Panel"]')!.getBoundingClientRect().right
    let best: { x: number; y: number; off: number } | null = null
    for (const one of Array.from(document.querySelectorAll('[data-role="Panel Divider"]'))) {
      const r = one.getBoundingClientRect()
      if (r.width <= 0) continue
      const off = Math.abs(r.left + r.width / 2 - edge)
      if (best === null || off < best.off) best = { x: r.left + r.width / 2, y: r.top + r.height / 2, off }
    }
    return best
  })
  await page.mouse.move(divider!.x, divider!.y)
  await page.mouse.down()
  for (let i = 1; i <= 6; i += 1) await page.mouse.move(divider!.x + 15 * i, divider!.y)
  await page.mouse.up()
  await settle(page)
  const afterDrag = await panelWidth()
  const savedAfterDrag = (await readDocument(page)).documentSettings['taskGroupPanelWidthPx']
  await page.fill(widthInput, '188')
  await page.keyboard.press('Enter')
  await settle(page)
  await page.click(row('K-143') + ' input[type="checkbox"]')
  await settle(page)
  test.info().annotations.push({ type: 'measured', description: `K-71 disabled before fixing ${lockedBefore}, after ${lockedAfter}; typed 250: saved ${String(settings['taskGroupPanelWidthPx'])} fixed ${String(settings['isTaskGroupPanelWidthFixed'])}, drawn ${drawn.toFixed(1)} px, WF-3 "${current}"; divider dragged 90 px right: drawn ${afterDrag.toFixed(1)} px, saved ${String(savedAfterDrag)}` })
  expect(lockedBefore).toBe(true)
  expect(lockedAfter).toBe(false)
  expect(settings['taskGroupPanelWidthPx']).toBe(250)
  expect(settings['isTaskGroupPanelWidthFixed']).toBe(true)
  expect(Math.abs(drawn - 250)).toBeLessThanOrEqual(1)
  expect(current).toBe(part('taskGroupPanelWidthField', 'currentValue').ja.replace('{px}', '250'))
  expect(Math.abs(afterDrag - 250)).toBeLessThanOrEqual(1)
  expect(savedAfterDrag).toBe(250)
})

// Spec: FR-072, FO-10, FR-055, T-367, FX-1, FX-4, FX-5, RS-145
test('DFC-2193: the fit span row (two date inputs) sits above the tolerance; fixing copies the shown span; one date commits; a reversed span is refused with RS-145', async () => {
  const order = await page.evaluate((panel) => Array.from(document.querySelectorAll(panel + ' > div[data-field-row]')).map((one) => one.getAttribute('data-field-row')), PANEL)
  const locked = await dateInputs('K-141')
  const shownSpan = (await page.locator(PANEL + ' [data-field-readout="FX-6"]').innerText()).trim()
  await page.click(row('K-142') + ' input[type="checkbox"]')
  await settle(page)
  const fixed = await fitDays()
  const open = await dateInputs('K-141')
  const inputs = page.locator(row('K-141') + ' input[type="date"]')
  await inputs.nth(0).fill('2026-05-04')
  await page.keyboard.press('Enter')
  await settle(page)
  const moved = await fitDays()
  await inputs.nth(1).fill('2026-05-01')
  await page.keyboard.press('Enter')
  await settle(page)
  const reversed = await fitDays()
  const told = await page.locator('[data-role="Notification Area"] [data-notification-box~="RS-145"]').innerText().catch(() => '')
  test.info().annotations.push({ type: 'measured', description: `order K-142 ${order.indexOf('K-142')} < K-141 ${order.indexOf('K-141')} < FX-6 ${order.indexOf('FX-6')} < K-140 ${order.indexOf('K-140')}; inputs before fixing ${JSON.stringify(locked)}; shown "${shownSpan}"; fixed -> ${JSON.stringify(fixed)}, inputs ${JSON.stringify(open)}; start 2026-05-04 + Enter -> ${JSON.stringify(moved)}; finish 2026-05-01 + Enter -> ${JSON.stringify(reversed)}, notification "${told.replace(/\n/g, ' / ')}"` })
  expect(order.indexOf('K-142')).toBeLessThan(order.indexOf('K-141'))
  expect(order.indexOf('K-141')).toBeLessThan(order.indexOf('FX-6'))
  expect(order.indexOf('FX-6')).toBeLessThan(order.indexOf('K-140'))
  expect(locked.length).toBe(2)
  expect(locked.every((one) => one.disabled)).toBe(true)
  expect(fixed.type).toBe('fixed')
  expect(shownSpan).toBe(slashed(fixed.first ?? '') + ' - ' + slashed(fixed.last ?? ''))
  expect(open.every((one) => !one.disabled)).toBe(true)
  expect(moved).toEqual({ type: 'fixed', first: '2026-05-04', last: fixed.last })
  expect(reversed).toEqual(moved)
  expect(told).toContain(reasonWords('RS-145').ja)
})

// Spec: FX-5, UN-13
test('DFC-2223: two dates typed and Enter make one write, so one undo takes the span back to before both', async () => {
  await page.keyboard.press('Escape').catch(() => undefined)
  const before = await fitDays()
  const inputs = page.locator(row('K-141') + ' input[type="date"]')
  await inputs.nth(0).fill('2026-06-01')
  await settle(page)
  const between = await fitDays()
  await inputs.nth(1).fill('2026-07-31')
  await page.keyboard.press('Enter')
  await settle(page)
  const set = await fitDays()
  await undo()
  const undone = await fitDays()
  test.info().annotations.push({ type: 'measured', description: `before ${JSON.stringify(before)}; after typing the start only ${JSON.stringify(between)}; both + Enter ${JSON.stringify(set)}; one Ctrl+Z ${JSON.stringify(undone)}` })
  expect(between).toEqual(before)
  expect(set).toEqual({ type: 'fixed', first: '2026-06-01', last: '2026-07-31' })
  expect(undone).toEqual(before)
})

// Spec: FR-055, T-367, FX-2, FX-3, FX-6, IC-10
test('DFC-2167: with the fit span fixed, IC-10 lays exactly that span across the lanes', async () => {
  const inputs = page.locator(row('K-141') + ' input[type="date"]')
  await inputs.nth(0).fill('2026-06-01')
  await inputs.nth(1).fill('2026-07-31')
  await page.keyboard.press('Enter')
  await settle(page)
  const span = await fitDays()
  await press(page, 'IC-10')
  const place = (await readDocument(page)).documentSettings['scrollPosition'] as Record<string, unknown> | undefined
  const shown = (await page.locator(PANEL + ' [data-field-readout="FX-6"]').innerText()).trim()
  test.info().annotations.push({ type: 'measured', description: `span ${JSON.stringify(span)}; after IC-10: scrollPosition ${JSON.stringify(place)}, FX-6 "${shown}"` })
  expect(span).toEqual({ type: 'fixed', first: '2026-06-01', last: '2026-07-31' })
  expect(String(place?.['leftEdgeDay'] ?? '').slice(0, 10)).toBe('2026-06-01')
  expect(Number(place?.['leftEdgeDayOffsetPercent'] ?? Number.NaN)).toBe(0)
  expect(shown).toBe('2026/06/01 - 2026/07/31')
})

// Spec: FX-1, FX-5
test('DFC-2200: emptying one date of the fit span and confirming clears the span and the fix', async () => {
  const before = await fitDays()
  await page.locator(row('K-141') + ' input[type="date"]').nth(0).fill('')
  await page.keyboard.press('Enter')
  await settle(page)
  const after = await fitDays()
  const fixedBox = await page.locator(row('K-142') + ' input[type="checkbox"]').isChecked()
  test.info().annotations.push({ type: 'measured', description: `before ${JSON.stringify(before)}; start emptied + Enter -> ${JSON.stringify(after)}, K-142 checked ${fixedBox}` })
  expect(before.type).toBe('fixed')
  expect(after.type === 'fixed').toBe(false)
  expect(after.first).toBeNull()
  expect(fixedBox).toBe(false)
})

const openZoneList = async (id: string): Promise<Array<{ value: string; head: string; place: string }>> => {
  await page.locator('[data-two-line-choice="' + id + '"] button').first().click()
  await settle(page)
  return page.locator('[data-two-line-list="' + id + '"] button').evaluateAll((all) =>
    all.map((one) => {
      const spans = Array.from(one.querySelectorAll('span > span'))
      // Why: a display slot prefixes its value with the slot number and a bar; the T-376 key is the rest.
      return { value: (one.getAttribute('value') ?? '').replace(/^\d+\|/, ''), head: (spans[0]?.textContent ?? '').trim(), place: (spans[1]?.textContent ?? '').trim() }
    }),
  )
}
const pickZone = async (id: string, value: string): Promise<void> => {
  const choices = page.locator('[data-two-line-list="' + id + '"] button')
  await (value === '' ? choices.first() : choices.and(page.locator('[value="' + value + '"], [value$="|' + value + '"]'))).click()
  await settle(page)
}
const zoneShown = (id: string): Promise<string[]> => page.locator('[data-two-line-choice="' + id + '"] > button span > span').evaluateAll((all) => all.map((one) => (one.textContent ?? '').trim()))

// Spec: FR-156, IMPS-737, IMPS-739, T-376
test('DFC-2522: every base time zone choice is named "UTC offset abbreviation" over its place name, from T-376', async () => {
  const list = await openZoneList('K-144')
  await page.mouse.click(VIEWPORT.width / 2, VIEWPORT.height / 2)
  await settle(page)
  const standard = ZONES.filter((one) => one.kind === STANDARD_KIND)
  const wanted = standard.map((one) => ({ value: one.key, head: zoneHeadOf(one), place: zonePlace(one.id).ja }))
  test.info().annotations.push({ type: 'measured', description: `${list.length} base choices, e.g. ${JSON.stringify(list.slice(30, 33))}` })
  expect(list).toEqual(wanted)
})

// Spec: FR-156, IMPS-736, IMPS-737, T-376
test('DFC-2523: the display time zone list offers the summer time rows (PDT ...) and the base list does not; PDT is shown by its name', async () => {
  const base = await openZoneList('K-144')
  await page.mouse.click(VIEWPORT.width / 2, VIEWPORT.height / 2)
  await settle(page)
  const shown = await openZoneList('K-145:1')
  const pdt = ZONES.find((one) => one.abbreviation === 'PDT')!
  await pickZone('K-145:1', pdt.key)
  const picked = await zoneShown('K-145:1')
  const none = await openZoneList('K-145:1')
  await pickZone('K-145:1', none[0]!.value)
  const summer = ZONES.filter((one) => one.kind !== STANDARD_KIND).map((one) => one.key)
  test.info().annotations.push({ type: 'measured', description: `base list summer rows ${base.filter((one) => summer.includes(one.value)).length}; display list summer rows ${shown.filter((one) => summer.includes(one.value)).length} of ${summer.length}; PDT picked shows ${JSON.stringify(picked)}` })
  expect(base.filter((one) => summer.includes(one.value))).toEqual([])
  expect(shown.filter((one) => summer.includes(one.value)).map((one) => one.value)).toEqual(summer)
  expect(picked).toEqual([zoneHeadOf(pdt), zonePlace(pdt.id).ja])
})

// Spec: FR-156, IMPS-741, IMPS-742, FO-14, TX-11
test('DFC-2521: choosing another base zone shows "schedule data times:" with convert / do not convert / cancel, their hints, and before/after times with abbreviations', async () => {
  const jst = ZONES.find((one) => one.abbreviation === 'JST')!
  await openZoneList('K-144')
  await pickZone('K-144', jst.key)
  const read = await page.locator(row('K-144')).evaluate((one) => ({
    name: (one.firstElementChild?.textContent ?? '').trim(),
    question: Array.from(one.querySelectorAll(':scope > div > div > span')).map((s) => (s.textContent ?? '').trim()).filter((t) => t !== ''),
    answers: Array.from(one.querySelectorAll('button[data-field-kind="text"]')).map((b) => ({ word: (b.textContent ?? '').trim(), hint: b.getAttribute('title') ?? '' })),
  }))
  const lines = read.question.flatMap((one) => one.split('\n'))
  const beforeHead = part('timeZoneField', 'beforeLine').ja.replace('{time}', '')
  const afterHead = part('timeZoneField', 'afterLine').ja.replace('{time}', '')
  await page.click(row('K-144') + ' button[data-field-kind="text"]:has-text("' + part('timeZoneField', 'cancelBaseChange').ja + '")')
  await settle(page)
  const afterCancel = await zoneShown('K-144')
  test.info().annotations.push({ type: 'measured', description: `name "${read.name}"; lines ${JSON.stringify(lines)}; answers ${JSON.stringify(read.answers)}; after cancel the field shows ${JSON.stringify(afterCancel)}` })
  expect(read.name).toBe(unmarked(settingLabel('K-144').ja))
  expect(lines[0]).toBe(part('timeZoneField', 'baseChangeQuestion').ja)
  expect(read.answers).toEqual([
    { word: part('timeZoneField', 'keepGlobalTime').ja, hint: part('timeZoneField', 'keepGlobalTimeHint').ja },
    { word: part('timeZoneField', 'keepLocalTime').ja, hint: part('timeZoneField', 'keepLocalTimeHint').ja },
    { word: part('timeZoneField', 'cancelBaseChange').ja, hint: '' },
  ])
  const timed = lines.filter((one) => one.startsWith(beforeHead) || one.startsWith(afterHead))
  expect(timed.length).toBe(4)
  for (const one of timed) expect(one, 'TX-11: each time carries its zone abbreviation').toMatch(/ (UTC|JST)$/)
  expect(afterCancel[0]).toBe(zoneHeadOf(ZONES.find((one) => one.key === 'UTC+00:00')!))
})

// Spec: FR-156, IMPS-743, IMPS-744, FR-157, FO-16, IC-162, QN-14
test('DFC-2462: a chosen base zone applies only on its answer and one undo takes it back; a typed time shift asks QN-14 only when IC-162 is pressed', async () => {
  const jst = ZONES.find((one) => one.abbreviation === 'JST')!
  const stampBefore = await stamp()
  await openZoneList('K-144')
  await pickZone('K-144', jst.key)
  const stampChosen = await stamp()
  await page.click(row('K-144') + ' button[data-field-kind="text"]:has-text("' + part('timeZoneField', 'keepGlobalTime').ja + '")')
  await settle(page)
  const stampAnswered = await stamp()
  const applied = await zoneShown('K-144')
  await undo()
  const undone = await zoneShown('K-144')
  const amount = row('IC-162') + ' textarea'
  await page.fill(amount, '1:00')
  await page.keyboard.press('Enter')
  await settle(page)
  const askedOnTyping = await page.locator('[data-role="Confirmation Message"]').count()
  await page.click(row('IC-162') + ' button[data-field-row="IC-162"]')
  await settle(page)
  const askedOnPress = await page.locator('[data-role="Confirmation Message"]').innerText().catch(() => '')
  if (askedOnPress !== '') await answerConfirmation(page, 'cancel')
  test.info().annotations.push({ type: 'measured', description: `stamp unchanged after choosing JST: ${stampChosen === stampBefore}; changed after the answer: ${stampAnswered !== stampChosen}; field after answer ${JSON.stringify(applied)}, after Ctrl+Z ${JSON.stringify(undone)}; time shift 1:00 + Enter -> ${askedOnTyping} questions; IC-162 pressed -> "${askedOnPress.split('\n')[0]}"` })
  expect(stampChosen).toBe(stampBefore)
  expect(stampAnswered).not.toBe(stampChosen)
  expect(applied[0]).toBe(zoneHeadOf(jst))
  expect(undone[0]).toBe(zoneHeadOf(ZONES.find((one) => one.key === 'UTC+00:00')!))
  expect(askedOnTyping).toBe(0)
  expect(askedOnPress).toContain((DICTIONARY['questions'] as Array<{ specTableRowId: string; text: Words }>).find((one) => one.specTableRowId === 'QN-14')!.text.ja.split(' ')[0])
})

// Spec: NT-7, AG-9, AV-4, RS-74, WS-2, UN-8, IMPS-2002
test('DFC-690: while QN-14 stands, Ctrl+Z writes nothing, a zoom-only write still applies, another Agent API write is refused as questionInProgress, and y runs the shift', async () => {
  const amount = row('IC-162') + ' textarea'
  await page.fill(amount, '1:00')
  await page.keyboard.press('Enter')
  await settle(page)
  const startBefore = await earliestStart()
  await page.click(row('IC-162') + ' button[data-field-row="IC-162"]')
  await settle(page)
  const asked = await page.locator('[data-role="Confirmation Message"]').count()
  const scheduleBefore = JSON.stringify((await readDocument(page)).scheduleData)
  const notificationsBefore = await page.locator('[data-role="Notification Area"] [data-notification-box]').count()
  await blur()
  await page.keyboard.press('Control+z')
  await settle(page)
  const scheduleAfterUndo = JSON.stringify((await readDocument(page)).scheduleData)
  const notificationsAfterUndo = await page.locator('[data-role="Notification Area"] [data-notification-box]').count()
  const stillAsked = await page.locator('[data-role="Confirmation Message"]').count()
  const zoomBefore = (await readDocument(page)).documentSettings['dayWidthPx']
  // Why: IMPS-2002 hands every wheel to the browser while a Confirmation stands, so the zoom-only write (UN-8) is sent through the Agent API.
  const zoom = await apply([{ type: 'editDocumentSettings', set: { dayWidthPx: Number(zoomBefore) * 2 } }])
  await settle(page)
  const zoomAfter = (await readDocument(page)).documentSettings['dayWidthPx']
  const agent = await apply([{ type: 'editDocumentSettings', set: { themeHue: 'red' } }])
  await page.keyboard.press('y')
  await settle(page)
  const answered = await page.locator('[data-role="Confirmation Message"]').count()
  const startAfter = await earliestStart()
  await undo()
  const startUndone = await earliestStart()
  test.info().annotations.push({ type: 'measured', description: `question stands ${asked}; Ctrl+Z: schedule unchanged ${scheduleAfterUndo === scheduleBefore}, notifications ${notificationsBefore} -> ${notificationsAfterUndo}, question still ${stillAsked}; zoom-only Agent API write ${JSON.stringify(zoom)}: dayWidthPx ${String(zoomBefore)} -> ${String(zoomAfter)}; Agent API write ${JSON.stringify(agent)}; y: question ${answered}, earliest start ${startBefore} -> ${startAfter}; Ctrl+Z -> ${startUndone}` })
  expect(asked).toBe(1)
  expect(scheduleAfterUndo).toBe(scheduleBefore)
  expect(notificationsAfterUndo).toBe(notificationsBefore)
  expect(stillAsked).toBe(1)
  expect(zoom.isAccepted).toBe(true)
  expect(zoomAfter).toBe(Number(zoomBefore) * 2)
  expect(agent.isAccepted).toBe(false)
  expect(agent.refusal?.reason).toBe('questionInProgress')
  expect(answered).toBe(0)
  expect(Date.parse(startAfter) - Date.parse(startBefore)).toBe(3600_000)
  expect(startUndone).toBe(startBefore)
})

// Spec: FR-159, WH-1, WH-2, WH-4, WH-12, FO-17, QN-15
test('DFC-2526: the whole schedule shift takes a new start date, asks QN-15 on Apply, moves the earliest start there, and one undo takes it back', async () => {
  const before = await earliestStart()
  const field = row('FO-17')
  const applyButton = field + ' button[data-field-row="FO-17"]'
  const dimBefore = await page.locator(applyButton).isDisabled()
  // Why: one working week after the earliest start (a Wednesday in the startup template) is a working day of the same weekday.
  const target = new Date(Date.parse(before.slice(0, 10) + 'T00:00:00Z') + 7 * 86400000).toISOString().slice(0, 10)
  await page.locator(field + ' input[type="date"]').fill(target)
  await page.keyboard.press('Enter')
  await settle(page)
  const dimAfter = await page.locator(applyButton).isDisabled()
  await page.click(applyButton)
  await settle(page)
  const question = await page.locator('[data-role="Confirmation Message"]').innerText().catch(() => '')
  if (question !== '') await answerConfirmation(page, 'proceed')
  const after = await earliestStart()
  const readout = (await page.locator(PANEL + ' [data-field-readout="FO-17"]').innerText()).trim()
  await undo()
  const undone = await earliestStart()
  test.info().annotations.push({ type: 'measured', description: `Apply dim while empty ${dimBefore}, after ${target} typed ${dimAfter}; question "${question.split('\n')[0]}"; earliest start ${before} -> ${after}, readout "${readout}"; Ctrl+Z -> ${undone}` })
  expect(dimBefore).toBe(true)
  expect(dimAfter).toBe(false)
  expect(question).toContain((DICTIONARY['questions'] as Array<{ specTableRowId: string; text: Words }>).find((one) => one.specTableRowId === 'QN-15')!.text.ja.split(' ')[0])
  expect(after.slice(0, 10)).toBe(target)
  expect(readout).toBe(part('wholeScheduleShiftField', 'currentStart').ja.replace('{date}', slashed(target)))
  expect(undone).toBe(before)
})

test.describe('in English (IC-21)', () => {
  test.beforeAll(async () => {
    await press(page, 'IC-21')
    await openSettings()
  })

  // Spec: FR-041, IMPS-161, K-60
  test('DFC-1334: the theme row is named with the dictionary word of K-60 (en)', async () => {
    const lang = await page.evaluate(() => document.documentElement.lang)
    const name = await nameOf('K-60')
    test.info().annotations.push({ type: 'measured', description: `lang ${lang}; K-60 row name "${name}"` })
    expect(lang).toBe('en')
    expect(name).toBe(unmarked(settingLabel('K-60').en))
  })

  // Spec: FR-006, IMPS-68, S-171
  test('DFC-2519: at its default width the settings panel has no sideways scroll (en)', async () => {
    const fit = await sideScroll()
    test.info().annotations.push({ type: 'measured', description: `en: scrollWidth ${fit.scrollWidth} vs clientWidth ${fit.clientWidth}, ${fit.scrollers} sideways scrollers` })
    expect(fit.scrollWidth).toBeLessThanOrEqual(fit.clientWidth)
    expect(fit.scrollers).toBe(0)
  })

  // Spec: FR-156, IMPS-739, IMPS-740, T-376, ZN-35
  test('DFC-2964: a zone choice is drawn on two lines, "UTC -07:00 MST" over "Mountain Standard Time (US, Canada)"', async () => {
    const mst = ZONES.find((one) => one.abbreviation === 'MST')!
    const list = await openZoneList('K-145:1')
    const choice = page.locator('[data-two-line-list="K-145:1"] button[value$="|' + mst.key + '"] span > span')
    const tops = await choice.evaluateAll((all) => all.map((one) => one.getBoundingClientRect().top))
    await page.mouse.click(VIEWPORT.width / 2, VIEWPORT.height / 2)
    await settle(page)
    const found = list.find((one) => one.value === mst.key)
    test.info().annotations.push({ type: 'measured', description: `MST choice ${JSON.stringify(found)}; line tops ${JSON.stringify(tops)}` })
    expect(found).toEqual({ value: mst.key, head: 'UTC -07:00 MST', place: zonePlace(mst.id).en })
    expect(zonePlace(mst.id).en).toBe('Mountain Standard Time (US, Canada)')
    expect(tops.length).toBe(2)
    expect(tops[1]!).toBeGreaterThan(tops[0]!)
  })
})

// Spec: FR-153, IMPS-984, IMPS-988, T-345, WP-1, WP-3, WP-5, WP-6, QN-11
test('DFC-1321: (en) GRS Reset stands above the theme color, asks QN-11, and on Yes clears only the GRS keys and reloads without the host warning', async () => {
  await openSettings()
  const order = await page.evaluate((panel) => {
    const root = document.querySelector(panel)!
    const reset = root.querySelector('[data-icon="IC-139"]')!
    const theme = root.querySelector('div[data-field-row="K-60"]')!
    return { above: Boolean(reset.compareDocumentPosition(theme) & Node.DOCUMENT_POSITION_FOLLOWING), name: (reset.closest('div')?.parentElement?.firstElementChild?.textContent ?? '').trim(), dim: reset.getAttribute('data-enabled') }
  }, PANEL)
  const grsKeys = await page.evaluate(() => Object.keys(localStorage))
  // Why: after IC-21 and IC-20 the keys GRS wrote share its prefix (UF-159); the prefix is read off them, not off the code.
  const prefix = grsKeys.reduce((common, key) => {
    let at = 0
    while (at < common.length && common[at] === key[at]) at += 1
    return common.slice(0, at)
  }, grsKeys[0] ?? '')
  await page.evaluate((prefix) => {
    localStorage.setItem(prefix + 'press-a4-stale', 'old')
    localStorage.setItem('press-a4-foreign', 'kept')
  }, prefix)
  const dialogs: string[] = []
  page.on('dialog', (dialog) => {
    dialogs.push(dialog.type())
    void dialog.dismiss()
  })
  await press(page, 'IC-139')
  const question = await page.locator('[data-role="Confirmation Message"]').innerText().catch(() => '')
  const qn11 = (DICTIONARY['questions'] as Array<{ specTableRowId: string; text: Words }>).find((one) => one.specTableRowId === 'QN-11')!.text.en
  await Promise.all([page.waitForEvent('load'), page.click('[data-role="Confirmation Message"] [data-confirmation-answer="proceed"]')])
  await page.waitForSelector('[data-role="Schedule Canvas"]')
  await settle(page)
  const left = await page.evaluate(() => Object.keys(localStorage))
  const lang = await page.evaluate(() => document.documentElement.lang)
  test.info().annotations.push({ type: 'measured', description: `IC-139 above K-60 ${order.above}, row name "${order.name}", enabled ${order.dim}; GRS keys before ${JSON.stringify(grsKeys)} (prefix "${prefix}"); question lines ${question.split('\n').length}; after Yes: keys ${JSON.stringify(left)}, lang ${lang}, host dialogs ${JSON.stringify(dialogs)}` })
  expect(order.above).toBe(true)
  expect(order.name).toBe(unmarked(((DICTIONARY['icons'] as Array<{ specTableRowId: string; label?: Words }>).find((one) => one.specTableRowId === 'IC-139')?.label ?? { ja: '', en: order.name }).en))
  expect(order.dim).toBe('true')
  expect(grsKeys.length, 'premise: GRS keeps keys after IC-21 and IC-20').toBeGreaterThan(1)
  expect(prefix.length, 'premise: the GRS keys share a prefix').toBeGreaterThan(0)
  for (const line of qn11.split('\n')) expect(question).toContain(line.trim())
  expect(left.filter((key) => key.startsWith(prefix))).toEqual([])
  expect(left).toContain('press-a4-foreign')
  expect(dialogs).toEqual([])
  expect(lang).toBe('ja')
})
