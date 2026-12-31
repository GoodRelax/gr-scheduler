// File: ScreenRenderer: the Properties Panel's read-only fields: the current values of the screen, the canvas and the table windows as text, group by group.
// @unit      UF-266   (docs/spec/05-07-design.md, table T-075)
// @component ScreenRenderer, layer Adapter (table T-062)
// @purity    pure

import type { DocumentSettings, TableWindows } from '../../entity/document-model/document-settings/document-settings'
import { taskGroupNameOf, type ScheduleData } from '../../entity/document-model/schedule/schedule'
import { type DisplayLanguage, type PropertyField, type PropertyFieldGroup, settingDefaultOf } from './screen-renderer'
import { storedColumnOf } from './search-table-filters'
import { dateText } from './table-window'
import displayWords from './display-words.json'
import iconRoster from './icon-roster.json'
import {
  NO_ENTRY_WORDS,
  COUNT_SLOT,
  MINUTES_PER_ELAPSED_DAY,
  MINUTES_PER_HOUR,
  settingsWordOf,
  settingsNamed,
  partNamed,
  valueAt,
} from './properties-panel'

const READ_ONLY_WORDS = new Map(displayWords.readOnlySettings.map((entry) => [entry.part, entry.text]))

const SURFACE_WORDS = new Map(displayWords.surfaces.map((entry) => [entry.name, entry.heading]))

const TABLE_COLUMN_WORDS = new Map(
  [...displayWords.searchColumns, ...displayWords.resourceListColumns, ...displayWords.delayReportColumns].map((entry) => [entry.specTableRowId, entry.text]),
)

// Spec: IMPS-111
/** @purity pure */
export function readOnlyWord(part: string, language: DisplayLanguage): string {
  return READ_ONLY_WORDS.get(part)?.[language] ?? NO_ENTRY_WORDS
}

type ReadOnlyShape =
  | 'visible'
  | 'overlaid'
  | 'monochrome'
  | 'filter'
  | 'percent'
  | 'dayWidth'
  | 'leftEdge'
  | 'topEdge'
  | 'count'
  | 'columns'
  | 'stack'
  | 'sort'

// Why: every dotted path into the generated DocumentSettings, so a read-only row reads only a key the beta schema holds.
// Trap: it distributes over a union (scrollPosition's two shapes) and stops at an array, which T-380 shows as a count.
type SettingPathOf<T> = T extends readonly unknown[]
  ? never
  : T extends object
    ? {
        [K in keyof T & string]-?: K | (NonNullable<T[K]> extends readonly unknown[] ? never : NonNullable<T[K]> extends object ? `${K}.${SettingPathOf<NonNullable<T[K]>>}` : never)
      }[keyof T & string]
    : never

type SettingPath = SettingPathOf<DocumentSettings>

// Why: `readAt` is T-380's key (the stored beta path); `key` is the dictionary key that names the row and gives its id.
interface ReadOnlyRow {
  readonly key: string
  readonly readAt: SettingPath
  readonly shape: ReadOnlyShape
  readonly namePart?: string
  readonly columns?: readonly string[]
}

interface ReadOnlyGroupRows {
  readonly group: string
  readonly section?: string
  readonly rows: readonly ReadOnlyRow[]
}

/** @purity pure */
function shaped(shape: ReadOnlyShape): (key: string, readAt: SettingPath) => ReadOnlyRow {
  return (key, readAt) => ({ key, readAt, shape })
}

const visibleRow = shaped('visible')

const CANVAS = 'scheduleCanvasElements'

type TableWindowName = keyof TableWindows

// Why: the keys every table window holds, read off the generated TableWindows type (T-380 RN-6..RN-8).
// Trap: keyof a union is only the shared keys; a window's own key (checkedTaskUids) comes in with its whole path.
type SharedTableWindowKey = keyof NonNullable<TableWindows[TableWindowName]> & string

type TableViewRow = Required<Pick<ReadOnlyRow, 'namePart'>> & ReadOnlyRow

// Why: a stored columnSort names its column by the stored name, which two tables may share (resourceNames),
// so the sort row looks the name up among its own table's columns only (T-380 RN-6: that table's heading word).
const TABLE_WINDOW_COLUMNS: Readonly<Record<TableWindowName, readonly string[]>> = {
  searchWindow: displayWords.searchColumns.map((entry) => entry.specTableRowId),
  resourceListWindow: displayWords.resourceListColumns.map((entry) => entry.specTableRowId),
  delayDiagnosisReportWindow: displayWords.delayReportColumns.map((entry) => entry.specTableRowId),
}

/** @purity pure */
function sharedRow(key: string, readAt: SharedTableWindowKey, shape: ReadOnlyShape, namePart: string) {
  return (tableWindow: TableWindowName): TableViewRow => ({
    key,
    readAt: `tableWindows.${tableWindow}.${readAt}`,
    shape,
    namePart,
    columns: TABLE_WINDOW_COLUMNS[tableWindow],
  })
}

// Spec: T-380, RN-6, RN-7, RN-8
// Why: `key` keeps the row id the panel has always carried (tableViews.<table>.<key>); the value is read at T-380's path.
/** @purity pure */
function tableViewRows(table: string, tableWindow: TableWindowName, own: readonly TableViewRow[]): readonly ReadOnlyRow[] {
  const [checked, ...extra] = own
  const rows = [
    sharedRow('isScheduleFilterApplied', 'isScheduleFilteredByChecks', 'filter', 'scheduleFilter')(tableWindow),
    ...(checked === undefined ? [] : [checked]),
    ...extra,
    sharedRow('columnFilters', 'columnFilters', 'columns', 'columnFilters')(tableWindow),
    sharedRow('sort', 'columnSort', 'sort', 'sortOrder')(tableWindow),
  ]
  return rows.map((row) => ({ ...row, key: `tableViews.${table}.${row.key}` }))
}

/** @purity pure */
function shownTasks(tableWindow: 'searchWindow' | 'delayDiagnosisReportWindow'): TableViewRow {
  return { key: 'shownTaskUids', readAt: `tableWindows.${tableWindow}.checkedTaskUids`, shape: 'count', namePart: 'shownTasks' }
}

// Spec: T-380, IMPS-117
const READ_ONLY_GROUPS: readonly ReadOnlyGroupRows[] = [
  {
    group: 'groupShowHide',
    rows: [
      visibleRow('isPlanVisible', `${CANVAS}.isPlanBarVisible`),
      visibleRow('isActualVisible', `${CANVAS}.isActualBarVisible`),
      visibleRow('isProgressMarkerVisible', `${CANVAS}.isProgressStatusMarkVisible`),
      visibleRow('isDependencyVisible', `${CANVAS}.isDependencyLineVisible`),
      visibleRow('isProgressLineVisible', `${CANVAS}.isProgressLineVisible`),
      shaped('overlaid')('isBaselineVisible', `${CANVAS}.isBaselineOutlineVisible`),
    ],
  },
  {
    group: 'groupLabels',
    rows: [
      visibleRow('isAssigneeVisible', `${CANVAS}.isAssigneeLabelVisible`),
      visibleRow('isActualToPlannedDurationLabelVisible', `${CANVAS}.isActualToPlannedDurationLabelVisible`),
      visibleRow('isPlanDatesVisible', `${CANVAS}.isPlanDatesVisible`),
    ],
  },
  {
    group: 'groupView',
    rows: [
      shaped('dayWidth')('zoomX', 'dayWidthPx'),
      shaped('percent')('zoomY', 'verticalZoom.ratio'),
      // Why: one row each, the date with its place in the day and the task group with its place in it (JDG-2469).
      { key: 'leftEdgeDay', readAt: 'scrollPosition.leftEdgeDay', shape: 'leftEdge', namePart: 'viewLeftEdge' },
      { key: 'topEdgeTaskGroupId', readAt: 'scrollPosition.topEdgeTaskGroupId', shape: 'topEdge', namePart: 'viewTopEdge' },
      shaped('count')('pinnedTaskGroupIds', 'pinnedTaskGroupIds'),
    ],
  },
  {
    group: 'groupGridLinesAndColor',
    rows: [
      visibleRow('isDateGridLinesVisible', `${CANVAS}.isDateGridLinesVisible`),
      visibleRow('isGroupGridLinesVisible', `${CANVAS}.isTaskGroupGridLinesVisible`),
      shaped('monochrome')('isThemeMonochrome', 'isThemeMonochrome'),
    ],
  },
  // Why: the ruler's font size and band height are derived from the font size step, not stored (JDG-3294),
  // so RN-5 keeps only the stack direction; a row read from an absent key would print NaN.
  { group: 'groupRulerAndStack', rows: [shaped('stack')('stackDirection', 'taskPlacementDirection')] },
  { group: 'groupTableViews', section: 'Search Window', rows: tableViewRows('searchWindow', 'searchWindow', [shownTasks('searchWindow')]) },
  {
    group: 'groupTableViews',
    section: iconRoster.uiPartNames['U-49'],
    rows: tableViewRows('resourceList', 'resourceListWindow', [
      { key: 'shownResourceUids', readAt: 'tableWindows.resourceListWindow.checkedResourceUids', shape: 'count', namePart: 'shownResources' },
      { key: 'isUnassignedShown', readAt: 'tableWindows.resourceListWindow.isUnassignedChecked', shape: 'visible', namePart: 'unassignedRow' },
    ]),
  },
  {
    group: 'groupTableViews',
    section: 'Delay Diagnosis Report',
    rows: tableViewRows('delayDiagnosisReport', 'delayDiagnosisReportWindow', [shownTasks('delayDiagnosisReportWindow')]),
  },
]

const PERCENT_SCALE = 100

const PIXEL_DECIMALS_SCALE = 100

const PERCENT_SLOT = '{percent}'

const NAME_OF_GROUP_SLOT = '{name}'

const COLUMN_SLOT = '{column}'

const CLOCK_DIGITS = 2

/** @purity pure */
function counted(part: string, n: number, language: DisplayLanguage): string {
  return readOnlyWord(part, language).replace(COUNT_SLOT, String(n))
}

/** @purity pure */
function percentText(ratio: number, language: DisplayLanguage): string {
  return counted('percent', Math.round(ratio * PERCENT_SCALE), language)
}

/** @purity pure */
function clockOfDay(ratio: number): string {
  const minutes = Math.round(ratio * MINUTES_PER_ELAPSED_DAY)
  const pad = (n: number): string => String(n).padStart(CLOCK_DIGITS, '0')
  return `${pad(Math.floor(minutes / MINUTES_PER_HOUR))}:${pad(minutes % MINUTES_PER_HOUR)}`
}

/** @purity pure */
function lengthOf(value: unknown): number {
  return Array.isArray(value) ? value.length : 0
}

/** @purity pure */
function sortText(value: unknown, columns: readonly string[], language: DisplayLanguage): string {
  if (value === null || typeof value !== 'object') return readOnlyWord('defaultOrder', language)
  const sort = value as { readonly column: string; readonly direction: string }
  const row = columns.find((one) => storedColumnOf(one) === sort.column) ?? sort.column
  const column = TABLE_COLUMN_WORDS.get(row)?.[language] ?? sort.column
  return readOnlyWord(sort.direction === 'descending' ? 'sortDescending' : 'sortAscending', language).replace(COLUMN_SLOT, column)
}

type ReadOnlyFormat = (value: unknown, schedule: ScheduleData, language: DisplayLanguage, settings: DocumentSettings, row: ReadOnlyRow) => string

// Spec: IMPS-118
/** @purity pure */
function leftEdgeText(settings: DocumentSettings, language: DisplayLanguage): string {
  const held = settings.scrollPosition
  if (held?.type !== 'fixed') return readOnlyWord('notSet', language)
  return `${dateText(held.leftEdgeDay)} ${clockOfDay(held.leftEdgeDayOffsetPercent / PERCENT_SCALE)}`
}

// Spec: IMPS-118
/** @purity pure */
function topEdgeText(settings: DocumentSettings, schedule: ScheduleData, language: DisplayLanguage): string {
  const held = settings.scrollPosition
  const group = held?.type === 'fixed' ? (schedule.taskGroups ?? []).find((one) => one.id === held.topEdgeTaskGroupId) : undefined
  if (group === undefined || held?.type !== 'fixed') return readOnlyWord('notSetFromTop', language)
  return readOnlyWord('groupFromTop', language)
    .replace(NAME_OF_GROUP_SLOT, () => taskGroupNameOf(schedule, group.id))
    .replace(PERCENT_SLOT, percentText(held.topEdgeTaskGroupOffsetPercent / PERCENT_SCALE, language))
}

/** @purity pure */
function either(onTrue: string, onFalse: string): ReadOnlyFormat {
  return (value, _schedule, language) => readOnlyWord(value === true ? onTrue : onFalse, language)
}

// Why: an empty list shows 0 in the row's own count word, so the row says what it counts (JDG-4925).
/** @purity pure */
function countOf(part: string): ReadOnlyFormat {
  return (value, _schedule, language) => counted(part, lengthOf(value), language)
}

// Why: one formatter per value shape, so no stored spelling (true, auto, a ratio, a T00:00:00) reaches the row.
const READ_ONLY_FORMATS: Readonly<Record<ReadOnlyShape, ReadOnlyFormat>> = {
  visible: either('shown', 'hidden'),
  overlaid: either('overlaid', 'notOverlaid'),
  monochrome: either('monochrome', 'color'),
  filter: either('filterOn', 'filterOff'),
  percent: (value, _schedule, language) => percentText(Number(value), language),
  // Why: T-380 RN-3 shows dayWidthPx itself in px to two decimals, not a ratio (JDG-3707, JDG-3292); Zoom to Fit leaves many more.
  dayWidth: (value, _schedule, language) => counted('pixels', Math.round(Number(value ?? settingDefaultOf<number>('dayWidthPx')) * PIXEL_DECIMALS_SCALE) / PIXEL_DECIMALS_SCALE, language),
  leftEdge: (_value, _schedule, language, settings) => leftEdgeText(settings, language),
  topEdge: (_value, schedule, language, settings) => topEdgeText(settings, schedule, language),
  count: countOf('itemCount'),
  columns: (value, schedule, language, settings, row) =>
    countOf(lengthOf(value) === 1 ? 'columnCountOne' : 'columnCount')(value, schedule, language, settings, row),
  stack: (value, _schedule, language) => readOnlyWord(value === 'topToBottom' ? 'stackDown' : 'stackUp', language),
  sort: (value, _schedule, language, _settings, row) => sortText(value, row.columns ?? [], language),
}

// Spec: IMPS-106, IMPS-111, IMPS-112, IMPS-113, IMPS-114, IMPS-115, IMPS-116, IMPS-98, IMPS-99
/** @purity pure */
export function readOnlySettingsFields(settings: DocumentSettings, schedule: ScheduleData, language: DisplayLanguage): readonly PropertyField[] {
  return READ_ONLY_GROUPS.flatMap(/** @purity semi-pure-immutable */ (group) => {
    const section = group.section === undefined ? {} : { section: SURFACE_WORDS.get(group.section)?.[language] ?? group.section }
    const readOnlyGroup: PropertyFieldGroup = { key: group.group, name: readOnlyWord(group.group, language), ...section }
    return group.rows.map((row) => ({
      row: settingsWordOf(row.key)?.specTableRowId ?? row.key,
      ...(row.namePart === undefined ? settingsNamed(row.key, language) : partNamed(displayWords.readOnlySettings, row.namePart, language)),
      text: READ_ONLY_FORMATS[row.shape](valueAt(settings, row.readAt), schedule, language, settings, row),
      isEditable: false,
      controls: [],
      readOnlyGroup,
    }))
  })
}
