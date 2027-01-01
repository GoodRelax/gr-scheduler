// File: cr-660-the-two-tables-lead-with-status-and-filter-like-excel.contract.test: CR-660 spec-only contract: the two table windows lead with status, progress and task, and the column filter searches and closes like a spreadsheet (FR-151 T-330 / T-331, FR-134 T-346 / T-347, T-206).

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import type { DisplayLanguage, SearchWindowView } from '../../src/adapter/screen-renderer/screen-renderer'
import {
  searchWindowAfterFilterEntry,
  searchWindowFromSession,
  searchWindowWithFilterOpened,
} from '../../src/adapter/screen-renderer/search-window'
import {
  OPENED_DELAY_DIAGNOSIS_REPORT,
  delayDiagnosisReportAfterEntry,
  delayDiagnosisReportFromWindow,
  type DelayDiagnosisReportView,
  type DelayDiagnosisReportWindow,
} from '../../src/adapter/screen-renderer/delay-diagnosis-report'
import { isFilterValueListed } from '../../src/adapter/screen-renderer/table-window'
import {
  blankTaskStyle,
  type DelayDiagnosisReport,
  type ScheduleData,
} from '../../src/entity/document-model/schedule/schedule'
import type { ScreenRect } from '../../src/entity/layout-engine/screen-regions/screen-regions'
import {
  columnWidthPx,
  searchFilterMenuElement,
  searchWindowBoxOf,
  searchWindowElement,
  unmeasuredSizing,
} from '../../src/framework/dom-screen-surface/search-window-drawing'
import {
  advanceScreenSession,
  emptyScreenSession,
  emptySearchWindowSession,
  NO_ROW_CHECKED,
  type ScreenSession,
  type SearchWindowSession,
  type SessionEvent,
  type TableView,
} from '../../src/use-case/advance-screen-session/advance-screen-session'
import { selfAndDescendants, stage, type FakeElement } from '../fixtures/fake-browser'
import { specTable, unbroken, type SpecRow } from './spec-table'

// Why: The clauses this file is driven by (quoted from docs/spec, so a changed sentence reddens case 1)

// Spec: IMPS-1870
const T_331_ORDER = '`GRS` は、検索ウィンドウの表ごとに、表 T-331 の行の順に列を左から並べること。'
// Spec: IMPS-639
const T_347_ORDER = '`GRS` は、表 T-347 の欄を表 T-347 の行の順に左から並べること。'
// Spec: SV-6
const SV_6_FIXED = '`GRS` は、横の向きで、タスクの表では `SQ-1` まで（表 T-331 の並びで 表示・診断結果・進捗ステータス・予実期間比・タスク種別・タスク の 6 列）、コメントボックスの表では `SQ-7` までを左に固定すること（表 T-257 の `RR-4` と同じ形）。'
// Spec: RW-10
const RW_10_FIXED = '`GRS` は、横は `DT-8`・`DT-1`・`DT-11`・`DT-3`・`DT-9`・`DT-4`（表示・診断結果・進捗ステータス・予実期間比・タスク種別・タスク —— 表 T-347 の並びで左の 6 列）を左に固定し、残りの列を固定した列の下に送ること（`SV-6` の形）。'
const FR_134_COLUMNS = '`GRS` は、窓の表の欄を 表 T-347 に従わせること。'
const SV_7_CONTROLS_FIRST = '`GRS` は、フィルターの中身を、上から操作の段と値の一覧の順に置くこと。'
const SV_7_CONTROLS =
  '`GRS` は、操作の段に、フィルターの中の検索欄と、`IC-125`（すべてチェック）・`IC-126`（チェックをすべて外す）・`IC-123`（昇順）・`IC-124`（降順）の行を置くこと。'
const SV_7_CONTROLS_STAY = '`GRS` は、操作の段を、値の一覧を縦に送ってもフィルターの一番上に固定すること。'
const SV_7_NARROW =
  'フィルターの中の検索欄に打ったとき、`GRS` は、一覧に出す項目を、項目の語が打った語を含むものだけにすること。'
const SV_7_MARKS_KEPT = '`GRS` は、フィルターの中の検索欄に打った語で、値ごとのチェックを変えないこと。'
const SV_7_LISTED_ONLY = '`IC-125` か `IC-126` を押したとき、`GRS` は、一覧にいま出ている項目のチェックだけを変えること（検索で一覧に出ていない項目のチェックは変えない）。'
const SV_7_DATES =
  '`GRS` は、日付の列のフィルターでは、値の一覧とフィルターの中の検索欄の代わりに、操作の段（`IC-123`・`IC-124`）の下で「いつから」「いつまで」を宿主の日付の入力で選ばせること。'
const SV_7_HEADING_WORD = '見出しのセルのうち、列の境目の掴み代（表 T-023d の `GR-28`）の帯の外の、見出しの語と、語と `IC-122` の間と左右と上下の詰めを押したとき、`GRS` は、`IC-122` を押したものとして同じに答えること。'
const SV_7_CLOSE = 'フィルターが開いている間、開いているフィルターの列の `IC-122` をもう一度押したとき・`Esc`（`SV-14`）を押したとき・フィルターの箱の外を押したとき、`GRS` は、フィルターを閉じること。'
const SV_18_ROWS =
  '`GRS` は、列ごとの既定の幅を、`_assets/tbl-settings.md` の 表 T-206 の行に従わせること —— `SQ-1` 〜 `SQ-9` は `S-466` 〜 `S-474`、`SQ-11` 〜 `SQ-13` は `S-500` 〜 `S-502`（どちらも並べた順）、`SQ-14` は `S-595`。'
const RW_9_ROWS = '`GRS` は、列の既定の幅を `_assets/tbl-settings.md` の 表 T-206 の `S-475` 〜 `S-481`（`DT-1` 〜 `DT-7` の順）と `S-596`（`DT-9`）とすること。'
const SQ_5_GLYPHS = '表 T-347 の `DT-11` の窓の書き方と同じ（表 T-774 の `RM-8` 〜 `RM-12` の印と語）'
const SQ_15_GLYPHS = '表 T-347 の `DT-1` の窓の書き方と同じ（表 T-774 の `RM-1` 〜 `RM-7` の印と語）'
const DT_1_GLYPHS = '窓では、先頭に 表 T-774 の印を表の字の大きさ（1 字ぶんの正方形）で描き、続けて語を書く。'
const DT_1_INK = '印の色は、`DG-1` 〜 `DG-4` は `FR-133` と同じ色、疑義と記載漏れは語の字と同じ色、遅延確定は `_assets/tbl-settings.md` の `S-661`・`S-662` が指す色とする。'
const RW_4_GLYPHS = '診断結果ごとに印（`DT-1` の窓の印と同じ —— 表 T-774）'
const SQ_1_LINK = '`GRS` は、`SQ-1` の字を `_assets/tbl-settings.md` の 表 T-236 の `S-503` の色で描くこと。'
// Spec: SQ-11, IMPS-462
const SQ_11_WRITTEN = '整数の百分率（例: 120%）。未着手のタスクに、`GRS` は 0% を示すこと（`IMPS-462`）。'
const SQ_12_EMPTY = '未着手なら空'
const SQ_13_EMPTY = '完了していなければ空'

const cellOf = (table: string, id: string, heading: string): string => unbroken(rowOf(table, id).by[heading] ?? '')

function rowOf(table: string, id: string): SpecRow {
  const found = specTable(table).rows.find((one) => one.id === id)
  if (found === undefined) throw new Error(`table ${table} has no row ${id}`)
  return found
}

function found<T>(value: T | undefined | null, what: string): T {
  if (value === undefined || value === null) throw new Error(`missing: ${what}`)
  return value
}

const REQUIREMENTS = unbroken(readRepoFile(join(process.cwd(), 'docs', 'spec', '01-04-requirements.md'), 'utf8'))

type Words = Record<DisplayLanguage, string>
const WORDS = JSON.parse(readRepoFile(join(process.cwd(), 'docs', 'spec', '_source', 'display-words.json'), 'utf8')) as {
  readonly searchWindow: readonly { readonly part: string; readonly text: Words }[]
  readonly searchColumns: readonly { readonly specTableRowId: string; readonly text: Words }[]
  readonly delayReportColumns: readonly { readonly specTableRowId: string; readonly text: Words }[]
}

const TASK_COLUMNS = specTable('T-331').rows.filter((row) => row.by['表'] === 'タスク').map((row) => row.id)
const COMMENT_COLUMNS = specTable('T-331').rows.filter((row) => row.by['表'] === 'コメントボックス').map((row) => row.id)
const REPORT_COLUMNS = specTable('T-347').rows.map((row) => row.id)

// Spec: SV-18, RW-9
const WIDTH_ROW: Readonly<Record<string, string>> = {
  ...Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => [`SQ-${n}`, `S-${465 + n}`])),
  ...Object.fromEntries([11, 12, 13].map((n) => [`SQ-${n}`, `S-${489 + n}`])),
  ...Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map((n) => [`DT-${n}`, `S-${474 + n}`])),
  'SQ-14': 'S-595',
  'DT-9': 'S-596',
  'SQ-10': 'S-496',
  'DT-8': 'S-496',
}

// Why: RW-9 gives DT-10 no default width setting and always measures it, so unmeasured it reads the S-425 floor.
const MEASURED_WITHOUT_ROW: ReadonlySet<string> = new Set(['SQ-15', 'DT-10', 'DT-11'])

const FONT_PX = 16

const SIZING = unmeasuredSizing(FONT_PX)

/** @purity pure */
function settingPx(row: string): number {
  const said = cellOf('T-206', row, '既定')
  if (said.startsWith('測る')) return SIZING.floor
  const px = /^(\d+)px/.exec(said)
  if (px === null) throw new Error(`T-206 ${row} holds no px default: ${said}`)
  return Number(px[1])
}

type Loose = Record<string, unknown>
const TEMPLATE = JSON.parse(
  readRepoFile(join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'), 'utf8'),
) as { readonly scheduleData: Loose }
const D = (day: string): string => `${day}T00:00:00`
// Why: a finish-side column is the instant it ends (FR-054, CR-940); 00:00:00 would close the day before.
const E = (day: string): string => `${day}T17:00:00`

type State = 'notStarted' | 'inProgress' | 'finished' | 'resumePlanned' | 'resumeUnknown'

const STATE_FIELDS: Readonly<Record<State, Loose>> = {
  notStarted: {},
  inProgress: { finish: E('2026-04-08'), actualStart: D('2026-03-30'), actualStop: E('2026-03-31') },
  finished: { actualStart: D('2026-03-30'), actualFinish: E('2026-04-08') },
  resumePlanned: { actualStart: D('2026-03-30'), actualStop: E('2026-04-02'), plannedResume: D('2026-05-01'), isSuspended: true },
  resumeUnknown: { actualStart: D('2026-03-30'), actualStop: E('2026-04-02'), isSuspended: true },
}

// Spec: SQ-5
const STATE_GLYPH: Readonly<Record<State, string>> = {
  notStarted: 'PM-1a',
  inProgress: 'PM-1',
  finished: 'PM-2',
  resumePlanned: 'PM-3',
  resumeUnknown: 'PM-3',
}

interface TaskSpec {
  readonly uid: number
  readonly name: string
  readonly state: State
}

const TASKS: readonly TaskSpec[] = [
  { uid: 1, name: 'Alpha', state: 'notStarted' },
  { uid: 2, name: 'Alpine', state: 'inProgress' },
  { uid: 3, name: 'Bravo', state: 'finished' },
  { uid: 4, name: 'Charlie', state: 'resumePlanned' },
  { uid: 5, name: 'Delta', state: 'resumeUnknown' },
]
const G_TASK_GROUP = 'g-task-group'

// Why: CR-760 made SQ-5 show PM-4 for a late task (T-021b); the template's status date would make most of these
// April tasks late, so the fixture has none and every row shows its T-019a state (the CR-760 file holds the late ones).
const { statusDate: _noStatusDate, ...TEMPLATE_PROJECT } = TEMPLATE.scheduleData['project'] as Loose
const SCHEDULE = {
  ...TEMPLATE.scheduleData,
  project: TEMPLATE_PROJECT,
  tasks: TASKS.map((spec) => ({
    uid: spec.uid,
    siblingIndex: spec.uid,
    name: spec.name,
    start: D(`2026-04-0${spec.uid}`),
    finish: D(`2026-04-1${spec.uid}`),
    milestone: false,
    ...STATE_FIELDS[spec.state],
    grs: { style: blankTaskStyle(false), taskGroupId: G_TASK_GROUP },
  })),
  taskGroups: [{ id: G_TASK_GROUP, siblingIndex: 0, name: 'Row', style: { color: { type: 'theme' } }, showMode: 'automatic' }],
  resources: undefined,
  assignments: undefined,
} as unknown as ScheduleData

const CANVAS: ScreenRect = { x: 0, y: 56, width: 1000, height: 600 }

const step = (session: ScreenSession, type: string): ScreenSession =>
  advanceScreenSession(session, { type } as unknown as SessionEvent).state

const SHOWN = step(emptyScreenSession, 'searchEntryPressed')
const JA = { ...SHOWN, screen: { ...SHOWN.screen, screenLanguage: 'ja', helpLanguage: 'ja' } } as unknown as ScreenSession
const NO_VIEW: TableView = NO_ROW_CHECKED

// Why: CR-723 split the panel (screen only) from the table's view (the document's); a pane carries both.
interface Pane {
  readonly panel: SearchWindowSession
  readonly view: TableView
}

const TASK_PANEL: Pane = { panel: { ...emptySearchWindowSession, table: 'tasks' }, view: NO_VIEW }
const COMMENT_PANEL: Pane = { panel: { ...emptySearchWindowSession, table: 'commentBoxes' }, view: NO_VIEW }

// Spec: SQ-5, DG-1, DG-2, DG-3, T-315
const viewOf = (pane: Pane, bottlenecks?: ReadonlySet<number>): SearchWindowView =>
  found(
    searchWindowFromSession(
      JA,
      pane.panel,
      pane.view,
      SCHEDULE,
      CANVAS,
      bottlenecks === undefined ? undefined : { lastDiagnosisState: 'current', diagnosisStatuses: new Map([...bottlenecks].map((uid) => [uid, 'bottleneck'])) },
    ),
    'a view of a shown panel',
  )

const opened = (column: string, pane: Pane = TASK_PANEL): Pane => ({
  panel: found(searchWindowWithFilterOpened(JA, pane.panel, pane.view, column), `the panel after IC-122 on ${column}`),
  view: pane.view,
})

const entered = (pane: Pane, entry: string, what: string, listed?: readonly string[] | null): Pane => ({
  panel: pane.panel,
  view: found(searchWindowAfterFilterEntry(JA, pane.panel, pane.view, entry, SCHEDULE, undefined, listed), what),
})

type ValuesMenu = Extract<NonNullable<SearchWindowView['filterMenu']>, { kind: 'values' }>

function valuesOf(pane: Pane): ValuesMenu {
  const menu = found(viewOf(pane).filterMenu, 'an open filter')
  if (menu.kind !== 'values') throw new Error(`the open filter of ${menu.column} is ${menu.kind}`)
  return menu
}

const shownMarks = (menu: ValuesMenu): Readonly<Record<string, boolean>> =>
  Object.fromEntries(menu.values.map((one) => [one.label, one.isShown]))

// Why: the surface lists the values whose label the typed word matches (SV-7, IF-9); this is that list.
const listedFor = (menu: ValuesMenu, typed: string): readonly string[] =>
  menu.values.filter((one) => isFilterValueListed(one.label, typed)).map((one) => one.value)

const cellsByColumn = (view: SearchWindowView, uid: number): Readonly<Record<string, string>> => {
  const line = found(
    view.rows.find((one) => one.target.kind === 'task' && one.target.taskUid === uid),
    `the row of task ${uid}`,
  )
  return Object.fromEntries(view.columns.map((column, at) => [column.column, line.cells[at] ?? '']))
}

const reportTask = (uid: number, name: string, start: string, extra: Loose = {}): Loose => ({
  uid,
  name,
  start: `${start}T08:00:00`,
  finish: `${start}T17:00:00`,
  milestone: false,
  ...extra,
  grs: { style: blankTaskStyle(false), taskGroupId: G_TASK_GROUP },
})

const REPORT_SCHEDULE = {
  tasks: [
    reportTask(1, 'Alpha', '2026-03-02'),
    reportTask(2, 'Bravo', '2026-01-05', { actualStart: '2026-01-05T08:00:00', actualStop: '2026-01-05T17:00:00' }),
    reportTask(3, 'Charlie', '2026-02-02'),
    reportTask(4, 'Delta', '2026-01-01'),
    reportTask(5, 'Echo', '2026-01-01', { actualStart: '2026-01-01T08:00:00', actualFinish: '2026-01-09T17:00:00' }),
    reportTask(6, 'Foxtrot', '2026-04-01'),
  ],
  // Why: CR-710 shows the T-314 quantities through 1d = Project.minutesPerDay (empty, so S-128 = 480 minutes, TX-8).
  project: {},
} as unknown as ScheduleData

// Why: CR-710 holds the quantities in working minutes (T-314); 480 is one working day of the fixture (S-128).
const QUANTITIES = { dependencyDelayMinutes: 480, internalDelayMinutes: 960, delayContributionMinutes: 2400, reachedEndTaskCount: 2 }

const REPORT: DelayDiagnosisReport = {
  isDiagnosed: true,
  statusDate: '2026-01-02T00:00:00',
  findings: [
    { findingReason: 'duplicateDependency', findingType: 'contradiction', fixStageIndex: 0, taskUid: 1, taskName: 'Alpha', values: { start: '2026-03-02' }, suggestedActualFinish: null },
    { findingReason: 'dependencyBetweenParentAndChild', findingType: 'suspicion', fixStageIndex: 0, taskUid: 6, taskName: 'Foxtrot', values: { actualToPlannedDurationPercent: 0 }, suggestedActualFinish: null },
  ],
  bottlenecks: [{ taskUid: 2, taskName: 'Bravo', ...QUANTITIES, bottleneckAncestorTaskUids: [3, 2] }],
  endTaskDelays: [],
  diagnosisBlockers: [],
  unreliableTaskCount: 1,
  diagnosisMarks: [
    { taskUid: 1, diagnosisMark: 'unreliable' },
    { taskUid: 2, diagnosisMark: 'bottleneck' },
    { taskUid: 3, diagnosisMark: 'bottleneckPath' },
    { taskUid: 4, diagnosisMark: 'delay' },
  ],
  finishedDelayContributions: [{ taskUid: 5, taskName: 'Echo', ...QUANTITIES }],
  derivedParentTasks: [],
  delays: [],
} as unknown as DelayDiagnosisReport

// Spec: DT-1
const REPORT_GLYPH: Readonly<Record<number, string | null>> = { 1: 'DG-1', 6: 'suspicion', 2: 'DG-2', 3: 'DG-3', 4: 'PM-4', 5: 'settled' }

const REPORT_SESSION = { screen: { screenLanguage: 'ja' } } as unknown as ScreenSession

interface ReportPane {
  readonly window: DelayDiagnosisReportWindow
  readonly view: TableView
}

const OPENED_REPORT: ReportPane = { window: OPENED_DELAY_DIAGNOSIS_REPORT, view: NO_VIEW }

const reportViewOf = (pane: ReportPane): DelayDiagnosisReportView =>
  found(
    delayDiagnosisReportFromWindow(REPORT_SESSION, 'Control', pane.window, pane.view, REPORT, REPORT_SCHEDULE, { canvas: CANVAS, textSizeStep: 1 }),
    'a view of the report window',
  )

const REPORT_ROWS = { report: REPORT, schedule: REPORT_SCHEDULE, language: 'ja' as const }

function reportAfter(pane: ReportPane, entry: string, column: string | null, listed?: readonly string[]): ReportPane {
  const after = found(delayDiagnosisReportAfterEntry(pane.window, pane.view, entry, column, REPORT_ROWS, listed), `the report after ${entry}`)
  return { window: found(after.window, `the report window after ${entry}`), view: after.view }
}

type ReportValuesMenu = Extract<NonNullable<DelayDiagnosisReportView['filterMenu']>, { kind: 'values' }>

function reportValuesOf(pane: ReportPane): ReportValuesMenu {
  const menu = found(reportViewOf(pane).filterMenu, 'an open report filter')
  if (menu.kind !== 'values') throw new Error(`the open report filter of ${menu.column} is ${menu.kind}`)
  return menu
}

/** @purity non-pure */
function drawnPanel(pane: Pane): FakeElement {
  const built = stage()
  const view = viewOf(pane)
  const box = searchWindowBoxOf(view, { width: 0.5, height: 0.5 })
  return searchWindowElement(built.host, view, { box, fontPx: FONT_PX }, new Map<string, HTMLElement>()) as unknown as FakeElement
}

/** @purity non-pure */
function drawnMenu(pane: Pane): readonly FakeElement[] {
  const built = stage()
  const menu = found(viewOf(pane).filterMenu, 'an open filter')
  return selfAndDescendants(searchFilterMenuElement(built.host, menu, 16, new Map<string, HTMLElement>()) as unknown as FakeElement)
}

describe('CR-660 -- the clauses this file is driven by', () => {
  it('T-330, T-331, T-346, T-347 and FR-134 still read this way', () => {
    expect(REQUIREMENTS).toContain(T_331_ORDER)
    expect(REQUIREMENTS).toContain(T_347_ORDER)
    expect(REQUIREMENTS).toContain(FR_134_COLUMNS)
    expect(cellOf('T-330', 'SV-6', '定め')).toContain(SV_6_FIXED)
    expect(cellOf('T-346', 'RW-10', '定め')).toContain(RW_10_FIXED)
    for (const clause of [
      SV_7_CONTROLS_FIRST,
      SV_7_CONTROLS,
      SV_7_CONTROLS_STAY,
      SV_7_NARROW,
      SV_7_MARKS_KEPT,
      SV_7_LISTED_ONLY,
      SV_7_DATES,
      SV_7_HEADING_WORD,
      SV_7_CLOSE,
    ]) {
      expect(cellOf('T-330', 'SV-7', '定め')).toContain(clause)
    }
    expect(cellOf('T-330', 'SV-18', '定め')).toContain(SV_18_ROWS)
    expect(cellOf('T-346', 'RW-9', '定め')).toContain(RW_9_ROWS)
    expect(cellOf('T-331', 'SQ-5', '書き方')).toContain(SQ_5_GLYPHS)
    expect(cellOf('T-331', 'SQ-15', '書き方')).toContain(SQ_15_GLYPHS)
    expect(cellOf('T-347', 'DT-1', '書き方')).toContain(DT_1_GLYPHS)
    expect(cellOf('T-347', 'DT-1', '書き方')).toContain(DT_1_INK)
    expect(cellOf('T-346', 'RW-4', '定め')).toContain(RW_4_GLYPHS)
    expect(cellOf('T-331', 'SQ-1', '書き方')).toContain(SQ_1_LINK)
    expect(cellOf('T-331', 'SQ-11', '書き方')).toContain(SQ_11_WRITTEN)
    expect(cellOf('T-331', 'SQ-12', '書き方')).toContain(SQ_12_EMPTY)
    expect(cellOf('T-331', 'SQ-13', '書き方')).toContain(SQ_13_EMPTY)
  })

  it('premise: the two tables hold the rows the CR-660 cases walk', () => {
    expect(TASK_COLUMNS).toEqual(['SQ-10', 'SQ-15', 'SQ-5', 'SQ-11', 'SQ-14', 'SQ-1', 'SQ-2', 'SQ-3', 'SQ-4', 'SQ-12', 'SQ-13', 'SQ-6'])
    expect(COMMENT_COLUMNS).toEqual(['SQ-7', 'SQ-8', 'SQ-9'])
    expect(REPORT_COLUMNS).toEqual(['DT-8', 'DT-1', 'DT-11', 'DT-3', 'DT-9', 'DT-4', 'DT-2', 'DT-5', 'DT-6', 'DT-10', 'DT-7'])
  })
})

describe('T-331 / T-347 -- the row order of each table is its column order (area 1)', () => {
  it('T-331: the tasks table lays its columns out in the row order of table T-331', () => {
    expect(viewOf(TASK_PANEL).columns.map((one) => one.column)).toEqual(TASK_COLUMNS)
  })

  it('T-331: the comment box table lays its columns out in the row order of table T-331', () => {
    expect(viewOf(COMMENT_PANEL).columns.map((one) => one.column)).toEqual(COMMENT_COLUMNS)
  })

  it('T-347 / FR-134: the report table lays its columns out in the row order of table T-347', () => {
    expect(reportViewOf(OPENED_REPORT).columns.map((one) => one.column)).toEqual(REPORT_COLUMNS)
  })

  it('T-331 / T-347: each heading is the dictionary word of its column', () => {
    for (const column of viewOf(TASK_PANEL).columns) {
      const word = found(WORDS.searchColumns.find((one) => one.specTableRowId === column.column), `the word of ${column.column}`)
      expect(column.heading, column.column).toBe(word.text.ja)
      expect(column.heading, `${column.column} heading cell of T-331`).toBe(cellOf('T-331', column.column, '列の見出し（辞書）'))
    }
    for (const column of reportViewOf(OPENED_REPORT).columns) {
      const word = found(WORDS.delayReportColumns.find((one) => one.specTableRowId === column.column), `the word of ${column.column}`)
      expect(column.heading, column.column).toBe(word.text.ja)
      expect(column.heading, `${column.column} heading cell of T-347`).toBe(cellOf('T-347', column.column, '欄の見出し（辞書）'))
    }
  })

  it('SV-6: the tasks table fixes its columns up to SQ-1 (status, progress, task type, task) and no other', () => {
    const fixed = viewOf(TASK_PANEL).columns.filter((one) => one.isFixed).map((one) => one.column)
    expect(fixed).toEqual(TASK_COLUMNS.slice(0, TASK_COLUMNS.indexOf('SQ-1') + 1))
    expect(fixed).toEqual(['SQ-10', 'SQ-15', 'SQ-5', 'SQ-11', 'SQ-14', 'SQ-1'])
  })

  it('SV-6: the comment box table still fixes SQ-7 only', () => {
    expect(viewOf(COMMENT_PANEL).columns.filter((one) => one.isFixed).map((one) => one.column)).toEqual(['SQ-7'])
  })

  it('RW-10: the report fixes DT-8, DT-1, DT-11, DT-3, DT-9 and DT-4 (the left six of T-347) and no other', () => {
    const fixed = reportViewOf(OPENED_REPORT).columns.filter((one) => one.isFixed).map((one) => one.column)
    expect(fixed).toEqual(REPORT_COLUMNS.slice(0, REPORT_COLUMNS.indexOf('DT-4') + 1))
    expect(fixed).toEqual(['DT-8', 'DT-1', 'DT-11', 'DT-3', 'DT-9', 'DT-4'])
  })

  it('SV-6: the drawn tasks table marks the headings of the fixed columns, ending at the task column', () => {
    const headings = selfAndDescendants(drawnPanel(TASK_PANEL)).filter((one) => one.tagName === 'TH')
    expect(headings.map((one) => one.getAttribute('data-column'))).toEqual(TASK_COLUMNS)
    expect(headings.map((one) => one.getAttribute('data-fixed-column') === 'true')).toEqual(
      TASK_COLUMNS.map((_, at) => at <= TASK_COLUMNS.indexOf('SQ-1')),
    )
  })

  it('SJ-1 / DT-4: the jump is the task column of each table, wherever T-331 / T-347 place it', () => {
    expect(viewOf(TASK_PANEL).jumpAt).toBe(TASK_COLUMNS.indexOf('SQ-1'))
    expect(reportViewOf(OPENED_REPORT).jumpAt).toBe(REPORT_COLUMNS.indexOf('DT-4'))
  })

  // Spec: SQ-11, SQ-12, SQ-13, IMPS-462, PA-2
  it('SQ-11 / SQ-12 / SQ-13: duration ratio as an integer percent, actual start and finish as dates, empty when not yet', () => {
    const view = viewOf(TASK_PANEL)
    expect(cellsByColumn(view, 2)['SQ-11']).toBe('40%')
    expect(cellsByColumn(view, 1)['SQ-11']).toBe('0%')
    expect(cellsByColumn(view, 3)['SQ-12']).toBe('2026/03/30')
    expect(cellsByColumn(view, 3)['SQ-13']).toBe('2026/04/08')
    expect(cellsByColumn(view, 1)['SQ-12'], SQ_12_EMPTY).toBe('')
    expect(cellsByColumn(view, 2)['SQ-13'], SQ_13_EMPTY).toBe('')
  })
})

describe('T-330 SV-7 -- the search field of a value filter narrows the list, never the marks (area 2)', () => {
  it('SV-7 / SV-4: the list is narrowed by the SV-4 comparison -- full width and case folded, kana kept apart', () => {
    expect(isFilterValueListed('Alpha', 'ALP')).toBe(true)
    expect(isFilterValueListed('Alpha', 'ａｌｐ')).toBe(true)
    expect(isFilterValueListed('Bravo', 'alp')).toBe(false)
    expect(isFilterValueListed('レビュー', 'れびゅー')).toBe(false)
    expect(isFilterValueListed('Bravo', '')).toBe(true)
  })

  it(`SV-7 「${SV_7_LISTED_ONLY}」 -- IC-126 with a narrowed list hides only the listed values`, () => {
    const panel = opened('SQ-1')
    const menu = valuesOf(panel)
    const listed = listedFor(menu, 'alp')
    expect(listed.length, 'premise: the word lists two of the names').toBe(2)
    const after = entered(panel, 'IC-126', 'the panel after IC-126', listed)
    expect(shownMarks(valuesOf(after))).toEqual({ Alpha: false, Alpine: false, Bravo: true, Charlie: true, Delta: true })
    const names = viewOf(after).rows.map((row) => cellsByColumn(viewOf(after), row.target.kind === 'task' ? row.target.taskUid : 0)['SQ-1'])
    expect(names).toEqual(['Bravo', 'Charlie', 'Delta'])
  })

  it(`SV-7 「${SV_7_LISTED_ONLY}」 -- IC-125 with a narrowed list shows only the listed values`, () => {
    const hidden = entered(opened('SQ-1'), 'IC-126', 'the panel after IC-126 on all')
    const listed = listedFor(valuesOf(hidden), 'alpi')
    expect(listed.length, 'premise: the word lists one name').toBe(1)
    const after = entered(hidden, 'IC-125', 'the panel after IC-125', listed)
    expect(shownMarks(valuesOf(after))).toEqual({ Alpha: false, Alpine: true, Bravo: false, Charlie: false, Delta: false })
  })

  it('SV-7 IC-125 / IC-126 on the report: a narrowed list changes only the listed values', () => {
    const open = reportAfter(OPENED_REPORT, 'IC-122', 'DT-4')
    const menu = reportValuesOf(open)
    const listed = menu.values.filter((one) => isFilterValueListed(one.label, 'a')).map((one) => one.value)
    const unlisted = menu.values.filter((one) => !isFilterValueListed(one.label, 'a')).map((one) => one.label)
    expect(unlisted.length, 'premise: the word leaves some names out').toBeGreaterThan(0)
    const after = reportValuesOf(reportAfter(open, 'IC-126', null, listed))
    for (const one of after.values) expect(one.isShown, one.label).toBe(unlisted.includes(one.label))
  })

  it('SV-7: with no narrowed list IC-126 still hides every value (the list is the whole list)', () => {
    const after = entered(opened('SQ-1'), 'IC-126', 'IC-126', null)
    expect(Object.values(shownMarks(valuesOf(after))).every((one) => !one)).toBe(true)
  })

  it(`SV-7 「${SV_7_CONTROLS_FIRST}」 -- the drawn value filter puts the search field, then IC-125 / IC-126 / IC-123 / IC-124, then the value list`, () => {
    const all = drawnMenu(opened('SQ-1'))
    const search = all.findIndex((one) => one.tagName === 'INPUT' && one.getAttribute('type') === 'search')
    const entries = ['IC-125', 'IC-126', 'IC-123', 'IC-124'].map((icon) => all.findIndex((one) => one.getAttribute('data-icon') === icon))
    const firstMark = all.findIndex((one) => one.tagName === 'INPUT' && one.getAttribute('type') === 'checkbox')
    expect(search, 'the value filter draws a search field').toBeGreaterThanOrEqual(0)
    for (const at of entries) expect(at).toBeGreaterThan(search)
    expect(firstMark).toBeGreaterThan(Math.max(...entries))
    const hint = found(WORDS.searchWindow.find((one) => one.part === 'filterSearch'), 'the filterSearch word').text.ja
    expect(all[search]?.getAttribute('placeholder')).toBe(hint)
  })

  it(`SV-7 「${SV_7_DATES}」 -- a date filter draws no search field, and its entries above the two dates`, () => {
    for (const column of ['SQ-3', 'SQ-12', 'SQ-13']) {
      const all = drawnMenu(opened(column))
      expect(all.some((one) => one.tagName === 'INPUT' && one.getAttribute('type') === 'search'), column).toBe(false)
      const sort = all.findIndex((one) => one.getAttribute('data-icon') === 'IC-124')
      const dates = all.map((one, at) => (one.tagName === 'INPUT' && one.getAttribute('type') === 'date' ? at : -1)).filter((at) => at >= 0)
      expect(dates, column).toHaveLength(2)
      for (const at of dates) expect(at, column).toBeGreaterThan(sort)
    }
  })
})

describe('T-330 SV-7 -- the open filter closes on its own entrance pressed again (area 3)', () => {
  it(`SV-7 「${SV_7_CLOSE}」 -- IC-122 of the same column closes the tasks table filter`, () => {
    const open = opened('SQ-11')
    expect(viewOf(open).filterMenu?.column).toBe('SQ-11')
    const again = opened('SQ-11', open)
    expect(viewOf(again).filterMenu).toBeNull()
  })

  it('SV-7: IC-122 of another column still switches to that column instead of closing', () => {
    expect(viewOf(opened('SQ-1', opened('SQ-5'))).filterMenu?.column).toBe('SQ-1')
  })

  // Spec: IMPS-626
  it('SV-7 / T-346: IC-122 of the same column closes the report filter too', () => {
    const open = reportAfter(OPENED_REPORT, 'IC-122', 'DT-3')
    expect(reportViewOf(open).filterMenu?.column).toBe('DT-3')
    expect(reportViewOf(reportAfter(open, 'IC-122', 'DT-3')).filterMenu).toBeNull()
  })
})

describe('T-331 SQ-5 / T-347 DT-1 / T-346 RW-4 -- the leading glyph of a status (area 4)', () => {
  it(`SQ-5 「${SQ_5_GLYPHS}」`, () => {
    const view = viewOf(TASK_PANEL)
    expect(view.glyphAt).toBe(TASK_COLUMNS.indexOf('SQ-15'))
    for (const task of TASKS) {
      const row = found(view.rows.find((one) => one.target.kind === 'task' && one.target.taskUid === task.uid), `row ${task.uid}`)
      expect(row.progressGlyph, `${task.name} (${task.state})`).toBe(STATE_GLYPH[task.state])
    }
  })

  it('SQ-15 draws a flame for the bottleneck and SQ-5 keeps its own mark', () => {
    const view = viewOf(TASK_PANEL, new Set([2]))
    expect(view.rows.find((one) => one.target.kind === 'task' && one.target.taskUid === 2)?.glyph).toBe('DG-2')
    for (const task of TASKS.filter((one) => one.uid !== 2)) {
      const row = found(view.rows.find((one) => one.target.kind === 'task' && one.target.taskUid === task.uid), `row ${task.uid}`)
      expect(row.progressGlyph, `${task.name} (${task.state})`).toBe(STATE_GLYPH[task.state])
    }
  })

  it('SQ-5: the comment box table draws no glyph', () => {
    expect(viewOf(COMMENT_PANEL).glyphAt ?? null).toBeNull()
  })

  it(`DT-1 ${DT_1_GLYPHS}, including suspicion and confirmed delay`, () => {
    const view = reportViewOf(OPENED_REPORT)
    expect(view.glyphAt).toBe(REPORT_COLUMNS.indexOf('DT-1'))
    expect(view.rows.length, 'premise: the report holds one row per status').toBe(6)
    for (const row of view.rows) {
      const uid = row.target.kind === 'task' ? row.target.taskUid : -1
      expect(row.glyph, `task ${uid} (${row.status})`).toBe(REPORT_GLYPH[uid])
    }
  })

  it(`RW-4 「${RW_4_GLYPHS}」`, () => {
    const view = reportViewOf(OPENED_REPORT)
    const byStatus = new Map(view.rows.map((row) => [row.status, row.glyph]))
    const statusLines = view.summary.filter((one) => one.status !== null)
    expect(statusLines.length, 'premise: the summary has a line per status').toBeGreaterThan(0)
    for (const line of statusLines) {
      if (byStatus.has(found(line.status, 'a status'))) expect(line.glyph, String(line.status)).toBe(byStatus.get(found(line.status, 'a status')))
    }
  })

  it(`SQ-1 「${SQ_1_LINK}」 -- the drawn task names are underlined (the color is checked in the browser)`, () => {
    const jump = selfAndDescendants(drawnPanel(TASK_PANEL)).filter((one) => one.tagName === 'TD' && one.getAttribute('data-search-task') !== null)
    expect(jump.length).toBe(TASKS.length)
    for (const cell of jump) expect((cell.getAttribute('style') ?? '').replace(/\s+/g, ''), cell.textContent ?? '').toContain('text-decoration:underline')
  })
})

describe('T-330 SV-18 / T-346 RW-9 -- the default width of a column is its T-206 row, or measured (area 5)', () => {
  it('T-206: every width row names the column SV-18 / RW-9 give it', () => {
    for (const [column, row] of Object.entries(WIDTH_ROW)) expect(cellOf('T-206', row, '値'), `${row} -> ${column}`).toContain(`\`${column}\``)
  })

  it('SV-18: each tasks and comment box column starts at its T-206 width; a measured one unmeasured reads the S-425 floor', () => {
    for (const panel of [TASK_PANEL, COMMENT_PANEL]) {
      for (const column of viewOf(panel).columns) {
        expect(columnWidthPx(column, SIZING), `${column.column} -> ${WIDTH_ROW[column.column]}`).toBe(MEASURED_WITHOUT_ROW.has(column.column) ? SIZING.floor : settingPx(found(WIDTH_ROW[column.column], column.column)))
      }
    }
  })

  it('RW-9: each report column starts at its T-206 width; a measured one unmeasured reads the S-425 floor', () => {
    for (const column of reportViewOf(OPENED_REPORT).columns) {
      const expected = MEASURED_WITHOUT_ROW.has(column.column) ? SIZING.floor : settingPx(found(WIDTH_ROW[column.column], column.column))
      expect(columnWidthPx(column, SIZING), `${column.column} -> ${WIDTH_ROW[column.column]}`).toBe(expected)
    }
  })

  // Spec: SV-18, IMPS-2060
  it('SV-18: the drawn tasks table gives each column its T-206 width, in the heading and in the rows, and each pane the sum of its own', () => {
    const all = selfAndDescendants(drawnPanel(TASK_PANEL))
    const widths = TASK_COLUMNS.map((column) => MEASURED_WITHOUT_ROW.has(column) ? SIZING.floor : settingPx(found(WIDTH_ROW[column], column)))
    const fixedCount = all.filter((one) => one.tagName === 'TH' && one.getAttribute('data-fixed-column') === 'true').length
    const sum = (some: readonly number[]): number => some.reduce((total, one) => total + one, 0)
    const panes = ['corner', 'headingRest', 'fixedRows', 'restRows']
    const paneTable = (pane: string): FakeElement | undefined =>
      all.find((one) => one.getAttribute('data-table-pane') === pane)?.childNodes.find((one): one is FakeElement => (one as FakeElement).tagName === 'TABLE')
    for (const pane of panes) {
      const own = pane === 'corner' || pane === 'fixedRows' ? widths.slice(0, fixedCount) : widths.slice(fixedCount)
      const table = paneTable(pane)
      const cols = selfAndDescendants(table as FakeElement).filter((one) => one.tagName === 'COL').map((one) => (one.getAttribute('style') ?? '').replace(/\s+/g, ''))
      expect(cols, pane).toEqual(own.map((one) => `width:${one}px;`))
      expect((table?.getAttribute('style') ?? '').replace(/\s+/g, ''), pane).toContain(`width:${sum(own)}px`)
    }
    expect(fixedCount, 'premise: the tasks table fixes columns on the left (SV-6)').toBeGreaterThan(0)
  })
})
