// File: auto-backups: Names, finds, places and deletes the dated backups beside a schedule.

import { closeSync, fstatSync, openSync, readdirSync, readFileSync, type BigIntStats } from 'node:fs'
import { dirname, join, parse } from 'node:path'

import { readLocalClockText, type Clock, type FileIdentity } from './cli-io'
import { isSameFileEntry, placeWithoutReplacing, readDirectoryEntry, removeFile } from './file-entries'
import { fileErrorMessageOf, hasErrorCode } from './file-messages'

const MS_PER_SECOND = 1000
// Spec: IMPS-2252
const AUTO_BACKUP_INFIX = '-auto-bak-'
const NAMED_TIME = /^(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})(\d{2})$/
// Spec: IMPS-2253
const RECENT_BACKUP_MS = 15 * 60 * MS_PER_SECOND
// Spec: IMPS-2254
const OLD_BACKUP_MS = 30 * 24 * 60 * 60 * MS_PER_SECOND
const NEWEST_BACKUPS_KEPT = 10

interface AutoBackupFile {
  readonly path: string
  readonly savedAt: number
}

// Spec: IMPS-2252
/** @purity pure */
function autoBackupPathOf(path: string, localClockText: string): string {
  const { dir, name, ext } = parse(path)
  const [day, time] = localClockText.replace(/[-:]/g, '').split('T')
  return join(dir, `${name}${AUTO_BACKUP_INFIX}${day}-${time}${ext}`)
}

// Spec: IMPS-2253
// Trap: Date turns month 13 or day 40 into a later real day, so the time is written again and compared with the name.
/** @purity semi-pure-mutable */
function readNamedTime(path: string, fileName: string): number | undefined {
  const { name, ext } = parse(path)
  const start = `${name}${AUTO_BACKUP_INFIX}`
  if (!fileName.startsWith(start) || !fileName.endsWith(ext)) return undefined
  const parts = NAMED_TIME.exec(fileName.slice(start.length, fileName.length - ext.length))
  if (parts === null) return undefined
  const [year, month, day, hour, minute, second] = parts.slice(1).map(Number) as [number, number, number, number, number, number]
  const time = new Date(year, month - 1, day, hour, minute, second)
  return parse(autoBackupPathOf(path, readLocalClockText(time))).base === fileName ? time.getTime() : undefined
}

// Why: a folder that cannot be listed counts as no backup, so an edit keeps one more backup and deletes none.
/** @purity semi-pure-mutable */
function readFolderNames(folder: string): readonly string[] {
  try {
    return readdirSync(folder)
  } catch {
    return []
  }
}

// Why: an entry that the OS does not show counts as no backup, so an edit keeps one more backup and deletes none.
// Trap: a stop on a file system without hard links can leave an empty file under a dated name, and an empty file is no backup.
/** @purity semi-pure-mutable */
function hasBackupContent(path: string): boolean {
  try {
    const entry = readDirectoryEntry(path)
    return entry !== undefined && entry.isFile() && entry.size > 0n
  } catch {
    return false
  }
}

// Spec: IMPS-2253
/** @purity semi-pure-mutable */
function readAutoBackups(path: string): readonly AutoBackupFile[] {
  const folder = dirname(path)
  return readFolderNames(folder).flatMap(/** @purity semi-pure-mutable */ (fileName) => {
    const savedAt = readNamedTime(path, fileName)
    const backupPath = join(folder, fileName)
    return savedAt !== undefined && hasBackupContent(backupPath) ? [{ path: backupPath, savedAt }] : []
  })
}

// Spec: IMPS-2253
/** @purity semi-pure-mutable */
export function hasRecentAutoBackup(path: string, now: Date): boolean {
  const time = now.getTime()
  return readAutoBackups(path).some(({ savedAt }) => savedAt > time - RECENT_BACKUP_MS && savedAt <= time)
}

// Spec: IMPS-2252
/** @purity non-pure */
export function placeAutoBackup(
  path: string,
  stagedPath: string,
  clock: Clock,
  nameOf: (backupPath: string) => string,
): { readonly backupPath: string; readonly identity: FileIdentity } {
  for (;;) {
    const now = clock.readCurrentTime()
    const backupPath = autoBackupPathOf(path, readLocalClockText(now))
    try {
      return { backupPath, identity: placeWithoutReplacing(stagedPath, backupPath) }
    } catch (error) {
      if (!hasErrorCode(error, 'EEXIST')) throw new Error(fileErrorMessageOf(error, nameOf(backupPath), [backupPath, stagedPath]), { cause: error })
    }
    clock.wait(MS_PER_SECOND - now.getMilliseconds())
  }
}

/** @purity semi-pure-mutable */
function readBackupFile(path: string): { readonly bytes: Buffer; readonly entry: BigIntStats } | undefined {
  try {
    const descriptor = openSync(path, 'r')
    try {
      return { entry: fstatSync(descriptor, { bigint: true }), bytes: readFileSync(descriptor) }
    } finally {
      closeSync(descriptor)
    }
  } catch {
    return undefined
  }
}

// Spec: IMPS-2254
/** @purity non-pure */
export function deleteOldAutoBackups(
  path: string,
  now: Date,
  isCurrentFormat: (bytes: Buffer) => boolean,
): { readonly deletedPaths: readonly string[]; readonly undeletedPaths: readonly string[] } {
  const deletedPaths: string[] = []
  const undeletedPaths: string[] = []
  const newestFirst = [...readAutoBackups(path)].sort((first, second) => second.savedAt - first.savedAt)
  const isOld = ({ savedAt }: AutoBackupFile): boolean => savedAt < now.getTime() - OLD_BACKUP_MS
  for (const backup of newestFirst.slice(NEWEST_BACKUPS_KEPT).filter(isOld)) {
    const file = readBackupFile(backup.path)
    if (file === undefined || !isCurrentFormat(file.bytes)) continue
    try {
      // Trap: another program can write the file after the check, so the entry is compared once more.
      if (!isSameFileEntry(file.entry, readDirectoryEntry(backup.path))) continue
      removeFile(backup.path)
      deletedPaths.push(backup.path)
    } catch {
      undeletedPaths.push(backup.path)
    }
  }
  return { deletedPaths, undeletedPaths }
}
