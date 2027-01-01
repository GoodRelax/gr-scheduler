// DiagnoseDelay -- internal unit of the component.
//
// @unit      UF-287   (docs/spec/05-07-design.md, table T-075)
// @component DiagnoseDelay, layer UseCase (table T-062)
// @purity    pure

import type { Document } from '../../entity/document-model/document/document'
import type { LastDiagnosis, ScheduleData, Task, TaskGroup } from '../../entity/document-model/schedule/schedule'

type CompareValues = (left: unknown, right: unknown) => boolean

const TASK_DRAWING_KEYS: readonly (keyof Task['grs'])[] = ['style', 'startSlopeElapsedMinutes', 'finishSlopeElapsedMinutes']

const TASK_GROUP_DRAWING_KEYS: readonly (keyof TaskGroup)[] = ['showMode', 'style', 'minHeightPx']

// Why: the tasks and the task groups are compared row by row, so an edit that kept a row costs nothing for that row.
const NOT_COMPARED_WHOLE: readonly (keyof ScheduleData)[] = ['tasks', 'taskGroups', 'highlightBoxes', 'commentBoxes']

/** @purity pure */
function withoutKeys<T extends object>(value: T, keys: readonly (keyof T)[]): Partial<T> {
  const rest: Partial<T> = { ...value }
  for (const key of keys) delete rest[key]
  return rest
}

/** @purity pure */
function isSameRows<T>(left: readonly T[] = [], right: readonly T[] = [], isSameRow: (left: T, right: T) => boolean): boolean {
  return left.length === right.length && left.every((row, at) => row === right[at] || isSameRow(row, right[at] as T))
}

// Spec: IMPS-2402
// Why: a value that only says how GRS draws never changes the diagnosis, and a press on a name of the Search Window writes showMode.
/** @purity pure */
function isSameScheduleButDrawing(left: ScheduleData, right: ScheduleData, isSameValue: CompareValues): boolean {
  if (left === right) return true
  return isSameValue(withoutKeys(left, NOT_COMPARED_WHOLE), withoutKeys(right, NOT_COMPARED_WHOLE))
    && isSameRows(left.taskGroups, right.taskGroups, (one, other) =>
      isSameValue(withoutKeys(one, TASK_GROUP_DRAWING_KEYS), withoutKeys(other, TASK_GROUP_DRAWING_KEYS)))
    && isSameRows(left.tasks, right.tasks, (one, other) =>
      isSameValue(withoutKeys(one, ['grs']), withoutKeys(other, ['grs']))
      && isSameValue(withoutKeys(one.grs, TASK_DRAWING_KEYS), withoutKeys(other.grs, TASK_DRAWING_KEYS)))
}

// Spec: IMPS-2401, IMPS-2402
/** @purity pure */
export function lastDiagnosisOf(
  document: Document,
  held: { readonly of: Document; readonly diagnosisStatuses: LastDiagnosis['diagnosisStatuses'] } | null,
  isSameValue: CompareValues,
): LastDiagnosis | null {
  if (held === null) return null
  const isCurrent = isSameScheduleButDrawing(held.of.scheduleData, document.scheduleData, isSameValue)
    && isSameValue(held.of.documentSettings?.delayDiagnosisSettings, document.documentSettings?.delayDiagnosisSettings)
  return { lastDiagnosisState: isCurrent ? 'current' : 'outdated', diagnosisStatuses: held.diagnosisStatuses }
}
