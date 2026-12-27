// Unit tests: T1 commit 1 only -- the table-driven show-mode cells answer every case as the hand-written lookup they replaced.

import { describe, expect, it } from 'vitest'

import type { ScheduleData, TaskGroup } from '../../src/entity/document-model/schedule/schedule'
import { showModeWritesFor, type ShowModeEvent } from '../../src/use-case/edit-document/task-group-folding'

type ShowModePressedTarget =
  | { readonly type: 'root'; readonly taskGroupId?: undefined }
  | { readonly type: 'taskGroup'; readonly taskGroupId: string }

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

interface ShowModeEventCarried {
  readonly pressedTarget: ShowModePressedTarget
  readonly taskGroupId: string
  readonly isReparent: boolean
  readonly isIntoFoldedParent: boolean
  readonly revealTargetId: string
}

type ShowModeKey =
  | 'taskGroupTree'
  | 'showModeStateMachine.shown'
  | 'showModeStateMachine.hidden'
  | 'showModeStateMachine.automatic'
  | 'showModeStateMachine.hiddenUntilZoomIn'

type ShowModeEffectName = never

type ShowModeGuardName =
  | 'isAtOrBelowPressedTaskGroup'
  | 'isBelowPressedTarget'
  | 'isChildOfPressedTarget'
  | 'isOnPathToPressedTaskGroup'
  | 'isDroppedTaskGroup'
  | 'isReparent'
  | 'isIntoFoldedParent'
  | 'isRevealTarget'
  | 'isAncestorOfRevealTarget'

interface ShowModeTransition {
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

// Trap: the guard is a name, "not name", or terms joined by " & " (the generator prints no other
// form); a name this unit does not hold throws rather than reading as false and moving no task group.
/** @purity pure */
function isGuardHeld(guard: string | null, input: ShowModeGuardInput): boolean {
  if (guard === null) return true
  return guard.split(' & ').every((term) =>
    term.startsWith('not ') ? !isNamedGuardHeld(term.slice('not '.length), input) : isNamedGuardHeld(term, input),
  )
}

// Why: SHOW_MODE_TRANSITIONS below is generated; a guard or target it names outside this unit is a broken build (RVF-50).
/** @purity pure */
function isNamedGuardHeld(name: string, input: ShowModeGuardInput): boolean {
  if (!isShowModeGuardName(name)) throw new Error(`table T-328 names a guard this unit does not hold: ${name}`)
  return SHOW_MODE_GUARDS[name](input)
}

/** @purity pure */
function isShowModeGuardName(name: string): name is ShowModeGuardName {
  return Object.hasOwn(SHOW_MODE_GUARDS, name)
}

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

/** @purity pure */
function heldShowModeOf(taskGroup: TaskGroup): ShowMode {
  return taskGroup.showMode ?? ABSENT_SHOW_MODE
}

// Spec: T-328, AT-153
/** @purity pure */
function legacyNextShowModeOf(taskGroup: TaskGroup, event: ShowModeEvent, pressInput: PressInput): ShowMode {
  const held = heldShowModeOf(taskGroup)
  const state = `${ROW_STATE_KEY_PREFIX}${held}`
  const input: ShowModeGuardInput = { ...pressInput, taskGroup }
  const cell = SHOW_MODE_TRANSITIONS.find(
    (branch) => branch.state === state && branch.event === event.type && isGuardHeld(branch.guard, input),
  )
  if (cell === undefined) return held
  const next = cell.to.slice(ROW_STATE_KEY_PREFIX.length)
  if (!isShowMode(next)) throw new Error(`table T-328 moves a task group to no AT-153 value: ${cell.to}`)
  return next
}

// Spec: T-328, AT-153
/** @purity pure */
function legacyChangedShowModesOf(taskGroups: readonly TaskGroup[], event: ShowModeEvent): ReadonlyMap<string, ShowMode> {
  const pressInput = pressInputOf(taskGroups, event)
  const changed = new Map<string, ShowMode>()
  for (const taskGroup of taskGroups) {
    const showMode = legacyNextShowModeOf(taskGroup, event, pressInput)
    if (showMode !== heldShowModeOf(taskGroup)) changed.set(taskGroup.id, showMode)
  }
  return changed
}


const SHAPE: readonly { readonly id: string; readonly parentTaskGroupId?: string }[] = [
  { id: 'R' },
  { id: 'P', parentTaskGroupId: 'R' },
  { id: 'C', parentTaskGroupId: 'P' },
  { id: 'G', parentTaskGroupId: 'C' },
  { id: 'GG', parentTaskGroupId: 'G' },
  { id: 'L', parentTaskGroupId: 'P' },
  { id: 'S', parentTaskGroupId: 'R' },
  { id: 'A' },
]
const MODES: readonly ShowMode[] = ['shown', 'hidden', 'automatic', 'hiddenUntilZoomIn']

const scheduleWith = (shift: number, same: boolean): ScheduleData =>
  ({
    taskGroups: SHAPE.map((row, at) => ({
      id: row.id,
      name: row.id,
      ...(row.parentTaskGroupId === undefined ? {} : { parentTaskGroupId: row.parentTaskGroupId }),
      showMode: MODES[(same ? shift : at + shift) % 4] as ShowMode,
    })),
  }) as unknown as ScheduleData

const SCHEDULES: readonly ScheduleData[] = [0, 1, 2, 3].flatMap((shift) => [scheduleWith(shift, true), scheduleWith(shift, false)])
const TARGETS: readonly ShowModePressedTarget[] = [{ type: 'root' }, ...SHAPE.map((row): ShowModePressedTarget => ({ type: 'taskGroup', taskGroupId: row.id }))]
const IDS = [...SHAPE.map((row) => row.id), 'missing']

const EVENTS: readonly ShowModeEvent[] = [
  ...TARGETS.flatMap((pressedTarget) =>
    (['expandOneLevelPressed', 'expandBelowPressed', 'collapseBelowPressed', 'retractIntoParentPressed', 'childTaskGroupAddPressed'] as const).map(
      (type): ShowModeEvent => ({ type, pressedTarget }),
    ),
  ),
  ...IDS.flatMap((taskGroupId) =>
    [false, true].flatMap((isReparent) =>
      [false, true].map((isIntoFoldedParent): ShowModeEvent => ({ type: 'taskGroupDropped', taskGroupId, isReparent, isIntoFoldedParent })),
    ),
  ),
  { type: 'fitPressed' },
  { type: 'verticalZoomInRequested' },
  ...IDS.map((revealTargetId): ShowModeEvent => ({ type: 'taskGroupRevealAsked', revealTargetId })),
]

// Spec: T-328, SD-3
describe('table-driven show-mode cells equal the hand-written lookup on every task group x event', () => {
  const cases = SCHEDULES.flatMap((schedule) => EVENTS.map((event) => [schedule, event] as const))
  it.each(cases.map((c, at) => [at, c[0], c[1]] as const))('case %i', (_at, schedule: ScheduleData, event: ShowModeEvent) => {
    const taskGroups = (schedule.taskGroups ?? []) as readonly TaskGroup[]
    const legacy = [...legacyChangedShowModesOf(taskGroups, event)]
    const table = showModeWritesFor(schedule, event).map((command) => {
      const loose = command as unknown as { readonly taskGroupId: string; readonly showMode: ShowMode }
      return [loose.taskGroupId, loose.showMode] as const
    })
    expect(table).toEqual(legacy)
  })

  it('has a full grid', () => {
    expect(cases.length).toBeGreaterThan(500)
  })
})
