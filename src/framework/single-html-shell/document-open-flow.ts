// SingleHtmlShell -- internal unit of the component.
//
// @unit      UF-277   (docs/spec/05-07-design.md, table T-075)
// @component SingleHtmlShell, layer Framework (table T-062)
// @purity    non-pure

import {
  validateImportedDocument,
  type ImportCandidate,
  type ImportVerdict,
} from '../../use-case/validate-imported-document/validate-imported-document'
import { offsetDateRefusalOf, type OffsetDateRefusal } from './document-intake'

type OffsetDateValueTold = OffsetDateRefusal['told']

// Spec: IMPS-2110, RS-112, RS-113
// Why: a raised notice carries a reason and a count only, so the place and the value stand here for the words to read.
/** @purity non-pure */
export function offsetDateValueHoldOf() {
  let told: OffsetDateValueTold | null = null
  return {
    /** @purity semi-pure-mutable */
    readOffsetDateValue: (): OffsetDateValueTold | null => told,
    /** @purity non-pure */
    noteOffsetDateValue: (value: OffsetDateValueTold): void => void (told = value),
  }
}

// Spec: IMPS-2110, RS-112, RS-113
// Why: the first date with an offset or fractional seconds refuses the whole file ahead of the other checks and drops no task.
/** @purity non-pure */
export function verdictNotingOffsetDate(
  flow: { readonly noteOffsetDateValue: (value: OffsetDateValueTold) => void },
  isMspdi: boolean,
  candidate: ImportCandidate,
): ImportVerdict {
  const refusal = offsetDateRefusalOf(candidate.document, isMspdi)
  if (refusal === null) return validateImportedDocument(candidate)
  flow.noteOffsetDateValue(refusal.told)
  return { ok: false, refusals: [{ rule: refusal.reason, at: refusal.told.place.at, what: refusal.told.value, notice: 'NT-1' }] }
}
