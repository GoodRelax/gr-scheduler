// CR-721 spec-only stage: one small document, the Search Window session over it, and the report window over a fixed report.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import type { DisplayLanguage, SearchPanelView } from '../../src/adapter/screen-renderer/screen-renderer'
import {
  searchPanelAfterFilterChange,
  searchPanelAfterFilterEntry,
  searchPanelFromSession,
  searchPanelWithFilterOpened,
  type SearchFilterChange,
} from '../../src/adapter/screen-renderer/search-panel'
import {
  OPENED_DELAY_DIAGNOSTICS_REPORT,
  delayDiagnosticsReportAfterEntry,
  delayDiagnosticsReportFromWindow,
  type DelayDiagnosticsReportView,
  type DelayDiagnosticsReportWindow,
} from '../../src/adapter/screen-renderer/delay-diagnostics-report'
import type { DelayDiagnosticsReport, ScheduleData } from '../../src/entity/document-model/schedule/schedule'
import type { ScreenRect } from '../../src/entity/layout-engine/screen-regions/screen-regions'
import {
  advanceScreenSession,
  emptyScreenSession,
  emptySearchPanelSession,
  NO_ROW_CHECKED,
  type ScreenSession,
  type SearchPanelSession,
  type SessionEvent,
  type TableView,
} from '../../src/use-case/advance-screen-session/advance-screen-session'

export { OPENED_DELAY_DIAGNOSTICS_REPORT }
export type { DelayDiagnosticsReportWindow, SearchPanelSession, SearchPanelView, TableView }

type Loose = Record<string, unknown>

const TEMPLATE = JSON.parse(
  readRepoFile(join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'), 'utf8'),
) as { readonly scheduleData: Loose }
const firstOf = (key: string): Loose => ((TEMPLATE.scheduleData[key] as readonly Loose[])[0] ?? {}) as Loose
const D = (day: string): string => `${day}T00:00:00`

export function found<T>(value: T | undefined | null, what: string): T {
  if (value === undefined || value === null) throw new Error(`missing: ${what}`)
  return value
}

// Why: two nameless-free tasks on one task group; the states differ so a state filter has something to drop.
const TASKS: readonly { readonly uid: number; readonly name: string; readonly start: string; readonly actualStart: string | null }[] = [
  { uid: 1, name: 'Alpha', start: '2026-04-01', actualStart: D('2026-04-01') },
  { uid: 2, name: 'Bravo', start: '2026-04-02', actualStart: null },
  { uid: 3, name: 'Charlie', start: '2026-04-03', actualStart: null },
]
const G_ONE = 'g-one'

// Why: the beta shape -- an absent value is an absent key, a task names its task group in grs.taskGroupId and holds
// its style there, and a comment box with no chosen look holds the theme look (the converter's reading of the nulls).
const {
  resources: _resources,
  assignments: _assignments,
  highlightBoxes: _highlightBoxes,
  baselineTasks: _baselineTasks,
  passthroughTasks: _passthroughTasks,
  passthroughResources: _passthroughResources,
  passthroughAssignments: _passthroughAssignments,
  ...TEMPLATE_REST
} = TEMPLATE.scheduleData
const {
  parentTaskUid: _parentTaskUid,
  predecessorLinks: _predecessorLinks,
  notes: _notes,
  deadline: _deadline,
  percentComplete: _percentComplete,
  actualStart: _actualStart,
  stop: _stop,
  actualFinish: _actualFinish,
  resume: _resume,
  resumeValid: _resumeValid,
  ...FIRST_TASK
} = firstOf('tasks')
const {
  parentTaskGroupId: _parentTaskGroupId,
  representativeTaskUid: _representativeTaskUid,
  showMode: _showMode,
  ...FIRST_TASK_GROUP
} = firstOf('taskGroups')
const THEME_COLOR = { type: 'theme' } as const

export const SCHEDULE = {
  ...TEMPLATE_REST,
  tasks: TASKS.map((spec) => ({
    ...FIRST_TASK,
    uid: spec.uid,
    siblingIndex: spec.uid,
    name: spec.name,
    start: D(spec.start),
    finish: D(spec.start),
    milestone: false,
    ...(spec.actualStart === null ? {} : { actualStart: spec.actualStart }),
    grs: { ...(FIRST_TASK['grs'] as Loose), taskGroupId: G_ONE },
  })),
  taskGroups: [{ ...FIRST_TASK_GROUP, id: G_ONE, siblingIndex: 0, name: 'Row' }],
  commentBoxes: [
    {
      id: 'c-1',
      text: 'First note',
      style: {
        fill: { color: THEME_COLOR, opacityPercent: 100 },
        stroke: { color: THEME_COLOR, opacityPercent: 100, widthPx: 1 },
        font: { color: THEME_COLOR, sizePx: 10 },
      },
      leaderTarget: { type: 'freePoint', dateTime: D('2026-04-02'), taskGroupId: G_ONE, taskGroupTopOffsetPercent: 50 },
      bodyOffsetPx: { dx: 0, dy: 0 },
    },
  ],
} as unknown as ScheduleData

export const CANVAS: ScreenRect = { x: 0, y: 56, width: 1000, height: 600 }

const step = (session: ScreenSession, type: string): ScreenSession =>
  advanceScreenSession(session, { type } as unknown as SessionEvent).state

export function sessionIn(language: DisplayLanguage): ScreenSession {
  const shown = step(emptyScreenSession, 'searchEntryPressed')
  return { ...shown, screen: { ...shown.screen, screenLanguage: language, helpLanguage: language } } as unknown as ScreenSession
}

// Why: CR-723 -- the table view (Visibility column, Schedule Filter, column filters, sort) is the document's, the panel
// holds only the screen's own values, so a case carries both together as one pane and threads it through the steps.
export const NO_VIEW: TableView = NO_ROW_CHECKED

export interface Pane {
  readonly panel: SearchPanelSession
  readonly view: TableView
}

export const TASK_PANEL: Pane = { panel: { ...emptySearchPanelSession, table: 'tasks' }, view: NO_VIEW }
export const COMMENT_PANEL: Pane = { panel: { ...emptySearchPanelSession, table: 'commentBoxes' }, view: NO_VIEW }
export const TASK_UIDS: readonly number[] = TASKS.map((one) => one.uid)

export function viewOf(pane: Pane, language: DisplayLanguage = 'ja'): SearchPanelView {
  return found(searchPanelFromSession(sessionIn(language), pane.panel, pane.view, SCHEDULE, CANVAS), 'a view of a shown panel')
}

export const opened = (column: string, pane: Pane = TASK_PANEL, language: DisplayLanguage = 'ja'): Pane => ({
  panel: found(searchPanelWithFilterOpened(sessionIn(language), pane.panel, pane.view, column), `the panel after IC-122 on ${column}`),
  view: pane.view,
})

export const changed = (pane: Pane, change: SearchFilterChange, language: DisplayLanguage = 'ja'): Pane => ({
  panel: pane.panel,
  view: found(searchPanelAfterFilterChange(sessionIn(language), pane.panel, pane.view, change), `the view after ${JSON.stringify(change)}`),
})

export const pressed = (pane: Pane, entry: string, language: DisplayLanguage = 'ja'): Pane => ({
  panel: pane.panel,
  view: found(searchPanelAfterFilterEntry(sessionIn(language), pane.panel, pane.view, entry as never, SCHEDULE), `the view after ${entry}`),
})

export type ValuesMenu = Extract<NonNullable<SearchPanelView['filterMenu']>, { kind: 'values' }>

export function valuesOf(pane: Pane, language: DisplayLanguage = 'ja'): ValuesMenu {
  const menu = found(viewOf(pane, language).filterMenu, 'an open filter')
  if (menu.kind !== 'values') throw new Error(`the open filter of ${menu.column} is ${menu.kind}`)
  return menu
}

// Why: opens the column, takes one value off by the label it is shown with, and leaves the filter open.
export function withValueOff(column: string, label: string, pane: Pane = TASK_PANEL, language: DisplayLanguage = 'ja'): Pane {
  const there = opened(column, pane, language)
  const value = found(valuesOf(there, language).values.find((one) => one.label === label), `an item labeled ${label} in ${column}`).value
  return changed(there, { kind: 'value', column: column as never, value, isShown: false }, language)
}

export const columnOf = (view: SearchPanelView, column: string): SearchPanelView['columns'][number] =>
  found(view.columns.find((one) => one.column === column), `the heading of ${column}`)

// Why: the dictionary is the spec's own file; a word is read from it, never retyped here.
type Words = Record<DisplayLanguage, string>
export const WORDS = JSON.parse(readRepoFile(join(process.cwd(), 'docs', 'spec', '_source', 'display-words.json'), 'utf8')) as {
  readonly icons: readonly { readonly specTableRowId: string; readonly label: Words }[]
  readonly searchColumns: readonly { readonly specTableRowId: string; readonly text: Words }[]
  readonly searchPanel: readonly { readonly part: string; readonly text: Words }[]
  readonly planActualStates: readonly { readonly specTableRowId: string; readonly text: Words }[]
  readonly delayReportStatuses: readonly { readonly specTableRowId: string; readonly text: Words }[]
}
export const panelWordOf = (part: string, language: DisplayLanguage): string =>
  found(WORDS.searchPanel.find((one) => one.part === part), `search panel word ${part}`).text[language]
export const columnWordOf = (row: string, language: DisplayLanguage): string =>
  found(WORDS.searchColumns.find((one) => one.specTableRowId === row), `column word ${row}`).text[language]
export const iconWordOf = (row: string, language: DisplayLanguage): string =>
  found(WORDS.icons.find((one) => one.specTableRowId === row), `icon word ${row}`).label[language]

const reportTask = (uid: number, name: string, start: string, extra: Loose = {}): Loose => ({
  uid,
  name,
  start: `${start}T08:00:00`,
  finish: `${start}T17:00:00`,
  milestone: false,
  percentComplete: 0,
  ...extra,
})

export const REPORT_SCHEDULE = {
  tasks: [
    reportTask(1, 'Alpha', '2026-03-02'),
    reportTask(2, 'Bravo', '2026-01-05', { percentComplete: 40, actualStart: '2026-01-05T08:00:00' }),
    reportTask(3, 'Charlie', '2026-02-02'),
  ],
  // Why: CR-710 shows the T-314 quantities through 1d = Project.minutesPerDay (empty, so S-128 = 480 minutes, TX-8).
  project: {},
} as unknown as ScheduleData

// Why: CR-710 holds the quantities in working minutes (T-314); 480 is one working day of the fixture (S-128).
const QUANTITIES = { inheritedDelayMinutes: 480, selfDelayMinutes: 960, pushOutMinutes: 2400, terminalsReached: 2 }

export const REPORT: DelayDiagnosticsReport = {
  outcome: 'diagnosed',
  statusDate: '2026-01-02T00:00:00',
  findings: [
    { row: 'VC-3', kind: 'contradiction', layer: 1, uid: 1, name: 'Alpha', values: { start: '2026-03-02' }, proposedActualFinish: null },
  ],
  bottlenecks: [{ uid: 2, name: 'Bravo', ...QUANTITIES, path: [3, 2] }],
  terminalPushOuts: [],
  walls: [],
  unreliableCount: 0,
  markerStates: [
    { uid: 1, row: 'DG-1' },
    { uid: 2, row: 'DG-2' },
  ],
  settledPushOuts: [],
  derivedParentTasks: [],
  lateDays: [],
} as unknown as DelayDiagnosticsReport

const REPORT_SESSION = { screen: { screenLanguage: 'ja' } } as unknown as ScreenSession

// Why: the report window (screen only) and the report table's view (the document's), carried together as the panel is.
export interface ReportPane {
  readonly window: DelayDiagnosticsReportWindow
  readonly view: TableView
}

export const OPENED_REPORT: ReportPane = { window: OPENED_DELAY_DIAGNOSTICS_REPORT, view: NO_VIEW }

export const reportViewOf = (pane: ReportPane): DelayDiagnosticsReportView =>
  found(
    delayDiagnosticsReportFromWindow(REPORT_SESSION, pane.window, pane.view, REPORT, REPORT_SCHEDULE, { canvas: CANVAS, textSizeStep: 1 }),
    'a view of the report window',
  )

export function reportAfter(pane: ReportPane, entry: string, column: string | null): ReportPane {
  const after = found(
    delayDiagnosticsReportAfterEntry(pane.window, pane.view, entry as never, column, { report: REPORT, schedule: REPORT_SCHEDULE, language: 'ja' }),
    `the report after ${entry}`,
  )
  return { window: found(after.window, `the report window after ${entry}`), view: after.view }
}
