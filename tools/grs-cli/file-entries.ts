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

/** @purity semi-pure-mutable */
export function checkFileOwned(path: string, identity: FileIdentity): boolean {
  const entry = readDirectoryEntry(path)
  return entry !== undefined && isSameFileIdentity(identity, identityOf(entry))
}

/** @purity non-pure */
export function removeOwnedFile(path: string, identity: FileIdentity): void {
  if (checkFileOwned(path, identity)) removeFile(path)
}

// Why: another program can write into the reserved file, so only an empty reserved file is replaced or removed.
/** @purity semi-pure-mutable */
function checkReservedFileEmpty(path: string, reserved: FileIdentity): boolean {
  const entry = readDirectoryEntry(path)
  return entry !== undefined && isSameFileIdentity(reserved, identityOf(entry)) && entry.size === 0n
}

// Why: the rename is done, so a later failure to look at the file or to close it is no failure to place the file.
/** @purity semi-pure-mutable */
function readMovedFileIdentity(descriptor: number, before: FileIdentity): FileIdentity {
  try {
    return identityOf(fstatSync(descriptor, { bigint: true }))
  } catch {
    return before
  }
}

/** @purity non-pure */
function closeReadDescriptor(descriptor: number): void {
  try {
    closeSync(descriptor)
  } catch {
    // Why: nothing was written through the descriptor, so nothing is lost.
  }
}

// Why: a rename gives the name to complete bytes with their mode and owner, so a stop leaves at most an empty file, never a part.
// Trap: a file system without hard links can give the renamed file another inode, and another program can replace the file at once,
// Trap: so the open descriptor tells the identity of the renamed file, never the path.
/** @purity non-pure */
function moveOntoReservedName(sourcePath: string, source: FileIdentity, path: string, checkBeforeMove: () => void): FileIdentity {
  const sourceDescriptor = openSync(sourcePath, 'r')
  try {
    const reserved = reserveName(path)
    try {
      checkBeforeMove()
      if (!checkReservedFileEmpty(path, reserved)) throw Object.assign(new Error(`another program took ${path}`), { code: 'EEXIST' })
      renameSync(sourcePath, path)
    } catch (error) {
      removeReservedFile(path, reserved, error)
      throw error
    }
    return readMovedFileIdentity(sourceDescriptor, source)
  } finally {
    closeReadDescriptor(sourceDescriptor)
  }
}

// Why: a reserved file without a known identity can hold the content of another program, so the file stays and the message names it.
/** @purity non-pure */
function reserveName(path: string): FileIdentity {
  const descriptor = openSync(path, 'wx')
  try {
    return identityOf(fstatSync(descriptor, { bigint: true }))
  } catch (error) {
    throw reservedFileLeftErrorOf(path, error)
  } finally {
    closeReadDescriptor(descriptor)
  }
}

/** @purity pure */
function reservedFileLeftErrorOf(path: string, reason: unknown): Error {
  const message = reason instanceof Error ? reason.message : String(reason)
  return new Error(`${message}. An empty file remains at ${path}`, { cause: reason })
}

/** @purity non-pure */
function removeReservedFile(path: string, reserved: FileIdentity, reason: unknown): void {
  try {
    if (checkReservedFileEmpty(path, reserved)) removeFile(path)
  } catch {
    throw reservedFileLeftErrorOf(path, reason)
  }
}

// Why: rename replaces a file that another program made a moment ago; a link and an exclusive creation never do.
// Trap: on a file system without hard links the source file is moved, so the source name is gone afterwards.
/** @purity non-pure */
export function placeWithoutReplacing(sourcePath: string, path: string, checkBeforeMove: () => void = () => {}): FileIdentity {
  const source = identityOf(lstatSync(sourcePath, { bigint: true }))
  try {
    linkSync(sourcePath, path)
  } catch (error) {
    if (hasErrorCode(error, 'EEXIST')) throw error
    return moveOntoReservedName(sourcePath, source, path, checkBeforeMove)
  }
  return source
}
