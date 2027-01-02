// File: FileGateway: Reads and writes document files through the FileStore seam.
// @unit      UF-41   (docs/spec/05-07-design.md, table T-075)
// @component FileGateway, layer Adapter (table T-062)
// @purity    semi-pure-mutable
// @publishes table T-064 row PI-22

import type {
  ChangedFileAsk,
  ChosenFileWrite,
  ChosenWriteDestination,
  FileStore,
  FileStoreFaultReason,
  OpenedFileState,
  OpenRoute,
} from './file-store'
import {
  bytesOfContent,
  destinationIdentity,
  fault,
  faultOfStore,
  isDestinationAlreadyThere,
  isRoundTripForm,
  isSameDocument,
  openedOf,
  savingOfWriting,
  textOfBytes,
} from './file-gateway-results'

export type {
  ChangedFileAsk,
  ChosenFileWrite,
  ChosenWriteDestination,
  FileReading,
  FileStore,
  FileStoreFault,
  FileStoreFaultReason,
  FileWriting,
  OpenedFileContent,
  OpenedFileState,
  OpenRoute,
} from './file-store'

export type DocumentFileFaultReason =
  | FileStoreFaultReason
  | 'notUtf8'
  | 'notAnOverwriteTarget'

export interface DocumentFileFault {
  readonly reason: DocumentFileFaultReason
  readonly what: string
}

export interface OpenedDocumentFile {
  readonly text: string
  readonly byteLength: number
  readonly fileName: string
}

export type DocumentFileOpening =
  | {
      readonly ok: true
      readonly file: OpenedDocumentFile
      readonly ignoredFileCount: number
    }
  | { readonly ok: false; readonly fault: DocumentFileFault }

export type SaveFileContent =
  | { readonly text: string }
  | { readonly bytes: Uint8Array }

export interface ProjectIdentity {
  readonly projectName: string | null
  readonly projectId: string | null
}

export interface DocumentIdentity extends ProjectIdentity {
  readonly fileName: string | null
}

export type DocumentFileSaveRequest =
  | {
      readonly destination: 'openedFile'
      readonly content: SaveFileContent
      readonly form: SaveFileForm
      // Spec: IMPS-2140, QN-21
      readonly confirmChangedOverwrite: ChangedFileAsk
    }
  | ChosenFileSaveRequest

export interface ChosenFileSaveRequest {
  readonly destination: 'chosenFile'
  readonly content: SaveFileContent
  readonly form: SaveFileForm
  readonly suggestedFileName: string
  readonly extension: string
  readonly identity: DocumentIdentity
  projectIdentityFromText(text: string): ProjectIdentity | null
  confirmOverwrite(): Promise<boolean>
  // Spec: IMPS-2141, QN-21
  confirmChangedOverwrite: ChangedFileAsk
}

export type DocumentFileSaving =
  | { readonly ok: true; readonly openedFile: OpenedFileState }
  | { readonly ok: false; readonly fault: DocumentFileFault }


// Spec: OP-2, OP-11
/** @purity semi-pure-mutable */
export async function openDocumentFile(
  store: FileStore,
  route: OpenRoute,
): Promise<DocumentFileOpening> {
  const reading = await store.readFileToOpen(route)
  if (!reading.ok) return { ok: false, fault: faultOfStore(reading.fault) }

  const decoded = textOfBytes(reading.file.bytes)
  if (!decoded.ok) return { ok: false, fault: fault('notUtf8', decoded.what) }

  return {
    ok: true,
    file: openedOf(reading.file, decoded.text),
    ignoredFileCount: reading.ignoredFileCount ?? 0,
  }
}

// Spec: IMPS-1052
/** @purity non-pure */
async function askToWriteOver(
  request: ChosenFileSaveRequest,
  destination: ChosenWriteDestination,
): Promise<boolean> {
  if (!isDestinationAlreadyThere(destination)) return true

  const there = destinationIdentity(destination, request.projectIdentityFromText)
  if (there !== null && isSameDocument(request.identity, there)) return true

  return await request.confirmOverwrite()
}

// Spec: FR-060, FR-096, IMPS-969, IMPS-2140, IMPS-2141
/** @purity non-pure */
export async function saveDocumentFile(
  store: FileStore,
  request: DocumentFileSaveRequest,
): Promise<DocumentFileSaving> {
  const bytes = bytesOfContent(request.content)

  if (request.destination === 'chosenFile') {
    const write: ChosenFileWrite = {
      bytes,
      suggestedFileName: request.suggestedFileName,
      extension: request.extension,
      isBecomingOpenedFile: isRoundTripForm(request.form),
      // Why: asked by the store once the destination is open, so it is read only once.
      askToWriteOver: (destination) => askToWriteOver(request, destination),
      askToWriteOverChange: request.confirmChangedOverwrite,
    }
    return savingOfWriting(await store.writeChosenFile(write))
  }

  if (!isRoundTripForm(request.form)) {
    return {
      ok: false,
      fault: fault(
        'notAnOverwriteTarget',
        'table T-340 counts only a GRS JSON write as a save, so no other form stands as the file FR-060 writes over',
      ),
    }
  }
  return savingOfWriting(await store.overwriteOpenedFile(bytes, request.confirmChangedOverwrite))
}

// <generated -- do not edit by hand>
// Single source of truth:
//   docs/spec/01-04-requirements.md (table T-024)
// Rebuild: npm run gen   ||   npm run gen:check fails on drift.
// Spec: T-024, FR-096
export type SaveFileForm = 'IO-2' | 'IO-1' | 'IO-7' | 'IO-3' | 'IO-4'
// </generated>
