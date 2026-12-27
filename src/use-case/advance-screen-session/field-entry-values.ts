// File: AdvanceScreenSession: FieldEntryValues: the naming and field-entry region of the session and its transitions.
// @unit      UF-121  (docs/spec/05-07-design.md, table T-075)
// @component AdvanceScreenSession, layer UseCase (table T-062)
// @purity    pure
// Generated region below the carried-value types: docs/spec/_source/state-machines.json. Do not edit by hand; npm run gen.

import { regionTable, stepByTable, type EffectBuilders, type Step } from '../step-by-table/step-by-table'

// Why: the rows asked for focus; an edited field may name any editable row (IF-9), so carried rows are strings.
export type FieldEntryFieldRow = 'PR-1' | 'AT-53' | 'PR-16' | 'PR-21' | 'PR-22' | 'U-27'

export interface FieldEntryCreatedTask {
  readonly kind: 'task'
  readonly uid: number
}

export interface FieldEntryCreatedRow {
  readonly kind: 'taskGroup'
  readonly taskGroupId: string
}

// Why: the translator's created again; UseCase may not read an Adapter type (table T-061).
export type FieldEntryCreated = FieldEntryCreatedTask | FieldEntryCreatedRow

export interface FieldEntryValuesStateCarried {
  readonly createdTaskUid: number
  readonly fieldRow: string
}

export interface FieldEntryValuesEventCarried {
  readonly fieldRow: string
  readonly created: FieldEntryCreated
}

interface FieldEntryValuesEffectPayloads {
  readonly bringCreatedTaskGroupIntoSight: { readonly taskGroupId: string }
}

export type FieldEntryValuesEffect = {
  readonly [N in FieldEntryValuesEffectName]: { readonly type: N } & FieldEntryValuesEffectPayloads[N]
}[FieldEntryValuesEffectName]

// <generated -- do not edit by hand>
// From docs/spec/_source/state-machines.json, region fieldEntry (table T-292).
// Rebuild: npm run gen (tools/generate_state_machine_types.py).

export type FieldEntryValuesKey =
  | 'fieldEntry'
  | 'createdTaskNamingStateMachine.idle'
  | 'createdTaskNamingStateMachine.namingCreatedTask'
  | 'createdTaskNamingStateMachine.createdNameEnded'
  | 'fieldEditStateMachine.idle'
  | 'fieldEditStateMachine.fieldFocusWanted'
  | 'fieldEditStateMachine.editingField'

export type CreatedTaskNamingState =
  | { readonly kind: 'idle' }
  | { readonly kind: 'namingCreatedTask'; readonly createdTaskUid: FieldEntryValuesStateCarried['createdTaskUid'] }
  | { readonly kind: 'createdNameEnded'; readonly createdTaskUid: FieldEntryValuesStateCarried['createdTaskUid'] }

export type FieldEditState =
  | { readonly kind: 'idle' }
  | { readonly kind: 'fieldFocusWanted'; readonly fieldRow: FieldEntryValuesStateCarried['fieldRow'] }
  | { readonly kind: 'editingField'; readonly fieldRow: FieldEntryValuesStateCarried['fieldRow'] }

export interface FieldEntryValues {
  readonly currentCreatedTaskNamingState: CreatedTaskNamingState
  readonly currentFieldEditState: FieldEditState
}

export type FieldEntryValuesAxes = Omit<FieldEntryValues, never>

export type FieldEntryValuesEvent =
  | { readonly type: 'fieldFocusAsked'; readonly fieldRow: FieldEntryValuesEventCarried['fieldRow'] }
  | { readonly type: 'creationApplied'; readonly created: FieldEntryValuesEventCarried['created'] }
  | { readonly type: 'fieldFocusWithdrawn' }
  | { readonly type: 'fieldEditBegan'; readonly fieldRow: FieldEntryValuesEventCarried['fieldRow'] }
  | { readonly type: 'fieldEditEnded'; readonly fieldRow: FieldEntryValuesEventCarried['fieldRow'] }
  | { readonly type: 'choiceMoved' }

export type FieldEntryValuesEffectName =
  | 'bringCreatedTaskGroupIntoSight'

export type FieldEntryValuesGuardName =
  | 'isCreatedTask'
  | 'isEditedField'
  | 'isNameField'

const createdTaskNamingStateMachine: { readonly initial: CreatedTaskNamingState } = {
  initial: { kind: 'idle' },
}

const fieldEditStateMachine: { readonly initial: FieldEditState } = {
  initial: { kind: 'idle' },
}

const FIELD_ENTRY_VALUES_INITIAL_AXES: FieldEntryValuesAxes = {
  currentCreatedTaskNamingState: createdTaskNamingStateMachine.initial,
  currentFieldEditState: fieldEditStateMachine.initial,
}

const FIELD_ENTRY_VALUES_GUARDS = {
  isCreatedTask: (event: Extract<FieldEntryValuesEvent, { readonly type: 'creationApplied' }>): boolean =>
    event.created?.kind === 'task',
  isEditedField: (values: FieldEntryValues, event: Extract<FieldEntryValuesEvent, { readonly type: 'fieldFocusAsked' | 'fieldEditEnded' }>): boolean => {
    const fieldEditFieldRow =
      values.currentFieldEditState.kind === 'fieldFocusWanted' ? values.currentFieldEditState.fieldRow
      : values.currentFieldEditState.kind === 'editingField' ? values.currentFieldEditState.fieldRow
      : null
    return (values.currentFieldEditState.kind === 'editingField') && (fieldEditFieldRow === event.fieldRow)
  },
  isNameField: (event: Extract<FieldEntryValuesEvent, { readonly type: 'fieldEditEnded' }>): boolean =>
    event.fieldRow === 'PR-1',
}

const REGION_TABLE = regionTable<FieldEntryValues, FieldEntryValuesEvent, FieldEntryValuesEffect, FieldEntryValuesGuardName, FieldEntryValuesTableParts>({
  machines: [
    {
      name: 'createdTaskNamingStateMachine',
      holder: 'currentCreatedTaskNamingState',
      states: {
        idle: {},
        namingCreatedTask: { carries: ['createdTaskUid'] },
        createdNameEnded: { carries: ['createdTaskUid'] },
      },
      cells: {
        creationApplied: {
          idle: [
            { guard: [{ name: 'isCreatedTask' }], to: 'namingCreatedTask' },
          ],
          namingCreatedTask: [
            { guard: [{ name: 'isCreatedTask' }], to: 'namingCreatedTask' },
          ],
          createdNameEnded: [
            { guard: [{ name: 'isCreatedTask' }], to: 'namingCreatedTask' },
          ],
        },
        fieldEditEnded: {
          namingCreatedTask: [
            { guard: [{ name: 'isNameField' }], to: 'createdNameEnded' },
          ],
        },
        fieldEditBegan: {
          createdNameEnded: [
            { to: 'namingCreatedTask' },
          ],
        },
        choiceMoved: {
          namingCreatedTask: [
            { to: 'idle' },
          ],
          createdNameEnded: [
            { to: 'idle' },
          ],
        },
      },
    },
    {
      name: 'fieldEditStateMachine',
      holder: 'currentFieldEditState',
      states: {
        idle: {},
        fieldFocusWanted: { carries: ['fieldRow'] },
        editingField: { carries: ['fieldRow'] },
      },
      cells: {
        fieldFocusAsked: {
          idle: [
            { to: 'fieldFocusWanted' },
          ],
          fieldFocusWanted: [
            { to: 'fieldFocusWanted' },
          ],
          editingField: [
            { guard: [{ name: 'isEditedField', not: true }], to: 'fieldFocusWanted' },
          ],
        },
        creationApplied: {
          idle: [
            { to: 'fieldFocusWanted' },
          ],
          fieldFocusWanted: [
            { to: 'fieldFocusWanted' },
          ],
          editingField: [
            { to: 'fieldFocusWanted' },
          ],
        },
        fieldEditBegan: {
          idle: [
            { to: 'editingField' },
          ],
          fieldFocusWanted: [
            { to: 'editingField' },
          ],
          editingField: [
            { to: 'editingField' },
          ],
        },
        fieldEditEnded: {
          editingField: [
            { guard: [{ name: 'isEditedField' }], to: 'idle' },
          ],
        },
        fieldFocusWithdrawn: {
          fieldFocusWanted: [
            { to: 'idle' },
          ],
        },
      },
    },
  ],
  root: {
    creationApplied: [
      { guard: [{ name: 'isCreatedTask', not: true }], effect: 'bringCreatedTaskGroupIntoSight' },
    ],
  },
  guards: {
    isCreatedTask: (_values, event) => FIELD_ENTRY_VALUES_GUARDS.isCreatedTask(event as Extract<FieldEntryValuesEvent, { readonly type: 'creationApplied' }>),
    isEditedField: (values, event) => FIELD_ENTRY_VALUES_GUARDS.isEditedField(values, event as Extract<FieldEntryValuesEvent, { readonly type: 'fieldFocusAsked' | 'fieldEditEnded' }>),
    isNameField: (_values, event) => FIELD_ENTRY_VALUES_GUARDS.isNameField(event as Extract<FieldEntryValuesEvent, { readonly type: 'fieldEditEnded' }>),
  },
})

type FieldEntryValuesTableParts = {
  readonly carried: {
    readonly 'createdTaskNamingStateMachine.namingCreatedTask': (values: FieldEntryValues, event: Extract<FieldEntryValuesEvent, { readonly type: 'creationApplied' | 'fieldEditBegan' }>) => Pick<FieldEntryValuesStateCarried, 'createdTaskUid'>
    readonly 'fieldEditStateMachine.fieldFocusWanted': (values: FieldEntryValues, event: Extract<FieldEntryValuesEvent, { readonly type: 'fieldFocusAsked' | 'creationApplied' }>) => Pick<FieldEntryValuesStateCarried, 'fieldRow'>
  }
  readonly effects: EffectBuilders<FieldEntryValues, FieldEntryValuesEvent, FieldEntryValuesEffect, {
    readonly bringCreatedTaskGroupIntoSight: 'creationApplied'
  }>
  readonly root: Record<never, never>
}
// </generated>

type FieldEntryStep = Step<FieldEntryValues, FieldEntryValuesEffect>

export const emptyFieldEntryValues: FieldEntryValues = { ...FIELD_ENTRY_VALUES_INITIAL_AXES }

const TASK_NAME_FIELD_ROW: FieldEntryFieldRow = 'PR-1'

const TASK_GROUP_NAME_FIELD_TASK_GROUP: FieldEntryFieldRow = 'AT-53'

// Why: the table writes what an event or the source state already holds; these parts write only the values it cannot.
// Why: an added task group leaves the naming scene as it is, as today's shell does (CR-480 decision 9).
const FIELD_ENTRY_PARTS: FieldEntryValuesTableParts = {
  carried: {
    // Why: a landed task names its own uid; an edit begun again keeps the uid of the name that ended.
    /** @purity pure */
    'createdTaskNamingStateMachine.namingCreatedTask': (values, event) => {
      const naming = values.currentCreatedTaskNamingState
      if (event.type === 'creationApplied') return { createdTaskUid: (event.created as FieldEntryCreatedTask).uid }
      // Why: idle never reaches this cell (fieldEditBegan has a row only from createdNameEnded); the 0 only satisfies the type.
      return { createdTaskUid: naming.kind === 'idle' ? 0 : naming.createdTaskUid }
    },
    // Why: a landed creation asks for the name field of what it made; a focus asked names its own row.
    /** @purity pure */
    'fieldEditStateMachine.fieldFocusWanted': (_values, event) => {
      if (event.type === 'fieldFocusAsked') return { fieldRow: event.fieldRow }
      return { fieldRow: event.created.kind === 'task' ? TASK_NAME_FIELD_ROW : TASK_GROUP_NAME_FIELD_TASK_GROUP }
    },
  },
  effects: {
    bringCreatedTaskGroupIntoSight: (_values, event) => ({
      type: 'bringCreatedTaskGroupIntoSight',
      taskGroupId: (event.created as FieldEntryCreatedRow).taskGroupId,
    }),
  },
  root: {},
}

// Spec: SF-2, SF-8, SF-12, T-292
/** @purity pure */
export function stepFieldEntryValues(values: FieldEntryValues, event: FieldEntryValuesEvent): FieldEntryStep {
  return stepByTable(REGION_TABLE, FIELD_ENTRY_PARTS, values, event)
}
