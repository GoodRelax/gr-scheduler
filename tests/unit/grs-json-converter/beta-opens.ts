// File: beta-opens: opens a converted GRS JSON 1.0.0 document the way the beta GRS opens a file, and lists every refusal.

import { documentFromJson } from '../../../src/adapter/document-codec/json-codec'
import startupTemplateManifest from '../../../src/framework/single-html-shell/startup-template-manifest.json'
import {
  hasNoWorkingWeekday,
  validateImportedDocument,
} from '../../../src/use-case/validate-imported-document/validate-imported-document'

// Why: document-file-flow.ts reads the version from this manifest; importing it would pull in the whole shell.
const GREATEST_KNOWN_SCHEMA_VERSION: string = startupTemplateManifest.grsJsonVersion

// Why: DFC-4029; the schema cannot say T-220, so the open steps of document-file-flow.ts run here ([] = opens).
// The document is the converter's GRS JSON 1.0.0 output (JCS-1 and then JCS-2, CR-906), opened as it stands.
export function betaOpenRefusals(beta: unknown): string[] {
  const text = JSON.stringify(beta)
  const read = documentFromJson(text, GREATEST_KNOWN_SCHEMA_VERSION)
  if (!read.ok) {
    const faults = read.faults.map((fault) => `schema ${JSON.stringify(fault)}`)
    return faults.length > 0 ? faults : [`refused: ${read.reason}`]
  }
  const verdict = validateImportedDocument({ document: read.document, byteLength: new TextEncoder().encode(text).length, emptyRowTaskUids: [] })
  const refusals = verdict.ok ? [] : verdict.refusals.map((one) => `${one.rule} ${one.at}: ${one.what}`)
  if (hasNoWorkingWeekday(read.document)) refusals.push('IV-17: the calendar has no working weekday')
  if (read.formatVersion !== 'known') refusals.push(`the format version reads as ${read.formatVersion}, not known`)
  return refusals
}
