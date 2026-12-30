// File: DomScreenSurface: the editing of text fields: focus, Esc back, Enter and a press outside settle.
// @unit      UF-107  (docs/spec/05-07-design.md, table T-075)
// @component DomScreenSurface, layer Framework (table T-062)
// @purity    non-pure

import type { FieldCommit, FieldEditPhaseChange, PropertyControl, PropertyFieldKey } from '../../adapter/screen-renderer/screen-renderer'

type TextLimit = NonNullable<PropertyControl['textLimit']>
import { HOST_ENTER, STYLE, made } from './dom-screen-surface'


const HOST_ESCAPE_KEY = 'Escape'

const HOST_TAB_KEY = 'Tab'

const HOST_DELETE_KEY = 'Delete'

const HOST_BACKSPACE_KEY = 'Backspace'

const HOST_DELETE_KEYS: ReadonlySet<unknown> = new Set([HOST_DELETE_KEY, HOST_BACKSPACE_KEY])

const HOST_DATE_INPUT_TYPE = 'date'

const HOST_DATE_TIME_INPUT_TYPE = 'datetime-local'

const UNASSIGN_TEXT = '-'

export interface TextEntryControl {
  value: string
  blur?: () => void
  focus?: () => void
  select?: () => void
}

// Why: one set per surface (RVF-51), lent to the units that draw fields; each entry goes with its control.
export interface FieldMarks {
  // Why: not an attribute: a key spelled into one must be parsed back, and a separator breaks that.
  readonly controlKeys: WeakMap<object, { row: string; key: PropertyFieldKey }>
  readonly typedControls: WeakSet<object>
  readonly typedRows: WeakMap<object, string>
  readonly controlPicks: WeakMap<Element, NonNullable<FieldCommit['pick']>>
}

/** @purity pure */
export function fieldMarksOf(): FieldMarks {
  return { controlKeys: new WeakMap(), typedControls: new WeakSet(), typedRows: new WeakMap(), controlPicks: new WeakMap() }
}

export const HOST_CHANGE = 'change'
export const HOST_CLICK = 'click'
export const PRESSED_ATTRIBUTE = 'aria-pressed'
export const PRESSED_VALUE = 'true'
export const FIELD_ROW_ATTRIBUTE = 'data-field-row'
export const CHOSEN_ATTRIBUTE = 'data-color-chosen'

/** @purity non-pure */
export function markChosen(entry: HTMLElement, isChosen: boolean): void {
  if (!isChosen) return
  entry.setAttribute(PRESSED_ATTRIBUTE, PRESSED_VALUE)
  entry.setAttribute(CHOSEN_ATTRIBUTE, 'true')
}

/** @purity pure */
export function fieldIdentityOf(row: string, control: PropertyControl): string {
  return `${row}|${JSON.stringify(control.key)}`
}

// Why: a host input or check keeps the focus after its change; held, it stops the panel's redraw (CV-9, MH-2).
/** @purity non-pure */
export function letGoOnChange(entry: HTMLElement): void {
  if (typeof entry.addEventListener !== 'function') return
  entry.addEventListener(HOST_CHANGE, /** @purity non-pure */ () => {
    if (typeof entry.blur === 'function') entry.blur()
  })
}

// Spec: CV-9, IF-9
// Why: a press reaches the panel's change listener as a list choice did, then lets the focus go, else the panel stays held and stale.
/** @purity non-pure */
export function commitOnPress(entry: HTMLElement, beforeCommit: () => void): void {
  if (typeof entry.addEventListener !== 'function') return
  entry.addEventListener(HOST_CLICK, /** @purity non-pure */ () => {
    beforeCommit()
    if (typeof entry.dispatchEvent === 'function') {
      entry.dispatchEvent(new Event(HOST_CHANGE, { bubbles: true }))
    }
    if (typeof entry.blur === 'function') entry.blur()
  })
}

/** @purity pure */
function textEntryControlOf(marks: FieldMarks, target: unknown): TextEntryControl | null {
  if (target === null || typeof target !== 'object') return null
  if (!marks.typedControls.has(target)) return null
  const drawn = target as Partial<TextEntryControl>
  return typeof drawn.value === 'string' ? (target as TextEntryControl) : null
}

/** @purity pure */
function isChorded(key: Partial<KeyboardEvent>): boolean {
  return key.ctrlKey === true || key.altKey === true || key.metaKey === true
}

/** @purity pure */
export function isEnterTyped(event: Event): boolean {
  const key = event as Partial<KeyboardEvent>
  return key.key === HOST_ENTER && key.isComposing !== true
}

/** @purity pure */
function isPlainEnter(event: Event): boolean {
  const key = event as Partial<KeyboardEvent>
  return isEnterTyped(event) && !isChorded(key) && key.shiftKey !== true
}

/** @purity pure */
function isUnchordedDeleteKey(key: Partial<KeyboardEvent>): boolean {
  return HOST_DELETE_KEYS.has(key.key) && !isChorded(key)
}

// Spec: AS-3, AS-5
/** @purity pure */
function isSeatedNameChosenWhole(target: unknown, key: PropertyFieldKey): boolean {
  const typed = target as Partial<HTMLInputElement>
  if (key.holder !== 'assignment' || key.resourceUid === null) return false
  return typeof typed.value === 'string' && typed.value !== '' &&
    typed.selectionStart === 0 && typed.selectionEnd === typed.value.length
}

// Why: AS-3, SK-3; a delete key would otherwise reach FR-046 and delete the task.
/** @purity non-pure */
function assigneeLineDeleted(marks: FieldMarks, event: Event): FieldCommit | null {
  const key = event as Partial<KeyboardEvent>
  if (!isUnchordedDeleteKey(key)) return null
  const named = marks.controlKeys.get(event.target as Element)
  const isTyped = textEntryControlOf(marks, event.target) !== null
  const drawn = named !== undefined && (!isTyped || isSeatedNameChosenWhole(event.target, named.key)) ? named : undefined
  if (drawn === undefined || drawn.key.holder !== 'assignment' || key.shiftKey === true) return null
  if (typeof event.preventDefault === 'function') event.preventDefault()
  if (typeof event.stopPropagation === 'function') event.stopPropagation()
  if (isTyped) (event.target as Partial<HTMLElement>).blur?.()
  return { row: drawn.row, key: drawn.key, text: UNASSIGN_TEXT }
}

/** @purity pure */
function rowOf(marks: FieldMarks, control: TextEntryControl): string {
  return marks.controlKeys.get(control)?.row ?? marks.typedRows.get(control) ?? ''
}

/** @purity pure */
function fieldCommitOf(marks: FieldMarks, target: unknown): FieldCommit | null {
  if (target === null || typeof target !== 'object') return null
  const named = marks.controlKeys.get(target as Element)
  if (named === undefined) return null
  const input = target as HTMLInputElement
  const text = input.type === 'checkbox' ? String(input.checked) : input.value
  const pick = marks.controlPicks.get(target as Element)
  marks.controlPicks.delete(target as Element)
  return pick === undefined ? { row: named.row, key: named.key, text } : { row: named.row, key: named.key, text, pick }
}

const FIELD_ROW_SELECTOR = '[data-field-row]'

// Why: only a row FX-5 makes one command settles as one; a date and its time (PR-3) do not.
export const SETTLED_AS_ONE_ATTRIBUTE = 'data-settled-as-one'

// Spec: FX-5
/** @purity semi-pure-mutable */
function rowEntrancesOf(marks: FieldMarks, target: unknown): readonly TextEntryControl[] {
  const control = textEntryControlOf(marks, target)
  const named = control === null ? undefined : marks.controlKeys.get(target as Element)
  const line = (target as Partial<Element>).parentElement?.closest?.(FIELD_ROW_SELECTOR)
  if (named === undefined || line === null || line === undefined) return []
  if (line.getAttribute(SETTLED_AS_ONE_ATTRIBUTE) !== 'true') return []
  const drawn = [...line.querySelectorAll(FIELD_ROW_SELECTOR)].filter((one) => marks.controlKeys.get(one)?.row === named.row)
  const entrances = drawn.map((one) => textEntryControlOf(marks, one)).filter((one): one is TextEntryControl => one !== null)
  return entrances.length > 1 ? entrances : []
}

/** @purity semi-pure-mutable */
function isDateEntry(control: unknown): boolean {
  const type = (control as Partial<HTMLInputElement> | null)?.type
  return type === HOST_DATE_INPUT_TYPE || type === HOST_DATE_TIME_INPUT_TYPE
}

// Spec: IN-6, FR-031
// Why: a keyed date changes at every digit (year 2 is 0002), so it waits; a calendar pick or an emptying does not.
/** @purity non-pure */
function keyedDateOf(marks: FieldMarks) {
  let isKeyed = false
  return {
    /** @purity non-pure */
    mark: (event: Event): void => {
      const key = (event as Partial<KeyboardEvent>).key
      if (key !== HOST_ENTER && key !== HOST_ESCAPE_KEY && key !== HOST_TAB_KEY) isKeyed = true
    },
    holds: (target: unknown, held: unknown): boolean => isKeyed && target === held,
    /** @purity non-pure */
    clear: (): void => {
      isKeyed = false
    },
    /** @purity non-pure */
    settle: (held: TextEntryControl | null, valueAtFocus: string): FieldCommit | null => {
      const wasKeyed = isKeyed
      isKeyed = false
      const commit = wasKeyed && held !== null ? fieldCommitOf(marks, held) : null
      return commit !== null && commit.text !== valueAtFocus ? commit : null
    },
  }
}

// Spec: FX-5, IN-6, UN-13
// Why: a row of several entrances settles once, on Enter or when the focus leaves the row: a
// commit on each entrance's change made one settle two commands and two undo steps (DFC-2223).
/** @purity non-pure */
function jointRowOf(marks: FieldMarks) {
  let entrances: readonly TextEntryControl[] = []
  let textsAtStart: readonly string[] = []
  const holds = (target: unknown): boolean => entrances.includes(target as TextEntryControl)
  return {
    holds,
    /** @purity non-pure */
    enter: (target: unknown): void => {
      if (holds(target)) return
      entrances = rowEntrancesOf(marks, target)
      textsAtStart = entrances.map((one) => one.value)
    },
    restore: (): void => entrances.forEach((one, at) => (one.value = textsAtStart[at] ?? '')),
    /** @purity non-pure */
    settle: (): FieldCommit | null => {
      const settled = entrances
      const isMoved = settled.some((one, at) => one.value !== textsAtStart[at])
      entrances = []
      textsAtStart = []
      const commits = settled.map((one) => fieldCommitOf(marks, one)).filter((one): one is FieldCommit => one !== null)
      const [first] = commits
      if (!isMoved || first === undefined) return null
      return { ...first, entrances: commits.map(({ key, text }) => ({ key, text })) }
    },
  }
}

/** @purity semi-pure-mutable */
function activeElementOf(host: Document): unknown {
  return (host as { readonly activeElement?: unknown }).activeElement
}

const PANEL_KEY_SEPARATOR = '#'

// Why: states inside the surface, not machines of the manuscript (state-machines.json): IF-9 lets the surface
// hand the session only row ids, so the held control and its value at focus stay here, one state per holder.
type SurfacePanelFieldHoldState =
  | { readonly kind: 'idle' }
  | { readonly kind: 'holdingControl' }
  | { readonly kind: 'holdingText'; readonly control: TextEntryControl; readonly valueAtFocus: string }

type SurfaceHeldText = Extract<SurfacePanelFieldHoldState, { readonly control: TextEntryControl }>

type SurfaceDocumentTitleFieldState =
  | { readonly kind: 'closed' }
  | { readonly kind: 'open'; readonly entry: TextEntryControl; readonly valueAtFocus: string }

type SurfaceWatermarkUnlockHoldState = { readonly kind: 'notHeld' } | { readonly kind: 'held'; readonly valueAtFocus: string }

const surfacePanelFieldHoldStateMachine: { readonly initial: SurfacePanelFieldHoldState } = { initial: { kind: 'idle' } }
const surfaceDocumentTitleFieldStateMachine: { readonly initial: SurfaceDocumentTitleFieldState } = { initial: { kind: 'closed' } }
const surfaceWatermarkUnlockHoldStateMachine: { readonly initial: SurfaceWatermarkUnlockHoldState } = { initial: { kind: 'notHeld' } }
const HOLDING_CONTROL: SurfacePanelFieldHoldState = { kind: 'holdingControl' }

/** @purity pure */
function heldTextOf(hold: SurfacePanelFieldHoldState): SurfaceHeldText | null {
  return hold.kind === 'holdingText' ? hold : null
}

/** @purity pure */
function heldTextAs(held: SurfaceHeldText, valueAtFocus = held.valueAtFocus): SurfaceHeldText {
  return { kind: 'holdingText', control: held.control, valueAtFocus }
}

// Spec: IN-6
/** @purity pure */
function panelFieldHoldOnFocus(control: TextEntryControl | null): SurfacePanelFieldHoldState {
  return control === null ? HOLDING_CONTROL : { kind: 'holdingText', control, valueAtFocus: control.value }
}

/** @purity pure */
function documentTitleEntryOf(field: SurfaceDocumentTitleFieldState): TextEntryControl | null {
  return field.kind === 'closed' ? null : field.entry
}

// Spec: IN-6, SK-19, FR-088, WC-4, WC-8
// Why: a surface's fields settle as the panel's do (T-344): every listener set on the panel is set on it too.
/** @purity non-pure */
function fieldListenersOf(propertiesPanel: HTMLElement, holdersOfFields: WeakSet<object>) {
  const listened: (readonly [string, (event: Event) => void])[] = []
  return {
    /** @purity non-pure */
    listen: (type: string, listener: (event: Event) => void): void => {
      propertiesPanel.addEventListener(type, listener)
      listened.push([type, listener])
    },
    /** @purity non-pure */
    watchAlso: (fields: HTMLElement): void => {
      listened.forEach(([type, listener]) => fields.addEventListener(type, listener))
      holdersOfFields.add(fields)
    },
  }
}

type JointRow = ReturnType<typeof jointRowOf>

type KeyedDate = ReturnType<typeof keyedDateOf>

const DOCUMENT_TITLE_TASK_GROUP = 'U-27'
const WATERMARK_UNLOCK_ROW = 'U-60'
const RELAY_CONNECTION_ROW = 'U-69'
const DOCUMENT_TITLE_KEY: PropertyFieldKey = { holder: 'project', column: 'title' }

interface FieldEditingHands {
  readonly host: Document
  readonly propertiesPanel: HTMLElement
  readonly marks: FieldMarks
  // Why: the surfaces whose fields settle as the panel's do; the IN-4 field rung leaves a field for its holder.
  readonly holdersOfFields: WeakSet<object>
  readonly listen: (type: string, listener: (event: Event) => void) => void
  readonly noteFieldEdit: (kind: FieldEditPhaseChange['kind'], row: string) => void
  readonly keepFieldCommit: (commit: FieldCommit | null) => void
  readonly keepPastedTitleCommit: (commit: FieldCommit) => void
  readonly isPressTakenByStandingNotification: (key: unknown) => boolean
}

type FieldHolds = Pick<FieldEditingHands, 'marks' | 'holdersOfFields'>

// Spec: IMPS-2221
// Why: the count and the cut of Document, handed in by the shell: DomScreenSurface declares no edge to Document.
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

// Spec: IMPS-2222
// Why: an attribute, not a mark: the limit is drawn with the field, and a field drawn with none is never guarded.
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

interface TextLimitGuard {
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

// Why: typed as the host types, so undo keeps it; a host that cannot type puts the text where the choice was.
/** @purity non-pure */
function insertAtChoice(host: Document, control: LimitedEntry['control'], text: string): void {
  if (typeof host.execCommand === 'function' && host.execCommand('insertText', false, text)) return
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

// Spec: IMPS-2222
// Why: composing characters are never counted; the committed text is cut as a paste is (IMPS-2223).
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
function listenTextLimits(guard: TextLimitGuard, listen: (type: string, listener: (event: Event) => void) => void): void {
  listen('focusin', (event: Event) => void guard.toldOnce.delete(event.target as object))
  listen('beforeinput', (event: Event) => {
    const entry = limitedEntryOf(event.target)
    const text = entry === null ? null : insertedTextOf(event)
    if (entry !== null && text !== null) guardInsertion(guard, entry, text, event)
  })
  const guardTransfer = (event: Event, text: string | undefined): void => {
    const entry = limitedEntryOf(event.target)
    if (entry !== null && event.defaultPrevented !== true && text !== undefined && text !== '') guardInsertion(guard, entry, text, event)
  }
  listen('paste', (event: Event) => guardTransfer(event, (event as Partial<ClipboardEvent>).clipboardData?.getData(PLAIN_TEXT_TYPE)))
  listen('drop', (event: Event) => guardTransfer(event, (event as Partial<DragEvent>).dataTransfer?.getData(PLAIN_TEXT_TYPE)))
  listen('compositionstart', (event: Event) => {
    const entry = limitedEntryOf(event.target)
    if (entry !== null) guard.aroundComposition.set(entry.control, aroundChoice(entry.control))
  })
  listen('compositionend', (event: Event) => {
    const entry = limitedEntryOf(event.target)
    if (entry !== null) settleComposition(guard, entry, (event as Partial<CompositionEvent>).data ?? '')
  })
}

// Spec: NT-8
/** @purity non-pure */
function fieldEditingHandsOf(host: Document, propertiesPanel: HTMLElement, listen: FieldEditingHands['listen'], fieldHolds: FieldHolds) {
  let fieldCommit: FieldCommit | null = null
  // Why: its own slot, so the URL settled later on the same row does not overwrite the title the paste filled.
  let pastedTitleCommit: FieldCommit | null = null
  let commitsHandedOut = 0
  const fieldEditPhaseChanges: FieldEditPhaseChange[] = []
  // Why: what the last drawing showed (view.notifications), not a state: the shell's session decides the notifications.
  let isNotificationDrawn = false
  const hands: FieldEditingHands = {
    host,
    propertiesPanel,
    ...fieldHolds,
    listen,
    /** @purity non-pure */
    noteFieldEdit: (kind: FieldEditPhaseChange['kind'], row: string): void => {
      fieldEditPhaseChanges.push({ kind, row })
    },
    /** @purity non-pure */
    keepFieldCommit: (commit: FieldCommit | null): void => {
      if (commit !== null) fieldCommit = commit
    },
    /** @purity non-pure */
    keepPastedTitleCommit: (commit: FieldCommit): void => {
      pastedTitleCommit = commit
    },
    /** @purity semi-pure-mutable */
    // Why: Enter only; the IN-4 ladder decides Esc from the session's notifications (IF-9, NT-8, CR-874).
    isPressTakenByStandingNotification: (key: unknown): boolean => isNotificationDrawn && key === HOST_ENTER,
  }
  return {
    hands,
    /** @purity semi-pure-mutable */
    readFieldCommit: (): FieldCommit | null => {
      if (pastedTitleCommit !== null) {
        const pasted = pastedTitleCommit
        pastedTitleCommit = null
        commitsHandedOut += 1
        return pasted
      }
      const held = fieldCommit
      fieldCommit = null
      if (held !== null) commitsHandedOut += 1
      return held
    },
    /** @purity semi-pure-mutable */
    readFieldEditPhaseChanges: (): readonly FieldEditPhaseChange[] => fieldEditPhaseChanges.splice(0),
    panelKeyAfterCommits: (described: string): string => `${described}${PANEL_KEY_SEPARATOR}${commitsHandedOut}`,
    /** @purity non-pure */
    holdNotificationShowing: (isShowing: boolean): void => {
      isNotificationDrawn = isShowing
    },
  }
}

interface PanelFieldHold {
  readonly hands: FieldEditingHands
  readonly jointRow: JointRow
  readonly keyedDate: KeyedDate
  readonly typedControlsByTaskGroup: Map<string, TextEntryControl>
  currentSurfacePanelFieldHoldState: SurfacePanelFieldHoldState
  // Why: set after the holder's focusin, which forgets it; a later change carrying the value at focus is no edit.
  takenBack: { readonly control: TextEntryControl; readonly value: string } | null
  // Why: the title a paste into the URL field filled; it is written when that edit ends, and Esc takes it back (IN-4).
  pastedTitle: PastedTitle | null
  textLimitGuard: TextLimitGuard | null
}

interface PastedTitle {
  readonly addressControl: TextEntryControl
  readonly titleControl: HTMLInputElement
  readonly commit: FieldCommit
}

/** @purity non-pure */
function panelFieldHoldOf(hands: FieldEditingHands): PanelFieldHold {
  return {
    hands,
    jointRow: jointRowOf(hands.marks),
    keyedDate: keyedDateOf(hands.marks),
    typedControlsByTaskGroup: new Map<string, TextEntryControl>(),
    currentSurfacePanelFieldHoldState: surfacePanelFieldHoldStateMachine.initial,
    takenBack: null,
    pastedTitle: null,
    textLimitGuard: null,
  }
}

/** @purity non-pure */
function movePanelFieldHold(panel: PanelFieldHold, next: SurfacePanelFieldHoldState): void {
  const was = heldTextOf(panel.currentSurfacePanelFieldHoldState)?.control ?? null
  const now = heldTextOf(next)?.control ?? null
  panel.currentSurfacePanelFieldHoldState = next
  if (was === now) return
  if (was !== null) settlePastedTitle(panel, was)
  if (was !== null) panel.hands.noteFieldEdit('ended', rowOf(panel.hands.marks, was))
  if (now !== null) panel.hands.noteFieldEdit('began', rowOf(panel.hands.marks, now))
}

/** @purity non-pure */
function settlePastedTitle(panel: PanelFieldHold, addressControl: TextEntryControl): void {
  const pasted = panel.pastedTitle
  if (pasted === null || pasted.addressControl !== addressControl) return
  panel.pastedTitle = null
  panel.hands.keepPastedTitleCommit(pasted.commit)
}

// Trap: blur while the hold still names the control: keepFieldChange drops the repeated change
// only while it does, or one value is written twice.
/** @purity non-pure */
function letGoOfHeldText(panel: PanelFieldHold, held: TextEntryControl): void {
  if (typeof held.blur === 'function') held.blur()
  movePanelFieldHold(panel, surfacePanelFieldHoldStateMachine.initial)
}

// Spec: IN-4
// Why: the holder takes the focus without a ring; it is no control (CR-874).
/** @purity non-pure */
function focusHolder(holder: HTMLElement): void {
  if (typeof holder.focus !== 'function') return
  holder.tabIndex = -1
  holder.style.outline = 'none'
  holder.focus({ preventScroll: true })
}

/** @purity semi-pure-mutable */
function holderOf(panel: PanelFieldHold, control: TextEntryControl): HTMLElement {
  let node = (control as Partial<HTMLElement>).parentElement ?? null
  for (; node !== null && node !== undefined; node = node.parentElement) {
    if (node === panel.hands.propertiesPanel || panel.hands.holdersOfFields.has(node)) return node
  }
  return panel.hands.propertiesPanel
}

// Spec: FR-031, UN-3
/** @purity non-pure */
function keepFieldChange(panel: PanelFieldHold, event: Event): void {
  const commit = fieldCommitOf(panel.hands.marks, event.target)
  if (commit === null || panel.jointRow.holds(event.target)) return
  const target: unknown = event.target
  const back = panel.takenBack
  if (back !== null && target === (back.control as unknown) && commit.text === back.value) return
  const held = heldTextOf(panel.currentSurfacePanelFieldHoldState)
  if (held !== null && target === (held.control as unknown) && (commit.text === held.valueAtFocus || panel.keyedDate.holds(target, held.control))) return
  panel.hands.keepFieldCommit(commit)
}

/** @purity non-pure */
function settleHeldCommit(panel: PanelFieldHold, held: SurfaceHeldText, commit: FieldCommit | null): boolean {
  // Trap: ask the joint row before it settles: settling empties it.
  const isJointRow = panel.jointRow.holds(held.control)
  if (isJointRow) panel.hands.keepFieldCommit(panel.jointRow.settle())
  else if (commit !== null && commit.text !== held.valueAtFocus) panel.hands.keepFieldCommit(commit)
  // Why: with the URL, so both are spent before a press on the title field starts a gesture that refuses writes.
  settlePastedTitle(panel, held.control)
  return isJointRow
}

// Trap: not a new edit: the date entry raises focusin again when a script sets its value.
/** @purity non-pure */
function holdPanelFieldOnFocus(panel: PanelFieldHold, event: Event): void {
  panel.takenBack = null
  panel.jointRow.enter(event.target)
  // Why: the holder itself takes the focus after the IN-4 field rung; it holds no control.
  if (event.target === panel.hands.propertiesPanel || panel.hands.holdersOfFields.has(event.target as object)) {
    movePanelFieldHold(panel, surfacePanelFieldHoldStateMachine.initial)
    return
  }
  const control = textEntryControlOf(panel.hands.marks, event.target)
  const isSameEdit = control !== null && control === heldTextOf(panel.currentSurfacePanelFieldHoldState)?.control
  if (isSameEdit) return
  movePanelFieldHold(panel, panelFieldHoldOnFocus(control))
}

/** @purity non-pure */
function settlePanelFieldOnFocusOut(panel: PanelFieldHold, event: Event): void {
  if (!panel.jointRow.holds((event as FocusEvent).relatedTarget)) panel.hands.keepFieldCommit(panel.jointRow.settle())
  const held = heldTextOf(panel.currentSurfacePanelFieldHoldState)
  panel.hands.keepFieldCommit(panel.keyedDate.settle(held?.control ?? null, held?.valueAtFocus ?? ''))
  movePanelFieldHold(panel, surfacePanelFieldHoldStateMachine.initial)
}

// Spec: IN-4, IF-9
// Why: asked by the shell only when the IN-4 field rung answers the Esc (CR-874).
/** @purity non-pure */
function takeBackPanelField(panel: PanelFieldHold): boolean {
  const held = heldTextOf(panel.currentSurfacePanelFieldHoldState)
  if (held === null || !isFocusOn(panel.hands.host, held.control)) return false
  held.control.value = held.valueAtFocus
  takeBackPastedTitle(panel, held.control)
  panel.jointRow.restore()
  panel.keyedDate.clear()
  focusHolder(holderOf(panel, held.control))
  movePanelFieldHold(panel, surfacePanelFieldHoldStateMachine.initial)
  panel.takenBack = { control: held.control, value: held.valueAtFocus }
  return true
}

/** @purity non-pure */
function takeBackPastedTitle(panel: PanelFieldHold, addressControl: TextEntryControl): void {
  const pasted = panel.pastedTitle
  if (pasted === null || pasted.addressControl !== addressControl) return
  panel.pastedTitle = null
  // Why: the paste fills only an empty title (CHN-9), so taking it back empties the title again (DFC-4031).
  pasted.titleControl.value = ''
}

// Why: the host's date entry clears one segment per press, which leaves an invalid date that
// commits nothing; one press empties the whole field, which commits as an emptied field does.
/** @purity non-pure */
function answerPanelDeleteOrDateKey(panel: PanelFieldHold, event: Event): void {
  panel.hands.keepFieldCommit(assigneeLineDeleted(panel.hands.marks, event))
  const held = heldTextOf(panel.currentSurfacePanelFieldHoldState)
  if (held === null || !isDateEntry(held.control)) return
  const key = event as Partial<KeyboardEvent>
  if (!isUnchordedDeleteKey(key)) return panel.keyedDate.mark(event)
  panel.keyedDate.clear()
  if (typeof event.preventDefault === 'function') event.preventDefault()
  held.control.value = ''
  keepFieldChange(panel, event)
}

/** @purity non-pure */
function settlePanelFieldOnEnter(panel: PanelFieldHold, event: Event): void {
  const held = heldTextOf(panel.currentSurfacePanelFieldHoldState)
  if (held === null || !isPlainEnter(event)) return
  if (panel.hands.isPressTakenByStandingNotification(HOST_ENTER)) return
  const commit = fieldCommitOf(panel.hands.marks, event.target)
  if (commit === null) return
  settleHeldCommit(panel, held, commit)
  movePanelFieldHold(panel, heldTextAs(held, commit.text))
  letGoOfHeldText(panel, held.control)
}

/** @purity non-pure */
function settlePanelFieldOnPressOutside(panel: PanelFieldHold, event: Event): void {
  const held = heldTextOf(panel.currentSurfacePanelFieldHoldState)
  if (held === null) return
  const pressedOn: unknown = (event as { target?: unknown }).target
  if (pressedOn === (held.control as unknown) || panel.jointRow.holds(pressedOn)) return

  const commit = fieldCommitOf(panel.hands.marks, held.control)
  const isJointRow = settleHeldCommit(panel, held, commit)
  const valueAtFocus = !isJointRow && commit !== null ? commit.text : held.valueAtFocus
  movePanelFieldHold(panel, heldTextAs(held, valueAtFocus))

  if (textEntryControlOf(panel.hands.marks, pressedOn) !== null) return

  letGoOfHeldText(panel, held.control)
}

const HYPERLINK_ADDRESS_COLUMN = 'hyperlinkAddress'
const HYPERLINK_TITLE_COLUMN = 'hyperlink'
const HTML_CLIPBOARD_TYPE = 'text/html'

interface PastedHyperlink {
  readonly address: string
  readonly title: string
}

// Spec: PR-51, PR-53, PR-55, CHN-9, JDG-3316
// Why: only this one paste's own data is read; GRS never reaches for the clipboard itself (navigator.clipboard.read).
/** @purity semi-pure-mutable */
function pastedHyperlinkOf(event: Event): PastedHyperlink | null {
  const html = (event as Partial<ClipboardEvent>).clipboardData?.getData(HTML_CLIPBOARD_TYPE) ?? ''
  if (html === '' || typeof DOMParser !== 'function') return null
  const anchor = new DOMParser().parseFromString(html, 'text/html').querySelector('a[href]')
  const address = anchor?.getAttribute('href')?.trim() ?? ''
  if (anchor === null || anchor === undefined || address === '') return null
  return { address, title: (anchor.textContent ?? '').replace(/\s+/g, ' ').trim() }
}

/** @purity pure */
function keyWithoutColumnOf(key: PropertyFieldKey): string {
  return JSON.stringify({ ...key, column: '' })
}

// Spec: PR-52, PR-54, PR-56
/** @purity semi-pure-mutable */
function titleControlOf(panel: PanelFieldHold, address: PropertyFieldKey): { readonly control: HTMLInputElement; readonly row: string; readonly key: PropertyFieldKey } | null {
  const holder = keyWithoutColumnOf(address)
  for (const drawn of panel.hands.propertiesPanel.querySelectorAll(FIELD_ROW_SELECTOR)) {
    const named = panel.hands.marks.controlKeys.get(drawn)
    if (named === undefined || named.key.column !== HYPERLINK_TITLE_COLUMN || keyWithoutColumnOf(named.key) !== holder) continue
    return { control: drawn as HTMLInputElement, row: named.row, key: named.key }
  }
  return null
}

// Why: typed as the host types, so the field settles on Enter or on leaving it like any typed text, and undo keeps it.
/** @purity non-pure */
function typeIntoControl(host: Document, control: TextEntryControl, text: string): void {
  const isTyped = typeof host.execCommand === 'function' && host.execCommand('insertText', false, text)
  if (isTyped) return
  control.value = text
  ;(control as Partial<HTMLElement>).dispatchEvent?.(new Event('input', { bubbles: true }))
}

// Spec: PR-51, PR-53, PR-55, CHN-9, JDG-3316, SCN-107
// Why: a copied link carries its page name as its words; it replaces the whole address but keeps a written title.
/** @purity non-pure */
function fillHyperlinkOnPaste(panel: PanelFieldHold, event: Event): void {
  const control = textEntryControlOf(panel.hands.marks, event.target)
  const named = control === null ? undefined : panel.hands.marks.controlKeys.get(event.target as Element)
  if (control === null || named === undefined || named.key.column !== HYPERLINK_ADDRESS_COLUMN) return
  const pasted = pastedHyperlinkOf(event)
  if (pasted === null) return
  if (typeof event.preventDefault === 'function') event.preventDefault()
  if (isOverLimit(panel.textLimitGuard, event.target, pasted.address)) return
  if (typeof control.select === 'function') control.select()
  typeIntoControl(panel.hands.host, control, pasted.address)
  if (pasted.title === '') return
  const title = titleControlOf(panel, named.key)
  if (title === null || title.control.value.trim() !== '') return
  const text = titleWithinLimit(panel.textLimitGuard, title.control, pasted.title)
  title.control.value = text
  panel.pastedTitle = { addressControl: control, titleControl: title.control, commit: { row: title.row, key: title.key, text } }
}

// Spec: IMPS-2224
// Why: a cut URL points to another page, so an over-long one is left out whole and the field keeps its value.
/** @purity non-pure */
function isOverLimit(guard: TextLimitGuard | null, target: unknown, address: string): boolean {
  const entry = limitedEntryOf(target)
  if (guard === null || entry === null || guard.hands.measure.countOf(address) <= entry.limit.characterLimit) return false
  tellLimit(guard, entry, 'RS-132', null)
  return true
}

// Spec: IMPS-2224, IMPS-2223
/** @purity non-pure */
function titleWithinLimit(guard: TextLimitGuard | null, titleControl: HTMLInputElement, title: string): string {
  const entry = limitedEntryOf(titleControl)
  if (guard === null || entry === null) return title
  const { countOf, headWithin } = guard.hands.measure
  const count = countOf(title)
  if (count <= entry.limit.characterLimit) return title
  const head = headWithin(title, entry.limit.characterLimit)
  tellLimit(guard, entry, 'RS-131', count - countOf(head))
  return head
}

// Trap: keep this order: on one press the panel reads a date key, then Enter.
/** @purity non-pure */
function listenPanelFieldEdits(panel: PanelFieldHold): void {
  const { listen } = panel.hands
  listen('change', (event: Event) => keepFieldChange(panel, event))
  listen('focusin', (event: Event) => holdPanelFieldOnFocus(panel, event))
  listen('focusout', (event: Event) => settlePanelFieldOnFocusOut(panel, event))
  listen('keydown', (event: Event) => answerPanelDeleteOrDateKey(panel, event))
  listen('keydown', (event: Event) => settlePanelFieldOnEnter(panel, event))
  listen('paste', (event: Event) => fillHyperlinkOnPaste(panel, event))
}

/** @purity semi-pure-mutable */
function isHeldTextUntouched(panel: PanelFieldHold): boolean {
  const held = heldTextOf(panel.currentSurfacePanelFieldHoldState)
  return held === null || held.control.value === held.valueAtFocus
}

// Spec: IMPS-1961
/** @purity non-pure */
function focusAndChoose(host: Document, control: TextEntryControl): boolean {
  if (typeof control.focus === 'function') control.focus()
  // Trap: select after focus, or the host's own focus handling moves the caret afterwards.
  if (typeof control.select === 'function') control.select()
  return isFocusOn(host, control)
}

// Why: a host with no activeElement cannot say where the focus is, so it is read as in.
/** @purity semi-pure-mutable */
function isFocusOn(host: Document, control: TextEntryControl): boolean {
  const active = activeElementOf(host)
  return active === undefined || active === control
}

// Spec: MK-13, IMPS-1960
/** @purity non-pure */
function focusPropertyField(panel: PanelFieldHold, documentTitle: DocumentTitleField, row: string): boolean {
  const { host, propertiesPanel } = panel.hands
  if (row === DOCUMENT_TITLE_TASK_GROUP) {
    openDocumentTitleField(documentTitle)
    const entry = documentTitleEntryOf(documentTitle.currentSurfaceDocumentTitleFieldState)
    return entry === null || isFocusOn(host, entry) || focusAndChoose(host, entry)
  }
  // Why: a held control that takes no text stops the panel redraw, so the fields drawn may be
  // the last choice's; let it go, and the next frame draws the field this choice asks for.
  if (panel.currentSurfacePanelFieldHoldState.kind === 'holdingControl') {
    const active: unknown = activeElementOf(host)
    if (propertiesPanel.contains(active as Node)) (active as HTMLElement).blur()
    movePanelFieldHold(panel, surfacePanelFieldHoldStateMachine.initial)
    return false
  }
  const control = panel.typedControlsByTaskGroup.get(row)
  return control === undefined || focusAndChoose(host, control)
}

interface DocumentTitleField {
  readonly hands: FieldEditingHands
  currentSurfaceDocumentTitleFieldState: SurfaceDocumentTitleFieldState
  documentTitleBox: HTMLElement | null
  documentTitleShown: string
  documentTitleLimit: TextLimit | undefined
  textLimitGuard: TextLimitGuard | null
}

/** @purity pure */
function documentTitleFieldOf(hands: FieldEditingHands): DocumentTitleField {
  return { hands, currentSurfaceDocumentTitleFieldState: surfaceDocumentTitleFieldStateMachine.initial, documentTitleBox: null, documentTitleShown: '', documentTitleLimit: undefined, textLimitGuard: null }
}

/** @purity non-pure */
function holdDocumentTitle(documentTitle: DocumentTitleField, box: HTMLElement, shown: string, limit?: TextLimit): void {
  documentTitle.documentTitleBox = box
  documentTitle.documentTitleShown = shown
  documentTitle.documentTitleLimit = limit
}

// Spec: FR-035, IMPS-1220
/** @purity non-pure */
function openDocumentTitleField(documentTitle: DocumentTitleField): void {
  const box = documentTitle.documentTitleBox
  if (box === null || documentTitle.currentSurfaceDocumentTitleFieldState.kind !== 'closed') return
  const drawn = made(documentTitle.hands.host, 'input', STYLE.documentTitleEntry)
  drawn.setAttribute('type', 'text')
  drawn.setAttribute('data-field-row', DOCUMENT_TITLE_TASK_GROUP)
  markTextLimit(drawn, documentTitle.documentTitleLimit)
  const guard = documentTitle.textLimitGuard
  if (guard !== null) listenTextLimits(guard, (type, listener) => drawn.addEventListener(type, listener))
  const entry = drawn as HTMLElement & TextEntryControl
  entry.value = documentTitle.documentTitleShown
  documentTitle.hands.marks.controlKeys.set(drawn, { row: DOCUMENT_TITLE_TASK_GROUP, key: DOCUMENT_TITLE_KEY })
  documentTitle.hands.marks.typedControls.add(drawn)
  // Trap: the field goes inside the box, not in its place, or a point on the name answers no part.
  box.replaceChildren(drawn)
  documentTitle.currentSurfaceDocumentTitleFieldState = { kind: 'open', entry, valueAtFocus: documentTitle.documentTitleShown }
  documentTitle.hands.noteFieldEdit('began', DOCUMENT_TITLE_TASK_GROUP)
  // Trap: watch before focusing: the host may raise focusin or focusout on the focus below.
  watchDocumentTitleField(documentTitle, drawn, entry)
  if (typeof entry.focus === 'function') entry.focus()
  if (typeof entry.select === 'function') entry.select()
}

/** @purity non-pure */
function closeDocumentTitleField(documentTitle: DocumentTitleField): void {
  if (documentTitle.currentSurfaceDocumentTitleFieldState.kind === 'closed') return
  documentTitle.currentSurfaceDocumentTitleFieldState = surfaceDocumentTitleFieldStateMachine.initial
  documentTitle.hands.noteFieldEdit('ended', DOCUMENT_TITLE_TASK_GROUP)
  // Trap: close the field before rewriting the box: a focusout on the removed field must find nothing.
  if (documentTitle.documentTitleBox !== null) documentTitle.documentTitleBox.textContent = documentTitle.documentTitleShown
}

// Spec: FR-035, IN-6
/** @purity non-pure */
function settleDocumentTitle(documentTitle: DocumentTitleField): void {
  const field = documentTitle.currentSurfaceDocumentTitleFieldState
  if (field.kind === 'closed') return
  if (field.entry.value === '') {
    field.entry.value = field.valueAtFocus
    return
  }
  if (field.entry.value === field.valueAtFocus) return
  const commit = fieldCommitOf(documentTitle.hands.marks, field.entry)
  if (commit === null) return
  documentTitle.hands.keepFieldCommit(commit)
  documentTitle.currentSurfaceDocumentTitleFieldState = { ...field, valueAtFocus: commit.text }
}

/** @purity non-pure */
function settleDocumentTitleOnPressOutside(documentTitle: DocumentTitleField, event: Event): void {
  const held = documentTitleEntryOf(documentTitle.currentSurfaceDocumentTitleFieldState)
  if (held === null) return
  if ((event as { target?: unknown }).target === (held as unknown)) return
  settleDocumentTitle(documentTitle)
  if (typeof held.blur === 'function') held.blur()
  closeDocumentTitleField(documentTitle)
}

// Spec: IN-4, IF-9
// Why: the title field has no holder, so the focus goes back to the page (CR-874).
/** @purity non-pure */
function takeBackDocumentTitle(documentTitle: DocumentTitleField): boolean {
  const title = documentTitle.currentSurfaceDocumentTitleFieldState
  if (title.kind === 'closed' || !isFocusOn(documentTitle.hands.host, title.entry)) return false
  title.entry.value = title.valueAtFocus
  if (typeof title.entry.blur === 'function') title.entry.blur()
  closeDocumentTitleField(documentTitle)
  return true
}

// Spec: SK-19, IN-4
/** @purity non-pure */
function watchDocumentTitleField(documentTitle: DocumentTitleField, field: HTMLElement, entry: TextEntryControl): void {
  const isStanding = (): boolean => documentTitleEntryOf(documentTitle.currentSurfaceDocumentTitleFieldState) === entry

  field.addEventListener('change', /** @purity non-pure */ () => {
    if (!isStanding()) return
    settleDocumentTitle(documentTitle)
  })
  field.addEventListener('focusout', /** @purity non-pure */ () => {
    if (!isStanding()) return
    closeDocumentTitleField(documentTitle)
  })
  field.addEventListener('keydown', /** @purity non-pure */ (event: Event) => {
    if (!isStanding() || !isPlainEnter(event)) return
    if (documentTitle.hands.isPressTakenByStandingNotification(HOST_ENTER)) return
    settleDocumentTitle(documentTitle)
    closeDocumentTitleField(documentTitle)
  })
}

// Why: held by focus, not by contents: a keydown is answered before the character lands,
// so the first keystroke would reach table T-036.
interface WatermarkUnlockHold {
  readonly hands: FieldEditingHands
  watermarkUnlockEntry: TextEntryControl | null
  entryRow: 'U-60' | 'U-69'
  watermarkUnlockSurface: HTMLElement | null
  currentSurfaceWatermarkUnlockHoldState: SurfaceWatermarkUnlockHoldState
}

interface DrawnWatermarkUnlockModal {
  readonly element: HTMLElement
  readonly watermarkUnlockEntry: TextEntryControl | null
  readonly relayAddressEntry: TextEntryControl | null
}

/** @purity pure */
function watermarkUnlockHoldOf(hands: FieldEditingHands): WatermarkUnlockHold {
  return { hands, watermarkUnlockEntry: null, entryRow: WATERMARK_UNLOCK_ROW, watermarkUnlockSurface: null, currentSurfaceWatermarkUnlockHoldState: surfaceWatermarkUnlockHoldStateMachine.initial }
}

/** @purity non-pure */
function holdWatermarkUnlock(unlock: WatermarkUnlockHold, drawnModal: DrawnWatermarkUnlockModal | null): void {
  const relayAddressEntry = drawnModal === null ? null : drawnModal.relayAddressEntry
  unlock.watermarkUnlockEntry = drawnModal === null ? null : (drawnModal.watermarkUnlockEntry ?? relayAddressEntry)
  unlock.entryRow = relayAddressEntry === null ? WATERMARK_UNLOCK_ROW : RELAY_CONNECTION_ROW
  unlock.watermarkUnlockSurface = drawnModal === null ? null : drawnModal.element
  if (drawnModal !== null && unlock.watermarkUnlockEntry !== null) {
    watchWatermarkUnlock(unlock, drawnModal.element)
  }
}

/** @purity semi-pure-mutable */
function readWatermarkUnlockAnswer(unlock: WatermarkUnlockHold): string {
  return unlock.watermarkUnlockEntry === null || unlock.entryRow !== WATERMARK_UNLOCK_ROW ? '' : unlock.watermarkUnlockEntry.value
}

// Spec: AG-14
/** @purity semi-pure-mutable */
function readPastedRelayAddress(unlock: WatermarkUnlockHold): string {
  return unlock.watermarkUnlockEntry === null || unlock.entryRow !== RELAY_CONNECTION_ROW ? '' : unlock.watermarkUnlockEntry.value
}

/** @purity non-pure */
function moveWatermarkUnlockHold(unlock: WatermarkUnlockHold, next: SurfaceWatermarkUnlockHoldState): void {
  const wasHeld = unlock.currentSurfaceWatermarkUnlockHoldState.kind !== 'notHeld'
  const isHeld = next.kind !== 'notHeld'
  unlock.currentSurfaceWatermarkUnlockHoldState = next
  if (isHeld !== wasHeld) unlock.hands.noteFieldEdit(isHeld ? 'began' : 'ended', unlock.entryRow)
}

// Spec: IN-6, FR-020
/** @purity non-pure */
function releaseWatermarkUnlockOnPressOutside(unlock: WatermarkUnlockHold, event: Event): void {
  const field = unlock.watermarkUnlockEntry
  if (field === null || unlock.currentSurfaceWatermarkUnlockHoldState.kind === 'notHeld') return
  if ((event as { target?: unknown }).target === (field as unknown)) return
  if (typeof field.blur === 'function') field.blur()
  moveWatermarkUnlockHold(unlock, surfaceWatermarkUnlockHoldStateMachine.initial)
}

// Spec: IN-4, IF-9, FR-020
// Why: back to the characters at focus, not emptied: the IN-4 rule holds for this field too (CR-874).
/** @purity non-pure */
function takeBackWatermarkUnlock(unlock: WatermarkUnlockHold): boolean {
  const held = unlock.watermarkUnlockEntry
  const hold = unlock.currentSurfaceWatermarkUnlockHoldState
  if (held === null || hold.kind === 'notHeld' || !isFocusOn(unlock.hands.host, held)) return false
  held.value = hold.valueAtFocus
  if (unlock.watermarkUnlockSurface !== null) focusHolder(unlock.watermarkUnlockSurface)
  else if (typeof held.blur === 'function') held.blur()
  moveWatermarkUnlockHold(unlock, surfaceWatermarkUnlockHoldStateMachine.initial)
  return true
}

/** @purity non-pure */
function watchWatermarkUnlock(unlock: WatermarkUnlockHold, surface: HTMLElement): void {
  // Why: focused here, not by the browser: the input seam prevents this pointerdown, and a
  // prevented pointerdown gives no focus.
  surface.addEventListener('pointerdown', /** @purity non-pure */ (event: Event) => {
    const field = unlock.watermarkUnlockEntry
    if (field === null) return
    if ((event as { target?: unknown }).target !== (field as unknown)) return
    if (typeof field.focus === 'function') field.focus()
  })
  surface.addEventListener('focusin', /** @purity non-pure */ (event: Event) => {
    const entry = unlock.watermarkUnlockEntry
    const isOnEntry = entry !== null && (event as { target?: unknown }).target === (entry as unknown)
    moveWatermarkUnlockHold(unlock, isOnEntry ? { kind: 'held', valueAtFocus: entry.value } : surfaceWatermarkUnlockHoldStateMachine.initial)
  })
  surface.addEventListener('focusout', /** @purity non-pure */ () => {
    moveWatermarkUnlockHold(unlock, surfaceWatermarkUnlockHoldStateMachine.initial)
  })
}

/** @purity non-pure */
function settleFieldsOnPressOutside(unlock: WatermarkUnlockHold, documentTitle: DocumentTitleField, panel: PanelFieldHold, event: Event): void {
  releaseWatermarkUnlockOnPressOutside(unlock, event)
  settleDocumentTitleOnPressOutside(documentTitle, event)
  settlePanelFieldOnPressOutside(panel, event)
}

// Spec: IMPS-3
/** @purity non-pure */
export function fieldEditingOf(host: Document, propertiesPanel: HTMLElement, marks: FieldMarks, textLimits?: TextLimitHands) {
  const holdersOfFields = new WeakSet<object>()
  const { listen, watchAlso } = fieldListenersOf(propertiesPanel, holdersOfFields)
  const shared = fieldEditingHandsOf(host, propertiesPanel, listen, { marks, holdersOfFields })
  const panel = panelFieldHoldOf(shared.hands)
  const documentTitle = documentTitleFieldOf(shared.hands)
  const unlock = watermarkUnlockHoldOf(shared.hands)
  listenPanelFieldEdits(panel)
  // Trap: after listenPanelFieldEdits, so a URL paste the panel took is seen as taken.
  if (textLimits !== undefined) {
    const guard = { host, hands: textLimits, toldOnce: new WeakSet<object>(), aroundComposition: new WeakMap<object, { before: string; after: string }>() }
    panel.textLimitGuard = guard
    documentTitle.textLimitGuard = guard
    listenTextLimits(guard, listen)
  }

  // Why: on the host, not the root or readScreenPartAt: the schedule is outside this tree,
  // and readScreenPartAt is also asked on hover, which would end an edit.
  if (typeof host.addEventListener === 'function') {
    host.addEventListener('pointerdown', (event: Event) => settleFieldsOnPressOutside(unlock, documentTitle, panel, event))
  }

  return {
    typedControlsByTaskGroup: panel.typedControlsByTaskGroup,
    isFieldHeld: (): boolean => panel.currentSurfacePanelFieldHoldState.kind !== 'idle',
    isHeldTextUntouched: (): boolean => isHeldTextUntouched(panel),
    panelKeyAfterCommits: shared.panelKeyAfterCommits,
    isDocumentTitleOpen: (): boolean => documentTitle.currentSurfaceDocumentTitleFieldState.kind !== 'closed',
    holdDocumentTitle: (box: HTMLElement, shown: string, limit?: TextLimit): void => holdDocumentTitle(documentTitle, box, shown, limit),
    holdWatermarkUnlock: (drawnModal: DrawnWatermarkUnlockModal | null): void => holdWatermarkUnlock(unlock, drawnModal),
    holdNotificationShowing: shared.holdNotificationShowing,
    focusPropertyField: (row: string): boolean => focusPropertyField(panel, documentTitle, row),
    watchSurfaceFields: watchAlso,
    readWatermarkUnlockAnswer: (): string => readWatermarkUnlockAnswer(unlock),
    readPastedRelayAddress: (): string => readPastedRelayAddress(unlock),
    readFieldCommit: shared.readFieldCommit,
    readFieldEditPhaseChanges: shared.readFieldEditPhaseChanges,
    // Spec: IN-4, IF-9
    /** @purity semi-pure-mutable */
    isTextEntryFocused: (): boolean => {
      const active = activeElementOf(host)
      return textEntryControlOf(marks, active) !== null || (active !== undefined && active !== null && active === (unlock.watermarkUnlockEntry as unknown))
    },
    takeBackTextEntry: (): boolean => takeBackPanelField(panel) || takeBackDocumentTitle(documentTitle) || takeBackWatermarkUnlock(unlock),
  }
}
