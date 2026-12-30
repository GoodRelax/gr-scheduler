// File: auto-backups: Names, finds, opens and deletes the dated backups beside a schedule.

import { closeSync, fstatSync, openSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join, parse } from 'node:path'

import { readLocalClockText, type Clock, type FileIdentity } from './cli-io'
import { identityOf, readDirectoryEntry, removeOwnedFile } from './file-entries'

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

// Spec: IMPS-2253
/** @purity semi-pure-mutable */
function readAutoBackups(path: string): readonly AutoBackupFile[] {
  const folder = dirname(path)
  return readFolderNames(folder).flatMap(/** @purity semi-pure-mutable */ (fileName) => {
    const savedAt = readNamedTime(path, fileName)
    const backupPath = join(folder, fileName)
    return savedAt !== undefined && readDirectoryEntry(backupPath)?.isFile() === true ? [{ path: backupPath, savedAt }] : []
  })
}

// Spec: IMPS-2253
/** @purity semi-pure-mutable */
export function hasRecentAutoBackup(path: string, now: Date): boolean {
  const time = now.getTime()
  return readAutoBackups(path).some(({ savedAt }) => savedAt > time - RECENT_BACKUP_MS && savedAt <= time)
}

// Spec: IMPS-2252
// Why: an exclusive create needs no hard link, which some file systems lack, and shares no bytes with <file>.bak.
/** @purity non-pure */
export function openAutoBackup(path: string, mode: number, clock: Clock): { readonly backupPath: string; readonly descriptor: number } {
  for (;;) {
    const now = clock.readCurrentTime()
    const backupPath = autoBackupPathOf(path, readLocalClockText(now))
    try {
      return { backupPath, descriptor: openSync(backupPath, 'wx', mode) }
    } catch (error) {
      if (readDirectoryEntry(backupPath) === undefined) throw error
    }
    clock.wait(MS_PER_SECOND - now.getMilliseconds())
  }
}

/** @purity semi-pure-mutable */
function readFileWithIdentity(path: string): { readonly bytes: Buffer; readonly identity: FileIdentity } | undefined {
  try {
    const descriptor = openSync(path, 'r')
    try {
      return { bytes: readFileSync(descriptor), identity: identityOf(fstatSync(descriptor, { bigint: true })) }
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
    const file = readFileWithIdentity(backup.path)
    if (file === undefined || !isCurrentFormat(file.bytes)) continue
    try {
      if (removeOwnedFile(backup.path, file.identity)) deletedPaths.push(backup.path)
    } catch {
      undeletedPaths.push(backup.path)
    }
  }
  return { deletedPaths, undeletedPaths }
}
