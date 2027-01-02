// File: cr-995-saving-keeps-the-stacking-order-of-boxes.contract.test: Checks the order of overlapping boxes across a GRS JSON save.

import { expect, it } from 'vitest'

import { jsonFromDocument } from '../../src/adapter/document-codec/document-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import { importDocument } from '../../src/use-case/import-document/import-document'
import { checkOpen, readJson } from './codex-uat-codec-stage'
import { COMMENT_ID, HIGHLIGHT_ID, OTHER_COMMENT_ID, commentRow, documentWith, highlightRow } from './cr-777-stage'
import { CM_100, CM_101, accepted, commentIdsOf, highlightIdsOf, run } from './cr-786-stage'

const OTHER_HIGHLIGHT_ID = '77700000-0000-4000-8000-0000000000a2'
const THIRD_COMMENT_ID = '77700000-0000-4000-8000-000000000003'
const THIRD_HIGHLIGHT_ID = '77700000-0000-4000-8000-0000000000a3'
const FOURTH_COMMENT_ID = '77700000-0000-4000-8000-000000000004'
const FOURTH_HIGHLIGHT_ID = '77700000-0000-4000-8000-0000000000a4'

const BOX_ORDERS = [
  {
    order: 'descending',
    commentIds: [OTHER_COMMENT_ID, COMMENT_ID],
    highlightIds: [OTHER_HIGHLIGHT_ID, HIGHLIGHT_ID],
  },
  {
    order: 'nonmonotonic',
    commentIds: [OTHER_COMMENT_ID, COMMENT_ID, THIRD_COMMENT_ID],
    highlightIds: [HIGHLIGHT_ID, THIRD_HIGHLIGHT_ID, OTHER_HIGHLIGHT_ID],
  },
] as const

/** @purity pure */
function documentWithIds(commentIds: readonly string[], highlightIds: readonly string[]): Document {
  return documentWith(commentIds.map((id) => commentRow({ id })), highlightIds.map((id) => highlightRow({ id })))
}

/** @purity pure */
function overlappingBoxes(): Document {
  return documentWith(
    [commentRow(), commentRow({ id: OTHER_COMMENT_ID, text: 'Plan' })],
    [highlightRow(), highlightRow({ id: OTHER_HIGHLIGHT_ID })],
  )
}

/** @purity pure */
function reopened(text: string): Document {
  const opened = readJson(text)
  if (!checkOpen(opened, text).ok) throw new Error('The saved document failed import validation')
  return opened
}

// Spec: UC-011, FR-024, FR-019, IMPS-834
it.each(BOX_ORDERS)(
  'SCN-928 UC-011: saving and reopening preserve $order box ID sequences @UC-011.OK',
  ({ commentIds, highlightIds }) => {
    const document = documentWithIds(commentIds, highlightIds)
    const text = jsonFromDocument(document)
    const saved = JSON.parse(text) as Document
    expect.soft(commentIdsOf(saved)).toEqual(commentIds)
    expect.soft(highlightIdsOf(saved)).toEqual(highlightIds)
    const opened = reopened(text)
    expect.soft(commentIdsOf(opened)).toEqual(commentIds)
    expect(highlightIdsOf(opened)).toEqual(highlightIds)
  },
)

// Spec: UC-011, FR-024, FR-019, IMPS-834, CM-100
it('SCN-929 UC-011: the raised comment box stays in front after reopening @UC-011.OK', () => {
  const raised = accepted(run(overlappingBoxes(), { type: CM_100, commentBoxId: COMMENT_ID }))
  expect(commentIdsOf(raised)).toEqual([OTHER_COMMENT_ID, COMMENT_ID])
  expect(commentIdsOf(reopened(jsonFromDocument(raised)))).toEqual([OTHER_COMMENT_ID, COMMENT_ID])
})

// Spec: UC-011, FR-024, FR-019, IMPS-834, CM-101
it('SCN-934 UC-011: the raised highlight box stays in front after reopening @UC-011.OK', () => {
  const raised = accepted(run(overlappingBoxes(), { type: CM_101, highlightBoxId: HIGHLIGHT_ID }))
  expect(highlightIdsOf(raised)).toEqual([OTHER_HIGHLIGHT_ID, HIGHLIGHT_ID])
  expect(highlightIdsOf(reopened(jsonFromDocument(raised)))).toEqual([OTHER_HIGHLIGHT_ID, HIGHLIGHT_ID])
})

// Spec: FR-024, IMPS-834
it.each(BOX_ORDERS)('IMPS-834: a second save of $order boxes writes the same bytes, before and after reopening', ({ commentIds, highlightIds }) => {
  const document = documentWithIds(commentIds, highlightIds)
  const text = jsonFromDocument(document)
  expect(jsonFromDocument(document)).toBe(text)
  expect(jsonFromDocument(reopened(text))).toBe(text)
})

// Spec: FR-056, FR-024, IMPS-834
it('IMPS-834: a merged document keeps the held boxes, then the added boxes, each in its own order, after reopening', () => {
  const result = importDocument({
    current: documentWithIds([THIRD_COMMENT_ID, OTHER_COMMENT_ID], [THIRD_HIGHLIGHT_ID, OTHER_HIGHLIGHT_ID]),
    incoming: documentWithIds([FOURTH_COMMENT_ID, COMMENT_ID], [FOURTH_HIGHLIGHT_ID, HIGHLIGHT_ID]),
    format: 'grsJson', choice: 'merge', isValidationPassed: true,
    isAnotherOpenInProgress: false, isUnsavedEditsDiscardConfirmed: true, defaultSettings: {},
    importSessionId: 'cccccccc-0000-4000-8000-000000000995', merge: { mapping: { kind: 'allSame' } },
  })
  if (!result.ok) throw new Error(JSON.stringify(result.refusal))
  const opened = reopened(jsonFromDocument(result.document))
  expect(commentIdsOf(opened)).toEqual([THIRD_COMMENT_ID, OTHER_COMMENT_ID, FOURTH_COMMENT_ID, COMMENT_ID])
  expect(highlightIdsOf(opened)).toEqual([THIRD_HIGHLIGHT_ID, OTHER_HIGHLIGHT_ID, FOURTH_HIGHLIGHT_ID, HIGHLIGHT_ID])
})
