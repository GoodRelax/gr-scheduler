// File: cr-1000-a-held-column-border-rebuilds-no-row.test: CR-1000: while a column border is held the pinning waits, so a pull back and forth over the limit builds no row (SV-20, SV-18); counted in elements made, never in time.

import { afterEach, describe, expect, it, vi } from 'vitest'
import { tableRowsKeeper } from '../../src/framework/dom-screen-surface/search-window-drawing'
import { stage } from '../fixtures/fake-browser'
import { stubResizeObserver } from '../fixtures/fake-resize-observer'

const LIMIT_PX = 190
const FIXED_PX = 400
const ROW_COUNT = 30
const PULLS = 10
const SIZING = { floor: 0, measured: new Map<string, number>() }
const SHOWN = { first: 0, last: ROW_COUNT, topPx: 0, wholePx: 0, heights: [] } as never
const FILTER_ENTRY = { icon: 'IC-122', isEnabled: true, isPressed: false, isArmed: false, isChosen: false, label: 'Filter' }

const columnOf = (column: string, isFixed: boolean, width: number) => ({ column, heading: column, isFixed, width, filterEntry: FILTER_ENTRY, isFiltered: false })

const tableOf = (pulledPx: number) =>
  ({
    rows: Array.from({ length: ROW_COUNT }, (_unused, at) => ({ cells: ['', `status ${at}`, `group ${at}`] })),
    showAt: null,
    columns: [columnOf('SQ-10', true, 28), columnOf('SQ-15', true, FIXED_PX - 28 + pulledPx), columnOf('SQ-6', false, 380)],
  }) as never

afterEach(() => void vi.unstubAllGlobals())

// Why: one px is left over the limit, so the first px of a pull to the right crosses it.
/** @purity non-pure */
function pinnedTable() {
  const observers = stubResizeObserver()
  const { host } = stage()
  const box = host.createElement('div')
  const clientWidthPx = FIXED_PX + LIMIT_PX
  Object.defineProperty(box, 'clientWidth', { get: () => clientWidthPx })
  const rows = tableRowsKeeper(host, () => undefined)
  rows.hold(box, { table: tableOf(0), fontPx: 10, sizing: SIZING, shown: SHOWN })
  observers.notifyContentWidth(box, clientWidthPx)
  const made = vi.spyOn(host, 'createElement')
  return { rows, pullTo: (px: number) => rows.keepWidths(tableOf(px), SIZING), madeCount: () => made.mock.calls.length, isPinned: () => !box.hasAttribute('data-table-unpinned') }
}

// Spec: SV-18, SV-20
describe('a held column border leaves the pinned columns as they are', () => {
  it('SCN-950 ten pulls over the limit and back make no element', () => {
    const at = pinnedTable()
    at.rows.noteColumnBorderHeld(true)
    for (let pull = 0; pull < PULLS; pull += 1) {
      at.pullTo(80)
      expect(at.isPinned()).toBe(true)
      at.pullTo(0)
    }
    expect(at.madeCount()).toBe(0)
  })

  it('SCN-951 the release settles the pinning once, on the width it left', () => {
    const at = pinnedTable()
    at.rows.noteColumnBorderHeld(true)
    at.pullTo(1)
    at.rows.noteColumnBorderHeld(false)
    expect(at.isPinned()).toBe(false)
    const madeAtRelease = at.madeCount()
    expect(madeAtRelease).toBeGreaterThan(ROW_COUNT)
    at.rows.noteColumnBorderHeld(false)
    expect(at.madeCount()).toBe(madeAtRelease)
  })

  it('SCN-952 a pull put back to its first width makes no element at the release', () => {
    const at = pinnedTable()
    at.rows.noteColumnBorderHeld(true)
    at.pullTo(1)
    at.pullTo(0)
    at.rows.noteColumnBorderHeld(false)
    expect(at.isPinned()).toBe(true)
    expect(at.madeCount()).toBe(0)
  })
})
