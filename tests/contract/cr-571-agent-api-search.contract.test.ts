// Contract test: table T-107 AM-25 readSearchRows and AM-16 focusTask against FR-151 table T-332 SJ-9, through installAgentApi (PI-17).

import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import {
  installAgentApi,
  type AgentApi,
  type AgentApiWiring,
  type AgentSnapshot,
  type FrameSnapshot,
} from '../../src/adapter/agent-api-endpoint/agent-api-endpoint'
import { DEFAULT_TASK_GROUP_NAME } from '../../src/adapter/screen-renderer/screen-renderer'
import type { Document } from '../../src/entity/document-model/document/document'
import { NOT_STORED_LIMITS, type EditHistory } from '../../src/entity/document-model/edit-history/edit-history'
import { searchRowsOf, type SearchRows } from '../../src/entity/document-model/schedule/schedule'
import { emptySelection, type Selection } from '../../src/entity/document-model/selection/selection'
import { geometryFromLayout } from '../../src/entity/layout-engine/schedule-geometry/schedule-geometry'
import { layoutFromSchedule } from '../../src/entity/layout-engine/schedule-layout/schedule-layout'
import { regionsFromScreen, type ScreenEnvironment } from '../../src/entity/layout-engine/screen-regions/screen-regions'
import type { ChangeStep, SettingsLimits } from '../../src/use-case/apply-document-change/apply-document-change'
import {
  emptyChangeWatchers,
  notifyChangeWatchers,
  unwatchChanges,
} from '../../src/use-case/notify-change-watchers/notify-change-watchers'
import { specTable, unbroken, type SpecRow } from './spec-table'

function rowOf(table: string, id: string): SpecRow {
  const found = specTable(table).rows.find((one) => one.id === id)
  if (found === undefined) throw new Error(`table ${table} has no row ${id}`)
  return found
}

const cellOf = (table: string, id: string, heading: string): string => unbroken(rowOf(table, id).by[heading] ?? '')

const AM_25_RETURNS = '語を 1 つ受け、検索パネルの 2 つの表と同じ行を返す。'
// Why: the old no-filter clause is replaced by the asShown line and the panel input line (see AM-25)
const AM_25_AS_SHOWN = '`filters` が `asShown` なら、人が検索ウィンドウのタスクの表に掛けている列のフィルターと並べ替え'
const AM_25_NO_PANEL = 'パネルの入力欄は読みも変えもしない'
const AM_16_DOES = '指定したタスクが載るタスクグループと祖先を展開し、見える位置へ表示を寄せる'
const SJ_9_WHICH_STEPS = '`_assets/tbl-agent-api-members.md` の 表 T-107 の `AM-16` で、`SJ-0`・`SJ-2`・`SJ-5` 〜 `SJ-8`・`SJ-10` を行うこと。'
const SJ_9_ANSWER = '`GRS` は、`AM-16` では `SJ-4` を行わないこと。'
const SJ_2_ONE_STEP = '`SJ-2` で `treeState` の値が変わったとき、`GRS` は、値の変更を取り消しの 1 段とすること。'
const SJ_2_NO_STEP = '`SJ-2` で `treeState` の値が 1 つも変わらないとき、`GRS` は、取り消しの段を積まないこと。'

const TEMPLATE = JSON.parse(
  readFileSync(join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'), 'utf8'),
) as Record<string, unknown> & { readonly scheduleData: Record<string, unknown> }
type Loose = Record<string, unknown>
const templateTasks = TEMPLATE.scheduleData['tasks'] as readonly Loose[]
const templateGroups = TEMPLATE.scheduleData['taskGroups'] as readonly Loose[]
const templateResources = TEMPLATE.scheduleData['resources'] as readonly Loose[]
const templateAssignments = TEMPLATE.scheduleData['assignments'] as readonly Loose[]

// Why: the beta schema spells a task group id as a UUID.
const PARENT = '00000000-0000-4000-8000-0000000000a1'
const CHILD = '00000000-0000-4000-8000-0000000000a2'
const OTHER = '00000000-0000-4000-8000-0000000000a3'
const DEEP_UID = 101
const OTHER_UID = 102

// Why: the template's first task without the columns this case leaves absent (alpha wrote them null).
const {
  parentTaskUid: _parentTaskUid,
  actualStart: _actualStart,
  stop: _stop,
  actualFinish: _actualFinish,
  resume: _resume,
  resumeValid: _resumeValid,
  percentComplete: _percentComplete,
  predecessorLinks: _predecessorLinks,
  ...TEMPLATE_TASK
} = templateTasks[0] as Loose

const task = (uid: number, name: string, start: string, taskGroupId: string): Loose => ({
  ...TEMPLATE_TASK,
  uid,
  siblingIndex: uid,
  name,
  start,
  finish: start.replace('-01T', '-09T'),
  milestone: false,
  grs: { ...(TEMPLATE_TASK['grs'] as Loose), taskGroupId },
})

// Why: CR-851 replaced the tree states (auto / collapsed / expanded / hidden, which spoke of a group's children)
// with one show mode per group (automatic / shown / hidden / hiddenUntilZoomIn), converted by the rule of
// tools/grs-json-converter/MAPPING.md (/$defs/TaskGroup/treeState). The bench takes the beta show modes.
const { showMode: _showMode, ...TEMPLATE_GROUP } = templateGroups[0] as Loose
const groupOf = (id: string, name: string, siblingIndex: number, showMode: string, parent?: string): Loose => ({
  ...TEMPLATE_GROUP,
  id,
  ...(parent === undefined ? {} : { parentTaskGroupId: parent }),
  siblingIndex,
  name,
  ...(showMode === 'automatic' ? {} : { showMode }),
})

const taskGroupsWith = (parentShowMode: string, childShowMode: string): readonly Loose[] => [
  groupOf(PARENT, 'Parent', 0, parentShowMode),
  groupOf(CHILD, 'Child', 0, childShowMode, PARENT),
  groupOf(OTHER, 'Other', 1, 'automatic'),
]

const scheduleWith = (parentShowMode: string, childShowMode: string): Loose => ({
  ...TEMPLATE.scheduleData,
  tasks: [task(DEEP_UID, 'PM review', '2026-05-01T00:00:00', CHILD), task(OTHER_UID, 'Budget', '2026-04-01T00:00:00', OTHER)],
  taskGroups: taskGroupsWith(parentShowMode, childShowMode),
  resources: [{ ...(templateResources[0] as Loose), uid: 301, name: 'Pm Lead' }],
  assignments: [{ ...(templateAssignments[0] as Loose), uid: 401, taskUid: OTHER_UID, resourceUid: 301 }],
  commentBoxes: [
    {
      id: '00000000-0000-4000-8000-0000000000c1',
      text: 'pm note',
      style: {
        fill: { color: { type: 'theme' }, opacityPercent: 100 },
        stroke: { color: { type: 'theme' }, widthPx: 1 },
        font: { color: { type: 'theme' }, sizePx: 10 },
      },
      leaderTarget: { type: 'freePoint', dateTime: '2026-05-02T00:00:00', taskGroupId: CHILD, taskGroupTopOffsetPercent: 50 },
      bodyOffsetPx: { dx: 0, dy: 0 },
    },
  ],
  highlightBoxes: [],
  baselineTasks: [],
})

const STARTING_STAMP = {
  scheduleDataUpdatedAt: '2026-08-19T10:00:00Z',
  lastEditedBy: { type: 'user', name: 'a person at the keyboard' },
  documentUpdatedAt: '2026-08-19T10:00:00Z',
} as const

const HISTORY_LIMITS = { maxSteps: NOT_STORED_LIMITS['S-94'], maxTotalSizeBytes: NOT_STORED_LIMITS['S-95'] * 1024 * 1024 }
const SETTINGS_LIMITS: SettingsLimits = { zoomMin: 0.02, zoomMax: 64, taskGroupAreaWidthWithoutPanels: 982 }
const SCREEN: ScreenEnvironment = { width: 1000, height: 700, appHeaderHeight: 56, scrollbarThickness: 8, propertyPanelWidth: 0 }
const READ_AT = '2026-08-20T08:30:00Z'

function frameOf(document: Document): FrameSnapshot {
  const settings = document.documentSettings ?? {}
  const regions = regionsFromScreen(SCREEN, settings)
  const layout = layoutFromSchedule(document.scheduleData, settings, regions)
  const geometry = geometryFromLayout(document.scheduleData, settings, layout, regions, emptySelection(), null)
  return { layout, geometry, regions }
}

// Why: one registry for every bench, as a single shell holds one (SF-10).
const CHANGE_WATCHERS = emptyChangeWatchers()
const WRITERS: string[] = []

interface Bench {
  readonly api: AgentApi
  readonly state: {
    document: Document
    history: EditHistory<ChangeStep>
    selection: Selection
  }
}

let benchCount = 0

function bench(parentShowMode: string, childShowMode: string): Bench {
  benchCount += 1
  const writerName = `cr-571 agent ${benchCount}`
  WRITERS.push(writerName)
  const state = {
    document: {
      ...TEMPLATE,
      scheduleData: scheduleWith(parentShowMode, childShowMode),
      documentStamp: { ...STARTING_STAMP },
    } as unknown as Document,
    history: { done: [], undone: [] } as EditHistory<ChangeStep>,
    selection: emptySelection(),
    isQuestionAsked: false,
    isDeliveringNotices: false,
  }
  const snapshotOf = (): AgentSnapshot => ({
    defaultTaskGroupName: DEFAULT_TASK_GROUP_NAME,
    document: state.document,
    documentAsWritten: state.document,
    selection: state.selection,
    frame: frameOf(state.document),
    exportScene: null,
    isGestureInFlight: false,
    isEditingInPlace: false,
    isQuestionAsked: false,
    isDeliveringNotices: state.isDeliveringNotices,
    historyLimits: HISTORY_LIMITS,
    settingsLimits: SETTINGS_LIMITS,
    readAt: READ_AT,
    localReadAt: '2026-10-03T09:00:00',
  })
  const wiring: AgentApiWiring = {
    source: { readSnapshot: snapshotOf },
    changeWatchers: CHANGE_WATCHERS,
    holder: {
      read: () => ({ document: state.document, history: state.history }),
      replace: (next) => {
        state.document = next.document
        state.history = next.history
      },
    },
    audience: {
      deliver: (document, hasUpdatedSchedule) => {
        state.isDeliveringNotices = true
        try {
          notifyChangeWatchers(CHANGE_WATCHERS, { document, hasUpdatedSchedule })
        } finally {
          state.isDeliveringNotices = false
        }
      },
    },
    rasterizer: undefined,
    takeInDocument: undefined,
    shownTasks: undefined,
    appShell: undefined,
    writerName,
    schemaVersion: TEMPLATE['schemaVersionUtc'] as string,
  }
  return { api: installAgentApi(wiring), state }
}

afterEach(() => {
  for (const one of WRITERS) unwatchChanges(CHANGE_WATCHERS, one)
  WRITERS.length = 0
})

// Why: an absent show mode is automatic (the beta TaskGroup.showMode).
const showModeOf = (document: Document, id: string): string =>
  String((document.scheduleData.taskGroups as unknown as readonly Loose[]).find((row) => row['id'] === id)?.['showMode'] ?? 'automatic')

/** @purity semi-pure-mutable */
function readSearchRowsOf(api: AgentApi, word: string): SearchRows {
  // Why: the page's rows only; the table has no column filter here, so following the screen's filters and sort (true) changes nothing (see AM-25, AV-16)
  const page = api.readSearchRows(word, true, 0, 100)
  return { taskRows: page.taskRows, commentBoxRows: page.commentBoxRows }
}

describe('table T-107 AM-25 / AM-16 and table T-332 SJ-9 -- the clauses these cases are driven by', () => {
  it('AM-25 is readSearchRows, and still says what it returns and what it leaves alone', () => {
    expect(cellOf('T-107', 'AM-25', '確定名')).toBe('`readSearchRows`')
    const does = cellOf('T-107', 'AM-25', '何を担うか')
    for (const clause of [AM_25_RETURNS, AM_25_AS_SHOWN, AM_25_NO_PANEL]) expect(does).toContain(clause)
  })

  it('AM-16 is focusTask, owned by SJ-9', () => {
    expect(cellOf('T-107', 'AM-16', '確定名')).toBe('`focusTask`')
    expect(cellOf('T-107', 'AM-16', '何を担うか')).toContain(AM_16_DOES)
    expect(cellOf('T-107', 'AM-16', '正')).toContain('`SJ-9`')
    const sj9 = cellOf('T-332', 'SJ-9', '定め')
    expect(sj9).toContain(SJ_9_WHICH_STEPS)
    expect(sj9).toContain(SJ_9_ANSWER)
    expect(cellOf('T-332', 'SJ-2', '定め')).toContain(SJ_2_ONE_STEP)
    expect(cellOf('T-332', 'SJ-2', '定め')).toContain(SJ_2_NO_STEP)
  })
})

describe(`AM-25 readSearchRows -- ${AM_25_RETURNS}`, () => {
  it.each(['', 'ｐｍ', 'budget', 'nothing hits this'])('answers the rows searchRowsOf gives for %j', (word) => {
    const one = bench('automatic', 'automatic')
    expect(readSearchRowsOf(one.api, word)).toEqual(searchRowsOf(one.state.document.scheduleData, word))
  })

  it('writes nothing: the document and the undo history stay as they were', () => {
    const one = bench('automatic', 'hidden')
    const before = one.state.document
    readSearchRowsOf(one.api, 'pm')
    expect(one.state.document).toBe(before)
    expect(one.state.history.done).toHaveLength(0)
  })
})

describe(`AM-16 focusTask -- ${SJ_9_WHICH_STEPS}`, () => {
  it(`opens the task's task group and its ancestor (SJ-2), as one undo step -- ${SJ_2_ONE_STEP}`, () => {
    const one = bench('automatic', 'hidden')
    const outcome = one.api.focusTask(DEEP_UID)
    expect(outcome.isAccepted).toBe(true)
    expect(showModeOf(one.state.document, PARENT)).toBe('automatic')
    expect(showModeOf(one.state.document, CHILD)).toBe('shown')
    expect(showModeOf(one.state.document, OTHER)).toBe('automatic')
    expect(one.state.history.done).toHaveLength(1)
  })

  it(`leaves no undo step when every task group is already open -- ${SJ_2_NO_STEP}`, () => {
    const one = bench('automatic', 'shown')
    expect(one.api.focusTask(DEEP_UID).isAccepted).toBe(true)
    expect(one.state.history.done).toHaveLength(0)
  })

  // Why: CR-728 retired the place this case held (the task group at the top, offset 0): SJ-5 now puts the
  // shape S-554 down the room, and the spec-only tests of CR-728 hold it.
  it('answers isScrolled: true when the task can be brought into view (SJ-9)', () => {
    const one = bench('automatic', 'automatic')
    const outcome = one.api.focusTask(DEEP_UID) as unknown as { isAccepted: boolean; isScrolled?: unknown }
    expect(outcome.isAccepted).toBe(true)
    expect(outcome.isScrolled).toBe(true)
  })

  it(`does not select (${SJ_9_ANSWER})`, () => {
    const one = bench('automatic', 'automatic')
    const before = one.state.selection
    one.api.focusTask(DEEP_UID)
    expect(one.state.selection).toBe(before)
  })
})
