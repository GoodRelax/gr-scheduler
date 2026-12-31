// McpToolTranslator -- internal unit of the component.
//
// @unit      UF-291   (docs/spec/05-07-design.md, table T-075)
// @component McpToolTranslator, layer Adapter (table T-062)
// @purity    pure

import { filledText, mcpInstructions, relayRefusalResult, schemaNotes, type mcpToolResultOf, type McpToolResult } from './mcp-tool-translator'
import { grsJsonVersionOf, isPlainRecord, parsedJsonOf, requestedVersionReading, versionNoteContent } from './relay-page-admission'
import toolDescriptions from './mcp-tool-descriptions.json'
import { TEXT_COLUMN_LENGTHS, codePointCountOf } from '../../entity/document-model/document/document'

type RelayedAnswer = Parameters<typeof mcpToolResultOf>[1]

type SchemaTexts = Readonly<Record<SchemaResource['text'], string>>

// Why: passed on in the entry's one line with these answers, which keeps the entry under 100 code lines (ruling 17).
export {
  admissionMemoryAfter,
  admittedParamsOf,
  connectionStatusOf,
  isPlainRecord,
  isTakenOrigin,
  pageAdmissionOf,
  parsedJsonOf,
  presentedKeyOf,
  FIRST_ADMISSION_MEMORY,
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
    uri: 'gr-scheduler-relay://grs-document.schema.json',
    name: 'grs-document.schema.json',
    title: 'GRS JSON document schema',
    description: 'The JSON Schema of the GRS JSON document, the same version as the page the relay serves.',
    text: 'documentSchema',
  },
  {
    uri: 'gr-scheduler-relay://grs-commands.schema.json',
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
export function schemaResourceOf(resource: SchemaResource, options: SchemaTexts): Record<string, unknown> {
  return {
    uri: resource.uri,
    name: resource.name,
    title: resource.title,
    description: resource.description,
    mimeType: SCHEMA_MIME_TYPE,
    size: Buffer.byteLength(options[resource.text], 'utf8'),
  }
}

// Why: the version is grSchedulerRelay's in tools/artifact-versions.json, defined by the relay build (vite.relay.config.ts);
// a run from source (a test) has no build, so it says so instead.
declare const __GR_SCHEDULER_RELAY_VERSION__: string
const RELAY_VERSION =
  typeof __GR_SCHEDULER_RELAY_VERSION__ === 'string' ? __GR_SCHEDULER_RELAY_VERSION__ : 'unbuilt'

// Spec: IMPS-2350
const RELAY_NAME = 'gr-scheduler-relay'
// Why: from this version on, a server asks the client in another form, which GoodRelax Scheduler Relay does not speak (design-mcp-relay.md 3.1).
const NEW_REQUEST_FORM_VERSION = '2026-07-28'
const DEFAULT_PROTOCOL_VERSION = '2025-06-18'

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

// Spec: ED-2, AG-12, IMPS-2226
// Why: the writer name the AI gave when it connected; a blank name, or one longer than the stamp's Editor name may
// be, is no name, so the page writes as the unnamed agent writer; never cut, a cut name would name another writer.
/** @purity pure */
export function clientNameOf(params: unknown): string | null {
  const info = isPlainRecord(params) ? params['clientInfo'] : undefined
  const name = isPlainRecord(info) ? info['name'] : undefined
  if (typeof name !== 'string') return null
  const trimmed = name.trim()
  return trimmed === '' || codePointCountOf(trimmed) > TEXT_COLUMN_LENGTHS['Editor.name'].max ? null : trimmed
}

export interface ClientAbilities {
  readonly hasRoots: boolean
  readonly hasFormQuestions: boolean
}

// Why: an empty elicitation object means the form kind; a client that names only the url kind shows no form.
/** @purity pure */
export function clientAbilitiesOf(params: unknown): ClientAbilities {
  const capabilities = recordAt(params, 'capabilities')
  const elicitation = capabilities['elicitation']
  return {
    hasRoots: isPlainRecord(capabilities['roots']),
    hasFormQuestions: isPlainRecord(elicitation) && (Object.keys(elicitation).length === 0 || isPlainRecord(elicitation['form'])),
  }
}

/** @purity pure */
export function rootUrisOf(answer: RelayedAnswer | null): readonly string[] {
  const roots = answer !== null && 'result' in answer && isPlainRecord(answer.result) ? answer.result['roots'] : undefined
  if (!Array.isArray(roots)) return []
  return roots.map((root: unknown) => (isPlainRecord(root) ? root['uri'] : undefined)).filter((uri) => typeof uri === 'string')
}

type PersonLanguage = 'ja' | 'en'

/** @purity pure */
function personLanguageOf(locale: string): PersonLanguage {
  return /^ja(?![a-z])/i.test(locale) ? 'ja' : 'en'
}

const ANSWER_KEY = 'answer'
const SAVE_FOLDER_ANSWERS = ['always', 'once', 'no'] as const

// Spec: IMPS-2282
/** @purity pure */
export function saveFolderQuestionOf(saveFolderPath: string, locale: string): Record<string, unknown> {
  const language = personLanguageOf(locale)
  const texts = toolDescriptions.relayQuestions.saveFolderPermission
  /** @purity pure */
  const said = (text: Readonly<Record<PersonLanguage, string>>): string => filledText(text[language], { saveFolderPath })
  const answer = {
    type: 'string',
    title: said(texts.answerTitle),
    description: said(texts.answerDescription),
    enum: SAVE_FOLDER_ANSWERS,
    enumNames: SAVE_FOLDER_ANSWERS.map((one) => said(texts[one])),
  }
  return { message: said(texts.question), requestedSchema: { type: 'object', properties: { [ANSWER_KEY]: answer }, required: [ANSWER_KEY] } }
}

// Spec: IMPS-2283
/** @purity pure */
export function saveFolderAnswerOf(answer: RelayedAnswer): (typeof SAVE_FOLDER_ANSWERS)[number] | 'notShown' {
  if ('error' in answer) return 'notShown'
  const { result } = answer
  if (!isPlainRecord(result) || result['action'] !== 'accept') return 'no'
  const chosen = recordAt(result, 'content')[ANSWER_KEY]
  return chosen === 'always' || chosen === 'once' ? chosen : 'no'
}

/** @purity pure */
export function saveFolderNotAllowedResult(member: string, saveFolderPath: string): McpToolResult {
  const message = filledText(toolDescriptions.relayRefusals.saveFolderNotAllowed, { saveFolderPath })
  return relayRefusalResult(member, 'saveFolderNotAllowed', message, { saveFolderPath })
}

// Spec: IMPS-2286
/** @purity pure */
export function questionNotShownResult(member: string, saveFolderPath: string, installedAs: 'extension' | 'plugin' | null): McpToolResult {
  const { saveFolderQuestionNotShown, saveFolderChangeStepsInExtension, saveFolderChangeStepsInPlugin } = toolDescriptions.relayRefusals
  const steps = { extension: [saveFolderChangeStepsInExtension], plugin: [saveFolderChangeStepsInPlugin] }
  const texts = [saveFolderQuestionNotShown, ...(installedAs === null ? [] : steps[installedAs])]
  return relayRefusalResult(member, 'saveFolderNotAllowed', filledText(texts.join(' '), { saveFolderPath }), { saveFolderPath })
}

/** @purity pure */
export function allowedFoldersFileHeader(): string {
  const { ja, en } = toolDescriptions.relayQuestions.allowedFoldersFileHeader
  return `${ja}\n${en}\n`
}

// Spec: IMPS-2288
/** @purity pure */
export function initializeResultOf(params: unknown): Record<string, unknown> {
  const requested = isPlainRecord(params) ? params['protocolVersion'] : undefined
  return {
    protocolVersion: typeof requested === 'string' && requested < NEW_REQUEST_FORM_VERSION ? requested : DEFAULT_PROTOCOL_VERSION,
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
function schemaPartOf(options: SchemaTexts, part: string, defs: readonly string[] | undefined, note: string | null): string {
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
export function schemaToolResultOf(options: SchemaTexts, toolArguments: unknown): McpToolResult {
  const given = isPlainRecord(toolArguments) ? toolArguments : {}
  const { part, defs, returnsWholeSchema, requestedGrsJsonVersion } = given
  const isSchema = typeof part === 'string' && Object.hasOwn(SCHEMA_TEXT_OF, part)
  if (!isSchema && part !== NOTES) {
    return relayRefusalResult('readSchema', 'malformedRequest', "readSchema takes part: 'document', 'commands' or 'notes'")
  }
  if ((defs !== undefined && !isStringList(defs)) || (returnsWholeSchema !== undefined && typeof returnsWholeSchema !== 'boolean')) {
    return relayRefusalResult('readSchema', 'malformedRequest', 'readSchema takes defs as a list of names and returnsWholeSchema as true or false')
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
export function resourceReadReplyOf(options: SchemaTexts, params: unknown): RelayedAnswer {
  const uri = isPlainRecord(params) ? params['uri'] : undefined
  if (typeof uri !== 'string') return { error: { code: INVALID_PARAMS, message: 'resources/read needs a uri' } }
  const resource = SCHEMA_RESOURCES.find((one) => one.uri === uri)
  if (resource === undefined) return { error: { code: RESOURCE_NOT_FOUND, message: `Resource not found: ${uri}` } }
  return { result: { contents: [{ uri, mimeType: SCHEMA_MIME_TYPE, text: options[resource.text] }] } }
}
