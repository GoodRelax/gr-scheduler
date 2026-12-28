// File: grs-cli-core: Runs the headless GRS Relay tools against local GRS JSON.

import { randomUUID } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'

import commandsSchema from '../../docs/spec/_source/grs-commands.schema.json'
import documentSchema from '../../docs/spec/_source/grs-document.schema.json'
import { stampOf } from '../../src/adapter/agent-api-endpoint/agent-api-answers'
import {
  answerRelayedCall,
  installAgentApi,
  type AgentApi,
  type AgentApiWiring,
  type AgentSnapshot,
} from '../../src/adapter/agent-api-endpoint/agent-api-endpoint'
import { documentFromJson, jsonFromDocument, writtenVersions } from '../../src/adapter/document-codec/document-codec'
import {
  schemaToolResultOf,
  type SchemaResource,
} from '../../src/adapter/mcp-tool-translator/mcp-protocol-answers'
import relayDescriptions from '../../src/adapter/mcp-tool-translator/mcp-tool-descriptions.json'
import { isPlainRecord, relayedCallOf } from '../../src/adapter/mcp-tool-translator/mcp-tool-translator'
import displayWords from '../../src/adapter/screen-renderer/display-words.json'
import { DEFAULT_TASK_GROUP_NAME } from '../../src/adapter/screen-renderer/screen-renderer'
import { RECOUNTED_PERCENT_COMPLETE_REASON } from '../../src/use-case/advance-screen-session/outcome-notification-reasons'
import type { Document } from '../../src/entity/document-model/document/document'
import { emptyHistory } from '../../src/entity/document-model/edit-history/edit-history'
import { emptySelection } from '../../src/entity/document-model/selection/selection'
import { HISTORY_LIMITS, settingsLimitsOf } from '../../src/framework/single-html-shell/document-write-gate'
import startupTemplateManifest from '../../src/framework/single-html-shell/startup-template-manifest.json'
import {
  emptyChangeWatchers,
  notifyChangeWatchers,
} from '../../src/use-case/notify-change-watchers/notify-change-watchers'
import { documentStampedAt } from '../../src/use-case/save-document/save-document'
import versionTableJson from '../grs-json-converter/grs-json-versions.json'
// @ts-expect-error -- The JavaScript converter ships without a TypeScript declaration.
import * as versionConverter from '../grs-json-converter/grs-json-versions.mjs'
import { TOOL_NAME, TOOL_TITLE } from './tool-identity'

export const HEADLESS_TOOLS = [
  'newestKnownGrsJsonVersion',
  'pageAgentApiVersion',
  'readSchema',
  'readDocument',
  'readStamp',
  'readSearchRows',
  'readTableRows',
  'readDelayDiagnosis',
  'applyCommands',
  'applyFixProposals',
  'exportJson',
  'exportMspdi',
] as const

export interface CliIo {
  resolveFilePath(path: string): string
  readFile(path: string): string
  readStdin(): string
  writeFileIfUnchanged(path: string, original: string, replacement: string): boolean
  writeExport(fileName: string, content: string, canOverwrite: boolean): boolean
  writeStdout(line: string): void
  writeStderr(line: string): void
  readCurrentTime(): Date
}

interface VersionTable {
  readonly versions: readonly { readonly value: string }[]
}

interface VersionConverter {
  checkVersionTable(table: unknown): VersionTable
  detectVersion(table: VersionTable, document: unknown):
    | { readonly kind: 'version'; readonly index: number; readonly value: string }
    | { readonly kind: 'unknown' | 'notGrs' }
  newestIndex(table: VersionTable): number
  convertBetween(table: VersionTable, document: unknown, from: number, to: number):
    | { readonly ok: true; readonly doc: unknown; readonly notes: readonly string[] }
    | { readonly ok: false; readonly message: string }
  withoutBom(text: string): string
}

interface ArgumentSchema {
  readonly type: string
  readonly description?: string | undefined
  readonly enum?: readonly unknown[] | undefined
  readonly items?: ArgumentSchema | undefined
}

interface ToolDefinition {
  readonly name: string
  readonly description: string
  readonly inputSchema: {
    readonly properties: Readonly<Record<string, ArgumentSchema | undefined>>
    readonly required?: readonly string[]
  }
}

type CliArgument =
  | { readonly name: string; readonly kind: 'parsed'; readonly value: unknown }
  | { readonly name: string; readonly kind: 'file'; readonly path: string }
  | { readonly name: string; readonly kind: 'stdin' }

interface Invocation {
  readonly member: string
  readonly filePath: string | undefined
  readonly cliArguments: readonly CliArgument[]
  readonly isDryRun: boolean
  readonly writerName: string
}

interface OpenedSchedule {
  readonly path: string
  readonly original: string
  readonly document: Document
}

type Schedule = Document['scheduleData']
type Task = NonNullable<Schedule['tasks']>[number]
type TaskChange =
  | { taskUid: number; change: 'added' | 'removed' }
  | { taskUid: number; change: 'changed'; field: string; before?: unknown; after?: unknown }

type FailedDecoding = Extract<ReturnType<typeof documentFromJson>, { readonly ok: false }>
interface TextLayout {
  readonly hasByteOrderMark: boolean
  readonly isMultiline: boolean
  readonly indent: string
  readonly lineEnd: string
  readonly hasFinalLineEnd: boolean
}

type SnapshotTimes = Pick<AgentSnapshot, 'readAt' | 'localReadAt'>

class UsageError extends Error {}
class RelayCallError extends Error {}

const { checkVersionTable, detectVersion, newestIndex, convertBetween, withoutBom } =
  versionConverter as VersionConverter
const VERSIONS = checkVersionTable(versionTableJson)
const GREATEST_KNOWN = startupTemplateManifest.grsJsonVersion
const TOOLS: readonly ToolDefinition[] = relayDescriptions.tools
const TOOLS_BY_NAME = new Map(TOOLS.map((tool) => [tool.name, tool] as const))
const HEADLESS_NAMES: ReadonlySet<string> = new Set(HEADLESS_TOOLS)
const WRITER_NAME_MAX_LENGTH = documentSchema.$defs.Editor.properties.name.maxLength
const USER_WRITER_NAME = 'user'
// Why: the Relay description has no command line, so the CLI adds its own example under it.
const TOOL_EXAMPLES: Readonly<Record<string, readonly string[]>> = {
  readDocument: ['plan.json --taskUids 710 --parts tasks'],
  readSchema: ['--part notes', '--part commands --defs createTask,editTask', '--part document --defs Task'],
  applyCommands: ['plan.json --request changes.json --dryRun', 'plan.json --request -'],
}
const DECIMAL_NUMBER = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/
const MAX_REPORTED_DECODING_FAULTS = 5
const YEAR_DIGITS = 4
const CLOCK_PART_DIGITS = 2

const USAGE = `${TOOL_TITLE}\nUsage: ${TOOL_NAME} <tool> [<grs-json-file>] ` +
  '[--<argument> <value>]... [--dryRun] [--writerName NAME]'

const emptyDocument: Document = {
  grsJsonVersion: GREATEST_KNOWN,
  scheduleData: { scheduleDataTimeZone: { utcOffset: '+00:00' } },
}

// Section: Argument validation

/** @purity pure */
function isFileNeeded(member: string): boolean {
  return member !== 'newestKnownGrsJsonVersion' && member !== 'pageAgentApiVersion' && member !== 'readSchema'
}

/** @purity pure */
function isEditing(member: string): boolean {
  return member === 'applyCommands' || member === 'applyFixProposals'
}

/** @purity pure */
function isExporting(member: string): boolean {
  return member === 'exportJson' || member === 'exportMspdi'
}

/** @purity pure */
function headlessToolOf(name: string): ToolDefinition {
  if (!HEADLESS_NAMES.has(name)) throw new UsageError(`${name} needs the GRS page`)
  const tool = TOOLS_BY_NAME.get(name)
  if (tool === undefined) throw new Error(`missing Relay tool definition for ${name}`)
  return tool
}

/** @purity pure */
function generalHelp(): string {
  const tools = HEADLESS_TOOLS.map((name) => `  ${name}  ${headlessToolOf(name).description.split('\n', 1)[0]}`)
  return [USAGE, '', ...tools].join('\n')
}

/** @purity pure */
function toolHelp(tool: ToolDefinition): string {
  const requiredNames = tool.inputSchema.required ?? []
  const file = isFileNeeded(tool.name) ? '<grs-json-file>' : '[<grs-json-file>]'
  const argumentLines = Object.entries(tool.inputSchema.properties).flatMap(
    /** @purity pure */
    ([name, shape]) => {
      if (shape === undefined) return []
      const type = shape.type === 'array' ? `array of ${shape.items?.type ?? 'values'}` : shape.type
      const description = shape.description === undefined ? '' : `\n    ${shape.description}`
      const isRequired = requiredNames.includes(name) || (isExporting(tool.name) && name === 'fileName')
      return [`  --${name} (${type}, ${isRequired ? 'required' : 'optional'})${description}`]
    },
  )
  const argumentsUsage = argumentLines.length === 0 ? '' : ' [--<argument> <value>]...'
  const editOptions = isEditing(tool.name) ? ' [--dryRun] [--writerName NAME]' : ''
  const usage = `Usage: ${TOOL_NAME} ${tool.name} ${file}${argumentsUsage}${editOptions}`
  const examples = TOOL_EXAMPLES[tool.name] ?? []
  const exampleLines = examples.length === 0 ? [] : ['', 'Examples:', ...examples.map((example) => `  ${TOOL_NAME} ${tool.name} ${example}`)]
  return [usage, ...exampleLines, '', tool.description, ...(argumentLines.length === 0 ? [] : ['', ...argumentLines])].join('\n')
}

/** @purity pure */
function validatedEnumValue<T>(value: T, shape: ArgumentSchema, option: string): T {
  if (shape.enum !== undefined && !shape.enum.includes(value)) {
    throw new UsageError(`${option} takes ${shape.enum.join(', ')}`)
  }
  return value
}

/** @purity pure */
function argumentJsonOf(text: string, option: string): unknown {
  try {
    return JSON.parse(withoutBom(text))
  } catch {
    throw new UsageError(`${option} needs valid JSON`)
  }
}

/** @purity pure */
function argumentObjectOf(text: string, option: string): Record<string, unknown> {
  const value = argumentJsonOf(text, option)
  if (!isPlainRecord(value)) throw new UsageError(`${option} needs a JSON object`)
  return value
}

/** @purity pure */
function numberOf(text: string, kind: 'integer' | 'number', option: string): number {
  const value = Number(text)
  if (!DECIMAL_NUMBER.test(text.trim()) || !Number.isFinite(value) || (kind === 'integer' && !Number.isSafeInteger(value))) {
    throw new UsageError(`${option} needs ${kind === 'integer' ? 'an integer' : 'a number'}`)
  }
  return value
}

// Why: CLI UID lists use integers even where Relay declares numeric items.
/** @purity pure */
function arrayItemOf(item: unknown, shape: ArgumentSchema, option: string, isJson: boolean): string | number {
  if (shape.type === 'string' && typeof item === 'string') return validatedEnumValue(item, shape, option)
  if (shape.type === 'integer' || shape.type === 'number') {
    if (!isJson && typeof item === 'string') return validatedEnumValue(numberOf(item, 'integer', option), shape, option)
    if (typeof item === 'number' && Number.isSafeInteger(item)) return validatedEnumValue(item, shape, option)
    throw new UsageError(`${option} needs an array of integers`)
  }
  throw new UsageError(`${option} needs an array of ${shape.type} values`)
}

/** @purity pure */
function arrayOf(text: string, shape: ArgumentSchema | undefined, option: string): unknown[] {
  const input = text.trim()
  const isJson = input.startsWith('[')
  const items: unknown = isJson ? argumentJsonOf(input, option) : input === '' ? [] : input.split(',').map((item) => item.trim())
  if (!Array.isArray(items) || shape === undefined) throw new UsageError(`${option} needs an array`)
  if (option === '--fixProposalKeys' && !isJson && items.every((item: unknown) => item === '')) {
    throw new UsageError(`${option} needs a key or the explicit JSON array []`)
  }
  return items.map((item: unknown) => arrayItemOf(item, shape, option, isJson))
}

/** @purity pure */
function scalarOrArrayOf(shape: ArgumentSchema, text: string | undefined, option: string): unknown {
  if (shape.type === 'boolean') {
    if (text === undefined || text === 'true') return true
    if (text === 'false') return false
    throw new UsageError(`${option} takes true or false`)
  }
  if (text === undefined) throw new UsageError(`${option} needs a value`)
  switch (shape.type) {
    case 'string': return text
    case 'integer':
    case 'number': return numberOf(text, shape.type, option)
    case 'array': return arrayOf(text, shape.items, option)
    default: throw new UsageError(`${option} has unsupported type ${shape.type}`)
  }
}

/** @purity pure */
function cliArgumentOf(tool: ToolDefinition, name: string, text: string | undefined): CliArgument {
  const option = `--${name}`
  const properties = tool.inputSchema.properties
  const shape = Object.hasOwn(properties, name) ? properties[name] : undefined
  if (shape === undefined) throw new UsageError(`unknown argument ${option}`)
  if (shape.type === 'object') {
    if (text === undefined) throw new UsageError(`${option} needs a value`)
    if (text === '-') return { name, kind: 'stdin' }
    if (!text.trimStart().startsWith('{')) return { name, kind: 'file', path: text }
    return { name, kind: 'parsed', value: argumentObjectOf(text, option) }
  }
  const value = validatedEnumValue(scalarOrArrayOf(shape, text, option), shape, option)
  if (isExporting(tool.name) && name === 'fileName' && value === '') {
    throw new UsageError(`${option} needs a value`)
  }
  return { name, kind: 'parsed', value }
}

/** @purity pure */
function writerNameOf(text: string | undefined): string {
  if (text === undefined) throw new UsageError('--writerName needs a value')
  if (text === USER_WRITER_NAME) {
    throw new UsageError('--writerName user is reserved for the person at the screen')
  }
  if ([...text].length > WRITER_NAME_MAX_LENGTH) {
    throw new UsageError(`--writerName allows at most ${WRITER_NAME_MAX_LENGTH} characters`)
  }
  return text
}

/** @purity pure */
function validatedInvocation(invocation: Invocation, tool: ToolDefinition): Invocation {
  const names = new Set(invocation.cliArguments.map(({ name }) => name))
  for (const name of tool.inputSchema.required ?? []) {
    if (!names.has(name)) throw new UsageError(`${tool.name} needs --${name}`)
  }
  if (isExporting(tool.name) && !names.has('fileName')) throw new UsageError(`${tool.name} needs --fileName`)
  return invocation
}

/** @purity pure */
function invocationOf(tool: ToolDefinition, args: readonly string[]): Invocation {
  const filePath = args[0]?.startsWith('--') === false ? args[0] : undefined
  if (!filePath && isFileNeeded(tool.name)) throw new UsageError(`${tool.name} needs a file`)
  const isEditTool = isEditing(tool.name)
  const cliArguments: CliArgument[] = []
  let isDryRun = false
  let writerName = TOOL_NAME
  for (let index = filePath === undefined ? 0 : 1; index < args.length; index += 1) {
    const option = args[index]!
    if (!option.startsWith('--')) throw new UsageError(`unexpected argument ${option}`)
    const name = option.slice(2)
    if (isEditTool && name === 'dryRun') {
      isDryRun = true
      continue
    }
    const next = args[index + 1]
    const text = next?.startsWith('--') === false ? next : undefined
    if (text !== undefined) index += 1
    if (isEditTool && name === 'writerName') {
      writerName = writerNameOf(text)
    } else {
      cliArguments.push(cliArgumentOf(tool, name, text))
    }
  }
  return validatedInvocation({ member: tool.name, filePath, cliArguments, isDryRun, writerName }, tool)
}

/** @purity pure */
function scheduleConversionOf(text: string): { readonly text: string; readonly notices: readonly string[] } {
  let parsed: unknown
  try {
    parsed = JSON.parse(withoutBom(text))
  } catch {
    // Why: the codec reports a JSON parse fault in the same form as its schema faults.
    return { text, notices: [] }
  }

  // Trap: a legacy key alongside grsJsonVersion can send a newer file through an older conversion.
  const version = detectVersion(VERSIONS, isPlainRecord(parsed) && Object.hasOwn(parsed, 'grsJsonVersion')
    ? { grsJsonVersion: parsed['grsJsonVersion'] }
    : parsed)
  const newest = newestIndex(VERSIONS)
  if (version.kind !== 'version' || version.index >= newest) return { text, notices: [] }
  const converted = convertBetween(VERSIONS, parsed, version.index, newest)
  if (!converted.ok) throw new Error(`cannot convert: ${converted.message}`)
  const target = VERSIONS.versions[newest]!.value
  return {
    text: JSON.stringify(converted.doc),
    notices: converted.notes.map((note) => `converted ${version.value} -> ${target}: ${note}`),
  }
}

// Spec: RS-52
/** @purity pure */
function recountNoticeOf(recountedCount: number): string {
  const words = displayWords.reasons.find((reason) => reason.specTableRowId === RECOUNTED_PERCENT_COMPLETE_REASON)
  if (words === undefined) throw new Error(`missing words of ${RECOUNTED_PERCENT_COMPLETE_REASON}`)
  // Why: the next step speaks of the screen (Undo, a calendar change), which a command line does not have.
  return `${RECOUNTED_PERCENT_COMPLETE_REASON}: ${words.text.en} affectedCount ${recountedCount}`
}

/** @purity pure */
function decodingMessageOf(reading: FailedDecoding): string {
  const faults = reading.faults.slice(0, MAX_REPORTED_DECODING_FAULTS)
    .map(({ at, what }) => at === '' ? what : `${at} ${what}`)
  return faults.length === 0 ? reading.reason : `${reading.reason}: ${faults.join('; ')}`
}

/** @purity pure */
function snapshotOf(
  document: Document,
  times: SnapshotTimes,
  settingsLimits: AgentSnapshot['settingsLimits'],
): AgentSnapshot {
  return {
    defaultTaskGroupName: DEFAULT_TASK_GROUP_NAME,
    document,
    documentAsWritten: document,
    selection: emptySelection(),
    frame: null,
    exportScene: null,
    isGestureInFlight: false,
    isEditingInPlace: false,
    isQuestionAsked: false,
    isDeliveringNotices: false,
    historyLimits: HISTORY_LIMITS,
    settingsLimits,
    ...times,
  }
}

/** @purity pure */
function taskFieldChangesOf(before: Task, after: Task): TaskChange[] {
  if (before === after) return []
  const beforeFields: Record<string, unknown> = { ...before }
  const afterFields: Record<string, unknown> = { ...after }
  const changes: TaskChange[] = []
  for (const field of new Set([...Object.keys(beforeFields), ...Object.keys(afterFields)])) {
    const beforeValue = beforeFields[field]
    const afterValue = afterFields[field]
    if (!isDeepStrictEqual(beforeValue, afterValue)) {
      changes.push({ taskUid: before.uid, change: 'changed', field, before: beforeValue, after: afterValue })
    }
  }
  return changes
}

/** @purity pure */
function taskChangesOf(beforeTasks: readonly Task[], afterTasks: readonly Task[]): TaskChange[] {
  const remainingTasks = new Map(afterTasks.map((task) => [task.uid, task] as const))
  const changes: TaskChange[] = []
  for (const beforeTask of beforeTasks) {
    const afterTask = remainingTasks.get(beforeTask.uid)
    if (afterTask === undefined) {
      changes.push({ taskUid: beforeTask.uid, change: 'removed' })
    } else {
      for (const change of taskFieldChangesOf(beforeTask, afterTask)) changes.push(change)
      remainingTasks.delete(beforeTask.uid)
    }
  }
  for (const taskUid of remainingTasks.keys()) changes.push({ taskUid, change: 'added' })
  return changes
}

/** @purity pure */
function tasksOfJson(text: string): readonly Task[] {
  const parsed: unknown = JSON.parse(withoutBom(text))
  // Why: an alpha file holds its rows under schedule, not scheduleData; reading only one would show every task as added.
  const holder = isPlainRecord(parsed) ? parsed['scheduleData'] ?? parsed['schedule'] : undefined
  const tasks = isPlainRecord(holder) && Array.isArray(holder['tasks']) ? holder['tasks'] : []
  // Why: the rows are compared field by field as plain JSON values, so their shape is not checked here.
  return tasks as Task[]
}

/** @purity pure */
function layoutOf(original: string): TextLayout {
  const lines = withoutBom(original).trim().split(/\r?\n/)
  const firstMember = lines.slice(1).find((line) => line.trim() !== '') ?? ''
  return {
    hasByteOrderMark: original.startsWith('\uFEFF'),
    isMultiline: lines.length > 1,
    indent: /^[ \t]*/.exec(firstMember)?.[0] ?? '',
    lineEnd: original.includes('\r\n') ? '\r\n' : '\n',
    hasFinalLineEnd: /\n$/.test(original),
  }
}

// Spec: FR-024
// Why: the codec writes one space per depth, and JSON.stringify cuts a wider indent to 10 characters, so each line is indented again by its depth.
/** @purity pure */
function textInLayout(text: string, layout: TextLayout): string {
  const body = layout.isMultiline
    ? text.replace(/\r?\n$/, '').split('\n')
      .map((line) => layout.indent.repeat(line.length - line.trimStart().length) + line.trimStart())
      .join(layout.lineEnd)
    : JSON.stringify(JSON.parse(text))
  return (layout.hasByteOrderMark ? '\uFEFF' : '') + body + (layout.hasFinalLineEnd ? layout.lineEnd : '')
}

/** @purity pure */
function isRefused(answer: unknown): boolean {
  return isPlainRecord(answer) && answer['isAccepted'] === false
}

/** @purity pure */
function exportTextOf(answer: unknown): string {
  if (isPlainRecord(answer) && answer['isAccepted'] === true && typeof answer['exportedContent'] === 'string') {
    return answer['exportedContent']
  }
  throw new Error('export did not return text')
}

// Spec: FR-101
/** @purity pure */
function savedTextOf(document: Document): string {
  return jsonFromDocument(document, writtenVersions(GREATEST_KNOWN, null))
}

// Spec: FR-101
/** @purity pure */
function withSavedStamp(answer: Record<string, unknown>, saved: Document): Record<string, unknown> {
  return saved.documentStamp === undefined ? answer : { ...answer, stamp: saved.documentStamp }
}

/** @purity pure */
function validatedEditTextOf(text: string): string {
  const validated = documentFromJson(text, GREATEST_KNOWN)
  if (!validated.ok) throw new Error(`written text fails the schema: ${decodingMessageOf(validated)}`)
  return text
}

// Section: External reads

/** @purity semi-pure-mutable */
function readSnapshotTimes(now: Date): SnapshotTimes {
  const localParts = [
    now.getFullYear(), now.getMonth() + 1, now.getDate(),
    now.getHours(), now.getMinutes(), now.getSeconds(),
  ]
  const [year, month, day, hour, minute, second] =
    localParts.map((part, index) => String(part).padStart(index === 0 ? YEAR_DIGITS : CLOCK_PART_DIGITS, '0'))
  return {
    readAt: now.toISOString().replace(/\.\d{3}Z$/, 'Z'),
    localReadAt: `${year}-${month}-${day}T${hour}:${minute}:${second}`,
  }
}

// Section: Invocation and publication

/** @purity non-pure */
function readArgumentValue(argument: CliArgument, io: CliIo): unknown {
  if (argument.kind === 'parsed') return argument.value
  const text = argument.kind === 'stdin' ? io.readStdin() : io.readFile(argument.path)
  try {
    return argumentObjectOf(text, `--${argument.name}`)
  } catch (error) {
    if (!(error instanceof UsageError)) throw error
    throw new Error(error.message, { cause: error })
  }
}

/** @purity non-pure */
function readArguments(cliArguments: readonly CliArgument[], io: CliIo): Record<string, unknown> {
  return Object.fromEntries(cliArguments.map((argument) => [argument.name, readArgumentValue(argument, io)]))
}

// Consistency: The canonical schedule path and the bytes read from it.
/** @purity non-pure */
function readScheduleFile(path: string, io: CliIo): OpenedSchedule {
  const canonicalPath = io.resolveFilePath(path)
  const original = io.readFile(canonicalPath)
  const { text, notices } = scheduleConversionOf(original)
  for (const notice of notices) io.writeStderr(notice)
  const reading = documentFromJson(text, GREATEST_KNOWN)
  if (!reading.ok) throw new Error(decodingMessageOf(reading))
  // Trap: the codec can open a newer minor or patch version when it understands every field.
  if (reading.formatVersion === 'newerThanKnown') throw new Error('RS-64')
  if (reading.recountedCount > 0) io.writeStderr(recountNoticeOf(reading.recountedCount))
  return { path: canonicalPath, original, document: reading.document }
}

/** @purity non-pure */
function wiringOf(document: Document, writerName: string, now: Date): AgentApiWiring {
  const times = readSnapshotTimes(now)
  const settingsLimits = settingsLimitsOf(null)
  const changeWatchers = emptyChangeWatchers()
  let held: ReturnType<AgentApiWiring['holder']['read']> = { document, history: emptyHistory() }
  return {
    source: {
      /** @purity semi-pure-mutable */
      readSnapshot: () => snapshotOf(held.document, times, settingsLimits),
    },
    changeWatchers,
    holder: {
      /** @purity semi-pure-mutable */
      read: () => held,
      /** @purity non-pure */
      replace(next) {
        held = next
      },
    },
    audience: {
      /** @purity non-pure */
      deliver: (document, isScheduleDataUpdated) =>
        notifyChangeWatchers(changeWatchers, { document, isScheduleDataUpdated }),
    },
    rasterizer: undefined,
    takeInDocument: undefined,
    shownTasks: undefined,
    appShell: undefined,
    readNewTaskGroupId: randomUUID,
    writerName,
    schemaVersion: GREATEST_KNOWN,
  }
}

/** @purity pure */
function ignoreRelayNotice(): void {}

/** @purity non-pure */
async function callRelay(api: AgentApi, name: string, params?: Record<string, unknown>): Promise<unknown> {
  const call = relayedCallOf(params === undefined ? { name } : { name, arguments: params })
  if (call === null) throw new Error(`missing Relay member ${name}`)
  const answer = await answerRelayedCall(api, call, ignoreRelayNotice)
  if ('error' in answer) throw new RelayCallError(`error ${answer.error.code}: ${answer.error.message}`)
  return answer.result
}

/** @purity non-pure */
function printAnswer(answer: unknown, io: CliIo): number {
  io.writeStdout(JSON.stringify(answer, null, 2) ?? 'null')
  return isRefused(answer) ? 1 : 0
}

/** @purity non-pure */
function printSchema(params: Record<string, unknown>, io: CliIo): number {
  const texts: Record<SchemaResource['text'], string> = {
    documentSchema: `${JSON.stringify(documentSchema, null, 1)}\n`,
    commandsSchema: `${JSON.stringify(commandsSchema, null, 1)}\n`,
  }
  const answer = schemaToolResultOf(texts, params)
  for (const content of answer.content) {
    if (content.type === 'text') io.writeStdout(content.text)
  }
  return answer.isError === true || isRefused(answer.structuredContent) ? 1 : 0
}

/** @purity non-pure */
function saveExport(answer: unknown, params: Record<string, unknown>, io: CliIo): number {
  if (isRefused(answer)) return printAnswer(answer, io)
  const fileName = params['fileName']
  if (typeof fileName !== 'string') throw new Error('--fileName needs a value')
  if (!io.writeExport(fileName, exportTextOf(answer), params['canOverwrite'] === true)) {
    return printAnswer({
      isAccepted: false,
      refusal: { reason: 'fileExists', message: `${fileName} already exists` },
    }, io)
  }
  return printAnswer({ isAccepted: true, fileName }, io)
}

/** @purity non-pure */
async function callEdit(api: AgentApi, member: string, params: Record<string, unknown>): Promise<unknown> {
  const request = params['request']
  if (member === 'applyCommands' && isPlainRecord(request) && !Object.hasOwn(request, 'expectedStamp')) {
    const expectedStamp = await callRelay(api, 'readStamp')
    return callRelay(api, member, { ...params, request: { ...request, expectedStamp } })
  }
  return callRelay(api, member, params)
}

/** @purity non-pure */
async function applyScheduleEdit(
  invocation: Invocation,
  schedule: OpenedSchedule,
  params: Record<string, unknown>,
  io: CliIo,
): Promise<number> {
  const { document } = schedule
  // Trap: an unstamped file reads with the template stamp, which the holder must also carry for the write check.
  const editable = document.documentStamp === undefined ? { ...document, documentStamp: stampOf(document) } : document
  // Consistency: one clock reading stamps both the edit and the save, as one call of the CLI.
  const now = io.readCurrentTime()
  const wiring = wiringOf(editable, invocation.writerName, now)
  const api = installAgentApi(wiring)
  const answer = await callEdit(api, invocation.member, params)
  let written: string | null = null
  let printed: unknown = answer
  if (isPlainRecord(answer) && answer['isAccepted'] === true) {
    const edited = wiring.holder.read().document
    // Trap: a dry run saves nothing, so its text keeps the save time the file already had.
    const saved = invocation.isDryRun ? edited : documentStampedAt(edited, readSnapshotTimes(now).readAt)
    written = validatedEditTextOf(textInLayout(savedTextOf(saved), layoutOf(schedule.original)))
    if (!invocation.isDryRun && !io.writeFileIfUnchanged(schedule.path, schedule.original, written)) {
      throw new Error('the file changed while editing')
    }
    printed = withSavedStamp(answer, saved)
  }
  if (!invocation.isDryRun) return printAnswer(printed, io)
  const openedTasks = tasksOfJson(savedTextOf(schedule.document))
  const changedTasks = written === null ? [] : taskChangesOf(openedTasks, tasksOfJson(written))
  const changedTasksOnOpen = taskChangesOf(tasksOfJson(schedule.original), openedTasks)
  io.writeStdout(JSON.stringify({ outcome: answer, changedTasks, changedTasksOnOpen }, null, 2))
  return isRefused(answer) ? 1 : 0
}

/** @purity non-pure */
async function runInvocation(invocation: Invocation, io: CliIo): Promise<number> {
  const { member, filePath, writerName } = invocation
  const params = readArguments(invocation.cliArguments, io)
  const schedule = filePath === undefined ? undefined : readScheduleFile(filePath, io)
  if (member === 'readSchema') return printSchema(params, io)
  if (schedule !== undefined && isEditing(member)) return applyScheduleEdit(invocation, schedule, params, io)

  const api = installAgentApi(wiringOf(schedule?.document ?? emptyDocument, writerName, io.readCurrentTime()))
  if (isExporting(member)) return saveExport(await callRelay(api, member), params, io)
  return printAnswer(await callRelay(api, member, params), io)
}

/** @purity non-pure */
export async function main(args: readonly string[], io: CliIo): Promise<number> {
  const [name, ...rest] = args
  try {
    if (name === undefined || (name === '--help' && rest.length === 0)) {
      io.writeStdout(generalHelp())
      return 0
    }
    const tool = headlessToolOf(name)
    if (rest.length === 1 && rest[0] === '--help') {
      io.writeStdout(toolHelp(tool))
      return 0
    }
    return await runInvocation(invocationOf(tool, rest), io)
  } catch (error) {
    if (error instanceof UsageError) {
      io.writeStderr(`${TOOL_NAME}: ${error.message}\n${USAGE}`)
      return 2
    }
    const message = error instanceof Error ? error.message : String(error)
    io.writeStderr(error instanceof RelayCallError ? message : `refused: ${message}`)
    return 1
  }
}
