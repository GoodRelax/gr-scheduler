// File: ImportDocument: the report an import hands back -- the empty report every open choice starts from, the fit-to-screen flag of OP-10, and a merge's report.
// @unit      UF-242  (docs/spec/05-07-design.md, table T-075)
// @component ImportDocument, layer UseCase (table T-062)
// @purity    pure

import type { Document } from '../../entity/document-model/document/document'
import type { ImportReport, OpenChoice } from './import-document'
import type { IncomingPlan } from './returned-tasks'

const NO_TASK_GROUPS: readonly never[] = []

// Spec: OP-10, S-79
// Trap: an automatic scroll place means no place chosen yet; OP-6's defaulting must not fill it.
/** @purity pure */
export function isFitToScreenRequired(document: Document): boolean {
  const place = document.documentSettings?.scrollPosition
  if (place === undefined || place.type === 'automatic') return true
  return !(document.scheduleData.taskGroups ?? NO_TASK_GROUPS).some((group) => group.id === place.topEdgeTaskGroupId)
}

// Spec: MG-7
/** @purity pure */
export function emptyReport(choice: OpenChoice, documentMergeCount: number): ImportReport {
  return {
    choice,
    undo: 'oneStep',
    isHistoryDiscarded: false,
    isFitToScreenRequired: false,
    source: 'notJudged',
    documentMergeCount,
    candidates: [],
    overwrittenTaskUids: [],
    addedTaskUids: [],
    unidentifiedTaskCount: 0,
    addedAsDifferent: [],
    taskUidsOnlyInCurrent: [],
    taskUidsMissingSinceLastImport: [],
    taskUidsWithoutTaskGroup: [],
    baselineTaskUidsNotDrawn: [],
    droppedReferences: [],
    keptProfileRows: [],
  }
}

// Spec: MG-7, MG-11, AT-108, MG-4, MG-14
/** @purity pure */
export function mergeReportOf(
  judged: Pick<ImportReport, 'source' | 'candidates' | 'keptProfileRows'> & { readonly plans: ReadonlyMap<number, IncomingPlan> },
  document: Document,
  documentMergeCount: number,
  uids: {
    readonly overwritten: readonly number[]
    readonly added: readonly number[]
    readonly addedAsDifferent: ImportReport['addedAsDifferent']
  },
  untouched: { readonly onlyInCurrent: readonly number[]; readonly missingSinceLastImport: readonly number[] },
  withoutTaskGroup: readonly number[],
  dropped: ImportReport['droppedReferences'],
): ImportReport {
  return {
    ...emptyReport('merge', documentMergeCount),
    undo: 'oneStep',
    isFitToScreenRequired: isFitToScreenRequired(document),
    source: judged.source,
    candidates: judged.candidates,
    overwrittenTaskUids: uids.overwritten,
    addedTaskUids: uids.added,
    unidentifiedTaskCount: [...judged.plans.values()].filter((plan) => plan.kind === 'fresh' && plan.isUnidentified).length,
    addedAsDifferent: uids.addedAsDifferent,
    taskUidsOnlyInCurrent: untouched.onlyInCurrent,
    taskUidsMissingSinceLastImport: untouched.missingSinceLastImport,
    taskUidsWithoutTaskGroup: withoutTaskGroup,
    droppedReferences: dropped,
    keptProfileRows: judged.keptProfileRows,
  }
}
