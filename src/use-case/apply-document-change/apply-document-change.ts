// File: ApplyDocumentChange: the one write path to the document.
// @unit      UF-8   (docs/spec/05-07-design.md, table T-075)
// @component ApplyDocumentChange, layer UseCase (table T-062)
// @purity    non-pure
// @publishes table T-064 row PI-8

import type { Document } from '../../entity/document-model/document/document'
import type { HeldDocument } from '../undo-edit/undo-edit'
import {
  changedViewValuesOf,
  isSameApartFromViewValues,
  isUnsavedEditsDiscardAgreed,
  planDocumentChange,
  planDocumentReplacement,
  updateTimeAfterEarlierOnes,
  type ChangePlan,
  type PlanInput,
  type ChangeRefusal,
  type ReplacementCall,
  type ReplacementInput,
  type ReplacementPlan,
  type ReplacementRefusal,
} from './document-change-plan'

export type {
  DocumentCommand,
  EditReport,
  SettingsLimits,
} from '../edit-document/edit-document'
import type { EditReport } from '../edit-document/edit-document'
export type { ChangeStep, HeldDocument } from '../undo-edit/undo-edit'
// Spec: OP-22, OP-23
export { changedViewValuesOf, isSameApartFromViewValues, isUnsavedEditsDiscardAgreed }
export type {
  BatchRefusal,
  ChangedViewValues,
  ImportCall,
  PlanInput,
  ChangeRefusal,
  ReplacementCall,
  ReplacementInput,
  ReplacementRefusal,
  WriteReadiness,
} from './document-change-plan'

export interface DocumentHolder {
  /** @purity semi-pure-mutable */
  read(): HeldDocument
  /** @purity non-pure */
  replace(next: HeldDocument): void
}

export interface ChangeAudience {
  /** @purity non-pure */
  deliver(document: Document, isScheduleDataUpdated: boolean): void
}

export type ApplyOutcome =
  | { readonly ok: false; readonly refusal: ChangeRefusal }
  | {
      readonly ok: true
      readonly document: Document
      readonly isScheduleDataUpdated: boolean
      readonly report: EditReport
    }

export type ReplaceOutcome =
  | { readonly ok: false; readonly refusal: ReplacementRefusal }
  | {
      readonly ok: true
      readonly document: Document
      readonly isScheduleDataUpdated: boolean
    }

// Why: the delivery window is the caller's session state (changeDeliveryStateMachine.delivering),
// handed in on WriteReadiness (CR-440).
/** @purity non-pure */
function replaceThenTell(
  next: HeldDocument,
  isScheduleDataUpdated: boolean,
  holder: DocumentHolder,
  audience: ChangeAudience,
): void {
  holder.replace(next)
  audience.deliver(next.document, isScheduleDataUpdated)
}

// Spec: IMPS-2260
/** @purity pure */
function heldAfterWrite(held: HeldDocument, next: HeldDocument, writtenAt: string | null): HeldDocument {
  const times = held.writtenUpdateTimes ?? []
  if (writtenAt === null) return { ...next, writtenUpdateTimes: times }
  const later = times.filter((time) => Date.parse(time) > Date.parse(writtenAt))
  return { ...next, writtenUpdateTimes: [...later, writtenAt] }
}

// Spec: CP-8, T-067, IMPS-2260
/** @purity non-pure */
export function applyDocumentChange(
  input: Omit<PlanInput, 'document' | 'history'>,
  holder: DocumentHolder,
  audience: ChangeAudience,
): ApplyOutcome {
  const held = holder.read()
  const updatedAt = updateTimeAfterEarlierOnes(input.updatedAt, held)
  const plan: ChangePlan = planDocumentChange({
    ...input,
    updatedAt,
    document: held.document,
    history: held.history,
  })
  // Why: a refused plan is already the refused outcome, so it is handed back as it is.
  if (!plan.ok) return plan

  // Why: a write that only moves the view keeps the stamp, so it writes no update time.
  const isStamped = plan.document.documentStamp !== held.document.documentStamp
  replaceThenTell(
    heldAfterWrite(held, { document: plan.document, history: plan.history }, isStamped ? updatedAt : null),
    plan.isScheduleDataUpdated,
    holder,
    audience,
  )
  return {
    ok: true,
    document: plan.document,
    isScheduleDataUpdated: plan.isScheduleDataUpdated,
    report: plan.report,
  }
}

/** @purity pure */
function callUpdatedAfter(call: ReplacementCall, held: HeldDocument): ReplacementCall {
  if (!('updatedAt' in call) || call.updatedAt === undefined) return call
  return { ...call, updatedAt: updateTimeAfterEarlierOnes(call.updatedAt, held) }
}

// Spec: T-230, IMPS-2260
/** @purity non-pure */
export function replaceDocument(
  input: Omit<ReplacementInput, 'held'>,
  holder: DocumentHolder,
  audience: ChangeAudience,
): ReplaceOutcome {
  const held = holder.read()
  const call = callUpdatedAfter(input.call, held)
  const plan: ReplacementPlan = planDocumentReplacement({
    ...input,
    call,
    held,
  })
  if (!plan.ok) return plan

  const next = heldAfterWrite(held, plan.next, 'updatedAt' in call ? call.updatedAt ?? null : null)
  replaceThenTell(next, plan.isScheduleDataUpdated, holder, audience)
  return { ok: true, document: plan.next.document, isScheduleDataUpdated: plan.isScheduleDataUpdated }
}
