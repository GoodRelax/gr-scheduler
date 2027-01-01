// File: cr-796-s4b-the-ai-reads-the-report-and-the-resource-list.contract.test: CR-796 slice 4b: the AI reads the Delay Diagnosis Report and the Resource List in pages (AM-28, AV-17..AV-20, AM-19, T-347, T-371).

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
import { specTable, unbroken } from './spec-table'
import { columnKeyOf } from './cr-919-column-keys'

type Loose = Record<string, unknown>

const TEMPLATE = JSON.parse(
  readRepoFile(join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'), 'utf8'),
) as Loose & { readonly scheduleData: Loose; readonly documentSettings: Loose }

const STAMP = {
  scheduleDataUpdatedAt: '2026-10-18T10:00:00Z',
  documentUpdatedAt: '2026-10-18T10:00:00Z',
  fileSavedAt: '2026-10-18T10:00:00Z',
  lastEditedBy: { type: 'user', name: 'a person at the keyboard' },
}

const HISTORY_LIMITS = {
  maxSteps: NOT_STORED_LIMITS['S-94'],
  maxTotalSizeBytes: NOT_STORED_LIMITS['S-95'] * 1024 * 1024,
}
const SETTINGS_LIMITS: SettingsLimits = { zoomMin: 0.02, zoomMax: 64, taskGroupLanesWidthWithoutTaskGroupPanel: 982 }

interface TableColumn {
  readonly columnKey: string
  readonly ja: string
  readonly en: string
  readonly valueType: string
}
interface TableCell {
  readonly columnKey: string
  readonly text: string
}
interface TableRow {
  readonly rowKey: number | string
  readonly cells: readonly TableCell[]
}
interface TablePage {
  readonly isAccepted: true
  readonly table: string
  readonly columns: readonly TableColumn[]
  readonly rows: readonly TableRow[]
  readonly rowCount: number
  readonly offset: number
  readonly nextOffset: number | null
}

// Why: readTableRows is new in this slice; typed loosely so the file compiles whether or not it has landed.
interface Reader {
  readTableRows(table: string, word?: string, followsScreenFiltersAndSort?: boolean, offset?: number, limit?: number): TablePage
  readStamp(): unknown
}

interface State {
  document: Document
  history: EditHistory<ChangeStep>
}

const CHANGE_WATCHERS = emptyChangeWatchers()

const stateOf = (document: Document): State => ({ document, history: { done: [], undone: [] } })

function wiringFor(state: State): AgentApiWiring {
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
    historyLimits: HISTORY_LIMITS,
    settingsLimits: SETTINGS_LIMITS,
    readAt: '2026-10-18T08:30:00Z',
    localReadAt: '2026-10-18T09:00:00',
  })
  return {
    changeWatchers: CHANGE_WATCHERS,
    source: { readSnapshot },
    holder: {
      read: () => ({ document: state.document, history: state.history }),
      replace: (next) => {
        state.document = next.document
        state.history = next.history
      },
    },
    audience: {
      deliver: (document, isScheduleDataUpdated) =>
        notifyChangeWatchers(CHANGE_WATCHERS, { document, isScheduleDataUpdated }),
    },
    rasterizer: undefined,
    takeInDocument: undefined,
    shownTasks: undefined,
    readNewTaskGroupId: () => crypto.randomUUID(),
    appShell: undefined,
    writerName: 'cr-796 s4b reader',
    schemaVersion: String(TEMPLATE['grsJsonVersion']),
  }
}

const withStamp = (document: Loose): Document => ({ ...document, documentStamp: { ...STAMP } }) as unknown as Document

const readerOf = (state: State): Reader => agentApiMembers(wiringFor(state)) as unknown as Reader

const GROUP = 'task-group-main'
const D = (day: string): string => `${day}T00:00:00`
const THEME = { type: 'theme' }
const IMPORT_SESSION = '00000000-0000-4000-8000-000000000796'

const task = (uid: number, name: string, over: Loose = {}): Loose => ({
  uid,
  name,
  start: D('2026-04-01'),
  finish: D('2026-04-05'),
  milestone: false,
  siblingIndex: uid,
  grs: {
    style: { taskShape: 'rectangle', fill: { color: THEME, opacityPercent: 100 }, stroke: { color: THEME, opacityPercent: 100, widthPx: 1 } },
    taskGroupId: GROUP,
    importOrigin: { sourceTaskUid: uid, importSessionId: IMPORT_SESSION, documentMergeCountWhenLastIncluded: 1 },
  },
  ...over,
})

function scheduleOf(tasks: readonly Loose[], extra: Loose = {}): Loose {
  const { resources: _resources, assignments: _assignments, ...template } = TEMPLATE.scheduleData
  return {
    ...template,
    documentMergeCount: 1,
    tasks,
    taskGroups: [{ id: GROUP, name: 'Main', siblingIndex: 0, style: { color: THEME } }],
    ...extra,
  }
}

const resource = (uid: number, name: string): Loose => ({ uid, name, type: 1, isCostResource: false })
const assignment = (uid: number, taskUid: number, resourceUid: number): Loose => ({ uid, taskUid, resourceUid })

type TableName = 'resourceList' | 'delayDiagnosisReport'

const WINDOW_OF: Readonly<Record<TableName, string>> = { resourceList: 'resourceListWindow', delayDiagnosisReport: 'delayDiagnosisReportWindow' }

// Why: the saved view of one table (T-372) is written straight into documentSettings.tableWindows, in the T-372 shape.
function withView(document: Document, table: TableName, view: Loose): Document {
  const settings = (document.documentSettings ?? {}) as unknown as Loose
  const windows = (settings['tableWindows'] ?? {}) as Loose
  const name = WINDOW_OF[table]
  return {
    ...document,
    documentSettings: { ...settings, tableWindows: { ...windows, [name]: { ...(windows[name] as Loose | undefined), ...view } } },
  } as unknown as Document
}

const columnFilter = (column: string, hiddenValues: string[]): Loose => ({ type: 'values', column, hiddenValues, isBlankHidden: false })

// Why: Ann has three tasks, Bob one, Cy none, and task 605 has no assignee.
function resourceDocument(): Document {
  const tasks = [601, 602, 603, 604, 605].map((uid, at) => task(uid, `Work ${uid}`, { start: D(`2026-04-0${at + 1}`) }))
  return withStamp({
    ...TEMPLATE,
    scheduleData: scheduleOf(tasks, {
      resources: [resource(301, 'Ann'), resource(302, 'Bob'), resource(303, 'Cy')],
      assignments: [assignment(801, 601, 301), assignment(802, 602, 301), assignment(803, 603, 301), assignment(804, 604, 302)],
    }),
  })
}

function manyResourcesDocument(count: number): Document {
  return withStamp({
    ...TEMPLATE,
    scheduleData: scheduleOf([task(601, 'Work 601')], {
      resources: Array.from({ length: count }, (_, at) => resource(2000 + at, `Resource ${String(at).padStart(3, '0')}`)),
    }),
  })
}

const STATUS_DATE = '2026-10-18T17:00:00'

// Why: 701 and 702 are started and past their planned finish with no actual finish (DL-1); 703 is finished.
// The stop of 701 gives 12.8 of 32 planned hours, so its counted percent is 40 (FR-012, UF-75).
function delayedDocument(): Document {
  const tasks = [
    task(701, 'Late one', { start: D('2026-03-02'), finish: D('2026-03-06'), actualStart: D('2026-03-02'), actualStop: '2026-03-03T13:48:00' }),
    task(702, 'Late two', { start: D('2026-02-02'), finish: D('2026-02-06'), actualStart: D('2026-02-02'), actualStop: '2026-02-03T17:00:00' }),
    task(703, 'Done', {
      start: D('2026-03-02'),
      finish: D('2026-03-06'),
      actualStart: D('2026-03-02'),
      actualFinish: D('2026-03-06'),
    }),
  ]
  return withStamp({
    ...TEMPLATE,
    scheduleData: scheduleOf(tasks, { project: { ...(TEMPLATE.scheduleData['project'] as Loose), statusDate: STATUS_DATE } }),
  })
}

const keysOf = (page: TablePage): Array<number | string> => page.rows.map((row) => row.rowKey)
// Why: the test names a column by its table row id; the answer names it by the column key of CR-919 section 5.
const cellOf = (row: TableRow, rowId: string): TableCell | undefined =>
  row.cells.find((one) => one.columnKey === columnKeyOf(rowId))

// Why: a filter cell that says "same as above" repeats the row above it in the table.
function kindsOfTable(tableId: string): Map<string, string> {
  const rows = specTable(tableId).rows
  const filterCellOf = (at: number): string => {
    const cell = rows[at]!.by['フィルター'] ?? ''
    return cell.trim().startsWith('同上') && at > 0 ? filterCellOf(at - 1) : cell
  }
  const kinds = new Map<string, string>()
  rows.forEach((row, at) => kinds.set(columnKeyOf(row.id), filterCellOf(at).includes('いつから') ? 'date' : 'text'))
  return kinds
}

const REPORT_IDS = specTable('T-347').rows.map((row) => row.id)
const LIST_IDS = specTable('T-371').rows.map((row) => row.id)
const REPORT_KEYS = REPORT_IDS.map(columnKeyOf)
const LIST_KEYS = LIST_IDS.map(columnKeyOf)

// Spec: AM-28, AV-17, AV-18, AV-19, AV-20, T-371
describe('AM-28 readTableRows(resourceList) -- the Resource List table by the columns of table T-371', () => {
  const page = (): TablePage => readerOf(stateOf(resourceDocument())).readTableRows('resourceList', '')
  const rowOf = (uid: number): TableRow => page().rows.find((row) => row.rowKey === uid)!

  it('premise: table T-371 has RQ-1, RQ-3, RQ-2, RQ-4, RQ-5 (CR-861)', () => {
    expect(LIST_IDS).toEqual(['RQ-1', 'RQ-3', 'RQ-2', 'RQ-4', 'RQ-5'])
  })

  it('AV-18: the answer holds table, columns, rows, rowCount, offset and nextOffset', () => {
    const read = page()
    expect(Object.keys(read).sort()).toEqual(['columns', 'isAccepted', 'nextOffset', 'offset', 'rowCount', 'rows', 'table'])
    expect(read.isAccepted).toBe(true)
    expect(read.table).toBe('resourceList')
  })

  it('AV-17: each column has columnKey, ja, en and valueType, and the keys name the rows of table T-371 in order', () => {
    const { columns } = page()
    expect(columns.map((column) => column.columnKey)).toEqual(LIST_KEYS)
    for (const column of columns) {
      expect(Object.keys(column).sort()).toEqual(['columnKey', 'en', 'ja', 'valueType'])
      expect(column.ja.length, column.columnKey).toBeGreaterThan(0)
      expect(column.en.length, column.columnKey).toBeGreaterThan(0)
    }
  })

  it('AV-17: valueType is "date" where the filter of the table row picks a span of days, "text" otherwise', () => {
    const kinds = kindsOfTable('T-371')
    for (const column of page().columns) expect(column.valueType, column.columnKey).toBe(kinds.get(column.columnKey))
  })

  it('AV-19: every resource has a row keyed by its uid; the no-assignee row, if shown, is keyed "unassigned"', () => {
    const keys = keysOf(page())
    expect(keys).toEqual(expect.arrayContaining([301, 302, 303]))
    for (const key of keys) expect([301, 302, 303, 'unassigned']).toContain(key)
  })

  it('AV-20: every cell names a column of table T-371 and a resource row has a cell for each', () => {
    for (const row of page().rows) {
      for (const cell of row.cells) {
        expect(Object.keys(cell).sort()).toEqual(['columnKey', 'text'])
        expect(LIST_KEYS, String(row.rowKey)).toContain(cell.columnKey)
      }
    }
    for (const uid of [301, 302, 303]) {
      const row = rowOf(uid)
      // Why: a resource with no tasks has an empty RQ-5 cell
      for (const id of LIST_IDS) expect(cellOf(row, id), `${uid} ${id}`).toBeDefined()
      for (const id of LIST_IDS.filter((one) => one !== 'RQ-5')) expect(cellOf(row, id)?.text.length, `${uid} ${id}`).toBeGreaterThan(0)
    }
  })

  it('RQ-2 is the resource name and RQ-4 is the number of its tasks', () => {
    expect(cellOf(rowOf(301), 'RQ-2')?.text).toBe('Ann')
    expect(cellOf(rowOf(302), 'RQ-2')?.text).toBe('Bob')
    expect(cellOf(rowOf(301), 'RQ-4')?.text).toBe('3')
    expect(cellOf(rowOf(302), 'RQ-4')?.text).toBe('1')
    expect(cellOf(rowOf(303), 'RQ-4')?.text).toBe('0')
  })

  it('RQ-5 holds the names of the resource tasks', () => {
    const text = cellOf(rowOf(301), 'RQ-5')?.text ?? ''
    for (const uid of [601, 602, 603]) expect(text).toContain(`Work ${uid}`)
  })

  it('the no-assignee row, if shown, counts the tasks nobody holds (RQ-4) and has no selection (RQ-3)', () => {
    const row = page().rows.find((one) => one.rowKey === 'unassigned')
    if (row === undefined) return
    expect(cellOf(row, 'RQ-4')?.text).toBe('1')
    expect(cellOf(row, 'RQ-3')?.text ?? '').toBe('')
  })

  it('a short list: rowCount is the row count, offset 0, nextOffset null', () => {
    const read = page()
    expect(read.rowCount).toBe(read.rows.length)
    expect(read.offset).toBe(0)
    expect(read.nextOffset).toBeNull()
  })

  it('the word picks rows the way the table input does', () => {
    const read = readerOf(stateOf(resourceDocument())).readTableRows('resourceList', 'Bob')
    expect(keysOf(read)).toContain(302)
    expect(keysOf(read)).not.toContain(301)
    expect(read.rowCount).toBe(read.rows.length)
  })

  it('writes nothing: the document, the stamp and the undo history stay as they were', () => {
    const state = stateOf(resourceDocument())
    const reader = readerOf(state)
    const document = state.document
    const stamp = JSON.stringify(reader.readStamp())
    reader.readTableRows('resourceList', '')
    expect(state.document).toBe(document)
    expect(JSON.stringify(reader.readStamp())).toBe(stamp)
    expect(state.history.done).toHaveLength(0)
  })
})

// Spec: AM-28, AM-19, AV-17, AV-19, AV-20, T-347
describe('AM-28 readTableRows(delayDiagnosisReport) -- the Delay Diagnosis Report table by the columns of table T-347', () => {
  const page = (): TablePage => readerOf(stateOf(delayedDocument())).readTableRows('delayDiagnosisReport', '')
  const rowOf = (uid: number): TableRow => page().rows.find((row) => row.rowKey === uid)!

  it('premise: table T-347 has DT-1 .. DT-11', () => {
    expect([...REPORT_IDS].sort()).toEqual(['DT-1', 'DT-10', 'DT-11', 'DT-2', 'DT-3', 'DT-4', 'DT-5', 'DT-6', 'DT-7', 'DT-8', 'DT-9'])
  })

  it('AV-18: the answer is named delayDiagnosisReport and holds the seven keys', () => {
    const read = page()
    expect(Object.keys(read).sort()).toEqual(['columns', 'isAccepted', 'nextOffset', 'offset', 'rowCount', 'rows', 'table'])
    expect(read.isAccepted).toBe(true)
    expect(read.table).toBe('delayDiagnosisReport')
  })

  it('AV-17: the columns are the rows of table T-347 in order, each with columnKey, ja, en and valueType', () => {
    const { columns } = page()
    expect(columns.map((column) => column.columnKey)).toEqual(REPORT_KEYS)
    const kinds = kindsOfTable('T-347')
    for (const column of columns) {
      expect(Object.keys(column).sort()).toEqual(['columnKey', 'en', 'ja', 'valueType'])
      expect(column.ja.length, column.columnKey).toBeGreaterThan(0)
      expect(column.en.length, column.columnKey).toBeGreaterThan(0)
      expect(column.valueType, column.columnKey).toBe(kinds.get(column.columnKey))
    }
  })

  it('AV-19: a delayed task is a row keyed by its task uid', () => {
    expect(keysOf(page())).toEqual(expect.arrayContaining([701, 702]))
  })

  it('AV-20: every cell names a column of table T-347', () => {
    for (const row of page().rows) {
      for (const cell of row.cells) {
        expect(Object.keys(cell).sort()).toEqual(['columnKey', 'text'])
        expect(REPORT_KEYS, String(row.rowKey)).toContain(cell.columnKey)
      }
    }
  })

  it('a delayed task row has non-empty status (DT-1), task (DT-4) and planned days (DT-5)', () => {
    const row = rowOf(701)
    for (const id of ['DT-1', 'DT-4', 'DT-5']) expect(cellOf(row, id)?.text.length, id).toBeGreaterThan(0)
    expect(cellOf(row, 'DT-4')?.text).toContain('Late one')
    expect(cellOf(row, 'DT-3')?.text).toContain('40')
  })

  it('rowCount counts the rows after the filter; a short report has offset 0 and nextOffset null', () => {
    const read = page()
    expect(read.rowCount).toBe(read.rows.length)
    expect(read.offset).toBe(0)
    expect(read.nextOffset).toBeNull()
  })

  it('AM-28: the diagnosis is made at the time of the call and writes nothing (stamp, document, history)', () => {
    const state = stateOf(delayedDocument())
    const reader = readerOf(state)
    const document = state.document
    const stamp = JSON.stringify(reader.readStamp())
    reader.readTableRows('delayDiagnosisReport', '')
    reader.readTableRows('delayDiagnosisReport', '', false)
    expect(state.document).toBe(document)
    expect(JSON.stringify(reader.readStamp())).toBe(stamp)
    expect(state.history.done).toHaveLength(0)
  })
})

// Spec: AM-28, T-372
describe('AM-28 readTableRows(table, word, followsScreenFiltersAndSort) -- true applies the saved column filters and sort of the table; false does not', () => {
  const listKeys = (document: Document, filters?: boolean): Array<number | string> =>
    keysOf(readerOf(stateOf(document)).readTableRows('resourceList', '', filters))
  const reportKeys = (document: Document, filters?: boolean): Array<number | string> =>
    keysOf(readerOf(stateOf(document)).readTableRows('delayDiagnosisReport', '', filters))
  const before = (keys: ReadonlyArray<number | string>, first: number, second: number): boolean =>
    keys.indexOf(first) < keys.indexOf(second)

  it('T-372: a column filter on RQ-2 (resourceName) hiding "Bob" drops that row under true only', () => {
    const document = withView(resourceDocument(), 'resourceList', { columnFilters: [columnFilter('resourceName', ['Bob'])] })
    expect(listKeys(document, true)).not.toContain(302)
    expect(listKeys(document, true)).toEqual(expect.arrayContaining([301, 303]))
    expect(listKeys(document, false)).toContain(302)
  })

  it('followsScreenFiltersAndSort defaults to true', () => {
    const document = withView(resourceDocument(), 'resourceList', { columnFilters: [columnFilter('resourceName', ['Bob'])] })
    expect(listKeys(document)).not.toContain(302)
  })

  it('AV-18: rowCount counts the rows after the filter under true and before it under false', () => {
    const document = withView(resourceDocument(), 'resourceList', { columnFilters: [columnFilter('resourceName', ['Bob'])] })
    const reader = readerOf(stateOf(document))
    expect(reader.readTableRows('resourceList', '', false).rowCount).toBe(reader.readTableRows('resourceList', '', true).rowCount + 1)
  })

  it('T-372: a sort on RQ-4 (assignedTaskCount) puts Ann (3 tasks) before Bob (1 task) descending and after him ascending, under true only', () => {
    const descending = withView(resourceDocument(), 'resourceList', { columnSort: { column: 'assignedTaskCount', direction: 'descending' } })
    const ascending = withView(resourceDocument(), 'resourceList', { columnSort: { column: 'assignedTaskCount', direction: 'ascending' } })
    expect(before(listKeys(descending, true), 301, 302)).toBe(true)
    expect(before(listKeys(ascending, true), 301, 302)).toBe(false)
    expect(listKeys(descending, false)).toEqual(listKeys(ascending, false))
  })

  it('DT-11 filters by ordinary progress even when the diagnosis marks a delay', () => {
    const document = withView(delayedDocument(), 'delayDiagnosisReport', { columnFilters: [columnFilter('progressStatus', ['inProgress'])] })
    expect(reportKeys(document, false)).toEqual(expect.arrayContaining([701, 702]))
    expect(reportKeys(document, true)).not.toContain(701)
    expect(reportKeys(document, true)).not.toContain(702)
  })

  it('T-372: a sort on DT-5 (planDates) orders the report by the start day, under true only', () => {
    const ascending = withView(delayedDocument(), 'delayDiagnosisReport', { columnSort: { column: 'planDates', direction: 'ascending' } })
    const descending = withView(delayedDocument(), 'delayDiagnosisReport', { columnSort: { column: 'planDates', direction: 'descending' } })
    // Why: task 702 starts on 2026-02-02 and task 701 on 2026-03-02.
    expect(before(reportKeys(ascending, true), 702, 701)).toBe(true)
    expect(before(reportKeys(descending, true), 702, 701)).toBe(false)
    expect(reportKeys(ascending, false)).toEqual(reportKeys(descending, false))
  })

  it('T-372: a column filter on DT-4 (taskName) hiding "Late two" drops that task from the report under true only', () => {
    const document = withView(delayedDocument(), 'delayDiagnosisReport', { columnFilters: [columnFilter('taskName', ['Late two'])] })
    expect(reportKeys(document, true)).not.toContain(702)
    expect(reportKeys(document, true)).toContain(701)
    expect(reportKeys(document, false)).toContain(702)
  })

  it('reading does not change the saved view of the table', () => {
    const document = withView(resourceDocument(), 'resourceList', {
      columnFilters: [columnFilter('resourceName', ['Bob'])],
      columnSort: { column: 'assignedTaskCount', direction: 'descending' },
    })
    const state = stateOf(document)
    const saved = JSON.stringify(state.document.documentSettings)
    const reader = readerOf(state)
    reader.readTableRows('resourceList', '', true)
    reader.readTableRows('resourceList', '', false)
    expect(JSON.stringify(state.document.documentSettings)).toBe(saved)
    expect(state.history.done).toHaveLength(0)
  })
})

// Spec: AM-28, AV-18
describe('AM-28 readTableRows(table, word, followsScreenFiltersAndSort, offset, limit) -- the rows come in pages of at most 100', () => {
  const reader = (): Reader => readerOf(stateOf(manyResourcesDocument(130)))

  it('more than 100 rows: 100 come back, offset 0, nextOffset 100, rowCount is the whole count', () => {
    const read = reader().readTableRows('resourceList', '')
    expect(read.rows).toHaveLength(100)
    expect(read.offset).toBe(0)
    expect(read.nextOffset).toBe(100)
    expect(read.rowCount).toBeGreaterThanOrEqual(130)
  })

  it('the last page returns the rest and nextOffset null', () => {
    const { rowCount: total } = reader().readTableRows('resourceList', '')
    const read = reader().readTableRows('resourceList', '', true, 100, 100)
    expect(read.rows).toHaveLength(total - 100)
    expect(read.offset).toBe(100)
    expect(read.nextOffset).toBeNull()
    expect(read.rowCount).toBe(total)
  })

  it('the two pages together are every row once', () => {
    const first = reader().readTableRows('resourceList', '')
    const second = reader().readTableRows('resourceList', '', true, 100, 100)
    const keys = [...keysOf(first), ...keysOf(second)]
    expect(keys).toHaveLength(first.rowCount)
    expect(new Set(keys).size).toBe(first.rowCount)
  })

  it('a limit above 100 is clamped to 100', () => {
    const read = reader().readTableRows('resourceList', '', true, 0, 500)
    expect(read.rows).toHaveLength(100)
    expect(read.nextOffset).toBe(100)
  })

  it('a smaller limit is kept: 10 rows, nextOffset 10', () => {
    const read = reader().readTableRows('resourceList', '', true, 0, 10)
    expect(read.rows).toHaveLength(10)
    expect(read.nextOffset).toBe(10)
  })

  it('a page that ends on the last row has nextOffset null', () => {
    const { rowCount: total } = reader().readTableRows('resourceList', '')
    const read = reader().readTableRows('resourceList', '', true, total - 5, 5)
    expect(read.rows).toHaveLength(5)
    expect(read.nextOffset).toBeNull()
  })

  it('a short table fits one page: nextOffset null', () => {
    expect(readerOf(stateOf(manyResourcesDocument(3))).readTableRows('resourceList', '').nextOffset).toBeNull()
  })
})

// Spec: AM-28, AV-4
describe('AM-28 readTableRows -- a table the call does not name is refused as malformedRequest', () => {
  const read = (table: string): unknown => (readerOf(stateOf(resourceDocument())) as unknown as { readTableRows(table: string): unknown }).readTableRows(table)

  it.each(['noSuchTable', '', 'resourcelist'])('table %j is returned as isAccepted false with reason malformedRequest', (table) => {
    expect(read(table)).toMatchObject({ isAccepted: false, refusal: { reason: 'malformedRequest' } })
  })

  it("'searchWindow' is not a table of this call -- one table, one road (AM-25)", () => {
    expect(read('searchWindow')).toMatchObject({ isAccepted: false, refusal: { reason: 'malformedRequest' } })
  })
})

// Spec: AM-28, AM-25
describe('AM-28 / AM-25 -- the Search Window is read by readSearchRows, one table one road', () => {
  const text = unbroken(readRepoFile(join(process.cwd(), 'docs', 'spec', '_assets', 'tbl-agent-api-members.md'), 'utf8'))
  const rowLine = text.split('\n').find((line) => line.startsWith('| AM-28 |')) ?? ''

  it('the printed AM-28 row says the Search Window table is read by readSearchRows (AM-25)', () => {
    expect(rowLine.length).toBeGreaterThan(0)
    expect(rowLine).toContain('検索ウィンドウの表は `readSearchRows`（`AM-25`）が読む')
  })

  it('readSearchRows still reads the Search Window: tasks as rows with a taskUid', () => {
    const reader = readerOf(stateOf(resourceDocument())) as unknown as {
      readSearchRows(word: string): { taskRows: readonly { taskUid: number }[] }
    }
    expect(reader.readSearchRows('').taskRows.map((row) => row.taskUid)).toEqual(expect.arrayContaining([601, 605]))
  })
})
