// File: t-428-binding-parents-in-one-call.contract.test: T-428 spec-only cases: binding the parents of several children is one undo step, one unbindable child stops them all, and a write of parentTaskUid raises the unsaved edit

import { describe, expect, it } from 'vitest'

import { installAgentApi } from '../../src/adapter/agent-api-endpoint/agent-api-endpoint'
import type { Document } from '../../src/entity/document-model/document/document'
import {
  FINISH_OF,
  START_OF,
  TEMPLATE,
  documentOf,
  heldOf,
  planned,
  stepsOf,
  taskIn,
  undone,
  written,
  type TaskSpec,
} from './cr-731-stage'
import { windowStage } from './cr-731-window-stage'

const span = (uid: number, from: string, to: string, extra: Partial<TaskSpec> = {}): TaskSpec => ({
  uid,
  start: START_OF(`2027-${from}`),
  finish: FINISH_OF(`2027-${to}`),
  ...extra,
})

// Why: task 1 is a wide bar; 2 and 4 hang under no one; 3 already hangs under 2.
const FAMILY = (): Document =>
  documentOf(
    [span(1, '05-03', '05-28'), span(2, '05-10', '05-21'), span(3, '05-12', '05-14', { parent: 2 }), span(4, '05-17', '05-19')],
    { statusDate: '2027-05-01T00:00:00' },
  )

const bind = (child: number, parent: number): unknown => ({ type: 'editTask', taskUid: child, set: { parentTaskUid: parent } })
const parentOf = (document: Document, uid: number): unknown => taskIn(document, uid)['parentTaskUid'] ?? null

describe('IMPS-1420 -- binding several children at once is one undo step', () => {
  // Spec: IMPS-1420
  it('children 2 and 4 bound under 1 in one call are one step, and one undo unbinds both', () => {
    const held = written(heldOf(FAMILY()), [bind(2, 1), bind(4, 1)] as never)
    expect([parentOf(held.document, 2), parentOf(held.document, 4)]).toEqual([1, 1])
    expect(stepsOf(held)).toBe(1)
    const back = undone(held)
    expect([parentOf(back.document, 2), parentOf(back.document, 4)]).toEqual([null, null])
  })
})

describe('IMPS-1421 -- one child that cannot be bound stops every child', () => {
  // Spec: IMPS-1421
  it('children 2 and 4 onto task 3: 3 is a child of 2, so nothing is written, not even 4', () => {
    const document = FAMILY()
    expect(parentOf(written(heldOf(FAMILY()), [bind(4, 3)] as never).document, 4), 'premise: 4 alone binds under 3').toBe(3)
    const plan = planned(heldOf(document), [bind(4, 3), bind(2, 3)] as never) as unknown as { ok: boolean; document?: Document }
    expect(plan.ok).toBe(false)
    expect(plan.document).toBeUndefined()
    expect(parentOf(document, 4)).toBeNull()
    expect(parentOf(document, 2)).toBeNull()
  })
})

describe('IMPS-1404 -- a write of parentTaskUid raises the unsaved edit', () => {
  // Spec: IMPS-1404
  it('CM-105 setting the parent of task 4 leaves the shell with an unsaved edit', async () => {
    const stage = await windowStage(FAMILY())
    expect(stage.loop.hasUnsavedEdits(), 'premise: opened saved').toBe(false)
    const api = installAgentApi({
      ...stage.loop.agentApiSeams(),
      writerName: 't-428-agent',
      schemaVersion: String(TEMPLATE['grsJsonVersion']),
    } as never)
    const outcome = api.applyCommands({ expectedStamp: api.readStamp(), commands: [bind(4, 1)] as never })
    expect(outcome.isAccepted).toBe(true)
    expect(parentOf(stage.loop.document(), 4)).toBe(1)
    expect(stage.loop.hasUnsavedEdits()).toBe(true)
  })
})
