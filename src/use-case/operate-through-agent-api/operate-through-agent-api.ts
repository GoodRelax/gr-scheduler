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

// Provisional: OPQ-26
// Spec: UC-012, AV-4, WS-1, WS-2, WS-3
/** @purity pure */
export function reasonOfPlanRefusal(refusal: PlanRefusal): WriteRefusalReason {
  switch (refusal.step) {
    case 'WS-1':
      return 'staleStamp'
    case 'WS-2':
      return refusal.reason
    case 'WS-3':
      return 'commandRefused'
  }
}

// Spec: AV-4, AG-9
const MOMENT_REFUSAL_MESSAGES: Readonly<Record<Extract<PlanRefusal, { readonly step: 'WS-2' }>['reason'], string>> = {
  dragInProgress: 'A person is dragging on the page; try again shortly.',
  inPlaceEditInProgress: 'A person has not finished typing in place on the page; try again shortly.',
  questionInProgress: 'The page is asking the person a question; try again shortly.',
  noticeDeliveryInProgress: 'The page is handing out the notices of a change; try again shortly.',
}

// Spec: UC-012, AG-2, AG-3, AG-9, AV-3, JDG-3285
// Why: the message is read by the agent, so it names no row of the specification.
/** @purity pure */
export function planRefusalMessage(refusal: PlanRefusal): string {
  switch (refusal.step) {
    case 'WS-1':
      return 'The stamp you passed is not the current one; read again and retry.'
    case 'WS-2':
      return MOMENT_REFUSAL_MESSAGES[refusal.reason]
    case 'WS-3':
      return 'The batch was not applied: a command of it was refused (commandRefusals names it).'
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
// Spec: UC-012, AG-10, FR-031, AV-3, JDG-3285
/** @purity pure */
export function stepRefusalWhat(refusal: ReplacementRefusal): string {
  if (refusal.step !== 'WS-3') return planRefusalMessage(refusal)
  if (refusal.reason === 'notOwnStep') return 'The step was written by another writer, not by you.'
  return 'The history holds no step to move.'
}
