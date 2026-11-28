// CR-798 / CR-800 spec-only contract: every row of the three tables starts unchecked (TV-2, TV-9, TV-13, S-561, S-565, S-569, S-570), the Schedule Filter draws only the checked rows (TV-1, TV-2, TV-13), the eye is off only while nothing is checked and works with every row checked (TV-5), the check column holds a heading box and no funnel (SV-7, SQ-10, DT-8, RQ-1), the box checks the listed rows and then clears every row (SQ-10), the check column keeps no column filter (S-562) and a jump to an undrawn task checks its row (SJ-0).

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { documentFromJson, jsonFromDocument } from '../../src/adapter/document-codec/document-codec'
import {
  OPENED_DELAY_DIAGNOSTICS_REPORT,
  delayDiagnosticsReportAfterEntry,
  delayDiagnosticsReportAfterFilterChange,
  delayDiagnosticsReportFromWindow,
  type DelayDiagnosticsReportView,
  type DelayDiagnosticsReportWindow,
} from '../../src/adapter/screen-renderer/delay-diagnostics-report'
import type { DisplayLanguage, SearchFilterChange, SearchPanelView } from '../../src/adapter/screen-renderer/screen-renderer'
import {
  searchPanelAfterFilterChange,
  searchPanelAfterFilterEntry,
  searchPanelFromSession,
  searchPanelWithFilterOpened,
} from '../../src/adapter/screen-renderer/search-panel'
import {
  OPENED_RESOURCE_LIST,
  resourceListAfterEntry,
  resourceListAfterFilterChange,
  resourceListFromWindow,
  type ResourceListView,
} from '../../src/adapter/screen-renderer/resource-list'
import type { DelayDiagnosticsReport, ScheduleData } from '../../src/entity/document-model/schedule/schedule'
import type { ResourceTableWindow, TaskTableWindow } from '../../src/entity/document-model/document-settings/document-settings'
import type { DocumentCommand } from '../../src/use-case/edit-document/edit-document'
import type { Document } from '../../src/entity/document-model/document/document'
import type { ScreenRect } from '../../src/entity/layout-engine/screen-regions/screen-regions'
import { tableViewsOnTheirColumns } from '../../src/adapter/screen-renderer/screen-renderer'
import { drawnTaskUidsOf, shownTasksHoldOf } from '../../src/framework/single-html-shell/shown-tasks-hold'
import startupTemplate from '../../src/framework/single-html-shell/startup-template.json'
import {
  NO_ROW_CHECKED,
  advanceScreenSession,
  emptyScreenSession,
  emptySearchPanelSession,
  type ScreenSession,
  type SearchPanelSession,
  type SessionEvent,
  tableViewOf,
} from '../../src/use-case/advance-screen-session/advance-screen-session'

import { ALPHA, BRAVO, CHARLIE, DELTA, ECHO, IDLE, SATO, TANAKA, documentText } from './cr-723-fixture'
import { specTable, unbroken } from './spec-table'

type Loose = Record<string, unknown>
type TableName = 'searchWindow' | 'delayDiagnosisReportWindow' | 'resourceListWindow'
// Why: the beta table window holds its checks itself (CR-851: the alpha visibility folded into TaskTableWindow / ResourceTableWindow).
type Visibility = TaskTableWindow & ResourceTableWindow

const SPEC = join(process.cwd(), 'docs', 'spec')
const read = (...parts: string[]): string => unbroken(readRepoFile(join(SPEC, ...parts), 'utf8'))
const REQUIREMENTS = read('01-04-requirements.md')
const GLOSSARY = read('_assets', 'tbl-glossary.md')
const SETTINGS_BOOK = read('_assets', 'tbl-settings.md')

const cellOf = (table: string, id: string, heading: string): string => {
  const row = specTable(table).rows.find((one) => one.id === id)
  if (row === undefined) throw new Error(`table ${table} has no row ${id}`)
  return unbroken(row.by[heading] ?? '')
}

const found = <T>(value: T | undefined | null, what: string): T => {
  if (value === undefined || value === null) throw new Error(`missing: ${what}`)
  return value
}

const TV_2_STARTS = '`GRS` は、初めはどの表のどの行のチェックも外しておくこと（「非表示」）。'
const TV_2_KEPT = '`GRS` は、文書に、チェックの入った行の一覧を持たせること'
const TV_5_NOTHING_CHECKED = '表で日程抽出しておらず、表にチェックの入った行が 1 つも無い間、`GRS` は、`IC-143` を効かなくすること（`FR-092`）。'
const TV_5_STAYS_ON = '表で日程抽出している間、行をすべて「表示」にしたときも、すべての行のチェックを外したときも、`GRS` は、日程抽出したままにすること'
const TV_9_DEFAULT = '見え方を持たない文書（新規・MSPDI）に置き換えたとき、`GRS` は、3 つの表の見え方を既定 —— どの行もチェックが外れ（「非表示」）'
const TV_13_UNASSIGNED = '`GRS` は、（担当なし）の行のチェックも、初めは外しておくこと（`TV-2`）。'
const SV_7_NO_ENTRANCE = '`GRS` は、[表示] の列の見出しに、`IC-122` を置かずに、見出しのチェックボックスだけを置くこと（`SQ-10`）。'
const SV_7_NO_GREEN = '`GRS` は、[表示] の列の見出しのセルを、列のフィルタを掛けている列の緑（`S-183`）で塗らないこと。'
const SQ_10_HEADING_STATES =
  '`GRS` は、`SQ-10` の見出しのセルに、入っている・空 の 2 つの状態のチェックボックスだけを置くこと。'
const SQ_10_HEADING_ADD = '`SQ-10` の見出しのチェックボックスが空の間、見出しのチェックボックスを押したとき、`GRS` は、一覧に出ているすべての行にだけチェックを入れること（一覧に出ていない行は変えない）。'
const SQ_10_HEADING_CLEAR = '`SQ-10` の見出しのチェックボックスが入っている間、見出しのチェックボックスを押したとき、`GRS` は、表のすべての行（語や列のフィルタで一覧に出ていない行を含む）のチェックを外すこと。'
const SJ_0_CHECK = '検索の表とレポートの表で、飛ぶ先のタスクの行だけを「表示」にすること（チェックを入れる）。'
const S_562_NONE = '表示の列（表 T-331 の `SQ-10`・表 T-347 の `DT-8`・表 T-371 の `RQ-1`）は列のフィルタを持たない（`SV-7`）'

describe('CR-798 the manuscript these cases are driven by', () => {
  it('T-353, T-330 and T-203 still say it, word for word', () => {
    expect(cellOf('T-353', 'TV-2', '定め')).toContain(TV_2_STARTS)
    expect(cellOf('T-353', 'TV-2', '定め')).toContain(TV_2_KEPT)
    expect(cellOf('T-353', 'TV-5', '定め')).toContain(TV_5_NOTHING_CHECKED)
    expect(cellOf('T-353', 'TV-5', '定め')).toContain(TV_5_STAYS_ON)
    expect(cellOf('T-353', 'TV-9', '定め')).toContain(TV_9_DEFAULT)
    expect(cellOf('T-353', 'TV-13', '定め')).toContain(TV_13_UNASSIGNED)
    expect(cellOf('T-330', 'SV-7', '定め')).toContain(SV_7_NO_ENTRANCE)
    expect(cellOf('T-330', 'SV-7', '定め')).toContain(SV_7_NO_GREEN)
    expect(cellOf('T-331', 'SQ-10', '書き方')).toContain(SQ_10_HEADING_STATES)
    expect(cellOf('T-331', 'SQ-10', '書き方')).toContain(SQ_10_HEADING_ADD)
    expect(cellOf('T-331', 'SQ-10', '書き方')).toContain(SQ_10_HEADING_CLEAR)
    expect(cellOf('T-332', 'SJ-0', '定め')).toContain(SJ_0_CHECK)
    expect(SETTINGS_BOOK).toContain(S_562_NONE)
    expect(GLOSSARY).toContain('| IC-125 |')
    expect(GLOSSARY).toContain('| IC-126 |')
    expect(REQUIREMENTS).toContain('| SQ-10 |')
  })

  it('S-561 / S-565 / S-569 / S-570 name the saved keys and their defaults', () => {
    // Why: S-561 / S-565 / S-569 / S-570 are retired (CR-851): the beta rows S-635 / S-636 / S-637 name the three
    // windows and table T-372 their check fields; a beta row prints no default (an absent list checks nothing, an absent
    // isUnassignedChecked is false), as the cr-723 verdict drives the new rows.
    const row = (id: string): string => SETTINGS_BOOK.split('\n').find((line) => line.startsWith(`| ${id} |`)) ?? ''
    const field = (shape: string, key: string): string =>
      SETTINGS_BOOK.split('\n').find((line) => line.startsWith(`| \`${shape}\` | \`${key}\` |`)) ?? ''
    expect(row('S-635')).toContain('`tableWindows.searchWindow` | `TaskTableWindow` | — |')
    expect(row('S-636')).toContain('`tableWindows.delayDiagnosisReportWindow` | `TaskTableWindow` | — |')
    expect(row('S-637')).toContain('`tableWindows.resourceListWindow` | `ResourceTableWindow` | — |')
    expect(field('TaskTableWindow', 'checkedTaskUids')).toContain('`Uid` の配列')
    expect(field('ResourceTableWindow', 'checkedResourceUids')).toContain('`Uid` の配列')
    expect(field('ResourceTableWindow', 'isUnassignedChecked')).toContain('真偽')
  })
})

const TEMPLATE_VERSION = startupTemplate.schemaVersionUtc
const CANVAS: ScreenRect = { x: 0, y: 56, width: 1000, height: 600 }
const LAYOUT = { canvas: CANVAS, textSizeStep: 1 }
const ALL_TASKS: readonly number[] = [ALPHA, BRAVO, CHARLIE, DELTA, ECHO]
const ALL_RESOURCES: readonly number[] = [SATO, TANAKA, IDLE]
const UNASSIGNED = 'unassigned'

function openedFrom(text: string): Document {
  const opened = documentFromJson(text, TEMPLATE_VERSION)
  if (!opened.ok) throw new Error(`refused: ${JSON.stringify(opened.faults)}`)
  return opened.document
}

// Why: Alpha and Charlie are Sato's, Bravo and Delta Tanaka's, Echo is nobody's and Idle carries no task (cr-723-fixture).
const WITHOUT_VIEWS = documentText({ tableWindows: undefined })
const DOCUMENT = openedFrom(WITHOUT_VIEWS)
const SCHEDULE: ScheduleData = DOCUMENT.scheduleData

const startOf = (table: TableName, document: Document = DOCUMENT): Visibility => tableViewOf(document.documentSettings ?? {}, table)

const visibilityOf = (part: Partial<Visibility>): Visibility => ({ ...NO_ROW_CHECKED, ...part })
const viewWith = (view: Visibility, part: Partial<Visibility>): Visibility => ({ ...view, ...part })
const sorted = (uids: readonly number[]): readonly number[] => [...uids].sort((a, b) => a - b)

const step = (session: ScreenSession, type: string): ScreenSession => advanceScreenSession(session, { type } as unknown as SessionEvent).state

function sessionIn(language: DisplayLanguage = 'ja'): ScreenSession {
  const shown = step(emptyScreenSession, 'searchEntryPressed')
  return { ...shown, screen: { ...shown.screen, screenLanguage: language, helpLanguage: language } } as unknown as ScreenSession
}

interface Pane {
  readonly panel: SearchPanelSession
  readonly view: Visibility
}

const searchPane = (view: Visibility = startOf('searchWindow'), word = ''): Pane => ({ panel: { ...emptySearchPanelSession, table: 'tasks', word }, view })

const searchViewOf = (pane: Pane): SearchPanelView =>
  found(searchPanelFromSession(sessionIn(), pane.panel, pane.view, SCHEDULE, CANVAS), 'a view of the shown Search Panel')

const searchRowUids = (view: SearchPanelView): readonly number[] => view.rows.map((one) => (one.target.kind === 'task' ? one.target.taskUid : -1))

const searchOpened = (pane: Pane, column: string): Pane => ({
  panel: found(searchPanelWithFilterOpened(sessionIn(), pane.panel, pane.view, column), `the panel after IC-122 on ${column}`),
  view: pane.view,
})

const searchPressed = (pane: Pane, entry: string): Pane => ({
  panel: pane.panel,
  view: found(searchPanelAfterFilterEntry(sessionIn(), pane.panel, pane.view, entry as never, SCHEDULE), `the view after ${entry}`),
})

const searchChanged = (pane: Pane, change: SearchFilterChange): Pane => ({
  panel: pane.panel,
  view: found(searchPanelAfterFilterChange(sessionIn(), pane.panel, pane.view, change), `the view after ${JSON.stringify(change)}`),
})

const reportTask = (uid: number, name: string, start: string, extra: Loose = {}): Loose => ({
  uid,
  name,
  start: `${start}T08:00:00`,
  finish: `${start}T17:00:00`,
  milestone: false,
  percentComplete: 0,
  ...extra,
})

const REPORT_SCHEDULE = {
  tasks: [
    reportTask(ALPHA, 'Alpha', '2026-03-02'),
    reportTask(BRAVO, 'Bravo', '2026-01-05', { percentComplete: 40, actualStart: '2026-01-05T08:00:00' }),
    reportTask(CHARLIE, 'Charlie', '2026-02-02'),
  ],
  project: {},
} as unknown as ScheduleData

const REPORT = {
  outcome: 'diagnosed',
  statusDate: '2026-01-02T00:00:00',
  findings: [{ row: 'VC-3', kind: 'contradiction', layer: 1, uid: ALPHA, name: 'Alpha', values: { start: '2026-03-02' }, proposedActualFinish: null }],
  bottlenecks: [
    {
      uid: BRAVO,
      name: 'Bravo',
      inheritedDelayMinutes: 480,
      selfDelayMinutes: 960,
      pushOutMinutes: 2400,
      terminalsReached: 2,
      path: [CHARLIE, BRAVO],
    },
  ],
  terminalPushOuts: [],
  walls: [],
  unreliableCount: 0,
  markerStates: [
    { uid: ALPHA, row: 'DG-1' },
    { uid: BRAVO, row: 'DG-2' },
  ],
  settledPushOuts: [],
  derivedParentTasks: [],
  lateDays: [],
} as unknown as DelayDiagnosticsReport

interface ReportPane {
  readonly window: DelayDiagnosticsReportWindow
  readonly view: Visibility
}

const reportPane = (view: Visibility = startOf('delayDiagnosisReportWindow'), word = ''): ReportPane => ({
  window: { ...OPENED_DELAY_DIAGNOSTICS_REPORT, panel: { ...OPENED_DELAY_DIAGNOSTICS_REPORT.panel, word } },
  view,
})

const reportViewOf = (pane: ReportPane): DelayDiagnosticsReportView =>
  found(
    delayDiagnosticsReportFromWindow({ screen: { screenLanguage: 'ja' } } as unknown as ScreenSession, pane.window, pane.view, REPORT, REPORT_SCHEDULE, LAYOUT),
    'a view of the report window',
  )

const reportRowUids = (view: DelayDiagnosticsReportView): readonly number[] => view.rows.map((one) => (one.target.kind === 'task' ? one.target.taskUid : -1))

function reportAfter(pane: ReportPane, entry: string, column: string | null): ReportPane {
  const after = found(
    delayDiagnosticsReportAfterEntry(pane.window, pane.view, entry as never, column, { report: REPORT, schedule: REPORT_SCHEDULE, language: 'ja' }),
    `the report after ${entry}`,
  )
  return { window: found(after.window, `the report window after ${entry}`) as DelayDiagnosticsReportWindow, view: after.view }
}

interface ListPane {
  readonly window: typeof OPENED_RESOURCE_LIST
  readonly view: Visibility
}

const listPane = (view: Visibility = startOf('resourceListWindow'), word = ''): ListPane => ({
  window: { ...OPENED_RESOURCE_LIST, panel: { ...OPENED_RESOURCE_LIST.panel, word } },
  view,
})

const listViewOf = (pane: ListPane): ResourceListView =>
  found(resourceListFromWindow(sessionIn(), pane.window, pane.view, SCHEDULE, [], LAYOUT), 'a view of the Resource List')

function listAfter(pane: ListPane, entry: string, column: string | null): ListPane {
  const after = found(
    resourceListAfterEntry(pane.window, pane.view, entry as never, column, { schedule: SCHEDULE, chosenResourceUids: [], language: 'ja' }),
    `the Resource List after ${entry}`,
  )
  return { window: found(after.window, `the Resource List window after ${entry}`), view: after.view }
}

describe(`FR-151 T-353 TV-9 -- ${TV_9_DEFAULT}`, () => {
  it.each(['searchWindow', 'delayDiagnosisReportWindow', 'resourceListWindow'] as const)('a document without views holds nothing checked in %s (S-561 / S-565 / S-569 / S-570 default [] / false)', (table) => {
    const view = startOf(table)
    expect(view.checkedTaskUids ?? []).toEqual([])
    expect(view.checkedResourceUids ?? []).toEqual([])
    expect(view.isUnassignedChecked ?? false).toBe(false)
    expect(view.isScheduleFilteredByChecks ?? false).toBe(false)
    expect(view.columnFilters ?? []).toEqual([])
    expect(view.columnSort).toBeUndefined()
  })

  it('the document as shipped (the startup template) holds nothing checked either', () => {
    const shipped = openedFrom(documentText())
    for (const table of ['searchWindow', 'delayDiagnosisReportWindow', 'resourceListWindow'] as const) {
      const view = startOf(table, shipped)
      // Why: a beta window writes no empty list and no false (MAPPING R1), so the unchecked default is the empty window.
      expect(view, `${table} of the shipped document`).toEqual({})
    }
  })

  it('the default the screen holds for a table with no document yet is the same: nothing checked, no filter', () => {
    expect(NO_ROW_CHECKED).toEqual({})
  })
})

describe(`FR-151 T-353 TV-2 / T-203 S-561 / S-565 / S-569 / S-570 -- ${TV_2_KEPT}`, () => {
  const SAVED: Record<TableName, Loose> = {
    searchWindow: { isScheduleFilteredByChecks: true, checkedTaskUids: [ALPHA, CHARLIE] },
    delayDiagnosisReportWindow: { checkedTaskUids: [BRAVO] },
    resourceListWindow: { isUnassignedChecked: true, checkedResourceUids: [TANAKA] },
  }

  it('the checked rows are read back from the saved keys, and written back under the same keys', () => {
    const document = openedFrom(documentText({ tableWindows: SAVED }))
    expect(sorted(startOf('searchWindow', document).checkedTaskUids ?? [])).toEqual([ALPHA, CHARLIE])
    expect(startOf('searchWindow', document).isScheduleFilteredByChecks).toBe(true)
    expect(startOf('delayDiagnosisReportWindow', document).checkedTaskUids).toEqual([BRAVO])
    expect(startOf('resourceListWindow', document).checkedResourceUids).toEqual([TANAKA])
    expect(startOf('resourceListWindow', document).isUnassignedChecked).toBe(true)

    const saved = JSON.parse(jsonFromDocument(document)) as { documentSettings: { tableWindows: Record<string, Loose> } }
    const views = saved.documentSettings.tableWindows
    expect(views['searchWindow']?.['checkedTaskUids']).toEqual([ALPHA, CHARLIE])
    expect(views['delayDiagnosisReportWindow']?.['checkedTaskUids']).toEqual([BRAVO])
    expect(views['resourceListWindow']?.['checkedResourceUids']).toEqual([TANAKA])
    expect(views['resourceListWindow']?.['isUnassignedChecked']).toBe(true)
  })

  it('a document with nothing checked saves the empty lists and false, and keeps no key of the old rule', () => {
    const saved = JSON.parse(jsonFromDocument(DOCUMENT)) as { documentSettings: { tableWindows?: Record<string, Loose> } }
    const views = saved.documentSettings.tableWindows ?? {}
    for (const table of ['searchWindow', 'delayDiagnosisReportWindow'] as const) {
      expect(views[table]?.['checkedTaskUids'] ?? [], `${table}.checkedTaskUids`).toEqual([])
      expect(views[table] ?? {}, `${table} keeps no hiddenTaskUids`).not.toHaveProperty('hiddenTaskUids')
    }
    expect(views['resourceListWindow']?.['checkedResourceUids'] ?? [], 'resourceListWindow.checkedResourceUids').toEqual([])
    expect(views['resourceListWindow']?.['isUnassignedChecked'] ?? false, 'resourceListWindow.isUnassignedChecked').toBe(false)
    expect(views['resourceListWindow'] ?? {}, 'resourceList keeps no hiddenResourceUids').not.toHaveProperty('hiddenResourceUids')
    expect(views['resourceListWindow'] ?? {}, 'resourceList keeps no isUnassignedHidden').not.toHaveProperty('isUnassignedHidden')
  })
})

describe(`FR-151 T-353 TV-2 / TV-13 -- ${TV_2_STARTS} (${TV_13_UNASSIGNED})`, () => {
  it('SQ-10: every row of the Search Panel reads unchecked before anything is pressed', () => {
    const rows = searchViewOf(searchPane()).rows
    expect(rows.length, 'premise: the stage lists tasks').toBe(ALL_TASKS.length)
    expect(rows.every((one) => one.isShown === false)).toBe(true)
  })

  it('SQ-10: the heading box reads empty', () => {
    expect(searchViewOf(searchPane()).showHeading).toBe('empty')
  })

  it('DT-8: every row of the report reads unchecked before anything is pressed', () => {
    const rows = reportViewOf(reportPane()).rows
    expect(rows.length, 'premise: the report lists tasks').toBeGreaterThan(0)
    expect(rows.every((one) => (one as { isShown?: boolean }).isShown === false)).toBe(true)
  })

  it('RQ-1 / TV-13: every row of the Resource List reads unchecked, the (Unassigned) row included', () => {
    const rows = listViewOf(listPane()).rows
    expect(rows.map((one) => one.key)).toEqual([SATO, TANAKA, IDLE, UNASSIGNED])
    expect(rows.every((one) => one.isShown === false)).toBe(true)
  })

  it('a row reads checked once its uid is in the held list, and the others stay unchecked', () => {
    const search = searchViewOf(searchPane(viewWith(startOf('searchWindow'), { checkedTaskUids: [BRAVO] })))
    expect(search.rows.map((one) => one.isShown)).toEqual([false, true, false, false, false])
    const list = listViewOf(listPane(viewWith(startOf('resourceListWindow'), { checkedResourceUids: [TANAKA], isUnassignedChecked: true })))
    expect(list.rows.map((one) => one.isShown)).toEqual([false, true, false, true])
  })
})

const applied = (part: Partial<Visibility> = {}): Visibility => visibilityOf({ isScheduleFilteredByChecks: true, ...part })

function drawn(
  tables: {
    readonly search?: Visibility
    readonly report?: Visibility
    readonly reportTaskUids?: readonly number[] | null
    readonly list?: Visibility
  },
  schedule: ScheduleData = SCHEDULE,
): readonly number[] | null {
  const made = drawnTaskUidsOf(
    schedule,
    tables.search ?? NO_ROW_CHECKED,
    tables.report ?? NO_ROW_CHECKED,
    tables.reportTaskUids === undefined || tables.reportTaskUids === null ? null : new Set(tables.reportTaskUids),
    tables.list ?? NO_ROW_CHECKED,
    new Set<number>(),
  )
  return made === null ? null : sorted([...made])
}

describe('FR-151 T-353 TV-1 / TV-2 -- 日程表には、日程抽出した表のどれもが「表示」とするタスク（積）だけを描く', () => {
  it('no table applies its filter: every task is drawn (the unchecked start does not hide anything)', () => {
    expect(drawn({})).toBeNull()
  })

  it('SQ-10: the Search Panel applied draws only the checked tasks', () => {
    expect(drawn({ search: applied({ checkedTaskUids: [ALPHA, CHARLIE] }) })).toEqual([ALPHA, CHARLIE])
  })

  it('SQ-10 / TV-5: the Search Panel applied with nothing checked draws nothing at all', () => {
    expect(drawn({ search: applied() })).toEqual([])
  })

  it('a table that is not applied does not filter, whatever its checks hold', () => {
    expect(drawn({ search: visibilityOf({ checkedTaskUids: [ALPHA] }) })).toBeNull()
  })

  it('DT-8: the report applied draws only the checked tasks that the report carries', () => {
    expect(drawn({ report: applied({ checkedTaskUids: [BRAVO, DELTA] }), reportTaskUids: [ALPHA, BRAVO, CHARLIE] })).toEqual([BRAVO])
  })

  it('DT-8: the report applied with nothing checked draws nothing', () => {
    expect(drawn({ report: applied(), reportTaskUids: [ALPHA, BRAVO, CHARLIE] })).toEqual([])
  })

  it('the drawn set is the product of the applied tables', () => {
    expect(
      drawn({
        search: applied({ checkedTaskUids: [ALPHA, BRAVO, CHARLIE] }),
        report: applied({ checkedTaskUids: [BRAVO, CHARLIE, DELTA] }),
        reportTaskUids: [ALPHA, BRAVO, CHARLIE, DELTA],
      }),
    ).toEqual([BRAVO, CHARLIE])
  })
})

describe('FR-151 T-353 TV-13 -- 担当リストの表がタスクを「表示」とするのは、そのタスクの担当のうち 1 人でも行が「表示」のとき', () => {
  it('RQ-1: a task is drawn when one of its assignees is checked', () => {
    expect(drawn({ list: applied({ checkedResourceUids: [SATO] }) })).toEqual([ALPHA, CHARLIE])
  })

  it('RQ-1: a task of two assignees is drawn when only one of them is checked', () => {
    const twoHands = openedFrom(documentText({ tableWindows: undefined }, assignmentsPlus(CHARLIE, TANAKA))).scheduleData
    expect(drawn({ list: applied({ checkedResourceUids: [TANAKA] }) }, twoHands)).toEqual([BRAVO, CHARLIE, DELTA])
  })

  it('RQ-1: a task of two assignees is not drawn when neither of them is checked', () => {
    const twoHands = openedFrom(documentText({ tableWindows: undefined }, assignmentsPlus(CHARLIE, TANAKA))).scheduleData
    expect(drawn({ list: applied({ checkedResourceUids: [IDLE] }) }, twoHands)).toEqual([])
  })

  it('RQ-1 / TV-13: a task nobody is assigned to is drawn only when the (Unassigned) row is checked', () => {
    expect(drawn({ list: applied({ checkedResourceUids: [SATO] }) })).not.toContain(ECHO)
    expect(drawn({ list: applied({ isUnassignedChecked: true }) })).toEqual([ECHO])
  })

  it('RQ-1: the (Unassigned) row checked does not draw the assigned tasks', () => {
    expect(drawn({ list: applied({ isUnassignedChecked: true, checkedResourceUids: [TANAKA] }) })).toEqual([BRAVO, DELTA, ECHO])
  })

  it('RQ-1 / TV-5: the Resource List applied with nothing checked draws nothing, not even the unassigned tasks', () => {
    expect(drawn({ list: applied() })).toEqual([])
  })
})

// Why: one more Assignment on the fixture's schedule, so a task has two assignees.
function assignmentsPlus(taskUid: number, resourceUid: number): Loose {
  const schedule = JSON.parse(JSON.stringify((JSON.parse(documentText()) as { scheduleData: Loose }).scheduleData)) as Loose
  const first = (schedule['assignments'] as Loose[])[0] as Loose
  ;(schedule['assignments'] as Loose[]).push({ ...first, uid: 2999, taskUid, resourceUid })
  return schedule
}

interface EyeReading {
  readonly isEnabled: boolean
  readonly refusals: readonly { readonly icon: string; readonly reason: string }[]
}

function eyeOf(view: { readonly titleEntries: SearchPanelView['titleEntries']; readonly tableEntries?: SearchPanelView['tableEntries']; readonly entryRefusals?: SearchPanelView['entryRefusals'] }): EyeReading {
  const entry = [...view.titleEntries, ...(view.tableEntries ?? [])].find((one) => one.icon === 'IC-143')
  return { isEnabled: found(entry, 'the eye IC-143 among the title bar entries').isEnabled, refusals: (view.entryRefusals ?? []).filter((one) => one.icon === 'IC-143') }
}

// Why: the three tables answer the same question from their own views, so one case table walks them.
const EYE_OF: Readonly<Record<TableName, (part: Partial<Visibility>) => EyeReading>> = {
  searchWindow: (part) => eyeOf(searchViewOf(searchPane(viewWith(startOf('searchWindow'), part)))),
  delayDiagnosisReportWindow: (part) => eyeOf(reportViewOf(reportPane(viewWith(startOf('delayDiagnosisReportWindow'), part)))),
  resourceListWindow: (part) => eyeOf(listViewOf(listPane(viewWith(startOf('resourceListWindow'), part)))),
}
const SOME_CHECKED: Readonly<Record<TableName, Partial<Visibility>>> = {
  searchWindow: { checkedTaskUids: [ALPHA] },
  delayDiagnosisReportWindow: { checkedTaskUids: [ALPHA] },
  resourceListWindow: { checkedResourceUids: [SATO] },
}

describe.each(['searchWindow', 'delayDiagnosisReportWindow', 'resourceListWindow'] as const)(`FR-151 T-353 TV-5 / JDG-2820 (%s) -- ${TV_5_NOTHING_CHECKED.slice(0, 50)}`, (table) => {
  it('not applied and no row checked: IC-143 is disabled, and a reason stands in the refusals (FR-092)', () => {
    const eye = EYE_OF[table]({})
    expect(eye.isEnabled).toBe(false)
    expect(eye.refusals.length, 'one refusal names IC-143').toBe(1)
    expect(eye.refusals[0]?.reason.trim().length, 'the reason is a word').toBeGreaterThan(0)
  })

  it('not applied and some rows checked: IC-143 is enabled and no refusal names it', () => {
    const eye = EYE_OF[table](SOME_CHECKED[table])
    expect(eye.isEnabled).toBe(true)
    expect(eye.refusals).toEqual([])
  })

  it(`${TV_5_STAYS_ON.slice(0, 30)} -- applied with every row unchecked: IC-143 stays enabled, so pressing releases`, () => {
    const eye = EYE_OF[table]({ isScheduleFilteredByChecks: true })
    expect(eye.isEnabled).toBe(true)
    expect(eye.refusals).toEqual([])
  })

  it('applied with some rows checked: IC-143 is enabled', () => {
    expect(EYE_OF[table]({ ...SOME_CHECKED[table], isScheduleFilteredByChecks: true }).isEnabled).toBe(true)
  })
})

// Why: CR-800 JDG-2825 -- one checked row is enough; a table with every row checked draws the same as the table without the filter, and the eye still works.
const EVERY_CHECKED: Readonly<Record<TableName, () => Partial<Visibility>>> = {
  searchWindow: () => ({ checkedTaskUids: ALL_TASKS }),
  delayDiagnosisReportWindow: () => ({ checkedTaskUids: [...new Set(reportRowUids(reportViewOf(reportPane())))] }),
  resourceListWindow: () => ({ checkedResourceUids: ALL_RESOURCES, isUnassignedChecked: true }),
}

describe.each(['searchWindow', 'delayDiagnosisReportWindow', 'resourceListWindow'] as const)('FR-151 T-353 TV-5 / JDG-2825 (%s) -- every row checked: IC-143 is enabled', (table) => {
  it('not applied and every row checked: IC-143 is enabled and no refusal names it', () => {
    const eye = EYE_OF[table](EVERY_CHECKED[table]())
    expect(eye.isEnabled).toBe(true)
    expect(eye.refusals).toEqual([])
  })

  it('applied and every row checked: IC-143 stays enabled, so pressing releases', () => {
    const eye = EYE_OF[table]({ ...EVERY_CHECKED[table](), isScheduleFilteredByChecks: true })
    expect(eye.isEnabled).toBe(true)
    expect(eye.refusals).toEqual([])
  })
})

describe('FR-151 T-353 TV-5 / JDG-2825 -- pressing the eye with every row checked applies the filter', () => {
  it('SQ-10: the Search Panel', () => {
    const pane = searchPane(viewWith(startOf('searchWindow'), EVERY_CHECKED.searchWindow()))
    expect(searchPressed(pane, 'IC-143').view.isScheduleFilteredByChecks).toBe(true)
  })

  it('DT-8: the report', () => {
    const pane = reportPane(viewWith(startOf('delayDiagnosisReportWindow'), EVERY_CHECKED.delayDiagnosisReportWindow()))
    expect(reportAfter(pane, 'IC-143', null).view.isScheduleFilteredByChecks).toBe(true)
  })

  it('RQ-1: the Resource List', () => {
    const pane = listPane(viewWith(startOf('resourceListWindow'), EVERY_CHECKED.resourceListWindow()))
    expect(listAfter(pane, 'IC-143', null).view.isScheduleFilteredByChecks).toBe(true)
  })

  it('RQ-1: the (Unassigned) row alone is a checked row, so the eye works', () => {
    expect(EYE_OF.resourceListWindow({ isUnassignedChecked: true }).isEnabled).toBe(true)
  })
})

function menuOf(view: { readonly filterMenu: SearchPanelView['filterMenu'] }): NonNullable<SearchPanelView['filterMenu']> {
  return found(view.filterMenu, 'an open filter')
}

describe(`FR-151 T-330 SV-7 -- ${SV_7_NO_ENTRANCE.slice(0, 40)}`, () => {
  it('SQ-10: IC-122 on the check column opens nothing, and no entry is answered without an open filter', () => {
    expect(searchPanelWithFilterOpened(sessionIn(), searchPane().panel, searchPane().view, 'SQ-10')).toBeNull()
    expect(searchViewOf(searchPane()).filterMenu).toBeNull()
    for (const entry of ['IC-125', 'IC-126']) {
      expect(searchPanelAfterFilterEntry(sessionIn(), searchPane().panel, searchPane().view, entry as never, SCHEDULE), entry).toBeNull()
    }
  })

  it('DT-8: IC-122 on the check column of the report opens nothing', () => {
    const pane = reportPane()
    const step = delayDiagnosticsReportAfterEntry(pane.window, pane.view, 'IC-122' as never, 'DT-8', { report: REPORT, schedule: REPORT_SCHEDULE, language: 'ja' })
    expect(step).toBeNull()
    expect(reportViewOf(pane).filterMenu).toBeNull()
  })

  it('RQ-1: IC-122 on the check column of the Resource List opens nothing', () => {
    const pane = listPane()
    const step = resourceListAfterEntry(pane.window, pane.view, 'IC-122' as never, 'RQ-1', { schedule: SCHEDULE, chosenResourceUids: [], language: 'ja' })
    expect(step).toBeNull()
    expect(listViewOf(pane).filterMenu).toBeNull()
  })

  it('a column that is not the check column still opens its value list (SV-7 is unchanged elsewhere)', () => {
    const menu = menuOf(searchViewOf(searchOpened(searchPane(), 'SQ-1')))
    expect(menu.kind).toBe('values')
  })
})

// Why: CR-801 -- an empty box raises isShown true (adds the listed rows), a checked box raises isShown false (clears every row); a case names the listed keys as the drawn box would.
const headingChange = (keys: readonly (number | 'unassigned')[], isShown: boolean): SearchFilterChange =>
  ({ kind: 'shown', column: 'SQ-10', keys, isShown, isHeading: true }) as unknown as SearchFilterChange

describe(`FR-151 T-331 SQ-10 -- ${SQ_10_HEADING_ADD.slice(0, 30)} (the Search Panel)`, () => {
  const listedOf = (pane: Pane): readonly number[] => searchRowUids(searchViewOf(pane))
  const press = (pane: Pane, isShown: boolean): Pane => searchChanged(pane, headingChange(listedOf(pane), isShown))

  it('the heading box checks every listed row from an unchecked start', () => {
    const after = press(searchPane(), true)
    expect(sorted(after.view.checkedTaskUids ?? [])).toEqual(ALL_TASKS)
    expect(searchViewOf(after).showHeading).toBe('checked')
  })

  // Why: CR-801 -- one checked row is enough for a checked box, so the host raises isShown false and the press clears the table.
  it('one listed row checked: the box is checked and the press clears every row', () => {
    const some = searchPane(viewWith(startOf('searchWindow'), { checkedTaskUids: [ALPHA] }))
    expect(searchViewOf(some).showHeading).toBe('checked')
    const after = press(some, false)
    expect(after.view.checkedTaskUids ?? []).toEqual([])
    expect(searchViewOf(after).showHeading).toBe('empty')
  })

  it('with a word and nothing checked, the press checks the listed rows only', () => {
    const narrowed = searchPane(startOf('searchWindow'), 'alpha')
    expect(listedOf(narrowed), 'premise: the word lists one row').toEqual([ALPHA])
    expect(searchViewOf(narrowed).showHeading, 'premise: the box is empty').toBe('empty')
    expect(sorted(press(narrowed, true).view.checkedTaskUids ?? [])).toEqual([ALPHA])
  })

  it('with a column filter, the press leaves the rows the filter keeps out as they were', () => {
    const base = searchOpened(searchPane(), 'SQ-1')
    const menu = menuOf(searchViewOf(base))
    if (menu.kind !== 'values') throw new Error('the name column lists no values')
    const alpha = found(menu.values.find((one) => one.label === 'Alpha'), 'the value Alpha of the task column')
    const filtered = searchChanged(base, { kind: 'value', column: 'SQ-1', value: alpha.value, isShown: false })
    expect(listedOf(filtered), 'premise: Alpha is out of the list').not.toContain(ALPHA)
    expect(sorted(press(filtered, true).view.checkedTaskUids ?? [])).toEqual(sorted(listedOf(filtered)))
  })

  it('every listed row checked: the press clears every row of the table, the rows the word keeps out of the list as well', () => {
    const all = searchPane(viewWith(startOf('searchWindow'), { checkedTaskUids: ALL_TASKS }), 'alpha')
    expect(listedOf(all), 'premise: the word lists one row').toEqual([ALPHA])
    expect(searchViewOf(all).showHeading, 'premise: the box is checked').toBe('checked')
    expect(press(all, false).view.checkedTaskUids ?? []).toEqual([])
  })

  it('every listed row checked: the press clears the rows a column filter keeps out of the list as well', () => {
    const base = searchOpened(searchPane(viewWith(startOf('searchWindow'), { checkedTaskUids: ALL_TASKS })), 'SQ-1')
    const menu = menuOf(searchViewOf(base))
    if (menu.kind !== 'values') throw new Error('the name column lists no values')
    const alpha = found(menu.values.find((one) => one.label === 'Alpha'), 'the value Alpha of the task column')
    const filtered = searchChanged(base, { kind: 'value', column: 'SQ-1', value: alpha.value, isShown: false })
    expect(listedOf(filtered), 'premise: Alpha is out of the list').not.toContain(ALPHA)
    expect(press(filtered, false).view.checkedTaskUids ?? []).toEqual([])
  })

  it('the unlisted rows alone checked: the heading reads checked and the press clears them', () => {
    const outside = searchPane(viewWith(startOf('searchWindow'), { checkedTaskUids: [BRAVO, CHARLIE] }), 'alpha')
    expect(listedOf(outside), 'premise: the word lists one row, unchecked').toEqual([ALPHA])
    expect(searchViewOf(outside).showHeading).toBe('checked')
    const after = press(outside, false)
    expect(after.view.checkedTaskUids ?? []).toEqual([])
    expect(searchViewOf(after).showHeading).toBe('empty')
  })

  it('check then clear returns to an empty list', () => {
    const checked = press(searchPane(), true)
    expect(press(checked, false).view.checkedTaskUids ?? []).toEqual([])
  })

  it('pressing the box changes neither the Schedule Filter, the column filters nor the sort', () => {
    const before = searchPane(viewWith(startOf('searchWindow'), { isScheduleFilteredByChecks: true }))
    for (const after of [press(before, true).view, press(press(before, true), false).view]) {
      expect(after.isScheduleFilteredByChecks).toBe(true)
      expect(after.columnFilters ?? []).toEqual([])
      expect(after.columnSort).toBeUndefined()
    }
  })

  it('the box of a row (no isHeading) acts on that row only', () => {
    const all = searchPane(viewWith(startOf('searchWindow'), { checkedTaskUids: ALL_TASKS }), 'alpha')
    const out = searchChanged(all, { kind: 'shown', column: 'SQ-10', keys: [ALPHA], isShown: false })
    expect(sorted(out.view.checkedTaskUids ?? []), 'the rows the word keeps out stay checked').toEqual([BRAVO, CHARLIE, DELTA, ECHO])
  })
})

describe(`FR-134 T-347 DT-8 -- ${SQ_10_HEADING_ADD.slice(0, 30)} (the report)`, () => {
  const EVERY = [...new Set(reportRowUids(reportViewOf(reportPane())))]
  const listedOf = (pane: ReportPane): readonly number[] => [...new Set(reportRowUids(reportViewOf(pane)))]
  const press = (pane: ReportPane, isShown: boolean): Visibility =>
    delayDiagnosticsReportAfterFilterChange(pane.window, pane.view, headingChange(listedOf(pane), isShown))

  it('premise: the report lists more than one task, and a word can keep one of them out', () => {
    expect(EVERY.length).toBeGreaterThan(1)
    expect(listedOf(reportPane(undefined, 'alpha')).length).toBeLessThan(EVERY.length)
  })

  it('the heading box checks every listed row of the report', () => {
    const after = press(reportPane(), true)
    expect(sorted(after.checkedTaskUids ?? [])).toEqual(sorted(EVERY))
    expect(reportViewOf({ window: reportPane().window, view: after }).showHeading).toBe('checked')
  })

  it('with a word and nothing checked, the press checks the listed rows only', () => {
    const narrowed = reportPane(startOf('delayDiagnosisReportWindow'), 'alpha')
    expect(reportViewOf(narrowed).showHeading, 'premise: the box is empty').toBe('empty')
    expect(sorted(press(narrowed, true).checkedTaskUids ?? [])).toEqual(sorted(listedOf(narrowed)))
  })

  // Why: CR-801 -- a task the word keeps out of the report still counts, so the box is checked and the press clears it.
  it('a row the word keeps out checked alone: the box is checked and the press clears it', () => {
    const kept = EVERY.find((uid) => !listedOf(reportPane(undefined, 'alpha')).includes(uid)) ?? -1
    const narrowed = reportPane(viewWith(startOf('delayDiagnosisReportWindow'), { checkedTaskUids: [kept] }), 'alpha')
    expect(listedOf(narrowed), 'premise: the checked task is not listed').not.toContain(kept)
    expect(reportViewOf(narrowed).showHeading).toBe('checked')
    const after = press(narrowed, false)
    expect(after.checkedTaskUids ?? []).toEqual([])
    expect(reportViewOf({ window: narrowed.window, view: after }).showHeading).toBe('empty')
  })

  it('every listed row checked: the press clears every row of the report, the rows the word keeps out as well', () => {
    const all = reportPane(viewWith(startOf('delayDiagnosisReportWindow'), { checkedTaskUids: EVERY }), 'alpha')
    expect(listedOf(all).length, 'premise: the word keeps a row out').toBeLessThan(EVERY.length)
    expect(press(all, false).checkedTaskUids ?? []).toEqual([])
  })

  it('the press leaves the Schedule Filter as it was', () => {
    const before = reportPane(viewWith(startOf('delayDiagnosisReportWindow'), { isScheduleFilteredByChecks: true }))
    expect(press(before, true).isScheduleFilteredByChecks).toBe(true)
  })

  it('the box of a row (no isHeading) acts on the keys it is given only', () => {
    const base = reportPane()
    const view: Visibility = delayDiagnosticsReportAfterFilterChange(base.window, base.view, { kind: 'shown', column: 'DT-8', keys: [ALPHA], isShown: true })
    expect(view.checkedTaskUids).toEqual([ALPHA])
  })
})

describe(`FR-099 T-371 RQ-1 -- ${SQ_10_HEADING_ADD.slice(0, 30)} (the Resource List)`, () => {
  const listedOf = (pane: ListPane): readonly (number | 'unassigned')[] => listViewOf(pane).rows.map((one) => one.key as number | 'unassigned')
  const press = (pane: ListPane, isShown: boolean): Visibility => resourceListAfterFilterChange(pane.window, pane.view, headingChange(listedOf(pane), isShown))

  it('the heading box checks every resource and the (Unassigned) row', () => {
    const after = press(listPane(), true)
    expect(sorted(after.checkedResourceUids ?? [])).toEqual(ALL_RESOURCES)
    expect(after.isUnassignedChecked).toBe(true)
    expect(listViewOf({ window: listPane().window, view: after }).showHeading).toBe('checked')
  })

  it('with a word and nothing checked, the press checks the listed rows only', () => {
    const narrowed = listPane(startOf('resourceListWindow'), 'Sato')
    const listed = listedOf(narrowed)
    expect(listed, 'premise: the word keeps Tanaka out').not.toContain(TANAKA)
    expect(listViewOf(narrowed).showHeading, 'premise: the box is empty').toBe('empty')
    const after = press(narrowed, true)
    expect(sorted(after.checkedResourceUids ?? [])).toEqual(sorted(listed.filter((key): key is number => key !== UNASSIGNED)))
    expect(after.isUnassignedChecked ?? false).toBe(listed.includes(UNASSIGNED))
  })

  // Why: CR-801 -- a resource the word keeps out of the list still counts, so the box is checked and the press clears it.
  it('a resource the word keeps out checked alone: the box is checked and the press clears it', () => {
    const narrowed = listPane(viewWith(startOf('resourceListWindow'), { checkedResourceUids: [TANAKA] }), 'Sato')
    expect(listedOf(narrowed), 'premise: the word keeps Tanaka out').not.toContain(TANAKA)
    expect(listViewOf(narrowed).showHeading).toBe('checked')
    const after = press(narrowed, false)
    expect(after.checkedResourceUids ?? []).toEqual([])
    expect(after.isUnassignedChecked ?? false).toBe(false)
  })

  it('only the (Unassigned) row checked: the box is checked', () => {
    expect(listViewOf(listPane(viewWith(startOf('resourceListWindow'), { isUnassignedChecked: true }))).showHeading).toBe('checked')
  })

  it('every listed row checked: the press clears every resource and the (Unassigned) row, the rows the word keeps out as well', () => {
    const all = listPane(viewWith(startOf('resourceListWindow'), { checkedResourceUids: ALL_RESOURCES, isUnassignedChecked: true }), 'Sato')
    expect(listedOf(all).length, 'premise: the word keeps a row out').toBeLessThan(4)
    const after = press(all, false)
    expect(after.checkedResourceUids ?? []).toEqual([])
    expect(after.isUnassignedChecked ?? false).toBe(false)
  })

  it('the press leaves the Schedule Filter as it was', () => {
    const before = listPane(viewWith(startOf('resourceListWindow'), { isScheduleFilteredByChecks: true }))
    expect(press(before, true).isScheduleFilteredByChecks).toBe(true)
  })
})

describe(`FR-151 T-330 SV-7 -- ${SV_7_NO_GREEN}`, () => {
  const markedColumns = (view: { readonly columns: readonly { readonly column: string; readonly isFiltered: boolean }[] }): readonly string[] =>
    view.columns.filter((one) => one.isFiltered).map((one) => one.column)

  it('SQ-10: the check column is never marked, from the start, with some rows checked, or after the heading box checks and clears', () => {
    const start = searchPane()
    const some = searchPane(viewWith(startOf('searchWindow'), { checkedTaskUids: [ALPHA] }))
    const all = searchChanged(start, headingChange(searchRowUids(searchViewOf(start)), true))
    const none = searchChanged(all, headingChange(searchRowUids(searchViewOf(all)), false))
    for (const pane of [start, some, all, none]) {
      const closed: Pane = { ...pane, panel: { ...pane.panel, filters: { open: null } } }
      expect(markedColumns(searchViewOf(closed))).toEqual([])
    }
  })

  it('DT-8 and RQ-1: the check column of the report and the Resource List is never marked either', () => {
    const report = reportViewOf(reportPane(viewWith(startOf('delayDiagnosisReportWindow'), { checkedTaskUids: [ALPHA] })))
    expect(markedColumns(report)).toEqual([])
    const list = listViewOf(listPane(viewWith(startOf('resourceListWindow'), { checkedResourceUids: [SATO], isUnassignedChecked: true })))
    expect(markedColumns(list)).toEqual([])
  })

  it('another column filtered is marked, and the check column still is not', () => {
    const base = searchOpened(searchPane(), 'SQ-1')
    const menu = menuOf(searchViewOf(base))
    if (menu.kind !== 'values') throw new Error('the name column lists no values')
    const filtered = searchChanged(base, { kind: 'value', column: 'SQ-1', value: found(menu.values[0], 'a value').value, isShown: false })
    const closed: Pane = { ...filtered, panel: { ...filtered.panel, filters: { open: null } } }
    expect(markedColumns(searchViewOf(closed))).toEqual(['SQ-1'])
  })
})

describe(`FR-151 T-203 S-562 / OP-18 -- ${S_562_NONE.slice(0, 40)}`, () => {
  // Why: a beta ColumnFilter names its column by a key, and the check columns (SQ-10, DT-8, RQ-1) have none, so a filter or a sort
  // on the check column cannot be written (MAPPING /$defs/ColumnFilter/column: dropped as OP-18 drops it). The beta carrier of the
  // same drop is a column the window does not hold: assignedTaskCount in the Search Panel, resourceName in the report, taskName in the list.
  const valuesOn = (column: string, hiddenValues: readonly string[], isBlankHidden = false): Loose =>
    hiddenValues.length === 0 ? { type: 'values', column, isBlankHidden } : { type: 'values', column, hiddenValues, isBlankHidden }
  const HELD: Record<string, Loose> = {
    searchWindow: {
      checkedTaskUids: [ALPHA],
      columnFilters: [valuesOn('assignedTaskCount', ['Hide']), valuesOn('taskName', ['Bravo'])],
    },
    delayDiagnosisReportWindow: {
      columnFilters: [valuesOn('resourceName', ['Hide'])],
    },
    resourceListWindow: {
      columnFilters: [valuesOn('taskName', ['Hide']), valuesOn('resourceName', [], true)],
    },
  }

  const keptOf = (): ReturnType<typeof tableViewsOnTheirColumns> =>
    tableViewsOnTheirColumns(openedFrom(documentText({ tableWindows: HELD })).documentSettings?.tableWindows ?? {})

  it('SQ-10 / DT-8 / RQ-1: the filter on the check column is dropped, the filters on other columns stay', () => {
    const kept = keptOf()
    expect((kept.searchWindow?.columnFilters ?? []).map((one) => one.column)).toEqual(['taskName'])
    expect(kept.delayDiagnosisReportWindow?.columnFilters ?? []).toEqual([])
    expect((kept.resourceListWindow?.columnFilters ?? []).map((one) => one.column)).toEqual(['resourceName'])
  })

  it('S-563: a sort on the check column is dropped too, and a sort on another column stays', () => {
    const sortOn = (column: string): Loose => ({ column, direction: 'ascending' })
    const views = {
      ...HELD,
      searchWindow: { ...(HELD['searchWindow'] as Loose), columnSort: sortOn('assignedTaskCount') },
      resourceListWindow: { ...(HELD['resourceListWindow'] as Loose), columnSort: sortOn('assignedTaskCount') },
    }
    const kept = tableViewsOnTheirColumns(openedFrom(documentText({ tableWindows: views })).documentSettings?.tableWindows ?? {})
    expect(kept.searchWindow?.columnSort).toBeUndefined()
    expect(kept.resourceListWindow?.columnSort?.column).toBe('assignedTaskCount')
  })

  it('the checks held beside the dropped filter are read as they are', () => {
    expect(keptOf().searchWindow?.checkedTaskUids).toEqual([ALPHA])
  })

  it('the dropped filter hides no row of the table that is drawn from it', () => {
    const view: Visibility = { ...startOf('searchWindow'), columnFilters: keptOf().searchWindow?.columnFilters ?? [] }
    expect(searchRowUids(searchViewOf(searchPane(view)))).toEqual([ALPHA, CHARLIE, DELTA, ECHO])
  })
})

// Why: the beta jump writes CM-112 editTableWindow (set / clear against the held window), not the alpha whole setTableView;
// the case reads the window each write leaves, so its asserts read the view as before.
type EditTableWindow = Extract<DocumentCommand, { readonly type: 'editTableWindow' }>

interface SetTableView {
  readonly table: TableName
  readonly view: Visibility
}

const windowAfter = (held: Loose, edit: EditTableWindow): Visibility => {
  const next: Loose = { ...held, ...(edit.set ?? {}) }
  for (const pointer of edit.clear ?? []) delete next[pointer.slice(1)]
  return next as Visibility
}

const withoutEmptyWindows = (views: Record<string, Loose>): Record<string, Loose> =>
  Object.fromEntries(Object.entries(views).filter(([, view]) => Object.keys(view).length > 0))

function jumpWrites(views: Record<string, Loose>, taskUid: number): readonly SetTableView[] {
  const held = withoutEmptyWindows(views)
  const document = openedFrom(documentText({ tableWindows: held }))
  const hands = { readHeld: () => ({ document, history: { done: [], undone: [] } }), readValues: () => null }
  const windows = {}
  const diagnosis = { readReportTaskUids: () => null }
  const hold = shownTasksHoldOf(hands as never, windows as never, diagnosis as never)
  return hold
    .jumpViewWrites(taskUid)
    .filter((one): one is EditTableWindow => one.type === 'editTableWindow')
    .map((one) => ({ table: one.tableWindow, view: windowAfter(held[one.tableWindow] ?? {}, one) }))
}

// Why: a beta window writes no empty list, no false and no null (MAPPING R1), so an idle window is the empty one.
const searchHeld = (shown: readonly number[], isApplied: boolean): Loose => ({
  ...(isApplied ? { isScheduleFilteredByChecks: true } : {}),
  checkedTaskUids: shown,
})
const idleReport: Loose = {}
const idleList: Loose = {}

describe(`FR-151 T-332 SJ-0 / JDG-2822 -- ${SJ_0_CHECK.slice(0, 40)}`, () => {
  it('a jump to an undrawn task checks that task, and only that task, in the Search Panel that applies the filter', () => {
    const writes = jumpWrites({ searchWindow: searchHeld([ALPHA, BRAVO], true), delayDiagnosisReportWindow: idleReport, resourceListWindow: idleList }, CHARLIE)
    const search = found(writes.find((one) => one.table === 'searchWindow'), 'an editTableWindow write for the Search Panel')
    expect(sorted(search.view.checkedTaskUids ?? [])).toEqual([ALPHA, BRAVO, CHARLIE])
    expect(search.view.isScheduleFilteredByChecks, 'the filter stays applied').toBe(true)
  })

  it('a jump to an already drawn task writes no view for the Search Panel', () => {
    const writes = jumpWrites({ searchWindow: searchHeld([ALPHA, BRAVO], true), delayDiagnosisReportWindow: idleReport, resourceListWindow: idleList }, ALPHA)
    expect(writes.filter((one) => one.table === 'searchWindow')).toEqual([])
  })

  it('a Search Panel that does not apply the filter is left as it is', () => {
    const writes = jumpWrites({ searchWindow: searchHeld([ALPHA], false), delayDiagnosisReportWindow: idleReport, resourceListWindow: idleList }, CHARLIE)
    expect(writes.filter((one) => one.table === 'searchWindow')).toEqual([])
  })

  it('the rows of the resources keep their checks when the Resource List is not the table that applies the filter', () => {
    const writes = jumpWrites(
      { searchWindow: searchHeld([ALPHA], true), delayDiagnosisReportWindow: idleReport, resourceListWindow: { ...idleList, checkedResourceUids: [TANAKA] } },
      CHARLIE,
    )
    expect(writes.filter((one) => one.table === 'resourceListWindow')).toEqual([])
  })

  it('担当の行の表示の列の値は変えない: when the Resource List applies the filter, its resource checks are not touched by the jump', () => {
    const writes = jumpWrites(
      { searchWindow: searchHeld([CHARLIE], true), delayDiagnosisReportWindow: idleReport, resourceListWindow: { ...idleList, checkedResourceUids: [TANAKA], isScheduleFilteredByChecks: true } },
      ALPHA,
    )
    for (const write of writes.filter((one) => one.table === 'resourceListWindow')) {
      expect(write.view.checkedResourceUids, 'the resource rows keep their checks').toEqual([TANAKA])
      expect(write.view.isUnassignedChecked ?? false).toBe(false)
    }
  })
})
