// File: AdvanceScreenSession: GestureValues: the gesture region; its next state is the cell stepByTable picks in REGION_TABLE.
// @unit      UF-88   (docs/spec/05-07-design.md, table T-075)
// @component AdvanceScreenSession, layer UseCase (table T-062)
// @purity    pure
// Generated region below the carried-value types: docs/spec/_source/state-machines.json. Do not edit by hand; npm run gen.
// It holds REGION_TABLE, every cell of table T-289; to change a transition, edit the manuscript, never this file.
// What the table cannot say is written by hand in GESTURE_PARTS, whose shape GestureValuesTableParts fixes.

import type { Step } from './session-step'
import { regionTable, stepByTable, type EffectBuilders } from './step-by-table'

// Why: the translator's PressRow again; UseCase may not read an Adapter type (table T-061).
export type GesturePressRow = 'PTD-7' | 'PTD-1' | 'PTD-2' | 'PTD-3' | 'PTD-4' | 'PTD-4a' | 'PTD-5'

// Why: what was pressed, never where -- a point is a frame value (SF-5).
export type PressedOn =
  | { readonly kind: 'grab'; readonly grabTaskGroup: string; readonly itemId: string }
  | { readonly kind: 'entry'; readonly entry: string }
  | { readonly kind: 'paletteBand' }
  | { readonly kind: 'panelBorder'; readonly panel: 'taskGroupPanel' | 'propertiesPanel' }
  | { readonly kind: 'taskGroupGrabStrip'; readonly taskGroupId: string }
  | { readonly kind: 'scrollbarThumb'; readonly axis: 'horizontal' | 'vertical' }
  | { readonly kind: 'otherPart'; readonly part: string }

export interface GestureValuesStateCarried {
  readonly pressRow: GesturePressRow
  readonly pressedOn: PressedOn | null
}

export interface GestureValuesEventCarried {
  readonly pressRow: GesturePressRow
  readonly pressedOn: PressedOn | null
}

export type GestureValuesEffect = { readonly type: GestureValuesEffectName }

// <generated -- do not edit by hand>
// From docs/spec/_source/state-machines.json, region gesture (table T-289).
// Rebuild: npm run gen (tools/generate_state_machine_types.py).

export type GestureValuesKey =
  | 'gesture'
  | 'pointerPressStateMachine.notPressed'
  | 'pointerPressStateMachine.changingDocument'
  | 'pointerPressStateMachine.viewingDocument'
  | 'taskGroupGrabStateMachine.notGrabbed'
  | 'taskGroupGrabStateMachine.grabbed'
  | 'taskGroupGrabStateMachine.grabbed.grabPressed'
  | 'taskGroupGrabStateMachine.grabbed.carrying'

export type TaskGroupGrabGrabbedState =
  | { readonly kind: 'grabPressed' }
  | { readonly kind: 'carrying' }

export type PointerPressState =
  | { readonly kind: 'notPressed' }
  | { readonly kind: 'changingDocument'; readonly pressRow: GestureValuesStateCarried['pressRow']; readonly pressedOn: GestureValuesStateCarried['pressedOn'] }
  | { readonly kind: 'viewingDocument'; readonly pressRow: GestureValuesStateCarried['pressRow']; readonly pressedOn: GestureValuesStateCarried['pressedOn'] }

export type TaskGroupGrabState =
  | { readonly kind: 'notGrabbed' }
  | { readonly kind: 'grabbed'; readonly child: TaskGroupGrabGrabbedState }

export interface GestureValues {
  readonly currentPointerPressState: PointerPressState
  readonly currentTaskGroupGrabState: TaskGroupGrabState
}

export type GestureValuesAxes = Omit<GestureValues, never>

export type GestureValuesEvent =
  | { readonly type: 'pointerPressed'; readonly pressRow: GestureValuesEventCarried['pressRow']; readonly pressedOn: GestureValuesEventCarried['pressedOn'] }
  | { readonly type: 'pointerReleased' }
  | { readonly type: 'pressInterrupted' }
  | { readonly type: 'taskGroupGrabTravelPassed' }
  | { readonly type: 'entryRepeatTimeElapsed' }

export type GestureValuesEffectName =
  | 'startEntryRepeat'
  | 'restorePaletteCorner'
  | 'repeatHeldEntry'

export type GestureValuesGuardName =
  | 'isDocumentChangingPress'
  | 'isHeldOnRepeatingEntry'
  | 'isOnPaletteBand'
  | 'isOnRepeatingEntry'
  | 'isTaskGroupGrabStrip'

const pointerPressStateMachine: { readonly initial: PointerPressState } = {
  initial: { kind: 'notPressed' },
}

const taskGroupGrabStateMachine: { readonly initial: TaskGroupGrabState } = {
  initial: { kind: 'notGrabbed' },
}

const GESTURE_VALUES_INITIAL_AXES: GestureValuesAxes = {
  currentPointerPressState: pointerPressStateMachine.initial,
  currentTaskGroupGrabState: taskGroupGrabStateMachine.initial,
}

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

const REGION_TABLE = regionTable<GestureValues, GestureValuesEvent, GestureValuesEffect, GestureValuesGuardName, GestureValuesTableParts>({
  machines: [
    {
      name: 'pointerPressStateMachine',
      holder: 'currentPointerPressState',
      states: {
        notPressed: {},
        changingDocument: { carries: ['pressRow', 'pressedOn'] },
        viewingDocument: { carries: ['pressRow', 'pressedOn'] },
      },
      cells: {
        pointerPressed: {
          notPressed: [
            { guard: [{ name: 'isDocumentChangingPress' }], to: 'changingDocument' },
            { guard: [{ name: 'isDocumentChangingPress', not: true }, { name: 'isOnRepeatingEntry' }], to: 'viewingDocument', effect: 'startEntryRepeat' },
            { guard: [{ name: 'isDocumentChangingPress', not: true }, { name: 'isOnRepeatingEntry', not: true }], to: 'viewingDocument' },
          ],
        },
        pointerReleased: {
          changingDocument: [
            { to: 'notPressed' },
          ],
          viewingDocument: [
            { to: 'notPressed' },
          ],
        },
        pressInterrupted: {
          changingDocument: [
            { guard: [{ name: 'isOnPaletteBand' }], to: 'notPressed', effect: 'restorePaletteCorner' },
            { guard: [{ name: 'isOnPaletteBand', not: true }], to: 'notPressed' },
          ],
          viewingDocument: [
            { guard: [{ name: 'isOnPaletteBand' }], to: 'notPressed', effect: 'restorePaletteCorner' },
            { guard: [{ name: 'isOnPaletteBand', not: true }], to: 'notPressed' },
          ],
        },
        entryRepeatTimeElapsed: {
          viewingDocument: [
            { guard: [{ name: 'isHeldOnRepeatingEntry' }], to: 'viewingDocument', effect: 'repeatHeldEntry' },
          ],
        },
      },
    },
    {
      name: 'taskGroupGrabStateMachine',
      holder: 'currentTaskGroupGrabState',
      states: {
        notGrabbed: {},
        grabbed: { initialChild: 'grabPressed' },
        'grabbed.grabPressed': {},
        'grabbed.carrying': {},
      },
      cells: {
        pointerPressed: {
          notGrabbed: [
            { guard: [{ name: 'isTaskGroupGrabStrip' }], to: 'grabbed' },
          ],
        },
        pointerReleased: {
          grabbed: [
            { to: 'notGrabbed' },
          ],
        },
        pressInterrupted: {
          grabbed: [
            { to: 'notGrabbed' },
          ],
        },
        taskGroupGrabTravelPassed: {
          'grabbed.grabPressed': [
            { to: 'grabbed.carrying' },
          ],
        },
      },
    },
  ],
  root: {},
  guards: {
    isDocumentChangingPress: (_values, event) => GESTURE_VALUES_GUARDS.isDocumentChangingPress(event as Extract<GestureValuesEvent, { readonly type: 'pointerPressed' }>),
    isHeldOnRepeatingEntry: (values, _event) => GESTURE_VALUES_GUARDS.isHeldOnRepeatingEntry(values),
    isOnPaletteBand: (values, _event) => GESTURE_VALUES_GUARDS.isOnPaletteBand(values),
    isOnRepeatingEntry: (_values, event) => GESTURE_VALUES_GUARDS.isOnRepeatingEntry(event as Extract<GestureValuesEvent, { readonly type: 'pointerPressed' }>),
    isTaskGroupGrabStrip: (_values, event) => GESTURE_VALUES_GUARDS.isTaskGroupGrabStrip(event as Extract<GestureValuesEvent, { readonly type: 'pointerPressed' }>),
  },
})

type GestureValuesTableParts = {
  readonly carried: Record<never, never>
  readonly effects: EffectBuilders<GestureValues, GestureValuesEvent, GestureValuesEffect, {
    readonly startEntryRepeat: 'pointerPressed'
    readonly restorePaletteCorner: 'pressInterrupted'
    readonly repeatHeldEntry: 'entryRepeatTimeElapsed'
  }>
  readonly root: Record<never, never>
}
// </generated>

type GestureStep = Step<GestureValues, GestureValuesEffect>

export const emptyGestureValues: GestureValues = { ...GESTURE_VALUES_INITIAL_AXES }

// Why: each effect is its bare name, pointerPressed carries every value the states hold, and the region has no root value.
const GESTURE_PARTS: GestureValuesTableParts = { carried: {}, effects: {}, root: {} }

// Spec: SF-2, SF-8, SF-12, T-289
/** @purity pure */
export function stepGestureValues(values: GestureValues, event: GestureValuesEvent): GestureStep {
  return stepByTable(REGION_TABLE, GESTURE_PARTS, values, event)
}
