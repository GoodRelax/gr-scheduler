// File: SingleHtmlShell: reads an opened file's text into a document to take in -- decodes it, names why it was refused, reads a broken same-version GRS JSON into a repair, and drops tasks with their WBS subtrees.
// @unit      UF-243  (docs/spec/05-07-design.md, table T-075)
// @component SingleHtmlShell, layer Framework (table T-062)
// @purity    pure

import type { Document } from '../../entity/document-model/document/document'
import { scheduleViolations, withCompletedCustomColors, type ScheduleData } from '../../entity/document-model/schedule/schedule'
import { editDocument, listsOf, wbsSubtreesOf } from '../../use-case/edit-document/edit-document'
import { taskUidsWithAnUnusableDate } from '../../use-case/exchange-with-wbs-master/exchange-with-wbs-master'
import type { NoticeReason } from '../../use-case/advance-screen-session/advance-screen-session'
import type { validateImportedDocument } from '../../use-case/validate-imported-document/validate-imported-document'
import { DATE_COLUMNS, convertedDateTimeOf, scheduleDataZoneKeyOf, zoneClockOf } from '../../entity/document-model/schedule/schedule'
import {
  documentFromEmbeddedHtml,
  documentFromJson,
  documentFromMspdi,
  type ExchangeFormat,
} from '../../adapter/document-codec/document-codec'
import {
  DEFAULT_TASK_GROUP_NAME,
  type DatePlace,
  type DatePlaceEntity,
  type OffsetDateValueTold,
} from '../../adapter/screen-renderer/screen-renderer'
import type { DocumentFileFlowHands } from './document-file-flow'

type SettingsLimitsHands = Pick<DocumentFileFlowHands, 'settingsLimitsOf'>

export const NOT_OPENABLE_HTML_REASON: Extract<NoticeReason, 'RS-67'> = 'RS-67'

const NOT_MSPDI_SCHEMA_REASON: Extract<NoticeReason, 'RS-96'> = 'RS-96'

type JsonRefusalReason = Extract<ReturnType<typeof documentFromJson>, { readonly ok: false }>['reason']

const NO_DROPPED_SEEDS: ReadonlySet<number> = new Set<number>()

export interface DecodedIntake {
  readonly document: Document
  readonly clampedCount: number
  readonly recountedCount: number
  readonly duplicateLeaves: number
  readonly droppedHyperlinks: number
  readonly unlistedNoticeCount: number
  readonly isNewerFormat: boolean
}

export interface RefusedIntake {
  readonly refusal: JsonRefusalReason | typeof NOT_OPENABLE_HTML_REASON | typeof NOT_MSPDI_SCHEMA_REASON
}

// Spec: FR-382, IMPS-2012
export interface BrokenIntake {
  readonly repaired: DecodedIntake
  readonly unreadColumns: readonly string[]
  readonly brokenTaskUids: readonly number[]
}

// Why: a readable MSPDI refused for a row (MR-4) has no row of its own in table T-233, so each fault falls to RS-15.
export interface UnreadableMspdi {
  readonly unlistedFaultCount: number
}

/** @purity pure */
function decodedJsonIntake(read: Extract<ReturnType<typeof documentFromJson>, { readonly ok: true }>): DecodedIntake {
  return {
    document: read.document,
    clampedCount: read.clampedCount,
    recountedCount: read.recountedCount,
    duplicateLeaves: 0,
    droppedHyperlinks: 0,
    unlistedNoticeCount: 0,
    isNewerFormat: read.formatVersion === 'newerThanKnown',
  }
}

// Spec: OP-12, FR-073, IMPS-1074, IMPS-1075, IMPS-469, IMPS-1071, IMPS-2022, IMPS-2033
/** @purity pure */
export function decodedDocument(
  format: ExchangeFormat,
  text: string,
  current: Document,
  known: { readonly greatestKnownVersion: string; readonly containerOrder: readonly string[] },
): DecodedIntake | RefusedIntake | UnreadableMspdi | BrokenIntake {
  if (format === 'grsJson' || format === 'singleHtml') {
    // Trap: omit this argument and OP-7 silently answers notCompared (FR-073).
    const read =
      format === 'grsJson'
        ? documentFromJson(text, known.greatestKnownVersion)
        : documentFromEmbeddedHtml(text, known.containerOrder, known.greatestKnownVersion)
    if (!read.ok && read.reason === 'entryCountNotOne') return { refusal: NOT_OPENABLE_HTML_REASON }
    if (read.ok) return decodedJsonIntake(read)
    if (read.repair === undefined) return { refusal: read.reason }
    const { reading, unknownColumns, brokenTaskUids } = read.repair
    return { repaired: decodedJsonIntake(reading), unreadColumns: unknownColumns, brokenTaskUids }
  }
  const read = documentFromMspdi(text, current)
  if (!read.ok && read.reason === 'notConformingToSchema') return { refusal: NOT_MSPDI_SCHEMA_REASON }
  if (!read.ok) return { unlistedFaultCount: read.faults.length }
  const dropped = withRunningHyperlinksDropped(read.document.scheduleData)
  return {
    document: { ...read.document, scheduleData: dropped.scheduleData },
    droppedHyperlinks: dropped.droppedHyperlinks,
    clampedCount: 0,
    // Why: an MSPDI keeps the percent complete it carried (FR-012, FR-021).
    recountedCount: 0,
    duplicateLeaves: read.duplicateLeaves,
    unlistedNoticeCount: read.notices.length,
    isNewerFormat: false,
  }
}

// Spec: IMPS-2033, IV-25, RS-98
/** @purity pure */
export function withRunningHyperlinksDropped(scheduleData: ScheduleData): {
  readonly scheduleData: ScheduleData
  readonly droppedHyperlinks: number
} {
  const breaking = new Set(scheduleViolations(scheduleData, {}, ['IV-25']).map((one) => one.at))
  let droppedHyperlinks = 0
  const tasks = (scheduleData.tasks ?? []).map(/** @purity pure */ (task, index) => {
    if (!breaking.has(`/scheduleData/tasks/${index}/hyperlinkAddress`)) return task
    droppedHyperlinks += 1
    const { hyperlinkAddress: _address, hyperlink: _title, ...kept } = task
    return kept
  })
  return droppedHyperlinks === 0 ? { scheduleData, droppedHyperlinks } : { scheduleData: { ...scheduleData, tasks }, droppedHyperlinks }
}

// Spec: FR-023, CD-1
// Why: a Task whose date cannot be used goes with its WBS subtree, and the open goes on without it.
/** @purity pure */
export function withUnusableDatesDropped(
  hands: SettingsLimitsHands,
  incoming: Document,
  verdict: ReturnType<typeof validateImportedDocument>,
): { readonly document: Document; readonly droppedNames: readonly (string | null)[] } {
  const tasks = listsOf(incoming.scheduleData).tasks
  const droppedSeeds = verdict.ok ? NO_DROPPED_SEEDS : taskUidsWithAnUnusableDate(verdict.refusals, tasks)
  return withTaskSubtreesDropped(hands, incoming, droppedSeeds)
}

// Spec: CD-1, IMPS-936, IMPS-2015
/** @purity pure */
export function withTaskSubtreesDropped(
  hands: SettingsLimitsHands,
  incoming: Document,
  droppedSeeds: ReadonlySet<number>,
): { readonly document: Document; readonly droppedNames: readonly (string | null)[] } {
  const tasks = listsOf(incoming.scheduleData).tasks
  const lost = wbsSubtreesOf(tasks, droppedSeeds)
  const droppedNames = tasks.filter((task) => lost.has(task.uid)).map((task) => task.name ?? null)
  let document = incoming
  for (const uid of droppedSeeds) {
    if (!listsOf(document.scheduleData).tasks.some((one) => one.uid === uid)) continue
    const result = editDocument(document, { type: 'deleteTask', taskUid: uid }, hands.settingsLimitsOf(null), DEFAULT_TASK_GROUP_NAME)
    if (result.ok) document = result.document
  }
  return { document, droppedNames }
}

// Why: a name-less entity is told by the head of its text, this many characters long (IMPS-2110).
const TEXT_HEAD_LENGTH = 20

export interface ConvertedOffsetDates {
  readonly document: Document
  readonly count: number
  readonly told: OffsetDateValueTold | null
}

interface DateRow extends Omit<DatePlace, 'column'> {
  readonly entity: DatePlaceEntity
  readonly row: object
  readonly columns: readonly string[]
}

/** @purity pure */
function textHeadOf(text: unknown): string | null {
  return typeof text === 'string' ? Array.from(text).slice(0, TEXT_HEAD_LENGTH).join('') : null
}

/** @purity pure */
function nameOrTextHead(name: unknown, text: unknown): string | null {
  return typeof name === 'string' && name !== '' ? name : textHeadOf(text)
}

/** @purity pure */
function rowsOf<T>(list: readonly T[] | undefined, rowOf: (item: T, index: number) => DateRow): readonly DateRow[] {
  return (list ?? []).map(rowOf)
}

// Spec: IV-14, IMPS-2110
// Why: the rows and columns IV-14 sweeps (DATE_COLUMNS), each list where the input holds it, so the first found is the input's first.
/** @purity pure */
function dateRowsOf(schedule: ScheduleData): readonly DateRow[] {
  const taskGroupName = (id: string): string | null => schedule.taskGroups?.find((group) => group.id === id)?.name ?? null
  const byList: Readonly<Record<string, () => readonly DateRow[]>> = {
    project: () => schedule.project === undefined ? [] : [{
      entity: 'project', row: schedule.project, columns: DATE_COLUMNS.Project, name: null, uid: null, at: '/scheduleData/project',
    }],
    tasks: () => rowsOf(schedule.tasks, (task, index) => ({
      entity: task.milestone === true ? 'milestone' : 'task', row: task, columns: DATE_COLUMNS.Task,
      name: task.name ?? null, uid: task.uid, at: `/scheduleData/tasks/${index}`,
    })),
    calendars: () => (schedule.calendars ?? []).flatMap((calendar, calendarIndex) => rowsOf(calendar.exceptions, (exception, index) => ({
      entity: 'exceptionDay', row: exception, columns: DATE_COLUMNS.Exception, uid: null,
      name: nameOrTextHead(exception.name, null), number: index + 1, calendar: { name: calendar.name ?? null, uid: calendar.uid },
      at: `/scheduleData/calendars/${calendarIndex}/exceptions/${index}`,
    }))),
    commentBoxes: () => rowsOf(schedule.commentBoxes, (box, index) => ({
      entity: 'commentBox', row: box.leaderTarget, columns: DATE_COLUMNS.LeaderTarget,
      name: nameOrTextHead(null, box.text), uid: null, at: `/scheduleData/commentBoxes/${index}/leaderTarget`,
    })),
    highlightBoxes: () => rowsOf(schedule.highlightBoxes, (box, index) => ({
      entity: 'highlightBox', row: box, columns: DATE_COLUMNS.HighlightBox, name: null, uid: null, at: `/scheduleData/highlightBoxes/${index}`,
      taskGroups: { first: taskGroupName(box.firstTaskGroupId), last: taskGroupName(box.lastTaskGroupId) },
    })),
    baselineTasks: () => rowsOf(schedule.baselineTasks, (baseline, index) => ({
      entity: 'baselineTask', row: baseline, columns: DATE_COLUMNS.BaselineTask,
      name: baseline.name ?? null, uid: baseline.uid, at: `/scheduleData/baselineTasks/${index}`,
    })),
  }
  return Object.keys(schedule).flatMap((key) => byList[key]?.() ?? [])
}

// Why: a date and an exception day keep the day the file writes (IMPS-764), so their offset goes unconverted.
const DAY_KEPT_ENTITIES: ReadonlySet<DatePlaceEntity> = new Set(['exceptionDay', 'highlightBox'])

const OFFSET_TAIL = /(?:Z|[+-]\d{2}:?\d{2})$/

interface OffsetDate {
  readonly row: object
  readonly place: DatePlace
  readonly value: string
  readonly converted: string
}

/** @purity pure */
function convertedValueOf(value: string, isDayKept: boolean, zoneMinutes: number): string | null {
  const converted = convertedDateTimeOf(value, zoneMinutes, zoneMinutes)
  return converted === null || !isDayKept ? converted : convertedDateTimeOf(value.trim().replace(OFFSET_TAIL, ''), zoneMinutes, zoneMinutes)
}

/** @purity pure */
function offsetDatesOf(schedule: ScheduleData, zoneMinutes: number): readonly OffsetDate[] {
  return dateRowsOf(schedule).flatMap(({ row, columns, ...where }) => {
    const cells: Readonly<Record<string, unknown>> = { ...row }
    return Object.entries(cells).flatMap(([column, value]) => {
      if (!columns.includes(column) || typeof value !== 'string') return []
      const converted = convertedValueOf(value, DAY_KEPT_ENTITIES.has(where.entity), zoneMinutes)
      const place: DatePlace = { ...where, column, at: `${where.at}/${column}` }
      return converted === null || converted === value ? [] : [{ row, place, value, converted }]
    })
  })
}

// Spec: IMPS-764, IMPS-2110, RS-112
// Why: an offset, a fraction or a date's offset is converted to the document's time zone before IV-14 reads the value, so no
// row drops for it; a value no conversion reads is left for IV-14 (FR-341). The first value found is the input's first.
/** @purity pure */
export function withOffsetDatesConverted(incoming: Document): ConvertedOffsetDates {
  const zone = scheduleDataZoneKeyOf(incoming.scheduleData)
  const zoneMinutes = zoneClockOf(zone).offsetMinutes
  const found = offsetDatesOf(incoming.scheduleData, zoneMinutes)
  const first = found[0]
  if (first === undefined) return { document: incoming, count: 0, told: null }
  const scheduleData = structuredClone(incoming.scheduleData)
  for (const one of offsetDatesOf(scheduleData, zoneMinutes)) (one.row as Record<string, unknown>)[one.place.column] = one.converted
  const told = { place: first.place, value: first.value, converted: first.converted, zone, fromZone: null }
  return { document: { ...incoming, scheduleData }, count: found.length, told }
}

// Spec: CV-3, BO-2
/** @purity pure */
export function startupChoiceAsRead<T extends { readonly document: Document }>(choice: T): T {
  const document = withCompletedCustomColors(choice.document)
  if (document === choice.document) return choice
  return { ...choice, document }
}
