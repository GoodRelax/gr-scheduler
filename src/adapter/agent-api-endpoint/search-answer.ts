// File: AgentApiEndpoint: the search rows readSearchRows answers, in the names of table T-400 (AV-40, AV-41).
// @unit      UF-28   (docs/spec/05-07-design.md, table T-075)
// @component AgentApiEndpoint, layer Adapter (table T-062)
// @purity    pure

import type { SearchRows as HeldSearchRows } from '../../entity/document-model/schedule/schedule'

type HeldTaskRow = HeldSearchRows['taskRows'][number]
type HeldCommentBoxRow = HeldSearchRows['commentBoxRows'][number]

// Spec: AV-40, T-331
// Why: the answer's own shape: the screen's search rows keep their names (CR-918 W5 owns them), and the Agent API
// answers the names the owner ruled (BGQA97). taskGroupId is null for a task that sits in no task group the document holds.
export interface TaskSearchRow {
  readonly taskUid: number
  readonly taskName: string
  readonly resourceNames: readonly string[]
  readonly start: string | null
  readonly finish: string | null
  readonly percentComplete: number | null
  readonly actualStart: string | null
  readonly actualFinish: string | null
  readonly progressStatus: string
  readonly progressStatusMark: string
  readonly milestone: boolean
  readonly taskGroupPath: readonly string[]
  readonly taskGroupId: string | null
}

// Spec: AV-41, T-331
// Why: leaderTargetDay and taskGroupId are null where the screen's row holds none (a tip whose target is gone).
export interface CommentBoxSearchRow {
  readonly commentBoxId: string
  readonly text: string
  readonly taskGroupName: string
  readonly leaderTargetDay: string | null
  readonly taskGroupId: string | null
}

export interface SearchRows {
  readonly taskRows: readonly TaskSearchRow[]
  readonly commentBoxRows: readonly CommentBoxSearchRow[]
}

// Spec: AV-40, T-019a
// Why: the values setTaskProgressStatus takes (JDG-3285: no row id and no screen-only name goes out).
const PROGRESS_STATUS_OF: Readonly<Record<HeldTaskRow['planActualState'], string>> = {
  notStarted: 'notStarted',
  inProgress: 'inProgress',
  finished: 'finished',
  suspendedResumeUnknown: 'suspendedWithoutResumeDate',
  suspendedResumePlanned: 'suspendedWithResumeDate',
}

// Spec: AV-40, T-021, PM-1a, PM-1, PM-2, PM-3, PM-4, JDG-3742, JDG-4398
const PROGRESS_STATUS_MARK_OF: Readonly<Record<HeldTaskRow['progressMarker'], string>> = {
  'PM-1a': 'notStarted',
  'PM-1': 'inProgress',
  'PM-2': 'finished',
  'PM-3': 'suspended',
  'PM-4': 'delay',
  'DG-1': 'unreliable',
  'DG-2': 'bottleneck',
  'DG-3': 'bottleneckPath',
}

// Spec: AV-40
/** @purity pure */
function taskSearchRowOf(row: HeldTaskRow): TaskSearchRow {
  return {
    taskUid: row.taskUid,
    taskName: row.name,
    resourceNames: row.assigneeNames,
    start: row.plannedStart,
    finish: row.plannedFinish,
    percentComplete: row.percentComplete,
    actualStart: row.actualStart,
    actualFinish: row.actualFinish,
    progressStatus: PROGRESS_STATUS_OF[row.planActualState],
    progressStatusMark: PROGRESS_STATUS_MARK_OF[row.progressMarker],
    milestone: row.milestone,
    taskGroupPath: row.rowPath,
    taskGroupId: row.taskGroupId,
  }
}

// Spec: AV-41
/** @purity pure */
function commentBoxSearchRowOf(row: HeldCommentBoxRow): CommentBoxSearchRow {
  return {
    commentBoxId: row.commentBoxId,
    text: row.text,
    taskGroupName: row.taskGroupName,
    leaderTargetDay: row.anchorDate,
    taskGroupId: row.taskGroupId,
  }
}

// Spec: AV-16, AV-40, AV-41, AM-25
/** @purity pure */
export function searchAnswerOf(held: HeldSearchRows): SearchRows {
  return { taskRows: held.taskRows.map(taskSearchRowOf), commentBoxRows: held.commentBoxRows.map(commentBoxSearchRowOf) }
}
