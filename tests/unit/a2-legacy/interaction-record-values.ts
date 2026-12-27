// File: AdvanceScreenSession: InteractionRecordValues: the interaction-record region of the session and its transitions.
// @unit      UF-124  (docs/spec/05-07-design.md, table T-075)
// @component AdvanceScreenSession, layer UseCase (table T-062)
// @purity    pure
// Generated region below the effect type: docs/spec/_source/state-machines.json. Do not edit by hand; npm run gen.

import type { Step } from '../../../src/use-case/advance-screen-session/session-step'

export type InteractionRecordValuesEffect =
  | { readonly type: Exclude<InteractionRecordValuesEffectName, 'raiseNotice'> }
  | { readonly type: 'raiseNotice'; readonly reason: 'RS-15' }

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
  | 'raiseNotice'

const interactionRecordingStateMachine: { readonly initial: InteractionRecordingState } = {
  initial: { kind: 'notRecording' },
}

const INTERACTION_RECORD_VALUES_INITIAL_AXES: InteractionRecordValuesAxes = {
  currentInteractionRecordingState: interactionRecordingStateMachine.initial,
}
// </generated>

type InteractionRecordStep = Step<InteractionRecordValues, InteractionRecordValuesEffect>

export const emptyInteractionRecordValues: InteractionRecordValues = { ...INTERACTION_RECORD_VALUES_INITIAL_AXES }

// Spec: IMPS-819
// Why: one entrance both begins and stops (FR-102, IC-76); the record's lines stay with the shell.
/** @purity pure */
function onInteractionRecordToggled(values: InteractionRecordValues): InteractionRecordStep {
  if (values.currentInteractionRecordingState.kind === 'notRecording') {
    return {
      state: { ...values, currentInteractionRecordingState: { kind: 'recordingInteractions' } },
      effects: [{ type: 'beginInteractionRecord' }],
    }
  }
  return {
    state: { ...values, currentInteractionRecordingState: INTERACTION_RECORD_VALUES_INITIAL_AXES.currentInteractionRecordingState },
    effects: [{ type: 'handInteractionRecordToClipboard' }],
  }
}

// Spec: T-295, FR-102, RS-15
// Why: the fault cell of either state (R4): the shell keeps the lines, so only the notice is told.
/** @purity pure */
function onInteractionRecordHandOutFailed(values: InteractionRecordValues): InteractionRecordStep {
  return { state: values, effects: [{ type: 'raiseNotice', reason: 'RS-15' }] }
}

const HANDLERS: {
  readonly [T in InteractionRecordValuesEvent['type']]: (values: InteractionRecordValues) => InteractionRecordStep
} = {
  interactionRecordToggled: onInteractionRecordToggled,
  interactionRecordHandOutFailed: onInteractionRecordHandOutFailed,
}

// Spec: SF-2, SF-8, T-295
/** @purity pure */
export function stepInteractionRecordValues(
  values: InteractionRecordValues,
  event: InteractionRecordValuesEvent,
): InteractionRecordStep {
  return HANDLERS[event.type](values)
}
