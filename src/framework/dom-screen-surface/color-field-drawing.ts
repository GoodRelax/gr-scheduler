// File: DomScreenSurface: the Properties Panel color fields and theme hue field, drawn as swatches.
// @unit      UF-247  (docs/spec/05-07-design.md, table T-075)
// @component DomScreenSurface, layer Framework (table T-062)
// @purity    non-pure

import type { PropertiesPanel, PropertyControl, PropertyField } from '../../adapter/screen-renderer/screen-renderer'
import { NOT_STORED_PROPERTY_FIELD_SIZES, PAINT, SCREEN_COLORS, made } from './dom-screen-surface'
import type { FieldMarks, TextEntryControl } from './field-editing'
import {
  FIELD_ROW_ATTRIBUTE,
  HOST_CLICK,
  PRESSED_ATTRIBUTE,
  PRESSED_VALUE,
  commitOnPress,
  fieldIdentityOf,
  letGoOnChange,
  markChosen,
} from './field-editing'

type ColorField = NonNullable<PropertyControl['color']>

type ColorName = NonNullable<ColorField['names']>[number]

type ColorEntrance = ColorField['theme']

type ColorFieldOf = { readonly row: string; readonly control: PropertyControl; readonly marks: FieldMarks }

// Trap: the light side only: S-336 and S-337 hold one color for both themes; a split row needs the theme passed here.
/** @purity pure */
function checkerColor(row: 'S-336' | 'S-337'): string {
  return SCREEN_COLORS[row]?.light ?? ''
}

const UNSET_COLOR_VALUE = ''
// Trap: change with NOT_DRAWN in svg-renderer.ts; a mismatch paints transparent as the ink color.
const TRANSPARENT_PAINT = 'none'
const CHECKER_TILE_SPAN = 2
const SWATCH_BORDER_PX = 1
const COLOR_CHOICE_ATTRIBUTE = 'data-color-choice'
const COLOR_TIER_ENTRANCES = 2

// Spec: CV-9, S-335, S-336, S-337
/** @purity pure */
function checkerPattern(side: string): string {
  const tile = `calc(${side} * ${CHECKER_TILE_SPAN} / ${NOT_STORED_PROPERTY_FIELD_SIZES['S-335']})`
  return (
    `repeating-conic-gradient(${checkerColor('S-337')} 0 25%, ${checkerColor('S-336')} 0 50%)` +
    ` 0 0/${tile} ${tile}`
  )
}

/** @purity pure */
function swatchPaint(paint: string, side: string): string {
  return paint === TRANSPARENT_PAINT ? `background:${checkerPattern(side)};` : `background:${paint};`
}

// Trap: read PAINT at the call; dom-screen-surface.ts imports this file through UF-106, so a module-level read sees nothing.
/** @purity pure */
function choiceSwatchBorder(): string {
  return `border:${SWATCH_BORDER_PX}px solid ${PAINT.rule};`
}

/** @purity pure */
function swatchBox(side: string): string {
  return `display:inline-block;box-sizing:border-box;flex:none;width:${side};height:${side};vertical-align:middle;`
}

// Spec: CV-9, S-186
/** @purity pure */
function choiceSide(): string {
  return `${NOT_STORED_PROPERTY_FIELD_SIZES['S-186']}px`
}

// Spec: CV-9, S-530, S-531, S-147, IMPS-163
/** @purity pure */
function chosenOutline(isChosen: boolean): string {
  if (!isChosen) return ''
  const sizes = NOT_STORED_PROPERTY_FIELD_SIZES
  return `outline:${sizes['S-530']}px solid ${PAINT.ink};outline-offset:${sizes['S-531']}px;`
}

// Spec: CV-9, T-294
/** @purity pure */
function paletteNamesOf(control: PropertyControl): readonly string[] {
  const words = control.choices ?? []
  const customWord = control.color?.customWord
  return (control.choiceValues ?? []).filter(
    (value, at) => value !== UNSET_COLOR_VALUE && words[at] !== customWord,
  )
}

// Why: the one field whose host color input stands, unseen (CV-9); only a press on the custom entrance opens it.
const UNSEEN_COLOR_INPUT = 'position:absolute;width:0;height:0;margin:0;padding:0;border:0;opacity:0;pointer-events:none;'
const openCustomColor: { identity: string | null } = { identity: null }

// Spec: CV-9
/** @purity non-pure */
export function forgetCustomColor(): void {
  openCustomColor.identity = null
}

// Spec: CV-9, CV-4
// Why: the custom entrance commits one #rrggbb; the translator writes it to the side being drawn.
/** @purity non-pure */
function hostColorInput(host: Document, field: ColorFieldOf, color: ColorField): HTMLElement {
  const { row, control, marks } = field
  const custom = made(host, 'input', UNSEEN_COLOR_INPUT)
  custom.setAttribute('type', 'color')
  custom.setAttribute('tabindex', '-1')
  custom.setAttribute('title', color.customWord)
  custom.setAttribute('aria-label', color.customWord)
  custom.setAttribute('data-field-row', row)
  custom.setAttribute('data-color-custom', 'true')
  if (color.customValue !== '') (custom as HTMLInputElement).value = color.customValue
  marks.controlKeys.set(custom, { row, key: control.key })
  letGoOnChange(custom)
  return custom
}

// Spec: CV-9
// Trap: showPicker may be absent or throw on an older host; click() opens the window from the same press.
/** @purity non-pure */
function openHostPicker(input: HTMLInputElement): void {
  try {
    input.showPicker()
  } catch {
    input.click?.()
  }
}

/** @purity non-pure */
function swatchButton(host: Document, row: string, style: string, hint: string): HTMLElement {
  const entry = made(host, 'button', style)
  entry.setAttribute('type', 'button')
  entry.setAttribute(FIELD_ROW_ATTRIBUTE, row)
  entry.setAttribute('title', hint)
  entry.setAttribute('aria-label', hint)
  return entry
}

// Spec: CV-9, T-294, IMPS-165
/** @purity non-pure */
function colorChoiceElement(host: Document, row: string, control: PropertyControl, name: string, marks: FieldMarks): HTMLElement {
  const at = (control.choiceValues ?? []).indexOf(name)
  if (at < 0) return made(host, 'span', swatchBox(choiceSide()))
  const paint = (control.color?.swatches ?? control.swatches)?.[at] ?? ''
  const isChosen = control.text === name
  const style = swatchBox(choiceSide()) + swatchPaint(paint, choiceSide()) + choiceSwatchBorder() + chosenOutline(isChosen)
  const choice = swatchButton(host, row, style, control.choices?.[at] ?? name)
  choice.setAttribute('value', name)
  ;(choice as HTMLButtonElement).value = name
  choice.setAttribute(COLOR_CHOICE_ATTRIBUTE, name)
  markChosen(choice, isChosen)
  marks.controlKeys.set(choice, { row, key: control.key })
  commitOnPress(choice, forgetCustomColor)
  return choice
}

// Spec: CV-9, T-294
/** @purity pure */
function paletteOrderOf(control: PropertyControl, color: ColorField): readonly ColorName[] {
  return color.names ?? paletteNamesOf(control).map((name) => ({ name, isOffered: true }))
}

/** @purity pure */
function transparentOf(control: PropertyControl, color: ColorField): ColorName {
  const listed = paletteOrderOf(control, color).find((one) => one.name === color.transparentName)
  return listed ?? { name: color.transparentName, isOffered: false }
}

// Why: an unoffered name keeps its place as an empty slot, so a color stays where it is learned (CV-9).
/** @purity non-pure */
function colorSlotElement(host: Document, row: string, control: PropertyControl, one: ColorName, marks: FieldMarks): HTMLElement {
  if (!one.isOffered) return made(host, 'span', swatchBox(choiceSide()))
  return colorChoiceElement(host, row, control, one.name, marks)
}

// Spec: IMPS-33, CV-9, S-338, S-186, S-191, S-189a, S-190, S-603
/** @purity pure */
export function colorRowNameBasis(): string {
  const sizes = NOT_STORED_PROPERTY_FIELD_SIZES
  const columns = sizes['S-338'] + COLOR_TIER_ENTRANCES
  const tier = columns * sizes['S-186'] + (columns - 1) * sizes['S-191']
  return `max(0px, min(${sizes['S-189a']}%, calc(100% - ${tier + sizes['S-190']}px)))`
}

// Spec: CV-9, S-338, S-368, S-191
/** @purity pure */
function colorGridStyle(perLine: number): string {
  return (
    `display:grid;grid-template-columns:repeat(${perLine},max-content);` +
    `gap:${NOT_STORED_PROPERTY_FIELD_SIZES['S-191']}px;`
  )
}

// Spec: CV-9
/** @purity pure */
function glyphSwatchStyle(entrance: ColorEntrance, isChosen: boolean): string {
  const ground = entrance.paint === null ? `background:${PAINT.ground};` : swatchPaint(entrance.paint, choiceSide())
  const ink = entrance.ink === '' ? PAINT.ink : entrance.ink
  return (
    swatchBox(choiceSide()) + ground + choiceSwatchBorder() + chosenOutline(isChosen) +
    `display:inline-flex;align-items:center;justify-content:center;padding:0;font:inherit;line-height:1;color:${ink};`
  )
}

/** @purity non-pure */
function customEntryElement(host: Document, field: ColorFieldOf, color: ColorField, slot: HTMLElement): HTMLElement {
  const { row, control } = field
  const isChosen = control.text !== UNSET_COLOR_VALUE && !paletteNamesOf(control).includes(control.text) &&
    control.text !== color.transparentName
  const entry = swatchButton(host, row, glyphSwatchStyle(color.custom, isChosen), color.custom.hint)
  entry.setAttribute('data-color-custom-entry', 'true')
  entry.textContent = color.custom.glyph
  markChosen(entry, isChosen)
  if (typeof entry.addEventListener !== 'function') return entry
  entry.addEventListener(HOST_CLICK, /** @purity non-pure */ () => {
    openCustomColor.identity = fieldIdentityOf(row, control)
    const input = hostColorInput(host, field, color) as HTMLInputElement
    slot.replaceChildren(input)
    if (typeof entry.blur === 'function') entry.blur()
    openHostPicker(input)
  })
  return entry
}

// Spec: CV-9, CV-5, FR-007
/** @purity non-pure */
function themeEntryElement(host: Document, field: ColorFieldOf, color: ColorField): HTMLElement {
  const { row, control, marks } = field
  const isChosen = control.text === UNSET_COLOR_VALUE
  const entry = swatchButton(host, row, glyphSwatchStyle(color.theme, isChosen), color.theme.hint)
  entry.setAttribute('value', UNSET_COLOR_VALUE)
  ;(entry as HTMLButtonElement).value = UNSET_COLOR_VALUE
  entry.setAttribute('data-color-theme-entry', 'true')
  entry.textContent = color.theme.glyph
  markChosen(entry, isChosen)
  marks.controlKeys.set(entry, { row, key: control.key })
  commitOnPress(entry, forgetCustomColor)
  return entry
}

// Why: a field that refuses transparent keeps the slot empty, so the custom entrance stays in its place (CV-9).
/** @purity non-pure */
function transparentEntryElement(host: Document, field: ColorFieldOf, color: ColorField): HTMLElement {
  const { row, control, marks } = field
  const word = color.transparentWord
  if (word === undefined || !transparentOf(control, color).isOffered) {
    const slot = made(host, 'span', swatchBox(choiceSide()))
    slot.setAttribute('data-color-transparent-slot', 'true')
    return slot
  }
  const isChosen = control.text === color.transparentName
  const style = swatchBox(choiceSide()) + swatchPaint(TRANSPARENT_PAINT, choiceSide()) + choiceSwatchBorder() + chosenOutline(isChosen)
  const entry = swatchButton(host, row, style, word)
  entry.setAttribute('value', color.transparentName)
  ;(entry as HTMLButtonElement).value = color.transparentName
  entry.setAttribute(COLOR_CHOICE_ATTRIBUTE, color.transparentName)
  markChosen(entry, isChosen)
  marks.controlKeys.set(entry, { row, key: control.key })
  commitOnPress(entry, forgetCustomColor)
  return entry
}

// Why: MK-13 focuses a color field (JDG-410), which takes no text: the value's swatch, else the first.
/** @purity non-pure */
function holdColorFocusTarget(
  focusByRow: Map<string, TextEntryControl> | null,
  row: string,
  slots: readonly HTMLElement[],
): void {
  const swatches = slots.filter((one) => one.getAttribute(FIELD_ROW_ATTRIBUTE) === row)
  const target = swatches.find((one) => one.getAttribute(PRESSED_ATTRIBUTE) === PRESSED_VALUE) ?? swatches[0]
  if (focusByRow === null || target === undefined || focusByRow.has(row)) return
  focusByRow.set(row, target as HTMLElement & TextEntryControl)
}

// Spec: CV-9, CV-4, S-338, IMPS-33, IMPS-34
/** @purity non-pure */
export function colorFieldElements(
  host: Document,
  row: string,
  control: PropertyControl,
  focusByRow: Map<string, TextEntryControl> | null,
  marks: FieldMarks,
): readonly HTMLElement[] {
  const color = control.color
  if (color === undefined) return []
  const perLine = NOT_STORED_PROPERTY_FIELD_SIZES['S-338']
  const named = paletteOrderOf(control, color).filter((one) => one.name !== color.transparentName)
  const slots = named.map((one) => colorSlotElement(host, row, control, one, marks))
  const slot = made(host, 'span', 'flex:1 1 100%;')
  const field: ColorFieldOf = { row, control, marks }
  if (openCustomColor.identity === fieldIdentityOf(row, control)) {
    slot.append(hostColorInput(host, field, color))
  }
  const theme = themeEntryElement(host, field, color)
  const transparent = transparentEntryElement(host, field, color)
  const custom = customEntryElement(host, field, color, slot)
  const grid = made(host, 'div', colorGridStyle(perLine + COLOR_TIER_ENTRANCES))
  grid.append(...slots.slice(0, perLine), theme, made(host, 'span', ''), ...slots.slice(perLine), transparent, custom)
  holdColorFocusTarget(focusByRow, row, [...slots, theme, transparent, custom])
  const palette = made(host, 'div', 'flex:1 1 100%;display:flex;flex-wrap:wrap;')
  palette.setAttribute('data-color-palette', row)
  palette.setAttribute('data-field-kind', control.kind)
  palette.append(grid, slot)
  return [palette]
}

// Spec: IMPS-155, IMPS-162, IMPS-166, IMPS-167
/** @purity non-pure */
export function swatchFieldElements(
  host: Document,
  field: PropertyField,
  control: PropertyControl,
  focusByRow: Map<string, TextEntryControl> | null,
  marks: FieldMarks,
): readonly HTMLElement[] {
  const grid = made(host, 'div', colorGridStyle(NOT_STORED_PROPERTY_FIELD_SIZES['S-368']))
  const slots = (control.choiceValues ?? []).map((value) => colorChoiceElement(host, field.row, control, value, marks))
  grid.append(...slots)
  holdColorFocusTarget(focusByRow, field.row, slots)
  const palette = made(host, 'div', 'flex:1 1 100%;')
  palette.setAttribute('data-color-palette', field.row)
  palette.setAttribute('data-field-kind', control.kind)
  palette.append(grid)
  if ((control.choiceValues ?? []).includes(control.text)) return [palette]
  const shown = made(host, 'span', 'flex:1 1 100%;')
  shown.textContent = field.text
  return [palette, shown]
}

// Why: a field no longer described closes its host color input, so it stands only after a press.
/** @purity non-pure */
export function forgetClosedCustomColor(description: PropertiesPanel): void {
  const standing = description.fields.flatMap((field) =>
    field.controls.map((control) => fieldIdentityOf(field.row, control)),
  )
  if (openCustomColor.identity !== null && !standing.includes(openCustomColor.identity)) {
    openCustomColor.identity = null
  }
}
