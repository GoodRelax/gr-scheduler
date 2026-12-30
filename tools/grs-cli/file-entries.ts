// File: file-entries: Reads the identity of a file entry and removes a file only while the entry keeps the identity.

import { lstatSync, rmSync, type BigIntStats } from 'node:fs'

import { isSameFileIdentity, type FileIdentity } from './cli-io'

/** @purity pure */
export function identityOf({ dev, ino }: BigIntStats): FileIdentity {
  return { device: dev, inode: ino }
}

/** @purity semi-pure-mutable */
export function readDirectoryEntry(path: string): BigIntStats | undefined {
  return lstatSync(path, { bigint: true, throwIfNoEntry: false })
}

/** @purity non-pure */
export function removeOwnedFile(path: string, identity: FileIdentity): boolean {
  const entry = readDirectoryEntry(path)
  if (entry === undefined || !isSameFileIdentity(identity, identityOf(entry))) return false
  rmSync(path, { force: true })
  return true
}
