// CR-608 tests 9-11: delete-all opens level zero, and the one task group table T-050 makes is temporarilyExpanded.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import type { ScreenPart, ScreenSurface } from '../../src/adapter/screen-renderer/screen-renderer'
import displayWords from '../../src/adapter/screen-renderer/display-words.json'
import type { Document } from '../../src/entity/document-model/document/document'
import type { DocumentSettings } from '../../src/entity/document-model/document-settings/document-settings'
import { SETTINGS_CONSTANTS, SETTINGS_DEFAULTS } from '../../src/entity/document-model/document-settings/document-settings'
import type { DocumentStamp } from '../../src/entity/document-model/document-stamp/document-stamp'
import type { EditHistory } from '../../src/entity/document-model/edit-history/edit-history'
import type { ScheduleData, TaskGroup } from '../../src/entity/document-model/schedule/schedule'
import { frameLoop, type FrameLoop, type FrameValues } from '../../src/framework/single-html-shell/frame-loop'
import {
  planDocumentChange,
  planDocumentReplacement,
  type ReplacementCall,
  type WriteMoment,
} from '../../src/use-case/apply-document-change/document-change-plan'
import type { ChangeStep } from '../../src/use-case/apply-document-change/apply-document-change'
import { surfaceOf, wire } from '../fixtures/fake-browser'
import { NO_MODS, pointerOf, taskGroupDocument, SCREEN } from '../unit/cr-541-stage'
import { bare, specTable, unbroken } from './spec-table'

const SPEC = join(process.cwd(), 'docs', 'spec')
const REQUIREMENTS = unbroken(readRepoFile(join(SPEC, '01-04-requirements.md'), 'utf8'))
const WORDS = JSON.parse(readRepoFile(join(SPEC, '_source', 'display-words.json'), 'utf8')) as {
  confirmation: { answer: string; text: { ja: string } }[]
}

const HF_20_OPENS = 'すべて消すとき、`GRS` は、段 0 の折りたたみ（`_assets/tbl-settings.md` の `S-418`）を展開すること（`_assets/tbl-state-machines.md` の 表 T-328 の `everyTaskGroupDeletePressed` の根の升）。'
const HF_20_ONE_STEP = '取り消し 1 回で、消す前のタスクグループと折りたたみへ戻る'
const HF_20_NO_VIEW_WRITE = 'すべて消すとき、`GRS` は、倍率と表示位置を書かないこと。'
const FR_032_VALUE = 'そのタスクグループの `treeState` も `temporarilyExpanded` とすること（MUST）'
const FR_032_ANY_ROAD = 'タスクグループを 0 にしたのがどの操作でも同じ値で立てる'
const OP_10_FIT = '`FR-055` の全体表示が選ぶ倍率と表示位置にすること（MUST）'
const CD_2_NULL = '`GRS` は、タスクグループを消すとき、消すタスクグループを指す表示位置（`_assets/tbl-settings.md` の `S-78`）を消さずに `null` へ戻すこと。'

const rowOf = (table: string, id: string) => {
  const found = specTable(table).rows.find((one) => one.id === id)
  if (found === undefined) throw new Error(`table ${table} has no row ${id}`)
  return found
}

const TASK_GROUP_PANEL = bare(rowOf('T-103', 'U-22').by['確定名（英）'] ?? '')
const DELETE_EVERY_TASK_GROUP = rowOf('T-109', 'IC-106').id
const UNDO = rowOf('T-109', 'IC-5').id
const REDO = rowOf('T-109', 'IC-6').id
const FIT = rowOf('T-109', 'IC-10').id
const APP_HEADER = bare(rowOf('T-109', 'IC-5').cells[0] ?? '')

// Trap: the alpha tree states (auto, collapsed, expanded, temporarilyExpanded) and level zero's fold
// (levelZeroTreeState) this file is written in are retired for beta's showMode and a root without a show state
// (RN-099, RN-057, JDG-3662 .. JDG-3664); the cases keep the alpha values they assert, read against beta's showMode,
// and the task groups they build carry the showMode the converter gives each state (RN-105, RN-106, RN-109).
interface TreeSeed {
  readonly id: string
  readonly parentId: string | null
  readonly treeState?: string
}

// Why: alpha hidden is beta hidden; a collapsed parent makes its child hiddenUntilZoomIn, an expanded or
// temporarilyExpanded parent makes it shown; everything else is automatic.
const showModeOf = (seed: TreeSeed, seeds: readonly TreeSeed[]): NonNullable<TaskGroup['showMode']> => {
  if (seed.treeState === 'hidden') return 'hidden'
  const parent = seeds.find((one) => one.id === seed.parentId)?.treeState
  if (parent === 'collapsed') return 'hiddenUntilZoomIn'
  if (parent === 'expanded' || parent === 'temporarilyExpanded') return 'shown'
  return 'automatic'
}

const betaSeeds = (seeds: readonly TreeSeed[]) =>
  seeds.map((one) => ({ id: one.id, parentId: one.parentId, showMode: showModeOf(one, seeds) }))

// Why: beta reads an absent showMode as its default automatic (the schema's default).
const showModeIn = (one: TaskGroup): string => one.showMode ?? 'automatic'

const YES = (WORDS.confirmation.find((one) => one.answer === 'proceed')?.text.ja ?? '').slice(0, 1).toUpperCase()

describe('CR-608 -- the manuscript these cases are driven by', () => {
  it.each([HF_20_OPENS, HF_20_ONE_STEP, HF_20_NO_VIEW_WRITE, FR_032_VALUE, FR_032_ANY_ROAD, OP_10_FIT, CD_2_NULL])(
    '%s',
    (clause) => {
      expect(REQUIREMENTS).toContain(clause)
    },
  )

  it('the entrances are IC-106 on the Task Group Panel and IC-5 / IC-6 / IC-10 in the App Header', () => {
    expect(TASK_GROUP_PANEL).toBe('Task Group Panel')
    expect([DELETE_EVERY_TASK_GROUP, UNDO, REDO, FIT, APP_HEADER]).toEqual(['IC-106', 'IC-5', 'IC-6', 'IC-10', 'App Header'])
    expect(YES).not.toBe('')
  })
})

const GLOBAL = globalThis as unknown as Record<string, unknown>
const realRaf = GLOBAL['requestAnimationFrame']
afterEach(() => {
  if (realRaf === undefined) delete GLOBAL['requestAnimationFrame']
  else GLOBAL['requestAnimationFrame'] = realRaf
})

const partOn = (part: string, entry: string | null): ScreenPart =>
  ({ part, entry, format: null, taskGroupId: null, resourceUid: null, dividerPanel: null, noticeDismissKey: null }) as unknown as ScreenPart

interface Bench {
  readonly loop: FrameLoop
  press(part: string, entry: string): void
  key(key: string): void
  groups(): TaskGroup[]
  levelZero(): unknown
  drawn(): string[]
  frame(): FrameValues | null
}

function bench(document: Record<string, unknown>): Bench {
  const waiting: ((time: number) => void)[] = []
  GLOBAL['requestAnimationFrame'] = (callback: (time: number) => void): number => waiting.push(callback)
  const drain = (): void => {
    for (let turn = 0; turn < 8 && waiting.length > 0; turn += 1) for (const run of waiting.splice(0)) run(turn)
  }
  const built = wire({ preference: 'light', hue: 214 }, { 'App Header': SCREEN.appHeaderHeight })
  const drawn = surfaceOf(built)
  let aimed: ScreenPart | null = null
  const surface = {
    showScreenView: (view: never) => drawn.showScreenView(view),
    readFieldCommit: () => drawn.readFieldCommit(),
    readFieldEditNotices: () =>
      (drawn as unknown as { readFieldEditNotices?: () => unknown[] }).readFieldEditNotices?.() ?? [],
    readScreenPartAt: () => aimed,
  } as unknown as ScreenSurface
  const loop = frameLoop({ showSvg: () => undefined } as never, document as never, SCREEN, { surface, language: 'ja' })
  drain()
  const send = (input: Parameters<FrameLoop['receiveInput']>[0]): void => {
    loop.receiveInput(input)
    drain()
  }
  return {
    loop,
    press: (part, entry) => {
      aimed = partOn(part, entry)
      send(pointerOf('down', 80, 120))
      send(pointerOf('up', 80, 120))
      aimed = null
    },
    key: (key) => send({ kind: 'key', key, modifiers: { ...NO_MODS } }),
    groups: () => (loop.document().scheduleData.taskGroups ?? []) as TaskGroup[],
    levelZero: () => (loop.document().documentSettings as unknown as Record<string, unknown>)['levelZeroTreeState'],
    drawn: () => (loop.current()?.layout.taskGroups ?? []).map((one) => one.taskGroupId),
    frame: () => loop.current(),
  }
}

function deleteEveryTaskGroup(built: Bench): void {
  built.press(TASK_GROUP_PANEL, DELETE_EVERY_TASK_GROUP)
  built.key(YES)
}

const TASK_GROUPS = betaSeeds([
  { id: 'd6080000-0000-4000-8000-000000000001', parentId: null, treeState: 'expanded' },
  { id: 'd6080000-0000-4000-8000-000000000002', parentId: 'd6080000-0000-4000-8000-000000000001', treeState: 'collapsed' },
  { id: 'd6080000-0000-4000-8000-000000000003', parentId: null },
])

const statesOf = (groups: readonly TaskGroup[]) => groups.map((one) => ({ id: one.id, treeState: showModeIn(one) }))

describe(`CR-608 test 10 -- ${HF_20_OPENS}`, () => {
  it('level zero opens, the one task group stands temporarilyExpanded and is drawn; one undo gives back the task groups and the fold', () => {
    const built = bench(taskGroupDocument(TASK_GROUPS, { levelZeroTreeState: 'collapsed' }))
    const before = statesOf(built.groups())
    expect(built.drawn(), 'premise: TD-1 draws no task group under a folded level zero').toEqual([])

    deleteEveryTaskGroup(built)

    // Why: beta writes no empty list (JDG-3309): no task is the absent key.
    expect(built.loop.document().scheduleData.tasks, 'premise: the answer deleted every task').toBeUndefined()
    expect(built.levelZero(), HF_20_OPENS).toBe('auto')
    const taskGroups = built.groups()
    expect(taskGroups, 'table T-050: one task group is made').toHaveLength(1)
    expect(taskGroups[0] === undefined ? undefined : showModeIn(taskGroups[0]), FR_032_VALUE).toBe('temporarilyExpanded')
    expect(built.drawn(), 'the task group left behind can be read').toEqual([taskGroups[0]?.id])

    built.press(APP_HEADER, UNDO)

    expect(statesOf(built.groups()), HF_20_ONE_STEP).toEqual(before)
    expect(built.levelZero(), HF_20_ONE_STEP).toBe('collapsed')
  })

  it('control: with level zero open, delete-all leaves it open and still makes the one task group temporarilyExpanded', () => {
    const built = bench(taskGroupDocument(TASK_GROUPS, { levelZeroTreeState: 'auto' }))
    deleteEveryTaskGroup(built)
    expect(built.levelZero()).toBe('auto')
    expect(built.groups().map(showModeIn), FR_032_VALUE).toEqual(['temporarilyExpanded'])
  })

  it(`redo after the undo lands on the same step -- ${FR_032_ANY_ROAD}`, () => {
    const built = bench(taskGroupDocument(TASK_GROUPS, { levelZeroTreeState: 'collapsed' }))
    deleteEveryTaskGroup(built)
    built.press(APP_HEADER, UNDO)
    expect(built.groups().length, 'premise: the undo gave the task groups back').toBe(TASK_GROUPS.length)
    built.press(APP_HEADER, REDO)
    expect(built.groups().map(showModeIn), FR_032_VALUE).toEqual(['temporarilyExpanded'])
    expect(built.levelZero(), HF_20_OPENS).toBe('auto')
  })
})

function pictureOf(frame: FrameValues | null) {
  if (frame === null) throw new Error('no frame was drawn')
  return {
    pxPerDay: frame.layout.pxPerDay,
    originX: frame.layout.originX,
    rows: frame.layout.taskGroups.map((one) => ({ taskGroupId: one.taskGroupId, y: one.y, height: one.height })),
  }
}

describe(`CR-608 test 9 (regression) -- ${CD_2_NULL}; OP-10: ${OP_10_FIT}`, () => {
  it('the picture after delete-all is the picture IC-10 (fit) gives the same document, and delete-all writes no zoom', () => {
    // Why: zoomY 1 / zoomX 3 are verticalZoom.ratio 1 and dayWidthPx at 3 times the 1x day width (RN-104, RN-103).
    const control = bench(taskGroupDocument(TASK_GROUPS, { verticalZoom: { ratio: 1 }, dayWidthPx: 3 * SETTINGS_CONSTANTS.pxPerDayAt1x }))
    const stored = pictureOf(control.frame())
    control.press(APP_HEADER, FIT)
    expect(pictureOf(control.frame()), 'premise: the stored view is not the fit view').not.toEqual(stored)

    const built = bench(taskGroupDocument(TASK_GROUPS, { verticalZoom: { ratio: 1 }, dayWidthPx: 3 * SETTINGS_CONSTANTS.pxPerDayAt1x }))
    const zoomBefore = built.loop.document().documentSettings?.verticalZoom?.ratio
    deleteEveryTaskGroup(built)
    expect(built.loop.document().documentSettings?.verticalZoom?.ratio, HF_20_NO_VIEW_WRITE).toBe(zoomBefore)
    const afterDelete = pictureOf(built.frame())
    expect(afterDelete.rows.map((one) => one.taskGroupId), 'the one task group is the top of the tree').toEqual(
      built.groups().map((one) => one.id),
    )

    built.press(APP_HEADER, FIT)
    expect(afterDelete, OP_10_FIT).toEqual(pictureOf(built.frame()))
  })
})

const DEFAULT_SETTINGS: Record<string, unknown> = (() => {
  const out: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(SETTINGS_DEFAULTS)) {
    const dot = key.indexOf('.')
    if (dot < 0) {
      out[key] = value
      continue
    }
    const head = key.slice(0, dot)
    const nest = { ...((out[head] as Record<string, unknown>) ?? {}) }
    nest[key.slice(dot + 1)] = value
    out[head] = nest
  }
  return out
})()

// Why: the beta stamp names its times scheduleDataUpdatedAt / documentUpdatedAt (RN-072, RN-079), the editor as an
// object (lastEditedBy { type: user }), and leaves an absent fileSavedAt out (JDG-3309).
const STAMP: DocumentStamp = {
  scheduleDataUpdatedAt: '2026-10-01T00:00:00Z',
  lastEditedBy: { type: 'user' },
  documentUpdatedAt: '2026-10-01T00:00:00Z',
}

const groupOf = (id: string, showMode: NonNullable<TaskGroup['showMode']>): TaskGroup =>
  ({ id, name: 'the only row', siblingIndex: 0, showMode }) as TaskGroup

// Why: the beta shape (RN-070 scheduleData); alpha's empty lists and nulls are absent keys (JDG-3309).
const documentOf = (taskGroups: readonly TaskGroup[]): Document =>
  ({
    schemaVersionUtc: '2026-01-01T00:00:00Z',
    scheduleData: {
      scheduleDataTimeZone: { utcOffset: '+00:00' },
      project: { title: 'A' },
      ...(taskGroups.length === 0 ? {} : { taskGroups }),
    } as unknown as ScheduleData,
    documentSettings: { ...DEFAULT_SETTINGS } as unknown as DocumentSettings,
    documentStamp: STAMP,
  }) as unknown as Document

const EMPTY_OF_TASK_GROUPS = documentOf([])
// Why: alpha's auto is beta's automatic (RN-105).
const ONE_TASK_GROUP = documentOf([groupOf('g1', 'automatic')])

const CALM: WriteMoment = { gestureInFlight: false, editingInPlace: false, questionAsked: false, deliveringNotices: false }
const EMPTY_HISTORY: EditHistory<ChangeStep> = { done: [], undone: [] }
const TASK_GROUP_WORD = (() => {
  const found = displayWords.defaultNames.find((one) => one.use === 'taskGroup')
  if (found === undefined) throw new Error('the dictionary has no defaultNames entry for task group')
  return found.text.en
})()

const theOneTaskGroup = (document: Document): TaskGroup => {
  const taskGroups = document.scheduleData.taskGroups ?? []
  expect(taskGroups, 'table T-050: one task group').toHaveLength(1)
  const taskGroup = taskGroups[0]
  if (taskGroup === undefined) throw new Error('unreachable')
  expect(taskGroup.id, 'premise: the task group is the one the road made').toBe('fresh-task-group')
  return taskGroup
}

function replaced(call: ReplacementCall, history: EditHistory<ChangeStep> = EMPTY_HISTORY): Document {
  const plan = planDocumentReplacement({
    defaultTaskGroupName: TASK_GROUP_WORD,
    newTaskGroupId: 'fresh-task-group',
    held: { document: ONE_TASK_GROUP, history },
    expectedStamp: null,
    moment: CALM,
    call,
  })
  expect(plan.ok, 'the road was not refused').toBe(true)
  if (!plan.ok) throw new Error('refused')
  return plan.next.document
}

const EMPTY_STEP = [{ step: { document: EMPTY_OF_TASK_GROUPS, commands: ['setProjectTitle'] }, sizeBytes: 1 }] as never

describe(`CR-608 test 11 -- ${FR_032_VALUE} -- ${FR_032_ANY_ROAD}`, () => {
  it('deleting the last task group (CD-2) makes the one task group temporarilyExpanded', () => {
    const plan = planDocumentChange({
      defaultTaskGroupName: TASK_GROUP_WORD,
      document: ONE_TASK_GROUP,
      expectedStamp: ONE_TASK_GROUP.documentStamp,
      // Trap: beta's deleteTaskGroup carries no newTaskGroupId (T-108); the id the alpha case handed in has no carrier.
      commands: [{ type: 'deleteTaskGroup', taskGroupId: 'g1' }],
      moment: CALM,
      history: EMPTY_HISTORY,
      historyLimits: { maxSteps: 50, maxTotalSizeBytes: 64 * 1024 * 1024 },
      settingsLimits: { zoomMin: 0.02, zoomMax: 64, taskGroupAreaWidthWithoutPanels: 982 },
      editedBy: 'user',
      updatedAt: '2026-10-01T01:00:00Z',
    })
    expect(plan.ok).toBe(true)
    if (!plan.ok) return
    expect(showModeIn(theOneTaskGroup(plan.document)), FR_032_VALUE).toBe('temporarilyExpanded')
  })

  it('RD-2: a redo that lands on a document with no task group', () => {
    const document = replaced({ row: 'RD-2' }, { done: [], undone: EMPTY_STEP })
    expect(showModeIn(theOneTaskGroup(document)), FR_032_ANY_ROAD).toBe('temporarilyExpanded')
  })

  it('RD-1: an undo that lands on a document with no task group', () => {
    const document = replaced({ row: 'RD-1' }, { done: EMPTY_STEP, undone: [] })
    expect(showModeIn(theOneTaskGroup(document)), FR_032_ANY_ROAD).toBe('temporarilyExpanded')
  })

  it('RD-4: replacing the document with one that holds no task group (OP-3)', () => {
    const document = replaced({
      row: 'RD-4',
      importing: {
        incoming: EMPTY_OF_TASK_GROUPS,
        format: 'grsJson',
        choice: 'replace',
        validationPassed: true,
        anotherOpenInProgress: false,
        unsavedEditsDiscardConfirmed: true,
        merge: null,
        defaultSettings: DEFAULT_SETTINGS as unknown as DocumentSettings,
        importSessionId: 'cr-608-import',
      },
    })
    expect(showModeIn(theOneTaskGroup(document)), FR_032_ANY_ROAD).toBe('temporarilyExpanded')
  })

  it.each(['RD-6', 'RD-7'] as const)('%s: a document brought with no task group', (row) => {
    const document = replaced(
      row === 'RD-6'
        ? { row, document: EMPTY_OF_TASK_GROUPS }
        : { row, document: EMPTY_OF_TASK_GROUPS, editedBy: 'user', updatedAt: '2026-10-03T00:00:00Z' },
    )
    expect(showModeIn(theOneTaskGroup(document)), FR_032_ANY_ROAD).toBe('temporarilyExpanded')
  })
})
