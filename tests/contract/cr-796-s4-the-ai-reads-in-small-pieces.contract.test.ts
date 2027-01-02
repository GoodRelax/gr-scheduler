// File: cr-796-s4-the-ai-reads-in-small-pieces.contract.test: CR-796 slice 4: the AI reads in small pieces (AG-2, AG-6, AM-3, AM-25, AV-3, AV-14, AV-16, AV-17).

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'
import { searchAnswerOf } from '../../src/adapter/agent-api-endpoint/search-answer'

import {
  agentApiMembers,
  type AgentApiWiring,
  type SearchWindowPage,
} from '../../src/adapter/agent-api-endpoint/agent-api-members'
import type { AgentSnapshot } from '../../src/adapter/agent-api-endpoint/snapshot-source'
import { DEFAULT_TASK_GROUP_NAME } from '../../src/adapter/screen-renderer/screen-renderer'
import type { Document } from '../../src/entity/document-model/document/document'
import { NOT_STORED_LIMITS, type EditHistory } from '../../src/entity/document-model/edit-history/edit-history'
import { searchRowsOf } from '../../src/entity/document-model/schedule/schedule'
import { actualToPlannedDurationPercentCounterOf } from '../../src/use-case/edit-document/actual-to-planned-duration-percent'
import { emptySelection } from '../../src/entity/document-model/selection/selection'
import type { ChangeStep, SettingsLimits } from '../../src/use-case/apply-document-change/apply-document-change'
import { emptyChangeWatchers, notifyChangeWatchers } from '../../src/use-case/notify-change-watchers/notify-change-watchers'
import { heldDocumentOf } from '../fixtures/grs-json-file-document'
import { specTable, unbroken } from './spec-table'

type Loose = Record<string, unknown>

const TEMPLATE = heldDocumentOf(JSON.parse(
  readRepoFile(join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'), 'utf8'),
)) as Loose & { readonly scheduleData: Loose; readonly documentSettings: Loose }

const REQUIREMENTS = unbroken(readRepoFile(join(process.cwd(), 'docs', 'spec', '01-04-requirements.md'), 'utf8'))

const templateTasks = TEMPLATE.scheduleData['tasks'] as readonly Loose[]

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

// Why: the calls under test take optional trailing arguments in the spec; typed loosely so the file compiles either way.
interface Reader {
  readDocument(includesPassthrough?: boolean, taskUids?: readonly number[]): Document
  readSearchRows(word: string, followsScreenFiltersAndSort?: boolean, offset?: number, limit?: number): SearchWindowPage
}

interface State {
  document: Document
  history: EditHistory<ChangeStep>
}

const CHANGE_WATCHERS = emptyChangeWatchers()

function stateOf(document: Document): State {
  return { document, history: { done: [], undone: [] } }
}

function wiringFor(state: State, writerName: string): AgentApiWiring {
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
    writerName,
    schemaVersion: String(TEMPLATE['grsJsonVersion']),
  }
}

const withStamp = (document: Loose): Document => ({ ...document, documentStamp: { ...STAMP } }) as unknown as Document

const TASK_PASSTHROUGH = { Type: '1', CalendarUID: '-1' }
const withTaskPassthrough = (one: Loose): Loose => ({ ...one, grs: { ...(one['grs'] as Loose), passthrough: { ...TASK_PASSTHROUGH } } })
const wholeTemplate = (): Document => {
  const template = structuredClone(TEMPLATE)
  return withStamp({ ...template, scheduleData: { ...template.scheduleData, tasks: templateTasks.map(withTaskPassthrough) } })
}

const apiOf = (state: State, writerName = 'cr-796 s4 reader') => agentApiMembers(wiringFor(state, writerName))
const readerOf = (state: State): Reader => apiOf(state) as unknown as Reader

// Why: the passthrough keys can sit at any depth, so the check walks the whole value.
function hasKeyDeep(value: unknown, keys: readonly string[]): boolean {
  if (value === null || typeof value !== 'object') return false
  if (Array.isArray(value)) return value.some((one) => hasKeyDeep(one, keys))
  const object = value as Loose
  return Object.keys(object).some((key) => keys.includes(key) || hasKeyDeep(object[key], keys))
}

const CARRY_KEYS = ['passthrough', 'passthroughCalendars', 'passthroughTasks', 'passthroughResources', 'passthroughAssignments']

const GROUP = 'task-group-main'
const D = (day: string): string => `${day}T00:00:00`
const THEME = { type: 'theme' }
const IMPORT_SESSION = '00000000-0000-4000-8000-000000000796'

const task = (uid: number, name: string, start: string, finish: string, actual: Loose = {}): Loose => ({
  uid,
  name,
  start,
  finish,
  milestone: false,
  ...actual,
  siblingIndex: uid,
  grs: {
    style: { taskShape: 'rectangle', fill: { color: THEME, opacityPercent: 100 }, stroke: { color: THEME, opacityPercent: 100, widthPx: 1 } },
    taskGroupId: GROUP,
    importOrigin: { sourceTaskUid: uid, importSessionId: IMPORT_SESSION, documentMergeCountWhenLastIncluded: 1 },
    passthrough: { ...TASK_PASSTHROUGH },
  },
})

function scheduleOf(tasks: readonly Loose[], extra: Loose = {}): Loose {
  const uids = tasks.map((one) => one['uid'] as number)
  return {
    ...TEMPLATE.scheduleData,
    documentMergeCount: 1,
    tasks,
    taskGroups: [
      { id: GROUP, name: 'Main', siblingIndex: 0, style: { color: THEME } },
      { id: 'task-group-aside', name: 'Aside', siblingIndex: 1, style: { color: THEME } },
    ],
    resources: [
      { uid: 301, name: 'Ann', type: 1, isCostResource: false },
      { uid: 302, name: 'Bob', type: 1, isCostResource: false },
    ],
    assignments: uids.map((taskUid, at) => ({
      uid: 400 + at,
      taskUid,
      resourceUid: at % 2 === 0 ? 301 : 302,
    })),
    baselineTasks: uids.map((uid) => ({ uid, name: `base ${uid}`, start: D('2026-01-01'), finish: D('2026-01-02'), milestone: false })),
    commentBoxes: [
      {
        id: 'c-1',
        text: 'a note',
        style: {
          fill: { color: THEME, opacityPercent: 100 },
          stroke: { color: THEME, widthPx: 1 },
          font: { color: THEME, sizePx: 10 },
        },
        leaderTarget: { type: 'freePoint', dateTime: D('2026-05-02'), taskGroupId: GROUP, taskGroupTopOffsetPercent: 50 },
        bodyOffsetPx: { dx: 0, dy: 0 },
      },
    ],
    ...extra,
  }
}

const AT = (day: string, time: string): string => `${day}T${time}:00`
const stopped = (start: string, stop: string): Loose => ({ actualStart: start, actualStop: stop })

// Why: four tasks whose default order is the start-day order; the stops give the counted percents (FR-012, UF-75)
// 30, 10, 50 and 20 on plans of 32, 16, 32 and 32 hours, so the SQ-11 order differs from the start-day order.
function searchedDocument(searchWindow: Loose = {}): Document {
  const tasks = [
    task(201, 'Alpha', D('2026-04-01'), D('2026-04-05'), stopped(AT('2026-04-01', '08:00'), AT('2026-04-02', '09:36'))),
    task(202, 'Bravo', D('2026-05-01'), D('2026-05-05'), stopped(AT('2026-05-01', '08:00'), AT('2026-05-01', '09:36'))),
    task(203, 'Charlie', D('2026-06-01'), D('2026-06-05'), stopped(AT('2026-06-01', '08:00'), AT('2026-06-02', '17:00'))),
    task(204, 'Delta', D('2026-07-01'), D('2026-07-05'), stopped(AT('2026-07-01', '08:00'), AT('2026-07-01', '15:24'))),
  ]
  const settings = TEMPLATE.documentSettings
  return withStamp({
    ...TEMPLATE,
    scheduleData: scheduleOf(tasks),
    documentSettings: { ...settings, tableWindows: { searchWindow: { ...searchWindow } } },
  })
}

const uidsOf = (page: SearchWindowPage): number[] => page.taskRows.map((one) => one.taskUid)
// Spec: T-372
const filter = (column: string, hiddenValues: string[], fromDate: string | null = null, toDate: string | null = null): Loose =>
  fromDate === null && toDate === null
    ? { type: 'values', column, hiddenValues, isBlankHidden: false }
    : {
        type: 'dateRange',
        column,
        ...(fromDate === null ? {} : { firstDay: fromDate.slice(0, 10) }),
        ...(toDate === null ? {} : { lastDay: toDate.slice(0, 10) }),
      }
// Spec: AM-3, AG-2, AV-17
const SEARCH_COLUMN_KEY_OF_ROW: Readonly<Record<string, string>> = {
  'SQ-15': 'diagnosisStatus', 'SQ-1': 'taskName', 'SQ-2': 'resourceNames', 'SQ-3': 'start', 'SQ-4': 'finish', 'SQ-5': 'progressStatus',
  'SQ-6': 'taskGroupPath', 'SQ-10': 'isChecked', 'SQ-11': 'actualToPlannedDurationPercent', 'SQ-12': 'actualStart',
  'SQ-13': 'actualFinish', 'SQ-14': 'taskType',
}

describe('AM-3 readDocument(includesPassthrough, taskUids) -- the passthrough fields are left out unless asked for', () => {
  it('premise: the starting document holds passthrough keys', () => {
    expect(hasKeyDeep(wholeTemplate(), CARRY_KEYS)).toBe(true)
  })

  it('readDocument() holds no passthrough key at any depth', () => {
    const state = stateOf(wholeTemplate())
    const read = readerOf(state).readDocument()
    expect(hasKeyDeep(read, CARRY_KEYS)).toBe(false)
    expect((read.scheduleData.tasks ?? []).length).toBe(templateTasks.length)
  })

  it('readDocument(false) holds none either, and leaves the held document itself whole', () => {
    const state = stateOf(wholeTemplate())
    expect(hasKeyDeep(readerOf(state).readDocument(false), CARRY_KEYS)).toBe(false)
    expect(hasKeyDeep(state.document, CARRY_KEYS)).toBe(true)
  })

  it('readDocument(true) keeps the passthrough fields', () => {
    const read = readerOf(stateOf(wholeTemplate())).readDocument(true)
    expect(hasKeyDeep(read, CARRY_KEYS)).toBe(true)
    expect(hasKeyDeep((read.scheduleData.tasks ?? [])[0], CARRY_KEYS)).toBe(true)
  })

  it('without the passthrough fields the text is shorter than with them and no passthrough key remains (AM-3)', () => {
    const reader = readerOf(stateOf(wholeTemplate()))
    const without = JSON.stringify(reader.readDocument(false))
    const withCarry = JSON.stringify(reader.readDocument(true))
    expect(hasKeyDeep(JSON.parse(without), CARRY_KEYS)).toBe(false)
    expect(without.length).toBeLessThan(withCarry.length)
  })
})

// Spec: AM-3
describe('AM-3 readDocument(false, taskUids) -- the groups that belong to a task keep only the tasks asked for', () => {
  const build = () =>
    stateOf(
      withStamp({
        ...TEMPLATE,
        scheduleData: scheduleOf([
          task(101, 'One', D('2026-04-01'), D('2026-04-02')),
          task(102, 'Two', D('2026-04-03'), D('2026-04-04')),
          task(103, 'Three', D('2026-04-05'), D('2026-04-06')),
        ]),
      }),
    )

  const uidsIn = (rows: unknown, key: string): number[] => (rows as readonly Loose[]).map((one) => one[key] as number)

  it('keeps only task 102 in tasks, assignments and baselineTasks, with its style, task group and import origin', () => {
    const read = readerOf(build()).readDocument(false, [102])
    const schedule = read.scheduleData as unknown as Loose
    expect(uidsIn(schedule['tasks'], 'uid')).toEqual([102])
    expect(uidsIn(schedule['assignments'], 'taskUid')).toEqual([102])
    expect(uidsIn(schedule['baselineTasks'], 'uid')).toEqual([102])
    const grs = ((schedule['tasks'] as readonly Loose[])[0]?.['grs'] ?? {}) as Loose
    expect(Object.keys(grs)).toEqual(expect.arrayContaining(['style', 'taskGroupId', 'importOrigin']))
  })

  it('keeps resources and taskGroups whole', () => {
    const state = build()
    const read = readerOf(state).readDocument(false, [102])
    expect(read.scheduleData.resources).toHaveLength((state.document.scheduleData.resources ?? []).length)
    expect(read.scheduleData.taskGroups).toHaveLength((state.document.scheduleData.taskGroups ?? []).length)
  })

  it('keeps two tasks when two are asked for, in the document order', () => {
    const read = readerOf(build()).readDocument(false, [103, 101])
    expect(uidsIn(read.scheduleData.tasks, 'uid')).toEqual([101, 103])
    expect(uidsIn((read.scheduleData as unknown as Loose)['assignments'], 'taskUid')).toEqual([101, 103])
  })

  it('an empty list keeps every task (and every group of rows)', () => {
    const state = build()
    const read = readerOf(state).readDocument(false, [])
    const schedule = read.scheduleData as unknown as Loose
    for (const key of ['tasks', 'assignments', 'baselineTasks']) {
      expect(schedule[key], key).toHaveLength((state.document.scheduleData as unknown as Loose)[key] === undefined ? -1 : ((state.document.scheduleData as unknown as Loose)[key] as unknown[]).length)
    }
    expect(uidsIn(schedule['tasks'], 'uid')).toEqual([101, 102, 103])
  })

  it('a list with includesPassthrough true keeps the passthrough fields of the task asked for', () => {
    const read = readerOf(build()).readDocument(true, [102])
    expect(uidsIn(read.scheduleData.tasks, 'uid')).toEqual([102])
    expect(hasKeyDeep((read.scheduleData.tasks ?? [])[0], CARRY_KEYS)).toBe(true)
  })

  it('a list with includesPassthrough false leaves the passthrough fields out of the task asked for', () => {
    const read = readerOf(build()).readDocument(false, [102])
    expect(hasKeyDeep(read, CARRY_KEYS)).toBe(false)
  })
})

// Spec: AM-25, AV-16
describe('AM-25 readSearchRows -- the answer is SearchWindowPage and the task rows come in pages of at most 100', () => {
  const manyTasks = (count: number): State =>
    stateOf(
      withStamp({
        ...TEMPLATE,
        scheduleData: scheduleOf(
          Array.from({ length: count }, (_, at) => {
            const start = new Date(Date.UTC(2026, 4, 1 + at)).toISOString().slice(0, 10)
            const finish = new Date(Date.UTC(2026, 4, 2 + at)).toISOString().slice(0, 10)
            return task(1000 + at, `Task ${at}`, D(start), D(finish))
          }),
        ),
      }),
    )

  it('AV-16: the answer holds taskRows, commentBoxRows, columns, taskRowCount, offset and nextOffset', () => {
    const page = readerOf(searchState()).readSearchRows('')
    expect(Object.keys(page).sort()).toEqual(['columns', 'commentBoxRows', 'lastDiagnosisState', 'nextOffset', 'offset', 'taskRowCount', 'taskRows'])
  })

  it('a short list: every row, offset 0, nextOffset null, taskRowCount the row count', () => {
    const page = readerOf(searchState()).readSearchRows('')
    expect(uidsOf(page)).toEqual([201, 202, 203, 204])
    expect(page.taskRowCount).toBe(4)
    expect(page.offset).toBe(0)
    expect(page.nextOffset).toBeNull()
  })

  it('the rows are the rows of the two tables searchRowsOf gives, in the names of AV-40 and AV-41, and the comment box rows are not paged', () => {
    const state = searchState()
    const page = readerOf(state).readSearchRows('', false)
    // Spec: AV-40, AV-41
    const schedule = state.document.scheduleData
    const expected = searchAnswerOf(searchRowsOf(schedule, '', undefined, actualToPlannedDurationPercentCounterOf(schedule)))
    expect(page.taskRows).toEqual(expected.taskRows)
    expect(page.commentBoxRows).toEqual(expected.commentBoxRows)
    expect(page.commentBoxRows).toHaveLength(1)
  })

  it('more than 100 matching tasks: 100 come back, nextOffset 100, taskRowCount is the whole count', () => {
    const page = readerOf(manyTasks(130)).readSearchRows('')
    expect(page.taskRows).toHaveLength(100)
    expect(page.taskRowCount).toBe(130)
    expect(page.offset).toBe(0)
    expect(page.nextOffset).toBe(100)
    expect(uidsOf(page)).toEqual(Array.from({ length: 100 }, (_, at) => 1000 + at))
  })

  it("readSearchRows('', true, 100, 100) returns the rest and nextOffset null", () => {
    const page = readerOf(manyTasks(130)).readSearchRows('', true, 100, 100)
    expect(page.taskRows).toHaveLength(30)
    expect(page.offset).toBe(100)
    expect(page.nextOffset).toBeNull()
    expect(page.taskRowCount).toBe(130)
    expect(uidsOf(page)).toEqual(Array.from({ length: 30 }, (_, at) => 1100 + at))
  })

  it('the two pages together are every task once', () => {
    const reader = readerOf(manyTasks(130))
    const all = [...uidsOf(reader.readSearchRows('')), ...uidsOf(reader.readSearchRows('', true, 100, 100))]
    expect(all).toEqual(Array.from({ length: 130 }, (_, at) => 1000 + at))
  })

  it('a limit above 100 is clamped to 100', () => {
    const page = readerOf(manyTasks(130)).readSearchRows('', true, 0, 500)
    expect(page.taskRows).toHaveLength(100)
    expect(page.nextOffset).toBe(100)
  })

  it('a smaller limit is kept: 10 rows, nextOffset 10', () => {
    const page = readerOf(manyTasks(130)).readSearchRows('', true, 0, 10)
    expect(page.taskRows).toHaveLength(10)
    expect(page.nextOffset).toBe(10)
  })

  it('exactly 100 tasks fit one page: nextOffset null', () => {
    const page = readerOf(manyTasks(100)).readSearchRows('')
    expect(page.taskRows).toHaveLength(100)
    expect(page.nextOffset).toBeNull()
  })

  it('writes nothing: the document and the undo history stay as they were', () => {
    const state = manyTasks(5)
    const before = state.document
    readerOf(state).readSearchRows('task')
    expect(state.document).toBe(before)
    expect(state.history.done).toHaveLength(0)
  })
})

const searchState = (searchWindow: Loose = {}): State => stateOf(searchedDocument(searchWindow))

// Spec: AM-25, T-372
describe('AM-25 readSearchRows(word, followsScreenFiltersAndSort) -- true applies the column filters and the sort of the search window; false does not', () => {
  it('no filter and no sort: true and false give the same rows in the default order (the start day)', () => {
    const reader = readerOf(searchState())
    expect(uidsOf(reader.readSearchRows('', true))).toEqual([201, 202, 203, 204])
    expect(uidsOf(reader.readSearchRows('', false))).toEqual([201, 202, 203, 204])
  })

  it('followsScreenFiltersAndSort defaults to true', () => {
    const reader = readerOf(searchState({ columnFilters: [filter('taskName', ['Bravo'])] }))
    expect(uidsOf(reader.readSearchRows(''))).toEqual([201, 203, 204])
  })

  it('T-372: a text column filter (SQ-1 taskName hiding "Bravo") drops that row under true only', () => {
    const reader = readerOf(searchState({ columnFilters: [filter('taskName', ['Bravo'])] }))
    expect(uidsOf(reader.readSearchRows('', true))).toEqual([201, 203, 204])
    expect(uidsOf(reader.readSearchRows('', false))).toEqual([201, 202, 203, 204])
  })

  it('AV-16: taskRowCount counts the rows after the filter under true and before it under false', () => {
    const reader = readerOf(searchState({ columnFilters: [filter('taskName', ['Bravo'])] }))
    expect(reader.readSearchRows('', true).taskRowCount).toBe(3)
    expect(reader.readSearchRows('', false).taskRowCount).toBe(4)
  })

  it('T-372: a date column filter (SQ-3 start, firstDay / lastDay) keeps the rows between the days under true only', () => {
    const reader = readerOf(
      searchState({ columnFilters: [filter('start', [], D('2026-05-15'), D('2026-06-15'))] }),
    )
    expect(uidsOf(reader.readSearchRows('', true))).toEqual([203])
    expect(uidsOf(reader.readSearchRows('', false))).toEqual([201, 202, 203, 204])
  })

  it('T-372: a date column filter with only firstDay keeps the rows from that day on', () => {
    const reader = readerOf(searchState({ columnFilters: [filter('start', [], D('2026-05-15'), null)] }))
    expect(uidsOf(reader.readSearchRows('', true))).toEqual([203, 204])
  })

  it('T-372: a sort (SQ-11 actualToPlannedDurationPercent descending) reorders the rows under true only', () => {
    const reader = readerOf(searchState({ columnSort: { column: 'actualToPlannedDurationPercent', direction: 'descending' } }))
    expect(uidsOf(reader.readSearchRows('', true))).toEqual([203, 201, 204, 202])
    expect(uidsOf(reader.readSearchRows('', false))).toEqual([201, 202, 203, 204])
  })

  it('T-372: a sort (SQ-11 ascending) is the reverse of the descending one', () => {
    const reader = readerOf(searchState({ columnSort: { column: 'actualToPlannedDurationPercent', direction: 'ascending' } }))
    expect(uidsOf(reader.readSearchRows('', true))).toEqual([202, 204, 201, 203])
  })

  it('a word and a filter and a sort together: the word picks, the filter drops, the sort orders', () => {
    const reader = readerOf(
      searchState({
        columnFilters: [filter('taskName', ['Delta'])],
        columnSort: { column: 'actualToPlannedDurationPercent', direction: 'descending' },
      }),
    )
    // Why: the word "l" is found in Alpha, Charlie and Delta, not in Bravo.
    expect(uidsOf(reader.readSearchRows('l', true))).toEqual([203, 201])
    expect(uidsOf(reader.readSearchRows('l', false))).toEqual([201, 203, 204])
  })

  it('the panel is not changed by reading: the saved column filters and sort are as they were', () => {
    const state = searchState({ columnFilters: [filter('taskName', ['Bravo'])], columnSort: { column: 'actualToPlannedDurationPercent', direction: 'descending' } })
    const before = JSON.stringify(state.document.documentSettings)
    const reader = readerOf(state)
    reader.readSearchRows('', true)
    reader.readSearchRows('', false)
    expect(JSON.stringify(state.document.documentSettings)).toBe(before)
    expect(state.history.done).toHaveLength(0)
  })
})

// Spec: AV-17, T-331
describe('AV-17 columns -- the task table columns, by the row ids of table T-331', () => {
  const taskColumns = specTable('T-331').rows.filter((row) => row.cells[0] === 'タスク')
  const page = (): SearchWindowPage => readerOf(searchState()).readSearchRows('')
  // Why: a filter cell that says 'same as above' repeats the row above it in table T-331 (SQ-4 repeats SQ-3)
  const allRows = specTable('T-331').rows
  const filterCellOf = (row: (typeof allRows)[number]): string => {
    const cell = row.cells[row.cells.length - 2] ?? ''
    const at = allRows.findIndex((one) => one.id === row.id)
    return cell.trim() === '同上' && at > 0 ? filterCellOf(allRows[at - 1]!) : cell
  }

  it('premise: table T-331 has task table rows SQ-1, SQ-3 and SQ-11', () => {
    const ids = taskColumns.map((row) => row.id)
    expect(ids).toEqual(expect.arrayContaining(['SQ-1', 'SQ-3', 'SQ-11']))
  })

  it('each column has columnKey, ja, en and valueType', () => {
    for (const column of page().columns) {
      expect(Object.keys(column).sort()).toEqual(['columnKey', 'en', 'ja', 'valueType'])
      expect(typeof column.ja).toBe('string')
      expect(column.ja.length).toBeGreaterThan(0)
      expect(typeof column.en).toBe('string')
      expect(column.en.length).toBeGreaterThan(0)
    }
  })

  // Spec: AV-17, JDG-3285
  // Why: the key is the name GRS JSON stores the column by, never the row id (CR-919 section 5).
  it('the keys are the stored names of the task table rows of table T-331, in the order of the table', () => {
    expect(page().columns.map((column) => column.columnKey)).toEqual(taskColumns.map((row) => SEARCH_COLUMN_KEY_OF_ROW[row.id]))
    expect(page().columns.every((column) => !/^[A-Z]{2,3}-\d+$/.test(column.columnKey))).toBe(true)
  })

  it('valueType is "date" or "text"; "date" for the columns whose filter picks a span of days, "text" for the rest', () => {
    for (const column of page().columns) {
      const row = taskColumns.find((one) => SEARCH_COLUMN_KEY_OF_ROW[one.id] === column.columnKey)
      const isDate = (row === undefined ? '' : filterCellOf(row)).includes('いつから')
      expect(column.valueType, column.columnKey).toBe(isDate ? 'date' : 'text')
    }
    expect(page().columns.find((column) => column.columnKey === 'start')?.valueType).toBe('date')
    expect(page().columns.find((column) => column.columnKey === 'taskName')?.valueType).toBe('text')
  })

  it('the columns do not depend on the word, the filters or the page', () => {
    const reader = readerOf(searchState())
    expect(reader.readSearchRows('zzz', false, 50, 10).columns).toEqual(page().columns)
  })
})

// Spec: AG-2, AV-3
describe('AG-2 / AV-3: a write whose expectedStamp is stale is refused with the current stamp and no document', () => {
  const staleWrite = () => {
    const state = stateOf(wholeTemplate())
    const api = apiOf(state)
    const stale = { ...api.readStamp(), scheduleDataUpdatedAt: '2020-01-01T00:00:00Z' }
    const outcome = api.applyCommands({
      expectedStamp: stale,
      commands: [{ type: 'editProject', set: { title: 'a new title' } }] as never,
    })
    return { state, api, outcome: outcome as unknown as Loose }
  }

  it('the outcome is a refusal with reason staleStamp', () => {
    const { outcome } = staleWrite()
    expect(outcome['isAccepted']).toBe(false)
    expect((outcome['refusal'] as Loose)['reason']).toBe('staleStamp')
  })

  it('refusal.stamp is the current stamp', () => {
    const { outcome, api } = staleWrite()
    expect((outcome['refusal'] as Loose)['stamp']).toEqual(api.readStamp())
  })

  it('the refusal has no document (AV-3 no longer carries one)', () => {
    const { outcome } = staleWrite()
    const refusal = outcome['refusal'] as Loose
    expect(refusal['document']).toBeUndefined()
    expect(hasKeyDeep(outcome, ['document'])).toBe(false)
  })

  it('the whole refusal is small although the document is about 1.38 million characters', () => {
    const { outcome } = staleWrite()
    expect(JSON.stringify(outcome).length).toBeLessThan(20000)
  })

  it('nothing was written: the title is as it was', () => {
    const { state } = staleWrite()
    expect(state.document.scheduleData.project?.title).toBe((TEMPLATE.scheduleData['project'] as Loose)['title'])
    expect(state.history.done).toHaveLength(0)
  })
})

// Spec: AG-6, AV-14
describe('AG-6 / AV-14: a ChangeNotice carries the current stamp and no document', () => {
  it('a write by another writer reaches the watcher as a notice with stamp and without document', () => {
    const state = stateOf(wholeTemplate())
    const watcher = apiOf(state, 'cr-796 s4 watcher')
    const writer = apiOf(state, 'cr-796 s4 other writer')
    const notices: Loose[] = []
    const watch = watcher.watchChanges((notice) => notices.push(notice as unknown as Loose))
    try {
      const outcome = writer.applyCommands({
        expectedStamp: writer.readStamp(),
        commands: [{ type: 'editProject', set: { title: 'changed by the other writer' } }] as never,
      })
      expect(outcome.isAccepted, 'premise: the write was accepted').toBe(true)
      expect(notices).toHaveLength(1)
      const notice = notices[0] as Loose
      expect(notice['stamp']).toEqual(watcher.readStamp())
      expect(notice['document']).toBeUndefined()
      expect(hasKeyDeep(notice, ['document'])).toBe(false)
      expect(JSON.stringify(notice).length).toBeLessThan(20000)
    } finally {
      watch.stopWatching()
    }
  })
})

// Spec: AG-2, AG-6
describe('AG-2 / AG-6 -- the clauses slice 4 added, held verbatim', () => {
  const clauses = [
    '`GRS` は、拒否の値に現在の文書を丸ごと載せないこと',
    'を申告できるようにすること。もし申告した刻印が現在の刻印と食い違う場合、`GRS` は、書き込みを拒否すること。書き込みを拒否したとき、`GRS` は、現在の刻印を返すこと。',
  ]
  it.each(clauses)('the specification says: %s', (clause) => {
    expect(REQUIREMENTS).toContain(clause)
  })
})
