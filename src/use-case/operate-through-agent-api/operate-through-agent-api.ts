// File: OperateThroughAgentApi: reads a refusal of the write path as the reason and rule use case UC-012 hands the agent.
// @unit      UF-220  (docs/spec/05-07-design.md, table T-075)
// @component OperateThroughAgentApi, layer UseCase (table T-062)
// @purity    pure
// @publishes table T-064 row PI-54

import type { PlanRefusal, ReplacementRefusal } from '../apply-document-change/apply-document-change'

export type WriteRefusalReason =
  | 'staleStamp'
  | 'commandRefused'
  | 'notOwnEdit'
  | 'historyEmpty'
  | 'dragInProgress'
  | 'inPlaceEditInProgress'
  | 'questionInProgress'
  | 'noticeDeliveryInProgress'

type BusyReason = Extract<PlanRefusal, { readonly step: 'WS-2' }>['reason']

// Temporary: the write path still names the busy moments by their alpha words. Until: it takes RN-250..267.
const REASON_OF_BUSY: Readonly<Record<BusyReason, WriteRefusalReason>> = {
  gestureInFlight: 'dragInProgress',
  editingInPlace: 'inPlaceEditInProgress',
  questionAsked: 'questionInProgress',
  deliveringNotices: 'noticeDeliveryInProgress',
}

// Provisional: OPQ-26
// Spec: UC-012, AV-4, WS-1, WS-2, WS-3
/** @purity pure */
export function reasonOfPlanRefusal(refusal: PlanRefusal): WriteRefusalReason {
  switch (refusal.step) {
    case 'WS-1':
      return 'staleStamp'
    case 'WS-2':
      return REASON_OF_BUSY[refusal.reason]
    case 'WS-3':
      return 'commandRefused'
  }
}

// Provisional: OPQ-26
// Spec: UC-012, AG-2, AG-3, AG-9
/** @purity pure */
export function ruleOfPlanRefusal(refusal: PlanRefusal): string {
  switch (refusal.step) {
    case 'WS-1':
      return 'AG-2'
    case 'WS-2':
      return refusal.reason === 'deliveringNotices' ? 'Chapter 5.5' : 'AG-9'
    case 'WS-3':
      return 'AG-3'
  }
}

// Provisional: OPQ-26
// Spec: UC-012, AV-4, AG-10
/** @purity pure */
export function reasonOfStepRefusal(refusal: ReplacementRefusal): WriteRefusalReason {
  if (refusal.step !== 'WS-3') return reasonOfPlanRefusal(refusal)
  return refusal.reason === 'notOwnStep' ? 'notOwnEdit' : 'historyEmpty'
}

// Provisional: OPQ-26
// Spec: UC-012, AG-10, FR-031
/** @purity pure */
export function stepRefusalWhat(refusal: ReplacementRefusal): string {
  if (refusal.step !== 'WS-3') return `${refusal.step} refused it; the rule is ${ruleOfPlanRefusal(refusal)}`
  if (refusal.reason === 'notOwnStep') return 'AG-10: the step was written by another writer, not by you'
  return 'FR-031: the history holds no step to move'
}
