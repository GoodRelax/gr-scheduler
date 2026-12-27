// File: FoldTaskGroups: names the table T-328 judgment of EditDocument as the entry of use case UC-024 that opens and closes the task group tree.
// @unit      UF-311  (docs/spec/05-07-design.md, table T-075)
// @component FoldTaskGroups, layer UseCase (table T-062)
// @purity    pure
// @publishes table T-064 row PI-66

import type { Document } from '../../entity/document-model/document/document'
import { showModeWritesFor, type DocumentCommand, type ShowModeEvent } from '../edit-document/edit-document'

// Spec: CP-66, UC-024, T-328
/** @purity pure */
export function taskGroupTreeWrites(document: Document, event: ShowModeEvent): readonly DocumentCommand[] {
  return showModeWritesFor(document.scheduleData, event)
}
