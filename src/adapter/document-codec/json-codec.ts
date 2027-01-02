// File: DocumentCodec: Converts between GRS JSON text and the document.
// @unit      UF-35   (docs/spec/05-07-design.md, table T-075)
// @component DocumentCodec, layer Adapter (table T-062)
// @purity    pure

import {
  TEXT_COLUMN_LENGTHS,
  codePointCountOf,
  firstCharactersWithin,
  type Document,
  type TextColumn,
} from '../../entity/document-model/document/document'
import {
  SETTINGS_DEFAULTS,
  clampedSettings,
  type DocumentSettings,
} from '../../entity/document-model/document-settings/document-settings'
import { convertedDateTimeOf, highestUidIn, type ScheduleData, type TaskGroup } from '../../entity/document-model/schedule/schedule'
import { additionalTimeZonesKeptIn, tableWindowsKeptIn } from '../../use-case/edit-document/edit-document'
import { delayDiagnosisOfSettings, settingsWithDelayDiagnosis } from './grs-json-delay-diagnosis-settings'
import {
  MEMORY_ONLY_KEYS,
  withoutKeys,
  type FileDocumentSettings,
  type FileRule,
  type FileRuleFault,
  type FileScheduleData,
  type GrsJsonDocument,
} from './grs-json-file-shape'
import {
  collectSchemaFaults,
  inSchemaOrder,
  isMissingKeyFault,
  isOverLongFault,
  isUnknownKeyFault,
  jsonFault,
  type JsonFault,
} from './grs-json-schema'
import { displaySettingsOf, isNameOfOneRow, isSettingOfOneRow, taskGroupsWithDisplaySettings } from './grs-json-task-group-display-settings'
import {
  missingTreeFaultsOf,
  taskGroupsInTreeOrder,
  taskGroupsPlacedByTree,
  tasksPlacedByOrder,
  tasksWritten,
  treeDepthFaultsOf,
  treeOfTaskGroups,
} from './grs-json-task-group-tree'
import { isObject, withoutLeadingByteOrderMark } from './mspdi-codec'
import { PROGRESS_COLUMN_SETS, type ProgressColumn } from './mspdi-progress-reading'
import { withoutMsProjectGuids } from './read-omissions'

export type { FileRuleFault, GrsJsonDocument } from './grs-json-file-shape'
export type { JsonFault } from './grs-json-schema'

// Spec: T-233, FR-073
export type JsonRefusalReason = 'RS-25' | 'RS-64' | 'RS-91' | 'RS-120'

export type FormatVersionReading = 'notCompared' | 'known' | 'newerThanKnown'

const SCHEMA_REFUSAL_REASON: JsonRefusalReason = 'RS-25'

const NEWER_SCHEMA_REFUSAL_REASON: JsonRefusalReason = 'RS-64'

const OLDER_FORMAT_REFUSAL_REASON: JsonRefusalReason = 'RS-91'

const PROGRESS_STATE_REFUSAL_REASON: JsonRefusalReason = 'RS-120'

const SETTINGS_GROUP = 'documentSettings'

const SCHEMA_ADDRESS_KEY = '$schema'

const VERSION_KEY = 'grsJsonVersion'

// Spec: IMPS-1012, RS-91
const GRS_JSON_VERSION_FORM = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/

const ALPHA_VERSION_KEY = 'schemaVersion'

const PRE_RELEASE_VERSION_KEY = 'schemaVersionUtc'

export type JsonDecoding =
  | {
      readonly ok: true
      readonly document: Document
      readonly clampedCount: number
      readonly formatVersion: FormatVersionReading
      // Why: the codec only tells the absence; the caller picks the depth as Zoom to Fit does.
      readonly isAutomaticallyShownDepthAbsent: boolean
    }
  | {
      readonly ok: false
      readonly reason: JsonRefusalReason
      readonly faults: readonly JsonFault[]
      // Why: present only when every fault is a broken spot of a same-version document (FR-382).
      readonly repair?: BrokenSpotsRepair
      readonly isNotJson?: true
      readonly progressStates?: UnmatchedProgressStates
      readonly ruleFaults?: never
    }
  | FileRuleRefusal

// Spec: T-220, IMPS-1317
// Why: the reason is the first broken row of table T-220, and faults lists the same places as ruleFaults.
export interface FileRuleRefusal {
  readonly ok: false
  readonly reason: FileRule
  readonly faults: readonly JsonFault[]
  readonly ruleFaults: readonly FileRuleFault[]
  // Why: for a caller that counts the faults; null when the tree is missing or too deep, which is told before the schema is judged.
  readonly document: Document | null
  readonly repair?: never
  readonly isNotJson?: never
  readonly progressStates?: never
}

// Why: for a caller that counts the faults instead of refusing; document is null when the file does not fit the schema either.
export interface UnmatchedProgressStates {
  readonly schemaFaults: readonly JsonFault[]
  readonly taskUids: readonly number[]
  readonly document: Document | null
}

// Spec: FR-382, IMPS-2012, IMPS-2014, IMPS-2015
// Why: the codec keeps each broken Task as a bare row under its uid, so the caller drops it by CD-1 and
// no second removal chain exists (IMPS-936); the bare row is never opened on its own.
export interface BrokenSpotsRepair {
  readonly reading: Extract<JsonDecoding, { readonly ok: true }>
  readonly unknownColumns: readonly string[]
  readonly brokenTaskUids: readonly number[]
  readonly cutTexts: readonly OverLongText[]
  readonly leftOutHyperlinkUrls: readonly OverLongText[]
}

// Spec: IMPS-2012, IMPS-2014
// Why: a holder with no name is told by its place among its kind; holderNumber counts from 1.
export interface OverLongText {
  readonly holderKind: string
  readonly holderName: string | null
  readonly holderNumber: number
  readonly column: TextColumn
  readonly characterCount: number
  readonly characterLimit: number
}

export interface WrittenVersions {
  readonly grsJsonVersion: string
  readonly writerBuiltAt?: string
}

export interface GrsJsonVersionParts {
  readonly major: number
  readonly minor: number
  readonly patch: number
}

/** @purity pure */
export function grsJsonVersionPartsOf(version: unknown): GrsJsonVersionParts | null {
  const found = typeof version === 'string' ? GRS_JSON_VERSION_FORM.exec(version) : null
  if (found === null) return null
  return { major: Number(found[1]), minor: Number(found[2]), patch: Number(found[3]) }
}

// Why: by the three numbers as integers, never by the text: '1.10.0' is newer than '1.9.0'.
/** @purity pure */
export function comparedGrsJsonVersions(left: GrsJsonVersionParts, right: GrsJsonVersionParts): number {
  return left.major - right.major || left.minor - right.minor || left.patch - right.patch
}

// Why: JDG-4702 refuses every smaller major, so the oldest readable version follows from the major alone.
/** @purity pure */
export function oldestReadableGrsJsonVersionOf(newestKnown: string): string | null {
  const parts = grsJsonVersionPartsOf(newestKnown)
  return parts === null ? null : `${parts.major}.0.0`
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

/** @purity pure */
function fileRuleRefusal(ruleFaults: readonly [FileRuleFault, ...FileRuleFault[]], document: Document | null): FileRuleRefusal {
  const faults = ruleFaults.map(({ at, what }) => jsonFault(at, what))
  return { ok: false, reason: ruleFaults[0].rule, faults, ruleFaults, document }
}

/** @purity pure */
function isAnyFault(faults: readonly FileRuleFault[]): faults is readonly [FileRuleFault, ...FileRuleFault[]] {
  return faults.length > 0
}

const SCHEDULE_DATA_PREFIX = '/scheduleData/'

const TASK_ROW_PREFIX = '/scheduleData/tasks/'

// Spec: IMPS-2012, IMPS-2220
// Why: each text place of the scheduleData group as a pattern; '*' stands for one list index.
const SCHEDULE_TEXT_PLACES: readonly { readonly form: RegExp; readonly column: TextColumn }[] = (
  Object.keys(TEXT_COLUMN_LENGTHS) as TextColumn[]
).flatMap(/** @purity pure */ (column) =>
  TEXT_COLUMN_LENGTHS[column].places
    .filter(/** @purity pure */ (place: string) => place.startsWith(SCHEDULE_DATA_PREFIX))
    .map(/** @purity pure */ (place: string) => ({ form: new RegExp(`^${place.replace(/\*/g, '\\d+')}$`), column })),
)

// Spec: IMPS-2015
const URL_COLUMN_SUFFIX = '.hyperlinkAddress'

/** @purity pure */
function overLongColumnOf(one: JsonFault): TextColumn | null {
  if (!isOverLongFault(one)) return null
  return SCHEDULE_TEXT_PLACES.find(/** @purity pure */ (place) => place.form.test(one.at))?.column ?? null
}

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
  readonly cutTexts: readonly OverLongText[]
  readonly leftOutHyperlinkUrls: readonly OverLongText[]
}

// Spec: FR-382, IMPS-2012, IMPS-2013, IMPS-2018, IMPS-2230
// Why: null when any fault is no broken spot, and the document is refused whole as before (IMPS-1007).
/** @purity pure */
function brokenSpotsOf(shaped: unknown, refusing: readonly JsonFault[]): BrokenSpots | null {
  const tasks = rawTasksOf(shaped)
  const bared = new Map<number, number>()
  for (const one of refusing) {
    if (overLongColumnOf(one) !== null) continue
    // Why: an over-long value of no text column is an identifier's (IMPS-2012), which refuses the document whole.
    if (isOverLongFault(one)) return null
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
  /** @purity pure */
  const isKept = (one: JsonFault): boolean => {
    const index = taskRowIndexOf(one.at)
    return index === null || !bared.has(index)
  }
  const columnFaults = refusing.filter(/** @purity pure */ (one) => isUnknownKeyFault(one) && isKept(one))
  const unbared = columnFaults.reduce((value, one) => withoutKeyAt(value, segmentsOf(one.at)), shaped)
  const overLong = overLongTextsOf(unbared, refusing.filter(isKept))
  return {
    shaped: withTaskRowsBared(overLong.shaped, bared),
    unknownColumns: [...new Set(columnFaults.map((one) => columnOf(one.at)))],
    brokenTaskUids: [...new Set(bared.values())],
    cutTexts: overLong.cutTexts,
    leftOutHyperlinkUrls: overLong.leftOutHyperlinkUrls,
  }
}

// Spec: IMPS-2012, IMPS-2014, IMPS-2015, IMPS-2221
// Why: a text is cut at its limit; a URL is never cut, because a cut URL points to another page.
/** @purity pure */
function overLongTextsOf(
  shaped: unknown,
  faults: readonly JsonFault[],
): Pick<BrokenSpots, 'shaped' | 'cutTexts' | 'leftOutHyperlinkUrls'> {
  let value = shaped
  const cutTexts: OverLongText[] = []
  const leftOutHyperlinkUrls: OverLongText[] = []
  for (const one of faults) {
    const column = overLongColumnOf(one)
    const segments = segmentsOf(one.at)
    const text = valueAt(value, segments)
    if (column === null || typeof text !== 'string') continue
    const limit = TEXT_COLUMN_LENGTHS[column].max
    const told = { ...holderOf(value, segments, column), column, characterCount: codePointCountOf(text), characterLimit: limit }
    const isUrl = column.endsWith(URL_COLUMN_SUFFIX)
    value = isUrl ? withoutKeyAt(value, segments) : withTextAt(value, segments, firstCharactersWithin(text, limit))
    ;(isUrl ? leftOutHyperlinkUrls : cutTexts).push(told)
  }
  return { shaped: value, cutTexts, leftOutHyperlinkUrls }
}

// Why: the holder is the row the last list index names, or the one object the column sits in.
/** @purity pure */
function holderOf(
  shaped: unknown,
  segments: readonly string[],
  column: TextColumn,
): Pick<OverLongText, 'holderKind' | 'holderName' | 'holderNumber'> {
  const lastIndexAt = segments.reduce((found, segment, at) => (/^\d+$/.test(segment) ? at : found), -1)
  const holderSegments = lastIndexAt < 0 ? segments.slice(0, 2) : segments.slice(0, lastIndexAt + 1)
  const holder = valueAt(shaped, holderSegments)
  const name = isObject(holder) ? holder['name'] : undefined
  return {
    holderKind: column.slice(0, column.indexOf('.')),
    holderName: typeof name === 'string' && name !== '' ? name : null,
    holderNumber: lastIndexAt < 0 ? 1 : Number(segments[lastIndexAt]) + 1,
  }
}

/** @purity pure */
function valueAt(value: unknown, segments: readonly string[]): unknown {
  return segments.reduce<unknown>(
    /** @purity pure */ (inside, segment) => (Array.isArray(inside) ? inside[Number(segment)] : isObject(inside) ? inside[segment] : undefined),
    value,
  )
}

/** @purity pure */
function holdsOwnKey(value: unknown, key: string): value is Record<string, unknown> {
  return isObject(value) && Object.hasOwn(value, key)
}

/** @purity pure */
function withTextAt(value: unknown, segments: readonly string[], text: string): unknown {
  const [head, ...rest] = segments
  if (head === undefined) return text
  if (Array.isArray(value)) return value.map((element, at) => (at === Number(head) ? withTextAt(element, rest, text) : element))
  if (!holdsOwnKey(value, head)) return value
  return { ...value, [head]: withTextAt(value[head], rest, text) }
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
  if (!holdsOwnKey(value, head)) return value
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
// Why: a nested key has one default only, so any fault inside it sets the whole top key back; restoredSettings fills a missing one, on replace only.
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
    if (isUnknownKeyFault(one) || isSettingOfOneRow(segments)) {
      shaped = withoutKeyAt(shaped, segments)
      unread.push(one)
      continue
    }
    if (segments.length === 2 && isMissingKeyFault(one)) continue
    if (isNameOfOneRow(segments)) continue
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

interface VersionReading {
  readonly refusal: JsonDecoding | null
  readonly formatVersion: FormatVersionReading
}

// Why: names the version key the document holds instead, so the reason says which old shape it is.
/** @purity pure */
function missingVersionFault(parsed: Readonly<Record<string, unknown>>): JsonFault | null {
  if (Object.hasOwn(parsed, ALPHA_VERSION_KEY)) {
    return jsonFault(`/${ALPHA_VERSION_KEY}`, 'is the version key of an alpha document; convert the file first')
  }
  if (Object.hasOwn(parsed, PRE_RELEASE_VERSION_KEY)) {
    return jsonFault(`/${PRE_RELEASE_VERSION_KEY}`, `is the version key of a document before GRS JSON 1.0.0; convert the file first`)
  }
  return null
}

// Why: a file with none of the three version marks is no GRS JSON of any age (IMPS-2096); the converter refuses it too.
const UNMARKED_FAULT = jsonFault('', `has none of ${VERSION_KEY}, ${PRE_RELEASE_VERSION_KEY} or ${ALPHA_VERSION_KEY}`)

// Spec: FR-073, IMPS-1001, IMPS-2094, IMPS-2095, IMPS-2096, IMPS-2097, IMPS-2199
// Why: the version is judged before the contents; an older minor of the same major reads as known.
/** @purity pure */
function versionReading(parsed: unknown, greatestKnownSchemaVersion: string | undefined): VersionReading {
  if (!isObject(parsed)) return { refusal: null, formatVersion: 'notCompared' }
  if (!Object.hasOwn(parsed, VERSION_KEY)) {
    const older = missingVersionFault(parsed)
    return { refusal: older === null ? refusal([UNMARKED_FAULT]) : refusal([older], OLDER_FORMAT_REFUSAL_REASON), formatVersion: 'notCompared' }
  }
  const declared = grsJsonVersionPartsOf(parsed[VERSION_KEY])
  const known = grsJsonVersionPartsOf(greatestKnownSchemaVersion)
  if (declared === null) {
    // Why: the example is the version this build writes, so a copied example opens (CR-960).
    const example = known === null ? '' : ` such as ${known.major}.${known.minor}.${known.patch}`
    const fault = jsonFault(`/${VERSION_KEY}`, `is not a semver MAJOR.MINOR.PATCH${example}`)
    return { refusal: refusal([fault]), formatVersion: 'notCompared' }
  }
  if (known === null) return { refusal: null, formatVersion: 'notCompared' }
  const version = String(parsed[VERSION_KEY])
  if (declared.major > known.major) {
    return { refusal: refusal([], NEWER_SCHEMA_REFUSAL_REASON), formatVersion: 'newerThanKnown' }
  }
  if (declared.major < known.major) {
    const fault = jsonFault(`/${VERSION_KEY}`, `${version} is older than ${known.major}.0.0, the oldest version this GRS reads`)
    return { refusal: refusal([fault], OLDER_FORMAT_REFUSAL_REASON), formatVersion: 'notCompared' }
  }
  return { refusal: null, formatVersion: comparedGrsJsonVersions(declared, known) > 0 ? 'newerThanKnown' : 'known' }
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

// Spec: FR-023, FR-073, FR-360, FR-382, IMPS-388, OP-7, FR-012, IMPS-1306, IMPS-1307, IMPS-1002, IMPS-1007, FR-302
/** @purity pure */
export function documentFromJson(
  text: string,
  greatestKnownSchemaVersion?: string,
): JsonDecoding {
  let parsed: unknown
  try {
    parsed = JSON.parse(withoutLeadingByteOrderMark(text))
  } catch (why) {
    return {
      ok: false,
      reason: SCHEMA_REFUSAL_REASON,
      faults: [jsonFault('', `not JSON: ${why instanceof Error ? why.message : String(why)}`)],
      isNotJson: true,
    }
  }

  const { refusal: versionRefusal, formatVersion } = versionReading(parsed, greatestKnownSchemaVersion)
  if (versionRefusal !== null) return versionRefusal
  const isNewer = formatVersion === 'newerThanKnown'
  const treeFaults = [...treeDepthFaultsOf(parsed), ...missingTreeFaultsOf(parsed)]
  if (isAnyFault(treeFaults)) return isNewer ? refusal(treeFaults, NEWER_SCHEMA_REFUSAL_REASON) : fileRuleRefusal(treeFaults, null)

  const own = withHalfFitDayRangePaired(withSettingsDaysAsRead(withOwnRootKeys(parsed, greatestKnownSchemaVersion)))
  const faults: JsonFault[] = []
  collectSchemaFaults(withHighlightDaysAsJudged(own), faults)
  const { refusing: found, shaped } = sortedFaults(own, faults, isNewer)
  const suspendedFalse = suspendedFalseFaultsOf(own)
  const unmatchedStates = [...suspendedFalse, ...progressStateFaultsOf(shaped)]
  const refusing = withoutProgressStateFaults(found, unmatchedStates, suspendedFalse)
  // Why: a newer document can hold a state this GRS does not know, so the version is the reason, not the state (IMPS-388).
  if (isNewer && (refusing.length > 0 || unmatchedStates.length > 0)) return refusal(refusing, NEWER_SCHEMA_REFUSAL_REASON)
  if (unmatchedStates.length > 0) return progressStateRefusal(unmatchedStates, refusing, shaped, formatVersion)
  if (refusing.length > 0) {
    const broken = formatVersion === 'known' ? brokenSpotsOf(shaped, refusing) : null
    if (broken === null) return refusal(refusing)
    const reading = settledReading(broken.shaped as GrsJsonDocument, formatVersion)
    if (!reading.ok) return reading
    const { unknownColumns, brokenTaskUids, cutTexts, leftOutHyperlinkUrls } = broken
    const repair = { reading, unknownColumns, brokenTaskUids, cutTexts, leftOutHyperlinkUrls }
    return { ok: false, reason: SCHEMA_REFUSAL_REASON, faults: refusing, repair }
  }

  const reading = settledReading(shaped as GrsJsonDocument, formatVersion)
  return isNewer && reading.ok === false ? refusal(reading.faults, NEWER_SCHEMA_REFUSAL_REASON) : reading
}

// Why: the schema holds table T-019 too, so a task outside the table also fails the schema at its progress keys (IMPS-2163).
/** @purity pure */
function withoutProgressStateFaults(
  faults: readonly JsonFault[],
  unmatchedStates: readonly JsonFault[],
  suspendedFalse: readonly JsonFault[],
): readonly JsonFault[] {
  const places = new Set(unmatchedStates.flatMap((one) => PROGRESS_COLUMNS.map((column) => `${one.at}/${column}`)))
  const falsePlaces = new Set(suspendedFalse.map((one) => `${one.at}/isSuspended`))
  return faults.filter((one) => !falsePlaces.has(one.at) && !(places.has(one.at) && (isUnknownKeyFault(one) || isMissingKeyFault(one))))
}

/** @purity pure */
function progressStateRefusal(
  unmatchedStates: readonly JsonFault[],
  schemaFaults: readonly JsonFault[],
  shaped: unknown,
  formatVersion: FormatVersionReading,
): JsonDecoding {
  const tasks = rawTasksOf(shaped)
  const taskUids = [...new Set(unmatchedStates.map((one) => one.at))]
    .map((at) => readableUidOf(tasks[Number(at.slice(TASK_ROW_PREFIX.length))]))
    .filter((uid) => uid !== null)
  const reading = schemaFaults.length > 0 ? null : settledReading(shaped as GrsJsonDocument, formatVersion)
  const document = reading?.ok === true ? reading.document : null
  return { ok: false, reason: PROGRESS_STATE_REFUSAL_REASON, faults: unmatchedStates, progressStates: { schemaFaults, taskUids, document } }
}

// Spec: T-019
const PROGRESS_COLUMNS: readonly ProgressColumn[] = [...new Set(PROGRESS_COLUMN_SETS.flat())]

const PROGRESS_STATE_ROWS: readonly string[] = PROGRESS_COLUMN_SETS.map((held) => [...held].sort().join(' '))

// Spec: IMPS-388, RS-120, T-019, UF-35
/** @purity pure */
function progressStateFaultsOf(shaped: unknown): readonly JsonFault[] {
  const tasks = rawTasksOf(shaped)
  const faults: JsonFault[] = []
  tasks.forEach(/** @purity non-pure */ (task: unknown, index) => {
    if (!isObject(task)) return
    const held = PROGRESS_COLUMNS.filter((key) => task[key] !== undefined).sort().join(' ')
    if (PROGRESS_STATE_ROWS.includes(held)) return
    faults.push(jsonFault(`${TASK_ROW_PREFIX}${index}`, `holds ${held} together, which matches no progress status`))
  })
  return faults
}

// Spec: IMPS-388, RS-120, T-019
/** @purity pure */
function suspendedFalseFaultsOf(own: unknown): readonly JsonFault[] {
  return rawTasksOf(own).flatMap(/** @purity pure */ (task: unknown, index) =>
    isObject(task) && task['isSuspended'] === false
      ? [jsonFault(`${TASK_ROW_PREFIX}${index}`, 'holds isSuspended false, which matches no progress status')]
      : [])
}

// Spec: IMPS-2391
/** @purity pure */
function withCountedHighestIssuedUid(document: Document): Document {
  const { scheduleData } = document
  const highestIssuedUid = highestUidIn(scheduleData)
  if (highestIssuedUid === scheduleData.highestIssuedUid) return document
  return { ...document, scheduleData: { ...scheduleData, highestIssuedUid } }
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

// Spec: IMPS-764, IMPS-2110
// Why: the schema judges a Highlight Box day with its offset dropped; the day goes on as written, so the opening counts it.
/** @purity pure */
function withHighlightDaysAsJudged(parsed: unknown): unknown {
  const data = isObject(parsed) ? parsed['scheduleData'] : undefined
  const boxes = isObject(data) ? data['highlightBoxes'] : undefined
  if (!isObject(parsed) || !isObject(data) || !Array.isArray(boxes)) return parsed
  const judged = boxes.map(/** @purity pure */ (box: unknown) => (isObject(box) ? { ...box, ...dayAsJudged(box, 'firstDay'), ...dayAsJudged(box, 'lastDay') } : box))
  return { ...parsed, scheduleData: { ...data, highlightBoxes: judged } }
}

const SETTINGS_DAY_KEYS: ReadonlySet<string> = new Set(['firstDay', 'lastDay', 'leftEdgeDay'])

// Why: a settings or Column Filter day drops its offset and fraction, keeps its day, and is not counted (IMPS-764).
/** @purity pure */
function withSettingsDaysAsRead(parsed: unknown): unknown {
  const settings = isObject(parsed) ? parsed[SETTINGS_GROUP] : undefined
  if (!isObject(parsed) || !isObject(settings)) return parsed
  return { ...parsed, [SETTINGS_GROUP]: settingsDaysRead(settings) }
}

/** @purity pure */
function settingsDaysRead(value: unknown, key = ''): unknown {
  if (typeof value === 'string') return SETTINGS_DAY_KEYS.has(key) ? (convertedDateTimeOf(value, 0, 0, true).text ?? value) : value
  if (Array.isArray(value)) return value.map(/** @purity pure */ (item: unknown) => settingsDaysRead(item))
  if (!isObject(value)) return value
  return Object.fromEntries(Object.entries(value).map(/** @purity pure */ ([name, inner]) => [name, settingsDaysRead(inner, name)]))
}

/** @purity pure */
function dayAsJudged(box: Readonly<Record<string, unknown>>, key: string): Record<string, unknown> {
  const day = box[key]
  return typeof day === 'string' ? { [key]: convertedDateTimeOf(day, 0, 0, true).text ?? day } : {}
}

interface SettingsSettling {
  readonly settings: DocumentSettings | undefined
  readonly clampedCount: number
}

// Spec: OP-6, RS-51, OP-18, IMPS-738
/** @purity pure */
function settledSettings(settings: DocumentSettings | undefined, scheduleData: ScheduleData): SettingsSettling {
  if (settings === undefined) return { settings, clampedCount: 0 }
  const paired = pairedFitDayRange(tableWindowsKeptIn(settings, scheduleData))
  const zoned = additionalTimeZonesKeptIn(paired)
  const cutCount = zoned === paired ? 0 : 1
  const clamp = clampedSettings(zoned)
  return clamp.clamped.length === 0
    ? { settings: zoned, clampedCount: cutCount }
    : { settings: clamp.settings, clampedCount: clamp.clamped.length + cutCount }
}

interface MemoryShape {
  readonly document: Document
  readonly ruleFaults: readonly FileRuleFault[]
  readonly clampedCount: number
}

// Spec: T-776, IMPS-2435, IMPS-2436, IMPS-2439, IV-20
// Why: run on a file that fits the schema, so each converter reads its keys without judging their types again.
// Why: a file without taskGroups is told by IV-20 alone; the empty document GRS ships holds none until it opens.
/** @purity pure */
function memoryShapeOf(file: GrsJsonDocument): MemoryShape {
  const { taskGroupTree, taskGroups, tasks, delayDiagnosisSettings, ...scheduleData } = file.scheduleData
  const { documentSettings, scheduleData: _scheduleData, ...root } = file
  const { taskGroupDisplaySettings, ...ownSettings } = documentSettings ?? {}
  const settings = settingsWithDelayDiagnosis(documentSettings === undefined ? undefined : ownSettings, delayDiagnosisSettings)
  const placed = taskGroupsPlacedByTree(taskGroups ?? [], taskGroupTree)
  const shown = taskGroupsWithDisplaySettings(placed.taskGroups, taskGroupDisplaySettings)
  return {
    document: {
      ...root,
      ...(settings === undefined ? {} : { documentSettings: settings }),
      scheduleData: {
        ...scheduleData,
        ...(tasks === undefined ? {} : { tasks: tasksPlacedByOrder(tasks) }),
        ...(taskGroups === undefined ? {} : { taskGroups: shown.taskGroups }),
      },
    },
    ruleFaults: taskGroups === undefined ? [] : [...placed.faults, ...shown.faults],
    clampedCount: shown.clampedCount,
  }
}

// Spec: FR-012, OP-6, RS-51, IMPS-468, IMPS-1317, IMPS-2451
/** @purity pure */
function settledReading(
  file: GrsJsonDocument,
  formatVersion: FormatVersionReading,
): JsonDecoding {
  const shape = memoryShapeOf(file)
  const read = withCountedHighestIssuedUid({ ...shape.document, scheduleData: withoutMsProjectGuids(shape.document.scheduleData) })
  const settling = settledSettings(read.documentSettings, read.scheduleData)
  const document = settling.settings === read.documentSettings || settling.settings === undefined
    ? read
    : { ...read, documentSettings: settling.settings }
  if (isAnyFault(shape.ruleFaults)) return fileRuleRefusal(shape.ruleFaults, document)
  return {
    ok: true,
    document,
    clampedCount: settling.clampedCount + shape.clampedCount,
    formatVersion,
    isAutomaticallyShownDepthAbsent: document.documentSettings?.verticalZoom?.automaticallyShownDepth === undefined,
  }
}

// Spec: T-776, IMPS-2435, IMPS-2439, FR-024, AS-13, CD-7, IMPS-834, IMPS-762, RO-4, BL-5
/** @purity pure */
function fileScheduleDataOf(
  { tasks, taskGroups, ...scheduleData }: ScheduleData,
  settings: DocumentSettings | undefined,
  inTreeOrder: readonly TaskGroup[],
): FileScheduleData {
  const taskGroupTree = treeOfTaskGroups(inTreeOrder)
  return {
    ...scheduleData,
    ...delayDiagnosisOfSettings(settings),
    ...(tasks === undefined ? {} : { tasks: tasksWritten(tasks) }),
    ...(taskGroups === undefined ? {} : { taskGroups: inTreeOrder.map((group) => withoutKeys(group, MEMORY_ONLY_KEYS.TaskGroup)) }),
    ...(taskGroupTree.length === 0 ? {} : { taskGroupTree }),
  }
}

// Spec: T-776, IMPS-2436
/** @purity pure */
function fileSettingsOf(settings: DocumentSettings | undefined, inTreeOrder: readonly TaskGroup[]): FileDocumentSettings | undefined {
  const taskGroupDisplaySettings = displaySettingsOf(inTreeOrder)
  const kept = settings === undefined ? undefined : withoutKeys(settings, MEMORY_ONLY_KEYS.DocumentSettings)
  return taskGroupDisplaySettings.length === 0 ? kept : { ...kept, taskGroupDisplaySettings }
}

// Spec: T-776, IMPS-2438, FR-024, DR-4
// Why: the one road from the document GRS holds to the shape of the published schema, for the file and for readDocument alike.
/** @purity pure */
export function grsJsonDocumentOf(document: Document): GrsJsonDocument {
  const { documentSettings, scheduleData, ...root } = document
  const inTreeOrder = taskGroupsInTreeOrder(scheduleData.taskGroups ?? [])
  const settings = fileSettingsOf(documentSettings, inTreeOrder)
  return inSchemaOrder({
    ...root,
    ...(settings === undefined ? {} : { documentSettings: settings }),
    scheduleData: fileScheduleDataOf(scheduleData, documentSettings, inTreeOrder),
  }) as GrsJsonDocument
}

// Spec: FR-024, DR-4, S-540, IMPS-1388, IMPS-1060, IMPS-1384, IMPS-940, IMPS-941, IMPS-942, IMPS-2229
/** @purity pure */
export function jsonFromDocument(document: Document, versions?: WrittenVersions): string {
  const stamped: Record<string, unknown> = {
    [SCHEMA_ADDRESS_KEY]: NOT_STORED_SCHEMA_ADDRESS['S-540'],
    ...grsJsonDocumentOf(document),
  }
  if (versions !== undefined) stamped[VERSION_KEY] = versions.grsJsonVersion
  if (versions?.writerBuiltAt !== undefined) stamped['writerBuiltAt'] = versions.writerBuiltAt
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
