// File: DocumentCodec: writes the text of each save and export form (table T-024) -- the versions written, the GRS JSON and MSPDI text, and the project identity read back from a GRS JSON text.
// @unit      UF-289  (docs/spec/05-07-design.md, table T-075)
// @component DocumentCodec, layer Adapter (table T-062)
// @purity    pure

import type { Document } from '../../entity/document-model/document/document'
import { documentFromJson, jsonFromDocument, type WrittenVersions } from './json-codec'
import { mspdiFromDocument } from './mspdi-codec'

// Spec: AT-140, FR-101, HS-11, IMPS-993
// Why: the file names the shape this build writes, not the one it was read in (CR-851).
// Trap: stamps nothing; the shell hands in the document it stamped (PI-52).
/** @purity pure */
export function savedDocumentText(stamped: Document, versions: WrittenVersions): string {
  return jsonFromDocument(stamped, versions)
}

/** @purity pure */
export function writtenVersions(greatestKnownVersion: string, writerBuiltAt: string | null): WrittenVersions {
  return writerBuiltAt === null
    ? { grsJsonVersion: greatestKnownVersion }
    : { grsJsonVersion: greatestKnownVersion, writerBuiltAt }
}

export interface WriteMoment {
  readonly stamped: Document
  readonly savedLocalAt: string
  readonly versions: WrittenVersions
}

export interface ExportedText {
  readonly text: string
  readonly unlistedNoticeCount: number
  readonly leftOutCount: number
  // Spec: EX-60, RS-143
  readonly urlLeftOutCount: number
}

// Spec: FR-096, AT-140, DV-12, EX-6, IMPS-994
// Why: keyed by the row of table T-024, as extensionOfFormat is; a picture or a page form writes no text here.
/** @purity pure */
export function exportedText(specTableRowId: string, document: Document, moment: WriteMoment): ExportedText | null {
  switch (specTableRowId) {
    case 'IO-2':
      return { text: savedDocumentText(moment.stamped, moment.versions), unlistedNoticeCount: 0, leftOutCount: 0, urlLeftOutCount: 0 }
    case 'IO-1': {
      const encoded = mspdiFromDocument(document, moment.savedLocalAt)
      return { text: encoded.text, unlistedNoticeCount: encoded.notices.length, leftOutCount: encoded.leftOut.length, urlLeftOutCount: encoded.urlsLeftOut.length }
    }
    default:
      return null
  }
}

// Spec: DI-3
/** @purity pure */
export function projectIdentityFromText(
  text: string,
  greatestKnownVersion: string,
): { readonly projectName: string | null; readonly projectId: string | null } | null {
  // Trap: omit the version and documentFromJson silently answers notCompared.
  const read = documentFromJson(text, greatestKnownVersion)
  if (!read.ok) return null
  const project = read.document.scheduleData.project
  return { projectName: project?.name ?? null, projectId: project?.uid ?? null }
}
