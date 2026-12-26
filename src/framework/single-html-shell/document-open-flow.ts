// SingleHtmlShell -- internal unit of the component.
//
// @unit      UF-277   (docs/spec/05-07-design.md, table T-075)
// @component SingleHtmlShell, layer Framework (table T-062)
// @purity    non-pure

import type { Document } from '../../entity/document-model/document/document'
import type { OffsetDateValueTold } from '../../adapter/screen-renderer/screen-renderer'
import type { NoticeReason } from '../../use-case/advance-screen-session/advance-screen-session'
import { withOffsetDatesConverted } from './document-intake'
import type { DocumentFileFlowHands } from './document-file-flow'

const OFFSET_DATES_CONVERTED_REASON: Extract<NoticeReason, 'RS-112'> = 'RS-112'

interface OffsetDateNoting {
  readonly noteOffsetDateValue: (value: Partial<OffsetDateValueTold>) => void
}

const NOTHING_TOLD: OffsetDateValueTold = { place: null, value: null, converted: null, zone: '', fromZone: null }

// Spec: IMPS-2110, MG-15, RS-112, RS-113
// Why: a raised notice carries a reason and a count only, so the first converted value and the zones stand here for the words.
/** @purity non-pure */
export function offsetDateValueHoldOf() {
  let told: OffsetDateValueTold | null = null
  return {
    /** @purity semi-pure-mutable */
    readOffsetDateValue: (): OffsetDateValueTold | null => told,
    /** @purity non-pure */
    noteOffsetDateValue: (value: Partial<OffsetDateValueTold>): void => void (told = { ...(told ?? NOTHING_TOLD), ...value }),
  }
}

// Spec: IMPS-764, IMPS-2110, RS-112
/** @purity non-pure */
export function offsetDatesConvertedNoting(
  hands: Pick<DocumentFileFlowHands, 'raiseNotice'>,
  flow: OffsetDateNoting,
  incoming: Document,
): Document {
  const converted = withOffsetDatesConverted(incoming)
  if (converted.told === null) return incoming
  flow.noteOffsetDateValue(converted.told)
  hands.raiseNotice(OFFSET_DATES_CONVERTED_REASON, converted.count)
  return converted.document
}
