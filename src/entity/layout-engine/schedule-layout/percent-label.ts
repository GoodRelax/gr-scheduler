// File: ScheduleLayout: the Actual to Planned Duration Label, joined to the assignee label (FR-090).
// @unit      UF-135  (docs/spec/05-07-design.md, table T-075)
// @component ScheduleLayout, layer layoutEngine (table T-062)
// @purity    pure

import { progressStatus, type ActualToPlannedDurationPercentOf, type Task } from '../../document-model/schedule/schedule'

const PERCENT_MARK = '%'

// Spec: FR-090, FR-012, IMPS-921, IMPS-923
// Why: the value comes from UF-75 through percentOf; a layout made without the reader draws no percent.
/** @purity pure */
export function percentLabelOf(task: Task, percentOf: ActualToPlannedDurationPercentOf | null): string {
  if (percentOf === null || progressStatus(task) === 'notStarted') return ''
  return `${percentOf(task)}${PERCENT_MARK}`
}

const OC2_SEPARATOR = ' : '

// Spec: OC-2, FR-090, IMPS-1713, IMPS-1719, IMPS-925, IMPS-926, IMPS-927, IMPS-924
/** @purity pure */
export function outsideLabelOf(assignee: string, percent: string): string {
  if (assignee === '') return percent
  if (percent === '') return assignee
  return `${assignee}${OC2_SEPARATOR}${percent}`
}
