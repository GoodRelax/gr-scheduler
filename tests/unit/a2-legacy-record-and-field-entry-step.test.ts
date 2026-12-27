// Unit tests: A2 commit 1 only -- the table-driven interaction-record and field-entry steps answer every case as the hand-written steps they replaced.

import { describe, expect, it } from 'vitest'

import {
  stepFieldEntryValues,
  type FieldEditState,
  type FieldEntryValues,
  type FieldEntryValuesEvent,
  type CreatedTaskNamingState,
} from '../../src/use-case/advance-screen-session/field-entry-values'
import {
  stepInteractionRecordValues,
  type InteractionRecordValues,
  type InteractionRecordValuesEvent,
} from '../../src/use-case/advance-screen-session/interaction-record-values'
import { NO_EFFECTS } from '../../src/use-case/advance-screen-session/session-step'
import { stepFieldEntryValues as legacyStepFieldEntryValues } from './a2-legacy/field-entry-values'
import { stepInteractionRecordValues as legacyStepInteractionRecordValues } from './a2-legacy/interaction-record-values'

// Spec: SF-12, SF-16, SF-18, T-295
describe('table-driven interaction-record step equals the hand-written step on every state x event', () => {
  const states: readonly InteractionRecordValues[] = [
    { currentInteractionRecordingState: { kind: 'notRecording' } },
    { currentInteractionRecordingState: { kind: 'recordingInteractions' } },
  ]
  const events: readonly InteractionRecordValuesEvent[] = [{ type: 'interactionRecordToggled' }, { type: 'interactionRecordHandOutFailed' }]
  const cases = states.flatMap((values) => events.map((event) => [values, event] as const))
  it.each(cases.map((c, at) => [at, c[0], c[1]] as const))('case %i', (_at, values, event) => {
    const legacy = legacyStepInteractionRecordValues(values, event)
    const table = stepInteractionRecordValues(values, event)
    expect(table.state).toEqual(legacy.state)
    expect(table.effects).toEqual(legacy.effects)
    if (legacy.state === values) expect(table.state).toBe(values)
    if (legacy.effects === NO_EFFECTS) expect(table.effects).toBe(NO_EFFECTS)
  })
})

const NAMINGS: readonly CreatedTaskNamingState[] = [
  { kind: 'idle' },
  { kind: 'namingCreatedTask', createdTaskUid: 7 },
  { kind: 'namingCreatedTask', createdTaskUid: 8 },
  { kind: 'createdNameEnded', createdTaskUid: 7 },
]
const EDITS: readonly FieldEditState[] = [
  { kind: 'idle' },
  { kind: 'fieldFocusWanted', fieldRow: 'PR-1' },
  { kind: 'fieldFocusWanted', fieldRow: 'PR-16' },
  { kind: 'editingField', fieldRow: 'PR-1' },
  { kind: 'editingField', fieldRow: 'PR-16' },
  { kind: 'editingField', fieldRow: 'AT-53' },
]
const ROWS = ['PR-1', 'AT-53', 'PR-16', 'U-27'] as const
const EVENTS: readonly FieldEntryValuesEvent[] = [
  ...ROWS.flatMap((fieldRow) => [
    { type: 'fieldFocusAsked', fieldRow },
    { type: 'fieldEditBegan', fieldRow },
    { type: 'fieldEditEnded', fieldRow },
  ] as const),
  { type: 'creationLanded', created: { kind: 'task', uid: 7 } },
  { type: 'creationLanded', created: { kind: 'task', uid: 9 } },
  { type: 'creationLanded', created: { kind: 'taskGroup', taskGroupId: 'group1' } },
  { type: 'fieldFocusWithdrawn' },
  { type: 'choiceMoved' },
]

// Spec: SF-12, SF-16, SF-18, T-292
describe('table-driven field-entry step equals the hand-written step on every state x event', () => {
  const cases = NAMINGS.flatMap((n) =>
    EDITS.flatMap((e) => EVENTS.map((event) => [{ currentCreatedTaskNamingState: n, currentFieldEditState: e }, event] as const)),
  )
  it.each(cases.map((c, at) => [at, c[0], c[1]] as const))('case %i', (_at, values: FieldEntryValues, event: FieldEntryValuesEvent) => {
    const legacy = legacyStepFieldEntryValues(values, event)
    const table = stepFieldEntryValues(values, event)
    expect(table.state).toEqual(legacy.state)
    expect(table.effects).toEqual(legacy.effects)
    if (legacy.state === values) expect(table.state).toBe(values)
    if (legacy.effects === NO_EFFECTS) expect(table.effects).toBe(NO_EFFECTS)
    for (const field of ['currentCreatedTaskNamingState', 'currentFieldEditState'] as const) {
      if (legacy.state[field] === values[field]) expect(table.state[field]).toBe(values[field])
    }
  })
})
