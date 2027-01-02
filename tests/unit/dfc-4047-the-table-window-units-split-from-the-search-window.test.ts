// File: dfc-4047-the-table-window-units-split-from-the-search-window.test: DFC-4047: the units split from search-window-drawing.ts keep their answers: the fix cells, the filter menu's place and press, the table box.

import { afterEach, describe, expect, it, vi } from 'vitest'

import type { ScreenPart } from '../../src/adapter/screen-renderer/screen-renderer'
import { fixControlOf, fixPickOf, refuseTick, unchosenListOfTick, type FixCell } from '../../src/framework/dom-screen-surface/delay-fix-cells-drawing'
import { filterMenuPlaceIn, tableBoxIn } from '../../src/framework/dom-screen-surface/search-window-drawing'
import {
  filterColumnAbove,
  filterMenuPlacedAfterDraw,
  withPressedWindowFilter,
} from '../../src/framework/dom-screen-surface/table-filter-menu-drawing'
import { stage, type FakeElement } from '../fixtures/fake-browser'

const KEY = 'data-delay-fix-key'
const PART = 'data-delay-fix-part'
const FILTER_COLUMN = 'data-search-filter-column'
const ICON = 'data-icon'
const MENU = 'data-search-filter-menu'

interface Rect {
  readonly left: number
  readonly top: number
  readonly right: number
  readonly bottom: number
  readonly width: number
}

const rect = (left: number, top: number, width: number, height: number): Rect => ({ left, top, right: left + width, bottom: top + height, width })

// Why: a node with only what the units read, so each case says exactly what the page holds.
class Node {
  parentElement: Node | null = null
  readonly kids: Node[] = []
  readonly style: Record<string, string> = {}
  checked = false
  value = ''
  scrollLeft = 0
  isConnected = true
  focused = 0
  showPicker?: () => void

  constructor(
    readonly attributes: Record<string, string> = {},
    readonly box: Rect = rect(0, 0, 0, 0),
  ) {}

  add(...kids: Node[]): this {
    for (const kid of kids) {
      kid.parentElement = this
      this.kids.push(kid)
    }
    return this
  }

  get lastElementChild(): Node | null {
    return this.kids[this.kids.length - 1] ?? null
  }

  getAttribute(name: string): string | null {
    return this.attributes[name] ?? null
  }

  hasAttribute(name: string): boolean {
    return name in this.attributes
  }

  getBoundingClientRect(): Rect {
    return this.box
  }

  focus(): void {
    this.focused += 1
  }

  contains(node: Node): boolean {
    for (let at: Node | null = node; at !== null; at = at.parentElement) if (at === this) return true
    return false
  }

  all(): Node[] {
    return this.kids.flatMap((kid) => [kid, ...kid.all()])
  }

  // Why: the units ask for one attribute, an attribute with a value, or "thead th[...]" and "option".
  querySelectorAll(selector: string): Node[] {
    const heading = /^thead th\[([^=\]]+)="([^"]*)"\]$/.exec(selector)
    const valued = /^\[([^=\]]+)="([^"]*)"\]$/.exec(selector)
    const bare = /^\[([^=\]]+)\]$/.exec(selector)
    return this.all().filter((one) => {
      if (heading !== null) return one.attributes['tag'] === 'th' && one.attributes[heading[1] ?? ''] === heading[2]
      if (valued !== null) return one.attributes[valued[1] ?? ''] === valued[2]
      if (bare !== null) return (bare[1] ?? '') in one.attributes
      return one.attributes['tag'] === selector
    })
  }

  querySelector(selector: string): Node | null {
    return this.querySelectorAll(selector)[0] ?? null
  }
}

const asElement = <T = Element>(node: Node): T => node as unknown as T

const FIX: FixCell = { key: 'row-1', check: 'on', choices: null, blankChoice: '-', date: null, dateNote: null, isCurrent: false }

afterEach(() => {
  vi.unstubAllGlobals()
})

// Spec: FM-1, FM-8
describe('fixControlOf', () => {
  it('draws nothing for a row with no fix and for a column that is not a fix column', () => {
    const { host } = stage()
    expect(fixControlOf(host, null, 'FM-1')).toBeNull()
    expect(fixControlOf(host, undefined, 'FM-1')).toBeNull()
    expect(fixControlOf(host, FIX, 'FM-2')).toBeNull()
  })

  it('draws the check box of FM-1 ticked, and none when the row has no check', () => {
    const { host } = stage()
    const box = fixControlOf(host, FIX, 'FM-1') as unknown as FakeElement & { checked: boolean }
    expect(box.tagName).toBe('INPUT')
    expect(box.getAttribute('type')).toBe('checkbox')
    expect(box.getAttribute(KEY)).toBe('row-1')
    expect(box.getAttribute(PART)).toBe('check')
    expect(box.checked).toBe(true)
    expect(fixControlOf(host, { ...FIX, check: 'none' }, 'FM-1')).toBeNull()
  })

  it('draws the list of FM-8 with the blank choice first and the chosen choice selected', () => {
    const { host } = stage()
    const fix = { ...FIX, choices: [{ key: 'a', label: 'Keep', isChosen: false }, { key: 'b', label: 'Move', isChosen: true }] }
    const list = fixControlOf(host, fix, 'FM-8') as unknown as FakeElement
    expect(list.tagName).toBe('SELECT')
    expect(list.getAttribute(PART)).toBe('choice')
    expect(list.children.map((one) => one.getAttribute('value'))).toEqual(['', 'a', 'b'])
    expect(list.children.map((one) => one.getAttribute('selected'))).toEqual([null, null, ''])
  })

  it('draws the date field of FM-8, and nothing when the row has neither choices nor a date', () => {
    const { host } = stage()
    const field = fixControlOf(host, { ...FIX, date: '2026-12-14T08:00:00' }, 'FM-8') as unknown as FakeElement
    expect(field.getAttribute('type')).toBe('date')
    expect(field.value).toBe('2026-12-14')
    expect(fixControlOf(host, FIX, 'FM-8')).toBeNull()
  })
})

// Spec: RW-16, FM-1, FM-8
describe('fixPickOf', () => {
  it('reads a tick, a choice and a date as the pick of their row', () => {
    const tick = Object.assign(new Node({ [KEY]: 'row-1', [PART]: 'check' }), { checked: true })
    expect(fixPickOf(asElement(tick))).toEqual({ kind: 'fixPick', column: 'FM-1', key: 'row-1', part: 'check', value: '\u2713' })
    tick.checked = false
    expect(fixPickOf(asElement(tick))).toMatchObject({ part: 'check', value: '' })
    const choice = Object.assign(new Node({ [KEY]: 'row-2', [PART]: 'choice' }), { value: 'b' })
    expect(fixPickOf(asElement(choice))).toEqual({ kind: 'fixPick', column: 'FM-8', key: 'row-2', part: 'choice', value: 'b' })
    const date = Object.assign(new Node({ [KEY]: 'row-3', [PART]: 'date' }), { value: '2026-12-14' })
    expect(fixPickOf(asElement(date))).toEqual({ kind: 'fixPick', column: 'FM-8', key: 'row-3', part: 'date', value: '2026-12-14' })
  })

  it('reads nothing from a control with no row key or no fix part', () => {
    expect(fixPickOf(asElement(new Node({ [PART]: 'check' })))).toBeNull()
    expect(fixPickOf(asElement(new Node({ [KEY]: 'row-1', [PART]: 'other' })))).toBeNull()
  })
})

// Spec: FM-1, FM-8
describe('unchosenListOfTick', () => {
  const page = (listValue: string, selected: string | null): { readonly layer: Node; readonly tick: Node; readonly list: Node } => {
    const tick = new Node({ [KEY]: 'row-1', [PART]: 'check' })
    const list = Object.assign(new Node({ [KEY]: 'row-1', [PART]: 'choice' }), { value: listValue })
    if (selected !== null) list.add(new Node({ tag: 'option', value: selected, selected: '' }))
    const other = new Node({ [KEY]: 'row-2', [PART]: 'choice' })
    return { layer: new Node().add(tick, other, list), tick, list }
  }

  it('names the list of the ticked row while no choice is made', () => {
    const { layer, tick, list } = page('', null)
    expect(unchosenListOfTick(asElement(tick), asElement(layer))).toBe(list)
  })

  it('lets the tick stand once the list holds a choice, by its value or by a selected option', () => {
    const byValue = page('b', null)
    expect(unchosenListOfTick(asElement(byValue.tick), asElement(byValue.layer))).toBeNull()
    const bySelected = page('', 'a')
    expect(unchosenListOfTick(asElement(bySelected.tick), asElement(bySelected.layer))).toBeNull()
  })

  it('answers nothing for no control, a control that is not a tick, and a row with no list', () => {
    const { layer } = page('', null)
    expect(unchosenListOfTick(null, asElement(layer))).toBeNull()
    expect(unchosenListOfTick(asElement(new Node({ [KEY]: 'row-1', [PART]: 'date' })), asElement(layer))).toBeNull()
    expect(unchosenListOfTick(asElement(new Node({ [KEY]: 'row-9', [PART]: 'check' })), asElement(layer))).toBeNull()
  })
})

// Spec: FM-1, FM-8
describe('refuseTick', () => {
  it('puts the tick back and opens the list of the row', () => {
    const tick = Object.assign(new Node(), { checked: true })
    const list = new Node()
    const opened = vi.fn()
    list.showPicker = opened
    refuseTick(asElement(tick), asElement(list))
    expect(tick.checked).toBe(false)
    expect(list.focused).toBe(1)
    expect(opened).toHaveBeenCalledTimes(1)
  })

  it('leaves the list focused when the host has no picker or refuses to open it', () => {
    const tick = Object.assign(new Node(), { checked: true })
    const list = new Node()
    expect(() => refuseTick(asElement(tick), asElement(list))).not.toThrow()
    list.showPicker = () => {
      throw new Error('no user activation')
    }
    expect(() => refuseTick(asElement(tick), asElement(list))).not.toThrow()
    expect(list.focused).toBe(2)
  })
})

// Spec: RW-12
describe('tableBoxIn', () => {
  it('finds the marked table box, or the last child of a window that marks none', () => {
    const box = new Node({ 'data-table-box': '' })
    expect(tableBoxIn(asElement(new Node().add(box, new Node())))).toBe(box)
    const last = new Node()
    expect(tableBoxIn(asElement(new Node().add(new Node(), last)))).toBe(last)
  })
})

// Spec: SV-7
describe('filterMenuPlaceIn', () => {
  const window = (isFixed: boolean): Node => {
    const cell = new Node({ tag: 'th', 'data-column': 'SQ-3', ...(isFixed ? { 'data-fixed-column': '' } : {}) }, rect(140, 60, 90, 20))
    const tableBox = Object.assign(new Node({ 'data-table-box': '' }, rect(110, 50, 400, 300)), { scrollLeft: 35 })
    tableBox.add(new Node({ tag: 'thead' }).add(cell))
    return new Node({}, rect(100, 20, 420, 340)).add(tableBox)
  }

  // Why: the redrawn table keeps the place it was sent to (SV-20), so a scrolled heading stands where it is read.
  it('reads the frame, the shown table box and the pressed heading where they stand, scrolled or not', () => {
    expect(filterMenuPlaceIn(asElement(window(false)), 'SQ-3')).toEqual({
      frameLeft: 100,
      frameTop: 20,
      shownLeft: 110,
      shownRight: 510,
      shownBottom: 350,
      headingLeft: 140,
      headingBottom: 80,
      headingWidth: 90,
    })
    expect(filterMenuPlaceIn(asElement(window(true)), 'SQ-3')?.headingLeft).toBe(140)
  })

  it('has no place without a window or without the heading of the column', () => {
    expect(filterMenuPlaceIn(null, 'SQ-3')).toBeNull()
    expect(filterMenuPlaceIn(asElement(window(false)), 'SQ-9')).toBeNull()
  })
})

// Spec: SV-7, IMPS-2061
describe('filterMenuPlacedAfterDraw', () => {
  const place = { frameLeft: 100, frameTop: 20, shownLeft: 110, shownRight: 510, shownBottom: 350, headingLeft: 175, headingBottom: 80, headingWidth: 90 }

  it('places the menu under its heading and shows it only once it is pushed back', () => {
    vi.stubGlobal('requestAnimationFrame', undefined)
    const menu = new Node({ [MENU]: '' }, rect(0, 0, 120, 200))
    const drawn = new Node().add(menu)
    filterMenuPlacedAfterDraw(asElement(drawn), null, place, () => null)
    expect(menu.style).toMatchObject({ minWidth: '120px', maxHeight: '270px', left: '75px', top: '60px', opacity: '' })
  })

  it('keeps an open menu hidden until the next paint when its heading is not drawn yet', () => {
    const paints: (() => void)[] = []
    vi.stubGlobal('requestAnimationFrame', (paint: () => void) => paints.push(paint))
    const menu = new Node({ [MENU]: '' })
    const drawn = new Node().add(menu)
    const asked: string[] = []
    filterMenuPlacedAfterDraw(asElement(drawn), { column: 'SQ-3' } as never, null, (_window, column) => {
      asked.push(column)
      return null
    })
    expect(menu.style.opacity).toBe('0')
    expect(paints).toHaveLength(1)
    paints[0]?.()
    expect(asked).toEqual(['SQ-3'])
    expect(menu.style.opacity).toBe('')
  })

  it('asks for no paint when no menu is open', () => {
    const paints: (() => void)[] = []
    vi.stubGlobal('requestAnimationFrame', (paint: () => void) => paints.push(paint))
    filterMenuPlacedAfterDraw(asElement(new Node()), null, null, () => null)
    expect(paints).toHaveLength(0)
  })
})

// Spec: SV-7
describe('filterColumnAbove and withPressedWindowFilter', () => {
  const answer = { part: 'Search Window', entry: 'IC-122' } as unknown as ScreenPart
  const page = (): { readonly layer: Node; readonly inEntry: Node; readonly inMenu: Node; readonly outside: Node } => {
    const inEntry = new Node()
    const entry = new Node({ [FILTER_COLUMN]: 'SQ-3', [ICON]: 'IC-122' }).add(inEntry)
    const inMenu = new Node()
    const menu = new Node({ [FILTER_COLUMN]: 'SQ-4' }).add(inMenu)
    const layer = new Node().add(entry, menu)
    return { layer, inEntry, inMenu, outside: new Node({ [FILTER_COLUMN]: 'SQ-5', [ICON]: 'IC-122' }) }
  }

  it('finds the column of the filter entry or of the menu above a node, and stops at the layer', () => {
    const { layer, inEntry, inMenu } = page()
    expect(filterColumnAbove(asElement(inEntry), asElement(layer), true)).toBe('SQ-3')
    expect(filterColumnAbove(asElement(inEntry), asElement(layer), false)).toBeNull()
    expect(filterColumnAbove(asElement(inMenu), asElement(layer), false)).toBe('SQ-4')
    expect(filterColumnAbove(null, asElement(layer), true)).toBeNull()
  })

  it('adds the pressed column to a press on a filter entry', () => {
    const { layer, inEntry } = page()
    expect(withPressedWindowFilter(answer, asElement(inEntry), asElement(layer), () => ['a'])).toEqual({ ...answer, searchFilterColumn: 'SQ-3' })
  })

  it('adds the listed values to a press on the entry that checks or clears the listed values', () => {
    const { layer, inMenu } = page()
    const listing = { ...answer, entry: 'IC-125' } as unknown as ScreenPart
    expect(withPressedWindowFilter(listing, asElement(inMenu), asElement(layer), () => ['a'])).toEqual({ ...listing, searchFilterListed: ['a'], isInFilterMenu: true })
  })

  it('marks a press inside the menu, and leaves alone a press outside the layer or with no answer', () => {
    const { layer, inMenu, outside } = page()
    expect(withPressedWindowFilter(answer, asElement(inMenu), asElement(layer), () => null)?.isInFilterMenu).toBe(true)
    expect(withPressedWindowFilter(answer, asElement(outside), asElement(layer), () => null)).toBe(answer)
    expect(withPressedWindowFilter(null, asElement(inMenu), asElement(layer), () => null)).toBeNull()
  })
})
