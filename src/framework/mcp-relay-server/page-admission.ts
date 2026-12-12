// McpRelayServer -- decides whether the relay takes a page that connects (origin, key, versions).
//
// @unit      UF-245   (docs/spec/05-07-design.md, table T-075)
// @component McpRelayServer, layer Framework (table T-062)
// @purity    pure

import { timingSafeEqual } from 'node:crypto'

const KEY_PRESENTED = 'relayKeyPresented'
// Why: the public GRS and a page opened from a file, beside the relay's own origin (AG-12 (7), BGQA43 question 4);
// a null origin is guarded by the key alone.
const PUBLIC_PAGE_ORIGIN = 'https://goodrelax.github.io'
const FILE_PAGE_ORIGIN = 'null'

export interface PresentedKey {
  readonly key: string
  readonly agentApiVersionUtc: unknown
  readonly schemaVersionUtc: unknown
}

export interface RelayVersions {
  readonly agentApiVersionUtc: string
  readonly schemaVersionUtc: unknown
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
  return { key: params['key'], agentApiVersionUtc: params['agentApiVersionUtc'], schemaVersionUtc: params['schemaVersionUtc'] }
}

// Spec: AG-12, AM-1, AM-2
// Why: the key first, so a wrong key is 1008 whatever versions it sends; a page that sends no versions (built
// before CR-882) is of another version too.
/** @purity pure */
export function pageAdmissionOf(expectedKey: string, presented: PresentedKey | null, versions: RelayVersions): PageAdmission {
  if (presented === null || !isSameKey(expectedKey, presented.key)) return 'wrongKey'
  const isSame = presented.agentApiVersionUtc === versions.agentApiVersionUtc && presented.schemaVersionUtc === versions.schemaVersionUtc
  return isSame ? 'taken' : 'otherVersion'
}

/** @purity pure */
function isSameKey(expected: string, presented: string): boolean {
  const want = Buffer.from(expected, 'utf8')
  const got = Buffer.from(presented, 'utf8')
  return want.length === got.length && timingSafeEqual(want, got)
}
