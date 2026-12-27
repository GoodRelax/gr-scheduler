// File: McpToolTranslator: maps MCP tools to Agent API members and back (AG-12).
// @unit      UF-186   (docs/spec/05-07-design.md, table T-075)
// @component McpToolTranslator, layer Adapter (table T-062)
// @purity    pure
// @publishes table T-064 row PI-40

import type { answerRelayedCall } from '../agent-api-endpoint/agent-api-endpoint'
import toolDescriptions from './mcp-tool-descriptions.json'

export { clientNameOf, initializeResultOf, recordAt, relayedAnswerOf, resourceReadReplyOf, schemaResourceOf, schemaToolResultOf, INTERNAL_ERROR, INVALID_PARAMS, SCHEMA_MIME_TYPE, SCHEMA_RESOURCES, SCHEMA_TEXT_OF, admissionMemoryAfter, admittedParamsOf, connectionStatusOf, grsJsonVersionOf, isPlainRecord, isTakenOrigin, pageAdmissionOf, parsedJsonOf, presentedKeyOf, requestedVersionReading, versionNoteContent, FIRST_ADMISSION_MEMORY, type AdmissionMemory, type PageAdmission, type PresentedKey, type RefusedForVersion, type RelayVersions } from './mcp-protocol-answers'

// Why: read off answerRelayedCall, the name table T-064 PI-17 lists; importing the
// types by name would cross the folder with names the table does not hold.
type AgentApi = Parameters<typeof answerRelayedCall>[0]
type RelayedCall = Parameters<typeof answerRelayedCall>[1]
type RelayedAnswer = Awaited<ReturnType<typeof answerRelayedCall>>

export interface McpTool {
  readonly name: string
  readonly description: string
  readonly inputSchema: { readonly type: 'object'; readonly properties: Record<string, object> }
}

export interface McpToolResult {
  readonly content: readonly (
    | { readonly type: 'text'; readonly text: string }
    | { readonly type: 'image'; readonly data: string; readonly mimeType: 'image/png' })[]
  readonly structuredContent?: Record<string, unknown>
  readonly isError?: boolean
}

type MemberName = keyof AgentApi

const WATCH_CHANGES = 'watchChanges'
const EXPORT_PNG = 'exportPng'
const PNG_MIME_TYPE = 'image/png'
const MS_PER_SECOND = 1000

// Why: the names, descriptions and input shapes are printed from the manuscript of table T-107 (CR-765),
// the one that also prints AgentApi and RelayedParams, so a tool and its member cannot drift apart unseen.
const MCP_TOOLS: readonly McpTool[] = toolDescriptions.tools.map((row): McpTool => ({
  name: row.name,
  description: row.description,
  inputSchema: { type: 'object', properties: row.inputSchema.properties },
}))

const MEMBER_NAMES: ReadonlySet<string> = new Set(MCP_TOOLS.map((tool) => tool.name))

/** @purity pure */
function isMemberName(name: string): name is MemberName {
  return MEMBER_NAMES.has(name)
}

// Spec: AG-12, T-107
/** @purity pure */
export function mcpToolList(): readonly McpTool[] {
  return MCP_TOOLS
}

// Spec: AG-12
// Why: printed from the same manuscript as the tools (CR-791), so the text never names a tool the list lacks.
/** @purity pure */
export function mcpInstructions(): string {
  return toolDescriptions.instructions
}

// Spec: AM-30
/** @purity pure */
export function schemaNotes(): string {
  return toolDescriptions.schemaNotes
}

// Spec: AG-12, AG-5
/** @purity pure */
export function relayedCallOf(toolCall: {
  readonly name: string
  readonly arguments?: Record<string, unknown>
}): RelayedCall | null {
  const member = toolCall.name
  if (!isMemberName(member)) return null
  const params = member === WATCH_CHANGES ? {} : (toolCall.arguments ?? {})
  return { member, params } as RelayedCall
}

// Why: MCP carries structuredContent only as a JSON object -- never an array or a bare value.
/** @purity pure */
function structuredContentOf(result: unknown): Record<string, unknown> | undefined {
  if (typeof result !== 'object' || result === null || Array.isArray(result)) return undefined
  return result as Record<string, unknown>
}

/** @purity pure */
function pngDataOf(member: string, result: unknown): string | null {
  const exported = member === EXPORT_PNG ? structuredContentOf(result) : undefined
  if (exported === undefined) return null
  return exported['isAccepted'] === true && typeof exported['exportedContent'] === 'string' ? exported['exportedContent'] : null
}

// Spec: AG-9a, AG-12
/** @purity pure */
export function mcpToolResultOf(member: string, answer: RelayedAnswer): McpToolResult {
  if ('error' in answer) return { content: [{ type: 'text', text: answer.error.message }], isError: true }
  const { result } = answer
  const pngData = pngDataOf(member, result)
  if (pngData !== null) return { content: [{ type: 'image', data: pngData, mimeType: PNG_MIME_TYPE }] }
  const text = JSON.stringify(result) ?? 'null'
  const structuredContent = structuredContentOf(result)
  return structuredContent === undefined
    ? { content: [{ type: 'text', text }] }
    : { content: [{ type: 'text', text }], structuredContent }
}

// Why: the relay has no page to ask, so its refusals carry no stamp; no refusal carries a document (AG-2, AV-3).
// Trap: the member rides in extra ({ member }); a caller that leaves it out sends an empty member name.
/** @purity pure */
export function relayRefusalResult(reason: string, message: string, extra: Record<string, unknown> = {}): McpToolResult {
  const refusal = { refusedBy: 'relay', member: '', reason, message, ...extra }
  const structuredContent = { isAccepted: false, refusal }
  return { content: [{ type: 'text', text: JSON.stringify(structuredContent) }], structuredContent }
}

const SLOT = /\{([A-Za-z]+)\}/g

// Why: the texts are printed from the manuscript (CR-799); a name in braces is filled here, and a
// name the slots lack is left as written, so a missed slot shows instead of vanishing.
/** @purity pure */
function filledText(text: string, slots: Readonly<Record<string, string>>): string {
  return text.replace(SLOT, (whole: string, name: string) => slots[name] ?? whole)
}

// Spec: AG-12
/** @purity pure */
export function pageNotConnectedResult(pageUrl: string, member = ''): McpToolResult {
  const message = filledText(toolDescriptions.relayRefusals.pageNotConnected, { pageUrl })
  return relayRefusalResult('pageNotConnected', message, { member, pageUrl })
}

// Spec: AG-12
/** @purity pure */
export function relayTimedOutResult(member: string, deadlineMs: number): McpToolResult {
  const seconds = String(deadlineMs / MS_PER_SECOND)
  const message = filledText(toolDescriptions.relayRefusals.relayTimedOut, { member, seconds })
  return relayRefusalResult('relayTimedOut', message, { member, waitedSeconds: deadlineMs / MS_PER_SECOND })
}

// Spec: IMPS-2112, AG-12
/** @purity pure */
export function backupNotRestoredMessage(message: string, fileName: string, backupFilePath: string): string {
  const sentences = filledText(toolDescriptions.relayRefusals.backupNotRestored, { fileName, backupFilePath })
  return `${message}${message.endsWith('.') ? '' : '.'} ${sentences}`
}

// Spec: AG-12
// Why: printed from relayNoteTexts like the refusals (CR-916); the relay adds it once to a tool answer.
/** @purity pure */
export function pageReconnectedNote(time: string, address: string): string {
  return filledText(toolDescriptions.relayNotes.pageReconnected, { time, address })
}

// Spec: AG-12, AM-37, AV-4
/** @purity pure */
export function browserNotOpenedResult(pageUrl: string, member: string): McpToolResult {
  const message = filledText(toolDescriptions.relayRefusals.browserNotOpened, { pageUrl })
  return relayRefusalResult('browserNotOpened', message, { member, pageUrl })
}
