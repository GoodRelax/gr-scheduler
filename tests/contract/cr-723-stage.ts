// CR-723 spec-only stage: a small document that carries the three tables' views, the seam names of CR-723 section 5 and the one write path.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { documentFromJson, jsonFromDocument } from '../../src/adapter/document-codec/document-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import type {
  ColumnFilter,
  ColumnSort,
  DocumentSettings,
  ResourceTableWindow,
  TaskTableWindow,
} from '../../src/entity/document-model/document-settings/document-settings'
import type { EditHistory } from '../../src/entity/document-model/edit-history/edit-history'
import { planDocumentChange } from '../../src/use-case/apply-document-change/document-change-plan'
import type { ChangeStep, DocumentCommand, SettingsLimits, WriteMoment } from '../../src/use-case/apply-document-change/apply-document-change'
import { undoEdit } from '../../src/use-case/undo-edit/undo-edit'
import { redoEdit } from '../../src/use-case/redo-edit/redo-edit'
import * as screenValues from '../../src/use-case/advance-screen-session/screen-values'
import type { TableWindow, VisibilityTable } from '../../src/use-case/advance-screen-session/screen-values'
import startupTemplate from '../../src/framework/single-html-shell/startup-template.json'

import { ALPHA, BRAVO, CHARLIE, DELTA, ECHO, GROUP, IDLE, SATO, TANAKA, templateCopy, type Loose } from './cr-723-fixture'
import { unbroken } from './spec-table'

export { ALPHA, BRAVO, CHARLIE, DELTA, ECHO, IDLE, SATO, TANAKA, templateCopy }
export type { Loose }
export type { ColumnFilter, ColumnSort, VisibilityTable }

const SPEC = join(process.cwd(), 'docs', 'spec')
const read = (...parts: string[]): string => unbroken(readRepoFile(join(SPEC, ...parts), 'utf8'))

export const REQUIREMENTS = read('01-04-requirements.md')
export const GLOSSARY = read('_assets', 'tbl-glossary.md')
export const AGENT_API_MEMBERS = read('_assets', 'tbl-agent-api-members.md')
export const SETTINGS_BOOK = read('_assets', 'tbl-settings.md')
export const SETTINGS_SOURCE = JSON.parse(readRepoFile(join(SPEC, '_source', 'settings.json'), 'utf8')) as unknown

export const TABLES: readonly VisibilityTable[] = ['searchWindow', 'delayDiagnosisReportWindow', 'resourceListWindow']

export const BUILT_VERSION: string = (startupTemplate as { schemaVersionUtc: string }).schemaVersionUtc

const TASK_DAYS: readonly (readonly [number, string, string])[] = [
  [ALPHA, '2026-01-05', '2026-01-09'],
  [BRAVO, '2026-01-06', '2026-01-08'],
  [CHARLIE, '2026-01-12', '2026-01-14'],
  [DELTA, '2026-01-13', '2026-01-16'],
  [ECHO, '2026-01-15', '2026-01-17'],
]
const NAMES: Readonly<Record<number, string>> = { [ALPHA]: 'Alpha', [BRAVO]: 'Bravo', [CHARLIE]: 'Charlie', [DELTA]: 'Delta', [ECHO]: 'Echo' }
const THEME = { type: 'theme' }

// Why: the beta GRS JSON (CR-851) of cr-723-fixture's five tasks and three resources: Sato carries Alpha and Charlie,
// Tanaka Bravo and Delta, Echo nobody, and Idle carries no task; an absent value is left out (JDG-3309).
/** @purity semi-pure-mutable */
export function scheduleFixture(): Loose {
  const scheduleData = templateCopy()['scheduleData'] as Loose
  const tasks = TASK_DAYS.map(([uid, from, to], at) => ({
    uid,
    name: NAMES[uid],
    start: `${from}T00:00:00`,
    finish: `${to}T00:00:00`,
    milestone: false,
    percentComplete: 0,
    siblingIndex: at,
    grs: {
      style: { taskShape: 'rectangle', fill: { color: THEME, opacityPercent: 100 }, stroke: { color: THEME, opacityPercent: 100, widthPx: 1 } },
      taskGroupId: GROUP,
    },
  }))
  const pairs: readonly (readonly [number, number])[] = [
    [ALPHA, SATO],
    [BRAVO, TANAKA],
    [CHARLIE, SATO],
    [DELTA, TANAKA],
  ]
  return {
    ...scheduleData,
    highestIssuedUid: 3000,
    project: { ...(scheduleData['project'] as Loose), statusDate: '2026-01-20T17:00:00' },
    tasks,
    resources: [SATO, TANAKA, IDLE].map((uid) => ({
      uid,
      name: uid === SATO ? 'Sato Hanako' : uid === TANAKA ? 'Tanaka Jiro' : 'Idle Ken',
      type: 1,
      isCostResource: false,
    })),
    assignments: pairs.map(([taskUid, resourceUid], at) => ({ uid: 2101 + at, taskUid, resourceUid })),
    taskGroups: [{ id: GROUP, name: 'Row', siblingIndex: 0, style: { color: THEME } }],
  }
}

/** @purity semi-pure-mutable */
export function documentText(settingsPart: Loose = {}, scheduleData: unknown = scheduleFixture()): string {
  const base = templateCopy()
  const settings = base['documentSettings'] as Loose
  return JSON.stringify({ ...base, scheduleData, documentSettings: { ...settings, ...settingsPart } })
}

// Spec: S-560, S-561, S-562, S-563, S-564, S-565, S-566, S-567, S-568, S-569, S-570, S-571, S-572
export const KEYS_OF: Readonly<Record<VisibilityTable, readonly string[]>> = {
  searchWindow: ['checkedTaskUids', 'columnFilters', 'columnSort', 'isScheduleFilteredByChecks'],
  delayDiagnosisReportWindow: ['checkedTaskUids', 'columnFilters', 'columnSort', 'isScheduleFilteredByChecks'],
  resourceListWindow: ['checkedResourceUids', 'columnFilters', 'columnSort', 'isScheduleFilteredByChecks', 'isUnassignedChecked'],
}

// Why: one reading of a table window with every value spelt out and an absent key read as its default (JDG-3309),
// so a case compares what the table holds, not how the file leaves a default out.
export interface TableVisibility {
  readonly isScheduleFilteredByChecks: boolean
  readonly checkedTaskUids: readonly number[]
  readonly checkedResourceUids: readonly number[]
  readonly isUnassignedChecked: boolean
}

export interface TableView {
  readonly visibility: TableVisibility
  readonly columnFilters: readonly ColumnFilter[]
  readonly columnSort: ColumnSort | null
}

// Spec: TV-2
export const NONE_CHECKED: TableVisibility = { isScheduleFilteredByChecks: false, checkedTaskUids: [], checkedResourceUids: [], isUnassignedChecked: false }
export const DEFAULT_VIEW: TableView = { visibility: NONE_CHECKED, columnFilters: [], columnSort: null }

export const view = (part: Partial<TableView> = {}): TableView => ({ ...DEFAULT_VIEW, ...part })

export const checked = (part: Partial<TableVisibility>): TableVisibility => ({ ...NONE_CHECKED, ...part })

// Why: T-372 names a date filter's ends firstDay and lastDay (days), and a status column hides status keys.
export const STATUS_FILTER: ColumnFilter = { type: 'values', column: 'progressStatus', hiddenValues: ['finished'], isBlankHidden: false }
export const DATE_FILTER: ColumnFilter = { type: 'dateRange', column: 'start', firstDay: '2026-04-02', lastDay: '2026-04-06' }
export const BY_RESOURCE: ColumnSort = { column: 'resourceNames', direction: 'descending' }

export const SEARCH_VIEW: TableView = view({
  visibility: checked({ checkedTaskUids: [ALPHA, BRAVO], isScheduleFilteredByChecks: true }),
  columnFilters: [STATUS_FILTER, DATE_FILTER],
  columnSort: BY_RESOURCE,
})
export const REPORT_VIEW: TableView = view({
  visibility: checked({ checkedTaskUids: [DELTA] }),
  columnFilters: [{ type: 'values', column: 'diagnosisStatus', hiddenValues: ['delay'], isBlankHidden: false }],
  columnSort: { column: 'taskName', direction: 'ascending' },
})
export const RESOURCE_VIEW: TableView = view({
  visibility: checked({ checkedResourceUids: [TANAKA], isUnassignedChecked: true, isScheduleFilteredByChecks: true }),
  columnFilters: [{ type: 'values', column: 'resourceName', isBlankHidden: true }],
  columnSort: { column: 'assignedTaskCount', direction: 'descending' },
})

/** @purity pure */
export function openedFrom(text: string): Document {
  const opened = documentFromJson(text, BUILT_VERSION)
  if (!opened.ok) throw new Error(`refused: ${JSON.stringify(opened.faults)}`)
  return opened.document
}

const isTaskTable = (table: VisibilityTable): boolean => table !== 'resourceListWindow'

// Why: the stored window of one table (T-372): a boolean is written, an empty list and an absent sort are left out (JDG-3309).
/** @purity pure */
export function windowText(table: VisibilityTable, one: TableView): Loose {
  const row: Loose = { isScheduleFilteredByChecks: one.visibility.isScheduleFilteredByChecks }
  if (isTaskTable(table)) {
    if (one.visibility.checkedTaskUids.length > 0) row['checkedTaskUids'] = one.visibility.checkedTaskUids
  } else {
    row['isUnassignedChecked'] = one.visibility.isUnassignedChecked
    if (one.visibility.checkedResourceUids.length > 0) row['checkedResourceUids'] = one.visibility.checkedResourceUids
  }
  if (one.columnFilters.length > 0) row['columnFilters'] = one.columnFilters
  if (one.columnSort !== null) row['columnSort'] = one.columnSort
  return row
}

/** @purity pure */
export function tableViewsText(views: Readonly<Record<VisibilityTable, TableView>>): Loose {
  return {
    searchWindow: windowText('searchWindow', views.searchWindow),
    delayDiagnosisReportWindow: windowText('delayDiagnosisReportWindow', views.delayDiagnosisReportWindow),
    resourceListWindow: windowText('resourceListWindow', views.resourceListWindow),
  }
}

export const VIEWS_SAVED: Readonly<Record<VisibilityTable, TableView>> = {
  searchWindow: SEARCH_VIEW,
  delayDiagnosisReportWindow: REPORT_VIEW,
  resourceListWindow: RESOURCE_VIEW,
}

/** @purity pure */
export function savedTextOf(document: Document): string {
  return jsonFromDocument(document)
}

/** @purity pure */
export function savedObjectOf(document: Document): Loose {
  return JSON.parse(jsonFromDocument(document)) as Loose
}

/** @purity pure */
export function tableViewsIn(saved: Loose): Record<string, Loose> {
  return (((saved['documentSettings'] ?? {}) as Loose)['tableWindows'] ?? {}) as Record<string, Loose>
}

// Spec: CM-112
// Why: the beta carrier of CM-92's whole-view write (JDG-3267): editTableWindow sets every value the view holds and clears every list or sort it leaves empty.
export function setTableView(table: VisibilityTable, one: TableView): DocumentCommand {
  const set = windowText(table, one)
  const lists = isTaskTable(table) ? ['checkedTaskUids', 'columnFilters', 'columnSort'] : ['checkedResourceUids', 'columnFilters', 'columnSort']
  const clear = lists.filter((key) => !(key in set)).map((key) => `/${key}`)
  return { type: 'editTableWindow', tableWindow: table, set, ...(clear.length === 0 ? {} : { clear }) } as unknown as DocumentCommand
}

/** @purity pure */
function readingOf(held: TableWindow): TableView {
  const row = held as Partial<TaskTableWindow & ResourceTableWindow>
  return {
    visibility: {
      isScheduleFilteredByChecks: row.isScheduleFilteredByChecks ?? false,
      checkedTaskUids: row.checkedTaskUids ?? [],
      checkedResourceUids: row.checkedResourceUids ?? [],
      isUnassignedChecked: row.isUnassignedChecked ?? false,
    },
    columnFilters: row.columnFilters ?? [],
    columnSort: row.columnSort ?? null,
  }
}

// Why: until the seam is exported a call throws, so the case reds for the right reason.
/** @purity pure */
export function tableViewOf(settings: DocumentSettings | undefined, table: VisibilityTable): TableView {
  const seam = (screenValues as unknown as { tableViewOf?: (settings: DocumentSettings, table: VisibilityTable) => TableWindow }).tableViewOf
  if (seam === undefined) throw new Error('the seam tableViewOf(settings, table) is not exported from use-case/advance-screen-session/screen-values')
  return readingOf(seam(settings ?? {}, table))
}

/** @purity pure */
export function viewsOf(document: Document): Readonly<Record<VisibilityTable, TableView>> {
  return {
    searchWindow: tableViewOf(document.documentSettings, 'searchWindow'),
    delayDiagnosisReportWindow: tableViewOf(document.documentSettings, 'delayDiagnosisReportWindow'),
    resourceListWindow: tableViewOf(document.documentSettings, 'resourceListWindow'),
  }
}

const LIMITS: SettingsLimits = { zoomMin: 0.02, zoomMax: 64, taskGroupAreaWidthWithoutPanels: 982 }
export const CALM: WriteMoment = { gestureInFlight: false, editingInPlace: false, questionAsked: false, deliveringNotices: false }
const HISTORY_LIMITS = { maxSteps: 50, maxTotalSizeBytes: 64 * 1024 * 1024 }
export const EMPTY_HISTORY: EditHistory<ChangeStep> = { done: [], undone: [] }

export interface Held {
  readonly document: Document
  readonly history: EditHistory<ChangeStep>
}

export const heldOf = (document: Document): Held => ({ document, history: EMPTY_HISTORY })

// Spec: FR-031
/** @purity pure */
export function written(held: Held, commands: readonly DocumentCommand[]): Held {
  const plan = planDocumentChange({
    defaultTaskGroupName: 'Row',
    newTaskGroupId: '00000000-0000-4000-8000-0000000000f1',
    document: held.document,
    expectedStamp: held.document.documentStamp,
    commands,
    moment: CALM,
    history: held.history,
    historyLimits: HISTORY_LIMITS,
    settingsLimits: LIMITS,
    editedBy: 'tester',
    updatedAt: '2026-10-11T00:00:00Z',
  })
  if (!plan.ok) throw new Error(`refused: ${JSON.stringify(plan.refusal)}`)
  return { document: plan.document, history: plan.history }
}

/** @purity pure */
export function undone(held: Held): Held {
  const outcome = undoEdit(held)
  if (!outcome.undone) throw new Error('nothing to undo')
  return outcome.next
}

/** @purity pure */
export function redone(held: Held): Held {
  const outcome = redoEdit(held)
  if (!outcome.redone) throw new Error('nothing to redo')
  return outcome.next
}

export const stepsOf = (held: Held): number => held.history.done.length
