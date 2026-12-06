// File: DocumentCodec: Converts between GRS JSON text and the document.
// @unit      UF-35   (docs/spec/05-07-design.md, table T-075)
// @component DocumentCodec, layer Adapter (table T-062)
// @purity    pure

import type { Document } from '../../entity/document-model/document/document'
import {
  SETTINGS_DEFAULTS,
  clampedSettings,
  type DocumentSettings,
} from '../../entity/document-model/document-settings/document-settings'
import type { ScheduleData } from '../../entity/document-model/schedule/schedule'
import { recountedPercentComplete, tableWindowsKeptIn } from '../../use-case/edit-document/edit-document'
import {
  collectSchemaFaults,
  inSchemaOrder,
  isMissingKeyFault,
  isUnknownKeyFault,
  jsonFault,
  type JsonFault,
} from './grs-json-schema'
import { isObject, rowsInTreeOrder, tasksInTreeOrder, withoutLeadingByteOrderMark } from './mspdi-codec'

export type { JsonFault } from './grs-json-schema'

// Spec: T-233, FR-073
export type JsonRefusalReason = 'RS-25' | 'RS-64' | 'RS-91'

export type FormatVersionReading = 'notCompared' | 'known' | 'newerThanKnown'

const SCHEMA_REFUSAL_REASON: JsonRefusalReason = 'RS-25'

const NEWER_SCHEMA_REFUSAL_REASON: JsonRefusalReason = 'RS-64'

const OLDER_FORMAT_REFUSAL_REASON: JsonRefusalReason = 'RS-91'

const SETTINGS_GROUP = 'documentSettings'

const SCHEMA_ADDRESS_KEY = '$schema'

const VERSION_KEY = 'schemaVersionUtc'

const ALPHA_VERSION_KEY = 'schemaVersion'

// Spec: AT-20
const GREATEST_UID = 2147483647

export type JsonDecoding =
  | {
      readonly ok: true
      readonly document: Document
      readonly clampedCount: number
      readonly recountedCount: number
      readonly formatVersion: FormatVersionReading
      // Why: the codec only tells the absence; the caller picks the depth as Zoom to Fit does.
      readonly isAutomaticallyShownDepthAbsent: boolean
      readonly isUidLimitReached: boolean
    }
  | {
      readonly ok: false
      readonly reason: JsonRefusalReason
      readonly faults: readonly JsonFault[]
      // Why: present only when every fault is a broken spot of a same-version document (FR-382).
      readonly repair?: BrokenSpotsRepair
    }

// Spec: FR-382, IMPS-2012, IMPS-2014, IMPS-2015
// Why: the codec keeps each broken Task as a bare row under its uid, so the caller drops it by CD-1 and
// no second removal chain exists (IMPS-936); the bare row is never opened on its own.
export interface BrokenSpotsRepair {
  readonly reading: Extract<JsonDecoding, { readonly ok: true }>
  readonly unknownColumns: readonly string[]
  readonly brokenTaskUids: readonly number[]
}

export interface WrittenVersions {
  readonly schemaVersionUtc: string
  readonly buildVersionUtc?: string
}

/** @purity pure */
function unescapedSegment(segment: string): string {
  return segment.replace(/~1/g, '/').replace(/~0/g, '~')
}

/** @purity pure */
function segmentsOf(at: string): readonly string[] {
  return at.split('/').slice(1).map(unescapedSegment)
}

/** @purity pure */
function columnOf(at: string): string {
  return unescapedSegment(at.slice(at.lastIndexOf('/') + 1))
}

/** @purity pure */
function refusal(faults: readonly JsonFault[], reason: JsonRefusalReason = SCHEMA_REFUSAL_REASON): JsonDecoding {
  return { ok: false, reason, faults }
}

const SCHEDULE_DATA_PREFIX = '/scheduleData/'

const TASK_ROW_PREFIX = '/scheduleData/tasks/'

// Spec: IMPS-2012, IMPS-2013
// Why: the index of the Task row a fault sits strictly inside; a fault on the row itself names no column.
/** @purity pure */
function taskRowIndexOf(at: string): number | null {
  if (!at.startsWith(TASK_ROW_PREFIX)) return null
  const rest = at.slice(TASK_ROW_PREFIX.length)
  const cut = rest.indexOf('/')
  if (cut <= 0) return null
  const index = Number(rest.slice(0, cut))
  return Number.isInteger(index) && index >= 0 ? index : null
}

/** @purity pure */
function rawTasksOf(parsed: unknown): readonly unknown[] {
  const data = isObject(parsed) ? parsed['scheduleData'] : undefined
  const tasks = isObject(data) ? data['tasks'] : undefined
  return Array.isArray(tasks) ? tasks : []
}

/** @purity pure */
function readableUidOf(row: unknown): number | null {
  const uid = isObject(row) ? row['uid'] : undefined
  return typeof uid === 'number' && Number.isInteger(uid) ? uid : null
}

// Spec: IMPS-2015, CD-1
// Why: only what CD-1 reads to find the subtree is kept, with the name the question lists (IMPS-2014).
/** @purity pure */
function bareTaskRow(row: Readonly<Record<string, unknown>>, uid: number): Record<string, unknown> {
  const parent = row['parentTaskUid']
  const name = row['name']
  const group = isObject(row['grs']) ? row['grs']['taskGroupId'] : undefined
  return {
    uid,
    ...(typeof name === 'string' ? { name } : {}),
    start: null,
    finish: null,
    ...(typeof parent === 'number' && Number.isInteger(parent) ? { parentTaskUid: parent } : {}),
    grs: { style: {}, taskGroupId: typeof group === 'string' ? group : '' },
  }
}

/** @purity pure */
function withTaskRowsBared(parsed: unknown, bared: ReadonlyMap<number, number>): unknown {
  if (bared.size === 0 || !isObject(parsed) || !isObject(parsed['scheduleData'])) return parsed
  const data = parsed['scheduleData']
  const tasks = rawTasksOf(parsed).map(/** @purity pure */ (row, index) => {
    const uid = bared.get(index)
    return uid === undefined || !isObject(row) ? row : bareTaskRow(row, uid)
  })
  return { ...parsed, scheduleData: { ...data, tasks } }
}

interface BrokenSpots {
  readonly shaped: unknown
  readonly unknownColumns: readonly string[]
  readonly brokenTaskUids: readonly number[]
}

// Spec: FR-382, IMPS-2012, IMPS-2013, IMPS-2018
// Why: null when any fault is no broken spot, and the document is refused whole as before (IMPS-1007).
/** @purity pure */
function brokenSpotsOf(shaped: unknown, refusing: readonly JsonFault[]): BrokenSpots | null {
  const tasks = rawTasksOf(shaped)
  const bared = new Map<number, number>()
  for (const one of refusing) {
    if (isUnknownKeyFault(one)) {
      if (!one.at.startsWith(SCHEDULE_DATA_PREFIX)) return null
      continue
    }
    const index = taskRowIndexOf(one.at)
    if (index === null || isMissingKeyFault(one)) return null
    const uid = readableUidOf(tasks[index])
    if (uid === null) return null
    bared.set(index, uid)
  }
  const columnFaults = refusing.filter(/** @purity pure */ (one) => {
    if (!isUnknownKeyFault(one)) return false
    const index = taskRowIndexOf(one.at)
    return index === null || !bared.has(index)
  })
  const unbared = columnFaults.reduce((value, one) => withoutKeyAt(value, segmentsOf(one.at)), shaped)
  return {
    shaped: withTaskRowsBared(unbared, bared),
    unknownColumns: [...new Set(columnFaults.map((one) => columnOf(one.at)))],
    brokenTaskUids: [...new Set(bared.values())],
  }
}

/** @purity pure */
function withoutKeyAt(value: unknown, segments: readonly string[]): unknown {
  const [head, ...rest] = segments
  if (head === undefined) return value
  if (Array.isArray(value)) {
    const index = Number(head)
    if (!Number.isInteger(index) || index < 0 || index >= value.length || rest.length === 0) return value
    return value.map((element, at) => (at === index ? withoutKeyAt(element, rest) : element))
  }
  if (!isObject(value) || !Object.hasOwn(value, head)) return value
  if (rest.length === 0) return Object.fromEntries(Object.entries(value).filter(([key]) => key !== head))
  return { ...value, [head]: withoutKeyAt(value[head], rest) }
}

/** @purity pure */
function settingDefaultOf(key: string): unknown {
  if (Object.hasOwn(SETTINGS_DEFAULTS, key)) return SETTINGS_DEFAULTS[key]
  const prefix = `${key}.`
  const members = Object.entries(SETTINGS_DEFAULTS).filter(([dotted]) => dotted.startsWith(prefix))
  if (members.length === 0) return undefined
  return Object.fromEntries(members.map(([dotted, value]) => [dotted.slice(prefix.length), value]))
}

/** @purity pure */
function withSettingsReplaced(parsed: unknown, defaultsByKey: ReadonlyMap<string, unknown>): unknown {
  if (defaultsByKey.size === 0 || !isObject(parsed)) return parsed
  const settings = parsed[SETTINGS_GROUP]
  if (!isObject(settings)) return parsed
  const replaced: Record<string, unknown> = { ...settings, ...Object.fromEntries(defaultsByKey) }
  // Why: a key with no default (viewTimeZone, additionalTimeZones) is reset by leaving it out.
  for (const [key, value] of defaultsByKey) if (value === undefined) delete replaced[key]
  return { ...parsed, [SETTINGS_GROUP]: replaced }
}

interface SettingsReading {
  readonly shaped: unknown
  // Why: the faults that dropped or defaulted a key, which IMPS-1004 counts as unread columns.
  readonly unread: readonly JsonFault[]
  readonly rest: readonly JsonFault[]
}

// Spec: OP-6, T-220, IMPS-1314, IMPS-1315, IMPS-1004, IX-3, IMPS-1230, IMPS-738
// Why: a nested key has one default only, so any fault inside it sets the whole top key back;
// a missing top key is left for restoredSettings, which fills it on replace and not on merge.
/** @purity pure */
function readSettingsFaults(parsed: unknown, faults: readonly JsonFault[]): SettingsReading {
  const prefix = `/${SETTINGS_GROUP}/`
  const rest: JsonFault[] = []
  const unread: JsonFault[] = []
  const defaults = new Map<string, unknown>()
  let shaped = parsed
  for (const one of faults) {
    if (!one.at.startsWith(prefix)) {
      rest.push(one)
      continue
    }
    const segments = segmentsOf(one.at)
    const key = segments[1] ?? ''
    if (isUnknownKeyFault(one)) {
      shaped = withoutKeyAt(shaped, segments)
      unread.push(one)
      continue
    }
    if (segments.length === 2 && isMissingKeyFault(one)) continue
    defaults.set(key, settingDefaultOf(key))
    unread.push(one)
  }
  return {
    shaped: withSettingsReplaced(shaped, defaults),
    unread,
    rest,
  }
}

interface SortedFaults {
  readonly refusing: readonly JsonFault[]
  readonly shaped: unknown
}

// Spec: OP-6, FR-073, FR-360, IMPS-1316, IMPS-1002, IMPS-1319, IMPS-1004, IMPS-1005, IMPS-1006, IMPS-944
// Why: a newer document opens only when nothing went unread; every unread column refuses it (FR-360).
/** @purity pure */
function sortedFaults(parsed: unknown, faults: readonly JsonFault[], isNewer: boolean): SortedFaults {
  const settings = readSettingsFaults(parsed, faults)
  return { refusing: isNewer ? [...settings.rest, ...settings.unread] : settings.rest, shaped: settings.shaped }
}

// Spec: IMPS-1001, IMPS-1012
/** @purity pure */
function declaredVersionOf(parsed: unknown): string {
  const declared = isObject(parsed) ? parsed[VERSION_KEY] : undefined
  return typeof declared === 'string' ? declared : ''
}

/** @purity pure */
function formatVersionReading(
  schemaVersionUtc: string,
  greatestKnownSchemaVersion: string | undefined,
): FormatVersionReading {
  if (greatestKnownSchemaVersion === undefined) return 'notCompared'
  return schemaVersionUtc > greatestKnownSchemaVersion ? 'newerThanKnown' : 'known'
}

// Spec: FR-073
/** @purity pure */
function olderFormatFaults(parsed: unknown, greatestKnownSchemaVersion: string | undefined): JsonFault[] {
  if (!isObject(parsed)) return []
  if (Object.hasOwn(parsed, ALPHA_VERSION_KEY)) {
    return [jsonFault(`/${ALPHA_VERSION_KEY}`, 'is the version key of an alpha document; convert the file first')]
  }
  const declared = parsed[VERSION_KEY]
  if (greatestKnownSchemaVersion === undefined || typeof declared !== 'string') return []
  if (declared >= greatestKnownSchemaVersion) return []
  return [jsonFault(`/${VERSION_KEY}`, `is older than ${greatestKnownSchemaVersion}, the version this GRS reads`)]
}

// Spec: IMPS-943, DR-4, IMPS-1386
/** @purity pure */
function withOwnRootKeys(parsed: unknown, greatestKnownSchemaVersion: string | undefined): unknown {
  if (!isObject(parsed)) return parsed
  const addressless = withoutKeyAt(parsed, [SCHEMA_ADDRESS_KEY])
  const isDeclared = isObject(addressless) && typeof addressless[VERSION_KEY] === 'string'
  if (greatestKnownSchemaVersion === undefined || !isDeclared) return addressless
  return { ...addressless, [VERSION_KEY]: greatestKnownSchemaVersion }
}

// Spec: FR-023, FR-073, FR-360, FR-382, OP-7, FR-012, IMPS-1306, IMPS-1307, IMPS-1002, IMPS-1007, FR-302
/** @purity pure */
export function documentFromJson(
  text: string,
  greatestKnownSchemaVersion?: string,
): JsonDecoding {
  let parsed: unknown
  try {
    parsed = JSON.parse(withoutLeadingByteOrderMark(text))
  } catch (why) {
    return refusal([
      jsonFault('', `not JSON: ${why instanceof Error ? why.message : String(why)}`),
    ])
  }

  const older = olderFormatFaults(parsed, greatestKnownSchemaVersion)
  if (older.length > 0) return refusal(older, OLDER_FORMAT_REFUSAL_REASON)
  const formatVersion = formatVersionReading(declaredVersionOf(parsed), greatestKnownSchemaVersion)

  const own = withHalfFitDayRangePaired(withOwnRootKeys(parsed, greatestKnownSchemaVersion))
  const faults: JsonFault[] = []
  collectSchemaFaults(own, faults)
  const isNewer = formatVersion === 'newerThanKnown'
  const { refusing, shaped } = sortedFaults(own, faults, isNewer)
  if (refusing.length > 0) {
    if (isNewer) return refusal(refusing, NEWER_SCHEMA_REFUSAL_REASON)
    const broken = formatVersion === 'known' ? brokenSpotsOf(shaped, refusing) : null
    if (broken === null) return refusal(refusing)
    const reading = settledReading(withCountedHighestIssuedUid(broken.shaped as Document), formatVersion)
    if (!reading.ok) return refusal(refusing)
    const repair = { reading, unknownColumns: broken.unknownColumns, brokenTaskUids: broken.brokenTaskUids }
    return { ok: false, reason: SCHEMA_REFUSAL_REASON, faults: refusing, repair }
  }

  const read = withCountedHighestIssuedUid(shaped as Document)
  return settledReading(read, formatVersion)
}

/** @purity pure */
function highestUidOf(scheduleData: ScheduleData): number {
  const lists: readonly (readonly { readonly uid: number }[] | undefined)[] = [
    scheduleData.tasks,
    scheduleData.resources,
    scheduleData.assignments,
    scheduleData.calendars,
  ]
  return lists.reduce<number>((top, rows) => (rows ?? []).reduce((most, row) => Math.max(most, row.uid), top), 0)
}

// Spec: AT-20
/** @purity pure */
function withCountedHighestIssuedUid(document: Document): Document {
  if (document.scheduleData.highestIssuedUid !== undefined) return document
  return {
    ...document,
    scheduleData: { ...document.scheduleData, highestIssuedUid: highestUidOf(document.scheduleData) },
  }
}

// Spec: FX-1
// Why: Day is YYYY-MM-DD, so the text compares as the day does; a reversed span is told by no notice.
/** @purity pure */
function pairedFitDayRange(settings: DocumentSettings): DocumentSettings {
  const range = settings.fitDayRange
  if (range?.type !== 'fixed' || range.firstDay === undefined || range.lastDay === undefined) return settings
  if (range.lastDay >= range.firstDay) return settings
  return { ...settings, fitDayRange: { ...range, lastDay: range.firstDay } }
}

// Spec: FX-1, OP-6
// Why: FX-1 copies the one dated end of a read span to the other; done before the schema walk, or the missing
// end would set the whole key back to its default (OP-6) and lose the day the document holds.
/** @purity pure */
function withHalfFitDayRangePaired(parsed: unknown): unknown {
  const settings = isObject(parsed) ? parsed[SETTINGS_GROUP] : undefined
  const range = isObject(settings) ? settings['fitDayRange'] : undefined
  if (!isObject(parsed) || !isObject(settings) || !isObject(range) || range['type'] !== 'fixed') return parsed
  const [first, last] = [range['firstDay'], range['lastDay']]
  if ((first === undefined) === (last === undefined)) return parsed
  const paired = { ...range, firstDay: first ?? last, lastDay: last ?? first }
  return { ...parsed, [SETTINGS_GROUP]: { ...settings, fitDayRange: paired } }
}

interface SettingsSettling {
  readonly settings: DocumentSettings | undefined
  readonly clampedCount: number
}

// Spec: OP-6, RS-51, OP-18
/** @purity pure */
function settledSettings(settings: DocumentSettings | undefined, scheduleData: ScheduleData): SettingsSettling {
  if (settings === undefined) return { settings, clampedCount: 0 }
  const paired = pairedFitDayRange(tableWindowsKeptIn(settings, scheduleData))
  const clamp = clampedSettings(paired)
  return clamp.clamped.length === 0
    ? { settings: paired, clampedCount: 0 }
    : { settings: clamp.settings, clampedCount: clamp.clamped.length }
}

// Spec: FR-012, OP-6, RS-51, RS-52, IMPS-468
/** @purity pure */
function settledReading(
  read: Document,
  formatVersion: FormatVersionReading,
): JsonDecoding {
  const recount = recountedPercentComplete(read.scheduleData)
  const scheduleData: ScheduleData = recount.schedule
  const settling = settledSettings(read.documentSettings, scheduleData)
  const recounted = scheduleData === read.scheduleData ? read : { ...read, scheduleData }
  const document = settling.settings === read.documentSettings || settling.settings === undefined
    ? recounted
    : { ...recounted, documentSettings: settling.settings }
  return {
    ok: true,
    document,
    clampedCount: settling.clampedCount,
    recountedCount: recount.movedTaskUids.length,
    formatVersion,
    isAutomaticallyShownDepthAbsent: document.documentSettings?.verticalZoom?.automaticallyShownDepth === undefined,
    isUidLimitReached: (document.scheduleData.highestIssuedUid ?? 0) >= GREATEST_UID,
  }
}

/** @purity pure */
function byKey<Key extends number | string>(keyOf: (row: never) => Key): (a: unknown, b: unknown) => number {
  return /** @purity pure */ (a, b) => {
    const left = keyOf(a as never)
    const right = keyOf(b as never)
    return left < right ? -1 : left > right ? 1 : 0
  }
}

/** @purity pure */
function sortedBy<Row>(rows: readonly Row[] | undefined, order: (a: unknown, b: unknown) => number): Row[] | undefined {
  return rows === undefined ? undefined : [...rows].sort(order)
}

// Spec: FR-024
// Why: the passthrough lists keep their order, which their preceding uids read.
/** @purity pure */
function scheduleDataInWritingOrder(scheduleData: ScheduleData): ScheduleData {
  const byUid = byKey((row: { readonly uid: number }) => row.uid)
  const byId = byKey((row: { readonly id: string }) => row.id)
  const ordered: Record<string, unknown> = {
    tasks: scheduleData.tasks === undefined ? undefined : tasksInTreeOrder(scheduleData.tasks),
    taskGroups: scheduleData.taskGroups === undefined ? undefined : rowsInTreeOrder(
      scheduleData.taskGroups, (group) => group.id, (group) => group.parentTaskGroupId, (group) => group.siblingIndex,
    ),
    calendars: sortedBy(scheduleData.calendars, byUid),
    resources: sortedBy(scheduleData.resources, byUid),
    assignments: sortedBy(scheduleData.assignments, byUid),
    baselineTasks: sortedBy(scheduleData.baselineTasks, byUid),
    highlightBoxes: sortedBy(scheduleData.highlightBoxes, byId),
    commentBoxes: sortedBy(scheduleData.commentBoxes, byId),
  }
  const present = Object.entries(ordered).filter(([key, rows]) => rows !== undefined && Object.hasOwn(scheduleData, key))
  return { ...scheduleData, ...Object.fromEntries(present) }
}

// Why: the document may be any value a caller handed in, so only a schedule data object is reordered.
/** @purity pure */
function documentInWritingOrder(document: Document): unknown {
  if (!isObject(document) || !isObject(document.scheduleData)) return document
  return { ...document, scheduleData: scheduleDataInWritingOrder(document.scheduleData) }
}

// Spec: FR-024, DR-4, S-540, IMPS-1388, IMPS-1060, IMPS-1384, IMPS-940, IMPS-941, IMPS-942
/** @purity pure */
export function jsonFromDocument(document: Document, versions?: WrittenVersions): string {
  const stamped: Record<string, unknown> = {
    [SCHEMA_ADDRESS_KEY]: NOT_STORED_SCHEMA_ADDRESS['S-540'],
    ...(documentInWritingOrder(document) as Record<string, unknown>),
  }
  if (versions !== undefined) stamped[VERSION_KEY] = versions.schemaVersionUtc
  if (versions?.buildVersionUtc !== undefined) stamped['buildVersionUtc'] = versions.buildVersionUtc
  return JSON.stringify(inSchemaOrder(stamped), null, 1) + '\n'
}

// <generated -- do not edit by hand>
// Single source of truth:
//   docs/spec/_source/settings.json (table T-206)
// Rebuild: npm run gen   ||   npm run gen:check fails on drift.
// Spec: T-206
const NOT_STORED_SCHEMA_ADDRESS: {
  readonly 'S-540': string
} = {
  'S-540': 'https://goodrelax.github.io/gr-scheduler/spec/_source/grs-document.schema.json',
}
// </generated>
