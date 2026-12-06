// File: DomScreenSurface: the editing of text fields: focus, Esc back, Enter and a press outside settle.
// @unit      UF-107  (docs/spec/05-07-design.md, table T-075)
// @component DomScreenSurface, layer Framework (table T-062)
// @purity    non-pure

import type { FieldCommit, FieldEditNotice, PropertyFieldKey } from '../../adapter/screen-renderer/screen-renderer'
import { HOST_ENTER, STYLE, made } from './dom-screen-surface'

// Why: not an attribute: a key spelled into one must be parsed back, and a separator breaks that.
export const CONTROL_KEYS = new WeakMap<object, { row: string; key: PropertyFieldKey }>()

const HOST_ESCAPE_KEY = 'Escape'

const HOST_TAB_KEY = 'Tab'

// Spec: IN-4
/** @purity pure */
function isFreshEscape(event: Event): boolean {
  const key = event as { key?: unknown; repeat?: unknown }
  return key.key === HOST_ESCAPE_KEY && key.repeat !== true
}

/** @purity pure */
function isEscapeKey(event: Event): boolean {
  return (event as { key?: unknown }).key === HOST_ESCAPE_KEY
}

const HOST_KEY_RELEASE = 'keyup'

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

export const TYPED_CONTROLS = new WeakSet<object>()

export const TYPED_ROWS = new WeakMap<object, string>()

export const CONTROL_PICKS = new WeakMap<Element, NonNullable<FieldCommit['pick']>>()

/** @purity pure */
function textEntryControlOf(target: unknown): TextEntryControl | null {
  if (target === null || typeof target !== 'object') return null
  if (!TYPED_CONTROLS.has(target)) return null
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
function assigneeLineDeleted(event: Event): FieldCommit | null {
  const key = event as Partial<KeyboardEvent>
  if (!isUnchordedDeleteKey(key)) return null
  const named = CONTROL_KEYS.get(event.target as Element)
  const isTyped = textEntryControlOf(event.target) !== null
  const drawn = named !== undefined && (!isTyped || isSeatedNameChosenWhole(event.target, named.key)) ? named : undefined
  if (drawn === undefined || drawn.key.holder !== 'assignment' || key.shiftKey === true) return null
  if (typeof event.preventDefault === 'function') event.preventDefault()
  if (typeof event.stopPropagation === 'function') event.stopPropagation()
  if (isTyped) (event.target as Partial<HTMLElement>).blur?.()
  return { row: drawn.row, key: drawn.key, text: UNASSIGN_TEXT }
}

/** @purity pure */
function rowOf(control: TextEntryControl): string {
  return CONTROL_KEYS.get(control)?.row ?? TYPED_ROWS.get(control) ?? ''
}

/** @purity pure */
function fieldCommitOf(target: unknown): FieldCommit | null {
  if (target === null || typeof target !== 'object') return null
  const named = CONTROL_KEYS.get(target as Element)
  if (named === undefined) return null
  const input = target as HTMLInputElement
  const text = input.type === 'checkbox' ? String(input.checked) : input.value
  const pick = CONTROL_PICKS.get(target as Element)
  CONTROL_PICKS.delete(target as Element)
  return pick === undefined ? { row: named.row, key: named.key, text } : { row: named.row, key: named.key, text, pick }
}

const FIELD_ROW_SELECTOR = '[data-field-row]'

// Why: only a row FX-5 makes one command settles as one; a date and its time (PR-3) do not.
export const SETTLED_AS_ONE_ATTRIBUTE = 'data-settled-as-one'

// Spec: FX-5
/** @purity semi-pure-mutable */
function rowEntrancesOf(target: unknown): readonly TextEntryControl[] {
  const control = textEntryControlOf(target)
  const named = control === null ? undefined : CONTROL_KEYS.get(target as Element)
  const line = (target as Partial<Element>).parentElement?.closest?.(FIELD_ROW_SELECTOR)
  if (named === undefined || line === null || line === undefined) return []
  if (line.getAttribute(SETTLED_AS_ONE_ATTRIBUTE) !== 'true') return []
  const drawn = [...line.querySelectorAll(FIELD_ROW_SELECTOR)].filter((one) => CONTROL_KEYS.get(one)?.row === named.row)
  const entrances = drawn.map(textEntryControlOf).filter((one): one is TextEntryControl => one !== null)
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
function keyedDateOf() {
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
      const commit = wasKeyed && held !== null ? fieldCommitOf(held) : null
      return commit !== null && commit.text !== valueAtFocus ? commit : null
    },
  }
}

// Spec: FX-5, IN-6, UN-13
// Why: a row of several entrances settles once, on Enter or when the focus leaves the row: a
// commit on each entrance's change made one settle two commands and two undo steps (DFC-2223).
/** @purity non-pure */
function jointRowOf() {
  let entrances: readonly TextEntryControl[] = []
  let textsAtStart: readonly string[] = []
  const holds = (target: unknown): boolean => entrances.includes(target as TextEntryControl)
  return {
    holds,
    /** @purity non-pure */
    enter: (target: unknown): void => {
      if (holds(target)) return
      entrances = rowEntrancesOf(target)
      textsAtStart = entrances.map((one) => one.value)
    },
    restore: (): void => entrances.forEach((one, at) => (one.value = textsAtStart[at] ?? '')),
    /** @purity non-pure */
    settle: (): FieldCommit | null => {
      const settled = entrances
      const isMoved = settled.some((one, at) => one.value !== textsAtStart[at])
      entrances = []
      textsAtStart = []
      const commits = settled.map(fieldCommitOf).filter((one): one is FieldCommit => one !== null)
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
  | { readonly kind: 'textTakenBack'; readonly control: TextEntryControl; readonly valueAtFocus: string }

type SurfaceHeldText = Extract<SurfacePanelFieldHoldState, { readonly control: TextEntryControl }>

type SurfaceDocumentTitleFieldState =
  | { readonly kind: 'closed' }
  | { readonly kind: 'open'; readonly entry: TextEntryControl; readonly valueAtFocus: string }
  | { readonly kind: 'titleTakenBack'; readonly entry: TextEntryControl; readonly valueAtFocus: string }

type SurfaceWatermarkUnlockHoldState = { readonly kind: 'notHeld' } | { readonly kind: 'held' } | { readonly kind: 'unlockTakenBack' }

const surfacePanelFieldHoldStateMachine: { readonly initial: SurfacePanelFieldHoldState } = { initial: { kind: 'idle' } }
const surfaceDocumentTitleFieldStateMachine: { readonly initial: SurfaceDocumentTitleFieldState } = { initial: { kind: 'closed' } }
const surfaceWatermarkUnlockHoldStateMachine: { readonly initial: SurfaceWatermarkUnlockHoldState } = { initial: { kind: 'notHeld' } }
const HOLDING_CONTROL: SurfacePanelFieldHoldState = { kind: 'holdingControl' }
const WATERMARK_UNLOCK_HELD: SurfaceWatermarkUnlockHoldState = { kind: 'held' }
const WATERMARK_UNLOCK_TAKEN_BACK: SurfaceWatermarkUnlockHoldState = { kind: 'unlockTakenBack' }

/** @purity pure */
function heldTextOf(hold: SurfacePanelFieldHoldState): SurfaceHeldText | null {
  return hold.kind === 'holdingText' || hold.kind === 'textTakenBack' ? hold : null
}

/** @purity pure */
function heldTextAs(held: SurfaceHeldText, kind: SurfaceHeldText['kind'], valueAtFocus = held.valueAtFocus): SurfaceHeldText {
  return { kind, control: held.control, valueAtFocus }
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
function fieldListenersOf(propertiesPanel: HTMLElement) {
  const listened: (readonly [string, (event: Event) => void])[] = []
  return {
    /** @purity non-pure */
    listen: (type: string, listener: (event: Event) => void): void => {
      propertiesPanel.addEventListener(type, listener)
      listened.push([type, listener])
    },
    watchAlso: (fields: HTMLElement): void => listened.forEach(([type, listener]) => fields.addEventListener(type, listener)),
  }
}

type JointRow = ReturnType<typeof jointRowOf>

type KeyedDate = ReturnType<typeof keyedDateOf>

const DOCUMENT_TITLE_TASK_GROUP = 'U-27'
const WATERMARK_UNLOCK_ROW = 'U-60'
const DOCUMENT_TITLE_KEY: PropertyFieldKey = { holder: 'project', column: 'title' }

interface FieldEditingHands {
  readonly host: Document
  readonly propertiesPanel: HTMLElement
  readonly listen: (type: string, listener: (event: Event) => void) => void
  readonly noteFieldEdit: (kind: FieldEditNotice['kind'], row: string) => void
  readonly keepFieldCommit: (commit: FieldCommit | null) => void
  readonly keepPastedTitleCommit: (commit: FieldCommit) => void
  readonly isPressTakenByStandingNotice: (key: unknown) => boolean
}

// Spec: NT-8
/** @purity non-pure */
function fieldEditingHandsOf(host: Document, propertiesPanel: HTMLElement, listen: FieldEditingHands['listen']) {
  let fieldCommit: FieldCommit | null = null
  // Why: its own slot, so the URL settled later on the same row does not overwrite the title the paste filled.
  let pastedTitleCommit: FieldCommit | null = null
  let commitsHandedOut = 0
  const fieldEditNotices: FieldEditNotice[] = []
  // Why: what the last drawing showed (view.notices), not a state: the shell's session decides the notices.
  let isNoticeDrawn = false
  const hands: FieldEditingHands = {
    host,
    propertiesPanel,
    listen,
    /** @purity non-pure */
    noteFieldEdit: (kind: FieldEditNotice['kind'], row: string): void => {
      fieldEditNotices.push({ kind, row })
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
    isPressTakenByStandingNotice: (key: unknown): boolean => {
      if (!isNoticeDrawn) return false
      return key === HOST_ENTER || key === HOST_ESCAPE_KEY
    },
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
    readFieldEditNotices: (): readonly FieldEditNotice[] => fieldEditNotices.splice(0),
    panelKeyAfterCommits: (described: string): string => `${described}${PANEL_KEY_SEPARATOR}${commitsHandedOut}`,
    /** @purity non-pure */
    holdNoticeShowing: (isShowing: boolean): void => {
      isNoticeDrawn = isShowing
    },
  }
}

interface PanelFieldHold {
  readonly hands: FieldEditingHands
  readonly jointRow: JointRow
  readonly keyedDate: KeyedDate
  readonly typedControlsByTaskGroup: Map<string, TextEntryControl>
  currentSurfacePanelFieldHoldState: SurfacePanelFieldHoldState
}

/** @purity non-pure */
function panelFieldHoldOf(hands: FieldEditingHands): PanelFieldHold {
  return {
    hands,
    jointRow: jointRowOf(),
    keyedDate: keyedDateOf(),
    typedControlsByTaskGroup: new Map<string, TextEntryControl>(),
    currentSurfacePanelFieldHoldState: surfacePanelFieldHoldStateMachine.initial,
  }
}

/** @purity non-pure */
function movePanelFieldHold(panel: PanelFieldHold, next: SurfacePanelFieldHoldState): void {
  const was = heldTextOf(panel.currentSurfacePanelFieldHoldState)?.control ?? null
  const now = heldTextOf(next)?.control ?? null
  panel.currentSurfacePanelFieldHoldState = next
  if (was === now) return
  if (was !== null) panel.hands.noteFieldEdit('ended', rowOf(was))
  if (now !== null) panel.hands.noteFieldEdit('began', rowOf(now))
}

// Trap: blur while the hold still names the control: keepFieldChange drops the repeated change
// only while it does, or one value is written twice.
/** @purity non-pure */
function letGoOfHeldText(panel: PanelFieldHold, held: TextEntryControl): void {
  if (typeof held.blur === 'function') held.blur()
  movePanelFieldHold(panel, surfacePanelFieldHoldStateMachine.initial)
}

// Spec: IN-4, IN-5a
// Why: released on the Esc key release, not in a microtask: a microtask runs between two
// keydown listeners, so one Esc would cancel the edit and put the panel away.
/** @purity non-pure */
function releaseTakenBackText(panel: PanelFieldHold, held: TextEntryControl): void {
  const hold = panel.currentSurfacePanelFieldHoldState
  if (hold.kind !== 'textTakenBack' || hold.control !== held) return
  letGoOfHeldText(panel, held)
}

// Spec: FR-031, UN-3
/** @purity non-pure */
function keepFieldChange(panel: PanelFieldHold, event: Event): void {
  const commit = fieldCommitOf(event.target)
  if (commit === null || panel.jointRow.holds(event.target)) return
  const target: unknown = event.target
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
  return isJointRow
}

// Trap: not a new edit: the date entry raises focusin again when a script sets its value.
/** @purity non-pure */
function holdPanelFieldOnFocus(panel: PanelFieldHold, event: Event): void {
  panel.jointRow.enter(event.target)
  const control = textEntryControlOf(event.target)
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

/** @purity non-pure */
function markPanelTextTyped(panel: PanelFieldHold): void {
  const held = heldTextOf(panel.currentSurfacePanelFieldHoldState)
  if (held !== null) movePanelFieldHold(panel, heldTextAs(held, 'holdingText'))
}

/** @purity non-pure */
function takeBackPanelFieldOnEscape(panel: PanelFieldHold, event: Event): void {
  const held = heldTextOf(panel.currentSurfacePanelFieldHoldState)
  if (held === null) return
  if (!isFreshEscape(event)) return
  if (panel.hands.isPressTakenByStandingNotice(HOST_ESCAPE_KEY)) return
  if (held.kind === 'textTakenBack') {
    releaseTakenBackText(panel, held.control)
    return
  }
  // Trap: do not let go of the control on this press: this listener runs before the shell's,
  // so the ladder would spend a second level on one press.
  held.control.value = held.valueAtFocus
  panel.jointRow.restore()
  movePanelFieldHold(panel, heldTextAs(held, 'textTakenBack'))
}

// Why: the host's date entry clears one segment per press, which leaves an invalid date that
// commits nothing; one press empties the whole field, which commits as an emptied field does.
/** @purity non-pure */
function answerPanelDeleteOrDateKey(panel: PanelFieldHold, event: Event): void {
  panel.hands.keepFieldCommit(assigneeLineDeleted(event))
  const held = heldTextOf(panel.currentSurfacePanelFieldHoldState)
  if (held === null || !isDateEntry(held.control)) return
  const key = event as Partial<KeyboardEvent>
  if (!isUnchordedDeleteKey(key)) return panel.keyedDate.mark(event)
  panel.keyedDate.clear()
  if (typeof event.preventDefault === 'function') event.preventDefault()
  held.control.value = ''
  movePanelFieldHold(panel, heldTextAs(held, 'holdingText'))
  keepFieldChange(panel, event)
}

/** @purity non-pure */
function releasePanelFieldOnEscapeRelease(panel: PanelFieldHold, event: Event): void {
  const hold = panel.currentSurfacePanelFieldHoldState
  if (hold.kind !== 'textTakenBack') return
  if (!isEscapeKey(event)) return
  releaseTakenBackText(panel, hold.control)
}

/** @purity non-pure */
function settlePanelFieldOnEnter(panel: PanelFieldHold, event: Event): void {
  const held = heldTextOf(panel.currentSurfacePanelFieldHoldState)
  if (held === null || !isPlainEnter(event)) return
  if (panel.hands.isPressTakenByStandingNotice(HOST_ENTER)) return
  const commit = fieldCommitOf(event.target)
  if (commit === null) return
  settleHeldCommit(panel, held, commit)
  movePanelFieldHold(panel, heldTextAs(held, held.kind, commit.text))
  letGoOfHeldText(panel, held.control)
}

/** @purity non-pure */
function settlePanelFieldOnPressOutside(panel: PanelFieldHold, event: Event): void {
  const held = heldTextOf(panel.currentSurfacePanelFieldHoldState)
  if (held === null) return
  const pressedOn: unknown = (event as { target?: unknown }).target
  if (pressedOn === (held.control as unknown) || panel.jointRow.holds(pressedOn)) return

  const commit = fieldCommitOf(held.control)
  const isJointRow = settleHeldCommit(panel, held, commit)
  const valueAtFocus = !isJointRow && commit !== null ? commit.text : held.valueAtFocus
  movePanelFieldHold(panel, heldTextAs(held, 'holdingText', valueAtFocus))

  if (textEntryControlOf(pressedOn) !== null) return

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
function holderOf(key: PropertyFieldKey): string {
  return JSON.stringify({ ...key, column: '' })
}

// Spec: PR-52, PR-54, PR-56
/** @purity semi-pure-mutable */
function titleControlOf(panel: PanelFieldHold, address: PropertyFieldKey): { readonly control: HTMLInputElement; readonly row: string; readonly key: PropertyFieldKey } | null {
  const holder = holderOf(address)
  for (const drawn of panel.hands.propertiesPanel.querySelectorAll(FIELD_ROW_SELECTOR)) {
    const named = CONTROL_KEYS.get(drawn)
    if (named === undefined || named.key.column !== HYPERLINK_TITLE_COLUMN || holderOf(named.key) !== holder) continue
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

// Spec: PR-51, PR-53, PR-55, CHN-9, JDG-3316
// Why: a link copied from a page carries its address in an <a href> and its page name as the link's words;
// a title already written is the person's and is not overwritten.
/** @purity non-pure */
function fillHyperlinkOnPaste(panel: PanelFieldHold, event: Event): void {
  const control = textEntryControlOf(event.target)
  const named = control === null ? undefined : CONTROL_KEYS.get(event.target as Element)
  if (control === null || named === undefined || named.key.column !== HYPERLINK_ADDRESS_COLUMN) return
  const pasted = pastedHyperlinkOf(event)
  if (pasted === null) return
  if (typeof event.preventDefault === 'function') event.preventDefault()
  typeIntoControl(panel.hands.host, control, pasted.address)
  markPanelTextTyped(panel)
  if (pasted.title === '') return
  const title = titleControlOf(panel, named.key)
  if (title === null || title.control.value.trim() !== '') return
  title.control.value = pasted.title
  panel.hands.keepPastedTitleCommit({ row: title.row, key: title.key, text: pasted.title })
}

// Trap: keep this order: on one press the panel takes back, then reads a date key, then Enter.
/** @purity non-pure */
function listenPanelFieldEdits(panel: PanelFieldHold): void {
  const { listen } = panel.hands
  listen('change', (event: Event) => keepFieldChange(panel, event))
  listen('focusin', (event: Event) => holdPanelFieldOnFocus(panel, event))
  listen('focusout', (event: Event) => settlePanelFieldOnFocusOut(panel, event))
  listen('input', () => markPanelTextTyped(panel))
  listen('keydown', (event: Event) => takeBackPanelFieldOnEscape(panel, event))
  listen('keydown', (event: Event) => answerPanelDeleteOrDateKey(panel, event))
  listen(HOST_KEY_RELEASE, (event: Event) => releasePanelFieldOnEscapeRelease(panel, event))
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
}

/** @purity pure */
function documentTitleFieldOf(hands: FieldEditingHands): DocumentTitleField {
  return { hands, currentSurfaceDocumentTitleFieldState: surfaceDocumentTitleFieldStateMachine.initial, documentTitleBox: null, documentTitleShown: '' }
}

/** @purity non-pure */
function holdDocumentTitle(documentTitle: DocumentTitleField, box: HTMLElement, shown: string): void {
  documentTitle.documentTitleBox = box
  documentTitle.documentTitleShown = shown
}

// Spec: FR-035, IMPS-1220
/** @purity non-pure */
function openDocumentTitleField(documentTitle: DocumentTitleField): void {
  const box = documentTitle.documentTitleBox
  if (box === null || documentTitle.currentSurfaceDocumentTitleFieldState.kind !== 'closed') return
  const drawn = made(documentTitle.hands.host, 'input', STYLE.documentTitleEntry)
  drawn.setAttribute('type', 'text')
  drawn.setAttribute('data-field-row', DOCUMENT_TITLE_TASK_GROUP)
  const entry = drawn as HTMLElement & TextEntryControl
  entry.value = documentTitle.documentTitleShown
  CONTROL_KEYS.set(drawn, { row: DOCUMENT_TITLE_TASK_GROUP, key: DOCUMENT_TITLE_KEY })
  TYPED_CONTROLS.add(drawn)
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
  const commit = fieldCommitOf(field.entry)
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

/** @purity non-pure */
function takeBackDocumentTitleOnEscape(documentTitle: DocumentTitleField, entry: TextEntryControl, event: Event): void {
  const title = documentTitle.currentSurfaceDocumentTitleFieldState
  if (title.kind === 'closed' || title.entry !== entry) return
  if (!isFreshEscape(event)) return
  if (documentTitle.hands.isPressTakenByStandingNotice(HOST_ESCAPE_KEY)) return
  if (title.kind === 'titleTakenBack') {
    closeDocumentTitleField(documentTitle)
    return
  }
  // Trap: do not close the field on this press: this listener runs before the shell's (IN-4).
  entry.value = title.valueAtFocus
  documentTitle.currentSurfaceDocumentTitleFieldState = { ...title, kind: 'titleTakenBack' }
}

// Spec: SK-19, IN-4
/** @purity non-pure */
function watchDocumentTitleField(documentTitle: DocumentTitleField, field: HTMLElement, entry: TextEntryControl): void {
  const isStanding = (): boolean => documentTitleEntryOf(documentTitle.currentSurfaceDocumentTitleFieldState) === entry
  const isTakenBack = (): boolean => isStanding() && documentTitle.currentSurfaceDocumentTitleFieldState.kind === 'titleTakenBack'

  field.addEventListener('change', /** @purity non-pure */ () => {
    if (!isStanding()) return
    settleDocumentTitle(documentTitle)
  })
  field.addEventListener('input', /** @purity non-pure */ () => {
    const title = documentTitle.currentSurfaceDocumentTitleFieldState
    if (title.kind === 'titleTakenBack' && title.entry === entry) documentTitle.currentSurfaceDocumentTitleFieldState = { ...title, kind: 'open' }
  })
  field.addEventListener('focusout', /** @purity non-pure */ () => {
    if (!isStanding()) return
    closeDocumentTitleField(documentTitle)
  })
  field.addEventListener('keydown', (event: Event) => takeBackDocumentTitleOnEscape(documentTitle, entry, event))
  field.addEventListener(HOST_KEY_RELEASE, /** @purity non-pure */ (event: Event) => {
    if (!isTakenBack()) return
    if (!isEscapeKey(event)) return
    closeDocumentTitleField(documentTitle)
  })
  field.addEventListener('keydown', /** @purity non-pure */ (event: Event) => {
    if (!isStanding() || !isPlainEnter(event)) return
    if (documentTitle.hands.isPressTakenByStandingNotice(HOST_ENTER)) return
    settleDocumentTitle(documentTitle)
    closeDocumentTitleField(documentTitle)
  })
}

// Why: held by focus, not by contents: a keydown is answered before the character lands,
// so the first keystroke would reach table T-036.
interface WatermarkUnlockHold {
  readonly hands: FieldEditingHands
  watermarkUnlockEntry: TextEntryControl | null
  currentSurfaceWatermarkUnlockHoldState: SurfaceWatermarkUnlockHoldState
}

interface DrawnWatermarkUnlockModal {
  readonly element: HTMLElement
  readonly watermarkUnlockEntry: TextEntryControl | null
}

/** @purity pure */
function watermarkUnlockHoldOf(hands: FieldEditingHands): WatermarkUnlockHold {
  return { hands, watermarkUnlockEntry: null, currentSurfaceWatermarkUnlockHoldState: surfaceWatermarkUnlockHoldStateMachine.initial }
}

/** @purity non-pure */
function holdWatermarkUnlock(unlock: WatermarkUnlockHold, drawnModal: DrawnWatermarkUnlockModal | null): void {
  unlock.watermarkUnlockEntry = drawnModal === null ? null : drawnModal.watermarkUnlockEntry
  if (drawnModal !== null && drawnModal.watermarkUnlockEntry !== null) {
    watchWatermarkUnlock(unlock, drawnModal.element)
  }
}

/** @purity semi-pure-mutable */
function readWatermarkUnlockAnswer(unlock: WatermarkUnlockHold): string {
  return unlock.watermarkUnlockEntry === null ? '' : unlock.watermarkUnlockEntry.value
}

/** @purity non-pure */
function moveWatermarkUnlockHold(unlock: WatermarkUnlockHold, next: SurfaceWatermarkUnlockHoldState): void {
  const wasHeld = unlock.currentSurfaceWatermarkUnlockHoldState.kind !== 'notHeld'
  const isHeld = next.kind !== 'notHeld'
  unlock.currentSurfaceWatermarkUnlockHoldState = next
  if (isHeld !== wasHeld) unlock.hands.noteFieldEdit(isHeld ? 'began' : 'ended', WATERMARK_UNLOCK_ROW)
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

/** @purity non-pure */
function takeBackWatermarkUnlockOnEscape(unlock: WatermarkUnlockHold, event: Event): void {
  const held = unlock.watermarkUnlockEntry
  if (held === null || unlock.currentSurfaceWatermarkUnlockHoldState.kind === 'notHeld') return
  if (!isFreshEscape(event)) return
  if (unlock.hands.isPressTakenByStandingNotice(HOST_ESCAPE_KEY)) return
  if (unlock.currentSurfaceWatermarkUnlockHoldState.kind === 'unlockTakenBack') {
    releaseTakenBackWatermarkUnlock(unlock, held)
    return
  }
  held.value = ''
  moveWatermarkUnlockHold(unlock, WATERMARK_UNLOCK_TAKEN_BACK)
}

/** @purity non-pure */
function releaseWatermarkUnlockOnEscapeRelease(unlock: WatermarkUnlockHold, event: Event): void {
  const held = unlock.watermarkUnlockEntry
  if (held === null || unlock.currentSurfaceWatermarkUnlockHoldState.kind !== 'unlockTakenBack') return
  if (!isEscapeKey(event)) return
  releaseTakenBackWatermarkUnlock(unlock, held)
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
    const isOnEntry = unlock.watermarkUnlockEntry !== null && (event as { target?: unknown }).target === (unlock.watermarkUnlockEntry as unknown)
    moveWatermarkUnlockHold(unlock, isOnEntry ? WATERMARK_UNLOCK_HELD : surfaceWatermarkUnlockHoldStateMachine.initial)
  })
  surface.addEventListener('focusout', /** @purity non-pure */ () => {
    moveWatermarkUnlockHold(unlock, surfaceWatermarkUnlockHoldStateMachine.initial)
  })
  surface.addEventListener('input', /** @purity non-pure */ () => {
    if (unlock.currentSurfaceWatermarkUnlockHoldState.kind === 'unlockTakenBack') moveWatermarkUnlockHold(unlock, WATERMARK_UNLOCK_HELD)
  })
  surface.addEventListener('keydown', (event: Event) => takeBackWatermarkUnlockOnEscape(unlock, event))
  surface.addEventListener(HOST_KEY_RELEASE, (event: Event) => releaseWatermarkUnlockOnEscapeRelease(unlock, event))
}

// Spec: IN-4, WS-2
/** @purity non-pure */
function releaseTakenBackWatermarkUnlock(unlock: WatermarkUnlockHold, held: TextEntryControl): void {
  if (unlock.watermarkUnlockEntry !== held || unlock.currentSurfaceWatermarkUnlockHoldState.kind !== 'unlockTakenBack') return
  if (typeof held.blur === 'function') held.blur()
  moveWatermarkUnlockHold(unlock, surfaceWatermarkUnlockHoldStateMachine.initial)
}

/** @purity non-pure */
function settleFieldsOnPressOutside(unlock: WatermarkUnlockHold, documentTitle: DocumentTitleField, panel: PanelFieldHold, event: Event): void {
  releaseWatermarkUnlockOnPressOutside(unlock, event)
  settleDocumentTitleOnPressOutside(documentTitle, event)
  settlePanelFieldOnPressOutside(panel, event)
}

// Spec: IMPS-3
/** @purity non-pure */
export function fieldEditingOf(host: Document, propertiesPanel: HTMLElement) {
  const { listen, watchAlso } = fieldListenersOf(propertiesPanel)
  const shared = fieldEditingHandsOf(host, propertiesPanel, listen)
  const panel = panelFieldHoldOf(shared.hands)
  const documentTitle = documentTitleFieldOf(shared.hands)
  const unlock = watermarkUnlockHoldOf(shared.hands)
  listenPanelFieldEdits(panel)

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
    holdDocumentTitle: (box: HTMLElement, shown: string): void => holdDocumentTitle(documentTitle, box, shown),
    holdWatermarkUnlock: (drawnModal: DrawnWatermarkUnlockModal | null): void => holdWatermarkUnlock(unlock, drawnModal),
    holdNoticeShowing: shared.holdNoticeShowing,
    focusPropertyField: (row: string): boolean => focusPropertyField(panel, documentTitle, row),
    watchSurfaceFields: watchAlso,
    readWatermarkUnlockAnswer: (): string => readWatermarkUnlockAnswer(unlock),
    readFieldCommit: shared.readFieldCommit,
    readFieldEditNotices: shared.readFieldEditNotices,
  }
}
