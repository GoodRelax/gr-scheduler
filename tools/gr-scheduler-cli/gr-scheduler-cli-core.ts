// File: gr-scheduler-cli-core: Runs the headless GoodRelax Scheduler Relay tools against local GRS JSON.

import { randomUUID } from 'node:crypto'

import commandsSchema from '../../docs/spec/_source/grs-commands.schema.json'
import documentSchema from '../../docs/spec/_source/grs-document.schema.json'
import { documentFaultOf, stampOf } from '../../src/adapter/agent-api-endpoint/agent-api-answers'
import {
  answerRelayedCall,
  installAgentApi,
  type AgentApi,
  type AgentApiWiring,
  type AgentSnapshot,
} from '../../src/adapter/agent-api-endpoint/agent-api-endpoint'
import type { CheckKind, Refusal } from '../../src/adapter/agent-api-endpoint/agent-api-members'
import { checksOfUnreadFile, documentChecksOf } from '../../src/adapter/agent-api-endpoint/task-rows-answer'
import { documentFromJson, extensionOfFormat, jsonFromDocument, writtenVersions } from '../../src/adapter/document-codec/document-codec'
import {
  schemaToolResultOf,
  type SchemaResource,
} from '../../src/adapter/mcp-tool-translator/mcp-protocol-answers'
import relayDescriptions from '../../src/adapter/mcp-tool-translator/mcp-tool-descriptions.json'
import { isPlainRecord, relayedCallOf } from '../../src/adapter/mcp-tool-translator/mcp-tool-translator'
import { DEFAULT_TASK_GROUP_NAME } from '../../src/adapter/screen-renderer/screen-renderer'
import type { Document } from '../../src/entity/document-model/document/document'
import { emptyHistory } from '../../src/entity/document-model/edit-history/edit-history'
import { emptySelection } from '../../src/entity/document-model/selection/selection'
import { asOpenedForTheCheck } from '../../src/framework/single-html-shell/document-open-flow'
import { HISTORY_LIMITS, settingsLimitsOf } from '../../src/framework/single-html-shell/document-write-gate'
import startupTemplateManifest from '../../src/framework/single-html-shell/startup-template-manifest.json'
import { saveNameProblemOf } from '../../src/framework/mcp-relay-server/mcp-relay-server'
import { withLostLeaderLinesRemoved, type InvariantRefusal } from '../../src/use-case/edit-document/edit-document'
import { imageToJsonPromptTextForAgent } from '../../src/use-case/import-schedule-from-image/import-schedule-from-image'
import {
  emptyChangeWatchers,
  notifyChangeWatchers,
} from '../../src/use-case/notify-change-watchers/notify-change-watchers'
import { documentStampedAt } from '../../src/use-case/save-document/save-document'
import { validateImportedDocument } from '../../src/use-case/validate-imported-document/validate-imported-document'
import versionTableJson from '../grs-json-converter/grs-json-versions.json'
// @ts-expect-error -- The JavaScript converter ships without a TypeScript declaration.
import * as versionConverter from '../grs-json-converter/grs-json-versions.mjs'
import { isBeforeRelocation } from '../grs-json-converter/relocate-settings-in-2.mjs'
import { CLI_ARGUMENT_DESCRIPTIONS, CLI_OPTIONS_AND_EXIT_CODES, CLI_PUBLICATION_HELP, CLI_TOOL_DESCRIPTIONS } from './cli-help-text'
import {
  FILE_CHANGED_MESSAGE, FileNotWrittenError, editBackupPathOf, readLocalClockText, type CliIo, type ExportWriteOutcome, type ScheduleFile,
} from './cli-io'
import { changedPartsOf, documentDifferencesOf, type ComparedSchedule } from './document-differences'
import { NotUtf8Error, runNamedFileOperation, utf8TextOf } from './file-messages'
import { CliRefusalError, refusalAnswerOf, type CliRefusal } from './refusals'
import { TOOL_NAME, TOOL_TITLE } from './tool-identity'
import { TOOL_VERSION_LINE } from './tool-version'

export type { CliIo } from './cli-io'

const READ_HOW_TO_CONVERT_SCHEDULE_TO_GRS_JSON = 'readHowToConvertScheduleToGrsJson'

export const HEADLESS_TOOLS = [
  'newestKnownGrsJsonVersion',
  'pageAgentApiVersion',
  'readSchema',
  READ_HOW_TO_CONVERT_SCHEDULE_TO_GRS_JSON,
  'readDocument',
  'readStamp',
  'readSearchRows',
  'readTasks',
  'readTableRows',
  'readDelayDiagnosis',
  'validateDocument',
  'readDocumentDifferences',
  'applyCommands',
  'applyFixProposals',
  'exportJson',
  'exportMspdi',
] as const

interface VersionTable {
  readonly versions: readonly { readonly name: string; readonly value: string }[]
}

interface VersionConverter {
  checkVersionTable(table: unknown): VersionTable
  detectVersion(table: VersionTable, document: unknown):
    | { readonly kind: 'version'; readonly index: number; readonly value: string }
    | { readonly kind: 'unknown' | 'notGrs' }
  newestIndex(table: VersionTable): number
  convertBetween(table: VersionTable, document: unknown, from: number, to: number):
    | { readonly ok: true; readonly doc: unknown; readonly notes: readonly string[] }
    | { readonly ok: false; readonly message: string; readonly fault?: { readonly jsonPointer: string; readonly message: string } }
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
  readonly file: ScheduleFile
  readonly original: string
  readonly document: Document
  readonly versionName: string
  readonly isConverted: boolean
}

interface ScheduleConversion {
  readonly text: string
  readonly notices: readonly string[]
  readonly versionName?: string
  readonly isConverted: boolean
}

interface ScheduleEdit {
  readonly saved: Document
  readonly written: string | null
  readonly changedParts: readonly string[]
}

type FailedDecoding = Extract<ReturnType<typeof documentFromJson>, { readonly ok: false }>
interface TextLayout {
  readonly hasByteOrderMark: boolean
  readonly isMultiline: boolean
  readonly indent: string
  readonly lineEnd: string
  readonly hasFinalLineEnd: boolean
}

type SnapshotTimes = Pick<AgentSnapshot, 'readAt' | 'localReadAt'>

// Spec: IMPS-2263
class UsageError extends Error {
  /** @purity pure */
  constructor(message: string, readonly argumentName?: string) {
    super(message)
  }
}
class RelayCallError extends Error {}
type FileFaults = Pick<FailedDecoding, 'faults'> & Partial<FailedDecoding>

// Why: validateDocument counts the faults of a file, and every other command refuses the file (IMPS-2269).
class FileFaultError extends CliRefusalError {
  /** @purity pure */
  constructor(message: string, readonly reading: FileFaults) {
    const cause = reading.ruleFaults !== undefined
      ? 'scheduleCheckFailed'
      : reading.progressStates === undefined ? 'scheduleSchemaInvalid' : 'scheduleProgressInvalid'
    super({ cause, message, details: { documentFaults: documentFaultsOf(reading) } })
  }
}

const { checkVersionTable, detectVersion, newestIndex, convertBetween, withoutBom } =
  versionConverter as VersionConverter
const VERSIONS = checkVersionTable(versionTableJson)
const GREATEST_KNOWN = startupTemplateManifest.grsJsonVersion
const BEFORE_DOCUMENT = 'beforeDocument'
// Spec: IMPS-2244
// Why: a file of the published shape that lost its taskGroupTree takes this path too, so the reader learns where the tree came from.
const MADE_TREE_NOTE = 'The converter made taskGroupTree from parentTaskGroupId and siblingIndex of the task groups. A task group without parentTaskGroupId is at the top level'
// Spec: FR-390
// Why: GoodRelax Scheduler Command Line Interface alone holds this tool: a page holds one document, and GoodRelax Scheduler Relay reads no file to compare it with.
const DIFFERENCES_TOOL: ToolDefinition = {
  name: 'readDocumentDifferences',
  description: 'Compares an earlier GRS JSON file with the given file and returns the tasks, dependencies, resources assigned to tasks and project fields that differ.\n' +
    'GoodRelax Scheduler Command Line Interface compares only tasks, dependencies, the resources assigned to tasks, and the fields of the project (the status date included). ' +
    'Differences in task groups, calendars, resources, comment boxes, highlight boxes, baseline tasks, the change log, the time zone of the schedule data and the document settings are not returned.\n' +
    'addedTasks and addedDependencies are only in the given file; deletedTasks and deletedDependencies are only in the earlier file. ' +
    'changedTasks and changedDependencies hold one entry for each changed field, with the earlier value (before) and the current value (after); ' +
    'a value that is absent is left out. In changedTasks, field is the key of the task in GRS JSON, or resourceNames for the resources assigned to the task. ' +
    'changedProjectFields holds the changed fields of the project in the same form.\n' +
    'Tasks are matched by uid; dependencies are matched by predecessorUid, successorUid and type, so a dependency with a changed type is one deleted and one added dependency. ' +
    'The dependencies of a deleted task are in deletedDependencies too. ' +
    'Both files are read as GRS opens them, so the order of rows and keys in the file makes no difference; a changed siblingIndex is a difference. Neither file is written.',
  inputSchema: {
    properties: {
      [BEFORE_DOCUMENT]: { type: 'object', description: 'The earlier GRS JSON file: a file path, - for stdin, or inline JSON' },
    },
    required: [BEFORE_DOCUMENT],
  },
}
// Spec: IMPS-2193
const TOOLS: readonly ToolDefinition[] = [...relayDescriptions.tools, DIFFERENCES_TOOL]
const TOOLS_BY_NAME = new Map(TOOLS.map((tool) => [tool.name, tool] as const))
const HEADLESS_NAMES: ReadonlySet<string> = new Set(HEADLESS_TOOLS)
const WRITER_NAME_MAX_LENGTH = documentSchema.$defs.Editor.properties.name.maxLength
const USER_WRITER_NAME = 'user'
// Why: the exchange-format rows (table T-024) that the two exports write, so a saved name carries the extension of its format.
const EXPORT_FORMAT_ROWS: Readonly<Record<string, string>> = { exportJson: 'IO-2', exportMspdi: 'IO-1' }
// Why: the Relay description has no command line, so the CLI adds its own example under it.
const TOOL_EXAMPLES: Readonly<Record<string, readonly string[]>> = {
  readDocument: ['plan.json --taskUids 710 --parts tasks'],
  readTasks: [
    'plan.json --taskUids 710,711 --columnKeys taskName,notes',
    'plan.json --progressStatuses notStarted,inProgress --isDelayedOnly --columnKeys taskName,finish',
  ],
  validateDocument: ['plan.json', 'plan.json --checkKinds schemaViolation,actualDateAfterNow'],
  readDocumentDifferences: ['plan.json --beforeDocument earlier-plan.json'],
  readSchema: ['--part notes', '--part commands --defs createTask,editTask', '--part document --defs Task'],
  applyCommands: ['plan.json --request changes.json --dryRun', 'plan.json --request -'],
}
// Spec: IMPS-2175, FR-012
// Why: the help states the formula in the same sentence as GoodRelax Scheduler Relay's readTasks description (one source, not a copy).
const ACTUAL_TO_PLANNED_DURATION_HELP = (relayDescriptions.tools.find((tool) => tool.name === 'readTasks')?.description ?? '')
  .split('\n').find((line) => line.startsWith('GRS calculates `actualToPlannedDurationPercent`')) ?? ''
const DECIMAL_NUMBER = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/
const NEWER_FORMAT_REASON = 'RS-64'
const MAJOR_VERSION = /^(\d+)\./
const USAGE_ERROR_EXIT_CODE = 2
const STANDARD_INPUT_NAME = 'standard input'
// Spec: IMPS-2263
// Why: the Relay definitions mark no argument as required, because the page refuses a call without the argument.
const REQUIRED_ARGUMENTS: Readonly<Record<string, readonly string[]>> = {
  applyCommands: ['request'],
  applyFixProposals: ['fixProposalKeys'],
  exportJson: ['fileName'],
  exportMspdi: ['fileName'],
  readSchema: ['part'],
  readTableRows: ['table'],
}

const USAGE = `${TOOL_TITLE}\nUsage: ${TOOL_NAME} <tool> [<grs-json-file>] ` +
  '[--<argument> <value>]... [--dryRun] [--writerName NAME]'

const emptyDocument: Document = {
  grsJsonVersion: GREATEST_KNOWN,
  scheduleData: { scheduleDataTimeZone: { utcOffset: '+00:00' } },
}

// Section: Argument validation

/** @purity pure */
function isFileNeeded(member: string): boolean {
  return member !== 'newestKnownGrsJsonVersion' && member !== 'pageAgentApiVersion'
    && member !== 'readSchema' && member !== READ_HOW_TO_CONVERT_SCHEDULE_TO_GRS_JSON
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
function requiredArgumentsOf(tool: ToolDefinition): readonly string[] {
  return [...(tool.inputSchema.required ?? []), ...(REQUIRED_ARGUMENTS[tool.name] ?? [])]
}

/** @purity pure */
function headlessToolOf(name: string): ToolDefinition {
  if (!HEADLESS_NAMES.has(name)) throw new UsageError(TOOLS_BY_NAME.has(name) ? `${name} needs the GRS page` : `unknown tool ${name}`)
  const tool = TOOLS_BY_NAME.get(name)
  if (tool === undefined) throw new Error(`missing Relay tool definition for ${name}`)
  return tool
}

/** @purity pure */
function toolDescriptionOf(tool: ToolDefinition): string {
  return CLI_TOOL_DESCRIPTIONS[tool.name] ?? tool.description
}

/** @purity pure */
function generalHelp(): string {
  const tools = HEADLESS_TOOLS.map((name) => `  ${name}  ${toolDescriptionOf(headlessToolOf(name)).split('\n', 1)[0]}`)
  return [USAGE, '', ...tools, '', ACTUAL_TO_PLANNED_DURATION_HELP, '', ...CLI_PUBLICATION_HELP, '', ...CLI_OPTIONS_AND_EXIT_CODES].join('\n')
}

/** @purity pure */
function toolHelp(tool: ToolDefinition): string {
  const requiredNames = requiredArgumentsOf(tool)
  const file = isFileNeeded(tool.name) ? '<grs-json-file>' : '[<grs-json-file>]'
  const argumentLines = Object.entries(tool.inputSchema.properties).flatMap(
    /** @purity pure */
    ([name, shape]) => {
      if (shape === undefined) return []
      const type = shape.type === 'array' ? `array of ${shape.items?.type ?? 'values'}` : shape.type
      const argumentDescription = CLI_ARGUMENT_DESCRIPTIONS[tool.name]?.[name] ?? shape.description
      const description = argumentDescription === undefined ? '' : `\n    ${argumentDescription}`
      return [`  --${name} (${type}, ${requiredNames.includes(name) ? 'required' : 'optional'})${description}`]
    },
  )
  const fileUsage = tool.name === READ_HOW_TO_CONVERT_SCHEDULE_TO_GRS_JSON ? '' : ` ${file}`
  const argumentsUsage = argumentLines.length === 0 ? '' : ' [--<argument> <value>]...'
  const editOptions = isEditing(tool.name) ? ' [--dryRun] [--writerName NAME]' : ''
  const usage = `Usage: ${TOOL_NAME} ${tool.name}${fileUsage}${argumentsUsage}${editOptions}`
  const examples = TOOL_EXAMPLES[tool.name] ?? []
  const exampleLines = examples.length === 0 ? [] : ['', 'Examples:', ...examples.map((example) => `  ${TOOL_NAME} ${tool.name} ${example}`)]
  return [usage, ...exampleLines, '', toolDescriptionOf(tool), ...(argumentLines.length === 0 ? [] : ['', ...argumentLines])].join('\n')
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
  return { name, kind: 'parsed', value }
}

// Why: one place adds the name of the argument, so each check of a value says only what the value lacks.
/** @purity pure */
function withArgumentName<T>(argumentName: string, read: () => T): T {
  try {
    return read()
  } catch (error) {
    throw error instanceof UsageError ? new UsageError(error.message, argumentName) : error
  }
}

/** @purity pure */
function writerNameOf(text: string | undefined): string {
  if (text === undefined) throw new UsageError('--writerName needs a value')
  // Why: the schema refuses an empty editor name, so the name is refused here, before a file is read.
  if (text === '') throw new UsageError('--writerName needs at least 1 character')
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
  for (const name of requiredArgumentsOf(tool)) {
    if (!names.has(name)) throw new UsageError(`${tool.name} needs --${name}`, name)
  }
  return invocation
}

/** @purity pure */
function invocationOf(tool: ToolDefinition, args: readonly string[]): Invocation {
  const filePath = args[0]?.startsWith('--') === false ? args[0] : undefined
  if (filePath !== undefined && tool.name === READ_HOW_TO_CONVERT_SCHEDULE_TO_GRS_JSON) {
    throw new UsageError(`unexpected argument ${filePath}`)
  }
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
      writerName = withArgumentName(name, () => writerNameOf(text))
    } else {
      cliArguments.push(withArgumentName(name, () => cliArgumentOf(tool, name, text)))
    }
  }
  return validatedInvocation({ member: tool.name, filePath, cliArguments, isDryRun, writerName }, tool)
}

// Spec: IMPS-2269
// Trap: the message of the converter quotes values of the schedule, so only the fault without a value goes on.
/** @purity pure */
function conversionFaultErrorOf(givenName: string, fault = { jsonPointer: '', message: 'The converter stopped on an unexpected value.' }): FileFaultError {
  const message = `GoodRelax Scheduler Command Line Interface cannot convert ${givenName} to GRS JSON ${GREATEST_KNOWN}. ${fault.message}`
  return new FileFaultError(message, { faults: [{ at: fault.jsonPointer, what: fault.message }] })
}

// Spec: IMPS-2244
/** @purity pure */
function scheduleConversionOf(text: string, givenName: string): ScheduleConversion {
  let parsed: unknown
  try {
    parsed = JSON.parse(withoutBom(text))
  } catch {
    return { text, notices: [], isConverted: false }
  }

  const hasDeclaredVersion = isPlainRecord(parsed) && Object.hasOwn(parsed, 'grsJsonVersion')
  const declaredVersion = isPlainRecord(parsed) && hasDeclaredVersion ? parsed['grsJsonVersion'] : undefined
  // Trap: a legacy key alongside grsJsonVersion can send a newer file through an older conversion.
  const detected = detectVersion(VERSIONS, hasDeclaredVersion ? { grsJsonVersion: declaredVersion } : parsed)
  const versionName = typeof declaredVersion === 'string' ? declaredVersion
    : detected.kind === 'version' ? VERSIONS.versions[detected.index]?.name : undefined
  const sourceVersion = versionName === undefined ? {} : { versionName }
  const newest = newestIndex(VERSIONS)
  const target = VERSIONS.versions[newest]!.value
  // Why: a GRS from before the release wrote the same version with the places of another shape; a greater version is refused as too new.
  const isOldShape = declaredVersion === target && isBeforeRelocation(parsed)
  if (detected.kind !== 'version' || (detected.index >= newest && !isOldShape)) return { text, notices: [], ...sourceVersion, isConverted: false }
  const converted = convertBetween(VERSIONS, parsed, detected.index, newest)
  if (!converted.ok) throw conversionFaultErrorOf(givenName, converted.fault)
  const source = isOldShape ? `${detected.value} without taskGroupTree` : detected.value
  return {
    text: JSON.stringify(converted.doc),
    notices: [...(isOldShape ? [MADE_TREE_NOTE] : []), ...converted.notes].map((note) => `converted ${source} -> ${target}: ${note}`),
    ...sourceVersion,
    isConverted: true,
  }
}

// Spec: IMPS-2269
/** @purity pure */
function documentFaultsOf(reading: FileFaults): NonNullable<Refusal['documentFaults']> {
  if (reading.ruleFaults !== undefined) return reading.ruleFaults.map(documentFaultOf)
  const reason = reading.progressStates === undefined ? 'schemaViolation' : 'documentInvalid'
  return reading.faults.map(({ at, what }) => ({ jsonPointer: at, reason, message: what }))
}

/** @purity pure */
function misfitTextOf(subject: string, reading: FileFaults): string {
  if (reading.ruleFaults !== undefined) return `${subject} holds a taskGroupTree or taskGroupDisplaySettings that does not match taskGroups, or a taskGroupTree that is too deep`
  return reading.progressStates === undefined
    ? `${subject} does not fit the GRS JSON Schema`
    : `${subject} holds a task whose actual and suspension keys do not go together`
}

// Spec: IMPS-2269
/** @purity pure */
function newerFormatRefusalOf(givenName: string, faults: FailedDecoding['faults']): CliRefusal {
  const documentFaults = faults.map(({ at, what }) => ({ jsonPointer: at, reason: 'grsJsonVersionTooNew' as const, message: what }))
  return {
    cause: 'scheduleVersionTooNew',
    message: `GoodRelax Scheduler Command Line Interface cannot open ${givenName}: the file is in a newer format than GRS JSON ${GREATEST_KNOWN}, the newest version that GoodRelax Scheduler Command Line Interface knows.`,
    details: { newestKnownGrsJsonVersion: GREATEST_KNOWN, ...(documentFaults.length === 0 ? {} : { documentFaults }) },
  }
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
function scheduleOfJson(text: string): ComparedSchedule {
  const parsed: unknown = JSON.parse(withoutBom(text))
  // Why: an alpha file holds its rows under schedule, not scheduleData; reading only one would show every task as added.
  const holder = isPlainRecord(parsed) ? parsed['scheduleData'] ?? parsed['schedule'] : undefined
  return isPlainRecord(holder) ? holder : {}
}

// Spec: IMPS-2170, IMPS-2435
// Why: a file holds the order of sibling tasks as the order of its list, so only a document read back names a changed place as siblingIndex.
/** @purity pure */
function scheduleReadBackOf(document: Document): ComparedSchedule {
  const reading = documentFromJson(jsonFromDocument(document), GREATEST_KNOWN)
  return reading.ok ? reading.document.scheduleData : document.scheduleData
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

/** @purity pure */
function withoutWriterBuiltAt(document: Document): Document {
  const { writerBuiltAt: _writerBuiltAt, ...schedule } = document
  return schedule
}

/** @purity pure */
function unstampedTextOf(document: Document): string {
  const { documentStamp: _documentStamp, ...unstamped } = document
  return jsonFromDocument(unstamped)
}

// Spec: IMPS-2242, FR-023
// Why: the checks run on the document as GRS opens the text, so GoodRelax Scheduler Command Line Interface writes no file that GRS then refuses.
/** @purity pure */
function editedScheduleRefusalOf(text: string, stamp: ReturnType<typeof stampOf>): CliRefusal | undefined {
  const reading = documentFromJson(text, GREATEST_KNOWN)
  if (!reading.ok) {
    return {
      cause: 'editedScheduleInvalid',
      message: `GoodRelax Scheduler Command Line Interface did not write the file: ${misfitTextOf('the edited schedule', reading)}.`,
      details: { stamp, documentFaults: documentFaultsOf(reading) },
    }
  }
  const documentFaults = openingFaultsOf(reading.document, Buffer.byteLength(text))
  if (documentFaults.length === 0) return undefined
  return {
    cause: 'editedScheduleInvalid',
    message: 'GoodRelax Scheduler Command Line Interface did not write the file: GRS cannot open the edited schedule. documentFaults lists the values to correct.',
    details: { stamp, documentFaults },
  }
}

// Spec: FR-023
/** @purity pure */
function openingFaultsOf(document: Document, byteLength: number): NonNullable<Refusal['documentFaults']> {
  const verdict = validateImportedDocument({
    document: asOpenedForTheCheck(withLostLeaderLinesRemoved(document).document), fileFormat: 'grsJson', byteLength, emptyRowTaskUids: [],
  })
  return verdict.ok ? [] : verdict.refusals.map((one) => documentFaultOf(one as InvariantRefusal))
}

// Spec: IMPS-2269, SCN-509
// Why: judged only after a failed call, so readTasks and validateDocument still answer a schedule that the page would refuse to open.
/** @purity pure */
function failedCallErrorOf(error: unknown, member: string, schedule: OpenedSchedule | undefined): unknown {
  if (schedule === undefined || !(error instanceof RelayCallError)) return error
  const documentFaults = openingFaultsOf(schedule.document, Buffer.byteLength(schedule.original))
  if (documentFaults.length === 0) return error
  const message = `GoodRelax Scheduler Command Line Interface cannot answer ${member}: GRS cannot open the schedule. documentFaults lists the values to correct.`
  return new CliRefusalError({ cause: 'scheduleCheckFailed', message, details: { stamp: stampOf(schedule.document), documentFaults } })
}

// Section: External reads

/** @purity semi-pure-mutable */
function readSnapshotTimes(now: Date): SnapshotTimes {
  return {
    readAt: now.toISOString().replace(/\.\d{3}Z$/, 'Z'),
    localReadAt: readLocalClockText(now),
  }
}

// Section: Invocation and publication

// Spec: IMPS-2267, IMPS-2269
/** @purity non-pure */
function readScheduleText(givenName: string, read: () => string): string {
  try {
    return read()
  } catch (error) {
    const cause = error instanceof NotUtf8Error ? `${givenName} is not UTF-8 text` : error instanceof Error ? error.message : String(error)
    throw new CliRefusalError({ cause: 'scheduleUnreadable', message: `GoodRelax Scheduler Command Line Interface cannot read a schedule: ${cause}.` })
  }
}

// Spec: IMPS-2269
// Trap: the error of JSON.parse quotes the text, and a refusal holds no content of the schedule.
/** @purity pure */
function scheduleJsonOf(givenName: string, text: string): unknown {
  try {
    return JSON.parse(withoutBom(text))
  } catch {
    const what = text.trim() === '' ? 'empty' : 'not JSON'
    throw new CliRefusalError({ cause: 'scheduleUnreadable', message: `GoodRelax Scheduler Command Line Interface cannot read a schedule: ${givenName} is ${what}.` })
  }
}

/** @purity non-pure */
function readArgumentText(argument: Exclude<CliArgument, { readonly kind: 'parsed' }>, io: CliIo): string {
  return argument.kind === 'stdin' ? io.readStdin() : runNamedFileOperation(argument.path, [], () => io.readFile(argument.path))
}

// Spec: IMPS-2263, IMPS-2267
/** @purity non-pure */
function readArgumentValue(argument: CliArgument, io: CliIo): unknown {
  if (argument.kind === 'parsed') return argument.value
  const givenName = argument.kind === 'stdin' ? STANDARD_INPUT_NAME : argument.path
  // Why: beforeDocument names a schedule file, so its unreadable text gives the reason of an unreadable schedule.
  if (argument.name === BEFORE_DOCUMENT) {
    return scheduleJsonOf(givenName, readScheduleText(givenName, () => readArgumentText(argument, io)))
  }
  return withArgumentName(argument.name, /** @purity non-pure */ () => {
    try {
      return argumentObjectOf(readArgumentText(argument, io), `--${argument.name}`)
    } catch (error) {
      if (error instanceof UsageError) throw error
      const cause = error instanceof NotUtf8Error ? `${givenName} is not UTF-8 text` : error instanceof Error ? error.message : String(error)
      throw new UsageError(`cannot read --${argument.name}: ${cause}`)
    }
  })
}

/** @purity non-pure */
function readArguments(cliArguments: readonly CliArgument[], io: CliIo): Record<string, unknown> {
  return Object.fromEntries(cliArguments.map((argument) => [argument.name, readArgumentValue(argument, io)]))
}

// Spec: IMPS-2244
/** @purity non-pure */
function openDocument(original: string, givenName: string, io: CliIo): Pick<OpenedSchedule, 'document' | 'versionName' | 'isConverted'> {
  const { text, notices, versionName, isConverted } = scheduleConversionOf(original, givenName)
  const reading = documentFromJson(text, GREATEST_KNOWN)
  if (!reading.ok && reading.reason === NEWER_FORMAT_REASON) throw new CliRefusalError(newerFormatRefusalOf(givenName, reading.faults))
  for (const notice of notices) io.writeStderr(notice)
  if (!reading.ok) {
    const message = `GoodRelax Scheduler Command Line Interface cannot open ${givenName}: ${misfitTextOf('the content', reading)}. documentFaults lists the values to correct.`
    throw new FileFaultError(message, reading)
  }
  // Trap: the codec can open a newer minor or patch version when every field is understood.
  if (reading.formatVersion === 'newerThanKnown') throw new CliRefusalError(newerFormatRefusalOf(givenName, []))
  return { document: reading.document, versionName: versionName ?? reading.document.grsJsonVersion, isConverted }
}

// Consistency: A single open schedule descriptor supplies the bytes, identity, and metadata.
/** @purity non-pure */
function readScheduleFile(givenName: string, io: CliIo): OpenedSchedule {
  let file: ScheduleFile | undefined
  const original = readScheduleText(givenName, /** @purity non-pure */ () => {
    const path = runNamedFileOperation(givenName, [], () => io.resolveFilePath(givenName))
    file = { path, givenName, snapshot: runNamedFileOperation(givenName, [path], () => io.readScheduleSnapshot(path)) }
    return utf8TextOf(file.snapshot.bytes)
  })
  scheduleJsonOf(givenName, original)
  return { file: file!, original, ...openDocument(original, givenName, io) }
}

/** @purity non-pure */
function createAgentApiWiring(document: Document, writerName: string, times: SnapshotTimes): AgentApiWiring {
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
function exitCodeOf(answer: unknown, io: CliIo): number {
  if (!isRefused(answer)) return 0
  const { message } = (answer as { readonly refusal: { readonly message: string } }).refusal
  io.writeStderr(`refused: ${message}`)
  return 1
}

/** @purity non-pure */
function printAnswer(answer: unknown, io: CliIo): number {
  io.writeStdout(JSON.stringify(answer, null, 2) ?? 'null')
  return exitCodeOf(answer, io)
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
  const exitCode = exitCodeOf(answer.structuredContent, io)
  return answer.isError === true ? 1 : exitCode
}

/** @purity non-pure */
function printRefusal(refusal: CliRefusal, member: string, io: CliIo): number {
  return printAnswer(refusalAnswerOf(refusal, member), io)
}

// Spec: IMPS-2263
/** @purity non-pure */
function printUsageError({ message, argumentName }: UsageError, member: string | undefined, io: CliIo): number {
  if (member !== undefined && HEADLESS_NAMES.has(member)) {
    const details = argumentName === undefined ? {} : { jsonPointer: `/${argumentName}` }
    io.writeStdout(JSON.stringify(refusalAnswerOf({ cause: 'argumentMalformed', message, details }, member), null, 2))
  }
  io.writeStderr(`${TOOL_NAME}: ${message}\n${USAGE}`)
  return USAGE_ERROR_EXIT_CODE
}

// Spec: IMPS-2269
/** @purity non-pure */
function runScheduleWrite<T>(write: () => T): T {
  try {
    return write()
  } catch (error) {
    if (!(error instanceof FileNotWrittenError)) throw error
    throw new CliRefusalError({ cause: 'fileNotWritten', message: error.message, details: { saveFolderPath: error.folderPath } })
  }
}

/** @purity non-pure */
function printKeptFileWarning(keptFileName: string, io: CliIo): void {
  io.writeStderr(`warning: ${keptFileName} was left in place`)
}

/** @purity pure */
function exportRefusalOf(
  outcome: Exclude<ExportWriteOutcome, { readonly kind: 'published' | 'publishedWithKeptBackup' }>,
  fileName: string,
): CliRefusal {
  switch (outcome.kind) {
    case 'destinationOutsideDirectory':
      return { cause: 'exportNameRefused', message: `fileName ${fileName} leads out of the current directory`, details: { fileName } }
    case 'sourceAlias':
      return { cause: 'exportNameRefused', message: 'fileName must not name the file being read', details: { fileName } }
    case 'destinationNotFile':
      return { cause: 'exportNameRefused', message: `fileName ${fileName} names a folder or a link, not a file`, details: { fileName } }
    case 'sourceChanged':
      return { cause: 'scheduleChanged', message: 'the file changed while exporting' }
    case 'sourceUnreadable':
      return { cause: 'scheduleUnreadable', message: outcome.message }
    case 'fileExists':
      return { cause: 'exportExists', message: `${outcome.path} already exists. Ask the person whether to replace the file, then call again with canOverwrite true; the old file is kept in the same folder with -auto-bak added to the name (for example plan-auto-bak.json).`, details: { existingFilePath: outcome.path } }
  }
}

// Spec: AG-12, FR-398, IMPS-2255, IMPS-2256, IMPS-2257, IMPS-2259
/** @purity non-pure */
async function saveExport(
  member: string,
  api: AgentApi,
  params: Record<string, unknown>,
  source: ScheduleFile,
  io: CliIo,
): Promise<number> {
  const fileName = params['fileName']
  if (typeof fileName !== 'string') throw new Error('--fileName needs a value')
  const nameProblem = saveNameProblemOf(fileName, extensionOfFormat(EXPORT_FORMAT_ROWS[member] ?? ''))
  if (nameProblem !== null) {
    const message = nameProblem.replace('the save folder', 'the current directory')
    return printRefusal({ cause: 'exportNameRefused', message, details: { fileName } }, member, io)
  }
  const answer = await callRelay(api, member)
  if (isRefused(answer)) return printAnswer(answer, io)
  const content = exportTextOf(answer)
  const publication = runScheduleWrite(() => io.writeExport(fileName, content, params['canOverwrite'] === true, source))
  for (const keptFileName of publication.keptFileNames ?? []) printKeptFileWarning(keptFileName, io)
  if (publication.kind !== 'published' && publication.kind !== 'publishedWithKeptBackup') {
    const exitCode = printRefusal(exportRefusalOf(publication, fileName), member, io)
    if ('recoveryMessage' in publication) io.writeStderr(`warning: ${publication.recoveryMessage}`)
    return exitCode
  }
  const exitCode = printAnswer({
    isAccepted: true,
    savedFilePath: publication.path,
    savedFileBytes: Buffer.byteLength(content),
    backupFilePath: publication.backupPath,
  }, io)
  if (publication.kind === 'publishedWithKeptBackup') printKeptFileWarning(publication.keptBackupName, io)
  return exitCode
}

/** @purity pure */
function dryRunParamsOf(
  member: string,
  params: Record<string, unknown>,
  expectedStamp: ReturnType<typeof stampOf>,
): Record<string, unknown> {
  if (member === 'applyFixProposals' && !Object.hasOwn(params, 'expectedStamp')) return { ...params, expectedStamp }
  const request = params['request']
  if (member === 'applyCommands' && isPlainRecord(request) && !Object.hasOwn(request, 'expectedStamp')) {
    return { ...params, request: { ...request, expectedStamp } }
  }
  return params
}

/** @purity pure */
function versionChangeOf(before: string): { readonly before: string; readonly after: string } | undefined {
  return before === GREATEST_KNOWN ? undefined : { before, after: GREATEST_KNOWN }
}

// Spec: IMPS-2244, IMPS-2252
// Why: an alpha or early beta file holds no grsJsonVersion, so its version name holds no major number.
/** @purity pure */
function isOlderMajor(versionName: string): boolean {
  const major = MAJOR_VERSION.exec(versionName)?.[1]
  return major === undefined || Number(major) < Number(MAJOR_VERSION.exec(GREATEST_KNOWN)?.[1])
}

// Spec: IMPS-2244
// Why: a GRS opens a newer minor version when the GRS can read every column (IMPS-1008), so only a new major version warns.
/** @purity pure */
function upgradeLineOf(givenName: string, before: string): string {
  const line = `GoodRelax Scheduler Command Line Interface saves ${givenName} as GRS JSON ${GREATEST_KNOWN}`
  if (!isOlderMajor(before)) return `${line}.`
  // Why: a file from before GRS JSON 1.0.0 holds no version number, so one sentence covers every older format.
  const previousMajor = Number(MAJOR_VERSION.exec(GREATEST_KNOWN)?.[1]) - 1
  return `${line}; a GRS that knows only GRS JSON ${previousMajor}.x or an older format cannot open the file.`
}

// Spec: FR-101, IMPS-2247, IMPS-2248, IMPS-2249, IMPS-2251
/** @purity pure */
function scheduleEditOf(schedule: OpenedSchedule, edited: Document, savedAt: string | null): ScheduleEdit {
  if (unstampedTextOf(schedule.document) === unstampedTextOf(edited)) {
    return { saved: schedule.document, written: null, changedParts: [] }
  }
  const withoutBuild = withoutWriterBuiltAt(edited)
  const saved = savedAt === null ? withoutBuild : documentStampedAt(withoutBuild, savedAt)
  const encoded = jsonFromDocument(saved, writtenVersions(GREATEST_KNOWN, null))
  const written = textInLayout(encoded, layoutOf(schedule.original))
  const before: unknown = JSON.parse(withoutBom(schedule.original))
  return { saved, written, changedParts: changedPartsOf(before, JSON.parse(encoded)) }
}

// Spec: IMPS-2241
/** @purity non-pure */
function printDryRun(schedule: OpenedSchedule, answer: unknown, edit: ScheduleEdit | null, io: CliIo): number {
  const opened = scheduleReadBackOf(schedule.document)
  const edited = edit === null || edit.written === null ? opened : scheduleReadBackOf(edit.saved)
  const differences = documentDifferencesOf(opened, edited)
  // Trap: an older file names its resources and assignments otherwise, so only the task rows are compared here.
  const original = scheduleOfJson(schedule.original)
  // Why: a file without siblingIndex gives the place by the order of its list, so the index GRS reads from the order is no change.
  const changedTasksOnOpen = documentDifferencesOf({ tasks: original.tasks }, { tasks: opened.tasks }).changedTasks
    .filter(({ field, before }) => field !== 'siblingIndex' || before !== undefined)
  const grsJsonVersion = versionChangeOf(schedule.versionName)
  io.writeStdout(JSON.stringify({
    outcome: answer,
    expectedStamp: stampOf(schedule.document),
    ...differences,
    changedTasksOnOpen,
    changedParts: edit?.changedParts ?? [],
    ...(grsJsonVersion === undefined ? {} : { grsJsonVersion }),
  }, null, 2))
  return exitCodeOf(answer, io)
}

// Spec: IMPS-2254
// Why: the codec refuses every other major version, so a backup from before a conversion never counts as current.
/** @purity pure */
function isCurrentFormat(bytes: Buffer): boolean {
  try {
    return documentFromJson(utf8TextOf(bytes), GREATEST_KNOWN).ok
  } catch {
    return false
  }
}

// Spec: IMPS-2254
/** @purity non-pure */
function deleteOldAutoBackups(file: ScheduleFile, io: CliIo): void {
  const { deletedNames, undeletedNames } = io.deleteOldAutoBackups(file, isCurrentFormat)
  for (const name of deletedNames) io.writeStderr(`GoodRelax Scheduler Command Line Interface deleted ${name}, a dated backup older than 30 days.`)
  for (const name of undeletedNames) io.writeStderr(`warning: GoodRelax Scheduler Command Line Interface could not delete ${name}, a dated backup older than 30 days`)
}

// Spec: IMPS-2253
// Why: GoodRelax Scheduler Command Line Interface has no undoEdit, and the next edit replaces the plain backup.
/** @purity pure */
function hasDeletion(before: Document, after: Document): boolean {
  const taskUids = new Set((after.scheduleData.tasks ?? []).map((task) => task.uid))
  const taskGroupIds = new Set((after.scheduleData.taskGroups ?? []).map((taskGroup) => taskGroup.id))
  return (before.scheduleData.tasks ?? []).some((task) => !taskUids.has(task.uid))
    || (before.scheduleData.taskGroups ?? []).some((taskGroup) => !taskGroupIds.has(taskGroup.id))
}

// Spec: IMPS-2243, IMPS-2244, IMPS-2245, IMPS-2252, IMPS-2253
/** @purity non-pure */
function saveScheduleEdit(
  schedule: OpenedSchedule,
  edit: ScheduleEdit,
  answer: Record<string, unknown>,
  member: string,
  io: CliIo,
): number {
  const { file } = schedule
  const grsJsonVersion = versionChangeOf(schedule.versionName)
  const isDatedBackupNeeded = schedule.isConverted || hasDeletion(schedule.document, edit.saved)
  const backupKind = isDatedBackupNeeded ? 'withDatedBackup' : 'ordinary'
  const { written } = edit
  const publication = written === null ? undefined : runScheduleWrite(() => io.writeFileIfUnchanged(file, written, backupKind))
  for (const keptFileName of publication?.keptFileNames ?? []) printKeptFileWarning(keptFileName, io)
  if (publication?.kind === 'fileChanged') {
    const exitCode = printRefusal({ cause: 'scheduleChanged', message: publication.message ?? FILE_CHANGED_MESSAGE }, member, io)
    if (publication.recoveryMessage !== undefined) io.writeStderr(`warning: ${publication.recoveryMessage}`)
    if (publication.autoBackupName !== undefined) {
      io.writeStderr(`GoodRelax Scheduler Command Line Interface keeps the content that GoodRelax Scheduler Command Line Interface read from ${file.givenName} at ${publication.autoBackupName}.`)
    }
    return exitCode
  }

  const keptBackupName = publication?.kind === 'publishedWithKeptBackup' ? publication.keptBackupName : undefined
  if (publication !== undefined && grsJsonVersion !== undefined) io.writeStderr(upgradeLineOf(file.givenName, grsJsonVersion.before))
  if (publication?.autoBackupName !== undefined) {
    io.writeStderr(`GoodRelax Scheduler Command Line Interface keeps the content of ${file.givenName} before the edit at ${publication.autoBackupName}.`)
  }
  if (publication !== undefined) deleteOldAutoBackups(file, io)
  const exitCode = printAnswer({
    ...answer,
    stamp: stampOf(edit.saved),
    changedParts: edit.changedParts,
    ...(grsJsonVersion === undefined ? {} : { grsJsonVersion }),
    ...(publication === undefined ? {} : { backupFilePath: editBackupPathOf(file.path, publication.autoBackupName) }),
  }, io)
  if (keptBackupName !== undefined) {
    printKeptFileWarning(keptBackupName, io)
  }
  return exitCode
}

// Spec: FR-397, IMPS-2240, IMPS-2241, IMPS-2242
/** @purity non-pure */
async function applyScheduleEdit(
  invocation: Invocation,
  schedule: OpenedSchedule,
  params: Record<string, unknown>,
  io: CliIo,
): Promise<number> {
  const { document } = schedule
  const { member, isDryRun, writerName } = invocation
  const expectedStamp = stampOf(document)
  // Trap: the Agent API reports a missing stamp as a stale stamp.
  if (!isDryRun && member === 'applyFixProposals' && params['expectedStamp'] === undefined) {
    const message = 'applyFixProposals needs expectedStamp. readStamp and --dryRun return the stamp of the file.'
    return printRefusal({ cause: 'stampMissing', message, details: { jsonPointer: '/expectedStamp', stamp: expectedStamp } }, member, io)
  }
  // Trap: the holder must carry the template stamp handed out for an unstamped file.
  const editable = document.documentStamp === undefined ? { ...document, documentStamp: expectedStamp } : document
  // Consistency: One clock reading supplies both the edit time and the save time.
  const times = readSnapshotTimes(io.readCurrentTime())
  const wiring = createAgentApiWiring(editable, writerName, times)
  const relayParams = isDryRun ? dryRunParamsOf(member, params, expectedStamp) : params
  const answer = await callRelay(installAgentApi(wiring), member, relayParams).catch(/** @purity pure */ (error: unknown) => {
    const failure = failedCallErrorOf(error, member, schedule)
    // Why: a dry run reports a refusal as its outcome (IMPS-2241).
    if (isDryRun && failure instanceof CliRefusalError) return refusalAnswerOf(failure.refusal, member)
    throw failure
  })
  const isAccepted = isPlainRecord(answer) && answer['isAccepted'] === true
  const edit = isAccepted ? scheduleEditOf(schedule, wiring.holder.read().document, isDryRun ? null : times.readAt) : null
  const refusal = typeof edit?.written === 'string' ? editedScheduleRefusalOf(edit.written, expectedStamp) : undefined
  if (refusal !== undefined && isDryRun) return printDryRun(schedule, refusalAnswerOf(refusal, member), null, io)
  if (refusal !== undefined) return printRefusal(refusal, member, io)
  if (isDryRun) return printDryRun(schedule, answer, edit, io)
  if (edit === null || !isPlainRecord(answer)) return printAnswer(answer, io)
  return saveScheduleEdit(schedule, edit, answer, member, io)
}

// Spec: FR-390, IMPS-2170, IMPS-2173, IMPS-2174
/** @purity non-pure */
function printDifferences(params: Record<string, unknown>, current: OpenedSchedule, io: CliIo): number {
  const before = openDocument(JSON.stringify(params[BEFORE_DOCUMENT]), BEFORE_DOCUMENT, io).document
  // Why: both sides pass the same write, so a default or an order that only one file spells out is no difference.
  return printAnswer(documentDifferencesOf(scheduleReadBackOf(before), scheduleReadBackOf(current.document)), io)
}

// Spec: FR-389, IMPS-2163, IMPS-2168, IMPS-2177
// Why: a file that cannot be opened is the finding itself, so the check answers it instead of refusing.
/** @purity non-pure */
function printUnreadFileChecks(reading: FileFaults, params: Record<string, unknown>, io: CliIo): number {
  const checkKinds = params['checkKinds'] as readonly CheckKind[] | undefined
  if (reading.ruleFaults !== undefined) {
    for (const { at, what } of reading.ruleFaults) io.writeStderr(`${at} ${what}`)
    const ruleFaultCount = reading.ruleFaults.length
    const checks = reading.document == null
      ? checksOfUnreadFile(ruleFaultCount, checkKinds, 'documentInvalid')
      : documentChecksOf(reading.document, checkKinds, readSnapshotTimes(io.readCurrentTime()).readAt, { ruleFaultCount })
    return printAnswer({ isAccepted: true, checks }, io)
  }
  const { schemaFaults = reading.faults, document = null, taskUids = [] } = reading.progressStates ?? {}
  for (const { at, what } of document === null ? schemaFaults : reading.faults) io.writeStderr(at === '' ? what : `${at} ${what}`)
  const checks = document === null
    ? checksOfUnreadFile(schemaFaults.length, checkKinds)
    : documentChecksOf(document, checkKinds, readSnapshotTimes(io.readCurrentTime()).readAt, { unmatchedTaskUids: taskUids })
  return printAnswer({ isAccepted: true, checks }, io)
}

/** @purity non-pure */
function readCheckedFile(path: string, io: CliIo): OpenedSchedule | FileFaults {
  try {
    return readScheduleFile(path, io)
  } catch (error) {
    if (error instanceof FileFaultError) return error.reading
    throw error
  }
}

// Spec: IMPS-2186, IMPS-2187, IMPS-2262
/** @purity non-pure */
async function runInvocation(invocation: Invocation, io: CliIo): Promise<number> {
  const { member, filePath, writerName } = invocation
  if (member === READ_HOW_TO_CONVERT_SCHEDULE_TO_GRS_JSON) {
    io.writeStdout(imageToJsonPromptTextForAgent('cli'))
    return 0
  }
  const params = readArguments(invocation.cliArguments, io)
  if (member === 'validateDocument' && filePath !== undefined) {
    const checked = readCheckedFile(filePath, io)
    if ('faults' in checked) return printUnreadFileChecks(checked, params, io)
    const checkedApi = installAgentApi(createAgentApiWiring(checked.document, writerName, readSnapshotTimes(io.readCurrentTime())))
    return printAnswer(await callRelay(checkedApi, member, params), io)
  }
  const schedule = filePath === undefined ? undefined : readScheduleFile(filePath, io)
  if (schedule !== undefined && member === DIFFERENCES_TOOL.name) return printDifferences(params, schedule, io)
  if (member === 'readSchema') return printSchema(params, io)
  if (schedule !== undefined && isEditing(member)) return applyScheduleEdit(invocation, schedule, params, io)

  const document = schedule?.document ?? emptyDocument
  const exportDocument = member === 'exportJson' ? withoutWriterBuiltAt(document) : document
  const api = installAgentApi(createAgentApiWiring(exportDocument, writerName, readSnapshotTimes(io.readCurrentTime())))
  try {
    if (isExporting(member) && schedule !== undefined) return await saveExport(member, api, params, schedule.file, io)
    return printAnswer(await callRelay(api, member, params), io)
  } catch (error) {
    throw failedCallErrorOf(error, member, schedule)
  }
}

// Spec: FR-399, IMPS-2263, IMPS-2264, IMPS-2265, IMPS-2266, IMPS-2268
/** @purity non-pure */
export async function main(args: readonly string[], io: CliIo): Promise<number> {
  const [name, ...rest] = args
  try {
    if (name === '--version' && rest.length === 0) {
      io.writeStdout(TOOL_VERSION_LINE)
      return 0
    }
    if (name === undefined) throw new UsageError('the name of a tool is needed')
    if (name === '--help' && rest.length === 0) {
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
    if (error instanceof UsageError) return printUsageError(error, name, io)
    if (error instanceof CliRefusalError) return printRefusal(error.refusal, name ?? '', io)
    const message = error instanceof Error ? error.message : String(error)
    io.writeStderr(error instanceof RelayCallError ? message : `refused: ${message}`)
    return 1
  }
}
