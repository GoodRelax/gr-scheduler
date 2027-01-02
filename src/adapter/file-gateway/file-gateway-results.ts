// File: FileGateway: builds the results and the refusals of an open and a write, and judges the destination of a write.
// @unit      UF-294  (docs/spec/05-07-design.md, table T-075)
// @component FileGateway, layer Adapter (table T-062)
// @purity    pure

import type { ChosenWriteDestination, FileStoreFault, FileWriting, OpenedFileContent } from './file-store'
import type {
  DocumentFileFault,
  DocumentFileFaultReason,
  DocumentFileSaving,
  DocumentIdentity,
  OpenedDocumentFile,
  ProjectIdentity,
  SaveFileContent,
  SaveFileForm,
} from './file-gateway'

const ROUND_TRIP_FORMS: readonly SaveFileForm[] = ['IO-2']

// Spec: SX-2, IO-2
/** @purity pure */
export function isRoundTripForm(form: SaveFileForm): boolean {
  return ROUND_TRIP_FORMS.includes(form)
}

// Spec: IMPS-880
/** @purity pure */
export function bytesOfContent(content: SaveFileContent): Uint8Array {
  return 'text' in content ? new TextEncoder().encode(content.text) : content.bytes
}

// Trap: ignoreBOM keeps a leading BOM for the codecs to drop; change them together.
/** @purity pure */
export function textOfBytes(
  bytes: Uint8Array,
): { readonly ok: true; readonly text: string } | { readonly ok: false; readonly what: string } {
  const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true })
  try {
    return { ok: true, text: decoder.decode(bytes) }
  } catch (why) {
    return { ok: false, what: why instanceof Error ? why.message : String(why) }
  }
}

/** @purity pure */
export function fault(reason: DocumentFileFaultReason, what: string): DocumentFileFault {
  return { reason, what }
}

/** @purity pure */
export function faultOfStore(storeFault: FileStoreFault): DocumentFileFault {
  return fault(storeFault.reason, storeFault.what)
}

/** @purity pure */
export function savingOfWriting(writing: FileWriting): DocumentFileSaving {
  return writing.ok
    ? { ok: true, openedFile: writing.openedFile }
    : { ok: false, fault: faultOfStore(writing.fault) }
}

/** @purity pure */
export function openedOf(file: OpenedFileContent, text: string): OpenedDocumentFile {
  return { text, byteLength: file.bytes.byteLength, fileName: file.fileName }
}

// Spec: DI-1, DI-2
/** @purity pure */
export function isSameDocument(here: DocumentIdentity, there: DocumentIdentity): boolean {
  const isEitherProjectUnnamed =
    here.projectName === null ||
    here.projectId === null ||
    there.projectName === null ||
    there.projectId === null
  if (isEitherProjectUnnamed) return false
  if (here.fileName === null || there.fileName === null) return false

  return (
    here.fileName === there.fileName &&
    here.projectName === there.projectName &&
    here.projectId === there.projectId
  )
}

// Spec: DI-6
// Why: judged by byte count, not by arm: a file a chooser just created looks empty.
/** @purity pure */
export function isDestinationAlreadyThere(destination: ChosenWriteDestination): boolean {
  return destination.kind === 'occupied' && destination.bytes.byteLength > 0
}

// Spec: DI-3
/** @purity pure */
export function destinationIdentity(
  destination: ChosenWriteDestination,
  projectIdentityFromText: (text: string) => ProjectIdentity | null,
): DocumentIdentity | null {
  if (destination.kind === 'empty') return null

  const decoded = textOfBytes(destination.bytes)
  if (!decoded.ok) return null

  const project = projectIdentityFromText(decoded.text)
  if (project === null) return null

  return {
    fileName: destination.fileName,
    projectName: project.projectName,
    projectId: project.projectId,
  }
}
