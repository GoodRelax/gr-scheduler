import { expect, it } from 'vitest'

import { documentAsRead } from '../../src/adapter/agent-api-endpoint/agent-api-answers'
import { commandShapeFaults, jsonFromDocument, mspdiFromDocument } from '../../src/adapter/document-codec/document-codec'
import { documentFromEmbeddedHtml, exportEmbeddedHtml } from '../../src/adapter/document-codec/embedded-html-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import { replaceDocument } from '../../src/use-case/apply-document-change/apply-document-change'
import { importDocument } from '../../src/use-case/import-document/import-document'
import { BOX_ID, documentWithGroups, mspdiText, readJson, readMspdi, SAVED_AT, taskOf, VERSION, withTask } from './codex-uat-codec-stage'
import { apply, audience, hold, WRITE } from './codex-uat-stage'

const START = '2026-04-06T08:00:00'
const FINISH = '2026-04-06T17:00:00'

function importedDocument(): Document {
  return readMspdi(mspdiText(START, FINISH, 'PT8H', '<PercentComplete> +050 </PercentComplete>')).document
}

// Spec: T-763, IMPS-468
// Given an imported task whose live dates were edited.
// When GRS saves and opens GRS JSON or an embedded HTML document.
// Then both records keep their original values while the live percentage reflects the edit.
it('keeps the progress records through GRS JSON and HTML', async () => {
  const original = importedDocument()
  const before = taskOf(original).grs.mspdiImport
  expect(before).toBeDefined()
  const holder = hold(original)
  const edit = apply(holder, { type: 'editTask', taskUid: 1, set: { finish: '2026-04-07T17:00:00' } })
  expect(edit.ok).toBe(true)
  const edited = holder.read().document
  const fromJson = readJson(jsonFromDocument(edited))
  expect(taskOf(fromJson).percentComplete).toBe(25)
  expect(taskOf(fromJson).grs.mspdiImport).toEqual(before)

  const html = await exportEmbeddedHtml({
    readAppShell: async () => ({
      ok: true,
      appShell: { html: '<html><body></body></html>', embeddedDocumentElementId: 'schedule', omittedElementIds: [] },
    }),
  }, edited)
  if (!html.ok) throw new Error(JSON.stringify(html.fault))
  const reopened = documentFromEmbeddedHtml(html.html, ['schedule'], VERSION)
  if (!reopened.ok) throw new Error(JSON.stringify(reopened))
  expect(taskOf(reopened.document).grs.mspdiImport).toEqual(before)
})

// Spec: T-763, FR-033
// Given a document with an MSPDI progress record.
// When the user duplicates the task, undoes the step and redoes it.
// Then each existing copy retains the original records and undo removes the duplicate.
it('keeps the records through duplicate, undo and redo', () => {
  const original = importedDocument()
  const before = taskOf(original).grs.mspdiImport
  expect(before).toBeDefined()
  const holder = hold(original)
  const copied = apply(holder, { type: 'pasteTasks', sourceTaskUids: [1] })
  expect(copied.ok).toBe(true)
  const records = () => holder.read().document.scheduleData.tasks?.map((task) => task.grs.mspdiImport)
  expect(records()).toEqual([before, before])

  const undone = replaceDocument({
    ...WRITE, expectedStamp: holder.read().document.documentStamp, call: { row: 'RD-1' },
  }, holder, audience)
  expect(undone.ok).toBe(true)
  expect(records()).toEqual([before])
  const redone = replaceDocument({
    ...WRITE, expectedStamp: holder.read().document.documentStamp, call: { row: 'RD-2' },
  }, holder, audience)
  expect(redone.ok).toBe(true)
  expect(records()).toEqual([before, before])
})

// Spec: T-763, FR-056
// Given an imported task and a current document with a GRS-created task.
// When GRS merges the imported task as a different task.
// Then the imported task keeps its record and the existing GRS task has no record.
it('retains the original records when a merge issues a new task UID', () => {
  const incoming = importedDocument()
  const before = taskOf(incoming).grs.mspdiImport
  expect(before).toBeDefined()
  const current = withTask({})
  const merged = importDocument({
    choice: 'merge',
    format: 'mspdi',
    incoming,
    current,
    isAnotherOpenInProgress: false,
    isValidationPassed: true,
    isUnsavedEditsDiscardConfirmed: false,
    merge: { mapping: { kind: 'allDifferent' } },
    defaultSettings: current.documentSettings ?? {},
    importSessionId: BOX_ID,
  })
  if (!merged.ok) throw new Error(JSON.stringify(merged.refusal))
  const newTask = merged.document.scheduleData.tasks?.find((task) => task.uid !== 1)
  expect(newTask?.grs.mspdiImport).toEqual(before)
  expect(taskOf(merged.document).grs).not.toHaveProperty('mspdiImport')
})

// Spec: T-763
// Given an imported document and an attempted edit of its stored progress.
// When a command attempts to write the record and a caller reads the document.
// Then the command shape rejects the edit and the read requires pass-through opt-in.
it('excludes the records from command input and default readDocument answers', () => {
  const document = importedDocument()
  const before = taskOf(document).grs.mspdiImport
  expect(before).toBeDefined()
  const command = { type: 'editTask', taskUid: 1, set: { grs: { mspdiImport: before } } }
  expect(commandShapeFaults(command).length).toBeGreaterThan(0)
  expect(taskOf(documentAsRead(document, undefined, [])).grs).not.toHaveProperty('mspdiImport')
  expect(taskOf(documentAsRead(document, true, [1])).grs.mspdiImport).toEqual(before)
})

// Spec: T-763
// Given a GRS document written before progress records existed.
// When the document is saved, read and exported.
// Then it gains no progress records and exports as before.
it('opens old documents with their legacy MSPDI pass-through values', () => {
  const current = documentWithGroups()
  const legacy = withTask({
    actualStart: '2026-12-01T08:00:00',
    stop: '2026-12-01T12:00:00',
    percentComplete: 50,
    grs: {
      ...taskOf(withTask({})).grs,
      passthrough: { ActualDuration: 'PT4H0M0S', '#StopCountedFrom': 'PT4H0M0S' },
    },
  }, current.scheduleData.scheduleDataTimeZone.utcOffset === '+09:00' ? '+09:00' : '+00:00')
  const reopened = readJson(jsonFromDocument(legacy))
  expect(taskOf(reopened).grs).not.toHaveProperty('mspdiImport')
  const exported = mspdiFromDocument(reopened, SAVED_AT).text
  expect(exported).toBe(mspdiFromDocument(legacy, SAVED_AT).text)
  expect(exported).toContain('<ActualDuration>PT4H0M0S</ActualDuration>')
  expect(exported).not.toContain('<Stop>')
})
