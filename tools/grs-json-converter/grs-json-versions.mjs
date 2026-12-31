// @ts-check
// The known GRS JSON versions and the conversion steps between them, shared by the converter
// page (docs/grs-json-converter/index.html) and the batch command (grs-json-convert.mjs).
// Spec: tools/grs-json-converter/spec/grs-json-converter-spec-ja.md (JCR-1, JCR-4, JCR-6 to JCR-10, JCR-28).
//
// Pure: no DOM, no I/O, no clock. The table of versions (table 1 of the spec) is not held here:
// build_converter_page.py writes it to grs-json-versions.json, the page carries a copy of that
// file, and the command reads it. Every function takes it as its first argument.
// build_converter_page.py inlines this module into the page: keep it plain, with no import
// other than the step modules next to it.

import { convertAlphaToBeta } from './alpha-to-beta.mjs'
import { convertEarlyBetaToSemver } from './early-beta-to-semver.mjs'
import { convertSemver1ToSemver2 } from './semver-1-to-2.mjs'

/**
 * @typedef {{ id: string, name: string, label: { en: string, ja: string }, key: string, value: string,
 *   textColumns?: { place: string, maxLength: number, isUrl: boolean }[] }} Version
 *   textColumns: the newest version only, the text columns it bounds (JCR-35)
 * @typedef {{ versions: Version[] }} VersionTable
 * @typedef {{ ok: true, doc: unknown, notes: string[] }} StepDone
 * @typedef {{ ok: false, message: string, fault?: { jsonPointer: string, message: string } }} StepRefused
 *   fault: where the refused value stands in the file and what is wrong, told without a value of the file.
 * @typedef {{ kind: 'version', index: number, value: string } | { kind: 'unknown', key: string, value: string } | { kind: 'notGrs' }} Detected
 *   value of a version: the document's own value of the recognizing key. It differs from the table value only
 *   for a newer minor or patch of the same major (JCR-28), which the page shows (JCW-18) and the command reports (JCR-30).
 */

/**
 * Table 2 of the spec: one step for each pair of neighbouring versions, oldest first.
 * To add a version, add a row to table 1 and one step here (JCR-5).
 * @type {readonly { id: string, from: string, to: string, convert: (doc: unknown, target: Version, source: Version) => StepDone | StepRefused }[]}
 */
export const CONVERSION_STEPS = [
  {
    id: 'JCS-1',
    from: 'alpha',
    to: 'beta',
    convert: (doc, target) => {
      const result = convertAlphaToBeta(doc, target.value)
      return result.ok ? { ok: true, doc: result.beta, notes: result.notes } : { ok: false, message: result.message, fault: result.fault }
    },
  },
  {
    id: 'JCS-2',
    from: 'beta',
    to: '1.0.0',
    convert: (doc, target, source) => convertEarlyBetaToSemver(doc, source.value, target.value),
  },
  {
    id: 'JCS-3',
    from: '1.0.0',
    to: '2.0.0',
    convert: (doc, target) => convertSemver1ToSemver2(doc, target.value, target.textColumns ?? []),
  },
]

/** The reason given when a step stops on an exception instead of refusing (table 4, below JCW-39). */
export const UNEXPECTED_VALUE_PREFIX = 'The converter stopped on an unexpected value: '

/** The recognizing key of the semver versions. */
export const SEMVER_KEY = 'grsJsonVersion'

/** The keys that may name the version of a GRS JSON document, the newer one first (JCR-4 step 4). */
const VERSION_KEYS = [SEMVER_KEY, 'schemaVersionUtc', 'schemaVersion']

/** MAJOR.MINOR.PATCH: three decimal integers without a leading zero, no pre-release or build mark (IMPS-1012). */
const SEMVER = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/

/**
 * The three numbers of a semver value, or undefined when the value is not in the IMPS-1012 form.
 * @param {unknown} value
 * @returns {number[] | undefined}
 */
function semverParts(value) {
  const match = typeof value === 'string' ? SEMVER.exec(value) : null
  return match === null ? undefined : [Number(match[1]), Number(match[2]), Number(match[3])]
}

/**
 * Compares two semver values number by number, never as strings (JCR-28): below 0, 0 or above 0.
 * @param {number[]} a
 * @param {number[]} b
 */
function compareSemver(a, b) {
  for (let index = 0; index < 3; index += 1) {
    const diff = (a[index] ?? 0) - (b[index] ?? 0)
    if (diff !== 0) return diff
  }
  return 0
}

/**
 * Whether a version is recognized by grsJsonVersion, so a file of the version is named by its own value (JCW-18).
 * @param {Version} version
 */
export function isSemverVersion(version) {
  return version.key === SEMVER_KEY
}

/**
 * Whether a version may be chosen as a target: the newest version alone, since GRS opens no older one (JCR-7).
 * @param {VersionTable} table
 * @param {Version} version
 */
export function isTargetVersion(table, version) {
  return version === table.versions[table.versions.length - 1]
}

/**
 * Checks the shape of grs-json-versions.json and that a step joins every pair of neighbours.
 * @param {unknown} table
 * @returns {VersionTable}
 */
export function checkVersionTable(table) {
  const versions = /** @type {any} */ (table)?.versions
  if (!Array.isArray(versions) || versions.length === 0) throw new TypeError('grs-json-versions.json holds no versions')
  for (const version of versions) {
    const fields = [version?.id, version?.name, version?.label?.en, version?.label?.ja, version?.key, version?.value]
    if (!fields.every((field) => typeof field === 'string' && field !== '')) {
      throw new TypeError(`grs-json-versions.json has a version without id, name, label, key or value: ${JSON.stringify(version)}`)
    }
  }
  for (let index = 0; index + 1 < versions.length; index += 1) stepBetween(versions[index], versions[index + 1])
  return /** @type {VersionTable} */ (table)
}

/**
 * @param {Version} from
 * @param {Version} to
 */
function stepBetween(from, to) {
  const step = CONVERSION_STEPS.find((one) => one.from === from.name && one.to === to.name)
  if (step === undefined) throw new TypeError(`no conversion step from ${from.name} to ${to.name}`)
  return step
}

/** @param {VersionTable} table */
export function newestIndex(table) {
  return table.versions.length - 1
}

/**
 * The version of a parsed document (JCR-4).
 * @param {VersionTable} table
 * @param {unknown} doc
 * @returns {Detected}
 */
export function detectVersion(table, doc) {
  if (doc === null || typeof doc !== 'object' || Array.isArray(doc)) return { kind: 'notGrs' }
  const fields = /** @type {Record<string, unknown>} */ (doc)
  for (let index = table.versions.length - 1; index >= 0; index -= 1) {
    const version = table.versions[index]
    if (Object.hasOwn(fields, version.key) && fields[version.key] === version.value) return { kind: 'version', index, value: version.value }
  }
  const newer = newerOfSameMajor(table, fields)
  if (newer !== undefined) return newer
  const key = VERSION_KEYS.find((one) => Object.hasOwn(fields, one))
  if (key === undefined) return { kind: 'notGrs' }
  const value = fields[key]
  return { kind: 'unknown', key, value: typeof value === 'string' ? value : JSON.stringify(value) }
}

/**
 * A grsJsonVersion newer than a semver row of table 1 and of the same major is that row's version (JCR-28).
 * @param {VersionTable} table
 * @param {Record<string, unknown>} fields
 * @returns {Detected | undefined}
 */
function newerOfSameMajor(table, fields) {
  if (!Object.hasOwn(fields, SEMVER_KEY)) return undefined
  const found = semverParts(fields[SEMVER_KEY])
  if (found === undefined) return undefined
  for (let index = table.versions.length - 1; index >= 0; index -= 1) {
    const version = table.versions[index]
    if (version === undefined || version.key !== SEMVER_KEY) continue
    const row = semverParts(version.value)
    if (row !== undefined && row[0] === found[0] && compareSemver(found, row) > 0) {
      return { kind: 'version', index, value: /** @type {string} */ (fields[SEMVER_KEY]) }
    }
  }
  return undefined
}

/**
 * The versions a document of the version at fromIndex may be converted to: the newest
 * version, unless the document is of that version already (JCR-7).
 * @param {VersionTable} table
 * @param {number} fromIndex
 * @returns {number[]}
 */
export function targetIndexes(table, fromIndex) {
  const out = []
  for (let index = fromIndex + 1; index < table.versions.length; index += 1) {
    const version = table.versions[index]
    if (version !== undefined && isTargetVersion(table, version)) out.push(index)
  }
  return out
}

/**
 * Runs the steps from one version to a newer one, oldest first (JCR-6). The first refusal stops
 * the whole conversion; the notes of the steps are joined in step order.
 * @param {VersionTable} table
 * @param {unknown} doc
 * @param {number} fromIndex
 * @param {number} toIndex
 * @returns {StepDone | StepRefused}
 */
export function convertBetween(table, doc, fromIndex, toIndex) {
  if (!(fromIndex >= 0 && fromIndex < toIndex && toIndex < table.versions.length)) {
    throw new RangeError(`convertBetween converts only to a newer version (from ${fromIndex} to ${toIndex})`)
  }
  let current = doc
  /** @type {string[]} */
  let notes = []
  for (let index = fromIndex; index < toIndex; index += 1) {
    const source = table.versions[index]
    const target = table.versions[index + 1]
    let result
    try {
      result = stepBetween(source, target).convert(current, target, source)
    } catch (error) {
      return { ok: false, message: UNEXPECTED_VALUE_PREFIX + (error instanceof Error ? error.message : String(error)) }
    }
    if (!result.ok) return result
    current = result.doc
    notes = notes.concat(result.notes)
  }
  return { ok: true, doc: current, notes }
}

/**
 * The name of the converted file (JCR-8): the name without a final .json (any case), then
 * '.', the version name and '.json'. A version name of the table that already ends the name is replaced.
 * @param {string} name
 * @param {string} versionName
 * @param {{ readonly versions: readonly { readonly name: string }[] }} table
 */
export function outputNameOf(name, versionName, table) {
  const stem = name.replace(/\.json$/i, '')
  const old = table.versions.map((one) => `.${one.name}`).find((ending) => stem.length > ending.length && stem.endsWith(ending))
  return `${old === undefined ? stem : stem.slice(0, -old.length)}.${versionName}.json`
}

/**
 * The text of the converted file (JCR-9): two-space JSON and one final newline.
 * @param {unknown} doc
 */
export function convertedText(doc) {
  return `${JSON.stringify(doc, null, 2)}\n`
}

/**
 * The text to parse: a leading BOM taken off (JCR-10).
 * @param {string} text
 */
export function withoutBom(text) {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text
}
