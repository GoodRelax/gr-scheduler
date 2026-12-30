// File: cli-io: Defines the file snapshots and I/O operations used by the CLI.

export interface FileIdentity {
  readonly device: bigint
  readonly inode: bigint
}

export interface FileOwner<OwnerId extends number | bigint = number> {
  readonly uid: OwnerId
  readonly gid: OwnerId
}

export interface ScheduleFileSnapshot {
  readonly bytes: Buffer
  readonly identity: FileIdentity
  readonly owner: FileOwner
  readonly mode: number
}

export interface ScheduleFile {
  readonly path: string
  readonly givenName: string
  readonly snapshot: ScheduleFileSnapshot
}

export type PublishedFileOutcome =
  | { readonly kind: 'published' }
  | { readonly kind: 'publishedWithKeptBackup'; readonly keptBackupName: string }

export const FILE_CHANGED_MESSAGE = 'the file changed while editing'

export type ScheduleBackupKind = 'ordinary' | 'withVersionOneCopy'

export interface KeptPublicationFiles {
  readonly keptFileNames?: readonly string[]
}

export type ScheduleWriteOutcome = KeptPublicationFiles & (PublishedFileOutcome
  | { readonly kind: 'fileChanged'; readonly recoveryMessage?: string })
export type ExportWriteOutcome = KeptPublicationFiles & (PublishedFileOutcome
  | { readonly kind: 'fileExists' | 'sourceAlias' | 'sourceChanged' | 'destinationSymlink' | 'destinationOutsideDirectory' })

export interface CliIo {
  resolveFilePath(path: string): string
  readFile(path: string): string
  readScheduleSnapshot(path: string): ScheduleFileSnapshot
  readStdin(): string
  writeFileIfUnchanged(file: ScheduleFile, replacement: string, backupKind?: ScheduleBackupKind): ScheduleWriteOutcome
  writeExport(fileName: string, content: string, canOverwrite: boolean, source: ScheduleFile): ExportWriteOutcome
  writeStdout(line: string): void
  writeStderr(line: string): void
  readCurrentTime(): Date
}

/** @purity pure */
export function isSameFileIdentity(expected: FileIdentity, observed: FileIdentity | undefined): boolean {
  return observed !== undefined && expected.device === observed.device && expected.inode === observed.inode
}

/** @purity pure */
export function isSameFileOwner<OwnerId extends number | bigint>(
  expected: FileOwner<OwnerId>,
  observed: FileOwner<NoInfer<OwnerId>>,
): boolean {
  return expected.uid === observed.uid && expected.gid === observed.gid
}
