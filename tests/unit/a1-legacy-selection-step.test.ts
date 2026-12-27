// Unit tests: A1 commit 1 only -- the table-driven stepSelectionValues answers every case as the hand-written step it replaced.

import { describe, expect, it } from 'vitest'

import { emptySelection, selectionWith, type Selection } from '../../src/entity/document-model/selection/selection'
import {
  emptySelectionValues,
  stepSelectionValues,
  type SelectionCopied,
  type SelectionCopiedTask,
  type SelectionCopiedTaskGroup,
  type SelectionState,
  type SelectionValues,
  type SelectionValuesEffect,
  type SelectionValuesEvent,
} from '../../src/use-case/advance-screen-session/selection-values'
import { NO_EFFECTS, unchanged, type Step } from '../../src/use-case/advance-screen-session/session-step'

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

type SelectionStep = Step<SelectionValues, SelectionValuesEffect>

type EventOf<T extends SelectionValuesEvent['type']> = Extract<SelectionValuesEvent, { readonly type: T }>

const NOTHING_SELECTED: SelectionState = emptySelectionValues.currentSelectionState

const NO_CHOSEN_TASK_GROUPS: readonly string[] = []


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
function legacyStepSelectionValues(values: SelectionValues, event: SelectionValuesEvent): SelectionStep {
  const handler = HANDLERS[event.type] as (values: SelectionValues, event: SelectionValuesEvent) => SelectionStep
  return handler(values, event)
}


const TASK_1: Selection = selectionWith(emptySelection(), { kind: 'task', uid: 1 })
const TASK_1_AGAIN: Selection = selectionWith(emptySelection(), { kind: 'task', uid: 1 })
const TASK_2: Selection = selectionWith(emptySelection(), { kind: 'task', uid: 2 })
const BOX_1: Selection = selectionWith(emptySelection(), { kind: 'commentBox', id: 'box1' })
const NONE: Selection = emptySelection()
const SELECTIONS: readonly Selection[] = [TASK_1, TASK_2, BOX_1]
const PICKS: readonly Selection[] = [...SELECTIONS, TASK_1_AGAIN, NONE]

const GROUPS_A: readonly string[] = ['g1']
const GROUPS_A_AGAIN: readonly string[] = ['g1']
const GROUPS_B: readonly string[] = ['g1', 'g2']
const GROUP_LISTS: readonly (readonly string[])[] = [[], GROUPS_A, GROUPS_A_AGAIN, GROUPS_B]
const RESOURCE_LISTS: readonly (readonly number[])[] = [[], [1], [1], [1, 2]]
const COPIES: readonly SelectionCopied[] = [
  { kind: 'task', uids: [1] },
  { kind: 'task', uids: [1] },
  { kind: 'task', uids: [1, 2] },
  { kind: 'taskGroup', taskGroupId: 'g1' },
  { kind: 'taskGroup', taskGroupId: 'g1' },
]

const EVENTS: readonly SelectionValuesEvent[] = [
  ...PICKS.map((pickedObjects): SelectionValuesEvent => ({ type: 'objectsPicked', pickedObjects })),
  { type: 'emptyAreaClicked' },
  { type: 'selectionEscapePressed', rung: 'selection' },
  { type: 'selectionEscapePressed', rung: 'dualCursor' as never },
  { type: 'selectionSettleKeyPressed' },
  { type: 'selectionCleared' },
  ...PICKS.flatMap((remainingObjects) =>
    GROUP_LISTS.map((chosenTaskGroups): SelectionValuesEvent => ({ type: 'selectionPruned', remainingObjects, chosenTaskGroups })),
  ),
  { type: 'createdTaskSelected', createdTaskUid: 1 },
  { type: 'createdTaskSelected', createdTaskUid: 3 },
  { type: 'createdCommentBoxSelected', createdCommentBoxId: 'box1' },
  { type: 'createdCommentBoxSelected', createdCommentBoxId: 'box2' },
  ...GROUP_LISTS.map((chosenTaskGroups): SelectionValuesEvent => ({ type: 'taskGroupsPicked', chosenTaskGroups })),
  { type: 'createdTaskGroupSelected', createdTaskGroupId: 'g1' },
  { type: 'createdTaskGroupSelected', createdTaskGroupId: 'g9' },
  ...RESOURCE_LISTS.map((chosenResources): SelectionValuesEvent => ({ type: 'resourcesPicked', chosenResources })),
  ...COPIES.map((copiedForPaste): SelectionValuesEvent => ({ type: 'copyTaken', copiedForPaste })),
]

const STATES: readonly SelectionState[] = [
  NOTHING_SELECTED,
  ...SELECTIONS.map((selectedObjects): SelectionState => ({ kind: 'objectsSelected', selectedObjects })),
]

const ROOTS: readonly Pick<SelectionValues, 'chosenTaskGroups' | 'chosenResources' | 'copiedForPaste'>[] = [
  { chosenTaskGroups: GROUPS_A, chosenResources: RESOURCE_LISTS[1] as readonly number[], copiedForPaste: COPIES[0] as SelectionCopied },
  { chosenTaskGroups: [], chosenResources: [], copiedForPaste: null },
  { chosenTaskGroups: GROUPS_B, chosenResources: RESOURCE_LISTS[3] as readonly number[], copiedForPaste: COPIES[3] as SelectionCopied },
]

// Spec: SF-12, SF-16, SF-18, T-293
describe('table-driven selection step equals the hand-written step on every state x event', () => {
  const cases = STATES.flatMap((state) =>
    ROOTS.flatMap((root) => EVENTS.map((event) => [{ ...root, currentSelectionState: state } as SelectionValues, event] as const)),
  )
  it.each(cases.map((c, at) => [at, c[0], c[1]] as const))('case %i', (_at, values: SelectionValues, event: SelectionValuesEvent) => {
    const legacy = legacyStepSelectionValues(values, event)
    const table = stepSelectionValues(values, event)
    expect(table.state).toEqual(legacy.state)
    expect(table.effects).toEqual(legacy.effects)
    if (legacy.state === values) expect(table.state).toBe(values)
    if (legacy.effects === NO_EFFECTS) expect(table.effects).toBe(NO_EFFECTS)
    for (const field of ['chosenTaskGroups', 'chosenResources', 'copiedForPaste', 'currentSelectionState'] as const) {
      if (legacy.state[field] === values[field]) expect(table.state[field]).toBe(values[field])
    }
    if (legacy.state.currentSelectionState.kind === 'objectsSelected' && values.currentSelectionState.kind === 'objectsSelected') {
      const same = legacy.state.currentSelectionState === values.currentSelectionState
      expect(table.state.currentSelectionState === values.currentSelectionState).toBe(same)
    }
  })

  it('has a full grid', () => {
    expect(cases.length).toBeGreaterThan(500)
    expect(emptySelectionValues.currentSelectionState).toBe(NOTHING_SELECTED)
  })
})
