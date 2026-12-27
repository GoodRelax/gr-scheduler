// McpToolTranslator -- internal unit of the component.
//
// @unit      UF-291   (docs/spec/05-07-design.md, table T-075)
// @component McpToolTranslator, layer Adapter (table T-062)
// @purity    pure

import type { McpRelayOptions } from '../../framework/mcp-relay-server/mcp-relay-server'
import { mcpInstructions, relayRefusalResult, schemaNotes, type mcpToolResultOf, type McpToolResult } from './mcp-tool-translator'
import { grsJsonVersionOf, isPlainRecord, parsedJsonOf, requestedVersionReading, versionNoteContent } from './relay-page-admission'

type RelayedAnswer = Parameters<typeof mcpToolResultOf>[1]

// Why: an MCP reply has the same JSON-RPC result-or-error shape as a relayed answer.
type McpReply = RelayedAnswer

// Why: passed on in the entry's one line with these answers, which keeps the entry under 100 code lines (ruling 17).
export {
  admissionMemoryAfter,
  admittedParamsOf,
  connectionStatusOf,
  grsJsonVersionOf,
  isPlainRecord,
  isTakenOrigin,
  pageAdmissionOf,
  parsedJsonOf,
  presentedKeyOf,
  requestedVersionReading,
  versionNoteContent,
  FIRST_ADMISSION_MEMORY,
  type AdmissionMemory,
  type PageAdmission,
  type PresentedKey,
  type RefusedForVersion,
  type RelayVersions,
} from './relay-page-admission'

export const SCHEMA_MIME_TYPE = 'application/schema+json'

// Why: the two resources of design-mcp-relay.md 3.1, the document's first; `text` names the option holding the bytes.
export interface SchemaResource {
  readonly uri: string
  readonly name: string
  readonly title: string
  readonly description: string
  readonly text: 'documentSchema' | 'commandsSchema'
}
export const SCHEMA_RESOURCES: readonly SchemaResource[] = [
  {
    uri: 'grs-relay://grs-document.schema.json',
    name: 'grs-document.schema.json',
    title: 'GRS JSON document schema',
    description: 'The JSON Schema of the GRS JSON document, the same version as the page the relay serves.',
    text: 'documentSchema',
  },
  {
    uri: 'grs-relay://grs-commands.schema.json',
    name: 'grs-commands.schema.json',
    title: 'GRS document commands schema',
    description: 'The JSON Schema of the commands applyCommands takes: every command kind with the fields of each command kind.',
    text: 'commandsSchema',
  },
]
export const SCHEMA_TEXT_OF: Readonly<Record<string, SchemaResource['text']>> = {
  document: 'documentSchema',
  commands: 'commandsSchema',
}

// Spec: AG-12
/** @purity pure */
export function schemaResourceOf(resource: SchemaResource, options: Readonly<Record<SchemaResource['text'], string>>): Record<string, unknown> {
  return {
    uri: resource.uri,
    name: resource.name,
    title: resource.title,
    description: resource.description,
    mimeType: SCHEMA_MIME_TYPE,
    size: Buffer.byteLength(options[resource.text], 'utf8'),
  }
}

// Why: the version is grsRelay's in tools/artifact-versions.json, defined by the relay build (vite.relay.config.ts);
// a run from source (a test) has no build, so it says so instead.
declare const __GRS_RELAY_VERSION__: string
const RELAY_VERSION =
  typeof __GRS_RELAY_VERSION__ === 'string' ? __GRS_RELAY_VERSION__ : 'unbuilt'

const RELAY_NAME = 'grs-relay'
const DEFAULT_PROTOCOL_VERSION = '2025-06-18'

// Why: maxLength of name in the Editor of grs-document.schema.json; a longer name could not be stamped (ED-2).
const CALLER_NAME_MAX_LENGTH = 512
export const INVALID_PARAMS = -32602
export const INTERNAL_ERROR = -32603
const RESOURCE_NOT_FOUND = -32002
const NOTES = 'notes'
const DEF_REFERENCE = /"#\/\$defs\/([^"/]+)"/g

/** @purity pure */
export function relayedAnswerOf(message: Record<string, unknown>): RelayedAnswer {
  const { error } = message
  if (!isPlainRecord(error)) return { result: message['result'] }
  return {
    error: {
      code: typeof error['code'] === 'number' ? error['code'] : INTERNAL_ERROR,
      message: typeof error['message'] === 'string' ? error['message'] : '',
    },
  }
}

// Spec: ED-2, AG-12
// Why: the writer name the AI gave when it connected; a blank name, or one longer than the stamp's Editor name may
// be, is no name, so the page writes as the unnamed agent writer.
/** @purity pure */
export function clientNameOf(params: unknown): string | null {
  const info = isPlainRecord(params) ? params['clientInfo'] : undefined
  const name = isPlainRecord(info) ? info['name'] : undefined
  if (typeof name !== 'string') return null
  const trimmed = name.trim()
  return trimmed === '' || trimmed.length > CALLER_NAME_MAX_LENGTH ? null : trimmed
}

/** @purity pure */
export function initializeResultOf(params: unknown): Record<string, unknown> {
  const requested = isPlainRecord(params) ? params['protocolVersion'] : undefined
  return {
    protocolVersion: typeof requested === 'string' ? requested : DEFAULT_PROTOCOL_VERSION,
    capabilities: { tools: {}, resources: {} },
    serverInfo: { name: RELAY_NAME, version: RELAY_VERSION },
    instructions: mcpInstructions(),
  }
}

// Why: one line per definition is enough to choose from; the whole description stays in the definition.
/** @purity pure */
function aboutOf(definition: unknown): string {
  const text = isPlainRecord(definition) && typeof definition['description'] === 'string' ? definition['description'] : ''
  const end = text.search(/\.(\s|$)/)
  return end < 0 ? text : text.slice(0, end + 1)
}

/** @purity pure */
export function recordAt(value: unknown, key: string): Record<string, unknown> {
  const held = isPlainRecord(value) ? value[key] : undefined
  return isPlainRecord(held) ? held : {}
}

// Why: the page the relay serves is built with these schemas, so the version printed here is the page's (CR-802).
/** @purity pure */
function schemaPartOf(options: McpRelayOptions, part: string, defs: readonly string[] | undefined, note: string | null): string {
  const schema = parsedJsonOf(options[SCHEMA_TEXT_OF[part]!])
  const all = recordAt(schema, '$defs')
  const head = { part, grsJsonVersion: grsJsonVersionOf(options.documentSchema), ...(note === null ? {} : { note }) }
  if (defs === undefined) {
    return JSON.stringify({
      ...head,
      topLevelKeys: Object.keys(recordAt(schema, 'properties')),
      defs: Object.entries(all).map(([name, definition]) => ({ name, about: aboutOf(definition) })),
      next: 'Call readSchema again with defs naming the definitions you need, or with returnsWholeSchema true for the whole text.',
    })
  }
  const picked = Object.fromEntries(defs.filter((name) => Object.hasOwn(all, name)).map((name) => [name, all[name]]))
  const named = new Set(Array.from(JSON.stringify(picked).matchAll(DEF_REFERENCE), (found) => found[1]!))
  return JSON.stringify({
    ...head,
    defs: picked,
    refersTo: [...named].filter((name) => !Object.hasOwn(picked, name)),
    unknown: defs.filter((name) => !Object.hasOwn(all, name)),
  })
}

/** @purity pure */
function isStringList(value: unknown): value is readonly string[] {
  return Array.isArray(value) && value.every((one) => typeof one === 'string')
}

/** @purity pure */
export function schemaToolResultOf(options: McpRelayOptions, toolArguments: unknown): McpToolResult {
  const given = isPlainRecord(toolArguments) ? toolArguments : {}
  const { part, defs, returnsWholeSchema, requestedGrsJsonVersion } = given
  const isSchema = typeof part === 'string' && Object.hasOwn(SCHEMA_TEXT_OF, part)
  if (!isSchema && part !== NOTES) {
    return relayRefusalResult('malformedRequest', "readSchema takes part: 'document', 'commands' or 'notes'")
  }
  if ((defs !== undefined && !isStringList(defs)) || (returnsWholeSchema !== undefined && typeof returnsWholeSchema !== 'boolean')) {
    return relayRefusalResult('malformedRequest', 'readSchema takes defs as a list of names and returnsWholeSchema as true or false')
  }
  const requested = requestedVersionReading(grsJsonVersionOf(options.documentSchema), requestedGrsJsonVersion)
  if (requested.kind === 'refused') return requested.result
  const noted = versionNoteContent(requested.note)
  if (!isSchema) return { content: [{ type: 'text', text: schemaNotes() }, ...noted] }
  if (returnsWholeSchema === true) return { content: [{ type: 'text', text: options[SCHEMA_TEXT_OF[part]!] }, ...noted] }
  return { content: [{ type: 'text', text: schemaPartOf(options, part, defs, requested.note) }] }
}

// Spec: AG-12
/** @purity pure */
export function resourceReadReplyOf(options: McpRelayOptions, params: unknown): McpReply {
  const uri = isPlainRecord(params) ? params['uri'] : undefined
  if (typeof uri !== 'string') return { error: { code: INVALID_PARAMS, message: 'resources/read needs a uri' } }
  const resource = SCHEMA_RESOURCES.find((one) => one.uri === uri)
  if (resource === undefined) return { error: { code: RESOURCE_NOT_FOUND, message: `Resource not found: ${uri}` } }
  return { result: { contents: [{ uri, mimeType: SCHEMA_MIME_TYPE, text: options[resource.text] }] } }
}
