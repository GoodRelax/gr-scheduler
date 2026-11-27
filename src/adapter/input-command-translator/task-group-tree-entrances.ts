// File: InputCommandTranslator: the task group fold, open, hide and add entrances (T-015, T-051, T-328).
// @unit      UF-96   (docs/spec/05-07-design.md, table T-075)
// @component InputCommandTranslator, layer Adapter (table T-062)
// @purity    pure

import { SETTINGS_CONSTANTS } from '../../entity/document-model/document-settings/document-settings'
import type { ScheduleData } from '../../entity/document-model/schedule/schedule'
import {
  groupDepthLimit,
  keptInViewByShowMode,
} from '../../entity/layout-engine/schedule-layout/schedule-layout'
import { drawnSettingsOf } from '../../entity/layout-engine/screen-regions/screen-regions'
import { DEFAULT_TASK_GROUP_NAME } from '../screen-renderer/screen-renderer'
import { showModeWritesFor, type DocumentCommand } from '../../use-case/edit-document/edit-document'
import {
  CONSUMED_ELSEWHERE,
  ENTRY,
  acted,
  changed,
  changedAndCreated,
  foldsOrNothing,
  nothingToDo,
  taskGroupDepthOfGroup,
  type InputContext,
  type TranslatedInput,
  settingsOf,
  parentIdOf,
} from './input-command-translator'
import { settingsAtZoom, zoomOnScreen } from './zoom-and-fit'

// Temporary: CR-851 showMode: JDG-3662..3685, T-328 events feed showModeWritesFor. Until: the showMode seat lands it.
type ShowModeEvent = Parameters<typeof showModeWritesFor>[1]

// Spec: IC-74, HF-10, T-328
/** @purity pure */
export function commandFromRowExpanderOpenAll(context: InputContext): TranslatedInput {
  // Trap: judged here, not by the write: opening nothing is silent, and FR-029 wants the reason told.
  if (!isEveryTaskGroupOpenArmed(context)) return nothingToDo('noFoldedTaskGroupAtAll')
  return foldsOrNothing(treeWritesOf(context, { type: 'everyTaskGroupOpenPressed' }), 'noFoldedTaskGroupAtAll')
}

// Spec: IC-78, HF-12, T-328
/** @purity pure */
export function commandFromRowExpanderCloseAll(context: InputContext): TranslatedInput {
  if (isLevelZeroCollapsedIn(context) || !isATaskGroupOfTheShallowestLevelDrawn(context)) {
    return nothingToDo('noUnfoldedTaskGroupAtAll')
  }
  return foldsOrNothing(treeWritesOf(context, { type: 'everyTaskGroupFoldPressed' }), 'noUnfoldedTaskGroupAtAll')
}

// Spec: IC-92, HF-16, T-328
/** @purity pure */
export function commandFromRowExpanderOpenLevelZero(context: InputContext): TranslatedInput {
  const hasAHiddenTopTaskGroup = (context.document.scheduleData.taskGroups ?? []).some(
    (taskGroup) => parentIdOf(taskGroup) === null && taskGroup.showMode === 'hidden',
  )
  if (!isLevelZeroCollapsedIn(context) && !hasAHiddenTopTaskGroup) return nothingToDo(null)
  return foldsOrNothing(treeWritesOf(context, { type: 'topLevelOpenPressed' }), null)
}

// Spec: IC-58, IC-59, IC-60, IC-77, IC-82, IC-90, IC-91, T-328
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
    if (hasADrawnChild(context, taskGroupId) === false) {
      return nothingToDo('noUnfoldedTaskGroupBelow')
    }
    return foldsOrNothing(
      treeWritesOf(context, { type: 'allBelowFoldPressed', pressedRowId: taskGroupId }),
      'noUnfoldedTaskGroupBelow',
    )
  }

  if (entry === ENTRY.taskGroupExpanderOpenOneLevel) {
    if (!isOpenOneLevelArmed(context, taskGroupId)) return nothingToDo('taskGroupIsOpenWithNoHiddenChild')
    return foldsOrNothing(
      treeWritesOf(context, { type: 'oneLevelOpenPressed', pressedRowId: taskGroupId }),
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
      treeWritesOf(context, { type: 'allBelowOpenPressed', pressedRowId: taskGroupId }),
      'noFoldedTaskGroupBelow',
    )
  }

  const taskGroup = (context.document.scheduleData.taskGroups ?? []).find((one) => one.id === taskGroupId)
  if (taskGroup === undefined || taskGroup.showMode === 'hidden') return nothingToDo(null)
  return changed(treeWritesOf(context, { type: 'hidePressed', pressedRowId: taskGroupId }))
}

// Trap: read the document, not the drawn task group: against a stale picture the pin never comes off.
/** @purity pure */
function pinToggled(context: InputContext, taskGroupId: string): TranslatedInput {
  const isPinned = (settingsOf(context.document).pinnedTaskGroupIds ?? []).includes(taskGroupId)
  return changed([isPinned ? { type: 'unpinTaskGroup', taskGroupId } : { type: 'pinTaskGroup', taskGroupId }])
}

// Spec: CM-27, T-050
/** @purity pure */
function taskGroupDeleted(_context: InputContext, taskGroupId: string): TranslatedInput {
  return changed([{ type: 'deleteTaskGroup', taskGroupId: taskGroupId }])
}

// Spec: HF-20, CD-6, IC-106, T-328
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
  return showModeWritesFor(context.document.scheduleData, event)
}

// Temporary: CR-851 showMode: JDG-3672, S-418 left the document. Until: the showMode seat lands it.
/** @purity pure */
function isLevelZeroCollapsedIn(_context: InputContext): boolean {
  return false
}

/** @purity pure */
function placedRowIdsOf(context: InputContext): ReadonlySet<string> {
  return new Set(context.layout.taskGroups.map((taskGroup) => taskGroup.taskGroupId))
}

// Trap: task-group-panel.ts arms IC-74, IC-58 and IC-90 by these three same tests; change both together.
/** @purity pure */
function isEveryTaskGroupOpenArmed(context: InputContext): boolean {
  const placed = placedRowIdsOf(context)
  return (context.document.scheduleData.taskGroups ?? []).some((taskGroup) => !placed.has(taskGroup.id))
}

// Spec: IC-58, HF-2, RS-28, T-329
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

// Spec: IC-90, HF-13, RS-30, T-329
/** @purity pure */
function isOpenOneLevelArmed(context: InputContext, taskGroupId: string): boolean {
  const placedTaskGroups = context.layout.taskGroups
  const placed = placedRowIdsOf(context)
  if (!placed.has(taskGroupId)) return false
  const settings = settingsOf(context.document)
  const schedule = context.document.scheduleData
  const on = zoomOnScreen(context)
  const depthLimit = groupDepthLimit(drawnSettingsOf(settingsAtZoom(settings, on.x, on.y)))
  const pinned = new Set(settings.pinnedTaskGroupIds ?? [])
  const byId = new Map((schedule.taskGroups ?? []).map((one) => [one.id, one]))
  const placedGroups = [...placed].flatMap((id) => byId.get(id) ?? [])
  const keptByExpanded = keptInViewByShowMode(placedGroups)
  const depthOf = new Map(placedTaskGroups.map((taskGroup) => [taskGroup.taskGroupId, taskGroup.depth] as const))
  return (schedule.taskGroups ?? []).some((child) => {
    if (parentIdOf(child) !== taskGroupId) return false
    const depth = depthOf.get(child.id)
    if (depth === undefined) return true
    const isDrawnWithoutTemporary =
      depth <= depthLimit || pinned.has(child.id) || keptByExpanded.has(child.id)
    return !isDrawnWithoutTemporary
  })
}

// Spec: HF-14
/** @purity pure */
function orderPastLastChild(schedule: ScheduleData, parentTaskGroupId: string | null): number {
  let lastOrder: number | null = null
  for (const taskGroup of schedule.taskGroups ?? []) {
    if (parentIdOf(taskGroup) !== parentTaskGroupId) continue
    const order = taskGroup.siblingIndex ?? 0
    if (lastOrder === null || order > lastOrder) lastOrder = order
  }
  return lastOrder === null ? 0 : lastOrder + 1
}

// Spec: HF-14, HF-17, T-328, AT-153
// Why: the new task group is shown by its tree state (temporarilyExpanded, CM-26), never by a zoom write (HF-14).
/** @purity pure */
export function taskGroupStoodUp(context: InputContext, parentTaskGroupId: string | null): TranslatedInput {
  const newTaskGroupId = context.newTaskGroupId
  // Trap: keep the tree state writes in the task group's bundle; a bundle of their own is a second undo step.
  return changedAndCreated(
    [
      [
        ...treeWritesOf(context, { type: 'childTaskGroupAddPressed', pressedRowId: parentTaskGroupId }),
        {
          type: 'createTaskGroup',
          id: newTaskGroupId,
          ...(parentTaskGroupId === null ? {} : { parentTaskGroupId }),
          name: DEFAULT_TASK_GROUP_NAME,
          siblingIndex: orderPastLastChild(context.document.scheduleData, parentTaskGroupId),
        } as const,
      ],
    ],
    { kind: 'taskGroup', taskGroupId: newTaskGroupId },
  )
}

/** @purity pure */
function hasADrawnChild(context: InputContext, taskGroupId: string): boolean | null {
  const drawnIds = context.drawnTaskGroupIds
  if (drawnIds === undefined) return null
  const drawn = new Set(drawnIds)
  if (!drawn.has(taskGroupId)) return false
  // Trap: must stay the set `task-group-panel.ts` builds as `taskGroupIdsWithDrawnChildren`.
  return (context.document.scheduleData.taskGroups ?? []).some(
    (taskGroup) => parentIdOf(taskGroup) === taskGroupId && drawn.has(taskGroup.id),
  )
}

/** @purity pure */
function isATaskGroupOfTheShallowestLevelDrawn(context: InputContext): boolean {
  const rootTaskGroups = (context.document.scheduleData.taskGroups ?? []).filter((taskGroup) => parentIdOf(taskGroup) === null)
  const drawnIds = context.drawnTaskGroupIds
  if (drawnIds === undefined) return rootTaskGroups.some((taskGroup) => taskGroup.showMode !== 'hidden')
  const drawn = new Set(drawnIds)
  return rootTaskGroups.some((taskGroup) => drawn.has(taskGroup.id))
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
