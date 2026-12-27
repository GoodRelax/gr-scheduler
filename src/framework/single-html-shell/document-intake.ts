// File: SingleHtmlShell: reads an opened file's text into a document to take in -- decodes it, names why it was refused, reads a broken same-version GRS JSON into a repair, and drops tasks with their WBS subtrees.
// @unit      UF-243  (docs/spec/05-07-design.md, table T-075)
// @component SingleHtmlShell, layer Framework (table T-062)
// @purity    pure

import type { Document } from '../../entity/document-model/document/document'
import { scheduleViolations, withCompletedCustomColors, type ScheduleData } from '../../entity/document-model/schedule/schedule'
import { editDocument, listsOf, wbsSubtreesOf, withLostLeaderLinesRemoved } from '../../use-case/edit-document/edit-document'
import { taskUidsWithAnUnusableDate } from '../../use-case/exchange-with-wbs-master/exchange-with-wbs-master'
import { annotationIdsDroppedByMerge, calendarContentKey } from '../../use-case/import-document/import-document'
import type { NoticeReason } from '../../use-case/advance-screen-session/advance-screen-session'
import type { validateImportedDocument } from '../../use-case/validate-imported-document/validate-imported-document'
import {
  DATE_COLUMNS, convertedDateTimeOf, scheduleDataZoneKeyOf, zoneClockOf,
} from '../../entity/document-model/schedule/schedule'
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

const UNUSABLE_MSPDI_VALUE_REASON: Extract<NoticeReason, 'RS-109'> = 'RS-109'

export type UnusableMspdiValue = NonNullable<Extract<ReturnType<typeof documentFromMspdi>, { readonly ok: false }>['unusableValue']>

type JsonRefusalReason = Extract<ReturnType<typeof documentFromJson>, { readonly ok: false }>['reason']

const NO_DROPPED_SEEDS: ReadonlySet<number> = new Set<number>()

export interface DecodedIntake {
  readonly document: Document
  readonly clampedCount: number
  readonly recountedCount: number
  readonly duplicateLeaves: number
  readonly droppedHyperlinks: number
  readonly removedLeaderLines: number
  readonly unlistedNoticeCount: number
  readonly isNewerFormat: boolean
  // Spec: RS-114
  readonly exceptionDaysWithUnreadTimes: Extract<ReturnType<typeof documentFromMspdi>, { readonly ok: true }>['exceptionDaysWithUnreadTimes']
}

export interface RefusedIntake {
  readonly refusal: JsonRefusalReason | typeof NOT_OPENABLE_HTML_REASON | typeof NOT_MSPDI_SCHEMA_REASON | typeof UNUSABLE_MSPDI_VALUE_REASON
  readonly unusableValue?: UnusableMspdiValue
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

// Spec: IMPS-2109
/** @purity pure */
function decodedJsonIntake(read: Extract<ReturnType<typeof documentFromJson>, { readonly ok: true }>): DecodedIntake {
  const { document, removedLeaderLines } = withLostLeaderLinesRemoved(read.document)
  return {
    document,
    removedLeaderLines,
    clampedCount: read.clampedCount,
    recountedCount: read.recountedCount,
    duplicateLeaves: 0,
    droppedHyperlinks: 0,
    unlistedNoticeCount: 0,
    isNewerFormat: read.formatVersion === 'newerThanKnown',
    exceptionDaysWithUnreadTimes: [],
  }
}

// Spec: OP-12, FR-073, IMPS-1074, IMPS-1075, IMPS-469, IMPS-1071, IMPS-2022, IMPS-2033, IMPS-2108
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
  if (!read.ok && read.unusableValue !== undefined) return { refusal: UNUSABLE_MSPDI_VALUE_REASON, unusableValue: read.unusableValue }
  if (!read.ok) return { unlistedFaultCount: read.faults.length }
  const dropped = withRunningHyperlinksDropped(read.document.scheduleData)
  return {
    document: { ...read.document, scheduleData: dropped.scheduleData },
    droppedHyperlinks: dropped.droppedHyperlinks,
    removedLeaderLines: 0,
    clampedCount: 0,
    // Why: an MSPDI keeps the percent complete it carried (FR-012, FR-021).
    recountedCount: 0,
    duplicateLeaves: read.duplicateLeaves,
    unlistedNoticeCount: read.notices.length,
    isNewerFormat: false,
    exceptionDaysWithUnreadTimes: read.exceptionDaysWithUnreadTimes,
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

// Why: count and told are RS-112's (an offset or a fraction), zoneConverted is RS-113's (a time zone difference alone).
export interface ConvertedDateTimes {
  readonly document: Document
  readonly count: number
  readonly told: OffsetDateValueTold | null
  readonly zoneConverted: number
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

const DATE_ROW_ORDER = ['project', 'calendars', 'tasks', 'baselineTasks', 'highlightBoxes', 'commentBoxes'] as const

// Spec: IV-14, IMPS-2110
// Why: the rows and columns IV-14 sweeps (DATE_COLUMNS), in the order RS-112 names its first value by: the entities in a fixed
// order, then the list and the columns in their order, never the place of the text in the file.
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
  return DATE_ROW_ORDER.flatMap((key) => byList[key]?.() ?? [])
}

// Why: an exception day and a highlight box day are days of the calendar (IMPS-764), so their offset goes unconverted.
const DAY_KEPT_ENTITIES: ReadonlySet<DatePlaceEntity> = new Set(['exceptionDay', 'highlightBox'])

interface ConvertedDate {
  readonly row: object
  readonly place: DatePlace
  readonly value: string
  readonly converted: string
  readonly isTold: boolean
  readonly isZoneConverted: boolean
}

/** @purity pure */
function convertedDatesOf(schedule: ScheduleData, toMinutes: number, fromMinutes: number): readonly ConvertedDate[] {
  return dateRowsOf(schedule).flatMap(/** @purity pure */ ({ row, columns, ...where }) => {
    const cells: Readonly<Record<string, unknown>> = { ...row }
    return columns.flatMap(/** @purity pure */ (column) => {
      const value = cells[column]
      if (typeof value !== 'string') return []
      const done = convertedDateTimeOf(value, toMinutes, fromMinutes, DAY_KEPT_ENTITIES.has(where.entity))
      const place: DatePlace = { ...where, column, at: `${where.at}/${column}` }
      const isTold = done.isOffsetDropped || done.isFractionDropped
      if (done.text === null || (!isTold && !done.isTimeZoneConverted)) return []
      return [{ row, place, value, converted: done.text, isTold, isZoneConverted: done.isTimeZoneConverted }]
    })
  })
}

// Spec: IMPS-764, IMPS-2110, MG-15, RS-112, RS-113
// Why: each value is converted once, to the time zone of the document it lands in (toZone), from its own offset or else
// from fromMinutes; a value no conversion reads is left for IV-14 (FR-341). The first told value is the input's first.
/** @purity pure */
export function withDateTimesConverted(
  incoming: Document, toZone: string, fromMinutes: number, isLanding: LandingPlaces = isEveryPlaceLanding,
): ConvertedDateTimes {
  const toMinutes = zoneClockOf(toZone).offsetMinutes
  const found = convertedDatesOf(incoming.scheduleData, toMinutes, fromMinutes)
  if (found.length === 0) return { document: incoming, count: 0, told: null, zoneConverted: 0 }
  const scheduleData = structuredClone(incoming.scheduleData)
  for (const one of convertedDatesOf(scheduleData, toMinutes, fromMinutes)) (one.row as Record<string, unknown>)[one.place.column] = one.converted
  const entering = found.filter((one) => isLanding(one.place, scheduleData))
  const told = entering.filter((one) => one.isTold)
  const first = told[0]
  const value = first === undefined ? null : { place: first.place, value: first.value, converted: first.converted, zone: toZone, fromZone: null }
  return { document: { ...incoming, scheduleData }, count: told.length, told: value, zoneConverted: entering.length - told.length }
}

/** @purity pure */
function isEveryPlaceLanding(): boolean {
  return true
}

export type LandingChoice = 'replace' | 'merge' | 'baseline'

// Why: asked with the converted schedule data, as the import compares a calendar by its converted content (MG-5).
export type LandingPlaces = (place: DatePlace, converted: ScheduleData) => boolean

const PROFILE_DATE_COLUMNS: ReadonlySet<string> = new Set(['creationDate', 'startDate'])

const BASELINE_DATE_COLUMNS: ReadonlySet<string> = new Set(DATE_COLUMNS.BaselineTask)

const ANNOTATION_AT = /^\/scheduleData\/(commentBoxes|highlightBoxes)\/(\d+)\//

const CALENDAR_AT = /^\/scheduleData\/calendars\/(\d+)\//

// Spec: RS-112, RS-113, MG-4, MG-5, MG-12, OP-9, FR-015
// Why: RS-112 and RS-113 count, and RS-112 names, only a value that enters the document; a merge keeps the open project's dates, statusDate,
// baseline, annotations of a shared id or of no place and a calendar of held content; an overlay takes only a held task's start and finish.
/** @purity pure */
export function landingPlacesOf(current: ScheduleData, choice: LandingChoice): LandingPlaces {
  if (choice === 'replace') return isEveryPlaceLanding
  const taskUids = new Set((current.tasks ?? []).map((task) => task.uid))
  const project: Readonly<Record<string, unknown>> = { ...current.project }
  const heldIds = {
    commentBoxes: new Set((current.commentBoxes ?? []).map((box) => box.id)),
    highlightBoxes: new Set((current.highlightBoxes ?? []).map((box) => box.id)),
  }
  const calendarKeys = new Set((current.calendars ?? []).map(calendarContentKey))
  const droppedOf = new WeakMap<ScheduleData, ReadonlySet<string>>()
  /** @purity pure */
  const isDropped = (id: string, converted: ScheduleData): boolean => {
    const known = droppedOf.get(converted) ?? annotationIdsDroppedByMerge(current, converted)
    droppedOf.set(converted, known)
    return known.has(id)
  }
  /** @purity pure */
  const isTaskPlace = (place: DatePlace): boolean => place.entity === 'task' || place.entity === 'milestone'
  /** @purity pure */
  const isOverlaid = (place: DatePlace): boolean => isTaskPlace(place) && taskUids.has(place.uid ?? Number.NaN) && BASELINE_DATE_COLUMNS.has(place.column)
  return /** @purity pure */ (place, converted) => {
    if (choice === 'baseline') return isOverlaid(place)
    if (place.entity === 'baselineTask') return false
    if (place.entity === 'project') return PROFILE_DATE_COLUMNS.has(place.column) && (project[place.column] ?? '') === ''
    const calendar = CALENDAR_AT.exec(place.at)
    const held = calendar === null ? undefined : converted.calendars?.[Number(calendar[1])]
    if (held !== undefined) return !calendarKeys.has(calendarContentKey(held))
    const listed = ANNOTATION_AT.exec(place.at)
    if (listed === null) return true
    const list = listed[1] as keyof typeof heldIds
    const box = converted[list]?.[Number(listed[2])]
    return box === undefined || !(heldIds[list].has(box.id) || isDropped(box.id, converted))
  }
}

// Spec: IMPS-764, IMPS-2110, BT-1
/** @purity pure */
export function convertedAsOpened(incoming: Document): ConvertedDateTimes {
  const zone = scheduleDataZoneKeyOf(incoming.scheduleData)
  return withDateTimesConverted(incoming, zone, zoneClockOf(zone).offsetMinutes)
}

// Spec: IMPS-764
// Why: the check before the choice reads the values as the opening would, and keeps nothing it converted (IV-14).
/** @purity pure */
export function asOpenedForTheCheck(incoming: Document): Document {
  return convertedAsOpened(incoming).document
}

// Spec: CV-3, BO-2
/** @purity pure */
export function startupChoiceAsRead<T extends { readonly document: Document }>(choice: T): T {
  const document = withCompletedCustomColors(choice.document)
  if (document === choice.document) return choice
  return { ...choice, document }
}
