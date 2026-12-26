// File: SingleHtmlShell: reads an opened file's text into a document to take in -- decodes it, names why it was refused, reads a broken same-version GRS JSON into a repair, and drops tasks with their WBS subtrees.
// @unit      UF-243  (docs/spec/05-07-design.md, table T-075)
// @component SingleHtmlShell, layer Framework (table T-062)
// @purity    pure

import type { Document } from '../../entity/document-model/document/document'
import { scheduleViolations, withCompletedCustomColors, type ScheduleData } from '../../entity/document-model/schedule/schedule'
import { editDocument, listsOf, wbsSubtreesOf, withLostLeaderLinesRemoved } from '../../use-case/edit-document/edit-document'
import { taskUidsWithAnUnusableDate } from '../../use-case/exchange-with-wbs-master/exchange-with-wbs-master'
import type { NoticeReason } from '../../use-case/advance-screen-session/advance-screen-session'
import type { validateImportedDocument } from '../../use-case/validate-imported-document/validate-imported-document'
import {
  documentFromEmbeddedHtml,
  documentFromJson,
  documentFromMspdi,
  type ExchangeFormat,
} from '../../adapter/document-codec/document-codec'
import { DEFAULT_TASK_GROUP_NAME } from '../../adapter/screen-renderer/screen-renderer'
import type { DocumentFileFlowHands } from './document-file-flow'

type SettingsLimitsHands = Pick<DocumentFileFlowHands, 'settingsLimitsOf'>

export const NOT_OPENABLE_HTML_REASON: Extract<NoticeReason, 'RS-67'> = 'RS-67'

const NOT_MSPDI_SCHEMA_REASON: Extract<NoticeReason, 'RS-96'> = 'RS-96'

const UNUSABLE_MSPDI_VALUE_REASON: Extract<NoticeReason, 'RS-109'> = 'RS-109'

export type UnusableMspdiValue = NonNullable<Extract<ReturnType<typeof documentFromMspdi>, { readonly ok: false }>['unusableValue']>

type JsonRefusalReason = Extract<ReturnType<typeof documentFromJson>, { readonly ok: false }>['reason']

const NO_DROPPED_SEEDS: ReadonlySet<number> = new Set<number>()

export interface DecodedIntake {
  readonly document: Document
  readonly clampedCount: number
  readonly recountedCount: number
  readonly duplicateLeaves: number
  readonly droppedHyperlinks: number
  readonly removedLeaderLines: number
  readonly unlistedNoticeCount: number
  readonly isNewerFormat: boolean
  // Spec: RS-114
  readonly exceptionDaysWithUnreadTimes: Extract<ReturnType<typeof documentFromMspdi>, { readonly ok: true }>['exceptionDaysWithUnreadTimes']
}

export interface RefusedIntake {
  readonly refusal: JsonRefusalReason | typeof NOT_OPENABLE_HTML_REASON | typeof NOT_MSPDI_SCHEMA_REASON | typeof UNUSABLE_MSPDI_VALUE_REASON
  readonly unusableValue?: UnusableMspdiValue
}

// Spec: FR-382, IMPS-2012
export interface BrokenIntake {
  readonly repaired: DecodedIntake
  readonly unreadColumns: readonly string[]
  readonly brokenTaskUids: readonly number[]
}

// Why: a readable MSPDI refused for a row (MR-4) has no row of its own in table T-233, so each fault falls to RS-15.
export interface UnreadableMspdi {
  readonly unlistedFaultCount: number
}

// Spec: IMPS-2109
/** @purity pure */
function decodedJsonIntake(read: Extract<ReturnType<typeof documentFromJson>, { readonly ok: true }>): DecodedIntake {
  const { document, removedLeaderLines } = withLostLeaderLinesRemoved(read.document)
  return {
    document,
    removedLeaderLines,
    clampedCount: read.clampedCount,
    recountedCount: read.recountedCount,
    duplicateLeaves: 0,
    droppedHyperlinks: 0,
    unlistedNoticeCount: 0,
    isNewerFormat: read.formatVersion === 'newerThanKnown',
    exceptionDaysWithUnreadTimes: [],
  }
}

// Spec: OP-12, FR-073, IMPS-1074, IMPS-1075, IMPS-469, IMPS-1071, IMPS-2022, IMPS-2033, IMPS-2108
/** @purity pure */
export function decodedDocument(
  format: ExchangeFormat,
  text: string,
  current: Document,
  known: { readonly greatestKnownVersion: string; readonly containerOrder: readonly string[] },
): DecodedIntake | RefusedIntake | UnreadableMspdi | BrokenIntake {
  if (format === 'grsJson' || format === 'singleHtml') {
    // Trap: omit this argument and OP-7 silently answers notCompared (FR-073).
    const read =
      format === 'grsJson'
        ? documentFromJson(text, known.greatestKnownVersion)
        : documentFromEmbeddedHtml(text, known.containerOrder, known.greatestKnownVersion)
    if (!read.ok && read.reason === 'entryCountNotOne') return { refusal: NOT_OPENABLE_HTML_REASON }
    if (read.ok) return decodedJsonIntake(read)
    if (read.repair === undefined) return { refusal: read.reason }
    const { reading, unknownColumns, brokenTaskUids } = read.repair
    return { repaired: decodedJsonIntake(reading), unreadColumns: unknownColumns, brokenTaskUids }
  }
  const read = documentFromMspdi(text, current)
  if (!read.ok && read.reason === 'notConformingToSchema') return { refusal: NOT_MSPDI_SCHEMA_REASON }
  if (!read.ok && read.unusableValue !== undefined) return { refusal: UNUSABLE_MSPDI_VALUE_REASON, unusableValue: read.unusableValue }
  if (!read.ok) return { unlistedFaultCount: read.faults.length }
  const dropped = withRunningHyperlinksDropped(read.document.scheduleData)
  return {
    document: { ...read.document, scheduleData: dropped.scheduleData },
    droppedHyperlinks: dropped.droppedHyperlinks,
    removedLeaderLines: 0,
    clampedCount: 0,
    // Why: an MSPDI keeps the percent complete it carried (FR-012, FR-021).
    recountedCount: 0,
    duplicateLeaves: read.duplicateLeaves,
    unlistedNoticeCount: read.notices.length,
    isNewerFormat: false,
    exceptionDaysWithUnreadTimes: read.exceptionDaysWithUnreadTimes,
  }
}

// Spec: IMPS-2033, IV-25, RS-98
/** @purity pure */
export function withRunningHyperlinksDropped(scheduleData: ScheduleData): {
  readonly scheduleData: ScheduleData
  readonly droppedHyperlinks: number
} {
  const breaking = new Set(scheduleViolations(scheduleData, {}, ['IV-25']).map((one) => one.at))
  let droppedHyperlinks = 0
  const tasks = (scheduleData.tasks ?? []).map(/** @purity pure */ (task, index) => {
    if (!breaking.has(`/scheduleData/tasks/${index}/hyperlinkAddress`)) return task
    droppedHyperlinks += 1
    const { hyperlinkAddress: _address, hyperlink: _title, ...kept } = task
    return kept
  })
  return droppedHyperlinks === 0 ? { scheduleData, droppedHyperlinks } : { scheduleData: { ...scheduleData, tasks }, droppedHyperlinks }
}

// Spec: FR-023, CD-1
// Why: a Task whose date cannot be used goes with its WBS subtree, and the open goes on without it.
/** @purity pure */
export function withUnusableDatesDropped(
  hands: SettingsLimitsHands,
  incoming: Document,
  verdict: ReturnType<typeof validateImportedDocument>,
): { readonly document: Document; readonly droppedNames: readonly (string | null)[] } {
  const tasks = listsOf(incoming.scheduleData).tasks
  const droppedSeeds = verdict.ok ? NO_DROPPED_SEEDS : taskUidsWithAnUnusableDate(verdict.refusals, tasks)
  return withTaskSubtreesDropped(hands, incoming, droppedSeeds)
}

// Spec: CD-1, IMPS-936, IMPS-2015
/** @purity pure */
export function withTaskSubtreesDropped(
  hands: SettingsLimitsHands,
  incoming: Document,
  droppedSeeds: ReadonlySet<number>,
): { readonly document: Document; readonly droppedNames: readonly (string | null)[] } {
  const tasks = listsOf(incoming.scheduleData).tasks
  const lost = wbsSubtreesOf(tasks, droppedSeeds)
  const droppedNames = tasks.filter((task) => lost.has(task.uid)).map((task) => task.name ?? null)
  let document = incoming
  for (const uid of droppedSeeds) {
    if (!listsOf(document.scheduleData).tasks.some((one) => one.uid === uid)) continue
    const result = editDocument(document, { type: 'deleteTask', taskUid: uid }, hands.settingsLimitsOf(null), DEFAULT_TASK_GROUP_NAME)
    if (result.ok) document = result.document
  }
  return { document, droppedNames }
}

// Spec: CV-3, BO-2
/** @purity pure */
export function startupChoiceAsRead<T extends { readonly document: Document }>(choice: T): T {
  const document = withCompletedCustomColors(choice.document)
  if (document === choice.document) return choice
  return { ...choice, document }
}
