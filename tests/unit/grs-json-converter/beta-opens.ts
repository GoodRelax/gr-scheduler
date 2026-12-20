// File: beta-opens: opens a converted document the way the beta GRS opens a file, and lists every refusal.

import { documentFromJson } from '../../../src/adapter/document-codec/json-codec'
import startupTemplateManifest from '../../../src/framework/single-html-shell/startup-template-manifest.json'
import {
  hasNoWorkingWeekday,
  validateImportedDocument,
} from '../../../src/use-case/validate-imported-document/validate-imported-document'

// Why: document-file-flow.ts reads the version from this manifest; importing it would pull in the whole shell.
const GREATEST_KNOWN_SCHEMA_VERSION: string = startupTemplateManifest.grsJsonVersion

// Why: CR-905 1.3; until wave 2 the converter writes pre-release root keys, which the running GRS refuses.
// generate_startup_template.py re-roots the same way; wave 2 removes this step.
const PRE_RELEASE_ROOT_KEY = 'schemaVersionUtc'
const PRE_RELEASE_DROPPED_KEY = 'buildVersionUtc'
const PRE_RELEASE_BETA_FORM = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/

function withRunningRootVersion(beta: unknown): unknown {
  if (beta === null || typeof beta !== 'object' || Array.isArray(beta)) return beta
  const root = beta as Record<string, unknown>
  const preRelease = root[PRE_RELEASE_ROOT_KEY]
  if (typeof preRelease !== 'string' || !PRE_RELEASE_BETA_FORM.test(preRelease)) return beta
  return Object.fromEntries(
    Object.entries(root)
      .filter(([key]) => key !== PRE_RELEASE_DROPPED_KEY)
      .map(([key, value]) => (key === PRE_RELEASE_ROOT_KEY ? ['grsJsonVersion', GREATEST_KNOWN_SCHEMA_VERSION] : [key, value])),
  )
}

// Why: DFC-4029; the schema cannot say T-220, so the open steps of document-file-flow.ts run here ([] = opens).
export function betaOpenRefusals(beta: unknown): string[] {
  const text = JSON.stringify(withRunningRootVersion(beta))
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
