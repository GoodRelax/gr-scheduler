// File: cr-980-report-tooltips.test: CR-980: the full text of a clipped report cell -- its state machine, its place, what raises and dismisses it, and the pinned columns (RW-21, RW-10, IMPS-691).

import { afterEach, describe, expect, it, vi } from 'vitest'
import { SETTINGS_CONSTANTS } from '../../src/entity/document-model/document-settings/document-settings'
import { canPinReportColumns, isReportColumn } from '../../src/framework/dom-screen-surface/search-window-drawing'
import {
  reportCellTooltips, reportTooltipPlace, reportTooltipStateMachine,
} from '../../src/framework/dom-screen-surface/tooltips-drawing'
import { stage, type FakeElement } from '../fixtures/fake-browser'

const states = ['hidden', 'waiting', 'hovered', 'focused', 'dismissed'] as const

// Spec: RW-21
describe('reportTooltipStateMachine', () => {
  const transitions = {
    PointerEntered: ['waiting', 'waiting', 'waiting', 'waiting', 'waiting'],
    FocusEntered: ['focused', 'focused', 'focused', 'focused', 'focused'],
    PointerLeft: ['ignore', 'hidden', 'hidden', 'ignore', 'ignore'],
    FocusLeft: ['ignore', 'ignore', 'ignore', 'hidden', 'ignore'],
    DelayElapsed: ['ignore', 'hovered', 'ignore', 'ignore', 'ignore'],
    EscapePressed: ['ignore', 'ignore', 'dismissed', 'dismissed', 'ignore'],
    Cleared: ['ignore', 'hidden', 'hidden', 'hidden', 'hidden'],
  }
  for (const event of Object.keys(transitions) as (keyof typeof transitions)[]) {
    it.each(states.map((source, at) => [source, transitions[event][at]] as const))(event + ' from %s yields %s', (source, target) => {
      expect(reportTooltipStateMachine[event][source]).toBe(target)
    })
  }
})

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
  check.setAttribute('data-report-cell', column === 'DT-7' ? 'DT-8' : 'FM-1')
  cell.setAttribute('data-report-cell', column)
  other.setAttribute('data-report-cell', 'DT-4')
  cell.textContent = 'Reason <example>'
  other.textContent = 'A task name'
  for (const element of [cell, other]) Object.assign(element, { scrollWidth: 101, clientWidth: 100 })
  check.append(entry)
  line.append(check, other)
  oppositePane.append(cell)
  report.append(line, oppositePane)
  const tips = reportCellTooltips(host, report, layer, SETTINGS_CONSTANTS.iconHintDelayMs)
  const send = (type: string, target: HTMLElement) => {
    const node = report as unknown as FakeElement
    const listener = world.registrations.find((one) => one.node === node && one.type === type)!.listener
    listener({ type, target: target as unknown as FakeElement, currentTarget: node, defaultPrevented: false })
  }
  return { layer, entry, cell, other, tips, send, world }
}

afterEach(() => vi.useRealTimers())

// Spec: RW-21, IN-4
describe('report cell text', () => {
  const delayMs = SETTINGS_CONSTANTS.iconHintDelayMs
  it.each(['DT-7', 'FM-4', 'FM-7', 'FM-8'])('SCN-775 SCN-777 waits once for clipped %s', (column) => {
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

  it('SCN-776 a cell that fits never schedules a tooltip', () => {
    const { layer, cell, send } = clippedReport()
    Object.assign(cell, { scrollWidth: cell.clientWidth })
    send('pointerover', cell)
    expect(vi.getTimerCount()).toBe(0)
    expect(layer.textContent).toBe('')
  })

  it.each(['DT-7', 'FM-4'])('SCN-778 SCN-792 focus reads %s in the other pane immediately', (column) => {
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
    expect(tips.isReportTooltipStanding()).toBe(true)
    tips.dismissReportTooltip()
    send('pointerout', cell)
    send('pointerover', cell)
    vi.advanceTimersByTime(delayMs)
    expect(tips.isReportTooltipStanding()).toBe(false)
    send('pointerover', other)
    vi.advanceTimersByTime(delayMs)
    expect(layer.textContent).toBe(other.textContent)
    send('scroll', other)
    expect(layer.textContent).toBe('')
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

  it('SCN-791 uses the space below, above or from the top in order', () => {
    const room = { width: 640, height: 300 }
    const cell = { left: 500, right: 600, top: 210, bottom: 240 }
    const place = (height: number) => reportTooltipPlace(cell, { width: 240, height }, room)
    expect(place(60)).toEqual({ left: 360, top: 240 })
    expect(place(61)).toEqual({ left: 360, top: 149 })
    expect(place(211)).toEqual({ left: 360, top: 0 })
  })
})

// Spec: RW-10
it.each([[189, false], [190, true], [191, true]] as const)('SCN-781 with %i px left for scrolling', (remainingPx, expected) => {
  const fixedWidthPx = 642
  expect(canPinReportColumns(fixedWidthPx + remainingPx, fixedWidthPx)).toBe(expected)
})

// Spec: RW-10, IMPS-691
it.each([['DT-4', true], ['FM-5', true], ['SQ-1', false], ['RQ-2', false]] as const)('%s is a column of the report window: %s', (column, expected) => {
  expect(isReportColumn(column)).toBe(expected)
})
