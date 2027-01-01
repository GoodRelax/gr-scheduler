// File: cr-980-fix-bundle-hold.test: CR-980: the fix bundle is applied by the write path alone, a refusal names its row, and the log reads the history once (IMPS-650, IMPS-652, RW-16).

import { describe, expect, it, vi } from 'vitest'
import { emptyHistory, historyWithStep, type EditHistory } from '../../src/entity/document-model/edit-history/edit-history'
import type { FixProposalRow } from '../../src/entity/document-model/schedule/schedule'
import { delayFixBundleHoldOf } from '../../src/framework/single-html-shell/delay-diagnosis-report-window'
import type * as EditDocumentModule from '../../src/use-case/edit-document/edit-document'
import type { BatchRefusal, ChangeStep } from '../../src/use-case/apply-document-change/apply-document-change'
import { ONE_PARENT } from '../contract/cr-731-documents'

const edits = vi.hoisted(() => ({ count: 0 }))

vi.mock('../../src/use-case/edit-document/edit-document', async (importOriginal) => {
  const actual = await importOriginal<typeof EditDocumentModule>()
  return {
    ...actual,
    editDocument: (...args: Parameters<typeof actual.editDocument>) => {
      edits.count += 1
      return actual.editDocument(...args)
    },
  }
})

const FRAME = {} as never
const LIMITS = { maxSteps: 50, maxTotalSizeBytes: 1_000_000 }

const rowOf = (key: string, applyIndex: number, commandCount: number): FixProposalRow =>
  ({
    key, applyIndex, taskUid: applyIndex, taskName: key, findingReason: 'selfDependency', propertyField: null,
    before: { type: 'empty' }, after: { type: 'empty' }, causedBy: null, isChecked: true, isCheckable: true, chosenChoiceKey: null,
    commands: Array.from({ length: commandCount }, () => ({ type: 'deleteDependency', predecessorUid: 1, successorUid: 1 })),
  }) as unknown as FixProposalRow

/** @purity non-pure */
function holdOver(refusals: readonly BatchRefusal[] | null = null) {
  const made = ONE_PARENT()
  let held = { document: made, history: emptyHistory() as EditHistory<ChangeStep> }
  const readHeld = vi.fn(() => held)
  /** @purity non-pure */
  const writeDocument = vi.fn(() => {
    if (refusals !== null) return refusals
    const step = { document: held.document, commands: ['deleteDependency'], editedBy: 'user' }
    held = { document: { ...held.document }, history: historyWithStep(held.history, step, 1, LIMITS) }
    return null
  })
  const hold = delayFixBundleHoldOf({ readHeld, writeDocument } as never, 'user')
  return { hold, made, readHeld, writeDocument, now: () => held.document, clearHistory: () => void (held = { ...held, history: emptyHistory() }) }
}

// Spec: IMPS-649, IMPS-650, RW-17
describe('the write path alone applies a bundle', () => {
  it('a bundle that lands is written once and its commands are not tried beforehand', () => {
    const { hold, made, writeDocument } = holdOver()
    edits.count = 0
    hold.applyCheckedFixes({ rows: [rowOf('a', 0, 1), rowOf('b', 1, 2)], checks: [], madeOf: made }, FRAME)
    expect(writeDocument).toHaveBeenCalledTimes(1)
    expect(edits.count).toBe(0)
    expect(hold.readDelayFixTelling()).toEqual({ kind: 'fixed', count: 2 })
  })

  it.each([[0, 'b'], [1, 'b'], [2, 'a']] as const)('the refused command %i is told as row %s, in the order the rows apply', (commandIndex, key) => {
    const { hold, made } = holdOver([{ rule: 'FR-009', at: '/', what: 'refused', commandIndex } as unknown as BatchRefusal])
    hold.applyCheckedFixes({ rows: [rowOf('a', 1, 1), rowOf('b', 0, 2)], checks: [], madeOf: made }, FRAME)
    expect(hold.readDelayFixTelling()).toMatchObject({ kind: 'refused', row: { key }, reason: 'RS-10' })
    expect(hold.readDelayFixLog()).toEqual([])
  })
})

// Spec: RW-16, IMPS-652
describe('the log of the applied bundles', () => {
  it('reads the held document once, however many bundles it holds', () => {
    const { hold, readHeld, now } = holdOver()
    for (const key of ['a', 'b', 'c']) hold.applyCheckedFixes({ rows: [rowOf(key, 0, 1)], checks: [], madeOf: now() }, FRAME)
    readHeld.mockClear()
    expect(hold.readDelayFixLog().map((one) => one.taskName)).toEqual(['a', 'b', 'c'])
    expect(readHeld).toHaveBeenCalledTimes(1)
  })

  it('keeps only the bundles an undo or a redo can still reach', () => {
    const { hold, clearHistory, now } = holdOver()
    hold.applyCheckedFixes({ rows: [rowOf('a', 0, 1)], checks: [], madeOf: now() }, FRAME)
    clearHistory()
    hold.applyCheckedFixes({ rows: [rowOf('b', 0, 1)], checks: [], madeOf: now() }, FRAME)
    expect(hold.readDelayFixLog().map((one) => one.taskName)).toEqual(['b'])
  })
})
