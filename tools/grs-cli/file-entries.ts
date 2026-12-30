// File: file-entries: Reads directory entries, gives a file a second name and removes a file for certain.

import {
  closeSync, fstatSync, linkSync, lstatSync, openSync, renameSync, unlinkSync, type BigIntStats,
} from 'node:fs'

import { isSameFileIdentity, isSameFileOwner, type FileIdentity } from './cli-io'
import { hasErrorCode } from './file-messages'

/** @purity pure */
export function identityOf({ dev, ino }: BigIntStats): FileIdentity {
  return { device: dev, inode: ino }
}

/** @purity pure */
export function isSameFileEntry(before: BigIntStats | undefined, after: BigIntStats | undefined): boolean {
  if (before === undefined || after === undefined) return before === after
  return isSameFileIdentity(identityOf(before), identityOf(after))
    && before.mode === after.mode && isSameFileOwner(before, after)
    && before.size === after.size && before.mtimeNs === after.mtimeNs && before.ctimeNs === after.ctimeNs
}

/** @purity semi-pure-mutable */
export function readDirectoryEntry(path: string): BigIntStats | undefined {
  return lstatSync(path, { bigint: true, throwIfNoEntry: false })
}

// Trap: rmSync of Node.js 24 on Windows stops the process or removes nothing when the path holds Japanese text.
/** @purity non-pure */
export function removeFile(path: string): void {
  try {
    unlinkSync(path)
  } catch (error) {
    if (!hasErrorCode(error, 'ENOENT')) throw error
  }
  if (readDirectoryEntry(path) !== undefined) throw new Error('the file is still there after the removal')
}

/** @purity non-pure */
export function removeOwnedFile(path: string, identity: FileIdentity): void {
  const entry = readDirectoryEntry(path)
  if (entry !== undefined && isSameFileIdentity(identity, identityOf(entry))) removeFile(path)
}

// Why: a rename gives the name to complete bytes with their mode and owner, so a stop leaves at most an empty file, never a part.
// Trap: a file system without hard links can give the renamed file another inode, so the entry is read after the rename.
/** @purity non-pure */
function moveOntoReservedName(sourcePath: string, source: BigIntStats, path: string): FileIdentity {
  const descriptor = openSync(path, 'wx')
  let reserved: FileIdentity | undefined
  try {
    try {
      reserved = identityOf(fstatSync(descriptor, { bigint: true }))
    } finally {
      closeSync(descriptor)
    }
    const entry = readDirectoryEntry(path)
    if (entry === undefined || !isSameFileIdentity(reserved, identityOf(entry))) {
      throw Object.assign(new Error(`another program took ${path}`), { code: 'EEXIST' })
    }
    renameSync(sourcePath, path)
  } catch (error) {
    removeReservedFile(path, reserved, error)
    throw error
  }
  const placed = readDirectoryEntry(path)
  return placed?.size === source.size && placed.mtimeNs === source.mtimeNs ? identityOf(placed) : identityOf(source)
}

/** @purity non-pure */
function removeReservedFile(path: string, reserved: FileIdentity | undefined, reason: unknown): void {
  try {
    if (reserved === undefined) removeFile(path)
    else removeOwnedFile(path, reserved)
  } catch {
    const message = reason instanceof Error ? reason.message : String(reason)
    throw new Error(`${message}. An empty file remains at ${path}`, { cause: reason })
  }
}

// Why: rename replaces a file that another program made a moment ago; a link and an exclusive creation never do.
// Trap: on a file system without hard links the source file is moved, so the source name is gone afterwards.
/** @purity non-pure */
export function placeWithoutReplacing(sourcePath: string, path: string): FileIdentity {
  const source = lstatSync(sourcePath, { bigint: true })
  try {
    linkSync(sourcePath, path)
  } catch (error) {
    if (hasErrorCode(error, 'EEXIST')) throw error
    return moveOntoReservedName(sourcePath, source, path)
  }
  return identityOf(source)
}
