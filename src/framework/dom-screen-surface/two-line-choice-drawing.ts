// File: DomScreenSurface: draws the Properties Panel's two-line choice field (the time zone choice of table T-376): opens it, picks from it and closes it.
// @unit      UF-279   (docs/spec/05-07-design.md, table T-075)
// @component DomScreenSurface, layer Framework (table T-062)
// @purity    non-pure

import type { PropertyControl } from '../../adapter/screen-renderer/screen-renderer'
import { NOT_STORED_PROPERTY_FIELD_SIZES, PAINT, made } from './dom-screen-surface'
import { FIELD_ROW_ATTRIBUTE, HOST_CHANGE, HOST_CLICK, fieldIdentityOf, markChosen } from './field-editing'
import {
  fieldSizes,
  FIELD_LINE_HEIGHT,
  type TwoLineChoiceOf,
  type ChoiceLines,
  markControl,
} from './properties-panel-drawing'

// Why: the one two-line choice whose list stands; the panel redraws it open until a choice or a press elsewhere.
const openTwoLineChoice: { identity: string | null } = { identity: null }

const CHOICE_MARK = '▾'

const TWO_LINE_CHOICE_ATTRIBUTE = 'data-two-line-choice'

const TWO_LINE_LIST_ATTRIBUTE = 'data-two-line-list'

// Spec: FO-14, FO-15, FR-006
// Why: grown from its floor, not from its longest line, so a long place wraps rather than widening the panel.
/** @purity pure */
function twoLineFieldStyle(control: PropertyControl): string {
  return `display:flex;flex-direction:column;flex:1 1 ${control.widthInFontSizes}em;min-width:${control.widthInFontSizes}em;`
}

// Why: flex:none, or the list's height cap squeezes each choice and its two lines overlap the next.
/** @purity pure */
function twoLineEntryStyle(isChosen: boolean): string {
  return (
    'font:inherit;box-sizing:border-box;flex:none;width:100%;display:flex;align-items:center;justify-content:space-between;' +
    `gap:${fieldSizes().nameGap}px;text-align:left;min-height:${fieldSizes().controlMinHeight}px;` +
    `background:${PAINT.ground};color:${PAINT.ink};border:1px solid ${isChosen ? PAINT.ink : PAINT.rule};`
  )
}

export const LINES_PER_CHOICE = 2

// Spec: FO-14, FO-15, S-607
/** @purity pure */
function twoLineListStyle(): string {
  const height = NOT_STORED_PROPERTY_FIELD_SIZES['S-607'] * LINES_PER_CHOICE * FIELD_LINE_HEIGHT
  return `display:flex;flex-direction:column;max-height:${height}em;overflow-y:auto;border:1px solid ${PAINT.rule};`
}

/** @purity non-pure */
function choiceLinesElement(host: Document, [head, place]: readonly [string, string]): HTMLElement {
  const lines = made(host, 'span', 'display:flex;flex-direction:column;min-width:0;')
  for (const [at, line] of (place === '' ? [head] : [head, place]).entries()) {
    const shown = made(host, 'span', at === 0 ? 'white-space:nowrap;' : 'overflow-wrap:anywhere;')
    shown.textContent = line
    lines.append(shown)
  }
  return lines
}

// Spec: FO-14, FO-15, FR-156, IMPS-740
// Why: the host's list draws one line per choice and the zone names take two, so the field draws its own:
// a press on the field opens the list under it, a press on a choice commits it as a list choice does.
/** @purity non-pure */
export function twoLineChoiceElement(host: Document, drawnFor: TwoLineChoiceOf, choiceLines: ChoiceLines): HTMLElement {
  const { row, control } = drawnFor
  const identity = fieldIdentityOf(row, control)
  const values = control.choiceValues ?? []
  const field = made(host, 'span', twoLineFieldStyle(control))
  field.setAttribute(TWO_LINE_CHOICE_ATTRIBUTE, row)
  const shown = closedFieldOf(host, row, control, choiceLinesElement(host, choiceLines[values.indexOf(control.text)] ?? [control.text, '']))
  field.append(shown)
  /** @purity non-pure */
  const open = (): void => {
    openTwoLineChoice.identity = identity
    field.append(twoLineListElement(host, drawnFor, choiceLines))
    closeOnPressElsewhere(host, field)
  }
  if (openTwoLineChoice.identity === identity) open()
  shown.addEventListener(HOST_CLICK, /** @purity non-pure */ () => {
    const list = field.querySelector(`[${TWO_LINE_LIST_ATTRIBUTE}]`)
    if (list === null) open()
    else closeTwoLineList(field)
  })
  return field
}

/** @purity non-pure */
function closeTwoLineList(field: HTMLElement): void {
  openTwoLineChoice.identity = null
  field.querySelector(`[${TWO_LINE_LIST_ATTRIBUTE}]`)?.remove()
}

// Why: a field the panel has since redrawn lets go of the listener.
/** @purity non-pure */
function closeOnPressElsewhere(host: Document, field: HTMLElement): void {
  /** @purity non-pure */
  const onPress = (event: Event): void => {
    const isInside = field.isConnected && field.contains(event.target as Node)
    if (isInside) return
    host.removeEventListener('pointerdown', onPress, true)
    if (field.isConnected) closeTwoLineList(field)
  }
  host.addEventListener('pointerdown', onPress, true)
}

// Spec: FO-14, AS-5
/** @purity non-pure */
export function closedFieldOf(host: Document, row: string, control: PropertyControl, words: HTMLElement): HTMLElement {
  const shown = made(host, 'button', twoLineEntryStyle(false))
  shown.setAttribute('type', 'button')
  shown.setAttribute(FIELD_ROW_ATTRIBUTE, row)
  shown.setAttribute('data-field-kind', control.kind)
  markControl(shown, control)
  const mark = made(host, 'span', '')
  mark.textContent = CHOICE_MARK
  shown.append(words, mark)
  keepFocusOff(shown)
  return shown
}

// Why: the field and its choices take no focus, so the panel keeps redrawing (a held control stops it, MH-2).
/** @purity non-pure */
function keepFocusOff(entry: HTMLElement): void {
  entry.addEventListener('mousedown', (event: Event) => event.preventDefault())
}

/** @purity non-pure */
function twoLineListElement(host: Document, drawnFor: TwoLineChoiceOf, choiceLines: ChoiceLines): HTMLElement {
  const { row, control, marks } = drawnFor
  const list = made(host, 'div', twoLineListStyle())
  list.setAttribute(TWO_LINE_LIST_ATTRIBUTE, row)
  ;(control.choiceValues ?? []).forEach(/** @purity non-pure */ (value, at) => {
    const choice = made(host, 'button', twoLineEntryStyle(value === control.text))
    choice.setAttribute('type', 'button')
    choice.setAttribute(FIELD_ROW_ATTRIBUTE, row)
    choice.setAttribute('value', value)
    ;(choice as HTMLButtonElement).value = value
    choice.append(choiceLinesElement(host, choiceLines[at] ?? [value, '']))
    if (value === control.text) markChosen(choice, true)
    marks.controlKeys.set(choice, { row, key: control.key })
    keepFocusOff(choice)
    // Why: the list goes at once: a choice equal to the value writes nothing, so no redraw would close it.
    choice.addEventListener(HOST_CLICK, /** @purity non-pure */ () => {
      choice.dispatchEvent(new Event(HOST_CHANGE, { bubbles: true }))
      closeTwoLineList(list.parentElement ?? list)
    })
    list.append(choice)
  })
  return list
}
