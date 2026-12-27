// File: SingleHtmlShell: what an opening keeps and tells beside the document itself: the MSPDI value it refused, the notices of a landed reading, the date-times converted as it lands, and the tally of reported counts.
// @unit      UF-277   (docs/spec/05-07-design.md, table T-075)
// @component SingleHtmlShell, layer Framework (table T-062)
// @purity    non-pure

import type { Document } from '../../entity/document-model/document/document'
import { scheduleDataZoneKeyOf, zoneClockOf } from '../../entity/document-model/schedule/schedule'
import type { InsertedValues, OffsetDateValueTold } from '../../adapter/screen-renderer/screen-renderer'
import type { NoticeReason } from '../../use-case/advance-screen-session/advance-screen-session'
import type { ImportReport, ImportRequest, OpenChoice } from '../../use-case/import-document/import-document'
import {
  NOTICE_DISPLAY_OF_REASON,
  NOTICE_WORDS_ROW_OF_REASON,
  type SessionEvent,
} from '../../use-case/advance-screen-session/advance-screen-session'
import { listsOf } from '../../use-case/edit-document/edit-document'
import { taskUidsWithAnUnusableDate } from '../../use-case/exchange-with-wbs-master/exchange-with-wbs-master'
import { validateImportedDocument } from '../../use-case/validate-imported-document/validate-imported-document'
import { landingPlacesOf, withDateTimesConverted, withTaskSubtreesDropped, type UnusableMspdiValue } from './document-intake'
import type { DocumentFileFlowHands } from './document-file-flow'

export interface OpenedReading {
  readonly isNewerFormat: boolean
  readonly removedLeaderLines?: number
}

export const NOT_NEWER: OpenedReading = { isNewerFormat: false }

// Spec: IMPS-1000, IMPS-1003, IMPS-1008, FR-360, IMPS-2109, RS-110
// Why: an overlay takes in no Comment Box, so it has no removed Leader Line to tell.
/** @purity non-pure */
export function tellOpenedReading(hands: Pick<DocumentFileFlowHands, 'raiseNotice'>, reading: OpenedReading, openChoice: OpenChoice): void {
  if (reading.isNewerFormat) hands.raiseNotice('RS-63', null)
  const removed = openChoice === 'baseline' ? 0 : reading.removedLeaderLines ?? 0
  if (removed > 0) hands.raiseNotice('RS-110', removed)
}

// Spec: IMPS-2108, RS-109
// Why: a raised notice carries a reason and a count only, so the element and value stand here for the words to read.
/** @purity non-pure */
export function unusableMspdiValueHoldOf() {
  let told: UnusableMspdiValue | null = null
  return {
    /** @purity semi-pure-mutable */
    readUnusableMspdiValue: (): UnusableMspdiValue | null => told,
    /** @purity non-pure */
    noteUnusableMspdiValue: (value: UnusableMspdiValue): void => void (told = value),
  }
}

const OFFSET_DATES_CONVERTED_REASON: Extract<NoticeReason, 'RS-112'> = 'RS-112'
const TIME_ZONE_CONVERTED_REASON: Extract<NoticeReason, 'RS-113'> = 'RS-113'

// Spec: T-290, IMPS-1133
// Why: the values the words of RS-112 and RS-113 take ride with the count to the Import Report (insertedValues).
export interface ConversionTelling {
  readonly raiseNotice: (reason: NoticeReason, affectedCount: number | null) => void
  readonly insertValues: (reason: NoticeReason, values: OffsetDateValueTold) => void
}

// Spec: IMPS-764, IMPS-2110, MG-15, OP-3
// Why: converted once, after the choice, to the document it lands in: the file's own on a replace, the current one on a merge or
// an overlay; a merged or overlaid MSPDI holds no time zone, so its values read in the current one.
/** @purity non-pure */
export function convertedAsLanding(
  telling: ConversionTelling,
  incoming: Document,
  landing: { readonly current: Document; readonly choice: OpenChoice; readonly format: ImportRequest['format'] },
): Document {
  const incomingZone = scheduleDataZoneKeyOf(incoming.scheduleData)
  const isIntoCurrent = landing.choice !== 'replace'
  const zone = isIntoCurrent ? scheduleDataZoneKeyOf(landing.current.scheduleData) : incomingZone
  const fromZone = isIntoCurrent && landing.format === 'mspdi' ? zone : incomingZone
  const done = withDateTimesConverted(incoming, zone, zoneClockOf(fromZone).offsetMinutes, landingPlacesOf(landing.current.scheduleData, landing.choice))
  if (done.told !== null) {
    telling.insertValues(OFFSET_DATES_CONVERTED_REASON, done.told)
    telling.raiseNotice(OFFSET_DATES_CONVERTED_REASON, done.count)
  }
  if (done.zoneConverted > 0) {
    telling.insertValues(TIME_ZONE_CONVERTED_REASON, { place: null, value: null, converted: null, zone, fromZone })
    telling.raiseNotice(TIME_ZONE_CONVERTED_REASON, done.zoneConverted)
  }
  return done.document
}

const UNTOLD: ConversionTelling = { raiseNotice: () => undefined, insertValues: () => undefined }

// Why: whether the landing converted inside the accepted range, and the rows it dropped (RS-50) or the rules that keep it closed.
export interface ConvertedWithinRange {
  readonly document: Document
  readonly droppedNames: readonly (string | null)[]
  readonly refusals: readonly { readonly rule: string; readonly at: string }[] | null
}

// Spec: IMPS-764, IMPS-2110, FR-341, S-119
// Why: a merge or an overlay converts to a second time zone, so a value may leave the accepted range only there; its task
// drops under RS-50 before anything is counted, and any other column out of range keeps the file closed.
/** @purity non-pure */
export function convertedWithinRange(
  hands: Pick<DocumentFileFlowHands, 'settingsLimitsOf'>,
  telling: ConversionTelling,
  incoming: Document,
  landing: Parameters<typeof convertedAsLanding>[2] & { readonly byteLength: number },
): ConvertedWithinRange {
  const probe = convertedAsLanding(UNTOLD, incoming, landing)
  const checked = validateImportedDocument({ document: probe, byteLength: landing.byteLength, emptyRowTaskUids: [] })
  const seeds = checked.ok ? new Set<number>() : taskUidsWithAnUnusableDate(checked.refusals, listsOf(probe.scheduleData).tasks)
  const kept = withTaskSubtreesDropped(hands, incoming, seeds)
  const document = convertedAsLanding(telling, kept.document, landing)
  const after = validateImportedDocument({ document, byteLength: landing.byteLength, emptyRowTaskUids: [] })
  return { document, droppedNames: kept.droppedNames, refusals: after.ok ? null : after.refusals }
}

export type ReportedLines = Omit<Extract<SessionEvent, { readonly type: 'documentOpenLanded' }>, 'type' | 'openedFileName' | 'openChoice'>

// Spec: T-290, IMPS-1133
// Why: the generated event carries a reason and a count; RS-112, RS-113 and RS-115 add the values their words take.
export type ReportedCount = ReportedLines['reportedCounts'][number] & { readonly insertedValues?: InsertedValues }

export interface ReadingTally {
  readonly hands: DocumentFileFlowHands
  readonly counted: () => readonly ReportedCount[]
  readonly insertValues: (reason: NoticeReason, values: InsertedValues) => void
}

// Spec: IMPS-1133
// Why: held until the reading lands, and dropped with the tally when it does not (nothing was taken in).
/** @purity non-pure */
export function readingTallyOf(outer: DocumentFileFlowHands): ReadingTally {
  const counts = new Map<string, number>()
  const inserted = new Map<string, InsertedValues>()
  /** @purity non-pure */
  const raiseNotice = (reason: NoticeReason, affectedCount: number | null): void => {
    if (NOTICE_DISPLAY_OF_REASON[reason] !== 'report') return outer.raiseNotice(reason, affectedCount)
    const row = NOTICE_WORDS_ROW_OF_REASON[reason]
    counts.set(row, (counts.get(row) ?? 0) + (affectedCount ?? 1))
  }
  /** @purity non-pure */
  const insertValues = (reason: NoticeReason, values: InsertedValues): void => void inserted.set(NOTICE_WORDS_ROW_OF_REASON[reason], values)
  /** @purity semi-pure-mutable */
  const counted = (): readonly ReportedCount[] => [...counts].map(/** @purity pure */ ([reason, count]) => {
    const values = inserted.get(reason)
    return values === undefined ? { reason, count } : { reason, count, insertedValues: values }
  })
  return { hands: { ...outer, raiseNotice }, counted, insertValues }
}

const OVERLAY_NOT_DRAWN_REASON: Extract<NoticeReason, 'RS-16'> = 'RS-16'

const MERGE_OVERWROTE_REASON: Extract<NoticeReason, 'RS-71'> = 'RS-71'

const MERGE_KEPT_REASON: Extract<NoticeReason, 'RS-72'> = 'RS-72'

const PROFILE_KEPT_REASON: Extract<NoticeReason, 'RS-115'> = 'RS-115'

// Spec: MG-14, RS-71, RS-72, OP-15, RS-16, IMPS-1457, MG-4, RS-115, T-290
// Why: a zero count tells nothing (MG-14); an overlay or a replacement is no merge. RS-115 carries its PF rows as items.
/** @purity non-pure */
export function tellImportReport({ hands, insertValues }: Pick<ReadingTally, 'hands' | 'insertValues'>, report: ImportReport): void {
  const notDrawn = report.baselineTaskUidsNotDrawn.length
  if (report.choice === 'baseline' && notDrawn > 0) hands.raiseNotice(OVERLAY_NOT_DRAWN_REASON, notDrawn)
  if (report.choice !== 'merge') return
  const overwritten = report.overwrittenTaskUids.length
  if (overwritten > 0) hands.raiseNotice(MERGE_OVERWROTE_REASON, overwritten)
  const kept = report.taskUidsOnlyInCurrent.length
  if (kept > 0) hands.raiseNotice(MERGE_KEPT_REASON, kept)
  if (report.keptProfileRows.length === 0) return
  insertValues(PROFILE_KEPT_REASON, { items: report.keptProfileRows.join(',') })
  hands.raiseNotice(PROFILE_KEPT_REASON, report.keptProfileRows.length)
}
