// Unit tests: P1 commit 1 only -- the table-driven stepGestureValues answers every case as the hand-written step it replaced.

import { describe, expect, it } from 'vitest'

import {
  emptyGestureValues,
  stepGestureValues,
  type GestureValues,
  type GestureValuesEffect,
  type GestureValuesEvent,
  type PointerPressState,
  type TaskGroupGrabState,
} from '../../src/use-case/advance-screen-session/gesture-values'
import { NO_EFFECTS, unchanged, type Step } from '../../src/use-case/advance-screen-session/session-step'

const NOT_PRESSED: PointerPressState = emptyGestureValues.currentPointerPressState
const NOT_GRABBED: TaskGroupGrabState = emptyGestureValues.currentTaskGroupGrabState

const GESTURE_VALUES_GUARDS = {
  isDocumentChangingPress: (event: Extract<GestureValuesEvent, { readonly type: 'pointerPressed' }>): boolean =>
    ((event.pressedOn == null) || (event.pressedOn?.kind === 'grab')) && !((['PTD-1', 'PTD-5'] as readonly unknown[]).includes(event.pressRow))
      || ((event.pressedOn != null) && !((['grab', 'scrollbarThumb'] as readonly unknown[]).includes(event.pressedOn?.kind))) && !((event.pressedOn?.kind === 'entry') && (['IC-12', 'IC-13', 'IC-14', 'IC-15'] as readonly unknown[]).includes(event.pressedOn?.entry)),
  isHeldOnRepeatingEntry: (values: GestureValues): boolean => {
    const pointerPressPressedOn =
      values.currentPointerPressState.kind === 'changingDocument' ? values.currentPointerPressState.pressedOn
      : values.currentPointerPressState.kind === 'viewingDocument' ? values.currentPointerPressState.pressedOn
      : null
    return pointerPressPressedOn?.kind === 'entry'
      && (['IC-12', 'IC-13', 'IC-14', 'IC-15'] as readonly unknown[]).includes(pointerPressPressedOn?.entry)
  },
  isOnPaletteBand: (values: GestureValues): boolean => {
    const pointerPressPressedOn =
      values.currentPointerPressState.kind === 'changingDocument' ? values.currentPointerPressState.pressedOn
      : values.currentPointerPressState.kind === 'viewingDocument' ? values.currentPointerPressState.pressedOn
      : null
    return pointerPressPressedOn?.kind === 'paletteBand'
  },
  isOnRepeatingEntry: (event: Extract<GestureValuesEvent, { readonly type: 'pointerPressed' }>): boolean =>
    event.pressedOn?.kind === 'entry'
      && (['IC-12', 'IC-13', 'IC-14', 'IC-15'] as readonly unknown[]).includes(event.pressedOn?.entry),
  isTaskGroupGrabStrip: (event: Extract<GestureValuesEvent, { readonly type: 'pointerPressed' }>): boolean =>
    event.pressedOn?.kind === 'taskGroupGrabStrip',
}


type GestureStep = Step<GestureValues, GestureValuesEffect>

type EventOf<T extends GestureValuesEvent['type']> = Extract<GestureValuesEvent, { readonly type: T }>


// Why: a machine the event leaves alone keeps its reference, and so does the region (SD-3, SF-3).
/** @purity pure */
function combined(
  values: GestureValues,
  press: PointerPressState,
  taskGroupGrab: TaskGroupGrabState,
  effects: readonly GestureValuesEffect[],
): GestureStep {
  if (press === values.currentPointerPressState && taskGroupGrab === values.currentTaskGroupGrabState) {
    return effects.length === 0 ? unchanged(values) : { state: values, effects }
  }
  return { state: { ...values, currentPointerPressState: press, currentTaskGroupGrabState: taskGroupGrab }, effects }
}

/** @purity pure */
function onPointerPressed(values: GestureValues, event: EventOf<'pointerPressed'>): GestureStep {
  const { currentPointerPressState: press, currentTaskGroupGrabState: taskGroupGrab } = values
  const carried = { pressRow: event.pressRow, pressedOn: event.pressedOn }
  const isChanging = GESTURE_VALUES_GUARDS.isDocumentChangingPress(event)
  const pressed: PointerPressState =
    press.kind !== 'notPressed' ? press : { kind: isChanging ? 'changingDocument' : 'viewingDocument', ...carried }
  const repeats = press.kind === 'notPressed' && !isChanging && GESTURE_VALUES_GUARDS.isOnRepeatingEntry(event)
  const effects: readonly GestureValuesEffect[] = repeats ? [{ type: 'startEntryRepeat' }] : NO_EFFECTS
  const isGrabbing = taskGroupGrab.kind === 'notGrabbed' && GESTURE_VALUES_GUARDS.isTaskGroupGrabStrip(event)
  const child = { kind: 'grabPressed' } as const
  const grabbed: TaskGroupGrabState = isGrabbing ? { kind: 'grabbed', child } : taskGroupGrab
  return combined(values, pressed, grabbed, effects)
}

// Why: releasing and interrupting end both machines alike (IN-1, IN-1a); only an interruption on
// the palette band asks for the corner back (FR-053).
/** @purity pure */
function ended(values: GestureValues, isInterrupted: boolean): GestureStep {
  const { currentPointerPressState: press, currentTaskGroupGrabState: taskGroupGrab } = values
  const restores = isInterrupted && GESTURE_VALUES_GUARDS.isOnPaletteBand(values)
  const effects: readonly GestureValuesEffect[] = restores ? [{ type: 'restorePaletteCorner' }] : NO_EFFECTS
  const released = press.kind === 'notPressed' ? press : NOT_PRESSED
  const ungrabbed = taskGroupGrab.kind === 'notGrabbed' ? taskGroupGrab : NOT_GRABBED
  return combined(values, released, ungrabbed, effects)
}

// Why: a carried grab finds no cell and keeps its reference until release (HF-15, S-208).
/** @purity pure */
function onTaskGroupGrabTravelPassed(values: GestureValues): GestureStep {
  if (values.currentTaskGroupGrabState.kind !== 'grabbed' || values.currentTaskGroupGrabState.child.kind !== 'grabPressed') return unchanged(values)
  const carrying: TaskGroupGrabState = { kind: 'grabbed', child: { kind: 'carrying' } }
  return combined(values, values.currentPointerPressState, carrying, NO_EFFECTS)
}

// Why: a tick that arrives after the press ended finds no cell, so the shell need not ask again.
/** @purity pure */
function onEntryRepeatTimeElapsed(values: GestureValues): GestureStep {
  const press = values.currentPointerPressState
  if (press.kind !== 'viewingDocument' || !GESTURE_VALUES_GUARDS.isHeldOnRepeatingEntry(values)) return unchanged(values)
  return { state: values, effects: [{ type: 'repeatHeldEntry' }] }
}

const HANDLERS: {
  readonly [T in GestureValuesEvent['type']]: (values: GestureValues, event: EventOf<T>) => GestureStep
} = {
  pointerPressed: onPointerPressed,
  pointerReleased: (values) => ended(values, false),
  pressInterrupted: (values) => ended(values, true),
  taskGroupGrabTravelPassed: onTaskGroupGrabTravelPassed,
  entryRepeatTimeElapsed: onEntryRepeatTimeElapsed,
}

/** @purity pure */
function legacyStepGestureValues(values: GestureValues, event: GestureValuesEvent): GestureStep {
  const handler = HANDLERS[event.type] as (values: GestureValues, event: GestureValuesEvent) => GestureStep
  return handler(values, event)
}


const PRESSED_ON = [
  null,
  { kind: 'grab', grabTaskGroup: 'GR-23', itemId: 'task1' },
  { kind: 'entry', entry: 'IC-12' },
  { kind: 'entry', entry: 'IC-17' },
  { kind: 'paletteBand' },
  { kind: 'panelBorder', panel: 'propertiesPanel' },
  { kind: 'taskGroupGrabStrip', taskGroupId: 'group1' },
  { kind: 'scrollbarThumb', axis: 'vertical' },
] as const
const PRESS_ROWS = ['PTD-7', 'PTD-1', 'PTD-2', 'PTD-3', 'PTD-4', 'PTD-4a', 'PTD-5'] as const

const PRESSES: readonly GestureValuesEvent[] = PRESS_ROWS.flatMap((pressRow) =>
  PRESSED_ON.map((pressedOn) => ({ type: 'pointerPressed', pressRow, pressedOn }) as GestureValuesEvent),
)
const EVENTS: readonly GestureValuesEvent[] = [
  ...PRESSES,
  { type: 'pointerReleased' },
  { type: 'pressInterrupted' },
  { type: 'taskGroupGrabTravelPassed' },
  { type: 'entryRepeatTimeElapsed' },
]
const POINTERS: readonly PointerPressState[] = [
  NOT_PRESSED,
  ...PRESSES.flatMap((press) =>
    press.type === 'pointerPressed'
      ? (['changingDocument', 'viewingDocument'] as const).map((kind) => ({ kind, pressRow: press.pressRow, pressedOn: press.pressedOn }))
      : [],
  ),
]
const GRABS: readonly TaskGroupGrabState[] = [
  NOT_GRABBED,
  { kind: 'grabbed', child: { kind: 'grabPressed' } },
  { kind: 'grabbed', child: { kind: 'carrying' } },
]

// Spec: SF-12, SF-16, SF-18, T-289
describe('table-driven gesture step equals the hand-written step on every state x event', () => {
  const cases = POINTERS.flatMap((p) => GRABS.flatMap((g) => EVENTS.map((e) => [{ currentPointerPressState: p, currentTaskGroupGrabState: g }, e] as const)))
  it.each(cases.map((c, at) => [at, c[0], c[1]] as const))('case %i', (_at, values: GestureValues, event: GestureValuesEvent) => {
    const legacy = legacyStepGestureValues(values, event)
    const table = stepGestureValues(values, event)
    expect(table.state).toEqual(legacy.state)
    expect(table.effects).toEqual(legacy.effects)
    if (legacy.state === values) expect(table.state).toBe(values)
    if (legacy.effects === NO_EFFECTS) expect(table.effects).toBe(NO_EFFECTS)
    for (const field of ['currentPointerPressState', 'currentTaskGroupGrabState'] as const) {
      if (legacy.state[field] === values[field]) expect(table.state[field]).toBe(values[field])
    }
  })
})
