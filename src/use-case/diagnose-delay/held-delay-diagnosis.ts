// DiagnoseDelay -- internal unit of the component.
//
// @unit      UF-287   (docs/spec/05-07-design.md, table T-075)
// @component DiagnoseDelay, layer UseCase (table T-062)
// @purity    pure

import type { Document } from '../../entity/document-model/document/document'
import type { LastDiagnosis } from '../../entity/document-model/schedule/schedule'

// Spec: IMPS-2401, IMPS-2402
/** @purity pure */
export function lastDiagnosisOf(
  document: Document,
  held: { readonly of: Document; readonly diagnosisStatuses: LastDiagnosis['diagnosisStatuses'] } | null,
  isSameValue: (left: unknown, right: unknown) => boolean,
): LastDiagnosis | null {
  if (held === null) return null
  const isCurrent = isSameValue(held.of.scheduleData, document.scheduleData)
    && isSameValue(held.of.documentSettings?.delayDiagnosisSettings, document.documentSettings?.delayDiagnosisSettings)
  return { lastDiagnosisState: isCurrent ? 'current' : 'outdated', diagnosisStatuses: held.diagnosisStatuses }
}
