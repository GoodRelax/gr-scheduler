// CR-608 tests 6-7: task groups made by createTaskGroup stand temporarilyExpanded; other writers keep theirs.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { installAgentApi } from '../../src/adapter/agent-api-endpoint/agent-api-endpoint'
import { documentFromJson } from '../../src/adapter/document-codec/json-codec'
import { documentFromMspdi } from '../../src/adapter/document-codec/mspdi-codec'
import { SETTINGS_CONSTANTS } from '../../src/entity/document-model/document-settings/document-settings'
import type { ScheduleData, TaskGroup } from '../../src/entity/document-model/schedule/schedule-entities'
import { frameLoop, type FrameLoop } from '../../src/framework/single-html-shell/frame-loop'
import { editTaskGroup } from '../../src/use-case/edit-document/edit-task-group'
import * as folding from '../../src/use-case/edit-document/task-group-folding'
import { showModeWritesFor, type ShowModeEvent } from '../../src/use-case/edit-document/task-group-folding'
import { taskGroupDocument, SCREEN, TEMPLATE } from '../unit/cr-541-stage'
import { unbroken } from './spec-table'
import { readStateMachineView } from './state-machine-manuscript'

// Trap: the alpha tree states (auto, collapsed, expanded, temporarilyExpanded, hidden) this file is written in are
// retired for beta's showMode (RN-099, JDG-3662 .. JDG-3664); the cases keep the alpha states they assert, and the
// task groups they build carry the beta showMode the converter gives each state (RN-105, RN-106, RN-109, RN-120).
type TreeState = string

interface TreeSeed {
  readonly id: string
  readonly parentId: string | null
  readonly treeState?: TreeState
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

// Why: JDG-3664 removed level zero's show state, so levelZeroWritesFor has no beta carrier; it is looked up by name
// so the case runs, fails and stays listed for a ruling.
const levelZeroWritesFor = (folding as unknown as Record<string, unknown>)['levelZeroWritesFor'] as (
  state: string,
  event: { readonly type: string },
) => readonly unknown[]

const SPEC = join(process.cwd(), 'docs', 'spec')
const REQUIREMENTS = unbroken(readRepoFile(join(SPEC, '01-04-requirements.md'), 'utf8'))
const ERD_DETAIL = unbroken(readRepoFile(join(SPEC, '_assets', 'fig-erd-detail.md'), 'utf8'))

const AT_153_MADE =
  '`createTaskGroup`（`_assets/tbl-document-commands.md` の 表 T-108 の `CM-26`）で作るタスクグループと、タスクグループが 0 になったときに `01-04-requirements.md` の 表 T-050 の後の段が作るタスクグループは `temporarilyExpanded`'
const AT_153_DEFAULT =
  '既定の `auto` は、この値を持たずに読んだタスクグループと、`CM-26` を通らずにできるタスクグループ（MSPDI から取り込んだタスクグループ、`createTask` がタスクグループとともに作るタスクグループ）が取る。'
const AT_153_DU_2 = '貼り付けたコピーは `01-04-requirements.md` の 表 T-223 の `DU-2` に従う'
const DU_2_VALUE =
  '複製元が `collapsed` か `hidden` なら複製元の値にし、`expanded` か `temporarilyExpanded` なら `auto` にすること。'
// Spec: IMPS-778
const FR_018_NO_OTHER_WRITER = '`GRS` は、表 T-328 に無い操作で `treeState` の値を書き換えないこと。'

type Guard = { readonly name: string; readonly not?: boolean }
type Branch = { readonly to: TreeState; readonly guard?: readonly Guard[] }
type RootCell = { readonly guard?: readonly Guard[]; readonly effect?: string }
type RawRegion = {
  readonly region: string
  readonly root: { readonly transitions: Readonly<Record<string, RootCell>> }
  readonly events: readonly { readonly key: string; readonly source: { readonly rows: readonly string[] } }[]
  readonly machines: readonly {
    readonly name: string
    readonly states: readonly { readonly key: string; readonly initial: boolean }[]
    readonly transitions: Readonly<Record<string, Readonly<Record<string, Branch | readonly Branch[]>>>>
  }[]
}

const MANUSCRIPT = readStateMachineView() as {
  readonly regions: readonly RawRegion[]
}
const REGION = ((): RawRegion => {
  const found = MANUSCRIPT.regions.find((one) => one.region === 'taskGroupTree')
  if (found === undefined) throw new Error('state-machines.json has no region taskGroupTree')
  return found
})()
const MACHINE = ((): RawRegion['machines'][number] => {
  // Why: JDG-3736 renamed the machine of the beta showMode (RN-099) showModeStateMachine.
  const found = REGION.machines.find((one) => one.name === 'showModeStateMachine')
  if (found === undefined) throw new Error('region taskGroupTree has no showModeStateMachine')
  return found
})()

const thresholdOf = (depth: number): number =>
  SETTINGS_CONSTANTS.groupLevelOfDetailBase * SETTINGS_CONSTANTS.groupLevelOfDetailRatio ** (depth - 2)

describe('CR-608 -- the manuscript these cases are driven by', () => {
  it.each([AT_153_MADE, AT_153_DEFAULT, AT_153_DU_2])('AT-153: %s', (clause) => {
    expect(ERD_DETAIL).toContain(clause)
  })

  it('DU-2 and FR-018 still say it', () => {
    expect(REQUIREMENTS).toContain(DU_2_VALUE)
    expect(REQUIREMENTS).toContain(FR_018_NO_OTHER_WRITER)
  })

  it('table T-328: the initial state of treeStateMachine is temporarilyExpanded', () => {
    expect(MACHINE.states.filter((one) => one.initial).map((one) => one.key)).toEqual(['temporarilyExpanded'])
  })

  it('table T-328: childTaskGroupAddPressed sends auto and collapsed to temporarilyExpanded on the pressed task group, and has no other cell', () => {
    const cells = MACHINE.transitions['childTaskGroupAddPressed'] ?? {}
    expect(Object.keys(cells).sort()).toEqual(['auto', 'collapsed'])
    for (const from of ['auto', 'collapsed']) {
      const branches = ([] as Branch[]).concat(cells[from] as Branch | Branch[])
      expect(branches.map((one) => one.to), from).toEqual(['temporarilyExpanded'])
      expect(branches.flatMap((one) => (one.guard ?? []).map((guard) => guard.name)), from).toEqual(['isPressedTaskGroup'])
    }
  })

  it('table T-328: everyTaskGroupDeletePressed comes from IC-106 / HF-20, and its root cell opens level zero', () => {
    expect(REGION.events.find((one) => one.key === 'everyTaskGroupDeletePressed')?.source.rows).toEqual(['IC-106', 'HF-20'])
    const cell = REGION.root.transitions['everyTaskGroupDeletePressed']
    expect(cell?.effect).toBe('writeLevelZeroAuto')
    expect((cell?.guard ?? []).map((one) => one.name)).toEqual(['isLevelZeroCollapsed'])
    expect(REGION.root.transitions['childTaskGroupAddPressed']?.effect).toBe('writeLevelZeroAuto')
    expect(MACHINE.transitions['everyTaskGroupDeletePressed'], 'no treeStateMachine cell').toBeUndefined()
  })
})

const TEMPLATE_GROUP = (TEMPLATE.scheduleData.taskGroups as TaskGroup[])[0] as TaskGroup

function scheduleOf(rows: readonly { id: string; parentId: string | null; treeState: TreeState }[]): ScheduleData {
  const { tasks: _tasks, ...rest } = TEMPLATE.scheduleData as ScheduleData
  const taskGroups: TaskGroup[] = betaSeeds(rows).map((one, siblingIndex) => ({
    ...TEMPLATE_GROUP,
    id: one.id,
    ...(one.parentId === null ? {} : { parentTaskGroupId: one.parentId }),
    name: one.id,
    siblingIndex,
    showMode: one.showMode,
  }))
  return { ...rest, taskGroups }
}

const writesOf = (schedule: ScheduleData, event: ShowModeEvent) =>
  showModeWritesFor(schedule, event).map((command) => {
    const loose = command as unknown as { taskGroupId: string; showMode: string }
    return { id: loose.taskGroupId, to: loose.showMode }
  })

describe('CR-608 seam -- the pressed parent (childTaskGroupAddPressed), and no ancestor is written', () => {
  it.each([
    ['auto', [{ id: 'P', to: 'temporarilyExpanded' }]],
    ['collapsed', [{ id: 'P', to: 'temporarilyExpanded' }]],
    ['expanded', []],
    ['temporarilyExpanded', []],
  ] as const)('the pressed task group %s', (from, expected) => {
    const schedule = scheduleOf([
      { id: 'A', parentId: null, treeState: 'expanded' },
      { id: 'B', parentId: 'A', treeState: 'auto' },
      { id: 'P', parentId: 'B', treeState: from },
      { id: 'C', parentId: 'P', treeState: 'collapsed' },
      { id: 'X', parentId: null, treeState: 'collapsed' },
    ])
    expect(writesOf(schedule, { type: 'childTaskGroupAddPressed', pressedTarget: { type: 'taskGroup', taskGroupId: 'P' } })).toEqual(expected)
  })

  it('everyTaskGroupDeletePressed opens a collapsed level zero, and writes nothing when it is open', () => {
    expect(levelZeroWritesFor('collapsed', { type: 'everyTaskGroupDeletePressed' })).toHaveLength(1)
    expect(levelZeroWritesFor('auto', { type: 'everyTaskGroupDeletePressed' })).toHaveLength(0)
  })
})

const R = 'b6080000-0000-4000-8000-000000000001'
const P = 'b6080000-0000-4000-8000-000000000002'
const K = 'b6080000-0000-4000-8000-000000000003'
const S = 'b6080000-0000-4000-8000-000000000004'
const FRESH = 'b6080000-0000-4000-8000-0000000000f1'

const groupsOf = (document: unknown): TaskGroup[] =>
  (document as { scheduleData: { taskGroups: TaskGroup[] } }).scheduleData.taskGroups
// Why: beta reads an absent showMode as its default automatic (the schema's default).
const stateIn = (document: unknown, id: string): TreeState | undefined => {
  const found = groupsOf(document).find((one) => one.id === id)
  return found === undefined ? undefined : (found.showMode ?? 'automatic')
}

describe(`CR-608 -- ${AT_153_MADE}`, () => {
  it('createTaskGroup (CM-26) through editTaskGroup makes a temporarilyExpanded task group and writes no other task group', () => {
    const document = taskGroupDocument(betaSeeds([
      { id: R, parentId: null, treeState: 'expanded' },
      { id: P, parentId: R },
      { id: K, parentId: P, treeState: 'collapsed' },
    ]))
    const result = editTaskGroup(
      document as never,
      { type: 'createTaskGroup', id: FRESH, parentTaskGroupId: P, name: 'New', siblingIndex: 99 },
      'Row',
    )
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(stateIn(result.document, FRESH), AT_153_MADE).toBe('temporarilyExpanded')
    for (const id of [R, P, K]) expect(stateIn(result.document, id), FR_018_NO_OTHER_WRITER).toBe(stateIn(document, id))
  })
})

const realRaf = (globalThis as Record<string, unknown>)['requestAnimationFrame']
afterEach(() => {
  if (realRaf === undefined) delete (globalThis as Record<string, unknown>)['requestAnimationFrame']
  else (globalThis as Record<string, unknown>)['requestAnimationFrame'] = realRaf
})

function loopOf(document: Record<string, unknown>): { loop: FrameLoop; drain(): void } {
  const waiting: ((time: number) => void)[] = []
  ;(globalThis as Record<string, unknown>)['requestAnimationFrame'] = (callback: (time: number) => void): number => {
    waiting.push(callback)
    return waiting.length
  }
  const drain = (): void => {
    for (let turn = 0; turn < 8 && waiting.length > 0; turn += 1) {
      for (const callback of waiting.splice(0, waiting.length)) callback(turn)
    }
  }
  const surface = {
    showScreenView: () => undefined,
    readFieldCommit: () => null,
    readScreenPartAt: () => null,
  }
  const loop = frameLoop({ showSvg: () => undefined } as never, document as never, SCREEN, {
    surface: surface as never,
    language: 'ja',
  })
  drain()
  return { loop, drain }
}

describe('CR-608 test 6 -- the Agent API createTaskGroup makes a deep task group temporarilyExpanded, drawn whatever the zoom', () => {
  it('a depth-3 task group made at a zoom that draws only depth 2 stands temporarilyExpanded and is drawn; the zoom and the other task groups stay', () => {
    const zoomY = thresholdOf(2)
    const { loop, drain } = loopOf(
      taskGroupDocument(
        [
          { id: R, parentId: null },
          { id: P, parentId: R },
          { id: K, parentId: P },
          { id: S, parentId: R },
        ],
        { verticalZoom: { ratio: zoomY } },
      ),
    )
    const drawn = (): string[] => (loop.current()?.layout.taskGroups ?? []).map((one) => one.taskGroupId)
    expect(drawn(), 'premise: depth 3 is dropped by the zoom').not.toContain(K)
    const before = groupsOf(loop.document())

    const api = installAgentApi({
      ...loop.agentApiSeams(),
      writerName: 'cr-608-tester',
      schemaVersion: TEMPLATE.schemaVersionUtc as string,
    } as never)
    const outcome = api.applyCommands({
      expectedStamp: api.readStamp(),
      commands: [
        { type: 'createTaskGroup', id: FRESH, parentTaskGroupId: P, name: 'From the agent', siblingIndex: 99 },
      ] as never,
    })
    drain()

    expect(outcome.isAccepted, 'the agent write was accepted').toBe(true)
    expect(stateIn(loop.document(), FRESH), AT_153_MADE).toBe('temporarilyExpanded')
    expect(loop.document().documentSettings?.verticalZoom?.ratio, 'the zoom does not change').toBe(zoomY)
    for (const one of before) expect(stateIn(loop.document(), one.id), FR_018_NO_OTHER_WRITER).toBe(one.showMode ?? 'automatic')
    expect(drawn(), 'no ancestor is collapsed, so the new task group is drawn whatever the zoom').toEqual(
      expect.arrayContaining([R, P, FRESH]),
    )
  })
})

describe(`CR-608 test 7 -- ${AT_153_DU_2}: ${DU_2_VALUE}`, () => {
  it('a pasted subtree: temporarilyExpanded and expanded copies are auto, collapsed and hidden copies keep theirs', () => {
    const T = 'b6080000-0000-4000-8000-000000000010'
    const S1 = 'b6080000-0000-4000-8000-000000000011'
    const S2 = 'b6080000-0000-4000-8000-000000000012'
    const S3 = 'b6080000-0000-4000-8000-000000000013'
    const S4 = 'b6080000-0000-4000-8000-000000000014'
    const document = taskGroupDocument(betaSeeds([
      { id: S, parentId: null, treeState: 'temporarilyExpanded' },
      { id: S1, parentId: S, treeState: 'expanded' },
      { id: S2, parentId: S, treeState: 'collapsed' },
      { id: S3, parentId: S, treeState: 'hidden' },
      { id: S4, parentId: S1, treeState: 'temporarilyExpanded' },
      { id: T, parentId: null },
    ]))
    const copies: Record<string, string> = {
      [S]: 'c6080000-0000-4000-8000-000000000000',
      [S1]: 'c6080000-0000-4000-8000-000000000001',
      [S2]: 'c6080000-0000-4000-8000-000000000002',
      [S3]: 'c6080000-0000-4000-8000-000000000003',
      [S4]: 'c6080000-0000-4000-8000-000000000004',
    }
    const result = editTaskGroup(
      document as never,
      { type: 'pasteTaskGroupSubtree', sourceTaskGroupId: S, parentTaskGroupId: T, newTaskGroupIdBySourceTaskGroupId: copies },
      'Row',
    )
    expect(result.ok).toBe(true)
    if (!result.ok) return
    const expected: Record<string, TreeState> = {
      [S]: 'auto',
      [S1]: 'auto',
      [S2]: 'collapsed',
      [S3]: 'hidden',
      [S4]: 'auto',
    }
    for (const [source, copy] of Object.entries(copies)) {
      expect(stateIn(result.document, copy), `${DU_2_VALUE} (${stateIn(document, source)})`).toBe(expected[source])
    }
  })

  it.each(['sample-small-website-renewal.en.xml', 'sample-medium-sfa-webapp.ja.xml'])(
    `MSPDI import (%s): every task group takes the column default auto -- ${AT_153_DEFAULT}`,
    (file) => {
      const current = documentFromJson(
        readRepoFile(join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'), 'utf8'),
      )
      if (!current.ok) throw new Error('the bundled template is not a GRS JSON document')
      const read = documentFromMspdi(readRepoFile(join(process.cwd(), 'sample-schedule', file), 'utf8'), current.document)
      expect(read.ok).toBe(true)
      if (!read.ok) return
      // Why: alpha's column default auto is beta's automatic (RN-105), which an absent showMode reads as.
      const states = new Set(groupsOf(read.document).map((one) => one.showMode ?? 'automatic'))
      expect(groupsOf(read.document).length, 'premise: the import made task groups').toBeGreaterThan(1)
      expect([...states], AT_153_DEFAULT).toEqual(['automatic'])
    },
  )
})
