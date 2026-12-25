// File: InputCommandTranslator: the task group fold, open, hide and add entrances (T-015, T-051, T-328).
// @unit      UF-96   (docs/spec/05-07-design.md, table T-075)
// @component InputCommandTranslator, layer Adapter (table T-062)
// @purity    pure

import { SETTINGS_CONSTANTS } from '../../entity/document-model/document-settings/document-settings'
import { taskGroupDepthOf, type TaskGroup } from '../../entity/document-model/schedule/schedule'
import {
  allOneLevelPressOf,
  isDroppedByShowMode,
  keptInViewByShowMode,
} from '../../entity/layout-engine/schedule-layout/schedule-layout'
import { DEFAULT_TASK_GROUP_NAME } from '../screen-renderer/screen-renderer'
import { showModeWritesFor, type DocumentCommand } from '../../use-case/edit-document/edit-document'
import { taskGroupStandUpWrites, taskGroupTreeWrites } from '../../use-case/arrange-task-groups/arrange-task-groups'
import {
  CONSUMED_ELSEWHERE,
  ENTRY,
  acted,
  changed,
  changedAndCreated,
  foldsOrNothing,
  nothingToDo,
  taskGroupDepthOfGroup,
  taskGroupsById,
  type InputContext,
  type TranslatedInput,
  settingsOf,
  parentIdOf,
} from './input-command-translator'
import { zoomOnScreen } from './zoom-and-fit'

type ShowModeEvent = Parameters<typeof showModeWritesFor>[1]

const ROOT_PRESSED = { type: 'root' } as const

const EXPAND_ALL_ONE_LEVEL_ENTRY = 'IC-172'

const COLLAPSE_ALL_ONE_LEVEL_ENTRY = 'IC-173'

type AllOneLevelPress = Parameters<typeof allOneLevelPressOf>[4]

/** @purity pure */
function taskGroupPressed(taskGroupId: string): { readonly type: 'taskGroup'; readonly taskGroupId: string } {
  return { type: 'taskGroup', taskGroupId }
}

// Spec: T-109, T-328
// Why: null for an entry that is not one of the task group tree's, so the caller reads its next entries.
/** @purity pure */
export function commandFromTaskGroupPanelEntry(entry: string, taskGroupId: string | null, context: InputContext): TranslatedInput | null {
  switch (entry) {
    case ENTRY.taskGroupExpanderOpen:
    case ENTRY.taskGroupExpanderClose:
    case ENTRY.taskGroupExpanderCloseBelow:
    case ENTRY.taskGroupExpanderOpenOneLevel:
    case ENTRY.taskGroupAddChild:
    case ENTRY.taskGroupPin:
    case ENTRY.taskGroupDelete:
      return commandFromRowEntry(entry, taskGroupId, context)
    case ENTRY.taskGroupExpanderOpenAll:
      return commandFromRowExpanderOpenAll(context)
    case ENTRY.taskGroupExpanderCloseAll:
      return commandFromRowExpanderCloseAll(context)
    case ENTRY.taskGroupExpanderOpenLevelZero:
      return commandFromRowExpanderOpenLevelZero(context)
    case EXPAND_ALL_ONE_LEVEL_ENTRY:
      return commandFromAllOneLevel(context, 'expandAllOneLevel')
    case COLLAPSE_ALL_ONE_LEVEL_ENTRY:
      return commandFromAllOneLevel(context, 'collapseAllOneLevel')
    case ENTRY.taskGroupAddTopTaskGroup:
      return taskGroupStoodUp(context, null)
    case ENTRY.taskGroupDeleteAll:
      return everyTaskGroupDeleted(context)
    default:
      return null
  }
}

// Spec: IC-74, HF-10, T-328, HR-1, IMPS-1990
/** @purity pure */
export function commandFromRowExpanderOpenAll(context: InputContext): TranslatedInput {
  // Trap: judged here, not by the write: opening nothing is silent, and FR-029 wants the reason told.
  if (!isEveryTaskGroupOpenArmed(context)) return nothingToDo('noFoldedTaskGroupAtAll')
  return foldsOrNothing(treeWritesOf(context, { type: 'expandBelowPressed', pressedTarget: ROOT_PRESSED }), 'noFoldedTaskGroupAtAll')
}

// Spec: IC-78, HF-12, T-328, IMPS-1990
/** @purity pure */
export function commandFromRowExpanderCloseAll(context: InputContext): TranslatedInput {
  if (!hasATaskGroupToCollapse(context)) return nothingToDo('noUnfoldedTaskGroupAtAll')
  return foldsOrNothing(treeWritesOf(context, { type: 'collapseBelowPressed', pressedTarget: ROOT_PRESSED }), 'noUnfoldedTaskGroupAtAll')
}

// Spec: IC-92, HF-16, T-328, IMPS-1990, IMPS-1979
/** @purity pure */
export function commandFromRowExpanderOpenLevelZero(context: InputContext): TranslatedInput {
  const collapsed = collapsedIdsOf(context)
  const hasACollapsedTopTaskGroup = (context.document.scheduleData.taskGroups ?? []).some(
    (taskGroup) => parentIdOf(taskGroup) === null && collapsed.has(taskGroup.id),
  )
  if (!hasACollapsedTopTaskGroup) return nothingToDo(null)
  return foldsOrNothing(treeWritesOf(context, { type: 'expandOneLevelPressed', pressedTarget: ROOT_PRESSED }), null)
}

// Spec: IC-172, IC-173, HF-22, HF-23, HR-9, HR-10, T-328, UN-14, IMPS-1979, IMPS-1980
// Why: one list is one undo step; no two targets share a task group below them, so one document serves them all.
/** @purity pure */
export function commandFromAllOneLevel(context: InputContext, press: AllOneLevelPress): TranslatedInput {
  const taskGroups = context.document.scheduleData.taskGroups ?? []
  const pinned = new Set(settingsOf(context.document).pinnedTaskGroupIds ?? [])
  const { targets, isArmed } = allOneLevelPressOf(taskGroups, zoomOnScreen(context).depth, collapsedIdsOf(context), pinned, press)
  if (!isArmed) return nothingToDo(null)
  const type = press === 'expandAllOneLevel' ? 'expandOneLevelPressed' : 'collapseBelowPressed'
  const writes = new Map<string, DocumentCommand>()
  for (const target of targets) {
    for (const write of treeWritesOf(context, { type, pressedTarget: target === null ? ROOT_PRESSED : taskGroupPressed(target) })) {
      if (write.type === 'setTaskGroupShowMode') writes.set(write.taskGroupId, write)
    }
  }
  return foldsOrNothing([...writes.values()], null)
}

// Spec: IC-58, IC-59, IC-60, IC-77, IC-82, IC-90, IC-91, T-328, HF-11, HF-3, HR-4, HR-5, HR-7, IMPS-1973, IMPS-793
/** @purity pure */
export function commandFromRowEntry(
  entry: string,
  taskGroupId: string | null,
  context: InputContext,
): TranslatedInput {
  if (taskGroupId === null) return CONSUMED_ELSEWHERE

  if (entry === ENTRY.taskGroupPin) return pinToggled(context, taskGroupId)

  if (entry === ENTRY.taskGroupDelete) return taskGroupDeleted(context, taskGroupId)

  if (entry === ENTRY.taskGroupExpanderCloseBelow) {
    if (!hasATaskGroupToCollapseBelow(context, taskGroupId)) {
      return nothingToDo('noUnfoldedTaskGroupBelow')
    }
    return foldsOrNothing(
      treeWritesOf(context, { type: 'collapseBelowPressed', pressedTarget: taskGroupPressed(taskGroupId) }),
      'noUnfoldedTaskGroupBelow',
    )
  }

  if (entry === ENTRY.taskGroupExpanderOpenOneLevel) {
    if (!isOpenOneLevelArmed(context, taskGroupId)) return nothingToDo('taskGroupIsOpenWithNoHiddenChild')
    return foldsOrNothing(
      treeWritesOf(context, { type: 'expandOneLevelPressed', pressedTarget: taskGroupPressed(taskGroupId) }),
      'taskGroupIsOpenWithNoHiddenChild',
    )
  }

  if (entry === ENTRY.taskGroupAddChild) {
    const parentDepth = taskGroupDepthOfGroup(context, taskGroupId)
    if (parentDepth >= SETTINGS_CONSTANTS.maxGroupDepth) {
      return nothingToDo('taskGroupIsAtTheDeepestLevel')
    }
    return taskGroupStoodUp(context, taskGroupId)
  }

  if (entry === ENTRY.taskGroupExpanderOpen) {
    if (!isOpenAllBelowArmed(context, taskGroupId)) return nothingToDo('noFoldedTaskGroupBelow')
    return foldsOrNothing(
      treeWritesOf(context, { type: 'expandBelowPressed', pressedTarget: taskGroupPressed(taskGroupId) }),
      'noFoldedTaskGroupBelow',
    )
  }

  return retractedIntoParent(context, taskGroupId)
}

/** @purity pure */
function retractedIntoParent(context: InputContext, taskGroupId: string): TranslatedInput {
  return foldsOrNothing(treeWritesOf(context, { type: 'retractIntoParentPressed', pressedTarget: taskGroupPressed(taskGroupId) }), null)
}

// Trap: read the document, not the drawn task group: against a stale picture the pin never comes off.
/** @purity pure */
function pinToggled(context: InputContext, taskGroupId: string): TranslatedInput {
  const isPinned = (settingsOf(context.document).pinnedTaskGroupIds ?? []).includes(taskGroupId)
  return changed([isPinned ? { type: 'unpinTaskGroup', taskGroupId } : { type: 'pinTaskGroup', taskGroupId }])
}

/** @purity pure */
function taskGroupDeleted(_context: InputContext, taskGroupId: string): TranslatedInput {
  return changed([{ type: 'deleteTaskGroup', taskGroupId: taskGroupId }])
}

// Spec: HF-20, CD-6, IC-106, T-328, IMPS-1989
// Why: CM-27 once per top task group in one bundle: one undo unit, and the task group rule of T-050 sees the last go.
/** @purity pure */
export function everyTaskGroupDeleted(context: InputContext): TranslatedInput {
  const document = context.document
  const deletes: DocumentCommand[] = (document.scheduleData.taskGroups ?? [])
    .filter((taskGroup) => parentIdOf(taskGroup) === null)
    .map((taskGroup): DocumentCommand => ({ type: 'deleteTaskGroup', taskGroupId: taskGroup.id }))
  if (deletes.length === 0) return CONSUMED_ELSEWHERE
  return acted({ kind: 'changeDocument', writes: [deletes], question: 'QN-10' })
}

/** @purity pure */
export function treeWritesOf(context: InputContext, event: ShowModeEvent): readonly DocumentCommand[] {
  return taskGroupTreeWrites(context.document, event)
}

/** @purity pure */
function placedRowIdsOf(context: InputContext): ReadonlySet<string> {
  return new Set(context.layout.taskGroups.map((taskGroup) => taskGroup.taskGroupId))
}

// Spec: IMPS-1979, T-329, TD-1, TD-2, TD-3, TD-4, TD-5, TD-6, TD-7, FR-018
// Why: rows TD-1 to TD-7 decide it, never the schedule filter (TD-8) or the scroll; a placed task group is drawn.
/** @purity pure */
function collapsedIdsOf(context: InputContext): ReadonlySet<string> {
  const placed = placedRowIdsOf(context)
  const taskGroups = context.document.scheduleData.taskGroups ?? []
  const byId = taskGroupsById(taskGroups)
  const pinned = new Set(settingsOf(context.document).pinnedTaskGroupIds ?? [])
  const unhidden = taskGroups.filter(/** @purity pure */ (taskGroup) => !isDroppedByShowMode(taskGroup, byId, pinned))
  const unhiddenIds = new Set(unhidden.map((taskGroup) => taskGroup.id))
  const keptByShown = keptInViewByShowMode(unhidden)
  const depthLimit = zoomOnScreen(context).depth
  /** @purity pure */
  const isDrawnByTheTree = (taskGroup: TaskGroup): boolean =>
    unhiddenIds.has(taskGroup.id) &&
    (taskGroupDepthOf(byId, taskGroup) <= depthLimit || pinned.has(taskGroup.id) || keptByShown.has(taskGroup.id))
  return new Set(
    taskGroups.filter((taskGroup) => !placed.has(taskGroup.id) && !isDrawnByTheTree(taskGroup)).map((taskGroup) => taskGroup.id),
  )
}

// Spec: IC-74, HF-10, RS-31, IMPS-1979, IMPS-1981
// Trap: task-group-panel.ts arms IC-74, IC-58 and IC-90 by these three same tests; change both together.
/** @purity pure */
function isEveryTaskGroupOpenArmed(context: InputContext): boolean {
  return collapsedIdsOf(context).size > 0
}

// Spec: IC-58, HF-2, RS-28, IMPS-1979, IMPS-1981, IMPS-1980
/** @purity pure */
function isOpenAllBelowArmed(context: InputContext, taskGroupId: string): boolean {
  const collapsed = collapsedIdsOf(context)
  if (collapsed.has(taskGroupId)) return false
  const schedule = context.document.scheduleData
  const parentOf = new Map((schedule.taskGroups ?? []).map((one) => [one.id, parentIdOf(one)] as const))
  return (schedule.taskGroups ?? []).some(
    (taskGroup) => collapsed.has(taskGroup.id) && isTaskGroupUnder(parentOf, parentIdOf(taskGroup), taskGroupId),
  )
}

// Spec: IC-90, HF-13, RS-30, IMPS-1979, HR-7
/** @purity pure */
function isOpenOneLevelArmed(context: InputContext, taskGroupId: string): boolean {
  const collapsed = collapsedIdsOf(context)
  if (collapsed.has(taskGroupId)) return false
  return (context.document.scheduleData.taskGroups ?? []).some(
    (child) => parentIdOf(child) === taskGroupId && collapsed.has(child.id),
  )
}

// Spec: HF-14, HF-17, T-328, AT-153, HR-8
/** @purity pure */
export function taskGroupStoodUp(context: InputContext, parentTaskGroupId: string | null): TranslatedInput {
  const newTaskGroupId = context.newTaskGroupId
  const standUp = { newTaskGroupId, parentTaskGroupId, defaultTaskGroupName: DEFAULT_TASK_GROUP_NAME }
  return changedAndCreated([taskGroupStandUpWrites(context.document, standUp)], { kind: 'taskGroup', taskGroupId: newTaskGroupId })
}

/** @purity pure */
function taskGroupsToCollapseOf(context: InputContext): readonly TaskGroup[] {
  const collapsed = collapsedIdsOf(context)
  const pinned = new Set(settingsOf(context.document).pinnedTaskGroupIds ?? [])
  return (context.document.scheduleData.taskGroups ?? []).filter((one) => !collapsed.has(one.id) && !pinned.has(one.id))
}

// Spec: IC-77, HF-11, RS-29, IMPS-1979, IMPS-1980
/** @purity pure */
function hasATaskGroupToCollapseBelow(context: InputContext, taskGroupId: string): boolean {
  if (collapsedIdsOf(context).has(taskGroupId)) return false
  const parentOf = new Map((context.document.scheduleData.taskGroups ?? []).map((one) => [one.id, parentIdOf(one)] as const))
  return taskGroupsToCollapseOf(context).some((taskGroup) => isTaskGroupUnder(parentOf, parentIdOf(taskGroup), taskGroupId))
}

// Spec: IC-78, HF-12, RS-32, IMPS-1979, IMPS-1980
/** @purity pure */
function hasATaskGroupToCollapse(context: InputContext): boolean {
  return taskGroupsToCollapseOf(context).length > 0
}

/** @purity pure */
function isTaskGroupUnder(
  parentOf: ReadonlyMap<string, string | null>,
  parentId: string | null,
  ancestorId: string,
): boolean {
  const climbed = new Set<string>()
  let at = parentId
  while (at !== null && !climbed.has(at)) {
    if (at === ancestorId) return true
    climbed.add(at)
    at = parentOf.get(at) ?? null
  }
  return false
}
