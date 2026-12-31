// File: dfc-286-fr-044-emptying-a-set-resume-date-clears-resume-valid.test: Erasing a planned resume date preserves suspension.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import {
  commandFromFieldCommit,
  type InputContext,
} from '../../src/adapter/input-command-translator/input-command-translator'
import { propertiesPanelFromSelection } from '../../src/adapter/screen-renderer/properties-panel'
import type {
  FieldCommit,
  PropertiesPanel,
  PropertyControl,
  PropertyField,
  ScreenViewReadings,
} from '../../src/adapter/screen-renderer/screen-renderer'
import type { Document } from '../../src/entity/document-model/document/document'
import {
  SETTINGS_DEFAULTS,
  type DocumentSettings,
} from '../../src/entity/document-model/document-settings/document-settings'
import { blankTaskStyle, type ScheduleData, type Task, type TaskGroup } from '../../src/entity/document-model/schedule/schedule'
import { themeHueDegreesOf } from '../../src/adapter/svg-renderer/svg-renderer'
import {
  emptySelection,
  selectionWith,
  type ItemRef,
  type Selection,
} from '../../src/entity/document-model/selection/selection'
import {
  emptyScreenSession,
  type ScreenSession,
} from '../../src/use-case/advance-screen-session/advance-screen-session'
import {
  geometryFromLayout,
  type DrawnGeometry,
} from '../../src/entity/layout-engine/schedule-geometry/schedule-geometry'
import { layoutFromSchedule } from '../../src/entity/layout-engine/schedule-layout/schedule-layout'
import {
  regionsFromScreen,
  type ScreenEnvironment,
} from '../../src/entity/layout-engine/screen-regions/screen-regions'
import {
  NOT_STORED_ZOOM_BOUNDS,
  editTask,
  type DocumentCommand,
  type TaskCommand,
} from '../../src/use-case/edit-document/edit-document'
import { bare, specTable, type SpecRow, type SpecTable, unbroken } from './spec-table'

const DEFAULT_TASK_GROUP_NAME_FIXTURE = 'fixture default task group name'

/* eslint-disable @typescript-eslint/no-explicit-any -- the fixture reads untyped document JSON */

const REQUIREMENTS = unbroken(readRepoFile(
  join(process.cwd(), 'docs', 'spec', '01-04-requirements.md'),
  'utf8',
))

// Spec: IMPS-453, IMPS-454, IMPS-455
const PLANNED_RESUME_ASSIGNMENT =
  '作成者が中断中のタスクに再開予定日を指定したとき、`GRS` は `plannedResume` に指定日を記録すること（表 T-019 の `PA-3`）。'

const CONTINUED_SUSPENSION =
  'タスクが中断中の間、`GRS` は再開予定日の有無にかかわらず `isSuspended` を `true` に保つこと。'

const PLANNED_RESUME_REMOVAL =
  '作成者が再開予定日を消したとき、`GRS` はタスクから `plannedResume` だけを外すこと（表 T-019 の `PA-4`）。'

const T_016: SpecTable = specTable('T-016')
const T_019: SpecTable = specTable('T-019')
const T_019A: SpecTable = specTable('T-019a')

function rowOf(table: SpecTable, id: string): SpecRow {
  const found = table.rows.find((one) => one.id === id)
  if (found === undefined) throw new Error(`table ${table.id} has no row ${id}`)
  return found
}

const columnOf = (id: string): string => bare(rowOf(T_016, id).by['列（`GRS JSON`）'] ?? '')

// Spec: PR-7
const RESUME_COLUMN = columnOf('PR-7')
// Spec: PR-8
const SUSPENSION_COLUMN = columnOf('PR-8')

const stateNameOf = (id: string): string => bare(rowOf(T_019, id).by['状態'] ?? '')

const nested = (flat: Readonly<Record<string, unknown>>): Record<string, unknown> => {
  const out: Record<string, unknown> = {}
  for (const key of Object.keys(flat)) {
    const path = key.split('.')
    const last = path[path.length - 1] as string
    let at = out
    for (const step of path.slice(0, -1)) {
      if (typeof at[step] !== 'object' || at[step] === null) at[step] = {}
      at = at[step] as Record<string, unknown>
    }
    at[last] = flat[key]
  }
  return out
}

const SETTINGS = nested({
  ...SETTINGS_DEFAULTS,
  'scrollPosition.type': 'fixed',
  'scrollPosition.leftEdgeDay': '2026-01-01',
  'scrollPosition.leftEdgeDayOffsetPercent': 0,
  'scrollPosition.topEdgeTaskGroupId': 'g1',
  'scrollPosition.topEdgeTaskGroupOffsetPercent': 0,
}) as unknown as DocumentSettings

const THEME_HUE = themeHueDegreesOf({
  themeHue: bare(rowOf(specTable('T-202'), 'S-73').by['既定'] ?? '').replace(/'/g, '') as NonNullable<DocumentSettings['themeHue']>,
})

const ENV: ScreenEnvironment = {
  width: 1000,
  height: 700,
  appHeaderHeight: 56,
  scrollbarThickness: 8,
  propertiesPanelWidthPx: 0,
}

const ZOOM_STEP = 3
const TODAY = '2026-03-01T00:00:00'

const THE_TASK = 1

const taskOf = (part: Record<string, unknown>): Task =>
  ({
    uid: THE_TASK,
    siblingIndex: 0,
    name: 'the one task',
    start: '2026-04-06',
    finish: '2026-04-24',
    milestone: false,
    grs: { style: blankTaskStyle(false), taskGroupId: 'g1' },
    ...part,
  }) as unknown as Task

const groupOf = (): TaskGroup =>
  ({
    id: 'g1',
    name: 'row',
    siblingIndex: 0,
  }) as unknown as TaskGroup

const scheduleWith = (task: Task): ScheduleData =>
  ({
    scheduleDataTimeZone: { utcOffset: '+00:00' },
    highestIssuedUid: 100,
    documentMergeCount: 0,
    project: {
      title: 'A',
      revision: 1,
    },
    tasks: [task],
    taskGroups: [groupOf()],
  }) as unknown as ScheduleData

const documentOf = (schedule: ScheduleData): Document =>
  ({
    grsJsonVersion: '2026-01-01T00:00:00Z',
    scheduleData: schedule,
    documentSettings: SETTINGS,
    documentStamp: {
      scheduleDataUpdatedAt: '2026-01-01T00:00:00Z',
      lastEditedBy: { type: 'user', name: 'test' },
      documentUpdatedAt: '2026-01-01T00:00:00Z',
    },
  }) as unknown as Document

const READINGS: ScreenViewReadings = {
  openedFileName: null,
  fileSavedAt: null,
  fileSavedByteLength: null,
  isAgentApiEnabled: false,
  pointer: null,
  pointerRestedMs: 0,
  hintTargetDwellMs: 0,
  commandPaletteAt: { x: 0, y: 0 },
  iconUnderPointer: null,
  themePreference: 'light',
  themeHue: THEME_HUE,
  selectedTaskGroupIds: [],
  selectedResourceUids: [],
  notifications: [],
  confirmation: null,
  taskGroupBoxes: [],
} as unknown as ScreenViewReadings

const ROOT: ScreenSession = {
  ...emptyScreenSession,
  screen: {
    ...emptyScreenSession.screen,
    screenLanguage: 'ja', helpLanguage: 'ja',
    currentPropertiesPanelContentState: {
      kind: 'selectionDisplayed',
      subject: { selection: emptySelection(), taskGroupIds: [] },
    },
  },
}

const holding = (...items: readonly ItemRef[]): Selection =>
  items.reduce((selection, item) => selectionWith(selection, item), emptySelection())

const STARTED = { actualStart: '2026-04-06', actualStop: '2026-04-10' }

// Spec: PA-3
const THE_RESUME_DAY = '2026-05-11'
// Why: a different day, so a case that moves the date cannot pass on the old one.
const A_LATER_RESUME_DAY = '2026-06-15'
const PA_3 = (): Task => taskOf({ ...STARTED, plannedResume: THE_RESUME_DAY, isSuspended: true })

// Spec: PA-4
const PA_4 = (): Task => taskOf({ ...STARTED, isSuspended: true })

// Spec: PA-2
const PA_2 = (): Task => taskOf({ ...STARTED })

const contextFor = (schedule: ScheduleData): InputContext => {
  const regions = regionsFromScreen(ENV, SETTINGS, 0)
  const layout = layoutFromSchedule(schedule, SETTINGS, regions)
  const geometry: DrawnGeometry = geometryFromLayout(
    schedule,
    SETTINGS,
    layout,
    regions,
    emptySelection(),
    null,
  )
  return {
    document: documentOf(schedule),
    layout,
    geometry,
    regions,
    screen: emptyScreenSession.screen,
    selection: emptySelection(),
    zoomStep: ZOOM_STEP,
    zoomMin: NOT_STORED_ZOOM_BOUNDS['S-97'],
    zoomMax: NOT_STORED_ZOOM_BOUNDS['S-98'],
    pressed: null,
    isTextEntryUnsettled: false,
    isSurfaceStanding: false,
    dualCursorFollowing: null,
    today: TODAY,
    newTaskGroupId: 'task-group-minted-outside',
    newCommentBoxId: 'comment-box-minted-outside',
    newHighlightBoxId: 'highlight-box-minted-outside',
  } as unknown as InputContext
}

const panelOf = (schedule: ScheduleData): PropertiesPanel | null =>
  propertiesPanelFromSelection(
    schedule,
    SETTINGS,
    holding({ kind: 'task', uid: THE_TASK } as ItemRef),
    ROOT,
    READINGS,
  )

const fieldFor = (schedule: ScheduleData, row: string): PropertyField | null =>
  panelOf(schedule)?.fields.find((field) => field.row === row) ?? null

// Spec: T-016, PR-7
// Why: built rather than taken off the panel, since PR-7 is offered only on a suspended task
// and the control case is about a running one.
const commitOf = (text: string): FieldCommit =>
  ({
    row: 'PR-7',
    key: { holder: 'task', uid: THE_TASK, column: RESUME_COLUMN },
    text,
  }) as unknown as FieldCommit

// Why: the command is not asserted: FR-044 rules on the values, so whatever the translator
// answers runs through editTask and the columns are read back.
function afterSettling(task: Task, text: string): Document {
  const schedule = scheduleWith(task)
  const commands: readonly DocumentCommand[] = commandFromFieldCommit(
    commitOf(text),
    contextFor(schedule),
  )
  let document = documentOf(schedule)
  for (const command of commands) {
    const result = editTask(document, command as TaskCommand, DEFAULT_TASK_GROUP_NAME_FIXTURE)
    if (!result.ok) {
      throw new Error(
        `the settled value was refused: ${result.refusals
          .map((one) => `${one.command} ${one.rule} ${one.what}`)
          .join('; ')}`,
      )
    }
    document = result.document
  }
  return document
}

const theTask = (document: Document): Record<string, unknown> =>
  (document as any).scheduleData.tasks.find((one: any) => one.uid === THE_TASK) as Record<
    string,
    unknown
  >

// Spec: T-019a
// Why: each condition is this file's reading of a cell, asserted against that cell below
// before any case leans on it.
function stateOf(task: Record<string, unknown>): string {
  const order = ['PS-1', 'PS-2', 'PS-3', 'PS-4', 'PS-5']
  const holds: Record<string, (one: Record<string, unknown>) => boolean> = {
    'PS-1': (one) => one[columnOf('PR-4')] === null || one[columnOf('PR-4')] === undefined,
    'PS-2': (one) => one[columnOf('PR-6')] !== null && one[columnOf('PR-6')] !== undefined,
    'PS-3': (one) => one[SUSPENSION_COLUMN] === true && one[RESUME_COLUMN] === undefined,
    'PS-4': (one) => one[SUSPENSION_COLUMN] === true && typeof one[RESUME_COLUMN] === 'string',
    'PS-5': (one) => typeof one['actualStop'] === 'string' && one[SUSPENSION_COLUMN] === undefined,
  }
  for (const id of order) {
    if ((holds[id] as (one: Record<string, unknown>) => boolean)(task)) {
      return bare(rowOf(T_019A, id).by['状態'] ?? '')
    }
  }
  throw new Error('表 T-019a is 全域 and this walk fell off the end of it')
}

describe('FR-044 -- the manuscript this file is driven by', () => {
  // Spec: IMPS-453, IMPS-454, IMPS-455
  it('FR-044: setting and erasing a planned resume date preserve suspension', () => {
    expect(REQUIREMENTS).toContain(PLANNED_RESUME_ASSIGNMENT)
    expect(REQUIREMENTS).toContain(CONTINUED_SUSPENSION)
    expect(REQUIREMENTS).toContain(PLANNED_RESUME_REMOVAL)
  })

  it('PR-7: the resume date is editable and PR-8 records suspension only for suspended tasks', () => {
    expect(RESUME_COLUMN).toBe('plannedResume')
    expect(SUSPENSION_COLUMN).toBe('isSuspended')
    expect(rowOf(T_016, 'PR-8').cells.join(' ')).toContain('GRS は `PA-3` と `PA-4` だけに `true` を記録する。')
    expect(rowOf(T_016, 'PR-8').cells.join(' ')).toContain('GRS は中断以外の状態ではキーを省く。')
    expect(rowOf(T_016, 'PR-7').cells.some((cell) => cell.includes('読み取り専用'))).toBe(false)
  })

  it('PA-3: a resume date distinguishes PA-3 from PA-4 and both retain the actual dates', () => {
    // Why: without this, the pairing below could pass on a table that had merged the rows.
    const pa3 = rowOf(T_019, 'PA-3').cells.join(' ')
    const pa4 = rowOf(T_019, 'PA-4').cells.join(' ')
    const pa2 = rowOf(T_019, 'PA-2').cells.join(' ')
    expect(stateNameOf('PA-3')).toContain('中断')
    expect(stateNameOf('PA-4')).toContain('中断')
    expect(stateNameOf('PA-2')).toContain('進行中')
    expect(pa3).toBe('中断・再開予定あり 日付 日付 `true` 日付 —')
    expect(pa4).toBe('中断・再開日未定 日付 日付 `true` — —')
    expect(pa2).toBe('進行中 日付 日付 — — —')
  })

  it('PS-3: the resume date and suspension keys distinguish PS-3, PS-4 and PS-5', () => {
    // Why: the raw cell, not bare: bare answers with the first backticked token, which here is
    // the column name alone.
    expect(rowOf(T_019A, 'PS-3').by['条件'] ?? '').toBe('`isSuspended` が `true` で `plannedResume` がない（`PA-4`）')
    expect(rowOf(T_019A, 'PS-4').by['条件'] ?? '').toBe('`isSuspended` が `true` で `plannedResume` がある（`PA-3`）')
    expect(rowOf(T_019A, 'PS-5').by['条件'] ?? '').toBe('`actualStop` があり `isSuspended` がない（`PA-2`）')
    expect(rowOf(T_019A, 'PS-5').by['状態'] ?? '').toContain('進行中')
    expect(stateOf(PA_3() as unknown as Record<string, unknown>)).toBe(stateNameOf('PA-3'))
    expect(stateOf(PA_4() as unknown as Record<string, unknown>)).toBe(stateNameOf('PA-4'))
    expect(stateOf(PA_2() as unknown as Record<string, unknown>)).toBe(stateNameOf('PA-2'))
  })

  it('FR-006 really does offer a control for PR-7 on a suspended task', () => {
    // Why: PR-7 is offered only on a suspended task; without a field here the cases below would
    // be about a seam nobody can reach.
    const field = fieldFor(scheduleWith(PA_3()), 'PR-7')
    expect(field, '表 T-016 PR-7 has no field on a suspended task').not.toBeNull()
    expect((field?.controls ?? []).length, 'PR-7 is not read-only, so it has a control').toBe(1)
    expect((field?.controls[0] as PropertyControl | undefined)?.kind).toBe('date')
  })
})

describe('FR-044 (MUST) -- erasing a resume date that was put', () => {
  // Spec: IMPS-387, IMPS-454, IMPS-455, PA-3, PA-4
  it('PA-4: clearing a resume date preserves both actual dates and removes only plannedResume', () => {
    const after = theTask(afterSettling(PA_3(), ''))

    expect(after[SUSPENSION_COLUMN]).toBe(true)
    expect(after).not.toHaveProperty(RESUME_COLUMN)
    expect(after).toMatchObject(STARTED)
    expect(after).not.toHaveProperty('actualFinish')
  })

  // Spec: PA-4, IMPS-387, IMPS-454
  it('PA-4: clearing a resume date keeps the task suspended with its actual dates', () => {
    const after = theTask(afterSettling(PA_3(), ''))

    expect(after).toMatchObject(STARTED)
    expect(after[RESUME_COLUMN], 'PA-4 omits plannedResume').toBeUndefined()
    expect(stateOf(after), 'the suspension came undone from erasing a date alone').toBe(
      stateNameOf('PA-4'),
    )
  })

  // Spec: IMPS-387, IMPS-453, IMPS-454, PA-3
  it('PA-3: moving the resume date preserves suspension and both actual dates', () => {
    const after = theTask(afterSettling(PA_3(), A_LATER_RESUME_DAY))

    expect(after).toMatchObject(STARTED)
    expect(after[SUSPENSION_COLUMN]).toBe(true)
    expect(String(after[RESUME_COLUMN] ?? '')).toContain(A_LATER_RESUME_DAY)
    expect(stateOf(after)).toBe(stateNameOf('PA-3'))
  })
})

// Spec: IMPS-387, IMPS-453, IMPS-454, PA-3, PA-4
describe('FR-044: putting a resume date keeps `isSuspended` true', () => {
  it('PA-3: setting a resume date preserves suspension and both actual dates', () => {
    const after = theTask(afterSettling(PA_4(), THE_RESUME_DAY))

    expect(after).toMatchObject(STARTED)
    expect(String(after[RESUME_COLUMN] ?? ''), 'the settled date never reached the document').toContain(THE_RESUME_DAY)
    expect(after[SUSPENSION_COLUMN]).toBe(true)
    expect(stateOf(after)).toBe(stateNameOf('PA-3'))
  })
})

describe('FR-044 -- a task that had no resume date is not suspended by an empty commit', () => {
  it('PA-2: an empty resume date leaves a running task running', () => {
    // Spec: PA-2
    const after = theTask(afterSettling(PA_2(), ''))

    expect(after).not.toHaveProperty(SUSPENSION_COLUMN)
    expect(after).not.toHaveProperty(RESUME_COLUMN)
    expect(after['actualStop']).toBe(STARTED.actualStop)
    expect(stateOf(after), '表 T-019a `PS-3` caught a task nobody suspended').toBe(
      stateNameOf('PA-2'),
    )
  })

  it('PA-4: an empty resume date leaves a task suspended without a resume date', () => {
    const after = theTask(afterSettling(PA_4(), ''))

    expect(after[SUSPENSION_COLUMN]).toBe(true)
    expect(after).not.toHaveProperty(RESUME_COLUMN)
    expect(stateOf(after)).toBe(stateNameOf('PA-4'))
  })

  it('PA-4: an empty commit preserves the difference between suspended and running tasks', () => {
    // Why: the one case that cannot pass on either broken build: same field and text, two tasks
    // that differ only in whether a date was put.
    const fromSuspended = stateOf(theTask(afterSettling(PA_3(), '')))
    const fromRunning = stateOf(theTask(afterSettling(PA_2(), '')))

    expect(
      fromRunning,
      'the same empty commit answered alike on both tasks, so 「置いた」 decided nothing',
    ).not.toBe(fromSuspended)
    expect(fromSuspended).toBe(stateNameOf('PA-4'))
    expect(fromRunning).toBe(stateNameOf('PA-2'))
  })
})
