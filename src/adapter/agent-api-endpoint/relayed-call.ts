// File: AgentApiEndpoint: hands a call the relay carried to the member of the same name and answers it.
// @unit      UF-185   (docs/spec/05-07-design.md, table T-075)
// @component AgentApiEndpoint, layer Adapter (table T-062)
// @purity    non-pure
// Generated region: RelayedParams and MEMBER_PARAMETERS from docs/spec/_source/agent-api-members.json
// (table T-107). Do not edit by hand; npm run gen.

import {
  messageOf,
  type AgentApi,
  type DelayDiagnosisPartName,
  type DocumentPartName,
  type ExportOutcome,
  type ImportSource,
  type TableWindowName,
  type WriteRequest,
} from './agent-api-members'

type DocumentStamp = WriteRequest['expectedStamp']

// <generated -- do not edit by hand>
// From docs/spec/_source/agent-api-members.json (table T-107).
// Spec: T-107, AG-12
export interface RelayedParams {
  pageAgentApiVersion: {}
  newestKnownGrsJsonVersion: {}
  readDocument: { includesPassthrough: boolean; taskUids: readonly number[]; parts: readonly DocumentPartName[] }
  readStamp: {}
  readSelection: {}
  readSearchRows: { word: string; followsScreenFiltersAndSort: boolean; offset: number; limit: number }
  readTableRows: { table: 'delayDiagnosisReport' | 'resourceList' | 'fixProposals' | 'fixLog'; word: string; followsScreenFiltersAndSort: boolean; offset: number; limit: number }
  readDrawnTasks: {}
  readDelayDiagnosis: { parts: readonly DelayDiagnosisPartName[]; limit: number }
  applyCommands: { request: WriteRequest }
  importDocument: { source: ImportSource }
  requestOpenFile: {}
  applyFixProposals: { expectedStamp: DocumentStamp; fixProposalKeys: readonly string[] }
  undoEdit: { expectedStamp: DocumentStamp }
  redoEdit: { expectedStamp: DocumentStamp }
  // Why: the relay reads fileName, canOverwrite itself; the page takes no argument.
  exportJson: {}
  // Why: the relay reads fileName, canOverwrite itself; the page takes no argument.
  exportMspdi: {}
  // Why: the relay reads fileName, canOverwrite itself; the page takes no argument.
  exportSvg: {}
  // Why: the relay reads fileName, canOverwrite itself; the page takes no argument.
  exportPng: {}
  // Why: the relay reads fileName, canOverwrite itself; the page takes no argument.
  exportEmbeddedHtml: {}
  // Why: the relay reads fileName, canOverwrite itself; the page takes no argument.
  exportFixLogTsv: {}
  focusTask: { taskUid: number }
  showOnlyTasks: { taskUids: readonly number[] }
  runDelayDiagnosis: {}
  closeWindow: { tableWindow: TableWindowName }
  closePropertiesPanel: {}
  // Why: the relay reads waitMilliseconds itself; the page only subscribes.
  watchChanges: {}
}

// Why: only members with arguments, in their argument order.
const MEMBER_PARAMETERS = {
  readDocument: ['includesPassthrough', 'taskUids', 'parts'],
  readSearchRows: ['word', 'followsScreenFiltersAndSort', 'offset', 'limit'],
  readTableRows: ['table', 'word', 'followsScreenFiltersAndSort', 'offset', 'limit'],
  readDelayDiagnosis: ['parts', 'limit'],
  applyCommands: ['request'],
  importDocument: ['source'],
  applyFixProposals: ['expectedStamp', 'fixProposalKeys'],
  undoEdit: ['expectedStamp'],
  redoEdit: ['expectedStamp'],
  focusTask: ['taskUid'],
  showOnlyTasks: ['taskUids'],
  closeWindow: ['tableWindow'],
} as const satisfies { readonly [K in ParameterizedMember]: readonly (keyof RelayedParams[K])[] }
// </generated>

export type RelayedCall = {
  [K in keyof AgentApi]: { readonly member: K; readonly params: RelayedParams[K] }
}[keyof AgentApi]

export type RelayedAnswer =
  | { readonly result: unknown }
  | { readonly error: { readonly code: number; readonly message: string } }

type ParameterizedMember = {
  [K in keyof AgentApi]: keyof RelayedParams[K] extends never ? never : K
}[keyof AgentApi]

type ArgumentsNamed<TParams, TNames> = {
  -readonly [I in keyof TNames]: TParams[TNames[I] & keyof TParams]
}

type ListedArguments<K extends keyof AgentApi> = K extends ParameterizedMember
  ? ArgumentsNamed<RelayedParams[K], (typeof MEMBER_PARAMETERS)[K]>
  : []

// Why: watchChanges is left out -- the page hands it a receiver of its own, never a param.
type MisorderedMember = {
  [K in Exclude<keyof AgentApi, 'watchChanges'>]: AgentApi[K] extends (...args: infer Taken) => unknown
    ? [Taken, ListedArguments<K>] extends [ListedArguments<K>, Taken]
      ? never
      : K
    : never
}[Exclude<keyof AgentApi, 'watchChanges'>]

const EVERY_LIST_MATCHES_ITS_SIGNATURE: [MisorderedMember] extends [never] ? true : MisorderedMember = true
void EVERY_LIST_MATCHES_ITS_SIGNATURE

const METHOD_NOT_FOUND = -32601
const INTERNAL_ERROR = -32603

// Why: String.fromCharCode spreads its arguments, and a whole image overflows the call stack.
const BYTES_PER_CHARACTER_RUN = 0x8000

/** @purity pure */
function base64Of(bytes: Uint8Array): string {
  let binary = ''
  for (let start = 0; start < bytes.length; start += BYTES_PER_CHARACTER_RUN) {
    binary += String.fromCharCode(...bytes.subarray(start, start + BYTES_PER_CHARACTER_RUN))
  }
  return btoa(binary)
}

/** @purity pure */
function isMemberName(api: AgentApi, member: unknown): member is keyof AgentApi {
  return typeof member === 'string' && Object.prototype.hasOwnProperty.call(api, member)
}

/** @purity pure */
function isParameterized(member: keyof AgentApi): member is ParameterizedMember {
  return Object.prototype.hasOwnProperty.call(MEMBER_PARAMETERS, member)
}

/** @purity non-pure */
function answerWatch(api: AgentApi, sendNotice: (notice: unknown) => void): RelayedAnswer {
  const watch = api.watchChanges((notice) => sendNotice(notice))
  return { result: { isEarlierWatchReplaced: watch.isEarlierWatchReplaced } }
}

/** @purity non-pure */
async function answerPng(api: AgentApi): Promise<RelayedAnswer> {
  const exported: ExportOutcome<Uint8Array> = await api.exportPng()
  return { result: exported.isAccepted ? { isAccepted: true, exportedContent: base64Of(exported.exportedContent) } : exported }
}

/** @purity non-pure */
async function answerMember(
  api: AgentApi,
  member: keyof AgentApi,
  params: unknown,
  sendNotice: (notice: unknown) => void,
): Promise<RelayedAnswer> {
  if (typeof api[member] !== 'function') return { result: api[member] }
  if (member === 'watchChanges') return answerWatch(api, sendNotice)
  if (member === 'exportPng') return answerPng(api)
  const held = (typeof params === 'object' && params !== null ? params : {}) as Record<string, unknown>
  const names: readonly string[] = isParameterized(member) ? MEMBER_PARAMETERS[member] : []
  const argumentsInOrder = names.map((name) => held[name])
  const method = api[member] as (...args: unknown[]) => unknown
  return { result: await method.apply(api, argumentsInOrder) }
}

// Spec: AG-12, AG-9a, T-107
/** @purity non-pure */
export async function answerRelayedCall(
  api: AgentApi,
  call: RelayedCall,
  sendNotice: (notice: unknown) => void,
): Promise<RelayedAnswer> {
  const member: unknown = call.member
  if (!isMemberName(api, member)) {
    return { error: { code: METHOD_NOT_FOUND, message: `Unknown member: ${String(member)}` } }
  }
  try {
    return await answerMember(api, member, call.params, sendNotice)
  } catch (thrown) {
    return { error: { code: INTERNAL_ERROR, message: messageOf(thrown) } }
  }
}
