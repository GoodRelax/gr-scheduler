// File: ScreenRenderer: Builds the Resource List window for one frame: the title row, the row of choice entries and the table of T-371.
// @unit      UF-199   (docs/spec/05-07-design.md, table T-075)
// @component ScreenRenderer, layer Adapter (table T-062)
// @purity    pure

import { isSearchWordFound, searchRowsOf, type ScheduleData } from '../../entity/document-model/schedule/schedule'
import type { ScreenRect } from '../../entity/layout-engine/screen-regions/screen-regions'
import type { DocumentSettings } from '../../entity/document-model/document-settings/document-settings'
import {
  emptySearchWindowSession,
  tableViewOf,
  type ScreenSession,
  type TableView,
} from '../../use-case/advance-screen-session/advance-screen-session'
import displayWords from './display-words.json'
import iconRoster from './icon-roster.json'
import type { CommandItem, DisplayLanguage, IconId } from './screen-renderer'
import { displayLanguageOf } from './screen-renderer'
import type { SearchWindowView } from './search-window'
import {
  BLANK_SEARCH_VALUE,
  HIDE_VALUE,
  SHOW_VALUE,
  columnHeadingsOf,
  filteredRowsIn,
  shownSortIn,
  tableColumnValues,
  type SearchColumnHeading,
  type TableColumns,
  type TableRowCells,
} from './search-table-filters'
import {
  UNASSIGNED_ROW_KEY,
  clearEntryOf,
  entryOf,
  isRowShown,
  scheduleFilterEntryOf,
  scheduleFilterRefusalsOf,
  tableAfterFilterChange,
  tableAfterShownChange,
  tableWithFilterClosed,
  visibilityHeadingOf,
  visibilityLabelOf,
  windowAfterEntry,
  windowColumnsViewOf,
  windowTitleEntriesOf,
  windowWithColumnWidth,
  wordOf,
  scheduleFilterReadinessOf,
  type ScheduleFilterReadiness,
  tableWithViewsCleared,
  type SearchFilterChange,
  type TableLook,
  type TableWindowState,
  type VisibilityKey,
  type WindowStep,
  type WindowTable,
} from './table-window'
import { iconLabel } from './tooltips'
import { windowPlaceInRange } from './window-box'

const RESOURCE_LIST = iconRoster.uiPartNames['U-49']

const TEXT_SIZE_ENTRY: IconId = 'IC-127'
const CHOOSE_ALL_ENTRY: IconId = 'IC-63'
const CLEAR_CHOSEN_ENTRY: IconId = 'IC-64'
const CHOOSE_UNREFERENCED_ENTRY: IconId = 'IC-65'
const DELETE_ENTRY: IconId = 'IC-66'
const CHOSEN_ENTRY: IconId = 'IC-67'
const UNCHOSEN_ENTRY: IconId = 'IC-68'

const CHOICE_ENTRIES: readonly IconId[] = [CHOOSE_ALL_ENTRY, CLEAR_CHOSEN_ENTRY, CHOOSE_UNREFERENCED_ENTRY, DELETE_ENTRY]

export const RESOURCE_LIST_COLUMNS: readonly string[] = displayWords.resourceListColumns.map((entry) => entry.specTableRowId)

const VISIBILITY_COLUMN = 'RQ-1'
const NAME_COLUMN = 'RQ-2'
const CHOSEN_COLUMN = 'RQ-3'
const COUNT_COLUMN = 'RQ-4'
const TASKS_COLUMN = 'RQ-5'

const FIXED_COLUMN_COUNT = RESOURCE_LIST_COLUMNS.indexOf(NAME_COLUMN) + 1

const MEASURED_COLUMNS: readonly string[] = [CHOSEN_COLUMN, COUNT_COLUMN]

const CHOSEN_VALUE = 'chosen'
const UNCHOSEN_VALUE = 'unchosen'

const COLUMNS_ONLY_LANGUAGE: DisplayLanguage = 'en'

type LanguageWord = { readonly [L in DisplayLanguage]: string }

const HEADING = displayWords.surfaces.find((entry) => entry.name === RESOURCE_LIST)?.heading
const COLUMN_WORDS: ReadonlyMap<string, LanguageWord> = new Map(displayWords.resourceListColumns.map((entry) => [entry.specTableRowId, entry.text]))
const LIST_WORDS: ReadonlyMap<string, LanguageWord> = new Map(displayWords.resourceList.map((entry) => [entry.part, entry.text]))
const PANEL_WORDS: ReadonlyMap<string, LanguageWord> = new Map(displayWords.searchWindow.map((entry) => [entry.part, entry.text]))

export const OPENED_RESOURCE_LIST: TableWindowState = {
  shown: 'normal',
  panel: emptySearchWindowSession,
  isInFront: true,
}

// Why: chosenEntry (IC-67 or IC-68 in the RQ-3 cell) is null on the (Unassigned) row, which is never chosen (RO-5).
export interface ResourceListRowView {
  readonly key: VisibilityKey
  readonly cells: readonly string[]
  readonly isShown: boolean
  readonly chosenEntry: CommandItem | null
}

export interface ResourceListView extends Omit<SearchWindowView, 'table' | 'rows' | 'jumpAt' | 'glyphAt'> {
  readonly isInFront: boolean
  readonly choiceEntries: readonly CommandItem[]
  readonly rows: readonly ResourceListRowView[]
  readonly chosenAt: number
}

// Why: one line of the table before its filters: the raw values the filters read beside the cells drawn.
interface ResourceLine {
  readonly key: VisibilityKey
  readonly nameValue: string
  readonly taskNameValues: readonly string[]
  readonly isChosen: boolean | null
  readonly isReferenced: boolean
  readonly cells: readonly string[]
}

interface LinesInput {
  readonly schedule: ScheduleData
  readonly chosenResourceUids: readonly number[]
  readonly language: DisplayLanguage
}

// Spec: RQ-2
/** @purity pure */
function nameText(name: string, language: DisplayLanguage): string {
  return name === '' ? wordOf(PANEL_WORDS.get('noName'), language) : name
}

// Spec: RQ-5
// Why: task uids in the task group tree's order, then Task.start, then Task.uid -- the search table's order (RQ-5).
/** @purity pure */
function tasksOfEachResource(schedule: ScheduleData): { readonly byResource: ReadonlyMap<number, readonly number[]>; readonly unassigned: readonly number[] } {
  const resources = resourceUidsOf(schedule)
  const resourcesOfTask = new Map<number, number[]>()
  for (const assignment of schedule.assignments ?? []) {
    if (assignment.taskUid === undefined || assignment.resourceUid === undefined || !resources.has(assignment.resourceUid)) continue
    resourcesOfTask.set(assignment.taskUid, [...(resourcesOfTask.get(assignment.taskUid) ?? []), assignment.resourceUid])
  }
  const byResource = new Map<number, number[]>()
  const unassigned: number[] = []
  for (const row of searchRowsOf(schedule, '').taskRows) {
    const held = resourcesOfTask.get(row.taskUid)
    if (held === undefined) unassigned.push(row.taskUid)
    for (const resourceUid of new Set(held ?? [])) byResource.set(resourceUid, [...(byResource.get(resourceUid) ?? []), row.taskUid])
  }
  return { byResource, unassigned }
}

/** @purity pure */
function resourceUidsOf(schedule: ScheduleData): ReadonlySet<number> {
  return new Set((schedule.resources ?? []).map((resource) => resource.uid))
}

// Trap: join on resourceUid, never the name, or a referenced twin hides an unreferenced one.
/** @purity pure */
function referencedResourcesOf(schedule: ScheduleData): ReadonlySet<number> {
  return new Set((schedule.assignments ?? []).map((seat) => seat.resourceUid).filter((uid): uid is number => uid !== undefined))
}

// Spec: IMPS-281, IMPS-284, RQ-4, RQ-5
/** @purity pure */
function lineOf(key: VisibilityKey, name: string, taskUids: readonly number[], facts: { readonly isChosen: boolean | null; readonly isReferenced: boolean }, input: LinesInput, namesByUid: ReadonlyMap<number, string>): ResourceLine {
  const taskNameValues = taskUids.map((uid) => namesByUid.get(uid) ?? '')
  const separator = wordOf(LIST_WORDS.get('taskSeparator'), input.language)
  const cellOfColumn: Readonly<Record<string, string>> = {
    [NAME_COLUMN]: key === UNASSIGNED_ROW_KEY ? name : nameText(name, input.language),
    [COUNT_COLUMN]: String(taskUids.length),
    [TASKS_COLUMN]: taskNameValues.map((one) => nameText(one, input.language)).join(separator),
  }
  const cells = RESOURCE_LIST_COLUMNS.map((column) => cellOfColumn[column] ?? '')
  return { key, nameValue: name, taskNameValues, isChosen: facts.isChosen, isReferenced: facts.isReferenced, cells }
}

// Spec: FR-099, RO-4, RO-5, T-371
/** @purity pure */
function resourceLinesOf(input: LinesInput): readonly ResourceLine[] {
  const schedule = input.schedule
  const tasks = tasksOfEachResource(schedule)
  const referenced = referencedResourcesOf(schedule)
  const chosen = new Set(input.chosenResourceUids)
  const namesByUid = new Map((schedule.tasks ?? []).map((task) => [task.uid, task.name ?? '']))
  const lines = (schedule.resources ?? []).map((resource) =>
    lineOf(resource.uid, resource.name ?? '', tasks.byResource.get(resource.uid) ?? [], {
      isChosen: chosen.has(resource.uid),
      isReferenced: referenced.has(resource.uid),
    }, input, namesByUid),
  )
  const unassignedName = wordOf(LIST_WORDS.get('unassigned'), input.language)
  return [...lines, lineOf(UNASSIGNED_ROW_KEY, unassignedName, tasks.unassigned, { isChosen: null, isReferenced: true }, input, namesByUid)]
}

/** @purity pure */
function chosenValueOf(line: ResourceLine): string {
  if (line.isChosen === null) return BLANK_SEARCH_VALUE
  return line.isChosen ? CHOSEN_VALUE : UNCHOSEN_VALUE
}

// Spec: RQ-4
/** @purity pure */
function compareCounts(a: string, b: string): number {
  return Number(a) - Number(b)
}

const LINE_TABLE: TableColumns<ResourceLine> = {
  values: {
    [NAME_COLUMN]: (line) => [line.nameValue],
    [CHOSEN_COLUMN]: (line) => [chosenValueOf(line)],
    [COUNT_COLUMN]: (line) => [line.cells[RESOURCE_LIST_COLUMNS.indexOf(COUNT_COLUMN)] ?? ''],
    [TASKS_COLUMN]: (line) => (line.taskNameValues.length === 0 ? [BLANK_SEARCH_VALUE] : line.taskNameValues),
  },
  dates: {},
  orders: { [COUNT_COLUMN]: compareCounts },
}

// Spec: RQ-1, SV-7
// Why: the Visibility column holds no filter values and no sort, so the list's columns are the table's own.
/** @purity pure */
function lineColumnsOf(_view: TableView): TableColumns<ResourceLine> {
  return LINE_TABLE
}

// Spec: RO-3, SV-4
/** @purity pure */
function isWordFound(line: ResourceLine, word: string): boolean {
  if (word === '' || isSearchWordFound(line.nameValue, word)) return true
  return line.taskNameValues.some((name) => isSearchWordFound(name, word))
}

/** @purity pure */
function listedLinesOf(look: TableLook, all: readonly ResourceLine[]): readonly ResourceLine[] {
  const found = all.filter((line) => isWordFound(line, look.word))
  return filteredRowsIn(found, lineColumnsOf(look.view), look.view)
}

/** @purity pure */
function lineLabelOf(column: string, value: string, language: DisplayLanguage): string {
  if (column === VISIBILITY_COLUMN) return visibilityLabelOf(value, language) ?? value
  if (value === BLANK_SEARCH_VALUE) return wordOf(PANEL_WORDS.get('blank'), language)
  if (column !== CHOSEN_COLUMN) return value
  return iconLabel(value === CHOSEN_VALUE ? CHOSEN_ENTRY : UNCHOSEN_ENTRY, language)
}

/** @purity pure */
function widthSamplesIn(all: readonly ResourceLine[], language: DisplayLanguage): (column: string) => readonly string[] | null {
  return /** @purity semi-pure-immutable */ (column) => {
    if (!MEASURED_COLUMNS.includes(column)) return null
    if (column === CHOSEN_COLUMN) return [iconLabel(CHOSEN_ENTRY, language), iconLabel(UNCHOSEN_ENTRY, language)]
    const at = RESOURCE_LIST_COLUMNS.indexOf(column)
    return [...new Set(all.map((line) => line.cells[at] ?? ''))]
  }
}

// Spec: T-371, SV-7, RO-7
/** @purity pure */
function lineTableOf(
  view: TableView,
  listed: () => readonly ResourceLine[],
  language: DisplayLanguage,
  all?: readonly ResourceLine[],
): WindowTable {
  const lineColumns = lineColumnsOf(view)
  return {
    columns: RESOURCE_LIST_COLUMNS,
    checkColumn: VISIBILITY_COLUMN,
    fixedCount: FIXED_COLUMN_COUNT,
    headingOf: (column) => wordOf(COLUMN_WORDS.get(column), language),
    isDateColumn: () => false,
    valuesOf: (column) => tableColumnValues(listed(), lineColumns, column, shownSortIn(view, lineColumns)),
    labelOf: (column, value) => lineLabelOf(column, value, language),
    ...(all === undefined ? {} : { widthSamplesOf: widthSamplesIn(all, language) }),
  }
}

// Spec: TV-5, TV-13
// Why: one checked resource row, or the checked (Unassigned) row, is enough to apply.
/** @purity pure */
function resourceFilterReadinessOf(view: TableView, schedule: ScheduleData): ScheduleFilterReadiness {
  return scheduleFilterReadinessOf('resourceListWindow', view, () => resourceUidsOf(schedule))
}

// Spec: FR-029, FR-099, IC-63, IC-64, IC-65, IC-66, RO-3, IMPS-269, IMPS-273
// Why: counted on the listed rows, as IC-63 and IC-65 choose among them; IC-65 replaces the choice,
// so it is idle once the choice already is exactly the listed unreferenced resources.
/** @purity pure */
function isChoiceUsable(entry: IconId, listed: readonly ResourceLine[], all: readonly ResourceLine[]): boolean {
  const resources = listed.filter((line) => line.isChosen !== null)
  const isChosenSome = all.some((line) => line.isChosen === true)
  if (entry === CHOOSE_ALL_ENTRY) return resources.some((line) => line.isChosen === false)
  if (entry === CLEAR_CHOSEN_ENTRY || entry === DELETE_ENTRY) return isChosenSome
  const unreferenced = new Set(resources.filter((line) => !line.isReferenced).map((line) => line.key))
  const chosen = all.filter((line) => line.isChosen === true).map((line) => line.key)
  const isSameChoice = chosen.length === unreferenced.size && chosen.every((key) => unreferenced.has(key))
  return unreferenced.size > 0 && !isSameChoice
}

// Spec: RO-3, IMPS-269, IMPS-270, IMPS-271
/** @purity pure */
function choiceEntriesOf(listed: readonly ResourceLine[], all: readonly ResourceLine[], language: DisplayLanguage): readonly CommandItem[] {
  return CHOICE_ENTRIES.map((icon) => ({ ...entryOf(icon, language), isEnabled: isChoiceUsable(icon, listed, all) }))
}

// Spec: RQ-1, RQ-3, SV-17
/** @purity pure */
function rowViewOf(view: TableView, line: ResourceLine, language: DisplayLanguage): ResourceListRowView {
  const chosenEntry = line.isChosen === null ? null : entryOf(line.isChosen ? CHOSEN_ENTRY : UNCHOSEN_ENTRY, language)
  return { key: line.key, cells: line.cells, isShown: isRowShown('resourceListWindow', view, line.key), chosenEntry }
}

// Spec: FR-099, T-370, T-371, RO-2, RO-3, RO-8, S-637, IMPS-278, IMPS-280
/** @purity pure */
export function resourceListFromWindow(
  session: ScreenSession,
  window: TableWindowState | null,
  view: TableView,
  schedule: ScheduleData,
  chosenResourceUids: readonly number[],
  layout: { readonly canvas: ScreenRect; readonly textSizeStep: number },
): ResourceListView | null {
  if (window === null) return null
  const language = displayLanguageOf(session)
  const all = resourceLinesOf({ schedule, chosenResourceUids, language })
  const listed = window.shown === 'minimized' ? [] : listedLinesOf({ word: window.panel.word, view }, all)
  const table = lineTableOf(view, () => listedLinesOf({ word: window.panel.word, view: { ...view, columnFilters: [] } }, all), language, all)
  const readiness = resourceFilterReadinessOf(view, schedule)
  const scheduleFilter = scheduleFilterEntryOf(view, readiness, language)
  const rows = listed.map((line) => rowViewOf(view, line, language))
  return {
    heading: wordOf(HEADING, language),
    shown: window.shown,
    isInFront: window.isInFront,
    canvas: layout.canvas,
    ...windowPlaceInRange(window.panel, layout.canvas),
    textSizeStep: layout.textSizeStep,
    tableEntries: [clearEntryOf(view, language), scheduleFilter],
    titleEntries: [entryOf(TEXT_SIZE_ENTRY, language), ...windowTitleEntriesOf(window.shown, language)],
    choiceEntries: choiceEntriesOf(listed, all, language),
    word: window.panel.word,
    ...windowColumnsViewOf(window, view, table, language),
    rows,
    chosenAt: RESOURCE_LIST_COLUMNS.indexOf(CHOSEN_COLUMN),
    showAt: RESOURCE_LIST_COLUMNS.indexOf(VISIBILITY_COLUMN),
    showHeading: visibilityHeadingOf(readiness),
    entryRefusals: scheduleFilterRefusalsOf(scheduleFilter, readiness, language),
  }
}

// Spec: RO-3, IC-63, IC-65, IMPS-270, IMPS-273
// Why: the Resource uids the table lists now, after its word and column filters -- the ones IC-63 and IC-65 choose among.
/** @purity pure */
export function resourceListListedUidsOf(
  window: TableWindowState,
  view: TableView,
  schedule: ScheduleData,
  chosenResourceUids: readonly number[],
): readonly number[] {
  const all = resourceLinesOf({ schedule, chosenResourceUids, language: COLUMNS_ONLY_LANGUAGE })
  return listedLinesOf({ word: window.panel.word, view }, all).flatMap((line) => (line.key === UNASSIGNED_ROW_KEY ? [] : [line.key]))
}

// Spec: AM-28, AV-17, T-371, IMPS-281, IMPS-284
/** @purity pure */
export function resourceListColumnHeadings(): readonly SearchColumnHeading[] {
  return columnHeadingsOf(RESOURCE_LIST_COLUMNS, COLUMN_WORDS, () => false)
}

// Spec: AM-28, RQ-1, RQ-3, RO-5
// Why: the Visibility cell prints the Show or Hide its box stands for; the Chosen cell the word of its IC-67 or IC-68.
/** @purity pure */
function lineCellText(view: TableView, line: ResourceLine, column: string, language: DisplayLanguage): string {
  const at = RESOURCE_LIST_COLUMNS.indexOf(column)
  if (column === VISIBILITY_COLUMN) return visibilityLabelOf(isRowShown('resourceListWindow', view, line.key) ? SHOW_VALUE : HIDE_VALUE, language) ?? ''
  if (column !== CHOSEN_COLUMN) return line.cells[at] ?? BLANK_SEARCH_VALUE
  return line.isChosen === null ? BLANK_SEARCH_VALUE : iconLabel(line.isChosen ? CHOSEN_ENTRY : UNCHOSEN_ENTRY, language)
}

// Spec: AM-28, AV-19, AV-20, RO-3, SV-7, SV-8, S-637, T-372
// Why: the rows the window lists, in its order, each cell as the window prints it; no window state is read, so the
// word and the choice are the caller's and isAsShown false drops the column filters and the sort.
/** @purity pure */
export function resourceListTableRows(
  schedule: ScheduleData,
  settings: DocumentSettings,
  chosenResourceUids: readonly number[],
  look: { readonly word: string; readonly isAsShown: boolean; readonly language: DisplayLanguage },
): readonly TableRowCells[] {
  const held = tableViewOf(settings, 'resourceListWindow')
  const view = look.isAsShown ? held : tableWithViewsCleared(held)
  const all = resourceLinesOf({ schedule, chosenResourceUids, language: look.language })
  return listedLinesOf({ word: look.word, view }, all).map((line) => ({
    key: line.key,
    cells: RESOURCE_LIST_COLUMNS.map((column) => ({ column, text: lineCellText(view, line, column, look.language) })),
  }))
}

// Spec: T-370, SV-7, SV-8, WB-2, WB-3, RO-1, RO-2, IC-153, IC-143, TV-8, UN-20, IMPS-279
// Why: { window: null } is a close; null is an entry the window does not answer.
/** @purity pure */
export function resourceListAfterEntry(
  window: TableWindowState,
  view: TableView,
  entry: IconId,
  filterColumn: string | null,
  rows: { readonly schedule: ScheduleData; readonly chosenResourceUids: readonly number[]; readonly language: DisplayLanguage },
  listed?: readonly string[] | null,
): WindowStep | null {
  const word = window.panel.word
  return windowAfterEntry(window, view, entry, filterColumn, {
    readiness: () => resourceFilterReadinessOf(view, rows.schedule),
    tableOf: (unfiltered) => lineTableOf(view, () => listedLinesOf({ word, view: unfiltered }, resourceLinesOf(rows)), rows.language),
  }, listed)
}

// Spec: SV-7, RQ-1, TV-2, TV-6, UN-20
/** @purity pure */
export function resourceListAfterFilterChange(window: TableWindowState, view: TableView, change: SearchFilterChange): TableView {
  const after =
    change.kind === 'shown'
      ? tableAfterShownChange('resourceListWindow', view, change)
      : tableAfterFilterChange(window.panel, view, window.shown, change, lineTableOf(view, () => [], COLUMNS_ONLY_LANGUAGE))
  return after ?? view
}

// Spec: SV-14, IN-4
/** @purity pure */
export function resourceListWithFilterClosed(window: TableWindowState, view: TableView): TableWindowState | null {
  const panel = tableWithFilterClosed(window.panel, window.shown, lineTableOf(view, () => [], COLUMNS_ONLY_LANGUAGE))
  return panel === null ? null : { ...window, panel }
}

// Spec: RO-9, SV-18, GR-28
/** @purity pure */
export function resourceListWithColumnWidth(window: TableWindowState, column: string, width: number): TableWindowState {
  return windowWithColumnWidth(window, column, width)
}
