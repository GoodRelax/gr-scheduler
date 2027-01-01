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
import { regionTable, stepByTable, type EffectBuilders, type RootBranch, type Step } from '../step-by-table/step-by-table'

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
  // Why: null empties the copy when another document replaces the held one (IMPS-2378).
  readonly copiedForPaste: SelectionCopied | null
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

const REGION_TABLE = regionTable<SelectionValues, SelectionValuesEvent, SelectionValuesEffect, SelectionValuesGuardName, SelectionValuesTableParts>({
  machines: [
    {
      name: 'selectionStateMachine',
      holder: 'currentSelectionState',
      states: {
        nothingSelected: {},
        objectsSelected: { carries: ['selectedObjects'] },
      },
      cells: {
        objectsPicked: {
          nothingSelected: [
            { guard: [{ name: 'hasPickedObjects' }], to: 'objectsSelected' },
          ],
          objectsSelected: [
            { guard: [{ name: 'hasPickedObjects' }], to: 'objectsSelected' },
            { guard: [{ name: 'hasPickedObjects', not: true }], to: 'nothingSelected' },
          ],
        },
        emptyAreaClicked: {
          objectsSelected: [
            { to: 'nothingSelected' },
          ],
        },
        selectionEscapePressed: {
          objectsSelected: [
            { guard: [{ name: 'isRungSelection' }], to: 'nothingSelected' },
          ],
        },
        selectionSettleKeyPressed: {
          objectsSelected: [
            { to: 'nothingSelected' },
          ],
        },
        selectionCleared: {
          objectsSelected: [
            { to: 'nothingSelected' },
          ],
        },
        selectionPruned: {
          objectsSelected: [
            { guard: [{ name: 'hasRemainingObjects' }], to: 'objectsSelected' },
            { guard: [{ name: 'hasRemainingObjects', not: true }], to: 'nothingSelected' },
          ],
        },
        createdTaskSelected: {
          nothingSelected: [
            { to: 'objectsSelected' },
          ],
          objectsSelected: [
            { to: 'objectsSelected' },
          ],
        },
        createdCommentBoxSelected: {
          nothingSelected: [
            { to: 'objectsSelected' },
          ],
          objectsSelected: [
            { to: 'objectsSelected' },
          ],
        },
        taskGroupsPicked: {
          objectsSelected: [
            { guard: [{ name: 'hasChosenTaskGroups' }], to: 'nothingSelected' },
          ],
        },
        createdTaskGroupSelected: {
          objectsSelected: [
            { to: 'nothingSelected' },
          ],
        },
      },
    },
  ],
  root: {
    taskGroupsPicked: [
      {},
    ],
    createdTaskGroupSelected: [
      {},
    ],
    resourcesPicked: [
      {},
    ],
    copyTaken: [
      {},
    ],
    objectsPicked: [
      { guard: [{ name: 'hasPickedObjects' }] },
    ],
    createdTaskSelected: [
      {},
    ],
    createdCommentBoxSelected: [
      {},
    ],
    selectionEscapePressed: [
      { guard: [{ name: 'isRungSelection' }] },
    ],
    selectionSettleKeyPressed: [
      {},
    ],
    selectionPruned: [
      {},
    ],
  },
  guards: {
    hasPickedObjects: (_values, event) => SELECTION_VALUES_GUARDS.hasPickedObjects(event as Extract<SelectionValuesEvent, { readonly type: 'objectsPicked' }>),
    hasRemainingObjects: (_values, event) => SELECTION_VALUES_GUARDS.hasRemainingObjects(event as Extract<SelectionValuesEvent, { readonly type: 'selectionPruned' }>),
    isRungSelection: (_values, event) => SELECTION_VALUES_GUARDS.isRungSelection(event as Extract<SelectionValuesEvent, { readonly type: 'selectionEscapePressed' }>),
    hasChosenTaskGroups: (_values, event) => SELECTION_VALUES_GUARDS.hasChosenTaskGroups(event as Extract<SelectionValuesEvent, { readonly type: 'taskGroupsPicked' }>),
  },
})

type SelectionValuesTableParts = {
  readonly carried: {
    readonly 'selectionStateMachine.objectsSelected': (values: SelectionValues, event: Extract<SelectionValuesEvent, { readonly type: 'objectsPicked' | 'selectionPruned' | 'createdTaskSelected' | 'createdCommentBoxSelected' }>) => Pick<SelectionValuesStateCarried, 'selectedObjects'>
  }
  readonly effects: EffectBuilders<SelectionValues, SelectionValuesEvent, SelectionValuesEffect, Record<never, never>>
  readonly root: {
    readonly taskGroupsPicked: (branch: RootBranch<SelectionValuesGuardName, SelectionValuesEffect>, values: SelectionValues, event: Extract<SelectionValuesEvent, { readonly type: 'taskGroupsPicked' }>, after: SelectionValues) => Partial<Pick<SelectionValues, 'chosenTaskGroups' | 'chosenResources' | 'copiedForPaste'>>
    readonly createdTaskGroupSelected: (branch: RootBranch<SelectionValuesGuardName, SelectionValuesEffect>, values: SelectionValues, event: Extract<SelectionValuesEvent, { readonly type: 'createdTaskGroupSelected' }>, after: SelectionValues) => Partial<Pick<SelectionValues, 'chosenTaskGroups' | 'chosenResources' | 'copiedForPaste'>>
    readonly resourcesPicked: (branch: RootBranch<SelectionValuesGuardName, SelectionValuesEffect>, values: SelectionValues, event: Extract<SelectionValuesEvent, { readonly type: 'resourcesPicked' }>, after: SelectionValues) => Partial<Pick<SelectionValues, 'chosenTaskGroups' | 'chosenResources' | 'copiedForPaste'>>
    readonly copyTaken: (branch: RootBranch<SelectionValuesGuardName, SelectionValuesEffect>, values: SelectionValues, event: Extract<SelectionValuesEvent, { readonly type: 'copyTaken' }>, after: SelectionValues) => Partial<Pick<SelectionValues, 'chosenTaskGroups' | 'chosenResources' | 'copiedForPaste'>>
    readonly objectsPicked: (branch: RootBranch<SelectionValuesGuardName, SelectionValuesEffect>, values: SelectionValues, event: Extract<SelectionValuesEvent, { readonly type: 'objectsPicked' }>, after: SelectionValues) => Partial<Pick<SelectionValues, 'chosenTaskGroups' | 'chosenResources' | 'copiedForPaste'>>
    readonly createdTaskSelected: (branch: RootBranch<SelectionValuesGuardName, SelectionValuesEffect>, values: SelectionValues, event: Extract<SelectionValuesEvent, { readonly type: 'createdTaskSelected' }>, after: SelectionValues) => Partial<Pick<SelectionValues, 'chosenTaskGroups' | 'chosenResources' | 'copiedForPaste'>>
    readonly createdCommentBoxSelected: (branch: RootBranch<SelectionValuesGuardName, SelectionValuesEffect>, values: SelectionValues, event: Extract<SelectionValuesEvent, { readonly type: 'createdCommentBoxSelected' }>, after: SelectionValues) => Partial<Pick<SelectionValues, 'chosenTaskGroups' | 'chosenResources' | 'copiedForPaste'>>
    readonly selectionEscapePressed: (branch: RootBranch<SelectionValuesGuardName, SelectionValuesEffect>, values: SelectionValues, event: Extract<SelectionValuesEvent, { readonly type: 'selectionEscapePressed' }>, after: SelectionValues) => Partial<Pick<SelectionValues, 'chosenTaskGroups' | 'chosenResources' | 'copiedForPaste'>>
    readonly selectionSettleKeyPressed: (branch: RootBranch<SelectionValuesGuardName, SelectionValuesEffect>, values: SelectionValues, event: Extract<SelectionValuesEvent, { readonly type: 'selectionSettleKeyPressed' }>, after: SelectionValues) => Partial<Pick<SelectionValues, 'chosenTaskGroups' | 'chosenResources' | 'copiedForPaste'>>
    readonly selectionPruned: (branch: RootBranch<SelectionValuesGuardName, SelectionValuesEffect>, values: SelectionValues, event: Extract<SelectionValuesEvent, { readonly type: 'selectionPruned' }>, after: SelectionValues) => Partial<Pick<SelectionValues, 'chosenTaskGroups' | 'chosenResources' | 'copiedForPaste'>>
  }
}
// </generated>

type SelectionStep = Step<SelectionValues, SelectionValuesEffect>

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
function isSameCopy(a: SelectionCopied | null, b: SelectionCopied | null): boolean {
  if (a === null || b === null) return a === b
  if (a.kind !== b.kind) return false
  if (a.kind === 'task') return isSameList(a.uids, (b as SelectionCopiedTask).uids)
  return a.taskGroupId === (b as SelectionCopiedTaskGroup).taskGroupId
}

// Why: an equal selection keeps the held object, so a state the table finds equal keeps its reference; the table compares by ===, not by content (SF-3, SD-3).
/** @purity pure */
function selectedAs(values: SelectionValues, objects: Selection): Selection {
  const current = values.currentSelectionState
  return current.kind === 'objectsSelected' && isSameSelection(current.selectedObjects, objects) ? current.selectedObjects : objects
}

// Why: the objects a move into objectsSelected carries come from the event; the table copies none of these four by name.
/** @purity pure */
function objectsSelectedCarried(
  values: SelectionValues,
  event: Extract<SelectionValuesEvent, { readonly type: 'objectsPicked' | 'selectionPruned' | 'createdTaskSelected' | 'createdCommentBoxSelected' }>,
): { readonly selectedObjects: Selection } {
  switch (event.type) {
    case 'objectsPicked': return { selectedObjects: selectedAs(values, event.pickedObjects) }
    case 'selectionPruned': return { selectedObjects: selectedAs(values, event.remainingObjects) }
    case 'createdTaskSelected':
      return { selectedObjects: selectedAs(values, selectionWith(emptySelection(), { kind: 'task', uid: event.createdTaskUid })) }
    case 'createdCommentBoxSelected':
      return { selectedObjects: selectedAs(values, selectionWith(emptySelection(), { kind: 'commentBox', id: event.createdCommentBoxId })) }
  }
}

// Why: a list the root already holds keeps its reference (SF-3, FR-085).
/** @purity pure */
function taskGroupsAs(values: SelectionValues, chosenTaskGroups: readonly string[]): { readonly chosenTaskGroups: readonly string[] } {
  return { chosenTaskGroups: isSameList(values.chosenTaskGroups, chosenTaskGroups) ? values.chosenTaskGroups : chosenTaskGroups }
}

/** @purity pure */
function taskGroupsCleared(_branch: unknown, values: SelectionValues): { readonly chosenTaskGroups: readonly string[] } {
  return taskGroupsAs(values, NO_CHOSEN_TASK_GROUPS)
}

const SELECTION_PARTS: SelectionValuesTableParts = {
  carried: { 'selectionStateMachine.objectsSelected': objectsSelectedCarried },
  effects: {},
  root: {
    objectsPicked: taskGroupsCleared,
    createdTaskSelected: taskGroupsCleared,
    createdCommentBoxSelected: taskGroupsCleared,
    selectionEscapePressed: taskGroupsCleared,
    selectionSettleKeyPressed: taskGroupsCleared,
    selectionPruned: (_branch, values, event) => taskGroupsAs(values, event.chosenTaskGroups),
    taskGroupsPicked: (_branch, values, event) => taskGroupsAs(values, event.chosenTaskGroups),
    createdTaskGroupSelected: (_branch, values, event) => taskGroupsAs(values, [event.createdTaskGroupId]),
    resourcesPicked: (_branch, values, event) => ({
      chosenResources: isSameList(values.chosenResources, event.chosenResources) ? values.chosenResources : event.chosenResources,
    }),
    copyTaken: (_branch, values, event) => ({
      copiedForPaste: isSameCopy(values.copiedForPaste, event.copiedForPaste) ? values.copiedForPaste : event.copiedForPaste,
    }),
  },
}

// Spec: SF-2, SF-8, T-293, UN-9, TC-9, IMPS-1957, IMPS-2044
/** @purity pure */
export function stepSelectionValues(values: SelectionValues, event: SelectionValuesEvent): SelectionStep {
  return stepByTable(REGION_TABLE, SELECTION_PARTS, values, event)
}
