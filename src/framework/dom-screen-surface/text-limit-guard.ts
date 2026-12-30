// File: DomScreenSurface: the guard of the fields that write a text column: no character over the column's limit enters, and the limit is told.
// @unit      UF-319  (docs/spec/05-07-design.md, table T-075)
// @component DomScreenSurface, layer Framework (table T-062)
// @purity    non-pure

import type { PropertyControl } from '../../adapter/screen-renderer/screen-renderer'

export type TextLimit = NonNullable<PropertyControl['textLimit']>

export type ListenTo = (type: string, listener: (event: Event) => void) => void

// Why: the count and the cut of Document (IMPS-2221), handed in by the shell: DomScreenSurface declares no edge to Document.
export interface TextMeasure {
  readonly countOf: (text: string) => number
  readonly headWithin: (text: string, limit: number) => string
}

// Spec: RS-130, RS-131, RS-132
export interface TextLimitTold {
  readonly reason: 'RS-130' | 'RS-131' | 'RS-132'
  readonly fieldName: string
  readonly characterLimit: number
  readonly leftOutCount: number | null
}

export interface TextLimitHands {
  readonly measure: TextMeasure
  readonly tell: (told: TextLimitTold) => void
}

const CHARACTER_LIMIT_ATTRIBUTE = 'data-character-limit'
const FIELD_NAME_ATTRIBUTE = 'data-field-name'
const URL_FIELD_ATTRIBUTE = 'data-url-field'
const MULTI_LINE_ATTRIBUTE = 'data-multi-line'
const PLAIN_TEXT_TYPE = 'text/plain'
const LINE_BREAK = '\n'
const LINE_BREAK_INPUTS: ReadonlySet<unknown> = new Set(['insertLineBreak', 'insertParagraph'])

// Why: an attribute, not a mark (IMPS-2222): the limit is drawn with the field, and a field drawn with none is never guarded.
/** @purity non-pure */
export function markTextLimit(drawn: Element, limit: TextLimit | undefined): void {
  if (limit === undefined) return
  drawn.setAttribute(CHARACTER_LIMIT_ATTRIBUTE, String(limit.characterLimit))
  drawn.setAttribute(FIELD_NAME_ATTRIBUTE, limit.fieldName)
  if (limit.isUrl) drawn.setAttribute(URL_FIELD_ATTRIBUTE, 'true')
  if (limit.isMultiLine) drawn.setAttribute(MULTI_LINE_ATTRIBUTE, 'true')
}

interface LimitedEntry {
  readonly control: HTMLInputElement | HTMLTextAreaElement
  readonly limit: TextLimit
}

/** @purity semi-pure-mutable */
function limitedEntryOf(target: unknown): LimitedEntry | null {
  const element = target as Partial<HTMLInputElement> | null
  if (element === null || typeof element !== 'object' || typeof element.getAttribute !== 'function') return null
  const characterLimit = Number(element.getAttribute(CHARACTER_LIMIT_ATTRIBUTE))
  if (!Number.isInteger(characterLimit) || characterLimit <= 0 || typeof element.value !== 'string') return null
  const fieldName = element.getAttribute(FIELD_NAME_ATTRIBUTE) ?? ''
  const isUrl = element.getAttribute(URL_FIELD_ATTRIBUTE) === 'true'
  const isMultiLine = element.getAttribute(MULTI_LINE_ATTRIBUTE) === 'true'
  return { control: element as HTMLInputElement, limit: { characterLimit, fieldName, isUrl, isMultiLine } }
}

type Around = { readonly before: string; readonly after: string }

type AroundComposition = Around & { readonly value: string }

// Why: the text around the chosen characters, which a typed text replaces (IMPS-2222).
/** @purity semi-pure-mutable */
function aroundChoice(control: LimitedEntry['control']): Around {
  const { value } = control
  const start = control.selectionStart ?? value.length
  const end = control.selectionEnd ?? start
  return { before: value.slice(0, start), after: value.slice(end) }
}

export interface TextLimitGuard {
  readonly host: Document
  readonly hands: TextLimitHands
  // Why: RS-130 is told once for each edit of a field (IMPS-2222); a focus starts the edit again.
  readonly toldOnce: WeakSet<object>
  readonly aroundComposition: WeakMap<object, AroundComposition>
  // Why: the host raises no change for a value a script wrote, so the panel settles these fields when the focus leaves.
  readonly writtenUnsettled: WeakSet<object>
  readonly draggedFrom: { current: unknown }
}

// Why: counted as the field holds it (IMPS-2221): a field of many lines keeps a line break as LF, a one-line field takes it out.
/** @purity pure */
function heldTextOf(entry: LimitedEntry, text: string): string {
  return entry.limit.isMultiLine ? text.replace(CRLF_OR_CR, LINE_BREAK) : text.replace(ANY_LINE_BREAK, '')
}

const CRLF_OR_CR = /\r\n?/g
const ANY_LINE_BREAK = /[\r\n]/g

/** @purity non-pure */
function tellLimit(guard: TextLimitGuard, entry: LimitedEntry, reason: TextLimitTold['reason'], leftOutCount: number | null): void {
  if (reason === 'RS-130') {
    if (guard.toldOnce.has(entry.control)) return
    guard.toldOnce.add(entry.control)
  }
  guard.hands.tell({ reason, fieldName: entry.limit.fieldName, characterLimit: entry.limit.characterLimit, leftOutCount })
}

/** @purity pure */
function roomAround(guard: TextLimitGuard, entry: LimitedEntry, around: Around): number {
  const { countOf } = guard.hands.measure
  return entry.limit.characterLimit - countOf(around.before) - countOf(around.after)
}

// Spec: IMPS-2222, IMPS-2223, IMPS-2224
// Why: a text that fits is left to the host, so typing, undo and the caret stay the host's own.
/** @purity non-pure */
function guardInsertion(guard: TextLimitGuard, entry: LimitedEntry, text: string, event: Event, around = aroundChoice(entry.control)): void {
  const { countOf, headWithin } = guard.hands.measure
  const held = heldTextOf(entry, text)
  const count = countOf(held)
  const room = roomAround(guard, entry, around)
  if (count <= room) return
  if (typeof event.preventDefault === 'function') event.preventDefault()
  if (count === 1) return tellLimit(guard, entry, 'RS-130', null)
  if (entry.limit.isUrl) return tellLimit(guard, entry, 'RS-132', null)
  const head = headWithin(held, Math.max(room, 0))
  if (head !== '') putAround(guard, entry.control, around, head)
  tellLimit(guard, entry, 'RS-131', count - countOf(head))
}

// Why: not typed through the host, which types into the focused field (on a drop, the field dragged from) and slowly for many lines.
/** @purity non-pure */
function putAround(guard: TextLimitGuard, control: LimitedEntry['control'], around: Around, text: string): void {
  const caret = around.before.length + text.length
  putValue(guard, control, around.before + text + around.after, caret, caret)
}

/** @purity non-pure */
function putValue(guard: TextLimitGuard, control: LimitedEntry['control'], value: string, start: number, end: number): void {
  control.focus?.()
  control.value = value
  guard.writtenUnsettled.add(control)
  control.setSelectionRange?.(start, end)
  control.dispatchEvent?.(new Event('input', { bubbles: true }))
}

// Why: a drop puts its text where it was dropped; dragged from the same field it moves the chosen text, which leaves.
/** @purity semi-pure-mutable */
function dropAroundOf(guard: TextLimitGuard, control: LimitedEntry['control'], event: Event): Around {
  if (guard.draggedFrom.current === control) return aroundChoice(control)
  const { clientX, clientY } = event as Partial<DragEvent>
  const point = clientX === undefined || clientY === undefined ? null : (guard.host as Partial<Document>).caretPositionFromPoint?.(clientX, clientY)
  const at = point?.offsetNode === control ? point.offset : control.value.length
  return { before: control.value.slice(0, at), after: control.value.slice(at) }
}

/** @purity semi-pure-mutable */
function insertedTextOf(event: Event): string | null {
  const input = event as Partial<InputEvent>
  if (typeof input.inputType !== 'string' || !input.inputType.startsWith('insert')) return null
  if (input.isComposing === true || input.inputType === 'insertCompositionText') return null
  if (LINE_BREAK_INPUTS.has(input.inputType)) return LINE_BREAK
  return input.data ?? input.dataTransfer?.getData(PLAIN_TEXT_TYPE) ?? null
}

// Why: composing characters are never counted (IMPS-2222); the committed text is cut as a paste is (IMPS-2223).
/** @purity non-pure */
function settleComposition(guard: TextLimitGuard, entry: LimitedEntry, committed: string): void {
  const around = guard.aroundComposition.get(entry.control)
  guard.aroundComposition.delete(entry.control)
  if (around === undefined) return
  const { countOf, headWithin } = guard.hands.measure
  const count = countOf(committed)
  const room = roomAround(guard, entry, around)
  if (count <= room) return
  const head = entry.limit.isUrl ? '' : headWithin(committed, Math.max(room, 0))
  if (head === '') putValue(guard, entry.control, around.value, around.before.length, around.value.length - around.after.length)
  else putAround(guard, entry.control, around, head)
  if (count === 1) return tellLimit(guard, entry, 'RS-130', null)
  tellLimit(guard, entry, entry.limit.isUrl ? 'RS-132' : 'RS-131', entry.limit.isUrl ? null : count - countOf(head))
}

// Spec: IMPS-2222, IMPS-2223
/** @purity non-pure */
export function listenTextLimits(guard: TextLimitGuard, listen: ListenTo): void {
  listen('focusin', /** @purity non-pure */ (event: Event) => {
    guard.toldOnce.delete(event.target as object)
    guard.writtenUnsettled.delete(event.target as object)
  })
  listen('change', (event: Event) => void guard.writtenUnsettled.delete(event.target as object))
  listen('dragstart', (event: Event) => void (guard.draggedFrom.current = event.target))
  listen('dragend', () => void (guard.draggedFrom.current = null))
  listen('beforeinput', /** @purity non-pure */ (event: Event) => {
    const entry = limitedEntryOf(event.target)
    const text = entry === null ? null : insertedTextOf(event)
    if (entry !== null && text !== null) guardInsertion(guard, entry, text, event)
  })
  /** @purity non-pure */
  const guardTransfer = (event: Event, text: string | undefined, isDrop: boolean): void => {
    const entry = limitedEntryOf(event.target)
    if (entry === null || event.defaultPrevented === true || text === undefined || text === '') return
    guardInsertion(guard, entry, text, event, isDrop ? dropAroundOf(guard, entry.control, event) : aroundChoice(entry.control))
  }
  listen('paste', (event: Event) => guardTransfer(event, (event as Partial<ClipboardEvent>).clipboardData?.getData(PLAIN_TEXT_TYPE), false))
  listen('drop', (event: Event) => guardTransfer(event, (event as Partial<DragEvent>).dataTransfer?.getData(PLAIN_TEXT_TYPE), true))
  listen('compositionstart', /** @purity non-pure */ (event: Event) => {
    const entry = limitedEntryOf(event.target)
    if (entry !== null) guard.aroundComposition.set(entry.control, { ...aroundChoice(entry.control), value: entry.control.value })
  })
  listen('compositionend', /** @purity non-pure */ (event: Event) => {
    const entry = limitedEntryOf(event.target)
    if (entry !== null) settleComposition(guard, entry, (event as Partial<CompositionEvent>).data ?? '')
  })
}

/** @purity pure */
export function textLimitGuardOf(host: Document, hands: TextLimitHands): TextLimitGuard {
  return {
    host,
    hands,
    toldOnce: new WeakSet<object>(),
    aroundComposition: new WeakMap<object, AroundComposition>(),
    writtenUnsettled: new WeakSet<object>(),
    draggedFrom: { current: null },
  }
}

// Spec: IMPS-2223
// Why: true once for a field whose cut text the guard wrote and no change has settled since, so the panel settles it.
/** @purity non-pure */
export function tookUnsettledWrite(guard: TextLimitGuard | null, control: object): boolean {
  return guard !== null && guard.writtenUnsettled.delete(control)
}

// Why: a cut URL points to another page (IMPS-2224), so an over-long one is left out whole and the field keeps its value.
/** @purity non-pure */
export function leaveOutOverLongUrl(guard: TextLimitGuard | null, target: unknown, address: string): boolean {
  const entry = limitedEntryOf(target)
  if (guard === null || entry === null || guard.hands.measure.countOf(heldTextOf(entry, address)) <= entry.limit.characterLimit) return false
  tellLimit(guard, entry, 'RS-132', null)
  return true
}

// Spec: IMPS-2224, IMPS-2223
/** @purity non-pure */
export function titleWithinLimit(guard: TextLimitGuard | null, titleControl: HTMLInputElement, title: string): string {
  const entry = limitedEntryOf(titleControl)
  if (guard === null || entry === null) return title
  const { countOf, headWithin } = guard.hands.measure
  const held = heldTextOf(entry, title)
  const count = countOf(held)
  if (count <= entry.limit.characterLimit) return held
  const head = headWithin(held, entry.limit.characterLimit)
  tellLimit(guard, entry, 'RS-131', count - countOf(head))
  return head
}
