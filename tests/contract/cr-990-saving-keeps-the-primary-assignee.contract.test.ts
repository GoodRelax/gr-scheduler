// File: cr-990-saving-keeps-the-primary-assignee.contract.test: CR-990: a saved file keeps the order of the assignments, so the primary assignee stays the same (SCN-855 to SCN-859).

import { afterEach, expect, it } from 'vitest'

import { installAgentApi } from '../../src/adapter/agent-api-endpoint/agent-api-endpoint'
import { jsonFromDocument, mspdiFromDocument } from '../../src/adapter/document-codec/document-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import type { Assignment, Resource } from '../../src/entity/document-model/schedule/schedule'
import { labeledAssigneeUidOf } from '../../src/entity/layout-engine/schedule-layout/schedule-layout'
import { importDocument, type MergeMapping } from '../../src/use-case/import-document/import-document'
import { grsJsonFileOf } from '../fixtures/grs-json-file-document'
import { checkOpen, readJson, readMspdi, SAVED_AT, VERSION, withTask } from './codex-uat-codec-stage'
import { exportStage, restoreAnimationFrames } from './w3-t3-frame-stage'

afterEach(restoreAnimationFrames)

const TASK_UID = 1
const RIN: Resource = { uid: 3, name: 'Rin', type: 1 }
const KAI: Resource = { uid: 2, name: 'Kai', type: 1 }
const STEEL: Resource = { uid: 4, name: 'Steel', type: 0 }
const RIN_FIRST: readonly Assignment[] = [
  { uid: 20, taskUid: TASK_UID, resourceUid: RIN.uid },
  { uid: 10, taskUid: TASK_UID, resourceUid: KAI.uid },
]

/** @purity pure */
function assignedDocument(assignments = RIN_FIRST, name = 'T1'): Document {
  const document = withTask({ uid: TASK_UID, name })
  const resources = [RIN, KAI, STEEL]
  return readJson(JSON.stringify(grsJsonFileOf({
    ...document, scheduleData: { ...document.scheduleData, highestIssuedUid: 20, resources, assignments },
  })))
}

/** @purity pure */
function reopened(document: Document): Document {
  const text = jsonFromDocument(document)
  const opened = readJson(text)
  expect(checkOpen(opened, text).ok).toBe(true)
  return opened
}

/** @purity pure */
function merged(current: Document, incoming: Document, mapping: MergeMapping): Document {
  const result = importDocument({
    current, incoming, format: 'grsJson', choice: 'merge', isValidationPassed: true,
    isAnotherOpenInProgress: false, isUnsavedEditsDiscardConfirmed: true, defaultSettings: {},
    importSessionId: 'cccccccc-0000-4000-8000-000000000009', merge: { mapping },
  })
  if (!result.ok) throw new Error(JSON.stringify(result.refusal))
  return result.document
}

/** @purity pure */
function labeledNameOf({ scheduleData }: Document, taskUid = TASK_UID): string | undefined {
  const uid = labeledAssigneeUidOf(scheduleData, taskUid)
  return scheduleData.resources?.find((one) => one.uid === uid)?.name
}

/** @purity pure */
function assignmentUidsOf({ scheduleData }: Document): readonly number[] {
  return (scheduleData.assignments ?? []).map((one) => one.uid)
}

// Spec: FR-024, AS-13
it('SCN-855 should save the assignments in the document order', () => {
  const saved = JSON.parse(jsonFromDocument(assignedDocument())) as Document
  expect(saved.scheduleData.assignments).toEqual(RIN_FIRST)
})

// Spec: FR-024, AS-13, IMPS-918
it('SCN-856 should label the same person after the saved file is opened again', () => {
  const document = assignedDocument()
  expect(labeledNameOf(document)).toBe('Rin')
  expect(labeledNameOf(reopened(document))).toBe('Rin')
})

// Spec: FR-024, AS-13, IMPS-917, IMPS-918
it('SCN-857 should label the same first work resource behind a material after the saved file is opened again', () => {
  const document = assignedDocument([{ uid: 5, taskUid: TASK_UID, resourceUid: STEEL.uid }, ...RIN_FIRST])
  expect(labeledNameOf(document)).toBe('Rin')
  expect(labeledNameOf(reopened(document))).toBe('Rin')
})

// Spec: FR-024, FR-057, AS-13, EX-41
it('SCN-858 should write MSPDI in the order of the imported MSPDI after a GRS JSON save', () => {
  const imported = readMspdi(mspdiFromDocument(assignedDocument(), SAVED_AT).text).document
  expect(assignmentUidsOf(imported)).toEqual([20, 10])
  const exported = mspdiFromDocument(reopened(imported), SAVED_AT).text
  const uids = Array.from(exported.matchAll(/<Assignment>\s*<UID>(\d+)<\/UID>/g), (match) => Number(match[1]))
  expect(uids).toEqual([20, 10])
})

// Spec: FR-056, FR-024, AS-13
it('SCN-859 should label the same person on a merged task after the saved file is opened again', () => {
  const result = merged(withTask({ uid: TASK_UID }), assignedDocument(RIN_FIRST, 'Detailed design'), { kind: 'allDifferent' })
  const taskUid = result.scheduleData.tasks!.find((one) => one.name === 'Detailed design')!.uid
  expect(assignmentUidsOf(result)).toEqual([20, 10])
  expect(labeledNameOf(result, taskUid)).toBe('Rin')
  expect(labeledNameOf(reopened(result), taskUid)).toBe('Rin')
})

// Spec: MG-5, AS-13
it('should keep the order when the saved file is merged onto the same task', () => {
  const document = assignedDocument()
  const result = merged(document, reopened(document), { kind: 'allSame' })
  expect(result.scheduleData.assignments).toEqual(RIN_FIRST)
})

// Spec: FR-024, AS-13
it('should write the same bytes on a second save, before and after the file is opened again', () => {
  const document = assignedDocument()
  const text = jsonFromDocument(document)
  expect(jsonFromDocument(document)).toBe(text)
  expect(jsonFromDocument(readJson(text))).toBe(text)
})

// Spec: FR-064, AG-7, AS-13
it('should hand the assignments to the Agent API in the document order', () => {
  const { loop } = exportStage(assignedDocument())
  const api = installAgentApi({ ...loop.agentApiSeams(), writerName: 'Agent', schemaVersion: VERSION })
  expect(api.readDocument(false, [], []).scheduleData.assignments).toEqual(RIN_FIRST)
  expect(api.readDocument(false, [TASK_UID], []).scheduleData.assignments).toEqual(RIN_FIRST)
  const exported = api.exportJson()
  if (!exported.isAccepted) throw new Error('exportJson was refused')
  expect(labeledNameOf(readJson(exported.exportedContent))).toBe('Rin')
})
