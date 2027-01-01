// DiagnoseDelay -- internal unit of the component.
//
// @unit      UF-287   (docs/spec/05-07-design.md, table T-075)
// @component DiagnoseDelay, layer UseCase (table T-062)
// @purity    pure

import type { Document } from '../../entity/document-model/document/document'
import type { LastDiagnosis, ScheduleData, Task, TaskGroup } from '../../entity/document-model/schedule/schedule'

type CompareValues = (left: unknown, right: unknown) => boolean

/** @purity pure */
function taskWithoutDrawing({ grs: { style, startSlopeElapsedMinutes, finishSlopeElapsedMinutes, ...grs }, ...task }: Task): object {
  return { ...task, grs }
}

/** @purity pure */
function taskGroupWithoutDrawing({ showMode, style, minHeightPx, ...taskGroup }: TaskGroup): object {
  return taskGroup
}

/** @purity pure */
function scheduleWithoutRows({ tasks, taskGroups, highlightBoxes, commentBoxes, ...schedule }: ScheduleData): object {
  return schedule
}

// Spec: IMPS-2402
// Why: a value that only says how GRS draws never changes the diagnosis, and a press on a name of the Search Window writes showMode.
// Rows are compared one by one, so a row an edit kept costs nothing.
/** @purity pure */
function isSameScheduleButDrawing(left: ScheduleData, right: ScheduleData, isSameValue: CompareValues): boolean {
  const isSameRows = /** @purity pure */ <T>(rows: readonly T[] = [], others: readonly T[] = [], comparedOf: (row: T) => object): boolean =>
    rows.length === others.length && rows.every((row, at) => row === others[at] || isSameValue(comparedOf(row), comparedOf(others[at] as T)))
  return left === right || (isSameValue(scheduleWithoutRows(left), scheduleWithoutRows(right))
    && isSameRows(left.taskGroups, right.taskGroups, taskGroupWithoutDrawing)
    && isSameRows(left.tasks, right.tasks, taskWithoutDrawing))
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
