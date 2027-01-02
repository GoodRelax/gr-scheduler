// File: scn-7-a-move-past-the-depth-cap-from-another-entrance-is-refused.contract.test: SCN-7 (UC-002.RJ1): a task group move that comes from an entrance other than the panel grab and would pass the depth cap is refused, told and leaves the document as it was (HM-3a, FR-004, FR-005, FR-076 NT-1).

import { describe, expect, it } from 'vitest'

import { installAgentApi } from '../../src/adapter/agent-api-endpoint/agent-api-endpoint'
import { documentFromJson, jsonFromDocument } from '../../src/adapter/document-codec/document-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import { grsJsonFileOf, heldDocumentOf } from '../fixtures/grs-json-file-document'
import { S_125 } from './cr-774-stage'
import { BUILT_VERSION } from './cr-731-stage'
import { oneTaskGroupDocument, shellStage } from './cr-610-file-flow-stage'

// Why: a uuid per task group, read by its name, so the tree below is written as it is drawn.
const idOf = (name: string): string => `5c070000-0000-4000-8000-${[...name].map((one) => one.charCodeAt(0).toString(16)).join('').padStart(12, '0')}`
const A = idOf('A')
const B = idOf('B')

// Why: SCN-7's Given -- A holds three levels counting itself (A > A1 > A2), and B stands at the third level (P > P1 > B).
const TREE: readonly (readonly [string, string | null])[] = [
  ['P', null],
  ['P1', 'P'],
  ['B', 'P1'],
  ['A', null],
  ['A1', 'A'],
  ['A2', 'A1'],
]

function scenarioDocument(): Document {
  const base = heldDocumentOf(JSON.parse(jsonFromDocument(oneTaskGroupDocument('SCN-7', idOf('A2'), 1)))) as Record<string, any>
  base['scheduleData'].taskGroups = TREE.map(([name, parent]) => ({
    id: idOf(name),
    name,
    siblingIndex: TREE.filter(([other, otherParent]) => otherParent === parent && TREE.findIndex(([one]) => one === other) < TREE.findIndex(([one]) => one === name)).length,
    showMode: 'automatic',
    ...(parent === null ? {} : { parentTaskGroupId: idOf(parent) }),
  }))
  const read = documentFromJson(JSON.stringify(grsJsonFileOf(base)))
  if (!read.ok) throw new Error(`the SCN-7 document is not GRS JSON: ${JSON.stringify(read.faults)}`)
  return read.document
}

const depthOf = (document: Document, id: string): number => {
  const groups = document.scheduleData.taskGroups ?? []
  let depth = 1
  for (let at = groups.find((one) => one.id === id); at?.parentTaskGroupId !== undefined; at = groups.find((one) => one.id === at?.parentTaskGroupId)) depth += 1
  return depth
}

const levelsBelow = (document: Document, id: string): number => {
  const children = (document.scheduleData.taskGroups ?? []).filter((one) => one.parentTaskGroupId === id)
  return 1 + Math.max(0, ...children.map((one) => levelsBelow(document, one.id)))
}

// Spec: SCN-7, HM-3a, FR-004, FR-005, FR-076, NT-1, S-125, AV-22
describe('SCN-7 -- GRS does not take a move past the depth cap from another entrance than the grab @UC-002.RJ1', () => {
  it('premise: A is three levels deep counting itself, B stands at the third level, and the cap S-125 is 5', () => {
    const document = scenarioDocument()
    expect(levelsBelow(document, A)).toBe(3)
    expect(depthOf(document, B)).toBe(3)
    expect(S_125).toBe(5)
    expect(depthOf(document, B) + levelsBelow(document, A), 'A under B would reach past the cap').toBeGreaterThan(S_125)
  })

  it('A moved under B through the Agent API is refused, the refusal says the tree would be too deep in words, and the document does not change', async () => {
    const built = await shellStage({ document: scenarioDocument() })
    const before = jsonFromDocument(built.loop.document())
    const api = installAgentApi({ ...built.loop.agentApiSeams(), writerName: 'scn-7', schemaVersion: BUILT_VERSION } as never)
    const outcome = api.applyCommands({
      expectedStamp: api.readStamp(),
      commands: [{ type: 'moveTaskGroup', taskGroupId: A, parentTaskGroupId: B, siblingIndex: 0 }] as never,
    }) as unknown as { readonly isAccepted: boolean; readonly refusal?: { readonly commandRefusals?: readonly { readonly reason: string; readonly message: string }[] } }
    await built.repaint()
    expect(outcome.isAccepted, 'HM-3a: the move is not taken').toBe(false)
    const refusals = outcome.refusal?.commandRefusals ?? []
    expect(refusals.map((one) => one.reason), 'NT-1: the refusal names why -- the tree would pass the depth cap').toEqual(['taskGroupTreeTooDeep'])
    expect(refusals[0]?.message.length ?? 0, 'NT-1: the reason is told in words').toBeGreaterThan(0)
    expect(jsonFromDocument(built.loop.document()), 'the document does not change').toBe(before)
  })

  it('control: A moved under P1 (B\'s parent, one level higher) is taken, so the refusal above is the cap and not the move itself', async () => {
    const built = await shellStage({ document: scenarioDocument() })
    const api = installAgentApi({ ...built.loop.agentApiSeams(), writerName: 'scn-7', schemaVersion: BUILT_VERSION } as never)
    const outcome = api.applyCommands({
      expectedStamp: api.readStamp(),
      commands: [{ type: 'moveTaskGroup', taskGroupId: A, parentTaskGroupId: idOf('P1'), siblingIndex: 1 }] as never,
    }) as unknown as { readonly isAccepted: boolean }
    await built.repaint()
    expect(outcome.isAccepted, JSON.stringify(outcome)).toBe(true)
    expect(depthOf(built.loop.document(), idOf('A2'))).toBe(S_125)
  })
})
