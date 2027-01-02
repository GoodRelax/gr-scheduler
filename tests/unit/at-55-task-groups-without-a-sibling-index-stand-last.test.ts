// File: at-55-task-groups-without-a-sibling-index-stand-last.test: AT-55 spec-only tests (DFC-3851): a task group without siblingIndex stands after its indexed siblings (HF-15, OP-10, PI-1).

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import type {
  InputContext,
  PointerPress,
  TaskGroupGrabPlacement,
  TranslatedInput,
} from '../../src/adapter/input-command-translator/input-command-translator'
import { commandFromRowGrab, taskGroupGrabPlacementAt } from '../../src/adapter/input-command-translator/task-group-grab'
import type { Document } from '../../src/entity/document-model/document/document'
import { bySiblingIndex, taskGroupRankById, type TaskGroup } from '../../src/entity/document-model/schedule/schedule'
import { firstRowIdOf } from '../../src/framework/single-html-shell/view-place'

const SPEC = join(process.cwd(), 'docs', 'spec')
const PUBLISHED_ENTRIES = readRepoFile(join(SPEC, '_source', 'published-entries.json'), 'utf8')
const REQUIREMENTS = readRepoFile(join(SPEC, '01-04-requirements.md'), 'utf8')
const DESIGN = readRepoFile(join(SPEC, '05-07-design.md'), 'utf8')

// Spec: AT-55, LC-9, HF-15, OP-10
// Why: a file holds no siblingIndex (CR-1003), so the sentence stands with the comparison GRS publishes and not in the schema.
const AT_55_WITHOUT_INDEX = '兄弟のタスクグループの並びの比べ方 —— `siblingIndex` の小さい順、持たないものは後ろに配列の順（`AT-55`）'
const LC_9_TREE_ORDER = '親のタスクグループの直下にその配下を置き、同じ親の下では `_assets/fig-erd-detail.md` の `AT-55` の昇順に並べる。'
const HF_15_ORDER = '`GRS` は、並びを、親の子のうち、上のタスクグループを含む枝の次とすること（上のタスクグループが親そのものなら長子）。'
const HF_15_NO_WRITE_IN_PLACE = '元の場所と同じ所で離したとき、`GRS` は書き込まないこと。'
const OP_10_TREE_HEAD = 'そのとき、`GRS` は、その文書が覆う最初の日と、タスクグループの木の先頭から描くこと。'

/** @purity pure */
function group(id: string, parentTaskGroupId: string | null, siblingIndex: number | null): TaskGroup {
  return {
    id,
    name: id,
    ...(parentTaskGroupId === null ? {} : { parentTaskGroupId }),
    ...(siblingIndex === null ? {} : { siblingIndex }),
  } as TaskGroup
}

// Why: the array order differs from the tree order on purpose. AT-55 reads P(0), R(1), then Q and S without an index in
// array order; under R, R0(0) then R1 without one. The tree order is P, R, R0, R1, Q, S.
const STORED: readonly TaskGroup[] = [
  group('Q', null, null),
  group('P', null, 0),
  group('R', null, 1),
  group('R1', 'R', null),
  group('R0', 'R', 0),
  group('S', null, null),
]
const TREE_ORDER: readonly string[] = ['P', 'R', 'R0', 'R1', 'Q', 'S']

const ROW_TOP = 100
const ROW_HEIGHT = 24
const PRESS_X = 200
const NO_MODS = { isCtrlPressed: false, isShiftPressed: false, isAltPressed: false, isMetaPressed: false }

/** @purity pure */
function documentOf(taskGroups: readonly TaskGroup[]): Document {
  return { documentSettings: {}, scheduleData: { taskGroups } } as unknown as Document
}

// Why: the picture already draws the rows in the tree order (LC-9); the grab reads the rows it is handed.
const BOXES = TREE_ORDER.map((taskGroupId, at) => ({
  taskGroupId,
  box: { x: 20, y: ROW_TOP + at * ROW_HEIGHT, width: 300, height: ROW_HEIGHT },
}))

/** @purity pure */
function contextOf(press: PointerPress | null): InputContext {
  return {
    document: documentOf(STORED),
    onScreenTaskGroupBoxes: BOXES,
    layout: { taskGroups: BOXES.map((one) => ({ taskGroupId: one.taskGroupId })) },
    regions: { taskGroupLanes: { x: 20, y: ROW_TOP, width: 300, height: 400 } },
    pressed: press,
  } as unknown as InputContext
}

/** @purity pure */
function pressOn(heldId: string): PointerPress {
  return {
    at: { kind: 'pointer', phase: 'down', button: 'left', x: PRESS_X, y: ROW_TOP, modifiers: NO_MODS, clickCount: 1 },
    hit: null,
    on: {
      part: 'Task Group Panel',
      entry: null,
      format: null,
      taskGroupId: heldId,
      resourceUid: null,
      dividerPanel: null,
      notificationDismissKey: null,
      isTaskGroupGrabStrip: true,
    },
    pressRow: 'PTD-3',
    isTaskGroupGrabCarried: true,
  } as unknown as PointerPress
}

// Why: a pointer just under the midpoint of the row's lower half picks the gap under that row (HF-15 counts midpoints).
/** @purity pure */
function justUnder(rowId: string): number {
  const at = TREE_ORDER.indexOf(rowId)
  if (at < 0) throw new Error(`premise: ${rowId} is drawn`)
  return ROW_TOP + (at + 1) * ROW_HEIGHT - 4
}

/** @purity pure */
function placementOf(heldId: string, underRowId: string): TaskGroupGrabPlacement | null {
  const press = pressOn(heldId)
  const at = { x: PRESS_X, y: justUnder(underRowId) }
  return taskGroupGrabPlacementAt(contextOf(press), heldId, at, press)
}

/** @purity pure */
function releaseOf(heldId: string, underRowId: string): TranslatedInput {
  const press = pressOn(heldId)
  const release = { kind: 'pointer', phase: 'up', button: 'left', x: PRESS_X, y: justUnder(underRowId), modifiers: NO_MODS, clickCount: 1 } as const
  return commandFromRowGrab(release, press, contextOf(press), heldId)
}

interface MoveWrite {
  readonly type: string
  readonly taskGroupId: string
  readonly parentTaskGroupId?: string
  readonly siblingIndex: number
}

/** @purity pure */
function movesOf(result: TranslatedInput): readonly MoveWrite[] {
  const action = result.action as { kind: string; writes?: readonly (readonly { readonly type: string }[])[] } | null
  if (action === null || action.kind !== 'changeDocument') return []
  return (action.writes ?? []).flat().filter((one): one is MoveWrite => one.type === 'moveTaskGroup')
}

describe('AT-55: the rows the specification states', () => {
  it('the manuscripts hold the sentences these cases read', () => {
    expect(PUBLISHED_ENTRIES).toContain(AT_55_WITHOUT_INDEX)
    expect(DESIGN).toContain(LC_9_TREE_ORDER)
    expect(REQUIREMENTS).toContain(HF_15_ORDER)
    expect(REQUIREMENTS).toContain(HF_15_NO_WRITE_IN_PLACE)
    expect(REQUIREMENTS).toContain(OP_10_TREE_HEAD)
  })
})

// Spec: AT-55, HF-15, CM-73
describe('AT-55 / HF-15: the task group grab reads siblings without siblingIndex after the ones with it', () => {
  it('a top-level task group dropped after one without an index lands after it (order counts the indexed ones first)', () => {
    // Why: rows without the held P: R, R0, R1, Q, S. Under Q the new siblings read R, Q, P, S, so P takes rank 2.
    expect(placementOf('P', 'Q')).toMatchObject({ parentId: null, order: 2, depth: 1 })
    expect(movesOf(releaseOf('P', 'Q'))).toEqual([{ type: 'moveTaskGroup', taskGroupId: 'P', siblingIndex: 2 }])
  })

  it('a task group dropped between a nested indexed one and a nested one without an index lands between them', () => {
    // Why: under R0 and above R1: the parent is R and the new siblings read R0, S, R1.
    expect(placementOf('S', 'R0')).toMatchObject({ parentId: 'R', order: 1, depth: 2 })
    const moves = movesOf(releaseOf('S', 'R0'))
    expect(moves).toEqual([{ type: 'moveTaskGroup', taskGroupId: 'S', parentTaskGroupId: 'R', siblingIndex: 1 }])
  })

  it('a top-level task group without an index released where it stands writes nothing', () => {
    // Why: S stands last (P, R, Q, S); under Q is its own place.
    expect(placementOf('S', 'Q')).toMatchObject({ parentId: null, order: 3 })
    const result = releaseOf('S', 'Q')
    expect(result.action).toBeNull()
    expect(movesOf(result)).toEqual([])
  })

  it('a nested task group without an index released where it stands writes nothing', () => {
    // Why: R1 stands after R0 under R; under R0 at R1's own depth is its own place.
    expect(placementOf('R1', 'R0')).toMatchObject({ parentId: 'R', order: 1, depth: 2 })
    const result = releaseOf('R1', 'R0')
    expect(result.action).toBeNull()
    expect(movesOf(result)).toEqual([])
  })
})

// Spec: AT-55, LC-9, OP-10
describe('AT-55 / OP-10: firstRowIdOf names the head of the task group tree', () => {
  it('a top-level task group with an index stands before a top-level one without (array order notwithstanding)', () => {
    expect(firstRowIdOf(documentOf([group('A', null, null), group('B', null, 3)]))).toBe('B')
  })

  it('a nested task group with index 0 never beats a top-level task group', () => {
    expect(firstRowIdOf(documentOf([group('C', null, 1), group('K', 'C', 0)]))).toBe('C')
    expect(firstRowIdOf(documentOf([group('N', 'T2', 0), group('T1', null, null), group('T2', null, 0)]))).toBe('T2')
  })

  it('the mixed tree reads P first', () => {
    expect(firstRowIdOf(documentOf(STORED))).toBe('P')
  })

  it('with no index anywhere the first top-level task group in array order is the head', () => {
    expect(firstRowIdOf(documentOf([group('X1', 'Y', null), group('Y', null, null), group('Z', null, null)]))).toBe('Y')
  })

  it('a document with no task group has no first row', () => {
    expect(firstRowIdOf(documentOf([]))).toBeNull()
  })
})

// Spec: AT-55, LC-9, IV-19, PI-1
describe('AT-55 / PI-1: Schedule publishes the tree order and the sibling comparison', () => {
  it('taskGroupRankById counts the tree order: parent before its children, indexed siblings first, the rest in array order', () => {
    const ranks = taskGroupRankById(STORED)
    expect([...ranks.entries()].sort((a, b) => a[1] - b[1]).map(([id]) => id)).toEqual(TREE_ORDER)
    expect(TREE_ORDER.map((id) => ranks.get(id))).toEqual([0, 1, 2, 3, 4, 5])
  })

  it('taskGroupRankById of no task group is empty', () => {
    expect(taskGroupRankById([]).size).toBe(0)
  })

  it('bySiblingIndex puts the smaller index first and every sibling without one after, in array order', () => {
    const siblings = [group('u', null, null), group('b', null, 2), group('v', null, null), group('a', null, 0), group('c', null, 5)]
    expect([...siblings].sort(bySiblingIndex).map((one) => one.id)).toEqual(['a', 'b', 'c', 'u', 'v'])
  })

  it('bySiblingIndex reads two siblings without an index as equal, so a stable sort keeps their array order', () => {
    expect(bySiblingIndex({}, {})).toBe(0)
    expect(bySiblingIndex({ siblingIndex: 0 }, {})).toBeLessThan(0)
    expect(bySiblingIndex({}, { siblingIndex: 0 })).toBeGreaterThan(0)
  })
})
