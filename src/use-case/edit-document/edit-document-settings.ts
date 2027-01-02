// File: EditDocument: Runs the presentation-group commands against the document.
// @unit      UF-18  (docs/spec/05-07-design.md, table T-075)
// @component EditDocument, layer UseCase (table T-062)
// @purity    pure

import type { Document } from '../../entity/document-model/document/document'
import {
  clampedSettings,
  DISPLAY_SCALE_STEPS,
  isThemeHue,
  pinnedTaskGroupIdsOf,
  SETTINGS_CONSTANTS,
  type DisplayScaleRatio,
  type DocumentSettings,
  type ResourceTableWindow,
  type TableWindows,
  type TaskTableWindow,
} from '../../entity/document-model/document-settings/document-settings'
import {
  DIAGNOSIS_STATUSES,
  PROGRESS_STATUSES,
  compareDays,
  dayOf,
  isNonDaylightTimeZoneKey,
  isTimeZoneKey,
  standardTimeZoneKeyOf,
  TIME_ZONE_ROWS,
  timeZoneKeyOf,
  utcOffsetOfKey,
  type ScheduleData,
  type StandardUtcOffset,
  type TaskGroup,
} from '../../entity/document-model/schedule/schedule'
import { drawnTaskGroupPanelWidthOf } from '../../entity/layout-engine/screen-regions/screen-regions'
import type { EditResult, Refusal } from './edit-document'
import {
  acceptedEdit,
  editedRecord,
  fieldOf,
  isCommandDay,
  keyOutsideOf,
  listsOf,
  refusedEdit,
  reject,
  unwrittenEditRefusal,
  setGroupsOf,
  settingsOf,
  withOptional,
  isSameValue,
  type SetAndClear,
} from './edit-document'
import type { ProjectCommand } from './edit-project'
import { checkDay } from './edit-task'

export interface SettingsLimits {
  readonly zoomMin: number
  readonly zoomMax: number
  // Trap: never rebuild this from a window width here; regionsFromScreen owns that arithmetic.
  readonly taskGroupLanesWidthWithoutTaskGroupPanel: number
}

// <generated -- do not edit by hand>
// From docs/spec/_source/document-commands.json (table T-108, DocumentSettingsCommand).
// Spec: T-108, CM-111
export interface EditDocumentSettingsSet {
  readonly displayScaleRatio?: NonNullable<DocumentSettings['displayScaleRatio']>
  readonly fontSizePreset?: NonNullable<DocumentSettings['fontSizePreset']>
  readonly isThemeMonochrome?: NonNullable<DocumentSettings['isThemeMonochrome']>
  readonly themeHue?: NonNullable<DocumentSettings['themeHue']>
  readonly viewTimeZone?: NonNullable<DocumentSettings['viewTimeZone']>
  readonly additionalTimeZones?: NonNullable<DocumentSettings['additionalTimeZones']>
  readonly isTimeOfDayVisible?: NonNullable<DocumentSettings['isTimeOfDayVisible']>
  readonly dayWidthPx?: NonNullable<DocumentSettings['dayWidthPx']>
  readonly fitDayRange?: NonNullable<DocumentSettings['fitDayRange']>
  readonly taskGroupPanelWidthPx?: NonNullable<DocumentSettings['taskGroupPanelWidthPx']>
  readonly isTaskGroupPanelWidthFixed?: NonNullable<DocumentSettings['isTaskGroupPanelWidthFixed']>
  readonly taskPlacementDirection?: NonNullable<DocumentSettings['taskPlacementDirection']>
  readonly scrollPosition?: NonNullable<DocumentSettings['scrollPosition']>
  readonly scheduleCanvasElements?: {
    readonly isPlanBarVisible?: NonNullable<NonNullable<DocumentSettings['scheduleCanvasElements']>['isPlanBarVisible']>
    readonly isActualBarVisible?: NonNullable<NonNullable<DocumentSettings['scheduleCanvasElements']>['isActualBarVisible']>
    readonly isBaselineOutlineVisible?: NonNullable<NonNullable<DocumentSettings['scheduleCanvasElements']>['isBaselineOutlineVisible']>
    readonly isAssigneeLabelVisible?: NonNullable<NonNullable<DocumentSettings['scheduleCanvasElements']>['isAssigneeLabelVisible']>
    readonly isActualToPlannedDurationLabelVisible?: NonNullable<NonNullable<DocumentSettings['scheduleCanvasElements']>['isActualToPlannedDurationLabelVisible']>
    readonly isProgressStatusMarkVisible?: NonNullable<NonNullable<DocumentSettings['scheduleCanvasElements']>['isProgressStatusMarkVisible']>
    readonly isPlanDatesVisible?: NonNullable<NonNullable<DocumentSettings['scheduleCanvasElements']>['isPlanDatesVisible']>
    readonly isDependencyLineVisible?: NonNullable<NonNullable<DocumentSettings['scheduleCanvasElements']>['isDependencyLineVisible']>
    readonly isProgressLineVisible?: NonNullable<NonNullable<DocumentSettings['scheduleCanvasElements']>['isProgressLineVisible']>
    readonly isDateGridLinesVisible?: NonNullable<NonNullable<DocumentSettings['scheduleCanvasElements']>['isDateGridLinesVisible']>
    readonly isTaskGroupGridLinesVisible?: NonNullable<NonNullable<DocumentSettings['scheduleCanvasElements']>['isTaskGroupGridLinesVisible']>
  }
  readonly delayDiagnosisSettings?: {
    readonly parentTaskProgressToleranceWorkingDays?: NonNullable<NonNullable<DocumentSettings['delayDiagnosisSettings']>['parentTaskProgressToleranceWorkingDays']>
  }
}
export type EditDocumentSettingsClear = '/additionalTimeZones' | '/fitDayRange'
const EDIT_DOCUMENT_SETTINGS_CLEARS: readonly EditDocumentSettingsClear[] = [
  '/additionalTimeZones',
  '/fitDayRange',
]

// Spec: T-108, CM-112
export interface EditTableWindowSearchWindowSet {
  readonly isScheduleFilteredByChecks?: NonNullable<NonNullable<NonNullable<DocumentSettings['tableWindows']>['searchWindow']>['isScheduleFilteredByChecks']>
  readonly checkedTaskUids?: NonNullable<NonNullable<NonNullable<DocumentSettings['tableWindows']>['searchWindow']>['checkedTaskUids']>
  readonly columnFilters?: NonNullable<NonNullable<NonNullable<DocumentSettings['tableWindows']>['searchWindow']>['columnFilters']>
  readonly columnSort?: NonNullable<NonNullable<NonNullable<DocumentSettings['tableWindows']>['searchWindow']>['columnSort']>
}
export type EditTableWindowSearchWindowClear = '/checkedTaskUids' | '/columnFilters' | '/columnSort'
const EDIT_TABLE_WINDOW_SEARCH_WINDOW_CLEARS: readonly EditTableWindowSearchWindowClear[] = [
  '/checkedTaskUids',
  '/columnFilters',
  '/columnSort',
]

// Spec: T-108, CM-112
export interface EditTableWindowDelayDiagnosisReportWindowSet {
  readonly isScheduleFilteredByChecks?: NonNullable<NonNullable<NonNullable<DocumentSettings['tableWindows']>['delayDiagnosisReportWindow']>['isScheduleFilteredByChecks']>
  readonly checkedTaskUids?: NonNullable<NonNullable<NonNullable<DocumentSettings['tableWindows']>['delayDiagnosisReportWindow']>['checkedTaskUids']>
  readonly columnFilters?: NonNullable<NonNullable<NonNullable<DocumentSettings['tableWindows']>['delayDiagnosisReportWindow']>['columnFilters']>
  readonly columnSort?: NonNullable<NonNullable<NonNullable<DocumentSettings['tableWindows']>['delayDiagnosisReportWindow']>['columnSort']>
}
export type EditTableWindowDelayDiagnosisReportWindowClear =
  | '/checkedTaskUids'
  | '/columnFilters'
  | '/columnSort'
const EDIT_TABLE_WINDOW_DELAY_DIAGNOSIS_REPORT_WINDOW_CLEARS: readonly EditTableWindowDelayDiagnosisReportWindowClear[] = [
  '/checkedTaskUids',
  '/columnFilters',
  '/columnSort',
]

// Spec: T-108, CM-112
export interface EditTableWindowResourceListWindowSet {
  readonly isScheduleFilteredByChecks?: NonNullable<NonNullable<NonNullable<DocumentSettings['tableWindows']>['resourceListWindow']>['isScheduleFilteredByChecks']>
  readonly checkedResourceUids?: NonNullable<NonNullable<NonNullable<DocumentSettings['tableWindows']>['resourceListWindow']>['checkedResourceUids']>
  readonly isUnassignedChecked?: NonNullable<NonNullable<NonNullable<DocumentSettings['tableWindows']>['resourceListWindow']>['isUnassignedChecked']>
  readonly columnFilters?: NonNullable<NonNullable<NonNullable<DocumentSettings['tableWindows']>['resourceListWindow']>['columnFilters']>
  readonly columnSort?: NonNullable<NonNullable<NonNullable<DocumentSettings['tableWindows']>['resourceListWindow']>['columnSort']>
}
export type EditTableWindowResourceListWindowClear = '/checkedResourceUids' | '/columnFilters' | '/columnSort'
const EDIT_TABLE_WINDOW_RESOURCE_LIST_WINDOW_CLEARS: readonly EditTableWindowResourceListWindowClear[] = [
  '/checkedResourceUids',
  '/columnFilters',
  '/columnSort',
]

// Spec: T-108, CM-120
export interface EditVerticalZoomSet {
  readonly verticalZoom?: {
    readonly ratio?: NonNullable<NonNullable<DocumentSettings['verticalZoom']>['ratio']>
    readonly automaticallyShownDepth?: NonNullable<NonNullable<DocumentSettings['verticalZoom']>['automaticallyShownDepth']>
  }
}
export type EditVerticalZoomClear = never
const EDIT_VERTICAL_ZOOM_CLEARS: readonly EditVerticalZoomClear[] = []

// Spec: T-108
export type DocumentSettingsCommand =
  | {
      readonly type: 'editDocumentSettings'
      readonly set?: EditDocumentSettingsSet
      readonly clear?: readonly EditDocumentSettingsClear[]
    }
  | {
      readonly type: 'editTableWindow'
      readonly tableWindow: 'searchWindow'
      readonly set?: EditTableWindowSearchWindowSet
      readonly clear?: readonly EditTableWindowSearchWindowClear[]
    }
  | {
      readonly type: 'editTableWindow'
      readonly tableWindow: 'delayDiagnosisReportWindow'
      readonly set?: EditTableWindowDelayDiagnosisReportWindowSet
      readonly clear?: readonly EditTableWindowDelayDiagnosisReportWindowClear[]
    }
  | {
      readonly type: 'editTableWindow'
      readonly tableWindow: 'resourceListWindow'
      readonly set?: EditTableWindowResourceListWindowSet
      readonly clear?: readonly EditTableWindowResourceListWindowClear[]
    }
  | { readonly type: 'pinTaskGroup'; readonly taskGroupId: NonNullable<TaskGroup['id']> }
  | { readonly type: 'unpinTaskGroup'; readonly taskGroupId: NonNullable<TaskGroup['id']> }
  | { readonly type: 'zoomToFit' }
  | { readonly type: 'verticalZoomIn' }
  | { readonly type: 'verticalZoomOut' }
  | { readonly type: 'verticalZoomTo'; readonly targetRatio: number }
  | {
      readonly type: 'editVerticalZoom'
      readonly set?: EditVerticalZoomSet
      readonly clear?: readonly EditVerticalZoomClear[]
    }
// </generated>

// Spec: FR-151, T-372, S-634
export type TableWindowName = keyof NonNullable<DocumentSettings['tableWindows']>

export type TableWindow = TaskTableWindow | ResourceTableWindow

const TABLE_WINDOW_RANKS: Readonly<Record<TableWindowName, number>> = {
  searchWindow: 0,
  delayDiagnosisReportWindow: 1,
  resourceListWindow: 2,
}

export const TABLE_WINDOW_NAMES: readonly TableWindowName[] = (Object.keys(TABLE_WINDOW_RANKS) as TableWindowName[]).sort(
  (a, b) => TABLE_WINDOW_RANKS[a] - TABLE_WINDOW_RANKS[b],
)

const TABLE_WINDOW_GROUPS: Readonly<Record<TableWindowName, readonly string[]>> = {
  searchWindow: setGroupsOf<EditTableWindowSearchWindowSet>()(),
  delayDiagnosisReportWindow: setGroupsOf<EditTableWindowDelayDiagnosisReportWindowSet>()(),
  resourceListWindow: setGroupsOf<EditTableWindowResourceListWindowSet>()(),
}

const TABLE_WINDOW_CLEARS: Readonly<Record<TableWindowName, readonly string[]>> = {
  searchWindow: EDIT_TABLE_WINDOW_SEARCH_WINDOW_CLEARS,
  delayDiagnosisReportWindow: EDIT_TABLE_WINDOW_DELAY_DIAGNOSIS_REPORT_WINDOW_CLEARS,
  resourceListWindow: EDIT_TABLE_WINDOW_RESOURCE_LIST_WINDOW_CLEARS,
}

type TaskTableWindowKey = keyof TaskTableWindow

const TASK_WINDOW_KEYS: Readonly<Record<TaskTableWindowKey, true>> = {
  isScheduleFilteredByChecks: true,
  checkedTaskUids: true,
  columnFilters: true,
  columnSort: true,
}

type ResourceTableWindowKey = keyof ResourceTableWindow

const RESOURCE_WINDOW_KEYS: Readonly<Record<ResourceTableWindowKey, true>> = {
  isScheduleFilteredByChecks: true,
  isUnassignedChecked: true,
  checkedResourceUids: true,
  columnFilters: true,
  columnSort: true,
}

const NO_WINDOW: TableWindow = {}

// Spec: FR-151, S-635, S-636, S-637
/** @purity pure */
export function tableWindowOf<N extends TableWindowName>(settings: DocumentSettings, name: N): NonNullable<TableWindows[N]> {
  return (settings.tableWindows?.[name] ?? NO_WINDOW) as NonNullable<TableWindows[N]>
}

/** @purity pure */
function isEmptyRow(row: object): boolean {
  return Object.keys(row).length === 0
}

/** @purity pure */
function isEmptyList(value: unknown): boolean {
  return Array.isArray(value) && value.length === 0
}

// Spec: JDG-3309
/** @purity pure */
function withoutEmptyLists<T extends object>(row: T, pointers: readonly string[]): T {
  let held = row
  for (const pointer of pointers) {
    const key = pointer.slice(1) as keyof T
    if (isEmptyList(held[key])) held = withOptional(held, key, undefined)
  }
  return held
}

// Spec: CM-112, FR-151
// Why: the edit that turns the held window into the next one, so a caller never writes the pointers itself;
// a list that goes empty and a key that goes are cleared, a flag that goes is set false (flags are not cleared).
/** @purity pure */
export function tableWindowEditOf(name: TableWindowName, held: TableWindow, next: TableWindow): DocumentSettingsCommand {
  const heldRow = held as Readonly<Record<string, unknown>>
  const nextRow = next as Readonly<Record<string, unknown>>
  const set: Record<string, unknown> = {}
  const clear: string[] = []
  for (const key of new Set([...Object.keys(heldRow), ...Object.keys(nextRow)])) {
    const value = nextRow[key] === undefined || isEmptyList(nextRow[key]) ? undefined : nextRow[key]
    if (value !== undefined && !isSameValue(heldRow[key], value)) set[key] = value
    else if (value === undefined && typeof heldRow[key] === 'boolean') set[key] = false
    else if (value === undefined && heldRow[key] !== undefined) clear.push(`/${key}`)
  }
  const edit = { ...(isEmptyRow(set) ? {} : { set }), ...(clear.length === 0 ? {} : { clear }) }
  return { type: 'editTableWindow', tableWindow: name, ...edit } as DocumentSettingsCommand
}

/** @purity pure */
function keptUids<V extends object>(held: V | undefined, key: keyof V, present: ReadonlySet<number>): V | undefined {
  const uids: unknown = held?.[key]
  if (held === undefined || !Array.isArray(uids) || uids.every((uid) => present.has(uid as number))) return held
  const kept = uids.filter((uid) => present.has(uid as number))
  const next = withOptional(held, key, (kept.length === 0 ? undefined : kept) as V[keyof V] | undefined)
  return isEmptyRow(next) ? undefined : next
}

// Spec: CD-1, CD-2, CD-5, OP-18, TV-2
// Why: the same settings back when no checked uid goes, so a delete that touches no window moves no settings.
/** @purity pure */
export function tableWindowsKeptIn(settings: DocumentSettings, data: ScheduleData): DocumentSettings {
  const windows = settings.tableWindows
  if (windows === undefined) return settings
  const lists = listsOf(data)
  const tasks = new Set(lists.tasks.map((task) => task.uid))
  const resources = new Set(lists.resources.map((resource) => resource.uid))
  const kept: TableWindows = {
    ...windows,
    searchWindow: keptUids(windows.searchWindow, 'checkedTaskUids', tasks),
    delayDiagnosisReportWindow: keptUids(windows.delayDiagnosisReportWindow, 'checkedTaskUids', tasks),
    resourceListWindow: keptUids(windows.resourceListWindow, 'checkedResourceUids', resources),
  } as TableWindows
  if (TABLE_WINDOW_NAMES.every((name) => kept[name] === windows[name])) return settings
  const next = TABLE_WINDOW_NAMES.reduce((held, name) => withOptional(held, name, kept[name]), windows)
  return withOptional(settings, 'tableWindows', isEmptyRow(next) ? undefined : next)
}

// Spec: IMPS-738, OP-6, S-575
// Why: the panel holds four fields (IMPS-735), so a fifth zone kept would be a value no field can change.
/** @purity pure */
export function additionalTimeZonesKeptIn(settings: DocumentSettings): DocumentSettings {
  const zones = settings.additionalTimeZones
  if (zones === undefined || zones.length <= MOST_ADDITIONAL_TIME_ZONES) return settings
  return { ...settings, additionalTimeZones: zones.slice(0, MOST_ADDITIONAL_TIME_ZONES) }
}

/** @purity pure */
export function documentWithTableWindowsKept(document: Document): Document {
  const held = settingsOf(document)
  const settings = tableWindowsKeptIn(held, document.scheduleData)
  return settings === held ? document : { ...document, documentSettings: settings }
}

// Why: an unchanged write is no edit, so a repeated press adds no undo step (UN-20).
/** @purity pure */
function settingsPut(document: Document, held: DocumentSettings, next: DocumentSettings): EditResult {
  if (isSameValue(held, next)) return acceptedEdit(document)
  return acceptedEdit(withOptional(document, 'documentSettings', isEmptyRow(next) ? undefined : next))
}

/** @purity pure */
function isListOf(value: unknown, isOne: (one: unknown) => boolean): boolean {
  return Array.isArray(value) && value.every(isOne)
}

/** @purity pure */
function isAbsentOr(value: unknown, isOne: (one: unknown) => boolean): boolean {
  return value === undefined || isOne(value)
}

/** @purity pure */
function isAcceptedDay(value: unknown): value is string {
  return isCommandDay(value) && checkDay(value).ok
}

const SORT_DIRECTIONS: Readonly<Record<NonNullable<TaskTableWindow['columnSort']>['direction'], true>> = { ascending: true, descending: true }

// Spec: IMPS-2400, OP-6, ET-42, ET-43
/** @purity pure */
function isColumnFilter(value: unknown): boolean {
  if (typeof fieldOf(value, 'column') !== 'string') return false
  if (fieldOf(value, 'type') === 'dateRange') {
    const isText = /** @purity pure */ (one: unknown): boolean => typeof one === 'string'
    return isAbsentOr(fieldOf(value, 'firstDay'), isText) && isAbsentOr(fieldOf(value, 'lastDay'), isText)
  }
  const column = fieldOf(value, 'column')
  const choices: readonly string[] | null = column === 'diagnosisStatus' ? DIAGNOSIS_STATUSES : column === 'progressStatus' ? PROGRESS_STATUSES : null
  const isHiddenList = isAbsentOr(fieldOf(value, 'hiddenValues'), (one) =>
    isListOf(one, (text) => typeof text === 'string' && (choices === null || choices.includes(text))))
  return fieldOf(value, 'type') === 'values' && isHiddenList && typeof fieldOf(value, 'isBlankHidden') === 'boolean'
}

/** @purity pure */
function isColumnSort(value: unknown): boolean {
  const direction = fieldOf(value, 'direction')
  return typeof fieldOf(value, 'column') === 'string' && typeof direction === 'string' && Object.hasOwn(SORT_DIRECTIONS, direction)
}

/** @purity pure */
function isFlag(value: unknown): boolean {
  return typeof value === 'boolean'
}

/** @purity pure */
function isUidList(value: unknown): boolean {
  return isListOf(value, Number.isInteger)
}

// Spec: CM-112, AG-5, T-372
/** @purity pure */
function tableWindowFaultOf(name: TableWindowName, window: TableWindow): string | null {
  const row = window as Readonly<Record<string, unknown>>
  const keys = name === 'resourceListWindow' ? RESOURCE_WINDOW_KEYS : TASK_WINDOW_KEYS
  const foreign = keyOutsideOf(row, keys)
  if (foreign !== undefined) return `${name} holds no ${foreign}`
  const isFlags = isAbsentOr(row['isScheduleFilteredByChecks'], isFlag) && isAbsentOr(row['isUnassignedChecked'], isFlag)
  const isUids = isAbsentOr(row['checkedTaskUids'], isUidList) && isAbsentOr(row['checkedResourceUids'], isUidList)
  if (!isFlags || !isUids) return 'a check or a checked uid list is not of the shape grs-commands.schema.json gives'
  if (!isAbsentOr(row['columnFilters'], (one) => isListOf(one, isColumnFilter))) return 'a column filter is not of the shape grs-commands.schema.json gives'
  return isAbsentOr(row['columnSort'], isColumnSort) ? null : 'the column sort is not of the shape grs-commands.schema.json gives'
}

type SettingsEdit<K extends DocumentSettingsCommand['type']> = (
  document: Document,
  command: Extract<DocumentSettingsCommand, { readonly type: K }>,
  limits: SettingsLimits,
) => EditResult

// Spec: CM-112, FR-151, UN-20, IMPS-636, IMPS-1863, IMPS-1864
/** @purity pure */
const tableWindowEdited: SettingsEdit<'editTableWindow'> = (document, command) => {
  const name = command.tableWindow
  if (!Object.hasOwn(TABLE_WINDOW_RANKS, name)) return refusedEdit([reject('CM-112', 'FR-151', `not a table window: ${String(name)}`)])
  const settings = settingsOf(document)
  const written = editedRecord(tableWindowOf(settings, name) as TableWindow, command, TABLE_WINDOW_GROUPS[name], TABLE_WINDOW_CLEARS[name])
  if (!written.ok) return refusedEdit([unwrittenEditRefusal('CM-112', written)])
  const fault = tableWindowFaultOf(name, written.record)
  if (fault !== null) return refusedEdit([reject('CM-112', 'FR-151', fault)])
  const unusable = filterDayRefusals(written.record, tableWindowOf(settings, name))
  if (unusable.length > 0) return refusedEdit(unusable)
  const window = withoutEmptyLists(written.record, written.setPointers)
  const windows = withOptional(settings.tableWindows ?? {}, name, isEmptyRow(window) ? undefined : window)
  return settingsPut(document, settings, withOptional(settings, 'tableWindows', isEmptyRow(windows) ? undefined : windows))
}

// Spec: IV-14, CM-112, T-372, JDG-3261
/** @purity pure */
function filterDayRefusals(written: TableWindow, held: TableWindow): readonly Refusal[] {
  const heldDays = new Set(filterDaysOf(held))
  return filterDaysOf(written).flatMap(/** @purity pure */ (text) => {
    const checked = heldDays.has(text) ? null : isCommandDay(text) ? checkDay(text) : { ok: false, what: `is not a day: ${text}` }
    return checked === null || checked.ok ? [] : [reject('CM-112', 'IV-14', `columnFilters ${checked.what}`)]
  })
}

/** @purity pure */
function filterDaysOf(window: TableWindow): readonly string[] {
  const filters = fieldOf(window, 'columnFilters')
  if (!Array.isArray(filters)) return []
  const ranges = filters.filter(/** @purity pure */ (one) => fieldOf(one, 'type') === 'dateRange')
  return ranges.flatMap(/** @purity pure */ (one) => [fieldOf(one, 'firstDay'), fieldOf(one, 'lastDay')]).filter(/** @purity pure */ (one): one is string => typeof one === 'string')
}

// Spec: CM-111, CM-120, T-108
const SETTINGS_GROUPS = setGroupsOf<EditDocumentSettingsSet>()('/scheduleCanvasElements', '/delayDiagnosisSettings')
const VERTICAL_ZOOM_GROUPS = setGroupsOf<EditVerticalZoomSet>()('/verticalZoom')

interface SettingsContext {
  readonly settings: DocumentSettings
  readonly limits: SettingsLimits
  readonly taskGroupCount: number
}

type SettingsRule = (value: unknown, context: SettingsContext) => Refusal | null

/** @purity pure */
function ruleOf(row: string, isGood: (value: unknown) => boolean, what: string, command = 'CM-111'): SettingsRule {
  return (value) => (isGood(value) ? null : reject(command, row, `${what}: ${JSON.stringify(value)}`))
}

/** @purity pure */
function isOneOf(names: Readonly<Record<string, true>>): (value: unknown) => boolean {
  return (value) => typeof value === 'string' && Object.hasOwn(names, value)
}

type FontSizePreset = NonNullable<DocumentSettings['fontSizePreset']>

const FONT_SIZE_PRESETS: Readonly<Record<FontSizePreset, true>> = { small: true, medium: true, large: true }

const TASK_PLACEMENT_DIRECTIONS: Readonly<Record<NonNullable<DocumentSettings['taskPlacementDirection']>, true>> = {
  bottomToTop: true,
  topToBottom: true,
}

const MOST_ADDITIONAL_TIME_ZONES = 4
const UTC_OFFSET_IN_KEY = /[+-]\d{2}:\d{2}/

/** @purity pure */
function isStandardOffset(value: unknown): boolean {
  return typeof value === 'string' && isNonDaylightTimeZoneKey(standardTimeZoneKeyOf(value as StandardUtcOffset))
}

// Spec: IMPS-737
/** @purity pure */
function isViewTimeZone(value: unknown): boolean {
  if (fieldOf(value, 'type') === 'sameAsScheduleData') return Object.keys(value as object).length === 1
  return fieldOf(value, 'type') === 'fixed' && isStandardOffset(fieldOf(value, 'utcOffset'))
}

/** @purity pure */
function isAdditionalTimeZone(value: unknown): boolean {
  const utcOffset = fieldOf(value, 'utcOffset')
  const zoneNameType = fieldOf(value, 'zoneNameType')
  if (typeof utcOffset !== 'string' || (zoneNameType !== 'standard' && zoneNameType !== 'daylight')) return false
  return isTimeZoneKey(timeZoneKeyOf({ utcOffset, zoneNameType }))
}

/** @purity pure */
function isWholeAtLeast(least: number, most: number): (value: unknown) => boolean {
  return (value) => Number.isInteger(value) && (value as number) >= least && (value as number) <= most
}

/** @purity pure */
function isPercentBelowHundred(value: unknown): boolean {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value < 100
}

// Spec: S-630, S-631, S-77, S-176, S-177
/** @purity pure */
function isScrollPosition(value: unknown): boolean {
  if (fieldOf(value, 'type') === 'automatic') return Object.keys(value as object).length === 1
  const isPlace = isAcceptedDay(fieldOf(value, 'leftEdgeDay')) && typeof fieldOf(value, 'topEdgeTaskGroupId') === 'string'
  const isOffsets = isPercentBelowHundred(fieldOf(value, 'leftEdgeDayOffsetPercent')) && isPercentBelowHundred(fieldOf(value, 'topEdgeTaskGroupOffsetPercent'))
  return fieldOf(value, 'type') === 'fixed' && isPlace && isOffsets
}

// Spec: S-630, S-77, AV-4
/** @purity pure */
const scrollPositionRule: SettingsRule = (value) => {
  const day = fieldOf(value, 'leftEdgeDay')
  if (fieldOf(value, 'type') === 'fixed' && day !== undefined && !isAcceptedDay(day)) {
    return reject('CM-111', 'S-77', `not a day: ${JSON.stringify(day)}`)
  }
  return isScrollPosition(value) ? null : reject('CM-111', 'S-630', `not a scroll position of the shape the schema gives: ${JSON.stringify(value)}`)
}

// Spec: S-627, S-532, S-518, S-519, FX-1
// Trap: refused, never pulled to the first day; only a document read is settled that way (FX-1).
/** @purity pure */
const fitDayRangeRule: SettingsRule = (value) => {
  if (fieldOf(value, 'type') === 'automatic') return null
  const firstText = fieldOf(value, 'firstDay')
  const lastText = fieldOf(value, 'lastDay')
  const first = isAcceptedDay(firstText) ? dayOf(firstText) : null
  const last = isAcceptedDay(lastText) ? dayOf(lastText) : null
  if (fieldOf(value, 'type') !== 'fixed' || first === null || last === null) {
    return reject('CM-111', 'S-518', `not a fit day range of two days: ${JSON.stringify(value)}`)
  }
  return compareDays(last, first) < 0 ? reject('CM-111', 'FX-1', 'the fit day range finishes before it starts') : null
}

// Spec: CM-111, S-79, IMPS-1780, IMPS-1781, IMPS-1782, IMPS-1783
// Trap: test as !(w > 0), not w <= 0 (NaN fails both); the limit is measured off the DRAWN regions.
/** @purity pure */
const panelWidthRule: SettingsRule = (value, { settings, limits, taskGroupCount }) => {
  const width = value as number
  if (!(width > 0)) return reject('CM-111', 'FR-052', 'the task group panel must be wider than zero')
  // Why: the panel is drawn at the larger of the stored width and both floors (S-79 and the head run, IMPS-1253), so judge that width (DFC-1058).
  const drawnWidth = drawnTaskGroupPanelWidthOf({ ...settings, taskGroupPanelWidthPx: width }, taskGroupCount)
  const taskGroupLanes = limits.taskGroupLanesWidthWithoutTaskGroupPanel - drawnWidth
  return taskGroupLanes > 0 ? null : reject('CM-111', 'FR-052', 'the width would leave the Task Group Lanes at or below zero')
}

// Spec: CM-111, FR-156, AV-22, SCN-508
// Why: neither the schema nor a tool description lists the time zones, so the refusal is where an AI learns them.
/** @purity pure */
const additionalTimeZonesRule: SettingsRule = (value) => {
  if (Array.isArray(value) && value.length > MOST_ADDITIONAL_TIME_ZONES) {
    return reject('CM-111', 'FR-156', `additionalTimeZones takes at most ${MOST_ADDITIONAL_TIME_ZONES} time zones`)
  }
  if (isListOf(value, isAdditionalTimeZone)) return null
  const offered = TIME_ZONE_ROWS.map((row) => `${UTC_OFFSET_IN_KEY.exec(row.key)?.[0]} ${row.isDaylight ? 'daylight' : 'standard'}`).join(', ')
  return reject('CM-111', 'FR-156', `additionalTimeZones holds a time zone that GRS does not offer. The time zones that GRS offers: ${offered}`)
}

// Spec: IMPS-577, S-487, S-674, S-675
/** @purity pure */
function isProgressGapTolerance(value: unknown): boolean {
  const isWhole = isWholeAtLeast(0, Infinity)
  return isWhole(fieldOf(value, 'workingDays')) && isWhole(fieldOf(value, 'minutes'))
}

// Spec: CM-111, FR-016, FR-039, FR-156, S-487, S-629, IMPS-577
const SETTINGS_RULES: Readonly<Partial<Record<string, SettingsRule>>> = {
  '/displayScaleRatio': ruleOf('S-234', (value) => DISPLAY_SCALE_STEPS.includes(value as DisplayScaleRatio), 'not a display scale ratio'),
  '/fontSizePreset': ruleOf('S-70', isOneOf(FONT_SIZE_PRESETS), 'not a font size preset'),
  '/themeHue': ruleOf('S-73', isThemeHue, 'not a theme hue name'),
  '/taskPlacementDirection': ruleOf('S-58', isOneOf(TASK_PLACEMENT_DIRECTIONS), 'not a task placement direction'),
  '/viewTimeZone': ruleOf('FR-156', isViewTimeZone, 'not a view time zone of a standard-time offset'),
  '/additionalTimeZones': additionalTimeZonesRule,
  '/dayWidthPx': ruleOf('FR-016', Number.isFinite, 'zoom must be a finite number'),
  '/taskGroupPanelWidthPx': panelWidthRule,
  '/fitDayRange': fitDayRangeRule,
  '/scrollPosition': scrollPositionRule,
  '/delayDiagnosisSettings/parentChildTaskProgressGapTolerance': ruleOf('S-487', isProgressGapTolerance, 'workingDays and minutes must both be integers of 0 or more'),
}

const VERTICAL_ZOOM_RULES: Readonly<Partial<Record<string, SettingsRule>>> = {
  '/verticalZoom/ratio': ruleOf('FR-016', Number.isFinite, 'zoom must be a finite number', 'CM-120'),
  '/verticalZoom/automaticallyShownDepth': ruleOf('S-629', isWholeAtLeast(1, SETTINGS_CONSTANTS.maxGroupDepth), 'not a depth of the task group tree', 'CM-120'),
}

/** @purity pure */
function leafOf(row: object, pointer: string): unknown {
  return pointer.split('/').slice(1).reduce<unknown>((at, key) => fieldOf(at, key), row)
}

const ZOOM_KEYS: Readonly<Record<string, string>> = { dayWidthPx: '/dayWidthPx', 'verticalZoom.ratio': '/verticalZoom/ratio' }

// Spec: FR-016, S-75, S-76, IV-16, IMPS-1458
// Why: a written zoom is clamped into the bounds of table T-206 (the entity's), never refused: a wheel past an end stops there.
/** @purity pure */
function zoomClamped(settings: DocumentSettings, pointers: readonly string[], groups: readonly string[]): DocumentSettings {
  const moved = clampedSettings(settings).clamped.filter((one) => pointers.includes(ZOOM_KEYS[one.key] ?? ''))
  return moved.reduce(/** @purity semi-pure-immutable */ (held, one) => {
    const set = one.key.split('.').reduceRight<unknown>((inner, key) => ({ [key]: inner }), one.now) as object
    const written = editedRecord(held, { set }, groups, [])
    return written.ok ? written.record : held
  }, settings)
}

interface SettingsWriting {
  readonly row: string
  readonly groups: readonly string[]
  readonly clears: readonly string[]
  readonly rules: Readonly<Partial<Record<string, SettingsRule>>>
}

const DOCUMENT_SETTINGS_WRITING: SettingsWriting = { row: 'CM-111', groups: SETTINGS_GROUPS, clears: EDIT_DOCUMENT_SETTINGS_CLEARS, rules: SETTINGS_RULES }
const VERTICAL_ZOOM_WRITING: SettingsWriting = { row: 'CM-120', groups: VERTICAL_ZOOM_GROUPS, clears: EDIT_VERTICAL_ZOOM_CLEARS, rules: VERTICAL_ZOOM_RULES }

// Spec: CM-111, CM-120, T-108, UN-20
/** @purity pure */
function settingsWritten(
  document: Document,
  command: SetAndClear<object, string>,
  limits: SettingsLimits,
  writing: SettingsWriting,
): EditResult {
  const held = settingsOf(document)
  const written = editedRecord(held, command, writing.groups, writing.clears)
  if (!written.ok) return refusedEdit([unwrittenEditRefusal(writing.row, written)])
  const context: SettingsContext = { settings: written.record, limits, taskGroupCount: (document.scheduleData.taskGroups ?? []).length }
  const refusals = written.setPointers.flatMap(/** @purity semi-pure-immutable */ (pointer) => {
    const refusal = writing.rules[pointer]?.(leafOf(written.record, pointer), context) ?? null
    return refusal === null ? [] : [refusal]
  })
  if (refusals.length > 0) return refusedEdit(refusals)
  return settingsPut(document, held, zoomClamped(withoutEmptyLists(written.record, written.setPointers), written.setPointers, writing.groups))
}

// Spec: CM-111, T-108, UN-20
/** @purity pure */
const settingsEdited: SettingsEdit<'editDocumentSettings'> = (document, command, limits) =>
  settingsWritten(document, command, limits, DOCUMENT_SETTINGS_WRITING)

// Spec: CM-120, ZE-12, T-108
/** @purity pure */
const verticalZoomEdited: SettingsEdit<'editVerticalZoom'> = (document, command, limits) =>
  settingsWritten(document, command, limits, VERTICAL_ZOOM_WRITING)

// Spec: CM-68, IMPS-780, IMPS-794
/** @purity pure */
const pinEdited: SettingsEdit<'pinTaskGroup'> = (document, command) => {
  const settings = settingsOf(document)
  const held = pinnedTaskGroupIdsOf(settings)
  if (held.includes(command.taskGroupId)) return acceptedEdit(document)
  if (held.length >= SETTINGS_CONSTANTS.pinnedTaskGroupMax) {
    return refusedEdit([reject('CM-68', 'FR-098', `already holding ${SETTINGS_CONSTANTS.pinnedTaskGroupMax} pinned task groups`)])
  }
  return settingsPut(document, settings, { ...settings, pinnedTaskGroupIds: [...held, command.taskGroupId] })
}

// Spec: CM-69, JDG-3309
/** @purity pure */
const unpinEdited: SettingsEdit<'unpinTaskGroup'> = (document, command) => {
  const settings = settingsOf(document)
  const rest = pinnedTaskGroupIdsOf(settings).filter((one: TaskGroup['id']) => one !== command.taskGroupId)
  return settingsPut(document, settings, withOptional(settings, 'pinnedTaskGroupIds', rest.length === 0 ? undefined : rest))
}

// Spec: CM-102, FR-055
// Why: the Agent API puts the page's own fit in place of CM-102; reaching here, no page has drawn a screen to count from.
/** @purity pure */
const fitRefused: SettingsEdit<'zoomToFit'> = () =>
  refusedEdit([reject('CM-102', 'FR-055', 'the page has not drawn its screen yet, so it cannot count the fit')])

// Spec: CM-117, CM-118, CM-119, ZE-12
/** @purity pure */
function verticalZoomRefused(row: 'CM-117' | 'CM-118' | 'CM-119'): EditResult {
  return refusedEdit([reject(row, 'ZE-12', 'the page has not drawn its screen yet, so it cannot count the vertical zoom')])
}

const SETTINGS_EDITS: { readonly [K in DocumentSettingsCommand['type']]: SettingsEdit<K> } = {
  editDocumentSettings: settingsEdited,
  editTableWindow: tableWindowEdited,
  pinTaskGroup: pinEdited,
  unpinTaskGroup: unpinEdited,
  zoomToFit: fitRefused,
  verticalZoomIn: () => verticalZoomRefused('CM-117'),
  verticalZoomOut: () => verticalZoomRefused('CM-118'),
  verticalZoomTo: () => verticalZoomRefused('CM-119'),
  editVerticalZoom: verticalZoomEdited,
}

// Spec: T-108, FR-063, IMPS-1942, IMPS-1944, IMPS-1203, IMPS-1251
/** @purity pure */
export function editDocumentSettings(document: Document, command: DocumentSettingsCommand, limits: SettingsLimits): EditResult {
  const run = SETTINGS_EDITS[command.type] as (held: Document, one: DocumentSettingsCommand, within: SettingsLimits) => EditResult
  return run(document, command, limits)
}

export type BaseChangeWay = 'keepGlobalTime' | 'keepLocalTime'

export interface BaseTimeZones {
  readonly scheduleDataTimeZone: string
  readonly viewTimeZone: string | null
}

// Spec: IMPS-741
/** @purity pure */
export function baseTimeZonesAfterChange(held: BaseTimeZones, chosenRegion: string, chosenWay: BaseChangeWay): BaseTimeZones {
  if (chosenWay === 'keepLocalTime') return { scheduleDataTimeZone: chosenRegion, viewTimeZone: null }
  return { ...held, viewTimeZone: chosenRegion === held.scheduleDataTimeZone ? null : chosenRegion }
}

// Why: a key that is no standard-time key goes on as it is, so the command's own rule refuses it (CM-94, CM-111).
/** @purity pure */
function offsetOfKey(key: string): StandardUtcOffset {
  return utcOffsetOfKey(key) ?? (key as StandardUtcOffset)
}

// Spec: FR-156, FO-14, CM-94, CM-111, UN-13, IMPS-744
// Why: one list written at once, so one undo takes it back (UN-13); held.viewTimeZone is the stored S-574.
/** @purity pure */
export function baseChangeCommandsOf(
  held: BaseTimeZones,
  chosenRegion: string,
  chosenWay: BaseChangeWay,
): readonly (ProjectCommand | DocumentSettingsCommand)[] {
  const after = baseTimeZonesAfterChange(held, chosenRegion, chosenWay)
  const view = after.viewTimeZone
  const data: readonly ProjectCommand[] = after.scheduleDataTimeZone === held.scheduleDataTimeZone
    ? []
    : [{ type: 'setScheduleDataTimeZone', scheduleDataTimeZone: { utcOffset: offsetOfKey(after.scheduleDataTimeZone) } }]
  if (view === held.viewTimeZone) return data
  const viewTimeZone = view === null ? { type: 'sameAsScheduleData' as const } : { type: 'fixed' as const, utcOffset: offsetOfKey(view) }
  return [...data, { type: 'editDocumentSettings', set: { viewTimeZone } }]
}

// <generated -- do not edit by hand>
// Single source of truth:
//   docs/spec/_assets/tbl-glossary.md (table T-109)
//   docs/spec/_source/settings.json (table T-202)
// Rebuild: npm run gen   ||   npm run gen:check fails on drift.
// Spec: T-109, T-202, FR-049
export type VisibleElement =
  | 'scheduleCanvasElements.isBaselineOutlineVisible'
  | 'scheduleCanvasElements.isPlanBarVisible'
  | 'scheduleCanvasElements.isActualBarVisible'
  | 'scheduleCanvasElements.isProgressLineVisible'
  | 'scheduleCanvasElements.isProgressStatusMarkVisible'
  | 'scheduleCanvasElements.isDateGridLinesVisible'
  | 'scheduleCanvasElements.isTaskGroupGridLinesVisible'
  | 'scheduleCanvasElements.isAssigneeLabelVisible'
  | 'scheduleCanvasElements.isActualToPlannedDurationLabelVisible'
  | 'scheduleCanvasElements.isDependencyLineVisible'
  | 'scheduleCanvasElements.isPlanDatesVisible'
// </generated>
