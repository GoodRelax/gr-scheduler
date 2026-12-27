// File: uf-279-two-line-choice.test: UF-279: the two-line choice field (the time zone choice of table T-376), and the marks of every control (UF-106).

import { describe, expect, it } from 'vitest'

import type { PropertyControl } from '../../src/adapter/screen-renderer/screen-renderer'
import { fieldMarksOf } from '../../src/framework/dom-screen-surface/field-editing'
import { markControl } from '../../src/framework/dom-screen-surface/properties-panel-drawing'
import { twoLineChoiceElement } from '../../src/framework/dom-screen-surface/two-line-choice-drawing'
import { selfAndDescendants, stage, styleMap, type FakeElement, type FakeEvent, type Stage } from '../fixtures/fake-browser'

const VALUES = ['Asia/Tokyo', 'Europe/Paris', 'UTC']

const LINES: readonly (readonly [string, string])[] = [
  ['UTC+09:00 Tokyo', 'Japan'],
  ['UTC+01:00 Paris', 'France, Monaco'],
  ['UTC+00:00 UTC', ''],
]

let nextUid = 1

// Why: the open list is remembered per field across redraws, so every case draws a field of its own.
function controlOf(text: string, extra: Partial<PropertyControl> = {}): PropertyControl {
  nextUid += 1
  return {
    key: { holder: 'document', column: `timeZone${nextUid}` },
    kind: 'choice',
    text,
    choices: VALUES,
    choiceValues: VALUES,
    choiceLines: LINES,
    min: null,
    max: null,
    widthInFontSizes: 12,
    ...extra,
  } as unknown as PropertyControl
}

const asFake = (node: HTMLElement): FakeElement => node as unknown as FakeElement

const clickOn = (built: Stage, node: FakeElement): void => {
  for (const one of [...built.world.registrations]) if (one.node === node && one.type === 'click') one.listener({ type: 'click', target: node } as unknown as FakeEvent)
}

const listOf = (field: FakeElement): FakeElement | undefined => selfAndDescendants(field).find((one) => one.getAttribute('data-two-line-list') !== null)

const linesOf = (node: FakeElement): string[] =>
  selfAndDescendants(node).filter((one) => one.tagName === 'SPAN' && one.children.length === 0).map((one) => one.textContent)

// Spec: UF-279, UF-106, T-376
describe('twoLineChoiceElement', () => {
  it('FO-14: the closed field shows the chosen zone in its two lines, the name kept on one line, and no list', () => {
    const built = stage()
    const field = asFake(twoLineChoiceElement(built.host, { row: 'DS-9', control: controlOf('Europe/Paris'), marks: fieldMarksOf() }, LINES))
    const shown = field.children[0]
    expect(field.getAttribute('data-two-line-choice')).toBe('DS-9')
    expect(shown?.tagName).toBe('BUTTON')
    expect(shown?.getAttribute('data-field-row')).toBe('DS-9')
    expect(shown === undefined ? [] : linesOf(shown)).toEqual(['UTC+01:00 Paris', 'France, Monaco', '▾'])
    const head = shown === undefined ? undefined : selfAndDescendants(shown).find((one) => one.textContent === 'UTC+01:00 Paris' && one.children.length === 0)
    expect(head === undefined ? null : styleMap(head).get('white-space')).toBe('nowrap')
    expect(listOf(field)).toBeUndefined()
  })

  it('FO-14: a value no line names is shown as its own words', () => {
    const built = stage()
    const field = asFake(twoLineChoiceElement(built.host, { row: 'DS-9', control: controlOf('America/Lima'), marks: fieldMarksOf() }, LINES))
    expect(field.children[0] === undefined ? [] : linesOf(field.children[0])).toEqual(['America/Lima', '▾'])
  })

  it('FR-156: a press on the field opens the list under it, one two-line choice per zone, the chosen one marked', () => {
    const built = stage()
    const marks = fieldMarksOf()
    const control = controlOf('Europe/Paris')
    const field = asFake(twoLineChoiceElement(built.host, { row: 'DS-9', control, marks }, LINES))
    clickOn(built, field.children[0] as FakeElement)
    const choices = listOf(field)?.children ?? []
    expect(choices.map((one) => one.getAttribute('value'))).toEqual(VALUES)
    expect(choices.map((one) => linesOf(one))).toEqual([['UTC+09:00 Tokyo', 'Japan'], ['UTC+01:00 Paris', 'France, Monaco'], ['UTC+00:00 UTC']])
    expect(choices.map((one) => one.getAttribute('data-color-chosen'))).toEqual([null, 'true', null])
    expect(choices.every((one) => marks.controlKeys.get(one)?.key === control.key)).toBe(true)
    clickOn(built, field.children[0] as FakeElement)
    expect(listOf(field)).toBeUndefined()
  })

  it('FR-156: a press on a choice raises the change a list choice raises, and the list closes', () => {
    const built = stage()
    const field = asFake(twoLineChoiceElement(built.host, { row: 'DS-9', control: controlOf('UTC'), marks: fieldMarksOf() }, LINES))
    clickOn(built, field.children[0] as FakeElement)
    const list = listOf(field)
    const tokyo = list?.children[0]
    const raised: string[] = []
    if (list === undefined || tokyo === undefined) throw new Error('the list drew no choice')
    Object.defineProperty(tokyo, 'dispatchEvent', { value: (event: Event): boolean => raised.push(`${event.type}:${String(event.bubbles)}`) > 0 })
    Object.defineProperty(list, 'parentElement', { get: () => list.parentNode })
    clickOn(built, tokyo)
    expect(raised).toEqual(['change:true'])
    expect(listOf(field)).toBeUndefined()
  })

  it('AS-5: a press outside the open field closes the list, and stops listening', () => {
    const built = stage()
    const field = asFake(twoLineChoiceElement(built.host, { row: 'DS-9', control: controlOf('UTC'), marks: fieldMarksOf() }, LINES))
    built.mount.append(field)
    clickOn(built, field.children[0] as FakeElement)
    const listeners = (built.hostListeners ?? []).filter((one) => one.type === 'pointerdown')
    expect(listeners.map((one) => one.capture)).toEqual([true])
    listeners[0]?.listener({ type: 'pointerdown', target: built.mount } as unknown as FakeEvent)
    expect(listOf(field)).toBeUndefined()
    expect((built.hostListeners ?? []).filter((one) => one.type === 'pointerdown')).toHaveLength(0)
  })

  it('FO-15: a field drawn again while its list is open draws the list open', () => {
    const built = stage()
    const control = controlOf('UTC')
    const first = asFake(twoLineChoiceElement(built.host, { row: 'DS-9', control, marks: fieldMarksOf() }, LINES))
    clickOn(built, first.children[0] as FakeElement)
    const again = asFake(twoLineChoiceElement(built.host, { row: 'DS-9', control, marks: fieldMarksOf() }, LINES))
    expect(listOf(again)?.children).toHaveLength(VALUES.length)
  })
})

describe('markControl', () => {
  it('MH-1: a control with a hint carries it as its title', () => {
    const built = stage()
    const drawn = built.host.createElement('input')
    markControl(drawn, controlOf('UTC', { hint: 'The zone the dates are read in' }))
    expect(drawn.getAttribute('title')).toBe('The zone the dates are read in')
    expect(drawn.getAttribute('disabled')).toBeNull()
  })

  it('PR-8: a disabled control is marked disabled', () => {
    const built = stage()
    const drawn = built.host.createElement('select')
    markControl(drawn, controlOf('UTC', { isDisabled: true }))
    expect(drawn.getAttribute('disabled')).toBe('true')
    expect(drawn.getAttribute('title')).toBeNull()
  })

  it('MH-2: a control with neither is left unmarked', () => {
    const built = stage()
    const drawn = built.host.createElement('textarea')
    markControl(drawn, controlOf('UTC'))
    expect(asFake(drawn).attributes.size).toBe(0)
  })
})
