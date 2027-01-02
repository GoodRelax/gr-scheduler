// File: DiagnoseDelay: computes the delay diagnosis of use case UC-015 on a document by its own calendar.
// @unit      UF-221  (docs/spec/05-07-design.md, table T-075)
// @component DiagnoseDelay, layer UseCase (table T-062)
// @purity    pure
// @publishes table T-064 row PI-55

import type { Document } from '../../entity/document-model/document/document'
import {
  diagnoseDelay,
  workingCalendarOf,
  type DelayDiagnosisReport,
} from '../../entity/document-model/schedule/schedule'

// Spec: UC-015, FR-130
/** @purity pure */
export function delayDiagnosisOf(document: Document): DelayDiagnosisReport {
  return diagnoseDelay(document, workingCalendarOf(document.scheduleData))
}

export { lastDiagnosisOf } from './held-delay-diagnosis'
