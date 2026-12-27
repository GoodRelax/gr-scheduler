// File: OpenDocument: renews the ids of the startup template document of use case UC-018 and points every value that names one at the same new id.
// @unit      UF-306  (docs/spec/05-07-design.md, table T-075)
// @component OpenDocument, layer UseCase (table T-062)
// @purity    pure
// @publishes table T-064 row PI-60

import type { Document } from '../../entity/document-model/document/document'
import type { DocumentSettings } from '../../entity/document-model/document-settings/document-settings'
import type {
  CommentBox,
  HighlightBox,
  LeaderTarget,
  ScheduleData,
  Task,
  TaskGroup,
} from '../../entity/document-model/schedule/schedule'

type IdRenewal = (id: string) => string

/** @purity pure */
function taskGroupWithIdsRenewed(taskGroup: TaskGroup, renewed: IdRenewal): TaskGroup {
  const parentId = taskGroup.parentTaskGroupId
  return { ...taskGroup, id: renewed(taskGroup.id), ...(parentId === undefined ? {} : { parentTaskGroupId: renewed(parentId) }) }
}

/** @purity pure */
function taskWithIdsRenewed(task: Task, renewed: IdRenewal): Task {
  return { ...task, grs: { ...task.grs, taskGroupId: renewed(task.grs.taskGroupId) } }
}

/** @purity pure */
function highlightBoxWithIdsRenewed(highlightBox: HighlightBox, renewed: IdRenewal): HighlightBox {
  return {
    ...highlightBox,
    id: renewed(highlightBox.id),
    firstTaskGroupId: renewed(highlightBox.firstTaskGroupId),
    lastTaskGroupId: renewed(highlightBox.lastTaskGroupId),
  }
}

/** @purity pure */
function leaderTargetWithIdsRenewed(target: LeaderTarget, renewed: IdRenewal): LeaderTarget {
  if (target.type === 'freePoint') return { ...target, taskGroupId: renewed(target.taskGroupId) }
  if (target.type === 'highlightBox') return { ...target, highlightBoxId: renewed(target.highlightBoxId) }
  return target
}

/** @purity pure */
function commentBoxWithIdsRenewed(commentBox: CommentBox, renewed: IdRenewal): CommentBox {
  return { ...commentBox, id: renewed(commentBox.id), leaderTarget: leaderTargetWithIdsRenewed(commentBox.leaderTarget, renewed) }
}

/** @purity pure */
function settingsWithIdsRenewed(settings: DocumentSettings, renewed: IdRenewal): DocumentSettings {
  const pinned = settings.pinnedTaskGroupIds
  const place = settings.scrollPosition
  return {
    ...settings,
    ...(pinned === undefined ? {} : { pinnedTaskGroupIds: pinned.map(renewed) }),
    ...(place?.type === 'fixed' ? { scrollPosition: { ...place, topEdgeTaskGroupId: renewed(place.topEdgeTaskGroupId) } } : {}),
  }
}

/** @purity pure */
function scheduleWithIdsRenewed(schedule: ScheduleData, renewed: IdRenewal): ScheduleData {
  const { tasks, taskGroups, highlightBoxes, commentBoxes } = schedule
  return {
    ...schedule,
    ...(tasks === undefined ? {} : { tasks: tasks.map((task) => taskWithIdsRenewed(task, renewed)) }),
    ...(taskGroups === undefined ? {} : { taskGroups: taskGroups.map((one) => taskGroupWithIdsRenewed(one, renewed)) }),
    ...(highlightBoxes === undefined ? {} : { highlightBoxes: highlightBoxes.map((one) => highlightBoxWithIdsRenewed(one, renewed)) }),
    ...(commentBoxes === undefined ? {} : { commentBoxes: commentBoxes.map((one) => commentBoxWithIdsRenewed(one, renewed)) }),
  }
}

// Spec: CP-60, IMPS-2107, FR-027, FR-023, MG-12
// Why: the eight values that point at a renewed id take the same new value, so FR-023 still passes;
// an id the map does not hold is kept as written.
/** @purity pure */
export function documentWithIdsRenewed(document: Document, newIdByOldId: ReadonlyMap<string, string>): Document {
  const renewed: IdRenewal = (id) => newIdByOldId.get(id) ?? id
  const settings = document.documentSettings
  return {
    ...document,
    ...(settings === undefined ? {} : { documentSettings: settingsWithIdsRenewed(settings, renewed) }),
    scheduleData: scheduleWithIdsRenewed(document.scheduleData, renewed),
  }
}
