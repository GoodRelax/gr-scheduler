// File: cr-973-a-redraw-keeps-the-focus-on-the-tabbed-button.test: CR-973: a redraw puts the focus back on the button a reader reached with Tab, and on nothing else (IMPS-2374).

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { drawnKeepingTabbedButton, isTabbedButton, noteTabbed } from '../../src/framework/dom-screen-surface/window-frame-drawing'

type Marks = Readonly<Record<string, string>>

interface FakeButton {
  readonly marks: Marks
  readonly holders: Marks
  isConnected: boolean
}

interface FakePage {
  buttons: FakeButton[]
  focused: FakeButton | null
  isFocusVisible: boolean
}

const buttonOf = (icon: string, taskGroup = ''): FakeButton =>
  markedButton({ 'data-icon': icon }, taskGroup === '' ? {} : { 'data-group-id': taskGroup })

const markedButton = (marks: Marks, holders: Marks = {}): FakeButton => ({ marks, holders, isConnected: true })

function elementOf(page: FakePage, button: FakeButton): HTMLElement {
  return {
    textContent: '',
    getAttribute: (name: string) => button.marks[name] ?? null,
    closest: (selector: string) => {
      const value = button.holders[selector.slice(1, -1)]
      return value === undefined ? null : { getAttribute: () => value }
    },
    get isConnected() {
      return button.isConnected
    },
    focus: () => {
      page.focused = button
    },
  } as unknown as HTMLElement
}

function rootOf(page: FakePage): Element {
  const held = new Map<FakeButton, HTMLElement>()
  const shown = (button: FakeButton): HTMLElement => {
    const one = held.get(button) ?? elementOf(page, button)
    held.set(button, one)
    return one
  }
  const layer = {
    contains: (one: HTMLElement) => page.buttons.some((button) => shown(button) === one),
    querySelectorAll: () => page.buttons.map(shown),
  }
  return {
    children: [layer],
    querySelector: (selector: string) => {
      if (page.focused === null) return null
      return selector === ':focus' || page.isFocusVisible ? shown(page.focused) : null
    },
  } as unknown as Element
}

// Why: a browser takes the focus away from an element that leaves the page.
function redraw(page: FakePage, next: FakeButton[]): void {
  for (const old of page.buttons) old.isConnected = false
  if (page.focused !== null) page.focused = null
  page.buttons = next
}

function pageOn(buttons: FakeButton[], at: number, isFocusVisible = true): FakePage {
  return { buttons, focused: buttons[at] ?? null, isFocusVisible }
}

beforeEach(() => noteTabbed(true))
afterEach(() => noteTabbed(false))

describe('IMPS-2374 -- the focus after a redraw', () => {
  it('moves for no button a pointer press left the focus on, although the browser draws the focus ring', () => {
    noteTabbed(false)
    const page = pageOn([buttonOf('IC-1')], 0)
    drawnKeepingTabbedButton(rootOf(page), () => redraw(page, [buttonOf('IC-1')]))
    expect(page.focused).toBeNull()
    expect(isTabbedButton({ tagName: 'BUTTON', matches: () => true })).toBe(false)
  })

  it('goes to the same button of the same task group', () => {
    const page = pageOn([buttonOf('IC-1', 'g-1'), buttonOf('IC-1', 'g-2')], 1)
    const next = [buttonOf('IC-9'), buttonOf('IC-1', 'g-1'), buttonOf('IC-1', 'g-2')]
    drawnKeepingTabbedButton(rootOf(page), () => redraw(page, next))
    expect(page.focused).toBe(next[2])
  })

  it('goes to the same one of two buttons that read alike', () => {
    const page = pageOn([buttonOf('IC-1'), buttonOf('IC-1')], 1)
    const next = [buttonOf('IC-1'), buttonOf('IC-1')]
    drawnKeepingTabbedButton(rootOf(page), () => redraw(page, next))
    expect(page.focused).toBe(next[1])
  })

  it('goes nowhere when a row of a list that reads alike is gone', () => {
    const page = pageOn([buttonOf('IC-136'), buttonOf('IC-136'), buttonOf('IC-136')], 1)
    drawnKeepingTabbedButton(rootOf(page), () => redraw(page, [buttonOf('IC-136'), buttonOf('IC-136')]))
    expect(page.focused).toBeNull()
  })

  it('goes nowhere when one notification gives its place to another', () => {
    const page = pageOn([markedButton({ 'data-notification': 'RS-1' })], 0)
    drawnKeepingTabbedButton(rootOf(page), () => redraw(page, [markedButton({ 'data-notification': 'RS-2' })]))
    expect(page.focused).toBeNull()
  })

  it.each([
    ['its name', { 'data-icon': 'IC-21', 'aria-label': 'Screen Language' }, { 'data-icon': 'IC-21', 'aria-label': 'Other' }],
    ['maximize to restore', { 'data-icon': 'IC-130' }, { 'data-icon': 'IC-131' }],
    ['not chosen to chosen', { 'data-icon': 'IC-68' }, { 'data-icon': 'IC-67' }],
  ])('goes to the button whose press changed %s', (_, before, after) => {
    const page = pageOn([markedButton(before)], 0)
    const next = [markedButton(after)]
    drawnKeepingTabbedButton(rootOf(page), () => redraw(page, next))
    expect(page.focused).toBe(next[0])
  })

  it('goes to the row of the same person, not to the first row that reads alike', () => {
    const rowOf = (icon: string, uid: string): FakeButton => markedButton({ 'data-icon': icon }, { 'data-uid': uid })
    const page = pageOn([rowOf('IC-68', '1'), rowOf('IC-68', '2')], 1)
    const next = [rowOf('IC-68', '1'), rowOf('IC-67', '2')]
    drawnKeepingTabbedButton(rootOf(page), () => redraw(page, next))
    expect(page.focused).toBe(next[1])
  })

  it('goes nowhere when the same button is not on the screen', () => {
    const page = pageOn([buttonOf('IC-1')], 0)
    drawnKeepingTabbedButton(rootOf(page), () => redraw(page, [buttonOf('IC-2')]))
    expect(page.focused).toBeNull()
  })

  it('is left alone when the draw itself put the focus elsewhere', () => {
    const page = pageOn([buttonOf('IC-1')], 0)
    const next = [buttonOf('IC-1'), buttonOf('IC-2')]
    drawnKeepingTabbedButton(rootOf(page), () => {
      redraw(page, next)
      page.focused = next[1] ?? null
    })
    expect(page.focused).toBe(next[1])
  })

  it('is not put back on a button a reader pressed with the mouse', () => {
    const page = pageOn([buttonOf('IC-1')], 0, false)
    drawnKeepingTabbedButton(rootOf(page), () => redraw(page, [buttonOf('IC-1')]))
    expect(page.focused).toBeNull()
  })
})

describe('IMPS-2374 -- which focused element is a tabbed button', () => {
  const elementWith = (tagName: string, isFocusVisible: boolean) => ({ tagName, matches: () => isFocusVisible })

  it.each([
    ['a button under a shown focus', elementWith('BUTTON', true), true],
    ['a button pressed with the mouse', elementWith('BUTTON', false), false],
    ['a text field', elementWith('INPUT', true), false],
    ['nothing', null, false],
  ])('%s', (_, node, expected) => {
    expect(isTabbedButton(node)).toBe(expected)
  })
})
