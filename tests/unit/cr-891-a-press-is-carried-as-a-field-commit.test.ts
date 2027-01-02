// File: cr-891-a-press-is-carried-as-a-field-commit.test: Unit test: the press and change hands UF-107 lends to the Properties Panel entrances (CR-891).

import { describe, expect, it } from 'vitest'

import {
  CHOSEN_ATTRIBUTE,
  PRESSED_ATTRIBUTE,
  PRESSED_VALUE,
  commitOnPress,
  letGoOnChange,
  markChosen,
} from '../../src/framework/dom-screen-surface/field-editing'

interface Heard {
  readonly steps: string[]
  readonly attributes: Map<string, string>
  readonly entry: HTMLElement
  fire(type: string): void
}

function entryThatRecords(): Heard {
  const steps: string[] = []
  const attributes = new Map<string, string>()
  const listeners = new Map<string, (() => void)[]>()
  const entry = {
    addEventListener(type: string, listener: () => void): void {
      listeners.set(type, [...(listeners.get(type) ?? []), listener])
    },
    dispatchEvent(event: Event): boolean {
      steps.push(`dispatch ${event.type} bubbles=${String(event.bubbles)}`)
      return true
    },
    blur(): void {
      steps.push('blur')
    },
    setAttribute(name: string, value: string): void {
      attributes.set(name, value)
    },
  } as unknown as HTMLElement
  return {
    steps,
    attributes,
    entry,
    fire(type: string): void {
      for (const listener of listeners.get(type) ?? []) listener()
    },
  }
}

// Spec: CV-9, IF-9, MH-2
describe('commitOnPress: a press is carried as a commit, then the focus goes', () => {
  it('runs the given hand, sends one bubbling change, then lets the focus go, in this order', () => {
    const heard = entryThatRecords()
    commitOnPress(heard.entry, () => heard.steps.push('before'))
    expect(heard.steps).toEqual([])
    heard.fire('click')
    expect(heard.steps).toEqual(['before', 'dispatch change bubbles=true', 'blur'])
  })

  it('answers each press anew', () => {
    const heard = entryThatRecords()
    let before = 0
    commitOnPress(heard.entry, () => {
      before += 1
    })
    heard.fire('click')
    heard.fire('click')
    expect(before).toBe(2)
    expect(heard.steps.filter((one) => one.startsWith('dispatch'))).toHaveLength(2)
  })

  it('leaves an entry that hears nothing untouched', () => {
    let before = 0
    expect(() => commitOnPress({} as HTMLElement, () => (before += 1))).not.toThrow()
    expect(before).toBe(0)
  })
})

// Spec: CV-9, MH-2
describe('letGoOnChange: a change lets the focus go', () => {
  it('blurs the entry on its change and not before', () => {
    const heard = entryThatRecords()
    letGoOnChange(heard.entry)
    expect(heard.steps).toEqual([])
    heard.fire('change')
    expect(heard.steps).toEqual(['blur'])
  })

  it('leaves an entry that hears nothing untouched', () => {
    expect(() => letGoOnChange({} as HTMLElement)).not.toThrow()
  })
})

// Spec: CV-9
describe('markChosen: the chosen entrance carries the pressed mark', () => {
  it('marks a chosen entrance as pressed and chosen', () => {
    const heard = entryThatRecords()
    markChosen(heard.entry, true)
    expect(heard.attributes.get(PRESSED_ATTRIBUTE)).toBe(PRESSED_VALUE)
    expect(heard.attributes.get(CHOSEN_ATTRIBUTE)).toBe('true')
  })

  it('leaves an entrance that is not chosen without a mark', () => {
    const heard = entryThatRecords()
    markChosen(heard.entry, false)
    expect(heard.attributes.size).toBe(0)
  })
})
