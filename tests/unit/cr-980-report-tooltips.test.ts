// File: cr-980-report-tooltips.test: CR-980: the full text of a clipped report cell -- its state machine, its place, what raises and dismisses it, and the pinned columns (RW-21, RW-10, IMPS-691).

import { afterEach, describe, expect, it, vi } from 'vitest'
import { SETTINGS_CONSTANTS } from '../../src/entity/document-model/document-settings/document-settings'
import { canPinFixedColumns, isReportColumn, minRestWidthPxOf, tableRowsKeeper } from '../../src/framework/dom-screen-surface/search-window-drawing'
import { tableCellTooltips, cellTooltipPlace, cellTooltipStateMachine } from '../../src/framework/dom-screen-surface/tooltips-drawing'
import { selfAndDescendants, stage, type FakeElement } from '../fixtures/fake-browser'
import { stubResizeObserver } from '../fixtures/fake-resize-observer'

function clippedReport(column = 'DT-7') {
  vi.useFakeTimers()
  const { host, world } = stage()
  const layer = host.createElement('div')
  const report = host.createElement('div')
  const line = host.createElement('tr')
  const oppositePane = host.createElement('tr')
  for (const row of [line, oppositePane]) row.setAttribute('data-row-at', '0')
  const cell = host.createElement('td')
  const check = host.createElement('td')
  const entry = host.createElement('input')
  const other = host.createElement('td')
  check.setAttribute('data-table-cell', column.startsWith('SQ-') ? 'SQ-10' : column === 'DT-7' ? 'DT-8' : 'FM-1')
  cell.setAttribute('data-table-cell', column)
  other.setAttribute('data-table-cell', 'DT-4')
  cell.textContent = 'Reason <example>'
  other.textContent = 'A task name'
  for (const element of [cell, other]) Object.assign(element, { scrollWidth: 101, clientWidth: 100 })
  check.append(entry)
  line.append(check, other)
  oppositePane.append(cell)
  const blank = host.createElement('div')
  const button = host.createElement('button')
  button.setAttribute('data-icon', 'IC-154')
  report.append(line, oppositePane, blank, button)
  const windows = column.startsWith('SQ-') ? [host.createElement('div'), report] : [report]
  const tips = tableCellTooltips({ host, windows, layer }, SETTINGS_CONSTANTS.iconHintDelayMs)
  const send = (type: string, target: HTMLElement, relatedTarget: HTMLElement | null = null, at: { clientX?: number; clientY?: number } = {}) => {
    const node = report as unknown as FakeElement
    const listener = world.registrations.find((one) => one.node === node && one.type === type)!.listener
    listener({ type, target: target as unknown as FakeElement, relatedTarget, currentTarget: node, defaultPrevented: false, ...at } as never)
  }
  return { layer, entry, cell, other, blank, button, tips, send, world }
}

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

// Spec: RW-21, IN-4
describe('report cell text', () => {
  const delayMs = SETTINGS_CONSTANTS.iconHintDelayMs
  it.each(['DT-7', 'FM-4', 'FM-7', 'FM-8', 'SQ-1', 'SQ-6', 'SQ-7', 'SQ-15'])('SCN-831 SCN-775 SCN-777 waits once for clipped %s', (column) => {
    const { layer, cell, send, world } = clippedReport(column)
    send('pointerover', cell)
    vi.advanceTimersByTime(delayMs - 1)
    expect(layer.textContent).toBe('')
    vi.advanceTimersByTime(1)
    expect(layer.textContent).toBe(cell.textContent)
    expect(world.markupWrites).toEqual([])
    send('pointerout', cell)
    expect(layer.textContent).toBe('')
  })

  it.each(['DT-7', 'SQ-1', 'SQ-7'])('SCN-776 SCN-841 a cell that fits never schedules a tooltip for %s', (column) => {
    const { layer, cell, send } = clippedReport(column)
    Object.assign(cell, { scrollWidth: cell.clientWidth })
    send('pointerover', cell)
    expect(vi.getTimerCount()).toBe(0)
    expect(layer.textContent).toBe('')
  })

  it('SCN-841 focus on a row whose task name fits leaves the tooltip hidden', () => {
    const { layer, cell, send, entry } = clippedReport('SQ-1')
    Object.assign(cell, { scrollWidth: cell.clientWidth })
    send('focusin', entry)
    expect(layer.textContent).toBe('')
    expect(vi.getTimerCount()).toBe(0)
  })

  it.each(['DT-7', 'FM-4', 'SQ-1'])('SCN-832 SCN-778 SCN-792 focus reads %s in the other pane immediately', (column) => {
    const { layer, cell, other, send, entry } = clippedReport(column)
    send('pointerover', other)
    send('focusin', entry)
    expect(layer.textContent).toBe(cell.textContent)
    vi.advanceTimersByTime(delayMs)
    expect(layer.textContent).toBe(cell.textContent)
    send('focusout', entry)
    expect(layer.textContent).toBe('')
  })

  it('SCN-790 Esc suppresses the same cell until another target enters', () => {
    const { layer, cell, other, tips, send } = clippedReport()
    send('pointerover', cell)
    vi.advanceTimersByTime(delayMs)
    expect(tips.isCellTooltipStanding()).toBe(true)
    tips.dismissCellTooltip()
    send('pointerout', cell)
    send('pointerover', cell)
    vi.advanceTimersByTime(delayMs)
    expect(tips.isCellTooltipStanding()).toBe(false)
    send('pointerover', other)
    vi.advanceTimersByTime(delayMs)
    expect(layer.textContent).toBe(other.textContent)
    send('scroll', other)
    expect(layer.textContent).toBe('')
  })

  it('SCN-790 after Esc neither blank room nor a scroll nor a redraw brings the same text back; an entry of the window does', () => {
    const { layer, cell, blank, button, tips, send } = clippedReport()
    send('pointerover', cell)
    vi.advanceTimersByTime(delayMs)
    tips.dismissCellTooltip()
    send('pointerout', cell, blank)
    send('pointerover', blank, cell)
    send('scroll', cell)
    tips.clear()
    send('pointerover', cell, blank)
    vi.advanceTimersByTime(delayMs)
    expect(layer.textContent).toBe('')
    send('pointerout', cell, button)
    send('pointerover', button, cell)
    send('pointerover', cell, button)
    vi.advanceTimersByTime(delayMs)
    expect(layer.textContent).toBe(cell.textContent)
  })

  it('a press on a field raises no text, even when a redraw focuses the field again; the keyboard then does', () => {
    const { layer, cell, send, entry } = clippedReport('FM-4')
    send('pointerdown', entry)
    send('focusin', entry)
    send('focusin', entry)
    expect(layer.textContent).toBe('')
    send('keydown', entry)
    send('focusin', entry)
    expect(layer.textContent).toBe(cell.textContent)
  })

  it('SCN-778 the scroll of the focus itself moves the text to where its cell now stands', () => {
    const { layer, cell, send, entry } = clippedReport()
    const standAt = (left: number, top: number) => Object.assign(cell, { getBoundingClientRect: () => ({ left, right: left + 100, top, bottom: top + 20, width: 100, height: 20 }) })
    const placeSeen = () => { const { left, top } = (layer.children[0] as HTMLElement).style; return [left, top] }
    Object.assign(layer, { getBoundingClientRect: () => ({ left: 0, right: 1000, top: 0, bottom: 1000, width: 1000, height: 1000 }) })
    standAt(700, 300)
    send('focusin', entry)
    expect(placeSeen()).toEqual(['700px', '320px'])
    standAt(200, 60)
    send('scroll', entry)
    expect(layer.textContent).toBe(cell.textContent)
    expect(placeSeen()).toEqual(['200px', '80px'])
  })

  it('SCN-778 a cell scrolled under a still pointer leaves the focused text; a moved pointer takes it', () => {
    const { layer, cell, other, send, entry } = clippedReport()
    send('pointermove', other, null, { clientX: 5, clientY: 5 })
    send('focusin', entry)
    send('pointerover', other, null, { clientX: 5, clientY: 5 })
    vi.advanceTimersByTime(delayMs)
    expect(layer.textContent).toBe(cell.textContent)
    send('pointerover', other, null, { clientX: 5, clientY: 9 })
    vi.advanceTimersByTime(delayMs)
    expect(layer.textContent).toBe(other.textContent)
  })

  it.each(['wheel', 'pointerdown'])('rows written again after a %s focus the same box without raising its text', (hand) => {
    const { layer, cell, blank, send, entry } = clippedReport()
    send('focusin', entry)
    send(hand, blank)
    send('scroll', blank)
    send('focusin', entry)
    expect(layer.textContent).toBe('')
    send('keydown', entry)
    send('focusin', entry)
    expect(layer.textContent).toBe(cell.textContent)
  })

  it('SCN-791 uses the space below, above or from the top in order', () => {
    const room = { width: 640, height: 300 }
    const cell = { left: 500, right: 600, top: 210, bottom: 240 }
    const place = (height: number) => cellTooltipPlace(cell, { width: 240, height }, room)
    expect(place(60)).toEqual({ left: 360, top: 240 })
    expect(place(61)).toEqual({ left: 360, top: 149 })
    expect(place(211)).toEqual({ left: 360, top: 0 })
  })
})

type ReportStage = ReturnType<typeof clippedReport>
const STATES = ['hidden', 'waiting', 'hovered', 'focused', 'dismissed'] as const
type State = (typeof STATES)[number]

const DELAY_MS = SETTINGS_CONSTANTS.iconHintDelayMs

// Why: each state is reached by the events a person makes, so the handlers and their guards are tested and not the table alone.
const REACH: Readonly<Record<State, (at: ReportStage) => void>> = {
  hidden: () => undefined,
  waiting: ({ send, cell }) => send('pointerover', cell),
  /** @purity non-pure */
  hovered: ({ send, cell }) => {
    send('pointerover', cell)
    vi.advanceTimersByTime(DELAY_MS)
  },
  focused: ({ send, entry }) => send('focusin', entry),
  /** @purity non-pure */
  dismissed: ({ send, cell, tips }) => {
    send('pointerover', cell)
    vi.advanceTimersByTime(DELAY_MS)
    tips.dismissCellTooltip()
  },
}

// Why: no state is published, so it is read from what the person could see next; a dismissal is asked by the way the text was raised.
/** @purity non-pure */
function stateSeen({ layer, cell, entry, send }: ReportStage, isRaisedByFocus: boolean): State {
  if (layer.textContent === '') {
    if (vi.getTimerCount() > 0) return 'waiting'
    // Why: a key was pressed before the focus moved; without one the focus is a redraw's.
    if (isRaisedByFocus) {
      send('keydown', entry)
      send('focusin', entry)
    } else send('pointerover', cell)
    return vi.getTimerCount() > 0 || layer.textContent !== '' ? 'hidden' : 'dismissed'
  }
  send('pointerout', cell)
  return layer.textContent === '' ? 'hovered' : 'focused'
}

const HAPPENINGS: Readonly<Record<string, readonly [(at: ReportStage) => void, readonly State[]]>> = {
  'the pointer enters the same cell': [({ send, cell }) => send('pointerover', cell), ['waiting', 'waiting', 'waiting', 'waiting', 'dismissed']],
  'the pointer enters another clipped cell': [({ send, other }) => send('pointerover', other), ['waiting', 'waiting', 'waiting', 'waiting', 'waiting']],
  'the pointer enters blank room': [({ send, blank }) => send('pointerover', blank), ['hidden', 'waiting', 'hovered', 'focused', 'dismissed']],
  'the pointer enters an entry of the window': [({ send, button }) => send('pointerover', button), ['hidden', 'waiting', 'hovered', 'focused', 'hidden']],
  'the keyboard focuses a box of the row': [({ send, entry }) => send('focusin', entry), ['focused', 'focused', 'focused', 'focused', 'focused']],
  'the pointer leaves the cell': [({ send, cell }) => send('pointerout', cell), ['hidden', 'hidden', 'hidden', 'focused', 'dismissed']],
  'the focus leaves the row': [({ send, entry }) => send('focusout', entry), ['hidden', 'waiting', 'hovered', 'hidden', 'dismissed']],
  'the delay elapses': [() => vi.advanceTimersByTime(DELAY_MS), ['hidden', 'hovered', 'hovered', 'focused', 'dismissed']],
  'Esc is pressed': [({ tips }) => tips.dismissCellTooltip(), ['hidden', 'waiting', 'dismissed', 'dismissed', 'dismissed']],
  'the wheel scrolls the table': [({ send, cell }) => { send('wheel', cell); send('scroll', cell) }, ['hidden', 'hidden', 'hidden', 'hidden', 'dismissed']],
  'a key scrolls the table': [({ send, entry }) => { send('keydown', entry); send('scroll', entry) }, ['hidden', 'hidden', 'hidden', 'hidden', 'dismissed']],
  'the focus scrolls its entry into view': [({ send, cell }) => send('scroll', cell), ['hidden', 'hidden', 'hidden', 'focused', 'dismissed']],
  'the report is drawn again': [({ tips }) => tips.clear(), ['hidden', 'hidden', 'hidden', 'hidden', 'dismissed']],
}

// Spec: RW-21, IN-4
describe('each state of the cell tooltip answers each happening', () => {
  const crossings = Object.entries(HAPPENINGS).flatMap(([name, [happen, targets]]) => STATES.map((source, at) => [source, name, targets[at] as State, happen] as const))
  it.each(crossings)('from %s, when %s, the tooltip is %s', (source, _name, target, happen) => {
    const at = clippedReport()
    REACH[source](at)
    happen(at)
    expect(stateSeen(at, source === 'focused')).toBe(target)
  })

  it('names a target for every state under every event', () => {
    for (const targets of Object.values(cellTooltipStateMachine)) expect(Object.keys(targets).sort()).toEqual([...STATES].sort())
  })
})

// Spec: RW-10
it.each([[189, false], [190, true], [191, true]] as const)('SCN-781 with %i px left for scrolling', (remainingPx, expected) => {
  const fixedWidthPx = 642
  for (const column of ['SQ-10', 'DT-8', 'FM-1']) {
    const minRestWidthPx = minRestWidthPxOf([{ column }])
    expect(minRestWidthPx, column).not.toBeNull()
    expect(canPinFixedColumns(fixedWidthPx + remainingPx, fixedWidthPx, minRestWidthPx!), column).toBe(expected)
  }
  expect(minRestWidthPxOf([{ column: 'SQ-7' }])).toBeNull()
})

// Spec: RW-10, IMPS-691
it.each([['DT-4', true], ['FM-5', true], ['SQ-1', false], ['RQ-2', false]] as const)('%s is a column of the report window: %s', (column, expected) => {
  expect(isReportColumn(column)).toBe(expected)
})

// Spec: RW-10, IMPS-691, IMPS-2061
describe('SCN-781 the pinning follows the width as it is drawn now', () => {
  const S_476 = 190
  const SIZING = { floor: 0, measured: new Map<string, number>() }
  const filterEntry = { icon: 'IC-122', isEnabled: true, isPressed: false, isArmed: false, isChosen: false, label: 'Filter' }
  const columnOf = (column: string, isFixed: boolean, width: number) => ({ column, heading: column, isFixed, width, filterEntry, isFiltered: false })
  const tableOf = (fixedPx: number) =>
    ({ rows: [], columns: [columnOf('DT-4', true, fixedPx), columnOf('DT-7', false, 380)] }) as never
  const SHOWN = { first: 0, last: 0, topPx: 0, wholePx: 0, heights: [] } as never

  /** @purity non-pure */
  function heldTable(fixedPx: number, clientWidthPx: number) {
    const observers = stubResizeObserver()
    const box = stage().host.createElement('div')
    let reads = 0
    Object.defineProperty(box, 'clientWidth', { get: () => { reads += 1; return clientWidthPx } })
    const rows = tableRowsKeeper(box.ownerDocument ?? stage().host, () => undefined)
    rows.hold(box, { table: tableOf(fixedPx), fontPx: 10, sizing: SIZING, shown: SHOWN })
    return { rows, box, readsOnHold: reads, settle: () => observers.notifyContentWidth(box, clientWidthPx), isPinned: () => !box.hasAttribute('data-table-unpinned') }
  }

  it('reads no width while the table is being written, only when the observer tells the settled one', () => {
    const held = heldTable(300, 300 + S_476 - 1)
    expect(held.readsOnHold).toBe(0)
    expect(held.isPinned()).toBe(true)
    held.settle()
    expect(held.isPinned()).toBe(false)
  })

  it.each([[300, 301, true, false], [301, 300, false, true]] as const)('a fixed column drawn from %i to %i px wide turns the pinning from %s to %s', (from, to, before, after) => {
    const held = heldTable(from, 300 + S_476)
    held.settle()
    expect(held.isPinned()).toBe(before)
    held.rows.keepWidths(tableOf(to), SIZING)
    expect(held.isPinned()).toBe(after)
  })

  // Spec: SV-20, IMPS-2060
  it.each([
    ['the search window', 'SQ-10', ['SQ-15', 'SQ-1'], 'SQ-2', ['SQ-10']],
    ['the diagnosis', 'DT-8', ['DT-1', 'DT-4'], 'DT-7', ['DT-8']],
    ['the proposals', 'FM-1', ['FM-3', 'FM-5'], 'FM-6', ['FM-1']],
    ['the fix log', null, ['FM-3', 'FM-5'], 'FM-6', []],
  ] as const)('SCN-781 SCN-830 a narrow %s keeps only its checkbox column in the corner, and has all its columns back when wide', (_name, check, fixed, rest, kept) => {
    const observers = stubResizeObserver()
    const box = stage().host.createElement('div')
    let clientWidthPx = 400 + S_476 - 1
    Object.defineProperty(box, 'clientWidth', { get: () => clientWidthPx })
    const pinned = [...(check === null ? [] : [check]), ...fixed]
    const table = { rows: [], showAt: check === null ? null : 0, columns: [...pinned.map((column) => columnOf(column, true, 400 / pinned.length)), columnOf(rest, false, 380)] } as never
    const rows = tableRowsKeeper(box.ownerDocument ?? stage().host, () => undefined)
    rows.hold(box, { table, fontPx: 10, sizing: SIZING, shown: SHOWN })
    const headingsIn = (pane: string) => selfAndDescendants(box as unknown as FakeElement)
      .filter((one) => one.getAttribute('data-table-pane') === pane)
      .flatMap((one) => selfAndDescendants(one).filter((cell) => cell.tagName === 'TH').map((cell) => cell.getAttribute('data-column')))
    observers.notifyContentWidth(box, clientWidthPx)
    expect([headingsIn('corner'), headingsIn('headingRest')]).toEqual([kept, [...pinned.filter((column) => column !== check), rest]])
    clientWidthPx += 1
    observers.notifyContentWidth(box, clientWidthPx)
    expect([headingsIn('corner'), headingsIn('headingRest')]).toEqual([pinned, [rest]])
  })

  // Spec: SV-20
  it('SCN-843 a redraw of the same table keeps its pinning and where it was sent to; another table starts at its left', () => {
    const held = heldTable(300, 300 + S_476 - 1)
    held.settle()
    held.box.scrollLeft = 120
    expect(held.rows.keptFor(tableOf(300))).toEqual({ isPinned: false, leftPx: 120 })
    expect(held.rows.keptFor({ rows: [], columns: [columnOf('DT-4', true, 300)] } as never)).toEqual({ isPinned: true, leftPx: 0 })
  })
})
