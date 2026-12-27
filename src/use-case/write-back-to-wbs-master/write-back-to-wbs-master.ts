// File: WriteBackToWbsMaster: tells whether a document that use case UC-023 writes back holds work values (EX-3).
// @unit      UF-310  (docs/spec/05-07-design.md, table T-075)
// @component WriteBackToWbsMaster, layer UseCase (table T-062)
// @purity    pure
// @publishes table T-064 row PI-65

import type { Document } from '../../entity/document-model/document/document'

const WORK_COLUMN = 'Work'

// Spec: CP-65, UC-023, EX-3
/** @purity pure */
export function holdsWorkValues(document: Document): boolean {
  return (document.scheduleData.tasks ?? []).some((task) => task.grs.passthrough?.[WORK_COLUMN] !== undefined)
}
