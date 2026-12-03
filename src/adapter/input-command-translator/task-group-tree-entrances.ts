// File: InputCommandTranslator: the task group fold, open, hide and add entrances (T-015, T-051, T-328).
// @unit      UF-96   (docs/spec/05-07-design.md, table T-075)
// @component InputCommandTranslator, layer Adapter (table T-062)
// @purity    pure

import { SETTINGS_CONSTANTS } from '../../entity/document-model/document-settings/document-settings'
import { keptInViewByShowMode } from '../../entity/layout-engine/schedule-layout/schedule-layout'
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
  if (!isATopTaskGroupPlaced(context)) return nothingToDo('noUnfoldedTaskGroupAtAll')
  return foldsOrNothing(treeWritesOf(context, { type: 'collapseBelowPressed', pressedTarget: ROOT_PRESSED }), 'noUnfoldedTaskGroupAtAll')
}

// Spec: IC-92, HF-16, T-328, IMPS-1990
/** @purity pure */
export function commandFromRowExpanderOpenLevelZero(context: InputContext): TranslatedInput {
  const placed = placedRowIdsOf(context)
  const hasAnUnplacedTopTaskGroup = (context.document.scheduleData.taskGroups ?? []).some(
    (taskGroup) => parentIdOf(taskGroup) === null && !placed.has(taskGroup.id),
  )
  if (!hasAnUnplacedTopTaskGroup) return nothingToDo(null)
  return foldsOrNothing(treeWritesOf(context, { type: 'expandOneLevelPressed', pressedTarget: ROOT_PRESSED }), null)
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
    if (!hasAPlacedChild(context, taskGroupId)) {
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

// Spec: IMPS-1979, IMPS-1981
// Trap: task-group-panel.ts arms IC-74, IC-58 and IC-90 by these three same tests; change both together.
/** @purity pure */
function isEveryTaskGroupOpenArmed(context: InputContext): boolean {
  const placed = placedRowIdsOf(context)
  return (context.document.scheduleData.taskGroups ?? []).some((taskGroup) => !placed.has(taskGroup.id))
}

// Spec: IC-58, HF-2, RS-28, T-329, IMPS-1979, IMPS-1981, IMPS-1980
/** @purity pure */
function isOpenAllBelowArmed(context: InputContext, taskGroupId: string): boolean {
  const placed = placedRowIdsOf(context)
  if (!placed.has(taskGroupId)) return false
  const schedule = context.document.scheduleData
  const parentOf = new Map((schedule.taskGroups ?? []).map((one) => [one.id, parentIdOf(one)] as const))
  return (schedule.taskGroups ?? []).some(
    (taskGroup) => !placed.has(taskGroup.id) && isTaskGroupUnder(parentOf, parentIdOf(taskGroup), taskGroupId),
  )
}

// Spec: IC-90, HF-13, RS-30, T-329, HR-7
/** @purity pure */
function isOpenOneLevelArmed(context: InputContext, taskGroupId: string): boolean {
  const placedTaskGroups = context.layout.taskGroups
  const placed = placedRowIdsOf(context)
  if (!placed.has(taskGroupId)) return false
  const settings = settingsOf(context.document)
  const schedule = context.document.scheduleData
  const depthLimit = zoomOnScreen(context).depth
  const pinned = new Set(settings.pinnedTaskGroupIds ?? [])
  const byId = taskGroupsById(schedule.taskGroups ?? [])
  const placedGroups = [...placed].flatMap((id) => byId.get(id) ?? [])
  const keptByExpanded = keptInViewByShowMode(placedGroups)
  const depthOf = new Map(placedTaskGroups.map((taskGroup) => [taskGroup.taskGroupId, taskGroup.depth] as const))
  return (schedule.taskGroups ?? []).some(/** @purity pure */ (child) => {
    if (parentIdOf(child) !== taskGroupId) return false
    const depth = depthOf.get(child.id)
    if (depth === undefined) return true
    const isDrawnWithoutTemporary =
      depth <= depthLimit || pinned.has(child.id) || keptByExpanded.has(child.id)
    return !isDrawnWithoutTemporary
  })
}

// Spec: HF-14, HF-17, T-328, AT-153, HR-8
/** @purity pure */
export function taskGroupStoodUp(context: InputContext, parentTaskGroupId: string | null): TranslatedInput {
  const newTaskGroupId = context.newTaskGroupId
  const standUp = { newTaskGroupId, parentTaskGroupId, defaultTaskGroupName: DEFAULT_TASK_GROUP_NAME }
  return changedAndCreated([taskGroupStandUpWrites(context.document, standUp)], { kind: 'taskGroup', taskGroupId: newTaskGroupId })
}

// Spec: IMPS-1979, IMPS-1981
/** @purity pure */
function hasAPlacedChild(context: InputContext, taskGroupId: string): boolean {
  const placed = placedRowIdsOf(context)
  if (!placed.has(taskGroupId)) return false
  return (context.document.scheduleData.taskGroups ?? []).some(
    (taskGroup) => parentIdOf(taskGroup) === taskGroupId && placed.has(taskGroup.id),
  )
}

// Spec: IMPS-1979, IMPS-1981
/** @purity pure */
function isATopTaskGroupPlaced(context: InputContext): boolean {
  const placed = placedRowIdsOf(context)
  return (context.document.scheduleData.taskGroups ?? []).some((taskGroup) => parentIdOf(taskGroup) === null && placed.has(taskGroup.id))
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
