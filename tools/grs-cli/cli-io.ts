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

export const BACKUP_SUFFIX = '.bak'
export const FILE_CHANGED_MESSAGE = 'the file changed while editing'

// Why: a conversion keeps a dated backup whatever the age of the last one; another edit keeps one after 15 minutes (IMPS-2253).
export type ScheduleBackupKind = 'ordinary' | 'withConversionBackup'

export class FileNotWrittenError extends Error {
  /** @purity pure */
  constructor(message: string, readonly folderPath: string, options?: ErrorOptions) {
    super(message, options)
  }
}

export interface Clock {
  readCurrentTime(): Date
  wait(milliseconds: number): void
}

export interface KeptPublicationFiles {
  readonly keptFileNames?: readonly string[]
}

export interface AutoBackup {
  readonly autoBackupName?: string
}

export interface AutoBackupCleanup {
  readonly deletedNames: readonly string[]
  readonly undeletedNames: readonly string[]
}

export type ScheduleWriteOutcome = KeptPublicationFiles & ((PublishedFileOutcome & AutoBackup)
  | (AutoBackup & { readonly kind: 'fileChanged'; readonly recoveryMessage?: string }))
export type ExportWriteOutcome = KeptPublicationFiles & (
  | (PublishedFileOutcome & { readonly path: string; readonly backupPath: string | null })
  | { readonly kind: 'fileExists'; readonly path: string }
  | { readonly kind: 'sourceChanged'; readonly recoveryMessage?: string }
  | { readonly kind: 'sourceAlias' | 'destinationNotFile' | 'destinationOutsideDirectory' })

export interface CliIo {
  resolveFilePath(path: string): string
  readFile(path: string): string
  readScheduleSnapshot(path: string): ScheduleFileSnapshot
  readStdin(): string
  writeFileIfUnchanged(file: ScheduleFile, replacement: string, backupKind?: ScheduleBackupKind): ScheduleWriteOutcome
  deleteOldAutoBackups(file: ScheduleFile, isCurrentFormat: (bytes: Buffer) => boolean): AutoBackupCleanup
  writeExport(fileName: string, content: string, canOverwrite: boolean, source: ScheduleFile): ExportWriteOutcome
  writeStdout(line: string): void
  writeStderr(line: string): void
  readCurrentTime(): Date
}

const YEAR_DIGITS = 4
const CLOCK_PART_DIGITS = 2

/** @purity semi-pure-mutable */
export function readLocalClockText(now: Date): string {
  const localParts = [
    now.getFullYear(), now.getMonth() + 1, now.getDate(),
    now.getHours(), now.getMinutes(), now.getSeconds(),
  ]
  const [year, month, day, hour, minute, second] =
    localParts.map((part, index) => String(part).padStart(index === 0 ? YEAR_DIGITS : CLOCK_PART_DIGITS, '0'))
  return `${year}-${month}-${day}T${hour}:${minute}:${second}`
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
