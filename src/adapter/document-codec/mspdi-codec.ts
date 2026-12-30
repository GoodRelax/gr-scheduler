// File: DocumentCodec: DocumentCodec, MSPDI half: reads and writes the exchange partner's XML, keeping the round trip.
// @unit      UF-36   (docs/spec/05-07-design.md, table T-075)
// @component DocumentCodec, layer Adapter (table T-062)
// @purity    pure

import type { Document } from '../../entity/document-model/document/document'
import type {
  Assignment,
  MspdiElement,
  Passthrough,
  Project,
  Resource,
  ScheduleData,
  Task,
  WorkingCalendar,
} from '../../entity/document-model/schedule/schedule'
import {
  DATE_COLUMNS,
  convertedDateTimeOf,
  instantOf,
  scheduleDataZoneKeyOf,
  workingCalendarOf,
  workingTimeSetOf,
  zoneClockOf,
} from '../../entity/document-model/schedule/schedule'
import { columnKindOf, isColumnValue } from './grs-json-schema'
import {
  GRS_NOTE_KEYS,
  PARENT_ORDERS,
  holdsPj15Only,
  mspdiElementOf,
  passthroughOf,
  projectPassthroughOf,
  unwritableKeysOf,
  writtenChildren,
  writtenLists,
  writtenMspdiElement,
  type ParentPath,
  type PlacedChild,
} from './mspdi-child-placement'
import { claimedFrames, withSlopesReadToFit, writtenSlopeDefinitions } from './mspdi-slope-frames'
import { firstUnusableScheduleValue, mspdiFault, parentsInFileOrder, readXml, writtenXml, type MspdiFault, type MspdiRefusalReason, type UnusableMspdiValue, type XmlElement } from './mspdi-xml'
import { tasksFromRoot, writtenTasks } from './mspdi-tasks'
import { mspdiCalendarOf } from './mspdi-progress-reading'
import { mspdiDateTimeOf, type MspdiProgress } from './mspdi-progress-writing'
import type { SkippedPredecessorLink } from '../../use-case/import-document/import-document'
import { calendarsFromRoot, exceptionDaysWithUnreadTimes, type ExceptionDayWithUnreadTimes, writtenCalendars } from './mspdi-calendars'

export type { MspdiFault, MspdiRefusalReason } from './mspdi-xml'

export interface MspdiNotice {
  readonly at: string
  readonly what: string
}

export interface MspdiExclusions {
  readonly droppedTaskNames: readonly (string | null)[]
  readonly skippedPredecessorLinks: readonly SkippedPredecessorLink[]
}

export type MspdiDecoding =
  | (MspdiExclusions & {
      readonly ok: true
      readonly document: Document
      readonly notices: readonly MspdiNotice[]
      readonly duplicateLeaves: number
      // Spec: RS-116
      readonly shortenedSlopeTasks: number
      // Spec: RS-114
      readonly exceptionDaysWithUnreadTimes: readonly ExceptionDayWithUnreadTimes[]
    })
  | {
      readonly ok: false
      readonly reason: MspdiRefusalReason
      readonly faults: readonly MspdiFault[]
      readonly unusableValue?: UnusableMspdiValue
      // Spec: OP-22
      // Why: the text is no XML at all (written partway), apart from an XML that breaks the MSPDI schema.
      readonly isNotXml?: true
    }

export interface MspdiEncoding {
  readonly text: string
  readonly notices: readonly MspdiNotice[]
  // Spec: EX-18, EX-20, RS-108
  readonly leftOut: readonly MspdiNotice[]
}

// Why: the XSD's namespace, written for a document not imported; reading matches local names in any namespace.
export const MSPDI_NAMESPACE = 'http://schemas.microsoft.com/project/2007'

export const TASKS_ELEMENT = 'Tasks'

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
export function isTrue(element: XmlElement, name: string): boolean {
  const raw = textColumn(element, name)
  return raw !== null && booleanOf(raw) === true
}

/** @purity pure */
export function minutesOfDuration(raw: string): number | null {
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
export function optionalLeaf(name: string, value: unknown): PlacedChild[] {
  if (typeof value === 'boolean') return [leaf(name, value ? '1' : '0')]
  if (typeof value === 'string' || typeof value === 'number') return [leaf(name, String(value))]
  return []
}

const FULL_ASSIGNMENT_PERCENT = 100
const CONTACT_MAX_CODE_POINTS = 255
const MINUTES_PER_HOUR = 60
const SECONDS_PER_MINUTE = 60
const COST_FIELD_KIND = 0
export const ONE_OCCURRENCE = 1
export const ENDS_BY_FINISH_DATE = 0

// Why: a value the row carries goes back as read (FR-021), so a made one is placed only where none was carried.
/** @purity pure */
export function absentLeaf(passthrough: Passthrough | undefined, name: string, text: string): PlacedChild[] {
  return passthrough !== undefined && Object.hasOwn(passthrough, name) ? [] : [leaf(name, text)]
}

// Section: columns

export type ColumnPairs = readonly (readonly [column: string, element: string])[]

export interface ColumnsReading {
  readonly values: Readonly<Record<string, unknown>>
  readonly consumed: readonly string[]
  // Why: the UID column is the key a row is held by; null when the element holds no whole number there.
  readonly uid: number | null
}

// Spec: IMPS-764, IMPS-2110
// Why: a date-time keeps the text as written, offset included: the opening converts it and tells the text the file holds.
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
export function readColumns(element: XmlElement, definition: string, pairs: ColumnPairs): ColumnsReading {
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
export function writtenColumns(row: object, pairs: ColumnPairs): PlacedChild[] {
  const values = row as Readonly<Record<string, unknown>>
  return pairs.flatMap(([column, name]) => optionalLeaf(name, values[column]))
}

/** @purity pure */
export function grsOfPassthrough(passthrough: Passthrough | undefined): { readonly grs?: { readonly passthrough: Passthrough } } {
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

export const TASK_PLAN_COLUMNS: ColumnPairs = [
  ['uid', 'UID'], ['name', 'Name'], ['start', 'Start'], ['finish', 'Finish'],
  ['milestone', 'Milestone'], ['calendarUid', 'CalendarUID'], ['deadline', 'Deadline'],
  ['hyperlink', 'Hyperlink'], ['hyperlinkAddress', 'HyperlinkAddress'], ['notes', 'Notes'],
]

export const TASK_COLUMNS: ColumnPairs = [
  ...TASK_PLAN_COLUMNS,
  ['actualStop', 'Stop'], ['plannedResume', 'Resume'],
  ['actualStart', 'ActualStart'], ['actualFinish', 'ActualFinish'],
]

export const TASK_REBUILT: readonly string[] = [
  'ID', 'OutlineLevel', 'OutlineNumber', 'Summary', 'PredecessorLink',
  'ActualStart', 'ActualFinish', 'Stop', 'Resume', 'ResumeValid',
  'ActualDuration', 'PercentComplete', 'Baseline',
]

export const LINK_COLUMNS: ColumnPairs = [
  ['predecessorUid', 'PredecessorUID'], ['type', 'Type'], ['linkLag', 'LinkLag'], ['lagFormat', 'LagFormat'],
]

const RESOURCE_COLUMNS: ColumnPairs = [
  ['uid', 'UID'], ['name', 'Name'], ['type', 'Type'], ['isCostResource', 'IsCostResource'],
  ['calendarUid', 'CalendarUID'],
]

const ASSIGNMENT_COLUMNS: ColumnPairs = [['uid', 'UID'], ['taskUid', 'TaskUID'], ['resourceUid', 'ResourceUID']]

export const CALENDAR_COLUMNS: ColumnPairs = [
  ['uid', 'UID'], ['name', 'Name'], ['isBaseCalendar', 'IsBaseCalendar'], ['baseCalendarUid', 'BaseCalendarUID'],
]

export const WEEKDAY_COLUMNS: ColumnPairs = [['dayType', 'DayType'], ['dayWorking', 'DayWorking']]

export const EXCEPTION_COLUMNS: ColumnPairs = [
  ['name', 'Name'], ['dayWorking', 'DayWorking'], ['type', 'Type'], ['period', 'Period'],
]

export const PERIOD_COLUMNS: ColumnPairs = [['fromDate', 'FromDate'], ['toDate', 'ToDate']]

export const WORKING_TIME_COLUMNS: ColumnPairs = [['fromTime', 'FromTime'], ['toTime', 'ToTime']]

// Section: reading

/** @purity pure */
function rowWithDatesAsRead<Row extends object>(
  row: Row, columns: readonly (keyof Row)[], offsetMinutes: number, isCalendarDay: boolean,
): Row {
  let converted = row
  for (const column of columns) {
    const value = row[column]
    if (typeof value !== 'string') continue
    const read = convertedDateTimeOf(value, offsetMinutes, offsetMinutes, isCalendarDay)
    if (read.text !== null && (read.isOffsetDropped || read.isFractionDropped)) {
      converted = { ...converted, [column]: read.text }
    }
  }
  return converted
}

/** @purity pure */
function withExceptionDatesAsRead(scheduleData: ScheduleData): ScheduleData {
  const calendars = scheduleData.calendars?.map(/** @purity pure */ (calendar) => {
    const exceptions = calendar.exceptions?.map((exception) => rowWithDatesAsRead(exception, DATE_COLUMNS.Exception, 0, true))
    return exceptions === undefined ? calendar : { ...calendar, exceptions }
  })
  return calendars === undefined ? scheduleData : { ...scheduleData, calendars }
}

// Spec: IMPS-764
// Why: the opening still needs the original date text for its conversion notice.
/** @purity pure */
export function scheduleDatesForCounting(scheduleData: ScheduleData): {
  readonly workingCalendar: WorkingCalendar
  readonly offsetMinutes: number
  readonly taskWithDatesAsRead: (task: Task) => Task
} {
  const offsetMinutes = zoneClockOf(scheduleDataZoneKeyOf(scheduleData)).offsetMinutes
  return {
    offsetMinutes,
    workingCalendar: workingCalendarOf(withExceptionDatesAsRead(scheduleData)),
    taskWithDatesAsRead: (task) => rowWithDatesAsRead(task, DATE_COLUMNS.Task, offsetMinutes, false),
  }
}

// Spec: FR-021, FR-023, MR-9, MR-15, MR-18
/** @purity pure */
export function documentFromMspdi(text: string, current: Document): MspdiDecoding {
  const reading = readXml(withoutLeadingByteOrderMark(text))
  if (!reading.ok) return { ok: false, reason: 'notConformingToSchema', faults: [reading.fault], isNotXml: true }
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
  const read = scheduleDataFromRoot(root, reading.rootNamespace, current.scheduleData)
  if ('fault' in read) return { ok: false, reason: read.reason, faults: [read.fault] }
  const { scheduleData, shortenedSlopeTasks } = withSlopesReadToFit(read.scheduleData)
  return {
    ok: true,
    notices: read.notices,
    droppedTaskNames: read.droppedTaskNames,
    skippedPredecessorLinks: read.skippedPredecessorLinks,
    duplicateLeaves: duplicateLeafCount(root),
    shortenedSlopeTasks,
    exceptionDaysWithUnreadTimes: exceptionDaysWithUnreadTimes(withExceptionDatesAsRead(scheduleData)),
    document: mspdiDocumentOf(current, scheduleData),
  }
}

// Spec: OP-3, HS-6, AT-172, AT-175, S-126, IV-3
// Why: pinned rows of the current document name task groups the file does not have; its stamp is not this file's.
/** @purity pure */
function mspdiDocumentOf(current: Document, scheduleData: ScheduleData): Document {
  const settings = current.documentSettings
  const { pinnedTaskGroupIds: _pinned, ...unpinned } = settings ?? {}
  return {
    grsJsonVersion: current.grsJsonVersion,
    documentStamp: { lastEditedBy: { type: 'user' } },
    ...(settings === undefined ? {} : { documentSettings: unpinned }),
    scheduleData,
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

export interface RowsReading<Row> {
  readonly rows: readonly Row[]
  readonly carried: readonly CarriedRow[]
  readonly notices: readonly MspdiNotice[]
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

export interface ScheduleDataReading extends MspdiExclusions {
  readonly scheduleData: ScheduleData
  readonly notices: readonly MspdiNotice[]
}

export interface TaskStructureFault {
  readonly reason: 'duplicateTaskUid' | 'missingParentTask' | 'predecessorCycle'
  readonly fault: MspdiFault
}

const UNSEEN = 0
const ON_PATH = 1
const DONE = 2

// Spec: MR-10
// Why: a ring of predecessor links refuses an MSPDI file; a GRS JSON document keeps such a ring for VC-1 to find.
/** @purity pure */
function predecessorCycleFault(tasks: readonly Task[]): TaskStructureFault | null {
  const byUid = new Map(tasks.map((task) => [task.uid, task] as const))
  const state = new Map<number, number>()
  for (const first of tasks) {
    if ((state.get(first.uid) ?? UNSEEN) !== UNSEEN) continue
    const path: { readonly uid: number; readonly next: readonly number[]; at: number }[] = []
    const enter = (uid: number): void => {
      state.set(uid, ON_PATH)
      path.push({ uid, next: (byUid.get(uid)?.predecessorLinks ?? []).map((link) => link.predecessorUid), at: 0 })
    }
    enter(first.uid)
    while (path.length > 0) {
      const top = path[path.length - 1] as (typeof path)[number]
      const next = top.next[top.at]
      if (next === undefined) {
        state.set(top.uid, DONE)
        path.pop()
        continue
      }
      top.at += 1
      if (!byUid.has(next)) continue
      const seen = state.get(next) ?? UNSEEN
      if (seen === ON_PATH) {
        return { reason: 'predecessorCycle', fault: mspdiFault(`/${PATHS.task}[uid=${String(top.uid)}]`, `predecessor Task UID ${String(next)} closes a ring of predecessor links`) }
      }
      if (seen === UNSEEN) enter(next)
    }
  }
  return null
}

// Spec: MR-4, MR-15, MR-16, MR-18, IMPS-936, AT-195
/** @purity pure */
function scheduleDataFromRoot(
  root: XmlElement,
  namespace: string | null,
  current: ScheduleData,
): ScheduleDataReading | TaskStructureFault {
  const calendars = calendarsFromRoot(root)
  const project = projectFromRoot(root, namespace)
  const calendarSchedule: ScheduleData = {
    scheduleDataTimeZone: current.scheduleDataTimeZone,
    project,
    ...withListKeys('Calendars', calendars.rows, calendars.carried),
  }
  const { workingCalendar, offsetMinutes } = scheduleDatesForCounting(calendarSchedule)
  const tasks = tasksFromRoot(root, mspdiCalendarOf(workingCalendar, offsetMinutes))
  if ('fault' in tasks) return tasks
  const ring = predecessorCycleFault(tasks.rows)
  if (ring !== null) return ring
  const resources = rowsFromRoot(root, 'Resources', PATHS.resource, resourceFromElement)
  const assignments = rowsFromRoot<Assignment>(
    root,
    'Assignments',
    PATHS.assignment,
    assignmentFromElement(summaryTargetOf(root)),
    (assignment) => assignment.taskUid === undefined || !tasks.excludedTaskUids.has(assignment.taskUid),
  )
  const carriedAssignments = assignments.carried.filter(/** @purity pure */ (assignment) => {
    const taskUid = assignment.mspdiElement['TaskUID']
    const uid = wholeNumberOf(typeof taskUid === 'string' ? taskUid : null)
    return uid === null || !tasks.excludedTaskUids.has(uid)
  })
  const read: ScheduleData = {
    ...calendarSchedule,
    ...withoutUndefined({
      importedTopTaskOutlineLevel: tasks.outlineBase,
      mspdiImportCount: current.mspdiImportCount,
      lastMspdiImport: current.lastMspdiImport,
    }),
    ...withListKeys('Tasks', tasks.rows, tasks.carried),
    ...withListKeys('Resources', resources.rows, resources.carried),
    ...withListKeys('Assignments', assignments.rows, carriedAssignments),
    ...(tasks.taskGroups.length === 0 ? {} : { taskGroups: tasks.taskGroups }),
    ...(tasks.baselineTasks.length === 0 ? {} : { baselineTasks: tasks.baselineTasks }),
  }
  return {
    scheduleData: {
      ...read,
      sourceFormat: mspdiVersionOf(read),
      highestIssuedUid: highestUidRead(read, 0),
    },
    notices: [...calendars.notices, ...tasks.notices, ...resources.notices, ...assignments.notices],
    droppedTaskNames: tasks.droppedTaskNames,
    skippedPredecessorLinks: tasks.skippedPredecessorLinks,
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
export function isProjectSummary(element: XmlElement): boolean {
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

export type SummaryTarget = (element: XmlElement, column: string) => boolean

// Spec: MR-4, IV-2
// Why: the summary is carried, not a Task, so a row whose column points at it would point at nothing; it is carried too.
/** @purity pure */
export function summaryTargetOf(root: XmlElement): SummaryTarget {
  const collection = childOf(root, 'Tasks')
  const hasSummary = collection !== null
    && collection.children.some((element) => element.name === 'Task' && isProjectSummary(element))
  return (element, column) => hasSummary && integerColumn(element, column) === PROJECT_SUMMARY_UID
}

// Spec: IMPS-873
/** @purity pure */
export function outlineBaseOf(collection: XmlElement): number {
  for (const element of collection.children) {
    if (element.name !== 'Task') continue
    if (isTrue(element, 'IsNull') || isProjectSummary(element)) continue
    if (integerColumn(element, 'OutlineLevel') === 0) return 0
  }
  return 1
}

type RowReading<Row> =
  | { readonly kind: 'row'; readonly row: Row; readonly uid: number; readonly notices?: readonly MspdiNotice[] }
  | { readonly kind: 'carried'; readonly what?: string }

// Why: an element GRS cannot hold as a row is carried whole in its place (DF-3); UID 0 is the partner's own row.
/** @purity pure */
export function carriedReading(element: XmlElement, entity: string): RowReading<never> {
  if (integerColumn(element, 'UID') === 0 || isTrue(element, 'IsNull')) return { kind: 'carried' }
  return { kind: 'carried', what: `has no UID from 1 to ${GREATEST_UID}, so it is carried back unchanged instead of becoming ${entity}` }
}

/** @purity pure */
export function rowsFromRoot<Row>(
  root: XmlElement,
  collectionName: string,
  path: string,
  rowOf: (element: XmlElement, path: string) => RowReading<Row>,
  isIncluded?: (row: Row) => boolean,
): RowsReading<Row> {
  const collection = childOf(root, collectionName)
  const rowName = path.slice(path.lastIndexOf('/') + 1)
  const rows: Row[] = []
  const carried: CarriedRow[] = []
  const notices: MspdiNotice[] = []
  let precedingUid: number | undefined
  let ordinal = 0
  for (const element of collection?.children ?? []) {
    if (element.name !== rowName) continue
    ordinal += 1
    const read = rowOf(element, path)
    if (read.kind === 'row') {
      for (const rowNotice of read.notices ?? []) notices.push(rowNotice)
      if (isIncluded !== undefined && !isIncluded(read.row)) continue
      rows.push(read.row)
      precedingUid = read.uid
      continue
    }
    carried.push(...carriedRowOf(element, path, precedingUid))
    if (read.what !== undefined) notices.push(notice(`/${path}[${ordinal}]`, read.what))
  }
  return { rows, carried, notices }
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
  return /** @purity pure */ (element, path) => {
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
function unwritableKeyNotices(scheduleData: ScheduleData): readonly MspdiNotice[] {
  return carriedValuesOf(scheduleData).flatMap(([held, path]) => (held === undefined
    ? []
    : unwritableKeysOf(held, `/${path}`).map((at) => notice(at, 'is no XML element name, so it is not written'))))
}

// Section: writing

export interface WrittenElements {
  readonly elements: readonly XmlElement[]
  readonly notices: readonly MspdiNotice[]
}

// Spec: FR-021, DV-12, IO-1
// Why: the moment of the write is handed in (local wall time, no zone, to the second), so this stays pure.
/** @purity pure */
export function mspdiFromDocument(document: Document, lastSaved: string): MspdiEncoding {
  const scheduleData = document.scheduleData
  const unwritable = unwritableKeyNotices(scheduleData)
  const children = writtenProjectChildren(scheduleData, lastSaved)
  const root: XmlElement = { name: 'Project', text: '', children: children.elements }
  const namespace = scheduleData.project?.grs?.passthrough?.[GRS_NOTE_KEYS.importedNamespace]
  const written = writtenXml(root, typeof namespace === 'string' ? namespace : MSPDI_NAMESPACE)
  // Spec: EX-20, RS-108
  const stripped = written.strippedAt.map((at) => notice(at, 'held a char XML 1.0 cannot hold, left out of the file'))
  return { text: written.text, notices: children.notices, leftOut: [...unwritable, ...stripped] }
}

const GRS_SAVE_VERSION = '12'

// Why: ISO 4217's no-currency code, since no column of the document holds money.
const UNSTATED_CURRENCY_CODE = 'XXX'

/** @purity pure */
export function collection(name: string, rows: readonly XmlElement[]): PlacedChild {
  return { element: { name, text: '', children: rows } }
}

// Spec: EX-48, IMPS-762
/** @purity pure */
function scheduleWithExportCalendar(scheduleData: ScheduleData): ScheduleData {
  const within = workingCalendarOf(scheduleData)
  const project = scheduleData.project ?? {}
  const calendars = scheduleData.calendars ?? []
  if (calendars.includes(within.calendar)) {
    return { ...scheduleData, project: { ...project, calendarUid: within.calendar.uid } }
  }
  const usedUids = new Set([
    ...calendars.map((calendar) => calendar.uid),
    ...(scheduleData.passthroughCalendars ?? []).map(uidOfCarried),
  ])
  let calendarUid = 1
  while (usedUids.has(calendarUid)) calendarUid += 1
  const { workingTimes } = workingTimeSetOf(within)
  const weekDays = within.weekDays.map((day) => day.dayWorking === true ? { ...day, workingTimes } : day)
  return {
    ...scheduleData,
    project: { ...project, calendarUid },
    calendars: [...calendars, { uid: calendarUid, isBaseCalendar: true, weekDays }],
  }
}

type SummaryContact =
  | { readonly hasAssignments: false }
  | { readonly hasAssignments: true; readonly text: string | undefined }

export interface MspdiAssignees {
  readonly parentUids: ReadonlySet<number>
  // Why: an assigned parent whose assignees have no name holds undefined, so its carried Contact is left out too (EX-50).
  readonly contactsByTaskUid: ReadonlyMap<number, string | undefined>
  readonly unitsPercentByAssignmentUid: ReadonlyMap<number, number>
  readonly summaryContact: SummaryContact
}

/** @purity pure */
function carriedIntegerOf(element: MspdiElement, name: string): number | null {
  const value = element[name]
  return wholeNumberOf(typeof value === 'string' ? value : null)
}

// Spec: EX-50
/** @purity pure */
function contactOf(names: readonly string[]): string | undefined {
  const contactNames = names.filter((name) => name.trim().length > 0)
  if (contactNames.length === 0) return undefined
  return Array.from(contactNames.join(', ')).slice(0, CONTACT_MAX_CODE_POINTS).join('')
}

// Spec: EX-5, MR-4
/** @purity pure */
function summaryContactOf(scheduleData: ScheduleData, resourceNames: ReadonlyMap<number, string | undefined>): SummaryContact {
  const held = (scheduleData.passthroughAssignments ?? [])
    .filter((row) => carriedIntegerOf(row.mspdiElement, 'TaskUID') === PROJECT_SUMMARY_UID)
  if (held.length === 0) return { hasAssignments: false }
  const names: string[] = []
  for (const { mspdiElement } of held) {
    const uid = carriedIntegerOf(mspdiElement, 'ResourceUID')
    if (uid === null) continue
    const name = resourceNames.get(uid)
    if (name !== undefined) names.push(name)
  }
  return { hasAssignments: true, text: contactOf(names) }
}

// Spec: EX-14, EX-41, EX-50, AS-13
/** @purity pure */
function mspdiAssigneesOf(scheduleData: ScheduleData): MspdiAssignees {
  const parentUids = new Set<number>()
  for (const task of scheduleData.tasks ?? []) {
    if (task.parentTaskUid !== undefined) parentUids.add(task.parentTaskUid)
  }
  const resourceNames = new Map((scheduleData.resources ?? []).map((resource) => [resource.uid, resource.name] as const))
  for (const { mspdiElement } of scheduleData.passthroughResources ?? []) {
    const uid = carriedIntegerOf(mspdiElement, 'UID')
    const name = mspdiElement['Name']
    if (uid !== null && typeof name === 'string' && !resourceNames.has(uid)) resourceNames.set(uid, name)
  }
  const assignmentsByTaskUid = new Map<number, Map<number, Assignment>>()
  for (const assignment of scheduleData.assignments ?? []) {
    const { taskUid, resourceUid } = assignment
    if (taskUid === undefined || resourceUid === undefined || !resourceNames.has(resourceUid)) continue
    const assignments = assignmentsByTaskUid.get(taskUid) ?? new Map<number, Assignment>()
    if (!assignments.has(resourceUid)) assignments.set(resourceUid, assignment)
    assignmentsByTaskUid.set(taskUid, assignments)
  }
  const contactsByTaskUid = new Map<number, string | undefined>()
  const unitsPercentByAssignmentUid = new Map<number, number>()
  for (const [taskUid, assignments] of assignmentsByTaskUid) {
    if (parentUids.has(taskUid)) {
      const names: string[] = []
      for (const resourceUid of assignments.keys()) {
        const name = resourceNames.get(resourceUid)
        if (name !== undefined) names.push(name)
      }
      contactsByTaskUid.set(taskUid, contactOf(names))
      continue
    }
    const sharePercent = Math.floor(FULL_ASSIGNMENT_PERCENT / assignments.size)
    const remainderPercent = FULL_ASSIGNMENT_PERCENT - sharePercent * assignments.size
    const primary = assignments.values().next().value
    for (const assignment of assignments.values()) {
      unitsPercentByAssignmentUid.set(assignment.uid, sharePercent + (assignment === primary ? remainderPercent : 0))
    }
  }
  return {
    parentUids,
    contactsByTaskUid,
    unitsPercentByAssignmentUid,
    summaryContact: summaryContactOf(scheduleData, resourceNames),
  }
}

// Spec: EX-52
/** @purity pure */
function withoutCostFieldValues(elements: readonly XmlElement[]): readonly XmlElement[] {
  const costFieldIds = new Set<string>()
  const costDefinitions = new Set<XmlElement>()
  const definitions = elements.flatMap((element) => element.name === 'ExtendedAttributes' ? element.children : [])
  for (const definition of definitions) {
    if (definition.name !== 'ExtendedAttribute' || integerColumn(definition, 'CFType') !== COST_FIELD_KIND) continue
    costDefinitions.add(definition)
    const fieldId = textColumn(definition, 'FieldID')
    if (fieldId !== null && fieldId.trim().length > 0) costFieldIds.add(fieldId)
  }
  if (costDefinitions.size === 0) return elements
  /** @purity pure */
  const isCostField = (element: XmlElement): boolean => {
    if (element.name !== 'ExtendedAttribute') return false
    const fieldId = textColumn(element, 'FieldID')
    return fieldId !== null && costFieldIds.has(fieldId)
  }
  return elements.map(
    /** @purity pure */
    (element) => {
      if (element.name === 'ExtendedAttributes') {
        const children = element.children.map((definition) => costDefinitions.has(definition)
          ? { ...definition, children: definition.children.filter((child) => child.name !== 'ValueList') }
          : definition)
        return { ...element, children }
      }
      if (!['Tasks', 'Resources', 'Assignments'].includes(element.name)) return element
      const children = element.children.map((row) => ['Task', 'Resource', 'Assignment'].includes(row.name)
        ? { ...row, children: row.children.filter((child) => !isCostField(child)) }
        : row)
      return { ...element, children }
    },
  )
}

// Spec: IMPS-876, DV-12, DV-1, EX-7, EX-8, EX-48
/** @purity pure */
function writtenProjectChildren(scheduleData: ScheduleData, lastSaved: string): WrittenElements {
  const schedule = scheduleWithExportCalendar(scheduleData)
  const project = schedule.project ?? {}
  const { frames, notices: frameNotices } = claimedFrames(schedule)
  const definitions = writtenSlopeDefinitions(frames, project.grs?.passthrough)
  const { FinishDate: _originalFinish, ...carried } = definitions.passthrough ?? {}
  const assignees = mspdiAssigneesOf(schedule)
  const within = workingCalendarOf(schedule)
  const tasks = writtenTasks(schedule, frames, assignees, within)
  const named: PlacedChild[] = [
    ...absentLeaf(carried, 'SaveVersion', GRS_SAVE_VERSION),
    ...absentLeaf(carried, 'CurrencyCode', UNSTATED_CURRENCY_CODE),
    ...writtenColumns({
      ...project,
      startDate: project.startDate === undefined ? undefined : mspdiDateTimeOf(project.startDate, within, 'start'),
      statusDate: project.statusDate === undefined ? undefined : mspdiDateTimeOf(project.statusDate, within, 'finish'),
    }, PROJECT_COLUMNS),
    leaf('LastSaved', lastSaved),
    ...optionalLeaf('FinishDate', latestTaskFinish(tasks.progressByUid)),
    ...definitions.named,
  ]
  const lists = [
    ['Calendars', writtenCalendars(schedule)],
    ['Tasks', tasks],
    ['Resources', writtenResources(schedule)],
    ['Assignments', writtenAssignments(schedule, assignees, tasks.progressByUid)],
  ] as const
  const listed = writtenLists(lists.map(([name, written]) => [name, written.elements] as const), carried)
  const elements = writtenChildren(PATHS.project, [...named, ...listed.collections], listed.rest)
  return {
    elements: withoutCostFieldValues(elements),
    notices: [...frameNotices, ...lists.flatMap(([, written]) => written.notices)],
  }
}

// Spec: EX-7, DV-1
/** @purity pure */
function latestTaskFinish(progressByUid: ReadonlyMap<number, MspdiProgress>): string | null {
  let latest: string | null = null
  let latestInstant: number | null = null
  for (const { dates } of progressByUid.values()) {
    const instant = instantOf(dates.finish)
    if (instant === null) continue
    if (latestInstant === null || instant > latestInstant) {
      latestInstant = instant
      latest = dates.finish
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
export function splicedRows(
  rows: readonly WrittenRow[],
  carried: readonly CarriedRow[],
  path: string,
): WrittenElements {
  const name = path.slice(path.lastIndexOf('/') + 1)
  const written = (one: CarriedRow): XmlElement => writtenMspdiElement(name, one.mspdiElement, path)
  const known = new Set(rows.map((row) => row.uid))
  const isFirst = (one: CarriedRow): boolean =>
    isSummaryElement(one.mspdiElement) || one.precedingUid === undefined
  const lost = carried.filter((one) => !isFirst(one) && !known.has(one.precedingUid ?? 0))
  const elements = [
    ...carried.filter(isFirst).map(written),
    ...rows.flatMap((row) => [
      row.element,
      ...carried.filter((one) => !isFirst(one) && one.precedingUid === row.uid).map(written),
    ]),
    ...lost.map(written),
  ]
  const notices = lost.map((one) => notice(`/${path}[preceding uid=${one.precedingUid}]`,
    'follows a row the document no longer holds, so it is written last'))
  return { elements, notices }
}

/** @purity pure */
export function isSummaryElement(element: MspdiElement): boolean {
  return carriedIntegerOf(element, 'UID') === PROJECT_SUMMARY_UID
    && carriedIntegerOf(element, 'OutlineLevel') === PROJECT_SUMMARY_OUTLINE_LEVEL
}

/** @purity pure */
export function carriedRowsOf(
  rows: readonly ({ readonly mspdiElement: MspdiElement } & Readonly<Record<string, unknown>>)[] | undefined,
  precedingKey: string,
): readonly CarriedRow[] {
  return (rows ?? []).map(/** @purity pure */ (row) => {
    const precedingUid = row[precedingKey]
    return { ...(typeof precedingUid === 'number' ? { precedingUid } : {}), mspdiElement: row.mspdiElement }
  })
}

/** @purity pure */
function writtenResources(scheduleData: ScheduleData): WrittenElements {
  const rows = (scheduleData.resources ?? []).map(/** @purity pure */ (resource, index) => {
    const named = [...writtenColumns(resource, RESOURCE_COLUMNS), leaf('ID', String(index + 1))]
    const children = writtenChildren(PATHS.resource, named, resource.grs?.passthrough)
    return { uid: resource.uid, element: { name: 'Resource', text: '', children } }
  })
  return splicedRows(rows, carriedRowsOf(scheduleData.passthroughResources, 'precedingResourceUid'), PATHS.resource)
}

const ASSIGNMENT_DATE_COLUMNS: ColumnPairs = [
  ['start', 'Start'], ['finish', 'Finish'], ['actualStart', 'ActualStart'], ['actualFinish', 'ActualFinish'],
]

const EXCLUDED_ASSIGNMENT_PASSTHROUGH_CHILDREN: ReadonlySet<string> = new Set([
  'Units', 'Start', 'Finish', 'ActualStart', 'ActualFinish', 'Stop', 'Resume', 'ResumeValid', 'PercentWorkComplete',
])

// Spec: EX-9, EX-38
/** @purity pure */
function workTextOf(durationMinutes: number, unitsPercent: number): string {
  const hundredthsOfMinute = durationMinutes * unitsPercent
  const wholeMinutes = Math.floor(hundredthsOfMinute / FULL_ASSIGNMENT_PERCENT)
  const seconds = (hundredthsOfMinute % FULL_ASSIGNMENT_PERCENT) * SECONDS_PER_MINUTE / FULL_ASSIGNMENT_PERCENT
  return `PT${Math.floor(wholeMinutes / MINUTES_PER_HOUR)}H${wholeMinutes % MINUTES_PER_HOUR}M${seconds}S`
}

// Spec: EX-38, EX-39, DV-22, DV-23, DV-24
/** @purity pure */
function writtenAssignmentColumns(progress: MspdiProgress, unitsPercent: number): PlacedChild[] {
  const named = [
    leaf('Units', String(unitsPercent / FULL_ASSIGNMENT_PERCENT)),
    ...writtenColumns(progress.dates, ASSIGNMENT_DATE_COLUMNS),
  ]
  const durations = progress.durations
  if (durations === undefined) return named
  return [
    ...named,
    leaf('ActualWork', workTextOf(durations.mspdiActualDurationMinutes, unitsPercent)),
    leaf('RemainingWork', workTextOf(durations.remainingDurationMinutes, unitsPercent)),
    leaf('Work', workTextOf(durations.durationMinutes, unitsPercent)),
  ]
}

// Spec: EX-5, EX-14, EX-38, EX-39, EX-41
/** @purity pure */
function writtenAssignments(
  scheduleData: ScheduleData,
  assignees: MspdiAssignees,
  progressByUid: ReadonlyMap<number, MspdiProgress>,
): WrittenElements {
  const rows: WrittenRow[] = []
  for (const assignment of scheduleData.assignments ?? []) {
    const unitsPercent = assignees.unitsPercentByAssignmentUid.get(assignment.uid)
    if (assignment.taskUid === undefined || unitsPercent === undefined) continue
    const progress = progressByUid.get(assignment.taskUid)
    if (progress === undefined) continue
    const carried = Object.fromEntries(Object.entries(assignment.grs?.passthrough ?? {})
      .filter(([name]) => !EXCLUDED_ASSIGNMENT_PASSTHROUGH_CHILDREN.has(name)))
    const named = [...writtenColumns(assignment, ASSIGNMENT_COLUMNS), ...writtenAssignmentColumns(progress, unitsPercent)]
    const children = writtenChildren(PATHS.assignment, named, carried)
    rows.push({ uid: assignment.uid, element: { name: 'Assignment', text: '', children } })
  }
  const carried = carriedRowsOf(scheduleData.passthroughAssignments, 'precedingAssignmentUid').filter(
    /** @purity pure */
    (row) => {
      const taskUid = carriedIntegerOf(row.mspdiElement, 'TaskUID')
      // TODO(spec): EX-41 Does EX-41 override EX-3 and DF-3 when a carried TaskUID is absent or names no written task?
      return taskUid !== PROJECT_SUMMARY_UID && (taskUid === null || !progressByUid.has(taskUid))
    },
  )
  return splicedRows(rows, carried, PATHS.assignment)
}
