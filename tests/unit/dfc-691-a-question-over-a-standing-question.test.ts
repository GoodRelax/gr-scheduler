// File: dfc-691-a-question-over-a-standing-question.test: Unit tests: DFC-691 (NT-7) -- a question raised over a standing question cancels the earlier one.

import { describe, expect, it } from 'vitest'

import {
  emptyFileFlowValues,
  stepFileFlowValues,
  type FileFlowQuestion,
  type FileFlowValues,
  type FileFlowValuesEffect,
  type FileFlowValuesEvent,
} from '../../src/use-case/advance-screen-session/file-flow-values'

const questionOf = (question: FileFlowQuestion['question']): FileFlowQuestion => ({
  manner: 'NT-7',
  question,
  items: [],
})

interface Run {
  readonly state: FileFlowValues
  readonly effects: readonly FileFlowValuesEffect[]
}

// Why: effects of every step are kept, so a dropped action carried out at any point is seen.
const run = (from: FileFlowValues, events: readonly FileFlowValuesEvent[]): Run =>
  events.reduce<Run>(
    (sofar, event) => {
      const next = stepFileFlowValues(sofar.state, event)
      return { state: next.state, effects: [...sofar.effects, ...next.effects] }
    },
    { state: from, effects: [] },
  )

const SAVE_ASKED: FileFlowValuesEvent = {
  type: 'documentFileWriteAsked',
  writeForm: { kind: 'save' },
  fixBundle: null,
}

const OVERWRITE_RAISED: FileFlowValuesEvent = {
  type: 'overwriteQuestionRaised',
  question: questionOf('QN-4'),
}

const EARLIER_QUESTIONS: readonly { readonly name: string; readonly event: FileFlowValuesEvent }[] = [
  {
    name: 'QN-17 owing openDocumentFile',
    event: {
      type: 'changeQuestionRaised',
      question: questionOf('QN-17'),
      owedAction: { kind: 'openDocumentFile' },
    },
  },
  {
    name: 'QN-1 owing changeDocument',
    event: {
      type: 'changeQuestionRaised',
      question: questionOf('QN-1'),
      owedAction: {
        kind: 'changeDocument',
        writes: [[{ type: 'deleteTaskGroup', taskGroupId: 'task-group-of-the-case' }]],
        created: null,
      },
    },
  },
]

const typesOf = (effects: readonly FileFlowValuesEffect[]): readonly string[] =>
  effects.map((one) => one.type)

// Spec: NT-7, QN-4, DI-4, T-290
describe('DFC-691 -- the overwrite question over a standing question', () => {
  for (const earlier of EARLIER_QUESTIONS) {
    const standing = (): Run => run(emptyFileFlowValues, [SAVE_ASKED, earlier.event])
    const raisedOver = (): Run => run(standing().state, [OVERWRITE_RAISED])

    it(`NT-7: ${earlier.name} stands before the overwrite question arrives`, () => {
      expect(standing().state.currentFileOperationState.kind).toBe('writingDocumentFile')
      expect(standing().state.currentConfirmationState).toMatchObject({ kind: 'questionAsked' })
    })

    it(`NT-7: QN-4 replaces ${earlier.name} and nothing owed is carried out`, () => {
      const after = raisedOver()

      expect(after.state.currentConfirmationState).toEqual({
        kind: 'questionAsked',
        question: questionOf('QN-4'),
        owedAction: null,
      })
      expect(typesOf(after.effects)).not.toContain('carryOutOwedAction')
    })

    for (const isProceeding of [true, false]) {
      it(`NT-7: answering ${isProceeding} after QN-4 replaced ${earlier.name} answers only the overwrite question`, () => {
        const after = run(raisedOver().state, [{ type: 'confirmationAnswered', isProceeding }])

        expect(after.effects).toEqual([{ type: 'answerOverwriteQuestion', isProceeding }])
        expect(after.state.currentConfirmationState).toEqual({ kind: 'notAsked' })
      })
    }
  }
})
