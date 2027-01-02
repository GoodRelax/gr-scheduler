// File: cr-851-show-mode-pins-drop-and-depth.contract.test: CR-851 spec-only cases: presses on a pinned task group (IMPS-778), the drop (HF-15), the ancestor rule, the stored depth and the folded count.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { Ajv2020 } from 'ajv/dist/2020.js'
import { afterEach, describe, expect, it } from 'vitest'

import { installAgentApi, type AgentApi } from '../../src/adapter/agent-api-endpoint/agent-api-endpoint'
import type { Document } from '../../src/entity/document-model/document/document'
import { keyOf, shell, taskGroupDocument, TEMPLATE, type ShellBench, type TaskGroupSeed } from '../unit/cr-541-stage'
import { shell as dragShell, type Shell as DragShell } from './cr-772-shell-stage'
import { S_208 } from './cr-772-stage'

type ShowMode = NonNullable<TaskGroupSeed['showMode']>
type Modes = Readonly<Record<string, ShowMode>>

const benches: ShellBench[] = []
const realRaf = (globalThis as { requestAnimationFrame?: unknown }).requestAnimationFrame
afterEach(() => {
  for (const bench of benches.splice(0, benches.length)) bench.restore()
  if (realRaf === undefined) delete (globalThis as { requestAnimationFrame?: unknown }).requestAnimationFrame
  else (globalThis as { requestAnimationFrame?: unknown }).requestAnimationFrame = realRaf
})

const PANEL = 'Task Group Panel'
// Spec: T-328, FR-098
// Why: g1 and g5 are top level; g1 > g2 > g3 > g3a; g4 is a leaf child of g1.
const TREE: readonly { readonly id: string; readonly parentId: string | null }[] = [
  { id: 'g1', parentId: null },
  { id: 'g2', parentId: 'g1' },
  { id: 'g3', parentId: 'g2' },
  { id: 'g3a', parentId: 'g3' },
  { id: 'g4', parentId: 'g1' },
  { id: 'g5', parentId: null },
]

function benchOf(modes: Modes, settings: Record<string, unknown> = {}): ShellBench {
  const rows = TREE.map((row) => ({ ...row, ...(modes[row.id] === undefined ? {} : { showMode: modes[row.id] }) }))
  const bench = shell(taskGroupDocument(rows, { verticalZoom: { ratio: 1, automaticallyShownDepth: 5 }, ...settings }))
  benches.push(bench)
  return bench
}

const pinnedOn = (modes: Modes, pinned: readonly string[] = ['g3']): ShellBench => benchOf(modes, { pinnedTaskGroupIds: [...pinned] })

// Why: an absent showMode is automatic (AT-153).
const modesOf = (bench: ShellBench): Record<string, ShowMode> =>
  Object.fromEntries((bench.groups() ?? []).map((g: any) => [g.id, (g.showMode ?? 'automatic') as ShowMode]))
const filled = (modes: Modes): Record<string, ShowMode> => Object.fromEntries(TREE.map((r) => [r.id, modes[r.id] ?? 'automatic']))
// Why: a pinned task group is drawn in the pinned titles (FR-098), the rest in the titles.
const onScreenIds = (bench: ShellBench): readonly string[] =>
  [...(bench.last().taskGroupPanel?.pinnedTitles ?? []), ...(bench.last().taskGroupPanel?.titles ?? [])].map((t) => t.taskGroupId)
const titleOf = (bench: ShellBench, id: string) => {
  const found = (bench.last().taskGroupPanel?.titles ?? []).find((t) => t.taskGroupId === id)
  if (found === undefined) throw new Error(`premise: ${id} is drawn`)
  return found
}
const undo = (bench: ShellBench): void => bench.send(keyOf('Z', { isCtrlPressed: true }))

describe('IMPS-778 (CR-862): a press on a pinned task group drawn under a hide first opens the way, in the same undo step', () => {
  it('IMPS-778 premise: the pinned g3 is drawn although its ancestor g1 is hidden, and g2 is not', () => {
    const bench = pinnedOn({ g1: 'hidden' })
    expect(onScreenIds(bench)).toContain('g3')
    expect(onScreenIds(bench)).not.toContain('g2')
  })

  it('IMPS-778 / HF-13: IC-90 on the pinned g3 turns the hidden ancestor g1 to automatic and makes g3a shown', () => {
    const bench = pinnedOn({ g1: 'hidden' })
    bench.press(PANEL, 'IC-90', 'g3')
    expect(modesOf(bench)).toEqual(filled({ g3a: 'shown' }))
  })

  it('IMPS-778 / HF-2: IC-58 on the pinned g3 turns the hidden ancestor g2 to automatic and makes every task group below shown', () => {
    const bench = pinnedOn({ g2: 'hidden' })
    bench.press(PANEL, 'IC-58', 'g3')
    expect(modesOf(bench)).toEqual(filled({ g3a: 'shown' }))
  })

  it('IMPS-778: IC-90 on a pinned g3 that is itself hidden turns g3 to automatic and makes g3a shown', () => {
    const bench = pinnedOn({ g3: 'hidden' })
    bench.press(PANEL, 'IC-90', 'g3')
    expect(modesOf(bench)).toEqual(filled({ g3a: 'shown' }))
  })

  it('IMPS-778 / HF-14: IC-91 on the pinned g3 turns the hidden ancestor g1 to automatic and the new child of g3 is shown', () => {
    const bench = pinnedOn({ g1: 'hidden' })
    bench.press(PANEL, 'IC-91', 'g3')
    const groups = bench.groups() ?? []
    const added = groups.filter((g: any) => !TREE.some((r) => r.id === g.id))
    expect(added).toHaveLength(1)
    expect(added[0].parentTaskGroupId).toBe('g3')
    expect(added[0].showMode).toBe('shown')
    expect(Object.fromEntries(Object.entries(modesOf(bench)).filter(([id]) => id !== added[0].id))).toEqual(filled({}))
  })

  it('IMPS-778 / FR-031: one undo after IC-90 on the pinned g3 brings back the hidden ancestor and g3a together', () => {
    const bench = pinnedOn({ g1: 'hidden' })
    bench.press(PANEL, 'IC-90', 'g3')
    undo(bench)
    expect(modesOf(bench)).toEqual(filled({ g1: 'hidden' }))
  })

  it('T-328 / HF-3: IC-59 on the pinned g3 under a hidden g1 writes g3 and g3a hidden and leaves g1 hidden', () => {
    const bench = pinnedOn({ g1: 'hidden' })
    bench.press(PANEL, 'IC-59', 'g3')
    expect(modesOf(bench)).toEqual(filled({ g1: 'hidden', g3: 'hidden', g3a: 'hidden' }))
  })
})

describe('T-329: the ancestor wins -- a shown task group under a hide is not drawn, and its stored value is kept', () => {
  for (const ancestor of ['hidden', 'hiddenUntilZoomIn'] as const) {
    it(`T-329: g2 shown under a ${ancestor} g1 is not drawn, and reading the document keeps g2 shown`, () => {
      const bench = benchOf({ g1: ancestor, g2: 'shown' })
      expect(onScreenIds(bench)).not.toContain('g2')
      bench.send(keyOf('Shift'))
      expect(modesOf(bench)).toEqual(filled({ g1: ancestor, g2: 'shown' }))
    })
  }

  it('T-329 / FR-098: the same g2 pinned is drawn, and its stored value is still shown', () => {
    const bench = pinnedOn({ g1: 'hidden', g2: 'shown' }, ['g2'])
    expect(onScreenIds(bench)).toContain('g2')
    expect(modesOf(bench)).toEqual(filled({ g1: 'hidden', g2: 'shown' }))
  })
})

describe('S-629: a stored automaticallyShownDepth is drawn as stored, and opening is no edit', () => {
  const apiOn = (bench: ShellBench): AgentApi =>
    installAgentApi({
      ...bench.loop.agentApiSeams(),
      writerName: 'cr-851 show mode tester 2',
      '$schema': TEMPLATE['$schema'],
      schemaVersion: TEMPLATE.grsJsonVersion,
    } as never)

  it('S-629: depth 1 at ratio 1 draws the top-level task groups only', () => {
    const bench = benchOf({}, { verticalZoom: { ratio: 1, automaticallyShownDepth: 1 } })
    expect([...onScreenIds(bench)].sort()).toEqual(['g1', 'g5'])
  })

  it('S-629: depth 2 at ratio 1 draws the top level and their children', () => {
    const bench = benchOf({}, { verticalZoom: { ratio: 1, automaticallyShownDepth: 2 } })
    expect([...onScreenIds(bench)].sort()).toEqual(['g1', 'g2', 'g4', 'g5'])
  })

  it('S-629: the stored ratio and depth stand after the open, and the open stacks no undo step (AV-4 historyEmpty)', () => {
    const bench = benchOf({}, { verticalZoom: { ratio: 1.5, automaticallyShownDepth: 2 } })
    expect((bench.loop.document().documentSettings as any).verticalZoom).toEqual({ ratio: 1.5, automaticallyShownDepth: 2 })
    const api = apiOn(bench)
    const undone = api.undoEdit(api.readStamp())
    expect(undone.isAccepted).toBe(false)
    if (!undone.isAccepted) expect(undone.refusal.reason).toBe('historyEmpty')
  })
})

describe('HF-18: the folded count and the left band of a task group a person folded below', () => {
  it('HF-18: g1 whose child g2 is hidden counts g2 and everything under it (3) and draws the left band', () => {
    const bench = benchOf({ g2: 'hidden' })
    const title = titleOf(bench, 'g1')
    expect(title.foldedTaskGroupCount).toBe(3)
    expect(title.hasPersonHiddenTaskGroupBelow).toBe(true)
  })

  it('HF-18: a pinned g3 drawn under that hide is not counted (2)', () => {
    const bench = pinnedOn({ g2: 'hidden' })
    expect(titleOf(bench, 'g1').foldedTaskGroupCount).toBe(2)
  })

  it('HF-18: a task group with nothing folded below shows no count and no band', () => {
    const bench = benchOf({})
    const title = titleOf(bench, 'g1')
    expect(title.foldedTaskGroupCount ?? 0).toBe(0)
    expect(title.hasPersonHiddenTaskGroupBelow ?? false).toBe(false)
  })
})

describe('HF-15 / T-328 taskGroupDropped: a drop under another parent makes the dropped task group shown', () => {
  const PAST = S_208 + 3
  // Why: P > P1 > P1a (hidden, so not drawn) and P > P2 (shown); Q is a top-level leaf below them.
  const DROP_TREE: readonly TaskGroupSeed[] = [
    { id: 'P', parentId: null },
    { id: 'P1', parentId: 'P' },
    { id: 'P1a', parentId: 'P1', showMode: 'hidden' },
    { id: 'P2', parentId: 'P', showMode: 'shown' },
    { id: 'Q', parentId: null },
  ]
  const built = (): DragShell =>
    dragShell(taskGroupDocument(DROP_TREE, { verticalZoom: { ratio: 1, automaticallyShownDepth: 5 } }) as unknown as Document)
  const rowsOf = (shellOf: DragShell): Record<string, { parent: string | null; mode: string }> =>
    Object.fromEntries(
      ((shellOf.loop.document().scheduleData.taskGroups ?? []) as any[]).map((g) => [
        g.id,
        { parent: g.parentTaskGroupId ?? null, mode: g.showMode ?? 'automatic' },
      ]),
    )
  const dragTo = (shellOf: DragShell, id: string, y: number): void => {
    const home = shellOf.stripPoint(id)
    shellOf.press(id)
    shellOf.move(home.x + 2, home.y + PAST)
    shellOf.move(home.x + 2, y)
    shellOf.release(home.x + 2, y)
  }

  it('HF-15: P1 dropped below Q leaves P; P1 becomes shown, P1a under it and its sibling P2 keep their values', () => {
    const shellOf = built()
    dragTo(shellOf, 'P1', shellOf.stripPoint('Q').y + 2)
    const rows = rowsOf(shellOf)
    expect(rows['P1']?.parent, 'premise: the drop changed the parent').not.toBe('P')
    expect(rows['P1']?.mode).toBe('shown')
    expect(rows['P1a']).toEqual({ parent: 'P1', mode: 'hidden' })
    expect(rows['P2']?.mode).toBe('shown')
    expect(rows['P']?.mode).toBe('automatic')
  })

  it('HF-15: Q dropped above P only reorders the top level, and no show mode is written', () => {
    const shellOf = built()
    const before = rowsOf(shellOf)
    const order = (): string[] =>
      ((shellOf.loop.document().scheduleData.taskGroups ?? []) as any[])
        .filter((g) => g.parentTaskGroupId === undefined)
        .sort((a, b) => (a.siblingIndex ?? 0) - (b.siblingIndex ?? 0))
        .map((g) => g.id)
    dragTo(shellOf, 'Q', shellOf.stripPoint('P').y - 2)
    expect(order(), 'premise: the drop reordered the top level').toEqual(['Q', 'P'])
    expect(rowsOf(shellOf)).toEqual(before)
  })
})

// Spec: SCN-330, CM-15, IMPS-1663
// Why: CR-949 keeps CM-15 (and its RememberedActual) on the screen only; the AI sets progress with setTaskProgressStatus.
describe('SCN-330 / CM-15: the AI is offered no screen-only progress command', () => {
  const COMMANDS_SCHEMA = JSON.parse(
    readRepoFile(join(process.cwd(), 'docs', 'spec', '_source', 'grs-commands.schema.json'), 'utf8'),
  ) as { readonly $defs?: Record<string, unknown>; readonly oneOf?: readonly { readonly $ref?: string }[] }
  const validate = new Ajv2020({ allErrors: true, strict: false, logger: false }).compile(COMMANDS_SCHEMA)
  const defNames = Object.keys(COMMANDS_SCHEMA.$defs ?? {})
  const oneOfNames = (COMMANDS_SCHEMA.oneOf ?? []).map((one) => (one.$ref ?? '').replace('#/$defs/', ''))

  it('SCN-330: $defs holds setTaskProgressStatus, and neither $defs nor oneOf holds beginTaskActual or switchTaskToNextProgressStatus', () => {
    expect(defNames).toContain('setTaskProgressStatus')
    for (const screenOnly of ['beginTaskActual', 'switchTaskToNextProgressStatus']) {
      expect(defNames, screenOnly).not.toContain(screenOnly)
      expect(oneOfNames, screenOnly).not.toContain(screenOnly)
    }
  })

  it('CM-15: switchTaskToNextProgressStatus with a remembered actual is not a command of the AI schema', () => {
    const command = { type: 'switchTaskToNextProgressStatus', taskUid: 1, actualToRestore: { actualStart: '2026-04-07T08:00:00' } }
    expect(validate(command)).toBe(false)
  })

  it('CM-15: applyCommands refuses that command as malformedRequest', () => {
    const bench = benchOf({})
    const api = installAgentApi({
      ...bench.loop.agentApiSeams(),
      writerName: 'cr-851 show mode tester 2',
      '$schema': TEMPLATE['$schema'],
      schemaVersion: TEMPLATE.grsJsonVersion,
    } as never)
    const outcome = api.applyCommands({
      expectedStamp: api.readStamp(),
      commands: [{ type: 'switchTaskToNextProgressStatus', taskUid: 1, actualToRestore: { actualStart: '2026-04-07T08:00:00' } }] as never,
    })
    expect(outcome.isAccepted).toBe(false)
    if (!outcome.isAccepted) expect(outcome.refusal.reason).toBe('malformedRequest')
  })
})

describe('JDG-3664: the root holds no show mode, so no level-zero tree state is offered', () => {
  it('the frozen beta schema has no levelZeroTreeState', () => {
    // Why: retired by JDG-3664 (CR-851): the level-zero row left table T-203, so no retired mark is left to read.
    const beta = readRepoFile(join(process.cwd(), 'studies', '76-grs-json-beta-shape', 'terms', 'grs-json-beta.schema.json'), 'utf8')
    expect(beta).not.toContain('levelZeroTreeState')
  })

  it('the properties panel fields never carry the retired level-zero row', () => {
    const bench = benchOf({})
    const fields = bench.last().propertiesPanel?.fields ?? []
    const retired = new Set(readRepoFile(join(process.cwd(), '.claude', 'skills', 'spec-graph-check', 'retired.py'), 'utf8').match(/'[A-Z]+-\d+[a-z]?'/g)?.map((one) => one.slice(1, -1)))
    expect(fields.map((field) => field.row).filter((row) => retired.has(row))).toEqual([])
  })
})
