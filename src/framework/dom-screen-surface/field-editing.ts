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

// Spec: IMPS-3
/** @purity non-pure */
export function fieldEditingOf(host: Document, propertiesPanel: HTMLElement) {
  const { listen, watchAlso } = fieldListenersOf(propertiesPanel)
  let watermarkUnlockEntry: TextEntryControl | null = null
  let fieldCommit: FieldCommit | null = null
  let commitsHandedOut = 0
  const fieldEditNotices: FieldEditNotice[] = []

  /** @purity non-pure */
  function noteFieldEdit(kind: FieldEditNotice['kind'], row: string): void {
    fieldEditNotices.push({ kind, row })
  }

  // Spec: FR-031, UN-3
  /** @purity non-pure */
  function onFieldChange(event: Event): void {
    const commit = fieldCommitOf(event.target)
    if (commit === null || jointRow.holds(event.target)) return
    const target: unknown = event.target
    const held = heldTextOf(currentSurfacePanelFieldHoldState)
    if (held !== null && target === (held.control as unknown) && (commit.text === held.valueAtFocus || keyedDate.holds(target, held.control))) return
    fieldCommit = commit
  }

  listen('change', onFieldChange)
  const jointRow = jointRowOf()
  const keyedDate = keyedDateOf()

  const typedControlsByTaskGroup = new Map<string, TextEntryControl>()

  // Spec: MK-13, IMPS-1960
  /** @purity non-pure */
  function focusPropertyField(row: string): boolean {
    if (row === DOCUMENT_TITLE_TASK_GROUP) {
      openDocumentTitleField()
      const entry = documentTitleEntryOf(currentSurfaceDocumentTitleFieldState)
      return entry === null || isFocusOn(entry) || focusAndChoose(entry)
    }
    // Why: a held control that takes no text stops the panel redraw, so the fields drawn may be
    // the last choice's; let it go, and the next frame draws the field this choice asks for.
    if (currentSurfacePanelFieldHoldState.kind === 'holdingControl') {
      const active: unknown = activeElementOf(host)
      if (propertiesPanel.contains(active as Node)) (active as HTMLElement).blur()
      movePanelFieldHold(surfacePanelFieldHoldStateMachine.initial)
      return false
    }
    const control = typedControlsByTaskGroup.get(row)
    return control === undefined || focusAndChoose(control)
  }

  // Spec: IMPS-1961
  /** @purity non-pure */
  function focusAndChoose(control: TextEntryControl): boolean {
    if (typeof control.focus === 'function') control.focus()
    // Trap: select after focus, or the host's own focus handling moves the caret afterwards.
    if (typeof control.select === 'function') control.select()
    return isFocusOn(control)
  }

  // Why: a host with no activeElement cannot say where the focus is, so it is read as in.
  /** @purity semi-pure-mutable */
  function isFocusOn(control: TextEntryControl): boolean {
    const active = activeElementOf(host)
    return active === undefined || active === control
  }

  // Why: what the last drawing showed (view.notices), not a state: the shell's session decides the notices.
  let isNoticeDrawn = false
  // Spec: NT-8
  /** @purity semi-pure-mutable */
  function isPressTakenByStandingNotice(key: unknown): boolean {
    if (!isNoticeDrawn) return false
    return key === HOST_ENTER || key === HOST_ESCAPE_KEY
  }
  let currentSurfacePanelFieldHoldState = surfacePanelFieldHoldStateMachine.initial
  /** @purity non-pure */
  function movePanelFieldHold(next: SurfacePanelFieldHoldState): void {
    const was = heldTextOf(currentSurfacePanelFieldHoldState)?.control ?? null
    const now = heldTextOf(next)?.control ?? null
    currentSurfacePanelFieldHoldState = next
    if (was === now) return
    if (was !== null) noteFieldEdit('ended', rowOf(was))
    if (now !== null) noteFieldEdit('began', rowOf(now))
  }
  // Spec: IN-4, IN-5a
  // Why: released on the Esc key release, not in a microtask: a microtask runs between two
  // keydown listeners, so one Esc would cancel the edit and put the panel away.
  /** @purity non-pure */
  function releaseTakenBackText(held: TextEntryControl): void {
    const hold = currentSurfacePanelFieldHoldState
    if (hold.kind !== 'textTakenBack' || hold.control !== held) return
    letGoOfHeldText(held)
  }
  // Trap: blur while the hold still names the control: onFieldChange drops the repeated change
  // only while it does, or one value is written twice.
  /** @purity non-pure */
  function letGoOfHeldText(held: TextEntryControl): void {
    if (typeof held.blur === 'function') held.blur()
    movePanelFieldHold(surfacePanelFieldHoldStateMachine.initial)
  }
  // Trap: not a new edit: the date entry raises focusin again when a script sets its value.
  listen('focusin', /** @purity non-pure */ (event: Event) => {
    jointRow.enter(event.target)
    const control = textEntryControlOf(event.target)
    const isSameEdit = control !== null && control === heldTextOf(currentSurfacePanelFieldHoldState)?.control
    if (isSameEdit) return
    movePanelFieldHold(panelFieldHoldOnFocus(control))
  })
  listen('focusout', /** @purity non-pure */ (event: Event) => {
    if (!jointRow.holds((event as FocusEvent).relatedTarget)) fieldCommit = jointRow.settle() ?? fieldCommit
    const held = heldTextOf(currentSurfacePanelFieldHoldState)
    fieldCommit = keyedDate.settle(held?.control ?? null, held?.valueAtFocus ?? '') ?? fieldCommit
    movePanelFieldHold(surfacePanelFieldHoldStateMachine.initial)
  })
  listen('input', /** @purity non-pure */ () => {
    const held = heldTextOf(currentSurfacePanelFieldHoldState)
    if (held !== null) movePanelFieldHold(heldTextAs(held, 'holdingText'))
  })

  listen('keydown', /** @purity non-pure */ (event: Event) => {
    const held = heldTextOf(currentSurfacePanelFieldHoldState)
    if (held === null) return
    if (!isFreshEscape(event)) return
    if (isPressTakenByStandingNotice(HOST_ESCAPE_KEY)) return
    if (held.kind === 'textTakenBack') {
      releaseTakenBackText(held.control)
      return
    }
    // Trap: do not let go of the control on this press: this listener runs before the shell's,
    // so the ladder would spend a second level on one press.
    held.control.value = held.valueAtFocus
    jointRow.restore()
    movePanelFieldHold(heldTextAs(held, 'textTakenBack'))
  })

  // Why: the host's date entry clears one segment per press, which leaves an invalid date that
  // commits nothing; one press empties the whole field, which commits as an emptied field does.
  listen('keydown', /** @purity non-pure */ (event: Event) => {
    fieldCommit = assigneeLineDeleted(event) ?? fieldCommit
    const held = heldTextOf(currentSurfacePanelFieldHoldState)
    if (held === null || !isDateEntry(held.control)) return
    const key = event as Partial<KeyboardEvent>
    if (!isUnchordedDeleteKey(key)) return keyedDate.mark(event)
    keyedDate.clear()
    if (typeof event.preventDefault === 'function') event.preventDefault()
    held.control.value = ''
    movePanelFieldHold(heldTextAs(held, 'holdingText'))
    onFieldChange(event)
  })

  listen(HOST_KEY_RELEASE, /** @purity non-pure */ (event: Event) => {
    const hold = currentSurfacePanelFieldHoldState
    if (hold.kind !== 'textTakenBack') return
    if ((event as { key?: unknown }).key !== HOST_ESCAPE_KEY) return
    releaseTakenBackText(hold.control)
  })

  listen('keydown', /** @purity non-pure */ (event: Event) => {
    const held = heldTextOf(currentSurfacePanelFieldHoldState)
    if (held === null || !isPlainEnter(event)) return
    if (isPressTakenByStandingNotice(HOST_ENTER)) return
    const commit = fieldCommitOf(event.target)
    if (commit === null) return
    if (jointRow.holds(held.control)) fieldCommit = jointRow.settle() ?? fieldCommit
    else if (commit.text !== held.valueAtFocus) fieldCommit = commit
    movePanelFieldHold(heldTextAs(held, held.kind, commit.text))
    letGoOfHeldText(held.control)
  })

  // Why: on the host, not the root or readScreenPartAt: the schedule is outside this tree,
  // and readScreenPartAt is also asked on hover, which would end an edit.
  /** @purity non-pure */
  if (typeof host.addEventListener === 'function') {
    host.addEventListener('pointerdown', settleOnPressOutside)
  }

  // Spec: IN-6, FR-020
  /** @purity non-pure */
  function releaseWatermarkUnlockOnPressOutside(event: Event): void {
    const field = watermarkUnlockEntry
    if (field === null || currentSurfaceWatermarkUnlockHoldState.kind === 'notHeld') return
    if ((event as { target?: unknown }).target === (field as unknown)) return
    if (typeof field.blur === 'function') field.blur()
    moveWatermarkUnlockHold(surfaceWatermarkUnlockHoldStateMachine.initial)
  }

  /** @purity non-pure */
  function settleOnPressOutside(event: Event): void {
    releaseWatermarkUnlockOnPressOutside(event)
    settleDocumentTitleOnPressOutside(event)
    const held = heldTextOf(currentSurfacePanelFieldHoldState)
    if (held === null) return
    const pressedOn: unknown = (event as { target?: unknown }).target
    if (pressedOn === (held.control as unknown) || jointRow.holds(pressedOn)) return

    const commit = fieldCommitOf(held.control)
    let valueAtFocus = held.valueAtFocus
    if (jointRow.holds(held.control)) fieldCommit = jointRow.settle() ?? fieldCommit
    else if (commit !== null && commit.text !== held.valueAtFocus) {
      fieldCommit = commit
      valueAtFocus = commit.text
    }
    movePanelFieldHold(heldTextAs(held, 'holdingText', valueAtFocus))

    if (textEntryControlOf(pressedOn) !== null) return

    letGoOfHeldText(held.control)
  }

  let currentSurfaceDocumentTitleFieldState = surfaceDocumentTitleFieldStateMachine.initial
  let documentTitleBox: HTMLElement | null = null
  let documentTitleShown = ''

  const DOCUMENT_TITLE_TASK_GROUP = 'U-27'
  const WATERMARK_UNLOCK_ROW = 'U-60'
  const DOCUMENT_TITLE_KEY: PropertyFieldKey = { holder: 'project', column: 'title' }

  // Spec: FR-035, IMPS-1220
  /** @purity non-pure */
  function openDocumentTitleField(): void {
    const box = documentTitleBox
    if (box === null || currentSurfaceDocumentTitleFieldState.kind !== 'closed') return
    const drawn = made(host, 'input', STYLE.documentTitleEntry)
    drawn.setAttribute('type', 'text')
    drawn.setAttribute('data-field-row', DOCUMENT_TITLE_TASK_GROUP)
    const entry = drawn as HTMLElement & TextEntryControl
    entry.value = documentTitleShown
    CONTROL_KEYS.set(drawn, { row: DOCUMENT_TITLE_TASK_GROUP, key: DOCUMENT_TITLE_KEY })
    TYPED_CONTROLS.add(drawn)
    // Trap: the field goes inside the box, not in its place, or a point on the name answers no part.
    box.replaceChildren(drawn)
    currentSurfaceDocumentTitleFieldState = { kind: 'open', entry, valueAtFocus: documentTitleShown }
    noteFieldEdit('began', DOCUMENT_TITLE_TASK_GROUP)
    // Trap: watch before focusing: the host may raise focusin or focusout on the focus below.
    watchDocumentTitleField(drawn, entry)
    if (typeof entry.focus === 'function') entry.focus()
    if (typeof entry.select === 'function') entry.select()
  }

  /** @purity non-pure */
  function closeDocumentTitleField(): void {
    if (currentSurfaceDocumentTitleFieldState.kind === 'closed') return
    currentSurfaceDocumentTitleFieldState = surfaceDocumentTitleFieldStateMachine.initial
    noteFieldEdit('ended', DOCUMENT_TITLE_TASK_GROUP)
    // Trap: close the field before rewriting the box: a focusout on the removed field must find nothing.
    if (documentTitleBox !== null) documentTitleBox.textContent = documentTitleShown
  }

  // Spec: FR-035, IN-6
  /** @purity non-pure */
  function settleDocumentTitle(): void {
    const field = currentSurfaceDocumentTitleFieldState
    if (field.kind === 'closed') return
    if (field.entry.value === '') {
      field.entry.value = field.valueAtFocus
      return
    }
    if (field.entry.value === field.valueAtFocus) return
    const commit = fieldCommitOf(field.entry)
    if (commit === null) return
    fieldCommit = commit
    currentSurfaceDocumentTitleFieldState = { ...field, valueAtFocus: commit.text }
  }

  /** @purity non-pure */
  function settleDocumentTitleOnPressOutside(event: Event): void {
    const held = documentTitleEntryOf(currentSurfaceDocumentTitleFieldState)
    if (held === null) return
    if ((event as { target?: unknown }).target === (held as unknown)) return
    settleDocumentTitle()
    if (typeof held.blur === 'function') held.blur()
    closeDocumentTitleField()
  }

  // Spec: SK-19, IN-4
  /** @purity non-pure */
  function watchDocumentTitleField(field: HTMLElement, entry: TextEntryControl): void {
    const isStanding = (): boolean => documentTitleEntryOf(currentSurfaceDocumentTitleFieldState) === entry
    const isTakenBack = (): boolean => isStanding() && currentSurfaceDocumentTitleFieldState.kind === 'titleTakenBack'

    field.addEventListener('change', /** @purity non-pure */ () => {
      if (!isStanding()) return
      settleDocumentTitle()
    })
    field.addEventListener('input', /** @purity non-pure */ () => {
      const title = currentSurfaceDocumentTitleFieldState
      if (title.kind === 'titleTakenBack' && title.entry === entry) currentSurfaceDocumentTitleFieldState = { ...title, kind: 'open' }
    })
    field.addEventListener('focusout', /** @purity non-pure */ () => {
      if (!isStanding()) return
      closeDocumentTitleField()
    })
    field.addEventListener('keydown', /** @purity non-pure */ (event: Event) => {
      const title = currentSurfaceDocumentTitleFieldState
      if (title.kind === 'closed' || title.entry !== entry) return
      if (!isFreshEscape(event)) return
      if (isPressTakenByStandingNotice(HOST_ESCAPE_KEY)) return
      if (title.kind === 'titleTakenBack') {
        closeDocumentTitleField()
        return
      }
      // Trap: do not close the field on this press: this listener runs before the shell's (IN-4).
      entry.value = title.valueAtFocus
      currentSurfaceDocumentTitleFieldState = { ...title, kind: 'titleTakenBack' }
    })
    field.addEventListener(HOST_KEY_RELEASE, /** @purity non-pure */ (event: Event) => {
      if (!isTakenBack()) return
      if ((event as { key?: unknown }).key !== HOST_ESCAPE_KEY) return
      closeDocumentTitleField()
    })
    field.addEventListener('keydown', /** @purity non-pure */ (event: Event) => {
      if (!isStanding() || !isPlainEnter(event)) return
      if (isPressTakenByStandingNotice(HOST_ENTER)) return
      settleDocumentTitle()
      closeDocumentTitleField()
    })
  }

  /** @purity semi-pure-mutable */
  function readWatermarkUnlockAnswer(): string {
    return watermarkUnlockEntry === null ? '' : watermarkUnlockEntry.value
  }

  // Why: held by focus, not by contents: a keydown is answered before the character lands,
  // so the first keystroke would reach table T-036.
  let currentSurfaceWatermarkUnlockHoldState = surfaceWatermarkUnlockHoldStateMachine.initial
  /** @purity non-pure */
  function moveWatermarkUnlockHold(next: SurfaceWatermarkUnlockHoldState): void {
    const wasHeld = currentSurfaceWatermarkUnlockHoldState.kind !== 'notHeld'
    const isHeld = next.kind !== 'notHeld'
    currentSurfaceWatermarkUnlockHoldState = next
    if (isHeld !== wasHeld) noteFieldEdit(isHeld ? 'began' : 'ended', WATERMARK_UNLOCK_ROW)
  }
  /** @purity non-pure */
  function watchWatermarkUnlock(surface: HTMLElement): void {
    // Why: focused here, not by the browser: the input seam prevents this pointerdown, and a
    // prevented pointerdown gives no focus.
    surface.addEventListener('pointerdown', /** @purity non-pure */ (event: Event) => {
      const field = watermarkUnlockEntry
      if (field === null) return
      if ((event as { target?: unknown }).target !== (field as unknown)) return
      if (typeof field.focus === 'function') field.focus()
    })
    surface.addEventListener('focusin', /** @purity non-pure */ (event: Event) => {
      const isOnEntry = watermarkUnlockEntry !== null && (event as { target?: unknown }).target === (watermarkUnlockEntry as unknown)
      moveWatermarkUnlockHold(isOnEntry ? WATERMARK_UNLOCK_HELD : surfaceWatermarkUnlockHoldStateMachine.initial)
    })
    surface.addEventListener('focusout', /** @purity non-pure */ () => {
      moveWatermarkUnlockHold(surfaceWatermarkUnlockHoldStateMachine.initial)
    })
    surface.addEventListener('input', /** @purity non-pure */ () => {
      if (currentSurfaceWatermarkUnlockHoldState.kind === 'unlockTakenBack') moveWatermarkUnlockHold(WATERMARK_UNLOCK_HELD)
    })
    surface.addEventListener('keydown', /** @purity non-pure */ (event: Event) => {
      const held = watermarkUnlockEntry
      if (held === null || currentSurfaceWatermarkUnlockHoldState.kind === 'notHeld') return
      if (!isFreshEscape(event)) return
      if (isPressTakenByStandingNotice(HOST_ESCAPE_KEY)) return
      if (currentSurfaceWatermarkUnlockHoldState.kind === 'unlockTakenBack') {
        releaseTakenBackWatermarkUnlock(held)
        return
      }
      held.value = ''
      moveWatermarkUnlockHold(WATERMARK_UNLOCK_TAKEN_BACK)
    })

    surface.addEventListener(HOST_KEY_RELEASE, /** @purity non-pure */ (event: Event) => {
      const held = watermarkUnlockEntry
      if (held === null || currentSurfaceWatermarkUnlockHoldState.kind !== 'unlockTakenBack') return
      if ((event as { key?: unknown }).key !== HOST_ESCAPE_KEY) return
      releaseTakenBackWatermarkUnlock(held)
    })
  }

  // Spec: IN-4, WS-2
  /** @purity non-pure */
  function releaseTakenBackWatermarkUnlock(held: TextEntryControl): void {
    if (watermarkUnlockEntry !== held || currentSurfaceWatermarkUnlockHoldState.kind !== 'unlockTakenBack') return
    if (typeof held.blur === 'function') held.blur()
    moveWatermarkUnlockHold(surfaceWatermarkUnlockHoldStateMachine.initial)
  }

  /** @purity semi-pure-mutable */
  function readFieldCommit(): FieldCommit | null {
    const held = fieldCommit
    fieldCommit = null
    if (held !== null) commitsHandedOut += 1
    return held
  }

  /** @purity semi-pure-mutable */
  function readFieldEditNotices(): readonly FieldEditNotice[] {
    return fieldEditNotices.splice(0)
  }

  return {
    typedControlsByTaskGroup,
    isFieldHeld: (): boolean => currentSurfacePanelFieldHoldState.kind !== 'idle',
    /** @purity semi-pure-mutable */
    isHeldTextUntouched: (): boolean => {
      const held = heldTextOf(currentSurfacePanelFieldHoldState)
      return held === null || held.control.value === held.valueAtFocus
    },
    panelKeyAfterCommits: (described: string): string =>
      `${described}${PANEL_KEY_SEPARATOR}${commitsHandedOut}`,
    isDocumentTitleOpen: (): boolean => currentSurfaceDocumentTitleFieldState.kind !== 'closed',
    /** @purity non-pure */
    holdDocumentTitle: (box: HTMLElement, shown: string): void => {
      documentTitleBox = box
      documentTitleShown = shown
    },
    /** @purity non-pure */
    holdWatermarkUnlock: (
      drawnModal: {
        readonly element: HTMLElement
        readonly watermarkUnlockEntry: TextEntryControl | null
      } | null,
    ): void => {
      watermarkUnlockEntry = drawnModal === null ? null : drawnModal.watermarkUnlockEntry
      if (drawnModal !== null && drawnModal.watermarkUnlockEntry !== null) {
        watchWatermarkUnlock(drawnModal.element)
      }
    },
    /** @purity non-pure */
    holdNoticeShowing: (isShowing: boolean): void => {
      isNoticeDrawn = isShowing
    },
    focusPropertyField,
    watchSurfaceFields: watchAlso,
    readWatermarkUnlockAnswer,
    readFieldCommit,
    readFieldEditNotices,
  }
}
