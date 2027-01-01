// File: FileGateway: The FileStore seam FileGateway reads and writes files through.
// @unit      UF-42   (docs/spec/05-07-design.md, table T-075)
// @component FileGateway, layer Adapter (table T-062)
// @purity    n/a
// @seam      FileStore, implemented in another layer (LR-5)

export type OpenRoute = 'chooser' | 'drop' | 'reopen' | 'baseline'

export type FileStoreFaultReason =
  | 'canceled'
  | 'permissionLost'
  | 'noOpenedFile'
  | 'unavailable'
  | 'readBroke'
  | 'writeBroke'
  | 'restoreFailed'
  | 'openedFileChosen'

export interface FileStoreFault {
  readonly reason: FileStoreFaultReason
  readonly what: string
}

export interface OpenedFileContent {
  readonly bytes: Uint8Array
  readonly fileName: string
}

export type OpenedFileState =
  | { readonly kind: 'none' }
  | { readonly kind: 'writable'; readonly fileName: string }
  | { readonly kind: 'permissionLost'; readonly fileName: string }

export type FileReading =
  | {
      readonly ok: true
      readonly file: OpenedFileContent
      readonly ignoredFileCount?: number
    }
  | { readonly ok: false; readonly fault: FileStoreFault }

export type FileWriting =
  | { readonly ok: true; readonly openedFile: OpenedFileState }
  | { readonly ok: false; readonly fault: FileStoreFault }

export type ChosenWriteDestination =
  | { readonly kind: 'empty' }
  | {
      readonly kind: 'occupied'
      readonly fileName: string
      readonly bytes: Uint8Array
    }

// Spec: IMPS-2140, QN-21
// Why: asked when the opened file no longer holds the content the document came from; true writes over the outside change.
export type ChangedFileAsk = () => Promise<boolean>

export interface ChosenFileWrite {
  readonly bytes: Uint8Array
  readonly suggestedFileName: string
  readonly extension: string
  readonly isBecomingOpenedFile: boolean
  // Spec: SX-3, RS-123
  // Why: a backup written into the opened file is lost at the next save, so the write is refused before any question.
  readonly isOpenedFileRefused?: boolean
  askToWriteOver(destination: ChosenWriteDestination): Promise<boolean>
  // Spec: IMPS-2141
  // Why: asked in place of askToWriteOver when the chosen file is the opened file and its content changed outside the page.
  askToWriteOverChange: ChangedFileAsk
}

export interface FileStore {
  readFileToOpen(route: OpenRoute): Promise<FileReading>

  adoptFileReadToOpen(): void

  forgetOpenedFile(): void

  readOpenedFileState(): Promise<OpenedFileState>

  restoreOpenedFilePermission(): Promise<OpenedFileState>

  overwriteOpenedFile(bytes: Uint8Array, askToWriteOverChange: ChangedFileAsk): Promise<FileWriting>

  writeChosenFile(write: ChosenFileWrite): Promise<FileWriting>

  // Why: optional: a host with no page (Node, a test's store) has no download to hand a file to.
  downloadFile?(fileName: string, bytes: Uint8Array): void
}
