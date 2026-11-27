// File: EditDocument: a task group's show mode is written, and the writes table T-328 gives a press.
// @unit      UF-79  (docs/spec/05-07-design.md, table T-075)
// @component EditDocument, layer UseCase (table T-062)
// @purity    pure

import type { Document } from '../../entity/document-model/document/document'
import type { DocumentSettings } from '../../entity/document-model/document-settings/document-settings'
import type { ScheduleData, TaskGroup } from '../../entity/document-model/schedule/schedule'
import type { DocumentCommand, EditResult } from './edit-document'
import { edited, listsOf, refused, reject, withScheduleData } from './edit-document'
import type { TaskGroupCommandOf } from './edit-task-group'
import { withTaskGroup } from './edit-task-group'
import type { DocumentSettingsCommand } from './edit-document-settings'

export interface TreeStateEventCarried {
  // Why: the head's add (IC-93) presses level zero, which is no task group, so its event carries null.
  readonly pressedRowId: string | null
  readonly revealedRowId: string
}

type ShowMode = NonNullable<TaskGroup['showMode']>

// Why: a Record over the type, so a value added to AT-153 fails to compile here.
const SHOW_MODES: Readonly<Record<ShowMode, true>> = {
  shown: true,
  hidden: true,
  automatic: true,
  hiddenUntilZoomIn: true,
}

// Temporary: CR-851 showMode: JDG-3662..3685 turn table T-328 from the alpha tree states to showMode.
// Until: state-machines.json holds showMode and the region below is regenerated.
export type ShowModeEvent = TreeStateEvent

// Why: the row the generated guards read; the region still names the parent task group `parentId`.
export interface TreeStateRow {
  readonly id: string
  readonly parentId: string | null
}

type TreeStateEventValues = { readonly [carry in keyof TreeStateEventCarried]: TreeStateEventCarried[carry] | null }

// Why: one input for every judgment of table T-328 (SD-5), so a cell's guard is looked up by name; the
// task group is null in a root cell (level zero), and a value the event does not carry is null.
export interface TreeStateGuardInput {
  readonly taskGroup: TreeStateRow | null
  readonly event: TreeStateEventValues
  readonly ancestors: (taskGroupId: string | null | undefined) => readonly string[]
  readonly childTaskGroups: (taskGroupId: string | null | undefined) => readonly TreeStateRow[]
  readonly setting: (row: 'S-418') => string
}

// Trap: the guard is a name, "not name", or terms joined by " & " (the generator prints no other
// form); a name this unit does not hold throws rather than reading as false and moving no task group.
/** @purity pure */
function isGuardHeld(guard: string | null, input: TreeStateGuardInput): boolean {
  if (guard === null) return true
  return guard.split(' & ').every((term) =>
    term.startsWith('not ') ? !isNamedGuardHeld(term.slice('not '.length), input) : isNamedGuardHeld(term, input),
  )
}

/** @purity pure */
function isNamedGuardHeld(name: string, input: TreeStateGuardInput): boolean {
  if (!isTreeStateGuardName(name)) throw new Error(`table T-328 names a guard this unit does not hold: ${name}`)
  return TREE_STATE_GUARDS[name](input)
}

/** @purity pure */
function isTreeStateGuardName(name: string): name is TreeStateGuardName {
  return Object.hasOwn(TREE_STATE_GUARDS, name)
}

// Spec: T-328
// Temporary: CR-851 showMode: unused until JDG-3662..3685 are implemented. Until: table T-328 holds showMode.
/** @purity pure */
export function treeStateCellOf(
  state: TreeStateKey,
  event: ShowModeEvent,
  input: TreeStateGuardInput,
): TreeStateTransition | undefined {
  return TREE_STATE_TRANSITIONS.find(
    (branch) => branch.state === state && branch.event === event.type && isGuardHeld(branch.guard, input),
  )
}

// Spec: T-328, FR-018, UN-14, IMPS-778, HR-1a
// Temporary: CR-851 showMode: a stub writing nothing (JDG-3662..3685). Until: table T-328 holds showMode.
// CR-851 merge: CR-862's unhide of a pinned task group's hiding ancestors on an open or add press waits for this stub.
/** @purity pure */
export function showModeWritesFor(_data: ScheduleData, _event: ShowModeEvent): readonly DocumentCommand[] {
  return []
}

// Spec: T-328
// Temporary: CR-851 showMode: the root holds no show mode (JDG-3664). Until: no caller asks for it.
/** @purity pure */
export function levelZeroWritesFor(_settings: DocumentSettings, _event: ShowModeEvent): readonly DocumentSettingsCommand[] {
  return []
}

/** @purity pure */
function isShowMode(value: string): value is ShowMode {
  return Object.hasOwn(SHOW_MODES, value)
}

// Spec: CM-85, FR-004, AT-153
// Why: one task group only; the task groups below keep their values.
/** @purity pure */
export function setTaskGroupShowMode(
  document: Document,
  command: TaskGroupCommandOf<'setTaskGroupShowMode'>,
  byId: ReadonlyMap<string, TaskGroup>,
): EditResult {
  const taskGroup = byId.get(command.taskGroupId)
  if (taskGroup === undefined) {
    return refused([reject('CM-85', 'FR-004', `no such task group: ${command.taskGroupId}`)])
  }
  // Why: judged at run time, not left to the type; the Agent API hands commands over as data (AG-5).
  if (!isShowMode(command.showMode)) {
    return refused([reject('CM-85', 'FR-004', `not a show mode AT-153 names: ${command.showMode}`)])
  }
  if (taskGroup.showMode === command.showMode) return edited(document)
  return edited(withTaskGroup(document, { ...taskGroup, showMode: command.showMode }))
}

// Spec: CM-72, HF-8
// Why: shown and hiddenUntilZoomIn go back to automatic and hidden stays; an absent value already reads automatic.
/** @purity pure */
export function setTaskGroupShowModesToAutomaticExceptHidden(document: Document): EditResult {
  const taskGroups = listsOf(document.scheduleData).taskGroups
  const reset = taskGroups.map((taskGroup) =>
    taskGroup.showMode === 'shown' || taskGroup.showMode === 'hiddenUntilZoomIn'
      ? { ...taskGroup, showMode: 'automatic' as const }
      : taskGroup,
  )
  if (reset.every((taskGroup, at) => taskGroup === taskGroups[at])) return edited(document)
  return edited(withScheduleData(document, { taskGroups: reset }))
}

// <generated -- do not edit by hand>
// From docs/spec/_source/state-machines.json, region taskGroupTree (table T-328).
// Rebuild: npm run gen (tools/generate_state_machine_types.py).

export type TreeStateKey =
  | 'taskGroupTree'
  | 'treeStateMachine.auto'
  | 'treeStateMachine.collapsed'
  | 'treeStateMachine.expanded'
  | 'treeStateMachine.temporarilyExpanded'
  | 'treeStateMachine.hidden'

export type TreeStateEvent =
  | { readonly type: 'oneLevelOpenPressed'; readonly pressedRowId: TreeStateEventCarried['pressedRowId'] }
  | { readonly type: 'allBelowOpenPressed'; readonly pressedRowId: TreeStateEventCarried['pressedRowId'] }
  | { readonly type: 'hidePressed'; readonly pressedRowId: TreeStateEventCarried['pressedRowId'] }
  | { readonly type: 'allBelowFoldPressed'; readonly pressedRowId: TreeStateEventCarried['pressedRowId'] }
  | { readonly type: 'everyTaskGroupOpenPressed' }
  | { readonly type: 'everyTaskGroupFoldPressed' }
  | { readonly type: 'topLevelOpenPressed' }
  | { readonly type: 'childTaskGroupAddPressed'; readonly pressedRowId: TreeStateEventCarried['pressedRowId'] }
  | { readonly type: 'fitPressed' }
  | { readonly type: 'everyTaskGroupDeletePressed' }
  | { readonly type: 'verticalZoomShrinkPressed' }
  | { readonly type: 'taskGroupRevealAsked'; readonly revealedRowId: TreeStateEventCarried['revealedRowId'] }

export type TreeStateEffectName =
  | 'writeLevelZeroCollapsed'
  | 'writeLevelZeroAuto'

export type TreeStateGuardName =
  | 'isBelowPressedTaskGroup'
  | 'isChildOfPressedTaskGroup'
  | 'isLeafTaskGroup'
  | 'isLevelZeroCollapsed'
  | 'isPressedTaskGroup'
  | 'isRevealedTaskGroupOrAncestor'
  | 'isTopLevelTaskGroup'

export interface TreeStateTransition {
  readonly state: TreeStateKey
  readonly event: TreeStateEvent['type']
  readonly guard: string | null
  readonly to: string
  readonly effect: TreeStateEffectName | null
  readonly effectArgument: string | null
}

const TREE_STATE_GUARDS = {
  isBelowPressedTaskGroup: ({ taskGroup, event, ancestors }: TreeStateGuardInput): boolean =>
    (ancestors(taskGroup?.id) as readonly unknown[]).includes(event.pressedRowId),
  isChildOfPressedTaskGroup: ({ taskGroup, event }: TreeStateGuardInput): boolean =>
    (event.pressedRowId != null) && (taskGroup?.parentId === event.pressedRowId),
  isLeafTaskGroup: ({ taskGroup, childTaskGroups }: TreeStateGuardInput): boolean =>
    childTaskGroups(taskGroup?.id)?.length === 0,
  isLevelZeroCollapsed: ({ setting }: TreeStateGuardInput): boolean => setting('S-418') === 'collapsed',
  isPressedTaskGroup: ({ taskGroup, event }: TreeStateGuardInput): boolean =>
    taskGroup?.id === event.pressedRowId,
  isRevealedTaskGroupOrAncestor: ({ taskGroup, event, ancestors }: TreeStateGuardInput): boolean =>
    taskGroup?.id === event.revealedRowId
      || (ancestors(event.revealedRowId) as readonly unknown[]).includes(taskGroup?.id),
  isTopLevelTaskGroup: ({ taskGroup }: TreeStateGuardInput): boolean => taskGroup?.parentId == null,
}

const TREE_STATE_TRANSITIONS: readonly TreeStateTransition[] = [
  {
    state: 'taskGroupTree',
    event: 'everyTaskGroupFoldPressed',
    guard: null,
    to: 'taskGroupTree',
    effect: 'writeLevelZeroCollapsed',
    effectArgument: null,
  },
  {
    state: 'taskGroupTree',
    event: 'everyTaskGroupOpenPressed',
    guard: 'isLevelZeroCollapsed',
    to: 'taskGroupTree',
    effect: 'writeLevelZeroAuto',
    effectArgument: null,
  },
  {
    state: 'taskGroupTree',
    event: 'topLevelOpenPressed',
    guard: 'isLevelZeroCollapsed',
    to: 'taskGroupTree',
    effect: 'writeLevelZeroAuto',
    effectArgument: null,
  },
  {
    state: 'taskGroupTree',
    event: 'childTaskGroupAddPressed',
    guard: 'isLevelZeroCollapsed',
    to: 'taskGroupTree',
    effect: 'writeLevelZeroAuto',
    effectArgument: null,
  },
  {
    state: 'taskGroupTree',
    event: 'fitPressed',
    guard: 'isLevelZeroCollapsed',
    to: 'taskGroupTree',
    effect: 'writeLevelZeroAuto',
    effectArgument: null,
  },
  {
    state: 'taskGroupTree',
    event: 'everyTaskGroupDeletePressed',
    guard: 'isLevelZeroCollapsed',
    to: 'taskGroupTree',
    effect: 'writeLevelZeroAuto',
    effectArgument: null,
  },
  {
    state: 'taskGroupTree',
    event: 'taskGroupRevealAsked',
    guard: 'isLevelZeroCollapsed',
    to: 'taskGroupTree',
    effect: 'writeLevelZeroAuto',
    effectArgument: null,
  },
  {
    state: 'treeStateMachine.auto',
    event: 'oneLevelOpenPressed',
    guard: 'isPressedTaskGroup',
    to: 'treeStateMachine.expanded',
    effect: null,
    effectArgument: null,
  },
  {
    state: 'treeStateMachine.collapsed',
    event: 'oneLevelOpenPressed',
    guard: 'isPressedTaskGroup',
    to: 'treeStateMachine.expanded',
    effect: null,
    effectArgument: null,
  },
  {
    state: 'treeStateMachine.temporarilyExpanded',
    event: 'oneLevelOpenPressed',
    guard: 'isPressedTaskGroup',
    to: 'treeStateMachine.expanded',
    effect: null,
    effectArgument: null,
  },
  {
    state: 'treeStateMachine.hidden',
    event: 'oneLevelOpenPressed',
    guard: 'isChildOfPressedTaskGroup',
    to: 'treeStateMachine.collapsed',
    effect: null,
    effectArgument: null,
  },
  {
    state: 'treeStateMachine.auto',
    event: 'allBelowOpenPressed',
    guard: 'isPressedTaskGroup',
    to: 'treeStateMachine.temporarilyExpanded',
    effect: null,
    effectArgument: null,
  },
  {
    state: 'treeStateMachine.auto',
    event: 'allBelowOpenPressed',
    guard: 'isBelowPressedTaskGroup & not isLeafTaskGroup',
    to: 'treeStateMachine.temporarilyExpanded',
    effect: null,
    effectArgument: null,
  },
  {
    state: 'treeStateMachine.collapsed',
    event: 'allBelowOpenPressed',
    guard: 'isPressedTaskGroup',
    to: 'treeStateMachine.temporarilyExpanded',
    effect: null,
    effectArgument: null,
  },
  {
    state: 'treeStateMachine.collapsed',
    event: 'allBelowOpenPressed',
    guard: 'isBelowPressedTaskGroup & not isLeafTaskGroup',
    to: 'treeStateMachine.temporarilyExpanded',
    effect: null,
    effectArgument: null,
  },
  {
    state: 'treeStateMachine.collapsed',
    event: 'allBelowOpenPressed',
    guard: 'isBelowPressedTaskGroup & isLeafTaskGroup',
    to: 'treeStateMachine.auto',
    effect: null,
    effectArgument: null,
  },
  {
    state: 'treeStateMachine.hidden',
    event: 'allBelowOpenPressed',
    guard: 'isBelowPressedTaskGroup & not isLeafTaskGroup',
    to: 'treeStateMachine.temporarilyExpanded',
    effect: null,
    effectArgument: null,
  },
  {
    state: 'treeStateMachine.hidden',
    event: 'allBelowOpenPressed',
    guard: 'isBelowPressedTaskGroup & isLeafTaskGroup',
    to: 'treeStateMachine.auto',
    effect: null,
    effectArgument: null,
  },
  {
    state: 'treeStateMachine.auto',
    event: 'hidePressed',
    guard: 'isPressedTaskGroup',
    to: 'treeStateMachine.hidden',
    effect: null,
    effectArgument: null,
  },
  {
    state: 'treeStateMachine.auto',
    event: 'hidePressed',
    guard: 'isBelowPressedTaskGroup',
    to: 'treeStateMachine.collapsed',
    effect: null,
    effectArgument: null,
  },
  {
    state: 'treeStateMachine.collapsed',
    event: 'hidePressed',
    guard: 'isPressedTaskGroup',
    to: 'treeStateMachine.hidden',
    effect: null,
    effectArgument: null,
  },
  {
    state: 'treeStateMachine.expanded',
    event: 'hidePressed',
    guard: 'isPressedTaskGroup',
    to: 'treeStateMachine.hidden',
    effect: null,
    effectArgument: null,
  },
  {
    state: 'treeStateMachine.expanded',
    event: 'hidePressed',
    guard: 'isBelowPressedTaskGroup',
    to: 'treeStateMachine.collapsed',
    effect: null,
    effectArgument: null,
  },
  {
    state: 'treeStateMachine.temporarilyExpanded',
    event: 'hidePressed',
    guard: 'isPressedTaskGroup',
    to: 'treeStateMachine.hidden',
    effect: null,
    effectArgument: null,
  },
  {
    state: 'treeStateMachine.temporarilyExpanded',
    event: 'hidePressed',
    guard: 'isBelowPressedTaskGroup',
    to: 'treeStateMachine.collapsed',
    effect: null,
    effectArgument: null,
  },
  {
    state: 'treeStateMachine.auto',
    event: 'allBelowFoldPressed',
    guard: 'isPressedTaskGroup',
    to: 'treeStateMachine.collapsed',
    effect: null,
    effectArgument: null,
  },
  {
    state: 'treeStateMachine.auto',
    event: 'allBelowFoldPressed',
    guard: 'isBelowPressedTaskGroup',
    to: 'treeStateMachine.collapsed',
    effect: null,
    effectArgument: null,
  },
  {
    state: 'treeStateMachine.expanded',
    event: 'allBelowFoldPressed',
    guard: 'isPressedTaskGroup',
    to: 'treeStateMachine.collapsed',
    effect: null,
    effectArgument: null,
  },
  {
    state: 'treeStateMachine.expanded',
    event: 'allBelowFoldPressed',
    guard: 'isBelowPressedTaskGroup',
    to: 'treeStateMachine.collapsed',
    effect: null,
    effectArgument: null,
  },
  {
    state: 'treeStateMachine.temporarilyExpanded',
    event: 'allBelowFoldPressed',
    guard: 'isPressedTaskGroup',
    to: 'treeStateMachine.collapsed',
    effect: null,
    effectArgument: null,
  },
  {
    state: 'treeStateMachine.temporarilyExpanded',
    event: 'allBelowFoldPressed',
    guard: 'isBelowPressedTaskGroup',
    to: 'treeStateMachine.collapsed',
    effect: null,
    effectArgument: null,
  },
  {
    state: 'treeStateMachine.auto',
    event: 'everyTaskGroupOpenPressed',
    guard: 'not isLeafTaskGroup',
    to: 'treeStateMachine.temporarilyExpanded',
    effect: null,
    effectArgument: null,
  },
  {
    state: 'treeStateMachine.collapsed',
    event: 'everyTaskGroupOpenPressed',
    guard: 'not isLeafTaskGroup',
    to: 'treeStateMachine.temporarilyExpanded',
    effect: null,
    effectArgument: null,
  },
  {
    state: 'treeStateMachine.collapsed',
    event: 'everyTaskGroupOpenPressed',
    guard: 'isLeafTaskGroup',
    to: 'treeStateMachine.auto',
    effect: null,
    effectArgument: null,
  },
  {
    state: 'treeStateMachine.hidden',
    event: 'everyTaskGroupOpenPressed',
    guard: 'not isLeafTaskGroup',
    to: 'treeStateMachine.temporarilyExpanded',
    effect: null,
    effectArgument: null,
  },
  {
    state: 'treeStateMachine.hidden',
    event: 'everyTaskGroupOpenPressed',
    guard: 'isLeafTaskGroup',
    to: 'treeStateMachine.auto',
    effect: null,
    effectArgument: null,
  },
  {
    state: 'treeStateMachine.auto',
    event: 'everyTaskGroupFoldPressed',
    guard: null,
    to: 'treeStateMachine.collapsed',
    effect: null,
    effectArgument: null,
  },
  {
    state: 'treeStateMachine.expanded',
    event: 'everyTaskGroupFoldPressed',
    guard: null,
    to: 'treeStateMachine.collapsed',
    effect: null,
    effectArgument: null,
  },
  {
    state: 'treeStateMachine.temporarilyExpanded',
    event: 'everyTaskGroupFoldPressed',
    guard: null,
    to: 'treeStateMachine.collapsed',
    effect: null,
    effectArgument: null,
  },
  {
    state: 'treeStateMachine.hidden',
    event: 'topLevelOpenPressed',
    guard: 'isTopLevelTaskGroup',
    to: 'treeStateMachine.collapsed',
    effect: null,
    effectArgument: null,
  },
  {
    state: 'treeStateMachine.auto',
    event: 'childTaskGroupAddPressed',
    guard: 'isPressedTaskGroup',
    to: 'treeStateMachine.temporarilyExpanded',
    effect: null,
    effectArgument: null,
  },
  {
    state: 'treeStateMachine.collapsed',
    event: 'childTaskGroupAddPressed',
    guard: 'isPressedTaskGroup',
    to: 'treeStateMachine.temporarilyExpanded',
    effect: null,
    effectArgument: null,
  },
  {
    state: 'treeStateMachine.collapsed',
    event: 'fitPressed',
    guard: null,
    to: 'treeStateMachine.auto',
    effect: null,
    effectArgument: null,
  },
  {
    state: 'treeStateMachine.expanded',
    event: 'fitPressed',
    guard: null,
    to: 'treeStateMachine.auto',
    effect: null,
    effectArgument: null,
  },
  {
    state: 'treeStateMachine.temporarilyExpanded',
    event: 'fitPressed',
    guard: null,
    to: 'treeStateMachine.auto',
    effect: null,
    effectArgument: null,
  },
  {
    state: 'treeStateMachine.temporarilyExpanded',
    event: 'verticalZoomShrinkPressed',
    guard: null,
    to: 'treeStateMachine.auto',
    effect: null,
    effectArgument: null,
  },
  {
    state: 'treeStateMachine.auto',
    event: 'taskGroupRevealAsked',
    guard: 'isRevealedTaskGroupOrAncestor',
    to: 'treeStateMachine.expanded',
    effect: null,
    effectArgument: null,
  },
  {
    state: 'treeStateMachine.collapsed',
    event: 'taskGroupRevealAsked',
    guard: 'isRevealedTaskGroupOrAncestor',
    to: 'treeStateMachine.expanded',
    effect: null,
    effectArgument: null,
  },
  {
    state: 'treeStateMachine.temporarilyExpanded',
    event: 'taskGroupRevealAsked',
    guard: 'isRevealedTaskGroupOrAncestor',
    to: 'treeStateMachine.expanded',
    effect: null,
    effectArgument: null,
  },
  {
    state: 'treeStateMachine.hidden',
    event: 'taskGroupRevealAsked',
    guard: 'isRevealedTaskGroupOrAncestor',
    to: 'treeStateMachine.expanded',
    effect: null,
    effectArgument: null,
  },
]
// </generated>
