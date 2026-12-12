// Test harness: the two versions a page hands GRS Relay in its first message, beside the key (AG-12 (7), CR-882).

import { readRepoFile } from '../spec-files'

export interface RelayPageVersions {
  readonly agentApiVersionUtc: string
  readonly schemaVersionUtc: unknown
}

// Spec: AM-1
// Why: the version of the manuscript is the one the generator prints into the page and into the relay.
export const AGENT_API_VERSION_UTC: string = (
  JSON.parse(readRepoFile('docs/spec/_source/agent-api-members.json', 'utf8')) as { readonly version: string }
).version

// Spec: AM-2, AG-12
// Why: read as the relay reads its own (the last row of x-grsChanges), so a page of the same build matches.
export function relayPageVersionsOf(documentSchema: string): RelayPageVersions {
  let schema: unknown = null
  try {
    schema = JSON.parse(documentSchema)
  } catch {
    schema = null
  }
  const ledger = typeof schema === 'object' && schema !== null ? (schema as Record<string, unknown>)['x-grsChanges'] : undefined
  const last: unknown = Array.isArray(ledger) ? ledger.at(-1) : undefined
  const schemaVersionUtc = typeof last === 'object' && last !== null ? ((last as Record<string, unknown>)['version'] ?? null) : null
  return { agentApiVersionUtc: AGENT_API_VERSION_UTC, schemaVersionUtc }
}
