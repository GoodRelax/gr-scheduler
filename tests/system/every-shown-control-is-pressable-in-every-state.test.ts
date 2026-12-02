// Study 84 P3 on the shipped build: each control the spec shows in a state is pressable there (P9 is in the -moving-the-view file).

import { expect, test, type Browser, type Page } from '@playwright/test'
import { join } from 'node:path'
import { bare, bareAll, specTable } from '../contract/spec-table'
import { readRepoFile } from '../spec-files'
import { CLEARING_UP_MS, launchReferenceBrowser } from './live-app'
import { BASE_SCREEN, keyOf, openDocument, openStage, settle, type Stage } from './cr-570-tree-state-stage'
import { apply, documentOf } from './t-383-stage'
import { rowIdOf } from './w3-t1-stage'
import { rowOf } from './sws-case'

test.describe.configure({ timeout: 180_000 })

const T_103 = specTable('T-103')
const T_109 = specTable('T-109')
const nameOf = (id: string): string => bare(rowOf(T_103, id).by['確定名（英）'] ?? '')
const roleOf = (id: string): string => `[data-role="${nameOf(id)}"]`
const icon = (id: string): string => rowOf(T_109, id).id

const HEADER = roleOf('U-31')
const PALETTE = roleOf('U-26')
const SEARCH = roleOf('U-64')
const REPORT = roleOf('U-66')
const RESOURCE_LIST = roleOf('U-49')
const HOLIDAY = roleOf('U-65')
const HELP = roleOf('U-30')
const PROPERTIES = roleOf('U-25')
const BAND = roleOf('U-67')
const ROW = '[data-depth]'

// Spec: T-109
const HEADER_ENTRANCES = T_109.rows.filter((row) => bareAll(row.by['面'] ?? '').includes(nameOf('U-31'))).map((row) => row.id)
// Spec: HF-10, HF-12, HF-16, HF-17, HF-20
const HEAD_ROW = ['IC-78', 'IC-92', 'IC-74', 'IC-93', 'IC-106'].map(icon)
const NOT_A_BUTTON = new Set([icon('IC-54'), icon('IC-102')])

// Spec: SV-1, RW-2, RO-2, WC-1, IMPS-1159, WB-7
const SEARCH_BAR = ['IC-118', 'IC-119', 'IC-153', 'IC-143', 'IC-127', 'IC-129', 'IC-130', 'IC-52'].map(icon)
const TABLE_BAR = ['IC-153', 'IC-143', 'IC-127', 'IC-129', 'IC-130', 'IC-52'].map(icon)
const HELP_BAR = ['IC-128', 'IC-129', 'IC-130', 'IC-52'].map(icon)
const HOLIDAY_BAR = [icon('IC-52')]
const PROPERTIES_ENTRANCES = ['IC-139', 'IC-52'].map(icon)
const GRIP = ['IC-53', 'IC-75'].map(icon)

const WORDS = JSON.parse(readRepoFile(join(process.cwd(), 'docs', 'spec', '_source', 'display-words.json'), 'utf8')) as Record<
  string,
  readonly { readonly part?: string; readonly text?: { readonly ja: string; readonly en: string } }[]
>
const FILTER_OFF = WORDS['searchPanel']?.find((one) => one.part === 'scheduleFilterOff')?.text
const PINNED = [3, 1]
const BASE_ROWS = 30

interface Control {
  readonly label: string
  readonly scope: string
  readonly icon?: string
  readonly words?: readonly string[]
}

type Group = (page: Page) => Promise<readonly Control[]>

interface Case {
  readonly title: string
  readonly controls: Group
  readonly red?: string
}

interface Sweep {
  readonly state: string
  readonly open: (browser: Browser) => Promise<Stage>
  readonly cases: readonly Case[]
}

let browser: Browser | null = null

test.beforeAll(async () => {
  browser = await launchReferenceBrowser()
})

test.afterAll(async () => {
  test.setTimeout(CLEARING_UP_MS)
  await browser?.close()
})

const need = (): Browser => {
  if (browser === null) throw new Error('the reference browser was not opened')
  return browser
}

const iconsIn = (scope: string, icons: readonly string[]): Group => async () => icons.map((one) => ({ label: one, scope, icon: one }))
const headerGroup = iconsIn(HEADER, HEADER_ENTRANCES)
const headGroup = iconsIn('', HEAD_ROW)

/** @purity semi-pure-mutable */
async function paletteGroup(page: Page): Promise<readonly Control[]> {
  const shown = await page.evaluate((palette: string) => {
    const part = document.querySelector(palette)
    return Array.from(part?.querySelectorAll('[data-icon]') ?? [])
      .filter((one) => {
        const box = one.getBoundingClientRect()
        return box.width > 0 && box.height > 0
      })
      .map((one) => one.getAttribute('data-icon') ?? '')
  }, PALETTE)
  expect(shown, 'premise: the Command Palette shows its grip entrances').toEqual(expect.arrayContaining(GRIP))
  return [...new Set(shown)].filter((one) => !NOT_A_BUTTON.has(one)).map((one) => ({ label: one, scope: PALETTE, icon: one }))
}

/** @purity pure */
function bandGroup(): Group {
  if (FILTER_OFF === undefined) throw new Error('the dictionary holds no searchPanel/scheduleFilterOff')
  return async () => [{ label: 'the band word entrance', scope: BAND, words: [FILTER_OFF.ja, FILTER_OFF.en] }]
}

const pinGroup: Group = async () => PINNED.map((index) => ({ label: `IC-60 of task group ${String(index)}`, scope: `${ROW}[data-group-id="${rowIdOf(index)}"]`, icon: icon('IC-60') }))

// Why: pressable means the browser hands a press at the centre of the box to the control itself, and the box is on the screen.
/** @purity semi-pure-mutable */
async function unpressable(page: Page, controls: readonly Control[]): Promise<string[]> {
  return page.evaluate((list: readonly Control[]) => {
    const said = (hit: Element | null): string => {
      if (hit === null) return 'nothing'
      const part = hit.closest('[data-role]')?.getAttribute('data-role') ?? '(no part)'
      return `${part} / ${hit.closest('[data-icon]')?.getAttribute('data-icon') ?? hit.tagName.toLowerCase()}`
    }
    const out: string[] = []
    for (const one of list) {
      const root = one.scope === '' ? document : document.querySelector(one.scope)
      if (root === null) {
        out.push(`${one.label}: ${one.scope} is not on the screen`)
        continue
      }
      const candidates = one.icon !== undefined
        ? Array.from(root.querySelectorAll(`[data-icon="${one.icon}"]`))
        : Array.from(root.querySelectorAll('*')).filter((node) => (one.words ?? []).includes((node.textContent ?? '').trim()) && node.children.length === 0)
      const drawn = candidates.filter((node) => {
        const box = node.getBoundingClientRect()
        return box.width > 0 && box.height > 0
      })
      const target = drawn[0]
      if (target === undefined) {
        out.push(`${one.label}: not drawn (${String(candidates.length)} in the page, none with a box)`)
        continue
      }
      const box = target.getBoundingClientRect()
      if (box.left < 0 || box.top < 0 || box.right > window.innerWidth || box.bottom > window.innerHeight) {
        out.push(`${one.label}: its box ${[box.left, box.top, box.right, box.bottom].map(Math.round).join(',')} leaves the viewport`)
        continue
      }
      const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)
      if (hit === null || !target.contains(hit)) out.push(`${one.label}: covered by ${said(hit)}`)
    }
    return out
  }, controls)
}

/** @purity semi-pure-mutable */
async function boxOf(page: Page, selector: string): Promise<{ x: number; y: number; width: number; height: number } | null> {
  return page.evaluate((wanted: string) => {
    const found = Array.from(document.querySelectorAll(wanted)).map((one) => one.getBoundingClientRect()).find((one) => one.width > 0 && one.height > 0)
    return found === undefined ? null : { x: found.x, y: found.y, width: found.width, height: found.height }
  }, selector)
}

/** @purity non-pure */
async function pressIn(page: Page, scope: string, entrance: string): Promise<void> {
  const box = await boxOf(page, `${scope} [data-icon="${entrance}"]`)
  expect(box, `premise: ${entrance} is drawn in ${scope}`).not.toBeNull()
  if (box === null) return
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.up()
  await settle(page)
}

/** @purity non-pure */
async function drag(page: Page, from: { x: number; y: number }, to: { x: number; y: number }): Promise<void> {
  const steps = 12
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  for (let step = 1; step <= steps; step += 1) {
    await page.mouse.move(from.x + ((to.x - from.x) * step) / steps, from.y + ((to.y - from.y) * step) / steps)
  }
  await page.mouse.up()
  await settle(page)
}

// Spec: WB-8, GR-24
/** @purity non-pure */
async function dragTitleBar(page: Page, window: string, to: { x: number; y: number }): Promise<void> {
  const whole = await boxOf(page, window)
  const close = await boxOf(page, `${window} [data-icon="${icon('IC-52')}"]`)
  expect(whole !== null && close !== null, `premise: ${window} and its IC-52 are drawn`).toBe(true)
  if (whole === null || close === null) return
  await drag(page, { x: whole.x + 14, y: close.y + close.height / 2 }, to)
  expect(await boxOf(page, window), `premise: ${window} moved`).not.toEqual(whole)
}

// Spec: GR-19
/** @purity non-pure */
async function dragPalette(page: Page, to: { x: number; y: number }): Promise<void> {
  const band = await page.evaluate(({ palette, mark }: { palette: string; mark: string }) => {
    const whole = document.querySelector(palette)
    let part: Element | null = whole?.querySelector(`[data-icon="${mark}"]`) ?? null
    while (part !== null && part.parentElement !== whole) part = part.parentElement
    const box = part?.getBoundingClientRect()
    return box === undefined ? null : { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  }, { palette: PALETTE, mark: icon('IC-53') })
  expect(band, 'premise: the palette grip is drawn').not.toBeNull()
  if (band !== null) await drag(page, band, to)
}

/** @purity non-pure */
async function opened(given: Browser, text: string = documentOf(BASE_ROWS, () => {})): Promise<Stage> {
  const stage = await openStage(given)
  await openDocument(stage.page, 'sweep-plan.json', text)
  return stage
}

/** @purity non-pure */
async function openedThen(given: Browser, step: (page: Page) => Promise<void>, text?: string): Promise<Stage> {
  const stage = await opened(given, text)
  await step(stage.page)
  return stage
}

/** @purity non-pure */
async function showWindow(page: Page, window: string, how: () => Promise<void>): Promise<void> {
  await how()
  await expect(page.locator(window).first(), `premise: ${window} is shown`).toBeVisible()
  await settle(page)
}

const openSearch = (page: Page): Promise<void> => showWindow(page, SEARCH, () => page.keyboard.press(keyOf('SK-24')))
const openReport = (page: Page): Promise<void> => showWindow(page, REPORT, () => pressIn(page, HEADER, icon('IC-107')))
const openResourceList = (page: Page): Promise<void> => showWindow(page, RESOURCE_LIST, () => pressIn(page, PALETTE, icon('IC-62')))
const openHoliday = (page: Page): Promise<void> => showWindow(page, HOLIDAY, () => pressIn(page, PALETTE, icon('IC-132')))
const openHelp = (page: Page): Promise<void> => showWindow(page, HELP, () => pressIn(page, HEADER, icon('IC-22')))

// Spec: WB-2
/** @purity non-pure */
async function minimize(page: Page, window: string): Promise<void> {
  const before = await boxOf(page, window)
  await pressIn(page, window, icon('IC-129'))
  const after = await boxOf(page, window)
  expect(after?.height ?? Infinity, `premise: ${window} is minimized to its title bar`).toBeLessThan(before?.height ?? 0)
}

// Spec: TV-2, TV-9, OP-18
/** @purity pure */
function filteredDocument(): string {
  return documentOf(BASE_ROWS, (doc) => {
    doc.documentSettings.tableWindows = { searchWindow: { isScheduleFilteredByChecks: true, checkedTaskUids: [1, 2, 3] } }
  })
}

/** @purity non-pure */
async function filterOn(given: Browser): Promise<Stage> {
  const stage = await opened(given, filteredDocument())
  await expect(stage.page.locator(BAND), 'premise: TV-11 the band is shown').toBeVisible()
  return stage
}

// Spec: S-79, S-533
/** @purity pure */
function fixedWidthDocument(widthPx: number): string {
  return documentOf(BASE_ROWS, (doc) => {
    Object.assign(doc.documentSettings, { isTaskGroupPanelWidthFixed: true, taskGroupPanelWidthPx: widthPx })
  })
}

/** @purity non-pure */
async function fixedWidth(given: Browser, widthPx: number): Promise<Stage> {
  const stage = await opened(given, fixedWidthDocument(widthPx))
  const right = await stage.page.evaluate((row: string) => Math.max(...Array.from(document.querySelectorAll(row)).map((one) => one.getBoundingClientRect().right)), ROW)
  expect(Number.isFinite(right), 'premise: the Task Group Panel draws its task groups').toBe(true)
  if (widthPx > 1000) expect(right, `premise: the panel is drawn about ${String(widthPx)} px wide`).toBeGreaterThan(widthPx - 100)
  return stage
}

// Spec: FR-098, IMPS-781
/** @purity non-pure */
async function pinned(given: Browser): Promise<Stage> {
  const stage = await opened(given, documentOf(BASE_ROWS, (doc) => {
    doc.documentSettings.scrollPosition.topEdgeTaskGroupId = rowIdOf(10)
  }))
  await apply(stage.page, PINNED.map((index) => ({ type: 'pinTaskGroup', taskGroupId: rowIdOf(index) })))
  return stage
}

// Spec: IMPS-813, IMPS-815
// Why: a driven headless browser cannot fill a screen; the stand-in grants the Fullscreen API ask as the browser would.
/** @purity non-pure */
async function fullScreen(given: Browser): Promise<Stage> {
  const stage = await opened(given)
  await stage.page.evaluate(() => {
    const held = { element: null as Element | null, requests: 0 }
    ;(window as unknown as Record<string, unknown>)['__sweepFullScreen'] = held
    Object.defineProperty(Document.prototype, 'fullscreenElement', { configurable: true, get: () => held.element })
    Object.defineProperty(Document.prototype, 'fullscreenEnabled', { configurable: true, get: () => true })
    Element.prototype.requestFullscreen = function (this: Element): Promise<void> {
      held.requests += 1
      held.element = this
      setTimeout(() => document.dispatchEvent(new Event('fullscreenchange')), 0)
      return Promise.resolve()
    }
  })
  await pressIn(stage.page, HEADER, icon('IC-11'))
  const seen = await stage.page.evaluate(() => {
    const held = (window as unknown as Record<string, { element: Element | null; requests: number }>)['__sweepFullScreen']
    return { requests: held?.requests ?? 0, isRoot: held?.element === document.documentElement }
  })
  expect(seen, 'premise: IC-11 asked for full screen of the whole document').toEqual({ requests: 1, isRoot: true })
  return stage
}

const [LAST_X, LAST_Y] = [BASE_SCREEN.width - 1, BASE_SCREEN.height - 1]
const SCREEN_EDGE = { topLeft: { x: 0, y: 0 }, bottomRight: { x: LAST_X, y: LAST_Y }, topRight: { x: LAST_X, y: 0 }, bottomLeft: { x: 0, y: LAST_Y } }

const SWEEPS: readonly Sweep[] = [
  {
    state: 'nothing open (baseline)',
    open: (given) => opened(given),
    cases: [
      { title: 'T-109: with nothing open, every App Header entrance is pressable', controls: headerGroup },
      { title: 'HF-10: with nothing open, the five head entrances of the Task Group Panel are pressable', controls: headGroup },
      { title: 'IMPS-1814: with nothing open, every shown Command Palette entrance is pressable', controls: paletteGroup },
    ],
  },
  {
    state: 'schedule filter on, Search Window minimized (TV-11, OP-18)',
    open: filterOn,
    cases: [
      { title: 'TV-11: with the schedule filter on, every App Header entrance is pressable', controls: headerGroup },
      {
        title: 'HF-10: with the schedule filter on (TV-11), the five head entrances of the Task Group Panel are pressable',
        controls: headGroup,
        red: 'DFC-3853: the Filtered by Checks Bar covers the Task Group Panel head row',
      },
      { title: 'TV-11: with the schedule filter on, the band word entrance is pressable', controls: bandGroup() },
      { title: 'WB-2: with the schedule filter on, every title-bar entrance of the minimized Search Window is pressable', controls: iconsIn(SEARCH, SEARCH_BAR) },
      { title: 'IMPS-1814: with the schedule filter on, every shown Command Palette entrance is pressable', controls: paletteGroup },
    ],
  },
  {
    state: 'Search Window open',
    open: (given) => openedThen(given, openSearch),
    cases: [
      { title: 'SV-9: with the Search Window open, every App Header entrance is pressable', controls: headerGroup },
      { title: 'HF-10: with the Search Window open at SV-9, the five head entrances of the Task Group Panel are pressable', controls: headGroup },
      { title: 'SV-1: with the Search Window open, every title-bar entrance is pressable', controls: iconsIn(SEARCH, SEARCH_BAR) },
    ],
  },
  {
    state: 'Search Window minimized',
    open: (given) => openedThen(given, async (page) => {
      await openSearch(page)
      await minimize(page, SEARCH)
    }),
    cases: [
      { title: 'WB-2: with the Search Window minimized, every App Header entrance is pressable', controls: headerGroup },
      { title: 'HF-10: with the Search Window minimized, the five head entrances of the Task Group Panel are pressable', controls: headGroup },
      { title: 'WB-2: with the Search Window minimized, every title-bar entrance is pressable', controls: iconsIn(SEARCH, SEARCH_BAR) },
    ],
  },
  {
    state: 'Search Window dragged to the top-left corner',
    open: (given) => openedThen(given, async (page) => {
      await openSearch(page)
      await dragTitleBar(page, SEARCH, SCREEN_EDGE.topLeft)
    }),
    cases: [
      { title: 'WB-8: with the Search Window dragged to the top-left corner, every App Header entrance is pressable', controls: headerGroup },
      { title: 'WB-8: with the Search Window dragged to the top-left corner, every title-bar entrance is pressable', controls: iconsIn(SEARCH, SEARCH_BAR) },
    ],
  },
  {
    state: 'Search Window dragged to the bottom-right corner',
    open: (given) => openedThen(given, async (page) => {
      await openSearch(page)
      await dragTitleBar(page, SEARCH, SCREEN_EDGE.bottomRight)
    }),
    cases: [
      { title: 'WB-8: with the Search Window dragged to the bottom-right corner, every App Header entrance is pressable', controls: headerGroup },
      { title: 'HF-10: with the Search Window dragged to the bottom-right corner, the five head entrances are pressable', controls: headGroup },
      { title: 'WB-8: with the Search Window dragged to the bottom-right corner, every title-bar entrance is pressable', controls: iconsIn(SEARCH, SEARCH_BAR) },
    ],
  },
  {
    state: 'Search Window minimized and dragged to the top-right corner',
    open: (given) => openedThen(given, async (page) => {
      await openSearch(page)
      await minimize(page, SEARCH)
      await dragTitleBar(page, SEARCH, SCREEN_EDGE.topRight)
    }),
    cases: [
      { title: 'WB-8: with the minimized Search Window dragged to the top-right corner, every App Header entrance is pressable', controls: headerGroup },
      { title: 'WB-8: with the minimized Search Window dragged to the top-right corner, every title-bar entrance is pressable', controls: iconsIn(SEARCH, SEARCH_BAR) },
    ],
  },
  {
    state: 'Delay Diagnosis Report open',
    open: (given) => openedThen(given, openReport),
    cases: [
      { title: 'RW-5: with the Delay Diagnosis Report open, every App Header entrance is pressable', controls: headerGroup },
      { title: 'HF-10: with the Delay Diagnosis Report open at RW-5, the five head entrances are pressable', controls: headGroup },
      { title: 'RW-2: with the Delay Diagnosis Report open, every title-bar entrance is pressable', controls: iconsIn(REPORT, TABLE_BAR) },
    ],
  },
  {
    state: 'Delay Diagnosis Report minimized',
    open: (given) => openedThen(given, async (page) => {
      await openReport(page)
      await minimize(page, REPORT)
    }),
    cases: [
      { title: 'WB-2: with the Delay Diagnosis Report minimized, every App Header entrance is pressable', controls: headerGroup },
      { title: 'HF-10: with the Delay Diagnosis Report minimized, the five head entrances are pressable', controls: headGroup },
      { title: 'WB-2: with the Delay Diagnosis Report minimized, every title-bar entrance is pressable', controls: iconsIn(REPORT, TABLE_BAR) },
    ],
  },
  {
    state: 'Resource List open',
    open: (given) => openedThen(given, openResourceList),
    cases: [
      { title: 'RO-6: with the Resource List open, every App Header entrance is pressable', controls: headerGroup },
      { title: 'HF-10: with the Resource List open at RO-6, the five head entrances are pressable', controls: headGroup },
      { title: 'RO-2: with the Resource List open, every title-bar entrance is pressable', controls: iconsIn(RESOURCE_LIST, TABLE_BAR) },
    ],
  },
  {
    state: 'Holiday Settings open',
    open: (given) => openedThen(given, openHoliday),
    cases: [
      { title: 'WB-8: with the Holiday Settings open, every App Header entrance is pressable', controls: headerGroup },
      { title: 'WC-1: with the Holiday Settings open, its close entrance is pressable', controls: iconsIn(HOLIDAY, HOLIDAY_BAR) },
    ],
  },
  {
    state: 'Help open',
    open: (given) => openedThen(given, openHelp),
    cases: [
      { title: 'UZ-7: with the Help open, every App Header entrance is pressable', controls: headerGroup },
      { title: 'IMPS-1159: with the Help open, every title-bar entrance is pressable', controls: iconsIn(HELP, HELP_BAR) },
    ],
  },
  {
    state: 'Help minimized',
    open: (given) => openedThen(given, async (page) => {
      await openHelp(page)
      await minimize(page, HELP)
    }),
    cases: [
      { title: 'WB-2: with the Help minimized, every App Header entrance is pressable', controls: headerGroup },
      { title: 'HF-10: with the Help minimized to the bottom-right of its box, the five head entrances are pressable', controls: headGroup },
      { title: 'WB-2: with the Help minimized, every title-bar entrance is pressable', controls: iconsIn(HELP, HELP_BAR) },
    ],
  },
  {
    state: 'Properties Panel open on the document settings',
    open: (given) => openedThen(given, (page) => showWindow(page, PROPERTIES, () => pressIn(page, HEADER, icon('IC-17')))),
    cases: [
      { title: 'UZ-11: with the Properties Panel open, every App Header entrance is pressable', controls: headerGroup },
      { title: 'HF-10: with the Properties Panel open, the five head entrances are pressable', controls: headGroup },
      { title: 'IC-139: with the Properties Panel open on the document settings, its reset and close entrances are pressable', controls: iconsIn(PROPERTIES, PROPERTIES_ENTRANCES) },
    ],
  },
  {
    state: 'Command Palette minimized',
    open: (given) => openedThen(given, (page) => pressIn(page, PALETTE, icon('IC-75'))),
    cases: [
      { title: 'IMPS-1838: with the Command Palette minimized, every App Header entrance is pressable', controls: headerGroup },
      { title: 'HF-10: with the Command Palette minimized, the five head entrances are pressable', controls: headGroup },
      { title: 'IMPS-1839: with the Command Palette minimized, its grip entrances are pressable', controls: iconsIn(PALETTE, GRIP) },
    ],
  },
  {
    state: 'Command Palette dragged to the bottom-left corner',
    open: (given) => openedThen(given, (page) => dragPalette(page, SCREEN_EDGE.bottomLeft)),
    cases: [
      { title: 'IMPS-1814: with the Command Palette dragged to the bottom-left corner, every App Header entrance is pressable', controls: headerGroup },
      { title: 'HF-10: with the Command Palette dragged to the bottom-left corner, the five head entrances are pressable', controls: headGroup },
      { title: 'IMPS-1814: with the Command Palette dragged to the bottom-left corner, its grip entrances are pressable inside the window', controls: iconsIn(PALETTE, GRIP) },
    ],
  },
  {
    state: 'Command Palette dragged over the App Header to the top-left corner',
    open: (given) => openedThen(given, (page) => dragPalette(page, SCREEN_EDGE.topLeft)),
    cases: [
      { title: 'IMPS-1816: with the Command Palette dragged over the App Header to the top-left corner, its grip entrances are pressable inside the window', controls: iconsIn(PALETTE, GRIP) },
    ],
  },
  {
    state: 'full screen (IC-11, stand-in Fullscreen API)',
    open: fullScreen,
    cases: [
      { title: 'IMPS-813: in full screen, every App Header entrance is pressable', controls: headerGroup },
      { title: 'HF-10: in full screen, the five head entrances are pressable', controls: headGroup },
    ],
  },
  {
    state: 'Task Group Panel width fixed at the S-79 lower bound',
    open: (given) => fixedWidth(given, 50),
    cases: [
      { title: 'IMPS-1253: with the panel width fixed at 50 px, every App Header entrance is pressable', controls: headerGroup },
      { title: 'HF-10: with the panel width fixed at 50 px (drawn at the IMPS-1253 floor), the five head entrances are pressable', controls: headGroup, red: 'DFC-3857: with isTaskGroupPanelWidthFixed the Task Group Panel head row is drawn with no box' },
    ],
  },
  {
    state: 'Task Group Panel width fixed at the S-79 default',
    open: (given) => fixedWidth(given, 188),
    cases: [
      { title: 'S-533: with the panel width fixed at the default 188 px, every App Header entrance is pressable', controls: headerGroup },
      { title: 'HF-10: with the panel width fixed at the default 188 px, the five head entrances are pressable', controls: headGroup, red: 'DFC-3857: with isTaskGroupPanelWidthFixed the Task Group Panel head row is drawn with no box' },
    ],
  },
  {
    state: 'Task Group Panel width fixed near the S-79 upper bound',
    open: (given) => fixedWidth(given, 1700),
    cases: [
      { title: 'S-79: with the panel width fixed at 1700 px, every App Header entrance is pressable', controls: headerGroup },
      { title: 'HF-10: with the panel width fixed at 1700 px, the five head entrances are pressable', controls: headGroup, red: 'DFC-3857: with isTaskGroupPanelWidthFixed the Task Group Panel head row is drawn with no box' },
    ],
  },
  {
    state: 'two task groups pinned',
    open: pinned,
    cases: [
      { title: 'FR-098: with two task groups pinned, every App Header entrance is pressable', controls: headerGroup },
      { title: 'HF-10: with two task groups pinned, the five head entrances are pressable', controls: headGroup },
      { title: 'HF-6: with two task groups pinned, the always-drawn IC-60 of each pinned task group is pressable', controls: pinGroup },
    ],
  },
]

for (const sweep of SWEEPS) {
  test.describe(`P3 ${sweep.state}`, () => {
    let stage: Stage | null = null

    test.beforeAll(async () => {
      stage = await sweep.open(need())
    })

    test.afterAll(async () => {
      await stage?.close()
    })

    for (const one of sweep.cases) {
      // Spec: T-109, HF-10, HF-12, HF-16, HF-17, HF-20, HF-6, TV-11, U-32, U-67, WB-2, WB-7, WB-8, SV-1, RW-2, RO-2, WC-1, IMPS-1159, IMPS-1814, IMPS-1816, IMPS-1838, IMPS-1839, IMPS-813, IMPS-1253, UZ-5, UZ-6, UZ-7
      test(one.title, async () => {
        if (one.red !== undefined) test.fail(true, one.red)
        if (stage === null) throw new Error(`the state "${sweep.state}" was not reached`)
        const controls = await one.controls(stage.page)
        expect(controls.length, 'premise: the state shows controls of this group').toBeGreaterThan(0)
        expect(await unpressable(stage.page, controls), `${sweep.state}: every listed control takes a press at its centre`).toEqual([])
      })
    }
  })
}
