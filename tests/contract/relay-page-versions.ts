// File: relay-page-versions: Test harness: the version a page hands GRS Relay in its first message, beside the key (AG-12 (7), CR-882, CR-905).

import { readRepoFile } from '../spec-files'

export interface RelayPageVersions {
  readonly pageAgentApiVersion: string
  readonly minimumRelayAgentApiVersion: string
  readonly recommendedRelayAgentApiVersion: string
  readonly pageBuiltAt: string | null
}

// Spec: AM-1
// Why: the version of the manuscript is the one the generator prints into the page and into the relay.
export const PAGE_AGENT_API_VERSION: string = (
  JSON.parse(readRepoFile('docs/spec/_source/agent-api-members.json', 'utf8')) as { readonly version: string }
).version

// Spec: AG-12
// Why: CR-905 took the GRS JSON version out of the first message; a page of the same build as the relay holds its
// own version as both lower bounds of GRS Relay (agent-api-revisions.json holds one row, 1.0.0, so far).
export const RELAY_PAGE_VERSIONS: RelayPageVersions = {
  pageAgentApiVersion: PAGE_AGENT_API_VERSION,
  minimumRelayAgentApiVersion: PAGE_AGENT_API_VERSION,
  recommendedRelayAgentApiVersion: PAGE_AGENT_API_VERSION,
  pageBuiltAt: null,
}

// Spec: AM-2, IMPS-1387
// Why: read as the relay reads its own (the last row of x-grsChanges), so a page of the same build matches.
export function grsJsonVersionOfSchema(documentSchema: string): unknown {
  let schema: unknown = null
  try {
    schema = JSON.parse(documentSchema)
  } catch {
    schema = null
  }
  const ledger = typeof schema === 'object' && schema !== null ? (schema as Record<string, unknown>)['x-grsChanges'] : undefined
  const last: unknown = Array.isArray(ledger) ? ledger.at(-1) : undefined
  return typeof last === 'object' && last !== null ? ((last as Record<string, unknown>)['grsJsonVersion'] ?? null) : null
}
