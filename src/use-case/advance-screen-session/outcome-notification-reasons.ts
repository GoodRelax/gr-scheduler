// File: AdvanceScreenSession: picks the reason the shell tells (table T-233) and the question it asks (NT-7) from what happened.
// @unit      UF-288  (docs/spec/05-07-design.md, table T-075)
// @component AdvanceScreenSession, layer UseCase (table T-062)
// @purity    pure

import type { ChangeRefusal, ReplacementRefusal } from '../apply-document-change/apply-document-change'
import { READ_ONLY_TASK_GROUP_REFUSAL, type Refusal } from '../edit-document/edit-document'
import type { ScreenSession, SessionEvent } from './advance-screen-session'
import type { FileFlowQuestion } from './file-flow-values'
import { NOTIFICATION_DISPLAY_OF_REASON, type NotificationReason } from './notification-values'

// Why: what the FR-023 check refuses is told by the refusing row (table T-220, or a limit row of table T-233).
export type ImportRefusalRow = Extract<NotificationReason, `IV-${string}` | 'RS-15' | 'RS-78' | 'RS-79' | 'RS-80' | 'RS-81'>

export type StartupNotificationReason =
  | Extract<NotificationReason, 'RS-15' | 'RS-21' | 'RS-25' | 'RS-26' | 'RS-51' | 'RS-52' | 'RS-63' | 'RS-64' | 'RS-67' | 'RS-112'>
  | ImportRefusalRow

export const CONFIRMATION_MANNER = 'NT-7'

export type ConfirmationQuestion = FileFlowQuestion['question']

const DISCARD_QUESTION: ConfirmationQuestion = 'QN-5'

const GRS_RESET_QUESTION: ConfirmationQuestion = 'QN-11'

const NOTIFICATION_REASON_OF_WRITE_REFUSAL: Readonly<
  Record<ChangeRefusal['reason'] | ReplacementRefusal['reason'], NotificationReason | null>
> = {
  staleStamp: 'RS-6',
  dragInProgress: 'RS-7',
  inPlaceEditInProgress: 'RS-8',
  questionInProgress: 'RS-27',
  noticeDeliveryInProgress: 'RS-9',
  refused: 'RS-10',
  importRefused: null,
  // Why: only the Agent API names a writer on RD-1 / RD-2 (AM-9, AM-10); its refusal goes back to the caller.
  noStepToMove: null,
  notOwnStep: null,
}

interface RefusalSituation {
  readonly reason: NotificationReason
  readonly command: string | null
  readonly rule: string
  readonly reasonCategory?: Refusal['reasonCategory']
}

const REFUSAL_SITUATIONS: readonly RefusalSituation[] = [
  { reason: 'RS-61', command: null, rule: 'GP-1', reasonCategory: READ_ONLY_TASK_GROUP_REFUSAL.reason },
  { reason: 'RS-61', command: null, rule: 'GP-7', reasonCategory: READ_ONLY_TASK_GROUP_REFUSAL.reason },
  { reason: 'RS-54', command: 'CM-106', rule: 'FR-083' },
  { reason: 'RS-55', command: null, rule: 'HM-4' },
  { reason: 'RS-56', command: 'CM-36', rule: 'FR-009', reasonCategory: 'bothEndsAreOneTask' },
  { reason: 'RS-57', command: null, rule: 'IV-1' },
  { reason: 'RS-58', command: 'CM-6', rule: 'FR-012' },
  { reason: 'RS-58', command: 'CM-105', rule: 'FR-012' },
  { reason: 'RS-145', command: 'CM-111', rule: 'FX-1' },
  { reason: 'RS-58', command: null, rule: 'IV-10' },
  { reason: 'RS-144', command: null, rule: 'IMPS-2363' },
  { reason: 'RS-82', command: null, rule: 'IV-2' },
  { reason: 'RS-83', command: null, rule: 'IV-6' },
  { reason: 'RS-84', command: null, rule: 'IV-9' },
  { reason: 'RS-85', command: null, rule: 'IV-11' },
  { reason: 'RS-86', command: null, rule: 'IV-12' },
  { reason: 'RS-87', command: null, rule: 'IV-14' },
  { reason: 'RS-88', command: null, rule: 'IV-21' },
  { reason: 'RS-97', command: null, rule: 'AV-4', reasonCategory: 'hyperlinkSchemeNotAllowed' },
]

// Spec: IMPS-338, IMPS-1422, IMPS-1125, IMPS-1130
/** @purity pure */
function situationReasonOf(one: Refusal): NotificationReason | null {
  for (const situation of REFUSAL_SITUATIONS) {
    if (situation.rule !== one.rule) continue
    if (situation.command !== null && situation.command !== one.command) continue
    if (situation.reasonCategory !== undefined && situation.reasonCategory !== one.reasonCategory) {
      continue
    }
    return situation.reason
  }
  return null
}

// Spec: T-233, WS-3, RS-10, RW-17, IMPS-1130
/** @purity pure */
export function notificationReasonOfRefusals(refusals: readonly Refusal[]): NotificationReason {
  const first = refusals.length > 0 ? situationReasonOf(refusals[0] as Refusal) : null
  return first !== null && refusals.every((one) => situationReasonOf(one) === first) ? first : 'RS-10'
}

/** @purity pure */
export function reasonOfWriteRefusal(refusal: ChangeRefusal | ReplacementRefusal): NotificationReason | null {
  if (refusal.step === 'WS-3' && refusal.reason === 'refused') return notificationReasonOfRefusals(refusal.refusals)
  if (refusal.step === 'WS-3' && refusal.reason === 'importRefused') return reasonOfImportRefusal(refusal.refusal)
  return NOTIFICATION_REASON_OF_WRITE_REFUSAL[refusal.reason]
}

type ImportRefusal = Extract<ReplacementRefusal, { readonly reason: 'importRefused' }>['refusal']

const IMPORT_CANCELED_RULE: ImportRefusal['rule'] = 'MG-6'
const UID_LIMIT_RULE: ImportRefusal['rule'] = 'MG-19'
const UID_LIMIT_REASON: NotificationReason = 'RS-146'
const READ_ONLY_MERGE_RULE: ImportRefusal['rule'] = 'MG-21'
const READ_ONLY_MERGE_REASON: NotificationReason = 'RS-147'
const TOO_DEEP_MERGE_RULE: ImportRefusal['rule'] = 'MG-23'
const TOO_DEEP_MERGE_REASON: NotificationReason = 'RS-149'

// Spec: OP-20, MG-6, MG-19, MG-21, MG-23, RS-15, RS-146, RS-147, RS-149, IMPS-1134
/** @purity pure */
export function reasonOfImportRefusal(refusal: ImportRefusal): NotificationReason | null {
  if (refusal.rule === IMPORT_CANCELED_RULE) return null
  if (refusal.rule === UID_LIMIT_RULE) return UID_LIMIT_REASON
  if (refusal.rule === READ_ONLY_MERGE_RULE) return READ_ONLY_MERGE_REASON
  if (refusal.rule === TOO_DEEP_MERGE_RULE) return TOO_DEEP_MERGE_REASON
  return Object.hasOwn(NOTIFICATION_DISPLAY_OF_REASON, refusal.rule) ? (refusal.rule as NotificationReason) : UNLISTED_IMPORT_REFUSAL_ROW
}

export const ACTUAL_TO_PLANNED_DURATION_CHANGED_REASON: NotificationReason = 'RS-52'

export const HEIGHT_CEILING_REASON: NotificationReason = 'RS-43'

export const PROMPT_COPIED_REASON: NotificationReason = 'RS-65'

export const COPY_REFUSED_REASON: NotificationReason = 'RS-15'

export const PICTURE_COPIED_REASON: NotificationReason = 'RS-68'

export const SEAM_ABSENT_REASON: NotificationReason = 'RS-3'

const NO_WORKING_WEEKDAY_REASON: Extract<NotificationReason, 'RS-21'> = 'RS-21'

export const STACK_SAFETY_CAP_REASON: NotificationReason = 'RS-24'

export const NOTHING_TO_DO_REASON: NotificationReason = 'RS-27'

export const WORKING_TIMES_UNLIKE_DAY_REASON: NotificationReason = 'RS-89'

const UNLISTED_IMPORT_REFUSAL_ROW: ImportRefusalRow = 'RS-15'

// Spec: IMPS-1134, FR-076
/** @purity pure */
export function notificationCountsOfImportRefusals(
  refusals: readonly { readonly rule: string }[],
): ReadonlyMap<ImportRefusalRow, number> {
  const counts = new Map<ImportRefusalRow, number>()
  for (const one of refusals) {
    const row = Object.hasOwn(NOTIFICATION_DISPLAY_OF_REASON, one.rule) ? (one.rule as ImportRefusalRow) : UNLISTED_IMPORT_REFUSAL_ROW
    counts.set(row, (counts.get(row) ?? 0) + 1)
  }
  return counts
}

// Spec: FR-088, IV-17
/** @purity pure */
export function noWorkingWeekdayReason(hasNoWorkingWeekday: boolean): StartupNotificationReason | null {
  return hasNoWorkingWeekday ? NO_WORKING_WEEKDAY_REASON : null
}

// Spec: IMPS-986, WP-8
// Why: asked even with no unsaved edits; the document is named only when it has some.
/** @purity pure */
export function grsResetEntryPressedOf(projectTitle: string | null, session: ScreenSession): SessionEvent {
  const isUnsaved = session.fileFlow.currentUnsavedEditsState.kind === 'editsUnsaved'
  const items = isUnsaved ? discardQuestionOf(projectTitle).items : []
  return { type: 'grsResetEntryPressed', question: { manner: CONFIRMATION_MANNER, question: GRS_RESET_QUESTION, items } }
}

/** @purity pure */
export function discardQuestionOf(projectTitle: string | null): FileFlowQuestion {
  return {
    manner: CONFIRMATION_MANNER,
    question: DISCARD_QUESTION,
    items: [{ name: projectTitle, isShownOnAnotherTaskGroup: false }],
  }
}
