// File: cr-982-a-keyed-date-in-a-table-window-waits-until-it-is-whole.test: CR-982: IN-6 in the table windows -- the date of a fix proposal (FM-8) and the two bounds of a date filter (SV-7) settle when the person leaves the field, not at each digit.

import { describe, expect, it } from 'vitest'

import { isDateEntry } from '../../src/framework/dom-screen-surface/field-editing'
import { fixControlOf, type FixCell } from '../../src/framework/dom-screen-surface/delay-fix-cells-drawing'
import { filterChangeWatch } from '../../src/framework/dom-screen-surface/table-window-reading'
import { stage, type FakeElement, type FakeEvent, type Stage } from '../fixtures/fake-browser'

const KEY = 'data-delay-fix-key'
const PART = 'data-delay-fix-part'
const BOUND = 'data-search-filter-bound'
const COLUMN = 'data-search-filter-column'
const MENU = 'data-search-filter-menu'

type Entry = FakeElement & { checked?: boolean; validity?: { badInput: boolean; valid: boolean } }

interface Bench {
  readonly date: Entry
  readonly check: Entry
  readonly since: Entry
  readonly outside: FakeElement
  readonly asked: () => number
  readonly changes: () => readonly unknown[]
  readonly fire: (target: FakeElement, type: string, key?: string) => { readonly isStopped: boolean }
  readonly key: (control: Entry, pressed: string, value: string) => void
}

function controlOf(built: Stage, attributes: Readonly<Record<string, string>>): Entry {
  const control = built.host.createElement('input') as unknown as Entry
  for (const [name, value] of Object.entries(attributes)) control.setAttribute(name, value)
  // Why: a browser mirrors the type attribute and the parent as properties; the shared fake keeps neither.
  Object.defineProperty(control, 'type', { get: () => control.getAttribute('type') ?? '' })
  Object.defineProperty(control, 'parentElement', { get: () => control.parentNode })
  return control
}

function bench(): Bench {
  const built = stage()
  const layer = built.host.createElement('div') as unknown as FakeElement
  const menu = built.host.createElement('div') as unknown as FakeElement
  menu.setAttribute(MENU, 'SQ-3')
  menu.setAttribute(COLUMN, 'SQ-3')
  const outside = built.host.createElement('div') as unknown as FakeElement
  const date = controlOf(built, { type: 'date', [KEY]: 'row-1', [PART]: 'date' })
  const check = controlOf(built, { type: 'checkbox', [KEY]: 'row-2', [PART]: 'check' })
  const since = controlOf(built, { type: 'date', [BOUND]: 'since' })
  date.value = '2026-11-30'
  since.value = ''
  menu.replaceChildren(since)
  layer.replaceChildren(date, check, menu)
  let asked = 0
  const watch = filterChangeWatch(layer as unknown as HTMLElement, () => (asked += 1), 'SQ-10')
  const fire = (target: FakeElement, type: string, key = ''): { readonly isStopped: boolean } => {
    let isStopped = false
    const event = { type, key, target, relatedTarget: null, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, preventDefault: () => (isStopped = true) } as unknown as FakeEvent
    for (let at: FakeElement | null = target; at !== null; at = at.parentNode) {
      for (const one of [...built.world.registrations]) if (one.node === at && one.type === type) one.listener(event)
    }
    // Why: the surface hears one press on the host and hands it on (T-078).
    if (type === 'pointerdown') watch.settleOnPressOutside(event as unknown as Event)
    return { isStopped }
  }
  return {
    date, check, since, outside, fire,
    asked: () => asked,
    changes: () => watch.takeFilterChanges(),
    key: (control, pressed, value) => {
      fire(control, 'keydown', pressed)
      if (control.value === value) return
      control.value = value
      fire(control, 'input')
    },
  }
}

const KEYED: readonly (readonly [string, string])[] = [
  ['1', '2026-01-30'], ['2', '2026-12-30'], ['0', '2026-12-30'], ['2', '2026-12-02'],
  ['2', '0002-12-02'], ['0', '0020-12-02'], ['2', '0202-12-02'], ['6', '2026-12-02'],
]

const picked = (value: string): unknown => ({ kind: 'fixPick', column: 'FM-8', key: 'row-1', part: 'date', value })

function keyedWhole(): Bench {
  const at = bench()
  for (const [pressed, value] of KEYED) at.key(at.date, pressed, value)
  return at
}

// Spec: IN-6, FM-8
describe('SCN-790 a day typed into the After Fix date of a proposal is taken whole', () => {
  it('no digit on the way hands out a value or asks for a frame', () => {
    const at = keyedWhole()
    expect(at.changes()).toEqual([])
    expect(at.asked()).toBe(0)
  })

  it.each([
    ['Enter', (at: Bench) => void at.fire(at.date, 'keydown', 'Enter')],
    ['the focus leaving the field', (at: Bench) => void at.fire(at.date, 'focusout')],
    ['a press outside the field', (at: Bench) => void at.fire(at.outside, 'pointerdown')],
  ])('%s hands out the whole day once', (_name, leave) => {
    const at = keyedWhole()
    leave(at)
    expect(at.changes()).toEqual([picked('2026-12-02')])
    expect(at.asked()).toBe(1)
    at.fire(at.date, 'focusout')
    expect(at.changes()).toEqual([])
  })

  it('Tab to the next part and a press inside the same field settle nothing', () => {
    const at = bench()
    at.key(at.date, '1', '2026-12-30')
    at.fire(at.date, 'keydown', 'Tab')
    at.fire(at.date, 'pointerdown')
    at.fire(at.date, 'click')
    expect(at.changes()).toEqual([])
  })

  it('a press on a check box is answered by that box after the day is taken', () => {
    const at = keyedWhole()
    at.fire(at.check, 'pointerdown')
    at.fire(at.date, 'focusout')
    expect(at.changes(), 'a redraw here would take the box from under the press').toEqual([])
    at.check.checked = true
    at.fire(at.check, 'click')
    at.fire(at.check, 'input')
    expect(at.changes()).toEqual([picked('2026-12-02'), { kind: 'fixPick', column: 'FM-1', key: 'row-2', part: 'check', value: '\u2713' }])
  })

  it('a day picked in the calendar is taken at once', () => {
    const at = bench()
    at.date.value = '2026-12-02'
    at.fire(at.date, 'input')
    expect(at.changes()).toEqual([picked('2026-12-02')])
  })

  it('the day it started with is not handed out again', () => {
    const at = bench()
    at.key(at.date, '1', '2026-01-30')
    at.key(at.date, '1', '2026-11-30')
    at.fire(at.date, 'focusout')
    expect(at.changes()).toEqual([])
  })

  it('a day left half typed goes back to the day it started with', () => {
    const at = bench()
    at.key(at.date, '2', '')
    at.date.validity = { badInput: true, valid: false }
    at.fire(at.date, 'focusout')
    expect(at.date.value).toBe('2026-11-30')
    expect(at.changes()).toEqual([])
  })

  it.each(['Delete', 'Backspace'])('%s empties the whole field at once', (pressed) => {
    const at = bench()
    expect(at.fire(at.date, 'keydown', pressed).isStopped).toBe(true)
    expect(at.date.value).toBe('')
    expect(at.changes()).toEqual([picked('')])
  })
})

// Spec: IN-6
describe('the fields whose keyed value waits', () => {
  it.each([['date', true], ['datetime-local', true], ['text', false], ['checkbox', false]])('a %s field: %s', (type, isWaiting) => {
    expect(isDateEntry({ type })).toBe(isWaiting)
  })

  it('no field at all does not wait', () => {
    expect(isDateEntry(null)).toBe(false)
  })
})

// Spec: FM-8, S-119, S-120
describe('the After Fix date refuses a day outside the range a date may have', () => {
  it('the drawn field carries the first and the last day', () => {
    const fix: FixCell = {
      key: 'row-1', check: 'off', choices: null, blankChoice: '-', date: '2026-11-30', dateNote: null, isCurrent: false,
      dateBounds: { min: '1984-01-01', max: '2049-12-31' },
    }
    const field = fixControlOf(stage().host as unknown as Document, fix, 'FM-8')
    expect([field?.getAttribute('min'), field?.getAttribute('max')]).toEqual(['1984-01-01', '2049-12-31'])
  })
})

// Spec: IN-6, SV-7
describe('SCN-791 a day typed into a bound of a date filter is taken whole', () => {
  it('the bound moves once, when the focus leaves the field', () => {
    const at = bench()
    for (const [pressed, value] of KEYED) at.key(at.since, pressed, value)
    expect(at.changes()).toEqual([])
    at.fire(at.since, 'focusout')
    expect(at.changes()).toEqual([{ kind: 'bound', column: 'SQ-3', bound: 'since', day: '2026-12-02' }])
  })
})
