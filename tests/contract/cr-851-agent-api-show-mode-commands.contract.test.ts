// File: cr-851-agent-api-show-mode-commands.contract.test: CR-851 spec-only cases: the Agent API task group show-mode commands CM-113..CM-116, CM-72, CM-26, CM-28, CM-73 (T-328, AV-3, AV-22).

import { afterEach, describe, expect, it } from 'vitest'

import { installAgentApi, type AgentApi } from '../../src/adapter/agent-api-endpoint/agent-api-endpoint'
import { shell, taskGroupDocument, TEMPLATE, type ShellBench, type TaskGroupSeed } from '../unit/cr-541-stage'

type ShowMode = NonNullable<TaskGroupSeed['showMode']>
type Modes = Readonly<Record<string, ShowMode>>

const benches: ShellBench[] = []
afterEach(() => {
  for (const bench of benches.splice(0, benches.length)) bench.restore()
})

const PANEL = 'Task Group Panel'
// Spec: T-328
// Why: g1 and g5 are top level; g2 sits under g1 and over g3; g4 is a leaf child of g1.
const TREE: readonly { readonly id: string; readonly parentId: string | null }[] = [
  { id: 'g1', parentId: null },
  { id: 'g2', parentId: 'g1' },
  { id: 'g3', parentId: 'g2' },
  { id: 'g4', parentId: 'g1' },
  { id: 'g5', parentId: null },
]
const ROW_ID = /\b(?:[A-Z]{1,6}-\d+[a-z]?|JDG-\d+|CR-\d+)\b/

function stage(modes: Modes): { readonly api: AgentApi; readonly bench: ShellBench } {
  const bench = shell(taskGroupDocument(TREE.map((row) => ({ ...row, ...(modes[row.id] === undefined ? {} : { showMode: modes[row.id] }) }))))
  benches.push(bench)
  const api = installAgentApi({
    ...bench.loop.agentApiSeams(),
    writerName: 'cr-851 show mode tester',
    '$schema': TEMPLATE['$schema'],
    schemaVersion: TEMPLATE.grsJsonVersion,
  } as never)
  return { api, bench }
}

// Why: an absent showMode is automatic (AT-153).
const modesOf = (bench: ShellBench): Record<string, ShowMode> =>
  Object.fromEntries((bench.groups() ?? []).map((g: any) => [g.id, (g.showMode ?? 'automatic') as ShowMode]))

const write = (api: AgentApi, commands: readonly unknown[]) =>
  api.applyCommands({ expectedStamp: api.readStamp(), commands: commands as never })

const root = { type: 'root' }
const group = (taskGroupId: string) => ({ type: 'taskGroup', taskGroupId })
const filled = (modes: Modes): Record<string, ShowMode> => Object.fromEntries(TREE.map((r) => [r.id, modes[r.id] ?? 'automatic']))

type Case = { readonly title: string; readonly command: string; readonly target: unknown; readonly from: Modes; readonly to: Modes }

// Spec: CM-113, CM-114, CM-115, CM-116, T-328, HF-2, HF-3, HF-10, HF-11, HF-12, HF-13, HF-16
const CASES: readonly Case[] = [
  {
    title: 'CM-113 expandOneLevel {root}: every top-level automatic / hidden / hiddenUntilZoomIn task group becomes shown, nothing else (HF-16)',
    command: 'expandOneLevel',
    target: root,
    from: { g1: 'hidden', g2: 'automatic', g3: 'hidden', g4: 'shown', g5: 'hiddenUntilZoomIn' },
    to: { g1: 'shown', g2: 'automatic', g3: 'hidden', g4: 'shown', g5: 'shown' },
  },
  {
    title: 'CM-113 expandOneLevel {taskGroup}: its children become shown, it and its ancestors leave hidden / hiddenUntilZoomIn for automatic (HF-13)',
    command: 'expandOneLevel',
    target: group('g2'),
    from: { g1: 'hidden', g2: 'hiddenUntilZoomIn', g3: 'hidden', g4: 'hidden', g5: 'hidden' },
    to: { g1: 'automatic', g2: 'automatic', g3: 'shown', g4: 'hidden', g5: 'hidden' },
  },
  {
    title: 'CM-114 expandBelow {root}: every task group becomes shown (HF-10)',
    command: 'expandBelow',
    target: root,
    from: { g1: 'hidden', g2: 'hiddenUntilZoomIn', g3: 'automatic', g4: 'shown', g5: 'hidden' },
    to: { g1: 'shown', g2: 'shown', g3: 'shown', g4: 'shown', g5: 'shown' },
  },
  {
    title: 'CM-114 expandBelow {taskGroup}: every task group below becomes shown, the path leaves hidden / hiddenUntilZoomIn for automatic (HF-2)',
    command: 'expandBelow',
    target: group('g2'),
    from: { g1: 'hiddenUntilZoomIn', g2: 'hidden', g3: 'hidden', g4: 'hidden', g5: 'hidden' },
    to: { g1: 'automatic', g2: 'automatic', g3: 'shown', g4: 'hidden', g5: 'hidden' },
  },
  {
    title: 'CM-115 collapseBelow {root}: every task group not hidden becomes hiddenUntilZoomIn, a hidden one stays (HF-12)',
    command: 'collapseBelow',
    target: root,
    from: { g1: 'shown', g2: 'automatic', g3: 'hidden', g4: 'hiddenUntilZoomIn', g5: 'automatic' },
    to: { g1: 'hiddenUntilZoomIn', g2: 'hiddenUntilZoomIn', g3: 'hidden', g4: 'hiddenUntilZoomIn', g5: 'hiddenUntilZoomIn' },
  },
  {
    title: 'CM-115 collapseBelow {taskGroup}: the task groups below likewise, the pressed one unchanged (HF-11)',
    command: 'collapseBelow',
    target: group('g1'),
    from: { g1: 'shown', g2: 'shown', g3: 'hidden', g4: 'automatic', g5: 'shown' },
    to: { g1: 'shown', g2: 'hiddenUntilZoomIn', g3: 'hidden', g4: 'hiddenUntilZoomIn', g5: 'shown' },
  },
  {
    title: 'CM-116 retractIntoParent {taskGroup}: it and every task group below become hidden, also from hiddenUntilZoomIn (HF-3)',
    command: 'retractIntoParent',
    target: group('g2'),
    from: { g1: 'shown', g2: 'hiddenUntilZoomIn', g3: 'shown', g4: 'automatic', g5: 'automatic' },
    to: { g1: 'shown', g2: 'hidden', g3: 'hidden', g4: 'automatic', g5: 'automatic' },
  },
]

describe('CM-113..CM-116: the four button commands write the T-328 cells of their events', () => {
  it.each(CASES.map((c) => [c.title, c] as const))('%s', (_, one) => {
    const { api, bench } = stage(one.from)
    const outcome = write(api, [{ type: one.command, pressedTarget: one.target }])
    expect(outcome.isAccepted).toBe(true)
    expect(modesOf(bench)).toEqual(filled(one.to))
  })

  it('CM-116: retractIntoParent {root} is refused (the root has no parent); the refusal names the command and the document is unchanged', () => {
    const { api, bench } = stage({ g1: 'shown' })
    const before = JSON.stringify(bench.loop.document())
    const outcome = write(api, [{ type: 'retractIntoParent', pressedTarget: root }]) as any
    expect(outcome.isAccepted).toBe(false)
    expect(outcome.refusal.reason, 'AG-3: a refused command refuses the batch').toBe('commandRefused')
    expect(outcome.refusal.commandRefusals?.[0]).toMatchObject({ commandIndex: 0, commandType: 'retractIntoParent' })
    expect(JSON.stringify(bench.loop.document())).toBe(before)
  })

  it.each(['expandOneLevel', 'expandBelow', 'collapseBelow', 'retractIntoParent'])(
    'CM-113..CM-116 / AV-22: %s with an absent taskGroupId is refused at its own index, the document unchanged',
    (type) => {
      const { api, bench } = stage({ g2: 'hidden' })
      const before = JSON.stringify(bench.loop.document())
      const outcome = write(api, [
        { type: 'expandBelow', pressedTarget: group('g1') },
        { type, pressedTarget: group('absent-group') },
      ]) as any
      expect(outcome.isAccepted).toBe(false)
      expect(outcome.refusal.reason).toBe('commandRefused')
      expect(outcome.refusal.commandRefusals?.[0]).toMatchObject({ commandIndex: 1, commandType: type })
      expect(JSON.stringify(bench.loop.document()), 'AG-3: the batch is applied or refused as one').toBe(before)
    },
  )

  it('CM-114 / T-328: a command whose cells change no show mode is accepted and adds no undo step (FR-100)', () => {
    const all: Modes = { g1: 'shown', g2: 'shown', g3: 'shown', g4: 'shown', g5: 'shown' }
    const { api, bench } = stage(all)
    const before = JSON.stringify(bench.loop.document().scheduleData)
    expect(write(api, [{ type: 'expandBelow', pressedTarget: root }]).isAccepted).toBe(true)
    expect(JSON.stringify(bench.loop.document().scheduleData)).toBe(before)
    const undone = api.undoEdit(api.readStamp()) as any
    expect(undone.isAccepted, 'AV-4 historyEmpty: no step was stacked').toBe(false)
    expect(undone.refusal.reason).toBe('historyEmpty')
  })

  it.each([
    ['{type: taskGroup} without taskGroupId', { type: 'taskGroup' }],
    ['{type: other}', { type: 'other', taskGroupId: 'g1' }],
    ['an extra key', { type: 'root', taskGroupId: 'g1', extra: true }],
  ])('CM-113 PressedTarget / FR-028: a malformed pressedTarget (%s) is refused as malformedRequest', (_, target) => {
    const { api, bench } = stage({ g2: 'hidden' })
    const before = JSON.stringify(bench.loop.document())
    const outcome = write(api, [{ type: 'expandOneLevel', pressedTarget: target }]) as any
    expect(outcome.isAccepted).toBe(false)
    expect(outcome.refusal.reason).toBe('malformedRequest')
    expect(JSON.stringify(bench.loop.document())).toBe(before)
  })
})

// Spec: CM-113, CM-114, CM-115, CM-116, IC-58, IC-59, IC-74, IC-77, IC-78, IC-90, IC-92
const SAME_AS_BUTTON: readonly (readonly [string, unknown, string, string | null])[] = [
  ['expandOneLevel', root, 'IC-92', null],
  ['expandBelow', root, 'IC-74', null],
  ['collapseBelow', root, 'IC-78', null],
  ['expandOneLevel', group('g1'), 'IC-90', 'g1'],
  ['expandBelow', group('g1'), 'IC-58', 'g1'],
  ['collapseBelow', group('g1'), 'IC-77', 'g1'],
  ['retractIntoParent', group('g2'), 'IC-59', 'g2'],
]
// Why: g5 hidden keeps the head's IC-92 armed; every band and head button has something to change from here.
const BUTTON_START: Modes = { g1: 'automatic', g2: 'hidden', g3: 'hiddenUntilZoomIn', g4: 'automatic', g5: 'hidden' }

describe('CM-113..CM-116: the same result as the person pressing the matching button, in one undo step', () => {
  it.each(SAME_AS_BUTTON.map((c) => [`${c[0]} ${JSON.stringify(c[1])} = ${c[2]}`, ...c] as const))(
    '%s',
    (_, type, target, entry, taskGroupId) => {
      const byPerson = stage(BUTTON_START)
      byPerson.bench.press(PANEL, entry, taskGroupId)
      const pressed = modesOf(byPerson.bench)
      expect(pressed, `premise: ${entry} changes a show mode from the start`).not.toEqual(filled(BUTTON_START))
      const byAgent = stage(BUTTON_START)
      expect(write(byAgent.api, [{ type, pressedTarget: target }]).isAccepted).toBe(true)
      expect(modesOf(byAgent.bench)).toEqual(pressed)
      // Step: one undo brings every show mode back
      expect(byAgent.api.undoEdit(byAgent.api.readStamp()).isAccepted).toBe(true)
      expect(modesOf(byAgent.bench)).toEqual(filled(BUTTON_START))
    },
  )
})

describe('CM-72 / CM-102: the show-mode reset is a part of the fit only (JDG-3691)', () => {
  it('CM-72: applyCommands [setTaskGroupShowModesToAutomaticExceptHidden] alone is refused and the document is unchanged', () => {
    const { api, bench } = stage({ g1: 'shown', g2: 'hiddenUntilZoomIn' })
    const before = JSON.stringify(bench.loop.document())
    const outcome = write(api, [{ type: 'setTaskGroupShowModesToAutomaticExceptHidden' }])
    expect(outcome.isAccepted).toBe(false)
    expect(JSON.stringify(bench.loop.document())).toBe(before)
  })

  it('CM-102: zoomToFit resets shown and hiddenUntilZoomIn to automatic and keeps hidden (HF-8)', () => {
    const { api, bench } = stage({ g1: 'shown', g2: 'hiddenUntilZoomIn', g3: 'hidden', g5: 'shown' })
    expect(write(api, [{ type: 'zoomToFit' }]).isAccepted).toBe(true)
    expect(modesOf(bench)).toEqual(filled({ g3: 'hidden' }))
  })

  it('CM-102 / AV-22: in [zoomToFit, X] with X refused, the refusal names index 1 and the type of X', () => {
    const { api, bench } = stage({ g1: 'shown' })
    const before = JSON.stringify(bench.loop.document())
    const outcome = write(api, [{ type: 'zoomToFit' }, { type: 'expandBelow', pressedTarget: group('absent-group') }]) as any
    expect(outcome.isAccepted).toBe(false)
    expect(outcome.refusal.reason).toBe('commandRefused')
    expect(outcome.refusal.commandRefusals?.map((r: any) => [r.commandIndex, r.commandType])).toEqual([[1, 'expandBelow']])
    expect(JSON.stringify(bench.loop.document())).toBe(before)
  })
})

describe('CM-26 / CM-28 / CM-73: the showMode argument (JDG-3684)', () => {
  it('CM-26: createTaskGroup without showMode makes an automatic task group (the key absent); with showMode it writes it', () => {
    const { api, bench } = stage({})
    expect(write(api, [{ type: 'createTaskGroup', id: 'n1', parentTaskGroupId: 'g1', siblingIndex: 5 }]).isAccepted).toBe(true)
    expect(bench.groups().find((g: any) => g.id === 'n1')?.showMode).toBeUndefined()
    expect(write(api, [{ type: 'createTaskGroup', id: 'n2', siblingIndex: 6, showMode: 'shown' }]).isAccepted).toBe(true)
    expect(bench.groups().find((g: any) => g.id === 'n2')?.showMode).toBe('shown')
  })

  it('CM-28: pasteTaskGroupSubtree without showMode gives the pasted root automatic; the copies below keep their values', () => {
    const { api, bench } = stage({ g2: 'shown', g3: 'hiddenUntilZoomIn' })
    const outcome = write(api, [
      { type: 'pasteTaskGroupSubtree', sourceTaskGroupId: 'g2', parentTaskGroupId: 'g5', newTaskGroupIdBySourceTaskGroupId: { g2: 'c2', g3: 'c3' } },
    ])
    expect(outcome.isAccepted).toBe(true)
    expect(modesOf(bench)['c2']).toBe('automatic')
    expect(modesOf(bench)['c3']).toBe('hiddenUntilZoomIn')
  })

  it('CM-73: moveTaskGroup without showMode keeps the value; with showMode it writes it', () => {
    const { api, bench } = stage({ g4: 'hiddenUntilZoomIn' })
    expect(write(api, [{ type: 'moveTaskGroup', taskGroupId: 'g4', parentTaskGroupId: 'g5', siblingIndex: 0 }]).isAccepted).toBe(true)
    expect(modesOf(bench)['g4']).toBe('hiddenUntilZoomIn')
    expect(write(api, [{ type: 'moveTaskGroup', taskGroupId: 'g4', siblingIndex: 0, showMode: 'hidden' }]).isAccepted).toBe(true)
    expect(modesOf(bench)['g4']).toBe('hidden')
  })
})

describe('AV-3 / AV-22: no refusal message reaching the AI carries a spec row id (JDG-3285)', () => {
  it.each([
    ['CM-85 setTaskGroupShowMode with a bad value', [{ type: 'setTaskGroupShowMode', taskGroupId: 'g1', showMode: 'collapsed' }]],
    ['CM-116 retractIntoParent {root}', [{ type: 'retractIntoParent', pressedTarget: root }]],
    ['CM-114 expandBelow on an absent task group', [{ type: 'expandBelow', pressedTarget: group('absent-group') }]],
    ['an unknown command type', [{ type: 'noSuchCommand' }]],
  ])('%s', (_, commands) => {
    const { api } = stage({})
    const outcome = write(api, commands) as any
    expect(outcome.isAccepted).toBe(false)
    const messages = [outcome.refusal.message, ...(outcome.refusal.commandRefusals ?? []).map((r: any) => r.message)]
    for (const message of messages) expect(String(message)).not.toMatch(ROW_ID)
  })

  it('AV-4 malformedRequest: an unknown command type is refused as malformedRequest, never naming the alpha key /kind', () => {
    const { api } = stage({})
    const outcome = write(api, [{ type: 'noSuchCommand' }]) as any
    expect(outcome.isAccepted).toBe(false)
    expect(outcome.refusal.reason).toBe('malformedRequest')
    expect(JSON.stringify(outcome.refusal)).not.toContain('/kind')
  })
})
