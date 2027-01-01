// File: DocumentCodec: DocumentCodec, MSPDI half: reads and writes the exchange partner's XML, keeping the round trip.
// @unit      UF-36   (docs/spec/05-07-design.md, table T-075)
// @component DocumentCodec, layer Adapter (table T-062)
// @purity    pure

import type { Document } from '../../entity/document-model/document/document'
import type {
  Assignment,
  MspdiElement,
  MspdiValue,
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
  isOverMsProjectUrlLimit,
  scheduleDataZoneKeyOf,
  workingCalendarOf,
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
import { type MspdiAssignees, mspdiAssigneesOf, type RemovedParentReference, type SkippedBaseline, type SkippedPredecessorLink, type TasksReading, tasksFromRoot, writtenTasks } from './mspdi-tasks'
import { mspdiCalendarOf } from './mspdi-progress-reading'
import { FULL_ASSIGNMENT_PERCENT, latestTaskFinish, mspdiDateTimeOf, type MspdiProgress, workTextOf } from './mspdi-progress-writing'
import { calendarsFromRoot, exceptionDaysWithUnreadTimes, type ExceptionDayWithUnreadTimes, scheduleWithExportCalendar, writtenCalendars } from './mspdi-calendars'
import { costDefinitionsFromRoot, costFieldsOf, type CostFieldTests, isOmittedRow, withoutCostFieldValues, withoutOmittedElements } from './read-omissions'

export type { MspdiFault, MspdiRefusalReason } from './mspdi-xml'

export interface MspdiNotice {
  readonly at: string
  readonly what: string
}

export interface MspdiExclusions {
  readonly droppedTaskNames: readonly (string | null)[]
  readonly skippedPredecessorLinks: readonly SkippedPredecessorLink[]
  readonly removedParentReferences: readonly RemovedParentReference[]
  readonly skippedBaselines: readonly SkippedBaseline[]
}

// Spec: MR-18
/** @purity pure */
export function mspdiExclusionsOf(reading: MspdiExclusions): MspdiExclusions {
  const { droppedTaskNames, skippedPredecessorLinks, removedParentReferences, skippedBaselines } = reading
  return { droppedTaskNames, skippedPredecessorLinks, removedParentReferences, skippedBaselines }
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
      // Spec: RS-140
      readonly loopTaskNames?: readonly (string | null)[]
      // Spec: OP-22
      // Why: the text is no XML at all (written partway), apart from an XML that breaks the MSPDI schema.
      readonly isNotXml?: true
    }

export interface MspdiEncoding {
  readonly text: string
  readonly notices: readonly MspdiNotice[]
  // Spec: EX-18, EX-20, RS-108
  readonly leftOut: readonly MspdiNotice[]
  // Spec: EX-60, RS-143
  readonly urlsLeftOut: readonly MspdiNotice[]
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

// Spec: IMPS-764, IMPS-2110, IMPS-2330
// Why: a date-time keeps the text as written, offset included: the opening converts it and tells the text the file holds.
/** @purity pure */
function columnValueOf(definition: string, column: string, text: string): unknown {
  if (definition === 'Task' && column === 'hyperlinkAddress' && isOverMsProjectUrlLimit(text)) return undefined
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
  ['milestone', 'Milestone'], ['deadline', 'Deadline'],
  ['hyperlink', 'Hyperlink'], ['hyperlinkAddress', 'HyperlinkAddress'], ['notes', 'Notes'],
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
  if ('fault' in read) return { ok: false, reason: read.reason, faults: [read.fault], ...(read.loopTaskNames === undefined ? {} : { loopTaskNames: read.loopTaskNames }) }
  const { scheduleData, shortenedSlopeTasks } = withSlopesReadToFit(read.scheduleData)
  return {
    ok: true,
    notices: read.notices,
    ...mspdiExclusionsOf(read),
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
function carriedRowOf(
  element: XmlElement,
  path: string,
  precedingUid: number | undefined,
  costFields: CostFieldTests | undefined,
): CarriedRow[] {
  const kept = costFields === undefined ? element : withoutOmittedElements(element, false, costFields)
  // Why: GRS JSON holds no carried row without a child, so a row of dropped values alone stays as it came.
  const mspdiElement = mspdiElementOf(kept, path) ?? mspdiElementOf(element, path)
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
  readonly loopTaskNames?: readonly (string | null)[]
}

interface AssignmentReading {
  readonly row: Assignment
  readonly element: XmlElement
  readonly consumed: readonly string[]
}

// Spec: MR-4, MR-17, IMPS-936, IMPS-878
/** @purity pure */
function assignmentsFromRoot(
  root: XmlElement,
  tasks: TasksReading,
  resources: RowsReading<Resource>,
  costFields: CostFieldTests,
): RowsReading<Assignment> {
  const assignments = rowsFromRoot<AssignmentReading>(
    root,
    'Assignments',
    PATHS.assignment,
    assignmentFromElement(summaryTargetOf(root)),
    ({ row }) => row.taskUid === undefined || !tasks.excludedTaskUids.has(row.taskUid),
    costFields,
  )
  const carried = assignments.carried.filter(/** @purity pure */ (assignment) => {
    const taskUid = carriedIntegerOf(assignment.mspdiElement, 'TaskUID')
    return taskUid === null || !tasks.excludedTaskUids.has(taskUid)
  })
  const taskUids = new Set(tasks.rows.map(({ uid }) => uid))
  const resourceUids = new Set(resources.rows.map(({ uid }) => uid))
  // Why: the export can send every other row back as it came, so such a row keeps its own dates and units.
  const rows = assignments.rows.map(/** @purity pure */ ({ row, element, consumed }): Assignment => {
    const isAssignee = row.taskUid !== undefined && taskUids.has(row.taskUid)
      && row.resourceUid !== undefined && resourceUids.has(row.resourceUid)
    const kept = withoutOmittedElements(element, isAssignee, costFields)
    return { ...row, ...grsOfPassthrough(passthroughOf(kept, PATHS.assignment, consumed)) }
  })
  return { rows, carried, notices: assignments.notices }
}

// Spec: MR-4, MR-15, MR-16, MR-18, IMPS-936, AT-195
/** @purity pure */
function scheduleDataFromRoot(
  root: XmlElement,
  namespace: string | null,
  current: ScheduleData,
): ScheduleDataReading | TaskStructureFault {
  const costFields = costFieldsOf(costDefinitionsFromRoot(root))
  const calendars = calendarsFromRoot(root)
  const project = projectFromRoot(root, namespace, costFields)
  const calendarSchedule: ScheduleData = {
    scheduleDataTimeZone: current.scheduleDataTimeZone,
    project,
    ...withListKeys('Calendars', calendars.rows, calendars.carried),
  }
  const { workingCalendar, offsetMinutes } = scheduleDatesForCounting(calendarSchedule)
  const tasks = tasksFromRoot(root, mspdiCalendarOf(workingCalendar, offsetMinutes), project, costFields)
  if ('fault' in tasks) return tasks
  const resources = rowsFromRoot(
    root,
    'Resources',
    PATHS.resource,
    (element, path) => resourceFromElement(element, path, costFields),
    undefined,
    costFields,
  )
  const assignments = assignmentsFromRoot(root, tasks, resources, costFields)
  const read: ScheduleData = {
    ...calendarSchedule,
    ...withoutUndefined({
      importedTopTaskOutlineLevel: tasks.outlineBase,
      documentMergeCount: current.documentMergeCount,
    }),
    ...withListKeys('Tasks', tasks.rows, tasks.carried),
    ...withListKeys('Resources', resources.rows, resources.carried),
    ...withListKeys('Assignments', assignments.rows, assignments.carried),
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
    ...mspdiExclusionsOf(tasks),
  }
}

/** @purity pure */
function withoutUndefined<Row extends object>(row: Row): Partial<Row> {
  return Object.fromEntries(Object.entries(row).filter(([, value]) => value !== undefined)) as Partial<Row>
}

const GREATEST_UID = 2147483647

/** @purity pure */
function isUidInRange(uid: number): boolean {
  return uid >= 1 && uid <= GREATEST_UID
}

/** @purity pure */
function textsOfValue(value: MspdiValue | undefined): readonly string[] {
  if (typeof value === 'string') return [value]
  return Array.isArray(value) ? value.flatMap(textsOfValue) : []
}

// Why: a held list of values is written as one UID element each, so every value of the list is a uid in the file.
/** @purity pure */
export function uidsOfCarried(row: { readonly mspdiElement: MspdiElement }): readonly number[] {
  return textsOfValue(row.mspdiElement['UID'])
    .map(wholeNumberOf)
    .filter((uid) => uid !== null)
    .filter(isUidInRange)
}

// Spec: AT-20, IMPS-2391
// Why: a carried row and a baseline keep their uid in the file written back, so a new uid must pass them too.
/** @purity pure */
export function highestUidRead(scheduleData: ScheduleData, held: number): number {
  const lists = [
    scheduleData.tasks, scheduleData.resources, scheduleData.assignments,
    scheduleData.calendars, scheduleData.baselineTasks,
  ]
  const carriedLists = [
    scheduleData.passthroughTasks, scheduleData.passthroughResources,
    scheduleData.passthroughAssignments, scheduleData.passthroughCalendars,
  ]
  let highest = held
  for (const rows of lists) {
    for (const row of rows ?? []) if (isUidInRange(row.uid)) highest = Math.max(highest, row.uid)
  }
  for (const rows of carriedLists) {
    for (const row of rows ?? []) highest = Math.max(highest, ...uidsOfCarried(row))
  }
  return highest
}

// Spec: IMPS-876, IMPS-878
/** @purity pure */
function projectFromRoot(root: XmlElement, namespace: string | null, costFields: CostFieldTests): Project {
  const columns = readColumns(root, 'Project', PROJECT_COLUMNS)
  const kept = withoutOmittedElements(root, true, costFields)
  const read = projectPassthroughOf(kept, [...columns.consumed, ...PROJECT_REBUILT])
  // Spec: EX-15
  const passthrough = namespace === null ? read : { ...read, [GRS_NOTE_KEYS.importedNamespace]: namespace }
  return { ...columns.values, ...grsOfPassthrough(passthrough) } as Project
}

// Why: MS Project writes one project summary task per file; UID and OutlineLevel tell it, never ID (DV-4).
export const PROJECT_SUMMARY_UID = 0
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
  costFields?: CostFieldTests,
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
    if (isOmittedRow(rowName, (name) => integerColumn(element, name))) continue
    const read = rowOf(element, path)
    if (read.kind === 'row') {
      for (const rowNotice of read.notices ?? []) notices.push(rowNotice)
      if (isIncluded !== undefined && !isIncluded(read.row)) continue
      rows.push(read.row)
      precedingUid = read.uid
      continue
    }
    carried.push(...carriedRowOf(element, path, precedingUid, costFields))
    if (read.what !== undefined) notices.push(notice(`/${path}[${ordinal}]`, read.what))
  }
  return { rows, carried, notices }
}

/** @purity pure */
function resourceFromElement(element: XmlElement, path: string, costFields: CostFieldTests): RowReading<Resource> {
  if (isTrue(element, 'IsNull')) return { kind: 'carried' }
  const columns = readColumns(element, 'Resource', RESOURCE_COLUMNS)
  if (columns.uid === null) return carriedReading(element, 'a resource')
  const kept = withoutOmittedElements(element, true, costFields)
  const passthrough = passthroughOf(kept, path, [...columns.consumed, 'ID'])
  return { kind: 'row', uid: columns.uid, row: { ...columns.values, ...grsOfPassthrough(passthrough) } as Resource }
}

// Spec: MR-4, EX-14
/** @purity pure */
function assignmentFromElement(summaryTarget: SummaryTarget): (element: XmlElement) => RowReading<AssignmentReading> {
  return /** @purity pure */ (element) => {
    const columns = readColumns(element, 'Assignment', ASSIGNMENT_COLUMNS)
    if (columns.uid === null) return carriedReading(element, 'an assignment')
    const isUnheld = (column: string, name: string): boolean =>
      textColumn(element, name) !== null && columns.values[column] === undefined
    if (summaryTarget(element, 'TaskUID') || isUnheld('taskUid', 'TaskUID') || isUnheld('resourceUid', 'ResourceUID')) {
      return { kind: 'carried' }
    }
    return {
      kind: 'row',
      uid: columns.uid,
      row: { row: columns.values as unknown as Assignment, element, consumed: columns.consumed },
    }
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

// Spec: EX-60, RS-143
// Why: a URL cut to its head points at another page, so a longer one is left out whole; the document keeps it.
/** @purity pure */
function withOverLongUrlsLeftOut(scheduleData: ScheduleData): { readonly scheduleData: ScheduleData; readonly leftOut: readonly MspdiNotice[] } {
  const tasks = scheduleData.tasks ?? []
  const leftOut = tasks.filter((task) => isOverMsProjectUrlLimit(task.hyperlinkAddress)).map(/** @purity pure */ (task) =>
    notice(`/${PATHS.task}[UID=${String(task.uid)}]/HyperlinkAddress`, 'is longer than MS Project holds, left out of the file'))
  if (leftOut.length === 0) return { scheduleData, leftOut }
  const kept = tasks.map(/** @purity pure */ (task) => {
    if (!isOverMsProjectUrlLimit(task.hyperlinkAddress)) return task
    const { hyperlinkAddress: _leftOut, ...rest } = task
    return rest
  })
  return { scheduleData: { ...scheduleData, tasks: kept }, leftOut }
}

export interface WrittenElements {
  readonly elements: readonly XmlElement[]
  readonly notices: readonly MspdiNotice[]
}

// Spec: FR-021, DV-12, IO-1
// Why: the moment of the write is handed in (local wall time, no zone, to the second), so this stays pure.
/** @purity pure */
export function mspdiFromDocument(document: Document, lastSaved: string): MspdiEncoding {
  const urls = withOverLongUrlsLeftOut(document.scheduleData)
  const scheduleData = urls.scheduleData
  const unwritable = unwritableKeyNotices(scheduleData)
  const children = writtenProjectChildren(scheduleData, lastSaved)
  const root: XmlElement = { name: 'Project', text: '', children: children.elements }
  const namespace = scheduleData.project?.grs?.passthrough?.[GRS_NOTE_KEYS.importedNamespace]
  const written = writtenXml(root, typeof namespace === 'string' ? namespace : MSPDI_NAMESPACE)
  // Spec: EX-20, RS-108
  const stripped = written.strippedAt.map((at) => notice(at, 'held a char XML 1.0 cannot hold, left out of the file'))
  return { text: written.text, notices: children.notices, leftOut: [...unwritable, ...stripped], urlsLeftOut: urls.leftOut }
}

const GRS_SAVE_VERSION = '12'

// Why: ISO 4217's no-currency code, since no column of the document holds money.
const UNSTATED_CURRENCY_CODE = 'XXX'

/** @purity pure */
export function collection(name: string, rows: readonly XmlElement[]): PlacedChild {
  return { element: { name, text: '', children: rows } }
}

/** @purity pure */
export function carriedIntegerOf(element: MspdiElement, name: string): number | null {
  const value = element[name]
  return wholeNumberOf(typeof value === 'string' ? value : null)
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
  const isFirst = (one: CarriedRow): boolean =>
    isSummaryElement(one.mspdiElement) || one.precedingUid === undefined
  const followersByUid = new Map<number | undefined, CarriedRow[]>()
  for (const one of carried) {
    if (isFirst(one)) continue
    const followers = followersByUid.get(one.precedingUid)
    if (followers === undefined) followersByUid.set(one.precedingUid, [one])
    else followers.push(one)
  }
  const elements = carried.filter(isFirst).map(written)
  for (const row of rows) {
    elements.push(row.element, ...(followersByUid.get(row.uid) ?? []).map(written))
    followersByUid.delete(row.uid)
  }
  const lost = carried.filter((one) => followersByUid.has(one.precedingUid))
  elements.push(...lost.map(written))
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

// Spec: EX-5, EX-14, EX-38, EX-39, EX-41, DF-3, IMPS-878
/** @purity pure */
function writtenAssignments(
  scheduleData: ScheduleData,
  assignees: MspdiAssignees,
  progressByUid: ReadonlyMap<number, MspdiProgress>,
): WrittenElements {
  const rows: WrittenRow[] = []
  const resourceUids = new Set((scheduleData.resources ?? []).map(/** @purity pure */ (one) => one.uid))
  for (const assignment of scheduleData.assignments ?? []) {
    const unitsPercent = assignees.unitsPercentByAssignmentUid.get(assignment.uid)
    const carried = Object.fromEntries(Object.entries(assignment.grs?.passthrough ?? {})
      .filter(([name]) => !EXCLUDED_ASSIGNMENT_PASSTHROUGH_CHILDREN.has(name)))
    // Why: a row without a task or whose resource the document lacks is no assignee EX-41 rebuilds, so it goes back as it came (IMPS-878).
    const isAssignee = assignment.taskUid !== undefined && resourceUids.has(assignment.resourceUid ?? Number.NaN)
    if (unitsPercent === undefined && !isAssignee) {
      const asCame = writtenChildren(PATHS.assignment, writtenColumns(assignment, ASSIGNMENT_COLUMNS), assignment.grs?.passthrough ?? {})
      rows.push({ uid: assignment.uid, element: { name: 'Assignment', text: '', children: asCame } })
    }
    if (assignment.taskUid === undefined || unitsPercent === undefined) continue
    const progress = progressByUid.get(assignment.taskUid)
    if (progress === undefined) continue
    const named = [...writtenColumns(assignment, ASSIGNMENT_COLUMNS), ...writtenAssignmentColumns(progress, unitsPercent)]
    const children = writtenChildren(PATHS.assignment, named, carried)
    rows.push({ uid: assignment.uid, element: { name: 'Assignment', text: '', children } })
  }
  // Why: only a file that holds the project summary gave its assignees to the summary Contact (EX-5); otherwise the row goes back as it came.
  const hasSummary = (scheduleData.passthroughTasks ?? []).some((row) => isSummaryElement(row.mspdiElement))
  const carried = carriedRowsOf(scheduleData.passthroughAssignments, 'precedingAssignmentUid').filter(
    /** @purity pure */
    (row) => !isOmittedRow('Assignment', (name) => carriedIntegerOf(row.mspdiElement, name))
      && (!hasSummary || carriedIntegerOf(row.mspdiElement, 'TaskUID') !== PROJECT_SUMMARY_UID),
  )
  return splicedRows(rows, carried, PATHS.assignment)
}
