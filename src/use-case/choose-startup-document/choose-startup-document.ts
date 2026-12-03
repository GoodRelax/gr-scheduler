// File: ChooseStartupDocument: the first document to open at startup.
// @unit      UF-23   (docs/spec/05-07-design.md, table T-075)
// @component ChooseStartupDocument, layer UseCase (table T-062)
// @purity    pure
// @publishes table T-064 row PI-14

import type { Document } from '../../entity/document-model/document/document'
import { validateImportedDocument } from '../validate-imported-document/validate-imported-document'

export type StartupRow = 'BT-1' | 'BT-2' | 'BT-4'

export type HandedCandidate =
  | { readonly kind: 'none' }
  | { readonly kind: 'read'; readonly document: Document }
  | { readonly kind: 'unreadable' }

// Why: the embedded slot answers what a handed file answers, and also a count of entries a handed file cannot have.
export type EmbeddedCandidate =
  | HandedCandidate
  | { readonly kind: 'entryCountNotOne'; readonly entryCount: number }

export interface StartupCandidates {
  readonly embedded: EmbeddedCandidate
  readonly handed: HandedCandidate
  readonly template: Document
}

export type StartupNoticeCode =
  | 'embeddedUnreadable'
  | 'embeddedEntryCountNotOne'
  | 'handedUnreadable'

export interface StartupNotice {
  readonly row: StartupRow
  readonly rule: string
  readonly code: StartupNoticeCode
}

export interface StartupChoice {
  readonly row: StartupRow
  readonly document: Document
  readonly notices: readonly StartupNotice[]
}

/** @purity pure */
function noticesOfCandidates(candidates: StartupCandidates, isEmbeddedRefused: boolean): readonly StartupNotice[] {
  const notices: StartupNotice[] = []

  if (candidates.embedded.kind === 'unreadable' || isEmbeddedRefused) {
    notices.push({ row: 'BT-1', rule: 'FR-067', code: 'embeddedUnreadable' })
  }
  if (candidates.embedded.kind === 'entryCountNotOne') {
    notices.push({ row: 'BT-1', rule: 'FR-067', code: 'embeddedEntryCountNotOne' })
  }

  if (candidates.handed.kind === 'unreadable') {
    notices.push({ row: 'BT-2', rule: 'FR-076', code: 'handedUnreadable' })
  }

  return notices
}

// Spec: FR-023, OP-5, BT-1
// Why: the page already holds the embedded text, so no byte length is weighed; S-113 bounds what a person hands in.
/** @purity pure */
function isRefusedEmbedded(embedded: EmbeddedCandidate): boolean {
  if (embedded.kind !== 'read') return false
  return !validateImportedDocument({ document: embedded.document, byteLength: 0, emptyRowTaskUids: [] }).ok
}

// Spec: BO-2, T-034, IMPS-1072, FR-023
// Why: an embedded document that breaks a row of table T-220 is told as unreadable and the next row is opened.
/** @purity pure */
export function chooseStartupDocument(candidates: StartupCandidates): StartupChoice {
  const embedded = candidates.embedded
  const isEmbeddedRefused = isRefusedEmbedded(embedded)
  const order: readonly (readonly [StartupRow, Document | null])[] = [
    ['BT-1', embedded.kind === 'read' && !isEmbeddedRefused ? embedded.document : null],
    ['BT-2', candidates.handed.kind === 'read' ? candidates.handed.document : null],
    ['BT-4', candidates.template],
  ]

  const won = order.find((entry) => entry[1] !== null)
  const row = won === undefined ? 'BT-4' : won[0]
  const document = won === undefined || won[1] === null ? candidates.template : won[1]

  return { row, document, notices: noticesOfCandidates(candidates, isEmbeddedRefused) }
}
