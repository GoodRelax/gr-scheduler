// File: AgentApiEndpoint: hands a call the relay carried to the member of the same name and answers it.
// @unit      UF-185   (docs/spec/05-07-design.md, table T-075)
// @component AgentApiEndpoint, layer Adapter (table T-062)
// @purity    non-pure
// Generated region: RelayedParams and MEMBER_PARAMETERS from docs/spec/_source/agent-api-members.json
// (table T-107). Do not edit by hand; npm run gen.

import { base64Of, isMemberName, isParameterized, messageOf } from './agent-api-answers'
import type {
  AgentApi,
  CheckKind,
  DelayDiagnosisPartName,
  DocumentPartName,
  ExportOutcome,
  ImportSource,
  ReadTaskColumnKey,
  ReadTaskPlanRange,
  ReadTaskProgressStatus,
  WriteRequest,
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
  readTasks: { taskUids: readonly number[]; progressStatuses: readonly ReadTaskProgressStatus[]; overlapsRange: ReadTaskPlanRange; isDelayedOnly: boolean; columnKeys: readonly ReadTaskColumnKey[]; offset: number; limit: number }
  validateDocument: { checkKinds: readonly CheckKind[] }
  readTableRows: { table: 'delayDiagnosisReport' | 'resourceList' | 'fixProposals' | 'fixLog'; word: string; followsScreenFiltersAndSort: boolean; offset: number; limit: number }
  readDrawnTasks: {}
  readDelayDiagnosis: { parts: readonly DelayDiagnosisPartName[]; limit: number }
  applyCommands: { request: WriteRequest }
  importDocument: { source: ImportSource }
  requestOpenFile: {}
  reopenFile: { canDiscardUnsavedEdits: boolean; expectedStamp: DocumentStamp; appliesMspdiBaseline: boolean; removesMissingReferences: boolean }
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
  closeWindow: { tableWindow: 'delayDiagnosisReportWindow' }
  closePropertiesPanel: {}
  // Why: the relay reads waitMilliseconds itself; the page only subscribes.
  watchChanges: {}
}

// Why: only members with arguments, in their argument order.
const MEMBER_PARAMETERS = {
  readDocument: ['includesPassthrough', 'taskUids', 'parts'],
  readSearchRows: ['word', 'followsScreenFiltersAndSort', 'offset', 'limit'],
  readTasks: ['taskUids', 'progressStatuses', 'overlapsRange', 'isDelayedOnly', 'columnKeys', 'offset', 'limit'],
  validateDocument: ['checkKinds'],
  readTableRows: ['table', 'word', 'followsScreenFiltersAndSort', 'offset', 'limit'],
  readDelayDiagnosis: ['parts', 'limit'],
  applyCommands: ['request'],
  importDocument: ['source'],
  reopenFile: ['canDiscardUnsavedEdits', 'expectedStamp', 'appliesMspdiBaseline', 'removesMissingReferences'],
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
  const names: readonly string[] = isParameterized(MEMBER_PARAMETERS, member) ? MEMBER_PARAMETERS[member] : []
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
