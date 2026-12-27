// DocumentCodec -- internal unit of the component.
//
// @unit      UF-289   (docs/spec/05-07-design.md, table T-075)
// @component DocumentCodec, layer Adapter (table T-062)
// @purity    pure

// Spec: AT-140, FR-101, HS-11, IMPS-993
// Why: the file names the shape this build writes, not the one it was read in (CR-851).
/** @purity pure */
function savedDocumentText(document: Document, savedAt: string): string {
  return jsonFromDocument(documentStampedAt(document, savedAt), writtenVersions())
}

/** @purity pure */
function writtenVersions(): WrittenVersions {
  const writerBuiltAt = PAGE_BUILT_AT
  return writerBuiltAt === null
    ? { grsJsonVersion: GREATEST_KNOWN_SCHEMA_VERSION }
    : { grsJsonVersion: GREATEST_KNOWN_SCHEMA_VERSION, writerBuiltAt }
}

interface WriteMoment {
  readonly savedAt: string
  readonly savedLocalAt: string
}

interface ExportedText {
  readonly text: string
  readonly unlistedNoticeCount: number
  readonly leftOutCount: number
}

// Spec: FR-096, AT-140, DV-12, EX-6, IMPS-994
/** @purity pure */
function exportedText(form: SaveFileForm, document: Document, moment: WriteMoment): ExportedText | null {
  switch (form) {
    case 'IO-2':
      return { text: savedDocumentText(document, moment.savedAt), unlistedNoticeCount: 0, leftOutCount: 0 }
    case 'IO-1': {
      const encoded = mspdiFromDocument(document, moment.savedLocalAt)
      return { text: encoded.text, unlistedNoticeCount: encoded.notices.length, leftOutCount: encoded.leftOut.length }
    }
    case 'IO-3':
    case 'IO-4':
    case 'IO-7':
      return null
  }
}

// Spec: DI-3
/** @purity pure */
function projectIdentityFromText(text: string): ProjectIdentity | null {
  // Trap: omit the version and documentFromJson silently answers notCompared.
  const read = documentFromJson(text, GREATEST_KNOWN_SCHEMA_VERSION)
  if (!read.ok) return null
  const project = read.document.scheduleData.project
  return { projectName: project?.name ?? null, projectId: project?.uid ?? null }
}
