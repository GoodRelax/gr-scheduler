// McpRelayServer -- decides which page the relay takes (origin, key, Agent API version) and which GRS JSON version readSchema answers.
//
// @unit      UF-245   (docs/spec/05-07-design.md, table T-075)
// @component McpRelayServer, layer Framework (table T-062)
// @purity    pure

import { timingSafeEqual } from 'node:crypto'

import { relayRefusalResult } from '../../adapter/mcp-tool-translator/mcp-tool-translator'

const KEY_PRESENTED = 'relayKeyPresented'
// Why: beside its own origin, the public GRS and a file page; the key alone guards a null origin (AG-12 (7)).
const PUBLIC_PAGE_ORIGIN = 'https://goodrelax.github.io'
const FILE_PAGE_ORIGIN = 'null'
declare const __GRS_RELAY_BUILT_AT__: string
const RELAY_BUILT_AT: string | null = typeof __GRS_RELAY_BUILT_AT__ === 'string' ? __GRS_RELAY_BUILT_AT__ : null

export interface PresentedKey {
  readonly key: string
  readonly pageAgentApiVersion: unknown
  readonly minimumRelayAgentApiVersion: unknown
  readonly recommendedRelayAgentApiVersion: unknown
  readonly pageBuiltAt: unknown
}

export interface RelayVersions {
  readonly relayAgentApiVersion: string
  readonly minimumPageAgentApiVersion: string
  readonly recommendedPageAgentApiVersion: string
}

export type ConnectionRefusalReason = 'relayAgentApiVersionTooOld' | 'pageAgentApiVersionTooOld'

export const CLOSE_REFUSED_FOR_RELAY_VERSION = 4000
export const CLOSE_REFUSED_FOR_PAGE_VERSION = 4001

export interface UpdateRecommendation {
  readonly isRelayUpdateRecommended: boolean
  readonly isPageUpdateRecommended: boolean
}

type RefusedForVersion = { readonly kind: 'refusedForVersion'; readonly closeCode: number; readonly connectionRefusalReason: ConnectionRefusalReason }
type Taken = { readonly kind: 'taken' } & UpdateRecommendation
export type PageAdmission = { readonly kind: 'wrongKey' } | RefusedForVersion | Taken

export interface AdmissionMemory {
  readonly recommendation: UpdateRecommendation
  readonly connectionRefusalReason: ConnectionRefusalReason | null
}

export const FIRST_ADMISSION_MEMORY: AdmissionMemory = {
  recommendation: { isRelayUpdateRecommended: false, isPageUpdateRecommended: false },
  connectionRefusalReason: null,
}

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
  return {
    key: params['key'],
    pageAgentApiVersion: params['pageAgentApiVersion'],
    minimumRelayAgentApiVersion: params['minimumRelayAgentApiVersion'],
    recommendedRelayAgentApiVersion: params['recommendedRelayAgentApiVersion'],
    pageBuiltAt: params['pageBuiltAt'],
  }
}

const PAGE_BEFORE_CR_905: PageAdmission = {
  kind: 'refusedForVersion', closeCode: CLOSE_REFUSED_FOR_RELAY_VERSION, connectionRefusalReason: 'pageAgentApiVersionTooOld',
}

const UNREAD_VERSION: SemverNumbers = [0, 0, 0]

// Spec: AG-12, AM-1, IMPS-1012
// Why: the key first (1008 whatever it sends); a page before CR-905 knows only 4000; when both are too old the reason names GRS Relay (AG-12 (7)).
/** @purity pure */
export function pageAdmissionOf(expectedKey: string, presented: PresentedKey | null, versions: RelayVersions): PageAdmission {
  if (presented === null || !isSameKey(expectedKey, presented.key)) return { kind: 'wrongKey' }
  const page = semverNumbersOf(presented.pageAgentApiVersion)
  const minimumRelay = semverNumbersOf(presented.minimumRelayAgentApiVersion)
  const recommendedRelay = semverNumbersOf(presented.recommendedRelayAgentApiVersion)
  if (page === null || minimumRelay === null || recommendedRelay === null) return PAGE_BEFORE_CR_905
  const relay = semverNumbersOf(versions.relayAgentApiVersion) ?? UNREAD_VERSION
  const minimumPage = semverNumbersOf(versions.minimumPageAgentApiVersion) ?? UNREAD_VERSION
  const recommendedPage = semverNumbersOf(versions.recommendedPageAgentApiVersion) ?? UNREAD_VERSION
  if (isOlder(relay, minimumRelay)) {
    return { kind: 'refusedForVersion', closeCode: CLOSE_REFUSED_FOR_RELAY_VERSION, connectionRefusalReason: 'relayAgentApiVersionTooOld' }
  }
  if (isOlder(page, minimumPage)) {
    return { kind: 'refusedForVersion', closeCode: CLOSE_REFUSED_FOR_PAGE_VERSION, connectionRefusalReason: 'pageAgentApiVersionTooOld' }
  }
  return { kind: 'taken', isRelayUpdateRecommended: isOlder(relay, recommendedRelay), isPageUpdateRecommended: isOlder(page, recommendedPage) }
}

/** @purity pure */
export function admissionMemoryAfter(memory: AdmissionMemory, admission: PageAdmission, isPageHeld: boolean): AdmissionMemory {
  if (admission.kind === 'wrongKey' || isPageHeld) return memory
  if (admission.kind === 'refusedForVersion') return { ...memory, connectionRefusalReason: admission.connectionRefusalReason }
  const { isRelayUpdateRecommended, isPageUpdateRecommended } = admission
  return { recommendation: { isRelayUpdateRecommended, isPageUpdateRecommended }, connectionRefusalReason: null }
}

/** @purity pure */
export function admittedParamsOf(admission: Taken, versions: RelayVersions, callerName: string | null = null): Readonly<Record<string, unknown>> {
  const { isRelayUpdateRecommended, isPageUpdateRecommended } = admission
  const caller = callerName === null ? {} : { callerName }
  return { relayAgentApiVersion: versions.relayAgentApiVersion, relayBuiltAt: RELAY_BUILT_AT, isRelayUpdateRecommended, isPageUpdateRecommended, ...caller }
}

const TWO_DIGITS = 2
const MINUTES_PER_HOUR = 60

/** @purity pure */
function twoDigits(value: number): string {
  return String(value).padStart(TWO_DIGITS, '0')
}

// Why: the wall clock of the relay's PC with its offset, e.g. 2026-12-26T05:00:12+09:00 (design-mcp-relay.md 3.1).
/** @purity pure */
export function localIsoTimeOf(time: Date): string {
  const offset = -time.getTimezoneOffset()
  const sign = offset < 0 ? '-' : '+'
  const away = Math.abs(offset)
  const day = `${String(time.getFullYear())}-${twoDigits(time.getMonth() + 1)}-${twoDigits(time.getDate())}`
  const clock = `${twoDigits(time.getHours())}:${twoDigits(time.getMinutes())}:${twoDigits(time.getSeconds())}`
  return `${day}T${clock}${sign}${twoDigits(Math.floor(away / MINUTES_PER_HOUR))}:${twoDigits(away % MINUTES_PER_HOUR)}`
}

// Why: the versions may be logged; the key never is (design-mcp-relay.md 4).
/** @purity pure */
export function refusalLogLineOf(admission: RefusedForVersion, presented: PresentedKey, versions: RelayVersions): string {
  return `refused a page for its version (${admission.connectionRefusalReason}; pageAgentApiVersion ` +
    `${String(presented.pageAgentApiVersion)}, minimumRelayAgentApiVersion ${String(presented.minimumRelayAgentApiVersion)}; ` +
    `the relay holds ${versions.relayAgentApiVersion} and takes pages from ${versions.minimumPageAgentApiVersion})`
}

// Spec: AM-36, AM-37, AV-23, AV-24
/** @purity pure */
export function connectionStatusOf(memory: AdmissionMemory, isPageConnected: boolean): Readonly<Record<string, unknown>> {
  return {
    isPageConnected,
    isRelayUpdateRecommended: isPageConnected && memory.recommendation.isRelayUpdateRecommended,
    isPageUpdateRecommended: isPageConnected && memory.recommendation.isPageUpdateRecommended,
    ...(memory.connectionRefusalReason === null ? {} : { connectionRefusalReason: memory.connectionRefusalReason }),
  }
}

// Why: integers in turn, never strings: 1.10.0 is newer than 1.9.0 (IMPS-1012).
/** @purity pure */
export function isOlder(version: SemverNumbers, bound: SemverNumbers): boolean {
  const [major, minor, patch] = version
  const [boundMajor, boundMinor, boundPatch] = bound
  return (major - boundMajor || minor - boundMinor || patch - boundPatch) < 0
}

/** @purity pure */
function isSameKey(expected: string, presented: string): boolean {
  const want = Buffer.from(expected, 'utf8')
  const got = Buffer.from(presented, 'utf8')
  return want.length === got.length && timingSafeEqual(want, got)
}

// Spec: IMPS-1387, FR-073
// Why: no const holds the version; the ledger grows oldest first, so its last row holds the shape's (CR-905).
/** @purity pure */
export function grsJsonVersionOf(documentSchema: string): unknown {
  const schema = parsedJsonOf(documentSchema)
  const ledger = isPlainRecord(schema) ? schema['x-grsChanges'] : undefined
  const last: unknown = Array.isArray(ledger) ? ledger.at(-1) : undefined
  return isPlainRecord(last) ? (last['grsJsonVersion'] ?? null) : null
}

// Spec: IMPS-1012
// Why: the relay bundle imports none of the page's units, so the form stands here as in json-codec.ts.
const SEMVER_FORM = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/

export type SemverNumbers = readonly [number, number, number]

/** @purity pure */
export function semverNumbersOf(version: unknown): SemverNumbers | null {
  const found = typeof version === 'string' ? SEMVER_FORM.exec(version) : null
  return found === null ? null : [Number(found[1]), Number(found[2]), Number(found[3])]
}

// Why: English, as every word the relay hands an AI is (AM-30, AG-12 (8)).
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
// Why: majors decide as on a file (FR-073); a newer minor or patch gets the schema and a note to keep unknown keys.
/** @purity pure */
export function requestedVersionReading(held: unknown, requested: unknown): RequestedVersionReading {
  if (requested === undefined) return { kind: 'read', note: null }
  const asked = semverNumbersOf(requested)
  if (asked === null) {
    const message = 'readSchema takes requestedGrsJsonVersion as a semver version of three numbers, such as 1.0.0'
    return { kind: 'refused', result: relayRefusalResult('malformedRequest', message) }
  }
  const own = semverNumbersOf(held)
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
