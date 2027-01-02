// AgentApiEndpoint -- internal unit of the component.
//
// @unit      UF-280   (docs/spec/05-07-design.md, table T-075)
// @component AgentApiEndpoint, layer Adapter (table T-062)
// @purity    pure

import type { Document } from '../../entity/document-model/document/document'
import {
  isRecommendedDelayFix,
  proposeDelayFixes,
  searchRowsOf,
  type LastDiagnosis,
  type FixLogWriter,
  type ScheduleData,
} from '../../entity/document-model/schedule/schedule'
import { agentColumnKeyOf, searchAnswerOf } from './search-answer'
import type { PlannedBatch } from './planned-batch'
import {
  type applyDocumentChange,
  type BatchRefusal,
  type DocumentCommand,
  type WriteReadiness,
} from '../../use-case/apply-document-change/apply-document-change'
import {
  actualToPlannedDurationPercentCounterOf,
  commandRefusalOf,
  reasonOfInvariant,
  tableWindowEditOf,
  type CommandRefusal,
  type InvariantRefusal,
} from '../../use-case/edit-document/edit-document'
import { delayDiagnosisOf } from '../../use-case/diagnose-delay/diagnose-delay'
import * as DocumentCodec from '../document-codec/document-codec'
import { mspdiFromDocument, type GrsJsonDocument, type WrittenVersions } from '../document-codec/document-codec'
import {
  delayFixColumnHeadings,
  delayReportColumnHeadings,
  filteredSearchRows,
  resourceListColumnHeadings,
  taskSearchColumnHeadings,
} from '../screen-renderer/screen-renderer'
import { drawnTipLanePercentsOf } from '../../entity/layout-engine/schedule-geometry/schedule-geometry'
import type { AgentSnapshot } from './snapshot-source'
// Why: the value types are printed into agent-api-members.ts from table T-400; only their types are read here.
import type {
  AgentApi,
  AgentApiWiring,
  DelayDiagnosisReport,
  ImportSource,
  Refusal,
  RefusalReason,
  SearchWindowPage,
  TableColumn,
  TableRow,
  WriteOutcome,
  WriteRequest,
} from './agent-api-members'

type CodecRefusalReason = Extract<DocumentCodec.JsonDecoding, { readonly ok: false }>['reason']

type DocumentStamp = WriteRequest['expectedStamp']

type SearchTableWindow = NonNullable<NonNullable<NonNullable<Document['documentSettings']>['tableWindows']>['searchWindow']>

// Spec: DR-4, AT-171
/** @purity pure */
export function writtenVersionsOf(wiring: Pick<AgentApiWiring, 'schemaVersion' | 'buildVersion'>): WrittenVersions {
  const { schemaVersion, buildVersion } = wiring
  return typeof buildVersion === 'string' ? { grsJsonVersion: schemaVersion, writerBuiltAt: buildVersion } : { grsJsonVersion: schemaVersion }
}

const NO_DROPPED_KEYS: ReadonlySet<string> = new Set()

const PASSTHROUGH_KEYS: ReadonlySet<string> = new Set([
  'passthrough', 'passthroughCalendars', 'passthroughTasks', 'passthroughResources', 'passthroughAssignments',
])

// Why: AT-172 is optional; a document no one wrote yet reads as the template's (ET-23).
const NO_STAMP: DocumentStamp = { lastEditedBy: { type: 'template' } }

/** @purity pure */
export function stampOf(document: Document): DocumentStamp {
  return document.documentStamp ?? NO_STAMP
}

// Spec: AG-4, AM-3
// Why: a walk, not structuredClone or a JSON round trip: both throw on some values (FR-028).
/** @purity pure */
export function frozenCopy<TValue>(value: TValue, dropped: ReadonlySet<string> = NO_DROPPED_KEYS): TValue {
  if (Array.isArray(value)) {
    return Object.freeze(value.map((held: unknown) => frozenCopy(held, dropped))) as TValue
  }
  if (typeof value === 'object' && value !== null) {
    const copy: Record<string, unknown> = {}
    for (const [key, held] of Object.entries(value)) {
      if (!dropped.has(key)) copy[key] = frozenCopy(held, dropped)
    }
    return Object.freeze(copy) as TValue
  }
  return value
}

/** @purity pure */
function scheduleOfTasks(schedule: GrsJsonDocument['scheduleData'], taskUids: readonly number[]): GrsJsonDocument['scheduleData'] {
  const named = new Set(taskUids)
  const isNamed = (uid: number | undefined): boolean => uid !== undefined && named.has(uid)
  const { tasks, assignments, baselineTasks, ...rest } = schedule
  return {
    ...rest,
    ...(tasks === undefined ? {} : { tasks: tasks.filter((task) => isNamed(task.uid)) }),
    ...(assignments === undefined ? {} : { assignments: assignments.filter((assignment) => isNamed(assignment.taskUid)) }),
    ...(baselineTasks === undefined ? {} : { baselineTasks: baselineTasks.filter((baseline) => isNamed(baseline.uid)) }),
  }
}

const KEPT_DOCUMENT_PARTS: ReadonlySet<string> = new Set([
  '$schema', 'grsJsonVersion', 'writerBuiltAt', 'documentStamp', 'project', 'scheduleDataTimeZone',
])

/** @purity pure */
function namesOf(parts: unknown): readonly string[] {
  return Array.isArray(parts) ? parts.filter((one): one is string => typeof one === 'string') : []
}

/** @purity pure */
function keptPartsOf<T extends object>(value: T, parts: readonly string[], kept: ReadonlySet<string>): T {
  return Object.fromEntries(Object.entries(value).filter(([key]) => kept.has(key) || parts.includes(key))) as T
}

/** @purity pure */
export function documentPartsOf(document: GrsJsonDocument, parts: unknown): GrsJsonDocument {
  const named = namesOf(parts)
  if (named.length === 0) return document
  return { ...keptPartsOf(document, named, KEPT_DOCUMENT_PARTS), scheduleData: keptPartsOf(document.scheduleData, named, KEPT_DOCUMENT_PARTS) }
}

// Spec: AV-43, AM-19
const KEPT_DIAGNOSIS_PARTS: ReadonlySet<string> = new Set(['isDiagnosed', 'statusDate', 'unreliableTaskCount'])

/** @purity pure */
export function diagnosticsPartsOf(diagnostics: DelayDiagnosisReport, parts: unknown, limit: unknown): DelayDiagnosisReport {
  const named = namesOf(parts)
  const kept = named.length === 0 ? diagnostics : keptPartsOf(diagnostics, named, KEPT_DIAGNOSIS_PARTS)
  if (typeof limit !== 'number' || !(limit > 0)) return kept
  return Object.fromEntries(Object.entries(kept).map(([key, value]) => [key, Array.isArray(value) ? value.slice(0, limit) : value])) as DelayDiagnosisReport
}

// Spec: AM-3, IMPS-2438
/** @purity pure */
export function documentAsRead(held: Document, includesPassthrough: unknown, taskUids: unknown): GrsJsonDocument {
  const document = DocumentCodec.grsJsonDocumentOf(held)
  const isNarrowed = Array.isArray(taskUids) && taskUids.length > 0
  const narrowed = isNarrowed ? { ...document, scheduleData: scheduleOfTasks(document.scheduleData, taskUids as readonly number[]) } : document
  return frozenCopy(narrowed, includesPassthrough === true ? NO_DROPPED_KEYS : PASSTHROUGH_KEYS)
}

type ColumnHeading = ReturnType<typeof taskSearchColumnHeadings>[number]

/** @purity pure */
function agentColumnOf(heading: ColumnHeading): TableColumn {
  return { columnKey: agentColumnKeyOf(heading.column), ja: heading.ja, en: heading.en, valueType: heading.isDate ? 'date' : 'text' }
}

const SEARCH_PAGE_LIMIT = 100

const SEARCH_TABLE_COLUMNS: readonly TableColumn[] = taskSearchColumnHeadings().map(agentColumnOf)

/** @purity pure */
function wholeNumberOr(given: unknown, fallback: number): number {
  return typeof given === 'number' && Number.isFinite(given) ? Math.max(0, Math.floor(given)) : fallback
}

/** @purity pure */
export function pageBoundsOf(offset: unknown, limit: unknown): { readonly start: number; readonly end: number } {
  const start = wholeNumberOr(offset, 0)
  const count = Math.min(SEARCH_PAGE_LIMIT, Math.max(1, wholeNumberOr(limit, SEARCH_PAGE_LIMIT)))
  return { start, end: start + count }
}

/** @purity pure */
export function searchPageOf(document: Document, word: string, followsScreenFiltersAndSort: unknown, offset: unknown, limit: unknown, lastDiagnosis?: LastDiagnosis | null): SearchWindowPage {
  const heldRows = searchRowsOf(document.scheduleData, typeof word === 'string' ? word : '', lastDiagnosis?.diagnosisStatuses,
                                actualToPlannedDurationPercentCounterOf(document.scheduleData))
  const held = document.documentSettings?.tableWindows?.searchWindow
  const isAsShown = followsScreenFiltersAndSort !== false && held !== undefined
  const found = searchAnswerOf(heldRows)
  const rows = isAsShown ? searchAnswerOf(filteredSearchRows(heldRows, held)) : found
  const { start, end } = pageBoundsOf(offset, limit)
  return {
    lastDiagnosisState: lastDiagnosis?.lastDiagnosisState ?? 'notDiagnosed',
    taskRows: rows.taskRows.slice(start, end),
    commentBoxRows: found.commentBoxRows,
    columns: SEARCH_TABLE_COLUMNS,
    taskRowCount: rows.taskRows.length,
    offset: start,
    nextOffset: end < rows.taskRows.length ? end : null,
  }
}

export type AgentTable = Parameters<AgentApi['readTableRows']>[0]

export const TABLE_COLUMNS: Readonly<Record<AgentTable, readonly TableColumn[]>> = {
  delayDiagnosisReport: delayReportColumnHeadings().map(agentColumnOf),
  resourceList: resourceListColumnHeadings().map(agentColumnOf),
  fixProposals: delayFixColumnHeadings('proposals').map(fixColumnOf),
  fixLog: delayFixColumnHeadings('log').map(fixColumnOf),
}

/** @purity pure */
function fixColumnOf(heading: { readonly column: string; readonly ja: string; readonly en: string }): TableColumn {
  return { columnKey: agentColumnKeyOf(heading.column), ja: heading.ja, en: heading.en, valueType: 'text' }
}

// Spec: AV-19, AV-20
/** @purity pure */
export function agentRowOf(row: { readonly key: number | string; readonly cells: readonly { readonly column: string; readonly text: string }[] }): TableRow {
  return { rowKey: row.key, cells: row.cells.map((cell) => ({ columnKey: agentColumnKeyOf(cell.column), text: cell.text })) }
}

// Why: the Agent API reads no screen value: not the screen language (S-99), nor the choice of resources (RO-3).
export const TABLE_CELL_LANGUAGE = 'en'

export const NO_CHOSEN_RESOURCES: readonly number[] = []

/** @purity pure */
export function isAgentTable(table: unknown): table is AgentTable {
  return typeof table === 'string' && Object.prototype.hasOwnProperty.call(TABLE_COLUMNS, table)
}

// Spec: HS-12, AT-140, AG-4
// Why: the held document keeps the AT-140 it was opened with (HS-11); every stamp handed out carries the lower line's time.
/** @purity pure */
export function stampHandedOut(stamp: DocumentStamp, snapshot: AgentSnapshot): DocumentStamp {
  const { fileSavedAt: _held, ...rest } = stamp
  const fileSavedAt = snapshot.documentAsWritten.documentStamp?.fileSavedAt
  return frozenCopy(fileSavedAt === undefined ? rest : { ...rest, fileSavedAt })
}

/** @purity pure */
export function agentRefusal(
  member: keyof AgentApi,
  reason: RefusalReason,
  snapshot: AgentSnapshot,
  message: string,
  commandRefusals: readonly CommandRefusal[],
): Refusal {
  // Why: never the document, even for staleStamp (AG-2, AV-3).
  return {
    refusedBy: 'page',
    member,
    reason,
    message,
    stamp: frozenCopy(stampOf(snapshot.documentAsWritten)),
    ...(commandRefusals.length === 0 ? {} : { commandRefusals }),
  }
}

// Spec: AV-3, S-638, RS-91, RS-64, FR-360, IMPS-1012
// Why: too old adds the oldest readable version and the converter's place; too new adds the newest known one; the others list the faults.
/** @purity pure */
export function withVersionValues(refusal: Refusal, faults: readonly DocumentCodec.JsonFault[], wiring: Pick<AgentApiWiring, 'converterUrl' | 'schemaVersion'>): Refusal {
  const oldest = DocumentCodec.oldestReadableGrsJsonVersionOf(wiring.schemaVersion)
  if (refusal.reason === 'grsJsonVersionTooOld') return { ...refusal, ...(oldest === null ? {} : { oldestReadableGrsJsonVersion: oldest }), ...(wiring.converterUrl === undefined ? {} : { converterUrl: wiring.converterUrl }) }
  const documentFaults = faults.map((one) => ({ jsonPointer: one.at, reason: refusal.reason, message: one.what }))
  return {
    ...refusal,
    ...(refusal.reason === 'grsJsonVersionTooNew' ? { newestKnownGrsJsonVersion: wiring.schemaVersion } : {}),
    ...(documentFaults.length === 0 ? {} : { documentFaults }),
  }
}

/** @purity pure */
export function notImplemented(member: keyof AgentApi, snapshot: AgentSnapshot, missing: string): Refusal {
  return agentRefusal(member, 'notImplemented', snapshot, `not built yet: ${missing}`, [])
}

// Spec: AM-19, DT-10
// Why: the screen's report carries the DT-10 estimates beside its type; the Agent API answers the fields its type
// declares (CR-856 decision 7), so they are dropped here by their key. The Fix Log rows keep fixedBy (JDG-4245).
/** @purity pure */
export function answeredDiagnosisOf(diagnosis: DelayDiagnosisReport): DelayDiagnosisReport {
  const { estimatedFinishes: _estimates, ...answered } = diagnosis as DelayDiagnosisReport & { readonly estimatedFinishes?: unknown }
  return answered
}

// Spec: AM-27, TV-5, AG-5, FR-028
// Why: untyped caller input; a list naming every task hides no row, and TV-5 keeps the filter from turning on for nothing.
/** @purity pure */
export function shownTasksRefusalOf(snapshot: AgentSnapshot, taskUids: unknown): Refusal | null {
  if (!Array.isArray(taskUids) || taskUids.some((uid) => typeof uid !== 'number')) {
    return agentRefusal('showOnlyTasks', 'malformedRequest', snapshot, 'taskUids is not a list of numbers', [])
  }
  const known = new Set(tasksOf(snapshot.document).map((task) => task.uid))
  const missingTaskUids = (taskUids as readonly number[]).filter((uid) => !known.has(uid))
  if (missingTaskUids.length === 0) return null
  const refusal = agentRefusal('showOnlyTasks', 'notFound', snapshot, `no task carries these uids: ${missingTaskUids.join(', ')}`, [])
  return { ...refusal, missingTaskUids }
}

/** @purity pure */
export function tasksOf(document: Document): NonNullable<ScheduleData['tasks']> {
  return document.scheduleData.tasks ?? []
}

/** @purity pure */
export function searchTableWindowWrite(held: SearchTableWindow, checkedTaskUids: readonly number[], isScheduleFilteredByChecks: boolean): DocumentCommand {
  const { checkedTaskUids: _held, ...rest } = held
  const next: SearchTableWindow = {
    ...rest,
    ...(checkedTaskUids.length === 0 ? {} : { checkedTaskUids }),
    isScheduleFilteredByChecks,
  }
  return tableWindowEditOf('searchWindow', held, next)
}

export interface HandedFormatReading {
  readonly isNewerFormat: boolean
}

type HandedReading =
  | {
      readonly ok: true
      readonly document: Document
      readonly isNewerFormat: boolean
    }
  | { readonly ok: false; readonly reason: RefusalReason; readonly what: string; readonly faults: readonly DocumentCodec.JsonFault[]; readonly ruleFaults?: readonly DocumentCodec.FileRuleFault[] }

type HandedText =
  | { readonly ok: true; readonly json: string }
  | { readonly ok: false; readonly what: string }

const NONE_OF_THE_SHAPES =
  'importDocument takes the document, { document } or { grsJsonText }; none of the three was given'

// Spec: FR-360, IMPS-2019
// Why: every shape is decoded by the codec, so { document } and the bare document refuse
// exactly what { grsJsonText } refuses, with the codec's reason (DFC-911); a repair is never taken.
/** @purity pure */
export function handedDocument(
  handed: ImportSource,
  greatestKnownSchemaVersion: string,
): HandedReading {
  const given = textOfHanded(handed)
  if (!given.ok) return { ok: false, reason: 'malformedRequest', what: given.what, faults: [] }
  const read = DocumentCodec.documentFromJson(given.json, greatestKnownSchemaVersion)
  if (read.ok) {
    const isNewerFormat = read.formatVersion === 'newerThanKnown'
    return {
      ok: true,
      document: read.document,
      isNewerFormat,
    }
  }
  const faults = read.faults.map((one) => `${one.at} ${one.what}`).join('; ') || `grsJsonVersion is newer than ${greatestKnownSchemaVersion}, the newest version this GRS knows`
  const what = `the codec refused it (${REASON_OF_CODEC_REFUSAL[read.reason]}): ${faults}`
  return { ok: false, reason: REASON_OF_CODEC_REFUSAL[read.reason], what, faults: read.faults, ...(read.ruleFaults === undefined ? {} : { ruleFaults: read.ruleFaults }) }
}

const REASON_OF_CODEC_REFUSAL: Readonly<Record<CodecRefusalReason, RefusalReason>> = {
  'RS-25': 'schemaViolation',
  'RS-64': 'grsJsonVersionTooNew',
  'RS-91': 'grsJsonVersionTooOld',
  'RS-120': 'documentInvalid',
  'IV-5': 'documentInvalid',
  'IV-26': 'documentInvalid',
  'IV-27': 'documentInvalid',
  'IV-28': 'documentInvalid',
}

/** @purity pure */
function textOfHanded(handed: ImportSource): HandedText {
  if (handed === null || typeof handed !== 'object') return { ok: false, what: NONE_OF_THE_SHAPES }
  const bag = handed as Record<string, unknown>
  if (typeof bag['grsJsonText'] === 'string') return { ok: true, json: bag['grsJsonText'] }
  const named = bag['document']
  if (named !== null && typeof named === 'object') return serializedDocument(named)
  return typeof bag['scheduleData'] === 'object' && bag['scheduleData'] !== null
    ? serializedDocument(handed)
    : { ok: false, what: NONE_OF_THE_SHAPES }
}

// Spec: IMPS-2438
// Why: a handed document is already in the shape of the file, so it is written as it stands.
// Why: caught despite ST-7: a cycle or a bigint throws here, which FR-028 forbids passing on.
/** @purity pure */
function serializedDocument(value: object): HandedText {
  try {
    return { ok: true, json: JSON.stringify(value) }
  } catch (thrown) {
    const what = `the handed document cannot be written as JSON: ${messageOf(thrown)}`
    return { ok: false, what }
  }
}

const TYPE_FIELD = '/type'

/** @purity pure */
function commandTypeText(command: unknown): string {
  const type = typeof command === 'object' && command !== null ? (command as { readonly type?: unknown }).type : undefined
  return typeof type === 'string' ? `type ${JSON.stringify(type)}` : 'no type'
}

// Spec: CM-72, CM-102
// Why: the reset of the show modes is a part of the fit only, so the AI holds no power a person lacks (JDG-3691).
/** @purity pure */
function isPageFitPart(command: unknown): boolean {
  return typeof command === 'object' && command !== null && (command as { readonly type?: unknown }).type === 'setTaskGroupShowModesToAutomaticExceptHidden'
}

// Spec: FR-028, AG-9a, T-108
// Why: judged before the one path, so a bundle out of shape is refused without touching the document (DFC-2856).
/** @purity pure */
export function malformedWriteRequestWhat(request: WriteRequest): string | null {
  if (request === null || typeof request !== 'object'
    || (request.expectedStamp as unknown) === null
    || typeof request.expectedStamp !== 'object'
    || !Array.isArray(request.commands)) {
    return 'applyCommands takes { expectedStamp, commands }; one of the two is missing or not its shape'
  }
  for (const [index, command] of (request.commands as readonly unknown[]).entries()) {
    if (isPageFitPart(command)) return `command ${index} (${commandTypeText(command)}) is a part of zoomToFit and is not taken alone; send zoomToFit`
    const fault = DocumentCodec.commandShapeFaults(command)[0]
    if (fault !== undefined && fault.at === TYPE_FIELD) {
      return `command ${index} has ${commandTypeText(command)}, which is not a command type applyCommands takes (see grs-commands.schema.json)`
    }
    if (fault !== undefined) {
      return `command ${index} (${commandTypeText(command)}) is not the shape grs-commands.schema.json gives that type: ` +
        `${fault.at === '' ? 'it' : `the field ${fault.at}`} ${fault.what}`
    }
  }
  return null
}

// Spec: ZE-12, AV-22
/** @purity pure */
export function undrawnVerticalZoomRefusal(snapshot: AgentSnapshot, commands: readonly DocumentCommand[], at: number): Refusal {
  const commandType = commands[at]?.type ?? ''
  const message = 'the page has not drawn its screen yet, so it cannot count the vertical zoom'
  return agentRefusal('applyCommands', 'notDrawnYet', snapshot, message, [{ commandIndex: at, commandType, reason: 'notDrawnYet', message }])
}

// Spec: AV-22, AG-3
/** @purity pure */
export function commandRefusalsOf(refusals: readonly BatchRefusal[], batch: PlannedBatch): readonly CommandRefusal[] {
  return refusals.map(/** @purity pure */ (refusal) => {
    const sentIndex = batch.sentIndexOfPlanned[refusal.commandIndex] ?? refusal.commandIndex
    return commandRefusalOf(refusal, sentIndex, batch.sent[sentIndex]?.type ?? refusal.command ?? '')
  })
}

// Why: tasks, resources, assignments and calendars share one counter, so what a write made is the range it moved.
/** @purity pure */
export function createdUidsOf(before: Document, after: Document): readonly number[] {
  const from = before.scheduleData.highestIssuedUid ?? 0
  const to = after.scheduleData.highestIssuedUid ?? 0
  return Array.from({ length: Math.max(0, to - from) }, (_unused, index) => from + index + 1)
}

/** @purity pure */
export function messageOf(thrown: unknown): string {
  return thrown instanceof Error ? thrown.message : String(thrown)
}

/** @purity pure */
export function writeReadinessOf(snapshot: AgentSnapshot): WriteReadiness {
  return {
    isGestureInFlight: snapshot.isGestureInFlight,
    isEditingInPlace: snapshot.isEditingInPlace,
    isQuestionAsked: snapshot.isQuestionAsked,
    isDeliveringNotices: snapshot.isDeliveringNotices,
  }
}

// Spec: IMPS-833
// Why: the page draws the picture an agent's delete lands on, so a freed tip stays where the person sees it (JDG-4124).
/** @purity pure */
export function drawnTipsOf(snapshot: AgentSnapshot): Pick<Parameters<typeof applyDocumentChange>[0], 'drawnTipLanePercents'> {
  const frame = snapshot.frame
  if (frame === null) return {}
  return { drawnTipLanePercents: drawnTipLanePercentsOf(snapshot.document.scheduleData, frame.layout, frame.geometry.commentBoxes) }
}

/** @purity pure */
export function mspdiOfSnapshot(snapshot: AgentSnapshot): string {
  return mspdiFromDocument(snapshot.document, snapshot.localReadAt).text
}

/** @purity pure */
export function documentFaultOf(refusal: Pick<InvariantRefusal, 'rule' | 'at' | 'what'>): NonNullable<Refusal['documentFaults']>[number] {
  return { jsonPointer: refusal.at, reason: reasonOfInvariant(refusal.rule), message: refusal.what }
}

/** @purity pure */
export function busyRefusalOf(member: keyof AgentApi, snapshot: AgentSnapshot): Refusal | null {
  const busy: RefusalReason | null = snapshot.isGestureInFlight
    ? 'dragInProgress'
    : snapshot.isEditingInPlace ? 'inPlaceEditInProgress' : snapshot.isQuestionAsked ? 'questionInProgress' : null
  return busy === null ? null : agentRefusal(member, busy, snapshot, 'the person is busy on the page; try again shortly', [])
}

/** @purity pure */
export function unchangedOutcomeOf(snapshot: AgentSnapshot): WriteOutcome {
  return { isAccepted: true, stamp: frozenCopy(stampOf(snapshot.documentAsWritten)), isScheduleDataUpdated: false, createdUids: [] }
}

// Spec: IMPS-659
// Why: the rows are rebuilt from the document as readDelayDiagnosis lists them, so a key the caller read names the same row.
/** @purity pure */
export function issuedFixRowsOf(document: Document, fixKeys: readonly string[]) {
  const report = delayDiagnosisOf(document)
  const proposed = proposeDelayFixes(document, report, [])
  const known = new Set(proposed.map((row) => row.key))
  const picked = fixKeys.length > 0 ? fixKeys.filter((key) => known.has(key)) : proposed.filter(isRecommendedDelayFix).map((row) => row.key)
  const checks = picked.map((key) => ({ key, checked: true, choice: null, date: null }))
  const proposals = proposeDelayFixes(document, report, checks)
  const requestedKeys = new Set(fixKeys)
  const hasReadOnlyProposal = proposals.some((row) => requestedKeys.has(row.key) && row.refusalReason === 'userNotConfirmedAsAllowedEditor')
  const rows = proposals.filter((row) => row.isChecked && row.isCheckable)
  return { rows, hasReadOnlyProposal, unknown: fixKeys.filter((key) => !known.has(key)) }
}

// Spec: FM-10
// Why: the same split and the same name as the stamp's lastEditedBy: an AI's bundle is written by this wiring's writer name.
/** @purity pure */
export function agentFixWriterOf(wiring: AgentApiWiring): FixLogWriter {
  return { type: 'agent', name: wiring.writerName }
}

/** @purity pure */
export function pictureBusyRefusalOf(member: keyof AgentApi, snapshot: AgentSnapshot): Refusal | null {
  if (!snapshot.isGestureInFlight && !snapshot.isEditingInPlace) return null
  const reason = snapshot.isGestureInFlight ? 'dragInProgress' : 'inPlaceEditInProgress'
  return agentRefusal(member, reason, snapshot, 'the picture would not match what a read answers', [])
}

// Why: String.fromCharCode spreads its arguments, and a whole image overflows the call stack.
const BYTES_PER_CHARACTER_RUN = 0x8000

/** @purity pure */
export function base64Of(bytes: Uint8Array): string {
  let binary = ''
  for (let start = 0; start < bytes.length; start += BYTES_PER_CHARACTER_RUN) {
    binary += String.fromCharCode(...bytes.subarray(start, start + BYTES_PER_CHARACTER_RUN))
  }
  return btoa(binary)
}

/** @purity pure */
export function isMemberName(api: AgentApi, member: unknown): member is keyof AgentApi {
  return typeof member === 'string' && Object.prototype.hasOwnProperty.call(api, member)
}

// Why: the table of the members with arguments is printed into relayed-call.ts, so it is handed in.
/** @purity pure */
export function isParameterized<TTable extends object>(table: TTable, member: PropertyKey): member is keyof TTable {
  return Object.prototype.hasOwnProperty.call(table, member)
}
