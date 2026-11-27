// File: EditDocument: routes each document command to the aggregate that owns it.
// @unit      UF-10  (docs/spec/05-07-design.md, table T-075)
// @component EditDocument, layer UseCase (table T-062)
// @purity    pure
// @publishes table T-064 row PI-9
// The region at the foot is generated from docs/spec/_source/settings.json (table T-206);
// do not edit by hand inside it: rebuild with npm run gen.

import type { Document } from '../../entity/document-model/document/document'
import type { DocumentSettings } from '../../entity/document-model/document-settings/document-settings'
import type {
  Assignment,
  BaselineTask,
  Calendar,
  CommentBox,
  HighlightBox,
  Resource,
  ScheduleData,
  Task,
  TaskGroup,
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
export { cycleTaskPlanActualState } from './edit-task'
export { recountedPercentComplete } from './percent-complete'
export type { TaskGroupCommand } from './edit-task-group'
export { wbsSubtreesOf } from './edit-task-group'
export { pastedUidsOf } from './task-paste'
export { levelZeroWritesFor, showModeWritesFor } from './task-group-folding'
export type { ShowModeEvent } from './task-group-folding'
export { searchJumpCommands, searchJumpReachOf, searchJumpWrites, shownTasksRevealWrites } from './search-jump'
export type { SearchJumpPlan, SearchJumpTarget, UnstoredZoom } from './search-jump'
export { confirmationOwedBy, confirmationOwedByResourceDeletion } from './deletion-confirmations'
export type { DeletionQuestion } from './deletion-confirmations'
export type { DependencyCommand, DependencyEdge } from './edit-dependency'
export type { AnnotationCommand, AnnotationAnchor, HighlightRange } from './edit-annotation'
export type { ResourceCommand } from './edit-resource'
export type { CalendarCommand } from './edit-calendar'
export type { ProjectCommand, ProjectProfileFields } from './edit-project'
export { timeShiftPreviewOf } from './edit-project'
export type { WholeScheduleShiftCommand } from './whole-schedule-shift'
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
  baseChangeCommandOf,
  baseTimeZonesAfterChange,
  TABLE_WINDOW_NAMES,
  tableWindowEditOf,
  tableWindowOf,
  tableWindowsKeptIn,
} from './edit-document-settings'

import { editTask, type TaskCommand } from './edit-task'
import { editTaskGroup, type TaskGroupCommand } from './edit-task-group'
import { editDependency, type DependencyCommand } from './edit-dependency'
import { editAnnotation, type AnnotationCommand } from './edit-annotation'
import { editResource, type ResourceCommand } from './edit-resource'
import { editCalendar, type CalendarCommand } from './edit-calendar'
import { editProject, type ProjectCommand } from './edit-project'
import { wholeScheduleShifted, type WholeScheduleShiftCommand } from './whole-schedule-shift'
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

// Spec: AG-9a
export type Refusal = CommandRefusal | InvariantRefusal

// Spec: AG-9a, AV-4
export interface CommandRefusal {
  readonly command: string
  readonly rule: string
  readonly reasonCategory?: 'bothEndsAreOneTask' | 'fieldSetAndCleared' | 'notImplemented' | 'hyperlinkSchemeNotAllowed'
  readonly what: string
}

// Spec: T-220
export type InvariantRow = `IV-${number}`

// Spec: AG-9a, FR-023, FR-076
export interface InvariantRefusal {
  readonly command?: never
  readonly rule: InvariantRow
  readonly reasonCategory?: never
  readonly at: string
  readonly what: string
}

// Spec: FR-028
export type EditResult =
  | { readonly ok: true; readonly document: Document; readonly report: EditReport }
  | { readonly ok: false; readonly refusals: readonly Refusal[] }

// Spec: FR-012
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
  reasonCategory?: CommandRefusal['reasonCategory'],
): Refusal {
  return reasonCategory === undefined
    ? { command, rule, what }
    : { command, rule, reasonCategory, what }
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
  | { readonly ok: false; readonly pointer: string }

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

// Spec: T-108, JDG-3267, JDG-3268
// Why: the one applier of the nine edit commands; a pointer both set and cleared is refused.
/** @purity pure */
export function editedRecord<T extends object, S extends object, C extends string>(
  held: T,
  edit: SetAndClear<S, C>,
  groups: readonly string[],
): EditedRecord<T> {
  const setPointers = edit.set === undefined ? [] : leafPointersOf(edit.set, groups, '')
  const clear: readonly string[] = edit.clear ?? []
  const both = clear.find((pointer) => setPointers.includes(pointer))
  if (both !== undefined) return { ok: false, pointer: both }
  let row = held as unknown as Record<string, unknown>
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
/** @purity pure */
export function setAndClearRefusal(command: string, pointer: string): Refusal {
  return reject(command, 'T-108', `${pointer} is both set and cleared`, 'fieldSetAndCleared')
}

const RUNNING_SCHEMES: readonly string[] = ['javascript:', 'vbscript:', 'data:']

/** @purity pure */
function isBlankChar(char: string | undefined): boolean {
  return char !== undefined && char.charCodeAt(0) <= 0x20
}

// Spec: AV-4, JDG-3185, JDG-3314
// Why: read as the browser reads it (no outer blanks or controls, no inner tabs or line breaks, any case).
/** @purity pure */
export function isRefusedHyperlinkAddress(address: string): boolean {
  const kept = [...address].filter((char) => char !== '\t' && char !== '\n' && char !== '\r')
  while (isBlankChar(kept[0])) kept.shift()
  while (isBlankChar(kept[kept.length - 1])) kept.pop()
  const read = kept.join('').toLowerCase()
  return RUNNING_SCHEMES.some((scheme) => read.startsWith(scheme))
}

// Spec: AV-4, JDG-3314
/** @purity pure */
export function hyperlinkRefusals(command: string, address: string | undefined): readonly Refusal[] {
  if (address === undefined || !isRefusedHyperlinkAddress(address)) return []
  const what = `the link address may not start with ${RUNNING_SCHEMES.join(', ')}: ${address}`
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
  | DocumentSettingsCommand

// Spec: T-108
// Why: the router reads the commands of each union here rather than a hand copy (check 69).
const COMMAND_KINDS_BY_UNION = {
  TaskCommand: [
    'createTask',
    'deleteTask',
    'pasteTasks',
    'editTask',
    'setTaskProgressStatus',
    'beginTaskActual',
    'cycleTaskProgressStatus',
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
  ProjectCommand: ['editProject', 'setScheduleDataTimeZone', 'shiftScheduleByMinutes'],
  WholeScheduleShiftCommand: ['shiftScheduleToStartDay'],
  DocumentSettingsCommand: [
    'editDocumentSettings',
    'editTableWindow',
    'pinTaskGroup',
    'unpinTaskGroup',
    'zoomToFit',
  ],
} as const
// </generated>

type AggregateEdit = (
  document: Document,
  command: DocumentCommand,
  limits: SettingsLimits,
  defaultTaskGroupName: string,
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
  ...routes(COMMAND_KINDS_BY_UNION.TaskCommand, (document, command, _limits, defaultTaskGroupName) =>
    editTask(document, command as TaskCommand, defaultTaskGroupName),
  ),
  ...routes(COMMAND_KINDS_BY_UNION.TaskGroupCommand, (document, command, _limits, defaultTaskGroupName) =>
    editTaskGroup(document, command as TaskGroupCommand, defaultTaskGroupName),
  ),
  ...routes(COMMAND_KINDS_BY_UNION.DependencyCommand, (document, command) =>
    editDependency(document, command as DependencyCommand),
  ),
  ...routes(COMMAND_KINDS_BY_UNION.AnnotationCommand, (document, command) =>
    editAnnotation(document, command as AnnotationCommand),
  ),
  ...routes(COMMAND_KINDS_BY_UNION.ResourceCommand, (document, command) =>
    editResource(document, command as ResourceCommand),
  ),
  ...routes(COMMAND_KINDS_BY_UNION.CalendarCommand, (document, command) =>
    editCalendar(document, command as CalendarCommand),
  ),
  ...routes(COMMAND_KINDS_BY_UNION.ProjectCommand, (document, command) => editProject(document, command as ProjectCommand)),
  // Spec: CM-99, UT-2
  ...routes(COMMAND_KINDS_BY_UNION.WholeScheduleShiftCommand, (document, command) => wholeScheduleShifted(document, command as WholeScheduleShiftCommand)),
  ...routes(COMMAND_KINDS_BY_UNION.DocumentSettingsCommand, (document, command, limits) =>
    editDocumentSettings(document, command as DocumentSettingsCommand, limits),
  ),
}

const ROUTES: ReadonlyMap<string, AggregateEdit> = new Map(Object.entries(ROUTE_TABLE))

// Spec: CP-9, T-108
/** @purity pure */
export function editDocument(
  document: Document,
  command: DocumentCommand,
  limits: SettingsLimits,
  defaultTaskGroupName: string,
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
  return run(document, command, limits, defaultTaskGroupName)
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
  'S-98': 240,
}
// </generated>
