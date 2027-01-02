// File: EditDocument: a task group's show mode is written, and the writes table T-328 gives a press.
// @unit      UF-79  (docs/spec/05-07-design.md, table T-075)
// @component EditDocument, layer UseCase (table T-062)
// @purity    pure

import type { Document } from '../../entity/document-model/document/document'
import type { ScheduleData, TaskGroup } from '../../entity/document-model/schedule/schedule'
import type { DocumentCommand, EditResult } from './edit-document'
import { edited, listsOf, refused, reject, withOptional, withScheduleData } from './edit-document'
import type { TaskGroupCommandOf } from './edit-task-group'
import { withTaskGroup } from './edit-task-group'
import { transitionCellOf, type GuardTerm, type TableMachine } from '../step-by-table/step-by-table'

export type ShowModePressedTarget =
  | { readonly type: 'root'; readonly taskGroupId?: undefined }
  | { readonly type: 'taskGroup'; readonly taskGroupId: string }

export interface ShowModeEventCarried {
  readonly pressedTarget: ShowModePressedTarget
  readonly taskGroupId: string
  readonly isReparent: boolean
  readonly isIntoFoldedParent: boolean
  readonly revealTargetId: string
}

type ShowMode = NonNullable<TaskGroup['showMode']>

const ROW_STATE_KEY_PREFIX = 'showModeStateMachine.'

const ABSENT_SHOW_MODE: ShowMode = 'automatic'

const SHOW_MODES: Readonly<Record<ShowMode, true>> = {
  shown: true,
  hidden: true,
  automatic: true,
  hiddenUntilZoomIn: true,
}

type ShowModeEventValues = { readonly [carry in keyof ShowModeEventCarried]: ShowModeEventCarried[carry] | null }

interface ShowModeGuardInput {
  readonly taskGroup: TaskGroup | null
  readonly event: ShowModeEventValues
  readonly ancestors: (taskGroupId: string | null | undefined) => readonly string[]
}

type PressInput = Omit<ShowModeGuardInput, 'taskGroup'>

/** @purity pure */
function eventValuesOf(event: ShowModeEvent): ShowModeEventValues {
  return {
    pressedTarget: 'pressedTarget' in event ? event.pressedTarget : null,
    taskGroupId: 'taskGroupId' in event ? event.taskGroupId : null,
    isReparent: 'isReparent' in event ? event.isReparent : null,
    isIntoFoldedParent: 'isIntoFoldedParent' in event ? event.isIntoFoldedParent : null,
    revealTargetId: 'revealTargetId' in event ? event.revealTargetId : null,
  }
}

// Why: walks up with a step cap, so a parent cycle in a broken document cannot hang the press.
/** @purity pure */
function ancestorsOf(taskGroupId: string | null | undefined, byId: ReadonlyMap<string, TaskGroup>): readonly string[] {
  const found: string[] = []
  let parentId = taskGroupId == null ? undefined : byId.get(taskGroupId)?.parentTaskGroupId
  for (let steps = 0; parentId !== undefined && steps <= byId.size; steps++) {
    found.push(parentId)
    parentId = byId.get(parentId)?.parentTaskGroupId
  }
  return found
}

// Spec: T-328, HR-3
/** @purity pure */
function pressInputOf(taskGroups: readonly TaskGroup[], event: ShowModeEvent): PressInput {
  const byId = new Map(taskGroups.map((taskGroup) => [taskGroup.id, taskGroup]))
  return { event: eventValuesOf(event), ancestors: (taskGroupId) => ancestorsOf(taskGroupId, byId) }
}

/** @purity pure */
function isShowMode(value: string): value is ShowMode {
  return Object.hasOwn(SHOW_MODES, value)
}

// Why: automatic is the absence of a designation, so the key goes and a file read back holds the same task group (IMPS-2436).
/** @purity pure */
export function withShowMode(taskGroup: TaskGroup, showMode: ShowMode | undefined): TaskGroup {
  return withOptional(taskGroup, 'showMode', showMode === ABSENT_SHOW_MODE ? undefined : showMode)
}

/** @purity pure */
function heldShowModeOf(taskGroup: TaskGroup): ShowMode {
  return taskGroup.showMode ?? ABSENT_SHOW_MODE
}

// Spec: T-328, AT-153
/** @purity pure */
function nextShowModeOf(taskGroup: TaskGroup, event: ShowModeEvent, pressInput: PressInput): ShowMode {
  const held = heldShowModeOf(taskGroup)
  const input: ShowModeGuardInput = { ...pressInput, taskGroup }
  const cell = transitionCellOf(SHOW_MODE_MACHINE, held, event.type, (term) => isTermHeld(term, input))
  if (cell === undefined) return held
  if (!isShowMode(cell.to)) throw new Error(`table T-328 moves a task group to no AT-153 value: ${ROW_STATE_KEY_PREFIX}${cell.to}`)
  return cell.to
}

// Spec: T-328, AT-153
/** @purity pure */
function changedShowModesOf(taskGroups: readonly TaskGroup[], event: ShowModeEvent): ReadonlyMap<string, ShowMode> {
  const pressInput = pressInputOf(taskGroups, event)
  const changed = new Map<string, ShowMode>()
  for (const taskGroup of taskGroups) {
    const showMode = nextShowModeOf(taskGroup, event, pressInput)
    if (showMode !== heldShowModeOf(taskGroup)) changed.set(taskGroup.id, showMode)
  }
  return changed
}

// Spec: T-328, FR-018, UN-14, IMPS-778, HR-1a, TD-2, TD-3, FR-098, IMPS-1982, IMPS-1984
/** @purity pure */
export function showModeWritesFor(data: ScheduleData, event: ShowModeEvent): readonly DocumentCommand[] {
  return [...changedShowModesOf(listsOf(data).taskGroups, event)].map(
    ([taskGroupId, showMode]): DocumentCommand => ({ type: 'setTaskGroupShowMode', taskGroupId, showMode }),
  )
}

// Spec: T-328, AT-153
/** @purity pure */
function editedByTheCellsOf(document: Document, event: ShowModeEvent): EditResult {
  const taskGroups = listsOf(document.scheduleData).taskGroups
  const changed = changedShowModesOf(taskGroups, event)
  if (changed.size === 0) return edited(document)
  return edited(withScheduleData(document, {
    taskGroups: taskGroups.map(/** @purity pure */ (taskGroup) => {
      const showMode = changed.get(taskGroup.id)
      return showMode === undefined ? taskGroup : withShowMode(taskGroup, showMode)
    }),
  }))
}

type ShowModeButtonCommand = TaskGroupCommandOf<'expandOneLevel' | 'expandBelow' | 'collapseBelow' | 'retractIntoParent'>

interface ShowModeButton {
  readonly row: string
  readonly event: Extract<ShowModeEvent, { readonly pressedTarget: unknown }>['type']
}

const SHOW_MODE_BUTTON_OF_COMMAND: Readonly<Record<ShowModeButtonCommand['type'], ShowModeButton>> = {
  expandOneLevel: { row: 'CM-113', event: 'expandOneLevelPressed' },
  expandBelow: { row: 'CM-114', event: 'expandBelowPressed' },
  collapseBelow: { row: 'CM-115', event: 'collapseBelowPressed' },
  retractIntoParent: { row: 'CM-116', event: 'retractIntoParentPressed' },
}

// Spec: CM-113, CM-114, CM-115, CM-116, T-328, FR-004, HF-3
// Why: a person's press (JDG-3672): the cells of table T-328 the buttons write; the root has no Retract Into Parent.
/** @purity pure */
export function showModeButtonPressed(
  document: Document,
  command: ShowModeButtonCommand,
  byId: ReadonlyMap<string, TaskGroup>,
): EditResult {
  const button = SHOW_MODE_BUTTON_OF_COMMAND[command.type]
  const target = command.pressedTarget
  if (target.type === 'taskGroup' && !byId.has(target.taskGroupId)) {
    return refused([reject(button.row, 'FR-004', `no such task group: ${target.taskGroupId}`)])
  }
  if (target.type === 'root' && command.type === 'retractIntoParent') {
    return refused([reject(button.row, 'HF-3', 'the root has no parent to retract into')])
  }
  return editedByTheCellsOf(document, { type: button.event, pressedTarget: target })
}

// Spec: CM-85, FR-004, AT-153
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
    return refused([reject('CM-85', 'FR-004', `not a show mode (shown, hidden, automatic or hiddenUntilZoomIn): ${command.showMode}`)])
  }
  if (heldShowModeOf(taskGroup) === command.showMode) return edited(document)
  return edited(withTaskGroup(document, withShowMode(taskGroup, command.showMode)))
}

// Spec: CM-72, HF-8, T-328, FR-055, IMPS-806
/** @purity pure */
export function setTaskGroupShowModesToAutomaticExceptHidden(document: Document): EditResult {
  return editedByTheCellsOf(document, { type: 'fitPressed' })
}

// <generated -- do not edit by hand>
// From docs/spec/_source/state-machines.json, region taskGroupTree (table T-328).
// Rebuild: npm run gen (tools/generate_state_machine_types.py).

export type ShowModeKey =
  | 'taskGroupTree'
  | 'showModeStateMachine.shown'
  | 'showModeStateMachine.hidden'
  | 'showModeStateMachine.automatic'
  | 'showModeStateMachine.hiddenUntilZoomIn'

export type ShowModeEvent =
  | { readonly type: 'expandOneLevelPressed'; readonly pressedTarget: ShowModeEventCarried['pressedTarget'] }
  | { readonly type: 'expandBelowPressed'; readonly pressedTarget: ShowModeEventCarried['pressedTarget'] }
  | { readonly type: 'collapseBelowPressed'; readonly pressedTarget: ShowModeEventCarried['pressedTarget'] }
  | { readonly type: 'retractIntoParentPressed'; readonly pressedTarget: ShowModeEventCarried['pressedTarget'] }
  | { readonly type: 'childTaskGroupAddPressed'; readonly pressedTarget: ShowModeEventCarried['pressedTarget'] }
  | { readonly type: 'taskGroupDropped'; readonly taskGroupId: ShowModeEventCarried['taskGroupId']; readonly isReparent: ShowModeEventCarried['isReparent']; readonly isIntoFoldedParent: ShowModeEventCarried['isIntoFoldedParent'] }
  | { readonly type: 'fitPressed' }
  | { readonly type: 'verticalZoomInRequested' }
  | { readonly type: 'taskGroupRevealAsked'; readonly revealTargetId: ShowModeEventCarried['revealTargetId'] }

export type ShowModeEffectName = never

export type ShowModeGuardName =
  | 'isAtOrBelowPressedTaskGroup'
  | 'isBelowPressedTarget'
  | 'isChildOfPressedTarget'
  | 'isOnPathToPressedTaskGroup'
  | 'isDroppedTaskGroup'
  | 'isReparent'
  | 'isIntoFoldedParent'
  | 'isRevealTarget'
  | 'isAncestorOfRevealTarget'

export interface ShowModeTransition {
  readonly state: ShowModeKey
  readonly event: ShowModeEvent['type']
  readonly guard: string | null
  readonly to: string
  readonly effect: ShowModeEffectName | null
  readonly effectArgument: string | null
}

const SHOW_MODE_GUARDS = {
  isAtOrBelowPressedTaskGroup: ({ taskGroup, event, ancestors }: ShowModeGuardInput): boolean =>
    event.pressedTarget?.type === 'taskGroup'
      && ((taskGroup?.id === event.pressedTarget?.taskGroupId) || (ancestors(taskGroup?.id) as readonly unknown[]).includes(event.pressedTarget?.taskGroupId)),
  isBelowPressedTarget: ({ taskGroup, event, ancestors }: ShowModeGuardInput): boolean =>
    event.pressedTarget?.type === 'root'
      || (event.pressedTarget?.type === 'taskGroup') && (ancestors(taskGroup?.id) as readonly unknown[]).includes(event.pressedTarget?.taskGroupId),
  isChildOfPressedTarget: ({ taskGroup, event }: ShowModeGuardInput): boolean =>
    (event.pressedTarget?.type === 'root') && (taskGroup?.parentTaskGroupId == null)
      || (event.pressedTarget?.type === 'taskGroup') && (taskGroup?.parentTaskGroupId === event.pressedTarget?.taskGroupId),
  isOnPathToPressedTaskGroup: ({ taskGroup, event, ancestors }: ShowModeGuardInput): boolean =>
    event.pressedTarget?.type === 'taskGroup'
      && ((taskGroup?.id === event.pressedTarget?.taskGroupId) || (ancestors(event.pressedTarget?.taskGroupId) as readonly unknown[]).includes(taskGroup?.id)),
  isDroppedTaskGroup: ({ taskGroup, event }: ShowModeGuardInput): boolean =>
    taskGroup?.id === event.taskGroupId,
  isReparent: ({ event }: ShowModeGuardInput): boolean => event.isReparent === true,
  isIntoFoldedParent: ({ event }: ShowModeGuardInput): boolean => event.isIntoFoldedParent === true,
  isRevealTarget: ({ taskGroup, event }: ShowModeGuardInput): boolean =>
    taskGroup?.id === event.revealTargetId,
  isAncestorOfRevealTarget: ({ taskGroup, event, ancestors }: ShowModeGuardInput): boolean =>
    (ancestors(event.revealTargetId) as readonly unknown[]).includes(taskGroup?.id),
}

const SHOW_MODE_TRANSITIONS: readonly ShowModeTransition[] = [
  {
    state: 'showModeStateMachine.hidden',
    event: 'expandOneLevelPressed',
    guard: 'isChildOfPressedTarget',
    to: 'showModeStateMachine.shown',
    effect: null,
    effectArgument: null,
  },
  {
    state: 'showModeStateMachine.hidden',
    event: 'expandOneLevelPressed',
    guard: 'isOnPathToPressedTaskGroup',
    to: 'showModeStateMachine.automatic',
    effect: null,
    effectArgument: null,
  },
  {
    state: 'showModeStateMachine.automatic',
    event: 'expandOneLevelPressed',
    guard: 'isChildOfPressedTarget',
    to: 'showModeStateMachine.shown',
    effect: null,
    effectArgument: null,
  },
  {
    state: 'showModeStateMachine.hiddenUntilZoomIn',
    event: 'expandOneLevelPressed',
    guard: 'isChildOfPressedTarget',
    to: 'showModeStateMachine.shown',
    effect: null,
    effectArgument: null,
  },
  {
    state: 'showModeStateMachine.hiddenUntilZoomIn',
    event: 'expandOneLevelPressed',
    guard: 'isOnPathToPressedTaskGroup',
    to: 'showModeStateMachine.automatic',
    effect: null,
    effectArgument: null,
  },
  {
    state: 'showModeStateMachine.hidden',
    event: 'expandBelowPressed',
    guard: 'isBelowPressedTarget',
    to: 'showModeStateMachine.shown',
    effect: null,
    effectArgument: null,
  },
  {
    state: 'showModeStateMachine.hidden',
    event: 'expandBelowPressed',
    guard: 'isOnPathToPressedTaskGroup',
    to: 'showModeStateMachine.automatic',
    effect: null,
    effectArgument: null,
  },
  {
    state: 'showModeStateMachine.automatic',
    event: 'expandBelowPressed',
    guard: 'isBelowPressedTarget',
    to: 'showModeStateMachine.shown',
    effect: null,
    effectArgument: null,
  },
  {
    state: 'showModeStateMachine.hiddenUntilZoomIn',
    event: 'expandBelowPressed',
    guard: 'isBelowPressedTarget',
    to: 'showModeStateMachine.shown',
    effect: null,
    effectArgument: null,
  },
  {
    state: 'showModeStateMachine.hiddenUntilZoomIn',
    event: 'expandBelowPressed',
    guard: 'isOnPathToPressedTaskGroup',
    to: 'showModeStateMachine.automatic',
    effect: null,
    effectArgument: null,
  },
  {
    state: 'showModeStateMachine.shown',
    event: 'collapseBelowPressed',
    guard: 'isBelowPressedTarget',
    to: 'showModeStateMachine.hiddenUntilZoomIn',
    effect: null,
    effectArgument: null,
  },
  {
    state: 'showModeStateMachine.automatic',
    event: 'collapseBelowPressed',
    guard: 'isBelowPressedTarget',
    to: 'showModeStateMachine.hiddenUntilZoomIn',
    effect: null,
    effectArgument: null,
  },
  {
    state: 'showModeStateMachine.shown',
    event: 'retractIntoParentPressed',
    guard: 'isAtOrBelowPressedTaskGroup',
    to: 'showModeStateMachine.hidden',
    effect: null,
    effectArgument: null,
  },
  {
    state: 'showModeStateMachine.automatic',
    event: 'retractIntoParentPressed',
    guard: 'isAtOrBelowPressedTaskGroup',
    to: 'showModeStateMachine.hidden',
    effect: null,
    effectArgument: null,
  },
  {
    state: 'showModeStateMachine.hiddenUntilZoomIn',
    event: 'retractIntoParentPressed',
    guard: 'isAtOrBelowPressedTaskGroup',
    to: 'showModeStateMachine.hidden',
    effect: null,
    effectArgument: null,
  },
  {
    state: 'showModeStateMachine.hidden',
    event: 'childTaskGroupAddPressed',
    guard: 'isOnPathToPressedTaskGroup',
    to: 'showModeStateMachine.automatic',
    effect: null,
    effectArgument: null,
  },
  {
    state: 'showModeStateMachine.hiddenUntilZoomIn',
    event: 'childTaskGroupAddPressed',
    guard: 'isOnPathToPressedTaskGroup',
    to: 'showModeStateMachine.automatic',
    effect: null,
    effectArgument: null,
  },
  {
    state: 'showModeStateMachine.hidden',
    event: 'taskGroupDropped',
    guard: 'isDroppedTaskGroup & isReparent & not isIntoFoldedParent',
    to: 'showModeStateMachine.shown',
    effect: null,
    effectArgument: null,
  },
  {
    state: 'showModeStateMachine.hidden',
    event: 'taskGroupDropped',
    guard: 'isDroppedTaskGroup & isReparent & isIntoFoldedParent',
    to: 'showModeStateMachine.hiddenUntilZoomIn',
    effect: null,
    effectArgument: null,
  },
  {
    state: 'showModeStateMachine.automatic',
    event: 'taskGroupDropped',
    guard: 'isDroppedTaskGroup & isReparent & not isIntoFoldedParent',
    to: 'showModeStateMachine.shown',
    effect: null,
    effectArgument: null,
  },
  {
    state: 'showModeStateMachine.automatic',
    event: 'taskGroupDropped',
    guard: 'isDroppedTaskGroup & isReparent & isIntoFoldedParent',
    to: 'showModeStateMachine.hiddenUntilZoomIn',
    effect: null,
    effectArgument: null,
  },
  {
    state: 'showModeStateMachine.hiddenUntilZoomIn',
    event: 'taskGroupDropped',
    guard: 'isDroppedTaskGroup & isReparent & not isIntoFoldedParent',
    to: 'showModeStateMachine.shown',
    effect: null,
    effectArgument: null,
  },
  {
    state: 'showModeStateMachine.shown',
    event: 'taskGroupDropped',
    guard: 'isDroppedTaskGroup & isReparent & isIntoFoldedParent',
    to: 'showModeStateMachine.hiddenUntilZoomIn',
    effect: null,
    effectArgument: null,
  },
  {
    state: 'showModeStateMachine.shown',
    event: 'fitPressed',
    guard: null,
    to: 'showModeStateMachine.automatic',
    effect: null,
    effectArgument: null,
  },
  {
    state: 'showModeStateMachine.hiddenUntilZoomIn',
    event: 'fitPressed',
    guard: null,
    to: 'showModeStateMachine.automatic',
    effect: null,
    effectArgument: null,
  },
  {
    state: 'showModeStateMachine.hiddenUntilZoomIn',
    event: 'verticalZoomInRequested',
    guard: null,
    to: 'showModeStateMachine.automatic',
    effect: null,
    effectArgument: null,
  },
  {
    state: 'showModeStateMachine.hidden',
    event: 'taskGroupRevealAsked',
    guard: 'isRevealTarget',
    to: 'showModeStateMachine.shown',
    effect: null,
    effectArgument: null,
  },
  {
    state: 'showModeStateMachine.hidden',
    event: 'taskGroupRevealAsked',
    guard: 'isAncestorOfRevealTarget',
    to: 'showModeStateMachine.automatic',
    effect: null,
    effectArgument: null,
  },
  {
    state: 'showModeStateMachine.automatic',
    event: 'taskGroupRevealAsked',
    guard: 'isRevealTarget',
    to: 'showModeStateMachine.shown',
    effect: null,
    effectArgument: null,
  },
  {
    state: 'showModeStateMachine.hiddenUntilZoomIn',
    event: 'taskGroupRevealAsked',
    guard: 'isRevealTarget',
    to: 'showModeStateMachine.shown',
    effect: null,
    effectArgument: null,
  },
  {
    state: 'showModeStateMachine.hiddenUntilZoomIn',
    event: 'taskGroupRevealAsked',
    guard: 'isAncestorOfRevealTarget',
    to: 'showModeStateMachine.automatic',
    effect: null,
    effectArgument: null,
  },
]
// </generated>

// Why: a guard or target the generated rows name outside this unit is a broken build (RVF-50), so it throws once, here, at load.
/** @purity pure */
function guardTermsOf(guard: string | null): readonly GuardTerm<ShowModeGuardName>[] {
  return (guard === null ? [] : guard.split(' & ')).map(/** @purity pure */ (text): GuardTerm<ShowModeGuardName> => {
    const name = text.startsWith('not ') ? text.slice('not '.length) : text
    if (!Object.hasOwn(SHOW_MODE_GUARDS, name)) throw new Error(`table T-328 names a guard this unit does not hold: ${name}`)
    return text === name ? { name: name as ShowModeGuardName } : { name: name as ShowModeGuardName, not: true }
  })
}

// Spec: T-328
// Why: the rows keep the order the manuscript gave them, and transitionCellOf takes the first whose guard holds.
/** @purity pure */
function showModeMachineOf(rows: readonly ShowModeTransition[]): TableMachine<ShowModeEvent['type'], ShowModeGuardName, never> {
  const cells = new Map<string, Map<string, { guard: readonly GuardTerm<ShowModeGuardName>[]; to: string }[]>>()
  for (const row of rows) {
    const byState = cells.get(row.event) ?? new Map()
    const state = row.state.slice(ROW_STATE_KEY_PREFIX.length)
    byState.set(state, [...(byState.get(state) ?? []), { guard: guardTermsOf(row.guard), to: row.to.slice(ROW_STATE_KEY_PREFIX.length) }])
    cells.set(row.event, byState)
  }
  const cellsOf = Object.fromEntries([...cells].map(([event, byState]) => [event, Object.fromEntries(byState)]))
  return { name: 'showModeStateMachine', cells: cellsOf }
}

const SHOW_MODE_MACHINE = showModeMachineOf(SHOW_MODE_TRANSITIONS)

/** @purity pure */
function isTermHeld(term: GuardTerm<ShowModeGuardName>, input: ShowModeGuardInput): boolean {
  if ('in' in term) throw new Error(`table T-328 has one machine, so no term reads another: in ${term.in}`)
  return SHOW_MODE_GUARDS[term.name](input) !== (term.not === true)
}
