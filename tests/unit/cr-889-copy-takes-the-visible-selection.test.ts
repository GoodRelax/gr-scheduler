// File: cr-889-copy-takes-the-visible-selection.test: CR-889: a copy takes only the visible selection (SCN-115); a task group pasted into itself lands beside it (SCN-116).

import { afterEach, describe, expect, it } from 'vitest'

import { bare } from '../contract/spec-table'
import type { Document } from '../../src/entity/document-model/document/document'
import {
  editDocument,
  NOT_STORED_ZOOM_BOUNDS,
  type DocumentCommand,
  type SettingsLimits,
} from '../../src/use-case/edit-document/edit-document'
import { keyOf, pointerOf, rowOf, shell, taskGroupDocument, taskOf, type ShellBench } from './cr-541-stage'

const CTRL = { isCtrlPressed: true }
const COPY = keyOf('C', { isCtrlPressed: true })
const PASTE = keyOf('V', { isCtrlPressed: true })
// Spec: T-103
const TASK_GROUP_PANEL = bare(rowOf('T-103', 'U-22').by['確定名（英）'] ?? '')

interface Group {
  readonly id: string
  readonly name?: string
  readonly parentTaskGroupId?: string
  readonly siblingIndex?: number
}

const benches: ShellBench[] = []
afterEach(() => {
  for (const one of benches.splice(0)) one.restore()
})

const opened = (document: Record<string, unknown>): ShellBench => {
  const bench = shell(document)
  benches.push(bench)
  return bench
}

const chooseTaskGroup = (bench: ShellBench, taskGroupId: string): void => {
  bench.aim({ part: TASK_GROUP_PANEL, entry: null, format: null, taskGroupId, resourceUid: null, dividerPanel: null, notificationDismissKey: null } as never)
  bench.click(60, 120)
  bench.aim(null)
}

const clickBar = (bench: ShellBench, uid: number): void => {
  const placement = bench.loop.current()?.layout.placements.find((one) => one.taskUid === uid)
  if (placement === undefined) throw new Error(`premise: task ${uid} is laid out`)
  bench.click(placement.x + placement.width / 2, placement.y + placement.height / 2)
}

const chosenTaskGroups = (bench: ShellBench): readonly string[] =>
  bench.last().taskGroupPanel.titles.filter((one) => one.isSelected).map((one) => one.taskGroupId)

const pickedItems = (bench: ShellBench): readonly unknown[] =>
  (bench.loop.agentApiSeams().source.readSnapshot().selection as unknown as { items: readonly unknown[] }).items

const scheduleOf = (bench: ShellBench): { tasks: { uid: number; name: string }[]; taskGroups: Group[] } =>
  (bench.loop.document() as unknown as { scheduleData: { tasks: { uid: number; name: string }[]; taskGroups: Group[] } }).scheduleData

// Why: siblings stand by siblingIndex, then array order (AT-55).
const childrenInOrder = (groups: readonly Group[], parentId: string | undefined): readonly Group[] =>
  groups
    .map((one, index) => ({ one, index }))
    .filter(({ one }) => one.parentTaskGroupId === parentId)
    .sort((a, b) => (a.one.siblingIndex ?? Infinity) - (b.one.siblingIndex ?? Infinity) || a.index - b.index)
    .map(({ one }) => one)

describe('SCN-115 (IMPS-2044): only one of the two selections stands, so Ctrl+C copies what is seen', () => {
  // Why: as in the UAT file of 2026-12-13: "release" holds two Tasks, "research" holds try1. Long plans in view
  // keep the bar centers clear of the progress marker and dummy that answer first (T-266).
  const document = (): Record<string, unknown> =>
    taskGroupDocument(
      [
        { id: 'research', parentId: null },
        { id: 'release', parentId: null },
      ],
      {},
      {
        tasks: [
          taskOf(1, { name: 'try1', start: '2026-04-06T08:00:00', finish: '2026-06-26T17:00:00', grs: { taskGroupId: 'research' } }),
          taskOf(2, { name: 'prep', start: '2026-04-06T08:00:00', finish: '2026-06-26T17:00:00', grs: { taskGroupId: 'release' } }),
          taskOf(3, { name: 'ship', start: '2026-04-06T08:00:00', finish: '2026-06-26T17:00:00', grs: { taskGroupId: 'release' } }),
        ],
      },
    )

  it('Given "release" is chosen in the panel, When the try1 bar is picked, Then the panel choice is emptied', () => {
    const bench = opened(document())
    chooseTaskGroup(bench, 'release')
    expect(chosenTaskGroups(bench), 'premise: release is chosen').toEqual(['release'])
    clickBar(bench, 1)
    expect(pickedItems(bench), 'the bar is picked').toEqual([{ kind: 'task', uid: 1 }])
    expect(chosenTaskGroups(bench)).toEqual([])
  })

  it('When Ctrl+C then Ctrl+V, Then GRS makes one copy of try1 and no task group', () => {
    const bench = opened(document())
    chooseTaskGroup(bench, 'release')
    clickBar(bench, 1)
    const before = scheduleOf(bench)
    const uidsBefore = new Set(before.tasks.map((one) => one.uid))
    bench.send(COPY)
    bench.send(PASTE)
    const after = scheduleOf(bench)
    expect(after.tasks.filter((one) => !uidsBefore.has(one.uid)).map((one) => one.name)).toEqual(['try1'])
    expect(after.taskGroups).toHaveLength(before.taskGroups.length)
  })

  it('When "research" is then chosen in the panel after the paste, Then the drawing-area selection is emptied', () => {
    const bench = opened(document())
    chooseTaskGroup(bench, 'release')
    clickBar(bench, 1)
    bench.send(COPY)
    bench.send(PASTE)
    expect(pickedItems(bench).length, 'premise: the paste left a pick').toBeGreaterThan(0)
    chooseTaskGroup(bench, 'research')
    expect(chosenTaskGroups(bench)).toEqual(['research'])
    expect(pickedItems(bench)).toEqual([])
  })
})

describe('IMPS-2044 through the Ctrl drag (T-308 CY-8): the dropped copies are picked, the task-group choice is emptied', () => {
  // Why: a Ctrl drag starts from a picked bar (SL-2), so the choice is already empty; the drop must keep it so.
  it('a task group chosen, a bar picked, then Ctrl-dragged and dropped -> the copy is picked and no task group chosen', () => {
    const bench = opened(
      taskGroupDocument([{ id: 'research', parentId: null }, { id: 'release', parentId: null }], {}, {
        tasks: [taskOf(1, { name: 'try1', start: '2026-04-06T08:00:00', finish: '2026-06-26T17:00:00', grs: { taskGroupId: 'research' } })],
      }),
    )
    chooseTaskGroup(bench, 'release')
    expect(chosenTaskGroups(bench), 'premise: release is chosen').toEqual(['release'])
    clickBar(bench, 1)
    const placement = bench.loop.current()?.layout.placements.find((one) => one.taskUid === 1)
    if (placement === undefined) throw new Error('premise: task 1 is laid out')
    const from = { x: placement.x + placement.width * 0.75, y: placement.y + placement.height / 2 }
    const to = { x: from.x + 3 * (bench.loop.current()?.layout.pxPerDay ?? 0), y: from.y }
    const uidsBefore = new Set(scheduleOf(bench).tasks.map((one) => one.uid))
    bench.send(pointerOf('move', from.x, from.y, CTRL))
    bench.send(pointerOf('down', from.x, from.y, CTRL))
    bench.send(pointerOf('move', to.x, to.y, CTRL))
    bench.send(pointerOf('up', to.x, to.y, CTRL))
    const made = scheduleOf(bench).tasks.filter((one) => !uidsBefore.has(one.uid))
    expect(made.map((one) => one.name), 'premise: the drop made one copy').toEqual(['try1'])
    expect(pickedItems(bench)).toEqual([{ kind: 'task', uid: made[0]?.uid }])
    expect(chosenTaskGroups(bench)).toEqual([])
  })
})

describe('SCN-116 (IMPS-300): a task group pasted into its source or below it lands right after the source', () => {
  // Why: the top level is design, release, upkeep; release holds prep; unrelated is a fourth top-level group.
  const document = (): Record<string, unknown> =>
    taskGroupDocument([
      { id: 'design', parentId: null },
      { id: 'release', parentId: null },
      { id: 'prep', parentId: 'release' },
      { id: 'upkeep', parentId: null },
      { id: 'unrelated', parentId: null },
    ])

  const copiedFrom = (bench: ShellBench, chosen: string): ShellBench => {
    chooseTaskGroup(bench, 'release')
    bench.send(COPY)
    chooseTaskGroup(bench, chosen)
    bench.send(PASTE)
    return bench
  }

  const topNames = (bench: ShellBench): readonly string[] =>
    childrenInOrder(scheduleOf(bench).taskGroups, undefined).map((one) => one.id)

  const newIds = (bench: ShellBench): readonly string[] => {
    const held = new Set(['design', 'release', 'prep', 'upkeep', 'unrelated'])
    return childrenInOrder(scheduleOf(bench).taskGroups, undefined).map((one) => one.id).filter((id) => !held.has(id))
  }

  it('pasted with the source chosen: the copy stands between release and upkeep, with a copy of prep below it', () => {
    const bench = copiedFrom(opened(document()), 'release')
    const [copy] = newIds(bench)
    expect(copy, 'premise: one copy at the top level').toBeDefined()
    expect(topNames(bench)).toEqual(['design', 'release', copy, 'upkeep', 'unrelated'])
    const groups = scheduleOf(bench).taskGroups
    expect(childrenInOrder(groups, copy)).toHaveLength(1)
    expect(childrenInOrder(groups, 'release').map((one) => one.id), 'no copy inside release').toEqual(['prep'])
  })

  it('pasted with a descendant chosen: the copy still lands right after release, not inside prep', () => {
    const bench = copiedFrom(opened(document()), 'prep')
    const [copy] = newIds(bench)
    expect(topNames(bench)).toEqual(['design', 'release', copy, 'upkeep', 'unrelated'])
    expect(childrenInOrder(scheduleOf(bench).taskGroups, 'prep'), 'no copy inside prep').toEqual([])
  })

  it('a second paste lands right after release, before the first copy', () => {
    const bench = copiedFrom(opened(document()), 'release')
    const [first] = newIds(bench)
    chooseTaskGroup(bench, 'prep')
    bench.send(PASTE)
    const second = newIds(bench).find((id) => id !== first)
    expect(second, 'premise: a second copy at the top level').toBeDefined()
    expect(topNames(bench)).toEqual(['design', 'release', second, first, 'upkeep', 'unrelated'])
  })

  it('a nested source pasted into itself lands right after it, under the same parent', () => {
    const bench = opened(document())
    chooseTaskGroup(bench, 'prep')
    bench.send(COPY)
    bench.send(PASTE)
    const groups = scheduleOf(bench).taskGroups
    const under = childrenInOrder(groups, 'release').map((one) => one.id)
    expect(under).toHaveLength(2)
    expect(under[0]).toBe('prep')
    expect(childrenInOrder(groups, 'prep'), 'no copy inside prep').toEqual([])
  })

  it('control (the rule itself): pasted with an unrelated task group chosen, the copy is its child', () => {
    const bench = copiedFrom(opened(document()), 'unrelated')
    const groups = scheduleOf(bench).taskGroups
    expect(topNames(bench)).toEqual(['design', 'release', 'upkeep', 'unrelated'])
    expect(childrenInOrder(groups, 'unrelated')).toHaveLength(1)
  })
})

// Why: the coordinator's 2026-12-13 decisions on the PR 94 review: the IMPS-300 exception is the screen's paste only.
describe('CM-28 pasteTaskGroupSubtree called with its own parent (Agent API, MCP)', () => {
  const groups = (): Record<string, unknown> =>
    taskGroupDocument([
      { id: 'design', parentId: null },
      { id: 'release', parentId: null },
      { id: 'prep', parentId: 'release' },
      { id: 'upkeep', parentId: null },
    ])

  const LIMITS: SettingsLimits = {
    zoomMin: NOT_STORED_ZOOM_BOUNDS['S-97'],
    zoomMax: NOT_STORED_ZOOM_BOUNDS['S-98'],
    taskGroupLanesWidthWithoutTaskGroupPanel: 982,
  }

  const pasted = (parentTaskGroupId?: string): readonly Group[] => {
    const command = {
      type: 'pasteTaskGroupSubtree',
      sourceTaskGroupId: 'release',
      ...(parentTaskGroupId === undefined ? {} : { parentTaskGroupId }),
      newTaskGroupIdBySourceTaskGroupId: { release: 'release-copy', prep: 'prep-copy' },
    } as DocumentCommand
    const result = editDocument(groups() as unknown as Document, command, LIMITS, 'Task group')
    if (!result.ok) throw new Error(`premise: the paste is accepted: ${JSON.stringify(result.refusals)}`)
    return (result.document.scheduleData.taskGroups ?? []) as unknown as readonly Group[]
  }

  it('an explicit parent that is the source itself is honored: the copy nests inside the source', () => {
    const after = pasted('release')
    expect(childrenInOrder(after, 'release').map((one) => one.id).sort()).toEqual(['prep', 'release-copy'])
    expect(childrenInOrder(after, undefined).map((one) => one.id)).toEqual(['design', 'release', 'upkeep'])
  })

  it('an explicit parent below the source is honored: the copy nests inside prep', () => {
    expect(childrenInOrder(pasted('prep'), 'prep').map((one) => one.id)).toEqual(['release-copy'])
  })

  it('no parent, a top-level source: the copy stands right after it and the later siblings step down one in the saved document', () => {
    const after = pasted()
    expect(childrenInOrder(after, undefined).map((one) => one.id)).toEqual(['design', 'release', 'release-copy', 'upkeep'])
    const indexOf = (id: string): number | undefined => after.find((one) => one.id === id)?.siblingIndex
    expect([indexOf('design'), indexOf('release'), indexOf('release-copy'), indexOf('upkeep')]).toEqual([0, 1, 2, 4])
    expect(indexOf('prep'), 'a sibling under another parent keeps its index').toBe(2)
  })
})
