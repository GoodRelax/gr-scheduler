// File: EditDocument: the Project commands of table T-108.
// @unit      UF-17  (docs/spec/05-07-design.md, table T-075)
// @component EditDocument, layer UseCase (table T-062)
// @purity    pure

import { SETTINGS_CONSTANTS } from '../../entity/document-model/document-settings/document-settings'
import {
  compareDays,
  DATE_COLUMNS,
  dayOf,
  convertedDateTimeOf,
  instantOf,
  instantOnSideReader,
  isNonDaylightTimeZoneKey,
  MINUTES_PER_CALENDAR_DAY,
  sideOfTaskColumn,
  standardTimeZoneKeyOf,
  startSideOf,
  scheduleDataZoneKeyOf,
  textOfInstant,
  workingCalendarOf,
  workingSpansReader,
  zoneClockOf,
  type BaselineTask,
  type CalendarDay,
  type DateTimeSide,
  type ReadInstantOnSide,
  type Project,
  type ScheduleData,
  type StandardUtcOffset,
  type Task,
} from '../../entity/document-model/schedule/schedule'
import type { Document } from '../../entity/document-model/document/document'
import type { EditResult, Refusal } from './edit-document'
import {
  acceptedEdit,
  editedRecord,
  isCommandDateTime,
  listsOf,
  refusedEdit,
  reject,
  unwrittenEditRefusal,
  setGroupsOf,
  withScheduleData,
  editResultOfWrittenRecord,
} from './edit-document'

// <generated -- do not edit by hand>
// From docs/spec/_source/document-commands.json (table T-108, ProjectCommand).
// Spec: T-108, CM-104
export interface EditProjectSet {
  readonly title?: NonNullable<Project['title']>
  readonly name?: NonNullable<Project['name']>
  readonly subject?: NonNullable<Project['subject']>
  readonly category?: NonNullable<Project['category']>
  readonly company?: NonNullable<Project['company']>
  readonly manager?: NonNullable<Project['manager']>
  readonly author?: NonNullable<Project['author']>
  readonly revision?: NonNullable<Project['revision']>
  readonly startDate?: NonNullable<Project['startDate']>
  readonly statusDate?: NonNullable<Project['statusDate']>
}
export type EditProjectClear =
  | '/title'
  | '/name'
  | '/subject'
  | '/category'
  | '/company'
  | '/manager'
  | '/author'
  | '/revision'
  | '/startDate'
  | '/statusDate'
const EDIT_PROJECT_CLEARS: readonly EditProjectClear[] = [
  '/title',
  '/name',
  '/subject',
  '/category',
  '/company',
  '/manager',
  '/author',
  '/revision',
  '/startDate',
  '/statusDate',
]

// Spec: T-108
export type ProjectCommand =
  | {
      readonly type: 'editProject'
      readonly set?: EditProjectSet
      readonly clear?: readonly EditProjectClear[]
    }
  | { readonly type: 'setStatusDateToNow' }
  | {
      readonly type: 'setScheduleDataTimeZone'
      readonly scheduleDataTimeZone: NonNullable<ScheduleData['scheduleDataTimeZone']>
    }
  | { readonly type: 'shiftScheduleByMinutes'; readonly minutes: number }
// </generated>

export type ProjectProfileFields = EditProjectSet

const PROJECT_GROUPS = setGroupsOf<EditProjectSet>()()

const NO_PROJECT: Project = {}

// Spec: CM-104, CM-94, CM-98, IMPS-312
/** @purity pure */
export function editProject(document: Document, command: ProjectCommand, writtenAt?: string): EditResult {
  if (command.type === 'editProject') return projectEdited(document, command)
  if (command.type === 'setStatusDateToNow') return statusDateSetToNow(document, writtenAt)
  if (command.type === 'setScheduleDataTimeZone') return withScheduleDataTimeZone(document, command.scheduleDataTimeZone)
  return withScheduleTimesShifted(document, command.minutes)
}

// Spec: FR-387, CM-124, IMPS-2155, IMPS-2156
// Why: the write hands over the time it stamps the document with, so the status date and the stamp name one moment.
/** @purity pure */
function statusDateSetToNow(document: Document, writtenAt: string | undefined): EditResult {
  const zoneMinutes = zoneClockOf(scheduleDataZoneKeyOf(document.scheduleData)).offsetMinutes
  const now = writtenAt === undefined ? null : instantOf(convertedDateTimeOf(writtenAt, zoneMinutes, zoneMinutes).text)
  if (now === null) return refusedEdit([reject('CM-124', 'IMPS-2155', 'the write hands over no time for the status date')])
  // Why: an instant counts whole minutes, so writing it back drops the seconds.
  const project: Project = { ...(document.scheduleData.project ?? NO_PROJECT), statusDate: textOfInstant(now) }
  const refusal = statusDateRefusal(project, 'CM-124')
  return refusal === null ? acceptedEdit(withScheduleData(document, { project })) : refusedEdit([refusal])
}

type ProjectRule = (project: Project) => Refusal | null

// Spec: CM-104, FR-035, FR-046, PF-8, IV-14
const PROJECT_RULES: Readonly<Partial<Record<string, ProjectRule>>> = {
  '/title': (project) => (project.title === '' ? reject('CM-104', 'FR-035', 'the document name may not be an empty string') : null),
  '/startDate': (project) => (isCommandDateTime(project.startDate) ? null : reject('CM-104', 'PF-8', `startDate is not a date: ${String(project.startDate)}`)),
  '/statusDate': (project) => statusDateRefusal(project, 'CM-104'),
}

/** @purity pure */
function statusDateRefusal(project: Project, row: string): Refusal | null {
  const statusDay = isCommandDateTime(project.statusDate) ? dayOf(project.statusDate) : null
  if (statusDay === null) return reject(row, 'FR-046', `not a date: ${String(project.statusDate)}`)
  if (isAcceptedDay(statusDay)) return null
  return reject(row, 'IV-14', `the status date leaves the accepted days: ${String(project.statusDate)}`)
}

// Spec: CM-104, FR-074, PF-1, PF-2, PF-3, PF-4, PF-5, PF-6, PF-7, PF-9, IMPS-1097
/** @purity pure */
function projectEdited(document: Document, command: Extract<ProjectCommand, { readonly type: 'editProject' }>): EditResult {
  const held = document.scheduleData.project ?? NO_PROJECT
  const written = editedRecord(held, command, PROJECT_GROUPS, EDIT_PROJECT_CLEARS)
  if (!written.ok) return refusedEdit([unwrittenEditRefusal('CM-104', written)])
  const refusals = written.setPointers.flatMap(/** @purity semi-pure-immutable */ (pointer) => {
    const refusal = PROJECT_RULES[pointer]?.(written.record) ?? null
    return refusal === null ? [] : [refusal]
  })
  return editResultOfWrittenRecord(document, held, written.record, refusals, /** @purity pure */ (record) => {
    const isEmpty = Object.keys(record).length === 0
    return withScheduleData(document, { project: isEmpty ? undefined : record })
  })
}

// Spec: IMPS-737
// Why: the stored numbers stay; only the time zone they are read in moves (FR-156, Don't Convert).
/** @purity pure */
function withScheduleDataTimeZone(document: Document, timeZone: ScheduleData['scheduleDataTimeZone']): EditResult {
  const offset: unknown = (timeZone as { readonly utcOffset?: unknown } | null)?.utcOffset
  if (typeof offset !== 'string' || !isNonDaylightTimeZoneKey(standardTimeZoneKeyOf(offset as StandardUtcOffset))) {
    return refusedEdit([reject('CM-94', 'FR-156', `not a standard-time offset: ${String(offset)}`)])
  }
  if (document.scheduleData.scheduleDataTimeZone.utcOffset === offset) return acceptedEdit(document)
  return acceptedEdit(withScheduleData(document, { scheduleDataTimeZone: { utcOffset: offset as StandardUtcOffset } }))
}

// Why: every date column of Task is one of the columns WT-1 to WT-5 name, and the reverse (BS-1).
const SHIFTED_TASK_COLUMNS = DATE_COLUMNS.Task as readonly (keyof Task & string)[]

const SHIFTED_BASELINE_COLUMNS = DATE_COLUMNS.BaselineTask as readonly (keyof BaselineTask & string)[]

// Spec: BS-1, FR-157
const SHIFTED_PROJECT_COLUMNS = ['startDate', 'statusDate'] as const satisfies readonly (keyof Project)[]

const ACCEPTED_DAYS = {
  first: dayOf(SETTINGS_CONSTANTS.importMinDate),
  last: dayOf(SETTINGS_CONSTANTS.importMaxDate),
}

/** @purity pure */
export function isAcceptedDay(day: CalendarDay): boolean {
  const { first, last } = ACCEPTED_DAYS
  return (first === null || compareDays(day, first) >= 0) && (last === null || compareDays(day, last) <= 0)
}

type ShiftedRow<TRow> = { readonly row: TRow; readonly outside: readonly string[] }

// Spec: BS-1, BS-4
/** @purity pure */
function shiftedRow<TRow extends object>(
  row: TRow,
  columns: readonly (keyof TRow & string)[],
  minutes: number,
  at: { readonly onSide: ReadInstantOnSide; readonly sideOf: (column: string) => DateTimeSide },
): ShiftedRow<TRow> {
  let held = row
  const outside: string[] = []
  for (const column of columns) {
    const cell: unknown = row[column]
    const text = typeof cell === 'string' ? cell : undefined
    const instant = at.onSide(text, at.sideOf(column))
    if (instant === null) continue
    const moved = textOfInstant(instant + minutes)
    const day = dayOf(moved)
    if (day === null || !isAcceptedDay(day)) outside.push(`${column}=${String(text)}`)
    else if (moved !== text) held = { ...held, [column]: moved }
  }
  return { row: held, outside }
}

/** @purity pure */
export function projectSideOf(column: string): DateTimeSide {
  return column === 'startDate' ? 'start' : 'finish'
}

// Spec: CM-98, FR-157, T-377, BS-1, BS-2, BS-4, FR-054, WT-1, WT-4, IMPS-748, IMPS-749
// Why: one write for every column BS-1 names; the calendar and the whole-day ranges (BS-2) stay, as FR-157 says.
/** @purity pure */
function withScheduleTimesShifted(document: Document, minutes: number): EditResult {
  if (!Number.isInteger(minutes)) {
    return refusedEdit([reject('CM-98', 'FR-157', `the shift is not a whole number of minutes: ${minutes}`)])
  }
  if (minutes === 0) return acceptedEdit(document)
  const data = document.scheduleData
  const lists = listsOf(data)
  const onSide = instantOnSideReader(workingCalendarOf(data))
  const onTask = (row: Task | BaselineTask) => ({ onSide, sideOf: (column: string) => sideOfTaskColumn(row, column) })
  const tasks = lists.tasks.map((task) => shiftedRow(task, SHIFTED_TASK_COLUMNS, minutes, onTask(task)))
  const baselines = lists.baselineTasks.map((one) => shiftedRow(one, SHIFTED_BASELINE_COLUMNS, minutes, onTask(one)))
  const project = shiftedRow(data.project ?? NO_PROJECT, SHIFTED_PROJECT_COLUMNS, minutes, { onSide, sideOf: projectSideOf })
  const outside = [
    ...tasks.flatMap((one) => one.outside.map((what) => `task ${one.row.uid} ${what}`)),
    ...baselines.flatMap((one) => one.outside.map((what) => `baseline ${one.row.uid} ${what}`)),
    ...project.outside.map((what) => `project ${what}`),
  ]
  if (outside.length > 0) {
    return refusedEdit([reject('CM-98', 'IV-14', `the shift leaves the accepted days: ${outside.join(', ')}`)])
  }
  const parts = { tasks: tasks.map((one) => one.row), baselineTasks: baselines.map((one) => one.row) }
  return acceptedEdit(withScheduleData(document, data.project === undefined ? parts : { ...parts, project: project.row }))
}

type SpansOfSerial = ReturnType<typeof workingSpansReader>

// Spec: BS-3, FR-054
// Why: a start stands inside a range that holds its minute; a finish inside one that ends at or after it.
/** @purity pure */
export function isInsideWorkingTime(spansOf: SpansOfSerial, instant: number, side: 'start' | 'finish'): boolean {
  const at = side === 'finish' ? instant - 1 : instant
  const serialOf = Math.floor(at / MINUTES_PER_CALENDAR_DAY)
  const minute = instant - serialOf * MINUTES_PER_CALENDAR_DAY
  return spansOf(serialOf).some((span) => (side === 'start' ? span.from <= minute && minute < span.to : span.from < minute && minute <= span.to))
}

/** @purity pure */
function shiftExampleOf(tasks: readonly Task[], minutes: number, onSide: ReadInstantOnSide) {
  const task = tasks.find((one) => onSide(one.start, startSideOf(one)) !== null)
  const start = task === undefined ? null : onSide(task.start, startSideOf(task))
  if (task === undefined || start === null) return null
  return { name: task.name ?? '', before: textOfInstant(start), after: textOfInstant(start + minutes) }
}

// Spec: BS-3, FR-157, QN-14
// Why: what the question shows before the shift is written; the rewrite itself is withScheduleTimesShifted.
/** @purity pure */
export function timeShiftPreviewOf(document: Document, minutes: number) {
  const within = workingCalendarOf(document.scheduleData)
  const spansOf = workingSpansReader(within)
  const onSide = instantOnSideReader(within)
  const shifted = listsOf(document.scheduleData).tasks.filter((task) =>
    SHIFTED_TASK_COLUMNS.some((column) => instantOf(task[column] as string | undefined) !== null))
  const outside = shifted.filter(/** @purity pure */ (task) => {
    const start = onSide(task.start, startSideOf(task))
    const finish = onSide(task.finish, 'finish')
    return (
      (start !== null && !isInsideWorkingTime(spansOf, start + minutes, 'start')) ||
      (finish !== null && !isInsideWorkingTime(spansOf, finish + minutes, 'finish'))
    )
  })
  return { minutes, taskCount: shifted.length, outsideCount: outside.length, example: shiftExampleOf(shifted, minutes, onSide) }
}
