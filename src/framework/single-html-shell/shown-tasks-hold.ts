// File: SingleHtmlShell: makes the tasks drawn from the three tables' views the document holds, writes their changes as edits, and opens the window of a table whose Schedule Filter comes on (table T-353, SJ-0, OP-18).
// @unit      UF-198  (docs/spec/05-07-design.md, table T-075)
// @component SingleHtmlShell, layer Framework (table T-062)
// @purity    non-pure

import type { Document } from '../../entity/document-model/document/document'
import type { DocumentSettings } from '../../entity/document-model/document-settings/document-settings'
import type { DocumentCommand } from '../../use-case/apply-document-change/apply-document-change'
import { listsOf, settingsOf, shownTasksRevealWrites, tableWindowEditOf, tableWindowOf } from '../../use-case/edit-document/edit-document'
import {
  VISIBILITY_TABLES,
  tableViewOf,
  type ScreenValuesEvent,
  type SearchPanelSession,
  type TableView,
  type TableVisibility,
  type VisibilityTable,
} from '../../use-case/advance-screen-session/advance-screen-session'
import type { DelayDiagnosticsReportWindow } from '../../adapter/screen-renderer/screen-renderer'
import { scheduleFilterLetGoOf, type ResourceListWindow } from './resource-list-window'
import type { AgentApiSeams, FrameLoopHands, FrameValues } from './frame-loop'

const SEARCH_PANEL_OPENED: ScreenValuesEvent = { type: 'searchEntryPressed' }
const SEARCH_PANEL_MINIMIZE_TOGGLED: ScreenValuesEvent = { type: 'searchPanelMinimizeToggled' }

type Schedule = Document['scheduleData']

export interface HeldTableWindows {
  readonly searchPanel: () => SearchPanelSession
  readonly holdSearchPanel: (panel: SearchPanelSession) => void
  readonly report: () => DelayDiagnosticsReportWindow | null
  readonly holdReport: (window: DelayDiagnosticsReportWindow | null) => void
  readonly resourceList: () => ResourceListWindow | null
  readonly reopenedResourceList: () => ResourceListWindow
  readonly holdResourceList: (window: ResourceListWindow | null) => void
}

export type TableViewsHeld = { readonly [T in VisibilityTable]: TableView }

// Why: the checks sit flat in each stored table window (CR-851), so a table's visibility is its window.
type TableVisibilities = TableViewsHeld

export type TableViewChanges = { readonly [T in VisibilityTable]?: TableView }

const NO_UIDS: readonly number[] = []

// Spec: TV-1, T-372
/** @purity pure */
export function isFilteredByChecks(window: TableVisibility): boolean {
  return window.isScheduleFilteredByChecks === true
}

// Spec: TV-2, T-372
/** @purity pure */
function checkedTaskUidsOf(window: TableVisibility): readonly number[] {
  return ('checkedTaskUids' in window ? window.checkedTaskUids : undefined) ?? NO_UIDS
}

// Spec: TV-13, T-372
/** @purity pure */
function checkedResourceUidsOf(window: TableVisibility): readonly number[] {
  return ('checkedResourceUids' in window ? window.checkedResourceUids : undefined) ?? NO_UIDS
}

// Spec: TV-13, T-372
/** @purity pure */
function isUnassignedCheckedIn(window: TableVisibility): boolean {
  return 'isUnassignedChecked' in window && window.isUnassignedChecked === true
}

/** @purity pure */
function taskUidsOf(schedule: Schedule): ReadonlySet<number> {
  return new Set(listsOf(schedule).tasks.map((task) => task.uid))
}

// Spec: TV-2, TV-13
/** @purity pure */
function resourceUidsByTask(schedule: Schedule): ReadonlyMap<number, readonly number[]> {
  const byTask = new Map<number, number[]>()
  for (const one of listsOf(schedule).assignments) {
    if (one.taskUid === undefined || one.resourceUid === undefined) continue
    byTask.set(one.taskUid, [...(byTask.get(one.taskUid) ?? []), one.resourceUid])
  }
  return byTask
}

// Spec: TV-13
/** @purity pure */
function isShownByResourceList(resourceUids: readonly number[] | undefined, checked: ReadonlySet<number>, list: TableVisibility, isCreated: boolean): boolean {
  if (resourceUids === undefined || resourceUids.length === 0) return isCreated || isUnassignedCheckedIn(list)
  return resourceUids.some((uid) => checked.has(uid))
}

// Spec: TV-2, TV-7
/** @purity pure */
function isShownByReport(taskUid: number, checked: ReadonlySet<number>, reportTaskUids: ReadonlySet<number> | null, isCreated: boolean): boolean {
  const isCarried = reportTaskUids?.has(taskUid) === true
  if (!isCarried) return isCreated
  return checked.has(taskUid)
}

// Spec: TV-1, TV-2, TV-7, TV-13
/** @purity pure */
export function drawnTaskUidsOf(
  schedule: Schedule,
  search: TableVisibility,
  report: TableVisibility,
  reportTaskUids: ReadonlySet<number> | null,
  resourceList: TableVisibility,
  createdWhileFiltered: ReadonlySet<number>,
): ReadonlySet<number> | null {
  const [isSearchOn, isReportOn, isListOn] = [isFilteredByChecks(search), isFilteredByChecks(report), isFilteredByChecks(resourceList)]
  if (!isSearchOn && !isReportOn && !isListOn) return null
  const searchChecked = new Set(checkedTaskUidsOf(search))
  const reportChecked = new Set(checkedTaskUidsOf(report))
  const resourceChecked = new Set(checkedResourceUidsOf(resourceList))
  const resourcesOf = isListOn ? resourceUidsByTask(schedule) : new Map<number, readonly number[]>()
  const drawn = listsOf(schedule).tasks
    .map((task) => task.uid)
    .filter((uid) => {
      const isCreated = createdWhileFiltered.has(uid)
      if (isSearchOn && !searchChecked.has(uid) && !isCreated) return false
      if (isReportOn && !isShownByReport(uid, reportChecked, reportTaskUids, isCreated)) return false
      return !isListOn || isShownByResourceList(resourcesOf.get(uid), resourceChecked, resourceList, isCreated)
    })
  return new Set(drawn)
}

// Spec: TV-1, TV-11, AM-26
/** @purity pure */
function appliedTablesOf(tables: TableVisibilities): readonly VisibilityTable[] {
  return VISIBILITY_TABLES.filter((table) => isFilteredByChecks(tables[table]))
}

// Spec: TV-6
/** @purity pure */
function keysShownAgain(
  before: TableVisibility,
  after: TableVisibility,
  checkedOf: (visibility: TableVisibility) => readonly number[],
): { readonly keys: readonly number[]; readonly isUnassigned: boolean } {
  if (!isFilteredByChecks(before) || !isFilteredByChecks(after) || before === after) return { keys: [], isUnassigned: false }
  const was = new Set(checkedOf(before))
  return {
    keys: checkedOf(after).filter((key) => !was.has(key)),
    isUnassigned: !isUnassignedCheckedIn(before) && isUnassignedCheckedIn(after),
  }
}

// Spec: TV-6, TV-13
/** @purity pure */
function tasksOfResourcesShownAgain(schedule: Schedule, shown: ReturnType<typeof keysShownAgain>): readonly number[] {
  if (shown.keys.length === 0 && !shown.isUnassigned) return []
  const resources = new Set(shown.keys)
  const assigned = resourceUidsByTask(schedule)
  return listsOf(schedule).tasks
    .map((task) => task.uid)
    .filter((uid) => {
      const of = assigned.get(uid) ?? []
      return of.length === 0 ? shown.isUnassigned : of.some((resourceUid) => resources.has(resourceUid))
    })
}

// Spec: TV-6, SJ-2
/** @purity pure */
function tasksShownAgain(schedule: Schedule, before: TableVisibilities, after: TableVisibilities): readonly number[] {
  const present = taskUidsOf(schedule)
  const fromSearch = keysShownAgain(before.searchWindow, after.searchWindow, checkedTaskUidsOf).keys
  const fromReport = keysShownAgain(before.delayDiagnosisReportWindow, after.delayDiagnosisReportWindow, checkedTaskUidsOf).keys
  const fromResources = tasksOfResourcesShownAgain(schedule, keysShownAgain(before.resourceListWindow, after.resourceListWindow, checkedResourceUidsOf))
  return [...new Set([...fromSearch, ...fromReport, ...fromResources])].filter((uid) => present.has(uid))
}

// Spec: TV-6, SJ-0
/** @purity pure */
function viewWithKeyShown(view: TableView, key: number): TableView {
  const checked = checkedTaskUidsOf(view)
  if (checked.includes(key)) return view
  return { ...view, checkedTaskUids: [...checked, key] }
}

// Spec: TV-8, SJ-0
/** @purity pure */
function viewWithFilterOff(view: TableView): TableView {
  return scheduleFilterLetGoOf(view) ?? view
}

// Spec: CM-112, UN-20
// Why: the edit turns the stored window into the view; one with nothing to set or clear is no write.
/** @purity pure */
function tableWindowWritesOf(settings: DocumentSettings, table: VisibilityTable, view: TableView): readonly DocumentCommand[] {
  const edit = tableWindowEditOf(table, tableWindowOf(settings, table), view)
  return 'set' in edit || 'clear' in edit ? [edit] : []
}

// Spec: CM-112, UN-20, TV-6, IMPS-1864, IMPS-1865
/** @purity pure */
function tableViewWrites(document: Document, held: TableViewsHeld, changes: TableViewChanges): readonly DocumentCommand[] {
  const tables = VISIBILITY_TABLES.filter((table) => !isSameView(changes[table] ?? held[table], held[table]))
  if (tables.length === 0) return []
  const viewAfter = (table: VisibilityTable): TableView => changes[table] ?? held[table]
  const after = { searchWindow: viewAfter('searchWindow'), delayDiagnosisReportWindow: viewAfter('delayDiagnosisReportWindow'), resourceListWindow: viewAfter('resourceListWindow') }
  const reveal = shownTasksRevealWrites(document, tasksShownAgain(document.scheduleData, held, after))
  const settings = settingsOf(document)
  const views = tables.flatMap((table) => tableWindowWritesOf(settings, table, viewAfter(table)))
  return [...views, ...reveal]
}

// Why: by content, so an entry answering an equal view writes no empty undo step.
/** @purity pure */
function isSameView(a: TableView, b: TableView): boolean {
  return a === b || JSON.stringify(a) === JSON.stringify(b)
}

// Spec: SJ-0, TV-13, UN-20
/** @purity pure */
function jumpViewChangesOf(
  views: TableViewsHeld,
  schedule: Schedule,
  taskUid: number,
  judged: { readonly reportTaskUids: ReadonlySet<number> | null; readonly created: ReadonlySet<number> },
): TableViewChanges {
  const isCreated = judged.created.has(taskUid)
  const search = views.searchWindow
  const isSearchHiding = isFilteredByChecks(search) && !isCreated && !checkedTaskUidsOf(search).includes(taskUid)
  const report = views.delayDiagnosisReportWindow
  const isReportHiding = isFilteredByChecks(report) && !isShownByReport(taskUid, new Set(checkedTaskUidsOf(report)), judged.reportTaskUids, isCreated)
  const isCarried = judged.reportTaskUids?.has(taskUid) === true
  const list = views.resourceListWindow
  const resourceUids = resourceUidsByTask(schedule).get(taskUid)
  const isListHiding = isFilteredByChecks(list) && !isShownByResourceList(resourceUids, new Set(checkedResourceUidsOf(list)), list, isCreated)
  return {
    ...(isSearchHiding ? { searchWindow: viewWithKeyShown(views.searchWindow, taskUid) } : {}),
    ...(isReportHiding ? { delayDiagnosisReportWindow: isCarried ? viewWithKeyShown(views.delayDiagnosisReportWindow, taskUid) : viewWithFilterOff(views.delayDiagnosisReportWindow) } : {}),
    ...(isListHiding ? { resourceListWindow: viewWithFilterOff(views.resourceListWindow) } : {}),
  }
}

// Spec: TV-7
// Why: a task made while a filter is on enters the search table checked; the next view write keeps it in the list.
/** @purity pure */
function searchViewWithCreated(view: TableView, created: ReadonlySet<number>): TableView {
  const held = checkedTaskUidsOf(view)
  const added = [...created].filter((uid) => !held.includes(uid))
  if (added.length === 0) return view
  return { ...view, checkedTaskUids: [...held, ...added] }
}

// Spec: TV-1, TV-7, FR-151
/** @purity non-pure */
function tableViewsKeeper() {
  let readFrom: DocumentSettings['tableWindows'] | null = null
  let createdFrom: ReadonlySet<number> | null = null
  let held: TableViewsHeld | null = null
  return (settings: DocumentSettings, created: ReadonlySet<number>): TableViewsHeld => {
    if (held !== null && settings.tableWindows === readFrom && created === createdFrom) return held
    readFrom = settings.tableWindows
    createdFrom = created
    held = {
      searchWindow: searchViewWithCreated(tableViewOf(settings, 'searchWindow'), created),
      delayDiagnosisReportWindow: tableViewOf(settings, 'delayDiagnosisReportWindow'),
      resourceListWindow: tableViewOf(settings, 'resourceListWindow'),
    }
    return held
  }
}

// Spec: TV-7, TV-13
/** @purity non-pure */
function createdTasksKeeper() {
  let created: ReadonlySet<number> = new Set()
  let preview: { readonly held: Schedule; readonly drawn: Schedule; readonly created: ReadonlySet<number>; readonly with: ReadonlySet<number> } | null = null
  return {
    /** @purity semi-pure-mutable */
    read: (): ReadonlySet<number> => created,
    // Spec: TV-7
    // Why: a task only a preview holds (a copy being dragged) counts as made, so it is drawn while it is dragged.
    /** @purity non-pure */
    readFor(held: Schedule, drawn: Schedule): ReadonlySet<number> {
      if (drawn === held) return created
      if (preview?.held === held && preview.drawn === drawn && preview.created === created) return preview.with
      const present = taskUidsOf(held)
      const made = listsOf(drawn).tasks.map((task) => task.uid).filter((uid) => !present.has(uid))
      preview = { held, drawn, created, with: new Set([...created, ...made]) }
      return preview.with
    },
    /** @purity non-pure */
    note(before: Schedule, after: Schedule, isFiltered: boolean): void {
      if (!isFiltered || before.tasks === after.tasks) return
      const held = taskUidsOf(before)
      const made = listsOf(after).tasks.map((task) => task.uid).filter((uid) => !held.has(uid))
      if (made.length > 0) created = new Set([...created, ...made])
    },
    /** @purity non-pure */
    keepWithin(present: ReadonlySet<number>, isFiltered: boolean): void {
      if (created.size === 0) return
      const kept = isFiltered ? [...created].filter((uid) => present.has(uid)) : []
      if (kept.length !== created.size) created = new Set(kept)
    },
  }
}

// Spec: TV-1, TV-3, TD-8
// Why: one set per held input, so the picture inputs keep their identity while nothing they read moved (DFC-1820).
/** @purity non-pure */
function drawnSetKeeper() {
  let read: readonly unknown[] = []
  let set: ReadonlySet<number> | null = null
  return (schedule: Schedule, tables: TableVisibilities, reportTaskUids: ReadonlySet<number> | null, created: ReadonlySet<number>) => {
    const inputs = [schedule, tables.searchWindow, tables.delayDiagnosisReportWindow, reportTaskUids, tables.resourceListWindow, created]
    if (inputs.length === read.length && inputs.every((one, at) => one === read[at])) return set
    read = inputs
    set = drawnTaskUidsOf(schedule, tables.searchWindow, tables.delayDiagnosisReportWindow, reportTaskUids, tables.resourceListWindow, created)
    return set
  }
}

// Spec: OP-18, TV-8, TV-12, WB-2, AM-27, IMPS-1866
/** @purity non-pure */
function openSearchPanelMinimized(hands: FrameLoopHands, windows: HeldTableWindows, isReplaced: boolean): void {
  const shown = hands.readSession().screen.searchPanelDisplayState
  if (shown.kind === 'hidden') hands.sendToSession(SEARCH_PANEL_OPENED, hands.readValues())
  if (shown.kind === 'hidden' || (isReplaced && shown.child.kind === 'normal')) hands.sendToSession(SEARCH_PANEL_MINIMIZE_TOGGLED, hands.readValues())
  const panel = windows.searchPanel()
  if (panel.table !== 'tasks') windows.holdSearchPanel({ ...panel, table: 'tasks' })
}

// Spec: OP-18, TV-8, TV-12, WB-2, FR-130, S-445, S-636, IMPS-1866
// Why: the report's table is narrowed by the diagnosis, so its filter coming on starts the diagnosis (OP-18).
/** @purity non-pure */
function openTableWindowMinimized(
  table: VisibilityTable,
  opener: { readonly hands: FrameLoopHands; readonly windows: HeldTableWindows; readonly startDelayDiagnostics: () => void },
  isReplaced: boolean,
): void {
  const { windows } = opener
  if (table === 'searchWindow') return openSearchPanelMinimized(opener.hands, windows, isReplaced)
  if (table === 'delayDiagnosisReportWindow') {
    const wasClosed = windows.report() === null
    if (wasClosed) opener.startDelayDiagnostics()
    const report = windows.report()
    if (report !== null && (wasClosed || isReplaced)) windows.holdReport({ ...report, shown: 'minimized' })
    return
  }
  const list = windows.resourceList()
  if (list === null || isReplaced) windows.holdResourceList({ ...(list ?? windows.reopenedResourceList()), shown: 'minimized' })
}

// Spec: OP-18, TV-8, AM-27, IMPS-1866
/** @purity non-pure */
function appliedFilterFollower() {
  let seen: DocumentSettings['tableWindows'] | null = null
  let wasApplied: TableVisibilities | null = null
  let isReplaced = true
  return {
    /** @purity non-pure */
    noteReplaced: (): void => void (isReplaced = true),
    /** @purity non-pure */
    follow(settings: DocumentSettings, tables: TableVisibilities, open: (table: VisibilityTable, isReplaced: boolean) => void): void {
      if (settings.tableWindows === seen && !isReplaced) return
      const replaced = isReplaced
      const before = wasApplied
      seen = settings.tableWindows
      wasApplied = tables
      isReplaced = false
      for (const table of appliedTablesOf(tables)) if (replaced || before === null || !isFilteredByChecks(before[table])) open(table, replaced)
    },
  }
}

// Spec: TV-8, SV-14, UN-20
/** @purity non-pure */
function searchPanelClosingFollower() {
  let wasShown = false
  return (isShown: boolean): boolean => {
    const isClosed = wasShown && !isShown
    wasShown = isShown
    return isClosed
  }
}

type Diagnosis = { readonly readReportTaskUids: () => ReadonlySet<number> | null; readonly startDelayDiagnostics: () => void }

type CreatedTasks = ReturnType<typeof createdTasksKeeper>

// Spec: CM-112, UN-20, TV-6, TV-8, SJ-0, IMPS-1863
/** @purity non-pure */
function tableViewWriterOf(hands: FrameLoopHands, windows: HeldTableWindows, views: () => TableViewsHeld, judged: { readonly diagnosis: Diagnosis; readonly created: CreatedTasks }) {
  /** @purity non-pure */
  const writeViews = (changes: TableViewChanges, frame: FrameValues | null = hands.readValues()): void => {
    const writes = tableViewWrites(hands.readHeld().document, views(), changes)
    if (writes.length > 0 && frame !== null) hands.writeDocument(writes, frame)
  }
  /** @purity non-pure */
  const jumpViewWrites = (taskUid: number): readonly DocumentCommand[] => {
    const document = hands.readHeld().document
    const of = { reportTaskUids: judged.diagnosis.readReportTaskUids(), created: judged.created.read() }
    return tableViewWrites(document, views(), jumpViewChangesOf(views(), document.scheduleData, taskUid, of)).filter((one) => one.type === 'editTableWindow')
  }
  return {
    writeViews,
    jumpViewWrites,
    letScheduleFilterGo: (table: VisibilityTable, frame: FrameValues | null = hands.readValues()): void =>
      writeViews({ [table]: viewWithFilterOff(views()[table]) }, frame),
    /** @purity non-pure */
    holdSearchStep(step: { readonly panel: SearchPanelSession; readonly view: TableView }, frame: FrameValues): void {
      writeViews({ searchWindow: step.view }, frame)
      windows.holdSearchPanel(step.panel)
    },
    turnOffEveryFilter: (frame: FrameValues | null): void =>
      writeViews(Object.fromEntries(VISIBILITY_TABLES.map((table) => [table, viewWithFilterOff(views()[table])])), frame),
  }
}

// Spec: OP-18, TV-7, TV-8, TV-9
// Why: once at the head of a frame: a closed search panel lets its filter go, and a filter come on opens its window.
/** @purity non-pure */
function frameFollowerOf(hands: FrameLoopHands, windows: HeldTableWindows, views: () => TableViewsHeld, held: { readonly diagnosis: Diagnosis; readonly created: CreatedTasks; readonly letGo: (table: VisibilityTable) => void }) {
  const filters = appliedFilterFollower()
  const isSearchPanelClosed = searchPanelClosingFollower()
  const opener = { hands, windows, startDelayDiagnostics: held.diagnosis.startDelayDiagnostics }
  const isSearchPanelShown = (): boolean => hands.readSession().screen.searchPanelDisplayState.kind !== 'hidden'
  return {
    /** @purity non-pure */
    followFrame(): void {
      if (isSearchPanelClosed(isSearchPanelShown()) && isFilteredByChecks(views().searchWindow)) held.letGo('searchWindow')
      const document = hands.readHeld().document
      const visibilities = views()
      held.created.keepWithin(taskUidsOf(document.scheduleData), appliedTablesOf(visibilities).length > 0)
      filters.follow(settingsOf(document), visibilities, (table, isReplaced) => openTableWindowMinimized(table, opener, isReplaced))
      isSearchPanelClosed(isSearchPanelShown())
    },
    // Why: the replaced document's own views stand; the report is closed unless its filter is on (OP-18).
    /** @purity non-pure */
    noteDocumentReplaced(closeReport: () => void): void {
      held.created.keepWithin(new Set(), false)
      filters.noteReplaced()
      if (!isFilteredByChecks(views().delayDiagnosisReportWindow)) closeReport()
    },
  }
}

// Spec: TV-1, TV-2, TV-6, TV-7, TV-8, TV-9, TV-13, SJ-0, SJ-9, EL-21, AM-26, AM-27, OP-18, UN-20, IMPS-1862
/** @purity non-pure */
export function shownTasksHoldOf(hands: FrameLoopHands, windows: HeldTableWindows, diagnosis: Diagnosis) {
  const viewsOf = tableViewsKeeper()
  const created = createdTasksKeeper()
  const drawnSetOf = drawnSetKeeper()
  const views = (): TableViewsHeld => viewsOf(settingsOf(hands.readHeld().document), created.read())
  const visibilities = (): TableVisibilities => views()
  const isFiltered = (): boolean => appliedTablesOf(visibilities()).length > 0
  /** @purity non-pure */
  const drawnSet = (drawn?: Schedule): ReadonlySet<number> | null => {
    const held = hands.readHeld().document.scheduleData
    const schedule = drawn ?? held
    return drawnSetOf(schedule, visibilities(), diagnosis.readReportTaskUids(), created.readFor(held, schedule))
  }
  const writer = tableViewWriterOf(hands, windows, views, { diagnosis, created })
  return {
    ...writer,
    ...frameFollowerOf(hands, windows, views, { diagnosis, created, letGo: writer.letScheduleFilterGo }),
    drawnSet,
    views,
    visibilities,
    appliedTables: (): readonly VisibilityTable[] => appliedTablesOf(visibilities()),
    holdCreatedTasks: (before: Schedule, after: Schedule): void => created.note(before, after, isFiltered()),
    agentHolder: (): NonNullable<AgentApiSeams['shownTasks']> => agentShownTasksHolderOf(visibilities, { drawnSet, jumpViewWrites: writer.jumpViewWrites }),
  }
}

export type ShownTasksHold = ReturnType<typeof shownTasksHoldOf>

// Spec: AM-26, AM-27, SJ-0, UN-20
// Why: AM-16 writes the view changes in its own SJ-2 write (one undo step); holdJumpTarget is
// left to the frame loop, which owes the landing (SJ-5).
/** @purity non-pure */
function agentShownTasksHolderOf(
  visibilities: () => TableVisibilities,
  hold: { readonly drawnSet: () => ReadonlySet<number> | null; readonly jumpViewWrites: (taskUid: number) => readonly DocumentCommand[] },
): NonNullable<AgentApiSeams['shownTasks']> {
  return {
    /** @purity non-pure */
    readShownTasks: () => {
      const drawn = hold.drawnSet()
      const filteringTableWindows = appliedTablesOf(visibilities())
      return drawn === null ? { filteringTableWindows } : { drawnTaskUids: [...drawn], filteringTableWindows }
    },
    jumpViewWrites: hold.jumpViewWrites,
    holdJumpTarget: () => undefined,
  }
}
