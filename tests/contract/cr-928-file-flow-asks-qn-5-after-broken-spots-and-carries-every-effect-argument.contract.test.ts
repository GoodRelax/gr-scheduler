// File: cr-928-file-flow-asks-qn-5-after-broken-spots-and-carries-every-effect-argument.contract.test: CR-928 F1 contract: a re-read with broken spots left out still asks QN-5, and every file-flow effect carries the argument its event or state gives (T-290).

import { describe, expect, it } from 'vitest'

import {
  emptyFileFlowValues,
  stepFileFlowValues,
  type ConfirmationState,
  type FileFlowMergeMapping,
  type FileFlowOwedAction,
  type FileFlowQuestion,
  type FileFlowValues,
  type FileFlowValuesEffect,
  type FileFlowValuesEvent,
  type FileOperationState,
  type UnsavedEditsState,
} from '../../src/use-case/advance-screen-session/file-flow-values'

/** @purity pure */
function questionOf(row: FileFlowQuestion['question']): FileFlowQuestion {
  return { manner: 'NT-7', question: row, items: [{ name: 'Task A', isShownOnAnotherTaskGroup: false }] }
}

const QN_5 = questionOf('QN-5')
const INCOMING_FILE = { fileName: 'plan.xml', byteLength: 2048, documentTitle: 'Plan' }
const FIX_BUNDLE = [{ key: 'FA-11:3' }]
const CHANGE: FileFlowOwedAction = { kind: 'changeDocument', writes: [[]], created: null }
const NOT_ASKED = emptyFileFlowValues.currentConfirmationState
const NOTHING_UNSAVED = emptyFileFlowValues.currentUnsavedEditsState
const EDITS_UNSAVED: UnsavedEditsState = { kind: 'editsUnsaved' }
const CANDIDATES = [{ currentUid: 1, currentName: 'Task A', incomingUid: 7, incomingName: 'Task A' }]

/** @purity pure */
function valuesOf(
  operation: FileOperationState,
  confirmation: ConfirmationState = NOT_ASKED,
  unsaved: UnsavedEditsState = NOTHING_UNSAVED,
): FileFlowValues {
  return { ...emptyFileFlowValues, currentFileOperationState: operation, currentConfirmationState: confirmation, currentUnsavedEditsState: unsaved }
}

// Spec: FR-382, IMPS-2015, OP-4, OP-13, OP-19, QN-5
describe('a re-read with its broken spots left out asks QN-5 while an edit is unsaved', () => {
  const standing: readonly (readonly [string, ConfirmationState])[] = [
    ['no question', NOT_ASKED],
    ['a change question owing a write', { kind: 'questionAsked', question: questionOf('QN-1'), owedAction: CHANGE }],
  ]
  for (const openRoute of ['reopen', 'drop'] as const) {
    for (const [name, confirmation] of standing) {
      it(`leavingOutBrokenSpots on the ${openRoute} road over ${name}: documentFileRead asks QN-5 and waits for the discard answer`, () => {
        const values = valuesOf({ kind: 'leavingOutBrokenSpots', openRoute }, confirmation, EDITS_UNSAVED)
        const step = stepFileFlowValues(values, { type: 'documentFileRead', question: QN_5, incomingFile: INCOMING_FILE, isReplacePermitted: false, documentFormat: 'IO-2' })
        expect(step.state.currentConfirmationState).toEqual({ kind: 'questionAsked', question: QN_5, owedAction: null })
        expect(step.state.currentFileOperationState).toEqual({ kind: 'awaitingDiscardAnswer' })
        expect(step.effects).toEqual([])
      })
    }
    it(`leavingOutBrokenSpots on the ${openRoute} road with nothing unsaved: documentFileRead asks nothing and replaces`, () => {
      const values = valuesOf({ kind: 'leavingOutBrokenSpots', openRoute })
      const step = stepFileFlowValues(values, { type: 'documentFileRead', question: QN_5, incomingFile: INCOMING_FILE, isReplacePermitted: false, documentFormat: 'IO-2' })
      expect(step.state.currentConfirmationState).toEqual(NOT_ASKED)
      expect(step.state.currentFileOperationState).toEqual({ kind: 'importingDocument' })
      expect(step.effects).toEqual([{ type: 'importIncomingDocument', answer: { kind: 'openChoice', openChoice: 'replace' } }])
    })
  }
})

type EffectCase = readonly [string, FileFlowValues, FileFlowValuesEvent, readonly FileFlowValuesEffect[]]

const MERGE_MAPPINGS: readonly FileFlowMergeMapping[] = [
  { kind: 'allSame' },
  { kind: 'allDifferent' },
  { kind: 'eachCandidate', decisions: [{ incomingTaskUid: 7, mapping: 'different' }], rest: 'same' },
  { kind: 'eachCandidate', decisions: [{ incomingTaskUid: 7, mapping: 'same' }], rest: null },
]

const EFFECT_CASES: readonly EffectCase[] = [
  ...MERGE_MAPPINGS.map((mergeMapping): EffectCase => [
    `mergeMappingAnswered ${JSON.stringify(mergeMapping)}`,
    valuesOf({ kind: 'awaitingMergeMapping', mergeCandidates: CANDIDATES, unreadColumns: [] }),
    { type: 'mergeMappingAnswered', mergeMapping },
    [{ type: 'importIncomingDocument', answer: { kind: 'mergeMapping', mergeMapping } }],
  ]),
  ...(['merge', 'baseline'] as const).map((openChoice): EffectCase => [
    `openChoiceAnswered ${openChoice}`,
    valuesOf({ kind: 'awaitingOpenChoice', incomingFile: INCOMING_FILE }, NOT_ASKED, EDITS_UNSAVED),
    { type: 'openChoiceAnswered', openChoice, question: QN_5 },
    [{ type: 'importIncomingDocument', answer: { kind: 'openChoice', openChoice } }],
  ]),
  [
    'openChoiceAnswered replace with nothing unsaved',
    valuesOf({ kind: 'awaitingOpenChoice', incomingFile: INCOMING_FILE }),
    { type: 'openChoiceAnswered', openChoice: 'replace', question: QN_5 },
    [{ type: 'importIncomingDocument', answer: { kind: 'openChoice', openChoice: 'replace' } }],
  ],
  [
    'documentFileRead on the baseline road',
    valuesOf({ kind: 'readingDocumentFile', openRoute: 'baseline' }, NOT_ASKED, EDITS_UNSAVED),
    { type: 'documentFileRead', question: QN_5, incomingFile: INCOMING_FILE, isReplacePermitted: false, documentFormat: 'IO-2' },
    [{ type: 'importIncomingDocument', answer: { kind: 'openChoice', openChoice: 'baseline' } }],
  ],
  [
    'confirmationAnswered proceeding on the discard question',
    valuesOf({ kind: 'awaitingDiscardAnswer' }, { kind: 'questionAsked', question: QN_5, owedAction: null }, EDITS_UNSAVED),
    { type: 'confirmationAnswered', isProceeding: true },
    [{ type: 'importIncomingDocument', answer: { kind: 'openChoice', openChoice: 'replace' } }],
  ],
  [
    'brokenSpotsAccepted',
    valuesOf({ kind: 'awaitingBrokenSpotsAnswer', openRoute: 'drop', unreadColumns: ['colour'], leftOutTaskNames: [null], cutTexts: [], leftOutHyperlinkUrls: [] }),
    { type: 'brokenSpotsAccepted' },
    [{ type: 'importIncomingDocument', answer: { kind: 'brokenSpotsLeftOut' } }],
  ],
  ...(['chooser', 'drop', 'reopen', 'baseline'] as const).map((openRoute): EffectCase => [
    `documentOpenAsked ${openRoute}`,
    valuesOf(emptyFileFlowValues.currentFileOperationState),
    { type: 'documentOpenAsked', openRoute },
    [{ type: 'readDocumentFile', openRoute }],
  ]),
  [
    'agentDocumentHanded',
    valuesOf(emptyFileFlowValues.currentFileOperationState),
    { type: 'agentDocumentHanded' },
    [{ type: 'readDocumentFile', openRoute: 'handed' }],
  ],
  [
    'documentFileWriteAsked export',
    valuesOf(emptyFileFlowValues.currentFileOperationState),
    { type: 'documentFileWriteAsked', writeForm: { kind: 'export', format: 'MF-1' }, fixBundle: null },
    [{ type: 'writeDocumentFile', writeForm: { kind: 'export', format: 'MF-1' } }],
  ],
  [
    'answerOverwriteQuestion declining',
    valuesOf({ kind: 'writingDocumentFile', fixBundle: null }, { kind: 'questionAsked', question: questionOf('QN-4'), owedAction: null }),
    { type: 'confirmationAnswered', isProceeding: false },
    [{ type: 'answerOverwriteQuestion', isProceeding: false }],
  ],
  [
    'documentFileSaved after a write before a fix',
    valuesOf({ kind: 'writingDocumentFile', fixBundle: FIX_BUNDLE }),
    { type: 'documentFileSaved', openedFileName: 'plan.xml' },
    [],
  ],
  [
    'only diagnosticFixBackupSaved issues the carried bundle',
    valuesOf({ kind: 'writingDocumentFile', fixBundle: FIX_BUNDLE }),
    { type: 'diagnosticFixBackupSaved' },
    [{ type: 'issueDelayFixBundle', fixBundle: FIX_BUNDLE }],
  ],
  [
    'diagnosticFixBackupSaved after a plain write',
    valuesOf({ kind: 'writingDocumentFile', fixBundle: null }),
    { type: 'diagnosticFixBackupSaved' },
    [{ type: 'issueDelayFixBundle', fixBundle: null }],
  ],
  [
    'confirmationAnswered proceeding on a change question',
    valuesOf(emptyFileFlowValues.currentFileOperationState, { kind: 'questionAsked', question: questionOf('QN-1'), owedAction: CHANGE }),
    { type: 'confirmationAnswered', isProceeding: true },
    [{ type: 'carryOutOwedAction', owedAction: CHANGE }],
  ],
  [
    'newDocumentEntryPressed with nothing unsaved',
    valuesOf(emptyFileFlowValues.currentFileOperationState),
    { type: 'newDocumentEntryPressed', question: QN_5 },
    [{ type: 'carryOutOwedAction', owedAction: { kind: 'startNewDocument' } }],
  ],
]

// Spec: SF-16, T-290, MM-1, MM-2, OP-3, OP-15, FR-382, FR-155, DI-4, IMPS-647
describe('every file-flow effect carries the argument its event or state gives', () => {
  it.each(EFFECT_CASES.map((one) => [...one]))('%s', (_name, values, event, effects) => {
    expect(stepFileFlowValues(values as FileFlowValues, event as FileFlowValuesEvent).effects).toEqual(effects)
  })
})

// Spec: FR-155
describe('only a write before a fix carries its bundle into writingDocumentFile', () => {
  const writes = [
    [{ kind: 'save' }, FIX_BUNDLE, null],
    [{ kind: 'export', format: 'MF-1' }, FIX_BUNDLE, null],
    [{ kind: 'beforeFixBackup' }, null, null],
    [{ kind: 'beforeFixBackup' }, FIX_BUNDLE, FIX_BUNDLE],
  ] as const
  it.each(writes.map((one) => [one[0].kind, ...one]))('%s', (_kind, writeForm, fixBundle, carried) => {
    const step = stepFileFlowValues(valuesOf(emptyFileFlowValues.currentFileOperationState), { type: 'documentFileWriteAsked', writeForm, fixBundle })
    expect(step.state.currentFileOperationState).toEqual({ kind: 'writingDocumentFile', fixBundle: carried })
  })
})
