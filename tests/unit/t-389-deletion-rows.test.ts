// File: t-389-deletion-rows.test: Table T-389 (FR-032) on the shell bench: what a deletion asks, lists, tells and leaves, read from docs/spec only.

import { afterEach, describe, expect, it } from 'vitest'

import { installAgentApi } from '../../src/adapter/agent-api-endpoint/agent-api-endpoint'
import type { ScreenPart } from '../../src/adapter/screen-renderer/screen-renderer'
import { keyOf, rowOf, shell, taskGroupDocument, taskOf, TEMPLATE, type ShellBench, type TaskGroupSeed } from './cr-541-stage'

const benches: ShellBench[] = []
afterEach(() => {
  for (const one of benches.splice(0)) one.restore()
})

// Spec: SK-3, IC-82
const DELETE_KEY = 'Delete'
const TASK_GROUP_DELETE = rowOf('T-109', 'IC-82').id

type Seat = { readonly uid: number; readonly on: string; readonly parent?: number; readonly name?: string | null }

const benchOf = (groups: readonly TaskGroupSeed[], seats: readonly Seat[], represented: Record<string, number> = {}): ShellBench => {
  const document = taskGroupDocument(groups, {}, {
    tasks: seats.map((one) => {
      const made = taskOf(one.uid, { grs: { taskGroupId: one.on }, ...(one.parent === undefined ? {} : { parentTaskUid: one.parent }) })
      if (one.name === null) delete made['name']
      else if (one.name !== undefined) made['name'] = one.name
      return made
    }),
  })
  for (const one of document['scheduleData'].taskGroups) {
    if (represented[one.id] !== undefined) one.representativeTaskUid = represented[one.id]
  }
  const built = shell(document)
  benches.push(built)
  return built
}

const apiOf = (built: ShellBench) =>
  installAgentApi({ ...built.loop.agentApiSeams(), writerName: 't-389', schemaVersion: TEMPLATE.grsJsonVersion } as never)

const taskUids = (built: ShellBench): readonly number[] =>
  ((built.loop.document().scheduleData.tasks ?? []) as readonly { uid: number }[]).map((one) => one.uid).sort((a, b) => a - b)
const groupIds = (built: ShellBench): readonly string[] => (built.groups() ?? []).map((one: { id: string }) => one.id).sort()

// Spec: SL-2, SL-4
const pickTask = (built: ShellBench, uid: number, shift = false): void => {
  const drawn = built.loop.current()?.geometry.tasks.find((one) => one.taskUid === uid) as
    | { plan: { points: readonly { x: number; y: number }[] } | null }
    | undefined
  const points = drawn?.plan?.points ?? []
  if (points.length === 0) throw new Error(`Task ${uid} drew no plan bar to press`)
  const xs = points.map((one) => one.x)
  const ys = points.map((one) => one.y)
  built.click((Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2, { isShiftPressed: shift })
}

const pressTaskGroupDelete = (built: ShellBench, taskGroupId: string): void => {
  built.aim({ part: 'Task Group Panel', entry: TASK_GROUP_DELETE, format: null, taskGroupId, resourceUid: null, dividerPanel: null, notificationDismissKey: null } as ScreenPart)
  built.click(80, 120)
  built.aim(null)
}

// Spec: NT-7
const answer = (built: ShellBench, proceed: boolean): void => built.send(keyOf(proceed ? 'Y' : 'N'))

const listed = (built: ShellBench): readonly { name: string | null; isShownOnAnotherTaskGroup: boolean }[] =>
  (built.last().confirmation as unknown as { items: { name: string | null; isShownOnAnotherTaskGroup: boolean }[] } | null)?.items ?? []

const ROOTS: readonly TaskGroupSeed[] = [{ id: 'g1', parentId: null }, { id: 'g2', parentId: null }]

describe('T-389 -- when a deletion asks first, and what the question lists', () => {
  // Spec: IMPS-236, IMPS-235
  it('IMPS-236 / IMPS-235: a Task without descendants goes at once; a Task with descendants and a task group are asked first, listing what goes', () => {
    const plain = benchOf(ROOTS, [{ uid: 1, on: 'g1' }, { uid: 2, on: 'g2' }])
    pickTask(plain, 1)
    plain.send(keyOf(DELETE_KEY))
    expect(plain.last().confirmation, 'IMPS-236: a Task with no descendants is not asked').toBeNull()
    expect(taskUids(plain)).toEqual([2])

    const parent = benchOf(ROOTS, [{ uid: 1, on: 'g1', name: 'Basic design' }, { uid: 2, on: 'g2', parent: 1, name: 'Detail design' }, { uid: 3, on: 'g2' }])
    pickTask(parent, 1)
    parent.send(keyOf(DELETE_KEY))
    expect(parent.last().confirmation, 'IMPS-236: a Task with descendants is asked').not.toBeNull()
    expect(taskUids(parent), 'nothing goes before the answer').toEqual([1, 2, 3])
    expect(listed(parent).map((one) => one.name).sort(), 'IMPS-235: the question lists what goes').toEqual(['Basic design', 'Detail design'])

    const group = benchOf(ROOTS, [{ uid: 1, on: 'g1', name: 'Integration test' }, { uid: 2, on: 'g2' }])
    pressTaskGroupDelete(group, 'g1')
    expect(group.last().confirmation, 'IMPS-236: a task group is asked').not.toBeNull()
    expect(groupIds(group), 'nothing goes before the answer').toEqual(['g1', 'g2'])
    expect(listed(group).map((one) => one.name), 'IMPS-235').toEqual(['Integration test'])
  })

  // Spec: IMPS-244
  it('IMPS-244: deleting a task group also names the Tasks on its descendant task groups', () => {
    const built = benchOf(
      [{ id: 'g1', parentId: null }, { id: 'g1a', parentId: 'g1' }, { id: 'g1b', parentId: 'g1a' }, { id: 'g2', parentId: null }],
      [{ uid: 1, on: 'g1', name: 'Top' }, { uid: 2, on: 'g1a', name: 'Child row' }, { uid: 3, on: 'g1b', name: 'Grandchild row' }, { uid: 4, on: 'g2', name: 'Kept' }],
    )
    pressTaskGroupDelete(built, 'g1')
    expect(listed(built).map((one) => one.name).sort()).toEqual(['Child row', 'Grandchild row', 'Top'])
  })

  // Spec: IMPS-262
  it('IMPS-262: a Task with descendants is listed as a task group is -- the same names and the same shown-elsewhere marks for the same Tasks', () => {
    const seats: readonly Seat[] = [{ uid: 1, on: 'g1', name: 'Parent' }, { uid: 2, on: 'g2', parent: 1, name: 'Child on another row' }]
    const byTask = benchOf(ROOTS, seats)
    pickTask(byTask, 1)
    byTask.send(keyOf(DELETE_KEY))
    const byGroup = benchOf(ROOTS, seats)
    pressTaskGroupDelete(byGroup, 'g1')
    expect(listed(byGroup)).toContainEqual({
      name: 'Child on another row', isShownOnAnotherTaskGroup: true, taskGroupName: 'row 2',
    })
    const sorted = (items: ReturnType<typeof listed>) => [...items].sort((a, b) => String(a.name).localeCompare(String(b.name)))
    expect(sorted(listed(byTask)).map((one) => one.name), 'IMPS-258: the names').toEqual(sorted(listed(byGroup)).map((one) => one.name))
    expect(sorted(listed(byTask)), 'IMPS-260 as for a task group: the child sits on another task group').toEqual(sorted(listed(byGroup)))
  })
})

describe('T-389 -- what a deletion tells and leaves', () => {
  // Spec: IMPS-234
  it('IMPS-234: no notification follows a deletion, asked or not', () => {
    const plain = benchOf(ROOTS, [{ uid: 1, on: 'g1' }, { uid: 2, on: 'g2' }])
    pickTask(plain, 1)
    plain.send(keyOf(DELETE_KEY))
    expect(taskUids(plain), 'premise: the Task went').toEqual([2])
    expect(plain.notifications()).toEqual([])

    const asked = benchOf(ROOTS, [{ uid: 1, on: 'g1' }, { uid: 2, on: 'g2', parent: 1 }])
    pressTaskGroupDelete(asked, 'g1')
    answer(asked, true)
    expect(groupIds(asked), 'premise: the task group went').toEqual(['g2'])
    expect(asked.last().confirmation).toBeNull()
    expect(asked.notifications()).toEqual([])
  })

  // Spec: IMPS-238, IMPS-240
  it('IMPS-238 / IMPS-240: deleting the representative Task keeps its task group and drops the representativeTaskUid', () => {
    const built = benchOf(ROOTS, [{ uid: 1, on: 'g1' }, { uid: 2, on: 'g2' }], { g1: 1 })
    expect(built.groups().find((one: { id: string }) => one.id === 'g1')?.representativeTaskUid, 'premise: Task 1 represents g1').toBe(1)
    pickTask(built, 1)
    built.send(keyOf(DELETE_KEY))
    expect(taskUids(built), 'premise: Task 1 went').toEqual([2])
    const kept = built.groups().find((one: { id: string }) => one.id === 'g1')
    expect(kept, 'IMPS-240: the task group stays').toBeDefined()
    expect(kept, 'IMPS-238: the representative goes').not.toHaveProperty('representativeTaskUid')
  })

  // Spec: IMPS-242
  it('IMPS-242: a nameless Task that a task group derives from is deleted, not refused', () => {
    const built = benchOf(ROOTS, [{ uid: 1, on: 'g1', name: null }, { uid: 2, on: 'g2' }], { g1: 1 })
    expect(built.groups().find((one: { id: string }) => one.id === 'g1')?.representativeTaskUid, 'premise').toBe(1)
    pickTask(built, 1)
    built.send(keyOf(DELETE_KEY))
    expect(taskUids(built)).toEqual([2])
    expect(built.notifications(), 'no refusal is told').toEqual([])
  })

  // Spec: IMPS-243
  it('IMPS-243: deleting a parent task group takes every descendant task group, on the panel and through CM-27', () => {
    const tree: readonly TaskGroupSeed[] = [{ id: 'g1', parentId: null }, { id: 'g1a', parentId: 'g1' }, { id: 'g1b', parentId: 'g1a' }, { id: 'g2', parentId: null }]
    const seats: readonly Seat[] = [{ uid: 1, on: 'g1' }, { uid: 2, on: 'g1a' }, { uid: 3, on: 'g1b' }, { uid: 4, on: 'g2' }]
    const panel = benchOf(tree, seats)
    pressTaskGroupDelete(panel, 'g1')
    answer(panel, true)
    expect(groupIds(panel)).toEqual(['g2'])
    const agent = benchOf(tree, seats)
    const api = apiOf(agent)
    const outcome = api.applyCommands({ expectedStamp: api.readStamp(), commands: [{ type: 'deleteTaskGroup', taskGroupId: 'g1' }] } as never) as { isAccepted: boolean }
    expect(outcome.isAccepted).toBe(true)
    expect(groupIds(agent)).toEqual(['g2'])
  })

  // Spec: IMPS-245
  it('IMPS-245: CD-2 takes exactly what CD-1 takes for each Task on the task group', () => {
    const groups: readonly TaskGroupSeed[] = [{ id: 'g1', parentId: null }, { id: 'g2', parentId: null }, { id: 'g3', parentId: null }]
    const seats: readonly Seat[] = [
      { uid: 1, on: 'g1' },
      { uid: 4, on: 'g1' },
      { uid: 2, on: 'g2', parent: 1 },
      { uid: 5, on: 'g3', parent: 4 },
      { uid: 6, on: 'g3', parent: 5 },
      { uid: 3, on: 'g2' },
    ]
    const byGroup = benchOf(groups, seats)
    pressTaskGroupDelete(byGroup, 'g1')
    answer(byGroup, true)
    const byTasks = benchOf(groups, seats)
    pickTask(byTasks, 1)
    pickTask(byTasks, 4, true)
    byTasks.send(keyOf(DELETE_KEY))
    answer(byTasks, true)
    expect(taskUids(byTasks), 'premise: CD-1 on Tasks 1 and 4 leaves Task 3').toEqual([3])
    expect(taskUids(byGroup)).toEqual(taskUids(byTasks))
  })
})
