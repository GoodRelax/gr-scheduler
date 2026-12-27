// File: AdvanceScreenSession: SelectionValues: the selection region of the session and its transitions.
// @unit      UF-122  (docs/spec/05-07-design.md, table T-075)
// @component AdvanceScreenSession, layer UseCase (table T-062)
// @purity    pure
// Generated region below the carried-value types: docs/spec/_source/state-machines.json. Do not edit by hand; npm run gen.

import type { EscapeTarget } from '../../entity/document-model/screen-state/screen-state'
import {
  emptySelection,
  selectionWith,
  type Selection,
} from '../../entity/document-model/selection/selection'
import { NO_EFFECTS, unchanged, type Step } from '../step-by-table/step-by-table'

export interface SelectionCopiedTask {
  readonly kind: 'task'
  readonly uids: readonly number[]
}

export interface SelectionCopiedTaskGroup {
  readonly kind: 'taskGroup'
  readonly taskGroupId: string
}

export type SelectionCopied = SelectionCopiedTask | SelectionCopiedTaskGroup

export interface SelectionValuesStateCarried {
  readonly chosenTaskGroups: readonly string[]
  readonly chosenResources: readonly number[]
  // Why: null is nothing copied yet; a paste then refuses (RS-27).
  readonly copiedForPaste: SelectionCopied | null
  readonly selectedObjects: Selection
}

export interface SelectionValuesEventCarried {
  readonly pickedObjects: Selection
  readonly rung: EscapeTarget
  readonly remainingObjects: Selection
  readonly createdTaskUid: number
  readonly createdCommentBoxId: string
  readonly chosenTaskGroups: readonly string[]
  readonly createdTaskGroupId: string
  readonly chosenResources: readonly number[]
  readonly copiedForPaste: SelectionCopied
}

export type SelectionValuesEffect = never

// <generated -- do not edit by hand>
// From docs/spec/_source/state-machines.json, region selection (table T-293).
// Rebuild: npm run gen (tools/generate_state_machine_types.py).

export type SelectionValuesKey =
  | 'selection'
  | 'selectionStateMachine.nothingSelected'
  | 'selectionStateMachine.objectsSelected'

export type SelectionState =
  | { readonly kind: 'nothingSelected' }
  | { readonly kind: 'objectsSelected'; readonly selectedObjects: SelectionValuesStateCarried['selectedObjects'] }

export interface SelectionValues {
  readonly chosenTaskGroups: SelectionValuesStateCarried['chosenTaskGroups']
  readonly chosenResources: SelectionValuesStateCarried['chosenResources']
  readonly copiedForPaste: SelectionValuesStateCarried['copiedForPaste']
  readonly currentSelectionState: SelectionState
}

export type SelectionValuesAxes = Omit<SelectionValues, 'chosenTaskGroups' | 'chosenResources' | 'copiedForPaste'>

export type SelectionValuesEvent =
  | { readonly type: 'objectsPicked'; readonly pickedObjects: SelectionValuesEventCarried['pickedObjects'] }
  | { readonly type: 'emptyAreaClicked' }
  | { readonly type: 'selectionEscapePressed'; readonly rung: SelectionValuesEventCarried['rung'] }
  | { readonly type: 'selectionSettleKeyPressed' }
  | { readonly type: 'selectionCleared' }
  | { readonly type: 'selectionPruned'; readonly remainingObjects: SelectionValuesEventCarried['remainingObjects']; readonly chosenTaskGroups: SelectionValuesEventCarried['chosenTaskGroups'] }
  | { readonly type: 'createdTaskSelected'; readonly createdTaskUid: SelectionValuesEventCarried['createdTaskUid'] }
  | { readonly type: 'createdCommentBoxSelected'; readonly createdCommentBoxId: SelectionValuesEventCarried['createdCommentBoxId'] }
  | { readonly type: 'taskGroupsPicked'; readonly chosenTaskGroups: SelectionValuesEventCarried['chosenTaskGroups'] }
  | { readonly type: 'createdTaskGroupSelected'; readonly createdTaskGroupId: SelectionValuesEventCarried['createdTaskGroupId'] }
  | { readonly type: 'resourcesPicked'; readonly chosenResources: SelectionValuesEventCarried['chosenResources'] }
  | { readonly type: 'copyTaken'; readonly copiedForPaste: SelectionValuesEventCarried['copiedForPaste'] }

export type SelectionValuesEffectName = never

export type SelectionValuesGuardName =
  | 'hasPickedObjects'
  | 'hasRemainingObjects'
  | 'isRungSelection'
  | 'hasChosenTaskGroups'

const selectionStateMachine: { readonly initial: SelectionState } = {
  initial: { kind: 'nothingSelected' },
}

const SELECTION_VALUES_INITIAL_AXES: SelectionValuesAxes = {
  currentSelectionState: selectionStateMachine.initial,
}

const SELECTION_VALUES_GUARDS = {
  hasPickedObjects: (event: Extract<SelectionValuesEvent, { readonly type: 'objectsPicked' }>): boolean =>
    (event.pickedObjects?.items?.length ?? NaN) > 0,
  hasRemainingObjects: (event: Extract<SelectionValuesEvent, { readonly type: 'selectionPruned' }>): boolean =>
    (event.remainingObjects?.items?.length ?? NaN) > 0,
  isRungSelection: (event: Extract<SelectionValuesEvent, { readonly type: 'selectionEscapePressed' }>): boolean =>
    event.rung === 'selection',
  hasChosenTaskGroups: (event: Extract<SelectionValuesEvent, { readonly type: 'taskGroupsPicked' }>): boolean =>
    (event.chosenTaskGroups?.length ?? NaN) > 0,
}
// </generated>

type SelectionStep = Step<SelectionValues, SelectionValuesEffect>

type EventOf<T extends SelectionValuesEvent['type']> = Extract<SelectionValuesEvent, { readonly type: T }>

const NOTHING_SELECTED = SELECTION_VALUES_INITIAL_AXES.currentSelectionState

const NO_CHOSEN_TASK_GROUPS: readonly string[] = []

const NO_CHOSEN_RESOURCES: readonly number[] = []

export const emptySelectionValues: SelectionValues = {
  ...SELECTION_VALUES_INITIAL_AXES,
  chosenTaskGroups: NO_CHOSEN_TASK_GROUPS,
  chosenResources: NO_CHOSEN_RESOURCES,
  copiedForPaste: null,
}

/** @purity pure */
function isSameObject(a: Selection['items'][number], b: Selection['items'][number]): boolean {
  const left: Readonly<Record<string, unknown>> = a
  const right: Readonly<Record<string, unknown>> = b
  const fields = Object.keys(left)
  return fields.length === Object.keys(right).length && fields.every((field) => left[field] === right[field])
}

/** @purity pure */
function isSameSelection(a: Selection, b: Selection): boolean {
  if (a === b) return true
  if (a.isOrdered !== b.isOrdered || a.items.length !== b.items.length) return false
  return a.items.every(/** @purity pure */ (item, index) => {
    const other = b.items[index]
    return other !== undefined && isSameObject(item, other)
  })
}

/** @purity pure */
function isSameList<T>(a: readonly T[], b: readonly T[]): boolean {
  return a.length === b.length && a.every((one, index) => one === b[index])
}

/** @purity pure */
function isSameCopy(a: SelectionCopied | null, b: SelectionCopied): boolean {
  if (a === null || a.kind !== b.kind) return false
  if (a.kind === 'task') return isSameList(a.uids, (b as SelectionCopiedTask).uids)
  return a.taskGroupId === (b as SelectionCopiedTaskGroup).taskGroupId
}

// Why: rewriting a carried value with the one it already holds changes nothing (SF-3, SD-3).
/** @purity pure */
function selected(values: SelectionValues, objects: Selection): SelectionStep {
  const current = values.currentSelectionState
  if (current.kind === 'objectsSelected' && isSameSelection(current.selectedObjects, objects)) {
    return unchanged(values)
  }
  const currentSelectionState: SelectionState = { kind: 'objectsSelected', selectedObjects: objects }
  return { state: { ...values, currentSelectionState }, effects: NO_EFFECTS }
}

/** @purity pure */
function deselected(values: SelectionValues): SelectionStep {
  if (values.currentSelectionState.kind === 'nothingSelected') return unchanged(values)
  return { state: { ...values, currentSelectionState: NOTHING_SELECTED }, effects: NO_EFFECTS }
}

// Why: the root's chosenTaskGroups moves in the same step as the machine; neither moving keeps the reference (SF-3, FR-085).
/** @purity pure */
function withTaskGroupsAlso(step: SelectionStep, chosenTaskGroups: readonly string[]): SelectionStep {
  if (isSameList(step.state.chosenTaskGroups, chosenTaskGroups)) return step
  return { state: { ...step.state, chosenTaskGroups }, effects: step.effects }
}

// Why: an empty pick clears (the fall-through of T-293); a real pick drops the chosen task groups (IMPS-2044).
/** @purity pure */
function onObjectsPicked(values: SelectionValues, event: EventOf<'objectsPicked'>): SelectionStep {
  if (!SELECTION_VALUES_GUARDS.hasPickedObjects(event)) return deselected(values)
  return withTaskGroupsAlso(selected(values, event.pickedObjects), NO_CHOSEN_TASK_GROUPS)
}

// Why: pruning only narrows what stands; it never selects from nothing (T-293).
/** @purity pure */
function objectsPruned(values: SelectionValues, event: EventOf<'selectionPruned'>): SelectionStep {
  if (values.currentSelectionState.kind === 'nothingSelected') return unchanged(values)
  return SELECTION_VALUES_GUARDS.hasRemainingObjects(event) ? selected(values, event.remainingObjects) : deselected(values)
}

// Spec: IMPS-1958
/** @purity pure */
function onSelectionPruned(values: SelectionValues, event: EventOf<'selectionPruned'>): SelectionStep {
  return withTaskGroupsAlso(objectsPruned(values, event), event.chosenTaskGroups)
}

// Spec: IN-4, FR-085, IMPS-1957
/** @purity pure */
function onSelectionEscapePressed(values: SelectionValues, event: EventOf<'selectionEscapePressed'>): SelectionStep {
  if (!SELECTION_VALUES_GUARDS.isRungSelection(event)) return unchanged(values)
  return withTaskGroupsAlso(deselected(values), NO_CHOSEN_TASK_GROUPS)
}

// Spec: SK-19, FR-085, IMPS-1957
/** @purity pure */
function onSelectionSettleKeyPressed(values: SelectionValues): SelectionStep {
  return withTaskGroupsAlso(deselected(values), NO_CHOSEN_TASK_GROUPS)
}

// Spec: FR-001, FR-091, TC-9, IMPS-2044
/** @purity pure */
function onCreatedTaskSelected(values: SelectionValues, event: EventOf<'createdTaskSelected'>): SelectionStep {
  const step = selected(values, selectionWith(emptySelection(), { kind: 'task', uid: event.createdTaskUid }))
  return withTaskGroupsAlso(step, NO_CHOSEN_TASK_GROUPS)
}

// Spec: FR-019, AR-5, IMPS-829, IMPS-2044
/** @purity pure */
function onCreatedCommentBoxSelected(values: SelectionValues, event: EventOf<'createdCommentBoxSelected'>): SelectionStep {
  const step = selected(values, selectionWith(emptySelection(), { kind: 'commentBox', id: event.createdCommentBoxId }))
  return withTaskGroupsAlso(step, NO_CHOSEN_TASK_GROUPS)
}

/** @purity pure */
function withObjectsCleared(step: SelectionStep): SelectionStep {
  if (step.state.currentSelectionState.kind === 'nothingSelected') return step
  return { state: { ...step.state, currentSelectionState: NOTHING_SELECTED }, effects: step.effects }
}

/** @purity pure */
function withTaskGroups(values: SelectionValues, chosenTaskGroups: readonly string[]): SelectionStep {
  if (isSameList(values.chosenTaskGroups, chosenTaskGroups)) return unchanged(values)
  return { state: { ...values, chosenTaskGroups }, effects: NO_EFFECTS }
}

/** @purity pure */
function onTaskGroupsPicked(values: SelectionValues, event: EventOf<'taskGroupsPicked'>): SelectionStep {
  const step = withTaskGroups(values, event.chosenTaskGroups)
  return SELECTION_VALUES_GUARDS.hasChosenTaskGroups(event) ? withObjectsCleared(step) : step
}

/** @purity pure */
function onCreatedTaskGroupSelected(values: SelectionValues, event: EventOf<'createdTaskGroupSelected'>): SelectionStep {
  return withObjectsCleared(withTaskGroups(values, [event.createdTaskGroupId]))
}

/** @purity pure */
function onResourcesPicked(values: SelectionValues, event: EventOf<'resourcesPicked'>): SelectionStep {
  const { chosenResources } = event
  if (isSameList(values.chosenResources, chosenResources)) return unchanged(values)
  return { state: { ...values, chosenResources }, effects: NO_EFFECTS }
}

// Spec: FR-033, SK-4, IMPS-307
/** @purity pure */
function onCopyTaken(values: SelectionValues, event: EventOf<'copyTaken'>): SelectionStep {
  const { copiedForPaste } = event
  if (isSameCopy(values.copiedForPaste, copiedForPaste)) return unchanged(values)
  return { state: { ...values, copiedForPaste }, effects: NO_EFFECTS }
}

const HANDLERS: {
  readonly [T in SelectionValuesEvent['type']]: (values: SelectionValues, event: EventOf<T>) => SelectionStep
} = {
  objectsPicked: onObjectsPicked,
  emptyAreaClicked: deselected,
  selectionEscapePressed: onSelectionEscapePressed,
  selectionSettleKeyPressed: onSelectionSettleKeyPressed,
  selectionCleared: deselected,
  selectionPruned: onSelectionPruned,
  createdTaskSelected: onCreatedTaskSelected,
  createdCommentBoxSelected: onCreatedCommentBoxSelected,
  taskGroupsPicked: onTaskGroupsPicked,
  createdTaskGroupSelected: onCreatedTaskGroupSelected,
  resourcesPicked: onResourcesPicked,
  copyTaken: onCopyTaken,
}

// Spec: SF-2, SF-8, T-293, UN-9
/** @purity pure */
export function stepSelectionValues(values: SelectionValues, event: SelectionValuesEvent): SelectionStep {
  const handler = HANDLERS[event.type] as (values: SelectionValues, event: SelectionValuesEvent) => SelectionStep
  return handler(values, event)
}

