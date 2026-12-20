// McpRelayServer -- decides which page the relay takes (origin, key, Agent API version) and which GRS JSON version readSchema answers.
//
// @unit      UF-245   (docs/spec/05-07-design.md, table T-075)
// @component McpRelayServer, layer Framework (table T-062)
// @purity    pure

import { timingSafeEqual } from 'node:crypto'

import { relayRefusalResult } from '../../adapter/mcp-tool-translator/mcp-tool-translator'

const KEY_PRESENTED = 'relayKeyPresented'
// Why: the public GRS and a page opened from a file, beside the relay's own origin (AG-12 (7), BGQA43 question 4);
// a null origin is guarded by the key alone.
const PUBLIC_PAGE_ORIGIN = 'https://goodrelax.github.io'
const FILE_PAGE_ORIGIN = 'null'

export interface PresentedKey {
  readonly key: string
  readonly pageAgentApiVersion: unknown
}

// Why: the GRS JSON version is not compared on its own; a change of the GRS JSON shape raises the Agent API
// version in the same part (10-versions.md section 2, CR-905).
export interface RelayVersions {
  readonly pageAgentApiVersion: string
}

export type PageAdmission = 'taken' | 'wrongKey' | 'otherVersion'

// Why: every value tested here came from JSON.parse, where an object is always an Object instance.
/** @purity pure */
export function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return value instanceof Object && !Array.isArray(value)
}

/** @purity pure */
export function parsedJsonOf(text: string): unknown {
  try {
    return JSON.parse(text) as unknown
  } catch {
    return undefined
  }
}

// Spec: AG-12
/** @purity pure */
export function isTakenOrigin(relayOrigin: string, origin: string | undefined): boolean {
  return origin === relayOrigin || origin === PUBLIC_PAGE_ORIGIN || origin === FILE_PAGE_ORIGIN
}

/** @purity pure */
export function presentedKeyOf(text: string): PresentedKey | null {
  const message = parsedJsonOf(text)
  if (!isPlainRecord(message) || message['method'] !== KEY_PRESENTED) return null
  const params = message['params']
  if (!isPlainRecord(params) || typeof params['key'] !== 'string') return null
  return { key: params['key'], pageAgentApiVersion: params['pageAgentApiVersion'] }
}

// Spec: AG-12, AM-1
// Why: the key first, so a wrong key is 1008 whatever version it sends; until wave 3 of CR-905 the versions
// must be equal, and a page that sends no pageAgentApiVersion is of another version (AG-12 (7)).
/** @purity pure */
export function pageAdmissionOf(expectedKey: string, presented: PresentedKey | null, versions: RelayVersions): PageAdmission {
  if (presented === null || !isSameKey(expectedKey, presented.key)) return 'wrongKey'
  return presented.pageAgentApiVersion === versions.pageAgentApiVersion ? 'taken' : 'otherVersion'
}

/** @purity pure */
function isSameKey(expected: string, presented: string): boolean {
  const want = Buffer.from(expected, 'utf8')
  const got = Buffer.from(presented, 'utf8')
  return want.length === got.length && timingSafeEqual(want, got)
}

// Spec: IMPS-1387, FR-073
// Why: the beta schema holds no const for its version; the ledger is appended oldest first, so the last row's
// version is the version of the shape (CR-905).
/** @purity pure */
export function grsJsonVersionOf(documentSchema: string): unknown {
  const schema = parsedJsonOf(documentSchema)
  const ledger = isPlainRecord(schema) ? schema['x-grsChanges'] : undefined
  const last: unknown = Array.isArray(ledger) ? ledger.at(-1) : undefined
  return isPlainRecord(last) ? (last['grsJsonVersion'] ?? null) : null
}

// Spec: IMPS-1012
// Why: three decimal integers, no leading zero but 0, no pre-release and no build mark. The relay bundle imports
// none of the page's units, so the form stands here as it stands in json-codec.ts.
const GRS_JSON_VERSION_FORM = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/

/** @purity pure */
function grsJsonVersionNumbersOf(version: unknown): readonly [number, number, number] | null {
  const found = typeof version === 'string' ? GRS_JSON_VERSION_FORM.exec(version) : null
  return found === null ? null : [Number(found[1]), Number(found[2]), Number(found[3])]
}

// Spec: AM-30, JDG-4703
// Why: the note is English, as every word the relay hands an AI is (AG-12 (8)).
/** @purity pure */
function newerMinorNote(grsJsonVersion: string, requestedGrsJsonVersion: string): string {
  return `GRS Relay knows GRS JSON ${grsJsonVersion}, and you asked for GRS JSON ${requestedGrsJsonVersion}. ` +
    'When you edit the file, keep every key and every value that the returned schema does not list, unchanged. ' +
    'Ask the person to update GRS Relay to the latest version.'
}

export type RequestedVersionReading =
  | { readonly kind: 'refused'; readonly result: ReturnType<typeof relayRefusalResult> }
  | { readonly kind: 'read'; readonly note: string | null }

// Spec: AM-30, AG-9a, JDG-4703, IMPS-1012
// Why: a greater major is too new and a smaller major too old, by the same rule and reasons the page uses on a
// file (FR-073); a newer minor or patch still gets the schema, with a note that keeps the unknown keys.
/** @purity pure */
export function requestedVersionReading(held: unknown, requested: unknown): RequestedVersionReading {
  if (requested === undefined) return { kind: 'read', note: null }
  const asked = grsJsonVersionNumbersOf(requested)
  if (asked === null) {
    const message = 'readSchema takes requestedGrsJsonVersion as a semver version of three numbers, such as 1.0.0'
    return { kind: 'refused', result: relayRefusalResult('malformedRequest', message) }
  }
  const own = grsJsonVersionNumbersOf(held)
  if (own === null) return { kind: 'read', note: null }
  const [askedMajor, askedMinor, askedPatch] = asked
  const [ownMajor, ownMinor, ownPatch] = own
  if (askedMajor > ownMajor) {
    const message = `GRS JSON ${String(requested)} is newer than every version GRS Relay knows (${String(held)})`
    return { kind: 'refused', result: relayRefusalResult('grsJsonVersionTooNew', message, { newestKnownGrsJsonVersion: held }) }
  }
  if (askedMajor < ownMajor) {
    const oldest = `${ownMajor}.0.0`
    const message = `GRS JSON ${String(requested)} is older than ${oldest}, the oldest version GRS Relay reads`
    const extra = { oldestReadableGrsJsonVersion: oldest, converterUrl: NOT_STORED_RELAY_CONVERTER_ADDRESS['S-638'] }
    return { kind: 'refused', result: relayRefusalResult('grsJsonVersionTooOld', message, extra) }
  }
  const isNewer = askedMinor - ownMinor || askedPatch - ownPatch
  return { kind: 'read', note: isNewer > 0 ? newerMinorNote(String(held), String(requested)) : null }
}

// Why: the whole schema and the notes are returned as they are, so the note rides beside them.
/** @purity pure */
export function versionNoteContent(note: string | null): readonly { readonly type: 'text'; readonly text: string }[] {
  return note === null ? [] : [{ type: 'text', text: note }]
}

// <generated -- do not edit by hand>
// Single source of truth:
//   docs/spec/_source/settings.json (table T-206)
// Rebuild: npm run gen   ||   npm run gen:check fails on drift.
// Spec: T-206
const NOT_STORED_RELAY_CONVERTER_ADDRESS: {
  readonly 'S-638': string
} = {
  'S-638': 'https://goodrelax.github.io/gr-scheduler/grs-json-converter/',
}
// </generated>
