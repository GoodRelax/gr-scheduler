// File: cr-891-the-color-fields-are-drawn-by-a-unit-of-their-own.test: Unit test: the color field and the theme hue field of the Properties Panel, drawn by UF-247 (CR-891).

import { beforeEach, describe, expect, it } from 'vitest'

import type {
  ColorField,
  PropertiesPanel,
  PropertyControl,
  PropertyField,
} from '../../src/adapter/screen-renderer/screen-renderer'
import {
  colorFieldElements,
  forgetClosedCustomColor,
  forgetCustomColor,
  swatchFieldElements,
} from '../../src/framework/dom-screen-surface/color-field-drawing'
import { NOT_STORED_PROPERTY_FIELD_SIZES } from '../../src/framework/dom-screen-surface/dom-screen-surface'
import { fieldMarksOf, type TextEntryControl } from '../../src/framework/dom-screen-surface/field-editing'
import { descendants, stage, type FakeElement, type Stage } from '../fixtures/fake-browser'

const ROW = 'PR-19'
const OTHER_ROW = 'PR-22'
const NAMES = ['red', 'orange', 'yellow', 'green', 'blue', 'purple', 'gray']
const TRANSPARENT = 'transparent'
const CUSTOM_WORD = 'Custom color'

const COLOR: ColorField = {
  swatches: [...NAMES.map((name) => `#${name.length}0${name.length}0${name.length}0`), 'none'],
  inks: [...NAMES.map(() => '#000000'), '#000000'],
  customWord: CUSTOM_WORD,
  customValue: '#123456',
  theme: { glyph: 'T', hint: 'Theme color', paint: null, ink: '' },
  custom: { glyph: 'O', hint: 'Pick a color', paint: null, ink: '' },
  transparentWord: 'Transparent',
  transparentName: TRANSPARENT,
}

function colorControl(text: string, row = ROW): PropertyControl {
  return {
    key: { holder: 'task', uid: row === ROW ? 1 : 2, column: 'color' },
    kind: 'choice',
    text,
    choices: [...NAMES, 'Transparent'],
    choiceValues: [...NAMES, TRANSPARENT],
    color: COLOR,
    min: null,
    max: null,
    widthInFontSizes: 8,
  } as PropertyControl
}

const HUES = ['h0', 'h30', 'h60', 'h90', 'h120', 'h150', 'h180', 'h210', 'h240', 'h270']

function hueControl(text: string): PropertyControl {
  return {
    key: { holder: 'project', column: 'themeHue' },
    kind: 'choice',
    text,
    choices: HUES,
    choiceValues: HUES,
    swatches: HUES.map((_, at) => `hsl(${at * 30} 60% 50%)`),
    min: null,
    max: null,
    widthInFontSizes: 8,
  } as unknown as PropertyControl
}

function hueField(text: string): PropertyField {
  return { row: 'U-27', name: 'Theme hue', text, isEditable: true, controls: [hueControl(text)] }
}

function panelOf(rows: readonly string[]): PropertiesPanel {
  return {
    fields: rows.map((row) => ({ row, name: row, text: '', isEditable: true, controls: [colorControl('', row)] })),
  } as unknown as PropertiesPanel
}

function press(built: Stage, node: FakeElement): void {
  const heard = built.world.registrations.filter((one) => one.node === node && one.type === 'click')
  expect(heard.length).toBeGreaterThan(0)
  for (const one of heard) {
    one.listener({ type: 'click', target: node, currentTarget: node, defaultPrevented: false })
  }
}

function drawColor(built: Stage, text: string, row = ROW, focus: Map<string, TextEntryControl> | null = null): FakeElement {
  const drawn = colorFieldElements(built.host, row, colorControl(text, row), focus, fieldMarksOf())
  expect(drawn).toHaveLength(1)
  return drawn[0] as unknown as FakeElement
}

const customInputOf = (palette: FakeElement): FakeElement | undefined =>
  descendants(palette).find((one) => one.getAttribute('data-color-custom') === 'true')

const customEntryOf = (palette: FakeElement): FakeElement => {
  const found = descendants(palette).find((one) => one.getAttribute('data-color-custom-entry') === 'true')
  if (found === undefined) throw new Error('no custom entrance')
  return found
}

beforeEach(() => {
  forgetCustomColor()
})

// Spec: CV-9, S-338, CV-5
describe('colorFieldElements: the color field of CV-9', () => {
  it('draws nothing for a control that is not a color field', () => {
    const built = stage()
    const { color: _dropped, ...plain } = colorControl('red')
    expect(colorFieldElements(built.host, ROW, plain, null, fieldMarksOf())).toEqual([])
  })

  it('lays S-338 named swatches and then the theme entrance on the first line', () => {
    const built = stage()
    const palette = drawColor(built, 'red')
    expect(palette.getAttribute('data-color-palette')).toBe(ROW)
    const grid = palette.children[0] as FakeElement
    const perLine = NOT_STORED_PROPERTY_FIELD_SIZES['S-338']
    const first = grid.children.slice(0, perLine).map((one) => one.getAttribute('data-color-choice'))
    expect(first).toEqual(NAMES.slice(0, perLine))
    expect(grid.children[perLine]?.getAttribute('data-color-theme-entry')).toBe('true')
    expect(grid.children[perLine]?.textContent).toBe('T')
    const last = grid.children.slice(-2)
    expect(last[0]?.getAttribute('data-color-choice')).toBe(TRANSPARENT)
    expect(last[1]?.getAttribute('data-color-custom-entry')).toBe('true')
  })

  it('marks the value swatch as chosen and focuses it (MK-13)', () => {
    const built = stage()
    const focus = new Map<string, TextEntryControl>()
    const palette = drawColor(built, 'yellow', ROW, focus)
    const chosen = descendants(palette).filter((one) => one.getAttribute('aria-pressed') === 'true')
    expect(chosen.map((one) => one.getAttribute('data-color-choice'))).toEqual(['yellow'])
    expect(focus.get(ROW)).toBe(chosen[0])
  })

  it('marks the theme entrance when the field holds no color (CV-5)', () => {
    const built = stage()
    const palette = drawColor(built, '')
    const chosen = descendants(palette).filter((one) => one.getAttribute('aria-pressed') === 'true')
    expect(chosen.map((one) => one.getAttribute('data-color-theme-entry'))).toEqual(['true'])
  })

  it('keeps the host color input of a pressed custom entrance while the same field is drawn again (CV-4)', () => {
    const built = stage()
    const palette = drawColor(built, 'red')
    expect(customInputOf(palette)).toBeUndefined()
    press(built, customEntryOf(palette))
    expect(customInputOf(palette)?.getAttribute('title')).toBe(CUSTOM_WORD)
    expect(customInputOf(drawColor(built, 'red'))).toBeDefined()
    expect(customInputOf(drawColor(built, 'red', OTHER_ROW))).toBeUndefined()
  })

  it('closes the host color input when a named swatch is pressed', () => {
    const built = stage()
    press(built, customEntryOf(drawColor(built, 'red')))
    const again = drawColor(built, 'red')
    const swatch = descendants(again).find((one) => one.getAttribute('data-color-choice') === 'blue')
    if (swatch === undefined) throw new Error('no blue swatch')
    press(built, swatch)
    expect(customInputOf(drawColor(built, 'red'))).toBeUndefined()
  })
})

// Spec: IMPS-155, IMPS-162, IMPS-166, IMPS-167, S-368
describe('swatchFieldElements: the theme hue field of FR-041', () => {
  it('lays every hue as a swatch in a grid of S-368 columns and marks the value', () => {
    const built = stage()
    const focus = new Map<string, TextEntryControl>()
    const drawn = swatchFieldElements(built.host, hueField('h60'), hueControl('h60'), focus, fieldMarksOf()) as unknown as FakeElement[]
    expect(drawn).toHaveLength(1)
    const grid = drawn[0]?.children[0] as FakeElement
    expect(grid.getAttribute('style')).toContain(`repeat(${NOT_STORED_PROPERTY_FIELD_SIZES['S-368']},max-content)`)
    expect(grid.children.map((one) => one.getAttribute('data-color-choice'))).toEqual(HUES)
    const chosen = grid.children.filter((one) => one.getAttribute('aria-pressed') === 'true')
    expect(chosen.map((one) => one.getAttribute('data-color-choice'))).toEqual(['h60'])
    expect(focus.get('U-27')).toBe(chosen[0])
  })

  it('shows the value as words beside the grid when no swatch holds it, and focuses the first swatch', () => {
    const built = stage()
    const focus = new Map<string, TextEntryControl>()
    const drawn = swatchFieldElements(built.host, hueField('h45'), hueControl('h45'), focus, fieldMarksOf()) as unknown as FakeElement[]
    expect(drawn).toHaveLength(2)
    expect(drawn[1]?.textContent).toBe('h45')
    const grid = drawn[0]?.children[0] as FakeElement
    expect(focus.get('U-27')).toBe(grid.children[0])
  })

  it('closes an open host color input when a hue swatch is pressed', () => {
    const built = stage()
    press(built, customEntryOf(drawColor(built, 'red')))
    const drawn = swatchFieldElements(built.host, hueField('h60'), hueControl('h60'), null, fieldMarksOf()) as unknown as FakeElement[]
    const grid = drawn[0]?.children[0] as FakeElement
    press(built, grid.children[0] as FakeElement)
    expect(customInputOf(drawColor(built, 'red'))).toBeUndefined()
  })
})

// Spec: CV-9, CV-4
describe('forgetClosedCustomColor: a host color input stands only for a field still described', () => {
  it('keeps the input while the panel still describes the field', () => {
    const built = stage()
    press(built, customEntryOf(drawColor(built, 'red')))
    forgetClosedCustomColor(panelOf([OTHER_ROW, ROW]))
    expect(customInputOf(drawColor(built, 'red'))).toBeDefined()
  })

  it('closes the input once the panel no longer describes the field', () => {
    const built = stage()
    press(built, customEntryOf(drawColor(built, 'red')))
    forgetClosedCustomColor(panelOf([OTHER_ROW]))
    expect(customInputOf(drawColor(built, 'red'))).toBeUndefined()
  })

  it('leaves nothing to close when no input is open', () => {
    const built = stage()
    forgetClosedCustomColor(panelOf([]))
    expect(customInputOf(drawColor(built, 'red'))).toBeUndefined()
  })
})
