// File: DomScreenSurface: the Properties Panel fields, one control per input kind of table T-016.
// @unit      UF-106  (docs/spec/05-07-design.md, table T-075)
// @component DomScreenSurface, layer Framework (table T-062)
// @purity    non-pure

import type {
  PropertiesPanel,
  PropertyControl,
  PropertyControlKind,
  PropertyField,
  ScreenPart,
} from '../../adapter/screen-renderer/screen-renderer'
import {
  HOST_ENTER,
  NOT_STORED_PROPERTY_FIELD_SIZES,
  NOT_STORED_WHEEL_UNITS,
  PAINT,
  STYLE,
  anchoredEntry,
  made,
} from './dom-screen-surface'
import { colorFieldElements, colorRowNameBasis, forgetClosedCustomColor, forgetCustomColor, swatchFieldElements } from './color-field-drawing'
import {
  type FieldMarks,
  type TextEntryControl,
  FIELD_ROW_ATTRIBUTE,
  SETTLED_AS_ONE_ATTRIBUTE,
  commitOnPress,
  letGoOnChange,
} from './field-editing'
import { assigneeDropdownElements } from './assignee-choice-drawing'
import { twoLineChoiceElement } from './two-line-choice-drawing'

// Spec: IMPS-30
/** @purity pure */
export function fieldSizes(): {
  readonly controlMinHeight: number
  readonly colorMinHeight: number
  readonly namePercent: number
  readonly nameGap: number
  readonly taskGroupGap: number
  readonly panelPadY: number
  readonly panelPadX: number
  readonly multilineRows: number
  readonly textScale: number
  readonly nameTextScale: number
} {
  const [panelPadY, panelPadX] = NOT_STORED_PROPERTY_FIELD_SIZES['S-192']
  return {
    controlMinHeight: NOT_STORED_PROPERTY_FIELD_SIZES['S-186'],
    colorMinHeight: NOT_STORED_PROPERTY_FIELD_SIZES['S-187'],
    namePercent: NOT_STORED_PROPERTY_FIELD_SIZES['S-189'],
    nameGap: NOT_STORED_PROPERTY_FIELD_SIZES['S-190'],
    taskGroupGap: NOT_STORED_PROPERTY_FIELD_SIZES['S-191'],
    panelPadY,
    panelPadX,
    multilineRows: NOT_STORED_PROPERTY_FIELD_SIZES['S-193'],
    textScale: NOT_STORED_PROPERTY_FIELD_SIZES['S-197'],
    nameTextScale: NOT_STORED_PROPERTY_FIELD_SIZES['S-198'],
  }
}

// Spec: IMPS-67, IMPS-70, IMPS-71, IMPS-73, IMPS-74, IMPS-75, SC-5
/** @purity pure */
export function propertiesPanelStyle(): string {
  const size = fieldSizes()
  return (
    `${STYLE.propertiesPanel}padding:${size.panelPadY}px ${size.panelPadX}px;` +
    `font-size:${size.textScale}em;`
  )
}

// Spec: IMPS-90, IMPS-91, IMPS-60
// Why: a line of its own at the head of the panel, its entrance at the right end (JDG-2097, JDG-2103).
/** @purity pure */
function propertyWayOutStyle(): string {
  const size = fieldSizes()
  return (
    'display:flex;align-items:flex-start;justify-content:flex-end;' +
    `gap:${size.nameGap}px;margin-bottom:${size.taskGroupGap}px;`
  )
}

export const FIELD_LINE_HEIGHT = 1.6

// Spec: IMPS-33, IMPS-105
/** @purity pure */
function propertyFieldStyle(): string {
  const size = fieldSizes()
  return (
    `display:flex;align-items:flex-start;gap:${size.nameGap}px;` +
    `margin-bottom:${size.taskGroupGap}px;line-height:${FIELD_LINE_HEIGHT};`
  )
}

// Spec: IMPS-32, IMPS-36, IMPS-37, IMPS-38, IMPS-39, IMPS-40, IMPS-72, IMPS-33
// Why: balance picks the break that keeps the longer line shortest; keep-all leaves only the marks (wbr) to break at.
/** @purity pure */
function propertyFieldNameStyle(isSegmented = false, isColorRow = false): string {
  const size = fieldSizes()
  return (
    `color:${PAINT.quiet};flex:0 0 ${isColorRow ? colorRowNameBasis() : `${size.namePercent}%`};` +
    `text-align:right;font-size:${size.nameTextScale}em;` +
    `text-wrap:balance;overflow-wrap:anywhere;${isSegmented ? 'word-break:keep-all;' : ''}`
  )
}

const SPACE = / /g

const UNBROKEN_SPACE = '\u00a0'

// Spec: IMPS-36
/** @purity non-pure */
function fieldNameElement(host: Document, name: string, segments: readonly string[] | undefined, isColorRow = false): HTMLElement {
  const shown = made(host, 'span', propertyFieldNameStyle(segments !== undefined, isColorRow))
  if (segments === undefined) {
    shown.textContent = name
    return shown
  }
  segments.forEach(/** @purity non-pure */ (segment, at) => {
    if (at > 0) shown.append(host.createElement('wbr'))
    shown.append(segment.replace(SPACE, UNBROKEN_SPACE))
  })
  return shown
}

// Spec: IMPS-49
/** @purity pure */
function propertyControlsStyle(): string {
  return `flex:1;display:flex;flex-wrap:wrap;align-items:flex-start;gap:${fieldSizes().nameGap}px;min-width:0;`
}

// Spec: IMPS-43, IMPS-50, IMPS-66, PR-5, S-589, S-590, IMPS-52
// Why: a date or a choice from a fixed list never shrinks below the host's own drawing of it (JDG-2046, JDG-2098):
// the em floor alone falls short where the host raises small text to its least size.
/** @purity pure */
export function propertyControlStyle(widthInFontSizes: number, sizing: 'fill' | 'asDate' | 'date' | 'keptChoice' = 'fill'): string {
  const flex = {
    fill: 'flex:1;',
    asDate: `flex:0 1 auto;width:${widthInFontSizes}em;`,
    date: 'flex:0 0 auto;width:auto;',
    keptChoice: 'flex:1 0 auto;width:auto;',
  }[sizing]
  return (
    `font:inherit;box-sizing:border-box;${flex}min-width:${widthInFontSizes}em;text-overflow:ellipsis;` +
    `min-height:${fieldSizes().controlMinHeight}px;` +
    `background:${PAINT.ground};color:${PAINT.ink};border:1px solid ${PAINT.rule};`
  )
}

/** @purity pure */
function propertyColorStyle(): string {
  return (
    'font:inherit;box-sizing:border-box;flex:1;min-width:0;padding:0;' +
    `min-height:${fieldSizes().colorMinHeight}px;` +
    `background:${PAINT.ground};border:1px solid ${PAINT.rule};`
  )
}

// Spec: IMPS-35
/** @purity pure */
function propertyCheckStyle(): string {
  return 'font:inherit;flex:none;margin:0;'
}

// Spec: FR-006, CV-9
/** @purity pure */
function controlStyleOf(control: PropertyControl, isWrapping: boolean): string {
  if (control.kind === 'color') return propertyColorStyle()
  if (control.kind === 'boolean') return propertyCheckStyle()
  if (isWrapping) return propertyWrappingStyle()
  return propertyControlStyle(control.widthInFontSizes, sizingOf(control))
}

// Spec: IMPS-61, IMPS-62, IMPS-66, IMPS-67
// Why: a choice with no floor gathers names from the document and must fit the panel (CR-671), so it alone may shrink.
/** @purity pure */
function sizingOf(control: PropertyControl): 'fill' | 'asDate' | 'date' | 'keptChoice' {
  if (control.kind === 'date') return 'date'
  if (control.isSizedAsDate === true) return 'asDate'
  return control.kind === 'choice' && control.widthInFontSizes > 0 ? 'keptChoice' : 'fill'
}

// Spec: MH-1, MH-2, PR-8, IN-3
/** @purity non-pure */
export function markControl(drawn: HTMLElement, control: PropertyControl): void {
  if (control.hint !== undefined) drawn.setAttribute('title', control.hint)
  if (control.isDisabled === true) drawn.setAttribute('disabled', 'true')
}

// Why: `text` is a textarea as well: an input cannot wrap, and FR-006 wraps a long name downwards.
const CONTROL_TAG: Readonly<Record<PropertyControlKind, string>> = {
  text: 'textarea',
  multiline: 'textarea',
  date: 'input',
  number: 'input',
  boolean: 'input',
  choice: 'select',
  color: 'select',
  taskReference: 'span',
}

const CONTROL_INPUT_TYPE: Readonly<Record<PropertyControlKind, string | null>> = {
  text: null,
  multiline: null,
  date: 'date',
  number: 'number',
  boolean: 'checkbox',
  choice: null,
  color: null,
  taskReference: null,
}

const DATE_TIME_INPUT_TYPE = 'datetime-local'

// Trap: must match how textOfValue (properties-panel.ts) writes a boolean; change both.
const TRUE_TEXT = String(true)

const IS_KIND_TYPED_INTO: Readonly<Record<PropertyControlKind, boolean>> = {
  text: true,
  multiline: true,
  date: true,
  number: true,
  boolean: false,
  choice: false,
  color: false,
  taskReference: false,
}

const IS_KIND_WRAPPING: Readonly<Record<PropertyControlKind, boolean>> = {
  text: true,
  multiline: true,
  date: false,
  number: false,
  boolean: false,
  choice: false,
  color: false,
  taskReference: false,
}

const WRAPPING_FIELD_ATTRIBUTE = 'data-field-wraps'

const SINGLE_LINE_ROWS = 1

const LINE_BREAKS = /[\r\n]+/g

// Spec: IMPS-55, IMPS-56, IMPS-57
// Trap: no min-width from widthInFontSizes: FR-006 exempts these kinds from the room rule, and a
// floor wider than the panel pushes the field out past its right edge.
/** @purity pure */
function propertyWrappingStyle(): string {
  return (
    'font:inherit;box-sizing:border-box;flex:1 1 100%;width:100%;min-width:0;max-width:100%;' +
    `min-height:${fieldSizes().controlMinHeight}px;resize:none;overflow:hidden;` +
    'overflow-wrap:anywhere;white-space:pre-wrap;' +
    `background:${PAINT.ground};color:${PAINT.ink};border:1px solid ${PAINT.rule};`
  )
}

// Spec: IMPS-57
/** @purity non-pure */
function growWrappingField(field: Element): void {
  const box = field as Partial<HTMLTextAreaElement>
  const style = box.style
  if (style === undefined || typeof box.scrollHeight !== 'number') return
  if (typeof box.offsetHeight !== 'number' || typeof box.clientHeight !== 'number') return
  // Why: back to the rows height first, or a field that wrapped once never shrinks again.
  style.height = ''
  const frameHeight = box.offsetHeight - box.clientHeight
  if (box.scrollHeight > box.clientHeight) style.height = `${box.scrollHeight + frameHeight}px`
}

// Spec: FR-006, S-589, S-590
/** @purity non-pure */
export function fitPanelFields(panel: HTMLElement): void {
  growWrappingFields(panel)
  matchDateSizedFields(panel)
}

// Spec: IMPS-53
// Why: a host date entry outgrows its em floor at small type (its picker is fixed px), so the field copies the drawn width of the date entry before it.
/** @purity non-pure */
function matchDateSizedFields(panel: HTMLElement): void {
  if (typeof panel.querySelectorAll !== 'function') return
  const dates = Array.from(panel.querySelectorAll<HTMLElement>(DATE_ENTRY_SELECTOR))
  for (const field of Array.from(panel.querySelectorAll<HTMLElement>(`[${DATE_SIZED_FIELD_ATTRIBUTE}]`))) {
    const before = dates.filter((one) => (one.compareDocumentPosition(field) & DOCUMENT_POSITION_FOLLOWING) !== 0)
    const width = before[before.length - 1]?.offsetWidth ?? 0
    if (width > 0) field.style.width = `${width}px`
  }
}

const DATE_SIZED_FIELD_ATTRIBUTE = 'data-field-sized-as-date'
const DATE_ENTRY_SELECTOR = 'input[type="date"], input[type="datetime-local"]'
const DOCUMENT_POSITION_FOLLOWING = 4

/** @purity non-pure */
function growWrappingFields(panel: HTMLElement): void {
  if (typeof panel.querySelectorAll !== 'function') return
  for (const field of Array.from(panel.querySelectorAll(`[${WRAPPING_FIELD_ATTRIBUTE}]`))) {
    growWrappingField(field)
  }
}

// Spec: IMPS-59
/** @purity non-pure */
function watchWrappingField(field: Element, isSingleLine: boolean): void {
  if (typeof field.addEventListener !== 'function') return
  field.addEventListener('input', /** @purity non-pure */ () => {
    const typed = field as Partial<HTMLTextAreaElement>
    // Why: a paste into a one-line value drops its breaks, as a text input does; wrapping itself
    // never writes a break into the value (FR-006).
    if (isSingleLine && typeof typed.value === 'string') {
      const joined = typed.value.replace(LINE_BREAKS, '')
      if (joined !== typed.value) typed.value = joined
    }
    growWrappingField(field)
  })
  if (!isSingleLine) return
  field.addEventListener('keydown', /** @purity non-pure */ (event: Event) => {
    const typed = event as { readonly key?: unknown; readonly isComposing?: unknown }
    // Trap: leave a composing Enter alone; it confirms the input method's candidate.
    if (typed.isComposing === true || typed.key !== HOST_ENTER) return
    // Why: default only; the panel's own Enter listener still commits the value.
    if (typeof event.preventDefault === 'function') event.preventDefault()
  })
}

// Spec: T-016, FR-031, SK-19, IN-6
/** @purity non-pure */
function controlElement(
  host: Document,
  row: string,
  control: PropertyControl,
  typedByRow: Map<string, TextEntryControl> | null,
  marks: FieldMarks,
): HTMLElement {
  const isSizedAsDate = control.isSizedAsDate === true
  const tag = isSizedAsDate ? 'input' : CONTROL_TAG[control.kind]
  const drawn = host.createElement(tag)
  const isWrapping = IS_KIND_WRAPPING[control.kind] && !isSizedAsDate
  drawn.setAttribute('style', controlStyleOf(control, isWrapping))
  markControl(drawn, control)
  if (isWrapping) {
    drawn.setAttribute(WRAPPING_FIELD_ATTRIBUTE, 'true')
    watchWrappingField(drawn, control.kind === 'text')
  }
  drawn.setAttribute('data-field-row', row)
  drawn.setAttribute('data-field-kind', control.kind)
  if (isSizedAsDate) drawn.setAttribute(DATE_SIZED_FIELD_ATTRIBUTE, 'true')

  const inputType = control.isDateTime === true ? DATE_TIME_INPUT_TYPE : CONTROL_INPUT_TYPE[control.kind]
  if (inputType !== null) drawn.setAttribute('type', inputType)

  if (tag === 'select') {
    const values = control.choiceValues ?? null
    const choices = control.choices ?? []
    for (let index = 0; index < choices.length; index += 1) {
      const choice = choices[index] ?? ''
      drawn.append(optionElement(host, values?.[index] ?? choice, choice))
    }
    ;(drawn as HTMLSelectElement).value = control.text
  } else if (control.kind === 'boolean') {
    ;(drawn as HTMLInputElement).checked = control.text === TRUE_TEXT
    letGoOnChange(drawn)
  } else {
    fillTypedValue(drawn, control)
  }

  marks.controlKeys.set(drawn, { row, key: control.key })
  if (IS_KIND_TYPED_INTO[control.kind]) {
    marks.typedControls.add(drawn)
    holdTypedEntry(typedByRow, row, control, drawn)
  }
  return drawn as HTMLElement
}

// Spec: T-016, IN-6
/** @purity non-pure */
export function surfaceFieldElement(host: Document, row: string, control: PropertyControl, marks: FieldMarks): HTMLElement {
  return controlElement(host, row, control, null, marks)
}

// Spec: IMPS-58, T-016
/** @purity non-pure */
function fillTypedValue(drawn: HTMLElement, control: PropertyControl): void {
  if (control.kind === 'multiline') drawn.setAttribute('rows', String(fieldSizes().multilineRows))
  if (control.kind === 'text') drawn.setAttribute('rows', String(SINGLE_LINE_ROWS))
  if (control.kind === 'number') {
    if (control.min !== null) drawn.setAttribute('min', String(control.min))
    if (control.max !== null) drawn.setAttribute('max', String(control.max))
    scrollInsteadOfStepping(drawn)
  }
  ;(drawn as HTMLInputElement).value = control.text
}

const WHEEL_MAY_STOP_DEFAULT: AddEventListenerOptions = { passive: false }

// Spec: MH-4, UN-8, T-023
// Why: the host steps a focused number entry under a plain wheel (DFC-2178); scroll the panel instead.
/** @purity non-pure */
function scrollInsteadOfStepping(field: HTMLElement): void {
  if (typeof field.addEventListener !== 'function') return
  field.addEventListener(
    'wheel',
    /** @purity non-pure */ (event: Event) => {
      const wheel = event as WheelEvent
      if (wheel.ctrlKey || wheel.altKey || wheel.shiftKey || wheel.metaKey) return
      if (field.ownerDocument.activeElement !== field) return
      wheel.preventDefault()
      const scroller = scrollingAncestorOf(field)
      if (scroller !== null) scroller.scrollTop += wheel.deltaY * wheelLinePx(wheel, scroller)
    },
    WHEEL_MAY_STOP_DEFAULT,
  )
}

const SCROLLING_OVERFLOWS: ReadonlySet<string> = new Set(['auto', 'scroll'])

/** @purity semi-pure-mutable */
function scrollingAncestorOf(field: Element): HTMLElement | null {
  const view = field.ownerDocument.defaultView
  for (let at = field.parentElement; at !== null; at = at.parentElement) {
    const overflow = view?.getComputedStyle(at).overflowY ?? ''
    if (SCROLLING_OVERFLOWS.has(overflow) && at.scrollHeight > at.clientHeight) return at
  }
  return null
}

// Spec: IMPS-1519
/** @purity semi-pure-mutable */
export function wheelLinePx(wheel: WheelEvent, scroller: HTMLElement): number {
  if (wheel.deltaMode === wheel.DOM_DELTA_PAGE) return scroller.clientHeight
  if (wheel.deltaMode === wheel.DOM_DELTA_LINE) return NOT_STORED_WHEEL_UNITS['S-514']
  return 1
}

// Spec: AS-1, AS-5
/** @purity non-pure */
function holdTypedEntry(
  typedByRow: Map<string, TextEntryControl> | null,
  row: string,
  control: PropertyControl,
  drawn: Element,
): void {
  if (typedByRow === null) return
  if (control.isFocusTarget === true || !typedByRow.has(row)) {
    typedByRow.set(row, drawn as Element & TextEntryControl)
  }
}

/** @purity non-pure */
function optionElement(host: Document, value: string, choice: string): HTMLElement {
  const option = host.createElement('option')
  option.setAttribute('value', value)
  option.textContent = choice
  return option
}

// Spec: FX-7
/** @purity non-pure */
function pressElement(host: Document, row: string, control: PropertyControl, word: string, marks: FieldMarks): HTMLElement {
  const entry = made(host, 'button', 'font:inherit;flex:none;')
  entry.setAttribute('type', 'button')
  entry.setAttribute('data-field-row', row)
  entry.setAttribute('data-field-kind', control.kind)
  entry.textContent = word
  entry.setAttribute('value', control.text)
  ;(entry as HTMLButtonElement).value = control.text
  markControl(entry, control)
  marks.controlKeys.set(entry, { row, key: control.key })
  commitOnPress(entry, forgetCustomColor)
  return entry
}

const LINK_TASK_ATTRIBUTE = 'data-link-task-uid'

const UNLINKED_VALUE = ''

const UNLINK_GLYPH = '×'

/** @purity pure */
function propertyLinkStyle(): string {
  return (
    'flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;' +
    `cursor:pointer;color:${PAINT.link};text-decoration:underline;`
  )
}

/** @purity pure */
function propertyUnlinkStyle(): string {
  return `font:inherit;flex:none;cursor:pointer;background:${PAINT.ground};color:${PAINT.ink};border:1px solid ${PAINT.rule};`
}

/** @purity pure */
function propertyBadgeStyle(): string {
  return `flex:none;padding:0 0.25em;border:1px solid ${PAINT.rule};color:${PAINT.quiet};font-size:0.85em;line-height:1.4;`
}

// Spec: PR-37, PR-38, T-018, IN-3
/** @purity non-pure */
function linkTailElements(host: Document, control: PropertyControl): readonly HTMLElement[] {
  const tail: HTMLElement[] = []
  if (control.badge !== undefined) {
    const badge = made(host, 'span', propertyBadgeStyle())
    badge.textContent = control.badge.text
    badge.setAttribute('title', control.badge.hint)
    badge.setAttribute('data-link-kind', control.badge.text)
    tail.push(badge)
  }
  if (control.lag !== undefined) {
    const lag = made(host, 'span', `flex:none;color:${PAINT.quiet};`)
    lag.textContent = control.lag
    lag.setAttribute('data-link-lag', 'true')
    tail.push(lag)
  }
  return tail
}

// Spec: PTL-15, PTL-16, PTL-17, PR-37, PR-38, CM-105, SQ-1, S-503, FR-006, IMPS-1418
/** @purity non-pure */
function linkFieldElements(host: Document, row: string, control: PropertyControl, link: NonNullable<PropertyControl['link']>, marks: FieldMarks): readonly HTMLElement[] {
  const name = made(host, 'span', propertyLinkStyle())
  name.textContent = control.text
  name.setAttribute(FIELD_ROW_ATTRIBUTE, row)
  name.setAttribute('data-field-kind', control.kind)
  name.setAttribute(LINK_TASK_ATTRIBUTE, String(link.taskUid))
  if (!link.canUnlink) {
    const line = made(host, 'span', `flex:1 1 100%;display:flex;align-items:center;gap:${fieldSizes().nameGap}px;min-width:0;`)
    line.append(name, ...linkTailElements(host, control))
    return [line]
  }
  const unlink = made(host, 'button', propertyUnlinkStyle())
  unlink.setAttribute('type', 'button')
  ;(unlink as HTMLButtonElement).value = UNLINKED_VALUE
  unlink.textContent = UNLINK_GLYPH
  unlink.setAttribute(FIELD_ROW_ATTRIBUTE, row)
  marks.controlKeys.set(unlink, { row, key: control.key })
  commitOnPress(unlink, forgetCustomColor)
  return [name, unlink]
}

// Spec: PTL-16, SJ-1, T-332
/** @purity semi-pure-mutable */
export function withPropertyLinkJump(answer: ScreenPart | null, first: Element | null): ScreenPart | null {
  if (answer === null || first === null || typeof first.getAttribute !== 'function') return answer
  const uid = first.getAttribute(LINK_TASK_ATTRIBUTE)
  if (uid === null || answer.searchJumpTarget != null) return answer
  return { ...answer, searchJumpTarget: { kind: 'task', taskUid: Number(uid) } }
}

const READOUT_ATTRIBUTE = 'data-field-readout'

const READOUT_MEMBER: keyof PropertyField = 'readout'

// Spec: FR-006, MH-1, PR-5, PR-40, IMPS-54
/** @purity non-pure */
function unitElement(host: Document, unit: string): HTMLElement {
  const shown = made(host, 'span', 'flex:none;align-self:center;white-space:nowrap;')
  shown.textContent = unit
  return shown
}

// Spec: MH-4
// Trap: keep the readout out of this key, or each zoom step rebuilds the panel and a held field reads stale.
/** @purity pure */
export function propertiesPanelKeyOf(description: PropertiesPanel | null): string {
  const withoutReadout = (member: string, value: unknown): unknown => (member === READOUT_MEMBER ? undefined : value)
  return JSON.stringify(description, withoutReadout) ?? ''
}

// Spec: MH-4
/** @purity non-pure */
export function rewritePanelReadouts(panel: HTMLElement, description: PropertiesPanel): void {
  if (typeof panel.querySelector !== 'function') return
  for (const field of description.fields) {
    const readout = field.readout
    if (readout === undefined) continue
    const shown = panel.querySelector(`[${READOUT_ATTRIBUTE}="${field.row}"]`)
    if (shown !== null && shown.textContent !== readout) shown.textContent = readout
  }
}

// Spec: FO-14, FR-156
/** @purity non-pure */
function ownLineOf(host: Document, elements: readonly HTMLElement[]): readonly HTMLElement[] {
  const line = made(host, 'div', 'flex:1 1 100%;display:flex;')
  line.append(...elements)
  return [line]
}

/** @purity non-pure */
function wordsElement(host: Document, words: string): HTMLElement {
  const shown = made(host, 'span', 'white-space:pre-line;')
  shown.textContent = words
  return shown
}

// Spec: T-016, FR-006, CV-9, AS-5, PTL-15
/** @purity non-pure */
function controlElementsOf(host: Document, field: PropertyField, control: PropertyControl, typedByRow: Map<string, TextEntryControl> | null, marks: FieldMarks): readonly HTMLElement[] {
  if (control.color !== undefined) return colorFieldElements(host, field.row, control, typedByRow, marks)
  if (control.swatches !== undefined) return swatchFieldElements(host, field, control, typedByRow, marks)
  if (control.press !== undefined) return [pressElement(host, field.row, control, control.press, marks)]
  if (control.assignee !== undefined) return assigneeDropdownElements(host, field.row, control, control.assignee, typedByRow, marks)
  if (control.link !== undefined) return linkFieldElements(host, field.row, control, control.link, marks)
  if (control.choiceLines !== undefined) return [twoLineChoiceElement(host, { row: field.row, control, marks }, control.choiceLines)]
  return [controlElement(host, field.row, control, typedByRow, marks)]
}

export type ChoiceLines = NonNullable<PropertyControl['choiceLines']>

export type TwoLineChoiceOf = { readonly row: string; readonly control: PropertyControl; readonly marks: FieldMarks }

// Spec: T-016, MH-3, PR-37, PR-38
// Why: pre-line, so a read-only row of one line per dependency shows its lines; a readout is rewritten in place (MH-4).
/** @purity non-pure */
function valueElement(host: Document, field: PropertyField): HTMLElement {
  const value = made(host, 'span', 'white-space:pre-line;')
  if (field.readout === undefined) {
    value.textContent = field.text
    return value
  }
  value.setAttribute(READOUT_ATTRIBUTE, field.row)
  value.textContent = field.readout
  return value
}

// Spec: T-016, T-058, T-104, IMPS-31, IMPS-69, IMPS-33
/** @purity non-pure */
export function fieldElement(
  host: Document,
  field: PropertyField,
  typedByRow: Map<string, TextEntryControl> | null,
  marks: FieldMarks,
): HTMLElement {
  const line = made(host, 'div', propertyFieldStyle())
  line.setAttribute('data-field-row', field.row)
  line.setAttribute('data-editable', String(field.isEditable))
  if (field.isSettledAsOne === true) line.setAttribute(SETTLED_AS_ONE_ATTRIBUTE, 'true')
  const name = fieldNameElement(host, field.name, field.nameBreakSegments, field.controls.some((one) => one.color !== undefined))

  if (field.controls.length === 0) {
    line.append(name, valueElement(host, field))
    return line
  }

  const controls = made(host, 'div', propertyControlsStyle())
  // Why: a read-out with an entrance under it is one field (FX-6, FX-7): the read-out takes the first line.
  if (field.readout !== undefined) {
    const readout = valueElement(host, field)
    readout.style.flex = '1 1 100%'
    controls.append(readout)
  }
  if (field.text !== '' && field.controls.every((one) => one.text === '')) {
    const shown = made(host, 'span', '')
    shown.textContent = field.text
    controls.append(shown)
  }
  for (const control of field.controls) {
    const drawn = control.words === undefined ? controlElementsOf(host, field, control, typedByRow, marks) : [wordsElement(host, control.words)]
    controls.append(...(control.isOwnLine === true ? ownLineOf(host, drawn) : drawn))
  }
  if (field.unit !== undefined) controls.append(unitElement(host, field.unit))
  line.append(name, controls)
  return line
}

// Spec: IMPS-984, IMPS-985
// Why: laid out as a field row, name left and entry right, but carries no field row: it holds no
// value; anchored so a press reaches the shell as any entry's does (T-109).
/** @purity non-pure */
function headEntryElement(host: Document, entry: PropertiesPanel['commands'][number], anchors: Map<string, HTMLElement>): HTMLElement {
  const line = made(host, 'div', propertyFieldStyle())
  const name = made(host, 'span', propertyFieldNameStyle())
  name.textContent = entry.label
  const controls = made(host, 'div', propertyControlsStyle())
  controls.append(anchoredEntry(host, entry, anchors))
  line.append(name, controls)
  return line
}

// Spec: FR-072
/** @purity non-pure */
export function markPropertiesPanel(panel: HTMLElement, description: PropertiesPanel): void {
  panel.setAttribute('data-showing', description.showing)
  panel.setAttribute('data-subject-gone', String(description.isSubjectGone))
}

// Spec: U-25, FR-072, IMPS-90, IMPS-92, IMPS-89
/** @purity non-pure */
export function fillPropertiesPanel(
  host: Document,
  panel: HTMLElement,
  description: PropertiesPanel,
  anchors: Map<string, HTMLElement>,
  typedByRow: Map<string, TextEntryControl>,
  marks: FieldMarks,
): void {
  // Trap: clear first, as anchorsOf does: a leftover row would name a control no longer drawn.
  typedByRow.clear()
  forgetClosedCustomColor(description)
  const folded = foldedGroupsOf(panel)
  const drawn = description.fields.map((field) => fieldElement(host, field, typedByRow, marks))
  const entries = description.commands.map((item) => anchoredEntry(host, item, anchors))
  const wayOut = made(host, 'div', propertyWayOutStyle())
  wayOut.setAttribute(WAY_OUT_ATTRIBUTE, 'true')
  wayOut.append(...entries)
  const head = description.headEntry === undefined ? [] : [headEntryElement(host, description.headEntry, anchors)]
  const laid = withReadOnlyGroups(host, description, drawn, folded)
  const group = description.documentInfoGroup
  if (group === undefined) return panel.replaceChildren(wayOut, ...head, ...laid)
  // Spec: IMPS-2009, FO-1, FO-18, FR-153
  const heading = readOnlyLine(host, DOCUMENT_INFO_HEADING_ATTRIBUTE, group.heading, `color:${PAINT.quiet};margin:${fieldSizes().taskGroupGap}px 0;`)
  panel.replaceChildren(wayOut, ...head, heading, ...laid)
}

const DOCUMENT_INFO_HEADING_ATTRIBUTE = 'data-document-info-heading'

const WAY_OUT_ATTRIBUTE = 'data-way-out'

const READ_ONLY_GROUP_ATTRIBUTE = 'data-read-only-group'

const READ_ONLY_HEADING_ATTRIBUTE = 'data-read-only-heading'

const READ_ONLY_SECTION_ATTRIBUTE = 'data-read-only-section'

// Spec: IMPS-109
// Trap: the panel is rebuilt whenever its description changes, so a group the author folded is read back first.
/** @purity non-pure */
function foldedGroupsOf(panel: HTMLElement): ReadonlySet<string> {
  if (typeof panel.querySelectorAll !== 'function') return new Set()
  const groups = [...panel.querySelectorAll(`[${READ_ONLY_GROUP_ATTRIBUTE}]`)]
  return new Set(groups.filter((group) => !group.hasAttribute('open')).map((group) => group.getAttribute(READ_ONLY_GROUP_ATTRIBUTE) ?? ''))
}

/** @purity non-pure */
function readOnlyLine(host: Document, attribute: string, words: string, style: string): HTMLElement {
  const line = made(host, 'div', style)
  line.setAttribute(attribute, words)
  line.textContent = words
  return line
}

// Spec: IMPS-108, IMPS-109, IMPS-110
/** @purity non-pure */
function readOnlyGroupElement(host: Document, group: NonNullable<PropertyField['readOnlyGroup']>, isFolded: boolean): HTMLElement {
  const box = made(host, 'details', `margin-bottom:${fieldSizes().taskGroupGap}px;`)
  box.setAttribute(READ_ONLY_GROUP_ATTRIBUTE, group.key)
  if (!isFolded) box.setAttribute('open', '')
  const summary = made(host, 'summary', `cursor:pointer;margin-bottom:${fieldSizes().taskGroupGap}px;`)
  summary.textContent = group.name
  box.append(summary)
  return box
}

// Spec: IMPS-107, IMPS-108, IMPS-110, IMPS-116
// Why: the read-only rows come last; each group is one foldable box, open at first, a window's name heading its rows.
/** @purity non-pure */
function withReadOnlyGroups(
  host: Document,
  description: PropertiesPanel,
  drawn: readonly HTMLElement[],
  folded: ReadonlySet<string>,
): readonly HTMLElement[] {
  const laid: HTMLElement[] = []
  let box: HTMLElement | null = null
  let section: string | undefined
  description.fields.forEach(/** @purity non-pure */ (field, at) => {
    const element = drawn[at]
    const group = field.readOnlyGroup
    if (element === undefined) return
    if (group === undefined) {
      laid.push(element)
      return
    }
    if (box === null && description.readOnlyHeading !== undefined) {
      laid.push(readOnlyLine(host, READ_ONLY_HEADING_ATTRIBUTE, description.readOnlyHeading, `color:${PAINT.quiet};margin:${fieldSizes().taskGroupGap}px 0;`))
    }
    if (box === null || box.getAttribute(READ_ONLY_GROUP_ATTRIBUTE) !== group.key) {
      box = readOnlyGroupElement(host, group, folded.has(group.key))
      section = undefined
      laid.push(box)
    }
    if (group.section !== undefined && group.section !== section) {
      section = group.section
      box.append(readOnlyLine(host, READ_ONLY_SECTION_ATTRIBUTE, section, `color:${PAINT.quiet};font-size:${fieldSizes().nameTextScale}em;`))
    }
    box.append(element)
  })
  return laid
}
