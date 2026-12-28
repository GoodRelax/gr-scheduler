// File: node-io: Provides Node.js streams and atomic file writes.

import { randomUUID } from 'node:crypto'
import {
  accessSync, chmodSync, closeSync, constants, fsyncSync, linkSync, lstatSync, openSync, readFileSync,
  realpathSync, renameSync, rmSync, statSync, writeFileSync,
} from 'node:fs'
import { basename, resolve } from 'node:path'
import { stdin, stderr, stdout } from 'node:process'

import { backupNotRestoredMessage } from '../../src/adapter/mcp-tool-translator/mcp-tool-translator'
import type { CliIo } from './grs-cli-core'

const BACKUP_SUFFIX = '.bak'
const TEMPORARY_FILE_MODE = 0o600

type ExportPublicationState = 'unbacked' | 'backedUp' | 'published' | 'failed' | 'restoring'
type ExportPublicationEvent = 'Published' | 'PublishFailed'

const exportPublicationStateMachine = Object.freeze({
  unbacked: Object.freeze({ Published: 'published', PublishFailed: 'failed' }),
  backedUp: Object.freeze({ Published: 'published', PublishFailed: 'restoring' }),
} as const) satisfies Partial<Record<ExportPublicationState, Readonly<Record<ExportPublicationEvent, ExportPublicationState>>>>
type ExportPublicationSourceState = keyof typeof exportPublicationStateMachine

/** @purity pure */
function hasErrorCode(error: unknown, code: string): boolean {
  return error instanceof Error && 'code' in error && error.code === code
}

/** @purity semi-pure-mutable */
function checkFileUnchanged(path: string, original: string): boolean {
  try {
    return readFileSync(path).equals(Buffer.from(original, 'utf8'))
  } catch (error) {
    if (hasErrorCode(error, 'ENOENT')) return false
    throw error
  }
}

// Section: File and stream writes

/** @purity non-pure */
function writeFileAtomically(path: string, replacement: string, publish: (temporaryPath: string) => boolean): boolean {
  const temporaryPath = `${path}.${randomUUID()}.tmp`
  const descriptor = openSync(temporaryPath, 'wx', TEMPORARY_FILE_MODE)
  try {
    try {
      writeFileSync(descriptor, replacement, 'utf8')
      fsyncSync(descriptor)
    } finally {
      closeSync(descriptor)
    }
    return publish(temporaryPath)
  } finally {
    rmSync(temporaryPath, { force: true })
  }
}

// Why: staging the replacement first keeps the content check close to the rename.
/** @purity semi-pure-mutable */
function checkWritable(path: string): void {
  try {
    accessSync(path, constants.W_OK)
  } catch (error) {
    // Why: a rename replaces a read-only file on Linux and macOS, so the CLI asks for write access itself.
    if (hasErrorCode(error, 'EACCES') || hasErrorCode(error, 'EPERM') || hasErrorCode(error, 'EROFS')) {
      throw new Error(`${basename(path)} is read-only`)
    }
    throw error
  }
}

/** @purity non-pure */
function writeFileIfUnchanged(path: string, original: string, replacement: string): boolean {
  checkWritable(path)
  const { mode } = statSync(path)
  return writeFileAtomically(path, replacement,
    /** @purity non-pure */
    (temporaryPath) => {
      if (!checkFileUnchanged(path, original)) return false
      // Trap: the staged file is made private (0600); without this the rename would change the schedule's permissions.
      chmodSync(temporaryPath, mode)
      renameSync(temporaryPath, path)
      return true
    },
  )
}

/** @purity semi-pure-mutable */
function isSameFile(fileName: string, otherPath: string): boolean {
  const one = statSync(resolve(fileName), { bigint: true, throwIfNoEntry: false })
  const other = statSync(otherPath, { bigint: true, throwIfNoEntry: false })
  return one !== undefined && other !== undefined && one.dev === other.dev && one.ino === other.ino
}

// Why: a hard link publishes the staged file only if the destination is still free.
/** @purity non-pure */
function publishNewExport(temporaryPath: string, path: string): boolean {
  try {
    linkSync(temporaryPath, path)
    return true
  } catch (error) {
    if (hasErrorCode(error, 'EEXIST')) return false
    throw error
  }
}

/** @purity non-pure */
function backUpExistingExport(path: string, backupPath: string): ExportPublicationSourceState {
  const entry = lstatSync(path, { throwIfNoEntry: false })
  if (entry === undefined || entry.isDirectory()) return 'unbacked'
  checkWritable(path)
  renameSync(path, backupPath)
  return 'backedUp'
}

/** @purity non-pure */
function restoreExportBackup(path: string, backupPath: string, publishError: unknown): void {
  try {
    renameSync(backupPath, path)
  } catch (restoreError) {
    const message = backupNotRestoredMessage(String(publishError), basename(path), backupPath)
    throw new Error(message, { cause: restoreError })
  }
}

// Why: GRS Relay's save routine is private to its server.
/** @purity non-pure */
function publishOverwritingExport(temporaryPath: string, path: string): boolean {
  const backupPath = `${path}${BACKUP_SUFFIX}`
  const currentExportPublicationState = backUpExistingExport(path, backupPath)
  const transitions = exportPublicationStateMachine[currentExportPublicationState]
  try {
    renameSync(temporaryPath, path)
  } catch (error) {
    if (transitions.PublishFailed === 'restoring') restoreExportBackup(path, backupPath, error)
    throw error
  }
  return transitions.Published === 'published'
}

/** @purity non-pure */
function writeExport(fileName: string, content: string, canOverwrite: boolean): boolean {
  const path = resolve(fileName)
  const publish = canOverwrite ? publishOverwritingExport : publishNewExport
  return writeFileAtomically(path, content, (temporaryPath) => publish(temporaryPath, path))
}

/** @purity pure */
export function nodeIo(): CliIo {
  return {
    /** @purity semi-pure-mutable */
    resolveFilePath: (path) => realpathSync(path),
    /** @purity semi-pure-mutable */
    readFile: (path) => readFileSync(path, 'utf8'),
    /** @purity non-pure */
    readStdin: () => readFileSync(stdin.fd, 'utf8'),
    writeFileIfUnchanged,
    writeExport,
    isSameFile,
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
