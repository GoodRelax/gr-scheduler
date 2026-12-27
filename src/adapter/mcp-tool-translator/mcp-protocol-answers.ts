// McpToolTranslator -- internal unit of the component.
//
// @unit      UF-291   (docs/spec/05-07-design.md, table T-075)
// @component McpToolTranslator, layer Adapter (table T-062)
// @purity    pure

// Why: the entry passes the page admission on in its one line with these answers; a second line would put
// the entry past 100 code lines and under the comment density of ruling 17.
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
