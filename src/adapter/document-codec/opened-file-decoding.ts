// File: DocumentCodec: decodes an opened file's text into a document by its format -- names why it was refused, reads a broken same-version GRS JSON into a repair, drops a running hyperlink from an MSPDI and completes the custom colors of a startup document.
// @unit      UF-293  (docs/spec/05-07-design.md, table T-075)
// @component DocumentCodec, layer Adapter (table T-062)
// @purity    pure

import type { Document } from '../../entity/document-model/document/document'
import { scheduleViolations, withCompletedCustomColors, type ScheduleData } from '../../entity/document-model/schedule/schedule'
import { withLostLeaderLinesRemoved } from '../../use-case/edit-document/edit-document'
import type { ExchangeFormat } from './document-codec'
import { documentFromEmbeddedHtml } from './embedded-html-codec'
import { documentFromJson, type BrokenSpotsRepair, type FileRuleFault, type JsonFault, type JsonRefusalReason } from './json-codec'
import { documentFromMspdi, mspdiExclusionsOf, type MspdiExclusions, type TaskStructureFault } from './mspdi-codec'
import type { UnusableMspdiValue } from './mspdi-xml'

const NOT_OPENABLE_HTML_REASON: 'RS-67' = 'RS-67'

const NOT_MSPDI_SCHEMA_REASON: 'RS-96' = 'RS-96'

const UNUSABLE_MSPDI_VALUE_REASON: 'RS-109' = 'RS-109'

const NO_EXCLUSIONS: MspdiExclusions = Object.freeze({ droppedTaskNames: [], skippedPredecessorLinks: [], removedParentReferences: [], skippedBaselines: [] })

export interface DecodedIntake {
  readonly document: Document
  readonly clampedCount: number
  readonly duplicateLeaves: number
  readonly droppedHyperlinks: number
  readonly shortenedSlopeTasks: number
  readonly removedLeaderLines: number
  readonly unlistedNoticeCount: number
  readonly isNewerFormat: boolean
  // Spec: RS-114
  readonly exceptionDaysWithUnreadTimes: Extract<ReturnType<typeof documentFromMspdi>, { readonly ok: true }>['exceptionDaysWithUnreadTimes']
  readonly exclusions: MspdiExclusions
}

export interface RefusedIntake {
  readonly refusal: JsonRefusalReason | typeof NOT_OPENABLE_HTML_REASON | typeof NOT_MSPDI_SCHEMA_REASON | typeof UNUSABLE_MSPDI_VALUE_REASON
  readonly unusableValue?: UnusableMspdiValue
  readonly isNotParsed?: true
  readonly faults?: readonly JsonFault[]
}

// Spec: FR-382, IMPS-2012
export interface BrokenIntake {
  readonly repaired: DecodedIntake
  readonly unreadColumns: readonly string[]
  readonly brokenTaskUids: readonly number[]
  readonly cutTexts: BrokenSpotsRepair['cutTexts']
  readonly leftOutHyperlinkUrls: BrokenSpotsRepair['leftOutHyperlinkUrls']
}

// Why: a readable MSPDI refused for a row (MR-4) has no row of its own in table T-233, so each fault falls to RS-15.
export interface UnreadableFile {
  readonly unlistedFaultCount: number
  readonly structureRefusals: readonly StructureRefusal[]
  // Spec: RS-140
  readonly loopTaskNames?: readonly (string | null)[]
}

interface StructureRefusal {
  readonly rule: 'IV-1' | 'IV-2' | 'RS-140' | FileRuleFault['rule']
  readonly at: string
  readonly what: string
  readonly taskGroupId?: string
}

// Spec: MR-10, RS-140
const STRUCTURE_RULE_OF: { readonly [Reason in TaskStructureFault['reason']]: StructureRefusal['rule'] } = {
  duplicateTaskUid: 'IV-1',
  missingParentTask: 'IV-2',
  predecessorCycle: 'RS-140',
}

// Spec: MR-10, MR-15, FR-076
/** @purity pure */
function unreadableFileOfMspdi(read: Extract<ReturnType<typeof documentFromMspdi>, { readonly ok: false }>): UnreadableFile {
  const { reason } = read
  if (reason !== 'duplicateTaskUid' && reason !== 'missingParentTask' && reason !== 'predecessorCycle') {
    return { unlistedFaultCount: read.faults.length, structureRefusals: [] }
  }
  const rule = STRUCTURE_RULE_OF[reason]
  const structureRefusals = read.faults.map(/** @purity pure */ (fault) => ({ rule, at: fault.at, what: fault.what }))
  return { unlistedFaultCount: 0, structureRefusals, ...(read.loopTaskNames === undefined ? {} : { loopTaskNames: read.loopTaskNames }) }
}

// Spec: IMPS-2109
/** @purity pure */
function decodedJsonIntake(read: Extract<ReturnType<typeof documentFromJson>, { readonly ok: true }>): DecodedIntake {
  const { document, removedLeaderLines } = withLostLeaderLinesRemoved(read.document)
  return {
    document,
    removedLeaderLines,
    clampedCount: read.clampedCount,
    duplicateLeaves: 0,
    droppedHyperlinks: 0,
    shortenedSlopeTasks: 0,
    unlistedNoticeCount: 0,
    isNewerFormat: read.formatVersion === 'newerThanKnown',
    exceptionDaysWithUnreadTimes: [],
    exclusions: NO_EXCLUSIONS,
  }
}

// Spec: OP-12, FR-073, IMPS-1074, IMPS-1075, IMPS-469, IMPS-1071, IMPS-2022, IMPS-2033, IMPS-2108, FR-012, FR-021, MR-18, RS-121, IV-26, IV-27, IV-28
/** @purity pure */
export function decodedDocument(
  format: ExchangeFormat,
  text: string,
  current: Document,
  known: { readonly greatestKnownVersion: string; readonly containerOrder: readonly string[] },
): DecodedIntake | RefusedIntake | UnreadableFile | BrokenIntake {
  if (format === 'grsJson' || format === 'singleHtml') {
    // Trap: omit this argument and OP-7 silently answers notCompared (FR-073).
    const read =
      format === 'grsJson'
        ? documentFromJson(text, known.greatestKnownVersion)
        : documentFromEmbeddedHtml(text, known.containerOrder, known.greatestKnownVersion)
    if (!read.ok && read.reason === 'entryCountNotOne') return { refusal: NOT_OPENABLE_HTML_REASON }
    if (read.ok) return decodedJsonIntake(read)
    if (read.ruleFaults !== undefined) return { unlistedFaultCount: 0, structureRefusals: read.ruleFaults }
    if (read.repair === undefined) return { refusal: read.reason, faults: read.faults, ...(read.isNotJson === true ? { isNotParsed: true } : {}) }
    const { reading, unknownColumns, brokenTaskUids, cutTexts, leftOutHyperlinkUrls } = read.repair
    return { repaired: decodedJsonIntake(reading), unreadColumns: unknownColumns, brokenTaskUids, cutTexts, leftOutHyperlinkUrls }
  }
  const read = documentFromMspdi(text, current)
  if (!read.ok && read.reason === 'notConformingToSchema') return read.isNotXml === true ? { refusal: NOT_MSPDI_SCHEMA_REASON, isNotParsed: true } : { refusal: NOT_MSPDI_SCHEMA_REASON }
  if (!read.ok && read.unusableValue !== undefined) return { refusal: UNUSABLE_MSPDI_VALUE_REASON, unusableValue: read.unusableValue }
  if (!read.ok) return unreadableFileOfMspdi(read)
  const dropped = withRunningHyperlinksDropped(read.document.scheduleData)
  return {
    document: { ...read.document, scheduleData: dropped.scheduleData },
    droppedHyperlinks: dropped.droppedHyperlinks,
    shortenedSlopeTasks: read.shortenedSlopeTasks,
    removedLeaderLines: 0,
    clampedCount: 0,
    duplicateLeaves: read.duplicateLeaves,
    unlistedNoticeCount: read.notices.length,
    isNewerFormat: false,
    exceptionDaysWithUnreadTimes: read.exceptionDaysWithUnreadTimes,
    exclusions: mspdiExclusionsOf(read),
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

// Spec: CV-3, BO-2
/** @purity pure */
export function startupChoiceAsRead<T extends { readonly document: Document }>(choice: T): T {
  const document = withCompletedCustomColors(choice.document)
  if (document === choice.document) return choice
  return { ...choice, document }
}
