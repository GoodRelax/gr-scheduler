// File: AdvanceScreenSession: decides the tasks the Task Group Lanes draw under the Schedule Filter of the three tables' views, and the view writes that bring a task back (table T-353, SJ-0).
// @unit      UF-284  (docs/spec/05-07-design.md, table T-075)
// @component AdvanceScreenSession, layer UseCase (table T-062)
// @purity    pure

import type { DocumentSettings } from '../../entity/document-model/document-settings/document-settings'
import type { ScheduleData } from '../../entity/document-model/schedule/schedule'
import { listsOf, tableWindowEditOf, tableWindowOf, type DocumentCommand } from '../edit-document/edit-document'
import { VISIBILITY_TABLES, type TableView, type TableRowVisibility, type VisibilityTable } from './screen-values'

export type TableViewsHeld = { readonly [T in VisibilityTable]: TableView }

export type TableViewChanges = { readonly [T in VisibilityTable]?: TableView }

const NO_UIDS: readonly number[] = []

/** @purity pure */
export function isFilteredByChecks(window: TableRowVisibility): boolean {
  return window.isScheduleFilteredByChecks === true
}

/** @purity pure */
function isUnassignedCheckedIn(window: TableRowVisibility): boolean {
  return 'isUnassignedChecked' in window && window.isUnassignedChecked === true
}

type CheckedRows = 'checkedTaskUids' | 'checkedResourceUids'

// Spec: TV-2, TV-13, T-372
/** @purity pure */
function checkedUidsOf(window: TableRowVisibility, rows: CheckedRows): readonly number[] {
  const lists: { readonly [R in CheckedRows]?: readonly number[] } = window
  return lists[rows] ?? NO_UIDS
}

/** @purity pure */
export function taskUidsOf(schedule: ScheduleData): ReadonlySet<number> {
  return new Set(listsOf(schedule).tasks.map((task) => task.uid))
}

/** @purity pure */
function resourceUidsByTask(schedule: ScheduleData): ReadonlyMap<number, readonly number[]> {
  const byTask = new Map<number, number[]>()
  for (const one of listsOf(schedule).assignments) {
    if (one.taskUid === undefined || one.resourceUid === undefined) continue
    byTask.set(one.taskUid, [...(byTask.get(one.taskUid) ?? []), one.resourceUid])
  }
  return byTask
}

/** @purity pure */
function isShownByResourceList(resourceUids: readonly number[] | undefined, checked: ReadonlySet<number>, list: TableRowVisibility, isCreated: boolean): boolean {
  if (resourceUids === undefined || resourceUids.length === 0) return isCreated || isUnassignedCheckedIn(list)
  return resourceUids.some((uid) => checked.has(uid))
}

/** @purity pure */
function isShownByReport(taskUid: number, checked: ReadonlySet<number>, reportTaskUids: ReadonlySet<number> | null, isCreated: boolean): boolean {
  const isCarried = reportTaskUids?.has(taskUid) === true
  if (!isCarried) return isCreated
  return checked.has(taskUid)
}

// Spec: TV-1, TV-2, TV-7, TV-13
/** @purity pure */
export function shownTaskUidsOf(
  schedule: ScheduleData,
  search: TableRowVisibility,
  report: TableRowVisibility,
  reportTaskUids: ReadonlySet<number> | null,
  resourceList: TableRowVisibility,
  createdWhileFiltered: ReadonlySet<number>,
): ReadonlySet<number> | null {
  const [isSearchOn, isReportOn, isListOn] = [isFilteredByChecks(search), isFilteredByChecks(report), isFilteredByChecks(resourceList)]
  if (!isSearchOn && !isReportOn && !isListOn) return null
  const searchChecked = new Set(checkedUidsOf(search, 'checkedTaskUids'))
  const reportChecked = new Set(checkedUidsOf(report, 'checkedTaskUids'))
  const resourceChecked = new Set(checkedUidsOf(resourceList, 'checkedResourceUids'))
  const resourcesOf = isListOn ? resourceUidsByTask(schedule) : new Map<number, readonly number[]>()
  const shown = [...taskUidsOf(schedule)].filter(/** @purity pure */ (uid) => {
    const isCreated = createdWhileFiltered.has(uid)
    if (isSearchOn && !searchChecked.has(uid) && !isCreated) return false
    if (isReportOn && !isShownByReport(uid, reportChecked, reportTaskUids, isCreated)) return false
    return !isListOn || isShownByResourceList(resourcesOf.get(uid), resourceChecked, resourceList, isCreated)
  })
  return new Set(shown)
}

// Spec: TV-1, TV-11, AM-26
/** @purity pure */
export function appliedTablesOf(tables: TableViewsHeld): readonly VisibilityTable[] {
  return VISIBILITY_TABLES.filter((table) => isFilteredByChecks(tables[table]))
}

// Spec: TV-6
/** @purity pure */
function keysShownAgain(
  before: TableRowVisibility,
  after: TableRowVisibility,
  rows: CheckedRows,
): { readonly keys: readonly number[]; readonly isUnassigned: boolean } {
  if (!isFilteredByChecks(before) || !isFilteredByChecks(after) || before === after) return { keys: [], isUnassigned: false }
  const was = new Set(checkedUidsOf(before, rows))
  return {
    keys: checkedUidsOf(after, rows).filter((key) => !was.has(key)),
    isUnassigned: !isUnassignedCheckedIn(before) && isUnassignedCheckedIn(after),
  }
}

/** @purity pure */
function tasksOfResourcesShownAgain(schedule: ScheduleData, shown: ReturnType<typeof keysShownAgain>): readonly number[] {
  if (shown.keys.length === 0 && !shown.isUnassigned) return []
  const resources = new Set(shown.keys)
  const assigned = resourceUidsByTask(schedule)
  return [...taskUidsOf(schedule)].filter(/** @purity pure */ (uid) => {
    const of = assigned.get(uid) ?? []
    return of.length === 0 ? shown.isUnassigned : of.some((resourceUid) => resources.has(resourceUid))
  })
}

// Spec: TV-6, SJ-2
/** @purity pure */
function tasksShownAgain(schedule: ScheduleData, before: TableViewsHeld, after: TableViewsHeld): readonly number[] {
  const present = taskUidsOf(schedule)
  const fromSearch = keysShownAgain(before.searchWindow, after.searchWindow, 'checkedTaskUids').keys
  const fromReport = keysShownAgain(before.delayDiagnosisReportWindow, after.delayDiagnosisReportWindow, 'checkedTaskUids').keys
  const fromResources = tasksOfResourcesShownAgain(schedule, keysShownAgain(before.resourceListWindow, after.resourceListWindow, 'checkedResourceUids'))
  return [...new Set([...fromSearch, ...fromReport, ...fromResources])].filter((uid) => present.has(uid))
}

// Spec: TV-6, SJ-0
/** @purity pure */
function viewWithKeyShown(view: TableView, key: number): TableView {
  const checked = checkedUidsOf(view, 'checkedTaskUids')
  if (checked.includes(key)) return view
  return { ...view, checkedTaskUids: [...checked, key] }
}

export type ScheduleFilterLetGo = (view: TableView) => TableView | null

// Spec: TV-8, SJ-0
/** @purity pure */
export function viewWithFilterOff(view: TableView, letGo: ScheduleFilterLetGo): TableView {
  return letGo(view) ?? view
}

// Spec: CM-112, UN-20, TV-6, IMPS-1864, IMPS-1865
// Why: the edit turns the stored window into the view; one with nothing to set or clear is no write.
/** @purity pure */
export function tableViewWriteParts(
  settings: DocumentSettings,
  schedule: ScheduleData,
  held: TableViewsHeld,
  changes: TableViewChanges,
): { readonly views: readonly DocumentCommand[]; readonly tasksShownAgain: readonly number[] } | null {
  const tables = VISIBILITY_TABLES.filter((table) => !isSameView(changes[table] ?? held[table], held[table]))
  if (tables.length === 0) return null
  const viewAfter = (table: VisibilityTable): TableView => changes[table] ?? held[table]
  const after = { searchWindow: viewAfter('searchWindow'), delayDiagnosisReportWindow: viewAfter('delayDiagnosisReportWindow'), resourceListWindow: viewAfter('resourceListWindow') }
  const shownAgain = tasksShownAgain(schedule, held, after)
  const views = tables
    .map((table) => tableWindowEditOf(table, tableWindowOf(settings, table), viewAfter(table)))
    .filter((edit) => 'set' in edit || 'clear' in edit)
  return { views, tasksShownAgain: shownAgain }
}

// Why: by content, so an entry answering an equal view writes no empty undo step.
/** @purity pure */
function isSameView(a: TableView, b: TableView): boolean {
  return a === b || JSON.stringify(a) === JSON.stringify(b)
}

// Spec: SJ-0, TV-13, UN-20
/** @purity pure */
export function jumpViewChangesOf(
  views: TableViewsHeld,
  schedule: ScheduleData,
  taskUid: number,
  judged: { readonly reportTaskUids: ReadonlySet<number> | null; readonly created: ReadonlySet<number>; readonly letGo: ScheduleFilterLetGo },
): TableViewChanges {
  const isCreated = judged.created.has(taskUid)
  const search = views.searchWindow
  const isSearchHiding = isFilteredByChecks(search) && !isCreated && !checkedUidsOf(search, 'checkedTaskUids').includes(taskUid)
  const report = views.delayDiagnosisReportWindow
  const isReportHiding = isFilteredByChecks(report) && !isShownByReport(taskUid, new Set(checkedUidsOf(report, 'checkedTaskUids')), judged.reportTaskUids, isCreated)
  const isCarried = judged.reportTaskUids?.has(taskUid) === true
  const list = views.resourceListWindow
  const resourceUids = resourceUidsByTask(schedule).get(taskUid)
  const isListHiding = isFilteredByChecks(list) && !isShownByResourceList(resourceUids, new Set(checkedUidsOf(list, 'checkedResourceUids')), list, isCreated)
  return {
    ...(isSearchHiding ? { searchWindow: viewWithKeyShown(views.searchWindow, taskUid) } : {}),
    ...(isReportHiding ? { delayDiagnosisReportWindow: isCarried ? viewWithKeyShown(views.delayDiagnosisReportWindow, taskUid) : viewWithFilterOff(views.delayDiagnosisReportWindow, judged.letGo) } : {}),
    ...(isListHiding ? { resourceListWindow: viewWithFilterOff(views.resourceListWindow, judged.letGo) } : {}),
  }
}

// Spec: TV-7
// Why: a task made while a filter is on enters the search table checked; the next view write keeps it in the list.
/** @purity pure */
export function searchViewWithCreated(view: TableView, created: ReadonlySet<number>): TableView {
  const held = checkedUidsOf(view, 'checkedTaskUids')
  const added = [...created].filter((uid) => !held.includes(uid))
  if (added.length === 0) return view
  return { ...view, checkedTaskUids: [...held, ...added] }
}
