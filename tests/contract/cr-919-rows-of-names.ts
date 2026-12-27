// File: cr-919-rows-of-names: CR-919 (JDG-3285): the report names its findings, marks and walls; older cases count by the spec rows.

// Spec: AV-25, T-310, T-311, T-312
// Why: a literal copy of the AV-25 names, so a case that counts by rows does not lean on the product's own map.
export const ROW_OF_FINDING: Readonly<Record<string, string>> = {
  dependencyCycle: 'VC-1',
  selfDependency: 'VC-2',
  duplicateDependency: 'VC-3',
  milestoneStartDiffersFromFinish: 'VC-4',
  percentCompleteWithoutActualStart: 'VC-5',
  actualFinishWithoutActualStart: 'VC-6',
  stopOrResumeWithoutActualStart: 'VC-7',
  parentFinishedChildUnfinished: 'VC-9',
  childrenFinishedParentUnfinished: 'VC-10',
  parentPlanDatesDifferFromChildren: 'VC-11',
  parentActualDatesDifferFromChildren: 'VC-12',
  successorFinishedPredecessorUnfinished: 'VC-13',
  successorFinishedPredecessorNotStarted: 'VC-13',
  milestoneFinishedPredecessorUnfinished: 'VC-14',
  planDatesViolateDependency: 'VC-15',
  dependencyBetweenParentAndChild: 'VS-1',
  milestoneHasChildren: 'VS-2',
  successorStartedPredecessorNotStarted: 'VS-3',
  actualDatesViolateDependency: 'VS-4',
  actualDateAfterStatusDate: 'VS-5',
  parentProgressPointOutsideLeafDescendants: 'VS-6',
  actualStartMissing: 'VO-1',
  finishPassedWithoutActualFinishOrStop: 'VO-2',
  successorStartedPredecessorUnfinished: 'VO-3',
  derivedParentUndetermined: 'VO-4',
  milestoneAchievedWithoutActualFinish: 'VO-5',
}

// Spec: AV-31, T-315
export const ROW_OF_MARK: Readonly<Record<string, string>> = { unreliable: 'DG-1', bottleneck: 'DG-2', bottleneckPath: 'DG-3', delay: 'DG-4' }

// Spec: AV-30, T-316
export const ROW_OF_CAUSE: Readonly<Record<string, string>> = {
  contradiction: 'DW-1',
  derivedParentUndetermined: 'DW-2',
  milestoneWithoutPredecessor: 'DW-3',
}

/** @purity pure */
const rowIn = (table: Readonly<Record<string, string>>, what: string, name: unknown): string => {
  if (typeof name !== 'string' || !Object.hasOwn(table, name)) throw new Error(`no ${what} is named ${String(name)}`)
  return table[name] as string
}

// Why: an unknown name throws, so a renamed finding cannot slip past a count by row.
export const findingReasonRowOfName = (name: unknown): string => rowIn(ROW_OF_FINDING, 'finding', name)
export const markRowOfName = (name: unknown): string => rowIn(ROW_OF_MARK, 'mark', name)
export const causeRowOfName = (name: unknown): string => rowIn(ROW_OF_CAUSE, 'wall cause', name)

// Spec: T-373
// Why: each T-373 fix row answers one finding row: VC-n is FA-n, VS-n is FA-(15 + n), VO-n is FA-(21 + n).
export const fixRowOfName = (name: unknown): string => {
  const [, table, at] = /^(VC|VS|VO)-(\d+)$/.exec(findingReasonRowOfName(name)) ?? []
  const offset = table === 'VS' ? 15 : table === 'VO' ? 21 : 0
  return `FA-${String(Number(at) + offset)}`
}

// Spec: AV-34, T-016
// Why: a literal copy of the AV-35 field names; the panel and older cases name a field by its T-016 row.
export const ROW_OF_PROPERTY_FIELD: Readonly<Record<string, string>> = {
  plannedStartField: 'PR-3',
  plannedFinishField: 'PR-47',
  plannedDateField: 'PR-35',
  actualStartField: 'PR-4',
  actualFinishField: 'PR-6',
  actualDateField: 'PR-36',
  resumeDateConfirmedField: 'PR-8',
  parentTaskField: 'PR-15',
}
export const propertyRowOfName = (name: unknown): string => rowIn(ROW_OF_PROPERTY_FIELD, 'property field', name)
