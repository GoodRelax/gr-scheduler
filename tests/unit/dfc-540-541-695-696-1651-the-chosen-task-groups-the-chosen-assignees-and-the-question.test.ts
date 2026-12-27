// File: dfc-540-541-695-696-1651-the-chosen-task-groups-the-chosen-assignees-and-the-question.test: DFC-540 (7), 541 (1), 695, 696, 1651: what stays chosen, and what a standing question takes first, read from docs/spec.

import { afterEach, describe, expect, it } from 'vitest'

import { installAgentApi } from '../../src/adapter/agent-api-endpoint/agent-api-endpoint'
import type { ScreenPart } from '../../src/adapter/screen-renderer/screen-renderer'
import displayWords from '../../src/adapter/screen-renderer/display-words.json'
import { bareAll } from '../contract/spec-table'
import { keyOf, taskGroupDocument, rowOf, shell, TEMPLATE, type ShellBench } from './cr-541-stage'

const benches: ShellBench[] = []
afterEach(() => {
  for (const one of benches.splice(0)) one.restore()
})

const surfaceOf = (icon: string): string => bareAll(rowOf('T-109', icon).by['面'] ?? '')[0] ?? ''
const TASK_GROUP_PANEL = 'Task Group Panel'
const ROSTER = surfaceOf('IC-66')
const ASSIGNEE_CHOOSE = 'IC-68'
const ASSIGNEE_DELETE = 'IC-66'
const DELETE_EVERY_TASK_GROUP = 'IC-106'

const part = (name: string, entry: string | null, taskGroupId: string | null, resourceUid: number | null = null): ScreenPart =>
  ({ part: name, entry, format: null, taskGroupId, resourceUid, dividerPanel: null, notificationDismissKey: null }) as ScreenPart

const take = (built: ShellBench, name: string, entry: string | null, taskGroupId: string | null = null, resourceUid: number | null = null): void => {
  built.aim(part(name, entry, taskGroupId, resourceUid))
  built.click(80, 120)
  built.aim(null)
}

const benchOf = (schedule: Record<string, unknown> = {}, rows = 2): ShellBench => {
  const built = shell(taskGroupDocument(Array.from({ length: rows }, (_one, index) => ({ id: `g${index + 1}`, parentId: null })), {}, schedule))
  benches.push(built)
  return built
}

const selectedTasks = (built: ShellBench): readonly number[] =>
  (built.loop.agentApiSeams().source.readSnapshot().selection as unknown as { items: { kind: string; uid: number }[] }).items.map((one) => one.uid)

const chosenTaskGroups = (built: ShellBench): readonly string[] =>
  built.last().taskGroupPanel.titles.filter((one) => one.isSelected).map((one) => one.taskGroupId)

const person = (uid: number, name: string): Record<string, unknown> => ({
  uid,
  name,
  resourceKind: null,
  isCostResource: null,
  calendarUid: null,
  carry: {},
  carryElements: [],
})
const seat = (uid: number, taskUid: number | null, resourceUid: number | null): Record<string, unknown> => ({
  uid,
  taskUid,
  resourceUid,
  carry: {},
  carryElements: [],
})

// Why: CR-722 RO-1 -- the Resource List is a window of its own (ScreenView.resourceList), its rows those of table T-371.
const RESOURCE_COUNT_AT = 3
const RESOURCE_TASKS_AT = 4
const rosterOf = (built: ShellBench): readonly { uid: number; isSelected: boolean; cells: readonly string[] }[] =>
  (built.last().resourceList?.rows ?? []).flatMap((row) =>
    typeof row.key === 'number' ? [{ uid: row.key, isSelected: row.chosenEntry?.icon === 'IC-67', cells: row.cells }] : [],
  )
const NO_NAME_WORDS = Object.values(displayWords.searchWindow.find((one) => one.part === 'noName')?.text ?? {})

describe('FR-099 (DFC-541 1) -- the roster\'s chosen assignees follow the document', () => {
  it('after the chosen assignee is deleted, a second press of IC-66 finds nobody chosen and carries RS-27 unseen (CR-712), not a refusal naming a gone assignee', () => {
    const built = benchOf({ resources: [person(41, 'Anna'), person(42, 'Boris')] })
    take(built, 'Command Palette', 'IC-62')
    take(built, ROSTER, ASSIGNEE_CHOOSE, null, 41)
    expect(rosterOf(built).filter((one) => one.isSelected).map((one) => one.uid), 'premise: Anna is chosen').toEqual([41])
    take(built, ROSTER, ASSIGNEE_DELETE)
    expect(rosterOf(built).map((one) => one.uid), 'premise: Anna went').toEqual([42])
    take(built, ROSTER, ASSIGNEE_DELETE)
    expect(rosterOf(built).every((one) => !one.isSelected), 'nobody is chosen any more').toBe(true)
    const keys = built.last().notifications.map((one: any) => one.dismissKey as string)
    expect(keys, 'FR-029: a press with nobody chosen carries RS-27, which is not shown').toEqual([])
    expect(rosterOf(built).map((one) => one.uid), 'the other assignee is untouched').toEqual([42])
  })
})

describe('CD-5 / FR-099 (DFC-540 7) -- the roster counts what an assignment points at', () => {
  it('an assignment without a Task still makes its assignee referenced, and no Task name is listed for it', () => {
    const built = benchOf({
      resources: [person(41, 'Anna'), person(42, 'Boris')],
      assignments: [seat(91, null, 41)],
    })
    take(built, 'Command Palette', 'IC-62')
    const [anna] = rosterOf(built)
    expect(anna?.cells[RESOURCE_COUNT_AT], 'RQ-4: there is no Task to count').toBe('0')
    expect(anna?.cells[RESOURCE_TASKS_AT], 'RQ-5: there is no Task to name').toBe('')
    take(built, ROSTER, 'IC-65')
    expect(rosterOf(built).filter((one) => one.isSelected).map((one) => one.uid), 'CD-5: IC-65 leaves Anna, whom the assignment points at').toEqual([42])
  })

  it('a Task that is not in the document is not listed, a Task without a name is listed as null', () => {
    const unnamed = taskGroupDocument([{ id: 'g1', parentId: null }, { id: 'g2', parentId: null }])
    unnamed.scheduleData.tasks[1].name = null
    unnamed.scheduleData.resources = [person(41, 'Anna'), person(42, 'Boris')]
    unnamed.scheduleData.assignments = [seat(91, 1, 41), seat(92, 77, 41), seat(93, 2, 42)]
    const built = shell(unnamed)
    benches.push(built)
    take(built, 'Command Palette', 'IC-62')
    const [anna, boris] = rosterOf(built)
    expect(anna?.cells[RESOURCE_TASKS_AT], 'Task 77 is not there, so it is not named').toBe('Task1')
    expect(anna?.cells[RESOURCE_COUNT_AT], 'RQ-4: nor counted').toBe('1')
    expect(NO_NAME_WORDS, 'RQ-5: an unnamed Task is told apart from a missing one').toContain(boris?.cells[RESOURCE_TASKS_AT])
  })
})

describe('IN-4 (DFC-1651) -- one Esc answers a standing question and leaves the selection', () => {
  it('Esc on QN-10 answers No; the tasks stay selected; the next Esc clears the selection', () => {
    const built = benchOf()
    built.send(keyOf('A', { isCtrlPressed: true }))
    expect(selectedTasks(built), 'premise: both tasks are selected').toEqual([1, 2])
    take(built, surfaceOf(DELETE_EVERY_TASK_GROUP), DELETE_EVERY_TASK_GROUP)
    expect(built.last().confirmation?.question, 'premise: QN-10 stands').toBe('QN-10')
    built.send(keyOf('Esc'))
    expect(built.last().confirmation, 'IN-4: the question was spent first').toBeNull()
    expect(selectedTasks(built), 'IN-4: one press spends one level, the selection is not touched').toEqual([1, 2])
    built.send(keyOf('Esc'))
    expect(selectedTasks(built), 'the next press spends the selection').toEqual([])
  })
})

describe('FR-085 / IN-4 / SK-19 (DFC-695) -- a chosen task group is a selection Esc and Enter spend', () => {
  // Why: red on 2e16d0c4 (the second Esc was taken yet the task group stayed chosen, and Enter did nothing); green since DFC-695 was fixed.
  it('DFC-695: with only a task group chosen and its panel put away, Esc is taken and the task group is no longer chosen', () => {
    const built = benchOf()
    take(built, TASK_GROUP_PANEL, null, 'g1')
    expect(chosenTaskGroups(built), 'premise').toEqual(['g1'])
    built.send(keyOf('Esc'))
    expect(built.last().propertiesPanel, 'premise: the first Esc put the panel away (IN-4: the panel rung is above the selection)').toBeNull()
    expect(built.loop.isBrowserDefaultStopped(keyOf('Esc')), 'IN-4a: there is a level to spend').toBe(true)
    built.send(keyOf('Esc'))
    expect(chosenTaskGroups(built), 'IN-4 / RG-6: the second Esc spends the choice').toEqual([])
    expect(built.loop.isBrowserDefaultStopped(keyOf('Esc')), 'IN-4a: nothing left, the key goes to the browser').toBe(false)
  })

  // Spec: IMPS-1957
  it('DFC-695: with only a task group chosen and no panel up, Enter clears the choice', () => {
    const built = benchOf()
    take(built, TASK_GROUP_PANEL, null, 'g2')
    built.send(keyOf('Esc'))
    expect(chosenTaskGroups(built), 'premise: the panel is away and the task group is still chosen').toEqual(['g2'])
    built.send(keyOf('Enter'))
    expect(chosenTaskGroups(built), 'SK-19 / RG-12: the choice is settled and released').toEqual([])
  })
})

describe('FR-085 (DFC-696) -- a task group that left the document is no longer chosen', () => {
  // Spec: IMPS-1958
  it('after a chosen task group is deleted by a write, a new task group that takes its id is not chosen', () => {
    const built = benchOf()
    take(built, TASK_GROUP_PANEL, null, 'g1')
    expect(chosenTaskGroups(built), 'premise').toEqual(['g1'])
    const api = installAgentApi({ ...built.loop.agentApiSeams(), writerName: 'dfc-696', schemaVersion: TEMPLATE.grsJsonVersion } as never)
    const written = (command: unknown): any => api.applyCommands({ expectedStamp: api.readStamp(), commands: [command] } as never)
    expect(written({ type: 'deleteTaskGroup', taskGroupId: 'g1' }).isAccepted, 'premise: the task group was deleted').toBe(true)
    built.send(keyOf('x'))
    expect(built.last().taskGroupPanel.titles.some((one) => one.taskGroupId === 'g1'), 'premise: the task group is gone').toBe(false)
    expect(chosenTaskGroups(built), 'FR-085 MUST: the task group left the choice with the document').toEqual([])
    const again = written({ type: 'createTaskGroup', id: 'g1', name: 'again', siblingIndex: 9 })
    built.send(keyOf('x'))
    expect(again.isAccepted, JSON.stringify(again)).toBe(true)
    expect(built.last().taskGroupPanel.titles.some((one) => one.taskGroupId === 'g1'), 'premise: a task group with that id is back').toBe(true)
    expect(chosenTaskGroups(built), 'a stale id would choose the new task group').toEqual([])
  })
})
