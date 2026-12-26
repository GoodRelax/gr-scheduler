// File: DocumentCodec: DocumentCodec, MSPDI half: reads and writes the exchange partner's XML, keeping the round trip.
// @unit      UF-36   (docs/spec/05-07-design.md, table T-075)
// @component DocumentCodec, layer Adapter (table T-062)
// @purity    pure

import type { Document } from '../../entity/document-model/document/document'
import { SETTINGS_CONSTANTS } from '../../entity/document-model/document-settings/document-settings'
import type {
  Assignment,
  Calendar,
  Exception,
  MspdiElement,
  Passthrough,
  PredecessorLink,
  Project,
  Resource,
  ScheduleData,
  Task,
  WeekDay,
  WorkingTime,
} from '../../entity/document-model/schedule/schedule'
import {
  actualInstantsOf,
  actualMinutesOf,
  blankTaskStyle,
  DAILY_RECURRENCE_KIND,
  isoDurationTextOfMinutes,
  instantAfterWorkingMinutes,
  instantOf,
  instantOnSide,
  isNonRecurringException,
  plannedDurationMinutesOf,
  startSideOf,
  textOfInstant,
  workingCalendarOf,
} from '../../entity/document-model/schedule/schedule'
import { columnKindOf, isColumnValue } from './grs-json-schema'
import {
  GRS_NOTE_KEYS,
  PARENT_ORDERS,
  holdsPj15Only,
  isHeldValues,
  mspdiElementOf,
  passthroughOf,
  projectPassthroughOf,
  unwritableKeysOf,
  writtenChildren,
  writtenLists,
  writtenMspdiElement,
  type ParentPath,
  type PlacedChild,
  type WrittenLists,
} from './mspdi-child-placement'
import {
  claimedFrames,
  fadeColumnsByFieldId,
  fadeOfPassthrough,
  writtenFadeDefinitions,
  writtenFadeValues,
  type ClaimedFrame,
  type FadeColumn,
} from './mspdi-fade-frames'
import { taskGroupsFromTasks, tasksInTreeOrder, wbsRebuiltUids } from './mspdi-imported-task-groups'
import { firstUnusableScheduleValue, mspdiFault, parentsInFileOrder, readXml, writtenXml, type MspdiFault, type MspdiRefusalReason, type UnusableMspdiValue, type XmlElement } from './mspdi-xml'

export type { MspdiFault, MspdiRefusalReason } from './mspdi-xml'

export interface MspdiNotice {
  readonly at: string
  readonly what: string
}

export type MspdiDecoding =
  | {
      readonly ok: true
      readonly document: Document
      readonly notices: readonly MspdiNotice[]
      readonly duplicateLeaves: number
    }
  | { readonly ok: false; readonly reason: MspdiRefusalReason; readonly faults: readonly MspdiFault[]; readonly unusableValue?: UnusableMspdiValue }

export interface MspdiEncoding {
  readonly text: string
  readonly notices: readonly MspdiNotice[]
  // Spec: EX-18, EX-20, RS-108
  readonly leftOut: readonly MspdiNotice[]
}

// Why: the XSD's namespace, written for a document not imported; reading matches local names in any namespace.
export const MSPDI_NAMESPACE = 'http://schemas.microsoft.com/project/2007'

// Why: element paths, not names; the table keys by path because one name changes shape with its parent.
export const PATHS = {
  project: 'Project',
  calendar: 'Project/Calendars/Calendar',
  weekDay: 'Project/Calendars/Calendar/WeekDays/WeekDay',
  weekDayWorkingTime: 'Project/Calendars/Calendar/WeekDays/WeekDay/WorkingTimes/WorkingTime',
  exception: 'Project/Calendars/Calendar/Exceptions/Exception',
  exceptionWorkingTime: 'Project/Calendars/Calendar/Exceptions/Exception/WorkingTimes/WorkingTime',
  exceptionPeriod: 'Project/Calendars/Calendar/Exceptions/Exception/TimePeriod',
  definition: 'Project/ExtendedAttributes/ExtendedAttribute',
  task: 'Project/Tasks/Task',
  dependency: 'Project/Tasks/Task/PredecessorLink',
  taskValue: 'Project/Tasks/Task/ExtendedAttribute',
  resource: 'Project/Resources/Resource',
  assignment: 'Project/Assignments/Assignment',
} as const satisfies Readonly<Record<string, ParentPath>>

/** @purity pure */
export function notice(at: string, what: string): MspdiNotice {
  return { at, what }
}

// Spec: MR-1
/** @purity pure */
export function childOf(element: XmlElement, name: string): XmlElement | null {
  return element.children.find((child) => child.name === name) ?? null
}

// Trap: never trim or reformat here; the arriving text is the column's value.
/** @purity pure */
export function textColumn(element: XmlElement, name: string): string | null {
  const child = childOf(element, name)
  return child === null || child.children.length > 0 ? null : child.text
}

/** @purity pure */
export function integerColumn(element: XmlElement, name: string): number | null {
  return wholeNumberOf(textColumn(element, name))
}

/** @purity pure */
export function wholeNumberOf(raw: string | null | undefined): number | null {
  if (raw === null || raw === undefined) return null
  const trimmed = raw.trim()
  if (!/^[+-]?\d+$/.test(trimmed)) return null
  const value = Number(trimmed)
  return Number.isSafeInteger(value) ? value : null
}

/** @purity pure */
function booleanOf(raw: string): boolean | null {
  const trimmed = raw.trim()
  if (trimmed === '1' || trimmed === 'true') return true
  if (trimmed === '0' || trimmed === 'false') return false
  return null
}

/** @purity pure */
function isTrue(element: XmlElement, name: string): boolean {
  const raw = textColumn(element, name)
  return raw !== null && booleanOf(raw) === true
}

/** @purity pure */
function minutesOfDuration(raw: string): number | null {
  const hit = /^(-)?P(?:(\d+)Y)?(?:(\d+)M)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?)?$/
    .exec(raw.trim())
  if (hit === null) return null
  if (hit[2] !== undefined || hit[3] !== undefined) return null
  const days = Number(hit[4] ?? 0)
  const hours = Number(hit[5] ?? 0)
  const minutes = Number(hit[6] ?? 0)
  const seconds = Number(hit[7] ?? 0)
  const total = days * 24 * 60 + hours * 60 + minutes + seconds / 60
  return hit[1] === '-' ? -total : total
}

// Spec: MR-3, RS-60
// Why: a name the schema lets repeat is no duplicate; only a second occurrence of a single leaf is dropped.
/** @purity pure */
function duplicateLeafCount(root: XmlElement): number {
  let count = 0
  for (const { element, path } of parentsInFileOrder(root)) {
    const repeating = PARENT_ORDERS.get(path)?.repeating
    const seen = new Set<string>()
    for (const child of element.children) {
      if (child.children.length > 0) continue
      if (repeating?.has(child.name) === true) continue
      else if (seen.has(child.name)) count += 1
      else seen.add(child.name)
    }
  }
  return count
}

/** @purity pure */
export function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** @purity pure */
export function leaf(name: string, text: string): PlacedChild {
  return { element: { name, text, children: [] } }
}

// Why: an empty element would tell the partner's tool the value is empty, so nothing is written.
/** @purity pure */
function optionalLeaf(name: string, value: unknown): PlacedChild[] {
  if (typeof value === 'boolean') return [leaf(name, value ? '1' : '0')]
  if (typeof value === 'string' || typeof value === 'number') return [leaf(name, String(value))]
  return []
}

const WHOLE_UNITS = 1
const ONE_OCCURRENCE = 1
const ENDS_BY_FINISH_DATE = 0

// Why: a value the row carries goes back as read (FR-021), so a made one is placed only where none was carried.
/** @purity pure */
function absentLeaf(passthrough: Passthrough | undefined, name: string, text: string): PlacedChild[] {
  return passthrough !== undefined && Object.hasOwn(passthrough, name) ? [] : [leaf(name, text)]
}

// Section: columns

type ColumnPairs = readonly (readonly [column: string, element: string])[]

interface ColumnsReading {
  readonly values: Readonly<Record<string, unknown>>
  readonly consumed: readonly string[]
  // Why: the UID column is the key a row is held by; null when the element holds no whole number there.
  readonly uid: number | null
}

/** @purity pure */
function columnValueOf(definition: string, column: string, text: string): unknown {
  const kind = columnKindOf(definition, column)
  const value = kind === 'integer' || kind === 'number' ? wholeNumberOf(text)
    : kind === 'boolean' ? booleanOf(text)
      : text
  return value !== null && isColumnValue(definition, column, value) ? value : undefined
}

// Spec: FR-021, EX-4
// Why: an element whose text the column cannot hold stays in passthrough and its column stays empty.
/** @purity pure */
function readColumns(element: XmlElement, definition: string, pairs: ColumnPairs): ColumnsReading {
  const values: Record<string, unknown> = {}
  const consumed: string[] = []
  for (const [column, name] of pairs) {
    const text = textColumn(element, name)
    if (text === null) continue
    const value = columnValueOf(definition, column, text)
    if (value === undefined) continue
    values[column] = value
    consumed.push(name)
  }
  const uid = values['uid']
  return { values, consumed, uid: typeof uid === 'number' ? uid : null }
}

/** @purity pure */
function writtenColumns(row: object, pairs: ColumnPairs): PlacedChild[] {
  const values = row as Readonly<Record<string, unknown>>
  return pairs.flatMap(([column, name]) => optionalLeaf(name, values[column]))
}

/** @purity pure */
function grsOfPassthrough(passthrough: Passthrough | undefined): { readonly grs?: { readonly passthrough: Passthrough } } {
  return passthrough === undefined ? {} : { grs: { passthrough } }
}

const PROJECT_COLUMNS: ColumnPairs = [
  ['uid', 'UID'], ['name', 'Name'], ['title', 'Title'], ['subject', 'Subject'], ['category', 'Category'],
  ['company', 'Company'], ['manager', 'Manager'], ['author', 'Author'], ['creationDate', 'CreationDate'],
  ['revision', 'Revision'], ['startDate', 'StartDate'], ['calendarUid', 'CalendarUID'],
  ['defaultStartTime', 'DefaultStartTime'], ['defaultFinishTime', 'DefaultFinishTime'],
  ['minutesPerDay', 'MinutesPerDay'], ['minutesPerWeek', 'MinutesPerWeek'], ['daysPerMonth', 'DaysPerMonth'],
  ['weekStartDay', 'WeekStartDay'], ['statusDate', 'StatusDate'],
]

// Why: LastSaved is consumed and dropped, not carried: export makes it anew (DV-12); the collections are read as rows.
const PROJECT_REBUILT: readonly string[] = ['LastSaved', 'Calendars', 'Tasks', 'Resources', 'Assignments']

const TASK_COLUMNS: ColumnPairs = [
  ['uid', 'UID'], ['name', 'Name'], ['start', 'Start'], ['finish', 'Finish'], ['stop', 'Stop'],
  ['resume', 'Resume'], ['resumeValid', 'ResumeValid'], ['milestone', 'Milestone'],
  ['percentComplete', 'PercentComplete'], ['actualStart', 'ActualStart'], ['actualFinish', 'ActualFinish'],
  ['calendarUid', 'CalendarUID'], ['deadline', 'Deadline'], ['hyperlink', 'Hyperlink'],
  ['hyperlinkAddress', 'HyperlinkAddress'], ['notes', 'Notes'],
]

// Why: ID, OutlineLevel, OutlineNumber and Summary are consumed, not carried: they are rebuilt on write.
const TASK_REBUILT: readonly string[] = ['ID', 'OutlineLevel', 'OutlineNumber', 'Summary', 'PredecessorLink']

const LINK_COLUMNS: ColumnPairs = [
  ['predecessorUid', 'PredecessorUID'], ['type', 'Type'], ['linkLag', 'LinkLag'], ['lagFormat', 'LagFormat'],
]

const RESOURCE_COLUMNS: ColumnPairs = [
  ['uid', 'UID'], ['name', 'Name'], ['type', 'Type'], ['isCostResource', 'IsCostResource'],
  ['calendarUid', 'CalendarUID'],
]

const ASSIGNMENT_COLUMNS: ColumnPairs = [['uid', 'UID'], ['taskUid', 'TaskUID'], ['resourceUid', 'ResourceUID']]

const CALENDAR_COLUMNS: ColumnPairs = [
  ['uid', 'UID'], ['name', 'Name'], ['isBaseCalendar', 'IsBaseCalendar'], ['baseCalendarUid', 'BaseCalendarUID'],
]

const WEEKDAY_COLUMNS: ColumnPairs = [['dayType', 'DayType'], ['dayWorking', 'DayWorking']]

const EXCEPTION_COLUMNS: ColumnPairs = [
  ['name', 'Name'], ['dayWorking', 'DayWorking'], ['type', 'Type'], ['period', 'Period'],
]

// Why: a WeekDay holds no Name, Type or Period, so its exception day never repeats (AT-82).
const EXCEPTION_DAY_COLUMNS: ColumnPairs = [['dayWorking', 'DayWorking']]

const PERIOD_COLUMNS: ColumnPairs = [['fromDate', 'FromDate'], ['toDate', 'ToDate']]

const WORKING_TIME_COLUMNS: ColumnPairs = [['fromTime', 'FromTime'], ['toTime', 'ToTime']]

// Section: reading

interface ImportRun {
  readonly notices: MspdiNotice[]
}

// Spec: FR-021, FR-023, IO-1, IMPS-2022, IMPS-2108
/** @purity pure */
export function documentFromMspdi(text: string, current: Document): MspdiDecoding {
  const reading = readXml(withoutLeadingByteOrderMark(text))
  if (!reading.ok) return { ok: false, reason: 'notConformingToSchema', faults: [reading.fault] }
  const root = reading.root
  if (root.name !== 'Project') {
    return { ok: false, reason: 'notConformingToSchema', faults: [mspdiFault('', `the root element is <${root.name}>, not <Project> (mspdi_pj12.xsd)`)] }
  }
  const unusableValue = firstUnusableScheduleValue(root)
  if (unusableValue !== null) {
    const fault = mspdiFault(unusableValue.element, `holds ${JSON.stringify(unusableValue.value)}, which is outside the set of the element`)
    return { ok: false, reason: 'unusableScheduleValue', faults: [fault], unusableValue }
  }
  const stray = straySummaryFaults(root)
  if (stray.length > 0) return { ok: false, reason: 'strayProjectSummary', faults: stray }
  const run: ImportRun = { notices: [] }
  const scheduleData = scheduleDataFromRoot(root, reading.rootNamespace, current.scheduleData, run)
  return {
    ok: true,
    notices: run.notices,
    duplicateLeaves: duplicateLeafCount(root),
    document: { ...current, scheduleData },
  }
}

export const BYTE_ORDER_MARK = '\uFEFF'

// Spec: IMPS-930
/** @purity pure */
export function withoutLeadingByteOrderMark(text: string): string {
  return text.startsWith(BYTE_ORDER_MARK) ? text.slice(BYTE_ORDER_MARK.length) : text
}

interface CarriedRow {
  readonly precedingUid?: number
  readonly mspdiElement: MspdiElement
}

interface RowsReading<Row> {
  readonly rows: readonly Row[]
  readonly carried: readonly CarriedRow[]
}

// Spec: IMPS-877
/** @purity pure */
function carriedRowOf(element: XmlElement, path: string, precedingUid: number | undefined): CarriedRow[] {
  const mspdiElement = mspdiElementOf(element, path)
  if (mspdiElement === undefined) return []
  return [{ ...(precedingUid === undefined ? {} : { precedingUid }), mspdiElement }]
}

/** @purity pure */
function withListKeys(
  key: 'Calendars' | 'Tasks' | 'Resources' | 'Assignments',
  rows: readonly unknown[],
  carried: readonly CarriedRow[],
): Readonly<Record<string, unknown>> {
  const name = key.slice(0, -1)
  const listed = carried.map((one) => ({
    ...(one.precedingUid === undefined ? {} : { [`preceding${name}Uid`]: one.precedingUid }),
    mspdiElement: one.mspdiElement,
  }))
  const list = `${name.charAt(0).toLowerCase()}${name.slice(1)}s`
  return {
    ...(rows.length === 0 ? {} : { [list]: rows }),
    ...(listed.length === 0 ? {} : { [`passthrough${key}`]: listed }),
  }
}

// Spec: FR-021, MR-4, DF-3, AT-20, AT-139, AT-143
/** @purity pure */
function scheduleDataFromRoot(
  root: XmlElement,
  namespace: string | null,
  current: ScheduleData,
  run: ImportRun,
): ScheduleData {
  const calendars = calendarsFromRoot(root, run)
  const tasks = tasksFromRoot(root, run)
  const resources = rowsFromRoot(root, 'Resources', PATHS.resource, run, resourceFromElement)
  const assignments = rowsFromRoot(root, 'Assignments', PATHS.assignment, run, assignmentFromElement(summaryTargetOf(root)))
  const project = projectFromRoot(root, namespace)
  const lists = {
    ...withListKeys('Calendars', calendars.rows, calendars.carried),
    ...withListKeys('Tasks', tasks.rows, tasks.carried),
    ...withListKeys('Resources', resources.rows, resources.carried),
    ...withListKeys('Assignments', assignments.rows, assignments.carried),
  }
  const read = {
    ...withoutUndefined({
      scheduleDataTimeZone: current.scheduleDataTimeZone,
      importedTopTaskOutlineLevel: tasks.outlineBase,
      mspdiImportCount: current.mspdiImportCount,
      lastMspdiImport: current.lastMspdiImport,
    }),
    project,
    ...lists,
    ...(tasks.taskGroups.length === 0 ? {} : { taskGroups: tasks.taskGroups }),
  } as ScheduleData
  const withStops = withStopsFromActualDurations(read, run)
  return {
    ...withStops,
    sourceFormat: mspdiVersionOf(withStops),
    highestIssuedUid: highestUidRead(withStops, current.highestIssuedUid ?? 0),
  }
}

/** @purity pure */
function withoutUndefined<Row extends object>(row: Row): Partial<Row> {
  return Object.fromEntries(Object.entries(row).filter(([, value]) => value !== undefined)) as Partial<Row>
}

const GREATEST_UID = 2147483647

/** @purity pure */
function uidOfCarried(row: { readonly mspdiElement: MspdiElement }): number {
  const uid = wholeNumberOf(typeof row.mspdiElement['UID'] === 'string' ? row.mspdiElement['UID'] : null)
  return uid === null || uid < 1 || uid > GREATEST_UID ? 0 : uid
}

// Spec: AT-20
// Why: a carried row keeps its UID in the file written back, so a new uid must pass it too.
/** @purity pure */
function highestUidRead(scheduleData: ScheduleData, held: number): number {
  const rows: readonly { readonly uid: number }[] = [
    ...scheduleData.tasks ?? [], ...scheduleData.resources ?? [],
    ...scheduleData.assignments ?? [], ...scheduleData.calendars ?? [],
  ]
  const carried = [
    ...scheduleData.passthroughTasks ?? [], ...scheduleData.passthroughResources ?? [],
    ...scheduleData.passthroughAssignments ?? [], ...scheduleData.passthroughCalendars ?? [],
  ]
  return Math.max(held, ...rows.map((row) => row.uid), ...carried.map(uidOfCarried))
}

// Spec: IMPS-876
/** @purity pure */
function projectFromRoot(root: XmlElement, namespace: string | null): Project {
  const columns = readColumns(root, 'Project', PROJECT_COLUMNS)
  const read = projectPassthroughOf(root, [...columns.consumed, ...PROJECT_REBUILT])
  // Spec: EX-15
  const passthrough = namespace === null ? read : { ...read, [GRS_NOTE_KEYS.importedNamespace]: namespace }
  return { ...columns.values, ...grsOfPassthrough(passthrough) } as Project
}

// Why: MS Project writes one project summary task per file; UID and OutlineLevel tell it, never ID (DV-4).
const PROJECT_SUMMARY_UID = 0
const PROJECT_SUMMARY_OUTLINE_LEVEL = 0

// Spec: MR-4, IMPS-874
/** @purity pure */
function isProjectSummary(element: XmlElement): boolean {
  return integerColumn(element, 'UID') === PROJECT_SUMMARY_UID
    && integerColumn(element, 'OutlineLevel') === PROJECT_SUMMARY_OUTLINE_LEVEL
}

// Spec: MR-4
// Why: UID 0 is the project summary's alone (OutlineLevel 0); a UID 0 task anywhere else cannot be a Task (a uid
// starts at 1) and renumbering it would break the UID identity a merge rests on, so the import is refused.
/** @purity pure */
function straySummaryFaults(root: XmlElement): MspdiFault[] {
  const faults: MspdiFault[] = []
  let ordinal = 0
  for (const element of childOf(root, 'Tasks')?.children ?? []) {
    if (element.name !== 'Task') continue
    ordinal += 1
    if (integerColumn(element, 'UID') !== PROJECT_SUMMARY_UID || isTrue(element, 'IsNull') || isProjectSummary(element)) continue
    const level = textColumn(element, 'OutlineLevel') ?? 'absent'
    faults.push(mspdiFault(`/${PATHS.task}[${ordinal}]`, `a task with UID 0 at OutlineLevel ${level}: UID 0 is only the project summary task at OutlineLevel 0`))
  }
  return faults
}

type SummaryTarget = (element: XmlElement, column: string) => boolean

// Spec: MR-4, IV-2
// Why: the summary is carried, not a Task, so a row whose column points at it would point at nothing; it is carried too.
/** @purity pure */
function summaryTargetOf(root: XmlElement): SummaryTarget {
  const collection = childOf(root, 'Tasks')
  const hasSummary = collection !== null
    && collection.children.some((element) => element.name === 'Task' && isProjectSummary(element))
  return (element, column) => hasSummary && integerColumn(element, column) === PROJECT_SUMMARY_UID
}

// Spec: IMPS-873
/** @purity pure */
function outlineBaseOf(collection: XmlElement): number {
  for (const element of collection.children) {
    if (element.name !== 'Task') continue
    if (isTrue(element, 'IsNull') || isProjectSummary(element)) continue
    if (integerColumn(element, 'OutlineLevel') === 0) return 0
  }
  return 1
}

type RowReading<Row> =
  | { readonly kind: 'row'; readonly row: Row; readonly uid: number }
  | { readonly kind: 'carried'; readonly what?: string }

// Why: an element GRS cannot hold as a row is carried whole in its place (DF-3); UID 0 is the partner's own row.
/** @purity pure */
function carriedReading(element: XmlElement, entity: string): RowReading<never> {
  if (integerColumn(element, 'UID') === 0 || isTrue(element, 'IsNull')) return { kind: 'carried' }
  return { kind: 'carried', what: `has no UID from 1 to ${GREATEST_UID}, so it is carried back unchanged instead of becoming ${entity}` }
}

/** @purity pure */
function rowsFromRoot<Row>(
  root: XmlElement,
  collectionName: string,
  path: string,
  run: ImportRun,
  rowOf: (element: XmlElement, path: string) => RowReading<Row>,
): RowsReading<Row> {
  const collection = childOf(root, collectionName)
  const rowName = path.slice(path.lastIndexOf('/') + 1)
  const rows: Row[] = []
  const carried: CarriedRow[] = []
  let precedingUid: number | undefined
  let ordinal = 0
  for (const element of collection?.children ?? []) {
    if (element.name !== rowName) continue
    ordinal += 1
    const read = rowOf(element, path)
    if (read.kind === 'row') {
      rows.push(read.row)
      precedingUid = read.uid
      continue
    }
    carried.push(...carriedRowOf(element, path, precedingUid))
    if (read.what !== undefined) run.notices.push(notice(`/${path}[${ordinal}]`, read.what))
  }
  return { rows, carried }
}

/** @purity pure */
function resourceFromElement(element: XmlElement, path: string): RowReading<Resource> {
  if (isTrue(element, 'IsNull')) return { kind: 'carried' }
  const columns = readColumns(element, 'Resource', RESOURCE_COLUMNS)
  if (columns.uid === null) return carriedReading(element, 'a resource')
  const passthrough = passthroughOf(element, path, [...columns.consumed, 'ID'])
  return { kind: 'row', uid: columns.uid, row: { ...columns.values, ...grsOfPassthrough(passthrough) } as Resource }
}

// Spec: MR-4, EX-14
// Why: an assignment to the summary task or to a row no uid names (such as -65535) is carried whole.
/** @purity pure */
function assignmentFromElement(summaryTarget: SummaryTarget): (element: XmlElement, path: string) => RowReading<Assignment> {
  return /** @purity semi-pure-immutable */ (element, path) => {
    const columns = readColumns(element, 'Assignment', ASSIGNMENT_COLUMNS)
    if (columns.uid === null) return carriedReading(element, 'an assignment')
    const isUnheld = (column: string, name: string): boolean =>
      textColumn(element, name) !== null && columns.values[column] === undefined
    if (summaryTarget(element, 'TaskUID') || isUnheld('taskUid', 'TaskUID') || isUnheld('resourceUid', 'ResourceUID')) {
      return { kind: 'carried' }
    }
    const passthrough = passthroughOf(element, path, columns.consumed)
    return { kind: 'row', uid: columns.uid, row: { ...columns.values, ...grsOfPassthrough(passthrough) } as Assignment }
  }
}

// Section: tasks

interface TasksReading extends RowsReading<Task> {
  readonly outlineBase: number
  readonly taskGroups: NonNullable<ScheduleData['taskGroups']>
}

interface TaskDraft {
  readonly row: Omit<Task, 'grs'> & { readonly grs: Omit<Task['grs'], 'taskGroupId'> }
  readonly uid: number
}

interface TaskTree {
  readonly levels: number[]
  readonly uids: number[]
}

// Spec: DF-3, FR-021, MR-4, FR-058, IMPS-874, IMPS-914, IMPS-1975, IMPS-1976
/** @purity pure */
function tasksFromRoot(root: XmlElement, run: ImportRun): TasksReading {
  const collection = childOf(root, 'Tasks')
  if (collection === null) return { rows: [], carried: [], outlineBase: 1, taskGroups: [] }
  const outlineBase = outlineBaseOf(collection)
  const ofFile: TaskColumnsOfFile = { fadeColumns: fadeColumnsByFieldId(root), summaryTarget: summaryTargetOf(root) }
  const tree: TaskTree = { levels: [], uids: [] }
  const drafts = rowsFromRoot<TaskDraft['row']>(root, 'Tasks', PATHS.task, run, /** @purity non-pure */ (element, path) => {
    // Why: the summary is not stacked on levels, so the file's OutlineLevel 1 tasks find no parent.
    if (isTrue(element, 'IsNull') || isProjectSummary(element)) return { kind: 'carried' }
    const draft = taskDraftOf(element, path, ofFile)
    if (draft === null) return carriedReading(element, 'a task')
    return { kind: 'row', uid: draft.uid, row: placedInTree(draft, integerColumn(element, 'OutlineLevel'), outlineBase, tree) }
  })
  const groups = taskGroupsFromTasks(drafts.rows, SETTINGS_CONSTANTS.maxGroupDepth)
  const rows = drafts.rows.map((draft): Task => ({
    ...draft,
    grs: { ...draft.grs, taskGroupId: groups.taskGroupIdOfTask.get(draft.uid) ?? '' },
  }))
  return { rows, carried: drafts.carried, outlineBase, taskGroups: groups.taskGroups }
}

/** @purity pure */
function placedInTree(draft: TaskDraft, level: number | null, outlineBase: number, tree: TaskTree): TaskDraft['row'] {
  const shifted = level === null ? 1 : level - outlineBase + 1
  const depth = shifted < 1 ? 1 : shifted
  const parentIndex = lastIndexShallowerThan(tree.levels, depth)
  const parentTaskUid = parentIndex === null ? undefined : tree.uids[parentIndex]
  const siblingIndex = countOfChildrenSoFar(tree.levels, parentIndex, depth)
  tree.levels.push(depth)
  tree.uids.push(draft.uid)
  return { ...draft.row, ...(parentTaskUid === undefined ? {} : { parentTaskUid }), siblingIndex }
}

/** @purity pure */
function lastIndexShallowerThan(levels: readonly number[], depth: number): number | null {
  for (let index = levels.length - 1; index >= 0; index -= 1) {
    const level = levels[index]
    if (level !== undefined && level < depth) return index
  }
  return null
}

/** @purity pure */
function countOfChildrenSoFar(levels: readonly number[], parentIndex: number | null, depth: number): number {
  let counted = 0
  const from = parentIndex === null ? 0 : parentIndex + 1
  for (let index = from; index < levels.length; index += 1) {
    const level = levels[index]
    if (level === undefined) continue
    if (level < depth) break
    if (level === depth) counted += 1
  }
  return counted
}

interface TaskColumnsOfFile {
  readonly fadeColumns: ReadonlyMap<number, FadeColumn>
  readonly summaryTarget: SummaryTarget
}

// Spec: IMPS-418, IMPS-419, IMPS-478, IMPS-479, EX-5, AT-24, AT-28, AT-29
// Why: only an empty row (EX-5) is carried whole; a named row without a start or finish stays for FR-023 to refuse (RS-81).
/** @purity pure */
function taskDraftOf(element: XmlElement, path: string, ofFile: TaskColumnsOfFile): TaskDraft | null {
  const columns = readColumns(element, 'Task', TASK_COLUMNS)
  const { uid, name, start, finish } = columns.values
  const isEmptyRow = typeof start !== 'string' && typeof finish !== 'string' && (typeof name !== 'string' || name === '')
  if (typeof uid !== 'number' || isEmptyRow) return null
  const links = linksOfTask(element, ofFile.summaryTarget)
  const read = withImportedOutlineNumber(passthroughOf(element, path, [...columns.consumed, ...TASK_REBUILT]), element)
  const withLinks = links.carried.length === 0 ? read : { ...read, PredecessorLink: links.carried }
  const fade = fadeOfPassthrough(withLinks, ofFile.fadeColumns)
  const { passthrough, ...slopes } = fade
  return {
    uid,
    row: {
      ...(columns.values as Pick<Task, 'uid' | 'start' | 'finish'>),
      ...(links.predecessorLinks.length === 0 ? {} : { predecessorLinks: links.predecessorLinks }),
      // Why: no MSPDI element holds a look, so every Task holds the blank style (IV-23).
      grs: {
        ...slopes,
        style: blankTaskStyle(columns.values['milestone'] === true),
        ...(passthrough === undefined ? {} : { passthrough }),
      },
    },
  }
}

// Spec: EX-2, DV-16, GK-3
// Why: the path the file gave the task, kept so a write tells a task GRS moved from one it did not (BGQA83 Q2).
/** @purity pure */
function withImportedOutlineNumber(read: Passthrough | undefined, element: XmlElement): Passthrough | undefined {
  const imported = textColumn(element, 'OutlineNumber')
  return imported === null ? read : { ...read, [GRS_NOTE_KEYS.importedOutlineNumber]: imported }
}

interface LinksReading {
  readonly predecessorLinks: readonly PredecessorLink[]
  readonly carried: readonly MspdiElement[]
}

// Spec: MR-4, IMPS-362, DF-4, IMPS-345
/** @purity pure */
function linksOfTask(element: XmlElement, summaryTarget: SummaryTarget): LinksReading {
  const predecessorLinks: PredecessorLink[] = []
  const carried: MspdiElement[] = []
  for (const child of element.children) {
    if (child.name !== 'PredecessorLink') continue
    const columns = readColumns(child, 'PredecessorLink', LINK_COLUMNS)
    const isHeld = typeof columns.values['predecessorUid'] === 'number' && typeof columns.values['type'] === 'number'
    if (summaryTarget(child, 'PredecessorUID') || !isHeld) {
      carried.push(...[mspdiElementOf(child, PATHS.dependency)].filter((one) => one !== undefined))
      continue
    }
    const passthrough = passthroughOf(child, PATHS.dependency, columns.consumed)
    predecessorLinks.push({ ...columns.values, ...grsOfPassthrough(passthrough) } as PredecessorLink)
  }
  return { predecessorLinks, carried }
}

type WorkingCalendar = ReturnType<typeof workingCalendarOf>

// Spec: FR-011, AT-141
/** @purity pure */
function stopCountedFrom(task: Task, within: WorkingCalendar, run: ImportRun): string | undefined {
  const start = instantOnSide(within, task.actualStart, startSideOf(task))
  if (task.actualFinish !== undefined || start === null) return undefined
  const at = `/Project/Tasks/Task[uid=${task.uid}]`
  const carried = task.grs.passthrough?.['ActualDuration']
  const minutes = minutesOfActualDuration(typeof carried === 'string' ? carried : null, at, run)
  if (minutes === null) return undefined
  try {
    return textOfInstant(instantAfterWorkingMinutes(within, start, minutes))
  } catch (why) {
    run.notices.push(notice(`${at}/Stop`, `could not be counted: ${why instanceof Error ? why.message : String(why)}`))
    return undefined
  }
}

// Spec: IMPS-420, IMPS-423
/** @purity pure */
function withStopsFromActualDurations(scheduleData: ScheduleData, run: ImportRun): ScheduleData {
  if (scheduleData.tasks === undefined) return scheduleData
  const within = workingCalendarOf(scheduleData)
  const tasks = scheduleData.tasks.map(/** @purity non-pure */ (task) => {
    if (task.stop !== undefined) return task
    const stop = stopCountedFrom(task, within, run)
    return stop === undefined ? task : withStopCountedFrom({ ...task, stop })
  })
  return { ...scheduleData, tasks }
}

// Spec: IMPS-423, GK-2
// Why: the stop stays unwritten only while the ActualDuration it was counted from is still carried unchanged.
/** @purity pure */
function withStopCountedFrom(task: Task): Task {
  const passthrough = { ...task.grs.passthrough, [GRS_NOTE_KEYS.stopCountedFrom]: task.grs.passthrough?.['ActualDuration'] ?? '' }
  return { ...task, grs: { ...task.grs, passthrough } }
}

// Spec: IMPS-756, FR-303
/** @purity pure */
function minutesOfActualDuration(raw: string | null, at: string, run: ImportRun): number | null {
  if (raw === null || raw.trim() === '') return null
  const minutes = minutesOfDuration(raw)
  if (minutes === null) {
    run.notices.push(notice(`${at}/ActualDuration`, `is not a length this reader measures: ${raw}`))
    return null
  }
  return Math.round(minutes)
}

// Section: calendars

/** @purity pure */
function calendarsFromRoot(root: XmlElement, run: ImportRun): RowsReading<Calendar> {
  return rowsFromRoot<Calendar>(root, 'Calendars', PATHS.calendar, run, /** @purity non-pure */ (element, path) => {
    const columns = readColumns(element, 'Calendar', CALENDAR_COLUMNS)
    if (columns.uid === null) return carriedReading(element, 'a calendar')
    const days = weekDaysOfCalendar(element)
    const listed = exceptionsOfCalendar(element, columns.uid, run)
    const exceptions = [...(listed ?? []), ...(days?.exceptions ?? [])]
    // Why: -1 is the partner's word for no base calendar; GRS holds no such uid and does not inherit.
    const isNoBase = integerColumn(element, 'BaseCalendarUID') === NO_BASE_CALENDAR
    const consumed = [
      ...columns.consumed,
      ...(isNoBase ? ['BaseCalendarUID'] : []),
      ...(days === null || days.carried.length > 0 ? [] : [WEEK_DAYS]),
      ...(listed === null ? [] : [EXCEPTIONS]),
    ]
    const unread = days === null ? element : withWeekDayRows(element, days.carried)
    const row = {
      ...columns.values,
      uid: columns.uid,
      ...grsOfPassthrough(passthroughOf(unread, path, consumed)),
      ...(days === null || days.weekDays.length === 0 ? {} : { weekDays: days.weekDays }),
      ...(exceptions.length === 0 ? {} : { exceptions }),
    }
    return { kind: 'row', uid: columns.uid, row }
  })
}

// Why: an empty collection is carried as it came; consuming it would drop the element from the round trip.
/** @purity pure */
function isWholeCollection(collection: XmlElement, name: string): boolean {
  return collection.children.length > 0 && collection.children.every((one) => one.name === name)
}

/** @purity pure */
function itemsOf(collection: XmlElement, name: string): readonly XmlElement[] {
  return collection.children.filter((one) => one.name === name)
}

const WEEK_DAYS = 'WeekDays'
const EXCEPTIONS = 'Exceptions'

const EXCEPTION_DAY_TYPE = 0

interface WeekDaysReading {
  readonly weekDays: readonly WeekDay[]
  readonly exceptions: readonly Exception[]
  readonly carried: readonly XmlElement[]
}

// Spec: IMPS-2116
// Why: a collection is read only whole; one weekday GRS cannot hold keeps the whole collection carried.
/** @purity pure */
function weekDaysOfCalendar(calendar: XmlElement): WeekDaysReading | null {
  const collection = childOf(calendar, WEEK_DAYS)
  if (collection === null || !isWholeCollection(collection, 'WeekDay')) return null
  // Trap: ask the file, not the exceptions read: Exceptions carried unread still makes the DayType 0 rows copies.
  const isCopied = itemsOf(childOf(calendar, EXCEPTIONS) ?? NO_ELEMENT, 'Exception').length > 0
  const weekDays: WeekDay[] = []
  const exceptions: Exception[] = []
  const carried: XmlElement[] = []
  for (const element of collection.children) {
    if (integerColumn(element, 'DayType') === EXCEPTION_DAY_TYPE) {
      const exception = isCopied ? null : exceptionOfWeekDay(element)
      if (exception === null) carried.push(element)
      else exceptions.push(exception)
      continue
    }
    const weekDay = weekDayOf(element)
    if (weekDay === null) return null
    weekDays.push(weekDay)
  }
  return { weekDays, exceptions, carried }
}

const NO_ELEMENT: XmlElement = { name: '', text: '', children: [] }

/** @purity pure */
function weekDayOf(element: XmlElement): WeekDay | null {
  const columns = readColumns(element, 'WeekDay', WEEKDAY_COLUMNS)
  const workingTimes = workingTimesOf(element, PATHS.weekDayWorkingTime)
  if (typeof columns.values['dayType'] !== 'number' || workingTimes === null) return null
  // Trap: a row without a numeric dayType breaks the working-day lookup; dayType is checked just above
  return rowWithTimes(element, PATHS.weekDay, columns, workingTimes) as unknown as WeekDay
}

// Spec: IMPS-2116, AT-81, AT-82, AT-159
// Why: a period without ToDate is one day, as it is under Exceptions; a date that names no instant is not counted.
/** @purity pure */
function exceptionOfWeekDay(element: XmlElement): Exception | null {
  const children = element.children.filter((one) => one.name !== 'DayType')
  const exception = exceptionOf({ ...element, children }, EXCEPTION_DAY_COLUMNS)
  if (exception === null || instantOf(exception.fromDate) === null) return null
  return exception.toDate !== undefined && instantOf(exception.toDate) === null ? null : exception
}

/** @purity pure */
function withWeekDayRows(calendar: XmlElement, rows: readonly XmlElement[]): XmlElement {
  const collection = childOf(calendar, WEEK_DAYS)
  const children = calendar.children
    .filter((one) => one === collection || one.name !== WEEK_DAYS)
    .map((one) => (one === collection ? { ...one, children: rows } : one))
  return { ...calendar, children }
}

/** @purity pure */
function rowWithTimes(
  element: XmlElement,
  path: string,
  columns: ColumnsReading,
  workingTimes: readonly WorkingTime[],
  consumed: readonly string[] = [],
): Readonly<Record<string, unknown>> {
  const taken = [...columns.consumed, ...consumed, ...(workingTimes.length === 0 ? [] : [WORKING_TIMES])]
  return {
    ...columns.values,
    ...grsOfPassthrough(passthroughOf(element, path, taken)),
    ...(workingTimes.length === 0 ? {} : { workingTimes }),
  }
}

const WORKING_TIMES = 'WorkingTimes'

const NO_BASE_CALENDAR = -1

const WORKING_TIMES_MAX = 5

// Spec: IMPS-759
// Why: an empty WorkingTimes is carried as it came; consuming it would drop the element from the round trip.
/** @purity pure */
function workingTimesOf(day: XmlElement, path: string): readonly WorkingTime[] | null {
  const held = childOf(day, WORKING_TIMES)
  if (held === null || held.children.length === 0) return []
  if (held.children.length > WORKING_TIMES_MAX) return null
  const times: WorkingTime[] = []
  for (const one of held.children) {
    const columns = readColumns(one, 'WorkingTime', WORKING_TIME_COLUMNS)
    if (one.name !== 'WorkingTime' || passthroughOf(one, path, columns.consumed) !== undefined) return null
    times.push(columns.values as WorkingTime)
  }
  return times
}

// Spec: IMPS-758
/** @purity pure */
function exceptionsOfCalendar(calendar: XmlElement, calendarUid: number, run: ImportRun): readonly Exception[] | null {
  const collection = childOf(calendar, EXCEPTIONS)
  if (collection === null || !isWholeCollection(collection, 'Exception')) return null
  const exceptions: Exception[] = []
  for (const [index, element] of itemsOf(collection, 'Exception').entries()) {
    const exception = exceptionOf(element)
    if (exception === null) return null
    if (!isNonRecurringException(exception)) {
      run.notices.push(notice(
        `/Project/Calendars/Calendar[uid=${calendarUid}]/Exceptions/Exception[${index + 1}]`,
        'repeats, and repeating exception days are not spread over real dates',
      ))
    }
    exceptions.push(exception)
  }
  return exceptions
}

/** @purity pure */
function exceptionOf(element: XmlElement, pairs: ColumnPairs = EXCEPTION_COLUMNS): Exception | null {
  const columns = readColumns(element, 'Exception', pairs)
  const workingTimes = workingTimesOf(element, PATHS.exceptionWorkingTime)
  if (workingTimes === null) return null
  const period = childOf(element, 'TimePeriod')
  const dates = period === null ? null : readColumns(period, 'Exception', PERIOD_COLUMNS)
  const isPeriodRead = period !== null && dates !== null
    && passthroughOf(period, PATHS.exceptionPeriod, dates.consumed) === undefined
  const read: ColumnsReading = isPeriodRead
    ? { ...columns, values: { ...columns.values, ...dates.values } }
    : columns
  return rowWithTimes(element, PATHS.exception, read, workingTimes, isPeriodRead ? ['TimePeriod'] : []) as unknown as Exception
}

// Section: format version

// Spec: AT-143, EX-1
// Why: reads the model, not the XML, so a GRS JSON is told the same way. Trap: an element GRS consumes is not seen here.
/** @purity pure */
export function mspdiVersionOf(scheduleData: ScheduleData): 'mspdi12' | 'mspdi15' {
  const held = carriedValuesOf(scheduleData)
  return held.some(([one, path]) => one !== undefined && holdsPj15Only(one, path)) ? 'mspdi15' : 'mspdi12'
}

// Why: every place the document carries MSPDI children, each with the element path it is written under.
/** @purity pure */
function carriedValuesOf(scheduleData: ScheduleData): readonly (readonly [Passthrough | undefined, string])[] {
  return [
    [scheduleData.project?.grs?.passthrough, PATHS.project],
    ...(scheduleData.calendars ?? []).flatMap((calendar) => [
      [calendar.grs?.passthrough, PATHS.calendar] as const,
      ...(calendar.weekDays ?? []).map((day) => [day.grs?.passthrough, PATHS.weekDay] as const),
      ...(calendar.exceptions ?? []).map((day) => [day.grs?.passthrough, PATHS.exception] as const),
    ]),
    ...(scheduleData.tasks ?? []).flatMap((task) => [
      [task.grs.passthrough, PATHS.task] as const,
      ...(task.predecessorLinks ?? []).map((link) => [link.grs?.passthrough, PATHS.dependency] as const),
    ]),
    ...(scheduleData.resources ?? []).map((row) => [row.grs?.passthrough, PATHS.resource] as const),
    ...(scheduleData.assignments ?? []).map((row) => [row.grs?.passthrough, PATHS.assignment] as const),
    ...(scheduleData.passthroughCalendars ?? []).map((row) => [row.mspdiElement, PATHS.calendar] as const),
    ...(scheduleData.passthroughTasks ?? []).map((row) => [row.mspdiElement, PATHS.task] as const),
    ...(scheduleData.passthroughResources ?? []).map((row) => [row.mspdiElement, PATHS.resource] as const),
    ...(scheduleData.passthroughAssignments ?? []).map((row) => [row.mspdiElement, PATHS.assignment] as const),
  ]
}

// Spec: EX-18, RS-108
// Why: a key no XML element can bear is left out and counted on RS-108 with the chars EX-20 leaves out.
/** @purity pure */
function tellUnwritableKeys(scheduleData: ScheduleData, run: ExportRun): void {
  for (const [held, path] of carriedValuesOf(scheduleData)) {
    if (held === undefined) continue
    for (const at of unwritableKeysOf(held, `/${path}`)) run.leftOut.push(notice(at, 'is no XML element name, so it is not written'))
  }
}

// Section: writing

export interface ExportRun {
  readonly notices: MspdiNotice[]
  readonly leftOut: MspdiNotice[]
}

// Spec: FR-021, DV-12, IO-1
// Why: the moment of the write is handed in (local wall time, no zone, to the second), so this stays pure.
/** @purity pure */
export function mspdiFromDocument(document: Document, lastSaved: string): MspdiEncoding {
  const run: ExportRun = { notices: [], leftOut: [] }
  const scheduleData = document.scheduleData
  tellUnwritableKeys(scheduleData, run)
  const root: XmlElement = {
    name: 'Project',
    text: '',
    children: writtenProjectChildren(scheduleData, lastSaved, run),
  }
  const namespace = scheduleData.project?.grs?.passthrough?.[GRS_NOTE_KEYS.importedNamespace]
  const written = writtenXml(root, typeof namespace === 'string' ? namespace : MSPDI_NAMESPACE)
  // Spec: EX-20, RS-108
  for (const at of written.strippedAt) run.leftOut.push(notice(at, 'held a char XML 1.0 cannot hold, left out of the file'))
  return { text: written.text, notices: run.notices, leftOut: run.leftOut }
}

const GRS_SAVE_VERSION = '12'

// Why: ISO 4217's no-currency code, since no column of the document holds money.
const UNSTATED_CURRENCY_CODE = 'XXX'

/** @purity pure */
function collection(name: string, rows: readonly XmlElement[]): PlacedChild {
  return { element: { name, text: '', children: rows } }
}

// Spec: IMPS-876, DV-12, DV-1, EX-8
/** @purity pure */
function writtenProjectChildren(scheduleData: ScheduleData, lastSaved: string, run: ExportRun): readonly XmlElement[] {
  const project = scheduleData.project ?? {}
  const frames = claimedFrames(scheduleData, run)
  const definitions = writtenFadeDefinitions(frames, project.grs?.passthrough)
  const carried = definitions.passthrough
  const named: PlacedChild[] = [
    ...absentLeaf(carried, 'SaveVersion', GRS_SAVE_VERSION),
    ...absentLeaf(carried, 'CurrencyCode', UNSTATED_CURRENCY_CODE),
    ...writtenColumns(project, PROJECT_COLUMNS),
    leaf('LastSaved', lastSaved),
    ...(carried?.['FinishDate'] === undefined ? optionalLeaf('FinishDate', latestTaskFinish(scheduleData)) : []),
    ...definitions.named,
  ]
  const listed = writtenLists([
    ['Calendars', writtenCalendars(scheduleData, run)],
    ['Tasks', writtenTasks(scheduleData, frames, run)],
    ['Resources', writtenResources(scheduleData, run)],
    ['Assignments', writtenAssignments(scheduleData, run)],
  ], carried)
  return writtenChildren(PATHS.project, [...named, ...listed.collections], listed.rest)
}

/** @purity pure */
function latestTaskFinish(scheduleData: ScheduleData): string | null {
  let latest: string | null = null
  let latestInstant: number | null = null
  const within = workingCalendarOf(scheduleData)
  for (const task of scheduleData.tasks ?? []) {
    const instant = instantOnSide(within, task.finish, 'finish')
    if (instant === null) continue
    if (latestInstant === null || instant > latestInstant) {
      latestInstant = instant
      latest = task.finish
    }
  }
  return latest
}

// Spec: IMPS-873
interface WrittenRow {
  readonly uid: number
  readonly element: XmlElement
}

// Spec: DF-3, MR-4
// Why: a carried row follows the row its preceding uid names, in array order; one whose row is gone
// goes last and is told, and the project summary task always goes first.
/** @purity pure */
function splicedRows(
  rows: readonly WrittenRow[],
  carried: readonly CarriedRow[],
  path: string,
  run: ExportRun,
): readonly XmlElement[] {
  const name = path.slice(path.lastIndexOf('/') + 1)
  const written = (one: CarriedRow): XmlElement => writtenMspdiElement(name, one.mspdiElement, path)
  const known = new Set(rows.map((row) => row.uid))
  const isFirst = (one: CarriedRow): boolean =>
    isSummaryElement(one.mspdiElement) || one.precedingUid === undefined
  const lost = carried.filter((one) => !isFirst(one) && !known.has(one.precedingUid ?? 0))
  for (const one of lost) {
    run.notices.push(notice(`/${path}[preceding uid=${one.precedingUid}]`,
      'follows a row the document no longer holds, so it is written last'))
  }
  return [
    ...carried.filter(isFirst).map(written),
    ...rows.flatMap((row) => [
      row.element,
      ...carried.filter((one) => !isFirst(one) && one.precedingUid === row.uid).map(written),
    ]),
    ...lost.map(written),
  ]
}

/** @purity pure */
function isSummaryElement(element: MspdiElement): boolean {
  return element['UID'] === String(PROJECT_SUMMARY_UID) && element['OutlineLevel'] === String(PROJECT_SUMMARY_OUTLINE_LEVEL)
}

/** @purity pure */
function carriedRowsOf(
  rows: readonly ({ readonly mspdiElement: MspdiElement } & Readonly<Record<string, unknown>>)[] | undefined,
  precedingKey: string,
): readonly CarriedRow[] {
  return (rows ?? []).map(/** @purity pure */ (row) => {
    const precedingUid = row[precedingKey]
    return { ...(typeof precedingUid === 'number' ? { precedingUid } : {}), mspdiElement: row.mspdiElement }
  })
}

interface TaskWriting {
  readonly scheduleData: ScheduleData
  readonly base: number
  readonly outlineLevels: ReadonlyMap<number, number>
  readonly numbers: ReadonlyMap<number, string>
  readonly wbsRebuilt: ReadonlySet<number>
  readonly hasChildren: ReadonlySet<number>
  readonly frames: readonly ClaimedFrame[]
  readonly within: WorkingCalendar
  readonly run: ExportRun
}

/** @purity pure */
function writtenTasks(scheduleData: ScheduleData, frames: readonly ClaimedFrame[], run: ExportRun): readonly XmlElement[] {
  const ordered = tasksInTreeOrder(scheduleData.tasks ?? [])
  const base = scheduleData.importedTopTaskOutlineLevel ?? 1
  const outlineLevels = new Map<number, number>()
  for (const [uid, depth] of taskDepths(ordered)) outlineLevels.set(uid, depth - 1 + base)
  const numbers = outlineNumbers(ordered, base)
  const writing: TaskWriting = {
    scheduleData,
    base,
    outlineLevels,
    numbers,
    wbsRebuilt: wbsRebuiltUids(ordered, { numbers, levels: outlineLevels }, GRS_NOTE_KEYS.importedOutlineNumber),
    hasChildren: new Set(ordered.flatMap((task) => (task.parentTaskUid === undefined ? [] : [task.parentTaskUid]))),
    frames,
    within: workingCalendarOf(scheduleData),
    run,
  }
  const rows = ordered.map((task, index) => ({ uid: task.uid, element: writtenTask(task, index, writing) }))
  return splicedRows(rows, carriedRowsOf(scheduleData.passthroughTasks, 'precedingTaskUid'), PATHS.task, run)
}

/** @purity pure */
function taskDepths(tasks: readonly Task[]): ReadonlyMap<number, number> {
  const parents = new Map<number, number | undefined>()
  for (const task of tasks) parents.set(task.uid, task.parentTaskUid)
  const depths = new Map<number, number>()
  for (const task of tasks) {
    let depth = 1
    let foundAt = task.parentTaskUid
    // Trap: bounded by the task count, since a document in hand may hold a ring.
    for (let steps = 0; steps < tasks.length && foundAt !== undefined; steps += 1) {
      depth += 1
      foundAt = parents.get(foundAt)
    }
    depths.set(task.uid, depth)
  }
  return depths
}

// Spec: EX-2
/** @purity pure */
function outlineNumbers(tasks: readonly Task[], base: number): ReadonlyMap<number, string> {
  const paths = new Map<number, readonly number[]>()
  const numbers = new Map<number, string>()
  const counters = new Map<string, number>()
  for (const task of tasks) {
    const parentKey = task.parentTaskUid === undefined ? '' : String(task.parentTaskUid)
    const next = (counters.get(parentKey) ?? 0) + 1
    counters.set(parentKey, next)
    const parentPath = task.parentTaskUid === undefined ? [] : paths.get(task.parentTaskUid) ?? []
    const path = [...parentPath, next]
    paths.set(task.uid, path)
    const shown = path.slice(1 - base)
    numbers.set(task.uid, shown.length === 0 ? '0' : shown.join('.'))
  }
  return numbers
}

// Spec: IMPS-1976
// Why: GRS writes these for a grs document and would write each twice if a merged task carried them too.
const CONSTRAINT_LEAVES: readonly string[] = ['ConstraintType', 'ConstraintDate']

/** @purity pure */
function isGrsSourced(scheduleData: ScheduleData): boolean {
  return (scheduleData.sourceFormat ?? 'grs') === 'grs'
}

/** @purity pure */
function writtenTask(task: Task, index: number, writing: TaskWriting): XmlElement {
  const fade = writtenFadeValues(task, writing.frames)
  const named: PlacedChild[] = [
    ...writtenTaskColumns(task),
    // Why: ID, OutlineNumber, OutlineLevel and Summary are values of the order and the tree, not of the task (EX-2).
    leaf('ID', String(index + writing.base)),
    ...optionalLeaf('OutlineNumber', writing.numbers.get(task.uid)),
    ...optionalLeaf('OutlineLevel', writing.outlineLevels.get(task.uid)),
    leaf('Summary', writing.hasChildren.has(task.uid) ? '1' : '0'),
    ...writtenActualDuration(task, writing.within, writing.run),
    ...(task.predecessorLinks ?? []).map(writtenDependency),
    ...fade.appended,
    ...writtenConstraintOfGrs(task, writing),
  ]
  const carried = withRebuiltWbs(writtenTaskPassthrough(fade.passthrough, writing), task.uid, writing)
  return { name: 'Task', text: '', children: writtenChildren(PATHS.task, named, carried) }
}

// Spec: EX-2, DV-16, DV-17
/** @purity pure */
function withRebuiltWbs(carried: Passthrough | undefined, uid: number, writing: TaskWriting): Passthrough | undefined {
  const number = writing.numbers.get(uid)
  const level = writing.outlineLevels.get(uid)
  if (carried === undefined || number === undefined || !writing.wbsRebuilt.has(uid)) return carried
  return { ...carried, WBS: number, ...(level === undefined ? {} : { WBSLevel: String(level) }) }
}

// Spec: IMPS-410, IMPS-422, IMPS-423
/** @purity pure */
function writtenTaskColumns(task: Task): PlacedChild[] {
  const countedFrom = task.grs.passthrough?.[GRS_NOTE_KEYS.stopCountedFrom]
  const isStopCounted = countedFrom !== undefined && countedFrom === (task.grs.passthrough?.['ActualDuration'] ?? '')
  return writtenColumns(task, isStopCounted ? TASK_COLUMNS.filter(([column]) => column !== 'stop') : TASK_COLUMNS)
}

// Spec: IMPS-1976, EX-18
// Why: a note ('#') is never left out here by name; the writer leaves every note out by its first character.
/** @purity pure */
function writtenTaskPassthrough(carried: Passthrough | undefined, writing: TaskWriting): Passthrough | undefined {
  if (carried === undefined || !isGrsSourced(writing.scheduleData)) return carried
  return withoutKeys(carried, CONSTRAINT_LEAVES)
}

const MUST_START_ON = '2'

// Spec: EX-11, EX-12, DV-8
// Why: a document read from MSPDI gets these when a task is edited, never on write (EX-2).
/** @purity pure */
function writtenConstraintOfGrs(task: Task, writing: TaskWriting): PlacedChild[] {
  if (!isGrsSourced(writing.scheduleData) || instantOf(task.start) === null || instantOf(task.finish) === null) return []
  const constraint = [leaf('ConstraintType', MUST_START_ON), leaf('ConstraintDate', task.start)]
  if (task.grs.passthrough?.['Duration'] !== undefined) return constraint
  try {
    const minutes = plannedDurationMinutesOf(writing.within, task)
    return minutes === null ? constraint : [...constraint, leaf('Duration', isoDurationTextOfMinutes(minutes))]
  } catch (why) {
    writing.run.notices.push(notice(
      `/Project/Tasks/Task[uid=${task.uid}]/Duration`,
      `could not be counted: ${why instanceof Error ? why.message : String(why)}`,
    ))
    return constraint
  }
}

/** @purity pure */
function withoutKeys(passthrough: Passthrough, names: readonly string[]): Passthrough | undefined {
  const kept = Object.fromEntries(Object.entries(passthrough).filter(([name]) => !names.includes(name)))
  return Object.keys(kept).length === 0 ? undefined : kept
}

// Spec: IMPS-416, IMPS-393, IMPS-394
/** @purity pure */
function writtenActualDuration(task: Task, within: WorkingCalendar, run: ExportRun): PlacedChild[] {
  if (task.grs.passthrough?.['ActualDuration'] !== undefined) return []
  const actual = actualInstantsOf(within, task)
  if (actual === null) return []
  try {
    return [leaf('ActualDuration', isoDurationTextOfMinutes(actualMinutesOf(within, actual[0], actual[1])))]
  } catch (why) {
    run.notices.push(notice(
      `/Project/Tasks/Task[uid=${task.uid}]/ActualDuration`,
      `could not be counted: ${why instanceof Error ? why.message : String(why)}`,
    ))
    return []
  }
}

// Spec: IMPS-362
/** @purity pure */
function writtenDependency(link: PredecessorLink): PlacedChild {
  const children = writtenChildren(PATHS.dependency, writtenColumns(link, LINK_COLUMNS), link.grs?.passthrough)
  return { element: { name: 'PredecessorLink', text: '', children } }
}

/** @purity pure */
function writtenResources(scheduleData: ScheduleData, run: ExportRun): readonly XmlElement[] {
  const rows = (scheduleData.resources ?? []).map(/** @purity semi-pure-immutable */ (resource, index) => {
    const named = [...writtenColumns(resource, RESOURCE_COLUMNS), leaf('ID', String(index + 1))]
    const children = writtenChildren(PATHS.resource, named, resource.grs?.passthrough)
    return { uid: resource.uid, element: { name: 'Resource', text: '', children } }
  })
  return splicedRows(rows, carriedRowsOf(scheduleData.passthroughResources, 'precedingResourceUid'), PATHS.resource, run)
}

// Spec: EX-14, DV-15
/** @purity pure */
function writtenAssignments(scheduleData: ScheduleData, run: ExportRun): readonly XmlElement[] {
  const rows = (scheduleData.assignments ?? []).map(/** @purity semi-pure-immutable */ (assignment) => {
    const carried = assignment.grs?.passthrough
    const named = [...writtenColumns(assignment, ASSIGNMENT_COLUMNS), ...absentLeaf(carried, 'Units', String(WHOLE_UNITS))]
    const children = writtenChildren(PATHS.assignment, named, carried)
    return { uid: assignment.uid, element: { name: 'Assignment', text: '', children } }
  })
  return splicedRows(rows, carriedRowsOf(scheduleData.passthroughAssignments, 'precedingAssignmentUid'), PATHS.assignment, run)
}

/** @purity pure */
function writtenCalendars(scheduleData: ScheduleData, run: ExportRun): readonly XmlElement[] {
  const rows = (scheduleData.calendars ?? []).map((calendar) => ({ uid: calendar.uid, element: writtenCalendar(calendar) }))
  return splicedRows(rows, carriedRowsOf(scheduleData.passthroughCalendars, 'precedingCalendarUid'), PATHS.calendar, run)
}

/** @purity pure */
function writtenCalendar(calendar: Calendar): XmlElement {
  const named: PlacedChild[] = writtenColumns(calendar, CALENDAR_COLUMNS)
  // Why: the partner writes -1 for a base calendar's missing base; reading dropped it, so it goes back here.
  if (calendar.isBaseCalendar === true && calendar.baseCalendarUid === undefined) {
    named.push(...absentLeaf(calendar.grs?.passthrough, 'BaseCalendarUID', String(NO_BASE_CALENDAR)))
  }
  const lists: (readonly [string, readonly XmlElement[]])[] = [
    ...(calendar.weekDays === undefined ? [] : [[WEEK_DAYS, calendar.weekDays.map(writtenWeekDay)] as const]),
    ...(calendar.exceptions === undefined ? [] : [[EXCEPTIONS, calendar.exceptions.map(writtenException)] as const]),
  ]
  const joined = withCarriedRowsJoined(lists, calendar.grs?.passthrough)
  named.push(...joined.collections)
  return { name: 'Calendar', text: '', children: writtenChildren(PATHS.calendar, named, joined.rest) }
}

// Spec: IMPS-2116
// Why: the partner takes one WeekDays and one Exceptions, so the carried rows go into the written list, after its own.
/** @purity pure */
function withCarriedRowsJoined(
  lists: readonly (readonly [string, readonly XmlElement[]])[],
  carried: Passthrough | undefined,
): WrittenLists {
  const joined: string[] = []
  const collections = lists.map(/** @purity non-pure */ ([name, rows]) => {
    const held = carried?.[name]
    const isEmptyList = typeof held === 'string' && held.trim() === ''
    if (!isEmptyList && !isHeldValues(held)) return collection(name, rows)
    joined.push(name)
    const kept = isHeldValues(held) ? writtenMspdiElement(name, held, `${PATHS.calendar}/${name}`).children : []
    return collection(name, [...rows, ...kept])
  })
  return { collections, rest: carried === undefined ? undefined : withoutKeys(carried, joined) }
}

/** @purity pure */
function writtenWeekDay(weekDay: WeekDay): XmlElement {
  const named = [...writtenColumns(weekDay, WEEKDAY_COLUMNS), ...writtenWorkingTimes(PATHS.weekDayWorkingTime, weekDay.workingTimes)]
  return { name: 'WeekDay', text: '', children: writtenChildren(PATHS.weekDay, named, weekDay.grs?.passthrough) }
}

// Spec: EX-13, DV-13, DV-14
/** @purity pure */
function writtenException(exception: Exception): XmlElement {
  const carried = exception.grs?.passthrough
  const named: PlacedChild[] = [
    ...writtenColumns(exception, EXCEPTION_COLUMNS),
    ...writtenWorkingTimes(PATHS.exceptionWorkingTime, exception.workingTimes),
  ]
  if (exception.type === DAILY_RECURRENCE_KIND && isNonRecurringException(exception)) {
    named.push(
      ...absentLeaf(carried, 'Occurrences', String(ONE_OCCURRENCE)),
      ...absentLeaf(carried, 'EnteredByOccurrences', String(ENDS_BY_FINISH_DATE)),
    )
  }
  const period = writtenColumns(exception, PERIOD_COLUMNS)
  if (period.length > 0) {
    named.push(collection('TimePeriod', writtenChildren(PATHS.exceptionPeriod, period, undefined)))
  }
  return { name: 'Exception', text: '', children: writtenChildren(PATHS.exception, named, carried) }
}

// Spec: IMPS-759
/** @purity pure */
function writtenWorkingTimes(path: ParentPath, workingTimes: readonly WorkingTime[] | undefined): PlacedChild[] {
  if (workingTimes === undefined || workingTimes.length === 0) return []
  const rows = workingTimes.map((one): XmlElement => ({
    name: 'WorkingTime',
    text: '',
    children: writtenChildren(path, writtenColumns(one, WORKING_TIME_COLUMNS), undefined),
  }))
  return [collection(WORKING_TIMES, rows)]
}
