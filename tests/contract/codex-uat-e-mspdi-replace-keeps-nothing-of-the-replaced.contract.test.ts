// File: codex-uat-e-mspdi-replace-keeps-nothing-of-the-replaced.contract.test: Regression (UAT before beta, root E): an MSPDI replace carries no change log or stamp of the replaced document (OP-3, HS-6, AT-175).

import { expect, it } from 'vitest'

import { jsonFromDocument } from '../../src/adapter/document-codec/document-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import { planDocumentReplacement } from '../../src/use-case/apply-document-change/document-change-plan'
import { BOX_ID, CALM, documentWithGroups, EMPTY_HISTORY, GROUP_B, mspdiText, readMspdi } from './codex-uat-codec-stage'

// Spec: OP-3, HS-6, AT-175
it('UAT saveload F1: an MSPDI replace carries none of the current change log', () => {
  const base = documentWithGroups()
  const stamp = { ...base.documentStamp!, fileSavedAt: '2026-12-02T00:00:00Z' }
  const current: Document = { ...base, documentStamp: stamp, changeLogEntries: [{ changedAt: '2026-12-01T00:00:00Z', changeDescription: 'PRIVATE NOTE OF A' }] }
  const text = mspdiText('2026-04-08T08:00:00', '2026-04-08T17:00:00', 'PT8H0M0S', '')
  const incoming = readMspdi(text, current).document
  const replaced = planDocumentReplacement({
    held: { document: current, history: EMPTY_HISTORY }, expectedStamp: current.documentStamp, moment: CALM,
    defaultTaskGroupName: 'Untitled', newTaskGroupId: GROUP_B.id,
    call: { row: 'RD-4', importing: { incoming, format: 'mspdi', choice: 'replace', isValidationPassed: true,
      isAnotherOpenInProgress: false, isUnsavedEditsDiscardConfirmed: true, merge: null, defaultSettings: {}, importSessionId: BOX_ID } },
  })
  if (!replaced.ok) throw new Error(JSON.stringify(replaced.refusal))
  expect(jsonFromDocument(replaced.next.document)).not.toContain('PRIVATE NOTE OF A')
  expect(replaced.next.document.documentStamp?.fileSavedAt).toBeUndefined()
})
