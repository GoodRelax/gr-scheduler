// File: EditDocument: routes each document command to the aggregate that owns it.
// @unit      UF-10  (docs/spec/05-07-design.md, table T-075)
// @component EditDocument, layer UseCase (table T-062)
// @purity    pure
// @publishes table T-064 row PI-9
// The region at the foot is generated from docs/spec/_source/settings.json (table T-206);
// do not edit by hand inside it: rebuild with npm run gen.

import { TEXT_COLUMN_LENGTHS, codePointCountOf, type Document, type TextColumn } from '../../entity/document-model/document/document'
import type { DocumentSettings } from '../../entity/document-model/document-settings/document-settings'
import {
  COLUMN_SHAPES,
  convertedDateTimeOf,
  dayOf,
  instantOf,
  scheduleDataZoneKeyOf,
  scheduleViolations,
  tasksInTreeOrder,
  zoneClockOf,
  type Assignment,
  type BaselineTask,
  type Calendar,
  type CommentBox,
  type HighlightBox,
  type Resource,
  type ScheduleData,
  type Task,
  type TaskGroup,
} from '../../entity/document-model/schedule/schedule'

export type {
  TaskCommand,
  TaskShape,
  MilestoneShape,
  ProgressStatusPlacement,
  ActualGrabHold,
  CycleSurroundings,
  CycledPlanActual,
} from './edit-task'
export { switchTaskToNextProgressStatus, withTaskSubtreesDropped } from './edit-task'
export { actualToPlannedDurationPercent, actualToPlannedDurationPercentCounterOf } from './actual-to-planned-duration-percent'
export type { TaskGroupCommand } from './edit-task-group'
export { wbsSubtreesOf } from './edit-task-group'
export { pastedUidsOf } from './task-paste'
export { showModeWritesFor } from './task-group-folding'
export type { ShowModeEvent } from './task-group-folding'
export { confirmationOwedBy } from './deletion-confirmations'
export type { DeletionQuestion } from './deletion-confirmations'
export type { DependencyCommand, DependencyEdge } from './edit-dependency'
export type { AnnotationCommand, AnnotationAnchor, DrawnTipLanePercents, HighlightRange } from './edit-annotation'
export { withLostLeaderLinesRemoved } from './edit-annotation'
export type { ResourceCommand } from './edit-resource'
export type { CalendarCommand } from './edit-calendar'
export { isDayType } from './edit-calendar'
export type { ProjectCommand, ProjectProfileFields } from './edit-project'
export { timeShiftPreviewOf } from './edit-project'
export type { WholeScheduleShiftCommand } from './whole-schedule-shift'
export type { BaselineTaskCommand } from './edit-baseline-task'
export type { ChangeLogAuthorship, ChangeLogCommand } from './edit-change-log'
export { wholeScheduleShiftPreviewOf } from './whole-schedule-shift'
export type {
  BaseChangeWay,
  BaseTimeZones,
  DocumentSettingsCommand,
  SettingsLimits,
  TableWindowName,
  TableWindow,
  VisibleElement,
} from './edit-document-settings'
export {
  additionalTimeZonesKeptIn,
  baseChangeCommandsOf,
  baseTimeZonesAfterChange,
  TABLE_WINDOW_NAMES,
  tableWindowEditOf,
  tableWindowOf,
  tableWindowsKeptIn,
} from './edit-document-settings'

import { EDIT_TASK_CLEARS, editTask, type TaskCommand } from './edit-task'
import { actualOrderRefusalOf } from './task-plan-actual'
import { editTaskGroup, type TaskGroupCommand } from './edit-task-group'
import { acceptedTaskGroupClears } from './task-group-look'
import { editDependency, type DependencyCommand } from './edit-dependency'
import { commentBoxClears, editAnnotation, NO_DRAWN_TIPS, type AnnotationCommand, type DrawnTipLanePercents } from './edit-annotation'
import { EDIT_RESOURCE_CLEARS, editResource, type ResourceCommand } from './edit-resource'
import { editCalendar, type CalendarCommand } from './edit-calendar'
import { EDIT_PROJECT_CLEARS, editProject, type ProjectCommand } from './edit-project'
import { wholeScheduleShifted, type WholeScheduleShiftCommand } from './whole-schedule-shift'
import { editBaselineTask, type BaselineTaskCommand } from './edit-baseline-task'
import { editChangeLog, type ChangeLogAuthorship, type ChangeLogCommand } from './edit-change-log'
import {
  editDocumentSettings,
  type DocumentSettingsCommand,
  type SettingsLimits,
} from './edit-document-settings'

export {
  editTask,
  editTaskGroup,
  editDependency,
  editAnnotation,
  editResource,
  editCalendar,
  editProject,
  editDocumentSettings,
}

export type Refusal = RuleRefusal | InvariantRefusal

// Spec: AG-9a, AV-4
// Why: the reason category names the AV-4 reason where one rule row refuses for more than one reason.
export interface RuleRefusal {
  readonly command: string
  readonly rule: string
  readonly reasonCategory?:
    | 'bothEndsAreOneTask'
    | 'fieldSetAndCleared'
    | 'malformedRequest'
    | 'notImplemented'
    | 'hyperlinkSchemeNotAllowed'
    | 'alreadyExists'
    | 'alreadyStarted'
    | 'taskWithoutDates'
    | 'notFound'
    | 'outOfRange'
    | 'taskParentCycle'
    | 'uidLimitReached'
  readonly what: string
  readonly slopeLimitMinutes?: number
}

export type InvariantRow = `IV-${number}`

export interface InvariantRefusal {
  readonly command?: never
  readonly rule: InvariantRow
  readonly reasonCategory?: never
  readonly at: string
  readonly what: string
  readonly slopeLimitMinutes?: number
}

export type EditResult =
  | { readonly ok: true; readonly document: Document; readonly report: EditReport }
  | { readonly ok: false; readonly refusals: readonly Refusal[] }

export interface EditReport {
  readonly recountedTaskUids: readonly number[]
}

const NOTHING_TO_TELL: EditReport = { recountedTaskUids: [] }

/** @purity pure */
export function acceptedEdit(document: Document, report: EditReport = NOTHING_TO_TELL): EditResult {
  return { ok: true, document, report }
}

/** @purity pure */
export function refusedEdit(refusals: readonly Refusal[]): EditResult {
  return { ok: false, refusals }
}

/** @purity pure */
export function reject(
  command: string,
  rule: string,
  what: string,
  reasonCategory?: RuleRefusal['reasonCategory'],
): Refusal {
  return reasonCategory === undefined
    ? { command, rule, what }
    : { command, rule, reasonCategory, what }
}

// Spec: AV-4
// Why: the AV-4 reasons a refused command or a document fault names: one namespace with the other refusals (JDG-3778).
export type CommandRefusalReason =
  | 'commandRefused'
  | 'malformedRequest'
  | 'notDrawnYet'
  | 'documentInvalid'
  | 'duplicateKey'
  | 'danglingReference'
  | 'taskParentCycle'
  | 'taskGroupTreeTooDeep'
  | 'noCalendar'
  | 'fillAndStrokeBothInvisible'
  | 'finishBeforeStart'
  | 'zeroLengthTask'
  | 'actualFinishBeforeActualStart'
  | 'lastDayBeforeFirstDay'
  | 'slopeWithoutFinish'
  | 'slopeLongerThanTask'
  | 'unusableDate'
  | 'importOriginCountAhead'
  | 'outOfRange'
  | 'calendarWithoutWorkingDay'
  | 'taskGroupParentCycle'
  | 'lastTaskGroupBeforeFirst'
  | 'noTaskGroup'
  | 'milestoneShapeMismatch'
  | 'invalidWorkingTimes'
  | 'taskWithoutDates'
  | 'notFound'
  | 'alreadyExists'
  | 'hyperlinkSchemeNotAllowed'
  | 'siblingListMismatch'
  | 'pinLimitReached'
  | 'uidLimitReached'
  | 'newTaskGroupIdMissing'
  | 'selfDependency'
  | 'alreadyStarted'
  | 'unknownCommand'
  | 'notImplemented'
  | 'fieldSetAndCleared'

// Spec: AV-22, AG-3, AG-15
// Why: no field names a retired name: a retired name is refused by the schema check like any other fault (JDG-4836).
export interface CommandRefusal {
  readonly commandIndex: number
  readonly commandType: string
  readonly jsonPointer?: string
  readonly reason: CommandRefusalReason
  readonly message: string
  readonly min?: number
  readonly max?: number
}

// Temporary: the IV rows mapped by refusal-reasons-map.tsv; others are documentInvalid. Until: T-220 names each.
const REASON_OF_INVARIANT: Readonly<Record<string, CommandRefusalReason>> = {
  'IV-1': 'duplicateKey',
  'IV-2': 'danglingReference',
  'IV-3': 'danglingReference',
  'IV-4': 'taskParentCycle',
  'IV-5': 'taskGroupTreeTooDeep',
  'IV-7': 'noCalendar',
  'IV-9': 'fillAndStrokeBothInvisible',
  'IV-10': 'finishBeforeStart',
  'IV-11': 'slopeWithoutFinish',
  'IV-12': 'slopeLongerThanTask',
  'IV-14': 'unusableDate',
  'IV-15': 'importOriginCountAhead',
  'IV-16': 'outOfRange',
  'IV-17': 'calendarWithoutWorkingDay',
  'IV-18': 'taskGroupParentCycle',
  'IV-19': 'lastTaskGroupBeforeFirst',
  'IV-20': 'noTaskGroup',
  'IV-21': 'actualFinishBeforeActualStart',
  'IV-22': 'milestoneShapeMismatch',
  'IV-24': 'invalidWorkingTimes',
  'IV-25': 'hyperlinkSchemeNotAllowed',
}

// Spec: AV-4
/** @purity pure */
export function reasonOfInvariant(rule: InvariantRow): CommandRefusalReason {
  return REASON_OF_INVARIANT[rule] ?? 'documentInvalid'
}

// Temporary: the command rows of refusal-reasons-map.tsv, read from the rule a refusal names. Until: each refusal names its AV-4 reason.
const REASON_OF_RULE: Readonly<Record<string, CommandRefusalReason>> = {
  'IV-1': 'duplicateKey', 'IV-2': 'notFound', 'IV-9': 'fillAndStrokeBothInvisible', 'IV-11': 'slopeWithoutFinish',
  'IV-12': 'slopeLongerThanTask', 'IV-14': 'unusableDate', 'IV-19': 'lastTaskGroupBeforeFirst',
  'IV-21': 'actualFinishBeforeActualStart', 'IV-24': 'invalidWorkingTimes', 'IV-25': 'hyperlinkSchemeNotAllowed',
  'AT-110': 'notFound', 'AT-116': 'notFound', 'FR-004': 'notFound', 'FR-005': 'notFound', 'FR-007': 'notFound',
  'FR-008': 'notFound', 'FR-009': 'notFound', 'FR-032': 'notFound', 'FR-042': 'notFound', 'FR-099': 'notFound',
  'FR-155': 'notFound', 'FR-046': 'unusableDate', 'FR-159': 'unusableDate', 'PF-8': 'unusableDate',
  'S-77': 'unusableDate', 'S-518': 'unusableDate', 'AT-113': 'unusableDate', 'AT-117': 'unusableDate',
  'AT-118': 'lastDayBeforeFirstDay', 'S-73': 'outOfRange', 'S-487': 'outOfRange', 'AT-104': 'outOfRange',
  'AT-59': 'outOfRange', 'AT-55': 'outOfRange', 'AT-163': 'outOfRange', 'AT-115': 'outOfRange', 'AT-17': 'outOfRange',
  'AT-73': 'outOfRange', 'FD-7': 'outOfRange', 'FR-157': 'outOfRange', 'FR-016': 'outOfRange', 'FR-052': 'outOfRange',
  'FR-012': 'finishBeforeStart', 'IMPS-2363': 'zeroLengthTask', 'FX-1': 'lastDayBeforeFirstDay', 'FR-083': 'milestoneShapeMismatch',
  'HM-4': 'taskGroupParentCycle', 'HM-8': 'siblingListMismatch', 'HM-3a': 'taskGroupTreeTooDeep',
  'FR-033': 'taskGroupTreeTooDeep', 'FR-085': 'taskGroupTreeTooDeep', 'FR-098': 'pinLimitReached',
  'AT-51': 'newTaskGroupIdMissing', 'FR-011': 'taskWithoutDates', 'FR-043': 'alreadyStarted',
  'FR-088': 'calendarWithoutWorkingDay', 'FR-055': 'notDrawnYet', 'T-108': 'unknownCommand',
  'FR-035': 'malformedRequest', 'FR-078': 'malformedRequest', 'CV-1': 'malformedRequest', 'CV-9': 'malformedRequest',
  'FR-019': 'malformedRequest', 'FR-156': 'malformedRequest', 'FR-151': 'malformedRequest',
  'AT-165': 'malformedRequest', 'AT-166': 'malformedRequest', 'AT-167': 'malformedRequest', 'AT-223': 'malformedRequest',
}

// Spec: AV-4
/** @purity pure */
function reasonOfRuleRefusal(refusal: RuleRefusal): CommandRefusalReason {
  const category = refusal.reasonCategory
  if (category === 'bothEndsAreOneTask') return 'selfDependency'
  return category ?? REASON_OF_RULE[refusal.rule] ?? 'commandRefused'
}

// Spec: AV-22, AG-3, JDG-3285
// Why: the agent reads the reason and the place; the rule row stays inside GRS.
/** @purity pure */
export function commandRefusalOf(refusal: Refusal, commandIndex: number, commandType: string): CommandRefusal {
  if (refusal.command === undefined) {
    return { commandIndex, commandType, jsonPointer: refusal.at, reason: reasonOfInvariant(refusal.rule), message: refusal.what }
  }
  return { commandIndex, commandType, reason: reasonOfRuleRefusal(refusal), message: refusal.what }
}

// Why: deprecated aliases, kept until every caller uses acceptedEdit / refusedEdit.
export { acceptedEdit as edited, refusedEdit as refused }

// Spec: T-056, JDG-3309
export interface ScheduleLists {
  readonly tasks: readonly Task[]
  readonly taskGroups: readonly TaskGroup[]
  readonly resources: readonly Resource[]
  readonly assignments: readonly Assignment[]
  readonly calendars: readonly Calendar[]
  readonly baselineTasks: readonly BaselineTask[]
  readonly highlightBoxes: readonly HighlightBox[]
  readonly commentBoxes: readonly CommentBox[]
}

const NO_ROWS: readonly never[] = []

/** @purity pure */
export function listsOf(data: ScheduleData): ScheduleLists {
  return {
    tasks: data.tasks ?? NO_ROWS,
    taskGroups: data.taskGroups ?? NO_ROWS,
    resources: data.resources ?? NO_ROWS,
    assignments: data.assignments ?? NO_ROWS,
    calendars: data.calendars ?? NO_ROWS,
    baselineTasks: data.baselineTasks ?? NO_ROWS,
    highlightBoxes: data.highlightBoxes ?? NO_ROWS,
    commentBoxes: data.commentBoxes ?? NO_ROWS,
  }
}

// Spec: T-056, JDG-3309
// Why: a key given as undefined is removed; a list that goes empty takes its key with it.
export type ScheduleDataParts = { readonly [K in keyof ScheduleData]?: ScheduleData[K] | undefined }

/** @purity pure */
export function withScheduleData(document: Document, parts: ScheduleDataParts): Document {
  const next: Record<string, unknown> = { ...document.scheduleData }
  for (const [key, value] of Object.entries(parts)) {
    if (value === undefined || (Array.isArray(value) && value.length === 0)) delete next[key]
    else next[key] = value
  }
  return { ...document, scheduleData: next as unknown as ScheduleData }
}

// Spec: T-201, JDG-3309
const NO_SETTINGS: DocumentSettings = {}

/** @purity pure */
export function settingsOf(document: Document): DocumentSettings {
  return document.documentSettings ?? NO_SETTINGS
}

// Spec: JDG-3309
/** @purity pure */
export function withOptional<T extends object, K extends keyof T>(row: T, key: K, value: T[K] | undefined): T {
  if (value !== undefined) return { ...row, [key]: value }
  if (!(key in row)) return row
  const next = { ...row }
  delete next[key]
  return next
}

// Spec: T-108, JDG-3267, JDG-3268
// Why: a Set level whose keys are all optional is a group the pointers pass through (Task /grs); any other
// value is a leaf, which a set replaces whole. Read off the generated Set types, never retyped.
type GroupKeysOf<S> = {
  [K in keyof S & string]-?: NonNullable<S[K]> extends readonly unknown[]
    ? never
    : NonNullable<S[K]> extends object
      ? {} extends NonNullable<S[K]>
        ? K
        : never
      : never
}[keyof S & string]

export type SetGroupPointer<S> = {
  [K in GroupKeysOf<S>]: `/${K}` | `/${K}${SetGroupPointer<NonNullable<S[K]>>}`
}[GroupKeysOf<S>]

// Spec: T-108
/** @purity pure */
export function setGroupsOf<S>() {
  return <const L extends readonly SetGroupPointer<S>[]>(
    ...groups: L & ([SetGroupPointer<S>] extends [L[number]] ? unknown : never)
  ): readonly string[] => groups
}

export interface SetAndClear<S, C extends string> {
  readonly set?: S
  readonly clear?: readonly C[]
}

export type EditedRecord<T> =
  | { readonly ok: true; readonly record: T; readonly setPointers: readonly string[] }
  | { readonly ok: false; readonly pointer: string; readonly fault: UnwrittenEditFault }

// Spec: T-108, AV-4
// Why: a pointer both set and cleared, or a clear the command's clear list does not name (the schema refuses it).
export type UnwrittenEditFault = 'fieldSetAndCleared' | 'malformedRequest'

// Spec: T-108
/** @purity pure */
function leafPointersOf(set: object, groups: readonly string[], at: string): readonly string[] {
  const found: string[] = []
  for (const [key, value] of Object.entries(set)) {
    const pointer = `${at}/${key}`
    if (groups.includes(pointer) && value !== null && typeof value === 'object') {
      found.push(...leafPointersOf(value as object, groups, pointer))
    } else {
      found.push(pointer)
    }
  }
  return found
}

/** @purity pure */
function withLeafAt(row: Record<string, unknown>, keys: readonly string[], value: unknown): Record<string, unknown> {
  const [head, ...rest] = keys
  if (head === undefined) return row
  if (rest.length === 0) return { ...row, [head]: value }
  const inner = row[head]
  const held = inner !== null && typeof inner === 'object' ? (inner as Record<string, unknown>) : {}
  return { ...row, [head]: withLeafAt(held, rest, value) }
}

/** @purity pure */
function withoutLeafAt(row: Record<string, unknown>, keys: readonly string[]): Record<string, unknown> {
  const [head, ...rest] = keys
  if (head === undefined || !(head in row)) return row
  const next = { ...row }
  const inner = row[head]
  if (rest.length > 0 && inner !== null && typeof inner === 'object') {
    const kept = withoutLeafAt(inner as Record<string, unknown>, rest)
    if (Object.keys(kept).length > 0) return { ...next, [head]: kept }
  }
  delete next[head]
  return next
}

/** @purity pure */
function keysOfPointer(pointer: string): readonly string[] {
  return pointer.split('/').slice(1)
}

// Why: the one deep compare of the edits: an edit that writes what is held is no edit.
/** @purity pure */
export function isSameValue(left: unknown, right: unknown): boolean {
  if (left === right) return true
  if (typeof left !== 'object' || typeof right !== 'object' || left === null || right === null) return false
  if (Array.isArray(left) !== Array.isArray(right)) return false
  const held = left as Readonly<Record<string, unknown>>
  const next = right as Readonly<Record<string, unknown>>
  const keys = Object.keys(held)
  return keys.length === Object.keys(next).length && keys.every((key) => Object.hasOwn(next, key) && isSameValue(held[key], next[key]))
}

/** @purity pure */
export function fieldOf(value: unknown, key: string): unknown {
  return value instanceof Object ? (value as Readonly<Record<string, unknown>>)[key] : undefined
}

/** @purity pure */
export function keyOutsideOf(row: object, allowed: object): string | undefined {
  return Object.keys(row).find((key) => !Object.hasOwn(allowed, key))
}

// Spec: T-108, JDG-3267, JDG-3268
// Why: the one applier of the nine edit commands; a pointer both set and cleared, or one off the clear list, is refused.
/** @purity pure */
export function editedRecord<T extends object, S extends object, C extends string>(
  held: T,
  edit: SetAndClear<S, C>,
  groups: readonly string[],
  clears: readonly C[],
): EditedRecord<T> {
  const setPointers = edit.set === undefined ? [] : leafPointersOf(edit.set, groups, '')
  const clear: readonly string[] = edit.clear ?? []
  const both = clear.find((pointer) => setPointers.includes(pointer))
  if (both !== undefined) return { ok: false, pointer: both, fault: 'fieldSetAndCleared' }
  const unlisted = clear.find((pointer) => !(clears as readonly string[]).includes(pointer))
  if (unlisted !== undefined) return { ok: false, pointer: unlisted, fault: 'malformedRequest' }
  let row: Record<string, unknown> = Object.fromEntries(Object.entries(held))
  for (const pointer of setPointers) {
    const keys = keysOfPointer(pointer)
    row = withLeafAt(row, keys, valueAt(edit.set as object, keys))
  }
  for (const pointer of clear) row = withoutLeafAt(row, keysOfPointer(pointer))
  return { ok: true, record: row as unknown as T, setPointers }
}

/** @purity pure */
function valueAt(value: object, keys: readonly string[]): unknown {
  let at: unknown = value
  for (const key of keys) at = (at as Record<string, unknown>)[key]
  return at
}

// Spec: T-108
// Why: the one tail of the record edits: refused, no edit (the document itself), or the written record placed.
/** @purity pure */
export function editResultOfWrittenRecord<T>(
  document: Document,
  held: T,
  record: T,
  refusals: readonly Refusal[],
  placed: (record: T) => Document,
): EditResult {
  if (refusals.length > 0) return refusedEdit(refusals)
  if (isSameValue(held, record)) return acceptedEdit(document)
  return acceptedEdit(placed(record))
}

/** @purity pure */
export function withRowReplaced<T>(rows: readonly T[], held: T, record: T): readonly T[] {
  return rows.map((one) => (one === held ? record : one))
}

// Spec: T-108, AV-4
/** @purity pure */
export function unwrittenEditRefusal(command: string, unwritten: { readonly pointer: string; readonly fault: UnwrittenEditFault }): Refusal {
  const what = unwritten.fault === 'fieldSetAndCleared' ? 'is both set and cleared' : 'is not a property this command clears'
  return reject(command, 'T-108', `${unwritten.pointer} ${what}`, unwritten.fault)
}

// Spec: IV-14, T-108, JDG-3261
// Why: a command's date-time is the one GRS JSON form (seconds written, no zone) and names an instant as IV-14 reads it;
// the read of a file keeps its own reading (CR-920 settles zones there), so only the command side is this strict.
const COMMAND_DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/
const COMMAND_DAY = /^\d{4}-\d{2}-\d{2}$/

/** @purity pure */
export function isCommandDateTime(value: unknown): value is string {
  return typeof value === 'string' && COMMAND_DATE_TIME.test(value) && instantOf(value) !== null
}

/** @purity pure */
export function isCommandDay(value: unknown): value is string {
  return typeof value === 'string' && COMMAND_DAY.test(value) && dayOf(value) !== null
}

// Spec: AV-4, IV-25, JDG-3185, JDG-3314
// Why: the command reads the address as the document invariant IV-25 reads it, through T-220 itself.
/** @purity pure */
export function isRefusedHyperlinkAddress(address: string): boolean {
  const probe = { commentBoxes: [{ hyperlinkAddress: address }] } as unknown as ScheduleData
  return scheduleViolations(probe, {}, ['IV-25']).length > 0
}

// Spec: AV-4, JDG-3314
/** @purity pure */
export function hyperlinkRefusals(command: string, address: string | undefined): readonly Refusal[] {
  if (address === undefined || !isRefusedHyperlinkAddress(address)) return []
  const what = `the link address may not start with javascript:, vbscript:, data:: ${address}`
  return [reject(command, 'AV-4', what, 'hyperlinkSchemeNotAllowed')]
}

// <generated -- do not edit by hand>
// From docs/spec/_source/document-commands.json (table T-108, DocumentCommand).
// Spec: T-108
export type DocumentCommand =
  | TaskCommand
  | TaskGroupCommand
  | DependencyCommand
  | AnnotationCommand
  | ResourceCommand
  | CalendarCommand
  | ProjectCommand
  | WholeScheduleShiftCommand
  | BaselineTaskCommand
  | ChangeLogCommand
  | DocumentSettingsCommand

// Spec: T-108
// Why: the router reads the commands of each union here rather than a hand copy (check 69).
const COMMAND_KINDS_BY_UNION = {
  TaskCommand: [
    'createTask',
    'deleteTask',
    'pasteTasks',
    'editTask',
    'editTaskNotes',
    'setTaskProgressStatus',
    'beginTaskActual',
    'switchTaskToNextProgressStatus',
    'moveTaskToTaskGroup',
    'editTaskStyle',
  ],
  TaskGroupCommand: [
    'createTaskGroup',
    'deleteTaskGroup',
    'pasteTaskGroupSubtree',
    'editTaskGroup',
    'reorderTaskGroupSiblings',
    'setTaskGroupShowMode',
    'expandOneLevel',
    'expandBelow',
    'collapseBelow',
    'retractIntoParent',
    'setTaskGroupShowModesToAutomaticExceptHidden',
    'moveTaskGroup',
  ],
  DependencyCommand: ['createDependency', 'deleteDependency', 'deleteDependencyAt', 'setDependencyLag'],
  AnnotationCommand: [
    'createCommentBox',
    'deleteCommentBox',
    'editCommentBox',
    'bringCommentBoxToFront',
    'createHighlightBox',
    'deleteHighlightBox',
    'editHighlightBox',
    'bringHighlightBoxToFront',
  ],
  ResourceCommand: [
    'createResource',
    'editResource',
    'deleteResources',
    'deleteUnreferencedResources',
    'createAssignment',
    'deleteAssignment',
  ],
  CalendarCommand: ['replaceCalendarRules'],
  ProjectCommand: ['editProject', 'setStatusDateToNow', 'setScheduleDataTimeZone', 'shiftScheduleByMinutes'],
  WholeScheduleShiftCommand: ['shiftScheduleToStartDay'],
  BaselineTaskCommand: ['copyPlanToBaselineTasks'],
  ChangeLogCommand: ['createChangeLogEntry'],
  DocumentSettingsCommand: [
    'editDocumentSettings',
    'editTableWindow',
    'pinTaskGroup',
    'unpinTaskGroup',
    'zoomToFit',
    'verticalZoomIn',
    'verticalZoomOut',
    'verticalZoomTo',
    'editVerticalZoom',
  ],
} as const
// </generated>

type AggregateEdit = (
  document: Document,
  command: DocumentCommand,
  limits: SettingsLimits,
  defaultTaskGroupName: string,
  drawnTips: DrawnTipLanePercents,
  authorship: ChangeLogAuthorship | undefined,
  isDelayFix: boolean,
) => EditResult

/** @purity pure */
function routes<K extends readonly string[]>(
  kinds: K,
  run: AggregateEdit,
): Record<K[number], AggregateEdit> {
  const table: Record<string, AggregateEdit> = {}
  for (const kind of kinds) {
    table[kind] = run
  }
  return table as Record<K[number], AggregateEdit>
}

const ROUTE_TABLE: Record<DocumentCommand['type'], AggregateEdit> = {
  ...routes(COMMAND_KINDS_BY_UNION.TaskCommand, (document, command, _limits, defaultTaskGroupName, drawnTips, _authorship, isDelayFix) =>
    editTask(document, command as TaskCommand, defaultTaskGroupName, drawnTips, isDelayFix),
  ),
  ...routes(COMMAND_KINDS_BY_UNION.TaskGroupCommand, (document, command, _limits, defaultTaskGroupName, drawnTips) =>
    editTaskGroup(document, command as TaskGroupCommand, defaultTaskGroupName, drawnTips),
  ),
  ...routes(COMMAND_KINDS_BY_UNION.DependencyCommand, (document, command) =>
    editDependency(document, command as DependencyCommand),
  ),
  ...routes(COMMAND_KINDS_BY_UNION.AnnotationCommand, (document, command, _limits, _name, drawnTips) =>
    editAnnotation(document, command as AnnotationCommand, drawnTips),
  ),
  ...routes(COMMAND_KINDS_BY_UNION.ResourceCommand, (document, command) =>
    editResource(document, command as ResourceCommand),
  ),
  ...routes(COMMAND_KINDS_BY_UNION.CalendarCommand, (document, command) =>
    editCalendar(document, command as CalendarCommand),
  ),
  ...routes(COMMAND_KINDS_BY_UNION.ProjectCommand, (document, command, _limits, _name, _drawnTips, authorship) =>
    editProject(document, command as ProjectCommand, authorship?.changedAt),
  ),
  ...routes(COMMAND_KINDS_BY_UNION.WholeScheduleShiftCommand, (document, command) => wholeScheduleShifted(document, command as WholeScheduleShiftCommand)),
  ...routes(COMMAND_KINDS_BY_UNION.BaselineTaskCommand, (document, command) =>
    editBaselineTask(document, command as BaselineTaskCommand),
  ),
  ...routes(COMMAND_KINDS_BY_UNION.ChangeLogCommand, (document, command, _limits, _name, _drawnTips, authorship) =>
    editChangeLog(document, command as ChangeLogCommand, authorship),
  ),
  ...routes(COMMAND_KINDS_BY_UNION.DocumentSettingsCommand, (document, command, limits) =>
    editDocumentSettings(document, command as DocumentSettingsCommand, limits),
  ),
}

const ROUTES: ReadonlyMap<string, AggregateEdit> = new Map(Object.entries(ROUTE_TABLE))

// Spec: IMPS-764, T-108
// Why: the fields grs-commands.schema.json gives a date-time; '*' is each item of a list.
const COMMAND_DATE_TIMES: Readonly<Record<string, readonly (readonly string[])[]>> = {
  editProject: [['set', 'startDate'], ['set', 'statusDate']],
  createTask: [['start'], ['finish']],
  editTask: [['set', 'start'], ['set', 'finish'], ['set', 'deadline']],
  setTaskProgressStatus: [['actualStart'], ['actualStop'], ['plannedResume'], ['actualFinish']],
  beginTaskActual: [['releasedPlace', 'start'], ['releasedPlace', 'finish']],
  switchTaskToNextProgressStatus: [['actualToRestore', 'actualStart'], ['actualToRestore', 'actualFinish'], ['actualToRestore', 'actualStop']],
  createCommentBox: [['leaderTarget', 'dateTime']],
  editCommentBox: [['set', 'leaderTarget', 'dateTime']],
}

// Why: the day arguments are days of the calendar (IMPS-764): the offset and the fraction drop, the day stays.
const COMMAND_CALENDAR_DAYS: Readonly<Record<string, readonly (readonly string[])[]>> = {
  replaceCalendarRules: [['exceptions', '*', 'fromDate'], ['exceptions', '*', 'toDate']],
  createHighlightBox: [['firstDay'], ['lastDay']],
  editHighlightBox: [['set', 'firstDay'], ['set', 'lastDay']],
  editDocumentSettings: [['set', 'fitDayRange', 'firstDay'], ['set', 'fitDayRange', 'lastDay'], ['set', 'scrollPosition', 'leftEdgeDay']],
  editTableWindow: [['set', 'columnFilters', '*', 'firstDay'], ['set', 'columnFilters', '*', 'lastDay']],
  shiftScheduleToStartDay: [['newStartDay']],
}

interface CommandText {
  readonly path: readonly string[]
  readonly column: TextColumn
  // Why: the column has an MSPDI element, its own name with a capital; a passthrough element of that name is dropped once the column is written (IMPS-2228).
  readonly hasMspdiElement?: true
}

// Spec: IMPS-2225, T-108
// Why: the texts a command carries into a text column of the document, each with the column whose limit it meets; '*' is each item of a list.
const COMMAND_TEXTS: Readonly<Record<string, readonly CommandText[]>> = {
  editTask: [
    { path: ['set', 'name'], column: 'Task.name', hasMspdiElement: true },
    { path: ['set', 'notes'], column: 'Task.notes', hasMspdiElement: true },
    { path: ['set', 'grs', 'aiUsageNote'], column: 'Task.grs.aiUsageNote' },
    { path: ['set', 'hyperlinkAddress'], column: 'Task.hyperlinkAddress', hasMspdiElement: true },
    { path: ['set', 'hyperlink'], column: 'Task.hyperlink', hasMspdiElement: true },
  ],
  createTaskGroup: [{ path: ['name'], column: 'TaskGroup.name' }],
  editTaskGroup: [
    { path: ['set', 'name'], column: 'TaskGroup.name' },
    { path: ['set', 'allowedEditorGroupName'], column: 'TaskGroup.allowedEditorGroupName' },
    { path: ['set', 'hyperlinkAddress'], column: 'TaskGroup.hyperlinkAddress' },
    { path: ['set', 'hyperlink'], column: 'TaskGroup.hyperlink' },
  ],
  editCommentBox: [
    { path: ['set', 'text'], column: 'CommentBox.text' },
    { path: ['set', 'hyperlinkAddress'], column: 'CommentBox.hyperlinkAddress' },
    { path: ['set', 'hyperlink'], column: 'CommentBox.hyperlink' },
  ],
  createResource: [{ path: ['name'], column: 'Resource.name' }],
  editResource: [{ path: ['set', 'name'], column: 'Resource.name', hasMspdiElement: true }],
  editProject: [
    { path: ['set', 'title'], column: 'Project.title', hasMspdiElement: true },
    { path: ['set', 'name'], column: 'Project.name', hasMspdiElement: true },
    { path: ['set', 'subject'], column: 'Project.subject', hasMspdiElement: true },
    { path: ['set', 'category'], column: 'Project.category', hasMspdiElement: true },
    { path: ['set', 'company'], column: 'Project.company', hasMspdiElement: true },
    { path: ['set', 'manager'], column: 'Project.manager', hasMspdiElement: true },
    { path: ['set', 'author'], column: 'Project.author', hasMspdiElement: true },
  ],
  replaceCalendarRules: [{ path: ['exceptions', '*', 'name'], column: 'Exception.name' }],
  createChangeLogEntry: [
    { path: ['changeDescription'], column: 'ChangeLogEntry.changeDescription' },
    { path: ['affectedArea'], column: 'ChangeLogEntry.affectedArea' },
    { path: ['reason'], column: 'ChangeLogEntry.reason' },
    { path: ['remarks'], column: 'ChangeLogEntry.remarks' },
  ],
  editTableWindow: [{ path: ['set', 'columnFilters', '*', 'hiddenValues', '*'], column: 'ColumnFilter.hiddenValues' }],
}

// Why: the key the refusal names starts inside 'set', as the caller wrote the column (grs.aiUsageNote).
const COMMAND_SET_KEY = 'set'

/** @purity pure */
function keyPathJoined(keyPath: string, step: string): string {
  if (keyPath === '' && step === COMMAND_SET_KEY) return ''
  return keyPath === '' ? step : `${keyPath}.${step}`
}

// Spec: IMPS-2225
// Why: the key path of the first text over the limit, with nesting joined by '.' and an item of a list named '[n]'.
/** @purity pure */
function overLongTextKeyOf(value: unknown, path: readonly string[], bounds: TextBounds, keyPath: string): string | null {
  const [step, ...rest] = path
  if (step === undefined) return typeof value === 'string' && !isWithinBounds(codePointCountOf(value), bounds) ? keyPath : null
  if (step === '*') {
    if (!Array.isArray(value)) return null
    for (let index = 0; index < value.length; index += 1) {
      const found = overLongTextKeyOf(value[index], rest, bounds, `${keyPath}[${index}]`)
      if (found !== null) return found
    }
    return null
  }
  if (value === null || typeof value !== 'object' || !Object.hasOwn(value, step)) return null
  return overLongTextKeyOf((value as Readonly<Record<string, unknown>>)[step], rest, bounds, keyPathJoined(keyPath, step))
}

type TextBounds = { readonly min: number; readonly max: number }

/** @purity pure */
function isWithinBounds(count: number, { min, max }: TextBounds): boolean {
  return count >= min && count <= max
}

// Spec: IMPS-2225, AG-3, AG-9a
// Why: the command is refused, never cut: a caller told nothing would not know the text was shortened.
/** @purity pure */
function overLongTextRefusals(command: DocumentCommand): readonly Refusal[] {
  for (const { path, column } of COMMAND_TEXTS[command.type] ?? []) {
    const { min, max } = TEXT_COLUMN_LENGTHS[column]
    const keyPath = overLongTextKeyOf(command, path, { min, max }, '')
    if (keyPath === null) continue
    const what = `${keyPath} must hold ${min} to ${max} characters${removalHintOf(command, path, keyPath)}`
    return [reject(command.type, 'IMPS-2225', what, 'malformedRequest')]
  }
  return []
}

// Why: read when asked, not at load: edit-task-group imports this module back.
/** @purity pure */
function clearsOf(type: string): readonly string[] {
  if (type === 'editTask') return EDIT_TASK_CLEARS
  if (type === 'editTaskGroup') return acceptedTaskGroupClears()
  if (type === 'editCommentBox') return commentBoxClears()
  if (type === 'editResource') return EDIT_RESOURCE_CLEARS
  return type === 'editProject' ? EDIT_PROJECT_CLEARS : []
}

// Spec: IMPS-2225
// Why: an empty text never clears a column (OMPV); the refusal names the clear that does, when the command has one.
/** @purity pure */
function removalHintOf(command: DocumentCommand, path: readonly string[], keyPath: string): string {
  const [step, ...rest] = path
  const clearPath = `/${rest.join('/')}`
  const isClearable = step === COMMAND_SET_KEY && clearsOf(command.type).includes(clearPath)
  return isClearable && valueAtPath(command, path) === '' ? `; to remove ${keyPath}, list ${clearPath} in clear` : ''
}

/** @purity pure */
function valueAtPath(value: unknown, path: readonly string[]): unknown {
  let held = value
  for (const step of path) {
    if (held === null || typeof held !== 'object' || !Object.hasOwn(held, step)) return undefined
    held = (held as Readonly<Record<string, unknown>>)[step]
  }
  return held
}

interface PassthroughHolder {
  readonly grs?: { readonly passthrough?: Readonly<Record<string, unknown>> }
}

// Why: the schema keeps no empty passthrough (minProperties 1), and a grs holding nothing else goes with it.
/** @purity pure */
function withoutPassthroughLeaves<T extends PassthroughHolder>(row: T, leaves: readonly string[]): T {
  const held = row.grs?.passthrough
  if (held === undefined || !leaves.some((leaf) => Object.hasOwn(held, leaf))) return row
  const kept = Object.entries(held).filter(([leaf]) => !leaves.includes(leaf))
  if (kept.length > 0) return { ...row, grs: { ...row.grs, passthrough: Object.fromEntries(kept) } }
  const { passthrough: _emptied, ...grs } = row.grs ?? {}
  if (Object.keys(grs).length > 0) return { ...row, grs }
  const { grs: _gone, ...rest } = row
  return rest as T
}

/** @purity pure */
function mspdiElementOf(column: TextColumn): string {
  const name = column.slice(column.lastIndexOf('.') + 1)
  return name.charAt(0).toUpperCase() + name.slice(1)
}

// Spec: IMPS-2228
// Why: an MSPDI element too long for its column stays in passthrough; once the column is written, the element would
// otherwise come back on the next write or after the column is cleared.
/** @purity pure */
function withWrittenColumnsUnheld(document: Document, command: DocumentCommand): Document {
  // Why: editTaskNotes carries parts of the notes, never the notes, yet an accepted one always writes them.
  const leaves = command.type === 'editTaskNotes' ? [mspdiElementOf('Task.notes')] : (COMMAND_TEXTS[command.type] ?? []).flatMap((one) =>
    one.hasMspdiElement === true && typeof valueAtPath(command, one.path) === 'string' ? [mspdiElementOf(one.column)] : [])
  if (leaves.length === 0) return document
  const data = document.scheduleData
  const isTaskRow = command.type === 'editTask' || command.type === 'editTaskNotes'
  const rowKey = valueAtPath(command, [isTaskRow ? 'taskUid' : 'resourceUid'])
  // Trap: a write that changed nothing answers the same document (FR-031), so a row with nothing to drop stays the same object.
  if (isTaskRow) {
    const tasks = rowsWithoutLeaves(data.tasks, rowKey, leaves)
    return tasks === data.tasks ? document : withScheduleData(document, { tasks })
  }
  if (command.type === 'editResource') {
    const resources = rowsWithoutLeaves(data.resources, rowKey, leaves)
    return resources === data.resources ? document : withScheduleData(document, { resources })
  }
  const project = data.project === undefined ? undefined : withoutPassthroughLeaves(data.project, leaves)
  return project === data.project ? document : withScheduleData(document, { project })
}

/** @purity pure */
function rowsWithoutLeaves<T extends PassthroughHolder & { readonly uid: number }>(
  rows: readonly T[] | undefined,
  rowKey: unknown,
  leaves: readonly string[],
): readonly T[] | undefined {
  const held = rows?.find((row) => row.uid === rowKey)
  if (rows === undefined || held === undefined) return rows
  const unheld = withoutPassthroughLeaves(held, leaves)
  return unheld === held ? rows : rows.map((row) => (row === held ? unheld : row))
}

/** @purity pure */
function withCellConverted(value: unknown, path: readonly string[], convert: (text: string) => string | null): unknown {
  const [key, ...rest] = path
  if (key === undefined) return typeof value === 'string' ? (convert(value) ?? value) : value
  if (key === '*') return Array.isArray(value) ? value.map((one: unknown) => withCellConverted(one, rest, convert)) : value
  if (value === null || typeof value !== 'object' || !Object.hasOwn(value, key)) return value
  const cells: Readonly<Record<string, unknown>> = { ...value }
  return { ...cells, [key]: withCellConverted(cells[key], rest, convert) }
}

// Spec: IMPS-764, IV-14
// Why: converted before the form check, so it refuses only a text no conversion reads; only an offset needs the document's zone.
/** @purity pure */
function commandInDocumentTimeZone(document: Document, command: DocumentCommand): DocumentCommand {
  const dateTimes = COMMAND_DATE_TIMES[command.type] ?? []
  const days = COMMAND_CALENDAR_DAYS[command.type] ?? []
  if (dateTimes.length === 0 && days.length === 0) return command
  /** @purity pure */
  const toZone = (text: string): string | null => {
    const day = convertedDateTimeOf(text, 0, 0, true)
    if (!day.isOffsetDropped) return day.text
    const zoneMinutes = zoneClockOf(scheduleDataZoneKeyOf(document.scheduleData)).offsetMinutes
    return convertedDateTimeOf(text, zoneMinutes, zoneMinutes).text
  }
  const toDay = (text: string): string | null => convertedDateTimeOf(text, 0, 0, true).text
  const converted = dateTimes.reduce<unknown>((one, path) => withCellConverted(one, path, toZone), command)
  return days.reduce<unknown>((one, path) => withCellConverted(one, path, toDay), converted) as DocumentCommand
}

// Spec: CP-9, T-108, IMPS-2225, IMPS-2228
/** @purity pure */
export function editDocument(
  document: Document,
  command: DocumentCommand,
  limits: SettingsLimits,
  defaultTaskGroupName: string,
  // Spec: IMPS-833
  drawnTips: DrawnTipLanePercents = NO_DRAWN_TIPS,
  // Spec: IMPS-2126, IMPS-2127, IMPS-2155, FA-11, IMPS-2363
  authorship?: ChangeLogAuthorship,
  isDelayFix = false,
): EditResult {
  const run = ROUTES.get(command.type)
  if (run === undefined) {
    return refusedEdit([
      {
        command: command.type,
        rule: 'T-108',
        what: `no aggregate owns the command type '${command.type}'`,
      },
    ])
  }
  const overLong = overLongTextRefusals(command)
  if (overLong.length > 0) return refusedEdit(overLong)
  const inDocumentZone = commandInDocumentTimeZone(document, command)
  const result = run(document, inDocumentZone, limits, defaultTaskGroupName, drawnTips, authorship, isDelayFix)
  const unheld = result.ok ? { ...result, document: withWrittenColumnsUnheld(result.document, inDocumentZone) } : result
  const ordered = withinActualOrder(document, inDocumentZone, unheld)
  const limited = withinUidCeiling(inDocumentZone, ordered)
  return withCarriedPositionsKept(document, withReusedUidRefused(document, inDocumentZone, limited))
}

// Spec: CD-7, AT-183, AT-187, AT-191, AT-195
// Why: each list a carried element may follow, with the key that names the row it follows.
const CARRIED_POSITIONS = [
  { rows: 'calendars', carried: 'passthroughCalendars', key: 'precedingCalendarUid' },
  { rows: 'tasks', carried: 'passthroughTasks', key: 'precedingTaskUid' },
  { rows: 'resources', carried: 'passthroughResources', key: 'precedingResourceUid' },
  { rows: 'assignments', carried: 'passthroughAssignments', key: 'precedingAssignmentUid' },
] as const

type CarriedElement = Readonly<Record<string, unknown>>

// Spec: CD-7, JDG-3613
// Why: one place after every command, so each way a row goes (a cascade, a whole subtree, a bundle) is covered, and
// the undo step holds the keys as they were. A moved row keeps its uid, so its key is never rewritten.
/** @purity pure */
function withCarriedPositionsKept(before: Document, result: EditResult): EditResult {
  if (!result.ok || result.document.scheduleData === before.scheduleData) return result
  const parts: Record<string, readonly CarriedElement[]> = {}
  for (const position of CARRIED_POSITIONS) {
    const held = before.scheduleData[position.rows] as readonly { readonly uid: number }[] | undefined
    const rows = result.document.scheduleData[position.rows] as readonly { readonly uid: number }[] | undefined
    const carried = result.document.scheduleData[position.carried] as readonly CarriedElement[] | undefined
    if (held === undefined || held === rows || carried === undefined || carried.length === 0) continue
    const written = position.rows === 'tasks' ? tasksInTreeOrder(before.scheduleData.tasks ?? []) : held
    const moved = keysAfterDeletion(written, rows ?? NO_ROWS)
    if (!carried.some((element) => moved.has(element[position.key]))) continue
    parts[position.carried] = carriedInWrittenOrder(carried, position.key, written).map((element) =>
      carriedElementRekeyed(element, position.key, moved),
    )
  }
  if (Object.keys(parts).length === 0) return result
  return acceptedEdit(withScheduleData(result.document, parts), result.report)
}

// Spec: CD-7, DV-4
// Why: each deleted uid maps to the nearest row before it that stays, or to undefined when none stays before it;
// `held` stands in the order MSPDI is written in.
/** @purity pure */
function keysAfterDeletion(
  held: readonly { readonly uid: number }[],
  rows: readonly { readonly uid: number }[],
): ReadonlyMap<unknown, number | undefined> {
  const kept = new Set(rows.map((row) => row.uid))
  const moved = new Map<number, number | undefined>()
  let nearest: number | undefined
  for (const row of held) {
    if (kept.has(row.uid)) nearest = row.uid
    else moved.set(row.uid, nearest)
  }
  return moved
}

// Spec: CD-7
// Why: elements that name one row are written in list order, so two keys that become one keep their old places only
// when the list stands in the written order: no key first, a key no row holds last.
/** @purity pure */
function carriedInWrittenOrder(
  carried: readonly CarriedElement[],
  key: string,
  written: readonly { readonly uid: number }[],
): readonly CarriedElement[] {
  const placeOf = new Map<unknown, number>(written.map((row, at) => [row.uid, at]))
  /** @purity pure */
  const placeOfElement = (element: CarriedElement): number =>
    element[key] === undefined ? -1 : (placeOf.get(element[key]) ?? written.length)
  return [...carried].sort((a, b) => placeOfElement(a) - placeOfElement(b))
}

// Spec: CD-7
/** @purity pure */
function carriedElementRekeyed(
  element: CarriedElement,
  key: string,
  moved: ReadonlyMap<unknown, number | undefined>,
): CarriedElement {
  const named = element[key]
  if (!moved.has(named)) return element
  return withOptional(element, key, moved.get(named))
}

// Spec: IMPS-403
/** @purity pure */
function withinActualOrder(document: Document, command: DocumentCommand, result: EditResult): EditResult {
  if (!result.ok) return result
  const refusal = actualOrderRefusalOf(document, result.document, command.type)
  return refusal === null ? result : refusedEdit([refusal])
}

// Trap: the uid column's own bound (2147483647, JDG-3564); the fallback is never reached while that column holds a max.
const UID_CEILING = COLUMN_SHAPES.Task['uid']?.max ?? Number.MAX_SAFE_INTEGER

// Spec: AT-20, TC-2
// Why: JDG-3803: a document whose uid reached the ceiling takes no new row; one check covers every command that issues a uid.
/** @purity pure */
function withinUidCeiling(command: DocumentCommand, result: EditResult): EditResult {
  if (!result.ok || (result.document.scheduleData.highestIssuedUid ?? 0) <= UID_CEILING) return result
  const what = `the document has issued uid ${UID_CEILING}, the last one, so nothing new can be added`
  return refusedEdit([reject(command.type, 'AT-20', what, 'uidLimitReached')])
}

// Spec: IMPS-2392, IV-1
/** @purity pure */
function withReusedUidRefused(before: Document, command: DocumentCommand, result: EditResult): EditResult {
  if (!result.ok) return result
  const highestBefore = before.scheduleData.highestIssuedUid ?? 0
  const highestAfter = result.document.scheduleData.highestIssuedUid ?? 0
  if (highestAfter <= highestBefore) return result

  const listsBefore = listsOf(before.scheduleData)
  const listsAfter = listsOf(result.document.scheduleData)
  for (const listName of ['tasks', 'resources', 'assignments', 'calendars'] as const) {
    const hasNewRow = listsAfter[listName].length > listsBefore[listName].length
    if (!hasNewRow) continue
    const seenUids = new Set<number>()
    for (const { uid } of listsAfter[listName]) {
      const isInIssuedRange = uid > highestBefore && uid <= highestAfter
      if (!isInIssuedRange) continue
      if (seenUids.has(uid)) return refusedEdit([reject(command.type, 'IV-1', `the uid ${uid} is already in use in ${listName}`)])
      seenUids.add(uid)
    }
  }
  return result
}

// <generated -- do not edit by hand>
// Single source of truth:
//   docs/spec/_source/settings.json (table T-206, which names table T-201)
// Rebuild: npm run gen   ||   npm run gen:check fails on drift.
// Spec: T-206
export const NOT_STORED_ZOOM_BOUNDS: {
  readonly 'S-97': number
  readonly 'S-98': number
} = {
  'S-97': 0.02,
  'S-98': 384,
}
// </generated>
