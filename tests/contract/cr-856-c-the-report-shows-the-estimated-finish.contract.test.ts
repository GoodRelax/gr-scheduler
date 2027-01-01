// File: cr-856-c-the-report-shows-the-estimated-finish.contract.test: CR-856 item C (JDG-3477) spec-only contract: the Delay Diagnosis Report table gains the Estimated Finish column DT-10 between DT-6 and DT-7 (T-347, IMPS-639, RW-9, RW-10, DQ-1 / BD-1, S-636).

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { agentApiMembers, type AgentApiWiring } from '../../src/adapter/agent-api-endpoint/agent-api-members'
import type { AgentSnapshot } from '../../src/adapter/agent-api-endpoint/snapshot-source'
import { DEFAULT_TASK_GROUP_NAME } from '../../src/adapter/screen-renderer/screen-renderer'
import type { Document } from '../../src/entity/document-model/document/document'
import { NOT_STORED_LIMITS, type EditHistory } from '../../src/entity/document-model/edit-history/edit-history'
import { emptySelection } from '../../src/entity/document-model/selection/selection'
import type { ChangeStep, SettingsLimits } from '../../src/use-case/apply-document-change/apply-document-change'
import { emptyChangeWatchers, notifyChangeWatchers } from '../../src/use-case/notify-change-watchers/notify-change-watchers'
import { descendants } from '../fixtures/fake-browser'
import { OPENED_REPORT, reportViewOf } from './cr-721-stage'
import { windowStage } from './cr-731-window-stage'
import { specTable, unbroken } from './spec-table'
import { columnKeyOf } from './cr-919-column-keys'

type Loose = Record<string, unknown>
type Words = { readonly ja: string; readonly en: string }

const SPEC = join(process.cwd(), 'docs', 'spec')
const REQUIREMENTS = readRepoFile(join(SPEC, '01-04-requirements.md'), 'utf8').replace(/\r\n/g, '\n')
const WORDS = JSON.parse(readRepoFile(join(SPEC, '_source', 'display-words.json'), 'utf8')) as {
  readonly delayReportColumns: readonly { readonly specTableRowId: string; readonly text: Words }[]
}
const DOCUMENT_SCHEMA = JSON.parse(readRepoFile(join(SPEC, '_source', 'grs-document.schema.json'), 'utf8')) as unknown

// Why: the clauses quoted byte for byte from docs/spec/spec-ch4-07.md and spec-ch4-06.md (CR-856 section 4).
const DT_10_ROW =
  '| DT-10 | 終了見込み | 表 T-314 の `DQ-1`（表 T-313 の `BD-1`）。<br>解析が終了見込みを置かなかった `Task`（表 T-316 の診断阻害が止めた範囲）は空 | yyyy/mm/dd —— 1 つの日。<br>時刻を表示するときの形は `FR-158` の 表 T-375 の `TX-7` に従う | いつから・いつまで（終了見込みの瞬間で比べる） | FR-134 |'
const IMPS_639_ROW =
  '| IMPS-639 | 欄の順 | `GRS` は、表 T-347 の欄を表 T-347 の行の順に左から並べること。 | FR-134 |'
const RW_9_MEASURED = '`GRS` は、中身の字の幅が決まる列（`DT-1`・`DT-11`・`DT-3`・`DT-9`・`DT-5`・`DT-6`・`DT-10`）の既定の幅を、`SV-18` と同じ規則で測ること。'
const RW_9_NO_SETTING = '`GRS` は、`DT-10` と `DT-11` に既定の幅の設定値を持たせず、いつも測ること。'
const RW_10_FIXED =
  '横は `DT-8`・`DT-1`・`DT-11`・`DT-3`・`DT-9`・`DT-4`（表示・診断結果・進捗ステータス・予実期間比・タスク種別・タスク —— 表 T-347 の並びで左の 6 列）を左に固定し'
const DQ_1_ROW = '| DQ-1 | 終了見込み | `estimatedFinish` | 表 T-313 の `BD-1` |'
const BD_1_STARTED =
  'タスクが着手済みで未完了の間、`GRS` は計算の起点から残りの期間だけプロジェクトカレンダーの稼働時間を進めた瞬間と `finish` の遅い方を終了見込みとすること。'
const BD_1_TIME_LEFT =
  'タスクが着手済みで未完了で、計画期間 − 実績の期間が 0 より大きい間、`GRS` は診断に使う残りの期間を `計画期間 − 実績の期間` とすること（計画期間は `FR-012` の `IMPS-460`・`IMPS-461` の予定の期間、実績の期間は `FR-011`、単位は稼働時間の分）。'
const BD_1_USED_UP =
  'タスクが着手済みで未完了で、計画期間 − 実績の期間が 0 以下の間、`GRS` は診断に使う残りの期間を `min(1d, 計画期間)` とすること（`FR-054` の `1d`）。'
const BD_1_NOT_STARTED =
  'タスクが未着手の間、`GRS` は最早開始と基準日の 00:00 の遅い方から計画期間だけ稼働時間を進めた瞬間を終了見込みとすること。'

const REPORT_IDS: readonly string[] = specTable('T-347').rows.map((row) => row.id)
const FIXED_IDS = ['DT-8', 'DT-1', 'DT-11', 'DT-3', 'DT-9', 'DT-4']
const MEASURED_IDS = ['DT-1', 'DT-11', 'DT-3', 'DT-9', 'DT-5', 'DT-6', 'DT-10']

const wordOf = (row: string): Words => {
  const found = WORDS.delayReportColumns.find((one) => one.specTableRowId === row)
  if (found === undefined) throw new Error(`the dictionary delayReportColumns has no ${row}`)
  return found.text
}

const cellOf = (table: string, id: string, heading: string): string =>
  unbroken(specTable(table).rows.find((one) => one.id === id)?.by[heading] ?? '')

// Spec: T-347, IMPS-639, RW-9, RW-10, DQ-1, BD-1
describe('CR-856 C -- the manuscript these cases read', () => {
  it('DT-10, IMPS-639 and DQ-1 stand byte for byte in the requirements', () => {
    expect(REQUIREMENTS).toContain(DT_10_ROW)
    expect(REQUIREMENTS).toContain(IMPS_639_ROW)
    expect(REQUIREMENTS).toContain(DQ_1_ROW)
  })

  it('RW-9 measures DT-10 and gives it no default width setting; RW-10 still fixes the left six columns', () => {
    expect(cellOf('T-346', 'RW-9', '定め')).toContain(RW_9_MEASURED)
    expect(cellOf('T-346', 'RW-9', '定め')).toContain(RW_9_NO_SETTING)
    expect(cellOf('T-346', 'RW-10', '定め')).toContain(RW_10_FIXED)
  })

  it('BD-1 still says how the estimated finish of a started and of a not started task is placed', () => {
    const bd1 = unbroken(specTable('T-313').rows.find((one) => one.id === 'BD-1')?.cells.join(' | ') ?? '')
    for (const clause of [BD_1_STARTED, BD_1_TIME_LEFT, BD_1_USED_UP, BD_1_NOT_STARTED]) expect(bd1).toContain(clause)
  })

  it('table T-347 lists DT-10 between DT-6 and DT-7', () => {
    expect(REPORT_IDS).toEqual(['DT-8', 'DT-1', 'DT-11', 'DT-3', 'DT-9', 'DT-4', 'DT-2', 'DT-5', 'DT-6', 'DT-10', 'DT-7'])
  })

  it('the dictionary words of DT-10 are 終了見込み / Estimated Finish, written after DT-6', () => {
    expect(wordOf('DT-10')).toEqual({ ja: '終了見込み', en: 'Estimated Finish' })
    const order = WORDS.delayReportColumns.map((one) => one.specTableRowId)
    expect(order.indexOf('DT-10')).toBe(order.indexOf('DT-6') + 1)
  })

  it('table T-206 holds no default width setting for DT-10 (RW-9)', () => {
    const rows = specTable('T-206').rows.filter((one) => one.cells.join(' ').includes('DT-10'))
    expect(rows.map((one) => one.id)).toEqual([])
  })
})

// Spec: S-636
describe('S-636 -- the saved view of the report names the new column estimatedFinish', () => {
  const columnEnums = (value: unknown): (readonly string[])[] =>
    Array.isArray(value)
      ? value.flatMap(columnEnums)
      : value !== null && typeof value === 'object'
        ? [
            ...(Array.isArray((value as Loose)['enum']) && ((value as Loose)['enum'] as unknown[]).includes('actualDates')
              ? [(value as Loose)['enum'] as string[]]
              : []),
            ...Object.values(value).flatMap(columnEnums),
          ]
        : []

  it('every column enum of grs-document.schema.json that names actualDates names estimatedFinish right after it', () => {
    const enums = columnEnums(DOCUMENT_SCHEMA)
    expect(enums.length, 'premise: the schema has column enums').toBeGreaterThanOrEqual(3)
    for (const one of enums) expect(one.indexOf('estimatedFinish'), JSON.stringify(one)).toBe(one.indexOf('actualDates') + 1)
  })
})

interface ReportColumn {
  readonly column: string
  readonly heading: string
  readonly isFixed: boolean
  readonly widthSamples: readonly string[] | null
}
const reportColumns = (): readonly ReportColumn[] => reportViewOf(OPENED_REPORT).columns as unknown as readonly ReportColumn[]

// Spec: IMPS-639, RW-9, RW-10, T-347
describe('IMPS-639 / RW-10 / RW-9 -- the opened report window', () => {
  it('the columns are in the row order of table T-347, DT-10 after DT-6 and before DT-7', () => {
    expect(reportColumns().map((one) => one.column)).toEqual(REPORT_IDS)
  })

  it('each heading is the dictionary word of its column; DT-10 reads 終了見込み', () => {
    for (const column of reportColumns()) expect(column.heading, column.column).toBe(wordOf(column.column).ja)
    expect(reportColumns().find((one) => one.column === 'DT-10')?.heading).toBe('終了見込み')
  })

  it('the left six columns stay the fixed ones and DT-10 is not fixed', () => {
    expect(reportColumns().filter((one) => one.isFixed).map((one) => one.column)).toEqual(FIXED_IDS)
  })

  it('DT-10 is measured like DT-5 and DT-6: the measured columns are DT-1, DT-11, DT-3, DT-9, DT-5, DT-6, DT-10', () => {
    expect(reportColumns().filter((one) => one.widthSamples !== null).map((one) => one.column)).toEqual(MEASURED_IDS)
  })
})

// Why: the Agent API makes the diagnosis at the time of the call from the document (AM-28), so the cell values follow BD-1 alone.
const TEMPLATE = JSON.parse(
  readRepoFile(join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'), 'utf8'),
) as Loose & { readonly scheduleData: Loose }

interface TableColumn {
  readonly columnKey: string
  readonly ja: string
  readonly en: string
  readonly valueType: string
}
interface TableRow {
  readonly rowKey: number | string
  readonly cells: readonly { readonly columnKey: string; readonly text: string }[]
}
interface TablePage {
  readonly columns: readonly TableColumn[]
  readonly rows: readonly TableRow[]
}
interface Reader {
  readTableRows(table: string, word?: string, followsScreenFiltersAndSort?: boolean): TablePage
}

const CHANGE_WATCHERS = emptyChangeWatchers()
const SETTINGS_LIMITS: SettingsLimits = { zoomMin: 0.02, zoomMax: 64, taskGroupLanesWidthWithoutTaskGroupPanel: 982 }
const STAMP = { scheduleDataUpdatedAt: '2026-10-18T10:00:00Z', documentUpdatedAt: '2026-10-18T10:00:00Z', lastEditedBy: { type: 'user' } }

function readerOf(document: Document): Reader {
  const state: { document: Document; history: EditHistory<ChangeStep> } = { document, history: { done: [], undone: [] } }
  const readSnapshot = (): AgentSnapshot => ({
    defaultTaskGroupName: DEFAULT_TASK_GROUP_NAME,
    document: state.document,
    documentAsWritten: state.document,
    selection: emptySelection(),
    frame: null,
    exportScene: null,
    isGestureInFlight: false,
    isEditingInPlace: false,
    isQuestionAsked: false,
    isDeliveringNotices: false,
    historyLimits: { maxSteps: NOT_STORED_LIMITS['S-94'], maxTotalSizeBytes: NOT_STORED_LIMITS['S-95'] * 1024 * 1024 },
    settingsLimits: SETTINGS_LIMITS,
    readAt: '2026-10-18T08:30:00Z',
    localReadAt: '2026-10-18T09:00:00',
  })
  const wiring: AgentApiWiring = {
    changeWatchers: CHANGE_WATCHERS,
    source: { readSnapshot },
    holder: {
      read: () => ({ document: state.document, history: state.history }),
      replace: (next) => {
        state.document = next.document
        state.history = next.history
      },
    },
    audience: { deliver: (one, isScheduleDataUpdated) => notifyChangeWatchers(CHANGE_WATCHERS, { document: one, isScheduleDataUpdated }) },
    rasterizer: undefined,
    takeInDocument: undefined,
    shownTasks: undefined,
    readNewTaskGroupId: () => crypto.randomUUID(),
    appShell: undefined,
    writerName: 'cr-856 c reader',
    schemaVersion: String(TEMPLATE['grsJsonVersion']),
  }
  return agentApiMembers(wiring) as unknown as Reader
}

const GROUP = 'task-group-cr-856-c'
const THEME = { type: 'theme' }
const IMPORT_SESSION = '00000000-0000-4000-8000-000000000856'

const task = (uid: number, name: string, over: Loose): Loose => ({
  uid,
  name,
  milestone: false,
  siblingIndex: uid,
  grs: {
    style: { taskShape: 'rectangle', fill: { color: THEME, opacityPercent: 100 }, stroke: { color: THEME, opacityPercent: 100, widthPx: 1 } },
    taskGroupId: GROUP,
    importOrigin: { sourceTaskUid: uid, importSessionId: IMPORT_SESSION, documentMergeCountWhenLastIncluded: 1 },
  },
  ...over,
})

// Why: Sunday 17:00. The template calendar works Monday to Friday 08:00-12:00 and 13:00-17:00 (480 minutes, 1d).
const STATUS_DATE = '2026-10-18T17:00:00'
const STARTED = 701
const NOT_STARTED = 702
const WALLED = 703

// Why: STARTED has no actualStop, so one day counts as worked (S-129): its one planned day is used up and 1d is left (BD-1);
// Sunday 17:00 + 480 working minutes is Monday 2026-10-19 17:00.
const STARTED_ESTIMATE = '2026/10/19'
// Why: NOT_STARTED is planned for two working days from max(start, 2026-10-18 00:00): Tuesday 2026-10-20 17:00.
const NOT_STARTED_ESTIMATE = '2026/10/20'
// Why: WALLED is a milestone whose start differs from its finish (T-310 VC-4), a wall of T-316 DW-1,
// so it gets no estimate.
const WALL_FINDING = 'VC-4'

function delayedDocument(view?: Loose): Document {
  const { resources: _resources, assignments: _assignments, ...template } = TEMPLATE.scheduleData
  const tasks = [
    task(STARTED, 'Started late', {
      start: '2026-03-02T08:00:00',
      finish: '2026-03-02T17:00:00',
      actualStart: '2026-03-02T08:00:00',
    }),
    task(NOT_STARTED, 'Not started yet', { start: '2026-03-03T08:00:00', finish: '2026-03-04T17:00:00' }),
    task(WALLED, 'A milestone spanning days', {
      start: '2026-03-02T08:00:00',
      finish: '2026-03-06T17:00:00',
      milestone: true,
    }),
  ]
  const settings = (TEMPLATE['documentSettings'] ?? {}) as Loose
  return {
    ...TEMPLATE,
    ...(view === undefined
      ? {}
      : { documentSettings: { ...settings, tableWindows: { ...((settings['tableWindows'] ?? {}) as Loose), delayDiagnosisReportWindow: view } } }),
    scheduleData: {
      ...template,
      documentMergeCount: 1,
      project: { ...(TEMPLATE.scheduleData['project'] as Loose), statusDate: STATUS_DATE },
      tasks,
      taskGroups: [{ id: GROUP, name: 'Main', siblingIndex: 0, style: { color: THEME } }],
    },
    documentStamp: { ...STAMP },
  } as unknown as Document
}

const page = (document: Document = delayedDocument(), follow = true): TablePage =>
  readerOf(document).readTableRows('delayDiagnosisReport', '', follow)
const rowOf = (read: TablePage, uid: number): TableRow => {
  const found = read.rows.find((row) => row.rowKey === uid)
  if (found === undefined) throw new Error(`the report has no row ${String(uid)}`)
  return found
}
const textIn = (row: TableRow, rowId: string): string => row.cells.find((one) => one.columnKey === columnKeyOf(rowId))?.text ?? ''

// Spec: AM-28, T-347, DT-10
describe('DT-10 through the Agent API -- readTableRows(delayDiagnosisReport)', () => {
  it('the columns are the rows of table T-347 in order, DT-10 among them, with its dictionary words', () => {
    const { columns } = page()
    expect(columns.map((one) => one.columnKey)).toEqual(REPORT_IDS.map(columnKeyOf))
    const dt10 = columns.find((one) => one.columnKey === columnKeyOf('DT-10'))
    expect(dt10?.ja).toBe(wordOf('DT-10').ja)
    expect(dt10?.en).toBe(wordOf('DT-10').en)
  })

  it('DT-10 is a date column: its filter picks a span of days (いつから・いつまで)', () => {
    expect(cellOf('T-347', 'DT-10', 'フィルター')).toContain('いつから')
    expect(page().columns.find((one) => one.columnKey === columnKeyOf('DT-10'))?.valueType).toBe('date')
  })

  it('premise: the three tasks stand in the report', () => {
    const keys = page().rows.map((row) => row.rowKey)
    expect(keys).toEqual(expect.arrayContaining([STARTED, NOT_STARTED, WALLED]))
  })

  it('BD-1: a started, unfinished task ends at the status date plus its remainder, written yyyy/mm/dd', () => {
    expect(textIn(rowOf(page(), STARTED), 'DT-10')).toBe(STARTED_ESTIMATE)
  })

  it('BD-1: a task not started ends at max(earliest start, the start of the status day) plus its planned working time', () => {
    expect(textIn(rowOf(page(), NOT_STARTED), 'DT-10')).toBe(NOT_STARTED_ESTIMATE)
  })

  it('DT-10 is empty for a task the analysis gave no estimate (a wall of table T-316)', () => {
    expect(cellOf('T-310', WALL_FINDING, '名'), 'premise: VC-4 is a finding of table T-310').toContain('milestoneStartDiffersFromFinish')
    expect(textIn(rowOf(page(), WALLED), 'DT-10')).toBe('')
  })

  it('S-636: a saved sort on estimatedFinish orders the rows by the estimated finish, under followsScreenFiltersAndSort only', () => {
    const keysOf = (direction: string, follow: boolean): Array<number | string> =>
      page(delayedDocument({ columnSort: { column: 'estimatedFinish', direction } }), follow).rows.map((row) => row.rowKey)
    const ascending = keysOf('ascending', true)
    const descending = keysOf('descending', true)
    expect(ascending.indexOf(STARTED)).toBeLessThan(ascending.indexOf(NOT_STARTED))
    expect(descending.indexOf(NOT_STARTED)).toBeLessThan(descending.indexOf(STARTED))
    expect(ascending.indexOf(WALLED), 'SV-8: the empty cell sorts last').toBe(ascending.length - 1)
    expect(keysOf('ascending', false)).toEqual(keysOf('descending', false))
  })
})

// Spec: IMPS-639, DT-10
describe('DT-10 in the shell -- the drawn report window', () => {
  it('IC-107 draws the headings with 終了見込み between the DT-6 and DT-7 words, and the estimated days in the rows', async () => {
    const stage = await windowStage(delayedDocument())
    await stage.press('IC-107')
    const window = stage.window()
    expect(window, 'premise: IC-107 opened the report window').not.toBeNull()
    const head = descendants(window!)
      .filter((one) => one.tagName === 'THEAD')
      .map((one) => one.textContent)
      .join(' ')
    const at = ['DT-6', 'DT-10', 'DT-7'].map((row) => head.indexOf(wordOf(row).ja))
    expect(at.every((one) => one >= 0), JSON.stringify(at)).toBe(true)
    expect([...at].sort((a, b) => a - b)).toEqual(at)
    expect(window!.textContent).toContain(STARTED_ESTIMATE)
    expect(window!.textContent).toContain(NOT_STARTED_ESTIMATE)
  })
})
