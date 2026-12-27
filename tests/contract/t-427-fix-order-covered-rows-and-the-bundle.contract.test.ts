// File: t-427-fix-order-covered-rows-and-the-bundle.contract.test: T-427 spec-only cases: the order machine fixes are applied in, rows a former fix already mended, the default order of the proposals, the all-or-nothing bundle, and AM-32 issuing without a save

import { describe, expect, it } from 'vitest'

import { installAgentApi } from '../../src/adapter/agent-api-endpoint/agent-api-endpoint'
import type { Document } from '../../src/entity/document-model/document/document'
import {
  delayFixProposalCells,
  delayFixProposalRows,
  delayFixRowsInOrder,
  type DelayFixWords,
} from '../../src/entity/document-model/schedule/delay-diagnosis-report-table'
import type { FixProposalRow } from '../../src/entity/document-model/schedule/delay-fixes'
import { FINISHED_CHILDREN, ONE_PARENT, READ_ONLY_PARENT } from './cr-731-documents'
import {
  FINISH_OF,
  FS,
  START_OF,
  TEMPLATE,
  WORDS,
  commandsOf,
  documentOf,
  heldOf,
  machineRows,
  planned,
  proposed,
  taskIn,
  written,
  type FixRow,
  type TaskSpec,
} from './cr-731-stage'
import { windowStage } from './cr-731-window-stage'

const span = (uid: number, from: string, to: string, extra: Partial<TaskSpec> = {}): TaskSpec => ({
  uid,
  start: START_OF(`2027-${from}`),
  finish: FINISH_OF(`2027-${to}`),
  ...extra,
})

const BEFORE_ALL = '2027-04-30T00:00:00'

// Why: task 5 depends on itself (VC-2, layer 1); parents 1 (depth 1) and 10 (depth 0) span less than their children (VC-11, layer 4).
const LAYERS = (): Document =>
  documentOf(
    [
      span(5, '05-03', '05-04', { after: [[5, FS]] }),
      span(10, '05-10', '05-21'),
      span(1, '05-10', '05-21', { parent: 10 }),
      span(2, '05-10', '05-14', { parent: 1 }),
      span(3, '05-17', '05-26', { parent: 1 }),
      span(4, '05-03', '05-12', { parent: 10 }),
    ],
    { statusDate: BEFORE_ALL },
  )

// Why: one row of each fix kind, two date rows with different starts and two with the same start, and a chain on parent 10.
const EVERY_KIND = (): Document =>
  documentOf(
    [
      span(5, '05-03', '05-04', { after: [[5, FS]] }),
      span(10, '05-10', '05-21'),
      span(1, '05-10', '05-21', { parent: 10 }),
      span(2, '05-10', '05-14', { parent: 1 }),
      span(3, '05-17', '05-26', { parent: 1 }),
      span(40, '06-01', '06-10'),
      span(41, '06-01', '06-10', { parent: 40 }),
      span(42, '06-01', '06-15', { parent: 41 }),
      span(7, '05-12', '05-14', { milestone: true }),
      span(63, '04-12', '04-16'),
      span(62, '04-05', '04-09'),
      span(69, '04-19', '04-20'),
      span(68, '04-19', '04-20'),
      span(30, '05-10', '05-10', { milestone: true }),
      span(31, '05-10', '05-14', { parent: 30 }),
    ],
    { statusDate: '2027-04-23T00:00:00' },
  )

const KIND_ORDER = ['automatic', 'choose', 'suggestedDate', 'byHand'] as const

const rowNamed = (rows: readonly FixRow[], findingReasonRow: string, taskUid: number): FixRow => {
  const found = rows.filter((one) => one.findingReasonRow === findingReasonRow && one.taskUid === taskUid)
  expect(found.length, `one ${findingReasonRow} row on task ${String(taskUid)}`).toBeGreaterThanOrEqual(1)
  return found[0] as FixRow
}

const applyOrderOf = (row: FixRow): number => row['applyOrder'] as number
const keyOf = (row: FixRow): string => row['key'] as string
const asRows = (rows: readonly FixRow[]): readonly FixProposalRow[] => rows as unknown as readonly FixProposalRow[]
const dayOf = (value: unknown): string => String(value).slice(0, 10)

describe('IMPS-671 -- machine fixes go by layer, then the deeper parent first', () => {
  // Spec: IMPS-671
  it('the layer-1 VC-2 fix goes before the layer-4 VC-11 fixes, though it sits on a shallower task', () => {
    const rows = proposed(LAYERS())
    const selfLink = rowNamed(rows, 'VC-2', 5)
    for (const parent of rows.filter((one) => one.findingReasonRow === 'VC-11')) {
      expect(applyOrderOf(selfLink)).toBeLessThan(applyOrderOf(parent))
    }
    expect((commandsOf(machineRows(rows))[0] as { type: string }).type).toBe('deleteDependency')
  })

  // Spec: IMPS-671
  it('in layer 4 the depth-1 parent goes before the depth-0 parent, so one pass sets the root from mended children', () => {
    const rows = proposed(LAYERS())
    const deep = rowNamed(rows, 'VC-11', 1)
    for (const root of rows.filter((one) => one.findingReasonRow === 'VC-11' && one.taskUid === 10)) {
      expect(applyOrderOf(deep)).toBeLessThan(applyOrderOf(root))
    }
    const after = written(heldOf(LAYERS()), commandsOf(machineRows(rows))).document
    expect(dayOf(taskIn(after, 10)['start'])).toBe('2027-05-03')
    expect(dayOf(taskIn(after, 10)['finish'])).toBe('2027-05-26')
  })
})

describe('IMPS-673 to IMPS-677 -- a finding the VC-10 fix already mended (VC-12 on the same parent)', () => {
  const covered = (rows: readonly FixRow[]): FixRow => {
    const mender = rowNamed(rows, 'VC-10', 1)
    const found = rows.filter((one) => one.findingReasonRow === 'VC-12' && one.causedBy === keyOf(mender))
    expect(found, 'one VC-12 row stands under the VC-10 row').toHaveLength(1)
    return found[0] as FixRow
  }

  // Spec: IMPS-673
  it('the mended VC-12 finding keeps a row of its own', () => {
    const rows = proposed(FINISHED_CHILDREN())
    expect(rows.filter((one) => one.findingReasonRow === 'VC-12').length).toBeGreaterThanOrEqual(1)
    expect(covered(rows).fixRow).toBe('FA-12')
  })

  // Spec: IMPS-674
  it('the table puts the mended row right under the VC-10 row that mended it', () => {
    const document = FINISHED_CHILDREN()
    const rows = proposed(document)
    const ordered = delayFixProposalRows([...asRows(rows)].reverse(), document.scheduleData).map((one) => one.key)
    expect(ordered.indexOf(keyOf(covered(rows)))).toBe(ordered.indexOf(keyOf(rowNamed(rows, 'VC-10', 1))) + 1)
  })

  // Spec: IMPS-675
  it('its check stays in, following the VC-10 row, and cannot be pressed', () => {
    const row = covered(proposed(FINISHED_CHILDREN()))
    expect(row['checked']).toBe(true)
    expect(row['isCheckable']).toBe(false)
  })

  // Spec: IMPS-676
  it('it carries no command: the bundle holds the VC-10 placement only', () => {
    const rows = proposed(FINISHED_CHILDREN())
    expect(covered(rows)['commands']).toEqual([])
    expect(commandsOf(machineRows(rows))).toEqual(rowNamed(rows, 'VC-10', 1)['commands'])
  })

  // Spec: IMPS-677
  it('unchecking the VC-10 row gives every VC-12 row its own fix again', () => {
    const before = proposed(FINISHED_CHILDREN())
    const unchecked = proposed(FINISHED_CHILDREN(), [{ key: keyOf(rowNamed(before, 'VC-10', 1)), checked: false, choice: null, date: null }])
    const own = unchecked.filter((one) => one.findingReasonRow === 'VC-12')
    expect(own.length).toBeGreaterThanOrEqual(1)
    for (const row of own) {
      expect(row.causedBy).toBeNull()
      expect(row['isCheckable']).toBe(true)
      expect((row['commands'] as readonly unknown[]).length).toBeGreaterThan(0)
    }
  })
})

describe('IMPS-682 / IMPS-683 / IMPS-684 -- the order of the proposals table', () => {
  const ordered = (): readonly FixProposalRow[] => {
    const document = EVERY_KIND()
    return delayFixProposalRows([...asRows(proposed(document))].reverse(), document.scheduleData)
  }

  // Spec: IMPS-682
  it('fix kind first: automatic, then choose, then date candidate, then by hand', () => {
    const kinds = ordered().map((one) => one.fixType)
    expect(new Set(kinds)).toEqual(new Set(KIND_ORDER))
    const ranks = kinds.map((one) => KIND_ORDER.indexOf(one))
    expect(ranks).toEqual([...ranks].sort((a, b) => a - b))
  })

  // Spec: IMPS-682
  it('among machine rows: the lower layer first, then the deeper parent', () => {
    const machine = ordered().filter((one) => one.fixType === 'automatic' && one.causedBy === null)
    expect(machine[0]?.findingReason).toBe('selfDependency')
    const depths = machine.filter((one) => one.findingReason === 'parentPlanDatesDifferFromChildren').map((one) => one.parentTaskDepth)
    expect(depths).toEqual([...depths].sort((a, b) => b - a))
  })

  // Spec: IMPS-682
  it('among date candidates of one viewpoint: the older start first, then the lower uid', () => {
    const uids = ordered().filter((one) => one.findingReason === 'actualStartMissing').map((one) => one.taskUid)
    expect(uids).toEqual([62, 63, 68, 69])
  })

  // Spec: IMPS-683
  it('the chain row on parent 10 stands right under the row that raised it, before the other depth-1 parent', () => {
    const rows = ordered()
    const chain = rows.findIndex((one) => one.taskUid === 10 && one.causedBy !== null)
    expect(chain, 'premise: parent 10 has a chain row').toBeGreaterThan(0)
    expect(rows[chain - 1]?.key).toBe(rows[chain]?.causedBy)
  })

  // Spec: IMPS-684
  it.each([
    ['uid ascending', (a: FixProposalRow, b: FixProposalRow) => a.taskUid - b.taskUid],
    ['uid descending', (a: FixProposalRow, b: FixProposalRow) => b.taskUid - a.taskUid],
  ])('sorted by %s, each chain row stays right under its origin', (_name, compare) => {
    const document = EVERY_KIND()
    const rows = delayFixRowsInOrder(asRows(proposed(document)), compare)
    const chains = rows.filter((one) => one.causedBy !== null && rows.some((other) => other.key === one.causedBy))
    expect(chains.length, 'premise: a chain row').toBeGreaterThan(0)
    for (const chain of chains) {
      const at = rows.indexOf(chain)
      const origin = rows.findIndex((one) => one.key === chain.causedBy)
      const between = rows.slice(origin + 1, at)
      expect(between.every((one) => one.causedBy !== null), `nothing but chain rows between ${chain.key} and its origin`).toBe(true)
    }
  })
})

describe('IMPS-670 -- the after cell of a row on a task its edit group does not accept reads the reason', () => {
  const READ_ONLY_REASON = 'reason: read only'
  const words: DelayFixWords = {
    empty: '(blank)',
    suggested: 'candidate',
    choosePlaceholder: 'choose',
    openPropertyRowHint: 'open',
    cascadePrefix: '> ',
    readOnlyReason: READ_ONLY_REASON,
    fixKindOf: (kind) => kind,
    findingOf: (row) => row.findingReason,
    columnOf: (column) => column,
    choiceOf: (choice) => choice.action,
    taskNameOf: (uid) => `Task ${String(uid)}`,
    taskTypeWordOf: () => 'task',
    linkTypeOf: (linkType) => String(linkType),
    fixedByOf: (writer) => writer.type,
  }
  const COLUMNS = (WORDS['delayFixColumns'] as readonly { specTableRowId: string }[]).map((one) => one.specTableRowId)

  // Spec: IMPS-670
  it('the read-only VC-11 row writes the reason under FM-8, a row of a writable task writes its date', () => {
    const proposalColumns = COLUMNS.filter((one) => one !== 'FM-2' && one !== 'FM-10')
    const at = proposalColumns.indexOf('FM-8')
    const readOnly = asRows(proposed(READ_ONLY_PARENT())).find((one) => one.refusalReason !== null)
    expect(readOnly, 'premise: a refused row').toBeDefined()
    expect(delayFixProposalCells(readOnly!, words, COLUMNS)[at]).toBe(READ_ONLY_REASON)
    const open = asRows(proposed(ONE_PARENT()))[0]!
    expect(delayFixProposalCells(open, words, COLUMNS)[at]).not.toBe(READ_ONLY_REASON)
  })
})

describe('IMPS-649 -- a bundle with one refused command applies none of it', () => {
  // Spec: IMPS-649
  it('the LAYERS bundle on a document without parent 1: the self link stays and no document comes out', () => {
    const bundle = commandsOf(machineRows(proposed(LAYERS())))
    expect(bundle.length, 'premise: the self-link delete and the parent edits').toBeGreaterThanOrEqual(2)
    const target = documentOf([span(5, '05-03', '05-04', { after: [[5, FS]] })], { statusDate: BEFORE_ALL })
    const plan = planned(heldOf(target), bundle) as unknown as { ok: boolean; document?: unknown }
    expect(plan.ok).toBe(false)
    expect(plan.document).toBeUndefined()
    expect((taskIn(target, 5)['predecessorLinks'] as unknown[]).length).toBe(1)
  })
})

describe('IMPS-660 -- AM-32 lands the bundle without saving first', () => {
  // Spec: IMPS-660
  it('the recommended rows land through the Agent API of the shell: no file is written and the edit stays unsaved', async () => {
    const stage = await windowStage(ONE_PARENT())
    await stage.press('IC-107')
    const api = installAgentApi({
      ...stage.loop.agentApiSeams(),
      writerName: 't-427-agent',
      schemaVersion: String(TEMPLATE['grsJsonVersion']),
    } as never)
    const outcome = api.applyFixProposals(api.readStamp(), [])
    expect(outcome.isAccepted).toBe(true)
    expect(dayOf(taskIn(stage.loop.document(), 1)['finish'])).toBe('2027-05-26')
    expect(stage.written).toEqual([])
    expect(stage.loop.hasUnsavedEdits()).toBe(true)
  })
})
