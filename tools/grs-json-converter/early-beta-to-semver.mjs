// @ts-check
// Converts an early beta GRS JSON document (root key schemaVersionUtc, the one x-grsChanges row in the
// UTC instant form) into GRS JSON 1.0.0 (root key grsJsonVersion). It is step JCS-2 of the GRS JSON
// Version Converter (spec/grs-json-converter-spec-ja.md, JCR-29; CR-906).
//
// Only the two root keys change, because CR-905 opened the frozen beta shape for those two keys alone:
// schemaVersionUtc becomes grsJsonVersion in the same place, and buildVersionUtc is dropped without a
// writerBuiltAt (the converter is not a GRS build). Every other key keeps its name, value and place.
// The step gives no note.
//
// Pure: no DOM, no I/O, no clock. grs-json-versions.mjs calls it, generate_startup_template.py runs it,
// and build_converter_page.py inlines it into docs/grs-json-converter/index.html, so it must stay one
// plain module with no imports.

/** The root key of the early beta version (JCV-2). */
const EARLY_BETA_KEY = 'schemaVersionUtc'
/** The root key of the semver versions (JCV-3). */
const SEMVER_KEY = 'grsJsonVersion'
/** The early beta root key that GRS JSON 1.0.0 drops (JCR-29). */
const DROPPED_KEY = 'buildVersionUtc'

/**
 * @typedef {{ ok: true, doc: Record<string, unknown>, notes: string[] }} EarlyBetaConverted
 * @typedef {{ ok: false, message: string }} EarlyBetaRefused
 */

/**
 * Converts one early beta document (JCR-29).
 * @param {unknown} earlyBeta the parsed JSON of the early beta file
 * @param {string} earlyBetaSchemaVersionUtc the value that recognizes an early beta file (the JCV-2 value)
 * @param {string} grsJsonVersion the grsJsonVersion to write (the JCV-3 value)
 * @returns {EarlyBetaConverted | EarlyBetaRefused}
 */
export function convertEarlyBetaToSemver(earlyBeta, earlyBetaSchemaVersionUtc, grsJsonVersion) {
  if (typeof earlyBetaSchemaVersionUtc !== 'string' || earlyBetaSchemaVersionUtc === '') {
    throw new TypeError('convertEarlyBetaToSemver needs the early beta schemaVersionUtc as its second argument')
  }
  if (typeof grsJsonVersion !== 'string' || grsJsonVersion === '') {
    throw new TypeError('convertEarlyBetaToSemver needs the grsJsonVersion to write as its third argument')
  }
  const root = earlyBeta !== null && typeof earlyBeta === 'object' && !Array.isArray(earlyBeta)
    ? /** @type {Record<string, unknown>} */ (earlyBeta)
    : undefined
  if (root === undefined || !Object.hasOwn(root, EARLY_BETA_KEY) || root[EARLY_BETA_KEY] !== earlyBetaSchemaVersionUtc) {
    return { ok: false, message: `The file is not an early beta GRS JSON file: schemaVersionUtc is not ${earlyBetaSchemaVersionUtc}.` }
  }
  /** @type {Record<string, unknown>} */
  const doc = {}
  for (const [key, value] of Object.entries(root)) {
    if (key === DROPPED_KEY) continue
    if (key === EARLY_BETA_KEY) doc[SEMVER_KEY] = grsJsonVersion
    else doc[key] = value
  }
  return { ok: true, doc, notes: [] }
}
