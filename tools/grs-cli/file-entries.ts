// File: file-entries: Reads directory entries, gives a file a second name and removes a file for certain.

import {
  closeSync, fstatSync, fsyncSync, linkSync, lstatSync, openSync, readFileSync, unlinkSync, writeFileSync, type BigIntStats,
} from 'node:fs'

import { isSameFileIdentity, isSameFileOwner, type FileIdentity } from './cli-io'
import { hasErrorCode } from './file-messages'

const PERMISSION_BITS = 0o777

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

// Why: another program may hold the name an instant later, so the identity comes from the file made here and not from the name.
/** @purity non-pure */
function copyWithoutReplacing(sourcePath: string, path: string): FileIdentity {
  const content = readFileSync(sourcePath)
  const descriptor = openSync(path, 'wx', Number(lstatSync(sourcePath).mode) & PERMISSION_BITS)
  const identity = identityOf(fstatSync(descriptor, { bigint: true }))
  try {
    try {
      writeFileSync(descriptor, content)
      fsyncSync(descriptor)
    } finally {
      closeSync(descriptor)
    }
  } catch (error) {
    removeOwnedFile(path, identity)
    throw error
  }
  return identity
}

// Why: rename replaces a file that another program made a moment ago; a link and an exclusive creation never do.
// Why: a hard link gives the name to complete bytes in one step, and the copy serves a file system without hard links.
/** @purity non-pure */
export function placeWithoutReplacing(sourcePath: string, path: string): FileIdentity {
  const source = identityOf(lstatSync(sourcePath, { bigint: true }))
  try {
    linkSync(sourcePath, path)
  } catch (error) {
    if (hasErrorCode(error, 'EEXIST')) throw error
    return copyWithoutReplacing(sourcePath, path)
  }
  return source
}
