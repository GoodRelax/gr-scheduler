// File: press-a7-task-group-panel.test: Press (prebeta 2026-12): A7 ledger rows on the Task Group Panel, pressed on the shipped build. Spec-only.
import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { bare, specTable } from '../../contract/spec-table'
import { rowOf } from '../sws-case'
import { VIEWPORT, enableAgentApi, launch, nextPaint, openByDrop, readDocument, settle, type GrsDocument } from '../../use-case/uc-harness'
import { grsJsonFileOf } from '../../fixtures/grs-json-file-document'

test.describe.configure({ mode: 'serial' })

const PANEL = '[data-role="Task Group Panel"]'
const TREE = '[data-role="Task Group Title Tree"]'
const ROW = `${TREE} [data-group-id]`

// Spec: T-109, T-051
const entranceRuledBy = (rule: string): string => {
  const wanted = new RegExp(`${rule}(?![0-9a-z])`)
  const found = specTable('T-109').rows.filter((row) => wanted.test(row.cells.join(' ')))
  if (found.length !== 1) throw new Error(`table T-109 has ${found.length} entrances ruled by ${rule}`)
  return found[0]?.id ?? ''
}
// Spec: HF-10, HF-23, HF-22
const HEAD = ['HF-12', 'HF-16', 'HF-10', 'HF-23', 'HF-22', 'HF-17', 'HF-20'].map((rule) => ({ rule, icon: entranceRuledBy(rule) }))
const iconOf = (rule: string): string => HEAD.find((one) => one.rule === rule)?.icon ?? ''
const DISPLAY_SCALE_DOWN = rowOf(specTable('T-109'), 'IC-104').id
const DISPLAY_SCALE_UP = rowOf(specTable('T-109'), 'IC-105').id
const FONT_SIZE_STEP = rowOf(specTable('T-109'), 'IC-99').id
const FILTER_ENTER = rowOf(specTable('T-109'), 'IC-143').id
const SEARCH_WINDOW = `[data-role="${bare(rowOf(specTable('T-103'), 'U-64').cells[0] ?? '')}"]`
const FILTER_BAND = `[data-role="${bare(rowOf(specTable('T-103'), 'U-67').cells[0] ?? '')}"]`
const RIGHT_GAP_PX = Number(/^([\d.]+)\s*px$/.exec(rowOf(specTable('T-206'), 'S-313').cells.find((cell) => /^[\d.]+\s*px$/.test(cell.trim()))?.trim() ?? '')?.[1] ?? '')

// Spec: T-036
const keyOf = (id: string): string =>
  (rowOf(specTable('T-036'), id).cells[1] ?? '')
    .replace(/`|\*/g, '')
    .trim()
    .split(/\s*\uff0b\s*/)
    .map((part) => (part === 'Ctrl' ? 'Control' : part.length === 1 ? part.toLowerCase() : part))
    .join('+')

const WORDS = JSON.parse(readFileSync(join(process.cwd(), 'docs', 'spec', '_source', 'display-words.json'), 'utf8')) as {
  reasons: { specTableRowId: string; text: { ja: string; en: string } }[]
}
const reasonWords = (id: string): string[] => {
  const found = WORDS.reasons.find((one) => one.specTableRowId === id)
  if (found === undefined) throw new Error(`no words for ${id}`)
  return [found.text.ja, found.text.en]
}

type Box = { x: number; y: number; right: number; bottom: number; width: number; height: number }

const boxOf = (page: Page, selector: string): Promise<Box | null> =>
  page.evaluate((s) => {
    const r = document.querySelector(s)?.getBoundingClientRect()
    return r === undefined ? null : { x: r.x, y: r.y, right: r.right, bottom: r.bottom, width: r.width, height: r.height }
  }, selector)

// Why: a head entrance counts as pressable when it has a size and the point at its middle is the entrance itself.
const isPressable = (page: Page, icon: string): Promise<boolean> =>
  page.evaluate(
    ({ panel, icon }) => {
      const entry = document.querySelector(`${panel} [data-icon="${icon}"]`)
      const r = entry?.getBoundingClientRect()
      if (!entry || !r || r.width === 0 || r.height === 0) return false
      if (r.top < 0 || r.bottom > window.innerHeight || r.left < 0 || r.right > window.innerWidth) return false
      const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
      return top !== null && (top === entry || entry.contains(top))
    },
    { panel: PANEL, icon },
  )

const headEnabled = (page: Page, icon: string): Promise<string | null> =>
  page.evaluate(({ panel, icon }) => document.querySelector(`${panel} [data-icon="${icon}"]`)?.getAttribute('data-enabled') ?? null, { panel: PANEL, icon })

const pressAt = async (page: Page, selector: string): Promise<void> => {
  const box = await boxOf(page, selector)
  if (box === null) throw new Error(`${selector} is not on the screen`)
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.up()
  await settle(page)
}

const pressHeader = async (page: Page, icon: string): Promise<void> => {
  await page.mouse.move(VIEWPORT.width / 2, 14)
  await nextPaint(page)
  await pressAt(page, `[data-icon="${icon}"]`)
}

const notifications = (page: Page): Promise<string> =>
  page.evaluate(() => Array.from(document.querySelectorAll('[data-role="Notification Area"]')).map((one) => one.textContent ?? '').join(' | '))

const toldReason = async (page: Page, id: string): Promise<boolean> => {
  const said = await notifications(page)
  return reasonWords(id).some((words) => said.includes(words))
}

let page: Page
let template: GrsDocument

// Why: the document the app itself starts with, read through the Agent API, is the base every fixture edits.
const documentWith = (taskGroups: Record<string, unknown>[], tasks: Record<string, unknown>[], settings: Record<string, unknown> = {}): string => {
  const { resources: _r, assignments: _a, ...scheduleData } = template.scheduleData
  const { scrollPosition: _s, ...documentSettings } = template.documentSettings as Record<string, unknown>
  return JSON.stringify(grsJsonFileOf({
    grsJsonVersion: (template as unknown as { grsJsonVersion: string }).grsJsonVersion,
    documentStamp: template.documentStamp,
    documentSettings: { ...documentSettings, ...settings },
    scheduleData: { ...scheduleData, highestIssuedUid: 5000, tasks, taskGroups },
  }))
}
const STYLE = (): Record<string, unknown> => (template.scheduleData.tasks[0]?.['grs'] as { style: Record<string, unknown> }).style
const groupId = (n: number): string => `5c7a7000-0000-4000-8000-${String(n).padStart(12, '0')}`
const taskOf = (uid: number, taskGroupId: string, week = 0): Record<string, unknown> => ({
  uid,
  name: `Task ${uid}`,
  start: `2026-03-${String(2 + (week % 4) * 7).padStart(2, '0')}T08:00:00`,
  finish: `2026-03-${String(4 + (week % 4) * 7).padStart(2, '0')}T17:00:00`,
  milestone: false,
  siblingIndex: uid,
  grs: { style: STYLE(), taskGroupId },
})
const theme = { color: { type: 'theme' } }

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage({ viewport: VIEWPORT })
  await launch(page)
  await enableAgentApi(page)
  template = await readDocument(page)
})
test.afterAll(async () => {
  await page.close()
})

// Spec: HF-10, HF-20, S-234, S-70
test('DFC-1141: the head shows its seven entrances on one row, left to right, and every one is pressable at every display scale and font size', async () => {
  test.setTimeout(400_000)
  const order = HEAD.map((one) => one.icon)
  const states: string[] = []
  const scaleOf = async (): Promise<number> => Number((await readDocument(page)).documentSettings['displayScaleRatio'])
  const fontOf = async (): Promise<string> => String((await readDocument(page)).documentSettings['fontSizePreset'])
  const check = async (): Promise<void> => {
    const boxes = await Promise.all(order.map((icon) => boxOf(page, `${PANEL} [data-icon="${icon}"]`)))
    const label = `font ${await fontOf()} scale ${await scaleOf()}`
    states.push(`${label}: tops ${boxes.map((b) => b?.y.toFixed(1)).join('/')}`)
    for (const [i, box] of boxes.entries()) {
      expect(box, `${label}: ${order[i]} is in the head`).not.toBeNull()
      expect(Math.abs((box?.y ?? 0) - (boxes[0]?.y ?? 0)), `${label}: ${order[i]} stands on the first entrance's row`).toBeLessThan(1)
      if (i > 0) expect(box?.x ?? 0, `${label}: ${order[i]} stands right of ${order[i - 1]}`).toBeGreaterThan(boxes[i - 1]?.x ?? 0)
      expect(await isPressable(page, order[i] ?? ''), `${label}: ${order[i]} is shown whole and pressable`).toBe(true)
    }
  }
  const fonts = new Set<string>()
  for (let f = 0; f < 3; f += 1) {
    fonts.add(await fontOf())
    for (let i = 0; i < 12; i += 1) {
      const before = await scaleOf()
      await pressHeader(page, DISPLAY_SCALE_DOWN)
      if ((await scaleOf()) === before) break
    }
    await check()
    for (let i = 0; i < 12; i += 1) {
      const before = await scaleOf()
      await pressHeader(page, DISPLAY_SCALE_UP)
      if ((await scaleOf()) === before) break
      await check()
    }
    await pressAt(page, `[data-icon="${FONT_SIZE_STEP}"]`)
  }
  test.info().annotations.push({ type: 'measured', description: `${states.length} states (${[...fonts].join(', ')} x every display scale step): ${states.join('; ')}` })
  expect(fonts.size, 'premise: IC-99 went through the three font sizes').toBe(3)
  // Why: the ratio of the start, so the later cases see the document drawn as it was opened.
  for (let i = 0; i < 12; i += 1) {
    const before = await scaleOf()
    if (before <= 1) break
    await pressHeader(page, DISPLAY_SCALE_DOWN)
    if ((await scaleOf()) === before) break
  }
  for (let i = 0; i < 12 && (await scaleOf()) < 1; i += 1) await pressHeader(page, DISPLAY_SCALE_UP)
})

// Spec: HF-10, S-313, HF-4
test('DFC-1301: the head\'s last entrance and a row\'s last control stand S-313 from the panel\'s right edge', async () => {
  const panel = await boxOf(page, PANEL)
  const last = await boxOf(page, `${PANEL} [data-icon="${iconOf('HF-20')}"]`)
  // Why: a row's controls are drawn while the pointer is on its name (HF-6).
  const name = await boxOf(page, `${ROW}:nth-child(3) > span`)
  if (name === null) throw new Error('no third row name')
  await page.mouse.move(name.x + 4, name.y + 4)
  await nextPaint(page)
  const rowRight = await page.evaluate((row) => {
    const one = document.querySelectorAll(row)[2]
    return Math.max(...Array.from(one?.querySelectorAll('[data-icon]') ?? []).map((e) => e.getBoundingClientRect().right))
  }, ROW)
  const headGap = (panel?.right ?? 0) - (last?.right ?? 0)
  const rowGap = (panel?.right ?? 0) - rowRight
  test.info().annotations.push({ type: 'measured', description: `S-313 ${RIGHT_GAP_PX}px; panel right ${panel?.right}; head IC-106 right gap ${headGap.toFixed(3)}px; row control right gap ${rowGap.toFixed(3)}px` })
  expect(Number.isFinite(RIGHT_GAP_PX), 'premise: S-313 states a number').toBe(true)
  expect(headGap).toBeCloseTo(RIGHT_GAP_PX, 1)
  expect(rowGap).toBeCloseTo(RIGHT_GAP_PX, 1)
})

// Spec: HF-10
test('DFC-1302: Tab moves the focus through the head entrances in their drawn order, left to right', async () => {
  const order = HEAD.map((one) => one.icon)
  await page.locator(`${PANEL} [data-icon="${order[0]}"]`).focus()
  const seen = [await page.evaluate(() => document.activeElement?.getAttribute('data-icon') ?? '')]
  for (let i = 1; i < order.length; i += 1) {
    await page.keyboard.press('Tab')
    seen.push(await page.evaluate(() => document.activeElement?.getAttribute('data-icon') ?? ''))
  }
  test.info().annotations.push({ type: 'measured', description: `focus after Tab presses: ${seen.join(' > ')}; drawn order ${order.join(' > ')}` })
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
  expect(seen).toEqual(order)
})

// Spec: UF-112, IN-3, EZ-2
test('DFC-1720: the tip of a lower row\'s control sits under that control, not under the first row\'s', async () => {
  test.setTimeout(120_000)
  const rowIndex = 8
  const name = await boxOf(page, `${ROW}:nth-child(${rowIndex + 1}) > span`)
  if (name === null) throw new Error('no ninth row name')
  await page.mouse.move(name.x + 4, name.y + 4)
  await nextPaint(page)
  const control = await page.evaluate(({ row, i }) => {
    const one = document.querySelectorAll(row)[i]
    const entry = Array.from(one?.querySelectorAll('[data-icon]') ?? []).find((e) => {
      const r = e.getBoundingClientRect()
      return r.width > 0 && getComputedStyle(e).visibility === 'visible'
    })
    const r = entry?.getBoundingClientRect()
    return r === undefined ? null : { icon: entry?.getAttribute('data-icon') ?? '', x: r.x, y: r.y, w: r.width, h: r.height, bottom: r.bottom }
  }, { row: ROW, i: rowIndex })
  if (control === null) throw new Error('the ninth row draws no control')
  await page.mouse.move(control.x + control.w / 2, control.y + control.h / 2, { steps: 3 })
  const readTip = (): Promise<{ left: number; top: number } | null> =>
    page.evaluate(() => {
      const layer = document.querySelector('[data-role="Tooltip"]')
      const shown = Array.from(layer?.children ?? []).filter((one) => (one.textContent ?? '').trim() !== '')
      const r = shown[shown.length - 1]?.getBoundingClientRect()
      return r === undefined || r.width === 0 ? null : { left: r.left, top: r.top }
    })
  await expect.poll(readTip, { message: 'the tip comes up', timeout: 10_000 }).not.toBeNull()
  const tip = await readTip()
  test.info().annotations.push({ type: 'measured', description: `row ${rowIndex + 1} ${control.icon} at left ${control.x.toFixed(2)} bottom ${control.bottom.toFixed(2)}; tip left ${tip?.left.toFixed(2)} top ${tip?.top.toFixed(2)}` })
  expect(Math.abs((tip?.top ?? 0) - control.bottom), 'the tip top is the control bottom').toBeLessThan(1)
  expect(Math.abs((tip?.left ?? 0) - control.x), 'the tip left is the control left').toBeLessThan(1)
  await page.mouse.move(VIEWPORT.width / 2, 14)
})

// Spec: FR-042, U-22, S-68
test('DFC-1680: with the task group grid lines on, each schedule-side boundary line continues across the panel from edge to edge', async () => {
  await page.mouse.move(VIEWPORT.width - 2, VIEWPORT.height - 2)
  await settle(page)
  const measured = await page.evaluate(({ tree, panel }) => {
    const p = document.querySelector(panel)?.getBoundingClientRect()
    const rules = Array.from(document.querySelectorAll('[data-role="Schedule Canvas"] svg line[data-figure^="task-group-"][data-figure$="-rule"]'))
      .map((line) => {
        const r = line.getBoundingClientRect()
        return { y: r.y + r.height / 2, x: r.x }
      })
      .filter((one) => p !== undefined && one.y > p.top + 30 && one.y < p.bottom)
    const lines = Array.from(document.querySelector(tree)?.querySelectorAll('*') ?? [])
      .map((node) => node.getBoundingClientRect())
      .filter((r) => r.height > 0 && r.height <= 2 && r.width > 0)
      .map((r) => ({ y: r.y + r.height / 2, left: r.left, right: r.right }))
    return { panelLeft: p?.left ?? 0, panelRight: p?.right ?? 0, rules, lines }
  }, { tree: TREE, panel: PANEL })
  const unmatched = measured.rules.filter((rule) => {
    const line = measured.lines.find((one) => Math.abs(one.y - rule.y) < 0.5)
    return line === undefined || Math.abs(line.left - measured.panelLeft) > 0.5 || Math.abs(line.right - measured.panelRight) > 0.5 || Math.abs(line.right - rule.x) > 0.5
  })
  test.info().annotations.push({ type: 'measured', description: `${measured.rules.length} schedule-side boundary lines beside the panel, ${measured.lines.length} thin panel lines, ${unmatched.length} without a panel line from ${measured.panelLeft} to ${measured.panelRight}` })
  expect(measured.rules.length, 'premise: the schedule side draws boundary lines (S-68 on)').toBeGreaterThan(3)
  expect(unmatched).toEqual([])
})

// Spec: HF-12
test('DFC-1301: with every task group collapsed, the folded count\'s right edge touches the collapse-every entrance\'s left edge', async () => {
  await pressAt(page, `${PANEL} [data-icon="${iconOf('HF-12')}"]`)
  const count = await page.evaluate((panel) => {
    const found = Array.from(document.querySelectorAll(`${panel} [data-folded-task-groups]`)).map((one) => one.getBoundingClientRect()).find((r) => r.width > 0)
    if (found !== undefined) return { right: found.right, how: 'data-folded-task-groups' }
    return null
  }, PANEL)
  const entry = await boxOf(page, `${PANEL} [data-icon="${iconOf('HF-12')}"]`)
  test.info().annotations.push({ type: 'measured', description: `folded count right ${count?.right}; ${iconOf('HF-12')} left ${entry?.x}` })
  expect(count, 'the head shows how many task groups are folded (HF-12)').not.toBeNull()
  expect(Math.abs((count?.right ?? 0) - (entry?.x ?? 0))).toBeLessThan(0.5)
})

// Spec: IMPS-1962, IMPS-1968, IMPS-1969, FR-085
test('DFC-612: a long Latin name in a narrow panel ends in one ellipsis, and the drawing adds no second one', async () => {
  test.setTimeout(120_000)
  const long = 'Integration and verification of the customer facing reporting subsystem'
  const groups = [
    { id: groupId(1), name: long, siblingIndex: 0, style: theme },
    { id: groupId(2), name: 'Second', parentTaskGroupId: groupId(1), siblingIndex: 0, style: theme, showMode: 'shown' },
    { id: groupId(3), name: long + ' at depth two', parentTaskGroupId: groupId(1), siblingIndex: 1, style: theme, showMode: 'shown' },
  ]
  await openByDrop(page, 'press-a7-612.json', documentWith(groups, [taskOf(1, groupId(1)), taskOf(2, groupId(2), 1), taskOf(3, groupId(3), 2)], { taskGroupPanelWidthPx: 150 }))
  const names = await page.evaluate((row) =>
    Array.from(document.querySelectorAll(row)).map((one) => {
      const span = one.querySelector(':scope > span') as HTMLElement | null
      const style = span === null ? null : getComputedStyle(span)
      return { text: span?.textContent ?? '', textOverflow: style?.textOverflow ?? '', overflow: style?.overflowX ?? '', truncated: one.getAttribute('data-truncated') }
    }), ROW)
  test.info().annotations.push({ type: 'measured', description: names.map((n) => `"${n.text}" text-overflow=${n.textOverflow} overflow=${n.overflow} truncated=${n.truncated}`).join('; ') })
  const longOnes = names.filter((n) => n.text.startsWith('Integration'))
  expect(longOnes.length, 'premise: both long names are drawn').toBe(2)
  for (const one of longOnes) {
    expect(one.truncated, 'premise: the name does not fit the panel').toBe('true')
    expect(one.text.endsWith('\u2026'), `"${one.text}" ends in the ellipsis`).toBe(true)
    expect(one.text.split('\u2026').length - 1, `"${one.text}" holds one ellipsis`).toBe(1)
    expect(one.textOverflow, 'the drawing adds no ellipsis of its own').not.toBe('ellipsis')
    expect(one.overflow, 'the rest is hidden').toMatch(/hidden|clip/)
  }
})

// Spec: AT-55, LC-9, GR-20
test('DFC-3851: task groups without a siblingIndex stand last; the top row after opening is the tree\'s first; a grab dropped in place changes nothing', async () => {
  test.setTimeout(120_000)
  const groups = [
    { id: groupId(11), name: 'Without index A', style: theme },
    { id: groupId(12), name: 'Indexed one', siblingIndex: 1, style: theme },
    { id: groupId(13), name: 'Indexed zero', siblingIndex: 0, style: theme },
    { id: groupId(14), name: 'Without index B', style: theme },
  ]
  await openByDrop(page, 'press-a7-3851.json', documentWith(groups, groups.map((g, i) => taskOf(20 + i, g.id, i))))
  const order = await page.evaluate((row) => Array.from(document.querySelectorAll(row)).map((one) => ({ name: one.querySelector(':scope > span')?.textContent ?? '', top: one.getBoundingClientRect().top })), ROW)
  const before = JSON.stringify((await readDocument(page)).scheduleData)
  const grab = await boxOf(page, `${TREE} [data-group-id="${groupId(11)}"] [data-task-group-grab]`)
  if (grab === null) throw new Error('no grab strip on the row')
  const at = { x: grab.x + grab.width / 2, y: grab.y + Math.min(grab.height, 20) / 2 }
  await page.mouse.move(at.x, at.y)
  await page.mouse.down()
  for (const dy of [6, 12, 6, 0]) await page.mouse.move(at.x, at.y + dy)
  await page.mouse.up()
  await settle(page)
  const after = JSON.stringify((await readDocument(page)).scheduleData)
  test.info().annotations.push({ type: 'measured', description: `panel order ${order.map((o) => `${o.name}@${o.top.toFixed(0)}`).join(' / ')}; scheduleData after a grab dropped in place ${before === after ? 'unchanged' : 'changed'}` })
  expect(order.map((o) => o.name)).toEqual(['Indexed zero', 'Indexed one', 'Without index A', 'Without index B'])
  const headBottom = (await boxOf(page, `${PANEL} [data-icon="${iconOf('HF-12')}"]`))?.bottom ?? 0
  expect(order.map((o) => o.top), 'the rows stand top to bottom in the tree order').toEqual([...order.map((o) => o.top)].sort((a, b) => a - b))
  expect(Math.min(...order.map((o) => o.top)), 'no row is scrolled above the view, so the first row of the tree is its top row').toBeGreaterThanOrEqual(headBottom)
  expect(after, 'the drop in place writes nothing').toBe(before)
})

// Spec: TV-11, U-32, HF-10
test('DFC-3853: with the schedule filter on, the panel starts below the band and every head entrance is pressable', async () => {
  test.setTimeout(120_000)
  for (const { icon } of HEAD) expect(await isPressable(page, icon), `${icon} before the filter`).toBe(true)
  await page.keyboard.press(keyOf('SK-24'))
  await settle(page)
  await pressAt(page, `${SEARCH_WINDOW} [data-search-shown-all]`)
  await pressAt(page, `${SEARCH_WINDOW} [data-icon="${FILTER_ENTER}"]`)
  const band = await boxOf(page, FILTER_BAND)
  const panel = await boxOf(page, PANEL)
  const states = await Promise.all(HEAD.map(async ({ icon }) => ({ icon, pressable: await isPressable(page, icon), top: (await boxOf(page, `${PANEL} [data-icon="${icon}"]`))?.y ?? -1 })))
  test.info().annotations.push({ type: 'measured', description: `band bottom ${band?.bottom}; panel top ${panel?.y}; head ${states.map((s) => `${s.icon} top ${s.top} pressable ${s.pressable}`).join(', ')}` })
  expect(band, 'premise: U-67 stands while the filter is on').not.toBeNull()
  expect(panel?.y ?? 0).toBeGreaterThanOrEqual((band?.bottom ?? 0) - 0.5)
  for (const s of states) {
    expect(s.pressable, `${s.icon} is not covered by the band`).toBe(true)
    expect(s.top, `${s.icon} sits below the band`).toBeGreaterThanOrEqual((band?.bottom ?? 0) - 0.5)
  }
  await pressAt(page, `${SEARCH_WINDOW} [data-icon="${FILTER_ENTER}"]`)
  await page.keyboard.press('Escape')
  await settle(page)
})

// Spec: HF-10, S-79, S-533
test('DFC-3857: with the panel width fixed (50, 188, 1700 px), the panel has its size and every head entrance is pressable', async () => {
  test.setTimeout(240_000)
  const seen: string[] = []
  for (const width of [50, 188, 1700]) {
    const groups = [{ id: groupId(31), name: 'Row A', siblingIndex: 0, style: theme }, { id: groupId(32), name: 'Row B', siblingIndex: 1, style: theme }]
    await openByDrop(page, `press-a7-3857-${width}.json`, documentWith(groups, [taskOf(41, groupId(31)), taskOf(42, groupId(32), 1)], { isTaskGroupPanelWidthFixed: true, taskGroupPanelWidthPx: width }))
    const panel = await boxOf(page, PANEL)
    const pressable = await Promise.all(HEAD.map(({ icon }) => isPressable(page, icon)))
    seen.push(`${width}px: panel ${panel?.width.toFixed(1)}x${panel?.height.toFixed(1)}, pressable ${pressable.join('/')}`)
    expect(panel?.width ?? 0, `${width}: the panel has a width`).toBeGreaterThan(0)
    expect(panel?.height ?? 0, `${width}: the panel has a height`).toBeGreaterThan(0)
    expect(pressable, `${width}: every head entrance is pressable`).toEqual(HEAD.map(() => true))
  }
  test.info().annotations.push({ type: 'measured', description: seen.join('; ') })
})

// Why: one top-level row over 40 shown children; the first child holds a hidden child. Scrolling down takes the top
// level row and the folded child off the screen while the tree is still drawn (T-329; IMPS-1981).
const deepDocument = (): string => {
  const root = groupId(100)
  const groups: Record<string, unknown>[] = [{ id: root, name: 'Row Root', siblingIndex: 0, style: theme, showMode: 'shown' }]
  const tasks: Record<string, unknown>[] = []
  for (let n = 0; n < 40; n += 1) {
    groups.push({ id: groupId(200 + n), name: `Row ${n}`, parentTaskGroupId: root, siblingIndex: n, style: theme, showMode: 'shown' })
    tasks.push(taskOf(300 + n, groupId(200 + n), n))
  }
  groups.push({ id: groupId(400), name: 'Folded grandchild', parentTaskGroupId: groupId(200), siblingIndex: 0, style: theme, showMode: 'hidden' })
  tasks.push(taskOf(500, groupId(400), 1))
  return documentWith(groups, tasks)
}

const isRowOnScreen = (page: Page, id: string): Promise<boolean> =>
  page.evaluate(({ tree, id }) => {
    const row = document.querySelector(`${tree} [data-group-id="${id}"]`)
    const panel = document.querySelector(tree)?.getBoundingClientRect()
    const r = row?.getBoundingClientRect()
    return r !== undefined && panel !== undefined && r.height > 0 && r.bottom > panel.top + 2 && r.top < panel.bottom
  }, { tree: TREE, id })

// Spec: HF-10, IMPS-1981, RS-31, T-233
test('DFC-1000: with the folded row scrolled off the screen, open-every stays armed and opens it without RS-31; once all is drawn it is faint and its press writes nothing', async () => {
  test.setTimeout(180_000)
  await openByDrop(page, 'press-a7-1000.json', deepDocument())
  const openEvery = iconOf('HF-10')
  for (let turn = 0; turn < 10 && (await isRowOnScreen(page, groupId(201))); turn += 1) {
    await page.mouse.move(1200, 700)
    await page.mouse.wheel(0, 400)
    await settle(page)
  }
  const premise = { root: await isRowOnScreen(page, groupId(100)), first: await isRowOnScreen(page, groupId(200)), drawnGrandchild: (await page.locator(`${TREE} [data-group-id="${groupId(400)}"]`).count()) > 0 }
  const armedScrolled = await headEnabled(page, openEvery)
  await pressAt(page, `${PANEL} [data-icon="${openEvery}"]`)
  const showMode = (await readDocument(page)).scheduleData.taskGroups.find((g) => g['id'] === groupId(400))?.['showMode']
  const toldAfterOpen = await toldReason(page, 'RS-31')
  const armedAllDrawn = await headEnabled(page, openEvery)
  const groupsBefore = JSON.stringify((await readDocument(page)).scheduleData.taskGroups)
  await pressAt(page, `${PANEL} [data-icon="${openEvery}"]`)
  const toldWhenAllDrawn = await toldReason(page, 'RS-31')
  const writtenWhenAllDrawn = JSON.stringify((await readDocument(page)).scheduleData.taskGroups) !== groupsBefore
  test.info().annotations.push({ type: 'measured', description: `scrolled: root on screen ${premise.root}, folded parent on screen ${premise.first}, grandchild drawn ${premise.drawnGrandchild}; ${openEvery} data-enabled ${armedScrolled}; after the press grandchild showMode ${showMode}, RS-31 told ${toldAfterOpen}; all drawn: data-enabled ${armedAllDrawn}, the faint press wrote ${writtenWhenAllDrawn}, told RS-31 ${toldWhenAllDrawn} (T-233 hides RS-31)` })
  expect(premise.root || premise.first || premise.drawnGrandchild, 'premise: the folded part is off the screen and not drawn').toBe(false)
  expect(armedScrolled, 'open-every is armed').toBe('true')
  expect(showMode, 'the press opened the folded grandchild').not.toBe('hidden')
  expect(toldAfterOpen, 'the press told no RS-31').toBe(false)
  expect(armedAllDrawn, 'with every task group drawn open-every is faint').toBe('false')
  expect(writtenWhenAllDrawn, 'the faint press writes nothing').toBe(false)
  expect(toldWhenAllDrawn, 'T-233 shows no RS-31 for the faint press').toBe(false)
})

// Spec: HF-12, IMPS-1981, IMPS-1108
test('DFC-3856: with the top level row scrolled off the screen, collapse-every stays armed and the press folds', async () => {
  test.setTimeout(120_000)
  const collapseEvery = iconOf('HF-12')
  const rootOnScreen = await isRowOnScreen(page, groupId(100))
  const armed = await headEnabled(page, collapseEvery)
  const before = JSON.stringify((await readDocument(page)).scheduleData.taskGroups.map((g) => g['showMode'] ?? 'automatic'))
  await pressAt(page, `${PANEL} [data-icon="${collapseEvery}"]`)
  const after = JSON.stringify((await readDocument(page)).scheduleData.taskGroups.map((g) => g['showMode'] ?? 'automatic'))
  test.info().annotations.push({ type: 'measured', description: `root on screen ${rootOnScreen}; ${collapseEvery} data-enabled ${armed}; show modes changed by the press ${before !== after}` })
  expect(rootOnScreen, 'premise: the top level row is scrolled away').toBe(false)
  expect(armed).toBe('true')
  expect(after, 'the press folded the task groups').not.toBe(before)
})
