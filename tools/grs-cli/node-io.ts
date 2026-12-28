// File: node-io: Provides Node.js streams, file snapshots, and atomic file publication.

import { randomUUID } from 'node:crypto'
import {
  accessSync, chmodSync, chownSync, closeSync, constants, fstatSync, fsyncSync, linkSync, lstatSync,
  openSync, readFileSync, realpathSync, renameSync, rmSync, statSync, writeFileSync, type BigIntStats,
} from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { cwd, stdin, stderr, stdout } from 'node:process'

import {
  isSameFileIdentity, isSameFileOwner, type CliIo, type ExportWriteOutcome, type FileIdentity,
  type PublishedFileOutcome, type ScheduleFile, type ScheduleFileSnapshot, type ScheduleWriteOutcome,
} from './cli-io'
import { hasErrorCode, runNamedFileOperation } from './file-messages'
import { BACKUP_SUFFIX, publishStagedFile, type PublicationFiles } from './file-publication'

const TEMPORARY_FILE_MODE = 0o600
const WRITE_MODE_BITS = 0o222
const PERMISSION_MODE_BITS = 0o7777
const isPosix = process.platform !== 'win32'

class ScheduleChangedError extends Error {}

interface ExportSource {
  readonly file: ScheduleFile
  readonly namedPath: string
}

/** @purity pure */
export function hasWriteModeBits(mode: number): boolean {
  return (mode & WRITE_MODE_BITS) !== 0
}

/** @purity pure */
function identityOf({ dev, ino }: BigIntStats): FileIdentity {
  return { device: dev, inode: ino }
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
function isScheduleMetadataUnchanged(entry: BigIntStats | undefined, snapshot: ScheduleFileSnapshot): boolean {
  if (entry === undefined || !entry.isFile()) return false
  const { identity, mode, owner } = scheduleMetadataOf(entry)
  return isSameFileIdentity(snapshot.identity, identity) && snapshot.mode === mode && isSameFileOwner(snapshot.owner, owner)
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
function checkScheduleUnchanged(file: ScheduleFile, namedPath: string, hasPassedWritableCheck = false): void {
  const { path, givenName, snapshot } = file
  if (!isScheduleMetadataUnchanged(readFileEntry(path), snapshot)
    || !isSameFileIdentity(snapshot.identity, readFileIdentity(namedPath))) {
    throw new ScheduleChangedError()
  }
  try {
    if (!readScheduleSnapshot(path, snapshot).bytes.equals(snapshot.bytes)) throw new ScheduleChangedError()
  } catch (error) {
    if (hasErrorCode(error, 'ENOENT') || hasErrorCode(error, 'ENOTDIR') || hasErrorCode(error, 'EISDIR')
      || ((hasErrorCode(error, 'EACCES') || hasErrorCode(error, 'EPERM'))
        && !isScheduleMetadataUnchanged(readFileEntry(path), snapshot))) {
      throw new ScheduleChangedError()
    }
    throw error
  }
  try {
    checkWritable(path, givenName, snapshot.mode)
  } catch (error) {
    if (hasPassedWritableCheck || !isScheduleMetadataUnchanged(readFileEntry(path), snapshot)) {
      throw new ScheduleChangedError()
    }
    throw error
  }
}

/** @purity semi-pure-mutable */
function chooseTemporaryFilePath(path: string): string {
  return join(dirname(path), `.grs-${randomUUID()}.tmp`)
}

/** @purity semi-pure-mutable */
function readBackupEntry(path: string, givenName: string): ReturnType<typeof lstatSync> | undefined {
  const backup = lstatSync(`${path}${BACKUP_SUFFIX}`, { throwIfNoEntry: false })
  if (backup?.isDirectory()) throw new Error(`${givenName}${BACKUP_SUFFIX}: is a directory`)
  return backup
}

/** @purity semi-pure-mutable */
function checkExportSource(path: string, source: ExportSource): 'sourceChanged' | 'sourceAlias' | undefined {
  const { namedPath, file } = source
  const { identity } = file.snapshot
  if (!isSameFileIdentity(identity, readFileIdentity(namedPath))) return 'sourceChanged'
  if (isSameFileIdentity(identity, readFileIdentity(path))
    || isSameFileIdentity(identity, readFileIdentity(`${path}${BACKUP_SUFFIX}`))) return 'sourceAlias'
  return undefined
}

// Section: File publication

/** @purity non-pure */
function stageAndPublishFile<T>(path: string, content: string | Buffer, publish: () => T, prepare?: () => void): T {
  const descriptor = openSync(path, 'wx', TEMPORARY_FILE_MODE)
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
    rmSync(path, { force: true })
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
): PublishedFileOutcome {
  const { path, givenName, stagedPath } = files
  const previousBackup = readBackupEntry(path, givenName)
  checkScheduleUnchanged(file, namedPath, true)
  return publishStagedFile(files, previousBackup === undefined ? 'backingUp' : 'keepingPreviousBackup', {
    /** @purity non-pure */
    backUpDestination: (backupPath) => renameSync(stagedBackupPath, backupPath),
    /** @purity non-pure */
    publishDestination() {
      checkScheduleUnchanged(file, namedPath, true)
      renameSync(stagedPath, path)
    },
    /** @purity non-pure */
    restoreDestination: (backupPath) => rmSync(backupPath, { force: true }),
  })
}

/** @purity non-pure */
function writeFileIfUnchanged(file: ScheduleFile, directory: string, replacement: string): ScheduleWriteOutcome {
  const { path, givenName, snapshot } = file
  const namedPath = resolve(directory, givenName)
  const stagedPath = chooseTemporaryFilePath(path)
  const stagedBackupPath = chooseTemporaryFilePath(path)
  const files = { path, givenName, stagedPath, directory }
  const resolvedPaths = [path, namedPath, `${path}${BACKUP_SUFFIX}`, stagedPath, stagedBackupPath, `${stagedPath}${BACKUP_SUFFIX}`]
  return runNamedFileOperation(givenName, resolvedPaths,
    /** @purity non-pure */
    () => {
      try {
        checkScheduleUnchanged(file, namedPath)
        return stageAndPublishFile(stagedPath, replacement,
          () => stageAndPublishFile(stagedBackupPath, snapshot.bytes, () => publishSchedule(files, file, namedPath, stagedBackupPath)),
          () => keepScheduleMetadata(file, stagedPath),
        )
      } catch (error) {
        if (error instanceof ScheduleChangedError) return { kind: 'fileChanged' }
        throw error
      }
    },
  )
}

/** @purity non-pure */
function publishExport(files: PublicationFiles, canOverwrite: boolean, source: ExportSource): ExportWriteOutcome {
  const { path, givenName, stagedPath } = files
  const existing = lstatSync(path, { throwIfNoEntry: false })
  if (existing?.isSymbolicLink()) return { kind: 'destinationSymlink' }
  const sourceProblem = checkExportSource(path, source)
  if (sourceProblem !== undefined) return { kind: sourceProblem }

  const shouldBackUp = canOverwrite && existing !== undefined
  const backupPath = `${path}${BACKUP_SUFFIX}`
  const previousBackup = shouldBackUp ? readBackupEntry(path, givenName) : undefined
  if (shouldBackUp) {
    if (existing.isDirectory()) throw new Error(`${givenName}: is a directory`)
    checkWritable(path, givenName, statSync(path).mode)
    if (previousBackup !== undefined) checkWritable(backupPath, `${givenName}${BACKUP_SUFFIX}`, statSync(backupPath).mode)
  }
  const initialState = !shouldBackUp ? 'unbacked' : previousBackup === undefined ? 'backingUp' : 'keepingPreviousBackup'
  if (lstatSync(path, { throwIfNoEntry: false })?.isSymbolicLink()) return { kind: 'destinationSymlink' }
  const finalSourceProblem = checkExportSource(path, source)
  if (finalSourceProblem !== undefined) return { kind: finalSourceProblem }
  try {
    return publishStagedFile(files, initialState, {
      /** @purity non-pure */
      backUpDestination: (backup) => renameSync(path, backup),
      /** @purity non-pure */
      publishDestination() {
        if (shouldBackUp) renameSync(stagedPath, path)
        else linkSync(stagedPath, path)
      },
      /** @purity non-pure */
      restoreDestination: (backup) => renameSync(backup, path),
    })
  } catch (error) {
    if (!shouldBackUp && hasErrorCode(error, 'EEXIST')) return { kind: 'fileExists' }
    throw error
  }
}

/** @purity non-pure */
function writeExport(directory: string, givenName: string, content: string, canOverwrite: boolean, source: ExportSource): ExportWriteOutcome {
  const path = resolve(directory, givenName.replaceAll('\\', '/'))
  const stagedPath = chooseTemporaryFilePath(path)
  const files = { path, givenName, stagedPath, directory }
  const resolvedPaths = [path, `${path}${BACKUP_SUFFIX}`, stagedPath, `${stagedPath}${BACKUP_SUFFIX}`, source.namedPath, source.file.path]
  return runNamedFileOperation(givenName, resolvedPaths,
    () => stageAndPublishFile(stagedPath, content, () => publishExport(files, canOverwrite, source)),
  )
}

/** @purity semi-pure-mutable */
export function nodeIo(workingDirectory = cwd()): CliIo {
  const directory = resolve(workingDirectory)
  return {
    /** @purity semi-pure-mutable */
    resolveFilePath: (path) => realpathSync(resolve(directory, path)),
    /** @purity semi-pure-mutable */
    readFile: (path) => readFileSync(resolve(directory, path), 'utf8'),
    readScheduleSnapshot,
    /** @purity non-pure */
    readStdin: () => readFileSync(stdin.fd, 'utf8'),
    /** @purity non-pure */
    writeFileIfUnchanged: (file, replacement) => writeFileIfUnchanged(file, directory, replacement),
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
    readCurrentTime: () => new Date(),
  }
}
