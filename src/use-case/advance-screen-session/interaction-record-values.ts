// File: AdvanceScreenSession: InteractionRecordValues: the interaction-record region of the session and its transitions.
// @unit      UF-124  (docs/spec/05-07-design.md, table T-075)
// @component AdvanceScreenSession, layer UseCase (table T-062)
// @purity    pure
// Generated region below the effect type: docs/spec/_source/state-machines.json. Do not edit by hand; npm run gen.

import { regionTable, stepByTable, type EffectBuilders, type Step } from '../step-by-table/step-by-table'

export type InteractionRecordValuesEffect =
  | { readonly type: Exclude<InteractionRecordValuesEffectName, 'raiseNotification'> }
  | { readonly type: 'raiseNotification'; readonly reason: 'RS-15' }

// <generated -- do not edit by hand>
// From docs/spec/_source/state-machines.json, region interactionRecord (table T-295).
// Rebuild: npm run gen (tools/generate_state_machine_types.py).

export type InteractionRecordValuesKey =
  | 'interactionRecord'
  | 'interactionRecordingStateMachine.notRecording'
  | 'interactionRecordingStateMachine.recordingInteractions'

export type InteractionRecordingState =
  | { readonly kind: 'notRecording' }
  | { readonly kind: 'recordingInteractions' }

export interface InteractionRecordValues {
  readonly currentInteractionRecordingState: InteractionRecordingState
}

export type InteractionRecordValuesAxes = Omit<InteractionRecordValues, never>

export type InteractionRecordValuesEvent =
  | { readonly type: 'interactionRecordToggled' }
  | { readonly type: 'interactionRecordHandOutFailed' }

export type InteractionRecordValuesEffectName =
  | 'beginInteractionRecord'
  | 'handInteractionRecordToClipboard'
  | 'raiseNotification'

const interactionRecordingStateMachine: { readonly initial: InteractionRecordingState } = {
  initial: { kind: 'notRecording' },
}

const INTERACTION_RECORD_VALUES_INITIAL_AXES: InteractionRecordValuesAxes = {
  currentInteractionRecordingState: interactionRecordingStateMachine.initial,
}

const REGION_TABLE = regionTable<InteractionRecordValues, InteractionRecordValuesEvent, InteractionRecordValuesEffect, never, InteractionRecordValuesTableParts>({
  machines: [
    {
      name: 'interactionRecordingStateMachine',
      holder: 'currentInteractionRecordingState',
      states: {
        notRecording: {},
        recordingInteractions: {},
      },
      cells: {
        interactionRecordToggled: {
          notRecording: [
            { to: 'recordingInteractions', effect: 'beginInteractionRecord' },
          ],
          recordingInteractions: [
            { to: 'notRecording', effect: 'handInteractionRecordToClipboard' },
          ],
        },
        interactionRecordHandOutFailed: {
          notRecording: [
            { to: 'notRecording', effect: { type: 'raiseNotification', reason: 'RS-15' } },
          ],
          recordingInteractions: [
            { to: 'recordingInteractions', effect: { type: 'raiseNotification', reason: 'RS-15' } },
          ],
        },
      },
    },
  ],
  root: {},
  guards: {},
})

type InteractionRecordValuesTableParts = {
  readonly carried: Record<never, never>
  readonly effects: EffectBuilders<InteractionRecordValues, InteractionRecordValuesEvent, InteractionRecordValuesEffect, {
    readonly beginInteractionRecord: 'interactionRecordToggled'
    readonly handInteractionRecordToClipboard: 'interactionRecordToggled'
  }>
  readonly root: Record<never, never>
}
// </generated>

type InteractionRecordStep = Step<InteractionRecordValues, InteractionRecordValuesEffect>

export const emptyInteractionRecordValues: InteractionRecordValues = { ...INTERACTION_RECORD_VALUES_INITIAL_AXES }

// Why: both transitions are cells of the table; the one toggle begins and stops (FR-102, IC-76), the hand-out fault
// raises RS-15 (the table holds its fixed reason), and the record's lines stay with the shell.
const INTERACTION_RECORD_PARTS: InteractionRecordValuesTableParts = { carried: {}, effects: {}, root: {} }

// Spec: SF-2, SF-8, SF-12, T-295, IMPS-819
/** @purity pure */
export function stepInteractionRecordValues(
  values: InteractionRecordValues,
  event: InteractionRecordValuesEvent,
): InteractionRecordStep {
  return stepByTable(REGION_TABLE, INTERACTION_RECORD_PARTS, values, event)
}
