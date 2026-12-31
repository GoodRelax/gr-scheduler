// File: cr-949-limitations-and-the-baseline-choice.test: the answer to U-72 / U-73 (OP-24) and the MSPDI Baseline question of an open (OP-4, QN-22, QN-23, RS-122).

import { describe, expect, it, vi } from 'vitest'

import { answerLimitations, incomingWithBaselineChoice } from '../../src/framework/single-html-shell/document-file-flow'
import { areReferencesRemoved } from '../../src/framework/single-html-shell/outcome-notifications-and-questions'

type Sent = { readonly type: string; readonly [key: string]: unknown }
type Document = Parameters<typeof incomingWithBaselineChoice>[2]['incoming']

const FRAME = {} as never

/** @purity non-pure */
function answered(surfaceName: string | null, isProceeding: boolean): { readonly taken: boolean; readonly sent: readonly Sent[] } {
  const sent: Sent[] = []
  const hands = {
    readSession: () => ({ screen: { currentDialogDisplayState: surfaceName === null ? { kind: 'closed' } : { kind: 'open', surfaceName } } }),
    sendToSession: (event: Sent) => void sent.push(event),
  }
  return { taken: answerLimitations(hands as never, isProceeding, FRAME), sent }
}

/** @purity pure */
function documentWith(baselineCount: number): Document {
  const baselineTasks = Array.from({ length: baselineCount }, (_, at) => ({ uid: at + 1, start: '2026-03-02T08:00:00', finish: '2026-03-02T17:00:00' }))
  return { scheduleData: baselineCount === 0 ? { tasks: [] } : { tasks: [], baselineTasks } } as unknown as Document
}

/** @purity non-pure */
async function chosen(
  applying: { readonly format: 'mspdi' | 'grsJson'; readonly choice: 'replace' | 'merge' | 'baseline'; readonly incoming: Document },
  answer: boolean,
  heldBaselineCount = 0,
): Promise<{ readonly result: Document | null; readonly asked: readonly string[]; readonly raised: readonly string[] }> {
  const asked: string[] = []
  const raised: string[] = []
  const hands = {
    raiseNotification: (reason: string) => void raised.push(reason),
    readHeld: () => ({ document: documentWith(heldBaselineCount) }),
  }
  const flow = {
    askWhetherToTakeMspdiBaseline: async (question: string) => {
      asked.push(question)
      return answer
    },
  }
  const result = await incomingWithBaselineChoice(hands as never, flow as never, applying as never)
  return { result, asked, raised }
}

// Spec: IMPS-2320, QN-30
/** @purity non-pure */
describe('areReferencesRemoved', () => {
  type Ask = Parameters<typeof areReferencesRemoved>[0]['askWhetherToRemoveMissingReferences']
  const predecessorUid = 99
  const parentUid = 7

  /** @purity non-pure */
  it('continues without asking when neither list has a reference', async () => {
    const askWhetherToRemoveMissingReferences = vi.fn<Ask>().mockResolvedValue(false)
    const flow = { askWhetherToRemoveMissingReferences }
    expect(await areReferencesRemoved(flow, {})).toBe(true)
    expect(await areReferencesRemoved(flow, {
      skippedPredecessorLinks: [],
      removedParentReferences: [],
    })).toBe(true)
    expect(askWhetherToRemoveMissingReferences).not.toHaveBeenCalled()
  })

  /** @purity non-pure */
  it.each([true, false])('asks once for all references and returns the answer %s', async (isProceeding) => {
    const askWhetherToRemoveMissingReferences = vi.fn<Ask>().mockResolvedValue(isProceeding)
    const reading = {
      skippedPredecessorLinks: [{ successorName: 'Inspection', predecessorUid }],
      removedParentReferences: [
        { childName: 'Design', parentUid },
        { childName: null, parentUid: null },
      ],
    }
    const result = await areReferencesRemoved({ askWhetherToRemoveMissingReferences }, reading)
    expect(result).toBe(isProceeding)
    expect(askWhetherToRemoveMissingReferences.mock.calls).toEqual([[
      [
        { name: 'Inspection', isShownOnAnotherTaskGroup: false, reference: { kind: 'predecessor', uid: predecessorUid } },
        { name: 'Design', isShownOnAnotherTaskGroup: false, reference: { kind: 'parent', uid: parentUid } },
        { name: null, isShownOnAnotherTaskGroup: false, reference: { kind: 'parent', uid: null } },
      ],
    ]])
  })

  /** @purity non-pure */
  it('asks about a predecessor even when the parent list is absent', async () => {
    const askWhetherToRemoveMissingReferences = vi.fn<Ask>().mockResolvedValue(false)
    const result = await areReferencesRemoved({ askWhetherToRemoveMissingReferences }, {
      skippedPredecessorLinks: [{ successorName: null, predecessorUid }],
    })
    expect(result).toBe(false)
    expect(askWhetherToRemoveMissingReferences.mock.calls).toEqual([[
      [{ name: null, isShownOnAnotherTaskGroup: false, reference: { kind: 'predecessor', uid: predecessorUid } }],
    ]])
  })

  /** @purity non-pure */
  it('asks about a parent even when the predecessor list is absent', async () => {
    const askWhetherToRemoveMissingReferences = vi.fn<Ask>().mockResolvedValue(true)
    const result = await areReferencesRemoved({ askWhetherToRemoveMissingReferences }, {
      removedParentReferences: [{ childName: 'Design', parentUid }],
    })
    expect(result).toBe(true)
    expect(askWhetherToRemoveMissingReferences.mock.calls).toEqual([[
      [{ name: 'Design', isShownOnAnotherTaskGroup: false, reference: { kind: 'parent', uid: parentUid } }],
    ]])
  })
})

// Spec: OP-24, IMPS-1033, T-290
describe('answerLimitations -- OK goes on and Cancel closes U-72 / U-73', () => {
  it('OK answers the surface, then accepts the limitations', () => {
    const { taken, sent } = answered('U-72', true)
    expect(taken).toBe(true)
    expect(sent.map((one) => one.type)).toEqual(['flowSurfaceAnswered', 'limitationsAccepted'])
    expect(sent[0]?.['surfaceName']).toBe('U-72')
  })

  it('Cancel closes the surface and accepts nothing', () => {
    const { taken, sent } = answered('U-73', false)
    expect(taken).toBe(true)
    expect(sent).toEqual([{ type: 'surfaceCloseAsked', target: 'surface' }])
  })

  it('another surface, or none, is not answered here', () => {
    expect(answered('U-56', true)).toEqual({ taken: false, sent: [] })
    expect(answered(null, true)).toEqual({ taken: false, sent: [] })
  })
})

// Spec: OP-4, OP-9, QN-22, QN-23, RS-122
describe('incomingWithBaselineChoice -- the MSPDI Baseline question of an open', () => {
  it('a GRS JSON is taken as it is, with no question', async () => {
    const incoming = documentWith(2)
    const { result, asked } = await chosen({ format: 'grsJson', choice: 'replace', incoming }, true)
    expect(result).toBe(incoming)
    expect(asked).toEqual([])
  })

  it('a replace of an MSPDI with no Baseline 0 asks nothing', async () => {
    const incoming = documentWith(0)
    const { result, asked } = await chosen({ format: 'mspdi', choice: 'replace', incoming }, true)
    expect(result).toBe(incoming)
    expect(asked).toEqual([])
  })

  it('a merge of an MSPDI with Baseline 0 asks QN-22; Yes keeps the Baseline', async () => {
    const incoming = documentWith(2)
    const { result, asked } = await chosen({ format: 'mspdi', choice: 'merge', incoming }, true)
    expect(asked).toEqual(['QN-22'])
    expect(result).toBe(incoming)
  })

  it('No to QN-22 takes the plan without the Baseline', async () => {
    const { result } = await chosen({ format: 'mspdi', choice: 'replace', incoming: documentWith(2) }, false)
    expect(result?.scheduleData.baselineTasks).toBeUndefined()
  })

  it('an overlay of an MSPDI with no Baseline 0 tells RS-122 and applies nothing', async () => {
    const { result, asked, raised } = await chosen({ format: 'mspdi', choice: 'baseline', incoming: documentWith(0) }, true)
    expect(result).toBeNull()
    expect(asked).toEqual([])
    expect(raised).toEqual(['RS-122'])
  })

  it('an overlay over a document with no Baseline asks nothing', async () => {
    const incoming = documentWith(2)
    const { result, asked } = await chosen({ format: 'mspdi', choice: 'baseline', incoming }, true)
    expect(result).toBe(incoming)
    expect(asked).toEqual([])
  })

  it('an overlay over a held Baseline asks QN-23; No applies nothing', async () => {
    const yes = await chosen({ format: 'mspdi', choice: 'baseline', incoming: documentWith(2) }, true, 1)
    expect(yes.asked).toEqual(['QN-23'])
    expect(yes.result).not.toBeNull()
    const no = await chosen({ format: 'mspdi', choice: 'baseline', incoming: documentWith(2) }, false, 1)
    expect(no.result).toBeNull()
  })
})
