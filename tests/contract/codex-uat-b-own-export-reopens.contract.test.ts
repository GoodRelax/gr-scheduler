// File: codex-uat-b-own-export-reopens.contract.test: Regression (UAT before beta, root B): a GRS HTML export and an empty MSPDI export open again (FR-067, IMPS-1074, IMPS-2001).

import { expect, it } from 'vitest'

import { documentFromEmbeddedHtml, exportEmbeddedHtml, mspdiFromDocument } from '../../src/adapter/document-codec/document-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import { asOpenedForTheCheck } from '../../src/framework/single-html-shell/document-open-flow'
import { planDocumentReplacement } from '../../src/use-case/apply-document-change/document-change-plan'
import { BOX_ID, CALM, checkOpen, documentWithGroups, EMPTY_HISTORY, GROUP_B, readMspdi, SAVED_AT, VERSION } from './codex-uat-codec-stage'

// Spec: FR-067, IMPS-1074, BT-1
it('UAT saveload F5: an HTML export reopens with a U+0130 project title', async () => {
  const title = '\u0130stanbul'
  const source = documentWithGroups()
  const document: Document = {
    ...source, scheduleData: { ...source.scheduleData, project: { ...source.scheduleData.project, title } },
  }
  const elementId = 'embedded-document'
  const html = '<!doctype html><html><head><meta charset="utf-8"><title>GRS</title></head>' +
    '<body><div id="app"></div><script type="module">boot()</script></body></html>'
  const exported = await exportEmbeddedHtml({
    readAppShell: async () => ({
      ok: true, appShell: { html, embeddedDocumentElementId: elementId, omittedElementIds: [] },
    }),
  }, document)
  if (!exported.ok) throw new Error(JSON.stringify(exported.fault))

  expect(documentFromEmbeddedHtml(exported.html, [elementId], VERSION)).toMatchObject({
    ok: true, document: { scheduleData: { project: { title } } },
  })
})

// Spec: IMPS-2001, IV-20
it('UAT mspdi F3: an empty MSPDI export reopens with one default top-level task group', () => {
  const empty = documentWithGroups()
  const { text } = mspdiFromDocument(empty, SAVED_AT)
  const incoming = asOpenedForTheCheck(readMspdi(text, empty).document)
  expect(checkOpen(incoming, text, 'mspdi')).toEqual({ ok: true })

  const reopened = planDocumentReplacement({
    held: { document: empty, history: EMPTY_HISTORY },
    expectedStamp: empty.documentStamp,
    moment: CALM,
    defaultTaskGroupName: 'Untitled',
    newTaskGroupId: GROUP_B.id,
    call: {
      row: 'RD-4',
      importing: {
        incoming, format: 'mspdi', choice: 'replace', isValidationPassed: true,
        isAnotherOpenInProgress: false, isUnsavedEditsDiscardConfirmed: true,
        merge: null, defaultSettings: {}, importSessionId: BOX_ID,
      },
    },
  })
  if (!reopened.ok) throw new Error(JSON.stringify(reopened.refusal))
  const { tasks, taskGroups } = reopened.next.document.scheduleData
  expect(tasks ?? []).toHaveLength(0)
  expect(taskGroups).toHaveLength(1)
  expect(taskGroups?.[0]?.parentTaskGroupId).toBeUndefined()
})

// Spec: IV-20, IMPS-2001
it('UAT mspdi F3 contrast: a GRS JSON document with no task group is still refused with IV-20', () => {
  const empty = documentWithGroups([])
  const text = JSON.stringify(empty)
  expect(checkOpen(empty, text)).toMatchObject({ ok: false, refusals: [{ rule: 'IV-20' }] })
})

// Spec: FR-067, IMPS-1074
it('UAT saveload F5 contrast: upper-case SCRIPT tags still open', async () => {
  const document = documentWithGroups()
  const elementId = 'embedded-document'
  const html = '<!DOCTYPE HTML><HTML><HEAD><TITLE>GRS</TITLE></HEAD><BODY><SCRIPT TYPE="module">boot()</SCRIPT></BODY></HTML>'
  const exported = await exportEmbeddedHtml({
    readAppShell: async () => ({ ok: true, appShell: { html, embeddedDocumentElementId: elementId, omittedElementIds: [] } }),
  }, document)
  if (!exported.ok) throw new Error(JSON.stringify(exported.fault))
  const shouted = exported.html.replace(/<script/g, '<SCRIPT').replace(/<\/script/g, '</SCRIPT')
  expect(shouted).toContain(`<SCRIPT`)
  expect(documentFromEmbeddedHtml(shouted, [elementId], VERSION)).toMatchObject({ ok: true })
})
