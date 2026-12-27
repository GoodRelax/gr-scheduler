// File: cr-851-show-mode-screen-presses.test: CR-851 spec-only cases: the person's Task Group Panel buttons and the reveal write the T-328 cells (HF-2..HF-17, SJ-2, AM-16).

import { afterEach, describe, expect, it } from 'vitest'

import { installAgentApi } from '../../src/adapter/agent-api-endpoint/agent-api-endpoint'
import { shell, taskGroupDocument, TEMPLATE, type ShellBench, type TaskGroupSeed } from './cr-541-stage'

type ShowMode = NonNullable<TaskGroupSeed['showMode']>
type Modes = Readonly<Record<string, ShowMode>>

const benches: ShellBench[] = []
afterEach(() => {
  for (const bench of benches.splice(0, benches.length)) bench.restore()
})

const PANEL = 'Task Group Panel'
// Spec: T-328
// Why: g1 and g5 are top level; g2 sits under g1 and over g3; g4 is a leaf child of g1. Task uid n sits on row n.
const TREE: readonly { readonly id: string; readonly parentId: string | null }[] = [
  { id: 'g1', parentId: null },
  { id: 'g2', parentId: 'g1' },
  { id: 'g3', parentId: 'g2' },
  { id: 'g4', parentId: 'g1' },
  { id: 'g5', parentId: null },
]
const TASK_ON_G3 = 3

function benchOf(modes: Modes): ShellBench {
  const bench = shell(taskGroupDocument(TREE.map((row) => ({ ...row, ...(modes[row.id] === undefined ? {} : { showMode: modes[row.id] }) }))))
  benches.push(bench)
  return bench
}

// Why: an absent showMode is automatic (AT-153).
const modesOf = (bench: ShellBench): Record<string, ShowMode> =>
  Object.fromEntries((bench.groups() ?? []).map((g: any) => [g.id, (g.showMode ?? 'automatic') as ShowMode]))
const filled = (modes: Modes): Record<string, ShowMode> => Object.fromEntries(TREE.map((r) => [r.id, modes[r.id] ?? 'automatic']))

type Press = { readonly title: string; readonly entry: string; readonly taskGroupId: string | null; readonly from: Modes; readonly to: Modes }

// Spec: IC-58, IC-59, IC-74, IC-77, IC-78, IC-90, IC-92, HF-2, HF-3, HF-10, HF-11, HF-12, HF-13, HF-16
const PRESSES: readonly Press[] = [
  {
    title: 'IC-92 / HF-16: the head one-level expand makes every top-level automatic / hidden / hiddenUntilZoomIn task group shown, nothing else',
    entry: 'IC-92',
    taskGroupId: null,
    from: { g1: 'hidden', g2: 'hidden', g3: 'hiddenUntilZoomIn', g5: 'hiddenUntilZoomIn' },
    to: { g1: 'shown', g2: 'hidden', g3: 'hiddenUntilZoomIn', g5: 'shown' },
  },
  {
    title: 'IC-74 / HF-10: the head expand-all makes every task group shown',
    entry: 'IC-74',
    taskGroupId: null,
    from: { g1: 'hidden', g2: 'hiddenUntilZoomIn', g4: 'shown', g5: 'hidden' },
    to: { g1: 'shown', g2: 'shown', g3: 'shown', g4: 'shown', g5: 'shown' },
  },
  {
    title: 'IC-78 / HF-12: the head collapse-all makes every task group not hidden hiddenUntilZoomIn, top level too; hidden stays',
    entry: 'IC-78',
    taskGroupId: null,
    from: { g1: 'shown', g3: 'hidden' },
    to: { g1: 'hiddenUntilZoomIn', g2: 'hiddenUntilZoomIn', g3: 'hidden', g4: 'hiddenUntilZoomIn', g5: 'hiddenUntilZoomIn' },
  },
  {
    title: 'IC-90 / HF-13: the band one-level expand makes the children shown',
    entry: 'IC-90',
    taskGroupId: 'g1',
    from: { g2: 'hidden', g3: 'hidden', g4: 'hiddenUntilZoomIn' },
    to: { g2: 'shown', g3: 'hidden', g4: 'shown' },
  },
  {
    title: 'IC-58 / HF-2: the band expand-below makes every task group below shown',
    entry: 'IC-58',
    taskGroupId: 'g1',
    from: { g2: 'hidden', g3: 'hiddenUntilZoomIn', g5: 'hidden' },
    to: { g2: 'shown', g3: 'shown', g4: 'shown', g5: 'hidden' },
  },
  {
    title: 'IC-77 / HF-11: the band collapse-below makes the task groups below (not hidden) hiddenUntilZoomIn, the pressed one unchanged',
    entry: 'IC-77',
    taskGroupId: 'g1',
    from: { g1: 'shown', g2: 'shown', g3: 'hidden' },
    to: { g1: 'shown', g2: 'hiddenUntilZoomIn', g3: 'hidden', g4: 'hiddenUntilZoomIn' },
  },
  {
    title: 'IC-59 / HF-3: the band retract makes the pressed task group and every one below hidden, also from hiddenUntilZoomIn',
    entry: 'IC-59',
    taskGroupId: 'g2',
    from: { g2: 'shown', g3: 'hiddenUntilZoomIn' },
    to: { g2: 'hidden', g3: 'hidden' },
  },
]

describe('T-328: the Task Group Panel buttons write the cells of their events', () => {
  it.each(PRESSES.map((p) => [p.title, p] as const))('%s', (_, one) => {
    const bench = benchOf(one.from)
    bench.press(PANEL, one.entry, one.taskGroupId)
    expect(modesOf(bench)).toEqual(filled(one.to))
  })

  it('IC-59 / FR-031: one undo brings every show mode of the retract back', () => {
    const start: Modes = { g2: 'shown', g3: 'hiddenUntilZoomIn' }
    const bench = benchOf(start)
    bench.press(PANEL, 'IC-59', 'g2')
    bench.press('App Header', 'IC-5', null)
    expect(modesOf(bench)).toEqual(filled(start))
  })
})

describe('IC-91 / IC-93 / HF-14 / HF-17: the add button makes a shown task group and leaves its siblings (JDG-3664)', () => {
  it('IC-91: the band add makes a new child shown; the siblings keep their values', () => {
    const bench = benchOf({ g2: 'hiddenUntilZoomIn', g4: 'hidden' })
    bench.press(PANEL, 'IC-91', 'g1')
    const added = (bench.groups() ?? []).filter((g: any) => !TREE.some((r) => r.id === g.id))
    expect(added).toHaveLength(1)
    expect(added[0]?.parentTaskGroupId).toBe('g1')
    expect(added[0]?.showMode).toBe('shown')
    expect(modesOf(bench)).toMatchObject({ g2: 'hiddenUntilZoomIn', g4: 'hidden' })
  })

  it('IC-93: the head add makes a new top-level task group shown; the other top-level task groups keep their values', () => {
    const bench = benchOf({ g5: 'hidden', g1: 'hiddenUntilZoomIn' })
    bench.press(PANEL, 'IC-93', null)
    const added = (bench.groups() ?? []).filter((g: any) => !TREE.some((r) => r.id === g.id))
    expect(added).toHaveLength(1)
    expect(added[0]?.parentTaskGroupId).toBeUndefined()
    expect(added[0]?.showMode).toBe('shown')
    expect(modesOf(bench)).toMatchObject({ g5: 'hidden', g1: 'hiddenUntilZoomIn' })
  })
})

describe('AM-16 / SJ-2 / T-328 taskGroupRevealAsked: focusTask reveals the task group of the task', () => {
  it('the target becomes shown, the path leaves hidden / hiddenUntilZoomIn for automatic, siblings untouched', () => {
    const bench = benchOf({ g1: 'hidden', g2: 'hiddenUntilZoomIn', g3: 'hidden', g4: 'hidden', g5: 'hiddenUntilZoomIn' })
    const api = installAgentApi({
      ...bench.loop.agentApiSeams(),
      writerName: 'cr-851 reveal tester',
      '$schema': TEMPLATE['$schema'],
      schemaVersion: TEMPLATE.grsJsonVersion,
    } as never)
    expect(api.focusTask(TASK_ON_G3).isAccepted).toBe(true)
    expect(modesOf(bench)).toEqual(filled({ g1: 'automatic', g2: 'automatic', g3: 'shown', g4: 'hidden', g5: 'hiddenUntilZoomIn' }))
  })

  it('a path of automatic and shown is left as it is; only the target is written', () => {
    const bench = benchOf({ g1: 'shown', g3: 'hiddenUntilZoomIn', g4: 'hidden' })
    const api = installAgentApi({
      ...bench.loop.agentApiSeams(),
      writerName: 'cr-851 reveal tester',
      '$schema': TEMPLATE['$schema'],
      schemaVersion: TEMPLATE.grsJsonVersion,
    } as never)
    expect(api.focusTask(TASK_ON_G3).isAccepted).toBe(true)
    expect(modesOf(bench)).toEqual(filled({ g1: 'shown', g3: 'shown', g4: 'hidden' }))
  })
})
