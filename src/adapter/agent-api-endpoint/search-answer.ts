// File: AgentApiEndpoint: the search rows and the column keys the Agent API answers, in the names of table T-400.
// @unit      UF-296  (docs/spec/05-07-design.md, table T-075)
// @component AgentApiEndpoint, layer Adapter (table T-062)
// @purity    pure
// Generated region: COLUMN_KEY_OF_UNSTORED_ROW from table T-749. Do not edit by hand; npm run gen.

import type { SearchRows as HeldSearchRows } from '../../entity/document-model/schedule/schedule'
import { storedColumnOf } from '../screen-renderer/screen-renderer'

type HeldTaskRow = HeldSearchRows['taskRows'][number]
type HeldCommentBoxRow = HeldSearchRows['commentBoxRows'][number]

// Spec: AV-40, T-331
// Why: the answer's own shape: the screen's search rows keep their names (CR-918 W5 owns them), and the Agent API
// answers the names the owner ruled (BGQA97). taskGroupId is null for a task that sits in no task group the document holds.
export type TaskSearchRow = Pick<HeldTaskRow, 'taskUid' | 'actualStart' | 'actualFinish' | 'milestone' | 'taskGroupId'> & {
  readonly taskName: string
  readonly actualToPlannedDurationPercent: number
  readonly resourceNames: readonly string[]
  readonly start: string | null
  readonly finish: string | null
  readonly progressStatus: HeldTaskRow['progressStatus']
  readonly diagnosisStatus: HeldTaskRow['diagnosisStatus']
  readonly taskGroupPath: readonly string[]
}

// Spec: AV-41, T-331
// Why: the answer's comment box row is the screen's own row: the same five fields under the same names (DFC-3861);
// leaderTargetDay and taskGroupId are null where the screen's row holds none (a tip whose target is gone).
export type CommentBoxSearchRow = HeldCommentBoxRow

export interface SearchRows {
  readonly taskRows: readonly TaskSearchRow[]
  readonly commentBoxRows: readonly CommentBoxSearchRow[]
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
    // Why: AV-40 answers a number; every Agent API search reads its rows with the UF-75 reader, so null never reaches here.
    actualToPlannedDurationPercent: row.actualToPlannedDurationPercent ?? 0,
    actualStart: row.actualStart,
    actualFinish: row.actualFinish,
    progressStatus: row.progressStatus,
    diagnosisStatus: row.diagnosisStatus,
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
    leaderTargetDay: row.leaderTargetDay,
    taskGroupId: row.taskGroupId,
  }
}

// Spec: AV-16, AV-40, AV-41, AM-25
/** @purity pure */
export function searchAnswerOf(held: HeldSearchRows): SearchRows {
  return { taskRows: held.taskRows.map(taskSearchRowOf), commentBoxRows: held.commentBoxRows.map(commentBoxSearchRowOf) }
}

// Spec: AV-17, AV-20, JDG-3285, T-749, UK-1, UK-2, UK-3, UK-4, UK-5, UK-6, UK-7, UK-8, UK-9, UK-10, UK-11, UK-12, UK-13
// <generated -- do not edit by hand>
// From table T-749 (the Agent API column keys of the columns GRS JSON never stores).
// Rebuild: npm run gen (tools/generate_agent_column_keys.py).
const COLUMN_KEY_OF_UNSTORED_ROW: Readonly<Record<string, string>> = {
  'SQ-10': 'isChecked',
  'DT-8': 'isChecked',
  'RQ-1': 'isChecked',
  'FM-1': 'isChecked',
  'FM-2': 'fixedDateTime',
  'FM-3': 'fixType',
  'FM-4': 'findingReason',
  'FM-5': 'taskName',
  'FM-6': 'propertyField',
  'FM-7': 'before',
  'FM-8': 'after',
  'FM-9': 'taskType',
  'FM-10': 'fixedBy',
}
// </generated>

// Spec: AV-17, AV-20
/** @purity pure */
export function agentColumnKeyOf(column: string): string {
  return COLUMN_KEY_OF_UNSTORED_ROW[column] ?? storedColumnOf(column)
}
