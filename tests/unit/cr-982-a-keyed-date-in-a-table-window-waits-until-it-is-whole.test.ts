// File: cr-982-a-keyed-date-in-a-table-window-waits-until-it-is-whole.test: CR-982: IN-6 in the table windows -- the date of a fix proposal (FM-8) and the two bounds of a date filter (SV-7) settle when the person leaves the field, not at each digit.

import { describe, expect, it } from 'vitest'

import { delayDiagnosisReportWithPick, type DelayFixHoldingWindow } from '../../src/adapter/screen-renderer/delay-fix-tables'
import { isDateEntry } from '../../src/framework/dom-screen-surface/field-editing'
import { fixControlOf, type FixCell } from '../../src/framework/dom-screen-surface/delay-fix-cells-drawing'
import { drawnUnlessHeld, filterChangeWatch } from '../../src/framework/dom-screen-surface/table-window-reading'
import { leaveDate } from '../../src/framework/dom-screen-surface/window-frame-drawing'
import { stage, type FakeElement, type FakeEvent, type Stage } from '../fixtures/fake-browser'

const KEY = 'data-delay-fix-key'
const PART = 'data-delay-fix-part'
const BOUND = 'data-search-filter-bound'
const COLUMN = 'data-search-filter-column'
const MENU = 'data-search-filter-menu'

type Entry = FakeElement & { checked?: boolean; validity?: { badInput: boolean; valid: boolean }; isOpen?: boolean }

interface Bench {
  readonly date: Entry
  readonly check: Entry
  readonly since: Entry
  readonly outside: FakeElement
  readonly until: Entry
  readonly list: Entry
  readonly asked: () => number
  readonly hostListenerCount: () => number
  readonly isDrawHeld: () => boolean
  readonly noteStands: (isStanding: boolean) => void
  readonly changes: () => readonly unknown[]
  readonly takeBack: () => void
  readonly close: () => void
  readonly starts: () => readonly string[]
  readonly fire: (target: FakeElement, type: string, key?: string, pointerId?: number) => { readonly isStopped: boolean }
  readonly key: (control: Entry, pressed: string, value: string) => void
}

function controlOf(built: Stage, attributes: Readonly<Record<string, string>>): Entry {
  const control = built.host.createElement('input') as unknown as Entry
  for (const [name, value] of Object.entries(attributes)) control.setAttribute(name, value)
  // Why: a browser mirrors the type attribute and the parent as properties; the shared fake keeps neither.
  Object.defineProperty(control, 'type', { get: () => control.getAttribute('type') ?? '' })
  Object.defineProperty(control, 'parentElement', { get: () => control.parentNode })
  Object.defineProperty(control, 'isConnected', { get: () => true })
  Object.defineProperty(control, 'matches', { value: (selector: string) => selector === ':open' && control.isOpen === true })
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
  const until = controlOf(built, { type: 'date', [BOUND]: 'until' })
  const list = controlOf(built, { [KEY]: 'row-3', [PART]: 'choice' })
  date.value = '2026-11-30'
  date.setAttribute('value', '2026-11-30')
  until.value = ''
  since.value = ''
  menu.replaceChildren(since, until)
  layer.replaceChildren(date, check, list, menu)
  let asked = 0
  const started: string[] = []
  for (const [name, control] of [['date', date], ['since', since]] as const) Object.assign(control, { blur: () => undefined, focus: () => started.push(name) })
  let isNoteStanding = false
  const watch = filterChangeWatch(layer as unknown as HTMLElement, () => (asked += 1), 'SQ-10', undefined, { host: built.host as unknown as Document, isEnterTaken: () => isNoteStanding })
  const fire = (target: FakeElement, type: string, key = '', pointerId = 1): { readonly isStopped: boolean } => {
    let isStopped = false
    const event = { type, key, target, pointerId, relatedTarget: null, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, preventDefault: () => (isStopped = true) } as unknown as FakeEvent
    for (let at: FakeElement | null = target; at !== null; at = at.parentNode) {
      for (const one of [...built.world.registrations]) if (one.node === at && one.type === type) one.listener(event)
    }
    // Why: the surface hears one press on the host and hands it on (T-078).
    if (type === 'pointerdown') watch.settleOnPressOutside(event as unknown as Event)
    for (const one of [...(built.hostListeners ?? [])]) if (one.type === type) one.listener(event)
    return { isStopped }
  }
  return {
    date, check, since, until, list, outside, fire,
    isDrawHeld: () => watch.isDrawHeld(),
    noteStands: (isStanding) => void (isNoteStanding = isStanding),
    asked: () => asked,
    hostListenerCount: () => (built.hostListeners ?? []).length,
    changes: () => watch.takeFilterChanges(),
    takeBack: () => void watch.takeBackDate(),
    close: () => watch.closeDate(),
    starts: () => started,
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

function emptied(at: Bench, control: Entry, pressed: string): void {
  for (const isLast of [false, false, true]) {
    expect(at.fire(control, 'keydown', pressed).isStopped).toBe(false)
    const isFirst = control.value !== ''
    control.value = ''
    control.validity = { badInput: !isLast, valid: isLast }
    if (isFirst) at.fire(control, 'input')
    if (!isLast) expect(at.changes(), 'a part still stands').toEqual([])
    at.fire(control, 'keyup', pressed)
  }
}

function keyedWhole(): Bench {
  const at = bench()
  for (const [pressed, value] of KEYED) at.key(at.date, pressed, value)
  return at
}

// Spec: IN-6, FM-8
describe('SCN-870 a day typed into the After Fix date of a proposal is taken whole', () => {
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

  it('a press on a check box takes the day at once, and the box answers after it', () => {
    const at = keyedWhole()
    at.fire(at.check, 'pointerdown')
    at.fire(at.date, 'focusout')
    expect(at.isDrawHeld(), 'a redraw here would take the box from under the press').toBe(true)
    at.check.checked = true
    at.fire(at.check, 'pointerup')
    at.fire(at.check, 'input')
    expect(at.changes()).toEqual([picked('2026-12-02'), { kind: 'fixPick', column: 'FM-1', key: 'row-2', part: 'check', value: '\u2713' }])
    expect(at.isDrawHeld()).toBe(false)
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

  it('a day left half typed, or outside the range of a date, goes back to the day it started with', () => {
    for (const validity of [{ badInput: true, valid: false }, { badInput: false, valid: false }]) {
      const at = bench()
      at.fire(at.date, 'keydown', '2')
      at.date.value = validity.badInput ? '' : '0026-12-02'
      at.date.validity = validity
      at.fire(at.date, 'input')
      at.fire(at.date, 'focusout')
      expect(at.date.value).toBe('2026-11-30')
      expect(at.changes()).toEqual([])
    }
  })

  // Why: as Chromium sends it: input for the first part deleted only, since the value is empty from then on.
  it.each(['Delete', 'Backspace'])('%s is left to the browser, and the press that clears the last part takes the empty field at once (IN-5a, IN-6)', (pressed) => {
    const at = bench()
    emptied(at, at.date, pressed)
    expect(at.changes()).toEqual([picked('')])
    expect(at.date.value, 'the proposed day stands again (IMPS-664)').toBe('2026-11-30')
    expect(at.starts(), 'a day typed anew starts at its first part').toEqual(['date'])
    at.fire(at.date, 'focusout')
    expect(at.changes()).toEqual([])
  })

  it('a bound emptied the same way is taken as no day at once, and emptied again is no change', () => {
    const at = bench()
    at.since.value = '2026-12-02'
    emptied(at, at.since, 'Delete')
    expect(at.changes()).toEqual([{ kind: 'bound', column: 'SQ-3', bound: 'since', day: null }])
    at.fire(at.since, 'keydown', 'Delete')
    at.fire(at.since, 'keyup', 'Delete')
    at.fire(at.since, 'focusout')
    expect(at.changes()).toEqual([])
  })

  // Why: Chromium answers that an entry holding only a typed 0 is empty.
  it('a 0 typed into an empty bound is half typed, not emptied, and the caret stays', () => {
    const at = bench()
    at.since.validity = { badInput: false, valid: true }
    at.fire(at.since, 'keydown', '0')
    at.fire(at.since, 'keyup', '0')
    expect(at.starts()).toEqual([])
    expect(at.changes()).toEqual([])
  })

  it('a part deleted while the others stand is half typed, not emptied', () => {
    const at = bench()
    at.fire(at.date, 'keydown', 'Delete')
    at.date.value = ''
    at.date.validity = { badInput: true, valid: false }
    at.fire(at.date, 'input')
    at.fire(at.date, 'keyup', 'Delete')
    expect(at.changes()).toEqual([])
  })

  it('Enter goes to a notification that stands, and the next Enter takes the day (NT-8)', () => {
    const at = keyedWhole()
    at.noteStands(true)
    at.fire(at.date, 'keydown', 'Enter')
    expect(at.changes()).toEqual([])
    at.noteStands(false)
    at.fire(at.date, 'keydown', 'Enter')
    expect(at.changes()).toEqual([picked('2026-12-02')])
  })
})

const TAKEN = [picked('2026-12-02')]

// Why: each row is one way out of a keyed day; none waits for a later event, and none hands the day out twice.
// Spec: IN-6, R4
describe('every event after a day is keyed: taken at once, or still keyed', () => {
  it.each<readonly [string, (at: Bench) => void, readonly unknown[]]>([
    ['Enter', (at) => void at.fire(at.date, 'keydown', 'Enter'), TAKEN],
    ['the focus leaves', (at) => void at.fire(at.date, 'focusout'), TAKEN],
    ['a press outside the window', (at) => void at.fire(at.outside, 'pointerdown'), TAKEN],
    ['a press on a check box that is let go elsewhere', (at) => (at.fire(at.check, 'pointerdown'), void at.fire(at.outside, 'pointerup')), TAKEN],
    ['a press on a list closed without a choice', (at) => (at.fire(at.list, 'pointerdown'), void at.fire(at.list, 'pointerup')), TAKEN],
    ['a key into another date', (at) => void at.fire(at.until, 'keydown', 'Delete'), TAKEN],
    ['Tab', (at) => void at.fire(at.date, 'keydown', 'Tab'), []],
    ['an arrow key', (at) => void at.fire(at.date, 'keydown', 'ArrowRight'), []],
    ['a press inside the field', (at) => void at.fire(at.date, 'pointerdown'), []],
  ])('%s', (_name, leave, taken) => {
    const at = keyedWhole()
    leave(at)
    expect(at.changes()).toEqual(taken)
    at.fire(at.date, 'focusout')
    at.fire(at.check, 'pointerdown')
    expect([...taken, ...at.changes()], 'the day is handed out once').toEqual(TAKEN)
  })

  it.each([['a press on the field', 'pointerdown', ''], ['F4', 'keydown', 'F4'], ['Space', 'keydown', ' ']])('a day picked in the calendar opened by %s is taken at once, keys before it or not', (_name, type, key) => {
    const at = bench()
    at.key(at.date, '1', '2026-01-30')
    at.fire(at.date, type, key)
    at.date.value = '2026-12-15'
    at.fire(at.date, 'input')
    expect(at.changes()).toEqual([picked('2026-12-15')])
  })

  it('a day keyed into since stays when until is emptied next', () => {
    const at = bench()
    for (const [pressed, value] of KEYED) at.key(at.since, pressed, value)
    at.fire(at.until, 'pointerdown')
    at.fire(at.since, 'focusout')
    at.fire(at.until, 'keydown', 'Delete')
    expect(at.changes()).toEqual([{ kind: 'bound', column: 'SQ-3', bound: 'since', day: '2026-12-02' }])
  })
})

// Spec: IN-6, IN-1, IMPS-2055
describe('the drawing waits while a day is keyed and while the press that took it lasts', () => {
  it('waits from the first key to the release, and for a list or a calendar the press opened', () => {
    const at = keyedWhole()
    expect(at.isDrawHeld()).toBe(true)
    at.fire(at.list, 'pointerdown')
    expect(at.isDrawHeld()).toBe(true)
    at.list.isOpen = true
    at.fire(at.list, 'pointerup')
    expect(at.isDrawHeld()).toBe(true)
    at.list.isOpen = false
    const before = at.asked()
    at.fire(at.outside, 'pointermove')
    expect(at.asked(), 'the closed list asks for the drawing that waited').toBe(before + 1)
    expect(at.isDrawHeld()).toBe(false)
    at.fire(at.outside, 'pointermove')
    expect(at.asked(), 'nothing is asked once it is drawn').toBe(before + 1)
    expect(at.hostListenerCount(), 'the page is listened to only while the press lasts').toBe(0)
  })

  it('a press outside the window holds no drawing', () => {
    const at = keyedWhole()
    at.fire(at.outside, 'pointerdown')
    expect(at.isDrawHeld()).toBe(false)
  })

  it('a drawing that waited is drawn by the next frame, and a closing window does not wait', () => {
    let isHeld = true
    const drawn: unknown[] = []
    const draw = drawnUnlessHeld((panel) => void drawn.push(panel), () => isHeld)
    const panel = { title: 'x' } as never
    draw(panel, true, () => new Map())
    expect(drawn).toEqual([])
    draw(null, true, () => new Map())
    expect(drawn).toEqual([null])
    draw(panel, true, () => new Map())
    isHeld = false
    draw(panel, false, () => new Map())
    draw(panel, false, () => new Map())
    expect(drawn).toEqual([null, panel])
  })
})

const LAST_KEY = ['6', '2026-12-02'] as const

// Why: whichever event ends an entry, no later one finds a value to bring back, a drawing that waits or a page listener.
// Spec: IN-4, IN-6, NFR-010, R4
describe('every way an entry ends leaves nothing behind', () => {
  it.each<readonly [string, (at: Bench) => void, readonly unknown[], string]>([
    ['Enter settles it', (at) => void at.fire(at.date, 'keydown', 'Enter'), TAKEN, '2026-12-02'],
    ['the focus leaves it', (at) => void at.fire(at.date, 'focusout'), TAKEN, '2026-12-02'],
    ['a press in the window settles it', (at) => (at.fire(at.check, 'pointerdown'), void at.fire(at.check, 'pointerup')), TAKEN, '2026-12-02'],
    ['a press in the window loses its pointer', (at) => (at.fire(at.check, 'pointerdown'), void at.fire(at.check, 'lostpointercapture')), TAKEN, '2026-12-02'],
    ['Esc takes it back', (at) => at.takeBack(), [], '2026-11-30'],
    ['the window closes', (at) => at.close(), [], '2026-11-30'],
    ['a press closes the window under it', (at) => (at.fire(at.check, 'pointerdown'), at.close()), TAKEN, '2026-12-02'],
    ['the window closes under an open list', (at) => (at.fire(at.list, 'pointerdown'), (at.list.isOpen = true), at.fire(at.list, 'pointerup'), at.close()), TAKEN, '2026-12-02'],
  ])('%s', (_name, finish, taken, shown) => {
    const at = keyedWhole()
    finish(at)
    expect([at.changes(), at.date.value]).toEqual([taken, shown])
    expect([at.isDrawHeld(), at.hostListenerCount()]).toEqual([false, 0])
    const asked = at.asked()
    at.takeBack()
    at.fire(at.outside, 'pointermove')
    at.fire(at.date, 'focusout')
    expect([at.changes(), at.date.value, at.asked()]).toEqual([[], shown, asked])
  })

  it.each(['ArrowLeft', 'ArrowRight', 'Shift', 'Control', 'Tab', 'Escape'])('%s alone types nothing, so the drawing does not wait', (pressed) => {
    const at = bench()
    at.fire(at.date, 'keydown', pressed)
    at.fire(at.date, 'keyup', pressed)
    expect(at.isDrawHeld()).toBe(false)
  })

  it('an arrow among the parts of a day being typed keeps the day keyed', () => {
    const at = bench()
    at.key(at.date, '1', '2026-01-30')
    at.fire(at.date, 'keydown', 'ArrowRight')
    at.key(at.date, ...LAST_KEY)
    expect([at.isDrawHeld(), at.changes()]).toEqual([true, []])
  })

  it('another pointer let go does not end the press that the drawing waits for', () => {
    const at = keyedWhole()
    at.fire(at.check, 'pointerdown', '', 1)
    at.fire(at.outside, 'pointerup', '', 2)
    expect(at.isDrawHeld()).toBe(true)
    at.fire(at.check, 'pointerup', '', 1)
    expect(at.isDrawHeld()).toBe(false)
  })

  it('a window drawn away tells its closing once', () => {
    let closed = 0
    const draw = drawnUnlessHeld(() => undefined, () => true, () => (closed += 1))
    draw(null, true, () => new Map())
    draw(null, false, () => new Map())
    expect(closed).toBe(1)
  })
})

// Spec: WB-8, WB-9, GR-28
describe('a window whose drawing waits still follows the pointer that moves it', () => {
  it('draws the held content at the asked place, size and column widths, then the content that waited', () => {
    let isHeld = false
    const drawn: unknown[] = []
    const draw = drawnUnlessHeld((panel) => void drawn.push(panel), () => isHeld)
    const panelOf = (word: string, x: number, width: number) => ({ word, at: { x, y: 0 }, size: null, canvas: null, columns: [{ column: 'DT-1', heading: word, width }] })
    const ask = (panel: unknown, isChanged: boolean): void => draw(panel as never, isChanged, () => new Map())
    ask(panelOf('old', 0, 50), true)
    isHeld = true
    ask(panelOf('new', 30, 80), true)
    ask(panelOf('new', 30, 80), false)
    const moved = { ...panelOf('old', 30, 80), columns: [{ column: 'DT-1', heading: 'old', width: 80 }] }
    expect(drawn).toEqual([panelOf('old', 0, 50), moved])
    isHeld = false
    ask(panelOf('new', 30, 80), false)
    expect(drawn).toEqual([panelOf('old', 0, 50), moved, panelOf('new', 30, 80)])
  })
})

// Spec: IN-6, IN-5a, FM-8, SV-7
describe('a press outside a date lets go of it, so the next key is not keyed into it', () => {
  it.each([['outside the window', false, 'none'], ['elsewhere in the window', true, 'window'], ['on the date itself', null, 'date']] as const)('a press %s', (_name, isInside, focusedAfter) => {
    const built = stage()
    const layer = built.host.createElement('div') as unknown as FakeElement
    const root = built.host.createElement('div') as unknown as FakeElement
    const date = controlOf(built, { type: 'date', [KEY]: 'row-1', [PART]: 'date' })
    const cell = built.host.createElement('div') as unknown as FakeElement
    const schedule = built.host.createElement('div') as unknown as FakeElement
    let focused = 'date'
    Object.assign(root, { focus: () => (focused = 'window') })
    Object.assign(date, { blur: () => (focused = 'none') })
    root.replaceChildren(date, cell)
    layer.replaceChildren(root)
    const host = { activeElement: date } as unknown as Document
    const pressed = isInside === null ? date : isInside ? cell : schedule
    expect(leaveDate(host, layer as unknown as HTMLElement, pressed as unknown as Element)).toBe(focusedAfter !== 'date')
    expect(focused).toBe(focusedAfter)
  })
})

// Spec: IMPS-664, RW-16
describe('the tick that came with a typed date goes with it', () => {
  it('a date typed and then emptied leaves the row unticked, with no date of its own', () => {
    const change = (value: string) => ({ kind: 'fixPick', column: 'FM-8', key: 'row-1', part: 'date', value }) as const
    const typed = delayDiagnosisReportWithPick<DelayFixHoldingWindow>({}, change('2026-12-02'))
    expect(typed.fixes?.picks['row-1']).toMatchObject({ date: '2026-12-02', checked: true })
    expect(delayDiagnosisReportWithPick(typed, change('')).fixes?.picks['row-1']).toMatchObject({ date: null, checked: false })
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
      dateBounds: { min: '1984-01-01', max: '2149-12-31' },
    }
    const field = fixControlOf(stage().host as unknown as Document, fix, 'FM-8')
    expect([field?.getAttribute('min'), field?.getAttribute('max')]).toEqual(['1984-01-01', '2149-12-31'])
  })
})

// Spec: IN-6, SV-7
describe('SCN-871 a day typed into a bound of a date filter is taken whole', () => {
  it('the bound moves once, when the focus leaves the field', () => {
    const at = bench()
    for (const [pressed, value] of KEYED) at.key(at.since, pressed, value)
    expect(at.changes()).toEqual([])
    at.fire(at.since, 'focusout')
    expect(at.changes()).toEqual([{ kind: 'bound', column: 'SQ-3', bound: 'since', day: '2026-12-02' }])
  })
})
