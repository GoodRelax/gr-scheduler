// File: press-a6-tooltips.test: Press (prebeta 2026-12): ledger rows at jissoku-machi pressed on the shipped build dist/index.html. Spec-only.
import { expect, test, type Browser, type Page } from '@playwright/test'
import { join } from 'node:path'
import { bare, specTable } from '../../contract/spec-table'
import { readRepoFile } from '../../spec-files'
import { VIEWPORT, launch, nextPaint, openByDrop, readSample, settle } from '../../use-case/uc-harness'
import { rowOf } from '../sws-case'
import { grsJsonFileOf, heldDocumentOf } from '../../fixtures/grs-json-file-document'

test.describe.configure({ mode: 'serial' })

const numberIn = (cell: string, what: string): number => {
  const found = /-?\d+(?:\.\d+)?/.exec(bare(cell).replace(/`/g, ''))
  const value = Number(found?.[0] ?? '')
  if (!Number.isFinite(value)) throw new Error(`${what} states no number: ${JSON.stringify(cell)}`)
  return value
}
const VALUE = '\u5024'
const DEFAULT = '\u65e2\u5b9a'
const DEFAULT_VALUE = '\u65e2\u5b9a\u5024'
const LIGHT = '\u660e\u308b\u3044\u30c6\u30fc\u30de'
const DARK = '\u6697\u3044\u30c6\u30fc\u30de'
const EN_NAME = '\u78ba\u5b9a\u540d\uff08\u82f1\uff09'

// Spec: S-124, S-439, T-212, S-339, S-460, S-621, S-622, T-206, S-308, T-201, S-146, S-149, T-236
const S_124_MS = numberIn(rowOf(specTable('T-212'), 'S-124').by[VALUE] ?? '', 'S-124')
const S_439_MS = numberIn(rowOf(specTable('T-212'), 'S-439').by[VALUE] ?? '', 'S-439')
const S_339_PX = numberIn(rowOf(specTable('T-206'), 'S-339').by[DEFAULT] ?? '', 'S-339')
const S_460_PX = numberIn(rowOf(specTable('T-206'), 'S-460').by[DEFAULT] ?? '', 'S-460')
const S_621_EM = numberIn(rowOf(specTable('T-206'), 'S-621').by[DEFAULT] ?? '', 'S-621')
const S_622_LINES = numberIn(rowOf(specTable('T-206'), 'S-622').by[DEFAULT] ?? '', 'S-622')
const S_308_OPACITY = numberIn(rowOf(specTable('T-201'), 'S-308').by[DEFAULT_VALUE] ?? '', 'S-308')
const colorCell = (id: string, column: string): string => bare(rowOf(specTable('T-236'), id).by[column] ?? '').replace(/`/g, '').trim()
const TOOLTIP = `[data-role="${bare(rowOf(specTable('T-103'), 'U-53').by[EN_NAME] ?? '')}"]`

// Spec: FR-038
type Said = { readonly ja: string; readonly en: string }
const WORDS = JSON.parse(readRepoFile(join(process.cwd(), 'docs', 'spec', '_source', 'display-words.json'), 'utf8')) as {
  readonly icons: readonly { readonly specTableRowId: string; readonly hint?: Said }[]
  readonly hintLines: readonly { readonly specTableRowId: string; readonly text: Said }[]
  readonly delayReportColumns: readonly { readonly specTableRowId: string; readonly text: Said }[]
  readonly delayReportStatuses: readonly { readonly specTableRowId: string; readonly text: Said }[]
  readonly progressStatuses: readonly { readonly specTableRowId: string; readonly text: Said }[]
  readonly properties: readonly { readonly specTableRowId: string; readonly label: Said }[]
  readonly weekdays: readonly { readonly weekday: string; readonly text: Said }[]
}
const wordOf = (list: readonly { readonly specTableRowId: string; readonly text: Said }[], id: string): string => {
  const found = list.find((one) => one.specTableRowId === id)
  if (found === undefined) throw new Error(`the dictionary has no ${id}`)
  return found.text.en
}
const PLAN = wordOf(WORDS.hintLines, 'TL-5')
const ACTUAL = wordOf(WORDS.hintLines, 'TL-6')
const ASSIGNEE = wordOf(WORDS.delayReportColumns, 'DT-2')
const PERCENT = wordOf(WORDS.delayReportColumns, 'DT-3')
const DEADLINE = WORDS.properties.find((one) => one.specTableRowId === 'PR-10')?.label.en ?? ''
const STATUS_WORDS: readonly string[] = [...WORDS.progressStatuses, ...WORDS.delayReportStatuses].map((one) => one.text.en)
const WEEKDAY_ORDER = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']

// Spec: TL-10, TL-11, TX-2
const dayOf = (iso: string): string => {
  const at = new Date(iso.slice(0, 10) + 'T00:00:00Z')
  const weekday = WORDS.weekdays.find((one) => one.weekday === WEEKDAY_ORDER[at.getUTCDay()])?.text.en ?? '?'
  return `${iso.slice(0, 4)}/${iso.slice(5, 7)}/${iso.slice(8, 10)} (${weekday})`
}
const dayTimeOf = (iso: string): string => `${dayOf(iso)} ${iso.slice(11, 16)}`

const D = (day: string, time = '08:00'): string => `2026-06-${day}T${time}:00`
const ALPHA = { start: D('01'), finish: D('12', '17:00'), actualStart: D('03'), actualStop: D('05', '17:00'), deadline: D('19', '17:00') }
const BETA = { start: D('08'), finish: D('25', '17:00') }
const BETA_BASELINE = { name: 'Beta baseline', start: D('01'), finish: D('18', '17:00') }
const GATE = { start: D('15', '17:00'), actualStart: D('16', '17:00') }
const DONE = { start: D('01'), finish: D('04', '17:00'), actualStart: D('02'), actualFinish: D('05', '17:00') }
const NOTE_LINES = 15

// Why: one small GRS JSON that holds every case of the batch, opened like a user opens a file (a drop).
const pressDocument = (options: { readonly time: boolean }): string => {
  const sample = heldDocumentOf(JSON.parse(readSample('Three-Year Product Plan.json'))) as Record<string, any>
  const style = { taskShape: 'rectangle', fill: { color: { type: 'theme' }, opacityPercent: 100 }, stroke: { color: { type: 'theme' }, opacityPercent: 100, widthPx: 1 } }
  const groups: Record<string, unknown>[] = []
  const tasks: Record<string, unknown>[] = []
  const add = (uid: number, name: string, rest: Record<string, unknown>): void => {
    const id = `00000000-0000-4000-8000-0000000000${String(uid).padStart(2, '0')}`
    groups.push({ id, name: `Group ${uid}`, siblingIndex: groups.length, style: { color: { type: 'theme' } } })
    const shape = rest['milestone'] === true ? { milestoneShape: 'diamond', fill: style.fill, stroke: style.stroke } : style
    tasks.push({ uid, name, milestone: false, ...rest, siblingIndex: 0, grs: { style: shape, taskGroupId: id } })
  }
  add(1, 'Alpha task', { ...ALPHA, notes: 'First note line\nSecond note line' })
  add(2, 'Beta task', { ...BETA })
  add(3, 'Gate review', { start: GATE.start, finish: GATE.start, milestone: true, actualStart: GATE.actualStart, actualFinish: GATE.actualStart })
  add(4, 'Paused task', { start: D('01'), finish: D('26', '17:00'), actualStart: D('01'), actualStop: D('05', '17:00'), isSuspended: true, plannedResume: D('15') })
  add(5, 'Paused undated', { start: D('01'), finish: D('26', '17:00'), actualStart: D('01'), actualStop: D('05', '17:00'), isSuspended: true })
  add(6, 'Long notes task', { start: D('01'), finish: D('10', '17:00'), notes: Array.from({ length: NOTE_LINES }, (_, i) => `Note line ${i + 1}`).join('\n') })
  add(7, 'Done task', { ...DONE })
  const settings = JSON.parse(JSON.stringify(sample['documentSettings'])) as Record<string, any>
  settings['scheduleCanvasElements']['isBaselineOutlineVisible'] = true
  if (options.time) {
    settings['isTimeOfDayVisible'] = true
    settings['scheduleCanvasElements']['isPlanDatesVisible'] = true
  }
  const data = sample['scheduleData'] as Record<string, any>
  return JSON.stringify(grsJsonFileOf({
    grsJsonVersion: sample['grsJsonVersion'],
    documentSettings: settings,
    scheduleData: {
      scheduleDataTimeZone: { utcOffset: '+00:00' },
      sourceFormat: 'grs',
      project: { ...data['project'], title: 'Press A6', startDate: D('01'), statusDate: D('10', '17:00') },
      calendars: data['calendars'],
      tasks,
      resources: [
        { uid: 101, name: 'Sato Aiko', type: 1, isCostResource: false },
        { uid: 102, name: 'Suzuki Taro', type: 1, isCostResource: false },
      ],
      assignments: [
        { uid: 201, taskUid: 1, resourceUid: 101 },
        { uid: 202, taskUid: 1, resourceUid: 102 },
      ],
      taskGroups: groups,
      baselineTasks: [{ uid: 2, ...BETA_BASELINE }],
    },
  }))
}

type Rect = { left: number; top: number; right: number; bottom: number }
type Part = { text: string; left: number; right: number }
type Shown = {
  anchor: string
  text: string
  lines: string[]
  rect: Rect
  color: string
  background: string
  border: string
  fontPx: number
  rows: { height: number; parts: Part[]; maxWidth: string }[]
}

const shownNow = (page: Page): Promise<Shown | null> =>
  page.evaluate((tooltip) => {
    const layer = document.querySelector(tooltip)
    const boxes = layer === null ? [] : [...layer.children].filter((one) => (one.textContent ?? '').trim() !== '')
    const box = boxes[boxes.length - 1] as HTMLElement | undefined
    if (box === undefined) return null
    const r = box.getBoundingClientRect()
    const style = getComputedStyle(box)
    const partsOf = (row: Element): { text: string; left: number; right: number }[] =>
      [...row.querySelectorAll('span')]
        .filter((one) => one.children.length === 0)
        .map((one) => {
          const b = one.getBoundingClientRect()
          return { text: one.textContent ?? '', left: b.left, right: b.right }
        })
    return {
      anchor: box.getAttribute('data-anchor') ?? '',
      text: box.innerText,
      lines: box.innerText.split('\n').map((one) => one.replace(/\s+$/, '')),
      rect: { left: r.left, top: r.top, right: r.right, bottom: r.bottom },
      color: style.color,
      background: style.backgroundColor,
      border: style.borderTopColor,
      fontPx: parseFloat(style.fontSize),
      rows: [...box.children].map((row) => ({ height: row.getBoundingClientRect().height, parts: partsOf(row), maxWidth: getComputedStyle(row).maxWidth })),
    }
  }, TOOLTIP)

// Why: past a wait the box still needs a frame or two to be drawn and read back.
const SHOW_ALLOWANCE_MS = 1_500
const ONE_FRAME_MS = 17
const SUBPIXEL = 0.5

let page: Page
let quiet = { x: 2, y: VIEWPORT.height - 2 }

// Why: a corner where nothing raises a description; resting there between cases resets every hint target.
const goQuiet = async (): Promise<void> => {
  await page.mouse.move(quiet.x, quiet.y)
  await expect.poll(async () => (await shownNow(page))?.anchor ?? '', { timeout: SHOW_ALLOWANCE_MS }).toBe('')
}

const restOn = async (at: { x: number; y: number }, anchor: string): Promise<Shown> => {
  await goQuiet()
  await page.mouse.move(at.x, at.y)
  await expect
    .poll(async () => (await shownNow(page))?.anchor ?? '', { timeout: Math.max(S_124_MS, S_439_MS) + SHOW_ALLOWANCE_MS, message: `a description of ${anchor}` })
    .toBe(anchor)
  const shown = await shownNow(page)
  if (shown === null) throw new Error(`premise: ${anchor} shows a description`)
  return shown
}

const figureRect = async (figure: string): Promise<Rect> => {
  const found = await page.evaluate((f) => {
    const all = [...document.querySelectorAll(`[data-figure="${f}"]`)].map((one) => one.getBoundingClientRect()).filter((r) => r.width > 0 || r.height > 0)
    if (all.length === 0) return null
    return { left: Math.min(...all.map((r) => r.left)), top: Math.min(...all.map((r) => r.top)), right: Math.max(...all.map((r) => r.right)), bottom: Math.max(...all.map((r) => r.bottom)) }
  }, figure)
  if (found === null) throw new Error(`premise: the figure ${figure} is drawn`)
  return found
}

// Why: a point on the plan bar clear of the marker and the name label, which sit near its start.
const onBar = async (uid: number, fromRight = 20): Promise<{ x: number; y: number }> => {
  const bar = await figureRect(`task-${uid}-plan`)
  return { x: bar.right - fromRight, y: (bar.top + bar.bottom) / 2 }
}

const openPressDocument = async (time: boolean): Promise<void> => {
  await openByDrop(page, time ? 'press-a6-time.grs.json' : 'press-a6.grs.json', pressDocument({ time }))
  await expect(page.locator('[data-figure="task-1-plan"]').first(), 'premise: the pressed document is open').toBeAttached()
  await settle(page)
}

const rgbOf = (css: string): number[] => (/rgba?\(([^)]+)\)/.exec(css)?.[1] ?? '').split(',').map((one) => Number(one.trim()))
const hexToRgb = (hex: string): number[] => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16))
const hslOf = (rgb: readonly number[]): { h: number; s: number; l: number } => {
  const [r, g, b] = rgb.map((one) => one / 255) as [number, number, number]
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  const d = max - min
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1))
  let h = 0
  if (d !== 0) h = max === r ? 60 * (((g - b) / d) % 6) : max === g ? 60 * ((b - r) / d + 2) : 60 * ((r - g) / d + 4)
  return { h: (h + 360) % 360, s: s * 100, l: l * 100 }
}
const hslCell = (cell: string): { s: number; l: number } => {
  const found = /hsl\(H\s+(\d+)%\s+(\d+)%\)/.exec(cell)
  if (found === null) throw new Error(`not an hsl(H s% l%) cell: ${cell}`)
  return { s: Number(found[1]), l: Number(found[2]) }
}

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage({ viewport: VIEWPORT, locale: 'en-US' })
  await launch(page)
  await openPressDocument(false)
  // Why: the Command Palette floats over the right end of the bars; hidden (SK-14) it covers none of them.
  await page.mouse.move(VIEWPORT.width / 2, VIEWPORT.height / 2)
  await page.keyboard.press('p')
  await settle(page)
  quiet = { x: 2, y: VIEWPORT.height - 2 }
})
test.afterAll(async () => {
  await page.close()
})

// Spec: EZ-6, T-348, TL-1, TL-4, TL-9, TL-14
test('DFC-1338: a task description reads name, plan, actual, assignee, percent, notes, deadline in that order, and an empty line takes no room', async () => {
  const alpha = await restOn(await onBar(1), 'task 1')
  const expected = [
    'Alpha task',
    `${PLAN}: ${dayOf(ALPHA.start)} - ${dayOf(ALPHA.finish)}`,
    `${ACTUAL}: ${dayOf(ALPHA.actualStart)} -`,
    `${ASSIGNEE}: Sato Aiko, Suzuki Taro`,
  ]
  expect(alpha.lines.slice(0, 4), 'TL-1: name, plan, actual (unfinished stops at -, TL-6), assignee').toEqual(expected)
  expect(alpha.lines[4] ?? '', 'TL-1: the percent line comes fifth (TL-8)').toMatch(new RegExp(`^${PERCENT.replace(/[%]/g, '%')}: \\d+% \\(.+\\)$`))
  expect(alpha.lines.slice(5, 7), 'TL-1 / TL-14: the notes come right under the percent line').toEqual(['First note line', 'Second note line'])
  expect(alpha.lines[7], 'TL-1 / TL-9: the deadline line').toBe(`${DEADLINE}: ${dayOf(ALPHA.deadline)}`)
  const beta = await restOn(await onBar(2), 'task 2')
  const unwanted = [ACTUAL, ASSIGNEE, PERCENT, DEADLINE].map((word) => `${word}:`)
  expect(beta.lines.slice(0, 2), 'TL-1: a task not started shows name and plan').toEqual(['Beta task', `${PLAN}: ${dayOf(BETA.start)} - ${dayOf(BETA.finish)}`])
  for (const line of beta.lines) for (const word of unwanted) expect(line.startsWith(word), `TL-1: no empty ${word} line (${line})`).toBe(false)
  expect(beta.rect.bottom - beta.rect.top, 'TL-1: the lines not shown leave no room').toBeLessThan(alpha.rect.bottom - alpha.rect.top)
  test.info().annotations.push({ type: 'measured', description: `Alpha: ${JSON.stringify(alpha.lines)}; Beta: ${JSON.stringify(beta.lines)}; heights ${(alpha.rect.bottom - alpha.rect.top).toFixed(1)} / ${(beta.rect.bottom - beta.rect.top).toFixed(1)} px` })
})

// Spec: TL-7, TL-8, DT-2, DT-3, S-513
test('DFC-2037: the assignee line and the percent line carry their words, Assignee: and % Complete:, the percent with its state word', async () => {
  const alpha = await restOn(await onBar(1), 'task 1')
  const assignee = alpha.lines.find((line) => line.startsWith(`${ASSIGNEE}:`)) ?? ''
  const percent = alpha.lines.find((line) => line.startsWith(`${PERCENT}:`)) ?? ''
  expect(assignee, 'TL-7').toBe(`${ASSIGNEE}: Sato Aiko, Suzuki Taro`)
  const found = /^.+: (\d+)% \((.+)\)$/.exec(percent)
  expect(found, `TL-8: ${JSON.stringify(percent)}`).not.toBeNull()
  expect(STATUS_WORDS, `TL-8: the state word is a SQ-5 word (${found?.[2]})`).toContain(found?.[2] ?? '')
  test.info().annotations.push({ type: 'measured', description: `${JSON.stringify(assignee)} / ${JSON.stringify(percent)}` })
})

// Spec: TL-5, TL-6
test('DFC-1356: a milestone description gives its plan and its actual as one date each', async () => {
  const gate = await figureRect('task-3-plan')
  const shown = await restOn({ x: (gate.left + gate.right) / 2, y: (gate.top + gate.bottom) / 2 }, 'task 3')
  expect(shown.lines, 'TL-5 / TL-6').toContain(`${PLAN}: ${dayOf(GATE.start)}`)
  expect(shown.lines, 'TL-6').toContain(`${ACTUAL}: ${dayOf(GATE.actualStart)}`)
  for (const line of shown.lines) expect(line.includes(' - '), `no span on a milestone: ${line}`).toBe(false)
  test.info().annotations.push({ type: 'measured', description: JSON.stringify(shown.lines) })
})

// Spec: TL-10, TL-11
test('DFC-1344: the description writes each date as yyyy/mm/dd and its weekday in the screen language', async () => {
  const shown = await restOn(await onBar(1), 'task 1')
  const plan = shown.lines[1] ?? ''
  expect(plan, 'TL-10 / TL-11').toBe(`${PLAN}: ${dayOf(ALPHA.start)} - ${dayOf(ALPHA.finish)}`)
  expect(plan, 'TL-10: two-digit month and day').toMatch(/^.+: \d{4}\/\d{2}\/\d{2} \([A-Za-z]{3}\) - \d{4}\/\d{2}\/\d{2} \([A-Za-z]{3}\)$/)
  test.info().annotations.push({ type: 'measured', description: JSON.stringify(plan) })
})

// Spec: TL-13, TL-10
test('DFC-3191: the parts of the plan and actual dates line up across rows though (Thu) and (Fri) differ in width', async () => {
  const shown = await restOn(await onBar(7), 'task 7')
  const rowOfWord = (word: string): Part[] => shown.rows.find((row) => (row.parts[0]?.text ?? '').startsWith(`${word}:`))?.parts ?? []
  const plan = rowOfWord(PLAN)
  const actual = rowOfWord(ACTUAL)
  expect(plan.map((one) => one.text).join(''), 'premise: plan row').toBe(`${PLAN}: ${dayOf(DONE.start)} - ${dayOf(DONE.finish)}`)
  expect(actual.map((one) => one.text).join(''), 'premise: actual row').toBe(`${ACTUAL}: ${dayOf(DONE.actualStart)} - ${dayOf(DONE.actualFinish)}`)
  expect(plan.length, 'TL-13: label and five parts').toBe(actual.length)
  const lefts = plan.map((one, at) => [one.left, actual[at]?.left ?? Number.NaN])
  for (const [at, pair] of lefts.entries()) expect(Math.abs((pair[0] ?? 0) - (pair[1] ?? 0)), `TL-13: part ${at} starts at the same x (${pair.map((n) => n?.toFixed(2)).join(' / ')})`).toBeLessThanOrEqual(SUBPIXEL)
  test.info().annotations.push({ type: 'measured', description: `plan parts ${JSON.stringify(plan.map((one) => [one.text, one.left.toFixed(1)]))}; actual parts ${JSON.stringify(actual.map((one) => [one.text, one.left.toFixed(1)]))}` })
})

// Spec: IN-7, S-460, IN-3
test('DFC-1340: a task description sits S-460 below the pointer at the pointer x, not over the cursor', async () => {
  const at = await onBar(1)
  const shown = await restOn(at, 'task 1')
  expect(Math.abs(shown.rect.left - at.x), `IN-7: left ${shown.rect.left} at the pointer x ${at.x}`).toBeLessThanOrEqual(SUBPIXEL)
  expect(Math.abs(shown.rect.top - (at.y + S_460_PX)), `IN-7: top ${shown.rect.top} is S-460 ${S_460_PX} below ${at.y}`).toBeLessThanOrEqual(SUBPIXEL)
  test.info().annotations.push({ type: 'measured', description: `pointer (${at.x.toFixed(1)}, ${at.y.toFixed(1)}), box left ${shown.rect.left.toFixed(1)} top ${shown.rect.top.toFixed(1)}; S-460 ${S_460_PX}px` })
})

// Spec: IN-7, S-339
test('DFC-1339: near the right edge the task description flips to the left of the pointer and stays inside the window', async () => {
  const bar = await figureRect('task-4-plan')
  const at = { x: Math.min(bar.right, VIEWPORT.width) - 6, y: (bar.top + bar.bottom) / 2 }
  const shown = await restOn(at, 'task 4')
  const width = shown.rect.right - shown.rect.left
  expect(at.x + width, 'premise: put at the pointer the box would cross the right margin').toBeGreaterThan(VIEWPORT.width - S_339_PX)
  expect(Math.abs(shown.rect.right - at.x), `IN-7: right ${shown.rect.right} at the pointer x ${at.x}`).toBeLessThanOrEqual(SUBPIXEL)
  expect(shown.rect.left, 'IN-7: left stays S-339 inside').toBeGreaterThanOrEqual(S_339_PX - SUBPIXEL)
  test.info().annotations.push({ type: 'measured', description: `pointer x ${at.x.toFixed(1)}, box ${shown.rect.left.toFixed(1)}..${shown.rect.right.toFixed(1)} (width ${width.toFixed(1)}), window ${VIEWPORT.width}` })
})

// Spec: TL-2, GR-26, DA-6
test('DFC-1342: resting on the deadline arrow tells "Deadline yyyy/mm/dd (weekday) : task name"', async () => {
  const mark = await figureRect('task-1-deadline')
  const shown = await restOn({ x: (mark.left + mark.right) / 2, y: (mark.top + mark.bottom) / 2 }, 'deadline 1')
  expect(shown.lines, 'TL-2').toEqual([`${DEADLINE} ${dayOf(ALPHA.deadline)} : Alpha task`])
  test.info().annotations.push({ type: 'measured', description: JSON.stringify(shown.lines) })
})

// Spec: TL-3, GR-27, BL-5, S-148
test('DFC-1355: resting on the baseline outline tells its name and plan in the quiet ink S-148', async () => {
  const outline = await figureRect('task-2-baseline')
  const live = await figureRect('task-2-plan')
  expect(outline.left + 20, 'premise: the outline reaches left of the live bar').toBeLessThan(live.left)
  const shown = await restOn({ x: (outline.left + live.left) / 2, y: (outline.top + outline.bottom) / 2 }, 'baseline 2')
  expect(shown.lines, 'TL-3').toEqual([BETA_BASELINE.name, `${PLAN}: ${dayOf(BETA_BASELINE.start)} - ${dayOf(BETA_BASELINE.finish)}`])
  expect(rgbOf(shown.color), 'TL-3: S-148 light').toEqual(hexToRgb(colorCell('S-148', LIGHT)))
  test.info().annotations.push({ type: 'measured', description: `${JSON.stringify(shown.lines)}, color ${shown.color}` })
})

// Spec: EZ-6, S-439
test('DFC-1341 DFC-1363: the task description waits S-439 from the stop, not the icon wait S-124', async () => {
  const at = await onBar(2)
  await goQuiet()
  await page.evaluate((tooltip) => {
    const log = { stop: 0, shown: 0 }
    ;(window as unknown as Record<string, unknown>)['__a6Wait'] = log
    window.addEventListener('pointermove', (event) => (log.stop = event.timeStamp), { capture: true })
    new MutationObserver(() => {
      if (log.shown === 0 && document.querySelector(`${tooltip} [data-anchor^="task "]`) !== null) log.shown = performance.now()
    }).observe(document.body, { subtree: true, childList: true, attributes: true })
  }, TOOLTIP)
  await page.mouse.move(at.x, at.y)
  await expect.poll(() => page.evaluate(() => (window as any).__a6Wait.shown as number), { timeout: S_439_MS + SHOW_ALLOWANCE_MS }).toBeGreaterThan(0)
  const log = (await page.evaluate(() => (window as any).__a6Wait)) as { stop: number; shown: number }
  const waited = log.shown - log.stop
  expect(S_439_MS, 'premise: S-439 and S-124 are two values').not.toBe(S_124_MS)
  expect(waited, `EZ-6: shown ${waited.toFixed(0)} ms after the stop, S-439 ${S_439_MS}`).toBeGreaterThanOrEqual(S_439_MS - ONE_FRAME_MS)
  expect(waited, `EZ-6: shown ${waited.toFixed(0)} ms after the stop`).toBeLessThanOrEqual(S_439_MS + SHOW_ALLOWANCE_MS)
  test.info().annotations.push({ type: 'measured', description: `task hint shown ${waited.toFixed(0)} ms after the pointer stopped; S-439 ${S_439_MS} ms, S-124 ${S_124_MS} ms` })
})

// Spec: S-439, TL-1, TL-8, TL-13, TL-14, S-621, S-622
test('DFC-3190: the task description comes at S-439, its labels right-aligned in one column, the percent with its state, the notes capped at S-621 wide and S-622 lines', async () => {
  const at = await onBar(1)
  await goQuiet()
  const stopped = await page.evaluate(() => performance.now())
  await page.mouse.move(at.x, at.y)
  await expect.poll(async () => (await shownNow(page))?.anchor ?? '', { timeout: S_439_MS + SHOW_ALLOWANCE_MS }).toBe('task 1')
  const waited = (await page.evaluate(() => performance.now())) - stopped
  expect(waited, `S-439: shown within ${waited.toFixed(0)} ms`).toBeGreaterThanOrEqual(S_439_MS - ONE_FRAME_MS)
  const alpha = await shownNow(page)
  if (alpha === null) throw new Error('premise: shown')
  const labelled = alpha.rows.filter((row) => /^[^:]+: $/.test(row.parts[0]?.text ?? ''))
  expect(labelled.length, 'premise: the labelled rows').toBeGreaterThanOrEqual(4)
  const labelRights = labelled.map((row) => row.parts[0]?.right ?? 0)
  const valueLefts = labelled.map((row) => row.parts[1]?.left ?? 0)
  for (const right of labelRights) expect(Math.abs(right - (labelRights[0] ?? 0)), `TL-13: the label column ends at one x (${labelRights.map((n) => n.toFixed(2)).join(' ')})`).toBeLessThanOrEqual(SUBPIXEL)
  for (const left of valueLefts) expect(Math.abs(left - (valueLefts[0] ?? 0)), `TL-13: the values start at one x (${valueLefts.map((n) => n.toFixed(2)).join(' ')})`).toBeLessThanOrEqual(SUBPIXEL)
  const percentAt = alpha.lines.findIndex((line) => line.startsWith(`${PERCENT}:`))
  expect(alpha.lines[percentAt] ?? '', 'TL-8: the state in parentheses').toMatch(/^.+: \d+% \(.+\)$/)
  expect(alpha.lines.slice(percentAt + 1, percentAt + 3), 'TL-14: notes right under the percent line, split at the line breaks').toEqual(['First note line', 'Second note line'])
  const long = await restOn(await onBar(6), 'task 6')
  const nameRow = long.rows[0]
  const notesRow = long.rows.find((row) => row.parts.length === 0 && row.height > (nameRow?.height ?? 0) * 1.5)
  expect(notesRow, 'premise: the notes row of the long task').toBeDefined()
  const linesShown = (notesRow?.height ?? 0) / (nameRow?.height ?? 1)
  expect(Math.round(linesShown), `S-622: the notes stop at ${S_622_LINES} lines of ${NOTE_LINES}`).toBe(S_622_LINES)
  expect(parseFloat(notesRow?.maxWidth ?? ''), 'S-621: the notes wrap at 40 em').toBeCloseTo(S_621_EM * long.fontPx, 0)
  test.info().annotations.push({
    type: 'measured',
    description: `shown ${waited.toFixed(0)} ms after the stop (S-439 ${S_439_MS}); label rights ${labelRights.map((n) => n.toFixed(1)).join('/')}, value lefts ${valueLefts.map((n) => n.toFixed(1)).join('/')}; ${JSON.stringify(alpha.lines[percentAt])}; 15-line notes drawn ${linesShown.toFixed(2)} lines high, max-width ${notesRow?.maxWidth} at ${long.fontPx}px (the ellipsis is painted by the browser and was not read)`,
  })
})

// Spec: IN-7, S-146, S-147, S-149, T-236
test('DFC-1655: the tooltip ground, ink and rule are S-146, S-147 and S-149, in the light and in the dark theme, the rule on the theme hue', async ({ browser }) => {
  const alpha = await restOn(await onBar(1), 'task 1')
  expect(rgbOf(alpha.background), 'S-146 light').toEqual(hexToRgb(colorCell('S-146', LIGHT)))
  expect(rgbOf(alpha.color), 'S-147 light').toEqual(hexToRgb(colorCell('S-147', LIGHT)))
  const lightRule = hslOf(rgbOf(alpha.border))
  const wantLight = hslCell(colorCell('S-149', LIGHT))
  expect(Math.abs(lightRule.s - wantLight.s), `S-149 light saturation ${lightRule.s.toFixed(1)}`).toBeLessThanOrEqual(1.5)
  expect(Math.abs(lightRule.l - wantLight.l), `S-149 light lightness ${lightRule.l.toFixed(1)}`).toBeLessThanOrEqual(1)
  const dark = await darkTooltip(browser)
  const ground = hslOf(rgbOf(dark.background))
  const rule = hslOf(rgbOf(dark.border))
  const wantGround = hslCell(colorCell('S-146', DARK))
  const wantRule = hslCell(colorCell('S-149', DARK))
  expect(Math.abs(ground.l - wantGround.l), `S-146 dark lightness ${ground.l.toFixed(1)}`).toBeLessThanOrEqual(1)
  expect(Math.abs(rule.l - wantRule.l), `S-149 dark lightness ${rule.l.toFixed(1)}`).toBeLessThanOrEqual(1)
  expect(rgbOf(dark.color), 'S-147 dark').toEqual(hexToRgb(colorCell('S-147', DARK)))
  expect(Math.abs(ground.h - rule.h), `the ground and the rule share the theme hue (${ground.h.toFixed(0)} / ${rule.h.toFixed(0)})`).toBeLessThanOrEqual(6)
  expect(Math.abs(lightRule.h - rule.h), `the light rule follows the same hue (${lightRule.h.toFixed(0)} / ${rule.h.toFixed(0)})`).toBeLessThanOrEqual(6)
  test.info().annotations.push({ type: 'measured', description: `light: ground ${alpha.background}, ink ${alpha.color}, rule ${alpha.border}; dark: ground ${dark.background}, ink ${dark.color}, rule ${dark.border}` })
})

const darkTooltip = async (browser: Browser): Promise<Shown> => {
  const other = await browser.newPage({ viewport: VIEWPORT, locale: 'en-US', colorScheme: 'dark' })
  try {
    await launch(other)
    const bar = await other.evaluate(() => {
      const one = [...document.querySelectorAll('[data-figure$="-plan"]')]
        .map((e) => e.getBoundingClientRect())
        .find((r) => r.width > 80 && r.left > 300 && r.right < window.innerWidth - 300 && r.top > 120 && r.bottom < window.innerHeight - 120)
      return one === undefined ? null : { x: one.right - 20, y: one.top + one.height / 2 }
    })
    if (bar === null) throw new Error('premise: a bar of the template to rest on')
    await other.mouse.move(2, VIEWPORT.height - 2)
    await nextPaint(other)
    await other.mouse.move(bar.x, bar.y)
    const swap = page
    page = other
    try {
      await expect.poll(async () => (await shownNow(other))?.anchor ?? '', { timeout: S_439_MS + SHOW_ALLOWANCE_MS }).toMatch(/^task /)
      const shown = await shownNow(other)
      if (shown === null) throw new Error('premise: a dark description')
      return shown
    } finally {
      page = swap
    }
  } finally {
    await other.close()
  }
}

// Spec: S-308, S-310, S-161, LF-13
test('DFC-725: the resume mark of an undated suspension is drawn at S-308 opacity, a dated one at full, both in the marker ink', async () => {
  const marks = await page.evaluate(() => {
    const read = (uid: number): { opacity: number; stroke: string; markerInk: string } | null => {
      const all = [...document.querySelectorAll(`[data-figure="task-${uid}-resume"]`)]
      if (all.length === 0) return null
      let opacity = 1
      for (let at: Element | null = all[0] ?? null; at !== null && at.tagName.toLowerCase() !== 'svg'; at = at.parentElement) {
        const own = at.getAttribute('opacity')
        if (own !== null) opacity *= Number(own)
      }
      const line = all.find((one) => one.tagName.toLowerCase() === 'polyline')
      const markerLine = document.querySelector(`[data-figure="task-${uid}-marker"]:not(circle)`)
      return { opacity, stroke: line?.getAttribute('stroke') ?? '', markerInk: markerLine?.getAttribute('stroke') ?? '' }
    }
    return { dated: read(4), undated: read(5) }
  })
  expect(marks.dated, 'premise: the dated resume mark is drawn').not.toBeNull()
  expect(marks.undated, 'premise: the undated resume mark is drawn').not.toBeNull()
  expect(marks.dated?.opacity, 'LF-13: a dated resume mark keeps its opacity').toBe(1)
  expect(marks.undated?.opacity, 'LF-13 / S-308').toBeCloseTo(S_308_OPACITY, 3)
  expect(marks.undated?.stroke, 'S-310: the color of the marker symbol (S-161)').toBe(marks.undated?.markerInk)
  expect(marks.dated?.stroke.toLowerCase(), 'S-310 = S-161 light').toBe(bare(rowOf(specTable('T-236'), 'S-161').by[LIGHT] ?? '').replace(/`/g, '').toLowerCase())
  test.info().annotations.push({ type: 'measured', description: `dated resume mark opacity ${marks.dated?.opacity} stroke ${marks.dated?.stroke}; undated opacity ${marks.undated?.opacity} stroke ${marks.undated?.stroke}, marker ink ${marks.undated?.markerInk}` })
})

// Spec: IN-3, T-280, FR-037
test('DFC-692: a hint put away with Esc stays away while the pointer moves on the same icon or scrollbar, and comes back on a new target', async () => {
  const icon = await page.locator('[data-role="App Header"] [data-icon="IC-10"]').boundingBox()
  const bar = await page.locator('[data-role="Scrollbars"][data-axis="vertical"]').boundingBox()
  if (icon === null || bar === null) throw new Error('premise: IC-10 and the vertical scrollbar are on the screen')
  const center = { x: icon.x + icon.width / 2, y: icon.y + icon.height / 2 }
  await goQuiet()
  const rungsAbove = await page.evaluate(() => document.querySelector('[data-role="Notification Area"]')?.textContent?.trim() ?? '')
  // Step: spend the IN-4 rungs above the shown hint (a standing notification, a selection) before the case
  for (let at = 0; at < 5; at += 1) await page.keyboard.press('Escape')
  await settle(page)
  await restOn(center, 'icon IC-10')
  await page.keyboard.press('Escape')
  await expect.poll(async () => (await shownNow(page))?.anchor ?? '', { timeout: SHOW_ALLOWANCE_MS, message: 'IN-3: Esc puts the hint away' }).toBe('')
  const seen: string[] = []
  for (let step = 0; step < 8; step += 1) {
    await page.mouse.move(center.x + (step % 2 === 0 ? 2 : -2), center.y)
    // Why: T-280 -- elapsed time is what this case tests: the moves span well past S-124.
    await page.waitForTimeout(S_124_MS / 2)
    seen.push((await shownNow(page))?.anchor ?? '')
  }
  expect(seen.filter((one) => one !== ''), 'T-280: no hintTargetChanged, so the icon hint stays away').toEqual([])
  const onBarAt = { x: bar.x + bar.width / 2, y: bar.y + bar.height / 2 }
  await page.mouse.move(onBarAt.x, onBarAt.y)
  await expect.poll(async () => (await shownNow(page))?.anchor ?? '', { timeout: S_124_MS + SHOW_ALLOWANCE_MS, message: 'T-280: a new target brings the hint back' }).toMatch(/^scrollbar/)
  await page.keyboard.press('Escape')
  await expect.poll(async () => (await shownNow(page))?.anchor ?? '', { timeout: SHOW_ALLOWANCE_MS, message: 'IN-3: Esc puts the scrollbar hint away' }).toBe('')
  const seenOnBar: string[] = []
  for (let step = 1; step <= 6; step += 1) {
    await page.mouse.move(onBarAt.x, onBarAt.y + step * 6)
    // Why: T-280 -- elapsed time is what this case tests: the moves along the bar span past S-124.
    await page.waitForTimeout(S_124_MS / 2)
    seenOnBar.push((await shownNow(page))?.anchor ?? '')
  }
  expect(seenOnBar.filter((one) => one !== ''), 'T-280: moving along the same scrollbar is no new target').toEqual([])
  await page.mouse.move(center.x, center.y)
  await expect.poll(async () => (await shownNow(page))?.anchor ?? '', { timeout: S_124_MS + SHOW_ALLOWANCE_MS }).toBe('icon IC-10')
  test.info().annotations.push({ type: 'measured', description: `notification standing before the case: ${JSON.stringify(rungsAbove)}; after Esc on IC-10: ${seen.length} reads over ${(seen.length * S_124_MS) / 2} ms of moves, none shown; scrollbar hint came on entering, after Esc ${seenOnBar.length} reads along the bar none shown; back on IC-10 the hint returned` })
})

// Spec: IN-7
test('DFC-1130: a standing icon hint keeps the place it was put at when the window narrows under it', async () => {
  const icon = await page.locator('[data-icon="IC-78"]').first().boundingBox()
  if (icon === null) throw new Error('premise: IC-78 is on the screen')
  const first = await restOn({ x: icon.x + icon.width / 2, y: icon.y + icon.height / 2 }, 'icon IC-78')
  const narrow = 300
  expect(first.rect.left + Math.min(first.rect.right - first.rect.left, narrow - 2 * S_339_PX), 'premise: measured again at 300 px the box would move').toBeGreaterThan(narrow - S_339_PX)
  try {
    await page.setViewportSize({ width: narrow, height: VIEWPORT.height })
    await settle(page)
    const after = await shownNow(page)
    expect(after?.anchor, 'premise: the hint still stands').toBe('icon IC-78')
    expect(Math.abs((after?.rect.left ?? 0) - first.rect.left), `IN-7: left ${after?.rect.left} stays at ${first.rect.left}`).toBeLessThanOrEqual(SUBPIXEL)
    expect(Math.abs((after?.rect.top ?? 0) - first.rect.top), 'IN-7: top stays').toBeLessThanOrEqual(SUBPIXEL)
    test.info().annotations.push({ type: 'measured', description: `IC-78 hint at 1920 px: left ${first.rect.left.toFixed(1)} top ${first.rect.top.toFixed(1)}; window narrowed to ${narrow} px: left ${after?.rect.left.toFixed(1)} top ${after?.rect.top.toFixed(1)}` })
  } finally {
    await page.setViewportSize(VIEWPORT)
    await settle(page)
  }
})

// Spec: IN-7, S-339
test('DFC-1476: in an 800 px window the IC-115 hint keeps S-339 from both window edges', async () => {
  const width = 800
  try {
    await page.setViewportSize({ width, height: VIEWPORT.height })
    await settle(page)
    quiet = { x: 2, y: VIEWPORT.height - 2 }
    const icon = await page.locator('[data-icon="IC-115"]').boundingBox()
    if (icon === null) throw new Error('premise: IC-115 is on the screen at 800 px')
    const shown = await restOn({ x: icon.x + icon.width / 2, y: icon.y + icon.height / 2 }, 'icon IC-115')
    expect(shown.rect.left, 'IN-7: left edge').toBeGreaterThanOrEqual(S_339_PX - SUBPIXEL)
    expect(shown.rect.right, 'IN-7: right edge').toBeLessThanOrEqual(width - S_339_PX + SUBPIXEL)
    test.info().annotations.push({ type: 'measured', description: `window ${width} px: IC-115 hint ${shown.rect.left.toFixed(1)}..${shown.rect.right.toFixed(1)}` })
  } finally {
    await page.setViewportSize(VIEWPORT)
    await settle(page)
  }
})

// Spec: EZ-2, T-109, FR-038
const HEADER_HINT_ICONS = ['IC-7', 'IC-98', 'IC-4', 'IC-8', 'IC-9', 'IC-10', 'IC-104', 'IC-105', 'IC-11', 'IC-12', 'IC-13', 'IC-14', 'IC-15', 'IC-21']
const hintOfIcon = (id: string): Said | undefined => WORDS.icons.find((one) => one.specTableRowId === id)?.hint
const readHeaderHints = async (on: Page): Promise<Record<string, string>> => {
  const out: Record<string, string> = {}
  const swap = page
  page = on
  try {
    for (const id of HEADER_HINT_ICONS) {
      if (hintOfIcon(id) === undefined) continue
      const box = await on.locator(`[data-role="App Header"] [data-icon="${id}"]`).boundingBox()
      if (box === null) throw new Error(`premise: ${id} is on the App Header`)
      const shown = await restOn({ x: box.x + box.width / 2, y: box.y + box.height / 2 }, `icon ${id}`)
      out[id] = await on.evaluate((tooltip) => {
        const span = document.querySelector(`${tooltip} [role="tooltip"] span`)
        return (span?.textContent ?? '').trim()
      }, TOOLTIP)
      if (out[id] === '') out[id] = shown.text
    }
  } finally {
    page = swap
  }
  return out
}

test('DFC-1724: the App Header command hints read the dictionary words in en and ja', async ({ browser }) => {
  test.setTimeout(120_000)
  const present = HEADER_HINT_ICONS.filter((id) => hintOfIcon(id) !== undefined)
  const retired = HEADER_HINT_ICONS.filter((id) => hintOfIcon(id) === undefined)
  for (const id of retired) expect(specTable('T-109').rows.some((row) => row.id === id), `${id} has no hint because it left table T-109`).toBe(false)
  const en = await readHeaderHints(page)
  const other = await browser.newPage({ viewport: VIEWPORT, locale: 'ja-JP' })
  let ja: Record<string, string> = {}
  try {
    await launch(other)
    ja = await readHeaderHints(other)
  } finally {
    await other.close()
  }
  for (const id of present) {
    expect(en[id], `${id} en`).toBe(hintOfIcon(id)?.en)
    expect(ja[id], `${id} ja`).toBe(hintOfIcon(id)?.ja)
  }
  test.info().annotations.push({ type: 'measured', description: `${present.length} hints read in en and ja equal the dictionary (${present.join(' ')}); ${retired.join(' ')} has left T-109; en: ${JSON.stringify(en)}` })
})

// Spec: TX-2, TX-1, FR-158, T-375
test('DFC-3192: with time shown the description writes yyyy/mm/dd (weekday) hh:mm and the name label keeps 6/1 8:00', async () => {
  await openPressDocument(true)
  const shown = await restOn(await onBar(1), 'task 1')
  expect(shown.lines[1], 'TX-2').toBe(`${PLAN}: ${dayTimeOf(ALPHA.start)} - ${dayTimeOf(ALPHA.finish)}`)
  const label = await page.evaluate(() => document.querySelector('[data-figure="task-1-label"]')?.textContent ?? '')
  expect(label, 'TX-1: the hour is not padded on the name label').toMatch(/(^|\D)6\/1 8:00(\D|$)/)
  expect(label, 'TX-1: no padded hour').not.toContain('08:00')
  test.info().annotations.push({ type: 'measured', description: `description ${JSON.stringify(shown.lines[1])}; name label ${JSON.stringify(label)}` })
})
