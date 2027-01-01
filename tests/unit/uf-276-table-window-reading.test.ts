// File: uf-276-table-window-reading.test: UF-276: reading a table window -- the part a press lands on, and the redraw that keeps or rebuilds the drawn table.

import { describe, expect, it } from 'vitest'

import type { CommandItem, ScreenPart } from '../../src/adapter/screen-renderer/screen-renderer'
import { searchTableElement, unmeasuredSizing, type ColumnSizing, type DrawnTable } from '../../src/framework/dom-screen-surface/search-window-drawing'
import type { RowsShown } from '../../src/framework/dom-screen-surface/table-row-window'
import { redrawInPlace, tableWindowPartAt, type TableRowsKeeper } from '../../src/framework/dom-screen-surface/table-window-reading'
import type { PlacedWindow, PointAsked } from '../../src/framework/dom-screen-surface/window-frame-drawing'
import { selfAndDescendants, stage, styleMap, type FakeElement, type Stage } from '../fixtures/fake-browser'

const FONT_PX = 16

const ROLE = 'Search Window'

const FILTER_ENTRY = { icon: 'IC-122', isEnabled: true, isPressed: false, isArmed: false, isChosen: false, label: 'Filter' } as unknown as CommandItem

const column = (id: string, heading: string, isFixed: boolean) =>
  ({ column: id, heading, isFixed, filterEntry: FILTER_ENTRY, width: null, isFiltered: false, widthSamples: [] })

const COLUMNS = [column('SQ-1', 'Status', true), column('SQ-3', 'Task', false)]

const ROWS = [
  { cells: ['a', 'Alpha'], glyph: null, target: { kind: 'task', taskUid: 7, relatedTaskUids: [3, 4], propertyRowToOpen: 'PR-5' } },
  { cells: ['b', 'Beta'], glyph: null, target: { kind: 'commentBox', commentBoxId: 'box-1' } },
]

const tableOf = (view: Partial<DrawnTable>): DrawnTable => ({ columns: COLUMNS, rows: ROWS, ...view }) as unknown as DrawnTable

const SHOWN: RowsShown = { first: 0, last: 2, topPx: 0, endPx: 60, wholePx: 60, unreadPx: 0, heights: [0, 0] }

const PLACED: PlacedWindow = {
  window: 'searchWindow',
  shown: 'maximized',
  place: { x: 0, y: 0, width: 800, height: 600 },
  box: { x: 0, y: 0, width: 800, height: 600 },
  range: { x: 0, y: 0, width: 800, height: 600 },
} as unknown as PlacedWindow

const asElement = (node: FakeElement): HTMLElement => node as unknown as HTMLElement

// Why: the shared fake has no parentElement or replaceWith; each element drawn here is lent both, and no prototype changes.
function lent(root: FakeElement): FakeElement {
  for (const node of selfAndDescendants(root)) {
    Object.defineProperty(node, 'parentElement', { get: () => node.parentNode, configurable: true })
    Object.defineProperty(node, 'replaceWith', {
      value: (other: FakeElement): void => {
        const parent = node.parentNode
        if (parent === null) return
        parent.insertBefore(other, node)
        parent.removeChild(node)
      },
      configurable: true,
    })
  }
  return root
}

function drawnWindow(built: Stage, table: DrawnTable, sizing: ColumnSizing = unmeasuredSizing(FONT_PX)): FakeElement {
  const window = built.host.createElement('div') as unknown as FakeElement
  window.append(searchTableElement(built.host, table, FONT_PX, sizing, SHOWN) as unknown as FakeElement)
  return lent(window)
}

const cellsOf = (window: FakeElement, tagName: string): FakeElement[] => selfAndDescendants(window).filter((one) => one.tagName === tagName)

const askedAt = (first: FakeElement | null): PointAsked => ({ x: 400, y: 300, first: first as unknown as Element | null, walked: null })

// Spec: UF-276, IF-9, SJ-1, SV-5
describe('tableWindowPartAt', () => {
  it('SJ-1: a press on a task\'s jump cell answers the task, with the tasks it relates and the field it opens', () => {
    const built = stage()
    const window = drawnWindow(built, tableOf({}))
    const cell = cellsOf(window, 'TD').find((one) => one.textContent === 'a') ?? null
    const part = tableWindowPartAt(asElement(window), PLACED, askedAt(cell), ROLE, 40)
    expect(part?.part).toBe(ROLE)
    expect(part?.searchJumpTarget).toEqual({ kind: 'task', taskUid: 7, relatedTaskUids: [3, 4], propertyRowToOpen: 'PR-5' })
  })

  it('SJ-1: a press on a comment box\'s jump cell answers the comment box', () => {
    const built = stage()
    const window = drawnWindow(built, tableOf({}))
    const cell = cellsOf(window, 'TD').find((one) => one.textContent === 'b') ?? null
    expect(tableWindowPartAt(asElement(window), PLACED, askedAt(cell), ROLE, 40)?.searchJumpTarget).toEqual({ kind: 'commentBox', commentBoxId: 'box-1' })
  })

  it('SJ-1: a press on a cell that is not the jump cell answers the window and no jump', () => {
    const built = stage()
    const window = drawnWindow(built, tableOf({}))
    const cell = cellsOf(window, 'TD').find((one) => one.textContent === 'Alpha') ?? null
    const part = tableWindowPartAt(asElement(window), PLACED, askedAt(cell), ROLE, 40)
    expect(part?.part).toBe(ROLE)
    expect(part?.searchJumpTarget).toBeNull()
  })

  it('SV-7: a press on a column\'s heading word answers that column\'s IC-122', () => {
    const built = stage()
    const window = drawnWindow(built, tableOf({}))
    const word = cellsOf(window, 'SPAN').find((one) => one.textContent === 'Task') ?? null
    const part = tableWindowPartAt(asElement(window), PLACED, askedAt(word), ROLE, 40)
    expect(part?.entry).toBe('IC-122')
    expect(part?.searchFilterColumn).toBe('SQ-3')
  })

  it('IF-9: with no window drawn, the part the walk found answers', () => {
    const walked = { part: 'Task Group Lanes' } as unknown as ScreenPart
    expect(tableWindowPartAt(null, PLACED, { x: 1, y: 1, first: null, walked }, ROLE, 40)).toBe(walked)
  })
})

interface Keeper {
  readonly rows: TableRowsKeeper
  readonly kept: { readonly table: DrawnTable; readonly sizing: ColumnSizing }[]
  readonly held: { readonly box: FakeElement; readonly table: DrawnTable; readonly leftPx: number }[]
}

function keeperOf(): Keeper {
  const kept: Keeper['kept'][number][] = []
  const held: Keeper['held'][number][] = []
  const rows = {
    shownFor: (): RowsShown => SHOWN,
    keptFor: () => ({ isPinned: true, leftPx: 35 }),
    keepWidths: (table: DrawnTable, sizing: ColumnSizing): void => {
      kept.push({ table, sizing })
    },
    hold: (box: FakeElement, table: { readonly table: DrawnTable }, leftPx: number): void => {
      held.push({ box, table: table.table, leftPx })
    },
  } as unknown as TableRowsKeeper
  return { rows, kept, held }
}

const BOX = { x: 30, y: 40, width: 500, height: 300 }

describe('redrawInPlace', () => {
  it('SV-18: the same rows keep the drawn table; only the widths are written, on the heading cells and on each pane', () => {
    const built = stage()
    const window = drawnWindow(built, tableOf({}))
    const before = window.children[0]
    const keeper = keeperOf()
    const sizing: ColumnSizing = { floor: unmeasuredSizing(FONT_PX).floor, measured: new Map([['SQ-3', 200]]) }
    const now = tableOf({})
    redrawInPlace(built.host, asElement(window), now, BOX, { fontPx: FONT_PX, sizing, isKept: true, rows: keeper.rows })
    expect(window.children[0]).toBe(before)
    expect(cellsOf(window, 'TH').map((cell) => cell.getAttribute('data-width'))).toEqual([String(sizing.floor), '200'])
    const rest = selfAndDescendants(window).find((one) => one.getAttribute('data-table-pane') === 'restRows')
    expect(rest === undefined ? null : styleMap(rest).get('width')).toBe('200px')
    expect(keeper.kept).toEqual([{ table: now, sizing }])
    expect(keeper.kept[0]?.table).toBe(now)
    expect(keeper.held).toHaveLength(0)
  })

  it('SV-5: other rows build the table again in the place of the drawn one, and the keeper holds the new table', () => {
    const built = stage()
    const window = drawnWindow(built, tableOf({}))
    const before = window.children[0]
    const keeper = keeperOf()
    const others = tableOf({ rows: [{ cells: ['z', 'Zeta'], glyph: null, target: { kind: 'task', taskUid: 11 } }] as unknown as DrawnTable['rows'] })
    redrawInPlace(built.host, asElement(window), others, BOX, { fontPx: FONT_PX, sizing: unmeasuredSizing(FONT_PX), isKept: false, rows: keeper.rows })
    const after = window.children[0]
    expect(window.children).toHaveLength(1)
    expect(after).not.toBe(before)
    expect(cellsOf(window, 'TD').map((cell) => cell.textContent)).toEqual(['z', 'Zeta'])
    expect(keeper.held.map((one) => [one.box, one.table, one.leftPx]), 'SV-20: at the place the person sent the table to').toEqual([[after, others, 35]])
  })

  it('SV-10: places the window at its box', () => {
    const built = stage()
    const window = drawnWindow(built, tableOf({}))
    redrawInPlace(built.host, asElement(window), tableOf({}), BOX, { fontPx: FONT_PX, sizing: unmeasuredSizing(FONT_PX), isKept: true, rows: keeperOf().rows })
    const style = styleMap(window)
    expect([style.get('left'), style.get('top'), style.get('width'), style.get('height')]).toEqual(['30px', '40px', '500px', '300px'])
  })
})
