// File: beta-opens: opens a converted document the way the beta GRS opens a file, and lists every refusal.

import { documentFromJson } from '../../../src/adapter/document-codec/json-codec'
import startupTemplateManifest from '../../../src/framework/single-html-shell/startup-template-manifest.json'
import {
  hasNoWorkingWeekday,
  validateImportedDocument,
} from '../../../src/use-case/validate-imported-document/validate-imported-document'

// Why: document-file-flow.ts takes GREATEST_KNOWN_SCHEMA_VERSION from this same manifest; importing that module
// would pull the whole shell into a unit test.
const GREATEST_KNOWN_SCHEMA_VERSION: string = startupTemplateManifest.schemaVersion

// Why: DFC-4029; a JSON Schema cannot say the table T-220 rows, so the steps of document-file-flow.ts run here:
// documentFromJson, validateImportedDocument, then the IV-17 check. [] when the beta GRS opens the document.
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
