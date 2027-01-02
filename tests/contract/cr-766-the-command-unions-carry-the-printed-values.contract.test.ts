// File: cr-766-the-command-unions-carry-the-printed-values.contract.test: CR-766 spec-only tests: the DocumentCommand unions carry the values table T-108 prints, under the names and columns it gives.

import { describe, expect, expectTypeOf, it } from 'vitest'

import type { Document } from '../../src/entity/document-model/document/document'
import type { ChangeLogEntry } from '../../src/entity/document-model/document-stamp/document-stamp'
import type { DocumentSettings } from '../../src/entity/document-model/document-settings/document-settings'
import type {
  Assignment,
  Calendar,
  CommentBox,
  Exception,
  HighlightBox,
  LeaderTarget,
  PredecessorLink,
  Project,
  Resource,
  ScheduleData,
  Task,
  TaskGroup,
  TaskStyle,
  WeekDay,
} from '../../src/entity/document-model/schedule/schedule-entities'
import { PROGRESS_STATUSES } from '../../src/entity/document-model/schedule/schedule-entities'
import type { RememberedActual } from '../../src/entity/document-model/screen-state/screen-state'
import type { AnnotationAnchor, HighlightRange } from '../../src/use-case/edit-document/edit-annotation'
import type { Lag } from '../../src/use-case/edit-document/edit-dependency'
import {
  editDocument,
  type DocumentCommand,
} from '../../src/use-case/edit-document/edit-document'
import type { SettingsLimits, TableWindow } from '../../src/use-case/edit-document/edit-document-settings'
import type { ProjectProfileFields } from '../../src/use-case/edit-document/edit-project'
import type { PastePlacement, ProgressStatusPlacement } from '../../src/use-case/edit-document/edit-task'
import { taskGroupDocument } from '../unit/cr-541-stage'
import { isUnimplemented, printedCommands, type PrintedCommand, type PrintedValue } from './cr-766-printed-commands'

// Why: each carried value as table T-108 prints it, "name:role:column:flags"; a field of a shape is "value.field".
const PRINTED_VALUES = {
  editProject: ['set:own::optional', 'clear:own::optional'],
  // Spec: CM-124
  setStatusDateToNow: [],
  setScheduleDataTimeZone: ['scheduleDataTimeZone:column:ScheduleData.scheduleDataTimeZone:'],
  shiftScheduleByElapsedMinutes: ['elapsedMinutes:own::'],
  shiftScheduleToStartDay: ['newStartDay:own::'],
  createTask: [
    'taskShape:column:TaskStyle.taskShape:optional',
    'milestoneShape:column:TaskStyle.milestoneShape:optional',
    'start:column:Task.start:',
    'finish:column:Task.finish:',
    'taskGroupId:column:Task.grs.taskGroupId:',
  ],
  deleteTask: ['taskUid:key:Task.uid:'],
  pasteTasks: [
    'sourceTaskUids:key:Task.uid:many',
    'placement:own::optional',
    'placement.shiftElapsedMinutes:own::',
    'placement.taskGroupIdBySourceTaskUid:own::',
  ],
  editTask: ['taskUid:key:Task.uid:', 'set:own::optional', 'clear:own::optional'],
  // Spec: CM-123
  editTaskNotes: [
    'taskUid:key:Task.uid:',
    'prependedText:own::optional',
    'appendedText:own::optional',
    'replacements:own::optional',
    'replacements.oldText:own::',
    'replacements.newText:own::',
  ],
  setTaskProgressStatus: [
    'taskUid:key:Task.uid:',
    'progressStatus:own::',
    'actualStart:column:Task.actualStart:optional',
    'actualStop:column:Task.actualStop:optional',
    'plannedResume:column:Task.plannedResume:optional',
    'actualFinish:column:Task.actualFinish:optional',
  ],
  beginTaskActual: [
    'taskUid:key:Task.uid:',
    'grabbedPoint:own::',
    'releasedPlace:own::',
    'releasedPlace.start:own::',
    'releasedPlace.finish:own::',
    'snapMinutes:own::',
  ],
  switchTaskToNextProgressStatus: [
    'taskUid:key:Task.uid:',
    'actualToRestore:own::optional',
    'actualToRestore.actualStart:column:Task.actualStart:optional',
    'actualToRestore.actualFinish:column:Task.actualFinish:optional',
    'actualToRestore.actualStop:column:Task.actualStop:optional',
    'snapMinutes:own::optional',
  ],
  moveTaskToTaskGroup: ['taskUid:key:Task.uid:', 'taskGroupId:column:Task.grs.taskGroupId:'],
  editTaskStyle: ['taskUid:key:Task.uid:', 'set:own::optional', 'clear:own::optional'],
  createTaskGroup: [
    'id:column:TaskGroup.id:',
    'parentTaskGroupId:column:TaskGroup.parentTaskGroupId:optional',
    'name:column:TaskGroup.name:optional',
    'representativeTaskUid:column:TaskGroup.representativeTaskUid:optional',
    'siblingIndex:column:TaskGroup.siblingIndex:',
    'showMode:column:TaskGroup.showMode:optional',
  ],
  deleteTaskGroup: ['taskGroupId:key:TaskGroup.id:'],
  pasteTaskGroupSubtree: [
    'sourceTaskGroupId:key:TaskGroup.id:',
    'parentTaskGroupId:column:TaskGroup.parentTaskGroupId:optional',
    'newTaskGroupIdBySourceTaskGroupId:own::',
    'showMode:column:TaskGroup.showMode:optional',
  ],
  editTaskGroup: ['taskGroupId:key:TaskGroup.id:', 'set:own::optional', 'clear:own::optional'],
  reorderTaskGroupSiblings: [
    'parentTaskGroupId:key:TaskGroup.parentTaskGroupId:optional',
    'orderedTaskGroupIds:key:TaskGroup.id:many',
  ],
  setTaskGroupShowMode: ['taskGroupId:key:TaskGroup.id:', 'showMode:column:TaskGroup.showMode:'],
  expandOneLevel: ['pressedTarget:own::'],
  expandBelow: ['pressedTarget:own::'],
  collapseBelow: ['pressedTarget:own::'],
  retractIntoParent: ['pressedTarget:own::'],
  setTaskGroupShowModesToAutomaticExceptHidden: [],
  moveTaskGroup: [
    'taskGroupId:key:TaskGroup.id:',
    'parentTaskGroupId:column:TaskGroup.parentTaskGroupId:optional',
    'siblingIndex:column:TaskGroup.siblingIndex:',
    'showMode:column:TaskGroup.showMode:optional',
  ],
  createDependency: [
    'predecessorUid:column:PredecessorLink.predecessorUid:',
    'successorUid:key:Task.uid:',
    'predecessorSide:own::',
    'successorSide:own::',
  ],
  deleteDependency: ['predecessorUid:key:PredecessorLink.predecessorUid:', 'successorUid:key:Task.uid:'],
  deleteDependencyAt: ['predecessorUid:key:PredecessorLink.predecessorUid:', 'successorUid:key:Task.uid:', 'index:own::'],
  setDependencyLag: ['predecessorUid:key:PredecessorLink.predecessorUid:', 'successorUid:key:Task.uid:', 'lag:own::'],
  // Spec: CM-122
  copyPlanToBaselineTasks: ['taskUids:key:Task.uid:optional,many'],
  replaceCalendarRules: [
    'workingDayTypes:column:WeekDay.dayType:optional,many',
    'weekStartDay:column:Project.weekStartDay:optional',
    'exceptions:column:Calendar.exceptions:optional',
    'workingTimes:own::optional',
  ],
  createResource: ['name:column:Resource.name:'],
  editResource: ['resourceUid:key:Resource.uid:', 'set:own::optional', 'clear:own::optional'],
  deleteResources: ['resourceUids:key:Resource.uid:many'],
  deleteUnreferencedResources: [],
  createAssignment: ['taskUid:column:Assignment.taskUid:', 'resourceUid:column:Assignment.resourceUid:'],
  deleteAssignment: ['taskUid:key:Assignment.taskUid:', 'resourceUid:key:Assignment.resourceUid:'],
  createCommentBox: ['commentBoxId:column:CommentBox.id:', 'leaderTarget:column:CommentBox.leaderTarget:'],
  deleteCommentBox: ['commentBoxId:key:CommentBox.id:'],
  editCommentBox: ['commentBoxId:key:CommentBox.id:', 'set:own::optional', 'clear:own::optional'],
  bringCommentBoxToFront: ['commentBoxId:key:CommentBox.id:'],
  createHighlightBox: [
    'highlightBoxId:column:HighlightBox.id:',
    'firstDay:column:HighlightBox.firstDay:',
    'lastDay:column:HighlightBox.lastDay:',
    'firstTaskGroupId:column:HighlightBox.firstTaskGroupId:',
    'lastTaskGroupId:column:HighlightBox.lastTaskGroupId:',
  ],
  deleteHighlightBox: ['highlightBoxId:key:HighlightBox.id:'],
  editHighlightBox: ['highlightBoxId:key:HighlightBox.id:', 'set:own::optional', 'clear:own::optional'],
  bringHighlightBoxToFront: ['highlightBoxId:key:HighlightBox.id:'],
  editDocumentSettings: ['set:own::optional', 'clear:own::optional'],
  editTableWindow: ['tableWindow:own::', 'set:own::optional', 'clear:own::optional'],
  pinTaskGroup: ['taskGroupId:key:TaskGroup.id:'],
  unpinTaskGroup: ['taskGroupId:key:TaskGroup.id:'],
  zoomToFit: [],
  // Spec: CM-117, CM-118, CM-119, CM-120
  verticalZoomIn: [],
  verticalZoomOut: [],
  verticalZoomTo: ['targetRatio:own::'],
  editVerticalZoom: ['set:own::optional'],
  // Spec: CM-121
  createChangeLogEntry: [
    'changeDescription:column:ChangeLogEntry.changeDescription:',
    'affectedArea:column:ChangeLogEntry.affectedArea:optional',
    'reason:column:ChangeLogEntry.reason:optional',
    'remarks:column:ChangeLogEntry.remarks:optional',
  ],
} as const

const { commands } = printedCommands()

const flagsOf = (value: PrintedValue): string =>
  [value.optional ? 'optional' : '', value.nonNull ? 'nonNull' : '', value.many ? 'many' : ''].filter(Boolean).join(',')
const lineOf = (name: string, value: PrintedValue): string => `${name}:${value.role}:${value.writes ?? ''}:${flagsOf(value)}`

// Why: the same reading the constant above was written from -- the top values, the fields of a shape one level down
// (not of a T-019 alternative), and the fields of each shape of a choice as values of the command itself.
const linesOf = (command: PrintedCommand): string[] => [
  ...command.values.flatMap((value) => [
    lineOf(value.name, value),
    ...value.fields.map((field) => lineOf(`${value.name}.${field.name}`, field)),
  ]),
  ...(command.choice?.shapes.flatMap((shape) => shape.fields.map((field) => lineOf(field.name, field))) ?? []),
]

interface Entities {
  readonly ScheduleData: ScheduleData
  readonly Project: Project
  readonly Task: Task
  readonly PredecessorLink: PredecessorLink
  readonly TaskGroup: TaskGroup
  readonly Calendar: Calendar
  readonly WeekDay: WeekDay
  readonly Exception: Exception
  readonly Resource: Resource
  readonly Assignment: Assignment
  readonly TaskStyle: TaskStyle
  readonly CommentBox: CommentBox
  readonly HighlightBox: HighlightBox
  readonly ChangeLogEntry: ChangeLogEntry
}

type Printed = typeof PRINTED_VALUES
type Kind = DocumentCommand['type']
type CommandOf<K> = Extract<DocumentCommand, { readonly type: K }>
type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false

// Why: a clear list that can name no pointer (CM-120, whose edit clears nothing) carries no value, and table T-108
// prints none for it; the generator still types it as readonly never[] (reported from CR-919 wave B).
type EmptyListKeysOf<U> = { [P in keyof U]-?: Required<U>[P] extends readonly never[] ? (readonly never[] extends Required<U>[P] ? P : never) : never }[keyof U]
type KeysOf<U> = U extends unknown ? Exclude<keyof U, 'type' | EmptyListKeysOf<U>> : never
type OptionalKeysOf<U> = U extends unknown
  ? Exclude<{ [P in keyof U]-?: Record<never, never> extends Pick<U, P> ? P : never }[keyof U], EmptyListKeysOf<U>>
  : never
type FieldOf<U, F> = U extends unknown ? (F extends keyof U ? Required<U>[F] : never) : never
type ValueAt<K, N> = N extends `${infer P}.${infer F}` ? FieldOf<NonNullable<FieldOf<CommandOf<K>, P>>, F> : FieldOf<CommandOf<K>, N>

type LineName<L> = L extends `${infer N}:${string}` ? N : never
type TopName<L> = L extends unknown ? (LineName<L> extends `${string}.${string}` ? never : LineName<L>) : never
type OptionalTopName<L> = L extends `${string}:${string}:${string}:${infer F}`
  ? F extends `${string}optional${string}`
    ? TopName<L>
    : never
  : never

type ColumnAt<T, C> = C extends `${infer H}.${infer R}`
  ? H extends keyof T
    ? ColumnAt<NonNullable<T[H]>, R>
    : `no column ${H}`
  : C extends keyof T
    ? NonNullable<T[C]>
    : `no column ${C & string}`
type ColumnType<W> = W extends `${infer E}.${infer C}`
  ? E extends keyof Entities
    ? ColumnAt<Entities[E], C>
    : `no entity ${E}`
  : W extends keyof DocumentSettings
    ? NonNullable<DocumentSettings[W]>
    : `no setting ${W & string}`
type Wanted<W, F> = F extends `${string}many${string}`
  ? readonly (F extends `${string}nonNull${string}` ? NonNullable<ColumnType<W>> : ColumnType<W>)[]
  : F extends `${string}nonNull${string}`
    ? NonNullable<ColumnType<W>>
    : ColumnType<W>

type NameMismatch = {
  [K in Kind]: K extends keyof Printed ? (Equal<KeysOf<CommandOf<K>>, TopName<Printed[K][number]>> extends true ? never : K) : K
}[Kind]
type OptionalMismatch = {
  [K in Kind]: K extends keyof Printed
    ? Equal<OptionalKeysOf<CommandOf<K>>, OptionalTopName<Printed[K][number]>> extends true
      ? never
      : K
    : K
}[Kind]
type ColumnMismatchOf<K, L> = L extends `${infer N}:${infer R}:${infer W}:${infer F}`
  ? R extends 'own'
    ? never
    : Equal<ValueAt<K, N>, Wanted<W, F>> extends true
      ? never
      : `${K & string} ${N}`
  : never
type ColumnMismatch = { [K in keyof Printed]: ColumnMismatchOf<K, Printed[K][number]> }[keyof Printed]

// Spec: T-108
describe('the constant these type checks read is table T-108 as printed', () => {
  it('it names the 57 commands of the table, in its order', () => {
    expect(Object.keys(PRINTED_VALUES)).toEqual(commands.map((command) => command.name))
  })

  it.each(commands.map((command) => [command.id, command.name, command] as const))('%s %s', (_id, name, command) => {
    expect([...(PRINTED_VALUES as Record<string, readonly string[]>)[name] ?? []]).toEqual(linesOf(command))
  })
})

// Spec: T-108, CM-38, T-019, CM-13
describe('DocumentCommand is the union of the 57 commands of table T-108', () => {
  it('the kinds are exactly the printed command names', () => {
    expectTypeOf<Kind>().toEqualTypeOf<keyof Printed>()
  })

  it('every command carries exactly the values its row names, the optional ones optional', () => {
    expectTypeOf<NameMismatch>().toEqualTypeOf<never>()
    expectTypeOf<OptionalMismatch>().toEqualTypeOf<never>()
  })

  it('a value that is a key or writes a column is typed by that column (narrowed where the table says null is not taken)', () => {
    expectTypeOf<ColumnMismatch>().toEqualTypeOf<never>()
  })

  it('the shapes are exported under the names the table gives, as the commands carry them', () => {
    expectTypeOf<AnnotationAnchor>().toEqualTypeOf<FieldOf<CommandOf<'createCommentBox'>, 'leaderTarget'>>()
    expectTypeOf<AnnotationAnchor>().toEqualTypeOf<LeaderTarget>()
    expectTypeOf<HighlightRange>().toEqualTypeOf<Pick<CommandOf<'createHighlightBox'>, keyof HighlightRange>>()
    expectTypeOf<PastePlacement>().toEqualTypeOf<FieldOf<CommandOf<'pasteTasks'>, 'placement'>>()
    expectTypeOf<ProgressStatusPlacement>().toEqualTypeOf<Omit<CommandOf<'setTaskProgressStatus'>, 'type' | 'taskUid'>>()
    expectTypeOf<ProjectProfileFields>().toEqualTypeOf<FieldOf<CommandOf<'editProject'>, 'set'>>()
    expectTypeOf<TableWindow>().toEqualTypeOf<FieldOf<CommandOf<'editTableWindow'>, 'set'>>()
    expectTypeOf<RememberedActual>().toEqualTypeOf<FieldOf<CommandOf<'switchTaskToNextProgressStatus'>, 'actualToRestore'>>()
    expectTypeOf<Lag>().toEqualTypeOf<FieldOf<CommandOf<'setDependencyLag'>, 'lag'>>()
    expectTypeOf<keyof Extract<Lag, { type: 'workingDays' }>>().toEqualTypeOf<'type' | 'workingDays'>()
    expectTypeOf<keyof Extract<Lag, { type: 'duration' }>>().toEqualTypeOf<'type' | 'minutes' | 'displayUnit'>()
  })

  it('the two lag shapes are the ones the table prints for CM-38', () => {
    const lag = commands.find((command) => command.id === 'CM-38')?.values.find((value) => value.name === 'lag')
    expect(lag?.variants.map((variant) => [variant.tag, variant.fields.map((field) => field.name)])).toEqual([
      ['workingDays', ['workingDays']],
      ['duration', ['minutes', 'displayUnit']],
    ])
  })

  // Spec: IMPS-2400
  it('setTaskProgressStatus takes the ProgressStatus its row prints, and carries the dates beside the name', () => {
    const status = commands.find((command) => command.id === 'CM-13')?.values.find((value) => value.name === 'progressStatus')
    expect(status?.head).toContain('`ProgressStatus`')
    expect(PROGRESS_STATUSES).toEqual(['notStarted', 'inProgress', 'finished', 'suspendedWithResumeDate', 'suspendedWithoutResumeDate'])
    expectTypeOf<ProgressStatusPlacement['progressStatus']>().toEqualTypeOf<
      'notStarted' | 'inProgress' | 'suspendedWithResumeDate' | 'suspendedWithoutResumeDate' | 'finished'
    >()
    expectTypeOf<keyof ProgressStatusPlacement>().toEqualTypeOf<'progressStatus' | 'actualStart' | 'actualStop' | 'plannedResume' | 'actualFinish'>()
  })
})

// Spec: CM-107, T-108
describe('CM-107: the table marks allowedEditorIds as not implemented, and a write of it is refused', () => {
  const GROUP = 'aaaaaaaa-0000-4000-8000-000000000001'
  const LIMITS: SettingsLimits = { zoomMin: 0.02, zoomMax: 64, taskGroupLanesWidthWithoutTaskGroupPanel: 982 }

  it('CM-107 editTaskGroup is the one row the table marks as not implemented, on allowedEditorIds', () => {
    expect(commands.filter(isUnimplemented).map((command) => command.name)).toEqual(['editTaskGroup'])
    expect(commands.find((command) => command.id === 'CM-107')?.carriesCell).toMatch(/`allowedEditorIds` はまだ実装していない/)
  })

  it('editing the document with it refuses under table T-108 and leaves the document as it was', () => {
    const document = taskGroupDocument([{ id: GROUP, parentId: null }]) as unknown as Document
    const command: DocumentCommand = { type: 'editTaskGroup', taskGroupId: GROUP, set: { allowedEditorIds: ['taro@example.com'] } }
    const result = editDocument(document, command, LIMITS, 'row')
    expect(JSON.stringify(result)).toContain('CM-107')
    expect(JSON.stringify(result)).toContain('notImplemented')
    expect(document.scheduleData.taskGroups?.[0]?.allowedEditorIds).toBeUndefined()
  })
})
