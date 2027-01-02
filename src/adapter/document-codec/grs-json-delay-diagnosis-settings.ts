// File: DocumentCodec: moves the Delay Diagnosis settings between scheduleData of a GRS JSON file and the document settings GRS holds (IMPS-2439).
// @unit      UF-329  (docs/spec/05-07-design.md, table T-075)
// @component DocumentCodec, layer Adapter (table T-062)
// @purity    pure

import type { DocumentSettings } from '../../entity/document-model/document-settings/document-settings'
import type { FileScheduleData } from './grs-json-file-shape'

// Spec: IMPS-2439, AT-246, S-633, S-487
// Why: a file without the settings adds no key, so each reader takes the default of S-487.
/** @purity pure */
export function settingsWithDelayDiagnosis(
  settings: DocumentSettings | undefined,
  delayDiagnosisSettings: FileScheduleData['delayDiagnosisSettings'],
): DocumentSettings | undefined {
  return delayDiagnosisSettings === undefined ? settings : { ...settings, delayDiagnosisSettings }
}

// Spec: IMPS-2439, AT-246
/** @purity pure */
export function delayDiagnosisOfSettings(settings: DocumentSettings | undefined): Pick<FileScheduleData, 'delayDiagnosisSettings'> {
  const delayDiagnosisSettings = settings?.delayDiagnosisSettings
  return delayDiagnosisSettings === undefined ? {} : { delayDiagnosisSettings }
}
