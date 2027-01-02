// File: DomInputSource: Reports the person's pointer, wheel and key input from the browser window.
// @unit      UF-50   (docs/spec/05-07-design.md, table T-075)
// @component DomInputSource, layer Framework (table T-062)
// @purity    non-pure
// @publishes table T-064 row PI-27

import { isControlOrCommandPressed } from '../../adapter/input-command-translator/input-command-translator'
import type {
  HumanInput,
  InputModifiers,
  InputSource,
  InputWatcher,
  PointerButton,
  PointerInput,
} from '../../adapter/input-command-translator/input-command-translator'

export interface PointerCaptureTarget {
  setPointerCapture(pointerId: number): void
  releasePointerCapture(pointerId: number): void
  hasPointerCapture(pointerId: number): boolean
}

export interface InputHost {
  addEventListener(
    type: string,
    listener: EventListenerOrEventListenerObject,
    options?: boolean | AddEventListenerOptions,
  ): void
  removeEventListener(
    type: string,
    listener: EventListenerOrEventListenerObject,
    options?: boolean | EventListenerOptions,
  ): void
  readonly innerWidth: number
  readonly innerHeight: number
}

const HOST_BUTTON = { left: 0, middle: 1, right: 2 } as const

const DELTA_IN_LINES = 1
const DELTA_IN_PAGES = 2

const HOST_ESCAPE = 'Escape'
const ESCAPE_KEY = 'Esc'

const SIGN_BY_CODE: Readonly<Record<string, string>> = {
  Equal: '+',
  NumpadAdd: '+',
  Minus: '-',
  NumpadSubtract: '-',
  Digit0: '0',
  Numpad0: '0',
}

const DOUBLE_CLICK_WITHIN_MS = 500
const DOUBLE_CLICK_WITHIN_PX = 4

const HOVER_BUTTON: PointerButton = 'left'
const HOVER_CLICK_COUNT = 0

interface Gesture {
  readonly pointerId: number
  readonly button: PointerButton
  readonly clickCount: number
  readonly isHeld: boolean
}

interface PreviousPress {
  readonly button: PointerButton
  readonly x: number
  readonly y: number
  readonly at: number
  readonly count: number
}

/** @purity pure */
function buttonOf(hostButton: number): PointerButton | null {
  if (hostButton === HOST_BUTTON.left) return 'left'
  if (hostButton === HOST_BUTTON.middle) return 'middle'
  if (hostButton === HOST_BUTTON.right) return 'right'
  return null
}

/** @purity pure */
function modifiersOf(event: {
  readonly ctrlKey: boolean
  readonly shiftKey: boolean
  readonly altKey: boolean
  readonly metaKey: boolean
}): InputModifiers {
  return { isCtrlPressed: event.ctrlKey, isShiftPressed: event.shiftKey, isAltPressed: event.altKey, isMetaPressed: event.metaKey }
}

// Spec: IF-2
// Why: the four pointer phases read the same fields off the event; only the phase, button and count differ.
/** @purity pure */
function pointerInputOf(
  phase: PointerInput['phase'],
  button: PointerButton,
  clickCount: number,
  pointer: Pick<MouseEvent, 'clientX' | 'clientY' | 'ctrlKey' | 'shiftKey' | 'altKey' | 'metaKey'>,
): PointerInput {
  const modifiers = modifiersOf(pointer)
  return { kind: 'pointer', phase, button, x: pointer.clientX, y: pointer.clientY, modifiers, clickCount }
}

/** @purity pure */
function keyOf(event: { readonly key: string; readonly code: string }): string {
  const physical = SIGN_BY_CODE[event.code]
  if (physical !== undefined) return physical
  if (event.key.length === 1) return event.key.toUpperCase()
  if (event.key === HOST_ESCAPE) return ESCAPE_KEY
  return event.key
}

// Spec: IN-4
// Why: an Esc held down spends one rung: only its first keydown is reported.
/** @purity pure */
function isHeldEscapeRepeat(event: { readonly key: string; readonly repeat: boolean }): boolean {
  return event.key === HOST_ESCAPE && event.repeat
}

const ANSWER_KEYS: ReadonlySet<string> = new Set(['y', 'n'])

// Spec: NT-7
// Why: a repeat would answer the question that took the place (DFC-4164); a modified key passes, as a held Ctrl+Y redoes.
/** @purity pure */
function isHeldAnswerRepeat(event: KeyboardEvent): boolean {
  return event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey && ANSWER_KEYS.has(event.key.toLowerCase())
}

// Spec: IN-4
// Why: an Esc during conversion stops the conversion; left to the browser, it spends no rung (CR-874).
/** @purity pure */
function isEscapeWhileComposing(event: { readonly key: string; readonly isComposing?: boolean }): boolean {
  return event.key === HOST_ESCAPE && event.isComposing === true
}

const HOST_TAB = 'Tab'

const BUTTON_PRESS_KEYS: ReadonlySet<string> = new Set(['Enter', ' '])

// Spec: IMPS-2370, IMPS-2371
/** @purity semi-pure-mutable */
function buttonPressedBy(event: KeyboardEvent): HTMLElement | null {
  const isPlain = !event.ctrlKey && !event.shiftKey && !event.altKey && !event.metaKey
  if (!isPlain || event.isComposing || !BUTTON_PRESS_KEYS.has(event.key)) return null
  const target = event.target as Partial<HTMLElement> | null
  return target?.tagName === 'BUTTON' ? (target as HTMLElement) : null
}

// Spec: IMPS-2373
// Why: a mouse press at a covered spot reaches the cover, so a covered button takes no press here either.
/** @purity semi-pure-mutable */
function pressPointOf(button: HTMLElement): { readonly clientX: number; readonly clientY: number } | null {
  const box = button.getBoundingClientRect()
  const point = { clientX: box.left + box.width / 2, clientY: box.top + box.height / 2 }
  const top = button.ownerDocument.elementFromPoint(point.clientX, point.clientY)
  return top !== null && button.contains(top) ? point : null
}

// Spec: IMPS-1517, IMPS-1518, IMPS-1519
/** @purity pure */
function pixelsPerUnit(deltaMode: number, pageSize: number): number {
  if (deltaMode === DELTA_IN_LINES) return NOT_STORED_WHEEL_UNITS['S-514']
  if (deltaMode === DELTA_IN_PAGES) return pageSize
  return 1
}

// Spec: IMPS-1517, IMPS-1518
/** @purity pure */
function unitsPerNotch(deltaMode: number): number {
  if (deltaMode === DELTA_IN_LINES) return NOT_STORED_WHEEL_UNITS['S-516']
  if (deltaMode === DELTA_IN_PAGES) return 1
  return NOT_STORED_WHEEL_UNITS['S-515']
}

// Spec: IMPS-1515
/** @purity pure */
function wheelTurn(
  event: { readonly deltaX: number; readonly deltaY: number; readonly deltaMode: number },
  pageWidth: number,
  pageHeight: number,
): { readonly notches: number; readonly scrollPx: { readonly x: number; readonly y: number } } {
  const turned = event.deltaY !== 0 ? event.deltaY : event.deltaX
  return {
    notches: turned / unitsPerNotch(event.deltaMode),
    scrollPx: {
      x: event.deltaX * pixelsPerUnit(event.deltaMode, pageWidth),
      y: event.deltaY * pixelsPerUnit(event.deltaMode, pageHeight),
    },
  }
}

/** @purity pure */
function wheelInputOf(wheel: WheelEvent, pageWidth: number, pageHeight: number): HumanInput {
  const turn = wheelTurn(wheel, pageWidth, pageHeight)
  return {
    kind: 'wheel',
    x: wheel.clientX,
    y: wheel.clientY,
    modifiers: modifiersOf(wheel),
    notches: turn.notches,
    scrollPx: turn.scrollPx,
  }
}

// Spec: MK-13
/** @purity pure */
function isSameRun(
  before: PreviousPress,
  button: PointerButton,
  pointer: { readonly clientX: number; readonly clientY: number; readonly timeStamp: number },
): boolean {
  if (before.button !== button) return false
  if (pointer.timeStamp - before.at > DOUBLE_CLICK_WITHIN_MS) return false
  if (Math.abs(pointer.clientX - before.x) > DOUBLE_CLICK_WITHIN_PX) return false
  return Math.abs(pointer.clientY - before.y) <= DOUBLE_CLICK_WITHIN_PX
}

// Trap: a window wheel listener is passive by default, and a passive preventDefault is ignored.
const MAY_STOP_DEFAULT: AddEventListenerOptions = { passive: false }
const NOTHING_TO_STOP: AddEventListenerOptions = { passive: true }
// Why: a list of the panel stops its own pointerdown on the way up; seen on the way down, no press is missed (IMPS-2370).
const BEFORE_ANY_STOP: AddEventListenerOptions = { passive: true, capture: true }

interface PointerTrackingHands {
  readonly isWatching: () => boolean
  readonly isBrowserDefaultStopped: (input: HumanInput) => boolean
  readonly pointerCaptureHolder: PointerCaptureTarget
  readonly report: (input: HumanInput) => void
  readonly deliver: (input: HumanInput, event: { preventDefault(): void }) => void
}

// Why: the one record the four pointer listeners share; unwatchInput drops it.
interface PointerTracking {
  readonly hands: PointerTrackingHands
  gesture: Gesture | null
  previousPress: PreviousPress | null
}

// Why: the caller names the holder; the browser shows the holder's cursor while it holds the pointer (DFC-3854).
/** @purity non-pure */
function holdPointer(holder: PointerCaptureTarget, pointerId: number): void {
  holder.setPointerCapture(pointerId)
}

/** @purity non-pure */
function releasePointer(holder: PointerCaptureTarget, pointerId: number): void {
  if (holder.hasPointerCapture(pointerId)) holder.releasePointerCapture(pointerId)
}

/** @purity non-pure */
function endGesture(state: PointerTracking, held: Gesture, pointerId: number): void {
  state.gesture = null
  if (held.isHeld) releasePointer(state.hands.pointerCaptureHolder, pointerId)
}

/** @purity non-pure */
function countPress(
  state: PointerTracking,
  button: PointerButton,
  pointer: { readonly clientX: number; readonly clientY: number; readonly timeStamp: number },
): number {
  const before = state.previousPress
  const count = before !== null && isSameRun(before, button, pointer) ? before.count + 1 : 1
  state.previousPress = {
    button,
    x: pointer.clientX,
    y: pointer.clientY,
    at: pointer.timeStamp,
    count,
  }
  return count
}

// Why: the attribute the drawn hyperlinks carry (SvgRenderer's HYPERLINK_ATTRIBUTE, the task group panel's names).
const HYPERLINK_ATTRIBUTE = 'data-grs-hyperlink'
const HYPERLINK_ICON = 'icon'
const WHEEL_BUTTON = 1

// Spec: IMPS-2031, HF-21
// Why: a press on the hyperlink mark is no press on the name label, and Ctrl or the wheel on a task group's
// name opens as the browser opens; neither is held, so the browser's own link takes the click.
/** @purity semi-pure-mutable */
function isPressLeftToTheBrowser(pointer: PointerEvent): boolean {
  const target = pointer.target as Partial<Element> | null
  const link = typeof target?.closest === 'function' ? target.closest(`[${HYPERLINK_ATTRIBUTE}]`) : null
  if (link === null || link === undefined) return false
  if (link.getAttribute(HYPERLINK_ATTRIBUTE) === HYPERLINK_ICON) return true
  return isControlOrCommandPressed(pointer.ctrlKey, pointer.metaKey) || pointer.button === WHEEL_BUTTON
}

/** @purity non-pure */
function onPointerDown(state: PointerTracking, event: Event): void {
  if (!state.hands.isWatching()) return
  const pointer = event as PointerEvent
  if (state.gesture !== null) return
  if (isPressLeftToTheBrowser(pointer)) return
  const button = buttonOf(pointer.button)
  if (button === null) return

  const input = pointerInputOf('down', button, countPress(state, button, pointer), pointer)
  const isHeld = state.hands.isBrowserDefaultStopped(input)
  if (isHeld) {
    pointer.preventDefault()
    holdPointer(state.hands.pointerCaptureHolder, pointer.pointerId)
  }
  state.gesture = { pointerId: pointer.pointerId, button, clickCount: input.clickCount, isHeld }
  state.hands.report(input)
}

/** @purity non-pure */
function onPointerMove(state: PointerTracking, event: Event): void {
  if (!state.hands.isWatching()) return
  const pointer = event as PointerEvent
  const held = state.gesture
  if (held !== null && held.pointerId !== pointer.pointerId) return
  const button = held === null ? HOVER_BUTTON : held.button
  state.hands.deliver(pointerInputOf('move', button, held === null ? HOVER_CLICK_COUNT : held.clickCount, pointer), pointer)
}

/** @purity non-pure */
function onPointerUp(state: PointerTracking, event: Event): void {
  if (!state.hands.isWatching()) return
  const pointer = event as PointerEvent
  const held = state.gesture
  if (held === null || held.pointerId !== pointer.pointerId) return
  if (buttonOf(pointer.button) !== held.button) return

  const input = pointerInputOf('up', held.button, held.clickCount, pointer)
  // Trap: cleared before reporting, so the watcher sees a settled gesture.
  endGesture(state, held, pointer.pointerId)
  state.hands.deliver(input, pointer)
}

// Spec: IN-1a
/** @purity non-pure */
function onPointerLost(state: PointerTracking, event: Event): void {
  if (!state.hands.isWatching()) return
  const pointer = event as PointerEvent
  const held = state.gesture
  if (held === null || held.pointerId !== pointer.pointerId) return
  endGesture(state, held, pointer.pointerId)
  state.hands.report(pointerInputOf('lost', held.button, held.clickCount, pointer))
}

/** @purity non-pure */
function forgetPointerTrackingOnUnwatch(state: PointerTracking): void {
  const held = state.gesture
  state.gesture = null
  state.previousPress = null
  if (held !== null && held.isHeld) releasePointer(state.hands.pointerCaptureHolder, held.pointerId)
}

// Why: the browser clicks a focused button by itself; that click, not the key, is the one press (IMPS-2372).
// Spec: IMPS-2370, IMPS-2374
interface TabbedButtonHands {
  // Why: the side that draws keeps the focus only on a button Tab reached, and the browser's focus ring does not tell one.
  readonly noteTabbed: (hasTabbed: boolean) => void
  // Why: an entry that acts on its own pointerdown never lets the press reach here; true when the button was one.
  readonly pressHeldButton: (button: HTMLElement) => boolean
}

const NO_BUTTON_HANDS: TabbedButtonHands = { noteTabbed: () => undefined, pressHeldButton: () => false }

interface TabbedButtonTracking {
  readonly hands: Pick<PointerTrackingHands, 'isWatching' | 'isBrowserDefaultStopped' | 'report'>
  // Why: a pointer press leaves the focus on a button, and the keys then mean what they meant before Tab.
  hasTabbed: boolean
  readonly buttons: TabbedButtonHands
  pressed: HTMLElement | null
  pointerAt: { readonly clientX: number; readonly clientY: number } | null
}

/** @purity non-pure */
function forgetTabbedButton(state: TabbedButtonTracking): void {
  state.hasTabbed = false
  state.pressed = null
  state.buttons.noteTabbed(false)
}

/** @purity non-pure */
function notePointerPlace(state: TabbedButtonTracking, event: Event): void {
  const { clientX, clientY } = event as PointerEvent
  state.pointerAt = { clientX, clientY }
}

// Spec: IMPS-2370, IMPS-2372, SK-19
/** @purity non-pure */
function spendKeyOnTabbedButton(state: TabbedButtonTracking, key: KeyboardEvent): boolean {
  if (key.key === HOST_TAB) {
    state.hasTabbed = true
    state.buttons.noteTabbed(true)
  }
  const button = state.hasTabbed ? buttonPressedBy(key) : null
  if (button === null) return false
  if (key.repeat) {
    key.preventDefault()
    return true
  }
  const input: HumanInput = { kind: 'key', key: keyOf(key), modifiers: modifiersOf(key), isOnTabbedButton: true }
  const isStopped = state.hands.isBrowserDefaultStopped(input)
  if (isStopped) key.preventDefault()
  state.pressed = isStopped ? null : button
  state.hands.report(input)
  return true
}

// Spec: IMPS-2370, IMPS-2372, IMPS-2373
/** @purity non-pure */
function pressTabbedButton(state: TabbedButtonTracking, event: Event): void {
  const button = state.pressed
  if (!state.hands.isWatching() || button === null || event.target !== button) return
  state.pressed = null
  const point = pressPointOf(button)
  if (point === null || state.buttons.pressHeldButton(button)) return
  const modifiers = event as MouseEvent
  const at = { ctrlKey: modifiers.ctrlKey, shiftKey: modifiers.shiftKey, altKey: modifiers.altKey, metaKey: modifiers.metaKey }
  state.hands.report(pointerInputOf('down', 'left', 1, { ...at, ...point }))
  state.hands.report(pointerInputOf('up', 'left', 1, { ...at, ...point }))
  // Why: the pointer never went to the button; its true place answers the hint and the cursors again.
  if (state.pointerAt !== null) state.hands.report(pointerInputOf('move', HOVER_BUTTON, HOVER_CLICK_COUNT, { ...at, ...state.pointerAt }))
}

// Spec: IF-2, PI-27
/** @purity non-pure */
export function domInputSource(
  host: InputHost,
  isBrowserDefaultStopped: (input: HumanInput) => boolean,
  pointerCaptureHolder: PointerCaptureTarget,
  buttons: TabbedButtonHands = NO_BUTTON_HANDS,
): InputSource {
  let watcher: InputWatcher | null = null

  /** @purity non-pure */
  function report(input: HumanInput): void {
    const receive = watcher
    if (receive !== null) receive(input)
  }

  // Spec: MK-10
  /** @purity non-pure */
  function deliver(input: HumanInput, event: { preventDefault(): void }): void {
    // Trap: asked before the watcher runs; Esc consumes a level, so later reads a changed screen.
    if (isBrowserDefaultStopped(input)) event.preventDefault()
    report(input)
  }

  const isWatching = /** @purity semi-pure-mutable */ (): boolean => watcher !== null
  const pointerTracking: PointerTracking = {
    hands: { isWatching, isBrowserDefaultStopped, pointerCaptureHolder, report, deliver },
    gesture: null,
    previousPress: null,
  }
  const tabbedButton: TabbedButtonTracking = { hands: pointerTracking.hands, hasTabbed: false, buttons, pressed: null, pointerAt: null }

  /** @purity non-pure */
  function onWheel(event: Event): void {
    if (watcher === null) return
    const wheel = event as WheelEvent
    deliver(wheelInputOf(wheel, host.innerWidth, host.innerHeight), wheel)
  }

  /** @purity non-pure */
  function onKeyDown(event: Event): void {
    if (watcher === null) return
    const key = event as KeyboardEvent
    if (isHeldEscapeRepeat(key) || isHeldAnswerRepeat(key) || isEscapeWhileComposing(key)) return
    if (spendKeyOnTabbedButton(tabbedButton, key)) return
    deliver({ kind: 'key', key: keyOf(key), modifiers: modifiersOf(key) }, key)
  }

  const listeners: readonly (readonly [
    string,
    (event: Event) => void,
    AddEventListenerOptions,
  ])[] = [
    ['pointerdown', /** @purity non-pure */ () => forgetTabbedButton(tabbedButton), BEFORE_ANY_STOP],
    ['pointerdown', /** @purity non-pure */ (event) => onPointerDown(pointerTracking, event), MAY_STOP_DEFAULT],
    ['pointermove', /** @purity non-pure */ (event) => {
      notePointerPlace(tabbedButton, event)
      onPointerMove(pointerTracking, event)
    }, MAY_STOP_DEFAULT],
    ['pointerup', /** @purity non-pure */ (event) => onPointerUp(pointerTracking, event), MAY_STOP_DEFAULT],
    ['pointercancel', /** @purity non-pure */ (event) => onPointerLost(pointerTracking, event), NOTHING_TO_STOP],
    ['lostpointercapture', /** @purity non-pure */ (event) => onPointerLost(pointerTracking, event), NOTHING_TO_STOP],
    ['wheel', onWheel, MAY_STOP_DEFAULT],
    ['keydown', onKeyDown, MAY_STOP_DEFAULT],
    ['click', /** @purity non-pure */ (event) => pressTabbedButton(tabbedButton, event), NOTHING_TO_STOP],
  ]

  return {
    /** @purity non-pure */
    watchInput(receive: InputWatcher): void {
      if (watcher === null) {
        for (const [type, listener, options] of listeners) {
          host.addEventListener(type, listener, options)
        }
      }
      watcher = receive
    },

    /** @purity non-pure */
    unwatchInput(): void {
      if (watcher === null) return
      watcher = null
      for (const [type, listener, options] of listeners) {
        host.removeEventListener(type, listener, options)
      }
      forgetPointerTrackingOnUnwatch(pointerTracking)
      forgetTabbedButton(tabbedButton)
    },
  }
}

interface KeyboardLock {
  lock(keyCodes: readonly string[]): Promise<void>
  unlock(): void
}

export interface EscapeKeyLock {
  lock(): void
  unlock(): void
}

// Spec: FR-071, IN-4, IN-4a, IMPS-816
// Why: without the lock the browser takes Esc before the page and leaves full screen ahead of every rung.
// A refusal or an absent Keyboard Lock is not told (FR-071): the browser then leaves full screen as before.
/** @purity pure */
export function escapeKeyLockOf(keyboard: unknown): EscapeKeyLock {
  const host = keyboard as Partial<KeyboardLock> | null | undefined
  const usable = typeof host?.lock === 'function' && typeof host.unlock === 'function' ? (host as KeyboardLock) : null
  return {
    /** @purity non-pure */
    lock(): void {
      try {
        void usable?.lock([HOST_ESCAPE]).catch(() => undefined)
      } catch {
        return
      }
    },
    /** @purity non-pure */
    unlock(): void {
      try {
        usable?.unlock()
      } catch {
        return
      }
    },
  }
}

// <generated -- do not edit by hand>
// Single source of truth:
//   docs/spec/_source/settings.json (table T-206)
// Rebuild: npm run gen   ||   npm run gen:check fails on drift.
// Spec: T-206
const NOT_STORED_WHEEL_UNITS: {
  readonly 'S-514': number
  readonly 'S-515': number
  readonly 'S-516': number
} = {
  'S-514': 40,
  'S-515': 100,
  'S-516': 3,
}
// </generated>
