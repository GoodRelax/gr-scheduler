// File: node-io: Provides Node.js streams, file snapshots, and atomic file publication.

import { randomUUID } from 'node:crypto'
import {
  accessSync, chmodSync, chownSync, closeSync, constants, fstatSync, fsyncSync,
  mkdirSync, openSync, readFileSync, realpathSync, renameSync, statSync, writeFileSync, type BigIntStats,
} from 'node:fs'
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { cwd, stdin, stderr, stdout } from 'node:process'

import { deleteOldAutoBackups, checkRecentAutoBackup, placeAutoBackup } from './auto-backups'
import {
  FILE_CHANGED_MESSAGE, FileNotWrittenError, isSameFileIdentity, isSameFileOwner, backupPathOf, type AutoBackup, type CliIo, type Clock,
  type ExportWriteOutcome, type FileIdentity, type KeptPublicationFiles, type PublishedFileOutcome, type ScheduleBackupKind,
  type ScheduleFile, type ScheduleFileSnapshot, type ScheduleWriteOutcome,
} from './cli-io'
import {
  identityOf, isSameFileEntry, placeWithoutReplacing, readDirectoryEntry, removeFile, removeOwnedFile,
} from './file-entries'
import { fileErrorMessageOf, hasErrorCode, runNamedFileOperation, utf8TextOf } from './file-messages'
import {
  BackupConflictError, PublicationRecoveryError,
  publicationFileNameOf, publishStagedFile, type PublicationFiles,
} from './file-publication'

const TEMPORARY_FILE_MODE = 0o600
// Why: a new export reads like any file the person writes in the folder; the umask of the process still applies.
const NEW_EXPORT_FILE_MODE = 0o666
const WRITE_MODE_BITS = 0o222
const PERMISSION_MODE_BITS = 0o7777
const isPosix = process.platform !== 'win32'

class ScheduleChangedError extends Error {
  /** @purity pure */
  constructor() {
    super(FILE_CHANGED_MESSAGE)
  }
}

class AutoBackupKeptError extends Error {
  /** @purity pure */
  constructor(readonly autoBackupName: string, readonly writeError: unknown) {
    super(FILE_CHANGED_MESSAGE, { cause: writeError })
  }
}

// Why: another GoodRelax Scheduler Command Line Interface removes the dated backup of a failed write, and this write counted on that dated backup.
class AutoBackupGoneError extends Error {
  /** @purity pure */
  constructor() {
    super('the dated backup of another GoodRelax Scheduler Command Line Interface is gone')
  }
}

// Why: an export writes no schedule, so a schedule that GoodRelax Scheduler Command Line Interface cannot read again is no failure of the export folder.
class ExportSourceUnreadableError extends Error {}

type FileChangedOutcome = Extract<ScheduleWriteOutcome, { readonly kind: 'fileChanged' }>

interface ExportSource {
  readonly file: ScheduleFile
  readonly namedPath: string
}

/** @purity pure */
export function hasWriteModeBits(mode: number): boolean {
  return (mode & WRITE_MODE_BITS) !== 0
}

/** @purity pure */
function scheduleMetadataOf(entry: BigIntStats): Omit<ScheduleFileSnapshot, 'bytes'> {
  return {
    identity: identityOf(entry),
    owner: { uid: Number(entry.uid), gid: Number(entry.gid) },
    mode: Number(entry.mode) & PERMISSION_MODE_BITS,
  }
}

/** @purity pure */
function isScheduleMetadataUnchanged(entry: BigIntStats | undefined, snapshot: ScheduleFileSnapshot): entry is BigIntStats {
  if (entry === undefined || !entry.isFile()) return false
  const { identity, mode, owner } = scheduleMetadataOf(entry)
  return isSameFileIdentity(snapshot.identity, identity) && snapshot.mode === mode && isSameFileOwner(snapshot.owner, owner)
}

/** @purity pure */
function isExportPathInside(directory: string, path: string): boolean {
  const fromDirectory = relative(directory, path)
  return fromDirectory !== '' && fromDirectory !== '..' && !fromDirectory.startsWith(`..${sep}`) && !isAbsolute(fromDirectory)
}

/** @purity semi-pure-mutable */
function readFileEntry(path: string): BigIntStats | undefined {
  try {
    return statSync(path, { bigint: true, throwIfNoEntry: false })
  } catch (error) {
    if (hasErrorCode(error, 'ENOTDIR')) return undefined
    throw error
  }
}

/** @purity semi-pure-mutable */
function readFileIdentity(path: string): FileIdentity | undefined {
  const entry = readFileEntry(path)
  return entry === undefined ? undefined : identityOf(entry)
}

/** @purity semi-pure-mutable */
function readScheduleEntry(path: string): BigIntStats | undefined {
  try {
    return readFileEntry(path)
  } catch (error) {
    if (hasErrorCode(error, 'ELOOP')) throw new ScheduleChangedError()
    throw error
  }
}

/** @purity semi-pure-mutable */
function readScheduleSnapshot(path: string, expected?: ScheduleFileSnapshot): ScheduleFileSnapshot {
  const descriptor = openSync(path, 'r')
  try {
    const entry = fstatSync(descriptor, { bigint: true })
    if (expected !== undefined && !isScheduleMetadataUnchanged(entry, expected)) throw new ScheduleChangedError()
    return { ...scheduleMetadataOf(entry), bytes: readFileSync(descriptor) }
  } finally {
    closeSync(descriptor)
  }
}

// Spec: IMPS-2246
/** @purity semi-pure-mutable */
function checkWritable(path: string, givenName: string, mode: number): void {
  if (isPosix && !hasWriteModeBits(mode)) throw new Error(`${givenName} is read-only`)
  try {
    accessSync(path, constants.W_OK)
  } catch {
    throw new Error(`${givenName} is read-only`)
  }
}

/** @purity semi-pure-mutable */
function checkSchedulePaths(path: string, namedPath: string): void {
  try {
    if (realpathSync(namedPath) === path && realpathSync(path) === path) return
  } catch (error) {
    if (!hasErrorCode(error, 'ENOENT') && !hasErrorCode(error, 'ENOTDIR') && !hasErrorCode(error, 'ELOOP')) throw error
  }
  throw new ScheduleChangedError()
}

/** @purity semi-pure-mutable */
function checkScheduleUnchanged(file: ScheduleFile, namedPath: string, hasPassedWritableCheck = false): void {
  const { path, givenName, snapshot } = file
  const entry = readScheduleEntry(path)
  if (!isScheduleMetadataUnchanged(entry, snapshot)) throw new ScheduleChangedError()
  const namedEntry = readScheduleEntry(namedPath)
  if (namedEntry === undefined || !isSameFileIdentity(snapshot.identity, identityOf(namedEntry))) {
    throw new ScheduleChangedError()
  }
  try {
    if (!readScheduleSnapshot(path, snapshot).bytes.equals(snapshot.bytes)) throw new ScheduleChangedError()
  } catch (error) {
    if (hasErrorCode(error, 'ENOENT') || hasErrorCode(error, 'ENOTDIR') || hasErrorCode(error, 'EISDIR')
      || hasErrorCode(error, 'ELOOP')
      || ((hasErrorCode(error, 'EACCES') || hasErrorCode(error, 'EPERM'))
        && !isScheduleMetadataUnchanged(readScheduleEntry(path), snapshot))) {
      throw new ScheduleChangedError()
    }
    throw error
  }
  try {
    checkWritable(path, givenName, snapshot.mode)
  } catch (error) {
    if (hasPassedWritableCheck || !isScheduleMetadataUnchanged(readScheduleEntry(path), snapshot)) {
      throw new ScheduleChangedError()
    }
    throw error
  }
  checkSchedulePaths(path, namedPath)
  if (!isSameFileEntry(entry, readScheduleEntry(namedPath)) || !isSameFileEntry(entry, readScheduleEntry(path))) {
    throw new ScheduleChangedError()
  }
}

/** @purity semi-pure-mutable */
function chooseTemporaryFilePath(path: string): string {
  return join(dirname(path), `.grs-${randomUUID()}.tmp`)
}

/** @purity semi-pure-mutable */
function readBackupEntry(path: string, givenName: string): BigIntStats | undefined {
  const backup = readDirectoryEntry(backupPathOf(path))
  if (backup?.isDirectory()) throw new Error(`${backupPathOf(givenName)}: is a directory`)
  return backup
}

// Spec: IMPS-2256, IMPS-2269
/** @purity semi-pure-mutable */
function checkExportSourceChanged({ namedPath, file }: ExportSource): boolean {
  try {
    const { identity, bytes } = readScheduleSnapshot(namedPath)
    return !isSameFileIdentity(file.snapshot.identity, identity) || !bytes.equals(file.snapshot.bytes)
  } catch (error) {
    if (['ENOENT', 'ENOTDIR', 'EISDIR', 'ELOOP'].some((code) => hasErrorCode(error, code))) return true
    // Why: the export reports every error under the name of the export, so the name of the schedule is put here.
    throw new ExportSourceUnreadableError(fileErrorMessageOf(error, file.givenName, [namedPath, file.path]), { cause: error })
  }
}

/** @purity semi-pure-mutable */
function checkExportSource(path: string, source: ExportSource): 'sourceChanged' | 'sourceAlias' | undefined {
  const { identity } = source.file.snapshot
  if (checkExportSourceChanged(source)) return 'sourceChanged'
  if (isSameFileIdentity(identity, readFileIdentity(path))
    || isSameFileIdentity(identity, readFileIdentity(backupPathOf(path)))) return 'sourceAlias'
  return undefined
}

// Section: File publication

// Spec: IMPS-2269
/** @purity non-pure */
function runFileWrite<T>(folderPath: string, write: () => T): T {
  try {
    return write()
  } catch (error) {
    throw new FileNotWrittenError(error instanceof Error ? error.message : String(error), folderPath, { cause: error })
  }
}

/** @purity non-pure */
function runFilePublication<T extends object>(
  files: PublicationFiles,
  resolvedPaths: readonly string[],
  publish: (keepFile: (path: string) => void) => T,
): T & KeptPublicationFiles {
  const { givenName, directory } = files
  const keptFileNames: string[] = []
  /** @purity non-pure */
  const keepFile = (path: string): void => {
    keptFileNames.push(publicationFileNameOf(directory, path))
  }
  return runFileWrite(dirname(files.path), () => runNamedFileOperation(givenName, resolvedPaths,
    /** @purity non-pure */
    () => {
      try {
        const outcome = publish(keepFile)
        return keptFileNames.length === 0 ? outcome : { ...outcome, keptFileNames }
      } catch (error) {
        if (keptFileNames.length === 0) throw error
        const message = fileErrorMessageOf(error, givenName, resolvedPaths)
        const failureSentence = message.endsWith('.') ? message : `${message}.`
        throw new Error(`${failureSentence} Cleanup failed. Files remain at ${keptFileNames.join(', ')}.`, { cause: error })
      }
    },
  ))
}

/** @purity non-pure */
function stageAndPublishFile<T>(
  path: string,
  content: string | Buffer,
  publish: () => T,
  keepFile: (path: string) => void,
  prepare?: () => void,
  mode = TEMPORARY_FILE_MODE,
): T {
  const descriptor = openSync(path, 'wx', mode)
  try {
    try {
      writeFileSync(descriptor, content)
      prepare?.()
      fsyncSync(descriptor)
    } finally {
      closeSync(descriptor)
    }
    return publish()
  } finally {
    try {
      removeFile(path)
    } catch {
      keepFile(path)
    }
  }
}

/** @purity non-pure */
function keepScheduleMetadata(file: ScheduleFile, stagedPath: string): void {
  const { owner, mode } = file.snapshot
  if (isPosix && !isSameFileOwner(owner, statSync(stagedPath))) {
    try {
      chownSync(stagedPath, owner.uid, owner.gid)
    } catch {
      throw new Error(`cannot keep the owner of ${file.givenName}`)
    }
  }
  chmodSync(stagedPath, mode)
}

/** @purity non-pure */
function publishSchedule(
  files: PublicationFiles,
  file: ScheduleFile,
  namedPath: string,
  stagedBackupPath: string,
  checkAutoBackup: () => void,
): PublishedFileOutcome {
  const { path, givenName, stagedPath } = files
  checkScheduleUnchanged(file, namedPath, true)
  const previousBackup = readBackupEntry(path, givenName)
  // Spec: IMPS-2243
  if (previousBackup?.isFile()) checkWritable(backupPathOf(path), backupPathOf(givenName), Number(previousBackup.mode))
  return publishStagedFile(files, previousBackup === undefined ? 'backingUp' : 'keepingPreviousBackup', {
    backupSourcePath: stagedBackupPath,
    /** @purity non-pure */
    publishDestination(checkNewBackup) {
      checkAutoBackup()
      checkScheduleUnchanged(file, namedPath, true)
      checkNewBackup()
      renameSync(stagedPath, path)
    },
  })
}

// Spec: IMPS-2245
/** @purity pure */
function isOtherWriterError(error: unknown): boolean {
  return error instanceof ScheduleChangedError || error instanceof BackupConflictError
}

/** @purity pure */
function primaryErrorOf(error: unknown): unknown {
  return error instanceof PublicationRecoveryError ? error.primaryError : error
}

// Why: when only the backup changed, the message names the backup, so the person looks at the right file.
/** @purity pure */
function fileChangedOutcomeOf(error: unknown, isScheduleChanged: boolean): FileChangedOutcome {
  const primaryError = primaryErrorOf(error)
  return {
    kind: 'fileChanged',
    ...(primaryError instanceof BackupConflictError && !isScheduleChanged ? { message: primaryError.message } : {}),
    ...(error instanceof PublicationRecoveryError ? { recoveryMessage: error.recoveryMessage } : {}),
  }
}

// Spec: IMPS-2245, IMPS-2252
/** @purity pure */
function otherWriterOutcomeOf(error: unknown, isScheduleChanged: boolean): FileChangedOutcome | undefined {
  if (error instanceof AutoBackupKeptError) {
    return { ...fileChangedOutcomeOf(error.writeError, isScheduleChanged), autoBackupName: error.autoBackupName }
  }
  return isScheduleChanged || isOtherWriterError(primaryErrorOf(error)) ? fileChangedOutcomeOf(error, isScheduleChanged) : undefined
}

// Spec: IMPS-2245
/** @purity semi-pure-mutable */
function checkScheduleChanged(file: ScheduleFile, namedPath: string): boolean {
  try {
    checkScheduleUnchanged(file, namedPath)
    return false
  } catch (error) {
    return error instanceof ScheduleChangedError
  }
}

// Spec: IMPS-2250, IMPS-2252
// Why: the dated name appears only on complete bytes, so a stopped GoodRelax Scheduler Command Line Interface leaves no half-written dated backup.
/** @purity non-pure */
function keepAutoBackup<T extends object>(
  file: ScheduleFile,
  namedPath: string,
  stagedPath: string,
  directory: string,
  clock: Clock,
  keepFile: (path: string) => void,
  publish: () => T,
): T & AutoBackup {
  /** @purity pure */
  const nameOf = (backupPath: string): string => publicationFileNameOf(directory, backupPath)
  return stageAndPublishFile(stagedPath, file.snapshot.bytes, /** @purity non-pure */ () => {
    const { backupPath, identity } = placeAutoBackup(file.path, stagedPath, clock, nameOf)
    try {
      return { ...publish(), autoBackupName: nameOf(backupPath) }
    } catch (error) {
      // Why: another GoodRelax Scheduler Command Line Interface can have counted this dated backup and made none, so the backup may be the only one of the write that landed.
      if (isOtherWriterError(primaryErrorOf(error)) || checkScheduleChanged(file, namedPath)) throw new AutoBackupKeptError(nameOf(backupPath), error)
      try {
        removeOwnedFile(backupPath, identity)
      } catch {
        keepFile(backupPath)
      }
      throw error
    }
  }, keepFile, () => keepScheduleMetadata(file, stagedPath))
}

/** @purity non-pure */
function writeFileIfUnchanged(
  file: ScheduleFile,
  directory: string,
  replacement: string,
  clock: Clock,
  backupKind: ScheduleBackupKind = 'ordinary',
): ScheduleWriteOutcome {
  const { path, givenName, snapshot } = file
  const namedPath = resolve(directory, givenName)
  const stagedPath = chooseTemporaryFilePath(path)
  const stagedBackupPath = chooseTemporaryFilePath(path)
  const stagedAutoBackupPath = chooseTemporaryFilePath(path)
  const files = { path, givenName, stagedPath, directory }
  const resolvedPaths = [
    path, namedPath, backupPathOf(path), stagedPath, stagedBackupPath, stagedAutoBackupPath, backupPathOf(stagedPath),
  ]
  return runFilePublication<ScheduleWriteOutcome>(files, resolvedPaths,
    /** @purity non-pure */
    (keepFile) => {
      /** @purity non-pure */
      const write = (isAutoBackupNeeded: boolean, checkAutoBackup: () => void): PublishedFileOutcome & AutoBackup => {
        /** @purity non-pure */
        const publish = (): PublishedFileOutcome => publishSchedule(files, file, namedPath, stagedBackupPath, checkAutoBackup)
        return stageAndPublishFile(stagedPath, replacement,
          () => stageAndPublishFile(stagedBackupPath, snapshot.bytes,
            () => isAutoBackupNeeded ? keepAutoBackup(file, namedPath, stagedAutoBackupPath, directory, clock, keepFile, publish) : publish(),
            keepFile,
            () => keepScheduleMetadata(file, stagedBackupPath),
          ),
          keepFile,
          () => keepScheduleMetadata(file, stagedPath),
        )
      }
      try {
        checkScheduleUnchanged(file, namedPath)
        const now = clock.readCurrentTime()
        if (backupKind === 'withConversionBackup' || !checkRecentAutoBackup(path, now)) return write(true, () => {})
        try {
          return write(false, /** @purity semi-pure-mutable */ () => {
            // Spec: IMPS-2253
            // Why: the first clock reading stays in use, so a backup that only grew older still counts and a removed backup does not.
            if (!checkRecentAutoBackup(path, now)) throw new AutoBackupGoneError()
          })
        } catch (error) {
          if (!(error instanceof AutoBackupGoneError)) throw error
          return write(true, () => {})
        }
      } catch (error) {
        const outcome = otherWriterOutcomeOf(error, checkScheduleChanged(file, namedPath))
        if (outcome === undefined) throw error
        return outcome
      }
    },
  )
}

// Spec: IMPS-2256, IMPS-2257, IMPS-2258
/** @purity non-pure */
function publishExport(
  files: PublicationFiles,
  canOverwrite: boolean,
  source: ExportSource,
  stagedBackupPath: string,
  keepFile: (path: string) => void,
): ExportWriteOutcome {
  const { path, givenName, stagedPath } = files
  const existing = readDirectoryEntry(path)
  if (existing !== undefined && !existing.isFile()) return { kind: 'destinationNotFile' }
  const sourceProblem = checkExportSource(path, source)
  if (sourceProblem !== undefined) return { kind: sourceProblem }

  const shouldBackUp = canOverwrite && existing !== undefined
  const backupPath = backupPathOf(path)
  const previousBackup = shouldBackUp ? readBackupEntry(path, givenName) : undefined
  const writableBackup = previousBackup === undefined ? undefined : statSync(backupPath, { bigint: true })
  if (shouldBackUp) {
    checkWritable(path, givenName, Number(existing.mode))
    if (writableBackup !== undefined) checkWritable(backupPath, backupPathOf(givenName), Number(writableBackup.mode))
  }
  const replacedBytes = shouldBackUp ? readFileSync(path) : undefined
  const finalSourceProblem = checkExportSource(path, source)
  if (finalSourceProblem !== undefined) return { kind: finalSourceProblem }
  const finalDestination = readDirectoryEntry(path)
  if (finalDestination !== undefined && !finalDestination.isFile()) return { kind: 'destinationNotFile' }
  if (shouldBackUp && (!isSameFileEntry(existing, finalDestination)
    || !isSameFileEntry(previousBackup, readDirectoryEntry(backupPath))
    || !isSameFileEntry(writableBackup, readFileEntry(backupPath)))) {
    throw new Error(`${givenName}: export destination or backup changed during writable checks`)
  }
  const initialState = !shouldBackUp ? 'unbacked' : previousBackup === undefined ? 'backingUp' : 'keepingPreviousBackup'
  /** @purity non-pure */
  const publish = (backupSourcePath: string): PublishedFileOutcome => publishStagedFile(files, initialState, {
    backupSourcePath,
    /** @purity non-pure */
    publishDestination(checkNewBackup) {
      /** @purity semi-pure-mutable */
      const checkSourceUnchanged = (): void => {
        if (checkExportSourceChanged(source)) throw new ScheduleChangedError()
      }
      if (shouldBackUp && !isSameFileEntry(existing, readDirectoryEntry(path))) throw new Error(`${givenName}: another program changed the export`)
      checkSourceUnchanged()
      checkNewBackup()
      if (shouldBackUp) renameSync(stagedPath, path)
      else placeWithoutReplacing(stagedPath, path, checkSourceUnchanged)
    },
  })
  try {
    // Why: a backup that shares the inode of the export looks like the backup of another export, and the loser would remove the backup of the winner.
    const outcome = replacedBytes === undefined ? publish(stagedPath) : stageAndPublishFile(stagedBackupPath, replacedBytes,
      () => publish(stagedBackupPath), keepFile, () => keepExportMode(path, stagedBackupPath))
    return { ...outcome, path, backupPath: shouldBackUp ? backupPath : null }
  } catch (error) {
    if (!shouldBackUp && hasErrorCode(error, 'EEXIST')) return { kind: 'fileExists', path }
    if (!(primaryErrorOf(error) instanceof ScheduleChangedError)) throw error
    return error instanceof PublicationRecoveryError ? { kind: 'sourceChanged', recoveryMessage: error.recoveryMessage } : { kind: 'sourceChanged' }
  }
}

/** @purity non-pure */
function keepExportMode(path: string, stagedPath: string): void {
  const existing = readDirectoryEntry(path)
  if (existing?.isFile()) chmodSync(stagedPath, Number(existing.mode) & PERMISSION_MODE_BITS)
}

// Spec: IMPS-2255
// Trap: a link inside the folder can lead out, so the nearest existing folder is resolved before any folder is made.
/** @purity non-pure */
function makeExportFolder(realDirectory: string | undefined, folderPath: string): string | undefined {
  let nearestPath = folderPath
  while (readDirectoryEntry(nearestPath) === undefined && dirname(nearestPath) !== nearestPath) nearestPath = dirname(nearestPath)
  const realNearest = realpathSync(nearestPath)
  if (realDirectory !== undefined && realNearest !== realDirectory && !isExportPathInside(realDirectory, realNearest)) return undefined
  mkdirSync(folderPath, { recursive: true })
  return realpathSync(folderPath)
}

// Spec: IMPS-2256, IMPS-2269
/** @purity non-pure */
function runExportPublication(publish: () => ExportWriteOutcome): ExportWriteOutcome {
  try {
    return publish()
  } catch (error) {
    const primaryError = primaryErrorOf(error)
    if (!(primaryError instanceof ExportSourceUnreadableError)) throw error
    const recovery = error instanceof PublicationRecoveryError ? { recoveryMessage: error.recoveryMessage } : {}
    return { kind: 'sourceUnreadable', message: primaryError.message, ...recovery }
  }
}

/** @purity non-pure */
function writeExport(directory: string, givenName: string, content: string, canOverwrite: boolean, source: ExportSource): ExportWriteOutcome {
  const namedPath = resolve(directory, givenName)
  const namedParent = dirname(namedPath)
  // Spec: IMPS-2255
  // Why: a full path names its folder openly, so only a relative name stays inside the current directory.
  const realDirectory = isAbsolute(givenName) ? undefined : realpathSync(directory)
  const realParent = runFileWrite(namedParent, () => runNamedFileOperation(givenName, [directory, namedParent],
    () => makeExportFolder(realDirectory, namedParent),
  ))
  if (realParent === undefined) return { kind: 'destinationOutsideDirectory' }
  const path = join(realParent, basename(namedPath))
  if (realDirectory !== undefined && !isExportPathInside(realDirectory, path)) return { kind: 'destinationOutsideDirectory' }
  const stagedPath = chooseTemporaryFilePath(path)
  const stagedBackupPath = chooseTemporaryFilePath(path)
  const files = { path, givenName, stagedPath, directory: realDirectory ?? realParent }
  const resolvedPaths = [path, backupPathOf(path), stagedPath, stagedBackupPath, backupPathOf(stagedPath), source.namedPath, source.file.path]
  return runFilePublication(files, resolvedPaths,
    (keepFile) => stageAndPublishFile(stagedPath, content,
      () => runExportPublication(() => publishExport(files, canOverwrite, source, stagedBackupPath, keepFile)), keepFile,
      () => keepExportMode(path, stagedPath), NEW_EXPORT_FILE_MODE),
  )
}

const SYSTEM_CLOCK: Clock = Object.freeze({
  /** @purity semi-pure-mutable */
  readCurrentTime: () => new Date(),
  /** @purity non-pure */
  wait(milliseconds: number) {
    Atomics.wait(new Int32Array(new SharedArrayBuffer(Int32Array.BYTES_PER_ELEMENT)), 0, 0, milliseconds)
  },
})

/** @purity semi-pure-mutable */
export function createNodeIo(workingDirectory = cwd(), clock: Clock = SYSTEM_CLOCK): CliIo {
  const directory = resolve(workingDirectory)
  return {
    /** @purity semi-pure-mutable */
    resolveFilePath: (path) => realpathSync(resolve(directory, path)),
    /** @purity semi-pure-mutable */
    readFile: (path) => utf8TextOf(readFileSync(resolve(directory, path))),
    readScheduleSnapshot,
    /** @purity non-pure */
    readStdin: () => utf8TextOf(readFileSync(stdin.fd)),
    /** @purity non-pure */
    writeFileIfUnchanged: (file, replacement, backupKind) => writeFileIfUnchanged(file, directory, replacement, clock, backupKind),
    /** @purity non-pure */
    deleteOldAutoBackups(file, isCurrentFormat) {
      const { deletedPaths, undeletedPaths } = deleteOldAutoBackups(file.path, clock.readCurrentTime(), isCurrentFormat)
      return {
        deletedNames: deletedPaths.map((path) => publicationFileNameOf(directory, path)),
        undeletedNames: undeletedPaths.map((path) => publicationFileNameOf(directory, path)),
      }
    },
    /** @purity non-pure */
    writeExport(fileName, content, canOverwrite, file) {
      const source = { file, namedPath: resolve(directory, file.givenName) }
      return writeExport(directory, fileName, content, canOverwrite, source)
    },
    /** @purity non-pure */
    writeStdout(line) {
      stdout.write(`${line}\n`)
    },
    /** @purity non-pure */
    writeStderr(line) {
      stderr.write(`${line}\n`)
    },
    /** @purity semi-pure-mutable */
    readCurrentTime: () => clock.readCurrentTime(),
  }
}
