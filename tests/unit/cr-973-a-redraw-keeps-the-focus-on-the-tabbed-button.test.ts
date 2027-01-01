// File: cr-973-a-redraw-keeps-the-focus-on-the-tabbed-button.test: CR-973: a redraw puts the focus back on the button a reader reached with Tab, and on nothing else (IMPS-2374).

import { describe, expect, it } from 'vitest'

import { drawnKeepingTabbedButton } from '../../src/framework/dom-screen-surface/window-frame-drawing'

interface FakeButton {
  readonly icon: string
  readonly taskGroup: string
  isConnected: boolean
}

interface FakePage {
  buttons: FakeButton[]
  focused: FakeButton | null
  isFocusVisible: boolean
}

const buttonOf = (icon: string, taskGroup = ''): FakeButton => ({ icon, taskGroup, isConnected: true })

function elementOf(page: FakePage, button: FakeButton): HTMLElement {
  return {
    fake: button,
    textContent: '',
    getAttribute: (name: string) => (name === 'data-icon' ? button.icon : null),
    closest: () => (button.taskGroup === '' ? null : { getAttribute: () => button.taskGroup }),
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

describe('IMPS-2374 -- the focus after a redraw', () => {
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
