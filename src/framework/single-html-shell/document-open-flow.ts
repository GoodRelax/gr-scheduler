// SingleHtmlShell -- internal unit of the component.
//
// @unit      UF-277   (docs/spec/05-07-design.md, table T-075)
// @component SingleHtmlShell, layer Framework (table T-062)
// @purity    non-pure

import type { Document } from '../../entity/document-model/document/document'
import { scheduleDataZoneKeyOf, zoneClockOf } from '../../entity/document-model/schedule/schedule'
import type { OffsetDateValueTold } from '../../adapter/screen-renderer/screen-renderer'
import type { NoticeReason } from '../../use-case/advance-screen-session/advance-screen-session'
import type { ImportRequest, OpenChoice } from '../../use-case/import-document/import-document'
import {
  NOTICE_DISPLAY_OF_REASON,
  NOTICE_WORDS_ROW_OF_REASON,
  type SessionEvent,
} from '../../use-case/advance-screen-session/advance-screen-session'
import { withDateTimesConverted } from './document-intake'
import type { DocumentFileFlowHands } from './document-file-flow'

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
  const done = withDateTimesConverted(incoming, zone, zoneClockOf(fromZone).offsetMinutes)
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

export type ReportedLines = Omit<Extract<SessionEvent, { readonly type: 'documentOpenLanded' }>, 'type' | 'openedFileName' | 'openChoice'>

// Spec: T-290, IMPS-1133
// Why: the generated event carries a reason and a count; RS-112 and RS-113 add the values their words take.
export type ReportedCount = ReportedLines['reportedCounts'][number] & { readonly insertedValues?: OffsetDateValueTold }

export interface ReadingTally {
  readonly hands: DocumentFileFlowHands
  readonly counted: () => readonly ReportedCount[]
  readonly insertValues: (reason: NoticeReason, values: OffsetDateValueTold) => void
}

// Spec: IMPS-1133
// Why: held until the reading lands, and dropped with the tally when it does not (nothing was taken in).
/** @purity non-pure */
export function readingTallyOf(outer: DocumentFileFlowHands): ReadingTally {
  const counts = new Map<string, number>()
  const inserted = new Map<string, OffsetDateValueTold>()
  /** @purity non-pure */
  const raiseNotice = (reason: NoticeReason, affectedCount: number | null): void => {
    if (NOTICE_DISPLAY_OF_REASON[reason] !== 'report') return outer.raiseNotice(reason, affectedCount)
    const row = NOTICE_WORDS_ROW_OF_REASON[reason]
    counts.set(row, (counts.get(row) ?? 0) + (affectedCount ?? 1))
  }
  /** @purity non-pure */
  const insertValues = (reason: NoticeReason, values: OffsetDateValueTold): void => void inserted.set(NOTICE_WORDS_ROW_OF_REASON[reason], values)
  /** @purity semi-pure-mutable */
  const counted = (): readonly ReportedCount[] => [...counts].map(/** @purity pure */ ([reason, count]) => {
    const values = inserted.get(reason)
    return values === undefined ? { reason, count } : { reason, count, insertedValues: values }
  })
  return { hands: { ...outer, raiseNotice }, counted, insertValues }
}
