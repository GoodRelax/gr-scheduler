// File: SingleHtmlShell: what an opening keeps and tells beside the document itself: the MSPDI value it refused, and the notices of a landed reading.
// @unit      UF-277   (docs/spec/05-07-design.md, table T-075)
// @component SingleHtmlShell, layer Framework (table T-062)
// @purity    non-pure

import type { UnusableMspdiValue } from './document-intake'
import type { OpenChoice } from '../../use-case/import-document/import-document'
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
