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
  return { control: element as HTMLInputElement, limit: { characterLimit, fieldName, isUrl } }
}

// Why: the text around the chosen characters, which a typed text replaces (IMPS-2222).
/** @purity semi-pure-mutable */
function aroundChoice(control: LimitedEntry['control']): { readonly before: string; readonly after: string } {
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
  readonly aroundComposition: WeakMap<object, { readonly before: string; readonly after: string }>
}

/** @purity non-pure */
function tellLimit(guard: TextLimitGuard, entry: LimitedEntry, reason: TextLimitTold['reason'], leftOutCount: number | null): void {
  if (reason === 'RS-130') {
    if (guard.toldOnce.has(entry.control)) return
    guard.toldOnce.add(entry.control)
  }
  guard.hands.tell({ reason, fieldName: entry.limit.fieldName, characterLimit: entry.limit.characterLimit, leftOutCount })
}

// Spec: IMPS-2222, IMPS-2223, IMPS-2224
// Why: a text that fits is left to the host, so typing, undo and the caret stay the host's own.
/** @purity non-pure */
function guardInsertion(guard: TextLimitGuard, entry: LimitedEntry, text: string, event: Event): void {
  const { countOf, headWithin } = guard.hands.measure
  const count = countOf(text)
  const { before, after } = aroundChoice(entry.control)
  const room = entry.limit.characterLimit - countOf(before) - countOf(after)
  if (count <= room) return
  if (typeof event.preventDefault === 'function') event.preventDefault()
  if (count === 1) return tellLimit(guard, entry, 'RS-130', null)
  if (entry.limit.isUrl) return tellLimit(guard, entry, 'RS-132', null)
  const head = headWithin(text, Math.max(room, 0))
  if (head !== '') insertAtChoice(guard.host, entry.control, head)
  tellLimit(guard, entry, 'RS-131', count - countOf(head))
}

/** @purity non-pure */
export function isTypedByHost(host: Document, text: string): boolean {
  return typeof host.execCommand === 'function' && host.execCommand('insertText', false, text)
}

// Why: typed as the host types, so undo keeps it; a host that cannot type puts the text where the choice was.
/** @purity non-pure */
function insertAtChoice(host: Document, control: LimitedEntry['control'], text: string): void {
  if (isTypedByHost(host, text)) return
  const { before, after } = aroundChoice(control)
  control.value = before + text + after
  control.setSelectionRange?.(before.length + text.length, before.length + text.length)
  control.dispatchEvent?.(new Event('input', { bubbles: true }))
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
  const room = entry.limit.characterLimit - countOf(around.before) - countOf(around.after)
  if (count <= room) return
  const head = entry.limit.isUrl ? '' : headWithin(committed, Math.max(room, 0))
  entry.control.value = around.before + head + around.after
  const caret = around.before.length + head.length
  entry.control.setSelectionRange?.(caret, caret)
  entry.control.dispatchEvent?.(new Event('input', { bubbles: true }))
  if (count === 1) return tellLimit(guard, entry, 'RS-130', null)
  tellLimit(guard, entry, entry.limit.isUrl ? 'RS-132' : 'RS-131', entry.limit.isUrl ? null : count - countOf(head))
}

// Spec: IMPS-2222, IMPS-2223
/** @purity non-pure */
export function listenTextLimits(guard: TextLimitGuard, listen: ListenTo): void {
  listen('focusin', (event: Event) => void guard.toldOnce.delete(event.target as object))
  listen('beforeinput', /** @purity non-pure */ (event: Event) => {
    const entry = limitedEntryOf(event.target)
    const text = entry === null ? null : insertedTextOf(event)
    if (entry !== null && text !== null) guardInsertion(guard, entry, text, event)
  })
  /** @purity non-pure */
  const guardTransfer = (event: Event, text: string | undefined): void => {
    const entry = limitedEntryOf(event.target)
    if (entry !== null && event.defaultPrevented !== true && text !== undefined && text !== '') guardInsertion(guard, entry, text, event)
  }
  listen('paste', (event: Event) => guardTransfer(event, (event as Partial<ClipboardEvent>).clipboardData?.getData(PLAIN_TEXT_TYPE)))
  listen('drop', (event: Event) => guardTransfer(event, (event as Partial<DragEvent>).dataTransfer?.getData(PLAIN_TEXT_TYPE)))
  listen('compositionstart', /** @purity non-pure */ (event: Event) => {
    const entry = limitedEntryOf(event.target)
    if (entry !== null) guard.aroundComposition.set(entry.control, aroundChoice(entry.control))
  })
  listen('compositionend', /** @purity non-pure */ (event: Event) => {
    const entry = limitedEntryOf(event.target)
    if (entry !== null) settleComposition(guard, entry, (event as Partial<CompositionEvent>).data ?? '')
  })
}

// Spec: IMPS-2222
/** @purity semi-pure-mutable */
export function textLimitGuardOf(host: Document, hands: TextLimitHands): TextLimitGuard {
  return { host, hands, toldOnce: new WeakSet<object>(), aroundComposition: new WeakMap<object, { before: string; after: string }>() }
}

// Why: a cut URL points to another page (IMPS-2224), so an over-long one is left out whole and the field keeps its value.
/** @purity non-pure */
export function isOverLimit(guard: TextLimitGuard | null, target: unknown, address: string): boolean {
  const entry = limitedEntryOf(target)
  if (guard === null || entry === null || guard.hands.measure.countOf(address) <= entry.limit.characterLimit) return false
  tellLimit(guard, entry, 'RS-132', null)
  return true
}

// Spec: IMPS-2224, IMPS-2223
/** @purity non-pure */
export function titleWithinLimit(guard: TextLimitGuard | null, titleControl: HTMLInputElement, title: string): string {
  const entry = limitedEntryOf(titleControl)
  if (guard === null || entry === null) return title
  const { countOf, headWithin } = guard.hands.measure
  const count = countOf(title)
  if (count <= entry.limit.characterLimit) return title
  const head = headWithin(title, entry.limit.characterLimit)
  tellLimit(guard, entry, 'RS-131', count - countOf(head))
  return head
}
