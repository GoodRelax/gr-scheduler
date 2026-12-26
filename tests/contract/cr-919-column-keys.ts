// CR-919 section 5: the Agent API names each table column by the name GRS JSON stores it under, not by its row id.

// Spec: AV-17, AV-20, T-331, T-347, T-371, T-374
// Why: typed from the change request's table (JDG-3285, BGQA88 Q1-Q4, BGQA97), never read from src, so a test
// that compares the answer with it catches a key the code maps wrongly.
export const COLUMN_KEY_OF_ROW: Readonly<Record<string, string>> = {
  'SQ-1': 'taskName',
  'SQ-2': 'resourceNames',
  'SQ-3': 'start',
  'SQ-4': 'finish',
  'SQ-5': 'progressStatus',
  'SQ-6': 'taskGroupPath',
  'SQ-7': 'text',
  'SQ-8': 'taskGroupName',
  'SQ-9': 'leaderTargetDay',
  'SQ-10': 'isChecked',
  'SQ-11': 'percentComplete',
  'SQ-12': 'actualStart',
  'SQ-13': 'actualFinish',
  'SQ-14': 'taskType',
  'DT-1': 'diagnosisStatus',
  'DT-2': 'resourceNames',
  'DT-3': 'percentComplete',
  'DT-4': 'taskName',
  'DT-5': 'planDates',
  'DT-6': 'actualDates',
  'DT-7': 'diagnosisReason',
  'DT-8': 'isChecked',
  'DT-9': 'taskType',
  'DT-10': 'estimatedFinish',
  'RQ-1': 'isChecked',
  'RQ-2': 'resourceName',
  'RQ-3': 'resourceSelectionStatus',
  'RQ-4': 'assignedTaskCount',
  'RQ-5': 'assignedTaskNames',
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

// Why: a row id the table above does not hold is a mistake in the test, so it throws rather than passing undefined on.
export function columnKeyOf(rowId: string): string {
  const key = COLUMN_KEY_OF_ROW[rowId]
  if (key === undefined) throw new Error(`CR-919 section 5 names no column key for ${rowId}`)
  return key
}
