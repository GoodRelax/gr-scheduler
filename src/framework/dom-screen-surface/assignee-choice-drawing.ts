// File: DomScreenSurface: draws the list of the Properties Panel's assignee field (FR-099): opens it, narrows it, picks from it and closes it.
// @unit      UF-278   (docs/spec/05-07-design.md, table T-075)
// @component DomScreenSurface, layer Framework (table T-062)
// @purity    non-pure

import { type PropertyControl, ASSIGNEE_LIST_SEPARATOR } from '../../adapter/screen-renderer/screen-renderer'
import { NOT_STORED_PROPERTY_FIELD_SIZES, PAINT, commandEntry, made } from './dom-screen-surface'
import {
  type FieldMarks,
  type TextEntryControl,
  FIELD_ROW_ATTRIBUTE,
  HOST_CHANGE,
  HOST_CLICK,
  fieldIdentityOf,
  isEnterTyped,
} from './field-editing'
import { markTextLimit } from './text-limit-guard'
import { LINES_PER_CHOICE, closedFieldOf } from './two-line-choice-drawing'
import { noteTabbed } from './window-frame-drawing'
import { FIELD_LINE_HEIGHT, fieldSizes, propertyControlStyle } from './properties-panel-drawing'

// Why: the open list, its narrowing and order outlive the redraw after each check; the filter regains the focus.
const openAssigneeList: { identity: string | null; typed: string; isDescending: boolean; isFilterRefocused: boolean } = {
  identity: null,
  typed: '',
  isDescending: false,
  isFilterRefocused: false,
}

type AssigneeComboOf = NonNullable<PropertyControl['assignee']>

const ASSIGNEE_FIELD_ATTRIBUTE = 'data-assignee-field'

const ASSIGNEE_LIST_ATTRIBUTE = 'data-assignee-list'

const ASSIGNEE_PERSON_ATTRIBUTE = 'data-assignee-person'

const ASSIGNEE_ADD_ATTRIBUTE = 'data-assignee-add'

/** @purity pure */
function assigneeListStyle(): string {
  return (
    `flex:1 1 100%;display:flex;flex-direction:column;border:1px solid ${PAINT.rule};` +
    `background:${PAINT.ground};color:${PAINT.ink};`
  )
}

// Spec: AS-5, S-607
/** @purity pure */
function assigneeItemsStyle(): string {
  const height = NOT_STORED_PROPERTY_FIELD_SIZES['S-607'] * LINES_PER_CHOICE * FIELD_LINE_HEIGHT
  return `display:flex;flex-direction:column;max-height:${height}em;overflow-y:auto;`
}

const heldPresses = new WeakMap<object, () => void>()

// Why: preventDefault keeps the focus where it is; stopPropagation keeps the press from settle-on-press-outside.
/** @purity non-pure */
function onPressHeld(element: HTMLElement, act: () => void): void {
  element.addEventListener('pointerdown', /** @purity non-pure */ (event: Event) => {
    event.preventDefault()
    event.stopPropagation()
    act()
  })
  heldPresses.set(element, act)
}

// Spec: IMPS-2370
// Why: the input source alone knows whether the key belongs to a tabbed button; a click the browser makes of a key does not say so.
/** @purity non-pure */
export function pressHeldButton(button: HTMLElement): boolean {
  const act = heldPresses.get(button)
  act?.()
  return act !== undefined
}

// Spec: IMPS-2370, IMPS-2374
export const TABBED_BUTTON_HANDS = { noteTabbed, pressHeldButton }

// Spec: AS-5, AS-7, IC-125, IC-126
// Why: one carrier writes, as a list choice does; the filter lets go first, or the held field stops the redraw (MH-2).
/** @purity non-pure */
function commitAssignee(carrier: HTMLElement, filter: HTMLInputElement, write: { readonly key: PropertyControl['key']; readonly text: string; readonly pick: AssigneePick }, marks: FieldMarks): void {
  const isFocused = filter.ownerDocument.activeElement === filter
  openAssigneeList.isFilterRefocused = isFocused
  if (isFocused) filter.blur()
  ;(carrier as HTMLButtonElement).value = write.text
  marks.controlKeys.set(carrier, { row: carrier.getAttribute(FIELD_ROW_ATTRIBUTE) ?? '', key: write.key })
  marks.controlPicks.set(carrier, write.pick)
  carrier.dispatchEvent(new Event(HOST_CHANGE, { bubbles: true }))
}

type AssigneePick = NonNullable<ReturnType<FieldMarks['controlPicks']['get']>>

/** @purity pure */
function seatedKeyOf(control: PropertyControl, resourceUid: number | null): PropertyControl['key'] {
  return { ...(control.key as Extract<PropertyControl['key'], { holder: 'assignment' }>), resourceUid }
}

// Spec: AS-5, AS-7, AS-10, IMPS-64
/** @purity non-pure */
function assigneeItemElement(
  host: Document,
  candidate: ReturnType<AssigneeComboOf['candidatesOf']>[number],
  isSeated: boolean,
  press: () => void,
): HTMLElement {
  // Why: a div, not a label: a label would flip its own check and raise a change of its own.
  const item = made(host, 'div', `display:flex;align-items:center;gap:${fieldSizes().nameGap}px;cursor:default;padding:0 0.25em;`)
  const check = made(host, 'input', 'margin:0;flex:none;pointer-events:none;')
  check.setAttribute('type', 'checkbox')
  check.setAttribute('tabindex', '-1')
  ;(check as HTMLInputElement).checked = isSeated
  const word = made(host, 'span', 'overflow-wrap:anywhere;')
  word.textContent = candidate.word
  item.append(check, word)
  item.setAttribute(candidate.pick === 'add' ? ASSIGNEE_ADD_ATTRIBUTE : ASSIGNEE_PERSON_ATTRIBUTE, candidate.value)
  onPressHeld(item, press)
  return item
}

// Spec: AS-5, AS-7, AS-10, IC-123, IC-124
/** @purity non-pure */
function drawAssigneeItems(
  host: Document,
  items: HTMLElement,
  control: PropertyControl,
  combo: AssigneeComboOf,
  send: (key: PropertyControl['key'], text: string, pick: AssigneePick) => void,
): void {
  const candidates = combo.candidatesOf(openAssigneeList.typed, openAssigneeList.isDescending)
  items.replaceChildren(...candidates.map(/** @purity non-pure */ (one) => {
    const uid = Number(one.value)
    const isSeated = one.pick === 'candidate' && combo.seated.includes(uid)
    return assigneeItemElement(host, one, isSeated, /** @purity non-pure */ () => {
      if (one.pick === 'add') send(seatedKeyOf(control, null), one.value, 'add')
      else if (isSeated) send(seatedKeyOf(control, uid), UNASSIGN_TOKEN, 'candidate')
      else send(seatedKeyOf(control, null), one.value, 'candidate')
    })
  }))
}

const UNASSIGN_TOKEN = '-'

// Spec: AS-5, IC-123, IC-124, IC-125, IC-126
/** @purity non-pure */
function assigneeHeadElement(
  host: Document,
  combo: AssigneeComboOf,
  redraw: () => void,
  sendList: (pick: 'all' | 'none') => void,
): HTMLElement {
  const checks = combo.checkEntries.map(/** @purity non-pure */ (item, at) => {
    const entry = commandEntry(host, item)
    onPressHeld(entry, () => sendList(at === 0 ? 'all' : 'none'))
    return entry
  })
  const sorts = combo.sortEntries.map(/** @purity non-pure */ (item, at) => {
    const entry = commandEntry(host, { ...item, isPressed: (at === 1) === openAssigneeList.isDescending })
    onPressHeld(entry, /** @purity non-pure */ () => {
      openAssigneeList.isDescending = at === 1
      redraw()
    })
    return entry
  })
  const head = made(host, 'div', `display:flex;flex-wrap:wrap;gap:${fieldSizes().nameGap}px;`)
  head.append(...checks, ...sorts)
  return head
}

// Spec: AS-5, AS-8, SV-4
/** @purity non-pure */
function onAssigneeFilterKey(event: Event, combo: AssigneeComboOf, check: (uid: number) => void): void {
  if (!isEnterTyped(event)) return
  event.preventDefault()
  event.stopPropagation()
  const typed = openAssigneeList.typed.trim()
  const named = combo.people.find((one) => one.name === typed)
  if (named !== undefined && !combo.seated.includes(named.uid)) check(named.uid)
}

// Spec: AS-5, IC-125, IC-126
/** @purity pure */
function shownUidsOf(combo: AssigneeComboOf, isSeated: boolean): string {
  return combo
    .candidatesOf(openAssigneeList.typed, openAssigneeList.isDescending)
    .filter((one) => one.pick === 'candidate' && combo.seated.includes(Number(one.value)) === isSeated)
    .map((one) => one.value)
    .join(ASSIGNEE_LIST_SEPARATOR)
}

// Spec: AS-5, SV-4
/** @purity non-pure */
function assigneeFilterOf(host: Document, row: string, control: PropertyControl, marks: FieldMarks): HTMLInputElement {
  const filter = made(host, 'input', propertyControlStyle(control.widthInFontSizes)) as HTMLInputElement
  filter.setAttribute('type', 'text')
  filter.setAttribute('data-assignee-filter', row)
  markTextLimit(filter, control.textLimit)
  filter.value = openAssigneeList.typed
  // Why: a text entry (T-292): while it holds the focus its keys are its own, not the single-key shortcuts.
  marks.typedControls.add(filter)
  marks.typedRows.set(filter, row)
  return filter
}

// Spec: AS-5, AS-7, AS-10, IC-123, IC-124, IC-125, IC-126
/** @purity non-pure */
function assigneeListElement(
  host: Document,
  parts: { readonly row: string; readonly control: PropertyControl; readonly combo: AssigneeComboOf; readonly marks: FieldMarks },
  filter: HTMLInputElement,
  carrier: HTMLElement,
): HTMLElement {
  const { row, control, combo, marks } = parts
  const list = made(host, 'div', assigneeListStyle())
  list.setAttribute(ASSIGNEE_LIST_ATTRIBUTE, row)
  const items = made(host, 'div', assigneeItemsStyle())
  const send = (key: PropertyControl['key'], text: string, pick: AssigneePick): void =>
    commitAssignee(carrier, filter, { key, text, pick }, marks)
  const redraw = (): void => drawAssigneeItems(host, items, control, combo, send)
  /** @purity non-pure */
  const sendList = (pick: 'all' | 'none'): void => {
    const uids = shownUidsOf(combo, pick === 'none')
    if (uids !== '') send(seatedKeyOf(control, null), uids, pick)
  }
  filter.addEventListener('input', /** @purity non-pure */ () => {
    openAssigneeList.typed = filter.value
    redraw()
  })
  filter.addEventListener('keydown', (event: Event) =>
    onAssigneeFilterKey(event, combo, (uid) => send(seatedKeyOf(control, null), String(uid), 'candidate')),
  )
  list.append(filter, assigneeHeadElement(host, combo, redraw, sendList), items)
  redraw()
  return list
}

// Spec: AS-1, AS-5, FR-059, AS-13, IMPS-63, IMPS-65
/** @purity non-pure */
export function assigneeDropdownElements(
  host: Document,
  row: string,
  control: PropertyControl,
  combo: AssigneeComboOf,
  typedByRow: Map<string, TextEntryControl> | null,
  marks: FieldMarks,
): readonly HTMLElement[] {
  const identity = fieldIdentityOf(row, control)
  const field = made(host, 'span', 'display:flex;flex-direction:column;flex:1 1 100%;min-width:0;')
  field.setAttribute(ASSIGNEE_FIELD_ATTRIBUTE, row)
  const word = made(host, 'span', 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap;')
  word.textContent = combo.fieldWord
  const shown = closedFieldOf(host, row, control, word)
  const carrier = made(host, 'button', 'display:none;')
  carrier.setAttribute(FIELD_ROW_ATTRIBUTE, row)
  const filter = assigneeFilterOf(host, row, control, marks)
  const isOpen = (): boolean => field.querySelector(`[${ASSIGNEE_LIST_ATTRIBUTE}]`) !== null
  /** @purity non-pure */
  const open = (): void => {
    if (isOpen()) return
    if (openAssigneeList.identity !== identity) Object.assign(openAssigneeList, { typed: '', isDescending: false })
    openAssigneeList.identity = identity
    filter.value = openAssigneeList.typed
    field.append(assigneeListElement(host, { row, control, combo, marks }, filter, carrier))
    closeAssigneeOnPressElsewhere(host, field)
  }
  holdAssigneeFocus(filter, open, typedByRow, row)
  field.append(shown, carrier)
  if (openAssigneeList.identity === identity) open()
  if (openAssigneeList.isFilterRefocused && isOpen()) refocusAssigneeFilter(filter)
  shown.addEventListener(HOST_CLICK, () => (isOpen() ? closeAssigneeList(field) : open()))
  return [field]
}

// Why: AS-1 focuses the row's typed entry; the filter is that entry, so its focus opens the list first.
/** @purity non-pure */
function holdAssigneeFocus(
  filter: HTMLInputElement,
  open: () => void,
  typedByRow: Map<string, TextEntryControl> | null,
  row: string,
): void {
  const focusFilter = filter.focus.bind(filter)
  filter.focus = /** @purity non-pure */ (options?: FocusOptions): void => {
    open()
    focusFilter(options)
  }
  typedByRow?.set(row, filter)
}

/** @purity non-pure */
function refocusAssigneeFilter(filter: HTMLInputElement): void {
  openAssigneeList.isFilterRefocused = false
  queueMicrotask(/** @purity non-pure */ () => {
    if (filter.isConnected) filter.focus()
  })
}

/** @purity non-pure */
function closeAssigneeList(field: HTMLElement): void {
  Object.assign(openAssigneeList, { identity: null, typed: '', isDescending: false, isFilterRefocused: false })
  field.querySelector(`[${ASSIGNEE_LIST_ATTRIBUTE}]`)?.remove()
}

// Why: a field the panel has since redrawn lets go of the listener.
/** @purity non-pure */
function closeAssigneeOnPressElsewhere(host: Document, field: HTMLElement): void {
  /** @purity non-pure */
  const onPress = (event: Event): void => {
    if (field.isConnected && field.contains(event.target as Node)) return
    host.removeEventListener('pointerdown', onPress, true)
    if (field.isConnected) closeAssigneeList(field)
  }
  host.addEventListener('pointerdown', onPress, true)
}
