// File: cr-892-a-table-window-draws-the-rows-it-shows.contract.test: CR-892: a table window draws the rows it shows and as many above and below, in panes, and reads the screen only before it writes (IMPS-2059 to IMPS-2064).

import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import type { SearchWindowView } from '../../src/adapter/screen-renderer/screen-renderer'
import { searchWindowFromSession } from '../../src/adapter/screen-renderer/search-window'
import type { ScheduleData } from '../../src/entity/document-model/schedule/schedule'
import type { ScreenRect } from '../../src/entity/layout-engine/screen-regions/screen-regions'
import { NOT_STORED_SEARCH_WINDOW_SIZES } from '../../src/framework/dom-screen-surface/dom-screen-surface'
import { searchWindowBoxOf, searchWindowPainter } from '../../src/framework/dom-screen-surface/search-window-drawing'
import {
  advanceScreenSession,
  emptyScreenSession,
  emptySearchWindowSession,
  NO_ROW_CHECKED,
  type ScreenSession,
  type SearchWindowSession,
  type SessionEvent,
} from '../../src/use-case/advance-screen-session/advance-screen-session'
import { FakeElement, selfAndDescendants, stage, styleMap, type Stage } from '../fixtures/fake-browser'

type Loose = Record<string, unknown>
const TEMPLATE = JSON.parse(
  readFileSync(join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'), 'utf8'),
) as { readonly scheduleData: Loose }
const firstOf = (key: string): Loose => ((TEMPLATE.scheduleData[key] as readonly Loose[])[0] ?? {}) as Loose

const TOP = 'task-group-top'
const TASK_COUNT = 10000
const ASSIGNEE = 'Aki Yamashita'

const task = (uid: number): Loose => {
  const { parentTaskUid: _parent, actualStart: _start, stop: _stop, actualFinish: _finish, resume: _resume,
    resumeValid: _valid, percentComplete: _percent, predecessorLinks: _links, grs, ...kept } = firstOf('tasks')
  return {
    ...kept,
    uid,
    siblingIndex: uid - 1,
    name: `task ${uid}`,
    start: '2026-01-05T00:00:00',
    finish: '2026-01-09T00:00:00',
    milestone: false,
    grs: { ...(grs as Loose), taskGroupId: TOP },
  }
}

const UIDS = Array.from({ length: TASK_COUNT }, (_unused, at) => at + 1)

// Spec: MC-14
// Why: 10000 Tasks, as many as the ten-times document of MC-14 holds; every Task has the same one assignee.
const SCHEDULE = {
  ...TEMPLATE.scheduleData,
  tasks: UIDS.map(task),
  taskGroups: [{ ...firstOf('taskGroups'), id: TOP, siblingIndex: 0, name: 'Program' }],
  resources: [{ ...firstOf('resources'), uid: 301, name: ASSIGNEE }],
  assignments: UIDS.map((uid) => ({ ...firstOf('assignments'), uid: 20000 + uid, taskUid: uid, resourceUid: 301 })),
  commentBoxes: [],
} as unknown as ScheduleData

const CANVAS: ScreenRect = { x: 0, y: 56, width: 1000, height: 600 }

const RATIO = { width: NOT_STORED_SEARCH_WINDOW_SIZES['S-421'], height: NOT_STORED_SEARCH_WINDOW_SIZES['S-422'] }

function shownSession(): ScreenSession {
  const shown = advanceScreenSession(emptyScreenSession, { type: 'searchEntryPressed' } as unknown as SessionEvent).state
  return { ...shown, screen: { ...shown.screen, screenLanguage: 'en', helpLanguage: 'en' } } as unknown as ScreenSession
}

function viewOf(panel: Partial<SearchWindowSession>): SearchWindowView {
  const view = searchWindowFromSession(shownSession(), { ...emptySearchWindowSession, ...panel }, NO_ROW_CHECKED, SCHEDULE, CANVAS)
  if (view === null) throw new Error('premise: a shown panel has a view')
  return view
}

const VIEW = viewOf({})
const FILTERED_VIEW = viewOf({ filters: { open: 'SQ-1' } as unknown as SearchWindowSession['filters'] })

// Why: the fake element has no replaceWith; the host's one puts the new node where the old one stood.
const fakeProto = FakeElement.prototype as unknown as { replaceWith?: (node: FakeElement) => void }
fakeProto.replaceWith ??= function replaceWith(this: FakeElement, node: FakeElement): void {
  this.parentNode?.insertBefore(node, this)
  this.remove()
}

// Why: the host's next paint, held until a case lets it come, so what a draw reads before it is told apart.
let paints: (() => void)[] = []
const paint = (): void => {
  const owed = paints
  paints = []
  for (const run of owed) run()
}

beforeEach(() => {
  paints = []
  globalThis.requestAnimationFrame = ((run: FrameRequestCallback) => {
    paints.push(() => run(0))
    return paints.length
  }) as typeof requestAnimationFrame
})

afterEach(() => {
  delete (globalThis as { requestAnimationFrame?: unknown }).requestAnimationFrame
})

interface Drawn {
  readonly built: Stage
  readonly layer: FakeElement
  readonly painter: ReturnType<typeof searchWindowPainter>
  readonly moved: { count: number }
}

function drawnPanel(view: SearchWindowView = VIEW): Drawn {
  const built = stage()
  const layer = built.host.createElement('div') as unknown as FakeElement
  built.mount.append(layer)
  const moved = { count: 0 }
  const painter = searchWindowPainter(built.host, layer as unknown as HTMLElement, () => undefined, undefined, () => {
    moved.count += 1
  })
  painter.draw(view as never, true, () => new Map<string, HTMLElement>())
  return { built, layer, painter, moved }
}

const tableBoxIn = (layer: FakeElement): FakeElement => {
  const box = layer.querySelector('[data-table-box]')
  if (box === null) throw new Error('premise: the window draws its table box')
  return box
}

const linesIn = (box: FakeElement, pane: string): readonly FakeElement[] =>
  selfAndDescendants(box).filter((one) => one.tagName === 'TR' && one.getAttribute('data-row-at') !== null && one.parentNode?.parentNode?.parentNode?.getAttribute('data-table-pane') === pane)

const rowPxOf = (line: FakeElement | undefined): number => Number.parseFloat(styleMap(line as FakeElement).get('height') ?? 'NaN')

const rowsPaneOf = (box: FakeElement): FakeElement => {
  const rows = selfAndDescendants(box).find((one) => one.getAttribute('data-table-pane') === 'rows')
  if (rows === undefined) throw new Error('premise: the table box draws its rows pane')
  return rows
}

const paneHeightOf = (box: FakeElement): number => Number.parseFloat(styleMap(rowsPaneOf(box)).get('height') ?? 'NaN')

// Why: before any row is read, every row counts the same guessed height, so the rows pane is that height times the rows.
const unreadPxOf = (box: FakeElement): number => paneHeightOf(box) / TASK_COUNT

// Why: the host lays each line of row `at` out at heightOf(at); the fake host reads every element at one height.
function withLineHeights(heightOf: (at: number) => number, run: () => void): void {
  const proto = FakeElement.prototype as unknown as { getBoundingClientRect: (this: FakeElement) => DOMRect }
  const measure = proto.getBoundingClientRect
  proto.getBoundingClientRect = function getBoundingClientRect(this: FakeElement): DOMRect {
    const rect = measure.call(this)
    const at = this.tagName === 'TR' ? this.getAttribute('data-row-at') : null
    return at === null ? rect : ({ ...rect, height: heightOf(Number(at)), bottom: heightOf(Number(at)) } as DOMRect)
  }
  try {
    run()
  } finally {
    proto.getBoundingClientRect = measure
  }
}

const atOf = (line: FakeElement): number => Number(line.getAttribute('data-row-at'))

// Why: a scroll the person makes; the host moves the box and then tells its scroll listeners.
function scrolled(drawn: Drawn, box: FakeElement, topPx: number): void {
  ;(box as unknown as { scrollTop: number }).scrollTop = topPx
  for (const one of drawn.built.world.registrations.filter((entry) => entry.node === box && entry.type === 'scroll')) one.listener({} as never)
}

// Spec: IMPS-2059, NFR-014, NFR-015, SCN-120
describe('IMPS-2059 -- a table window draws the rows seen and as many above and below', () => {
  const windowPx = searchWindowBoxOf(VIEW as never, RATIO).height

  it('Given 10000 rows When the Search Window opens Then each pane draws no more than three times the rows its window can show', () => {
    expect(VIEW.rows.length, 'premise: the table lists every Task').toBe(TASK_COUNT)
    const box = tableBoxIn(drawnPanel().layer)
    for (const pane of ['fixedRows', 'restRows']) {
      const lines = linesIn(box, pane)
      const seen = Math.ceil(windowPx / unreadPxOf(box))
      expect(lines.length, pane).toBeGreaterThan(0)
      expect(lines.length, pane).toBeLessThanOrEqual(3 * seen)
      expect(lines.map(atOf), pane).toEqual(lines.map((_one, at) => at))
    }
  })

  it('Given 10000 rows of one height When the next paint reads the drawn rows Then the rows pane keeps the height of every row, drawn or not', () => {
    const drawn = drawnPanel()
    const box = tableBoxIn(drawn.layer) as FakeElement & { clientHeight: number }
    expect(unreadPxOf(box), 'premise: a guessed height before the read').toBeGreaterThan(0)
    box.clientHeight = 300
    drawn.built.world.heightsByRole.set('', 17)
    paint()
    expect(styleMap(rowsPaneOf(box)).get('height')).toBe(`${TASK_COUNT * 17}px`)
  })

  it('Given the list is scrolled to its middle When the box tells its scroll Then nothing is written until the next paint draws the rows seen there, no more than three times them, and the shell is told', () => {
    const drawn = drawnPanel()
    const box = tableBoxIn(drawn.layer)
    ;(box as unknown as { clientHeight: number }).clientHeight = 300
    paint()
    const rowPx = unreadPxOf(box)
    const before = selfAndDescendants(box).length
    scrolled(drawn, box, 5000 * rowPx)
    expect(linesIn(box, 'fixedRows').map(atOf), 'IMPS-2061: the scroll itself writes no row').not.toContain(5000)
    expect(selfAndDescendants(box).length).toBe(before)
    paint()
    const seen = Math.ceil(300 / rowPx)
    for (const pane of ['fixedRows', 'restRows']) {
      const ats = linesIn(box, pane).map(atOf)
      expect(ats, pane).toContain(5000)
      expect(ats, pane).toContain(5000 + seen - 1)
      expect(ats.length, pane).toBeLessThanOrEqual(3 * seen)
    }
    expect(drawn.moved.count, 'IMPS-2055: the shell reads the part under the pointer again').toBe(1)
  })

  it('Given the drawn rows read at two heights When the next paint reads them Then each read row takes its own height, an unread row counts their mean, and the top row keeps its place', () => {
    const drawn = drawnPanel()
    const box = tableBoxIn(drawn.layer) as FakeElement & { clientHeight: number; scrollTop: number }
    const guessed = unreadPxOf(box)
    const heightOf = (at: number): number => (at % 2 === 0 ? 16 : 24)
    box.clientHeight = 300
    box.scrollTop = 10 * guessed
    withLineHeights(heightOf, paint)
    const read = linesIn(box, 'fixedRows').map(atOf)
    const readPx = read.reduce((sum, at) => sum + heightOf(at), 0)
    for (const pane of ['fixedRows', 'restRows']) {
      expect(linesIn(box, pane).map((line) => rowPxOf(line)), pane).toEqual(linesIn(box, pane).map((line) => heightOf(atOf(line))))
    }
    expect(paneHeightOf(box), 'IMPS-2059: the unread rows count the mean of the read ones').toBeCloseTo(readPx + (TASK_COUNT - read.length) * (readPx / read.length), 6)
    expect(box.scrollTop, 'row 10 stays the top row').toBe(5 * 16 + 5 * 24)
  })
})

// Spec: IMPS-2060, SV-6
describe('IMPS-2060 -- the heading and the fixed columns are panes; a scroll writes no cell', () => {
  it('Given the Search Window is drawn When the list is scrolled within the drawn rows Then no cell is written', () => {
    const drawn = drawnPanel()
    const box = tableBoxIn(drawn.layer)
    ;(box as unknown as { clientHeight: number }).clientHeight = 300
    paint()
    const cells = selfAndDescendants(box).filter((one) => one.tagName === 'TD' || one.tagName === 'TH')
    const writes = cells.map((one) => one.styleWrites.length)
    scrolled(drawn, box, 2 * unreadPxOf(box))
    paint()
    expect(cells.map((one) => one.styleWrites.length)).toEqual(writes)
    expect(cells.every((one) => one.isConnected)).toBe(true)
    expect(drawn.moved.count, 'IMPS-2055: the scroll moved the rows under the pointer; the shell is told once').toBe(1)
  })
})

// Spec: IMPS-2061, IMPS-2055, SV-7
describe('IMPS-2061 -- a table window reads the screen before it writes, never after', () => {
  it('Given the Search Window is drawn When the filter of a column opens Then nothing of the redrawn window is measured before the next paint', () => {
    const drawn = drawnPanel()
    paint()
    const before = new Set(selfAndDescendants(drawn.layer))
    drawn.built.world.measured.length = 0
    drawn.painter.draw(FILTERED_VIEW as never, true, () => new Map<string, HTMLElement>())
    const menu = drawn.layer.querySelector('[data-search-filter-menu]')
    expect(menu, 'premise: the filter is drawn').not.toBeNull()
    expect(drawn.built.world.measured.filter((one) => !before.has(one)), 'measured right after the write').toEqual([])
    paint()
    paint()
    expect(drawn.built.world.measured.filter((one) => !before.has(one)).length, 'the redrawn window is read at a next paint').toBeGreaterThan(0)
  })

  it('Given the Search Window is drawn When the filter of a column opens Then the filter shows only once a next paint has read where it stands', () => {
    const drawn = drawnPanel()
    paint()
    drawn.painter.draw(FILTERED_VIEW as never, true, () => new Map<string, HTMLElement>())
    const menu = drawn.layer.querySelector('[data-search-filter-menu]') as FakeElement
    expect(styleMap(menu).get('opacity'), 'hidden while its place is unread').toBe('0')
    paint()
    paint()
    expect(styleMap(menu).get('opacity') ?? '').toBe('')
  })

  it('Given the Search Window is drawn When the rows are drawn again Then no row is measured before the next paint', () => {
    const drawn = drawnPanel()
    drawn.built.world.measured.length = 0
    drawn.painter.draw(viewOf({ word: 'task 1' }) as never, true, () => new Map<string, HTMLElement>())
    expect(drawn.built.world.measured.filter((one) => one.tagName === 'TR' || one.tagName === 'TD')).toEqual([])
  })
})

// Spec: IMPS-2062
describe('IMPS-2062 -- the table is built again only when its rows change', () => {
  it('Given the Search Window is drawn When it is drawn again with the same rows in the same order Then the table box is the same element', () => {
    const drawn = drawnPanel()
    const box = tableBoxIn(drawn.layer)
    drawn.painter.draw(viewOf({}) as never, true, () => new Map<string, HTMLElement>())
    expect(tableBoxIn(drawn.layer)).toBe(box)
  })
})

// Spec: IMPS-2063, SV-18
describe('IMPS-2063 -- a column default width measures each different text once', () => {
  it('Given 10000 rows with one assignee When the Search Window opens Then the measuring table of each column holds one line per different text', () => {
    const built = stage()
    const layer = built.host.createElement('div') as unknown as FakeElement
    built.mount.append(layer)
    const sheets: FakeElement[] = []
    const append = layer.append.bind(layer)
    layer.append = ((...nodes: FakeElement[]) => {
      const boxes = nodes.filter((node) => (styleMap(node).get('visibility') ?? '') === 'hidden')
      sheets.push(...boxes.flatMap((node) => selfAndDescendants(node).filter((one) => one.tagName === 'TABLE')))
      append(...nodes)
    }) as typeof layer.append
    searchWindowPainter(built.host, layer as unknown as HTMLElement, () => undefined).draw(VIEW as never, true, () => new Map<string, HTMLElement>())
    const measured = VIEW.columns.filter((column) => column.widthSamples !== null)
    expect(sheets.length, 'premise: some column is measured').toBe(measured.length)
    measured.forEach((column, at) => {
      const lines = selfAndDescendants(sheets[at] as FakeElement).filter((one) => one.tagName === 'TD')
      expect(lines.length, column.column).toBe(new Set(column.widthSamples).size)
    })
    const drawnLines = sheets.flatMap((sheet) => selfAndDescendants(sheet).filter((one) => one.tagName === 'TD'))
    expect(drawnLines.length, 'the lines measured are far fewer than the rows').toBeLessThan(TASK_COUNT / 100)
  })
})

// Spec: IMPS-2064, SV-7, IC-122
describe('IMPS-2064 -- the value list of a column filter draws the values seen and as many above and below', () => {
  const valueLines = (layer: FakeElement): readonly FakeElement[] => selfAndDescendants(layer).filter((one) => one.getAttribute('data-search-filter-label') !== null)

  it('Given a filter with 10000 values When it opens Then it draws no more than three times the values its window can show', () => {
    const menu = FILTERED_VIEW.filterMenu
    expect(menu?.kind === 'values' ? menu.values.length : 0, 'premise: the name filter lists every name').toBe(TASK_COUNT)
    const layer = drawnPanel(FILTERED_VIEW).layer
    const lines = valueLines(layer)
    const below = selfAndDescendants(layer).find((one) => one.getAttribute('data-search-filter-spacer') === 'below')
    const linePx = Number.parseFloat(styleMap(below as FakeElement).get('height') ?? 'NaN') / (TASK_COUNT - lines.length)
    expect(lines.length).toBeGreaterThan(0)
    expect(lines.length).toBeLessThanOrEqual(3 * Math.ceil(searchWindowBoxOf(FILTERED_VIEW as never, RATIO).height / linePx))
  })

  it('Given a filter with 10000 values When it opens Then a hidden line of the longest label keeps the menu\'s width while the drawn values change', () => {
    const layer = drawnPanel(FILTERED_VIEW).layer
    const widest = selfAndDescendants(layer).find((one) => one.getAttribute('data-search-filter-spacer') === 'widest') as FakeElement
    const labels = FILTERED_VIEW.filterMenu?.kind === 'values' ? FILTERED_VIEW.filterMenu.values.map((one) => one.label) : []
    expect(widest.textContent).toBe(labels.reduce((longest, one) => (one.length > longest.length ? one : longest), ''))
    expect(styleMap(widest).get('height')).toBe('0')
    expect(selfAndDescendants(widest).some((one) => one.tagName === 'INPUT'), 'no box to press').toBe(false)
  })

  it('Given values of different letters When the filter opens Then the hidden line holds the value drawn widest, not the one with most letters', () => {
    const menu = FILTERED_VIEW.filterMenu as Extract<NonNullable<SearchWindowView['filterMenu']>, { kind: 'values' }>
    const valuesOf = (labels: readonly string[]): SearchWindowView => ({ ...FILTERED_VIEW, filterMenu: { ...menu, values: labels.map((label) => ({ ...(menu.values[0] as (typeof menu.values)[number]), value: label, label })) } })
    const widestIn = (layer: FakeElement): string | null => selfAndDescendants(layer).find((one) => one.getAttribute('data-search-filter-spacer') === 'widest')?.textContent ?? null
    expect(widestIn(drawnPanel(valuesOf(['abcdefghij', '日本語の長い名'])).layer), 'with no canvas, a wide letter counts as two').toBe('日本語の長い名')
    const built = stage()
    const create = built.host.createElement.bind(built.host)
    const drawnWidth = (text: string): number => [...text].reduce((sum, letter) => sum + (letter === 'W' ? 12 : 3), 0)
    built.host.createElement = ((tag: string) => (tag === 'canvas' ? { getContext: () => ({ font: '', measureText: (text: string) => ({ width: drawnWidth(text) }) }) } : create(tag))) as typeof built.host.createElement
    const layer = built.host.createElement('div') as unknown as FakeElement
    built.mount.append(layer)
    searchWindowPainter(built.host, layer as unknown as HTMLElement, () => undefined).draw(valuesOf(['iiiiiiiiii', 'WWW']) as never, true, () => new Map<string, HTMLElement>())
    expect(widestIn(layer), 'the canvas measures the drawn width').toBe('WWW')
  })

  it('Given the filter is open When a word is typed in its search field Then every value that word lists is drawn and no other', () => {
    const drawn = drawnPanel(FILTERED_VIEW)
    const field = drawn.layer.querySelector('[data-search-filter-search]') as FakeElement & { value: string; parentElement: null }
    field.value = 'task 999'
    field.parentElement = null
    for (const one of drawn.built.world.registrations.filter((entry) => entry.node === drawn.layer && entry.type === 'input')) one.listener({ target: field } as never)
    const labels = valueLines(drawn.layer).map((one) => one.getAttribute('data-search-filter-label'))
    expect(labels).toEqual(['task 999', ...Array.from({ length: 10 }, (_unused, at) => `task ${9990 + at}`)])
  })
})
