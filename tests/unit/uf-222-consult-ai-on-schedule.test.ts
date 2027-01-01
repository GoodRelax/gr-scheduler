// File: uf-222-consult-ai-on-schedule.test: Unit test: UF-222 consult-ai-on-schedule (UC-013, CP-56, PI-56).

import { describe, expect, it } from 'vitest'

import { agentChangeUnderReviewOf } from '../../src/use-case/consult-ai-on-schedule/consult-ai-on-schedule'

interface Step {
  readonly editedBy?: string
  readonly writerKind?: 'user' | 'agent'
  readonly commands: readonly string[]
}

const historyOf = (done: readonly Step[], undone: readonly Step[] = []) => ({
  done: done.map((step) => ({ step, sizeBytes: 1 })),
  undone: undone.map((step) => ({ step, sizeBytes: 1 })),
})

// Spec: UC-013, FR-031, AM-9
describe('UF-222 -- the change the author reviews is the newest step an AI agent wrote', () => {
  it('AM-9: the recorded writer kind distinguishes an agent named user from the person', () => {
    const step = { editedBy: 'user', commands: ['editTask'] }
    expect(agentChangeUnderReviewOf(historyOf([{ ...step, writerKind: 'agent' }]))).toEqual(step)
    expect(agentChangeUnderReviewOf(historyOf([{ ...step, writerKind: 'user' }]))).toBeNull()
  })

  it('names the agent and its commands when the newest step is the agent\'s', () => {
    const history = historyOf([{ editedBy: 'user', commands: ['moveTask'] }, { editedBy: 'agent-a', commands: ['setTaskName', 'moveTask'] }])
    expect(agentChangeUnderReviewOf(history)).toEqual({ editedBy: 'agent-a', commands: ['setTaskName', 'moveTask'] })
  })

  it('answers null when the newest step is the person\'s own, named or not', () => {
    expect(agentChangeUnderReviewOf(historyOf([{ editedBy: 'agent-a', commands: [] }, { editedBy: 'user', commands: [] }]))).toBeNull()
    expect(agentChangeUnderReviewOf(historyOf([{ editedBy: 'agent-a', commands: [] }, { commands: [] }]))).toBeNull()
  })

  it('answers null when nothing is left to undo, whatever waits to be redone', () => {
    expect(agentChangeUnderReviewOf(historyOf([], [{ editedBy: 'agent-a', commands: [] }]))).toBeNull()
  })
})
