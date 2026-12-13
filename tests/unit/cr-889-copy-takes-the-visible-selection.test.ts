// CR-889: a copy takes only the visible selection (SCN-115); a task group pasted into itself lands beside it (SCN-116).

import { afterEach, describe, expect, it } from 'vitest'

import { bare } from '../contract/spec-table'
import { keyOf, rowOf, shell, taskGroupDocument, taskOf, type ShellBench } from './cr-541-stage'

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
  bench.aim({ part: TASK_GROUP_PANEL, entry: null, format: null, taskGroupId, resourceUid: null, dividerPanel: null, noticeDismissKey: null } as never)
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

  it('When "research" is then chosen in the panel, Then the drawing-area selection is emptied', () => {
    const bench = opened(document())
    clickBar(bench, 1)
    expect(pickedItems(bench), 'premise: the bar is picked').toHaveLength(1)
    chooseTaskGroup(bench, 'research')
    expect(chosenTaskGroups(bench)).toEqual(['research'])
    expect(pickedItems(bench)).toEqual([])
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
