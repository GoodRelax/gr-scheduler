// File: SingleHtmlShell: makes the tasks drawn from the three tables' views the document holds, writes their changes as edits, and opens the window of a table whose Schedule Filter comes on (table T-353, SJ-0, OP-18).
// @unit      UF-198  (docs/spec/05-07-design.md, table T-075)
// @component SingleHtmlShell, layer Framework (table T-062)
// @purity    non-pure

import type { Document } from '../../entity/document-model/document/document'
import type { DocumentSettings } from '../../entity/document-model/document-settings/document-settings'
import type { DocumentCommand } from '../../use-case/apply-document-change/apply-document-change'
import { listsOf, settingsOf } from '../../use-case/edit-document/edit-document'
import { shownTasksRevealWrites } from '../../use-case/search-tasks/search-tasks'
import {
  VISIBILITY_TABLES,
  appliedTablesOf,
  shownTaskUidsOf,
  isFilteredByChecks,
  jumpViewChangesOf,
  searchViewWithCreated,
  tableViewOf,
  tableViewWriteParts,
  taskUidsOf,
  viewWithFilterOff,
  type ScreenValuesEvent,
  type SearchWindowSession,
  type TableView,
  type TableViewChanges,
  type TableViewsHeld,
  type VisibilityTable,
} from '../../use-case/advance-screen-session/advance-screen-session'
import type { DelayDiagnosisReportWindow } from '../../adapter/screen-renderer/screen-renderer'
import { scheduleFilterLetGoOf, type ResourceListWindow } from './resource-list-window'
import type { AgentApiSeams, FrameLoopHands, FrameValues } from './frame-loop'

const SEARCH_WINDOW_OPENED: ScreenValuesEvent = { type: 'searchEntryPressed' }
const SEARCH_WINDOW_MINIMIZE_TOGGLED: ScreenValuesEvent = { type: 'searchWindowMinimizeToggled' }

type Schedule = Document['scheduleData']

export interface HeldTableWindows {
  readonly searchWindow: () => SearchWindowSession
  readonly holdSearchWindow: (panel: SearchWindowSession) => void
  readonly report: () => DelayDiagnosisReportWindow | null
  readonly holdReport: (window: DelayDiagnosisReportWindow | null) => void
  readonly resourceList: () => ResourceListWindow | null
  readonly reopenedResourceList: () => ResourceListWindow
  readonly holdResourceList: (window: ResourceListWindow | null) => void
}

type SearchWindowOpenerHands = Pick<FrameLoopHands, 'readSession' | 'readValues' | 'sendToSession'>

type TableViewWriterHands = Pick<FrameLoopHands, 'readValues' | 'readHeld' | 'writeDocument'>

type FrameFollowerHands = SearchWindowOpenerHands & Pick<FrameLoopHands, 'readHeld'>

type ShownTasksHoldHands = TableViewWriterHands & FrameFollowerHands

// Spec: CM-112, UN-20, TV-6, IMPS-1864, IMPS-1865
// Why: the reveal writes read the whole document, which the session's rule does not take, so they are added here.
/** @purity pure */
function tableViewWrites(document: Document, held: TableViewsHeld, changes: TableViewChanges): readonly DocumentCommand[] {
  const parts = tableViewWriteParts(settingsOf(document), document.scheduleData, held, changes)
  return parts === null ? [] : [...parts.views, ...shownTasksRevealWrites(document, parts.tasksShownAgain)]
}

// Spec: TV-1, TV-7, FR-151
/** @purity non-pure */
function tableViewsKeeper() {
  let readFrom: DocumentSettings['tableWindows'] | null = null
  let createdFrom: ReadonlySet<number> | null = null
  let held: TableViewsHeld | null = null
  return /** @purity non-pure */ (settings: DocumentSettings, created: ReadonlySet<number>): TableViewsHeld => {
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
function shownSetKeeper() {
  let read: readonly unknown[] = []
  let set: ReadonlySet<number> | null = null
  return /** @purity non-pure */ (schedule: Schedule, tables: TableViewsHeld, reportTaskUids: ReadonlySet<number> | null, created: ReadonlySet<number>) => {
    const inputs = [schedule, tables.searchWindow, tables.delayDiagnosisReportWindow, reportTaskUids, tables.resourceListWindow, created]
    if (inputs.length === read.length && inputs.every((one, at) => one === read[at])) return set
    read = inputs
    set = shownTaskUidsOf(schedule, tables.searchWindow, tables.delayDiagnosisReportWindow, reportTaskUids, tables.resourceListWindow, created)
    return set
  }
}

// Spec: OP-18, TV-8, TV-12, WB-2, AM-27, IMPS-1866
/** @purity non-pure */
function openSearchWindowMinimized(hands: SearchWindowOpenerHands, windows: HeldTableWindows, isReplaced: boolean): void {
  const shown = hands.readSession().screen.currentSearchWindowDisplayState
  if (shown.kind === 'hidden') hands.sendToSession(SEARCH_WINDOW_OPENED, hands.readValues())
  if (shown.kind === 'hidden' || (isReplaced && shown.child.kind === 'normal')) hands.sendToSession(SEARCH_WINDOW_MINIMIZE_TOGGLED, hands.readValues())
  const panel = windows.searchWindow()
  if (panel.table !== 'tasks') windows.holdSearchWindow({ ...panel, table: 'tasks' })
}

// Spec: OP-18, TV-8, TV-12, WB-2, FR-130, S-445, S-636, IMPS-1866
// Why: the report's table is narrowed by the diagnosis, so its filter coming on starts the diagnosis (OP-18).
/** @purity non-pure */
function openTableWindowMinimized(
  table: VisibilityTable,
  opener: { readonly hands: SearchWindowOpenerHands; readonly windows: HeldTableWindows; readonly startDelayDiagnosis: () => void },
  isReplaced: boolean,
): void {
  const { windows } = opener
  if (table === 'searchWindow') return openSearchWindowMinimized(opener.hands, windows, isReplaced)
  if (table === 'delayDiagnosisReportWindow') {
    const wasClosed = windows.report() === null
    if (wasClosed) opener.startDelayDiagnosis()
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
  let wasApplied: TableViewsHeld | null = null
  let isReplaced = true
  return {
    /** @purity non-pure */
    noteReplaced: (): void => void (isReplaced = true),
    /** @purity non-pure */
    follow(settings: DocumentSettings, tables: TableViewsHeld, open: (table: VisibilityTable, isReplaced: boolean) => void): void {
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
function searchWindowClosingFollower() {
  let wasShown = false
  return /** @purity non-pure */ (isShown: boolean): boolean => {
    const isClosed = wasShown && !isShown
    wasShown = isShown
    return isClosed
  }
}

type Diagnosis = { readonly readReportTaskUids: () => ReadonlySet<number> | null; readonly startDelayDiagnosis: () => void }

type CreatedTasks = ReturnType<typeof createdTasksKeeper>

// Spec: CM-112, UN-20, TV-6, TV-8, SJ-0, IMPS-1863
/** @purity non-pure */
function tableViewWriterOf(hands: TableViewWriterHands, windows: HeldTableWindows, views: () => TableViewsHeld, judged: { readonly diagnosis: Diagnosis; readonly created: CreatedTasks }) {
  /** @purity non-pure */
  const writeViews = (changes: TableViewChanges, frame: FrameValues | null = hands.readValues()): void => {
    const writes = tableViewWrites(hands.readHeld().document, views(), changes)
    if (writes.length > 0 && frame !== null) hands.writeDocument(writes, frame)
  }
  /** @purity non-pure */
  const jumpViewWrites = (taskUid: number): readonly DocumentCommand[] => {
    const document = hands.readHeld().document
    const of = { reportTaskUids: judged.diagnosis.readReportTaskUids(), created: judged.created.read() }
    return tableViewWrites(document, views(), jumpViewChangesOf(views(), document.scheduleData, taskUid, { ...of, letGo: scheduleFilterLetGoOf })).filter((one) => one.type === 'editTableWindow')
  }
  return {
    writeViews,
    jumpViewWrites,
    letScheduleFilterGo: (table: VisibilityTable, frame: FrameValues | null = hands.readValues()): void =>
      writeViews({ [table]: viewWithFilterOff(views()[table], scheduleFilterLetGoOf) }, frame),
    /** @purity non-pure */
    holdSearchStep(step: { readonly panel: SearchWindowSession; readonly view: TableView }, frame: FrameValues): void {
      writeViews({ searchWindow: step.view }, frame)
      windows.holdSearchWindow(step.panel)
    },
    turnOffEveryFilter: (frame: FrameValues | null): void =>
      writeViews(Object.fromEntries(VISIBILITY_TABLES.map((table) => [table, viewWithFilterOff(views()[table], scheduleFilterLetGoOf)])), frame),
  }
}

// Spec: OP-18, TV-7, TV-8, TV-9
// Why: once at the head of a frame: a closed search panel lets its filter go, and a filter come on opens its window.
/** @purity non-pure */
function frameFollowerOf(hands: FrameFollowerHands, windows: HeldTableWindows, views: () => TableViewsHeld, held: { readonly diagnosis: Diagnosis; readonly created: CreatedTasks; readonly letGo: (table: VisibilityTable) => void }) {
  const filters = appliedFilterFollower()
  const isSearchWindowClosed = searchWindowClosingFollower()
  const opener = { hands, windows, startDelayDiagnosis: held.diagnosis.startDelayDiagnosis }
  const isSearchWindowShown = (): boolean => hands.readSession().screen.currentSearchWindowDisplayState.kind !== 'hidden'
  return {
    /** @purity non-pure */
    followFrame(): void {
      if (isSearchWindowClosed(isSearchWindowShown()) && isFilteredByChecks(views().searchWindow)) held.letGo('searchWindow')
      const document = hands.readHeld().document
      const visibilities = views()
      held.created.keepWithin(taskUidsOf(document.scheduleData), appliedTablesOf(visibilities).length > 0)
      filters.follow(settingsOf(document), visibilities, (table, isReplaced) => openTableWindowMinimized(table, opener, isReplaced))
      isSearchWindowClosed(isSearchWindowShown())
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
export function shownTasksHoldOf(hands: ShownTasksHoldHands, windows: HeldTableWindows, diagnosis: Diagnosis) {
  const viewsOf = tableViewsKeeper()
  const created = createdTasksKeeper()
  const shownSetOf = shownSetKeeper()
  const views = (): TableViewsHeld => viewsOf(settingsOf(hands.readHeld().document), created.read())
  const visibilities = (): TableViewsHeld => views()
  const isFiltered = (): boolean => appliedTablesOf(visibilities()).length > 0
  /** @purity non-pure */
  const shownSet = (drawn?: Schedule): ReadonlySet<number> | null => {
    const held = hands.readHeld().document.scheduleData
    const schedule = drawn ?? held
    return shownSetOf(schedule, visibilities(), diagnosis.readReportTaskUids(), created.readFor(held, schedule))
  }
  const writer = tableViewWriterOf(hands, windows, views, { diagnosis, created })
  return {
    ...writer,
    ...frameFollowerOf(hands, windows, views, { diagnosis, created, letGo: writer.letScheduleFilterGo }),
    shownSet,
    views,
    visibilities,
    appliedTables: (): readonly VisibilityTable[] => appliedTablesOf(visibilities()),
    holdCreatedTasks: (before: Schedule, after: Schedule): void => created.note(before, after, isFiltered()),
    agentHolder: (): NonNullable<AgentApiSeams['shownTasks']> => agentShownTasksHolderOf(visibilities, { shownSet, jumpViewWrites: writer.jumpViewWrites }),
  }
}

export type ShownTasksHold = ReturnType<typeof shownTasksHoldOf>

// Spec: AM-26, AM-27, SJ-0, UN-20
// Why: AM-16 writes the view changes in its own SJ-2 write (one undo step); holdJumpTarget is
// left to the frame loop, which owes the landing (SJ-5).
/** @purity non-pure */
function agentShownTasksHolderOf(
  visibilities: () => TableViewsHeld,
  hold: { readonly shownSet: () => ReadonlySet<number> | null; readonly jumpViewWrites: (taskUid: number) => readonly DocumentCommand[] },
): NonNullable<AgentApiSeams['shownTasks']> {
  return {
    /** @purity non-pure */
    readShownTasks: () => {
      const shown = hold.shownSet()
      const filteringTableWindows = appliedTablesOf(visibilities())
      return shown === null ? { filteringTableWindows } : { drawnTaskUids: [...shown], filteringTableWindows }
    },
    jumpViewWrites: hold.jumpViewWrites,
    holdJumpTarget: () => undefined,
  }
}
