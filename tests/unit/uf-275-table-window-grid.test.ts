// File: uf-275-table-window-grid.test: UF-275: the measured default widths of a table window, its rows placed and rewritten, and a cell's glyph (UF-182).

import { describe, expect, it } from 'vitest'

import type { CommandItem } from '../../src/adapter/screen-renderer/screen-renderer'
import { statusGlyphSvg } from '../../src/adapter/screen-renderer/table-window'
import {
  glyphElement,
  searchTableElement,
  unmeasuredSizing,
  type DrawnTable,
} from '../../src/framework/dom-screen-surface/search-window-drawing'
import { measureDefaultColumnWidths, panesWritten, rowsPlaced, rowsRewritten } from '../../src/framework/dom-screen-surface/table-window-grid-drawing'
import type { RowsShown } from '../../src/framework/dom-screen-surface/table-row-window'
import { specTable } from '../contract/spec-table'
import { selfAndDescendants, stage, styleMap, type FakeElement, type Stage } from '../fixtures/fake-browser'

const FONT_PX = 16

const FILTER_ENTRY = { icon: 'IC-122', isEnabled: true, isPressed: false, isArmed: false, isChosen: false, label: 'Filter' } as unknown as CommandItem

const column = (id: string, heading: string, isFixed: boolean, width: number | null, widthSamples: readonly string[] | null) =>
  ({ column: id, heading, isFixed, filterEntry: FILTER_ENTRY, width, isFiltered: false, widthSamples })

const COLUMNS = [column('SQ-1', 'Status', true, 80, []), column('SQ-3', 'Task', false, 120, [])]

const ROWS = [
  { cells: ['a', 'Alpha'], glyph: null, target: { kind: 'task', taskUid: 7 } },
  { cells: ['b', 'Beta'], glyph: null, target: { kind: 'task', taskUid: 8 } },
  { cells: ['c', 'Gamma'], glyph: null, target: { kind: 'task', taskUid: 9 } },
]

const tableOf = (view: Partial<DrawnTable>): DrawnTable => ({ columns: COLUMNS, rows: ROWS, ...view }) as unknown as DrawnTable

const shownOf = (first: number, last: number, heights: readonly number[], topPx: number, wholePx: number): RowsShown =>
  ({ first, last, topPx, endPx: topPx + 100, wholePx, unreadPx: 0, heights })

const asElement = (node: FakeElement): HTMLElement => node as unknown as HTMLElement

const bodyLines = (box: FakeElement): FakeElement[] =>
  selfAndDescendants(box).filter((one) => one.tagName === 'TR' && one.getAttribute('data-row-at') !== null)

const pane = (box: FakeElement, name: string): FakeElement | undefined =>
  selfAndDescendants(box).find((one) => one.getAttribute('data-table-pane') === name)

// Why: the shared fake measures by data-role only; this host gives each heading cell the width its column is given here.
function measuringHost(built: Stage, widthOfHeading: (column: string) => number): Document {
  const host = {
    createElement(tag: string): FakeElement {
      const element = built.host.createElement(tag) as unknown as FakeElement
      if (element.tagName !== 'TH') return element
      Object.defineProperty(element, 'getBoundingClientRect', {
        value: () => {
          const width = widthOfHeading(element.getAttribute('data-column') ?? '')
          return { x: 0, y: 0, width, height: 20, top: 0, left: 0, right: width, bottom: 20 }
        },
        configurable: true,
      })
      return element
    },
  }
  return host as unknown as Document
}

// Spec: UF-275, UF-182, SV-18, RW-9
describe('measureDefaultColumnWidths', () => {
  it('SV-18: answers the drawn width of each sampled column\'s heading, rounded up, and leaves the other columns out', () => {
    const built = stage()
    const host = measuringHost(built, (id) => (id === 'SQ-3' ? 141.2 : 90.6))
    const table = tableOf({ columns: [column('SQ-1', 'Status', true, null, null), column('SQ-3', 'Task', false, null, ['Alpha', 'Alpha', 'Beta'])] })
    const widths = measureDefaultColumnWidths(host, asElement(built.mount), table, FONT_PX)
    expect([...widths]).toEqual([['SQ-3', 142]])
  })

  it('RW-9: a heading read as 0 wide drops its column, so the column falls back to the floor', () => {
    const built = stage()
    const host = measuringHost(built, (id) => (id === 'SQ-1' ? 0 : 75))
    const table = tableOf({ columns: [column('SQ-1', 'Status', true, null, ['x']), column('SQ-3', 'Task', false, null, ['Alpha'])] })
    expect([...measureDefaultColumnWidths(host, asElement(built.mount), table, FONT_PX)]).toEqual([['SQ-3', 75]])
  })

  it('IMPS-2063: lays out one line per different sample, then takes the measuring box out of the layer', () => {
    const built = stage()
    const host = measuringHost(built, () => 60)
    const table = tableOf({ columns: [column('SQ-3', 'Task', false, null, ['Alpha', 'Beta', 'Alpha'])] })
    measureDefaultColumnWidths(host, asElement(built.mount), table, FONT_PX)
    const sheet = built.world.created.find((one) => one.tagName === 'TABLE')
    expect(sheet?.children.filter((one) => one.tagName === 'TR').map((line) => line.textContent)).toEqual(['Task', 'Alpha', 'Beta'])
    expect(built.mount.children).toHaveLength(0)
  })

  it('SV-18: with no sampled column, measures nothing and puts nothing in the layer', () => {
    const built = stage()
    const table = tableOf({ columns: [column('SQ-1', 'Status', true, 80, null), column('SQ-3', 'Task', false, 120, null)] })
    const widths = measureDefaultColumnWidths(built.host, asElement(built.mount), table, FONT_PX)
    expect(widths.size).toBe(0)
    expect(built.world.created).toHaveLength(0)
  })
})

describe('rowsPlaced', () => {
  it('IMPS-2059: gives the rows pane the whole height, moves each pane\'s table to the top of the shown rows and raises each read row', () => {
    const built = stage()
    const box = searchTableElement(built.host, tableOf({}), FONT_PX, unmeasuredSizing(FONT_PX), shownOf(0, 2, [0, 0], 0, 60)) as unknown as FakeElement
    rowsPlaced(asElement(box), shownOf(0, 2, [33, 0], 12, 500))
    const rows = pane(box, 'rows')
    expect(rows === undefined ? null : styleMap(rows).get('height')).toBe('500px')
    const tops = selfAndDescendants(rows ?? box).filter((one) => one.tagName === 'TABLE').map((one) => styleMap(one).get('top'))
    expect(tops).toEqual(['12px', '12px'])
    const heights = bodyLines(box).map((line) => [line.getAttribute('data-row-at'), styleMap(line).get('height') ?? null])
    expect(heights).toEqual([['0', '33px'], ['1', null], ['0', '33px'], ['1', null]])
  })

  it('IMPS-2059: a box with no rows pane is left as it is', () => {
    const built = stage()
    const box = built.host.createElement('div') as unknown as FakeElement
    rowsPlaced(asElement(box), shownOf(0, 1, [20], 0, 20))
    expect(box.styleWrites).toHaveLength(0)
  })
})

describe('rowsRewritten', () => {
  it('IMPS-2060: draws the newly shown rows into both panes, the fixed columns on the left and the rest on the right', () => {
    const built = stage()
    const table = tableOf({})
    const box = searchTableElement(built.host, table, FONT_PX, unmeasuredSizing(FONT_PX), shownOf(0, 1, [0], 0, 60)) as unknown as FakeElement
    rowsRewritten(built.host, asElement(box), table, unmeasuredSizing(FONT_PX), shownOf(1, 3, [24, 0], 20, 70))
    const fixed = pane(box, 'fixedRows')
    const rest = pane(box, 'restRows')
    const textsOf = (part: FakeElement | undefined) => (part === undefined ? [] : bodyLines(part).map((line) => [line.getAttribute('data-row-at'), line.textContent]))
    expect(textsOf(fixed)).toEqual([['1', 'b'], ['2', 'c']])
    expect(textsOf(rest)).toEqual([['1', 'Beta'], ['2', 'Gamma']])
    expect(bodyLines(box).map((line) => styleMap(line).get('height') ?? null)).toEqual(['24px', null, '24px', null])
    const rows = pane(box, 'rows')
    expect(rows === undefined ? null : styleMap(rows).get('height')).toBe('70px')
  })
})

describe('panesWritten', () => {
  // Spec: SV-20, IMPS-2060
  it('SV-20: splits the drawn box again into the same four panes, the corner holding the checkbox column alone', () => {
    const built = stage()
    const table = tableOf({ columns: [column('SQ-10', '', true, 30, null), ...COLUMNS], rows: [], showAt: 0 } as unknown as Partial<DrawnTable>)
    const held = { table, fontPx: FONT_PX, sizing: unmeasuredSizing(FONT_PX), shown: shownOf(0, 2, [0, 0], 0, 60) }
    const box = searchTableElement(built.host, table, FONT_PX, held.sizing, held.shown) as unknown as FakeElement
    const headingsIn = (name: string) => {
      const part = pane(box, name)
      return part === undefined ? null : selfAndDescendants(part).filter((one) => one.tagName === 'TH').map((one) => one.getAttribute('data-column'))
    }
    panesWritten(built.host, asElement(box), held, false)
    expect([headingsIn('corner'), headingsIn('headingRest')]).toEqual([['SQ-10'], ['SQ-1', 'SQ-3']])
    panesWritten(built.host, asElement(box), held, true)
    expect([headingsIn('corner'), headingsIn('headingRest')]).toEqual([['SQ-10', 'SQ-1'], ['SQ-3']])
    expect(['corner', 'headingRest', 'fixedRows', 'restRows'].map((name) => selfAndDescendants(box).filter((one) => one.getAttribute('data-table-pane') === name).length)).toEqual([1, 1, 1, 1])
  })
})

describe('glyphElement', () => {
  // Spec: T-774
  it('uses separate report marks and the theme colors for the face and tear', () => {
    for (const glyph of ['suspicion', 'omission'] as const) {
      expect(statusGlyphSvg(glyph)).toContain('fill="none" stroke="currentColor" stroke-width="var(--report-mark-stroke)"')
    }
    const face = statusGlyphSvg('settled')
    expect(face).toContain('fill="var(--gr-mark-S-663)" stroke="var(--gr-ground)"')
    expect(face).toContain('fill="var(--gr-mark-S-326)"')
    expect(face).toContain('stroke="var(--gr-mark-S-327)"')
  })

  // Spec: T-774, S-658, S-659, S-661, S-662
  it('draws the shapes table T-206 states, so a changed row alone turns this red', () => {
    const said = (id: string) => specTable('T-206').rows.find((row) => row.id === id)?.by['既定'] ?? ''
    const pathsIn = (text: string, around: RegExp) => [...text.matchAll(around)].map((one) => one[1])
    const drawn = (glyph: 'suspicion' | 'omission' | 'settled') => pathsIn(statusGlyphSvg(glyph), /<path d="([^"]+)"/g)
    const stated = (id: string) => pathsIn(said(id), /`([^`]+)`/g)
    expect(stated('S-658')).toHaveLength(1)
    expect(drawn('suspicion')).toEqual(stated('S-658'))
    expect(drawn('omission')).toEqual(stated('S-659'))
    expect(drawn('settled')).toEqual([...stated('S-661'), ...stated('S-662')])
    const numbersIn = (text: string) => (text.replace(/`[^`]*`/g, '').match(/\d+(\.\d+)?/g) ?? []).map(Number)
    const face = statusGlyphSvg('settled')
    const circles = [...face.matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)"/g)].map((one) => one.slice(1).map(Number))
    const [x, y, radius, leftX, leftY, rightX, rightY, eyeRadius, mouthWidth] = numbersIn(said('S-661'))
    expect(circles).toEqual([[x, y, radius], [leftX, leftY, eyeRadius], [rightX, rightY, eyeRadius]])
    expect([...face.matchAll(/stroke-width="([\d.]+)"/g)].map((one) => Number(one[1]))).toEqual([mouthWidth, ...numbersIn(said('S-662'))])
  })

  it('SQ-5: holds the status glyph of the row, hidden from assistive reading', () => {
    const built = stage()
    const box = glyphElement(built.host, 'PM-2') as unknown as FakeElement
    const written = built.world.markupWrites.filter((one) => one.node === box).map((one) => one.value)
    expect(written).toEqual([statusGlyphSvg('PM-2')])
    expect(written[0]).toContain('data-figure="glyph-PM-2"')
    expect(box.getAttribute('aria-hidden')).toBe('true')
  })

  it('SQ-5: a row with no glyph keeps the room of one and draws nothing in it', () => {
    const built = stage()
    const box = glyphElement(built.host, null) as unknown as FakeElement
    expect(built.world.markupWrites.filter((one) => one.node === box)).toEqual([])
    expect(box.children).toHaveLength(0)
    expect(box.tagName).toBe('SPAN')
    expect(styleMap(box).size).toBeGreaterThan(0)
  })
})
