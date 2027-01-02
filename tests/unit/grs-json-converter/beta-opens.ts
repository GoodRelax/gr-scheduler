// File: beta-opens: opens a converted GRS JSON 2.0.0 document the way the beta GRS opens a file, and lists every refusal.

import { documentFromJson, jsonFromDocument } from '../../../src/adapter/document-codec/json-codec'
import type { Document } from '../../../src/entity/document-model/document/document'
import startupTemplateManifest from '../../../src/framework/single-html-shell/startup-template-manifest.json'
import {
  hasNoWorkingWeekday,
  validateImportedDocument,
} from '../../../src/use-case/validate-imported-document/validate-imported-document'
import { relocateSettingsInSemver2 } from '../../../tools/grs-json-converter/relocate-settings-in-2.mjs'

// Why: document-file-flow.ts reads the version from this manifest; importing it would pull in the whole shell.
const GREATEST_KNOWN_SCHEMA_VERSION: string = startupTemplateManifest.grsJsonVersion

// Why: DFC-4029; the schema cannot say T-220, so the open steps of document-file-flow.ts run here ([] = opens).
export function betaOpenRefusals(beta: unknown): string[] {
  const text = JSON.stringify(beta)
  const read = documentFromJson(text, GREATEST_KNOWN_SCHEMA_VERSION)
  if (!read.ok) {
    const faults = read.faults.map((fault) => `schema ${JSON.stringify(fault)}`)
    return faults.length > 0 ? faults : [`refused: ${read.reason}`]
  }
  const verdict = validateImportedDocument({ document: read.document, byteLength: new TextEncoder().encode(text).length, emptyRowTaskUids: [], fileFormat: 'grsJson' })
  const refusals = verdict.ok ? [] : verdict.refusals.map((one) => `${one.rule} ${one.at}: ${one.what}`)
  if (hasNoWorkingWeekday(read.document)) refusals.push('IV-17: the calendar has no working weekday')
  if (read.formatVersion !== 'known') refusals.push(`the format version reads as ${read.formatVersion}, not known`)
  return refusals
}

// Spec: JCR-54
// Why: step JCS-4 always follows step JCS-3, so a test of JCS-3 opens its result in the places JCS-4 writes.
export function afterJcs4<Converted>(jcs3Result: Converted): Converted {
  const relocated = relocateSettingsInSemver2(jcs3Result)
  if (!relocated.ok) throw new Error(`JCS-4 refuses: ${relocated.message}`)
  return relocated.doc as Converted
}

// Why: GRS holds other columns than the file, so a document GRS holds is opened again as the file GRS writes from it.
export function reopenRefusals(held: Document): string[] {
  return betaOpenRefusals(JSON.parse(jsonFromDocument(held)))
}
