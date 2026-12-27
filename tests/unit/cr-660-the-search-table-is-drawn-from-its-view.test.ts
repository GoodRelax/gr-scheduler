// File: cr-660-the-search-table-is-drawn-from-its-view.test: CR-660: searchTableElement draws the table of a table window from its columns and rows (FR-151, table T-330 SV-6 / SV-17 / SV-18).

import { describe, expect, it } from 'vitest'

import type { CommandItem } from '../../src/adapter/screen-renderer/screen-renderer'
import { searchTableElement, type DrawnTable } from '../../src/framework/dom-screen-surface/search-window-drawing'
import { selfAndDescendants, stage, type FakeElement } from '../fixtures/fake-browser'

const FONT_PX = 16

const FILTER_ENTRY = {
  icon: 'IC-122',
  isEnabled: true,
  isPressed: false,
  isArmed: false,
  isChosen: false,
  label: 'Filter',
} as unknown as CommandItem

const column = (id: string, heading: string, isFixed: boolean, width: number) => ({ column: id, heading, isFixed, filterEntry: FILTER_ENTRY, width })

const COLUMNS = [column('SQ-1', 'Status', true, 80), column('SQ-3', 'Task', false, 120)]

const ROWS = [
  { cells: ['a', 'Alpha'], glyph: null, target: { kind: 'task', taskUid: 7 } },
  { cells: ['b', 'Beta'], glyph: null, target: { kind: 'commentBox', commentBoxId: 'box-1' } },
]

function drawn(view: Partial<DrawnTable>): { readonly box: FakeElement; readonly all: readonly FakeElement[] } {
  const built = stage()
  const table = { columns: COLUMNS, rows: ROWS, ...view } as unknown as DrawnTable
  const box = searchTableElement(built.host, table, FONT_PX) as unknown as FakeElement
  return { box, all: selfAndDescendants(box) }
}

const named = (all: readonly FakeElement[], tagName: string): FakeElement[] => all.filter((one) => one.tagName === tagName)

// Spec: FR-151, SV-6, SV-17, SV-18
describe('searchTableElement', () => {
  // Spec: IMPS-2060
  it('draws one heading cell per column, and each row as one line in the fixed-column pane and one in the rest', () => {
    const { all } = drawn({})
    expect(named(all, 'TH')).toHaveLength(COLUMNS.length)
    expect(named(all, 'TBODY')).toHaveLength(2)
    expect(named(all, 'TR').filter((line) => line.getAttribute('data-row-at') !== null)).toHaveLength(ROWS.length * 2)
    expect(named(all, 'TD')).toHaveLength(ROWS.length * COLUMNS.length)
  })

  // Spec: IMPS-2060
  it('gives each column its width and the panes of the fixed columns and of the rest the sum of theirs', () => {
    const { all } = drawn({})
    const tables = named(all, 'TABLE')
    expect(named(all, 'COL')).toHaveLength(COLUMNS.length * 2)
    expect(tables.map((one) => one.getAttribute('style') ?? '').filter((style) => style.includes('width:80px'))).toHaveLength(2)
    expect(tables.map((one) => one.getAttribute('style') ?? '').filter((style) => style.includes('width:120px'))).toHaveLength(2)
  })

  it('marks the fixed column on its heading and on its body cells only', () => {
    const { all } = drawn({})
    const marked = named(all, 'TH').filter((cell) => cell.getAttribute('data-fixed-column') === 'true')
    expect(marked).toHaveLength(1)
    expect(named(all, 'TD').filter((cell) => cell.getAttribute('data-fixed-column') === 'true')).toHaveLength(ROWS.length)
  })

  it('makes the first column the jump cell of a row unless the view says otherwise', () => {
    const { all } = drawn({})
    const jumps = named(all, 'TD').filter((cell) => cell.getAttribute('data-search-task') !== null || cell.getAttribute('data-search-comment-box') !== null)
    expect(jumps.map((cell) => cell.getAttribute('data-search-task') ?? cell.getAttribute('data-search-comment-box'))).toEqual(['7', 'box-1'])
  })

  it('moves the jump to the column the view names', () => {
    const { all } = drawn({ jumpAt: 1 })
    const jumps = named(all, 'TD').filter((cell) => cell.getAttribute('data-search-task') !== null)
    expect(jumps).toHaveLength(1)
    expect(jumps[0]?.textContent).toBe('Alpha')
  })

  // Spec: RW-14, RW-19, IMPS-2060
  it('draws the current row\'s frame on its cells, so no frame line stands where the fixed pane meets the rest', () => {
    const { all } = drawn({ rows: [ROWS[0], { ...ROWS[1], isCurrent: true }] as unknown as DrawnTable['rows'] })
    const current = named(all, 'TR').filter((line) => line.getAttribute('data-row-at') === '1')
    const framed = current.flatMap((line) => line.children as unknown as FakeElement[]).map((cell) => cell.getAttribute('style') ?? '')
    expect(current.every((line) => !(line.getAttribute('style') ?? '').includes('outline')), 'no frame on a line').toBe(true)
    expect(framed.every((style) => style.includes('inset 0 2px 0') && style.includes('inset 0 -2px 0')), 'top and bottom on every cell').toBe(true)
    expect(framed.map((style) => [style.includes('inset 2px 0 0'), style.includes('inset -2px 0 0')])).toEqual([[true, false], [false, true]])
  })
})
